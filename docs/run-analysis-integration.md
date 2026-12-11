# Run Analysis in sfx-platform: the integration plan

**As of:** 2026-12-11. **For:** sfx-platform's coding agent.

**The design:** [`designs/run-analysis/`](../designs/run-analysis/README.md) in sfx-website, at the commit of 2026-12-11 that adds this revision of the plan (`git log -1 --format=%H -- docs/run-analysis-integration.md`). The design's last change before it is `53a53a62`: every panel resizable. Its commission is [`sfx-run-analysis.md`](../designs/run-analysis/sfx-run-analysis.md).

**Adopt [the shared SEJ engine plan](sej-engine-integration.md) first.** This plan uses what that plan builds in `live-circuit/circuit/sej/` and in the shell (the repair agent's dock and the one splitter), and builds none of it again. Where this plan names an engine function, that plan's decision says what it is.

**Read against:** sfx-platform at `f310649` (2026-12-09), with a clean working tree, and with the shared SEJ engine plan landed on it. Above all:

- `live-circuit/circuit/shell/data/navigation.json`;
- Explorer's run surfaces (`run-surfaces.js`, `run-context.js`, `run-evidence.mjs`, `estate-runs.mjs`, `nested-execution.js`);
- Maintenance's run drawing (`workbench/js/run-of.js`, `run-circuits.js`);
- the API catalogue's SQL workspace (`api-catalogue/js/sql.js`, `sql-draw.js`, `sql-text.js`, `sql-grid.js`);
- `clients/api/workspace.mjs`;
- `docs/maintenance/README.md`, *SQL, the way SSMS works it*.

Read this plan whole before you change anything. It makes every choice the work needs and gives each one its reason. Nothing in it is open, and nothing in it is for you to decide or to ask the owner about. Where a document in sfx-platform says otherwise, step 1 corrects that document as written here. Where this plan says nothing, the design is the answer: do what it does.

**sfx-website is not the change surface.** Every change this plan names is made in sfx-platform, or in sfx-api where sfx-platform's records already place backend work. Change nothing in sfx-website. Nothing in sfx-platform reads, imports, links or pins sfx-website, during the work or after it:

- no importer;
- no sync;
- no tool pointed at sfx-website;
- no path or URL to it in any file.

Read this plan and the design once, as the specification, and write what they say into sfx-platform's own source. Take the design's JSON and stylesheet as text, changed only where a decision below says. From then on those files are sfx-platform's, changed in place. The adoption commit's message names the design commit it was read at. No file does.

## What the owner asked for

The owner, 2026-12-10: “yes, push it and write the Run Analysis plan”. The coding agent's plan sends a claim line here ([its decision 10](coding-agent-integration.md#10-destinations-and-the-way-back)).

The commission, 2026-12-08:

- “Give an engineer the entire SFX identity database, the ability to execute capabilities, and the evidence to explain any individual attempt down to a source row. Everything works with the model disconnected.”
- “The defining interaction is to select any fact on a circuit, see the exact record behind it, open the query that produced it, change the joins, and follow any returned run back onto its own circuit. Keep every tab and selection throughout.”
- “The later build integrates one Run Analysis workspace into Workbench. Existing Runs links open the equivalent view there. Avoid maintaining two inspectors.”
- “Keep the API catalogue and consumer identity database independent. … SQL text, session handles and query parameters travel as data. The catalogue owns the operations and their contracts. … No browser-side SQL policy, hardcoded object inventory or model mediation.”
- “Approve the design when an engineer can complete these investigations without asking a model what happened, leaving SideFX for a database console, or losing the original evidence.”

The owner, on SQL, 2026-12-08:

- “When I go to SSMS, everything is simple. Why do I have to make a lot of clicks just to get to a editor for SQL?”
- “Get all these clicks out of the experience. I need full control for SQL, just like SSMS.”

The owner, on SEJ, the feature spec and the panels (recorded in sfx-website's `docs/sdlc.md`):

- 2026-12-10: “whatever scenes have circuits needs to show how the user can click on a circuit component and reveal it's SEJ.”
- 2026-12-10: “You need to inspect to ensure that every step in each of the scenes shows the SEJ transformation as the circuit is being built or updated, period. There are no exceptions to this.”
- 2026-12-11: “If you make a change to the SEJ, it will also drive change in the upstream feature spec, which also changes downstream obsverability/telemetry.”
- 2026-12-11: “when I click on any component in the circuit, that component's specification should be revealed along with it's SEJ. There should be a clear linkage.”
- 2026-12-11: “Validation issues between the feature write-up and the SEJ needs to be surfaced in circuits, ontology, and anywhere a capability/circuit is inspected.”
- 2026-12-11: “Fixtures are powerful because it enables virtualized testing of the data contracts, even for mocking external providers to ensure the circuit executes on the write contract and payloads.”
- 2026-12-11: “On any screen, the user should have access to an agent that can assist in the authoring and repair of a circuit.”
- 2026-12-11: “the UI should never have frozen panels or frozen sidebars that the user can't resize.”
- 2026-12-11, of this plan and the others: “We need new integration specs for all these changes we've made so that sfx-platform can align.”

The owner, 2026-12-03, of sfx-platform's console: “All of that functionality must remain and function like it does today.”

The owner, 2026-12-04, of every integration plan: “There should be no ambiguity in the integration plan and documentation that will confuse an agent or make the agent prompt me for questions.”

## What you are building

Run Analysis is every run the platform kept, read the way an engineer reads a database. It is one workspace with these parts:

- a connection strip;
- document tabs;
- a command bar;
- the object tree on the left;
- the open document, with its results;
- the evidence inspector on the right.

Its documents:

| Document | What it shows |
|---|---|
| Explorer | Every run, request, attempt, call, event, session or claim at its grain: searched with suggestions as the person types, timed on a calendar to the tick, filtered, ordered with ties broken by identity, continued by key, live as rows arrive, exported with the count the database holds, and opened as SQL |
| Run | A run on its scenario circuit: its operations and calls, its attempts, its evidence whole or with gaps, its documents and its raw rows |
| Check a claim | A claim split into propositions, each held to lines of evidence (lease, database, provider, capture), with findings kept beside it |
| SQL Studio | T-SQL against the identity database, with sessions, transactions and plans, and an agent beside the editor that composes and repairs queries under a harness's checks |
| Agent session | An authoring agent's stations and rounds, what each found, where authoring ended, and the runs it admitted |
| New run | A run from a capability or forked from one, with its inputs, per-operation model bindings and controls; the submission, its correlation and its recovery |
| Analyze | Runs over time as a distribution, brushed, split by a dimension, each revision marked and the time accounted for |
| Compare | Runs aligned by identity or by revision, step by step, with each step's provider testimony and the configuration that differs |
| Evidence package | A frozen investigation reopened: its digest, its cited rows reproduced against the database, its queries rerun beside what they returned |

Seven scenes are its acceptance:

| Scene (id) | The question | Steps |
|---|---|---|
| Find the invisible run (`invisible`) | Where is another person's old run, and is the exported count the database's? | 19 |
| Challenge the blocker (`blocker`) | A model said a run was locked. Do the rows say so? | 14 |
| Follow the authoring agent (`agent`) | What did each round see and find, where did authoring end, and did anything execute? | 16 |
| Work like SSMS (`ssms`) | Can I get an answer the run model lacks from the database without leaving SideFX? | 22 |
| Recover an uncertain submission (`recover`) | Did it run, and can I attach without running it twice? | 13 |
| Explain a regression (`regression`) | What changed, and how much of the slowdown does that change explain? | 15 |
| Prove portability (`portable`) | Can someone else reproduce every row I cite tomorrow? | 9 |

That is 108 steps. A step is a beat of the scene's data (`data/scenes/<id>.json`, `chapters[].beats[]`); `scripts/scene.mjs` counts them the same way.

**What the scenes gained since the plan of 2026-12-10:**

- **A click that reveals a part's spec beside its SEJ,** in every scene that draws a circuit:
  - `invisible`, chapter `whole`: `reveal-step` (`operation:read`) and `reveal-binding` (`slot:sql-database-reader-read`).
  - `agent`, chapter `specify`: `reveal-step` opens the nested execution `exec:8` and clicks `operation:credential-request`; `reveal-binding` clicks `slot:http-exchange-credential-request`; `reveal-back` returns to `exec:root`.
  - `ssms`, chapter `circuit`: `reveal-step` opens `exec:5` and clicks `operation:prepare-credential`; `reveal-binding` clicks `slot:scrape-web-page-prepare-credential`; `reveal-back` returns to `exec:root`.
  - `recover`, chapter `attach`: a first `reveal-step` (`operation:prepare`) and `reveal-binding` (`provider:ScenarioKernel.NodePlatform`) before the connection drops, then a second `reveal-step` (`exec:5`, `operation:prepare-credential`), `reveal-binding` (`slot:scrape-web-page-prepare-credential`) and `reveal-back` after it resumes.
- **The regression's bind as an SEJ edit.** `regression` carries `sejWorld`, the source of `generate-executive-financial-report-v13` as the fixture pins it. Its beat `fork/bind` chooses `deepseek-flash` for `operation.3` and carries the edit `{"source":"generate-executive-financial-report-v13","bind":{"step":"operation.3","provider":"deepseek-flash"}}`. The shared strip shows that change, with the spec lines it changes (the providers table now names the new model and the spec it is held to) and the telemetry it changes. Before `fork/run` submits, the fork runs on the slow run's fixture, every provider mocked.
- **Spec findings** on every run circuit's side panel.
- **Every panel resizable:** 11, three by the design's own splitters and eight by the shared one (decision 14).

The design's README says what each part draws, but its scenes table still gives the step counts of 2026-12-10, and it says nothing yet of the reveal, the spec, the fixture run or the panels. The scene data and `scripts/check.mjs` are the design as it stands, and the counts above are theirs. This plan says how it goes into sfx-platform.

## Where sfx-platform stands, and what stays

sfx-platform has no place for runs analysis, investigations or claims. What it has that overlaps:

- **Explorer** (`/circuit/explorer`).
  - The estate home's and the Runs level's run list: `run-surfaces.js` `createRunList`, over `list-retained-runs` (`GET /sfx/v1/retained-runs?capabilityId&before&limit`, through `/workspace/retained-runs`). Runs only, filtered by capability, paged by time.
  - A run opened by its ID on the console.
  - The run strip: *Run it*, *Start from an objective*, replay.
  - The Captured evidence panel (`run-context.js`, `run-evidence.mjs`).
  - *Download evidence* (`sfx-run-evidence-export.v1`), and the estate playback export with its tie-out.
- **Maintenance's run drawing.** A run on its circuits (`workbench/js/run-of.js`, `run-circuits.js`), shared by Maintenance and the coding agent.
- **The API catalogue's SQL workspace** (`/circuit/api-catalogue?view=sql`), adopted from the catalogue design's *SQL, the way SSMS works it*, for both databases (the estate's `sidefx` and the identity database). It has:
  - Object Explorer (`read-estate-sql-inventory`, `read-estate-sql-object`);
  - F5 (`execute-estate-sql`, batches split on `GO`) and Cancel (`cancel-estate-sql`);
  - Results, Messages and History;
  - the grid's selection, copy and save;
  - the menus, the windows and the keys.

  It has no plans, no sessions and no transactions, and Parse sends nothing.
- **The `workspace` place** (`/circuit/workspace`) is the session and the environment. It is not a runs surface.

- **The shared SEJ engine** (`live-circuit/circuit/sej/`), landed by [its plan](sej-engine-integration.md) before this one: the SEJ source and edit, the canonical feature spec, the strip, the linked reveal, fixture runs, findings, repairs and the splitter, with the repair agent's dock in the shell. Maintenance already draws with it.

**All of that stays and behaves as it does today.** Explorer's console remains the live observability surface, its run list remains on `list-retained-runs`, and its tests pass unchanged. The API catalogue's SQL view keeps every function it has, and gains what decision 3 adds, in both places it opens.

## What you must not do

1. **Do not make a second inspector.**
   - A run's circuit is drawn by Maintenance's run drawing.
   - A run's evidence is the console's evidence model.
   - SQL is the API catalogue's workspace.

   Run Analysis extends each one in place (decisions 3 and 4). Nor a second SEJ engine: every strip, linked reveal, fixture run, finding, repair and splitter is `sej/`'s, and the page keeps no copy (decision 10).
2. **Do not retrofit Explorer.** Change nothing of the console's run view, run strip or Runs level. The only addition there is the *Analyze* link (decision 4).
3. **Ship nothing synthetic.** None of the following is served:
   - the design's `js/fixture.js` and its world;
   - its T-SQL engine (`js/sql/`) and `sql-vectors.json`;
   - its recorded agent replies (`data/sqlagent.json`);
   - its captured session (`data/captured/`);
   - its catalog read (`data/identity/objects.json`).

   They are test evidence under `docs/run-analysis/design/` (Tests).
4. **No SQL policy in the browser.** The page composes no SQL to read with. A listing's SQL is the catalogue command's, and comes back with its answer (decision 5). The page never filters, bounds or rewrites what the person types.
5. **No hidden limits.** The design's rule stands: no mandatory date, implicit owner predicate, hidden `TOP`, sampling, maximum history, fixed comparison count or export ceiling. A page size is a page, and the count is the whole population's.
6. **Invent no reads.**
   - No sfx-api operation.
   - Opening a document, switching tabs, paging, following live and reopening a package admit nothing.
   - Only the person's word admits a run: F5, Parse, Ctrl+I, Submit, a control, Replay, Save and Package.
7. **Ask no model what happened.** A finding is an engineer's or a rule's, with its predicate and the rows it cites. The SQL agent writes queries; it never says what a run did.
8. **Put no words in code, and name no capability, table or column in code.** Every word is in `run-analysis/data/surface.json`. A grain's columns are `grains.json`. An object is what Object Explorer reads.
9. **Change nothing in sfx-website.**
10. **Author nothing.** Run Analysis changes no capability. Its one act that changes a circuit, a fork's binding, is shown as an SEJ edit and admitted as a run (decision 12), never through `author-capability`. Only the shell's repair agent authors, as the shared plan says (decision 13).

## Decisions

Each decision is made. Its reason follows it.

### 1. A place of the one shell

Run Analysis is a place:

- **id:** `run-analysis`;
- **label:** *Run analysis*;
- **glyph:** `inspect`;
- **group:** `main`, after Explorer;
- **address:** `/circuit/run-analysis`, in both apps;
- **needs:** `session`.

The page is `live-circuit/circuit/run-analysis.html`, with `run-analysis.css` and `run-analysis/` (registry, contracts, data, `js/`), laid out as `agent/` is. It is served by `web-assets.mjs` from its registry, prepared by `deploy/frontend/prepare.mjs`, checked by `deploy/frontend/build.sh`, and served the same by the desktop. `run-analysis` joins `reservedCircuitSlugs`.

**The shell.**

- The rail, the bar and the theme are the shell's.
- The design's connection strip, document tabs, command bar, object tree, document and inspector are the page's, inside the shell's content area, at the design's sizes (`look.json` `layout`: the tree near 250 px, the inspector near 360 px). The tree, the inspector and the results keep the page's own splitters, and every panel inside a document resizes by the shared one (decision 14).
- While the page is open, its commands (`data/commands.json`, with their keys) are read before the shell's, as SQL's are in the API catalogue. So F5, Ctrl+E, Ctrl+R, Ctrl+I and the rest of the design's keys are the page's.
- In SQL Studio the keys are the catalogue workspace's (`kinds.json` `sql.commands`), and the design's keys for the same acts are added to them as second keys. The design's Alt+Break is the catalogue's Alt+Pause: the same key, which the browser names Pause.
- The design's palette is the shell's palette (Ctrl+K), which lists the open place's commands with their keys. A chord such as Ctrl+K Ctrl+D begins only with the focus in SQL, as it does in the API catalogue, so Ctrl+K opens the palette everywhere else.

**The addresses.** A direct link restores the investigation, including the selected occurrence:

| Address | Opens |
|---|---|
| `/circuit/run-analysis` | All history: the Explorer document at the runs grain |
| `?run=<id>` | The Run document |
| `?run=<id>&claim=<id>` | The Run document, with Check a claim beside it on that claim |
| `?claim=<id>` | Check a claim |
| `?investigation=<id>&version=<n>` | A kept investigation, every tab and selection as kept |
| `?package=<digest>` | An evidence package, in a fresh workspace |
| `?doc=<tab>` | Any other document, as the design's own deep link: the tab's document as JSON |

`back=<address of a shell place>` draws *Back to {title}* in the shell's trail, as the coding agent's plan settles. With this place served, the coding agent's claim lines open `?run=&claim=` with `back`, as that plan's decision 10 says.

**Reason:** the commission asks for one workspace with its own layout, opened from anywhere and linked deeply. In sfx-platform a workspace with its own layout is a place of the one shell, as the coding agent and Maintenance are.

### 2. The look

`run-analysis.css` holds the design's `styles/run-analysis.css` value for value, under `@scope (.ra-surface)`. It also holds every rule of circuit maintenance's look that the design draws with (its typography, controls and tokens), taken from sfx-platform's own `workbench.css`, which already holds that look. The theme is the shell's (`data-theme`), and glyphs are the console's sprite.

The strip, the linked reveal, the fixture run and the splitter's handles are drawn in `sej/sej.css`, which the shared plan adds, and `run-analysis.css` holds none of those rules. It holds only the design's placing of them: `.lens-b > .lk-reveal` across the lens's whole width, the space above `.nr-fixtures`, and each declared panel sized by its variable (decision 14). The design's `.pl-strip` rules belong to its scene player and are not adopted: the page draws the strip in New run (decision 12).

The commission's colours are the tokens: gold input, blue execution, violet provider, magenta model, green outcome, red failure, amber unmatched, cyan observation, each paired with its label.

**The connection strip names the database it is connected to.** It says the database, the server, the engine and its compatibility level as the session answers them (decision 3), never as words in data. The design's `shell.engine` (“Azure SQL · compatibility {compat}”) becomes `{engine} · compatibility {compat}`. Until the migration's cutover the strip says Azure SQL, and after it, Cloud SQL for SQL Server 2025, with no change of code.

**JSON is in colour, shown or typed.** Every JSON value a document shows (a request, an event's payload, a packed row, a completion, a lens's value) is drawn by the coding agent's module, `live-circuit/circuit/agent/js/syntax.js`, with `paintOf` inside the document's own frame. Every field that takes JSON (a run's input, an imported request) is drawn with `editOf`: the JSON in colour as it's typed, its colours under the field in the field's own font, tab stop and wrapping, and the field's own text clear. Both read the JSON profile of `agent/data/languages.json`. The agent's module takes `editOf` and `paintOf` from the design's `designs/coding-agent/js/syntax.js` as they are, and `run-analysis.css` takes the `.ca-paint` and `.ca-edit` rules and the role colours (`wb-ls-syn-<role>`) from circuit maintenance's `styles/circuit.css`, in both themes. The design's `jsonHtml` is `paintOf` with the JSON profile; its old `j-k`, `j-s`, `j-n` and `j-b` colours are gone.

**Reason:** the design reuses circuit maintenance's look by reference, and sfx-platform already holds that look in `workbench.css`. All code shown is in colour, JSON included, and the owner, 2026-12-10: “All components that accept JSON needs to ensure the JSON is displayed with the right CSS colors.” The identity database moves to Cloud SQL ([the GCP plan](../designs/gcp-cluster/README.md)), so the strip says what it is connected to.

### 3. One SQL workspace: SQL Studio is the API catalogue's

Run Analysis's SQL Studio is the API catalogue's SQL workspace. Its modules are `sql.js`, `sql-draw.js`, `sql-text.js` and `sql-grid.js`, with the `sql` sections of the catalogue's `kinds.json`, `look.json` and `surface.json`. The page draws it as its SQL document, opened on the identity database. Its modules move from `api-catalogue/js/` to a shared folder, `live-circuit/circuit/sql/`, and the API catalogue imports them from there, unchanged.

What the design's SQL Studio adds goes into that one workspace, so it is there wherever SQL opens:

- **Sessions.** Each editor shows its session's identity. *New session* opens an independent one, and *Same session* attaches a tab to another tab's session. Temporary tables, settings and transactions persist across executions in a session. A replaced session shows its new identity.
- **Transactions.** *Begin*, commit and rollback, the transaction's depth and its isolation, on the status bar and in Messages.
- **Plans.** *Estimated* and *Include actual plan*: operators, estimates against actuals, timing, reads and waits.
- **Parse** (Ctrl+F5) admits `describe-sql-statement`.
- **Open as SQL.** It arrives with every inherited predicate and parameter in editable source.
- **A returned run** opens on its circuit, in Run Analysis's Run document.
- **The agent beside the editor** (decision 7).

**The commands, one each:**

| Command | Need | What changes |
|---|---|---|
| `execute-estate-sql` | N-08 | Its request gains `session` and `plan` (`none`, `estimated` or `actual`) beside `database` and `batches` (each batch's `text` and `parameters`). Its answer gains the session, every result set, the messages, the plans, rows affected, the transaction count, the isolation and a query receipt (text, session, target, the instant, the rows' digest) |
| `cancel-estate-sql` | N-08 | Answers its cancellation receipt |
| `describe-sql-statement` | N-12; also the catalogue's `sql-parse` | For T-SQL text and a database: whether it changes anything, the server's own refusal where a name doesn't bind, and each result set's columns with the table and column each comes from. It runs nothing |

Each is admitted on the person's word, as F5 is today.

**Reason:**

- The owner's rule is that SQL is one click from anywhere and works the way SSMS does.
- The commission says to avoid two inspectors.
- sfx-platform already has the workspace, for both databases, with its keys and windows. A second editor would drift from it.
- Parse and N-12 are the same act, compiling without running, so they are one capability.

### 4. One run inspector: the Run document extends what Explorer and Maintenance draw

The Run document draws:

- **The run's circuit** with Maintenance's run drawing (`workbench/js/run-of.js`, `run-circuits.js`), the one Maintenance and the coding agent share.
- **Its evidence** from the console's evidence model (`run-context.js`, `run-evidence.mjs`). It reads what the console reads (decision 5), so a run opened in both places is the same record.

It adds what the design draws:

- **The milestones,** each independently evidenced: requested, admitted, dispatched, observed, persisted, fulfilled.
- **Six synchronized views:** Circuit, Waterfall, Calls, Events, Documents and Raw rows. A selection follows the exact occurrence across them.
- **On the circuit:** declared, observed, skipped, refused and unknown told apart; repeated calls and attempts kept; unmatched evidence beside the drawing; the observed tree when the historical declaration is missing.
- **The transport:** scrub, play, step by cursor, first refusal, last observation, next gap.
- **The lens under a part:** its obligation, input, resolved values, SEJ, the provider's request and response, the outcome, its exclusive time and the time not accounted for. A clicked part's SEJ stands beside its piece of the feature spec (decision 11).
- **The circuit's side panel:** the legend, the counts, unmatched evidence and the capability's spec findings (decision 11).
- **The evidence:** every record with its source, cursor, pointer, recorded and retrieved times, the stored digest beside a digest recomputed in the page (`api-catalogue/js/sha256.js`), missing chunks and unread sources each drawn as itself.
- **Its attempts** (N-02).
- **Live follow** that resumes from the last cursor after a drop, deduplicating by identity.

**Links both ways.** Explorer's Runs level rows and its Captured evidence panel gain *Analyze*, which goes to `/circuit/run-analysis?run=<id>`. The Run document has *Watch live in Explorer*. These links are the only change to Explorer.

**Reason:** the commission asks for one inspector, and the owner asked that the console keep everything it does. One drawing and one evidence model, reached from both places, gives both: the console stays the live circuit, and the Run document is the investigation.

### 5. What the page reads, and nothing else

Every read goes through `clients/api/workspace.mjs` to its route on the API host, and admits nothing:

| What | Read | Route | Need |
|---|---|---|---|
| A grain's rows: Explorer, Analyze, Compare | `read-run-grain` | `/workspace/run-grains/{grain}?query=<query>` to `/sfx/v1/run-grains/{grain}` | The build's (below) |
| The identity database's objects (the tree, the SQL agent's tools) | `read-estate-sql-inventory`, `read-estate-sql-object` | as today, `identity` | Served |
| A run, its events, output and graph; a retained run | The console's reads | as today | Served |
| A capability's canonical feature spec, its providers' specs included | The read Maintenance makes of the estate's FEATURE definition ([shared plan, decision 3](sej-engine-integration.md#3-the-canonical-feature-spec-is-where-authoring-begins)) | as Maintenance's | Served once the shared plan has landed |
| A run followed live | `/workspace/runs/{id}/events/stream?after=<cursor>` | as today | Served |
| A request found by its correlation | `find-run-request` | `/workspace/run-requests?correlation=&idempotencyKey=` | N-01 |
| A lease's observations, waits, capture intervals | `read-run-diagnostics` | `/workspace/run-diagnostics/{source}?from=&to=` (`lease`, `waits`, `capture`) | N-03, N-04, N-05 |
| A claim with its findings | `read-run-claim` | `/workspace/run-claims/{id}` | N-06, N-07 |
| An authoring session | `read-authoring-session` | `/workspace/authoring-sessions/{id}` | N-11 |
| An investigation, at a version | `read-run-investigation` | `/workspace/run-investigations/{id}?version=` | N-10 |
| An evidence package | `read-evidence-package` | `/workspace/evidence-packages/{digest}` | N-10 |

**`read-run-grain`** answers the design's `runs.js` `answer`, and the statement it ran:

- **The query is data:** grain, scope, search, time, filters, sort, continuation and membership, as the design's explorer state holds it. A filter's operator is one of `is`, `not`, `null`, `present`, `has` (contains), `starts`, `like`, `gte`, `lt` and `between`. The query is parsed by the command and never pasted into SQL. A `has` or `starts` value is bound as a parameter with its own wildcards bracketed, so it matches as typed.
- **The statement is the grain's SQL** from `grains.json`, with every predicate bound as a parameter.
- **It answers:**
  - the rows of the page;
  - `matched`, the exact count, or `pending` while it is counted;
  - `loaded`, the groups and the distinct count;
  - the continuation key (time with identity as the tie-breaker);
  - `statement`, the text and parameters it ran.
- **Open as SQL** opens `statement` in SQL Studio as it is.
- **Export** pages through every continuation, and writes the count the answer gives.
- **Suggestions.** The query with `suggest: { "field": "capability", "text": … }` answers what the search box lists (the design's `runs.js` `suggestOf`):
  - the values of that column, in the rest of the query, that start with the text or contain it, each with its count;
  - those that start with it first, the busiest first, up to `look.json` `explorer.suggest.max`;
  - the totals for *starts with* and *contains*;
  - how many more match.

  The page sends it `explorer.suggest.wait` milliseconds after the person's last key, abandons one still pending when the next goes, and sends none for text that names ids or a digest, or for a grain with no capability column.
- **The calendar's days.** The query with `group: "day"`, its time member set to the month shown on the zone's clock, and the rest of the query as it stands, answers each day's count: the marks on the date picker's days (the design's `runs.js` `daysOf`). One read per month shown.

`grains.json` is the command's data in the catalogue, and the page's for words and columns.

**The routes.** The routes are named `run-grains`, `run-requests`, `run-diagnostics`, `run-claims` and `run-investigations`, and never `runs/...`. sfx-api's catalogue refuses a route that a run's address (`/runs/{runId}`) would also match, as it did for the conversation stream.

**Reason:**

- The design lists every grain from the whole database, with exact counts and a stable continuation.
- `list-retained-runs` answers runs only, by capability, paged by time. It stays for Explorer.
- A listing is looking, and looking never admits a run. So it is a read by route, answered by a catalogue command that reads the identity database, as `follow-agent-conversations` is.
- The design's register names no listing need, because its page lists from its own engine. This read is the build's addition, the one the screens require.

### 6. What the page admits, on the person's word

| The person's act | Admits | Need |
|---|---|---|
| F5, Ctrl+E, a selection, *Include actual plan* | `execute-estate-sql` | N-08 |
| Alt+Break, the red square | `cancel-estate-sql` | N-08 |
| Parse (Ctrl+F5) | `describe-sql-statement` | N-12 |
| Ctrl+I, *Repair with the agent* | the SQL agent's rounds: `ask-model`, `describe-sql-statement` and probes through `execute-estate-sql` (decision 7) | N-08, N-12 |
| *Record* a claim | `keep-run-claim` | N-06 |
| A finding | `keep-run-claim-finding` | N-07 |
| *Save* | `keep-run-investigation`, a new version | N-10 |
| *Package evidence* | `keep-evidence-package`, kept whole under its digest | N-10 |
| *Run pinned revision*, *Fork and run*, *Run current* | the capability, through `POST /runs`, with `correlationId` minted by the page and, for a fork, `pins.bindings` per operation | N-01, N-09 |
| *Replay* | `replay-retained-run` | The build's (below) |
| Cancel, Stop, Pause, Resume, Retry, *Run from checkpoint* on a run | `control-run` | The build's (below) |

***Play recording*** moves the evidence cursor and admits nothing. Choosing a binding, a fork's strip and its fixture run, a click that reveals a part's spec, and resizing a panel admit nothing either.

***Replay*** evaluates each step against what the run retained:

- it is answered by `replay-retained-run`, which evaluates each step with the kernels' own evaluator;
- it contacts no provider;
- its answer is the replay record: each step, whether it had its material, and a missing dependency by name;
- it creates no run of the capability it replays.

**Controls.** `control-run` takes the run and the control (`cancel`, `stop`, `pause`, `resume`, `retry` or `checkpoint`). It answers the control's acknowledgment at once. The kernel carries the control out at the run's next operation boundary, and the effect is read from the run's own events, as the design draws it: canceled, stopped, paused, resumed, already ended, or a new run (a retry, or a run from the checkpoint, each with its own identity and its lineage to the run it came from). Today the console's Pause and Replay move the playback clock only; they control no run, and they stay as they are.

**Recovery.** A submission whose response was lost is found with `find-run-request` by the correlation the page minted, and attached to through the run's stream by cursor. Repeated records are dropped and counted. A deliberate new submission gets its own identity.

**Reason:** each is an act of the person's that changes something or runs something, so each is admitted through `POST /runs` with its request whole. The design draws Replay and the controls working from its own engine, and its register names a need for neither, so, like the grain read, they are the build's additions.

### 7. The SQL agent: the loop lives in sfx-platform

`sql/sql-agent.js` is the design's `js/sqlagent.js` harness, taken as sfx-platform's own and shared by both places SQL opens.

**The model's side.** Each round is an `ask-model` run. Its reply is held to the `sql-draft` contract: its statements, each with the columns it returns, the catalog column each one is, the column its table is joined through, and a note.

**The tools the harness answers:**

- a table's columns and keys, from Object Explorer's reads;
- a probe that changes nothing, run on a session of the harness's own through `execute-estate-sql`.

**Its checks, in order:**

1. holds its contract;
2. changes nothing;
3. binds on the database (`describe-sql-statement`);
4. joins on declared keys;
5. reaches each column as declared;
6. returns what it declares;
7. a repair changes only what was named.

What fails goes back into the same conversation as the next round's given. The loop stops when a reply holds every check, or when a reply changes nothing. There is no cap on rounds. The person does one thing at the end: use the statements that held, or apply the repair.

**Reason:** the design says “In the build, the loop lives in the consumer, the model rounds are `ask-model` runs, and the harness describes each statement through N-12 and runs probes through N-08.” Shared with SQL, it serves both places.

### 8. Claims, sessions, investigations and packages

- **Check a claim** opens beside a run, a request or a query.
  - A statement is pasted, or picked from an agent round.
  - It is kept as said (`keep-run-claim`), split into propositions.
  - Each proposition is held to the lines of evidence:
    - **the lease line:** the lease's observations, N-03;
    - **the database line:** waits and blocking as sampled, N-05, within capture's coverage, N-04;
    - **the provider line:** the run's own testimony;
    - **the capture line:** `evidence.run_capture_issue`, which exists.
  - A finding is supported, contradicted, unresolved or conflicting. It is kept beside the claim with the rows it cites and the stretches capture missed (`keep-run-claim-finding`).
  - Across claims, counts by model, harness, version, capability and claim type drill to their populations through the claims grain.
- **Agent session** reads `read-authoring-session`: its stations, its rounds (each round's model run and its response by digest), the findings, the approval, and the runs it admitted. It keeps blueprint approval distinct from execution.
- **Investigations** are kept in versions with everything they hold:
  - the tabs, layout and selections;
  - the SQL as typed, frozen memberships and snapshots;
  - the claims and the notes.
- **Evidence packages** are kept whole under their digest. A package opens in a fresh workspace by link:
  - its digest is verified;
  - each cited row is reproduced against the database, as packed or changed;
  - each query is rerun beside what it returned, with both observations kept.

**Reason:** these are the design's documents and its needs N-06, N-07, N-10 and N-11, read and kept through catalogue commands, as everything the person keeps is.

### 9. Where each need lands

| Need | What | Lands in | Made as |
|---|---|---|---|
| N-01 | Every request kept with its correlation, a refused one included | The identity database (`evidence.run_request`, `evidence.find_request`), written by the API host at admission | SQL in the identity database; the read `find-run-request` |
| N-02 | Each attempt of a run | The kernel records it in `evidence.run_attempt` | A kernel change; read through the attempts grain |
| N-03 | What the lease service saw | The kernel records it in `evidence.lease_observation` | A kernel change; read through `read-run-diagnostics` |
| N-04 | When each diagnostic source was captured | The identity database (`diagnostics.capture_interval`) | SQL; read through `read-run-diagnostics` |
| N-05 | Waits and blocking as sampled | The identity database (`diagnostics.wait_capture`), sampled by the engine | SQL; read through `read-run-diagnostics` |
| N-06, N-07 | A claim as said; a finding beside it | The identity database (`analysis.claim`, `analysis.claim_finding`) | SQL; `keep-run-claim`, `keep-run-claim-finding`, `read-run-claim` |
| N-08 | Database session commands | The catalogue | `execute-estate-sql` and `cancel-estate-sql`, revised (decision 3) |
| N-09 | An operation's model binding, per run | The kernel, and the run's record | A kernel change: `pins.bindings` on the run request |
| N-10 | Investigations and packages kept | The identity database | SQL; `keep-run-investigation`, `keep-evidence-package` and their reads |
| N-11 | An authoring session linked to its runs | The identity database | SQL; `read-authoring-session` |
| N-12 | A statement described without running it | The catalogue | `describe-sql-statement` |
| The build's | Every grain listed, by route | The catalogue | `read-run-grain` |
| The build's | A run replayed from what it retained | The catalogue | `replay-retained-run` |
| The build's | A run controlled while it runs | The catalogue, and the kernel at the operation boundary | `control-run`, with a kernel change |

**N-01, N-04 to N-07, N-10 and N-11 are the identity database's.** The design's register says *Estate* for them. Its own proposed objects (`data/proposed.json`) are objects of the identity database, and sfx-platform's product contract gives runs, evidence, identity and durable conversations to the identity database. So they are made there.

**How they are made.** As every catalogue need is made: from the API catalogue's Consumers view ([the coding agent's plan, decision 14](coding-agent-integration.md#14-the-needs-are-made-from-the-api-catalogues-consumers-view)), with Run Analysis as its second consumer. `api-catalogue/data/consumers/run-analysis.json` is written under the consumer contract from the design's `data/needs.json`:

- its seven scenes are the use cases;
- its needs are N-01 to N-12, with the build's three;
- each need is made one way, with its fixtures taken from the design's scenes.

A command is published and activated from the API catalogue page, and SQL is run in its SQL view, batch by batch. A kernel change is sfx-api's, recorded in `docs/request-run-analysis-backends-2026-12-10.md`.

**Reason:** the design's needs say what the screens need. This plan says only where each lands in sfx-platform's five components, and corrects the register where its own data says otherwise.

### 10. The page draws with the shared SEJ engine, and keeps no copy

The page imports these from `live-circuit/circuit/sej/` and has no code of its own for any of them:

| What the page draws | The engine's | Shared plan |
|---|---|---|
| A fork's binding as an SEJ edit, applied to its source | `applySejEdits` | [decision 2](sej-engine-integration.md#2-the-sej-source-and-the-edit) |
| The strip of that edit: its change, spec lines and telemetry lines | `stripOfWorld`, `stripHtmlOf` | decision 2 |
| A clicked part's spec beside its SEJ | `specOfPart`, `linkedRevealHtmlOf` | [decision 4](sej-engine-integration.md#4-a-click-on-any-part-shows-its-spec-beside-its-sej) |
| A fork's fixture run | `fixtureRunOf`, `fixtureHtmlOf` | [decision 5](sej-engine-integration.md#5-fixtures-test-the-circuit-virtually) |
| A circuit's spec findings, at their levels | `featureFindingsOf`, `sej/data/sej.json` `feature.rules` | [decision 6](sej-engine-integration.md#6-findings-and-the-repair-agent-on-every-screen) |
| The repair agent | the shell's dock | decision 6 |
| Every panel inside a document | `resizable` | [decision 7](sej-engine-integration.md#7-no-frozen-panels) |
| Gherkin and JSON in colour | the painter the engine is given (`paintOf`, decision 2 of this plan) | decision 3 |

The words of the strip, the fixture panel, the linked reveal and the findings are the engine's, where the shared plan keeps them (Maintenance's surface: `panels.strip`, `panels.feature`, `panels.fixture`, `feature.rules`). `run-analysis/data/surface.json` copies none of them.

Of the design's modules, these are not adopted, because the engine does their work:
- `js/scene.js` `worldAt` and `stripAt`, and the strip in `js/player.js`: the scene player's. The scene replay test (Tests) applies a beat's edits with `applySejEdits`, and the page draws the strip in New run (decision 12).
- The design's import of circuit maintenance's `js/splitter.js` in `js/prototype.js`, and its removal of every handle before a redraw: the shell's `resizable` and its redraw rule replace both (decision 14).

What is the page's own, because only a kept run has it:
- **`sejSection`** (the design's `js/views/run.js`): what the clicked part's step held in the run's historical declaration, in colour, with *On this run it answered* and the value the run testified. Where it held no expression, it says so and what the part is instead (`run.lens.sejBy`: a statement, a call, a named transformation, an outcome or a boundary). Where the declaration kept only the start of a binding, it shows it as far as it goes (`run.lens.sejPartial`). The engine's `revealOfDoc` reads a live circuit's document and knows neither the run's answer nor a cut binding, so this stays the page's. It is drawn inside `linkedRevealHtmlOf`, never instead of it.
- **`sourceOfCircuit`** (the same module): the run's capability as an SEJ source, read from the declaration the Run document draws: its inputs, a call per operation to its provider (or the one a fork's binding names), its outcomes picked by the estate (`when: null`). Every engine function above takes that source.
- **`findingsOf`** (the same module): the side panel's block, the heading `run.specFindings`, each finding of `featureFindingsOf` at its level, or `run.specHolds`.
- **The fork's fixture** (the design's `js/views/newrun.js`): its given is the source run's input, and each operation's mocked answer is the status the source run's evidence testified for it.

**Reason:** the shared plan's rule is one engine, with no copy in a page's folder. A strip, reveal or fixture run drawn twice would drift from Maintenance's. What a kept run alone holds (its answers, its historical declaration) has no place in the engine, so it stays the page's, small and named.

### 11. A clicked part reveals its spec beside its SEJ, and the side panel raises findings

**The reveal.** On every circuit the Run document draws, the root's and every nested execution's (`exec:<n>`), a click on any part opens the lens with the part's SEJ (`sejSection`, decision 10) inside `linkedRevealHtmlOf`, beside the part's piece of the capability's feature spec from `specOfPart`. The part the spec is asked about follows the design's `lensOf`:

| Part clicked | Asked of the spec as |
|---|---|
| `given` | `field:` |
| `field:<name>` | itself |
| `operation:<name>`, `variant:<id>`, `then` | itself |
| `unmatched` | `then` |
| `slot:<name>`, `provider:<name>`, `model:<name>` | `operation:<the step bound through it>` |

The spec's own-spec button opens the provider's spec in the same lens. A capability with no spec kept draws the SEJ alone.

**The findings.** The circuit's side panel (`.cx-side`), under the unmatched evidence, raises `featureFindingsOf(spec, sourceOfCircuit(circuit), { specs })`: each finding red at level `block` and amber otherwise, in the engine's words, or *The spec and the SEJ agree.* A finding stops nothing on this page. The page submits only runs of what the estate already holds, and a run is not authoring. The finding's repair is the dock's (decision 13).

**Reason:** the owner: “when I click on any component in the circuit, that component's specification should be revealed along with it's SEJ.” And findings are raised “anywhere a capability/circuit is inspected”, and the Run document inspects one. Shared plan decision 6 stops Submit on a block, but that is authoring's Submit, and this page authors nothing.

### 12. A fork's binding is an SEJ edit, shown with its spec, and run on a fixture before it is admitted

`data/commands.json` `builds` names the targets whose act builds or updates a circuit: today `nr:bind:`, a binding chosen in New run. When the person chooses a binding on a fork:

1. **The edit.** The page makes the edit `{ source, bind: { step, provider } }` and applies it to the fork's source (`sourceOfCircuit` with the form's bindings) with `applySejEdits`. That keeps the source's spec in step: the providers table names the new provider and the spec it is held to.
2. **The strip.** New run's preview draws the engine's strip of the source before and after every binding the form changes: the step whose provider changed, the spec lines removed and added, and the telemetry rebound. The design plays this strip beside the scene while the `fork/bind` beat plays. The page has no player, so it draws the strip where the bind is made.
3. **The fixture run.** Under the strip, *Its fixture* (`.nr-fixtures`, words `newrun.fixtureOf`) runs `fixtureRunOf` on the bound source with the fork's fixture (decision 10), and `fixtureHtmlOf` draws it: each request held to its provider's contract, each mocked answer to what the provider answers, the outcome against the one expected. It is computed in the page, before Submit, and admits nothing.
4. **Admission.** Submit admits the run through `POST /runs` with `pins.bindings` (decision 6). No capability is authored.

**Reason:** the owner's rule that every step that builds or updates a circuit shows its SEJ transformation has no exception, and a bind is one. The fixture run tests the fork's payloads against its providers' contracts before anything runs for real.

### 13. The repair agent's dock

The page has the shell's repair agent dock, reached from the top bar, as every page has after the shared plan. The capability it opens on is the one whose circuit is open in the active document: the selected execution's capability in a Run document, or the form's capability in New run. With no circuit open, it opens on nothing until one is. The page adds no repair view of its own, and the design draws none. A repair the person approves is authored by the dock through `author-capability`, never by this page.

**Reason:** the owner wants the agent “on any screen”, and the shared plan puts it in the shell so that no page builds its own.

### 14. No frozen panels

Every panel is resizable. There are 11:

| Panel | Selector | Edge | Variable | Least, greatest, first (px) | By |
|---|---|---|---|---|---|
| The object tree | the shell's left pane | right | `layout.left` | 180, none, 250 | The page's own splitter (`data-split="left"`) |
| The inspector | the shell's right pane | left | `layout.right` | 280, none, 360 | The page's own splitter (`data-split="right"`) |
| The results | under SQL Studio's editor | top | `layout.results` | a share of the height: 0.15, 0.85, 0.52 | The SQL workspace's own splitter (`data-split="results"`, decision 3) |
| The circuit's side panel | `.cx-side` | left | `--cx-side` | 160, 560, 220 | `resizable` |
| The circuit and the lens beneath it | `.cx` | bottom | `--cx-h` | 260, 1600, 560 | `resizable` |
| The waterfall's names | `.wf-lab` | right | `--wf-label` | 140, 640, 300 | `resizable` |
| The SQL agent | `.sq-agent` | left | `--sq-agent` | 280, 960, 420 | `resizable` |
| New run's preview | `.nr-side` | left | `--nr-side` | 300, 1100, 560 | `resizable` |
| The preview's circuit | `.nr-circuit` | bottom | `--nr-circuit` | 140, 900, 240 | `resizable` |
| The authoring blueprint | `.ses-auth` | right | `--ses-auth` | 260, 1100, 560 | `resizable` |
| The calendar | `.dtp-cal` | right | `--dtp-cal` | 260, 520, 300 | `resizable` |

- **The eight inside documents** are `look.json` `panels`, under `sej/contracts/panels.schema.json`. They are read from the data, never typed. After every redraw the page calls `resizable(root, [panel], { key: 'ra-panels', words })` for each, with the handle's title `shell.panel.handle` filled with the panel's name from `shell.panel.names`, and `shell.panel.collapsed`. Their sizes are kept in the browser. The page's keys yield to a focused `.split-handle`, so its arrows and Enter are the handle's.
- **The three of the workspace** stay the page's own, in the page's state (`look.json` `layout`, with `layout.min`; the results' bounds are the design's `app.js` `layoutOf`). The layout is part of what an investigation keeps and a deep link restores (decision 8), so these sizes go with the investigation and not the browser.
- **The stylesheet sizes each declared panel only through its variable**, and no rule fixes its width or height, as the design's `run-analysis.css` does.

**Reason:** “the UI should never have frozen panels or frozen sidebars that the user can't resize.” The design declares the eight as data for the shared splitter, and keeps the three in the layout an investigation saves.

## Step 1: the governing documents, in sfx-platform

In sfx-platform, only `docs/sla/` governs. Correct these first:

1. **`docs/sla/product-contract.md`:**
   - In the row *One shell*, the places gain `run-analysis`.
   - After the row *The coding agent*, add this row, as written:

     ```
     | Run analysis | Every run the platform kept, read the way an engineer reads a database, at `/circuit/run-analysis` in both clients: every grain listed from the whole identity database with exact counts, a run on its circuit with its evidence down to a source row, a claim held to its rows, SQL with sessions, transactions, plans and an agent whose drafts a harness checks, runs started, forked and recovered, analysis and comparison, and investigations and evidence packages kept and reproduced. It reads only by route, admits only on the person's word, asks no model what happened, and draws its runs and evidence with the same drawing and evidence model as Explorer and Maintenance, and its SQL with the API catalogue's one workspace. Every circuit it draws reveals a clicked part's feature spec beside its SEJ and raises the spec's findings, a fork's binding is shown as an SEJ edit and run on a fixture with every provider mocked before it is admitted, all with the shared SEJ engine (`live-circuit/circuit/sej/`), and no panel is frozen | SFX platform build; its reads, commands, stores and kernel records are the API host's, the identity database's and the kernel's | The design's seven scenes replay against the page's step (`run-analysis/scenes.test.mjs`), and each is done against the real database by the owner (Live verification) |
     ```
2. **`AGENTS.md`:** after the coding agent bullet, add:

   > Run analysis (`/circuit/run-analysis`) reads every kept run the way an engineer reads a database. Its SQL is the API catalogue's one workspace (`live-circuit/circuit/sql/`), and its run views are Maintenance's drawing and the console's evidence model. Its spec reveals, findings, strips, fixture runs and splitters are the shared SEJ engine's (`live-circuit/circuit/sej/`). None of these is built twice. Read the run analysis skill before working on it.
3. **`docs/implementation-skills/run-analysis/README.md`:** write it as sfx-platform's own guide, naming no sfx-website path. It holds this plan's decisions, the reads and admissions, the files and the tests. Add its row to `docs/implementation-skills/README.md`.
4. **`docs/maintenance/README.md`, *SQL, the way SSMS works it*:** add “The workspace is shared (`live-circuit/circuit/sql/`): Run analysis opens it on the identity database. Sessions, transactions, plans, Parse through `describe-sql-statement`, and the SQL agent are the workspace's, in both places.”
5. **`docs/request-run-analysis-backends-2026-12-10.md`:** a dated request, written as `request-coding-agent-backends-2026-12-08.md` is. It holds decision 9's table, each need's request, answer and evidence from the design's register, and the build's three additions.
6. **`docs/run-analysis/README.md`:** the dated record of this adoption, kept as each step lands. As the header says, the adoption commit's message names the design commit, and no file does.

## Files, in sfx-platform

```
live-circuit/circuit/
  run-analysis.html                 the page
  run-analysis.css                  the design's look (decision 2)
  run-analysis/
    registry.json
    contracts/                      the design's contracts as the platform's own, .draft dropped: surface, look,
                                    commands, grains, claims; plus grain-answer, run-claim, investigation,
                                    package and authoring-session, the answers its reads give. look's `panels`
                                    refers to sej/contracts/panels.schema.json, and commands keeps `builds`
    data/
      surface.json  look.json  commands.json  grains.json  claims.json
    js/
      app.js                        the state and the one step (the design's app.js, control.js, time.js)
      page.js                       the controller: mounts, reads, admits, keys, addresses
      views/                        explorer, run, claim, session, newrun, analyze, compare, package, tree, inspector;
                                    run.js holds sejSection, sourceOfCircuit and findingsOf, newrun.js the fork's
                                    fixture and strip (decisions 10 to 12)
      runs.js  claims.js  when.js   the grain model, the claim rules and the picker's arithmetic, over the reads' answers
    scenes.test.mjs  contracts.test.mjs  guard.test.mjs  reveal.test.mjs
  sql/                              moved from api-catalogue/js: sql.js, sql-draw.js, sql-text.js, sql-grid.js,
                                    and the new sql-agent.js with contracts/sql-draft.schema.json (decisions 3 and 7)
  sql-agent.test.mjs
  shell/data/navigation.json        the place
  web-assets.mjs                    the page, its modules and its files
  api-catalogue/data/consumers/run-analysis.json   its needs (decision 9)
clients/api/workspace.mjs           the reads of decision 5
docs/run-analysis/design/
  scenes.json.gz                    each scene's steps, the reads each step makes and the design's answer to each,
                                    the feature specs those reads return, each scene's `sejWorld` and each beat's
                                    `sej` edits; the agent's recorded rounds; never served
  scene.schema.json                 the design's scene contract, which the kept scenes hold to; its `sejWorld` and
                                    `sej` refer to sej/contracts/sej-source and sej-edit
```

The design's other contracts (story, voice, fixture, captured session, objects, proposed, needs, SQL vectors and the recorded agent) belong to its review page, its narration and its synthetic world. None of them is adopted.

`run-analysis.css` copies the design's palette under its scope, and `run-analysis/js/views/run.js` draws the circuit by calling Maintenance's module. Nothing is copied from Explorer, Maintenance or `sej/`: their modules are imported. The page adds no file to `sej/` and changes none there.

## Everything the design draws

Build every item. Each is in the design's data and views. Its README describes all but what the design added on 2026-12-10 and 2026-12-11, which this plan describes (decisions 10 to 14).

**The workspace:**

- The connection strip, with the database, server, engine, session, transaction state, display zone, capture time, rows returned and completeness.
- Document tabs: persistent, each with its glyph; a tab's executed text kept apart from later edits.
- The command bar and the palette.
- The object tree: the identity database's schemas and objects, and the person's investigations.
- The inspector, collapsible.
- Panes that can be maximized, split, resized by named splitters, and restored; a narrow width switching between the same panes.
- Every panel inside a document resizable by the shared splitter: dragged, moved by the arrow keys, hidden and brought back by a double click or Enter, its size kept (decision 14).
- The repair agent's dock, on the capability whose circuit is open (decision 13).

**SEJ and the feature spec** (decisions 10 to 12):

- On every circuit, the root's and every nested execution's, a click on any part reveals its SEJ, or what it is instead, beside its piece of the feature spec, with the provider's own spec a click away.
- The spec findings in every circuit's side panel, or that the spec and the SEJ agree.
- In New run, a fork's binding drawn as the shared strip: the step's provider before and after, the spec lines and the telemetry it changes.
- Under it, the fork's fixture run, every provider mocked, before Submit.
- UTC beside local time; a display zone; copyable full values; adjustable row density.

**Every document** in the table under [What you are building](#what-you-are-building), each with every state the design draws for it. That includes not found, held, declared, not evidenced, frozen, live, a gap, a stand-in, not held and no declaration.

**The explorer's search and time,** as the design's README describes under *Search and time in the explorer*:

- **Suggestions as the person types.**
  - Search the ids and words for the text.
  - Filter by the capabilities whose id starts with the text, or contains it, each counted.
  - The capabilities themselves, the text marked in each id, and how many more match.
  - A choice lands as a chip and empties the box. Up, Down, Enter and Esc work the list, and the box is a combobox to assistive technology.
- **A date and time picker on From and To.** It opens from a click in either field, its calendar button, or Down in the field, and the field's text stays the one truth.
  - Which end the next day picked sets. A To with no time is up to the start of the next day, so the day picked is whole, and a time then typed or stepped is set on the day picked.
  - A month of days, each marked by its count, the range shaded, today ringed, and a grid of months and years. Arrows, Page Up and Down, Home, End and Enter work the days.
  - Each end's time to the tick: hours, minutes and seconds that type and step, a fraction to seven digits, and the presets *Start of day*, *Now* and *Same as From*.
  - The offset the zone's clock reads on that day, and the same instant in universal time.
  - Both instants of a repeated hour, and *no such time* for a skipped one.
  - The window's length, or why nothing can match, before Apply. Esc or a click outside closes it.
  - The week starts on `explorer.pick.weekStart`, and every word is in `surface.json` `explorer.pick`.

**The keys:** every key in `data/commands.json` (F5 and Ctrl+E execute, Alt+Break cancels, Ctrl+R toggles results, Ctrl+I asks the agent, and the rest), with Ctrl+K the shell's palette (decision 1). Every command is reachable by keyboard, with its focus visible.

## Tests

All of these are driven by the contracts, the data and the kept evidence. None types an expected word, value, selector or count.

1. **`run-analysis/contracts.test.mjs`**:
   - every file is registered once;
   - every served file is in `web-assets.mjs`, and no kept evidence is;
   - every document holds its contract.
2. **`run-analysis/scenes.test.mjs`** replays the seven scenes, every step of each (108), the way `api-catalogue/scenes.test.mjs` replays the catalogue's.
   - The person's acts go through the page's own `step`, each one held to the screen the state before it draws.
   - Each read a step makes is answered from the design's answer kept for that step in `scenes.json.gz`.
   - Where a scene admits, the replay takes the design's answer, and the page admits the command instead.
   - Each scene ends where the design says, and every word it draws is in `surface.json` or the engine's words.
   - **The edits.** A step that acts on a target `commands.json` `builds` names carries `sej` edits. They apply with `applySejEdits` to the scene's `sejWorld` (each held to `sej-source`), and New run draws the engine's strip of them, with a spec line where the source carries its spec. A step that carries none draws no strip. A binding chosen on the screen is the binding its edit makes.
   - **The reveal.** Every scene that draws a circuit has a step whose click on a part reveals its SEJ inside `linkedRevealHtmlOf`, beside its spec where the capability has one, and in colour where a circuit it draws holds an expression. Every circuit drawn of a capability with a spec has its findings in the side panel. A bound fork draws its fixture run.
3. **`sql-agent.test.mjs`** runs the harness on the design's recorded rounds, with the design's answers for `describe-sql-statement` and the probes. Each round holds or fails exactly the checks the design's page finds:
   - the repair's first round binds only the name the server named;
   - the composition's first draft names a column the table lacks, and reaches the reader through the run's principal;
   - its second drops an alias.
4. **`run-analysis/guard.test.mjs`** reads, from the kept evidence, `grains.json` and the identity catalog:
   - every capability id, table, column and run id;
   - every word of two or more words.

   It fails when a page module holds one of them as a string literal. It also fails when a glyph the data names is not in the console's sprite.
5. **The API catalogue's tests** pass unchanged with SQL's modules in `sql/`. `engineering.test.mjs` gains sessions, plans and Parse's request.
6. **Explorer's tests** (`run-surfaces.test.mjs`, `estate-runs.test.mjs`, `console-contracts.test.mjs`) pass unchanged, apart from the *Analyze* link. **The shell's tests** take the new place, and both apps are recorded again with `tools/live-circuit/parity-record.mjs`.
7. **`run-analysis/reveal.test.mjs`**, from the kept circuits and specs: every part of every circuit a scene reaches (`add` parts aside) draws `sejSection` with no hole, an expression in colour where its step holds one, and otherwise that it holds none and why.
8. **The shared plan's `sej.test.mjs`** holds the page's eight declared panels: each is drawn by a view, and `run-analysis.css` sizes it only by its variable.

## Order of work

0. **The shared SEJ engine first,** by [its plan](sej-engine-integration.md), once, before anything here. This plan's work starts when `sej.test.mjs` passes and Maintenance draws with `sej/`.
1. **The governing documents** (step 1).
2. **The place and the page's data.**
   - The place in the shell, the page mounted with its layout, the contracts and data.
   - SQL's modules moved to `sql/`.
   - `scenes.json.gz` made from the design.

   Tests 1, 4, 5 and 8 pass, and Explorer's and the API catalogue's tests still pass.
3. **The documents, from the kept evidence.** Explorer, Run, Check a claim, SQL Studio with the agent, Agent session, New run, Analyze, Compare and Evidence package, with the reveal, the findings, the fork's strip and fixture run, the dock and the panels (decisions 10 to 14). Tests 2, 3 and 7 pass.

   **This is the first thing the owner sees.** Answer the reads from the kept scenes inside an inspection browser only, as sfx-platform's live-app inspection skill describes. Tell the owner as soon as it can be seen, with the addresses of each scene's opening document in both apps, and carry on. Your walk:
   - both themes;
   - 1600 × 1000 and a narrow width;
   - every document;
   - the keys;
   - a deep link reopened;
   - on a Run document, a click on a step and on its binding, root and nested: the spec beside the SEJ, and the findings in the side panel;
   - in New run, a fork's binding changed: the strip with its spec and telemetry lines, and the fixture run under it;
   - each of the eleven panels dragged, hidden and brought back, and its size kept after a reload.

   What the owner sees first, before the other documents are finished: the Run document of the `invisible` scene's run with a step clicked, its spec beside its SEJ. Say so when it stands, then carry on.
4. **The needs,** made in this order, each unlocking a scene's live check:
   1. `read-run-grain`: Find the invisible run.
   2. N-08 and N-12: Work like SSMS.
   3. N-01, N-09, `replay-retained-run` and `control-run`: Recover, and Explain a regression.
   4. N-03 to N-07: Challenge the blocker.
   5. N-11: Follow the authoring agent.
   6. N-02 and N-10: Prove portability.

   Each is published and activated from the API catalogue page, or recorded with sfx-api for a kernel change. As each one is served, the request is updated and its scene's live check is run.
5. **The links:** *Analyze* from Explorer, *Watch live in Explorer*, and the coding agent's claim lines with `back`.
6. **The owner's local proof,** then one push, on the owner's word.

## Live verification

Run Analysis asks no model what happened. Its one flow that runs on inference is the SQL agent, so the plan for it is made now, before building, and runs as soon as N-08 and N-12 are served.

The design says each scene's steps become the build's acceptance against the real database: the same question, the same controls and the same evidence at the end. In the order the needs make them possible, the owner, in both apps against staging, then in the local proof:

1. **Find the invisible run.**
   - The owner finds another person's run from an earlier month by its whole id.
   - They pick a subsecond window on the calendar, to the tick in New York time, switch zones, and page across tied timestamps while new runs arrive.
   - They export. The file's count is the count *Open as SQL* gives on the database.
2. **Work like SSMS.**
   - Open a table the run model has no answer for.
   - Write a join by hand and run the selection.
   - Look at its actual plan.
   - Carry a temporary table across two batches, then open a second session and see it's not there.
   - Begin a transaction, change a row and roll it back.
   - Open a returned run on its circuit.
   - Ask the agent for a query in plain words, and watch the harness turn back a draft that fails a check.
3. **Recover an uncertain submission.**
   - Start a run, drop the connection before its answer, find the request by its correlation and attach to its stream.
   - Records repeated across the drop are dropped and counted.
   - A refused request is found with no run.
4. **Explain a regression.**
   - Type part of the report's name, choose the capabilities that start with it from the suggestions, and open the result in Analyze.
   - Brush a slow interval in Analyze, and align runs across two revisions in Compare.
   - Fork one with a single operation's binding changed. The strip shows the step's provider before and after, the spec's providers table naming the new model and the spec it is held to, and the telemetry rebound.
   - Before Submit, the fork's fixture run shows each request held to its provider's contract and each answer mocked, and admits nothing.
   - Run it, and compare.
   - What that change explains and what it doesn't are said apart.
5. **Challenge the blocker.** Paste a model's blocker statement and hold each proposition to the lease, database, provider and capture lines. Each finding is kept with its rows.
6. **Follow the authoring agent.** Open an authoring session from the dividend authoring, follow each round to its run, and see where authoring ended and whether anything executed.
7. **Prove portability.** Package the investigation, open the link in a fresh workspace, and see the digest verified, every cited row reproduced or marked changed, and a query rerun with both observations kept.
8. **On every circuit the scenes open,** root and nested: click a step and its binding, and see the spec beside the SEJ, with what the run answered; read the side panel's findings; open the repair agent's dock on that capability; drag, hide and bring back each panel, and reload to see its size kept.

**Who:** the owner. You admit no run. Your walks use the kept scenes and reads only.

## Done

Every item below holds:

- Everything in [Everything the design draws](#everything-the-design-draws) is drawn, in both apps and both themes, from real reads.
- Explorer, Maintenance and the API catalogue do everything they did at `f310649`. The API catalogue also has what decision 3 adds.
- Tests 1 to 8 pass, and the shared plan's `sej.test.mjs` still passes.
- The page imports `sej/` for every strip, reveal, fixture run, finding and splitter, and keeps no copy (decision 10).
- Every need in decision 9 is served on staging.
- The owner has done the seven scenes against the real database.
- The governing documents say what this plan says.
- The owner has used it locally and given the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| Opening the place | One `read-run-grain` page of runs and one inventory read of the identity database | Nothing beyond one page |
| Paging, filtering, re-sorting | One `read-run-grain` read each. The count may arrive after the rows | The page size, never the history |
| Typing in the search box | One suggestion read per pause in typing, the one before abandoned | The capabilities in scope, never the history |
| The date picker | One day-count read per month shown. Typing a time or picking a day reads nothing | The days of one month |
| Export | One read per page until the continuation ends | The population the person chose |
| Analyze, Compare | `read-run-grain` over the cohort's runs and calls grains, every page until whole | The cohort the person brushed or pinned |
| A Run document | The console's reads (run, events, output, graph), each once, through its cache; the attempts grain once | The run's records |
| Live follow | One stream, resumed by cursor | The run's events |
| A query | One run of `execute-estate-sql` per execution | What the person runs |
| The SQL agent | Per round: one `ask-model` run, one `describe-sql-statement` per statement, and one probe run per probe the model asks | The rounds until a draft holds |
| A claim, a finding, a save, a package | One run each. A package is kept once, by digest | What it holds |
| A capability's feature spec | One read per capability a document draws, with each provider spec it names, through Maintenance's cache | The capabilities drawn |
| A part's reveal, the side panel's findings | Computed in the page from the declaration and spec already read; no read, no run | The capability's size |
| A fork's strip and fixture run | Computed in the page on each binding change; no read, no run | The capability's size |
| A panel resized | Nothing but the browser's own storage (`ra-panels`), or the investigation's layout for the three of the workspace | Nothing |
| The kept evidence | `scenes.json.gz`, measured when made and recorded in the skill | The design's scenes |

Opening and reading admit no run, start no reader job and poll nothing. A grain read answers a page and a count, never the history.
