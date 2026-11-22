# The scene layer (design)

**2026-11-21 · a design: it never ships.** Start it with `node designs/scene-layer/scripts/serve.mjs` and open the address it prints (http://127.0.0.1:4180/designs/scene-layer/): the review page, and the two scenes, the billboard and the warehouse. Ctrl+C stops it.

**A scene is its data, and nothing else exists for it.** Its page is built when it is asked for, from `data/scenes/<id>.json` and the object types it names where they live, after every check. No page, page data or other file is ever written for a scene. The owner, 2026-11-21, on the page and page-data files written for each scene: “So I'm still confused and very concerned about these bespoke files that the scenes depend on”; “the models can't generate html and js code”. A model writes a scene's JSON, and that is all a scene is.

## Why

The owner, 2026-11-21, comparing how a coding agent builds a new scene with how the consumer's agent loop builds one: “If a coding agent needs to write additional code to build a new scene then we are missing tooling that enables the process to be data-driven. If you have to write new code to build a scene then the consumer agent will have a limitation.” And: “that means we're missing the foundational invariant that the architecture requires for this level of variability.” The rule is in [docs/contract-driven-spatial.md](../../docs/contract-driven-spatial.md#a-scene-is-data-building-one-writes-no-code).

Each kind of scene had its own code until now: a teaching pattern, a capability estate and a living business each have their own composer, assembler and player. The warehouse episode was built by writing player code: following a robot, a part's card, the population's tally and the path a choice takes. A map of both surfaces found 214 places where a scene's variability lives in code or in a contract written for one kind of scene, and the consumer's loop can only recast the three kinds that exist, from a fixed kit.

This design proves the invariant those places are missing: **one scene contract, played by one runtime, so building a scene writes data only.**

## What a scene is

| What | Where | Its contract |
|---|---|---|
| A scene: the object types it uses; the things placed in it (on a holder, turned, sized, named, with what its card says and words printed on its faces); the links between things; the paths things move along; its time and the tracks on it (a move along a path, a go to a point, an action, a flow along links, a line said, a shot) and the opening camera. And the layers a scene may add: chapters, choices that branch its time, series with a readout and the rules they keep, camera views of its own | `data/scenes/<id>.json` | `contracts/scene.draft.schema.json` |
| An object type: its parts, its rig (joints and actions) and the faces a scene can print on | `data/objects/<id>.json`, or a catalog read where it is | `contracts/objects.draft.schema.json` |
| What every scene's page shares: where the catalog is, the controls with their glyphs and which show a pressed state or need a layer, what a pick and an arrival play, how things turn and the camera follows, how the time is stepped and written, how dots shine, how many labels show, the sizes of what sits over the canvas, how faces print, how values are written, every word | `data/layer.json` | `contracts/layer.draft.schema.json` |
| Every selector, class, attribute and custom property the runtime uses | `data/hooks.json` | `contracts/hooks.draft.schema.json` (the app's hooks definitions) |
| How an episode of the business world is carried over: where it is read and every choice of how it is written as a scene | `data/carry/business-world.json` | `contracts/carry.draft.schema.json` |

The runtime (`scripts/scene.js`, on the shared `public/js/spatial-engine.js`) and the time (`scripts/timeline.js`, a pure function of the scene, the clock and the choices made) name no scene. Every reference a scene makes (a thing's type, its holder, a link's ends, a path, an action of a thing's type, a face of its type, a view, a series, a choice's option) is declared in the contract (`x-ids`, `x-ref`, `x-ref-keys`) and resolved by one resolver (`scripts/layer.mjs`). A new member that names something is checked by declaring it, with no code.

The catalog is read by reference: the layer's own types (`data/objects`), the Learning Studio's 60 (`src/content/workbench-learning-objects.json`) and the business world's people and machines, each type held to the layer's type contract where it lives. Nothing is copied.

## Building a scene

1. Write the object types the scene needs that the catalog lacks: one file each in `data/objects/`, parts and rig in the one grammar every Spatial object uses, and `run`, the action a pick and an arrival play.
2. Write the scene: `data/scenes/<id>.json`. That is all: the server shows it on the next request.
3. Check it and look at it:

```
node designs/scene-layer/scripts/check.mjs
node designs/scene-layer/scripts/serve.mjs [--port <port>]
node designs/scene-layer/scripts/look.mjs <scene-id> <out-dir> [seconds ... | --live] [--pick <thing>] [--choose <choice>:<option>,...] [--play <ms>] [--press <control>,... [--every <ms>]] [--width <px>] [--height <px>]
```

`check.mjs` takes seconds. For every scene it holds the contract and says how many references it resolved. It also holds the scene's time (every track, chapter and option span on it, no two spans overlapping), its rules on every path the choices can take, and that every moment of every path is a number. That last check sweeps each track's start and end and a hair either side, where a played clock's sums land. It was added when Next blanked the warehouse: a move to the spot a robot already stood on, evaluated a hair before its start, divided by its length of nothing. Then it holds what sits around the data:
- nothing exists for a scene but its data: the design keeps its contracts, data, tools, runtime and stylesheet, and no page or page data
- the runtime uses exactly the hooks `data/hooks.json` declares, read from its own text the way the app reads its scripts', and every declared selector is found in the pages the layer builds
- every class the stylesheet styles is drawn or toggled, and every class drawn is styled

`serve.mjs` answers on this machine only (127.0.0.1). It builds a scene's page (`scripts/pages.mjs`) only from data that holds every check. The page carries the data its runtime plays, and a scene that breaks a check is answered with what was found, not drawn. It serves the app's public folder and the layer's runtime and stylesheet, and none of the layer's data or tools. `look.mjs` opens pages through a server of its own on a free port, closed when it ends, and writes screenshots to a folder you name (throwaway). It opens at a moment (paused), or as a person does (`--live`), and can press the page's controls in turn by their ids (`--press next,next,...`). Beside each screenshot it reports what the page shows, any label whose place is not a number, and how much the canvas holds (a blank canvas holds almost nothing).

**If a scene needs code, the layer is missing a piece.** Add the piece to the layer for every scene (a contract member and the runtime, once), never for the one scene. **When something escapes the invariant, bring it under as data and checks, and keep everything it does** ([the rule](../../docs/contract-driven-spatial.md#a-scene-is-data-building-one-writes-no-code)).

## The first scene: a billboard by a freeway

The owner's request: “Create a build board with a McDonald's Burger on sale and a freeway with a car driving pass it”. Building it wrote data only: five object types (grass field, freeway, billboard, burger, car) and one scene. The car drives the east lane with its wheels rolling. The billboard's lamps turn to the panel as it approaches, and the burger's top bun hops as it passes. The traffic camera pans and the grass sways. The panel prints the advert from the scene's words. Picking a thing opens its card and plays its action. The checks resolve 26 references.

## The second scene: the warehouse, on the same runtime

The business world's warehouse episode plays here as a scene of the same contract: 47 things, 16 links, 220 tracks, 16 chapters, one choice and 12 series, with 546 references resolved. Its people and machines are the business world's own, and its systems are the Learning Studio's types, all read where they live. The layer gained what a living business needs, each piece once for every scene:
- links with the information flowing along them
- a person or machine going to a point at its speed
- lines as captions
- chapters with Previous and Next
- a choice that stops for the person, whose options take their own spans of the time
- series in a readout, with rules kept on every path
- each thing's facts, links and what it is doing on its card, with Follow
- labels kept to a budget per shot

On the story's own path it plays in 303.5 seconds, as the business world's does.

It is carried over by `scripts/carry-business-world.mjs <episode-id>`. That moves an episode written under the business world's contracts onto this one, reading the business world's resolved page data where it lives, and its output is held to every check a scene is.

Every choice of how the episode is written as a scene lives in its profile (`data/carry/business-world.json`), not in code:
- the objects for the floor, places, signs and pedestals
- how a sign prints
- the words that label cards, links and the readout
- what a whole-floor shot frames
- the rules, the repair and the time

The code only reads the business world's own format: where its plates and terraces stand, where its marks are, when its beats, lines, steps and moves start, and how fast people and machines go. The profile-driven tool writes the warehouse byte for byte as the first version did.

It leaves the lesson's layers (conditions, the story's elements, the record a request is judged by, the debrief cards) and the editions (simulation, training, tabletop, film), each a layer to add the same way.

**What the layer's rules found.** The warehouse's counts fall after the decision, on every path the decision can take. Fulfilled orders, for one, go from 80 to 72 after “Assign another robot”, and packed goes from 92 to 90 whichever option is chosen. The beats after the branch carry tallies lower than every option leaves. The business world's checks and the Scene Builder's plan rules (`src/lib/learning-scene-world-plan.js`, `designs/learning-studio-scene-builder/world.mjs`) test each beat's tally alone. None follows a count along a path, though the composer's prompt says a count never goes down. Here the rule is data (`{"rising": "<series>"}`), checked on every path. The carry tool raises the three counts to the most an option left them, and prints each repair. The episode's own data is still wrong at its source.

## What promotion moves

- **Into the engine** (`public/js/spatial-engine.js`): the camera's hand (gestures) and printing an image on a square. The runtime holds them once for every scene; the business world's stage and the estate's view each hold a copy today.
- **Out of the part grammar:** its 10-world-unit bound on every coordinate and size. That limit was set for objects standing on a diagram's cells; an object of a scene (a 50 m freeway, a 10 m billboard) is another kind and borrows no limit (AGENTS.md rule 13). The objects draft keeps the grammar's members, meanings and rig rules exactly; only its bounds differ.
- **The three runtimes** (the Learning Studio figure, the estate view, the business world's stage) become scenes under this contract, played by this runtime.

## Next

1. **The owner tries both pages.** Nothing more is built until the owner confirms (AGENTS.md rule 7).
2. **The consumer's loop gets the same tools.** Its stations write a scene and any new object types under these contracts, and `problems()` is the harness's check. The live plan for that change is written before it is built ([sdlc.md](../../docs/sdlc.md#who-does-what)).
