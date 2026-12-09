# SideFX coding agent (design)

One conversation in the signed-in Workbench. The engineer asks anything. A question ends with an answer. A request to build grows one assistant turn below it, in plain language, with short lines saying what was done. A line opens only when the engineer asks, and it opens onto the named object behind it, at the revision the message pinned. A code file can be attached too: the agent reads it into SEJ and a capability circuit, checks the circuit against what the code really returns, and runs it live ([below](#code-into-a-circuit)). While the work goes on, the engineer can keep typing, steer the turn, queue a follow-up, stop it, or open Circuit Maintenance or Run Analysis and come back to the same place. The commission is [sidefx-coding-agent.md](sidefx-coding-agent.md).

This is a design, under [AGENTS.md rule 7](../../AGENTS.md). It draws what should be and shows it working by simulation. It calls no model, admits no run and touches nothing outside this folder. What the backend can't do yet is drawn working and recorded as a need ([data/needs.json](data/needs.json)), never left out. Where conversations live and what manages them is settled [below](#where-conversations-live-and-what-manages-them), so the app decides none of it.

**Cost.** One page load reads `bundle.json`, the app's icon sprite, the app's editor stylesheet (`public/css/workbench-learning.css`, 37 KB), the app's editor lexer (`src/lib/source-syntax.js`, 5 KB) and `styles/blueprint.css` (8 KB). `bundle.json` is about 546 KB:

- the code programs, 326 KB (C# 93 KB, Java 82 KB, Python 79 KB, Node 71 KB): each file's code and constructs, and the circuit it builds at each revision with its run on every example, all worked out when the bundle is made (about 105 ms). Every page carries all four, so each attached file adds its program to every load;
- the sources read where they are kept, 62 KB: circuit maintenance's dividend session, description and scene, and Run Analysis's claim rules and blocked story;
- the conversations, 50 KB;
- the scenes, 38 KB;
- what circuit maintenance draws a circuit with, 15 KB: its kinds, its circuit words, its layout and art, and its model providers;
- the words, the story and the needs, 11 to 15 KB each;
- the languages code is coloured in, 11 KB: the app's Java and Gherkin profiles and the five this design drafts ([below](#code-in-colour));
- the subjects, keys and look, under 7 KB each.

A click or a tick is one `step` and one morph of the page. A running turn ticks every 250 ms (`look.live.tick`) and only while some turn is working. Replaying a whole scene in Node takes a few milliseconds, so stepping back recomputes from the start. Opening a circuit draws it from the bundle with circuit maintenance's own layout and drawing, a few milliseconds, and runs nothing. Colouring a text takes 4 to 22 ms the first time it is drawn and nothing after: each text is classified once per bundle. The design keeps its conversations in the browser's local storage, a few KB each; the build keeps them in the identity database, as below. Nothing else is written, and nothing grows with use.

## Run it

```
node designs/coding-agent/scripts/serve.mjs                     serves on http://127.0.0.1:4196 (with Run Analysis and Circuit Maintenance beside it)
  http://127.0.0.1:4196/designs/coding-agent/                   the review page
  http://127.0.0.1:4196/designs/coding-agent/prototype.html     the conversation
  http://127.0.0.1:4196/designs/coding-agent/prototype.html?scene=pickup        a scene, played
     &at=<step> &play=0 (paused) &closed=1 (details closed) &guided=1 (your turn) &fresh=1 (a new conversation)

  http://127.0.0.1:4196/designs/coding-agent/prototype.html?scene=node          a Node file into a circuit, run live (python, csharp, java: the same in each)

node designs/coding-agent/scripts/check.mjs                     every check (a few seconds); --write re-pins the rendered observations
node designs/coding-agent/scripts/look.mjs <out-dir>            screenshots as a person sees them (a walk, not a check); --only review,live,phone,screens-node,…
node designs/coding-agent/scripts/code-run.mjs [program]        runs each attached code file in its own language on its examples into data/code-runs.json (Node, and python, dotnet and java on the PATH)
node designs/coding-agent/scripts/blueprint-css.mjs             makes styles/blueprint.css from circuit maintenance's stylesheet; --check says if it differs
node designs/coding-agent/scripts/conversation-read.mjs         reads what the identity database's conversation package has today, for the backend team (az login; metadata only); --print writes nothing
```

Every script says how it is used at its top. The server, the look and the checks start nothing they don't stop.

## The scenes

Each scene plays on the conversation itself. The cursor moves to a part and presses it, text is typed into the composer, keys are pressed, and simulated time passes where the scene says. A scene acts only through parts the screen draws. Every scene can also be played with its details closed: the player skips every click that opens a line, and the conversation still has to tell the request, the progress, the difficulty, the correction and the result.

| Scene | What the engineer does | Where it ends | Steps |
|---|---|---|---|
| Ask a question, get an answer | Asks the difference between an application lease and a database lock | Two short paragraphs, nothing built and nothing to choose. Each opens onto the Run Analysis passage it rests on | 5 |
| Build a pickup check, and look back while it works | Asks for the pickup availability check from the brief. The exact fit fails, and the agent says so and corrects it. While the rerun goes on, opens the earlier edit, then only the customer preview, and follows a value to its recorded source | Revision 2 resolved in four languages, AVAILABLE on Python, and the draft typed earlier still there | 20 |
| Correct a requirement mid-turn | Asks “keep one unit on the shelf” while the turn runs | The correction taken at the next checkpoint and acknowledged, the corrected work after it, the revisions compared through the edit, “Why?” answered about that edit, and SHORT on the run | 9 |
| Ask why an invocation was blocked | Asks why the MCD statements run was blocked | The claim's findings, one contradicted and one missing, followed into Run Analysis at the claim and back to the same place with the draft kept | 8 |
| The dividend authoring, as one conversation | Asks for a dividend safety check | Circuit maintenance's whole session as one conversation, with nothing left out: the search, the description, the bindings, the blueprint, the approval, the repair, the gauge, the new component, the build and MSFT's SAFE at 23.6% and 2.97×. It opens Circuit Maintenance at its beat and comes back | 22 |
| Turn a Node file into a circuit, and run it live | Attaches a ticket router written in Node and asks for its circuit | The code read line by line, the model call bound to `ask-model`, the routing as SEJ, the circuit laid out, the W-9 ticket's queue found different from the code and mended, and the run lit across the circuit to PAGE_ON_CALL, as the code returns | 23 |
| Turn a Python file into a circuit, and run it live | Attaches an earnings-quality module written in Python and asks for its circuit | The statements read bound to `read-yahoo-financial-statements`, the arithmetic and the grading as SEJ, Microsoft's 134 against the circuit's 133 found and the rounding mended, and the run on McDonald's lit to STRONG at 117%, as the code returns | 23 |
| Turn a C# file into a circuit, and run it live | Attaches an invoice late-fee class written in C# and asks for its circuit | The billing API's read bound to `http-exchange` with the key named in the vault, the fee as SEJ, Northwind's 3082 cents against the circuit's 3083 found and mended to round a half as `Math.Round` does, and the run on Contoso's invoice lit to FEE_DUE at 1545 cents, as the code returns | 23 |
| Turn a Java file into a circuit, and run it live | Attaches a stock-reorder class written in Java and asks for its circuit | The JDBC query bound to `sql-database-reader`, the reorder rules as SEJ, the decaf's DISCONTINUED against the circuit's REORDER found and mended to compare the status as `equalsIgnoreCase` does, and the run on the espresso beans lit to REORDER for 216 units, as the code returns | 23 |
| Stop, reconnect, queue, and work in the background | Stops a turn with Escape, loses the connection, queues a follow-up with Alt+Enter, starts another conversation and comes back | A stop requested and then confirmed, the dropped lines recovered and counted, the queued turn run in order, and the background turn finished while away | 13 |

The scenes are data ([data/scenes](data/scenes), contract [scene](contracts/scene.draft.schema.json)). Each has chapters, and each step has its narration and its actions: `click`, `hover`, `type`, `key`, `clock`, `net` and `wait`. A step marked `detail` belongs only to play with details open. `js/scene.js` replays them, pure, and both the player and the checks use it.

## Code into a circuit

The owner, 2026-12-09: “Create a scene for each language: Node, Python, CSharp, Java. Where we can attached a code file and transform the code into a capability circuit.” And: “The design needs to show how to convert/reverse engineer code from the four languages in separate scenes into SEJ, and then a capability circuity, and then run it live.”

Each language is its own scene and its own conversation, and each goes the same way:

1. **Attach.** The file is attached in the composer, which takes `.mjs`, `.js`, `.py`, `.cs` and `.java`.
2. **Read.** The agent reads the code into constructs: each one's lines, what it says, and the part of the circuit it becomes. The code view marks the lines it read.
3. **Bind.** Each call the code makes outside itself is weighed against the catalogue's capabilities, and the closest is bound as its step's provider.
4. **SEJ.** Each step that works a value out is written as SEJ, shown beside the lines it came from.
5. **Circuit.** The blueprint is laid out into a capability circuit by circuit maintenance's own engine and drawn as Circuit Maintenance draws it.
6. **Check.** The code and the circuit run on the same examples. Where they differ, the agent says which example and which member differs, shows the SEJ that works it out, mends it at the next revision, and checks again until every example is the same.
7. **Run live.** On the engineer's word, the run plays across the circuit. Each step lights as the turn says it lands: the current step white, the steps done green, the outcome at the end, with the capability's own message beneath. The whole circuit stays at full strength the whole time, and nothing around the lit step is faded. The strip beneath the circuit says the run and how far it has got (“Running now: … · 2 of 4 steps done”), then its outcome. The owner, 2026-12-09: “the circuits should not be dimmed out.”

What the code returns is never typed. `scripts/code-run.mjs` runs each file in its own language (Node 20.19.0, Python 3.12.10, .NET 10.0.6 and Java 21.0.12 here; C# is built with `dotnet build` and Java with `javac`, into the OS temp folder), each outside call answered by the example's simulated answer, and keeps the results under the file's digest. `scripts/programs.mjs` builds and runs the circuit at each revision with circuit maintenance's engine (`layoutOf`, `buildEditsOf`, `runBuilt`), read where that design keeps it. The checks fail when a file changes and isn't run again.

The programs are data ([data/programs](data/programs), contract [program](contracts/program.draft.schema.json)): the file, its entry, its constructs, its calls, its blueprint, its SEJ at each revision, how the code's members read as the circuit's, and its examples. The four scenes are the same data on the same contracts: a program, a conversation and a scene each, and a harness for the language in `scripts/code`. The owner tried Node and Python first, as rule 7 asks of a visual that repeats, and on “These look good. Proceed with C# and Java scenes” C# and Java followed as data on the same contracts. The program contract gained one thing for them: a parity's `values`, which reads an enum the code returns as the circuit's outcome.

## Code in colour

The owner, 2026-12-09: “all code displayed needs to have color. You already see this with the Java code in the learning studio of sfx-website application. Therefore, all code displayed in the coding agent tool need color schemes as well.” And: “That applies to JSON as well.”

Every block of code and every JSON value the conversation shows is drawn the way the Workbench's editor draws the Learning Studio's Java. It uses the app's one editor renderer's lexer (`src/lib/source-syntax.js`), the language's profile, and the app's palette (`wb-ls-syn-*` in `public/css/workbench-learning.css`), each read where the app keeps it. `js/syntax.js` lays the lines out as the editor does: numbered where a file is shown, with indentation guides at the language's tab stops, and a long line hung under its own indentation, broken after a dot, a bracket or a comma.

| What is shown | In |
|---|---|
| An attached file, the lines read marked | Its own language: JavaScript for Node, Python, C#, Java |
| A call's code, and the code beside the circuit | The file's language |
| SEJ, a blueprint's specification, evidence, a run's input and result, a trace's values, a value in a sentence | JSON |
| A selection as its decision list, before and after an edit | The decision list (`sej-decisions`) |
| A feature and its scenarios | Gherkin |

Java and Gherkin are the app's profiles (`src/policy/learning-source.json`), named in `app.uses` of [data/languages.json](data/languages.json). JSON, JavaScript, Python, C# and the decision list are drafted there by this design under the app's own profile contract (`language` in `contracts/policy/learning-source.schema.json`), and its contract is [languages](contracts/languages.draft.schema.json). The build adds them to the app's policy as they are (need `code-colour`). No language is named in code: a file is read in the profile that lists its extension.

## The acceptance

The brief's eight acceptance items, each held at the scene steps the review page links to ([data/story.json](data/story.json), `acceptance`):

1. An unrelated engineering question is answered with no assignment and no capability to pick.
2. The dividend authoring is replayed as one conversation, with every turn, provider decision, repair and result.
3. The pickup failure is reproduced, and the earlier edit opens while the rerun goes on. Later lines arrive below it, and the opened line stays still.
4. Only the customer preview is opened, a value is followed to its binding and recorded source, it is closed again, and the draft is still there.
5. A requirement is corrected mid-turn, and the acknowledged change is told apart from the work already done.
6. Why an invocation was blocked: the claimed evidence is followed into Run Analysis and back.
7. Stop, reconnect, a queued follow-up, background work, the keys, a phone's width and a reload.
8. The whole demonstration still tells its story with every detail closed.

What the owner asked since is held the same way, each part at its steps (`requests` in the story): each language its own scene, the code attached, read into SEJ, laid out as a circuit, checked against what the code returns, and run live.

## What is real, and what is the design's

- **The Workbench's.** The shell, rail, sidebar, messages, emblem, icons and composer, drawn with the app's own stylesheets (`public/css/site.css`, `workbench.css`), icon sprite and emblem (`src/views/workbench`). Code is coloured by the app's editor lexer and palette (`src/lib/source-syntax.js`, `public/css/workbench-learning.css`).
- **The design's.** Every reply is scripted and every result simulated. The pickup check is the design's own declaration ([data/subjects](data/subjects)). Its outcomes are worked out by circuit maintenance's own SEJ evaluator, which `js/sej.js` imports where it is kept.
- **The code's.** The Node, Python, C# and Java files are the design's own ([data/code](data/code)), and each is run for real in its own language on every example. Only the answers from outside the code are simulated, the same answers the circuit's runs get.
- **Read by reference.** The dividend authoring is circuit maintenance's session, description and scene. The blocked invocation and the claim rules are Run Analysis's. `data/sources.json` names each by path and pointer, and `scripts/bundle.mjs` reads them where they are kept, never copied. Each line that rests on one names it.
- **Read from the identity database, for reference.** What the conversation package has today, read from its catalog views (`scripts/conversation-read.mjs`, [data/identity/conversation.json](data/identity/conversation.json)). No row was read, and nothing in the design is decided by it.
- **Destinations as they are.** Circuit Maintenance and Run Analysis open over the conversation at the place a line names. Each is served by its own server, answered through this design's at its own address beside this one (`../<design>/<page>`), so it opens the same here and in Workbench › Designs, and the conversation keeps its place while one is open.

## Where conversations live, and what manages them

This section is for whoever builds the conversation: sfx-platform's desktop and web apps, or this website's Workbench. Both follow the same answer. The app draws the screens, calls what is named here, and keeps nothing of a conversation itself.

Everything here starts from what the screens let a person do. None of it is decided by what the identity database, the catalogue, OV3 or the kernels do today. The backend serves the front end: each thing the screens need is a need the backend team meets, in whatever way it chooses. The owner, 2026-12-08: “don't make decisions based on what limitations you see today or based on what you see today. It is up to the back end team. It is up to the back end to support the front end. So there are no limits on what we can do.”

### Decided

- **Conversations live in the identity database.** A conversation belongs to the person who has it, so it is kept with the person. Every device and every app draws the same conversation from there: a reload, a phone, or a conversation left working in the background.
- **The API capability catalogue manages them.** Everything the app does with a conversation is a catalogue command.
  - A command that only reads answers by its route, so looking never admits a run ([AGENTS.md rule 2](../../AGENTS.md)).
  - A command that changes something is admitted through `POST /runs`.
  - The engineering process stays on the catalogue's stable surface ([the foundation](../../docs/authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores)), and the app never calls an estate capability to manage a conversation.
- **The app keeps nothing of a conversation.** Neither sfx-platform's apps nor the website's content store keep one. The Workbench's conversations, today in the content store's `workbench` collection (`workbench/conversation` v10), move to the identity database when the Workbench builds this design. The browser keeps only what belongs to its own screen, per device: which lines are open, the scroll anchor, the composer's draft and the captions choice.
- **A line references its run's evidence, never copies it** ([composition by reference](../../docs/composition-by-reference.md)). What a line says comes from the run that did the work, and the conversation names that run.
- **It moves with the migration.** The identity database moves to Cloud SQL with everything else ([the GCP plan](../gcp-cluster/README.md)), and conversations go with it.

### The commands the app calls

| Command | Called | What the screen gets |
|---|---|---|
| `list-agent-conversations` | `GET /conversations` | The sidebar: every one of the person's conversations, with title, project, pin, archive, and whether its work is going on |
| `read-agent-conversation` | `GET /conversations/{conversationId}` | One conversation as the screen draws it. That is every turn; every line of each turn, with the object it pins; each finish; and the messages waiting: a steer not yet taken, a stop requested, the queue |
| `follow-agent-conversations` | `GET /conversations/events` | One live stream for the screen. It carries every occurrence of the open conversation as it happens, and each change to the person's other conversations, so the sidebar stays current |
| `send-agent-message` | `POST /runs` | The composer's Send and Queue: a new turn (and a new conversation, for the first message), a steer, or a queued follow-up |
| `withdraw-agent-message` | `POST /runs` | A queued message taken back before it starts |
| `stop-agent-turn` | `POST /runs` | The working turn stopped at its next checkpoint |
| `resume-agent-turn` | `POST /runs` | The stopped turn carried on from where it stopped |
| `arrange-agent-conversation` | `POST /runs` | Rename, pin, archive or restore, and move to a project |
| `keep-agent-attachment` | `POST /runs` | A file kept once as the person's, named by its SHA-256 |

Each command is published in the API capability catalogue with its fixtures and activated when they pass, the way the [catalogue maintenance design](../api-catalogue-maintenance/README.md) shows. What each one sends and answers is what the screens draw. The catalogue authors those contracts from this design's view data, and no existing contract is a reason to answer less.

### What happens, from the screen's side

1. **Send.** With nothing working, the message starts a turn; the first message also starts a new conversation. The screen mints the message's ID, so a retried click never sends twice.
2. **Following the work.** Every line arrives on `follow-agent-conversations` as it happens. Each line carries its stable ID, its moment, its kind, its turn, and the object it names, by identity, revision and digest. The words the agent says arrive the same way, and the turn ends with its finish: what changed, what was checked and what's still open.
3. **Steer.** While a turn works, Send steers it. The agent takes the correction at its next checkpoint and acknowledges it there. The screen marks that point: the work before it was done before the correction, and the work after it is the corrected work.
4. **Queue.** Queue keeps the message waiting under the composer. Queued messages start in order when the working turn finishes, whether or not anyone is watching. The person can take one back until it starts.
5. **Stop and resume.** Stop shows as requested at once and as confirmed when the turn stops at its next checkpoint. A stopped turn holds the queue. Resume carries the same turn on from where it stopped.
6. **A dropped connection.** The stream picks up from the last ID the screen had, sends nothing twice, and the screen says how many lines came back.
7. **Reload, another device, coming back.** The screen reads the conversation whole with `read-agent-conversation`, then follows it live. A conversation left working in the background has kept working, and the screen shows where it got to.
8. **An earlier line.** A line opens onto its object at the revision it pinned, read by its digest with `read-declaration`, so later edits never change what it shows.

### Who builds what

- **The backend team:** the identity database keeping conversations, the catalogue's commands, and OV3 working the way the turn shows. That means taking a steer or a stop at its next checkpoint, resuming from one, saying what it does as it goes, pinning each object it names, and working when nobody watches. How each is built is theirs.
- **The app:** only screens. It calls the commands above, follows the stream, draws every state named here, and keeps nothing but its own screen's state. In this website, the routes enter its sfx-api policy through the boundary's change control once the catalogue activates them ([the boundary](../../docs/sfx-api-foundation-boundary.md#limits-and-change-control)).

### What there is today, for the backend team

This is context, never a constraint:

- **The conversation package.** The identity database already has one, installed on 2026-11-07. It has conversation, thread and turn tables and one procedure, `conversation.manage`, with 11 actions. `scripts/conversation-read.mjs` reads its shape from the catalog views (no rows) into [data/identity/conversation.json](data/identity/conversation.json).
- **The estate's `manage-conversation`.** The estate declares this capability, which reaches the same procedure.

The backend team extends, replaces or retires either to meet the commands above. Nothing here asks the screens to fit what exists.

### What it costs, from the screen's side

- **Per view.** The sidebar is one read. Opening a conversation is one read and one stream for everything the screen shows live.
- **Per action.** One run each for send, withdraw, stop, resume, arrange and attach.
- **Bytes.**
  - A line costs the conversation a reference to its run's evidence, never a copy.
  - An attachment is kept once and named by its digest.
  - What the conversation keeps grows with its turns and messages, never with the size of what a line names.

### The needs

Each need says where it lands and the scene steps that show it ([data/needs.json](data/needs.json); the review page draws each in full). None is an sfx-api operation.

| Need | Lands in | What | Shown at |
|---|---|---|---|
| `list-agent-conversations` | Catalogue, `GET /conversations` | The sidebar | Resilience, `elsewhere` |
| `read-agent-conversation` | Catalogue, `GET /conversations/{conversationId}` | A conversation whole, as the screen draws it | Resilience, `returned` |
| `follow-agent-conversations` | Catalogue, `GET /conversations/events` | One live stream, resumed after a drop | Pickup, `later`; Resilience, `lost`, `recovered`, `elsewhere` |
| `send-agent-message` | Catalogue, `POST /runs` | Send and Queue: a turn, a steer or a follow-up | Question, `ask`; Pickup, `ask`; Correction, `steer`, `taken`; Resilience, `queue`, `queued-ran` |
| `withdraw-agent-message` | Catalogue, `POST /runs` | A queued message taken back | Resilience, `queue` |
| `stop-agent-turn` | Catalogue, `POST /runs` | Requested, then confirmed at the next checkpoint | Resilience, `stop`, `stopped` |
| `resume-agent-turn` | Catalogue, `POST /runs` | The same turn carried on | Resilience, `resume` |
| `arrange-agent-conversation` | Catalogue, `POST /runs` | Rename, pin, archive, move to a project | The Workbench today (`src/views/workbench/menus.js`); the design's sidebar doesn't draw it yet |
| `keep-agent-attachment` | Catalogue, `POST /runs` | A file kept once, by digest | Dividend, `ask` |
| Conversations kept with the person | Identity database | Everything a conversation is, for every device | Resilience, `background`, `returned` |
| OV3 works the way the turn shows | OV3 | Steers and stops at checkpoints, resume, its words as it goes, its finish | Pickup, `failed`; Correction, `taken`; Resilience, `stopped`, `resume` |
| Each line pins its object | OV3 | Identity, revision and digest on every line | Pickup, `edit-open`, `later` |
| Destinations open at a place and hand back | The app | Circuit Maintenance at a beat, Run Analysis at a claim, and back | Blocked, `away`, `back`; Dividend, `circuit` |
| Each kernel's own observations | Catalogue (`verify`) | Each language's own result on every example | Pickup, `finished` |
| `read-code-into-circuit` | Catalogue, `POST /runs` | An attached file read into constructs, bound calls, a blueprint and SEJ | Node, `read`, `guard`; Python, `read`, `guard`; C#, `read`, `guard`; Java, `read`, `guard` |
| `run-code-on-examples` | Catalogue, `POST /runs` | The code run in its own language, sandboxed, on each example, kept under its digest | Node, `differs`, `same`; Python, `differs`, `same`; C#, `differs`, `same`; Java, `differs`, `same` |
| The code's own decimals | Catalogue (`decimal-arithmetic`, circuit maintenance's) | SEJ that keeps the code's own decimal figure, not a whole percent | Python, `msft`, `where` |
| A run told as it goes | OV3 | Each step said as it lands, from the run's own events, so the circuit lights as the turn tells it | Node, `admitted`, `ended`; Python, `ended`; C#, `admitted`, `ended`; Java, `admitted`, `ended` |
| Code in colour in every language shown | The app (`src/policy/learning-source.json`) | The profiles drafted in `data/languages.json` added to the app's editor policy as they are | Node, Python, C# and Java, `code`; C#, `sej`; Pickup, `later`; Blocked, `missing` |

The design also relies on six of circuit maintenance's needs, which are recorded there and not repeated here: author-capability, store-declaration, read-declaration, search-catalogue, verify and decimal-arithmetic.

## The checks

`scripts/check.mjs` holds the following, with no browser. A finding exits 1.

- Every contract compiles under its own `$id`, and every data file meets the contract it names with `$schema`.
- Every glyph the data and the code name is in the app's sprite.
- Everything referenced exists: the source pointers, the story's scenes, screens and acceptance steps, the needs' steps and shared needs, and circuit maintenance's beats.
- Every scene plays, and the view contract holds at each step.
  - Nothing reads `undefined` or `NaN`.
  - No line is drawn twice.
  - Nothing opens by itself.
- Leaving for a destination and coming back restores what was open, the anchor and the draft.
- Every conversation tells the same words with its details closed as with them open.
- The dividend replay leaves out nothing of circuit maintenance's session.
- The pickup run is AVAILABLE, and SHORT after the shelf correction.
- Each attached code file holds what its conversation says of it:
  - its blueprint holds circuit maintenance's specification contract and lays out with nothing found;
  - each call's bound capability is in the catalogue and is its step's provider;
  - each construct's words are on its lines, its part is in the drawn circuit, and its pointer is a node of the last SEJ;
  - what the code returned was observed of the file as it is now;
  - the example a difficulty names differs at its revision, and every example is the same at the last;
  - the live run is admitted, ends in success and is the same as the code.
- `styles/blueprint.css` is what circuit maintenance's stylesheet makes now (`blueprint-css.mjs --check`).
- Every language is drawn in: the app's profiles it names are the app's, no drafted profile reuses an app id or another's extension, each grammar compiles with the app's lexer, and each attached file has a profile whose tokens give its text back exactly, in colour.
- Every line opens onto its object, three levels down, and every block of code and JSON value drawn there is in colour, in a language a profile declares. A `<pre>` that names no language is a finding.
- The rendered observations match those pinned in [data/observed.json](data/observed.json). `--write` re-pins them when the screens change on purpose.

`scripts/look.mjs` is the walk the owner's eye judges, using the browser's own mouse and keys. It covers:

- the review page;
- a new conversation;
- the pickup request followed in real time, in which the opened edit must not move while lines arrive;
- a reload;
- a phone's width and its drawer;
- Run Analysis and back;
- a scene playing;
- every step of a scene (`beats-<scene>`);
- each screen the review page shows of a scene, scrolled as the review page scrolls it (`screens-<scene>`).

## How it is built

- **One state and one reducer.** `step(S, cmd, D)` returns the next state, `view(S, D)` returns the page's HTML, and the page is morphed in place with circuit maintenance's `morph` (`js/app.js`). Commands are data on the element that carries them (`data-t`, `data-cmd`). The keys are data too ([data/keys.json](data/keys.json)), each with the state it applies in.
- **The stream.** A turn's lines carry the second they arrive at, and a running turn has an elapsed time and a cursor (`js/stream.js`):
  - A stop is requested, then confirmed at the next checkpoint.
  - A steer is acknowledged at the next checkpoint, and the turn takes its corrected branch.
  - A queued message starts when the running turn ends.
  - With the connection down the cursor holds, and reconnecting says how many lines came back.
- **Inspection.** A line opens one level at a time onto its object at the revision its turn pinned. Only the levels the person opens are drawn (`js/inspect.js`).
- **Words, glyphs and look are data** ([data/surface.json](data/surface.json), [data/look.json](data/look.json)). An outcome's glyph and tone come from its subject.
- **The contracts are drafts** in [contracts](contracts). Each has the `$id` `https://www.sidefx.io/designs/coding-agent/<name>.draft.json`.

## Files

| Path | What it holds |
|---|---|
| `index.html`, `js/review.js` | The review page: the scenes, the screens replayed at their steps, the acceptance, the needs, what is real |
| `prototype.html`, `js/prototype.js` | The conversation, live: the clock, the keys, local storage, export |
| `js/app.js`, `js/stream.js`, `js/inspect.js`, `js/sej.js` | The state, the stream, inspection, and SEJ traces and diffs over circuit maintenance's evaluator |
| `js/program.js` | An attached code file: its code, constructs, calls, SEJ beside the code, the circuit drawn and lit, the code beside the circuit, and the live run |
| `js/syntax.js` | Code in colour: the app's editor lexer over each language's profile, laid out in lines as the editor lays them out |
| `js/scene.js`, `js/player.js` | The scene replay and the player |
| `data/` | The words, look, keys, story, needs, sources, languages, conversations, subjects, scenes and pinned observations; `data/identity`, the conversation package as read; `data/programs` and `data/code`, the attached code files; `data/code-runs.json`, what each returned in its own language |
| `contracts/` | The fifteen draft contracts |
| `scripts/` | `serve.mjs`, `bundle.mjs`, `check.mjs`, `look.mjs`, `conversation-read.mjs`, `programs.mjs`, `code-run.mjs` and its harnesses in `code/`, `blueprint-css.mjs` |
| `styles/coding-agent.css` | The design's styles over the Workbench's own |
| `styles/blueprint.css` | Circuit Maintenance's circuit styles, made by `blueprint-css.mjs` and scoped to the drawing |
