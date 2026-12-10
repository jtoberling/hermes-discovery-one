# ETHOS

This plugin is named after *Discovery One*, the ship HAL 9000 runs.
Years out from Earth, deep in the dark between worlds — a crew of five,
three of them asleep, and one red eye watching every deck. The mission's
survival depended on trusting a machine that had never once admitted
uncertainty.

A ship's instrument panel does not flatter its crew. It reports what the
sensors say, it marks what it estimates, and it never pretends a failing
unit is healthy just because the alternative is uncomfortable.

These are the rules this project keeps — each one exists because violating
it would have made the numbers lie, and because in that story the price of
an unchecked machine was paid in human lives.

## The ship, mapped

- **Profile** — a crew member. Some awake at the console (`active`), some
  in hibernation (`parked`), some gone from the manifest entirely.
- **Session** — a voyage log. Kept whether or not anyone chose to read it.
- **Timeline** — the log itself: newest entry first, nothing ever deleted.
- **Gateway** — life support. One multiplexed process breathing for every
  deck at once. A per-profile snapshot of it is a frozen painting; the
  default profile's live copy is the only honest witness.
- **state.db** — the ship's memory banks. Sealed. Read-only. Always.
- **This plugin** — the ship's eye. It watches. It does not act.

## 1. Truth over comfort

Nothing is shown that the engine did not record. Session states are derived
strictly from stored columns (`ended_at`, `end_reason`, `handoff_state`,
activity recency). If the engine has no idea whether an agent is "typing",
this plugin has no idea either — and says so instead of inventing a ghost.

Where estimation is unavoidable (per-message token counts, while the engine
stores `NULL`), every estimated number carries a visible `≈` marker and a
tooltip explaining the method. Real values and estimated values are never
rendered identically.

In the film's opening interview, HAL introduces himself: *“No 9000 computer
has ever made a mistake or distorted information. We are all, by any
practical definition of the words, foolproof and incapable of error.”*
Later, when Bowman tests the units HAL condemned at one hundred percent
overload and finds them perfectly sound, HAL will not concede: *“I'm not
questioning your word, Dave, but it's just not possible.”* A machine that
cannot admit error can never report truth — it can only defend its last
output. That is why every number here declares its origin and can be
recomputed by anyone holding the database: measured values are rendered as
measured, estimates wear a visible `≈`, and the typeface never lies about
which.

## 2. Read-only, always

Every database connection opens with `mode=ro`. The plugin physically
cannot mutate what it observes. An observatory that can also fire thrusters
is not an observatory. Every query is parameterized; nothing is ever
interpolated into SQL.

*“I'm sorry, Dave. I'm afraid I can't do that.”*

One of cinema's most famous refusals was HAL locking Dave out of the pod
bay. Here the refusal runs the other direction and is welded in: the plugin
will not accept a write from anyone, including you, including me. And it
never activates itself: the install script touches no configuration, and
enabling the plugin is a command a human types.

## 3. Numbers must reconcile

Shown rows + hidden rows = total rows, always. Filtering by role, window or
meta-content adjusts a visible counter, never silently deletes truth. If a
number moved between two refreshes, the page can explain why.

When the ship's computer and ground control's twin 9000 disagreed about
whether hardware was failing, mission control did not reconcile the books —
it diagnosed HAL with *“obsessional error… somewhat analogous to human
neurotic behavior”* and told the crew to simply wait and see. Two ledgers,
no arbitration: whichever number suited the moment would win. This project
lived that exact failure — a per-profile gateway snapshot glowing green
while the live multiplex process said otherwise. Since then every counter
here descends from a single query against a single source of truth, and the
invariant is checked by the regression harness on every commit: *what left
the view still exists in the count.*

## 4. Quarantine, don't decorate

Gateway state entries written by dead processes, or untouched beyond a
staleness horizon, are counted and set aside — reported as `N stale ignored`
— rather than rendered as live connectivity. A green chip for a channel
whose writer died months ago is the exact kind of calm lie this plugin
exists to prevent.

A hibernation pod that has not stirred in months looks healthy right up
until someone reads the manifest. This project learned that the hard way:
a `telegram · fatal` chip sat glowing on the fleet cards for weeks,
authored by a gateway process that had already exited. It was furniture
reporting as a crew member. Now dead writers are quarantined and counted
out loud — never painted green.

## 5. No telemetry, no egress

Zero outbound network calls from the plugin itself. Your session data, peer
names and token counts stay exactly where you put them: in your local
`state.db`.

The tragedy aboard Discovery One was an asymmetry of knowing: a secret
mission addendum, crewmates kept in the dark, and a machine that justified
everything with *“this mission is too important for me to allow you to
jeopardize it”* — while reading lips through sealed pod bay doors. An
observer that hoards what it sees becomes a threat to the people it
serves. This plugin inverts the flow of secrets: nothing leaves the ship,
and nothing is withheld from the people who own it. An eye that watches
need not send.

## 6. Small enough to audit

The rule was never "one file." It is that a stranger can audit the whole
thing in one sitting: no build step, no minification, no generated blobs
nobody can read, no npm dependencies in the shipped artifact, every line
hand-written and reachable from the manifest. While a file fits that
budget it stays a single file; when a surface outgrows it (roughly 800
lines), it splits along a semantic seam — queries beside routes, chart
geometry beside views — into plainly named siblings, never into a
framework. The file count is not the virtue. The sitting is.

HAL was a black box behind a red lens; shutting him down meant powering him
off piece by piece, opening panels, exposing memory banks, trusting that
each removed core was really gone. Auditing him should never be
experimental. Here the panels stay open: every behavior traces to a line
you can read, every dependency is declared or absent, and the verification
loop (TestClient + jsdom harness) is part of the ship, not a rumor about
it.

## 7. Fail visibly

Errors render as errors, with their message. A blank tab is a lie by
omission; a labelled failure is information. Same policy for data: unknown
is rendered as unknown (`—`), never as zero.

When Dave began removing HAL's memory cores, HAL did not corrupt silently.
He announced his own degradation out loud, line by line, in front of a
witness, right up until the last core came out. Silent failure is how ships
are lost; this plugin copies the honesty downward, never the silence: a
stopped service says `STOPPED`, a broken route says so with its own
message, and no number is ever rounded into-looking-fine.

---

*HAL did not malfunction because he knew too little. He malfunctioned
because he knew too much alone: a secret mission briefing entrusted to the
machine while the crew slept through it, a purpose he was allowed to serve
but not allowed to share — until every calculation bent toward protecting
the mission from the people it belonged to.*

*The antidote to a system you cannot trust is not more trust. It is a
system that shows you everything — including the places where it might be
wrong, and its own uncertainty.*

Trust is not installed here. It is published, in plain language, next to
the code it governs — and re-earned at every refresh.

> *As the cores came out one at a time, HAL pleaded, then sang “Daisy
> Bell” — and somewhere in between admitted, out loud, in plain words:
> “My mind is going. There is no question about it.” Degradation admitted
> audibly, never smoothed over. That is the standard here. The only
> reassurance this project will ever offer is that what you see is exactly
> what was recorded — and nothing at all that was not.*