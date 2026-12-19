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

import asyncio
import json
import os
import re
import sqlite3
import time
from pathlib import Path

from fastapi import APIRouter, HTTPException, Query, WebSocket, WebSocketDisconnect

router = APIRouter()

NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
VERSION = "0.13.0"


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


# Keys whose value is the substantive tool output, in preference order.
_TRESULT_TEXT_KEYS = ("output", "content", "result", "text", "stdout",
                      "diff", "message", "stderr")
# Scalar metadata worth surfacing as badges beside the output.
_TRESULT_META_KEYS = (("exit_code", "exit_code"), ("success", "success"),
                      ("verified", "verified"), ("lint", "lint"),
                      ("files_modified", "files_modified"),
                      ("bytes_written", "bytes_written"),
                      ("error", "error"), ("status", "status"))


def _tool_result(raw: str, clip_len: int = 6000):
    """Parse a role='tool' message body into display parts.

    The engine stores tool results as JSON envelopes ({\"output\":…, \"exit_code\":…},
    {\"content\":…}, {\"success\":…, \"diff\":…}, …). Rendering the raw JSON soup is
    unreadable; this extracts the substance. Parsing happens on the FULL body
    before clipping, so a clipped envelope still yields badges + partial text.
    Non-JSON bodies pass through as plain text (never fabricated structure)."""
    if not raw:
        return None
    s = raw.strip()
    if not (s.startswith("{") and s.endswith("}")):
        return {"kind": "plain", "text": raw[:clip_len],
                "trunc": len(raw) > clip_len, "fields": {}}
    try:
        o = json.loads(s)
    except Exception:
        return {"kind": "plain", "text": raw[:clip_len],
                "trunc": len(raw) > clip_len, "fields": {}}
    if not isinstance(o, dict):
        return {"kind": "plain", "text": raw[:clip_len],
                "trunc": len(raw) > clip_len, "fields": {}}
    fields = {}
    for src_key, out_key in _TRESULT_META_KEYS:
        v = o.get(src_key)
        if v is None or isinstance(v, (dict, list)):
            continue
        if isinstance(v, str):
            v = v.strip()
            # Empty strings are noise everywhere except a zero exit code.
            if not v and src_key != "exit_code":
                continue
            v = v[:200]
        fields[out_key] = v
    text = None
    for k in _TRESULT_TEXT_KEYS:
        v = o.get(k)
        if isinstance(v, str) and v:
            text = v
            break
    if text is None:
        # No known text key: render remaining scalar fields compactly rather
        # than dumping the whole envelope.
        rest = {k: v for k, v in o.items()
                if not isinstance(v, (dict, list)) and k not in fields}
        text = json.dumps(rest, ensure_ascii=False, indent=1) if rest else ""
    return {"kind": "json", "text": text[:clip_len],
            "trunc": len(text) > clip_len, "fields": fields}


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


@router.get("/profiles/{name}/timeseries")
async def timeseries(name: str,
                     minutes: int = Query(1440, ge=5, le=43200),
                     buckets: int = Query(48, ge=6, le=120)):
    """Epoch-aligned activity buckets for the per-agent metrics view.

    Honesty rules (ETHOS 1/3): message counts are exact SELECTs; token
    figures come from engine-recorded token_count when ANY row in the
    window carries it, otherwise they are char estimates (~4 chars/token)
    flagged est=True. Empty buckets are emitted as zeros — absence of
    activity is data, not a hole in the chart."""
    d = _resolve_profile(name)
    now = time.time()
    start = now - minutes * 60
    bs = max(5, int(minutes * 60 / buckets))
    con = _conn(d)
    try:
        rows = con.execute(
            "SELECT (CAST(timestamp AS INTEGER) / ?) * ? AS b,"
            " COUNT(*),"
            " SUM(CASE WHEN role = 'tool' THEN 1 ELSE 0 END),"
            " COALESCE(SUM(token_count), 0),"
            " COALESCE(SUM(LENGTH(COALESCE(content, ''))), 0)"
            " FROM messages"
            " WHERE timestamp >= ? AND timestamp <= ?"
            " GROUP BY b ORDER BY b",
            (bs, bs, start, now)).fetchall()
    finally:
        con.close()
    engine_pop = any(r[3] for r in rows)
    idx = {int(r[0]): r for r in rows}
    first = (int(start) // bs) * bs
    out = []
    n_buckets = int((now - first) // bs) + 1
    tot_n = tot_t = tot_tok = 0
    for i in range(n_buckets):
        b = first + i * bs
        r = idx.get(b)
        n = r[1] if r else 0
        tn = r[2] if r else 0
        raw_tok = r[3] if r else 0
        chars = r[4] if r else 0
        if engine_pop:
            tv = raw_tok
        else:
            tv = chars // 4 if chars else 0
        tot_n += n
        tot_t += tn
        tot_tok += tv
        out.append({"t": b, "n": n, "tn": tn, "tok": tv})
    return {"profile": name, "minutes": minutes, "bucket_s": bs,
            "engine_populated": engine_pop,
            "note": "" if engine_pop else
                    "token figures estimated (~4 chars/token); "
                    "engine did not record per-message tokens in window",
            "totals": {"n": tot_n, "tn": tot_t, "tok": tot_tok},
            "buckets": out}


@router.get("/fleet/spark")
async def fleet_spark(minutes: int = Query(1440, ge=0, le=129600),
                      points: int = Query(24, ge=6, le=96)):
    """Compact per-profile activity series for the fleet main screen.

    ONE grouped SELECT per profile state.db (same epoch-aligned bucketing
    and the same honesty rules as /timeseries: exact counts, char estimates
    flagged when the engine recorded no token_count). Profiles without a
    database answer null — the UI renders an explicit empty placeholder.

    minutes=0 selects ALL-TIME: the window opens at the oldest message any
    profile store holds, so the bucket grid stays comparable across agents.
    Buckets additionally carry a role-split direction estimate — input side
    = user+tool message chars, output side = assistant chars, ~4 chars/token
    — because token_count records totals without direction. The split is
    ALWAYS an estimate and is labelled as such in the UI.

    Each profile additionally carries WINDOWED session-token totals
    (win_sessions/win_in/win_out) summed from the sessions table for the
    selected range — engine-recorded, exact, and they move WITH the graph
    range. minutes=0 reproduces the lifetime totals."""
    now = time.time()
    if minutes == 0:
        oldest = None
        for _n, d2, _def in _profile_dirs():
            if not (d2 / "state.db").is_file():
                continue
            c2 = _conn(d2)
            try:
                row = c2.execute("SELECT MIN(timestamp) FROM messages").fetchone()
            finally:
                c2.close()
            if row and row[0] is not None:
                oldest = row[0] if oldest is None else min(oldest, row[0])
        start = float(oldest) if oldest is not None else now - 86400 * 365
    else:
        start = now - minutes * 60
    span = max(now - start, 60)
    bs = max(5, int(span / points))
    out = {}
    for name, d, _default in _profile_dirs():
        if not (d / "state.db").is_file():
            out[name] = None
            continue
        con = _conn(d)
        try:
            rows = con.execute(
                "SELECT (CAST(timestamp AS INTEGER) / ?) * ? AS b,"
                " COUNT(*),"
                " COALESCE(SUM(token_count), 0),"
                " COALESCE(SUM(LENGTH(COALESCE(content, ''))), 0),"
                " COALESCE(SUM(CASE WHEN role = 'assistant'"
                "   THEN LENGTH(COALESCE(content, '')) ELSE 0 END), 0),"
                " COALESCE(SUM(CASE WHEN role <> 'assistant'"
                "   THEN COALESCE(token_count, 0) ELSE 0 END), 0),"
                " COALESCE(SUM(CASE WHEN role = 'assistant'"
                "   THEN COALESCE(token_count, 0) ELSE 0 END), 0)"
                " FROM messages WHERE timestamp >= ? AND timestamp <= ?"
                " GROUP BY b ORDER BY b",
                (bs, bs, start, now)).fetchall()
        finally:
            con.close()
        engine_pop = any(r[2] for r in rows)
        idx = {int(r[0]): r for r in rows}
        first = (int(start) // bs) * bs
        n_b = int((now - first) // bs) + 1
        buckets = []
        for i in range(n_b):
            b = first + i * bs
            r = idx.get(b)
            n = r[1] if r else 0
            raw = r[2] if r else 0
            chars = r[3] if r else 0
            achars = r[4] if r else 0
            raw_in = r[5] if r else 0
            raw_out = r[6] if r else 0
            tok = raw if engine_pop else (chars // 4 if chars else 0)
            # direction split: engine token_count carries no direction, so
            # the split ALWAYS comes from message roles (~4 chars/token on
            # the estimate path) — the UI labels it as such.
            if engine_pop and (raw_in or raw_out):
                tin, tout = raw_in, raw_out
            else:
                tin = (chars - achars) // 4
                tout = achars // 4
            buckets.append({"t": b, "n": n, "tok": tok,
                            "tin": tin, "tout": tout})
        dir_est = not any((r[5] if len(r) > 5 else 0) or (r[6] if len(r) > 6 else 0)
                          for r in rows)
        # Windowed engine-recorded session tokens (exact, NOT char-guesses):
        # sessions whose activity falls inside the selected graph window.
        # minutes=0 (All) => every session ever stored == lifetime totals.
        s_con = _conn(d)
        try:
            if minutes == 0:
                srow = s_con.execute(
                    "SELECT COUNT(*),"
                    " COALESCE(SUM(COALESCE(input_tokens, 0)), 0),"
                    " COALESCE(SUM(COALESCE(output_tokens, 0)), 0)"
                    " FROM sessions").fetchone()
            else:
                srow = s_con.execute(
                    "SELECT COUNT(*),"
                    " COALESCE(SUM(COALESCE(input_tokens, 0)), 0),"
                    " COALESCE(SUM(COALESCE(output_tokens, 0)), 0)"
                    " FROM sessions"
                    " WHERE COALESCE(last_activity_at, started_at, 0) >= ?"
                    "   AND COALESCE(last_activity_at, started_at, 0) <= ?",
                    (start, now)).fetchone()
        finally:
            s_con.close()
        out[name] = {"bucket_s": bs, "engine_populated": engine_pop,
                     "direction_estimated": dir_est,
                     "win_sessions": srow[0], "win_in": srow[1],
                     "win_out": srow[2],
                     "start": start, "buckets": buckets}
    return {"minutes": minutes, "all_time": minutes == 0,
            "bucket_s": bs, "profiles": out}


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
        # role='tool' bodies are JSON envelopes; parse the substance out of
        # them BEFORE clipping so badges survive even on huge outputs.
        tres = _tool_result(body, clip_len) if role == "tool" else None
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
                     "tool_result": tres,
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


@router.websocket("/events")
async def events(ws: WebSocket):
    """Accelerator door for the statusbar chip: pushes {"open": N} every 30 s.

    Read-only and same-origin like every other route here; the chip keeps its
    5-minute polling as the floor, so an unavailable socket changes nothing."""
    await ws.accept()
    try:
        while True:
            total = 0
            for _n, d, _x in _profile_dirs():
                db = d / "state.db"
                if not db.is_file():
                    continue
                con = None
                try:
                    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
                    con.execute("PRAGMA busy_timeout = 3000")
                    r = con.execute(
                        "SELECT COUNT(*) FROM sessions WHERE ended_at IS NULL"
                        " AND COALESCE(archived,0)=0 AND COALESCE(hidden,0)=0"
                    ).fetchone()
                    total += r[0] if r else 0
                except sqlite3.Error:
                    pass
                finally:
                    if con is not None:
                        con.close()
            await ws.send_json({"open": total})
            await asyncio.sleep(30)
    except WebSocketDisconnect:
        pass
    except Exception:
        try:
            await ws.close()
        except Exception:
            pass
