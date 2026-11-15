# Contributing

Thanks for interest. Small project, strict habits — the rules below exist
because each one corresponds to a bug that actually happened during
development.

## Language

All documentation, code comments, commit messages and UI strings are in
**English**.

## Ground rules

- **Read-only data access.** The plugin must never write to any `state.db`.
  Open SQLite with `mode=ro` + `busy_timeout`; parameterize every query,
  including `LIKE` patterns.
- **No fictional data.** Session state is derived only from stored columns
  (`ended_at`, `end_reason`, `handoff_state`, activity timestamps). If the
  engine does not record something (e.g. "typing"), do not invent it —
  expose the nearest honest signal (e.g. `last_activity_description` as a
  tooltip) and say so.
- **Counters must reconcile.** Every row that is filtered out of a view is
  accounted for in the footer (shown / hidden-by-window / hidden-meta).
- **Reserved query keys.** Never introduce a query parameter named `profile`
  (gateway-reserved; it hijacks request scoping and surfaces as
  `Plugin not found`). Prefix plugin-specific params (`mc_profile`).
- **Props are objects.** The dashboard ships React 19; invoking a component
  with a non-object prop (`h(Comp, array)`) misbehaves. Always
  `h(Comp, { … })`.
- **Typography in `em`.** Root-level font scaling (S/M/L) only works if no
  rule hard-codes `px` font sizes.

## Frontend constraints

The bundle is a hand-written ES5-safe IIFE consuming
`window.__HERMES_PLUGIN_SDK__` (React, hooks, `fetchJSON`, utils). There is
deliberately **no build step**; do not add npm dependencies to the shipped
artifact. Keep it that way unless there is a strong reason.

## Verification loop (required before deploy and commit)

1. **Backend** — FastAPI `TestClient` against `plugin_api.py` via the
   hermes-agent venv python. Cover new routes and renamed params.
2. **Frontend** — `BUNDLE=plugin/dashboard/dist/index.js node tests/harness.js`
   (needs jsdom + the dashboard web build's React; see header of the harness
   file). Walks fleet → profile → session, clicks every control, asserts zero
   console problems. When you change the bundle, update fixtures **and**
   assertions in the same commit.
3. `./install.sh`, then restart the dashboard service **only** if
   `plugin_api.py` / `manifest.json` changed (routes mount at startup only).

A PR that skips step 2 will be asked to add the failing assertion first.

## Commit style

Imperative subject, conventional prefixes (`feat:`, `fix:`, `chore:`…), one
logical change per commit. Mention the root cause in the body for fixes —
`fix: X` alone is not a diagnosis.

## Versioning

Semver in two places that must stay in sync: `plugin/dashboard/manifest.json`
and `VERSION` in `plugin/dashboard/plugin_api.py`. Record user-visible
changes in `CHANGELOG.md`.
