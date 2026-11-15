# Security Policy

## Design posture

- **Read-only by construction.** All SQLite connections use `mode=ro` URIs;
  the plugin has no write path to any Hermes state.
- **Parameterized SQL only**, including `LIKE` operands — no string
  interpolation reaches the query planner.
- **Input validation.** Profile names must match
  `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$` and reject `..`; limits and enums are
  enforced via FastAPI `Query` constraints.
- **Payload clipping.** Message bodies and tool arguments are clipped
  server-side by default (raise explicitly with `full=true`).
- The plugin makes **no outbound requests** and introduces no new listeners;
  it rides the dashboard's existing authenticated HTTP surface.

## Known boundaries

- Authorization is delegated to the dashboard itself: anyone who can reach
  the dashboard can read session metadata through this plugin. Bind the
  dashboard to trusted networks only.
- `full=true` intentionally lifts clips — do not expose it beyond trusted
  users.

## Reporting

Report vulnerabilities privately to the maintainer (J). For Hermes Agent
core issues, follow upstream Hermes Agent security guidance. Please do not
open public issues for security problems.
