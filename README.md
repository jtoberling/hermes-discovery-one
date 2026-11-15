# Mission Control — Hermes Dashboard Plugin

A hierarchical drill-down tab for the [Hermes Agent](https://hermes-agent.nousresearch.com)
web dashboard: **fleet → profile → session → message timeline**, backed by
read-only queries against each profile's `state.db`.

Born from an audit of the `hermes-activity.sh` CLI prototype: every bug it had
(window leaks, counter inflation, unquoted SQL, missing validation) is closed
here, and the semantics are honest — counters distinguish *shown*,
*hidden-by-window*, and *internal meta rows*.

*(Screenshot contributions welcome — the tab speaks for itself.)*

## Features

- **Fleet view** — one card per Hermes profile: gateway state, platform
  connectivity chips, last activity, session/open/message/token counts.
- **Session list** — newest-first, time window (5m…All), free-text filter over
  peer/title/user, per-session message/tool/token counters, and an
  **honest state badge** (`active` / `idle` / `open` / `ended` / `handoff`),
  derived strictly from stored columns — no fictional statuses.
- **Message timeline** — newest-first, per-message timing gaps (`+2.5s`),
  token counts, expandable **tool-call arguments** (pretty-printed JSON),
  role-visibility pills, long-body clamp/expand.
- **Live refresh** — central ticker with selectable interval
  (15s / 30s / 1m / 5m / **Off**), manual ⟳ Refresh on every view,
  last-update stamp.
- **View preferences** — font size (S/M/L, true proportional scaling),
  density (cozy/compact); persisted in `localStorage`.
- **Safety posture** — SQLite opened `mode=ro` with `busy_timeout` (safe next
  to a live gateway), fully parameterized SQL, regex-validated profile names,
  `session_meta` rows counted but never rendered.

## Requirements

- Hermes Agent with the web dashboard (`hermes dashboard`), any recent version.
- The dashboard process must be able to read `~/.hermes/**/state.db`
  (read-only is sufficient).
- No build step: the frontend is a hand-written ES5-safe IIFE using the
  official plugin SDK (`window.__HERMES_PLUGIN_SDK__`). No npm dependencies
  ship with the plugin.

## Installation

1. Copy the plugin into place:
   ```bash
   ./install.sh            # rsyncs plugin/dashboard/ → ~/.hermes/plugins/mission-control/dashboard/
   ```
2. Grant consent (opt-in gate, see GHSA-mcfc-hp25-cjv7):
   ```bash
   hermes plugins enable mission-control
   ```
3. Mount the API routes (routes mount **only at process startup**):
   ```bash
   systemctl --user restart hermes-dashboard   # adjust unit name to your setup
   ```
4. Open the dashboard, hard-refresh (**Ctrl+Shift+R**) — the *Mission Control*
   tab appears in the sidebar. UI-only changes (`dist/*`) hot-load; any change
   to `plugin_api.py` or `manifest.json` requires the restart again.

Uninstall: `hermes plugins disable mission-control`, remove
`~/.hermes/plugins/mission-control/`, restart the dashboard.

## Repository layout

```
plugin/dashboard/
  manifest.json      plugin descriptor (tab, entry, css, api)
  plugin_api.py      FastAPI router, mounted at /api/plugins/mission-control/
  dist/index.js      frontend (React via plugin SDK, no build step)
  dist/style.css     styles (typography in em — enables S/M/L scaling)
install.sh           rsync deploy to ~/.hermes/plugins/
tests/harness.js     jsdom + real React 19 regression harness
design/              original standalone mockup (template.html + generator)
```

## Development & verification loop

Edit the workbench copy, verify, deploy — never deploy untested:

1. **API** — FastAPI `TestClient` against `plugin_api.py` (no auth involved,
   exercises routes/SQL/param renames) using the hermes-agent venv python.
2. **UI** — `BUNDLE=<path-to-dist/index.js> node tests/harness.js`: drives the
   IIFE through fixture data in jsdom with the *real* React from the dashboard
   web build, walks fleet → profile → session, clicks every control, asserts
   zero console problems. Fixtures and assertions change **together**.
3. `./install.sh`; restart the dashboard **only** if `plugin_api.py` or
   `manifest.json` changed.
4. Commit only after both checks pass.

## Troubleshooting

- **"Error: Plugin not found" on the page** — usually *not* a broken plugin.
  Most likely the plugin is missing from `plugins.enabled` (consent gate), or
  a request used a **reserved query key**. `profile` is a gateway-reserved
  parameter: sending `?profile=X` scopes the request to profile X's own plugin
  set and 404s if the plugin isn't enabled there. This plugin therefore uses
  `mc_profile`. Never name a query parameter `profile`.
- **Routes 404 after editing `plugin_api.py`** — routes mount at startup only;
  restart the dashboard service (it is often a **user** unit:
  `systemctl --user …`, not `sudo systemctl …`).
- **Blank tab** — check the browser console; classic culprit is invoking a
  component with a non-object prop (`h(Comp, array)`). Always pass prop
  objects.
- **`curl 127.0.0.1:9119` refused / 401** — deployments may bind a LAN address
  with session-cookie auth. That is not a plugin outage; verify with
  `TestClient` instead.
- **Font scaling "does nothing"** — every `font-size` rule must be `em`
  relative; a single hard-coded `px` defeats root-level scaling.

## Data & privacy

The plugin performs **reads only**, against local SQLite files owned by your
own Hermes installation. It sends nothing anywhere; all traffic stays on the
dashboard's own HTTP surface, behind its authentication.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). All project documentation, comments
and commit messages are in **English**.

## License

MIT — see [LICENSE](LICENSE). Inherited from upstream Hermes Agent
(© 2025 Nous Research); portions © 2026 Janos Toberling.
