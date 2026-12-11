# API catalogue maintenance in sfx-platform: the integration plan

**As of:** 2026-12-10. **For:** sfx-platform's coding agent. **The design:** [`designs/api-catalogue-maintenance/`](../designs/api-catalogue-maintenance/README.md) in sfx-website, at the commit that adds this plan (`git log -1 --format=%H -- docs/api-catalogue-maintenance-integration.md`). **Read against:** sfx-platform at `f310649` (2026-12-09, “Record code read into circuits from its own syntax, on staging and in both apps”), with a clean working tree.

Read this plan whole before you change anything. It makes every choice the work needs and gives each one its reason. Nothing in it is open, and nothing in it is for you to decide or to ask the owner about. Where a document in sfx-platform says otherwise, step 1 corrects that document as written here. Where this plan says nothing, the design is the answer: do what it does.

**sfx-website is not the change surface.** Every change this plan names is made in sfx-platform. Change nothing in sfx-website. Nothing in sfx-platform reads, imports, links or pins sfx-website, during the work or after it:

- no importer;
- no sync;
- no tool pointed at sfx-website;
- no path or URL to it in any file the clients serve.

Read this plan and the design once, as the specification, and write what they say into sfx-platform's own source. Take the design's JSON, stylesheet and pictures as they stand, and its scripts' logic as it stands, merged with the platform's as decision 1 says. From then on those files are sfx-platform's, changed in place. The adoption commit's message names the sfx-website commit they were written from, as each earlier adoption's did.

## What the owner asked for

The owner, 2026-12-10: “What we need is to create an integration document for the sfx-platform as a guide for what to integrate from its current state to cover everything we have here for the API catalogue maintenance (consumer, platform, engineering, etc.).”

What the design added since sfx-platform last adopted it was asked for in these words:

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

The design has since gained five things, at `d381567f`, `6fb8ea7b`, `839382b3`, `b7a9d7ba` and the commit that adds this plan. This plan adds them:

1. **The estimate**, one level under Google Cloud. It shows what the platform costs today beside what a configuration you build would cost, line by line. Beside it are the platform **scaled down** (at rest) and **scaled up** (at the peak).
2. **Google's own prices.** Two commands, `read-gcp-sku-prices` and `estimate-gcp-cost`, are developed from New command. Once they are served, the estimate reads every Google price from the Cloud Billing Catalog, and puts Azure SQL today beside Cloud SQL tomorrow.
3. **Consumers.** A view of each product that runs on the catalogue. For the coding agent, that is its 13 use cases on top and its 38 needs underneath. A need is made one of five ways:
   - a command;
   - a foundation, which is an addition to a contract the catalogue publishes;
   - a store, made in SQL;
   - a capability authored by author-capability;
   - the coding agent's own screens.
4. **Code and JSON in colour**, wherever the catalogue shows a fixture, an addition or a declaration.
5. **The hard parts, authored from SEJ.** The capabilities behind six catalogue commands, and OV3's selection and fulfillment, are each authored in the page, expression first. The SEJ is typed or pasted, and resolved into the circuit the engine draws. Each capability is checked on its fixtures and bound as the provider of its command's call step, through its port into that step's slot. Every circuit the page shows is drawn from its SEJ, every step that changes one shows what it did to the SEJ, and clicking any part of a circuit reveals its own expression (decision 10).

The design's scenes go from 6 to 21: estimate, scaled-up, scaled-down, real-prices, agent-conversations, agent-authoring, agent-code, agent-repository, declare-compose, declare-sandbox, declare-kernel-evidence, declare-groups, declare-application, declare-parity and declare-selection. The last eleven chain: each one starts where the one before ends.

## What stays exactly as it is

Everything the API catalogue does today stays, and behaves as it does now, in both clients:

- the catalogue's canvas, lens, editors and change set;
- Publish, Activate, Roll back and Read again;
- New command, *Declare the steps* and *Revise its steps*;
- the Engineering row and its areas;
- the SQL view, every key and window of it;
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

Every check that passes today still passes after the work. `scenes.test.mjs`, `engineering.test.mjs` and the new `consumer.test.mjs` gain what [Tests](#tests) says.

## What you must not do

1. **Do not rebuild what is there.** Take the design's changes into the modules the platform already has (decision 1). Do not redraw, rename or re-lay out anything that already holds to the design.
2. **Leave nothing out because the platform has something like it.** These are no substitute for any part of this plan:
   - the coding agent's own page;
   - the Google Cloud tab's month tiles;
   - the generation lens.

   Build everything in [Everything to draw](#everything-to-draw).
3. **Write no consumer-specific or tier-specific code.** No module holds any of these as a literal:
   - a consumer's, use case's, need's or make's id;
   - a contract's name;
   - a tier, setting, price, bill line or SKU;
   - a capability's SEJ, a declare scene's step, or the flow's tabs and panels.

   The coding agent is entirely the data of its consumer document. The bill is entirely `scale.json` `bill`.
4. **Put no words in code.** Every word is in `data/surface.json`, a document, or a read.
5. **Invent no API operation.** The page reads published reads and admits runs through `POST /sfx/v1/runs`, as it does today. Opening, switching, choosing and reloading admit no run. Changing an estimate's choices admits nothing (decision 3).
6. **Ship nothing synthetic.** The design's catalogue, estate, scenes and simulated runs stay in the tests. Neither client serves them.
7. **Admit only on the person's word.** This plan adds two admissions:
   - **Author it** admits `author-capability`;
   - **F5** on a store's script admits `execute-estate-sql`, as F5 does today.

   Nothing else is added.
8. **Change nothing of the design's look:** its sizes (`look.json`), its glyphs and pictures, its tones, and its words.
9. **Write no test that restates a schema rule, or types an expected word, amount, count or id.** The contracts, the design's bundle and the retained evidence drive the tests.
10. **Change nothing in sfx-website.**

## Decisions

Each decision is made. Its reason follows it.

### 1. The revision, and how it is taken

Adopt the design at the sfx-website commit that adds this plan, the way `e534a699` was adopted:

- **The bundle.** `docs/maintenance/design/api-catalogue.json.gz` is regenerated by the design's own `bundle()` from a clean export of that commit. It holds 21 scenes and one consumer, resolved whole (decision 5), with the SEJ sources its declarations and templates keep (decision 10).
- **The modules.** They are merged three ways with the platform's, keeping its unread and live handling:

| Design (sfx-website) | sfx-platform | What changes |
|---|---|---|
| `js/bill.js` | `api-catalogue/js/bill.js`, new | The bill for any configuration, a tier's month, and the estimate: today beside the configuration made, scaled down and scaled up |
| `js/estimate-draw.js` | `api-catalogue/js/estimate-draw.js`, new | The estimate's canvas, lens, popups and commands |
| `js/consumer.js` | `api-catalogue/js/consumer.js`, new | A consumer's use cases and needs, whether each can run, its canvas, lens, popups and editors |
| `js/gcp.js` | merged | `monthOf` moves to `bill.js`. `podsIn` and `loadTestOn` take any configuration. Prices are read from `scale.json` `bill.prices` |
| `js/gcp-draw.js` | merged | **Estimate the cost** on Google Cloud's lens. The month tiles open the estimate. A capability's status comes from `capOf` |
| `js/model.js` | merged | `capOf`; foundations in a generation; `foundationOf`; a new command's fixtures from its make |
| `js/lens.js` | merged | The generation lens's foundations tile; foundations in Changes; Publish counts them |
| `js/canvas.js` | merged | The Consumers row, before Engineering |
| `js/app.js` | merged | The Consumers view, its crumbs and view-bar tab; the estimate area; `found` and `authored` in the state |
| `js/areas.js` | merged | The OpenTofu area is the area within Google Cloud whose kind is `files` |
| `js/sql.js` | merged | `{ draft }` opens a new query tab with a script, on its database |
| `js/scene.js` | merged | `startOf`: a scene with `start.after` starts where that scene ends |
| `js/prototype.js` | `js/page.js`, merged | The camera's drawing key for a consumer; the address (decision 5) |
| `js/declare.js`, `js/declare-draw.js` | `api-catalogue/js/declare.js`, `declare-draw.js`, new | Authoring a capability behind a command, read from `flow.json`: its tabs, its panels, what is typed or pasted, Resolve, the checks before Stage, the bind. A component's SEJ revealed with `revealOfDoc` |
| `js/sej-view.js` | `api-catalogue/js/sej-view.js`, new | The SEJ on the screen at each step and what the step did to it, drawn with the shared strip; a command worked out on its fixture |
| `styles/catalogue.css` | `api-catalogue.css`, merged | The estimate's, the consumers' and the authoring editor's rules, scoped to the page's surface, with the strip's rules (decision 10) |

**Reason:** this is how every earlier revision went in, and it keeps one engine. A second implementation beside the design's modules would drift from it.

### 2. Data and contracts

| Document | Change |
|---|---|
| `data/scale.json` | The design's, whole. Its `prices` move under `bill.prices`, each with its value, unit, source and SKU. `bill` holds the 16 lines, the 20 prices, the peaks, the commitments, how the price read is made (`reads`) and what scales each tier (`scaling`) |
| `data/kinds.json` | The design's domains `cloud`, `agent`, `authoring` and `code`; the area `estimate` (within `gcp`, kind `estimate`); the capabilities `estimate-gcp-cost` and `read-gcp-sku-prices`; and `languages` (decision 8) |
| `data/look.json` | The design's `estimate` and `consumer` sizes |
| `data/surface.json` | The design's `estimate` and `consumer` words; `viewbar.consumer` and its hint; `catalogue.rows.consumers`. Also the one status decision 5 adds, `unread` |
| `data/consumers/coding-agent.json` | New: the consumer, resolved whole (decision 5) |
| `data/art.json` and `art/` | `mark-google-cloud-nat`, the one picture the bill names that the platform lacks. Its file is taken as the bundle resolves it, and its SHA-256 recorded, as the other 24 were |
| `data/commands.json` | `read-gcp-sku-prices` (decision 4). `author-capability` and `store-declaration` are already in it, unchanged |
| `data/sej/*.json` | New: the SEJ source of each capability the hard parts author, and of `sql-database-writer`, kept once each (decision 10) |
| `data/flow.json` | New: the authoring flow the editor reads, and the actions that write SEJ (`builds`) |
| `data/kinds.json` `templates` | Each template is its SEJ source (`source`, with its `shape`), never a circuit. A new command's circuit is what `circuitDocOfSej` resolves that source into |
| `registry.json` | The consumer document, the SEJ sources and the flow, with their contracts |

The contracts change with the data:

- **`contracts/consumer.schema.json`** is the design's `consumer.draft.schema.json`, without `.draft`. It also holds the members the bundle resolves, `cases` and `needs`, and has `place` (a navigation place's id) where the design has `design` (decision 5).
- **`kinds`, `look`, `surface`, `scale` and `scene`** take the design's changes. The scene contract's `start` gains `consumer` and `after`, and a scene gains `sejWorld` and each step's `sej` edits. A template holds `source`, and no longer `circuit`.
- **`contracts/flow.schema.json`** is the design's `flow.draft.schema.json`. The consumer contract gains `declarations`.
- **`engineering.schema.json`** gains `read-gcp-sku-prices`'s request and answer, `read-gcp-sku-prices-request.v1` and `read-gcp-sku-prices-result.v1`. These are the names the design's *Answer from an estate capability* template gives every command.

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
- **`needs`:** each of its 38 needs, with its word, glyph, what it is, where it is needed, and the steps it is seen at. That covers its own needs and the six it shares with Maintenance.

Take both from the bundle at adoption. The document is then the platform's own and names no sfx-website path. Its `design` member, which says where in sfx-website those were read, is replaced by `place`, the id of the shell's navigation place the consumer is: `agent` for the coding agent.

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

**Reason:** the consumer is data, so the coding agent is no line of code. Its status is read, never assumed, because the platform's active catalogue already serves some of the coding agent's commands (`read-code-into-circuit`, active since generation 28). The view shows that truthfully from the first load.

### 6. Making a need

Every action is the design's. It is offered only while its need is *To make*.

**A command: Make it.** It opens New command on the consumer's view, already filled in from the make:

- its template;
- its id, target, domain, method, path and callers;
- its fixtures.

The design's two templates are the platform's (`answer-from-capability`, `author-declaration`), unchanged. The person can change any field. **Stage** puts the command in the change set with its fixtures, and the toast says so. From there it is published and activated as every command is.

**A foundation: Make it.** It opens the foundation's editor: what it adds, to which contract, shown in colour, with its fixtures. **Stage** puts it in the change set (`found`), kept in `sessionStorage['sfx.api-catalogue.changes']` with the rest. Decision 7 says how it publishes.

**A store: Make it.** It opens SQL on the store's database, with a new query tab titled as the make (`conversation-store.sql`) holding its script. Nothing runs. **F5** runs it, as F5 runs any query: `execute-estate-sql`, batch by batch between `GO` lines. Its answer is folded in, and Object Explorer reads the inventory again. A batch SQL Server refuses answers as F5 answers today: its `Msg` on Messages, the batches after it still run. The store is served once every object it names stands in that inventory.

**An authored capability: Author it.** It is enabled when every make in its `after` is served. It opens the author editor: the declaration whole, in colour.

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

The catalogue draws every fixture's input, every foundation's addition and every declaration in colour. It uses the coding agent's own module, `live-circuit/circuit/agent/js/syntax.js`:

- **`inlineOf`** for a value in a line;
- **`codeOf`** for a block;
- **`editOf`** for the field that takes a fixture's input: the JSON in colour as it's typed, its colours drawn under the field in the field's own font, tab stop and wrapping, and the field's own text clear.

The agent's module takes `editOf` and `paintOf` from the design's `designs/coding-agent/js/syntax.js` as they are, beside the functions it already has.

Both take the JSON profile of `agent/data/languages.json`. `kinds.json` `languages` becomes `{ "path": "agent/data/languages.json", "uses": ["json"] }`, relative to `live-circuit/circuit/`, and the kinds contract's pattern says so.

`api-catalogue.css` takes the agent page's `.ca-code` and `.ca-json` rules, the field's `.ca-edit` rules (circuit maintenance's `styles/circuit.css`, where the design keeps them) and the role colours they use (`wb-ls-syn-<role>`), in both themes, scoped to the page's surface. The catalogue page imports them where both clients already serve them for the coding agent (`web-assets.mjs` `agentModules`).

**Reason:** all code shown is in colour, JSON included, drawn by one renderer with its language's profile. The platform already has that renderer, in the coding agent. The owner, 2026-12-10: “All components that accept JSON needs to ensure the JSON is displayed with the right CSS colors.”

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

### 10. SEJ creates every circuit

**The rule.** A capability is its SEJ. The expressions are written first, and the circuit is drawn from them: inputs, event, operations, the slots and ports its calls go through, the providers bound to them, outcomes. The page never builds a circuit and fills its SEJ in after it. Every step that builds or changes a circuit shows what it did to the SEJ, before and after. Clicking any part of a circuit reveals its own expression.

**The engine is circuit maintenance's, written once into sfx-platform.** Create `live-circuit/circuit/sej/`. It is the one SEJ engine, and the API catalogue and Maintenance both import it:

| Design (sfx-website) | sfx-platform | What it is |
|---|---|---|
| `circuit-maintenance/contracts/sej-source.draft.schema.json` | `sej/contracts/sej-source.schema.json` | A capability as its expressions: its inputs, its steps (each an expression, with the provider a call names, a call for each item of a list, a model step's role, or a statement held as written), its outcomes (each with the expression that selects it), its named transformations, the later scenarios it continues into, its providers' contracts and its fixtures |
| `circuit-maintenance/contracts/sej-edit.draft.schema.json` | `sej/contracts/sej-edit.schema.json` | What one step does to the SEJ: `create`, `scaffold`, an input, a `step`, an `outcome`, a `named` transformation, a `continues`, a `provider`'s contracts or an `example` written, a `change` at a pointer made of names, a `remove`, a `bind` and a `drop` |
| `circuit-maintenance/contracts/sej.draft.schema.json`, `data/sej.json` | `sej/contracts/sej.schema.json`, `sej/data/sej.json` | How a circuit is drawn from SEJ (`derives`, and the `command` and `author` shapes), where each part's SEJ is held, and the strip's blocks and lines |
| `circuit-maintenance/contracts/feature-spec.draft.schema.json`, `js/feature.js` | `sej/contracts/feature-spec.schema.json`, `sej/js/feature.js` | A capability's canonical feature spec, where authoring starts, and what is projected from it: its Gherkin (read, written and kept in its structure), the first SEJ scaffolded from it, the spec kept in step with the SEJ, the telemetry, the document, a part's piece of the spec, and where the spec and the SEJ disagree |
| `circuit-maintenance/js/from-sej.js` | `sej/js/from-sej.js` | `circuitDocOfSej`, `scaffoldSej`, `bindAsProvider`, `applySejEdits`, `readsOf`, and `fixtureRunOf`, the virtual test of a capability on a fixture |
| `circuit-maintenance/js/sej-strip.js` | `sej/js/sej-strip.js` | `stripOfWorld`, `stripOfSources`, `stripOfPairs`, `workedOf`, `stripHtmlOf` (the strip, in colour), `fixtureHtmlOf` (a fixture run) and `revealOfDoc` (a part's own SEJ) |
| `circuit-maintenance/js/sej.js`, `data/sej-vectors.json` | `sej/js/sej.js`, `sej/data/sej-vectors.json` | SEJ evaluated the way the kernels evaluate it, held to their evaluator by the vectors |

If Maintenance already keeps an SEJ evaluator, the one in `sej/` replaces it: move it there and import it from both pages. No other module draws, derives, diffs or evaluates SEJ.

**What the API catalogue does with it:**

- **A new command** starts from its template's SEJ source (`kinds.json` `templates[].source`), with its id and target filled from what is typed. Its circuit is what `circuitDocOfSej` resolves that source into. New command shows what each field typed did to the SEJ, with the strip.
- **Authoring a capability behind a command** follows `flow.json`, a tab at a time:
  1. **Its feature spec.** The capability's canonical feature, pasted or typed as Gherkin in colour and kept in its structure, an outline beside it. Resolving it scaffolds the first SEJ from it (`feature` edit), and the circuit appears with the calls its providers take and the outcomes still to write.
  2. **Its expressions.** Each one typed, or pasted when it is long, into a field in colour. **Resolve into the circuit** takes it only if it is the next expression the capability is written with. The circuit beside the editor is `circuitDocOfSej` of the expressions resolved so far, with the parts the last one created lit.
  3. **Its fixtures,** each run virtually by `fixtureRunOf`: the circuit on the fixture's inputs, every provider mocked by the answer the fixture gives, each request held to what its provider takes (a break stops the run there, and the provider is never called), each mocked answer held to what the provider answers, and the outcome against the one expected. `fixtureHtmlOf` draws each run.
  4. **Its checks.** Every operator is one of the kernels', every provider exists, every contract and selection holds, every fixture ends at its outcome, and the digest is minted over the canonical JSON.
  5. **The bind.** `bindAsProvider` draws the capability arriving in the command's call step through its port, before and after side by side, and the command's circuit is pinned to its digest. A capability that is the provider of another's step is authored first, and bound in that step the same way.
- **The strip** heads the lens under each step that changes the SEJ: each change at its pointer, before and after, what it put on the circuit, and every changed expression worked out on the examples.
- **Fixtures test the circuit virtually.** A capability's fixtures and its providers' contracts are part of its SEJ, written by `example` and `provider` edits. Running them tests the data contracts and payloads with every provider mocked, external ones included; nothing is called and nothing is admitted. The owner, 2026-12-11: “Fixtures are powerful because it enables virtualized testing of the data contracts, even for mocking external providers to ensure the circuit executes on the write contract and payloads.”
- **Clicking a part** of any circuit (a step, an outcome) opens its piece of the feature spec beside its SEJ, linked (`linkedRevealHtmlOf` of `specOfPart`), the SEJ in colour with its preview, read by `revealOfDoc` from the circuit itself.
- **The spec and the SEJ never drift.** Every SEJ edit brings the spec back in step and the strip shows the spec lines and telemetry it changed. Where they disagree in what only a person can say or decide, it is a finding (`featureFindingsOf`) on the authoring editor's checks (a block stops Stage), on the lens and in Changes.
- **A circuit read from sfx-api** is drawn as read. Retiring a command drops its source (`drop`), and the strip says it left whole.

**The hard parts' scenes are the deterministic guide.** Each of the seven `declare-` scenes authors the capabilities behind one command, by this flow, in this page:

| Scene | Command | What it authors | Steps |
|---|---|---|---|
| declare-compose | `author-capability` | `compose-declaration`: compiles the SEJ against the kernels' operators, composes the declaration whole, mints its digest and checks every outcome has a selection | 26 |
| declare-sandbox | `run-code-on-examples` | `run-in-sandbox`: runs supplied code on its examples with no network and keeps what each returned or raised | 21 |
| declare-kernel-evidence | `verify` | `compare-kernel-evidence`: runs a declared scenario on each language's kernel and compares the evidence | 20 |
| declare-groups | `read-repository-into-circuits` | `derive-circuit-group`: derives the capabilities, dependencies and circuit groups of a repository | 21 |
| declare-application | `run-application-on-examples` | `verify-application-behavior`: verifies an application's behavior across its interconnected capabilities | 23 |
| declare-parity | `propose-repository-change` | `show-behavioral-parity`, then `open-pull-request`: parity only when every test ends alike on the code as it was and as replaced, then the pull request, the proof bound as the provider of its proof step | 37 |
| declare-selection | `send-message`, OV3's turn | `establish-fulfillment`, then `select-capability-for-objective`: fulfillment checks every obligation every turn, and the selection binds it as the provider of its close step, then chooses what answers the first unmet obligation | 37 |

Each step's edits are its data (`sej`), and the page's step makes exactly them: the test in [Tests](#tests) holds it.

**Reason:** the owner, 2026-12-10: “the scenes must illustrate that SEJ creates the circuits (in that order). Not circuits create the SEJ”. And: “SEJ+kernels is the magic behind the whole architecture. Everything is an effect of that architecture”. And: “the better we implement this stuff in a data-driven way instead of having bespoke code files, the better sfx-platform will be able to integrate the design.” One engine, from contracts, is what lets every page agree on what a capability's SEJ is.

## Step 1: the governing documents, in sfx-platform

In sfx-platform, only `docs/sla/` governs. Correct these first, so that no rule there contradicts the work:

1. **`docs/sla/product-contract.md`, row *The API catalogue*.** In its description, after the sentence that ends “Declarations opens Maintenance in the same shell”, add:

   > Below Google Cloud, its Estimate prices today's configuration beside one the person builds, line by line from the bill the page keeps, scaled down beside scaled up; choosing admits nothing, and once the active catalogue serves `estimate-gcp-cost` its Google prices are read through `read-gcp-sku-prices`. Its Consumers view draws each product that runs on the catalogue, its use cases and its needs, each need's status read from the active catalogue, the databases' inventories and the estate's catalogue. A need is made the page's own way: a command through New command, a foundation staged and published once the publisher carries foundations, a store opened in SQL and run with F5, and an authored capability by the person's Author it, which admits `author-capability`. A capability behind a command is authored expression first: its SEJ typed or pasted and resolved into the circuit, checked on its fixtures and bound as the provider of the command's call step through its port into that step's slot. Every circuit is drawn from its SEJ, every step that changes one shows what it did to the SEJ, and clicking any part of a circuit reveals its expression.

   In its acceptance, replace “(catalogue, retire, sql, ssms, engineering)” with “(all twenty-one)”, and add: “The consumer document holds its contract, and every command the coding agent calls is one of its makes (`api-catalogue/consumer.test.mjs`). Every circuit is `circuitDocOfSej` of its SEJ source, and every step that writes SEJ carries its edits (`api-catalogue/sej.test.mjs`).”
2. **`AGENTS.md`.** In the bullet on Maintenance and the API catalogue, change “in the API catalogue, Publish, Activate, Roll back and Read again” to “in the API catalogue, Publish, Activate, Roll back, Read again and Author it”.
3. **`docs/implementation-skills/maintenance/README.md`:**
   - **The address table:** add `consumer` (a consumer's view) and `area=estimate`.
   - **The change set:** it also holds staged foundations, `found`.
   - **Boundary 2:** add *Author it* (decision 6) and Publish's foundations (decision 7).
   - **The reads table:** add three rows:
     - the estimate's: `read-gcp-platform`, then `read-gcp-sku-prices` once `bill.reads.capability` is served;
     - the consumers': the active catalogue, the inventories and `GET /sfx/v1/circuits`, already read;
     - the generation's foundations: the active manifest and the evolution proof's receipt.
   - **The tests list:** the 21 scenes, `consumer.test.mjs` and `sej.test.mjs`.
   - **The engine:** `live-circuit/circuit/sej/` is the one SEJ engine, and no other module draws, derives, diffs or evaluates SEJ (decision 10).
4. **`docs/request-api-catalogue-engineering-2026-12-08.md`:** add a section, *7. Foundations in a generation (added 2026-12-10)*, holding decision 7's request word for word, with this plan's date.
5. **`docs/maintenance/README.md`:** after the work, a dated section *Estimate, consumers, foundations and the hard parts*, in the form of the earlier ones: *What was built*, *Where the platform departs from the design* (decision 9's table), *Tests* and *Verification*.

## Files, in sfx-platform

```
live-circuit/circuit/
  sej/                              new: the one SEJ engine (decision 10)
    contracts/sej-source.schema.json  sej-edit.schema.json  sej.schema.json
    data/sej.json  sej-vectors.json
    js/from-sej.js  sej-strip.js  sej.js
  api-catalogue.css                 merged: the estimate, the consumers, the authoring editor, the strip, code in colour (decisions 1, 8, 10)
  api-catalogue/
    registry.json                   + the consumer document, the SEJ sources, the flow and their contracts
    contracts/
      consumer.schema.json          new (decision 2)
      kinds.schema.json             merged
      look.schema.json              merged
      surface.schema.json           merged
      scale.schema.json             merged
      scene.schema.json             merged: start.consumer, start.after, sejWorld, sej
      flow.schema.json              new (decision 2)
      engineering.schema.json       + read-gcp-sku-prices's request and answer
    data/
      consumers/coding-agent.json   new, resolved whole, with its declarations (decisions 5, 10)
      sej/*.json                    new: ten SEJ sources (decision 10)
      flow.json                     new: the authoring flow (decision 10)
      scale.json                    the design's, with bill
      kinds.json  look.json  surface.json  art.json  commands.json   merged
    art/mark-google-cloud-nat.png   new
    js/
      bill.js  estimate-draw.js  consumer.js                          new
      declare.js  declare-draw.js  sej-view.js                        new (decision 10)
      app.js  areas.js  canvas.js  gcp.js  gcp-draw.js  lens.js
      model.js  page.js  scene.js  sql.js  engineering-of.js          merged
    scenes.test.mjs                 replays all 21 scenes
    consumer.test.mjs               new (Tests, 2)
    sej.test.mjs                    new (Tests, 4)
    engineering.test.mjs            + read-gcp-sku-prices and author-capability
    design-answers.mjs              + read-gcp-sku-prices's answer for the design's prices
docs/maintenance/design/api-catalogue.json.gz   regenerated (decision 1)
```

`web-assets.mjs` serves the six new modules, the `sej/` engine, the consumer document, the SEJ sources, the flow and the new picture; the agent's `syntax.js` and `source-syntax.js` are served already. `deploy/frontend/prepare.mjs` carries `art.json` as it does today.

## Everything to draw

Build every item. Each is in the design's data and modules, and the design's README describes it.

**Google Cloud**

- **Estimate the cost** on its lens. The month on its overview and on each tier's lens opens the estimate.
- A tier's lens shows each of its bill's lines as a tile, today beside the estimate, with where each price comes from, and the tier's difference.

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
- In the generation lens, the **foundations** tile: the foundations the generation publishes, each linking to its need.
- In Changes, the **foundations** group, each row linking to its need. Publish counts the staged foundations beside the changes (decision 7).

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
  - its actions: **Make it**, **Author it**, **Open it** or **Open its generation**, and **Open in the coding agent**.
- **The editors:** New command filled in from the make, the foundation's editor, and the author editor.
- **A popup on every chip and icon,** from the data.

**The hard parts** (on a command's need: **Run it on its fixture**, then **Author the capability**)

- **The gap:** the command's circuit held at the step that calls a capability the catalogue doesn't declare.
- **The editor, a tab at a time from `flow.json`:** its contract; its expressions, each typed or pasted into a field in colour with **Resolve into the circuit** beside the circuit it creates, the parts the last expression created lit and scrolled into view; its fixtures; its checks; the bind.
- **The strip** at the head of the lens under every step that changes the SEJ: each change before and after at its pointer, what it put on the circuit, each changed expression worked out on the examples.
- **The bind:** the capability arriving in the call step's slot through its port, before and after side by side, the command pinned to its digest.
- **Land it:** Stage, Publish, Activate, then the command run again to a real outcome.
- **Click any part** of any circuit to open its SEJ in colour with its preview.
- **A language or kernel** named on a fixture, drawn with its own mark from `scale.json` `languages`.

**Everywhere**

- Dark and Light, with every control obeying the theme it stands in.
- Every interactive part reachable by keyboard, with its focus visible.

## Tests

All of these are driven by the contracts, the design's bundle and the retained evidence. None types an expected word, amount, count or id.

1. **`scenes.test.mjs`** replays all 21 of the design's scenes against the page's own step. A scene with `start.after` starts where that scene ends (`startOf`). Each holds the design's own ends, as the design's `check.mjs` holds them:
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
3. **`engineering.test.mjs`** adds:
   - `read-gcp-sku-prices`'s route, request and answer held to their contracts, and its parameters drawn from `bill.prices`;
   - the adapter forwarding it;
   - the estimate drawn as `read-gcp-platform`'s absence while it is not published;
   - every price kept as declared while the price read is not published;
   - `author-capability`'s request held to its contract, and its four answers folded in;
   - a publication with staged foundations, held to decision 7 on an active manifest with and without `foundations`.

   `design-answers.mjs` answers `read-gcp-sku-prices` from the design's prices, so the real-prices scene's replay reads them through the platform's own projection.
4. **`sej.test.mjs`**, new, holds decision 10 from the contracts and the scenes' data:
   - every SEJ source holds `sej-source.schema.json`, and every scene's edits hold `sej-edit.schema.json`;
   - every circuit the page draws from a source is `circuitDocOfSej` of that source;
   - every step whose action writes SEJ (`flow.json` `builds`) carries edits, which apply to the scene's SEJ at that step, change something, and are drawn under the step's work by `stripHtmlOf`;
   - what a step types or pastes is exactly its edits' expressions;
   - at every step the circuit drawn is the one the expressions resolved so far create;
   - every bind step draws what `bindAsProvider` gives;
   - each declare scene ends at each capability's source, bound into its command's call step, and the command ends at its outcome;
   - every fixture of every SEJ source holds when `fixtureRunOf` runs it, and each run is drawn by `fixtureHtmlOf`;
   - `sej.js` answers every vector of `sej-vectors.json` as the kernels do.

## Order of work

1. **The governing documents** (step 1).
2. **The data and contracts** (decision 2). The registry's contract test and the existing tests pass.
3. **Consumers** (decisions 5, 6 and 8), with `consumer.test.mjs` and the agent scenes' replays.

   **This is the first thing the owner sees.** Open `/circuit/api-catalogue?consumer=coding-agent` in both clients against staging. Tell the owner as soon as it can be seen, with that address, and carry on. Your walk, reads only:
   - select a use case and a need;
   - open a need's lens, its fixtures in colour;
   - press **Make it** on a command, and see New command filled in, then cancel;
   - press **Make it** on a store, and see its script in a new query tab, without F5.
4. **The SEJ engine and the hard parts** (decision 10): `sej/`, then New command from its source, then the authoring editor, with `sej.test.mjs` and the seven declare scenes' replays. Your walk, in the web app on staging and in the desktop app:
   - open a command's circuit and click a step: its SEJ opens in colour;
   - press **Author the capability** on a need, paste an expression from the declare-compose scene and resolve it: the circuit grows by what it created, and the strip shows the change; then cancel.
5. **Foundations in a generation** (decision 7), with its tests.
6. **The estimate** (decisions 3 and 4), with its tests and its four scenes' replays. Your walk, in the web app on staging and in the desktop app:
   - Google Cloud's **Estimate the cost**;
   - the estimate drawn as `read-gcp-platform`'s absence, saying why;
   - the address `?area=estimate` and back by its crumb.
7. **The record** (step 1, item 5), with its verification table, as the earlier sections have one.
8. **The owner's local proof,** then one push, on the owner's word. Everything in this plan is delivered together in that push.

## Live verification

None of this runs on inference. What has to be seen live is the page against the real catalogue, and every admission it makes. It is the owner's, after step 7, in the desktop app or the local web gateway. You admit nothing.

1. **The coding agent's view.** Open its view on staging. Each command's status is what the active generation serves. The commands the coding agent already calls are *Served*, and the use cases they complete can run.
2. **Make a store.** Make one of the coding agent's stores: **Make it**, then F5. Object Explorer shows its objects, and the need turns *Served*.
3. **Make a command.** Make one of its open commands from **Make it**, then Publish and Activate it. The need turns *Served*, and every use case it completes can run.
4. **Author it.** Once `author-capability` and `store-declaration` are served, **Author it** admits `author-capability`. Its answer shows, and the estate's catalogue lists the capability.
5. **Author a hard part.** Once `author-capability` and `store-declaration` are served, author `compose-declaration` from its need as the declare-compose scene does, bind it, then Publish and Activate. The estate's catalogue lists it, and author-capability's fixtures end at their outcomes.
6. **The prices.** Develop `read-gcp-sku-prices` and `estimate-gcp-cost` from New command, as the real-prices scene does, then Publish and Activate. Once `read-gcp-platform` answers, the estimate reads Google's prices, and each line says the SKU it was read as.

## Done

Every item below holds:

- Everything in [Everything to draw](#everything-to-draw) is drawn, in both clients and both themes.
- Everything that stays, stays. Every test that passed before passes, and every new test passes.
- All 21 scenes replay to the design's ends.
- The `sej/` engine is the only code that draws, derives, diffs or evaluates SEJ.
- The governing documents say what this plan says.
- The owner has used it locally and given the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| Opening the Consumers view | No new read: the active catalogue, the inventories and the circuits list are read already | Nothing |
| The consumer document | About 40 KB, with its use cases and needs resolved | The consumer's own needs |
| The consumer canvas | One chip a use case and one a need: 51 for the coding agent | The consumer's own needs |
| The estimate | One read of `read-gcp-platform`, shared with Google Cloud; one of `read-gcp-sku-prices` once `estimate-gcp-cost` is served; no run per choice | Nothing: the bill is 16 lines and 20 prices in `scale.json`, about 74 KB with the rest of the strategy |
| Making a command or foundation | Nothing until Publish; Publish and Activate as today, one run each | The change set |
| Making a store | One run of `execute-estate-sql` per F5, as today | What the script holds |
| Authoring | One run of `author-capability`, then one read of the circuits list | Nothing |
| Code in colour | Drawn in the page by the agent's lexer; no read | The value drawn |
| The SEJ sources and the flow | About 125 KB for the ten sources, 1.5 KB for the flow, in the bundle | The capabilities authored behind commands |
| Resolving an expression | `circuitDocOfSej` and the strip in the page, on each Resolve; no read, no run | The capability's expressions |
| Running its fixtures | `fixtureRunOf` in the page, every provider mocked; no read, no run | Its fixtures and their calls |
| Revealing a part's SEJ | Read from the circuit already drawn; no read | Nothing |
