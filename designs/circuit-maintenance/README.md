# Circuit maintenance (design)

**2026-12-06 · a design: it never ships.** Maintenance from the circuits you already read. The run across the estate and the scenario circuit blueprint are the workbench. Every chip opens its circuit, and every part of the circuit (input field, event, operation, slot, provider, binding, inference model, outcome, UI/UX contract) opens its lens beneath it. Every change, repair, removal and trial run is made there, on the drawing, with the run still lit on it. Two scenes play the flow on the workbench itself, step by step.

The owner, 2026-12-06: “We need to design scenario circuit maintenance screen(s) that allow me to maintain and cleanup the ontology, circuit blueprint, workflow, operations, providers, slots, bindings, etc. directly from the circuit(s).” And: “I also want to design maintenance scenes that demonstrate the UX flow … so that I can play them back step by step.” And: “We don't need any 3D visuals.”

## Run it

```
node designs/circuit-maintenance/scripts/check.mjs                   every check, in about a second, no browser, no estate
node designs/circuit-maintenance/scripts/serve.mjs                    http://127.0.0.1:4192/designs/circuit-maintenance/   (Ctrl+C stops it)
node designs/circuit-maintenance/scripts/seed.mjs [--check]           read the circuits and the run again from the captured declarations
node designs/circuit-maintenance/scripts/look.mjs <out-dir> [--only review,workbench,beats-<scene>,play-<scene>] [--theme dark|light|both]
```

The pages:

- **Review** (`/designs/circuit-maintenance/`): the scenes, the screens they pass through (each one is the workbench itself in that state, never a picture), what you maintain and which step of which scene does it, the next scenes, and which parts are the estate's and which are the design's.
- **Workbench** (`prototype.html`): yours to use. Open a chip, click any part, hover any tile or part for what it says in full. Escape goes up a level. Wheel or drag moves the camera, and Fit gives following back.
- **A scene** (`prototype.html?scene=troubleshoot`, `?scene=compose`): the player at the bottom. Space plays or pauses, ← and → step, R restarts and C turns captions off. Speed goes up to 2×, and **Your turn** cues each part and waits for your own click. `&at=<step>` opens a scene at a step, and `&play=0` opens it paused.

Serving needs no sign-in and makes no call to the estate.

## The workbench, narrow and deep from the circuit

- **In the estate.** Every capability run 321bffd5 reached stands as a chip holding its own blueprint, lit as the run left it: green where an outcome returned, red at a declared failure, amber where no declared outcome matched. Arrows run from the step that made each call. Hovering a chip shows how it ended, who invoked it and where it failed.
- **The blueprint is the map.** Given, When and Then, with the providers, slots and event above the steps and each model chip under the step that dispatches it. It is lit by the platform's rules:
  - the input is gold, and its fields are dashed gold;
  - the event stays busy until the outcome returns;
  - the dot's current step is white, passed steps are green and a failed step is red;
  - slots, providers and models the run went through are violet (magenta for models);
  - the outcome it ended at is green, red or amber.

  Parts stay lit after the dot passes. Clicking a part lights it and what it touches, dims the rest, and the camera frames them.
- **The lens beneath** is a few big tiles with icons. Each tile opens a popup with its full value, and a tile that leads deeper is a link. Under the tiles are the part's actions. An action opens its editor in place:
  - a field's type and whether it is required;
  - adding a step from a template (a statement, a call to a capability found by name, a model role, a System One question);
  - swapping the model (TypeSafe AI's System One, DeepSeek, Gemini or OpenAI; a model is offered only when the role is asked through the capability that provider answers on);
  - a role's instructions and response schema;
  - adding, classifying or declaring outcomes;
  - deriving the UI/UX contract;
  - removing a part, which first shows what it touches.
- **Findings sit on the parts.** A red badge blocks a run, amber needs work and blue is tidying. Clean up lists them worst first and repairs together the ones that need no choice. The rest open the editor that repairs them.
- **Run it** runs the circuit as a trial with the staged changes. The dot travels the drawing's own wires out through each slot to its provider (and to the model a step dispatches) and back. The camera follows until you move it.
- **One change set** holds every edit across circuits, each with what it was before and a link to the part. Removed parts stay struck through until submit. Submit makes one authoring request.

## The two scenes

| Scene | What it shows | Steps |
|---|---|---|
| **Troubleshoot**: a failed run, repaired from its circuits | Run 321bffd5 ended without a declared outcome. From the estate to step 7 of the report, to the commentary role its model was asked under, which names no response schema. The instructions are repaired. On ask-model's own circuit, opened from its provider box, the seven dispositions its words name are declared as outcomes. The report is cleaned up and run as a trial, which ends GENERATED, then submitted. | 19 |
| **Compose**: a capability composed, changed and cleaned up | `explain-financial-position`, built part by part: two input fields, a statement, a call to `analyze-financial-position`, an OpenAI role with its instructions and schema, a System One grounding question, three outcomes and a derived UI/UX contract. Then the horizon field and the prepare step are removed, each showing what it touches first, and the slot and provider they leave are cleaned up. It is run (EXPLAINED) and submitted. | 22 |

A scene is data (`data/scenes/<id>.json`): chapters of steps, each with what is said and what the person does (click, type, hover, wait). A step acts only through what the screen draws: a click is the clicked part's own command, the one your click sends. So a scene does nothing a person could not, and `scripts/check.mjs` replays every step against the screen the state before it draws. Any state is the scene replayed to that point, so stepping back and forward is exact.

## What is the estate's, and what is the design's

- **The circuits** are the estate's declarations as the capability console captured them on 2026-12-03: 15 capabilities, their fields, steps, slots, providers, outcomes, words and labels. `scripts/seed.mjs` reads them. A circuit holds only what is drawn, named by its definition, version and digest. A binding is cut to its first 420 characters, and the whole stays in the declaration.
- **The run** is run 321bffd5's structure: which capability called which, from which step, and the report's step times.
- **The emblems** are the crafted emblems the infographic layer keeps (PhotoCraft and VectorCraft work from the craft suite), each named by its SHA-256.
- **The model roles** (which steps compose and dispatch them, the selected provider, the format, the schema and the instructions) are drawn by this design in `data/models.json`. The estate keeps them in each capability's model-selection data, and the build reads them there.
- **The failure is staged.** The commentary role names no response schema, and the design's run fails its step on that. Every run here is simulated by the circuits' own rules (`js/model.js` `runOf`): a step fails when a finding blocks it, and a call to a model fails when its role has a blocking finding. The build admits a trial run through the existing admission and reads its evidence. No sfx-api operation is added for it (rule 2).
- **Submit** makes one authoring request: the estate's authoring, or the consumer's deterministic authoring as its backup.

## How it is built

| File | What it is |
|---|---|
| `data/kinds.json` | Every kind of part: label, glyph, tone, where it lives, what it refers to (so a removal shows its impact and takes what it leaves), the lens's actions, the step templates and the input types with their controls |
| `data/checks.json` | The findings: each rule's kind, severity, words, a test in a small grammar (`is`, `empty`, `count`, `unreferenced`, `all`, `not`), what it blocks and its repair |
| `data/models.json` | The four model providers and the circuits' model roles |
| `data/surface.json`, `data/look.json` | Every word, and every size, pace and timing |
| `data/circuits/`, `data/run.json` | What `seed.mjs` reads from the captured declarations and run |
| `data/scenes/`, `data/story.json` | The scenes, and the review page |
| `contracts/*.draft.schema.json` | A draft contract for each, `$id` `https://www.sidefx.io/designs/circuit-maintenance/<name>.draft.json` |
| `js/model.js`, `layout.js`, `draw.js`, `lights.js`, `lens.js`, `estate.js`, `app.js`, `scene.js` | Pure functions, shared by the pages and the checks: the staged estate and its edits, the blueprint's layout and drawing, the run and its lights, the lens and panels, the one `step` every command goes through, and the scene replay |
| `js/prototype.js`, `player.js`, `camera.js`, `review.js` | The browser's part: drawing each state, the camera, popups, the run's dot, the scene player and the review page |

Edits are data (`{verb, cap, kind, key, field, value}`), applied to a staged copy of the estate. Nothing is cloned. A part carries its state (added, changed, removed) until submit.

**Cost.** One page load reads `bundle.json` (about 150 KB: 15 circuits, the scenes and the words) and the icon sprite. A click is one `step` and one redraw. Replaying a whole scene in Node takes about 50 ms, so stepping back recomputes from the start. The estate view is drawn once per change to the estate. Nothing calls the estate.

## Next, once these two are confirmed

The scenes after these are data only, under the same contracts:
- swap a model across the estate;
- retire a provider (every circuit that binds it first);
- rebind a slot;
- rename an event;
- change a UI/UX contract;
- retire a capability.

A narrated voice for each step (FilmCraft's speech, from the steps' own words) is the next use of the craft suite: one scene first, for your say.

sfx-platform builds the screens it takes from this design in its own source. Nothing here reads from or is read by sfx-platform (rule 8).
