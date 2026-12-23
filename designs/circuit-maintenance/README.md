# Circuit maintenance (design)

**Cost.** One page load reads `bundle.json` (about 1.1 MB: 55 circuits at 494 KB, the catalogue's index of 862 capabilities at 66 KB, what the kernels compile at 15 KB with their schemas at 25 KB, the needs at 6 KB, the agent's simulated session at 30 KB, how each circuit's declaration is kept at 12 KB, the authoring data at 9 KB, the MCP catalogue at 156 KB, the providers at 27 KB, the review at 52 KB, the experience's extension and the vocabulary it uses at 12 KB, the report's UI/UX contract at 19 KB, the kept run's figures at 34 KB, the scenes and the words), the icon sprite, and the capability experience's stylesheet and two engines (about 40 KB). The kept run is read once when the server starts: its output, and its events for the calls and the outcomes they keep (the 27 KB report document is held once, however many binds read it). A composed UI/UX contract is about 2 KB, one for each capability that has one. It grows with the circuits the review lands on, about 9 KB each, and with the catalogue: about 470 bytes for each estate tool, 1 KB for each server tool and 1.3 KB for each server. A provider is about 1 KB, a port about 1.5 KB, an entry about 1 KB, and a circuit it scaffolds about 3 KB. A preview evaluates the expression once per keystroke in the browser, bounded by the pure profile's limits. A composed declaration is about 14 KB for the compose scene's capability, made in the browser from the circuit only when the change set or its declaration is shown, and digested there. A provider's pin chain is nine digests, made the same way. Trying an objective ranks the 290 tools in the browser, with no call. The agent's drafts are laid out once for each state of the estate (about 2 ms each), and a simulated run works its figures out in the browser, with no call. A click is one `step` and one redraw. Replaying a whole scene in Node takes about 50 ms, so stepping back recomputes from the start. The estate view is drawn once per change to the estate. The review and versions views draw each circuit small once, and reuse it until it changes. A family of 16 versions is the largest drawing, about 670 KB of SVG. The page calls nothing in the estate and admits no runs.
**2026-12-06 · a design: it never ships.** Maintenance from the circuits you already read. The run across the estate and the scenario circuit blueprint are the workbench. Every chip opens its circuit, and every part of the circuit (input field, event, operation, slot, provider, binding, inference model, outcome, UI/UX contract) opens its lens beneath it. Every change, repair, removal and trial run is made there, on the drawing, with the run still lit on it. The ontology review stands on the circuits too: every check it found opens on the circuit where it is repaired. So does the MCP catalogue: the servers and tools the estate offers its models, and how a model in the agentic network is set to choose from them. So do the providers the estate runs on: each one created from its source, part by part, and kept up when what it runs on changes. Thirteen scenes play the flow on the workbench itself, step by step. Every change is authored by the API capability catalogue, whole, and the estate only stores it (below).

The owner, 2026-12-06: “We need to design scenario circuit maintenance screen(s) that allow me to maintain and cleanup the ontology, circuit blueprint, workflow, operations, providers, slots, bindings, etc. directly from the circuit(s).” And: “I also want to design maintenance scenes that demonstrate the UX flow … so that I can play them back step by step.” And: “We don't need any 3D visuals.” And: “Replace the ontology maintenance design with this one.” And, 2026-12-07: “We also need to show maintenance of the MCP catalog and how models in the agentic network can be configured to select tools from the MCP catalogue.” And: “In the circuit maintenance, we need to create a scene for how to create a provider from scratch and maintain a provider. We need these demonstrations: model provider, web-scraper provider, python library provider, springboot provider, GCP provider.”

The owner, 2026-12-07, on a review that found this design edited a drawing of each circuit and called Submit an authoring request: “It seems that the capability/circuit maintenance design is lying to us”. And: “The engineering process belongs in a stable surface (API capability catalogue).” And: “Option (a): the estate only stores, the catalogue composes.” The design was rebuilt to that: [Authoring through the API catalogue](#authoring-through-the-api-catalogue).

## Decisions

Each is settled, with its reason. A change to one is the owner's, and nothing below reads otherwise.

1. **The API capability catalogue authors, and the estate only stores.** Submit admits the catalogue's author-capability and author-provider through `POST /sfx/v1/runs`. The estate keeps one persistence contract that stores a finished declaration as given. Nothing authors through the estate's own writers, declared-change kinds or DSL builder. *Reason:* the owner, 2026-12-07, so the engineering process lives on a stable surface and the estate never alters itself.
2. **The design shows the most a person should be able to author, and lists what the backend must add.** Nothing is left out or refused because the API catalogue, the kernels, the host or the estate can't serve it today: each such gap is a need (`data/needs.json`), shown where it arises and listed on the review page with the scenes that rely on it. Only what is written wrong is refused. *Reason:* the owner, 2026-12-07: “The backend serves the frontend.”
3. **A capability is its whole source, as the kernels compile it.** The circuit's lane is the root scenario's view. Every other member is authored on the same document, and Submit carries the source whole. *Reason:* a drawing that held less than the declaration was the lie the first review found.
4. **The kernels are the authority on SEJ, contracts and providers.** Their members, operator shapes, keywords and provider entries are read from their repository by `scripts/kernel-read.mjs` at the commit it names, never typed here. The design's evaluator is held to theirs by vectors. *Reason:* one truth for what runs, so the design can't drift from it.
5. **A provider is its pin chain, its entries per language its own level.** author-provider composes the chain in order, each level against its expected digest. *Reason:* the kernels resolve a provider through its entries, and the estate pins the chain.
6. **The catalogue fills in mechanics only.** Ids, digests, order and the cells, pointers and slots the compiler fills are mechanics. Every choice is the author's. *Reason:* a choice the screen can't carry would otherwise be made by a catalogue template.
7. **Providers is one place.** The rail's Providers place (`/circuit/providers`) is this workbench's Providers view, in the [web and desktop parity](../sfx-platform-web-desktop-application-parity/README.md) design too. It keeps everything today's provider workspace does: importing a provider contract, and a draft kept while signed out (the change set, kept in the browser until Submit). *Reason:* two places for one thing is ambiguity.
8. **What is simulated here is the backend's to run.** Runs, trials, verification and Submit are simulated by the circuits' own rules. The build admits them through the catalogue's capabilities and reads their evidence. No sfx-api operation is added.

## Run it

```
node designs/circuit-maintenance/scripts/check.mjs                   every check, in about a second, no browser, no estate
node designs/circuit-maintenance/scripts/serve.mjs                    http://127.0.0.1:4192/designs/circuit-maintenance/   (Ctrl+C stops it)
node designs/circuit-maintenance/scripts/evidence.mjs                 read the kept run the UI/UX contract is previewed with, and print its counts and sizes (never a figure)
node designs/circuit-maintenance/scripts/seed.mjs [--check]           read the circuits and the run again from the captured declarations
node designs/circuit-maintenance/scripts/look.mjs <out-dir> [--only review,workbench,beats-<scene>,play-<scene>] [--theme dark|light|both] [--beats 24,33] [--do 'click <part>;hover <part>'] [--down <selector>,…]
node designs/circuit-maintenance/scripts/record.mjs <out-dir> [--only troubleshoot,compose,ontology,mcp,provider-model,…] [--theme dark|light] [--width 1440] [--height 900] [--voice <dir>]   each scene played by its own Play, pressed with the mouse, as one MP4 and a log of its steps; with --voice, each step held for its spoken line, narrated, and its captions as an .srt; exits 1 if one stops short
node designs/circuit-maintenance/scripts/speech.mjs [--only compose]   measure every step's line as it is heard (the production policy's speech rules); exits 1 on a finding
node designs/circuit-maintenance/scripts/voice.mjs <dir> [--only compose] [--reel <file.wav> --steps 1-13]   speak each step's line into <dir> (kept by its words, so only new lines are spoken again); --reel lays them end to end to listen to
node designs/circuit-maintenance/scripts/review-read.mjs --into <dir> [--all]   read the estate's ontology again (GET only, your `sfx login` session), kept outside the repository
node designs/circuit-maintenance/scripts/review.mjs --read <dir> [--check]       lay the review's documents (data/review) out of a kept read
node designs/circuit-maintenance/scripts/capture.mjs [<id> ...] [--check]       read the circuits the review lands on from the estate database (SELECT only)
node designs/circuit-maintenance/scripts/declarations.mjs [--check]           read how the estate keeps each circuit's whole declaration (SELECT only: digests, sizes and dates) into data/declarations.json
node designs/circuit-maintenance/scripts/catalogue-read.mjs [--check]           read the estate's whole capability catalogue (SELECT only: ids, namespaces, the opening of each intent) into data/catalogue-index.json
node designs/circuit-maintenance/scripts/kernel-read.mjs [--sda <folder>] [--check]   read what the four kernels compile (members, operators, keywords, their schemas by digest) from scenario-driven-architecture into data/kernel.json and data/kernel/
node designs/circuit-maintenance/scripts/mcp-read.mjs [--check]                read the MCP catalogue from the estate database (SELECT only) into data/mcp/catalogue.json
node designs/circuit-maintenance/scripts/graph.mjs [--scaffold|--check] <id> ...   read a capability's whole scenario graph from the estate database (SELECT only) into data/graphs/<id>.json
```

The pages:

- **Review** (`/designs/circuit-maintenance/`): the scenes, the screens they pass through (each one is the workbench itself in that state, never a picture), what you maintain and which step of which scene does it, the next scenes, and which parts are the estate's and which are the design's.
- **Workbench** (`prototype.html`, `prototype.html?view=review` to open on the ontology review, `prototype.html?view=mcp` on the MCP catalogue, `prototype.html?view=providers` on the providers, or `prototype.html?view=agent` on the authoring agent's session): yours to use. Open a chip, click any part, hover any tile or part for what it says in full. Escape goes up a level. Wheel or drag moves the camera, and Fit gives following back.
- **A scene** (`prototype.html?scene=troubleshoot`, `?scene=compose`, `?scene=ontology`, `?scene=mcp`, and the five provider scenes `?scene=provider-model`, `?scene=provider-scraper`, `?scene=provider-library`, `?scene=provider-service`, `?scene=provider-cloud`, `?scene=source`, `?scene=agent`, and `?scene=scenarios`): the player at the bottom. Space plays or pauses, ← and → step, R restarts and C turns captions off. Speed goes up to 2×, and **Your turn** cues each part and waits for your own click. `&at=<step>` opens a scene at a step, and `&play=0` opens it paused.

When it starts, the server reads one kept run (McDonald's, run 2fc04e79) with the session your `sfx login` keeps, GET only, so the composed page's panels show real figures. It holds the run in memory and writes nothing. Without a session the panels draw their forms, marked as read when it runs. Nothing else calls the estate. `&framed=1` stands the workbench inside another page's shell: no brand, theme control or switch between In the estate, Ontology review and MCP catalogue of its own (the shell draws that switch), and the holding page's theme. The [web and desktop parity](../sfx-platform-web-desktop-application-parity/README.md) design holds it that way: its Maintenance place has a page for each of those three views, and its Providers place holds the Providers view (decision 7).

## The workbench, narrow and deep from the circuit

- **In the estate.** Every capability run 321bffd5 reached stands as a chip holding its own blueprint, lit as the run left it: green where an outcome returned, red at a declared failure, amber where no declared outcome matched. Arrows run from the step that made each call. Hovering a chip shows how it ended, who invoked it and where it failed.
- **The blueprint is the map.** Given, When and Then, with the providers, slots and event above the steps and each model chip under the step that dispatches it. It is lit by the platform's rules:
  - the input is gold, and its fields are dashed gold;
  - the event stays busy until the outcome returns;
  - the dot's current step is white, passed steps are green and a failed step is red;
  - slots, providers and models the run went through are violet (magenta for models);
  - the outcome it ended at is green, red or amber.

  Parts stay lit after the dot passes. Clicking a part lights it and what it touches, dims the rest, and the camera frames them.
- **The lens beneath** is a few big tiles with icons. Each tile opens a popup with its full value, and a tile that leads deeper is a link. Under the tiles are the part's actions. An action opens its editor in place:
  - a field's type and whether it is required;
  - adding a step from a template (a statement, a call to a capability found by name, a model role, a System One question);
  - swapping the model (TypeSafe AI's System One, DeepSeek, Gemini or OpenAI; a model is offered only when the role is asked through the capability that provider answers on);
  - a role's instructions and response schema;
  - adding, classifying or declaring outcomes;
  - composing the UI/UX contract, part by part, beside the page it draws (below);
  - removing a part, which first shows what it touches.
- **Findings sit on the parts.** A red badge blocks a run, amber needs work and blue is tidying. Clean up lists them worst first and repairs together the ones that need no choice. The rest open the editor that repairs them.
- **Run it** runs the circuit as a trial with the staged changes. The dot travels the drawing's own wires out through each slot to its provider (and to the model a step dispatches) and back. The camera follows until you move it.
- **One change set** holds every edit across circuits, each with what it was before and a link to the part. Removed parts stay struck through until submit. Each capability's changes are what the API catalogue's author-capability is admitted with, and each provider's go to its author-provider (below).

## Authoring through the API catalogue

The owner decided on 2026-12-07 that the API capability catalogue does the authoring and the estate only stores what it composes ([the decision](../../docs/authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores)). Nothing here authors through the estate's own writers, its declared-change kinds or its DSL builder, and no estate capability stands in for one. The review that found the design lying is sfx-embody's `docs/research/maintenance-authoring-review` (`790261f`), and this design answers its findings D0 to D9.

**A circuit is a whole declaration.** What the workbench composes carries everything the catalogue needs to compose a `sidefx-capability-authority.v1` document, in the shape the estate's installed documents have:

- **A field carries its own schema.** An enum lists its values, an object its members and an array its items, with a string's pattern and length, a number's bounds and a description. The field editor asks for each facet its type declares (`data/kinds.json` `types`) and won't add an enum with no values.
- **Every call is two steps.** One composes the request on the authority transformation port, each field from an input field, a fixed value or the role's own words. The other sends it through the generic capability invocation port with its configuration whole. A call to a capability composes its request from the input fields its target takes, and the page folds the composing step into the step it feeds.
- **"Run a statement" is retired.** It bound SDA's built-in SQL reader around a placeholder, the debt the estate's violation ledger holds as EV-001. **Read the database** composes a request for `sql-database-reader` on a declared data source (`sfx-estate-database` or `sfx-identity-database`), its whole statement written in the editor.
- **Every outcome says what selects it**: the step whose answer decides it, the member of that answer and the value. The step that maps the answers onto the result is composed from them, so a run can end at an outcome only when something selects it.
- **The result carries what the page reads.** Its members each come from the input or a step's answer. A page that reads a value the result doesn't return is a blocking finding on the outcome contract, and *What it returns* carries each one from the step whose view reads it.
- **A new capability has three example inquiries** and says whether models are offered it as an MCP tool, in *Rewrite its words*.

**The completeness profile holds before Submit.** Six checks are rules in `data/checks.json` (each names its `profile`):

- every contract typed whole;
- every request composed;
- every outcome selected;
- what the page reads, returned;
- three inquiries;
- the MCP flag decided.

A finding of any of them blocks Submit. The feature, envelope, label and debt classification are derived by author-capability from what was authored, and the change set says so. The catalogue fills in mechanics only (ids, digests, order), never a choice. `scripts/check.mjs` holds every capability a scene composes, just before it is submitted, to the document's draft contract (`contracts/authority.draft.schema.json`) and to the profile, so the design can't hand the catalogue less than a whole declaration.

**Its declaration** (the capability's lens, and each group of the change set) shows the document whole for a capability composed here, with its digest and size. For one read from the estate it shows how the estate keeps it (`data/declarations.json`, read by `scripts/declarations.mjs`). Of the 55 circuits, 31 keep a DSL source, 12 an authority document only, and 12 only the rows they were declared as. Its changes are authored against that digest: author-capability reads the declaration whole by its digest, applies them and composes the result. A capability declared by rows is re-expressed whole first, proven equal to its rows.

**Submit admits the catalogue's authoring capabilities** through `POST /sfx/v1/runs`, like any capability, so no route is added (`data/authoring.json`):

- **author-capability**, for each capability changed: compiled and validated, composed whole, digests minted, the completeness profile checked, stored by the estate against the digest it was read from, and read back by its digest;
- **author-provider**, for each provider changed, with its pin chain (below);
- **trial** is *Run it*: the staged declaration run under a candidate, nothing stored;
- **verify**, **retire** and **re-pin** are catalogue capabilities too.

The estate keeps one narrow persistence contract, `store-declaration.v1`. It stores a finished declaration as given, against its expected digest, and returns it by its digest. The receipt shows each run's stages in order, with its digests.

**Steps, slots and bindings are maintained on the circuit:**

- **Rebind it**, on a slot: every step through it is bound to another provider.
- **Its configuration**, on a step composed here: the whole configuration, as JSON.
- **Read through the SQL provider**: 56 steps in 16 circuits still run their statements on SDA's built-in SQL reader, a warning on each. The repair moves the statement, as declared and named by its digest, into a request for `sql-database-reader` on the data source you pick.
- **Compose its request**, on a step that sends one: each field of its target's request, from the input.

## Everything the kernels run, authored

The owner asked whether these screens let a person author any capability the four kernels (csharp, node, python and java) can run. sfx-embody's `docs/research/maintenance-authoring-review/authoring-reach.md` (`be2fa66`) found that they modelled a capability as one scenario. A circuit had no place for most of what the kernels compile, and there was no raw editor to fall back on.

**One document: the source the kernels compile.** A capability is now held as its whole source bundle (`js/source.js`), in the kernels' own shape. The members are the ones the compiler reads (`data/kernel.json` `members`), plus the catalogue of the contracts it names. The circuit's lane is the root scenario, drawn by the blueprint. Its fields, event, steps, outcomes and result become the root scenario, its execution authority, its outcomes, its port bindings and its contracts. Every other member is authored on the circuit as it stands in the kernels' source:

- more scenarios, their outcomes and their operations;
- port bindings, and named transformations;
- transitions, edge groups and recurrence;
- dispatch, budget and required features;
- event ports and contracts.

**Three ways in, over that one document:**

- **Guided forms**, the lens's editors, where the templates are starting points.
- **A graph of its scenarios** (*Its source*, on the capability). Each scenario is a box in the column of its distance from the root. Each transition is an arrow named by its topology kind and the variant it selects, and the lane above stays the view inside the root scenario.
- **A raw editor for every part**, *Edit as JSON*: a field's whole schema, a step and its binding, the event and its contract, an outcome and its schema, the result, and every member of the source. Whatever the kernels admit can be typed before a guided control exists for it.

**What is written wrong is refused; what the backend can't run yet is a need.** The backend serves the frontend, so nothing a person should be able to author is left out or refused because the API catalogue, the kernels, the host or the estate can't serve it today. The owner, 2026-12-07: “The backend serves the frontend so we are not to limit our demonstration on what's there. We are to expand our demonstration to support the maximum flexibility so that we can know exactly what API catalogue capabilities to add to support what we need.”

*Refused*, as it is typed and before Submit (the blocking finding *Part of its source is written wrong*, in the completeness profile):

- a member that doesn't hold the shape the kernels read, against their own schemas kept beside the design by digest (`data/kernel/`, read by `scripts/kernel-read.mjs` at `d7727c36`), with the mechanics the compiler fills in filled the same way;
- a schema that uses something that isn't JSON Schema;
- a transition that names a scenario the capability doesn't declare;
- a selection with no variant or no edge group;
- serial dispatch with other than one active branch, or concurrent with one;
- in a provider's entry, a call to nothing it bound, or a result it never binds.

*A need* (`data/needs.json`, detected in what is authored by `js/needs.js`), shown where it arises and never blocking:

- a JSON Schema keyword beyond the 44 contract admission accepts today;
- a join, whose `joinSlotId` `scenario-transition.v2` doesn't admit yet;
- more than the host's 8 active branches or 8 effects in flight;
- a dispatch order, branch failure or ownership other than the one value each has today;
- `dependsOnOperationIds`, `bodyConfiguration` and the physical execution policy (retry, backoff, deadlines, circuit breaker, compensation), which the kernels declare and none runs yet;
- in a provider's entry, a call form its language's kernel doesn't resolve yet, an argument beyond path, literal, array and join, or more than one operation;
- and the catalogue's own capabilities a change relies on: author-capability, read-declaration, search-catalogue, trial, author-provider, verify, re-pin, a UI/UX contract entry, and the estate's store-declaration.

Each change set lists the needs its changes rely on. The review page lists every need, with the scenes that rely on it, so the design itself says exactly what the backend must add.

**Submit carries the whole source.** author-capability is admitted with the source and its digest, beside the declaration the catalogue composes from it. The catalogue fills in mechanics only.

**The source scene** plays it on a capability already in the estate. It opens the analysis capability on its source and adds a second scenario that analyzes the company's peers, with its contracts in JSON Schema and one for-each step. A selection carries a validated analysis on to the peers, and is refused until it names an edge group. A field's schema is written with an exclusive maximum, a keyword the kernels don't admit yet, so it goes on the list of what the backend must add. A step names its own outcomes, and the change set goes to author-capability against the capability's retained DSL source, with its needs beside it.

**Everything the review counted can be authored**, guided or as JSON, all 30 constructs:

- the capability's namespace, its root scenario and whether the root ends it;
- several scenarios, transitions of every topology kind, edge groups, recurrence, dispatch and budget;
- the lane reordered (*Move it earlier*, *Move it later*, each step with the step that composes its request);
- operations of every kind with their own outcomes, bindings with an SEJ expression or a named transformation, and named transformations;
- event ports, checked as the compiler reads them;
- cross-language crossings (*Run its target in a language*);
- nested invocation of any capability, picked from the estate's whole catalogue (`data/catalogue-index.json`, 862 capabilities read by `scripts/catalogue-read.mjs`), with its paths in its configuration;
- contracts in the whole of JSON Schema, every contract id editable, the event's schema and each outcome's;
- an outcome selected by a comparison (equals, is not, more than, less than, includes, matches) or by any SEJ expression;
- a provider's entries per language with their programs, its credentials in any store, its host authority's overlays written on their own, and a port declared by hand.

**The guided expression editor.** SEJ, the expression language the kernels evaluate, is written in a guided editor (`js/sejed.js`). It opens on a step's expression (*Its expression*), on what selects an outcome, and on the source's named transformations (*Named transformations*, on *Its source*):

- **A tree of operators.** The expression is drawn as a tree. Pick a node, then its operator from the 48, grouped by what they do (values, collections, compare and count, control, text, encodings and digests, graphs and documents), each with what it does on hover. One outside the pure profile is marked *not pure*.
- **Members by their shape.** Each member is edited the way the kernels' evaluator reads it: an expression is a node of its own, a list or a map holds nodes, and the rest is written as it is. The shapes are read from the evaluator's own source (`data/kernel.json` `sej.operators[].reads`), so a new operator in the kernels arrives with its shape.
- **A preview, the kernels' way.** The expression runs on a sample input, built from the capability's own fields and editable, by `js/sej.js`, a port of the kernels' evaluator: absence is null, empty is false, equality and order hold only for plain values, arithmetic is exact, and a refusal is shown with its code. `scripts/kernel-read.mjs --check` runs the 64 vectors of `data/sej-vectors.json` through the kernels' evaluator and this one and requires the same answer for every operator, so the preview can't drift from what a run answers. A `call` runs the source's named transformation it names; a `document-select` needs a program's documents, which only the catalogue's trial has, so the preview refuses it as the kernels do without one.
- **What it finds.** An operator the kernels don't evaluate, a member an operator can't do without, or a call to no named transformation is refused. An operator outside the pure profile, and the profile's limits on depth and size, are noted. The named transformations a call reaches are listed.
- **The JSON beside it.** The whole expression as JSON, which can be typed too: the tree follows.

The source scene builds a named transformation with it: an object whose tickers are a map over the peers, each answering its ticker, previewed on three peers as `["YUM", "QSR", "WEN"]`.

## SEJ creates the circuit: the foundation every design shares

A capability is its SEJ. The expressions are written first, and the circuit is drawn from them: its inputs, its event, its operations, the slots and ports its calls go through, the providers bound to them and its outcomes. A circuit is never built first with its SEJ filled in after it. Every design that authors or changes a capability uses this foundation: circuit maintenance, API catalogue maintenance, the coding agent, Run Analysis and the Lifecycle of the capability foundation. None of them keeps SEJ code of its own.

The owner, 2026-12-10: “the scenes must illustrate that SEJ creates the circuits (in that order). Not circuits create the SEJ”. And: “SEJ+kernels is the magic behind the whole architecture. Everything is an effect of that architecture”. And: “This is the fractal of the entire engineering process. We've missed the mark if we're not obsessively showing this everywhere.” And: “we should have very few code files and mostly contracts that drive these design surfaces.”

**It starts from the capability's canonical feature spec.** Every capability has one, its providers included: the purpose and user story, the input, event and outcomes, the providers it calls, its scenarios with the fixtures that prove them, and its service levels, each SLI with its SLO (`contracts/feature-spec.draft.schema.json`, modelled on sfx-api's canonical features and the estate's FEATURE and SCENARIO definitions). It is written as Gherkin, in colour and in its structure. Everything is projected from it (`js/feature.js`):
- the circuit's topology and the first SEJ, scaffolded from it;
- the Gherkin feature file and the professional document, rendered by the app's own markdown renderer;
- the telemetry the capability emits: a span for the run and each step, a count of each outcome, each SLI bound to the signal it reads.

A change to the SEJ brings the spec back in step, and the telemetry with it, at the same step, shown in the strip. Clicking any part of the circuit reveals its piece of the spec beside its SEJ. Where the spec and the SEJ disagree, it is a finding wherever the capability is inspected. The owner, 2026-12-11: “This is essentially how the topology of the circuit is generated, and the initial SEJ is scaffolded. In fact, there is no drift.”

**Two contracts carry the SEJ.**

- **An SEJ source** (`contracts/sej-source.draft.schema.json`) is a capability as its expressions:
  - its id, revision, intent and the shape it's drawn in;
  - its inputs (`given`);
  - its steps, each an expression: the request a call hands its provider, or a value worked out. A call can run once for each item of a list (`each`, the name it reads an item by, its `limit`). A step that asks a model holds its `role`: the model the role selects, what it is told and the schema its answer must hold. A step the estate keeps as a statement holds it as written (`statement`: its language and text), so a source is the whole circuit;
  - its outcomes, each with the expression that selects it;
  - its named transformations (`named`), which any step reaches with `call`;
  - where it goes on after an outcome (`continues`): the later scenario it starts, a source of its own drawn as a circuit of its own (opened from the outcome's mark, its lens a scenario of its root), and the edge group its selection is in;
  - the contracts of the providers it calls (`providers`: what each takes and answers, as the catalogue declares them), and what it hands back itself (`answer`);
  - its fixtures (`examples`): the inputs, the answer each provider would give for each call, and how the run must end (`expect`: an outcome, or caught at a step's request or answer).

  A step that calls a capability names it as its provider. A call kept in the estate with no request expression of its own names its provider and holds no expression, and nothing is invented for it.
- **An SEJ edit** (`contracts/sej-edit.draft.schema.json`) is what one step of a scene does to the SEJ on the screen, as data. It is one of:
  - `create` a source whole;
  - `scaffold` a new one's first body;
  - add or replace an input (`given`), a `step`, an `outcome`, a named transformation (`named`), a continuation (`continues`), a provider's contracts (`provider`) or a fixture (`example`), or write what it hands back (`answer`);
  - `change` one member, by a pointer made of names (`/steps/<name>/expression/…`, `/steps/<name>/role/selection`, `/continues/<outcome>/group`, `/examples/<label>/answers/…`);
  - `remove` a part;
  - `bind` a call to another capability as its provider;
  - `drop` a source from the screen.

  A scene's beat carries its edits, and the engine applies them. So every step that builds or updates a circuit shows its transformation, before and after, with no code in the scene.

**How the circuit is drawn from the SEJ** is data too, in `data/sej.json` (contract `contracts/sej.draft.schema.json`):

- `derives`: the ports, the slots, the step templates a call becomes, the request's suffix and what a request composes.
- `derives.shapes`: the circuit shapes a source names.
  - With no shape, a call is the request composed on one slot and sent from the next.
  - `command`: a catalogue capability, as the catalogue's templates and the estate's own circuits draw one. A step named `prepare` composes the request with its target, namespace, scenario and input type. The call goes through `generic-capability-invocation` on the platform's port.
  - `author`: the catalogue's authoring, as its template draws it. Each call's request is composed by a step named for it (`compile` for the composer), carrying its target and namespace.
- `holders` and `reveals`: where each part's SEJ is held in a declaration, so that clicking any part of a circuit reveals its own expression.
- `strip`: the words and lines of the strip that shows a step's transformation, among them what it drew (a new input, a new step on its slot, a provider bound through its port onto a slot, a new provider, a new outcome).
- `scaffolds`: the actions that start a capability scaffolded in SEJ.
- `authors`: the scenes whose every beat carries its edits.

**A few pure functions do the rest.** Every design calls these, and none writes its own:

| Function | What it does |
|---|---|
| `js/from-sej.js` `circuitDocOfSej(source, {derives, namespace})` | Resolves a source into its circuit document: inputs, event, operations, slots, provider bindings and outcomes, in the source's shape |
| `scaffoldSej(spec)` | A new capability's first body, from its inputs and the calls it makes (each call's request composed from the fields its provider takes), so most of the work is done before a person types (the owner, 2026-12-10: “when a new capability is first created, it is scaffolded in SEJ so that most of the work is done for it's initial body of SEJ”) |
| `fixtureRunOf(source, fixture, {world})` | A capability tested on a fixture, virtually: the circuit runs on the fixture's inputs with every provider mocked by the answer the fixture gives. Each request a step composes is held to what its provider takes, and the run stops there when it breaks it, so the provider is never called. Each mocked answer is held to what that provider answers. Then the outcome, against the one the fixture expects |
| `js/feature.js` `gherkinOf(spec)`, `featureOfGherkin(text)`, `formatGherkin(text)`, `structureOfGherkin(text)` | The spec as its Gherkin feature file and back, kept in its structure (each keyword at its indent, tables aligned), with the outline the editor draws beside it |
| `scaffoldOfFeature(spec)`, `undecidedOf(spec, src)` | The first SEJ scaffolded from the spec (then `scaffoldSej`); a `feature` edit on a new source does both |
| `featureOfSource(spec, src)` | The spec back in step with the SEJ, after every SEJ edit (`applySejEdits`) |
| `telemetryOf(spec, src)`, `documentOf(spec, src, W)` | The telemetry it emits, and the document projected from it |
| `specOfPart(spec, part)` | A part's piece of the spec, for the click that reveals it beside its SEJ (`linkedRevealHtmlOf` in `js/sej-strip.js`) |
| `featureFindingsOf(spec, src, {runs, specs})` | Where the spec and the SEJ disagree, each on the part of the circuit it sits on, its level `data/sej.json` `feature.rules` |
| `bindAsProvider(doc, step, providerDoc)` | Binds a capability as the provider of another's step, through its port into that step's slot: the fractal |
| `applySejEdits(world, edits)` | Applies a beat's edits to the sources on the screen |
| `readsOf(expression)` | What an expression reads: the inputs and the earlier steps it depends on, which the circuit's wires draw |
| `js/sej-strip.js` `stripOfWorld(before, after)`, `stripOfSources`, `stripOfPairs` | What a step did: each changed expression before and after, previewed on the example, and what it drew |
| `stripHtmlOf(view, {paint})` | The strip drawn, every expression and value in colour by the app's one editor renderer |
| `fixtureHtmlOf(run, {paint, icon})` | A fixture run drawn: its inputs, each request with its contract held or broken, each mocked answer marked as mocked, and the outcome against the one expected, every value in colour, its glyphs `data/sej.json` `fixture.glyphs` |
| `revealOfDoc(doc, part)` | A circuit part's own SEJ, for the popup a click opens |
| `workedOf(source, example)` | Every step worked out on an example, so an outcome's preview sees the steps it reads |
| `js/sej.js` `preview(expression, scope)` | An expression evaluated the kernels' way, held to their evaluator by `data/sej-vectors.json` |

**In circuit maintenance's scenes:**

- **A new capability starts scaffolded** (*New capability*): its inputs and its first call are named, and `scaffoldSej` writes the request.
- **Every beat of SEJ, Compose, Kernels, Agent and the four providers' scaffolds carries its edits.** `scripts/sej-edits.mjs` writes them from what each beat's own actions make. `scripts/check.mjs` holds the sources the engine keeps after every beat equal to `applySejEdits` of the edits, and holds every action that changes the estate to a strip that shows it.
- **A call to a capability** is a `step` and then a `bind`, so the bind is shown as its own transformation.

**Fixtures test the circuit virtually.** A capability's fixtures are part of its SEJ. Running them runs the circuit with every provider mocked, external ones included, so the data contracts and payloads are tested before anything runs for real: a payload that breaks its provider's contract is caught at the port, and the provider is never called. The owner, 2026-12-11: “Fixtures are powerful because it enables virtualized testing of the data contracts, even for mocking external providers to ensure the circuit executes on the write contract and payloads.”

A fixture run passes what the estate passes. Some calls send the run's carrier instead of a request they write, for example a promoted composition's calls. The estate's binding declares this with `requestPath`, `resultMode: "replace-carrier"` and an optional `resultPath`. `js/dock.js` `sourceOfCircuit` reads that binding into the step's `carrier`, and `fixtureRunOf` carries the value along: the input first, then each answer, which replaces the carrier or is bound into it. So each mocked answer is what the next call is sent. An input the capability may be given without carries `required: false`, and its Gherkin type cell reads `string (optional)`. What the capability takes, as a provider's request contract and as its MCP tool's input schema, requires only the other inputs. API catalogue's `run-in-sandbox`, for example, takes either its module inputs or its repository inputs.

**Personal and health data are declared and kept from models.** An input's schema says what the input holds with `x-classification` (public, internal, pii or phi), in both the source and the spec. It also says how the input is redacted with `x-redact`: `digest` (the default) sends an identifier as its sha256; `mask` masks the `x-redact-classes` (email, phone, name) inside free text. The engine's contracts declare these words. When a model step reads a pii or phi input outside `sha256` or `redact`, the step raises the finding `classified-to-model`, and it blocks. The repair `redact` (`js/repair.js`) wraps each such read as the schema says. `redact` is not a kernel operator yet. The engine declares it once, in `js/operators.js`, so every preview and fixture run evaluates it the same way. The kernels evaluating it is a need, recorded in API catalogue's `data/security.json`, whose vault scenes show the rest: a secret's value is the person's, and a model or agent only ever sees its reference.

**The kernels in the circuit.** Every provider runs on a kernel: the one its profile names, otherwise the run's own kernel through the generic capability invocation (Node unless the run names another; `js/layout.js` `kernelOfProvider`, the rule `fixtureRunOf`'s resolution follows too). Every circuit, in every view and every scene, draws a runtime kernel for each language its providers run on, above them, each with its language's mark from the infographic layer's retained artwork (Node, Python, Java, C#), and wires each provider to its kernel (`data/kernels.json`). The run's dot goes from a provider into its kernel and back, with the profile read, the entry resolved, the code loaded by its digest and the answer the code returned. The Kernels scene authors one capability whose four providers run in Node, C#, Java and Python. A provider whose port declares its entries' language gets a profile for it (`js/layout.js` `kernelsOf`); a provider with no profile, as every estate provider is today, stands under Node, which is where the estate runs it, and its lens says “Runs on” with a link to the kernel. `scripts/check.mjs` holds that every provider of every circuit has exactly one wire to its kernel, and that the kernel's mark is drawn. The owner, 2026-12-10: “Show a circuit that has a provider for each language (Node, Python, Java, and C#), and how each runtime kernel resolves them during execution of the circuit.” And: “make sure we use the language icons for each kernel (we have the inventory).” The owner, 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.”

**Tools:**

- `node designs/circuit-maintenance/scripts/sej-try.mjs '<expression>' '<scope>' '<expected>'` previews one expression the kernels' way.
- `node designs/circuit-maintenance/scripts/from-sej-try.mjs [<source.json>]` resolves a source into its circuit and prints it. Add `--edits <file>` to apply a list of edits first. With `--feature <file.feature>` it starts from a spec: reads it, round-trips it, scaffolds the SEJ, draws the circuit and prints the telemetry, the findings and the document.
- `node designs/circuit-maintenance/scripts/sej-edits.mjs [scene …]` writes the beats' edits into the scenes `data/sej.json` names in `authors`.

**What sfx-platform builds from it:** the two contracts, `data/sej.json` and these functions, written into its own source as its console's SEJ engine. Its scenes' tests are driven by the same contracts. Nothing in sfx-platform reads from sfx-website (rule 8).

## A capability's circuit is its whole scenario graph

A circuit draws one scenario. A capability is all of them: the root and every scenario its current version lists, every scenario one of their steps runs, joined by those steps and by its transitions. The owner, 2026-12-11: “the design needs to clear close out any ambiguity on how to address repairs, discrepancies with capabilities, etc.” So nothing reads one scenario as the capability, and a UI/UX contract never marks a step it can't find as run.

- **Read whole.** `scripts/graph.mjs <capability>` reads the graph from the estate database (SELECT only) into `data/graphs/<capability>.json` (`contracts/graph.draft.schema.json`): each scenario by its digest, whether the capability lists it or only a step runs it, its outcome contract and declared outcomes, its operations by its execution authority's digest, the transitions, and the capability's UI/UX contract by its digest. `--scaffold` writes a first SEJ for each scenario that has none; after that the SEJ is the design's own (`sej`), one source per scenario with its fixtures.
- **SEJ creates every scenario's circuit.** The edit verb `graph` (a scene's `start.settled`) lays the capability out from that SEJ: each scenario a circuit of its own keyed by its id, drawn as the estate keeps it, one operation per declared operation (`circuitDocOfSej` with `estate: true`); the root is the capability's own circuit, and each model role moves to the scenario that holds its steps.
- **Drawn whole.** *Its scenarios*, on the capability or any of its scenarios, opens the graph beneath the circuit: every scenario a chip holding its own blueprint (the engine's own drawing), in columns by how far it is from where nothing leads in, an arrow for each step that runs a scenario (violet, dashed) and each transition (a recurrence dotted), the open one lit. A chip opens its scenario's circuit. Its UI/UX contract lines up against the whole graph with no run. A fixture run lights every scenario it passed through, at the outcome it reached, and *Run every scenario's fixtures* holds each one.
- **Clicking any part** reveals its piece of the spec (the scenario's own Given, When and Then) beside its SEJ, linked, as every circuit does.
- **Every circuit names its scenario.** Its boundary, its lens, its crumb, the run's chip in the estate and the dock's chips say which scenario it draws and, where its capability has more, how many (`data/capability-scenarios.json`, `scripts/graph.mjs --index`): OV3's kept circuit is `request-capability-from-objective-v3-turn`, one of nine. The *stages* icon names them all in its popup and opens the whole graph one click away, the scenario lit, or in the kept run every scenario it passed through (root, turn, finish).

How each kind of operation is read, and its route:

| Kind | In the kernels | In SEJ | Read from | Route |
|---|---|---|---|---|
| `invoke-port` | a call through a port to its provider | a step that names its `provider` (the port's configured provider, else its platform), its request when it writes one | the port's platform and provider | read: the published scenario read |
| `invoke-scenario` | the kernel enters another scenario | a step that `runs` that scenario; a fixture executes it nested, never mocked, through the same kernel | `targetScenarioId` | read: the scenario read publishes it, and the reader keeps it |
| `for-each` | the body run once for each element of a collection, bounded | one each-step: `each` the collection, `as` the element, the provider call the body, `limit` the bound | its execution authority: collection, element paths, body, provider, bound | a read the API catalogue declares first (`operations-whole-read` in `data/needs.json`), landed as a new catalogue generation; then the reader reads it |
| `project-state` | a projection of the run's state | a value step | its execution authority | the same declared read |

Viewing never admits a run, so drawing a graph can't admit the estate's read-capability-authority for each capability: what the published read lacks is declared by the catalogue first, then read.

## The ontology review, on the circuits

This design replaces the ontology maintenance design. Its eleven screens are gone, and what each one maintained is reached narrow and deep from the review:

- **Ontology review** (a view beside In the estate) lays out every check the review of 2026-12-05 found, by its level: identity, affordance, scenario, execution and physical. Each check is a card holding the circuit it is repaired on, as a thumbnail, and how many more circuits it stands on. The lens beneath holds the review's figures as tiles: 862 catalogue entries, 62 of 68 declarations sampled, 20 checks that found something, the status words, the domains, the topology and the quality trend. Opening a card lights it, and its lens shows what it found and every circuit where it is repaired. Each of those circuits opens at the part the repair lands on.
- **The circuit's own rules stand for the review's checks.** A rule in `data/checks.json` names the level it checks and the review check it stands for (`review`). So the badge on a part is the review's finding, and the lens's editor is its repair. A check is shown cleared on a circuit only when a rule that stands for it found it as the circuit was read and finds it no longer.
- **Trace its levels** opens the circuit's findings at each of the five levels, the review's own beside them.
- **Around it** shows the capabilities that call this one on the left and those it calls on the right, each a chip holding its own circuit and opening it.
- **Its versions** shows every version declared in the family, in order, with gaps marked. Pick two to compare them field by field. Reconcile the versions marks this one as its own capability, a version of the family, or retired.
- **The change set** lists the review findings it clears. For each one, Keep it from coming back warns or blocks when a later change would bring it back.

| It was | The owner's example | It is now |
|---|---|---|
| Findings and repair queue | [image](reference/ontology/ontology-findings-and-repair-queue.png) | The Ontology review and its lens |
| Semantic graph | [image](reference/ontology/ontology-explorer-semantic-graph.png) | Around it |
| Relationships | none | Around it, and the Called by tile |
| Repair declaration | [image](reference/ontology/repair-declaration-scenario-editor.png) | The scenario circuit blueprint, its lens and its editors |
| Semantic consistency | [image](reference/ontology/trace-semantic-consistency-across-levels.png) | Trace its levels |
| Classification manager | [image](reference/ontology/sidefx-ontology-classification-manager.png) | The Domain tile, and Place it in a domain |
| Provider identity | [image](reference/ontology/resolve-missing-provider-identity.png) | A provider's tiles, Give it a role, and Resolve its identity |
| Outcome vocabulary | [image](reference/ontology/outcome-vocabulary-classification-review.png) | An outcome's Vocabulary tile, and Use a controlled word |
| Reconcile capability versions | [image](reference/ontology/reconcile-capability-versions-in-ontology.png) | Its versions, and Reconcile the versions |
| Quality trends | [image](reference/ontology/ontology-quality-trends-dashboard.png) | The Quality trend tile on the review |
| Change set review | [image](reference/ontology/declaration-change-set-review-dashboard.png) | The change set, and Keep it from coming back |

The review's documents (`data/review`) are laid out by `scripts/review.mjs` from a kept read of the estate, which `scripts/review-read.mjs` takes outside the repository. Each document holds ids, values and states, never a declaration copied whole. The earlier reviews the trend counts (`data/review/history.json`) are illustrative: they are your example, not reviews that were read, and the chart says so.

## The MCP catalogue, and how a model chooses its tools

**MCP catalogue** is a view beside the ontology review. It is drawn from the estate (model 34), read by `scripts/mcp-read.mjs`:

- **Its circuits** stand on top as chips: `read-mcp-catalog`, `connect-mcp-server` and `call-mcp-tool`. Each opens its own blueprint.
- **The registry** runs from search to verified, each stage a chip with its count: 7 search profiles, 99 listings, 57 analyses, 21 surfaces, 2 connections, 2 scenarios and 2 verified tools.
- **Each connected server** is a box with a pip for every tool it listed: two weather servers, 6 and 10 tools. A pip's glyph says whether a scenario verified the tool, one is declared and not yet run, or none is. A flag marks a finding.
- **The estate's own tooling** is 290 capabilities, a dot each, grouped by verb. The five objective orchestrators are held back, so 285 are offered. Trying an objective lights the dots it ranks first.
- **The models** row is the chain an objective takes: the objective, the selection role that chooses, the call, and the servers it reaches.

Every part opens its lens beneath, with its repairs:

- A server's text stored mis-decoded is **read again as UTF-8**, before and after side by side.
- A tool with no scenario gets **a scenario that verifies it**: given the connection, when it is asked, then what it answers.
- An estate tool gets **example inquiries** and **keywords**.
- A tool is **called through its circuit**, `call-mcp-tool`, with the staged changes.

**How a model chooses** is set on its role, in `data/models.json` (`tools`):

- `from`: the whole catalogue, or only the tools granted to it.
- `servers`: the connected servers whose tools are named to the model.
- `verified`: offer only the tools a scenario verifies.
- `rank`: by relevance to the objective, or by ID.
- `page`: how many tools one turn offers.

**Try an objective** shows what the role offers for it: the words it reads, the tools matched first, the page they land on and the server tools it reaches. Its rule is the estate's own:

- the objective lower-cased and split at anything that is not a letter or digit;
- words of two characters or more, with a trailing s dropped from a word of four or more;
- a tool matches on its keywords and the words of its ID;
- tools ranked by how many words matched, then by ID.

The ranking shortens the first page; it grants and denies nothing. Its findings sit on the parts as on any circuit: garbled text, a tool no scenario verifies, an estate tool with no example inquiries, a role that does not rank, and a role granted no tools at all (which blocks).

## The experience, composed from inputs, events and outcomes

A capability is a microservice, and its experience is the microfrontend that calls it. Its UI/UX contract describes that page, part by part, from the circuit:

- **Inputs (Given): the form.** One input for each field, with a label, a control chosen by the field's type, an example in the box and a line of help.
- **Events (When): what the page shows while the capability runs.**
  - The request: what the page says the moment it is submitted, and the inputs it repeats back.
  - A view for each step: its beat from the experience vocabulary (analyze, write, check, hand off and the rest), its words while it works, once it is done and if it fails, and what it shows.
  - A step that only feeds the next one (a statement, or a model role's other steps) is folded into that step.
  - The card stands in stages, one for each step that stands on its own. A stage lights as its step runs.
  - Under the stages, the panels each step shows: a chart (gauge, radar, meters, bars, dots, bridge, funnel, rings, range, diverge, donut or waffle) with its figures as a table, sections of a document, a table, or a few facts. Small values (a score, a grade, the model) stand beside the step.
  - A region of sources: the capabilities the run reached beneath the one a step invokes, each a tile with its time and the end it reached, and panels that read what those sources answered.
- **Outcomes (Then): how it ends.** A view for each outcome and one for an ending no outcome names. Each has a tone, its words, the values it shows and what it offers next (change the input, try again, copy, open, download).

The words can name an input: `{ticker}` reads MCD when the page runs. Anywhere else it is drawn as ‹ticker›.

**Composing it.**
- Compose it from the circuit first: the form, a view for each event, its stages and a view for each ending.
- **Show panels** on a step, an ending or the sources region offers the panels the estate's kept UI/UX contracts already draw from what that answer carries, here the executive financial report's. Pick one and it shows at once with the kept run's figures. Change how it is drawn (only the charts that fit its figures are offered), its label, and whether it runs across the page. A value no kept contract draws, such as how sure the grounding check is, is written by hand: label, pointer and kind.
- **Gather its sources** picks which of the capabilities reached beneath the step stand in the region. Then change any part on the page itself: every part of the page is a link to its editor, which opens beside that part, lit, and changes as you type.
- Select a field, the event, a step or an outcome on the circuit, and its view lights on the page below.
- The checks keep the page and the circuit in line. They find a field that is not on the form, a request or a step that shows nothing, and an outcome with no view. Removing a part takes its view with it.

**The page and the capability.**
- The page calls the capability through the run calls the API already has:
  - `POST /sfx/v1/runs` admits the run;
  - `GET /sfx/v1/runs/{runId}/events/stream` streams its events;
  - `GET /sfx/v1/runs/{runId}/output` returns the outcome.

  Hover a call to see what it carries, such as the admission's envelope with the form's input.
- **Run it** plays the run through the page. The form posts, each step's view moves with the dot, its stage lights, its panels and the sources it consulted fill once it is done, and the run ends on the outcome view it reached.

**The backend serves the frontend.** The capability's output is shaped to carry what its page draws: its analysis (score, grade and the analysis document) and its explanation (the document, the model and what it wrote). The preview reads those from a kept run through binds (`data/experience.json` `preview`): each says where the run kept what the output would carry at a pointer, and which step's answer carries it. The new capability has no run of its own, so the preview shows the commentary the report's model wrote in that run in place of its explanation, and the bind says so. A pointer no bind reaches (the grounding's probability) is drawn unread.

**Where it goes.** The declaration is the estate's. The UI/UX contract is presentation data in the API's declarative catalogue, published by its digest and admitted beside the capability. The platform finds it with the capability and draws it with the components it already has, so nothing is deployed. The change set groups each capability's changes by where they go, and Submit sends each group there.

**What it uses.**
- The capability experience's vocabulary (components, beats, values, tones, charts and statuses), its stylesheet, and its chart and document engines (`scripts/chart.mjs`, `scripts/document.mjs`), all by reference (`designs/capability-experience`). The page loads the engines when it starts. Nothing of them is copied here.
- The executive financial report's UI/UX contract, by reference, for the panels it offers.
- This design's extension of it, `data/experience.json`: the controls, value kinds and offers, how a contract is derived, the request envelope, the run calls and the two places changes go.

This extension, and an entry in the API's catalogue that keeps and publishes each UI/UX contract by its digest, are on the list of what the backend must add (*The UI/UX contract, extended* and *A UI/UX contract entry*). sfx-platform already draws the report's experience this way from its own contracts; in its own source it draws any composed contract the catalogue publishes, and fills panels while the run streams from the output's figures as each source returns. No sfx-api operation is added (rule 2).

## Providers, created from scratch and kept up

**Providers** is a view beside the MCP catalogue: everything the estate runs on, a row for each kind. The kinds are the provider registry's binding archetypes, in `data/providers.json`:

- **Models**, a hosted model asked through `ask-model` in the dialect it speaks, one row of `sidefx:model-providers`;
- **Web scrapers**, a program that reads pages, run by a process host on the nodes behind the API;
- **Libraries**, run in process in their language's runtime, from a C# or Python kernel;
- **Services** the estate runs itself, an image on the cluster that describes its own API;
- **Cloud services**, a Google Cloud API called through the cloud's client library, signed in as the workload;
- **The estate's own**: its HTTP and SQL Server clients, its database, its vault and OpenTofu, as the kept catalogue lists them.

Each provider is a card with a pip for every port it implements, the pip's glyph its standing: verified, declared and not run, no scenario yet, or as the catalogue lists it. A flag marks a finding. The last chip of each row starts a new one.

**Created from scratch**, a new provider's card says what it lacks as findings, and each finding opens the editor that fills it:

- **its source**: the endpoint, package, image or API, and the release it is pinned to. Reading it shows what its registry answers: its releases, the models it answers with, the lock its closure resolves, the settings it takes and the operations it offers;
- **how it signs in**: a reference the host vault keeps (the secret never enters a run), the workload's own Google identity (no secret at all), or nothing, for one that runs in process or inside the cluster;
- **its settings**, such as the longest a browser waits for a page, or the bucket each cluster reads;
- **an operation** its source offers, which becomes a port: the mechanic a circuit's slot binds, with its input, its answer, how it ends and what it refuses. A model's dialect gives it its one port, a call through `ask-model`;
- **a scenario** that verifies the port, run by the catalogue's `verify`. Its verdict is evidence, kept where it is kept, so it is not a change to submit;
- **its entry in each language it runs in**, for a provider that runs inside a kernel (a browser, a library, a cloud client). The entry is in the kernels' own shape: node and python name a module and an export, C# a type, method and assembly, and Java a type with a method or export, with an optional factory. Its one operation is a program: parameters from the input, the binding's configuration or a credential, then member calls that bind what they return, release it after and await it where the language does, then a result. Each source stages a starting program for the languages its library ships in, written against the library's real calls: Playwright in Node, Python and Java, NumPy Financial in Python, and Cloud Storage in Node, Python and Java. The editor holds the entry as JSON and checks it the way that language's resolver reads it (`entryFindingsOf`, from `data/kernel.json` `languages`, `program` and `differences`). Where a language's kernel doesn't resolve something yet, the entry is still saved, and the need goes on the list of what the backend must add: C# refusing a bare call, only Java taking `static Class.method`, Node and Python constructing only their own export, only path, literal, array and join as an argument, and only an entry's first operation running. A program that's written wrong, a call to nothing it bound or a result it never binds, is refused. Every credential store is offered to every kind, a data source's connection and an external binding among them. *Its host authority* writes overlay bindings, declared providers and scheduler providers on their own, and *Declare a port by hand* adds any operation the source doesn't offer. A model, asked through `ask-model`, and a service, called over HTTP, have no entry of their own;
- **the circuit that exposes it**, scaffolded whole: one step on the port, bound by a typed reference to the provider's dependency; an input field for each of the port's, with its schema; an outcome for each way it ends and each refusal, each selected by the status the port answers; a result that carries every member of its answer; and its three inquiries. The circuit opens once it is made, to run.

**Kept up**, *Check it now* reads what changed since it was declared, and each change is a finding with its repair: a refused credential (it blocks: a role that selects the provider answers its call refused, so a run shows it), a newer release, pages slower than its wait, a setting the estate now needs, an API whose new release adds to an answer, and runs that ended in a way no outcome names. A change to what a provider is pinned to sets its ports' verdicts aside until they are verified again.

**A provider is its pin chain.** Every change to one is staged under the provider and authored by the catalogue's author-provider, which composes its whole chain, in order, each level against its expected digest (`data/authoring.json` `chain`):

1. its dependency, what it runs, pinned to its release and lock;
2. its mechanics;
3. its entries, one for each port in each language it runs in, which is how the kernels resolve it;
4. its identity and `sda-provider-profile.v2` profile, the estate's own pin, whose digest the catalogue mints. No kernel resolves a provider through it;
5. its role and label;
6. its host registry entry: its entries declared in the host's provider authority, with an overlay binding routing each port's mechanic to its entry in each language;
7. its ports with their provider, endpoint and credential authorities;
8. its data source (a provider that reads a database);
9. its slots and bindings;
10. its model lane (a model provider).

*Its pin chain* on the provider's lens shows each level, whole or what it lacks. A release pinned moves its dependency and every level that pins on it. In the scraper scene, raising the wait and pinning Playwright 1.57.0 re-pin seven of the browser's eight levels and leave its mechanics as they were. *Its host authority*, on the provider's lens, shows what its entries declare. A provider change that leaves a blocking finding on the provider holds the set back. A circuit it scaffolds goes to author-capability beside it, and a role swapped to a new model provider is a change to that role's capability. An MCP server's connection and its tools are authored as the provider the server is; an estate tool's inquiries and keywords are its capability's.

## The authoring agent, from a description to a capability

Someone asks to run a capability the catalogue doesn't have. They describe it, the agent specifies its scenario circuit blueprint, they approve it, and the agent builds it on the workbench for them to run and experience. The design simulates all of it: no model is called and no run admitted (the owner, 2026-12-08: “Demonstration doesn't mean live runs from your perspective. The backend team will take care of making sure the agent harness works properly.”). What the agent says, the description it's given, what it takes from it, its drafts and the answers its runs get are the design's own data, `data/agent/sessions/assess-dividend-safety.json` (`contracts/agent-session.draft.schema.json`), with the description beside it (`data/agent/descriptions/`, written in ChatGPT's manner for the demonstration, not taken from ChatGPT).

**What the person does.** It's SideFX's own coding assistant: it authors SEJ, estate rows and capabilities instead of code, and adds the visual experience and the alignment with the person. So it works the way Claude Code, Codex, OpenCode or Copilot work: the person watches the agent do the work while it reports what it's thinking and which task it's on, and steps in only to align it. In the scene the person asks to run it, gives the description, approves the blueprint, asks in the chat for one change to the experience, approves the experience, and runs the result: 9 clicks in all. The agent never works the person's controls. (The owner, 2026-12-08: “The user is not doing a bunch of clicking. The user is literally looking at the model do the work as the model is reporting status of it's thinking and it's working tasks.” And: “We're building a built-in coding assistant inside of SideFX. But instead of writing code, it's authoring SEJ, database rows, capabilities in the estate, and providing the visual experience and alignment with the user.”)

**From the request to the blueprint** (*Authoring agent*, `prototype.html?view=agent`, `js/agentview.js`). The conversation sits beside the agent's work, with a rail of its stages above both: ask, describe, read, settle, reuse, blueprint, build.

- **Ask.** The agent searches the catalogue's 862 capabilities and shows the three closest, each with its match, what it gives and what it lacks (picking one draws its blueprint on the canvas). Nothing does it, so it asks for a description in the same reply, and the box becomes the description's.
- **Describe.** The person pastes the description from ChatGPT (the paste chip names where it came from) and sends it. The description asks for the peers too, in its own words: “Check the peers: if the verdict is Watch or At risk and peers were given, run the same dividend safety check on each peer ticker (at most 10)”.
- **The agent's turns.** Each turn adds a card of its work, the newest open and the earlier ones folded to a line, every one there to open:
  - *Read your description*: the description with every passage it took something from marked by kind, and what it took, grouped; picking either lights the part of the blueprint it became;
  - *Settled what it left open*: four answers, each with why, among them leaving out the period (the statements reader only reads annual statements);
  - *Chose what to reuse*: each step and what does it, from the catalogue (the others that could, in its popup), worked out by an expression, or asked of a model;
  - *Wrote the blueprint*: the agent's specification (`contracts/specification.draft.schema.json`), laid out with the engine's own edits (`js/agent.js` `layoutOf`) and drawn on the canvas by the workbench's own drawing. Its tiles are the given, the event, the outcomes, the experience, its source's second scenario and what each run calls; every part traces back to the line it came from, or says the agent added it.
- **What the blueprint holds, to open.** Its feature in Gherkin (eight scenarios, one for each way it ends), its provider bindings (each step, its kind, its provider and what its request is composed from), what the agent settled (each answer there to change), and its experience as a person will see it. The person approves, and needn't open any of them.

**The agent at work.** From approval on, the agent takes its turns (a scene's `turn`, the only thing an agent's beat does besides wait; the design check refuses an agent's beat that presses, types or hovers). Each turn is the next piece of its first unfinished task, done with the engine's own edits or the workbench's own operations, and the workbench follows it: the part it touched lit on the canvas and opened in the lens, the guided editor with its SEJ tried on the example, the run, the source, the MCP catalogue's selection role, the change set (`js/agentview.js` `buildTurn`). Most of the build is the approved blueprint laid out, group by group, with the edits `layoutOf` makes for it (`js/agent.js`); what the blueprint doesn't lay out by itself is the session's `build`: each step's SEJ in the order it was tried, with what its check on the example found, the members of the later scenario's source with what the kernels said, and the objective it checks the offer to models with.

Its panel docks beside the workbench, as a coding assistant's transcript (`agentDockOf`):

- **Tasks**, its todo list (`tasksOf`), each worked out from the state, done in the past tense, the current one in the present with how far it has got, the rest to do: create the capability, its input fields, its operations, its provider bindings; write the SEJ, each checked on the example; create the outcomes; carry the result; write its words; generate the input and outcome experience; run it on the description's example (ticker MCD); the person's approval of the experience; write the source for the peers; check the offer to models; author it through the catalogue.
- **Working**: what the latest turn found (the first SEJ's free cash flow of $13.10B, more than the $10.05B made from operations; the kernels refusing a transition with no edge group) and the calls it made, `add operation work-ratios`, `sej.run work-ratios on ticker MCD`, `source.set transitions`, `mcp.try objective-selection`, `catalogue.author`.
- **The experience, for approval.** Once it has run the example it shows the run's own view, the form filled in and the outcome view with its figures, asks for approval, and offers two ways to change it: describe the change in the chat, or *Configure it yourself* (the experience's own editor).
- **Components it makes.** When nothing in the library draws what the person describes, the agent makes a component (`contracts/component.draft.schema.json`): a recipe of the grammar's parts (a badge coloured by its word, a scale cut into bands with a marker, a line of words), each reading the run's result by a pointer, drawn by one renderer for every component (`js/components.js`). It's data, never code, and it travels with the capability's UI/UX contract. In the scene the person asks for the verdict as a gauge against the description's lines, and the agent makes `dividend-cover-gauge`, places it on the safe, watch and at risk views, carries the two raw figures its markers need, and runs the example again.
- **The chat**, open the whole time, for anything a person can do on the workbench: a field, a step, an outcome, the experience or a new component. The design keeps one request in its session (`requests`); the product answers whatever the person asks.
- the checks its loop answers (`findingsOf`, the design's own), until every check holds, and at the end *Run it*, which opens the capability's run.

**Simulated runs.** A capability a session built runs on the session's answers for the input typed (`js/agentview.js` `simulatedRunOf`): each step that calls a capability or a model is answered as the session says, and everything else is worked out by the circuit's own expressions, the way the kernels run them (`js/agent.js` `runBuilt`). So the figures the experience shows are the expressions' own: McDonald's comes out WATCH (payout 58.5%, free cash flow of $7.00B covering the dividend 1.39 times), and Microsoft SAFE (23.6%, $71.61B, 2.97 times). The statements are simulated figures of the right size, not either company's filings.

**What the product needs from the backend for it:** decimal arithmetic in the kernels (the agent works in whole basis points because SEJ takes safe integers only), and every JSON Schema keyword in contract admission (the peers' verdicts use `propertyNames`). Both are on the needs list. The agent loop itself lives in the consumer (AGENTS.md rule 20), and the backend team makes it work; the design shows what it does.

## The repair agent, on every screen

The agent sits one press away in the top bar (`top:agent`) on every view. It finds where a capability's feature spec and its SEJ disagree, and where a circuit check fails, and repairs each the way a person would, on the same screens. Every repair is proved before it is offered (`js/repair.js` `proveRepair`: the finding clears, nothing new is raised, the fixtures end as they did). The person approves a pattern, never one repair at a time; a stable pattern (`data/repairs.json` `stable`) can go on autopilot, which keeps a digest and returns only exceptions. A repair the person settles is kept as an example (`learned`), and the next draft of the same rule is written from it and cites it. Scenes: `repair` (one capability, watched) and `repair-estate` (the whole estate, from the ontology review's spec and SEJ row).

### Declaration findings, their routes, and where a repair lands

Spec-against-SEJ findings are one kind; the other is what a declaration itself lacks. *Repair across the estate* sweeps **both designations** a capability can live in: the estate database's (read through `/workspace/circuits`: 761 capabilities in `sidefx:capabilities`, 106 in `sidefx:platform-capabilities`) and the API catalogue's (read through `/workspace/host-catalog/active`: generation 54, 60 capabilities, 39 routes). Only `read-api-estate-scopes` is in both. Every operation is either placed by its kind (an invoke-port by its port's platform, an invoke-scenario nested, a for-each, a project-state) or is a finding of a class, and each class (`data/repairs.json` `classes`) has **one route**, its words and what it lands as kept there as data:

| Class | What the estate holds | Route | Lands as |
|---|---|---|---|
| `boundary-unpublished` | 106 platform capabilities, each a provider's platform implementation registered as a capability (no scenario event, input or outcome; no port or contract behind it); 7 in `sidefx:capabilities` naming an input contract or execution authority never resolved | author: `author-capability` composes the boundary from the capability's feature spec | stored by the estate in its own designation |
| `scenario-call-unread` | 500 invoke-scenario steps whose read drops the target | read: the scenario read publishes `targetScenarioId`, sfx-platform's reader keeps it | nothing in either designation |
| `graph-partial` | 136 capabilities listing several scenarios (up to 30) | read: every scenario listed is read | nothing in either designation |
| `operation-unread` | 21 for-each and 3 project-state steps, read only by id and position | author, in the catalogue: a read the host serves publishes operations whole (need `operations-whole-read`), composing the estate's read-capability-authority as its provider so viewing admits nothing; then read | a new catalogue generation |
| `operation-unbound` | no current capability; 28 invoke-ports in 14 execution authorities no current scenario runs | author: `author-capability` binds the call to the provider its spec names | stored by the estate in its own designation |

An authored repair is shown whole: the spec piece it is scaffolded from, its SEJ edits, the source before and after, and each fixture run through a kernel reaching its declared outcome (`js/dock.js` `sweepRepairOf`). Approval is by class; a class whose proof holds can go on autopilot. A repair to an estate capability is composed by `author-capability` (a catalogue capability) and stored by the estate in that capability's designation; a repair to a catalogue capability is a new catalogue generation published by `publish-host-capabilities`, never stored through the estate. Nothing comes back to the owner as a decision. The counts and examples are the estate's, read by `scripts/sweep-read.mjs` into `data/sweep.json` (contract `contracts/sweep.draft.schema.json`); `worked` there holds one worked source per class. Scene: `sweep`.

### The agent's cursor in a scene

A beat the agent plays is marked `"by": "repair"` (contracts/scene.draft.schema.json). A design's player needs three things to play one:

1. **Tell it apart:** when a beat starts, toggle the class `is-agent` on the player's cursor element: `ghost.classList.toggle('is-agent', beat.by === 'repair')` (js/player.js `playBeat`). The person's beats leave it off.
2. **Its look:** the cursor's arrow filled violet with a dark stroke, and a small `agent` tag beside it, so a viewer can see whose hand moves:
   ```css
   .ghost.is-agent path { fill: var(--violet, #a78bfa); stroke: #1e1036; }
   .ghost.is-agent::after { content: "agent"; position: absolute; left: 20px; top: 18px; font: 600 10px/1 system-ui; padding: 2px 5px; border-radius: 6px; background: var(--violet, #a78bfa); color: #1e1036; }
   ```
3. **Its actions:** the same clicks, types and hovers a person's beat makes, on the parts the screen draws (the expression editor, the dock's buttons). The agent never takes a turn a person's beat would (`turn` stays the authoring agent's), and the person still approves.

## Adding the dock to a design

The dock is one shared module, `js/dock.js`, pure and holding no design's state; its styles are the shared block at the end of `styles/circuit.css` (`.rp-*`, `.ag-dock`).

1. **The world.** The dock reads capabilities as SEJ sources with their specs. A design with circuit documents and kept specs makes one with `worldOfCircuits(circuits, { features, D })` (features: spec objects or their Gherkin); circuit maintenance uses `sourceOfCircuit` on its own estate.
2. **The data it passes** (`dockViewOf(world, key, o)`, `estateViewOf(world, o)`): `recipes` and `stable` and `learned` from `data/repairs.json` (contract contracts/repairs.draft.schema.json), `specs` (every kept spec by id, for a provider's own), the draft templates and the words of `surface.json` `agent.repair`, the person's `state` (`items`, `learned`, `auto`, `pilot`, `done`, `digest`, `at`), and `blocked(key)` when a design holds a capability back. To draw (`dockHtmlOf(view, h)`, `estateHtmlOf(view, h)`): `h` = `{ D, W, paint, icon, btn, form, rules, entries, chips }`, the design's own colour renderer, icons and button helper.
3. **The top-bar button:** `btn('top:agent', { repair: { open: 'toggle' } }, …)` on every view, and the panel drawn into the stage's dock slot when `state.open`.
4. **The panel's declaration:** resizable like every panel: `{ "id": "agent", "selector": ".stage > .ag-dock", "edge": "left", "variable": "--dock-w", "min": 240, "max": 900, "size": 340 }` in the design's look data `panels` (contracts/panels.draft.schema.json), and `resizable` (js/splitter.js) called after every render.
5. **The steps a design keeps:** its own handler for the dock's commands (`repair: { open | start | approve | approveRule | auto | pilot | pause | inspect | visit | estate }`), applying each repair's SEJ and spec edits through its own editors (circuit maintenance: `js/app.js` `applyRepair`, `js/agentview.js` `repairStep`).
6. **One scene,** at least: a beat by the agent (`"by": "repair"`) that opens a finding and writes its repair in the design's own editor, then a beat where the person approves the pattern (`rp-approve-rule:<rule>` on one capability, `rp-auto:<rule>` across many).
7. **Check lines** (circuit maintenance's `scripts/check.mjs`, "the repair agent"): each repair drawn is `repairOf`'s, each proof `proveRepair`'s, each rule's counts `repairPlanOf`'s; every repair approved as a pattern or on autopilot holds, and autopilot runs only a stable pattern; every draft cites the examples it came from; no pattern card is drawn empty, each card's proved count is `proveRepair`'s, and a words card holds words; what autopilot did is drawn as cards, never as JSON.

## The scenes

| Scene | What it shows | Steps |
|---|---|---|
| **Troubleshoot**: a failed run, repaired from its circuits | Run 321bffd5 ended without a declared outcome. From the estate to step 7 of the report, to the commentary role its model was asked under, which names no response schema. The instructions are repaired. On ask-model's own circuit, opened from its provider box, the seven dispositions its words name are declared as outcomes. The report is cleaned up and run as a trial, which ends GENERATED, then submitted. | 19 |
| **Compose**: a capability and its experience composed, changed and cleaned up | `explain-financial-position`, built part by part: two input fields, each with its schema (the ticker's pattern, the horizon's values), a read of the database through `sql-database-reader` with its whole statement, a call to `analyze-financial-position` with its request composed from the ticker, an OpenAI role with its instructions and schema, a System One grounding question, two outcomes, each selected by the judge's answer, its promise, three inquiries, offered to models, and its domain. Then its experience, composed from the circuit and written part by part on the page: the ticker's input, the request, its three stages, and a view for each step. The analysis shows the FPA score and grade, a gauge, the scorecard's profile (tried as meters, then back to the radar), the bridge from market cap to enterprise value, the valuation multiples, the valuation tables and the health checks. Its sources (Finance15, Yahoo's statements, the pages scraped) are gathered with their funnel, margins, price range, growth and the analysts' view. The writing shows the model, what it wrote and the commentary across the page, and the check shows how sure it is, written by hand. Then a view for each outcome. Every panel shows McDonald's figures from the kept run. A third outcome, NO_EVIDENCE, selected when the analysis finds none, is declared, found to have no view, and given one. The page reads values the result doesn't return, so the outcome contract is flagged, and *What it returns* carries each from the step whose view reads it. Then the horizon field and the prepare step are removed, each showing what it touches first (its input, its step's view), and the slot and provider they leave are cleaned up. It is tried under a candidate through its own page, its panels filling as each step is done (EXPLAINED). Its declaration is shown whole, and it is submitted: author-capability composes it, the estate stores it, it is read back by its digest, and the UI/UX contract is published in the catalogue. | 41 |
| **Ontology**: the ontology review, repaired on the circuits | The review of 05 Dec, by level, its trend behind its tile. Template words are opened on `list-providers` and rewritten there, and its listed provider is given a role. Its levels are traced. Garbled text opens `generate-executive-financial-report-v14`, its words are rewritten, its family's versions are compared and it is reconciled as a version. Relationships unpublished opens `sql-database-reader` in Around it, among its callers. The change set clears four findings, and keeps template words from coming back with a block, and garbled text and a missing role with a warning. | 21 |
| **MCP catalogue**: the catalogue kept up, and a model set to choose from it | The catalogue: its circuits, the registry, two connected servers and the estate's tools. The NWS server's instructions and six tool descriptions are read again as UTF-8. `geocode` gets a scenario that verifies it. On OV3's selection role, "weather forecast for Washington, DC" matches nothing, so `call-mcp-tool` sits at 60 by its ID. It gets keywords and then leads the page. The role names both servers to its model, verified tools only, and reaches `weather_forecast` and `nws_get_forecast`. `weather_forecast` is called through its circuit and answers. The change set is submitted. | 20 |
| **Model provider**: created from its endpoint, kept up when its key is revoked and its model retired | Mistral, from the models row. Its endpoint read: two models, the OpenAI chat completions dialect. Large 2411 pinned, which gives it its one port through `ask-model`. Its key named by reference in the host vault, a scenario declared and verified. The objective turn of `request-capability-from-objective-v3` swapped to it and run, and submitted. Then checked: refused since December 5th, and Large 2512 named in its place. The refusal shown in a run, the key rotated, the newer model pinned and verified again, the run answered and submitted. | 24 |
| **Web scraper**: created from its package, kept up when a release lands and pages slow down | A headless browser, Playwright 1.56.1 read from npm, waiting 15 seconds by default, signed with the scraper's user agent from the vault. Rendering a page added as its port, its Node entry written (Chromium launched, the page opened and read, the browser closed after), a scenario on a page that builds itself declared and verified, `render-web-page` scaffolded, run and submitted. Then checked: Playwright 1.57.0 and four pages slower than its wait, the slowest 24 seconds. The wait raised to 30, the release pinned, verified again and submitted. | 18 |
| **Python library**: created from its package, kept up when its lock moves and its runs end unnamed | NumPy Financial 1.0.0 from PyPI in the CPython 3.12 closure, holding no secret. Its internal rate of return added as a port, its Python entry written, a scenario on -100, 50 and 60 (about 6.39%) declared and verified, `compute-internal-rate-of-return` scaffolded, run and submitted. Then checked: the lock resolves NumPy 2.3.5, and three runs answered no rate. NO_RATE named on the port and as its circuit's failure, the lock pinned, verified again and submitted. | 16 |
| **Spring Boot service**: created from its image, kept up when a new release changes its API | A market calendar on the cluster: its image in Artifact Registry at 1.2.0, its address inside the cluster, no secret. The last session before a date added as a port from the OpenAPI description it serves, a scenario before Thanksgiving (the 25th) declared and verified, `read-last-market-session` scaffolded, run and submitted. Then checked: 1.3.0 deployed, its description adding `closesEarly`. The new description taken, verified again and submitted. | 15 |
| **Source**: a capability's whole source authored, beyond its one lane | The analysis capability opened on its source, the bundle the kernels compile. A second scenario that analyzes the company's peers, its request and result as contracts in the kernels' own keywords, and its one step a for-each over the peers' tickers, bounded to 25. A selection carries a validated analysis on to it, refused until it names an edge group, then given one whose policy is first match. A named transformation built in the guided expression editor, a map over the peers that answers their tickers, previewed on three. A field's schema written with `exclusiveMaximum`, which the kernels don't admit yet, so it goes on the list of what the backend must add. A step names its own outcomes. The change set goes to author-capability against the capability's DSL source, with the whole source and its needs beside it. | 16 |
| **Agent**: a capability authored by the agent loop from a description | SideFX's coding assistant, authoring SEJ, rows and a capability instead of code. The person asks whether McDonald's dividend is safe, pastes a description ChatGPT wrote, approves the blueprint, asks in the chat for the verdict as a gauge, approves the experience and runs the result on Microsoft: 9 clicks. The agent does the rest, its tasks, current work and calls in its panel while the workbench follows it: it reads the description and writes the blueprint with its feature in Gherkin, lays out the circuit, writes and mends its SEJ on the example, generates the input and outcome experience, runs it, makes the gauge as a component from the grammar, writes the source for the peers, checks the offer to models and authors it through the catalogue. Simulated: no model is called. |
| **GCP provider**: created from its API, kept up at the cutover | Cloud Storage through `@google-cloud/storage` 7.17.2 in project `sidefx-514513`, signed in with Workload Identity as a service account granted only object reading, development's bucket as its setting. Reading an object added as a port, its Node entry written, a scenario on one of the estate's kept images (its name its digest) declared and verified, `read-bucket-object` scaffolded, run and submitted. Then checked at the cutover: production's bucket to read and client 7.18.0. The bucket saved, the release pinned, verified again and submitted. | 17 |
| **Kernels**: one circuit, four providers, each resolved by its own language kernel | A coffee supplier's weekly review of one café chain customer, written as expressions first. Its four questions are answered by code that already runs: a Node function, a C# method, a Java class and a Python function. Each is a capability of its own, bound as a provider through its port into its step's slot. The circuit draws a runtime kernel for each language over the providers, each with its language's mark, wired from the providers whose profiles name it. One run goes out through each provider into its kernel and back. | 23 |
| **SEJ**: a capability authored from nothing, its logic written in SEJ | `assess-capital-intensity`, from an empty circuit: a required ticker, the statements reader bound with its request written in the guided expression editor, and a step `work-share` built node by node (a `let` that turns capital spending positive, multiplies by 10000 and divides, answering 3034 on McDonald's kept statements, whole basis points). Each outcome is selected by SEJ in the editor and previewed on a sample (`CAPITAL_LIGHT` below 4000, `CAPITAL_HEAVY` above it). A trial run ends light, the declaration is shown whole with its expressions, and Submit hands it to the catalogue. Then a sample of exactly 4000 selects no outcome; the comparison is mended with the expression before and after side by side, and revision 2 is submitted. Every SEJ and JSON on screen is drawn in colour by the app's one editor renderer. | 20 |
| **Scenarios**: a capability as its whole scenario graph, a step that runs a scenario, and a for-each drawn whole | OV3 opens as its whole graph, read from the estate by `scripts/graph.mjs`: nine scenarios (the six it lists and three its steps run), each a chip holding its own circuit drawn from its SEJ, an arrow for each step that runs a scenario and each transition. Its UI/UX contract lines up against the graph with no run, all 16 steps found, none marked as run. In model summary, `prepare-summary` is an SEJ `runs` step (the target the scenario read publishes as `targetScenarioId`), followed into its scenario's circuit; the fixture executes both nested scenarios through the Node kernel and holds at RETURNED. `call-mcp-tool`'s `exchange` is drawn whole from its execution authority (collection `steps`, element paths, body `generic-capability-invocation.v1` on `ScenarioKernel.NodePlatform`, bound 4), its SEJ one each-step, with the catalogue read it needs; its fixture calls each item through the kernel and holds at ANSWERED. Then every fixture of OV3's graph, ten runs, holds at its declared outcome. | 18 |
| **Sweep**: every declaration finding, in both designations, with one route each | *Repair across the estate* sweeps the estate database's two designations and the API catalogue's generation 54, each an icon with its counts in a popup, every operation placed by its kind. The 113 capabilities that can't be read (106 platform implementations registered as capabilities, 7 with an unresolved contract or authority): `semver-satisfies-port.v1`'s boundary authored from its feature spec, its SEJ before and after, both fixtures through the Node kernel at their declared outcomes, approved for the class and stored in `sidefx:platform-capabilities`. The read-route classes (a call into its own scenario, a capability read as one scenario of several) settle once the reader reads the field, with no approval. The catalogue read for for-each and project-state lands as generation 55, then the class is read. A call bound to no port is bound by author-capability. The boundary class goes on autopilot, where each repair lands is shown, and it ends with nothing open and nothing for the owner. | 20 |

A scene is data (`data/scenes/<id>.json`): chapters of steps, each with what is said and what the person does (click, type, hover, wait). A step acts only through what the screen draws: a click is the clicked part's own command, the one your click sends. So a scene does nothing a person could not, and `scripts/check.mjs` replays every step against the screen the state before it draws. Any state is the scene replayed to that point, so stepping back and forward is exact.

## The narration, written to be heard

A step's line (its `say`) is what the narrator speaks and what the caption shows, so it is written for the ear first: the way an engineer talks a teammate through the screen, as the repository's [writing standard](../learning-studio/WRITING.md) asks. The owner, 2026-12-07, on the first narrated video: “Why does the narration sound like a computer?? The language is choppy and doesn't read like a human being would speak it. We need governance contracts on the language structure of the narration.” Its lines had been written as captions to be read: colons, lists of four and five things, two-word fragments, ids and codes read out, a sentence split across two steps.

The language structure is the repository's, for every narration it speaks: the speech rules of the production policy (`speech` in `src/policy/video-production.json`, contract `video/settings/v5`), owned by [the video producer](../../scripts/video/README.md#narration-is-written-to-be-heard), each one measure of a small fixed set with its bounds, its words and why a listener hears it as a machine:

- every line starts a sentence and ends one;
- no mark written only for the eye (colon, semicolon, bracket, slash, ellipsis), no character a voice can't say, and no shortened form (05 Dec, v14, etc.);
- no id, code or digest read out, and no capitals the narrator has no way to say (an acronym is said letter by letter: the policy's `says` gives the voice "A I" for "AI", and says how "UI/UX", "MCD" and the rest are said);
- contractions where people use them (it's, doesn't, let's);
- at most two commas in a sentence, and sentences of 4 to 24 words, never two short ones in a row;
- no word but the small ones said three times in a sentence ("its boundary, its event, its outcome");
- a line no longer than its step can show while it's heard (four sentences, 60 words), and never three lines in a row opening the same way.

`scripts/speech.mjs` measures every scene's lines as they are heard, with the producer's own measure (`scripts/video/speech.mjs`). `scripts/check.mjs` fails on any finding, and `scripts/voice.mjs` refuses to speak a scene that has one. A new scene, or a changed line, is held the same way, and a rule is added or tuned in the policy, never in code. The measures hold the structure; whether it sounds like a person is your listening, so a scene's narration comes to you as a short reel first (`voice.mjs --reel`).

## What is the estate's, and what is the design's

- **The ontology review** is the review of 2026-12-05, read from the estate with GET only (`data/review`), its earlier reviews illustrative.
- **The circuits** the run reached are the estate's declarations as the capability console captured them on 2026-12-03: 15 capabilities, their fields, steps, slots, providers, outcomes, words and labels. `scripts/seed.mjs` reads them. A circuit holds only what is drawn, named by its definition, version and digest. A binding is cut to its first 420 characters, and named by its digest. The whole is in the declaration, which the build reads whole by its digest when a circuit is opened for change (the catalogue's read of a declaration, the review's first step). The other 40 circuits are the ones the review lands on, every version of the families it reconciles, and the ones the MCP and Providers views open, read on 2026-12-07. `scripts/capture.mjs` reads them from the estate database with SELECTs only, laid out by the same function (`scripts/circuit-of.mjs`).
- **The run** is run 321bffd5's structure: which capability called which, from which step, and the report's step times.
- **The emblems** are the crafted emblems the infographic layer keeps (PhotoCraft and VectorCraft work from the craft suite), each named by its SHA-256.
- **The model roles** (which steps compose and dispatch them, the selected provider, the format, the schema and the instructions) are drawn by this design in `data/models.json`. The estate keeps them in each capability's model-selection data, and the build reads them there.
- **The failure is staged.** The commentary role names no response schema, and the design's run fails its step on that. Every run here is simulated by the circuits' own rules (`js/model.js` `runOf`): a step fails when a finding blocks it, and a call to a model fails when its role has a blocking finding. The build admits a trial run through the existing admission and reads its evidence. No sfx-api operation is added for it (rule 2).
- **The MCP catalogue** is the estate's as `scripts/mcp-read.mjs` read it (`data/mcp/catalogue.json`): the registry's stages, the two connected servers, their tools (each named by its ID and the digest of its input schema, never its schema copied), the scenarios that verify them, and the estate's MCP tooling with its intents, example inquiries and keywords. The ranking rule and the page of 64 are `analysis.capability_relevance` and `analysis.objective_agent_step_typed_v1` as declared, each named by the digest of its definition. A model's tools are what the role is granted, otherwise every capability the estate marks as MCP tooling, objective orchestrators excepted, and dispatch refuses a tool the role may not use (`MCP_TOOLING_NOT_AUTHORIZED`).
- **A role's tool choice** (`tools` in `data/models.json`) is the design's. Today the page size is a literal in the procedure, and the model is offered estate capabilities, not the servers' own tools. Naming servers' verified tools to the model and setting the page per role is the need *A role's own tool choice*, carried in the role's model-selection data.
- **The UI/UX contracts** composed here are the design's. The vocabulary, engines and kept contracts they use are the capability experience's, read where that design keeps them.
- **The preview's figures** are run 2fc04e79's (McDonald's), read live when the server starts (`scripts/evidence.mjs`: the run's output, its calls and the outcomes its events keep), held in memory and never written.
- **The narration** is the films' narrator: FilmCraft's `kokoro-heart` voice at its pace, gap, sample rate and loudness, read from `src/content/learning-world-film.json` (`data/voice.json` names it). This design speaks that Kokoro voice directly: `scripts/speak.py` runs `kokoro-onnx` through `uv run`, the model kept in `~/.cache/sidefx/kokoro`. (FilmCraft has a Windows release too, the one the producer and the scene layer speak with through `FILMCRAFT_CLI`.) Each line is the step's own `say`, written to be heard (above); the production policy's `says` says how a written form is spoken ("AI", "UI/UX", "MCD"). The track is compressed (the voice's peaks sit about 22 dB over its average, `audio.dynamics` in the production policy) and then lifted by one gain to the film's loudness, measured first, its true peak within the policy's, as the producer masters a film; the log says what it measured.
- **The providers** the estate already runs on are its own, as the kept catalogue names them (`docs/gcp-integration/catalogue-baseline-2026-11-11.json`) and `data/models.json`: a port each one lists is named by the definition digest the catalogue keeps. The kinds follow the provider registry's binding archetypes, and the model kind is `sidefx:model-providers` asked through `ask-model`.
- **The new providers are the design's.** Mistral, the headless browser, NumPy Financial, the market calendar and Cloud Storage stand for each kind. What reading each source finds and what checking each later finds (`sources` and `observed` in `data/providers.json`) are staged so a scene can create and keep one up. The market calendar is the design's example of a Spring Boot service; the estate runs none yet. The bucket names are the design's: the GCP plan moves the `content` container to a Cloud Storage bucket and its foundation step creates the buckets, but it doesn't name them. The releases are the design's too, staged for the scenes. The build reads all of it from the registry's Inspect and Verify stages and from each provider's runs.
- **Verifying a port** stands for the catalogue's `verify`, and scaffolding its circuit for author-capability composing it. A verdict here is simulated by the same rules as a run: it fails where a blocking finding sits on the provider or its port.
- **How each circuit's declaration is kept** (`data/declarations.json`) is the estate's, read with SELECTs only: digests, sizes and dates, never a source or a document.
- **The catalogue's authoring capabilities** (author-capability, author-provider, trial, verify, retire, re-pin) and the estate's persistence contract (`store-declaration.v1`) are the design's names for what the owner decided. None is in the catalogue or the estate yet; each is on the list of what the backend must add. Submit is simulated: its stages are those capabilities' stages, and its digests are real SHA-256 over the canonical JSON the design composes. The digest a changed capability is stored as is minted when it is stored, so the receipt says so rather than show one.
- **The pin chain's levels** are the review's reading of the estate's provider lineage. Their digests are the design's, over the parts of the provider each level is composed from. The canonical form behind `profileDigest` is the estate's: author-provider measures it against the profiles the estate pins before it mints one.
- **A UI/UX contract** is published in the API's catalogue by its digest, as an entry of its own. The catalogue's store refuses any entry that isn't a host capability today; the entry kind is on the list of what the backend must add.

## How it is built

| File | What it is |
|---|---|
| `data/kinds.json` | Every kind of part: label, glyph, tone, where it lives, what it refers to (so a removal shows its impact and takes what it leaves), the lens's actions, the step templates and the input types with their controls |
| `data/needs.json`, `js/needs.js` | What the backend must add for what the design lets a person author: the whole of JSON Schema, the kinds of backend, and each need with what it calls for and the detector that finds where what is authored relies on it |
| `data/catalogue-index.json`, `scripts/catalogue-read.mjs` | The estate's whole capability catalogue as an index for the pickers: every capability's id, namespace and the opening of its intent, read with SELECTs only |
| `data/kernel.json`, `data/kernel/*.schema.json`, `scripts/kernel-read.mjs` | What the four kernels compile, read from scenario-driven-architecture by its commit: the source bundle's members, operation kinds, transition kinds, group policies, recurrence, dispatch and budget, the 48 SEJ operators and the pure profile, the 44 contract keywords, the provider entry each language reads and what a program is made of, the host's provider authority, where the four resolvers part and what none runs, each with the file and text that show it; and the kernel schemas the raw editors check against, by their digests |
| `data/kernels.json`, `contracts/kernels.draft.schema.json`, `scripts/kernels-read.mjs`, `data/scenes/kernels.json` | The runtime kernels the circuit engine draws in a row over the providers, one for each language (its word, runtime, the language's mark from the infographic layer's retained artwork, and the language whose entry fields `data/kernel.json` asks of a profile), and each provider's profile (the entry fields, the code's digest, the host overlay that binds it, the example and the answer the code itself returned, read from the coding agent design's `code-runs.json`). `kernel` is a kind of part in `data/kinds.json`: `js/layout.js` wires each provider with a profile to the kernel it names, `js/draw.js` draws it with its mark, `js/lights.js` takes the dot into it and back, and `js/lens.js` opens its popup and the run's resolutions. The scene `kernels` authors one capability whose four providers run in Node, C sharp, Java and Python, and runs it. |
| `js/agent.js`, `js/agentview.js`, `data/agent/` | The authoring agent: the blueprint laid out and a built capability run (`js/agent.js`), the conversation, its stages and the agent's panel (`js/agentview.js`), and the simulated session with the description it's given |
| `js/sej.js`, `js/sejed.js`, `data/sej-vectors.json` | SEJ evaluated the way the kernels evaluate it, held to their evaluator by the vectors; and the guided expression editor |
| `contracts/sej-source.draft.schema.json`, `contracts/sej-edit.draft.schema.json`, `data/sej.json`, `js/from-sej.js`, `js/sej-strip.js`, `scripts/sej-edits.mjs`, `scripts/sej-try.mjs`, `scripts/from-sej-try.mjs` | The SEJ foundation every design shares: a capability as its expressions, what a step does to them, how the circuit is drawn from them, and the strip that shows each transformation ([SEJ creates the circuit](#sej-creates-the-circuit-the-foundation-every-design-shares)) |
| `js/source.js`, `js/raw.js`, `js/schema.js` | A capability's whole source bundle composed from its lane and its authored members, each member checked the kernels' way; the source panel with its scenario graph and the raw editors; JSON Schema in the kernels' 44 keywords |
| `data/authoring.json`, `data/declarations.json` | How a change is authored: the API catalogue's authoring capabilities, the stages author-capability runs, the estate's persistence contract, the completeness profile, a provider's pin chain, how a declaration is retained, and the ports a composed declaration binds. And how the estate keeps each circuit's declaration, by its digests |
| `js/declaration.js`, `contracts/authority.draft.schema.json` | A circuit composed whole as a `sidefx-capability-authority.v1` document, the request author-capability and author-provider are admitted with, a provider's pin chain, SHA-256 and canonical JSON; and the document's draft contract |
| `data/checks.json` | The findings: each rule's kind, level, severity, words, the review check it stands for, the completeness check it holds, a test in a small grammar (`is`, `empty`, `matches`, `count`, `unreferenced`, `same`, `below`, `covers`, `in`, `gone`, `fewer`, `unsupplied`, `dangling`, `carries`, `all`, `any`, `not`), what it blocks and its repair |
| `data/mcp/catalogue.json` | The MCP catalogue, read by `mcp-read.mjs` |
| `data/review/` | The ontology review: what was read, every check's finding, the vocabulary, the proposed domains, the version families and listed providers, and the earlier reviews |
| `data/models.json` | The four model providers and the circuits' model roles |
| `data/providers.json` | The providers: their kinds (each a binding archetype with its source fields, what pins it, where its ports come from and how it may sign in), the credentials, runtimes and dialects, what reading a source finds, the estate's own providers, and what checking one finds later |
| `data/experience.json` | The extension a UI/UX contract is composed with: its controls, value kinds, panels, offers, derive rules, the request envelope, the run calls, where changes go, and the kept run it is previewed with (its binds, and the kept contracts whose panels it reuses). It names the capability experience's vocabulary, stylesheet and engines, which it uses by reference |
| `data/surface.json`, `data/look.json` | Every word, and every size, pace and timing |
| `scripts/speech.mjs` | Every step's line measured against the production policy's speech rules |
| `data/voice.json`, `scripts/voice.mjs`, `scripts/speak.py` | The narrator a recording speaks its lines with, and the tools that speak them |
| `data/circuits/`, `data/run.json` | What `seed.mjs` reads from the captured declarations and run |
| `data/scenes/`, `data/story.json` | The scenes, and the review page |
| `contracts/*.draft.schema.json` | A draft contract for each, `$id` `https://www.sidefx.io/designs/circuit-maintenance/<name>.draft.json` |
| `js/model.js`, `layout.js`, `draw.js`, `lights.js`, `lens.js`, `estate.js`, `ontology.js`, `mcp.js`, `providers.js`, `experience.js`, `panels.js`, `app.js`, `scene.js` | Pure functions, shared by the pages and the checks: the staged estate and its edits, the blueprint's layout and drawing, the run and its lights, the lens and panels, the review, versions and around views, the MCP catalogue and its ranking, the providers with their editors and checks, the UI/UX contract with its page and editors, its panels drawn by the capability experience's engines, the one `step` every command goes through, and the scene replay |
| `js/windows.js`, `contracts/windows.draft.schema.json` | The windows of a design's IDE, arranged as Visual Studio Professional arranges its windows: the one layout engine every design's workspace shares. A design's `data/windows.json` declares each window (its word, least size and the design's own press that shows and hides it), each mode's first arrangement, the Window menu's words and the keys. An arrangement is a tree of splits (across or down, a share for each part) whose leaves are groups of tabs, with the windows floating over it, folded to an edge, hidden and maximized. Every press (`lay:…`), drag and key is a pure function of it, and the view decides nothing about where a window stands. Its styles are the `.wl` block of `styles/circuit.css`. The owner, 2026-12-23: “I want the ability to resize split views, change the orientation of windows and panels just like I'm used to in Visual Studio Profressional.” |
| `js/prototype.js`, `player.js`, `camera.js`, `review.js` | The browser's part: drawing each state, the camera, popups, the run's dot, the scene player and the review page |

Edits are data (`{verb, cap, kind, key, field, value}`), applied to a staged copy of the estate. A kind that lives outside the circuits (a server, a tool, an estate tool, a model role, a provider, a port) says where in `data/kinds.json` (`estate`), so the same edits, findings and change set serve it. What checking a provider finds and the verdict verifying a port keeps are evidence, written onto the part without a change. Nothing is cloned. A part carries its state (added, changed, removed) until submit.


## Next, once these are confirmed

The scenes after these are data only, under the same contracts:
- swap a model across the estate;
- retire a provider (every circuit that binds it first);
- rename an event;
- change a UI/UX contract;
- retire a capability;
- move a circuit's statements off SDA's built-in SQL reader, step by step (its repair is on the workbench now).

The compose scene is narrated first, for your say; the others are the same command with `--only`.

sfx-platform builds the screens it takes from this design in its own source. Nothing here reads from or is read by sfx-platform (rule 8).
