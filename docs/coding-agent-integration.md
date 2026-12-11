# The coding agent in sfx-platform: the integration plan

**As of:** 2026-12-11. **For:** sfx-platform's coding agent.

**The design:** [`designs/coding-agent/`](../designs/coding-agent/README.md) in sfx-website, at `53a53a62` (2026-12-11), the commit that last changed it. For how each of its backend needs is made, the catalogue design's Consumers view: [`designs/api-catalogue-maintenance/`](../designs/api-catalogue-maintenance/README.md#a-consumers-needs-the-coding-agents-thirteen-use-cases), `data/consumers/coding-agent.json`, which [the API catalogue's plan](api-catalogue-maintenance-integration.md) adopts (its decision 5).

**Depends on:** [the shared SEJ engine plan](sej-engine-integration.md). sfx-platform adopts it first, once. It builds `live-circuit/circuit/sej/`: the SEJ source and edit, the canonical feature spec, the strip, the linked reveal, fixture runs, findings, the repair agent's dock and the splitter. This plan uses that engine, names what the page takes from it, and builds none of it again. Where this plan says "the shared plan's decision N", it means a decision of that plan.

**Read against:** sfx-platform at `f310649` (2026-12-09, “Record code read into circuits from its own syntax, on staging and in both apps”), with a clean working tree. sfx-platform's own record of the coding agent at that commit:

- `docs/coding-agent/README.md`;
- `docs/implementation-skills/coding-agent/README.md`;
- `docs/request-coding-agent-backends-2026-12-08.md`;
- `docs/sla/authoring-sla.md`, *Source into declarations*.

Read this plan whole before you change anything. It makes every choice the work needs and gives each one its reason. Nothing in it is open, and nothing in it is for you to decide or to ask the owner about. Where a document in sfx-platform says otherwise, step 1 corrects that document as written here. Where this plan says nothing, the design is the answer: do what it does.

**sfx-website is not the change surface.** Every change this plan names is made in sfx-platform, or in sfx-api where sfx-platform's record already places the coding agent's backend work (“The owner chose that the platform session build this in sfx-api”). Change nothing in sfx-website. Nothing in sfx-platform reads, imports, links or pins sfx-website, during the work or after it:

- no importer;
- no sync;
- no tool pointed at sfx-website;
- no path or URL to it in any file.

Read this plan and the design once, as the specification, and write what they say into sfx-platform's own source. Take the design's JSON and stylesheet as text, changed only where a decision below says. From then on those files are sfx-platform's, changed in place. The adoption commit's message names `53a53a62`. No file does.

**The design's generator.** The design's scenes, their SEJ (each scene's `sejWorld` and each beat's `sej` edits) and its 20 feature files (`data/features/*.feature`) are written by the design's `scripts/sej-sources.mjs`. That script is the generator of the evidence the page's scene replays are held to (`scenes.json.gz`, [Tests](#tests)). sfx-platform never runs it, imports it, ports it or points at it. Its output is taken once, as data, at `53a53a62`, like the rest of the evidence.

## What the owner asked for

The owner, 2026-12-10, of this plan: “What we need is to create an integration document for the sfx-platform as a guide for what to integrate from its current state to cover everything we have here for the coding-agent.”

What the design answers, in the owner's words:

- 2026-12-09: “Create a scene for each language: Node, Python, CSharp, Java. Where we can attached a code file and transform the code into a capability circuit.” And: “The design needs to show how to convert/reverse engineer code from the four languages in separate scenes into SEJ, and then a capability circuity, and then run it live.”
- 2026-12-09: “In the coding agent, we are teach the agent how to transform all types of code to circuits. The key is not implementing bespoke functionality for a specific language or particular code file, but implementing the foundational invariants that apply to all languages and code files so that the transformation process becomes more and more deterministic.”
- 2026-12-09: “We need to develop a scene for multiple use cases of transforming a zip file of Java spring boot code into actual capability circuits. … The coding agent conversations also need the ability to create and save conversations to projects. Simply because we will be ultimateily transforming entire GitHub Repos to Capability Estates or Capability Circuit Groups.”
- 2026-12-09: “Let's also create a scene for importing the circuit-runtime.js and it's 16 dependencies … We need to show how we can create reusable capabilities out of existing code in the codebase, and eplace the existing code with the declared capabilities.” And, of the attempt before: “You can see how the most recent attempt failed.”
- 2026-12-09: “all code displayed needs to have color.” And: “That applies to JSON as well.” And: “the circuits should not be dimmed out.”
- 2026-12-10: “None of the scenes should be ending with something still open.” And: “We're not limited to what's in the API today. The backend serves the frontend once the design declares what is supposed to happen for completeness.”
- 2026-12-08: “It is up to the back end to support the front end. So there are no limits on what we can do.”
- 2026-12-10, of the catalogue's Consumers view: “create the design scene and screens that show how all the foundational invariants and deterministic authoring capabilities and be created directly in the sfx-platform so that the coding-agent … can achieve all 13 use cases (design scenes and screens) successfully.”
- 2026-12-11, of every plan: “We need new integration specs for all these changes we've made so that sfx-platform can align.”
- 2026-12-11, of this design: “the initial SEJ authoring must be derived from the feature spec in the scenes so that we see the connection.”
- 2026-12-11, of every circuit: “when I click on any component in the circuit, that component's specification should be revealed along with it's SEJ. There should be a clear linkage.” And: “Validation issues between the feature write-up and the SEJ needs to be surfaced in circuits, ontology, and anywhere a capability/circuit is inspected.”
- 2026-12-11, of fixtures: “Fixtures are powerful because it enables virtualized testing of the data contracts, even for mocking external providers to ensure the circuit executes on the write contract and payloads.”
- 2026-12-11, of every screen: “On any screen, the user should have access to an agent that can assist in the authoring and repair of a circuit.” And: “the UI should never have frozen panels or frozen sidebars that the user can't resize.”
- 2026-12-10, of every step: “every step in each of the scenes shows the SEJ transformation as the circuit is being built or updated, period. There are no exceptions to this.”
- 2026-12-04, of every integration plan: “There should be no ambiguity in the integration plan and documentation that will confuse an agent or make the agent prompt me for questions.”

## Where sfx-platform stands, and what it keeps

sfx-platform adopted the design in two parts:

- **The conversation:** adopted from the design's working tree on 2026-12-08.
- **Code into a circuit and Code in colour:** adopted at sfx-website `d78f9548` on 2026-12-09.

At `f310649` it has, in both apps:

- **The place.** *Coding agent* at `/circuit/agent` and `/circuit/agent?conversation=<id>`, with the person's conversations as the place's list in the shell.
- **The page.** `live-circuit/circuit/agent.html`, `agent.css` and `agent/`, in the design's look under `@scope (.ca-surface)`. It draws:
  - the thread, and each line opening onto its object at its pinned revision;
  - the live line, the steers, the queue, the composer and Export;
  - the keys;
  - the screen kept per device.
- **The reads and runs.**
  - The three reads, through `clients/api/workspace.mjs`.
  - Every run admitted on the person's word through `POST /sfx/v1/runs`.
  - A message drawn at once as the person's turn.
  - A command that is not published drawn as *Not available yet*, with what follows.
- **The run's circuit in the conversation** (`workbench/js/run-circuits.js`). This is sfx-platform's own addition beyond the design: the run a turn was worked in, drawn in place on its circuits.
- **Code into a circuit.**
  - A file that starts a turn is sent as `read-code-into-circuit`, after `keep-agent-attachment`.
  - The program it answers is held to `agent-program.v1`, which already carries SRC-06 provenance.
  - Every program level is drawn by `agent/js/program.js`, the circuit by Maintenance's engine, and never faded.
- **Code in colour.** Seven profiles (Java, Gherkin, JSON, JavaScript, Python, C#, sej-decisions), drawn by the app's lexer and palette.
- **On staging:**
  - All nine conversation commands are served, since catalogue generation 27.
  - `read-code-into-circuit` derives its reading from the parse, since generation 34. It parses JavaScript and TypeScript with `parse-node-syntax`, and Python with `parse-python-syntax`.
  - C# and Java are refused `AGENT_CODE_MAPPINGS_NOT_DECLARED`.
  - `run-code-on-examples` is not built.
  - A steer, Stop and Resume are kept as the person's word, but nothing acts on them yet.
  - A turn's lines arrive when its run answers.
- **Tests.** `agent/agent.test.mjs` (23), `program.test.mjs` (10), `syntax.test.mjs` (7), `workbench/run-circuits.test.mjs`, `shell.test.mjs` and `shell-parity.test.mjs`. `docs/coding-agent/design/code-scenes.json.gz` is their test-only evidence: the four code scenes at `d78f9548`.

**All of that stays and behaves as it does today.** That includes the run's circuit in the conversation, which the design does not draw. Every test that passes today passes after the work. The only exceptions are the tests whose contract this plan revises by name (decisions 2 and 4), and those are revised in the same change. A change to any other behaviour is a defect.

**One reading changes on purpose.** Sent from the page on 2026-12-10, `circuit-runtime.js` was read alone into one circuit of 66 steps (runs `7b508616` and `469030b0`). That is the attempt the owner called failed. What the person asked for there was reusable capabilities, and decision 7 is how that request is answered. A single file sent and asked for its circuit is still read as it is today.

## What the design adds since sfx-platform adopted it

| Area | The design at `53a53a62` | sfx-platform at `f310649` | Decision |
|---|---|---|---|
| Projects | Conversations kept in projects: the sidebar's projects, a conversation's menu, a project's page, a composer that starts a conversation inside the project | Not drawn. `arrange-agent-conversation` is served but not drawn | 4 |
| A repository | A zip attached and read with the profiles its build names into a circuit group: its ways in, what two share, coverage, a learned rule, every circuit checked against the application, run live with the shared circuit nested | Not built | 5, 6 |
| Existing code into capabilities | The whole import graph read, every function weighed by what it does, the capabilities checked against the code, each body replaced by a call, the codebase's own tests on the code and as replaced, a pull request where the code lives | Not built; one file is read into one circuit | 7 |
| The program | Ways in (`entry.trigger` and its members), the parameters a caller hands on, 28 construct kinds, calls bound by reference within a group, a call that runs only when its request is composed, pins, the code's NaN, rows written and requests sent, examples that are the codebase's own tests | `agent-program.v1`: 16 construct kinds, none of these members | 2 |
| Checking against the code | What the code (or the application) returned, raised, sent and wrote on every example, beside the circuit | `observed` is null, and nothing runs the code | 8 |
| A turn as it goes | Each line as it lands; a steer and a stop taken at the next checkpoint; the run lit as each step is told; the turn ending complete | Lines arrive at the answer; steer, stop and resume are only kept | 9 |
| Destinations | Circuit Maintenance at a beat of an authoring, Run Analysis at a claim, and back to the same place | Maintenance at a run and a capability | 10 |
| Code in colour | Also YAML, XML and SQL (a Spring Boot repository's `application.yml`, `pom.xml` and `schema.sql`) | Seven profiles | 11 |
| The vocabulary | Every construct kind, way in, effect, verdict, rounding mode and SEJ operator, with its words and glyph | None | 12 |
| The shared engine | Every circuit, strip, reveal, fixture run and finding drawn by circuit maintenance's shared SEJ engine, with no SEJ code of the page's own | Circuits by Maintenance's engine; no shared `sej/` yet | 15 |
| SEJ by revision | Each program's SEJ source at every revision, its feature spec in it; a line comparing two revisions drawn by the shared strip | No SEJ source; no strip | 16 |
| The feature spec | Every program's capability begins from the canonical feature spec the agent writes from the code (20 specs); the code line, the circuit line and each chip of a group open it; the pickup and dividend capabilities carry theirs | None | 17 |
| The linked reveal | A click on any part of a circuit opens the expression it holds beside the piece of the spec it comes from | Not built | 18 |
| Fixtures | A program's examples run virtually through its circuit, every call mocked, each request held to its provider's contract; a conditional call (`calls[].when`) not made where its request is null | None | 19 |
| Spec findings | Where the spec and the SEJ disagree, raised in the spec's level (`stock-reorder` and `run-executed` at revision 1, cleared at 2) | None | 20 |
| The repair agent | The shell's dock on this page, over the capability a line opened | Not built | 21 |
| Panels | The rail, the conversations and the conversation resizable, hidden and brought back, their sizes kept | Not built | 22 |
| The scenes as tests | All 13 scenes, 274 beats, each held to the facts the design pins, with each beat's SEJ edits | The four code scenes, and no scene replayed against the page's step | Tests |
| The backend | 32 needs of the coding agent's own and 6 shared with circuit maintenance, each made one way | 9 commands and `read-code-into-circuit` served | 13, 14 |

## What you must not do

1. **Do not rebuild what is there.** Extend the page, its contracts and its tests in place. No second page, no second controller and no second engine.
2. **Do not read code in the page.** The page draws readings. The estate reads, under the authoring SLA's *Source into declarations* (decision 3). None of these ships, and none is ported:
   - the design's `js/reading.js` and `js/replace.js`;
   - the regular expressions in its profiles;
   - `scripts/code-run.mjs` and its harnesses;
   - `scripts/sej-sources.mjs` and `scripts/programs.mjs`.

   They are the design's simulation of the backend and its generators. Their data is the worked example of what the backend answers. The design's `js/operators.js` is not among them: decision 19 adopts it as the page's evaluator operators.
3. **Keep no SEJ code of the page's own.** No SEJ evaluator, diff, strip, reveal, spec, fixture runner, finding rule, repair or splitter is written in `agent/`. The page imports them from `live-circuit/circuit/sej/` (decision 15). The design's `js/sej.js` and `js/scene.js` are not ported: the first is the design's traces over the shared evaluator, the second the design's player.
4. **Name nothing particular in code.** No module of the page names any of these as a string literal. The guard test enforces it from the data ([Tests](#tests), 4):
   - a language or a framework;
   - a file, or an extension;
   - a capability or a rule;
   - a construct kind, an effect or a verdict.
5. **Put no words in code.** Every word is in `agent/data/surface.json`, `agent/data/transform.json`, the shared engine's surface data (the strip's, the spec's, the fixtures', the findings' and the splitter's words) or what a read answers.
6. **Invent no reads.**
   - No sfx-api operation.
   - Opening, switching, reloading and opening a line admit nothing.
   - Only the person's word admits a run.
7. **Ship nothing synthetic.** The design's scenes, conversations, programs, repositories and code runs are test evidence in `docs/coding-agent/design/`, never served.
8. **Fade no circuit and no chip.** A group plays at full strength, as a single circuit does.
9. **Bind nothing to a capability that does not exist,** and declare nothing a check has not held. That covers a reading's call, a group's pin and a replacement's capability.
10. **Never turn the clock, a timer, the page or the network into a capability.** A function that draws, calls out, keeps state or reads the clock stays code, and what stays code is what calls the capabilities.
11. **Do not join the coding agent's projects to the shell's Projects place.** They share no data (decision 4).
12. **Change nothing in sfx-website.**

## Decisions

Each decision is made. Its reason follows it.

### 1. The page grows in place

The page keeps its address, its files and its modules. It gains four modules and three contracts. It also imports the shared engine (decision 15).

| sfx-platform | From the design | What it does |
|---|---|---|
| `agent/js/repo.js` | `js/repo.js` | What a line about a repository opens onto: the repository, its ways in, coverage, the group, a rule, the checks |
| `agent/js/group.js` | `js/group.js` | The circuit group, drawn with Maintenance's estate drawing (`workbench/js/estate.js`) and its circuits with `layout.js`, `draw.js` and `lights.js`, as `run-circuits.js` already reaches them |
| `agent/js/reuse.js` | `js/reuse.js` | What a line about a codebase whose functions become capabilities opens onto: the graph, every member weighed, the replacement, the tests, the proposal |
| `agent/js/operators.js` | `js/operators.js` | The SEJ operators `transform.json` `operators` declares, registered with `sej/js/sej.js` `declare`, so the page's fixture runs and reveals evaluate a capability made from code (decision 19) |
| `agent/contracts/repository.schema.json` | `contracts/repo.draft.schema.json`, and the readings `js/reading.js` answers | `agent-repository.v1`, decision 5 |
| `agent/contracts/code-run.schema.json` | `contracts/code-runs.draft.schema.json` | `agent-code-run.v1`, decision 8 |
| `agent/contracts/proposal.schema.json` | `contracts/repo.draft.schema.json` `replace` | `agent-proposal.v1`, decision 7 |
| `agent/contracts/transform.schema.json`, `agent/data/transform.json` | `contracts/transform.draft.schema.json`, `data/transform.json` | The vocabulary, decision 12 |

These revise in place:

- `program.schema.json` (decision 2);
- `conversation.schema.json`, `list.schema.json`, `view.schema.json`, `surface.schema.json` and `look.schema.json` (decisions 4 to 7, 17 to 19 and 22);
- `languages.json` (decision 11);
- `commands.json` (decision 5).

`web-assets.mjs`:

- `agentModules` gains `repo`, `group`, `reuse` and `operators`;
- the page loads `sej/` as the shell serves it to every page (the shared plan's files);
- the registry's new documents and contracts are served as its others are.

`deploy/frontend/build.sh` checks them, and the desktop serves the same list.

**Reason:** the page already draws the design's conversation from data under contracts, and every new screen is a line that opens three levels down, as the program's lines do. Each design module answers its own line kinds (`REPO_KINDS`, `REUSE_KINDS`), so each one carries over as one module beside `program.js`.

### 2. The program, revision 2

`program.schema.json` becomes `agent-program.v2`:

- **It keeps all of v1,** with `provenance` (SRC-06) as it is.
- **It gains every member the design's program contract gained since `d78f9548`:**
  - `repo`: the run whose output is the repository reading the program was read from;
  - `entry.trigger` (`route`, `schedule`, `shared` or `function`), with `verb`, `path`, `cron`, `zone`, `class`, `member`, `params` and `hands`;
  - `constructs[].file`;
  - the construct kinds `entry`, `config`, `constant`, `loop`, `shared`, `transaction`, `fraction`, `text`, `time`, `order`, `fold` and `reuse`, making 28;
  - `calls[].binds` (`group`: another circuit of the same group, by reference), `calls[].when`, `calls[].table` and `calls[].need`;
  - `revisions[].pins`;
  - `parity.returns[].none`;
  - `parity.effects` (the rows written and the requests sent, compared);
  - `examples[].test`.
- **It gains `revisions[].source`,** which is this plan's own member, not the design's: the program's SEJ source at that revision, held to `sej/contracts/sej-source.schema.json`, its canonical feature spec in its `feature`, its examples as fixtures (each with `expect`, the outcome the code ends at), and each call a step whose `when` is the call's `calls[].when`. The reading answers it at every revision (needs `read-code` and `read-repository`). The design works the same sources out from its program data with `scripts/sej-sources.mjs`, and keeps them in its bundle as `sej.programs`: they are the worked example of what the reading answers.
- **Each new member is optional** wherever the design's contract leaves it optional. So every kept `agent-program.v1` output still holds, and `contractId` takes both `agent-program.v1` and `agent-program.v2`.
- **`code` is absent when `repo` is present.** A repository's files are in its reading, once.
- **`observed` names a run.** It is the run whose output is what the code returned (decision 8), with the digest of the code it ran. It is never an inline copy, and it is null until the code has run.

**Reason:** kept occurrences never change, so a page that reads v2 must still read v1. A program read from a repository, or replaced, is still a program, and every level `program.js` draws applies to it. `revisions[].source` is in the reading's answer because the spec, the reveal, the fixtures and the strip are all drawn from the source, and a program not yet declared has no declaration to read it from. Deriving it in the page would be the page reading code, which rule 2 of *What you must not do* forbids. A v1 program has no source, and is drawn as it is today, with no spec, fixtures or findings level.

### 3. Reading code is the estate's, by each language's mechanics

The authoring SLA's *Source into declarations* governs every reading, and the design's ratchet is the same rule. Where the design says one thing, the SLA's element of the reading is:

| The design says | The reading's element |
|---|---|
| A profile | A language's mapping authority (`node-syntax-mappings`, `python-syntax-mappings`; then C#'s, Java's, and Spring Boot's as a framework authority), with its id, version and digest |
| A construct read by a rule | A derived element: its node, type and span, under the parser's and the authority's revisions (SRC-02, SRC-06) |
| A construct left to the model | An inferred element: a typed question, its model role and its run (SRC-05, SRC-06) |
| A rule learned | A forward revision of that authority, with the example that proved it (SRC-03) |

So:

- the page draws *by rule* for `derived` and *by the model* for `inferred`;
- a profile is the authority a reading's provenance names;
- a rule's level reads that authority by its digest, through `read-declaration`.

The design's regular-expression profiles are the design's own reader. They are never authorities, and nothing in sfx-platform or the estate copies them.

For a framework, the design's profile `applies` says which files it reads:

- **The files:** the extensions its authority reads.
- **When:** only in a repository whose build file declares the framework. Spring Boot's applies where `pom.xml` declares `spring-boot-starter`.

**Reason:** sfx-platform's governing SLA already holds that structure is derived and never prompt text. Where the source is silent, a model answers only typed questions, and a construct an authority does not map is a forward revision of it. That is the design's ratchet in the SLA's words. The page draws the same thing either way: what was read by rule, what was left to the model, and the rule that was learned.

### 4. Projects

A project holds conversations, and what they read by reference: a source by its digest, and a circuit group by its revision. It is kept with the person in the identity database (need `project-store`).

**In the shell's list.** The place's list draws the design's sidebar:

- **Its projects,** each one with:
  - its colour;
  - its conversation count;
  - its conversations;
  - what it holds while it is open (`holds`).
- ***New project*** and its naming form. Its words are `side.newProject`, `namePlaceholder`, `cancel` and `create`.
- **The conversations in no project,** below the projects.
- **Each conversation's menu** (`side.options`): *Move to project*, each project, *Remove from {project}*, and a new project made for it.

Making this happen:

- `shell/contracts/navigation.schema.json` gains a list's `groups`.
- The `pp-list` block draws them.
- `shell.list()` takes `{ items, groups, current, said }`.
- The colours are the design's `wb-pc-*` (`gold`, `green`, `indigo`, `orchid`), styled by the shell's stylesheet. A new project takes the next colour in `look.projects.colors`.

Both apps' parity recordings are made again with `tools/live-circuit/parity-record.mjs`.

**A project's page** is `/circuit/agent?project=<id>`. It draws the design's project page (`surface.projects`):

- its source: the zip, its stack and its files;
- its circuit group at its last revision, with how much of it was read by rule;
- the authorities that read it, as icons;
- its conversations.

Its composer starts a conversation inside the project, and that conversation already has the group (`composer.placeholderProject`). Nothing is attached again.

**What it reads and admits.**

- `list-agent-conversations` answers the person's projects beside their conversations. `list.schema.json` gains `projects`.
- `arrange-agent-conversation` makes a project (its name and colour) and moves a conversation into it or out of it.
- Opening a project's page reads its repository reading once, when it holds one.

**The shell's Projects place** (`/circuit/projects/{section}`: portfolio, overview, tasks, plan, review, evidence) is a different thing, and stays as it is. Nothing links the two.

**Reason:** the design draws projects in the conversation list, holding conversations, a source and a group. The Projects place holds an engineering portfolio's tasks and plans. Joining them would make each carry the other's data.

### 5. A repository attached, and its reading

The composer takes a zip. The design's `composer.accept` and `localSub` are taken as they are.

A message that starts a turn with a zip is sent as `read-repository-into-circuits`:

- **When:** after `keep-agent-attachment`, as a code file is sent through `read-code-into-circuit` today.
- **In `commands.json`:** the command, `kind: run`, `reads: [".zip"]`, and its `why`: “The file was kept, and nothing was read into circuits.”
- **The request:** `{conversationId, messageId, text, file: {name, digest}}`. It names the kept zip by its digest, and its bytes go nowhere but `keep-agent-attachment`. In the same generation, `read-code-into-circuit` takes a file by its digest too.

**Its output is `agent-repository.v1`.** For its fields, the worked examples are the design's `data/repos/*.json` and the readings `js/reading.js` answers for them. It holds:

- **The repository:**
  - its attachment digest and its build file;
  - its stack, each part as the build file says it;
  - its files: path, digest, language by extension and text, each once;
  - its test files.
- **For reuse:** the file the person starts from (`start`).
- **Each revision of its reading:**
  - the authorities it was read with;
  - its ways in, each with its trigger and the run whose output is its program;
  - the members two ways in share, and the call graph;
  - each construct, derived or inferred;
  - the pins.
- **For reuse:**
  - the import graph from the start;
  - every member weighed: its verdict, effects, callers and module (decision 7).

**The lines.** A line about the repository names that run in `object.repo`. A line about one of its circuits names its program's run in `object.program`, as today. A rule line names `object.rule`, as `{authority, version, rule}`.

**Reason:** a repository is the same work as a file at a larger scope. The page sends it the way it sends a file, reads its answer the way it reads a program, and keeps the zip once, by digest. Cost then grows with what the person opens, never with the repository, which is the owner's rule for everything referenced.

### 6. The circuit group

`agent/js/group.js` draws a repository's circuits as one group, the way Maintenance's estate view draws a run across the estate:

- each circuit is a chip holding its own scenario circuit blueprint, in Maintenance's own drawing at the chip's scale;
- an arrow runs from a pin over each step that invokes another circuit of the group;
- the circuits the code enters stand in a column, and the ones they share stand to their right;
- each chip says how its code is entered (a route, a schedule, shared), and whether its circuit returns what the code returns;
- the whole group is fitted to the view.

A chip opens its circuit's program. Each chip's circuit comes from its program's `built` at the group's revision. The page reads each program not yet read, two at a time, as Maintenance reads circuits.

A group line with `object.live` plays the run:

- the running circuit lights as its steps are told (decision 9);
- a shared circuit lights, nested, once the step that invokes it is out;
- nothing is faded.

**Reason:** the owner asked for the estate view's chips, each holding the circuit's own blueprint, and sfx-platform already draws them (`run-circuits.js` over `drawEstate`). The group is the same drawing, with its circuits taken from the programs rather than a run's capabilities.

### 7. Existing code into reusable capabilities

The design's extract rules (`transform.json` `extract`) are the rules the backend works by, and the order the turn tells them in:

1. **Read the whole graph.** Every file the start imports is read, and every file those import, never one file alone.
2. **Weigh each function by its effects.** Its effects are read by rule (drawing, the network, storage, the clock, timers, chance, the browser, state), and what a function calls is carried to it.
3. **A function that draws, calls out, keeps state or reads the clock stays code.**
4. **A function that takes and gives data, with no effect, becomes a capability** where another module calls it. Where only its own module calls it, it *could* become one.
5. **A call is bound only to a capability that exists.**
6. **Each capability is checked against the function it stands in for,** on the codebase's own tests and examples, before anything is replaced.
7. **The function's body becomes a call of the capability,** its revision and digest pinned beside the code. Its head stays.
8. **The codebase's own tests run again on the replaced code.** The change goes to the repository the code came from, as a pull request, and nowhere else.

Text, times, orderings, folds and fractions never keep a function code. SEJ says them with the declared operators (need `sej-text-time-order`), and a capability that runs another binds it by reference.

**The page draws it** with `agent/js/reuse.js`, from:

- the reading's graph and weighing (decision 5);
- the code runs (decision 8);
- `agent-proposal.v1`, which `propose-repository-change` answers. It holds:
  - each member replaced: its head kept, its body as a call;
  - the module that runs each capability in the code's own process (need `in-process-capability`) and the pins beside it;
  - the pull request: the repository, the base commit, the branch, its address and its files.

**The levels:**

- the graph;
- every member weighed, by its verdict's and effects' glyphs, each saying what it stands for on hover and focus;
- the SEJ a capability's text, times and orders are said in, with the operators named;
- the replacement as before and after;
- the codebase's own tests, on the code as it was and as replaced;
- the proposal.

**The person's word.** The capabilities are declared, and the code replaced, only on the person's word. It is an approval line, admitted as `send-agent-message`, as an approval is today. OV3's turn then does the rest:

- it declares each capability (`author-capability`, and the estate stores each);
- it runs the tests (`run-application-on-examples`);
- it proposes the change (`propose-repository-change`).

**Reason:** this is the design's answer to “You can see how the most recent attempt failed”. The failed attempt read one file into one capability, bound the clock and timers to capabilities nobody declared, and left calls bound to nothing. These are the rules that prevent each of those, and each is held by a check the design runs.

### 8. Checking against the code

`run-code-on-examples` (a file) and `run-application-on-examples` (a repository as its own application, and a codebase's own tests on its code and as replaced) each answer `agent-code-run.v1`. For its fields, the worked example is the design's `data/code-runs.json`. On each example it holds:

- what the code returned or raised;
- what it sent, and every row it wrote;
- the runtime that ran it;
- the digest of what it ran.

A line about a parity, a check or the tests names that run, as `object.ran`. The page reads its output once, when the line is opened or shown.

**Where the code runs.**

- Both commands answer from the capability `run-in-sandbox`, which the catalogue design names.
- It runs a person's code on Google Cloud, in the GKE Autopilot cluster the migration stands ([the GCP plan](../designs/gcp-cluster/README.md)), as one GKE Sandbox (gVisor) Pod per request.
- A NetworkPolicy denies the Pod all egress.
- Every call the code makes outside itself is answered by the example's given answer, through a stub in the Pod.
- An application's database is stood up in the Pod and seeded from the examples' answers.
- Each toolchain comes from a digest-pinned image, and a repository's dependencies come from a digest-pinned package set (SRC-04). Nothing is installed at run time.
- A dependency the set lacks is answered as unresolved, and named, and that answer is drawn.
- Java runs here with its JDK and Maven, and every other language the same way: the sandbox, not the kernel, runs a person's code.

**Reason:**

- The design's need is “sandboxed, … never the network”.
- The migration places every new workload on Google Cloud and nothing new on Azure.
- gVisor is how GKE isolates code nobody reviewed.
- sfx-platform's record leaves this choice to the owner. The owner's standing rule is that nothing but a breach of the target architecture needs the owner's decision, and this holds to it. Step 1 records it as decided.

### 9. A turn as it goes

The page already applies every `turn` and `line` event the stream carries. Once the backend tells a working turn's lines as they land (needs `agent-turns`, `pinned-lines` and `live-run`), it draws each one as it arrives, with no change of its own except these:

- **A steer.** The line acknowledging it at the next checkpoint marks the turn. The work before the mark was done before the correction, and the work after it is the corrected work.
- **A stop.** It is requested at once, and confirmed at the checkpoint.
- **A program's or a group's live run** lights each step as its line arrives.
- **A turn ends complete.** Its finish says what changed and what was checked.

A turn kept before this change is drawn as it was kept. The page draws what a read holds, and a kept occurrence does not change.

**Reason:** the stream and the page's `apply` already carry lines one at a time. What is missing is the turn telling them while it works, which is OV3's part, under the turn foundation's fixtures.

### 10. Destinations, and the way back

A line that names a destination opens that place at what the line names, and the person comes back to the conversation where they left it.

**Circuit Maintenance, at a beat:**

- The address is `/circuit/maintenance?run=<the authoring's run>&open=<capability>&sel=<the beat's part>`. `run` and `open` are what *Maintain ↗* uses today.
- The link carries `back=/circuit/agent?conversation=<id>`.
- The shell's trail on that page draws *Back to {title}* when `back` names an address of the shell's own places.
- Coming back restores the conversation from the screen state the page keeps per device: the lines open, the anchor and the draft. The page already does this when it returns from Explorer.

**Run Analysis, at a claim:**

- Run Analysis is not a place of sfx-platform yet. [Its own integration plan](run-analysis-integration.md) brings it in, at `/circuit/run-analysis`.
- Until that place is served, a claim line opens onto its object in the conversation, three levels down, as the page draws it today.
- Its destination link is drawn as not available yet, in the page's words, the way an unpublished command is.
- Once the place is served, the link opens it at `run` and `claim`, with `back`, as above.

**Reason:** in sfx-platform every place is a page of the one shell, and the page already keeps its screen per device. So a link and a back crumb give the design's “opens at the place and hands back” without drawing one place inside another.

### 11. Code in colour: YAML, XML and SQL

`agent/data/languages.json` adopts the app's `yaml`, `xml` and `sql` profiles value for value, from the app's `src/policy/learning-source.json` at `53a53a62`, the way it adopted Java and Gherkin. `adopted` names that revision.

A repository's files are drawn in the profile that lists their extension. A file no profile lists is drawn as text, and named as such.

`syntax.test.mjs` compiles every grammar and holds every role to a palette colour in both themes.

**Reason:** the warehouse service's `application.yml`, `pom.xml` and `schema.sql` are shown, and the owner's rule is that all code shown is in colour.

### 12. The vocabulary

`agent/data/transform.json` is the design's `data/transform.json`, held by `transform.schema.json`. It is the page's words and glyphs for:

- each construct kind and the parts it becomes;
- each way in;
- each effect and each verdict;
- each rounding mode;
- the ratchet and the extract rules;
- each SEJ operator.

The page draws from it, and decides nothing by it. The rules themselves are the estate's and the catalogue's (decisions 3 and 7).

A test holds that every kind, effect, verdict, trigger and operator a kept reading names is in the vocabulary ([Tests](#tests), 3).

**Reason:** the screens name these by glyph and word in every reading. Keeping them as the page's data is how no word or glyph lives in code. The design keeps the same file for the same reason.

### 13. The backend needs, and where each stands

Each need is made exactly one way, as the catalogue design's `data/consumers/coding-agent.json` says. What stands today is sfx-platform's own record at `f310649`. Where that record is silent, step 1 reads the active generation's manifest and records what it finds.

The every-use-case needs (every conversation relies on them):

| Need | Made as | Stands today |
|---|---|---|
| `list-conversations`, `read-conversation`, `follow-conversations` | Commands `list-agent-conversations`, `read-agent-conversation`, `follow-agent-conversations` | Served (generation 27) |
| `send-message` | Command `send-agent-message` | Served |
| `conversation-store` | SQL, identity database | Served |
| `agent-turns` | Foundation `checkpoints` (OV3's turn) | Not built |

The needs particular use cases rely on:

| Need | Made as | Stands today | Shown in |
|---|---|---|---|
| `withdraw-message`, `stop-turn`, `resume-turn` | Commands `withdraw-agent-message`, `stop-agent-turn`, `resume-agent-turn` | Served; nothing acts on them until `agent-turns` | Resilience |
| `arrange-conversation` | Command `arrange-agent-conversation` | Served; drawn once decision 4 is built | Repository, project |
| `keep-attachment` | Command `keep-agent-attachment` | Served | Dividend, and every scene that attaches a file |
| `pinned-lines` | Foundation `pins` | Not recorded | Pickup |
| `destination-at` | The page (decision 10) | Maintenance at a run | Blocked, dividend |
| `kernel-evidence` | Command `verify` | Not recorded | Pickup |
| `read-code` | Command `read-code-into-circuit` | Served for JavaScript, TypeScript and Python. C# and Java wait on `reading-profiles` | Node, Python, C#, Java |
| `run-code` | Command `run-code-on-examples` | Not built | Node, Python, C#, Java |
| `code-decimals` | Foundation `decimals` | Not recorded | Python |
| `live-run` | Foundation `told-as-it-lands` | Not built | the four code scenes |
| `code-colour` | The page (decision 11) | Seven profiles | every scene |
| `read-repository` | Command `read-repository-into-circuits` | Not built | Repository, reuse |
| `run-application` | Command `run-application-on-examples` | Not built | Repository, reuse |
| `reading-profiles` | Foundation `profiles`: the mapping authorities, by revision. Node and Python declared; C#, Java and Spring Boot to declare | Partly | Repository, reuse, C#, Java |
| `nested-circuit` | Foundation `pinned-group` | Not built | Repository |
| `sql-database-writer` | Authored by `author-capability` | Not built | Repository |
| `conditional-step` | Foundation `when-step` | Not built | Repository |
| `steps-as-one-unit` | Foundation `step-unit` | Not built | Repository |
| `schedule-trigger` | Foundation `schedule` | Not built | Repository, project |
| `project-store` | SQL, identity database | Not built | Repository, project |
| `pure-capability` | Foundation `no-provider` | Not built | Reuse |
| `sej-text-time-order` | Foundation `text-time-order` | Not built | Reuse |
| `in-process-capability` | Foundation `in-process` | Not built | Reuse |
| `source-change` | Command `propose-repository-change` | Not built | Reuse |
| Shared: `author-capability`, `read-declaration`, `search-catalogue`, `verify` | Commands | Not recorded | Dividend, pickup, the code scenes |
| Shared: `store-declaration` | SQL, estate database | Not recorded | Dividend, the code scenes |
| Shared: `decimal-arithmetic` | Foundation `decimals` | Not recorded | Python |

**The readings answer each revision's SEJ source.** `read-code` and `read-repository` answer, for every program at every revision, `revisions[].source`: its SEJ source with its feature spec (decision 2). A need's fixtures hold it to `sej-source.schema.json`.

**Every need's specification** is the coding agent's `data/needs.json` (what, where, and the scene steps that show it) and the consumer's `makes` entry (how it is made, and its fixtures). Each fixture is taken from the coding agent's own examples, and every file a fixture reads is held by its sha256.

**How each kind of need is made:**

- **A command:** built in sfx-api's catalogue, as `read-code-into-circuit` was, then published and activated from the API catalogue page.
- **A foundation:** an addition to a contract the catalogue publishes. It is carried in its generation's manifest by digest, and every kernel answers its fixtures when the generation is activated.
- **SQL:** run from the API catalogue's SQL view, batch by batch.
- **An authored capability:** written whole by `author-capability`, and stored by the estate against its digest.
- **A C#, Java or Spring Boot mapping authority:** estate work, under the SLA's provider rules.
  - C# has its parser already: `parse-csharp-source`, on `tree-sitter-csharp`.
  - Java's parser is declared the same way: as a `DEPENDENCY` and a provider profile over `tree-sitter-java`.

**Reason:** the catalogue design already decides how every need is made, with its fixtures. This plan adds only where each stands in sfx-platform today, so the order of work can follow it.

### 14. The needs are made from the API catalogue's Consumers view

The API catalogue's Consumers view is where every need in decision 13 is seen and made. [The API catalogue's plan](api-catalogue-maintenance-integration.md) builds it (its decisions 5 and 6), with `data/consumers/coding-agent.json`: the coding agent's 13 use cases and its 38 needs. This plan builds nothing of it.

What this plan does with it:

- each need is made from that view, by its real runs, in the order the catalogue design's four scenes chain (`agent-conversations`, `agent-authoring`, `agent-code`, `agent-repository`);
- each generation is published and activated from the API catalogue page, and its fixtures pass on every kernel before it is active;
- as each need is served, its row in decision 13 is updated in the request (step 1, 5).

**Reason:** the owner asked that these needs “be created directly in the sfx-platform so that the coding-agent … can achieve all 13 use cases”. The Consumers view is that design, and one plan builds it. A second description here would be a second specification of the same view, and the two would drift.

### 15. The page draws with the shared engine

Every circuit, strip, reveal, fixture run, finding and repair on this page is drawn with `live-circuit/circuit/sej/`, which the shared plan builds. The page keeps no copy of any of it.

What the page uses, by module:

| `sej/` | What the page uses | Where (decision) |
|---|---|---|
| `js/sej.js` | `evaluate` for every value a level works out on an example; `declare` for the page's operators | 18, 19 |
| `js/from-sej.js` | `fixtureRunOf` | 19 |
| `js/feature.js` | `gherkinOf`, `structureOfGherkin`, `specOfPart`, `featureFindingsOf` | 17, 18, 20 |
| `js/sej-strip.js` | `stripOfSources`, `stripHtmlOf`, `fixtureHtmlOf`, `linkedRevealHtmlOf` | 16, 18, 19 |
| `js/repair.js` | through the shell's dock: `repairOf`, `proveRepair` | 21 |
| `js/splitter.js` | `resizable` | 22 |
| `data/sej.json` | the strip's blocks and lines, the fixture panel's glyphs, `feature.rules` and their levels | 16 to 20 |

The circuit itself is still drawn by Maintenance's `layout.js`, `draw.js` and `lights.js`, as `program.js` and `run-circuits.js` draw it today, and a group by Maintenance's estate drawing (decision 6).

What moves onto `sej/` and is deleted from `agent/`:

- **A revision compared.** Wherever `program.js` compares two revisions of a program's SEJ today, it draws the shared strip instead (decision 16), and its own comparison is deleted.
- **A value worked out.** Wherever `agent/js/` evaluates SEJ today, it calls `sej/js/sej.js` `evaluate`, and any evaluator of its own is deleted.
- **The look.** The strip, fixture, reveal, spec and splitter rules come from `sej/sej.css`. `agent.css` keeps none of them.

The design's `js/sej.js` (its traces over the shared evaluator) and `js/scene.js` (its player's replay) are not ported. The page's own code for these levels is only where each is opened and what it is handed: decisions 16 to 22 name each.

**Reason:** the owner's rule is one engine for every page, so the coding agent, Maintenance, the API catalogue and Run Analysis agree on what a capability's SEJ, spec and circuit are. The design keeps no SEJ code of its own and imports every piece from circuit maintenance's foundation, so the page does the same with `sej/`.

### 16. SEJ by revision, and the strip

A program's SEJ source at each revision is `revisions[].source` (decision 2). A declared capability's SEJ source at a revision is its declaration's, read once by its digest with `read-declaration`, as a line's pinned object is read today. Its feature spec is the declaration's FEATURE definition (the shared plan's decision 3).

The page draws the shared strip wherever a line compares two revisions. The design does it at three places:

- **A program's SEJ at a later revision** (the `sej` line with a base revision): `stripOfSources` of the source at the base against the source at the line's revision, drawn by `stripHtmlOf`. The program's SEJ beside the code, the whole SEJ and what it works out stay as further levels, as the design draws them.
- **A capability's revisions** (the pickup check's earlier edit, and the correction's revisions compared through the edit): the strip of the revision before against the revision after.
- **An expression's tries** (the dividend's selection, each try against the one before it).

Each strip shows every changed expression previewed on the capability's examples, the spec lines it changed and the telemetry it changed, or that each is unchanged. That is the shared engine's (the shared plan's decision 2).

The strip under each beat while a scene plays is the design's player's (`stripAt`, in the `pl-strip` panel). The page has no player, and draws no strip under a line that compares nothing. The scenes' per-beat edits are held by the replay test instead ([Tests](#tests), 5).

**Reason:** the design shows the SEJ transformation at every step through its player, and in the conversation wherever a line compares two revisions. The page draws what the conversation draws. The scenes' edits, written by the design's generator, are the evidence that every step that builds or updates a circuit carries its transformation, and the replay holds the page to them.

### 17. Every capability begins from its feature spec

The agent's first artifact for every program is its canonical feature spec: written from the code it read and the blueprint, it holds:

- the purpose and the story;
- the input;
- each outcome and the answer that decides it;
- the providers its calls bind, and another circuit of the group by that circuit's own spec;
- each scenario, with the examples that end where it does.

The reading answers it at revision 1 in `revisions[].source.feature`, and the SEJ is scaffolded from it. Every later revision's source carries the spec kept in step (the shared engine's `applySejEdits`).

**Where the page draws the spec level.** It is one level, named by the shared words' feature-panel title:

| Line | The spec at | In the design's scenes |
|---|---|---|
| The code (`code`) | revision 1, the spec the agent wrote first | `spec` in `node`, `python`, `csharp`, `java` |
| The circuit (`built`) | the line's revision | every code scene |
| A chip of a group, opened | that circuit's revision in the group | `spec` in `repository` and `reuse` |
| The dividend's blueprint | the session's first source | `spec` in `dividend` |
| The pickup capability (`created`) | the line's revision | `spec` in `pickup` |

**What the level draws:**

- the spec's id;
- its outline, from `structureOfGherkin`, each entry by its glyph from `sej/data/sej.json`;
- the feature file, `gherkinOf` of the spec, in colour with the app's Gherkin profile (already in `languages.json`);
- its findings (decision 20).

The page authors no spec and edits none. The agent writes it, and the person reads it. A change the person wants is a message to the turn, as any correction is.

**Reason:** the owner: “the initial SEJ authoring must be derived from the feature spec in the scenes so that we see the connection.” On this page the agent is the author, so the spec arrives with the reading. Where the person authors, in Maintenance and the API catalogue, the shared plan's spec editor serves them.

### 18. A click on any part reveals its spec beside its SEJ

Every part of every circuit the page draws is a button. That covers a program's circuit at a revision, and a chip's circuit in a group once opened. A click opens, under the level the circuit is drawn in, the part's reveal: `linkedRevealHtmlOf(specOfPart(feature, part), sej)`.

The SEJ half is the page's own, from the program's built circuit at that revision (the design's `revealOf` in `js/program.js`). Each part holds this:

| Part | What it holds |
|---|---|
| A step | The expression it works out; a step that composes a request holds the request it composes |
| A slot, a provider or a binding | What the step it serves sends |
| A model | The step it serves |
| An outcome | The expression that selects it |
| The result | The expression that maps every answer onto the capability's result |
| Any other part | Nothing, and the reveal says so |

Each expression is drawn in colour and run on the program's example with `sej/js/sej.js`. Where the run never reached it, the reveal says so and shows no value. A slot and a model are linked to the spec of the step they serve, and the input to the spec's event. The expressions come from Maintenance's `declaration.js` (`configurationOf`, `selectsOf`, `returnOf`), as `program.js` already reaches Maintenance.

The words are `surface.program.reveal`: `title`, `sends`, `none`, `preview`, `notRun`, `selects`, `result`. A reveal reads nothing beyond the program already read, and admits nothing.

The design's scenes click a step, an outcome and a binding (`reveal-step`, `reveal-outcome`, `reveal-binding` in each code scene), a chip and its parts (`reveal-chip` in `project` and `reuse`).

**Reason:** the owner: “when I click on any component in the circuit, that component's specification should be revealed along with it's SEJ. There should be a clear linkage.” What a part holds is decided by its kind in the drawing, never by its program, so one function serves every circuit.

### 19. Fixtures run the circuit virtually

The fixtures level runs each of a source's fixtures with `fixtureRunOf(source, example, {world})` and draws each run with `fixtureHtmlOf`.

- **Which run.** Every example with an `expect`. A source with no example that has one runs them all.
- **The world.** The world is every program of the same repository reading the page has read, at its last revision. A request a step sends to another circuit of the group is held to what that circuit takes.
- **Mocking.** Every provider is mocked by the example's answer, and each request is held to its provider's contract, as the shared plan's decision 5 says.
- **A conditional call.** A call whose `calls[].when` member is null where it runs is drawn as not called.

**Where the page draws it.** It is one level, named by the shared words' fixture-panel title:

| Line | In the design's scenes |
|---|---|
| A program's parity, at its revision | `fixtures` in `node`, `python`, `csharp`, `java` |
| A repository's checks, per circuit | `fixtures` in `repository` and `reuse` |
| The dividend's run | `fixtures` in `dividend` |
| The pickup check's examples, at a revision | `fixtures` in `pickup` and `correction` |

**The operators.** A capability made from code uses the SEJ operators `transform.json` `operators` declares (text, instants, sorting, folds, fractions, and a pinned capability run by reference). `agent/js/operators.js` is the design's `js/operators.js`, taken as it stands. It registers them with `sej/js/sej.js` `declare` on import, so the page's fixture runs and reveals evaluate them as every kernel will once `sej-text-time-order` is served. Its `reach` is handed the programs the page has read. Opening the fixtures of a program first reads the programs its revision pins, each once.

**Reason:** the owner: “Fixtures are powerful because it enables virtualized testing of the data contracts, even for mocking external providers to ensure the circuit executes on the write contract and payloads.” Nothing runs for real, so a fixture run is computed in the page and admits nothing. The operators are evaluator data the design declares, not a reading of code. Without them the page could not run the fixtures of a capability made from code.

### 20. Spec findings

The spec level raises `featureFindingsOf(spec, source, {runs, specs})`:

- `runs` are the source's fixture runs (decision 19);
- `specs` are the specs of every program of the same reading, by capability.

Each finding is drawn with its rule's level glyph and tone, from `sej/data/sej.json` `feature.rules`, and its words from the shared surface data.

In the design, `stock-reorder` and `run-executed` raise one at revision 1: a fixture ends elsewhere than its scenario says. Revision 2 clears it. A scenario that shares its outcome with another names no fixture, and is a warning. No scene ends with a block-level finding.

**A block-level finding blocks a declaration.** The page has no Submit. Its equivalent is the approval line that declares capabilities (decision 7). While any capability that line would declare has a block-level finding, the approval is drawn with the finding and is not offered, as the page draws other refusals.

**Reason:** the owner: “Validation issues between the feature write-up and the SEJ needs to be surfaced in circuits, ontology, and anywhere a capability/circuit is inspected.” The spec level is where this page inspects a capability, and an approval is where it declares one.

### 21. The repair agent's dock

The shell's repair agent dock (the shared plan's decision 6) is on `/circuit/agent`, reached from the top bar as on every page. The design draws no repair view of its own, and the page adds none.

**Its open capability.** On this page, that is the capability whose circuit or spec level the person last opened: a program at its revision, or a declared capability at the revision its line pins. With none open, the dock says so in the shared words.

**What it offers.** It lists that capability's findings (decision 20). Each has its repair (`repairOf`, drawn as the strip draws it) and its proof (`proveRepair`).

**Approving a repair:**

- **A declared capability:** authored through `author-capability`, as the shared plan says.
- **A program not yet declared:** sent to the conversation as the person's message (`send-agent-message`, a steer while the turn works and a new turn otherwise). The turn mends it at the next revision, as any mend.

*Repair across the estate* is not offered here. The shared plan names the pages that review many capabilities, and this one is not among them.

**Reason:** the owner: “On any screen, the user should have access to an agent that can assist in the authoring and repair of a circuit.” A program's SEJ is the reading's until it is declared, and only the turn makes its next revision. Sending the approved repair as a message keeps that one author.

### 22. No frozen panels

The design declares five panels in `data/look.json` `panels`, each held to circuit maintenance's panels contract:

| List | Id | Selector | Edge | Variable | Least | Greatest | First |
|---|---|---|---|---|---|---|---|
| `app` | `rail` | `.wb-rail` | right | `--rail-w` | 48 | 120 | 64 |
| `app` | `conversations` | `.wb-side` | right | `--side-w` | 200 | 520 | 276 |
| `app` | `conversation` | `.wb-thread` | right | `--thread-w` | 480 | 1400 | 800 |
| `player` | `player` | `.player` | top | `--player-h` | 96 | 420 | 140 |
| `player` | `expressions` | `.pl-strip` | left | `--strip-w` | 280 | 1000 | 460 |

In sfx-platform:

- **The rail and the conversations list** are the shell's, drawn on every page. They are declared once in a new `shell/data/panels.json`, held by `sej/contracts/panels.schema.json`, with the design's ids, edges, variables and sizes, and the shell's redraw runs `resizable` over them (the shared plan's decision 7).
- **The conversation** is the page's. `agent/data/look.json` gains `panels`, held by `look.schema.json` through `sej/contracts/panels.schema.json`. It declares `conversation`, with the selector of the element the page draws the thread in. The page runs `resizable` over it after every redraw, with the key `ca-panels` and the words `agent/data/surface.json` `split` (`handle`, `collapsed`).
- **The `player` list** is the design's scene player, which ships nowhere. It is not adopted.
- **A handle keeps its own keys.** The page's keys do nothing while a `.split-handle` has focus.

**Reason:** the owner: “the UI should never have frozen panels or frozen sidebars that the user can't resize.” The rail and the list are the shell's, so declaring them once in the shell keeps them the same size on every page. The thread is the page's, so the page declares it.

## Step 1: the governing documents, in sfx-platform

In sfx-platform, only `docs/sla/` governs. Correct these first, so that no rule there contradicts the work:

1. **`docs/sla/product-contract.md`, the row *The coding agent*:**
   - After “in both clients;”, add: “a conversation can be kept in a project, whose page (`/circuit/agent?project=<id>`) holds its source and its circuit group;”.
   - After its sentence about the three reads, add, as written: “A code file or a repository attached is sent through `read-code-into-circuit` or `read-repository-into-circuits`, and every reading, circuit group, code run and proposal a line names is read once, from its run's output, when the line is opened or shown. Capabilities are declared and code is replaced only on the person's word, and the change goes as a pull request to the repository the code came from.”
   - After that, add, as written: “Every capability the agent reads from code begins from the canonical feature spec it writes, and every circuit, strip, reveal, fixture run, finding and repair on the page is drawn by `live-circuit/circuit/sej/`. A click on any part of a circuit shows its piece of the spec beside its SEJ, a capability's fixtures run with every provider mocked, and where the spec and the SEJ disagree it is said. The repair agent's dock is on the page, and every panel resizes.”
   - Its acceptance gains: “The design's 13 scenes, replayed against the page's step, hold the facts the design pins at every beat, and each beat's SEJ edits (`agent/scenes.test.mjs`); every spec, reveal, fixture run, finding and strip the scenes open is the shared engine's (`agent/spec.test.mjs`).”
2. **`docs/sla/authoring-sla.md`, *Source into declarations*:**
   - The routes that read code gain “the coding agent reading a repository into a circuit group, and a codebase's functions into reusable capabilities”.
   - SRC-03's evidence gains: “C#'s, Java's and Spring Boot's authorities are declared for the coding agent (see the coding agent's integration record).”
   - Add this paragraph, as written: “The coding agent's reading profiles are these authorities. A construct read by a rule is a derived element, one left to the model is an inferred element, and a rule learned is a forward revision of the authority, with the example that proved it.”
3. **`AGENTS.md`, the coding agent bullet.** After “A command not yet published is drawn as not available yet.”, add: “Conversations can be kept in projects; a repository attached becomes a circuit group; a codebase's functions become capabilities and its code is replaced only on the person's word, proposed as a pull request where the code lives. The page never reads code itself. Every capability it reads begins from the feature spec the agent writes, and every circuit, spec, reveal, fixture run and finding is drawn by `live-circuit/circuit/sej/`.”
4. **`docs/implementation-skills/coding-agent/README.md`:** write in it, as sfx-platform's own guide naming no sfx-website path:
   - decisions 1 to 12 and 15 to 22;
   - the module table;
   - the contracts;
   - the tests.
5. **`docs/request-coding-agent-backends-2026-12-08.md`:**
   - Add a dated section, *What the coding agent needs since 2026-12-10*, with decision 13's tables, decision 8's sandbox as decided, and each need's specification by reference to the consumer's `makes`.
   - In *Where the code commands stand*, the sentence “Where that code may run is the owner's decision, and it has not been made” becomes “It runs in a GKE Sandbox Pod with no egress (see *What the coding agent needs since 2026-12-10*).”
6. **`docs/coding-agent/README.md`:** a dated section for this adoption, naming `53a53a62`, kept as each step lands.

## Files, in sfx-platform

```
live-circuit/circuit/
  agent.css                         gains the design's styles for projects, the repository, the group and reuse; keeps no
                                    strip, fixture, reveal, spec or splitter rule (those are sej/sej.css)
  agent/
    registry.json                   gains the new documents and contracts
    contracts/
      program.schema.json           agent-program.v2 (decision 2)
      repository.schema.json        agent-repository.v1 (decision 5)
      code-run.schema.json          agent-code-run.v1 (decision 8)
      proposal.schema.json          agent-proposal.v1 (decision 7)
      transform.schema.json         the vocabulary's (decision 12)
      conversation.schema.json      the line kinds repo, entries, coverage, group, rule, checks, graph, members,
                                    replace, tests and proposal; object.repo, object.rule, object.ran, object.live
      list.schema.json              projects
      view.schema.json              projects, naming, page, away, the conversation menu
      surface.schema.json           projects, repo and reuse words; program.reveal; split
      look.schema.json              projects' colours; panels, through sej/contracts/panels.schema.json
    data/
      transform.json                the design's data/transform.json
      surface.json                  the design's words for projects, repo and reuse, composer.accept with .zip,
                                    program.reveal and split
      look.json                     projects.colors; panels (the conversation, decision 22)
      languages.json                yaml, xml and sql adopted
      commands.json                 read-repository-into-circuits
    js/
      repo.js  group.js  reuse.js   new (decision 1)
      operators.js                  new: the declared operators, registered with sej/js/sej.js (decision 19)
      app.js  page.js  program.js   projects, the zip, the new line kinds, object.ran, destinations; the spec, reveal,
                                    fixture and findings levels and the strip, from sej/ (decisions 15 to 20);
                                    resizable after every redraw (decision 22); any SEJ code of their own deleted
    agent.test.mjs  program.test.mjs  syntax.test.mjs   extended
    repository.test.mjs  reuse.test.mjs  scenes.test.mjs  guard.test.mjs  spec.test.mjs   new (Tests)
  shell/contracts/navigation.schema.json   a list's groups
  shell/data/navigation.json        the agent place's groups
  shell.js                          pp-list draws groups and a row's menu
  shell/data/panels.json            new: the rail and the conversations list, under sej/contracts/panels.schema.json (decision 22)
  web-assets.mjs                    the new modules and files
docs/coding-agent/design/
  scenes.json.gz                    the design's 13 scenes at 53a53a62, with each scene's sejWorld, each beat's sej
                                    edits, the 20 feature files and each program's source at every revision,
                                    mapped to the page's contracts; never served
docs/app-parity/observed/           both apps recorded again
```

`docs/coding-agent/design/code-scenes.json.gz` is removed in the same change. `scenes.json.gz` holds its four scenes again, at `53a53a62`.

The SEJ in `scenes.json.gz` (each scene's `sejWorld`, each beat's `sej`, the feature files and each program's sources, the design bundle's `sej.programs`) is what the design's generator, `scripts/sej-sources.mjs`, wrote at `53a53a62`. It is taken as data. Nothing in sfx-platform runs that script or refers to it.

The Consumers view's files are the API catalogue plan's (decision 14).

## Everything the design draws

Build every item. Each is in the design's data and modules, and its README describes it. What the page already draws is not repeated here.

**The sidebar and projects:**

- Projects with their colours, counts and conversations; *New project* and its form; *No projects yet*.
- Each conversation's menu: move it to a project, remove it from one, make a new project for it.
- A project's page:
  - its source (the zip, its stack and its files);
  - its circuit group at its last revision, and how much of it was read by rule;
  - the authorities that read it, as icons;
  - its conversations;
  - its composer, starting a conversation inside it.

**A repository's lines:**

- **The repository:** its files, each in its own language's colours; its build file; its stack.
- **Its ways in:** a route (its verb and path), a schedule (its cron and zone), a member two share, a function. Each one names the circuit it makes.
- **Coverage:** at each revision, the constructs read by rule and by the model, and the authorities that read them.
- **The group:** decision 6, at rest and live.
- **A rule:** its authority, its kind, what recognizes it, the revision that added it, and the example that differed before it and agreed at it.
- **The checks:** every circuit beside the code on every example: what the code returned, raised, sent and wrote; the code's own tests first; a difference said with its rows.

**The program, beyond what it draws today:**

- a way in;
- the parameters a caller hands on;
- the 28 kinds, each by its glyph and words;
- a call bound to another circuit of the group, and its pin;
- a call that runs only when its request is composed;
- the code's NaN read where the circuit carries nothing;
- the rows written and requests sent compared;
- an example that is the codebase's own test.

**Reuse's lines:**

- **The graph:** every module the start imports, and every module those import.
- **Every member weighed:** by its verdict's glyph (*Becomes a capability*, *Could be one*, *Stays code*) and its effects' glyphs, each saying what it stands for in a popup on hover and keyboard focus.
- **The SEJ:** what a capability's text, times, orderings, folds and fractions are said in, with the operators named, and the kernels that answer them.
- **The replacement:** each body before and after, its head unchanged, and the pins beside it.
- **The tests:** the codebase's own, on the code as it was and as replaced.
- **The proposal:** the pull request, its base commit, its files and the tests' result.

**Live:**

- the circuit lit as each step is told;
- a group's shared circuit lit, nested, once the invoking step is out;
- the strip saying how far the run has got, then its outcome and its message;
- nothing faded.

**The spec, the reveal, the fixtures and the findings:**

- the spec level on the code line, the circuit line, each chip, the dividend's blueprint and the pickup capability (decision 17);
- every part of every circuit a button, revealing its spec row beside its SEJ (decision 18);
- the fixtures level on a parity, a repository's checks, the dividend's run and the pickup check's examples (decision 19);
- the findings in the spec level, and an approval held back by a block-level one (decision 20);
- the shared strip wherever a line compares two revisions (decision 16).

**The repair agent's dock** over the capability opened (decision 21), and **every panel resizable** (decision 22).

**Destinations:** decision 10.

**Every block of code and every JSON value is in colour,** in a language a profile declares, in every one of the levels above.

## Tests

All of these are driven by the contracts, the data and the kept evidence. None types an expected word, value, selector or count.

1. **`agent.test.mjs`, `program.test.mjs`, `syntax.test.mjs`** pass as they do today, extended:
   - every new document holds its contract;
   - every v1 program still holds v2, and every kept program's `revisions[].source` holds `sej/contracts/sej-source.schema.json`;
   - `look.json` `panels` and `shell/data/panels.json` hold `sej/contracts/panels.schema.json`; every declared panel's selector matches an element the page's or the shell's view draws, and no stylesheet gives that element a fixed size along its dragged edge that ignores its variable;
   - every new command is in `commands.json`, and the zip is sent by digest;
   - the list's projects, the conversation menu and the project page are drawn from the list's answer;
   - YAML, XML and SQL give back their text exactly, in colour.
2. **`repository.test.mjs` and `reuse.test.mjs`**, over `docs/coding-agent/design/scenes.json.gz`, as `program.test.mjs` is over the code scenes:
   - every repository and reuse line opens three levels down, with nothing undefined, and every block in a declared language;
   - each reading, program, code run and proposal is read once, only when a line about it is opened or shown;
   - the group draws a chip for every program and an arrow for every call bound by `group`;
   - nothing in any drawing is faded.
3. **The vocabulary.** Every kind, effect, verdict, trigger and operator a kept reading names is in `agent/data/transform.json`, and every glyph it names is in the console's sprite.
4. **`guard.test.mjs`.** It reads every value of these, from the kept evidence and the vocabulary:
   - every language, extension, file path and capability id;
   - every rule, construct kind, effect and verdict;
   - every word of two or more words.

   It fails when any `agent/js/*.js` module holds one of them as a string literal.
5. **`scenes.test.mjs`.** This is what the coding agent's record lists as not yet built.
   - It replays each of the design's 13 scenes the way `api-catalogue/scenes.test.mjs` replays the catalogue's. The person's clicks, keys and typing go through the page's own `step`, each one held to the screen the state before it draws. The turns and lines the design's simulation answers arrive through the page's own `apply`, as stream events, when the scene's clock reaches them. Where a scene sends, the replay takes the design's simulated answer, and the page admits the command instead (`agent.test.mjs`).
   - At every step, it holds the page's view to the facts the design pins there: turns, entries, open lines, the live line, latest, queued, the draft, the link, away, working and the revisions.
   - It plays each scene with its details open and with them closed.
   - At every beat that carries `sej` edits, `applySejEdits` of the world before (the scene's `sejWorld` and every earlier beat's edits) applies them all, and every beat in which an occurrence whose object kind is in `transform.json` `builds` lands carries edits. So every step that builds or updates a circuit has its transformation, as the design's generator (`scripts/sej-sources.mjs`) wrote it.

   The scenes, their conversations, their simulated answers, their pinned facts and their SEJ are in `scenes.json.gz`, mapped to the page's contracts. The number of scenes and beats is read from it, never typed (at `53a53a62`: 13 scenes, 274 beats).
6. **`shell.test.mjs` and `shell-parity.test.mjs`.** The agent place draws its groups, and both apps' recordings hold.
7. **`spec.test.mjs`**, over `scenes.json.gz`, with the shared engine's functions:
   - **The spec.** Every kept program has a spec at revision 1, so every capability begins from its spec. Each spec's `gherkinOf` is its kept feature file, and `featureOfGherkin` reads it back as itself. Every spec level a scene opens draws the outline, the feature file in colour and its findings.
   - **The findings.** Each source's findings are `featureFindingsOf` over its kept fixture runs. No scene ends with a block-level finding on a capability it shows, and an approval line is not offered while a capability it declares has one.
   - **The reveal.** Every reveal a scene clicks is `linkedRevealHtmlOf` of the part's piece of the spec and the SEJ it holds. Each value it previews is the shared evaluator's answer on the program's example and equals the kept run's value.
   - **The fixtures.** Every fixture run ends at its `expect`, a call whose `when` is null is drawn as not called, and every operator `transform.json` `operators` names is answered by `agent/js/operators.js`.
   - **The strip.** Every strip a line draws is `stripHtmlOf` of `stripOfSources` over the kept sources it compares.
   - **No copy.** No `agent/js/*.js` module defines a function `sej/` exports.

The Consumers view's tests are the API catalogue plan's.

## Order of work

0. **The shared SEJ engine,** by [its plan](sej-engine-integration.md), through its step 4: `sej/`, Maintenance on it, the shell's dock, and `resizable` after every redraw. Its first screens are what the owner sees first.
1. **The governing documents** (step 1).
2. **The page's data and contracts.**
   - The vocabulary and the program's revision 2.
   - The repository, code-run and proposal contracts.
   - The words, colours and languages, `program.reveal`, `split` and the panels.
   - `agent/js/operators.js`.
   - `scenes.json.gz` made from the design at `53a53a62`, with its SEJ, and `code-scenes.json.gz` removed.

   Tests 1, 3 and 4 pass, and every test that passed before still passes.
3. **The new screens, from the kept evidence.**
   - Projects in the shell's list, and a project's page.
   - The repository's lines, the group, and reuse's lines.
   - The spec, reveal, fixture and findings levels, the strip, and the panels (decisions 15 to 20 and 22). The dock comes with the shell (decision 21).
   - Tests 2, 5, 6 and 7 pass.

   **This is the first thing the owner sees of this plan.** Answer the reads from the kept scenes inside an inspection browser only, as sfx-platform's skill describes. As soon as it can be seen, tell the owner, with the addresses of the Node, repository, project and reuse conversations in both apps, and carry on. Show the spec first: in the Node conversation, open the code line's spec, click the PAGE_ON_CALL outcome to see its spec row beside its SEJ, and open the parity's fixtures. Your walk:
   - both themes, and 390 px wide;
   - every level of each new line;
   - the group at rest and live;
   - a conversation moved into a project and back;
   - every spec, reveal and fixture level a scene opens, and `run-executed`'s finding at revision 1, cleared at 2;
   - the dock on the page, over an opened program;
   - the rail, the list and the thread dragged, hidden and brought back, and their sizes kept on reload.
4. **The Consumers view,** once the API catalogue's plan has built it (decision 14). Tell the owner the coding agent's use cases can be seen there, and carry on.
5. **The needs, made in the order of the consumer's four scenes:**
   1. the conversation's turn: `checkpoints`, `pins`, `told-as-it-lands`, `verify` and `read-declaration`;
   2. authoring: `store-declaration`, `author-capability`, `search-catalogue` and `sql-database-writer`;
   3. code: `decimals`, `read-code-into-circuit` by digest, `run-in-sandbox` and `run-code-on-examples`, and C#'s and Java's mapping authorities;
   4. the repository: the five circuit foundations, `text-time-order`, the Spring Boot authority, `in-process`, the three repository commands and `project-store`.

   Each is published and activated from the API catalogue page, with its fixtures. As each one is served, its row in decision 13 is updated in the request, and the live verification it unlocks is run at once.
6. **Destinations** (decision 10): Maintenance at a beat, and back.
7. **The owner's local proof,** then one push, on the owner's word. Everything in this plan is delivered together in that push. The needs are served on staging as each generation activates.

## Live verification

The coding agent runs on inference, so its live verification is planned now, before building, and each part runs as soon as its needs are served.

**What, in the order the needs make it possible:**

1. **A turn as it goes**, once `checkpoints` and `told-as-it-lands` are active. The owner sends *What's MSFT market price today?* and, while it works, steers it with *Say it in euros too*. While it works:
   - each line arrives as it lands;
   - a steer typed mid-turn is acknowledged at the next checkpoint, and the corrected work follows it;
   - Stop is requested, then confirmed, and Resume carries the turn on;
   - a follow-up queued with Alt+Enter runs when the turn ends.
2. **A code file, checked against itself**, once `run-code-on-examples` is active. The owner attaches the design's `earnings_quality.py` and asks for its circuit:
   - the code and the circuit run on the same examples;
   - the spec is the first thing the reading answers, and the SEJ is scaffolded from it;
   - a click on a step, an outcome and a binding shows each one's spec row beside its SEJ;
   - the fixtures run every example with the call mocked, each ending where the code does;
   - a difference is said with its rows and mended at the next revision, and the strip shows the change;
   - the run plays lit, ending as the code ends.

   Then the same with a Node file. Then with C# and Java, once their authorities are declared.
3. **A repository into a group, in a project**, once the repository needs are active. The owner makes a project, attaches the warehouse service's zip from their own computer, and asks for its circuits:
   - its ways in, its shared pricing and the group are drawn, and each chip opens its own spec, the order's naming the pricing by the pricing's spec;
   - the checks are run against the service as its own application;
   - a rule is learned, and the repository is read again by rule;
   - place-order runs live with the pricing nested;
   - reorder-nightly is scheduled.

   Then the owner moves the Java conversation into the project and asks it for tonight's reorder.
4. **Existing code into capabilities.** The owner attaches sfx-platform's own `live-circuit` as a zip (`circuit-runtime.js` and every file it imports, at the commit of the day) and asks for reusable capabilities, with the code replaced:
   - the graph and every function weighed are drawn;
   - the capabilities are checked against the code, and a spec finding raised at the first revision is cleared at the next, or repaired from the dock;
   - on the owner's word they are declared and the bodies replaced;
   - the codebase's own tests pass on the code as it was and as replaced;
   - the pull request opens on sfx-platform against that commit.

   Whether to merge it is the owner's.
5. **Away and back.** The dividend's beat opens in Maintenance, and *Back to {title}* returns to the conversation, with its lines open, its anchor and its draft as they were.

**Who:** the owner, in the desktop app and the web app on staging, and then in the local proof. You admit no run. Your own walks use the kept scenes, retained runs and reads only.

## Done

Every item below holds:

- Everything in [Everything the design draws](#everything-the-design-draws) is drawn in both apps and both themes, from real reads, for every language and repository the authorities read.
- The page does everything it did at `f310649`, and its tests pass, extended as named.
- Tests 1 to 7 pass.
- The page draws every circuit, strip, reveal, fixture run, finding and repair with `live-circuit/circuit/sej/`, and keeps no copy of its own.
- The dock is on the page, and no panel is frozen, in both apps and both themes.
- All 38 needs are served on staging, and the API catalogue's Consumers view shows all 13 use cases ready.
- The owner has run each part of the live verification.
- The governing documents say what this plan says.
- The owner has used it locally and given the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| Opening the page, or a conversation | Unchanged: the list, the conversation and the stream | Nothing new |
| A project's page | The list (already read), and one read of its repository reading when it holds one | Nothing per view beyond that read |
| A repository line opened | One read of the reading's output, once. The design's readings measure 66 KB for the warehouse service (24 KB of files, 21 KB a revision) and 635 KB for the live circuit (334 KB of files, about 150 KB a revision) | The repository's text and its members |
| The group shown | One read per program not yet read, two at a time. The design's programs are 50 to 146 KB (warehouse) and 17 to 180 KB (live circuit) | The circuits of the group |
| A parity, check or tests line opened | One read of that code run's output, once | The examples |
| Sending a file or a zip | One run to keep it, once, by digest, and one run to read it. No bytes are sent twice | The attachment, once |
| Making a project, moving a conversation | One run of `arrange-agent-conversation` | Nothing |
| A turn's runs | What its lines name: for a repository, one reading, one application run a revision, one author and one store per capability declared, and one proposal. They are measured on the live verification and recorded in the skill | The circuits it makes |
| A sandbox run | One Pod per request, for its length. Measured on the first `run-code-on-examples` and recorded in the skill | The examples and the toolchain |
| A program's sources | `revisions[].source` in the reading's answer, read with the program. The design's sources measure 216 KB for its twenty programs at every revision, with the pickup and dividend checks, and its 20 feature files 54 KB | The program's steps, examples and revisions |
| A spec, reveal, fixture run, finding or strip | Computed in the page from the program already read, by the shared engine; no read and no run. Fixtures read the programs a revision pins, once each | The capability's size |
| A repair approved | One `author-capability` admission for a declared capability, or one `send-agent-message` for a program not yet declared | The repairs approved |
| A panel resized | Kept in the browser; nothing read or written elsewhere | Nothing |
| The kept evidence | `scenes.json.gz`, measured when made and recorded in the skill. Its SEJ alone (each scene's world and each beat's edits) is 256 KB uncompressed in the design | The design's scenes |

Opening and reading admit no run, start no reader job and poll nothing. Nothing is copied: an attachment is kept once, a line names its run, and a program from a repository carries no second copy of its files.
