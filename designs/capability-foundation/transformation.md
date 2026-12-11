# Capability foundation: the transformation

## Review checkpoint, 2026-12-10

Steps 1 to 4 are ready for the owner's walk, and step 5 adds the hard parts. [Start the design](README.md#open-it). All nineteen use cases play as scenes of their own on the Lifecycle view (steps 3 and 5), each from its held run to FULFILLED. The first version is removed (step 4), and the review page and the prototype stand at this design's own address, so Workbench › Designs serves them.

The SELECT read found all 32 candidates in model 34. [The read](data/candidates.json) pins versions and installed definition digests. [Lifecycle](data/lifecycle.json) places 15 estate providers in the lanes for the parts they perform. The read records why the other 17 stay outside. The 19 estate writers remain excluded separately. Served here means the installed declaration supplies the named part. This read did not execute the providers.

The owner found that the answer appeared without the work that produced it. The revised lease playback follows the same turn across both runs. Six invocation chips show the held path to the checkpoint. Eight show the resumed path, with an arrow from each caller. The proposed coding agent command resumes the turn at its call to OV3. The turn and OV3 are nested references outside the candidate count. The answer and its passages come from the sibling designs.

Generation preparation supplies the three prior receipts. The held run adds activation and verification. The resumed run inherits those five by reference, proves availability through caller resolution, observes the answer and waits for the engineer’s read before proving fulfilment. These receipts, the checkpoint and both executions are simulated.

The circuit wraps its operations and keeps the outcome and observation visible. Icons open the lenses. Each lane groups its own blueprints and separates related host responsibilities and backend needs. Of the thirteen stage providers, five have declarations and eight require backend work, including re-pin. [Lifecycle](data/lifecycle.json) owns stage bindings and the circuit derives its flags from provider standing. [Bindings](data/bindings.json) describes proposed circuits and command sources. The candidate and binding contracts bring the total to fourteen.

All six proposed additions remain. For example, catalogue search finds declarations, while resolution for Availability must show what the named caller can select. Publication delivery can check bytes, while the lease request needs the engineer's read in the original conversation. The circuit binds proposed work by its design digest. A requirement without a retained circuit shows its standing. The two host responsibilities use the installed image digest.

The review server reads the catalogue shell and circuit engine where they live. The additional Lifecycle bundle measures about 303 KB before compression, including the blueprint projections. The host shell, shared assets and framed coding agent load separately. Playback uses local simulation data. The lease scene is [scenes/lease.json](data/scenes/lease.json) and its pinned screens are [screens.json](data/screens.json).

From the repository root run the following checks.

```
node designs/capability-foundation/scripts/contracts.mjs
node designs/capability-foundation/scripts/check.mjs
node designs/capability-foundation/scripts/look.mjs
```

The last command uses real pointer input at both widths in both themes. To refresh the source comparison, `scripts/read.mjs --check` compares the installed identities and digests and `scripts/blueprints.mjs --check` compares the 15 lane projections and the nested turn using circuit maintenance's own SELECT reader. Both need the local estate sign-in. `scripts/derive.mjs` materializes the design circuits and simulation digests from Lifecycle, the bindings and the runs. Its check runs inside the local contract check.

The first version of this design (commit `ef775770`) was replaced, and is removed. The owner, 2026-12-10: “The UX/UI design seems rigid and very generic, and appears to have deviated from our more in-depth, engineering design approach.”

This is the plan for what replaces it. It's built the way the [coding agent](../coding-agent/README.md), [API catalogue maintenance](../api-catalogue-maintenance/README.md) and [Run Analysis](../run-analysis/README.md) are built. The commission hasn't changed: [reusable-foundational-capabilities.md](reusable-foundational-capabilities.md). The contracts are drafted in [contracts/](contracts/), and they hold now:

```
node designs/capability-foundation/scripts/contracts.mjs      every contract compiles with the sibling contracts it references, and its examples hold
```


## What the first version got wrong

1. **It stood on a screen of its own.** A use-case list, five tabs, a readiness sidebar and a stepper. Its data said each responsibility lives in the coding agent, the API catalogue, maintenance or Run Analysis, but it drew none of those surfaces. Its README handed the question to the build: “In the product, use the existing shell and the named surfaces.”
2. **It had no scenario circuit.** A capability was three boxes (input, event, outcome) and one line of text per member. Nothing lit up, no run travelled a wire, no nested circuit appeared ([narrow and deep](../capability-maintenance/README.md#narrow-and-deep-from-the-scenario-circuit)).
3. **Its data was invented.** All twelve scenes declared a two-member capability with made-up names: 18 members such as `divide-coverage@3`. None of the estate's 862 capabilities or the catalogue's generations appeared, and neither did the case the commission names (generation 49 passed all 66 activation fixtures and left the lease question unanswered) ([AGENTS.md](../../AGENTS.md) rules 7 and 13).
4. **It summarized the work instead of showing it.** Each step was a title, a sentence and a short key–value list. The declaration was a summary, with no JSON and no colour, and “Try a revision” edited plain strings ([a design of authoring holds what it authors, whole](../../docs/sdlc.md#who-does-what); all code in colour, rule 6).
5. **Its icons were decoration.** The stepper was unlabelled squares. The coverage table repeated one glyph down each column, so a cell said only “yes” ([icons are the guides](../workspace-layer/README.md#icons-are-the-guides)).
6. **Its narration was boilerplate.** Each caption was its stage's description, so all three Fulfill steps in the delivery scene said the same line.
7. **It gave the backend nothing to act on.** It listed nine abstract responsibilities and never named a capability the backend must add ([the rule](../../docs/sdlc.md#who-does-what)).

It also replayed, generically, five use cases that sibling designs already play in depth.

## Decisions

1. **It's the Lifecycle view of API catalogue maintenance.** It sits beside Consumers in that design's view bar, with that design's top bar, canvas, lens and player. The reasons:
   - The catalogue authors and the estate only stores ([the decision, 2026-12-07](../../docs/authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores)).
   - The first version already placed itself under “API catalogue”.
   - A page of its own was the first version's main fault.

   The design stays in this folder. It draws that surface's shell, and circuit maintenance's engine, by reference, and changes nothing in either design's folder. In the build it's a view of that surface: no new page, and no new sfx-api operation (rule 2).
2. **The words.** The view is called **Lifecycle**. The nine are **foundational capabilities**. The word “foundation” on its own stays what API catalogue maintenance's Consumers view uses it for: an addition to a contract the catalogue publishes, which is one way a need gets made. So the two never share a word.
3. **The lifecycle is a scenario circuit.** It's `capability-lifecycle`, drawn by circuit maintenance's engine under its circuit contract, unchanged:
   - **Given:** the retained request (its promise, audience, criterion, and its subject by identity and digest).
   - **When:** one operation for each of the thirteen stages, each an invocation of the foundational capabilities that stage names, bound by identity and digest. The authority and reconcile capabilities are bound at every operation; the commission says they apply throughout.
   - **Then:** FULFILLED, or HELD with the first unmet obligation.

   Every capability's run goes through this one circuit. That's the commission's invariant drawn literally: the same declared lifecycle, whatever the capability does. In the build it's a composed capability of the catalogue (need `capability-lifecycle`) that binds existing capabilities as providers. That's composition by reference, with no new runtime (rule 11).
4. **Readiness is the run's own receipts.** There are seven states, and each one lights only from a receipt of its own kind, kept at the stage that establishes it. A state is never inferred from another. The lease case shows Verified lit and Fulfilled dark on the same run.
5. **Every use case is a scene here, and a sibling's depth opens inside it.** Each of the twelve plays on the Lifecycle view as a scene of its own: a held run, the decision, and the run that carries the request to FULFILLED. Where a sibling design already plays a moment in depth, the stage or the work item names that sibling's beat, and the beat opens framed; closing it comes back to the same place. Nothing is played twice, and no use case is handed to a sibling in place of a scene.
6. **Everything the first version kept moves in:**
   - each use case's decision, with its admissible choice, a refused one and the reason;
   - receipts traced to their run, stage, basis and the receipt before them;
   - the original request, kept whole;
   - **Try a revision**, now the whole declaration in the app's one editor renderer, in colour, held to the circuit contract before it's stored, stored in the tab only, and never qualified by a run made on another revision;
   - **Save evidence**, marked as a simulation;
   - the coverage of use cases against foundational capabilities, now the use-case row lighting the lanes each one relies on, as Consumers does;
   - the player, now the scene player the sibling designs share (circuit maintenance's, [js/player.js](js/player.js)): a cursor works the view as a person would, pressing each stage, state, chip and choice a beat names, on the same bar (ticks by chapter, restart, step, play and pause, speed, captions off kept in the browser, Your turn, leave) with the same keys and address; Find (Ctrl K), Copy the address, the phone layout and both themes stay the view's. The owner, 2026-12-10: “the others are more realistic like a user is actually navigating the application”.

## The screens, narrow and deep

The canvas has five rows, top to bottom:

1. **The lifecycle circuit.** Its thirteen operations as the blueprint draws them, given on the left and FULFILLED or HELD on the right. Click an operation and the foundational capabilities it calls light in the rows below, with its lens open beneath.
2. **Readiness.** Seven cells, each lit by its receipt. Click one to open its receipt, traced.
3. **Foundational capabilities.** Nine lanes. A lane's chips are the capabilities that provide it. Each chip holds that capability's own scenario circuit blueprint, drawn from where the circuit is kept, and carries one of API catalogue maintenance's three marks: served today, approved and not built, or the backend must add. Click a chip and its circuit opens, with its lens beneath.
4. **Use cases.** Twelve chips. Select one and the lanes, chips and readiness states it relies on light up. Select a chip in a lane and the use cases that rely on it light up.
5. **Components.** The estate database, the identity database, the SFX platform, the API host and the SDA kernel, each with what it owns. A capability's popup names which one keeps it.

**The lens.** It shows a few big tiles with icons; everything else is in their popups. A foundational capability's tiles are its input, result, effect, acceptance check, failure response and callers. Its actions are **Open its circuit**, **Try it**, **Play a use case** and **Open in** the sibling that shows it.

**A run playing.** The lifecycle circuit plays the run. The dot travels each operation, out through its port to the foundational capability and back along the drawing's own wires. Each part lights current, then busy, then with what it did, and stays lit, so the path reads at a glance. The estate view stands a chip for each capability as the run invokes it, each chip holding its own blueprint, and the canvas fits the chips shown so far. The camera follows the run until the person moves it. A playing circuit is never faded.

## The nine foundational capabilities

What provides each one, read from what the repository keeps. Needs another design already records are named there, `design#need`, and never recorded again. Needs first recorded by this design are marked *new*.

| Foundational capability | Stages | Served today | The backend must add | Candidates whose declarations are read at step 1 |
| --- | --- | --- | --- | --- |
| Discover and resolve capabilities | discover, resolve | | `circuit-maintenance#search-catalogue`; `resolve-as-caller` *new* | list-capabilities, resolve-capability-references, discover-agent-capabilities, resolve-governed-scenario-route |
| Declare and compose capabilities | specify, declare | | `circuit-maintenance#author-capability`, `#author-provider`, `#read-declaration`, `#store-declaration` | none: authoring is the catalogue's |
| Validate completeness and compatibility | validate | | `circuit-maintenance#trial` (completeness is author-capability's own check) | check-capability-feature-conformance, determine-shape-conformance, determine-behavioral-conformance, qualify-provider-candidate-completeness |
| Resolve dependencies and authority | authorize, and throughout | each command's callers, as sfx-api keeps them | `scoped-grant` *new* | admit-capability-authority, read-capability-authority, compile-declared-authority, determine-authority-conformance, read-delegation-lineage |
| Publish, activate and revise declarations | publish, activate, evolve | publish-host-capabilities (publishes, activates, rolls back, reads) | `circuit-maintenance#re-pin` | publish-capability-change, read-estate-execution-revision |
| Execute and retain observations | execute, observe | sfx-api's admission (`POST /runs`) and its output read | `run-analysis#N-01`, `#N-02`; `coding-agent#kernel-evidence` | execute-declared-capability, register-run-evidence, read-run-evidence, append-run-trace-chunks, complete-run-evidence, read-invocation-evidence |
| Verify scenarios and outcomes | verify | run-host-catalog-fixture; verify-capability-evolution (its proof holds 6 of 6) | `circuit-maintenance#verify` | verify-capability-scenario-outcomes, assess-verification-evidence, reproduce-target-execution-vector, verify-admitted-capability-lifecycle |
| Reconcile effects and resume unfinished work | throughout | | `reconcile-effect` *new*, `resume-obligation` *new*; `coding-agent#resume-turn` | prove-workflow-resumption, reconcile-capability-references |
| Establish fulfillment | fulfill | | `establish-fulfillment` *new* | verify-objective-fulfillment, fulfill-flight-objective, record-capability-outcome, verify-publication-delivery, verify-retained-delivery-bytes |

`capability-lifecycle` *new* composes all nine.

**What was read for this plan:**

- the estate's capability index, 862 capabilities, as circuit maintenance keeps it (`data/catalogue-index.json`, model 34), by name and the opening of each intent (many carry none);
- the API catalogue as sfx-api keeps it (`data/catalogue.json`, read 2026-12-10 at sfx-api commit `556056e`): 28 commands, generations 6 to 20 and the catalogue's three circuits;
- the needs circuit maintenance records (21), the coding agent's (32) and Run Analysis's (12).

**Step 1 reads the declarations.** `scripts/read.mjs` reads each candidate's declaration, SELECT only, the way circuit maintenance's `scripts/catalogue-read.mjs` reads the index, and keeps its digest. What the read decides:

- A candidate whose declaration does what its lane needs stands as served today, with its digest, and any *new* need it already meets is withdrawn.
- Any other candidate leaves the lane.
- Some candidates are excluded whatever they do, because they author through the estate's own writers: `apply-declared-change`, `author-capability-in-estate-database` and the 17 `model-declare-*` capabilities ([the decision](../../docs/authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores)). They're listed under `excluded`, with that rule.

**The *new* needs** (catalogue unless marked):

- **`capability-lifecycle`**: the lifecycle, declared once as a composed capability.
- **`resolve-as-caller`**: resolves a capability as a named caller, through that caller's grants. It answers with the selected revision, its input contract and its bindings, or with the refusal that caller would meet. This is the proof behind Available.
- **`scoped-grant`** (identity database): a grant bound to one actor, one effect, one scope and an expiry, for one review manifest's digest.
- **`reconcile-effect`** (identity database): reads an effect by its key before any retry. It answers COMMITTED with the write's receipt, or ABSENT with the terminal abort that proves the write never happened. A retry under the same key commits once.
- **`resume-obligation`**: carries a retained request on from its first unmet obligation, as the same request, where it was asked. Nothing done before runs again. Where the request is a conversation, it uses `coding-agent#resume-turn`.
- **`establish-fulfillment`**: checks every obligation of a retained request against its own receipt, for the intended audience. It answers FULFILLED with the receipt that closes the request, or HELD with the first unmet obligation.

## Readiness

| State | Proved at | By its own receipt |
| --- | --- | --- |
| Declared | declare | `declaration-receipt.v1`: the estate's STORED against the expected digest |
| Complete | validate | `completeness-receipt.v1` |
| Published | publish | `publication-receipt.v1`: generation N+1, by its digest |
| Active | activate | `activation-receipt.v1`: the pointer moved against the parent it observed |
| Available | resolve | `resolution-receipt.v1`: resolved as the named caller |
| Verified | verify | `verification-receipt.v1`: each observation against its own expectation |
| Fulfilled | fulfill | `fulfillment-receipt.v1`: the audience's own read of the result |

## The use cases

All nineteen play as scenes of their own on the Lifecycle view, each from its held run, through its decision, to its last run's FULFILLED. Where a sibling design already plays a moment in depth, the scene opens that sibling's beat framed at that moment, and closing it comes back to the same place. Nothing is replayed generically, and no use case points elsewhere in place of a scene. The owner, 2026-12-10: “I'm expecting to scenes for all of these use cases. Something is drastically incomplete”.

| Use case | Held at | Sibling beats it opens framed | What closes it |
| --- | --- | --- | --- |
| Finish an unanswered question (`lease`) | fulfill | the coding agent's `question`: answered, source | The engineer reads a cited answer in the conversation where they asked |
| Build a pickup promise (`pickup`) | validate | the coding agent's `pickup`: failed, edited, finished, ran | The engineer runs the check at revision 2, and a customer asking for the last unit sees it available |
| Reuse a capability in a second product (`second-caller`) | resolve | the coding agent's `pickup`: ran | Checkout calls the same check by its digest and gets the answer the pickup page gets |
| Derive capabilities from source (`source`) | validate | the coding agent's `reuse`: differs, mended, ran, proposed | The code's own six tests pass on the replaced code, and the engineer sees the change written into the repository the code came from, with its tests passing |
| Narrow an effect to one warehouse (`grant`) | authorize | the coding agent's `repository`: scheduled | Tonight's reorder holds stock in Chicago only, and the wider grant stays refused with its reason |
| Rebase a competing publication (`conflict`) | activate | API catalogue maintenance's `retire` and `catalogue`: retire, activated | Generation 22 is active with 21's fixture and command and without the retired one, and a call to it is refused |
| Recover a write with a lost reply (`lost`) | execute | Run Analysis's `recover`: submit, recover, again, resume | The analyst reads the statements from the one run the first submission admitted |
| Retry only after proving absence (`absent`) | execute | the coding agent's `repository`: admitted, ended | Café Ritual's order is placed once, and the retry's receipt names the absence it followed |
| Repair a dependency across languages (`repository`) | verify | the coding agent's `repository`: differs, test, mended, same | All 25 examples agree at revision 2, and the orders and the quotes resolve the mended pricing |
| Revise the verifier through the catalogue (`verifier`) | evolve | none: no sibling plays it | Both controls agree on revision 211, and every dependant resolves it |
| Restore service and retire a revision (`restore`) | verify | API catalogue maintenance's `catalogue`: withdrawn, active, rolled-back, pointer | The pointer is on the republished 20, the withdrawn one is still readable, and its writers run on the governed lane |
| Prove the recipient can open the result (`delivery`) | fulfill | none: no sibling plays it | The analyst opens the original report, and a request to calculate it again is refused |
| Author a capability from scratch in SEJ (`compose`) | validate | circuit maintenance's `sej`: request, share, heavy, gap, mend, run, declaration, submitted, resubmitted | Revision 2 is stored complete, every value selects an outcome, and McDonald's ends capital light at 30.34% |
| Run supplied code safely on its examples (`sandbox`) | execute | the coding agent's `node`: differs; API catalogue maintenance's `agent-code`: run | All 8 examples of triage-ticket.mjs run sandboxed, each outcome kept under the file's digest |
| Verify one capability in four languages (`languages`) | verify | API catalogue maintenance's `agent-conversations`: verify; the coding agent's `pickup`: finished | Every scenario ends as declared in Node, Python, C# and Java, the evidence in one shape |
| Read a whole repository into circuit groups (`groups`) | execute | the coding agent's `repository`: read, entries, group | All 20 files read, 87 of 89 constructs by rule, four circuits in one group with the pricing declared once |
| Verify an application across its circuits (`application`) | verify | the coding agent's `repository`: differs, same; API catalogue maintenance's `agent-repository`: run | All 8 examples of place order agree between the running service and the circuit group |
| Show parity before the change is handed over (`parity`) | execute | the coding agent's `reuse`: tests, proposed | 6 of 6 tests pass on the code as it was and as replaced, and the change is written into the repository |
| Select toward the objective, and stop when it's met (`selection`) | fulfill | the coding agent's `question`: answered, source | OV3 answers the lease question in the same conversation, and fulfillment closes it on the engineer's read |

The last seven are the hard parts ([the commission, §6](reusable-foundational-capabilities.md#6-the-hard-parts)). The owner, 2026-12-10: “There is no architectural ambiguity. All of this belongs in catalogue and estate declarations. The API host and SDA kernel remain unchanged.” And: “I've spent too much time validating existing functionality relative to implementing the missing declarations. That balance needs to change.” So each one starts where validation already holds: its command is published and active, and its run holds where the capability behind the command has no declaration. Its decision declares that capability through the catalogue, never in the host or the kernel and never through the estate's own writers, and the next generation carries it, one after another from 50 to 56. The first, authoring itself, is written from scratch in SEJ and compiled, composed and stored complete by the catalogue. The wrong choice in each is the one that validates again or works around the gap. The eight capabilities they declare are needs of this design: `compose-declaration` (what author-capability composes with), `run-in-sandbox`, `compare-kernel-evidence`, `derive-circuit-group`, `verify-application-behavior`, `show-behavioral-parity` and `select-capability-for-objective`.

Every scene ends complete: its last run's obligations are all met, and its finish says what changed and what was checked.

## The contracts

Every one is drafted now, in [contracts/](contracts/), and held by `scripts/contracts.mjs`. Four are reused from sibling designs by reference rather than copied.

| Contract | Data | What it pins |
| --- | --- | --- |
| [lifecycle](contracts/lifecycle.draft.schema.json) | `data/lifecycle.json` | The 13 invariants, 13 stages, 7 readiness states (each with its own receipt kind), the 5 components, the nine foundational capabilities with their contracts and providers (each served with its digest, or a need), and the excluded estate writers |
| [circuit](contracts/circuit.draft.schema.json) | `data/circuits/*.json` | Circuit maintenance's circuit contract, by reference: the lifecycle circuit and each new need's circuit |
| [uses](contracts/uses.draft.schema.json) | `data/uses.json` | Each use case: its request, its subject by identity, where it plays (a sibling scene by reference, or its own), its runs, its decision, what closes it, and the readiness states it proves |
| [run](contracts/run.draft.schema.json) | `data/runs/*.json` | A run of the lifecycle: its digest (the SHA-256 of what ran), what it follows, its nested executions (circuit maintenance's run shape, by reference), each stage's calls, light, observation, receipt, effect key and sibling beat, and every obligation met or not |
| [scene](contracts/scene.draft.schema.json) | `data/scenes/*.json` | The design's own scenes, in circuit maintenance's scene grammar (its action by reference) |
| [needs](contracts/needs.draft.schema.json) | `data/needs.json` | The *new* needs, and the needs this design shares with others (by design and ID), with the foundational capabilities and beats that rely on each |
| [view](contracts/view.draft.schema.json) | `js/view.js` `viewOf` | What the screens draw at every beat: the trail, the view bar, the rows and chips, the open circuit's lights and route, the estate view, the lens, the dialogs and the player |
| [kinds](contracts/kinds.draft.schema.json) | `data/kinds.json` | Seventeen kinds of part, each with a representation of its own; the lights, the three marks and the effects |
| [surface](contracts/surface.draft.schema.json) | `data/surface.json` | Every word drawn around the data |
| [look](contracts/look.draft.schema.json) | `data/look.json` | Every size and pace; the circuit's own look by reference |
| [story](contracts/story.draft.schema.json) | `data/story.json` | API catalogue maintenance's story contract, by reference: the review page |
| [screens](contracts/screens.draft.schema.json) | `data/screens.json` | The facts measured on rendered screens: chips per row, lit parts, proved states, estate chips, tiles, a popup on every guide, no prose guides, the page fits its width, and the view's digest |

## Read where it's kept, never copied

- **Circuit maintenance:** the circuit contract, engine, stylesheet and look; the scene grammar's action; the run's execution shape; its circuits, needs and the estate's capability index.
- **API catalogue maintenance:** its shell (top bar, view bar, canvas, lens, player); its story contract; `catalogue.json` and its circuits; the coding agent's consumer file.
- **The coding agent:** the `pickup`, `repository`, `reuse` and `question` scenes, and its needs.
- **Run Analysis:** the `recover` scene and its needs.

The design's server starts those four designs' servers beside it, as the coding agent's server does, so a sibling beat opens framed at its own address.

## Cost

These are estimates. The build measures them when it makes the bundle.

**The design:**

- `lifecycle.json` is about 30 KB (13, 13, 7 and 5 entries, and nine lanes holding about 60 providers).
- `uses.json` is about 15 KB.
- About 24 runs (two for each use case) at about 4 KB each.
- Seven scenes at about 6 KB each.
- The new circuits (the lifecycle's and six needs') at about 10 KB each.
- `kinds.json`, `surface.json` and `look.json`, about 25 KB together.
- Circuits read by reference are only the ones a lane names, at about 8 KB each (the catalogue's 31 circuits are 252 KB).
- The 68 KB index is read for Find only.

The page loads one bundle of about 0.5 MB, made once per load. No read and no run happen per view or per action.

**The build:**

- The view is one read: the lifecycle's providers and their standing, as one run's output.
- A use case's run is one read of the run the identity database keeps. Playing it reads nothing more.
- Opening a chip's circuit is one `read-declaration`, by digest.
- Trying a revision is one `trial` run.
- Nothing grows with the 862 capabilities: the lanes hold only providers, and Find uses `search-catalogue`.
- No sfx-api operation is added. Every read is a capability, admitted through `POST /runs`.

## Checks

- **Now:** `scripts/contracts.mjs`, in seconds.
- **In the build:** `scripts/check.mjs`, in seconds, with no browser. It holds:
  - every data file to its contract;
  - every reference (sibling beat, circuit path, need, run) to where it says it is;
  - every served provider's digest to its circuit;
  - no two readiness states sharing a receipt kind;
  - every run's digest to what ran;
  - every scene, replayed beat by beat against the screen the state before it draws, ending complete;
  - the view, at every beat, to its contract;
  - every word to `surface.json` or the data, and every glyph to `kinds.json` and the app's 184;
  - every `say` line to the speech policy.
- **In the build:** `scripts/look.mjs`, one walk with real pointer input at 1360 and 390 pixels in both themes, holding `data/screens.json`.

## Order of work

1. **Read.** `scripts/read.mjs` reads the candidates' declarations, and `data/lifecycle.json` is written from what it finds.
2. **Two pages, then stop** ([a heavy visual is tried on two pages first](../../docs/sdlc.md#who-does-what)):
   - the Lifecycle canvas, with real lanes and blueprints, shown as soon as it stands;
   - the `lease` scene, played to its end: Verified without Fulfilled, the decision, the request resumed, and the cited answer read.

   You try both. Nothing more is built until you say so.
3. **The other eleven use cases**, as data under the approved contracts, every one a scene of its own that opens its sibling's beats framed, each shown on the review page, with `needs.json`. Done on 2026-12-10.
4. **Remove the first version** (below). Done on 2026-12-10, with the review page.
5. **The hard parts**, seven more use cases as data under the same contracts, each a scene of its own, with the seven capabilities they declare in `needs.json`. Done on 2026-12-10.
6. **Fold this document into the README** once the nineteen use cases stand.

## What the first version left

It was removed on 2026-12-10, as soon as its replacement's first screens stood, so the two are never side by side. The owner: “What about all the design pages that were originally implemented for the foundation? Isn't that confusing?” Removed: its review page and workspace (`index.html`, `prototype.html`), `js/model.js`, `js/page.js`, `styles/foundation.css`, `data/foundation.json`, its `data/screens.json` and its twelve scenes in `data/scenes/`, its three contracts (`contracts/first-*`) and its scripts `check.mjs`, `look.mjs` and `scene.mjs`.

`index.html` is now the review page, built from `data/story.json`. `prototype.html` is served by `scripts/serve.mjs` at this design's own address: API catalogue maintenance's page, read where that design keeps it, with the Lifecycle view mounted. `scripts/check.mjs` and `scripts/look.mjs` are the new screens' checks, and none of the first version's code is carried into them. The commission and this document stay.
