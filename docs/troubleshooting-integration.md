# Troubleshooting from every angle in sfx-platform: the integration plan

**As of:** 2026-12-12. **For:** sfx-platform's coding agent.

**The design:** [`designs/troubleshooting/`](../designs/troubleshooting/README.md) in sfx-website, at the commit of 2026-12-12 that adds this plan (`git log -1 --format=%H -- docs/troubleshooting-integration.md`). Its two scenes, *Maintenance can't read what it stands on* (`estate-empty`) and *A model said the statements run was locked* (`claim-refuted`), are this plan's acceptance. Its other eight use cases are listed in its `data/uses.json`, each with the places it is checked from.

**Adopt these four plans first:** [the shared SEJ engine](sej-engine-integration.md) (the repair agent's dock, the shell's panel `agent`, the one splitter), [Run Analysis](run-analysis-integration.md) (the place, its claims and its packages), [the coding agent](coding-agent-integration.md) (the place and its conversation) and [API catalogue maintenance](api-catalogue-maintenance-integration.md) (Object Explorer and SQL on the identity database, and the Consumers view needs are made from). This plan builds none of what they build. It adds a view to the dock they share, two things to the shell, a way for the agent to press and read every place's page, and the remedies its scenes file.

**Read against:** sfx-platform at `f310649` (2026-12-09), with a clean working tree and with those four plans landed on it. Above all:

- `live-circuit/circuit/shell/data/navigation.json` and the shell's bar, rail and dock container;
- `live-circuit/circuit/sej/js/dock.js` and each page's dock adapter;
- `clients/api/workspace.mjs`;
- Maintenance's In the estate.

Read this plan whole before you change anything. It makes every choice the work needs and gives each its reason. Nothing in it is open, and nothing in it is for you to decide or to ask the owner about. Where a document in sfx-platform says otherwise, step 1 corrects that document as written here. Where this plan says nothing, the design is the answer: do what it does.

**sfx-website is not the change surface.** Every change this plan names is made in sfx-platform. Change nothing in sfx-website. Nothing in sfx-platform reads, imports, links or pins sfx-website, during the work or after it:

- no importer;
- no sync;
- no tool pointed at sfx-website;
- no path or URL to it in any file.

Read this plan and the design once, as the specification, and write what they say into sfx-platform's own source. Take the design's JSON and stylesheet as text, changed only where a decision below says. From then on those files are sfx-platform's, changed in place. The adoption commit's message names the design commit it was read at. No file does.

## What the owner asked for

The owner, 2026-12-12, on a screenshot of the desktop app's Maintenance › In the estate saying it could not read what it stands on: “Is receiving this error by design in sfx-platform based on the design we have here?” It is not: the parity design draws that page's empty state, and Maintenance drew a refusal for an empty answer.

The owner, 2026-12-12, on troubleshooting:

- “We need a way to troubleshoot from different angles, and not just one. We will be having our agents troubleshoot by leveraging, navigating, and validating from multiple screens/perspectives.”
- “hence the design scenes need to be diverse”
- “create the troubleshooting design scenes and use cases”
- “Okay, let's include the troubleshooting design scenes in the integration for sfx-platform.”

The owner, on the dock, the panels, the kernels and inference (recorded in sfx-website's `docs/sdlc.md`):

- 2026-12-11: “On any screen, the user should have access to an agent that can assist in the authoring and repair of a circuit.”
- 2026-12-11: “the UI should never have frozen panels or frozen sidebars that the user can't resize.”
- 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.”
- 2026-11-21: “What we've built depends on inference, so live verification is critical.”

## What you are building

**Troubleshoot, a view of the agent's dock.** A person (or an agent working for one) asks a question about the screen open. The agent works it across every place that holds a piece of it, the way a person would: it opens each place, presses that page's own parts, reads what the page shows and records it. The dock shows:

- the question and the screen it was asked on;
- the explanations in play, each with its standing (in play, supported, refuted, established, unresolved), crossed through when refuted;
- each angle read: the place, the screen, what was read there, what it shows and the evidence whole (words, code in colour, rows, a procedure's source, a run strip, a run, a circuit);
- how each angle bears on each explanation;
- the rule: a cause stands only when record angles from two places support it and none refutes it, and a model's or a person's account points the way but never counts;
- the findings, each with the angles it rests on and the need it files;
- the remedies, each made by the person, the agent or the platform;
- the fix checked from two places, then Done, with a summary that stays until the next question.

**Its two scenes,** each its own story across the shell:

| Scene | Starts on | Checked from | Ends with |
|---|---|---|---|
| `estate-empty`: Maintenance can't read what it stands on | Maintenance › In the estate, drawing a refusal | What the page read (Workspace › This page's reads), the session (Workspace › Session), the procedure behind the read and the database (the API catalogue's SQL on the identity database), Explorer | Two faults filed (the page's state, and a read that answers an empty list for a bound it can't read); the person's first run from Explorer's objective; the fix checked from Explorer's strip and Maintenance's estate |
| `claim-refuted`: A model said the statements run was locked | The coding agent's conversation, answered | The conversation (testimony), Run Analysis's trace, the lease, the blocking chain and capture, Maintenance's circuit of the statements read | A lease pinned on the wrong run; the circuit takes no lease of its own; an earlier wait unresolved because capture was down; the findings recorded on the claim and packaged; checked from Run Analysis's counts and the conversation |

**The shell gains two things:** **This page's reads**, the reads each page made, and Workspace's two sections. **Every place's page gains** the agent's press and read. **Maintenance's In the estate** draws its empty state. **The API catalogue** gets one revised read and a consumer.

## Where sfx-platform stands, and what stays

At `f310649` with the four plans landed:

- **The dock** is one module, `sej/js/dock.js`, with an adapter on each page (Maintenance, the console, the API catalogue and its Lifecycle, the coding agent, Run Analysis, the capability experience) and the shell's own dock container (panel `agent`, `.pp-shell-dock:not(:empty)`, `--dock-w`) on every other place. Agent in the bar (Ctrl J) toggles it, and whether it is open is the shell's, kept across places. Its views are a capability's repairs and Repair across the estate.
- **The shell** has the rail of places, the bar, the palette and the status bar from `navigation.json`. The Workspace place shows the workspace API, the session and when it expires, and signing in and out. Nothing keeps what a page read.
- **Each page** draws the `data-t` targets its own design's scenes press, because its plan's scene replay holds every hook it names. Nothing outside a page can press them.
- **Maintenance › In the estate** stands on `run=<id>`, else the newest retained run (`list-retained-runs`). For a caller with no retained run it draws “could not read what it stands on: No retained run…”, which the parity design does not draw: its rule (the parity design's README, *Maintenance and the API catalogue*) is the page's empty state, with “Could not read” only for a read the workspace refused.
- **Run Analysis** keeps claims and their findings and packages them (its N-06, N-07, N-10). **The API catalogue** opens the identity database in Object Explorer and SQL.

**All of that stays and behaves as it does today,** apart from In the estate's empty state (decision 8). The dock's repair views are unchanged; Troubleshoot is beside them.

## What you must not do

1. **Do not build a second agent or a second dock.** Troubleshoot is a view of the one dock, drawn in whichever dock the page has (decision 1).
2. **Do not frame pages.** The design holds each place's page in a frame because it is a design. sfx-platform opens the place itself, in the shell, and the agent presses and reads it through the page's adapter (decision 3).
3. **Ask no model what happened.** A model proposes explanations, where to look and what an angle shows. The evidence is what the page read, read by the harness, never written by the model. The standing of every explanation is the rule's, computed in the page (decision 5).
4. **The agent runs nothing and changes nothing.** It reads and writes queries. Only the person runs a query, starts a run, approves a remedy, grants a secret or files a record. Opening the dock, asking, every angle and every press admit no run, apart from the model's rounds (decision 6).
5. **No secret's value and no classified value reaches a model.** The session angle reads the session's state, workspace and expiry, never its token. A value the spec classifies `pii` or `phi` is redacted before a round (decision 6).
6. **Put no words in code, and name no capability, place, route or table in code.** The dock's words are `troubleshoot/data/surface.json`; places are `navigation.json`'s; a screen's reads are what the page read.
7. **Change nothing in sfx-website.**

## Decisions

### 1. Troubleshoot is a view of the one dock

**The question box is at the head of the dock on every view** (`data-t="input:ask"`, its button `ask:go`). Asking opens Troubleshoot with the question about the screen open. In Troubleshoot the head keeps the way back to the open capability's repairs (`repair: { open: <capability> }`) where a capability is open.

**Where it is drawn.** On a page with a dock adapter, the adapter draws Troubleshoot in its dock. On every other place the shell's dock container draws it. Either way it is drawn by one pure module, `shell/troubleshoot/js/troubleshoot.js`, from the investigation the shell holds:

- `investigationOf(question, screen)`: a new investigation, held to `investigation`;
- `completeOf(investigation, state, look)`: whether Done is offered (decision 5);
- `standingOf(investigation, look)`: each explanation's standing by the rule (decision 5);
- `targetsOf(investigation, state)`: the targets the dock draws now, exactly as the design's `targets()`;
- `troubleshootViewOf(investigation, state, o)` and `troubleshootHtmlOf(view, h)`: the view and its HTML, with `h` the dock's own helpers (`W`, `paint`, `icon`, `btn`, `chips`).

The module is the design's `js/view.js` state functions and its `dock()` drawing, taken whole, with the design's held-page drawing (`page()`, `strip()`, `lens()`) left out: the places draw themselves.

**Its state is the shell's.** The investigation, what has been read, the open item and whether it is done are kept by the shell for the session, across places, as whether the dock is open already is. Closing the dock keeps the investigation. Done closes it with its summary, which stays until the next question.

**The look.** `troubleshoot.css` is the design's `styles/dock.css`, value for value, under the dock's scope, in both themes. Everything else of the design's look is circuit maintenance's `circuit.css`, which `sej.css` already carries.

**Reason:** the owner wants the agent on any screen, and the dock is already there on every page. One module beside the repairs keeps Troubleshoot the same everywhere, and the design draws it inside the repair agent's dock (`ag-dock`).

### 2. This page's reads, and Workspace's two sections

**The shell keeps each read a page makes** through `clients/api/workspace.mjs`, for the session: its method, its route, its status, its time in milliseconds, and what it answered as a count (“866 circuits”, “0 runs”), never the rows. `shell/js/reads.js` keeps it per page, newest last, and clears a page's list when the page is opened again.

**The bar gains This page's reads** (glyph `rows`, `data-t="status:workspace"`), before Agent, in both clients. It opens Workspace › This page's reads for the place the person came from.

**Workspace gains two sections**, from the design's `shell.sections.workspace`: **Session** (`section:session`: what Workspace shows today) and **This page's reads** (`section:reads`: the table the design draws, *What {page} read*, with the columns Read, Status, Time and Answered). Their words are taken into `navigation.json`.

**Reason:** the design's need `page-reads`. An angle reads what a page asked the workspace, and the person needs to see it too.

### 3. The agent presses and reads every place's page

**Each page's adapter gains two functions** the shell calls:

- `press(target)`: finds the element the page draws with `data-t=<target>` and carries out the command it carries through the page's own `step`, as a person's click would, drawing the agent's cursor there (`.ghost.is-agent`). A typed press (`{ type: "in:<target>", text }`) sets the field's value through the page's own input path.
- `read()`: what the page shows now, as evidence of the investigation's kinds (words, code, rows, source, strip, run, circuit), from the page's own view data, never from its text on the screen.

A place whose dock is the shell's container (Workspace, Projects, Providers, Build, Services) gets an adapter with these two functions only.

**The agent navigates with the shell's own navigation**: the rail's places (`place:<id>`), a place's sections and views (`section:<id>`), and an address. A beat's `in:<target>` is the target `<target>` on the place's own page, which that page already draws for its own design's scenes (Run Analysis's `prop:1`, `line:lease`, `other:open`, `line:blocking:lease`; the API catalogue's `input:filter` and `obj:identity:evidence.list_run_summaries`; Maintenance's `operation:scrape-balance-sheet` and `cv:across`).

**A screen of the design is a place's page in a state**, as `screens.json` names it:

- `frame` at `design/scene#beat`: that place's page reached as its own plan's replay reaches that beat;
- `frame` at a page and query: that place's address with the state the query names;
- `strip`: Explorer's run strip, with or without a run;
- `reads`, `workspace`: Workspace's two sections (decision 2);
- `empty`: In the estate's empty state (decision 8);
- `observed`: the page as it was observed. Only `estate-empty`'s start is one (decision 9).

**Reason:** the design's need `framed-pages`. The agent reads every screen through what that screen already reads, and presses only what a person could press there.

### 4. The agent's loop lives in sfx-platform

`shell/troubleshoot/js/loop.js` is the harness.

**The model's side.** Each round is an `ask-model` run. Its reply is held to `troubleshoot-turn.schema.json`, made of `investigation`'s own definitions by reference:

- the explanations it raises (`hypotheses` items, each with the angle that raised it);
- the next angle: its place and screen, what to read there, the targets to press (`presses`), and, for a query, the statement it writes (`run`, `who: "person"`);
- for the angle just read: what it shows (`shows`), and how it bears on each explanation (`bears`), each bearing naming the evidence items and rows it rests on (`on`);
- or that it is done: the findings, each citing the angles it rests on and the need it files, the remedies and what to check the fix from.

**The harness answers** each next angle itself: it opens the place, presses each target with `press`, and reads with `read`. The evidence it read is the angle's evidence; the model's reply never carries evidence.

**Its checks, in order:**

1. holds its contract;
2. every place, section and view is one the shell has, and every press is a target the page draws;
3. a query is the person's to run (`who: "person"`), and nothing in the reply admits a run;
4. every bearing names evidence the angle read, and a testimony angle bears on nothing as a record;
5. no finding cites an angle not read, and every remedy names a screen;
6. what it sends next holds no secret's value and no unredacted classified value.

What fails goes back into the same conversation as the next round's given. The loop stops when the rule establishes a cause and the fix is checked from two places, or when a reply changes nothing. There is no cap on rounds. The person does what only the person does: runs a query, starts a run, approves a remedy, presses Done.

**Reason:** the design shows the loop by simulation and says the build's loop is the consumer's, as Run Analysis's SQL agent is. The harness, not the model, holds the rule and the evidence.

### 5. The rule is data, computed by the page

The rule is `troubleshoot/data/look.json` `troubleshoot`: `establishedFrom` (2), the places whose record angles must support a cause, and `verifiedFrom` (2), the places a fix is checked from. `standingOf` computes, for each explanation:

- **refuted** when one record angle refutes it;
- **established** when record angles from at least `establishedFrom` places support it and none refutes it;
- **unresolved** when an angle finds that the evidence that would settle it was never captured;
- **supported** or **in play** otherwise.

Testimony (a model's or a person's account) never counts. Done is offered only when the cause is established, every remedy is made, every check is done, and the fix is checked from at least `verifiedFrom` places, as the design's `complete` says.

**Reason:** the owner asked for troubleshooting from several angles, never one. The rule makes “several” a number in data, and a model's word can't move it.

### 6. What it admits, what it keeps, and what it sends

- **Admits:** each model round (`ask-model`), and nothing else of the agent's. The person's acts admit as they do on their own pages: F5 in SQL, Start a run, a claim's finding and package in Run Analysis.
- **Keeps:** Done keeps the investigation whole, with its rounds by run identity, through `keep-troubleshooting-investigation` (decision 7), so an investigation an agent ran can be read later. Everything else lasts by what the remedies made: a run, a claim's findings, a package, a need made by its plan.
- **Sends to the model:** the question, the screen's place and state, the explanations, and each angle's evidence, with every value the spec classifies `pii` or `phi` redacted by the shared engine's `redact`. A secret is a reference, never a value: the session angle reads the session's state, workspace and expiry, and the token is never read.

**Reason:** the owner's agents will troubleshoot, so what an agent concluded must be readable afterwards with the rounds and evidence it rests on. Classified data and secrets follow [the shared plan's decision 8](sej-engine-integration.md#8-security-classified-data-is-kept-from-models-and-secrets-are-a-persons).

### 7. Where each need lands

| Need | What | Lands in | Made as |
|---|---|---|---|
| `troubleshoot-dock` | Troubleshoot in the dock | sfx-platform | Decisions 1, 4 and 5 |
| `page-reads` | The shell keeps what each page read | sfx-platform | Decision 2 |
| `framed-pages` | The agent presses and reads every place's page | sfx-platform | Decision 3 |
| `estate-empty-state` | In the estate draws its empty state | sfx-platform | Decision 8 |
| `refuse-unreadable-bound` | `list-retained-runs` refuses a principal, capability or before it can't read, naming the bound, never answering it with the empty list it gives a caller with no runs | The catalogue, and `evidence.list_run_summaries` in the identity database | `list-retained-runs` revised, from the Consumers view |
| `claims-read` | The dock reads a claim and its findings | Run Analysis | Its N-06 (`read-run-claim`), already made by its plan |
| The build's | An investigation kept when it is done, with its rounds | The identity database | SQL; `keep-troubleshooting-investigation` and `read-troubleshooting-investigation` |

**How the catalogue's are made.** As every catalogue need is made: from the API catalogue's Consumers view ([the coding agent's plan, decision 14](coding-agent-integration.md#14-the-needs-are-made-from-the-api-catalogues-consumers-view)), with Troubleshooting as a consumer. `api-catalogue/data/consumers/troubleshooting.json` is written under the consumer contract from the design's `data/needs.json`:

- its two scenes are the use cases;
- its needs are `refuse-unreadable-bound` and the build's;
- each is made one way, with its fixtures taken from the scenes (`estate-empty`'s `procedure` and `query` angles give the bound's cases).

A command is published and activated from the API catalogue page, and SQL is run in its SQL view, batch by batch.

### 8. In the estate draws its empty state

When `list-retained-runs` answers no runs, In the estate draws the shell's empty state (`navigation.json` `states.empty`): the run strip says *No run yet* with Start a run and the objective, and the canvas says it has nothing to show yet. “Could not read” is drawn only for a read the workspace refused (`states.refused`), with the refusal's reason. This is the parity design's rule, already in sfx-platform's shell data.

**Reason:** the design's need `estate-empty-state`, and the owner's question that started this plan.

### 9. The scenes are replayed against the shell

`shell/troubleshoot/scenes.test.mjs` replays both scenes, every beat:

- the person's acts go through the shell's step, the dock's step and the page's own `step`; the agent's (`by: "agent"`) through the same, with the agent's cursor drawn;
- each place's reads are answered from the answers kept for that step in `docs/troubleshoot/design/scenes.json.gz`, and the loop's rounds from the scene's investigation, one round per angle, so no model is called;
- where a scene admits (F5, Start a run, a package), the replay takes the kept answer and the page admits nothing.

**`estate-empty`'s start is an observed screen:** Maintenance as it drew at `f310649`, a refusal drawn for an empty answer, which decision 8 removes. The replay puts it in place from what the scene keeps: In the estate's read is answered with a refusal carrying the observed reason, so Maintenance draws its refused state, and the shell's reads hold that read as it was really answered (200, no runs). From `fix/should` on, the read is answered from the kept answers and Maintenance draws them as it does after this plan: its empty state, then the estate after the first run.

**Reason:** the scenes are the design's acceptance. The observed start is the defect as the owner saw it, and the replay keeps it reproducible after the fix.

### 10. No frozen panels

The dock is the shell's panel `agent` (`--dock-w`, edge `left`, 240 to 900 px, first 340), or the page's own panel `agent` where the page has a dock, as the shared plan declares them. Troubleshoot adds no panel. Inside it, an angle's evidence scrolls within the dock and fixes no size.

**Reason:** “the UI should never have frozen panels or frozen sidebars that the user can't resize.”

### 11. Every circuit stands its runtime kernels over its providers

Troubleshoot draws no circuit of its own. Every circuit its scenes show is a place's own (Maintenance's statements read, Explorer's first run, In the estate's chips), drawn by the shared engine with the kernel that runs each provider above it, wired to it once, by [the shared plan's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers) and circuit maintenance's `data/kernels.json`. An angle whose evidence is a circuit carries it with its kernels.

**Proved** by the coverage map: every capture of a screen on this plan's surface records each provider the drawing has and the kernel it stands under, and the verifier holds each to the rule.

**Reason:** the owner, 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.”

## Step 1: the governing documents, in sfx-platform

In sfx-platform, only `docs/sla/` governs. Correct these first:

1. **`docs/sla/product-contract.md`:** after the row *Run analysis*, add this row, as written:

   ```
   | Troubleshooting | The agent's dock troubleshoots a question across places: Troubleshoot, beside the dock's repairs on every page, opens each place, presses its own parts and reads what it shows, records each angle with its evidence whole, and holds every explanation to the rule that a cause stands only when record angles from two places support it and none refutes it, a model's or a person's account never counting; its findings file their needs, its remedies are the person's, the agent's or the platform's, and the fix is checked from two places. The shell keeps what each page read (This page's reads). The agent reads and writes queries; only the person runs anything | SFX platform build; its rounds are `ask-model` runs; its kept investigations are the identity database's | The design's two scenes replay against the shell (`shell/troubleshoot/scenes.test.mjs`), and each is done against staging by the owner (Live verification) |
   ```
2. **`AGENTS.md`:** after the Run analysis bullet, add:

   > Troubleshoot is a view of the agent's one dock (`shell/troubleshoot/`), drawn by the page's dock adapter or the shell's dock container. The agent presses and reads every place's page through that page's adapter (`press`, `read`), and the shell keeps what each page read (`shell/js/reads.js`). The rule that settles a cause is data (`troubleshoot/data/look.json`), computed by the page, never by the model.
3. **`docs/implementation-skills/troubleshooting/README.md`:** write it as sfx-platform's own guide, naming no sfx-website path, with this plan's decisions, the files and the tests. Add its row to `docs/implementation-skills/README.md`.
4. **`docs/request-troubleshooting-backends-2026-12-12.md`:** a dated request, written as `request-coding-agent-backends-2026-12-08.md` is, with decision 7's table.
5. **`docs/troubleshooting/README.md`:** the dated record of this adoption, kept as each step lands.

## Files, in sfx-platform

```
live-circuit/circuit/
  shell/
    js/reads.js                    the reads each page made, for the session (decision 2)
    data/navigation.json           This page's reads in the bar; Workspace's two sections
    troubleshoot/
      js/troubleshoot.js           the investigation's state, the rule and the dock's view (decisions 1 and 5)
      js/loop.js                   the harness (decision 4)
      troubleshoot.css             the design's styles/dock.css, under the dock's scope
      contracts/                   the design's investigation, screens, uses, look, surface and scene, .draft dropped;
                                   look keeps only `troubleshoot`, surface only `dock` and `screen`; plus
                                   troubleshoot-turn (decision 4)
      data/
        surface.json               the dock's words and the reads table's (the design's `dock` and `screen`)
        look.json                  the rule (the design's `troubleshoot`)
        uses.json                  the ten use cases
      scenes.test.mjs  contracts.test.mjs  rule.test.mjs  loop.test.mjs  guard.test.mjs
  <each page>/js/dock.js           the adapter gains press, read and Troubleshoot (decisions 1 and 3)
  workspace, projects, providers,  an adapter with press and read only
  build, services
  maintenance                      In the estate's empty state (decision 8)
  web-assets.mjs                   the modules and files above
  api-catalogue/data/consumers/troubleshooting.json   its needs (decision 7)
docs/troubleshoot/design/
  scenes.json.gz                   each scene's beats, the reads each step makes and the design's answer to each, each
                                   scene's investigation and screens; never served
```

The design's player, review page, held-page drawing, `screens.json` (kept with the scenes, above) and `needs.json` (this plan's decision 7) are not served. The design's other words (`shell`, `strip`, `player`, `panels`, `review`) are its own pages' and are not taken; the shell's words are `navigation.json`'s.

## Everything the design draws

Build every item, in both apps and both themes. Each is in the design's data and its `js/view.js`.

**The dock in Troubleshoot:**

- The head: the sparkle, *Troubleshoot*, the question box and its send, close.
- The question and the screen it was asked on, with its place's glyph.
- *Explanations in play*: each with its glyph, what it says, its standing with its glyph and colour, crossed through when refuted, the angle that raised it, and one mark per angle that bore on it.
- *Where to look*: the plan of angles, each with its place and what it will read, read ones ticked.
- *What was read*: each angle as a row, testimony dashed; open, the evidence whole (words in a quote, code in colour, rows as a table, a procedure's source with its lines, a run strip, a run, a circuit), and how it bears on each explanation; a query angle with *Run* for the person.
- *The rule*, as an icon whose popup says it, with the cause's places once established.
- *Findings*, each with its level, the rule it breaks, the angles it rests on and its need's chip.
- *Remedies*, each with who makes it, its screen, *Approve* for the agent's, *Filed* or *Made*.
- *Checked from*, each check with its place and *Check*, ticked when done.
- *Done*, then the summary: the cause's places, how many angles, findings and needs, and the places it was checked from.

**The shell:** This page's reads in the bar, Workspace's two sections, the agent's cursor on every page it presses.

**Maintenance:** In the estate's empty state.

## Coverage: every scene and screen, traced and proved

The owner, 2026-12-12: “There needs to be a clear mapping in the documentation that captures all design scenes and screens, and how they need to be integrated in sfx-platform with complete traceability and validation in a data-driven approach (JSON schema and contracts) so that when the sfx-platform agent is done with a specific integration plan, it can validate that all scenes and screens are covered (leveraging screenshots, logs, contracts, css, etc.).”

This plan's coverage map names every scene of the troubleshooting design, with every chapter, beat and hook, the screens they end on, the captures each screen needs (both apps and both themes at 1600 × 1000, and each scene's last screen at a narrow width), the dock's panel, and the contracts and stylesheet taken from the design, each by id and digest. It is generated from the design's data, so its counts are the design's. sfx-website's [`docs/integration/`](integration/README.md) holds its contracts, the tool that makes it and the verifier. The folder, the contracts, the gate and the capture tool are the shared engine plan's (its coverage section).

1. **Adopt the map** with the design, as `docs/coverage/troubleshooting.json`.
2. **Write the evidence as each step lands,** with `SFX_COVERAGE=troubleshooting`:
   - `shell/troubleshoot/scenes.test.mjs` (Tests 2) writes each beat: held, every hook found on the screen the state before it draws, the view data's digest;
   - `shell/troubleshoot/contracts.test.mjs` (Tests 1) writes each adopted contract held;
   - the capture tool shoots every capture, and the dock's panel on the first capture that draws it;
   - the stylesheet check writes the design's `styles/dock.css` carried in `troubleshoot.css`, value for value.
3. **Run the gate** before you hand the plan back: `node tools/coverage/coverage.mjs troubleshooting`. It exits 0 only when every item of the map is evidenced. Paste its last lines into `docs/troubleshooting/README.md` (step 1).

<!-- coverage:begin: written by docs/integration/scripts/coverage.mjs from docs/integration/plans/troubleshooting.json and the designs' data. Do not edit it by hand: run the tool. -->

**The map:** [`docs/integration/coverage/troubleshooting.json`](integration/coverage/troubleshooting.json), held to [its contract](integration/contracts/coverage.draft.schema.json). Map digest `sha256:ea3a44ff0d333182a35e90137ed9101c39bd028defacf2a6892586e8fffeebfe`. Every count here is the map's, read from the designs' data; where other prose in this plan gives a different number, the map is right.

| Design | Plays on | Replayed by | Scenes | Screens | Beats | With SEJ edits | The agent's | Hooks |
|---|---|---|---|---|---|---|---|---|
| `troubleshooting` | Troubleshoot, in the agent's dock beside every place (`/circuit/explorer`) | `live-circuit/circuit/shell/troubleshoot/scenes.test.mjs` | 2 | 9 | 36 | 0 | 21 | 52 |
| **All** | | | 2 | 9 | 36 | 0 | 21 | 52 |

**Every scene, and the screens it ends its chapters on, in order.** A scene's screen is reached by replaying the scene through that chapter's last beat.

| Scene | Screens (chapters) | Beats | With SEJ edits | The agent's |
|---|---|---|---|---|
| `troubleshooting/claim-refuted`: A model said the statements run was locked | `seen` · `rows` · `circuit` · `unknown` · `record` | 16 | 0 | 9 |
| `troubleshooting/estate-empty`: Maintenance can't read what it stands on | `seen` · `angles` · `fix` · `checked` | 20 | 0 | 12 |

**The experience contract, upstream of every beat** ([the rule](scenario-driven-architecture.md)). `troubleshooting` holds no experience contract: 36 beats name no scenario, and the map counts it as owing one. A design that owes one is brought under the rule in the piece of work that next changes its scenes, and is never the pattern for a new one.

**The surfaces, and the panels each declares.** Every panel is drawn with its handle and sized by its variable alone.

| Surface | Address | Drawn by | Look | Panels (variable) | Screens |
|---|---|---|---|---|---|
| Troubleshoot, in the agent's dock beside every place | `/circuit/explorer` | `live-circuit/circuit/shell/troubleshoot/js/troubleshoot.js` | `live-circuit/circuit/shell/troubleshoot/troubleshoot.css` | `agent` (`--dock-w`) | 9 |

**The captures.** every screen: the web app and the desktop app, Dark and Light, 1600 × 1000. each scene's last screen: the web app, Dark and Light, 390 × 844. 40 captures in all.

**The runtime kernels in every circuit** ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). On *Troubleshoot, in the agent's dock beside every place*, every provider a circuit draws stands under the runtime kernel that runs it, wired to it once. The kernels are Node (Node 20.19.0), .NET (.NET 10.0.6), Java (Java 21.0.12), Python (Python 3.12.10), from `circuit-maintenance/data/kernels.json` at `sha256:df6db8e4a400989bc9e96c5a9d0f1deab929acabbd92fa7d47ca6ee31173a7d7`. 4 providers have a profile that names their kernel (`triage-ticket` on Node, `invoice-late-fee` on .NET, `stock-reorder` on Java, `earnings-quality` on Python), and a provider whose port declares its entries' language is profiled by it. Every other provider stands under the run's own kernel through the generic capability invocation: Node when the run names none. Every capture of a screen on these surfaces (40 of them) records each provider it draws, the kernel it stands under, how, and its wires to a kernel. The verifier holds each provider to this rule, and each surface to at least one capture that draws one.

**Taken from the designs.** Contracts: `troubleshooting`: `investigation`, `screens`, `uses`, `look`, `surface`, `scene`. Stylesheets: `troubleshooting`: `styles/dock.css`. Each is in the map with the digest it was taken at.

<!-- coverage:end -->

## Tests

All of these are driven by the contracts, the data and the kept evidence. None types an expected word, value, selector or count.

1. **`shell/troubleshoot/contracts.test.mjs`**: every file is registered once; every served file is in `web-assets.mjs`, and no kept evidence is; every document holds its contract.
2. **`shell/troubleshoot/scenes.test.mjs`** replays both scenes, every beat (decision 9; the coverage map's count):
   - each act held to the screen the state before it draws: every target it presses is drawn;
   - after each beat, the dock draws exactly the targets `targetsOf` gives, and each explanation's standing is `standingOf`'s over what has been read;
   - each screen is its place in the state `screens.json` names;
   - every word the dock draws is in `surface.json`, and every place's in `navigation.json`;
   - each scene ends with Done and its summary, nothing left open.
3. **`shell/troubleshoot/rule.test.mjs`**, over each kept investigation and `look.json`: the cause is established from record angles of at least `establishedFrom` places with none refuting; no testimony angle moves a standing; an explanation is unresolved only where an angle finds its evidence never captured; every fix is checked from at least `verifiedFrom` places.
4. **`shell/troubleshoot/loop.test.mjs`** runs the harness on the kept investigations, one round per angle, and on cases derived from them that each break one check (a press on a target the page doesn't draw, a query the agent runs, a bearing that names no evidence read, testimony bearing as a record, a finding citing an angle not read, a classified value unredacted). Each kept round holds every check, and each derived case fails exactly the check it breaks.
5. **`shell/troubleshoot/guard.test.mjs`** fails when a module holds as a string literal a word of two or more words from the data, a place id, a route or a capability id, or when a glyph the data names is not in the console's sprite.
6. **The shell's tests** take the bar's button and Workspace's two sections, and both apps are recorded again with `tools/live-circuit/parity-record.mjs`. **Each page's tests** pass unchanged, and each adapter's `press` and `read` are held by the page's own scene replay: every hook its design names can be pressed through `press`.
7. **The shared plan's `sej.test.mjs`** still holds every page's panel `agent`, and `troubleshoot.css` fixes no size along the dock's edge.

## Order of work

0. **The four plans first,** each by its own plan.
1. **The governing documents** (step 1).
2. **The shell and the pages.** `reads.js`, the bar's button, Workspace's two sections, and every adapter's `press` and `read`. Tests 6 and 7 pass.
3. **Troubleshoot from the kept evidence.** The module, the rule, the dock's view on every page and the replay of both scenes. Tests 1 to 5 pass.

   **This is the first thing the owner sees.** Answer the reads from the kept scenes inside an inspection browser only, as sfx-platform's live-app inspection skill describes. Tell the owner as soon as it can be seen, with the address to open in both apps, and carry on. What they see first: `estate-empty` through its `angles` chapter, the agent moving from Maintenance to Workspace, the API catalogue and Explorer with its cursor, the dock filling as it reads. Your walk: both themes, 1600 × 1000 and a narrow width, both scenes to Done, the dock resized and its size kept after a reload.
4. **The loop, live,** with `ask-model` rounds held to `troubleshoot-turn`. Then the live verification of `estate-empty` at once (Live verification, 1), before step 5, while staging still draws the refusal.
5. **The remedies:** In the estate's empty state; `list-retained-runs` revised and `keep-troubleshooting-investigation`, each published and activated from the API catalogue page, the request updated as each is served.
6. **The live verification of `claim-refuted`** (Live verification, 2), as soon as Run Analysis's N-03 to N-06 are served.
7. **The owner's local proof,** then one push, on the owner's word.

## Live verification

Troubleshoot runs on inference: every round of the agent's loop is a model's. So this plan is made now, before building, and runs as soon as step 4 lands. The owner, in both apps against staging, then in the local proof:

1. **Maintenance can't read what it stands on.** Signed in as a principal with no runs, before In the estate's empty state lands:
   - open Maintenance › In the estate and see the refusal; open the dock and ask why;
   - watch the agent read the page, This page's reads, the session, the procedure in the API catalogue's Object Explorer, and Explorer, its cursor on each page;
   - see it write the query and wait for you to run it, and run it;
   - see the refusal explanation refuted, the cause established from two places, and a model's or your own account never counted;
   - after step 5, see In the estate's empty state, start your first run from Explorer's objective, and check the fix from Explorer and Maintenance; press Done.
2. **A model said the statements run was locked.** On a coding agent conversation whose run waited on a lease:
   - ask the agent to check the claim before you act on it;
   - watch it read Run Analysis's trace, the lease, the blocking chain and capture, and Maintenance's circuit of the capability, with each provider under its kernel;
   - see what can't be known said as unresolved where capture was down, never as supported;
   - record the findings on the claim and package them, check from Run Analysis's counts and the conversation, and press Done.
3. **In both,** open each round in Run Analysis as its `ask-model` run, and see a reply the harness turned back with the check it failed, and the next round's given. Read the kept investigation back with its rounds.

**Who:** the owner. You admit no run. Your walks use the kept scenes and reads only.

## Done

Every item below holds:

- Everything in [Everything the design draws](#everything-the-design-draws) is drawn, in both apps and both themes, from real reads.
- The coverage gate (`node tools/coverage/coverage.mjs troubleshooting`) finds every item of this plan's map evidenced: every beat of both scenes held with its hooks found, every capture shot with its console clean and nothing admitted, the dock's panel, every contract and the stylesheet.
- Every page does everything it did, apart from In the estate's empty state, and its tests pass.
- Tests 1 to 7 pass.
- Troubleshoot is drawn by the one module in whichever dock the page has, and no page keeps a copy.
- Every need in decision 7 is served on staging.
- The owner has done both scenes against staging.
- The governing documents say what this plan says.
- The owner has used it locally and given the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| This page's reads | A few dozen bytes per read kept in the page's memory for the session; no read, no run | The reads the pages make |
| Opening the dock, asking | Nothing beyond the first round | Nothing |
| A round | One `ask-model` run, its given the question, the explanations and each angle's evidence | The angles read so far |
| An angle | The place's own reads when it is opened, as when a person opens it, through its cache; `press` and `read` compute from the page's view data | What the page reads |
| The rule, the dock's view | Computed in the page on each change; no read, no run | The angles and explanations |
| A query angle | One `execute-estate-sql` run, on the person's F5 | What the person runs |
| Done | One `keep-troubleshooting-investigation` admission, the investigation by digest with its rounds by run identity | The investigation |
| A panel resized | Nothing but the browser's own storage | Nothing |
| The kept evidence | `scenes.json.gz`, measured when made and recorded in the skill | The design's scenes |

Opening a place, reading and pressing admit no run, start no reader job and poll nothing.
