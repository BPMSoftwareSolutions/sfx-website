# The business world: characters, episodes and editions

**2026-11-20 · a design: nothing here is admitted or shipped (AGENTS.md rule 7) · the owner's brief: [design-discussion.md](design-discussion.md)**

A person watches a character solve a business problem on YouTube, opens the same scenario in the Learning Studio, then puts the character, the buildings, the machines and the workflow pieces on a table to rehearse it with their team. This design is the runway for that: one operational world with a cast in business roles, and one episode told in every edition the owner named.

The first episode is brief R01-2 of Reliability and performance, lesson R01.2 *Choose an SLO customers care about*. **“Accepted isn't paid”**: Rosa's payroll is accepted at once on Tuesday, payday is Friday morning, and Theo has to choose what the settlement service is measured by. The story is staged on the lesson's own diagram (`module-r01`, flow `r01-2`), with Rosa standing in the customer's place.

## Open these

Every page opens straight from this checkout over `file://`, with the design's data and a fake identity. Start at **[index.html](index.html)**, the review page, or at **[scene.html](scene.html)**: the episode alone on its 3D stage, full window. The owner, having played it: “Wow! Now that's powerful! Yeah, baby. Let's scale that out for the remaining.” Every stage page below draws the same stage. The pages are in `screens/`:

| Page | Edition |
|---|---|
| `episode.html` | The story, as the studio tells it: the scene, the cast, the beats, the six elements, the record |
| `live.html` | Live operations: nothing is bound yet, so every step is drawn unresolved |
| `playback.html` | Playback of a retained run (a simulated one: no real run of this scenario is kept) |
| `simulation.html` | Simulation: inject the lesson's declared condition, move the story's clock |
| `training.html` | Interactive training: take Theo's role and choose; every choice shows whether it holds, why and the evidence |
| `broadcast.html` | YouTube episode: the edited cut, where its footage and soundtrack are recorded for the film |
| `tabletop.html` | Physical tabletop exercise: boards, standees, 3D pieces (STL), tokens, cards and rounds, printable |
| `cast.html` | The cast and the world, each character turning and moving |
| `course.html` | Where it starts: the course page's brief R01-2 with the episode's entry |

## What drives it

Everything a page draws is data under a draft contract (`contracts/*.draft.schema.json`), and no script holds a word, a colour or a setting.

- **What the lesson says is never restated.** Every teaching claim is a JSON pointer into `src/content/workbench-learning-modules/reliability-performance-r01.json`: the promise, the contract, the obligation, the declared conditions, the exercises, the evidence, the proof obligations. The owner's words are quoted from `design-discussion.md` and checked verbatim. What the story adds (names, dialogue, places, shots) is marked `authored` and listed on the review page for the owner to confirm.
- **The six elements** (person, objective, obligation, complication, decision, evidence) each say what they are in the story and name the lesson's words they rest on (`data/episodes/r01-2.json` `elements`).
- **The beats play the lesson's flow**, each step once and in order. The complication is the lesson's declared condition `fast-ack-slow-result`; the open request is `inside-deadline`. Every beat's record is what `scripts/simulate.js` judges at the beat's story time, so the story and the simulation cannot disagree.
- **The scene is the lesson's diagram, revised.** At acceptance the service returns the acknowledgment while the request goes on to reconciliation: a fork, drawn as one, per the diagram standard. The proposed revision is in `data/diagrams/`.
- **The characters are Learning Studio entity types** (`data/objects/cast.json`, under the Studio's own objects contract and rig rules): five roles from the brief, each with a walk, a point, a reaction and the role's own work.
- **Every line is heard and read.** The voice is FilmCraft's, one clip per line in its character's voice (`voice/`, made by `film.mjs --voice`), and the same clips go into the film, so a line sounds the same in the studio and on YouTube. The subtitle sits over the stage. Both are settings (`data/stage.json` `captions`: on by default, the speaker's name, size, top or bottom; `voice`: on by default, its level), each with its own button on every stage, and each viewer's choice is remembered. `voice/` and `film/` are made again from the data and kept out of git.
- **The film is made by FilmCraft** ([storytold/filmcraft](https://github.com/storytold/filmcraft), 0.20.1, MIT or Apache-2.0), from `data/film.json`: title card, each beat's footage (or a slate saying it is not recorded), the SLI and end cards, every line spoken in its speaker's voice one after another, captions burned in and kept as an SRT for YouTube, the soundtrack under the dialogue, and the YouTube 1080p export.

## Tools

Run from the repository root, with Node alone.

| Command | What it does |
|---|---|
| `node designs/business-world/scripts/check.mjs` | Every computed fact of `data/screen-facts.json`: contracts, words, ids, beats against the flow, records against the simulation, rigs, the diagram lint, the scripts' rules. `--only a,b` runs some; `--write` rewrites the retained simulated run |
| `node designs/business-world/scripts/render.mjs` | Writes the pages, their data and the review page |
| `node designs/business-world/scripts/scene.mjs` | Writes `scene.html`, the episode alone on its 3D stage (after `render.mjs`, whose page data it reads) |
| `node designs/business-world/scripts/smoke-scene.mjs` | Plays the whole episode through `scene.html`'s scripts in Node on the engine's software painter: no browser, a smoke run, not a look. Every stage page draws this one scene from the one story (`scripts/story.js`), so this run checks them all |
| `node designs/business-world/scripts/film.mjs --voice` | Speaks every line once with FilmCraft, in the voice `data/film.json` casts for its speaker (its natural voices when installed, `--voices basic` for the built-in ones, `--download-voices` fetches the natural ones once), into `voice/` with the list of clips; a clip whose words and voice are unchanged is kept. Reports any beat too short for its lines. The pages play these clips, and the film is made from them |
| `node designs/business-world/scripts/footage.mjs` | Renders the film's footage: the 3D stage alone (`scene.html?render`, the same story, shots and camera moves as playing), frame by frame in the installed Chrome, one folder of frames per beat, and the soundtrack, into `film-footage/` (about 15 minutes and 850 MB; kept out of git). `--beats 3` renders some beats only |
| `node designs/business-world/scripts/film.mjs --footage designs/business-world/film-footage` | Assembles the film with FilmCraft from that footage (or beat recordings from the YouTube edition), the voice clips, the captions and the soundtrack, into `film/`. Every stage's Download button saves it. Without footage every beat is a slate |

`film.mjs` finds FilmCraft through `FILMCRAFT_CLI`. The CLI used to make the film here is FilmCraft 0.20.1's Windows release, downloaded and checked against the release's `SHA256SUMS.txt`: `C:\temp\filmcraft-0.20.1\app\filmcraft-0.20.1-windows-x64-portable\filmcraft-cli.exe`. The owner's checkout at `C:\labs\Repos\filmcraft` is v0.8.0 and has no build.

## What is real and what is not

- The lesson, its conditions, its exercises and its proof obligations are the course's own content.
- The cast, the places, the dialogue and the story's week are a teaching example. No money moves and no service is connected.
- The simulation's requests and times are synthetic, and every page that shows them says *simulated*.
- No operation is bound to this scenario, so Live operations draws that absence. No real run is retained, so Playback replays a simulated run and says so.
- The 3D footage is recorded in the browser by the person, from the YouTube edition; nothing records it for them.
