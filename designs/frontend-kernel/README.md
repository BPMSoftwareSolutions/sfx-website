# The frontend kernel

The console's own code becomes SEJ that a kernel runs. Every file in `live-circuit/circuit` (181 files, 3,539,233 bytes, as listed on 2026-12-12) is converted to SEJ sources, and the frontend kernel runs them in the page. The frontend kernel is the Node kernel's law hosted in the browser. Each file is held to its original by parity in a real browser, then replaced. The page itself is not a second runtime: it is the kernel's host, and only thirteen host providers reach the browser.

- **Review page:** `index.html`. It covers what the design holds to, the kernel's loop, its host providers, how mechanics are detected, every file placed in a use case, the files sfx-platform has converted as each loads, parity as the browser kept it, and what the backend must add.
- **Prototype:** `prototype.html?scene=navigation` and `prototype.html?scene=playback-clock`. These are the two scenes built first, as the rule for a heavy visual asks, to try before the rest are built. `prototype.html?scene=load` opens files sfx-platform has already converted, as their SEJ documents load into inspectable circuits. `prototype.html?scene=trace` and `prototype.html?scene=inspection` review how the API catalogue meets read-by-rule (see [How the catalogue meets read-by-rule](#how-the-catalogue-meets-read-by-rule)). `prototype.html?scene=stock` and `prototype.html?scene=click` open whole projects in the IDE (see [The project IDE](#the-project-ide)).

## What it holds to

1. **One kernel law, hosted in the page.** The browser runs the same SEJ evaluator as the kernels (`circuit-maintenance/js/sej.js`, the port that answers all 64 of the kernels' vectors). It runs the same loop and holds the same contracts. Kernel `node-page` sits among the kernels the circuit engine draws, so every circuit shows it over each host provider it runs.
2. **Only a browser can do some things, and each is a provider.** Those are embody, measure, clock, timer, chance, keep, address, exchange, stream, clipboard, download, print and file. Each has a request and an answer contract (`data/kernel.json`), each is profiled onto `node-page`, and each has its entry and digest in `js/hosts.js`. The kernel is opaque to all of them.
3. **Mechanics are detected by rule, and the SEJ is written by rule.** A file is parsed into its syntax tree, and the rules in `data/mechanics.json` find its eleven mechanics (branch, iteration, exception handling, throw, object construction, serialization, normalization, validation, fallback, retry and state mutation) and its effects. Then the writer (`js/writer.js`) writes the file's SEJ by the same data's writing rules. No SEJ is written by hand: a scene's data holds none, only which of the writer's parts each beat lands. The model names outcomes, types inputs, writes the spec’s sentences, declares crash-only failures and [explains the circuit for review](#meaning-in-a-converted-circuit). Every form is credited as it is written, to its rule, the plain read or the model, and the File page and the dock show which. See [How mechanics are detected](#how-mechanics-are-detected) and [How the SEJ is written](#how-the-sej-is-written).
4. **SEJ comes first, and the circuit is drawn from it.** Each source starts from its feature spec (each `create` carries one, which `applySejEdits` keeps in step with every edit). The shared engine (`from-sej.js`, `layout.js`, `draw.js`) draws the circuit from the SEJ. Every step shows its change in the shared strip. A click on any part of the circuit shows that part's piece of the spec beside its SEJ, linked, with its provider's contract and the kernel that resolves it.
5. **One state, committed by the kernel.** A file's fields, closures and listeners become one state document. A port starts a scenario on that state, and only the kernel commits the answer, where the port says. An out port hands a value to the page the way a callback was called. A port of its own runs next, ahead of any event waiting outside. A failure outcome commits nothing and is never a refusal.
6. **Parity in a real browser decides.** The original file (the coding agent's copy) and its SEJ run side by side in headless Chrome (`parity.html`, `scripts/parity.mjs`). A view is pressed with the browser's own mouse. A machine runs on the same time and timer ids handed to both sides. The two are compared on what they draw, what they hand out, their timers and their faults. A file leaves only when every example holds at every step. Its fixtures then come from those examples (`scripts/fixtures.mjs`): every outcome a source declares, a declared failure included, reached through the kernel with only the hosts' answers mocked, and held again by the shared engine's `fixtureRunOf` on `node-page`.
7. **A file leaves by digest.** An approved file is removed. Its sources are pinned by digest in the kernel's manifest and reached through its ports. A helper it imported stays until the last file importing it has left.

## How mechanics are detected

The owner, 2026-12-12: “The mechanics in node code can be easily extracted so that we rely on the model for very little inference.” And: “the design should highlight how they are detected deterministically.”

- **The tree.** Each file is parsed into its ESTree syntax tree by acorn 8.19.2 (`vendor/acorn`, MIT, its bytes checked against the npm registry's sha512). The same text gives the same tree, in the browser and in Node.
- **The rules are data.** `data/mechanics.json` (contract `contracts/mechanics.draft.schema.json`) holds each mechanic's rules. A rule matches a node by its type and what it holds: its operator, its callee, what it changes (this, a local, an outer binding), what it's inside, what its test holds. A comment, a name or a line break never changes what is found. `js/mechanics.js` applies them and names no construct, mechanic or file.
- **Each rule writes a form.** A rule names the SEJ it becomes: operators (`find`, `if`, `merge`, `format`), a host provider (`clock`, `timer`, `embody`), a step's `when`, a failure outcome, a view field, a commit to state or an out port. A node no rule matches is read plainly when SEJ says its kind directly (a name is a path, a literal a literal, `===` an `equals`). Anything else is left to the model, and the reading lists it.
- **Every form is credited as it is written.** The writer marks each form with the rule that wrote it, that rule's revision and the line it read, and with the part of the source it lands in (a step, a named transformation, an outcome). A scene's edit shows exactly the forms in the parts it lands. Nothing is credited by where it sits near a detection.
- **What the model does** (`model` in the rules): names each outcome; gives each input its type, which JavaScript doesn't state; writes the spec's sentences (the spec's structure is projected from the source); declares a failure the code met only by crashing; and reads a node no rule writes until parity proves the reading and it becomes a rule. Its share is kept in each module's `model`.

Measured on the two converted files:

| File | Nodes | Detections by rule | Nodes read plainly | Left to the model | Its SEJ's forms |
|---|---|---|---|---|---|
| `navigation.js` | 615 | 102 | 514 | 0 | 110 by rule, 33 read plainly, 14 by the model |
| `playback-clock.js` | 713 | 82 | 634 | 0 | 215 by rule, 283 read plainly, 15 by the model |

The model's forms are its names for the outcomes (four in navigation, ten in the clock), the types of the inputs (eight and four), and the failures the code only met by crashing (`NOT_DRAWN` and `NO_DETAIL` in navigation, `NO_TIMELINE` in the clock). The writer left no node to the model in either file. Across the 20 JavaScript files the coding agent's copy holds, the rules make 6,121 detections in 52,184 nodes, and three nodes are left to the model: an import attribute, `import.meta` and a dynamic import.

On screen: the File page's **Mechanics, detected by rule** lens has a tile for each mechanic and effect, with its count. Pressing one lights every line it was found on, lists each place with the code it matched, and shows its rules as JSON beside them. The dock marks each edit with the rules that wrote its forms, the plain reads, and the model's names. The Kernel screen and the review page show every rule. `scripts/check.mjs` holds every operator a rule or a plain read names to the kernels' evaluators, and every mechanic found in a converted file to a form in its SEJ.

## Meaning in a converted circuit

The owner, 2026-12-16, asked for enough meaning to review the circuit as code. A reviewer should be able to explain the decision a step serves without guessing from a number.

[Open the worked example](prototype.html?scene=inspect-difference&at=5&play=0). In Run Analysis, the same line reads `xs.length` twice. The first count tells the reader whether the selected zone contains that clock time. The second supplies the number from which it subtracts one to get the last possible index. The model first suggested “Read list length” for both. **Meaning** shows the correction and lets you follow either read to its consumer. Select **Mark invalid time** to see why NaN differs from a blank entry. The comparison still exposes the adapter returning null.

- **Write first, interpret second.** The rules write the executable SEJ and record their source locations. For each circuit, the model gets the relevant code and spec, the operations, guards and provider contracts, and the steps that produce and consume the value. Classified inputs are redacted before inference. The model supplies a purpose, short action names and explanations. A request can have its own name. The harness owns the links and the original identifiers.
- **Check the explanation against its evidence.** Resolve every key to an actual step and each cited use to a reader in that writing. Return a missing, generic, duplicate or unsupported interpretation to the same conversation with the affected steps. If the evidence cannot distinguish the roles, show the gap. The checks establish traceability. Only an observed case can establish agreement for that case.
- **Keep the writing stable.** A display name never enters an expression, slot identity, execution, fixture, digest or review address. The inspector’s braces switch the drawing to identifiers and back. A press still selects the same source, SEJ field, case and visit. The original SEJ stays visible in colour.
- **Reuse by reference.** Opening a file reads the retained interpretation. The inspection binds it to the original, reader, circuits and resolved relations. File and IDE labels apply only to the recorded source revisions. A changed draft without a matching interpretation says so until the conversion loop interprets it.

The prototype replays inference from [contracted data](data/meaning.json). [The contract](contracts/meaning.draft.schema.json) separates the interpretation from its inputs. The backend need is `infer-meaning`. No model runs during playback.

## How the SEJ is written

`js/writer.js` writes a file's SEJ from its syntax tree and `data/mechanics.json` (`writes`), and knows no construct of its own.

- **The boundary.** A class is a machine. Its fields become one state document, its constructor the load port, each method a port and each getter a port that hands out what it reads. A parameter the code calls is a port it hands out, and an option whose default does what only a host may (`performance.now`, `setTimeout`) is a host provider. A module with no class is a view: the function it exports that draws into its first parameter. Open keeps what the console calls it with, and the view source runs the function over that and draws its region through embody.
- **Statements in order, expressions by rule.** Each expression is written by the first rule that matches its node. A rule is an SEJ template over the node's parts, or a directive the writer carries out: make an element, add to a list, bind a listener. A branch is written as the condition it is taken under. A return ends what follows, and a throw is a failure outcome.
- **Loops carry what they change.** A loop is run once to see what its body changes, then written as `iterate` (while, for) or `fold` (for-of) over those values. A function called from inside the file runs in place. One that calls itself is written once, as a named transformation.
- **What a view's listeners hear.** A listener that only hands a port its data is bound to that port. Any other keeps what it heard with its instance, by where the instance was made, and the view replays it.
- **What the writer writes holds the shared contract.** Each outcome's `when` is an expression (`{"op": "literal", "value": true}` when it's always taken) and each step is named in kebab case, as circuit maintenance's SEJ source contract holds every source. `scripts/check.mjs` holds every source the writer writes, at every revision of the rules, to that contract. The design's writer wrote a bare `true` and camel-case names until 2026-12-13, and sfx-platform's converted files carry both (see below).
- **Holes.** A node no rule writes is a hole: written as nothing, and listed for the model. Navigation and the playback clock have none.
- **Revisions.** A rule is kept with its revisions, so a file can be written at any revision of the rules. Parity asks for each one: revision 2 writes `Object.entries` as the frontend's `entries` (navigation's), and revision 3 writes arithmetic as the fraction operators (the clock's). A parity difference is mended in the rules, never in the SEJ. When a revision lands, every converted file is written again and its parity run again. Navigation, written again at revision 3, still holds on all three declarations.

Why it is written this way: the first scenes held SEJ written by hand and credited it to nearby rules, so sfx-platform took that SEJ as data, built no reading or writing, and parked the other 179 files. The owner, 2026-12-12: “Is there something missing from the design scenes and integration plan?” Now no scene holds SEJ: it holds what it lands of the writer's output.

A scene lands the writer's output beat by beat (`write`: a source whole, or its steps, named transformations and outcomes by name), and a `mend` lands what the next revision writes otherwise. `scripts/compose.mjs` computes each beat's SEJ edits from the writer, and `scripts/check.mjs` holds what a scene lands to exactly what the writer wrote at the revision it ends at.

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

## The scenes

- **navigation** (21 steps, written from revision 1). Iteration is pressed first, and every place a rule found it lights. The writer makes `renderDetail` four sources: `navigation-render-detail` (the view), `navigation-open`, and one for each listener that keeps what it heard, `navigation-authority-tree-root-toggle` and `navigation-authority-tree-more-click`. The authority tree calls itself, so it is one named transformation. The first run of parity differs on all three declarations, because the kernels' `object-entries` sorts keys and refuses a list. The mend is revision 2 of the rules, which writes `entries`, and the second run holds on every step (10, 6 and 4 steps). Its six fixtures reach every outcome of the four sources, NOT_DRAWN and NO_DETAIL among them.
- **playback-clock** (18 steps, written from revision 2). State mutation is pressed first: 32 places, each a change to the state the kernel keeps. The writer makes the `PlaybackClock` class ten sources, one for loading it and one for each method and getter: cancel, arm, tick, resume, pause, speed, next, seek and gap. Its time comes from the clock host and its ticks from the timer host. The first run differs because the kernels' arithmetic is integer-only and the browser's time is not. The mend is revision 3, which writes the coding agent's fraction operators, and the second run holds on both examples (17 and 15 steps). Its thirteen fixtures reach every outcome of the ten sources, INVALID_REPLAY_RATE and NO_TIMELINE among them.

Both scenes end with the file replaced: approved, pinned in the manifest and shown as replaced in Files.

- **load** (15 steps). It opens files sfx-platform has converted, as their SEJ documents stand where the code stood (`data/sej-files`, 24 documents taken as text at sfx-platform `b1d0d63`, 2026-12-13, with the retired originals and `.sej.schema.json`, the schema sfx-platform holds every document to, kept as sfx-platform keeps them from its root so each document's `$schema` resolves to it here). First the workbench's graph reader (`workbench/js/graph-of`, a library of two functions, revision 12), then the footer (a view whose second function draws through embody). Each loads as the boot loads it: the seal, the boundary against its pins, each source against its digest, the writing parity held, the retired original and the approval are worked out again from what the document holds, and the whole document is held to the schema it names, as sfx-platform's validator holds it. Each source is drawn as the circuit the shared engine draws from it, with the frontend kernel over every host provider. A part pressed shows its SEJ and who wrote each form (the rule, its mechanic and the lines it read, the plain read or the model), and lights those lines in the original. The proof shows parity's examples and the fixtures: graph-of's name their inputs by digest (estate reads retained in sfx-platform), so they're shown by reference with what the proof records; the footer's carry their inputs and run here through the kernel, each reaching its outcome with the host's answer mocked. The scene writes nothing and ends with both documents open, checked and proven.

What loading found, each filed as a need on the beat that shows it:

- **Every document holds its schema.** All 24 hold `.sej.schema.json`. The schema's frontend source takes an outcome's `when` as `true` and step names in camel case, which the first load (against circuit maintenance's source contract) had filed as a need; with the schema that need is gone. The design's writer still writes `{op: literal, value: true}` and kebab-case names, and `check.mjs` holds every source it writes to both contracts.
- **No source carries its spec.** The documents keep each source's intent, not its feature spec (the schema keeps a place for it, `feature`), so a part shows its SEJ and its credit but no piece of a spec (`sej-file-spec`).
- **The page scripts call embody with element actions.** `website`, `explorer-shell` and the other scripts ask embody to `read`, `set`, `attribute`, `toggle`, `focus` or `listen` on a target element. The schema names the shape (`script`), and the document's screen draws it as a kind, but the design's embody contract takes a region and a view tree only, so their fixtures don't hold through this design's kernel. Embody's element actions come back to the design to add, as the integration plan says a new shape does.

The bundle carries the documents a scene opens whole, and every other document as what Files and the review draw of it, so it grows by a few hundred bytes for each file converted.

## Inspecting a conversion

**Conversion transforms existing code into well-designed circuits and modules.** Writing a large file function by function keeps the file's own shape: one handler doing a use case's whole work, the same request built in two places. So a converted file is read as what someone can do in it (its responsibilities, each a module of scenario circuits, composed per use case), each circuit coherent, and every structural improvement the evidence supports is written by the writer at the module's next boundary revision, then proved on the same inputs. The owner, 2026-12-16: “it's about transforming existing code to high quality design circuit and modularity.” And: “make sure the scenes reflect that clearly.”

sfx-platform's briefs of 2026-12-16, *Inspect a JavaScript to SEJ conversion* and *From a code file to a set of scenario circuits*, ask for a review a person opens in Coding agent › Frontend kernel › Files › a converted file. It must answer three questions on one screen: where did this code go, what did it do, and what is still unproved. The inspection screen draws the original, the circuit and the exact SEJ as one selection. Under them, the original and its SEJ run on the same case with their observations side by side. Thirteen scenes play it on the run analysis controller (`run-analysis/app.js`, taken once as text with its digest, and `time.js`, which it imports, the same way; `data/inspections/run-analysis-app`):

- **inspect-difference** (28 steps). A passing structural example hid a difference on line 605: `NaN` goes to **Mark invalid time**, the skipped hour of 8 March 2026 in New York gives an invalid instant on one side and none on the other, the first difference is pinned over its step, the review is shared by link, and the same review on a trace kept by line only says so.
- **inspect-skipped** (10 steps). The kept link opened with only the input changed: every observation matches, `NaN`'s branch is skipped, and the second visit tells its own story.
- **inspect-operands** (14 steps). Several meanings on one line: `fromWall` and `NaN` go to different steps, the whole conditional overlaps them, `pick ?? 0` keeps a zero (as the playback clock's saved writing keeps a frame at zero, opened beside it), and the saved trace names only the line.
- **inspect-gap** (10 steps). A clearly labelled design case leaves one branch out. The index, counted from the original, finds the arm and the exit no step was written for; the line reads partly mapped; a step whose origin the trace doesn't record is found from the writing; a comment and a generated guard show what isn't a gap.
- **inspect-helper** (10 steps). A call followed into `time.js`, pinned by its digest, each visit's own request and answer, the chip one side didn't draw, and back to the call site where it was.
- **inspect-repair** (10 steps). After a repair, the old difference stays open beside the newer pair, stale for it; the newer pair's comparison was interrupted, the first pair's original wasn't retained, and a link to an earlier pair says a newer one exists.
- **inspect-keyboard** (12 steps). The first review by keyboard alone, narrow and then on the desktop, the agent dock opened and closed, every state announced in words.
- **inspect-export** (8 steps). The export handler read by purpose, **Prepare a paged export**: only the last page reaches **Request the JSONL download**; **Append this page to the export rows** lights line 626 and **Choose visible columns** line 628, each with its own SEJ; technical IDs come and go, and a search by name or ID opens the same step.
- **inspect-correct** (9 steps). Inference named the download request **Download completed**; the evidence shows a request only, the reviewer corrects it before saving, a reload restores it with its history, and a newer pair's changed code marks it **Needs review**. The verdict never moves with a name.

- **inspect-overview** (8 steps), *From a file to its modules*. Written function by function the file kept its old shape, so it opens on what someone can do in it: five responsibilities proposed from its code, each counting its scenarios, untested outcomes and differences; shared work counted once and opened on each of its call sites; the logic no one owns, with why; and from the time filter's difference, the use case it affects.
- **inspect-export-flow** (10 steps), *One handler becomes four scenarios*. Export results as four proposed scenarios, where the file had one handler. Two pages walk through them with an unrelated answer between, the next page arriving as an event rather than a call; a failure ends the export without a download; the download request leads to the page's own handler; and the way back keeps the visit chosen.
- **inspect-proposals** (14 steps), *Write a merge, decline a split*. The two sites that build the export's page request stand as circuits on one board, each field a numbered tie between the parts that build it: every tie agrees but a guard that changes no result, so one shared builder is accepted by contract. Accepted, it is written: the writer writes the same file again at the module's boundary revision 2, the builder a circuit of its own (*Build the export page request*) and both sites running it, side by side above it, each call tied to what it runs, and the expressions before and after under the board. A split that would ask for the download apart from clearing the export is drawn above the scenarios it would make, in their order, its ties showing the effect it would reorder, so it's declined. Both decisions come back after a reload.
- **inspect-structure** (7 steps), *Prove the modules are better*. The export as written above it as modules, the places that build its request counted from each writing (two, then one), and the time reader below, on one board, each measure a mark on its row; the behavior cases above it as fixtures, each calling out what the original, the current writing and the proposed composition did over the part it concerns, the skipped hour kept as an earlier difference a passing child can't hide.

What it holds to:

- **The circuit is the inspection surface.** A file's responsibilities, its use cases, its scenarios, a proposal and the structure compared are all drawn by the shared engine: each scenario a chip holding its own circuit (a scenario cut from part of a function is drawn as a circuit of its own, what it reads from outside the cut becoming its inputs), an arrow from the step that calls or signals to the chip it reaches, and the counts, differences and decisions as marks on the parts they belong to. Never tiles, lists or tables standing in for a circuit. The owner, 2026-12-16: “Our main inspection surface is the circuit. These design scenes look weak”.
- **Only a coherent circuit is ever drawn.** A circuit is coherent when its title and every step it draws are its interpretation's (never a rule's sentence, an identifier or *Purpose unknown* as its headline), it reads whole (at most 40 steps and 8 decisions, `data/coherence.json`), every name is drawn whole, and it is never empty. A circuit over the bounds is drawn as its purposes, each a step that opens its own circuit; with a step open, the purpose holding it is drawn, its siblings a press away. An interpretation follows its steps by the code they were read from, into a design case or a newer pair; a step only that writing has takes that writing's own interpretation. A function not yet interpreted is never drawn as a circuit: it is named, marked *Interpretation pending*, and opens once interpreted. `scripts/check.mjs` holds every circuit every scene draws to this at every beat. The owner, 2026-12-16: “Make sure the design establishes coherent circuits as mandatory. We never want see this mess”.
- **The whole file is written by rule, in the page.** `js/controller.js` writes every function of the original as a circuit by the reader's controller rules (`data/reader.json`; for `app.js` the circuits, steps, holes and revision are pinned in the inspection's `written.measures` and held as the writing loads, so no document types them), each step credited to its rule and the exact range it was read from. The page writes it again from the original the bundle ships, so no copy of the writing travels with it. `scripts/inspection.mjs` holds each circuit to sfx-platform's SEJ schema as taken (with one proposed extension, a scenario run under a condition), the saved `global-25` to be the very step the rules write at its pointer, and each reviewed range to be one the writer credits.
- **Every token and every line selects.** Each executable token of `app.js` ties to its own step, is part of a larger step (an operand or a field), or only names something (an import, a function's name and parameters). Every line is exact, part of a step, names only, or runs nothing. Code is tied only by a step of the circuit it is written into, never by a whole function's answer, so a branch nobody wrote stays untied.
- **Meaning is reviewed, never executed.** Interpretations (`data/meaning.json`) name steps and group them by purpose; a step nobody named is described by what it does and marked Purpose unknown. A reviewer's accept, edit or reject is kept with the writing it was made on, so a newer writing marks it Needs review.
- **An accepted merge is written, by the writer.** A decision alone changes no step. The module's boundary is data with revisions (an inspection pair's `boundary`, contract `contracts/inspection.draft.schema.json`): at revision 2, `extractOf` in `js/controller.js` writes the same original again with the accepted code written once as a circuit of its own and a call at each site, under the site's guard. It writes nothing unless every site's run is the same code (the same forms over the same values, a guard aside), every other step keeps its name, and the extracted ones keep theirs in the new circuit, so the expressions before and after differ only where the boundary moved. `scripts/decomposition.mjs` holds a boundary to an accepted merge's sites, and `scripts/inspection.mjs` holds every circuit it writes to the SEJ schema as taken. The new revision is a pair, compared on the same cases; not a line of the code changes.
- **Responsibilities are proposed, never authored.** A decomposition (`data/decompositions/run-analysis-app.json`, contract `contracts/decomposition.draft.schema.json`) names the writing's circuits and step ranges and creates none. `scripts/decomposition.mjs` holds every name to the writing and every one of the file's 38 functions to exactly one disposition. Its screens (`js/decompose.js`) count from the writing, and a decision on a proposal changes no step.
- **Pairs are their edits.** A newer pair is the original and its helpers with the edits named, written again by the same rules, and a selection follows its code across them. A comparison belongs to the pair it ran on.
- **Observations come from runs**, a scene ends with all three questions answered, and nothing is drawn as a limit: what the backend must add is filed as needs on the beats that show it.

The words are `data/inspect.json` (contract `contracts/inspect.draft.schema.json`), the inspection `data/inspections/*.json` (contract `contracts/inspection.draft.schema.json`), the reader's rules `data/reader.json` (contract `contracts/reader.draft.schema.json`), and the screen `js/inspect.js`. A new file to inspect is data only: its original, its inspection and a scene that names it with `inspects`.

## The project IDE

The owner's brief is [frontend-kernel-ide.md](frontend-kernel-ide.md). A person and the agent write a project together, and its source, its circuits and its running UI stand side by side. Two scenes play it, each on a project of two files.

- **stock** (22 steps, `data/projects/stock`). The person asks how many units of a part a store has. The agent writes the lookup in a second file, and both files read as one set of circuits. The person goes from a line to the board and back, then runs three fixtures. One shows "we couldn't find out" turning into "the store has none", and the board names the line that did it. Later the agent adds a reservation nobody asked for. All three fixtures still pass, and the property "only reads" breaks, because it's held over every call the circuits can reach. The agent finds its own mistake on the same board and takes it out. The scene ends live on revision 4, with a receipt that covers the draft.
- **click** (14 steps, `data/projects/navigation`). The console's own declaration tree, read from the coding agent's copy. The person presses a disclosure in the preview and three rows open. The way that press went stands under the board, from the event to the line that drew the rows. Then a declaration with nothing inside: every check holds, and the page still looks broken. The agent and the person each change a line while the preview stays on revision 12. Revision 13 says it's empty, and the same press traces to the new line.

What it holds to:

- **A project is what's written, and a revision is what runs.** A revision is the digest of the circuits the files read as, their ports, and each provider's contract and kernel. The preview, the board and the trace stay on the revision last run, and the bar and the preview say when the draft has moved on. A comment is the same revision, and an edit typed back is the revision it was before.
- **The three views lead to one another.** The writer credits every form to its file, line and span, so a line finds its part, and a part finds its line across files. A local import joins the same circuits. A package's operation is a port bound to a provider (`operations` in the project). An import with no file is listed at its line, and the rest is still read.
- **Any view can have the whole screen.** Expand, in the corner of each one, lays it over the others, under the bar and beside the agent, and Escape puts it back. The preview goes on running there, with its fixtures above it and the way its last press went below, and pressing a step of that way goes back to its line. The circuit keeps its checks beside it. What is covered can't be reached until the view is put back (`wide` in `js/ide.js`). The owner, 2026-12-13: “that preview better be expandable. It shouldn't be trapped between a bunch of panels.”
- **A press is traced to the line that drew what you see.** The press is credited to the line that listened for it. What it drew is credited to one statement: each statement the press could have run is taken out in turn, the files are read again and the same press is run, and the one without which it isn't drawn is the one (`drewOf` in `js/project.js`).
- **Every verification is on the circuit.** The fixtures stand above the board and run there. Each tie opens its expected and observed values over its two ends: where the run ends, what the page says, each property, each provider's contract and kernel, and what was admitted. The tie rules are data (`ties` in `data/ide.json`).
- **A fixture can press the UI and say what the page should say** (`do` and `expect.shows`), so something a person noticed once is checked from then on.
- **No code of a project is ever run.** Its files are only parsed. The preview runs the SEJ they read as, with every provider answered by the fixture. `scripts/check.mjs` runs each fixture through the frontend kernel's own loop as well, and both must reach the same state and the same page.

Everything is simulated: no model is called and no run is admitted. The live run's answer, grant and receipt are the project's data.

A new project is data only: a folder in `data/projects` with its `project.json` (contract `contracts/project.draft.schema.json`) and its files, or `from`, the sibling design that keeps them. A scene names it with `project`, and its beats hold the edits.

## How the catalogue meets read-by-rule

sfx-platform's proposal of 2026-12-13 (`read-by-rule`, taken here as text) says how the coding agent turns JavaScript into SEJ through the API catalogue: `read-code-into-circuit` at revision 2 calls a new child capability, `parse-frontend-syntax`, whose read step goes through a parser's port to a bound provider that runs the acorn program on the Node kernel. The review of that change is drawn where it happens: API catalogue › Consumers › Frontend kernel › `read-by-rule`, the active catalogue (generation 57) beside the proposed one (generation 58), and the reviewer's four questions as tiles: which parser will run, did the parser read my file, how did the code become SEJ, what changed on activation. A fifth, is the provider there, takes the recorded inspection that found it absent.

All of it is data. `data/catalogue.json` (contract `contracts/catalogue.draft.schema.json`) holds the consumer, the generations, the program's modules, the five declarations, the binding, the recorded inspection, the decision table and the line the trace follows. `0` holds both capabilities as SEJ sources under circuit maintenance's contract, each with its feature spec and fixtures. `scripts/catalogue.mjs` works the rest out when the bundle is put together, so nothing on the screen is typed:

- **The digests.** The file and folder digests are computed from the bytes, the program's from its modules, and each declaration's from its definition, which carries the digest of the one before it (library, dependency, port, provider, binding).
- **The parser.** The bound provider's profile (`frontend-parser-v1.node.v1`) is made from the binding and the program, and stands among circuit maintenance's kernels, so the shared engine draws the child's read step under the Node kernel, and the run resolves it by profile.
- **The fixtures.** Both capabilities' fifteen fixtures are composed by reference from the reading of the clock (713 nodes, 82 detections, 634 plain reads) and its writing at revision 3 (10 sources, no holes), and each reaches its declared outcome through the Node kernel: the parser's read by its profile, the other calls through the generic capability invocation.
- **The inspection.** The selection is the estate's own providers (199, from the infographic layer's emblems), read in pages of 50. Its receipt is worked out from them, the four comparisons are made from the reads, and the decision is the first row of the table whose facts hold.
- **The trace.** Line 58 of the playback clock is read by rule, the rules found on it (optional access and nullish) followed to the forms they wrote in `playback-clock-gap › next-1`, and the step evaluated on its two examples by the kernels' evaluator: a frame at zero gives 0, no frame left gives the position. Its tie-out is worked out too, nine ties, each expected beside observed with its source:
  - the line's bytes are the bytes the parser received;
  - each detection's columns hold the text it found;
  - nullish's template writes exactly the forms credited to it;
  - every form of the step credits line 58;
  - nothing came from the model, and nothing is left unresolved;
  - the step's left answers as the optional access does;
  - the line run as JavaScript (its `this` the example's clock) gives what the step gives;
  - and an example tells nullish from a truthy test (the rival rule, `or-default`, its operator in place of `??`), so a step that discarded zero would show.

  The check holds every tie.

The scenes:

- **trace** (17 steps). It opens the consumers, then the review, then the reader's circuit and the child it calls, with the read step's provider pressed to show its SEJ and spec. Every check after that stands on one board that fits the screen (the rule in [sdlc.md](../../docs/sdlc.md#who-does-what)). Which parser will run and did the parser read my file are drawn on the child's own circuit, whole and lit by its run, never in panes beside it: each tie's two ends are parts of the circuit (the request it was given, the read step, the slot on the parser's port, the provider, the Node kernel, the outcome), each part carries the numbers of the ties it ends, and the tie pressed opens in a band above the circuit, its expected end over the one part and its observed end over the other, a line down to each and the verdict between them. Which parser holds nine ties: each declaration carrying the digest of the next, the profile naming the provider, and the kernel, profile, program and library the run resolved. Did the parser read my file holds five: the call, the file, its length measured, the digest claimed and the digest computed again from the source. Both boards carry the child's seven fixtures above its circuit: press one and it runs there through the Node kernel, the dot going step by step, and each tie lights as the run reaches its two ends, so a request that isn't ready leaves every tie on the read step waiting. A tie is data, never a value worked out for one run: two SEJ expressions read off whichever run is shown (the given, each step's value by its name, each call's request and resolution, the records the board names in data/catalogue.json `boards`), the step it waits for worked out from what it reads and the parts it ends on. Then it presses line 58 and verifies the trace on a third: the code with each detection's columns underlined, what the rules found with their templates, the step folded to stand whole with each form marked by who wrote it, the examples, and the tie-out. Each tie is numbered on both its ends; pressed, it stays pinned, its ends lit and its full expected and observed beside it. The beats press the ties in turn, from the bytes through the spans, the template, the credits and the model, to parity and the example that tells nullish from a truthy test. Every board scales with the view, and `scripts/look.mjs` measures it at every beat that works on one: whole in view, nothing on it cut off. `scripts/check.mjs` holds every tie on every board, and, at each beat that presses a tie, finds both its ends drawn on the board. It ends on the review record: who checked each thing, what they pressed and saw, what they compared it with, and nothing left open.
- **inspection** (15 steps). The recorded inspection says generation 57 found no such provider, and that alone is unverified. The check is the catalogue's own capability, `verify-provider-inspection` (its SEJ in data/commands, its fixtures' answers composed by reference from the records read), drawn on its own circuit. The scene reads the selection for the same snapshot and its receipt, which runs the check on them, then presses the four comparisons on the circuit (the same key, the whole list, a known provider found, nothing pointing to it), and the table decides confirmed absent. Then it runs the check's planted fixtures right there: the key on a page of the selection turns the pages tie red and decides a conflict, and a selection read for another snapshot breaks the scope tie. The parser is then declared on the child's own circuit, the definitions in order beside it, the one a tie is about shown whole as it is sent: each is sent expecting that absence, and each stored digest is tied to the reviewed one on the part of the circuit it stands up (the library and the program on the Node kernel, the port and the binding on the read step's slot, the provider on the provider), the binding last. Once all five are stored the child's fixtures run there, and the first shows the port called the profile you bound. It ends on the record.

- **request** (12 steps). One request through the reader, a step at a time on its circuit: an ordinary request takes the existing path; the clock is measured against its digest, its parser checked, its rules looked up, and the child called through the parser's port to the Node kernel; the answer comes back unchanged (713 nodes, 82 detections, 634 plain reads). The model's names give the default writing, revision 3 writes the same sources, and bytes that don't match their digest, or a stale mapping, stop where they fail with nothing falling back. Each request is one of the reader's fixtures.
- **activate** (14 steps). Proven and activated in stages: the starting point recorded, the child stored and active in generation 58 with the ordinary reader still in service, both reader changes staged and the 25 pairs checked before the import, then generation 59 published and activated. The receipt matches a fresh read, each of the 25 cases is paired with its own observation, the activation is verified, and roll back stays one press away.

The trace and inspection were built first, as the rule for a heavy visual asks; the owner confirmed them, and request and activate followed. The last, the review tested against planted ways it could be fooled, follows. The review page lists them, with both capabilities and the five declarations.

`scripts/check.mjs` holds the rest: every outcome of both capabilities reached and every fixture holding through the Node kernel, every circuit's providers under it, the declaration digests chained, the receipt equal to the selection read over every page, the decision as the table gives it, the zero example giving 0, every narrated line to the production policy, and each scene ending complete (the record holding every question opened and nothing differing; the inspection's comparisons all made, every declaration stored and the run done).

## Cost

- **A port:** one scenario run. Each host call is one provider call, held to two contracts. Views are drawn again once per port.
- **The bundle** (`bundle.json`) is about 1.4 MB and is put together on request in about four seconds, most of it the 20 files' reading by rule, both files' writing by rule and the 15 converted documents' loading included (the two the load scene opens whole, about 160 KB). It is read once per page.
- **Writing a file:** one pass of the writer, under 60 ms for either file. The sources are about 24 KB and 86 KB: a method called from inside the class runs in place, so the clock's sources repeat the tick's steps where resume, pause, speed and next call it.
- **Parity:** one headless browser, run when a file or its sources change. The bundle marks it stale by digest.
- **What is kept:** each converted file's sources, by digest, in place of the file.

Nothing grows with the size of what is referenced. The examples are composed from kept circuits and the kept run by reference (`scripts/compose.mjs`), never copied.

## What the backend must add

From `data/needs.json`:

- mechanics detected by rule in the reading of JavaScript, and the SEJ written by rule
- the frontend kernel in the kernels repository
- the thirteen host providers with their contracts
- the `entries` and `json-text` operators in every kernel
- floating arithmetic, slices and iteration (the coding agent's declared operators)
- the kernel's manifest
- parity as a check
- the view tree's contract
- every source written by rule held to the shared SEJ source contract, checked as each document loads
- each converted source carrying its canonical feature spec
- `read-code-into-circuit` at revision 2, and `parse-frontend-syntax`
- the parser declared: library, program, port, provider and binding
- the inspection kept as a record
- the providers selected for a snapshot, read independently
- the selection receipt
- bindings and dependencies, as read
- run evidence, parent and child
- the review record, in both clients
- a project read as one from its entry, and every form with the place it was read from
- a draft and the revisions that ran, with the running UI in a frame of its own
- a property held over everything a circuit can reach, and the place a missing answer was filled in
- a live run admitted for one revision, with a receipt any later draft can be held to
- a fixture that says what the page should say, and the agent's finding kept with everything it looked at
- a converted file's trace with exact ranges, its source reading and its step relations, saved with the writing
- each case visit with its own identity, the original and the SEJ observed and compared by type, and the adapter's events in every kernel
- a review link that opens the same pair, selection, case and visit

## Files

`data/` holds the words, look, the IDE's words and ties (`data/ide.json`), its projects (`data/projects`), use cases, needs, kernel, the rules mechanics are detected by (`data/mechanics.json`), the owner's listing, each converted file's module (with the model's share) and scene (which of the writer's parts each beat lands), parity as the browser kept it, the fixtures parity's examples became (`data/fixtures`), and sfx-platform's converted files as taken with the schema it holds them to (`data/sej-files`, recorded in `data/sej-files.json`). `contracts/` holds the draft schemas for every data file but those: the taken documents are held to their own schema, `data/sej-files/.sej.schema.json`, as taken. `js/kernel.js` and `js/hosts.js` are the kernel and the browser's hosts, `js/mechanics.js` the reading by rule over acorn's tree (`vendor/acorn`), and `js/writer.js` the writing by rule. `data/catalogue.json` and `0` are the catalogue's side of read-by-rule, worked out by `scripts/catalogue.mjs` and drawn by `js/catalogue.js`. `data/inspections` holds each inspected file's original and inspection, worked out by `scripts/inspection.mjs` and drawn by `js/inspect.js`. `js/view.js` is the screens, `js/mount.js` the shell, `js/player.js` the shared player, `js/live.js` the live panes and `js/parity.js` the parity bench. In `scripts/`: `serve.mjs` serves the design and prints every scene's address as it starts, read from the bundle in the use cases' order (a new scene is listed without touching the script), `bundle.mjs` puts the data together, `compose.mjs` computes each beat's SEJ from the writer and holds the examples, `parity.mjs` runs parity, `fixtures.mjs` writes the fixtures, `look.mjs` takes screenshots and `check.mjs` runs the checks.

```
node designs/frontend-kernel/scripts/serve.mjs              http://127.0.0.1:4412/designs/frontend-kernel/, and every scene's address
node designs/frontend-kernel/scripts/parity.mjs [module]    parity in headless Chrome, kept in data/parity
node designs/frontend-kernel/scripts/fixtures.mjs [module]  fixtures from parity's examples, kept in data/fixtures
node designs/frontend-kernel/scripts/check.mjs              the design's checks
node designs/frontend-kernel/scripts/check-meaning.mjs      every interpreted source revision, operation, target and label
node designs/frontend-kernel/scripts/look.mjs <out-dir>     screenshots of the review page and every scene
```

The design reads the coding agent's copy of the console's files (`designs/coding-agent/data/code/live-circuit`) and its own copy of the converted files (`data/sej-files`). Both were taken once as text; nothing here reads or links the sfx-platform repository.
