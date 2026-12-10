# The coding agent in sfx-platform: the integration plan

**As of:** 2026-12-10. **For:** sfx-platform's coding agent.

**The design:** [`designs/coding-agent/`](../designs/coding-agent/README.md) in sfx-website, at `b7a9d7ba`. For how each of its backend needs is made, the catalogue design's Consumers view at the same commit: [`designs/api-catalogue-maintenance/`](../designs/api-catalogue-maintenance/README.md#a-consumers-needs-the-coding-agents-thirteen-use-cases), `data/consumers/coding-agent.json`.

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

Read this plan and the design once, as the specification, and write what they say into sfx-platform's own source. Take the design's JSON and stylesheet as text, changed only where a decision below says. From then on those files are sfx-platform's, changed in place. The adoption commit's message names `b7a9d7ba`. No file does.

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

| Area | The design at `b7a9d7ba` | sfx-platform at `f310649` | Decision |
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
| The scenes as tests | All 13 scenes, each step held to the facts the design pins | The four code scenes, and no scene replayed against the page's step | Tests |
| The backend | 32 needs of the coding agent's own and 6 shared with circuit maintenance, each made one way | 9 commands and `read-code-into-circuit` served | 13, 14 |

## What you must not do

1. **Do not rebuild what is there.** Extend the page, its contracts and its tests in place. No second page, no second controller and no second engine.
2. **Do not read code in the page.** The page draws readings. The estate reads, under the authoring SLA's *Source into declarations* (decision 3). None of these ships, and none is ported:
   - the design's `js/reading.js`, `js/replace.js` and `js/operators.js`;
   - the regular expressions in its profiles;
   - `scripts/code-run.mjs` and its harnesses.

   They are the design's simulation of the backend. Their data is the worked example of what the backend answers.
3. **Name nothing particular in code.** No module of the page names any of these as a string literal. The guard test enforces it from the data ([Tests](#tests), 4):
   - a language or a framework;
   - a file, or an extension;
   - a capability or a rule;
   - a construct kind, an effect or a verdict.
4. **Put no words in code.** Every word is in `agent/data/surface.json`, `agent/data/transform.json` or what a read answers.
5. **Invent no reads.**
   - No sfx-api operation.
   - Opening, switching, reloading and opening a line admit nothing.
   - Only the person's word admits a run.
6. **Ship nothing synthetic.** The design's scenes, conversations, programs, repositories and code runs are test evidence in `docs/coding-agent/design/`, never served.
7. **Fade no circuit and no chip.** A group plays at full strength, as a single circuit does.
8. **Bind nothing to a capability that does not exist,** and declare nothing a check has not held. That covers a reading's call, a group's pin and a replacement's capability.
9. **Never turn the clock, a timer, the page or the network into a capability.** A function that draws, calls out, keeps state or reads the clock stays code, and what stays code is what calls the capabilities.
10. **Do not join the coding agent's projects to the shell's Projects place.** They share no data (decision 4).
11. **Change nothing in sfx-website.**

## Decisions

Each decision is made. Its reason follows it.

### 1. The page grows in place

The page keeps its address, its files and its modules. It gains three modules and three contracts.

| sfx-platform | From the design | What it does |
|---|---|---|
| `agent/js/repo.js` | `js/repo.js` | What a line about a repository opens onto: the repository, its ways in, coverage, the group, a rule, the checks |
| `agent/js/group.js` | `js/group.js` | The circuit group, drawn with Maintenance's estate drawing (`workbench/js/estate.js`) and its circuits with `layout.js`, `draw.js` and `lights.js`, as `run-circuits.js` already reaches them |
| `agent/js/reuse.js` | `js/reuse.js` | What a line about a codebase whose functions become capabilities opens onto: the graph, every member weighed, the replacement, the tests, the proposal |
| `agent/contracts/repository.schema.json` | `contracts/repo.draft.schema.json`, and the readings `js/reading.js` answers | `agent-repository.v1`, decision 5 |
| `agent/contracts/code-run.schema.json` | `contracts/code-runs.draft.schema.json` | `agent-code-run.v1`, decision 8 |
| `agent/contracts/proposal.schema.json` | `contracts/repo.draft.schema.json` `replace` | `agent-proposal.v1`, decision 7 |
| `agent/contracts/transform.schema.json`, `agent/data/transform.json` | `contracts/transform.draft.schema.json`, `data/transform.json` | The vocabulary, decision 12 |

These revise in place:

- `program.schema.json` (decision 2);
- `conversation.schema.json`, `list.schema.json`, `view.schema.json`, `surface.schema.json` and `look.schema.json` (decisions 4 to 7);
- `languages.json` (decision 11);
- `commands.json` (decision 5).

`web-assets.mjs`:

- `agentModules` gains `repo`, `group` and `reuse`;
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
- **Each new member is optional** wherever the design's contract leaves it optional. So every kept `agent-program.v1` output still holds, and `contractId` takes both `agent-program.v1` and `agent-program.v2`.
- **`code` is absent when `repo` is present.** A repository's files are in its reading, once.
- **`observed` names a run.** It is the run whose output is what the code returned (decision 8), with the digest of the code it ran. It is never an inline copy, and it is null until the code has run.

**Reason:** kept occurrences never change, so a page that reads v2 must still read v1. A program read from a repository, or replaced, is still a program, and every level `program.js` draws applies to it.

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

`agent/data/languages.json` adopts the app's `yaml`, `xml` and `sql` profiles value for value, from the app's `src/policy/learning-source.json` at `b7a9d7ba`, the way it adopted Java and Gherkin. `adopted` names that revision.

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

sfx-platform's API catalogue (`live-circuit/circuit/api-catalogue/`) gains the catalogue design's **Consumers** view: in the view bar beside *Its circuit*, and as a row on the catalogue's canvas. It is built from that design at `b7a9d7ba`:

- `contracts/consumer.schema.json`;
- `data/consumers/coding-agent.json`;
- its lens, popups and editors;
- *Make*, which opens the catalogue's own New command already filled in, or the SQL view with the need's script;
- *Open in the coding agent*, which opens `/circuit/agent` with the scene's conversation where one is kept.

It does these:

- It draws the coding agent's use cases on top and everything they need below, with one lane for each way a need is made.
- Selecting a use case lights the needs it relies on. Selecting a need lights the use cases that use it.
- It reads only what the catalogue page already holds: no read, and no run, per view.

The design's four scenes, `agent-conversations`, `agent-authoring`, `agent-code` and `agent-repository`, are its demonstration. In sfx-platform:

- each need is made by its real runs, in the order those scenes chain;
- each generation is published and activated from the page;
- its fixtures pass on every kernel before it is active.

**Reason:** the owner asked that these needs “be created directly in the sfx-platform so that the coding-agent … can achieve all 13 use cases”. The Consumers view is that design. It is the one place the needs' state is seen and made, with no record kept beside it.

## Step 1: the governing documents, in sfx-platform

In sfx-platform, only `docs/sla/` governs. Correct these first, so that no rule there contradicts the work:

1. **`docs/sla/product-contract.md`, the row *The coding agent*:**
   - After “in both clients;”, add: “a conversation can be kept in a project, whose page (`/circuit/agent?project=<id>`) holds its source and its circuit group;”.
   - After its sentence about the three reads, add, as written: “A code file or a repository attached is sent through `read-code-into-circuit` or `read-repository-into-circuits`, and every reading, circuit group, code run and proposal a line names is read once, from its run's output, when the line is opened or shown. Capabilities are declared and code is replaced only on the person's word, and the change goes as a pull request to the repository the code came from.”
   - Its acceptance gains: “The design's 13 scenes, replayed against the page's step, hold the facts the design pins at every step (`agent/scenes.test.mjs`).”
2. **`docs/sla/authoring-sla.md`, *Source into declarations*:**
   - The routes that read code gain “the coding agent reading a repository into a circuit group, and a codebase's functions into reusable capabilities”.
   - SRC-03's evidence gains: “C#'s, Java's and Spring Boot's authorities are declared for the coding agent (see the coding agent's integration record).”
   - Add this paragraph, as written: “The coding agent's reading profiles are these authorities. A construct read by a rule is a derived element, one left to the model is an inferred element, and a rule learned is a forward revision of the authority, with the example that proved it.”
3. **`AGENTS.md`, the coding agent bullet.** After “A command not yet published is drawn as not available yet.”, add: “Conversations can be kept in projects; a repository attached becomes a circuit group; a codebase's functions become capabilities and its code is replaced only on the person's word, proposed as a pull request where the code lives. The page never reads code itself.”
4. **`docs/implementation-skills/coding-agent/README.md`:** write in it, as sfx-platform's own guide naming no sfx-website path:
   - decisions 1 to 12;
   - the module table;
   - the contracts;
   - the tests.
5. **`docs/request-coding-agent-backends-2026-12-08.md`:**
   - Add a dated section, *What the coding agent needs since 2026-12-10*, with decision 13's tables, decision 8's sandbox as decided, and each need's specification by reference to the consumer's `makes`.
   - In *Where the code commands stand*, the sentence “Where that code may run is the owner's decision, and it has not been made” becomes “It runs in a GKE Sandbox Pod with no egress (see *What the coding agent needs since 2026-12-10*).”
6. **`docs/coding-agent/README.md`:** a dated section for this adoption, naming `b7a9d7ba`, kept as each step lands.

## Files, in sfx-platform

```
live-circuit/circuit/
  agent.css                         gains the design's styles for projects, the repository, the group and reuse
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
      surface.schema.json           projects, repo and reuse words
      look.schema.json              projects' colours
    data/
      transform.json                the design's data/transform.json
      surface.json                  the design's words for projects, repo and reuse, and composer.accept with .zip
      look.json                     projects.colors
      languages.json                yaml, xml and sql adopted
      commands.json                 read-repository-into-circuits
    js/
      repo.js  group.js  reuse.js   new (decision 1)
      app.js  page.js  program.js   projects, the zip, the new line kinds, object.ran, destinations
    agent.test.mjs  program.test.mjs  syntax.test.mjs   extended
    repository.test.mjs  reuse.test.mjs  scenes.test.mjs  guard.test.mjs   new (Tests)
  shell/contracts/navigation.schema.json   a list's groups
  shell/data/navigation.json        the agent place's groups
  shell.js                          pp-list draws groups and a row's menu
  web-assets.mjs                    the new modules and files
  api-catalogue/
    contracts/consumer.schema.json
    data/consumers/coding-agent.json
    js/consumer.js                  the Consumers view (decision 14)
docs/coding-agent/design/
  scenes.json.gz                    the design's 13 scenes at b7a9d7ba, mapped to the page's contracts; never served
docs/app-parity/observed/           both apps recorded again
```

`docs/coding-agent/design/code-scenes.json.gz` is removed in the same change. `scenes.json.gz` holds its four scenes again, at `b7a9d7ba`.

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

**Destinations:** decision 10.

**Every block of code and every JSON value is in colour,** in a language a profile declares, in every one of the levels above.

## Tests

All of these are driven by the contracts, the data and the kept evidence. None types an expected word, value, selector or count.

1. **`agent.test.mjs`, `program.test.mjs`, `syntax.test.mjs`** pass as they do today, extended:
   - every new document holds its contract;
   - every v1 program still holds v2;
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

   The scenes, their conversations, their simulated answers and their pinned facts are in `scenes.json.gz`, mapped to the page's contracts.
6. **`shell.test.mjs` and `shell-parity.test.mjs`.** The agent place draws its groups, and both apps' recordings hold.
7. **The API catalogue's tests** hold the Consumers view:
   - `coding-agent.json` holds its contract;
   - every need is made exactly one way;
   - every step a need cites is a step of a kept scene;
   - every file a fixture reads matches its digest.

## Order of work

1. **The governing documents** (step 1).
2. **The page's data and contracts.**
   - The vocabulary and the program's revision 2.
   - The repository, code-run and proposal contracts.
   - The words, colours and languages.
   - `scenes.json.gz` made from the design at `b7a9d7ba`, and `code-scenes.json.gz` removed.

   Tests 1, 3 and 4 pass, and every test that passed before still passes.
3. **The new screens, from the kept evidence.**
   - Projects in the shell's list, and a project's page.
   - The repository's lines, the group, and reuse's lines.
   - Tests 2, 5 and 6 pass.

   **This is the first thing the owner sees.** Answer the reads from the kept scenes inside an inspection browser only, as sfx-platform's skill describes. As soon as it can be seen, tell the owner, with the addresses of the repository, project and reuse conversations in both apps, and carry on. Your walk:
   - both themes, and 390 px wide;
   - every level of each new line;
   - the group at rest and live;
   - a conversation moved into a project and back.
4. **The Consumers view** (decision 14). Test 7 passes. Tell the owner it can be seen, and carry on.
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
   - a difference is said with its rows and mended at the next revision;
   - the run plays lit, ending as the code ends.

   Then the same with a Node file. Then with C# and Java, once their authorities are declared.
3. **A repository into a group, in a project**, once the repository needs are active. The owner makes a project, attaches the warehouse service's zip from their own computer, and asks for its circuits:
   - its ways in, its shared pricing and the group are drawn;
   - the checks are run against the service as its own application;
   - a rule is learned, and the repository is read again by rule;
   - place-order runs live with the pricing nested;
   - reorder-nightly is scheduled.

   Then the owner moves the Java conversation into the project and asks it for tonight's reorder.
4. **Existing code into capabilities.** The owner attaches sfx-platform's own `live-circuit` as a zip (`circuit-runtime.js` and every file it imports, at the commit of the day) and asks for reusable capabilities, with the code replaced:
   - the graph and every function weighed are drawn;
   - the capabilities are checked against the code;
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
- All 38 needs are served on staging, and the Consumers view shows all 13 use cases ready.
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
| The kept evidence | `scenes.json.gz`, measured when made and recorded in the skill | The design's scenes |

Opening and reading admit no run, start no reader job and poll nothing. Nothing is copied: an attachment is kept once, a line names its run, and a program from a repository carries no second copy of its files.
