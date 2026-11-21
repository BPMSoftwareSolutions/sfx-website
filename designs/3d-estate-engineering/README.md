# Estate engineering in Spatial

**Design draft 1 · 2026-11-20 · two pages and the sheet built, waiting for the owner · DRAFT_NOT_ADMITTED**

[Open the design review](index.html). The pages open directly from this checkout, with fixture data and a fake identity. The owner's brief is [design-discussion.md](design-discussion.md).

## The pages to try

- [A run becomes an assembly](screens/derived-assembly.html): run `321bffd5`, derived. The run's capability is a plate, the 14 capabilities it called stand on it, each as its own circuit, and opening it draws its 16 declared operations as machines. Every capability's operations, ports, order and calls are the run's own kept graphs ([data/reads/run-321bffd5.json](data/reads/run-321bffd5.json), read 2026-11-20 by [scripts/read-run.mjs](scripts/read-run.mjs)); every revision, digest and contract is the read kept in [designs/derived-wiring](../derived-wiring/js/data.js).
- [A cell and its logic](screens/workcell.html): a sample manufacturing cell. Six capabilities, the equipment they govern, frames, spaces, a measured distance, and an exercise whose dot forks and joins. Nothing in the estate declares it, and the page says so.
- [Every kind](screens/kinds.html): 46 kinds in 10 families, each with its own object.

Nothing else is built until the owner confirms these ([docs/sdlc.md](../../docs/sdlc.md#who-does-what)). The five screens that follow are listed in [data/trial.json](data/trial.json) and are data under the same contracts.

## What it is

The composer's second view. The composition is unchanged: cards that pin a capability, `within`, bindings and a layout apart from the meaning. In Spatial it stands as an assembly:

- A card is its capability's circuit: a board that carries every operation of its declaration, each as the machine of the port it runs through, scaled down, on its scenario's pad and joined in its declared order. An operation that calls another capability wears a ring. Two capabilities look alike only when their circuits are alike. The owner, 2026-11-20: “The capability kind should look like a circuit instead of a box”, and “since a capability is composed of mechanics/kinds, it's circuit composition needs to represent the scaled down version of those kinds on the circuit. We have all the data. Use it effectively with high fidelity and stop acting like that's a limitation.” A card that holds others, or is opened, is a plate with its ports on its rim.
- An opened card draws its declared circuit: each operation is the machine of the platform port it runs through.
- A binding is a wire from an outcome socket to an input socket. Its line says the estate's finding, or why there is none. The page judges no binding.
- Flow paths, links and wires alike, run from the base of one part to the base of the next, and stay dim. A path lights only while a payload moves along it, so the scene shows the integration that is live now; a path waiting or done is quiet. The owner, 2026-11-20: “The lines should be dimmed when there is no active flow, but light up when a data payload moves from one component to another”, and “the flow path can be at the lower base of each object from one to another.” A part's ring is quiet the same way: it lights only while a payload moves to or from that part. The owner, 2026-11-20: “the circle lights up only upon activation of data exchange and integration between components. That way the user is not looking at a bunch of lit circles underneath each kind.”
- Every kind moves when it is triggered. Its rig declares joints (turning or sliding, each with its parts and its range), a tool point and two actions: "run", its working motion, and "fault", how it fails. The catalog's triggers say what plays which: the flow reaching a part, a pick, a wire drawn to it, and an outcome's failure, uncertain or refused light. A capability's board passes its trigger to its operations in their declared order, so a board comes alive as the run reaches it. The robot arm plays back the motion the exercise kept, carrying the part from the stand to the seat while the flow waits. Any rigged part can be posed in the inspector. Moving the drawing commands no equipment.
- The owner confirmed the arm and the press as the exemplars of moving kinds on 2026-11-20 and approved rigging every kind: “confirmed and approved to propagate through movement triggers through all kinds of mechanics.” Every other rig is data under that contract, verified by computation alone ([scripts/check-rigs.mjs](scripts/check-rigs.mjs) and the facts kinds-move and rigs-attached): every kind declares what each trigger plays, and every joint is attached where its parts meet. No agent looks at each one; the owner does.
- The labels can be turned off. The Labels tool on the view toolbar (key L) hides every label over the scene (names, plates, ports, frames and measures) and shows them again; the person's choice stays as they step through the page. The catalog declares whether a scene opens with them (labels.shown), and a screen may declare its own (set.labels). With the labels off, the inspector and the outline still name every part. The owner, 2026-11-20: “provide a configuration option to hide the labels as well so that a bunch of labels won't block the user's visualization of the scene.”
- A part that failed verification is held, and one that depends on it is blocked: two rings of their own (catalog lights.states held and blocked, orchid and blue). A held part plays its fault and keeps its pose; a blocked part is never asked to move, because the flow stops before it can go on. A capability that passes verification publishes into the estate that holds it along a path of its own (links.kinds publishes). The Scene Builder draws a description in this grammar ([its design](../learning-studio-scene-builder/index.html)). The owner, 2026-11-21, on such a scene: “Capability B fails verification and enters a HELD state. Animate how this prevents Capability A's dependent path from progressing.”
- A flow that plays is followed: the camera frames the parts the dot is on and glides to the next (catalog camera.followMs), and moving the camera takes it over; when the flow ends it glides back to the whole scene. AGENTS.md rule 6: “When I click play, I want the camera to zoom in on each circuit so that the user can doesn't have to manually zoom in just to follow the execution.”
- The inspector answers three questions about any part: what it is, how it may change, what happened when it ran.
- The ledger says, for every change, whether the layout or the meaning changed and which revision moved.

## What drives it

- **The engine** is the Learning Studio Spatial renderer the owner approved on 2026-11-19, loaded unchanged from [its design](../sidefx-learning-studio-spatial-v05/scripts/spatial-renderer.js). [scripts/estate-renderer.js](scripts/estate-renderer.js) extends it by reference. Neither holds a geometry, a color, a setting or a word.
- **The kinds** ([data/kinds/](data/kinds/)): each kind declares its object, how a composed kind carries what it is composed of (its miniature), where its ports sit, its parameters and the edits it permits, under [contracts/estate-kinds.draft.schema.json](contracts/estate-kinds.draft.schema.json). The object grammar and the palette are the Spatial vocabulary's own. A mechanic's kind id is the estate's own id of its platform port.
- **The catalog** ([data/catalog.json](data/catalog.json)): sockets, wire states, link kinds, lights, volumes, frames, dimensions, handles, ghosts, explode, camera, tools, the action a part plays when a flow reaches it, and the shared words.
- **Each scene** ([data/assemblies/](data/assemblies/)) and **each page** ([data/screens/](data/screens/)): what is drawn, and the page's words and states.
- **The changes** ([data/changes.json](data/changes.json)): what every gesture changes, and the composer contract that carries it today.

## Tools

From the repository root, with Node only:

```powershell
node designs/3d-estate-engineering/scripts/render.mjs            # validate the data, draw the trial pages
node designs/3d-estate-engineering/scripts/check.mjs             # the computed facts; opens no browser
node designs/3d-estate-engineering/scripts/check-rigs.mjs [family]   # a rig author's check: actions for every trigger, joints attached
node designs/3d-estate-engineering/scripts/read-run.mjs          # read a run's graphs again (needs the SideFX CLI signed in)
node designs/3d-estate-engineering/scripts/derive-assembly.mjs   # remake the derived scene from the kept reads
node designs/3d-estate-engineering/scripts/arm-motion.mjs workcell arm part seat g-controller-arm 6 0.046 0.35   # solve the arm's pick and place from the cell
node designs/3d-estate-engineering/scripts/look.mjs OUT_DIR derived-assembly:open   # one look in Chrome
```

When the owner approves the pages:

```powershell
node designs/3d-estate-engineering/scripts/approve.mjs derived-assembly.html workcell.html kinds.html
```

That writes `verified.json` by digest. From then on every further page is verified by computation ([docs/testing.md rule 9](../../docs/testing.md#2-rules-for-every-test)).

## What is real and what is a sample

- Real, by reference: every capability, revision, digest, contract, operation and call on the first page (15 capabilities, 105 operations, 11 platform ports), and the 33 declared kinds, each with the file that names it.
- Samples, each marked: the first page's candidate digest and OV3's proposal, and the whole workcell, its capabilities' circuits and the arm's kept motion included.
- Proposed: the 13 physical and space kinds, parameters, frames and bodies. The estate declares none of them today.
