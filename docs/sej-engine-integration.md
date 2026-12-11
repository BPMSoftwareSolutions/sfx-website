# The shared SEJ engine in sfx-platform: the integration plan

**As of:** 2026-12-11. **For:** sfx-platform's coding agent. **The design:** the shared engine in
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
- **Security.** “there is one important (extremely important) element of the application and use cases that we missed: security. We need to establish the ability for the user to manage secrets in the security vault and show how that is done by the user and separated from model access.” And: “as well as how to handle PII and PHI in the feature spec, SEJ, and contracts.”
- **No frozen panels.** “the UI should never have frozen panels or frozen sidebars that the user can't resize.”

## What you are building

One engine, in one folder, that every page uses: `live-circuit/circuit/sej/`.

- **A capability is its SEJ source.** That covers its inputs, its steps (expressions, calls, conditional calls, calls for each item of a list, model roles, statements), its outcomes and its named transformations. It also holds the later scenarios it continues into, its providers' contracts, its fixtures and its canonical feature spec.
- **What a step does to it is an SEJ edit.** The circuit is drawn from the source, never the other way round.
- **One engine for every page.** Maintenance, the API catalogue, the coding agent, Run Analysis and the capability experience all draw circuits, strips, reveals, fixture runs, findings and repairs with this engine.
- **The repair agent and the splitter.** The agent is one dock module, on every page. Every panel on every page resizes with one splitter.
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
| `contracts/sej-vectors.draft.schema.json`, `data/sej-vectors.json` | `contracts/sej-vectors.schema.json`, `data/sej-vectors.json` | The vectors that hold the evaluator to the kernels' |
| `js/sej.js` | `js/sej.js` | SEJ evaluated as the kernels evaluate it |
| `js/from-sej.js` | `js/from-sej.js` | `circuitDocOfSej`, `scaffoldSej`, `bindAsProvider`, `applySejEdits` (keeps a source's spec in step after every edit), `fixtureRunOf`, `readsOf` |
| `js/feature.js` | `js/feature.js` | `gherkinOf`, `featureOfGherkin`, `formatGherkin`, `structureOfGherkin`, `scaffoldOfFeature`, `undecidedOf`, `featureOfSource`, `telemetryOf`, `documentOf`, `specOfPart`, `featureFindingsOf`, `toolOfFeature` |
| `js/sej-strip.js` | `js/sej-strip.js` | `stripOfWorld`, `stripOfSources`, `stripOfPairs`, `stripHtmlOf`, `workedOf`, `revealOfDoc`, `fixtureHtmlOf`, `linkedRevealHtmlOf` |
| `js/repair.js` | `js/repair.js` | `repairOf`, `proveRepair`, `repairPlanOf` |
| `js/dock.js` | `js/dock.js` | The repair agent's dock: `sourceOfCircuit`, `worldOfCircuits`, `dockViewOf`, `dockHtmlOf`, `estateViewOf`, `estateHtmlOf`, `patternOf`, `stableOf`, `draftOf`, `varsOf`, `wordsOf`, `rid` (decision 6) |
| `configurationOf`, `selectsOf` in `js/declaration.js`; `fill`, `live` in `js/model.js`; `esc` in `js/draw.js` | `js/declaration.js`, `js/model.js`, `js/draw.js` | The five functions `dock.js` uses. Their one home is `sej/js/`; anything else in sfx-platform that needs them imports them from there |
| `js/operators.js` (imported by `js/from-sej.js`) | `js/operators.js` | The `redact` operator, declared once with the engine and imported by `from-sej.js`, so every preview and fixture run has it (decision 8) |
| `js/splitter.js` | `js/splitter.js` | `resizable` |
| `js/morph.js` (its handle rule) | the shell's own redraw | A redraw never removes, reuses or moves a splitter's handle (decision 7) |
| the strip, fixture, reveal, spec and splitter rules, and the dock's block at the end (`.rp-*`, `.ag-dock`), in `styles/circuit.css` | `sej/sej.css` | Their look, scoped, in both themes |

If Maintenance already keeps an SEJ evaluator, the one in `sej/` replaces it: move it there and import it from every page.

The five functions `dock.js` uses live in `sej/js/`, beside it. If `live-circuit/circuit/` keeps its own copy of any of them today, that copy is deleted and its callers import from `sej/js/`. **Reason:** the engine must not depend on a page's drawing code, and a second copy would drift.

A page whose design declares SEJ operators of its own (the coding agent's `js/operators.js`) registers them with `sej.js` `declare` from its own folder (`agent/js/operators.js`). They run in previews and fixture runs as the kernels' own do, and each one stays a need on the kernels until they evaluate it.

**Reason:** one engine, from contracts, is what keeps every page agreeing on what a capability's SEJ, spec and circuit are. A second copy drifts.

### 2. The SEJ source and the edit

The source holds everything a capability's circuit is made of:
- **its inputs** (`given`);
- **its steps:** each an `expression`, a call naming its `provider`, a conditional call (`when`), a call for each item of a list (`each`, `as`, `limit`), a model step's `role` (its model's `selection`, `instructions` and answer schema), or a `statement` held as written;
- **its outcomes**, each with the expression that selects it;
- **its named transformations** (`named`);
- **the later scenarios it continues into** (`continues`, each later scenario a source of its own, drawn as a circuit of its own);
- **its providers' contracts** (`providers`), and what it hands back (`answer`);
- **its fixtures** (`examples`, each with `expect`);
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
- Each request a step composes is held to its provider's contract. A request that breaks it stops the run there, and the provider is never called.
- Each mocked answer is held to the contract of what that provider answers.
- A provider that is a capability in `world` is held to what its SEJ takes (its `given`, each by its schema) and answers its `answer`. Any other provider's contracts are the source's own `providers`.
- A conditional call whose condition doesn't hold is shown as not called.
- A statement step is answered by the fixture in its place.
- **The run is resolved through a kernel, as a real run is.**
  - `kernels` is `sej/data/kernels.json`: its `kernels` and its `profiles`.
  - The run's kernel is `kernel`, the one the capability's profile selects. With none given, it is the first of `kernels`. The answer names it as `kernel`.
  - A provider with a profile is resolved by that profile's kernel, entry and code digest (`resolution`: `kernel`, `profile`, `entry`, `digest`), and only its answer is the fixture's.
  - Any other provider is invoked by the run's kernel through the generic capability invocation (`resolution`: `kernel`, `through: "generic-capability-invocation"`).
  - `fixtureHtmlOf` draws the kernel that resolved the run and each call's resolution.
- **The carrier.** A step may declare `carrier: {request, result?}` (the `sej-source` contract). The run's carrier starts as the fixture's input. A carrier step that writes no expression is sent the carrier at `request` (`.` is the whole carrier). Its answer then replaces the carrier, or is bound into it at `result`. A step called for each item of a list never changes the carrier. `sourceOfCircuit` reads the carrier from the estate's own binding: a step whose binding has no expression, `resultMode: "replace-carrier"` and a `requestPath` gets `carrier: {request: requestPath, result: resultPath}`.
- **Optional inputs.** A source's `given` field and a spec's input field may say `required: false`. Left out, the input is required.
  - The Gherkin's type cell reads `string (optional)`; `gherkinOf` writes it and `featureOfGherkin` reads it back as `required: false`.
  - What a capability takes requires only the rest: as a provider's request contract in a fixture run, and as its MCP tool's `inputSchema` (`toolOfFeature`).
  - API catalogue maintenance's `run-in-sandbox` is the case in the design: it takes either its module inputs or its repository inputs.
- The circuit lights along the run, its kernels included. A caught request lights its port red and leaves the provider dark.

**Reason:** the contracts and payloads are tested before anything runs for real, and the run's integrity is the kernel's. The carrier is read from the estate's binding so that a promoted composition's calls pass it as the estate does, and a fixture's mocked answer is what the next call is sent. The owner, 2026-12-11: “make sure that when something runs on its fixture that it gets resolved through a kernel. That's critical because it establishes execution integrity.”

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

## Step 1: the governing documents, in sfx-platform

1. **`docs/sla/product-contract.md`:** under the shell, add that every page draws circuits, strips, reveals, fixture runs, findings and repairs with `live-circuit/circuit/sej/`, that every page has the repair agent's dock, and that no panel is frozen.
2. **`AGENTS.md`:** add a bullet. SEJ creates the circuit, and the canonical feature spec is where authoring begins. Every circuit, strip, reveal, fixture run, finding and repair is drawn by `live-circuit/circuit/sej/`, and nothing else draws them. Every fixture run resolves through a kernel. No panel is frozen. A classified value never reaches a model unredacted, and nothing a model or agent sees holds a secret's value.
3. **`docs/maintenance/README.md`:** after the work, a dated section, *The shared SEJ engine*: what was built, the departures, the tests and the verification.

## Files, in sfx-platform

```
live-circuit/circuit/sej/
  contracts/  sej-source  sej-edit  sej  feature-spec  repairs  kernels  panels  sej-vectors   (.schema.json)
  data/       sej.json  repairs.json  kernels.json  sej-vectors.json
  js/         sej.js  from-sej.js  feature.js  sej-strip.js  repair.js  dock.js  operators.js  splitter.js
              declaration.js  model.js  draw.js   (the five functions dock.js uses)
  sej.css
  sej.test.mjs        new (Tests)
live-circuit/circuit/shell        Agent in the bar (Ctrl J) and the dock as panel agent; the redraw's handle rule; resizable after every redraw
live-circuit/circuit/ (the console)   its adapter: the world, the handler and the words for the capability and catalogue pages
```

`web-assets.mjs` serves `sej/` and the app's own markdown renderer to every page.

## Tests

All of these are driven by the contracts and the data; none types an expected word, count or id.

1. **`sej.test.mjs`:**
   - every data file holds its contract;
   - `sej.js` answers every vector of `sej-vectors.json` as the kernels do;
   - `circuitDocOfSej` of every kept source holds the circuit contract;
   - `applySejEdits` of every scene's edits applies, and the spec it carries equals `featureOfSource`;
   - every kept spec round-trips through `gherkinOf` and `featureOfGherkin`, and `formatGherkin` is idempotent;
   - every fixture of every kept source ends as its `expect` says;
   - every call of every fixture run has a `resolution`: by its profile's kernel, entry and digest where `kernels.json` profiles the provider, else through the run's kernel's generic capability invocation;
   - every carrier step of every kept source is sent the carrier at its `request`, and the next call is sent what its mocked answer made the carrier;
   - for every input with `required: false`, what its capability takes (`toolOfFeature`'s `inputSchema`, a provider's request contract in a fixture run) doesn't require it, and its Gherkin type cell round-trips;
   - every repair a recipe makes is `repairOf`'s, and every auto-approvable one holds under `proveRepair`;
   - `dockViewOf` and `estateViewOf` over every kept world: each repair drawn is `repairOf`'s, each proof `proveRepair`'s, each rule's counts `repairPlanOf`'s, every draft cites the examples it came from, and a rule whose findings are all repaired keeps its `rp-done` row;
   - for every kept source with a `pii` or `phi` input read by a model step outside `sha256` or `redact`, `classified-to-model` is raised at its level, and its `redact` repair clears it under `proveRepair`;
   - no kept source, spec, fixture or dock state holds a secret's value, only its reference;
   - every page's declared panels, the dock included, are drawn by that page.
2. **Each page's scene replays** (in the four plans) hold their own uses of the engine. The console's and the shell's dock is held by `sej.test.mjs`'s dock line over their worlds and by the parity check's dock row.

## Order of work

1. Step 1.
2. `sej/` contracts and data, then the functions, with `sej.test.mjs`.
3. Maintenance moves onto `sej/`, its own copies deleted.
4. The shell: Agent in the bar and the dock as panel `agent`, the redraw's handle rule, `resizable` after every redraw. Then the console's adapter on its capability and catalogue pages.
5. The four plans, in any order.
6. The owner's local proof, then one push on the owner's word.

**The first thing the owner sees:** after step 4, Maintenance in both clients. Open a circuit and click an outcome: its spec shows beside its SEJ. Run a fixture: each call names the kernel that resolved it. Press Agent (Ctrl J): the capability's findings show with their proved repairs. Open the catalogue: "Repair across the estate" shows each rule's counts and its pattern cards. Drag the dock's edge: it resizes and keeps its size. Tell the owner as soon as it can be seen, and carry on.

## Done

- `sej.test.mjs` passes, and every test that passed before still passes.
- Every page uses `sej/` and keeps no copy of its own.
- Every page in decision 6's table has Agent and the dock, through its own adapter, and no frozen panel, in both clients and both themes.
- Every fixture run resolves through a kernel, carries the carrier as the estate does, and holds optional inputs as optional.
- `classified-to-model` blocks, its `redact` repair clears it, and no secret value reaches anything a model or agent reads.
- The owner has used it locally and given the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| The engine | About 2,100 lines of JavaScript (the dock 171 of them) and 8 contracts, loaded once by the shell | Nothing |
| A page's dock adapter | Its world, its handler and its words; no copy of the dock | Nothing |
| A strip, a reveal, a fixture run | Computed in the page from what it has read; no read, no run. A kernel's resolution is read from `kernels.json`, never run | The capability's size |
| The dock on one capability | Its findings, repairs and proofs computed when it opens; no read, no run | The capability's size |
| A repair plan across the estate | Computed in the page over the capabilities it has read; no run until the person approves | The capabilities read |
| Approved repairs | One `author-capability` admission per capability | The capabilities repaired |
