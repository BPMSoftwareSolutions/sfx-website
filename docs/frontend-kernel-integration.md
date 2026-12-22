# How to transform a console file into well-designed SEJ circuits and modules, and verify it, in sfx-platform

**Integration plan for the coding agent · December 12, revised December 16, 2026 (transforming a file into modules: every line traced, a file read by responsibility on the circuit, an accepted merge written at the module's boundary revision)**

**The point is the transformation.** Converting a console file isn't translating it line for line. Written function by function, a large file keeps its old shape: one handler doing a use case's whole work, the same request built in two places. The conversion turns existing code into well-designed circuits and modules: every function written by rule, the file read by responsibility into the use cases and scenarios a person reviews one at a time, every circuit drawn coherent, and each structural improvement the evidence supports written by the writer at the module's next boundary revision. Parity and fixtures prove the behavior is kept; measures counted from the writing prove the structure is better. The owner, 2026-12-16: “it's about transforming existing code to high quality design circuit and modularity.”

Start with a question someone using the console can answer. When I step through a replay, does the clock stop on the same frame? When I open a declaration, do I see the same tree in the same order? To answer, run the JavaScript and the generated SEJ on the same inputs and compare what happens at each step.

| What are you checking? | Where to look | What the result establishes |
| --- | --- | --- |
| Did the reader use my file and the right rules? | [API catalogue → Consumers → Frontend kernel → `read-by-rule`](api-catalogue-maintenance-integration.md#how-to-verify-the-reader) | The parser, file, mapping and answers you can trace to a particular run. |
| Did the conversion preserve behavior? | [Coding agent → Frontend kernel](#how-to-verify-a-source-on-its-circuit) | Which browser examples matched, which fixtures ran and which outcomes they reached. |
| What will the console load? | [Open the SEJ document](#14-a-converted-file-opens-as-an-inspectable-circuit) | Whether the source, original, proof, schema and approval still agree with the document on disk. |

### How to use this plan

The [frontend kernel design](../designs/frontend-kernel/README.md) supplies <!--fact:scenes-->eighteen<!--/fact--> scenes for this view. **A view becomes SEJ** (`navigation`) and **Time becomes SEJ** (`playback-clock`) follow the two conversions. **A converted file opens as a circuit** (`load`) opens saved documents. Two more play the project IDE on the view's **Project** screen (decision 15): **Ask for it, see it run** (`stock`), a new two-file project a person and the agent write together, run on fixtures and then live, and **Click it, trace the click** (`click`), the console's own declaration tree pressed in the preview and traced back to the line that drew what you see. <!--fact:inspect-scenes-cap-->Thirteen<!--/fact--> inspection scenes (`inspect-*`, decisions 16 to 20) transform a converted file into modules on the circuit: they open it on what someone can do in it, turn one handler into its scenarios, write an accepted merge at the module's next boundary revision and prove the structure better on the same inputs; they trace every line to its SEJ and back, compare the two sides on one input, keep reviews and decisions by revision, and do it all by keyboard. The [catalogue plan](api-catalogue-maintenance-integration.md#how-to-verify-the-reader) covers the <!--fact:reader-scenes-->four<!--/fact--> scenes that check the reader. Each scene belongs to one coverage map.

The original listing in `data/uses.json` assigned <!--fact:inventory-files-->181<!--/fact--> files to <!--fact:uses-->ten<!--/fact--> use cases. Those numbers describe the starting inventory. Follow [decision 13](#13-the-other-179-files-are-converted-in-use-case-order-without-waiting) for the use cases after the two pilots. A file can proceed without a new scene.

Adopt [the shared SEJ engine](sej-engine-integration.md) and [the coding agent](coding-agent-integration.md) first. Reuse the evaluator (`sej/js/sej.js`), kernels document, fixture rules, strip, spec, shell dock (`agent`), splitter, conversation, operators and mapping authorities. This plan adds the in-page kernel and its view, specifies what the reader must return and describes the two pilot conversions.

The original comparison used a clean sfx-platform checkout at `f310649` (December 9, 2026) with both prerequisites in place. Check these files when applying the plan to a later revision.

- `live-circuit/circuit/`: the files the owner listed on 2026-12-12 (<!--fact:inventory-files-->181<!--/fact--> files, <!--fact:inventory-bytes-->3,539,233<!--/fact--> bytes), above all `navigation.js`, `playback-clock.js`, `dom.js` and `circuit-runtime.js`, which imports the first two;
- `live-circuit/circuit/sej/js/sej.js`, `sej/js/kernels.js` and `sej/data/kernels.json`;
- the coding agent's `agent.html`, `agent/js/`, `agent/data/` and its conversation;
- `web-assets.mjs`.

The design read the two files from the coding agent design's copy of `live-circuit`, taken at `dca3fb7`: `navigation.js` at `sha256:a4906fcf06124cf93d609eb24b9192c682c46c8f15a83497b560e2436a877c2e` and `playback-clock.js` at `sha256:c3d0997c76ccd0cdd0e6f2a7965a7f53797e1f1f6dabb05c3cd3778b6f2a313b`. Where sfx-platform's own file differs from those digests, parity runs on sfx-platform's file and decides (decision 6).

A value between `<!--fact:…-->` and `<!--/fact-->` is written from the design's data when the plan is written, never typed, so it is the design's at the revision you read; take it as a value. Implement the change in sfx-platform. Read the plan and design together, including the exceptions below. Step 1 identifies the governing documents to update in sfx-platform. Use the design for details this plan leaves to it.

Record the design revision in the adoption commit message. Check which design and plan revisions you read with `git log -1 --format=%H -- designs/frontend-kernel docs/frontend-kernel-integration.md`. Take the JSON and stylesheet as text once, applying the decisions below. Maintain them in sfx-platform from then on. The platform must have no importer, sync, path, URL, pin or tool that reads sfx-website. Implementation requires no change to the design repository.

## Reading a conversion in code review

Use [the design’s Meaning contract](../designs/frontend-kernel/contracts/meaning.draft.schema.json) and [its example](../designs/frontend-kernel/data/meaning.json). After the writer has produced SEJ, the coding agent’s existing model loop interprets the circuit for review. It can supply a purpose, short labels and a reason for each. The harness supplies the original ranges, step keys, guards, callers and consumers. Validate against the same writing and return indistinguishable labels or unsupported claims to that conversation. Store the interpretation separately, bound to the original, writing and trace. Invalidate it when the evidence changes. Opening a review never starts inference.

Both clients draw the interpreted names by default in the IDE, converted files, fixture runs and inspector. Pressing one reveals its source and SEJ. Switching to identifiers preserves every link, light, visit, selection and comparison. A name is an interpretation and carries no proof. In the time reader the two reads of `xs.length` must explain the existence test and the upper bound separately. The invalid-time branch must still show the observed difference between NaN and null. A skipped branch carries no match. Adopt the worked inspection as a design simulation, with saved and reconstructed steps distinguished.

## What this revision changes

The most recent change explains [what a person or an agent can verify on the circuit](#how-to-verify-a-source-on-its-circuit). It also distinguishes a recorded browser comparison, a fixture you can run here and a live observation. The following changes apply to anyone who adopted the first plan.

1. **Generate SEJ from the syntax tree.** The design's `js/writer.js` applies the `writes` rules in `data/mechanics.json`. A scene specifies which parts to show at each beat (`write`) or which rule revision corrects a difference (`mend`). Compute the edits from the writer's output. Credit a form when the writer creates it. The original scenes contained handwritten SEJ and assigned credit by proximity to a detection. Discard that earlier approach (decision 2).
2. **Use the fourteen generated sources.** These replace the thirteen copied from the first scenes. Navigation produces `navigation-render-detail`, `navigation-open`, `navigation-authority-tree-root-toggle` and `navigation-authority-tree-more-click`. The clock produces `playback-clock-load`, `-cancel`, `-arm`, `-tick`, `-resume`, `-pause`, `-speed`, `-next`, `-seek` and `-gap`. The getter returns its value on `gap-value`. There is no `rate` source (decision 5).
3. **Keep the model's contribution identifiable.** The writer derives `app` and `original`. Module data keeps `model` (outcome names, input types, spec sentences and crash-only failures) alongside examples, live controls and cases (decision 5).
4. **Fix differences in the shared rules.** Revision 2 introduced `entries` for navigation. Revision 3 introduced fraction operators for the clock. A new rule revision requires regenerating the converted files and repeating their browser comparisons. Never edit generated SEJ to fix a difference.
5. **Continue in use-case order.** One approved pattern covers qualifying files. Bring exceptions back to the conversation. The first extension covers modules of exported functions, the shape of 17 of the 20 original JavaScript inputs (decision 13).
6. **Remove `conditional-scenario`.** The writer expands an internal method call in place. One scenario no longer needs to enter another.

On December 13 the design loaded two snapshots of sfx-platform's `.sej.json` documents as `kernel/js/boot.js` would. It loaded 15 at `e602573` (01:28), then 24 at `b1d0d63` (07:39). The second snapshot included `.sej.schema.json`. The digest checks matched and all 24 documents passed that schema.

7. **Inspect a converted file.** Open a document from Files. Select a source on its circuit to see the checks, module, proof, each form's origin and the corresponding lines in the retired file (decision 14, `load`).
8. **Validate every document.** Follow `$schema` to `.sej.schema.json`. Use the contract built by `tools/frontend-kernel/build-sej-schema.mjs` and checked by `tools/frontend-kernel/validate-sej.mjs`. If the `contract` check fails, show the findings and prevent startup for that document. The schema already accepts `true` for an outcome's `when` and camel-case step names. The earlier request to change the writer for these cases is withdrawn.
9. **Each source needs a spec.** The 24 documents in this snapshot carry `intent` and lack `feature`. Their screens can show the expressions and who wrote them. To show the corresponding spec, the writer must generate its structure and ask the model for its sentences (decision 14).

Later on December 13 the design added the project IDE, its two scenes and the needs they reach. Build it beside the conversion work, without waiting for the sweep:

10. **Add Project to the view.** Project (`/circuit/agent?frontend=project&project=<id>`) opens a coding agent project in the IDE: its files and source, its circuits on the board, and its running UI, each leading to the other two (decision 15).
11. **A project is a draft, and only a revision runs.** Every edit, the person's or the agent's, is a conversation line, and the draft is the project's files with every edit folded over them. **Run circuit** makes a revision by digest. The preview, the board and the trace stay on the revision last run, and say so while the draft moves on (decision 15).
12. **No project code runs.** The draft is read through `read-code-into-circuit`, and the preview runs only the SEJ that reading wrote, on `node-page` in a frame of its own, every provider answered by the fixture (decision 15).
13. **Every view can have the whole screen.** The source, the circuit, the preview and the pane under the board each carry Expand. The preview keeps running at full size, with its fixtures above it and the way its last press went below. Escape puts it back (decision 15).
14. **Nine needs join decision 10.** Five the API catalogue adds (`project-reading`, `source-links`, `reachable-properties`, `fallback-finding`, `page-expectation`) and four sfx-platform builds (`project-revisions`, `preview-frame`, `run-admission`, `pinned-finding`).

On December 16 the design grew the inspection of a converted file from two scenes to thirteen, from the owner's brief *Inspect a JavaScript to SEJ conversion* and its decomposition brief *From a code file to a set of scenario circuits*. Build it as decisions 16 to 19 say:

15. **Every line of a converted file selects its SEJ.** The whole file is written (for the run analysis controller, <!--fact:app-circuits-->144<!--/fact--> circuits and <!--fact:app-steps-->3,823<!--/fact--> steps at the reader's rules revision <!--fact:reader-revision-->39<!--/fact-->), every step credited to the exact range it was read from. A token is tied exactly, as part of a larger step, or as names only; nothing executable is partly mapped or unmapped (decision 16).
16. **The inspection screen answers three questions for any selection** (is there a saved conversion, where did it go, did it agree), with the positions the trace keeps, pairs after a repair, the files a call is followed into, an index counted three ways, a step's name reviewed and kept, a search by name or ID, the whole review by keyboard and a narrow layout (decision 17).
17. **A file opens on what someone can do in it, drawn on the circuit.** Each responsibility is a chip holding the circuit it composes; a use case is its composition circuit, each scenario a step that runs its own circuit; a scenario cut from part of a function is a circuit of its own. Proposals and their decisions are marks on the parts they change (decision 18).
18. **The shared engine gains three things:** an operation's name on two lines where one can't hold it, a key a scene presses, and a scenario run under a condition (decision 19).
19. **Only a coherent circuit is ever drawn** (decision 20). What sfx-platform showed for `circuit/circuit-runtime.js`, an empty board under a rule's sentence marked *Purpose unknown*, never appears again.
20. **Twenty needs join decision 10,** every one built in sfx-platform except `adapter-events`, which the kernels add.

Later on December 16 the owner added: “and remember, it's about transforming existing code to high quality design circuit and modularity.” And: “make sure the scenes reflect that clearly.” The four decomposition scenes now play the transformation from the file as written to modules proved better (decision 18):

21. **A file opens as its modules** (*From a file to its modules*, `inspect-overview`). Written function by function, it kept its old shape, so it opens on its responsibilities, each a module of scenario circuits.
22. **One handler becomes scenarios** (*One handler becomes four scenarios*, `inspect-export-flow`): the export handler's whole work as its use case's composition of scenario circuits.
23. **An accepted merge is written** (*Write a merge, decline a split*, `inspect-proposals`). The accepted request builder is written by the writer at the module's boundary revision <!--fact:boundary-revision-->2<!--/fact-->: a circuit of its own, run from both sites, every other step keeping its name, the expressions before and after under the board. A decision alone still changes nothing. The new need `boundary-writing` joins decision 10, and `sej-file-spec`, which `load` reaches, gets the row it lacked.
24. **The improvement is proved** (*Prove the modules are better*, `inspect-structure`): the places that build the request counted from each writing, two as written and one as modules, and the behavior the same on the same inputs.

## What the owner asked for

The owner, 2026-12-12:

- “We need to create a design for a frontend node kernel as a foundational invariant so that we can convert all of these node files to SEJ and execute them through the kernel”, with the listing of `live-circuit/circuit`.
- “Now, let's create the integration documentation for the frontend kernel”.
- “Does the design and the plan show we're using deterministic mechanism to convert node code to SEJ, rather than relying primarily on non-deterministic inference?”
- “The mechanics in node code can be easily extracted so that we rely on the model for very little inference”.
- “These mechanics should be easy to detect: branch, iteration, exception-handling, throw, object-construction, serialization, normalization, validation, fallback, retry, state-mutation”.
- “the design should highlight how they are detected deterministically”.
- “Is there something missing from the design scenes and integration plan?”, on sfx-platform's report that two files were on SEJ copied from the design, the reading and the conversion loop not built, and the other 179 files waiting on the owner's word.

The owner's brief for the project IDE, 2026-12-13 (the design keeps it as `frontend-kernel-ide.md`):

- “I'd make the **project** the unit of authoring and the **circuit revision** the unit of execution.”
- “For newly authored code, the original has never run. What establishes correctness is the user's intended outcome, the declared properties of the circuit, and the fixtures that exercise it.”
- “The running UI should be right there in the IDE, and you should be able to click it.”
- “keep the running preview pinned to the revision the user chose.”
- “edit a Node interaction, inspect its circuit, run it with a fixture, click the resulting UI, and trace that exact click back to the source—all inside the same project.”

And, on the IDE's design, 2026-12-13: “that preview better be expandable. It shouldn't be trapped between a bunch of panels.” Then: “update the integration documentation so that sfx-platform can integrate these design scenes and screens.”

The owner, on SEJ, kernels, fixtures, panels and inference (recorded in sfx-website's `docs/sdlc.md`):

- 2026-12-12: “SEJ+kernels is the magic behind the whole architecture. Everything is an effect of that architecture”.
- 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.”
- 2026-12-11: “make sure that when something runs on its fixture that it gets resolved through a kernel. That's critical because it establishes execution integrity.”
- 2026-12-11: “the UI should never have frozen panels or frozen sidebars that the user can't resize.”
- 2026-11-21: “What we've built depends on inference, so live verification is critical.”

The owner, on inspecting a conversion, 2026-12-16:

- “and remember that we are not limited by what's implemented today. The backend will serve the frontend, and whatever changes that need to be made to meet the design scenes.”
- “yes, proceed with writing app.js by rule and build scenes 3-9”
- “**Conversion should improve the architecture of the program.** Translating a massive JavaScript file into a massive SEJ circuit preserves the original structural problems.”
- “Inference proposes meaning and responsibility boundaries. The deterministic declaration rules govern executable transformations.”
- “Our main inspection surface is the circuit. These design scenes look weak”
- “Create the integration documentation so that sfx-platform can integrate these design changes.”
- On sfx-platform's inspection of `circuit/circuit-runtime.js`, an empty board titled *Run createCircuitRuntime on the page instance that owns this port.* and marked *Purpose unknown*: “Make sure the design establishes coherent circuits as mandatory. We never want see this mess”.
- “and remember, it's about transforming existing code to high quality design circuit and modularity.”
- “make sure the scenes reflect that clearly.”
- “update the integration docs for sfx-platform. The documents should never drift”

The briefs are sfx-platform's own: `docs/frontend-kernel/visible-conversion-verification.md` with `inspect-conversion.feature` (14 scenarios), and `docs/frontend-kernel/scenario-decomposition.md` with `scenario-decomposition.feature` (8 scenarios), at `293ccbf3`.

## What you are building

**The frontend kernel runs the converted file in the page.** When a port receives an event, `node-page` starts the corresponding scenario with the current state. It evaluates the steps with `sej/js/sej.js`, commits the selected outcome, delivers the events the scenario raised in order and updates the views in place.

The kernel resolves each browser call by profile (`node-page/<host>`), entry and digest. It checks the request and response against their contracts. Only the <!--fact:hosts-->thirteen<!--/fact--> host providers can interact with the browser. They are embody, measure, clock, timer, chance, keep, address, exchange, stream, clipboard, download, print and file.

**The rules translate JavaScript into SEJ.** The reader finds branches, iteration, exception handling, throws, object construction, serialization, normalization, validation, fallbacks, retries and state changes in the syntax tree. It also identifies effects that require a host. The writer visits statements in order and applies the first matching rule to each expression. It tracks what each loop changes and uses the module's structure to recognize a machine or view.

For each form, the writer records the rule, revision and source line, a direct translation (a *plain read*) or the model's contribution. The model names outcomes, assigns input types, writes the spec sentences and describes failures that previously caused a crash. The reader lists any node the rules cannot translate as a *hole*. Decision 4 explains how the model answers those questions.

**The conversion improves the file's structure.** The writing keeps each function's shape. The inspection reads the file as its responsibilities, each a module of scenario circuits composed per use case, and draws only coherent circuits. Every merge the evidence accepts is written by the authority at the module's next boundary revision: the code written once as a circuit of its own and called from each place it was built, compared on the same cases, with not a line of code changed (decisions 18 and 20).

**Frontend kernel, a view of the coding agent's place**, with five screens:

| Screen | What it shows |
|---|---|
| **Project** | The IDE (decision 15): a project's file tree and source in colour, its circuits on the board with their fixtures and checks, and the UI its last revision draws, running and pressable, each view leading to the other two; under the board, the checks, a part's SEJ, what the last edit changed, the way the last press went and the live run's receipt; the agent in the dock |
| **Files** | The owner's listing by folder: each file's size, the mechanics and effects the rules found in it, its state (code, SEJ, replaced, staying), and the ten use cases in order |
| **A file** | Its mechanics, detected by rule: a tile for each with its count; one pressed lights every line it was found on and shows its rules beside each place. Then the circuit the shared engine draws from the SEJ, with `node-page` over every host provider; a click on a part shows its SEJ and spec, linked. Then the code in colour, the SEJ with the strip of the last step's change, the ports, parity as the browser kept it, the fixtures run through the kernel, and the file and the kernel live side by side |
| **Kernel** | Its loop, its host providers and their contracts, how mechanics are detected (every rule), what code becomes, its operators and its manifest |
| **A converted file's document** | Checked as it loads, as the boot checks it and against `.sej.schema.json`; its module; each source's circuit, a part pressed showing its SEJ, its spec and who wrote it, its lines lit in the original; and its proof (decision 14) |

**What the person sees in the conversation.** When someone asks the coding agent to convert a file, the dock shows four steps.

1. Read the file. Show the detections and which syntax nodes still need an answer.
2. Generate SEJ. Group the changes by source and show who or what wrote each form.
3. Compare the file with the SEJ in a browser and run the fixtures. Show the first difference and any outcome the fixtures missed.
4. Propose retirement when the checks pass. Show the person's decision or the approved pattern that covers this file.

Show each missing capability as the agent encounters it. A browser match describes the examples tested. Approval and retirement have their own evidence.

**What the two pilot comparisons cover**

| File | Becomes | Parity | Fixtures |
|---|---|---|---|
| `navigation.js` (`renderDetail`, a view) | four sources: `navigation-render-detail`, `navigation-open`, `navigation-authority-tree-root-toggle`, `navigation-authority-tree-more-click` | three declarations, every step, at revisions 2 and 3 | six, every outcome, `NOT_DRAWN` and `NO_DETAIL` among them |
| `playback-clock.js` (`PlaybackClock`, a machine) | ten sources: load, cancel, arm, tick, resume, pause, speed, next, seek and gap | two replays, every step, every event handed out and every timer, at revision 3 | thirteen, every outcome, `INVALID_REPLAY_RATE`, `INVALID_REPLAY_POSITION` and `NO_TIMELINE` among them |

After retirement, `circuit-runtime.js` reaches the fourteen sources through stand-ins. The manifest identifies each source by digest. The original files remain available under `retirement/` for comparison. In the pilot snapshot, `circuit-runtime.js` and `run-context.js` still import `dom.js`, so it stays in place.

## Where sfx-platform stands, and what stays

At `f310649` with the two plans landed:

- **`live-circuit/circuit/`** is the console: 181 files across its folders. `circuit-runtime.js` imports `navigation.js` (which imports `dom.js`) and `playback-clock.js`. Every file is code.
- **The shared engine** (`sej/`) evaluates SEJ with `sej.js`, the port that answers the kernels' vectors. It draws circuits with `kernelOfProvider` standing each provider's kernel above it, from `sej/data/kernels.json`: Node, .NET, Java and Python with their profiles. It runs fixtures with `fixtureRunOf`, and it draws the strip, the spec, the linked reveal and the dock.
- **The coding agent's place** has its conversation (`list-agent-conversations`, `read-agent-conversation`, `send-agent-message`, served). It has its declared operators (`agent/js/operators.js`, registered with `sej.js`) and its reading through `read-code-into-circuit` (served for JavaScript), whose structure is the estate's Node mapping authority, `node-syntax-mappings` (its decision 3).
- **Nothing runs SEJ in the page as the page's own code.** The shared engine evaluates and draws; no page is run by a kernel.
- **Projects, and what the IDE builds on** (read at `71806da`, December 13). The coding agent's place opens a project at `/circuit/agent?project=<id>`, the id being its creation run's. `arrange-agent-conversation`, `list-agent-conversations` and `follow-agent-conversations` keep which conversations a project holds, across both clients. `read-repository-into-circuits` keeps a repository the person attached once, by its digest, with every file's path, digest, language and text, and its reading at each revision (`agent/contracts/repository.schema.json`). `agent/js/board.js` and `agent/js/ties.js` draw a verification board and read its ties off a run. The project record (`docs/coding-agent/projects/README.md`) leaves repository holdings and circuit group revisions as obligations of their own: decision 15 meets both.

**All of that stays and behaves as it does today,** apart from the two files this plan replaces, whose importers behave exactly as before (decision 6). The coding agent's every view, line and action is unchanged; Frontend kernel is a view beside them.

## What you must not do

1. **Do not run the design's reader or writer.** The design's `js/mechanics.js`, `js/writer.js`, its `data/mechanics.json` and its vendored parser are the design's own, as the coding agent's regular-expression profiles are. Reading and writing are the estate's, through `read-code-into-circuit` and the mapping authority (decision 2), which you make yourself from the API catalogue's Consumers view (step 4 of the order of work). Nothing in sfx-platform parses a file.
2. **Write no SEJ by hand, and let no model write a form a rule writes.** The model names the outcomes, types the inputs, writes the spec's sentences and declares a failure the code met only by crashing. A reply that writes an operator, a provider call, a step's `when` or a view field is turned back (decision 4). A node no rule writes (a hole) goes to the model, which reads it and is credited with it until parity proves the reading and it becomes a rule. A parity difference is mended by a revision of the rules, never by an edit to the SEJ.
3. **Do not build a second evaluator.** `node-page` evaluates with `sej/js/sej.js`. The kernel adds the loop, the hosts and the state, nothing else.
4. **Nothing converted touches the page on its own.** A source draws only through embody, reads the time only through clock and sets a timer only through timer. A source that calls anything else directly is wrong.
5. **Do not remove a file before parity holds and its fixtures reach every outcome.** This holds file by file, in the sweep too (decision 13). Parity holds on every example at every step, and every outcome of every source is reached by a fixture through the kernel (decision 6).
6. **Put no words in code, and name no file, capability or source in code.** The view's words are `agent/frontend/data/surface.json`. A module's ports, calls and throws are its module data. The kernel's hosts and contracts are `kernel/data/kernel.json`.
7. **Change nothing in sfx-website.**
8. **Run no project's code.** Not in the preview, not in a worker and not in a test. A project's files are only sent to the reading. The preview runs the SEJ the reading wrote, on `node-page`, and draws only what `embody` hands it (decision 15).
9. **Draw no responsibility, use case, scenario, proposal or measure as a tile, list or table standing in for a circuit** (decision 18).
10. **Ship no design case or comparison of the design's.** The inspection's cases, its design case and the decomposition's visits are the design's data; sfx-platform's come from its own comparisons and inference, by revision.
11. **Draw no circuit that isn't coherent** (decision 20): no empty board, no rule's sentence, identifier or *Purpose unknown* as a circuit's title, no unnamed step, no circuit over the bounds drawn whole, no name cut.
12. **Make no structural change by hand.** An accepted merge is written only by the authority at the module's next boundary revision (`boundary-writing`, decision 18): never by editing SEJ, moving code, or a model writing a form. A decision alone changes nothing, and a merge whose sites aren't the same code is refused.

## Decisions

### 1. The frontend kernel is `node-page`, in the page

`live-circuit/circuit/kernel/js/kernel.js` is the design's `js/kernel.js`, taken whole. It provides:

- `createKernel({ app, sources, profiles, contracts, hosts })`, with `port(name, given)`, `state()`, `mount(region, element)` and `drain()`;
- `fixtureRun(source, fixture, o)`, the kernel's own fixture runner.

Its evaluator is `sej/js/sej.js`. The design's import of circuit maintenance's `sej.js` becomes sfx-platform's `../sej/js/sej.js`. Nothing else in it changes.

**The loop:** one event at a time. A port starts its scenario on the state. Each step's expression is evaluated. A step that names a host provider is resolved by that provider's profile (`node-page/<host>`), entry and code digest, its request held to the host's `request` contract and its answer to its `answer` contract. The outcome the SEJ selects commits its answer to the state, where the port's `commit` says, and a failure outcome commits nothing. The ports the run raised run next, before any event waiting outside. Every view is drawn again, and the embody host patches it in place.

`kernel/data/kernel.json` is the design's `data/kernel.json`: the kernel, its evaluator, its loop, the thirteen hosts with their request and answer contracts, what each effect becomes, and its operators.

**Reason:** the owner asked for a frontend node kernel as a foundational invariant. The Node kernel's law in the page means one law runs everything, and a converted file's behaviour is the SEJ's, held by the same vectors as every other kernel.

### 2. Mechanics are detected by rule, the SEJ is written by rule, and the estate's reading answers both

This is the owner's question answered: the conversion is deterministic, and the model does very little. Nobody writes a file's SEJ: the rules write it, and the model fills only what JavaScript doesn't say.

**Where the rules live.** In the estate's Node mapping authority, `node-syntax-mappings`, as the coding agent's decision 3 says every reading's structure does. This plan's need `read-by-rule` is a forward revision of that authority, written from the design's `data/mechanics.json`:

- **one mapping per detection rule:** the node types it matches and what the node must hold (an operator, a callee by its dotted name or a method, a constructor, a member, the kind of a right side, a first argument, a consequent, what a test holds, what a change targets (`this`, a local, an outer binding or a member of one), what it is inside or within, whether it stands as a statement, an import it calls, a function it recalls, a parameter it calls), and the mechanic or effect it finds;
- **one mapping per plain kind:** the node kinds read as SEJ directly when no rule matched, and the operators each is read as (a name is a path, a literal a literal, `===` an `equals`, an object's key a field);
- **one mapping per writing rule** (`writes.rules`, 63 of them): the node it matches, by its type and what it holds (an operator, a prefix, whether a member is computed, its property, a constructor, its first argument, its arguments, its callee, what it is called on, what it gives, whether it raises), and the SEJ form it writes, as a template over the node's parts or a directive the writer carries out (make an element, add to a list, bind a listener);
- **the boundary rules** (`writes.boundary`): a class is a machine, its fields one state document, its constructor the load port, each method a port, each getter a port that hands out what it reads on `<name>-value`, a parameter the code calls a port it hands out, and an option whose default does what only a host may (`performance.now`, `setTimeout`) a host provider; a module with no class is a view, the function it exports that draws into its first parameter, opened with what the console calls it with; and the success outcome's id;
- **the revisions** (`writes.revisions`), each with what it says and the parity that asked for it: 1, the first writing; 2, `Object.entries` writes `entries` (navigation's); 3, arithmetic writes the fraction operators (the clock's). Every writing rule is kept with its revisions, so a file can be written at any of them;
- **the model's share,** as the authority's typed questions: a name for each outcome where the code gives none to keep; a type for each input; the spec's sentences; a failure the code met only by crashing, with the check that reaches it; and a reading of each node no rule writes, until parity proves the reading and it becomes a rule.

**How a file is written** (the design's `js/writer.js`; the catalogue's answer reproduces it, and nothing in sfx-platform runs it):

- statements in order, each expression by the first writing rule its node matches; a branch is the condition it is taken under; a return ends what follows; a throw is a failure outcome, named from its message (`INVALID_REPLAY_RATE`);
- a loop is run once to see what its body changes, then written as `iterate` (while, for) or `fold` (for-of) over those values; a function called from inside the file runs in place, and one that calls itself is written once, as a named transformation;
- a view's listener that only hands a port its data is bound to that port; any other keeps what it heard with its instance, and the view replays it;
- a node no rule writes is a hole: written as nothing and listed for the model.

**Every form is credited as it is written:** to the rule that wrote it (with that rule's revision and the line it read), to the kind read plainly, or to the model, and to the part of the source it lands in (a step, a named transformation, an outcome, the given). An edit's credit is exactly the forms in the parts it lands. Nothing is credited by where it sits near a detection. The first revision of this plan credited forms by proximity to a detection: that is withdrawn.

**Its fixtures** are the design's own reading and writing, kept in `docs/frontend-kernel/design/scenes.json.gz`:

- `reading`: the 20 JavaScript files the design's copy holds, each at its digest with every detection (rule, mechanic or effect, line, column, end, the member and the named functions it stands in, and the code it matched), the nodes read plainly and the nodes left to the model;
- `written`: each converted file's sources at each revision its parity ran, every form with its credit: navigation at revisions 1 and 2, the clock at 2 and 3, and navigation at revision 3 by its digest.

Compare the full answers, including who wrote each form, before accepting the revision. The saved readings covered 52,184 syntax nodes. The reader reported 6,121 detections, read 46,168 nodes directly and left three for the model (an import attribute, `import.meta` and a dynamic import). Several rules can match one node.

For an executable comparison, key the sources by ID and compare their canonical digests using the shared engine's `canonical`. Exclude the specs from that digest. The conversion loop checks the model's sentences separately (decision 4). Report the first differing form or credit even when the totals agree.

**What the page receives.** For every derived element, `read-code-into-circuit` returns its node, type, span, mechanic or effect, rule and form. It identifies the parser and authority revisions, returns each source at the requested writing revision (the active one by default), credits every form and asks a typed question for each hole or inferred element.

**What the page draws from it** (decision 3):

- The file's lens: a tile for each mechanic and each effect found, with its count. Pressed, it lights every line it was found on, lists each place with the code it matched, and shows each rule as the authority holds it, read by `read-declaration` by digest, in colour.
- The dock: each turn's edits by the source they land in, with the parts they land and the rules that wrote their forms, the plain reads and the model's names.
- The Kernel screen: every mechanic with its rules and what it becomes, the kinds read plainly and what the model does.

**Measured on the two files**, and held by the replay (Tests 3):

| File | Nodes | Detections by rule | Nodes read plainly | Left to the model | Its SEJ's forms |
|---|---|---|---|---|---|
| `navigation.js` | 615 | 102 | 514 | 0 | 110 by rule, 33 read plainly, 14 by the model |
| `playback-clock.js` | 713 | 82 | 634 | 0 | 215 by rule, 283 read plainly, 15 by the model |

A node can be found by more than one rule, so detections are not nodes. The model's forms are its names for the outcomes (four in navigation, ten in the clock), the types of the inputs, and the failures the code only met by crashing (`NOT_DRAWN` and `NO_DETAIL` in navigation, `NO_TIMELINE` in the clock). Neither file has a hole.

**What the design's writer covered.** Of the 20 JavaScript files in the original sample, it recognized `navigation.js` as a view and `playback-clock.js` and `traversal.js` as machines. It left 53 holes in traversal. The remaining 17 exported functions from modules without a class or a view. Decision 13 describes the first rule for that shape. These counts describe the saved writer revision.

**A construct parity proves** is a forward revision of the authority, with the example that proved it (SRC-03): the design's revisions 2 and 3 are that ratchet. When a revision lands, every converted file is written again at it and its parity run again; navigation, written again at revision 3, holds on all three declarations.

**Reason:** the owner: “The mechanics in node code can be easily extracted so that we rely on the model for very little inference.” sfx-platform's governing SLA already holds that structure is derived and never prompt text, and the coding agent's decision 3 puts every reading's structure in the estate's mapping authorities. Writing by rule there means one reading and one writing for the conversation, the page and every kernel, and its fixtures make them the design's exactly.

### 3. Frontend kernel is a view of the coding agent's place

The coding agent page's view bar gains **Frontend kernel** (`braces`, the design's `shell.here`). It opens:

- **Project:** `/circuit/agent?frontend=project&project=<id>`, the IDE on a coding agent project (decision 15);
- **Files:** `/circuit/agent?frontend=files&folder=<folder>`, the folder open (the first, `circuit`, when none is named);
- **Kernel:** `/circuit/agent?frontend=kernel`;
- **a file's page:** `/circuit/agent?frontend=file&file=<path>`.

The view bar shows Project, Files, Kernel and the open file, as the design's does.

**Drawn by one pure module,** `agent/js/frontend.js`: the design's `js/view.js` screens (`files`, `fileScreen`, `kernelScreen`, `mechanicsHtml`, `detectHtml` and the circuit, reveal, strip, parity, fixtures and live drawing), taken whole, with:

- the design's `top`, `viewbar` and `dock` left out, because the shell draws the bar and the dock draws the conversation (decision 4);
- every read the design computes from its bundle answered from the page's reads:
  - `read-code-into-circuit` for a file's reading, through the conversation (decision 2);
  - `read-declaration` for the authority's rules;
  - the kernel's `kernel.json`, `manifest.json`, `inventory.json` and `uses.json`;
  - the module data, parity and fixtures under `kernel/`.

A file the reading hasn't read yet shows its listed size and its state only: *Not read*, as the design draws a file its copy doesn't hold.

**State** is the page's: the screen, the folder, the file, the mechanic pressed, the member, the source shown, the part selected, parity's revision, the difference open, the fixture open and the live controls pressed, kept in the address where the design's addresses name them.

**Words:** `agent/frontend/data/surface.json`, the design's `surface.json` sections `files`, `file`, `parity`, `replace`, `mechanics`, `kernel` and `dock`, held to the design's `surface` contract with only those sections. The design's `shell`, `player`, `panels` and `review` words are its own pages' and are not taken.

**The look:** `agent/frontend.css` is the design's `styles/frontend.css`, value for value, under `.fk-app`, in both themes. Everything else is circuit maintenance's `circuit.css`, which `sej.css` and `agent.css` already carry.

**Reason:** the conversion is the coding agent's work, so the kernel's view belongs in its place. The design draws it in the coding agent's place, beside the conversation.

### 4. The conversion is a coding agent conversation, and the model's share is held

**In the one dock.** On the Frontend kernel view, the dock (the shell's panel `agent`) shows the coding agent's conversation about the file open, drawn by the coding agent page's dock adapter (`agent/js/repairs.js`, its decision 21). Its lines are the coding agent's line kinds, kept with `send-agent-message`, plus two this plan adds to `agent/contracts/conversation.schema.json`:

- **`reading`** identifies the run, file, detections, syntax nodes read directly and nodes left for the model.
- **`forms`:** a turn's SEJ edits by the source they land in, the parts each lands, each of its forms with who wrote it (rule, with its revision and line; plain read, by kind; model), and its names.

The plan's four steps, the needs as each is reached, and the replacement (`replace`, which the conversation already draws) are the design's `dock()`, drawn by the adapter.

**The model's share, asked in rounds.** `agent/js/frontend-loop.js` is the harness. Each round is an `ask-model` run. Its reply is held to `agent/frontend/contracts/frontend-turn.schema.json`, made of the shared contracts by reference:

- `names`: a name for each outcome the writer left unnamed, by its source and its place (the source's success, or a thrown message);
- `types`: a type for each input of each source, by its given field;
- `meaning` supplies the interpretation described in [Reading a conversion in code review](#reading-a-conversion-in-code-review). It is kept apart from the writer’s forms and parity digest.
- `feature`: the spec's sentences (purpose, story, each scenario's sentence), held to `feature-spec`; the spec's structure is projected from the source and is never the model's;
- `failures`: each failure the code met only by crashing, with its outcome id, why, and the check that reaches it, made only of operators a rule or a plain kind writes;
- `holes`: a reading of each node the writer listed as a hole, by its line and kind, made only of operators a rule or a plain kind writes.

This is what the design keeps in each module's `model`, and the replies the loop accepts are kept there in sfx-platform's module data.

**What the agent checks in each reply**

1. Does the reply meet the contract?
2. Did the model stay within its assignment? Reject attempts to write a rule's form, operator, provider call, step `when` or view field outside a declared failure's check.
3. Does each name or type belong to a part the writer generated? Does each proposed reading address a listed hole?
4. Do the spec and SEJ agree? Inspect any finding from `featureFindingsOf`.
5. Is the request free of secret values and unredacted classified values? Enforce this before sending anything.

Send the failed check back to the same conversation as input to the next round. Continue without a fixed round limit until a round changes nothing.

**Who approves retirement?** The person records approval through `send-agent-message` or an approved pattern. The coding agent's decision 7 applies the change to the original repository after the tests pass, without a new branch, pull request or review. Use `source-change` (`propose-repository-change`) once served. Until then, record the person's decision in the conversation and retire the two pilots in step 6.

**Reason:** the design shows the loop by simulation, and the build's loop is the consumer's, as Troubleshoot's and Run Analysis's are. The harness, not the model, holds that the forms are the rules'.

### 5. The two files' sources are written by rule

The writer's output is the one home of each file's SEJ, and no source is written by hand.

- **Until `read-by-rule` answers** (step 4 of the order of work), the expected sources are the kept writing. `tools/frontend-kernel/sources.mjs` replays each scene's beats from `scenes.json.gz` with sfx-platform's own `applySejEdits` (`sej/js/from-sej.js`): each beat's edits are the ones the design computed from the writer, carried in the beat's `sej`. It writes each source of the scene's last revision to `kernel/sources/<id>.json`, held to `sej-source`, checks each against the kept `written` by digest, and pins each by digest in `kernel/manifest.json` (decision 7).
- **Once it answers,** `sources.mjs` writes them from `read-code-into-circuit`'s answer at the active revision instead, with the model's share from the module data (names, types, sentences, failures). The clock's ten must equal the kept ones. Navigation's four are written at revision 3, and must equal the kept digest of navigation written again at revision 3; parity runs on them at once, as the design's did, and they are pinned in place of revision 2's.

Fourteen sources: navigation's four (`navigation-render-detail`, `navigation-open`, `navigation-authority-tree-root-toggle`, `navigation-authority-tree-more-click`) and the clock's ten (`playback-clock-load`, `-cancel`, `-arm`, `-tick`, `-resume`, `-pause`, `-speed`, `-next`, `-seek`, `-gap`).

`kernel/modules/navigation.json` and `kernel/modules/playback-clock.json` are the design's module data, held to `module`. They keep only what no rule can know:

- the model's share (`model`): its status, the outcome names, the failures with why, the providers named by their request, and each source's spec sentences and input types;
- its examples, its live controls and its cases.

The module's state, views and ports (`app`) and the original's shape (`original`: a view's call, region, the arguments it opens with and what it hands out; a machine's class, its construction, its state and the failure each thrown message is) are the writer's, from the boundary rules, carried in the reading's answer and in the kept writing. `copy` names sfx-platform's own file.

**Reason:** the owner asked for code to become SEJ by rule, with the model doing very little. The first revision of this plan took SEJ that had been written by hand in the design's scenes; that is withdrawn, and the sources sfx-platform holds from it are replaced by these fourteen.

### 6. Parity in a real browser decides, then the importers use stand-ins

**Parity** runs the original file and its sources side by side in headless Chrome:

- the bench page is `kernel/parity.html`, the design's `parity.html` and `js/parity.js`;
- the driver is `tools/frontend-kernel/parity.mjs`, the design's `scripts/parity.mjs` on sfx-platform's own headless Chrome driver;
- a view is pressed with the browser's own mouse;
- a machine runs on the same times and timer ids, handed to both sides;
- the two sides are compared on what they draw, what they hand out, their timers and their faults.

The result is kept in `kernel/parity/<module>.json`, held to `parity`, by the digest of the file and the digest of each revision's sources. It is stale when either changes.

**Where sfx-platform's file differs from the design's copy** (by the digests above), parity runs on sfx-platform's file. Where it differs, the difference is mended as the design's mends are: a revision of the writing rules, made through `read-by-rule` (decision 2), never an edit to the SEJ. Every converted file is written again at the new revision and its parity run again, until every example holds at every step. Each revision is kept in `docs/frontend-kernel/README.md` (step 1) with the example that asked for it.

**Fixtures:** `kernel/fixtures/<module>.json`, the design's, held to `fixtures`. Each is run twice:

- through `node-page` by `fixtureRun`, only the hosts' answers mocked;
- by the shared engine's `fixtureRunOf` on `node-page` (`kernel: "node-page"`, `kernels` from `sej/data/kernels.json`).

Both must reach the outcome the fixture declares, and every outcome of every source must be reached. `tools/frontend-kernel/fixtures.mjs` is the design's `scripts/fixtures.mjs`, writing them again when a revision changes.

**The stand-ins.** `kernel/js/stand-in.js` exports `standIn(module, kernel)`. It is one generic function, driven by the module's `original` and `app.ports`, that gives the importer what it imported:

- **A view** (`original.call`, `region`, `open`, `out`): a function of the same arguments. Called, it mounts `region` on the element handed as `root` and raises the open port with the arguments `open` names. It binds each out port to the callback handed in its place (`out.navigate` → the `navigate` argument).
- **A machine** (`kind: "machine"`, `call`, `construct`, `state`, `throws`): a class of the same name. `new` raises `load` with the arguments `construct` maps into its given. Each method raises the port of the same name. A getter raises its port and answers what the port hands out on `<name>-value`, as `gap` answers on `gap-value`. A failure outcome throws an `Error` whose message is the `throws` key that names it, so a caller's `try` and `catch` behave as before. Each field it had reads from `kernel.state()[state]`.

`circuit-runtime.js` imports `standIn` and the two modules' data in place of the two files, and nothing else in it changes. `stand-in.test.mjs` runs both parity examples through the stand-ins as `circuit-runtime.js` calls them, and they must match the kept parity.

**Reason:** a file leaves only when the browser says its SEJ does what it did, on real input. The stand-in keeps every importer unchanged, and it is data-driven, so the next file needs no code of its own.

### 7. A file leaves by digest

Retire one file at a time. First check that the writer left no holes, the active revision matched the original at every step of every real example, both fixture runners reached every declared outcome and the person approved this file or its pattern.

The migration makes two changes in the repository.

1. Save `<name>.sej.json` beside the original path. Its `$schema` resolves to the repository's `.sej.schema.json`. Include the sources, their pins, the caller boundary, proof and approval.
2. Move the unchanged JavaScript to `retirement/` under its original relative path. Compare its bytes with the digest used for parity. Keep it available for comparison. The running console loads the SEJ.

Check the file's change against the checkout as it stood when the migration began. Shared changes to the loader, rules, host contracts or callers belong to the foundation work. An exception leaves the original active while other eligible files continue.

The initial pilot setup uses `kernel/manifest.json`. Each pin identifies the source and digest, the original file and digest and the digest of the revision tested in the browser. Installed documents carry their own pins (decision 14). At startup `kernel/js/boot.js` reads the manifest once, checks the pins and reports any mismatch before the affected source can run. A helper such as `dom.js` stays active while another file still imports it.

### 8. The host providers, built with the use cases that call them

`kernel/js/hosts.js` is the design's `js/hosts.js`: **embody** (the view tree drawn into a region, patched in place), **clock** and **timer**, which the two scenes call. Each is profiled onto `node-page` with its entry (`kernel/js/hosts.js#<host>`) and the code digest of `hosts.js`.

The other ten (measure, chance, keep, address, exchange, stream, clipboard, download, print and file) have their request and answer contracts in `kernel.json` and their profiles in `kernels.json` now. Each is built in `hosts.js` with the first use case that calls it, in the order of `uses.json`.

`kernel/contracts/view.schema.json` is the design's `view` contract: what embody draws (elements by tag, attributes in order, text or children, and each binding's event, port, data, read properties and whether it stops the default).

**Reason:** the design's needs `host-providers` and `view-contract`. Each host is built when something calls it, to the contract already written, and no host is built ahead of a caller.

### 9. Operators

`kernel/js/operators.js` is the design's `js/operators.js`. It registers **entries** (an object's or a list's members in their declared order, as `Object.entries`) and **json-text** (JSON at an indent, as `JSON.stringify` with one) with `sej/js/sej.js`. It imports the coding agent's declared operators (`agent/js/operators.js`): `fraction-add`, `fraction-subtract`, `fraction-multiply` and `fraction-divide`, with `max`, `slice` and `iterate`. Both are registered before the kernel boots.

Verify these operators with the browser vectors in sfx-platform. For a catalogue operation, use the existing SDA kernel mechanics and declared profiles. A new need is met through declarations. It requires no change to the SDA kernel, its image or its delivery.

**Reason:** the design's needs `frontend-operators` and `sej-fraction`. Navigation's view keeps the order its data declares, and the clock works time as the code worked it.

### 10. Where each need lands

| Need | What | Lands in | Made as |
|---|---|---|---|
| `read-by-rule` | Mechanics detected by rule, the SEJ written by rule at a revision of the rules, every form credited as it is written | The estate's `node-syntax-mappings` and the catalogue's `read-code-into-circuit` | A forward revision of the authority (the coding agent's `reading-profiles`, foundation `profiles`) with its detection, plain, writing and boundary rules and its revisions, and `read-code-into-circuit` revised; from the Consumers view (decision 2) |
| `frontend-kernel` | Node execution rules in the page | sfx-platform (`kernel/js/kernel.js`) | Decision 1 and the browser comparison vectors |
| `host-providers` | Thirteen host providers, each with its contract | sfx-platform | Decision 8 |
| `frontend-operators` | `entries` and `json-text` | sfx-platform | Decision 9 and its vectors |
| `sej-fraction` | Floating arithmetic, slices and iteration | The coding agent's declared operators | Decision 9 and `sej-text-time-order` |
| `kernel-manifest` | The kernel's manifest | sfx-platform | Decision 7 |
| `parity-check` | Parity as a check | sfx-platform | Decision 6; in the conversation, the coding agent's `run-application` (`run-application-on-examples`) once served |
| `view-contract` | The view tree's contract | sfx-platform | Decision 8 |
| `project-reading` | A project read as one, from its entry: a local import joins the same circuits, a package's operation becomes a port bound to the provider the project names, with that provider's contract, effect and kernel, and what can't be read is listed at its line | The catalogue's `read-code-into-circuit` | Its request gains the files and the entry; from the Consumers view (decision 15) |
| `source-links` | Every form with its file, line and span, the rule that read it and the event it listens for; what a press drew credited to the one statement without which it isn't drawn | The catalogue's `read-code-into-circuit` | Its answer; the press traced is in the request (decision 15) |
| `reachable-properties` | A property held over every call any event or view can start, each break with its step, line and the fixtures that went there | The catalogue's `read-code-into-circuit` | Its answer holds each break, from the project's `intent.properties`; the page adds the fixtures whose runs reach it (decision 15) |
| `fallback-finding` | Where a value was put in place of a member the answer didn't hold | The catalogue's `read-code-into-circuit`, and `node-page`'s run | The answer marks each fallback form; the run records each one that fired: the member, the step and the value (decision 15) |
| `page-expectation` | A fixture that presses the UI and says what the page should say | The catalogue's fixture contract | `do` and `expect.shows` (decision 15) |
| `project-revisions` | A draft read as it's written, and the revisions that ran | sfx-platform | The `edit` and `revision` lines (decision 15) |
| `preview-frame` | The running UI in a frame of its own, every provider answered by the fixture | sfx-platform (`kernel/preview.html`) | Decision 15 |
| `run-admission` | A live run admitted for one revision, by digest, binding and grant, and its receipt | sfx-platform, through `POST /runs` as runs are admitted today | The `receipt` line (decision 15) |
| `pinned-finding` | The agent's finding with the board, the circuit, the properties and the fixture runs it looked at, each by digest, all of one revision | sfx-platform | The `finding` line (decision 15) |
| `saved-writing` | The saved writing of a file, read by reference with its full digest and its trace | sfx-platform | The document's writing and trace by digest (decision 16) |
| `trace-ranges` | Every step credited to the exact range it was read from: its node, its arguments, the receiver a destructured read reads | The estate's `node-syntax-mappings` and `read-code-into-circuit`, kept in the saved trace | Each trace entry's `span`, `node`, `args` and `recv` (decision 16) |
| `source-reading` | The pinned original read so a click selects: its tokens, its constructs with their kind, parent and owner, its branch arms, exits and function heads | The catalogue's `read-code-into-circuit` | Its answer gains the reading the design's `readingOf` returns (decision 16) |
| `step-relations` | Every tie from code to step, with its role, field and readers | sfx-platform | `relationsOf` and `readersOf` over the trace (decision 16) |
| `visit-identity` | Each call of a function a visit with its own identity | sfx-platform | Each comparison's visits keep their call and order (decision 17) |
| `typed-comparison` | Both sides compared on one input, typed and ordered, `NaN`, `null`, missing and zero told apart | sfx-platform | The comparison record (decision 17) |
| `adapter-events` | The kernel records when its adapter changes a value's type | The kernels | Each run's events (decision 17) |
| `review-link` | A review kept as a link, by reference only | sfx-platform | The address (decision 17) |
| `infer-meaning` | Converted steps explained by their use, bound to the writing | sfx-platform, through the coding agent's model loop | The interpretation document (*Reading a conversion in code review*) |
| `runs-when` | A scenario run under a condition | sfx-platform's `.sej.schema.json` and `sej/js/sej.js` | Decision 19 |
| `source-index` | The file's index, counted from the original, the writing and behavior | sfx-platform | Decision 17 |
| `follow-helper` | Imported files pinned with the pair, each visit's call kept apart | sfx-platform | Decision 17 |
| `pair-history` | Revision pairs with their comparison's state | sfx-platform | Decision 17 |
| `review-store` | A reviewed name kept with the writing it was reviewed on | sfx-platform | Decision 17 |
| `search-steps` | A step or circuit found by its name or ID | sfx-platform | Decision 17 |
| `compare-on-demand` | An input no retained case holds, compared as a deliberate action | sfx-platform, through `POST /runs` | Decision 17 |
| `scenario-boundaries` | Responsibilities and scenarios proposed by inference and kept by revision | sfx-platform, through the coding agent's model loop | Decision 18 |
| `use-case-visits` | Visits through a use case, each its own | sfx-platform | Decision 18 |
| `structure-decisions` | Merge and split decisions, kept by revision | sfx-platform | Decision 18 |
| `boundary-writing` | An accepted merge written at the module's next boundary revision: the code once as a circuit of its own, a call at each site under its guard, every other step keeping its name, refused unless the sites are the same code | The estate's `node-syntax-mappings` and the catalogue's `read-code-into-circuit` | The module's boundary as data with revisions beside the writing rules; the request names the boundary revision, and the answer gives the writing, its trace and the circuits it moved; from the Consumers view (decision 18) |
| `sej-file-spec` | Each converted source carries its canonical feature spec: its structure written by the writer, its sentences by the model | The catalogue's `read-code-into-circuit` | Its answer carries each source's `feature`, in step with its SEJ (decision 14) |
| `structure-measures` | Structure counted before and after, behavior compared on the same inputs | sfx-platform | Decision 18 |

**Where to check the reader.** In **API catalogue → Consumers → Frontend kernel**, open `read-by-rule`. <!--fact:inspect-scenes-cap-->Thirteen<!--/fact--> inspection scenes (`inspect-*`, decisions 16 to 20) open a converted file on what someone can do in it, drawn on the circuit, trace every line to its SEJ and back, compare the two sides on one input, keep reviews and decisions by revision, and do it all by keyboard. The [catalogue plan](api-catalogue-maintenance-integration.md#how-to-verify-the-reader) covers the inspection, parser binding, request and activation. Follow [the coding agent's decision 14](coding-agent-integration.md#14-the-needs-are-made-from-the-api-catalogues-consumers-view) for making a need. The consumer document `api-catalogue/data/consumers/frontend-kernel.json` follows the consumer contract and uses `data/needs.json`. Its two use cases are navigation and playback clock, and the nine needs of the IDE name the beats of `stock` and `click` that reach them.

The catalogue must supply the evidence the review needs. A missing read leaves the corresponding question unanswered. Confirm the selected library, program dependency, port, provider and binding. Check that the child command `parse-frontend-syntax` actually resolved the reviewed profile on Node before relying on the parent `read-code-into-circuit`. The frontend kernel runs the resulting SEJ in the page.

Compare all 25 input and answer pairs from decision 2 in one active generation. Only after that comparison can this view use the new reader to regenerate the pilots. In a live conversation, show the run for that file and the rules it used. The activation fixtures establish which reader passed the catalogue checks.

### 11. The scenes are replayed against the page

`agent/frontend/scenes.test.mjs` replays all <!--fact:scenes-->eighteen<!--/fact--> scenes, every beat:

- the person's acts go through the page's own `step` and the dock's;
- the agent's acts (`by: "agent"`) go through the same, with the agent's cursor drawn;
- each beat's SEJ edits land as the design computed them from the writer (the beat's `write` picks and `mend`, carried as its `sej`), and the writing they land is the kept writing at the scene's revision;
- `read-code-into-circuit` is answered from the kept reading and writing, the authority's rules from the kept `mechanics`, and each model round from the module's `model`, so no model is called and nothing is admitted;
- in `stock` and `click`, each beat's code edits (`edits`) land as `edit` lines, by the person or the agent as the beat says, with the fixtures it adds (`fixtures`) and its words (`note`), as the design's `ideBegin` lands them. A line typed (`type: "at:<file>:<line>"`) goes into the editor a letter at a time, and the board keeps the last reading until the line is whole. Each draft's reading, each press traced and the live receipt are answered from the kept evidence. These beats carry code edits, not SEJ edits: the SEJ each one changes is the reading's, shown under Change;
- in the <!--fact:inspect-scenes-->thirteen<!--/fact--> `inspect-*` scenes, each key (`key` on `on`) makes the press the inspection's `keys.map` gives (decision 19); comparisons, pairs, reviews, decisions and the decomposition are answered from the kept evidence; **Write it** opens the pair the kept writing gives at the module's boundary revision; and a scene that names a design case opens it as the design does;
- use the recorded browser results in `kernel/parity/<module>.json`. Run fixtures that include their inputs through `node-page`. Show the proof for a fixture that only identifies an input by digest.

#### How to verify a source on its circuit

Open the source and choose a fixture above its circuit. As the kernel reaches each step, watch the two parts involved in each comparison light up. The same number appears at both ends. Point to the number to highlight both parts. Select it to keep the expected and observed values above their respective parts, with the result between them. Keep the circuit, fixture, both values and result visible together without scrolling. A person or an agent must be able to read the values and identify the run they came from.

Use the shared SEJ drawing and evaluator. The design's `data/ties.json` and `contracts/ties.draft.schema.json` describe the comparisons. Each tie reads two SEJ expressions from the selected run and its records. Only show checks the source has evidence for. Recompute them on each run. A check waiting for a host call or outcome stays pending until the run reaches it. Changing fixtures clears the previous run's highlights and values.

| Select | What to compare | What the result means |
| --- | --- | --- |
| Source, boundary, original or approval | Each recorded digest or approval against the document and retired file loaded now | The proof belongs to this version. A schema check also shows the schema and any findings. |
| A browser example | The writing tested against the one open now, then the file and kernel results at each step | A stale comparison needs a new run. A mismatch identifies the first behavior to investigate. |
| A host call | The actual request and answer against the contracts, and the resolved kernel against the profile | The selected fixture exercised this call with the declared host response. |
| An outcome | What the fixture expected against what the run returned | A match covers this case. Review every source's outcomes before retirement. |

**What an agent saw in the design.** On December 13, 2026, a coding agent inspected a 1600 × 1000 light-theme screenshot from the design's `look.mjs` walk at `0f4837cc`. In `navigation`, beat 16, the page showed **4 of 7 ties hold** for `navigation-render-detail`. The writing and three browser examples matched. The two checks for embody and the outcome were still waiting. The narration said every tie held. The screen only supported the narrower conclusion that browser parity matched. Use the next beat's fixture to check those remaining results.

This observation covers the saved scene. The scene simulates the conversation using saved readings and model replies. The browser comparisons came from an earlier Chrome run. Record any new fixture execution or live console walk separately.

### 12. No frozen panels, and every circuit stands its kernels

**Panels.** The view declares ten panels in `agent/frontend/data/look.json`, five on a file's page and five in the IDE: the design's `data/look.json` without its `player` block or its `dock`, `agent` and `player` panels (the design's own docks; here the dock is the shell's), held to the design's `look` contract, each panel under `sej/contracts/panels.schema.json`:

| Panel | Edge | Variable | Range | First |
|---|---|---|---|---|
| `circuit` | bottom | `--fk-circuit` | 200 to 1200 px | 440 |
| `reveal` | left | `--fk-reveal` | 280 to 900 px | 420 |
| `panes` | bottom | `--fk-panes` | 220 to 1400 px | 560 |
| `code` | right | `--fk-code` | 240 to 1200 px | 520 |
| `parity` | bottom | `--fk-parity` | 160 to 1600 px | 680 |
| `source` (the IDE's files and source) | right | `--fk-idleft` | 260 to 1000 px | 400 |
| `tree` (the IDE's files) | bottom | `--fk-idtree` | 60 to 500 px | 132 |
| `under` (the preview and the pane under the board) | top | `--fk-idlow` | 120 to 900 px | 240 |
| `preview` | right | `--fk-idprev` | 200 to 900 px | 300 |
| `beside` (the pane beside the circuit given the whole screen) | left | `--fk-idside` | 280 to 1000 px | 440 |

The dock is the shell's panel `agent`. Each panel is drawn with its handle by the one splitter, resized, hidden and kept as the shared plan says.

**Kernels.** `sej/data/kernels.json` gains the kernel `node-page` (its word *Node · page*, its runtime, its art) and a profile for each of the thirteen hosts, as the design's `data/kernels.json` composes them: 5 kernels and 17 profiles. So `kernelOfProvider` stands `node-page` above every host provider in every circuit the view draws, wired to it once, and every fixture run's `resolution` names it ([the shared plan's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)).

**Proved** by the coverage map: every capture records each provider drawn and the kernel it stands under, and the verifier holds each to the rule.

**Reason:** “the UI should never have frozen panels or frozen sidebars that the user can't resize.” “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.”

### 13. The other 179 files are converted in use-case order, without waiting

`kernel/data/uses.json` places every file in exactly one use case, in this order:

| # | Use case | Files | Hosts |
|---|---|---|---|
| 1 | A view becomes SEJ (this plan) | 1 | embody |
| 2 | Time becomes SEJ (this plan) | 1 | clock, timer |
| 3 | The page starts | 17 | address, keep, embody |
| 4 | Reads through the Host API | 11 | exchange |
| 5 | Layout that measures | 12 | measure, embody |
| 6 | Pointers, drags and the camera | 5 | timer, embody |
| 7 | Live runs as they stream | 14 | stream, clock, timer |
| 8 | Downloads, prints and files | 7 | download, print, clipboard, file |
| 9 | The engine runs on itself | 15 | embody |
| 10 | Every remaining file | 98 | data, styles and assets the sources read where they are kept |

**How to proceed.** Step 9 converts the remaining JavaScript files in use-case order. Use the same conversation, rules, browser comparisons, fixtures and retirement checks as for the pilots. Process each file as soon as its dependencies are ready. For each use case, follow these steps.

1. **Its hosts** are built in `hosts.js` to the contracts already in `kernel.json` (decision 8), before its first file.
2. **Each file is read and written by `read-code-into-circuit`** at the active revision.
3. **Its examples are recorded from the console's own use.** `tools/frontend-kernel/record.mjs` wraps each export of the file and walks both apps as `tools/live-circuit/parity-record.mjs` does, keeping every call that reaches the file: a view's call and every press in its region, a machine's construction and each method call with the times and timer ids it saw, a function's arguments. Those calls are the module's `examples`; its live controls are one for each port an example raises; its cases are one for each failure outcome no example reaches, written in the conversation from the failure's check.
4. **The model's share** is asked in rounds and held (decision 4): names, types, sentences, crash-only failures and hole readings.
5. **Parity and fixtures** run (decision 6); a file leaves by digest (decision 7) and its importers reach it through `standIn`.

**Approved by pattern.** The person approves a use case's replacements as one pattern (every file whose parity held at the active revision, with no hole and every outcome reached), and can put the pattern on autopilot, so each later use case lands without asking. Only exceptions come back to the conversation, each with its one route:

| Exception | Its route |
|---|---|
| A file the boundary rules take in no shape | A boundary revision of the authority, through `read-by-rule` (decision 2), with the file that needed it as its fixture |
| A hole | The model reads it (`holes`); when parity holds on the reading, it becomes a writing rule in the next revision |
| A parity difference | A revision of the writing rules; every converted file is written again and its parity run again |
| A host no use case has built yet | Built to its contract in `kernel.json` with the file that calls it (decision 8) |

**Modules of exported functions.** This was the first extension planned for use case 3. Give each exported function its own source and a port with the same name. Its arguments supply the port's inputs. The port returns the result on `<name>-value`. Collect the module's mutable top-level bindings in one state document. The stand-in exposes the same function name, calls the port and returns its result.

**Scenes** for use cases 3 to 10 are the design's to add, and this plan gains a revision for each when it does. The files don't wait for them.

**Reason:** the owner's question, “Is there something missing from the design scenes and integration plan?”, was asked on a report that 179 files were waiting on the owner's word. The first revision of this plan made them wait by applying the rule for a heavy visual that repeats, which is about pages drawn for the owner's eye, not about converting files. Converting a file holds to the model: it is deterministic, decided by parity and fixtures, and approved by pattern, with only exceptions coming back.

### 14. A converted file opens as an inspectable circuit

**Read against** sfx-platform at `b1d0d63`, where twenty-four files stand as `.sej.json` documents beside where the code stood, their originals in `retirement/`, each naming `.sej.schema.json` at the repository's root by its `$schema`. The scene `load` opens two of them: `workbench/js/graph-of.sej.json` (a library of two functions, writer revision 12) and `footer.sej.json` (a view whose second function draws through embody).

**Files.** A file that has a document is in the state *SEJ document* (`files.states.document`), and its name is the document's (`graph-of.sej.json`), a link to it (`/circuit/agent?frontend=doc&doc=<path without .sej.json>`). The listing's head adds how many documents there are (`files.documents`), with `{commit}` filled by the commit the app was built at.

**The document's screen**, in this order, every word from `sejFile` in `surface.json`:

1. **The head:** the document's path, its size, its seal, the file it replaces, its kind and its revision (`sejFile.line`).
2. **Checked as it loads.** Use the same functions as `boot.js`. Move them from `verifiedSources` to one module shared by startup and the document view. Show each check and its evidence [on the source circuit](#how-to-verify-a-source-on-its-circuit).

   | Check | Holds when |
   |---|---|
   | `seal` | Compute SHA-256 over the document text with LF line endings. This identifies the bytes after normalization. By itself it gives no independent comparison. |
   | `boundary` | the manifest pins one entry per source of `written.sources`, each with `boundary` equal to `sha256(canonical(written))` |
   | `sources` | each source's id is its key, and `sha256(canonical(source))` equals its pin's `digest` |
   | `parity` | the parity revision with `written.revision`'s `n` and `digest` holds, and every pin's `parity` is that digest |
   | `original` | the retired copy's sha256 equals `parity.copy.digest`, and every pin's `original` is that digest |
   | `approved` | `boundary.approval` names that original, that writing and that boundary |
   | `contract` | the document's `$schema` resolves to `.sej.schema.json`, and the document holds it as `validate-sej.mjs` holds an installed module (the root, which selects `frontend` or `tool`); each finding is kept with its source (or the document's member), its place and what it says, and the tile shows the schema's digest |

   For a failed check, show the finding in amber, group findings by location and message and show the next action (`sejFile.load.route`). Selecting a check reveals the value computed on load and its independent reference where one exists.
3. **The module:** its kind as a tile (`sejFile.kinds`: library, view, machine, script), a button for each port that opens its source, a guide for each file that calls it with the names it imports, and the checks its boundary is proved by.
4. **The circuit:** the shared engine's drawing of the open source, `node-page` over every host provider. A part pressed opens the linked reveal: its SEJ, its spec where the source carries one (`sejFile.noSpec` where it doesn't), and *Who wrote it*: the forms `evidence.trace[source]` credits to that part, grouped by who wrote them (a rule with its mechanic, its revision and the lines it read; the plain read; the model). A part's forms are those whose `at` is: for `operation:X`, `X` and `X` without `-request`; for `provider:P`, every step that calls `P`; for `given` and `field:*`, `given`; for `variant:O`, `outcome:O`; for `then`, `answer`.
5. **The original and the SEJ**, side by side in the panel `panes` (`code` resizes them): the retired copy in colour, the lines the pressed part's forms were read from lit; and a tab for each source, in colour.
6. **Proven**, in the panel `parity`: the writer that wrote it (command, authority, revision), parity's examples with each step's match and both digests, and the fixtures. A fixture that carries its inputs runs here through `node-page` with `fixtureRunOf`, every host's answer mocked, and one opened is drawn whole. A fixture whose given names a `$retainedInput` is shown by reference: each retained input's file, keys and hash, and the proof's record that it held. The page never fetches or copies retained evidence. Then the checks the proof passed.

**The order for what loading found**, before the sweep converts another file (decision 13):

1. **One revision of the writing rules writes each source's spec** (`feature`, the place `.sej.schema.json` keeps for it in a source, held to `sej/contracts/feature-spec.schema.json`), its structure projected from the source and its sentences asked of the model in the rounds decision 4 holds. A source and its spec are kept in step: `featureFindingsOf` finds nothing on any source.
2. **Every converted file is written again** at that revision, its parity run again and its fixtures again, its pins renewed and its approval made again by pattern. Nothing is edited by hand.
3. **`boot.js` runs no document its schema refuses.** The `contract` check is a finding on the document's screen, and a document that fails it doesn't boot.

The writing rules keep writing what `.sej.schema.json` holds. The design's own writer writes an outcome taken whenever it's reached as `{"op": "literal", "value": true}` and step names in kebab case; the schema holds both forms and yours, so neither writer changes for it.

**The page scripts.** `website`, `explorer-shell`, `home`, `login`, `page` and `place` call embody with element actions (`read`, `set`, `attribute`, `toggle`, `focus`, `listen`, each on a target by `css`, `id` or the event's target). Your schema names the shape (`written.original.kind` `script`, proved by `boundary.checks` `["script"]`), and the document's screen draws it as a kind (`sejFile.kinds.script`). The design's embody contract still takes a region and a view tree only, so embody's element actions are the design's to add, as decision 13 routes every new shape, and this plan gains a revision when it does. Until then, keep the element actions exactly as your writer wrote them and as their parity held them. Don't widen `kernel.json`'s embody contract on your own.

**Proved by:** the scene `load` replayed against the page (decision 11), and Tests 1 and 4.

**Reason:** the owner, 2026-12-13: “We need to create design scene for loading these SEJ files into an inspectable circuit”. And, 2026-12-10: “whatever scenes have circuits needs to show how the user can click on a circuit component and reveal it's SEJ.” A loaded file's circuit is one of them.

### 15. A project is written in the IDE and runs only as a revision

A person and the agent write a project together, and its source, its circuits and its running UI stand side by side. Each view leads to the other two. The two scenes play it end to end. In `stock` a new project is asked for, written across two files, run on three fixtures, put right where a fallback hid an unavailable lookup, caught writing more than was asked, and run live as the exact revision inspected. In `click` the console's own declaration tree is pressed in the preview, the press is traced to the line that drew the rows, the draft changes while the preview stays on revision 12, and revision 13's press is traced to the line that's new.

**Where it opens.** Project, the first screen of Frontend kernel: `/circuit/agent?frontend=project&project=<id>`, where `<id>` is the coding agent project as the place already keeps it. Without a `project`, Project opens the coding agent's own list of projects, and choosing one opens it here. The shell's bar carries the IDE's own: the draft's state (*Draft*, *Revision n* with its digest, *Draft changed*, *Can't be read yet*), each declared property (red with what breaks it, while one does), Undo, **Run circuit** and **Run live** (`ideBar`).

**Drawn by one pure module,** `agent/js/ide.js`: the design's `js/ide.js`, taken whole (`ideInitial`, `ideApply`, `ideBegin`, `ideType`, `ideTargets`, `ideVia`, `ideSteps`, `ideBar`, `ideScreen`, `ideDock`, `here`, `boardOf`, `circuitFor`).

- **Words** are `agent/frontend/data/ide.json`, the design's `data/ide.json` held to its `ide` contract, the IDE's tie rules among them (outcome, shows, property, calls, kernel, circuit, binding, scope).
- **A project's data** (entry, operations, intent, examples, fixtures, live) is held to the `project` contract.
- **The board, its fixtures and its ties** are those `agent/js/board.js` and `agent/js/ties.js` already draw for a converted file.
- **The design's `js/project.js`** has three parts. `readProject` is the design's own reader and writer, so it isn't taken: the reading answers it (below). `runApp` becomes `node-page`. The rest (`provenOf`, `partsAt`, `hopsOf`, `uiOf`, `isOpen`, `formsOf`, `diffLines`, `admissionOf`, `operationOf`, `actOf`, `sourceRun`, `composed`, `says`) is pure over a reading and a run, and is taken as `agent/js/project.js`.

**The draft and its revisions** (`project-revisions`):

- A project's files start from the repository it holds: one the person attached, kept once by its digest with every file's text, as `read-repository-into-circuits` keeps it. A new project starts with none. The `click` project holds the console's own `circuit/navigation.js` and `circuit/dom.js`.
- Every change to the files, the person's or the agent's, is a line of kind `edit` in the project's conversation, sent with `send-agent-message`. It holds the file, and either the lines found and the lines put in their place, a new file's lines, or a file dropped, as the scenes' `edits` hold them, with any fixtures the turn adds. The draft is the holding with every edit line folded over it in order. So both clients and the agent read one draft, and Undo is an edit line that puts the last change back.
- **Run circuit** runs the draft on its fixtures. Where its circuits are new, it makes a revision: a line of kind `revision` with its number (the project's last plus one), its digest and the fixture run. The digest covers the circuits, their ports and each provider's contract and kernel (`admissionOf`). A draft whose circuits a revision already has (a comment, an edit undone) runs as that revision.
- The preview, the board and the trace stay on the revision last run until another is. The pin says which: *Running revision 12*, then *Draft changed · Preview running revision 12* once the draft reads as other circuits. The board offers *Draft* and *Revision 12* while they differ.
- `agent/contracts/conversation.schema.json` gains the kinds `edit`, `revision`, `finding` and `receipt`, as decision 4 adds `reading` and `forms`. A line holds what changed and digests, never a file it didn't change or a reading. The dock draws the agent's edits as the files its turn wrote (*stock.js · 3 added, 1 removed*), and the person's own edits not at all.

**Reading the draft** (`project-reading`, `source-links`, `reachable-properties`, `fallback-finding`):

- The draft is read through `read-code-into-circuit`, sent the files and the project's `entry`. A file the draft hasn't changed goes by its digest in the holding.
- The answer holds the circuits, with every form credited to its file, line, span and rule. A local import joins the same circuits. A package's operation is a port bound to the provider the project names for it (`operations`), with that provider's contract, effect and kernel. An import with no file, or a call no provider answers, is listed at its line, and the rest is still read.
- The answer also holds each declared property's breaks, over every call any event or view can start, each with its step and its line, whether a fixture goes there or not. It marks each form a fallback rule wrote.
- What only a run knows comes from `node-page` as it runs each fixture: the fixtures whose runs reach each break, and each fallback that fired (the member the answer didn't hold, the step, and what went in its place). The finding stands at the line of the fallback's form, with the fixtures it was seen on.
- A draft is read when an edit line lands and when a typed edit ends: the line is whole (Enter, or the caret leaves it), Ctrl S, or the editor loses focus. Never on each key, and never twice for the same draft. While a line is still being typed, the board keeps the last reading. A draft that can't be read says *Can't be read yet* on the bar and keeps the last reading on the board.

**The three views lead to one another** (`source-links`):

- A line, or a column of it, picks the parts it wrote: the board moves to the circuit that holds them and the SEJ pane shows the part (`partsAt`). An import's line picks everything that came from what it imports.
- A part pressed on the board opens its line, in whichever file (`openPart`): a provider at its package call, otherwise an element put on the page, otherwise the first line it was read from.
- The circuit tabs name each source by its port's words, or say that it draws. After an edit, the board moves to a circuit the edit changed. Steps that call a changed expression are ringed, and Change shows what the edit did to each source's SEJ, cut to the lines that differ.

**The preview runs the revision, never the code** (`preview-frame`):

- `node-page` runs the revision's sources in a frame of its own beside the board, `kernel/preview.html`: same origin, sandboxed, loading only the kernel's modules. Every provider is answered by the fixture shown, and the fixture's given is composed with the project's examples.
- `embody` draws the view tree into the frame as the design's `uiHtml` does. It draws no `script`, `style`, `link`, `iframe`, `object`, `embed`, `meta`, `base`, `form` or `template` element, and no `on…`, `style`, `id`, `src`, `srcdoc` or `action` attribute. A link goes nowhere. Every element that hears a press is named by its words (`uiOf`).
- A press is the browser's own. It is an event at the port the element names, and the browser's default (a disclosure toggling itself, a link followed) is prevented, so what changes is only what the run draws. The design walked this with a real mouse: without the prevention, a disclosure the run opened was shut again by the browser.
- Each press runs the circuit again through `node-page`, and the run comes back to the board as its acts: the event, what was kept, each call, what was drawn and what is shown now. The board plays the run, and the preview changes when the run reaches its end.

**A press is traced to its lines** (`source-links`). The Path pane shows the way the last press went, hop by hop, each with its icon, its `file:line` and its line of code in colour:

- *You pressed* and *Kept*: the line that listened for the press;
- *Asked*: the package call;
- *Drew* and *You see*: the one statement without which what was drawn isn't drawn. The reading finds it by reading the files again without each statement the press could have run, and running the same press (the design's `drewOf`).

The page asks the reading for that once for each revision, fixture and press, and keeps the answer by those digests. A press that drew nothing names no line. Pressing a hop opens its part on the board and its line in the editor.

**Fixtures on the board** (`page-expectation`). The project's fixtures stand above the board and run there through `node-page`. Each gives the given, every provider's answer, the presses it makes (`do`) and what it expects: the outcome, and the words the page must show (`expect.shows`). The `shows` tie stands on the outcome and on the element that draws those words. A fixture the agent adds comes with its edit line, so what a person saw once is checked from then on.

**Findings** (`pinned-finding`). A broken property, a fallback, an import with no file and a node no rule reads stand on the bar, ringed on the board, as notes at their lines in the editor, and in the dock (or under Checks while the dock is closed). Pressing one opens its part, its line and the property together. The agent's finding keeps what it looked at, all of one revision and each by digest: the board as drawn, the circuit, what was declared, and the fixtures' runs. It is a line of kind `finding`, and the dock shows it as *What it looked at*.

**A live run, admitted for one revision** (`run-admission`):

- **Run live** is offered only when the draft is the revision last run, reads whole, holds every property, and every fixture ends where it should. Otherwise it is drawn disabled, with the wait as its reason (`admitWaits`).
- It admits through `POST /runs`, as runs are admitted today. The run names the revision by digest, each provider by its contract and kernel, and what the person granted (`live.grant`).
- The receipt (a line of kind `receipt`, and the Receipt pane) keeps all three beside the outcome and the answer. Any later draft is held to it: it *covers* the draft, or the draft is a different circuit.
- The run is of the capability that runs a circuit revision on its kernels. Where the estate declares none yet, the API catalogue's authoring declares it and the estate stores it (decision 10's route), and until then Run live is drawn disabled with the need as its reason. The replay answers it from the kept receipt.

**The agent beside you.** The dock is the shell's `agent` panel, holding the coding agent's conversation about the project: the person's asks, each agent turn with the files it wrote, its findings with what it looked at, and the composer. The agent's edits are edit lines like the person's, so they land in the one draft.

**Any view can have the whole screen.** The source, the circuit, the preview and the pane under the board each carry Expand at the right of their header (glyphs `expand` and `collapse`, words `wide`).

- Pressed, a view lies over the others to their edges, with the bar above it and the dock beside it. What it covers keeps its place and scroll, and can't be reached (`inert`) until the same control or Escape puts it back.
- The preview keeps running at full size, with its fixtures above it and the way its last press went below. A hop pressed there goes back to the three views, at its line.
- The circuit keeps the pane of checks beside it, in the panel `beside`.
- Pressing a hop or a finding puts the views back first, since it opens the code. A line pressed while the source has the screen keeps it. On a phone, the covered views are hidden instead.

**Reason:** the owner's brief: “I'd make the project the unit of authoring and the circuit revision the unit of execution.” “keep the running preview pinned to the revision the user chose.” “edit a Node interaction, inspect its circuit, run it with a fixture, click the resulting UI, and trace that exact click back to the source—all inside the same project.” And, 2026-12-13: “that preview better be expandable. It shouldn't be trapped between a bunch of panels.”

### 16. Every line of a converted file selects its SEJ

**Read against** the design's inspection of `run-analysis/js/app.js` (taken from sfx-platform at `dbe6c175`, <!--fact:app-digest-->`sha256:0fe0488665bb…`<!--/fact-->, <!--fact:app-lines-->645<!--/fact--> lines), and its helper `run-analysis/js/time.js` (taken at `b7d92dca`, <!--fact:time-digest-->`sha256:5dd1757b9941…`<!--/fact-->).

**The writing is the estate's, by rule, whole.** A module of functions is the boundary revision decision 13 lands with use case 3. Its rules are the design's `data/reader.json` (contract `reader`): each function a circuit named `<file>-<name>`, a function made inside another `<within>-<name>`, a callback `<within>-<use>` and a loop's body `<within>-each-<n>`; every step counted per circuit by its stem; a page action a call to the page's provider (`embody`), its answer at `<step>.value.item`; a local function a `runs` step, its answer at `<step>.value`; credits `controller-value`, `controller-test`, `controller-binding`, `controller-port` and `controller-loop` at revision <!--fact:reader-revision-->39<!--/fact-->. Make them the authority's forward revision from the Consumers view, as decision 2 makes every rule; nothing in sfx-platform runs the design's `js/controller.js` writer. For `app.js` the design's writing has <!--fact:app-circuits-->144<!--/fact--> circuits and <!--fact:app-steps-->3,823<!--/fact--> steps and no hole (pinned in the inspection's `written.measures` and held as the writing loads), and every circuit holds `.sej.schema.json` with the one extension of decision 19. Hold the authority's writing to the design's where the brief pins it (`inspection.written` in the design's inspection): the saved `global-25` is the step at `/sources/run-analysis-app-read/steps/24`, and each of the four reviewed ranges is one the writer credits to its step and field.

**The trace keeps the range** (`trace-ranges`). Every trace entry keeps `at`, `by`, `form`, `rule`, `n`, `line` and `span` (zero-based UTF-16 offsets, exclusive end, over the exact decoded text), the `node` type, `args` (each argument's range) and `recv` (the value a destructured read reads from). A loop's circuit spans its body only: what it iterates is evaluated, and credited, in the circuit around it.

**The page reads, and never parses.** It reads the saved writing and its trace by the document's digest (`saved-writing`), and the reading of the pinned original from `read-code-into-circuit`'s answer (`source-reading`): its tokens (each with acorn's label, `kw:<keyword>` for a keyword, `kw:let` and `kw:of` where those words are keywords, `comment` for a comment), its constructs (type, kind, the construct it is in, the one a click on it lifts to, its name), its branch arms, its exits and its function heads, exactly as the design's `readingOf` returns them. Take the design's `relationsOf` and `readersOf` (in `js/controller.js`) as `agent/js/relations.js`: the relations are worked out in the page from the trace, never shipped. Take nothing else of `js/controller.js`.

**How code is tied**, by the selection's tokens that run (those not in `constructs.inert` of `data/inspect.json`):

| The selection is | When |
|---|---|
| **Exact** | every such token is held by a relation inside the selection, of the circuit the token is written into, that is not its circuit's `answer` |
| **Part of a step** | some are held instead by the smallest relation of their own circuit that reaches beyond the selection (an operand, a field, a line of a larger expression), listed as destinations marked so |
| **Names only** | every such token is in an import, an export list (`export { … }`) or a function's head (its name, its parameters, the arrow); an import's destinations are the calls made through it |
| **Partly mapped**, **Unmapped** | some, or none, are held at all |
| **No executable behavior** | nothing runs there: white space, punctuation, a comment |

A token is held only by a step of its own circuit, so a branch nobody wrote stays untied even inside a function whose answer spans it. On the design's writing of `app.js`, every line and every executable token is tied, exactly, as part of a step or as names only; none is partly mapped or unmapped. In sfx-platform, any line or token that is, on a saved writing, is a finding on the document, never hidden.

**Proved by** Test 11, and the scenes `inspect-difference` and `inspect-operands`.

### 17. The inspection screen

A converted file's inspection opens from Files (`insp:<listing>`), on the file's overview (decision 18) or, from a link, on what the link names. The design's `js/inspect.js` is the screen, its words `data/inspect.json` (contract `inspect`). Take it as `agent/js/inspect.js`, reading as decision 16 says in place of writing: its `inspectionOf` reads the writing and the reading rather than making them.

**The four panes:** the original (every line selects; those near what is in view, `look.inspect.reach`, drawn token by token, a click on the rest read where the caret falls), the circuit (the shared engine's drawing of the circuit the open destination is in, purposes as bands on it, pressed in place), the selection (the three answers, the destinations in order, the open step's SEJ with its field marked, its rule and readers, its meaning and review) and the comparison (the cases, the visits, the observations typed, the first difference).

**The three answers** stand apart on every selection: *Saved conversion* (the writing's state), *Where it went* (decision 16, or *Line only* when positions are the saved trace's) and *Did it agree* (this case, this visit: matched, differs, skipped, unobserved, unavailable or stale). A name never moves a verdict.

**What the screen does**, each the design's, each its scene:

| What | How | Scene |
|---|---|---|
| Positions | *Proposed ranges* or *Saved trace*; a line-only selection lists every credited step by circuit and claims no part | `inspect-operands` |
| Destinations | Every relation inside the selection in evaluation order, then those it is part of; Previous and Next; each step's SEJ with the field marked and Why this step | `inspect-difference` |
| Meaning | A step's interpretation, *Purpose unknown* where none names it, *Needs review* where the writing changed; groups as purpose bands | `inspect-difference`, `inspect-export` |
| Review | Accept, Edit (name and explanation, shown before and after, *Unsaved* until saved), Reject; the history; *Why this name?* with the ranges, rule, fields and users; kept with the writing's digest (`review-store`) | `inspect-correct` |
| Search | By a circuit's or step's name or ID; a result opens the same selection a click on its code opens (`search-steps`) | `inspect-export` |
| Pairs | Each pair's comparison state (completed, interrupted, unavailable); the selection carried through the edits between them; an older pair's difference kept open, stale for a newer pair; a pair whose original wasn't retained shows that (`pair-history`) | `inspect-repair`, `inspect-correct` |
| Links | The file, pair, selection, step, circuit, case and visit by reference; a link to an earlier pair says a newer one exists (`review-link`) | `inspect-skipped`, `inspect-repair` |
| Following a call | From an import call into the file it names, pinned by digest; each visit's request and answer kept apart; Back to the call site restores selection, case and scroll (`follow-helper`) | `inspect-helper` |
| The index | Counted from the original (functions, branch arms, exits, comments), the writing (circuits, guards, bindings, calls, generated steps explained by rule, steps of unknown origin) and behavior (cases, differences, unvisited paths), each count a list, each item a selection (`source-index`) | `inspect-gap` |
| An input no case holds | *Not compared*, never a quiet clear; comparing it is a deliberate action (`compare-on-demand`) | `inspect-skipped` |
| Keys | `data/inspect.json` `keys.map`: arrows move the caret a token, Shift grows the selection, Enter selects, Alt+Up selects what it's in, `]` and `[` the next and previous difference or gap, Enter on a button presses it; every selection's status announced in words (`role="status"`) | `inspect-keyboard` |
| Narrow | Below 900 px wide, and as *Narrow* on any screen: the selection above, the code or the circuit under it by a switch | `inspect-keyboard` |

The design's design case (`variants`, a writing with a branch left out) and its comparison cases are design data: they are not shipped. A real omission in a saved writing shows the same way, from the index and the coverage rules.

**Proved by** Tests 4 and 11, and every `inspect-*` scene.

### 18. A file read by responsibility, drawn on the circuit

**The file becomes modules.** The inspection's four decomposition scenes are one transformation: the file as written opens as its modules (`inspect-overview`), one handler becomes its use case's scenarios (`inspect-export-flow`), a merge the evidence accepts is written by the writer and a split it rejects is declined (`inspect-proposals`), and the structure is proved better on the same inputs (`inspect-structure`). Build them as that one story.

**The circuit is the inspection surface.** Never draw a responsibility, use case, scenario, proposal or measure as a tile, list or table standing in for a circuit. The owner: “Our main inspection surface is the circuit. These design scenes look weak”.

**The decomposition is proposed by inference** (`scenario-boundaries`), as the design's `data/decompositions/run-analysis-app.json` holds it (contract `decomposition`): <!--fact:responsibilities-->five<!--/fact--> responsibilities, each with its scenarios, each scenario its `at` (a circuit, or a run of its steps), its input, event and outcomes, the state it reads and writes and its effects; the shared operations, the external dependencies and the logic no one owns; the export use case's flow (call, event, loop, exit, effect, each pinned to the step it leaves from). Every function of the file has exactly one disposition, and every name resolves in the writing, or the decomposition is refused, as the design's `scripts/decomposition.mjs` holds it. It names circuits and creates none, and no navigation, label or decision changes the writing.

**What is drawn**, by the design's `js/decompose.js` and `js/map.js` (take both, as `agent/js/decompose.js` and `agent/js/map.js`):

1. **The file**: a map of chips under the file's name, each drawn by the shared engine (`drawCircuit`, mini): each responsibility a chip holding the circuit it composes, the shared operations and unowned logic chips holding their own circuits, the external files as chips. Marks on a chip (*Proposed*, its scenarios, differences, untested outcomes) are guides with what they mean, and a difference mark opens the use case it affects. Sizes are `look.map`.
2. **A use case**: its composition, written by rule by `compositionOf` from the decomposition as SEJ and drawn by the shared engine. Each scenario a step that `runs` its own circuit, given what the step before it hands it; a step reached on an outcome guarded by that outcome (decision 19); the page's effect a call to the page's provider; the exits, the wait for the next page and the download its outcomes. Its visits stand above it as fixtures do (`use-case-visits`): a visit chosen selects the scenario it reached, lights the way there and calls out what it observed. Each proposal is a mark on the scenarios it would change.
3. **A scenario**: the code view with the scenario's circuit on the board. A scenario cut from part of a function is a circuit of its own (`cutOf`): its steps, and as its inputs what they read from before the cut, found from the steps' references. Its Input, Event and Outcomes stand in one line over it; each outcome opens the step it ends on.
4. **A proposal**, on one board (`stackHtml` in `js/map.js`): a merge's sites, or a split's current update above the scenarios it would make in the order they'd run, each drawn whole by the shared engine. Each field compared is a numbered tie between the parts it is built at, both ends numbered, and the tie pressed opens both values between its ends with whether they agree; a field one side lacks is a tie with one end. Above the board: the proposal, its proposed contract, the evidence's verdict, each site's code, and the reviewer's Accept or Decline, kept with the writing's digest (`structure-decisions`) and restored on reload. A decision alone changes no step.
   **An accepted merge is written** (`boundary-writing`). **Write it** asks the authority to write the same original again at the module's next boundary revision, as the design's pair `modules` holds it (its `boundary`, contract `inspection`; the design's `extractOf` in `js/controller.js` shows the rule, and nothing in sfx-platform runs it). The accepted code is written once as a circuit of its own, given what it reads from outside its run and answering what is read of it afterwards. At each site, one `runs` step, under the site's guard (decision 19), takes the run's place, named for the first step it replaces. Every other step keeps its name and the extracted ones keep theirs, so the SEJ before and after differs only where the boundary moved; sites whose runs aren't the same code (the same forms over the same values, a guard aside) are refused. The written board stands each site's call side by side above the circuit it runs, a numbered tie from each call to it, and *The SEJ, before and after* under the board, a press away, in the shared strip. The new writing is a pair beside the checked one, compared on the same cases. Not a line of code changes.
5. **The structure**, on one board: the use case *As written* (its purposes) above it *As modules* (its composition), and the time reader below them, each measure counted from the writing as a mark on the row it counts (largest scenario by operations and decisions, the places that build the request counted from each writing, so two as written and one once the accepted builder is written, state written by several scenarios, cycles, unresolved code, uncovered outcomes, data handed between scenarios). The behavior cases stand above the board as fixtures: a case pressed calls out, over the part it concerns, what the original, the current writing and the proposed composition did, and a child's case keeps its parent's difference called out beside it, an earlier difference marked as one (`structure-measures`).

**Proved by** Tests 4 and 12, and the scenes `inspect-overview`, `inspect-export-flow`, `inspect-proposals` and `inspect-structure`.

### 19. The shared engine gains three things

1. **An operation's name on two lines.** Where one line can't hold a name, the part draws it on two, broken between words, and the lines under it move down (`opLines` and `opFits` in circuit maintenance's `js/draw.js`). A name two lines can't hold is still cut; the meaning check refuses it. Names that fit one line draw exactly as before.
2. **A key a scene presses.** The scene contract's action gains `{ "key": "<key>", "on": "<target>" }`: the player moves to the target, focuses it, shows the key and does what that key does there (`keyOf`). `agent/frontend/scenes.test.mjs` replays a key through the inspection's `keys.map` and holds that the press it makes is drawn.
3. **A scenario run under a condition** (`runs-when`). `.sej.schema.json` lets a `runs` step carry `when`, and `sej.js` enters that scenario only when it holds, answering nothing otherwise, as a skipped call does. A local function called inside a branch is written this way.

**Proved by** Test 12, and the shared plan's replay of every circuit maintenance scene, unchanged.

### 20. Only a coherent circuit is ever drawn

**What sfx-platform showed.** On 2026-12-16 the inspection of `circuit/circuit-runtime.js` drew an empty board, titled with the port rule's sentence (*Run createCircuitRuntime on the page instance that owns this port.*) and marked *Purpose unknown*. The owner: “Make sure the design establishes coherent circuits as mandatory. We never want see this mess”.

**A circuit is coherent**, and only then drawn, by the design's `data/coherence.json` (contract `coherence`; take it as `agent/frontend/data/coherence.json`):

| It is | When |
|---|---|
| Named | Its title and purpose are its interpretation's, never a rule's sentence, an identifier or the unknown mark |
| Named step by step | Every step it draws has its interpretation's name |
| Readable whole | At most `operations` steps (<!--fact:coherence-operations-->40<!--/fact-->) and `decisions` tests (<!--fact:coherence-decisions-->8<!--/fact-->) |
| Drawn whole | Every name fits its part, on one line or two (decision 19) |
| Not empty | At least `steps` step (<!--fact:coherence-steps-->1<!--/fact-->) |

**Over the bounds, its purposes.** A circuit over the bounds is drawn as its composition of purposes, the interpretation's groups, written as SEJ: each purpose a step that `runs` its own circuit, named by its `short` name, its inputs what it reads from earlier purposes. With a step open (everything the selection went to in the circuit lying in one purpose), or a purpose pressed, that purpose is drawn, titled *{label}, a purpose of {title}*, with its siblings and *All purposes* in the board's head. An interpretation's groups cover every step of a circuit over the bounds, and none is over the bounds itself.

**An interpretation follows its code.** In another writing of the same code (a newer pair through its edits, a design case), a step takes the name of the step read from the same range by the same form. A step only that writing has takes that writing's own interpretation (the meaning contract's `pairs` and `variants`), proposed by inference on it.

**Nothing uninterpreted is drawn as a circuit.** Conversion interprets every circuit it writes, in the same conversation (`infer-meaning`), before the file's inspection opens. A function not yet interpreted appears only by name, marked *Interpretation pending*, and opens nothing until it is. The inspection never falls back to describing a circuit by what its steps do, and never draws a board for a circuit it can't draw coherently.

**Proved by** Test 13, and every `inspect-*` scene: the design's `scripts/check.mjs` holds every circuit every scene draws to these, at every beat.

## Step 1: the governing documents, in sfx-platform

In sfx-platform, only `docs/sla/` governs. Correct these first:

1. **`docs/sla/product-contract.md`:** after the row *Coding agent*, add this row, as written:

   ```
   | Frontend kernel | The console runs generated SEJ on node-page in the browser with thirteen host providers. The kernel resolves each provider by profile and checks its contracts. The estate's Node mapping authority identifies mechanics in the syntax tree and writes SEJ by revision. Credit each form to a rule, a plain read or the model. The model names outcomes, types inputs, supplies spec sentences, describes crash-only failures and answers questions about unresolved nodes. Correct differences in shared rules and regenerate. Never write SEJ by hand. A converted file is read as its modules, only coherent circuits are drawn, and an accepted merge is written by the authority at the module's next boundary revision, never by hand. Retire files in use-case order under an approved pattern after browser parity and complete fixture coverage through the kernel. Save the adjacent SEJ with its proof and pins, retain the original under retirement and use stand-ins for callers. A project is written in the IDE as a draft and runs only as a revision: its source, circuit and preview are linked, the preview is pinned to the revision run and runs no project code, a press is traced to the line that drew it, and a live run is admitted for one revision. | SFX platform build. The estate provides the reading (read-code-into-circuit, node-syntax-mappings). The kernel runs in the page. | Replay every scene of this plan (agent/frontend/scenes.test.mjs). Verify both pilots in the browser and through fixtures. Record the owner's live checks separately. |
   ```
2. **`AGENTS.md`:** after the Coding agent bullet, add:

   > The frontend kernel (`kernel/`) runs the console's converted files as SEJ: `node-page`, the Node kernel's law in the page over `sej/js/sej.js`, with host providers for what only a browser can do. A file's mechanics are detected and its SEJ is written by rule by the estate's reading (`read-code-into-circuit`, `node-syntax-mappings`); no SEJ is written by hand, no model writes a form a rule writes, and a parity difference is a revision of the rules. A file is removed only when parity holds and its fixtures reach every outcome; its importers use `standIn`, driven by its module data. Every file is converted in use-case order, approved by pattern, with only exceptions coming back. A project is written in the IDE (Frontend kernel › Project) as a draft of edit lines, and runs only as a revision by digest; its preview runs that revision's SEJ on `node-page` in a frame, never the project's code. Conversion transforms a file into well-designed circuits and modules: its inspection opens on what someone can do in it, drawn on the circuit; every line of it selects its SEJ; an accepted merge is written at the module's next boundary revision; and every review and decision is kept by revision.
3. **`docs/implementation-skills/frontend-kernel/README.md`:** write it as sfx-platform's own guide, naming no sfx-website path, with this plan's decisions, the files and the tests. Add its row to `docs/implementation-skills/README.md`.
4. **`docs/request-frontend-kernel-backends-2026-12-12.md`** records the original request in the format of `request-coding-agent-backends-2026-12-08.md`. Distinguish `read-by-rule`, provided through catalogue and estate declarations, from the page's `frontend-kernel`, `frontend-operators` and `sej-fraction` checks. Keep the vectors with the decisions they test.
5. **`docs/frontend-kernel/README.md`** records each rule revision and the example that exposed the difference (decision 6), each use case (decision 13) and the observations from [live verification](#live-verification).

## Files, in sfx-platform

```
live-circuit/circuit/
  kernel/
    js/kernel.js                   the loop over sej/js/sej.js, and fixtureRun (decision 1)
    js/hosts.js                    embody, clock and timer; the rest with their use cases (decision 8)
    js/operators.js                entries and json-text; the coding agent's declared operators by import (decision 9)
    js/boot.js                     the manifest read once; only matching digests run (decision 7); no document booted
                                   that .sej.schema.json refuses (decision 14)
    js/loads.js                    the checks a document loads by, taken out of boot.js, for the boot and the screen (decision 14)
    js/stand-in.js                 standIn(module, kernel), from the writer's original and ports (decision 6)
    contracts/                     the design's kernel, module, parity, fixtures, view, inventory and uses, .draft dropped
    data/kernel.json               the kernel, its loop, the hosts and their contracts, what code becomes, its operators
    data/inventory.json            the owner's listing, as the design keeps it
    data/uses.json                 the use cases, in order
    modules/<module>.json          the model's share, examples, live controls and cases (decisions 5 and 13)
    sources/<id>.json              initial pilot outputs for comparison (decision 5)
    manifest.json                  initial pilot pins. Installed files carry their own (decision 7)
    parity/<module>.json           saved browser comparisons for the pilots (decision 6)
    fixtures/<module>.json         pilot fixtures (decision 6)
    parity.html  js/parity.js      the bench page (decision 6)
    preview.html  js/preview.js    the IDE's preview frame: node-page on a revision, the fixture's answers (decision 15)
    kernel.test.mjs  parity.test.mjs  fixtures.test.mjs  stand-in.test.mjs  contracts.test.mjs  guard.test.mjs
  agent/
    js/frontend.js                 Files, a file, a converted file's document and Kernel (decisions 3 and 14)
    js/ide.js                      Project, the IDE: the design's js/ide.js taken whole (decision 15)
    js/project.js                  a reading and a run, read: the design's js/project.js without readProject (decision 15)
    js/inspect.js                  a converted file's inspection: the design's js/inspect.js, reading the writing and the reading in place
                                   of making them (decisions 16 and 17)
    js/relations.js                relationsOf and readersOf, taken from the design's js/controller.js (decision 16)
    frontend/data/coherence.json   what a drawn circuit holds (decision 20)
    js/decompose.js  js/map.js     a file read by responsibility, drawn on the circuit (decision 18)
    frontend/data/inspect.json     the inspection's words, constructs, keys, roles and marks (decision 17)
    frontend/contracts/            gains the design's inspect, inspection (with its boundary pairs), meaning, reader, decomposition and coherence, .draft dropped
    js/frontend-loop.js            the model's share, asked in rounds and held (decision 4)
    js/repairs.js                  the dock adapter draws the conversation's plan, forms and replacement (decision 4)
    frontend.css                   the design's styles/frontend.css, under .fk-app (decision 3)
    contracts/conversation.schema.json   gains the line kinds reading and forms (decision 4), and edit, revision, finding
                                   and receipt (decision 15)
    frontend/
      contracts/                   the design's surface, look, mechanics, scene, ties, ide and project, .draft dropped: surface keeps the sections
                                   taken; mechanics' parser.module is replaced by parser.authority, the mapping authority's
                                   id, revision and digest (decision 2); plus frontend-turn (decision 4)
      data/surface.json            the view's words (decision 3)
      data/look.json               the ten panels and the view's look (decision 12)
      data/ide.json                the IDE's words and tie rules (decision 15)
      scenes.test.mjs  reading.test.mjs  loop.test.mjs  preview.test.mjs
  sej/data/kernels.json            gains node-page and the thirteen host profiles (decision 12)
  circuit-runtime.js               imports standIn and the two modules' data in place of the two files (decision 6)
  navigation.sej.json  playback-clock.sej.json    installed with schema references and proof
  retirement/navigation.js  retirement/playback-clock.js    unchanged originals (decision 7)
  web-assets.mjs                   the modules and files above
tools/frontend-kernel/
  sources.mjs                      the sources from the kept writing, then from read-code-into-circuit (decision 5)
  record.mjs                       a module's examples, recorded from the console's own walks (decision 13)
  parity.mjs                       parity in headless Chrome (decision 6)
  fixtures.mjs                     the fixtures from parity's examples (decision 6)
api-catalogue/data/consumers/frontend-kernel.json   its need (decision 10)
docs/frontend-kernel/design/
  scenes.json.gz                   each scene's beats and their computed SEJ edits, the reading of the 20 files, the writing of
                                   the two files at each revision (written), the rules (mechanics), each edit's form credit;
                                   the IDE's two projects (files, operations, intent, examples, fixtures, live), the reading
                                   of every draft their scenes reach, each press traced and the live receipt; never served
docs/app-parity/observed/          both apps recorded again
```

The design's player, review page, bundle, `needs.json` (this plan's decision 10), its reader (`js/mechanics.js`), its writer (`js/writer.js`), its vendored parser and every script of its own but `parity.mjs` and `fixtures.mjs` (decision 6) are not taken.

## Everything the design draws

Build every item, in both apps and both themes. Each is in the design's data and its `js/view.js`.

**Files:**

- The listing's head: how many files and bytes, and how far the conversion is (files on SEJ, bytes replaced).
- A tile for each folder, with its files, bytes and how many are on SEJ.
- The folder open: each file's name (a link where it has a page), size, when listed, the mechanics and effects found by rule as icons, each with its count in its popup (or *Not read*), and its state with its glyph.
- The plan: the ten use cases as tiles, each with its files and hosts, the current one lit.

**A file:**

- The head: the file, its size, its digest and its state.
- *Mechanics, detected by rule:*
  - the parser's line (nodes; detections by rule, nodes read plainly, left to the model);
  - a tile for every mechanic, found or not, and each effect found, with its count and its rules found;
  - pressed, the rules as JSON in colour, each with how many it found, beside each place it was found (rule, line and column, the function it stands in, the code it matched in colour, the forms it writes, and the sources and steps it was written into);
  - the code's lines it was found on, lit.
- *The circuit:* the shared engine's drawing from the SEJ, `node-page` over every host provider; a part clicked opens its SEJ and its spec, linked, with a host's request and answer contracts and the kernel's profile.
- *The file:* each member as a chip with its lines and its mechanics and effects as icons; the code in colour.
- *Its SEJ:* a tab for each source, the strip of the last step's change with its example, the source in colour.
- *Ports:* each port with what it says, its source and what it commits, and *Run parity* when there is a revision to run.
- *Parity:* each example with its steps matched, the digests of both sides, *Show the difference* with the two sides drawn and the fault, then the fixtures (each with its outcome, through `node-page`; one open drawn whole) and the live panes (the file and the kernel side by side, with the module's controls).

**A converted file's document** (decision 14):

- The head: path, size, seal, the file it replaces, its kind and revision.
- *Checked as it loads* shows the seven checks, their sources and the values computed on load. Select a comparison on the circuit to see its evidence. Show findings with their count and next action.
- *The module:* its kind, a button for each port, a guide for each caller with what it imports, the checks it's proved by.
- *The circuit:* `node-page` over every host provider; a part pressed shows its SEJ, its spec (or that none is carried) and who wrote it.
- *The original* with the pressed part's lines lit, and *its SEJ* with a tab for each source.
- *Proven:* the writer, parity's examples, the fixtures (run here, or given by reference), the checks it passed.

**Kernel:** the loop as tiles; the <!--fact:hosts-->thirteen<!--/fact--> hosts with their contracts in popups; how mechanics are detected (the parser, each mechanic with what the code does, what it becomes and its rules; the kinds read plainly; what the model does); what code becomes; the operators with their needs; the manifest.

**The dock:** the ask, the plan's four steps with their counts, each turn with its edits grouped by the source they land in (*N edits by the writer*, the parts they land) and their marks (the rules that wrote its forms with their revision, the plain reads, the model's names), the needs as they are reached, the replacement with *Approve* and then *Replaced*.

**Project** (decision 15):

- **The bar:** the draft's state, each declared property with what it reaches, Undo, **Run circuit** (lit while the draft has moved on) and **Run live** (or why it waits).
- **Files:** the tree, with New file and its name, Drop, and each file's marks: changed, new, an import with no file, a package bound or not.
- **Source:** closable tabs, the editor in colour with line numbers, the line picked, the lines new since the last reading, notes at their lines (a property broken, a fallback, a node no rule reads, an import with no file), **Diff** against the revision last run (or as the project opened), and Expand.
- **Circuit:**
  - a tab for each source (its port's words, or that it draws);
  - *Draft* and *Revision n* while they differ;
  - Zoom out, Zoom in, Fit and Expand;
  - the fixtures above, each with its outcome and label, the one run lit;
  - the circuit, with each provider under its kernel and parts lit by the run;
  - steps an edit reached ringed blue, findings ringed in their tone;
  - the ties numbered on their two ends, the one pressed opened over them.
- **Preview:** its head (the fixture, or the live answer and its time), the pin, the running UI with what the last press drew lit, *Run the circuit, and its UI opens here* before a run, a run that stopped at a step, and Expand. At full size, its fixtures above and the way the last press went below.
- **Under the board,** with a close and Expand:
  - *Checks*: the findings, then the tie-out, every tie numbered with its expected and observed values;
  - *SEJ*: the part's SEJ, the line that wrote it and the rule that read it, its spec, and for a provider its contract, kernel and authority;
  - *Change*: what the last edit did to each source's SEJ, before and after, cut to what differs;
  - *Path*: each hop with its icon, `file:line` and line of code in colour;
  - *Receipt*: the revision, each binding with its kernel and contract, the grant, where it ended, the answer, the run and its time, and whether it covers the draft.
- **The dock:** the person's asks, the agent's turns with the files they wrote and the lines added and removed, the findings, *What it looked at* (the board, the circuit, what was declared and the fixtures' runs, each by digest, with the revision it is pinned to), and the composer.

**A converted file's inspection** (decisions 16 to 18):

- *The file:* a chip for each responsibility holding the circuit it composes, the shared operations, the unowned logic and the external files, each with its marks; a difference mark opening the use case it affects.
- *A use case:* its composition circuit, its visits above it, the visit chosen lit with what it observed, proposals marked on the scenarios they change.
- *The bar:* the file's three verdicts, the pair, the pairs a reviewer knows, the design case badge where one is open, Back and Forward, Copy link and what it opened, Positions, Desktop and Narrow, and the way back up (the file, the use case, the scenario).
- *The original:* every line selectable, the selection lit, the code a destination is tied to underlined with its numbers, the breadcrumb up to the file, Go to line and Return to selection, the keys' guide.
- *The circuit:* the circuit the open destination is in, named, purposes banded and pressed in place, the destinations numbered, observations lettered, the two sides of one opened over its step; a scenario's Input, Event and Outcomes over it; a shared operation's call sites over it.
- *The selection:* the three answers, the selected code, the destinations, the open step with its SEJ, field, rule, readers and visits, Follow into a file, the index, the search's results, a step of unknown origin.
- *Meaning:* the step's name and why, *Purpose unknown* or *Needs review*, its reads and users, the review with Accept, Edit, Reject, before and after, *Why this name?* and the history.
- *The comparison:* the cases, From and To, Apply, the visits, each observation typed on both sides, the first difference and what changed after it, *Not compared* for an input no case holds, a newer pair's state with the older difference kept beside it, a followed helper's calls.
- *A proposal:* its sites, each field compared, the verdict, Accept and Decline and the decision kept; once accepted, **Write it**, then the written board: *Written at boundary revision n*, each site's call side by side above the circuit it runs, a numbered tie from each call, the pair's comparison, and *The SEJ, before and after* a press away under the board.
- *The structure:* *As written* above *As modules*, each measure a mark on its row (the places that build the request counted from each writing), and the behavior on the same inputs.

## Coverage: every scene and screen, traced and proved

The owner, 2026-12-12: “There needs to be a clear mapping in the documentation that captures all design scenes and screens, and how they need to be integrated in sfx-platform with complete traceability and validation in a data-driven approach (JSON schema and contracts) so that when the sfx-platform agent is done with a specific integration plan, it can validate that all scenes and screens are covered (leveraging screenshots, logs, contracts, css, etc.).”

This plan's coverage map is generated from the design's data, so its counts are the design's. It names:

- the `navigation`, `playback-clock`, `load`, `stock` and `click` scenes with every chapter, beat, hook and resulting screen. The [catalogue map](api-catalogue-maintenance-integration.md#coverage-every-scene-and-screen-traced-and-proved) covers the four reader scenes,
- the Files screen for every folder, the Kernel screen, and each of the IDE's four views given the whole screen at the end of `stock` and of `click`;
- the captures each screen needs (both apps and both themes at 1600 × 1000, and each scene's last screen at a narrow width);
- the ten panels and the dock's;
- the contracts and stylesheet taken from the design, each by id and digest;
- the kernel every provider stands under.

sfx-website's [`docs/integration/`](integration/README.md) holds its contracts, the tool that makes it and the verifier. The folder, the contracts, the gate and the capture tool are the shared engine plan's (its coverage section).

1. **Adopt the map** with the design, as `docs/coverage/frontend-kernel.json`.
2. **Write the evidence as each step lands,** with `SFX_COVERAGE=frontend-kernel`:
   - `agent/frontend/scenes.test.mjs` (Tests 4) writes each beat: held, every hook found on the screen the state before it draws, the view data's digest;
   - `kernel/contracts.test.mjs` (Tests 1) writes each adopted contract held;
   - the capture tool shoots every capture, and each panel on the first capture that draws it;
   - the stylesheet check writes the design's `styles/frontend.css` carried in `frontend.css`, value for value.
3. **Run the gate** before you hand the plan back: `node tools/coverage/coverage.mjs frontend-kernel`. It exits 0 only when every item of the map is evidenced. Paste its last lines into `docs/frontend-kernel/README.md` (step 1).

<!-- coverage:begin: written by docs/integration/scripts/coverage.mjs from docs/integration/plans/frontend-kernel.json and the designs' data. Do not edit it by hand: run the tool. -->

**The map:** [`docs/integration/coverage/frontend-kernel.json`](integration/coverage/frontend-kernel.json), held to [its contract](integration/contracts/coverage.draft.schema.json). Map digest `sha256:b9ca94a65c876fee72af9aa61c4cb27cb63d6182d34ad0f5e4eb49ec0f31f83b`. Every count here is the map's, read from the designs' data; where other prose in this plan gives a different number, the map is right.

| Design | Plays on | Replayed by | Scenes | Screens | Beats | With SEJ edits | The agent's | Hooks |
|---|---|---|---|---|---|---|---|---|
| `frontend-kernel` | Frontend kernel, a view of the coding agent's place (`/circuit/agent?frontend=files`) | `live-circuit/circuit/agent/frontend/scenes.test.mjs` | 18 | 80 | 240 | 14 | 30 | 203 |
| **All** | | | 18 | 80 | 240 | 14 | 30 | 203 |

**Every scene, and the screens it ends its chapters on, in order.** A scene's screen is reached by replaying the scene through that chapter's last beat.

| Scene | Screens (chapters) | Beats | With SEJ edits | The agent's |
|---|---|---|---|---|
| `frontend-kernel/navigation`: A view becomes SEJ | `file` · `sej` · `parity` · `replace` | 21 | 8 | 13 |
| `frontend-kernel/playback-clock`: Time becomes SEJ | `file` · `sej` · `parity` · `replace` | 18 | 6 | 11 |
| `frontend-kernel/load`: A converted file opens as a circuit | `open` · `load` · `circuit` · `proof` · `view` | 15 | 0 | 0 |
| `frontend-kernel/stock`: Ask for it, see it run | `ask` · `links` · `fixtures` · `fix` · `wider` · `live` | 22 | 0 | 5 |
| `frontend-kernel/click`: Click it, trace the click | `press` · `empty` · `draft` · `again` | 14 | 0 | 1 |
| `frontend-kernel/inspect-difference`: Inspect a converted file with a difference | `where` · `agree` · `share` · `line` | 28 | 0 | 0 |
| `frontend-kernel/inspect-skipped`: A matching case and a skipped branch | `reopen` · `taken` · `visit` | 10 | 0 | 0 |
| `frontend-kernel/inspect-operands`: Several meanings on one line | `operands` · `zero` · `trace` | 14 | 0 | 0 |
| `frontend-kernel/inspect-gap`: A gap that counting SEJ would miss | `case` · `index` · `origin` | 10 | 0 | 0 |
| `frontend-kernel/inspect-helper`: Repeated work across files | `call` · `helper` · `back` | 10 | 0 | 0 |
| `frontend-kernel/inspect-repair`: Review after a repair | `old` · `newer` · `links` | 10 | 0 | 0 |
| `frontend-kernel/inspect-keyboard`: A complete keyboard review | `narrow` · `dock` · `desktop` | 12 | 0 | 0 |
| `frontend-kernel/inspect-export`: Understand two lists without reading code | `find` · `pages` · `lists` | 8 | 0 | 0 |
| `frontend-kernel/inspect-correct`: Correct a plausible but wrong explanation | `wrong` · `fix` · `revision` | 9 | 0 | 0 |
| `frontend-kernel/inspect-overview`: From a file to its modules | `glance` · `shared` · `difference` | 8 | 0 | 0 |
| `frontend-kernel/inspect-export-flow`: One handler becomes four scenarios | `usecase` · `pages` · `scenario` | 10 | 0 | 0 |
| `frontend-kernel/inspect-proposals`: Write a merge, decline a split | `merge` · `split` | 14 | 0 | 0 |
| `frontend-kernel/inspect-structure`: Prove the modules are better | `measures` · `behavior` | 7 | 0 | 0 |

**The experience contract, upstream of every beat** ([the rule](scenario-driven-architecture.md)). `frontend-kernel` holds no experience contract: 240 beats name no scenario, and the map counts it as owing one. A design that owes one is brought under the rule in the piece of work that next changes its scenes, and is never the pattern for a new one.

**Screens without a scene.** Each is reached at its address, then as it says.

| Screens | On | Address | Reached by | How many |
|---|---|---|---|---|
| `frontend-kernel/meaning`: Review a converted step by purpose and trace its use | Frontend kernel, a view of the coding agent's place | `/circuit/agent?file=run-analysis%2Fapp.js` | Open the converted controller and press Meaning. Follow the two reads of xs.length into the existence test and the last index. Switch the drawing to SEJ identifiers and back while the same source, step and comparison remain selected. | 1 |
| `frontend-kernel/files`: Files: the {folder.word} folder, each file's mechanics found by rule, its state and use case (folder: `circuit`, `agent`, `api-catalogue`, `assets`, `run-analysis`, `run-analysis-views`, `sej`, `sql`, `workbench`) | Frontend kernel, a view of the coding agent's place | `/circuit/agent?frontend=files&folder={folder.id}` | Frontend kernel opens on Files; the {folder.word} folder's tile is open, its files listed with the mechanics and effects the rules found in each, each file's state and the use case it moves in. | 9 |
| `frontend-kernel/kernel`: Kernel: its loop, its host providers and their contracts, how mechanics are detected, what code becomes, its operators and its manifest | Frontend kernel, a view of the coding agent's place | `/circuit/agent?frontend=kernel` | Frontend kernel, then Kernel: the loop, the thirteen host providers each with its request and answer, every mechanic with its rules and what it becomes, the kinds read plainly and what the model does, what each effect becomes, the two operators, and every source the manifest pins. | 1 |
| `frontend-kernel/wide`: The IDE at the end of {scene}, its {view} view given the whole screen (scene: `stock`, `click`; view: `src`, `board`, `prev`, `pane`) | Frontend kernel, a view of the coding agent's place | `/circuit/agent?frontend=project` | Replay {scene} through its last beat, then press Expand in the corner of the {view} view: it lies over the others, the bar above it and the dock beside it. Escape puts it back. | 8 |

**The surfaces, and the panels each declares.** Every panel is drawn with its handle and sized by its variable alone.

| Surface | Address | Drawn by | Look | Panels (variable) | Screens |
|---|---|---|---|---|---|
| Frontend kernel, a view of the coding agent's place | `/circuit/agent?frontend=files` | `live-circuit/circuit/agent/js/frontend.js` | `live-circuit/circuit/agent/frontend.css` | `circuit` (`--fk-circuit`) · `reveal` (`--fk-reveal`) · `panes` (`--fk-panes`) · `code` (`--fk-code`) · `parity` (`--fk-parity`) · `source` (`--fk-idleft`) · `tree` (`--fk-idtree`) · `under` (`--fk-idlow`) · `preview` (`--fk-idprev`) · `beside` (`--fk-idside`) · `inselection` (`--fk-insel`) · `inunder` (`--fk-inlow`) · `insource` (`--fk-inleft`) · `agent` (`--dock-w`) | 80 |

**The captures.** every screen: the web app and the desktop app, Dark and Light, 1600 × 1000. each scene's last screen: the web app, Dark and Light, 390 × 844. 356 captures in all.

**The runtime kernels in every circuit** ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). On *Frontend kernel, a view of the coding agent's place*, every provider a circuit draws stands under the runtime kernel that runs it, wired to it once. The kernels are Node (Node 20.19.0), .NET (.NET 10.0.6), Java (Java 21.0.12), Python (Python 3.12.10), Node · page (Node kernel law, in the page), from `frontend-kernel/data/kernels.json` at `sha256:aeaa7c9a74de120d0d6910d1dca9fd3060517d014248105119016c0a32564520`. 17 providers have a profile that names their kernel (`triage-ticket` on Node, `invoice-late-fee` on .NET, `stock-reorder` on Java, `earnings-quality` on Python, `embody` on Node · page, `measure` on Node · page, `clock` on Node · page, `timer` on Node · page, `chance` on Node · page, `keep` on Node · page, `address` on Node · page, `exchange` on Node · page, `stream` on Node · page, `clipboard` on Node · page, `download` on Node · page, `print` on Node · page, `file` on Node · page), and a provider whose port declares its entries' language is profiled by it. Every other provider stands under the run's own kernel through the generic capability invocation: Node when the run names none. Every capture of a screen on these surfaces (356 of them) records each provider it draws, the kernel it stands under, how, and its wires to a kernel. The verifier holds each provider to this rule, and each surface to at least one capture that draws one.

**Taken from the designs.** Contracts: `frontend-kernel`: `kernel`, `mechanics`, `module`, `parity`, `fixtures`, `view`, `inventory`, `uses`, `surface`, `look`, `scene`, `ties`, `ide`, `project`, `inspect`, `inspection`, `meaning`, `reader`, `decomposition`, `coherence`. Stylesheets: `frontend-kernel`: `styles/frontend.css`. Each is in the map with the digest it was taken at.

<!-- coverage:end -->

## Tests

All of these are driven by the contracts, the data and the kept evidence. None types an expected word, value, selector or count.

1. **`kernel/contracts.test.mjs`:** every file is registered once; every served file is in `web-assets.mjs`, and no kept evidence is; every document holds its contract, the manifest's digests included. Every `.sej.json` document loads with all seven of decision 14's checks holding, through `js/loads.js`, the contract check holding `.sej.schema.json` as `validate-sej.mjs` does.
2. **`kernel/kernel.test.mjs`:** the loop as decision 1 says it, over the kept examples: one event at a time, a failure commits nothing, raised ports run before waiting events, every host call resolved by its profile with its request and answer held. `sej.js` answers every kernel vector with the two operators registered.
3. **`agent/frontend/reading.test.mjs`,** over the kept reading and the kept rules:
   - every rule's forms and every plain kind's operators are operators `sej.js` evaluates;
   - in each converted file, every mechanic found is written into its SEJ;
   - every form of every edit is credited to its rule (with its revision and line), a plain kind, or the model, as the kept writing credits it, and the model's forms are only those decision 2 lists;
   - each scene's final sources equal the kept writing at the scene's revision, and neither file has a hole;
   - `read-code-into-circuit`'s answer for each of the 20 files equals the kept reading, and for each converted file the kept writing at every kept revision, once the revision is active.
4. **`agent/frontend/scenes.test.mjs`** replays all <!--fact:scenes-->eighteen<!--/fact--> scenes, every beat (decision 11; the coverage map's count):
   - each act held to the screen the state before it draws: every target it presses is drawn;
   - after each beat, the page draws exactly the targets the design's `targets()` gives;
   - every word the view draws is in `agent/frontend/data/surface.json`;
   - compare the selected source's spec with its SEJ. Show `sejFile.noSpec` for a saved document that lacks a spec and require each newly generated source to carry one. Check that `node-page` appears above every host provider.
   - at each verification beat, check that both numbered ends refer to the parts drawn. Compare the displayed values with the selected run. Check that the board fits and that pending checks cannot inherit a previous result.
   - after a rule change, the old parity result must show that it refers to an earlier writing. The conversion scenes end with fresh matching results and simulated approval. In `load`, verify that both documents opened, the footer fixtures ran through `node-page` and the graph reader's retained inputs were shown by reference.
   - `stock` and `click` each end on a draft that reads whole and is the revision last run, with nothing found, every fixture the project declares added and ending where it says, every property holding, no tie left open, and in `stock` a receipt that covers the draft. Every provider of every circuit stands under its kernel, the project's own operations included.
   - each IDE fixture also runs through `kernel/js/kernel.js` directly: the fixture's answers as its hosts, its presses raised at their ports. It must end on the same state and draw the same page as the IDE's run.
   - a press traced to what it drew opens at one line.
   - each of the four views given the whole screen leaves every other view out of reach (the pane beside the circuit excepted), offers only what it draws, and when put back leaves the screen as it was.
5. **`kernel/parity.test.mjs` and `kernel/fixtures.test.mjs`:** parity fresh by both digests, its last revision holding on every example at every step; every fixture holding through `fixtureRun` and `fixtureRunOf` alike, every outcome of every source reached, every call resolved by `node-page`.
6. **`kernel/stand-in.test.mjs`:** both parity examples run through `standIn` as `circuit-runtime.js` calls it, matching the kept parity; a machine's failure throws its `throws` message.
7. **`agent/frontend/loop.test.mjs`** runs the harness on the kept rounds (each module's `model`), and on cases derived from them that each break one check (a reply that writes an operator, a name for an outcome the writer didn't write, a hole reading for a node that isn't a hole, a spec that disagrees with its SEJ, a classified value unredacted). Each kept round holds every check, and each derived case fails exactly the check it breaks.
8. **`kernel/guard.test.mjs`** fails when a module holds as a string literal a word of two or more words from the data, a file path, a source id or a capability id, or when a glyph the data names is not in the console's sprite.
9. **Console and coding agent.** Run the original tests unchanged after retiring both pilots. Record both clients again with `tools/live-circuit/parity-record.mjs`.
10. **`agent/frontend/preview.test.mjs`:** across every view tree the kept runs draw, the frame draws no element and no attribute decision 15 excludes. A press's browser default is prevented. The frame's only scripts are the kernel's: no text of a project file reaches it except as values in the view tree.
11. **`agent/frontend/inspection.test.mjs`,** over the kept writing and reading of `run-analysis/js/app.js`: the relations `relations.js` works out from the trace give every executable line and token one of decision 16's ties, none partly mapped or unmapped; the saved `global-25` is the step at its pointer; each reviewed range is credited to its step and field; a selection carried between pairs through their edits lands on the same code, or on what an edit put in its place; every key of `keys.map` makes a press the screen draws.
12. **`agent/frontend/decomposition.test.mjs`:** every boundary pair names an accepted merge and only its sites, and its kept writing holds: each extracted run the same code at every site, every circuit `.sej.schema.json` with decision 19, every step outside the runs keeping its name, and the request builders counted from both writings (two, then one). The kept decomposition holds its contract, every function of the file has one disposition, every name resolves in the writing, every use case's flow joins its scenarios, and every visit reaches an outcome of its scenario; each composition `compositionOf` writes holds `.sej.schema.json` with decision 19; each scenario `cutOf` cuts takes as inputs exactly the steps and givens it reads from before the cut; every name a part draws is drawn whole (`opFits`).
13. **`agent/frontend/coherence.test.mjs`:** replaying every scene, the circuit the board draws at every beat holds decision 20: named by its interpretation, every step named, within the bounds or drawn as its purposes (which cover its steps), every name drawn whole, never empty, its title never a rule's sentence, an identifier or the unknown mark; and over every converted file, every circuit has a current interpretation before its inspection opens.

## Order of work

0. **The two plans first,** each by its own plan.
1. **The governing documents** (step 1).
2. **The kernel and the two files' sources.** `kernel.js`, the three hosts, the operators, `kernels.json`'s `node-page`, the fourteen sources from the kept writing (decision 5), parity and fixtures on sfx-platform's own files. Tests 1, 2 and 5 pass.

   **This is the first thing the owner sees.** Open `kernel/parity.html` for each module in an inspection browser, as sfx-platform's live-app inspection skill describes. The file and its SEJ run side by side: navigation's detail drawn by `node-page` beside the original's, and the clock's frames and timers matched. Tell the owner as soon as it can be seen, with the address, and carry on.
3. **Frontend kernel, the view, from the kept evidence.** `frontend.js`, its words and look, the five panels, the dock's conversation lines, and the replay of both scenes. Tests 3 (on the kept reading), 4 and 8 pass. Tell the owner the address in both apps. Your walk: both themes, 1600 × 1000 and a narrow width, both scenes to the end, a mechanic pressed and its lines lit, a panel resized and its size kept after a reload.
4. **Verify the reader through Consumers.** Follow the [catalogue review](api-catalogue-maintenance-integration.md#how-to-verify-the-reader) for `read-by-rule`. Check the authority's detection, plain, writing and boundary rules and the three writing revisions. Run the fixtures on every required kernel before activation. Confirm the selected generation and all 25 pairs before `sources.mjs` uses the live answers to regenerate the fourteen sources (decision 5). Repeat navigation's browser comparison at revision 3. Then perform live check 1.
5. **The loop, live,** with `ask-model` rounds held to `frontend-turn`. Then the live verification of the conversion (Live verification, 2), on `playback-clock.js` while it is still kept.
6. **Retire the two pilots.** Check `standIn`, the manifest, `boot.js` and the existing callers in `circuit-runtime.js`. Apply decision 7 to each file. Run tests 6 and 9 and perform live check 3.
7. **The owner's local proof,** then one push, on the owner's word.
8. **The documents open, and what loading found is corrected** (decision 14): the document's screen and `js/loads.js`; then the revision of the writing rules, every file written again, and the boot's contract hold. Test 4 replays `load`. Tell the owner the address of `workbench/js/graph-of`'s document as soon as it opens.
9. **The sweep,** use case by use case from 3 to 10 (decision 13), starting at once after step 8. For each: its hosts, its files read and written, its examples recorded, the model's share held, parity and fixtures, the files replaced. Tests 5, 6 and 9 pass for it, Live verification 4 runs on it, and the owner's local proof and one push follow on the owner's word. The first boundary revision (a module of functions) lands with use case 3. Tell the owner as each use case lands, with what moved: files on SEJ, bytes replaced, revisions made and exceptions met.
10. **The project IDE, from the kept evidence,** as soon as step 3 lands, beside the rest. Build `ide.js`, `project.js`, the preview frame, `ide.json`, the four line kinds and the five panels, and replay `stock` and `click`. Tests 4 (both scenes) and 10 pass.

    **Tell the owner the address in both apps as soon as Project opens.** Your walk: both scenes to the end, in both themes, at 1600 × 1000 and a phone's width. Expand each view and put it back, once with the control and once with Escape, with the browser's own mouse. In the full-size preview, open a disclosure and close it.

    Then make the five catalogue needs from the Consumers view (decision 10), and draw what they answer as each is served. Then live checks 6 and 7, and the owner's local proof and one push, on the owner's word.

11. **Inspecting a conversion, from the kept evidence,** as soon as step 8 lands, beside the rest: `inspect.js`, `relations.js`, `decompose.js`, `map.js`, `inspect.json`, `coherence.json`, decision 19 in the shared engine, and the replay of the <!--fact:inspect-scenes-->thirteen<!--/fact--> `inspect-*` scenes. Tests 4, 11, 12 and 13 pass.

    **Tell the owner the address in both apps as soon as the run analysis controller opens on its overview.** Your walk: the file's map as its modules, Export results and a visit, a merge accepted and written with its SEJ before and after, the structure as written and as modules, a scenario opened and its code lit, NaN on line 605 with its three answers, a step's name edited and reloaded, the whole review by keyboard, and the narrow layout, in both themes.

    Then build the inspection's needs as decision 10 routes them, and draw each as it is served.

## Live verification

### What the agent checks and what the owner approves

The coding agent walks the changed view as soon as it is available. Use saved scenes, published reads and local fixtures. Only the reading and model rounds named in the work have separate authority to run. The owner exercises the five checks below in the web and desktop clients against staging, then uses the local proof. The owner decides whether to approve replacement and when to push.

For each check, record the date, client, build, theme, file, revision and evidence source. Say who used the controls and who inspected the rendered result. Both people and agents verify visually. A reviewer who examined a screenshot can report what was visible at that moment. A claim about motion or a change between steps needs the corresponding sequence. Record automated comparisons separately.

Write down what the reviewer did, what appeared, what they compared it with and what they could not check. Link the relevant capture, example or run. A successful test cannot tell you whether the person could read both ends of a comparison.

### Eight checks in the clients

1. **Did the reader use the right file?** After step 4, open `navigation.js` and `playback-clock.js` in **Frontend kernel**. Match each live run's file digest and mapping to the selected revisions. Select a mechanic. Compare the highlighted lines and rule with the authority read by digest. Files must distinguish a file that has never been read from one with zero detections.

   For the pilot inputs, expect 102 and 82 detections respectively and no unresolved nodes. Check the credits for the edits against decision 2. Navigation has 110 rule credits, 33 plain reads and 14 model credits. The clock has 215, 283 and 15. If the file changed, identify that difference before comparing totals.

2. **What did the model contribute?** After step 5, ask the agent to convert the clock. Inspect the edits and the sources beside their pins. The executable forms must match. Only the spec sentences may differ. Open each `ask-model` round in Run Analysis. For a rejected reply, identify the form the model tried to write, the check that rejected it and what the agent sent next. If that occurred only in a saved test, leave the live correction unverified. Compare every browser example and fixture outcome before the owner decides on the proposal.

3. **Can someone still navigate and replay?** After step 6, open a declaration, expand the tree, show more members and follow a related link. Compare the order and destination with the original. Play a replay, change speed, step one frame, seek back and pause. Compare the frame, position and rate at each action. Open **Kernel** and check the fourteen pilot sources by digest.

4. **What changed for this use case?** After each group in step 9, compare Files with the repository. Check the documents, retired originals, byte totals, examples and outcomes. Repeat the corresponding task, such as starting a page, reading data, changing the layout, dragging, watching a live run or downloading a file. Record the result, the approved pattern and any exception with its resolution.

5. **Can you trace a loaded document?** After step 8, open **Files → Maintenance workbench → `graph-of.sej.json`**. Inspect all seven load checks. Select the first step of `graph-of-reads` and compare its SEJ, spec and credits with the lines highlighted in the retired file. Open `scenarios-of` from its port. The saved graph inputs are references. Identify the proof that used them.

   Open **Files → The console → `footer.sej.json`**. Choose embody and check that `node-page` appears above it. Run both fixtures on the circuit and compare the expected and observed outcomes. For a saved document without a spec, record the missing spec. Repeat the check on the regenerated document before closing that finding.

6. **Ask for it, see it run.** After step 10, in a new project, ask the agent the brief's question: “Show me how many units of this part are available at the selected store.”
   - Pick the inventory call in the editor and check that the board lights its port, then press the port and check that you're back at the call, across the two files.
   - Run the three fixtures (twelve units, none, lookup unavailable) and find where *we couldn't find out* became *the store has none*. Put it right and watch the circuit change.
   - When the agent adds a reservation, check that **Only reads** breaks at its line, with no fixture going there. Take it out.
   - Run live, and compare the receipt's revision, bindings and grant with the board. Then make an edit that adds a call, and check that the receipt no longer covers the draft.
7. **Click it, trace the click.** After step 10, open a project holding the console's `circuit/navigation.js` and `circuit/dom.js`.
   - Run it with a declaration of three members, press its disclosure in the preview, and check the way the press went: the event, what was kept, the rows drawn, and each line it names.
   - Run a declaration with nothing inside, give the preview the whole screen and press it there. Ask the agent for an empty state, and change a line yourself in the same draft. Check that the pin says *Draft changed · Preview running revision 12* and that the preview hasn't moved.
   - Run revision 13, press the empty declaration again, and check that *You see* names the agent's new line.

   Record which edits the model made, and the runs behind them.

8. **Read a file by what it does.** After step 11, open `run-analysis/js/app.js` from Files.
   - On its map, find the responsibility that carries the time filter's difference, open it from its mark, and check that Resolve a typed time filter is its scenario.
   - Open Export results. Walk the two pages and the failed page, and check that each visit lights only its own way and says only what it observed. Open the download's handler in `page.js`.
   - Open Process an export page, and check that its circuit's inputs are what it reads from before the cut.
   - Select NaN on line 605 and read the three answers. Edit a step's name, reload the link, and check that the edit and its history came back and the verdict didn't move.
   - Do the first review again by keyboard alone, in the narrow layout, opening and closing the dock.

## Done

Every item below holds:

- Everything in [Everything the design draws](#everything-the-design-draws) is drawn, in both apps and both themes, from real reads.
- The coverage gate (`node tools/coverage/coverage.mjs frontend-kernel`) accounts for every scene, hook, capture, panels, contracts, styles and provider resolutions. The captures show no console errors or live admissions. The agent's visual record identifies the screens actually inspected and any discrepancies.
- The active `read-code-into-circuit` reproduces the 20 readings and all five explicit writings, including their credits. The catalogue evidence identifies one generation and all 25 matching pairs.
- The console uses the fourteen pinned pilot sources. Each installed SEJ document names its schema and carries the proof. Each original remains unchanged in `retirement/`. The original console tests pass.
- Project draws everything decision 15 names, in both apps and both themes: both IDE scenes replay, every view expands and comes back, and no project code runs anywhere.
- Every converted file's document opens as decision 14 draws it and loads with all seven checks holding, every document holding `.sej.schema.json` and every source carrying its spec.
- Every file of use cases 3 to 10 is on SEJ or is data the sources read where it is kept, each held by parity and fixtures, and `dom.js` has left with its last importer.
- Tests 1 to 13 pass.
- Decision 10 identifies the evidence for each need. Record what the clients verified locally, which declarations and observations establish live service and which checks are still pending.
- Every converted file's inspection opens as decisions 16 to 18 draw it, in both apps and both themes: every line and token of a saved writing tied by decision 16's rules, every responsibility, use case, scenario and proposal drawn on the circuit, every accepted merge written at the module's next boundary revision and proved on the same inputs, and every review, decision and link kept by revision.
- The owner has done the eight live verifications against staging.
- The governing documents say what this plan says.
- The owner has used it locally and given the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| A port | One scenario run in the page: no estate run, no read | The scenario's steps |
| A host call | One provider call in the page, two contract holds | Nothing |
| Drawing | Every view drawn once per port, patched in place | The views a page has |
| Boot | `manifest.json` read once, each source's digest checked | The sources pinned |
| Reading and writing a file | One `read-code-into-circuit` request. A verified frontend request calls `parse-frontend-syntax`. Reuse the answer while the file, mapping, parser and request remain identical. | File size and rules applied |
| A revision of the rules | Each converted file written again (one run each) and its parity run again | The files converted |
| Opening a document | Read the `.sej.json` and retired copy once, perform seven checks and check each source's contract. Run a fixture with its inputs when selected. A retained reference uses the saved proof. | Sources and selected fixtures |
| Recording a module's examples | One walk of both apps with the recorder, when the module has no examples or its file changes | The calls that reach the file |
| The authority's rules | Read once per page by `read-declaration`, by digest | The rules |
| A round of the model | One `ask-model` run; its given is the outcomes left unnamed, the inputs untyped, the holes, the spec's outline and the file's reading counts, never the file's whole text | The parts the writer left to the model |
| Parity | One headless browser, run when a file or its sources change; kept by both digests | The examples |
| Checking a fixture on the circuit | One local `node-page` execution with mocked host responses. Evaluate the comparisons from this run without an estate call. | Steps and comparisons reached |
| A panel resized | Nothing but the browser's own storage | Nothing |
| Reading a draft | One `read-code-into-circuit` request for each draft not read before: when an edit line lands or a typed edit ends, never on each key. A file the draft hasn't changed goes by its digest | The draft's files and the rules applied |
| Tracing a press | One reading request for each revision, fixture and press traced, kept by those digests | The statements the press could have run |
| A press in the preview | One local `node-page` run with the fixture's answers. No estate run | The circuit's steps |
| An edit | One conversation line holding only the lines changed | The lines changed |
| A revision | One line: its number, digest and fixture | Nothing |
| A view given the whole screen | Nothing but a class and `inert` | Nothing |
| The kept evidence | `scenes.json.gz`, measured when made and recorded in the skill | The design's scenes and the files read |
| Opening an inspection | The saved writing and its trace by digest, the original's reading once; the relations worked out in the page from the trace, never shipped. For `app.js` the design measured 0.1 s to write and read in the page and 54 to 130 ms a render | The file's size |
| A click in the original | Tokens drawn only near the view (`look.inspect.reach`), the rest read by the caret; nothing asked of the estate | Nothing |
| A newer pair | Its edits, applied to the original, and that text read again: never a second copy of the writing | The edits |
| A review, a decision, a link | One kept line each, by the writing's digest | Nothing |
| An accepted merge written | One `read-code-into-circuit` request at the boundary revision, kept by the original's and the boundary's digests; the expressions before and after worked out in the page from the two writings | The sites and the steps it moves |
| The file's map and a use case | Each circuit drawn once by the shared engine; a composition written by rule in the page | The responsibilities and scenarios |

Opening the view, pressing a mechanic, opening a part or a fixture, running the live panes, pressing the preview and expanding a view admit no run, start no reader job and poll nothing. In the IDE, only a draft's reading, a press traced and Run live ask the estate anything.
