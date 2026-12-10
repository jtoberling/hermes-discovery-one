# Discovery One

**See what your Hermes agents are actually doing — in one tab.**

Discovery One is a dashboard plugin for [Hermes Agent](https://hermes-agent.nousresearch.com)
that turns your session store into an instant observability layer: every
profile, every session, every message, every tool call — drilled down exactly
as far as you care, refreshed continuously, and never lying to you about what
it counted.

No agents of its own, no database of its own, no guesswork. Just a read-only
lens over the state your agents already write.

The principles behind every choice in this codebase — truth over comfort,
read-only guarantees, quarantine instead of decoration — are written down in
[ETHOS.md](ETHOS.md). Read it before you trust a single number here.

## Fleet at a glance

Are your gateways up? Which profiles are talking to whom? Where did the
tokens go this week?

![Fleet](docs/img/fleet.png)

Each profile card packs gateway state, live platform connectivity, channel
mix (Matrix, Telegram, Signal, cron, kanban, TUI…), open-session pressure and
token burn — the fifteen seconds of morning triage, done.

## Sessions with a pulse

Find the session in seconds — filter by window, peer or title — and read its
state at a glance. States are derived strictly from what the engine recorded
(`ended_at`, `end_reason`, handoffs, activity recency). No invented “typing…”
ghosts; if the engine says *“receiving stream response”*, you see that — not
a fabrication.

![Sessions](docs/img/profile.png)

## Timelines that answer *what happened, and how long it took*

Newest-first, cross-day aware, with per-message timing gaps (`+2.3s`,
`+1.9h`), token counts, and one click from a tool chip to the **exact
arguments** your agent sent. Role pills fold away the noise; the footer
reconciles every row — shown, filtered, hidden — so the numbers always add up.

![Timeline](docs/img/session.png)
![Tool call arguments](docs/img/session-tools.png)

## Why you’ll keep it installed

- **Zero-risk by design** — read-only SQLite (`mode=ro`), fully parameterized
  SQL, validated inputs. Safe beside a live gateway; it cannot mutate your
  state.
- **Continuous awareness** — auto-refresh cadence you control
  (15s → Off), with a visible countdown and last-update stamp. No stale truths.
- **Comfort that sticks** — font size, density and refresh preference persist
  across reloads.
- **Honest counters** — every filtered-out row is accounted for. If a number
  moved, you can explain why.
- **Auditable footprint** — hand-written source, no build step, no
  telemetry, no outbound calls; single files until they outgrow one
  sitting, then semantic siblings — never a framework (ETHOS §6).

## See it before you install it

The repository ships an **offline demo** rendering the *shipping bundle*
against fully synthetic fixture data — no Hermes installation required:

```bash
git clone https://github.com/jtoberling/hermes-hermes-discovery-one
cd hermes-hermes-discovery-one
python3 -m http.server 8123
# open http://127.0.0.1:8123/docs/demo/demo.html
```

Click through the entire product — fleet, sessions, timelines, tool
arguments, filters, refresh controls — before it ever touches your data.

## Install (into Hermes, ~60 seconds)

```bash
./install.sh                                  # place files under ~/.hermes/plugins/
hermes plugins enable hermes-discovery-one         # explicit consent gate (GHSA-mcfc-hp25-cjv7)
systemctl --user restart hermes-dashboard     # API routes mount at startup
```

Hard-refresh the dashboard (**Ctrl+Shift+R**) → **Discovery One** appears in
the sidebar. UI-only updates hot-load; `plugin_api.py` / `manifest.json`
changes need the restart. Uninstall: `hermes plugins disable hermes-discovery-one`,
delete `~/.hermes/plugins/hermes-discovery-one/`, restart.

Requires a Hermes Agent web dashboard that can read `~/.hermes/**/state.db`
(read-only is sufficient).

## Requirements & internals

- Frontend: hand-written ES5-safe IIFE on the official plugin SDK
  (`window.__HERMES_PLUGIN_SDK__`) — deliberately **no build step**, no npm
  dependencies in the shipped artifact.
- Backend: a single FastAPI router mounted at `/api/plugins/hermes-discovery-one/`.

```
plugin/dashboard/
  manifest.json      plugin descriptor (tab, entry, css, api)
  plugin_api.py      FastAPI router
  dist/index.js      frontend bundle
  dist/style.css     styles (em typography → true S/M/L scaling)
docs/demo/           offline demo (synthetic fixtures, vendored React)
docs/img/            screenshots used above
tests/harness.js     jsdom + real-React regression harness
design/              original standalone mockup
```

## Quality, kept honest

Every change is gated by two automated checks before it ships:

1. **Backend** — FastAPI `TestClient` exercises every route against real
   SQLite semantics (run with the hermes-agent venv python).
2. **Frontend** — `BUNDLE=plugin/dashboard/dist/index.js node tests/harness.js`
   walks all three levels, clicks every control, and fails on a single console
   error. Fixtures and assertions change **together**.

More ground rules in [CONTRIBUTING.md](CONTRIBUTING.md); release history in
[CHANGELOG.md](CHANGELOG.md).

## Troubleshooting

- **“Error: Plugin not found” on the page** — usually *not* a broken plugin.
  Most likely it’s missing from `plugins.enabled` (consent gate), or a request
  used a **reserved query key**: `profile` scopes a request to that profile’s
  own plugin set and 404s if the plugin isn’t enabled there. This plugin uses
  `mc_profile`; never name a query parameter `profile`.
- **Routes 404 after editing `plugin_api.py`** — routes mount at startup only;
  restart the dashboard service (often a **user** unit: `systemctl --user …`,
  not `sudo systemctl …`).
- **Blank tab** — check the browser console; the classic culprit is invoking a
  component with a non-object prop. Always `h(Comp, { … })`.
- **`curl 127.0.0.1:9119` refused / 401** — deployments may bind a LAN address
  behind session-cookie auth. Not a plugin outage; verify with `TestClient`.
- **Font scaling “does nothing”** — every `font-size` rule must be `em`
  relative; one hard-coded `px` defeats root-level scaling.

## Privacy & security

Read-only local reads, zero network egress, no new attack surface — the
plugin rides the dashboard’s existing authenticated HTTP interface. Full
posture in [SECURITY.md](SECURITY.md).

## License

MIT — inherited from upstream Hermes Agent (© 2025 Nous Research); portions
© 2026 Janos Toberling. See [LICENSE](LICENSE).
