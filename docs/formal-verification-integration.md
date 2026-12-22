# Formal verification in sfx-platform: the integration plan

**As of:** 2026-12-19. **For:** sfx-platform's coding agent.

**The design:** [`designs/formal-verification/`](../designs/formal-verification/README.md) in sfx-website, at the commit of 2026-12-19 that adds this plan (`git log -1 --format=%H -- docs/formal-verification-integration.md`). Its <!--fact:scenes-->ten<!--/fact--> scenes (<!--fact:scene-ids-->`concurrency`, `counterexample`, `coverage`, `equivalence`, `fulfillment`, `idempotency`, `kernels`, `obligations`, `routing` and `trace`<!--/fact-->) are this plan's acceptance. They play the intent's own examples end to end. The retail pickup check has its obligations derived and discharged. A counterexample is kept as a fixture and followed through the loop. The estate's own `governed-formal-verification` has its routes proved and its delivery tied out. `approve()` is shown to do what its Java did. A pickup hold is held to safety under every interleaving, to what its provider promises when called again, and to the store's records. Each kernel is shown to decide the same. The ledger runs again only what changed. The design names <!--fact:uses-->ten<!--/fact--> use cases, and each is a scene.

**Adopt these three plans first:**

- [The shared SEJ engine](sej-engine-integration.md): the engine every circuit is drawn by, the shell and its dock, the one splitter, `fixtureRunOf`, and the kernels over every provider.
- [The coding agent](coding-agent-integration.md): projects, a capability's SEJ and fixtures, and the subject the pickup check is read from.
- [SideFX Foundry](foundry-integration.md): Java written as SEJ by rule, and every case run on the original and on the circuit. The equivalence scene stands on it.

**Read against:** sfx-platform with those three plans landed on it, with a clean working tree. Above all:

- `live-circuit/circuit/shell/data/navigation.json`, Explorer's view bar and the shell's dock;
- the shared engine (`from-sej`, `sej`, `layout`, `draw`, `lights`, the SEJ strip and the feature reveal) and the camera's `framing`;
- the coding agent's capability documents and their fixtures;
- the foundry's writer, its cases and its parity.

Read this plan whole before you change anything. It makes every choice the work needs and gives each its reason. Nothing in it is open, and nothing in it is for you to decide or to ask the owner about. Where a document in sfx-platform says otherwise, step 1 corrects that document as written here. Where this plan says nothing, the design is the answer: do what it does.

**sfx-website is not the change surface.** Every change this plan names is made in sfx-platform. Change nothing in sfx-website. Nothing in sfx-platform reads, imports, links or pins sfx-website, during the work or after it:

- no importer;
- no sync;
- no tool pointed at sfx-website;
- no path or URL to it in any file.

Read this plan and the design once, as the specification, and write what they say into sfx-platform's own source. Take the design's JSON and stylesheet as text, changed only where a decision below says. From then on those files are sfx-platform's, changed in place. The adoption commit's message names the design commit it was read at. No file does.

## What the owner asked for

The owner, 2026-12-19: “Let's proceed with the formal verification design scenes, and then update the integration documentation so that sfx-platform can integrate the design effectively like it has in our recent work.” And: “We've recently implemented the sidefx-foundry that can connect to GitHub repos. We've recently implemented the coding agent frontend kernel, projects, and transformation from code files to SEJ scenario circuits. We have a huge headstart. We just to pull all this stuff together.”

The intent's objective is the design's: “Establish that a capability's declared behavior is correct, that its execution conforms to that declaration, and that its actual effects fulfill the intended business outcome.” And on what the engineer sees: “We will resist reducing all of that to a single confidence score. An engineer should be able to distinguish exactly what has been established, how it was established and what remains unknown.”

## What you are building

Verification, a view of Explorer. A capability opened in Explorer has two more views in its view bar:

1. **Verify.** The capability's circuit across the top. Each obligation it carries is numbered on the parts its tie ends on. Beneath it, the method that discharges the open obligation runs on a board of its own: the points of a domain, the schedules of overlapping runs, the kernels side by side, the statements the estate executed, or the records a business keeps. Beside the result is what it calls for, done as an SEJ edit. Above both, the <!--fact:facets-->eight<!--/fact--> facets the intent names, each a tile counting the obligations it concerns. A counterexample is followed through the loop of <!--fact:loop-steps-->eight<!--/fact--> steps, from the point that breaks the obligation to the fixture kept against it.
2. **Ledger.** Every capability under verification, each drawn as its own circuit. Every obligation it carries sits at one of the intent's <!--fact:altitudes-->seven<!--/fact--> altitudes (<!--fact:altitude-ids-->`expression`, `scenario`, `circuit`, `provider`, `kernel`, `runtime` and `business`<!--/fact-->), each at its own disposition, never one score. Verify what's stale or new runs again only what a change made stale.

The <!--fact:views-->two<!--/fact--> views share the shell's bar, Explorer's view bar, the agent's dock and the player's controls. Every circuit is the shared engine's, with the kernel that runs each provider above it.

## Where sfx-platform stands, and what stays

The three plans above give verification everything it stands on. The shared engine draws every circuit and runs every fixture through a kernel. The coding agent keeps a capability's SEJ and its fixtures. The foundry writes Java as SEJ and runs every case on the original and on the circuit. Explorer opens any capability. Verification adds two views and the data they read. It changes none of the above: every page does everything it does today, and its tests pass unchanged.

## What you must not do

- Type no verdict. A disposition is what a method's run gives under the claim rules, in code, data or a test.
- Collapse no obligation into a score, a percentage or a colour of the whole capability. Each stands at its own disposition.
- Claim no more than a method did. A fixture that passes is `FIXTURE_PASSED`, never `PROVED`. A record not yet kept is `NOT_OBSERVABLE`, never a pass.
- Write no SEJ by hand. Every repair is an SEJ edit applied by the shared engine, and every declaration the estate holds is read by rule.
- Copy no capability, declaration or run. Each is named by identity and digest and read where it is kept.
- Admit no run to look at something. Opening a view, pressing a part or a tie admits nothing. Only a method run, an invocation or a repair does, and each through the existing admission.
- Draw no limit as a refusal. What the backend can't do yet is a need (decision 8) and is drawn working.

## Decisions

### 1. A view of Explorer

Verify and Ledger are views of Explorer, in its view bar after the views it has, glyphs `verified` and `ledger`, as the design's `data/surface.json` `views` lists them. They are drawn by their own page, `live-circuit/circuit/verification.html` at `/circuit/verification`. The view bar switches to it with the capability open, and back. The trail reads Explorer, the capability and the view. The agent's dock is the shell's one dock, beside both views. Nothing of Explorer's own views is changed to fit them.

**Reason:** the intent: “Imagine opening any capability in Explorer and selecting a scenario. The engineer can immediately inspect” what has been established. Verification is part of looking at a capability, never a place of its own beside it.

### 2. Obligations are derived by rule, and declared as data

A capability's obligations come two ways (the design's `data/obligations.json`):

- **Derived by rule** from its SEJ, with nothing run: <!--fact:derive-rules-->four<!--/fact--> rules (<!--fact:derive-ids-->`face`, `total`, `exclusive` and `examples`<!--/fact-->). Every provider call is a contract face. Every value step that reads an answer is total over what the answer's contract admits. The outcomes are exclusive. Every declared example ends where it expects.
- **Declared** as properties over a run, a schedule or the records a business keeps: <!--fact:declared-->18<!--/fact--> across the scenes' capabilities, each with its altitude and the method that discharges it.

Each obligation carries the parts its tie ends on, so it is drawn on the circuit where it applies. A capability's obligations show up once it has been derived: Derive obligations is the first press on Verify.

**Reason:** the intent: “The scenario is already a natural unit of verification.” A scenario as a Hoare triple is its precondition, its steps and its postcondition, and all three are in its SEJ already.

### 3. Each obligation stands at what its method may claim

Each obligation is discharged by one or more methods (the design's `data/surface.json` `methods`):

- decide over the declaration;
- run every fixture;
- run every point of a bounded domain;
- ask a prover;
- run every kernel;
- explore every interleaving;
- read the estate's trace;
- invoke each reading;
- reconcile with the records.

A method's run gives a disposition only through the claim rules (`data/dispositions.json` `claims`): what it gives when it holds, and what when it fails. There are <!--fact:dispositions-->eight<!--/fact--> dispositions (<!--fact:disposition-ids-->`PROVED`, `BOUNDED_VERIFIED`, `FIXTURE_PASSED`, `OBSERVED_CONFORMANT`, `COUNTEREXAMPLE`, `ASSUMPTION_REQUIRED`, `NOT_OBSERVABLE` and `STALE`<!--/fact-->), each with its glyph, tone and meaning. An obligation with several current results stands at the strongest its rank gives, and every result stays one press away. The design's `js/verify.js` works each one out (`resultOf`, `dispositionOf`). Take it as sfx-platform's own module, pure, run by the page and by the catalogue's verifier alike.

**Reason:** the intent: “A fixture passing establishes correctness for that exercised case. An exhaustive check over a complete finite domain can establish a stronger property. A mathematical proof can establish correctness across an entire specified domain. The distinction should always be visible to the engineer.”

### 4. A result is kept by digest, and goes stale when what it covers changes

Every result is kept with the digest of what it covers: the SEJ of the parts its tie ends on, each provider contract it read, each kernel's pin. When any of them changes (a revision landed, a contract revised, a kernel re-pinned), the result is `STALE` and the obligation stands at it until a method runs again. Verify what's stale or new runs only those. A current result is never run again, and what that spares the person is counted (decision 14). A prover's receipt counts only for exactly what it was asked, by digest: <!--fact:receipts-->four<!--/fact--> receipts in the design's `data/receipts.json`, each with its solver, theory, result and time.

**Reason:** the intent: “Reverify affected obligations whenever a declaration changes.” And the owner, 2026-11-16: “Everything we do from now on needs to be inexpensive and cheap.”

### 5. A counterexample becomes a fixture, and is seen through

A point, answer or schedule that breaks an obligation is followed through the intent's loop, step by step, on the same screen (`data/surface.json` `loop`):

1. the counterexample kept;
2. made a fixture that expects what the obligation requires;
3. run through the capability's kernel, its run lit on the circuit;
4. the SEJ of the part that decided revealed, with its value on the run;
5. run downstream through every capability that binds this one;
6. the repair made as an SEJ edit;
7. the obligation reverified;
8. the fixture kept with the capability's examples.

The fixture is a fixture like any other, held to the shared engine's contract and run by `fixtureRunOf`. It holds only by reaching the outcome it declares.

**Reason:** the intent: “Every discovered defect can permanently strengthen the verification coverage of the estate.” And the owner: “We should never get a refusal in testing mocks.”

### 6. Every act is an SEJ edit, before beside after

What a result calls for is an act (`data/acts.json`, <!--fact:acts-->15<!--/fact--> acts). Each one is a step the person presses beside the result: tighten an answer's contract, declare a property, re-pin a kernel, learn a reading rule, invoke a reading, land a revision. An act that changes a capability is an SEJ edit under circuit maintenance's contract, applied by the shared engine (`applySejEdits`). The shared SEJ strip shows each source it changed, before against after, at the step that changed it. The circuit is drawn again from the SEJ after the edit, never the other way round. Every repair is authored through the API capability catalogue and stored by the estate by digest (need `repairs-authored`).

**Reason:** the owner, 2026-12-10: “make sure all of those scenes are genuinely showing how the SEJ is being transformed and updated.” And the foundation decision: the catalogue authors, the estate only stores.

### 7. A verification stands on the circuit

Each obligation is a tie, numbered on the parts of the circuit it ends on. A tie pressed opens over those parts: each end outlined, its expected and observed values in a callout numbered as the tie is (`data/surface.json` `ties`, by method), a line between the ends, and the verdict at the foot. Callouts are drawn in the drawing's own units (the look's `tie`), so they zoom and move with the circuit. The camera frames the ends with what opened over them. When two callouts would overlap, the second stands beside the first. A method's board (points, schedules, kernels, statements, records) stands beneath the circuit on the same screen, its cells lit as the run reaches them, and pressing a cell opens its tie on the circuit.

**Reason:** the owner, 2026-12-13: “we need to show how the verifications can be cleanly represented in the scenario circuit instead of it being sqooshed in the display between panels.” And: “the fixtures/mocks are used to drive verification at any time in a circuit.”

### 8. Where each need lands

Each need is the backend's, with the beats that rely on it and what meets it (the design's `data/needs.json`, <!--fact:needs-->15<!--/fact--> needs). Write them into `docs/request-verification-backends-2026-12-19.md` (step 1) and into the API catalogue's consumer `api-catalogue/data/consumers/verification.json`.

**The names are settled.** *Met by* is each need's `by`: the id a capability is declared, published, bound and asked for under, everywhere. The coverage gate holds this table to it. Choose no other name, and ask the owner for none.

| Need | Met by | Served by | What it is |
|---|---|---|---|
| `verification-place` | The view's own page | sfx-platform | Verify and Ledger, two views of Explorer for a capability opened there |
| `obligations-by-rule` | `derive-verification-obligations` | API capability catalogue | A capability's obligations derived by rule from its SEJ and its declaration, each at the altitude it concerns |
| `decision-methods` | `governed-formal-verification` | estate | Contract faces, exclusive outcomes, routes, reachability and cycles decided over a declaration, its scenarios each a verifier |
| `bounded-exploration` | `explore-bounded-domain` | API capability catalogue | Every point of an obligation's declared domains run through the kernel, every point that breaks it kept |
| `solver-proof` | `prove-with-solver` | API capability catalogue | The obligation written as a solver query from its SEJ, the solver's receipt kept by digest beside it |
| `counterexample-fixture` | `materialize-counterexample-fixture` | API capability catalogue | A counterexample made a fixture, run through the kernel and downstream, and kept once the repair holds |
| `interleavings` | `explore-interleavings` | API capability catalogue | Every schedule of overlapping instances over one store, each retry run again, the store held to its properties |
| `repairs-authored` | `compose-declaration` | API capability catalogue | Each repair an act makes authored through the catalogue and stored by the estate by digest |
| `kernel-conformance` | `compare-kernel-evidence`, `pin-kernel-revision` | API capability catalogue | One example run in every kernel at its pinned revision and compared, and a pin moved |
| `execution-trace` | `read-run-evidence`, `assess-verification-evidence` | API capability catalogue | What the estate executed, read by statement and digest and tied out against the declaration |
| `unseen-readings` | The view's own page | sfx-platform | Each reading no run has shown invoked once, as a governed run admitted through the existing admission |
| `business-fulfillment` | `establish-fulfillment`, `reconcile-effect` | API capability catalogue | A run reconciled with the records the business keeps, a record not yet kept left unobserved |
| `parity` | `compare-original-and-circuit`, `learn-reading-rule` | API capability catalogue | Every case on the original code and on its circuit, and the rule a difference teaches |
| `verification-coverage` | `evaluate-verification-coverage` | API capability catalogue | Every obligation at its own disposition, each result by digest, only what is stale or new run again |
| `scene-saving` | The view's own page | sfx-platform | What each verification saves the person, worked out from the runs it kept, the records one press away |

**The ten the intent proposed.** The intent named ten capabilities. Reconciled with what the estate and the catalogue already hold, seven are met by what is already there, and three are new. Use the names in *Met by*, never these:

| The intent's name | Met by | Why |
|---|---|---|
| `verify-expression-properties`, `verify-scenario-contract`, `verify-circuit-topology`, `verify-data-flow` | `governed-formal-verification` | The estate already declares it, and its scenarios decide semantics, totality, satisfiability, predicates, witnesses, compatibility, coverage and cycles |
| `verify-kernel-conformance` | `compare-kernel-evidence`, `pin-kernel-revision` | Already a need of the capability foundation |
| `verify-execution-trace` | `read-run-evidence`, `assess-verification-evidence` | They read what the trace reads |
| `verify-business-fulfillment` | `establish-fulfillment`, `reconcile-effect` | Already a need of the capability foundation |
| `derive-verification-obligations` | `derive-verification-obligations` | New |
| `materialize-counterexample-fixture` | `materialize-counterexample-fixture` | New |
| `evaluate-verification-coverage` | `evaluate-verification-coverage` | New |

Bounded exploration, interleavings and a solver's proof are the methods the estate's decision methods lack, so each is a catalogue capability of its own. `parity` is the foundry's need, under the foundry's names: bind them, declare nothing twice.

**Reason:** the owner, 2026-12-07: “The backend serves the frontend.” And, 2026-12-19: “why is this unsettled in the design?” Every need names what meets it, so none comes back as a question.

### 9. The facets and the ledger are counted, never typed

The <!--fact:facets-->eight<!--/fact--> facets are the intent's (`data/surface.json` `facets`): intent, properties, proofs, fixtures, observed, dependencies, counterexamples and fulfillment. Each is a tile above Verify. Its value is counted from the capability's obligations and their dispositions (`facet` words), and pressed, it lists the obligations it counts in the sidebar. The Ledger draws every capability under verification, <!--fact:capabilities-->four<!--/fact--> in the scenes (<!--fact:capability-ids-->`assess-pickup-availability`, `hold-pickup-order`, `governed-formal-verification` and `approve`<!--/fact-->) by altitude, each obligation a chip at its disposition, and a tally per disposition under each altitude. Pressing a capability opens its verification.

**Reason:** the intent: “The engineer can immediately inspect” each of the eight. And the owner: “Icons are the guides.”

### 10. The scenes are replayed against the view

The page's state is the design's `js/view.js`: `initial`, `begin` (the agent's turn, its words filled from the facts the data gives), `apply` (each target pressed), `seek` and `targets`. The page's step is that module, taken as sfx-platform's own. `verification/scenes.test.mjs` replays every scene beat by beat against it. It holds each target a beat names to be drawn on the screen the state before it, and each scene's ending to its `ends`: the states, the dispositions and the fixtures kept, with no obligation of the scene's capability left failing, stale or unrun.

**Reason:** the design is the acceptance. The map says how many beats, and the replay holds each one.

### 11. No frozen panels

The page declares its panels in `data/look.json` `panels`:

- the dock, which is the sidebar (`--fv-dock`, edge `left`);
- the sidebar's evidence above the agent's turns (`--fv-ev`, edge `bottom`);
- the circuit (`--fv-circ`, edge `bottom`);
- the method's board beneath it (`--fv-method`, edge `top`).

No region's share is written as a number: every frame of `verification.css` is declared in the design's `data/fit.json` as a panel, sized by its variable, or a block. Each is resized by the one splitter, hidden and brought back, and keeps its size. The player's panel is the design's own and is not taken. Every drawing stands on a canvas the camera fits; none scrolls.

**Reason:** the owner, 2026-12-11: “the UI should never have frozen panels or frozen sidebars that the user can't resize.”

### 12. Every circuit stands its runtime kernels over its providers

Every provider a circuit draws stands under the kernel that runs it, wired once ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). The pickup check and the hold run on Node, `approve()` on Java, and the estate's declaration through the generic capability invocation. The kernels' board shows the same example in Node, Python, Java and C#, each at the revision it has pinned. The page draws them with circuit maintenance's `data/kernels.json`.

**Reason:** the owner, 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.” And the intent's kernel altitude: “The same SEJ resolved in Node, Python, Java and C#.”

### 13. The sidebar is the evidence of what is pressed

Pressing any part of a circuit, any cell of a board, any tie, tile, chip, act or loop step shows in the sidebar the record it is drawn from, at its exact pointer, and the process that produced it. Each kind has its own glyph and source (`data/surface.json` `evidence.kinds`):

- the obligation, as data;
- what the method found;
- what it covers, by digest;
- the SEJ of the part, with its value on the lit run;
- a provider's contract and what it assumes;
- a receipt;
- a record the business keeps;
- a statement the estate executed, beside the one it declares.

Each is shown in colour, with where it is read from. Pressed again, it lets go. Every descriptive word in the sidebar is drawn from observable data. The agent's turns are a headline filled from the data's facts, with the evidence blocks they rest on (`agent.evidence` in each scene), never prose.

**Reason:** the owner, 2026-12-16: “we are verifying literally everything that is on display.” And: “We're making the engineer smarter, not lazier.”

### 14. Every scene ends on what it saves

Every scene ends on the Saves tile (`data/surface.json` `gain`). It sets the way before beside this way: every check the scene's runs made, which the person would otherwise do by hand, beside the presses it took. It counts the inputs tried, the schedules staged, the examples and cases run, the kernel runs compared, the statements and records read, every obligation derived, every fixture written, and every current run left alone. Each count is worked out from the runs the scene kept (the design's `js/view.js` `gainOf`), and the records behind it are one press away. The simulated side says it is simulated. In sfx-platform each count is read from the real runs (need `scene-saving`).

**Reason:** the owner, 2026-12-19: “The design should never yield zero productivity gain.”

## Step 1: the governing documents, in sfx-platform

In sfx-platform, only `docs/sla/` governs. Correct these first:

1. **`docs/sla/product-contract.md`:** after the row *SideFX Foundry*, add this row, as written:

   ```
   | Formal verification | Two views of Explorer for any capability: Verify, its circuit with every obligation it carries tied on the parts it concerns, derived by rule from its SEJ or declared as a property, each discharged by a method run through the kernels (decide, every fixture, every point, a prover, every kernel, every interleaving, the trace, each invocation, the business's records) and standing at what that method may claim, never one score; each result kept by digest and stale when what it covers changes; a counterexample made a fixture, run downstream and kept; every repair an SEJ edit, before beside after; and Ledger, every capability by altitude. Every scene ends on what it saves. |
   ```
2. **`AGENTS.md`:** after the foundry's bullet, add:

   > Formal verification is two views of Explorer (`verification/`). Its obligations and dispositions are worked out by `js/verify.js`, pure, run by the page and by the catalogue's verifier alike, under the claim rules in `data/dispositions.json`; no verdict is typed. The page's state is `js/view.js`, replayed by `scenes.test.mjs`.
3. **`docs/implementation-skills/verification/README.md`:** write it as sfx-platform's own guide, naming no sfx-website path, with this plan's decisions, the files and the tests. Add its row to `docs/implementation-skills/README.md`.
4. **`docs/request-verification-backends-2026-12-19.md`:** a dated request, written as `request-foundry-backends-2026-12-16.md` is, with decision 8's tables.
5. **`docs/verification/README.md`:** the dated record of this adoption, kept as each step lands.

## Files, in sfx-platform

```
live-circuit/circuit/
  verification.html                  the page Explorer's view bar switches to
  verification/
    js/verify.js                     obligations, methods, results and dispositions (decisions 2 to 4)
    js/reader.js                     an estate declaration read into SEJ by rule, every form credited
    js/view.js                       the state and the two views (decision 10)
    js/camera.js                     the camera over the circuit, the board and the ledger (decision 7)
    verification.css                 the design's styles/formal-verification.css, under the page's scope
    contracts/                       the design's subject, obligations, dispositions, providers, receipts, evidence, edits,
                                     rules, acts, scene, surface, look, uses, needs and fit, .draft dropped
    data/
      surface.json  look.json  fit.json  glyphs.json  uses.json  needs.json  scenes/<id>.json
      subject.json  obligations.json  dispositions.json  providers.json  receipts.json  rules.json  acts.json
      sej/<id>.json  edits/<id>.json  evidence/<id>.json   the design's, for the scenes' capabilities
    scenes.test.mjs  contracts.test.mjs  methods.test.mjs  guard.test.mjs
  shell/data/navigation.json         Verify and Ledger in Explorer's view bar
  web-assets.mjs                     the modules and files above
  api-catalogue/data/consumers/verification.json   its needs (decision 8)
```

The design's `data/taken/` holds the estate's declaration of `governed-formal-verification` and its delivery evidence, as taken on <!--fact:taken-->2026-12-19<!--/fact-->. sfx-platform reads both from the estate itself, by identity and digest, and keeps no copy. The design's player, review page, `scripts/` and screenshots are not served. The shell's words are `navigation.json`'s, and the design's `shell`, `player` and `panels` words are its own pages'.

## Everything the design draws

Build every item, in both apps and both themes. Each is in the design's data and its `js/view.js`.

**Verify:**

- With nothing derived: the empty state and Derive obligations.
- The facets as tiles, each with its icon, its count and its popup, and the Saves tile once a scene has saved something.
- The states the capability has been at, each pressed to show it.
- The circuit across the top: its head (state, obligations, kernel), the camera's controls, and the circuit with every step named, the kernel over each provider, each obligation's number on the parts its tie ends on.
- A tie pressed, opened over its ends: each end outlined, expected and observed in numbered callouts, a line between, the verdict at the foot; the camera framing them.
- Beneath the circuit, the open obligation: its title and what it says, its altitude, derived or declared, and its disposition with its glyph and tone.
- Its methods, each with what it may claim and Run; the result once run.
- The method's board: points of a domain with the ones that fail and those outside the contract; schedules of instances with the ones that violate; fixtures with the ones that reach what they expect; kernels side by side; scenarios and transitions; readings seen and not seen; records, tie by tie; cases on the original and on the circuit; a prover's receipt; each cell lit by the run and pressed to open its tie.
- The loop, step by step, from counterexample to the fixture kept, each step lit once done.
- The acts a result calls for, each pressed; the SEJ strip of what an act changed, before against after.
- Verify what's stale or new, while anything is.

**Ledger:**

- Every capability under verification, each its own circuit, its kernel above each provider.
- Every obligation by altitude, each a chip at its disposition, and the tallies per disposition; a result not run says so.
- Each capability pressed to open its verification; Verify what's stale or new.

**The sidebar (decision 13):** above, the evidence of what is pressed, by kind, in colour, with where it is read from. Below, the person's words and each of the agent's turns: a one-line headline filled from the data's facts, and the evidence it rests on as blocks of data. The question box and Send.

**The Saves tile (decision 14):** pressed, the way before beside this way as two bars, what it counts, and the records behind it.

**The shell:** Explorer in the rail, the trail, and the view bar with Verify and Ledger.

## Coverage: every scene and screen, traced and proved

The owner, 2026-12-12: “There needs to be a clear mapping in the documentation that captures all design scenes and screens, and how they need to be integrated in sfx-platform with complete traceability and validation in a data-driven approach (JSON schema and contracts) so that when the sfx-platform agent is done with a specific integration plan, it can validate that all scenes and screens are covered (leveraging screenshots, logs, contracts, css, etc.).”

This plan's coverage map names every scene of the formal verification design, with every chapter, beat and hook, the screens they end on, the captures each screen needs (both apps and both themes at 1600 × 1000, and each scene's last screen at a phone's width), the page's <!--fact:panels-->four<!--/fact--> panels, the contracts and the stylesheet taken from the design, each by id and digest, and the kernel every provider must stand under. It is generated from the design's data, so its counts are the design's: <!--fact:beats-->94<!--/fact--> beats and <!--fact:captures-->108<!--/fact--> captures. sfx-website's [`docs/integration/`](integration/README.md) holds its contracts, the verifier and a worked example of the ledger.

1. **Adopt the map** with the design, as `docs/coverage/formal-verification.json`.
2. **Write the evidence as each step lands,** with `SFX_COVERAGE=formal-verification`:
   - `verification/scenes.test.mjs` (Tests 2) writes each beat: held, every hook found on the screen the state before it draws, the view data's digest;
   - `verification/contracts.test.mjs` (Tests 1) writes each adopted contract held;
   - the capture tool shoots every capture, each panel on the first capture that draws it, and each capture's providers with the kernel each stands under;
   - the stylesheet check writes the design's `styles/formal-verification.css` carried in `verification.css`, value for value.
3. **Run the gate** before you hand the plan back: `node tools/coverage/coverage.mjs formal-verification`. It exits 0 only when every item of the map is evidenced. Paste its last lines into `docs/verification/README.md` (step 1).

<!-- coverage:begin: written by docs/integration/scripts/coverage.mjs from docs/integration/plans/formal-verification.json and the designs' data. Do not edit it by hand: run the tool. -->

**The map:** [`docs/integration/coverage/formal-verification.json`](integration/coverage/formal-verification.json), held to [its contract](integration/contracts/coverage.draft.schema.json). Map digest `sha256:d01b7a1a1804e444086e448c413a70d70dcb16c0d77331988a1cc9cfe7a7508e`. Every count here is the map's, read from the designs' data; where other prose in this plan gives a different number, the map is right.

| Design | Plays on | Replayed by | Scenes | Screens | Beats | With SEJ edits | The agent's | Hooks |
|---|---|---|---|---|---|---|---|---|
| `formal-verification` | Verification, a view of Explorer (`/circuit/verification`) | `live-circuit/circuit/verification/scenes.test.mjs` | 10 | 22 | 94 | 0 | 18 | 70 |
| **All** | | | 10 | 22 | 94 | 0 | 18 | 70 |

**Every scene, and the screens it ends its chapters on, in order.** A scene's screen is reached by replaying the scene through that chapter's last beat.

| Scene | Screens (chapters) | Beats | With SEJ edits | The agent's |
|---|---|---|---|---|
| `formal-verification/concurrency`: Explore every interleaving of overlapping holds | `one` · `two` | 10 | 0 | 3 |
| `formal-verification/counterexample`: Keep a counterexample as a fixture, and see it through | `find` · `loop` · `repair` | 13 | 0 | 2 |
| `formal-verification/coverage`: See every obligation, and verify only what changed | `ledger` · `revision` | 7 | 0 | 1 |
| `formal-verification/equivalence`: Show the circuit does what the code did | `cases` · `rule` | 9 | 0 | 2 |
| `formal-verification/fulfillment`: Tie a hold out against the store's records | `records` · `scan` | 7 | 0 | 1 |
| `formal-verification/idempotency`: Hold the provider to what it promises when called again | `retry` · `key` | 9 | 0 | 2 |
| `formal-verification/kernels`: Show every kernel decides the same | `observe` · `pin` | 8 | 0 | 1 |
| `formal-verification/obligations`: Derive what the pickup check must be shown to do, and discharge it | `derive` · `decide` · `total` | 11 | 0 | 3 |
| `formal-verification/routing`: Prove a declaration's routes, and catch what faces can't | `declared` · `experiment` | 12 | 0 | 2 |
| `formal-verification/trace`: Tie out what the estate executed against what it declares | `statements` · `readings` | 8 | 0 | 1 |

**The experience contract, upstream of every beat** ([the rule](scenario-driven-architecture.md)). `formal-verification` holds no experience contract: 94 beats name no scenario, and the map counts it as owing one. A design that owes one is brought under the rule in the piece of work that next changes its scenes, and is never the pattern for a new one.

**The surfaces, and the panels each declares.** Every panel is drawn with its handle and sized by its variable alone.

| Surface | Address | Drawn by | Look | Panels (variable) | Screens |
|---|---|---|---|---|---|
| Verification, a view of Explorer | `/circuit/verification` | `live-circuit/circuit/verification.html` | `live-circuit/circuit/verification/verification.css` | `dock` (`--fv-dock`) · `evidence` (`--fv-ev`) · `circuit` (`--fv-circ`) · `method` (`--fv-method`) | 22 |

**The captures.** every screen: the web app and the desktop app, Dark and Light, 1600 × 1000. each scene's last screen: the web app, Dark and Light, 390 × 844. 108 captures in all.

**The runtime kernels in every circuit** ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). On *Verification, a view of Explorer*, every provider a circuit draws stands under the runtime kernel that runs it, wired to it once. The kernels are Node (Node 20.19.0), .NET (.NET 10.0.6), Java (Java 21.0.12), Python (Python 3.12.10), from `circuit-maintenance/data/kernels.json` at `sha256:df6db8e4a400989bc9e96c5a9d0f1deab929acabbd92fa7d47ca6ee31173a7d7`. 4 providers have a profile that names their kernel (`triage-ticket` on Node, `invoice-late-fee` on .NET, `stock-reorder` on Java, `earnings-quality` on Python), and a provider whose port declares its entries' language is profiled by it. Every other provider stands under the run's own kernel through the generic capability invocation: Node when the run names none. Every capture of a screen on these surfaces (108 of them) records each provider it draws, the kernel it stands under, how, and its wires to a kernel. The verifier holds each provider to this rule, and each surface to at least one capture that draws one.

**Taken from the designs.** Contracts: `formal-verification`: `subject`, `obligations`, `dispositions`, `providers`, `receipts`, `evidence`, `edits`, `rules`, `acts`, `scene`, `surface`, `look`, `uses`, `needs`, `fit`. Stylesheets: `formal-verification`: `styles/formal-verification.css`. Each is in the map with the digest it was taken at.

<!-- coverage:end -->

## Tests

All of these are driven by the contracts, the data and the kept evidence. None types an expected word, value, selector or count.

1. **`verification/contracts.test.mjs`**: every file is registered once and served from `web-assets.mjs`; every document holds its contract; every SEJ source and edit holds the shared SEJ contracts.
2. **`verification/scenes.test.mjs`** replays every scene, every beat (decision 10; the coverage map's count): each target a beat names drawn on the screen the state before it; every element the screen draws for pressing changes the state when pressed; the agent's words naming only facts the data gives; each scene ending at its `ends`, with no obligation of its capability failing, stale or unrun, and on a saving greater than nothing (decision 14).
3. **`verification/methods.test.mjs`**, over the subject and the data: every obligation of every capability at every state has a disposition, and each comes from a method's run through the claim rules, never more than that method may claim; every fixture reaches the outcome it declares, no run caught; each act's SEJ edit applies to the source it names and the obligation it repairs holds after it; a result whose covered digest moves is `STALE`; the declaration read by rule leaves no hole.
4. **`verification/guard.test.mjs`** fails when a module names anything the data holds as a literal: a capability, a state, an obligation, an act, a disposition, a record, a provider, an outcome, or a glyph where a glyph goes (each glyph is a role in `glyphs.json`); and when a glyph the data names is not in the console's sprite.
5. **The shared plan's tests** still hold every page's panels, and `verification.css` fixes no size along a panel's edge. Every box `verification.css` gives a fixed size is declared in `data/fit.json` (contract `fit`) and held with the shell's by the shared `fit.js`, so no word bleeds out of a tile, chip, callout or lens.

## Order of work

0. **The three plans first,** each by its own plan.
1. **The governing documents** (step 1).
2. **The view and its data.** Explorer's view bar, the page, the contracts and the data; Tests 1 and 4 pass.
3. **The methods.** `verify.js` and `reader.js` over every capability; Test 3 passes.
4. **The two views and the replay.** `view.js`, `camera.js`, `verification.css`; Tests 2 and 5 pass.

   **This is the first thing the owner sees.** Answer everything from the kept data inside an inspection browser only, as sfx-platform's live-app inspection skill describes. Tell the owner as soon as it can be seen, with the address to open in both apps, and carry on. What they see first: `obligations` from Derive to every obligation discharged, then `counterexample` through its loop.
5. **The needs,** each served as decision 8 says, the request updated as each is served.
6. **The live verification** (below), its step 1 as soon as `obligations-by-rule` and `bounded-exploration` are served, the rest as each method's need is.
7. **The owner's local proof,** then one push, on the owner's word.

## Live verification

Verification runs on inference where the agent derives what a rule leaves open, names a counterexample and proposes a repair. So this plan is made now, before building, and runs as soon as step 6 can. The owner, in both apps against staging, then in the local proof:

1. **Derive and discharge.** Open the pickup check in Explorer, then Verify. Derive its obligations and see every provider call a face, the decision total, the outcomes exclusive and its examples. Decide its face with nothing run. Check the decision against every answer the stock reader's contract allows and see it rest on an assumption, then tighten the provider's answer contract and see what went stale verified again.
2. **Keep a counterexample.** Run the first revision's bounded check of the obligation that stock covering a request makes it available. Keep an exact fit that breaks it as a fixture, and see it run through Node, its part revealed, run downstream into the pickup hold, repaired by the second revision landing as an SEJ edit, proved by the solver with its receipt, and kept.
3. **The estate's own.** Open `governed-formal-verification`. Decide its faces, routes, reachability and cycles from its declaration. Tie out its delivery's statements by digest, and invoke each reading no run has shown, admitted through the existing admission.
4. **Kernels, interleavings, records.** Run the pickup check's example in every kernel and see each pin. Explore every schedule of overlapping holds and see the oversell, then make the hold conditional and see every schedule hold. Retry a hold and see it held twice, then key it by the order and see it held once. Reconcile a hold with the store's records, and see the scan not yet kept stand unobserved until it is.
5. **The ledger.** Land a revision of the pickup check and see only the results it covers go stale, and only those run again.

**What failure looks like:** a disposition stronger than its method may claim; a fixture that passes by being refused; a result that stays current after what it covers changes; a run admitted by opening a view; a repair that changes the circuit without an SEJ edit; a saving that counts anything no run kept. Each is mended where it arose (a rule, a claim, a contract) and the step run again.

**Who:** the owner. You admit no run. Your walks use the kept data only.

## Done

Every item below holds:

- Everything in [Everything the design draws](#everything-the-design-draws) is drawn, in both apps and both themes, from real reads.
- The coverage gate (`node tools/coverage/coverage.mjs formal-verification`) finds every item of this plan's map evidenced: every beat of every scene held with its hooks found, every capture shot with its console clean and nothing admitted, every panel, every provider under its kernel, every contract and the stylesheet.
- Every page does everything it did, and its tests pass.
- Tests 1 to 5 pass.
- No verdict is typed and no SEJ is written by hand anywhere in sfx-platform's verification.
- Every need in decision 8 is served on staging.
- The owner has done the live verification against staging.
- The governing documents say what this plan says.
- The owner has used it locally and given the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| Deriving obligations | One `derive-verification-obligations` run per capability revision, a few hundred bytes per obligation kept | The circuit's steps and outcomes |
| Deciding | Computed from the declaration in the page; one `governed-formal-verification` run when the estate's verdict is kept | The scenarios |
| Every point, every schedule | One run per obligation; the points or schedules computed through the kernel, only the failing ones kept with their inputs | The domain's points, the schedules |
| A proof | One solver run per obligation and revision; the query and the receipt kept by digest, a few hundred bytes | Nothing |
| Every kernel | One run of one example per kernel, at its pin | The kernels |
| A trace, an invocation, a reconcile | One read of the run's evidence, or one governed run per reading not yet seen | The statements, the readings, the records |
| Verify what's stale or new | Only the results whose covered digest moved | What changed |
| Opening a view, pressing a part, tie or cell | Computed from results already kept; no read, no run | Nothing |
| A panel resized | Nothing but the browser's own storage | Nothing |

Opening a view, selecting a part or pressing a tie admits no run, starts no job and polls nothing.
