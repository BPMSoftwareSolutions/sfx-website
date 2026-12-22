# Recorded save flows in the drawing project

This offline example records an assembly review against `BPMSoftwareSolutions/sfx-platform` revision `ccb347f12bfd83134bc6240513cf97087fa61486`. It supplies evidence for the [Save example](../README.md#one-example-through-all-five-scenes). The [engineer’s experience contract](../README.md#the-scenes) governs the product. The board, proposed patch and local checks here describe the earlier experiment only.

## What to try

Open **SideFX-Integrated-Circuits.html** in a browser. It works offline. Compare the four views while watching the two pins on **Read project file**. Select **Capture drawing**, then **Collect** to inspect the bound SEJ. Escape or **Assembly** returns to the same camera. Use the wheel, drag, or the zoom controls to inspect the blueprint.

| Selection | Visits | Chips reached | Evidence |
| --- | ---: | ---: | --- |
| Assembly | 0 recorded on screen | 0 | All four proposed call sites visible. No run selected. |
| Verified save | 5 | 4 | One read before writing and a second read after writing. The written bytes match the readback. |
| Drag active | 2 | 2 | Capture returns false. Both storage chips remain visible. Neither gets a visit. |
| Readback mismatch | 5 | 4 | The write answers KEPT. The readback differs and the caller reports an unverified save. |

The two save attempts with five visits have identical call topology and different outcomes. The refusal and the successful capture both finish the page SEJ with `RETURNED`. Neither shape nor completion alone proves the obligation.

## Scope and provenance

- Tiny SVG Editor revision 1 contains 2 modules, 31 source circuits and 778 step declarations. It declares no capability assembly. The source file alone yields an unresolved scope. The proposal makes no claim of having discovered four canonical capabilities in that file.
- The example focuses on one integration between the IDE and the page. The fixture explicitly assigns **Save drawing** to its coordinator, **Capture drawing** to the page export, and **Read project file** and **Write project file** to in-memory adapters. The capture operation bindings address 13 outer and 37 item-level step declarations. This is a sample of the total project. Only the capture uses project SEJ.
- The fixture exercises the platform's actual `openPage` and `saveDrawing` functions with a simulated DOM, pointer events and storage. It logs calls at these four proposed boundaries. Visits are local fixture records. No production evidence, estate admission, original JavaScript parity or full-project conversion is claimed.
- The example uses the platform's `wideView` and `estateGrid` for blueprint and chip geometry. The offline shell adds proposed wire styles, explicit visit counts, navigation, fixture labels and evidence. The console's generic default kernel labels are replaced with the known fixture context. Running this example needs no model or network connection.
- The separate synthetic 11-chip test checks the cardinalities visible in the supplied screenshot. Its generated edges make no claim about the photographed run.

## What the example establishes

The board separates the declared calls from the visits recorded in one run. The save feature declares two reads, one before the write and one to verify it. Both reads belong on the drawing even when an active drag prevents either from running. Each recorded visit identifies its parent, the operation that called it and the result it returned. Replaying a trace lights those calls without changing the topology.

The manually assigned membership in this fixture cannot establish that the agent accounted for an entire repository. The [current design](../README.md#the-scenes) requires the agent to transform the code, verify each responsibility, publish the verified features and circuits on the engineer’s approval and execute them through their bound kernels on request. The API capability catalogue authors declarations. The estate only stores them.

The [original patch](sfx-platform-contract.patch) records the proposal at the pinned revision. Its suggested workflow and ownership rules are superseded by the [experience contract](../data/experience-contract.json) and the [authoring decision](../../../docs/authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores).

## Browser evidence for the Execute design

The [engineering feature](../data/features/execute-scenario-circuit.v1.feature) requires the user-facing output of the selected invocation. This project demonstrates the UI branch. The controls, gestures and file names here belong to the example.

[The browser recorder](record-output.mjs) opens the imported SEJ in Chromium with the platform’s page kernel at the pinned revision. It compares the actual provider calls with each recorded capture, checks the file bytes against the corresponding visits and reopens a verified file through the page provider. A second snapshot must preserve the original values and selection. In the refusal case it holds a real pointer down and moves the rectangle to make the drag visible. The storage boundary stays in memory.

The recorder takes the pinned checkout’s `live-circuit/circuit` directory as its argument and prints the three records for [run-output.json](../data/run-output.json). Compare the resulting records with the file’s `records` array. Keep the record for each run together with the corresponding visits. Replacing a project changes the observations in `facts` and the scene’s expected values. The engineering scenario and [output contract](../contracts/run-output.draft.schema.json) stay the same.

## Reproduce

Use Node 24. No package installation is necessary. From the extracted directory, run the following against the included observations and offline board.

```sh
node --test test.mjs
node check-board.mjs SideFX-Integrated-Circuits.html
```

The second command exercises the inline handlers using a minimal DOM test double. It checks selection, counts, zoom, returning to the same view and access to all 50 mapped step declarations in each mode. The diagrams were also inspected as SVG renderings. Full browser and desktop acceptance remains open.

To regenerate, point `CIRCUIT` to a local copy of the pinned repository's `live-circuit/circuit` source tree and `EXPORT` to the original revision 1 SEJ. The repository's console depends on `sej/js/draw.js`. If your isolated test copy lacks this projected file, its escape helper is available at `retirement/sej/js/draw.js` in the same revision. The local build used that helper in the expected location. Work in a disposable copy.

```sh
node record.mjs "$EXPORT" "$CIRCUIT" > replay.json
node -e "require('node:assert/strict').deepEqual(require('./replay.json'),require('./observations.json'))"
node build.mjs "$CIRCUIT" preview.html
node check-board.mjs preview.html --prerender
```

The local projector validates the single-revision sample and its explicit port references. Its JSON is fixture data for this experiment.
