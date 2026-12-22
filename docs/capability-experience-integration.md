# The capability experience in sfx-platform: the integration plan

**As of:** 2026-12-12 (first written 2026-12-04). **For:** sfx-platform's coding agent. **The design:** [`designs/capability-experience/`](../designs/capability-experience/README.md) in sfx-website. The latest commit touching it is `9ddfbb27` (2026-12-11), and the working tree holds more beyond it: the docks worked out in memory when the server starts, with `data/docks/` removed. This plan describes the design with those changes, as the commit that adds this plan carries them (`git log -1 --format=%H -- docs/capability-experience-integration.md`). **Read against:** sfx-platform at `6bf5e4e` (2026-12-04, “Fit now keeps everything in the window…”), with a clean working tree, plus [the shared SEJ engine plan](sej-engine-integration.md) adopted.

**Adopt the shared SEJ engine plan first.** It builds `live-circuit/circuit/sej/`: the findings, the repairs and their proofs, the repair agent's dock module and the one splitter. This plan uses them on the experience's two pages and builds none of them again. Where this plan says “the shared plan's decision N”, it means a decision of that plan, and that decision says what the function or module is.

Read this plan whole before you change anything. It makes every choice the work needs and gives each one its reason. Nothing in it is open, and nothing in it is for you to decide or to ask the owner about. Where a document in sfx-platform says otherwise, step 1 corrects that document as written here. Where this plan says nothing, the design is the answer: do what it does.

**sfx-website is not the change surface.** Every change this plan names is made in sfx-platform. Change nothing in sfx-website. Nothing in sfx-platform reads, imports, links or pins sfx-website, during the work or after it:

- no importer;
- no sync;
- no tool pointed at sfx-website;
- no path or URL to it in any file.

Read this plan and the design once, as the specification, and write what they say into sfx-platform's own source. Take the design's JSON and stylesheet as text, and its scripts' logic as it stands, changed only where decision 4 says. From then on those files are sfx-platform's, changed in place. The adoption commit's message names the sfx-website commit they were written from. No file does.

## What the owner asked for

The owner, 2026-12-04:

- “we need to write up the integration plan for the sfx-platform to implement this new design.”
- “The sfx-platform should be warned not to try to retrofit it's current UI to this design. It should not stuff this design into a rigid UI architecture.”
- “The integration needs to be clean and the experience needs to be consistent with the design.”
- “We know that the repo agent has a tendency to leave stuff out because there is an existing design.”
- “The repo agent in sfx-platform should not replace the existing progress that we've made in sfx-platform's live circuit observability surface. All of that functionality must remain and function like it does today.”
- “this capability experience needs to implemented cleanly through UI/UX contracts, and when the user wants to have this experience, that the user can cleanly switch to this experience.”
- “this experience must be data-driven and there must be absolutely know hardedcoded stuff about generating financial reports in code.”
- “The data-driven aspect of the integration must be created using JSON schemas and JSON contracts, and the tests needs to be data-driven as well so that these features can apply to any capability request within the estate.”
- “there are over 800+ capabilities in the estate and therefore we cannot hardcode specific details about generating financial reports. However, the experience must still be presented visually with absolutely no deviation from the design.”
- “The request-capability-from-objective-v3 (OV3) is the capability that leverages the AI models to drive the financial performance report generation and therefore must be bound to a UX/UI contract to make this possible.”
- “the agent repo must implement an export feature of the playback that ties out the UX/UI contract with the capability scenario circuit contract, and evidence runs, similar to how the "in the estate" playback has that export validation capability.”
- “There should be no ambiguity in the integration plan and documentation that will confuse an agent or make the agent prompt me for questions.”

The owner, 2026-12-11:

- “On any screen, the user should have access to an agent that can assist in the authoring and repair of a circuit.”
- After circuit maintenance's repair scenes: “the repair scenes look good, roll the dock out everywhere, and make sure the integration documents are updated.”
- “the approval process needs to be smart so that the user isn't inundated with a boatload of approvals.”
- “the UI should never have frozen panels or frozen sidebars that the user can't resize. Our designs should never suggest such a rigid interface.”
- “We need new integration specs for all these changes we've made so that sfx-platform can align.”

The owner, 2026-12-12:

- “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider. That was specified in the design but somehow it's getting lost in translation and not clear enough as a requirement in the integration.”

## What you are building

The capability experience shows a run the way the person who asked for it lives it:

- Each capability the run executes stands as a UI component, under its own **UI/UX contract**. That contract is a JSON document aligned with the capability's contract and its scenario circuit.
- Its steps light and act out what they do.
- A capability that a step hands the work to opens as its own card.
- The sources it consults fill as they return, its values appear as they become known, and every end reads in its tone.

It is a second way to watch a run, beside the live circuit console, on its own page in both clients. A switch takes the person there and back.

It is the design's two pages:

- **the run page:** a run as the person lives it;
- **the alignment page:** a capability's UI/UX contract beside its scenario circuit, then the vocabulary.

One generic engine draws them from data, for any run of any of the estate's 800+ capabilities. With them comes an export of the playback. The export ties the UI/UX contracts out against the scenario circuits and the run's evidence.

Both pages also carry the repair agent: an Agent button in the top row opens its dock on the capability the page shows, and the person walks a repair from the findings to a pattern approved across the estate (decision 12). Every panel on both pages resizes (decision 13).

The design's README says what the person sees and how each part is drawn. This plan says how that goes into sfx-platform.

## What the design gained since 2026-12-04

The plan of 2026-12-04, with its update of 2026-12-05 (the value box), covered everything up to `96e6007d`. Since then the design gained these, all on 2026-12-11. Each is built here.

| Addition | Where it is drawn | What it reads |
|---|---|---|
| **The Agent button** (block `agent-button`) | The top row of both pages, after the crumbs. A link that opens the dock, or closes it when it is open (`data-t="top:agent"`), with the `sparkle` glyph and the shared dock's words for opening it | The dock's state for the page's capability (its `toggle` and `on`) |
| **The repair dock** (block `repair-dock`) | An `aside` (`.ag-dock`) on the right edge of both pages, hidden while closed. Its head (title, what it asks, close), the step said in the walk's current state and who acts, each repair with its SEJ edits in colour, its proof and what holds it for a person, the approve-as-one action, what the agent wrote before and after, and the way across the estate | One capability's dock in one state of the walk, and its code by key |
| **Repair across the estate** (block `dock-estate`) | In the page body, after the read notes on the run page and after the page head on the alignment page, only in the walk's `estate` and `done` states. The counts by rule (`data-t="rp-rule:<rule>"`), each pattern a card with its tiles, proof totals, capabilities as chips and one sample before and after (`rp-card:<rule>`), approved as one, the queue held for a person with each reason, and what the agent learned | The same state's `across`, and the walk's words for a sample's before and after |
| **The repair walk** (`data/repair/walk.json`, contract `walk.draft.schema.json`) | The `agent` input on both pages, set by link: closed, open, written, approved, estate, done. Each state but closed says who acts (the agent or you) and what is said | The walk's rule (`outcome-by-status`), its states and their words |
| **The dock's states, worked out at start** (`scripts/dock.mjs`, contract `dock.draft.schema.json`) | Behind the three blocks above. The design's server works out every capability's dock in every state when it starts, with circuit maintenance's shared dock, and holds it in memory as the live document `live/docks.json` (`data/layer.json` `live`). Nothing is written to disk. While nothing is held (`absent`: `{ "caps": {} }`), the three blocks draw nothing | The world of the 15 circuits of run 321bffd5 and their kept feature specs, made into SEJ sources by the shared dock's `worldOfCircuits`; its recipes, learned examples and words |
| **No frozen panels** (block `panels`, from capability maintenance's blocks, and `panels.js` handing them to the shared splitter) | A hidden list on each page. Run page: the stage (`run`) and the dock (`agent`). Alignment page: the alignment stage (`alignment`), the vocabulary (`vocabulary`) and the dock (`agent`). Each stage frame takes its width from its variable, and the handle's grip stays in view on a stage taller than the window | Each page's `panels` (decision 13), and `kinds.json` `words.panelHandle` for a handle's name |
| **Every operation placed by its kind** (`kinds.json` `derive.operations` and `derive.findings`, `scripts/derive.mjs`) | Every beat of a derived contract. An invoke-port by its port's platform, an invoke-scenario as an `enter` beat with the scenario it runs folded under it, a for-each as a `repeat` beat with its bound, a project-state as a beat. An operation the read can't place whole carries its finding (`finding`), drawn as what it is | The capability's scenario graph and the vocabulary's rules (decision 5) |
| **A capability's circuit is all its scenarios** (`data/graphs`, contract `graph.draft.schema.json`, `scripts/read-graph.mjs`; `aligns.scenarios` in the experience contract) | The alignment page: every operation of every scenario the contract draws, each with its scenario. OV3's 16 steps align against its root, turn and finish scenarios, with no run, and none says `ran` | Every scenario the capability lists, by id and digest (decision 6) |
| **The sweep across both designations** (`walk.json` `sweep`, drawn in `dock-estate`) | *Repair across the estate*, in the `estate` and `done` states: each designation with its count, and each finding's class with its count, its route and where its repair lands (`data-t="rp-class:<class>"`) | The walk's sweep and the vocabulary's findings (decision 14) |
| **The handle's look** | `styles/experience.css`: the splitter's handle rules copied from circuit maintenance's stylesheet, the stage frames' widths, and the dock's and the estate's look (`.cx-agent`, `.ag-dock`, `.rp-*`), in Dark and Light | Nothing |

The design's own check holds all of it (`scripts/check.mjs`, measured 2026-12-11): 5 declared panels, each drawn on its page and sized by its variable; the dock drawn on all 96 pages of the walk (15 capabilities on the alignment page and OV3 on the run page, each in 6 states); 130 repairs, each `repairOf`'s, and 130 proofs, each `proveRepair`'s; 414 approved repairs that hold; 16 pattern cards and 160 rule rows, each the shared functions' counts; the walk's 5 lines and the sweep's line held to the speech rules; the sweep across 3 designations drawn on every `estate` and `done` page, every class with its route and none a refusal; every fixture a proof runs naming its declared outcome. `align`: every contract aligns, 0 problems, OV3 against its whole scenario graph.

## What stays exactly as it is

The live circuit console keeps every function it has today and behaves exactly as it does now, in both clients:

- the five looks (Scenario circuit blueprint, Circuit in rows, Capability node, SideFX node language, In the estate), each standing the runtime kernels over its providers as [shared decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers) adds them;
- the estate home;
- the trail, the lens and its levels, the Runs level and the catalogue;
- the run strip: Run this capability, the objective composer, the mode, Replay, Pause, Step, the slider, the speed and Return to live;
- the panel dock and the status line;
- Observe, Download evidence, Copy link and Say the summary;
- the estate playback export and `verify-estate-export.mjs`;
- the camera and Fit;
- the theme;
- every URL it understands.

Its files keep their content. There are three exceptions, all additions:

1. The experience switch is mounted in the console bar (`#cm-bar`).
2. `web-assets.mjs` (with its desktop counterpart) and `.github/workflows/frontend.yml` gain the experience's files.
3. The governing documents in step 1 gain the experience.

Every console test that passes today passes after the work, unchanged. A change to any console behaviour is a defect.

## What you must not do

1. **Do not retrofit the console to the design.** Restyle, re-lay out, rename and rewire nothing of the console to look like the experience. The console keeps its own palette, layout and words.
2. **Do not fit the experience into the console's layout.** It is not:
   - a sixth look;
   - a pane, a dock panel, a lens level or a mode of the run strip;
   - anything drawn inside the console's landmarks.

   It is its own page with its own layout (decision 1).
3. **Do not leave anything out because the console already has something like it.** These are not substitutes for any part of the experience:
   - the console's Runs level, objective run panel, evidence panel and estate look;
   - the estate playback export.

   Build everything in [Everything the design draws](#everything-the-design-draws).
4. **Write no capability-specific code.** No experience module contains:
   - a capability's id;
   - an operation's name;
   - a port platform's id;
   - an input field's name;
   - a pointer into an output;
   - a figure's name or a document's heading;
   - a word.

   The financial report's experience is entirely the data of its UI/UX contract: its stages, regions, panels, charts, pointers and kept-outcome reads. The guard test enforces this from the data ([Tests](#tests), 3).
5. **Put no words in code.** Every word the pages draw is in the experience's words (`data/words.json`), the vocabulary (`data/kinds.json` `words`), a UI/UX contract or a capability document.
6. **Invent no reads.**
   - No new API operation or endpoint.
   - Opening, switching, refreshing, exporting and walking the dock admit no run. The only admissions the page makes are the dock's two approvals, each on the person's own press, through `author-capability` (decision 12).
   - No polling and no reader job.
7. **Ship nothing synthetic.** The kept evidence and the example values the tests use stay in tests and `docs/`, and neither client serves them.
8. **Change nothing of the design's look:**
   - its palette, typography, spacing, radii and motion;
   - its glyph choices;
   - its chart forms and their layout;
   - its words.

   The design is the specification, value for value (decision 3).
9. **Write no test that restates a schema rule, or types an expected word, value, selector or count.** The contracts and the kept evidence drive the tests.
10. **Change nothing in sfx-website.**
11. **Build no second dock, repair engine or splitter.** The findings, repairs, proofs, plans across the estate and the splitter are the shared engine's (`live-circuit/circuit/sej/`). The experience keeps only its walk, its view of the dock in the design's blocks, and its panels' data (decisions 12 and 13).
12. **Keep no dock on disk.** The dock's states are worked out in the page's memory and never stored, served or kept as a file (decision 12).

## Decisions

Each decision is made. Its reason follows it.

### 1. Its own page, in both clients

The experience is `live-circuit/circuit/experience.html`, served at `/circuit/experience`.

- `web-assets.mjs` `CIRCUIT_FILES` gains the page, its modules, its stylesheet, and every file `experience/registry.json` registers to serve. Those files are served at `/circuit/experience/<file>`, the way the console's registry files are served at `/circuit/console/<file>`.
- `experience` joins `reservedCircuitSlugs`.
- `desktop/src/server.mjs` serves `/circuit/experience` as `experience.html`, the way it serves `/circuit/explorer` as `explorer.html`. `desktop/scripts/prepare.mjs` already copies exactly `CIRCUIT_FILES`.
- `.github/workflows/frontend.yml` gains `live-circuit/circuit/experience/**` in its path list. The page and its modules already match its `*.html`, `*.js` and `*.css` entries.

The page answers four addresses:

| Address | Page |
|---|---|
| `/circuit/experience?run=<runId>` | The run page: that run, retained or running, as the person lives it |
| `/circuit/experience?cap=<capability>&run=<runId>` | The alignment page: that capability's UI/UX contract beside its scenario circuit, with the capabilities that run executed in its strip and that run's notes, then the vocabulary |
| `/circuit/experience?cap=<capability>` | The alignment page with that capability alone in its strip |
| `/circuit/experience` | The empty state: the page head and a note that no run is open, with a link to the console's estate home, where runs are listed |

Mount the page's chrome before any read: its top row, page head, notes and stage frame. This is sfx-platform's rule: “Mount panes and controls before reading workspace data.” Reads fill what is mounted. The cards, tiles and panels that appear as a run proceeds are parts drawn inside the stage from data. They are not panes, and no read creates, moves or removes one.

The page uses the same session the console uses: the web gateway's sign-in, and the desktop's session.

**Reason:** the experience has its own layout and its own look (decision 3). Its own page keeps the console untouched and the experience whole. Neither is fitted into the other.

### 2. The experience switch

**The control.** One block type, `experience-switch`, kept in the experience's data. It draws two links, and the current one carries `aria-current="page"`:

| Link | Glyph | Why that glyph |
|---|---|---|
| **Live circuit** | `route` | the console's glyph for its scenario circuit blueprint |
| **Experience** | `target` | the objective component's glyph |

Its accessible name is **How to watch it**. Its words are in `data/words.json`.

**Where it stands.** It is drawn with `console-blocks.js` in two places:

- **In the console bar (`#cm-bar`), after the toolbar,** in the console's own control look, the classes its view choice uses.
- **On the experience page's top row, at the right, before Dark and Light,** in the design's pill look, the `.ws-themes` and `.ws-theme` rules.

**Where the Experience link goes, from the console:**

- When the console has a run open, `/circuit/experience?run=<that run>`.
- Otherwise, when a capability is selected, `/circuit/experience?cap=<that capability>`.
- Otherwise, `/circuit/experience`.

**Where the Live circuit link goes, from the experience:**

- On the run page, the console's own link for that run: the link its run list gives that run, made by its `linkFor`.
- On the alignment page, the console's link for that capability.
- On the empty state, `/circuit/explorer`.

**How it behaves.**

- These are plain links, so the keyboard, a new tab and the back button work.
- Switching admits nothing and stops nothing. A live run stays live, and whichever page is open follows it.
- The choice is not remembered, and nothing routes a person to either page on their behalf.

**Reason:** the owner asked that the person “can cleanly switch to this experience”. A link pair that carries the run or the capability is the cleanest switch: neither page depends on the other's state. sfx-platform's AGENTS.md forbids restoring “view switches”. That rule is about the retired Explorer presentation's switches inside one page (its tree, panes and Paged/Linear switch). This switch moves between two pages, at the owner's decision of 2026-12-04, and step 1 records that.

### 3. The look is the design's, on its own page

The experience page carries the design's computed look in Dark and in Light:

- its colour tokens;
- its typography (the design's `--font` stack);
- its spacing, radii, borders and shadows;
- its motion;
- its charts' palette, including the warm token for figures below zero (`--cx-warm`, #d9863c dark, #b35c1e light).

The platform's `console-theme.css` differs from the design's tokens. Every one of the 14 colour tokens compared in Dark differs. Some examples:

| Token | Console | Design |
|---|---|---|
| `--bg` | #080f1e | #08090a |
| `--accent-2` | #82aeff | #8b93f0 |
| `--green` | #52d9ab | #4ec9a0 |

So:

- `experience.css` declares the design's token values on the experience page's root, for Dark and for `[data-theme="light"]`. Take each value as the design's pages compute it in that theme, from its stylesheets.
- The page loads neither `console-theme.css` nor `console-design.css`.
- `experience.css` holds the design's `styles/experience.css` whole. It also holds every rule from the design's other stylesheets (`data/layer.json` `styles`: `site.css`, the `workbench*.css` files, `infographic.css`, `workspace.css`) whose selector matches an element the two pages draw, collected once. It holds nothing else.
- The page loads no other stylesheet.

Some parts of the design page belong to the design surface and are not drawn: the “Design · never ships” eyebrow and “The experience” link at its top.

**The theme control.** It is the design's Dark/Light pill, with the words Dark and Light. It reads and writes the console's `localStorage` key `sfx.console.theme`, and sets `data-theme` on the page root the way the console's `theme()` does, so the theme carries across the switch.

**Glyphs and artwork.**

- **Glyphs** come from the console's sprite (`console/data/glyphs.json`, 184 glyphs, the app's set the design draws with). The page mounts it once with `mountSprite()`.
- **Artwork** is by reference: the console registry's emblems, through `console-data.js` `marks`. A capability with no emblem draws its glyph, as the design does.

**Reason:** the owner asked for “absolutely no deviation from the design”. The design's palette is the one the owner approved, and the one the charts' colours were validated against. The console keeps its own look. That is also what the owner asked: the console is not retrofitted.

### 4. One engine, the design's, as sfx-platform's own modules

The engine is the design's scripts, taken as sfx-platform modules. They are environment-neutral ES modules (no DOM, no `fetch`, no `fs`), so the page, the Node tests and the export's verifier all run the same code:

| Design (sfx-website) | sfx-platform module | What it does |
|---|---|---|
| `scripts/model.mjs` | `experience-data.js` | Loads `experience/registry.json`. Holds every document to its contract at load with `contract-check.js`, as `console-data.js` does for the console. A departure stops the page and is said in full |
| `scripts/derive.mjs` | `experience-derive.js` | `derive(capability, kinds)`: a capability document becomes a derived UI/UX contract, plus the operations no derive rule names. Writes nothing |
| `scripts/align.mjs` | `experience-align.js` | `align(...)`: a UI/UX contract against its capability document, the run's timeline and the vocabulary. Returns problems, notes and each step's status |
| `scripts/read-timeline.mjs` | `experience-timeline.js` | `timelineOf(records, runRead)`: the timeline document. Built from `nested-execution.js` (`runExecutions`, `executionGraph`), the same records `console-documents.js` `executionsOf` reads, plus each operation's runs from the run's cell testimony, by the design's rules. A running run gives executions with `returned: null` and runs with `to: null`, as the timeline contract allows |
| `scripts/stage.mjs` | `experience-stage.js` | The run's stage, a capability's alignment stage, and the vocabulary's stage |
| `scripts/document.mjs` | `experience-document.js` | A markdown document as blocks, and a selection's part of it |
| `scripts/chart.mjs` | `experience-chart.js` | The twelve chart forms laid out from figures |
| `scripts/dock.mjs` | `experience-dock.js` | `docksOf(world, capability, walk)`: one capability's dock in each state of the walk, as the view data the dock's blocks draw, under `experience/contracts/dock.schema.json`. Worked out with the shared engine's dock module and repair functions (decision 12). The design's `example()` stays, for the tests only; neither client calls it |
| `scripts/live.mjs` | `experience-values.js` | `valuesOf(stage, sources)`: the value at every pointer the stage names. Reads the output, or the kept outcome a panel names, then sets documents and draws charts. The design's `example()` (made-up figures, every status, figures below zero) stays, for the tests only ([Tests](#tests), 3); neither client calls it |
| the workspace layer's server and `scripts/serve.mjs` | `experience.html`, `experience.js` | The page and its controller: mounts, reads (decision 7), lays out, draws with `console-blocks.js`, follows a live run (decision 8), switches, sets the theme, exports (decision 11), walks the dock (decision 12) and hands the panels to the splitter (decision 13) |
| `scripts/check.mjs`, `derive.mjs --check`, `stage.mjs --check`, `dock-check.mjs`, capability maintenance's `panels-check.mjs` | the tests | [Tests](#tests) |

Only the boundaries differ from the design's scripts:

- Documents come from the experience registry, not from folders.
- A capability's document is `console-documents.js` `capabilityDocument`, the console's adapter over the published scenario and details reads, under `console/contracts/capability.schema.json`. It reads every scenario the capability lists, and keeps each invoke-scenario's `targetScenarioId` (decision 14). That change is made in sfx-platform, in `console-documents.js`, and `capability.schema.json` gains the operation's kind and target. The design's `graph.draft.schema.json` specifies what it keeps of each scenario.
- A run's records come from the workspace reads.
- Nothing is written to disk.

The rules, the numbers (all of them from `kinds.json`), the order of everything laid out and the words are the design's.

One addition, required by live runs: an operation run whose `to` is `null`, and an execution whose `returned` is `null`, are laid out as running to the stage's end. The stage's `dur` is the time elapsed so far. Such a part stands in its doing state, with no end.

**Reason:** the design's engine already lays out any capability's contract. Taking it whole is how the experience holds to the design with no deviation. A second implementation written beside it would drift from it, which is what the [live circuit review](live-circuit-implementation-review.md#where-it-departs) found the console's code beside its engine had done.

### 5. Which UI/UX contract draws a capability

**The rule for each capability a run executes:**

- **Authored:** when `experience/registry.json` registers an authored contract for the capability, that contract draws it.
- **Derived:** otherwise, `experience-derive.js` derives one from the capability's document. A derived contract is held for the page by capability digest, and never stored or written.

**The cases the design shows, drawn the design's way:**

- **No step for an operation the run executed.** When an authored contract has no step for such an operation, the operation stands as derive draws it. The alignment page notes it (the vocabulary's `st-missing`, “no step”).
- **An outcome no end names.** It is drawn as the `unmatched` end.
- **A capability's circuit is all its scenarios.** Derive and alignment read every scenario the capability lists (its scenario graph), never only its first. Derive places every operation of every scenario.
- **Every operation is placed by its kind. Derive never refuses.** Each estate operation kind has its rule in `kinds.json` `derive.operations`, as data:
  - **invoke-port:** its beat is the call it made in a kept run, else its port's platform (`derive.platforms`), else its declared kind (`derive.kinds`), else the kind's own beat (`exchange`, a call through a port).
  - **invoke-scenario:** an `enter` beat that enters the scenario it runs (its target, the scenario read's `targetScenarioId`). Every beat of that scenario folds under it, and under what that one folds into. The step says `enters`.
  - **for-each:** a `repeat` beat, its body's beat repeated over the items, its bound shown (`repeats.bound`).
  - **project-state:** a `transform` beat of its own.
- **An operation the read can't place whole** is still drawn as what it is, and carries a dock finding (`finding`), one of `kinds.json` `derive.findings`, which names its route and where its repair lands (decision 14):
  - an invoke-port bound to no port: `operation-unbound`;
  - an invoke-scenario whose target the read does not publish: `scenario-call-unread`;
  - a for-each whose body the read does not publish: `operation-unread`.

  It is never a refusal and never a decision for the owner. A new estate operation kind is a new entry in `derive.operations`, never code.

**At adoption** the registry holds two authored contracts: the design's `request-capability-from-objective-v3.json` and `generate-executive-financial-report.json`. Authoring another is a new data file under the experience contract, held by the alignment test. It is never code.

**Reason:** this is the design's rule: “nothing the estate runs is invisible before anyone writes a contract, and authoring only gives it the person's words.” It reaches all 800+ capabilities without a line of code per capability. A refusal would leave a capability undrawn and count as progress in a test; the owner, 2026-12-11: “We should never get a refusal in testing mocks.” So derive places everything, and what the read lacks is a finding with its route.

### 6. OV3 is bound to its UI/UX contract

**The contract.** OV3 (`request-capability-from-objective-v3`) heads every objective run. Its UI/UX contract is authored: the design's file, taken verbatim. That gives:

- component kind `objective`;
- its sixteen steps, with the person's words, across the three scenarios a run of it lives: the root (`prepare-catalogue`), the turn (`compose` to `route`, ten) and the finish (`remember-prepare` to `return`, five);
- its ends for `CONTINUE`, `STOP` and `unmatched`.

**The binding.** The contract's `aligns` names, by identity and digest, everything that binds it to OV3:

- OV3's authority id, version and digest;
- its scenario's digest;
- the scenarios it draws (`aligns.scenarios`), each by id and digest;
- its input and output contracts.

In the design that is version 125006 (authority digest `sha256:7fefdafc…`, scenario `sha256:8d938466…`; turn `sha256:948145a1…`, finish `sha256:fbd09f44…`). The alignment test holds it against OV3's capability document, as `capabilityDocument` builds it from the published reads of every scenario OV3 lists.

**It aligns against its whole scenario graph, with no run.** OV3's current version lists six scenarios: the root, `-turn`, `-finish`, `-routed` (5 operations), `-model-summary` (4, two of them invoke-scenario) and `-deterministic-summary` (1 invoke-scenario). The alignment reads all six. Every step names an operation of a scenario the contract draws, and every operation of those scenarios has a step: 16 of 16, 0 problems (the design's `align.mjs`, 2026-12-11). The other three scenarios are notes on the alignment page: when a run enters one, its beats are drawn by the derive rules. The 17 alignment problems sfx-platform's sweep found came from reading OV3 as its first scenario only; reading every scenario it lists closes all 17, and none is a decision.

**`ran` keeps its one meaning:** an operation a kept run executed that no scenario of the current declaration has. No step of OV3's contract says `ran`: the six it used to mark are declared in its root and finish scenarios.

**How it reaches any capability.** OV3's `act` step hands the work to the capability OV3 chose, and presents it as a card:

- `child.output` `/invocationResult/result` is where OV3's output carries the chosen capability's output.
- `child.input` `/turns/0/input` is where it carries the input OV3 handed that capability.

The card is drawn from the chosen capability's own contract, authored or derived. Its head shows that capability's own `given` fields, read at `child.input`. So OV3's contract names nothing of any one capability, and any of the 800+ capabilities OV3 chooses stands as its card. The executive financial report is one of them. Its card shows its ticker because its own contract declares `given: ticker`, not because OV3's does.

**If OV3's declaration has moved past 125006 when you adopt:**

1. Set `aligns` to the current version's values, from OV3's capability document, `aligns.scenarios` included.
2. Give every operation the current circuit adds a step as derive draws it: its beat by the derive rules, its words the operation's name, spoken. Never write words of your own for it.
3. Keep the design's steps, with their words, for the operations that remain.
4. Mark `ran: true` only on a step whose operation no scenario of the current declaration has and a kept run executed ([Tests](#tests), 2).

**Reason:** the owner: OV3 “must be bound to a UX/UI contract to make this possible.” The binding is by identity and digest, and the alignment test proves it. Generality comes from the card being drawn from the chosen capability's own contract.

### 7. What the page reads, and nothing else

| What | Read | When |
|---|---|---|
| The run's state | `/workspace/runs/<runId>` | On opening |
| A retained run's records | The read the console uses to replay a run opened by its ID | Once |
| A running run's records | `/workspace/runs/<runId>/events/stream?after=<cursor>`, as `observe-panel.js` follows a run | While it runs |
| The run's output | `/workspace/runs/<runId>/output` | Once, when the run has returned and its output is available |
| Each capability's document | `capabilityDocument` over the console's own scenario and details reads, through the same cache: the scenario read of every scenario the capability lists, each keeping its operations' kind, port and `targetScenarioId` | Once per capability the run executed, as each first appears |
| A kept outcome (a region panel's `kept`) | The inline `outcomeShape.payload` of the cell testimony it names, in the records already read | No further read |
| Each capability's canonical feature spec | The estate's FEATURE definition of the capability, the read every page uses for a kept spec (the shared plan's decision 3), through the same cache | Once per capability in the dock's world, when the dock first opens |
| The catalogue's count of entries (the estate counts' `{entries}`) | The console's own catalogue read, through its cache | Once, when the dock first reaches its estate state |

There is no other read. The dock's two approvals admit `author-capability` (decision 12); they are the person's acts, not reads. A read that fails is drawn as unread, with its reason (decision 10).

**Reason:** these are the reads the console already makes. sfx-platform's only data dependency is the API host, and “opening, refreshing or selecting a view must not admit capability runs, launch reader jobs or poll for those jobs.”

### 8. Retained runs and running runs

**A retained run.** The page lays it out once. It plays from its start on its own clock, holds for the vocabulary's `stage.hold` and plays again, as the design does.

**A running run.**

- Each event that changes the timeline rebuilds the timeline and lays the stage out again.
- A new layout starts only when the previous one has finished and an event has arrived since.
- After each layout, the page sets the stage SVG's time to the run's elapsed time (`setCurrentTime`), so every part stands as the run stands now.
- A part whose end is not yet known holds its doing state (decision 4).
- The clock does not repeat while the run runs.

**When it returns.** The page lays it out a last time and holds the ended state. It does not replay from the start on that page. Opening the run again later plays it as a retained run.

**Reason:** a running run is the same pipeline as a retained one (records, then timeline, then stage), so the experience and its tests need one code path, not two. Holding the ended state keeps what the person just watched in front of them.

### 9. Values as they become known

- A value read from the run's output fills when the output is read, once the run has returned.
- A value read from a kept outcome fills when the record that keeps it arrives.
- Until its value is read, a panel keeps the waiting look it has while its step is doing.

**Reason:** the estate retains each invoked capability's output in the run's output, not in each execution. Only some cells keep a payload inline in the run's events (122 of 1,518 in run 321bffd5). The page fills each value from the first source that holds it. The waiting look is truthful: the value exists and is on its way. “Not read” is reserved for a read that failed.

### 10. Unknown stays unknown

What a read does not carry is drawn as not read, never guessed and never dropped:

- a value with no session;
- an output that failed to read;
- a member a capability document lists in `unread`.

The design's states are used: the `warn` note with the reason, `notRead` (“Not read”) and `noValue` (“Not in the output”). The reasons are words in `data/words.json`; the design's `live.mjs` wrote them in code. They are “The run's output could not be read: {why}” and “The run's output answered {kind}.”

**Reason:** this is sfx-platform's rule: “Fail explicitly when an operation is unavailable.” It is also the model's: a missing fact is a page state drawn truthfully.

### 11. The experience playback export

The run page offers an **Export experience playback** action for an ended run. Like the console's “Export estate playback”, it uses the glyph `checklist`. It is the workspace layer's `actions` block, standing on the top row before the switch.

**The file.** The action downloads `experience-playback-<short>.json`, format `sfx-experience-playback-export.v1`, held to `experience/contracts/experience-export.schema.json`. `experience-export.js` builds it, in both clients and in Node, the way `estate-export.js` builds the estate's. It reads, admits and writes nothing: the page already holds every source. The file carries:

- **`exported`:** when the export was made, by what (`live-circuit/circuit/experience-export.js`), and the digests of `kinds.json` and of each authored contract it used.
- **`run`:** the run in brief: its id, short id, root capability and state.
- **`sources`:** everything the layers are derived from, each source once, as the page held it:
  - the run read;
  - the run's records, without the API event each was made from, as the estate export keeps them;
  - the output read, or why it was not read;
  - every scenario and details read of the capabilities the run executed.
- **`layers`:** each derived again from the sources alone, by the experience's own modules:
  - `evidence`: the timeline;
  - `circuits`: each capability's document, its scenario circuit under the console's capability contract;
  - `contracts`: each UI/UX contract the playback used, with its origin, and an authored one's digest;
  - `alignment`: each contract's alignment against its circuit and the run;
  - `playback`: the stage;
  - `values`: the values document.
- **`tieOut`:** the rules, with what each checked, each finding with its words, and whether it ties out.

**The tie-out's rules.** Their ids, the layers each ties, and their words (`label`, `about`, `found`) are data, in `experience/data/tie-out.json` under its contract. Each rule's check is in `experience-export.js`, keyed by its id. A rule with no check, or a check with no rule, fails the tests.

| Rule | Ties | Holds |
|---|---|---|
| `export-contract` | export | The export holds its contract |
| `export-reproduces` | export | Every layer, derived again from the sources alone, is the one the export carries |
| `evidence-run` | evidence | The timeline names every execution the run's records name, the run's own first, each once, with its parent and its invoking operation, and nothing else |
| `evidence-timing` | evidence | Every admission, return and operation run is at the records' instant on the run clock, within the estate export's tolerance |
| `circuit-reads` | evidence, circuits | Every capability the evidence executed has its document, built from its scenario read |
| `contract-chosen` | circuits, contracts | Each capability's UI/UX contract is the registered authored one where there is one, else exactly what derive makes of its document |
| `contract-aligns` | circuits, contracts | Each contract's `aligns` names its document's authority id, version and digest, its scenario's digest, and its input and output contracts |
| `contract-steps` | circuits, contracts | Every operation of each circuit (every scenario the capability lists, or those `aligns.scenarios` names, each by its digest) has a step. Every step names an operation of them, or says `ran` for one a kept run executed that no scenario declares. Every folded step folds into a beat of its own stage. Every finding a step carries is one of `derive.findings`, so it has its route |
| `contract-ends` | circuits, contracts | Each contract has an end for every variant its circuit declares and for `unmatched`, and no other |
| `contract-vocabulary` | contracts | Every component, beat, kind of value, chart form, status, glyph and emblem a contract names is the vocabulary's and the app's |
| `evidence-steps` | evidence, contracts | Every operation the evidence shows ran has a step in its capability's contract |
| `evidence-calls` | evidence, contracts | Every call the evidence shows is made by a step that says how its child appears, and no step says so where no call was made |
| `evidence-ends` | evidence, contracts | Every variant an execution returned is an end of its contract, or is drawn as `unmatched` |
| `playback-contract` | playback | The stage holds its contract |
| `playback-executions` | evidence, contracts, playback | Every execution stands in the stage once, as its caller's step presents it: card, tile, folded, or gathered into a region |
| `playback-beats` | contracts, playback | Every step stands as its beat or folds into its host, in its stage, in its contract's order |
| `playback-timing` | evidence, playback | Each part appears at its execution's admission. Each beat is lit over its operation's runs. Each end appears at its return. The clock runs the run's length |
| `playback-ends` | evidence, contracts, playback | Each execution's end is drawn in the tone, glyph and words its contract gives the variant it returned |
| `playback-words` | contracts, playback | Every word the stage draws is one the vocabulary, a UI/UX contract or a capability document declares |
| `values-read` | sources, contracts, values | Every value the stage names is read at its pointer, in the output or in the kept outcome its panel names, and is what that source holds there: a document part is its selection, a chart its figures. Otherwise it carries why it was not read |
| `values-timing` | evidence, playback, values | Every value appears when the step that shows it is done, or when the execution that keeps it returns |

**The verifier.** `node live-circuit/circuit/verify-experience-export.mjs <export.json>` verifies an export from its sources alone, the way `verify-estate-export.mjs` does:

1. It holds the export to its contract.
2. It derives every layer again with the checkout's modules and data, and compares each with the layer it carries.
3. It holds the tie-out again.

It prints one line per rule and each finding, and exits:

| Exit | When |
|---|---|
| 0 | It reproduces and ties out |
| 1 | It reproduces, with findings |
| 2 | It does not reproduce, departs from its contract, cannot be read, or was made with a vocabulary or an authored contract whose digest is not the checkout's |

**The action's states.** Its words are in `data/words.json`; each shows as the page's note under the read note:

| State | Words |
|---|---|
| Still running | “The run is still going: its experience playback exports once it ends.” |
| Exporting | “Reading the run's circuits and tying out its experience playback…” |
| Ties out | “Experience playback exported. It ties out: every rule holds across its {rules} rules.” |
| With findings | “Experience playback exported with {n} findings across {r} of its {rules} rules. The export lists each.” |
| Failed | “The experience playback could not be exported: {why}” |

**Reason:** the owner asked for an export “that ties out the UX/UI contract with the capability scenario circuit contract, and evidence runs, similar to how the "in the estate" playback has that export validation capability.” The rules tie each pair the owner named: contract to circuit, contract to evidence, and playback to both.

### 12. The repair agent's dock, on both pages

**Which capability it opens on.**

- **The run page:** the run's root capability. In the design that is OV3, `request-capability-from-objective-v3`.
- **The alignment page:** the capability it shows (`cap`).
- **The empty state:** no Agent button and no dock. The design draws neither while it holds no dock (the blocks' `when`).

**Its world.** The dock repairs over the capabilities the page has read:

- on the run page, and on the alignment page with a `run`, every capability the run executed (in the design, the 15 of run 321bffd5);
- on the alignment page with `cap` alone, that capability.

Each is made into its SEJ source by the shared dock module's `worldOfCircuits`, from its capability document (decision 7) and its canonical feature spec (decision 7's spec read). A capability whose spec read fails stays out of the world, and the dock's head carries the page's `warn` note with the reason, in the words of `data/words.json`: “The feature spec of {capability} could not be read: {why}”. On a running run, the world is what the page has read when the dock opens. Opening the dock again works it out over what has been read since.

**The walk.** The dock's states are the design's six, in the order of `experience/data/repair/walk.json`. The walk's rule is that file's `rule` (`outcome-by-status`), never a literal in code. The step line (`.rp-step`, its `data-by`) says each state's `say`, with who acts in the walk's words (`by`: the agent, or you).

| State | Who acts | What the dock shows | Worked out with (the shared plan's decision 6) | Admits |
|---|---|---|---|---|
| `closed` | | The Agent button; the dock hidden | Nothing | Nothing |
| `open` | You | The capability's findings, each with its repair and its proof | `dockViewOf` | Nothing |
| `written` | The agent | Every repair of the walk's rule on the capability, opened with its SEJ edits, its proof (cleared, raised, fixtures unchanged) and what it wrote before and after | `repairOf`, `proveRepair`, `stripOfSources` | Nothing |
| `approved` | You | Those repairs approved as one pattern. The words only a person can give stay drafted, each citing the learned examples it came from | `dockViewOf` over the world with the repairs applied | One `author-capability`, for this capability with its approved repairs |
| `estate` | You | The dock, and *Repair across the estate* in the page body: each rule's counts, each pattern's card with one sample before and after, the queue held for a person with each reason, and what was learned | `estateViewOf`, `repairPlanOf`, `patternOf` | Nothing |
| `done` | The agent | The pattern approved across the estate: each repair whose proof holds applied, each one that does not left in the queue with its reason. Each rule's row counts what was repaired | `patternOf`, `proveRepair` | One `author-capability` per capability the pattern repairs |

**How the walk moves.**

- The address carries the state as `agent=<state>` (`/circuit/experience?run=<id>&agent=open`, `?cap=<id>&agent=estate`), and leaves it out for `closed`.
- The Agent button and the links to `open`, `written` and `estate` are plain links, as the design's are. The keyboard, a new tab and the back button work, and following one admits nothing.
- The two approvals (*Approve* on a capability's repairs, and the pattern card's approval across the estate) keep the design's markup and classes. The controller takes the person's press, admits the authoring, and then sets the address to `approved` or `done`. No address admits anything: opening an address that names `approved` or `done` without that press draws `open`, over the world as the estate now holds it.
- When the authoring returns, the page reads again the documents and specs of the capabilities it authored, and only those. A repair the estate did not store stays in the queue with the reason, in the words of `data/words.json`: “The estate did not store this repair: {why}”.
- What the person approves is kept as a learned example, as the shared plan's decision 6 says.

**Worked out in memory, nothing on disk.** The design's server works out every capability's dock in every state when it starts, because its pages have no runtime. The experience page has one, so `experience-dock.js` works out the open capability's states when the dock first opens, and the estate view when the walk first reaches `estate`. The page holds them in its memory while it is open. Nothing is stored, served, cached on disk or kept as a file, in either client. Opening the page again works them out again.

**The look.** The three blocks are the design's (`agent-button`, `repair-dock`, `dock-estate`), drawn with `console-blocks.js` from the view data `experience-dock.js` makes, in the rules `experience.css` holds (decision 3). Each code the dock shows is kept once per capability and named by key (`codes`), drawn as lines of tokens in the app's JSON profile (`wb-ls-syn-<role>`), so every JSON value is in colour. Every word is the shared dock's (the shared engine's surface words, `agent.repair`), the walk's or `data/words.json`. None is in code.

**What this page does not draw.** No SEJ reveal, fixture panel, strip outside the dock, or autopilot. The design draws none of them on these pages, and the shared dock offers autopilot on the pages whose designs draw it. The fixture runs a proof makes are resolved through kernels, as the shared plan's decision 5 says, and are not drawn here. Each holds only at its declared outcome (decision 15).

**Reason:** the owner: “On any screen, the user should have access to an agent that can assist in the authoring and repair of a circuit,” and “roll the dock out everywhere.” The walk is the design's, and approval by pattern keeps the person from “a boatload of approvals.” The design works its docks out at start only because it has no runtime; the page works them out when they are asked for, which costs nothing until the person opens the dock.

### 13. No frozen panels

Every panel on both pages is declared as data under the shared engine's panels contract (the shared plan's decision 7), in the experience's own page data (`pages/run.json` and `pages/alignment.json` `panels`), with the design's values:

| Page | Panel | Selector | Edge | Variable | Least | Greatest | First |
|---|---|---|---|---|---|---|---|
| Run | `run` | `.cx-run` | right | `--cx-run-w` | 960 | 2600 | 1200 |
| Run | `agent` | `.ag-dock` | left | `--dock-w` | 240 | 900 | 340 |
| Alignment | `alignment` | `.cx-alignment` | right | `--cx-alignment-w` | 900 | 2600 | 1200 |
| Alignment | `vocabulary` | `.cx-vocabulary` | right | `--cx-vocabulary-w` | 900 | 2600 | 1200 |
| Alignment | `agent` | `.ag-dock` | left | `--dock-w` | 240 | 900 | 340 |

- The sizes are kept in the browser under the key `capability-experience-panels`, one key for both pages.
- A handle's name on hover is `kinds.json` `words.panelHandle`, `{panel}` its panel.
- `.cx-run`, `.cx-alignment` and `.cx-vocabulary` are the stage frames (`cx-<stage kind>`). Each takes its width from its variable, and the drawing fills it.
- The controller calls the shared `resizable` after every redraw, including each layout of a running run (decision 8). The redraw leaves each handle where it is.
- A stage taller than the window keeps its handle's grip in view as the page scrolls, by the design's rule.

**Reason:** the owner: “the UI should never have frozen panels or frozen sidebars that the user can't resize.” The design declares these five, and its check holds each drawn on its page and sized by its variable.

### 14. Designations, findings, and where each repair lands

**Two designations, both swept.**

| Designation | Read | Count (2026-12-11) |
|---|---|---|
| The estate's `sidefx:capabilities` | `/workspace/circuits` | 761 |
| The estate's `sidefx:platform-capabilities` | `/workspace/circuits` | 106 |
| The API catalogue, generation 54 | `/workspace/host-catalog/active` | 60 capabilities, 39 routes, `author-capability` among them |

Only `read-api-estate-scopes` is in both, so the sweep draws 926 capabilities. Every finding carries the designation of its capability.

**Where a repair lands.** An estate capability's repair is composed by `author-capability` and stored by the estate in its own designation. An API catalogue capability's repair is a new catalogue generation. A reader's change is made in sfx-platform, and is no repair of a capability.

**Every finding by class, with its route.** The classes, their words, their routes and their landings are data, in `kinds.json` `derive.findings`. The counts are sfx-platform's sweep of staging on 2026-12-11, and the estate's current model read the same day by circuit maintenance's `scripts/sweep-read.mjs` (its `data/sweep.json`). Where the two differ, both are given. They are measurements, not limits: the sweep draws whatever it finds.

| Class | Count | What it is | Route | Lands |
|---|---|---|---|---|
| `scenario-call-unread` | 493 operations on staging (500 in the current model) | An invoke-scenario whose target the reader dropped. The estate's scenario read publishes `targetScenarioId`; `console-documents.js` drops it | Read: the reader keeps `targetScenarioId` | `console-documents.js`, changed in sfx-platform. Then each is an `enter` beat with its scenario folded under it |
| `operation-unread` | 21 for-each and 3 project-state operations | A for-each (`call-mcp-tool` `exchange`, `fly-flight-plan` `fly`, `probe-for-each-dispatch` `each` among them). Its execution authority declares collection, element, body and bound; the published scenario read gives only id and position | Author: the API catalogue authors a read that publishes operations whole; then read | A new API catalogue generation, then the reader. Until then each is drawn as a `repeat` beat without its body, carrying this finding |
| `operation-unbound` | None in the current model. 28 sit in execution authorities no current scenario runs (superseded versions) | An invoke-port bound to no port | Author: `author-capability` binds it to its provider | The capability's own designation |
| `graph-partial` | 17 steps of OV3. 136 capabilities list more than one scenario, up to 30 | A capability read as its first scenario only | Read: read every scenario the capability lists | The reader, in sfx-platform. Closed by decision 6 |
| `boundary-unpublished` | 112 on staging (113 in the current model) | A capability whose boundary is not published, so its document could not be built. 106 are in `sidefx:platform-capabilities`: each is a provider's platform implementation registered as a capability (provider role PLATFORM, e.g. `semver-satisfies-port.v1` for `npm-semver`), with no scenario event, input or outcome. 7 are in `sidefx:capabilities`, each with an input contract or execution authority that is unresolved | Author: `author-capability` declares its boundary from its feature spec | The capability's own designation |

The 116 refusals sfx-platform closed with `derive.platforms` entries stay closed by those entries. With these rules nothing is refused, nothing is left unread without a finding, and no class comes back to the owner.

**Reason:** the owner wants every ambiguity closed, and no refusal counted as progress. A finding with its route says what repairs it and where, so the sweep's goal is that every capability is drawn and every finding has its route.

### 15. Fixtures hold only at their declared outcome

A fixture is a real execution of the capability's circuit through a kernel (the kernel its profile designates), with only the providers' answers mocked: each payload held to its provider's contract, each mocked answer to the contract of what it answers.

- Every fixture names its declared outcome (`expect.outcome`). A fixture without one is a test failure.
- It holds only when its run reaches that outcome. A caught run, a run that ends at no outcome, and a run that ends at another outcome never hold.
- Testing takes no refusal as a pass, anywhere: a refusal, a caught run or a skipped check is a failure, never a result.

The design's `dock-check.mjs` holds every fixture a proof runs to this, with circuit maintenance's `fixtureRunOf`.

**Reason:** the owner, 2026-12-11: “We should never get a refusal in testing mocks. This is important because the frontier models … like to use refusals as positive validation points of progress and then stop achieving the overall goal because a refusal was detected, assuming that's a win.”

### 16. Every circuit stands its runtime kernels

Every circuit the experience's pages draw carries the runtime kernel that runs each of its providers, as [shared decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers) has it. One rule picks the kernel: the kernel the provider's own profile names, otherwise the run's own kernel through the generic capability invocation (`kernelOfProvider` in `sej/js/kernels.js`). It is the rule a fixture run follows (decision 15), so what the page draws and what runs never disagree.

- **The alignment page.** Its scenario circuit stands as the circuit's operations, each wired to the beat it stands as, with no provider box of its own. So every operation that calls a provider names, on its own row, the kernel that runs that provider: the kernel's glyph and its words (`kinds.json` `words.runsOn`, “runs on {kernel}”), in the kernels' green, at the row's right under its status, in the width `stage.align.kernelW` sets. The capabilities the design reads today all run on Node, since no profile of theirs names a kernel. A provider whose profile names .NET, Java or Python shows that kernel instead. Design: `scripts/stage.mjs` (the alignment stage), `styles/experience.css` (`.cx-kernel`, `.cx-kernel-glyph`): 105 operations across the 15 alignment pages each name their kernel.
- **The run page** draws the run as the person lives it (components, beats, tiles), not a circuit, so it has no provider and no kernel to draw. Every part that opens goes to its alignment page, where the kernels are.
- **The console's five looks**, which this plan keeps exactly as they are, stand the kernels over their providers under shared decision 11. That is built with the shared engine, not by this plan.

**Proved** by the plan's coverage map ([Coverage](#coverage-every-scene-and-screen-traced-and-proved)): every capture of a screen on a surface that draws circuits records each provider the drawing has, the kernel it is wired to, how that kernel runs it and its wires to a kernel, and the verifier holds every one to this rule. The plan is not complete while a provider stands under no kernel, under another kernel than the rule gives it, or under more than one.

**Reason:** the owner, 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider. That was specified in the design but somehow it's getting lost in translation and not clear enough as a requirement in the integration.” The alignment page is where a person reads a capability's circuit beside its UI/UX contract, so it says what runs each call.

## Step 1: the governing documents, in sfx-platform

In sfx-platform, only `docs/sla/` governs. Correct these first, so that no rule there contradicts the work:

1. **`docs/sla/product-contract.md`:**
   - In the row *One observability surface*, the acceptance “Hosted and desktop routes serve the console only” becomes “Hosted and desktop routes serve the console and the capability experience (`/circuit/experience`) only”. The rest of the row stays.
   - After that row, add this row, as written:

     ```
     | The capability experience | A run is also shown as the person who asked for it lives it. Every capability it executed stands as the UI component its UI/UX contract describes: an authored contract where one is registered, otherwise one derived from the capability's declaration, each aligned with the capability's contract and scenario circuit. Its steps light on the run's clock, the capability a step hands the work to opens as its own card, and its values appear as they are read. One data-driven engine draws it for any capability, at `/circuit/experience` in both clients. The experience switch reaches it from the console and leads back. It reads only the run's published reads, admits nothing but the person's repair approvals, and exports its playback tied out against the scenario circuits and the run's evidence. Both pages carry the repair agent's dock, worked out by `live-circuit/circuit/sej/`, and no panel on them is frozen | SFX platform build | `/circuit/experience?run=<id>` draws any retained or running run, and `?cap=<id>` any capability's alignment, in both clients. The experience switch moves between the console and the experience on the same run or capability. The console behaves as before. An ended run's experience playback export reproduces from its sources and its tie-out holds (`verify-experience-export.mjs`). On both pages the Agent button opens the dock on the page's capability, its walk reaches a pattern approved across the estate, and only the two approvals admit `author-capability`. Every panel resizes and keeps its size |
     ```

2. **`AGENTS.md`:** after the Explorer bullet, add a bullet:

   > The capability experience (`/circuit/experience`) is the second way to watch a run, beside the console in both clients. The experience switch in the console bar and on its page moves between them. The switch is not a retired view switch. Both of its pages carry the repair agent's dock, worked out in memory by `live-circuit/circuit/sej/` and never stored, and every panel on them resizes. The experience's contracts, data and artwork are its own source in `live-circuit/circuit/experience/`, shared by both clients. Read the capability experience skill before working on it.

3. **`docs/implementation-skills/capability-experience/README.md`:** write it as sfx-platform's own guide, naming no sfx-website path. It holds this plan's decisions, module table, tie-out rules and tests. Add a row for it to `docs/implementation-skills/README.md`.
4. **`docs/implementation-skills/capability-maintenance/README.md`:** after “No legacy Explorer presentation runs beside it: …”, add: “The capability experience is not one: the experience switch reaches it (see the capability experience skill).”
5. **`docs/sidefx-circuit-driven-ui-strategy.md`:** under its decision record, mark: “The proposal that UI/UX implementations belong in `sfx-providers` does not apply to the capability experience: the product contract places it in sfx-platform's own source (2026-12-04).”

## Files, in sfx-platform

```
live-circuit/circuit/
  experience.html                  the page
  experience.js                    its controller (decisions 1, 2, 3, 7, 8, 11)
  experience.css                   the design's look (decision 3)
  experience-data.js               the registry, held to its contracts at load
  experience-derive.js             the engine (decision 4)
  experience-align.js
  experience-timeline.js
  experience-stage.js
  experience-document.js
  experience-chart.js
  experience-values.js
  experience-export.js             the playback export and its tie-out (decision 11)
  experience-dock.js               the dock's states, in memory, with sej/ (decision 12)
  experience-observe.mjs           what a browser check reads of the page shown (Tests, 4)
  verify-experience-export.mjs     Node: verifies an export from its sources alone
  experience-sweep.mjs             Node, reads only: derive and align across both designations (Tests, 5)
  experience-contracts.test.mjs
  experience-export.test.mjs
  experience-guard.test.mjs
  experience-dock.test.mjs
  experience/
    registry.json                  every document and contract, and which are served
    contracts/
      kinds.schema.json            the design's contracts, as sfx-platform's own
      experience.schema.json
      timeline.schema.json
      stage.schema.json
      live.schema.json
      tie-out.schema.json          the export's rules and their words
      experience-export.schema.json
      walk.schema.json             the repair walk (decision 12)
      dock.schema.json             the dock's view data, held in memory and never stored (decision 12)
    data/
      kinds.json                   the design's data/kinds/kinds.json, with words.panelHandle
      words.json                   the pages' words, the switch's, the export's, the empty state's, the reasons'
                                   and the dock's two reasons (decision 12)
      tie-out.json                 the export's rules (decision 11)
      repair/walk.json             the design's data/repair/walk.json (decision 12)
      pages/run.json               the design's data/workspaces/objective.json, with its panels (decision 13)
      pages/alignment.json         the design's data/workspaces/alignment.json, with its panels (decision 13)
      blocks/                      stage, cap-strip, agent-button, repair-dock, dock-estate (the design's);
                                   crumbs, page-head, note, section, actions (the workspace layer's, as the
                                   design's pages draw them); experience-switch
      experiences/
        request-capability-from-objective-v3.json
        generate-executive-financial-report.json
docs/capability-experience/evidence/
  321bffd5/                        every read decision 7 names, kept, and the export made from them (Tests, 2); never served
  ebf2933f/                        only the reads the estate export's folder lacks, and the export (Tests, 2); never served
desktop/test/experience-desktop.mjs   the drawing check, in Electron (Tests, 4)
```

**How the contracts carry over:**

- The design's seven contracts (`kinds`, `experience`, `timeline`, `stage`, `live`, `walk`, `dock`) drop `.draft`. The dock contract's root stays `caps`, each capability's dock by its id, as the view data `experience-dock.js` makes in memory.
- The panels are held to the shared engine's `sej/contracts/panels.schema.json`, not copied.
- Descriptions that name the design's scripts or folders name the platform's modules instead. Every constraint stays as it is.
- The experience's blocks and pages are held to the console's own `console/contracts/block.schema.json` and `workspace.schema.json`. These hold every block and page the design draws, unchanged (checked 2026-12-04).

**How the pages carry over:**

- The `source` and `reads` of `pages/run.json` and `pages/alignment.json` say what the page reads in sfx-platform, the way `console/data/pages/*.json` say theirs.
- Their blocks and words are the design's, with five exceptions, all given here so that no word is yours to write:
  1. **The run page's title** is “{title}, as it runs”, where `{title}` is the root capability's component title. For OV3 this is the design's “Your objective, as it runs”.
  2. **The crumb to the run page** is that title, with the root component's glyph.
  3. **The kicker** is “Run {short} · as the person lives it”.
  4. **The lede.** It is the design's lede when the root component's kind is `objective`. Otherwise it is: “Each step lights as it works and acts out what it does. The capabilities it hands work to open as their own cards, the sources they consult fill as they are read, and what they find appears as it becomes known. Point at any part to see what it stands for; open it to see its UI/UX contract beside its circuit.”
  5. **The read note** says “held in this page's memory” where the design says “held in this server's memory”.
- “The estate” crumb links to `/circuit/explorer`.
- A part that opens links to the alignment page through a template in `data/words.json`, `/circuit/experience?cap={capability}&run={run}`, never a literal in the engine.
- The alignment page's strip lists the capabilities the run executed: data at run time, in place of the design's fixed list.
- **The dock's pointers.** The design's run page names OV3 in its dock pointers (`@docks/caps/request-capability-from-objective-v3/...`). In `pages/run.json` they name the run's root capability, data at run time, so no capability is named (decision 12). The alignment page's already name `cap`.
- **The dock's links.** The design's `base` (`objective?agent=`, `alignment?cap={cap}&agent=`) becomes two templates in `data/words.json`: `/circuit/experience?run={run}&agent=` and `/circuit/experience?cap={capability}&run={run}&agent=` (without `&run={run}` when no run is open).
- **The panels.** The design's `panels` block entry on each page becomes that page's `panels` (decision 13). The controller hands them to the shared splitter; no hidden list is drawn.

## Everything the design draws

Build every item. Each is in the design's data and engine, and the design's README describes it.

**The run page**

- The top row:
  - crumbs: The estate, then the run's root title, then Run {short};
  - at the right, in this order: the Agent button on the run's root capability (decision 12; the design pushes it to the right with `margin-left: auto`), Export experience playback (ended runs), the experience switch, and Dark and Light. The alignment page's top row has the same order, without the export.
- *Repair across the estate*, after the read notes, in the walk's `estate` and `done` states (decision 12).
- The page head: its glyph, kicker, title and lede.
- The read note:
  - when the run's output was read: `quiet`, with the `verified` glyph and the moment it was read;
  - otherwise: `warn`, with the `alert` glyph and the reason.
- The stage:
  - **The root component.** Its emblem or glyph, title and promise. Its headline value (OV3's “You asked”). Its end box with its tone, glyph, words, variant and time, and its result facts (OV3's status and objective).
  - **The track.** One beat per step that stands as a beat, on one track, wired in order. Each beat:
    - lights as it works and acts out its beat kind's motion, all 24 kinds;
    - turns done with its time;
    - shows its `beside` values (words, number, badge) when done.
    Folded steps fold into their host beat. A `long` value stands as a band under the track (OV3's “Why”).
  - **Each card** a step hands the work to:
    - its hand-off wire;
    - its emblem or glyph, title and promise;
    - its given fields (from `child.input`), its headline value and its end box;
    - its stages side by side, each with its beats and their beside values;
    - its tiles beside their steps;
    - its regions (the report's *Sources consulted*), with their tiles and their panels waiting on the capability they gather;
    - its panels under its stages: `facts`, `sections`, `table`, `chart` and `document` (the report itself, at the end), each shimmering while its step works and filled when its value is read, wide where it says `wide`.
  - **Each tile:** its name, its ring filling as its steps run, and its end in its tone.
  - **Every value whole.** Each beside value, fact and given field stands in the vocabulary's value box (`kinds.json` `stage.value` around its kind's `line`). That box is as tall as its words and as wide as its label, and a value takes the whole row when its label needs it. No value is clipped or cut with “…”. A beat's time stands under the words it follows (its done words once done). The design's README says how, under *The value box*.
  - **The charts:** all twelve forms (gauge, radar, meters, bars, dots, bridge, funnel, rings, range, diverge, donut and waffle). Each:
    - has a mark per figure, with its tip on hover and on keyboard focus;
    - carries a status's glyph and word with its colour, never colour alone;
    - stands over its figures as a table, or over the document part it reads, as its form's `under` says;
    - keeps the 2px gaps, the zero line where the figures put it, and the warm token below zero.
  - **The run's clock hand,** under the stage.
  - **A popup on every part,** from the data: what it stands for, its operations, its times, what it invoked and the end it reached. Opening a part goes to its capability's alignment page.
- The section *Every capability the run invoked*: the strip of every capability the run executed, each linking to its alignment page.

**The alignment page**

- Its crumbs, the Agent button on its capability, its page head, *Repair across the estate* (with the sweep across both designations) in the walk's `estate` and `done` states, and its capability strip.
- Its stage:
  - the contract's head: Authored or Derived, its component, and what it aligns with (version, authority, scenario, input, output);
  - the scenario circuit's operations, every scenario the contract draws, each wired to the beat it stands as, with its status (aligned, as it ran, no step), for an operation not in the console's declaration its kind and scenario, and for an operation that calls a provider the runtime kernel that runs it (decision 16);
  - the outcome contract's variants, each wired to its end, with `unmatched` as “Any other outcome”;
  - what the alignment check notes.
- The vocabulary section: every beat kind acting out what it means, with its words; every component kind; and how an invoked capability is presented (card, tile, folded).

**Both pages**

- Dark and Light, with every control obeying the theme it stands in.
- Every interactive part reachable by keyboard, with its focus visible.
- The motion as the design's stylesheet plays it.
- The repair dock on the right edge, hidden while closed, in each of the walk's six states (decision 12).
- Every panel resizable by its handle, by the arrow keys, hidden and brought back with a double click or Enter, its size kept (decision 13).
- The empty state (decision 1), with no Agent button and no dock.

## Coverage: every scene and screen, traced and proved

The owner, 2026-12-12: “There needs to be a clear mapping in the documentation that captures all design scenes and screens, and how they need to be integrated in sfx-platform with complete traceability and validation in a data-driven approach (JSON schema and contracts) so that when the sfx-platform agent is done with a specific integration plan, it can validate that all scenes and screens are covered (leveraging screenshots, logs, contracts, css, etc.).”

The design plays no scenes: its screens are its pages, each reached at its address. This plan's coverage map names them all: the run page of the design's run, and the alignment page of each capability that run executed, each in every state of the repair walk (read from the design's stages and `walk.json`); the second run; the empty state; and the switch both ways. It names the captures each screen needs, the panels both pages declare, and the contracts and stylesheet taken from the design, each by id and digest. It is generated from the design's data, so its counts are the design's. sfx-website's [`docs/integration/`](integration/README.md) holds its contracts, the tool that makes it and the verifier. The folder, the contracts, the gate and the capture tool are the shared engine plan's (its coverage section).

1. **Adopt the map** with the design, as `docs/coverage/capability-experience.json`.
2. **Write the evidence as each step lands,** with `SFX_COVERAGE=capability-experience`:
   - the capture tool shoots every capture: each screen opened at its address, the run played to the end of its clock and the dock in the state the address names, as the drawing check (Tests 4) opens it; and each declared panel on the first capture that draws it;
   - `experience-contracts.test.mjs` (Tests 1) writes each adopted contract held;
   - the stylesheet check writes the design's `experience.css` carried in `experience.css`, value for value (decision 3).
3. **Run the gate** before you hand the plan back: `node tools/coverage/coverage.mjs capability-experience`. It exits 0 only when every item of the map is evidenced. Paste its last lines into the skill (step 1, item 3), beside the measurements.

<!-- coverage:begin: written by docs/integration/scripts/coverage.mjs from docs/integration/plans/capability-experience.json and the designs' data. Do not edit it by hand: run the tool. -->

**The map:** [`docs/integration/coverage/capability-experience.json`](integration/coverage/capability-experience.json), held to [its contract](integration/contracts/coverage.draft.schema.json). Map digest `sha256:ecefa84bb21b8ea30f4d17ddfda606c12bce9bb5841a3501ab6e05536952387b`. Every count here is the map's, read from the designs' data; where other prose in this plan gives a different number, the map is right.

| Design | Plays on | Replayed by | Scenes | Screens | Beats | With SEJ edits | The agent's | Hooks |
|---|---|---|---|---|---|---|---|---|
| `capability-experience` | The run page (`/circuit/experience?run={run}`) | desktop/test/experience-desktop.mjs and live-circuit/circuit/experience-dock.test.mjs | 0 | 100 | 0 | 0 | 0 | 0 |
| **All** | | | 0 | 100 | 0 | 0 | 0 | 0 |

**Screens without a scene.** Each is reached at its address, then as it says.

| Screens | On | Address | Reached by | How many |
|---|---|---|---|---|
| `capability-experience/run`: Run {run}, as it runs, the repair walk at {state} (run: `321bffd5`; state: `closed`, `open`, `written`, `approved`, `estate`, `done`) | The run page | `/circuit/experience?run={run.run}&agent={state}` | Play the run to the end of its clock, then read the dock in the walk's {state} state. | 6 |
| `capability-experience/alignment`: {cap}: its UI/UX contract beside its scenario circuit, the repair walk at {state} (run: `321bffd5`; cap: `analyze-financial-position`, `apply-declared-change`, `ask-model`, `ask-system-one`, `deliver-estate-artifact`, `download-artifact`, `fetch-finance15-module`, `generate-executive-financial-report`, `http-exchange`, `normalize-financial-position`, `read-dsl-authoring-fingerprint`, `read-yahoo-financial-statements`, `request-capability-from-objective-v3`, `score-financial-performance`, `scrape-web-page`; state: `closed`, `open`, `written`, `approved`, `estate`, `done`) | The alignment page | `/circuit/experience?cap={cap}&run={run.run}&agent={state}` | The alignment page of a capability run {run} executed, the dock in the walk's {state} state, the vocabulary below. | 90 |
| `capability-experience/second-run`: Run ebf2933f, as it runs: OV3 answering a market price | The run page | `/circuit/experience` | Open run ebf2933f by the whole id its kept reads name, and play it to the end of its clock: the capability OV3 chose stands as its card, drawn from its own contract. | 1 |
| `capability-experience/empty`: The empty state | The run page | `/circuit/experience` | Opened with no run and no capability: the empty state, with no Agent button and no dock. | 1 |
| `capability-experience/switch-there`: The switch, from the console to the experience | The live circuit console, with the experience switch in its bar | `/circuit/explorer` | With run 321bffd5 open in the console, press the experience switch in its bar: the run page of the same run, the theme carried across. | 1 |
| `capability-experience/switch-back`: The switch, from the experience back to the console | The live circuit console, with the experience switch in its bar | `/circuit/explorer` | From the run page of run 321bffd5, press the switch: the console on the same run, every function as it is today. | 1 |

**The surfaces, and the panels each declares.** Every panel is drawn with its handle and sized by its variable alone.

| Surface | Address | Drawn by | Look | Panels (variable) | Screens |
|---|---|---|---|---|---|
| The run page | `/circuit/experience?run={run}` | `live-circuit/circuit/experience.html` | `live-circuit/circuit/experience.css` | `run` (`--cx-run-w`) · `agent` (`--dock-w`) | 8 |
| The alignment page | `/circuit/experience?cap={capability}&run={run}` | `live-circuit/circuit/experience.html` | `live-circuit/circuit/experience.css` | `alignment` (`--cx-alignment-w`) · `vocabulary` (`--cx-vocabulary-w`) · `agent` (`--dock-w`) | 90 |
| The live circuit console, with the experience switch in its bar | `/circuit/explorer` | — | — | — | 2 |

**The captures.** every screen: the web app and the desktop app, Dark and Light, 1600 × 1000. 400 captures in all.

**The runtime kernels in every circuit** ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). On *The alignment page* and *The live circuit console, with the experience switch in its bar*, every provider a circuit draws stands under the runtime kernel that runs it, wired to it once. The kernels are Node (Node 20.19.0), .NET (.NET 10.0.6), Java (Java 21.0.12), Python (Python 3.12.10), from `circuit-maintenance/data/kernels.json` at `sha256:df6db8e4a400989bc9e96c5a9d0f1deab929acabbd92fa7d47ca6ee31173a7d7`. 4 providers have a profile that names their kernel (`triage-ticket` on Node, `invoice-late-fee` on .NET, `stock-reorder` on Java, `earnings-quality` on Python), and a provider whose port declares its entries' language is profiled by it. Every other provider stands under the run's own kernel through the generic capability invocation: Node when the run names none. Every capture of a screen on these surfaces (368 of them) records each provider it draws, the kernel it stands under, how, and its wires to a kernel. The verifier holds each provider to this rule, and each surface to at least one capture that draws one.

**Taken from the designs.** Contracts: `capability-experience`: `kinds`, `experience`, `timeline`, `stage`, `live`, `walk`, `dock`. Stylesheets: `capability-experience`: `styles/experience.css`. Each is in the map with the digest it was taken at.

<!-- coverage:end -->

## Tests

All of these are driven by the contracts, the data and the kept evidence. None types an expected word, value, selector or count.

1. **`experience-contracts.test.mjs`** does for `experience/registry.json` what `console-contracts.test.mjs` does for the console's:
   - every file is registered once;
   - every file registered to serve is served by `CIRCUIT_FILES`, and none of the kept evidence is;
   - every contract is Schema 2020-12 and fully readable by `contract-check.js`;
   - every document holds its contract.
2. **`experience-export.test.mjs`** runs on the kept evidence of two runs, in the format of `docs/estate-playback-export/evidence/` (an index of reads and their bodies, read through `clients/api/workspace.mjs`, as `estate-export.test.mjs` reads its run). Each run's folder also holds the export made from those reads at adoption, `export.json`:

   | Run | Why |
   |---|---|
   | **321bffd5** | The design's run: OV3 handing the work to the executive financial report. Its folder holds every read decision 7 names |
   | **ebf2933f** | Already kept for the estate export, in `docs/estate-playback-export/evidence/ebf2933f/`: OV3 answering “What's MSFT market price today?”, a capability other than the report. The test reads its reads there, unchanged. The experience's own folder for it holds only the reads decision 7 names that the estate export's folder lacks (its output read, and any details read), plus its `export.json` |

   For each run the test:
   - builds the export from the reads, and requires it to equal the kept `export.json`, except `exported.at`;
   - verifies the kept `export.json` with `verifyExport`. It must reproduce, and its tie-out must be the one recorded in it. A recorded finding is a fact of that run, such as an outcome its contract does not declare; it is not a failure.

   When the engine or the data changes on purpose, the kept exports are made again by `experience-export.js` from the same reads, and the difference is what is reviewed.
3. **`experience-guard.test.mjs`** reads, from the vocabulary, the authored contracts and both kept exports:
   - every capability id, operation name, port platform id, input field name, pointer, region id and stage id;
   - every word of two or more words.

   It fails when any `experience*.js` module holds one of them as a string literal. It also fails:
   - when a glyph a contract or the vocabulary names is not in the console's sprite;
   - when a rule in `tie-out.json` has no check in `experience-export.js`, or a check has no rule;
   - when a chart form, laid out over `example()`'s figures, does not hold the `live` contract's chart, or draws a class that no rule of `experience.css` styles. The made-up figures cover every status and figures below zero, which the kept runs do not.
   - when a value box the engine lays out for either kept run is shorter than its kind's box or narrower than its label, or when `experience.css` does not set the value box's lines to `kinds.json` `stage.value` and each kind's `line`. This is the design's `stage.mjs --check` `fits`, as the design's README says under *The value box*. The box is laid out from the vocabulary's numbers and drawn by the stylesheet's, so the two must be the same. When they differ, values are clipped.
4. **`desktop/test/experience-desktop.mjs`**, run as `verify:experience` beside `verify:maintenance`, serves the kept retained reads to the experience page in Electron. It opens each kept run, in Dark and in Light:
   - at the end of its clock, it reads what the page shows with `experience-observe.mjs`: each execution's part and state, each beat's state, each end, and each value's words. It holds that to the playback and values the kept export carries: everything there is shown, and nothing else is.
   - in the middle of the clock, it holds the page to what the stage says for that moment.

   It also holds that every value stands whole at the end of the clock: no value box clips its label or its value, across or below.

   It also holds that the theme carries across the switch both ways.

   It also holds, on the alignment page of each capability the run executed, that every operation that calls a provider names the kernel `kernelOfProvider` gives that provider, and no other (decision 16).

   It also walks the dock on each kept run's run page and on the alignment page of each capability the run executed, through every state of `walk.json` by the dock's own links, and holds what the page shows to `experience-dock.js`'s view data for that state: the dock hidden only while closed, the Agent button on each, *Repair across the estate* only where the state has `across`. It drags each panel of each page's `panels` by its handle and by the arrow keys, hides it and brings it back, reloads, and holds its size kept. It makes neither approval, so it admits nothing.
5. **`experience-sweep.mjs`** (Node, reads only, with the session the installed SideFX CLI keeps from `sfx login`; the bearer is never printed) reads both designations (decision 14): the estate's `/workspace/circuits` (`sidefx:capabilities` and `sidefx:platform-capabilities`) and the API catalogue's `/workspace/host-catalog/active`. For every capability, it builds the capability document through `capabilityDocument`, from every scenario the capability lists, and derives its UI/UX contract. It aligns every authored contract against its capability's whole scenario graph.
   - It prints, by designation, the capabilities drawn and every finding by class with its route.
   - It exits 1 only when a capability is not drawn, a finding has no route (its class is none of `derive.findings`), or an authored contract has an alignment problem. Derive refuses nothing, so there is no refusal to count, and a finding with its route is not a failure.
   - Run it at adoption, and whenever `kinds.json` `derive` or an authored contract changes. It never runs in CI and never on a schedule.
   - Its first run's count of capabilities, its reads and its time go into the skill (step 1), as measurements.
6. **`experience-dock.test.mjs`** is the design's `dock-check.mjs` and `panels-check.mjs`, over the kept evidence of both runs (the capability documents and feature specs kept with them, and the dock's world made from those by `worldOfCircuits`). For every capability of each run and every state of `walk.json`, it builds the page's view data with `experience-dock.js` and draws it with `console-blocks.js`, then holds:
   - the view data to `dock.schema.json`, and `walk.json` to `walk.schema.json`;
   - the dock drawn on every page and state with the Agent button, hidden only while closed, and declared in both pages' `panels`;
   - each repair drawn as `repairOf`'s edits for its finding, and each proof's counts as `proveRepair`'s;
   - every repair approved as a pattern holding, each pattern card's counts as `patternOf`'s and `proveRepair`'s, and each rule's counts as `repairPlanOf`'s;
   - in `done`, every repair whose proof holds applied and every other still found;
   - in `estate` and `done`, the sweep drawn: every designation, every finding's class with its route, and none a refusal;
   - every fixture a proof runs naming its declared outcome and holding only by reaching it (decision 15);
   - every declared panel drawn on its page and sized by its variable, none frozen.

   It reads its rule, states, capabilities and panels from the data and the kept evidence, and types none. The guard (test 3) also fails when an `experience*.js` module holds the walk's rule, a state id or a panel's selector or variable as a string literal.

## Order of work

0. **The shared SEJ engine,** by [its plan](sej-engine-integration.md), through its step 4: `sej/` with its dock module and splitter, Maintenance on it, and the shell's dock. Its first screens are what the owner sees first. Nothing below starts before it.
1. **The governing documents** (step 1).
2. **The experience's own source.** The registry, contracts, vocabulary, words, pages, blocks, authored contracts and stylesheet, served in both clients. Test 1 passes and the console's tests still pass.
3. **The engine.** The modules in decision 4, and the kept evidence of both runs.
   - Once, before the page exists, lay out run 321bffd5 from the platform's reads. Compare that stage with the design's `data/stages/321bffd5.json`, read as the specification. Keep no copy of it, and write no tool for the comparison. They are equal, or each difference is a declaration the estate has changed since the design read it, named in the adoption commit.
   - Make the two kept exports.
   - Tests 2 and 3 pass.
4. **The page, for retained runs:**
   - `/circuit/experience?run=321bffd5-2dc3-7ed3-c468-1eaba69bf3b1`;
   - the run page for ebf2933f;
   - the alignment page for OV3 and for the report;
   - the empty state.

   **This is the first thing of the experience the owner sees,** after the shared engine's screens (step 0). Tell the owner as soon as it can be seen, with those addresses, and carry on.

   Your walk:
   - open both runs in both themes, in the desktop app and the web app;
   - watch each play;
   - open a part's popup and follow it to its alignment page, and see each operation that calls a provider name its runtime kernel (decision 16);
   - hover and focus a mark of each chart form.
5. **The switch, both ways.** Walk it from the console with a run open, with only a capability selected, and from the estate home. The console's tests and walk show every function as before.
6. **Running runs** (decision 8). The live check is the owner's ([Live verification](#live-verification)).
7. **The export and its verifier** (decision 11). Test 2 runs the export's own path, and `verify-experience-export.mjs` runs on an export downloaded from each client.
8. **The dock and the panels** (decisions 12 and 13), with the walk, `experience-dock.js`, its view data and the three blocks. Test 6 passes. Tell the owner as soon as the dock can be seen on run 321bffd5's run page, with the address `/circuit/experience?run=321bffd5-2dc3-7ed3-c468-1eaba69bf3b1&agent=open`, and carry on.

   Your walk, on retained runs, in both clients and both themes:
   - open the dock from the Agent button on both pages, and step it through `open`, `written` and `estate` by its links;
   - read a repair's edits in colour, its proof and what it wrote before and after;
   - drag, key, hide and bring back every panel, and reload to see its size kept.

   You make neither approval: each admits `author-capability` into the real estate, and that is the owner's (Live verification).
9. **The drawing check** (test 4) and **the sweep across both designations** (test 5). First, in sfx-platform, `console-documents.js` reads every scenario a capability lists and keeps each invoke-scenario's `targetScenarioId` (decisions 6 and 14). Then the sweep: every capability drawn, every finding with its route. Record by designation the capabilities drawn and the findings by class in the skill, as measurements. The `operation-unread`, `operation-unbound` and `boundary-unpublished` findings go to the dock as findings with their routes; none is closed in this plan's code, and none goes to the owner.
10. **The owner's local proof,** then one push, on the owner's word. Everything in this plan is delivered together in that push.

## Live verification

OV3 runs on inference, so live verification is planned before building. It runs at step 6, the first moment the page can follow a running run.

**What:**

1. From the console's objective composer, the owner admits “Generate the executive financial report for AVGO.”, switches to the experience and watches it to its return. The things to see:
   - OV3's beats light as their testimony arrives;
   - the report's card opens at its admission, with its ticker;
   - its tiles fill;
   - the Finance15 panels fill when their record arrives, and the panels read from the output fill at the return;
   - every end reads in its tone.

   Then the owner exports the playback. `verify-experience-export.mjs` exits 0, or 1 with findings that are that run's facts, each said.
2. The owner admits “What's MSFT market price today?” and watches the capability OV3 chooses stand as its card, drawn from its own contract.
3. The owner switches back and forth during each run. Each page follows the same run, and the console behaves as it does today.
4. **The dock, at step 8.** On the AVGO run's page, once it has returned, the owner opens the Agent button and walks the dock: its findings, the repairs the agent writes with their proofs, approves them as one pattern, then *Repair across the estate*, and approves the pattern there. The things to see:
   - each approval admits `author-capability`, one for the capability and then one per capability the pattern repairs, and nothing else is admitted;
   - after each, the dock is worked out again over what the estate now stores, and the repaired findings no longer stand;
   - a repair the estate did not store stays in the queue with its reason.

**Who:** the owner, in the desktop app or the local web gateway, as sfx-platform's live-app inspection skill describes. You admit no run and make no approval. Your own walks (steps 4, 5, 7 and 8) use retained runs and reads only.

## Done

Every item below holds:

- Everything in [Everything the design draws](#everything-the-design-draws) is drawn:
  - in both clients and both themes;
  - for retained and running runs;
  - for any capability, authored or derived.
- The coverage gate (`node tools/coverage/coverage.mjs capability-experience`) finds every item of this plan's map evidenced: every capture of both pages in every walk state shot with its console clean and nothing admitted, every panel, contract and stylesheet.
- The repair dock is on both pages in all six states of the walk, worked out in memory with `sej/` and kept nowhere, and every panel of both pages resizes and keeps its size, in both clients and both themes.
- The experience keeps no copy of the shared engine.
- The console behaves as it does today, and its tests pass unchanged.
- Tests 1 to 4 and 6 pass. The sweep over both designations draws every capability, every finding it raises has its route, and no authored contract has an alignment problem (OV3 against its whole scenario graph).
- `console-documents.js` reads every scenario a capability lists and keeps `targetScenarioId`.
- Every fixture names its declared outcome and holds only by reaching it.
- On the alignment page, every operation that calls a provider names the runtime kernel that runs it, and the console's five looks stand their kernels over their providers (decision 16, shared decision 11).
- Both kept exports reproduce and keep their recorded tie-out. The owner's live run's export verifies.
- The governing documents say what this plan says.
- The owner has used it locally and given the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| Opening a retained run | One run read, one records read and one output read. One capability read per capability it executed, through the console's cache (15 for run 321bffd5). One layout | The run's executions |
| A running run | One event stream. A layout only after the previous one finished and an event has arrived since. One output read at its return | Its events |
| Values held for run 321bffd5 | 129 KB in memory, 68 KB of it the twelve charts' drawings (measured on the design) | The documents its output carries, and the kept outcomes its panels name |
| A UI/UX contract | 1 to 6 KB authored. Nothing stored for a derived one | The capability's operations |
| The kept evidence of a run | ebf2933f's reads are 3.7 MB. 321bffd5's are measured when kept, at step 3, and recorded in the skill | The run's records |
| An export | Its sources plus its layers, measured at the first export, at step 7, and recorded in the skill | The run's records |
| The sweep | One capability read per capability in both designations (926 on 2026-12-11), one scenario read per scenario each lists; its time measured at its first run (test 5) | Both designations |
| Opening the dock | One feature spec read per capability in its world, through the cache (15 for run 321bffd5). Nothing until the person opens it | The capabilities the run executed |
| The dock's states, in memory | One capability's six states: 18 to 98 KB of view data (54 KB for OV3); all 15 of run 321bffd5 together 617 KB, worked out in about 1.5 s (measured on the design, 2026-12-11). Nothing on disk | The capability's findings |
| The dock's approvals | One `author-capability` for a capability's pattern; one per capability the pattern repairs across the estate (in the design, 16 to 24 repairs a pattern) | The repairs approved |
| The panels | Five entries of data; one size per panel kept in the browser | Nothing |

Opening, switching, exporting and walking the dock admit no run, start no reader job and poll nothing. Only the person's two approvals admit, through `author-capability`.
