# The infographic layer (design)

**2026-11-22 · a design: it never ships.** Start it with `node --watch designs/infographic-layer/scripts/serve.mjs` and open the address it prints (http://127.0.0.1:4181/designs/infographic-layer/): the review page, and four infographics. Ctrl+C stops it. Nothing needs a restart: data, the runtime and the stylesheet are read on every request, and the contracts again when one changes.

**An infographic is its data, and nothing else exists for it.** Its page is built when it is asked for, from `data/infographics/<id>.json` and what it names where that lives, after every check. No page, page data or other file is written for an infographic.

## Why

The owner, 2026-11-22: “we've implemented a powerful data-driven approach to creating entire scenes that can be used to represent our 3D spatial graphics. We need to develop similar foundational invariants for creating 2D infographics … We already have the concept of "Reveal flow" in many of our online learning studio content … However, we need full flexibility to transform the 2D infographics, leveraging photocraft, animation, and other effects.”

Today a Reveal flow is drawn by code. `src/lib/learning-diagram.js` holds the card, the pills, the arrow, the dot and their light as one recipe in code. It is parameterized by the theme's colors, but it cannot take artwork, a new kind of part, another motion or an effect without a code change. The poster in `designs/strategy-policy-contract-governance` is hand-written SVG.

This design proves the invariant those are missing: **one infographic contract, drawn by one 2D renderer and played by the scene layer's own clock, so building an infographic writes data only.**

## What an infographic is

| What | Where | Its contract |
|---|---|---|
| An infographic: its structure (a Learning Studio diagram read where it lives, or its own things and links), its look, its backdrop, its things (each of a 2D type), links, flows (traces), tracks, camera direction, pacing and opening | `data/infographics/<id>.json` | `contracts/infographic.draft.schema.json` |
| A 2D type: its parts in one grammar of 2D shapes (rect, circle, ellipse, line, path, glyph, text, row, image, grid; a link's route and head), its faces and variants, and its rig in the one rig grammar | `data/types/<id>.json` | `contracts/type.draft.schema.json` |
| A look: every color, size, face and paint (gradients and patterns whose stops are its own tokens), layered over another look or a file read where it lives | `data/looks/<id>.json` | `contracts/look.draft.schema.json` |
| Every filter a part can be drawn through, as SVG filter primitives whose numbers and colors are the look's | `data/effects.json` | `contracts/effects.draft.schema.json` |
| How each piece of artwork is made: a PhotoCraft document and the commands run on it | `data/recipes/<id>.json` | `contracts/recipe.draft.schema.json` |
| The artwork made, retained once by digest, with its recipe | `data/artwork.json`, `data/artwork/<sha256>.png` | `contracts/artwork.draft.schema.json` |
| What every page shares: where types, looks and catalogs are read, layers, the types a diagram's parts become, channels, how flows become time and what lights, the house opening, direction and camera, controls, every word, how an infographic stands as a scene | `data/layer.json` | `contracts/layer.draft.schema.json` |
| Every selector, class, attribute and custom property the runtime uses | `data/hooks.json` | `contracts/hooks.draft.schema.json` |

Most of it is read where it lives and copied nowhere:
- **The time** is the scene layer's `scripts/timeline.js`. A trace is an option of a choice. A step is a flow track: one dot per link, in step, so a fork splits the dot and a join brings it back as one, on the same clock (today's SMIL nudges a fork's key times 0.0005 apart). The camera follows through the same direction rules.
- **The references** are resolved by the scene layer's one resolver, `references()`: the scene vocabulary (things, links, tracks, choices, chapters) is used, so its type-relative checks (an action of a thing's type, a face of its type) hold for 2D types unchanged.
- **A Reveal flow** is read from `src/content/workbench-learning-diagrams` and laid out by the app's own `layoutDiagram`.
- **The `studio` look** is the measured theme, `src/policy/learning-diagram-theme.json`.
- **The words** are the Learning Studio's figure words (`src/content/workbench-learning.json` diagram), then the layer's own.
- **Glyphs** are the theme's.
- **The scene layer's artwork catalog** is read beside this layer's.

## Today's Reveal flows draw the same, from data

`spring-module-04.json` and `case-who-depends.json` are each a few lines: a structure (`{"diagram": "…"}`) and the `studio` look. The renderer draws them from the types' data. The app's renderer draws them from its code.

`node designs/infographic-layer/scripts/look.mjs <id> <dir> --parity` draws both at rest onto canvases in Chrome. On 2026-11-22, neither diagram had a pixel that differs by more than 2 of 255 in any channel:

| Diagram | Pixels | Differ by more than 24 of 255 |
|---|---|---|
| spring-module-04 | 2,025,405 | 0 |
| case-who-depends | 1,810,350 | 0 |

The look at the renderer is spent once per change to it (docs/testing.md rule 9). While `scripts/draw.mjs` has sha256 `589386549f3106b9f61d8e7a64dde09a2bad5c02f36ac6133362e7785da675da`, the eight studio types (`canvas`, `title-block`, `frame`, `card`, `note`, `pill`, `arrow`, `dot`) hash to `61e51a8cccfcf0ce1556bca062f4811ca8cdc5a930707d916bd73ed9c1353253`, and the theme and the app's renderer are unchanged, any of the 73 Reveal flows drawn here in the studio look needs no look: its data and the app's own lint hold it.

## Transforming one by data alone

The same two diagram files, transformed, each in one file:

- **`jdbc-distributed-effects.json`** (the `night` look).
  - A PhotoCraft night field lies behind it and moves a little slower than the camera.
  - The structure draws itself in: the frames show, the cards rise, the links draw along their routes and the pills show.
  - Cards rise off their shadow and light as the dot reaches them (`card-lift`).
  - When the one send reaches Host, a PhotoCraft seal presses onto its corner, turned, and stays for the rest of the trace (`card-sealed`, on traces 04.2 and 04.4). The words "one send, no replay" are the source's own edge label.
  - The camera follows each step, and each step is captioned in the studio's own words.
- **`who-depends-on-settlement.json`** (the `ledger` look). The same layout drawn as ink on a PhotoCraft ledger page: paper cards with a warm shadow, ink lines that keep each meaning's dash, and notes on sticky yellow. The three people are PhotoCraft ink portraits that nod as their path reaches them (`card-portrait`), and the camera follows each person's path.

Nothing in either is code. Here is what each piece is:

| Piece | What changes | What it is |
|---|---|---|
| A look | colors, paints, sizes, glow, dot, pulse | over `studio`, a few dozen tokens |
| A type | a part's shape and motion | `card-lift`, `card-sealed`, `card-portrait` |
| The structure's `types` | which type a diagram's parts take | one line |
| A thing in `things` | one part retyped, or its artwork bound | one line each |
| The backdrop, direction, captions | the rest | one member each |

Every mark moves by the one rig grammar. Joints slide, turn, grow or light; actions are keys from at 0 to at 1. The action an arrival, a pick and a light play is declared in data (`data/layer.json` flow), and the rig rules (`layer.mjs` `rigProblems`, the 2D form of `src/lib/spatial-rig.js`'s) hold every type.

## Artwork from PhotoCraft, kept by digest

Each piece is a recipe, data under `contracts/recipe.draft.schema.json`. `scripts/art.mjs` runs it with PhotoCraft's headless CLI: no GPU, no metadata, every noise seeded, and no text, because words are always the renderer's, from data. It retains the PNG under its SHA-256 digest:

```
PHOTOCRAFT_CLI=<photocraft-cli.exe> node designs/infographic-layer/scripts/art.mjs [<id> ...]
PHOTOCRAFT_CLI=<photocraft-cli.exe> node designs/infographic-layer/scripts/art.mjs --check          make each again and compare, writing nothing
PHOTOCRAFT_CLI=<photocraft-cli.exe> node designs/infographic-layer/scripts/art.mjs <id> --preview <dir>
```

The CLI is checked against the release `data/layer.json` names (0.23.1, 45066c482). On this machine it is the portable one at `C:\Users\Sidney Jones\AppData\Local\Temp\sfx-photocraft-0.23.1\photocraft-cli.exe`.

There are five pieces, 820,772 bytes in all, each made again byte for byte by `--check`:

| Piece | Bytes | What PhotoCraft does in it |
|---|---|---|
| `deep-field` | 335,781 | a seeded cloud nebula under soft glows and a vignette |
| `ledger-paper` | 188,220 | cream paper mottled by a seeded cloud, ruled lines, a red margin and warm edges |
| `seal-ring` | 161,964 | rings and seal teeth, their ink diffused and speckled so they look stamped |
| `film-grain` | 92,505 | a seamless tile of fine grain |
| `ink-portrait` | 42,302 | a wash bust with diffused edges and grain |

A page carries the URLs it uses, and the browser loads each digest once.

**Grain is a tile, not a megabyte.** Grain baked into a backdrop made it 1.2 to 1.4 MB, because noise doesn't compress. So the grain is one small tile. A look that wants texture declares it as a pattern paint (`grain`), and the canvas lays it over its backdrop only when the look has one (a part's `when: "@grain"`). `night` and `ledger` have one; `studio` has none, so it still draws exactly as the studio does.

**PhotoCraft sizes its working memory to what is free.** On this machine that swings with other applications. With about 500 MB free it refused every pixel filter; with about 1.2 GB free, every one ran. Its GPU and CPU paths made the same bytes. A refusal says to "wait for other jobs", so `art.mjs` waits and runs the recipe again from the start. How many times and how far apart are data (`data/layer.json` photocraft retries and wait). A recipe refused every time is reported in PhotoCraft's own words.

## Both views, one infographic

One figure holds both views, and the Flat/Spatial switch shows either one in place, as the Learning Studio's does. The two views share one trace and one time:
- **Showing Spatial** shows the scene on the trace picked, at the moment the drawing stood at, playing if it was.
- **Picking a trace** while Spatial shows takes the scene there too. The Trace chips serve both views.
- **Showing Flat** takes the time back from the moment the scene stood at, playing if it was.
- **At its end** the scene plays on as Flat does, from the trace's start when the infographic loops.
- **Captions** is one choice for both views: turned off in either, they are off in the other, and the choice is kept in the browser.

An address opens either view: `?view=spatial`, with `trace=` and `t=` as Flat takes them.

Spatial is the same infographic stood up as a scene of the scene layer (`scripts/spatial.mjs`), held to the scene layer's own checks and played by the scene layer's own runtime, with nothing of it changed. The page tells that runtime what to show through three events on its figure: `sl-show`, `sl-hide` and `sl-end` (the scene layer's README has them). How it stands is data (`data/layer.json` spatial):
- each card is the object its diagram's own scene map names (`src/content/workbench-learning-scenes`, which the studio's Spatial view reads too);
- a frame is a plate on the ground;
- a note is a sign printed with its words;
- a link label becomes the link's words.

It plays the same time: the same traces, steps, dots, captions, lights and camera direction.

**The artwork stands in both views.**
- **The catalogs.** The scene layer reads the artwork catalogs its own `data/layer.json` lists: its own and this layer's, each held to the contract its `$schema` names, each asset's PNG beside its catalog.
- **The backdrop.** The night field and the ledger page stand on a scenery panel far behind the floor, as wide as the profile says, their height from the art's own proportions.
- **The seal.** It stands on a `token`, a scene-layer object added as data only: a square of artwork on a slender post. The token stands in front of the Host and fades in as each flow arrives there, so the seal lands with the send, as in Flat.

Where each stands is data (`data/layer.json` spatial art). Art the scene layer cannot show is left out and named in the Spatial view, so a missing catalog is drawn, never hidden.

## Building an infographic

1. Write any type the infographic needs that `data/types` lacks, and any look it needs that `data/looks` lacks.
2. Write the infographic, `data/infographics/<id>.json`. A Reveal flow is `{"structure": {"diagram": "<id>"}, "look": "studio"}` plus whatever it changes. The server shows it on the next request.
3. Check it and look at it:

```
node designs/infographic-layer/scripts/check.mjs
node --watch designs/infographic-layer/scripts/serve.mjs [--port <port>]
node designs/infographic-layer/scripts/look.mjs <id> <out-dir> [seconds ... | --live <ms>] [--trace <id>] [--press <control>,...] [--spatial <ms>] [--parity]
```

`look.mjs --press` takes controls, traces and views, so `--live 600 --press 04-4,spatial,wait,flat` walks what a person does: pick a trace, switch to Spatial in place, watch, and switch back.

`check.mjs` takes under a second. For every infographic it checks:
- its contract, and every name it uses, through the one resolver;
- every token, paint and effect it draws with in its look, by drawing it once;
- its types' faces and rigs;
- every moment of every trace's path, each a number;
- a diagram's own geometry gates (the app's `lintDiagram`, in its look);
- its Spatial view, against the scene layer's own checks.

Then it checks what sits around the data:
- nothing exists for an infographic but its data;
- every artwork asset is retained by a digest that holds, from a recipe that is there;
- the pages carry no inline style or script;
- the runtime uses exactly the hooks `data/hooks.json` declares, read from its own text, and every declared selector is in a page;
- every class the stylesheet styles is drawn or toggled, and every class drawn is styled.

**If an infographic needs code, the layer is missing a piece.** Add it to the layer for every infographic (a contract member and the renderer or runtime, once), never for the one.

## The page

It has the Learning Studio figure's parts:
- the tag, the title, Animated, and the Flat/Spatial switch, which shows either view in place;
- the Trace chips, which are links, so a trace can be picked without a script;
- the drawing, which stands at rest without a script, its off-trace parts dimmed;
- the stop control and the text version, in the studio's words.

The figure fills the window below the page's header, and the drawing fills the room the rest leaves. So the step, the caption (on a solid backing) and the controls over the drawing are always on screen, on a desktop and on a phone, and Expand gives the drawing the whole window.

Over the drawing, from left to right, are the camera controls (Zoom out, Zoom in, Fit, Expand: the Spatial set less its 3D views), then Previous, Play, Next, Speed, Follow (when the camera follows), Captions and Restart. The keys are Space, [ and ], + and −, and 0. You can drag to pan and wheel or pinch to zoom. Picking a card plays its action. The camera frames in the drawing's own shape and keeps to the canvas. Moving it by hand takes over from the direction, and Follow gives it back.

## What it costs

- **Each infographic:** 556 to 1,293 bytes of JSON. Its page is 129 to 159 KB: the SVG at rest is 39 to 51 KB, the data Flat plays is 11 to 23 KB, the Spatial view's figure is about 14 KB and its scene data 25 to 29 KB, and the rest is the app's icon sprite and chrome.
- **Its art:** `jdbc-distributed-effects` loads 590 KB (night field, grain, seal) and `who-depends-on-settlement` 323 KB (ledger page, grain, portrait), each digest once, cached for good, for both views. The studio look loads none.
- **Building:** one layout of the diagram, under 70 ms to check and under 10 ms to build.
- **The runtimes:** this layer's 26 KB and the scene layer's (its 22 KB clock, its 50 KB runtime, the app's 29 KB spatial engine and a 9 KB stylesheet), each cached once for every page. The Spatial view is built when the page loads and stands paused out of sight until it is shown.
- **The estate:** no reads and no runs, for any view.

## Next

1. **The owner tries the four pages and their Spatial views.** Nothing more is built until the owner confirms (AGENTS.md rule 7). Once confirmed, every other Reveal flow is a few lines of data under these contracts.
2. **The consumer's agent loop gets the same tools:** `problems()` is already the check a model's infographic would be held to. Its loop is built after the owner confirms the pages, with its live verification plan first (docs/sdlc.md).
3. **Promotion:**
   - the studio's renderer becomes this one, its drawing code replaced by the types;
   - the Learning Studio's Reveal flow pages draw infographics;
   - `play.js` and `draw.mjs` move to the app, under its hooks contract.
