# The Craft suite (design)

**2026-11-26 · a design: it never ships.** Start it with `node designs/craft-suite/scripts/serve.mjs` and open the address it prints (http://127.0.0.1:4190/designs/craft-suite/). Ctrl+C stops it. The page is built from the data on every request, so a new recipe or a new make shows on the next reload.

The owner, 2026-11-26: “We need to experiment and learn how to use the craft tools from storytold … We're already using photocraft and filmcraft, but we haven't really taken it to the next level in producing advanced visual content, components, animation, 3D spatial, and art with combining all the craft tools. We need to do this effectively now so that we can take it our visual edutainment content to the next level.”

## What we learned

- **One runner drives all seventeen apps.** Every Craft app runs with no window from a file of its own commands. Only the file's shape differs: a JSON array (VectorCraft, AniCraft, FigCraft, DesignCraft, PdfCraft), JSON Lines (EffectCraft, FilmCraft, GridCraft, PhotoCraft's session), `command {json}` lines (SoundCraft, DeckCraft), a wrapper object (MaterialCraft, TextureCraft, WordCraft) or one argument per step (CADCraft, LightCraft). So each app's shape is data (`data/apps.json`, its `driver`), and one runner (`scripts/craft.mjs`) makes any piece from a recipe: the app, its steps, its outputs, and its inputs, each named by reference to another recipe's output. Building a piece writes data only, the way a scene is data in the scene layer.
- **Same data, same bytes.** Made twice into two folders, every image, sound, vector and video output came out identical, with each app's settings: VectorCraft a fixed `created` time, PhotoCraft `--no-gpu` and no metadata, CADCraft `--metric` and its own plotter folder, FigCraft `--no-system-fonts`, DesignCraft a fixed PDF date. The exceptions write a time no setting fixes: WordCraft's DOCX and PDF, PdfCraft's combined PDF (its `/ID`), and the DesignCraft document itself. Their recipes say so (`varies`), and their pages are compared as rendered PNGs instead. So every piece is retained by its SHA-256 like the infographic layer's artwork, and `craft.mjs --check` proves it.
- **The apps hand off to each other, by file.** Proven: PhotoCraft's layered PSD opens in EffectCraft as a composition with one layer each; AniCraft's Lottie opens in EffectCraft and its MP4 in FilmCraft; CADCraft's DXF opens in VectorCraft with live text; MaterialCraft's maps become a TextureCraft fill layer; FigCraft's and VectorCraft's PNGs place in DesignCraft and DeckCraft; PDFs from GridCraft and WordCraft combine in PdfCraft; SoundCraft's mono WAV fits the scene layer's sound contract once its header is canonical. The episode film and the poster below are made this way.
- **What each one is best at for us** is on the review page, from `data/apps.json`: VectorCraft for icons and data-driven tiles (variables and a CSV, one export per state) and live 3D; PhotoCraft for layered key art whose data sets export every state; EffectCraft for title sequences, alpha overlays and templates rendered from a values file; AniCraft for figures that act out what they mean (motion paths, shape tweens, bones, a camera); SoundCraft for sound effects and music beds with automation and measured loudness; FilmCraft for the whole film from one file (titles, grading, voices, a ducked bed, captions, a vertical cut); MaterialCraft and TextureCraft for surfaces and textured props; CADCraft for blueprint plates and tabletop boards printed at true scale; FigCraft for components and their states, with CSS from its variables; DeckCraft for lessons with motion; DesignCraft for posters; GridCraft, WordCraft and PdfCraft for the facilitator kit. Craft Anything is a study engine, not a maker.
- **Every app serves MCP** (5 to 409 tools), most confined to folders, so the consumer's agent loop can drive any of them with the same commands a recipe holds. CADCraft 0.20.1, LightCraft, FilmCraft and GridCraft have no folder confinement in these builds.

## What tripped us

- EffectCraft 0.25.1 refuses a `.pcraft` (“unsupported media: … unrecognised format”) although its docs say it reads one: PhotoCraft hands it a layered PSD, with shapes rasterized first.
- SoundCraft's main output is stereo only, so a mono effect takes a second session (import, split to mono, export) and a convert; and every WAV it writes carries a 28-byte JUNK chunk that the scene layer's `soundBytes()` refuses. Integrating its effects needs the scene layer to read a RIFF WAV's chunks, or a canonical header written when they are kept.
- CADCraft draws in 2D plan view only; TextureCraft writes textured GLBs, but our Spatial engine draws primitive parts and has no mesh loader. A mesh part kind would be a new member of the one part grammar, for the owner to decide.
- Apps whose commands act on a selection (AniCraft, DeckCraft, FigCraft) take the ids their earlier commands made; recipes hold those ids as the app numbers them, which repeats exactly but reads poorly. Named step references in the recipe contract would fix that for every app at once.
- DeckCraft draws an SVG picture as a grey placeholder (place PNG); GridCraft has no chart image export (a PdfCraft crop of its PDF does it); AniCraft 0.2.1 takes only eight eases.
- SolidCraft stores every copy a pattern makes. The motor shop's stator end windings, 48 coils a crown patterned round the bore, came to a 12.7 MB GLB. Modelled once, about the axis through the model's origin, and drawn 48 times by the type (a solid part turned about its origin), they are 764 KB (`scripts/stator-windings-recipe.mjs`, `solidcraft-mw-stator-windings`). So a body that repeats is made once and placed many times by the type that draws it.
- SolidCraft is z-up and its GLB is y-up: it exports (x, y, z) as (x, z, -y), so a model drawn in a type's frame draws its heights on the XY plane and its front toward -y. A loft is tessellated at about a thousand vertices a section whatever the export's chord, so lofted figures are heavy (`scripts/people-recipes.mjs`); `mesh.reduce` thins a body after.

## What drives it

| What | Where | Its contract |
|---|---|---|
| The apps, each pinned to one release with the SHA-256 of its CLI | `data/suite.json` | `contracts/suite.draft.schema.json` |
| Each app's own icon at that release, kept by digest when its licence allows (the Craft Anything raven is an ArtCraft trademark, so it is withheld) | `data/marks.json`, `data/marks/<sha256>.png` | `contracts/marks.draft.schema.json` |
| What we learned about each app, and its driver: how its steps file is written and its CLI invoked | `data/apps.json` | `contracts/apps.draft.schema.json` |
| A piece: one app, its steps, its data files, its outputs, its inputs by reference | `data/recipes/<id>.json` | `contracts/recipe.draft.schema.json` |
| What each recipe made: every output's SHA-256 and size, and the digests it was made from | `data/made.json`, `data/made/<sha256>.<ext>` | `contracts/made.draft.schema.json` |
| The review page's words, order and glyphs | `data/page.json` | `contracts/page.draft.schema.json` |

Images, sound, vectors and documents are kept by digest in `data/made`; video, GIFs and the apps' own documents are made again from the data into `made/<recipe>/` and kept out of git.

## Make it again

```sh
node designs/craft-suite/scripts/install.mjs              # every pinned CLI, checked against its release's SHA-256 and its signature (outside the repo)
node designs/craft-suite/scripts/craft.mjs                # make every recipe (or name some); writes data/made.json and data/made
node designs/craft-suite/scripts/craft.mjs --check        # make each again into a scratch folder and compare every output's digest
node designs/craft-suite/scripts/craft.mjs <id> --steps   # what the app is given, running nothing
node designs/craft-suite/scripts/check.mjs                # every contract, reference and digest, in under a second
node designs/craft-suite/scripts/marks.mjs                # the apps' icons, at their pinned tags
```

## What it costs

Measured on this Mac (x86_64, 16 GB), 2026-11-26.

- **The apps:** seventeen CLIs, 3.7 GB under `~/.local/artcraft` (each release's zip and its unpacked CLI), outside the repository; about three minutes to download and check. No network after that, and no estate runs.
- **Kept in git:** 90 files, 23 MB in `data/made` (60 PNG, 15 SVG, 8 PDF, 6 WAV, 1 SRT), plus 244 KB of icons. A piece's bytes are kept once, under its digest, however many pieces use it.
- **Out of git:** 126 MB in `made/` (video, GIFs, GLB and the apps' own documents), made again from the data.
- **Making:** all 36 recipes in 193 seconds. Most take under a second; FilmCraft's episode takes 69 s, TextureCraft's path-traced crate 29 s, EffectCraft's renders 21 to 25 s. A recipe whose inputs are already made reuses them, so changing one piece makes only that piece.
- **Checking:** `check.mjs` in 0.2 s. `craft.mjs --check` makes everything again in 216 s: 109 outputs the same, none different, 3 declared as varying (the PDFs WordCraft and PdfCraft stamp with the time they were written).

## Next

- **Your own recordings under new visuals.** FilmCraft extracts a video's voice (`clip.extractAudio`), transcribes it with Whisper (`transcript.generate`: words with times, speakers told apart), and ducks music under it; FilmCraft's keyers (Ultra, Color, Luma) replace a green-screen background, and EffectCraft's Roto Brush (built in, or MobileSAM and SAM 2.1 Tiny, both Apache-2.0) cuts a person out without one. None of it has run on the owner's footage yet. A recipe needs one more kind of input for it: a file outside the repository named by its path and SHA-256, so a video is used by reference and never copied in.
- **Named step references.** A step names its result and later steps use the name, so FilmCraft, DeckCraft, FigCraft and AniCraft recipes stop holding the ids the app numbered.
- **Measured facts.** A recipe says what its output must measure (loudness, length, size), and `--check` holds it; today the film's -14 LUFS is in its report, not checked.
- **The scene layer's sound.** SoundCraft's effects fit `designs/scene-layer/data/sound` once the scene layer reads a WAV's chunks (they carry a JUNK chunk), or a canonical header is written when they are kept.
- **The agent loop.** Every app serves MCP, so the consumer's loop can write a recipe, make it, look at it and fix it, as it writes a scene.
- **A mesh part.** TextureCraft's textured GLBs need a mesh part kind in the one part grammar and a loader in the Spatial engine: the owner's call.

## Films timed to a narration

Prepare the recording once. The first command extracts and levels the original voice, aligns its words with local whisper.cpp, and writes a WAV and a recording manifest. The second reads a lesson's phrases and artwork, builds an editable EffectCraft project, and exports an MP4 with seekable chapters and optional English captions.

```sh
node designs/craft-suite/scripts/narration.mjs original.mov media/voice.json
node designs/craft-suite/scripts/render-lesson.mjs lessons/my-lesson.json exports/my-lesson
```

The recording command uses the English base model. On this Mac the model and CLI live under `~/.local/share/craft-narration/`. On another machine set `WHISPER_MODEL` and `WHISPER_CLI` to their installed paths. A third argument accepts an existing whisper.cpp full JSON alignment produced for that recording with `-nfa -dtw base.en -ojf`. Subsequent edits reuse the saved alignment and WAV.

The lesson follows `contracts/narrated-lesson.draft.schema.json`. Its recording and artwork paths resolve beside the lesson file. The first beat has a null cue. Each later beat names a phrase in the transcript, with a one-based occurrence when the speaker repeats it. A beat carries the on-screen copy, its picture and any motion. A silent clip can draw or transform the picture and hand off to its final still. Path reveals and image stamps use normalized coordinates within the picture. Repeated geometry can be named once under `paths`. A photographic push moves within a fixed frame.

The default typography and placement come from `data/narrated-board.json`. A lesson can reference a different layout under the same contract. The exporter takes a new output directory for each revision. Its native project references the original local artwork and the prepared WAV. Each MP4 carries its own picture, narration and captions.
