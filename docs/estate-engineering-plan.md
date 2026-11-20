# Estate engineering in the composer: the build plan

**2026-11-20 · built, proven by the owner and pushed · first scope: compositions derived from a run · the record: [contract-driven-spatial.md](contract-driven-spatial.md)**

The approved design is [designs/3d-estate-engineering](../designs/3d-estate-engineering/README.md): the composer's second view, Spatial, where a composition stands as an assembly of capability boards, each carrying its real circuit as small machines of the ports its operations run through, joined by flow paths on the floor that light only while a payload moves. The owner, 2026-11-20: “Approved. Let's push and proceed with the implementation.”

## What the owner decided

- **The mechanics are the design's JSON data, under its contracts.** Each kind's object, ports and rig ([data/kinds](../designs/3d-estate-engineering/data/kinds/), [estate-kinds](../designs/3d-estate-engineering/contracts/estate-kinds.draft.schema.json)) and the scene's settings and words ([data/catalog.json](../designs/3d-estate-engineering/data/catalog.json)) move into the website's content and policy, registered and loaded like every other data file. Nothing is delivered to or authored in the estate for this. The owner, 2026-11-20: “You've already generated the JSON data contracts for the mechanics, so I don't see what the problem is and why estate authoring was even brought up.” A new kind is a data edit under that contract. The page reads the kinds through one loader, so where they live can change without touching the page.
- **Derived compositions first.** Every card's circuit comes from the run the composition was derived from. A card placed from the catalog draws its board with a truthful “circuit not read”.

## What was read before building (AGENTS.md rule 13)

- **The composer**: [compose-admin.js](../src/server/workbench/compose-admin.js) (the derived run's calls, cached per person and run), [compose-canvas.js](../src/server/workbench/compose-canvas.js), [compose-edits.js](../src/server/workbench/compose-edits.js), the views under [src/views/workbench/compose/](../src/views/workbench/compose/), [workbench-compose.js](../public/js/workbench-compose.js) and its hooks.
- **The Learning Studio's Spatial engine**: [workbench-spatial.js](../public/js/workbench-spatial.js), [learning-spatial.js](../src/policy/learning-spatial.js), its contracts, its budgets and its test: the precedent for objects as content data, settings as policy and the view as an observed contract.
- **The run's reads**: [run-calls.js](../src/lib/run-calls.js) gives every executed capability's operations in its graph's order, each with its scenario and the platform port it runs through, and the calls it made.

## How it works

1. **The circuits.** A derived composition already reads its run's calls for the chain (lifecycle 2.4): every card but the first is inside it. Spatial draws from that same read. Each operation's platform port names its kind. A port no kind names is drawn as a machine not yet represented, naming its port (C11).
2. **The mechanics.** The design's kinds, their families and the scene's settings and words, as content and policy data with registered contracts, loaded at startup. The page carries only the kinds it draws.
3. **One engine.** The Learning Studio's renderer is taken out of [workbench-spatial.js](../public/js/workbench-spatial.js) into one shared script. The Learning Studio and the composer both load it, so the primitive is implemented once. The Learning Studio's Spatial figures behave as before; the owner looks at one again.
4. **The page.** The composer's toolbar gets Flat and Spatial, as links (`?view=spatial`), kept across every post. The server draws the canvas, every label, the toolbar and every state; the script places the labels, turns the camera, picks, plays the motions and moves the flow. Every edit stays the existing forms (the outline and the inspector); picking a part opens it in the inspector (`?card=`). The labels tool is a link too (`?labels=off`).

## Cost

| | Today | With Spatial |
|---|---|---|
| Estate runs per view | 0 | 0 |
| Estate reads per view | the run's events, at most once per person and run per 600 s (`declarationCacheSeconds`) | the same read, shared with the chain |
| Store reads per view | the composition | the same |
| Page bytes | | the page catalog carries only the kinds the page draws: 20 KB for run `321bffd5`'s composition (its 11 ports and the board), 65 KB were a page to draw all 46; the view data grows with cards (40 at most) and their operations, its circuits 16 KB for that run's 15 cards and 105 operations; the shared engine (24 KB), the composer's Spatial script (43 KB) and stylesheet (8 KB), cached |

Nothing grows with the size of what is referenced beyond the bounds the composer already has. The page's byte budget is declared in policy once the owner's local proof has measured a real page, as the Learning Studio's is; a passed budget is a stop.

## Steps

The app starts and `node --test test/critical/*.test.js` passes after each.

1. **The shared engine.** Learning Studio unchanged in behavior; its observed check (`node scripts/learning/check-observed.mjs`) and budget test pass.
2. **The contracts, with their data.** The kinds and families (content); the scene's settings (policy) and words (content); the Spatial view data (observed); the query keys `view` and `labels`; the hooks.
3. **The server.** The Spatial view data from the composition, the derived run's calls and the kinds; the Flat and Spatial switch; the Spatial stage's markup and states.
4. **The script.** The estate renderer on the shared engine; camera, pick, labels, motion and flow.
5. **The cheap checks** (generation, types, compatibility, the critical and data tests; no crawl), then the owner's local proof: `node scripts/proof/local.mjs`, a derived composition, Spatial.

Steps 1 to 4 are built. The switch to Spatial is offered on a composition derived from a run; one derived from none is drawn Flat at `?view=spatial`. A pick follows the card's inspector link, and the camera stays where the person left it for that page in that tab.

After the owner's first look (2026-11-20): every machine wears a sticker saying what it is and every board its capability (`policy/workbench-estate` stickers: printed on the part, read by coming close; the engine draws an image on a square for it), so the floating labels are off by default (`labels.shown` false; `?labels=on` or key L shows them). Play moves the dot through the circuits, machine to machine in each one's declared order and along each call to the circuit it reached and back, from the selected card or the run's own; each machine plays as the dot arrives. The owner, 2026-11-20: “We need to put the label of the mechanic on each of these components like a small sticker. That way I can zoom in an see what it is. That way we can make the other antenna-like labels invisible by default.” And: “there should be a play button so that I can see the flow of the circuit.”

Then every Spatial diagram carries the same controls (Top view, Tilted view, Zoom out, Zoom in, Fit, Expand, then the composer's Labels), Play follows the flow with the camera, and every object moves: the capability's board seats and unseats its connectors, and each of the Learning Studio's 60 entity types plays its own movement when the flow's dot reaches it or it is picked. One rig grammar, one set of rig rules (`test/helpers/rigs.js`, `node scripts/spatial/check-rigs.mjs`) and one motion in the shared engine serve both. The owner, 2026-11-20: “every mechanic and diagram component is to have a movement defined. No limitations are to be imposed on this.”

**Left for the owner's eye in the proof:** at 1440 pixels with the catalog, inspector and OV3 panels open, the scene is about 640 pixels wide and the inspector stands over its right side, as it stands over the Flat canvas.

**Next scope, to verify:** the scenario read the composer already makes for an expanded card (`live-scenario-circuit.v1`, lifecycle 2.4) appears to carry each operation and the port it runs through. If its declared answer pins them, cards placed from the catalog get their circuits from that read.

## The interface (step 2, pinned before the server and the script are built)

- **View data** `workbench/compose/spatial` v1 (observed, `data-ee-view` on `.ee-stage`): the run (read or unread), the cards (each with its ports and its circuit: read, with scenarios and operations by their platform port, or not-read), the bindings, the links (a call from the calling operation to the called card), the run's flow (steps of link ids), the layout (the floor and the opening camera), the selection and whether labels are shown. Bounds are the composer's (40 cards, 80 bindings) and the run's (200 calls, 200 operations a card).
- **Page catalog** `workbench/compose/spatial-catalog` v1 (observed, `data-ee-catalog` on `.ee-root`): exactly what `pageCatalog` in `src/policy/workbench-estate.js` returns.
- **The composer's data** `workbench/compose-view` v18: `view` (`flat` or `spatial`) and, when spatial, `spatial` and `spatialCatalog` (named so because `catalog` is the capability catalog panel) in place of the canvas and the chain. `query/workbench` v15: `?view=spatial`, `?labels=off`. `node scripts/contracts/bump.mjs` moves a contract and every contract that refers to it to its next version.
- **The markup** is `contracts/ui/workbench-estate-hooks.json`: every selector, class, attribute and custom property `public/js/workbench-estate.js` uses, styled in `public/css/workbench-estate.css`.
