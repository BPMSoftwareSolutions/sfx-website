# Project conversion should reveal the circuit assembly

A proposal for SideFX Project code against `BPMSoftwareSolutions/sfx-platform` revision `ccb347f12bfd83134bc6240513cf97087fa61486`. This package contains a contract patch, a read-only example and local checks. It makes no changes to a running platform.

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

## What should change in the product

The reviewed Project code guide opens on the first scenario. The console's `estateView` builds membership from reached executions and falls back to a single root when no execution record exists. The conversion view needs independently resolved membership **before** the first run. Supplying a fictitious run would falsely claim visits and drop unvisited members.

1. Resolve the project revision and authoritative membership through the existing catalogue path. Keep feature, scenario, policy and binding authority in the estate or an explicit, attributable project declaration. Keep proposals distinct. Missing or conflicting meaning produces a finding. A model may suggest text, with no authority to choose the admitted graph.
2. Separate chip arrangement from trace discovery in `live-circuit/circuit/console-layout.js`. Share `wideView`, `sej/js/estate-grid.js` and pin routing with the estate. Preserve a stable identity per namespace, capability and revision. Include standalone members and independent groups. Display any unresolved membership without invented edges.
3. Feed that view to `live-circuit/circuit/agent/js/ide.js` at project open. Preserve the scenario inspection commands, fixtures and raw SEJ drill-down. Show only declared execution dependencies. The existing sequential visualization in `agent/js/scenarios.js` cannot establish call edges.
4. Join recorded invocations by run, revision, parent invocation, operation or binding and child invocation. Report mismatches separately. Distinguish provider calls, typed product routes and internal mechanics. Keep a chip's identity stable across visits and its event preview subordinate.
5. Keep the existing source download intact. A portable review bundle needs the blueprint and binding revisions, provenance, structural digest, and optional separately identified evidence. Reopening it offline should reproduce the same topology without running the project.

The **sfx-platform-contract.patch** file proposes changes to the product contract, Project code guide and Gherkin acceptance scenarios. It does not install the example or change executable product code. Check it from a matching repository root with `git apply --check /path/to/sfx-platform-contract.patch`.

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

The local projector validates the single-revision sample and its explicit port references. Its JSON is fixture data, not a new platform schema. The Gherkin and contract patch describe proposed production requirements extending beyond this fixture.
