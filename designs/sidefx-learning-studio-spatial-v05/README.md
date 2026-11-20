# Learning Studio: the spatial view

**Design draft 0.5 · visuals approved by the owner 2026-11-19 · every page drawn · DRAFT_NOT_ADMITTED**

[Open the design review](index.html). The HTML opens directly from this checkout, with fixture data and a fake identity.

## The pages you approved

- [Spring Bootcamp in Spatial](screens/course-spring-bootcamp.html?sp-figure=module:00&sp-mode=spatial): eight module figures. Module 00 follows a real enterprise request from the browser to the evidence. Module 04 has several flows inside a closed Reveal flow.
- [The Spanner and Memorystore lab in Spatial](screens/lab-spanner-memorystore-reconciliation.html?sp-figure=lab:spanner-memorystore-reconciliation&sp-mode=spatial): a figure with one flow, standing open.
- [Every object](screens/objects.html): each kind of thing the scene can draw, family by family, with what it means.

You approved these on 2026-11-19 ([sdlc.md](../../docs/sdlc.md#who-does-what)). Every other page of the studio is now drawn as its own data under them: 14 screens, 40 figures of 39 diagrams. The [design review](index.html#pages) lists them all.

The render draws every page only while your approval holds. If a contract or renderer file changes, its digest stops matching and the render goes back to the pages [data/trial.json](data/trial.json) names until you approve again.

## What Spatial is

Every figure in the Learning Studio gets a **Flat | Spatial** switch. Flat is the diagram as the app draws it today. Spatial turns the same diagram into a physical scene. Each part of the diagram becomes the object for the kind of thing it is: a test is a flask, a web adapter is a socket block, a JavaFX app is a desktop monitor, the Host is a cloud platform, a database is a stack of cylinders.

The objects stand on tinted plates, one for each boundary in the diagram, terraced over a grid floor. Labels float above them, and arcs join them. The flow's dot runs along the arcs, and each object lights as the dot arrives. Selecting an object shows what kind of thing it is and what that kind does. The Trace picker, the stop control, the step bar, the inspector, the keyboard and Expand work in both views.

## Three pieces of data drive it

- **The vocabulary.**
  - Every kind of thing a Learning Studio diagram shows is a type, grouped in ten families: people, clients, edge, compute, data, records, delivery, security, observability and external.
  - Each type has its own 3D object and one plain sentence on what it is. No type is a stand-in box, and no two types draw the same object.
  - The objects are declared part by part in [data/objects/](data/objects/). The colors, plates, floor, arcs, labels and camera are in [data/spatial-objects.json](data/spatial-objects.json), and contracts in [contracts/](contracts/) hold both.
  - The delivered package's nine objects are kept as they were. The renderer holds no geometry or color of its own.
- **Each visual's JSON.**
  - [data/scenes/](data/scenes/) has one file per diagram, 39 in all. It declares the type of every part by its id, so nothing is guessed from a label or an icon. Each type was chosen from what the diagram's source units say the part is.
  - Nothing falls back to a default ([testing.md rule 8](../../docs/testing.md#2-rules-for-every-test)).
- **Each figure's view data.** It says where every part goes, computed from the app's own diagram layout.

## How it's verified

1. **First, and once: your look at the two pages and the sheet.** [verified.json](verified.json) records your approval of 2026-11-19 by SHA-256: the pages you saw, the contracts with every family of objects, and the renderer.
2. **Every page, every run: computation.**
   - [scripts/render.mjs](scripts/render.mjs) checks each figure's data against its contracts.
   - It also checks that every part has a declared type that exists, that every type draws its own object, that every color resolves, and that naming the drawing's parts changes no pixel.
   - Each page loads only the catalog of the types it draws, written compactly. The render stops unless it evaluates to exactly the values of the full catalog.
   - [scripts/verify.mjs](scripts/verify.mjs) checks the files, the cost and the approval digests.
   - No browser opens a page to verify it, and no agent looks at one ([testing.md rule 9](../../docs/testing.md#2-rules-for-every-test)).

## How it's built

- The screens are the app's own pages. `render.mjs` boots the app with fixture data and a fake identity, saves the Learning Studio pages and adds only the spatial layer. So the shell, Inter, the type scale and the tokens are the Workbench's.
- The engine is the delivered renderer, adapted in [scripts/spatial-renderer.js](scripts/spatial-renderer.js) to read only the data above. The original is kept unchanged in [handoff/spatial-renderer.js](handoff/spatial-renderer.js).
- The delivered package's files that the repository didn't already hold are kept unchanged in [handoff/](handoff/), recorded in [handoff/MANIFEST.json](handoff/MANIFEST.json) by [scripts/handoff.mjs](scripts/handoff.mjs).

## Check it

From the repository root, with Node only:

```powershell
node designs/sidefx-learning-studio-spatial-v05/scripts/render.mjs
node designs/sidefx-learning-studio-spatial-v05/scripts/verify.mjs
node designs/sidefx-learning-studio-spatial-v05/scripts/review.mjs
```

When you approve a revision of the visuals, record it:

```powershell
node designs/sidefx-learning-studio-spatial-v05/scripts/approve.mjs course-spring-bootcamp.html lab-spanner-memorystore-reconciliation.html objects.html
```
