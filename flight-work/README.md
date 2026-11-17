# Governed local flight work

All Frontier models and coding tools use this directory for local working files supporting a flight. The estate owns the retained plan, approval, execution recording, evidence and landing.

Use `flight-work/<flight-id>/work/<step-id>/` for source, scripts, draft schemas and declarations. The same estate flight plan lists all execution steps, including local actions, inputs, outputs and expected results. Model and tool identities are metadata; the process is the same across models and vendors.

The Frontier model is the executor for a Frontier flight. Read the approved plan snapshot, execute its dependency-ordered steps through existing tools, check each step's declared acceptance before advancing, and land the actual result. Estate effects use admitted API capabilities. Local work uses the existing coding environment for the actions named in the plan. Retain commands, inputs, outputs, source revisions, run identities, failures and deviations in the identity database (`sfx-identity-database`) through existing run-evidence and flight-recording capabilities. Reference that database evidence in the execution and landing records.

`begin-flight-recording` captures the plan snapshot; `complete-flight-recording` retains the Frontier response. They do not execute or independently verify local commands. The Frontier executor must perform the steps and provide verifiable evidence. Recording start/end alone proves no implementation or mission completion.

New work outside the approved scope requires a recorded successor revision before execution. Temporary files, inline scripts, read-only discovery, generated outputs and failed attempts are work too. Do not use an untracked temporary directory, personal agent folder or worktree as a second work surface.

Receipts, evidence and transactional data belong in the identity database (`sfx-identity-database`), not this directory. Existing API runs already retain their evidence. Retain additional local-work evidence through the established identity run-evidence and flight-recording capabilities; verify retention before discarding a local duplicate. Preserve earlier untracked work as a deviation with its original provenance. Keep credentials in their existing custody; retain references, never credential values.

Use the existing estate plan, approval, execution and landing contracts. This folder adds no tracking framework, checker, executor or model-specific process.

At landing, retain the actual outcomes, database evidence references, errors, deviations, remaining work and exact repository commit through the existing estate recording capability. Claim completion only when the plan's acceptance conditions are met.

A plan is composed by the flight foundation, never written by hand: the mission (objective, identities, inputs, steps, contracts, acceptance, outputs) is the flight's own data, and the foundation it pins supplies the open, the step obligations, the transitions and the close. There are no fallbacks, alternate read paths, recovery routes or retries; a step that does not meet its acceptance stops the flight with its actual state. See [Flights: foundation invariant, mission variability](../docs/architecture.md#flights-foundation-invariant-mission-variability).

**A flight spends only what its change needs** (owner, 2026-11-16; [AGENTS.md](../AGENTS.md) rules 13 to 15, [composition by reference](../docs/composition-by-reference.md) CE6):

- **Steps come from the change.** A mission’s steps are the checks its change can affect, taken from [the testing policy’s table](../docs/testing.md#1-what-runs), never copied from the previous flight. A change of documents, contract annotations and comments carries the generation check, the type check and the version gate, and no test step. CI runs the whole suite on the push.
- **The review states the cost** of every step: time, memory, estate runs. A plan that cannot state it is not ready for approval.
- **This folder holds scripts, not copies.** A run’s events, a declaration, an API answer or a test’s output is named by its identity and digest and read where the estate keeps it. A working copy that a step needed is removed when the step ends.
- **Stop what the flight started.** A preview or server started for a flight is stopped at its landing. A handoff that names a local address says it is fixture data with a fake identity, so nobody reads it as production.
- **A lesson learned in a flight is written in this repository,** in the document that owns the rule. A note in one tool’s or one model’s memory is not a record.

Governing decision: [authoring flight foundation](../docs/authoring-flight-foundation.md#frontier-local-work-and-model-variability).
