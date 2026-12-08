# SideFX coding agent (design)

One conversation in the signed-in Workbench. The engineer asks anything. A question ends with an answer. A request to build grows one assistant turn below it, in plain language, with short lines saying what was done. A line opens only when the engineer asks, and it opens onto the named object behind it, at the revision the message pinned. While the work goes on, the engineer can keep typing, steer the turn, queue a follow-up, stop it, or open Circuit Maintenance or Run Analysis and come back to the same place. The commission is [sidefx-coding-agent.md](sidefx-coding-agent.md).

This is a design, under [AGENTS.md rule 7](../../AGENTS.md). It draws what should be and shows it working by simulation. It calls no model, admits no run and touches nothing outside this folder. What the backend can't do yet is drawn working and recorded as a need ([data/needs.json](data/needs.json)), never left out.

**Cost.** One page load reads `bundle.json` and the app's icon sprite. `bundle.json` is about 130 KB:

- the sources read where they are kept, 53 KB: circuit maintenance's dividend session, description and scene, and Run Analysis's claim rules and blocked story;
- the conversations, 26 KB;
- the scenes, 19 KB;
- the words, 10 KB;
- the story, needs, subject, keys and look, under 9 KB each.

A click or a tick is one `step` and one morph of the page. A running turn ticks every 250 ms (`look.live.tick`) and only while some turn is working. Replaying a whole scene in Node takes a few milliseconds, so stepping back recomputes from the start. The conversation is kept in the browser's local storage, a few KB per conversation. Nothing else is written, and nothing grows with use.

## Run it

```
node designs/coding-agent/scripts/serve.mjs                     serves on http://127.0.0.1:4196 (with Run Analysis and Circuit Maintenance beside it)
  http://127.0.0.1:4196/designs/coding-agent/                   the review page
  http://127.0.0.1:4196/designs/coding-agent/prototype.html     the conversation
  http://127.0.0.1:4196/designs/coding-agent/prototype.html?scene=pickup        a scene, played
     &at=<step> &play=0 (paused) &closed=1 (details closed) &guided=1 (your turn) &fresh=1 (a new conversation)

node designs/coding-agent/scripts/check.mjs                     every check (under a second); --write re-pins the rendered observations
node designs/coding-agent/scripts/look.mjs <out-dir>            screenshots as a person sees them (a walk, not a check); --only review,live,phone,…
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
- **Destinations as they are.** Circuit Maintenance and Run Analysis open over the conversation at the place a line names. Each is served by its own server, and the conversation keeps its place while one is open.

## The needs

Each need is named by what it does, and the scene steps that use it ([data/needs.json](data/needs.json); the review page draws each one in full). A need is a catalogue capability or a change to something that exists, never an sfx-api operation.

| Need | Kind | What | Used at |
|---|---|---|---|
| observe-agent-turn | Capability | A turn's occurrences after a cursor, so a dropped connection picks up again and counts what it recovered | Resilience, `lost`, `recovered` |
| steer-agent-turn | Capability | A correction taken into a running turn at its next checkpoint, answered with that checkpoint | Correction, `steer`, `taken` |
| stop-agent-turn | Capability | A stop asked for, then answered at the next checkpoint; resume carries on from there | Resilience, `stop`, `stopped`, `resume` |
| queue-agent-turn | Capability | A follow-up kept behind a running turn and started when it ends | Resilience, `queue`, `queued-ran` |
| keep-agent-conversation | Capability | A conversation, its turns and its pinned revisions kept, so a reload or another device comes back as it was | Resilience, `background`, `returned` |
| A message names what it pins by digest | Change | Each line carries its object's digest and reads it with read-declaration | Pickup, `edit-open`, `later` |
| Destinations open at a place and hand back | Change | Circuit Maintenance at a beat, Run Analysis at a claim, each handing back to the conversation | Blocked, `away`, `back`; Dividend, `circuit` |
| Each kernel's own observations | Change | Each language's own result on every example, read from verify | Pickup, `finished` |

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
| `data/` | The words, look, keys, story, needs, sources, conversations, subjects, scenes and pinned observations |
| `contracts/` | The eleven draft contracts |
| `scripts/` | `serve.mjs`, `bundle.mjs`, `check.mjs`, `look.mjs` |
| `styles/coding-agent.css` | The design's styles over the Workbench's own |
