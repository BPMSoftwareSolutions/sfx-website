# Deterministic scenario resolution in sfx-platform: the integration plan

**As of:** 2026-12-22. **For:** sfx-platform's coding agent.

**The governing principle:** [Scenario-Driven Architecture](scenario-driven-architecture.md). The experience is the first upstream contract, and everything this plan builds is downstream of it. Where anything in sfx-platform, or in this plan's earlier revisions, differs from it, the principle wins.

**The design:** [`designs/sidefx-deterministic-scenario-resolution/`](../designs/sidefx-deterministic-scenario-resolution/README.md) in sfx-website, at the commit of 2026-12-22 that brings this plan under its experience contract (`git log -1 --format=%H -- docs/scenario-resolution-integration.md`). Its product decision is [SideFX-Deterministic-Scenario-Resolution.md](../designs/sidefx-deterministic-scenario-resolution/SideFX-Deterministic-Scenario-Resolution.md), its offline qualification is kept as delivered in [qualification](../designs/sidefx-deterministic-scenario-resolution/qualification/README.md), the team's review that corrected it is [assembly-review/review.md](../designs/sidefx-deterministic-scenario-resolution/assembly-review/review.md), and the review that put the experience upstream of it is [experience-contract/review.md](../designs/sidefx-deterministic-scenario-resolution/experience-contract/review.md). Its <!--fact:scenes-->six<!--/fact--> scenes (<!--fact:scene-ids-->`ambiguous`, `assembly`, `counterexample`, `resolve`, `rules` and `stale`<!--/fact-->) are this plan's acceptance. They play the drawing project <!--fact:repo-->`BPMSoftwareSolutions/tiny-svg-editor`<!--/fact--> end to end:

- it's converted, discovery runs within the conversion, and it opens as its circuit assembly, its scenarios resolved by rule, a responsibility the agent inferred admitted by the catalogue's authoring, and accepted;
- the save flow is run over the same assembly and drilled down on its chip, from the assembly to one step's provider;
- a button two obligations both fit is settled by the person once;
- a change that breaks an accepted scenario is caught, observed and repaired;
- a scenario is kept when its code moves;
- the resolver is proved on its own fixtures, in either order of declarations.

The design names <!--fact:uses-->six<!--/fact--> use cases, and each is a scene.

**Adopt these three plans first:**

- [The shared SEJ engine](sej-engine-integration.md): the engine every circuit is drawn by, the shell and its dock, the one splitter, `fixtureRunOf`, and the kernels over every provider.
- [The coding agent](coding-agent-integration.md): projects, the place Project code opens in, and the catalogue commands the agent runs.
- [The frontend kernel](frontend-kernel-integration.md): the IDE (`agent/js/ide.js`), the page reader, node-page and its sandboxed frames, and Project code's scenarios board.

**Read against:** sfx-platform at `4e23e6be` (“Declare the agent's proposal of a project's scenarios, derived by rule before the model is asked”) with those three plans landed on it, with a clean working tree. Above all:

- `docs/observation-altitudes.md`: the altitudes OA2 to OA8, the hierarchy Project code now drills through;
- `docs/frontend-kernel/project-scenarios.md`: the board's altitudes, the scenarios document, proving a variant, and the agent's proposal;
- `live-circuit/circuit/console-layout.js`: the ontology's chip (`wideView`), and the estate view (`estateView`) that lays chips out on `sej/js/estate-grid.js` (`estateGrid`) with an arrow for each invocation;
- `live-circuit/circuit/agent/js/ide.js`: the board (`scenarioBoardHtml`, `scenariosOf`, `scenarioShown`, `scenarioDecision`, `scenarioProposal`), which draws each scenario as an HTML card of its own;
- `live-circuit/circuit/agent/js/scenarios.js`: the scenario reader (`readScenarios`, `proposalRequestOf`, `proposalOf`), whose scenario SEJ feeds each operation the one before it;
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

The owner, 2026-12-21: “Let's proceed with this design surface. We already have some of the implementation underway in sfx-platform.” Then, with the team's review open: “the team found some major issues we must address in the design.”

The review is the requirement:

- “Every project converted to SEJ must resolve into the same canonical scenario circuit representation used by the SideFX ontology. The origin of the implementation may vary. The meaning, contractual structure, execution relationships and inspection behavior must remain invariant.”
- “The integrated circuit assembly should be the default reveal when converting a project to SEJ.” And: “The topology remains stable. Execution supplies the evidence overlay.”
- “Preserve the inline execution preview inside the Event boundary. Allow engineers to expand it into the complete execution circuit when needed.” And: “the six behavioral feature dimensions that were listed must govern the existing capability and scenario definitions. Introducing another independent level of circuit hierarchy would create unnecessary duplication.”
- “Granularity must be revealable through drill-down circuit components on the main chip. Not some side menu of granular circuits, like the current implementation subscribes to.”
- “The governing conversion invariant must be that implementation granularity never determines architectural granularity.”

It names three places sfx-platform deviates, and this plan removes each: Project code builds its own HTML scenario card; it synthesizes sequential dependencies between proposed operations; and the proposal asks a model to identify scenarios, limited to “**four proposed scenarios**” each associated with an event port: “Neither constraint establishes a legitimate architectural boundary.”

The product decision is the design's: “For every supported conversion, SideFX must be able to show the declaration or rule that connects each scenario to its implementation. If that connection cannot be established, SideFX retains the implementation and reports the specific missing fact.” And on the model: “A model may suggest wording only after identity, boundaries, claims and bindings are fixed. Disabling every model must produce identical semantic results.”

The owner, 2026-12-22, put the experience upstream of all of it ([the governing principle](scenario-driven-architecture.md), quoted there in full): “from a UX perspective, that's our first upstream flow is from a user perspective, a user experience. What is that experience should be? That's the first contract.” On the agents that modernize: “those responsibilities turn into scenarios. And so we figure out what those responsibilities are and the obligations, whether that is trying to fulfill. And we establish what the upstream, downstream flow should be agentically.” On the scenes: “It needs to be speaking the language of the canonical feature that each scene is describing (gherkin). Each scenario/use case in the scene must describe the canonical feature given (input) when (event) then (outcome).” And: “I may have a scene that has multiple scenarios in it. I would look at that as a service. A micro front end service. Or a microservice.” Then: “We need to make these principles durable and unmistakable as guiding principles so that legacy designs and implementations don't drown these principles out.”

The review that applied it to this design sets three corrections, and this plan carries each. Discovery starts within conversion, so no press resolves the scenarios. Inference proposes candidate responsibilities with the fixtures that tell them apart, and a rule decides among them. Admission is reserved for the governing process: the catalogue's authoring declares, and the estate stores.

## What you are building

Today, Project code draws a converted project as a circuit for each function of its page (<!--fact:steps-->778<!--/fact--> steps for the drawing project), draws each proposed scenario as an HTML card, and asks a model which events belong together. This plan replaces all three. Project code gets a view bar with <!--fact:views-->two<!--/fact--> views (<!--fact:view-ids-->`assembly` and `rules`<!--/fact-->):

1. **Assembly.** It opens at OA2, the circuit assembly: every scenario the resolution writes, and every member the assembly declares, is the ontology's canonical chip, the one `wideView` draws, laid out on the estate grid. Every call one chip makes to another is a typed connection out of a pin over the calling operation. What is still unresolved stands on a boundary beneath (an open action, a call to a chip the assembly doesn't hold, an operation whose range no longer stands, the steps no scenario claims, by kind), never as an edge. *As read* shows the same revision as Project code draws it today. A recorded run lights the paths it took, with counts and outcomes, and the topology doesn't move. Every level beneath is reached by pressing a part of the chip: OA3 to OA8, as decision 3 says.
2. **Rules.** The resolver's own circuit, run on its fixtures, each reaching the disposition it declares.

Both share the IDE's bar, the camera, the agent's dock and the player's controls. Every circuit is the shared engine's, with the kernel that runs each provider above it.

Both are views of one service, `scenario-resolution`, declared by the design's experience contract: an engineer responsible for a modernization reviews a converted project whose meaning is settled by rule. Its canonical feature's scenarios are what every scene demonstrates, beat by beat (decision 18).

## Where sfx-platform stands, and what stays

At `4e23e6be`, most of what the resolution stands on is already built:

- Project code opens on a project's scenarios (OA5 to OA7), with All circuits one press away.
- The scenarios document is kept as a project edit at `scenarios/scenarios.json`, held to `project-scenarios.schema.json`.
- Accept and Reject are the person's, each a project edit.
- Each variant is proved by a fixture on node-page in a sandboxed frame, under the shared verifier's claim rules.
- `propose-project-scenarios` is built as derive, ask and answer, with its fixture twin.
- The console draws the ontology's chip (`wideView`) and an estate of chips with an arrow for each invocation (`estateView` on `estateGrid`).

All of that stays, and every page keeps doing what it does today, its tests passing unchanged. What changes:

- discovery runs within the conversion, observing and resolving in the same run, and the press that proposes scenarios goes;
- for an action no declaration explains, the agent infers candidate responsibilities and the rule tries them, and only the catalogue's authoring admits one;
- Project code opens on the assembly, drawn with the console's chip and estate grid, and the HTML scenario card goes;
- All circuits as a list beside the board goes: its circuits are reached by drilling down on the chip (OA7), and *As read* shows them all at once;
- the scenario reader writes each operation's dependency from what its binding declares, never from the operation before it;
- the `ask` step stops deciding what belongs together, and `question.json`'s cap of four scenarios and its port association go with it;
- the scenario reader binds by content, never by name alone;
- the document gains its members, its digests and its unassigned kinds;
- a recorded run is joined to the chips by its invocations and drawn as an overlay.

## What you must not do

- Draw no scenario as anything but the ontology's chip. No HTML card, no summary tile and no simplified stand-in, at any level.
- List no granular circuits beside the chip. A circuit below a scenario is reached by pressing the part of the chip it realizes.
- Make no level of the six facets. They light the parts of the one chip they govern.
- Make no dependency from position. An operation depends on what its binding declares: the ranges it is bound to, the capability it invokes, the adapter that discharges it, or the change it waits on.
- Let a run move nothing. A recorded run lights chips and calls; it never adds, removes or rearranges one.
- Let no model decide which actions serve which obligation, what an operation is bound to, or a disposition, and cap nothing. A model infers candidate responsibilities for an action no declaration explains, each with the cases that tell it from the others, and the rule decides among them. It words labels once all of that is fixed. Neither changes the meaning, and with every model off the meaning's digest is the same.
- Admit nothing a model inferred. A candidate is tried only for the tie-out of the action it was inferred for, and no resolution reads it until `declare-feature-obligation` has declared it.
- Score nothing. Each action stands at one of the resolver's dispositions, each facet at one verdict, and no total, percentage or confidence is drawn.
- Bind nothing by name alone. A bound range holds by the digest of its content, or it is followed to where that content moved, or it is stale.
- Type no disposition. Every disposition is what the resolver's run reached through the kernel.
- Write nothing into the estate through its own writers. Declaring, binding and retaining are the catalogue's authoring, and the estate stores what they compose ([the foundation decision](authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores)).
- Relabel no evidence. An observation kept for one revision is read for another only when the SEJ digests are equal.
- Admit no run to look at something. Opening a view, pressing a chip, a part, a call, an action, a tie or a cell admits nothing. Only a conversion and the discovery within it, the agent's inference, an act, or Accept do, each through the existing admission.
- Draw no beat that serves nothing. Every press the scenes make demonstrates a scenario of the experience contract's feature, and the ledger names it (decision 18).
- Ship no simulated data. The design's obligations, inferences, observations, recorded runs, wording and later revisions are the replay's kept evidence, never served (decision 13).
- Draw no limit as a refusal. What the backend can't do yet is a need (decision 11), drawn working.

## Decisions

### 1. Project code opens on the circuit assembly

Assembly and Rules are views of Project code (`/circuit/agent?frontend=project&project=<id>`), glyphs as the design's `data/surface.json` `views` lists them. The view bar stands on the board's head. The address gains `view=<id>`, so each view has its own address and Back returns to it. The trail reads Coding agent, Project code, the project and the view. The design's shell words (`data/surface.json` `shell`) are its own pages'. The IDE draws its bar, rail and trail from `navigation.json` as today.

Project code opens on Assembly at OA2. Discovery runs within the conversion, so nothing waits on a press: while it runs, the board shows the revision as read (each function circuit a chip, with its step count), and when it lands, the assembly. *As read* and *Assembly* switch between the two on the same revision, so the person sees the huge granular reading become a few chips. The assembly is drawn by `console-layout.js`: each chip is `wideView` of the scenario's circuit, sized to its blueprint and placed by `estateGrid`; each call is an arrow from a pin over the calling operation, along the lane above, into the callee's side, labelled by the operation and typed by the callee's request and product (need `assembly`). A call drawn dashed is proposed; a call a recorded run went through is solid, with its count. The unresolved boundary is a band of guides beneath, each pressed to open what it stands for. The files, source and preview panes, and the panes under the board (Checks, SEJ, Change, Path, Receipt), stay where they are and do what they do. The board's own Expand (`wide`) gives a view the whole width, the bar above and the dock beside it. Every capture is taken that way.

**Reason:** the review: “The integrated circuit assembly should be the default reveal when converting a project to SEJ.” And: “implementation granularity never determines architectural granularity.”

### 2. Every scenario is the canonical chip

Every scenario of the document and every member the assembly declares is drawn as the ontology's chip, the one `wideView` draws for `request-capability-from-objective-v3` (need `canonical-chip`): the capability boundary, Given with its fields, the Event with its operations inline, the providers each under the kernel that runs it, Then with its variants, and the observation band. A scenario's circuit is written by rule from its declaration (decision 6), so the same kind of chip comes from a converted page, a catalogue capability or an estate capability. `scenarioBoardHtml`'s HTML card is removed, and nothing replaces it but the chip.

The chip's head names the scenario and its actions, each at its disposition and pressed to tie it out. Beside it stand the six facets, each a guide that lights the parts it governs (the design's `data/surface.json` `facets`: identity the boundary, intent the Event, contracts the Given and Then, policies the providers and kernels, evidence the observation band, bindings the operations and slots). An open action is tied on its candidate chip, one numbered tie for each facet, and a tie pressed opens expected beside observed over its two ends. The acts the answer calls for stand beside it.

**Reason:** the review: “For the Tiny SVG Editor, **Add an item** must produce the same kind of circuit chip as `request-capability-from-objective-v3`, with its own input, event, operations, bindings, outcomes and evidence.” And: “Our existing ontology chip already solves the architectural problem we're discussing. We need to preserve it.”

### 3. Granularity is a drill-down on the chip

Each level beneath the assembly is reached by pressing a part of the chip, never chosen from a list. The design's `data/surface.json` `levels` gives the <!--fact:levels-->seven<!--/fact--> levels (<!--fact:level-codes-->`OA2`, `OA3`, `OA4`, `OA5`, `OA6`, `OA7` and `OA8`<!--/fact-->) with their words:

- **OA2, Circuit assembly.** A chip pressed opens it.
- **OA3, Capability circuit.** The chip at full size, its Event's operations inline.
- **OA4, Scenario network.** The cases the chip declares, a cell for each, beside the chip.
- **OA5, Scenario cell.** A case pressed runs on the chip through the kernel: the path it took lit, the variant it reached. A recorded run's own visit answers it where one was kept (decision 10).
- **OA6, Event execution.** An operation pressed. One that invokes another capability opens that capability's chip in its place, with the path back above. One bound to the project's own circuits goes down to OA7.
- **OA7, Mechanic circuit.** The project's circuits behind the operation, at full size, the steps its ranges claim lit, and in a run the steps the kernel ran. **Open complete execution circuit** gives every bound circuit of the chip at once.
- **OA8, Provider realization.** A step pressed: its SEJ, its provider and the kernel that runs it.

Every level above the one open stays on the path as a crumb with its code, and pressing it goes back. The <!--fact:steps-->778<!--/fact--> steps stay inspectable this way, and the reading is never drawn in their place.

**Reason:** the review: “Granularity must be revealable through drill-down circuit components on the main chip. Not some side menu of granular circuits, like the current implementation subscribes to.” And `docs/observation-altitudes.md`, the hierarchy sfx-platform already declares.

### 4. Discovery runs within conversion and resolves by rule

`propose-project-scenarios` keeps its id, its request and its place in the catalogue. It runs within the conversion: when a project's revision has been read into SEJ, the coding agent runs it on that revision in the same turn, and again on every revision landed after it. No button starts it, and Project code draws none. Its steps become:

1. **derive.** As today, it holds the request to its contract and derives the events, what each reaches, and the guards. It also reads each action's facts from `read-code-into-circuit` by the revision's digest (need `facts`).
2. **observe.** It presses each action on each case in scope on node-page (need `observe`, decision 9). Where evidence is already kept for the revision's SEJ digest, it reads that and runs nothing.
3. **resolve.** It runs `resolve-scenario-obligation` once for each action, through the kernel, on the action's facts, the evidence and the declarations in scope.
4. **infer.** For an action left at `NO_MATCH`, the agent asks `ask-model` for candidate responsibilities, as competing explanations of what that action does. Each candidate is a draft obligation in the six facets, with the feature spec it would serve and the cases that tell it from the others, held to the design's `contracts/inference.draft.schema.json`. The resolver is then run once more for that action, with the declarations in scope and the candidates beside them. That run is the trial: it's drawn on the action's tie-out, candidate by candidate, as what the rule would answer. The action itself still stands at `NO_MATCH`, no other action reads a candidate, and nothing is declared.
5. **word.** It asks `ask-model` one question, and only when the person has wording on: a label for each scenario whose identity, boundaries and bindings are already fixed. The answer changes no id, no operation, no binding and no disposition. It's held to a form with labels only, and anything else in it is dropped.
6. **answer.** It gives back three documents. The first is the scenarios document (decision 8). The second is the resolution record, one answer for each action (the design's `contracts/resolution.draft.schema.json`, contract <!--fact:record-contract-->`project-resolution.v1`<!--/fact-->). The third is the inference, each inferred action with its candidates and the case that tells them apart.

`question.json` no longer asks the model to propose or group scenarios. Its cap (“Propose at most {most} scenarios”) and its association of each scenario with an event port are removed: how many scenarios a project has, and which actions each serves, is what the resolver answers. The inference question asks for explanations of one action, never for scenarios, and caps nothing. The page keeps the three documents as project edits: `scenarios/scenarios.json`, `scenarios/resolution.json` and `scenarios/inference.json`. A candidate becomes a declaration only by the act `admit-candidate` (decision 7). An answer for a revision other than the one the board shows is dropped, even in the same project. The fixture twin keeps derive, observe, resolve, infer and answer, with `infer` and `word` answered from recorded runs. The twin ends at `PROPOSED` with wording off and with wording on, and the meaning's digest is the same both ways.

**Reason:** the product decision: “Keep the existing `propose-project-scenarios` command. Resolve feature, policy and rule references through declarations. Return the semantic result, assignment reasons and evidence links alongside the existing project document.” And: “Reject a late result for a different revision, even in the same project.” The review, on the cap: “Neither constraint establishes a legitimate architectural boundary.” The experience review: “The intended user experience starts discovery within conversion, uses inference for candidate responsibilities, and reserves admission for the governing process.” And the owner, 2026-12-22: “we figure out what those responsibilities are and the obligations, whether that is trying to fulfill. And we establish what the upstream, downstream flow should be agentically.”

### 5. Every action gets an explicit answer, never a score

The resolver is a rule set written as SEJ, the design's `data/sej/resolve-scenario-obligation.json`, run by the <!--fact:resolver-kernel-->`node`<!--/fact--> kernel. It reads an action's facts beside every obligation declared in scope. For each candidate it compares identity, policy and effects, then each case the obligation declares, expected against observed. It answers one of <!--fact:dispositions-->nine<!--/fact--> dispositions (<!--fact:disposition-ids-->`PROPOSED`, `RETAINED`, `AMBIGUOUS`, `INCOMPLETE`, `NO_MATCH`, `CONFLICT`, `STALE`, `INVALID_RULESET` and `NO_PROFILE`<!--/fact-->). Only <!--fact:resolved-ids-->`PROPOSED` and `RETAINED`<!--/fact--> put an action in a scenario. Each comparison is one of the facet verdicts <!--fact:verdict-ids-->`satisfied`, `contradicted`, `unknown`, `unbound`, `match` and `outside`<!--/fact-->, each with its glyph and tone in `data/dispositions.json`.

These dispositions are the resolution's own. They are not the verifier's results (`FIXTURE_PASSED`, `COUNTEREXAMPLE` and the rest in `sej/data/dispositions.json`), and neither is drawn as the other. A scenario's fixtures still stand at the verifier's results, as today. The resolver's answer is the same in either order of declarations, and its fixtures hold that (decision 12).

**Reason:** the product decision: “If that connection cannot be established, SideFX retains the implementation and reports the specific missing fact.” A disposition names that fact, and a score would hide it.

### 6. Obligations are declared in six facets, bound by content, and their calls declared

An obligation is declared in six facets: identity, intent, contracts, policies, evidence and bindings. Its canonical feature spec is linked by identity (the design's `data/obligations.json`, <!--fact:obligations-->nine<!--/fact--> declarations: <!--fact:obligation-ids-->`drawing.add-one-selected-item`, `drawing.add-one-container`, `drawing.restyle-selected-item`, `drawing.move-selected-item`, `drawing.align-selected-right`, `ide.save-drawing`, `drawing.capture-drawing`, `project.read-file` and `project.write-file`<!--/fact-->). The last <!--fact:members-->four<!--/fact--> are the members the assembly declares (<!--fact:member-ids-->`ide.save-drawing`, `drawing.capture-drawing`, `project.read-file` and `project.write-file`<!--/fact-->, the design's `data/assembly.json`): the IDE's save and the project's file reads and writes, which no button of the page presses, each with the trigger that starts it and the kernel it runs on. The evidence facet names the cases each is observed on (<!--fact:cases-->eight<!--/fact--> in the scenes), each a setup that says which variant it expects, and the probe that observes it. Declaring is `declare-feature-obligation`. Binding to a project is `bind-feature-obligation`, which keeps the action's request and, for each operation, one of:

- the ranges of the project's circuits that discharge it, each with the digest of its content;
- the capability it invokes (`invokes`), whose request it sends and whose product it takes back;
- the adapter that discharges it outside the project (`adapter`);

and, where it runs only after another operation's change, that guard (`when`: the operation and its change). Both are the catalogue's authoring, stored by the estate as given.

The scenario reader (`scenarios.js`) writes the scenario's SEJ from those declarations (need `declared-calls`): one step for each operation, its provider the callee, the adapter or the page's provider, and its guard where one is declared. Today each operation's expression reads the one before it (`ops[i - 1]`); that goes. Nothing reads an operation's position. Each bound range is checked by its content. A range whose content is where it was holds. One whose content moved to another circuit is followed there and drawn with the move (`from → to`, by content). One whose content is gone is `STALE`, and the scenario stands at it until the person binds it again. Step names stay anchors inside a range, never the test of one.

**Reason:** the review: “Project code synthesizes sequential dependencies between proposed operations”, required: “Resolve the declared execution relationships.” And the owner's rule in `project-scenarios.md`: “Extracting a helper, moving a callback to another line or replacing a provider with an equivalent one keeps the scenarios.” A name is local to a revision, and content is not.

### 7. What the person settles is kept

Accept turns each `PROPOSED` action's identity to `declared`. It is kept two ways: as a project edit of the document, as today, and by `retain-scenario-identity` in the catalogue, by project, action and revision. From then on the resolver reads it as accepted and answers `RETAINED` while the facts still fit. When they no longer fit, it answers `CONFLICT`, never a silent replacement.

An `AMBIGUOUS` action is settled by the person choosing the obligation it serves, on the candidate's chip. That choice is the act `choose-obligation`, kept the same way. Reject removes a scenario as today.

A `NO_MATCH` action whose inference left one candidate standing is settled by the act `admit-candidate`. It's offered only on the chip of a candidate the trial answered for, and only while that candidate isn't declared. Pressed, `declare-feature-obligation` declares the candidate in its six facets from the feature spec the agent drafted, and the estate stores it. Then discovery runs again, and the action resolves against the declaration like any other. The agent never presses it. The design has <!--fact:acts-->three<!--/fact--> acts (`data/acts.json`), each pressed beside the answer that calls for it, and each names the capability that does it (`by`).

**Reason:** the product decision: “In the UI preserve accepted identities and their previous revision when proposals merge.” A question settled once doesn't come back. And the experience review: admission is reserved “for the governing process”, so a model's answer never authorizes its own claim ([the governing principle](scenario-driven-architecture.md), change control).

### 8. The scenarios document carries its meaning and its binding

`project-scenarios.schema.json` takes on the design's `contracts/document.draft.schema.json`. Its contract id stays <!--fact:document-contract-->`project-scenarios.v1`<!--/fact-->. What it gains:

- each scenario's `actions`, and the dispositions it `stands` at; a declared member's `trigger` and `kernel`, with its basis `declared`;
- each operation's ranges (`at`: a circuit, and a first and last step where the range is part of one), or what it `invokes`, or its `adapter`, and `broken` when a bound range no longer stands;
- each unassigned range's `kind` and its step count. The kind is one of the reading's <!--fact:kinds-->six<!--/fact--> (<!--fact:kind-ids-->`entry`, `gesture`, `unresolved`, `start`, `library` and `outside`<!--/fact-->), assigned by the first of `reading.assign`'s rules that holds. The kind's words and glyph are the design's `data/project.json` `reading.unassigned`;
- `coverage`: the revision's steps, how many are claimed, and how many are unassigned;
- `digests`. **Semantic** covers obligations, actions, outcomes and operations, with labels and locations left out. **Binding** covers every bound range by its content;
- `proposed.rules`, the resolver's digest, beside `proposed.run`.

`unassigned[].says` is written from the kind's words, never typed. A document kept before this change has no digests. It's drawn as today until discovery runs on it again, which writes it in the new form. A wording change moves neither digest. A move of code moves the binding's digest, never the meaning's. The assembly is computed from this document and the declarations; nothing about it is stored beside them.

**Reason:** the product decision: “Add content-based binding checks and an exhaustive assignment check.” The two digests let a person and a check tell a change of meaning from a change of location at a glance.

### 9. Evidence is kept by the revision's digest

Discovery presses each action on each case in scope, on node-page in a sandboxed frame of its own, as fixtures run today (decision 4, step 2). It records four things apart: the setup, the probe before, the event and the probe after. What each action did is kept by the revision's SEJ digest at `scenarios/evidence/<digest>.json`. A revision whose SEJ has the same digest reads that evidence and runs nothing. A revision whose digest differs is observed again. Its old evidence is never relabelled with the new digest.

Today `project-page.js` reads the after-probes before the completions are copied. That is replaced, so the probe after reads what the event left (need `observe`).

**Reason:** the product decision: “Never relabel old evidence with the new digest.” And the owner, 2026-11-16: “Everything we do from now on needs to be inexpensive and cheap.”

### 10. A recorded run lights the topology and never redraws it

A run of a member's entry (the save, on each of its cases) is recorded through the page kernel as visits: each visit names its chip, the visit it came from, the operation it came through and the variant it reached (the design's `contracts/assembly.draft.schema.json` `$defs/traces`; the design keeps <!--fact:traces-->three<!--/fact--> recorded runs in `assembly-review/observations.json`). It is joined to the assembly by run, revision, parent visit and operation (need `trace-overlay`), and held: every visit's chip is in the assembly, its parent came earlier, the operation is one its parent declares as a call to it, its result is a variant its chip declares, and the run has one root. A mismatch is reported apart, and the run is drawn only where it holds.

The runs stand as a row above the assembly, each with its visit count. Pressed, a run turns each call it went through solid with its count and marks each chip with its visits and the variant it reached; every chip stays where it was, and a call the run didn't take stays dashed. On a chip, the run is that chip's scenario cell (OA5), answered by its own visits; at OA7 it lights the steps the kernel ran.

**Reason:** the review: “After conversion — Reveal the complete resolved assembly, including dependencies, typed connections and unresolved boundaries. During execution — Illuminate the actual paths through that assembly, preserving invocation counts, outcomes and telemetry. The topology remains stable. Execution supplies the evidence overlay.”

### 11. Where each need lands

Each need is the backend's, with the beats that rely on it and what meets it (the design's `data/needs.json`, <!--fact:needs-->fourteen<!--/fact--> needs). Write them into `docs/request-scenario-resolution-backends-2026-12-21.md` (step 1) and into the API catalogue's consumer `api-catalogue/data/consumers/scenario-resolution.json`.

**The names are settled.** *Met by* is each need's `by`: the id it is declared, published, bound and asked for under, everywhere. The coverage gate holds this table to it. Choose no other name, and ask the owner for none.

| Need | Met by | Served by | What it is |
|---|---|---|---|
| `resolve-by-rule` | `propose-project-scenarios` | sfx-platform | The coding agent's command, run within conversion and resolving by rule (decision 4). A model infers candidate responsibilities and words labels; the rule tries the candidates, only the catalogue's authoring admits one, and nothing caps the scenarios |
| `resolver` | `resolve-scenario-obligation` | API capability catalogue | The resolver as a versioned capability, written as SEJ, published by digest, run by the kernel and proven by its fixtures |
| `declare` | `declare-feature-obligation` | API capability catalogue | An obligation declared in its six facets, its feature spec linked by identity, stored by the estate as given; a candidate the agent inferred is declared this way when the person admits it |
| `bind` | `bind-feature-obligation` | API capability catalogue | A declared obligation bound to a project: its request, and each operation's ranges by the digest of their content, the capability it invokes or its adapter, and its guard |
| `retain` | `retain-scenario-identity` | API capability catalogue | An accepted or chosen identity kept by project, action and revision, read by the resolver as accepted |
| `facts` | `read-code-into-circuit` | sfx-platform | Each public action's facts beside the SEJ: its trigger, what it reaches, its effects and reads, and whether its inventory is complete |
| `observe` | `node-page` | sfx-platform | Each case pressed on each action in a sandboxed frame, setup, probes and event recorded apart, kept by the revision's digest |
| `binding-content` | `scenarios-js` | sfx-platform | `live-circuit/circuit/agent/js/scenarios.js`: each range checked by content, a moved range followed, every step claimed or kinded |
| `digests` | `project-scenarios-schema` | sfx-platform | `project-scenarios.schema.json` with the semantic and binding digests, the declared members, coverage and each unassigned range's kind |
| `verify` | `verify-scenario` | sfx-platform | `sej/js/verify-scenario.js`: each case on a scenario's circuit run through node-page, reaching its variant or standing as a counterexample |
| `assembly` | `console-layout-js` | sfx-platform | `live-circuit/circuit/console-layout.js`: the assembly of a project's chips on the estate grid, its declared calls as typed connections and its unresolved boundary, arranged apart from any run (decision 1) |
| `canonical-chip` | `ide-js` | sfx-platform | `live-circuit/circuit/agent/js/ide.js`: every scenario drawn as the ontology's chip, drilled down OA3 to OA8 by its parts, the facets lighting what they govern (decisions 2 and 3) |
| `declared-calls` | `scenarios-sej-js` | sfx-platform | The scenario's SEJ written from each operation's declared ranges, call, adapter and guard, never from its position (decision 6) |
| `trace-overlay` | `invocation-join` | sfx-platform | A recorded run joined to the assembly by run, revision, parent visit and operation, each mismatch reported apart, drawn as an overlay (decision 10) |

**What each replaces.** Each of these goes when its need is served, and nothing keeps the old way beside it:

| Need | Replaces |
|---|---|
| `resolve-by-rule` | The `ask` step's grouping in `docs/coding-agent/propose-project-scenarios/form.mjs`, the model's grouping request in `live-circuit/circuit/agent/js/page.js`, `question.json`'s cap of four proposed scenarios, each tied to an event port, and the press that proposes scenarios |
| `observe` | The after-probes `live-circuit/circuit/kernel/js/project-page.js` reads before the completions are copied |
| `binding-content` | Ranges resolved by name in `live-circuit/circuit/agent/js/scenarios.js` |
| `digests` | `project-scenarios.schema.json` as it stands at `4e23e6be` |
| `assembly` | The estate view's membership taken only from reached executions, with one root when none is kept, in `live-circuit/circuit/console-layout.js`; and All circuits as a list beside the board |
| `canonical-chip` | The scenario card `live-circuit/circuit/agent/js/ide.js` draws as HTML of its own |
| `declared-calls` | The sequential dependency in `live-circuit/circuit/agent/js/scenarios.js`, each operation fed the one before it |

The four the catalogue serves are new: read the whole catalogue first, and bind an existing capability where one already does the same work, by its own id, declaring nothing twice. The other ten are sfx-platform's own: a command it already publishes, its reader, its page kernel, its modules and a contract.

**Reason:** the owner, 2026-12-07: “The backend serves the frontend.” And, 2026-12-19: “why is this unsettled in the design?” Every need names what meets it, so none comes back as a question.

### 12. The resolver is proven on its fixtures

Rules draws the resolver's circuit and its <!--fact:fixtures-->17<!--/fact--> fixtures (the design's `data/fixtures.json`). They are the qualification's inventory cases in the six facets, plus the same declarations in reverse order, each marked with its `twin`. Run the fixtures runs each through the kernel with `fixtureRunOf`. Each holds only by reaching the disposition it declares. A twin holds only when it answers what its twin answers. A fixture caught at a contract, or one no step answers, is a failure to repair, never a pass. In sfx-platform the circuit and fixtures are read from the catalogue by the resolver's digest, never kept as a copy.

**Reason:** the owner: “We should never get a refusal in testing mocks.” And the qualification: “An ambiguous classification stays unresolved in either rule order.”

### 13. The scenes are replayed against Project code

The state for the two views is the design's `js/view.js`: `initial`, `begin` (the agent's turn, its words filled from the facts the data gives), `apply` (each target pressed), `seek` and `targets`. The engine under it is the design's `js/resolve.js`, which gives the facts, the run, the resolution, the record, the document, the assembly and the held trace. Take both as sfx-platform's own modules (see [Files in sfx-platform](#files-in-sfx-platform)).

The design's simulated data are the replay's kept evidence at `docs/frontend-kernel/design/resolution.json.gz`, never served. That covers its obligations and members, the inferences, evidence sets, recorded runs, wording, the resolver's fixtures, the first revision as taken, the revisions after it as SEJ edits, and the qualification's measurements. The reading's rules (`data/project.json` `reading`) are served, as `data/resolution/reading.json`. `agent/frontend/resolution.test.mjs` replays every scene beat by beat from it. It holds each target a beat names to be drawn on the screen the state before it. It holds each scene's ending to its `ends`: the revision, the dispositions, the scenarios, and the meaning's and binding's digests same or moved as declared. Every action it resolved must be retained, every step claimed or kinded, and the document and the record held to their contracts.

**Reason:** the design is the acceptance. The map says how many beats, and the replay holds each one. The product contract's projection fidelity: the platform ships no synthetic, example or fixture data.

### 14. No frozen panels

The two views declare their panels in `data/look.json` `panels`:

- the dock (`--sr-dock`, edge `left`), the IDE's one dock;
- the dock's evidence above the agent's turns (`--sr-ev`, edge `bottom`);
- the assembly and the chip open on it (`--sr-asm`, edge `bottom`);
- the resolver's circuit (`--sr-rules`, edge `bottom`).

No region's share is written as a number. Every frame of the design's stylesheet is declared in the design's `data/fit.json` as a panel sized by its variable, or as a block. Each panel is resized by the one splitter, hidden and brought back, and keeps its size. The player's panel is the design's own and is not taken. Every drawing stands on a canvas the camera fits, and none scrolls; a chip too long for its canvas is shown by its pages, as the shared camera frames any long circuit.

**Reason:** the owner, 2026-12-11: “the UI should never have frozen panels or frozen sidebars that the user can't resize.”

### 15. Every circuit stands its runtime kernels over its providers

Every provider a circuit draws stands under the kernel that runs it, wired once ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). The resolver runs on <!--fact:resolver-kernel-->`node`<!--/fact-->. A scenario's circuit is written by rule from its declaration: one step for each operation, carried out by node-page's <!--fact:scenario-provider-->`embody`<!--/fact--> provider over the ranges it is bound to, by the capability it invokes, or by its adapter. It runs on <!--fact:scenario-kernel-->`node-page`<!--/fact--> unless its binding names another, and a callee stands under its own binding's kernel. Its outcome is selected by the change the case observed. The page draws them with circuit maintenance's `data/kernels.json`.

**Reason:** the owner, 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.”

### 16. The dock is the evidence of what is pressed

Pressing any tile, chip, call, boundary guide, facet, part, run, action, tie, cell, step, unassigned range or fixture shows in the dock the record it is drawn from, at its exact pointer, and the process that produced it. Each kind has its own glyph and source, from the design's `data/surface.json` `evidence`:

- the assembly, and the typed call with its request and product;
- the declaration in its six facets, a facet as the declaration gives it, and its feature spec;
- the action's facts, and the resolver's answer;
- the case as declared, and what it observed;
- the recorded run, visit by visit;
- each range, checked by content, and where a moved range was followed from;
- why a range is unassigned;
- the SEJ of the part, with its value on the lit run, and the provider and kernel that realize it;
- the run, or the fixture.

Each is shown in colour, with where it is read from, and pressed again it lets go. The agent's turns are a headline filled from the data's facts, with the evidence they rest on.

**Reason:** the owner, 2026-12-16: “we are verifying literally everything that is on display.” And: “We're making the engineer smarter, not lazier.”

### 17. Every scene ends on what it saves

Every scene ends on the Saves tile (the design's `data/surface.json` `gain`). It sets the way before beside this way. On one side are the judgements a person would otherwise make by hand: every facet the resolver compared, every step its scenarios placed, every bound range checked by content, and every visit of a recorded run held to its call. On the other are the presses it took. Each count is worked out from the record, the document, the scenario reader's checks and the held runs (the design's `js/view.js` `gainOf`), and the records behind it are one press away. In sfx-platform each count is read from the real record, so nothing simulated is counted.

**Reason:** the owner, 2026-12-19: “The design should never yield zero productivity gain.”

### 18. Every beat serves the experience contract

The design's `data/experience-contract.json` is the first upstream contract of everything above, held to circuit maintenance's `contracts/experience-contract.draft.schema.json` (the [shared engine's plan](sej-engine-integration.md) adopts that contract with the feature spec's). It declares the service `scenario-resolution`:

- its consumer, an engineer responsible for a modernization, and the goal they reach;
- the surface it plays on, Project code;
- its two sides: the micro frontend (`ide-js`, `console-layout-js`, `scenarios-sej-js`, `invocation-join`) and the backend (`read-code-into-circuit`, `propose-project-scenarios`, `resolve-scenario-obligation`, `verify-scenario`, `declare-feature-obligation`, `bind-feature-obligation`, `retain-scenario-identity`, `node-page`), each named by the id decision 11 gives it;
- its canonical feature, `review-converted-project.v1`, held to circuit maintenance's feature-spec contract, with its actor, story, Given, Event, outcomes and nine scenarios.

Adopt it as Project code's own: the contract as `frontend/contracts/experience-contract.schema.json`, and the service as `frontend/data/resolution/experience-contract.json`. Its feature is the service's canonical feature spec, the specification every scene is replayed against.

Every beat of every scene names the scenario of that feature it demonstrates and the obligations it touches (`serves`). Its caption speaks that scenario's language in plain words, never an id. The design's player draws the reference beside the caption, a guide named by the scenario's title whose popup gives the scenario in Gherkin, in colour (Given its input, When its event, Then its outcome), and the specs it touches. The design's review page shows each use case with the scenarios its scene demonstrates, in the same Gherkin. Where Project code shows a scene's use case or a beat's scenario, it draws it this way. It's shown on hover or keyboard focus and never read out. The player isn't served, so sfx-platform carries the reference in its replay: `resolution.test.mjs` holds each beat to the scenario it serves, and writes it to the ledger as the beat's `reference`. The coverage gate fails a beat whose reference isn't the scenario the map gives it.

The service's sides are what the needs are met by. A side that names an id decision 11 doesn't give, or a provider of the feature no need is met by, is a deviation in this plan, never in the code that follows it.

**Reason:** the owner, 2026-12-22: “from a UX perspective, that's our first upstream flow is from a user perspective, a user experience. What is that experience should be? That's the first contract.” And: “It needs to be speaking the language of the canonical feature that each scene is describing (gherkin). Each scenario/use case in the scene must describe the canonical feature given (input) when (event) then (outcome).” And on a scene holding several scenarios: “I'm looking at that as a service.”

## Step 1: the governing documents, in sfx-platform

Correct these first:

1. **The governing principle.** Write sfx-platform's own `docs/scenario-driven-architecture.md`, taking [the governing principle](scenario-driven-architecture.md) as text, its links made sfx-platform's own or dropped. Then, at the head of `AGENTS.md`, before every other rule, add:

   > **The experience is the first upstream contract** (`docs/scenario-driven-architecture.md`). Every artifact traces upstream to the experience it exists to fulfill and downstream to the contracts, responsibilities, circuits and physical effects that fulfill it, and evidence returns through those same identities. It stands above every other rule here. Code and documents written before it are evidence of what exists, never precedent: where one differs, it's brought under the principle, and nothing new is modeled on it. A scene that holds several scenarios is a service, a micro frontend and the microservices behind it, declared by its experience contract. The agents inside the system decompose code by the same law: they infer the competing responsibilities behind its behavior with the fixtures that tell them apart, a rule decides which holds, and only the governing process admits it.
2. **`docs/sla/product-contract.md`:**
   - In the row *Frontend kernel*, replace “The coding agent proposes them through `propose-project-scenarios` on the person's press, and that command is drawn as not available until the catalogue serves it. A proposal stays proposed until the person accepts it.” with, as written:

     ```
     The coding agent discovers them within the conversion through `propose-project-scenarios`, with no press: each public action is observed on its cases and answered by the resolver (`resolve-scenario-obligation`) run by rule through the kernel on the action's facts and the obligations declared in scope, at an explicit disposition, never a score. For an action no declaration explains, a model infers candidate responsibilities with the cases that tell them apart, and the resolver tries them for that action's tie-out only; a candidate becomes a declaration only when the person admits it through the catalogue's authoring. A model also words labels once identity, boundaries and bindings are fixed; it caps nothing, and with every model off the meaning's digest is the same. Each bound range holds by its content, and each operation's dependency is what its binding declares. A proposal stays proposed until the person accepts it, and an accepted identity is retained.
     ```
   - After the row *Formal verification*, add this row, as written:

     ```
     | Deterministic scenario resolution | A converted project opens in Project code on its circuit assembly (OA2): every scenario and declared member the ontology's canonical chip, every call between them a typed connection, what is unresolved a boundary and never an edge, and a recorded run an overlay that lights paths with counts and outcomes on a stable topology. Granularity is a drill-down on the chip's own parts, OA3 to OA8, down to a step's provider and kernel; the six facets light the parts they govern. Discovery runs within the conversion, with no press. Each public action is answered by rule at an explicit disposition and tied facet by facet on its candidate's chip; a responsibility the agent infers for an action no declaration explains is tried by rule and admitted only through the catalogue's authoring. The scenarios document carries its meaning and its binding by digest, every bound range checked by content and every step claimed or given its reason by rule. Rules runs the resolver on its fixtures in either order of declarations. Obligations are declared in six facets and bound through the API capability catalogue, which the estate stores. Evidence is kept by the revision's digest and never relabelled. Every scene ends on what it saves, and every beat serves a scenario of the service's experience contract (`scenario-resolution`, feature `review-converted-project.v1`). | SFX platform build; the resolver, declaring, binding and retaining are the catalogue's | The six scenes, replayed against Project code (agent/frontend/resolution.test.mjs); the resolver's fixtures each reaching their disposition, twins alike; each scene is done against staging by the owner (Live verification) |
     ```
3. **`AGENTS.md`:** after the frontend kernel's bullet, add:

   > A converted project opens on its circuit assembly, every scenario the ontology's chip (`console-layout.js` `wideView` on `estateGrid`) and every level beneath it a drill-down on the chip's parts, never a card or a side list. Discovery runs within the conversion, with no press. Scenarios are resolved by rule (`agent/js/resolution.js`), never grouped or capped by a model: `propose-project-scenarios` runs `resolve-scenario-obligation` through the kernel. A model infers candidate responsibilities for an action no declaration explains, the rule tries them, and only the catalogue's authoring admits one. A model also words labels. A disposition is what that run reached; none is typed. A bound range holds by its content, and an operation depends on what its binding declares, never on its position. The view state is `agent/js/resolution-view.js`, replayed by `agent/frontend/resolution.test.mjs`.
4. **`docs/frontend-kernel/project-scenarios.md`:** rewrite *The agent's proposal* and *How the command is built* as decisions 4 to 9 say. Add the members, the two digests and the unassigned kinds to *The scenarios document*. Rewrite *What Project code shows* as decisions 1 to 3 and 10 say: the assembly first, the canonical chip, the drill-down, and the run overlay. *Open* keeps its two items.
5. **`docs/observation-altitudes.md`:** under *OA2 — Circuit Assembly*, add that a converted project opens there, its chips the scenarios the resolution writes and the members its bindings declare, as decision 1 says.
6. **`docs/request-scenario-resolution-backends-2026-12-21.md`:** a dated request, written as `request-verification-backends-2026-12-19.md` is, with decision 11's tables.
7. **`docs/frontend-kernel/README.md`:** the dated record of this adoption, kept as each step lands.

## Files in sfx-platform

```
live-circuit/circuit/
  console-layout.js                 the assembly: chips on the estate grid, declared calls, the unresolved boundary,
                                    arranged apart from any run (decision 1)
live-circuit/circuit/agent/
  js/ide.js                         the view bar, the assembly and the canonical chip with its drill-down (decisions 1 to 3);
                                    the HTML scenario card and the All circuits list removed
  js/scenarios.js                   ranges checked by content, a moved range followed, every step claimed or kinded, and the
                                    scenario's SEJ written from declared calls, never from position (decision 6)
  js/resolution.js                  the design's js/resolve.js: facts, the run, the resolution, the record, the document,
                                    the assembly and the held trace
  js/resolution-view.js             the design's js/view.js: the state and the two views (decision 13)
  js/resolution-camera.js           the design's js/camera.js
  frontend.css                      the design's styles/sidefx-deterministic-scenario-resolution.css, under the board's scope
  frontend/
    contracts/                      every contract the map takes, .draft dropped, each holding what is served, what is read
                                    from the catalogue and the estate, and the kept evidence; project-scenarios.schema.json
                                    replaced by the design's document
    data/resolution/
      surface.json  look.json  fit.json  glyphs.json  uses.json  needs.json  ruleset.json  dispositions.json  acts.json
      experience-contract.json      the service and its canonical feature, the scenes' upstream contract (decision 18)
      reading.json                  the design's data/project.json reading: triggers, the unassigned kinds and their rules
    resolution.test.mjs  resolution-contracts.test.mjs  resolution-guard.test.mjs
  kernel/js/project-page.js         the probe after reads what the event left (decision 9); each visit of a run recorded with
                                    its parent and the operation it came through (decision 10)
docs/coding-agent/propose-project-scenarios/
  form.mjs  question.json           derive, observe, resolve, infer, word, answer, run within the
                                    conversion; no cap and no port association (decision 4)
docs/frontend-kernel/design/
  resolution.json.gz                the replay's kept evidence, never served: the scenes, the obligations and members, the
                                    evidence sets, the recorded runs, the wording, the resolver's fixtures, the first revision
                                    as taken, the later revisions as SEJ edits, and the qualification's measurements
api-catalogue/data/consumers/scenario-resolution.json   its needs (decision 11)
web-assets.mjs                      the modules and files above, and no kept evidence
```

The design's `data/taken/` holds the drawing project's first revision as Project code's Download SEJ saved it. sfx-platform reads that revision from the project itself, and keeps no copy. The resolver's SEJ and fixtures are the catalogue's, read by digest. The design's player, review page, `scripts/`, `assembly-review/` and screenshots are not served.

## Everything the design draws

Build every item, in both apps and both themes. Each is in the design's data and its `js/view.js`.

**Above every view:** the tiles, each with its icon, its short value and its popup giving the full value. They are the revision with its digest, discovered, resolved, steps claimed, the rule set, and the meaning's and binding's digests. Beside them are the revisions landed (<!--fact:revisions-->four<!--/fact--> in the scenes), each pressed to show it.

**Assembly, OA2:**

- While discovery runs within the conversion: the revision as read, each function circuit a chip with its step count.
- *As read* and *Assembly*, switching between the two on the same revision; wording on and off, the meaning's digest unchanged either way.
- The chips on the estate grid, each the canonical chip with its name, its end and its foot (what it stands at or what starts it), Open circuit on its head; the calls between them, each from a pin over its operation, labelled, typed, dashed until a run goes through it.
- The unresolved boundary beneath: each open action, each call the assembly doesn't hold, each broken range and each kind of unclaimed steps, a guide with its glyph, pressed to open what it stands for.
- The recorded runs as a row, each with its visits; pressed, the calls it took solid with their counts and the chips it visited marked with their visits and variants.
- Accept, while anything is proposed.

**A chip, OA3 to OA8:**

- The path from the assembly, each level a crumb with its code, the one open marked.
- The chip at full size, with its actions at their dispositions (or its trigger, for a member), the six facets as guides lighting what they govern, and its declaration one press away.
- An open action tied on its candidate chip: the candidates as tabs with their verdicts, a candidate the agent inferred marked as inferred with the trial's line (what the rule would answer, and that only the catalogue's authoring admits it), the facets as numbered ties on the parts they end on, a tie pressed opening expected beside observed over its two ends with the verdict, and the acts the answer calls for, each pressed, its change shown as SEJ before beside after.
- The scenario network beneath: a cell for each case the chip declares, lit by whether it reached its variant; pressed, the case run on the chip with its path lit.
- An operation pressed: the capability it calls in its place, or the project's circuits behind it at full size with its claimed steps lit and a moved range noted with where it moved; Open complete execution circuit for all of them at once.
- A step pressed: its SEJ, provider and kernel.

**Rules:** the resolver's circuit, its kernel above it, and its fixtures as chips, each with what it expects (a twin says it is reversed). Run the fixtures; then each fixture lit by whether it reached its disposition, and pressed to light its run on the circuit.

**The dock (decision 16):** above, the evidence of what is pressed, by kind, in colour, with where it is read from. Below, the person's words and each of the agent's turns: a one-line headline filled from the data's facts, and the evidence it rests on. The question box and Send.

**The Saves tile (decision 17):** pressed, the way before beside this way as two bars, what it counts, and the records behind it.

**The shell:** Coding agent in the rail, the trail to the view, the view bar, and the board's Expand.

## Coverage: every scene and screen, traced and proved

The owner, 2026-12-12: “There needs to be a clear mapping in the documentation that captures all design scenes and screens, and how they need to be integrated in sfx-platform with complete traceability and validation in a data-driven approach (JSON schema and contracts) so that when the sfx-platform agent is done with a specific integration plan, it can validate that all scenes and screens are covered (leveraging screenshots, logs, contracts, css, etc.).”

This plan's coverage map names every scene of the design, with every chapter, beat and hook, the screens they end on, and the captures each screen needs: both apps and both themes at 1600 × 1000, and each scene's last screen at a phone's width. It also names the <!--fact:panels-->four<!--/fact--> panels, the contracts and the stylesheet taken from the design, each by id and digest, and the kernel every provider must stand under. It is generated from the design's data, so its counts are the design's: <!--fact:beats-->64<!--/fact--> beats and <!--fact:captures-->80<!--/fact--> captures. sfx-website's [`docs/integration/`](integration/README.md) holds its contracts, the verifier and a worked example of the ledger.

1. **Adopt the map** with the design, as `docs/coverage/scenario-resolution.json`.
2. **Write the evidence as each step lands,** with `SFX_COVERAGE=scenario-resolution`:
   - `agent/frontend/resolution.test.mjs` (Tests 2) writes each beat: held, every hook found on the screen the state before it draws, the view data's digest;
   - `agent/frontend/resolution-contracts.test.mjs` (Tests 1) writes each adopted contract held;
   - the capture tool shoots every capture with the board given the whole view, each panel on the first capture that draws it, and each capture's providers with the kernel each stands under;
   - the stylesheet check writes the design's stylesheet carried in `frontend.css`, value for value.
3. **Run the gate** before you hand the plan back: `node tools/coverage/coverage.mjs scenario-resolution`. It exits 0 only when every item of the map is evidenced. Paste its last lines into `docs/frontend-kernel/README.md` (step 1).

<!-- coverage:begin: written by docs/integration/scripts/coverage.mjs from docs/integration/plans/scenario-resolution.json and the designs' data. Do not edit it by hand: run the tool. -->

**The map:** [`docs/integration/coverage/scenario-resolution.json`](integration/coverage/scenario-resolution.json), held to [its contract](integration/contracts/coverage.draft.schema.json). Map digest `sha256:595b6a5cc1b22e89ab32d812ba1ccdd5a7e4497fbec699c90a669814a1bda596`. Every count here is the map's, read from the designs' data; where other prose in this plan gives a different number, the map is right.

| Design | Plays on | Replayed by | Scenes | Screens | Beats | With SEJ edits | The agent's | Hooks |
|---|---|---|---|---|---|---|---|---|
| `sidefx-deterministic-scenario-resolution` | Project code, the coding agent's IDE for a project (`/circuit/agent?frontend=project&project=<id>`) | `live-circuit/circuit/agent/frontend/resolution.test.mjs` | 6 | 17 | 64 | 0 | 15 | 40 |
| **All** | | | 6 | 17 | 64 | 0 | 15 | 40 |

**Every scene, and the screens it ends its chapters on, in order.** A scene's screen is reached by replaying the scene through that chapter's last beat.

| Scene | Screens (chapters) | Beats | With SEJ edits | The agent's |
|---|---|---|---|---|
| `sidefx-deterministic-scenario-resolution/ambiguous`: Settle an ambiguous action once | `read` · `compare` · `settle` | 10 | 0 | 3 |
| `sidefx-deterministic-scenario-resolution/assembly`: Run the save flow on the assembly and drill down on the chip | `run` · `drill` · `compare` | 14 | 0 | 2 |
| `sidefx-deterministic-scenario-resolution/counterexample`: Catch a change that contradicts an accepted scenario | `land` · `find` · `repair` | 8 | 0 | 3 |
| `sidefx-deterministic-scenario-resolution/resolve`: Resolve a project into its circuit assembly | `read` · `tie` · `settle` · `accept` | 19 | 0 | 3 |
| `sidefx-deterministic-scenario-resolution/rules`: Prove the resolver on its fixtures | `read` · `order` | 7 | 0 | 2 |
| `sidefx-deterministic-scenario-resolution/stale`: Keep a scenario when its code moves | `land` · `follow` | 6 | 0 | 2 |

**The experience contract, upstream of every beat** ([the rule](scenario-driven-architecture.md)). `sidefx-deterministic-scenario-resolution` is a view of the service `scenario-resolution`, whose canonical feature `review-converted-project.v1` is at `sha256:5d15fb6621beb91bdf220aa7986da38dea2876fce4d77152dabdafa19c1016d0`: each of its 64 beats names which of the feature's 9 scenarios it demonstrates (`serves` in the map). Its caption speaks that scenario's language, and its reference is drawn beside the caption with the scenario in Gherkin (Given its input, When its event, Then its outcome), shown on inspection and never read out; the ledger records it as `reference`.

**The surfaces, and the panels each declares.** Every panel is drawn with its handle and sized by its variable alone.

| Surface | Address | Drawn by | Look | Panels (variable) | Screens |
|---|---|---|---|---|---|
| Project code, the coding agent's IDE for a project | `/circuit/agent?frontend=project&project=<id>` | `live-circuit/circuit/agent/js/ide.js` | `live-circuit/circuit/agent/frontend.css` | `dock` (`--sr-dock`) · `evidence` (`--sr-ev`) · `assembly` (`--sr-asm`) · `rules` (`--sr-rules`) | 17 |

**The captures.** every screen: the web app and the desktop app, Dark and Light, 1600 × 1000. each scene's last screen: the web app, Dark and Light, 390 × 844. 80 captures in all.

**The runtime kernels in every circuit** ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). On *Project code, the coding agent's IDE for a project*, every provider a circuit draws stands under the runtime kernel that runs it, wired to it once. The kernels are Node (Node 20.19.0), .NET (.NET 10.0.6), Java (Java 21.0.12), Python (Python 3.12.10), from `circuit-maintenance/data/kernels.json` at `sha256:df6db8e4a400989bc9e96c5a9d0f1deab929acabbd92fa7d47ca6ee31173a7d7`. 4 providers have a profile that names their kernel (`triage-ticket` on Node, `invoice-late-fee` on .NET, `stock-reorder` on Java, `earnings-quality` on Python), and a provider whose port declares its entries' language is profiled by it. Every other provider stands under the run's own kernel through the generic capability invocation: Node when the run names none. Every capture of a screen on these surfaces (80 of them) records each provider it draws, the kernel it stands under, how, and its wires to a kernel. The verifier holds each provider to this rule, and each surface to at least one capture that draws one.

**Taken from the designs.** Contracts: `sidefx-deterministic-scenario-resolution`: `ruleset`, `obligations`, `dispositions`, `fixtures`, `project`, `evidence`, `wording`, `resolution`, `document`, `assembly`, `acts`, `inference`, `taken`, `scene`, `surface`, `look`, `uses`, `needs`, `fit`. Stylesheets: `sidefx-deterministic-scenario-resolution`: `styles/sidefx-deterministic-scenario-resolution.css`. Each is in the map with the digest it was taken at.

<!-- coverage:end -->

## Tests

All of these are driven by the contracts, the data and the kept evidence. None types an expected word, value, selector or count.

1. **`agent/frontend/resolution-contracts.test.mjs`**: every file is registered once and served from `web-assets.mjs`, and no kept evidence is. Every document holds its contract, and every SEJ source and edit holds the shared SEJ contracts. Every scenarios document and resolution record `propose-project-scenarios` answers holds its contract.
2. **`agent/frontend/resolution.test.mjs`** replays every scene, every beat, from the kept evidence (decision 13; the coverage map's count). It holds:
   - each target a beat names, drawn on the screen the state before it;
   - every scenario and member drawn as the canonical chip, every level beneath reached by pressing a part of it, and no list of circuits beside it;
   - each recorded run held visit by visit, and the assembly's chips and calls the same with and without it;
   - every element the screen draws for pressing, changing the state when pressed;
   - the agent's words, naming only facts the data gives;
   - each scene's ending, at its `ends`, with every action it resolved retained and every step claimed or kinded;
   - each scene's saving, greater than nothing (decision 17).
3. **`tools/frontend-kernel/page/propose.test.mjs`**, extended over the drawing project's first revision, holds that:
   - the resolver proposes the add controls for the add obligation, where the qualification fitted them;
   - the resolver's scenarios claim the steps the qualification's projection claimed;
   - `question.json` asks for no scenarios and caps none;
   - wording on and off gives the same meaning's digest;
   - an answer for another revision is dropped;
   - every fixture of the resolver reaches its disposition, and each twin answers as its twin does.
4. **`agent/frontend/resolution-guard.test.mjs`** fails when a module names anything the data holds as a literal: an obligation or member, an action, a disposition, a verdict, a kind, an act, a case, an outcome, a trigger, a provider, a level, a facet, or a glyph where a glyph goes (each glyph is a role in `glyphs.json`). It also fails when a glyph the data names is not in the console's sprite, and when a scenario's SEJ reads an operation by its position.
5. **The shared plan's tests** still hold every page's panels, and `frontend.css` fixes no size along a panel's edge. Every box the stylesheet gives a fixed size is declared in `data/resolution/fit.json` (contract `fit`) and held with the shell's by the shared `fit.js`, so no word bleeds out of a tile, chip, callout or lens.

## Order of work

0. **The three plans first,** each by its own plan.
1. **The governing documents** (step 1).
2. **The contracts and the views, from the kept evidence.** The view bar, the contracts, the data, the assembly in `console-layout.js`, the canonical chip and its drill-down in `ide.js`, `resolution.js`, `resolution-view.js`, the camera and the stylesheet. Tests 1, 2, 4 and 5 pass.

   **This is the first thing the owner sees.** Answer everything from the kept evidence inside an inspection browser only, as sfx-platform's live-app inspection skill describes. Tell the owner as soon as it can be seen, with the address to open in both apps, and carry on. What they see first is `resolve`, from the revision as read to the assembly with every add control retained. After that comes `assembly`, the save flow run over the assembly and drilled down on its chip to one step.
3. **The command.** `propose-project-scenarios` as decision 4 says, `question.json` without its cap, its twin republished. Test 3 passes.
4. **The scenario reader and the page kernel.** Declared calls, binding by content, the unassigned kinds, the evidence by digest, and each run's visits recorded with their parents (decisions 6, 8, 9 and 10).
5. **The needs,** each served as decision 11 says, the request updated as each is served.
6. **The live verification** (below), its step 1 as soon as `resolver` and `facts` are served, the rest as each need is.
7. **The owner's local proof,** then one push, on the owner's word.

## Live verification

Resolution runs on inference in two places: the candidate responsibilities the agent infers for an action no declaration explains, and the model's wording. So this plan is made now, before building, and runs as soon as step 6 can. The owner runs it in both apps against staging, then in the local proof.

1. **Convert and discover.** Convert the drawing project with wording off, and see the revision as read in Project code, then the assembly as discovery lands, with nothing pressed: each add control `PROPOSED` for the add obligation on one chip, every other action at its own disposition on the boundary, and *As read* still one press away. Press an action and see its facets tied on its candidate's chip. Turn wording on and see the labels change while the meaning's digest stays the same.
2. **Drill down and run.** Open the save chip, press an operation that calls another chip and see that chip open in its place, then one bound to the page's circuits and see them at full size, then a step and see its provider and kernel. Save the drawing on each case and see each run light its path on the same assembly, every chip where it was.
3. **Settle.** Bring the restyle obligation into scope, see the add controls' answers hold, and supply the missing binding through the catalogue. See **Move right** stand `NO_MATCH`. See the agent infer two candidate responsibilities for it (moving the item one step, or aligning it with the edge), the case with room to the right rule the aligning one out, and the action still `NO_MATCH`. Admit moving one step, and see discovery run again and **Move right** resolve against it. Accept, and see each action `RETAINED` after a reload.
4. **Ambiguity.** Bring the container obligation into scope and see **+ Container** stand `AMBIGUOUS`. Choose its obligation, and see the choice kept and read back as `RETAINED`.
5. **A change.** Land a revision that breaks an accepted scenario. See the old evidence left with its own revision, the new one observed, the counterexample, and the repair.
6. **A move.** Land a revision that only moves code. See the range followed by its content, the binding's digest moved, and the meaning's not.
7. **The rules.** Open Rules and run the fixtures, and see each reach its disposition, twins alike.

**What failure looks like:**

- a scenario drawn as anything but the canonical chip, or a level reached from a list;
- a chip or a call that moves when a run is overlaid;
- an operation that depends on the one before it with no declaration saying so;
- a disposition decided by a model, a count of scenarios capped, or a score anywhere;
- a resolution that waits on a press, or reads a candidate before it's admitted;
- a beat whose reference isn't the scenario it serves;
- a meaning's digest that moves with wording;
- a range that holds by name when its content changed;
- evidence relabelled with another revision's digest;
- a run admitted by opening a view;
- a late answer drawn on the wrong revision;
- a saving that counts anything no run kept.

Each is mended where it arose (a rule, a contract, a reader, the layout) and the step run again.

**Who:** the owner. You admit no run. Your walks use the kept evidence only.

## Done

Every item below holds:

- Everything in [Everything the design draws](#everything-the-design-draws) is drawn, in both apps and both themes, from real reads.
- The coverage gate (`node tools/coverage/coverage.mjs scenario-resolution`) finds every item of this plan's map evidenced: every beat of every scene held with its hooks found, every capture shot with its console clean and nothing admitted, every panel, every provider under its kernel, every contract and the stylesheet.
- Every page does everything it did, and its tests pass.
- Tests 1 to 5 pass.
- No model decides a membership, a binding or a disposition anywhere in sfx-platform, nothing a model inferred is read before the catalogue's authoring admits it, and nothing caps the scenarios.
- Every beat's reference in the ledger is the scenario of the experience contract it serves, and sfx-platform's `AGENTS.md` opens on the governing principle.
- No scenario is drawn as an HTML card, and no operation depends on its position.
- Every need in decision 11 is served on staging.
- The owner has done the live verification against staging.
- The governing documents say what this plan says.
- The owner has used it locally and given the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| Discovery, within the conversion | One run of `propose-project-scenarios` per revision converted or landed: the resolver run once for each action through the kernel. The record is about 2.4 KB an action and the document about 2 KB a scenario, each a project edit | The actions, the obligations in scope and their cases |
| Inference | One `ask-model` question for each action left at `NO_MATCH`, and one resolver run of that action with its candidates beside the declarations; the inference about 1 KB a candidate, a project edit; nothing declared | The actions no declaration explains, and their candidates |
| Wording | One `ask-model` question per discovery, only with wording on: labels only | The scenarios |
| Observing, within discovery | One sandboxed frame per case per action. What each did is kept by the revision's digest and read again for any revision with the same SEJ | The actions and the cases |
| A revision landed | The bound ranges checked by content in the page; the resolver run again only for actions whose facts changed | What changed |
| Admit, bind, retain, choose | One catalogue run per act, a few hundred bytes stored by the estate | Nothing |
| Run the fixtures | The resolver's fixtures through `fixtureRunOf` in the page; no admission | The fixtures |
| The assembly | Computed from the document and the declarations already kept, laid out once per revision; no read, no run | The chips and their calls |
| A recorded run overlaid | The run's visits read once by run and revision, held and kept; no admission | The visits |
| Opening a view, pressing a chip, part, call, action, tie or cell | Computed from the record and the document already kept; no read, no run | Nothing |
| A panel resized | Nothing but the browser's own storage | Nothing |

Opening a view, drilling down a chip, overlaying a run or pressing a tie admits no run, starts no job and polls nothing.
