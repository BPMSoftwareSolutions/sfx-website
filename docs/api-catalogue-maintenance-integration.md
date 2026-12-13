# API catalogue maintenance in sfx-platform: the integration plan

**As of:** 2026-12-12. **For:** sfx-platform's coding agent. **The design:** [`designs/api-catalogue-maintenance/`](../designs/api-catalogue-maintenance/README.md), with the Lifecycle view of [`designs/capability-foundation/`](../designs/capability-foundation/README.md) mounted in it, in sfx-website at the commit that adds this revision of the plan (`git log -1 --format=%H -- docs/api-catalogue-maintenance-integration.md`). **Read against:** sfx-platform at `f310649` (2026-12-09, “Record code read into circuits from its own syntax, on staging and in both apps”), with a clean working tree. **Depends on:** [the shared SEJ engine plan](sej-engine-integration.md), adopted first.

Read this plan whole before you change anything. It makes every choice the work needs and gives each one its reason. Nothing in it is open, and nothing in it is for you to decide or to ask the owner about. Where a document in sfx-platform says otherwise, step 1 corrects that document as written here. Where this plan says nothing, the design is the answer: do what it does.

**The shared engine comes first.** [The shared SEJ engine plan](sej-engine-integration.md) builds `live-circuit/circuit/sej/`: the SEJ source and edit, the canonical feature spec, the linked reveal, the virtual fixture runs resolved through a kernel, the findings, the repair agent's dock module, the splitter, and the engine's share of security (a field's class in its schema, the `classified-to-model` finding, the `redact` repair and operator). Adopt it once, before this plan. This plan never describes that engine again. It names what this page uses from it, by that plan's decision numbers, and builds none of it here.

**sfx-website is not the change surface.** Every change this plan names is made in sfx-platform. Change nothing in sfx-website. Nothing in sfx-platform reads, imports, links or pins sfx-website, during the work or after it:

- no importer;
- no sync;
- no tool pointed at sfx-website;
- no path or URL to it in any file the clients serve.

Read this plan and the two designs once, as the specification, and write what they say into sfx-platform's own source. Take the designs' JSON, Gherkin, stylesheets and pictures as they stand, and their scripts' logic as it stands, merged with the platform's as decision 1 says. From then on those files are sfx-platform's, changed in place. The adoption commit's message names the sfx-website commit they were written from, as each earlier adoption's did.

## What the owner asked for

The owner, 2026-12-10: “What we need is to create an integration document for the sfx-platform as a guide for what to integrate from its current state to cover everything we have here for the API catalogue maintenance (consumer, platform, engineering, etc.).” And, 2026-12-11: “We need new integration specs for all these changes we've made so that sfx-platform can align.”

What the design added since sfx-platform last adopted it was asked for in these words:

- 2026-12-11, on security: “there is one important (extremely important) element of the application and use cases that we missed: security. We need to establish the ability for the user to manage secrets in the security vault and show how that is done by the user and separated from model access.” And: “as well as how to handle PII and PHI in the feature spec, SEJ, and contracts.”
- 2026-12-11, on the dock: “the repair scenes look good, roll the dock out everywhere, and make sure the integration documents are updated.”
- 2026-12-11, on fixtures and kernels: “make sure that when something runs on its fixture that it gets resolved through a kernel. That's critical because it establishes execution integrity.” And: “make sure every scene that has fixtures holds true to these principles.”
- 2026-12-11, on the feature spec: “the initial SEJ authoring must be derived from the feature spec in the scenes so that we see the connection. If you make a change to the SEJ, it will also drive change in the upstream feature spec, which also changes downstream obsverability/telemetry.” And: “Every capability gets its own spec, and every internal provider is essentially a capability, which gets speced as well.”
- 2026-12-11, on a click: “when I click on any component in the circuit, that component's specification should be revealed along with it's SEJ. There should be a clear linkage.”
- 2026-12-11, on findings: “the Gherkin code needs to have colour and structure in the editor. Validation issues between the feature write-up and the SEJ needs to be surfaced in circuits, ontology, and anywhere a capability/circuit is inspected.”
- 2026-12-11, on fixtures: “the scenes need to show how fixtures are used to drive mock testing of the circuit. Fixtures are powerful because it enables virtualized testing of the data contracts, even for mocking external providers to ensure the circuit executes on the write contract and payloads.”
- 2026-12-11, on fixture runs: “We also need to ensure that the fixture runs are real executions through the kernel with data mocks. This strategy is to be applied in testing the API catalogue and the estate database capabilities. We should never get a refusal in testing mocks.”
- 2026-12-11, on the agent and the panels: “On any screen, the user should have access to an agent that can assist in the authoring and repair of a circuit.” And: “the UI should never have frozen panels or frozen sidebars that the user can't resize.”
- 2026-12-12, on every circuit: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider. That was specified in the design but somehow it's getting lost in translation and not clear enough as a requirement in the integration.”
- 2026-12-10, on SEJ: “the scenes must illustrate that SEJ creates the circuits (in that order). Not circuits create the SEJ”. And, on the hard parts: “Create a scene for each of these and show how they get authored in the API catalogue maintenance screens.” “The scenes will be used as a deterministic guide for the sfx-platform agent.”
- 2026-12-10, on the Lifecycle view: “I'm expecting to scenes for all of these use cases. Something is drastically incomplete”. And, on the capability foundation's first version: “The UX/UI design seems rigid and very generic, and appears to have deviated from our more in-depth, engineering design approach.”
- 2026-12-10, on consumers: “create the design scene and screens that show how all the foundational invariants and deterministic authoring capabilities and be created directly in the sfx-platform so that the coding-agent … can achieve all 13 use cases”. And: “there is no limitation on what we can do so don't limit the scenes.”
- 2026-12-09, on the estimate: “build the scenes and screens where the user can get estimated amount vs current Google Cloud configurations.” And: “We need scenes for scaled up vs scaled down.”
- 2026-12-09, on Google Cloud: “We will build up the capability catalogue with the capabilities that can build this out and help automate it directly from our platform.”
- 2026-12-08, on engineering: “We need to have all engineering change capability built into that maintenance screen, right? Because we don't want to have to go outside of the maintenance screen to make any type of changes.”

And, 2026-12-04, on every plan written for sfx-platform: “There should be no ambiguity in the integration plan and documentation that will confuse an agent or make the agent prompt me for questions.”

## Where sfx-platform stands

The API catalogue is at `/circuit/api-catalogue` in both clients. Its source is `live-circuit/circuit/api-catalogue/`, drawn by Maintenance's engine. sfx-platform adopted the design five times. Each adoption's record is in `docs/maintenance/README.md`.

| Design revision | What it brought | Adopted in | Scenes it replays |
|---|---|---|---|
| `5a9a315e` | The catalogue: its circuits, generations, commands and host; the lens and its editors; the change set; Publish, Activate and Roll back | `72b3802` | catalogue, retire |
| `ed0ac6b0` | The Engineering row and its six areas, with their editors, steps and change set | `980079c` | engineering |
| `8580dfd1` | The SQL view, one click from the top bar | `17e040b` | sql |
| `d78f9548` | SQL, the way SSMS works it | `4b634c1` | ssms |
| `e534a699` | Google Cloud, narrow and deep, and the pictures (logos and emblems) | `c696717` | scale |

sfx-platform also built these of its own, and they stay:

- publication through the operator read `GET /sfx/v1/host-catalog/active`, with the whole catalogue sent and the receipt checked (`47bc8aa`);
- *Declare the steps*, with which `execute-estate-sql` was declared from the page (`f0a2df1`);
- *Revise its steps* (`a4c58f8`);
- following a run's stream after it ends early (`d07a4e6`);
- the commands a command invokes, across languages (`996c59e`).

The design has since gained nine things. This plan adds them:

1. **The estimate**, one level under Google Cloud. It shows what the platform costs today beside what a configuration you build would cost, line by line. Beside it are the platform **scaled down** (at rest) and **scaled up** (at the peak).
2. **Google's own prices.** Two commands, `read-gcp-sku-prices` and `estimate-gcp-cost`, are developed from New command. Once they are served, the estimate reads every Google price from the Cloud Billing Catalog, and puts Azure SQL today beside Cloud SQL tomorrow.
3. **Consumers.** A view of each product that runs on the catalogue. For the coding agent, that is its 13 use cases on top and its 38 needs underneath. A need is made one of five ways:
   - a command;
   - a foundation, which is an addition to a contract the catalogue publishes;
   - a store, made in SQL;
   - a capability authored by author-capability;
   - the coding agent's own screens.
4. **Code and JSON in colour**, wherever the catalogue shows a fixture, an addition or a declaration, and the Gherkin of every feature spec.
5. **The hard parts, authored spec first.** The capabilities behind six catalogue commands, and OV3's selection and fulfillment, are each authored in the page. Each starts from its canonical feature spec, pasted as Gherkin, which scaffolds its first SEJ. Each expression is then pasted or typed and resolved into the circuit the engine draws. Each capability runs its fixtures virtually, every provider mocked, and is bound as the provider of its command's call step, through its port into that step's slot (decisions 10 and 12).
6. **A feature spec for everything the page shows.** Every command and capability carries its canonical feature spec. New command writes one from its template. Every step that changes SEJ shows what it did to the spec and the telemetry. Every circuit reveals a clicked part's spec beside its SEJ. Every lens, the change set and the editors raise where a spec and its SEJ disagree. The spec audit holds every beat of every scene to the spec of what it touches (decision 11).
7. **The Lifecycle view**, beside Consumers. One request followed through the thirteen stages of a capability's life, drawn as a scenario circuit: the seven readiness states, the nine foundational capabilities as lanes, and nineteen use cases (decision 14).
8. **Security, a place of its own.** The Credentials area becomes **Security**, a tab of the view bar: the vault, where a person adds, grants, rotates and revokes the platform's secrets and reads who used each one. Everything a model or an agent can read holds a secret's reference, never its value (decision 15).
9. **Classified data.** A field that holds personal or health information says so in its schema, in the spec, the SEJ and the contract. A model step that reads it as written is a blocking finding, and the repair agent redacts it for a person to approve (decision 16).

Every panel the page draws is now resizable. The repair agent's dock stands on every view, reached by **Agent** on the top bar, and "Repair across the estate" stands on Consumers and on the catalogue's commands (decision 13). Every fixture the page runs is resolved through a kernel (decisions 10 and 12).

The design's scenes go from 6 to 24: estimate, scaled-up, scaled-down, real-prices, agent-conversations, agent-authoring, agent-code, agent-repository, declare-compose, declare-sandbox, declare-kernel-evidence, declare-groups, declare-application, declare-parity, declare-selection, vault, vault-agent and pii. From agent-conversations to declare-selection, each starts where the one before ends. vault and vault-agent each start where declare-selection ends, and pii starts where vault ends. The Lifecycle view adds its own 19 scenes (decision 14).

## What stays exactly as it is

Everything the API catalogue does today stays, and behaves as it does now, in both clients:

- the catalogue's canvas, lens, editors and change set;
- Publish, Activate, Roll back and Read again;
- New command, *Declare the steps* and *Revise its steps*;
- the Engineering row and its areas, the Credentials area included: it becomes Security (decision 15), and storing a value stays `store-credential`, as it is today;
- the SQL view, every key and window of it, with its own splitters;
- Google Cloud and OpenTofu;
- the pictures;
- every address it understands (`open`, `area`, `sel`, `view=sql`, `db`);
- the change set's session storage and the SQL layout's local storage.

Every departure from the design that `docs/maintenance/README.md` records stands. Each is in a table titled *Where the platform departs from the design*. In short:

- reads replace the design's files;
- runs admitted on the person's word replace the design's simulation, which stays for the scene replays only;
- `data/commands.json` is the one table of commands;
- Declarations links to Maintenance, and frames nothing.

This plan adds the departures in decision 9, and no others.

Every check that passes today still passes after the work. `scenes.test.mjs`, `engineering.test.mjs` and the new tests gain what [Tests](#tests) says.

## What you must not do

1. **Do not rebuild what is there.** Take the design's changes into the modules the platform already has (decision 1). Do not redraw, rename or re-lay out anything that already holds to the design.
2. **Build nothing of the shared engine here.** The page imports `live-circuit/circuit/sej/`. It keeps no SEJ evaluator, diff, strip, reveal, spec projection, fixture run, finding, repair, dock, operator or splitter of its own (decision 10). Its `dock.js` is an adapter only (decision 13).
3. **Leave nothing out because the platform has something like it.** These are no substitute for any part of this plan:
   - the coding agent's own page;
   - the Google Cloud tab's month tiles;
   - the generation lens;
   - Maintenance's own lifecycle of a declaration.

   Build everything in [Everything to draw](#everything-to-draw).
4. **Write no consumer-specific, capability-specific or tier-specific code.** No module holds any of these as a literal:
   - a consumer's, use case's, need's or make's id;
   - a contract's name;
   - a tier, setting, price, bill line or SKU;
   - a capability's SEJ or spec, a declare scene's step, or the flow's tabs and panels;
   - a lifecycle stage, readiness state, lane, provider or use case;
   - a secret's reference, a capability that uses one, a field's class, or the capability a scene classifies.

   The coding agent is entirely the data of its consumer document. The bill is entirely `scale.json` `bill`. The Lifecycle is entirely its data (decision 14). The vault is entirely `security.json` and what it reads (decision 15).
5. **Put no words in code.** Every word is in `data/surface.json`, the Lifecycle's surface, a document, or a read.
6. **Invent no API operation.** The page reads published reads and admits runs through `POST /sfx/v1/runs`, as it does today. Opening, switching, choosing and reloading admit no run. Changing an estimate's choices admits nothing (decision 3). Resolving an expression, running a fixture, raising a finding and drawing a spec admit nothing.
7. **Ship nothing synthetic.** The designs' catalogue, estate, scenes, Lifecycle runs and simulated runs stay in the tests. Neither client serves them.
8. **Admit only on the person's word.** This plan adds these admissions:
   - **Author it** admits `author-capability`;
   - **F5** on a store's script admits `execute-estate-sql`, as F5 does today;
   - **Run it** on a use case of the Lifecycle admits `capability-lifecycle`, once it is served (decision 14);
   - in Security, **Seal** admits `store-credential`, as storing a credential does today; **Rotate**, **Grant** and **Revoke** admit `rotate-credential`, `grant-credential` and `revoke-credential`, once each is served; **Run it** on a capability that uses a secret admits that capability, once the estate's catalogue lists it (decision 15).

   Nothing else is added. The repair agent's approvals, a rebinding in the vault and a classification admit `author-capability`, as the shared plan's decision 6 says.
9. **Change nothing of the designs' look:** their sizes (`look.json`), their glyphs and pictures, their tones, and their words.
10. **Write no test that restates a schema rule, or types an expected word, amount, count or id.** The contracts, the designs' bundles and the retained evidence drive the tests.
11. **Change nothing in sfx-website.**
12. **Hold no secret's value anywhere but the masked field, and only until it is sealed.** Not in the state, the change set's session storage, an address, a log, the SEJ, a spec, a fixture, a strip, a run, the telemetry, the dock or anything a model or an agent reads. The request that stores it is the one place it goes (decision 15).

## Decisions

Each decision is made. Its reason follows it.

### 1. The revision, and how it is taken

Adopt the designs at the sfx-website commit that adds this revision of the plan, the way `e534a699` was adopted:

- **The bundles.**
  - `docs/maintenance/design/api-catalogue.json.gz` is regenerated by the design's own `bundle()` from a clean export of that commit. It holds 24 scenes, one consumer resolved whole (decision 5), the SEJ sources its declarations and templates keep, the flow, the 50 feature specs the design keeps (decisions 11 and 12), and `security.json` with the source the pii scene classifies (`classifiedSource`, decisions 15 and 16).
  - `docs/maintenance/design/lifecycle.json.gz` is new. It is the Lifecycle view's data as the capability foundation design's `scripts/lifecycle.mjs` `data()` assembles it, from the same export: its lifecycle, use cases, needs, circuits, specs, sources, kinds, words, look and its 19 scenes with their runs (decision 14).
- **The modules.** They are merged three ways with the platform's, keeping its unread and live handling:

| Design (sfx-website) | sfx-platform | What changes |
|---|---|---|
| `js/bill.js` | `api-catalogue/js/bill.js`, new | The bill for any configuration, a tier's month, and the estimate: today beside the configuration made, scaled down and scaled up |
| `js/estimate-draw.js` | `api-catalogue/js/estimate-draw.js`, new | The estimate's canvas, lens, popups and commands |
| `js/consumer.js` | `api-catalogue/js/consumer.js`, new | A consumer's use cases and needs, whether each can run, its canvas, lens, popups and editors, each need's spec link and findings, and "Repair across the estate" on the consumer's lens (`cn-repairs`) |
| `js/gcp.js` | merged | `monthOf` moves to `bill.js`. `podsIn` and `loadTestOn` take any configuration. Prices are read from `scale.json` `bill.prices` |
| `js/gcp-draw.js` | merged | **Estimate the cost** on Google Cloud's lens. The month tiles open the estimate. A capability's status comes from `capOf`, and its spec link is drawn |
| `js/model.js` | merged | `capOf`; foundations in a generation; `foundationOf`; a new command's fixtures from its make; `addCommand` keeps the new command's source, with its spec |
| `js/dock.js` | `api-catalogue/js/dock.js`, new | The page's adapter over the shared dock: its world, the capability the screen is on, and each approved repair landed through the page's own edit paths (decision 13) |
| `js/vault.js` | `api-catalogue/js/vault.js`, new | Security: the vault's canvas, lens, editors and step, the credential findings and their rebinding, what a model is handed, and the classified data (decisions 15 and 16) |
| `js/lens.js` | merged | "Repair across the estate" on the catalogue's overview (`ov-repairs`); the generation lens's foundations tile and its spec links; foundations in Changes; Publish counts them; a command's lens heads with its spec's description, its input tile from the spec's tool, its spec (linked, or whole on its circuit) and its findings; each change set row with its spec link and findings |
| `js/canvas.js` | merged | The Consumers row, before Engineering |
| `js/app.js` | merged | The Consumers, Security and Lifecycle views, their crumbs and view-bar tabs; **Agent** on the top bar, between SQL and New, and the dock on every view, SQL's included; the estimate area; `found`, `authored` and `sources` in the state; every popup ends with the spec line of the capability it names |
| `js/areas.js` | merged | The OpenTofu area is the area within Google Cloud whose kind is `files`; the Security area (kind `vault`) is drawn by `vault.js`, its chip counting the secrets the vault holds |
| `js/sql.js` | merged | `{ draft }` opens a new query tab with a script, on its database |
| `js/scene.js` | merged | `startOf`: a scene with `start.after` starts where that scene ends; `worldAt` and `stripAt` from the shared engine |
| `js/prototype.js` | `js/page.js`, merged | The camera's drawing key for a consumer; the address (decisions 5 and 14); `resizable` after every redraw (decision 13) |
| `js/declare.js`, `js/declare-draw.js` | `api-catalogue/js/declare.js`, `declare-draw.js`, new | Authoring a capability behind a command, read from `flow.json`: its tabs, its panels, what is pasted or typed, Resolve, the fixtures, the checks before Stage, the bind (decision 12); where a capability's spec is kept and the specs that name a provider (`specOf`, `specsNaming`), drawn with the engine (decision 11) |
| `js/sej-view.js` | `api-catalogue/js/sej-view.js`, new | The SEJ panel of a command or declaration, and a command worked out on its fixture, drawn with the engine (decision 10) |
| capability foundation's `js/view.js`, `js/fold.js` | `api-catalogue/js/lifecycle.js`, `lifecycle-fold.js`, new | The Lifecycle view's state and what it draws (`viewOf`), its fixture runs through a kernel (`fixtureOf`), its dock's world and steps, and the circuit's responsive placement (decision 14) |
| capability foundation's `js/mount.js` | `api-catalogue/js/lifecycle-draw.js`, new | The Lifecycle view drawn in the page: its canvas, lens, dialogs, popups, **Agent** in its bar and the dock (decision 14) |
| `styles/catalogue.css`, capability foundation's `styles/lifecycle.css` | `api-catalogue.css`, merged | The estimate's, the consumers', the authoring editor's, the vault's and the Lifecycle's rules, scoped to the page's surface, each panel sized by its variable (decision 13) |

The design's `player.js`, `review.js`, `look.mjs`, `hands.mjs` and the capability foundation's `player.js`, `review.js` and `walk.mjs` are not taken: the scene player and the review pages are the designs'. The scene replays in the tests use the page's own step.

**Reason:** this is how every earlier revision went in, and it keeps one engine. A second implementation beside the design's modules would drift from it.

### 2. Data and contracts

| Document | Change |
|---|---|
| `data/scale.json` | The design's, whole. Its `prices` move under `bill.prices`, each with its value, unit, source and SKU. `bill` holds the 16 lines, the 20 prices, the peaks, the commitments, how the price read is made (`reads`) and what scales each tier (`scaling`) |
| `data/kinds.json` | The design's domains `cloud`, `agent`, `authoring` and `code`; the area `estimate` (within `gcp`, kind `estimate`); the area `credentials` as the design has it: word *Security*, glyph `lock`, kind `vault`, and its seven capabilities (`store-credential`, `read-credential-non-disclosure`, `list-credential-references`, `grant-credential`, `rotate-credential`, `revoke-credential`, `read-credential-uses`, each with its status and what it does); the capabilities `estimate-gcp-cost` and `read-gcp-sku-prices`; `languages` (decision 8); each template as its SEJ source with its feature spec (`templates[].source`, `source.feature`) |
| `data/look.json` | The design's `estimate` and `consumer` sizes, and its 14 `panels`, the dock's `agent` among them (decision 13) |
| `data/surface.json` | The design's `estimate`, `consumer`, `feature`, `fixture`, `strip`, `panels` and `security` words; `top.agent`, `consumer.repairs` and `lens.repairs`; `viewbar.consumer`, `viewbar.vault` and their hints; `catalogue.rows.consumers`. Also the one status decision 5 adds, `unread`, and the Lifecycle's tab and crumb (decision 14) |
| `data/consumers/coding-agent.json` | New: the consumer, resolved whole, with its declarations (decisions 5 and 12) |
| `data/art.json` and `art/` | `mark-google-cloud-nat`, the one picture the bill names that the platform lacks. Its file is taken as the bundle resolves it, and its SHA-256 recorded, as the other 24 were |
| `data/commands.json` | `read-gcp-sku-prices` (decision 4). `author-capability` and `store-declaration` are already in it, unchanged |
| `data/features/*.feature` | New: the canonical feature spec of each of the 31 circuits the catalogue serves (its 28 commands and the three capabilities that change it), and of the vault's seven capabilities, beside `data/commands.json`, as Gherkin (decisions 11 and 15) |
| `data/security.json` | New: the vault's canonical spec in sfx-api (`canonical`), its capabilities, the providers a secret may be granted to, the reference pattern, how the host puts a value in place at the exchange (`exchange`), the vault's refusal (`refusal`), the order of the agent's and the person's turns (`agent.turns`), and the needs classified data puts on the backend (`classified.needs`) (decisions 15 and 16) |
| `data/sej/*.json` | New: the SEJ source of each capability the hard parts author, and of `sql-database-writer`, kept once each, its spec in its `feature` (decision 12) |
| `data/flow.json` | New: the authoring flow the editor reads: its five tabs and their panels, what each writes, the actions that write SEJ (`builds`), the fixture lights, the outline's glyphs, the findings' levels and what Stage waits for |
| `data/lifecycle/` | New: the Lifecycle view's data (decision 14) |
| `registry.json` | The consumer document, the specs, the SEJ sources, the flow, `security.json`, the Lifecycle's data, with their contracts |

The contracts change with the data:

- **`contracts/consumer.schema.json`** is the design's `consumer.draft.schema.json`, without `.draft`. It also holds the members the bundle resolves, `cases` and `needs`, and has `place` (a navigation place's id) where the design has `design` (decision 5). It holds `declarations`.
- **`kinds`, `look`, `surface`, `scale` and `scene`** take the design's changes. The scene contract's `start` gains `consumer` and `after`, and a scene gains `sejWorld` and each beat's `sej` edits. A template holds `source`, and no longer `circuit`. `look`'s `panels` is the shared engine's `sej/contracts/panels.schema.json`, by `$ref`.
- **`contracts/flow.schema.json`** is the design's `flow.draft.schema.json`.
- **A spec, an SEJ source and an SEJ edit** are held to the shared engine's `feature-spec`, `sej-source` and `sej-edit` contracts, by `$ref` from `registry.json`. The page keeps no copy of them. A field's class (`x-classification`, `x-redact`, `x-redact-classes`) and an optional input (`required: false`) are those contracts' members: the page holds its classified fields by them and adds no rule of its own (decision 16).
- **`contracts/security.schema.json`** is the design's `security.draft.schema.json`, without the members decision 9 leaves in the tests.
- **`contracts/spec-audit.schema.json`** is the design's `spec-audit.draft.schema.json`: what the spec audit test computes (decision 11).
- **`engineering.schema.json`** gains `read-gcp-sku-prices`'s request and answer, `read-gcp-sku-prices-request.v1` and `read-gcp-sku-prices-result.v1`. These are the names the design's *Answer from an estate capability* template gives every command.
- **The Lifecycle's contracts** (decision 14).

A description that names a design script or folder names the platform's module instead. Every constraint stays as it is.

**Reason:** the data is the specification. Taking it whole, under its contracts, is what keeps the page and the design from disagreeing.

### 3. The estimate

**Where it is.** The estimate is the area `estimate`, one level under Google Cloud, at `?area=estimate` (with `sel` for a line or a tier). Three things reach it:

- **Estimate the cost** on Google Cloud's lens;
- the month tile on Google Cloud's overview and on a tier's lens;
- its crumb.

**What it reads.** It reads `read-gcp-platform`, which Google Cloud already reads, and nothing more until decision 4. Today's configuration is that read's answer. Until it answers 200, the estimate is drawn as that read's absence, exactly as Google Cloud is: its command, its code and why.

**What it computes.** `bill.js` prices both configurations in the page, from `scale.json` `bill` and its load model:

- today's configuration;
- the configuration being estimated: today, the staged changes, or a stage of the roadmap, with every setting the person changes in it.

The person chooses the peak, its hours a day, a request's cost and a committed use discount. Each choice is a step in the page. None admits a run. The rules are held to the whole configuration estimated, and a finding's repair is one click in the estimate.

**Stage this change** opens the tier's editor on Google Cloud with the estimate's values. From there it is planned and staged like any other change.

**Where each price comes from.** Every price says where it comes from, on the screen: sfx-api's docs (cited to the heading), the design's assumption, or the Cloud Billing Catalog (decision 4).

**Reason:** an estimate changes with every choice. A run per choice would cost a run per click and break the page's boundary: “Opening, switching, choosing and reloading admit no run.” `bill.js` holds the rules the design draws. The platform already computes Pods and a tier's month in the page from `scale.json`. The bill is that strategy, priced, each price with its source.

### 4. Google's own prices

`scale.json` `bill.reads` names the capability that makes the estimate read prices (`estimate-gcp-cost`) and the read it reads them through (`read-gcp-sku-prices`).

**When the prices are read.** When the active generation serves `bill.reads.capability`, the estimate reads `read-gcp-sku-prices` once, behind the page, when it opens.

**What is sent.** The read is a GET on its route, `/gcp/prices`, as the design's real-prices scene declares it. It takes:

- `region`;
- `currency`;
- one `services` parameter for each distinct `sku.service` among `bill.prices`.

`data/commands.json` holds it as a `read`, with that route and its answer contract. The workspace adapter forwards it as it forwards `read-gcp-platform` (`clients/api/workspace.mjs` `engineeringRoute`), each parameter validated.

**What it answers.** Each SKU, with its unit, its price and when the price took effect.

**What the estimate does with it.**

- A price with a `sku` takes that SKU's price from the answer, and says it was read from the Cloud Billing Catalog, naming the service and the SKU.
- A price whose SKU the answer lacks stays as the bill declares it, and says the read didn't carry it.
- A price with no `sku` (Azure SQL as Azure billed it) stays as the bill declares it.
- A read that answers no 200 leaves every price as the bill declares it. The read note says why: the command, its code and why.

**`estimate-gcp-cost` itself** is never called by the page (decision 3). It stays the catalogue's command, served for any other caller. On the estimate it is drawn with its status, like every capability the area lists.

**Reason:** this is the design's rule, `bill.reads`, as data. The price read is a GET, so it is a read, with no admission. The platform's practice holds too: a read that has not answered is drawn as its absence, never guessed.

### 5. Consumers

**Where they are.**

- **The view.** **Consumers** is a tab of the view bar, after *Its circuit*. Its address is `?consumer=<id>`, with `sel=case:<id>` or `sel=need:<id>`. The crumbs are *Catalogue*, then the consumer, then the use case or need selected.
- **The catalogue's row.** The catalogue's canvas has a **Consumers** row, before Engineering: a chip for each consumer, with how many use cases can run and how many needs are served. Clicking a chip opens its view.

**The document.** `data/consumers/coding-agent.json` is the design's consumer, resolved whole as the design's `bundle()` resolves it:

- **`cases`:** each of the coding agent's 13 use cases, with its short name, title, chapters and steps;
- **`needs`:** each of its 38 needs, with its word, glyph, what it is, where it is needed, and the steps it is seen at. That covers its own needs and the six it shares with Maintenance;
- **`declarations`:** the nine capabilities the hard parts author behind its commands, each naming its SEJ source in `data/sej/` (decision 12).

Take all three from the bundle at adoption. The document is then the platform's own and names no sfx-website path. Its `design` member, which says where in sfx-website those were read, is replaced by `place`, the id of the shell's navigation place the consumer is: `agent` for the coding agent.

**Each need's status** comes from what the page has read. Its make's kind decides it:

| Make | Served | Published | Staged | To make |
|---|---|---|---|---|
| `command` | The active generation names it (`GET /sfx/v1/host-catalog/active`) | A generation the receipts read names it | Staged in the tab | Otherwise |
| `foundation` | The active manifest's `foundations` names it, at its digest | A candidate's manifest names it | Staged in the tab | Otherwise |
| `sql` | Every object it names is in that database's inventory (`read-estate-sql-inventory`) | — | — | Otherwise |
| `authored` | The estate's catalogue (`GET /sfx/v1/circuits`) lists the declaration's id | — | — | Otherwise |
| `own` | Always: the coding agent draws it on its own screens | — | — | — |

The `unread` status covers a need whose read has not answered: the inventory for a store, the circuits list for an authored capability, or the active catalogue for a command or foundation. It is drawn *Not read yet*, with the read's command and why, and it counts as not served. It is `surface.json` `consumer.status.unread`: the word is the platform's own “Not read yet”, the glyph `eye-off` (in the console's sprite), the tone `plain`, and its `about` says which read has not answered.

A use case can run when every need it relies on is served or own. It relies on two sets of needs: those its own steps show (`seen`), and the consumer's `every` needs.

**A need's spec.** A need's lens links what it makes to its feature spec, and lists where that spec and its SEJ disagree (decision 11):

- a command make: the spec its source carries, from its template or as it was staged;
- an authored make: the spec in its SEJ source;
- a store: a link to the spec of each capability whose spec names it as a provider (`specsNaming`);
- a foundation and the coding agent's own screens: no spec, since neither is a capability.

**Reason:** the consumer is data, so the coding agent is no line of code. Its status is read, never assumed, because the platform's active catalogue already serves some of the coding agent's commands (`read-code-into-circuit`, active since generation 28). The view shows that truthfully from the first load.

### 6. Making a need

Every action is the design's. It is offered only while its need is *To make*.

**A command: Make it.** It opens New command on the consumer's view, already filled in from the make:

- its template;
- its id, target, domain, method, path and callers;
- its fixtures.

New command shows the spec its template writes for it beside the SEJ the template creates, both changing with what is typed (decision 11). The design's two templates are the platform's (`answer-from-capability`, `author-declaration`), unchanged. The person can change any field. **Stage** puts the command in the change set with its fixtures and its source, spec included, and the toast says so. From there it is published and activated as every command is.

**A foundation: Make it.** It opens the foundation's editor: what it adds, to which contract, shown in colour, with its fixtures. **Stage** puts it in the change set (`found`), kept in `sessionStorage['sfx.api-catalogue.changes']` with the rest. Decision 7 says how it publishes.

**A store: Make it.** It opens SQL on the store's database, with a new query tab titled as the make (`conversation-store.sql`) holding its script. Nothing runs. **F5** runs it, as F5 runs any query: `execute-estate-sql`, batch by batch between `GO` lines. Its answer is folded in, and Object Explorer reads the inventory again. A batch SQL Server refuses answers as F5 answers today: its `Msg` on Messages, the batches after it still run. The store is served once every object it names stands in that inventory.

**An authored capability: Author it.** It is enabled when every make in its `after` is served. It opens the author editor: its feature spec in colour and in its structure, then the declaration whole, in colour.

- **Its OK admits `author-capability`** through `POST /sfx/v1/runs`. The request, held whole at the input's root as every host capability's is, is `{ "declaration": <the make's declaration>, "expectedDigest": null }`.
- **The answer is folded in.** It is one of the template's variants (`AUTHORED`, `UNCHANGED`, `INCOMPLETE`, `STALE_DIGEST`), with the digest the estate stored. The toast says it, in the design's words.
- **Then the page reads the estate's catalogue again**, and the need is served once the catalogue lists the capability.

While `author-capability` is not served, the action is *Not available yet*, with what it calls for, as the page says it for every unpublished command.

**Reason:** each action is the page's existing path for that kind of change. New command, the change set and Publish handle a command. SQL and F5 handle a store. A host capability's admission handles authoring. So nothing new reaches the API, and the person's word admits every run.

### 7. Foundations in a generation

**What a generation carries.** In the design, a generation's manifest names the foundations it publishes. Each is named by its id and by the SHA-256 of its addition (`model.js` `publish`). Activating the generation runs every foundation's fixtures, on every kernel where its contract is one the kernels evaluate (`kernels: true`).

**When the publisher carries foundations.** That is when the active manifest from `GET /sfx/v1/host-catalog/active` has a `foundations` member. Then:

- Publish sends the staged foundations in the publication, each with its id, contract, addition, fixtures and digest, beside the commands;
- the receipt is checked against them as it is for commands;
- the generation lens's foundations tile draws each one, with each kernel's observation from `verify-capability-evolution`'s newest receipt (`host-of.js`).

**Until then:**

- staged foundations wait in Changes, each with the need on it: *the publisher does not publish foundations yet*;
- Publish publishes the commands and leaves the foundations staged;
- a change set of foundations alone keeps Publish disabled, with that need said;
- the tile's kernels are *Not read yet*.

**The request.** Step 1 adds it to sfx-platform's request for the catalogue's backend:

- `publish-host-capabilities` takes foundations in a publication, and writes `foundations` in every manifest it makes, an empty list when there are none, so a reader can tell that it publishes them;
- `verify-capability-evolution` runs each foundation's fixtures on each kernel, and its receipt carries each kernel's observation.

**Reason:** the publisher refuses what it does not declare. Sending foundations before it carries them would refuse the commands with them. The manifest's own member is a fact the page reads, so what the page does is never guessed.

### 8. Code in colour

The catalogue draws every fixture's input, every foundation's addition, every declaration, every piece of SEJ and every feature spec in colour. It uses the coding agent's own module, `live-circuit/circuit/agent/js/syntax.js`:

- **`inlineOf`** for a value in a line;
- **`codeOf`** for a block;
- **`paintOf`** for Gherkin and for the strip, the reveal and the fixture runs the shared engine draws (its `paint` option);
- **`editOf`** for the field that takes a fixture's input, an expression or a spec: the text in colour as it's typed, its colours drawn under the field in the field's own font, tab stop and wrapping, and the field's own text clear.

The agent's module takes `editOf` and `paintOf` from the design's `designs/coding-agent/js/syntax.js` as they are, beside the functions it already has.

Both take their profiles from `agent/data/languages.json`: JSON, and Gherkin. Where that document holds no Gherkin profile, it takes the one the design's coding agent names through its `app` member (`uses: ["gherkin"]`), with its colours on the shared palette. `kinds.json` `languages` becomes `{ "path": "agent/data/languages.json", "uses": ["json", "gherkin"] }`, relative to `live-circuit/circuit/`, and the kinds contract's pattern says so.

`api-catalogue.css` takes the agent page's `.ca-code` and `.ca-json` rules, the field's `.ca-edit` rules (circuit maintenance's `styles/circuit.css`, where the design keeps them) and the role colours they use (`wb-ls-syn-<role>`), in both themes, scoped to the page's surface. The catalogue page imports them where both clients already serve them for the coding agent (`web-assets.mjs` `agentModules`).

**Reason:** all code shown is in colour, JSON and Gherkin included, drawn by one renderer with its language's profile. The platform already has that renderer, in the coding agent. The owner, 2026-12-10: “All components that accept JSON needs to ensure the JSON is displayed with the right CSS colors.”

### 9. The departures this plan adds

| The design | The platform | Why |
|---|---|---|
| Each price assumed until the commands are activated, then marked as read | Google's prices read through `read-gcp-sku-prices` when the active generation serves `estimate-gcp-cost`, each price from the answer (decision 4) | Ship nothing synthetic: a price is read or said to be assumed |
| Today's configuration from `data/platform.json` | `read-gcp-platform`'s answer; the estimate drawn as its absence until it answers | What a client shows is the API's projection |
| The consumer's use cases and needs read from two other designs | Resolved whole into the platform's consumer document at adoption | No repository owns anything; the platform reads nothing of sfx-website |
| **Open in the coding agent** opens the coding agent's design at the step | It opens the consumer's `place` at its address in the shell's navigation: `/circuit/agent` for the coding agent | The design's prototype is sfx-website's; the coding agent is the platform's own place |
| A fixture's *From the coding agent's example* links to that step | The same words, with no link | No URL to sfx-website |
| A status from the design's state | From the reads in decision 5, with `unread` for a read that has not answered | Unknown stays unknown |
| A foundation published and activated in the page | Published once the publisher carries foundations (decision 7) | The publisher's contract decides what it takes |
| An authored capability stored by the simulation | `author-capability` admitted, its answer folded in, and the estate's catalogue read again | Ship nothing synthetic |
| A hard part's gap is the scene's own world: the command's call step bound to nothing that runs yet | The gap is read: the command's circuit as `GET /sfx/v1/circuits` answers it, its call step's target not in the estate's catalogue | What a client shows is the API's projection |
| A command's spec read from `data/features`, projected by the design's reader | The same specs, kept in `data/features/` beside `data/commands.json`, and each new command's spec staged and published with it (decision 11) | `data/commands.json` is already the platform's one table of commands |
| The Lifecycle's runs, receipts and standings simulated | Standings from the reads the page makes; a run read or admitted on the person's word; the scenes in the tests (decision 14) | Ship nothing synthetic |
| The Lifecycle mounted by its own design's page, with its own player | A view of the API catalogue page; the scene player stays with the scene replays in the tests | One page, one engine |
| A Lifecycle use case opens a sibling design's beat framed | It opens that sibling's place in the shell's navigation: the coding agent's `/circuit/agent`, the API catalogue's own command or need, Maintenance, Run Analysis | No URL to sfx-website |
| The vault's secrets, versions, grants and uses kept in `security.json` `secrets`, and every vault action simulated | References from `list-credential-references` once served, else the references the Credentials area lists today; each version and date from `read-credential-non-disclosure`; uses from `read-credential-uses` once served, else *Not read yet*; each action admitted on the person's word, *Not available yet* while its capability is not served (decision 15) | Ship nothing synthetic: what a client shows is the API's projection |
| The agent's turns in the vault played for `derive-circuit-group` and `vault:model-provider` (`security.json` `agent.capability`, `step`, `field`, `reference`, `prompt`) | The turns' order (`agent.turns`) is the platform's; the capability, step and reference come from the credential finding the person asks about, and the prompt is written from it. The design's example stays in the tests | No capability or reference is named in code or data the page serves |
| Classified data drawn on one capability, `triage-support-ticket`, classified by `security.json` `classified` (`source`, `classes`, `redact`, `synthetic`) | Every capability the page holds whose source has an input; the person sets each field's class, and the classes are authored as SEJ edits. The design's capability, its classes and its synthetic fixtures stay in the tests (decision 16) | Ship nothing synthetic |
### 10. The page uses the shared SEJ engine

**The rule.** A capability is its SEJ source, and its canonical feature spec is where it begins. The circuit is drawn from the source, never the other way round. Every step that builds or changes a circuit shows what it did to the SEJ, the spec and the telemetry. Clicking any part of a circuit reveals its piece of the spec beside its SEJ. This is the shared plan's decisions 2 to 5, and this page holds to them everywhere it draws a circuit.

**What the page imports from `live-circuit/circuit/sej/`:**

| From | What the page uses it for |
|---|---|
| `js/from-sej.js` (shared decisions 2 and 5) | `circuitDocOfSej` for every circuit drawn from a source (a template, a new command, a declaration, the Lifecycle); `applySejEdits` for a scene's and an authoring's world, the vault's rebindings and the dock's repairs; `bindAsProvider` for the bind; `scaffoldSej` for a spec's first SEJ; `fixtureRunOf` for every fixture run, always given `sej/data/kernels.json` (`{kernels}`), so every run names its kernel and every call its resolution |
| `data/kernels.json` (shared decisions 5 and 11) | The kernels and provider profiles every fixture run is resolved through, and the kernels every circuit stands over its providers (decision 17) |
| `js/kernels.js` (shared decision 11) | `kernelOfProvider` and `kernelsOf`: which kernel runs each provider of every circuit the page draws (decision 17) |
| `js/operators.js` (shared decision 8) | `redact`, which the redact repair writes and every preview and fixture run evaluates. The page declares no operator of its own |
| `js/feature.js` (shared decision 3) | `gherkinOf`, `featureOfGherkin`, `formatGherkin` and `structureOfGherkin` for the spec field and its outline; `scaffoldOfFeature` and `undecidedOf` for a spec's scaffold; `telemetryOf` for the strip's telemetry; `specOfPart` for a part's piece of the spec; `featureFindingsOf` for the findings; `toolOfFeature` for a capability's spec link and popup line |
| `js/sej-strip.js` (shared decisions 2, 4 and 5) | `stripOfWorld` and `stripHtmlOf` for the strip; `stripOfPairs` for the Lifecycle's strip; `revealOfDoc` and `linkedRevealHtmlOf` for a clicked part; `fixtureHtmlOf` for a fixture run |
| `js/sej.js` (shared decision 1) | `preview` for every expression worked out on an example, and for every outcome's selection |
| `js/dock.js`, `js/repair.js` (shared decision 6) | The repair agent's dock on the page and "Repair across the estate" (`dockViewOf`, `dockHtmlOf`, `estateViewOf`, `estateHtmlOf`, `patternOf`, `stableOf`, `rid`; `repairOf`), through the page's adapter (decision 13) |
| `js/splitter.js` (shared decision 7) | `resizable` for the page's panels (decision 13) |
| `data/sej.json` | `derives` (the `command` and `author` shapes, `requestSuffix`), `feature.rules` and their levels |
| `sej.css` | The strip, the fixture run, the reveal and the spec, in both themes |

**What is the page's own,** and draws nothing of SEJ or spec itself:

- `declare.js` and `declare-draw.js`: the authoring flow, read from `flow.json` (decision 12), and where a capability's spec is kept (decision 11). Their `specHtmlOf`, `revealHtmlOf`, `findingsHtmlOf` and `specLinkOf` hand the engine's output the page's words and the painter, and add nothing to it.
- `sej-view.js`: the SEJ panel under a command or declaration, and a command worked out on its fixture (`programOfCircuit`, `trialOfCircuit`, `worked`). Every expression and every outcome's selection in it is evaluated by `sej.js` `preview`. Its own truthiness rule is removed, so nothing but the engine evaluates SEJ. Its strip, `stripsOf`, is `stripOfWorld` drawn by `stripHtmlOf`, with one addition of the page's: for a source that carries a spec, a step that leaves the spec or the telemetry as it was says so (`surface.json` `strip.specSame`, `strip.telemetrySame`), so every step shows both.
- `lifecycle.js`: the Lifecycle's state and view, built on the same imports (decision 14).
- `dock.js`: the dock's adapter, and nothing else of the dock (decision 13).
- `vault.js`: Security, the credential findings and their rebinding, and the classified data (decisions 15 and 16). Its findings on a capability's classes are the engine's `classified-to-model`; it raises only the vault's own four (decision 15).

**What leaves the plan.** The previous revision of this plan created `live-circuit/circuit/sej/` itself. That is now the shared plan's, built once before this one. This page builds no file of it, and its tests hold no engine function; `sej/sej.test.mjs` does.

**A circuit read from sfx-api** is drawn as read, with its spec from `data/features/` (decision 11). Retiring a command drops its source (`drop`), and the strip says it left whole.

**Reason:** the owner, 2026-12-10: “SEJ+kernels is the magic behind the whole architecture. Everything is an effect of that architecture”. And: “the better we implement this stuff in a data-driven way instead of having bespoke code files, the better sfx-platform will be able to integrate the design.” One engine, from contracts, is what lets every page agree on what a capability's SEJ and spec are. A copy in this page would drift from it.

### 11. A feature spec for everything the page shows

**Where each spec is kept.** `specOf` finds a capability's spec in this order:

1. the source of a command added in this tab (the state's `sources`), or of a declaration (`data/sej/<id>.json` `feature`);
2. for a command make not yet added, the spec its template writes from the make's id and target;
3. `data/features/<id>.feature`, for a circuit the catalogue serves: the 31 specs the design keeps, one for each of its 28 commands and its own three circuits, and the seven of the vault's capabilities, taken whole at adoption. Each is read with `featureOfGherkin`.

When a command is published, its spec is written to `data/features/<id>.feature` with the change, as the command is written to `data/commands.json`. A capability or command that keeps no spec is a finding wherever it is shown.

**New command writes a spec.** Each template's source carries its feature spec (`kinds.json` `templates[].source.feature`). New command shows that spec, filled from what is typed, in colour beside the SEJ the template creates, with its findings. Stage keeps it with the command's source.

**Where a spec is drawn:**

- **The spec in full,** in colour and in its structure, its outline beside it: on a command's circuit, in New command, in the author editor, and on the authoring editor's spec tab.
- **A spec link** (`specLinkOf`: the tool the capability is offered as, its name and description, its inputs on hover, opening its circuit): on a command's lens away from its circuit, a need's lens, an editor open on a command, each change set row, each command a generation adds or revises, and each capability on Google Cloud.
- **A popup line** (`specPopOf`): every popup of a part that names a capability ends with the tool it is offered as.
- **A command's lens** heads with its spec's description, and its input tile lists the spec's inputs.
- **A clicked part** of any circuit: its piece of the spec beside its SEJ, linked (`revealHtmlOf`, from `specOfPart` and `revealOfDoc`).

**Findings.** Where a spec and its SEJ disagree, `findingsHtmlOf` draws `featureFindingsOf`, each at its level (`data/sej.json` `feature.rules`, glyph from `flow.json` `findingLevels`) in `surface.json` `feature.rules`' words. They stand on a command's lens, a need's lens, New command, the authoring editor's checks tab and each change set row. A finding at the block level keeps Stage disabled, as the page's other blocks do (shared decision 6).

**The spec audit.** Every beat of every scene is one of four kinds, read from what it does and the screen it leaves:

- **a**, it changes a capability, command or circuit: its strip shows, for every source it changes, the SEJ before and after, the spec lines it changes or that the spec is unchanged, and the telemetry or that it is unchanged;
- **b**, it opens or inspects one: the screen reaches its spec (a part as its spec beside its SEJ, a circuit as its whole spec, anything else as a link);
- **c**, it changes what is offered or read about one elsewhere (the change set, a generation, a need, Google Cloud's capabilities, a store a capability reads): each one it names links to its spec;
- **d**, it touches no capability (SQL, the estimate, settings, a secret's value).

The design's 476 beats are 104 of a, 104 of b, 93 of c and 175 of d, with no shortfall. `spec.test.mjs` computes the audit with the page's own step and holds it (Tests, 4).

**Reason:** the owner, 2026-12-11: “Every capability gets its own spec, and every internal provider is essentially a capability, which gets speced as well.” And: “Validation issues between the feature write-up and the SEJ needs to be surfaced in circuits, ontology, and anywhere a capability/circuit is inspected.” The commands are already the platform's own data (`data/commands.json`), so their specs are kept beside them.

### 12. Authoring a capability behind a command, spec first

**A new command** starts from its template's SEJ source (`kinds.json` `templates[].source`), with its id and target filled from what is typed. Its circuit is what `circuitDocOfSej` resolves that source into. New command shows what each field typed did to the SEJ and the spec, with the strip.

**Authoring a capability behind a command** follows `flow.json`, a tab at a time, a panel registry keyed by the names the flow gives:

1. **Its spec** (`feature`). The capability's canonical feature spec, pasted as Gherkin into a field in colour and kept in its structure, the outline beside it. **Resolve into the circuit** reads it with `featureOfGherkin`: it must be the spec the capability is written with. Resolving it scaffolds the first SEJ (the `feature` edit), the fixtures it comes with join it (`example` edits), and the circuit appears with the calls its providers take and the outcomes still to write. A clicked part shows its piece of the spec beside its SEJ.
2. **Its expressions** (`write`). Each provider contract, step and outcome the spec's scaffold does not already hold is pasted or typed as JSON into a field in colour. **Resolve into the circuit** takes it only if it is the next one the capability is written with (`flow.json` `expression.match`: canonical). The circuit beside the editor is `circuitDocOfSej` of what is resolved so far, the parts the last one created lit (`flow.json` `lit`) and brought into view. A fixture can be picked to preview each expression on.
3. **Its fixtures** (`fixtures`). Each fixture runs virtually by `fixtureRunOf`, resolved through a kernel as a real run is (shared decision 5), and is drawn by `fixtureHtmlOf` with the kernel that resolved the run and each call's resolution; the circuit is lit along the picked fixture's run, its kernels included (`flow.json` `fixtureLights`: a held request or answer lit as holding, a caught one as breaking at its port, its provider left dark, and an outcome other than the one expected lit as breaking). A fixture the declaration marks as pasted (`pasted`) is pasted here and resolved like an expression. A pasted fixture that calls for a repair (the declaration's `repairs`) runs red when it is pasted; the parts it names are then written, each step as it was first written and now as it is kept, each outcome's selection for the first time, every change shown as SEJ before and after, and the fixture is run again and holds.
4. **Its checks** (`checks`). Every operator is one of the kernels', every provider exists, every contract and selection holds, every fixture ends at its outcome, the digest is minted over the canonical JSON, and the spec's findings.
5. **The bind** (`bind`). `bindAsProvider` draws the capability arriving in the command's call step through its port, before and after side by side, and the command's circuit is pinned to its digest. A capability that is the provider of another's step (`providerOf`) is authored first, and bound in that step the same way.

Stage waits for everything `flow.json` `stage` names: everything written, the providers staged, the checks and bind tabs seen, the checks holding.

**The strip** heads the lens under each step that changes the SEJ: each change at its pointer, before and after, what it put on the circuit, every changed expression worked out on the examples, and the spec and telemetry it changed or that they are unchanged.

**The hard parts' scenes are the deterministic guide.** Each of the seven `declare-` scenes authors the capabilities behind one command, by this flow, in this page. Each begins with its spec pasted, and its strip-carrying beats are the spec, each expression, each pasted fixture and the bind:

| Scene | Command | What it authors | Beats | With SEJ edits |
|---|---|---|---|---|
| declare-compose | `author-capability` | `compose-declaration`: compiles the SEJ against the kernels' operators, composes the declaration whole, mints its digest and checks every outcome has a selection | 26 | 10 |
| declare-sandbox | `run-code-on-examples` | `run-in-sandbox`: runs supplied code on its examples through the kernels' language port, with no network, and keeps what each returned or raised; a digest pasted with its prefix runs red until the run step is guarded and it ends `INVALID_REQUEST`, and the port's declared failure runs red until `PORT_FAILED` is selected | 33 | 16 |
| declare-kernel-evidence | `verify` | `compare-kernel-evidence`: runs a declared scenario on each language's kernel and compares the evidence | 20 | 5 |
| declare-groups | `read-repository-into-circuits` | `derive-circuit-group`: derives the capabilities, dependencies and circuit groups of a repository | 22 | 7 |
| declare-application | `run-application-on-examples` | `verify-application-behavior`: verifies an application's behavior across its interconnected capabilities | 24 | 9 |
| declare-parity | `propose-repository-change` | `show-behavioral-parity`: parity only when every test ends alike on the code as it was and as replaced, bound into the command's call step; the command hands the person the change, written into the repository the code came from with its tests passing. No pull request, branch or review step: the owner, 2026-12-11, “A pull request process has not been introduced as a desired design element by me.” | 24 | 9 |
| declare-selection | `send-message`, OV3's turn | `establish-fulfillment`, then `select-capability-for-objective`: fulfillment checks every obligation every turn, and the selection binds it as the provider of its close step, then chooses what answers the first unmet obligation; an objective with no obligations runs red until the close step is guarded and it ends `INVALID_REQUEST` | 43 | 19 |

Each beat's edits are its data (`sej`), and the page's step makes exactly them: `authoring.test.mjs` holds it.

**Every kept fixture runs through a kernel.** That covers every fixture of every SEJ source in `data/sej/`, every fixture a consumer's command or declaration keeps, every fixture run a scene draws, the vault's run of a capability that uses a secret and the classified data's fixtures. None is run any other way.

**A fixture is a real execution, and holds only at its declared outcome.** A fixture runs the capability through a kernel exactly as a real run is resolved; only each provider's answer is mocked, and each mocked answer holds its provider's contract. Every fixture says the declared outcome it ends at (`expect: { outcome }`, circuit maintenance's sej-source contract; nothing else may be expected). It holds only when the run reaches that outcome (`fixtureRunOf` `holds`). A run caught at a contract (a request or mocked answer off its contract, an unmocked call, a refused expression, a list over its limit) reaches no outcome, so it fails, and the page draws and counts it as failing everywhere: the fixtures tab, the fixture circuit, the checks, the Lifecycle. Testing takes no refusal as a pass. A case that must fail is a failure outcome the capability declares and its SEJ selects, either a `when` guard that never makes a call with a request that wouldn't hold, or a selection over the provider's own declared failure answer: `run-in-sandbox` ends `INVALID_REQUEST` on a digest it can't hold the file by and `PORT_FAILED` on the port's declared failure, and `select-capability-for-objective` ends `INVALID_REQUEST` on an objective with no obligations. The same holds for every estate database capability tested on its fixtures.

**Reason:** the owner, 2026-12-11: “We also need to ensure that the fixture runs are real executions through the kernel with data mocks. This strategy is to be applied in testing the API catalogue and the estate database capabilities. We should never get a refusal in testing mocks.”

**Optional inputs.** `run-in-sandbox` takes either its module inputs (`file`, `sha256`, `export`, `examples`) or its repository inputs (`repository`, `folder`, `commit`, `code`, `tests`, and `database` when it runs as an application); only `language` and `network` are always required. Each of the others says `required: false` in its source's `given` and its spec reads `(optional)` in its type cell (shared decision 5). So its request contract, as a provider in a fixture run and as its MCP tool, requires only those two. The declare-sandbox scene pastes the spec with those cells.

**Reason:** the owner, 2026-12-11: “the initial SEJ authoring must be derived from the feature spec in the scenes so that we see the connection.” And: “Fixtures are powerful because it enables virtualized testing of the data contracts, even for mocking external providers to ensure the circuit executes on the write contract and payloads.” The flow is data, so the editor names no tab, panel or requirement.

### 13. The repair agent's dock and the page's panels

**Where it is.** **Agent** (the sparkle, `surface.json` `top.agent`) stands on the top bar between SQL and New, on every view, SQL's included, and toggles the dock. The dock is drawn by the shared module (`sej/js/dock.js`, shared decision 6) at the right of the stage, as the panel `agent` (`.stage > .ag-dock`, `--dock-w`, dragged by its left edge, 240 to 900 pixels, first 340). SQL's full screen, the person's own choice, hides it with every other bar.

**What it opens on,** the capability the screen is on (`focusOf`): the one open in the authoring editor, else the capability selected (a command, a capability that uses a secret, or a capability under classified data), else the open circuit, else the command or declaration that makes a selected need, else the one the person or the agent last went to. It lists that capability's findings, each with its repair, its proof, the strip before and after, and words drafted where only a person can give them.

**Repair across the estate** stands as a tile in two places, each opening the estate's panel below the canvas (`estateHtmlOf`): on the consumer's lens (`cn-repairs`) and on the catalogue's overview lens (`ov-repairs`). Both read the same world. A rule whose findings are all repaired keeps its row (`rp-done:<rule>`).

**The page's adapter, `js/dock.js`, and nothing else of the dock:**

- **Its world (`worldOf`):** every capability a consumer declares, as its source with the vault's rebindings applied (`usedSourceOf`); every make's source, a command make written by its template when it keeps none (`newCommandOf`); every command added in this tab (the state's `sources`); and the capability the classified data shows (decision 16). Each carries its spec.
- **What it gives the module:** the recipes, `stable` and `learned` from `sej/data/repairs.json`, plus what the person settled in this tab; every kept spec (`specs`); the words of `agent.repair` in the engine's surface; and the person's state. It draws with the agent's colour renderer (`paintOf`), so JSON in the dock is in colour.
- **Its handler (`repairStep`):** `open`, `estate`, `visit` and `inspect`, `start`, `approve`, `approveRule`, `auto`, `pilot` and `pause`. Each repair is worked out on the capability as the repairs before it left it, then landed through the page's own paths: a declaration's edits and the classified capability's are kept in the state with the vault's (`V.edits`, `V.pii`), a command's are applied to its source. Every approval is kept as a learned example.

What the person approves is authored through `author-capability`, as every authoring is.

**The panels.** Every panel the page draws resizes with the shared splitter (shared decision 7). `resizable(app, look.panels, { key: 'ac-panels', words: surface.panels })` runs after every redraw, from `page.js`. The design declares 14, each with its selector, edge, variable and its least, greatest and first size, in `data/look.json` `panels`:

| Panel | What it is | Edge |
|---|---|---|
| `agent` | The repair agent's dock | left |
| `lens-catalogue`, `lens-circuit`, `lens-consumer` | The lens under the catalogue's, a circuit's and a consumer's canvas | top |
| `lens-engineering`, `lens-gcp`, `lens-estimate` | The lens under an engineering area's, Google Cloud's and the estimate's canvas | top |
| `editor-columns` | An editor's left column | right |
| `spec-outline` | A spec's outline beside its Gherkin | right |
| `spec` | A spec's row | bottom |
| `circuit-pair` | The circuit before, beside the circuit after, at a bind | right |
| `fixture-circuit` | The circuit lit along a fixture's run | bottom |
| `source` | An editor's source | bottom |
| `diff` | An editor's difference | bottom |

The Lifecycle view's panels join them (decision 14). SQL keeps its own splitters, as today. `api-catalogue.css` sizes each panel by its variable and by no fixed width or height of its own.

**Reason:** the owner, 2026-12-11: “On any screen, the user should have access to an agent that can assist in the authoring and repair of a circuit.” And: “roll the dock out everywhere”. And: “the UI should never have frozen panels or frozen sidebars that the user can't resize.” The dock is one module; the page keeps only what is its own, its world and where an edit lands, so every page's dock is the same. The panels are data, so a new one is a line in `look.json`.

### 14. The Lifecycle view

**What it is.** The capability foundation design is the Lifecycle view of this page, beside Consumers (its own decision 1). One request is followed through the thirteen stages of a capability's life, drawn as the scenario circuit `capability-lifecycle`. It is a view of this page: no new page, and no new sfx-api operation.

**Where it is.** **Lifecycle** is a tab of the view bar, after Consumers. Its address is `?view=lifecycle`, with `sel=` a stage, state, lane, provider chip or use case, and `run=<runId>` for a run. Its crumbs are *Catalogue*, then *Lifecycle*, then what is selected.

**Its data,** in `api-catalogue/data/lifecycle/`, from the Lifecycle bundle at adoption, each under its contract from the design (`.draft` dropped):

| Document | What it holds |
|---|---|
| `lifecycle.json` | The 13 invariants, 13 stages, 7 readiness states (each with its own receipt kind), the 5 components, the nine foundational capabilities with their 40 providers and their standing, the 19 excluded estate writers, each stage's request expression and each outcome's selection |
| `uses.json` | The 19 use cases: each one's word, glyph, group, request, subject, decision, what closes it, the states it proves (`shows`) and the sibling places it opens |
| `needs.json` | The 14 needs this design records and the 9 it shares, with the lanes and beats that rely on each |
| `circuits/*.json` | The lifecycle's own circuit and its providers' circuits (35), under the shared circuit contract |
| `features/*.feature` | The six specs this design keeps (the lifecycle's and its use cases' subjects) |
| `sources.json` | The Lifecycle bundle's `sources` and `specs` as `data()` assembles them: the SEJ world its fixture runs and its dock read. Each spec is named by id and read where its page keeps it: this view's `features/`, this page's `data/features/`, or Maintenance's |
| `kinds.json`, `surface.json`, `look.json` | Its 17 kinds of part, lights, standings and effects; every word; every size, with its 9 panels |

The use cases' runs (`data/runs/`), scenes and pinned screens stay in the tests.

**What it reads.** Nothing the page does not read already:

- a provider's standing: an estate capability is *served* when `GET /sfx/v1/circuits` lists it at its digest; a catalogue command when the active generation names it; otherwise its standing is the one `lifecycle.json` records (*approved, not built* or *the backend must add*), with its need;
- an estate capability's spec and source: from its declaration, through `read-declaration` once that command is served (one read, by digest, when its chip is opened), else from `features/`; until either answers, the spec tile is *Not read yet*, with that command;
- a run: `run=<runId>` reads that run's output through the run output read the page already uses, and follows its stream while it runs (`d07a4e6`). A run's shape is the design's run contract.

**What it draws:**

- **The lifecycle circuit**, from `circuits/capability-lifecycle.json`, drawn by the engine and placed by `lifecycle-fold.js`. Until `capability-lifecycle` is served it is drawn marked *the backend must add*. Clicking a stage or an outcome reveals its expression, previewed on the run as far as it has gone, beside its piece of the lifecycle's spec (`linkedRevealHtmlOf`).
- **Readiness:** seven cells, each lit only by a receipt of its own kind in the run read. With no run, each is dark and says which receipt lights it.
- **The nine lanes:** each provider a chip holding its own circuit blueprint, with its standing's mark. Clicking a chip opens its circuit, with its lens: its input, result, effect, acceptance check, failure response and callers; its spec link; and its findings, where it has a spec and a source.
- **The use cases:** a chip each. Selecting one lights the lanes, chips and states it relies on; selecting a chip lights the use cases that rely on it.
- **The components:** the estate database, the identity database, the platform, the API host and the SDA kernel, each with what it owns.
- **The specify stage** shows the run's subject's feature spec as a tile; opening it shows the Gherkin in colour, its outline, and the SEJ it scaffolds.
- **A verify stage** whose work ran fixtures shows them as a tile; opening it runs each by `fixtureRunOf`, every provider mocked, resolved through the kernel its providers' profiles name (else the first kernel in `kernels.json`), drawn by `fixtureHtmlOf` with each call's resolution (`fixtureOf`).
- **The repair agent's dock:** see *Its dock* below.
- **A work's strip:** what it did to the SEJ (`stripOfPairs`), with the spec lines and telemetry it changed.
- **A run playing:** the dot travels each operation out through its port to the provider, into the provider's runtime kernel, and back along the drawing's wires, each part lit current, busy, then with what it did, and staying lit; the estate view stands a chip for each capability as the run invokes it.
- **Try a revision:** the whole declaration in the editor in colour, held to the circuit contract, kept in the tab only.
- **Open in:** a use case's sibling moment opens that sibling's place in the shell (decision 9).

**Run it.** On a use case, **Run it** admits `capability-lifecycle` through `POST /sfx/v1/runs` with the use case's request (`uses.json` `request` and `subject`), and the view follows that run. While `capability-lifecycle` is not served, **Run it** is *Not available yet*, with what it calls for. A run held at a stage draws the use case's decision: its question, the admissible choice, the refused one and its reason.

**Its dock.** **Agent** (the sparkle, the engine's `agent.repair.open`) stands in the Lifecycle's bar on every view and toggles the dock, the shared module drawn as the Lifecycle's panel `agent` (`#lc > .ag-dock`, `--lc-dock`). Opening or closing it closes a dialog or framed sibling that covers the view, so the dock and the view stand side by side.

- **Its world** (`lifecycle.js` `worldOf`): the SEJ sources the Lifecycle's data carries (`sources`, as `data()` assembles them: each source of the page's `data/sej/` a run names, and for each use case's subject and the lifecycle itself the source its spec scaffolds, its outcomes selected as the runs select them), each with its spec (`specs`), then every repair the person approved, applied in order as SEJ and spec edits. A fixture run in the view reads the same world, so a provider that is a capability in it is held to what its own source takes.
- **What it opens on** (`dockKeyOf`): the capability the person or the agent went to, else the chip open on the screen, else the use case's subject.
- **Its handler:** the dock's commands (`top:agent`, `rp-*`), the words the person types into a draft (`input:rp-<id>`), and each approval kept as a learned example with the words it settled. A pattern approved across the estate applies every repair of its rule that proves.

**Its panels.** The Lifecycle's look declares 9: `canvas`, `lens`, `strip`, `dialog`, `editor`, `source`, `outline`, `agent` and `player`. The first eight join the page's `look.json` `panels`, their selectors rewritten to the Lifecycle's surface on the page. `player` is the scene player's, and stays with the scene replays in the tests.

**Its scenes,** each a use case, replayed in the tests against the page's own step (Tests, 5):

| Group | Scenes (beats) |
|---|---|
| The first twelve | lease (16), pickup (21), second-caller (9), source (22), grant (10), conflict (17), lost (11), absent (11), repository (23), verifier (24), restore (19), delivery (11) |
| The hard parts | compose (24), sandbox (17), languages (17), groups (17), application (21), parity (19), selection (23) |

That is 19 scenes and 332 beats. Each ends complete: its last run's obligations all met, and the dock closed with nothing left open.

**The verifier scene's last chapter, `repair`** (6 beats), is the dock on the Lifecycle. After the dependants move, the revised verifier, `verify-capability-scenario-outcomes`, takes twenty inputs its spec never explains (`field-unsaid`):

1. **Agent** on the bar opens the dock on it.
2. The agent, with its own cursor, writes what the first input means into the draft's field.
3. The person approves the words, and they are kept as a learned example.
4. **Repair across the estate**: the card for unexplained inputs drafts each of the other nineteen from that example, every repair proved before it is offered.
5. The person approves the pattern once, and the agent applies all nineteen.
6. The dock closes. Each repair goes to `author-capability` as a change set, and the estate only stores it.

**Reason:** the owner, 2026-12-10: “I'm expecting to scenes for all of these use cases. Something is drastically incomplete”. The design's own decision puts the Lifecycle in this page because the catalogue authors and the estate only stores. Its standings and runs are read, because a client shows the API's projection; its use cases are data, so no use case is a line of code.

### 15. Security: the vault, a place of its own

**Where it is.** The Credentials area becomes **Security** (`kinds.json` area `credentials`, kind `vault`). It is a tab of the view bar of its own, *Security*, between Engineering and Google Cloud, with its hint. The Engineering tab opens the other areas; the catalogue's Engineering row keeps Security's chip, which opens it. Its address is `?area=credentials`, with `sel=cred:<reference>` for a secret, `sel=use:<capability>` for a capability that uses one, and `sel=cls:<capability>` for a capability's classified data (decision 16). Its crumbs are *Catalogue*, then *Security*, then what is selected.

**The rule.** A person keeps the platform's secrets here. A value is typed once into a masked field (`type="password"`, `autocomplete="new-password"`), sent in the request that stores it, and never shown, answered or kept again: the field is emptied when the value is sealed, and nothing else holds it (What you must not do, 12). From then on a secret is its reference, the digest of its sealed entry, its version, its ETag (`W/"<version>"`) and its dates. A capability uses a secret only by the reference bound in its step, and the host puts the value in place at the exchange. So everything a model or an agent can read (SEJ, specs, fixtures, prompts, runs, telemetry, the dock) holds the reference only (shared decision 8).

**The canvas.** The findings on top; then a row of **Secrets**, a chip for each (its reference, version, how many it is granted to and its state, *Sealed* or *Revoked*; an alert when a finding names it); then a row of **Classified data** (decision 16).

**The lens:**

- **On the vault:** the canonical tile (the vault spec sfx-api keeps, `security.json` `canonical`, its three holds in the popup), every credential finding, and the vault's seven capabilities as spec links. Actions: **Add a secret** and **Ask the repair agent**.
- **On a secret:** its state; who it is granted to, a row of icons (a provider or a capability), each opening the capability's lens; its uses, with a table of each (when, by, step, run, outcome); the findings that name it. Actions: **Rotate**, **Grant**, **Revoke**. A revoked secret shows the agent's drafted rebindings (below) and **Approve them as one pattern**.
- **On a capability that uses one:** its spec link; its step that sends the credential revealed, its spec beside its SEJ; its first fixture run through its kernel; and the exchange: the request as the step composes it, holding the reference, then the header the host puts in place (`security.json` `exchange`: `Authorization: Bearer` and the mask, never a value). Action: **Run it**.

**The editors.** *Add*: a reference, held to `security.json` `reference.pattern` and not already held, and the masked field; **Seal** is enabled once both hold. *Rotate*: the masked field only; the write carries the ETag it read, and a stale one is refused with 412, as sfx-api's vault spec says. *Grant*: a choice of each provider in `security.json` `providers` and each capability a consumer declares. *Revoke*: before it is done, the findings it would raise, so the person sees what relies on it.

**What it reads and admits.** Every action is the person's, admitted on the person's word through `POST /sfx/v1/runs`, as decision 9 and What you must not do, 8, say:

| Action or read | Capability | Today |
|---|---|---|
| The references | `list-credential-references` | Not served: the references the Credentials area lists today |
| A secret's version and dates | `read-credential-non-disclosure` | Served (the estate) |
| Seal | `store-credential` | Served (sfx-api's host), as storing a credential is today |
| Rotate | `rotate-credential` | *Not available yet* |
| Grant | `grant-credential` | *Not available yet* |
| Revoke | `revoke-credential` | *Not available yet* |
| Its uses | `read-credential-uses` | *Not read yet* |
| Run it | the capability that uses the secret | Once the estate's catalogue lists it |

Each *Not available yet* says what it calls for, in `kinds.json` `areas.capabilities` words, as the page says it for every capability not served.

**The credential findings** (`vaultFindingsOf`), computed in the page over the declarations' sources and the secrets read, in `surface.json` `security.rules`' words:

- `not-held`: a capability names a reference the vault doesn't hold;
- `revoked`: it relies on a revoked one, so its next use is refused at the exchange;
- `out-of-scope`: it names one it isn't granted;
- `from-input`: a step sends the credential its caller picks (an input whose pattern starts `^vault:`), so any caller could name any secret.

**The rebinding** (`rebindsOf`, `bindEditsOf`). For each capability a revoked secret leaves without a credential, the agent drafts the step that sends one bound to the replacement a person sealed and granted it, as SEJ edits: the step's field becomes the replacement's reference, and the input the caller picked it with leaves the inputs, the spec and the fixtures. Each is drawn before and after, in colour, with its proof: its findings gone, none raised, every fixture ending where it did. The person approves them as one pattern, and they are authored through `author-capability`.

**The agent in the vault.** **Ask the repair agent** plays the turns `security.json` `agent.turns` orders, in a panel at the head of the lens, each marked as the agent's or a person's:

1. *read* (agent): it reads the finding;
2. *propose* (agent): it proposes the reference the step binds, shown as SEJ (the rebinding above);
3. *enter* (person): the agent stops, its next turn disabled until the person has added and sealed the value;
4. *grant* (person): it stops again until the person has granted it;
5. *read-value* (agent): it asks the vault for the value, and the vault refuses it with `CREDENTIAL_VALUE_NOT_DISCLOSED` (`security.json` `refusal`, from `read-credential-non-disclosure`), the reason drawn;
6. *check* (agent): it reads what the vault does answer (stored, its version and when), runs the fixtures through their kernel, and no finding stands.

Beside the turns, **What the model can see** (`modelSeesOf`): its prompt, then its context: the findings, the step's spec lines, its SEJ, its run (fixture, request, outcome) and its telemetry's names. Every secret in it is a reference. The agent never enters, reads, rotates or revokes a value; a value moves only on a person's turn.

**`derive-circuit-group`.** Its kept source takes `credential`, an input its caller picks, and its `read` step sends it to the model provider through `ask-model`, so the vault raises `from-input` and, until the secret is added, `not-held`. Take the source as the design keeps it. The vault and vault-agent scenes each end with its `read` step sending the reference bound there and the input gone from its inputs, spec and fixtures: that is the edit the person approves, authored through `author-capability`.

**Its scenes:**

| Scene | Beats | What it shows |
|---|---|---|
| vault | 18 | The vault opened, its one finding on `derive-circuit-group`; the vault's own specs; a secret added (reference, value typed once into the masked field, sealed); granted to `http-exchange` and `derive-circuit-group`, the finding clearing; the capability opened and run once, the request holding the reference and the host putting the value in place; rotated to version 2, the write carrying its tag; its uses read; revoked, the editor first naming what relies on it, a finding raised; its replacement sealed and granted; the agent's rebinding drafted before and after with its proof, approved as one pattern, no finding standing |
| vault-agent | 9 | The agent reads the findings; what a model can see, references only; it proposes the binding as SEJ (the input leaving the inputs, the spec and the fixtures); it stops for the person to enter the value and again to grant it; it asks the vault for the value and is refused; it checks what the vault answers and runs the fixtures through their kernel, no finding standing |

**Reason:** the owner, 2026-12-11: “there is one important (extremely important) element of the application and use cases that we missed: security. We need to establish the ability for the user to manage secrets in the security vault and show how that is done by the user and separated from model access.” The values stay the person's and the host's; everything else holds a reference, so nothing a model or an agent reads can leak one. The vault's capabilities are the catalogue's and the host's, so the page admits each on the person's word and draws the ones not served as their absence.

### 16. Classified data: PII and PHI kept from models

**The rule.** A field that holds personal or health information says so in its schema: `x-classification` (`public`, `internal`, `pii`, `phi`), and how it is redacted before a model reads it, `x-redact` (`digest`, the default, or `mask` with `x-redact-classes`). It is said once, in the SEJ source's `given`, and the spec's input and the capability's contract follow it. These are members of the shared engine's `sej-source` and `feature-spec` contracts; the page adds no rule (shared decision 8). A model step that reads a `pii` or `phi` input outside `sha256` or `redact` raises the engine's `classified-to-model`, at the `block` level, so Stage and Publish wait for it. The `redact` operator is the engine's (`sej/js/operators.js`); the page declares none. `security.json` `classified.needs` records what this puts on the backend: the kernels' contract validator admits `x-classification` as an annotation that validates nothing, and every kernel evaluates `redact`.

**Where it is drawn.** The Security canvas's **Classified data** row holds a chip for each capability the page holds a source of, with how many of its fields carry a class. Its lens (`sel=cls:<capability>`):

- a tile for each input with its class (`surface.json` `security.class`: its word and glyph), personal and health information in the warning tone;
- a tile for each need in `classified.needs`;
- its spec whole, in colour; its contract with each field's class, in colour; its model step revealed, its spec beside its SEJ; its findings;
- while `classified-to-model` stands, what the model would receive is withheld, with why; once it is mended, the request the model step receives on its first fixture, then every fixture run through its kernel;
- its telemetry, names only.

**Classify its fields.** The person sets each field's class and redaction, from the engine's enums. Each is an SEJ edit on the field's schema (`/given/<field>/schema`), and the spec and the contract follow it at the same step; the strip shows each. The edits are kept in the tab, as an authoring's are, until the person authors them through `author-capability`.

**The redaction.** **Ask the repair agent** opens the dock on the capability (decision 13). It lists each `classified-to-model` finding with the repair the engine's recipe writes: a field that says `mask` read through `{op: "redact", classes}`, so the model still reads the text with its personal details masked; a field that says `digest` read through `{op: "sha256"}`, so it still joins and says nothing. Each has its proof: the finding cleared, nothing raised, every fixture ending where it did. The person approves them as one pattern.

**Fixtures** of classified data are synthetic only, and say so.

**Its scene, pii (7 beats).** It starts where vault ends:

1. *Classify its fields*: the ticket triage capability opened under classified data, its fields unclassified; classified in one step, four schema edits (the subject and tier internal, the body personal information masked for email, phone and name, the requester's email personal information sent as its digest); the findings blocking it, what the model would receive withheld.
2. *The repair agent redacts it*: the dock opens on the capability with both findings and their repairs; the agent opens each, its proof holding; the person approves them as one pattern (two edits: the body masked, the requester as its digest); its fixtures run through their kernel, synthetic and saying so, its telemetry names only.

`triage-support-ticket`, its classes and its synthetic fixtures are the scene's, and stay in the tests (decision 9).

**Reason:** the owner, 2026-12-11: “as well as how to handle PII and PHI in the feature spec, SEJ, and contracts.” The class travels in the schema, so the spec, the SEJ and the contract can never disagree on it, and the finding, the repair and the operator are the engine's, so every page keeps classified data from models the same way.

### 17. Every circuit stands its runtime kernels over its providers

Every circuit the page draws stands, above each provider, the runtime kernel that runs it, wired to it, as the shared plan's [decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers) draws it: in a row of its own above the providers, each kernel with its language's mark, *Runtime kernel*, its word, its runtime and how many providers it runs, and each provider with its kernel's mark in its corner. No circuit on the page is drawn without them.

- **Where.**
  - *Its circuit*: every command's circuit, lit by its last try (the design's `circuitOf`).
  - A declaration's editor: the circuit its spec scaffolds, the circuit each expression resolves into, tab by tab (`engineSvg`, `circuitPanel`), and the bind's before and after.
  - A fixture's circuit, lit along the picked fixture's run: each kernel stands over the providers whose calls it resolved, and lights as that run's `resolution` names it.
  - The Lifecycle (decision 14): its blueprint, full and folded. The folded placement keeps the chain: the selected provider's kernel stands above it, wired to it, the step's wire to its port beside it. And each lane's chips, and the estate view's chips, each holding its own blueprint.
- **Which kernel.** `kernelOfProvider(kernels, provider, run)` for each provider. The run's kernel is the one the command's fixture runs are resolved through: the kernel its providers' profiles name, else the first in `kernels.json` (Node). The catalogue's own capabilities and the estate's have no provider profiles today, so their providers stand under Node; a language named on a fixture (`scale.json` `languages`) is that kernel's mark.
- **A run.** As a command's try or a Lifecycle run plays, the dot goes from each provider into its kernel and back; the kernel lights busy, then done, and stays lit. The Lifecycle's route goes operation, port, provider, kernel, provider, port, operation.
- **The marks.** Each kernel's mark is its `art` in `kernels.json`, resolved from the infographic layer's retained marks as the page resolves `scale.json`'s; the design's bundle hands the circuit engine those marks (`D.engine.art`).

**What the design holds.** Every circuit the page draws, every command's and every SEJ source's in `data/sej/`, stands each provider under exactly the kernel `kernelOfProvider` names, its mark drawn: 41 circuits and 153 providers (`scripts/check.mjs`). The Lifecycle's check holds the same for every one of its circuits, the route through each provider's kernel, and its folded placements at both widths.

**Proved** by the plan's coverage map ([Coverage](#coverage-every-scene-and-screen-traced-and-proved)): every capture of a screen on a surface that draws circuits records each provider the drawing has, the kernel it is wired to, how that kernel runs it and its wires to a kernel, and the verifier holds every one to this rule. The plan is not complete while a provider stands under no kernel, under another kernel than the rule gives it, or under more than one.

**Reason:** the owner, 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.” The page authors capabilities that the kernels run, so every circuit it draws shows them.

## Step 1: the governing documents, in sfx-platform

In sfx-platform, only `docs/sla/` governs. The shared plan's step 1 comes first. Then correct these, so that no rule there contradicts the work:

1. **`docs/sla/product-contract.md`, row *The API catalogue*.** In its description, after the sentence that ends “Declarations opens Maintenance in the same shell”, add:

   > Below Google Cloud, its Estimate prices today's configuration beside one the person builds, line by line from the bill the page keeps, scaled down beside scaled up; choosing admits nothing, and once the active catalogue serves `estimate-gcp-cost` its Google prices are read through `read-gcp-sku-prices`. Its Consumers view draws each product that runs on the catalogue, its use cases and its needs, each need's status read from the active catalogue, the databases' inventories and the estate's catalogue. A need is made the page's own way: a command through New command, a foundation staged and published once the publisher carries foundations, a store opened in SQL and run with F5, and an authored capability by the person's Author it, which admits `author-capability`. A capability behind a command is authored from its canonical feature spec, which scaffolds its first SEJ; its expressions are pasted or typed and resolved into the circuit, its fixtures run virtually with every provider mocked, and it is bound as the provider of the command's call step through its port into that step's slot. Every command and capability carries its feature spec, every circuit reveals a clicked part's spec beside its SEJ, and every lens and the change set raise where a spec and its SEJ disagree. Its Lifecycle view follows one request through the thirteen stages of a capability's life, its readiness lit only by receipts, its standings read. Its Security tab is the vault: a person adds, grants, rotates and revokes the platform's secrets and reads who used each, a value typed once into a masked field and never shown or kept again, and everything a model or an agent can read holds only a secret's reference. A field's class (personal or health information) is declared in its schema, and a model step never reads a classified value unredacted. The repair agent's dock stands on every view, with Repair across the estate on Consumers and the catalogue's commands. Every circuit, strip, reveal, fixture run, finding and repair is drawn by `live-circuit/circuit/sej/`, and every fixture run is resolved through a kernel.

   In its acceptance, replace “(catalogue, retire, sql, ssms, engineering)” with “(all twenty-four, and the Lifecycle's nineteen)”, and add: “No secret's value is held anywhere a model or an agent reads, and no classified input reaches a model unredacted (`api-catalogue/security.test.mjs`).” And: “The consumer document holds its contract, and every command the coding agent calls is one of its makes (`api-catalogue/consumer.test.mjs`). Every circuit is `circuitDocOfSej` of its SEJ source, and every step that writes SEJ carries its edits (`api-catalogue/authoring.test.mjs`). Every beat reaches the spec of what it touches (`api-catalogue/spec.test.mjs`).”
2. **`AGENTS.md`.** In the bullet on Maintenance and the API catalogue, change “in the API catalogue, Publish, Activate, Roll back and Read again” to “in the API catalogue, Publish, Activate, Roll back, Read again, Author it, the Lifecycle's Run it, and Security's Seal, Rotate, Grant, Revoke and Run it”. Add to it: “A secret's value is the person's: only its reference is held by anything a model or an agent reads.”
3. **`docs/implementation-skills/maintenance/README.md`:**
   - **The address table:** add `consumer` (a consumer's view), `area=estimate`, `area=credentials` with `sel=cred:`, `use:` and `cls:`, and `view=lifecycle` with `run`.
   - **The change set:** it also holds staged foundations, `found`, and each added command's source with its spec.
   - **Boundary 2:** add *Author it* (decision 6), Publish's foundations (decision 7), the Lifecycle's *Run it* (decision 14), and Security's *Seal*, *Rotate*, *Grant*, *Revoke* and *Run it* (decision 15).
   - **The reads table:** add four rows:
     - the estimate's: `read-gcp-platform`, then `read-gcp-sku-prices` once `bill.reads.capability` is served;
     - the consumers': the active catalogue, the inventories and `GET /sfx/v1/circuits`, already read;
     - the generation's foundations: the active manifest and the evolution proof's receipt;
     - the Lifecycle's: the circuits list and the active catalogue, already read; `read-declaration` per chip opened, once served; a run's output;
     - Security's: `list-credential-references` and `read-credential-uses` once served; `read-credential-non-disclosure` per secret.
   - **The tests list:** the 24 scenes, the Lifecycle's 19, `consumer.test.mjs`, `authoring.test.mjs`, `spec.test.mjs`, `lifecycle.test.mjs` and `security.test.mjs`.
   - **The engine:** the page draws every circuit, strip, reveal, fixture run, finding and repair with `live-circuit/circuit/sej/` (decision 10), and its dock is the shared module with the page's adapter (decision 13).
   - **Secrets:** a value is typed once into a masked field and never held again; the page keeps references only (decision 15).
4. **`docs/request-api-catalogue-engineering-2026-12-08.md`:** add a section, *7. Foundations in a generation (added 2026-12-10)*, holding decision 7's request word for word, with this plan's date.
5. **`docs/maintenance/README.md`:** after the work, a dated section *Estimate, consumers, foundations, the hard parts, specs, the Lifecycle, the dock and security*, in the form of the earlier ones: *What was built*, *Where the platform departs from the design* (decision 9's table), *Tests* and *Verification*.

## Files, in sfx-platform

The shared plan builds `live-circuit/circuit/sej/`, the dock module and the `redact` operator. This plan adds:

```
live-circuit/circuit/
  api-catalogue.css                 merged: the estimate, the consumers, the authoring editor, the vault, the Lifecycle, code in colour, panels by variable (decisions 1, 8, 13, 14, 15)
  api-catalogue/
    registry.json                   + the consumer document, the specs, the SEJ sources, the flow, security.json, the Lifecycle's data and their contracts
    contracts/
      consumer.schema.json          new (decision 2)
      flow.schema.json              new (decision 2)
      security.schema.json          new (decisions 2, 15)
      spec-audit.schema.json        new (decision 11)
      lifecycle/*.schema.json       new: lifecycle, uses, needs, kinds, surface, look, run, scene, view (decision 14)
      kinds.schema.json  look.schema.json  surface.schema.json  scale.schema.json   merged
      scene.schema.json             merged: start.consumer, start.after, sejWorld, sej
      engineering.schema.json       + read-gcp-sku-prices's request and answer
    data/
      consumers/coding-agent.json   new, resolved whole, with its declarations (decisions 5, 12)
      features/*.feature            new: the 31 served circuits' specs and the vault's seven (decisions 11, 15)
      sej/*.json                    new: ten SEJ sources, each with its spec (decision 12)
      flow.json                     new: the authoring flow (decision 12)
      security.json                 new: the vault's data (decisions 15, 16)
      lifecycle/                    new: lifecycle.json uses.json needs.json kinds.json surface.json look.json sources.json circuits/ features/ (decision 14)
      scale.json                    the design's, with bill
      kinds.json  look.json  surface.json  art.json  commands.json   merged
    art/mark-google-cloud-nat.png   new
    js/
      bill.js  estimate-draw.js  consumer.js                          new
      declare.js  declare-draw.js  sej-view.js                        new (decisions 10, 11, 12)
      dock.js                                                         new: the dock's adapter (decision 13)
      vault.js                                                        new: Security and classified data (decisions 15, 16)
      lifecycle.js  lifecycle-fold.js  lifecycle-draw.js              new (decision 14)
      app.js  areas.js  canvas.js  gcp.js  gcp-draw.js  lens.js
      model.js  page.js  scene.js  sql.js  engineering-of.js          merged
    scenes.test.mjs                 replays all 24 scenes
    consumer.test.mjs               new (Tests, 2)
    authoring.test.mjs              new (Tests, 3)
    spec.test.mjs                   new (Tests, 4)
    lifecycle.test.mjs              new (Tests, 5)
    security.test.mjs               new (Tests, 7)
    engineering.test.mjs            + read-gcp-sku-prices and author-capability
    design-answers.mjs              + read-gcp-sku-prices's answer for the design's prices
docs/maintenance/design/api-catalogue.json.gz   regenerated (decision 1)
docs/maintenance/design/lifecycle.json.gz       new (decision 1)
```

`web-assets.mjs` serves the eleven new modules, the consumer document, the specs, the SEJ sources, the flow, `security.json`, the Lifecycle's data and the new picture; the agent's `syntax.js` and `source-syntax.js` are served already, and `sej/` by the shared plan. `deploy/frontend/prepare.mjs` carries `art.json` as it does today.

## Everything to draw

Build every item. Each is in the designs' data and modules, and their READMEs describe it.

**Google Cloud**

- **Estimate the cost** on its lens. The month on its overview and on each tier's lens opens the estimate.
- A tier's lens shows each of its bill's lines as a tile, today beside the estimate, with where each price comes from, and the tier's difference.
- Each capability it lists links to its spec.

**The estimate** (`?area=estimate`)

- **The month:** today, estimated, the difference and the peak.
- **Scaled down beside scaled up:** for each configuration, every tier's Pods and what the whole platform costs an hour, at rest and at the peak, today's beneath.
- **The bill:** a card for each tier holding its lines, a bar for today and one for the estimate on one scale, each line drawn by its product's picture.
- **Each declared load under both configurations:** its Pods, its cost an hour and the classes it meets.
- **Its choices:** the basis (today, what's staged, or a stage), the peak and its hours, a request's cost, and the commitment.
- **A line's and a tier's lens:** every term with its price and its source; the tier's settings, changed in the estimate only; the findings, with their repairs; **Stage this change**.
- **The scaling lens:** every setting that scales each tier (`bill.scaling`), with the peak, its hours, a request's cost and the commitment.
- **The capabilities it calls,** each with its status. `estimate-gcp-cost` and `read-gcp-sku-prices` turn *Served* once the active generation names them.
- **Azure SQL today beside Cloud SQL tomorrow,** on the Cloud SQL tier's lens, once the prices are read.

**The catalogue**

- The **Consumers** row, with each consumer's chip and its two lines.
- In the generation lens, the **foundations** tile: the foundations the generation publishes, each linking to its need; and a spec link for each command it adds or revises.
- In Changes, the **foundations** group, each row linking to its need. Publish counts the staged foundations beside the changes (decision 7). Each command's row carries its spec link and its findings.
- **A command's lens:** headed by its spec's description; its input tile from its spec; its spec link, or on its circuit its whole spec; its findings.
- **New command:** the spec its template writes, beside the SEJ, with its findings.

**Consumers** (`?consumer=coding-agent`)

- **The canvas:**
  - the use cases on top, each a chip with its steps, its needs-served bar and whether it can run;
  - then a lane for each way a need is made (Commands, Foundations, Stores, Authored, Its own screens), each need a chip with its status.

  Selecting a use case lights the needs it relies on. Selecting a need lights the use cases that rely on it.
- **The lens, on the consumer:**
  - its tiles: use cases ready, and each lane's served, staged and to-make counts;
  - its design;
  - the active catalogue;
  - a row of its use cases' icons.
- **The lens, on a use case:** its steps, the needs served, whether it can run, a row of icons of its needs for each lane, and **Open in the coding agent**.
- **The lens, on a need:**
  - its tiles: what it is, where it is needed, how it is made, its status, and the use cases that rely on it;
  - its fixtures, its contract with the kernels that evaluate it (their logos), the objects a store creates, and an authored capability's declaration and the digest it was stored at;
  - the fixtures and the addition or declaration below, in colour;
  - its spec link and findings, or for a store the specs that name it (decision 5);
  - its actions: **Make it**, **Author it**, **Open it** or **Open its generation**, and **Open in the coding agent**.
- **The editors:** New command filled in from the make, the foundation's editor, and the author editor with its spec.
- **A popup on every chip and icon,** from the data, ending with the spec line of the capability it names.

**The hard parts** (on a command's need: **Run it on its fixture**, then **Author the capability**)

- **The gap:** the command's circuit held at the step that calls a capability the catalogue doesn't declare.
- **The editor, a tab at a time from `flow.json`:** its spec, pasted as Gherkin in colour with its outline, resolved into the scaffolded circuit; its expressions, each pasted or typed into a field in colour with **Resolve into the circuit** beside the circuit it creates, the parts the last one created lit and scrolled into view; its fixtures, run virtually, the circuit lit along the picked one; its checks and findings; the bind.
- **The strip** at the head of the lens under every step that changes the SEJ: each change before and after at its pointer, what it put on the circuit, each changed expression worked out on the examples, and the spec and telemetry it changed or that they are unchanged.
- **The bind:** the capability arriving in the call step's slot through its port, before and after side by side, the command pinned to its digest.
- **Land it:** Stage, Publish, Activate, then the command run again to a real outcome.
- **Click any part** of any circuit to open its spec beside its SEJ in colour, linked, with its preview.
- **The kernels on every circuit:** above each provider, the runtime kernel that runs it, wired to it, with its language's mark, lit as a try or a fixture run passes it (decision 17).
- **A language or kernel** named on a fixture, drawn with its own mark from `scale.json` `languages`.

**Lifecycle** (`?view=lifecycle`)

- Everything decision 14 lists under *What it draws*, and **Run it**.
- The runtime kernel above each provider of the blueprint, full and folded, of each lane's chips and of the estate view's chips; the run's dot going into each kernel and back (decision 17).
- **Agent** in its bar and the dock as its panel `agent`, its world the Lifecycle's sources (decision 14).

**Security** (`?area=credentials`)

- **The canvas:** the credential findings; a chip for each secret; a chip for each capability under classified data.
- **The vault's lens:** the canonical tile, the findings, the vault's capabilities as spec links, **Add a secret** and **Ask the repair agent**.
- **A secret's lens:** its state, who it is granted to (icons that open each), its uses and their table, its findings, **Rotate**, **Grant**, **Revoke**; when revoked, the drafted rebindings before and after with their proofs, and **Approve them as one pattern**.
- **A capability that uses one:** its spec link, its step revealed with its spec, its fixture run through its kernel, the exchange (the request with the reference, then the header the host puts in place, masked), **Run it**.
- **The editors:** add (reference and masked field), rotate (masked field, its ETag), grant (providers and capabilities), revoke (what relies on it).
- **The agent's turns** in the lens, each marked as the agent's or a person's, the agent stopping at each person's turn, the vault's refusal drawn, and **What the model can see** in colour.
- **Classified data** (`sel=cls:`): each input's class as a tile, the needs, the spec, the contract with its classes, the model step revealed, the findings, what the model receives (withheld until mended), the fixtures through their kernel, the telemetry's names; **Classify its fields** and **Ask the repair agent**.

**Everywhere**

- **Agent** on the top bar, and the repair agent's dock as the panel `agent`, opening on what the page has open; **Repair across the estate** on the consumer's and the catalogue's overview lenses (decision 13).
- Every fixture run names the kernel that resolved it, and every call its resolution.
- Every panel resizable, collapsible and kept in the browser (decision 13).
- Dark and Light, with every control obeying the theme it stands in.
- Every interactive part reachable by keyboard, with its focus visible.

## Coverage: every scene and screen, traced and proved

The owner, 2026-12-12: “There needs to be a clear mapping in the documentation that captures all design scenes and screens, and how they need to be integrated in sfx-platform with complete traceability and validation in a data-driven approach (JSON schema and contracts) so that when the sfx-platform agent is done with a specific integration plan, it can validate that all scenes and screens are covered (leveraging screenshots, logs, contracts, css, etc.).”

This plan's coverage map names every scene of API catalogue maintenance and every scene of the capability foundation's Lifecycle view, with every chapter, beat and hook, the screens they end on, the captures each screen needs, the panels each surface declares, and the contracts and stylesheets taken from both designs, each by id and digest. It is generated from the designs' data, so its counts are theirs. sfx-website's [`docs/integration/`](integration/README.md) holds its contracts, the tool that makes it and the verifier. The folder, the contracts, the gate and the capture tool are the shared engine plan's (its coverage section).

1. **Adopt the map** with the designs, as `docs/coverage/api-catalogue-maintenance.json`.
2. **Write the evidence as each step lands,** with `SFX_COVERAGE=api-catalogue-maintenance`:
   - `scenes.test.mjs` and `lifecycle.test.mjs` (Tests 1 and 5) write each beat they replay: held, every hook found on the screen the state before it draws, the view data's digest;
   - the registry's contract test writes each adopted contract held;
   - the capture tool shoots every capture, and each declared panel on the first capture that draws it;
   - the stylesheet check writes `catalogue.css` and `lifecycle.css` carried in `api-catalogue.css`, value for value.
3. **Run the gate** before you hand the plan back: `node tools/coverage/coverage.mjs api-catalogue-maintenance`. It exits 0 only when every item of the map is evidenced. Paste its last lines into the record (step 1, item 5).

<!-- coverage:begin: written by docs/integration/scripts/coverage.mjs from docs/integration/plans/api-catalogue-maintenance.json and the designs' data. Do not edit it by hand: run the tool. -->

**The map:** [`docs/integration/coverage/api-catalogue-maintenance.json`](integration/coverage/api-catalogue-maintenance.json), held to [its contract](integration/contracts/coverage.draft.schema.json). Map digest `sha256:06e91dc77215dc69f32da53431896d669c68112c969ae99361de013466187fb8`. Every count here is the map's, read from the designs' data; where other prose in this plan gives a different number, the map is right.

| Design | Plays on | Replayed by | Scenes | Screens | Beats | With SEJ edits | The agent's | Hooks |
|---|---|---|---|---|---|---|---|---|
| `api-catalogue-maintenance` | The API catalogue (`/circuit/api-catalogue`) | `live-circuit/circuit/api-catalogue/scenes.test.mjs` | 24 | 122 | 469 | 102 | 1 | 256 |
| `frontend-kernel` | The API catalogue (`/circuit/api-catalogue`) | `live-circuit/circuit/api-catalogue/read-by-rule.test.mjs` | 4 | 18 | 57 | 0 | 0 | 109 |
| `capability-foundation` | The Lifecycle view, mounted in the API catalogue (`/circuit/api-catalogue?view=lifecycle`) | `live-circuit/circuit/api-catalogue/lifecycle.test.mjs` | 19 | 39 | 330 | 0 | 1 | 116 |
| **All** | | | 47 | 179 | 856 | 102 | 2 | 478 |

**Every scene, and the screens it ends its chapters on, in order.** A scene's screen is reached by replaying the scene through that chapter's last beat.

| Scene | Screens (chapters) | Beats | With SEJ edits | The agent's |
|---|---|---|---|---|
| `api-catalogue-maintenance/agent-authoring`: Make what the coding agent authors with: the estate's one store, author-capability, search, and a writer (starts where `agent-conversations` ends) | `store` · `authoring` · `publish` · `writer` · `ready` | 14 | 3 | 0 |
| `api-catalogue-maintenance/agent-code`: Make what turning code into a circuit needs: decimal arithmetic, reading the code, running it on its examples (starts where `agent-authoring` ends) | `decimals` · `code` · `publish` · `ready` | 10 | 2 | 0 |
| `api-catalogue-maintenance/agent-conversations`: Make what the coding agent's conversations need: their store, nine commands, OV3's turn, read and verify | `needs` · `store` · `commands` · `turn` · `reads` · `publish` · `ready` | 27 | 11 | 0 |
| `api-catalogue-maintenance/agent-repository`: Make what whole repositories need: five circuit additions, SEJ for text and time, profiles, runtime, projects (starts where `agent-code` ends) | `circuit` · `language` · `commands` · `projects` · `publish` · `ready` | 20 | 3 | 0 |
| `api-catalogue-maintenance/catalogue`: Keep the API's catalogue: a fixture, a new command, publish, activate, roll back | `catalogue` · `history` · `command` · `new` · `publish` | 19 | 1 | 0 |
| `api-catalogue-maintenance/declare-application`: Author the check that holds a service against its circuits, so the command can verify a whole application (starts where `declare-groups` ends) | `gap` · `contract` · `expressions` · `try` · `check` · `land` · `served` | 24 | 9 | 0 |
| `api-catalogue-maintenance/declare-compose`: Author the capability behind author-capability, so the command can compose a declaration whole (starts where `agent-repository` ends) | `gap` · `contract` · `expressions` · `try` · `check` · `land` · `served` | 26 | 10 | 0 |
| `api-catalogue-maintenance/declare-groups`: Author the grouping behind reading a repository, so shared code is declared once (starts where `declare-kernel-evidence` ends) | `gap` · `contract` · `expressions` · `try` · `check` · `land` · `served` | 22 | 7 | 0 |
| `api-catalogue-maintenance/declare-kernel-evidence`: Author the comparison behind verify, so the kernels’ evidence stands side by side (starts where `declare-sandbox` ends) | `gap` · `contract` · `expressions` · `try` · `check` · `land` · `served` | 20 | 5 | 0 |
| `api-catalogue-maintenance/declare-parity`: Author the proof of parity, so the command hands over a change that is proven first (starts where `declare-application` ends) | `gap` · `proof` · `land` · `served` | 24 | 9 | 0 |
| `api-catalogue-maintenance/declare-sandbox`: Author the sandbox behind run code on examples, so the command can safely evaluate supplied code (starts where `declare-compose` ends) | `gap` · `contract` · `expressions` · `try` · `check` · `land` · `served` | 33 | 16 | 0 |
| `api-catalogue-maintenance/declare-selection`: Author the agent's selection and its fulfillment, so its turn answers the lease question and stops (starts where `declare-parity` ends) | `gap` · `fulfil` · `select` · `land` · `served` | 43 | 19 | 0 |
| `api-catalogue-maintenance/engineering`: Infrastructure planned and applied, a credential stored, the identity database, the declarations, a release | `infrastructure` · `credentials` · `identity` · `declarations` · `releases` | 23 | 0 | 0 |
| `api-catalogue-maintenance/estimate`: Google Cloud today, beside the configuration you make, priced line by line | `today` · `stages` · `databases` · `stage-it` | 21 | 0 | 0 |
| `api-catalogue-maintenance/pii`: Declare which fields are personal, and keep them from the model (starts where `vault` ends) | `classify` · `redact` | 7 | 2 | 1 |
| `api-catalogue-maintenance/real-prices`: Google’s real prices, read through the catalogue, and SQL Server on Azure today beside Cloud SQL tomorrow | `assumed` · `reader` · `estimator` · `publish` · `real` · `databases` | 20 | 2 | 0 |
| `api-catalogue-maintenance/retire`: Retire a command, and a route the image keeps refused before it is published | `retire` · `refused` | 9 | 1 | 0 |
| `api-catalogue-maintenance/scale`: The platform measured, made stateless, made elastic, and measured again | `today` · `measure` · `stage-4` · `stage-5` · `again` | 31 | 0 | 0 |
| `api-catalogue-maintenance/scaled-down`: The platform scaled down between peaks, how far it can go, and what each step saves | `floor` · `too-far` · `smaller` | 8 | 0 | 0 |
| `api-catalogue-maintenance/scaled-up`: The platform scaled up, beside it scaled down, and what each costs an hour | `today` · `elastic` · `loads` | 8 | 0 | 0 |
| `api-catalogue-maintenance/sql`: Change a stored procedure, roll it back, create one with a grant, and record one changed outside the record | `open` · `change` · `rollback` · `new` · `drift` | 16 | 0 | 0 |
| `api-catalogue-maintenance/ssms`: Run a query and cancel it, select rows and copy and save them, lay the windows out, and script an object | `run` · `rows` · `layout` · `script` | 17 | 0 | 0 |
| `api-catalogue-maintenance/vault-agent`: The repair agent mends a capability that needs a credential, and never touches a secret’s value (starts where `declare-selection` ends) | `ask` · `bind` · `person` · `refused` | 9 | 1 | 0 |
| `api-catalogue-maintenance/vault`: Keep the platform’s secrets in the vault: add one, grant it, rotate it, revoke one and read who used it (starts where `declare-selection` ends) | `open` · `add` · `grant` · `use` · `rotate` · `revoke` · `replace` · `repair` | 18 | 1 | 0 |
| `frontend-kernel/trace`: Follow a line of the playback clock, from the code to the rule to the step | `open` · `circuit` · `parser` · `bytes` · `line` · `record` | 17 | 0 | 0 |
| `frontend-kernel/inspection`: Walk the recorded inspection, then declare the parser | `absent` · `records` · `declare` | 14 | 0 | 0 |
| `frontend-kernel/request`: One request through the reader, from the attachment to the answer | `open` · `steps` · `asks` · `failures` | 12 | 0 | 0 |
| `frontend-kernel/activate`: Prove it and activate it, one stage at a time, then compare all 25 cases | `open` · `child` · `stage` · `activate` · `cases` | 14 | 0 | 0 |
| `capability-foundation/absent`: Retry only after proving absence | `held` · `settled` | 11 | 0 | 0 |
| `capability-foundation/application`: Verify an application across its circuits | `held` · `verified` | 21 | 0 | 0 |
| `capability-foundation/compose`: Author a capability from scratch in the kernels’ expression language | `written` · `mended` | 24 | 0 | 0 |
| `capability-foundation/conflict`: Rebase a retirement that was published on a generation that is no longer active | `held` · `rebase` | 17 | 0 | 0 |
| `capability-foundation/delivery`: Prove the analyst can open the report that was delivered | `held` · `granted` | 11 | 0 | 0 |
| `capability-foundation/grant`: Narrow the nightly reorder to one warehouse and one night | `held` · `scoped` | 10 | 0 | 0 |
| `capability-foundation/groups`: Read a whole repository into circuit groups | `held` · `derived` | 17 | 0 | 0 |
| `capability-foundation/languages`: Verify one capability in four languages | `held` · `compared` | 17 | 0 | 0 |
| `capability-foundation/lease`: Finish a question that every fixture said was ready | `held` · `resume` | 16 | 0 | 0 |
| `capability-foundation/lost`: Recover a write whose reply was lost | `held` · `settled` | 11 | 0 | 0 |
| `capability-foundation/parity`: Show parity before the change is handed over | `held` · `proposed` | 17 | 0 | 0 |
| `capability-foundation/pickup`: Build a pickup check that allows an exact fit | `fails` · `mended` | 21 | 0 | 0 |
| `capability-foundation/repository`: Turn a repository into circuits, and repair the shared pricing | `differs` · `repinned` | 23 | 0 | 0 |
| `capability-foundation/restore`: Restore service by rolling back, then publish the generation again on the governed lane | `held` · `restore` | 19 | 0 | 0 |
| `capability-foundation/sandbox`: Run supplied code only in a declared sandbox | `held` · `declared` | 17 | 0 | 0 |
| `capability-foundation/second-caller`: Use the pickup check from checkout without declaring it again | `held` · `granted` | 9 | 0 | 0 |
| `capability-foundation/selection`: Select toward the objective, and stop when it’s met | `held` · `revised` | 23 | 0 | 0 |
| `capability-foundation/source`: Derive capabilities from the live circuit’s own code | `differs` · `mended` | 22 | 0 | 0 |
| `capability-foundation/verifier`: Revise the scenario verifier, then move every capability that verifies with it | `held` · `repin` · `repair` | 24 | 0 | 1 |

**The surfaces, and the panels each declares.** Every panel is drawn with its handle and sized by its variable alone.

| Surface | Address | Drawn by | Look | Panels (variable) | Screens |
|---|---|---|---|---|---|
| The API catalogue | `/circuit/api-catalogue` | `live-circuit/circuit/api-catalogue/js/page.js` | `live-circuit/circuit/api-catalogue.css` | `agent` (`--dock-w`) · `lens-catalogue` (`--ac-lens-catalogue`) · `lens-circuit` (`--ac-lens-circuit`) · `lens-consumer` (`--ac-lens-consumer`) · `lens-engineering` (`--ac-lens-engineering`) · `lens-gcp` (`--ac-lens-gcp`) · `lens-estimate` (`--ac-lens-estimate`) · `editor-columns` (`--ac-editor-left`) · `spec-outline` (`--ac-spec-outline`) · `spec` (`--ac-spec-h`) · `circuit-pair` (`--ac-pair-left`) · `fixture-circuit` (`--ac-circuit-h`) · `source` (`--ac-source-h`) · `diff` (`--ac-diff-h`) | 140 |
| The Lifecycle view, mounted in the API catalogue | `/circuit/api-catalogue?view=lifecycle` | `live-circuit/circuit/api-catalogue/js/lifecycle-draw.js` | `live-circuit/circuit/api-catalogue.css` | `canvas` (`--lc-canvas`) · `lens` (`--lc-lens`) · `strip` (`--lc-strip`) · `dialog` (`--lc-dialog`) · `editor` (`--lc-editor`) · `source` (`--lc-source`) · `outline` (`--lc-outline`) · `agent` (`--lc-dock`) | 39 |

**The captures.** every screen: the web app and the desktop app, Dark and Light, 1600 × 1000. each scene's last screen of `capability-foundation`: the web app, Dark and Light, 390 × 844. 754 captures in all.

**The runtime kernels in every circuit** ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). On *The API catalogue* and *The Lifecycle view, mounted in the API catalogue*, every provider a circuit draws stands under the runtime kernel that runs it, wired to it once. The kernels are Node (Node 20.19.0), .NET (.NET 10.0.6), Java (Java 21.0.12), Python (Python 3.12.10), from `circuit-maintenance/data/kernels.json` at `sha256:df6db8e4a400989bc9e96c5a9d0f1deab929acabbd92fa7d47ca6ee31173a7d7`. 4 providers have a profile that names their kernel (`triage-ticket` on Node, `invoice-late-fee` on .NET, `stock-reorder` on Java, `earnings-quality` on Python), and a provider whose port declares its entries' language is profiled by it. Every other provider stands under the run's own kernel through the generic capability invocation: Node when the run names none. Every capture of a screen on these surfaces (754 of them) records each provider it draws, the kernel it stands under, how, and its wires to a kernel. The verifier holds each provider to this rule, and each surface to at least one capture that draws one.

**Taken from the designs.** Contracts: `api-catalogue-maintenance`: `consumer`, `flow`, `security`, `spec-audit`, `kinds`, `look`, `surface`, `scale`, `scene`, `engineering`; `frontend-kernel`: `catalogue`, `surface`, `look`, `scene`; `capability-foundation`: `lifecycle`, `uses`, `needs`, `kinds`, `surface`, `look`, `run`, `scene`, `view`. Stylesheets: `api-catalogue-maintenance`: `styles/catalogue.css`; `frontend-kernel`: `styles/frontend.css`; `capability-foundation`: `styles/lifecycle.css`. Each is in the map with the digest it was taken at.

<!-- coverage:end -->

## Tests

All of these are driven by the contracts, the designs' bundles and the retained evidence. None types an expected word, amount, count or id.

1. **`scenes.test.mjs`** replays all 24 of the design's scenes against the page's own step. A scene with `start.after` starts where that scene ends (`startOf`). Each holds the design's own ends, as the design's `check.mjs` holds them:
   - **estimate, scaled-up, scaled-down and real-prices:**
     - every amount a step says is on the screen the step leaves;
     - the estimate starts as today and stages its own values;
     - today scales neither way, and stage 5 scales up past its floor;
     - each step down costs less an hour, the workers reach zero, and too far down raises a finding that its repair clears;
     - the estimate assumes its prices until both price commands are activated with their fixtures, then reads every Google price.
   - **The four agent scenes:**
     - what each makes is served: its commands active with their fixtures, its foundations in the active generation, its stores installed, its authored capability stored;
     - nothing is left staged;
     - more use cases can run than at the scene's start;
     - after the last scene, every use case can run.
   - **vault and vault-agent:** each ends with no credential finding standing, and `derive-circuit-group`'s `read` step sending the reference bound there, its caller's input gone.
   - **pii:** it ends with no `classified-to-model` standing.
   - **Every scene:** every panel `look.json` declares is drawn on a screen the scenes pass through, and `api-catalogue.css` sizes each by its variable alone. Every screen but SQL's full screen has **Agent**. Where the dock is open, each repair it draws is `repairOf`'s and each proof `proveRepair`'s, and a pattern approved leaves its rule standing on nothing. Every fixture run a screen draws names its kernel, and every call its resolution. Every circuit a screen draws stands above each provider the kernel `kernelOfProvider` names, wired to it and drawn with its mark (decision 17).
2. **`consumer.test.mjs`**, new, holds each consumer document:
   - every need has exactly one make;
   - every step a need is seen at is one of its use cases' steps;
   - every `every` need and shared need resolves;
   - every lane has a make;
   - every command make's target is one of the estate's capability IDs (the 862 the engineering test reads) or a command the catalogue names;
   - every fixture's outcome is one of its template's variants;
   - every foundation names a contract the document declares;
   - every store's script creates the objects it names, read with `sql-text.js`;
   - every authored make's `after` names makes;
   - every command in `agent/data/commands.json` is a command make of the coding agent's document, so the coding agent's own table and the catalogue's view of it can't disagree.

   It also holds the statuses (decision 5) against retained evidence: the active catalogue read the publication test keeps, and an inventory and circuits list answered and unanswered.
3. **`authoring.test.mjs`**, new, holds decision 12 from the contracts and the scenes' data:
   - every SEJ source holds the shared `sej-source` contract, and every scene's edits the shared `sej-edit` contract;
   - every declaration and every template carries its feature spec, each scenario names the fixtures that prove it, every source a scene creates carries one, and a capability a scene authors begins from it (its first edit is its spec);
   - every circuit the page draws from a source is `circuitDocOfSej` of that source;
   - every beat whose action writes SEJ (`flow.json` `builds`) carries edits, which apply to the scene's SEJ at that beat, change something, and are drawn under the beat's work by the strip, with the spec and telemetry it changed or said unchanged;
   - what a beat pastes or types is exactly its edits' spec or expressions;
   - at every beat the circuit drawn is the one resolved so far;
   - every bind beat draws what `bindAsProvider` gives;
   - each declare scene ends at each capability's source, bound into its command's call step, and the command ends at its outcome;
   - every fixture of every SEJ source, and of every command and declaration a consumer makes, ends as its `expect` says when `fixtureRunOf` runs it with `sej/data/kernels.json`, the run naming its kernel and every call that is not skipped its resolution, and each run is drawn by `fixtureHtmlOf`;
   - every input a source says `required: false` is left out of what its provider's request contract and its tool's `inputSchema` require.
4. **`spec.test.mjs`**, new, computes the spec audit (decision 11) over every beat of the 24 scenes with the page's own step, holds it to `spec-audit.schema.json`, and finds no shortfall.
5. **`lifecycle.test.mjs`**, new, holds decision 14:
   - every Lifecycle document holds its contract;
   - every reference (sibling place, circuit, need, run) resolves;
   - no two readiness states share a receipt kind;
   - every scene, replayed beat by beat with the page's own step from the design's runs, ends complete;
   - the view at every beat holds the view contract;
   - every spec this view keeps round-trips through `gherkinOf` and `featureOfGherkin`, every fixture a work runs ends where it is declared, and every revealed part has its piece of the spec;
   - every panel it declares, but `player`, is drawn and sized by its variable, the dock's `agent` included;
   - every screen has **Agent**; where the dock is open, each repair it draws is `repairOf`'s and each proof `proveRepair`'s; the verifier scene's words the person settles are kept as a learned example, and its pattern approved leaves `field-unsaid` standing on nothing;
   - every fixture a work runs is resolved through a kernel, each call with its resolution.
6. **`engineering.test.mjs`** adds:
   - `read-gcp-sku-prices`'s route, request and answer held to their contracts, and its parameters drawn from `bill.prices`;
   - the adapter forwarding it;
   - the estimate drawn as `read-gcp-platform`'s absence while it is not published;
   - every price kept as declared while the price read is not published;
   - `author-capability`'s request held to its contract, and its four answers folded in;
   - a publication with staged foundations, held to decision 7 on an active manifest with and without `foundations`.

   `design-answers.mjs` answers `read-gcp-sku-prices` from the design's prices, so the real-prices scene's replay reads them through the platform's own projection.
7. **`security.test.mjs`**, new, holds decisions 15 and 16 from `security.json`, the scenes and the page's own step:
   - every secret value a scene types is, once sealed, nowhere in the state, the change set's session storage, the SEJ world, a strip, the drawn screen or what a model can see (`modelSeesOf`);
   - every credential the SEJ sources, the consumer document and the scenes' worlds and edits name is a reference that holds `reference.pattern`, and no data file keeps a value a scene types;
   - a value is entered, rotated or revoked only on a person's turn (`agent.turns`), and the agent's *read-value* turn is answered by the refusal, never a value;
   - each credential finding (`not-held`, `revoked`, `out-of-scope`, `from-input`) is raised by the case that makes it, and each rebinding holds under its proof;
   - no scene ends with a classified input reaching a model step unredacted;
   - `read-credential-non-disclosure`'s, `store-credential`'s and the other vault capabilities' requests and answers hold their contracts, and an unserved one draws *Not available yet* or *Not read yet*.

## Order of work

1. **The shared engine,** by [its plan](sej-engine-integration.md), whole. Nothing here starts before its first thing the owner sees.
2. **The governing documents** (step 1).
3. **The data and contracts** (decisions 2, 11 and 14's data). The registry's contract test and the existing tests pass.
4. **The specs, the dock and the panels** (decisions 11 and 13), with `spec.test.mjs` on the scenes the platform already replays.

   **This is the first thing the owner sees from this plan.** Open `/circuit/api-catalogue` in both clients against staging. Tell the owner as soon as it can be seen, with that address, and carry on. Your walk, reads only:
   - open a command: its lens heads with its spec's description, and its spec link opens its circuit with the whole spec in colour;
   - click a step of its circuit: its piece of the spec opens beside its SEJ;
   - drag the lens's edge: it resizes and keeps its size over a reload;
   - press **Agent** on the top bar: the dock opens on the command with its findings, each repair and its proof, and its edge drags;
   - on the catalogue's overview, open **Repair across the estate**: each rule's counts and a card per pattern.
5. **Consumers** (decisions 5, 6 and 8), with `consumer.test.mjs` and the agent scenes' replays. Your walk, reads only:
   - open `?consumer=coding-agent`, select a use case and a need;
   - open a need's lens, its fixtures in colour, its spec link and findings;
   - press **Make it** on a command, and see New command filled in with its spec, then cancel;
   - press **Make it** on a store, and see its script in a new query tab, without F5.
6. **The hard parts** (decisions 10 and 12): New command from its source, then the authoring editor, with `authoring.test.mjs` and the seven declare scenes' replays. Your walk, in the web app on staging and in the desktop app:
   - press **Author the capability** on a need, paste the spec from the declare-compose scene and resolve it: the circuit is scaffolded, and the strip shows the SEJ, spec and telemetry;
   - paste its first expression and resolve it: the circuit grows by what it created;
   - open the fixtures tab: each fixture runs, every provider mocked, each run naming its kernel and each call its resolution; then cancel.
7. **Foundations in a generation** (decision 7), with its tests.
8. **The estimate** (decisions 3 and 4), with its tests and its four scenes' replays. Your walk, in the web app on staging and in the desktop app:
   - Google Cloud's **Estimate the cost**;
   - the estimate drawn as `read-gcp-platform`'s absence, saying why;
   - the address `?area=estimate` and back by its crumb.
9. **The Lifecycle** (decision 14), with `lifecycle.test.mjs` and its 19 scenes' replays. Your walk, reads only: open `?view=lifecycle`, click a stage (its expression beside its spec), open a lane's chip (its circuit and lens), select a use case (its lanes light), press **Agent** in its bar (the dock opens on the chip), and see **Run it** as *Not available yet* while `capability-lifecycle` is not served.
10. **Security** (decisions 15 and 16), with `security.test.mjs` and the vault, vault-agent and pii replays. Tell the owner as soon as the tab can be seen. Your walk, in the web app on staging and in the desktop app, admitting nothing:
    - open the Security tab: each reference the platform lists, with its version from `read-credential-non-disclosure`, and the findings;
    - open **Add a secret**, type into the masked field, see nothing echo it, then cancel: the field is empty and nothing holds what was typed;
    - open a capability that uses a secret: the exchange shows the reference and the masked header;
    - open a capability under classified data, classify one field in the tab only, see `classified-to-model` raised, press **Ask the repair agent** and see the redact repair with its proof; then leave without approving.
11. **The record** (step 1, item 5), with its verification table, as the earlier sections have one.
12. **The owner's local proof,** then one push, on the owner's word. Everything in this plan and the shared plan is delivered together in that push.

## Live verification

None of this runs on inference. What has to be seen live is the page against the real catalogue, and every admission it makes. It is the owner's, after step 11, in the desktop app or the local web gateway. You admit nothing.

1. **The specs.** Open any served command on staging: its spec shows, a clicked part shows its spec beside its SEJ, and its findings are the ones its spec and SEJ give.
2. **The coding agent's view.** Each command's status is what the active generation serves. The commands the coding agent already calls are *Served*, and the use cases they complete can run.
3. **Make a store.** Make one of the coding agent's stores: **Make it**, then F5. Object Explorer shows its objects, and the need turns *Served*.
4. **Make a command.** Make one of its open commands from **Make it**, then Publish and Activate it. The need turns *Served*, every use case it completes can run, and its spec is kept with it.
5. **Author it.** Once `author-capability` and `store-declaration` are served, **Author it** admits `author-capability`. Its answer shows, and the estate's catalogue lists the capability.
6. **Author a hard part.** Once `author-capability` and `store-declaration` are served, author `compose-declaration` from its need as the declare-compose scene does, spec first, its fixtures run in the page, bind it, then Publish and Activate. The estate's catalogue lists it, and author-capability's fixtures end at their outcomes.
7. **The prices.** Develop `read-gcp-sku-prices` and `estimate-gcp-cost` from New command, as the real-prices scene does, then Publish and Activate. Once `read-gcp-platform` answers, the estimate reads Google's prices, and each line says the SKU it was read as.
8. **The Lifecycle.** Each provider's standing is what the reads give. Once `capability-lifecycle` is served, **Run it** on the lease use case admits it, and the readiness states light only from the receipts the run returns. **Agent** opens the dock on the chip open, and its repairs and proofs are the ones the chip's spec and SEJ give.
9. **The vault.** Add and seal a throwaway secret under a new reference: `store-credential` answers its receipt, the lens shows its reference, version and dates, and no screen, address, storage or log holds the value. Once `rotate-credential`, `grant-credential`, `revoke-credential` and `read-credential-uses` are served, rotate, grant and revoke it the same way, and read its uses.
10. **The dock and repairs.** Approve one repair the dock proves on a capability the estate keeps: it is authored through `author-capability`, and the finding is gone when the capability is read again.

## Done

Every item below holds:

- The shared plan is done.
- Everything in [Everything to draw](#everything-to-draw) is drawn, in both clients and both themes.
- The coverage gate (`node tools/coverage/coverage.mjs api-catalogue-maintenance`) finds every item of this plan's map evidenced: every beat of both designs' scenes held with its hooks found, every capture shot with its console clean and nothing admitted, every panel, contract and stylesheet.
- Everything that stays, stays. Every test that passed before passes, and every new test passes.
- All 24 scenes and the Lifecycle's 19 replay to the designs' ends, and the spec audit finds no shortfall.
- The page keeps no copy of the shared engine: every circuit, strip, reveal, fixture run, finding and repair it draws comes from `live-circuit/circuit/sej/`, its dock is the shared module with the page's adapter, and every fixture run is resolved through a kernel.
- **Agent** and the dock stand on every view of the page and the Lifecycle.
- No secret's value is held anywhere but the masked field until it is sealed, and no classified input reaches a model unredacted.
- No panel on the page is frozen.
- Every circuit on the page and the Lifecycle stands the runtime kernel that runs each provider above it, wired to it (decision 17).
- The governing documents say what this plan says.
- The owner has used it locally and given the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| Opening the Consumers view | No new read: the active catalogue, the inventories and the circuits list are read already | Nothing |
| The consumer document | About 82 KB, with its use cases, needs and declarations resolved | The consumer's own needs |
| The consumer canvas | One chip a use case and one a need: 51 for the coding agent | The consumer's own needs |
| The estimate | One read of `read-gcp-platform`, shared with Google Cloud; one of `read-gcp-sku-prices` once `estimate-gcp-cost` is served; no run per choice | Nothing: the bill is 16 lines and 20 prices in `scale.json`, about 74 KB with the rest of the strategy |
| Making a command or foundation | Nothing until Publish; Publish and Activate as today, one run each | The change set |
| Making a store | One run of `execute-estate-sql` per F5, as today | What the script holds |
| Authoring | One run of `author-capability`, then one read of the circuits list | Nothing |
| Code in colour | Drawn in the page by the agent's lexer; no read | The value drawn |
| The specs | About 100 KB for the 50 the design keeps, as Gherkin; read once with the page; a spec link or popup line computed from what is held | The commands and capabilities the catalogue serves |
| The SEJ sources and the flow | About 194 KB for the ten sources, 2.5 KB for the flow | The capabilities authored behind commands |
| Resolving a spec or an expression | `featureOfGherkin`, `circuitDocOfSej` and the strip in the page, on each Resolve; no read, no run | The capability's expressions |
| Running its fixtures | `fixtureRunOf` in the page, every provider mocked, each resolved through a kernel from `kernels.json`, already loaded with the engine; no read, no run | Its fixtures and their calls |
| Revealing a part's spec and SEJ | Read from the circuit and the spec already held; no read | Nothing |
| Findings | `featureFindingsOf` in the page over what is held; no read | The capability's size |
| Panels | One `resizable` pass after each redraw; sizes kept in the browser | The panels declared: 14, and 8 on the Lifecycle |
| The dock | Its world built in the page from the sources the page already holds; a repair plan computed over it when "Repair across the estate" opens; no read and no run until the person approves, then one `author-capability` run per capability repaired | The capabilities the page holds |
| Security | `security.json`, about 7 KB; one read of the references (`list-credential-references` once served), one `read-credential-non-disclosure` per secret opened, one `read-credential-uses` per secret once served; one run per Seal, Rotate, Grant, Revoke or Run it, on the person's word | The secrets the vault holds, never their values |
| Classified data | Classes are members of the schemas the sources already carry; the finding and the redact repair computed in the page; one `author-capability` run when the person authors them | The capability's inputs |
| The Lifecycle | No new read for the canvas: its standings come from the circuits list and the active catalogue. About 100 KB of data (lifecycle, use cases, needs) and 157 KB of circuits. One `read-declaration` per chip opened, once served; one run output read per run shown; one `capability-lifecycle` run per **Run it** | The lanes' providers, never the 862 capabilities |
