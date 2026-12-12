# The frontend kernel

The console's own code becomes SEJ that a kernel runs. Every file in `live-circuit/circuit` (181 files, 3,539,233 bytes, as listed on 2026-12-12) is converted to SEJ sources, and the frontend kernel runs them in the page. The frontend kernel is the Node kernel's law hosted in the browser. Each file is held to its original by parity in a real browser, then replaced. The page itself is not a second runtime: it is the kernel's host, and only thirteen host providers reach the browser.

- **Review page:** `index.html`. It covers what the design holds to, the kernel's loop, its host providers, how mechanics are detected, every file placed in a use case, parity as the browser kept it, and what the backend must add.
- **Prototype:** `prototype.html?scene=navigation` and `prototype.html?scene=playback-clock`. These are the two scenes built first, as the rule for a heavy visual asks, to try before the rest are built.

## What it holds to

1. **One kernel law, hosted in the page.** The browser runs the same SEJ evaluator as the kernels (`circuit-maintenance/js/sej.js`, the port that answers all 64 of the kernels' vectors). It runs the same loop and holds the same contracts. Kernel `node-page` sits among the kernels the circuit engine draws, so every circuit shows it over each host provider it runs.
2. **Only a browser can do some things, and each is a provider.** Those are embody, measure, clock, timer, chance, keep, address, exchange, stream, clipboard, download, print and file. Each has a request and an answer contract (`data/kernel.json`), each is profiled onto `node-page`, and each has its entry and digest in `js/hosts.js`. The kernel is opaque to all of them.
3. **Mechanics are detected by rule, and each rule writes its SEJ form.** A file is parsed into its syntax tree, and the rules in `data/mechanics.json` find its eleven mechanics (branch, iteration, exception handling, throw, object construction, serialization, normalization, validation, fallback, retry and state mutation) and its effects. Each rule names the SEJ form it writes; a node no rule matches is read plainly by its kind. The model names the parts, writes the spec's sentences and declares a failure the code met only by crashing. Every form a source holds is traced to the rule, the plain read or the model that wrote it, and the File page and the dock show which. See [How mechanics are detected](#how-mechanics-are-detected).
4. **SEJ comes first, and the circuit is drawn from it.** Each source starts from its feature spec (each `create` carries one, which `applySejEdits` keeps in step with every edit). The shared engine (`from-sej.js`, `layout.js`, `draw.js`) draws the circuit from the SEJ. Every step shows its change in the shared strip. A click on any part of the circuit shows that part's piece of the spec beside its SEJ, linked, with its provider's contract and the kernel that resolves it.
5. **One state, committed by the kernel.** A file's fields, closures and listeners become one state document. A port starts a scenario on that state, and only the kernel commits the answer, where the port says. An out port hands a value to the page the way a callback was called. A port of its own runs next, ahead of any event waiting outside. A failure outcome commits nothing and is never a refusal.
6. **Parity in a real browser decides.** The original file (the coding agent's copy) and its SEJ run side by side in headless Chrome (`parity.html`, `scripts/parity.mjs`). A view is pressed with the browser's own mouse. A machine runs on the same time and timer ids handed to both sides. The two are compared on what they draw, what they hand out, their timers and their faults. A file leaves only when every example holds at every step. Its fixtures then come from those examples (`scripts/fixtures.mjs`): every outcome a source declares, a declared failure included, reached through the kernel with only the hosts' answers mocked, and held again by the shared engine's `fixtureRunOf` on `node-page`.
7. **A file leaves by digest.** An approved file is removed. Its sources are pinned by digest in the kernel's manifest and reached through its ports. A helper it imported stays until the last file importing it has left.

## How mechanics are detected

The owner, 2026-12-12: “The mechanics in node code can be easily extracted so that we rely on the model for very little inference.” And: “the design should highlight how they are detected deterministically.”

- **The tree.** Each file is parsed into its ESTree syntax tree by acorn 8.19.2 (`vendor/acorn`, MIT, its bytes checked against the npm registry's sha512). The same text gives the same tree, in the browser and in Node.
- **The rules are data.** `data/mechanics.json` (contract `contracts/mechanics.draft.schema.json`) holds each mechanic's rules. A rule matches a node by its type and what it holds: its operator, its callee, what it changes (this, a local, an outer binding), what it's inside, what its test holds. A comment, a name or a line break never changes what is found. `js/mechanics.js` applies them and names no construct, mechanic or file.
- **Each rule writes a form.** A rule names the SEJ it becomes: operators (`find`, `if`, `merge`, `format`), a host provider (`clock`, `timer`, `embody`), a step's `when`, a failure outcome, a view field, a commit to state or an out port. A node no rule matches is read plainly when SEJ says its kind directly (a name is a path, a literal a literal, `===` an `equals`). Anything else is left to the model, and the reading lists it.
- **Every form is traced.** For each SEJ edit a scene makes, each form is traced to a rule found where the edit came from (the function its note calls, else the member, else the file), else to the plain read, else to the model.
- **What the model does** (`model` in the rules): names each source, step and outcome; writes the spec's sentences; declares a failure the code met only by crashing; and reads a construct no rule recognizes until parity proves the reading and it becomes a rule.

Measured on the two converted files:

| File | Nodes | Found by rule | Read plainly | Left to the model | Its SEJ's forms |
|---|---|---|---|---|---|
| `navigation.js` | 615 | 102 | 514 | 0 | 90 by rule, 66 read plainly, 4 by the model |
| `playback-clock.js` | 713 | 82 | 634 | 0 | 93 by rule, 94 read plainly, 0 by the model |

The model's four forms in navigation are the two failures the code never declared (`NOT_DRAWN`, `NO_DETAIL`), and the `includes` and `every` that find a tree's entry in the kept state. Across the 20 JavaScript files the coding agent's copy holds, the rules make 6,121 detections in 52,184 nodes, and three nodes are left to the model: an import attribute, `import.meta` and a dynamic import.

On screen: the File page's **Mechanics, detected by rule** lens has a tile for each mechanic and effect, with its count. Pressing one lights every line it was found on, lists each place with the code it matched, and shows its rules as JSON beside them. The dock marks each edit with the rules that wrote its forms, the plain reads, and the model's names. The Kernel screen and the review page show every rule. `scripts/check.mjs` holds every operator a rule or a plain read names to the kernels' evaluators, and every mechanic found in a converted file to a form in its SEJ.

## The loop

An event at a port → its scenario → its steps, each an expression → a host provider resolved by its profile, with the request and the answer held to its contracts → the outcome its SEJ selects → committed by the kernel → raised ports delivered in order → every view drawn again and embodied in place. `js/kernel.js` is that loop, `js/hosts.js` the browser's hosts.

## What code becomes

| An effect found by rule | It becomes |
|---|---|
| draws | a view expression from the state to a view tree, and one call of embody (and measure, where a layout reads a size) |
| network | a call of exchange for one operation the Host API has, or of stream for a run's events |
| storage | a call of keep, by key |
| clock, timer, chance | a call of clock, timer or chance: the scenario is handed the time or the number, and a timer raises a port |
| browser | a call of address, clipboard, download, print or file |
| state | a member of the state document; only the kernel commits it |
| callback | a port and its data, raised by the scenario or bound by the view; no function is handed anywhere |
| collection, answers-map | an object keyed by id, or a list of entries |
| promise | a provider's answer the kernel waits for between two steps |

## The order

Every file in the listing is placed in exactly one use case (`data/uses.json`, checked by the bundle). The use cases run in this order:

1. **A view becomes SEJ** (`navigation.js`, embody). This is the first scene.
2. **Time becomes SEJ** (`playback-clock.js`, clock and timer). This is the second scene.
3. The page starts (17 files): address, keep and embody.
4. Reads through the Host API (11 files): exchange.
5. Layout that measures (12 files): measure and embody.
6. Pointers, drags and the camera (5 files): timer and embody.
7. Live runs as they stream (14 files): stream, clock and timer.
8. Downloads, prints and files (7 files): download, print, clipboard and file.
9. The engine runs on itself (15 files): embody.
10. Every remaining file (98): data, styles and assets the converted sources read where they are kept.

## The two scenes

- **navigation** (21 steps). Iteration is pressed first, and every place a rule found it lights. `renderDetail` becomes four sources: `navigation-detail`, `-open`, `-tree-toggle` and `-tree-more`. The authority tree's closures become tree state the kernel keeps. The first run of parity differs on all three declarations, because the kernels' `object-entries` sorts keys and refuses a list. The agent asks for `entries`, and the second run holds on every step (10, 6 and 4 steps). Its six fixtures reach every outcome of the four sources, NOT_DRAWN and NO_DETAIL among them.
- **playback-clock** (18 steps). State mutation is pressed first: 32 places, each a change to the state the kernel keeps. The `PlaybackClock` class becomes nine sources: load, tick, resume, pause, speed, rate, next, seek and gap. Its time comes from the clock host and its ticks from the timer host. The first run differs because the kernels' arithmetic is integer-only and the browser's time is not. The agent mends it with the coding agent's fraction operators, and the second run holds on both examples (17 and 13 steps, 45 events handed out and 8 timers, matched). Its fifteen fixtures reach every outcome of the nine sources, INVALID_RATE and NO_TIMELINE among them.

Both scenes end with the file replaced: approved, pinned in the manifest and shown as replaced in Files.

## Cost

- **A port:** one scenario run. Each host call is one provider call, held to two contracts. Views are drawn again once per port.
- **The bundle** (`bundle.json`) is about 550 KB and is put together on request in about a second and a half, the 20 files' reading by rule included (about 70 KB of it). It is read once per page.
- **Parity:** one headless browser, run when a file or its sources change. The bundle marks it stale by digest.
- **What is kept:** each converted file's sources, by digest, in place of the file.

Nothing grows with the size of what is referenced. The examples are composed from kept circuits and the kept run by reference (`scripts/compose.mjs`), never copied.

## What the backend must add

From `data/needs.json`:

- mechanics detected by rule in the reading of JavaScript, each SEJ form written by its rule
- the frontend kernel in the kernels repository
- the thirteen host providers with their contracts
- the `entries` and `json-text` operators in every kernel
- floating arithmetic, slices and iteration (the coding agent's declared operators)
- a scenario entered only when its condition holds
- the kernel's manifest
- parity as a check
- the view tree's contract

## Files

`data/` holds the words, look, use cases, needs, kernel, the rules mechanics are detected by (`data/mechanics.json`), the owner's listing, each converted file's module and scene (a scene is the one home of its SEJ), parity as the browser kept it, and the fixtures parity's examples became (`data/fixtures`). `contracts/` holds the draft schemas for every data file. `js/kernel.js` and `js/hosts.js` are the kernel and the browser's hosts, and `js/mechanics.js` the reading by rule over acorn's tree (`vendor/acorn`). `js/view.js` is the screens, `js/mount.js` the shell, `js/player.js` the shared player, `js/live.js` the live panes and `js/parity.js` the parity bench. In `scripts/`: `serve.mjs` serves the design, `bundle.mjs` puts the data together, `compose.mjs` holds the examples, `parity.mjs` runs parity, `fixtures.mjs` writes the fixtures, `look.mjs` takes screenshots and `check.mjs` runs the checks.

```
node designs/frontend-kernel/scripts/serve.mjs              http://127.0.0.1:4412/designs/frontend-kernel/
node designs/frontend-kernel/scripts/parity.mjs [module]    parity in headless Chrome, kept in data/parity
node designs/frontend-kernel/scripts/fixtures.mjs [module]  fixtures from parity's examples, kept in data/fixtures
node designs/frontend-kernel/scripts/check.mjs              the design's checks
node designs/frontend-kernel/scripts/look.mjs <out-dir>     screenshots of the review page and every scene
```

The design reads the coding agent's copy of the console's files (`designs/coding-agent/data/code/live-circuit`). Nothing here reads or links the sfx-platform repository.
