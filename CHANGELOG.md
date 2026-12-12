# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow SemVer.

## [0.11.1] - 2026-12-13
### Fixed
- d1TimeAgo floored the wrong operand (left side only), leaking SQLite REAL
  epoch fractions into "last activity" tiles ("56.3926...s"). The difference
  is now floored as a whole.
- Verified against the real profile store through a guarded harness serving
  the actual plugin_api.py router + actual desktop/plugin.js in Chromium:
  fleet cards, chips, controls render; unauthenticated access fails loudly
  (401 surfaced in-UI), never blank-fakes.

## [0.11.0] - 2026-12-12
### Changed
- Desktop Plugin SDK port: the full MissionControl UI (fleet/profile/session/
  timeline/metrics views, spark ranges, density + font controls, refresh
  options, cookie-backed prefs, ETHOS panel) now runs as a single
  self-contained ESM module (`desktop/plugin.js`) under the new webapp plugin
  host — vendored verbatim behind a local React/hooks/fetch shim.
- Embedded style.css; no external asset dependency, no DOM/script injection.
- Built-in fallback fleet-overview page if the backend is unreachable.

## [Unreleased]

### Changed
- **Repository layout flattened for catalog admission**: `plugin/plugin.yaml`
  and `plugin/__init__.py` moved to the repo root, `plugin/dashboard/` to
  `dashboard/` — matching the accepted agent-galaxy pattern so
  `hermes plugins validate .` passes at the repo root and a catalog clone
  finds the manifest where the installer expects it. `install.sh`,
  harness BUNDLE path, demo.html and docs updated accordingly. No runtime
  behavior change (same files, same versions).
- Generated `design/mockup.html` removed from the working tree; it stays
  gitignored and rebuildable via `design/build_mockup.py`.

## [0.9.0] - 2026-12-13

### Added
- **Graph range control ends at `All`** instead of 90 d: `minutes=0` opens
  the window at the oldest message any profile store holds, bucket grid
  adapts (48 points), and the response flags `all_time` + `start`.
- **Windowed in/out token tile follows the graph range**: each fleet card
  shows engine-recorded session input/output tokens summed for the SELECTED
  window (`win_in`/`win_out`/`win_sessions` from the sessions table — exact
  figures, not char-guesses). The lifetime cumulative sum survives inside
  the tile tooltip; `All` reproduces it exactly.
- **Per-page preference cookies**: chrome (font/density/auto-refresh),
  fleet view (sort/order/graph-range) and metrics view (range) each persist
  on their OWN cookie (`d1-prefs-global`, `d1-prefs-fleet`,
  `d1-prefs-metrics`; path=/, 1-year max-age, SameSite=Lax). Cookies survive
  browser restarts and session changes; localStorage remains as mirror and
  legacy-blob migration source (one-time seed into scoped cookies).
- Metrics-view Range selection now persists (was reset every mount).

### Fixed
- **Compact mode is a real density switch**: previously four paddings nobody
  noticed. `.mc-dense` now tightens grid gap, card padding/radius, tile
  sizing, label scale, chip size, row heights, tabbar/crumbs spacing and
  spark height together — visibly different at a glance. Interactive
  elements keep >=30px touch geometry.
- `sparkRange=0` (All) survived persistence: `loadPrefs().sparkRange || 1440`
  would have silently reset it to 24 h (0 is falsy) — now null-checked.

## [0.8.0] - 2026-12-11

### Added
- **Fleet sparkline ranges extended 5 m … 90 d** (`Graph:` control): 5 m /
  1 h / 24 h / 7 d / 30 d / 90 d. Backend `/fleet/spark` window bound raised
  10 080 → 129 600 minutes; bucket count adapts per range (10…30 points).
- **Exact numbers are always visible, never hover-only**: the card caption
  carries `Σ <msgs> msgs · [≈]<tok> tok · peak <n>/bucket`; windows of ≤12
  buckets additionally print the per-bucket message count above each bar;
  start/middle/end timestamps anchor the x-axis (HTML row — SVG text would
  stretch under `preserveAspectRatio="none"`).

### Fixed
- **Σ tokens in/out tile restored** on every fleet card — 0.7.0 removed it;
  J was right that deleting recorded figures is not a fix. Back with an
  explicit `Σ` label and a tooltip disclosing these are LIFETIME cumulative
  engine-recorded input/output tokens across every session ever stored
  (prompt tokens resend each turn ⇒ input grows with conversation length);
  the graph beside it is the recent-window view. The two answer different
  questions; neither replaces the other.
- **Corrupt localStorage key repaired**: the prefs key had degenerated to
  `hermes…ings` (U+2026 mojibake) in 0.7.0's bundle — silently splitting
  stored preferences from their readers. Key restored to
  `hermes-discovery-one-settings` with a one-time migration that carries
  any data stored under the corrupt key over and deletes the dead key.
  Harness F1 made null-safe so a missing key fails as a report, not a crash.

## [0.7.0] - 2026-12-10

### Changed
- **Fleet main screen: activity graphs replace the mystery tile.** Every
  agent card used to end with a raw `tokens in/out` pair — two cumulative
  lifetime sums (e.g. `1.2B/10.7M`) with no window, no explanation, and no
  way to tell a busy agent from a dead one. Removed. Each card now carries
  an honest per-bucket activity graph (`GET /fleet/spark`: ONE grouped
  SELECT per profile state.db, epoch-aligned buckets, exact message counts;
  token figures char-estimated and marked \u2248 when the engine recorded
  none). A `Graph: 24 h | 7 d` range control sits in the toolbar and
  persists like the other display prefs.
- Empty states are explicit, never silent blanks: profiles whose store has
  no `state.db` say so; windows with zero messages render
  \"quiet \u2014 0 messages in window\" (absence of activity is data).
- `tok()` gained a billions tier (`1.2B`) for the remaining session-level
  cumulative figures.

### Notes
- index.js grows past the \u2248800-line audit budget (~870). The host loads
  exactly ONE entry script per plugin (manifest `entry` is a single path;
  no build step allowed by ETHOS \u00a76), so splitting is not available
  without inventing a bundler. Kept single-file with section banners;
  revisit if the host ever supports multi-entry.

## [0.6.2] - 2026-12-10

### Fixed
- **Gold-chart bug**: the host theme maps `--color-primary` to cream
  (`#ffe6cb`, a *text* token, not an accent) and `--color-warning` to gold
  (`#ffbd38`). Chart bars borrowed both tokens, so every bar rendered gold.
  Data-viz now uses a plugin-scoped fixed palette (`--mc-blue` messages /
  `--mc-terra` tool overlay / green token line via the semantic success
  token); user-role labels moved to a soft sand tone. Host semantic tokens
  are only consumed where their meaning is real (success/destructive).

## [0.6.1] - 2026-12-10

### Fixed
- **Metrics chart time axis**: tick labels were hard-coded HH:MM at every
  8th bucket — on a 30-day range they showed meaningless clock times and
  repeated identically; sub-30-min ranges had no second resolution at all.
  Ticks are now range-aware: HH:MM:SS under 30 min span, HH:MM up to two
  days, DD.MM. beyond, with consecutive duplicates suppressed. Bar hover
  tooltips always carry the full timestamp via the shared hhmmss() helper
  (same-day clock, cross-day date+clock) instead of the abbreviated tick.
- **SVG stretching**: `preserveAspectRatio="none"` warped bars and tick
  text on wide containers; default `meet` keeps geometry exact and the
  CSS height cap letterboxes instead of distorting.
- **Bucket-size tile** rounded seconds to minutes ("0 min" for a 5-minute
  range); now unit-aware (s / min / h). Harness phase F extended: tick
  format + uniqueness, tooltip contract, bucket label.

## [0.6.0] - 2026-12-10

### Added
- **Per-agent Metrics tab** (profile view): time-series activity chart —
  message bars with tool-call overlay, token sparkline, range selector
  (5m … 30d), totals tiles. Token figures are engine-recorded when
  available, otherwise clearly marked as ≈ char estimates; bucket size
  disclosed on every figure. New read-only `/timeseries` endpoint.
- **Tool-result parsing**: `role=tool` bodies (JSON envelopes with
  output/content/exit_code/success/lint/…) are parsed into metadata
  badges + readable substance instead of raw JSON soup; long responses
  collapse behind an explicit "show full response" control.
- **Full-text toggle** in the session toolbar: lifts the 6k-char body
  clip to the backend's 100k limit on demand (was unreachable before —
  the `full` parameter existed but no UI could set it).
- **Fleet agent ordering**: sort by Discovery / Name / Last run /
  Messages / Tokens, ascending/descending flip; choice persisted in
  localStorage alongside font size and refresh interval.

### Changed
- Switching agents from the fleet page now clears the data-scoped search
  filter — a stale filter no longer silently empties the next profile.
- localStorage prefs writes merge instead of clobber (sort choice and
  display prefs coexist).
- ETHOS §6 rewritten: the invariant is *auditability in one sitting*,
  not a literal file count — files split along semantic seams (~800-line
  budget) instead of pretending complexity away. README updated to match.

### Fixed
- React warning: SVG `text-anchor` → `textAnchor` (harness caught it).

## [0.5.0] - 2026-12-10

### Added
- **ETHOS button in the titlebar**: opens an accessible modal (aria-modal,
  ESC-to-close, backdrop-click close) presenting the seven operating
  principles condensed from ETHOS.md; footer points to the verified full
  text in the repo. Harness phase E asserts open/content/close paths.

## [0.4.0] - 2026-12-10

### Added
- **Changed-since-last-poll highlighting**: each view diffs consecutive
  polls and marks only what moved — fleet cards whose gateway state,
  channels or counts changed (`Δ N changed since last poll` chip), session
  rows whose state/message-count/recency moved, timeline rows carrying
  unseen message ids (`Δ N new`). Filter/window/scope changes silently
  re-baseline: a filter change is never reported as movement. Identical
  consecutive polls mark nothing (dedup semantics, watchdog-style).
- **Narrow-viewport layout** (≤480px): single-column grid, wrapping
  titlebar/live cluster, stacked timeline rows, full-width search —
  phone-first pass borrowed from fleet-control practices.

## [0.3.0] - 2026-12-10

### Changed
- **Project renamed**: *Mission Control* → **Discovery One**
  (`hermes-discovery-one`). Plugin id, tab path (`/hermes-discovery-one`),
  API mount (`/api/plugins/hermes-discovery-one/`), install destination
  (`~/.hermes/plugins/hermes-discovery-one/`) and the GitHub repository all
  carry the new name. Existing installs must re-enable under the new id.
- Session statistics bar moved above the timeline at readable size; fleet
  card metric tiles moved directly under the profile name.

### Added
- **ETHOS.md** — the project's operating principles, referenced from
  README; expanded with verified *2001* lore (every film quotation checked
  against the published screenplay/transcripts: BBC interview, AO-units
  exchange, “obsessional error” diagnosis, pod-bay refusal, *Daisy Bell*
  degradation) plus a “ship, mapped” glossary tying HAL's systems to
  plugin concepts.
- Per-message **sender tag** on user rows: parsed from the embedded gateway
  origin JSON (`user_name`/`user_id`), falling back to the session peer with
  an explicit tooltip distinction.
- Age-based staleness quarantine: gateway entries untouched for >7 days are
  counted as `stale ignored` even when their writer PID looks alive.
- **Offline demo page** (`docs/demo/demo.html`): the shipping bundle rendered
  against synthetic fixtures — try the product without a Hermes install.
- README rewritten with screenshots sourced from the synthetic demo.
- **Human-readable timing gaps**: milliseconds → seconds → minutes → hours
  (`+6850.0s` became `+1.9h`).
- **Channel display**: colored source chips (`matrix`, `telegram`, `signal`,
  `kanban`, `cron`, `tui`, `subagent`, `oneshot`, `cli`, `local`, …) on
  profile rows and the session toolbar, plus per-profile channel breakdown
  (top 8 sources with counts) on fleet cards; unknown sources degrade to a
  neutral `ch-other` style.

### Fixed
- Timeline rows from previous days now show `MM-DD HH:MM` instead of a bare
  clock time (same-day rows stay `HH:MM:SS`).

## [0.2.0] - 2026-11-15

### Added
- Tool-call **arguments** on the timeline: clickable chips expanding to
  pretty-printed JSON, with length/truncation indicators.
- Per-message **metrics**: timing gap to previous row, token count; session
  footer shows summed input/output/reasoning tokens from real columns.
- **Honest session-state badges** (`active`/`idle`/`open`/`ended`/`handoff`),
  derived from `ended_at`, `end_reason`, `handoff_state` and activity
  recency; `last_activity_description` exposed as tooltip. Archived and
  hidden sessions excluded from listings.
- **Refresh interval selector** (15s / 30s / 1m / 5m / Off) with central
  countdown, last-update stamp, and manual Refresh on all three views.
- **Font size S/M/L** and **density toggle**, persisted in `localStorage`.
- Role-visibility pills (user/assistant/tool/system) on the timeline.
- `open` session count on fleet profile cards.
- Regression harness extended to ~20 assertions covering all controls.

### Fixed
- Font scaling was inert because most rules hard-coded `px`; typography is
  now fully `em`-relative.
- `?profile=` query parameter collided with the gateway's reserved scope key
  (surfaced as `Plugin not found`); renamed to `mc_profile`.
- Profile-view user filter was dead (toolbar lost its state binding).
- Timeline ordering defaulted correctly to newest-first; default message
  scope is full history.

## [0.1.0] - 2026-11-15

### Added
- Initial plugin: fleet → profile → session → timeline drill-down with hash
  breadcrumbs, window/scope segmentation, search.
- Read-only SQLite access (`mode=ro`, `busy_timeout`), fully parameterized
  SQL, validated profile names (closes the CLI prototype's injection and
  quoting holes).
- Honest counters (shown / hidden-by-window / hidden `session_meta` rows).
- FastAPI backend (`/health`, `/overview`, `/profiles/{name}/sessions`,
  `/sessions/{id}/messages`) + jsdom/React-19 regression harness.
