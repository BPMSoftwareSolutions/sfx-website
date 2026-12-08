# The scene layer (design)

**2026-11-21 · a design: it never ships.** Start it with `node --watch designs/scene-layer/scripts/serve.mjs` and open the address it prints (http://127.0.0.1:4180/designs/scene-layer/). The review page links the individual scenes and collections. Ctrl+C stops it. Data, the runtime and the stylesheet are read on every request, the contracts again when one changes, and `--watch` restarts the server when the layer's own code changes.

**A scene is its data, and nothing else exists for it.** Its page is built when it is asked for, from `data/scenes/<id>.json` and the object types it names where they live, after every check. No page, page data or other file is ever written for a scene. The owner, 2026-11-21, on the page and page-data files written for each scene: “So I'm still confused and very concerned about these bespoke files that the scenes depend on”; “the models can't generate html and js code”. A model writes a scene's JSON, and that is all a scene is.

## Why

The owner, 2026-11-21, comparing how a coding agent builds a new scene with how the consumer's agent loop builds one: “If a coding agent needs to write additional code to build a new scene then we are missing tooling that enables the process to be data-driven. If you have to write new code to build a scene then the consumer agent will have a limitation.” And: “that means we're missing the foundational invariant that the architecture requires for this level of variability.” The rule is in [docs/contract-driven-spatial.md](../../docs/contract-driven-spatial.md#a-scene-is-data-building-one-writes-no-code).

Each kind of scene had its own code until now: a teaching pattern, a capability estate and a living business each have their own composer, assembler and player. The warehouse episode was built by writing player code: following a robot, a part's card, the population's tally and the path a choice takes. A map of both surfaces found 214 places where a scene's variability lives in code or in a contract written for one kind of scene, and the consumer's loop can only recast the three kinds that exist, from a fixed kit.

This design proves the invariant those places are missing: **one scene contract, played by one runtime, so building a scene writes data only.**

## What a scene is

| What | Where | Its contract |
|---|---|---|
| A scene: the object types it uses; the things placed in it (on a holder, turned, sized, named, with what its card says and words printed on its faces); the links between things; the paths things move along; its time and the tracks on it (a move along a path, a go to a point, an action, a flow along links, a line said, a shot) and the opening camera. And the layers a scene may add: chapters, choices that branch its time, series with a readout and the rules they keep, camera views of its own | `data/scenes/<id>.json` | `contracts/scene.draft.schema.json` |
| An ordered collection of scenes with a pinned teaching source | `data/collections.json` | `contracts/collections.draft.schema.json` |
| An object type: its parts, its rig (joints and actions) and the faces a scene can print on | `data/objects/<id>.json`, or a catalog read where it is | `contracts/objects.draft.schema.json` |
| An object type written as its recipe: what its parts compute (copies, pieces with parameters, moves, bars, paths, finishes by rule), put together when the layer loads | `data/objects/<name>.json` whose `$schema` names the recipes contract | `contracts/recipes.draft.schema.json` |
| Retained artwork shared by scenes, with one PNG export per digest | `data/artwork.json` and `data/artwork/<sha256>.png` | `contracts/artwork.draft.schema.json` |
| Retained sound effects shared by scenes, with one mono PCM WAV per digest | `data/sound.json` and `data/sound/<sha256>.wav` | `contracts/sound.draft.schema.json` |
| What every scene's page shares: where the catalog is, the controls with their glyphs and which show a pressed state or need a layer, what a pick and an arrival play, how things turn and the camera follows, how the time is stepped and written, how dots shine, how many labels show, the sizes of what sits over the canvas, how faces print, how values are written, every word | `data/layer.json` | `contracts/layer.draft.schema.json` |
| Every selector, class, attribute and custom property the runtime uses | `data/hooks.json` | `contracts/hooks.draft.schema.json` (the app's hooks definitions) |
| The clips the scenes' lines are spoken in, and their list: made again from the data by `scripts/voice.mjs`, never committed | `voice/clips.json` and `voice/<name>.wav` | `contracts/voice.draft.schema.json` |
| The brief a person wrote for a collection, when it is longer than a scene's source can carry (each scene keeps its own section verbatim) | `briefs/<name>.md` | prose; the check holds that only briefs sit there |

The runtime (`scripts/scene.js`, on the shared `public/js/spatial-engine.js`) and the time (`scripts/timeline.js`, a pure function of the scene, the clock and the choices made) name no scene. Every reference a scene makes (a thing's type, its holder, a link's ends, a path, an action of a thing's type, a face of its type, a view, a series, a choice's option) is declared in the contract (`x-ids`, `x-ref`, `x-ref-keys`) and resolved by one resolver (`scripts/layer.mjs`). A new member that names something is checked by declaring it, with no code.

The catalog is read by reference: the layer's own types (`data/objects`), the Learning Studio's 60 (`src/content/workbench-learning-objects.json`) and the business world's people and machines, each type held to the layer's type contract where it lives. Nothing is copied.

## Building a scene

1. Write the object types the scene needs that the catalog lacks: one file each in `data/objects/`, parts and rig in the one grammar every Spatial object uses, and `run`, the action a pick and an arrival play. Where its parts are computed (a row of bolts, fins round a frame, a belt along a curve), write its recipe instead ([below](#objects-are-their-recipes)); no object is drawn by a script.
2. Write the scene: `data/scenes/<id>.json`. That is all: the server shows it on the next request.
3. Check it and look at it:

```
node designs/scene-layer/scripts/check.mjs
FILMCRAFT_CLI=<filmcraft-cli> node designs/scene-layer/scripts/voice.mjs [--voices basic]
node --watch designs/scene-layer/scripts/serve.mjs [--port <port>]
node designs/scene-layer/scripts/look.mjs <scene-id> <out-dir> [seconds ... | --live] [--pick <thing>] [--choose <choice>:<option>,...] [--play <ms>] [--press <control>,... [--every <ms>]] [--width <px>] [--height <px>]
```

`check.mjs` takes seconds. For every scene it holds the contract and says how many references it resolved. It also holds the scene's time (every track, chapter and option span on it, no two spans overlapping), its rules on every path the choices can take, and that every moment of every path is a number. That last check sweeps each track's start and end and a hair either side, where a played clock's sums land. It was added when Next blanked the warehouse: a move to the spot a robot already stood on, evaluated a hair before its start, divided by its length of nothing. Then it holds what sits around the data:
- nothing exists for a scene but its data: the design keeps its contracts, data, tools, runtime and stylesheet, and no page or page data; the spoken clips, never committed, are each named once by their list, and each scene says how many of its lines are spoken
- the runtime uses exactly the hooks `data/hooks.json` declares, read from its own text the way the app reads its scripts', and every declared selector is found in the pages the layer builds
- every class the stylesheet styles is drawn or toggled, and every class drawn is styled

`serve.mjs` answers on this machine only (127.0.0.1). It builds a scene's page (`scripts/pages.mjs`) only from data that holds every check. The page carries the data its runtime plays, and a scene that breaks a check is answered with what was found, not drawn. It serves the app's public folder and the layer's runtime and stylesheet, and none of the layer's data or tools. `look.mjs` opens pages through a server of its own on a free port, closed when it ends, and writes screenshots to a folder you name (throwaway). It opens at a moment (paused), or as a person does (`--live`), and can press the page's controls in turn by their ids (`--press next,next,...`). Beside each screenshot it reports what the page shows, any label whose place is not a number, and how much the canvas holds (a blank canvas holds almost nothing).

**If a scene needs code, the layer is missing a piece.** Add the piece to the layer for every scene (a contract member and the runtime, once), never for the one scene. **When something escapes the invariant, bring it under as data and checks, and keep everything it does** ([the rule](../../docs/contract-driven-spatial.md#a-scene-is-data-building-one-writes-no-code)).

## Lab 04: the customer and the investigation

The `jvm-slo-incident-diagnosis` collection transforms **Reliability & Performance Engineering · Lab 04 — The service is responding, but people are waiting** into two scenes of this same contract. It is a design for review before product integration.

The owner, 2026-11-22: “The customer's experience scene should look very different than the support scene”, and “the SREs need to be actively involved in troubleshooting on their laptops with data, telemetry scrolling”. These are requirements for this collection:

- **The customer’s wait** stays inside Avery’s shop at closing time: timber floor, cream walls, merchandise, checkout counters, a clock and a support phone. Avery needs to reconcile the store. Jules finishes a separate lookup while Avery waits, leaves the portal without a result, and calls Ren. Ren is heard remotely; the technical investigation takes place in the next scene.
- **Where the time went** is the reliability operations room. Ren brings the correlated case to Devon and Imani. Both SREs work at laptops: their hands type, they read and point, and their screens scroll through request-specific evidence. Devon examines the JVM window; Imani compares the trace, connection checkout and remote span. The team observes the bounded replay and verifies the customer-visible record before closing the case.

The fixtures and rigs live in `data/objects/retail-shop.json`, `data/objects/sre-workstation.json`, `data/objects/lab-workplace.json` and `data/objects/observation-wall.json`. The shop has modeled wall returns, pendant lights, timber counters and rigged clerks. The operations room has task chairs, hinged task lights and individually modeled laptop keys. Both rooms set their own directional light and fill through the scene contract. The shared player draws each object's geometry and moves its rig. Laptop scrolling uses `print` tracks that declare when each evidence row appears. The verification chapter returns to Avery at the modeled shop checkout.

The measurements remain simulated, correlated to R-104. A remote span locates the wait but does not establish the partner's internal cause. The replay bounds the client wait; it does not prove that the partner stopped working or that production recovered. The learner still has to identify the dominant interval, weigh a competing explanation and state what customer evidence would support closure.

Open `/designs/scene-layer/collections/jvm-slo-incident-diagnosis` on the design server. The two scene files are `data/scenes/settlement-customer-wait.json` and `data/scenes/settlement-support-investigation.json`.

### OpenArt visual layer

The owner, 2026-11-22: “integrate some sophisticated OpenArt visuals in the scenes that can illustrate the customer experience and the technology.” Two images were generated in OpenArt with **Nano Banana 2**, using its 2K output setting. OpenArt's full-screen Copy control exported PNG pixels at the dimensions below. The retained images have not been cropped, resized or retouched.

| Artwork identity | Retained PNG | Scene placement |
| --- | --- | --- |
| `shop-dusk-street` | 2752 × 1536; 8,335,647 bytes | The exterior behind the modeled timber window in the opening shop and in the verification chapter. |
| `ops-server-aisle` | 3168 × 1344; 8,001,247 bytes | `investigation-wall.view`: a cool server aisle in a recessed steel observation wall, behind Devon, Imani and the physical evidence objects. The opening shot includes the wall. Its incident label is a separate printed face. |
| `shop-oak` | 1254 × 1254; 2,896,127 bytes | An ImageGen oak tile on the modeled floor and countertop faces in both chapters. The tile repeats at a declared world size on the floor. |

Each face matches its image's actual aspect ratio. The images establish place and atmosphere; the people, actions, request evidence, changing screens and learner decisions remain scene data. In particular, the server image asserts no topology, timing or cause. The SRE laptops retain their authored telemetry and scrolling `print` tracks.

The asset catalog owns the identities and SHA-256 digests. Each image is retained once and requested once by the scene that uses it. The three retained PNGs total 19,233,021 bytes across both scenes. The support scene also uses the existing concrete texture. Playback reads the retained media directly.

**Generation prompts (2026-11-22).** The first prompt used the 16:9 setting; the second used 21:9. OpenArt's exported dimensions are recorded above rather than assuming those ratios are exact.

`shop-dusk-street`:

> A cinematic architectural photograph of a quiet neighborhood shopping street at blue hour, photographed OUTDOORS from the sidewalk. Full-bleed panoramic 16:9 image. Beautiful tactile red-brick and cream-painted shop facades, modest tree on the pavement, honey-amber light glowing from shop interiors, copper sunset near the horizon, slate indigo evening sky, lightly wet stone pavement reflecting the warm light. Human-scale intimate street, shops closing for the evening, patient stillness. Carefully composed fine architectural detail with a softly atmospheric distance, premium editorial photography and natural materials, gentle warm lighting. The camera is outside in the open street: uninterrupted view all the way to the four image edges, no object between the camera and the street. A few plain awnings without lettering; no readable signs, no people, no cars, no branding, no screen, no border, no overlay, no foreground bars or mullions, no window frame.

`ops-server-aisle`:

> An empty contemporary data center photographed straight-on at eye level, ultra-wide 21:9 architectural photograph. Long parallel rows of graphite-black server cabinets with finely perforated metal doors, precise brushed-steel structure, ceiling cable trays, subdued cool blue-white strip lights, tiny muted teal and amber status lights. A central aisle recedes to a soft blue-gray vanishing point. Extremely elegant restrained composition, quiet editorial technology photography, tactile detail, realistic scale, cinematic depth, gently illuminated charcoal corners, medium-low exposure with visible cabinet detail. The entire frame is the interior of the empty data center. Unoccupied space, bare clean floor, empty aisle, wall-to-wall physical equipment. Full-bleed photograph with no border, no foreground glass or window frame. No people anywhere, no figurines, no lettering, no readable screens, no diagrams, no overlays.

## Spring Bootcamp · Lesson 04.2: the Approval Boundary

The `spring-approval-boundary` collection is the owner's brief (`briefs/Spring Bootcamp · Lesson 04.2 — The Approval Boundary.md`) built as ten scenes of this contract, one per scene of the brief, each carrying its section verbatim as its source. It teaches lesson 04.2 of Spring Bootcamp module 04 (`src/content/workbench-learning-modules/spring-bootcamp-04.json`) and follows one defect from Avery's shop to Avery's confirmation:

| Scene | Where | What the learner does |
|---|---|---|
| `approval-incident` | Avery's shop, 5:42 PM | Watches a settlement lookup refresh, load and time out, reads the message over her shoulder, hears her call support. The window's street fades as the evening dims. |
| `approval-support-ticket` | Support operations center | Watches Ren build INC-204 while Avery talks, the change's timeline (submitted, response not observed), and the escalation landing on the engineering incident board with correlation 7f3a2c91. |
| `approval-pull-request` | Engineering workspace | Reads PR-318's side-by-side diff (the real `TransactionTemplate` block against a private helper annotated `REQUIRES_NEW` and called on `this`), green CI, Marcus's logs, Elena's question. |
| `approval-proxy-boundary` | The same room, with the circuit as a model on the review table | Watches `approve()` enter through the proxy's collar, `claim()` stay inside the object with no transaction, then the template open an amber transaction on the connection, commit, leave a marker and only then send. |
| `approval-host-pause` | Integration laboratory | Chooses the implementation and the auto-commit setting (four options), then reads the row on Connection 2 while the Host stub holds the request: verified, observed only because of auto-commit, or failed. |
| `approval-two-callers` | Integration laboratory | Sends two callers (blue A, violet B) under one test session, then chooses the schedule: A first, B first, a serialization error, or a faulty candidate whose UPDATE checks only the id (two claims, two sends). |
| `approval-remote-effect` | Integration laboratory and the Host's own environment | Chooses the Host's history (completed with the reply lost, or never received), sees the same three local facts either way, inspects the Host's own record, and watches a retry be refused as a conflict. |
| `approval-correction` | Engineering workspace | Runs the obligations as tests against PR-318 as written (one exercise fails: auto-commit off), then against the correction (all six pass), and hears Elena's review question answered with evidence. |
| `approval-release` | Production operations | Watches a controlled release; each step of the circuit lights only when telemetry matches, the Host's record establishes INC-204's admission, and the customer's result stays unresolved. |
| `approval-resolution` | Avery's shop, the next business day, then the whole world | Sees the reconciliation match, Ren close INC-204 only after Avery's confirmation, the timeline connect, and the camera pull back to the circuit for Elena's last line. |

**What is real and what is simulated.** The Java on the monitors is `WorkbenchService` and its tests as the Learning Studio pins them (`src/content/workbench-learning-sources.json`): `@PreAuthorize("hasAuthority('workbench')")` on the class, `approve()` with `@Transactional(propagation = NOT_SUPPORTED)`, the `TransactionTemplate` built with `PROPAGATION_REQUIRES_NEW`, the claim `UPDATE` and its `WHERE`, `conflict()`'s message, the second transaction that saves the outcome only while the row is `SUBMITTING`, and `SUBMITTING` reading as `UNCERTAIN` with `ADMISSION_UNCONFIRMED`. PR-318's private helper is the lesson's hypothetical refactor. Every run, row value, identifier (INC-204, 7f3a2c91, run 6f891600, PR-318), count, latency and record is a fixture of the simulation, and each scene says so. The claims the scenes make stay within the module: the helper commits only because auto-commit is on (with it off, the reader sees `READY` v7 while the Host holds the request); a second `UPDATE` waits and changes no rows or fails with a serialization error, depending on the database, and the real test runs on in-memory H2; a timeout fits two Host histories that only the Host's own evidence tells apart.

**Color means one thing everywhere.** A link's `tone` colors its arrow and dots: Caller A's blue and Caller B's violet, a transaction's amber, the Host's reply in ice, the customer's confirmation in green, a path never taken dimmed. The amber transaction scope (`transaction-scope`) stands around the connection a transaction lives on while it is open and goes dark at its end; the commit marker (`commit-marker`) rises on the database when a change commits and stays. An evidence plaque (`evidence-plaque`) raises one lamp: amber while its evidence is missing, green only when its evidence is shown, red where a violation is demonstrated.

**Its objects.** `data/objects/approval-circuit.json` holds the circuit, each part with its own identity: the approver terminal, the Spring proxy (a wrapper whose collar runs the advice; the service stands inside it, so a call on `this` visibly never reaches the collar), WorkbenchService (a shuttle carries the call on `this` inside the object), TransactionTemplate (a clamp and a commit lever), the transaction scope, the consumer database (storage modules, a row-lock bolt, an inspection surface), the commit marker, a database connection (its halo rises while it is busy), HostGateway (one cartridge, one hatch), the network path (its link segment breaks), the Host (an intake, a hold clamp the test closes, its own completion beacon and record) in its own environment, and the evidence plaque. `approval-workplace.json` holds the shop's receipt printers and garment racks and the support center's desks, support specialists with headsets, acoustic walls, glass partitions, plants and operations displays; `approval-studio.json` the engineering desks with ultrawide monitors and mechanical keyboards, the seated software engineer, the standing engineer with a coffee, the whiteboard and the inspection table.

**Its people and voices.** Avery (kokoro-sarah) and Ren (kokoro-michael) keep their Lab 04 voices; Imani keeps hers (kokoro-nicole). Priya speaks in kokoro-bella, Elena in kokoro-aoede and Marcus in kokoro-puck, so he never sounds like Lab 04's Devon.

**Sound.** Mechanical keyboards follow every desk's typing, support phones ring on their desks' `ring`, the acoustic walls' vents carry an air-handling hum, a quiet chime announces the review, and the network's failure drops out with a crackle (five clips `scripts/synth.mjs` makes). The existing clips do the rest: the label printer for receipt printers, the metal latch for the Host stub's hold and the template's commit lever, system tones for arrivals and verifications, the fault tone for a demonstrated violation. The shop has no air-handling object yet, so its hum is not heard.

Open `/designs/scene-layer/collections/spring-approval-boundary` on the design server.

## Printing code, and a face's density

A print marked `"font": "code"` is set in the layer's code type (`data/layer.json` print.code): fixed-width, every line starting where the block starts, every line drawn at the one scale that fits the widest, and the space under a line a part of its own height, so a screen of fifteen lines of Java keeps its indentation and stays close. A face declares its own `density` (pixels a unit of its width prints at) when it is a screen meant to be read up close; the layer's maxPixels still bounds it. The ultrawide monitors print at 2,400, the shop's checkout screen at 1,100 and the SRE laptop at 640; a face that says nothing keeps the layer's 120.

## Binding artwork

Export a PNG from the artwork tool and add its identity, description, producer and SHA-256 digest to `data/artwork.json`. Keep its bytes once as `data/artwork/<sha256>.png`. The local preview checks the digest before serving the PNG. A scene page carries only the artwork URLs it needs, and the player loads each distinct image once.

Bind an artwork identity to a thing's named face in the thing's `artwork` map. The type declares where the face sits, which way it points, how large it is and which rig joint carries it, if any. A `repeat` pair gives the horizontal and vertical tile span in world units. A face carrying one image uses the full face. A distant scenery panel uses the same binding, positioned behind the foreground geometry.

A `print` track changes the text on a named face at a point in the timeline. The last print on the selected path holds. A workstation can show a new customer or operations state as the surrounding scene plays.

A `fade` track declares the thing, face, start, duration, endpoint opacities and easing. Put the track within a choice option's span to play it on that path. Scrubbing and replaying derive opacity from the selected path and clock.

- **A burger billboard by the freeway** places a PhotoCraft panorama behind the moving car and billboard.
- **The Warehouse That Thinks** tiles concrete and lane markings, reuses the same PhotoCraft logo across Maya's uniform, the trucks and a parcel, and reveals Packing A's dispatch artwork when you assign another robot.

The five PhotoCraft exports total 97,060 bytes in the shared catalog. Each scene adds one short binding per placement and one URL per referenced identity. The browser requests one PNG per unique digest, and the preview requires zero estate reads or runs.

**The catalogs scenes bind from** are the ones `data/layer.json` lists in `artwork`: this layer's, the infographic layer's (`designs/infographic-layer/data/artwork.json`), its emblems (`designs/infographic-layer/data/emblems.json`), which the provider figures wear, and its product marks (`designs/infographic-layer/data/ecosystem.json`), so a scene can stand a product by its own mark.
- Each catalog is held to the contract its `$schema` names. The infographic layer's also keeps the recipe each asset is made from.
- Each asset's PNG sits in the artwork folder beside its catalog, and an asset is named once across them all.
- So art made for an infographic stands in its Spatial view by its id, served and checked by digest like this layer's own.

The `token` object (`data/objects/token.json`) is a square of artwork on a slender post. It stands such a mark, the seal an infographic presses onto its Host, in front of what it marks.

## Provider figures: one for every provider, no two alike

The owner, 2026-11-22: “Let's have some fun with the infographics. Look up all the providers in the estate to understand their context, and then use photocraft to generate a tailored 3D spatial object or character for each provider.” And, on a first cut where every provider of a kind stood in one body: “they cannot all have the same shape. They need to have distinction.”

Open `/designs/scene-layer/figures`: 199 figures, one for each provider the estate keeps, in six galleries by kind, a wave running through each as every figure plays its run. Pick one for its card. In an infographic's Spatial view, a card that wears a provider's emblem stands as that provider's figure (`designs/infographic-layer/data/layer.json` spatial `figure`).

**PhotoCraft draws flat images, so the figure is modeled as data and wears PhotoCraft's work.** Each figure is stood up from its provider's emblem recipe (`designs/infographic-layer/data/emblems/<id>.json`), the classification made from the estate's own context (`providers.mjs --context`, one read). Nothing about a provider is copied: the recipe names it by identity and digest, and the figure follows the recipe. Each part of the emblem stands as a part of the figure:

| The emblem's | Says | The figure's | Kits |
|---|---|---|---|
| Frame | what kind of provider it is | base, head and backdrop: a chip on legs with a pinned yoke and a chip for a head; a kernel cell hovering on a ring with a honeycomb at its back; a bearer before a gold medallion on a pedestal; a walker before a portal between two pillars; a crash-test dummy on a stand; a guardian in a cape bearing a shield | `data/kits/bodies.json` |
| Glyph | what it does | its body: the glyph's thing grown three times over (a database provider is a stack of disks, an HTTP client a globe, a report generator a report) | `data/kits/props.json` |
| Mark | its operation | the tool in its hand (a magnifier to search, a stamp to seal, a key, a pen, a play button) and how it moves when it runs (looks around, nods, writes, seals, runs, hands on, aims); a second mark goes to the other hand | `data/kits/gestures.json`, `tools.json`, `props.json` |
| Tab | its runtime | a crest on its head: a hexagon for C#, a spire for Node.js, twin orbs for Python, a steaming cup for Java, ears for Go, a plus-marked cube for C++, a stack of three for all three | `data/kits/crests.json` |
| Rim | its effect | a piece on its shoulder: a periscope (it observes), a piston (it changes things), an orb (it is pure); none where none is declared | `data/kits/crests.json` |
| The emblem itself | | the PhotoCraft PNG, on a plaque at its feet (on the guardian, its shield) | the infographic layer's `emblems.json` |

The authoring altitudes stand beside a meter of lit tiles, one for each level. Where two providers' recipes differ only in color, the figure carries what the estate says tells them apart (`adds`): the source each parser reads (Python, C#), the check a fixture makes, the region of the explorer each region provider fills.

**The generic pieces, each once for every scene:**
- **Kits** (`data/kits/*.json`, `contracts/kits.draft.schema.json`): pieces of an object type written once and put together by reference, in the one part and rig grammar, with parameters (`"@glow"`) and mounts (a point on a joint later kits stand on). A kit can be used at a scale, and a use can name several mounts and take the first free one.
- **Figures** (`data/figures.json`, `contracts/figures.draft.schema.json`, a catalog source `held: figures`): how types are stood up from another layer's recipes: the kit each motif stands as, the kit a value stands as (the rim), the kits one recipe adds, how its colors read as the palette's, and which face wears its artwork. `scripts/layer.mjs assemble` puts each together, and the type is held to the type contract and the rig rules like every type.
- **A face a type always wears** (`objects.draft` face `artwork`): a scene's binding or print stands in its place.
- **Galleries** (`scripts/gallery.mjs`, `data/layer.json` gallery): one scene per kind, built when asked for, held to every check a scene is, never written.

**Checked** (`scripts/check.mjs`): every figure holds the type contract and the rig rules, wears artwork a catalog keeps, and **no two figures stand in the same shape** (their parts compared wherever they stand, whatever their colors); each gallery holds every scene check, the space checks included.

**What it costs.** No file per provider: one map of 14 KB and 97 KB of kits (6 bodies, 71 things a body can be, 13 tools, 7 gestures, 7 crests, 3 effect pieces, the meters and the panes). A figure is put together when the layer loads, about 33 parts and 4.9 KB in memory, 199 in under 60 ms warm. A gallery page carries only the types it stands (0.1 to 0.5 MB); an infographic's Spatial page carries only the figures its cards wear. Zero estate reads or runs; the PNGs are the emblems already retained.

## A scene beside another view of it

A scene's figure can stand in another page, beside another view of the same thing. An infographic's page holds its Flat drawing and this figure, and its switch shows either one in place. `scripts/pages.mjs` `figureOf(L, id)` gives the figure, its data and its scripts, and `pageOf` is that figure on its own page.

The page tells the runtime what to show with events on the figure, once the figure has `data-sl-ready`:
- **`sl-show`** with detail `{ choose: { <choice>: <option> }, at: <seconds>, play, captions }` shows the scene with those options, at that moment, playing or not, with captions or not.
- **`sl-hide`** pauses it. When the page passes a detail object, the runtime writes into it the moment it stood at (`at`), whether it was playing (`playing`) and whether captions showed (`captions`), so the other view goes on from there.
- **`sl-end`** comes from the runtime when a scene that does not loop itself reaches its end, so the page can play it on as its other view does.

Options the page gives, by `sl-show` or by the address's `choose=`, stand through Restart and a loop; starting over clears only what the person answered at a stop. While the figure is out of sight its keys are not taken, so they belong to the view in sight.

Two members let a scene show what a sheet of several traces shows in its Flat view:
- **A print track marked `said`** prints a caption: the words a panel of a sheet says on its sign, one step after another. While Captions is off, the face stands blank, and a scene with such tracks has Captions.
- **A thing's `dim`** (0 to 1) draws its colors and glow at that share, as a figure dims a part its trace does not reach. The kit is compiled once for each dim.

A page that holds the figure may also give its palette other colors by name (an infographic's Light theme does, as its figure is built), and nothing in the runtime changes.

## Binding sound effects

Give a scene an `effects` array to bind retained clips to an object's rig action or to a link arrival. A `cycle` stretches one clip to one cycle of the action, so alternating footsteps keep time with a rig. A `loop` plays continuously while the action is active. A `hit` plays once at the start of each action cycle. A link cue plays at the receiver when the flow arrives. The selected path determines which cues run.

A `passages` entry ties a station to a named way. Its `axis` defines the world-coordinate plane through the station's origin. When a moving object's center reaches that plane on the specified way, the scene starts the listed `responses` together. An `act` response starts the device or monitor rig and its bound sound. A `print` response changes a face's text or retained artwork. A response can name a `mover` to show that object's result. Moving the station or changing the travel speed retimes the whole response.

In [The Delayed Bag](data/scenes/delayed-bag-world.json), the tag reader starts the probability display and plays its confirmation tone. At the camera, the photo-eye, camera mechanism and detection display respond to the same passing case. Tag 417 has its own missed-connection result and tracking receipt. The film exporter reads these cues from the same timeline as the interactive player.

A narrator can follow a particular case through that same passage. A `say` track with `"on": {"cross": "infeed-reader", "mover": "hero"}` starts on that case’s first crossing of the reader on the selected path. Another case can operate the reader while the narration waits. The film uses the resolved crossing for its recorded line and captions. When a scene has a Scene Cues sheet, the export plays that sheet’s visual effects and recordings on the same clock.

A scene can show the passenger’s view alongside the operation. Its `inserts` declare positions in the viewport. An `insert` track names a position, a retained artwork asset and a duration. It can start at a time or on the selected mover’s first station crossing, just like narration. A later track in the same position replaces the image in place. Playback, seeking and the film export draw the same state.

A passage can also direct a camera move. Its `zoomBy` response multiplies the current shot's magnification, reaching full strength at the crossing. Its `lead`, `hold` and `release` durations shape the approach, reading time and return. These follow the same selected path as the scanner, including when the film stretches a passage for speech.

The warehouse binds boots, motors, latches, packing equipment and system tones to its existing actions and links. **Sound effects** controls that mix independently of **Voice**. Playback and effects follow the same clock. The player pauses the effects with the scene, positions them in stereo across the view, and lowers them under dialogue.

`scripts/synth.mjs` makes the room-tone and device clips (keyboard taps, a phone ring, an air-handling hum, a notification chime, a link dropout) from recipes in the tool: deterministic, the same bytes on every run, each retained once by digest with its catalog entry (`--check` says whether they match and writes nothing). The 13 original clips total 392,892 bytes. A scene page carries one URL and duration per clip it uses. The browser loads and decodes each retained clip once after interaction, with zero estate reads or runs.

## Directing a scene: the camera and the pacing

All of it is data in the scene, over the layer's house defaults (`data/layer.json`). A scene that says nothing gets the house's.

**The camera follows the direction.** The house direction turns the camera, in order:
1. to a flow under way, framed by its two ends (AGENTS.md rule 6: a scene that plays an execution follows it)
2. to a line said by a person or a thing, from in front of them (`front`), so their face shows as they talk
3. to a person or a machine going somewhere

It holds on each for a moment after it ends so it does not hop, and glides between them. A scene's own `direction` replaces the house's:

```json
"direction": {
  "rules": [
    { "on": "say", "listener": true, "view": "two", "zoom": 1.2 },
    { "on": "flow", "also": ["ops-dashboard"], "glide": 0.6 },
    { "on": "go", "orbit": 8 }
  ],
  "glide": 0.9,
  "hold": 1.2
}
```

A rule says:
- `on`: what it turns to (`say`, `flow`, `go` or `act`)
- `listener`: frame the one spoken to as well (the last other person who spoke in the chapter)
- `front`: come round to the front of the one it turns to (a line's speaker): the view's azimuth is measured from the way that thing faces. The camera takes the short way round. In the warehouse everyone faces their station, away from every view the scene declares, so without it a line shows the back of the speaker's head
- `also`: things kept in frame with it
- `view`: the view it frames from
- `zoom`: closer (over 1) or wider (under 1)
- `orbit`: degrees a second the camera turns round them
- `glide`: seconds to come there, 0 to cut
- `hold`: seconds to stay after it ends

**Shots are the director's.** A shot (`{ "shot": [things], "view", "start" }`) also takes:
- `seconds`: how long it holds
- `glide`, `zoom` and `orbit`, as a rule's
- `fixed`: lock it, so the rules leave it alone while it holds

The chapters' shots frame what no rule is turning to.

**People talk.** While a line is said (its voice heard, or, unspoken, its caption shown), the person saying it plays the layer's talk (`data/layer.json` say) over whatever else they are doing: the joints the talk moves (the head nodding, the mouth opening and closing) take its motion, and the rest keep theirs, so a person walking or pointing still does that. A line can name another action of its speaker instead (`"action": "react"`). Every type a scene has say a line declares the talk, and the checks hold it. The business world's people each have a mouth: a lip on the head and a `mouth` joint under it, with a dark inside that shows as it slides open (`designs/business-world/data/objects/people/AUTHORING.md`).

**People are heard.** A scene's `voices` are the voices its lines are spoken in, each FilmCraft's natural voice, the built-in one it falls back to, a pitch and a pace (`{ "id": "maya", "natural": "kokoro-sarah", "basic": "basic-female" }`). A person's thing names the one it speaks in (`"voice": "maya"`), and a line said by no one in the scene names its own (`"voice": "narrator"`). A scene with voices has every line spoken, and the checks hold it. The names a voice takes are the layer's (`data/layer.json` voice.speech: FilmCraft's).
- `scripts/voice.mjs` has FilmCraft speak every line, in one run, into `voice/` (never committed), with their list (`voice/clips.json`). A clip is named by its words, voice, pitch and pace: an unchanged line keeps its clip, a line two scenes say alike is one clip, and a clip no scene says any more is removed. FilmCraft is found through `FILMCRAFT_CLI` (`data/layer.json` voice.filmcraft: the release the business world's film speaks with, 0.20.1); on the owner's machine it is the portable release at `C:\temp\filmcraft-0.20.1\app\filmcraft-0.20.1-windows-x64-portable\filmcraft-cli.exe`, which spoke the business world's clips too.
- **Every voice is heard whole.** A spoken line's stretch of the scene, to the next spoken line, plays no faster than its clip and the gap after it take (`data/layer.json` voice.gap): where the scene's own time gives a line less, everything in that stretch plays that much slower, so a line is never cut off and stays with what it is about. The business world's pages cut 35 of the warehouse's 55 lines off at the next line; here none is. Two spoken lines that start together, or a chapter whose limit is shorter than its lines need, are findings.
- **The mouth and the head follow the voice.** `voice.mjs` also measures each clip's loudness, moment by moment, into its `open` (`data/layer.json` voice.open: how many moments a second, the gate under which a moment is a pause, the reference loudness, and how fast a mouth closes). While a spoken line is heard, each joint the layer's say moves (`say.moves`) stands as far from home as the voice is loud: `reach` is how far at the loudest, as a share of the way to an end of the joint's range (toward its max above 0, its min below), and `smooth` how many seconds of the voice it follows at once. The mouth (`reach` 1, following each syllable) shuts at a comma or a period and opens with the words; the head (`reach` 0.12, about 4 degrees, following 0.4 seconds at a time) rises with each phrase, a moment before its first word, and settles in the pauses. Maya's "One hundred new orders. Floor is already moving — let's get them accepted and stocked." shuts her mouth and settles her head for 1.4 seconds after "orders.", and her mouth for 0.3 after "moving". A negative `reach` nods the head down instead. The measuring is redone on every run from the clips as they are, in under a second, so changing voice.open needs no speaking. FilmCraft's speech keeps no word timings (its Whisper transcript would, after a 154 to 293 MB download); its own pause finder measures loudness the same way.
- The page plays each line's clip while the line is said: from where the scene is in it, at the speed the scene plays, paused with the scene and while the page is hidden, never two at once. While a voice is heard, its clip keeps the scene's time (what is seen follows what is heard, and a clip still on its way holds the scene), so a slow frame never makes a voice skip; a clip that falls behind is put back in step past `voice.drift`. **Voice** turns the voices on and off (on a scene with voices), and **Captions** the captions (on every scene that says lines, spoken or not); the viewer's choice is kept in their browser. On a scene whose lines are not spoken yet, Voice says so, and Captions can still put the captions away. The owner, 2026-11-22: “I need to be able to turn captions off.”

**Size.** A thing's `scale` stands it that many times its type's size: one number, or one each along x, y and z. A truck at `"scale": 2` stands twice its type's height. What stands near it is placed for the size it had, so it may need to move too: its `at`, and the `to` of the tracks that bring it there.

**Pacing.** A scene's `pacing` sets:
- `pace`: the whole scene's speed (1 as written, 1.5 faster)
- `chapters`: a chapter's own `pace`, or a `limit` in seconds it is fitted to, as in `{ "reserve-stock": { "limit": 20 } }`
- `chapterMax`: a cap every other chapter keeps
- `lines`: the least and most a line's caption shows, as played (the house keeps 1.2 to 12 seconds)

Everything in a chapter (moves, actions, lines, flows) plays at its rate, and the clock, the chapters and the choice's stop move with it. The checks resolve every chapter a pacing names and every thing and view a rule names, and hold every moment of every path, paced, to a number.

**Viewers** have Speed beside Play: the layer's speeds in turn (1×, 1.5×, 2×, 0.5×).

**The person's camera holds.** The owner, 2026-11-24: “I need to have full control of the camera in 3D spatial mode. It should not be auto-driving the camera, otherwise it conflicts with my ability to move the camera”. The camera follows the play until the person moves it; from then on it is theirs, and nothing asks it to follow again but their own camera tools (Top, Tilted, Fit, Follow): not a jump to a chapter, not Restart, not a page telling the scene its moment (`sl-show`, which once re-armed the following on every tick), not a redraw. The choice is kept in the browser like captions (`follow`), so a scene shown again opens with the camera still theirs. The workspace layer's look walks it (`--swipe` across the scene, then `--read` of the camera tools, which stay unpressed).

**The camera frames clear of the panels:** the toolbar and chapter at the top, the caption and clock at the bottom, and, on a wide canvas, the readout beside it (`data/layer.json` layout clear).

**Zoom is the layer's own.** The camera is held to `data/layer.json` camera.limits, not the app diagrams' limits: it comes up to 40 times closer than the scene's whole view (the diagrams stop at 3), close enough for a face. A scene borrows no limit set for another kind of thing (AGENTS.md rule 13); the warehouse used to stop at 3.

**Arrows are declared.** A link's arrow is drawn as its own `show` and `route` say, else the scene's `arrows`, else the layer's (`data/layer.json` arrows: always, on an arc):
- `show`: `always` (dim until something flows along it, bright while it flows and after), `flowing` (only while something flows along it) or `never`
- `route`: `arc` (through the air) or `floor` (straight from the top of the ground under one end to the top of the ground under the other, `arrows.floor` above it; between two levels it slopes from one floor to the other)
- `tone`: the color its arrow and its dots take, so a path's meaning reads the same wherever it runs (absent: the spatial policy's edge and dot colors)

A flow's dots go the link's way whether its arrow shows or not, riding on it on the floor. **Arrows** beside Captions puts them all away and back (on a scene with links), and the viewer's choice is kept in their browser. The warehouse declares `"arrows": { "show": "flowing" }`.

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

It was carried over once from the business world's episode, and the scene is its data from then on (`data/scenes/warehouse-that-thinks.json`). It has grown as data since: ribbed steel walls, four window bays, its arrows and 13 sound effects. The carry tool and its profile were retired on 2026-11-28 (the owner: “We need to create foundational invariants that can replace these bespoke scripts”):
- run again, it wrote the scene from the episode and erased everything the scene had gained;
- the business world's other episode has no floor to carry;
- the [consolidation plan](../learning-studio/Learning-Experience-Consolidation-and-Retirement-Plan.md) removes the business world and names the tool among what goes.

A scene from another layer is written as scene data under this contract, by the agent loop or by hand.

**What the layer's rules found.** The warehouse's counts fall after the decision, on every path the decision can take. Fulfilled orders, for one, go from 80 to 72 after “Assign another robot”, and packed goes from 92 to 90 whichever option is chosen. The beats after the branch carry tallies lower than every option leaves. The business world's checks and the Scene Builder's plan rules (`src/lib/learning-scene-world-plan.js`, `designs/learning-studio-scene-builder/world.mjs`) test each beat's tally alone. None follows a count along a path, though the composer's prompt says a count never goes down. Here the rule is data (`{"rising": "<series>"}`), checked on every path. The carry tool raises the three counts to the most an option left them, and prints each repair. The episode's own data is still wrong at its source.

## Making a scene with the models: the agent loop

`scripts/loop.mjs` makes a scene from a request in words with the estate's models, holding it to the same checks an agent's scene is held to, and writes `data/scenes/<id>.json` and nothing else. It is new, written clean on this layer: nothing of the consumer's old Scene Builder is used or followed (the owner, 2026-11-21: "It was implemented wrong and never made it to production grade and is therefore throwaway code. … No context contamination allowed.").

```
node scripts/proof/cli-session.mjs | node designs/scene-layer/scripts/loop.mjs <scene-id> --request "<words>" [--again]
node designs/scene-layer/scripts/loop.mjs --account <scene-id>                      the scene as the judge reads it; no session, no run
node scripts/proof/cli-session.mjs | node designs/scene-layer/scripts/loop.mjs --declared   the models' declared contracts; reads only
```

- **The models.** `ask-model` writes (a governed model request, the answer's JSON Schema in its response policy; the estate resolves the provider, DeepSeek Flash by default today). `ask-system-one` judges: TypeSafe's System One, typed questions about a state, answered by probabilities, no text. Both are asked through the Host API's own admission, output and evidence operations, as the signed-in person, whose CLI session comes on stdin and is never shown; every run is in their run table.
- **The stations**, each its own loop with no cap on rounds, stopping when a round changes nothing (`data/loop.json`, `contracts/loop.draft.schema.json`): the **brief** (title, about, and every item the scene must show, `contracts/brief.draft.schema.json`); the **work** (the scene, held to `problems()`, each finding told back in its conversation, and any item no scene of this layer can show declined with why); the **review** (one noul per item over the scene told in words, `--account`; an item under 0.7, or a decline the judge does not accept, goes back to the work's conversation). What the review still does not find is said, never hidden. A run with no answer is asked again, three in a row stop it; a provider's refusal, failure or an uncertain admission stops it, as it is (no other provider, no retry of an uncertain admission).
- **What the live runs taught the layer** (2026-11-21): one `ask-model` run wrote a billboard scene that held every check, yet its car drove on the grass and its burger floated far from the board. So types declare **ways** (the freeway's four lanes) and a move names one (`along`), never coordinates; types that are stood on are **surfaces**; and the **space** checks (`data/layer.json` space) measure what a viewer would see: a thing on a holder stands within it and is not sized by it, and no two things stand in each other, at home or where the scene leaves them. The account tells the judge which way each printed face looks (toward, side-on or away from the road beside it and the camera), and the brief says whom a thing meant to be read faces.
- **The results.** The billboard request: 4 runs, about 28,000 tokens in and 1,500 out; every item found, the board facing the freeway, the car on the east lane, the burger on the board. A talking scene at the loading dock: the lines spoken and heard, 7 of 10 items found, and three the layer cannot yet show or the judge cannot yet read (a head turning to look; where the camera stands; a sign the dock has no face for). Its second try stopped when an admission took longer than its 15-second timeout.
- **Next.** The labels and frames a viewer sees, measured from the camera's own math before a scene lands (labels clear of each other within a shot's budget, a shot's things large enough to read); the account telling where the camera stands; and then the old Scene Builder and the business world's story player removed from the product together, once the owner has seen this loop work (the owner's choice, 2026-11-21).

## A scene that plays a run

The owner, 2026-11-25: “When I increase the store count to 100, I should see 100 stores.” And: “the object counts in the simulation must map to the situational metrics.” The controlling requirement is the [SRE spatial simulation product specification](../simulation-layer/SRE-Spatial-Simulation-Product-Specification.md): every declared entity and every active batch and attempt individually represented, selectable and inspectable, at every distance, with no cap or sample, and complete only in the application. A scene can play a run of a model of the [simulation layer](../simulation-layer/README.md), and everything that stands for a count stands as many times as the run says ([the rule](../../docs/contract-driven-spatial.md#a-scene-of-a-situation-stands-the-situations-counts)). It is still data. Four members of the scene contract, each once for every scene:

- **`model`:** the model the scene plays (its file, read where it lives), the hour it opens at, its pace (seconds of the run a second of play) and its words. The page carries the model resolved at a situation (`script[data-sl-model]`): `figureOf(L, id, { model })` takes a host's, else the model's defaults. The page runs it with the simulation layer's engine (`public/js/simulation-model.js`), the same run every other view reads. The scene's time is the run's window, and its clock says the time of day.
- **`populations`:** a member for every member of one of the model's populations (stores, partners, regions), or for every unit a stage stands at the moment (pods).
  - Members stand in rows, in the model's groups (districts) as square as the most a row allows, or at the member of another population they belong to (each region's pods in that region).
  - Each member wears its tone on a marker and on its parts painted tint: the state of its latest item, or its unit's state.
  - A population of any size is drawn at once, by one instanced draw for each part of its type (WebGL's instanced arrays; the engine's own painter, member by member, where they are missing).
- **`piles`:** one token for every item standing in some states (at a stage, when one is named), in rows and layers, each in its state's tone, at a point or at each member of a population (a partner's own pile). A pile of 101 is 101 tokens.
- **`flows`:** a dot for every item entering a stage. It travels from where the item was (a thing, or its own member of a population) to where it goes over the seconds of play before it enters, so a busier minute sends more dots.

A member, a unit or a pile is picked like a thing, and its card (`[data-sl-model-card]`, the page's markup that the runtime fills) says what the run says of it now:
- a store's district, and every batch it sent today with its state;
- a unit's state and the slots it holds;
- a pile's count in each state, and the batch waiting longest there.

`problems()` holds a scene's model to it: every population, state and stage the scene names is one the model declares (a stage that stands only in some situations may be named), and the model resolves at its defaults with nothing found. `data/scenes/retail-closing-world.json` is the first such scene, the retail closing day. The simulation layer serves it at a situation's address, with the situation as a form over it.

**In the application** (2026-11-25, the product specification's steps 1 and 2): these members are the app's scene contract's (`contracts/content/scene.schema.json` v3: `model`, `populations`, `piles`, `flows`, under `$defs` `run`, `population`, `pile`, `runFlow`), and `public/js/scene.js` plays them. An infographic declares them as its `world` (`contracts/content/infographic.schema.json`), each population naming the things it stands in place of and the run the illustrative item its items stand in place of (`stands`, never stood in Spatial), and its Spatial view (`src/lib/infographic/spatial.js`) stands them; a workspace's `simulation` sets the run at its situation (`src/lib/workspace/render.js`), and the scene figure resolves the model with the same engine (`src/lib/simulation.js` over `public/js/simulation-model.js`). The app's runtime goes further than this design's:
- a member's place depends only on its number: rows of the population's columns, in blocks of a group's size that fill square shells, so adding members moves none;
- every token is its own pick (`@item:<i>`), a batch with its card (its members, its state, where it stands and with how many, every attempt, what happened to it);
- **Find** picks a member by its name or a batch by its identity and frames it once among its neighbors (the world's `around`), and **Follow** keeps it framed as the run moves it; the camera frames it clear of the open card;
- labels never cross: a label that would overlap one already placed stays hidden;
- a population may hold what its members record and no item carries yet (`holds`: a store's transactions since its last batch), a token each on the member, drawn from one buffer however many there are, each its own pick (`@held:<population>:<member>:<n>`) with its card;
- an infographic's thing may print its value in the world (`spatial.plaque`: a sign over it with its name and one of its faces' words, the situation's value as the workspace gives it), so every situation element reads in the world, not only on its card;
- the scene keeps the run's own moment: the page's trace time (an infographic's Flat clock) is another clock.

**Every occurrence its own, to the transaction** (this design, 2026-11-25, after a review of the application; the owner: “Make sure it's granular”). Every receipt, status read and attempt is an occurrence with its own identity, moment and parent, in selection and on its card. The contract gives it as data, once for every scene:
- **A population's `holds`** draws what each member has recorded and no item carries yet, a token each.
  - Each record is picked by its index from the run's start (`@rec:<member>:<n>`). It is the same record while it waits, after a batch carries it, and when that batch's records are laid out, so a picked receipt never turns into another.
  - Its card gives when it was recorded (or when it will be), its member, and that it waits or which item carries it, with that item's state as it moves on.
  - `shade` shades the tokens as a three-dimensional checkerboard, so thousands read apart.
  - `open` is where an item's records are laid out over its token when **Show its receipts** is pressed on its card (the runtime's `[data-sl-open-run]`). An item's card names its first and last record and how many.
- **`polls`:** every status read the model asks is a dot from its member's place to the thing that answers it, then a pip piled there for the pile's window.
  - Each read is its own pick (`@read:<item>:<n>`, named by `name`, e.g. `S-068·2·R3`), at its own moment: the item's first poll, plus its number times the poll interval.
  - Its card gives when it was asked, its member, its item, and the item's state then.
- **`attempts`:** every attempt of the model's call stage is a dot from a thing to its partner's lane, then a chip in that lane while it is open.
  - An expired attempt waits in a tray at the deadline for the tray's window. The chip's tone tells a first attempt, a retry, and one past its deadline apart.
  - Each attempt is its own pick (`@att:<n>`, named `S-068·2·A1`).
  - Its card (headed by the words' `anAttempt`) gives its item, its member, its partner, when it started, its deadline and its outcome.
- **Find** takes every one of these names. The arrow keys step to the nearest occurrence that way.
- Selection gathers nothing: the candidates are streamed one by one, so a pick at hundreds of thousands of receipts is the same as at ten.

`problems()` holds that a population's `holds` names what the model's items carry, that `polls` has the model's polls to play, and that `attempts` names a call stage. The simulation layer's check holds the run behind every occurrence (each record pending or in one batch, each batch's reads and numbered attempts), and its walk (`designs/simulation-layer/scripts/walk.mjs`) uses each one in the browser.

## A Flat drawing in relief: drawing parts

An infographic can stand in Spatial as its own Flat drawing (the infographic layer's relief: `designs/infographic-layer/scripts/relief.mjs`), so the grammar holds a few draft members for it, each generic and none naming an infographic:

- **A drawing part** (`mesh: "drawing"`, `drawing: "<piece>"`): a piece of the scene's drawing (`scene.drawing.src` serves every piece as an SVG of the drawing's own renderer) on the face of its box, cut to its outline and as deep as its box. The runtime draws each piece once into an image (the page's own `@font-face` and the artwork held inside it, six at a time: `solid.light.drawing.together`); the solid engine stands it on a square, slices behind it where it is solid so it shows its side from an angle, lets it cast the key light's shadow and take it (softer the farther what casts it stands; only what stands clear of it, `casts`), and otherwise draws exactly its pixels. Pieces stand on parallel planes, so they are drawn far to near along the way they face, which is exact.
- **Two joints a 2D type moves by:** `scale` grows what it carries about its pivot across the plane its axis is normal to (its value a size against its home's), and `light` moves nothing and shows only the parts it carries, as much as its value says. A joint may carry no parts of its own, only the joints below it, and a type's fixed parts may be none.
- **Smooth actions** (`ease: "smooth"`): each joint eased between the keys either side that name it, so a key names only the joints it moves, as the infographic layer's runtime plays a 2D type.
- **A thing's channels** (a `tween` track: `show`, `rise`, `draw`), as a Flat tween moves them: how much of the whole thing shows, how far below its place it stands, and how much of the route its drawing parts reveal along (`reveal`: the route in the drawing's own units, and how far either side it reaches) is drawn. **A link runs through its own points** along a standing page (`points`), as its drawing runs.
- **A drawing's words** (a drawing part's `words`, and a print track's `words`): the faces of the drawing whose words a print track changes; the runtime draws the piece again with the words printed there, set where the drawing sets them (the attribute the drawing's source names marks them), once for each set of words.
- **A drawing stays sharp at any size:** its pieces are mipmapped (drawn to the nearest power of two first) and filtered along a slant; a dimmed drawing shows less of itself, as a Flat drawing dims a part.
- **The rig rules of a drawing:** a type every part of which is a drawing moves a picture on a page, not a mechanism. Its joints are its 2D type's, held to that type's rules where the 2D type is checked, so the rules of contact (a pivot touching what it turns, a slide staying on what it slides on) are not its own; it holds what makes a rig a rig (the actions a pick and an arrival play, each joint after its parent with its home in its range, every action's keys in order and in range). Every other type holds the shipped rules (`src/lib/spatial-rig.js`) as before.

## Architectural sovereignty, as a world

The owner, 2026-11-28, on the infographic layer's *Architectural sovereignty* poster (`designs/infographic-layer/infographics/architectural-sovereignty`): “Okay, now let's create a 3D spatial world simulation out of this poster.”

The camera opens outside a Mars station. A service manipulator bolts to the circular end of a pressure vessel. Its probe reaches a plumbed inspection fitting on the same bulkhead. Docked modules, their connecting passages, coolant pipes and hinged photovoltaic wings establish the rest of the station. Drag to orbit the fitting or press Play to follow the work. [Open the world](http://127.0.0.1:4180/designs/scene-layer/scenes/sovereignty-world)

Mars uses the Viking color mosaic. Both service manipulators use articulated UR5e link geometry with an inspection probe. The remaining 22 poster subjects have duties aboard the station or its relay. The equipment is independently modeled and can be inspected from any angle. [Viking mosaic](https://www.mars.asu.edu/data/mdim_color/) · [UR5e geometry and license](https://github.com/google-deepmind/mujoco_menagerie/tree/79a68d43c43bf2a2b281495be4c0fe7759506db2/universal_robots_ur5e)

| Poster subjects | Installation and operation |
|---|---|
| Code tile, agent tile, churn tile | The service-bay console releases a patch. A captive crawler follows the weld with its probe. A copper changeover blade switches the supply feed. |
| Brain, checked shield | A read head traverses the reference memory. A separate verifier drives a seal into its keeper. The definition stays aboard during a supplier change. |
| Provider layers | Four compute cartridges carry their own identities. The active cartridge unlatches and drives along the exchange rack to the parking socket. The reserve enters the vacated socket and latches. |
| Geared shield | A two-pole contactor switches the actuator bus. Admission closes the contacts for the pulse. Refusal trips the red flag with both contacts open, and the adjacent recorder indexes a receipt. |
| Starfield, satellite, globe | The optical star tracker acquires a guide field, the communications dish steers the beam, and a free-flying relay carries the downlink in Mars orbit. |
| Earth horizon, world map | The outboard communications bulkhead displays an archived Earth-orbit frame and its ground contact. The handoff changes the selected site from Goldstone to Madrid. The monitor plays a NASA archive frame. The map uses Natural Earth coastlines. [NASA STS-114 frame S114-E-6076](https://images.nasa.gov/details/s114e6076) · [Natural Earth land](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/) |
| Model medallion, broken link, environment cube | The model interface and coding endpoint share a keyed umbilical on the lab hull. Its plug withdraws when upstream access ends. The endpoint displays the outcome of the supplier choice. |
| Flask, AI chip, conveyor | A captive carousel indexes a sealed cell under an optical reader. The controller samples it using a calibration shutter. After admission, the manufacturing arm inspects its fitting and the rack-mounted shuttle carries its clamped sample to the end stop. |
| Terminal, warning, server, intruder | The maintenance terminal submits a request and the amber reflector sweeps. On the ungoverned path, the foreign service tap seats and the flight rack trips. On the governed path, the rack stays nominal. |

The six destinations of a projected command operate different hardware. The coolant valve meters a return, radiator vanes expose cooling fins, a survey camera slews, an array regulator switches a solar string, the momentum wheel spins and the optical terminal points its apertures. The hull carries the service plumbing, cable trays, connector blocks and thermal enclosures between the instruments.

Six chapters span 116 authored seconds and 92 seconds on each chosen path. At the first choice, binding to the supplier leaves the endpoint without a provider and continuity falls to 64%. Binding to the capability allows the replacement to serve at 100%. At the second choice, ungoverned execution reaches one system. Governed execution records one refusal and reaches zero systems. These values come from the design timeline.

The placements, choices and instrument readouts live in `data/scenes/sovereignty-world.json`. The original orbital hardware and new instrument types live in `data/objects/orbital-hardware.json` and `data/objects/station-instruments.json`. The shared instrument model is built by `data/models/sources/orbital-instruments.py`. Its `--check` mode rebuilds the model and compares its bytes with the retained GLB. The asset generator's header lists its dependencies and offline input option.

**Model surfaces and lighting**

The design player resolves a solid from the Craft catalog or from `solid.imports` in `data/layer.json`. An imported model declares its source, credit and SHA-256. Each GLB is served locally by digest and shared across placements. The player loads its geometry and decodes embedded textures before playback. The WebGL material reads base color in sRGB, tangent-space normals from the normal map, roughness from green and metalness from blue in the glTF packed material texture. The software fallback draws the solid geometry in its base color.

A scene can declare its background, key direction, fill light exposure and shadow properties. Mars and the station share the key light. The thermal blankets, service fitting and solar wings have their own surface materials. The station loads four local models, shared across all placements. The instrument library includes the material maps, markings, archive frame and ground map in its GLB.

- **A light joint on any object.** The relief's `light` joint (a lamp turning on, a mark popping in) now serves any type. The shipped rig rules know only joints that turn or slide, so the layer's checker (`scripts/layer.mjs` `rigProblems`) holds a light as a joint that stays where it is: its parts touch what they ride on, and its range, home and keys sit within 0 to 1. Before this the checker threw on any type with one.
- **Product marks.** The infographic layer's ecosystem catalog (`designs/infographic-layer/data/ecosystem.json`) is among the catalogs scenes bind from, so a scene can stand a product by its own mark.

**What this design draws, and what the build needs.** The readout's values are drawn for this design. A world of a situation stands the run of a model ([the rule](../../docs/contract-driven-spatial.md#a-scene-of-a-situation-stands-the-situations-counts)), and the simulation engine (`public/js/simulation-model.js`) cannot yet move an item to another member of a population when its own stops answering. “Swap providers without losing continuity” is that move. When the owner approves this world, the build will:
1. add it to the engine and its model contract: a call whose callee fails over to the next live member;
2. write the model of this situation: sources, providers, the gate and sites, with the churn and the intrusion as its scenarios;
3. play the run in the world, as the retail closing world does.

The design plays locally from its scene data.

### Export an authored scene for YouTube

The repository's [video producer](../../scripts/video/README.md) films the WebGL canvas at the edition's native dimensions. Timed shots can interpolate from `zoom` to `endZoom` while following their subjects. The [station production](../../scripts/video/productions/architectural-sovereignty.json) declares the complete YouTube film, a vertical inspection and a narrated branch cut.

```sh
npm run video -- render architectural-sovereignty --edition full-film
```

The original `node designs/scene-layer/scripts/video.mjs <scene-id> <output.mp4>` command uses the same producer.

## Finishes: the station's surfaces on every part

The owner, 2026-11-28, after the arm and Mars: “Let's make the other objects adopt the same realistic texture so that they don't look cartoonish.”

The station and the arm are models whose bodies carry physical materials (base colour, normal and roughness maps). The poster's objects are shapes of the part grammar, and a shape had one flat colour and the light's single finish for parts. So a part can now wear a **finish**: one of the layer's physical surfaces, lit as a model's body is.

- **The library** (`data/layer.json` `solid.finishes`, `contracts/layer.draft.schema.json`) holds the station's own materials, with its colours, metal and roughness: aluminium alloy, machined aluminium, brushed housing, graphite alloy, ceramic white, gasket, insulating collar and anodized amber. It adds a graphite powder coat and a gloss bezel. Two finishes take the part's own tone: anodized and enamel. A finish is data, so a new one needs no code.
- **The grains** are tileable maps made from seeded noise by `scripts/finishes.mjs`: brushed (the arm's machining, made the same way), cast, paint and rubber. Each grain is a normal map plus a finish map in glTF's packed channels, kept by digest in `data/artwork`. `--check` makes them again and compares them byte for byte.
- **A part names its finish** (`"finish": "aluminium-alloy"`, `contracts/objects.draft.schema.json`). Every finish named must be in the library, and only a shape of the grammar may wear one; `scripts/layer.mjs` holds both.
- **The engine** (`scripts/solid-engine.js`) lays a finish's grain over the part's own surface from its three sides, blended where they meet (triplanar). A finish's colour stands in for the part's.
  - The grain keeps its size on any part, and moves with a part that turns or slides.
  - Its maps load once for the page, and only for the grains its parts wear.

**Two objects first** (AGENTS.md rule 7): the coding station and the agent robot (`data/objects/sovereignty-sources.json`, a recipe since the generator that first wrote them was retired: [objects are their recipes](#objects-are-their-recipes)).
- The neon edge strips became physical trims: machined aluminium, a gloss bezel, violet anodizing.
- The desk is powder-coated, with a ceramic worktop and rubber keys. The robot has a ceramic shell, aluminium limbs, graphite joints and a gloss visor.
- Only what really gives light still glows. The monitor is a dark editor screen that brightens as the typing runs; the robot's eyes are small lenses in dark rims; its badge, mouth and antenna tip are dimmed indicators.

**Then the other seventeen.** The owner, 2026-11-28: “yes, do the other seventeen.” One rule dresses them (the `station` dress in `data/objects/sovereignty-hub.json`, rules as data that each type names):
- A part that names a finish keeps it.
- A small lamp or bead that gives light keeps its glow, and so does every part of a light joint, since its value is how much light it gives.
- Any other glowing part was the neon edge recipe, so it becomes a physical trim: bright aluminium for a pale tone, and anodizing in its own tone for the others.
- Every other part wears its colour's finish: powder coat for dark, graphite for slate, machined aluminium for metal, ceramic for white, gasket for a shadow, amber anodizing for gold, solar glass for blue, gloss for a mix, and enamel for a tone.
- A type's own choices come first:
  - the core's meaning cluster and the globe's wave stay light, and so do the beacon's beams;
  - the globe itself is glass;
  - the terminal's keys are rubber;
  - the intruder's cloak is matte.
- Each provider's neon edges became violet trims and an LED bar per plate, which is what lights as it serves.

The library gained gloss and matte in a part's own tone, and solar glass.

**A scene dresses a shared type with `wears`** (`contracts/scene.draft.schema.json`): a thing names a finish for each colour its type paints, and a part of that colour that gives no light and names no finish wears it. So the world dressed its conveyor (the business world's) and its evidence archive (the app's) without changing either; every other scene keeps them as they are. `scripts/layer.mjs` holds each finish to the library and each colour to one the type paints.

[The objects, up close](http://127.0.0.1:4180/designs/scene-layer/scenes/sovereignty-objects) (`data/scenes/sovereignty-objects.json`) stands all nineteen and the service arm on seven station modules. The camera holds each module's objects in turn, six seconds apiece.

**What it costs:** 8 grain maps, 190 KB, cached by digest; a page loads only the grains its parts wear. A finished part reads each of its two maps three times per pixel. There are no estate reads or runs.

**Not in the repository:** the station hull's model, `orbital-service-hardware`, was made by a Python script outside it (`/private/tmp/sfx-orbital-src/station.py`, with trimesh, PIL and scipy). The same is true of the arm's and Mars's conversions (`make.py`). Until they are brought in (AGENTS.md rule 19), those models cannot be made again from the repository.

## The AI Techniques field guide's objects, in 3D

The owner, 2026-11-28, on the sixteen moving props of the field guide's illustrated posters (the infographic layer's [In motion](../infographic-layer/README.md#in-motion-the-main-objects-redrawn-in-vectorcraft)): “make the props into 3D objects for the world scenes”.

[Open them](http://127.0.0.1:4180/designs/scene-layer/scenes/field-guide-objects) (this layer's server, design data). Each prop becomes a type of this layer's catalog (`data/objects/field-guide.json` and its `-airport`, `-packing` and `-workshop` files, recipes: [objects are their recipes](#objects-are-their-recipes)), in the one part and rig grammar, every part wearing one of the finishes and only what gives light glowing, its `run` acting out what its 2D prop's run does. The scene (`data/scenes/field-guide-objects.json`) stands each poster's objects on one side of the floor, facing out, and the camera holds each side in turn from outside it, eight seconds apiece, so nothing stands between the camera and what it holds.

| Side | Objects and their runs |
|---|---|
| The airport | `fg-baggage-belt`: the yellow hard-shell suitcase (gloss shell and ribs, a matte navy strap, rubber handles) rides a steel roller belt in to its stop, its bag tag swinging. `fg-baggage-scanner`: the suitcase rides in under an open steel gantry, its magenta beam flaring twice, its roof lamp lighting. `fg-security-camera`: the white head pans on its ball joint, its faint magenta beam brightening as it settles, its red lamp blinking. |
| The monitors | One for each AI technique, a display on a pole: `fg-route-screen` (search: the route lights stretch by stretch to the plane), `fg-rules-screen` (logic: each rule's result lights in turn), `fg-probability-screen` (the heat pulses, the likely spot moves down its lane, the bars update), `fg-xray-scan` (classification: a scan line sweeps the x-ray and the contents light), `fg-detection-screen` (neural networks: the corner brackets close in on the bag and lock), `fg-tracking-screen` (language models: the record lights, the reply is drafted line by line). |
| The packing station | `fg-ready-gate`: the sign, strips and lamps turn from red to green and the two barred leaves swing open toward the viewer on their real hinges (the 2D prop had to slide them). `fg-barcode-scanner`: it tips out of its cradle and its green fan reads. `fg-parcel-box`: the kraft flaps fold shut one after the other and the tape seals. `fg-gold-mailer`: a red line sweeps the label's barcode and a green check lights. |
| The workshop | `fg-electric-motor`: the copper windings warm from dull to bright, the heat rises over the fins, the coupling spins up three turns. `fg-thermal-camera`: the imager's screen heats up and its reticle closes in and locks. `fg-diagnostic-tablet`: the tiles light in turn and a modelled finger presses the thermometer tile. |

**A screen wears its picture.** Each display's glass is the 2D picture drawn front-on for it (the infographic layer's `screen-route`, `-rules`, `-probability`, `-xray`, `-detection`, `-tracking`, `-thermal`, `-tablet`): one face for the glass and one for each layer that lights, a hair apart. What lights is a face on a light joint; what moves across the glass (the likely spot, the scan line and its cursor, the brackets) is a lit part of its own on its joint. Each lit layer also lights a small indicator lamp on the bezel, the part its joint carries.

**One piece for every scene: a face lights with its light joint.** A light joint showed only its parts; a face it carried stayed whole. Now a face on a light joint shows as much as the joint's value, art or print (`scripts/scene.js`; the contract's `joint.type` and `face.joint` say so), which is what lets a screen's layers light one by one.

**How they were made.** The belt and the gate first, by hand, for the owner to try (AGENTS.md rule 7); the owner, 2026-11-28: “yes, do the other fourteen.” Three makers then modelled the scanner and camera, the packing station and the workshop at once from one brief, each in a draft file of its own and looking at its objects from several sides, while the six monitors were written here; the screens' pictures were drawn by the makers of their 2D props. Their generators stood whole in one script until 2026-11-28, when each moved onto recipes type for type (the monitors one piece with parameters, the bags one rider) and the script was retired. The drafts are gone.

**What it costs:** 177 KB of object types for the sixteen and 6.7 KB of scene. The screens' 35 picture layers are 873 KB in the infographic layer's catalog, loaded once by digest. No models. There are no estate reads or runs.

## The delayed bag, as a world

The owner, 2026-11-28, with the field guide's poster *AI Techniques: six ways to reason about a delayed bag*: “Now, let's build out the realistic 3D world scene”.

[Open the baggage hall](http://127.0.0.1:4180/designs/scene-layer/scenes/delayed-bag-world) on the local scene design server. The interactive scene and the revised film read the same shots, case movements, captions and equipment states from `data/scenes/delayed-bag-world.json`.

The yellow case carries tag 417. It leaves induction, passes the routing photo-eye and the automatic tag reader, enters the inspection camera’s field and rolls onto the accumulation conveyor. The other cases enter behind it or queue ahead of it. Each travels the named ways of the same conveyor at the line speed. The tag read lands at 21:42 against a 21:39 cutoff in this staged incident. The final tracking display tells the passenger where the bag was seen and that loading is pending.

The six techniques act on different evidence. Search compares routes, logic removes the closed gate, probability updates the likely lane after the read, classification marks the missed cutoff, the camera detects a suitcase and the language model drafts the update from the record. The camera frames the equipment and its section of conveyor. As the yellow case approaches a reader, the shot eases in, holds the result long enough to read, then opens back up. The induction and outfeed use smaller moves.

The shell combines structural bays, trusses, worklights, conduit, textured concrete and a blue-hour terminal beyond the modeled apron. The conveyor, readers, camera, cases and staging dollies are modeled objects. The monitors use the field guide’s VectorCraft artwork. PhotoCraft crossing markings and the two original ImageGen surfaces are retained in the scene artwork catalog.

Render the film from the repository root. Its one production, [scripts/video/productions/delayed-bag.json](../../scripts/video/productions/delayed-bag.json), films the scene's own shots under its title card and speaks its own eight lines, one for each chapter. The producer delivers the movie, timed subtitles, shot sheet, thumbnail and receipt together.

```sh
node scripts/video/produce.mjs render delayed-bag --edition full-film
```

## Great Lakes Motorworks' objects, in 3D

The owner, 2026-11-28, with the illustration *Night Shift at Great Lakes Motorworks* (the infographic layer's [real-world workflows](../infographic-layer/README.md#real-world-workflows-the-motor-repair-shops-objects)): “build out the objects in our inventory for creating real world scenes”, and “the craft suite is powerful with its vectoring, lighting, and texture capabilities”.

[Open them](http://127.0.0.1:4180/designs/scene-layer/scenes/motorworks-objects) (this layer's server, design data). The seventeen objects of the shop, each a type of this layer's catalog (`data/objects/motorworks.json` and its `-testbay`, `-machines`, `-winding` and `-people` files, recipes: [objects are their recipes](#objects-are-their-recipes)) at full size in metres, in the one part and rig grammar, every part wearing a physical finish, its `run` acting out what it does in the shop. The scene (`data/scenes/motorworks-objects.json`) lays them out as the picture has them, the crane bay in the middle, and holds each area in turn while its objects play.

| Area | Objects and their runs |
|---|---|
| The crane bay | `mw-overhead-crane` (after `hoisted-rotor`): the yellow single-girder bridge crane on its runway; the bridge and hoist carry the rotor over on its violet slings, it swings and settles, the hook lowers it and brings it back. `mw-stator-stand` (after `motor-stator`): the finned stator, its end windings a woven crown of copper lap coils, in its rewinding stand of plummer blocks, tyred rollers and a geared handwheel; it indexes round on its rollers while its copper warms. `mw-rotor-rigger` reaches up to steady the hanging rotor; `mw-winding-technician` leans in and laces the coil. |
| The winding materials | `mw-parts-cart`: its wire reel turns and its casters swivel. `mw-wire-reel`: the reel of magnet wire turns on its payoff rack. `mw-steel-coil`: the coil turns on its yellow V-cradle as its lap is drawn off. `mw-stator-core-cart`: nine slotted cores on edge; it rolls forward on its turning wheels and back. |
| The test bay | `mw-test-cell` (after `test-cell-motor`): yellow posts, perforated lower panels, tinted glass, open at the front; its violet strip lights come up and its motor runs up with its coupling. `mw-test-console`: the start button sinks and lights, the lamps step on, the stop button sinks. `mw-thermal-technician` raises his imager and its screen lights hot. |
| The machines | `mw-hydraulic-press` (after the picture, behind its fence): the beacon lights, the ram comes down onto the bolster, dwells and rises. `mw-cnc-lathe` (seen through the doorway): the doors slide shut, the work lamp lights, the chuck spins up and runs down, the doors open. |
| The front of the shop | `mw-crated-motor`: its terminal lid lifts, the shaft runs up on test. `mw-tool-cart` (after `tool-cart` and `cordless-drill`): the drill's chuck spins in a burst and a caster swivels. `mw-frame-castings` (after `motor-frame-castings`): the inspection tag swings and turns from amber to green. `mw-wall-lantern`, on the crane's columns: the bulb flickers on and settles. |

The three people stand on the walking engineer's body plan (`data/objects/approval-studio.json`: legs, body, head, mouth, arms, with forearms), each with `run`, `walk`, `talk` and `point`, so a world can use them; no two are the same shape (build, headwear, what they hold).

**The people are sculpted.** The owner, 2026-11-28, on people stylised, not photographic: “address these gaps”. Photographic is beyond this engine (it draws no skinned mesh and no photographed skin), so each person is a SolidCraft model (`solidcraft-mw-winding-technician`, `-rotor-rigger`, `-thermal-technician`, written by `designs/craft-suite/scripts/people-recipes.mjs`, which holds their proportions, workwear and details as data): smooth bodies lofted through sections, a skull and jaw with nose, brows, eyes, lips and ears, gloved hands with four fingers and a thumb, and the workwear's collars, pockets, seams, belts, kneepads and reflective bands, each in its own material. Each body's name starts with the joint that carries it, and the recipe hangs it there by that prefix (a body the SolidCraft recipe adds joins its joint with no edit), so every joint, pivot and action is as before. The thermal imager's heat spot is still a glowing part on its light joint. A loft costs about a thousand vertices a section, so sections are spent where a surface curves (faces, hands, torso) and saved under cloth and in hair, caps and boots; SolidCraft's `mesh.reduce` takes only mesh bodies, and turning a lofted body into a mesh makes it larger.

**The craft is the finishes.** Eighteen finishes join the library as data (`data/layer.json` `solid.finishes`): the motor's teal enamel, safety yellow, machined steel, electrical steel, enamelled copper, rough-sawn timber, violet sling webbing, navy workwear, reflective tape, work gloves, boot leather, skin, raw cast iron, the press's grey-green enamel, the lathe's light-grey cabinet, shop-cart blue, tinted glass and orange test-lead insulation. Timber needed a grain of its own, so `scripts/finishes.mjs` makes a fifth one, `timber` (coarse fibres one way with open checks between them), from its seed like the other four, which come out byte for byte as before. MaterialCraft holds only atomic nodes (noise, warp, blur, normal), so a timber graph would be assembled from scratch; the grain table is the mechanism this layer already has.

**A finish can be glass.** The owner, 2026-11-28: “address these gaps … Glass isn't see-through”. The engine already drew a model's own glass (a glTF material's transmission): after everything opaque, over a copy of the frame so far, bending what shows through by its index, frosting it by its roughness, tinting it, reflecting the sky and the key light at a glance, its shadow lighter. A finish could not say it was glass, so a window had to be left open. Now a finish carries `transmission` and `ior` (`contracts/layer.draft.schema.json`, read by `scripts/solid-engine.js`), and any part of the grammar wearing it is glass, drawn the same way. Two join the library as data: `tinted-glass` (grey-blue) and `clear-glass`. The test cell is glazed all round, with a glass front door; the lathe's door windows show the chuck; the lantern's clear globe shows its bulb lighting inside.

**The stator's windings are woven loops.** The owner, 2026-11-28, on bundles of rods: “address these gaps”. A rewound stator's end windings are a basket weave of lap coils, so they are a SolidCraft model (`solidcraft-mw-stator-windings`, written by `designs/craft-suite/scripts/stator-windings-recipe.mjs`): each coil a rounded bundle swept along a 3D spline that leaves its slot, flares out along a cone, turns over a rounded nose and comes back ten slots on, in the outer layer going out and the inner coming back, so neighbours cross; with slot cuffs, two rings of lacing cord a crown, and three leads with lugs. Each coil is modelled once, about the axis through the model's origin, and the type draws it 48 times round the bore (a solid part turned about its origin), on the joint the stator indexes on. The `warm` light joint carries four glowing rings at the lacing, since a light joint lights parts of the grammar.

**People walk the floor to their work.** The owner, 2026-11-28: “make the people walk across the floor”. A person's `walk` swings its legs and arms in place; the scene moves them with `go` tracks (to a point, at a speed, playing `walk`, then turning to face their work) and plays their `run` once when they arrive. Each speed is the stride's: a 1.2 s cycle of two 0.64 m steps, about 1.05 m a second, so the feet do not slide. The thermal technician crosses the shop from the test cell to the crated motor, reads its heat while it runs on test and walks back; the rigger walks in under the rotor as the crane brings it over, steadies it while it is lowered and walks out; the winding technician comes over from the parts cart, laces the stator and returns. Each walk falls in the shot that shows that person, and every route ends where it began, so the loop closes. The stator stand stands `on` the crane, within its box, so the room each thing keeps (`scripts/layer.mjs` `spaceOf`) does not count it as standing in the bay's columns; the people's homes stand clear of the crane's footprint.

**What a rope does when the hook lowers.** A part cannot stretch along one axis alone (a scale joint grows across a plane), so each rope fall is as long as the hook's whole drop. At home its top runs up inside the hoist's drum and the girder, and as the hook lowers, the falls slide down with it.

**How they were made.** The crated motor and the crane first, for the owner to try (AGENTS.md rule 7); the owner, 2026-11-28: “yes, do the rest of the 3D objects”. Four makers then drew the winding bay, the test bay, the machines and the people at once from one brief, each in a draft of its own, importing the generator's part helpers and looking at its objects rendered. For the gaps the owner named after, two more modelled the windings and the people in SolidCraft. Their generators stood whole in one script until 2026-11-28, when each object moved onto recipes type for type and the script was retired: the people are three uses of one figure piece, each joint carrying the bodies of the person's SolidCraft model named for it, and the stator's windings are one model turned round the bore 48 times. The drafts are gone.

**What it costs:** 601 KB of object types for the seventeen and 8 KB of scene; a scene loads only the types it names. The SolidCraft models, each loaded once by digest by a page that draws it: the three people 4.45, 4.63 and 4.82 MB, the stator's windings 764 KB. The timber grain is 79 KB (its normal and finish maps), loaded only by a page whose parts wear it. Glass costs a copy of the frame for each frame that draws glass. There are no estate reads or runs.

## Objects are their recipes

The owner, 2026-11-28, on the scripts that wrote the motor shop's, the sovereignty world's and the field guide's objects: “We need to create foundational invariants that can replace these bespoke scripts.” And: “The foundational invariants need to be driven by JSON contract/schemas so that new objects, scenes, videos, and content doesn't require bespoke code implementation.”

Each of those worlds had a generator: JavaScript that computed what an object's parts are and wrote the types out as a file. Examples are the motor's 26 cooling fins, a shield's ribs, a gate leaf turned on its hinge, a chain's links, a belt laid along a curve and the finish each part wears by its colour. Every new object meant more code, and a model, which writes JSON and never code, could not make one. Now an object whose parts are computed is written as its **recipe**: a file of `data/objects` whose `$schema` names `contracts/recipes.draft.schema.json`. `scripts/recipes.mjs` puts it together when the layer loads (`scripts/layer.mjs`, the same loader every catalog source goes through). The type is held to the type contract and the rig rules like every type, and nothing is written for it.

**What a recipe says, as data** (the contract owns every member; the expander's header says it in a page):

| | What it is | Where a generator had code |
|---|---|---|
| Values | a number; `"=<formula>"` (the workspace layer's arithmetic, `src/lib/workspace/math.js`, with `{pi}`); `"@name"`; `"~words {name}"`; named in `let`, in order | constants and arithmetic |
| `each` | a copy for each value of a list, a count, a range, or a seeded random scatter; `when` keeps some | `for` loops, `map`, a seeded `rnd()` |
| `piece` | parts, joints or a whole type written once with parameters (`takes`), used by name from any recipe file | helper functions (a roller belt, a suitcase, a monitor, a person's figure) |
| moves | parts written from a point (`offset`), turned about an axis (`turn`, about a point or the point they are written from, in order), two axes swapped (`swap`), repeats laid out (`expand`); `orient: false` keeps a part's own turn | `turnedY`, `tiltX`, a head's or a console's frame, bolts set round a flange |
| `rod`, `rods`, `arc` | a bar between two points; bars through points; points along an arc | `rod()`, `link()`, a gooseneck |
| `paths`, `along`, `way` | a Catmull-Rom curve sampled along its length, parts laid along each stretch in its frame, ways along it between the points it passes | the winding belt's line and legs |
| key tables | `{ "joints": [...], "rows": [[at, ...], ...] }` | `keys()` |
| `dress` | finish rules by a part's mesh, colour, glow and size; a dress set is used by name; light joints keep their light | `dress()` |
| `precision` | the places each kind of a part's numbers keeps | each maker's `round()` |

There is no trigonometry in a formula. Angles are moves: a part written at a radius and turned stands at the angle. Where a recipe needs a cosine or sine as a number, a named `point` turned about an axis gives it exactly.

**Moved number for number.** A generator's output moved onto recipes only when every type came out the same: every part in its place and order, every number to a billionth. The tool `node designs/scene-layer/scripts/recipes.mjs --against <types.json>` compares them; a ball with three equal radii may differ in its turn, which shows nothing. The generators were then deleted:

| Generator | Recipe files | Types |
|---|---|---|
| `scripts/sovereignty-objects.mjs` | `sovereignty-hub.json` (with the `station` dress), `sovereignty-sources.json`, `sovereignty-signals.json` | 17 |
| `scripts/field-guide-objects.mjs` | `field-guide.json` (the shared roller belt, rail lights, suitcase and its halves, bag tag, gate pieces and the monitor), `field-guide-airport.json`, `-packing`, `-workshop`, `-hall`, `-belt` | 27 |
| `scripts/motorworks-objects.mjs` | `motorworks.json` (the crated motor and the crane), `motorworks-testbay.json`, `-machines`, `-winding`, `-people` (one figure piece for the three people) | 17 |

Where a maker needed a construct the grammar lacked, it was added once, for every object:
- `orient`: parts set round a circle that keep their own turn;
- seeded `random` copies: a tool cart's loose screws;
- `running` totals: a barcode's bars laid side by side;
- a part's own `precision`: a view cone's tilt kept as computed;
- a solid's bodies named by the words they begin with (`"bodies": { "named": ["Torso-"] }`): a person's joints each carry the bodies of their SolidCraft model named for them, read from the retained model as the layer reads it, so a body the model gains is carried with no change to the recipe.

An object counts as a node only when every member it has is one of that node's, so an action called `point` stays an action.

**What it costs.** The expander has no dependency beyond the workspace layer's formula evaluator, already the layer's. Putting the 61 types together takes 115 to 350 ms when the layer loads (`scripts/layer.mjs`, the same 531 KB of types as before). The 14 recipe files are 475 KB, against 1,160 KB of the generators' output. A scene page carries only the types it stands, as it did. There are no estate reads or runs.

## What promotion moves

- **Into the engine** (`public/js/spatial-engine.js`): the camera's hand (gestures) and printing an image on a square. The runtime holds them once for every scene; the business world's stage and the estate's view each hold a copy today.
- **Into the engine and the rig rules**, once the owner approves the relief: the drawing part, the scale and light joints and smooth actions (`scripts/solid-engine.js`), and their rules (a drawing's rig rules into `src/lib/spatial-rig.js`).
- **Out of the part grammar:** its 10-world-unit bound on every coordinate and size. That limit was set for objects standing on a diagram's cells; an object of a scene (a 50 m freeway, a 10 m billboard) is another kind and borrows no limit (AGENTS.md rule 13). The objects draft keeps the grammar's members, meanings and rig rules exactly; only its bounds differ.
- **The three runtimes** (the Learning Studio figure, the estate view, the business world's stage) become scenes under this contract, played by this runtime.

## Next

1. **The owner tries both pages.** Nothing more is built until the owner confirms (AGENTS.md rule 7).
2. **The consumer's loop gets the same tools.** Built: `scripts/loop.mjs`, above, run live; its stations write a scene under these contracts and `problems()` is the harness's check. Its live verification plan was stated before it was built ([sdlc.md](../../docs/sdlc.md#who-does-what)): the declared contracts read first, one probe run, then each request end to end, each run named in the owner's run table.
