# Deterministic scenario resolution in sfx-platform: the integration plan

**As of:** 2026-12-21. **For:** sfx-platform's coding agent.

**The design:** [`designs/sidefx-deterministic-scenario-resolution/`](../designs/sidefx-deterministic-scenario-resolution/README.md) in sfx-website, at the commit of 2026-12-21 that adds this plan (`git log -1 --format=%H -- docs/scenario-resolution-integration.md`). Its product decision is [SideFX-Deterministic-Scenario-Resolution.md](../designs/sidefx-deterministic-scenario-resolution/SideFX-Deterministic-Scenario-Resolution.md), and its offline qualification is kept as delivered in [qualification](../designs/sidefx-deterministic-scenario-resolution/qualification/README.md). Its <!--fact:scenes-->five<!--/fact--> scenes (<!--fact:scene-ids-->`ambiguous`, `counterexample`, `resolve`, `rules` and `stale`<!--/fact-->) are this plan's acceptance. They play the drawing project <!--fact:repo-->`BPMSoftwareSolutions/tiny-svg-editor`<!--/fact--> end to end:

- its scenarios are resolved by rule, and accepted;
- a button two obligations both fit is settled by the person once;
- a change that breaks an accepted scenario is caught, observed and repaired;
- a scenario is kept when its code moves;
- the resolver is proved on its own fixtures, in either order of declarations.

The design names <!--fact:uses-->five<!--/fact--> use cases, and each is a scene.

**Adopt these three plans first:**

- [The shared SEJ engine](sej-engine-integration.md): the engine every circuit is drawn by, the shell and its dock, the one splitter, `fixtureRunOf`, and the kernels over every provider.
- [The coding agent](coding-agent-integration.md): projects, the place Project code opens in, and the catalogue commands the agent runs.
- [The frontend kernel](frontend-kernel-integration.md): the IDE (`agent/js/ide.js`), the page reader, node-page and its sandboxed frames, and Project code's scenarios board.

**Read against:** sfx-platform at `4e23e6be` (“Declare the agent's proposal of a project's scenarios, derived by rule before the model is asked”) with those three plans landed on it, with a clean working tree. Above all:

- `docs/frontend-kernel/project-scenarios.md`: the board's altitudes, the scenarios document, proving a variant, and the agent's proposal;
- `live-circuit/circuit/agent/js/ide.js`: the board (`scenarioBoardHtml`, `scenariosOf`, `scenarioShown`, `scenarioDecision`, `scenarioProposal`);
- `live-circuit/circuit/agent/js/scenarios.js`: the scenario reader (`readScenarios`, `proposalRequestOf`, `proposalOf`);
- `live-circuit/circuit/agent/frontend/contracts/project-scenarios.schema.json` and the two `propose-project-scenarios-*` contracts beside it;
- `docs/coding-agent/propose-project-scenarios/form.mjs` and `question.json`, and `tools/frontend-kernel/page/propose.test.mjs`;
- `live-circuit/circuit/sej/js/verify.js`, `verify-scenario.js` and `sej/data/dispositions.json`;
- `live-circuit/circuit/kernel/js/project-page.js`.

Read this plan whole before you change anything. It makes every choice the work needs and gives each its reason. Nothing in it is open, and nothing in it is for you to decide or to ask the owner about. Where a document in sfx-platform says otherwise, step 1 corrects that document as written here. Where this plan says nothing, the design is the answer: do what it does.

**sfx-website is not the change surface.** Every change this plan names is made in sfx-platform. Change nothing in sfx-website. Nothing in sfx-platform reads, imports, links or pins sfx-website, during the work or after it:

- no importer;
- no sync;
- no tool pointed at sfx-website;
- no path or URL to it in any file.

Read this plan and the design once, as the specification, and write what they say into sfx-platform's own source. Take the design's JSON and stylesheet as text, changed only where a decision below says. From then on those files are sfx-platform's, changed in place. The adoption commit's message names the design commit it was read at. No file does.

## What the owner asked for

The owner, 2026-12-21: “Let's proceed with this design surface. We already have some of the implementation underway in sfx-platform.” And, once the design was pushed: “Did you create/update the integration documentation??”

The product decision is the design's: “For every supported conversion, SideFX must be able to show the declaration or rule that connects each scenario to its implementation. If that connection cannot be established, SideFX retains the implementation and reports the specific missing fact.” And on the model: “A model may suggest wording only after identity, boundaries, claims and bindings are fixed. Disabling every model must produce identical semantic results.”

## What you are building

Today, Propose scenarios asks a model which events belong together. This plan replaces that one step with a resolver that runs by rule, and adds what the board needs to show its answers. The board in Project code gets a view bar with <!--fact:views-->three<!--/fact--> views (<!--fact:view-ids-->`resolution`, `scenarios` and `rules`<!--/fact-->):

1. **Resolution.** The project's public actions stand on one side and the obligations in scope on the other. An arrow joins them for each answer the resolver gave. Each action stands at an explicit disposition, never a score. Pressed, an action is tied facet by facet on its obligation's scenario circuit, with expected beside observed. The cases it was pressed on are cells beneath. What a result calls for is an act beside it, done as authoring through the catalogue.
2. **Scenarios.** Today's board, kept whole: OA5's cell and picker, OA6's operations, OA7's circuit, All circuits, Unassigned, Accept and Reject, and the fixtures on node-page. It is drawn from the scenarios document the resolution writes. That document carries its meaning's and its binding's digests. Every bound range is checked by its content. Every step no operation claims is listed under its kind, with the reason.
3. **Rules.** The resolver's own circuit, run on its fixtures, each reaching the disposition it declares.

All three share the IDE's bar, the board's camera, the agent's dock and the player's controls. Every circuit is the shared engine's, with the kernel that runs each provider above it.

## Where sfx-platform stands, and what stays

At `4e23e6be`, most of what the resolution stands on is already built:

- Project code opens on a project's scenarios (OA5 to OA7), with All circuits one press away.
- The scenarios document is kept as a project edit at `scenarios/scenarios.json`, held to `project-scenarios.schema.json`.
- Accept and Reject are the person's, each a project edit.
- Each variant is proved by a fixture on node-page in a sandboxed frame, under the shared verifier's claim rules.
- `propose-project-scenarios` is built as derive, ask and answer, with its fixture twin.

All of that stays, and every page keeps doing what it does today, its tests passing unchanged. What changes:

- the `ask` step stops deciding what belongs together;
- the scenario reader binds by content, never by name alone;
- the document gains its digests and its unassigned kinds;
- the board gains Resolution and Rules.

## What you must not do

- Let no model decide which actions serve which obligation, what an operation is bound to, or a disposition. A model words labels only, after all of that is fixed.
- Score nothing. Each action stands at one of the resolver's dispositions, each facet at one verdict, and no total, percentage or confidence is drawn.
- Bind nothing by name alone. A bound range holds by the digest of its content, or it is followed to where that content moved, or it is stale.
- Type no disposition. Every disposition is what the resolver's run reached through the kernel.
- Write nothing into the estate through its own writers. Declaring, binding and retaining are the catalogue's authoring, and the estate stores what they compose ([the foundation decision](authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores)).
- Relabel no evidence. An observation kept for one revision is read for another only when the SEJ digests are equal.
- Admit no run to look at something. Opening a view, pressing an action, a tie, a cell or a scenario admits nothing. Only Resolve scenarios, Observe again, an act, or Accept do, each through the existing admission.
- Ship no simulated data. The design's obligations, observations, wording and later revisions are the replay's kept evidence, never served (decision 10).
- Draw no limit as a refusal. What the backend can't do yet is a need (decision 8), drawn working.

## Decisions

### 1. Three views of the board in Project code

Resolution, Scenarios and Rules are views of the board in Project code (`/circuit/agent?frontend=project&project=<id>`), glyphs as the design's `data/surface.json` `views` lists them. The view bar stands on the board's head. The address gains `view=<id>`, so each view has its own address and Back returns to it. The trail reads Coding agent, Project code, the project and the view. The design's shell words (`data/surface.json` `shell`) are its own pages'. The IDE draws its bar, rail and trail from `navigation.json` as today.

The board opens on Scenarios when the document has a scenario, as today. With no scenario resolved, it opens on Resolution, the explicit review of what remains. The files, source and preview panes, and the panes under the board (Checks, SEJ, Change, Path, Receipt), stay where they are and do what they do. Each view is drawn in the board's pane, and the board's own Expand (`wide`) gives it the whole view, the bar above and the dock beside it. Every capture is taken that way.

**Reason:** the product decision: “Open OA5 on a scenario when present. With no resolved scenarios show an explicit review of remaining obligations, trigger candidates and unsupported behavior. Keep All circuits available on demand. Preserve the Event-to-operation drill-down.” And the coding agent plan: the shell's Projects place is a different thing, and nothing links the two.

### 2. Propose scenarios resolves by rule

`propose-project-scenarios` keeps its id, its request and its place in the catalogue. Its steps become:

1. **derive.** As today, it holds the request to its contract and derives the events, what each reaches, and the guards. It also reads each action's facts from `read-code-into-circuit` by the revision's digest (need `facts`).
2. **resolve.** It runs `resolve-scenario-obligation` once for each action, through the kernel, on the action's facts and the declarations in scope.
3. **word.** It asks `ask-model` one question, and only when the person has wording on: a label for each scenario whose identity, boundaries and bindings are already fixed. The answer changes no id, no operation, no binding and no disposition. It is held to a form with labels only, and anything else in it is dropped.
4. **answer.** It gives back two documents. The first is the scenarios document (decision 6). The second is the resolution record, one answer for each action (the design's `contracts/resolution.draft.schema.json`, contract <!--fact:record-contract-->`project-resolution.v1`<!--/fact-->).

The page keeps both as project edits: `scenarios/scenarios.json` and `scenarios/resolution.json`. The button reads **Resolve scenarios**, as the design's `data/surface.json` `resolution.resolve` says. An answer for a revision other than the one the board shows is dropped, even in the same project. The fixture twin keeps derive, resolve and answer, with `word` answered from a recorded run. The twin ends at `PROPOSED` with wording off and with wording on, and the meaning's digest is the same both ways.

**Reason:** the product decision: “Keep the existing `propose-project-scenarios` command. Resolve feature, policy and rule references through declarations. Return the semantic result, assignment reasons and evidence links alongside the existing project document.” And: “Reject a late result for a different revision, even in the same project.”

### 3. Every action gets an explicit answer, never a score

The resolver is a rule set written as SEJ, the design's `data/sej/resolve-scenario-obligation.json`, run by the <!--fact:resolver-kernel-->`node`<!--/fact--> kernel. It reads an action's facts beside every obligation declared in scope. For each candidate it compares identity, policy and effects, then each case the obligation declares, expected against observed. It answers one of <!--fact:dispositions-->nine<!--/fact--> dispositions (<!--fact:disposition-ids-->`PROPOSED`, `RETAINED`, `AMBIGUOUS`, `INCOMPLETE`, `NO_MATCH`, `CONFLICT`, `STALE`, `INVALID_RULESET` and `NO_PROFILE`<!--/fact-->). Only <!--fact:resolved-ids-->`PROPOSED` and `RETAINED`<!--/fact--> put an action in a scenario. Each comparison is one of the facet verdicts <!--fact:verdict-ids-->`satisfied`, `contradicted`, `unknown`, `unbound`, `match` and `outside`<!--/fact-->, each with its glyph and tone in `data/dispositions.json`.

These dispositions are the resolution's own. They are not the verifier's results (`FIXTURE_PASSED`, `COUNTEREXAMPLE` and the rest in `sej/data/dispositions.json`), and neither is drawn as the other. A scenario's fixtures still stand at the verifier's results, as today. The resolver's answer is the same in either order of declarations, and its fixtures hold that (decision 9).

**Reason:** the product decision: “If that connection cannot be established, SideFX retains the implementation and reports the specific missing fact.” A disposition names that fact, and a score would hide it.

### 4. Obligations are declared in six facets, and bound by content

An obligation is declared in six facets: identity, intent, contracts, policies, evidence and bindings. Its canonical feature spec is linked by identity (the design's `data/obligations.json`, <!--fact:obligations-->four<!--/fact--> obligations: <!--fact:obligation-ids-->`drawing.add-one-selected-item`, `drawing.add-one-container`, `drawing.restyle-selected-item` and `drawing.move-selected-item`<!--/fact-->). Its evidence facet names the cases it is observed on: <!--fact:cases-->five<!--/fact--> in the scenes. Each case is a setup, and each says which variant it expects. Declaring is `declare-feature-obligation`. Binding to a project is `bind-feature-obligation`, which keeps two things:

- the action's request;
- for each operation, the ranges of the project's circuits that discharge it, each with the digest of its content.

Both are the catalogue's authoring, stored by the estate as given.

The scenario reader (`scenarios.js`) checks each bound range by its content. A range whose content is where it was holds. One whose content moved to another circuit is followed there and drawn with the move (`from → to`, by content). One whose content is gone is `STALE`, and the scenario stands at it until the person binds it again. Step names stay anchors inside a range, never the test of one.

**Reason:** the owner's rule in `project-scenarios.md`: “Extracting a helper, moving a callback to another line or replacing a provider with an equivalent one keeps the scenarios.” A name is local to a revision, and content is not.

### 5. What the person settles is kept

Accept turns each `PROPOSED` action's identity to `declared`. It is kept two ways: as a project edit of the document, as today, and by `retain-scenario-identity` in the catalogue, by project, action and revision. From then on the resolver reads it as accepted and answers `RETAINED` while the facts still fit. When they no longer fit, it answers `CONFLICT`, never a silent replacement.

An `AMBIGUOUS` action is settled by the person choosing the obligation it serves. That choice is the act `choose-obligation`, kept the same way. Reject removes a scenario as today. The design has <!--fact:acts-->three<!--/fact--> acts (`data/acts.json`), each pressed beside the answer that calls for it, and each names the capability that does it (`by`).

**Reason:** the product decision: “In the UI preserve accepted identities and their previous revision when proposals merge.” A question settled once doesn't come back.

### 6. The scenarios document carries its meaning and its binding

`project-scenarios.schema.json` takes on the design's `contracts/document.draft.schema.json`. Its contract id stays <!--fact:document-contract-->`project-scenarios.v1`<!--/fact-->. What it gains:

- each scenario's `actions`, and the dispositions it `stands` at;
- each operation's ranges (`at`: a circuit, and a first and last step where the range is part of one);
- each unassigned range's `kind` and its step count. The kind is one of the reading's <!--fact:kinds-->six<!--/fact--> (<!--fact:kind-ids-->`entry`, `gesture`, `unresolved`, `start`, `library` and `outside`<!--/fact-->), assigned by the first of `reading.assign`'s rules that holds. The kind's words and glyph are the design's `data/project.json` `reading.unassigned`;
- `coverage`: the revision's steps, how many are claimed, and how many are unassigned;
- `digests`. **Semantic** covers obligations, actions, outcomes and operations, with labels and locations left out. **Binding** covers every bound range by its content;
- `proposed.rules`, the resolver's digest, beside `proposed.run`.

`unassigned[].says` is written from the kind's words, never typed. A document kept before this change has no digests. It is drawn as today, with Resolve scenarios offered, and resolving writes it in the new form. A wording change moves neither digest. A move of code moves the binding's digest, never the meaning's.

**Reason:** the product decision: “Add content-based binding checks and an exhaustive assignment check.” The two digests let a person and a check tell a change of meaning from a change of location at a glance.

### 7. Evidence is kept by the revision's digest

Observe again presses each action on each case in scope, on node-page in a sandboxed frame of its own, as fixtures run today. It records four things apart: the setup, the probe before, the event and the probe after. What each action did is kept by the revision's SEJ digest at `scenarios/evidence/<digest>.json`. A revision whose SEJ has the same digest reads that evidence and runs nothing. A revision whose digest differs is observed again. Its old evidence is never relabelled with the new digest.

Today `project-page.js` reads the after-probes before the completions are copied. That is replaced, so the probe after reads what the event left (need `observe`).

**Reason:** the product decision: “Never relabel old evidence with the new digest.” And the owner, 2026-11-16: “Everything we do from now on needs to be inexpensive and cheap.”

### 8. Where each need lands

Each need is the backend's, with the beats that rely on it and what meets it (the design's `data/needs.json`, <!--fact:needs-->ten<!--/fact--> needs). Write them into `docs/request-scenario-resolution-backends-2026-12-21.md` (step 1) and into the API catalogue's consumer `api-catalogue/data/consumers/scenario-resolution.json`.

**The names are settled.** *Met by* is each need's `by`: the id it is declared, published, bound and asked for under, everywhere. The coverage gate holds this table to it. Choose no other name, and ask the owner for none.

| Need | Met by | Served by | What it is |
|---|---|---|---|
| `resolve-by-rule` | `propose-project-scenarios` | sfx-platform | The coding agent's command, resolving by rule (decision 2). A model words labels only |
| `resolver` | `resolve-scenario-obligation` | API capability catalogue | The resolver as a versioned capability, written as SEJ, published by digest, run by the kernel and proven by its fixtures |
| `declare` | `declare-feature-obligation` | API capability catalogue | An obligation declared in its six facets, its feature spec linked by identity, stored by the estate as given |
| `bind` | `bind-feature-obligation` | API capability catalogue | A declared obligation bound to a project: its request, and each operation's ranges with the digest of their content |
| `retain` | `retain-scenario-identity` | API capability catalogue | An accepted or chosen identity kept by project, action and revision, read by the resolver as accepted |
| `facts` | `read-code-into-circuit` | sfx-platform | Each public action's facts beside the SEJ: its trigger, what it reaches, its effects and reads, and whether its inventory is complete |
| `observe` | `node-page` | sfx-platform | Each case pressed on each action in a sandboxed frame, setup, probes and event recorded apart, kept by the revision's digest |
| `binding-content` | `scenarios-js` | sfx-platform | `live-circuit/circuit/agent/js/scenarios.js`: each range checked by content, a moved range followed, every step claimed or kinded |
| `digests` | `project-scenarios-schema` | sfx-platform | `project-scenarios.schema.json` with the semantic and binding digests, coverage and each unassigned range's kind |
| `verify` | `verify-scenario` | sfx-platform | `sej/js/verify-scenario.js`: each case on a scenario's circuit run through node-page, reaching its variant or standing as a counterexample |

**What each replaces.** Each of these goes when its need is served, and nothing keeps the old way beside it:

| Need | Replaces |
|---|---|
| `resolve-by-rule` | The `ask` step's grouping in `docs/coding-agent/propose-project-scenarios/form.mjs`, and the model's grouping request in `live-circuit/circuit/agent/js/page.js` |
| `observe` | The after-probes `live-circuit/circuit/kernel/js/project-page.js` reads before the completions are copied |
| `binding-content` | Ranges resolved by name in `live-circuit/circuit/agent/js/scenarios.js` |
| `digests` | `project-scenarios.schema.json` as it stands at `4e23e6be` |

The four the catalogue serves are new: read the whole catalogue first, and bind an existing capability where one already does the same work, by its own id, declaring nothing twice. The other six are sfx-platform's own: a command it already publishes, its reader, its page kernel, two modules and a contract.

**Reason:** the owner, 2026-12-07: “The backend serves the frontend.” And, 2026-12-19: “why is this unsettled in the design?” Every need names what meets it, so none comes back as a question.

### 9. The resolver is proven on its fixtures

Rules draws the resolver's circuit and its <!--fact:fixtures-->17<!--/fact--> fixtures (the design's `data/fixtures.json`). They are the qualification's inventory cases in the six facets, plus the same declarations in reverse order, each marked with its `twin`. Run the fixtures runs each through the kernel with `fixtureRunOf`. Each holds only by reaching the disposition it declares. A twin holds only when it answers what its twin answers. A fixture caught at a contract, or one no step answers, is a failure to repair, never a pass. In sfx-platform the circuit and fixtures are read from the catalogue by the resolver's digest, never kept as a copy.

**Reason:** the owner: “We should never get a refusal in testing mocks.” And the qualification: “An ambiguous classification stays unresolved in either rule order.”

### 10. The scenes are replayed against the board

The board's state for the three views is the design's `js/view.js`: `initial`, `begin` (the agent's turn, its words filled from the facts the data gives), `apply` (each target pressed), `seek` and `targets`. The engine under it is the design's `js/resolve.js`, which gives the facts, the run, the resolution, the record and the document. Take both as sfx-platform's own modules (see [Files in sfx-platform](#files-in-sfx-platform)).

The design's simulated data are the replay's kept evidence at `docs/frontend-kernel/design/resolution.json.gz`, never served. That covers its obligations, evidence sets, wording, the resolver's fixtures, the first revision as taken, the revisions after it as SEJ edits, and the qualification's measurements. The reading's rules (`data/project.json` `reading`) are served, as `data/resolution/reading.json`. `agent/frontend/resolution.test.mjs` replays every scene beat by beat against the board from it. It holds each target a beat names to be drawn on the screen the state before it. It holds each scene's ending to its `ends`: the revision, the dispositions, the scenarios, and the meaning's and binding's digests same or moved as declared. Every action it resolved must be retained, every step claimed or kinded, and the document and the record held to their contracts.

**Reason:** the design is the acceptance. The map says how many beats, and the replay holds each one. The product contract's projection fidelity: the platform ships no synthetic, example or fixture data.

### 11. No frozen panels

The board's three views declare their panels in `data/look.json` `panels`:

- the dock (`--sr-dock`, edge `left`), the IDE's one dock;
- the dock's evidence above the agent's turns (`--sr-ev`, edge `bottom`);
- the Resolution board (`--sr-board`, edge `bottom`);
- the tie lens beneath it (`--sr-ties`, edge `bottom`);
- the open scenario's circuit (`--sr-sc`, edge `bottom`);
- the resolver's circuit (`--sr-rules`, edge `bottom`).

No region's share is written as a number. Every frame of the design's stylesheet is declared in the design's `data/fit.json` as a panel sized by its variable, or as a block. Each panel is resized by the one splitter, hidden and brought back, and keeps its size. The player's panel is the design's own and is not taken. Every drawing stands on a canvas the camera fits, and none scrolls.

**Reason:** the owner, 2026-12-11: “the UI should never have frozen panels or frozen sidebars that the user can't resize.”

### 12. Every circuit stands its runtime kernels over its providers

Every provider a circuit draws stands under the kernel that runs it, wired once ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). The resolver runs on <!--fact:resolver-kernel-->`node`<!--/fact-->. A scenario's circuit is written by rule from its declaration: one step for each operation, carried out by node-page's <!--fact:scenario-provider-->`embody`<!--/fact--> provider over the ranges it is bound to. It runs on <!--fact:scenario-kernel-->`node-page`<!--/fact-->, and its outcome is selected by the change the case observed. The page draws them with circuit maintenance's `data/kernels.json`.

**Reason:** the owner, 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.”

### 13. The dock is the evidence of what is pressed

Pressing any tile, action, obligation, arrow, tie, cell, scenario, operation, unassigned range or fixture shows in the dock the record it is drawn from, at its exact pointer, and the process that produced it. Each kind has its own glyph and source, from the design's `data/surface.json` `evidence`:

- the declaration in its six facets, and its feature spec;
- the action's facts, and the resolver's answer;
- the case as declared, and what it observed;
- each range, checked by content;
- why a range is unassigned;
- the SEJ of the part, with its value on the lit run;
- the run, or the fixture.

Each is shown in colour, with where it is read from, and pressed again it lets go. The agent's turns are a headline filled from the data's facts, with the evidence they rest on.

**Reason:** the owner, 2026-12-16: “we are verifying literally everything that is on display.” And: “We're making the engineer smarter, not lazier.”

### 14. Every scene ends on what it saves

Every scene ends on the Saves tile (the design's `data/surface.json` `gain`). It sets the way before beside this way. On one side are the judgements a person would otherwise make by hand: every facet the resolver compared, every step its scenarios placed, and every bound range checked by content. On the other are the presses it took. Each count is worked out from the record, the document and the scenario reader's checks (the design's `js/view.js` `gainOf`), and the records behind it are one press away. In sfx-platform each count is read from the real record, so nothing simulated is counted.

**Reason:** the owner, 2026-12-19: “The design should never yield zero productivity gain.”

## Step 1: the governing documents, in sfx-platform

Correct these first:

1. **`docs/sla/product-contract.md`:**
   - In the row *Frontend kernel*, replace “The coding agent proposes them through `propose-project-scenarios` on the person's press, and that command is drawn as not available until the catalogue serves it. A proposal stays proposed until the person accepts it.” with, as written:

     ```
     The coding agent resolves them through `propose-project-scenarios` on the person's press: each public action is answered by the resolver (`resolve-scenario-obligation`) run by rule through the kernel on the action's facts and the obligations declared in scope, at an explicit disposition, never a score; a model only words labels once identity, boundaries and bindings are fixed, and with every model off the meaning's digest is the same. Each bound range holds by its content. A proposal stays proposed until the person accepts it, and an accepted identity is retained.
     ```
   - After the row *Formal verification*, add this row, as written:

     ```
     | Deterministic scenario resolution | Three views of the board in Project code: Resolution, each public action beside the obligations in scope, answered by rule at an explicit disposition and tied facet by facet on its obligation's scenario circuit; Scenarios, today's board drawn from the scenarios document the resolution writes, its meaning and its binding each by digest, every bound range checked by content and every step claimed or given its reason by rule; and Rules, the resolver run on its fixtures in either order of declarations. Obligations are declared in six facets and bound through the API capability catalogue, which the estate stores. Evidence is kept by the revision's digest and never relabelled. Every scene ends on what it saves. | SFX platform build; the resolver, declaring, binding and retaining are the catalogue's | The five scenes, replayed against the board (agent/frontend/resolution.test.mjs); the resolver's fixtures each reaching their disposition, twins alike; each scene is done against staging by the owner (Live verification) |
     ```
2. **`AGENTS.md`:** after the frontend kernel's bullet, add:

   > Scenarios are resolved by rule (`agent/js/resolution.js`), never grouped by a model: `propose-project-scenarios` runs `resolve-scenario-obligation` through the kernel and a model only words labels. A disposition is what that run reached; none is typed. A bound range holds by its content. The board's state is `agent/js/resolution-view.js`, replayed by `agent/frontend/resolution.test.mjs`.
3. **`docs/frontend-kernel/project-scenarios.md`:** rewrite *The agent's proposal* and *How the command is built* as decisions 2 to 7 say. Add the two digests and the unassigned kinds to *The scenarios document*, and the Resolution and Rules views to *What Project code shows*. *Open* keeps its two items.
4. **`docs/request-scenario-resolution-backends-2026-12-21.md`:** a dated request, written as `request-verification-backends-2026-12-19.md` is, with decision 8's tables.
5. **`docs/frontend-kernel/README.md`:** the dated record of this adoption, kept as each step lands.

## Files in sfx-platform

```
live-circuit/circuit/agent/
  js/ide.js                         the board's view bar and its views (decision 1); Scenarios' additions (decisions 4 to 6)
  js/scenarios.js                   ranges checked by content, a moved range followed, every step claimed or kinded
  js/resolution.js                  the design's js/resolve.js: facts, the run, the resolution, the record and the document
  js/resolution-view.js             the design's js/view.js: the state and the three views (decision 10)
  js/resolution-camera.js           the design's js/camera.js
  frontend.css                      the design's styles/sidefx-deterministic-scenario-resolution.css, under the board's scope
  frontend/
    contracts/                      every contract the map takes, .draft dropped, each holding what is served, what is read
                                    from the catalogue and the estate, and the kept evidence; project-scenarios.schema.json
                                    replaced by the design's document
    data/resolution/
      surface.json  look.json  fit.json  glyphs.json  uses.json  needs.json  ruleset.json  dispositions.json  acts.json
      reading.json                  the design's data/project.json reading: triggers, the unassigned kinds and their rules
    resolution.test.mjs  resolution-contracts.test.mjs  resolution-guard.test.mjs
  kernel/js/project-page.js         the probe after reads what the event left (decision 7)
docs/coding-agent/propose-project-scenarios/
  form.mjs  question.json           derive, resolve, word, answer (decision 2)
docs/frontend-kernel/design/
  resolution.json.gz                the replay's kept evidence, never served: the scenes, the obligations, the evidence sets,
                                    the wording, the resolver's fixtures, the first revision as taken, the later revisions
                                    as SEJ edits, and the qualification's measurements
api-catalogue/data/consumers/scenario-resolution.json   its needs (decision 8)
web-assets.mjs                      the modules and files above, and no kept evidence
```

The design's `data/taken/` holds the drawing project's first revision as Project code's Download SEJ saved it. sfx-platform reads that revision from the project itself, and keeps no copy. The resolver's SEJ and fixtures are the catalogue's, read by digest. The design's player, review page, `scripts/` and screenshots are not served.

## Everything the design draws

Build every item, in both apps and both themes. Each is in the design's data and its `js/view.js`.

**Above every view:** the tiles, each with its icon, its short value and its popup giving the full value. They are the revision with its digest, discovered, resolved, steps claimed, the rule set, and the meaning's and binding's digests. Beside them are the revisions landed (<!--fact:revisions-->four<!--/fact--> in the scenes), each pressed to show it.

**Resolution:**

- With nothing resolved: the actions as the reading found them, and Resolve scenarios.
- The board: actions on either side of the obligations in scope, each at its disposition with its glyph and tone, and an arrow from the facing side for each answer. Pressed, the action is lit and the board folds to a row of action guides.
- The open action's obligation as its scenario circuit, its kernel over its provider. The facets are numbered ties on the parts they concern (identity, policy and effects, input binding, each case). A tie pressed opens over its ends, expected beside observed in a numbered callout, the verdict at the foot, the camera framing it.
- The cases beneath, one cell for each case pressed on each action, lit by its verdict. A simulated cell is dashed in the design and never in sfx-platform.
- The acts the answer calls for, each pressed: bind it, declare an obligation, choose the obligation it serves. An act's change shows as SEJ, before beside after.
- Observe again, and Accept, while anything is proposed.

**Scenarios:** today's board, kept whole (decision 1), and above OA5:

- every scenario of the document as a chip holding its own circuit, each with its identity, its actions and what it stands at; a scenario pressed folds the rest to a row of guides, the open one lit;
- the open scenario's circuit, its operations bound by content, a moved range noted with where it moved, each case a fixture run on node-page, lit as it runs;
- wording on and off, the meaning's digest unchanged either way;
- every unassigned range under its kind, with the kind's reason and glyph, each pressed to open its circuit's record.

**Rules:** the resolver's circuit, its kernel above it, and its fixtures as chips, each with what it expects (a twin says it is reversed). Run the fixtures; then each fixture lit by whether it reached its disposition, and pressed to light its run on the circuit.

**The dock (decision 13):** above, the evidence of what is pressed, by kind, in colour, with where it is read from. Below, the person's words and each of the agent's turns: a one-line headline filled from the data's facts, and the evidence it rests on. The question box and Send.

**The Saves tile (decision 14):** pressed, the way before beside this way as two bars, what it counts, and the records behind it.

**The shell:** Coding agent in the rail, the trail to the view, the board's view bar, and the board's Expand.

## Coverage: every scene and screen, traced and proved

The owner, 2026-12-12: “There needs to be a clear mapping in the documentation that captures all design scenes and screens, and how they need to be integrated in sfx-platform with complete traceability and validation in a data-driven approach (JSON schema and contracts) so that when the sfx-platform agent is done with a specific integration plan, it can validate that all scenes and screens are covered (leveraging screenshots, logs, contracts, css, etc.).”

This plan's coverage map names every scene of the design, with every chapter, beat and hook, the screens they end on, and the captures each screen needs: both apps and both themes at 1600 × 1000, and each scene's last screen at a phone's width. It also names the board's <!--fact:panels-->six<!--/fact--> panels, the contracts and the stylesheet taken from the design, each by id and digest, and the kernel every provider must stand under. It is generated from the design's data, so its counts are the design's: <!--fact:beats-->53<!--/fact--> beats and <!--fact:captures-->66<!--/fact--> captures. sfx-website's [`docs/integration/`](integration/README.md) holds its contracts, the verifier and a worked example of the ledger.

1. **Adopt the map** with the design, as `docs/coverage/scenario-resolution.json`.
2. **Write the evidence as each step lands,** with `SFX_COVERAGE=scenario-resolution`:
   - `agent/frontend/resolution.test.mjs` (Tests 2) writes each beat: held, every hook found on the screen the state before it draws, the view data's digest;
   - `agent/frontend/resolution-contracts.test.mjs` (Tests 1) writes each adopted contract held;
   - the capture tool shoots every capture with the board given the whole view, each panel on the first capture that draws it, and each capture's providers with the kernel each stands under;
   - the stylesheet check writes the design's stylesheet carried in `frontend.css`, value for value.
3. **Run the gate** before you hand the plan back: `node tools/coverage/coverage.mjs scenario-resolution`. It exits 0 only when every item of the map is evidenced. Paste its last lines into `docs/frontend-kernel/README.md` (step 1).

<!-- coverage:begin: written by docs/integration/scripts/coverage.mjs from docs/integration/plans/scenario-resolution.json and the designs' data. Do not edit it by hand: run the tool. -->

**The map:** [`docs/integration/coverage/scenario-resolution.json`](integration/coverage/scenario-resolution.json), held to [its contract](integration/contracts/coverage.draft.schema.json). Map digest `sha256:fb240697db72f727d0e1899c66eee769ee9719f0f0b39dfeda8b63845cb810c9`. Every count here is the map's, read from the designs' data; where other prose in this plan gives a different number, the map is right.

| Design | Plays on | Replayed by | Scenes | Screens | Beats | With SEJ edits | The agent's | Hooks |
|---|---|---|---|---|---|---|---|---|
| `sidefx-deterministic-scenario-resolution` | Project code, the coding agent's IDE for a project (`/circuit/agent?frontend=project&project=<id>`) | `live-circuit/circuit/agent/frontend/resolution.test.mjs` | 5 | 14 | 53 | 0 | 13 | 27 |
| **All** | | | 5 | 14 | 53 | 0 | 13 | 27 |

**Every scene, and the screens it ends its chapters on, in order.** A scene's screen is reached by replaying the scene through that chapter's last beat.

| Scene | Screens (chapters) | Beats | With SEJ edits | The agent's |
|---|---|---|---|---|
| `sidefx-deterministic-scenario-resolution/ambiguous`: Settle a button two obligations both fit | `read` · `compare` · `settle` | 11 | 0 | 3 |
| `sidefx-deterministic-scenario-resolution/counterexample`: Catch a change that breaks an accepted scenario | `land` · `find` · `repair` | 11 | 0 | 3 |
| `sidefx-deterministic-scenario-resolution/resolve`: Resolve a project's scenarios by rule | `read` · `tie` · `settle` · `accept` | 16 | 0 | 3 |
| `sidefx-deterministic-scenario-resolution/rules`: Prove the resolver on its fixtures | `read` · `order` | 7 | 0 | 2 |
| `sidefx-deterministic-scenario-resolution/stale`: Keep a scenario when its code moves | `land` · `follow` | 8 | 0 | 2 |

**The surfaces, and the panels each declares.** Every panel is drawn with its handle and sized by its variable alone.

| Surface | Address | Drawn by | Look | Panels (variable) | Screens |
|---|---|---|---|---|---|
| Project code, the coding agent's IDE for a project | `/circuit/agent?frontend=project&project=<id>` | `live-circuit/circuit/agent/js/ide.js` | `live-circuit/circuit/agent/frontend.css` | `dock` (`--sr-dock`) · `evidence` (`--sr-ev`) · `board` (`--sr-board`) · `ties` (`--sr-ties`) · `scenario` (`--sr-sc`) · `rules` (`--sr-rules`) | 14 |

**The captures.** every screen: the web app and the desktop app, Dark and Light, 1600 × 1000. each scene's last screen: the web app, Dark and Light, 390 × 844. 66 captures in all.

**The runtime kernels in every circuit** ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). On *Project code, the coding agent's IDE for a project*, every provider a circuit draws stands under the runtime kernel that runs it, wired to it once. The kernels are Node (Node 20.19.0), .NET (.NET 10.0.6), Java (Java 21.0.12), Python (Python 3.12.10), from `circuit-maintenance/data/kernels.json` at `sha256:df6db8e4a400989bc9e96c5a9d0f1deab929acabbd92fa7d47ca6ee31173a7d7`. 4 providers have a profile that names their kernel (`triage-ticket` on Node, `invoice-late-fee` on .NET, `stock-reorder` on Java, `earnings-quality` on Python), and a provider whose port declares its entries' language is profiled by it. Every other provider stands under the run's own kernel through the generic capability invocation: Node when the run names none. Every capture of a screen on these surfaces (66 of them) records each provider it draws, the kernel it stands under, how, and its wires to a kernel. The verifier holds each provider to this rule, and each surface to at least one capture that draws one.

**Taken from the designs.** Contracts: `sidefx-deterministic-scenario-resolution`: `ruleset`, `obligations`, `dispositions`, `fixtures`, `project`, `evidence`, `wording`, `resolution`, `document`, `acts`, `taken`, `scene`, `surface`, `look`, `uses`, `needs`, `fit`. Stylesheets: `sidefx-deterministic-scenario-resolution`: `styles/sidefx-deterministic-scenario-resolution.css`. Each is in the map with the digest it was taken at.

<!-- coverage:end -->

## Tests

All of these are driven by the contracts, the data and the kept evidence. None types an expected word, value, selector or count.

1. **`agent/frontend/resolution-contracts.test.mjs`**: every file is registered once and served from `web-assets.mjs`, and no kept evidence is. Every document holds its contract, and every SEJ source and edit holds the shared SEJ contracts. Every scenarios document and resolution record `propose-project-scenarios` answers holds its contract.
2. **`agent/frontend/resolution.test.mjs`** replays every scene, every beat, from the kept evidence (decision 10; the coverage map's count). It holds:
   - each target a beat names, drawn on the screen the state before it;
   - every element the screen draws for pressing, changing the state when pressed;
   - the agent's words, naming only facts the data gives;
   - each scene's ending, at its `ends`, with every action it resolved retained and every step claimed or kinded;
   - each scene's saving, greater than nothing (decision 14).
3. **`tools/frontend-kernel/page/propose.test.mjs`**, extended over the drawing project's first revision, holds that:
   - the resolver proposes the add controls for the add obligation, where the qualification fitted them;
   - the document claims the steps the qualification's projection claimed;
   - wording on and off gives the same meaning's digest;
   - an answer for another revision is dropped;
   - every fixture of the resolver reaches its disposition, and each twin answers as its twin does.
4. **`agent/frontend/resolution-guard.test.mjs`** fails when a module names anything the data holds as a literal: an obligation, an action, a disposition, a verdict, a kind, an act, a case, an outcome, a provider, or a glyph where a glyph goes (each glyph is a role in `glyphs.json`). It also fails when a glyph the data names is not in the console's sprite.
5. **The shared plan's tests** still hold every page's panels, and `frontend.css` fixes no size along a panel's edge. Every box the stylesheet gives a fixed size is declared in `data/resolution/fit.json` (contract `fit`) and held with the shell's by the shared `fit.js`, so no word bleeds out of a tile, chip, callout or lens.

## Order of work

0. **The three plans first,** each by its own plan.
1. **The governing documents** (step 1).
2. **The contracts and the views, from the kept evidence.** The board's view bar, the contracts, the data, `resolution.js`, `resolution-view.js`, the camera and the stylesheet. Tests 1, 2, 4 and 5 pass.

   **This is the first thing the owner sees.** Answer everything from the kept evidence inside an inspection browser only, as sfx-platform's live-app inspection skill describes. Tell the owner as soon as it can be seen, with the address to open in both apps, and carry on. What they see first is `resolve`, from Resolve scenarios to every add control retained. After that comes `stale`, where the moved range is followed by its content.
3. **The command.** `propose-project-scenarios` as decision 2 says, its twin republished. Test 3 passes.
4. **The scenario reader and the page kernel.** Binding by content, the unassigned kinds, the evidence by digest (decisions 4, 6 and 7).
5. **The needs,** each served as decision 8 says, the request updated as each is served.
6. **The live verification** (below), its step 1 as soon as `resolver` and `facts` are served, the rest as each need is.
7. **The owner's local proof,** then one push, on the owner's word.

## Live verification

Resolution runs on inference in one place: the model's wording. So this plan is made now, before building, and runs as soon as step 6 can. The owner runs it in both apps against staging, then in the local proof.

1. **Resolve.** Open the drawing project in Project code, then Resolution. Resolve scenarios with wording off, and see each add control `PROPOSED` for the add obligation, and every other action at its own disposition. Press one and see its facets tied on the scenario's circuit. Turn wording on, resolve again, and see the labels change while the meaning's digest stays the same.
2. **Settle.** Bring the restyle obligation into scope, see the add controls' answers hold, and supply the missing binding through the catalogue. Accept, and see each action `RETAINED` after a reload.
3. **Ambiguity.** Bring the container obligation into scope and see **+ Container** stand `AMBIGUOUS`. Choose its obligation, and see the choice kept and read back as `RETAINED`.
4. **A change.** Land a revision that breaks an accepted scenario. See the old evidence left with its own revision, the new one observed, the counterexample, and the repair.
5. **A move.** Land a revision that only moves code. See the range followed by its content, the binding's digest moved, and the meaning's not.
6. **The rules.** Open Rules and run the fixtures, and see each reach its disposition, twins alike.

**What failure looks like:**

- a disposition decided by a model, or a score anywhere;
- a meaning's digest that moves with wording;
- a range that holds by name when its content changed;
- evidence relabelled with another revision's digest;
- a run admitted by opening a view;
- a late answer drawn on the wrong revision;
- a saving that counts anything no run kept.

Each is mended where it arose (a rule, a contract, a reader) and the step run again.

**Who:** the owner. You admit no run. Your walks use the kept evidence only.

## Done

Every item below holds:

- Everything in [Everything the design draws](#everything-the-design-draws) is drawn, in both apps and both themes, from real reads.
- The coverage gate (`node tools/coverage/coverage.mjs scenario-resolution`) finds every item of this plan's map evidenced: every beat of every scene held with its hooks found, every capture shot with its console clean and nothing admitted, every panel, every provider under its kernel, every contract and the stylesheet.
- Every page does everything it did, and its tests pass.
- Tests 1 to 5 pass.
- No model decides a membership, a binding or a disposition anywhere in sfx-platform.
- Every need in decision 8 is served on staging.
- The owner has done the live verification against staging.
- The governing documents say what this plan says.
- The owner has used it locally and given the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| Resolve scenarios | One run of `propose-project-scenarios` per press: the resolver run once for each action through the kernel. The record is about 2.4 KB an action and the document about 2 KB a scenario, each a project edit | The actions, the obligations in scope and their cases |
| Wording | One `ask-model` question per press, only with wording on: labels only | The scenarios |
| Observe again | One sandboxed frame per case per action. What each did is kept by the revision's digest and read again for any revision with the same SEJ | The actions and the cases |
| A revision landed | The bound ranges checked by content in the page; the resolver run again only for actions whose facts changed | What changed |
| Declare, bind, retain, choose | One catalogue run per act, a few hundred bytes stored by the estate | Nothing |
| Run the fixtures | The resolver's fixtures through `fixtureRunOf` in the page; no admission | The fixtures |
| Opening a view, pressing an action, tie, cell or scenario | Computed from the record and the document already kept; no read, no run | Nothing |
| A panel resized | Nothing but the browser's own storage | Nothing |

Opening a view, selecting a part or pressing a tie admits no run, starts no job and polls nothing.
