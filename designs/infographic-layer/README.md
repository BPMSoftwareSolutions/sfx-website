# The infographic layer (design)

**2026-11-22 · a design: it never ships.** Start it with `node --watch designs/infographic-layer/scripts/serve.mjs` and open the address it prints (http://127.0.0.1:4181/designs/infographic-layer/): the review page, and six infographics. Ctrl+C stops it. Nothing needs a restart: data, the runtime and the stylesheet are read on every request, and the contracts again when one changes.

**An infographic is its data, and nothing else exists for it.** Its page is built when it is asked for, from `data/infographics/<id>.json` and what it names where that lives, after every check. No page, page data or other file is written for an infographic.

## Why

The owner, 2026-11-22: “we've implemented a powerful data-driven approach to creating entire scenes that can be used to represent our 3D spatial graphics. We need to develop similar foundational invariants for creating 2D infographics … We already have the concept of "Reveal flow" in many of our online learning studio content … However, we need full flexibility to transform the 2D infographics, leveraging photocraft, animation, and other effects.”

Today a Reveal flow is drawn by code. `src/lib/learning-diagram.js` holds the card, the pills, the arrow, the dot and their light as one recipe in code. It is parameterized by the theme's colors, but it cannot take artwork, a new kind of part, another motion or an effect without a code change. The poster in `designs/strategy-policy-contract-governance` is hand-written SVG.

This design proves the invariant those are missing: **one infographic contract, drawn by one 2D renderer and played by the scene layer's own clock, so building an infographic writes data only.**

## What an infographic is

| What | Where | Its contract |
|---|---|---|
| An infographic: its structure (a Learning Studio diagram read where it lives, or its own things and links), the infographics it places by reference, its look, its backdrop, its things (each of a 2D type), links, flows (traces), tracks, camera direction, pacing and opening | `data/infographics/<id>.json` | `contracts/infographic.draft.schema.json` |
| A sheet: several infographics' traces at once, by reference, each in its own panel, its columns, its frame (each trace's window, or the whole diagram with the rest dimmed), its words and look | `data/sheets/<id>.json` | `contracts/sheet.draft.schema.json` |
| A 2D type: its parts in one grammar of 2D shapes (rect, circle, ellipse, line, path, glyph, text, row, image, grid; a link's route and head), its faces and variants, and its rig in the one rig grammar | `data/types/<id>.json` | `contracts/type.draft.schema.json` |
| A look: every color, size, face and paint (gradients and patterns whose stops are its own tokens), layered over another look or a file read where it lives, and the ground it is drawn for (dark or light) | `data/looks/<id>.json` | `contracts/look.draft.schema.json` |
| Every filter a part can be drawn through, as SVG filter primitives whose numbers and colors are the look's | `data/effects.json` | `contracts/effects.draft.schema.json` |
| A face a look names (its file in `fonts/`, with its license) and its advance widths, recorded from Chrome by `scripts/metrics.mjs` | `data/metrics/<id>.json` | `contracts/metrics.draft.schema.json` |
| How each piece of artwork is made: a PhotoCraft document and the commands run on it | `data/recipes/<id>.json` | `contracts/recipe.draft.schema.json` |
| The artwork made, retained once by digest, with its recipe | `data/artwork.json`, `data/artwork/<sha256>.png` | `contracts/artwork.draft.schema.json` |
| What every page shares: where types, looks and catalogs are read, layers, the types a diagram's parts become, channels, how flows become time and what lights, the house opening, direction and camera, controls, every word, how an infographic stands as a scene, the themes, and how a sheet stands its panels | `data/layer.json` | `contracts/layer.draft.schema.json` |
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

## Provider emblems: one for every provider in the estate

The owner, 2026-11-22: “Look up all the providers in the estate to understand their context, and then use photocraft to generate a tailored image for each provider.”

Open `/designs/infographic-layer/emblems`: 199 emblems, one for each provider the estate keeps (`model.provider`), grouped by kind, in both themes.

**Each emblem is a recipe that names its provider and composes motifs by reference.** A recipe (`data/emblems/<id>.json`, the recipe contract) has a `subject`: the provider's identity and the digest of the definition it was drawn from, never a copy of the definition. Its ops are motifs (`data/motifs/<id>.json`, `contracts/motif.draft.schema.json`): PhotoCraft commands whose values may be parameters (`"@rim"`), written once and used by any number of recipes. `layer.mjs recipeOps` puts each motif in place and holds what results to the recipe contract. An emblem reads in five parts:

| Part | Says | Motifs |
|---|---|---|
| Frame | what kind of provider it is | `frame-chip` (a declared dependency), `frame-cell` (a kernel platform adapter), `frame-medallion` (a capability provider), `frame-portal` (a service over the network), `frame-standin` (a fixture or simulation), `frame-shield` (an authoring or design altitude) |
| Rim | its effect | teal observation, amber effect, violet pure, slate none declared |
| Glyph | what it does, in its family's colors | 71 glyphs; a kernel adapter's glyph takes its runtime's colors |
| Mark | its operation | 37 marks (read, write, seal, run, digest...); `at-top` moves one up to qualify another (a vault-held credential beside a plan) |
| Tab | its runtime | C#, Node.js, Python, Java, Go, C++, or all three admitted |

The authoring altitudes climb: the marker on altitude 01 is at the foot of the peaks, on 11 at the top.

**Read from the estate, kept nowhere.** `node designs/infographic-layer/scripts/providers.mjs [--context]` runs one read-only SELECT (`data/layer.json` photocraft providers) as your Azure CLI sign-in. It says for each provider whether an emblem names it at its current definition (drawn, stale or none) and, with `--context`, what the provider is: name, effect, role, the dependency and operation it binds, its runtime, the capabilities it implements. On 2026-11-22: 199 providers, 199 drawn from their current definition. The estate's own media store (`media.v_requirement`) holds 106 current `CARD` requirements for providers, none fulfilled; the emblems are not written there.

**Made and checked like all the layer's artwork.** `data/layer.json` photocraft `sets` keeps two sets: the layer's artwork (`data/recipes`, `data/artwork.json`) and the emblems (`data/emblems`, `data/emblems.json`), their PNGs together in `data/artwork`. `art.mjs` makes either set. It also previews a recipe not in a set yet (`art.mjs <draft.json> --preview <dir> --sheet <columns>`), laid out on one contact sheet by PhotoCraft's own `file.automate.contactSheetII`. `check.mjs` holds every recipe's motifs, every motif used, each provider drawn once, and no two emblems alike. Re-making all 199 gives the same digests.

**Transparent.** The owner, 2026-11-22: “those emblems need to be transparent.” A frame is its rim and nothing inside it, so whatever an emblem stands on shows through: a card, a light page, a dark one.

**What it costs.** A recipe is 0.6 to 0.9 KB and a motif 0.4 to 4.6 KB. An emblem is a 256 px PNG, 30 KB on average, 6.0 MB for all 199. Making all 199 takes about 35 seconds. The gallery loads each emblem lazily, as it scrolls into view. The estate costs one read per `providers.mjs`, about 0.7 MB. `scripts/infographic/promote.mjs` copies only `data/artwork.json`, so no emblem reaches the app until an infographic there binds one. A change to a motif makes every emblem that uses it again.

## Ecosystem marks: every product's own logo, as a tile

Open `/designs/infographic-layer/ecosystem`: 75 tiles, one for each mark in *The Modern AI Ecosystem - Tech Stack* (the example at the design's root). They cover all 89 of its product tiles, since some marks stand for several (LangChain's for LangChain and LangChain Agents, PostgreSQL's for four). The owner, 2026-11-23: “Let's use photocraft to create individual high-fidelity images of each of these icons within the ecosystem.” The example is 547 by 685 pixels, so its icons are about 20 pixels across. The owner chose to rebuild them from official vectors.

- **The data:** `data/marks/modern-ai-ecosystem.json` (`contracts/marks.draft.schema.json`). It gives each mark the tiles it stands for and where its vector comes from, pinned to a release or a commit, with the terms it is published under. Sources:
  - [Simple Icons](https://simpleicons.org) 16.37.0 (CC0) and [LobeHub Icons](https://github.com/lobehub/lobe-icons) 1.102.0 (MIT), where they have the mark in its full colors.
  - Otherwise the project's own repository, site or brand kit, including Microsoft's Power Platform icon download.
  - A single-color mark is drawn in its brand color (`fill`).
  - A lockup is cut to its symbol (`viewBox`: Redis's cube without the wordmark).
  - A mark published only as a PNG (Agno, CAMEL, Semantic Kernel) is held in a vector document at its own size.
- **The four with no official file** (Microsoft Agent Framework, GraphRAG, Embedchain, Protect AI) are cropped from the example. Each crop is measured to its icon pixel by pixel and cut to the icon's own shape, so they stand at the same size, soft.
- **The tool:** `scripts/marks.mjs <id>` fetches each vector and sizes it so its longer side is 400 px. It keeps the vector in `data/originals` by its digest and writes its recipe as `mark-<id>` into the `ecosystem` set. `scripts/art.mjs` then places each on a transparent 512 px tile with `file.placeEmbedded`, sharp at any size. `scripts/marks.mjs <id> --export <dir>` copies the tiles out named for their marks.
- **What it costs:** a vector is 0.3 to 30 KB, and a tile 5 to 60 KB, 1.9 MB for all 75. Making all 75 takes about 30 seconds.

Each mark is its owner's trademark, shown to name the product. Five marks follow the owner's current brand rather than the example:
- LangChain's 2025 mark replaces the parrot.
- Zapier's app icon is the orange tile with its name.
- Azure AI Foundry's icon stands for both Azure AI tiles.
- Haystack, Mem0, Pipedream, AutoGen and FastMCP keep the rounded tiles their owners publish.

## A landscape's logos, by reference: the CNCF landscape

The owner, 2026-11-23, after the ecosystem marks: “Now, let's do the same for all these icons: https://landscape.cncf.io/”. That landscape has 2,449 items and 1,991 distinct logos, and its own repository (`cncf/landscape`) keeps every one of them as an SVG.

Made the way the ecosystem marks are, the repository would keep about 2,000 vectors, recipes and tiles: tens of megabytes that grow with the landscape. That is the cost the cheap rule forbids. So a landscape is held by reference.

- **The data:** `data/landscapes/cncf.json` (`contracts/landscape.draft.schema.json`) names the repository, the commit it is read at, its list (`landscape.yml`), its logo folder, and the terms. This file is all the repository keeps of it.
- **The tool:** `scripts/landscape.mjs <id> <out-dir>` reads the list and each logo where they live, at that commit. It sizes each logo so its longer side is 400 px (`scripts/vectors.mjs`, the same preparation the marks use) and has PhotoCraft place it on a transparent 512 px tile, four at a time. It writes to a folder outside the repository:
  - `logos/<logo>.png`, one tile per logo;
  - `index.json`, every item with its category, subcategory, logo and tile, each tile's digest, and any logo that could not be made, with why;
  - `sheets/<category>-<n>.png`, review sheets, 120 tiles to a sheet.

  A run again keeps every tile whose logo is unchanged, so an interrupted run goes on where it stopped; `--limit <n>` makes a trial of the first n.
- **The logos as published:** CNCF asks every logo to carry its name, so most are wordmarks, and each keeps the whitespace its own file draws around it. The list is Apache-2.0 or CC-BY-4.0; each logo is generally its company's copyright, cached by the landscape, and its owner's trademark.

## A capability, as an infographic: data only

The owner, 2026-11-22: “Let's generate an infographic for this capability: generate-executive-financial-report.” And: “We've already built the infrastructure for infographics to be generated via data only. If you find something missing that prevents the variability then that's different. The foundational invariants must remain generic.”

And, on whether anything in it runs at once: “Generate how the orchestration "should" be so that we can have an idea of how to change it.” And: “We need to design this to be as efficient as possible. Then we will update the estate accordingly.” The owner then drew the design: the ticker fed to Analyze financial position and Get company information at once, both into Produce commentary, then Finalize report, Retain and deliver report, and the report with its delivery receipt. And: “We're not here to assess limitations of the compiler. We're in design mode with no limitations in our imagination.”

Three files, data only, each an infographic or sheet with its own things, links and flows, as a model would write them:
- **`data/infographics/generate-executive-financial-report.json`, as it runs today.** Run 321bffd5 as the estate kept its events: six groups named and captioned in the capability's own words, the seven sources analyze fetches drawn inside it, every card rising with its provider's emblem (`card-emblem`) and its measured time, the report sealed when it is retained. One trace, 26 steps, one operation after another. The model cards carry `ask-model`: the run's two model calls went through ask-model to deepseek-flash.
- **`data/infographics/generate-executive-financial-report-at-once.json`, as designed.** The owner's stages are its groups. From the ticker, Analyze financial position and Get company information run at once, and inside the analysis its seven sources run at once; the two join at compose, and Produce commentary, Finalize report and Retain and deliver report follow in order. One trace, 18 steps: the dot splits at the ticker, splits seven ways inside analyze, and rejoins at compose. About 31 s instead of 48.3 s.
- **`data/sheets/financial-report-today-and-at-once.json`**: both at once, side by side. A dot moves along its path, not by a step's measured time; the cards and titles carry the times.

**Today, by stage** (run 321bffd5; nothing ran at once, 655 steps one at a time):

| Stage | Operations | Today | As designed |
|---|---|---|---|
| Analyze financial position | prepare, analyze (its seven sources 18.9 s, one after another) | 21.2 s | ≈ 6.7 s: the slowest source, balance-sheet, 4.4 s |
| Get company information | identify, scrape | 2.7 s | beside the analysis |
| Produce commentary | compose to review-model, the two model calls | 22.1 s | 22.1 s |
| Finalize report | render, validate, validate-rules, finish | 0.2 s | 0.2 s |
| Retain and deliver report | retain, deliver-prepare, deliver, return | 1.5 s | 1.5 s |

A time marked ≈ is estimated from the run's measured steps; the others are measured. Produce commentary is then most of what is left: its review reads the commentary, so the two model calls stay in order.

**Also seen in the run**, for later designs: the three Yahoo statement pages parse to no rows on every report since 2026-11-16, so 80 of the report's inputs read n/a; normalize-financial-position fetches the Yahoo pages on every report though it declares them the fallback for RapidAPI; the Yahoo chart is fetched twice, for the price and for the company; the reviewer writes all eight commentary fields again to correct some of them; and deliver passes through download-artifact on its way to deliver-estate-artifact.

**The pieces added, for every infographic:** a thing may say its `role` (header, group, node, note, label), so the opening and Spatial treat a hand-laid lane as a group; and the type `card-emblem`, a rising card that carries an emblem at its left. A wide fork's links carry no meaning, so the step's words stay within the Spatial view's 200 characters. In Spatial the groups stand as plates, and a card that wears a provider's emblem stands as that provider's figure (`data/layer.json` spatial `figure`; the figures are the scene layer's, one stood up from each emblem's recipe: [the scene layer](../scene-layer/README.md#provider-figures-one-for-every-provider-no-two-alike)); any other card stands as the scene layer's default object.

## Both views, one infographic

One figure holds both views, and the Flat/Spatial switch shows either one in place, as the Learning Studio's does. The two views share one trace and one time:
- **Showing Spatial** shows the scene on the trace picked, at the moment the drawing stood at, playing if it was.
- **Picking a trace** while Spatial shows takes the scene there too. The Trace chips serve both views.
- **Showing Flat** takes the time back from the moment the scene stood at, playing if it was.
- **At its end** the scene plays on as Flat does, from the trace's start when the infographic loops.
- **Captions** is one choice for both views: turned off in either, they are off in the other, and the choice is kept in the browser.

An address opens either view: `?view=spatial`, with `trace=` and `t=` as Flat takes them.

**Autoplay traces.** An infographic with more than one trace plays them in turn, in either view: when one has played, the next plays from its start, and after the last the first again. So nobody has to pick them. A trace chip still plays its trace at once, and the turn goes on from it. The Autoplay traces toggle sits at the end of the chips, in sight in both views. Turned off, a trace plays again on its own. The layer's `time.tour` starts it on, an infographic's own `time.tour` may say otherwise, and the theme switch carries a viewer's off. The owner, 2026-11-22: “the single sheet infographics with multiple scenarios need to auto-transition through the scenarios so that the user doesn't have click each scenario (but still can on demand).”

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

## Sheets: every trace at once

A sheet puts several traces side by side, each in its own panel, all playing together on one clock, so nobody has to pick them one at a time. The owner, 2026-11-22: “let's see how we can combine multiple infographics onto one page like this in an animated fashion. In our 2D scenarios, instead of the user having to click each, we can have each scenario in its own quandrant.” And: “I also want to see a version of the combined sheet with each quandrant containing the entire diagram but with the inactive components darkened or greyed out like the original so I can compare.”

A sheet is a few lines of data (`data/sheets/<id>.json`): a title, its look, its columns, and its panels. Each panel names an infographic and one of its traces by reference, and nothing of either is copied. Its `frame` says how much of the diagram each panel draws:
- **`trace`** (the default): the window of the diagram its trace reaches, only what the trace touches.
- **`whole`**: the entire diagram, with what its trace does not reach dimmed to the look's dim, as the infographic's own figure dims what is off the picked trace.

Either way a panel is a named path of the one orchestrated diagram, never a diagram of its own (DIAGRAMS.md §2), and every card stands where the diagram has it, at one scale for the whole sheet. Its tab says the trace's own unit and name, in its tone. Its foot says each step as the trace plays it. Those are captions, so Captions puts them away.

The sheet is laid out as one infographic (`scripts/sheet.mjs`). Each panel's parts are moved into place on one canvas, their ids prefixed by panel. The panels' frames, tabs and captions are things of the layer's types (`sheet-panel`, `sheet-caption`). The time plays every trace at once from the end of the opening (`timeOf`, together), with no chapters to step between, and loops once the longest trace has played. So the one renderer, runtime and Spatial projection take it as they take an infographic:
- **In Spatial** each panel is a plate with its trace's name, its caption a sign printed with each step, a dimmed part darkened, and the camera holds the whole sheet.
- **The grid** is the sheet's columns, each as wide as its widest panel (its window, its tab, or its longest step's words), each row as tall as its tallest. A last row with fewer panels stands centred. The page scrolls in the sheet's own shape.

Three sheets prove it:
- `module-04-scenarios`: module 04's five traces from one infographic.
- `two-flows-quadrant`: a quadrant of four traces from two infographics.
- `two-flows-quadrant-whole`: the same quadrant with whole diagrams, to compare.

`sheetProblems` holds a sheet to its contract, every name it uses, each panel's infographic's own checks, the trace it names (no trace twice), and, laid out, every check an infographic is held to. A look that cannot draw a panel's types is refused with the token it lacks: module 04's cards (`card-lift`) need the `night` look's `haze` tokens, so the quadrants that hold one are drawn in `night`.

## Dark and Light

Every figure has a Dark | Light switch in its own bar, right after Flat | Spatial, so it stays in sight when the figure is expanded. The review page, which has no figure, has it at the top of its header. The owner, 2026-11-22: “I want to be able to control the theme (dark mode vs light mode).” And, on a first version that put it in the page's header, out of sight once expanded: “Where's the theme toggle buried??”

- **The switch is two links** (`?theme=light`), so it works with no script. The server draws the page in that theme and remembers the pick in a cookie for every page after. Until the viewer picks, a page opens in the theme its own look is drawn for (the ledger infographic on its paper, a night one dark). With a script, the runtime carries the trace, the view (Flat or Spatial), the moment, Expand and Autoplay across, playing if it was, so the page comes back where it stood.
- **Each look says the ground it is drawn for** (`theme`: `studio` and `night` dark, `ledger` and the new `daylight` light). On a page in the other theme, that theme's look's own tokens (`data/layer.json` themes `lay`: `daylight` for Light, `studio` for Dark), then the theme's own few (`tokens`), are laid over the look's: its colors over the look's own measures, motion and effects. So a night look draws white cards with ink lines on a light ground, and the ledger draws dark, its paper muted as Light mutes the night sky.
- **`daylight`** is a look like any other: the studio's parts on a cool light ground, the sheets' panels and tabs light, its night photograph muted (`canvas.backdropShare`, a share of the backdrop every look sets). It also holds the light colors of the editorial posters' inks and panels (`print.ink`, `edition`), so the support-classification poster (`nlp-text-classification`, drawn dark in `midnight-poster`) draws on white in Light: its words in navy, its panels pale over the photograph, and its ribbons saturated. Words set on a ribbon or a dark badge read `print.ink.knockout`, which stays white in both themes, while `print.ink.white` is the words' ink on the ground and turns navy in Light. The owner, 2026-11-23: “A light mode would be a white background instead of the dark blue.”
- **The page's own colors** are the app's (`site.css`, dark only); `styles/infographic.css` sets them for `[data-theme="light"]`. The Spatial view's overlays use the same variables, so they follow.
- **Every control obeys the theme it stands in, the browser's own included.** The Layout drop-down's list is drawn by the browser on the options' own ground. So each option takes the theme's ground and words (`--bg-2`, `--text`), as the site's form selects do: dark in Dark, light in Light. A translucent panel color would be drawn over the browser's white, with the dark theme's light words on it. The walk holds every option to the theme's own tokens, opaque and readable. The owner, 2026-11-22: “it has to obey the theme mode it's in”.
- **The Spatial view** stands in the theme's palette (`data/layer.json` themes `spatial`: the scene layer's ground, floor, grid, rim and plates by name, laid over its palette as the figure is built) with its signs printed in the theme's ground and ink, and its backdrop muted as on the Flat canvas.

`check.mjs` draws every infographic and sheet in the theme its look is not drawn for, both views, and holds it to every check (every token resolves, every number drawn is one), and builds every page in both themes. The studio's renderer draws dark only, so the review's parity pairs stay dark.

## Layouts: one Reveal flow, any way to see it

The owner, 2026-11-22: “We need the user to have the ability to select any of these seven infographic layouts in the learning studio ("Reveal code") via a drop-down. This will change the game because the user will have maximum flexibility on how to perceive the scenarios.”

The seven pages above are five layouts of two diagrams. Each layout is data (`data/layer.json` layouts), a way to show any diagram's scenarios:
- **Studio**: as the studio draws it today, one trace at a time.
- **Night**: one trace at a time under a PhotoCraft sky, its cards lifting, the camera following each step, captioned.
- **Ledger**: one trace at a time in ink on a ledger page, captioned.
- **Every trace**: every trace at once, each in the window of the diagram it reaches.
- **Every trace, whole diagrams**: every trace at once, each panel its whole diagram with the rest dimmed.

`layouts.flows` lists the Reveal flows offered every layout: module 04 and the settlement case first, by the two-pages rule. For a Reveal flow and a layout, `scripts/layouts.mjs` gives the page. If the data names an infographic or sheet as that layout of that diagram, that is the page: module 04 at night is the seal page, the case on a ledger is the portrait page, and module 04's every trace is the five-panel sheet. Otherwise the page is made from the layout's members and the diagram by reference when asked for, and never written. Every layout is held to every check, in both themes and both views.

**The Layout drop-down** stands in the figure's bar before Flat | Spatial and Dark | Light (`flows/<diagram>?layout=`). It is a form, so it works with no script. With the runtime, a pick opens the Reveal flow in that layout and keeps:
- the same trace and step (two layouts' times differ, but a trace's steps do not);
- the same view, theme, Expand and Autoplay.

**The Learning Studio** (`/designs/infographic-layer/studio`) shows both Reveal flows as a learner meets them. Each figure is embedded (`?embed`) in its Reveal flow disclosure, so a layout changes in place and the page around it stays.

**Drafted for the Learning Studio's build** (docs/testing.md rule 8):
- `contracts/flow-layouts.draft.schema.json`: the view data a Reveal flow's figure carries for its drop-down.
- `contracts/flow-layouts-observed.draft.schema.json`: what a crawl measures on its page. That is a select in a form, its options the layouts in order, the one shown selected, before Flat | Spatial and Dark | Light.

`check.mjs` holds this design's own pages to both.

## Building an infographic

1. Write any type the infographic needs that `data/types` lacks, and any look it needs that `data/looks` lacks.
2. Write the infographic, `data/infographics/<id>.json`. A Reveal flow is `{"structure": {"diagram": "<id>"}, "look": "studio"}` plus whatever it changes. The server shows it on the next request.
3. Check it and look at it:

```
node designs/infographic-layer/scripts/check.mjs
node --watch designs/infographic-layer/scripts/serve.mjs [--port <port>]
node designs/infographic-layer/scripts/look.mjs <id> <out-dir> [seconds ... | --live <ms>] [--trace <id>] [--press <control>,...] [--spatial <ms>] [--parity]
node designs/infographic-layer/scripts/times.mjs <id> [<trace>]
```

`times.mjs` prints when each step of each trace starts, counted from its trace's start as a track's `start` is, so tracks (a checklist that pops once a flow is done, a shot held for a trace) are timed from the clock itself. `look.mjs --press` takes controls, traces and views, so `--live 600 --press 04-4,spatial,wait,flat` walks what a person does: pick a trace, switch to Spatial in place, watch, and switch back.

`check.mjs` takes under a second. For every infographic it checks:
- its contract, and every name it uses, through the one resolver;
- every token, paint and effect it draws with in its look, by drawing it once;
- its types' faces and rigs, and every face a type requires given;
- every moment of every trace's path, each a number;
- a diagram's own geometry gates (the app's `lintDiagram`, in its look);
- every line of words inside its box, the panels that hold it and the canvas;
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
- with more than one flow, the **One at a time | All at once** switch, between Flat | Spatial and Dark | Light;
- the Trace chips, which are links, so a trace can be picked without a script, and Autoplay traces at their end (one at a time only);
- the drawing, which stands at rest without a script, its off-trace parts dimmed;
- the stop control and the text version, in the studio's words.

**One at a time | All at once is a standard option of every figure with more than one flow.** The owner, 2026-11-23, on the at-once poster: “All diagrams need to flow currently. In fact, that can be standard option in the presentation surface.”
- **One at a time** plays one trace, picked by its chip or by Autoplay traces. **All at once** plays every flow together from the end of the opening, as a sheet plays its panels. There is no trace to pick and no chapter to step, so the chips and Previous and Next give way, every part on any flow stands lit (as Spatial already stood it), and the time lasts as long as the longest flow.
- An infographic's `time.together` says only how it opens. The switch is two links, like the theme's, so it works with no script: `?flows=all` or `?flows=one` where that is not how it opens. The server builds the page that way (`scripts/layer.mjs` `expand`, `together`). With the runtime, a pick keeps the view, Expand and theme, playing if it was, from the start of the new time. The theme switch keeps the pick.
- `video.mjs --flows all` films any infographic that way, so an at-once GIF needs no file of its own.
- `check.mjs` holds every infographic with more than one flow the other way too, in both views, and builds that page.
- Before this, a together page still handed the runtime a picked trace (the first, or `?trace=`), so it played and looped only that trace's window. The at-once poster stopped every flow at its LLM card's 5.55 seconds, and the GIF made from it looped those seconds.
- The Learning Studio's Reveal flows keep their Layout drop-down, whose Every trace layouts are their all-at-once; the app's figure takes the switch when this design is built.

The figure fills the window below the page's header, and the drawing fills the room the rest leaves. So the step, the caption (on a solid backing) and the controls over the drawing are always on screen, on a desktop and on a phone. Expand gives the figure the whole page: in the app, the workbench's view beside its rail and sidebar, to the pixel ([contract-driven-spatial.md](../../docs/contract-driven-spatial.md)).

Over the drawing, from left to right, are the camera controls (Zoom out, Zoom in, Fit, Expand: the Spatial set less its 3D views), then Previous, Play, Next, Speed, Follow (when the camera follows), Captions and Restart. The keys are Space, [ and ], + and −, and 0. You can drag to pan and wheel or pinch to zoom. Picking a card plays its action. The camera frames in the drawing's own shape and keeps to the canvas. Moving it by hand takes over from the direction, and Follow gives it back. Following a trace, it glides from one step straight to the next. A shot holds until the next of its rule takes over whenever that comes sooner than a glide home would take (the scene layer's `scripts/timeline.js`), so the camera never zooms out and back in between steps. It returns to the whole only after a real pause, or at the trace's end. The owner, 2026-11-23, on the poster's camera zooming out and in at each icon: “Please fix the unnecessary jitters.” The app's copy of the clock, `public/js/scene-timeline.js`, takes the same change when this is built; the app's Reveal flows hold long enough to cover their steps' pauses, so they do not hop today.

## What it costs

- **Each infographic:** 556 to 1,293 bytes of JSON. Its page is 129 to 159 KB: the SVG at rest is 39 to 51 KB, the data Flat plays is 11 to 23 KB, the Spatial view's figure is about 14 KB and its scene data 25 to 29 KB, and the rest is the app's icon sprite and chrome.
- **Its art:** `jdbc-distributed-effects` loads 590 KB (night field, grain, seal) and `who-depends-on-settlement` 323 KB (ledger page, grain, portrait), each digest once, cached for good, for both views. The studio look loads none.
- **Building:** one layout of the diagram, under 70 ms to check and under 10 ms to build.
- **The runtimes:** this layer's 26 KB and the scene layer's (its 22 KB clock, its 50 KB runtime, the app's 29 KB spatial engine and a 9 KB stylesheet), each cached once for every page. The Spatial view is built when the page loads and stands paused out of sight until it is shown.
- **Each sheet:** 721 to 868 bytes of JSON, naming its panels by reference. Its page is 197 to 334 KB in either theme: one SVG of every panel, the data the runtime plays, and its Spatial figure.
- **A theme:** no bytes on the wire; the page is drawn in it on request, and the pick is one cookie.
- **A layout:** none written. A layout's members are a few lines of `data/layer.json`, and a Reveal flow in a layout is made on request from them and the diagram, or is a page the data already names. A Reveal flow is offered every layout by one line (its diagram in `layouts.flows`).
- **The estate:** no reads and no runs, for any view.

## Next

1. **The owner tried the two Reveal flows with their Layout drop-downs and approved them** (2026-11-22: “approved. Let's not slow down. Let's go!”).
2. **Built, on these two Reveal flows in the Learning Studio** (the owner proves it with `node scripts/proof/local.mjs`, then one push on the owner's word):
   - **One engine.** The renderer, the layout and time engine, sheets, layouts and the Spatial projection live in the app (`src/lib/infographic/`). This design's scripts read them from there (`draw.mjs`, `layouts.mjs`, `sheet.mjs` sheetOf, `spatial.mjs` sceneOf, `layer.mjs` lookOf, expand and timeOf), so the design and the app draw with the same code. The design keeps its loader, its drafts and its checks.
   - **The data.** `node scripts/infographic/promote.mjs` copies this design's data into the app under its registered contracts: `src/policy/infographic.json`, `src/content/infographic/`, the artwork by digest in `public/img/infographic/`, and the scene layer's settings and the objects a projected scene stands on (`src/policy/scene-figure.json`, `src/content/scene-objects.json`). Run it again after this data changes. `src/policy/infographic.js` loads it at startup and lays out every layout of every Reveal flow; one that cannot be laid out stops the server.
   - **The page and the swap.** `/p/{id}/learning/flows/{diagram}?layout=` is a Reveal flow's diagram in a layout (`src/views/workbench/infographic-figure.js`, its Spatial view `scene-figure.js`). The studio's own figure carries the Layout drop-down and Dark | Light; `public/js/infographic.js` fetches the layout's figure and puts it in the Reveal flow's place, on the same trace and view, and puts the studio's figure back when its own layout is picked in the dark theme. The browser runtimes play any number of figures on a page (`public/js/infographic.js`, `public/js/scene.js`, `public/js/scene-timeline.js`).
   - **Held to the drafted contracts**, now the app's (`workbench/learning-flow-layouts`, `observed/learning-flow-layouts`): `test/contracts/learning-infographics.test.js` draws every layout of both Reveal flows in both themes and measures each Layout drop-down with the crawl's own helper. `scripts/learning/walk-reveal-layouts.mjs` walks it in Chrome on fixture data.
3. **Then every other Reveal flow is one line**: its diagram in `layouts.flows`, with data only where a layout binds artwork to its own things.
4. **The consumer's agent loop gets the same tools:** `problems()` is already the check a model's infographic would be held to. Its loop is built after the owner confirms the pages, with its live verification plan first (docs/sdlc.md).

## Hardware field guide

[Six processors behind modern AI](http://127.0.0.1:4181/designs/infographic-layer/infographics/ai-processor-field-guide) compares the work and typical execution pattern of a CPU, GPU, TPU, NPU, LPU and DPU. [How a server classifies an image](http://127.0.0.1:4181/designs/infographic-layer/infographics/server-image-inference) follows one example request from a network adapter to the host and its accelerator. Both read the same artwork by identity. The text, color bands, step labels and links are editable infographic data.

Each `hardware-*` recipe starts with a digest-pinned JPEG in `data/originals`. PhotoCraft places it in a new document, applies the `photographic-finish` motif and exports a text-free 1536 × 1024 PNG. Each source plate was generated with the built-in image generator using the shared prompt and its subject prompt below.

> A photorealistic conceptual hardware photograph for the SideFX Learning Studio engineering field guide. Landscape 3:2 composition. Single photograph only. Professional industrial studio macro photography, tactile and credible surface details, broad soft key light from upper left and fine rim glints, neutral graphite shadows, natural copper/gold contacts and quiet charcoal laboratory context. Focus-stacked across main subject with modest falloff in background. The object fills about 80 percent of the frame with comfortable breathing space on all sides. No lettering, overlay, graphics, icons, logos, branding, words, diagrams, watermark, cartoon outlines, sci-fi glow or neon effects.

| Recipe | Subject brief |
|---|---|
| `hardware-cpu` | A square desktop CPU installed in a motherboard LGA socket with its realistic closed metal loading frame and lever. Brushed nickel heat spreader dominates foreground, thin green package visible around it; indigo-black PCB, several decoupling capacitors and a softly blurred DIMM socket. Subtle sapphire blue reflection. The chip lid must be clean satin metal without any inscriptions. |
| `hardware-gpu` | A substantial dual-slot workstation GPU card with two distinct large, stationary axial fans inside a dark graphite cast shroud. See the full card lying diagonally on its back on a charcoal work surface, one keyed gold PCIe edge, silver I/O bracket, fine heatsink fins behind both fans and glimpses of copper heat pipe. Rich forest green reflected edge light. |
| `hardware-tpu` | A conceptual datacenter tensor accelerator assembly, angled view of a green server carrier board with four evenly spaced squat aluminum fin stacks in a 2 by 2 arrangement over compute packages. High-density board connectors along its back edge, aligned screws, power chokes at its margins. Four small geometrically precise silver heatsinks dominate the shot. Magenta-violet reflected accent at one edge. Keep it obviously different from a gaming graphics card. |
| `hardware-npu` | An opened smartphone lying on the workbench, macro close view looking down into an exposed compact L-shaped phone logic board. A single matte dark mobile system-on-chip package is central in the still-mounted board and catches a warm amber edge highlight. Nearby two recognizably small camera lenses, a flex ribbon, micro coax connector, and nickel RF shield cans at realistic sizes. This is an NPU integrated inside the mobile SoC, do not show a separate NPU chip, invented silicon floorplan, or x-ray. |
| `hardware-lpu` | One unbranded conceptual PCIe inference accelerator card on an antistatic work surface. Full, elongated passive silver extruded heatsink, long fine straight parallel fins and a subtle violet raking highlight, short exposed green PCB at one end, gold PCIe fingers, perforated ventilation-only mounting bracket. No fans or data ports. Low three-quarter vantage from the end to see the fine fins run away. This represents an LPU accelerator board, not an exact product photograph. |
| `hardware-dpu` | A compact low-profile data processing unit network adapter card, photographed from a front three-quarter angle. Two conspicuous rectangular QSFP-style metal networking cages with dark open mouths stacked on the silver bracket, green-blue PCB with small black finned passive heatsink behind ports, keyed gold PCIe fingers on its bottom edge, rows of minuscule surface-mount components. Muted teal reflected side light. Port openings must face the camera, highlight network interface. |

The architecture descriptions draw on the [CUDA host and device programming model](https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html), [Google’s TPU architecture](https://docs.cloud.google.com/tpu/docs/system-architecture-tpu-vm), [Intel’s NPU inference guide](https://docs.openedgeplatform.intel.com/2026.1/edge-ai-suites/ai-suite-manufacturing/industrial-edge-insights-vision/pcb-anomaly-detection/how-to-guides/use-npu-for-inference.html), [Groq’s LPU architecture](https://groq.com/blog/the-groq-lpu-explained) and [NVIDIA’s BlueField architecture](https://networking-docs.nvidia.com/bluefieldbmc/2510/overview). Model-specific specifications and measured performance belong with the device under study.

With `PHOTOCRAFT_CLI` set to the pinned release, this command checks the six exports byte for byte.

```powershell
node designs/infographic-layer/scripts/art.mjs --check hardware-cpu hardware-gpu hardware-tpu hardware-npu hardware-lpu hardware-dpu
```

## Marketing material at parity: the processor poster

The owner, 2026-11-22: “Let's cultivate creating infographics like this as well in the JSON so that we can master marketing capabilities in the infographic JSON contracts.” Then: “We need to be able to recreate our market material exactly like this in JSON at parity … This is important because our training classes will be using these chips (pay by the hour).” The example is `Processors Powering Modern AI.png` at the design's root, kept as the owner gave it with the two other posters (`check.mjs` lets the root hold images and nothing else beside the design's own folders).

[The poster](http://127.0.0.1:4181/designs/infographic-layer/infographics/processors-powering-modern-ai) is that example recreated as data at twice its size: 2438 × 2580 units, 2 units for each of its pixels, so every box in the JSON is the example's own position doubled. It is one infographic that places six cards by reference and draws:
- its header (a PhotoCraft datacenter aisle under a veil), the title's words and the subtitle between its rules;
- When to Use? and its six tiles;
- the Key Takeaways bar and its three takeaways.

Its six traces are the six cards' How it Works. Autoplay traces plays them in turn. Nothing is dimmed at rest (the poster look's `dim` is 1): the traces are six processes, not paths through one diagram. Each card plays its own tracks, which travel with it wherever it is placed:
- a fixed shot frames the whole card while its trace plays, then lets the camera return to the whole poster before the next card;
- each step's icon springs and settles as the dot reaches it (`process-step` run);
- once the flow is done, the Pros box pops out for a second (it lifts over a soft shadow, its points with it: `feature-panel` and `comparison-point` pop), then the Cons box. In Spatial their plates and signs light for that second.

The owner, 2026-11-23: “It must zoom in perfectly to fit the entire chip quandrant. The Pros box must animate once by slightly popping out for one second and then same with the Cons once the "How it works" flow is done before it zooms out and transitions to the next chip quandrant.” And: “each icon should animate”. Each card's flow stays 3.4 seconds after its last step for this: a flow's `rest`, read where the engine counts a trace's end (`src/lib/infographic/engine.js`; absent, the look's `motion.rest`). It belongs to the flow, not the look, so a theme laying its own timing over the look leaves it alone, and it holds in Dark as in Light.

**A card is made once and placed by reference.** An infographic's `placed` names others and where each stands. When the layer is read, each one's things, links and flows are put in before the infographic's own: ids prefixed, and every box, point and route moved (`layer.mjs` `placedIn`). Nothing is copied. `cpu-card` … `dpu-card` stand on the poster, and the CPU and GPU briefs place the same cards, so each card's words live in one file.

**One look, every product.** The `poster` look (over `poster-icons`, over `daylight`) holds the CPU's blue, the GPU's green, the TPU's magenta, the NPU's orange, the LPU's purple, the DPU's teal, a navy for the poster's own parts, and the pros and cons verdicts, in `feature.tones`. Each type reads its thing's tone, and so do the paints (`"stops": "$feature.tones.{tone}.ribbon"`). The colors were sampled from the example (`parity.mjs --sample`).

**The face.** The example's cards are set in a condensed face. Roboto Condensed (SIL OFL, kept in `fonts/` with its license) is recorded by `scripts/metrics.mjs` into `data/metrics/roboto-condensed.json`, every weight from 400 to 900, and the look names it (`font`, `metrics`). Card words land within a few percent of the example's widths and heights: “Central Processing Unit” is 332 units here against its 329.

| Part | Type | What it draws |
|---|---|---|
| Card | `product-card` | a white body edged and lit in the product's tone, its corners rounded over what stands in it, in the page's own color (`$canvas.background.1`, so in either theme) |
| Banner | `feature-banner` | the short name on a glossy tab, the headline and descriptor in its `words` box, the claim in its `badge` box, on a ribbon that brightens across |
| Photograph | `image-plate` | a retained artwork asset, cropped to its box, under the card's panels |
| How it Works | `steps-panel` | a white panel lifted off the photograph, headed in the tone's ink |
| Step | `process-step` | the icon at the top of its box in the tone, the caption under it |
| Arrow | `step-arrow` | the short arrow between steps, in the tone (a link takes no tone, so the flow's dot rides an undrawn `flow-path` beside it) |
| Pros, Cons | `feature-panel` | a tinted panel in the pros or cons tone |
| Point | `comparison-point` | a tick or a cross on its first line, then its words |
| Header | `poster-header` | the photograph, the veil, the floor's glow, the subtitle at its point between rules at its points |
| Title word | `headline-word` | one word of a headline whose words are inked differently (a name in white, vs in cyan) |
| Divider | `section-divider` | a heading in a glowing pill on a streak that fades out both ways |
| Tile | `product-tile` | a product's icon and name over what it is for, with a heavier lip |
| Takeaways | `takeaway-bar`, `takeaway` | the dark bar with its icon and heading; each takeaway's rule, checked ring, title and words |
| Brief tile | `use-tile` | a glyph beside a short phrase |

**Words line up whatever their count.** A step's caption, a point and a takeaway keep their first line in one place: the type sets its words at the middle of its box plus a constant, and the box grows by one line's height for each line after the first. So a three-line caption hangs from the same first line as a two-line one, as the example's do.

**The icons are data.** The glyphs the cards, tiles and takeaways draw are in `poster-icons`. Those whose shapes are computed (the badge's scallops, the dashed ring, the fan's blades, the graph's trimmed lines, the dot grids) are written by `scripts/glyphs.mjs`, and `glyphs.mjs --sheet <dir>` draws them all on a contact sheet.

**The artwork is PhotoCraft's.** `datacenter-aisle` is the header: racks of lights receding at both ends, a haze, and floor streaks, drawn from shapes, glows and blurs with the motif `rack-lights`, text-free. `poster-cpu` … `poster-dpu` are the field guide's photographs, the same digest-pinned originals, lit in each card's tone by the motif `product-light` at 768 × 512. Each is under a third of the size of the field guide's PNG it starts from.

**Checked, and looked at beside the example.**
- The check holds every card, both briefs and the poster like any infographic, the words-fit gate included. The gate now counts a descent only for a line that has a character that descends, and a look that lacks the token a var names is a finding, not a crash.
- `node designs/infographic-layer/scripts/parity.mjs "<example.png>" <dir> --id <infographic> [<name>=<x>,<y>,<w>,<h> ...]` draws the infographic beside the example, region by region, in the page's faces, with a grid in the example's pixels. `--place <x>,<y>,<scale>` puts a card alone over its region, `--onion` lays the drawing over the example, and `--sample <name>=<x>,<y>` reads the example's colors. Without `--id` it shows the example alone, to read and measure it.
- `node designs/infographic-layer/scripts/measure.mjs <look> <size> <weight> "<words>"` gives words' width in a look's face, and `--fit <width>` the size that fills a width.

**Where it departs from the example, and why.**
- **Vendor marks.** The example's chip photographs carry vendors' names and its TPU tile a vendor's logo. Here the photographs are unbranded and the TPU tile draws a tensor cube.
- **Two misspellings corrected.** The LPU's “deterministitc” is now “deterministic”, and “Weighs Loaded into SRAM” is now “Weights Loaded into SRAM”.
- **One face.** The example sets its subtitle, When to Use? and the tiles' phrases in a wider face than its cards. A look draws in one face. A text part that names a second face needs a renderer piece in the app's engine (`src/lib/infographic/draw.js`), which is met when this design is built. Until then those words are condensed, sized between the example's width and its height.
- **Photographs.** The example's chip shots are its own. These are the field guide's subjects (a socketed CPU, a dual-fan card, a four-heatsink board, an opened phone's logic board, a finned inference card, a network card), lit to match.

**The briefs.** [CPU](http://127.0.0.1:4181/designs/infographic-layer/infographics/cpu-product-brief) and [GPU](http://127.0.0.1:4181/designs/infographic-layer/infographics/gpu-product-brief) each place their card and add their own When to Use? with four tiles in the posters' words. The emerald and sapphire looks they were first drawn in are gone: the poster look draws them.

**Branded hardware edition.** The edition places the full poster with `"as": ""`, so its six trace links still work. Its six portrait entries give the artwork, accessible labels and boxes for the original branded illustrations. [Open the branded poster on the TPU trace](http://127.0.0.1:4181/designs/infographic-layer/infographics/processors-powering-modern-ai-branded?trace=tpu-how).

For another poster, set a portrait's artwork by catalog ID, for example `"artwork": {"picture": {"asset": "google-tpu-v5e"}}`. The six IDs are `intel-xeon-6`, `nvidia-rtx-6000-ada`, `google-tpu-v5e`, `qualcomm-hexagon-npu`, `groq-lpu` and `nvidia-bluefield-3`. Each PhotoCraft recipe pins the supplied poster by digest and crops at its native resolution. Its mask trims the surrounding infographic panels and retains the board and markings.

For classes, the pictured names identify products or families. The lease record supplies the assigned hardware model. The reference depicts the RTX 6000 Ada with two exposed fans. NVIDIA specifies a blower cooler. [NVIDIA product specification](https://marketplace.nvidia.com/en-us/enterprise/laptops-workstations/nvidia-rtx-6000-ada-generation/).

**What it costs.**

| Piece | Size |
|---|---|
| The poster's JSON | 6.0 KB |
| A card | 5.3 to 5.5 KB |
| A brief | 1.9 KB |
| The sixteen types they use | 30 KB |
| The two looks | 14 KB |
| The face's metrics | 10 KB |
| The face | 51 KB, cached once |
| The poster's page | 313 KB, plus its artwork |
| A card's page | 93 KB |
| The artwork, by digest, cached once | 3.96 MB: the aisle 229 KB, each photograph 566 to 687 KB |

There are no estate reads or runs.

**As a video.** `node designs/infographic-layer/scripts/video.mjs <infographic> <out.mp4> [--theme light|dark] [--width 1920] [--height 1080] [--fps 30]` films an infographic's traces in turn: the drawing alone fills the frame, opening and closing on the whole. The page's clock is stepped one frame at a time (its `performance.now` and `requestAnimationFrame`), so every frame is the exact moment however long a screenshot takes. ffmpeg encodes the frames to H.264 MP4. The owner, 2026-11-23: “Now, let's convert this into a video in light mode.” The branded poster in Light is 47.9 seconds: 2 on the whole poster, the six cards' 7.4 each, and 1.5 to close.

**Or with FilmCraft.** `--encoder filmcraft` hands the frames to [FilmCraft](https://github.com/storytold/filmcraft)'s CLI instead of ffmpeg (`FILMCRAFT_CLI`, or `--filmcraft`, the release `data/layer.json` `filmcraft` names, its version checked first; the macOS CLI is the release's signed and notarized `filmcraft-cli-<version>-macos-universal.zip`). In one `filmcraft-cli run`, the frames are imported as one image sequence, read at the lowest of FilmCraft's image-sequence timebases that is a whole multiple of the film's rate (`filmcraft.timebases`: 30 for 15 fps), a sequence is made from the clip at the film's rate with the clip at the speed that gives back one frame a frame (50 % for 15 on 30), and FilmCraft's own encoders export it by its extension (`filmcraft.formats`: H.264 `.mp4`, ProRes `.mov`, `.gif`), with FilmCraft's preferences kept in a folder of the run's own. `--keep <dir>` keeps the filmed frames and `--frames <dir>` makes a film from them without filming again, so one filming makes both an MP4 and a GIF. The owner, 2026-11-26, on PhotoCraft and FilmCraft together: “Yeah, let's do that.”

- **FilmCraft for MP4s; ffmpeg for long GIFs.** FilmCraft writes a GIF the way PhotoCraft does, every frame whole with its own palette (the `image` crate's encoder), so four seconds of an SRE card at 1200 × 880 came to 12.8 MB; ffmpeg's one palette and changed-rectangle frames keep a long GIF small. FilmCraft's H.264 at 15 fps is 3.6 Mbit/s: the business questions board's 79.5 seconds made 36.2 MB in 19 seconds.
- **Films are not kept in the design.** `check.mjs` allows images beside the data and nothing else, so an MP4 is written outside the repository.

**The flow edition** (`processors-powering-modern-ai-flows`). Each card's How it Works becomes an orchestrated flow diagram, and its Pros and Cons are left out to make room for it. The owner, 2026-11-23: “We want to replace the icons in "How it Works" with orchestrated 2D-diagrams for each chip, and remove the pros and cons sections so that we have all the space needed for the diagrams that will show the flow.” And: “we can leverage the icons for the diagram components. However, make sure the diagrams are not just linear. The need to have some example of orchestration.”

- **Each card has a flow version** (`cpu-flow-card` … `dpu-flow-card`). It places its card by reference, leaving out the step arrows, the Pros and Cons panels and points, and the old step links. Its steps are rebound as the diagram's components, keeping their words and icons. Its How it Works panel fills the freed room. Each diagram branches in its own way:

  | Card | Its orchestration |
  | --- | --- |
  | CPU | The scheduler dispatches execution and I/O and memory at once, and both join in the result. |
  | GPU | Four cores multiply at once, join to backpropagate, then the flow loops back to distribute. |
  | TPU | A pipeline down the chip, then three TPUs of a pod at once, joining in the trained model. |
  | NPU | INT8 and INT4 quantized lanes at once, joining in inference. |
  | LPU | Three chips with weights in their SRAM, then deterministic execution and token generation looping for the next token. |
  | DPU | Inside the DPU, security and storage are offloaded at once, then join to free the CPU. |

  Forks and joins are a flow's steps with several links, so one dot splits, moves in sync and rejoins.
- **Four types draw a diagram.** `flow-node` is a component: icon on a tinted disc, words beside it; it lights and its icon springs as the flow arrives. `flow-unit` is one of several units that work at once. `flow-zone` is a dashed field named at its top left. `flow-arrow` is a drawn link in the look's `feature.wire`, its arrows sharing a trunk where the flow forks or joins.
- **Placement can leave out and swap.**
  - `without` names things and links left out of a placed infographic. A link from or to a left-out thing goes with it, as does a flow that plays a left-out link and a track on a left-out thing or trace.
  - `swap` draws another infographic in the place of one placed beneath it, at any depth, at its spot and with its prefix. The swapped-in one is read without that swap, so it may place the one it stands in for.

  The edition is the branded poster with its six cards swapped for their flow versions (`scripts/layer.mjs` `placedIn`, `contracts/infographic.draft.schema.json`).
- **Two branded photographs are made whole.** The supplied illustration's Pros panel covered a corner of the GPU's and the DPU's, so their crops leave that corner out. With no Pros panel, it would show. `nvidia-rtx-6000-ada-whole` and `nvidia-bluefield-3-whole` crop the whole rectangle and content-aware fill the corner (`select.rect`, `edit.contentAwareFill`, now in the recipe contract). The GPU's fill samples only the board below the card (`sampling: custom`), so it copies none of the card's lettering. The flow edition binds them in place of the cut ones.

**Every flow at once, as a GIF** (`processors-powering-modern-ai-flows-at-once`). The owner, 2026-11-23: “we need to create a GIF out of this … We do not want the camera to move, and we want all flows to run concurrently.”

- **An infographic's time can open with every trace together** (`time.together`), as a sheet's traces play; any figure with more than one flow can be switched to it (the page's All at once). Each flow starts as the opening ends, there is no trace to choose and no chapters, and the time lasts as long as the longest flow. The loader sets the engine's own `together` for it (`scripts/layer.mjs` `expand`). It also sizes the dot pool as a sheet's is: the sum of each flow's widest step, so all sixteen dots can move at once.
- **The edition** places the flow edition with `time.together`. One fixed shot holds the whole poster for the length of the longest flow, over the cards' own shots, so even the page's Follow holds still.
- **Credited to its author.** The owner, 2026-11-23: “update the GIF to include my picture as the author of this artwork.”
  - Sidney Jones's credit stands to the right of the When to Use? badge, centered on it, in the gap between the DPU card and the DPU tile, its right edge on the cards'. The owner, 2026-11-23, pointing there: “We need to move my credit image in the Gif here.” The canvas stays the poster's own.
  - The credit is an `author-credit`: the portrait in a ring on a lifted disc, “Created by” above the name, the words sized to the photo.
  - The portrait is the supplied picture at the design root (`Sidney Jones portrait.png`), cut to a circle inside its own ring by the recipe `author-sidney-jones`.
- **The GIF:** `video.mjs processors-powering-modern-ai-flows-at-once <out.gif> --theme light --camera still --width 1200 --height 1270 --fps 15 --lead 0.8 --tail 0.8`. With `--camera still` Follow is never pressed, and an `.gif` out makes one palette from all its frames (each frame only what changed) and loops forever. It is 9.6 seconds and 1.5 MB.

**Recreating the next one.**
1. Put the example at the design's root.
2. Read it with `parity.mjs`: regions at 4× with a 5-pixel grid, and its colors with `--sample`.
3. Make its repeated parts once, as infographics of their own, and place them; write the rest as things, at twice the example's pixels.
4. Check it, and look at it beside the example with `parity.mjs --id`.

## Company stack posters: agentic AI on a company's own stack

The owner, 2026-11-23: “We want to create an infographic poster from the tech stack that Givzey is using in their industry. … It's about create domain-specific/industry agentic solutions using the common tech stacks that companies use in their industry.” And: “We will be doing this for many industries by simply taking job descriptions from different companies and posting illustrations of how to develop agentic solutions with their tech stack. We will generate gifs and videos that animate the orchestration in high fidelity.” The example is `Agentic AI Stack.png` at the design's root (LLM vs RAG vs AI Agents vs Agentic AI). The first company is Givzey (nonprofit fundraising), its stack read from its public platform engineering job posting: AWS (Organizations, IAM, VPC, ECS, Lambda, S3, RDS, SNS/SQS, CloudWatch), Pulumi, GitHub Actions, Python, Bedrock, SageMaker, OpenSearch, Dagster, PostgreSQL, Redis and New Relic.

[Open the poster](http://127.0.0.1:4181/designs/infographic-layer/infographics/givzey-agentic-stack). It keeps every section of the example, written for fundraising, and builds each tier from the posting's own services, each product drawn by its own mark:

| Section | What it shows |
|---|---|
| LLM | The officer's ask and the house style reach Bedrock at once; it drafts; the officer edits and sends. |
| RAG | A donor question searches OpenSearch and RDS at once; Bedrock answers from both, citing the agreement. |
| AI Agents | A Python agent on ECS: Bedrock decides, Lambda and SNS act at once, the agent observes and decides again, then the goal is met. |
| Agentic AI | Dagster plans; a research agent and a SageMaker model work at once; a writer agent drafts; a reviewer sends it back once, then approves it into SQS. |
| How the Stack Works | The five layers as nested rings (LLM, RAG, AI Agents, Agentic AI, Platform), each with its services' marks. |
| Real-World Examples | Six fundraising tasks, each with the tier it needs. |
| Build It on This Stack | One autonomous donor cycle: EventBridge wakes Dagster; four sources at once; a writer agent; an evaluation that sends it back once and a gift officer who approves the large asks; three actions at once; CloudWatch, then New Relic; and back to Dagster for the next run. Under it, the platform: git push, GitHub Actions, Pulumi, then ECS and Lambda at once, guarded by IAM, VPC and Organizations. |
| Why This Matters, The Bigger Shift, Common Myths, The Future, At a Glance | The example's own sections, for fundraising. |

It has seven traces, 57.4 seconds, in reading order: the four tiers (each card held in frame, its uses popping in turn once its flow is done), the layers (the dot climbs from the core outward, each layer's marks springing as it lights), the donor cycle, and shipping it. Autoplay traces plays them in turn. The footer credits the author and says where the stack came from: an illustration of what could be built on the stack the posting names, not Givzey's architecture, and not affiliated.

**Made of pieces, placed by reference.** Each tier card (`givzey-llm-card` … `givzey-agentic-card`), the layers (`givzey-stack-layers`) and the cycle (`givzey-donor-cycle`) is an infographic of its own, so each can be shown or filmed alone; the poster (`givzey-agentic-stack`) places them and adds its own sections.

**The kit, for every company: one look and fourteen types, all data.**
- `stack-poster` is the product poster's look plus `slate`, the platform's tone, and a faster dot (520 units a second) for a poster this size.
- `stack-panel` (a white panel under a glossy band of its tone, with an optional definition), `stack-zone` (a dashed field named in capitals), `stack-node` (a component: the product's mark, or a glyph for a person, agent or result, beside its name and role; it lights and springs as the flow arrives).
- `stack-point` and `stack-myth` (a checked or crossed statement whose first line stays put however many lines follow), `stack-example` (a task and the tier it needs), `stack-layer` (a ring around the layers inside it), `stack-logo` (a mark alone), `stack-glance`, `stack-heading` and `stack-text`.
- `stack-title`, `stack-subline` and `stack-chip` stand on the poster's ground. The first two take the ground's own inks (`header.title`, `header.subtitle`), so the title, the tagline and the source note turn light in Dark while the white panels stay white.
- `author-credit` now inks the name in the ground's title color too. Its ink in Light is the same as before, so the processor GIF is unchanged; in Dark the name no longer disappears.

**The marks.** `data/marks/company-stacks.json` holds the 20 products the posting names that no set had:
- AWS services from AWS's own Architecture Icons, which AWS permits in architecture diagrams, read from the `aws-icons` 3.3.0 package (an MIT repackaging, pinned).
- Pulumi, GitHub Actions, Docker, New Relic and Python from Simple Icons 16.37.0, in their brand colors.
- Dagster's primary mark from its own repository at a pinned commit.
- PostgreSQL and Redis are the AI ecosystem's marks, used from there.

Simple Icons no longer carries AWS services. The CNCF landscape has several of these products, but its logos carry their names as wordmarks, too small to read on a chip, so it was not used for these.

The set's recipes are `data/stack`. Its tiles are retained in the AI ecosystem's catalog, `data/ecosystem.json`, because the layer reads at most four artwork catalogs (`contracts/layer.draft.schema.json`) and a fifth would pass that bound. Each set's gallery shows only what its own recipes made: [the stack's](http://127.0.0.1:4181/designs/infographic-layer/stack) shows these 20, the ecosystem's its 87. `check.mjs` now keeps each set's folder and catalog by the set's declaration, so a new set is data only.

**What it costs.**

| Piece | Size |
|---|---|
| The poster's JSON | 10.4 KB |
| A tier card | 4.4 to 5.4 KB |
| The layers | 7.7 KB |
| The cycle | 12.4 KB |
| The fifteen kit types and the look | 25 KB |
| The 20 mark tiles, by digest, cached once | 283 KB, from 29 KB of vectors |

There are no estate reads or runs.

**As a GIF and a video.** `givzey-agentic-stack-at-once` places the poster with every trace playing together and one fixed shot over the whole, as the processor poster's at-once edition does:

```
node designs/infographic-layer/scripts/video.mjs givzey-agentic-stack-at-once <out.gif> --theme light --camera still --width 1200 --height 1520 --fps 15 --lead 0.8 --tail 0.8
node designs/infographic-layer/scripts/video.mjs givzey-agentic-stack <out.mp4> --theme light
```

The GIF runs all seven flows at once for the length of the longest, the donor cycle: 18.9 seconds and 1.4 MB at 1200 by 1520 (`givzey-agentic-stack-flows.gif` at the design's root, made in a minute). The MP4 plays each trace in turn, the camera following.

**The next company.** By the two-pages rule this poster is built once and the owner tries it before any other. The second company's poster then makes these pieces the template: it places them by reference and gives each thing its own words and marks by id (as the flow edition rebinds its portraits), so the layout, links, flows and tracks live once and a company is its words, its marks and its posting's new products in `company-stacks.json`.

## Scaling Change Safely: a story poster, with painted sketches

The owner, 2026-11-23: “This was beautifully executed. Now, let's take this to another level.” The brief (the owner's Untitled-2) is *Change at Scale*, revised to **Scaling Change Safely: an AI-forward engineering approach to security, modernization and business continuity**. It shows an engineer understanding a company's situation, choosing among viable options, and making a consequential change while the business keeps running. Then, mid-build: “Let's also experiment with photocraft (or other tools if necessary) to generate some creative artwork.” The art direction (Untitled-3) is an engineer's sketchbook crossed with editorial painting:
- graphite for relationships;
- dry-brush gouache for people and places;
- one oil-pastel stroke for what the eye follows;
- warm paper.

[Open the poster](http://127.0.0.1:4181/designs/infographic-layer/infographics/scaling-change-safely). It is six infographics placed by reference under a header (the title, the subtitle, the operating rule as four linked chips, the author's credit):

| Piece | What it shows | Its traces |
|---|---|---|
| `change-situation` | Three sectors whose work must keep running (an airport service desk, a workplace, an operations room), each a painted sketch with its outcome readout and the conditions under it; the situation brief. | situation |
| `change-decisions` | Five situations and the response each calls for; three paths compared on six criteria, the selected, the next and the deferred, with reasons. | decide |
| `change-facility` | The governed change. One finding's reachable footprint; agents and engineers develop a bounded change; five chambers verify it; the admission gate; twelve deployment cells; the recovery route; the evidence rail. | discover, qualify, canary, correct |
| `change-math` | Exposure 0.833%, evidence 29,956 trials, capacity 15 workers · 1 cell, each with its formula and assumptions; a 5% first wave ruled out; 8,572 tx/s per region. | measure |
| `change-delivery` | Providers qualifying against the need, each by its own mark; modernization through capability boundaries. | qualify-providers, modernize |
| `change-outcome` | The outcome as six questions answered; three lasting lessons. | outcome |

Eleven traces, 91.7 seconds. The canary trace is the poster's dramatic moment:
- Cell A1 runs the candidate beside its control, regresses, and turns amber.
- The status reads EXPANSION HELD. EXPOSURE CONTAINED.
- The gate holds, and the load chamber's verdict flips to failed while security stays passed.
- Recovery runs, and the three sectors' outcomes pulse, holding.
- The attempt returns to engineering, kept on the evidence rail.

The correct trace then regenerates the evidence and takes the cells live in waves. Each trace opens where the one before it left the facility, so one at a time the story reads on. The brief's math was recomputed from its inputs before any number was printed.

**The kit, grown for any story poster, all data.**
- **People and places:** `stack-sector` (a painted scene, or a glyph without one), `stack-outcome`, `stack-indicator`.
- **Reasoning:** `stack-fact` (a titled statement or a question answered), `stack-branch` (a situation and its response), `stack-rating` (good, fair or poor).
- **The change:** `stack-part` (an estate part that glows with a finding or tints with its footprint), `stack-capsule`, `stack-chamber` (pass or fail, held), `stack-gate` (Admit, Hold or Refuse lamps), `stack-cell` (canary, alarm, live), `stack-status` (words printed as the story reaches them).
- **Numbers and providers:** `stack-measure`, `stack-provider` (up to three marks), `stack-zone`.
- **The look:** `stack-poster` gains levels and signals among its tokens, and `scene` and `steel` paints.

**A state shows in Spatial too.** A 2D type may play states its Spatial object has no action for (a finding's glow, a cell's regression, a chamber's verdict). Such a track plays the object's own action instead (`data/layer.json` `spatial.otherwise`, `run`), in the design's `scripts/spatial.mjs`. The app's projection takes it when this is built.

**Painted sketches, from data.** Four motifs are the painting techniques:
- `paint-paper`: a seeded mottle, fibers and tooth.
- `paint-gouache`: a mass dragged by the brush, its edge wobbling in long waves.
- `paint-graphite`: a contour drawn twice a hair apart.
- `paint-pastel`: a waxy stroke.

`scripts/sketches.mjs` composes the three sector scenes from them and writes their recipes (`sketch-airport-desk`, `sketch-workplace`, `sketch-operations-room`). Shapes of one color share one gouache call, so each stays within the recipe contract's 200 commands. Each scene carries one cobalt pastel stroke, the work that must keep running, leaving the person's task and running off the page. The degraded subsystem in the operations room is an orange scribble among teal ones. PhotoCraft paints figures as faceless gouache silhouettes from bezier shapes. A photographic scene would need source images, which the recipes can then pin by digest.

**Departures from the brief, and why.**
- **Canvas:** 2400 × 4090, not 2400 × 3000. The revised brief adds the situation, the decisions, the options and the outcome to the original's facility, measurements and providers, and every word was measured to fit.
- **The operating rule** reads “Models propose · Policy admits · Qualified providers execute · Evidence controls expansion”. The revision asks that no platform be presumed, so the rule names no product.
- **The incidents** are not printed. The sectors are illustrative, and the footer says the poster reconstructs no organization's systems. A post that cites the incidents should verify each against its source first.
- **The provider facts** are as each vendor documents them: CodeQL does not analyze PHP and Semgrep does; slots on one App Service plan share its resources.

**What it costs.**

| Piece | Size |
|---|---|
| The poster and its six pieces | 68 KB of JSON (the facility 31 KB) |
| The fifteen new types | 35 KB |
| The four painting motifs and `sketches.mjs` | 21 KB |
| The three painted scenes, by digest | 2.47 MB (about 830 KB each; paper and pigment grain don't compress) |
| Nine new marks (Semgrep, Argo, OpenTelemetry, PHP, Kubernetes, Google Cloud, .NET, OpenJDK, AWS CodeDeploy) | 130 KB |

There are no estate reads or runs.

## Retail settlement posters, bound by a workspace

The owner, 2026-11-23, on the workspace layer's first proof ([designs/workspace-layer](../workspace-layer/README.md)): “We need it to be rich with icons, creative/illustrative artwork, UX, and spatial stacking.” And: “imagine the user having the ability to control the scale of the situation and we use math to determine the right design/architectural solution … those mathematical and situational inputs can drive the display of provider choices … and it all dynamically renders.”

Five posters in the stack kit, data only, for the Learning Studio's retail settlement case: `retail-settlement-situation` (three painted scenes and the situation brief), `retail-settlement-numbers` (three measures and three facts), `retail-settlement-invariants` (eight titled facts in two panels), `retail-settlement-batch` (one batch end to end in five zones and the platform strip, both flows at once) and `retail-settlement-stack` (the layers as rings with each layer's product, and what each guarantees). Each stands alone here with the words and marks of the case's default situation; placed by the workspace, its words, marks and tones are laid over by reference from the situation a person sets (a derived figure: the infographic as this layer flattened it, each override merged into the thing it names, held to this layer's checks).

- **A fourth painted scene**, `sketch-store-closing` (`scripts/sketches.mjs`): a clerk at the counter sends the day's batch from the terminal while the last customer leaves by the lit door; the cobalt stroke carries the batch on. 863 KB by digest.
- **Four marks** join the company-stacks set: Terraform, Helm, Cloud Spanner and Cloud Storage, from Simple Icons 16.37.0 (the marks tool owns a set whole, and the layer reads at most four sets, so a fifth set was not the way).
- **An infographic's or a sheet's page embedded as the figure alone** (`?embed`), as a Reveal flow in a layout already was, so a workspace frames any figure of this layer.
- **Ten transparent situation icons** (`situation-icon-*` in `data/recipes`) pair cobalt outlines with teal details. PhotoCraft exports the 128 × 128 icons by digest for the workspace controls and their impact map. The artwork is inset to keep it legible at control and impact map sizes. All ten PNGs total 21,686 bytes. The owner, 2026-11-23: “the situation controls have their own illustrative icons and artwork to represent what they control (we have hundreds of icons, and have the ability to make customized photocraft artwork for situations).”

## The SRE dashboard's cards, as poster cards (a micro example)

The owner, 2026-11-26, on the processor poster's CPU card beside the SRE dashboard's four business tiles: “We need to experiment with creative ways in displaying these cards. The objective is to transform the UI to present an [edutainment] type of learning experience for the user. The posters are powerful examples … Let's create a micro example of how the cards in the SRE dashboard can look so that I can review and guide the new design forward.”

Two boards place the dashboard's ten tiles as cards, each an infographic of its own laid out as the CPU card, data only. The owner, 2026-11-26, after the first two, on the rest of the tiles: “Great job. Let's see how these would look transformed.”

- [The business questions](http://127.0.0.1:4181/designs/infographic-layer/infographics/sre-business-questions), two by two: `sre-submit-card` (**Q1 · Can a store submit its batch?**), `sre-on-time-card` (**Q2 · Does an accepted batch finish on time?**), `sre-correct-card` (**Q3 · Is the result correct?**), `sre-recover-card` (**Q4 · Can operators recover delayed work?**).
- [The KPIs](http://127.0.0.1:4181/designs/infographic-layer/infographics/sre-kpi-cards), two by three, each tab a short code as the CPU card's is: `sre-availability-card` (**REQ** · Request availability), `sre-budget-card` (**ERR** · Error budget left), `sre-submissions-card` (**NOW** · Submissions now), `sre-latency-card` (**P95** · Partner reply p95), `sre-headroom-card` (**PEAK** · Headroom at peak), `sre-burn-card` (**BURN** · Burn rate).

**As GIFs and films.** The owner, 2026-11-26: “Is it possible we can turn that infographic into a GIF with the following configuration: One at a time, Follow (camera)”. And then: “Let's double the speed”. Each board filmed once at twice the page's pace (`video.mjs <board> <out> --flows one --camera follow --theme light --width 1200 --height 880 --fps 15 --speed 2 --keep <dir>`, the frame a card's own shape; `--speed` moves the page's clock two frames a frame, so every frame is still an exact moment), then encoded twice from the same frames (`--frames`): `sre-business-questions-flows.gif` (39.7 s, 10.2 MB) and `sre-kpi-cards-flows.gif` (58.7 s, 13.2 MB) at the design's root by ffmpeg, and the same as H.264 MP4s by FilmCraft (18.2 MB and 23.5 MB, kept outside the repository).

**Credited, every card in turn.** A board edition can declare an `author-credit` once in a placement’s `onEachPlacement` list. Each direct child places it in its own coordinates. The same list accepts any infographic mark. The credit’s name, role and portrait come from its faces. The owner, 2026-11-26: “Please put my "Sidney Jones" credit image on both of these.” And: “make sure the camera follows all cards one at a time in order”. Two editions place each board by reference with an `author-credit` (“Created by”, 196 × 50, the portrait 50) in the bottom-right corner of every card's Myth or Truth? panel, the same spot on all ten cards (card-relative 983, 810, below the myth's four lines), so the credit is in frame whichever card the camera follows: `sre-kpi-cards-credited` and `sre-business-questions-credited`. The boards themselves stay uncredited. `video.mjs <board>-credited <board>-flows.gif --flows one --camera follow --theme light --width 1200 --height 880 --fps 15 --speed 2` remade both board GIFs with the credit, filmed once with `--keep <dir>` and made again from those frames with `--frames <dir>`. With every picture telling its flow (below), they are `sre-kpi-cards-flows.gif` (58.7 s, 13.1 MB) and `sre-business-questions-flows.gif` (39.7 s, 10.4 MB), and the same frames as H.264 films by FilmCraft (`--encoder filmcraft`, an `.mp4` out), outside the repository in `~/Movies/sfx-infographics/` (23.8 MB and 17.9 MB), filmed again once the gaps below were closed. The versions before the pictures told their flows are kept beside them as `-v1`. For LinkedIn the film is the one to post: LinkedIn's help gives a 5 MB limit for an uploaded photo, GIFs included, and these GIFs are 10 to 13 MB. On this Mac the tool needs `CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`.

**One card's trace alone.** `video.mjs --trace <id>` opens the page at `?trace=<id>` with its tour off and films only that trace, its length the trace's own as the scene layer's clock plays it (19 seconds for a card), not the tour's: `video.mjs sre-kpi-cards-credited <out.gif> --trace burn-how --flows one --camera follow --speed 2 …` is 11.3 seconds of the BURN card.

A card's steps are the tile's own How it works path where it has one (Q3, Q4) and otherwise what its formula counts, and its **Myth or Truth?** is the tile's own question and answer (its disclosure, or its photo lesson's), so every word is the SRE workspace's or its README's.

Each card teaches its number in the order a learner needs it. The banner asks the question. **How it's Measured** plays the path the number counts, one dot through five steps, and each step acts out what it means as the dot reaches it. Two panels pop next, point by point: what the number counts and what it leaves out (Q1), or when a batch is and is not on time (Q2). Then the number rises into place, swells and a shine sweeps its green band, with its formula on a tint and what sits beside it. Last, **Myth or Truth?** crosses out the misreading the tile's own question names (request availability hiding failed batches on Q1, an acknowledgment taken for a confirmation on Q2, p95 taken for the longest wait on P95).

### Every step acts out what it means

The owner, 2026-11-26, on the first version, whose steps were the poster's glyphs with a generic spring: “the animation needs to have more detail and meaning (funnel fills up to the top, clock hand moves from left to right, target blow and arrow connect to target, submission count dials up, envelop opens and closes/seals, database ledger fills with data, etc.). Again, this needs to be [entertaining] and [competitive] with products that are already out there. We can't just half-step on the graphics. We already have maximum capabilities. Use them religously for this experiement so that I can really see where this can go.”

So a step is not a glyph that pops. Each is a 2D type of its own (`data/types/step-*.json`), drawn from shapes in a 100-unit icon square on a lit disc, its pieces riding the rig grammar's slides, turns, growths and lights, its story the type's `run`, which the flow plays as the dot arrives (the first step as the dot sets out):

| Type | Step | Its story |
|---|---|---|
| `step-send` | Store sends its batch | The parcel's flaps open, the day's sheets drop in, the flaps close under gold tape, and it dashes off with speed lines and springs back. |
| `step-funnel` | Is it eligible? | Batches drop into a glass funnel, a refused one (red, crossed) strikes the rim and bounces away, the liquid rises from the spout to the brim (one growth about the cone's apex), and a drop leaves by the spout. |
| `step-gate` | Gateway admits it | A batch slides up to the shield's striped barrier, the barrier lifts, the batch passes, the barrier drops, and a green check pops with a ring that spreads. |
| `step-gauge` | Success counted | The needle sweeps from empty to full, overshoots and settles, the arc filling behind it (a half ring turned up from under the dial's face), three counted batches light, and a spark flares at the top. |
| `step-target` | Against the objective | An arrow flies in from the lower left and strikes the bullseye (drawn under the rings, so it sinks in), the target jolts, the arrow quivers, the bullseye flashes and sparks burst; the arrow stays in. |
| `step-accept` | Batch accepted | A batch drops into the ring with a bounce, a green check pops on its corner, the ring pulses green and confetti bursts. |
| `step-envelope` | Partner acknowledges | The flap folds open, the reply rises out with its check and goes back in, the flap folds shut, and a wax seal presses onto its point. |
| `step-stamp` | Partner confirms | A rubber stamp comes down and presses, lifts, and leaves the seal ring (the `seal-ring` artwork) and a check in rough ink, with sparkles. |
| `step-ledger` | Ledger reconciles | Three records slide into the database one after another, each tier fills and lights its lamp from the bottom up, and a green check pops when it reconciles. |
| `step-clock` | Within 4 hours | The minute hand spins four times while the hour hand moves from twelve to four, each hour lighting its wedge of the face, and a green check pops when the deadline is met. |
| `step-find` | Find the claim, Take its claim | A magnifier sweeps across a claim tag and settles on its barcode, which lights as it is read, and a green check pops. |
| `step-dedupe` | Posted once, No second posting | A dashed copy slides up to the posting that carries the idempotency key, strikes a barrier, takes a red cross and bounces away; the original gets its check. |
| `step-match` | Ledger matches, Verify the match | A ruler slides down a store receipt and a partner statement side by side, each pair of lines lights green and joins, and an equals badge pops. |
| `step-hourglass` | Find the delay, Within the timeout | The hourglass rocks as it is set down, a stream of sand runs, the top empties and the bottom fills. |
| `step-replay` | Replay with its identity | The arrows round a keyed batch wind back a full turn, the batch is sent again with speed lines, and a green check pops. |
| `step-reads` | Status reads | Two waves of read requests stream into a status screen and vanish behind it, its eye pulsing with each, and its status line lights. |
| `step-balance` | Reads outweigh, Peak vs capacity, Against allowed | Tokens drop onto the right pan, the beam tips toward them, overshoots and settles, the pans hanging level. |
| `step-fail` | A submission fails, Submissions fail | A red cross slams onto a batch, which cracks and shakes, and a red ring spreads. |
| `step-battery` | Budget spent, Allowance drains | A battery charges cell by cell, a red bolt strikes, and the top cell flashes red and drains. |
| `step-calendar` | 6 h of 28 days, 1× lasts 28 days | The 28 days light week by week, and a bright frame drops onto the last day: the window shown, against the period. |
| `step-conveyor` | Batches arrive | Batches ride a moving belt into a counting gate whose lamp blinks as they pass. |
| `step-chart` | Read at the end, Arrivals plotted | A line draws itself segment by segment, the area under it fills, and its last point pops and pulses: the value now. |
| `step-peak` | Against the busiest, Busiest minute | A flag drops onto the highest summit, sparks burst, and it waves and settles. |
| `step-stopwatch` | Timer runs | The crown clicks, the hand races round twice, the crown clicks again, the hand settles on its reading and the rim flashes. |
| `step-histogram` | Replies sorted | The bars light from the fastest up, a dashed marker slides in to the 95th percentile, and the slow tail beyond it turns red. |
| `step-pods` | Pods give capacity | Scale-out arrows rise, three pods pop up one on another with their lamps lit, and the capacity line they give lights above them. |
| `step-flame` | Budget burns | A small flame over the budget's bar flares to full height, sways and flickers, and embers rise; it keeps burning. |

At rest each stands ready (an empty funnel, the needle at zero, no arrow yet), and after its story it holds its end (full, sealed, stamped, struck), so the finished card reads as every step done. Picking a step plays its story again. `sre-measure` is the number's card that reveals: the value rises and swells, a shine sweeps the band and the edge lights.

The look `sre-poster` is the product poster plus the paints the steps are drawn with (a lit disc, liquid, glass, a parcel, wax, a green go, gold, a spark, paper, a dial, a shine) and a slower flow (the dot dwells 2.1 seconds, so each story plays before it moves on). It is drawn for the dark ground on the studio's canvas: a theme lays its look's own tokens over a look drawn for the other ground, and the studio's include its motion, so a look drawn for light would play at the studio's pace in Dark. Drawn for dark, Light lays only the daylight look's colors, and the pace holds in both. Each card plays in 19 seconds.

### The picture comes alive: plates crafted in VectorCraft

The owner, 2026-11-26, on the cards' painted sketches beside the step icons: “they are a bit cheesy compared to the high-fidelity icons. We now have an entire craft suite by which we can make highly professional images and animation to make the artwork come alive.” And: “we can also manipulate texture.”

So a card's picture is a lit 3D scene drawn in VectorCraft and acted out by the rig. A plate is a VectorCraft recipe (`data/crafted/<id>.json`, held to `contracts/crafted.draft.schema.json`): commands from VectorCraft's own catalogue with live 3D (revolve, extrude, inflate under three coloured lights), gradients, glows and grain textures. Each named layer is exported alone as a PNG at the document's full size, kept by digest in `data/artwork.json` beside the PhotoCraft pieces. A plate type (`data/types/plate-*.json`) lays the layers one over another in the card's picture box, and its `run` moves each layer: a growth about a sand cone's neck, a slide along an arc, a light that dims a window. The card plays the run from the start of its story, so the picture acts out the number while the steps do. No text is baked in, and nothing about a card is in code.

```
VECTORCRAFT_CLI=<vectorcraft-cli> node designs/infographic-layer/scripts/crafted.mjs [<id> ...]      make and retain each layer
VECTORCRAFT_CLI=<vectorcraft-cli> node designs/infographic-layer/scripts/crafted.mjs --check          make each again and compare, writing nothing
VECTORCRAFT_CLI=<vectorcraft-cli> node designs/infographic-layer/scripts/crafted.mjs <id|draft.json> --preview <dir>
VECTORCRAFT_CLI=<vectorcraft-cli> node designs/infographic-layer/scripts/crafted.mjs <id|draft.json> --preview <dir> --ground '#050A18'   also the picture over that ground
```

The CLI is VectorCraft 0.24.1, which `designs/craft-suite/scripts/install.mjs` puts under `~/.local/artcraft`. A recipe makes the same bytes every time: the document's creation time is fixed.

Q1 and Q2 came first, built on two cards for the owner to try. The owner, 2026-11-26, then: “let's check on the other images”. Every card now has its plate:

| Card | Plate | Its layers | Its story |
|---|---|---|---|
| Q1 | `plate-terminal` | A blue dusk with a crescent moon, a storefront in light lines and the dotted route; the lit windows; a payment terminal in three-quarter view (graphite body, blue upload screen, twelve keys); the screen at each step on the screen's own plane: a funnel taking batches in, a shield with a check, a dial with its needle up and three counted batches, and green with a target and a gold arrow in its bullseye; the day's batch as a parcel with a band and a gold seal | Beat by beat with the steps. The windows dim at closing and the parcel flies along the lit route into the steps panel, reaching it as **Store sends its batch** seals its own parcel and dashes off. Then, as the dot reaches each step, the screen shows that step: the funnel, the shield, the dial, and the target on green. |
| Q2 | `plate-hourglass` | A purple night with a dial of twelve ticks and a gold arc from 12 to 4 o'clock (the 4-hour deadline); the lower and upper sand, lit and grained; the glass, turned on one axis; walnut caps with a grain and turned brass posts; and from the library, an envelope, a seal and a ledger, standing on the dial at 1, 2 and 3 o'clock | Beat by beat with the steps. The sand starts to run and the bead sets off from 12 (**Batch accepted**). As the bead reaches 1 o'clock the partner's envelope pops onto the dial (**Partner acknowledges**), at 2 the seal (**Partner confirms**), at 3 the ledger (**Ledger reconciles**). It stops short of 4 o'clock and the spark bursts (**Within 4 hours**). |
| Q3 | `plate-match` | A teal ground with faint ledger rules; a store receipt and a partner statement standing in three-quarter view, facing each other; three matched pairs, each a green bar on both rows and a lit link between them; a seal with an equals sign and a green clock badge; a dashed, see-through copy of the receipt, and the red cross it takes; and from the library, a magnifier and a seal | The magnifier drops onto the receipt's header and lights the claim (**Find the claim**). The dashed copy slides to the statement, strikes and takes its red cross, then slides back (**Posted once**). The seal is stamped onto the statement (**Partner confirms**). The beam scans down both, the three pairs light and link, and the beam fades (**Ledger matches**). The equals seal pops with its clock (**By the deadline**). |
| Q4 | `plate-replay` | An orange ground with a dial of sixty minutes; a red halo; a replay ring of two lit arrows; the delayed batch as a parcel with a gold key tag, its identity; an hourglass badge; a dashed ghost of the parcel and a red cross; a green check badge; and from the library, a magnifier | The parcel trembles under its halo and the hourglass badge lights (**Find the delay**). The magnifier settles on its key tag and lights the claim (**Take its claim**). The ring turns once as the parcel draws back and is sent again (**Replay with its identity**). A dashed copy slides in, takes a red cross and is refused (**No second posting**). The halo clears and the check pops (**Verify the match**). |
| REQ | `plate-gateway` | A navy ground with a floor in perspective; the one gold submission cube; a wave of blue read spheres; a cyan field in the opening; a steel-blue gateway arch edged in cyan light; its lamp's base; its green lamp; two steel bezels and the share bar's rules; and two props of its own, a tally of five rows (`prop-tally`) and a share bar of a gold sliver and four blue slices (`prop-share-bar`) | The gold submission crosses the arch alone (**Batch submitted**). A wave of blue reads follows it (**Status reads**). The field brightens and the lamp pulses (**Gateway serves**). The tally lights row by row, every request counted (**All counted**). The gold sliver stands, then the blue column rises slice by slice over it (**Reads outweigh**). |
| ERR | `plate-battery` | A green ground with a faint dial of 28 days; the battery's dark tube; its six cells and the top cell, each lit on its own, and the top cell in red; the glass; the metal caps; and from the library and of its own, a target medal (`prop-target`), a red bolt drawn in vectors (`prop-bolt`), a dial of 28 days whose ring and weeks light and whose gold frame lands (`prop-28-days`), and the cells' glow (`prop-cells-glow`) | The target lights and the cells charge one by one from the bottom (**Objective 99.90 %**). A red bolt strikes (**A submission fails**). The top cell flashes red and drains (**Budget spent**). The dial's ring lights, then its weeks one by one, and the gold frame lands on the last 6 hours (**6 h of 28 days**). The six cells left glow (**What is left**). |
| NOW | `plate-conveyor` | A blue ground with three stores in light lines and a minute dial; the stores' lit windows; the belt, its rollers and legs; its slats; four parcels a slot apart; a counting gate; its lamp; a readout panel with a line chart; a gold flag on the busiest peak | The stores light and drop their parcels onto the belt (**Stores send**). The belt steps them into the gate (**Batches arrive**). The gold hand sweeps the minute as the lamp counts (**Counted a minute**). The readout lights its last point (**Read at the end**). A gold flag marks the busiest minute above it (**Against the busiest**). |
| P95 | `plate-stopwatch` | A magenta ground with the replies sorted by time as faint bars; a steel case with a black dial; the magenta sweep in three thirds; the crown; the glass; the fast bars lit in three groups and the slow tail; and from the library and of its own, an envelope, a percentile marker (`prop-p95-marker`) and a timeout ring (`prop-timeout-ring`) | The envelope flies out behind the steps panel as the crown clicks (**Call sent**). The hand runs as the sweep fills third by third (**Timer runs**). The envelope flies back and is read, the crown clicks and the hand stands at 725 ms (**Reply returns**). The bars light from the fastest in three steps, the red tail last, and the marker drops onto the 95th (**Replies sorted**). The timeout ring lights on the bezel (**Within the timeout**). |
| PEAK | `plate-headroom` | A violet ground; two server pods; a faint ghost of the ridge's footprint; the arrivals as a ridge; the stage; a gold flag; a glass ceiling, the capacity; a dashed gold level line and double arrow; the room field | The pods power up and the ceiling lights (**Pods give capacity**). The ridge rises (**Arrivals plotted**). The flag lands on the summit (**Busiest minute**). The dashed arrow measures the summit against the ceiling (**Peak vs capacity**). The room between them lights (**Room left**). |
| BURN | `plate-candle` | An ember ground with a scale of 28 days; the inside of a brass cup; a wax candle with drips and its wick; the flame's bloom with embers; its flame and halo; the front of the cup; and two props of the library, a failed slip crossed in red (`prop-fail-slip`) and a brass balance with a red token against a stack of gold coins (`prop-balance`) | Beat by beat with the steps. A failed slip falls into the flame and it flares (**Submissions fail**); the balance tips toward the gold and settles (**Against allowed**); the flame blooms and embers rise (**Budget burns**); the candle drains down its scale, its gold marker with it (**Allowance drains**); and a gold frame walks the scale week by week to day 28 (**1× lasts 28 days**). |

#### The picture tells the flow's story

The owner, 2026-11-26: “make sure the main card image has a clear connection to flow in "How it's measured" so that the main image in each card tells a story.”

So a card's picture plays one beat for each step of How it's Measured, and each beat starts as the dot reaches its step. The beat shows that step's own object in the picture's world: Q1's terminal screen shows the step's icon (the funnel, the shield, the dial, the target), and BURN's scene stands the step's object (the crossed slip, the balance, the flame, the candle that drains, the 28-day scale). The picture and the flow meet once where they touch: Q1's parcel flies into the panel beside the step that sends it.

The timing is the cards' own. Every card's flow plays step 1 at 0.1 seconds and reaches each later step 2.65 seconds after the one before (2.95, 5.6, 8.25 and 10.9 seconds), and its panels pop from 13.2 seconds. So the picture's run starts at 0.3 seconds and lasts 13.25 seconds, and beat k starts at `(k − 1) / 5` of it: each step is a fifth of the run. A rig holds 8 joints and 24 keys, so a plate spends its joints on its beats; the white highlight the other plates flash at the start is dropped where a beat needs the joint.

Q1 and BURN came first, on two cards for the owner to try. The owner, 2026-11-26: “Looks great.” The other eight followed the same rule, one agent a card, each making its art under a lock on the shared catalog (`lockf`), so no two makers wrote it at once. Every card holds, and in its renders each beat lands as its step acts.

The ten plates' and two props' 95 layers are 3,900,614 bytes at 1060 × 900 (a prop at its own size), each plate 232 to 544 KB, loaded once per page by its digests. The eight cards' beats added 1,037,416 bytes, most of it in glows (ERR's new art is 210 KB and NOW's lit stores 125 KB); the two props are 20 KB.

#### A picture is its storyboard

The owner, 2026-11-26, on the time a card's picture took to make: “How can we limit that and make it generative?” And then: “Proceed”.

Most of that time was a model writing every coordinate of new art for each card, and looking and fixing. So a card's picture is now data in three parts, and only the first is written for each card:

- **Its storyboard** (`data/storyboards/<card>.json`, held to `contracts/storyboard.draft.schema.json`): for each step of the flow, in order, the picture's joints with keys counted within the beat (0 as the dot reaches the step, 1 as it reaches the next), and the props that stand on the picture for it, each with its box in the picture's own units and when in the beat it enters. No second is written in it.
- **The generator** (`scripts/storyboard.mjs`) makes the rest. The beats' times are the card's own flow: beat k runs from when the dot reaches step k to when it reaches the next; step 1's beat is as long as step 2's and ends as the dot reaches it; the last is as long as the one before. So the picture's run starts as beat 1 does and lasts to the end of the last. From the storyboard it writes the run's keys (key 0 every joint at home, the last every joint where it ends; at most 24), the card's run track's start, the picture's artwork (each face bound to its recipe's layer of that name), and each prop's thing (`beat-<step>-<prop>`) with its tracks: hidden from the start, faded in at its beat (`data/layer.json` `storyboard.fade`) and played, or, for a prop that stands throughout, played at its beat. It refuses steps that are not the flow's, a joint the picture lacks, a value out of range, and a prop outside the picture, under another thing of the card, or crowding the beat's other props.
- **The prop library** (`data/crafted/prop-*.json`, `data/types/prop-*.json`): one object for a kind of step, crafted once and stood on any card's picture by a box. Each carries its own motion, one action or several (an envelope pops into place, flies out, or flies back and is read; a storyboard's prop names which with `action`), so it spends none of the picture's joints or keys. A prop drawn only in vectors needs no recipe. In a card's Spatial view, where the picture stands as one object, a prop stands as a token on its post (`data/layer.json` `storyboard.spatial`), so it marks its moment without taking room of its own. The library: `prop-envelope`, `prop-seal`, `prop-magnifier`, `prop-ledger`, `prop-fail-slip` and `prop-balance`, shared by kind of step; and the props one card's picture needed to light piece by piece, `prop-tally`, `prop-share-bar`, `prop-target`, `prop-bolt`, `prop-28-days`, `prop-cells-glow`, `prop-p95-marker` and `prop-timeout-ring`.

```
node designs/infographic-layer/scripts/storyboard.mjs [<card> ...]          write each picture from its storyboard
node designs/infographic-layer/scripts/storyboard.mjs --check [<card> ...]  write nothing; exit 1 if a picture is not its storyboard's
node designs/infographic-layer/scripts/storyboard.mjs --draft <card>        print a storyboard drafted from the picture's run as it stands
node designs/infographic-layer/scripts/props.mjs <recipe> <prop> --layers <a,b> --box <x,y,w,h> --description "<what>" [--scale <1-4>] [--move]
node designs/infographic-layer/scripts/layers.mjs list|measure <recipe> <layer> ...   a layer's steps, or where its ink stands
node designs/infographic-layer/scripts/layers.mjs split <recipe> <layer> --at <step> --as <name>    the layer's later steps a layer of their own
node designs/infographic-layer/scripts/layers.mjs drop <recipe> <layer> ...           a layer out of its recipe
node designs/infographic-layer/scripts/layers.mjs join <prop> --box <x,y,w,h> --from <recipe>@<x>,<y>;...   one prop of several as they were placed
node designs/infographic-layer/scripts/check.mjs <card> [...]               check only these cards (both views, every theme, their storyboards)
```

The proof: Q1's storyboard makes its approved type and card byte for byte; BURN's makes its approved run key for key, and with its slip and balance moved into props it plays the same, frame for frame. All ten pictures are now their storyboards, and `check.mjs` holds each to it. The eight were drafted from their runs (`--draft`) and each made back key for key; two recipes' layers were renamed to their faces' names, which changed no pixel (`crafted.mjs --check`). A check of named cards takes about 4 seconds; the whole layer's takes about 20.

What a new card's picture takes now: its storyboard, a few dozen lines of JSON with no coordinates of art and no seconds; the props it needs, each crafted once for every card with that kind of step; and its own scene. Its art is recipe data, or made by the tools above; never by a script outside the repository.

#### The gaps closed

The owner, 2026-11-26: “Great job. Let's close the gaps”. The gaps were three: shared objects drawn into each card's own recipe, beats that lit a whole panel at once because a picture holds 8 joints, and art written by throwaway scripts outside the repository.

- **Shared objects are props.** Q3's magnifier and stamp, P95's envelope and a ledger drawn anew at a proper size are the library's `prop-magnifier`, `prop-seal`, `prop-envelope` and `prop-ledger`. Q2 stands the envelope, seal and ledger on its dial at 1, 2 and 3 o'clock, larger than its old coins; Q3 and Q4 share the magnifier; Q2 and Q3 share the seal. Q3's red cross is a layer of its own on the copy (`layers.mjs split`), lit as the copy strikes.
- **Beats light piece by piece.** Props spend none of a picture's joints, so the joints they freed light the pieces: ERR's cells charge one by one; P95's sweep fills in thirds and its bars light in three steps; Q2's spark pops again; Q3's beam fades instead of vanishing. REQ's tally lights row by row and its bar rises slice by slice, and ERR's dial lights week by week, each in a prop with joints of its own.
- **Tools are in the repository.** `layers.mjs` lists, measures, splits, drops and joins recipe layers, every step a later step names numbered again; with `props.mjs` it does every edit the cards' art needed. The two agents who worked on REQ and ERR used only these and direct edits of the JSON.

The ten plates' and 14 props' 114 layers are 3,818,742 bytes at their own sizes, 81,872 bytes fewer than before the gaps closed: what the cards share is made once. Each plate is 230 to 505 KB.

What the micro example leaves for the owner's direction:

- **The values are the reference situation's**, as on the owner's screenshot. Bound in the dashboard, they come from the workspace: a `figure` block lays `@derived/submission-success`, `@derived/slo-gap`, `@derived/on-time` and `@signals/unconfirmed/now` over the cards' faces, as `retail-settlement-stack` does for the numbers poster. The band (good, fair, poor) would pick the number's tone.
- **Textures are VectorCraft's own grain** (the walnut caps, the sand). MaterialCraft's maps (walnut, brushed steel, paper) are the next texture step. Moving each glow into the look as a paint would take the grounds to a few KB, but it needs one token per tone that the theme lay carries.
- **No sparkline yet.** The layer's 2D types draw no series. A card that shows a trend (Q2's late batches, Q4's oldest unresolved batch, the KPIs' charts) needs one part kind added once to the type grammar; `step-chart` draws the idea of a line, not the signal.
- **The icons are the concept, not the reading.** A dial ends full and a battery loses one cell of five whatever the value; the number panel carries the value.
- **A number does not count up digit by digit.** The renderer the layer shares with the app (`src/lib/infographic/draw.js`) draws a face's words as they are; counting them up is a change to that renderer, outside the design surface.

## A presentation slide: traces that open from their buttons

The owner, 2026-11-26, with a reference slide from another company (a hub on a rising arc, six services hanging from it on dotted spokes): “The next thing we want to experiment with is creating presentations like this. We want it to be responsive, so that when I hover over a button (circle), the trace lights up, ready for me to click on it (hand mouse appears).” And, on the first build: “We want that shine, shadows, and the button (circle) should seem like it has a smooth indent for the finger press. We should also be using our own content instead of CureIS.” And then: “when I click on the big button in the middle it should press inward like it's being clicked and then the arrow should spin around it in two rotations.” On trying it: “The arrow doesn't spin when I click the big button”, and once it did: “it should spin counter clockwise. right now it's backwards”.

[Open the slide](http://127.0.0.1:4181/designs/infographic-layer/infographics/sidefx-method) (the design server, design data; not the local proof). `sidefx-method` is data like every infographic here: SideFX at the hub on its stage, the six stages every piece of work moves through (Intent, Contract, Execution, Evidence, Gates, Reviewable output) as buttons on dotted spokes from the arc, four benefits, the seven principles, the copyright line, and one trace for each stage, from the hub's edge to its stop, down the spoke and into the button's tab.

- **A reference gives the layout and the light, never the content.** Every word on the slide is SideFX's own, from the site: the stages, the principles and their In SideFX lines from the method page, the benefits from the home and product pages, the copyright line from the site's name and footer. Its icons are the site's own (`src/views/icons.js`, read by reference into the poster's glyphs as `site-target`, `site-doc`, `site-agent`, `site-receipt`, `site-gate` and `site-check` by `scripts/glyphs.mjs`), its mark the site's (`brandMark`, drawn on the hub), its typeface the site's Inter (`data/metrics/inter.json`, recorded by `scripts/metrics.mjs` from `public/fonts/inter-latin.woff2` and, for the italics, `inter-latin-italic.woff2` with `--italic`, so an italic line is measured as it is drawn). The `sidefx-deck` look lays that typeface and the mark's indigo and gold over the deck look (`spoke-deck`).
- **A trace opens from the thing it ends at** (`time.opens`). The page marks each such thing with the trace it opens (`data-ig-opens`), makes it a button the keyboard reaches and a screen reader names (“Play Intent”, the layer's `openTrace` words), and dims nothing at rest. Hovered or focused, every part on its trace lights (`is-hot`), the spoke's dots march toward the button one period of their own dash at a time (the runtime reads each dotted body's dash into `--ig-march`, so the dots never jump), and the pointer is a hand. Reduced motion stops the march.
- **Each stage button has one shallow white face.** A soft gray inner wall gives way to white across the face, with a narrow lip around the engraved icon. The face casts its shadow onto its colored ring. The deck look sets the lighting, and the button type draws it at every size.
- **A press sinks the button; letting go plays the trace.** A thing whose type declares the layer's `press` action (`flow.press` in `data/layer.json`) plays it while the pointer is down, held at its last key: the face, dish and icon sink to 0.95 into a shaded well and the dish deepens (`dish-deep`). Letting go without a drag plays its pick (the glow and spring) and its trace, the others dimmed to the look's `dim`. Enter does the same from the keyboard.
- **The arrow is one smooth ribbon.** Its pale gray bend brightens toward a white arrowhead. A soft shadow beneath the ribbon distinguishes it from the paper. The hub has a shallow face, a thin lip and a separate cast shadow. VectorCraft exports the arrow and hub as separate layers so the rig can turn the arrow around the pressed plate. [Stage recipe](data/crafted/plate-spoke-stage.json)
- **The hub is one big button** (`spoke-hub`): the stage's arc and disc (its `arc` and `disc` artwork, drawn in its `stage` box), the SideFX mark and name, its lines and rules, all one thing, so one rig moves them. Pressed, the disc sinks and its face dents (`press`); let go, it plays its `click` (the layer's `flow.click`: what a press ended without a drag plays in place of the pick, when a type declares one): it springs back, then the arrow spins twice round it counter-clockwise, the way it points, as the mark's spark runs round its ring. Its arrow and disc lie on the canvas layer, whose artwork takes no pointer, so only the disc's face takes the press. The page marks a thing that sinks under a press as a button of its own (`data-ig-presses`: a hand, the keyboard, its label read out); Enter or Space presses any button and letting go clicks it. The drawing holds the pointer from a press (a drag moves the camera), so the browser gives the release to the drawing, not to the thing under it: the runtime keeps the thing the press began on and clicks that.
- **A slide is its own page.** In Dark the page around it turns dark and the slide stays a near-white page (`spoke-paper`, from the deck's `spoke.paper` colors, which no theme lays over), as a projected slide does, so its words, stage and buttons keep the ground they were drawn for.
- **Seen working**: `look.mjs <id> <dir> --hover <thing>,...` prints each thing's cursor, the trace it opens and the parts lit; `--open <thing>` presses it and prints the trace picked and the parts dimmed; `--hold <thing>` presses and holds it, prints its joints as they stand under the pointer, then lets go and prints them again. `--enter <thing>` does the same with Enter from the keyboard. Every walk uses the browser's own mouse and keys (the driver's `mouse` and `key`), hit-tested and held as a person's are, and says which thing the mouse is over: a walk that fired events straight at the hub passed while the owner's real click did nothing. On this slide all six buttons show a hand and light their trace; held, the face stands at 0.95; let go, the button glows and its trace plays, the 30 parts off it dimmed. The hub held stands at 0.955; let go, the arrow stands at −209° (counter-clockwise) of its two turns 1.2 s later, and Enter does the same.
- **The camera toolbar covers nothing.** Where the toolbar would stand over the drawing framed whole, the runtime lays the drawing out below it (`--ig-band`, measured from the toolbar itself), at any zoom and on every infographic; a film, which puts the toolbar away, keeps the whole frame.
- **Open**: while the arrow spins, its cast shadow turns with it, as baked into the art.

## Thin plates: what the SRE dashboard measures

The owner, 2026-11-26, with another company's reference (a question on a central disc, six buttons round it on bracketed connectors): “Now, create an infographic like this. Make sure the circles (buttons) are thin and have a slight shadow on the surfaces like a thin plate.” Asked what it should say, the owner chose the SRE dashboard's KPIs.

[Open the slide](http://127.0.0.1:4181/designs/infographic-layer/infographics/sre-kpi-plates) (the design server, design data). `sre-kpi-plates` asks “What Does the SRE Dashboard Measure?” on a central plate; the six KPI cards (REQ, ERR, NOW, P95, PEAK, BURN, in the board's order) stand round it as buttons, each named as its card names it and drawn with the app's own icon for it (`src/views/workbench/icons.js`'s sprite, read by reference into the glyphs as `app-check-circle`, `app-hourglass`, `app-funnel`, `app-stopwatch`, `app-gauge` and `app-trend` by `scripts/glyphs.mjs`, a filled dot kept filled).

- **Plate surfaces.** The six buttons and the centre share the same shallow white well. A soft shadow just inside the upper-left wall rolls into white across the face. A narrow lip catches light around its edge. Each button has a continuous sky or navy rim. The contact shadow sits close to the plate while a separate shadow fades across the paper to the lower right. Pressing a button reduces the cast shadow. A highlight travels around the rim when its trace plays.
- **Spatial uses the same plates.** The slide stands in relief. Picking the question plays its rim light for one second. Each KPI plays its press while held and opens its trace on release. Picking uses the painted face at the pointer, including when the board is tilted. The plate look supplies the white paper and both painted shadows. Inactive plates fade toward that paper.
- **The connectors** (`plate-line`, `plate-node`): a line from the centre to a node marked ⊗ on each side, a bracket concentric with the centre to the nodes above and below it, and a line from each node into its plate. Each KPI's trace runs centre, bracket, plate, so hovering a plate lights its own path and pressing it plays it.
- **The look** (`plate-deck`) lays navy, sky and the plates' whites over the SideFX deck look, so it keeps Inter, the slide's own paper in Dark, and the presentation's buttons.
- **Seen working** with the browser's own mouse: every plate shows a hand and lights its path; held, a plate stands at 0.965 with its shadow at 0.35; let go, its ring sweeps and its trace plays, the rest dimmed.

## Glass discs over a band: Intake's four steps

The owner, 2026-11-26, with another company's reference (four columns of one blue band, darkest at the left, a frosted glass disc with a white line icon standing over each column's top edge, a title and a few lines below): “Let's create an infographic using our content and the reference image attached as the texture.”

[Open the slide](http://127.0.0.1:4181/designs/infographic-layer/infographics/intake-glass) (the design server, design data). `intake-glass` is Intake's How it works, word for word from the site (`src/content/pages/intake.json`): the hero's kicker and headline above, the section's line under them, and the four steps, Capture, Triage, Route and Accept, as the band's four columns, each drawn with the site's own icon (`inbox`, `layers`, `route`, `check`, read into the glyphs as `site-*` by `scripts/glyphs.mjs`).

- **The light is the reference's, measured from it.** The columns run #0951A8, #174E84, #436C8E, #659CC1, the band's top corners rounded at its ends. Each column is shaded along its left edge where the one before overlaps it, darkest at the seam and gone within 64 units. The disc stands 40% above the band. Its glass is near white at the top, steel blue through the middle and clear at the foot, so the paper above the band and the column's blue show through it as they do in the reference. A white rim brightens toward the top, and a soft shadow rings the disc outside its edge. The look is `glass-deck` and the types are `glass-stage`, `glass-light`, `glass-port` and `glass-heading`.
- **The order is the flow.** The band darkens from where a request comes in to where it is accepted. A faint dotted line of light runs from a port on the band's left edge through the four discs, behind the glass, so it shows through it. Each stage's trace is the way a request reaches it: Capture is one step, Accept all four.
- **Buttons, as on the other slides.** Hovering a stage shows a hand and lights its way in. Pressing its disc seats it at 0.965 and tightens its shadow. Letting go plays its trace: the column brightens, the disc glows, a highlight runs round the rim, and the stages still ahead dim.
- **A look names its hover glow.** The layer's `flow.hot` names the look token a hovered button and the trace it opens glow in (`motion.hot`, the page's `--ig-hot`). `glass-deck` glows in sky blue. A look without that token keeps the stylesheet's indigo, so every other page draws as it did.
- **Seen working** with the browser's own mouse: every stage shows a hand and lights its way in (Triage 9 parts, Accept 17). Held, Accept's disc stands at 0.97 with its shadow at 0.35. Let go, its trace plays. Capture opened leaves the 12 parts ahead of it dimmed.

## An architecture poster: the SRE dashboard and the platform it watches

The owner, 2026-11-26, with another company's architecture poster (a security monitoring service on the left, a customer's environment on the right, data connectors, a log workspace, alerts, a managed-service panel and a table of alert rules): “using our content and the reference image/texture attached, let's create an infographic that leverages the icons we have. If any of the icons in the reference image are not in our catalog, please add them and ensure they are high fidelity.”

[Open the poster](http://127.0.0.1:4181/designs/infographic-layer/infographics/sre-settlement-architecture) (the design server, design data). `sre-settlement-architecture` puts the SRE dashboard where the reference has its monitoring service and the retail settlement platform where it has the customer's environment. Every word is our own.

| The reference's | Ours, and where it is read |
|---|---|
| Four analysis tiles | The dashboard's four business questions (the `sre-*-card` infographics) |
| Built-in data connectors | Signals the platform gives: the SRE dashboard's tiles |
| Non-Microsoft connectors | The stack the default situation chose (`designs/workspace-layer` `retail-settlement-stack` decisions) |
| Custom connectors' logos | The case's candidate providers, by their own marks (`data/ecosystem.json`) |
| Log workspace, its logs and its tiles | Evidence and signals: one batch's path (the case study), its sampling and retention (the telemetry decision, the retention input, the data-protection invariant), the dashboard's five blocks |
| Alerts, UEBA, threat hunting | KPIs against the objective and capacity, the case's three roles, its six scenarios |
| The managed-service panel | SideFX: its Insights, its Method and its four promises (the site) |
| Alert rules | The dashboard's ten rules, each card's formula and kind |
| Core infrastructure and the clinical system | The platform as chosen (gateway, Cloud Run, partner calls, OpenTelemetry collector, Cloud SQL, Cloud Storage, delivery) and the retail settlement world (120 stores at closing, batch, claim, partner, reconciliation, status view, confirmations, ledger) |
| Private links, SOC, monitoring tools | Signals, evidence and the batch path crossing over; the operations desk; the SRE dashboard |

- **The light is the reference's, measured from it** (the `arch-poster` look): grey regions split by white, panels from #48A8E8 to #156193, darker inner panels, pale boxes with dotted rims, a #0070C0 bus and a red one, and a table headed in #0070C0. The types are one kit for any architecture poster (`arch-*`: region, panel, inner panel, cell, tile, icon, mark, box, callout, pill, note, bar, row, bus, badge, brand, title, credit, and the line and dashed line). Each has a rig.
- **Eight traces, each opening from where it ends.** The platform's signals, the evidence kept, each batch's path, the dashboard's view, the desk's investigation, the team's questions, SideFX's contracts and the evidence coming back. Six components feed the platform's bus at once, and eight feed the retail one, so each of those steps forks and rejoins.
- **Icons the reference had and the catalog did not, now in it.** There are 49 of them, drawn as our own line icons in the app's style, each looked at large and at 34 px before it joined the look:
  - Network and perimeter: firewall, load balancer, VPN, VPN gateway, WAF, DNS, private link, web server, domain controller, intranet, event hub, log collector, interface engine, virtual app, printer.
  - Security and identity: threat intelligence, watchlist, anomaly, directory, shield lock, identity shield, cloud cog, endpoint shield, EDR, DLP, MFA, PAM, vulnerability scan, threat hunt, forensics, third-party risk.
  - Operations: log workspace, agents console, usage donut, dashboard bars, heartbeat, cloud search, UEBA, SOAR, deploy tools, SOC, monitor dashboard, report chart, health, lighthouse, auditor, investigate, incident, automation flow.

  The vendors' own logos (Microsoft's, Epic's, the connector companies') are not ours and were not copied. 46 more of the app's own icons are read into the look as `app-*`, 52 in all.
- **The glyph tool** (`scripts/glyphs.mjs`) now takes drafts:
  - `--sheet <dir> [stroke] --from <drafts.json> [--with a,b]` draws glyphs not yet in the look beside ones that are.
  - `--add <drawn.json>` adds looked-at glyphs to the look, each one's ink measured, and refuses a name it already has.
  - A computed glyph with no line yet is added after the last glyph.
  - The app's icons are read with their ellipses: the database icon had lost its top.
- **Seen working** with the browser's own mouse: the SRE dashboard and the Retention panel each show a hand and light their way in. Pressing the dashboard plays its view, two dots in step, the 64 parts off it dimmed.

## A service screen: the SRE dashboard's quotas and limits, in a cloud console

The owner, 2026-11-26, with another company's reference (a saved Google Cloud console *APIs & Services* page, its dark surface: a header with a disable button, a service summary, a Metrics | Quotas & System Limits | Credentials | Cost tab strip, three stat cards, a filter bar and a quota table with usage bars): "In the design surface, let's create a UI design with this texture."

[Open the screen](http://127.0.0.1:4181/designs/infographic-layer/infographics/sre-quota-console) (the design server, design data). `sre-quota-console` puts the retail settlement platform where the reference has its API and the SRE dashboard where it has the quotas. Every word is our own.

| The reference's | Ours |
|---|---|
| The API and its project | The retail settlement platform, `settlement.sidefx.app`, as `sidefx` |
| Service name, Type, Status | `settlement.sidefx.app`, *Estate capability*, *Enabled* |
| Disable API | *Pause service* |
| Documentation, Explore, Support | *View docs*, *Open in Spatial*, *Maintenance & support* |
| Metrics, Quotas & System Limits, Credentials, Cost | Signals, **Quotas & limits**, Providers, Evidence |
| The three stat cards | Burn rate (1.02×), Headroom at peak (94%), All quotas & limits (12) |
| Manage alert policies | *Manage alert policies* |
| The quota table's rows | The SRE dashboard's signals and limits: submissions now, store count, partner reply p95, headroom at peak, burn rate, and the platform's batch, retention, evidence and recovery limits — each with its type, dimension chip, value, green usage bar, percentage and current use |

- **The surface is the reference's, measured from it** (the `console` look, dark): a flat slate ground, panels and rows a step lighter, hairline borders, pill buttons and chips, an indigo active tab and button, green usage bars — no gradient, glass or grain. It is set in Inter, and its icons are the app's own (`app-lock`, `site-doc`, `app-globe`, `app-user`, `app-alert`, `app-funnel`, `app-layers`, `app-trend`), read by reference.
- **The kit, for any console screen, all data.** Eight types (`console-*`): `console-title` (back arrow, breadcrumb and name), `console-button` (a pill, filled or outlined), `console-tab` (a label with an active underline), `console-field` (a label over its value), `console-stat` (a card), `console-filter` (a funnel, label, placeholder and list), `console-thead` and `console-row` (the table's head and its rows). A row's usage bar is data: its track is a line and its green fill a named box the row declares (`boxes.fill`), and its dimension chip a named box too (`boxes.chip`), so the length of every bar and the width of every chip come from the data, never from code. No row is drawn twice: the type holds the columns, the data holds each row.
- **A row's adjustable column** shows *Yes* only where a thing says it (a row with the `adj` face); the chart and the menu stand on every row. The checkbox is part of the row's own shape.
- **Held, and seen.** `check.mjs` holds it like any infographic: its contract, every token, every word inside its box, its Spatial view (the scene layer's checks), and the page in both themes. It has no traces yet, so it opens at rest, whole: the surface and the table as the reference stands them.

**What it leaves for the owner's direction.** A row's percentages are the reference situation's, and the values are illustrative, not bound to the workspace's signals (a `figure` block would lay `@derived/*` over the rows, as the numbers poster does). There is no filter behavior, no tab switching and no row selection yet — the reference's chrome is drawn, not wired. A hover glow and a trace that reads the table top to bottom are the next step.

## A slide in Spatial: standing up, at parity with its Flat drawing

The owner, 2026-11-27, on the KPI plates and Intake glass slides laid flat on the floor in Spatial: “These are supposed to be standing up … not lying down flat. That doesn't make any sense.” And: “they need to look the same as the 2D, with the same responsiveness.” “The 3D spatial should not look flatter than the 2D … The shadows need parity, as well as the text.” “No need for extra labels outside of the plates.” “and texture needs to be at parity with the 2D version.” So a slide in Spatial is held to its Flat drawing, part for part:

- **It stands.** An infographic that says `"spatial": {"stand": "upright"}` stands as a page on the floor (`data/layer.json` spatial `stands.upright`: a SolidCraft board, `solidcraft-slide-board`, and where it stands). `scripts/spatial.mjs` places every thing on the page where the Flat layout has it, facing the viewer; its links run along the page (the scene layer's `page` route); the scene and its shots open on the page's face.
- **Its parts are SolidCraft solids, as deep as the Flat drawing draws them.** The KPI plates (`solidcraft-sre-plates`: a dish with a real inner wall, a rolled lip, a navy or sky rim, the app's icon raised), the centre plate and nodes (`solidcraft-sre-hub`), Intake's columns, glass discs and port (`solidcraft-intake-glass`). Each plate stands off the page on a hidden post, so the key light from the upper left casts its soft shadow to the lower right, as the Flat drawing's cast shadow falls.
- **Its words are the Flat drawing's.** Each 2D face that holds words prints on the 3D face of the same name, in the 2D type's own size, weight and ink (a print with no ground); a slide's header prints on the page's head face. No label floats over it: a label shows only while the keyboard is on its part (the scene's `labels: "focus"`).
- **Its colours are its look's.** A look colours Spatial's palette names from its own tokens (`spatial.palette`: the plates' navy connectors and dots, their hover glow); a standing slide draws its connectors solid, with no arrowheads (`stands.upright.edges`); light is mapped by a neutral tone map so a white page stays white and a navy stays navy (the scene layer's `solid.light.tone`).
- **It responds as the Flat drawing does.** At rest nothing is dimmed. The pointer over a button lights its trace (its parts glow at the rim in the look's hover colour, its connectors in that colour) and turns to a hand; a press sinks it; letting go springs it back and opens its trace through the page (`sl-open`), so the chips, both views and the clock follow it, and the parts off it fade toward the page as Flat fades them toward its paper. Every thing that ends a trace opens it (`opens`).
- **Seen working** with the browser's own mouse: `look.mjs <id> <dir> --spatial-open <thing>` moves onto the thing on the canvas until the scene says the pointer is over a button, holds it, and lets it go. On both slides the pointer is a hand over every button, and letting go opens its trace (BURN: Burn rate; Accept: Accept, all four stages lit on the way in).

**Open:** the camera toolbar covers the top of the page in the opening view (the Flat drawing lays itself out below its toolbar); a bracket runs as straight segments where the Flat drawing curves it; with no WebGL the Canvas painter, which draws far to near, misorders a standing page and its plates.

## An infographic in relief: its Spatial view made from its own Flat drawing

The owner, 2026-11-27: “Is there a way that we can programmatically generate the 3D-spatial parity counterpart from the 2D infographic? Right now, most of the 3D spatials are totally off and don't align with the 2D infographic.” And, of the error budget card: “Let's start with this one.” So an infographic can stand in Spatial as its own Flat drawing, made from it, and the two cannot disagree:

- **One line turns it on.** An infographic that says `"spatial": {"stand": "relief"}` (the error budget card, `sre-budget-card`) stands in relief, and `scripts/relief.mjs` makes everything else from the infographic's own data. Nothing is written for it. For a review, `?stand=relief` on any infographic's page (and `look.mjs --stand relief`) stands it in relief without changing its data.
- **Its stand is made to its shape.** The board (`data/layer.json` spatial `stands.relief.board`: the slide board's model) has its page stretched to the drawing's shape, and its feet kept in proportion at the page's width, so a card, a wide poster and a tall one each stand on feet that look like feet.
- **Every part the renderer draws stands where it paints it.** Each thing's parts in each layer are cut into pieces: a run of parts of one kind on one joint of its type's rig. Each piece is drawn alone by the renderer itself (`drawSvg`), so its words, glyphs, paints, textures, artwork and effects are the Flat drawing's own. The runtime draws it once into an image cut to its outline, with the page's own fonts and the artwork held inside it, and stands it on a square facing the viewer.
- **Each piece stands as deep as its kind, in front of what it covers.** A shape is a 3 mm slab, a detail on its own thing's face 1 mm, artwork a sheet, words and lines a print, a glow a film (`stands.relief.depth`, in canvas units, one to a millimetre). A piece rests on the highest piece painted before it that it covers, measured where its geometry stands (a path by its own outline, a ring by its four edges), so what the Flat drawing paints over stands in front. From an angle a slab shows its side, a shade darker.
- **The light casts the Flat drawing's shadows.** A part whose effect paints the shadow it casts (`effects.json` `casts`: drop, cast) is drawn without that effect, and a part that is itself a painted shadow (a type's `casts`: the feature panel's shade) is left out. The key light comes from above and in front, the way the painted shadows fall (`stands.relief.light`); a shadow grows softer the farther what casts it stands, and only what stands clear of a surface shades it, so a print's words cast nothing, as on the Flat drawing. A look on opaque paper can set `spatial.drawingShadow` to zero to keep the shadows its SVG paints and fade inactive ink toward the paper, as the SideFX Method slide does. Where no shadow falls a piece shows exactly its Flat pixels: the light paints no shading of its own on it.
- **Its links are drawn as the Flat drawing draws them.** A link's own parts (its line, glow, head) stand as a thing of their own, dimmed with its trace; its dots ride its own route in front of what the route passes over.
- **It moves as the Flat drawing moves.** Each piece rides its 2D joint: a slide along the page, a turn about the page's normal at its pivot, a growth about its pivot, a light (how much it shows), on the same keys with the same easing (the scene layer's `ease: "smooth"`). Rotation keys keep their full travel across multiple turns, including the four turns of the business-question deadline clocks. Every tween a thing or link plays in Flat plays on it in relief, on the scene layer's `tween` channels: show (it fades in), rise (it rises into its place) and draw (a link is drawn in along its own route, as the Flat drawing's mask draws it). A part off the picked trace shows less of itself, as Flat dims it. Both views play one clock, so at every moment the relief shows what the Flat view shows.
- **Its buttons use the Flat drawing’s actions.** Holding a button with the pointer, Enter or Space plays its press action. Releasing it plays its click or pick action and opens its trace when it has one. Each button finishes its own action even if another is clicked. On the SideFX Method slide, the center dents and the arrow turns twice. Hovering or focusing a stage lights its trace and moves its dotted spoke with the same color, blur and timing as Flat. Dragging the camera cancels the press. In All at once mode the same buttons light the same traces while every flow keeps its shared clock.
- **Its words change as the Flat drawing's do.** A piece that shows a face a print track changes names that face (its `words`); when the track prints, the piece is drawn again with those words set where the Flat drawing sets them (every element its renderer marks as that face's words: `stands.relief.faces`), each set of words drawn once, ahead for the words the scene prints. The piece is drawn wide enough for the widest of them.
- **It stays sharp at any size.** Each piece is mipmapped and filtered along a slant, so a thin dashed outline or a small word holds together when the figure is small or the page is turned.
- **Seen working:** `look.mjs sre-budget-card <dir> <seconds> --spatial <ms>` beside the same moment in Flat (the arrow strikes the objective, the bolt, the 28-day dial, the cells that are left), light and dark; `--press spatial,wait,tilted,zoom-in` shows the relief from an angle. With `--stand relief`: `jdbc-distributed-effects` at 0.7, 1.08 and 1.6 s (its structure rising and fading in, its links drawn in part-way along their routes, the off-trace cards dimmed), and `change-facility` on its Canary and Correct traces (its gate and status words as printed: "Hold: regression in A1", "Expansion held. Exposure contained.", "Live in all cells. Outcomes held."). `node designs/infographic-layer/scripts/relief.mjs <id> ... [--stand relief] [--brief]` prints every piece (its thing, layer, joint, kind, box and depth), or only how many and how deep, and what the scene layer's checks find.

**Cost:** the page carries nothing more. Its Spatial view asks once for its pieces (`reliefs/<id>.json`, built when asked for: 162 SVGs, 179 KB, for the card; 556 for `change-facility`), draws them six at a time, and keeps each one cut to its outline (at most 37 M pixels drawn before cutting for the card, 49 M for the poster), each set of printed words drawn once.

## Architectural sovereignty: a neon poster whose every object stands alone

The owner, 2026-11-28, with the poster *Architectural sovereignty is becoming an enterprise requirement* (`Architectural Sovereignty.png` at the design's root): “In the infographics layer, let's leverage the craft suite and create an infographic for this poster. We also need each of the objects in this poster to have their own artwork generated so that I can use the objects independently in other posters.”

[Open the poster](http://127.0.0.1:4181/designs/infographic-layer/infographics/architectural-sovereignty) and [its objects](http://127.0.0.1:4181/designs/infographic-layer/infographics/architectural-sovereignty-objects) (the design server, design data). `architectural-sovereignty` is the example recreated as data at twice its size (2228 × 2796, every box the example's position doubled), its words the poster's own. One misspelling is corrected: “Covern the capability” reads “Govern the capability”.

**Every object is a prop of its own.** Each is a VectorCraft recipe (`data/crafted/prop-<name>.json`) whose named layers are its moving parts, and a 2D type (`data/types/prop-<name>.json`) whose `run` acts out what it means. Any poster places one with a box and its layers' assets, as the SRE cards place the prop library's envelope and seal:

| Group | Props | What each acts out |
|---|---|---|
| Space | `prop-starfield`, `prop-planet`, `prop-satellite`, `prop-earth-horizon`, `prop-world-map` | the brighter stars twinkle; the planet's lit limb breathes and its orbit glows; the satellite drifts along its arc; dawn brightens on Earth's limb and the arc above it lights (each of its three layers optional, so the arc stands alone); red points pulse on the map |
| Sources | `prop-code-tile`, `prop-agent-tile`, `prop-arm-tile`, `prop-churn-tile` | the brackets spring; the robot nods and blinks; the arm swings; the churn arrows turn a full circle |
| Meaning | `prop-shield-check`, `prop-brain`, `prop-layers`, `prop-gear-shield`, `prop-globe`, `prop-cube` | the check pops into the shield; the brain pulses as its circuit nodes light; the top provider plate lifts away and a new one drops into its slot; the gear turns; a wave leaves the globe; the cube lifts and brightens |
| Signals | `prop-medallion`, `prop-broken-link`, `prop-flask`, `prop-ai-chip`, `prop-robot-arm`, `prop-conveyor` | the medallion's rim flares; the chain's halves spring apart as the red cut pops; the flask's liquid glows; the chip's glow pulses and its traces light; the arm reaches down, grips and lifts (its upper arm jointed to its lower); the boxes ride the belt one slot |
| Threats | `prop-terminal`, `prop-warning`, `prop-server`, `prop-hacker` | the cursor blinks and the prompt sends; the triangle shakes and its mark flashes; the lamps blink as work lands; the intruder's eyes ignite |

An object needed in more than one colour is drawn once per tone at the same spot, a layer each, and the poster binds the one it wants: the cube in cyan and violet, the layers and globe in violet or orange and cyan, the medallion in cyan, violet, blue and red. The medallion holds nothing: what stands in it is another object (the flask, the cube, the intruder) or a product's own mark (OpenAI's, `mark-openai-white` from the ecosystem catalog, by reference).

**The objects page** (`architectural-sovereignty-objects`) stands each of the 25 alone in its own cell at its document's proportions, named, playing its run in turn; picking one plays it again. It is written by `scripts/kit.mjs` from any poster that places props:

```
node designs/infographic-layer/scripts/kit.mjs <infographic-id>          the poster's objects page, data/infographics/<id>-objects.json
node designs/infographic-layer/scripts/neon-props.mjs [<dir>]            the 25 neon props' recipes, into data/crafted (or <dir>, as drafts)
```

**The poster's kit, for any neon poster: one look and seventeen types, all data.**
- `sovereignty-poster` lays SideFX's Inter, a cyan dot and its own `neon` tokens over `midnight-poster`: tones (cyan, violet, teal, orange, red, sky, white: each an edge, a glow, a light, an ink and a wash), glass, radii and fifteen type styles measured from the example. Its tokens are its own, so no theme lays over them: the poster is its own dark page in Light, as a projected slide keeps its paper.
- Words: `neon-text` (set left), `neon-text-end` (set right, the aside), `neon-text-center` (the statement), `neon-headline` (the deck line, its light running cyan to violet), `neon-banner` (the closing line in tracked capitals over a streak of light). Each glows in its own ink as a flow reaches it.
- Surfaces: `neon-panel` (dark glass edged in its tone's light), `neon-card` (washed with its tone from the top), `neon-badge` (a card's number), `neon-arrow-ring` (the takeaway's arrow, which nudges forward), `neon-rule`.
- Wires: `neon-wire-cyan`, `-violet`, `-teal`, `-orange` (a source into the durable thing), `neon-arrow`, `neon-dots-cyan`, `neon-dots-red`. A link takes no tone, so each colour is a type of its own.

**Five traces, 25.5 seconds**, each holding its part of the poster in frame:
- **The durable thing**: the four sources' dots set out at once and join at the durable thing, then go down to durable capability meaning and along the strip to portable projection, the aside lighting line by line.
- **Signal 1**: from OpenAI's mark the dot reaches the link, which breaks, then the coding environment's cube; the takeaway lights.
- **Signal 2**: the lab reaches the chip, then the dot splits to the arm and the line, and both act.
- **Signal 3**: the terminal reaches the warning, then the dot splits to the server and the intruder.
- **The SideFX implication**: own the meaning, swap providers, project anywhere; the banner's streak flares.

The stars, the planet and the satellite play under every trace. Spatial stands the poster in relief (`"spatial": {"stand": "relief"}`), made from its own Flat drawing.

**As a world.** The poster also stands as a 3D world of the scene layer, `sovereignty-world`. Its sources, core, providers, gate, globe and three signals are 3D objects on a deck in space, wearing these props' art. Its chapters and two choices play out what binding to the meaning, and governing the effect, change ([the scene layer](../scene-layer/README.md#architectural-sovereignty-as-a-world)).

**How the objects were made.** Five makers worked at once from one brief: the anchor recipe, the tones, crops of their part of the example, and the rules above. Each previewed its recipe on the poster's ground with `crafted.mjs --preview <dir> --ground <color>`, looked, and fixed it. Their generators are one repository tool now, `scripts/neon-props.mjs`, which writes the 25 recipes as kept. A gradient stop's opacity of 1 or less is a fraction to VectorCraft and above 1 a percent, so a haze written in percents (16, 9.6, 3.5, 0.96) drew its 0.96 nearly opaque, a hard ring: the star field's haze is written in fractions.

**Where it departs from the example, and why.**
- **The planet** is illustrated, not photographed: gradients, blurred rust and craters under a terminator, its limb lit. It stands whole inside the page at a radius of 285 against the example's 376, which the page edge cuts, because a thing standing outside the canvas is refused.
- **Card 2's chip** is drawn smaller than the example's so its traces reach the lab's medallion and the arm inside the card.
- **Light** shows the same dark page: neon on white would need its own art.

**What it costs.**

| Piece | Size |
|---|---|
| The poster's JSON | 26.5 KB |
| The objects page's JSON | 23.3 KB |
| The 25 recipes | 347 KB |
| The 25 prop types | 48.5 KB |
| The 17 kit types and the look | 27.4 KB |
| The 63 layer PNGs, by digest, cached once | 2.04 MB (the planet 350 KB, the star field 285 KB, a tile 39 to 52 KB) |
| The poster's page | 386 KB, plus its artwork; its relief pieces 315 KB when Spatial is shown |
| The objects page | 183 KB |

Making all 25 recipes takes about 28 seconds. There are no estate reads or runs.

## Enterprise bottleneck: the neon kit again, and icons that exist once

The owner, 2026-11-28, with the poster *AI is creating a new enterprise bottleneck* (`Enterprise Bottleneck.png` at the design's root): “Let's create an infographic poster out of this. Also, generate individual visual objects (if not already in inventory) that we can leverage to create world simulations and other posters out of them.”

[Open the poster](http://127.0.0.1:4181/designs/infographic-layer/infographics/enterprise-bottleneck) and [its objects](http://127.0.0.1:4181/designs/infographic-layer/infographics/enterprise-bottleneck-objects) (the design server, design data). `enterprise-bottleneck` is the example as data at twice its size (2228 × 2800, every box the example's position doubled, every type size fitted to the example's words with `measure.mjs --fit`), its words the poster's own.

**What it reuses.** The sovereignty poster's kit: `neon-text`, `-center`, `neon-headline`, `neon-panel`, `neon-card`, `neon-badge`, `neon-rule`, `neon-arrow`, `stack-logo` and `flow-path`. Its look, `bottleneck-poster`, is drawn over `sovereignty-poster` and adds only what this example has: pink (data, blocked), amber (redacted), a dim `frost` for glass that holds without glowing (governance's intent tiles, the key), four radii and its own type scale.

**Icons exist once.** Every icon on the poster is a glyph of the poster glyph library (`data/looks/poster-icons.json`, 24-unit outlines). Eight were missing and are drawn in `scripts/glyphs.mjs`: `robot`, `code`, `workflow-tree`, `plug` (drawn upright, then turned 45°), `wrench` (its outline computed from a head, a jaw and a handle), `crosshair`, `bars-rise` and `people`; database, layers, globe and shield-lock were there already. So any poster can draw them as 2D icons. `scripts/neon-glyphs.mjs` then makes each one a VectorCraft prop from the library's shapes: every stroke in its tone's light with its tone's glow, the shapes grouped into faces (the parts the rig moves), each face drawn once per tone at the same spot as a layer `<tone>-<face>`. A new glyph prop is a row of its table, and a new tone is a word in that row.

| Prop | Glyph | Tones | What its run acts out |
|---|---|---|---|
| `prop-neon-robot` | robot | cyan | the head nods, the eyes blink: an agent looks up to act |
| `prop-neon-code` | code | violet, white, cyan | the brackets spring, the slash flashes: code is written |
| `prop-neon-workflow` | workflow-tree | violet | the branches light, the three boxes pop: work fans out |
| `prop-neon-plug` | plug | orange | it draws back and pushes home along its diagonal: a connection made |
| `prop-neon-database` | app-database | pink, white | the band fills with light, the drum brightens: data written |
| `prop-neon-wrench` | wrench | teal, white | it turns about its jaw: a tool used |
| `prop-neon-crosshair` | crosshair | white | the ticks turn into line, the ring closes in: a scope takes aim |
| `prop-neon-bars` | bars-rise | cyan | the bars grow, the arrow lights: growth |
| `prop-neon-people` | people | violet | the person steps forward, the two beside swell: agency multiplies |
| `prop-neon-shield-lock` | shield-lock | teal | the lock lifts and drops home, the shield lights: a control holds |
| `prop-neon-layers` | app-layers | cyan | the top plate lifts and settles: a capability joins the estate |
| `prop-neon-globe` | app-globe | cyan | the globe lights, its meridian swings: projected anywhere |

**The bottleneck is a prop too.** `prop-funnel` (`scripts/neon-funnel.mjs`, seeded) is a wireframe glass funnel on its side. Its `glass` holds the flare, the mouth's rim, nine rings, the lengthwise lines and the tube. The `swarm` is 125 dots in five tones, denser and smaller toward the neck. The `crowd` is 24 dots jammed at the neck, and the `stream` is 9 dots in single file 48 apart. Its run drifts the swarm in, presses the crowd and marches the stream one dot along. It loops under every trace.

**The kit gains five types and eight wires.**
- `neon-ring` is an outcome's terminal: a ring of light round dark glass, which swells and flares as a flow lands.
- `neon-dot` is a key's marker.
- `neon-caps` is the closing line in tracked capitals with no streak under it. The tracking and gap come from the look's `caps` style.
- `neon-ribbon-cyan`, `-violet`, `-orange`, `-pink` and `-teal` are three fine strands as one ribbon: an outer line, a dark gap and a core, stroked over each other, with no arrowhead.
- `neon-redact-orange`, `-pink` and `-teal` are the same ribbon for its first 170 units, then a dashed line: work let through constrained or blocked.

**The cards carry each company's own mark.** Harness's, Cisco's and Operant AI's are made white for the dark ground and kept with the company stacks' marks (`data/marks/company-stacks.json`, set `data/stack`): the layer allows four PhotoCraft sets, and a fifth would pass that bound. The example draws Harness as an “h” and Operant AI as a shield, but neither is that company's mark, so the poster shows the real ones: Harness's four-petalled diamond (SVG Logos, CC0) and Operant AI's brush-stroke circle (its own site's icon file). Cisco's comes from Simple Icons 16.37.0.

**Six traces, 25.8 seconds**, each holding its part of the poster in frame:
- **Governance**: six dots set out at once from the six kinds of creation and land in governance. Its intent icons act in turn (scope, code, tool, data), then six dots go on to the six outcomes, whose rings flare, and the key's markers pulse.
- **The bottleneck**: a dot rides the funnel from its mouth through the tube to *Legacy code management and governance constraints*.
- **Harness**, **Cisco** and **Operant AI**: each card's dot goes from the company's mark to its sign (rising bars, a workforce, a lock in a shield), and the card's takeaway glows.
- **The SideFX opportunity**: preserve the meaning, then the managed estate, then project anywhere, and the closing line glows.

Spatial stands the poster in relief, made from its own Flat drawing.

**Three things the renderer holds, learned here.**
- A route's corners are quarter circles, so a wire's S is drawn with square corners: out, across and on, rounded by the link's radius. A diagonal middle bulges into a loop.
- Tracking spaces letters only when a face's words stand one after another (`separator`), so a tracked line gives its words as a list, as the sovereignty banner does.
- A joint's slide is in canvas units. The funnel's march of 96 is one dot where it stands at twice its document's size (1800 × 500). A poster that places it at another size moves the dot part of the way, as the conveyor's ride does.

**The objects page** is written by `scripts/kit.mjs enterprise-bottleneck`. When an object's id and tone count are wider than its cell, measured in the poster's own face, the tones go on a line of their own. The sovereignty page comes out the same as before.

**What it costs.**

| Piece | Size |
|---|---|
| The poster's JSON | 27.6 KB |
| The objects page's JSON | 12.7 KB |
| The 13 recipes | 90.3 KB (the 12 glyph props 44 KB, the funnel 46 KB) |
| The 13 prop types | 18 KB |
| The 5 kit types, 8 wires and the look | 16.1 KB |
| The 34 layer PNGs, by digest, cached once | 1.18 MB (the funnel 594 KB, a glyph layer 6 to 36 KB) |
| The 3 marks: 6 tiles and their vectors | 104 KB of tiles; 264 KB of vectors, 242 KB of it Operant AI's brush stroke, kept black and white |

Making the 13 props takes about 6 seconds, and the poster's check about 2. There are no estate reads or runs.

## Model agnostic: any agent, one product

The owner, 2026-11-28: “Let's create an infographic using neo graphics/visualization that illustrates how to use claude (anthropic), codex (openai), qwen (open weight models, opencode), etc., and remain agnostic while building advanced, high fidelity, and stable UI/UX capabilities in your application leveraging foundational invariants. … This is how to build applications and features at scale without degrading the product.” And: “We need advanced animation as well”.

[Open the poster](http://127.0.0.1:4181/designs/infographic-layer/infographics/model-agnostic) (the design server, design data). `model-agnostic` is drawn in the neon kit (the bottleneck poster's look and types) at 2228 × 2800. There is no example to recreate, so every box is its own. Its words say only what the repository says: the working rules are written for any coding agent (AGENTS.md); a model's output is made in an agent loop and held to its contract ([authoring-flight-foundation.md 5.1](../../docs/authoring-flight-foundation.md#51-model-output-that-must-hold-a-contract-is-made-in-an-agent-loop)); and building a scene writes data, never code ([contract-driven-spatial.md](../../docs/contract-driven-spatial.md#a-scene-is-data-building-one-writes-no-code)).

**What it says, top to bottom.**
- **Any agent, one product.** Six agents ribbon into one panel of foundational invariants: Claude Code, Codex, OpenCode, Qwen, Gemini CLI, and the next one (the kit's robot on a dotted line, since it has no mark yet). The invariants are JSON contracts, one engine, one rig grammar and one clock. Six products ribbon out of the panel: infographics, Spatial scenes, films, workbench views, Learning Studio courses and posters.
- **The agent loop.** The contract gate: answers of every colour and size drift in, some bounce back as findings, a scan runs down the glass, and identical answers leave in even lanes. Beside it: “Models write data, never code.”
- **Three cards.** Swap the model, scale by data, and stable by construction.
- **Scale without degrading.** Write each rule in the repo for every agent, pin what it draws as a contract, and prove it by using it.

**What is new. All of it is data, and all of it is reusable.**
- **Five marks**, in the company-stacks set (LobeHub Icons 1.102.0, pinned like the set's others): `claude-code`, `codex`, `opencode` (drawn white for the dark ground), `qwen` and `gemini-cli`.
- **Two glyphs** in the poster glyph library, each looked at on a contact sheet (`glyphs.mjs --sheet … --from`) before `--add`: `braces` (a JSON document's braces round three fields) and `rig-arm` (an arm jointed at its shoulder and elbow).
- **Six neon glyph props**, rows of `scripts/neon-glyphs.mjs`, each with its own run:

| Prop | Glyph | Tones | What its run acts out |
|---|---|---|---|
| `prop-neon-braces` | braces | white, cyan, violet | the braces open, the fields light, the braces snap shut: a document held to its contract |
| `prop-neon-cog` | cog | white | the cog turns one tooth and its hub lights, so a loop turns it without end: one engine |
| `prop-neon-rig` | rig-arm | white | the arm swings at the shoulder and the forearm bends on it (a parented joint): one rig grammar |
| `prop-neon-clock` | app-clock | white | the hands sweep once round: one clock |
| `prop-neon-checklist` | app-checklist | cyan, white | the ticks pop and the lines light: a rule written down |
| `prop-neon-eye` | app-eye | cyan | the eye lights and looks across: proving it by using it |

- **The contract gate**, two props in one box, both written by `scripts/neon-gate.mjs` (seeded, beside the funnel's generator) and placed at twice their 820 × 220 document.
  - **`prop-contract-gate`** has four layers, each a moving part. The `glass` holds the five currents, a slab with depth and a schema etched in it, the lanes and the landing bar. The `returns` are four findings on arcs back off the glass. The `scan` is the line that runs down the glass. The `stream` is identical dots in three lanes, 40 apart. Its run, 2.4 s, moves them together: the scan runs down and goes out, the findings slide back and fade, and the lanes march one dot (80 canvas units), so a loop never shows a seam.
  - **`prop-answer-wave`** is the answers themselves: four layers (`w1` to `w4`) of 38 dots each, of every colour and size, along the currents. The poster places one thing per layer. The run, 2.4 s, glides a wave 120 canvas units toward the glass, bobbing as it goes, fading in at the start and out at the glass. The owner, 2026-11-28, on the first draft, whose answers only drifted a little: “These objects need to be moving around continuously”. A joint eases between its keys, so a single layer looping its glide would stall at every restart. The four waves start 0.6 s apart instead, a quarter of the run, so some answers are always mid-glide and the stream never stops. A track with no trace starts within the opening (2.21 s here).

**The motion.**
- **Its own opening.** The header comes first, then the panels and cards. Then every object rises in reading order, the ribbons draw along their routes, and the labels show.
- **It plays every flow at once, on a 4.8 s loop** (`time.together`, `loop`, `autoplay`): agents to invariants to products, left to right, every 4.8 s, the gate's dot and the cards' and method's beside it, under a still camera. The owner, 2026-11-28: “We need to keep that flow going from left to right between the agent models and product. Something like every 5 seconds.” The cycle is the longest flow, so the agents' and the loop's rests are set to make both exactly 4.8 s. Every looping action's length divides it (the pulses, the gate and the waves 2.4 s, the cog 1.6 s), so nothing jumps when the cycle starts again. One at a time is still the page's switch.
- **Under every flow,** the six agents pulse in a roll call down their column. Each mark springs (the robot nods and blinks) and its name glows, 0.4 s after the one above, every 2.4 s, without end. The answers stream in four staggered waves, and the gate and the engine's cog loop. The owner, 2026-11-28: “The most important aspects is that the 5/6 agent model animations needs to continue to cycle.” The roll call is a `pulse` action added to three kit types (`stack-logo`, `prop-neon-robot`, `neon-text`): the type's own motion in the first part of 2.4 s, then rest, so a looped track repeats it with a beat between. Any poster can loop a mark, a robot or a line of neon words this way; `run` is unchanged.
- **The GIF**, `model-agnostic-flows.gif` (1200 × 1508, 15 fps, 4.8 s, 4.8 MB), is one cycle, filmed with `video.mjs model-agnostic model-agnostic-flows.gif --theme dark --cycle --width 1200 --height 1508 --fps 15`. `--cycle` (new) plays past the opening unfilmed and films exactly one loop of a time that plays every flow at once, with no lead or tail. The GIF loops without a seam: its last frame differs from its first as little as any two frames side by side. The camera holds the whole poster. The owner, 2026-11-28, on a take that followed each trace: “that camera zoom is totally unnecessary.” It is filmed in Dark because a neon look's ground turns light in the Light theme (that holds for every neon look, the sovereignty and bottleneck posters' too).
- **Six flows** (28 seconds one at a time):
  - **The agents.** Six dots set out at once and join at the invariants, whose braces, arm and clock act in turn. Six dots then go on to the products, whose rings flare.
  - **The agent loop.** A dot rides the middle current into the glass and out along the middle lane.
  - **The three cards.** Each card's dot goes from its title to its sign (the top plate swapped in its slot, the work fanning out, the lock clicking home).
  - **Scale without degrading.** Rule, contract, then use, and the banner glows.
- Spatial stands it in relief, made from its own Flat drawing. Every name the Spatial chapters read stays under their bound: the invariants panel is named “Invariants” (its title still says “Foundational invariants”).

**What it costs.**

| Piece | Size |
|---|---|
| The poster's JSON | 29.4 KB |
| The 8 recipes | 85.3 KB (the gate 20.9 KB, the waves 42.1 KB) |
| The 8 prop types | 15.6 KB |
| The 30 layer PNGs, by digest, cached once | 1.0 MB (the waves 502 KB, the gate 173 KB) |
| The 5 marks: 6 tiles | 55 KB |
| The poster's page | about 470 KB, plus its artwork |

Making the 8 props takes about 10 seconds, the 6 mark tiles a few more, and the poster's own check (`layer.mjs` problems) about 3. There are no estate reads or runs.

## Source texts: an article split into one document per section

The articles, infographics, posters and Spatial worlds on a subject are drawn from a source: a published article kept in `data/<topic>/` as the text it was copied as. Copying an article as text loses its structure, so `data/<topic>/source.json` (held to `contracts/source.draft.schema.json`) declares what was lost: the revision and licence, every heading and its level, every figure (its caption, its image file and alt text), every list, the hatnotes ("Main article: …"), and the notes whose line breaks the copy dropped. `scripts/sections.mjs` writes one Markdown document per top-level section from the text and that alone: every line of the article in its document as copied, each figure linked to its image at the publisher, and each citation a footnote the document resolves itself (a lettered note's own citations too), so each section stands alone. The front matter names the article, revision and licence; the attribution stands under each title.

The first is `data/artificial-intelligence/`: Wikipedia's *Artificial intelligence*, revision 1388322894 (27 November 2026, CC BY-SA 4.0), split into an introduction, its eight sections (goals, techniques, applications, ethics, history, philosophy, future, in fiction), its reading list and its bibliography. The outline was read from the revision's own section list, and the figures from its wikitext.

```
node designs/infographic-layer/scripts/sections.mjs [<topic> ...]   write each topic's documents from its text and source.json
```

`check.mjs` holds every document to being what this writes, and the topic's folder to holding nothing else. Splitting the article takes about a second (197 KB of text into 11 documents, 214 KB together); there are no estate reads or runs.

## Cut-outs: the objects of supplied illustrations, kept as artwork

The owner, 2026-11-28, on the three illustrated posters of the *AI Techniques* field guide (`data/artificial-intelligence/AI-Techniques-Neon-Infographics/00-Illustrated-posters`): “Let's extract the artwork from these images and use craft suite to build up our inventory to contain the artwork for world scenes, posters, and infographics.”

[Open the inventory](http://127.0.0.1:4181/designs/infographic-layer/infographics/ai-techniques-objects) (the design server, design data). Each object is a PhotoCraft recipe in `data/recipes` that crops its poster where the owner gave it and cuts the object out, its ground transparent, kept by digest in `data/artwork.json`. So a poster or an infographic places one by its id (`"artwork": {"picture": {"asset": "electric-motor"}}` on a `cutout`, an `image-plate` or any face that holds artwork), and a world wears it on a face by the same id, since the scene layer binds from this catalog.

| Poster | Objects |
|---|---|
| Six ways to reason about a delayed bag | `suitcase-yellow`, `suitcase-yellow-angled`, `suitcase-olive`, `suitcase-steel`, `suitcase-graphite`, `baggage-scanner`, `security-camera`, `lit-post`; the six monitors `route-screen`, `rules-screen`, `probability-screen`, `xray-suitcase`, `detection-screen`, `tracking-screen` |
| Forward and backward chaining | `gold-mailer`, `cardboard-box`, `barcode-scanner`, `ready-gate`, `warehouse-worker` |
| Fuzzy logic and probability | `electric-motor`, `thermal-camera`, `diagnostic-tablet` |

**How an object is cut.** A crop names its source by its path in the design and its digest (`crop.from`, `crop.sha256`), and a `cut` lets PhotoCraft find the object: Object Selection in a rectangle (or Select Subject over the crop), then Refine Edge with polygons added (holes the finder leaves: a label's barcode, a glass screen) and subtracted (what stands in front: a suitcase before a monitor, the thermal camera before the motor), its edge refined and cleaned of the ground (`contracts/recipe.draft.schema.json` `crop.cut`). The same crop and cut make the same bytes. No words are cut out: a sign or label with words is left out (the gate's “Ready” sign, the classification monitor's labels), so the words stay the renderer's.

**What each leaves out, as its description says.** The motor's lower left end is hidden by the thermal camera in the poster; the route and tracking monitors lose a notch and a corner where a suitcase stood in front; the worker, the tablet and the thermal camera are cut where the poster's edge cuts them; the post's safety rail is left off, since the hall shows through its bars. Three objects were not kept: the airliner (the terminal's window mullions split it in five), the winding baggage belt (machines stand in front of it and its dark trusses have no edge against the dark hall) and the tote at the poster's left edge (cut by the edge, a box in front of it).

```
PHOTOCRAFT_CLI=<photocraft-cli> node designs/infographic-layer/scripts/art.mjs <id> ...                                  make and keep these
PHOTOCRAFT_CLI=<photocraft-cli> node designs/infographic-layer/scripts/art.mjs <draft.json> --preview <dir> --ground '#FF00FF'   a draft over a solid ground, to see its edge
node designs/infographic-layer/scripts/cutouts.mjs <page-id> <folder> "<title>"                                            the inventory page of a folder's cut-outs
```

On this Mac the CLI is `~/.local/artcraft/photocraft-cli-0.23.1/cli/photocraft-cli-0.23.1-macos-universal/photocraft-cli`. `art.mjs` rewrites every catalog it reads and removes PNGs none names, so a run that keeps art is made under a lock on the catalog when more than one maker works at once: `lockf -k designs/infographic-layer/data/artwork.json node …`.

**What it costs.** The 22 PNGs are 2,468,005 bytes, at the size each stands in its poster (12 KB for the camera head to 580 KB for the motor), each loaded once by its digest by any page that places it. The 22 recipes are 22.6 KB, the inventory page 19.9 KB and the `cutout` type 1 KB. Making all 22 takes about 13 seconds. There are no estate reads or runs.

### In motion: the main objects redrawn in VectorCraft

The owner, 2026-11-28: “make layered VectorCraft versions of the main objects (objects that move (the gate doors opening, a suitcase riding the belt)”.

A cut-out is one picture; it can be placed, not acted. So the main objects are also props, as the sovereignty poster's are: a VectorCraft recipe (`data/crafted/prop-<id>.json`) whose named layers are its moving parts, and a type (`data/types/prop-<id>.json`) whose `run` acts out what the object does. Each recipe names the cut-outs it redraws (`after`, held to name artwork a catalog keeps), and the inventory page stands it under its poster, “In motion”, after its cut-outs.

| Prop | Drawn after | Its run |
|---|---|---|
| `prop-baggage-belt` | `suitcase-yellow`, `suitcase-yellow-angled` | the suitcase rides the roller belt in to its stop, its tag swinging back as it sets off and forward as it stops |
| `prop-baggage-scanner` | `baggage-scanner` | the suitcase rides in under the arch, the magenta beam flares twice, the lamp lights |
| `prop-security-camera` | `security-camera` | the head pans across and back, its cone brightens as it settles, the red lamp blinks |
| `prop-route-screen` | `route-screen` | search: the route lights stretch by stretch to the plane, which flares |
| `prop-rules-screen` | `rules-screen` | logic: each row's result pops in, check, check, cross |
| `prop-probability-screen` | `probability-screen` | probability: the heat pulses, the likely spot moves to its new place, the bars update |
| `prop-xray-scan` | `xray-suitcase` | classification: the scan line sweeps down and the contents light behind it |
| `prop-detection-screen` | `detection-screen` | recognition: the corner brackets close in on the bag, overshoot, settle and lock |
| `prop-tracking-screen` | `tracking-screen` | the language model: the record's nodes light, then the reply's lines type in |
| `prop-ready-gate` | `ready-gate` | the sign turns from red to green and the two barred leaves slide open on their track (a part moves in the page's plane, so the poster's swing doors are sliding gates here) |
| `prop-barcode-scanner` | `barcode-scanner` | it tips out of its cradle, its green beam flashes as it reads, it settles back |
| `prop-parcel-box` | `cardboard-box` | the flaps fold shut one after the other, then the tape seals across |
| `prop-gold-mailer` | `gold-mailer` | the red scan line sweeps the barcode and back, and the green check lights |
| `prop-electric-motor` | `electric-motor` | the windings warm from dull to bright, the heat haze rises, the coupling spins up four turns |
| `prop-thermal-camera` | `thermal-camera` | the screen's heat comes up and the reticle closes in on the hot spot and locks |
| `prop-diagnostic-tablet` | `diagnostic-tablet` | the tiles light in turn and a fingertip presses the thermometer tile |

At rest each stands as its poster shows it, so a run ends where it would stand still.

**How they were made.** The suitcase on its belt was drawn first, by hand, to set the bar (shaded faces, a specular highlight, the neon rim of the light around it, the posters' palette), and the gate after it. Five makers then drew the other fourteen at once from one brief, each looking at the cut-out beside its preview (`crafted.mjs --preview <dir> --ground '#0A0F1E'`) and at composites of its layers moved as the run moves them; six were drawn again where the first try fell short (the scanner's bag, the motor's fan cover, the tablet's hand, the barcode scanner's head, the mailer's foil, the detection screen's bag). Their generators stand whole in one tool, `scripts/field-guide-props.mjs`, which writes the fourteen recipes exactly as kept; the belt and gate recipes are data kept by hand, as all sixteen types are. Each recipe makes the same bytes every time (`crafted.mjs --check`); the mailer's foil facets come from a fixed seed.

```
node designs/infographic-layer/scripts/field-guide-props.mjs [<dir>]                                         the fourteen generated recipes, into data/crafted (or <dir>)
VECTORCRAFT_CLI=<vectorcraft-cli> node designs/infographic-layer/scripts/crafted.mjs <id> ...                make and keep their layers (under the lock on data/artwork.json)
node designs/infographic-layer/scripts/cutouts.mjs ai-techniques-objects data/artificial-intelligence/AI-Techniques-Neon-Infographics/00-Illustrated-posters "AI Techniques: the illustrated posters' objects"
```

**The page plays every run to its end.** A page with no flows lasts until its last track starts (an action names no length), so the last object's run was cut when the page looped. `cutouts.mjs` now ends the page on one more beat, the title lit, as every run has ended: 28.9 seconds for the 38 objects.

**What it costs.** The sixteen props' 68 layers are 1,778,545 bytes, each the prop's document at twice its size, loaded once by digest. Their recipes are 541 KB (the mailer's foil mesh is the largest), their types 56 KB, the tool 68 KB and the inventory page 38 KB. Each takes a few seconds to make. There are no estate reads or runs.

**Their screens, front-on, for 3D.** The same objects stand as 3D objects in the scene layer's worlds ([its section](../scene-layer/README.md#the-ai-techniques-field-guides-objects-in-3d)). A 3D monitor frames its own glass, so each display's content is also drawn front-on, with no frame or perspective, and the same layers as its prop: `screen-route`, `screen-rules`, `screen-probability`, `screen-xray`, `screen-detection`, `screen-tracking` (320 × 200), `screen-thermal` (240 × 180) and `screen-tablet` (240 × 300), each `after` its cut-out and written by the same tool. Their 35 layers are 873,414 bytes.

## Real-world workflows: the motor repair shop's objects

The owner, 2026-11-28, with the illustration *Night Shift at Great Lakes Motorworks* (`data/real-world-workflows`): “Let's extract these images and build out the objects in our inventory for creating real world scenes”. And: “the craft suite is powerful with its vectoring, lighting, and texture capabilities”.

[Open the inventory](http://127.0.0.1:4181/designs/infographic-layer/infographics/motorworks-objects) (the design server, design data). Fifteen objects are cut out by PhotoCraft and kept by digest in `data/artwork.json`, as the field guide's are, so any poster, infographic or world places one by its id. Their 3D versions stand in the scene layer ([its section](../scene-layer/README.md#great-lakes-motorworks-objects-in-3d)).

| Group | Objects |
|---|---|
| The work | `crated-motor` (the teal TEFC motor in its timber crate), `hoisted-rotor` (the rotor on its slings, spreader beam, chain and hook block), `motor-stator` (the stator being rewound), `test-cell-motor` (the motor on the test bed, seen through the cell's glass) |
| The people | `winding-technician`, `rotor-rigger`, `thermal-technician` (with his thermal imager) |
| The shop | `test-console`, `tool-cart`, `cordless-drill`, `parts-cart`, `copper-wire-reel`, `steel-coil`, `stator-core-cart`, `motor-frame-castings` |

**What each leaves out, as its description says.** The crate's front rails stand before the motor's feet, so the motor and its crate are one cut-out. The stator loses its lower left behind the technician and the rotor shaft in its bore. The technician's left leg is behind the parts cart. The castings lose their lower right behind the tool cart. Five things were not kept: the wall lantern (60 × 80 pixels, its scroll arm lost in the lit brick), the hydraulic press (behind its safety fence), the lathe and the shaft cart (through the doorway, behind a worker), and the crane girder (a long beam behind everything; the 3D crane draws it).

**A cut can start from a traced outline.** In a dark, crowded picture Object Selection found nothing for the reel, the coil and the rigger, whatever its rectangle. So a cut may now start from `lasso`, the object's traced outline, and Refine Edge then fits the edge to the picture as it does a found one (`contracts/recipe.draft.schema.json` `crop.cut`, `scripts/art.mjs`). Where the finder sees most of an object, `add` and `subtract` polygons put the rest right, as before.

**Outlines are traced on a grid.** `scripts/trace.mjs` draws a region of an image, scaled up under a labelled grid of its own pixels, with a recipe's crop, rectangle or outline, and its added and subtracted polygons over it. So a polygon is read off the grid and checked against the picture before PhotoCraft cuts. Chrome draws it into a throwaway file.

**A folder of supplied illustrations is kept while a recipe cuts from it**, and holds images only (`scripts/check.mjs`).

```
node designs/infographic-layer/scripts/trace.mjs --recipe <recipe.json> <out.png> [--scale 3] [--step 10]       a recipe's crop, its cut drawn over it
node designs/infographic-layer/scripts/trace.mjs <image> <x> <y> <w> <h> <out.png> [--recipe <recipe.json>]     any region
node designs/infographic-layer/scripts/cutouts.mjs motorworks-objects data/real-world-workflows "Great Lakes Motorworks: the night shift's objects"
```

**What it costs.** The 15 PNGs are 1,707,714 bytes (10 KB for the drill to 753 KB for the crated motor), each loaded once by its digest by any page that places it. The 15 recipes are 15.6 KB, the inventory page 13.7 KB and the trace tool 6.6 KB. Making all 15 takes about 17 seconds. There are no estate reads or runs.

## Google Cloud and the platform: fifteen marks for the API catalogue maintenance design

The owner, 2026-12-09, on the [API catalogue maintenance design](../api-catalogue-maintenance/README.md#icons-are-the-guides): “Are we using all the SVG assets in our UI components to achieve that optimal UX?” And, asked whether to make the logos it lacked and roll them out: “yes, make the tiles and roll it out”.

Fifteen marks join the company-stacks set, made the way its others are (`scripts/marks.mjs company-stacks`, then `scripts/art.mjs` with PhotoCraft 0.23.1's Windows portable CLI, its zip's SHA-256 the one the release lists):

- **From Simple Icons 16.37.0:** Node.js and OpenTofu.
- **From SVG Logos** (gilbarbara/logos, at the commit Harness's mark is pinned to): Valkey.
- **From Devicon 2.16.0:** Microsoft SQL Server and Microsoft Azure.
- **From Google Cloud's own icon download** (`google-cloud-icons.zip`, Google's product icons for architecture diagrams): Google Kubernetes Engine, Cloud SQL, Memorystore, Persistent Disk, Filestore, Cloud Load Balancing, Cloud Armor, Cloud CDN, Cloud NAT and Firestore. Each vector is kept in `data/originals` by its digest, so the tile never depends on the download staying the same.

The 41 marks already in the set came out of the marks tool byte for byte as before. **What it costs:** 15 vectors, 28 KB; 15 tiles, 217 KB, each loaded once by its digest by any page that draws it.
