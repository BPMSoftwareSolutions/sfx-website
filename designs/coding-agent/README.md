# SideFX coding agent (design)

One conversation in the signed-in Workbench. The engineer asks anything. A question ends with an answer. A request to build grows one assistant turn below it, in plain language, with short lines saying what was done. A line opens only when the engineer asks, and it opens onto the named object behind it, at the revision the message pinned. While the work goes on, the engineer can keep typing, steer the turn, queue a follow-up, stop it, or open Circuit Maintenance or Run Analysis and come back to the same place. The commission is [sidefx-coding-agent.md](sidefx-coding-agent.md).

This is a design, under [AGENTS.md rule 7](../../AGENTS.md). It draws what should be and shows it working by simulation. It calls no model, admits no run and touches nothing outside this folder. What the backend can't do yet is drawn working and recorded as a need ([data/needs.json](data/needs.json)), never left out. Where conversations live and what manages them is settled [below](#where-conversations-live-and-what-manages-them), so the app decides none of it.

**Cost.** One page load reads `bundle.json` and the app's icon sprite. `bundle.json` is about 130 KB:

- the sources read where they are kept, 53 KB: circuit maintenance's dividend session, description and scene, and Run Analysis's claim rules and blocked story;
- the conversations, 26 KB;
- the scenes, 19 KB;
- the words, 10 KB;
- the story, needs, subject, keys and look, under 9 KB each.

A click or a tick is one `step` and one morph of the page. A running turn ticks every 250 ms (`look.live.tick`) and only while some turn is working. Replaying a whole scene in Node takes a few milliseconds, so stepping back recomputes from the start. The design keeps its conversations in the browser's local storage, a few KB each; the build keeps them in the identity database, as below. Nothing else is written, and nothing grows with use.

## Run it

```
node designs/coding-agent/scripts/serve.mjs                     serves on http://127.0.0.1:4196 (with Run Analysis and Circuit Maintenance beside it)
  http://127.0.0.1:4196/designs/coding-agent/                   the review page
  http://127.0.0.1:4196/designs/coding-agent/prototype.html     the conversation
  http://127.0.0.1:4196/designs/coding-agent/prototype.html?scene=pickup        a scene, played
     &at=<step> &play=0 (paused) &closed=1 (details closed) &guided=1 (your turn) &fresh=1 (a new conversation)

node designs/coding-agent/scripts/check.mjs                     every check (under a second); --write re-pins the rendered observations
node designs/coding-agent/scripts/look.mjs <out-dir>            screenshots as a person sees them (a walk, not a check); --only review,live,phone,…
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
| Stop, reconnect, queue, and work in the background | Stops a turn with Escape, loses the connection, queues a follow-up with Alt+Enter, starts another conversation and comes back | A stop requested and then confirmed, the dropped lines recovered and counted, the queued turn run in order, and the background turn finished while away | 13 |

The scenes are data ([data/scenes](data/scenes), contract [scene](contracts/scene.draft.schema.json)). Each has chapters, and each step has its narration and its actions: `click`, `hover`, `type`, `key`, `clock`, `net` and `wait`. A step marked `detail` belongs only to play with details open. `js/scene.js` replays them, pure, and both the player and the checks use it.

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

## What is real, and what is the design's

- **The Workbench's.** The shell, rail, sidebar, messages, emblem, icons and composer, drawn with the app's own stylesheets (`public/css/site.css`, `workbench.css`), icon sprite and emblem (`src/views/workbench`).
- **The design's.** Every reply is scripted and every result simulated. The pickup check is the design's own declaration ([data/subjects](data/subjects)). Its outcomes are worked out by circuit maintenance's own SEJ evaluator, which `js/sej.js` imports where it is kept.
- **Read by reference.** The dividend authoring is circuit maintenance's session, description and scene. The blocked invocation and the claim rules are Run Analysis's. `data/sources.json` names each by path and pointer, and `scripts/bundle.mjs` reads them where they are kept, never copied. Each line that rests on one names it.
- **Read from the identity database, for reference.** What the conversation package has today, read from its catalog views (`scripts/conversation-read.mjs`, [data/identity/conversation.json](data/identity/conversation.json)). No row was read, and nothing in the design is decided by it.
- **Destinations as they are.** Circuit Maintenance and Run Analysis open over the conversation at the place a line names. Each is served by its own server, and the conversation keeps its place while one is open.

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

The design also relies on five of circuit maintenance's needs, which are recorded there and not repeated here: author-capability, store-declaration, read-declaration, search-catalogue and verify.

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
- Every line opens onto its object, three levels down.
- The rendered observations match the 83 pinned in [data/observed.json](data/observed.json). `--write` re-pins them when the screens change on purpose.

`scripts/look.mjs` is the walk the owner's eye judges, using the browser's own mouse and keys. It covers:

- the review page;
- a new conversation;
- the pickup request followed in real time, in which the opened edit must not move while lines arrive;
- a reload;
- a phone's width and its drawer;
- Run Analysis and back;
- a scene playing.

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
| `js/scene.js`, `js/player.js` | The scene replay and the player |
| `data/` | The words, look, keys, story, needs, sources, conversations, subjects, scenes and pinned observations; `data/identity`, the conversation package as read |
| `contracts/` | The twelve draft contracts |
| `scripts/` | `serve.mjs`, `bundle.mjs`, `check.mjs`, `look.mjs`, `conversation-read.mjs` |
| `styles/coding-agent.css` | The design's styles over the Workbench's own |
