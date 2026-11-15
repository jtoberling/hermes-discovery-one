#!/usr/bin/env python3
"""Build design/mockup.html: template + real state.db snapshot (read-only).

Mirror of what plugin_api.py will serve; window semantics are CLIENT-SIDE
here, server-side in the real plugin (with parameterized SQL).
"""
import json, os, sqlite3, datetime, sys

HERE = os.path.dirname(os.path.abspath(__file__))
TEMPLATE = os.path.join(HERE, "template.html")
OUT = os.path.join(HERE, "mockup.html")

HERMES_HOME = os.environ.get("HERMES_HOME", "/home/hermes/.hermes")
MAX_SESSIONS = 8      # sessions per profile in the sample
MAX_MSGS = 60         # newest messages per session
CLIP = 400            # content clip length

def clip(s):
    if s is None:
        return ""
    s = s.replace("\r", " ")
    return s if len(s) <= CLIP else s[:CLIP] + "…"

def peer_of(uid, origin):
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

def tool_labels(tc):
    if not tc:
        return []
    try:
        arr = json.loads(tc)
        return [c.get("function", {}).get("name", "?") for c in arr]
    except Exception:
        return ["tool"]

def gateway_info(d):
    gs = os.path.join(d, "gateway_state.json")
    out = {"state": None, "active_agents": None, "version": None, "platforms": {}}
    if os.path.isfile(gs):
        try:
            g = json.load(open(gs))
            out["state"] = g.get("gateway_state")
            out["active_agents"] = g.get("active_agents")
            out["version"] = g.get("code_version")
            for p, info in (g.get("platforms") or {}).items():
                out["platforms"][p] = {
                    "state": info.get("state"),
                    "error": bool(info.get("error_message")),
                }
        except Exception:
            pass
    return out

def profile_data(name, d, is_default=False):
    p = {"name": name, "is_default": is_default, "dir": d,
         "gateway": gateway_info(d), "has_db": False,
         "last_active": None, "counts": {"sessions": 0, "in_tok": 0, "out_tok": 0},
         "sessions": []}
    db = os.path.join(d, "state.db")
    if not os.path.isfile(db):
        return p
    p["has_db"] = True
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    con.execute("PRAGMA busy_timeout = 3000")
    cur = con.cursor()
    r = cur.execute("SELECT MAX(COALESCE(last_activity_at,started_at)) FROM sessions").fetchone()
    p["last_active"] = r[0] if r and r[0] else None
    rows = cur.execute("""
        SELECT id, title, display_name, chat_id, user_id, origin_json, source, model,
               COALESCE(last_activity_at,started_at) AS last,
               message_count, tool_call_count,
               COALESCE(input_tokens,0), COALESCE(output_tokens,0)
        FROM sessions
        ORDER BY COALESCE(last_activity_at,started_at) DESC
        LIMIT ?""", (MAX_SESSIONS,)).fetchall()
    for (sid, title, disp, chat, uid, origin, src, model, last,
         mc, tc, itok, otok) in rows:
        s = {"id": sid,
             "title": title or disp or chat or "",
             "peer": peer_of(uid, origin), "src": src, "model": model,
             "last": last, "msgs": mc or 0, "tools": tc or 0,
             "in_tok": itok, "out_tok": otok, "meta_hidden": 0,
             "messages": []}
        msgs = cur.execute("""
            SELECT id, timestamp, role, content, tool_calls, tool_name
            FROM messages WHERE session_id=? ORDER BY id DESC LIMIT ?""",
            (sid, MAX_MSGS + 20)).fetchall()[::-1]
        for (mid, ts, role, content, tool_calls, tool_name) in msgs:
            if role == "session_meta":
                s["meta_hidden"] += 1
                continue
            s["messages"].append({
                "id": mid, "ts": ts, "role": role,
                "content": clip(content),
                "tools": tool_labels(tool_calls),
                "tool_name": tool_name})
        p["sessions"].append(s)
        p["counts"]["sessions"] += 1
        p["counts"]["in_tok"] += itok
        p["counts"]["out_tok"] += otok
    con.close()
    return p

snap = {"generated_at": datetime.datetime.now(datetime.timezone.utc).timestamp(),
        "profiles": []}
if os.path.isfile(os.path.join(HERMES_HOME, "state.db")):
    snap["profiles"].append(profile_data("default", HERMES_HOME, is_default=True))
pd = os.path.join(HERMES_HOME, "profiles")
if os.path.isdir(pd):
    for name in sorted(os.listdir(pd)):
        d = os.path.join(pd, name)
        if os.path.isdir(d):
            snap["profiles"].append(profile_data(name, d))

tpl = open(TEMPLATE, encoding="utf-8").read()
payload = json.dumps(snap, ensure_ascii=False, separators=(",", ":"))
if "__SNAPSHOT__" not in tpl:
    sys.exit("template missing __SNAPSHOT__ placeholder")
open(OUT, "w", encoding="utf-8").write(tpl.replace("__SNAPSHOT__", payload.lstrip("<")))
print(f"profiles={len(snap['profiles'])} "
      f"sessions={sum(len(p['sessions']) for p in snap['profiles'])} "
      f"bytes={os.path.getsize(OUT)} -> {OUT}")
