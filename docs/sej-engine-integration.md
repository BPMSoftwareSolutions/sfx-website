# The shared SEJ engine in sfx-platform: the integration plan

**As of:** 2026-12-12. **For:** sfx-platform's coding agent. **The design:** the shared engine in
[`designs/circuit-maintenance/`](../designs/circuit-maintenance/README.md#sej-creates-the-circuit-the-foundation-every-design-shares) in
sfx-website, at the commit that adds this plan (`git log -1 --format=%H -- docs/sej-engine-integration.md`).

Four plans depend on this one:
- [API catalogue maintenance](api-catalogue-maintenance-integration.md), its Lifecycle included;
- [the coding agent](coding-agent-integration.md);
- [Run Analysis](run-analysis-integration.md);
- [the capability experience](capability-experience-integration.md).

The console (Maintenance's capability and catalogue pages) and the parity shell have no plan of their own. What they take from the engine is said here, in decision 6.

Adopt this plan first, once. Each page then uses what it builds and builds none of it again. Read it whole before you change anything. It settles every choice and gives each one its reason. Nothing in it is open, and nothing in it is for you to decide or to ask the owner about.

**sfx-website is not the change surface.** Every change here is made in sfx-platform. Nothing in sfx-platform reads, imports, links or pins sfx-website. Read the design once, as the specification. Write what it says into sfx-platform's own source, taking its contracts, data and functions as they stand. From then on they are sfx-platform's, changed in place. The adoption commit's message names the sfx-website commit they were written from.

**Revised 2026-12-16.** The engine gains three things for the frontend kernel's inspection, settled in [its decision 19](frontend-kernel-integration.md#19-the-shared-engine-gains-three-things): an operation's name drawn on two lines where one can't hold it (`opLines`, `opFits`); a key a scene presses (the scene contract's action `{ "key", "on" }`, the player's `keyOf`); and a scenario run under a condition (`when` on a `runs` step, in `.sej.schema.json` and `sej.js`). Build them with this plan's engine. Every circuit maintenance scene replays as before; this plan's map changed because the scene contract it takes changed, so a ledger made against the earlier map is made again.

## What the owner asked for

All of the following was asked for on 2026-12-10 and 2026-12-11. Each rule is recorded in sfx-website's `docs/sdlc.md` and `AGENTS.md`.

- **SEJ creates the circuit.** “the scenes must illustrate that SEJ creates the circuits (in that order). Not circuits create the SEJ” And: “SEJ+kernels is the magic behind the whole architecture.”
- **Every step shows its transformation.** “every step in each of the scenes shows the SEJ transformation as the circuit is being built or updated, period. There are no exceptions to this.”
- **The canonical feature spec comes first.** “we have canonical feature specs that begin the whole capability authoring process … This is essentially how the topology of the circuit is generated, and the initial SEJ is scaffolded. In fact, there is no drift.” And: “If you make a change to the SEJ, it will also drive change in the upstream feature spec, which also changes downstream obsverability/telemetry.”
- **A click reveals the spec with the SEJ.** “when I click on any component in the circuit, that component's specification should be revealed along with it's SEJ. There should be a clear linkage.”
- **Gherkin and findings.** “the Gherkin code needs to have colour and structure in the editor. Validation issues between the feature write-up and the SEJ needs to be surfaced in circuits, ontology, and anywhere a capability/circuit is inspected.”
- **Fixtures test virtually.** “Fixtures are powerful because it enables virtualized testing of the data contracts, even for mocking external providers to ensure the circuit executes on the write contract and payloads.”
- **A repair agent on every screen.** “On any screen, the user should have access to an agent that can assist in the authoring and repair of a circuit.”
  - It repairs like RPA: “the agent can make repairs in a way that can look like RPA … that the user can observe and approve (and auto-approve mass changes).”
  - It learns: “this process helps the agent in the app master the SEJ authoring and canonical feature spec process”.
  - Approvals stay light: “the approval process needs to be smart so that the user isn't inundated with a boatload of approvals. The user should be able to put the agent on auto-pilot once a stable repair pattern is established.”
- **The dock everywhere.** “the repair scenes look good, roll the dock out everywhere, and make sure the integration documents are updated.”
- **Fixtures resolve through a kernel.** “make sure that when something runs on its fixture that it gets resolved through a kernel. That's critical because it establishes execution integrity.” And: “make sure every scene that has fixtures holds true to these principles.”
- **Every circuit stands its runtime kernels.** 2026-12-10: “Show a circuit that has a provider for each language (Node, Python, Java, and C#), and how each runtime kernel resolves them during execution of the circuit. That's the power behind this architecture that we need to clearly illustrate.” And: “make sure we use the language icons for each kernel (we have the inventory).” 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider. That was specified in the design but somehow it's getting lost in translation and not clear enough as a requirement in the integration.” Decision 11 is that requirement.
- **Security.** “there is one important (extremely important) element of the application and use cases that we missed: security. We need to establish the ability for the user to manage secrets in the security vault and show how that is done by the user and separated from model access.” And: “as well as how to handle PII and PHI in the feature spec, SEJ, and contracts.”
- **No frozen panels.** “the UI should never have frozen panels or frozen sidebars that the user can't resize.”
- **A fixture never passes on a refusal.** “We also need to ensure that the fixture runs are real executions through the kernel with data mocks. This strategy is to be applied in testing the API catalogue and the estate database capabilities. We should never get a refusal in testing mocks. This is important because the frontier models (or at least some) like to use refusals as positive validation points of progress and then stop achieving the overall goal because a refusal was detected, assuming that's a win (very silly but it happens).”
- **No ambiguity about repairs and discrepancies.** After a sweep of the estate came back with refusals and “decisions” no scene had shown: “the design needs to clear close out any ambiguity on how to address repairs, discrepancies with capabilities, etc.” And: “Make sure the scenes covers cases 1 through 6”. Decisions 9 and 10 are those cases.

## What you are building

One engine, in one folder, that every page uses: `live-circuit/circuit/sej/`.

- **A capability is its SEJ source.** That covers its inputs, its steps (expressions, calls, conditional calls, calls for each item of a list, model roles, statements), its outcomes and its named transformations. It also holds the later scenarios it continues into, its providers' contracts, its fixtures and its canonical feature spec.
- **What a step does to it is an SEJ edit.** The circuit is drawn from the source, never the other way round.
- **One engine for every page.** Maintenance, the API catalogue, the coding agent, Run Analysis and the capability experience all draw circuits, strips, reveals, fixture runs, findings and repairs with this engine.
- **The repair agent and the splitter.** The agent is one dock module, on every page. Every panel on every page resizes with one splitter.
- **The kernels in every circuit.** Every circuit, on every page and in every view, stands the runtime kernel that runs each of its providers above that provider, wired to it, and every run goes into it and back (decision 11).
- **Security in the engine.** A field's class travels in its schema, a classified value sent to a model is a block, and the agent redacts it for a person to approve.

## What you must not do

1. **Write no second copy of any of this in a page's own folder.** A page imports `sej/`. If a page has its own SEJ evaluator, diff, strip or reveal today, it moves onto `sej/` and its own is deleted.
2. **Name nothing in code that the data holds.** No capability, rule, recipe, glyph, word or panel is named in code. Words are in the surface data, glyphs in `sej/data/sej.json`, recipes in `sej/data/repairs.json`.
3. **Invent no API operation.** Fixture runs, findings, repair plans and proofs are computed in the page from what the page already reads. They admit no run. A repair the person approves is authored through `author-capability`, admitted as every authoring is.
4. **Write no test that restates a schema rule.** The contracts drive the tests.

## Decisions

Each decision is made. Its reason follows it.

### 1. The files, and where they come from

| Design (sfx-website, `designs/circuit-maintenance/`) | sfx-platform (`live-circuit/circuit/sej/`) | What it is |
|---|---|---|
| `contracts/sej-source.draft.schema.json` | `contracts/sej-source.schema.json` | A capability as its SEJ |
| `contracts/sej-edit.draft.schema.json` | `contracts/sej-edit.schema.json` | What one step does to it |
| `contracts/sej.draft.schema.json`, `data/sej.json` | `contracts/sej.schema.json`, `data/sej.json` | How a circuit is drawn from SEJ (`derives`, its shapes), where each part's SEJ is held, the strip's blocks and lines, the fixture panel's glyphs, the spec rules' levels |
| `contracts/feature-spec.draft.schema.json` | `contracts/feature-spec.schema.json` | A capability's canonical feature spec |
| `contracts/repairs.draft.schema.json`, `data/repairs.json` | `contracts/repairs.schema.json`, `data/repairs.json` | A recipe per finding, the stability threshold, the learned examples, the held reasons |
| `contracts/kernels.draft.schema.json`, `data/kernels.json` | `contracts/kernels.schema.json`, `data/kernels.json` | The runtime kernels (Node, .NET, Java, Python) and each provider's profile, the kernel that resolves it (decision 5) |
| `contracts/panels.draft.schema.json` | `contracts/panels.schema.json` | A page's resizable panels |
| `contracts/graph.draft.schema.json` | `contracts/graph.schema.json` | A capability's whole scenario graph (decision 9) |
| `contracts/sweep.draft.schema.json` | `contracts/sweep.schema.json` | A sweep across both designations: counts, findings by class, worked sources (decision 10) |
| `contracts/sej-vectors.draft.schema.json`, `data/sej-vectors.json` | `contracts/sej-vectors.schema.json`, `data/sej-vectors.json` | The vectors that hold the evaluator to the kernels' |
| `js/sej.js` | `js/sej.js` | SEJ evaluated as the kernels evaluate it |
| `js/from-sej.js` | `js/from-sej.js` | `circuitDocOfSej`, `scaffoldSej`, `bindAsProvider`, `applySejEdits` (keeps a source's spec in step after every edit), `fixtureRunOf`, `readsOf`, `stepOfPath` |
| `js/feature.js` | `js/feature.js` | `gherkinOf`, `featureOfGherkin`, `formatGherkin`, `structureOfGherkin`, `scaffoldOfFeature`, `undecidedOf`, `featureOfSource`, `telemetryOf`, `documentOf`, `specOfPart`, `featureFindingsOf`, `toolOfFeature` |
| `js/sej-strip.js` | `js/sej-strip.js` | `stripOfWorld`, `stripOfSources`, `stripOfPairs`, `stripHtmlOf`, `workedOf`, `revealOfDoc`, `fixtureHtmlOf`, `linkedRevealHtmlOf` |
| `js/repair.js` | `js/repair.js` | `repairOf`, `proveRepair`, `repairPlanOf` |
| `js/dock.js` | `js/dock.js` | The repair agent's dock: `sourceOfCircuit`, `worldOfCircuits`, `dockViewOf`, `dockHtmlOf`, `estateViewOf`, `estateHtmlOf`, `patternOf`, `stableOf`, `draftOf`, `varsOf`, `wordsOf`, `rid` (decision 6) |
| `configurationOf`, `selectsOf` in `js/declaration.js`; `fill`, `live` in `js/model.js`; `esc` in `js/draw.js` | `js/declaration.js`, `js/model.js`, `js/draw.js` | The five functions `dock.js` uses. Their one home is `sej/js/`; anything else in sfx-platform that needs them imports them from there |
| `js/operators.js` (imported by `js/from-sej.js`) | `js/operators.js` | The `redact` operator, declared once with the engine and imported by `from-sej.js`, so every preview and fixture run has it (decision 8) |
| `js/splitter.js` | `js/splitter.js` | `resizable` |
| `kernelOfProvider` and `kernelsOf` in `js/layout.js` | `js/kernels.js`, new | Which runtime kernel runs each provider, the one rule the drawing, the lights and the fixture runs share (decision 11) |
| the kernel row and its wires in `layoutCircuit` (`js/layout.js`), the kernel's box in `drawCircuit` (`js/draw.js` `case 'kernel'`), the run into it in `routeOf` and `lightsOf` (`js/lights.js`) | the console's own blueprint layout, drawing and lights in `live-circuit/circuit/`, each importing `sej/js/kernels.js` | The kernels every circuit stands over its providers (decision 11) |
| `js/morph.js` (its handle rule) | the shell's own redraw | A redraw never removes, reuses or moves a splitter's handle (decision 7) |
| the strip, fixture, reveal, spec and splitter rules, and the dock's block at the end (`.rp-*`, `.ag-dock`), in `styles/circuit.css` | `sej/sej.css` | Their look, scoped, in both themes |

If Maintenance already keeps an SEJ evaluator, the one in `sej/` replaces it: move it there and import it from every page.

The five functions `dock.js` uses live in `sej/js/`, beside it. If `live-circuit/circuit/` keeps its own copy of any of them today, that copy is deleted and its callers import from `sej/js/`. **Reason:** the engine must not depend on a page's drawing code, and a second copy would drift.

A page whose design declares SEJ operators of its own (the coding agent's `js/operators.js`) registers them with `sej.js` `declare` from its own folder (`agent/js/operators.js`). They run in previews and fixture runs as the kernels' own do, and each one stays a need on the kernels until they evaluate it.

**Reason:** one engine, from contracts, is what keeps every page agreeing on what a capability's SEJ, spec and circuit are. A second copy drifts.

### 2. The SEJ source and the edit

The source holds everything a capability's circuit is made of:
- **its inputs** (`given`);
- **its steps:** each an `expression`, a call naming its `provider`, a conditional call (`when`), a call for each item of a list (`each`, `as`, `limit`), a model step's `role` (its model's `selection`, `instructions` and answer schema), a `statement` held as written, or a step that `runs` another scenario of its own capability (decision 9);
- **its outcomes**, each with the expression that selects it;
- **its named transformations** (`named`);
- **the later scenarios it continues into** (`continues`, each later scenario a source of its own, drawn as a circuit of its own);
- **its providers' contracts** (`providers`), and what it hands back (`answer`);
- **its fixtures** (`examples`), each with `expect.outcome`, the declared outcome its run must reach (decision 5);
- **its canonical feature spec** (`feature`).

A step's edits are data. They are applied with `applySejEdits`, and the strip (`stripOfWorld`, drawn by `stripHtmlOf`) shows each change before and after: the spec lines it changed and the telemetry it changed, or that each is unchanged.

**Reason:** the SEJ creates the circuit, and every step shows its transformation.

### 3. The canonical feature spec is where authoring begins

- **Scaffolding from the spec.** A new capability starts from its spec, pasted or written as Gherkin. A `feature` edit on a new source scaffolds its first SEJ from it (`scaffoldOfFeature`, then `scaffoldSej`), and the outcomes the spec leaves undecided are left for the author.
- **The editor.** It paints the Gherkin with the app's own Gherkin profile as it is typed, lays it out with `formatGherkin` and draws the outline from `structureOfGherkin` beside it.
- **The spec follows the SEJ.** After every SEJ edit, `applySejEdits` brings the spec back in step with `featureOfSource`.
- **What the spec projects:**
  - the Gherkin (`gherkinOf`; `featureOfGherkin` reads it back, and the round trip holds);
  - the document (`documentOf`, rendered with the app's own markdown renderer);
  - the telemetry (`telemetryOf`);
  - the MCP tool a capability is offered as (`toolOfFeature`: its description and input schema).
- **Every capability has a spec, providers included.** The estate keeps each capability's spec as its FEATURE definition. A page reads it there.

**Reason:** “Everything is projected from the spec, and then after that the authoring begins with ease.”

### 4. A click on any part shows its spec beside its SEJ

Every circuit a page draws opens a clicked part's piece of the spec (`specOfPart`) beside its SEJ (`revealOfDoc`), drawn by `linkedRevealHtmlOf`. The spec's table rows are drawn as a table, and its own-spec button opens a provider's spec.

**Reason:** “There should be a clear linkage.”

### 5. Fixtures test the circuit virtually

Running a capability's fixtures calls `fixtureRunOf(source, fixture, {world, kernels, kernel})` for each one, and `fixtureHtmlOf` draws the result. Every provider is mocked by the fixture's answer.
- **A fixture holds only when its run reaches the outcome it declares** (`expect.outcome`, required by the contract). A run caught at a contract, sent a call no fixture answers, refused by an expression, or ending at no outcome is a failure, drawn red, and never holds. No fixture is written to be caught: a case that must fail is a failure outcome the capability declares and its SEJ selects, reached through the kernel like any other (a `when` guard so a call is not made with a request that would not hold, or a selection over the provider's own declared failure answer). This holds for every capability, the API catalogue's and the estate's. A scene that shows a run caught shows it red, repairs the SEJ before and after, and runs it again until it holds.
- Each request a step composes is held to its provider's contract. A request that breaks it stops the run there (a failure), and the provider is never called.
- Each mocked answer is held to the contract of what that provider answers.
- A provider that is a capability in `world` is held to what its SEJ takes (its `given`, each by its schema) and answers its `answer`. Any other provider's contracts are the source's own `providers`.
- A conditional call whose condition doesn't hold is shown as not called.
- A statement step is answered by the fixture in its place.
- **A step that runs another scenario of its own capability** (`runs`) is executed, never mocked: the kernel enters that scenario's source (the world's, under the scenario's id), sent the step's request, through the same kernel, and only that scenario's own providers answer from the fixture's entry for the step (`answers[step] = {answers, expect}`). Its result (its last step's value) is the step's answer. A nested run that fails makes the run fail.
- **The run is resolved through a kernel, as a real run is.**
  - `kernels` is `sej/data/kernels.json`: its `kernels` and its `profiles`.
  - The run's kernel is `kernel`, the one the capability's profile selects. With none given, it is the first of `kernels`. The answer names it as `kernel`.
  - A provider with a profile is resolved by that profile's kernel, entry and code digest (`resolution`: `kernel`, `profile`, `entry`, `digest`), and only its answer is the fixture's.
  - Any other provider is invoked by the run's kernel through the generic capability invocation (`resolution`: `kernel`, `through: "generic-capability-invocation"`).
  - `fixtureHtmlOf` draws the kernel that resolved the run and each call's resolution.
- **The carrier.** A step may declare `carrier: {request, result?}` (the `sej-source` contract). The run's carrier starts as the fixture's input. A carrier step that writes no expression is sent the carrier at `request` (`.` is the whole carrier). Its answer then replaces the carrier, or is bound into it at `result`. A step called for each item of a list never changes the carrier. `sourceOfCircuit` reads the carrier from the estate's own binding: a step whose binding has no expression and a `requestPath`, with `resultMode: "replace-carrier"` or a `resultPath`, gets `carrier: {request: requestPath, result: resultPath}`. A statement passes the carrier the same way: its answer is carried on as its binding says. An operation with no expression of its own that names a provider (a platform's dispatch through `ScenarioKernel.NodePlatform`, say) is read as a call to that provider, never as a value with nothing in it.
- **Step names the estate writes with dots** (`operation.7`, as a promoted composition names its steps) are read whole. `stepOfPath` takes the longest dotted prefix of a path that names a step, so `operation.7.status` reads step `operation.7`, and `readsOf` and the circuit's wires do the same. A fixture run keeps such a step's answer nested as well, so a path reaches it as it reaches any other.
- **Optional inputs.** A source's `given` field and a spec's input field may say `required: false`. Left out, the input is required.
  - The Gherkin's type cell reads `string (optional)`; `gherkinOf` writes it and `featureOfGherkin` reads it back as `required: false`.
  - What a capability takes requires only the rest: as a provider's request contract in a fixture run, and as its MCP tool's `inputSchema` (`toolOfFeature`).
  - API catalogue maintenance's `run-in-sandbox` is the case in the design: it takes either its module inputs or its repository inputs.
- The circuit lights along the run, its kernels included: each kernel stands over the providers it runs (decision 11). A caught request lights its port red, leaves the provider dark, and the run is marked as not holding.

**Reason:** the contracts and payloads are tested before anything runs for real, and the run's integrity is the kernel's. A refusal counted as a pass is how an agent stops short of the goal while reporting progress, so a fixture's only pass is its outcome. The carrier is read from the estate's binding so that a promoted composition's calls pass it as the estate does, and a fixture's mocked answer is what the next call is sent. The owner, 2026-12-11: “make sure that when something runs on its fixture that it gets resolved through a kernel. That's critical because it establishes execution integrity.”

### 6. Findings, and the repair agent on every screen

- **Findings.** Wherever a page inspects a capability or circuit, it raises `featureFindingsOf`: in a lens, the change set, a review, a catalogue entry. The levels come from `sej/data/sej.json` `feature.rules` and the words from the surface data. A block-level finding stops Submit, Stage or Publish, as the page's other blocks do.
- **The agent dock.** The repair agent is one dock module, `sej/js/dock.js`, reached from the top bar on every page. On the open capability it lists each finding with:
  - its repair, `repairOf`'s edits, drawn as the strip draws them;
  - its proof, `proveRepair`: the finding cleared, nothing new raised, the fixtures unchanged.
- **How it repairs.** It makes each repair on the page's own screens, the way a person would, with its own cursor, and the person watches.
- **Approval by pattern.** Approval is by pattern, never one repair at a time. One card covers a rule's repairs across many capabilities, with its counts (found, proved, may go at once, held), the capabilities as chips and one sample before and after.
- **Words and choices.** Words only a person can give are drafted from the data, and each draft cites the learned examples it came from. A settled repair is kept as a learned example.
- **Autopilot.** A pattern turns stable at the threshold in `sej/data/repairs.json`. It can then go on autopilot: it applies only repairs whose proof holds, keeps a digest drawn as cards, brings back only exceptions, and can be paused.
- **Across the estate.** A page that reviews many capabilities, such as Maintenance's ontology review and the API catalogue's Consumers view, offers "Repair across the estate" over `repairPlanOf`: each rule's counts (found, proved, may go at once, held, done), a card per pattern that proves, the held queue and what was learned. A rule whose findings are all repaired keeps its row, with zero found and what was done (`data-t="rp-done:<rule>"`), so the table still says where the work went.
- **Authoring.** What the person approves is authored through `author-capability`, and the estate only stores it.

**The dock module.** `dock.js` is pure and holds no page's state. Its exports:
- `sourceOfCircuit(E, D, cap)`: a kept circuit as its SEJ source (each step's expression, its carrier, each outcome's selection, its providers and fixtures, its spec kept in step by `featureOfSource`).
- `worldOfCircuits(circuits, {features, D})`: the world the dock repairs, every circuit as its source, with its spec where `features` keeps one (a spec object or its Gherkin).
- `dockViewOf(world, key, o)` and `dockHtmlOf(view, h)`: one capability's findings, each with its repair, its proof, the strip before and after, and words drafted where only a person can give them; then the panel.
- `estateViewOf(world, o)` and `estateHtmlOf(view, h)`: "Repair across the estate".
- `patternOf`, `stableOf`, `draftOf`, `varsOf`, `wordsOf`, `rid`: the pieces a page's own steps use (the repairs one approval covers, whether a pattern is stable, a drafted sentence with the examples it cites, a finding's values, the edit that writes a person's words, a finding's id on the screen).

What a page gives it:
- `o`: `recipes`, `stable` and `learned` from `sej/data/repairs.json`; `specs` (every kept spec by id); `drafts` and the words of the surface data's `agent.repair`; `noStep`; the person's `state` (`items`, `pilot`, `done`, `digest`, `at`, `auto`); `blocked(key)` where the page holds a capability back; `circuit` for structural fixes the page offers.
- `h`: `D`, `W` (the words), `paint` (the app's colour renderer, so JSON in the dock is in colour), `icon`, `btn`, `form`; for the estate also `rules`, `entries` and `chips`.

A page keeps only an adapter, and nothing else of the dock:
- **its world:** the circuits it draws and their kept specs, made by `worldOfCircuits` (or `sourceOfCircuit` over its own estate);
- **its handler:** the dock's commands (`repair: {open | start | approve | approveRule | auto | pilot | pause | inspect | visit | estate}`, and `fix`), each repair's edits applied through the page's own edit path (`applySejEdits`);
- **its words:** the surface data's `agent.repair`.

**Every page sfx-platform has gets the dock.** The button is **Agent** (the sparkle) and toggles the dock. The dock is a resizable panel (decision 7) on the right of the page, `edge: "left"`, 240 to 900 pixels, first 340.

| Page | Where Agent is | Where the dock is | Its plan |
|---|---|---|---|
| The console: a capability's page | The toolbar, with how many findings the capability has, on every view | Beside the circuit, panel `agent`, `--dock-w`. Its world is the 16 circuits the console draws (its two capabilities and the 14 its last run executed). | This plan |
| The console: the catalogue page | The toolbar | Beside the catalogue, opening on "Repair across the estate" over the catalogue's 55 capabilities whose circuits are kept | This plan |
| The parity shell's bar, both clients | Between Dark/light and the account, Ctrl J, on every page | A shell panel `agent` (`.pp-shell-dock:not(:empty)`, `--dock-w`), kept open as the person moves between places; on a phone it slides over the page. The shell's controls gain an "Agent" row of steps, and the parity check gains a row for the dock, which today's apps fail in all 8 columns. | This plan |
| API catalogue maintenance | The top bar | Panel `agent` (`.stage > .ag-dock`, `--dock-w`); "Repair across the estate" also on the Consumers view and the catalogue's commands | [Its plan](api-catalogue-maintenance-integration.md) |
| Its Lifecycle | The Lifecycle bar, on every view | Panel `agent` (`#lc > .ag-dock`, `--lc-dock`) | [Its plan](api-catalogue-maintenance-integration.md) |
| The coding agent | The top bar, on every screen | A fourth column beside the conversation (`.ca-agent`, `--dock-w`) | [Its plan](coding-agent-integration.md) |
| Run Analysis | The top bar, on every view | Panel `agent` (`.ag-dock`, `--dock-w`); the fork's fixture run is in the dock's world | [Its plan](run-analysis-integration.md) |
| The capability experience | The top bar of the objective and alignment pages | Panel `agent` (`.ag-dock`, `--dock-w`) on the right edge, hidden while closed | [Its plan](capability-experience-integration.md) |

In the console and the shell the dock is drawn from the open capability's SEJ and spec as the page holds them, and across the estate from the catalogue's read of the declarations, once per estate. Nothing is kept.

**Reason:** the owner's words above. The validation and inspection already exist, so the repairs are proved before they are offered. One module with an adapter per page keeps every page's dock the same: the page supplies only what is its own.

### 7. No frozen panels

Every panel and sidebar on every page is declared as data under `sej/contracts/panels.schema.json`, in the page's own look data. The shell's own panels (the rail, the list beside it, the agent dock) are declared once in `shell/data/panels.json`. Each entry gives the selector, the dragged edge, the CSS variable, and the least, greatest and first size.
- `resizable(root, panels, {key, words})` runs after every redraw. A panel can be dragged, moved with the arrow keys (a press focuses the handle), and collapsed and restored with a double click or Enter, and its size is kept in the browser.
- The shell's redraw leaves a splitter's handle where it is, never removing, reusing or moving it.
- A collapsed panel keeps its handle in reach.
- A panel that scrolls keeps its handle on the visible edge.
- Every element a selector matches gets a handle.

**Reason:** “Our designs should never suggest such a rigid interface.”

### 8. Security: classified data is kept from models, and secrets are a person's

- **Classes in the schemas.** A field's schema, in the SEJ source's `given`, the spec's input and the contracts, carries `x-classification`: `public`, `internal`, `pii` or `phi`. It may carry `x-redact`: `digest` (the default) or `mask`, with the classes masked in `x-redact-classes` (`email`, `phone`, `name`). The engine's contracts declare all three: `sej-source` on `given[].schema` and `feature-spec` on `input.fields[].schema`.
- **The finding.** `featureFindingsOf` raises `classified-to-model` when a model step (a step with a `role`, or whose spec provider is of kind `model`) reads a `pii` or `phi` input outside `sha256` or `redact`. Its level in `sej/data/sej.json` is `block`, so it stops Submit, Stage or Publish (decision 6).
- **The repair.** Its recipe in `sej/data/repairs.json` is kind `redact`, not auto: a person approves it. `repairOf` wraps each unredacted read of the field in the step's expression: as `{op: "sha256"}` when the field says `digest` (an identifier still joins and says nothing), as `{op: "redact", classes}` when it says `mask` (free text keeps its words, its personal details masked; classes default to email, phone and name).
- **The `redact` operator.** It is not a kernel operator yet. sfx-platform declares it once, in `sej/js/operators.js`, registered with `sej.js` `declare` and imported by `from-sej.js`: each class it names masked where it stands in the text, and a value that isn't text refused with `OPERAND_NOT_TEXT`. No page declares it. It sits with the engine because the dock on every page can write a mask repair. The kernels evaluating `redact` is the one need this decision leaves on the backend.
- **Secrets.** Nothing a model or agent can see (SEJ, specs, fixtures, prompts, runs, telemetry, the dock) holds a secret's value, only its reference. The host puts the value in place at the exchange that needs it. A person enters, rotates and revokes a value in the security vault; the agent may propose which reference a step uses, shown as SEJ, and never more. The vault is API catalogue maintenance's page ([its plan](api-catalogue-maintenance-integration.md)); the engine holds only references.
- **Fixtures** use synthetic values only.

**Reason:** the owner, 2026-12-11: “We need to establish the ability for the user to manage secrets in the security vault and show how that is done by the user and separated from model access.” And: “as well as how to handle PII and PHI in the feature spec, SEJ, and contracts.”

### 9. A capability's circuit is all its scenarios, and every operation is read by its kind

A capability's circuit is its whole scenario graph: the root and every scenario it lists, joined by the steps that run another scenario and by its transitions. A UI/UX contract aligns against that graph with no run, and a run lights the path it took through it.
- **Reading.** Read every scenario a capability lists. Read each operation by its kind, as the kernels declare it:
  - `invoke-port`: by its port's platform;
  - `invoke-scenario`: by the `targetScenarioId` the scenario read publishes. `console-documents.js` keeps that field today's builder drops (a change made in sfx-platform). The step is drawn as one operation of kind `invoke-scenario`, calling that scenario's circuit;
  - `for-each`: by its declared collection, element, body and bound, which is an SEJ step with `each`, `as`, its provider call and `limit`;
  - `project-state`.
- **No refusals.** Nothing a reader can't place is refused. It is a finding with its route (decision 10).
- **The graph.** `graphOf` (design `js/model.js`; its home in sfx-platform is `sej/js/`, beside `fill` and `live`) lays a capability out as its graph: every scenario a chip holding its own circuit, drawn from its SEJ by `circuitDocOfSej(source, {estate: true})` (one operation per declared operation, as the estate keeps it), an arrow for each `runs` step and each transition, and the open scenario lit. The `graph` edit verb opens it.
- **The data.** The graph's view data is under `contracts/graph.draft.schema.json` (sfx-platform: `sej/contracts/graph.schema.json`): ids, kinds, ports, targets and digests, and one SEJ source per scenario with its fixtures. Never a declaration copied whole.
- **The worked example.** The design's `data/graphs/request-capability-from-objective-v3.json` is OV3 with nine scenarios: the six its current version lists, plus the three its steps run (each the root scenario of a capability of its own, recorded as `declaredBy`). Its 16-step UI/UX contract lines up against the graph with no run. Its ten fixtures run through the scenarios nested and each holds at its declared outcome.
- **The scene.** The design's scene `scenarios` (`prototype.html?scene=scenarios`) plays cases 1 to 3: the whole graph, a step that runs a scenario followed into it, and a for-each drawn whole from its declared authority.

**Reason:** a sweep that read each capability as its first scenario found 17 alignment problems in OV3 and 493 steps it could not place. The owner: “the design needs to clear close out any ambiguity”.

### 10. Declaration findings: one route each, and where a repair lands

The repair agent repairs what the estate and the catalogue really hold, not only where a spec and its SEJ disagree. Each declaration finding is a class in `sej/data/repairs.json` `classes`. Each class has one route (`routes`: `read` or `author`) and one landing (`landings`: the capability's `designation`, a catalogue `generation`, or the `reader`).

| Class | What it is | Route | Lands |
|---|---|---|---|
| `scenario-call-unread` | A step runs another scenario of its own capability, and the reader dropped its target | Read: keep `targetScenarioId` | The reader, in sfx-platform. Settled with no approval |
| `graph-partial` | A capability read as one scenario of several | Read: every scenario it lists | The reader. Settled with no approval |
| `operation-unread` | A for-each or project-state the published read gives only by id and position | Author in the API catalogue: the read `read-capability-operations` (a route the host serves, its provider the estate's `read-capability-authority`, so viewing admits nothing) publishes operations whole; then read | A new catalogue generation, then the reader. The design's need `operations-whole-read` |
| `operation-unbound` | An invoke-port bound to no port | Author: `author-capability` binds it to the provider its feature spec names | The capability's designation |
| `boundary-unpublished` | A capability with no scenario event, input or outcome a reader can publish | Author: `author-capability` composes its boundary from its feature spec | The capability's designation |

- **Designations.** Every capability and every finding carries its designation, drawn as an icon with a popup.
  - The estate's `sidefx:capabilities` and `sidefx:platform-capabilities` are read through `/workspace/circuits`.
  - The API catalogue's generation is read through `/workspace/host-catalog/active`.
  - "Repair across the estate" sweeps both.
- **Where a repair lands.**
  - An estate capability's repair is composed by `author-capability` (an API catalogue capability) and stored by the estate in that capability's own designation.
  - An API catalogue capability's repair is a new catalogue generation, published by the catalogue's own publishing, never stored through the estate.
  - The approval says which.
- **The proof.** Every authored repair shows its SEJ before and after and its spec piece beside it, and holds on its fixtures through a kernel at their declared outcomes. It is approved by class, and a stable class can go on autopilot.
- **What the 112 are.** sfx-platform's sweep found 112 unreadable capabilities on staging; the estate's current model holds 113.
  - 106 are in `sidefx:platform-capabilities`. Each is a provider's platform implementation registered as a capability (provider role PLATFORM, e.g. `semver-satisfies-port.v1` for `npm-semver`), with no scenario event, input or outcome.
  - 7 are in `sidefx:capabilities`, each with an input contract or execution authority the estate never resolved.
  - Their route is author, because there is nothing for a reader to read.
- **The dock module** gains `sweepRepairOf(world, kernels)` (a class's worked repair, proved) and `sweepViewOf(sweep, o)` (the sweep's section at the top of "Repair across the estate": the designations, the operation kinds placed by kind, each class with its route and landing).
- **The data.** The sweep is `contracts/sweep.draft.schema.json` and `data/sweep.json`: counts per designation, findings by class with examples by id and digest, and one worked source per class. The design reads it with `scripts/sweep-read.mjs`. sfx-platform computes it from its own reads, at the sweep, and keeps nothing.
- **The scene.** The design's scene `sweep` (`prototype.html?scene=sweep`) plays cases 4 to 6:
  - the sweep of both designations;
  - an unreadable capability's boundary authored and proved;
  - the read classes settled;
  - the catalogue read declared and landing as generation 55;
  - an unbound operation bound;
  - approval by class, then autopilot;
  - where each repair lands.

**Reason:** a refusal or an unrouted finding goes back to the owner as a decision, and the owner wants none. Every case now has its route, its proof and its landing in the data, so nothing in a sweep is for the owner to decide.

### 11. Every circuit stands its runtime kernels over its providers

Every circuit any page draws stands, above each of its providers, the runtime kernel that runs that provider. This is the scenario circuit's topology, not a detail of a fixture panel: the operation in its lane, the port it calls (its slot), the provider bound there, then the kernel that runs the provider. It holds in every view and every scene: the blueprint wide and in rows, the capability node, the node language, the estate's chips, a page's mini and folded placements, the circuit a fixture lights and the circuit an authoring step draws. A circuit drawn without its kernels is drawn wrong.

- **Which kernel.** `kernelOfProvider(kernels, provider, run)` (`sej/js/kernels.js`) decides it. It is the rule a fixture run's `resolution` already follows (decision 5), so what is drawn and what runs never disagree.
  - A provider whose profile in `kernels.json` names a kernel stands under that kernel.
  - Any other provider stands under the run's kernel, which invokes it through the generic capability invocation.
  - The run's kernel is the one the page picks for the capability, the same `kernel` it gives `fixtureRunOf`. With none picked, it is the first of `kernels` (Node).
  - `kernelsOf(E, D)` adds a profile for every provider whose port declares an entry in a language, naming that language's kernel.
  - So every provider has a kernel, and every circuit draws at least one. The estate's capabilities have no profiles today, so their providers stand under Node, which is true: the estate's runs execute on `ScenarioKernel.NodePlatform`. A provider written in C#, Java or Python stands under its own kernel, beside them.
- **What is drawn.**
  - The kernels stand in a row of their own above the providers: one box for each kernel the circuit's providers run on, centred over the providers it runs.
  - A kernel's box shows its language's mark (`kernels.json` `art`: the Node, .NET, Java and Python marks the infographic layer retains), the words *Runtime kernel*, its word (Node), its runtime (Node 20.19.0) and how many providers it runs.
  - Each provider is wired up to its kernel (wire kind `kernel`) and shows its kernel's mark in its corner.
  - A placement that folds a circuit for a narrow screen keeps the chain: the selected provider's kernel stands above it, wired to it, and the step's wire to its port passes beside it.
- **The run.** On every call the dot goes from the provider into its kernel and back. The kernel lights busy while it resolves and runs, then done, and stays lit. `routeOf` and `lightsOf` take the same run kernel as the layout. A run lit from its evidence (Run Analysis) lights the kernel of each provider it reached.
- **A click.** A kernel opens its runtime, the profile schema its language reads, every provider it runs (those it resolves by profile, and those it invokes through the generic capability invocation) and what it resolved on the last run. A provider with no profile opens *Runs on*: the run's kernel, linked to it.
- **The console's views.** Each of the console's five views stands one kernel box for each kernel its providers run on, on the providers' far side from the lane, with a wire from every provider to it (its language mark, “Runtime kernel”, its word, its runtime and how many providers it runs):
  - the blueprint wide: a kernel row over each page's providers;
  - the circuit in rows: a kernel band at the head of each row;
  - the capability node and the node language: a kernel column beyond the providers, on the side away from the capability;
  - in the estate: every chip's blueprint carries its kernels, and an invocation's arrow leaves from the kernel that ran the call.

  Each view's trace goes `provider`, `kernel`, `provider` on every step, so the dot goes into the kernel and back, and the kernel lights as it passes and stays lit. Its popup names the providers it runs and how (by a profile, or by the generic capability invocation). Design: `designs/capability-maintenance/data/circuit/views.json` (`kernel` geometry, `trace`, tones and words), laid out by `scripts/circuit.mjs`, whose build holds that every provider in every view has exactly one wire to the kernel `kernelOfProvider` names.
- **What each page draws it on.** Every page hands its layout `kernels.json` and its run's kernel; nothing else differs from page to page. Each of the four plans names the circuits it draws.

**Proved** by the plan's coverage map ([Coverage](#coverage-every-scene-and-screen-traced-and-proved)): every capture of a screen on a surface that draws circuits records each provider the drawing has, the kernel it is wired to, how that kernel runs it and its wires to a kernel, and the verifier holds every one to this rule. The plan is not complete while a provider stands under no kernel, under another kernel than the rule gives it, or under more than one.

**Reason:** the owner's words above. The kernels were drawn only where a provider had a profile, so most circuits, the estate's own among them, showed none, and the plans said a kernel resolves a fixture run without saying the circuit stands it. A circuit is the architecture's picture: SEJ and the kernels are what run it, so every circuit shows both.

## Step 1: the governing documents, in sfx-platform

1. **`docs/sla/product-contract.md`:** under the shell, add that every page draws circuits, strips, reveals, fixture runs, findings and repairs with `live-circuit/circuit/sej/`, that every page has the repair agent's dock, and that no panel is frozen.
2. **`AGENTS.md`:** add a bullet. SEJ creates the circuit, and the canonical feature spec is where authoring begins. Every circuit, strip, reveal, fixture run, finding and repair is drawn by `live-circuit/circuit/sej/`, and nothing else draws them. Every fixture run resolves through a kernel. Every circuit, in every view, stands the runtime kernel that runs each provider above it, wired to it. No panel is frozen. A classified value never reaches a model unredacted, and nothing a model or agent sees holds a secret's value.
3. **`docs/maintenance/README.md`:** after the work, a dated section, *The shared SEJ engine*: what was built, the departures, the tests and the verification.

## Files, in sfx-platform

```
live-circuit/circuit/sej/
  contracts/  sej-source  sej-edit  sej  feature-spec  repairs  kernels  panels  sej-vectors   (.schema.json)
  data/       sej.json  repairs.json  kernels.json  sej-vectors.json
  js/         sej.js  from-sej.js  feature.js  sej-strip.js  repair.js  dock.js  operators.js  splitter.js  kernels.js
              declaration.js  model.js  draw.js   (the five functions dock.js uses)
  sej.css
  sej.test.mjs        new (Tests)
live-circuit/circuit/shell        Agent in the bar (Ctrl J) and the dock as panel agent; the redraw's handle rule; resizable after every redraw
live-circuit/circuit/ (the console)   its adapter: the world, the handler and the words for the capability and catalogue pages;
                                      its blueprint layout, drawing and lights stand the kernels over the providers in all five views (decision 11)
```

`web-assets.mjs` serves `sej/` and the app's own markdown renderer to every page.

## Coverage: every scene and screen, traced and proved

The owner, 2026-12-12: “There needs to be a clear mapping in the documentation that captures all design scenes and screens, and how they need to be integrated in sfx-platform with complete traceability and validation in a data-driven approach (JSON schema and contracts) so that when the sfx-platform agent is done with a specific integration plan, it can validate that all scenes and screens are covered (leveraging screenshots, logs, contracts, css, etc.).”

This plan's coverage map names every scene of the circuit maintenance design, played on Maintenance, with every chapter, beat and hook; the console's two pages and the shell on every place, each with the repair agent's dock; the captures each screen needs; the panels each surface declares; and the contracts and stylesheet taken from the design, each by id and digest. It is generated from the designs' data, so its counts are theirs. sfx-website's [`docs/integration/`](integration/README.md) holds its contracts, the tool that makes it and the verifier, and says what each piece of evidence is.

This plan is adopted first, so it lays down what every later plan's coverage uses, then proves its own:

1. **The folder, the contracts and the tools, once.**
   - `docs/coverage/`, with `coverage.schema.json` and `evidence.schema.json`: sfx-website's `docs/integration/contracts/coverage.draft.schema.json` and `evidence.draft.schema.json`, `.draft` dropped.
   - `tools/coverage/coverage.mjs`, the gate: it collects each tool's piece from `.coverage/<plan>/` into `docs/coverage/<plan>.evidence.json`, holds it to its contract, and verifies it against `docs/coverage/<plan>.json` with the logic of the design tool's `verify`, taken as sfx-platform's own.
   - `tools/coverage/capture.mjs`: every capture a map names, shot in its client, theme and size. It reaches the screen by replaying its scene through its beat with the page's own step, answered from the kept evidence, or at its address and as its reach says. It writes the screenshot, the console log and every run admitted, and, on the first capture that draws each declared panel, that panel's handle and variable.
   - `tools/coverage/coverage.test.mjs`: every map and ledger held to its contract, and every ledger to its map's digest.
   - `.coverage/`, gitignored: the screenshots and logs, each named in the ledger by its SHA-256.
2. **Adopt this plan's map** as `docs/coverage/sej-engine.json`.
3. **Write the evidence as each step lands,** with `SFX_COVERAGE=sej-engine`:
   - **Maintenance's scene replay** (the test that replays the circuit maintenance design's scenes against Maintenance's own step; the parity guide's step 13 names four of them) replays every scene the map lists and writes each beat: held, every hook found on the screen the state before it draws, the view data's digest;
   - `sej.test.mjs` writes each adopted contract held;
   - the capture tool shoots every capture, the shell's on each place and the console's two pages included;
   - the stylesheet check writes `circuit.css` carried, value for value, between `sej/sej.css` and Maintenance's own stylesheet.
4. **Run the gate** before you hand the plan back: `node tools/coverage/coverage.mjs sej-engine`. It exits 0 only when every item of the map is evidenced. Paste its last lines into the dated section of `docs/maintenance/README.md` (step 1).

<!-- coverage:begin: written by docs/integration/scripts/coverage.mjs from docs/integration/plans/sej-engine.json and the designs' data. Do not edit it by hand: run the tool. -->

**The map:** [`docs/integration/coverage/sej-engine.json`](integration/coverage/sej-engine.json), held to [its contract](integration/contracts/coverage.draft.schema.json). Map digest `sha256:f02c59c1a485f2ef8f7644178a969ced4d11ea79e78317f8fcc6babbee062867`. Every count here is the map's, read from the designs' data; where other prose in this plan gives a different number, the map is right.

| Design | Plays on | Replayed by | Scenes | Screens | Beats | With SEJ edits | The agent's | Hooks |
|---|---|---|---|---|---|---|---|---|
| `circuit-maintenance` | Maintenance, drawn with the shared engine (`/circuit/maintenance`) | Maintenance's scene replay: the test that replays the circuit maintenance design's scenes against Maintenance's own step (the parity guide's step 13), extended to every scene this map lists | 17 | 90 | 431 | 91 | 30 | 484 |
| `capability-maintenance` | The console: a capability's page (`/circuit/explorer`) | — | 0 | 2 | 0 | 0 | 0 | 0 |
| `sfx-platform-web-desktop-application-parity` | The shell's bar and the agent's dock, in both clients (`/circuit/explorer`) | — | 0 | 16 | 0 | 0 | 0 | 0 |
| **All** | | | 17 | 108 | 431 | 91 | 30 | 484 |

**Every scene, and the screens it ends its chapters on, in order.** A scene's screen is reached by replaying the scene through that chapter's last beat.

| Scene | Screens (chapters) | Beats | With SEJ edits | The agent's |
|---|---|---|---|---|
| `circuit-maintenance/agent`: A capability authored by the agent loop from a description | `ask` · `describe` · `blueprint` · `approve` · `circuit` · `sej` · `outcomes` · `experience` · `source` · `authored` · `run` | 44 | 15 | 26 |
| `circuit-maintenance/compose`: A capability and its experience composed, changed and cleaned up on its circuit | `start` · `input` · `steps` · `outcomes` · `words` · `experience` · `change` · `run` · `declare` | 54 | 17 | 0 |
| `circuit-maintenance/kernels`: One circuit, four providers, each resolved by its own language kernel | `start` · `input` · `steps` · `outcomes` · `profiles` · `run` · `reveal` | 28 | 11 | 0 |
| `circuit-maintenance/mcp`: The MCP catalogue, and how a model chooses from it | `catalogue` · `server` · `verify` · `choose` · `call` · `submit` | 21 | 0 | 0 |
| `circuit-maintenance/ontology`: The ontology review, repaired on the circuits | `review` · `repair` · `versions` · `around` · `submit` | 23 | 0 | 0 |
| `circuit-maintenance/provider-cloud`: A Google Cloud provider created from its API, and kept up at the cutover | `create` · `maintain` | 23 | 4 | 0 |
| `circuit-maintenance/provider-library`: A Python library created from its package, and kept up when its lock moves and its runs end unnamed | `create` · `maintain` | 24 | 4 | 0 |
| `circuit-maintenance/provider-model`: A model provider created from its endpoint, and kept up when its key is revoked and its model retired | `create` · `maintain` | 28 | 1 | 0 |
| `circuit-maintenance/provider-scraper`: A web scraper created from its package, and kept up when a release lands and pages slow down | `create` · `maintain` | 24 | 4 | 0 |
| `circuit-maintenance/provider-service`: A Spring Boot service created from its image, and kept up when a new release changes its API | `create` · `maintain` | 23 | 4 | 0 |
| `circuit-maintenance/repair-estate`: The whole estate, repaired by rule | `plan` · `auto` · `learn` · `held` | 11 | 0 | 1 |
| `circuit-maintenance/repair`: One capability, repaired by the agent as you watch | `ask` · `select` · `words` · `circuit` · `submit` | 12 | 6 | 3 |
| `circuit-maintenance/scenarios`: A capability is its whole scenario graph: steps that run a scenario, and a for-each drawn whole | `whole` · `runs` · `each` · `complete` | 18 | 0 | 0 |
| `circuit-maintenance/sej`: A capability authored from nothing, its logic written in SEJ | `start` · `input` · `steps` · `outcomes` · `words` · `run` · `fixtures` · `declare` · `mend` · `fractal` | 37 | 15 | 0 |
| `circuit-maintenance/source`: A capability's whole source authored: scenarios, transitions, a for-each and what the kernels admit | `open` · `topology` · `expressions` · `parts` · `submit` | 20 | 10 | 0 |
| `circuit-maintenance/sweep`: Every declaration finding, in both designations, with one route each | `both` · `unreadable` · `read` · `catalogue` · `unbound` · `pattern` · `lands` · `close` | 20 | 0 | 0 |
| `circuit-maintenance/troubleshoot`: A failed run, repaired from its circuits | `find` · `diagnose` · `repair` · `clean` · `run` · `submit` | 21 | 0 | 0 |

**The experience contract, upstream of every beat** ([the rule](scenario-driven-architecture.md)). `circuit-maintenance` holds no experience contract: 431 beats name no scenario, and the map counts it as owing one. A design that owes one is brought under the rule in the piece of work that next changes its scenes, and is never the pattern for a new one.

**Screens without a scene.** Each is reached at its address, then as it says.

| Screens | On | Address | Reached by | How many |
|---|---|---|---|---|
| `sfx-platform-web-desktop-application-parity/shell`: {place.label} in the shell, the agent's dock {dock} (place: `explorer`, `maintenance`, `api-catalogue`, `projects`, `providers`, `build`, `services`, `workspace`; dock: `closed`, `open`) | The shell's bar and the agent's dock, in both clients | `{place.address}` | Opened at the place's address, the dock {dock}: Agent in the bar (Ctrl J) opens it and closes it. | 16 |
| `capability-maintenance/capability-dock`: A capability's page in the console, the dock open on its findings | The console: a capability's page | `/circuit/explorer` | Open a capability the console's last run executed and press Agent in its toolbar: its findings, each with its proved repair. | 1 |
| `capability-maintenance/catalogue-estate`: The console's catalogue page, the dock on Repair across the estate | The console: the catalogue page | `/circuit/explorer` | Open the console's catalogue and press Agent: Repair across the estate, each rule's counts and a card per pattern that proves. | 1 |

**The surfaces, and the panels each declares.** Every panel is drawn with its handle and sized by its variable alone.

| Surface | Address | Drawn by | Look | Panels (variable) | Screens |
|---|---|---|---|---|---|
| Maintenance, drawn with the shared engine | `/circuit/maintenance` | — | `live-circuit/circuit/sej/sej.css` | `lens` (`--below-h`) · `agent` (`--dock-w`) · `strip` (`--strip-h`) · `experience` (`--xp-h`) · `source` (`--source-h`) | 90 |
| The console: a capability's page | `/circuit/explorer` | — | — | — | 1 |
| The console: the catalogue page | `/circuit/explorer` | — | — | — | 1 |
| The shell's bar and the agent's dock, in both clients | `/circuit/explorer` | `live-circuit/circuit/shell` | — | `rail` (`--pp-rail-w`) · `sections` (`--pp-sections-w`) · `agent` (`--dock-w`) | 16 |

**The captures.** every screen: the web app and the desktop app, Dark and Light, 1600 × 1000. each scene's last screen: the web app, Dark and Light, 390 × 844. the screens `sfx-platform-web-desktop-application-parity/shell/*/open`: the web app, Dark and Light, 390 × 844. 482 captures in all.

**The runtime kernels in every circuit** ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). On *Maintenance, drawn with the shared engine* and *The console: a capability's page*, every provider a circuit draws stands under the runtime kernel that runs it, wired to it once. The kernels are Node (Node 20.19.0), .NET (.NET 10.0.6), Java (Java 21.0.12), Python (Python 3.12.10), from `circuit-maintenance/data/kernels.json` at `sha256:df6db8e4a400989bc9e96c5a9d0f1deab929acabbd92fa7d47ca6ee31173a7d7`. 4 providers have a profile that names their kernel (`triage-ticket` on Node, `invoice-late-fee` on .NET, `stock-reorder` on Java, `earnings-quality` on Python), and a provider whose port declares its entries' language is profiled by it. Every other provider stands under the run's own kernel through the generic capability invocation: Node when the run names none. Every capture of a screen on these surfaces (398 of them) records each provider it draws, the kernel it stands under, how, and its wires to a kernel. The verifier holds each provider to this rule, and each surface to at least one capture that draws one.

**Taken from the designs.** Contracts: `circuit-maintenance`: `sej-source`, `sej-edit`, `sej`, `feature-spec`, `experience-contract`, `repairs`, `kernels`, `panels`, `graph`, `sweep`, `sej-vectors`, `fit`, `glyphs`, `glyph-forms`, `explorer`, `workspace`, `windows`. Stylesheets: `circuit-maintenance`: `styles/circuit.css`. Each is in the map with the digest it was taken at.

<!-- coverage:end -->

## Tests

All of these are driven by the contracts and the data; none types an expected word, count or id.

1. **`sej.test.mjs`:**
   - every data file holds its contract;
   - `sej.js` answers every vector of `sej-vectors.json` as the kernels do;
   - `circuitDocOfSej` of every kept source holds the circuit contract;
   - `applySejEdits` of every scene's edits applies, and the spec it carries equals `featureOfSource`;
   - every kept spec round-trips through `gherkinOf` and `featureOfGherkin`, and `formatGherkin` is idempotent;
   - every fixture of every kept source reaches its `expect.outcome` through a kernel, and none is caught;
   - every call of every fixture run has a `resolution`: by its profile's kernel, entry and digest where `kernels.json` profiles the provider, else through the run's kernel's generic capability invocation;
   - every provider of every kept circuit, laid out in each of the console's views, is wired to exactly the kernel `kernelOfProvider` names for it (the one its `resolution` names in a fixture run), and each kernel is drawn with its language's mark;
   - every carrier step of every kept source is sent the carrier at its `request`, and the next call is sent what its mocked answer made the carrier;
   - for every input with `required: false`, what its capability takes (`toolOfFeature`'s `inputSchema`, a provider's request contract in a fixture run) doesn't require it, and its Gherkin type cell round-trips;
   - every repair a recipe makes is `repairOf`'s, and every auto-approvable one holds under `proveRepair`;
   - `dockViewOf` and `estateViewOf` over every kept world: each repair drawn is `repairOf`'s, each proof `proveRepair`'s, each rule's counts `repairPlanOf`'s, every draft cites the examples it came from, and a rule whose findings are all repaired keeps its `rp-done` row;
   - for every kept source with a `pii` or `phi` input read by a model step outside `sha256` or `redact`, `classified-to-model` is raised at its level, and its `redact` repair clears it under `proveRepair`;
   - no kept source, spec, fixture or dock state holds a secret's value, only its reference;
   - every page's declared panels, the dock included, are drawn by that page;
   - words stay inside what holds them, by contract: every box a stylesheet drawn in the shell gives a fixed size is declared in `fit.json` (circuit maintenance's `data/fit.json`, contract `fit`, taken with the sheet) with how it holds its words (none, line, clip, grow or frame), and every rule any page's stylesheet writes for it holds to that, read from the sheets with no browser by `fit.js` (circuit maintenance's `js/fit.js`, taken as sfx-platform's own). A frame declares whether it is a panel (its size read from a panel's variable the page's look declares, so the splitter resizes it) or a block; a region with a share written as a number is a frozen panel and fails. The scene player is a panel like any other (circuit maintenance's `panels.player`). A page that adds a fixed-size box adds its declaration with it.
   - a repository's explorer, by contract: a page that stands one (the foundry's, [its plan](foundry-integration.md)) draws it with `explorer.js` (circuit maintenance's `js/explorer.js`, taken as sfx-platform's own, as `fit.js` is) from its document under contract `explorer` (circuit maintenance's `contracts/explorer.draft.schema.json`). The document is the explorer's UX and UI: where its rows come from, how they order (folders first, by a collation), compact and filter, a row's parts and states, the marks a file wears and the data each is derived from, what lights the tree, the open file on each view, what a press and each key does, the tools, the panel, and the record a press shows. Every reach into the page's data is a selector the contract defines (`$defs/selector`), so the engine names no repository, file, view, mark or glyph. The page draws the row models `viewOf` gives, applies what `pressOf` gives, moves by `keyOf` and shows what `recordOf` gives, and decides nothing itself. Its test runs `explorerFindings` over the page's data and, from the document, holds what is drawn: every light's files drawn lit, each row's parts in the document's order, and every key doing something on a row drawn.
   - an engineering workspace, by contract: a page that stands one (the foundry's Work view, [its plan](foundry-integration.md)) plays it with `workspace.js` (circuit maintenance's `js/workspace.js`, taken as sfx-platform's own, as `explorer.js` is) from its document under contract `workspace` (circuit maintenance's `contracts/workspace.draft.schema.json`), over a project held to the same contract's `project`. The document is the workspace's UX and UI: its state member, a file's field, its press targets, the two working copies and what makes the working tree, the status line, the editor's four views and what each needs, the panel's tabs, the task kinds and what supplies what runs, the run targets, the keys and where a record is read. The project is every fact it works on, recorded: the repository at its commit with each file kept by digest, its areas, the working tree's commands, the dependency lock, the toolchain, the tasks, the environment files and every run with its output, diagnostics, exit and what it emitted. The engine names no repository, file, task, tool or glyph. The page draws what `statusOf`, `modesOf`, `terminalOf`, `outputOf`, `problemsOf` and `testsOf` give, applies what `pressOf` gives, presses by `keyOf` and shows what `recordOf` gives, and decides nothing itself. The explorer contract gains what a working copy needs: a mark and the open file read over the page's state (`of: state`), and a file press that opens it in the page's editor (`open`). Its test runs `workspaceFindings` over the page's data and `explorerFindings` over the working copy's explorer, and, from the document, holds every key pressing something that changes the state, a failed build never standing as what runs, and every word the page draws the page's.
   - the windows of an IDE, by contract: a page that lets a person arrange its windows (Project code, [its plan](scenario-resolution-integration.md#arrange-the-windows-of-the-workspace)) lays them out with `windows.js` (circuit maintenance's `js/windows.js`, taken as sfx-platform's own, as `workspace.js` is) from its document under contract `windows` (circuit maintenance's `contracts/windows.draft.schema.json`), as Visual Studio Professional arranges its windows. The document is the workspace's UX and UI: every window with its word, its least size and the page's own press that shows and hides it where it has one; each mode's first arrangement; the Window menu's words; the keys; the frame a check lays it out at; and the flow contracts its request, arrangement, kept layout and result are held to. An arrangement (`$defs/arrangement`) is a tree of splits, each across or down with a share for each part, whose leaves are groups of tabs, with the windows floating over it, folded to an edge, hidden and maximized, and every press (`lay:…`) is a pure function of it. The engine names no window, mode, glyph or key. The page hands it the windows it draws, draws what `windowsHtml` gives, applies what `pressWindows`, `dragPresses` and `keyPress` give, and decides nothing about where a window stands. Its test holds each mode's arrangement to `$defs/arrangement` after every press of its scene and, with `underOf` at the document's frame, that no window stands under its least size.
   - the code names no glyph: each design keeps its glyphs as roles in its `glyphs.json` (contract `glyphs`, circuit maintenance's `contracts/glyphs.draft.schema.json`), the shared engine its own, and code imports them and names a role (`GL.close`), never a glyph of the sprite. Where a glyph goes is data too (`glyph-forms.json`, contract `glyph-forms`: the calls that draw one, by the argument that takes it, and the members that hold one, with a page's own helpers beside the shared ones); a glyph written there as a literal fails, as does a role no `glyphs.json` declares, a role's glyph the sprite lacks and a role no code names, read from the code with no browser by `glyph-guard.js` (circuit maintenance's `js/glyph-guard.js`, taken as sfx-platform's own).
2. **Each page's scene replays** (in the four plans) hold their own uses of the engine. The console's and the shell's dock is held by `sej.test.mjs`'s dock line over their worlds and by the parity check's dock row.

## Order of work

1. Step 1.
2. `sej/` contracts and data, then the functions, with `sej.test.mjs`.
3. Maintenance moves onto `sej/`, its own copies deleted.
4. The shell: Agent in the bar and the dock as panel `agent`, the redraw's handle rule, `resizable` after every redraw. Then the console's adapter on its capability and catalogue pages, and its kernels over the providers in every view (decision 11).
5. The four plans, in any order.
6. The owner's local proof, then one push on the owner's word.

**The first thing the owner sees:** after step 4, Maintenance in both clients. Open a circuit: every provider has its runtime kernel standing above it, wired to it, with its language's mark. Click an outcome: its spec shows beside its SEJ. Run a fixture: each call names the kernel that resolved it. Press Agent (Ctrl J): the capability's findings show with their proved repairs. Open the catalogue: "Repair across the estate" shows each rule's counts and its pattern cards. Drag the dock's edge: it resizes and keeps its size. Tell the owner as soon as it can be seen, and carry on.

## Done

- `sej.test.mjs` passes, and every test that passed before still passes.
- The coverage gate (`node tools/coverage/coverage.mjs sej-engine`) finds every item of this plan's map evidenced: every beat of every circuit maintenance scene held with its hooks found, every capture shot with its console clean and nothing admitted, every panel, contract and stylesheet.
- Every page uses `sej/` and keeps no copy of its own.
- Every page in decision 6's table has Agent and the dock, through its own adapter, and no frozen panel, in both clients and both themes.
- Every circuit on every page, in every view, stands the runtime kernel that runs each provider above it, wired to it and lit as the run passes.
- Every fixture run resolves through a kernel, carries the carrier as the estate does, and holds optional inputs as optional. Every fixture names its declared outcome and holds only by reaching it, and no fixture is caught.
- Every capability is drawn as its whole scenario graph, every operation is placed by its kind, and the sweep across both designations ends with every finding routed and nothing refused.
- `classified-to-model` blocks, its `redact` repair clears it, and no secret value reaches anything a model or agent reads.
- The owner has used it locally and given the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| The engine | About 2,100 lines of JavaScript (the dock 171 of them) and 8 contracts, loaded once by the shell | Nothing |
| A page's dock adapter | Its world, its handler and its words; no copy of the dock | Nothing |
| A strip, a reveal, a fixture run | Computed in the page from what it has read; no read, no run. A kernel's resolution is read from `kernels.json`, never run | The capability's size |
| The kernels over a circuit's providers | Computed in the layout from `kernels.json`, loaded once with the engine; no read, no run | The circuit's providers |
| The dock on one capability | Its findings, repairs and proofs computed when it opens; no read, no run | The capability's size |
| A repair plan across the estate | Computed in the page over the capabilities it has read; no run until the person approves | The capabilities read |
| Approved repairs | One `author-capability` admission per capability | The capabilities repaired |
