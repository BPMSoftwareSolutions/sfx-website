# Circuit maintenance (design)

**2026-12-06 · a design: it never ships.** Maintenance from the circuits you already read. The run across the estate and the scenario circuit blueprint are the workbench. Every chip opens its circuit, and every part of the circuit (input field, event, operation, slot, provider, binding, inference model, outcome, UI/UX contract) opens its lens beneath it. Every change, repair, removal and trial run is made there, on the drawing, with the run still lit on it. The ontology review stands on the circuits too: every check it found opens on the circuit where it is repaired. So does the MCP catalogue: the servers and tools the estate offers its models, and how a model in the agentic network is set to choose from them. So do the providers the estate runs on: each one created from its source, part by part, and kept up when what it runs on changes. Nine scenes play the flow on the workbench itself, step by step.

The owner, 2026-12-06: “We need to design scenario circuit maintenance screen(s) that allow me to maintain and cleanup the ontology, circuit blueprint, workflow, operations, providers, slots, bindings, etc. directly from the circuit(s).” And: “I also want to design maintenance scenes that demonstrate the UX flow … so that I can play them back step by step.” And: “We don't need any 3D visuals.” And: “Replace the ontology maintenance design with this one.” And, 2026-12-07: “We also need to show maintenance of the MCP catalog and how models in the agentic network can be configured to select tools from the MCP catalogue.” And: “In the circuit maintenance, we need to create a scene for how to create a provider from scratch and maintain a provider. We need these demonstrations: model provider, web-scraper provider, python library provider, springboot provider, GCP provider.”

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
node designs/circuit-maintenance/scripts/mcp-read.mjs [--check]                read the MCP catalogue from the estate database (SELECT only) into data/mcp/catalogue.json
```

The pages:

- **Review** (`/designs/circuit-maintenance/`): the scenes, the screens they pass through (each one is the workbench itself in that state, never a picture), what you maintain and which step of which scene does it, the next scenes, and which parts are the estate's and which are the design's.
- **Workbench** (`prototype.html`, `prototype.html?view=review` to open on the ontology review, `prototype.html?view=mcp` on the MCP catalogue, or `prototype.html?view=providers` on the providers): yours to use. Open a chip, click any part, hover any tile or part for what it says in full. Escape goes up a level. Wheel or drag moves the camera, and Fit gives following back.
- **A scene** (`prototype.html?scene=troubleshoot`, `?scene=compose`, `?scene=ontology`, `?scene=mcp`, and the five provider scenes `?scene=provider-model`, `?scene=provider-scraper`, `?scene=provider-library`, `?scene=provider-service`, `?scene=provider-cloud`): the player at the bottom. Space plays or pauses, ← and → step, R restarts and C turns captions off. Speed goes up to 2×, and **Your turn** cues each part and waits for your own click. `&at=<step>` opens a scene at a step, and `&play=0` opens it paused.

When it starts, the server reads one kept run (McDonald's, run 2fc04e79) with the session your `sfx login` keeps, GET only, so the composed page's panels show real figures. It holds the run in memory and writes nothing. Without a session the panels draw their forms, marked as read when it runs. Nothing else calls the estate. `&framed=1` stands the workbench inside another page's shell: no brand, theme control or switch between In the estate, Ontology review and MCP catalogue of its own (the shell draws that switch), and the holding page's theme. The [web and desktop parity](../sfx-platform-web-desktop-application-parity/README.md) design holds it that way as its Maintenance place, one page for each of those three views. Providers is a fourth view, reached from the workbench's own switch; the parity design does not hold it yet.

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
- **One change set** holds every edit across circuits, each with what it was before and a link to the part. Removed parts stay struck through until submit. Submit makes one authoring request.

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

**The backend serves the frontend.** The capability's output is shaped to carry what its page draws: its analysis (score, grade and the analysis document) and its explanation (the document, the model and what it wrote). The preview reads those from a kept run through binds (`data/experience.json` `preview`): each says where the run kept what the output would carry at a pointer, and which step's answer carries it. The new capability has never run, so its explanation stands in for now as the commentary the report's model wrote in that run, and the bind says so. A pointer no bind reaches (the grounding's probability) stays unread until it runs.

**Where it goes.** The declaration is the estate's. The UI/UX contract is presentation data in the API's declarative catalogue, published by its digest and admitted beside the capability. The platform finds it with the capability and draws it with the components it already has, so nothing is deployed. The change set groups each capability's changes by where they go, and Submit sends each group there.

**What it uses.**
- The capability experience's vocabulary (components, beats, values, tones, charts and statuses), its stylesheet, and its chart and document engines (`scripts/chart.mjs`, `scripts/document.mjs`), all by reference (`designs/capability-experience`). The page loads the engines when it starts. Nothing of them is copied here.
- The executive financial report's UI/UX contract, by reference, for the panels it offers.
- This design's extension of it, `data/experience.json`: the controls, value kinds and offers, how a contract is derived, the request envelope, the run calls and the two places changes go.

The build adds this extension to the capability experience's contract, and a place in the API's catalogue that keeps and publishes each UI/UX contract by its digest. The platform already draws the report's experience this way from its own contracts. What it adds is drawing any composed contract the catalogue publishes, and filling panels while the run streams, which needs the output's figures as each source returns. No sfx-api operation is added (rule 2).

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
- **a scenario** that verifies the port, run through `verify-provider-scenario`. Its verdict is evidence, kept where it is kept, so it is not a change to submit;
- **the circuit that exposes it**, scaffolded: one step bound through a slot to the port's provider, an input field for each of the port's, and an outcome for each way it ends and each refusal. The circuit opens once it is made, to run.

**Kept up**, *Check it now* reads what changed since it was declared, and each change is a finding with its repair: a refused credential (it blocks: a role that selects the provider answers its call refused, so a run shows it), a newer release, pages slower than its wait, a setting the estate now needs, an API whose new release adds to an answer, and runs that ended in a way no outcome names. A change to what a provider is pinned to sets its ports' verdicts aside until they are verified again.

Every declaration is an edit staged in the change set under `author-provider-configuration-change`, the capability provider changes are authored through. A provider change that leaves a blocking finding on the provider holds the set back. A circuit it scaffolds is staged as a new capability beside it, and a role swapped to a new model provider is a change to that role's circuit.

## The scenes

| Scene | What it shows | Steps |
|---|---|---|
| **Troubleshoot**: a failed run, repaired from its circuits | Run 321bffd5 ended without a declared outcome. From the estate to step 7 of the report, to the commentary role its model was asked under, which names no response schema. The instructions are repaired. On ask-model's own circuit, opened from its provider box, the seven dispositions its words name are declared as outcomes. The report is cleaned up and run as a trial, which ends GENERATED, then submitted. | 19 |
| **Compose**: a capability and its experience composed, changed and cleaned up | `explain-financial-position`, built part by part: two input fields, a statement, a call to `analyze-financial-position`, an OpenAI role with its instructions and schema, a System One grounding question, two outcomes, its promise and its domain. Then its experience, composed from the circuit and written part by part on the page: the ticker's input, the request, its three stages, and a view for each step. The analysis shows the FPA score and grade, a gauge, the scorecard's profile (tried as meters, then back to the radar), the bridge from market cap to enterprise value, the valuation multiples, the valuation tables and the health checks. Its sources (Finance15, Yahoo's statements, the pages scraped) are gathered with their funnel, margins, price range, growth and the analysts' view. The writing shows the model, what it wrote and the commentary across the page, and the check shows how sure it is, written by hand. Then a view for each outcome. Every panel shows McDonald's figures from the kept run. A third outcome, NO_EVIDENCE, is declared, found to have no view, and given one. Then the horizon field and the prepare step are removed, each showing what it touches first (its input, its step's view), and the slot and provider they leave are cleaned up. It is run through its own page, its panels filling as each step is done (EXPLAINED), and submitted: the declaration to the estate, the UI/UX contract to the API's catalogue. | 39 |
| **Ontology**: the ontology review, repaired on the circuits | The review of 05 Dec, by level, its trend behind its tile. Template words are opened on `list-providers` and rewritten there, and its listed provider is given a role. Its levels are traced. Garbled text opens `generate-executive-financial-report-v14`, its words are rewritten, its family's versions are compared and it is reconciled as a version. Relationships unpublished opens `sql-database-reader` in Around it, among its callers. The change set clears four findings, and keeps template words from coming back with a block, and garbled text and a missing role with a warning. | 21 |
| **MCP catalogue**: the catalogue kept up, and a model set to choose from it | The catalogue: its circuits, the registry, two connected servers and the estate's tools. The NWS server's instructions and six tool descriptions are read again as UTF-8. `geocode` gets a scenario that verifies it. On OV3's selection role, "weather forecast for Washington, DC" matches nothing, so `call-mcp-tool` sits at 60 by its ID. It gets keywords and then leads the page. The role names both servers to its model, verified tools only, and reaches `weather_forecast` and `nws_get_forecast`. `weather_forecast` is called through its circuit and answers. The change set is submitted. | 20 |
| **Model provider**: created from its endpoint, kept up when its key is revoked and its model retired | Mistral, from the models row. Its endpoint read: two models, the OpenAI chat completions dialect. Large 2411 pinned, which gives it its one port through `ask-model`. Its key named by reference in the host vault, a scenario declared and verified. The objective turn of `request-capability-from-objective-v3` swapped to it and run, and submitted. Then checked: refused since December 5th, and Large 2512 named in its place. The refusal shown in a run, the key rotated, the newer model pinned and verified again, the run answered and submitted. | 24 |
| **Web scraper**: created from its package, kept up when a release lands and pages slow down | A headless browser, Playwright 1.56.1 read from npm, waiting 15 seconds by default, signed with the scraper's user agent from the vault. Rendering a page added as its port, a scenario on a page that builds itself declared and verified, `render-web-page` scaffolded, run and submitted. Then checked: Playwright 1.57.0 and four pages slower than its wait, the slowest 24 seconds. The wait raised to 30, the release pinned, verified again and submitted. | 17 |
| **Python library**: created from its package, kept up when its lock moves and its runs end unnamed | NumPy Financial 1.0.0 from PyPI in the CPython 3.12 closure, holding no secret. Its internal rate of return added as a port, a scenario on -100, 50 and 60 (about 6.39%) declared and verified, `compute-internal-rate-of-return` scaffolded, run and submitted. Then checked: the lock resolves NumPy 2.3.5, and three runs answered no rate. NO_RATE named on the port and as its circuit's failure, the lock pinned, verified again and submitted. | 15 |
| **Spring Boot service**: created from its image, kept up when a new release changes its API | A market calendar on the cluster: its image in Artifact Registry at 1.2.0, its address inside the cluster, no secret. The last session before a date added as a port from the OpenAPI description it serves, a scenario before Thanksgiving (the 25th) declared and verified, `read-last-market-session` scaffolded, run and submitted. Then checked: 1.3.0 deployed, its description adding `closesEarly`. The new description taken, verified again and submitted. | 15 |
| **GCP provider**: created from its API, kept up at the cutover | Cloud Storage through `@google-cloud/storage` 7.17.2 in project `sidefx-514513`, signed in with Workload Identity as a service account granted only object reading, development's bucket as its setting. Reading an object added as a port, a scenario on one of the estate's kept images (its name its digest) declared and verified, `read-bucket-object` scaffolded, run and submitted. Then checked at the cutover: production's bucket to read and client 7.18.0. The bucket saved, the release pinned, verified again and submitted. | 16 |

A scene is data (`data/scenes/<id>.json`): chapters of steps, each with what is said and what the person does (click, type, hover, wait). A step acts only through what the screen draws: a click is the clicked part's own command, the one your click sends. So a scene does nothing a person could not, and `scripts/check.mjs` replays every step against the screen the state before it draws. Any state is the scene replayed to that point, so stepping back and forward is exact.

## The narration, written to be heard

A step's line (its `say`) is what the narrator speaks and what the caption shows, so it is written for the ear first: the way an engineer talks a teammate through the screen, as the repository's [writing standard](../learning-studio/WRITING.md) asks. The owner, 2026-12-07, on the first narrated video: “Why does the narration sound like a computer?? The language is choppy and doesn't read like a human being would speak it. We need governance contracts on the language structure of the narration.” Its lines had been written as captions to be read: colons, lists of four and five things, two-word fragments, ids and codes read out, a sentence split across two steps.

The language structure is the repository's, for every narration it speaks: the speech rules of the production policy (`speech` in `src/policy/video-production.json`, contract `video/settings/v4`), owned by [the video producer](../../scripts/video/README.md#narration-is-written-to-be-heard), each one measure of a small fixed set with its bounds, its words and why a listener hears it as a machine:

- every line starts a sentence and ends one;
- no mark written only for the eye (colon, semicolon, bracket, slash, ellipsis), no character a voice can't say, and no shortened form (05 Dec, v14, etc.);
- no id, code or digest read out, and no capitals the narrator has no way to say (`data/voice.json` says how "UI/UX", "MCD" and the rest are said);
- contractions where people use them (it's, doesn't, let's);
- at most two commas in a sentence, and sentences of 4 to 24 words, never two short ones in a row;
- no word but the small ones said three times in a sentence ("its boundary, its event, its outcome");
- a line no longer than its step can show while it's heard (four sentences, 60 words), and never three lines in a row opening the same way.

`scripts/speech.mjs` measures every scene's lines as they are heard, with the producer's own measure (`scripts/video/speech.mjs`). `scripts/check.mjs` fails on any finding, and `scripts/voice.mjs` refuses to speak a scene that has one. A new scene, or a changed line, is held the same way, and a rule is added or tuned in the policy, never in code. The measures hold the structure; whether it sounds like a person is your listening, so a scene's narration comes to you as a short reel first (`voice.mjs --reel`).

## What is the estate's, and what is the design's

- **The ontology review** is the review of 2026-12-05, read from the estate with GET only (`data/review`), its earlier reviews illustrative.
- **The circuits** the run reached are the estate's declarations as the capability console captured them on 2026-12-03: 15 capabilities, their fields, steps, slots, providers, outcomes, words and labels. `scripts/seed.mjs` reads them. A circuit holds only what is drawn, named by its definition, version and digest. A binding is cut to its first 420 characters, and the whole stays in the declaration. The other 37 circuits are the ones the review lands on, and every version of the families it reconciles. `scripts/capture.mjs` reads them from the estate database with SELECTs only, laid out by the same function (`scripts/circuit-of.mjs`).
- **The run** is run 321bffd5's structure: which capability called which, from which step, and the report's step times.
- **The emblems** are the crafted emblems the infographic layer keeps (PhotoCraft and VectorCraft work from the craft suite), each named by its SHA-256.
- **The model roles** (which steps compose and dispatch them, the selected provider, the format, the schema and the instructions) are drawn by this design in `data/models.json`. The estate keeps them in each capability's model-selection data, and the build reads them there.
- **The failure is staged.** The commentary role names no response schema, and the design's run fails its step on that. Every run here is simulated by the circuits' own rules (`js/model.js` `runOf`): a step fails when a finding blocks it, and a call to a model fails when its role has a blocking finding. The build admits a trial run through the existing admission and reads its evidence. No sfx-api operation is added for it (rule 2).
- **The MCP catalogue** is the estate's as `scripts/mcp-read.mjs` read it (`data/mcp/catalogue.json`): the registry's stages, the two connected servers, their tools (each named by its ID and the digest of its input schema, never its schema copied), the scenarios that verify them, and the estate's MCP tooling with its intents, example inquiries and keywords. The ranking rule and the page of 64 are `analysis.capability_relevance` and `analysis.objective_agent_step_typed_v1` as declared, each named by the digest of its definition. A model's tools are what the role is granted, otherwise every capability the estate marks as MCP tooling, objective orchestrators excepted, and dispatch refuses a tool the role may not use (`MCP_TOOLING_NOT_AUTHORIZED`).
- **A role's tool choice** (`tools` in `data/models.json`) is the design's. Today the page size is a literal in the procedure, and the model is offered estate capabilities, not the servers' own tools. Naming servers' verified tools to the model and setting the page per role is what the build adds, in the role's model-selection data.
- **The UI/UX contracts** composed here are the design's. The vocabulary, engines and kept contracts they use are the capability experience's, read where that design keeps them.
- **The preview's figures** are run 2fc04e79's (McDonald's), read live when the server starts (`scripts/evidence.mjs`: the run's output, its calls and the outcomes its events keep), held in memory and never written.
- **The narration** is the films' narrator: FilmCraft's `kokoro-heart` voice at its pace, gap, sample rate and loudness, read from `src/content/learning-world-film.json` (`data/voice.json` names it). This design speaks that Kokoro voice directly: `scripts/speak.py` runs `kokoro-onnx` through `uv run`, the model kept in `~/.cache/sidefx/kokoro`. (FilmCraft has a Windows release too, the one the producer and the scene layer speak with through `FILMCRAFT_CLI`.) Each line is the step's own `say`, written to be heard (above); `data/voice.json` says how a written form is spoken ("UI/UX", "MCD"). The track is compressed (the voice's peaks sit about 22 dB over its average, `audio.dynamics` in the production policy) and then lifted by one gain to the film's loudness, measured first, its true peak within the policy's, as the producer masters a film; the log says what it measured.
- **The providers** the estate already runs on are its own, as the kept catalogue names them (`docs/gcp-integration/catalogue-baseline-2026-11-11.json`) and `data/models.json`: a port each one lists is named by the definition digest the catalogue keeps. The kinds follow the provider registry's binding archetypes, and the model kind is `sidefx:model-providers` asked through `ask-model`.
- **The new providers are the design's.** Mistral, the headless browser, NumPy Financial, the market calendar and Cloud Storage stand for each kind. What reading each source finds and what checking each later finds (`sources` and `observed` in `data/providers.json`) are staged so a scene can create and keep one up. The market calendar is the design's example of a Spring Boot service; the estate runs none yet. The bucket names are the design's: the GCP plan moves the `content` container to a Cloud Storage bucket and its foundation step creates the buckets, but it doesn't name them. The releases are the design's too, staged for the scenes. The build reads all of it from the registry's Inspect and Verify stages and from each provider's runs.
- **Verifying a port and scaffolding its circuit** stand for the estate's own `verify-provider-scenario` and scaffolding procedure. A verdict here is simulated by the same rules as a run: it fails where a blocking finding sits on the provider or its port.
- **Submit** makes one authoring request for the estate's declarations: the estate's authoring, or the consumer's deterministic authoring as its backup. A UI/UX contract goes to the API's catalogue, published by its digest.

## How it is built

| File | What it is |
|---|---|
| `data/kinds.json` | Every kind of part: label, glyph, tone, where it lives, what it refers to (so a removal shows its impact and takes what it leaves), the lens's actions, the step templates and the input types with their controls |
| `data/checks.json` | The findings: each rule's kind, level, severity, words, the review check it stands for, a test in a small grammar (`is`, `empty`, `matches`, `count`, `unreferenced`, `same`, `below`, `covers`, `in`, `all`, `any`, `not`), what it blocks and its repair |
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
| `js/prototype.js`, `player.js`, `camera.js`, `review.js` | The browser's part: drawing each state, the camera, popups, the run's dot, the scene player and the review page |

Edits are data (`{verb, cap, kind, key, field, value}`), applied to a staged copy of the estate. A kind that lives outside the circuits (a server, a tool, an estate tool, a model role, a provider, a port) says where in `data/kinds.json` (`estate`), so the same edits, findings and change set serve it. What checking a provider finds and the verdict verifying a port keeps are evidence, written onto the part without a change. Nothing is cloned. A part carries its state (added, changed, removed) until submit.

**Cost.** One page load reads `bundle.json` (about 930 KB: 55 circuits at 480 KB, the MCP catalogue at 156 KB, the providers at 27 KB, the review at 52 KB, the experience's extension and the vocabulary it uses at 12 KB, the report's UI/UX contract at 19 KB, the kept run's figures at 34 KB, the scenes and the words), the icon sprite, and the capability experience's stylesheet and two engines (about 40 KB). The kept run is read once when the server starts: its output, and its events for the calls and the outcomes they keep (the 27 KB report document is held once, however many binds read it). A composed UI/UX contract is about 2 KB, one for each capability that has one. It grows with the circuits the review lands on, about 9 KB each, and with the catalogue: about 470 bytes for each estate tool, 1 KB for each server tool and 1.3 KB for each server. A provider is about 1 KB, a port about 1.5 KB, and a circuit it scaffolds about 3 KB. Trying an objective ranks the 290 tools in the browser, with no call. A click is one `step` and one redraw. Replaying a whole scene in Node takes about 50 ms, so stepping back recomputes from the start. The estate view is drawn once per change to the estate. The review and versions views draw each circuit small once, and reuse it until it changes. A family of 16 versions is the largest drawing, about 670 KB of SVG. Nothing calls the estate.

## Next, once these are confirmed

The scenes after these are data only, under the same contracts:
- swap a model across the estate;
- retire a provider (every circuit that binds it first);
- rebind a slot;
- rename an event;
- change a UI/UX contract;
- retire a capability.

The compose scene is narrated first, for your say; the others are the same command with `--only`.

sfx-platform builds the screens it takes from this design in its own source. Nothing here reads from or is read by sfx-platform (rule 8).
