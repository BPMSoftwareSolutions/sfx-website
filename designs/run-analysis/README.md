# Run analysis (design)

Every run the platform kept, read the way an engineer reads a database. Find any run by anyone, follow it on its circuit, hold a claim to its rows, write the SQL yourself, recover a lost submission, explain a regression, and hand the evidence to someone who wasn't there. Nothing here asks a model what happened. The commission is [sfx-run-analysis.md](sfx-run-analysis.md).

A design, under [AGENTS.md rule 7](../../AGENTS.md): it draws what should be and demonstrates it by simulation. It calls no model, admits no run and touches nothing outside this folder. What the backend can't do yet is drawn working and recorded as a need ([data/needs.json](data/needs.json)), never left out.

**Cost.** One page load reads `bundle.json` (about 760 KB: circuit maintenance's circuits at 494 KB, read where they are kept; the identity database's catalog at 103 KB; the words at 43 KB; the scenes at 29 KB; the grains, needs, story, proposed objects, fixture seed, claim rules, commands and captured session at 3 to 12 KB each) and the app's icon sprite. The page builds its world from the fixture's seed in about 0.5 s: 4,359 runs, 1,050 sessions and about 51,000 rows across 18 tables. The SQL engine loads those tables in about 40 ms, the first time a query runs, and adds rows as the clock moves. A click is one `step` and one redraw. Replaying a whole scene in Node takes about 0.2 s, so stepping back recomputes from the start. Nothing is written, and nothing grows with use but the page's own memory.

## Run it

```
node designs/run-analysis/scripts/serve.mjs                       serves on http://127.0.0.1:4194
  http://127.0.0.1:4194/designs/run-analysis/                     the review page
  http://127.0.0.1:4194/designs/run-analysis/prototype.html       the workspace
  http://127.0.0.1:4194/designs/run-analysis/prototype.html?scene=regression     a scene, played
     &at=<step> &play=0 &theme=light|dark &narrow=1

node designs/run-analysis/scripts/check.mjs                       every check (about 75 s); --only glyphs,words reruns what a fix touched
node designs/run-analysis/scripts/scene.mjs                       every scene held, step by step
node designs/run-analysis/scripts/scene.mjs regression --at 5 --text      what the screen shows before step 5
node designs/run-analysis/scripts/speech.mjs                      the narration measured as it is heard
node designs/run-analysis/scripts/words.mjs                       the words the pages read that data/surface.json lacks
node designs/run-analysis/scripts/sql-check.mjs                   the T-SQL engine against its vectors
node designs/run-analysis/scripts/look.mjs <out-dir> --only review        screenshots as a person sees them (a walk, not a check)
node designs/run-analysis/scripts/objects-read.mjs                reads the identity database's catalog again (az login; metadata only)
node designs/run-analysis/scripts/session-read.mjs --check        whether the captured agent session is what a capture gives now
```

Every script says how it is used at its top. The server, the look and the checks start nothing they don't stop.

## The scenes

Each scene starts with the engineer's question, works only through controls the screen draws (`scripts/scene.mjs` refuses a step that names a part the screen doesn't offer), and ends on evidence the person can inspect. Each step's narration is held to the repository's speech rules. The review page plays each one, or hands the controls over at its start ("Your turn").

| Scene | The question | Where it ends | Steps | Needs it accepts |
|---|---|---|---|---|
| Find the invisible run | Ben ran a database read in March. Where is it, and is the count I export the count the database holds? | Ben's run, found by its whole id and played from request to completion, after the database counts the same 45 the explorer and the export do | 19 | None |
| Challenge the blocker | A model said a statements read never reached its provider because it was locked. Is that what the rows show? | The claim with a finding on each proposition: one contradicted, one moved to the run it belongs to, one unresolved where capture missed it; then packaged with the rows it cites | 14 | N-03, N-04, N-05, N-06, N-07 |
| Follow the authoring agent | The authoring agent says it built a dividend check in five model runs. What did each round see and find, where did authoring end, and did anything execute? | The approved capability's run: admitted, never executed | 16 | N-11 |
| Work like SSMS | Who reads the statements runs' evidence? The run model has no answer, so can I get it from the database without leaving SideFX? | The join the database refused, repaired by the agent in two rounds; a query composed by the agent from the person's words, turned back twice before it holds; its plan, a transaction rolled back, and a returned run followed onto its circuit | 22 | N-08, N-12 |
| Recover an uncertain submission | I submitted a run and the answer never came back. Did it run, and can I attach to it without running it twice? | The request found by its correlation, the stream resumed by cursor with repeated records dropped and counted, and a request refused at admission with no run | 13 | N-01 |
| Explain a regression | The report got slower after the twentieth. What changed, and how much of the slowdown does that change explain? | Three runs aligned by revision: the fork with operation.3 bound back to deepseek-flash recovers its share, and operation.2's slowdown at the same provider stays unexplained; then the agent repairs v13's outcome selection, and the person approves the pattern across the circuits the design draws | 21 | N-09 |
| Prove portability | If someone else opens this investigation tomorrow, can they reproduce every row I cite, and see what has changed since? | A fresh workspace: the package's digest verified, 27 of 28 cited rows as packed and one changed, the query rerun with both observations kept | 9 | N-02, N-10 |

The scenes are data ([data/scenes](data/scenes), contract [scene](contracts/scene.draft.schema.json)): a start, chapters, and steps of `click`, `type`, `select`, `choose`, `key`, `hover`, `clock` and `wait`, each with its line. `js/scene.js` replays them, purely, so a step's state is the same in the player, the review page's screens and the checks.

### The regression, in figures

The report family's p95 goes from 20.10 s on v12 to 29.15 s on v13. In means, v13 is 7.24 s slower, and operation.3 accounts for 7.85 s of it: v13 bound it to gpt-5-mini at api.openai.com, where v12 had deepseek-flash. The slow run (64e1cc81) is 19.76 s over its baseline: operation.3 adds 13.13 s and operation.2 adds 6.83 s. The fork from it changes one binding, operation.3 back to deepseek-flash, and runs in 12.07 s against the baseline's 12.98 s. Operation.2's slowdown is the ask-system-one call taking longer at the same provider, with the same model, so the design says it remains unexplained rather than attributing it to the change. Analyze and Compare both split a run's elapsed time into the same three parts that add up to it: the top operation, the other operations, and queue and gaps.

## The spec beside the circuit

Since 2026-12-11, a run's circuit reads its capability's feature spec where circuit maintenance keeps it (`data/features`), never copied.

- **The linked reveal.** Click a step, a provider or a slot on a run's circuit, a nested circuit's included, and the lens beneath shows its SEJ in colour beside the piece of the feature spec it comes from, linked: the reveal every design shares.
- **Its findings.** The circuit's side panel lists where the spec and the SEJ disagree, each at its level, or says the spec holds.
- **A fork is held before it runs.** In the regression scene, binding operation.3 to deepseek-flash changes the spec with the SEJ, so its providers table names the new model and the spec it's held to. The agent first repairs how the source picks its outcome by status (`select-by-status`, from the dock). Before Submit, the fork runs through the kernel on its fixture (data/forks.json): each call answered as the source run recorded it, verbatim, a call that run never made answered by the fork's own data marked as made up, each call's execution status shown beside its answer and never written into it, and it holds only at the outcome the source run returned.
- **A fork's fixture is held to its providers' contracts.** The fork runs in the dock's world (below), so each provider that is a capability there has its request contract (what its SEJ takes), and the request each step composes is held to it.
- **Panels resize.** Twelve panels resize by the shared splitter, each handle titled with its panel's name: the tree, the inspector, SQL Studio's results, and the nine in `data/look.json` `panels` (the circuit's side panel, the circuit, the waterfall's labels, the SQL agent, the new run's preview and circuit, the authoring session, the repair agent and the calendar).

## The repair agent, on every view

Circuit maintenance's shared dock (`../circuit-maintenance/js/dock.js`), reached by **Agent** in the top bar of every view and drawn beside it ([js/dock.js](js/dock.js)). Its world is every circuit this design draws that has a kept spec, made by `worldOfCircuits` with circuit maintenance's specs read where they are kept, with each repair the person approved applied; the same world is what a fork's fixture run holds its providers to. It opens on the capability the open document shows (a run's, a comparison's last run's, a new run's), lists where its spec and its SEJ disagree with the agent's repair and its proof, and draws what an approval did with the shared strip. **Repair across the estate** shows the pattern cards, and approving a pattern applies every repair of the rule whose proof holds. Its recipes, what was learned and its words are circuit maintenance's (`data/repairs.json`, surface `agent.repair`), read by reference. The regression scene's last chapter plays it: the agent's beats move the agent's own cursor.

## The workspace

One workspace at 1600 × 1000: a connection strip, document tabs, a command bar, the object tree on the left, the open document with its results, and the evidence inspector on the right. Every action is a command in [data/commands.json](data/commands.json) with its keys, reachable from the command palette (Ctrl+K) and the keyboard. It reuses circuit maintenance's typography, controls, tokens and blueprint drawing, by reference.

| Document | What it shows |
|---|---|
| Explorer | Every run, request, attempt, event or sample at its grain, searched with suggestions as you type, timed on a calendar to the tick, filtered, ordered with ties broken by identity, continued by key, live as rows arrive, exported with the count the database holds, and opened as SQL |
| Run | A run on its scenario circuit, its operations and calls, its attempts, its evidence whole or with gaps, and its documents |
| Check a claim | A claim split into propositions, each held to lines of evidence (lease, database, provider, capture), with findings kept beside it |
| SQL Studio | T-SQL against the identity database: execute a statement or a selection, results, messages, an actual plan, sessions, temp tables, transactions and isolation. Beside the editor, the agent composes a query from the person's words or repairs one the database refused, and the harness checks every draft before it is offered (below) |
| Agent session | The authoring agent's stations and rounds, what each found, where authoring ended, and the runs it admitted |
| New run | A run from a capability or forked from one, with its inputs, model, per-operation bindings and controls; the submission, its correlation and recovery |
| Analyze | Runs over time as a distribution, brushed, split by a dimension, with each revision marked and the time accounted |
| Compare | Runs aligned by identity or by revision, step by step, with each step's provider testimony and the configuration that differs |
| Evidence package | A frozen investigation reopened: its digest, its cited rows reproduced against the database, and its queries rerun beside what they returned |

## Search and time in the explorer

**The search box suggests as you type.** While the text typed isn't yet searched for, a list opens under the box:

- **Search** the ids and words for the text, as Enter does.
- **Filter by capability:** the capabilities whose id starts with the text, and those whose id contains it, each counted in the rest of the query.
- **The capabilities themselves**, those that start with the text first and the busiest first, the text marked in each id, up to `look.json` `explorer.suggest.max`, then how many more match.

A capability chosen lands as a chip (`capability starts with …`, `contains …` or `is …`) and empties the box. Up and Down move through the list, Enter chooses, and Esc closes it. Open as SQL writes a chosen filter as `LIKE`, with the text's own wildcards bracketed.

**From and To open a date and time picker.** A click in either field, its calendar button, or Down in the field opens the picker on that end. The field's text stays the one truth: typing in it still works, and the picker reads and writes it.

- **Which end:** the next day picked sets the end that is lit. Picking From's day moves on to To. A To with no time yet is up to the start of the next day, so the day picked is whole, and a time then typed or stepped is set on the day picked.
- **The calendar:** six weeks from `look.json` `explorer.pick.weekStart`. Each day carries a mark for how many rows it holds at the time field filtered on (the rest of the query applied). The range is shaded and today is ringed. The month title opens a grid of months and years. Arrows move the day, Page Up and Down the month, Home and End the week, and Enter picks.
- **Each end's time to the tick:** hours, minutes and seconds that type and step (Up and Down, or their arrows), and a fraction to seven digits. Presets set the start of the day, now, or To the same as From. Under them is the offset the zone's clock reads on that day and the same instant in universal time. A repeated hour offers both instants, and a skipped one says there's no such time.
- **Before Apply:** the window's length, or why nothing can match. Apply (or Enter in a field) applies the range and closes the picker. Esc or a click outside closes it.

## SQL Studio's agent

Beside the editor (Ctrl+I, or Repair with the agent on a message the database refused), an agent writes T-SQL and a harness checks it before the person sees it. Each round is an `ask-model` run. The model returns JSON under [sql-draft](contracts/sql-draft.draft.schema.json): its statements, each with the columns it returns, which catalog column each one is and the column its table is joined through, and a note. The harness ([js/sqlagent.js](js/sqlagent.js)) answers the tools the model asks for: a table's columns and keys from the catalog, and a probe that changes nothing, run on the database. Then it makes its checks, in order:

| Check | What it holds |
|---|---|
| Holds its contract | The reply is the JSON its contract asks for |
| Changes nothing | Each statement is one query that writes nothing |
| Binds on the database | Each statement ran on a session of the harness's own, and a refusal is the server's own message |
| Joins on declared keys | Every join pairs columns a foreign key in the catalog relates |
| Reaches each column as declared | Each declared column is that column, and its table is joined on the column the reply names |
| Returns what it declares | Each result's columns are the ones the reply declares, in order |
| Changes only what was named | A repair qualifies the names the server refused and changes nothing else |

What fails goes back into the same conversation as the next round's given. The loop stops when a reply holds every check, when a reply changes nothing, or when the recording ends, with no cap on rounds. The person does one thing at the end: use the statements that held, or apply the repair.

The design records only the model's side ([data/sqlagent.json](data/sqlagent.json), contract [sqlagent](contracts/sqlagent.draft.schema.json)): two conversations, the repair of the statement the SSMS scene's join produces and the query its next chapter asks for. Whether a round holds is worked out in the page on the design's database, never recorded. The checks catch real mistakes:
- the repair's first round qualifies only the name the server named, and the database then refuses the other one;
- the composition's first draft names a column the principal table doesn't have, and reaches the reader through `evidence.run.principal_id`, who ran the run, rather than `evidence.access_audit.principal_id`, who read it;
- its second drops the reader's alias.

In the build, the loop lives in the consumer, the model rounds are `ask-model` runs, and the harness describes each statement through N-12 and runs probes through N-08.

## What is real, and what is the design's

Every screen labels its source.

- **Catalog read.** Every schema, table, column, key, index and procedure of sfx-identity, read from its catalog views on 2026-12-08 with SELECTs only (`scripts/objects-read.mjs`, 139 objects across 7 schemas). No row was read. Routines are named by digest, never by text.
- **Captured.** The authoring agent's session for assess-dividend-safety, read from circuit maintenance's record at the commit that reported it (21408921), identities only (`scripts/session-read.mjs`).
- **Circuits by reference.** Every capability's scenario circuit is circuit maintenance's own data and drawing, read where it is kept, never copied.
- **Synthetic.** Every run, request, event and sample is made from one seed by `js/fixture.js`, the same way every time, in the database's own tables and columns. The SQL engine (`js/sql`) runs in the page over those rows.
- **Recorded.** The SQL agent's replies, the model's side of its two conversations ([data/sqlagent.json](data/sqlagent.json)). The harness's tools and checks on them run in the page.
- **Proposed.** The tables and procedure the run model needs and the database doesn't have, each marked by the need that adds it ([data/proposed.json](data/proposed.json)).

## The contracts the design meets

The six families of operation the commission names, held against what exists today ([data/needs.json](data/needs.json), `inventory`):

| Family | Today's contract | What it holds | What it lacks |
|---|---|---|---|
| Discover | sfx-identity catalog views | Every object of the identity database, read with SELECTs on the catalog views (139 objects across 7 schemas) | Nothing |
| Execute | `sql-database-reader-request.v1` | One statement against a named data source, answered as one result column (READ) | N-08, N-12 |
| Resolve | The evidence schema of sfx-identity | Runs, completions, trace and call-chain chunks with digests, call-chain snapshots, capture issues, output stages, access audit, flight plans and recordings, through its read procedures | N-02, N-11 |
| Capture | `evidence.run_capture_issue` | What a run's own capture lost, by run | N-03, N-04, N-05 |
| Submit | `open-api-run-stream` | A run's events streamed as they are persisted (RETURNED), attached to and resumed by cursor | N-01, N-09 |
| Save | None | Nothing keeps an investigation, a claim or an evidence package today | N-06, N-07, N-10 |

## The needs

Each need is named by the screen that triggers it, the request it makes, the response it expects, the evidence it leaves and the scene step that accepts it ([data/needs.json](data/needs.json); the review page draws each in full). Where it is added follows [the foundation decision](../../docs/authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores): what the estate stores is an estate table, what composes is the API catalogue's, and what a run records is the kernel's.

| Need | Where | What | Triggered on | Accepted at |
|---|---|---|---|---|
| N-01 | Estate | Every request kept, found by correlation | New run, a submission whose response was lost | Recover, `recover` |
| N-02 | Kernel | Each attempt a run made | Run, its attempts; a package's cited rows | Portable, `row` |
| N-03 | Kernel | What the lease service saw | Check a claim, the lease line; the blocking chain | Blocker, `reattribute` |
| N-04 | Estate | When each source was being captured | Check a claim, the database line's coverage | Blocker, `uncovered` |
| N-05 | Estate | Waits and blocking as sampled | The blocking view; the database line | Blocker, `blocking` |
| N-06 | Estate | A claim kept as said | Check a claim | Blocker, `pick` |
| N-07 | Estate | A finding beside the claim | A proposition's findings | Blocker, `contradicted` |
| N-08 | Catalogue | Database session commands | SQL Studio: execute, selection, actual plan, transactions, a second session | SSMS, `selection` |
| N-09 | Kernel | An operation's model binding, per run | New run, Fork and run, Bindings | Regression, `bind` |
| N-10 | Estate | Investigations and evidence packages kept | Save, Package evidence, the tree's investigations | Portable, `package` |
| N-11 | Estate | An authoring session linked to its runs | Agent session: a round's run, the blueprint, the approval | Agent, `approval` |
| N-12 | Catalogue | A statement described without running it | SQL Studio, the agent's checks on a draft | SSMS, `turned` |

## The build handoff

- **Screen states.** The review page draws 25 screens, each a scene's state at a named step, replayed rather than captured ([data/story.json](data/story.json), `screens`), so a screen can't drift from the scene that reaches it.
- **Interaction checks.** `scripts/check.mjs` holds the following. A finding exits 1.
  - Every data file meets its contract, and each contract compiles under its own `$id`.
  - Every reply in the SQL agent's recording holds its contract, and the page's harness reads that contract the same way ajv does.
  - Everything the story and the needs name exists, and every glyph is in the app's sprite.
  - Every word every scene step draws is in `data/surface.json`.
  - All seven scenes hold, acting only through the screen.
  - The narration is clean.
  - At every explorer step, Open as SQL returns the explorer's page and count.
  - The SQL engine answers its vectors.
- **Contract mappings.** These are the inventory above, the proposed objects with their needs, and the request and response each need names against `POST /runs`, the reader request and the run stream.
- **Outstanding needs.** These are N-01 to N-12.
- **From each scene to its proof.** Each scene's card on the review page names its question, the steps it holds, the evidence it ends on and the needs it relies on. Each need names the step that accepts it, and `check.mjs` replays every step.

## How it is built

- One state and one reducer. `step(S, c, D)` takes a command and returns the next state, and `view(S, D)` returns the page's HTML, which is morphed in place (`js/app.js`, `js/views/*`). Commands are data, named on the element that carries them (`data-t`, `data-cmd`), with their keys in `data/commands.json`.
- Words, glyphs, tones and the look are data ([data/surface.json](data/surface.json), [data/look.json](data/look.json)). A glyph is a name in the app's sprite, and a word is a path the checks resolve.
- Time is in 100 ns ticks. The world at a moment is the fixture's runs as they stood then, and the SQL engine's tables follow the clock.
- The contracts are drafts in [contracts](contracts). Each has the `$id` `https://www.sidefx.io/designs/run-analysis/<name>.draft.json`, and every data file names its own with `$schema`.

## Next, once these are confirmed

sfx-platform builds it by [its integration plan](../../docs/run-analysis-integration.md), which takes the platform from what it has today to everything here.

- **One workspace in Workbench.** The approved design is built as one Run Analysis workspace, and every existing Runs link opens the matching view there, with one inspector.
- **The needs, where they belong.** The database session commands become an API catalogue capability. The evidence and diagnostics tables go in the identity database. The kernel records bindings and attempts.
- **Each scene as its acceptance.** Each scene's steps become the build's acceptance against the real database: the same question, the same controls and the same evidence at the end.
