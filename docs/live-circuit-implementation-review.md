# The live circuit in sfx-platform: how it builds the capability console

**As of:** 2026-12-03. **Reviewed:** sfx-platform `live-circuit/` at `132c93a70dff88a169b6aaeef49eb806a5ed0063` (2026-12-03, “Keep every circuit at full opacity and highlight active and selected components”), with that day's uncommitted changes in its working tree: eight modified files and a new `live-circuit/circuit/estate-runs.mjs` (the estate home and the runs across the estate). **Against:** [the capability console design](../designs/capability-maintenance/README.md) at this repository's `c055123e37198968cfceaf7c1b526812e5088efb`, the revision the platform pinned and imported.

This review comes from reading the source and from running the platform's own cheap checks against this design. The console was not walked in a browser: its reads need staging or the desktop app with a sign-in, and the platform keeps no local server for it. Nothing in this repository reads, imports or links sfx-platform ([AGENTS.md rule 8](../AGENTS.md)), so its files are named here as text and never linked, the same way the design names them. Line numbers refer to the reviewed working tree. The symbols are the durable anchors.

**sfx-website is not the change surface.** This review is kept in sfx-website as a record, and every change it describes is made in sfx-platform. sfx-platform's agents change nothing in sfx-website and take no dependency on it. Nothing in sfx-platform reads, imports, pins or links this repository, and the console's contracts, data, engine and tests are sfx-platform's own source. This repository's capability console design is the reference the platform first derived from, at `c055123e`. The review quotes it only to compare. The owner, 2026-12-03: “We don't want sfx-platform's agent to think that it needs to make any changes to sfx-website or have any coupling to sfx-website.”

The owner, 2026-12-03: “Our approach in this repo is to establish foundational invariants that use JSON contracts and schemas to drive bespoke UI/UX features so that maintaining UI/UX features are data-driven.” And: “The sfx-platform agents most likely hardcoded much of the functionality which is an architecture violation.”

## Assessment

**The circuit drawing is data-driven. Almost everything around it is code.**

The platform imports the design's data and its layout engine without changes and draws all five views with them. The drawing's geometry, glyphs, popups and words come from the design's JSON. Run on the design's own example documents, the ported engine reproduces the design's circuits exactly.

The live console does not give that engine the design's documents:

- An adapter builds a smaller capability by hand from each scenario read, with every operation one kind and every provider one role.
- A hand-written function builds the levels in place of the design's `components()`, and five of the design's levels are missing.
- An imperative controller draws most of what opens beneath the circuit.
- The lights, the catalogue, the change set, the run strip and the Runs panels are code, and about 380 English strings sit in that code.
- The design's route and lights are data, and neither is used live.
- None of the design's contracts is checked anywhere in the platform.
- The tests check that code with fixtures, words, selectors and expected values typed in them, and none reads a contract.

| Area | State | Where |
|---|---|---|
| The five views of the circuit | Data: the design's views and layout engine | `console-design.js`, `console-layout.js` |
| Block types | Data: the workspace layer's part grammar, two blocks overridden in code | `console-blocks.js` |
| Observe's input form | Data: one control per field of the declared input schema | `observe-panel.js` |
| Replay rates, admitted and completed dispositions, frame timing | Data: the estate's flow policy | `circuit-runtime.js`, `traversal.js`, `deck-trace.js` |
| The capability the engine draws | Code: kinds and roles flattened | `console-scene.js` `scenarioConsole` |
| The levels beneath the circuit | Code: five of the design's levels absent | `console-scene.js` `sceneLevels`, `maintenance.js` `levelBody` |
| Lights | Code: a phase table over the estate scene's traversal; the design's `trace` and `lightsOf` unused | `maintenance.js` `frame`, `maintenance-model.mjs` `lightOf` |
| Catalogue | Code: the design's catalogue page is wired but never called | `maintenance.js` `catalogue` |
| Change set and operation actions | Code: the design's words replaced | `maintenance.js` `changeSet`, `maintenance-model.mjs` `operationActions` |
| Run strip, Runs panels, estate home | Code, with no design behind them | `explorer-shell.js`, `run-context.js`, `maintenance.js` |
| Words | Code: about 380 strings in 17 modules | [Finding 3](#3-the-words-are-in-code) |
| Stylesheet | The design's, edited by hand since the import | `console-design.css` |
| Contracts | Copied, never checked | `docs/implementation-skills/capability-maintenance/contracts/` |
| Tests | Code: typed fixtures, words, selectors and expected values; no contract read | [Finding 11](#11-the-tests-are-a-second-code-architecture) |

## How it is built

### What comes from the design

`tools/live-circuit/import-maintenance.mjs` imports once from a checkout of this repository. That import is the platform's one coupling to sfx-website, and [the decision](#one-console-for-the-desktop-and-web-apps) removes it. The platform's guide (`docs/implementation-skills/capability-maintenance/README.md`) pins the import to `c055123e`. The import writes these files:

| Platform file | What it holds | Against the design at `c055123e` |
|---|---|---|
| `live-circuit/circuit/console-design.js` (969 KB) | `views.json`, `console.json`, 19 block types (the design's 11 and 8 from the workspace layer and SRE dashboard), the two workspace pages, the app's 184-glyph sprite and 16 emblems as base64 PNG | Equal, value for value |
| `live-circuit/circuit/console-layout.js` (1,640 lines) | `scripts/circuit.mjs` from `fill` to `runsFor`, copied as text with five string patches. It exports the five views, `components`, `traceOf`, `runOf`, `executionsOf` and `runsFor` | Equal, plus the patches |
| `live-circuit/circuit/console-design.css` | `styles/console.css` | Differs: edited by hand since ([finding 8](#8-the-imported-stylesheet-was-edited-by-hand)) |
| `docs/implementation-skills/capability-maintenance/contracts/` | The design's seven draft contracts, and the workspace layer's block and workspace contracts | Copies that nothing reads |

### What the platform wrote

| Module | What it does | Data or code |
|---|---|---|
| `console-blocks.js` | Interprets the workspace layer's part grammar in the browser (`each`, `when`, `unless`, `fill`, `slot`, icons and marks) | Data. `workspaceBlock` overrides `editor` and `figure` in code, and the figure is a fixed sentence |
| `console-view.js` | Mounts the toolbar, the circuit and the design's level blocks from the capability page, and marks the open component | Data. Its `catalogue` draws the design's catalogue page, but nothing calls it |
| `console-scene.js` | `scenarioConsole` turns a scenario read into the capability the engine draws. `sceneLevels` builds the levels. `runEstate` and `estateDrawing` build the estate look from a run's nested admissions | Code |
| `maintenance.js` | The console controller: the trail, the lights layer, every level's body, the catalogue, the change set and the estate home | Code |
| `maintenance-model.mjs` | `lightOf` and its phase table, the operation actions, the catalogue filter and local proposals | Code |
| `explorer-shell.js` | The header, the run strip and ten dock panels (Observe, Observer, Last run, Where its time went, Capabilities it invoked, Runs across the estate, Verification and testimony, Captured evidence, Declaration, Objective run) | Code |

### The platform's own live circuit

`circuit-runtime.js`, `traversal.js`, `deck-trace.js`, `execution-cursor.js`, `nested-execution.js`, `playback-clock.js`, `run-context.js`, `observe-panel.js`, `objective-run.js` and `estate-runs.mjs` either predate the console or sit beside it. `traversal.js` decides, for any moment, what is current, busy, passed and returned. It works on the estate's published scene: the scene's glyph bounds and flow paths, the estate's flow policy and the run's receipts. That is data, but it is the estate scene's geometry, not the drawing the console shows. The runtime works out where the dot is on that scene and writes it to data attributes on the map. It draws no dot.

## What holds to the model

- **The drawing.** All five views come from the design's `views.json` through the design's own engine. The platform's parity tool (`tools/live-circuit/console-parity.mjs`) lays out both example capabilities and compares every view and level with the design's circuit documents. They match: 5 views and 51 levels for the report, 5 views and 38 levels for v12.
- **The block grammar.** Blocks are interpreted from the design's block data, not rewritten as components.
- **The input form.** Observe makes one control per field of the capability's declared input schema: constants fixed, enums as lists, strings as text.
- **The estate's policy.** Replay rates, which admissions and outcomes count, provider identity and frame timing come from the estate's `deck-live-flow-policy.v1`, never from the client.
- **Unknown stays unknown.** A fact a read does not carry is shown as unavailable, never guessed. A failed read shows as a failure, not as an empty page.
- **Cheap reads.** Each chip's blueprint is read once per capability and scenario (GET, cached for the page) and laid out once per set of scenario digests (`consoleOf`), as the design's cost section suggests. Opening a view never admits a run.

## Where it departs

### 1. The design's contracts are not checked

The contracts are copied into the platform's docs, and nothing reads them. The imported data is not validated, and neither are the capability and levels the adapter builds, at load or in a test. So the adapter can hand the engine any shape, and it does ([finding 2](#2-the-capability-the-engine-draws-is-built-by-hand)). Every boundary, document and content file is held to an enforced schema ([AGENTS.md rule 3](../AGENTS.md)).

### 2. The capability the engine draws is built by hand

`scenarioConsole` (`console-scene.js:25`) builds a capability from the scenario read in code. It is not a capability document under the capability contract:

- Every operation is `kind: 'other'` (line 51), so every operation wears the same glyph (`layers`). The design draws statements, invocations and transformations differently.
- Every provider is `role: 'platform'` (line 47), while the design tells a platform apart from a capability it binds.
- The event's state is the literal `'Declared'` and the version is `'Unavailable'`. A variant classified as anything other than success or failure throws.

The owner, 2026-11-20, on capabilities drawn as identical boxes: “These should not all look the same.” ([AGENTS.md rule 7](../AGENTS.md))

### 3. The words are in code

About 380 English strings sit in the hand-written modules. Only 11 places read the design's words, kinds or pages. The count takes quoted strings that start with a capital letter and contain a space or a full stop, so it measures scale and is not an inventory.

| Module | Strings | Module | Strings |
|---|---|---|---|
| `maintenance.js` | 84 | `observe-panel.js` | 27 |
| `circuit-runtime.js` | 61 | `console-scene.js` | 25 |
| `run-context.js` | 57 | `objective-run.js` | 23 |
| `explorer-shell.js` | 48 | `explorer.js` | 19 |
| `deck-trace.js` | 12 | `run-evidence.mjs` | 10 |
| `maintenance-model.mjs` | 8 | six others | 7 |

Where the design already has a word, the platform wrote its own:

- **Operation actions.** `console.json` says “Bind another provider”, “Insert an operation after”, “Run beside the one before” and “Remove”. `operationActions` (`maintenance-model.mjs:82`) says “Change provider”, “Insert after”, “Run alongside” and “Remove operation”.
- **Replaced words.** `console-scene.js` swaps 17 of the design's words for its own: the `unread` table on line 7 and the estate words beside it.
- **Patched words.** The importer patches the English words “requirement unavailable” into the design's engine.

In the design, every word the console says is in `console.json` or in the `words` of `views.json`.

### 4. The levels are built in code, and five are missing

`sceneLevels` (`console-scene.js:99`) builds the levels in place of the design's `components()`. The platform imports `components()` but uses it only in its parity check. `levelBody` (`maintenance.js:521`) and the functions under it then draw most of each level's content as DOM:

- the Read tiles of the capability level (`boundaryLevel`)
- an operation's binding grid and actions (`part`)
- Runs (`runsLevel`)
- the change set (`changeSet`)
- the declaration sections and their records (`sections`, `record`, `editor`)

| The design's level | Live |
|---|---|
| The circuit, the capability, Given, a field, the event, a page, an operation, a provider, an outcome, Runs, execution authority, the change set | Built by `sceneLevels`, with content added by `levelBody` |
| How OV3 finds it (`boundary` 2), the estate's rules (`boundary` 3), where it stands (`boundary` 4), a relevant inquiry (`inquiry`), a word (`word`) | Absent |

The platform's guide says these levels need published facts the reads lack. Under the model, a missing fact is a page state drawn truthfully, never a reason to drop the level ([AGENTS.md rule 5](../AGENTS.md)). The design's `components()` already draws every one of these levels. Given a document whose facts say “unavailable”, it would draw them that way.

The declaration sections are the estate's own declared navigation (the `capability_navigation` set of the capability details read), so their content is data. The code that shows them is not.

### 5. The route and the lights are code, on another drawing

In the design, the dot's route is data. Each view's `trace` in `views.json` names it, and `traceOf` walks it and refuses any hop that no wire draws. `lightsOf` lights each part as the dot passes, and passed parts and the route behind the dot stay lit along their own wires. The platform imports both and uses neither live. `maintenance.test.mjs:40` asserts that the live drawing carries no trace.

Live, `traversal.js` decides what is current, busy and passed on the estate scene's own geometry. `frame` (`maintenance.js:154`) puts a light shape over each drawn node that maps to an estate scene identity. It picks the shape's class through `PHASE_LIGHTS`, a table in code (`maintenance-model.mjs:96`). On the drawing the person sees:

- No dot moves.
- Wires never light, so the path the run took does not read at a glance.
- A part lights only where `evidenceId` finds an estate identity for it.
- Which evidence phase becomes which light is decided in code, not in the view's data.

The owner, 2026-12-02, on this route: “Make sure this shit is contract-driven and not bespoke or hardcoded.” And, 2026-12-03, on the lights: “you don't see that components remain lit to give the user that's observing indication that the path for a specific component has been passed?” The design took its light rules from `traversal.js` and made them data. The platform kept them as code.

### 6. The catalogue is rewritten in code

The import brings in the design's catalogue page (health, queues by facet, groups and pages of rows) and wires it as `catalogue` in `console-view.js`, but nothing calls it. The live catalogue is `catalogue` in `maintenance.js:376`: a filter and a grid of tiles, with its words in code. Its page size of 40 is a literal, while the design keeps `page: 40` in `console.json`. The health and the queues need reads the platform does not have. Under the model they are drawn as unavailable, not left out.

### 7. The run strip, the Runs panels and the estate home have no design

`explorer-shell.js` builds the run strip and ten dock panels as DOM, with their words and glyph names in code. The run strip holds Run this capability, the objective composer, the mode, Replay, Pause, Step, the slider, the speed, Return to live, the cursor and the theme. `run-context.js` fills the Runs panels the same way.

The uncommitted work adds two more surfaces, also in code. The estate home shows the estate look of the newest run anywhere when no capability is chosen. Runs across the estate lists runs in 24-hour windows.

None of this is in the design, so none of it has a contract. Under the model, a surface is designed first, for the owner's approval, and then built from its contracted data. For sfx-platform's console, that design is made in sfx-platform.

### 8. The imported stylesheet was edited by hand

`console-design.css` was imported from the design's `styles/console.css` and has been edited by hand since. Commits `e9c4d2d` and `132c93a`:

- removed the design's dimming (`.cm-focus … opacity:.32`, the idle and elsewhere opacities, and the muted color of small words)
- changed the selected part's outline
- changed the current light

The owner has since asked for every circuit at full opacity (2026-12-03), so the change itself is wanted. The problem is where it was made: in a generated copy that the importer overwrites. The next import puts the dimming back without warning. The stylesheet needs to be sfx-platform's own source, with no import over it.

### 9. The importer patches the engine with string replacements

Five `.replace` calls in `import-maintenance.mjs` put platform behavior into the design's engine:

- a `cap.partial` branch that empties the findings
- a dash in place of the run count
- the English words “requirement unavailable”
- a run reader passed in from outside

A replacement that matches nothing changes nothing and reports nothing. `String(runs.runs.length)` occurs twice in `circuit.mjs`, and only the first is patched. The second is in `components()`, which the live console does not run, so nothing shows the gap today. A capability with partial facts is a document state, and it belongs in the document as values under the contract, not as a branch patched into the engine. Once the engine is sfx-platform's own source, there is nothing to patch.

### 10. The artwork is inlined into code

Of the 969 KB in `console-design.js`, 764 KB is 16 emblems inlined as base64 PNG, and every Explorer page loads them with the rest of the module. The design reads its artwork by reference from where it is kept ([AGENTS.md rule 13](../AGENTS.md)).

### 11. The tests are a second code architecture

Read later the same day at platform `62bdb0cc4afe45cd383f96ab11c3348e275c7748` with its working tree, after commit `a1e15fd` (2026-12-03, “fixed live circuit features”) changed the console and its tests.

The console's three tests check the hand-written code and the values it produces. None of them reads a contract, a contract's examples or the design's data:

- `live-circuit/circuit/maintenance.test.mjs` asserts values typed in the test. These include a change level's count of 2, the link `at=operation&n=2`, eleven asset file names, and catalogue rows with the results a filter must return. Line 40 asserts that no live drawing carries a trace, so the test holds [finding 5](#5-the-route-and-the-lights-are-code-on-another-drawing) in place.
- `live-circuit/circuit/estate-runs.test.mjs` writes the live channel's records out by hand, “in the shape the API host's channel declares”, instead of taking them from that channel's contract.
- `desktop/test/maintenance-desktop.mjs` drives the console in Electron against a fake API assembled in the test. It types the console's words as expected values (“Run this capability”, “Estate home”, “Run complete”, “0 of 1 capabilities”, the five view names), plus its element ids, its class names and two replay lengths in milliseconds (`21137`, `18392`).

So a word, level or light changed in the code is changed again in the tests, and the tests stay green while the console departs from the design. This repository's rules ([testing.md, rules for every test](testing.md#2-rules-for-every-test)):

- A rule a schema can state goes in the schema, and the generic suite enforces it.
- Fixtures come from the contracts' `examples`.
- No copy, path or field name is typed in a test.
- What a person sees is recorded as data and held to an observed contract.

The working tree adds `live-circuit/circuit/contract-check.js`, a JSON Schema check of its own. No test or page calls it yet.

## What the model asks of the console

This is the model this repository follows. In sfx-platform it applies to the platform's own copies of everything named here, and every change is made there.

- **One document shape into one engine.** Each workspace read is adapted into the console's capability, runs and work documents, and held to their contracts at that boundary. A fact the read lacks is a value in the document. The engine's `components()`, `traceOf` and `lightsOf` then run unchanged, with nothing patched in.
- **The run is data the engine reads.** Live and replayed evidence becomes the run's executions and steps under the runs contract. The route and every light then come from each view's `trace`, on the drawing the person sees.
- **Every word in the console's data.** A word goes into sfx-platform's console words (its `console.json` and the `words` of its `views.json`), never into code.
- **Every surface designed first.** The run strip, the Runs panels, the objective composer, the estate home and the change set are designed in sfx-platform as blocks and words under its contracts. The owner approves them, and then they are built.
- **No generated copy.** The console's contracts, data, engine and stylesheet are sfx-platform's own source, changed in place under their contracts. Nothing is generated from another repository or patched by string replacement.
- **Artwork by reference.**
- **Contracts checked** at load, for the console's data and for every document the adapter builds.
- **Tests driven by the contracts.** The generic suite holds every document and data file to its contract. Fixtures come from the contracts' `examples`. What a person sees is recorded by one observation helper and held to an observed contract. No word, path, selector or expected value is typed in a test.
## One console for the desktop and web apps

**Decision:** sfx-platform's desktop app (the Electron window) and its web app (the gateway that serves `/circuit/explorer`) draw the capability console from one set of contracts and one engine, and are held by one set of tests that the contracts drive. All three are kept in sfx-platform as its own source. sfx-website is not a change surface for this work, and sfx-platform reads, imports and pins nothing from it ([the scope](#the-live-circuit-in-sfx-platform-how-it-builds-the-capability-console)). Each app keeps only its shell. **Reason:** the console is a foundational invariant. Code that redraws it beside the engine is a second implementation to keep in step. A test suite that types what the code does is a third. That is what the platform has today: findings 2 to 6 rebuild in code what the console's data and engine already do, and finding 11 tests that code with typed values. Both apps already load the same console files (`live-circuit/circuit/web-assets.mjs`), so what they share is whatever those files hold.

The owner, 2026-12-03: “so that means the desktop app and web app can leverage the same contracts and reduce redundant implementation, right?” And: “That's obviously the foundational invariant strategy we need.” And on the tests: “the tests also need to be contract-driven and not bespoke. We don't want the test suite to be a separate code architecture. We need the test suite to be driven by the JSON schemas/contracts just like we have here.” And: “We don't want sfx-platform's agent to think that it needs to make any changes to sfx-website or have any coupling to sfx-website.”

| Shared by both apps, kept in sfx-platform | Each app's own |
|---|---|
| The contracts: capability, runs, work, views, catalogue, circuit and console words, registered and checked in sfx-platform | Its shell: the Electron window and its session, or the web gateway and its sign-in |
| The adapter from the workspace reads into the capability, runs and work documents, held to their contracts at that boundary | |
| The engine: `components()`, `traceOf`, `lightsOf` and the layout | |
| Every word: the console's words and the `words` of its views | |
| The blocks, the stylesheet, and the artwork by reference | |
| The tests: the generic contract suite over every document and data file; the drawing's data-driven unit test, run on the contracts' `examples`, which proves every word drawn is one the data declares; and one observation helper that records what a page shows (the views, the lights, the open component, the route behind the dot) and holds it to an observed contract | Its page, observed by that same helper and held to the same observed contract |

Sharing the contracts alone would leave the code beside the engine, and sharing the engine removes it. Sharing tests that the contracts drive keeps the test suite from becoming a separate code architecture: a change to a word, a level or a light is made once, in data, and every test follows it. The work runs in sfx-platform, in this order:

1. **Make the console sfx-platform's own source.** The contracts, data, engine and stylesheet the importer generated become sfx-platform's own files, changed in place from then on. The contracts are registered and checked there, along with the view data and an observed contract for what each page shows. The importer and its string patches are removed, so nothing in sfx-platform reads sfx-website (findings 8 and 9).
2. **Check the contracts and drive the tests from them.** Every document the adapter builds and every data file is held to its contract, at load and in the generic suite. The three console tests are replaced by the shared tests: fixtures come from the contracts' `examples`, and what each page shows is recorded and held to the observed contract. The assertion that no drawing carries a trace goes with them (findings 1 and 11).
3. **Hand the engine the console's documents.** The adapter's documents, the engine and the data replace the hand-built capability, levels, lights, catalogue, change set and words. The artwork is read by reference (findings 2 to 6 and 10).
4. **Design first, in sfx-platform, what has no design.** The run strip, the Runs panels and the estate home are designed as blocks and words under sfx-platform's contracts. The owner approves them, and they are then built from that data (finding 7).

Both apps run all of it, because they load the same files.

Cost: each word, level, light, surface and check is written once, in data and contracts, for both apps. A new app adds a shell and nothing more.

## How this was checked

- The `V`, `C`, blocks and pages in `console-design.js` were compared value for value with the design's JSON at `c055123e`. They are equal.
- The engine in `console-layout.js` was compared with a fresh slice of `circuit.mjs` with the importer's patches applied. They are equal.
- `console-design.css` was diffed against `styles/console.css`. It differs as described in [finding 8](#8-the-imported-stylesheet-was-edited-by-hand).
- `node tools/live-circuit/console-parity.mjs <this design>`, run from the platform: both capabilities match in every view and level.
- `node --test live-circuit/circuit/maintenance.test.mjs`: 10 passed.
- For finding 11, the three console tests and `contract-check.js` were read at `62bdb0cc` with its working tree. They were not run, and nothing was searched for that calls `contract-check.js` beyond `live-circuit/`, `desktop/` and `tools/`.
- The console was not walked in a browser (see the top).
