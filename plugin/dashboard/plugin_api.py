"""Discovery One dashboard plugin — backend routes.

Mounted at /api/plugins/hermes-discovery-one/ by the dashboard.

Design rules baked in from the hermes-activity.sh audit:
  * read-only SQLite URIs + busy_timeout (safe next to a live gateway)
  * fully parameterized SQL (the -u LIKE interpolation bug is gone)
  * honest window semantics: caller chooses scope=window|session, the
    footer counters distinguish shown / hidden-by-window / hidden-meta
  * real token columns (input/output) instead of SUM(LENGTH(content))
"""
from __future__ import annotations

import json
import os
import re
import sqlite3
import time
from pathlib import Path

from fastapi import APIRouter, HTTPException, Query

router = APIRouter()

NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
VERSION = "0.4.0"


def _hermes_home() -> Path:
    return Path(os.environ.get("HERMES_HOME") or (Path.home() / ".hermes")).resolve()


def _profile_dirs() -> list[tuple[str, Path, bool]]:
    """[(name, dir, is_default)] mirroring hermes-activity.sh discovery."""
    home = _hermes_home()
    out: list[tuple[str, Path, bool]] = []
    if (home / "state.db").is_file():
        out.append(("default", home, True))
    proots = home / "profiles"
    if proots.is_dir():
        for d in sorted(proots.iterdir()):
            if d.is_dir() and not d.name.startswith("."):
                out.append((d.name, d, False))
    return out


def _resolve_profile(name: str) -> Path:
    if not NAME_RE.match(name) or ".." in name:
        raise HTTPException(status_code=400, detail="invalid profile name")
    for pname, pdir, _ in _profile_dirs():
        if pname == name:
            return pdir
    raise HTTPException(status_code=404, detail=f"profile not found: {name}")


def _conn(d: Path) -> sqlite3.Connection:
    db = d / "state.db"
    if not db.is_file():
        raise HTTPException(status_code=404, detail="no state.db for this profile")
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    con.execute("PRAGMA busy_timeout = 3000")
    return con


def _peer_of(uid, origin):
    if uid and uid.startswith("@"):
        return uid[1:].split(":")[0]
    if origin:
        try:
            o = json.loads(origin)
            if o.get("user_name"):
                return o["user_name"]
            if o.get("user_id"):
                return o["user_id"][1:].split(":")[0]
        except Exception:
            pass
    return None


def _tool_args(raw, clip_len: int = 2000):
    """Parse tool_calls into [{name, args, args_len, args_trunc}] for display."""
    if not raw:
        return []
    try:
        arr = json.loads(raw)
    except Exception:
        return [{"name": "tool", "args": "", "args_len": 0, "args_trunc": False}]
    out = []
    for c in arr:
        fn = c.get("function", {}) if isinstance(c, dict) else {}
        name = fn.get("name", "?")
        raw_args = fn.get("arguments")
        if not isinstance(raw_args, str):
            raw_args = json.dumps(raw_args, ensure_ascii=False) if raw_args is not None else ""
        try:  # pretty-print for readability
            raw_args = json.dumps(json.loads(raw_args), indent=1, ensure_ascii=False)
        except Exception:
            pass
        out.append({"name": name, "args": raw_args[:clip_len],
                    "args_len": len(raw_args), "args_trunc": len(raw_args) > clip_len})
    return out


_USER_NAME_RE = re.compile(r'"user_name":\s*"([^"]{1,60})"')
_USER_ID_RE = re.compile(r'"user_id":\s*"@([^":@]+)')


def _sender_of(body):
    """Best-effort per-message sender from embedded gateway origin JSON."""
    m = _USER_NAME_RE.search(body) or _USER_ID_RE.search(body)
    return m.group(1) if m else None


def _estimate_tokens(text: str) -> int:
    """Char-based token estimate — labelled 'estimated' downstream.
    ~4 chars/token for Latin prose/code mixes; deliberately rough."""
    if not text:
        return 0
    return max(1, round(len(text) / 4))


def _derive_state(now, last, ended_at, end_reason, handoff_state):
    """Honest session state from stored columns only — no fiction.
    'typing/waiting' is not recorded anywhere by the engine; the closest
    truthful signals are ended_at/end_reason/handoff_state/recency."""
    if handoff_state:
        return "handoff", str(handoff_state)
    if ended_at:
        return "ended", end_reason or None
    if not last:
        return "unknown", None
    age = now - last
    if age <= 120:
        return "active", None
    if age <= 900:
        return "idle", None
    return "open", None


def _pid_alive(pid) -> bool:
    return bool(pid) and os.path.isdir(f"/proc/{pid}")


def _parse_gw_file(d: Path):
    gs = d / "gateway_state.json"
    if not gs.is_file():
        return None
    try:
        return json.loads(gs.read_text(encoding="utf-8"))
    except Exception:
        return None


def _fresh_channels(plat_dict, prefix_strip=None, cap=None, max_age_days=7):
    """Split platform entries into usable vs stale. Stale = written by a dead
    process OR untouched for > max_age_days (gateways occasionally rewrite all
    writer_pids with their own live pid — age catches what liveness cannot)."""
    import datetime
    cutoff = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=max_age_days)
    chans, stale = [], 0
    for name, info in (plat_dict or {}).items():
        if not isinstance(info, dict):
            continue
        wp = info.get("writer_pid")
        aged_out = False
        ua = info.get("updated_at")
        if ua:
            try:
                aged_out = datetime.datetime.fromisoformat(str(ua)) < cutoff
            except (ValueError, TypeError):
                pass
        if (wp and not _pid_alive(wp)) or aged_out:
            stale += 1
            continue  # historic, not current truth
        cname = name
        if prefix_strip and name.startswith(prefix_strip):
            cname = name[len(prefix_strip):]
        elif prefix_strip:
            continue  # belongs to another profile's namespace
        chans.append({"name": cname, "state": info.get("state") or "?",
                      "error": bool(info.get("error_message")),
                      "attention": bool(info.get("needs_attention"))})
        if cap and len(chans) >= cap:
            break
    return chans, stale


def _gateway_info(d: Path, name: str = "default", is_default: bool = False,
                  unified: dict | None = None) -> dict:
    """Effective gateway status, unified-multiplex aware.

    New (>=0.23) topology: ONE gateway process may serve many profiles
    ('served_profiles'); their channels live in its platforms dict under
    '<profile>:<channel>'. A profile's own gateway_state.json is then absent
    or frozen — trusting it blindly lies in BOTH directions (shows dead
    profiles as running, served profiles as stopped)."""
    own = _parse_gw_file(d)
    uni = unified or {}
    out = {"state": None, "mode": None, "version": None, "active_agents": None,
           "platforms": {}, "channels": [], "stale_ignored": 0,
           "attention_count": 0, "session_store": None}
    uni_alive = _pid_alive(uni.get("pid")) and uni.get("gateway_state") == "running"
    served_by = None
    if not is_default and uni_alive:
        if name in (uni.get("served_profiles") or []):
            served_by = "default"
        elif name in (uni.get("parked_profiles") or {}):
            out.update(state="parked", mode="parked")
    if served_by:
        out.update(state="running", mode="served",
                   version=uni.get("code_version"),
                   active_agents=uni.get("active_agents"),
                   session_store=(uni.get("session_store") or {}).get("status"))
        chans, stale = _fresh_channels(uni.get("platforms"),
                                       prefix_strip=f"{name}:")
        out["channels"], out["stale_ignored"] = chans, stale
    elif own is not None:
        alive = _pid_alive(own.get("pid"))
        claimed = own.get("gateway_state")
        out["state"] = claimed if alive and claimed == "running" else (
            claimed if not alive and claimed != "running" else "stale")
        out["mode"] = "standalone"
        out["version"] = own.get("code_version")
        out["active_agents"] = own.get("active_agents")
        out["session_store"] = (own.get("session_store") or {}).get("status")
        prefix = None if is_default else None
        chans, stale = _fresh_channels(own.get("platforms"), prefix_strip=prefix)
        if is_default and uni_alive:
            # default's own channels are the unprefixed keys
            chans, stale = _fresh_channels(own.get("platforms"))
            chans = [c for c in chans if ":" not in c["name"]]
            out["mode"] = "unified" if (own.get("served_profiles") or []) else "standalone"
        out["channels"], out["stale_ignored"] = chans, stale
        for p, info in (own.get("platforms") or {}).items():
            if isinstance(info, dict):
                out["platforms"][p] = {"state": info.get("state"),
                                       "error": bool(info.get("error_message"))}
    out["attention_count"] = sum(1 for c in out["channels"] if c["attention"])
    return out


@router.get("/health")
async def health():
    return {"ok": True, "plugin": "hermes-discovery-one", "version": VERSION,
            "hermes_home": str(_hermes_home())}


@router.get("/overview")
async def overview():
    home = _hermes_home()
    unified = _parse_gw_file(home)  # unified gateway state (default dir)
    profiles = []
    for name, d, is_default in _profile_dirs():
        entry = {
            "name": name, "is_default": is_default,
            "gateway": _gateway_info(d, name, is_default, unified),
            "has_db": (d / "state.db").is_file(),
            "last_active": None,
            "counts": {"sessions": 0, "messages": 0, "in_tok": 0, "out_tok": 0,
                        "open": 0},
        }
        if entry["has_db"]:
            con = _conn(d)
            try:
                cur = con.cursor()
                r = cur.execute(
                    "SELECT MAX(COALESCE(last_activity_at,started_at)) FROM sessions"
                ).fetchone()
                entry["last_active"] = r[0] if r and r[0] else None
                r = cur.execute(
                    "SELECT COUNT(*), COALESCE(SUM(message_count),0),"
                    " COALESCE(SUM(input_tokens),0), COALESCE(SUM(output_tokens),0)"
                    " FROM sessions"
                ).fetchone()
                entry["counts"] = {"sessions": r[0], "messages": r[1],
                                   "in_tok": r[2], "out_tok": r[3]}
                entry.setdefault("sources", [])
                r = cur.execute(
                    "SELECT COUNT(*) FROM sessions WHERE ended_at IS NULL"
                    " AND COALESCE(archived,0)=0 AND COALESCE(hidden,0)=0"
                ).fetchone()
                entry["counts"]["open"] = r[0]
                entry["sources"] = [
                    {"src": s or "local", "n": n} for (s, n) in cur.execute(
                        "SELECT source, COUNT(*) FROM sessions"
                        " GROUP BY source ORDER BY COUNT(*) DESC LIMIT 8"
                    ).fetchall()]
            finally:
                con.close()
        profiles.append(entry)
    return {"profiles": profiles, "version": VERSION}


@router.get("/profiles/{name}/sessions")
async def sessions(name: str,
                   w: int = Query(1440, ge=0, le=20160),
                   u: str = Query("", max_length=200),
                   limit: int = Query(50, ge=1, le=200)):
    d = _resolve_profile(name)
    sql = ("SELECT id, title, display_name, chat_id, user_id, origin_json, source,"
           " model, COALESCE(last_activity_at,started_at) AS last,"
           " message_count, tool_call_count,"
           " COALESCE(input_tokens,0), COALESCE(output_tokens,0),"
           " ended_at, end_reason, handoff_state,"
           " COALESCE(last_activity_description,'')"
           " FROM sessions")
    args: list = []
    where = ["COALESCE(archived,0) = 0", "COALESCE(hidden,0) = 0"]
    if w:
        where.append("COALESCE(last_activity_at,started_at) >= ?")
        args.append(time.time() - w * 60)
    if u:
        # parameterized LIKE — closes the injection/quoting hole of the CLI tool
        where.append("(COALESCE(user_id,'') LIKE ? OR COALESCE(origin_json,'')"
                     " LIKE ? OR COALESCE(title,'') LIKE ? OR COALESCE(display_name,'') LIKE ?)")
        pat = f"%{u}%"
        args.extend([pat, pat, pat, pat])
    if where:
        sql += " WHERE " + " AND ".join(where)
    sql += " ORDER BY COALESCE(last_activity_at,started_at) DESC LIMIT ?"
    args.append(limit)
    con = _conn(d)
    try:
        rows = con.execute(sql, args).fetchall()
    finally:
        con.close()
    out = []
    now = time.time()
    for (sid, title, disp, chat, uid, origin, src, model, last,
         mc, tc, itok, otok, ended_at, end_reason, handoff, la_desc) in rows:
        state, note = _derive_state(now, last, ended_at, end_reason, handoff)
        out.append({"id": sid, "title": title or disp or chat or "",
                    "peer": _peer_of(uid, origin), "src": src, "model": model,
                    "last": last, "msgs": mc or 0, "tools": tc or 0,
                    "in_tok": itok, "out_tok": otok,
                    "state": state,
                    "state_note": note or (la_desc or None)})
    return {"profile": name, "window_min": w, "user_filter": u, "sessions": out}


@router.get("/sessions/{sid}/messages")
async def messages(sid: str,
                   mc_profile: str = Query(..., min_length=1, max_length=64,
                       description="target profile; renamed from 'profile' which is a reserved gateway query key"),
                   w: int = Query(1440, ge=0, le=20160),
                   scope: str = Query("window", pattern="^(window|session)$"),
                   limit: int = Query(300, ge=1, le=1000),
                   full: bool = Query(False)):
    d = _resolve_profile(mc_profile)
    con = _conn(d)
    try:
        cur = con.cursor()
        srow = cur.execute(
            "SELECT id, title, display_name, chat_id, user_id, origin_json,"
            " source, model, COALESCE(last_activity_at,started_at),"
            " message_count, tool_call_count, COALESCE(input_tokens,0),"
            " COALESCE(output_tokens,0), COALESCE(reasoning_tokens,0),"
            " COALESCE(api_call_count,0)"
            " FROM sessions WHERE id = ?",
            (sid,)).fetchone()
        if not srow:
            raise HTTPException(status_code=404, detail="session not found")
        (rsid, title, disp, chat, uid, origin, src, model, last, mc, tc,
         itok, otok, rtok, apicalls) = srow

        meta_hidden = cur.execute(
            "SELECT COUNT(*) FROM messages WHERE session_id=? AND role='session_meta'",
            (sid,)).fetchone()[0]

        sql = ("SELECT id, timestamp, role, content, tool_calls, tool_name,"
               " token_count FROM messages WHERE session_id=?")
        args: list = [sid]
        if scope == "window" and w:
            import time
            sql += " AND timestamp >= ?"
            args.append(time.time() - w * 60)
        sql += " ORDER BY id DESC LIMIT ?"
        args.append(limit)
        rows = cur.execute(sql, args).fetchall()[::-1]
    finally:
        con.close()

    clip_len = 100000 if full else 6000
    arg_clip = 20000 if full else 2000
    msgs = []
    prev_ts = None
    est_total = 0          # sum of estimated tokens across shown rows
    engine_any = False     # does the engine populate token_count at all?
    for (mid, ts, role, content, tool_calls, tool_name, tcnt) in rows:
        if role == "session_meta":
            continue  # never displayed; counted in meta_hidden
        body = (content or "").replace("\r", "")
        truncated = len(body) > clip_len
        gap_ms = int(round((ts - prev_ts) * 1000)) if (prev_ts and ts and ts >= prev_ts) else None
        prev_ts = ts if (prev_ts is None or (ts and ts >= prev_ts)) else prev_ts
        # Engine-provided per-message tokens are almost always NULL in practice;
        # fall back to a clearly-labelled char estimate rather than dropping the
        # column entirely. est_est=True means "this number is estimated".
        if tcnt:
            engine_any = True
            tok_val, tok_est = tcnt, False
        else:
            tok_val, tok_est = _estimate_tokens(body), True
            est_total += tok_val
        msgs.append({"id": mid, "ts": ts, "role": role,
                     "content": body[:clip_len], "truncated": truncated,
                     "tool_args": _tool_args(tool_calls, arg_clip),
                     "tool_name": tool_name, "token_count": tok_val,
                     "token_estimated": tok_est, "gap_ms": gap_ms,
                     "sender": _sender_of(body) if role == "user" else None})
    # Real ratio from stored session columns (division guarded), not invented.
    per_call_in = round(itok / apicalls) if apicalls else None
    per_call_out = round(otok / apicalls) if apicalls else None
    return {
        "session": {"id": rsid, "title": title or disp or chat or "",
                    "peer": _peer_of(uid, origin), "src": src, "model": model,
                    "last": last, "declared_msgs": mc, "declared_tools": tc,
                    "in_tok": itok, "out_tok": otok, "reas_tok": rtok,
                    "api_calls": apicalls,
                    "tok_per_call_in": per_call_in, "tok_per_call_out": per_call_out},
        "profile": mc_profile, "window_min": w, "scope": scope,
        "messages": msgs,
        "token_semantics": {
            "engine_populated": engine_any,
            "estimated_rows_shown": 0 if engine_any else len(msgs),
            "estimated_total_visible": 0 if engine_any else est_total,
            "note": "per-message tokens are char estimates (~4 chars/token) "
                    "unless the engine populated token_count"},
        "counters": {"shown": len(msgs), "meta_hidden": meta_hidden},
    }
