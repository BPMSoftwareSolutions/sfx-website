# Formal verification

A capability's declared behavior is shown to be correct, its execution to conform to that declaration, and its effects to fulfill the business outcome it promises. The intent is [formal-verification-intent.md](formal-verification-intent.md): seven altitudes, from one SEJ expression to the records a business keeps; every scenario a Hoare triple; the fixture loop that turns a counterexample into a kept regression; and eight dispositions, never one score.

Verification is two views of Explorer. **Verify** draws one capability's circuit with every obligation it carries tied on the parts it concerns. The method that discharges the open obligation runs beneath on a board of its own, and what a result calls for is done beside it as an SEJ edit. **Ledger** draws every capability under verification by altitude, each obligation at its own disposition. No verdict is typed: a disposition is what a method's run gives under the claim rules ([data/dispositions.json](data/dispositions.json) `claims`), so nothing says more than its method did, and a result whose covered digest has moved is `STALE`.

sfx-platform builds it by [its integration plan](../../docs/formal-verification-integration.md).

This is a design, under [AGENTS.md rule 7](../../AGENTS.md). It draws what should be and shows it working by simulation. It calls no model, admits no run and touches nothing outside this folder. What the backend can't do yet is drawn working and recorded as a need ([data/needs.json](data/needs.json)), never left out.

## Run it

```
node designs/formal-verification/scripts/serve.mjs            http://127.0.0.1:4421/designs/formal-verification/, and every scene's address
node designs/formal-verification/scripts/check.mjs            every check, in about fifteen seconds
node designs/formal-verification/scripts/look.mjs <out-dir>   screenshots as a person sees them (a walk, not a check); --only review,beats-obligations,…
node designs/formal-verification/scripts/take.mjs <checkout>  take the estate's declaration and its delivery evidence again, from an sfx-embody checkout
```

Simulated data only: no sign-in, no estate, no model called, no run admitted.

## The scenes

Every use case in [data/uses.json](data/uses.json) is a scene, each ending on what it saved the person.

| Scene | What it shows |
|---|---|
| [obligations](prototype.html?scene=obligations) | The retail pickup check's obligations derived by rule from its SEJ, its face and exclusive outcomes decided with nothing run, its examples run, the decision checked against every answer the stock reader's contract allows and found to rest on an assumption, the provider's answer contract tightened, and what went stale verified again. |
| [counterexample](prototype.html?scene=counterexample) | The first revision's bounded check finds the points that break "stock covering a request makes it available": every exact fit. One becomes a fixture, runs through Node, reveals the step that decided, runs downstream into the pickup hold, and is repaired by landing the coding agent's second revision. The check runs again, the solver proves it with its receipt, and the fixture is kept. |
| [routing](prototype.html?scene=routing) | The estate's own `governed-formal-verification`, read into SEJ by rule from its declaration: its faces, routes, reachability and cycles decided. Then the intent's experiment: a copy with two verifiers' destinations swapped, which faces can't see and the routes catch, then thrown away. |
| [kernels](prototype.html?scene=kernels) | One example run in Node, Python, Java and C#, each at the revision it has pinned. Java's pin is behind, is moved, and every kernel decides the same. |
| [equivalence](prototype.html?scene=equivalence) | `approve()` as the foundry writes it from its Java: every case on the original and on the circuit, the cases that differ, the reading rule they teach, and every case and outcome reached. |
| [concurrency](prototype.html?scene=concurrency) | Two pickup holds over one store, every schedule of their calls explored, the oversell found, the hold made conditional as an SEJ edit, and every schedule of three holding. |
| [idempotency](prototype.html?scene=idempotency) | A register loses its answer and sends the hold again: the order held twice, the hold sent with the order as its key, and every schedule of two registers, one retrying, holding. |
| [trace](prototype.html?scene=trace) | The estate's delivery of `governed-formal-verification` tied out statement by statement by digest, the reader's authority, and each reading no run has shown invoked once. |
| [fulfillment](prototype.html?scene=fulfillment) | A hold tied out against the store's records: the reservation's receipt and the stock movement hold, the pickup scan not yet kept stands unobserved until it arrives. |
| [coverage](prototype.html?scene=coverage) | The ledger, every capability by altitude. A revision lands, only what it covered goes stale, and only that runs again. |

## What it holds to

1. **Obligations are derived by rule, or declared as data.** [data/obligations.json](data/obligations.json): the derivation rules (every provider call a contract face, every value step that reads an answer total, the outcomes exclusive, every example ending where it expects) and the properties declared over a run, a schedule or the business's records, each at its altitude.
2. **A disposition is what a method may claim.** [js/verify.js](js/verify.js) runs each method with the shared engine (`fixtureRunOf`, `evaluate`) over the capability's own SEJ and gives its result a disposition only through the claim rules. An obligation stands at its current results, ranked, each one press away.
3. **A verification stands on the circuit.** Each obligation is a tie numbered on the parts it ends on. Pressed, it opens over them with expected beside observed and the verdict. The method's board stands beneath on the same screen, and each of its cells opens its tie on the circuit.
4. **Every repair is an SEJ edit, before beside after.** Each act ([data/acts.json](data/acts.json)) that changes a capability is an edit under circuit maintenance's contract ([data/edits](data/edits)), applied by the shared engine and shown on the SEJ strip; the circuit is drawn again from the SEJ.
5. **The estate's declaration is read, never typed.** [data/taken](data/taken) holds `governed-formal-verification` and its delivery evidence as [scripts/take.mjs](scripts/take.mjs) took them from sfx-embody, each by digest. [js/reader.js](js/reader.js) reads the declaration into SEJ by the rules in [data/rules.json](data/rules.json), every form credited.
6. **Every scene saves the person something, and shows it.** Each ends on the Saves tile: every check its runs made beside the presses it took, worked out from the runs it kept (`gainOf` in [js/view.js](js/view.js)), the records behind it one press away. The check fails a scene that saves nothing.
7. **The code names nothing the data holds.** Capabilities, states, obligations, acts, dispositions, records, providers and outcomes are data; each glyph is a role in [data/glyphs.json](data/glyphs.json). The check fails on a literal of any of them in the code.
8. **The circuit, the shell, the dock and the player are the designs' own.** Circuit maintenance's shell, lenses, tiles, chips, `ag-dock`, morph, splitter, camera framing, layout, drawing, lights and SEJ strip; the coding agent's code in colour; the scene player the designs share. [styles/formal-verification.css](styles/formal-verification.css) lays out only what those lack, and every fixed box it draws is declared in [data/fit.json](data/fit.json).

## What is real, and what is the design's

- **Read where it is kept:** the pickup check as the coding agent declares it; `approve()` as the foundry writes it from its Java; `governed-formal-verification` and its delivery as taken from sfx-embody, by digest.
- **The design's own, under its contracts:** the pickup hold's SEJ ([data/sej](data/sej)) and its repairs; the providers' contracts and their simulated models ([data/providers.json](data/providers.json)); the kernels' observations, the invocations and the store's records ([data/evidence](data/evidence)); the solver's receipts ([data/receipts.json](data/receipts.json)).
- **Worked out from them:** every obligation derived, every method's run, every disposition, every digest and every saving.

## What the backend must add

From [data/needs.json](data/needs.json), each with the beats that rely on it and what meets it (`by`). The intent proposed ten capabilities; reconciled with what the estate and the catalogue already hold, seven are met by what is already there (the estate's `governed-formal-verification`, the capability foundation's kernel comparison and fulfillment, the run evidence reads), and three are new: deriving obligations by rule, a counterexample made a fixture, and coverage by altitude. Bounded exploration, interleavings and a solver's proof are the methods the decision methods lack.

## Cost

- **The bundle** is about 360 KB and is put together on request in about a second: every capability read, every obligation derived and every method run once, kept by digest.
- **A view, a press, a tie:** computed from results already worked out. Nothing is copied: each capability is read where it is kept, and each result names what it covers by digest.
