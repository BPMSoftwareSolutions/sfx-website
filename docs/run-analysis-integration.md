# Run Analysis in sfx-platform: the integration plan

**As of:** 2026-12-12. **For:** sfx-platform's coding agent.

**The design:** [`designs/run-analysis/`](../designs/run-analysis/README.md) in sfx-website, at the commit of 2026-12-11 that adds this revision of the plan (`git log -1 --format=%H -- docs/run-analysis-integration.md`). The design's last change before it is `f1a2e945`: the fork's fixture run on its synthetic fixture, in the repair dock's world. Its commission is [`sfx-run-analysis.md`](../designs/run-analysis/sfx-run-analysis.md).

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
- 2026-12-11: “the repair scenes look good, roll the dock out everywhere, and make sure the integration documents are updated.”
- 2026-12-11: “make sure that when something runs on its fixture that it gets resolved through a kernel. That's critical because it establishes execution integrity.” And: “make sure every scene that has fixtures holds true to these principles.”
- 2026-12-11, on security: “as well as how to handle PII and PHI in the feature spec, SEJ, and contracts.”
- 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider. That was specified in the design but somehow it's getting lost in translation and not clear enough as a requirement in the integration.”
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
| Recover an uncertain submission (`recover`) | Did it run, and can I attach without running it twice? First: the agent repairs the lost run's source, and it is forked | 18 |
| Explain a regression (`regression`) | What changed, and how much of the slowdown does that change explain? Then: the agent repairs what v13's spec and SEJ disagree on | 21 |
| Prove portability (`portable`) | Can someone else reproduce every row I cite tomorrow? | 9 |

That is 119 steps. A step is a beat of the scene's data (`data/scenes/<id>.json`, `chapters[].beats[]`); `scripts/scene.mjs` counts them the same way, and so does the plan's coverage map ([Coverage](#coverage-every-scene-and-screen-traced-and-proved)), whose counts are the authority. (The plan of 2026-12-11 said 114 and gave `recover` 13 steps, though the scene held 18 at its own commit: the repair chapter that opens it had been added and the count not.)

**What the scenes gained since the plan of 2026-12-10:**

- **A click that reveals a part's spec beside its SEJ,** in every scene that draws a circuit:
  - `invisible`, chapter `whole`: `reveal-step` (`operation:read`) and `reveal-binding` (`slot:sql-database-reader-read`).
  - `agent`, chapter `specify`: `reveal-step` opens the nested execution `exec:8` and clicks `operation:credential-request`; `reveal-binding` clicks `slot:http-exchange-credential-request`; `reveal-back` returns to `exec:root`.
  - `ssms`, chapter `circuit`: `reveal-step` opens `exec:5` and clicks `operation:prepare-credential`; `reveal-binding` clicks `slot:scrape-web-page-prepare-credential`; `reveal-back` returns to `exec:root`.
  - `recover`, chapter `attach`: `prepare-step` (`operation:prepare`) and `platform-binding` (`provider:ScenarioKernel.NodePlatform`) before the connection drops, then `credential-step` (`exec:5`, `operation:prepare-credential`), `credential-binding` (`slot:scrape-web-page-prepare-credential`) and `reveal-back` after it resumes.
- **The regression's bind as an SEJ edit.** `regression` carries `sejWorld`, the source of `generate-executive-financial-report-v13` as the fixture pins it. Its beat `fork/bind` chooses `deepseek-flash` for `operation.3` and carries the edit `{"source":"generate-executive-financial-report-v13","bind":{"step":"operation.3","provider":"deepseek-flash"}}`. The shared strip shows that change, with the spec lines it changes (the providers table now names the new model and the spec it is held to) and the telemetry it changes.
- **The fork's fixture run, through a kernel.** Every fork New run draws (the regression's, from `fork/open` on, and the recover scene's, from `lost/fork`) runs on its fixture before anything is admitted: in the repair dock's world, after the scene's repair chapter has repaired how the source picks its outcome, on the fixture of `data/forks.json` (each call answered as the source run recorded it, or made up for a call it never made), each call resolved through a kernel, ending at the outcome the source run returned (decision 12). The recover scene now opens on the lost run and its first chapter, `repair`, repairs and forks it. The design's check counts 8 fixture runs drawn across the scenes' steps, 21 calls, each naming the kernel that resolved it.
- **The repair agent's dock on every view,** from **Agent** in the top bar (decision 13), and the regression's chapter `repair`, which plays it after the comparison and before the fork, so the fork runs on the repaired source (the recover scene opens with the same chapter on `read-yahoo-financial-statements`, then forks the run with `fork`):

  | Beat | Who | What happens |
  |---|---|---|
  | `ask` | the person | Clicks **Agent** (`top:agent`) beside the comparison. The dock opens on `generate-executive-financial-report-v13` and lists where its spec and its SEJ disagree |
  | `write` | the agent (`by: "repair"`, its own cursor) | Takes the first finding, `outcome-by-status` at `.outcomes.0` (`rp-open:…`): writes the outcome's selection the way the estate picks it, and its proof clears the finding without raising another |
  | `approve` | the person | Approves it (`rp-approve:…`). The edit lands on the SEJ, and the shared strip under the dock shows the selection before and after |
  | `estate` | the person | Opens **Repair across the estate** (`rp-estate`): each rule's counts and a card per pattern that proves |
  | `pattern` | the person | Approves the pattern (`rp-auto:outcome-by-status`): every repair of the rule whose proof holds is applied together; one whose proof fails would stay with the person |
  | `done` | the person | Closes the dock (`rp-close`). The comparison is as it was, the repaired circuit ready to fork |

  The scene now ends here, at 21 steps.
- **Spec findings** on every run circuit's side panel.
- **Every panel resizable:** 12, three by the design's own splitters and nine by the shared one, the repair agent's dock among them (decision 14).

The design's README gives the step counts above and describes the spec beside the circuit and the repair agent. It says twelve panels resize “by the shared splitter”, but its code draws the tree's, the inspector's and the results' splitters as its own (`data-split`), and this plan keeps them so (decision 14). The scene data and `scripts/check.mjs` are the design as it stands, and the counts above are theirs. This plan says how it goes into sfx-platform.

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

   They are test evidence under `docs/run-analysis/design/` (Tests). The fork's fixture (`data/forks.json`) is not among them: it is a fixture, synthetic by rule, and the page serves it (decision 12).
4. **No SQL policy in the browser.** The page composes no SQL to read with. A listing's SQL is the catalogue capability's, and comes back with its answer (decision 5). The page never filters, bounds or rewrites what the person types.
5. **No hidden limits.** The design's rule stands: no mandatory date, implicit owner predicate, hidden `TOP`, sampling, maximum history, fixed comparison count or export ceiling. A page size is a page, and the count is the whole population's.
6. **Invent no reads.**
   - No sfx-api operation.
   - Opening a document, switching tabs, paging, following live and reopening a package admit nothing.
   - Only the person's word admits a run: F5, Parse, Ctrl+I, Submit, a control, Replay, Save and Package.
7. **Ask no model what happened.** A finding is an engineer's or a rule's, with its predicate and the rows it cites. The SQL agent writes queries; it never says what a run did.
8. **Put no words in code, and name no capability, table or column in code.** Every word is in `run-analysis/data/surface.json`. A grain's columns are `grains.json`. An object is what Object Explorer reads.
9. **Change nothing in sfx-website.**
10. **Author nothing.** Run Analysis changes no capability. Its one act that changes a circuit, a fork's binding, is shown as an SEJ edit and admitted as a run (decision 12), never through `author-capability`. Only the repair agent's dock authors: a repair the person approves there is authored through `author-capability`, as the shared plan's decision 6 says (decision 13).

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

- The rail, the bar and the theme are the shell's. The bar's **Agent** (Ctrl J) is the design's top-bar **Agent**, and opens this page's dock (decision 13).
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
- **The kernels on the circuit:** above each provider of the run's circuit and of every nested execution's, the runtime kernel that runs it, wired to it, lit once the run reached its provider (decision 17).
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

***Play recording*** moves the evidence cursor and admits nothing. Choosing a binding, a fork's strip and its fixture run, a click that reveals a part's spec, opening the repair agent's dock, its repairs and proofs, and resizing a panel admit nothing either. A repair or a pattern the person approves in the dock admits `author-capability`, once per capability it changes (decision 13).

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
| The build's | A model binding's contracts (decision 15) | The catalogue | Each model a binding names, with what it takes and answers |
| The build's | A capability's result contract kept whole (decision 15) | The estate's declaration | The schema stored by name and digest, returned by the declaration read |

**N-01, N-04 to N-07, N-10 and N-11 are the identity database's.** The design's register says *Estate* for them. Its own proposed objects (`data/proposed.json`) are objects of the identity database, and sfx-platform's product contract gives runs, evidence, identity and durable conversations to the identity database. So they are made there.

**How they are made.** As every catalogue need is made: from the API catalogue's Consumers view ([the coding agent's plan, decision 14](coding-agent-integration.md#14-the-needs-are-made-from-the-api-catalogues-consumers-view)), with Run Analysis as its second consumer. `api-catalogue/data/consumers/run-analysis.json` is written under the consumer contract from the design's `data/needs.json`:

- its seven scenes are the use cases;
- its needs are N-01 to N-12, with the build's five;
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
| A fork's fixture run, resolved through a kernel, its carrier passed as the estate passes it | `fixtureRunOf` with `{ kernels, kernel, world }`, `fixtureHtmlOf`, `sej/data/kernels.json` | [decision 5](sej-engine-integration.md#5-fixtures-test-the-circuit-virtually) |
| A circuit's spec findings, at their levels | `featureFindingsOf`, `sej/data/sej.json` `feature.rules` | [decision 6](sej-engine-integration.md#6-findings-and-the-repair-agent-on-every-screen) |
| The repair agent's world, dock and estate view | `worldOfCircuits`, `dockViewOf`, `dockHtmlOf`, `estateViewOf`, `estateHtmlOf`, `patternOf`, `stableOf`, `draftOf`, `varsOf`, `wordsOf`, `rid`; `repairPlanOf`; `stripOfSources` and `stripHtmlOf` for what an approval did | decision 6 |
| A classified input read by a model, and its repair | `classified-to-model`, raised by `featureFindingsOf`; the `redact` recipe | [decision 8](sej-engine-integration.md#8-security-classified-data-is-kept-from-models-and-secrets-are-a-persons) |
| Every panel inside a document | `resizable` | [decision 7](sej-engine-integration.md#7-no-frozen-panels) |
| The runtime kernel over each provider of every circuit, and which kernel it is | `kernelOfProvider`, `kernelsOf` (`sej/js/kernels.js`), the console's blueprint layout and drawing, `sej/data/kernels.json` | [decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers) |
| Gherkin and JSON in colour | the painter the engine is given (`paintOf`, decision 2 of this plan) | decision 3 |

The words of the strip, the fixture panel, the linked reveal, the findings and the dock are the engine's, where the shared plan keeps them (Maintenance's surface: `panels.strip`, `panels.feature`, `panels.fixture`, `feature.rules`, `agent.repair`). `run-analysis/data/surface.json` copies none of them. Two sets of words are the page's own and stay in its surface: `newrun.fixtureSynthetic` (the note that the fork's fixture is synthetic) and `newrun.fixtureKernel` (`kernel`, `resolves`, `through`), which the fixture panel reads only where Maintenance's `panels.fixture` keeps no word of its own, so Maintenance's words win.

Of the design's modules, these are not adopted, because the engine does their work:
- `js/scene.js` `worldAt` and `stripAt`, and the strip in `js/player.js`: the scene player's. The scene replay test (Tests) applies a beat's edits with `applySejEdits`, and the page draws the strip in New run (decision 12).
- The design's import of circuit maintenance's `js/splitter.js` in `js/prototype.js`, and its removal of every handle before a redraw: the shell's `resizable` and its redraw rule replace both (decision 14).

What is the page's own, because only a kept run has it:
- **`sejSection`** (the design's `js/views/run.js`): what the clicked part's step held in the run's historical declaration, in colour, with *On this run it answered* and the value the run testified. Where it held no expression, it says so and what the part is instead (`run.lens.sejBy`: a statement, a call, a named transformation, an outcome or a boundary). Where the declaration kept only the start of a binding, it shows it as far as it goes (`run.lens.sejPartial`). The engine's `revealOfDoc` reads a live circuit's document and knows neither the run's answer nor a cut binding, so this stays the page's. It is drawn inside `linkedRevealHtmlOf`, never instead of it.
- **`sourceOfCircuit`** (the same module): the run's capability as a bare SEJ source, read from the declaration the Run document draws: its inputs, a call per operation to its provider, its outcomes picked by the estate (`when: null`). It serves the side panel's findings only. It is not the dock's `sourceOfCircuit(E, D, cap)`, which the engine owns, and the fork no longer uses it: the fork's source is the dock's world's (decision 12).
- **`findingsOf`** (the same module): the side panel's block, the heading `run.specFindings`, each finding of `featureFindingsOf` at its level, or `run.specHolds`.
- **The dock's adapter** (the design's `js/dock.js`, decision 13): the page's world, its state and its handler over the engine's dock. No more than that.
- **The fork's fixture** (the design's `data/forks.json` under `contracts/forks.draft.schema.json`, read by `js/views/newrun.js`, decision 12).

**Reason:** the shared plan's rule is one engine, with no copy in a page's folder. A strip, reveal, fixture run or dock drawn twice would drift from Maintenance's. What a kept run alone holds (its answers, its historical declaration) has no place in the engine, so it stays the page's, small and named.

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
3. **The fixture run.** Under the strip, *Its fixture* (`.nr-fixtures`, `data-t="nr:fixtures"`, labelled `newrun.fixtureOf`) runs the fork on its fixture before anything is admitted, and `fixtureHtmlOf` draws it. It is computed in the page, before Submit, and admits nothing. It is drawn wherever New run holds a fork whose capability is in the dock's world.
   - **Its source is the dock's world's, read whole.** The page takes the capability's source from the dock's repaired world (decision 13: `worldOfCircuits`, with every repair the person approved applied), so each step carries its provider and the carrier its estate binding declares (`requestPath`, with `resultMode: "replace-carrier"` or a `resultPath`; shared plan decision 5). A step is read as the estate declares it, by the shared reader (`sourceOfCircuit`, shared plan decision 5), never mocked around. A call to its port's provider (a platform's dispatch, such as `ScenarioKernel.NodePlatform` for the statements read's `scrape-*` steps) is sent the carrier at its binding's `requestPath` and answers at its `resultPath`. The page keeps no reader of its own.
   - **Outcomes picked by status are repaired before the fork.** A source whose outcome the estate picks by status (`when: null`) carries the `outcome-by-status` finding. The scene's repair chapter plays the dock's `select-by-status` repair (`repairOf`, proved by `proveRepair`, its SEJ before and after in the strip, approved by pattern), and the fork runs on the repaired source. The page writes no selection of its own. Over that source it lays the form's bindings: a step the form binds calls the provider the form names, and every other step keeps the world's. The run passes `world` as the dock's world, so a provider that is a capability there is held to what its SEJ takes.
   - **Its fixture.** The given and the answers are the fork's synthetic fixture, `run-analysis/data/forks.json` `forks[<capability>]`, under `run-analysis/contracts/forks.schema.json`, whose entry is `sej/contracts/sej-source.schema.json`'s `examples` item. An entry is `{ run, answered, fixture }`: `fixture` the engine's `examples` item, `run` the source run whose evidence recorded the answers, `answered` each answer's provenance by step. **The mocks are data, verbatim.** A call the source run made is answered as its evidence recorded it (`recorded`); its `status` is the status the call answered (a capability's returned outcome, such as `RETURNED`), never the call's execution status. **The execution status never overwrites an answer.** A call's execution status (completed, failed, refused) is evidence about the call, drawn beside its answer in *Each call* (`data-t="nr:testimony"`, `newrun.testimony`, each step's testified status and its answer's provenance), never written into it. **A call the source run never made** (or made and got no answer from, such as a call the lease refused) is answered by the fork's own fixture data, holding its provider's answer contract and marked `made-up` (`newrun.answered`). A capability with no entry in `forks.json` runs on the source run's input with no answers, and is drawn caught at its first call. The note `newrun.fixtureSynthetic` (`data-t="nr:synthetic"`, glyph `flask`) says the values are synthetic, that no provider is called and that no run is admitted.
   - **Its kernel.** `kernels` is `sej/data/kernels.json`. The run's kernel is the one the form pins (`nr:kernel:<tab>`, matched by a kernel's id or its word, case aside); else the kernel named by the profile of the first step's provider that `kernels.json` profiles; else the engine's default, the first of `kernels`. Every call is resolved through a kernel: by its profile's kernel, entry and digest where `kernels.json` profiles the provider, else by the run's kernel through the generic capability invocation. `fixtureHtmlOf` is given `kernels.kernels` and draws the run's kernel and each call's resolution. For the report's fork no provider has a profile, so every call goes through the run's kernel's generic capability invocation.
   - **What it expects.** The fixture is a real execution through the kernel with only the providers' answers mocked, and it holds only at a declared outcome: the one the source run's evidence testifies it returned (`outcome.variant`, where the source declares it), else the `expect` `forks.json` names (`{ outcome }`, required by the engine's contract). **Every fork fixture names `expect.outcome`**, the outcome its source run returned; where that run returned no declared outcome (the lost statements read ended at the lease's `LEASE_HELD` refusal), the outcome the retried run is to reach (`RETURNED`). A run caught off a contract, or that ends at no outcome, never holds and is drawn as a failure; testing takes no refusal as a pass. A case that must fail is a failure outcome the capability declares and its SEJ selects, and the fixture expects it.
   - **What it draws truthfully.** Each request is held to its provider's contract, each mocked answer to what the provider answers, the outcome against the one expected; every request whose provider declares a contract holds it. Two things are drawn as absent, because the data has none:
     - a binding to a model that is not a capability in the world (`gpt-5-mini` before the bind, `deepseek-flash` after it, for `operation.3`) declares no contract for what it takes (`panels.fixture.noContract`);
     - no source in the world declares an answer contract (`panels.fixture.noAnswer` on every call), because the estate keeps only the result contract's name (`then.contract`, such as `generate-executive-financial-report-v13-result.v1`), never its schema.

     Both are needs on the backend, recorded in the request of step 1 (decision 15), never defects of the page: the page draws them as the engine words them and passes the run.
4. **Admission.** Submit admits the run through `POST /runs` with `pins.bindings` (decision 6). No capability is authored.

**Reason:** the owner's rule that every step that builds or updates a circuit shows its SEJ transformation has no exception, and a bind is one. The owner, 2026-12-11: “We also need to ensure that the fixture runs are real executions through the kernel with data mocks. This strategy is to be applied in testing the API catalogue and the estate database capabilities. We should never get a refusal in testing mocks.” The fixture run tests the fork's payloads against its providers' contracts before anything runs for real, and the owner: “make sure that when something runs on its fixture that it gets resolved through a kernel.” Its source is the dock's world's so that a promoted composition's calls pass the carrier as the estate does, and so that a repair the person approved is the source the fork runs. A fixture holds synthetic values only (shared plan decision 8), so the page serves `forks.json` as the fork's fixture, as the design does.

### 13. The repair agent's dock

The page has the repair agent's dock on every view: the engine's dock module (shared plan decision 6), given the page's world, state and words by an adapter, `run-analysis/js/dock.js`, the design's `js/dock.js`.

**The button.** **Agent** (the sparkle, `agent.repair.open`, titled `agent.repair.panel`) is in the top bar on every view, pressed while the dock is open (`data-t="top:agent"`, the command `{ repair: { open: "toggle" } }`). In sfx-platform the top bar is the shell's bar (decision 1), so the button is the shell's **Agent** (Ctrl J), and the page draws none of its own in the connection strip. While this page is open, that button toggles this page's dock, and the shell's own dock container stays empty, so there is one dock. Whether the dock is open is the shell's, kept as the person moves between places.

**The panel.** The dock is drawn beside the workspace's body, never over it: the page wraps `.ra-body` and the dock in `.ra-stage` (a row: the body takes the rest, the dock its width), and the dock is `<aside class="ag-dock rp-dock">`, `is-estate` on the estate view. It is the declared panel `agent` in `look.json` `panels`: `.ag-dock`, edge `left`, `--dock-w`, 240 to 900 px, first 340 (decision 14). Under the dock's list, the shared strip shows what the last approval did to the first capability it touched, before and after (`data-t="rp-strip"`, `stripOfSources`, `stripHtmlOf`).

**Its world** (`repairWorldOf`): every circuit the page has read that has a kept feature spec, each as its SEJ source with its spec, made once by `worldOfCircuits(circuits, { features, D })`; then every edit of every repair the person approved, applied with `applySejEdits`. The circuits are the declarations the page draws (decision 4), and the specs are the FEATURE definitions it reads (decision 5). The same world is what a fork's fixture run takes its source from and holds its providers to (decision 12).

**The capability it opens on** is the one the open document shows: the one the person visited or inspected in the dock, if any; else a Run document's run's capability, a Compare document's last run's, or New run's capability (its form's, else its source run's). With none, it opens on nothing until a document shows one.

**The commands the adapter handles**, each `{ repair: … }` through the page's own `step`:

| Command | What it does |
|---|---|
| `open` (`true`, `false` or `"toggle"`) | Opens or closes the dock. Closing clears the estate view, the visited capability and the last strip |
| `estate` | Opens **Repair across the estate** over the world (`estateViewOf`, `estateHtmlOf`, the plan `repairPlanOf`): each rule's counts, a card per pattern that proves, the queue, what was learned; a rule all repaired keeps its row (`rp-done:<rule>`) |
| `visit`, `inspect` | Opens the dock on that capability |
| `start` | The agent writes the repair (`rp-open:<id>`): it is drawn with its proof, as proved |
| `approve` | Applies one repair's edits (`rp-approve:<id>`). Where the repair has no edits, the words only a person can give: what the person typed in `rp-<id>`, else the draft (`draftOf`), written by `wordsOf` |
| `approveRule` | Applies every proved repair of that rule on the open capability |
| `auto` | Approves a pattern (`rp-auto:<rule>`): every repair of the rule whose proof holds (`patternOf`), across the world; one whose proof fails stays with the person. Counted in `done` |
| `pilot` | The same, only where the pattern is stable (`stableOf`), and puts the rule on autopilot: its digest kept as cards |
| `pause` | Takes a rule off autopilot |

Each approval keeps a learned example (its rule, its values from `varsOf`, its edits, its words, by `person`). The adapter offers no structural fixes (no `circuit` given), so `fix` is not one of its commands. The page has no repair view of its own besides the dock.

**Authoring.** In the design an approval changes the world in the page. In sfx-platform it does that at once, as the design does, and admits `author-capability` with the approved edits, once per capability they change, as every approval in the dock is authored (shared plan decision 6). This page authors nothing else.

**The agent's beats.** A scene beat with `by: "repair"` is the agent's: the scene replay drives it through the same `step`, and the page draws the agent's cursor (`.ghost.is-agent`, the shared look) for it, as the shared plan's dock does its work on the page's own screens.

**Reason:** the owner wants the agent “on any screen”, and: “roll the dock out everywhere”. One module with the page's adapter keeps this dock the same as every other page's. One Agent button, the shell's, keeps one dock where the design has one.

### 14. No frozen panels

Every panel is resizable. There are 12:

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
| The repair agent's dock | `.ag-dock` | left | `--dock-w` | 240, 900, 340 | `resizable` |
| The calendar | `.dtp-cal` | right | `--dtp-cal` | 260, 520, 300 | `resizable` |

- **The nine declared** (eight inside documents, and the dock beside them) are `look.json` `panels`, under `sej/contracts/panels.schema.json`. They are read from the data, never typed. After every redraw the page calls `resizable(root, [panel], { key: 'ra-panels', words })` for each, with the handle's title `shell.panel.handle` filled with the panel's name from `shell.panel.names`, and `shell.panel.collapsed`. Their sizes are kept in the browser. The page's keys yield to a focused `.split-handle`, so its arrows and Enter are the handle's.
- **The three of the workspace** stay the page's own, in the page's state (`look.json` `layout`, with `layout.min`; the results' bounds are the design's `app.js` `layoutOf`). The layout is part of what an investigation keeps and a deep link restores (decision 8), so these sizes go with the investigation and not the browser.
- **The stylesheet sizes each declared panel only through its variable**, and no rule fixes its width or height, as the design's `run-analysis.css` does.

**Reason:** “the UI should never have frozen panels or frozen sidebars that the user can't resize.” The design declares the nine as data for the shared splitter, and keeps the three in the layout an investigation saves.

### 15. Two contracts the fixture run draws as absent are needs on the backend

The fork's fixture run (decision 12) draws two absences truthfully. Neither is the page's to fill, and neither stops the run:

| What the run draws | Why | The need | Lands in |
|---|---|---|---|
| A model binding that is not a capability (`deepseek-flash`, `gpt-5-mini`) declares no contract for what it takes | A model bound to an operation is a provider the world holds no SEJ for, so nothing says what it takes | Each model a binding can name is offered with the contract of what it takes and what it answers | The catalogue: the model bindings N-09 pins, each with its two contracts |
| No source declares a contract for what it answers | The estate keeps a capability's result contract by name only (`then.contract`), never its schema | The estate keeps each capability's result contract whole, by name and digest, and the page's declaration read returns it | The estate's declaration, stored as the catalogue authors it |

Each is one of the build's rows in decision 9, and a row of the backend request of step 1. When either is served, the fixture run holds the request or the answer to it with no change to the page: the engine already holds every contract the world declares.

**Reason:** the shared rule is that what the backend can't do yet is a need, never a defect or a refusal. The design draws both absences in the engine's words, and the page draws them the same way.

### 16. Classified data, where this page touches it

- **The fork's fixture holds synthetic values only.** `forks.json` holds no personal data (its contract says so), and New run says so above the run (`newrun.fixtureSynthetic`).
- **A classified input sent to a model is a finding here too.** The side panel's findings (decision 11) and the dock raise every finding `featureFindingsOf` raises, `classified-to-model` among them, at its level. On this page a finding stops nothing (decision 11), and its repair is the dock's `redact` recipe, approved by the person (shared plan decision 8).
- **No scene ends with a classified input reaching a model unredacted.** The scene replay holds it (Tests).

**Reason:** the owner: “how to handle PII and PHI in the feature spec, SEJ, and contracts.” The design touches it in its fixture and its findings, and nowhere else, so this plan adds nothing beyond them.

### 17. Every circuit stands its runtime kernels over its providers

Every circuit the page draws stands, above each provider, the runtime kernel that runs it, wired to it, as the shared plan's [decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers) draws it: the kernel's language mark, *Runtime kernel*, its word, its runtime and how many providers it runs, in a row of its own above the providers; and on each provider, its kernel's mark in the corner. No circuit on the page is drawn without them.

| Where | The circuit | Its run's kernel |
|---|---|---|
| The Run document | The run's circuit, and each nested execution's as the person steps into it | The first of `kernels` (Node): the estate's runs execute on `ScenarioKernel.NodePlatform`. Once the platform records a run's kernel in its evidence (N-02), that kernel |
| New run | The circuit beside the request preview | The kernel the form pins (`nr:kernel:<tab>`), else the one its providers' profiles name, else the first of `kernels`: the same kernel the fork's fixture run is resolved through (decision 12) |
| New run, under it | The fork's fixture run | The same kernel, named in the run and on each call (decision 12) |

- **Which kernel.** `kernelOfProvider(kernels, provider, run)` for each provider, with `kernels` from `kernelsOf` over `sej/data/kernels.json`. The estate's capabilities have no provider profiles today, so their providers stand under Node; a profiled provider stands under its own kernel.
- **Lit from the evidence.** The Run document lights a kernel once the run's evidence shows a step reached one of the providers it runs, and leaves it lit (the design's `lightsOfExec(I, ex, c, upTo, kernels)`). The transport's cursor lights it in step with the provider.
- **A click.** A click on a kernel opens the lens like any part. It holds no expression, so `sejSection` says so, and the lens names the kernel, its runtime and the providers it runs.

**Proved** by the plan's coverage map ([Coverage](#coverage-every-scene-and-screen-traced-and-proved)): every capture of a screen on a surface that draws circuits records each provider the drawing has, the kernel it is wired to, how that kernel runs it and its wires to a kernel, and the verifier holds every one to this rule. The plan is not complete while a provider stands under no kernel, under another kernel than the rule gives it, or under more than one.

**Reason:** the owner, 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.” A run's circuit is where an engineer reads what ran, and what ran each provider is its kernel.

## Step 1: the governing documents, in sfx-platform

In sfx-platform, only `docs/sla/` governs. Correct these first:

1. **`docs/sla/product-contract.md`:**
   - In the row *One shell*, the places gain `run-analysis`.
   - After the row *The coding agent*, add this row, as written:

     ```
     | Run analysis | Every run the platform kept, read the way an engineer reads a database, at `/circuit/run-analysis` in both clients: every grain listed from the whole identity database with exact counts, a run on its circuit with its evidence down to a source row, a claim held to its rows, SQL with sessions, transactions, plans and an agent whose drafts a harness checks, runs started, forked and recovered, analysis and comparison, and investigations and evidence packages kept and reproduced. It reads only by route, admits only on the person's word, asks no model what happened, and draws its runs and evidence with the same drawing and evidence model as Explorer and Maintenance, and its SQL with the API catalogue's one workspace. Every circuit it draws reveals a clicked part's feature spec beside its SEJ and raises the spec's findings, a fork's binding is shown as an SEJ edit and run on a synthetic fixture with every provider mocked and every call resolved through a kernel before it is admitted, the repair agent's dock is on every view, all with the shared SEJ engine (`live-circuit/circuit/sej/`), and no panel is frozen | SFX platform build; its reads, commands, stores and kernel records are the API host's, the identity database's and the kernel's | The design's seven scenes replay against the page's step (`run-analysis/scenes.test.mjs`), and each is done against the real database by the owner (Live verification) |
     ```
2. **`AGENTS.md`:** after the coding agent bullet, add:

   > Run analysis (`/circuit/run-analysis`) reads every kept run the way an engineer reads a database. Its SQL is the API catalogue's one workspace (`live-circuit/circuit/sql/`), and its run views are Maintenance's drawing and the console's evidence model. Its spec reveals, findings, strips, fixture runs, the repair agent's dock and splitters are the shared SEJ engine's (`live-circuit/circuit/sej/`); the page keeps only the dock's adapter. None of these is built twice. Read the run analysis skill before working on it.
3. **`docs/implementation-skills/run-analysis/README.md`:** write it as sfx-platform's own guide, naming no sfx-website path. It holds this plan's decisions, the reads and admissions, the files and the tests. Add its row to `docs/implementation-skills/README.md`.
4. **`docs/maintenance/README.md`, *SQL, the way SSMS works it*:** add “The workspace is shared (`live-circuit/circuit/sql/`): Run analysis opens it on the identity database. Sessions, transactions, plans, Parse through `describe-sql-statement`, and the SQL agent are the workspace's, in both places.”
5. **`docs/request-run-analysis-backends-2026-12-10.md`:** a dated request, written as `request-coding-agent-backends-2026-12-08.md` is. It holds decision 9's table, each need's request, answer and evidence from the design's register, and the build's five additions.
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
                                    package and authoring-session, the answers its reads give; forks, whose
                                    entry is sej/contracts/sej-source.schema.json's examples item. look's
                                    `panels` refers to sej/contracts/panels.schema.json, and commands keeps `builds`
    data/
      surface.json  look.json  commands.json  grains.json  claims.json  forks.json
    js/
      app.js                        the state and the one step (the design's app.js, control.js, time.js)
      page.js                       the controller: mounts, reads, admits, keys, addresses
      dock.js                       the dock's adapter: the world, the state, the handler (decision 13)
      views/                        explorer, run, claim, session, newrun, analyze, compare, package, tree, inspector;
                                    run.js holds sejSection, sourceOfCircuit and findingsOf, newrun.js the fork's
                                    strip and fixture run (decisions 10 to 12)
      runs.js  claims.js  when.js   the grain model, the claim rules and the picker's arithmetic, over the reads' answers
    scenes.test.mjs  contracts.test.mjs  guard.test.mjs  reveal.test.mjs  dock.test.mjs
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
                                    `sej` edits and `by`; the agent's recorded rounds; never served
  scene.schema.json                 the design's scene contract, which the kept scenes hold to; its `sejWorld` and
                                    `sej` refer to sej/contracts/sej-source and sej-edit
```

The design's other contracts (story, voice, fixture, captured session, objects, proposed, needs, SQL vectors and the recorded agent) belong to its review page, its narration and its synthetic world. None of them is adopted.

`run-analysis.css` copies the design's palette under its scope, and `run-analysis/js/views/run.js` draws the circuit by calling Maintenance's module. Nothing is copied from Explorer, Maintenance or `sej/`: their modules are imported. The page adds no file to `sej/` and changes none there.

## Everything the design draws

Build every item. Each is in the design's data and views. Its README describes all but what the design added on 2026-12-10, 2026-12-11 and 2026-12-12, which this plan describes (decisions 10 to 17).

**The workspace:**

- The connection strip, with the database, server, engine, session, transaction state, display zone, capture time, rows returned and completeness.
- Document tabs: persistent, each with its glyph; a tab's executed text kept apart from later edits.
- The command bar and the palette.
- The object tree: the identity database's schemas and objects, and the person's investigations.
- The inspector, collapsible.
- Panes that can be maximized, split, resized by named splitters, and restored; a narrow width switching between the same panes.
- Every panel inside a document resizable by the shared splitter: dragged, moved by the arrow keys, hidden and brought back by a double click or Enter, its size kept (decision 14).
- **Agent** in the top bar on every view, and the repair agent's dock beside the workspace's body, on the capability the open document shows: its findings with the agent's repairs and proofs, words drafted where only a person can give them, the strip of what an approval did, **Repair across the estate** with its pattern cards, autopilot and its digest (decision 13).

**SEJ and the feature spec** (decisions 10 to 12):

- On every circuit, the root's, every nested execution's and New run's, the runtime kernel that runs each provider stands above it, wired to it, with its language's mark, and lit once the run reached its provider (decision 17).
- On every circuit, the root's and every nested execution's, a click on any part reveals its SEJ, or what it is instead, beside its piece of the feature spec, with the provider's own spec a click away.
- The spec findings in every circuit's side panel, or that the spec and the SEJ agree.
- In New run, a fork's binding drawn as the shared strip: the step's provider before and after, the spec lines and the telemetry it changes.
- Under it, the fork's fixture run, every provider mocked, before Submit: on its synthetic fixture, said to be synthetic, in the dock's world, the run's kernel and each call's resolution drawn, and a missing contract drawn as missing (decisions 12 and 15).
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

## Coverage: every scene and screen, traced and proved

The owner, 2026-12-12: “There needs to be a clear mapping in the documentation that captures all design scenes and screens, and how they need to be integrated in sfx-platform with complete traceability and validation in a data-driven approach (JSON schema and contracts) so that when the sfx-platform agent is done with a specific integration plan, it can validate that all scenes and screens are covered (leveraging screenshots, logs, contracts, css, etc.).”

This plan's coverage map names every scene of Run Analysis, with every chapter, beat and hook, the screens they end on, the captures each screen needs (both apps and both themes at 1600 × 1000, and each scene's last screen at a narrow width), the panels the page declares, and the contracts and stylesheet taken from the design, each by id and digest. It is generated from the design's data, so its counts are the design's. sfx-website's [`docs/integration/`](integration/README.md) holds its contracts, the tool that makes it and the verifier. The folder, the contracts, the gate and the capture tool are the shared engine plan's (its coverage section).

1. **Adopt the map** with the design, as `docs/coverage/run-analysis.json`.
2. **Write the evidence as each step lands,** with `SFX_COVERAGE=run-analysis`:
   - `run-analysis/scenes.test.mjs` (Tests 2) writes each beat: held, every hook found on the screen the state before it draws, the view data's digest;
   - `run-analysis/contracts.test.mjs` (Tests 1) writes each adopted contract held;
   - the capture tool shoots every capture, and each declared panel on the first capture that draws it (the three of the workspace are the page's own layout, decision 14, and are walked as the plan says);
   - the stylesheet check writes the design's `run-analysis.css` carried in the page's, value for value (decision 2).
3. **Run the gate** before you hand the plan back: `node tools/coverage/coverage.mjs run-analysis`. It exits 0 only when every item of the map is evidenced. Paste its last lines into `docs/run-analysis/README.md` (step 1).

<!-- coverage:begin: written by docs/integration/scripts/coverage.mjs from docs/integration/plans/run-analysis.json and the designs' data. Do not edit it by hand: run the tool. -->

**The map:** [`docs/integration/coverage/run-analysis.json`](integration/coverage/run-analysis.json), held to [its contract](integration/contracts/coverage.draft.schema.json). Map digest `sha256:3f0486848e2e77ff0350b1e0c1ac2ac1c941de137b9aa94268df58b6dea4e2a5`. Every count here is the map's, read from the designs' data; where other prose in this plan gives a different number, the map is right.

| Design | Plays on | Replayed by | Scenes | Screens | Beats | With SEJ edits | The agent's | Hooks |
|---|---|---|---|---|---|---|---|---|
| `run-analysis` | Run analysis, a place of the shell (`/circuit/run-analysis`) | `live-circuit/circuit/run-analysis/scenes.test.mjs` | 7 | 32 | 119 | 1 | 2 | 138 |
| **All** | | | 7 | 32 | 119 | 1 | 2 | 138 |

**Every scene, and the screens it ends its chapters on, in order.** A scene's screen is reached by replaying the scene through that chapter's last beat.

| Scene | Screens (chapters) | Beats | With SEJ edits | The agent's |
|---|---|---|---|---|
| `run-analysis/agent`: Follow the authoring agent | `record` · `specify` · `ended` · `execution` | 16 | 0 | 0 |
| `run-analysis/blocker`: Challenge the blocker | `claim` · `lock` · `earlier` · `cited` | 14 | 0 | 0 |
| `run-analysis/invisible`: Find the invisible run | `mine` · `instant` · `pages` · `counted` · `whole` | 19 | 0 | 0 |
| `run-analysis/portable`: Prove portability | `packed` · `fresh` · `both` | 9 | 0 | 0 |
| `run-analysis/recover`: Recover an uncertain submission | `repair` · `lost` · `found` · `attach` · `refused` | 18 | 0 | 1 |
| `run-analysis/regression`: Explain a regression | `where` · `aligned` · `repair` · `fork` · `left` | 21 | 1 | 1 |
| `run-analysis/ssms`: Work like SSMS | `object` · `repair` · `query` · `sessions` · `transaction` · `circuit` | 22 | 0 | 0 |

**The experience contract, upstream of every beat** ([the rule](scenario-driven-architecture.md)). `run-analysis` holds no experience contract: 119 beats name no scenario, and the map counts it as owing one. A design that owes one is brought under the rule in the piece of work that next changes its scenes, and is never the pattern for a new one.

**The surfaces, and the panels each declares.** Every panel is drawn with its handle and sized by its variable alone.

| Surface | Address | Drawn by | Look | Panels (variable) | Screens |
|---|---|---|---|---|---|
| Run analysis, a place of the shell | `/circuit/run-analysis` | `live-circuit/circuit/run-analysis.html` | `live-circuit/circuit/run-analysis.css` | `cx-side` (`--cx-side`) · `circuit` (`--cx-h`) · `waterfall-labels` (`--wf-label`) · `sql-agent` (`--sq-agent`) · `newrun-preview` (`--nr-side`) · `newrun-circuit` (`--nr-circuit`) · `session-authoring` (`--ses-auth`) · `agent` (`--dock-w`) · `calendar` (`--dtp-cal`) | 32 |

**The captures.** every screen: the web app and the desktop app, Dark and Light, 1600 × 1000. each scene's last screen: the web app, Dark and Light, 390 × 844. 142 captures in all.

**The runtime kernels in every circuit** ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). On *Run analysis, a place of the shell*, every provider a circuit draws stands under the runtime kernel that runs it, wired to it once. The kernels are Node (Node 20.19.0), .NET (.NET 10.0.6), Java (Java 21.0.12), Python (Python 3.12.10), from `circuit-maintenance/data/kernels.json` at `sha256:df6db8e4a400989bc9e96c5a9d0f1deab929acabbd92fa7d47ca6ee31173a7d7`. 4 providers have a profile that names their kernel (`triage-ticket` on Node, `invoice-late-fee` on .NET, `stock-reorder` on Java, `earnings-quality` on Python), and a provider whose port declares its entries' language is profiled by it. Every other provider stands under the run's own kernel through the generic capability invocation: Node when the run names none. Every capture of a screen on these surfaces (142 of them) records each provider it draws, the kernel it stands under, how, and its wires to a kernel. The verifier holds each provider to this rule, and each surface to at least one capture that draws one.

**Taken from the designs.** Contracts: `run-analysis`: `surface`, `look`, `commands`, `grains`, `claims`, `forks`, `scene`. Stylesheets: `run-analysis`: `styles/run-analysis.css`. Each is in the map with the digest it was taken at.

<!-- coverage:end -->

## Tests

All of these are driven by the contracts, the data and the kept evidence. None types an expected word, value, selector or count.

1. **`run-analysis/contracts.test.mjs`**:
   - every file is registered once;
   - every served file is in `web-assets.mjs`, and no kept evidence is;
   - every document holds its contract.
2. **`run-analysis/scenes.test.mjs`** replays the seven scenes, every step of each (119, the coverage map's count), the way `api-catalogue/scenes.test.mjs` replays the catalogue's.
   - The person's acts go through the page's own `step`, each one held to the screen the state before it draws.
   - Each read a step makes is answered from the design's answer kept for that step in `scenes.json.gz`.
   - Where a scene admits, the replay takes the design's answer, and the page admits the command instead.
   - Each scene ends where the design says, and every word it draws is in `surface.json` or the engine's words.
   - **The edits.** A step that acts on a target `commands.json` `builds` names carries `sej` edits. They apply with `applySejEdits` to the scene's `sejWorld` (each held to `sej-source`), and New run draws the engine's strip of them, with a spec line where the source carries its spec. A step that carries none draws no strip. A binding chosen on the screen is the binding its edit makes.
   - **The reveal.** Every scene that draws a circuit has a step whose click on a part reveals its SEJ inside `linkedRevealHtmlOf`, beside its spec where the capability has one, and in colour where a circuit it draws holds an expression. Every circuit drawn of a capability with a spec has its findings in the side panel. A bound fork draws its fixture run.
   - **The agent's beats.** A beat with `by: "repair"` goes through the same `step` and draws the agent's cursor.
   - **Kernels in every circuit.** Every circuit any step draws (the run's, each nested execution's, New run's) stands above each provider the kernel `kernelOfProvider` names for it, wired to it and drawn with its mark, and a kernel is lit once the evidence reached one of its providers (decision 17).
   - **Fixtures through a kernel.** Every fixture run any step draws names a kernel of `sej/data/kernels.json`, each call names the kernel that resolved it, it ends at the declared outcome it expects (`data-holds="true"`), and the step draws `nr:synthetic`.
   - **Classified data.** No scene ends with a `pii` or `phi` input of a source in its world read by a model step outside `sha256` or `redact` (`classified-to-model`).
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
8. **The shared plan's `sej.test.mjs`** holds the page's nine declared panels: each is drawn by a view, and `run-analysis.css` sizes it only by its variable.
9. **`run-analysis/dock.test.mjs`**, the design's check's `dock` section, over every step of every scene and over every view of the design's word sweep (`scripts/words.mjs` `SWEEP`, the dock opened on each):
   - each repair the dock draws for a finding that stands is `repairOf`'s, its JSON in colour, and each proof drawn (`data-proof`) is `proveRepair`'s;
   - every repair approved as a pattern (`rp-auto:`, `rp-pilot:`) clears its finding, and none whose proof fails is applied;
   - autopilot is offered only on a stable pattern (`stableOf`);
   - `look.json` `panels` declares `.ag-dock`, and every view draws `top:agent` and, when open, the dock.

## Order of work

0. **The shared SEJ engine first,** by [its plan](sej-engine-integration.md), once, before anything here. This plan's work starts when `sej.test.mjs` passes and Maintenance draws with `sej/`.
1. **The governing documents** (step 1).
2. **The place and the page's data.**
   - The place in the shell, the page mounted with its layout, the contracts and data.
   - SQL's modules moved to `sql/`.
   - `scenes.json.gz` made from the design.

   Tests 1, 4, 5 and 8 pass, and Explorer's and the API catalogue's tests still pass.
3. **The documents, from the kept evidence.** Explorer, Run, Check a claim, SQL Studio with the agent, Agent session, New run, Analyze, Compare and Evidence package, with the reveal, the findings, the fork's strip and fixture run, the dock, the panels and the kernels over every circuit's providers (decisions 10 to 17). Tests 2, 3, 7 and 9 pass.

   **This is the first thing the owner sees.** Answer the reads from the kept scenes inside an inspection browser only, as sfx-platform's live-app inspection skill describes. Tell the owner as soon as it can be seen, with the addresses of each scene's opening document in both apps, and carry on. Your walk:
   - both themes;
   - 1600 × 1000 and a narrow width;
   - every document;
   - the keys;
   - a deep link reopened;
   - on a Run document, a click on a step and on its binding, root and nested: the spec beside the SEJ, and the findings in the side panel;
   - in New run, a fork's binding changed: the strip with its spec and telemetry lines, and the fixture run under it, saying it is synthetic, naming its kernel and each call's resolution;
   - **Agent** on every view, the dock on the open document's capability, a repair written and approved with its strip, **Repair across the estate** and a pattern approved, then the dock closed: the regression scene's `repair` chapter;
   - each of the twelve panels dragged, hidden and brought back, and its size kept after a reload.

   What the owner sees first, before the other documents are finished: the Run document of the `invisible` scene's run with a step clicked, its spec beside its SEJ. Next, the regression's Compare with **Agent** pressed: the dock on v13, its outcome-by-status repair with its proof. Say so as each stands, then carry on.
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
   - Before Submit, the fork's fixture run says its values are synthetic, names the kernel that resolved it and each call's resolution, shows each request held to its provider's contract, each answer mocked, and the model binding's missing contract drawn as missing, and admits nothing.
   - Run it, and compare.
   - What that change explains and what it doesn't are said apart.
   - Press **Agent** on the comparison. Approve v13's outcome-by-status repair after watching the agent write it and its proof clear the finding; open **Repair across the estate** and approve the pattern. Each approval is authored through `author-capability`, once per capability. Close the dock, with nothing left open.
5. **Challenge the blocker.** Paste a model's blocker statement and hold each proposition to the lease, database, provider and capture lines. Each finding is kept with its rows.
6. **Follow the authoring agent.** Open an authoring session from the dividend authoring, follow each round to its run, and see where authoring ended and whether anything executed.
7. **Prove portability.** Package the investigation, open the link in a fresh workspace, and see the digest verified, every cited row reproduced or marked changed, and a query rerun with both observations kept.
8. **On every circuit the scenes open,** root and nested: click a step and its binding, and see the spec beside the SEJ, with what the run answered; read the side panel's findings; open the repair agent's dock on that capability; drag, hide and bring back each panel, and reload to see its size kept.

**Who:** the owner. You admit no run. Your walks use the kept scenes and reads only.

## Done

Every item below holds:

- Everything in [Everything the design draws](#everything-the-design-draws) is drawn, in both apps and both themes, from real reads.
- The coverage gate (`node tools/coverage/coverage.mjs run-analysis`) finds every item of this plan's map evidenced: every beat of the seven scenes held with its hooks found, every capture shot with its console clean and nothing admitted, every panel, contract and stylesheet.
- Explorer, Maintenance and the API catalogue do everything they did at `f310649`. The API catalogue also has what decision 3 adds.
- Tests 1 to 9 pass, and the shared plan's `sej.test.mjs` still passes.
- The page imports `sej/` for every strip, reveal, fixture run, finding, dock and splitter, and keeps no copy: of the dock, only its adapter (decisions 10 and 13).
- Every circuit the page draws stands the runtime kernel that runs each provider above it, wired to it (decision 17).
- Every fixture run the page draws resolves through a kernel, on synthetic values, with its source from the dock's world.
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
| A fork's strip and fixture run | Computed in the page on each binding change, on the dock's world and `forks.json`; a kernel's resolution is read from `kernels.json`, never run; no read, no run | The capability's size |
| The dock's world | Made once from the circuits and specs already read (`worldOfCircuits`), then each approved repair's edits applied in the page; no read | The circuits the page has read |
| The dock on one capability, and the estate view | Findings, repairs, proofs and the plan computed when it opens; no read, no run | The capabilities in the world |
| An approved repair or pattern | One `author-capability` admission per capability it changes | The capabilities repaired |
| A panel resized | Nothing but the browser's own storage (`ra-panels`), or the investigation's layout for the three of the workspace | Nothing |
| The kept evidence | `scenes.json.gz`, measured when made and recorded in the skill | The design's scenes |

Opening and reading admit no run, start no reader job and poll nothing. A grain read answers a page and a count, never the history.
