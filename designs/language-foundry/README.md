# Language foundry

The words every screen says, worked like code. A screen's passages are read at their content ids, reworded where they don't read plainly, held to what they mean before anyone reviews them, approved as one screen and published as revisions the client reads without a build. The contract governs what a passage may mean; the writer has room to say it naturally.

Designed for sfx-platform: Language foundry is a place of the one shell, beside API catalogue. The reference package this design starts from is kept beside it unchanged: [Language-Foundry.md](Language-Foundry.md), [initial-discussion.md](initial-discussion.md), [content.schema.json](content.schema.json), [examples.json](examples.json), [wording.json](wording.json), and the projector, [project.py](project.py) with [test_projection.py](test_projection.py).

## How to look at it

```
node designs/language-foundry/scripts/serve.mjs
```

- Review page: http://127.0.0.1:4415/designs/language-foundry/
- Scene: http://127.0.0.1:4415/designs/language-foundry/prototype.html?scene=files-screen
- Scene: http://127.0.0.1:4415/designs/language-foundry/prototype.html?scene=correct-and-restore

Fixture data only: no sign-in, no estate, no model called, no run admitted. Every check, in seconds: `node designs/language-foundry/scripts/check.mjs`. Screenshots for a look: `node designs/language-foundry/scripts/look.mjs <out-dir>`; with `--bleed` it also reports any words that leave their box and whether each circuit stands whole, and `--press` walks controls with the browser's own mouse.

## What it holds to

1. **A passage is read whole, by its content id.** [data/surfaces/files.json](data/surfaces/files.json) binds each of the Files screen's 25 passages to its pointer in the data of the design that draws it ([frontend-kernel/data/surface.json](../frontend-kernel/data/surface.json)), in 12 units read together (a state's label with its detail). Each keeps its role, where it shows, its basis, the facts it states and the SHA-256 of its excerpt. The text is read where it's kept, never copied; a source that changed under a reviewed passage is caught (`SOURCE_CHANGED`).
2. **Meaning is held, not hoped for.** Every candidate, from any route, is held by the projector (project.py, the reference package's own, run by the Python kernel) to its excerpt, facts and placeholders, and by the editorial rules ([data/rules.json](data/rules.json)) to the facts its words state. Two candidates are refused in the first pass and stay on record with what refused them.
3. **The cheapest route that can word it.** Reuse, then a rule, then TypeSafe AI on the families it has qualified on, then the frontier model with the whole screen in view, then the behaviour's owner. A person's own wording takes the same checks.
4. **Reviewed as one screen, on the screen.** Candidates are previewed in the client itself, its design's own page held in a frame with the revision's wording at each pointer, and approved together as one revision.
5. **Published without a build.** A revision is projected, sealed (`{ surface, locale, revision, approved, wording }`), stored once named by its SHA-256 and selected in the screen's manifest. A correction is a publication; a rollback is a selection, checked against the stored bundle's digest.
6. **Rules from decisions.** What a review approves and refuses becomes a rule with its revision and fixtures, passages held out of it among them, kept by the person. The next screen needs fewer model calls.
7. **Capabilities of the API catalogue, SEJ first.** Propose, publish and select are SEJ sources ([data/capabilities](data/capabilities)) under circuit maintenance's contract, each with its feature spec and examples. The shared engine draws each circuit from its SEJ, the kernels standing over the providers (the projector on Python, the rest on Node, select bound into publish as a provider through its port), and runs every example through its kernel with only the providers' answers mocked. Every part clicked reveals its SEJ beside its piece of the spec.
8. **The circuit whole, the words inside their boxes.** Each circuit stands on a canvas whose camera (circuit maintenance's) fits the whole circuit, and fits it again as the client, the dock or the window changes size; it never scrolls. The wheel and Zoom in and Zoom out zoom, a drag moves the view, Fit gives the whole back and Expand lays the run over the page ([js/camera.js](js/camera.js), its numbers in [data/look.json](data/look.json)). Buttons, chips and tiles grow with their words, and a table too narrow for its columns stacks each row as head and value, measured by its own box ([the rule](../../docs/sdlc.md#who-does-what)).

## The use cases

[data/uses.json](data/uses.json). Phase one's completion test is the first two, played as scenes; the other six are written and follow once you've tried those two.

| Use case | Scene |
|---|---|
| A screen's first editorial pass, published (Files, revision 1, two frontier calls, the rule kept, seen on three states, the tooltip-only detail filed) | [files-screen](data/scenes/files-screen.json) |
| One phrase corrected in your own words, live with no deployment, rolled back and forward by selection | [correct-and-restore](data/scenes/correct-and-restore.json) |
| A scene's narration that carries its time | after confirmation |
| A user story and its Gherkin | after confirmation |
| One fact, two audiences | after confirmation |
| TypeSafe AI qualifies on file-state labels | after confirmation |
| The next screen, cheaper | after confirmation |
| A source changed under a reviewed passage | after confirmation |

## How it's built

All data under draft contracts ([contracts](contracts)), read by a few shared functions:

- [js/view.js](js/view.js): the state each beat leaves and the shell drawn from it, in circuit maintenance's shell, lenses and `ag-dock` ([circuit.css](../circuit-maintenance/styles/circuit.css)); [styles/foundry.css](styles/foundry.css) lays out only what that sheet lacks.
- [js/mount.js](js/mount.js): the shell in the browser, the client in its frame, and the shared scene player ([js/player.js](js/player.js), circuit maintenance's); [js/camera.js](js/camera.js) moves the camera over a run's circuit.
- [js/rules.js](js/rules.js): what a rule holds, pure, the same in the browser and the checks.
- [scripts/bundle.mjs](scripts/bundle.mjs): the data held to its contracts, each revision's wording and bundle digest, each circuit and every example's run.
- [scripts/serve.mjs](scripts/serve.mjs): the server; it answers the client design's `bundle.json` with the revision its frame asks for (`words=<n>`), each passage's wording at its pointer.
- [scripts/check.mjs](scripts/check.mjs): every check, including project.py run on each revision.

The Files screen's words in sfx-platform (`live-circuit/circuit/agent/frontend/data/surface.json`) are the frontend kernel design's byte for byte, so this design reads them there. The reference package's wording.json writes “front-end kernel” in one detail; this design keeps “frontend kernel”, the identifier the screen names, as a name its passage keeps.

## What the backend must add

[data/needs.json](data/needs.json), each with the beats that rely on it: the Language foundry place; content ids on every word a surface draws; a client that reads its words from the manifest and verifies the bundle by its digest; a state's detail as a guide rather than a tooltip; propose, publish and select as catalogue capabilities; editorial rules as data with revisions and fixtures; the projector profiled onto the Python kernel; bundles and manifests in cloud storage; verifying a publication in the client; and TypeSafe AI qualified one family at a time.

## Integration

Once the two scenes are confirmed, an integration plan for sfx-platform is written under [docs/integration](../../docs/integration/README.md), its coverage map generated from this design's scenes and screens.
