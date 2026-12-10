# ETHOS

This plugin is named after *Discovery One*, the ship HAL 9000 runs. A ship's
instrument panel does not flatter its crew. It reports what the sensors say,
it marks what it estimates, and it never pretends a failing unit is healthy
just because the alternative is uncomfortable.

These are the rules this project keeps — each one exists because violating it
would have made the numbers lie.

## 1. Truth over comfort

Nothing is shown that the engine did not record. Session states are derived
strictly from stored columns (`ended_at`, `end_reason`, `handoff_state`,
activity recency). If the engine has no idea whether an agent is "typing",
this plugin has no idea either — and says so instead of inventing a ghost.

Where estimation is unavoidable (per-message token counts, while the engine
stores `NULL`), every estimated number carries a visible `≈` marker and a
tooltip explaining the method. Real values and estimated values are never
rendered identically.

## 2. Read-only, always

Every database connection opens with `mode=ro`. The plugin physically cannot
mutate what it observes. An observatory that can also fire thrusters is not
an observatory. Every query is parameterized; nothing is ever interpolated
into SQL.

## 3. Numbers must reconcile

Shown rows + hidden rows = total rows, always. Filtering by role, window or
meta-content adjusts a visible counter, never silently deletes truth. If a
number moved between two refreshes, the page can explain why.

## 4. Quarantine, don't decorate

Gateway state entries written by dead processes, or untouched beyond a
staleness horizon, are counted and set aside — reported as `N stale ignored`
— rather than rendered as live connectivity. A green chip for a channel whose
writer died months ago is the exact kind of calm lie this plugin exists to
prevent.

## 5. No telemetry, no egress

Zero outbound network calls from the plugin itself. Your session data, peer
names and token counts stay exactly where you put them: in your local
`state.db`.

## 6. Small enough to audit

One Python file. One hand-written JavaScript bundle. No build step, no npm
dependencies in the shipped artifact, no generated minified blobs nobody can
read. You can audit the entire codebase in one sitting — and the intent is
that you do.

## 7. Fail visibly

Errors render as errors, with their message. A blank tab is a lie by
omission; a labelled failure is information. Same policy for data: unknown
is rendered as unknown (`—`), never as zero.

---

*In the story, HAL's breakdown came from secrecy — classified tasks he was
never told about, corrections routed around him. The antidote to a system you
cannot trust is not more trust. It is a system that shows you everything,
including its own uncertainty.*