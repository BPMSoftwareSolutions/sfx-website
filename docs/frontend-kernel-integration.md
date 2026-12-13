# The frontend kernel in sfx-platform: the integration plan

**As of:** 2026-12-12, revised the same day: the SEJ is written by rule; revised 2026-12-13: a converted file opens as an inspectable circuit, and what loading found is corrected; revised again the same day: every document is held to your own `.sej.schema.json` (see [What this revision changes](#what-this-revision-changes)). **For:** sfx-platform's coding agent.

**The design:** [`designs/frontend-kernel/`](../designs/frontend-kernel/README.md) in sfx-website, at the commit of 2026-12-12 that adds this plan (`git log -1 --format=%H -- docs/frontend-kernel-integration.md`). Its three scenes, *A view becomes SEJ* (`navigation`), *Time becomes SEJ* (`playback-clock`) and *A converted file opens as a circuit* (`load`), are this plan's acceptance. Its other eight use cases are in its `data/uses.json`, every one of the console's 181 files placed in exactly one. Their files are converted by the same writer, use case by use case, without waiting for more scenes (decision 13).

**Adopt these two plans first:** [the shared SEJ engine](sej-engine-integration.md) (the SEJ evaluator `sej/js/sej.js`, the kernels document, the fixture law, the strip, the spec, the dock as the shell's panel `agent`, the one splitter) and [the coding agent](coding-agent-integration.md) (the place, its conversation, its declared operators, and reading code through the estate's mapping authorities). This plan builds none of what they build. It adds a kernel that runs in the page, a view of the coding agent's place, a reading by rule that the estate answers, and the conversion of two of the console's files.

**Read against:** sfx-platform at `f310649` (2026-12-09), with a clean working tree and with those two plans landed on it. Above all:

- `live-circuit/circuit/`: the files the owner listed on 2026-12-12 (181 files, 3,539,233 bytes), above all `navigation.js`, `playback-clock.js`, `dom.js` and `circuit-runtime.js`, which imports the first two;
- `live-circuit/circuit/sej/js/sej.js`, `sej/js/kernels.js` and `sej/data/kernels.json`;
- the coding agent's `agent.html`, `agent/js/`, `agent/data/` and its conversation;
- `web-assets.mjs`.

The design read the two files from the coding agent design's copy of `live-circuit`, taken at `dca3fb7`: `navigation.js` at `sha256:a4906fcf06124cf93d609eb24b9192c682c46c8f15a83497b560e2436a877c2e` and `playback-clock.js` at `sha256:c3d0997c76ccd0cdd0e6f2a7965a7f53797e1f1f6dabb05c3cd3778b6f2a313b`. Where sfx-platform's own file differs from those digests, parity runs on sfx-platform's file and decides (decision 6).

Read this plan whole before you change anything. It makes every choice the work needs and gives each its reason. Nothing in it is open, and nothing in it is for you to decide or to ask the owner about. Where a document in sfx-platform says otherwise, step 1 corrects that document as written here. Where this plan says nothing, the design is the answer: do what it does.

**sfx-website is not the change surface.** Every change this plan names is made in sfx-platform. Change nothing in sfx-website. Nothing in sfx-platform reads, imports, links or pins sfx-website, during the work or after it:

- no importer;
- no sync;
- no tool pointed at sfx-website;
- no path or URL to it in any file.

Read this plan and the design once, as the specification, and write what they say into sfx-platform's own source. Take the design's JSON and stylesheet as text, changed only where a decision below says. From then on those files are sfx-platform's, changed in place. The adoption commit's message names the design commit it was read at. No file does.

## What this revision changes

If you adopted the first revision of this plan, this is what changes. Everything else stands.

1. **No SEJ is written by hand.** The design's writer (`js/writer.js`) writes each file's SEJ from its syntax tree by the writing rules in `data/mechanics.json` (`writes`). A scene holds no SEJ: each beat names which of the writer's parts it lands (`write`) or which revision of the rules it mends to (`mend`), and the edits are computed. The first revision's scenes held SEJ written by hand, and its "every form traced" credited forms by where they sat near a detection. Both are gone (decision 2).
2. **The two files' sources are different, and there are fourteen.** Navigation's four are `navigation-render-detail`, `navigation-open`, `navigation-authority-tree-root-toggle` and `navigation-authority-tree-more-click`. The clock's ten are `playback-clock-load`, `-cancel`, `-arm`, `-tick`, `-resume`, `-pause`, `-speed`, `-next`, `-seek` and `-gap`: there is no `rate`, and the getter hands its value out on `gap-value`. The thirteen sources you took from the first revision's scenes are replaced by these, from the kept written evidence (decision 5).
3. **Module data holds only what no rule can know.** `app` and `original` are the writer's (its boundary). A module keeps the model's share (`model`: outcome names, input types, spec sentences and the failures the code met only by crashing), its examples, its live controls and its cases (decision 5).
4. **A parity difference is mended in the rules, never in the SEJ.** Navigation's `entries` is revision 2 of the rules, and the clock's fraction operators are revision 3. When a revision lands, every converted file is written again and its parity run again (decision 2).
5. **The other 179 files don't wait.** They are converted by the same writer, use case by use case, with approvals by pattern and only exceptions coming back. The first boundary revision the sweep adds is a module of exported functions, the shape 17 of the 20 copied files have (decision 13).
6. **The need `conditional-scenario` is gone.** The writer runs a method the class calls on itself in place, so no scenario enters another.

On 2026-12-13, the design took the `.sej.json` documents sfx-platform had written and loaded them, as text, the way `kernel/js/boot.js` loads them: fifteen at `e602573` (01:28), then twenty-four at `b1d0d63` (07:39) with `.sej.schema.json`, the schema you now hold every document to, taken beside them. Every pin held, and every document holds its schema. This revision adds:

7. **A converted file opens as an inspectable circuit.** Files links each `.sej.json` document, and the document's screen shows it checked as it loads, its module, each source drawn as its circuit with who wrote every part, the original it replaced with those lines lit, and its proof (decision 14, the scene `load`).
8. **Every document holds `.sej.schema.json`.** Your schema, built by `tools/frontend-kernel/build-sej-schema.mjs` and checked by `tools/frontend-kernel/validate-sej.mjs`, is the contract a document loads by: the load's `contract` check holds the document to the schema its `$schema` names, and the boot runs no document it refuses (decision 14). All twenty-four hold it. Its frontend source accepts an outcome's `when` as `true` and step names in camel case, so this revision asks no change to the writing rules for either. An earlier text of this item asked for one; that request is withdrawn.
9. **Each source carries its spec.** The documents keep each source's `intent` and no `feature`, so nothing holds a spec and its SEJ in step. The writing writes each source's spec, the model writing only its sentences (decision 14).

## What the owner asked for

The owner, 2026-12-12:

- “We need to create a design for a frontend node kernel as a foundational invariant so that we can convert all of these node files to SEJ and execute them through the kernel”, with the listing of `live-circuit/circuit`.
- “Now, let's create the integration documentation for the frontend kernel”.
- “Does the design and the plan show we're using deterministic mechanism to convert node code to SEJ, rather than relying primarily on non-deterministic inference?”
- “The mechanics in node code can be easily extracted so that we rely on the model for very little inference”.
- “These mechanics should be easy to detect: branch, iteration, exception-handling, throw, object-construction, serialization, normalization, validation, fallback, retry, state-mutation”.
- “the design should highlight how they are detected deterministically”.
- “Is there something missing from the design scenes and integration plan?”, on sfx-platform's report that two files were on SEJ copied from the design, the reading and the conversion loop not built, and the other 179 files waiting on the owner's word.

The owner, on SEJ, kernels, fixtures, panels and inference (recorded in sfx-website's `docs/sdlc.md`):

- 2026-12-12: “SEJ+kernels is the magic behind the whole architecture. Everything is an effect of that architecture”.
- 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.”
- 2026-12-11: “make sure that when something runs on its fixture that it gets resolved through a kernel. That's critical because it establishes execution integrity.”
- 2026-12-11: “the UI should never have frozen panels or frozen sidebars that the user can't resize.”
- 2026-11-21: “What we've built depends on inference, so live verification is critical.”

## What you are building

**The frontend kernel, `node-page`.** The Node kernel's law, hosted in the page: the same SEJ evaluator (`sej/js/sej.js`), the same loop, the same contract holds. An event at a port starts its scenario on the state. Its steps are expressions, and each call of a host provider is resolved by its profile (`node-page/<host>`), entry and digest, with its request and answer held to its contracts. The outcome the SEJ selects is committed by the kernel. The ports it raised are delivered in order, and every view is drawn again and patched in place. What only a browser can do is a host provider, thirteen of them: embody, measure, clock, timer, chance, keep, address, exchange, stream, clipboard, download, print and file. Nothing converted touches the page, the time, a timer or the network on its own.

**The reading and the writing by rule.** A file's mechanics are detected in its syntax tree by rules, never by a model reading its text. The mechanics are branch, iteration, exception handling, throw, object construction, serialization, normalization, validation, fallback, retry and state mutation, and the effects are only a host provider's. Then its SEJ is written by rule: each statement in order, each expression by the first writing rule its node matches, a loop over what its body changes, and the module's boundary (a class is a machine, a module that draws is a view) by the boundary rules. Every form is credited as it is written, to its rule (with the rule's revision and the line it read), the plain read or the model. The model names the outcomes, types the inputs, writes the spec's sentences and declares a failure the code met only by crashing. A node no rule writes is a hole, listed for the model.

**Frontend kernel, a view of the coding agent's place**, with four screens:

| Screen | What it shows |
|---|---|
| **Files** | The owner's listing by folder: each file's size, the mechanics and effects the rules found in it, its state (code, SEJ, replaced, staying), and the ten use cases in order |
| **A file** | Its mechanics, detected by rule: a tile for each with its count; one pressed lights every line it was found on and shows its rules beside each place. Then the circuit the shared engine draws from the SEJ, with `node-page` over every host provider; a click on a part shows its SEJ and spec, linked. Then the code in colour, the SEJ with the strip of the last step's change, the ports, parity as the browser kept it, the fixtures run through the kernel, and the file and the kernel live side by side |
| **Kernel** | Its loop, its host providers and their contracts, how mechanics are detected (every rule), what code becomes, its operators and its manifest |
| **A converted file's document** | Checked as it loads, as the boot checks it and against `.sej.schema.json`; its module; each source's circuit, a part pressed showing its SEJ, its spec and who wrote it, its lines lit in the original; and its proof (decision 14) |

**The conversion, a coding agent conversation in the one dock.** The person asks the agent to convert a file. The dock shows the plan:

1. read by rule (how many detections, how many nodes left to the model);
2. write the SEJ (how many forms by rule, read plainly and by the model);
3. run parity in the browser;
4. replace the file.

Each turn's edits are listed by the source they land in and marked by who wrote each form. The needs it files appear as they are reached. With parity held, the replacement is proposed, and the person approves it.

**Two of the console's files converted, now:**

| File | Becomes | Parity | Fixtures |
|---|---|---|---|
| `navigation.js` (`renderDetail`, a view) | four sources: `navigation-render-detail`, `navigation-open`, `navigation-authority-tree-root-toggle`, `navigation-authority-tree-more-click` | three declarations, every step, at revisions 2 and 3 | six, every outcome, `NOT_DRAWN` and `NO_DETAIL` among them |
| `playback-clock.js` (`PlaybackClock`, a machine) | ten sources: load, cancel, arm, tick, resume, pause, speed, next, seek and gap | two replays, every step, every event handed out and every timer, at revision 3 | thirteen, every outcome, `INVALID_REPLAY_RATE`, `INVALID_REPLAY_POSITION` and `NO_TIMELINE` among them |

Both files are removed, their fourteen sources pinned by digest in the kernel's manifest, and `circuit-runtime.js` reaches them through stand-ins. `dom.js` stays, because `circuit-runtime.js` and `run-context.js` still import it.

## Where sfx-platform stands, and what stays

At `f310649` with the two plans landed:

- **`live-circuit/circuit/`** is the console: 181 files across its folders. `circuit-runtime.js` imports `navigation.js` (which imports `dom.js`) and `playback-clock.js`. Every file is code.
- **The shared engine** (`sej/`) evaluates SEJ with `sej.js`, the port that answers the kernels' vectors. It draws circuits with `kernelOfProvider` standing each provider's kernel above it, from `sej/data/kernels.json`: Node, .NET, Java and Python with their profiles. It runs fixtures with `fixtureRunOf`, and it draws the strip, the spec, the linked reveal and the dock.
- **The coding agent's place** has its conversation (`list-agent-conversations`, `read-agent-conversation`, `send-agent-message`, served). It has its declared operators (`agent/js/operators.js`, registered with `sej.js`) and its reading through `read-code-into-circuit` (served for JavaScript), whose structure is the estate's Node mapping authority, `node-syntax-mappings` (its decision 3).
- **Nothing runs SEJ in the page as the page's own code.** The shared engine evaluates and draws; no page is run by a kernel.

**All of that stays and behaves as it does today,** apart from the two files this plan replaces, whose importers behave exactly as before (decision 6). The coding agent's every view, line and action is unchanged; Frontend kernel is a view beside them.

## What you must not do

1. **Do not run the design's reader or writer.** The design's `js/mechanics.js`, `js/writer.js`, its `data/mechanics.json` and its vendored parser are the design's own, as the coding agent's regular-expression profiles are. Reading and writing are the estate's, through `read-code-into-circuit` and the mapping authority (decision 2), which you make yourself from the API catalogue's Consumers view (step 4 of the order of work). Nothing in sfx-platform parses a file.
2. **Write no SEJ by hand, and let no model write a form a rule writes.** The model names the outcomes, types the inputs, writes the spec's sentences and declares a failure the code met only by crashing. A reply that writes an operator, a provider call, a step's `when` or a view field is turned back (decision 4). A node no rule writes (a hole) goes to the model, which reads it and is credited with it until parity proves the reading and it becomes a rule. A parity difference is mended by a revision of the rules, never by an edit to the SEJ.
3. **Do not build a second evaluator.** `node-page` evaluates with `sej/js/sej.js`. The kernel adds the loop, the hosts and the state, nothing else.
4. **Nothing converted touches the page on its own.** A source draws only through embody, reads the time only through clock and sets a timer only through timer. A source that calls anything else directly is wrong.
5. **Do not remove a file before parity holds and its fixtures reach every outcome.** This holds file by file, in the sweep too (decision 13). Parity holds on every example at every step, and every outcome of every source is reached by a fixture through the kernel (decision 6).
6. **Put no words in code, and name no file, capability or source in code.** The view's words are `agent/frontend/data/surface.json`. A module's ports, calls and throws are its module data. The kernel's hosts and contracts are `kernel/data/kernel.json`.
7. **Change nothing in sfx-website.**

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

The revision is active only when it answers every one exactly: 52,184 nodes, 6,121 detections, 46,168 nodes read plainly and three left to the model (an import attribute, `import.meta` and a dynamic import); and each written source equal to the kept one, form for form, with its credit. Equal means the same canonical digest, the shared engine's `canonical` over the sources keyed by id, without their specs (the model's sentences are compared by the loop, decision 4).

**What `read-code-into-circuit` answers** (revised, the same need): each derived element with its node, type, span, mechanic or effect, rule and form, under the parser's and the authority's revisions; each source the rules write, at the revision asked for (the active one when none is named), with every form's credit; each hole and each inferred element as its typed question.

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

**The writer's reach today.** Of the 20 files the design's copy holds, the boundary rules take three: `navigation.js` (a view), `playback-clock.js` and `traversal.js` (machines; traversal has 53 holes). The other 17 are modules of exported functions with no class and no view, a shape the boundary rules don't have yet. That shape is the first boundary revision the sweep makes (decision 13).

**A construct parity proves** is a forward revision of the authority, with the example that proved it (SRC-03): the design's revisions 2 and 3 are that ratchet. When a revision lands, every converted file is written again at it and its parity run again; navigation, written again at revision 3, holds on all three declarations.

**Reason:** the owner: “The mechanics in node code can be easily extracted so that we rely on the model for very little inference.” sfx-platform's governing SLA already holds that structure is derived and never prompt text, and the coding agent's decision 3 puts every reading's structure in the estate's mapping authorities. Writing by rule there means one reading and one writing for the conversation, the page and every kernel, and its fixtures make them the design's exactly.

### 3. Frontend kernel is a view of the coding agent's place

The coding agent page's view bar gains **Frontend kernel** (`braces`, the design's `shell.here`). It opens:

- **Files:** `/circuit/agent?frontend=files&folder=<folder>`, the folder open (the first, `circuit`, when none is named);
- **Kernel:** `/circuit/agent?frontend=kernel`;
- **a file's page:** `/circuit/agent?frontend=file&file=<path>`.

The view bar shows Files, Kernel and the open file, as the design's does.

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

- **`reading`:** the file read by rule, its counts (found, read plainly, left to the model) and its reading's run identity;
- **`forms`:** a turn's SEJ edits by the source they land in, the parts each lands, each of its forms with who wrote it (rule, with its revision and line; plain read, by kind; model), and its names.

The plan's four steps, the needs as each is reached, and the replacement (`replace`, which the conversation already draws) are the design's `dock()`, drawn by the adapter.

**The model's share, asked in rounds.** `agent/js/frontend-loop.js` is the harness. Each round is an `ask-model` run. Its reply is held to `agent/frontend/contracts/frontend-turn.schema.json`, made of the shared contracts by reference:

- `names`: a name for each outcome the writer left unnamed, by its source and its place (the source's success, or a thrown message);
- `types`: a type for each input of each source, by its given field;
- `feature`: the spec's sentences (purpose, story, each scenario's sentence), held to `feature-spec`; the spec's structure is projected from the source and is never the model's;
- `failures`: each failure the code met only by crashing, with its outcome id, why, and the check that reaches it, made only of operators a rule or a plain kind writes;
- `holes`: a reading of each node the writer listed as a hole, by its line and kind, made only of operators a rule or a plain kind writes.

This is what the design keeps in each module's `model`, and the replies the loop accepts are kept there in sfx-platform's module data.

**Its checks, in order:**

1. holds its contract;
2. writes no form a rule writes (no operator, provider call, step `when` or view field outside a declared failure's check);
3. every name and type is for a part the writer wrote, and every hole reading for a hole it listed;
4. the spec and the SEJ agree (`featureFindingsOf` finds nothing);
5. what it sends holds no secret's value and no unredacted classified value.

What fails goes back into the same conversation as the next round's given. The loop stops when a round changes nothing. There is no cap on rounds.

**The person approves the replacement** with an approval line (`send-agent-message`), as the coding agent's decision 7 writes a change: into the repository it came from, with its tests passing, and no branch, pull request or review. The change itself is `source-change` (`propose-repository-change`) once it is served. Until then, the two files of this plan are replaced by step 5 of the order of work, and the approval line records the person's word.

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

When parity holds on the last revision and every fixture holds both ways:

- the file is removed;
- each of its sources is pinned in `kernel/manifest.json`, held to the design's manifest shape (each source's id and digest, the file it replaced with that file's digest, and the parity that held it, by its revision's digest);
- `kernel/js/boot.js` reads the manifest once, when the page starts, and gives the kernel only the sources whose digest matches. A source whose digest doesn't match is never run, and boot says which.

A helper a removed file imported stays until the last file importing it has left: `dom.js` stays.

**Reason:** the design's need `kernel-manifest`. What the page runs is what parity held, by digest, and nothing else.

### 8. The host providers, built with the use cases that call them

`kernel/js/hosts.js` is the design's `js/hosts.js`: **embody** (the view tree drawn into a region, patched in place), **clock** and **timer**, which the two scenes call. Each is profiled onto `node-page` with its entry (`kernel/js/hosts.js#<host>`) and the code digest of `hosts.js`.

The other ten (measure, chance, keep, address, exchange, stream, clipboard, download, print and file) have their request and answer contracts in `kernel.json` and their profiles in `kernels.json` now. Each is built in `hosts.js` with the first use case that calls it, in the order of `uses.json`.

`kernel/contracts/view.schema.json` is the design's `view` contract: what embody draws (elements by tag, attributes in order, text or children, and each binding's event, port, data, read properties and whether it stops the default).

**Reason:** the design's needs `host-providers` and `view-contract`. Each host is built when something calls it, to the contract already written, and no host is built ahead of a caller.

### 9. Operators

`kernel/js/operators.js` is the design's `js/operators.js`. It registers **entries** (an object's or a list's members in their declared order, as `Object.entries`) and **json-text** (JSON at an indent, as `JSON.stringify` with one) with `sej/js/sej.js`. It imports the coding agent's declared operators (`agent/js/operators.js`): `fraction-add`, `fraction-subtract`, `fraction-multiply` and `fraction-divide`, with `max`, `slice` and `iterate`. Both are registered before the kernel boots.

Every kernel evaluates them only once the kernels repository adopts them with vectors. That is the request (step 1, 4), and until then they are registered as the design declares them.

**Reason:** the design's needs `frontend-operators` and `sej-fraction`. Navigation's view keeps the order its data declares, and the clock works time as the code worked it.

### 10. Where each need lands

| Need | What | Lands in | Made as |
|---|---|---|---|
| `read-by-rule` | Mechanics detected by rule, the SEJ written by rule at a revision of the rules, every form credited as it is written | The estate's `node-syntax-mappings` and the catalogue's `read-code-into-circuit` | A forward revision of the authority (the coding agent's `reading-profiles`, foundation `profiles`) with its detection, plain, writing and boundary rules and its revisions, and `read-code-into-circuit` revised; from the Consumers view (decision 2) |
| `frontend-kernel` | The Node kernel's law in the page | sfx-platform now (`kernel/js/kernel.js`); the kernels repository by request | Decision 1; the request (step 1, 4) for its browser runtime held to the same vectors |
| `host-providers` | Thirteen host providers, each with its contract | sfx-platform | Decision 8 |
| `frontend-operators` | `entries` and `json-text` | sfx-platform now; every kernel by request | Decision 9 |
| `sej-fraction` | Floating arithmetic, slices and iteration | The coding agent's declared operators; the kernels by its `sej-text-time-order` | Decision 9 |
| `kernel-manifest` | The kernel's manifest | sfx-platform | Decision 7 |
| `parity-check` | Parity as a check | sfx-platform | Decision 6; in the conversation, the coding agent's `run-application` (`run-application-on-examples`) once served |
| `view-contract` | The view tree's contract | sfx-platform | Decision 8 |

**How the catalogue's are made.** As every catalogue need is made: from the API catalogue's Consumers view ([the coding agent's plan, decision 14](coding-agent-integration.md#14-the-needs-are-made-from-the-api-catalogues-consumers-view)), with the Frontend kernel as a consumer. `api-catalogue/data/consumers/frontend-kernel.json` is written under the consumer contract from the design's `data/needs.json`:

- its two scenes are the use cases;
- its catalogue need is `read-by-rule`;
- its fixtures are the kept reading and the kept writing (decision 2).

The authority's revision is published with its generation and activated from the API catalogue page, its fixtures passing first.

### 11. The scenes are replayed against the page

`agent/frontend/scenes.test.mjs` replays all three scenes, every beat:

- the person's acts go through the page's own `step` and the dock's;
- the agent's acts (`by: "agent"`) go through the same, with the agent's cursor drawn;
- each beat's SEJ edits land as the design computed them from the writer (the beat's `write` picks and `mend`, carried as its `sej`), and the writing they land is the kept writing at the scene's revision;
- `read-code-into-circuit` is answered from the kept reading and writing, the authority's rules from the kept `mechanics`, and each model round from the module's `model`, so no model is called and nothing is admitted;
- parity is answered from `kernel/parity/<module>.json`, and the fixtures run through `node-page` for real.

**Reason:** the scenes are the design's acceptance, and the replay holds every hook a beat names to what the page draws.

### 12. No frozen panels, and every circuit stands its kernels

**Panels.** The file's page declares five panels in `agent/frontend/data/look.json`: the design's `data/look.json` without its `player` block or its `dock` and `player` panels, held to the design's `look` contract, each panel under `sej/contracts/panels.schema.json`:

| Panel | Edge | Variable | Range | First |
|---|---|---|---|---|
| `circuit` | bottom | `--fk-circuit` | 200 to 1200 px | 440 |
| `reveal` | left | `--fk-reveal` | 280 to 900 px | 420 |
| `panes` | bottom | `--fk-panes` | 220 to 1400 px | 560 |
| `code` | right | `--fk-code` | 240 to 1200 px | 520 |
| `parity` | bottom | `--fk-parity` | 160 to 1600 px | 680 |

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

**The sweep** (step 8 of the order of work) converts every other file, use case by use case in this order, by the same reading, writing, parity, fixtures and replacement as the two files, in the conversation on the Frontend kernel view. It doesn't wait for scenes of its own. For each use case:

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

**The first boundary revision** is a module of functions, the shape 17 of the 20 files the design's copy holds have: each exported function a source of its own and a port of the same name, its parameters the port's given, what it returns handed out on `<name>-value`, and the module's top-level bindings that its functions change one state document. Its stand-in is a function of the same name that raises its port and answers what the port hands out.

**Scenes** for use cases 3 to 10 are the design's to add, and this plan gains a revision for each when it does. The files don't wait for them.

**Reason:** the owner's question, “Is there something missing from the design scenes and integration plan?”, was asked on a report that 179 files were waiting on the owner's word. The first revision of this plan made them wait by applying the rule for a heavy visual that repeats, which is about pages drawn for the owner's eye, not about converting files. Converting a file holds to the model: it is deterministic, decided by parity and fixtures, and approved by pattern, with only exceptions coming back.

### 14. A converted file opens as an inspectable circuit

**Read against** sfx-platform at `b1d0d63`, where twenty-four files stand as `.sej.json` documents beside where the code stood, their originals in `retirement/`, each naming `.sej.schema.json` at the repository's root by its `$schema`. The scene `load` opens two of them: `workbench/js/graph-of.sej.json` (a library of two functions, writer revision 12) and `footer.sej.json` (a view whose second function draws through embody).

**Files.** A file that has a document is in the state *SEJ document* (`files.states.document`), and its name is the document's (`graph-of.sej.json`), a link to it (`/circuit/agent?frontend=doc&doc=<path without .sej.json>`). The listing's head adds how many documents there are (`files.documents`), with `{commit}` filled by the commit the app was built at.

**The document's screen**, in this order, every word from `sejFile` in `surface.json`:

1. **The head:** the document's path, its size, its seal, the file it replaces, its kind and its revision (`sejFile.line`).
2. **Checked as it loads:** a tile for each check, worked out again from what the document holds, by the same functions `boot.js` uses. Take them out of `verifiedSources` into one module both call, so the screen and the boot can't disagree:

   | Check | Holds when |
   |---|---|
   | `seal` | always; its value is the sha256 of the document's text with line ends made LF |
   | `boundary` | the manifest pins one entry per source of `written.sources`, each with `boundary` equal to `sha256(canonical(written))` |
   | `sources` | each source's id is its key, and `sha256(canonical(source))` equals its pin's `digest` |
   | `parity` | the parity revision with `written.revision`'s `n` and `digest` holds, and every pin's `parity` is that digest |
   | `original` | the retired copy's sha256 equals `parity.copy.digest`, and every pin's `original` is that digest |
   | `approved` | `boundary.approval` names that original, that writing and that boundary |
   | `contract` | the document's `$schema` resolves to `.sej.schema.json`, and the document holds it as `validate-sej.mjs` holds an installed module (the root, which selects `frontend` or `tool`); each finding is kept with its source (or the document's member), its place and what it says, and the tile shows the schema's digest |

   A check that doesn't hold is drawn amber with its findings grouped by place and message, and the route (`sejFile.load.route`) under them.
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

## Step 1: the governing documents, in sfx-platform

In sfx-platform, only `docs/sla/` governs. Correct these first:

1. **`docs/sla/product-contract.md`:** after the row *Coding agent*, add this row, as written:

   ```
   | Frontend kernel | The console's own files run as SEJ on the frontend kernel, node-page: the Node kernel's law hosted in the page, with thirteen host providers for what only a browser can do, each resolved by its profile and held to its contracts. A file's mechanics are detected by rule in its syntax tree by the estate's Node mapping authority, and its SEJ is written by that authority's writing rules at a revision of them, every form credited as it is written to its rule, the plain read or the model; no SEJ is written by hand, and the model only names outcomes, types inputs, writes the spec's sentences, declares a failure the code met only by crashing and reads a node no rule writes. A parity difference is a revision of the rules. A file leaves only when parity in a real browser holds on every example and its fixtures reach every outcome through the kernel; its sources are pinned by digest in the kernel's manifest and its importers reach them through stand-ins. Every file of the console is converted this way in use-case order, approved by pattern | SFX platform build; the reading is the estate's (read-code-into-circuit, node-syntax-mappings); the kernel runs in the page | The design's two scenes replay against the page (agent/frontend/scenes.test.mjs); parity and fixtures hold for both files; each scene is done against staging by the owner (Live verification) |
   ```
2. **`AGENTS.md`:** after the Coding agent bullet, add:

   > The frontend kernel (`kernel/`) runs the console's converted files as SEJ: `node-page`, the Node kernel's law in the page over `sej/js/sej.js`, with host providers for what only a browser can do. A file's mechanics are detected and its SEJ is written by rule by the estate's reading (`read-code-into-circuit`, `node-syntax-mappings`); no SEJ is written by hand, no model writes a form a rule writes, and a parity difference is a revision of the rules. A file is removed only when parity holds and its fixtures reach every outcome; its importers use `standIn`, driven by its module data. Every file is converted in use-case order, approved by pattern, with only exceptions coming back.
3. **`docs/implementation-skills/frontend-kernel/README.md`:** write it as sfx-platform's own guide, naming no sfx-website path, with this plan's decisions, the files and the tests. Add its row to `docs/implementation-skills/README.md`.
4. **`docs/request-frontend-kernel-backends-2026-12-12.md`:** a dated request, written as `request-coding-agent-backends-2026-12-08.md` is, with decision 10's table: `read-by-rule` for the catalogue and the estate, and `frontend-kernel`, `frontend-operators` and `sej-fraction` for the kernels repository, each with its vectors.
5. **`docs/frontend-kernel/README.md`:** the dated record of this adoption, kept as each step lands, with every revision of the rules parity asks for (decision 6) and each use case of the sweep as it lands (decision 13).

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
    data/kernel.json               the kernel, its loop, the thirteen hosts and their contracts, what code becomes, its operators
    data/inventory.json            the owner's listing: 181 files, 3,539,233 bytes
    data/uses.json                 the ten use cases
    modules/<module>.json          the model's share, examples, live controls and cases (decisions 5 and 13)
    sources/<id>.json              the sources the rules write (decision 5): fourteen, then every file the sweep converts
    manifest.json                  every source by id and digest, the file it replaced, the parity that held it (decision 7)
    parity/<module>.json           parity as the headless browser kept it (decision 6)
    fixtures/<module>.json         the fixtures (decision 6)
    parity.html  js/parity.js      the bench page (decision 6)
    kernel.test.mjs  parity.test.mjs  fixtures.test.mjs  stand-in.test.mjs  contracts.test.mjs  guard.test.mjs
  agent/
    js/frontend.js                 Files, a file, a converted file's document and Kernel (decisions 3 and 14)
    js/frontend-loop.js            the model's share, asked in rounds and held (decision 4)
    js/repairs.js                  the dock adapter draws the conversation's plan, forms and replacement (decision 4)
    frontend.css                   the design's styles/frontend.css, under .fk-app (decision 3)
    contracts/conversation.schema.json   gains the line kinds reading and forms (decision 4)
    frontend/
      contracts/                   the design's surface, look, mechanics and scene, .draft dropped: surface keeps the sections
                                   taken; mechanics' parser.module is replaced by parser.authority, the mapping authority's
                                   id, revision and digest (decision 2); plus frontend-turn (decision 4)
      data/surface.json            the view's words (decision 3)
      data/look.json               the five panels and the view's look (decision 12)
      scenes.test.mjs  reading.test.mjs  loop.test.mjs
  sej/data/kernels.json            gains node-page and the thirteen host profiles (decision 12)
  circuit-runtime.js               imports standIn and the two modules' data in place of the two files (decision 6)
  navigation.js  playback-clock.js removed (decision 7)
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
                                   never served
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
- *Checked as it loads:* a tile for each of the seven checks with its value in its popup; findings grouped with their count and route.
- *The module:* its kind, a button for each port, a guide for each caller with what it imports, the checks it's proved by.
- *The circuit:* `node-page` over every host provider; a part pressed shows its SEJ, its spec (or that none is carried) and who wrote it.
- *The original* with the pressed part's lines lit, and *its SEJ* with a tab for each source.
- *Proven:* the writer, parity's examples, the fixtures (run here, or given by reference), the checks it passed.

**Kernel:** the loop as tiles; the thirteen hosts with their contracts in popups; how mechanics are detected (the parser, each mechanic with what the code does, what it becomes and its rules; the kinds read plainly; what the model does); what code becomes; the operators with their needs; the manifest.

**The dock:** the ask, the plan's four steps with their counts, each turn with its edits grouped by the source they land in (*N edits by the writer*, the parts they land) and their marks (the rules that wrote its forms with their revision, the plain reads, the model's names), the needs as they are reached, the replacement with *Approve* and then *Replaced*.

## Coverage: every scene and screen, traced and proved

The owner, 2026-12-12: “There needs to be a clear mapping in the documentation that captures all design scenes and screens, and how they need to be integrated in sfx-platform with complete traceability and validation in a data-driven approach (JSON schema and contracts) so that when the sfx-platform agent is done with a specific integration plan, it can validate that all scenes and screens are covered (leveraging screenshots, logs, contracts, css, etc.).”

This plan's coverage map is generated from the design's data, so its counts are the design's. It names:

- every scene of the frontend kernel design, with every chapter, beat and hook, and the screens they end on;
- the Files screen for every folder, and the Kernel screen;
- the captures each screen needs (both apps and both themes at 1600 × 1000, and each scene's last screen at a narrow width);
- the five panels and the dock's;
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

**The map:** [`docs/integration/coverage/frontend-kernel.json`](integration/coverage/frontend-kernel.json), held to [its contract](integration/contracts/coverage.draft.schema.json). Map digest `sha256:3bcb0c940ffe89631dce15e09662108e81aea69b822def25e7f9485c7e931dab`. Every count here is the map's, read from the designs' data; where other prose in this plan gives a different number, the map is right.

| Design | Plays on | Replayed by | Scenes | Screens | Beats | With SEJ edits | The agent's | Hooks |
|---|---|---|---|---|---|---|---|---|
| `frontend-kernel` | Frontend kernel, a view of the coding agent's place (`/circuit/agent?frontend=files`) | `live-circuit/circuit/agent/frontend/scenes.test.mjs` | 3 | 23 | 54 | 14 | 24 | 59 |
| **All** | | | 3 | 23 | 54 | 14 | 24 | 59 |

**Every scene, and the screens it ends its chapters on, in order.** A scene's screen is reached by replaying the scene through that chapter's last beat.

| Scene | Screens (chapters) | Beats | With SEJ edits | The agent's |
|---|---|---|---|---|
| `frontend-kernel/navigation`: A view becomes SEJ | `file` · `sej` · `parity` · `replace` | 21 | 8 | 13 |
| `frontend-kernel/playback-clock`: Time becomes SEJ | `file` · `sej` · `parity` · `replace` | 18 | 6 | 11 |
| `frontend-kernel/load`: A converted file opens as a circuit | `open` · `load` · `circuit` · `proof` · `view` | 15 | 0 | 0 |

**Screens without a scene.** Each is reached at its address, then as it says.

| Screens | On | Address | Reached by | How many |
|---|---|---|---|---|
| `frontend-kernel/files`: Files: the {folder.word} folder, each file's mechanics found by rule, its state and use case (folder: `circuit`, `agent`, `api-catalogue`, `assets`, `run-analysis`, `run-analysis-views`, `sej`, `sql`, `workbench`) | Frontend kernel, a view of the coding agent's place | `/circuit/agent?frontend=files&folder={folder.id}` | Frontend kernel opens on Files; the {folder.word} folder's tile is open, its files listed with the mechanics and effects the rules found in each, each file's state and the use case it moves in. | 9 |
| `frontend-kernel/kernel`: Kernel: its loop, its host providers and their contracts, how mechanics are detected, what code becomes, its operators and its manifest | Frontend kernel, a view of the coding agent's place | `/circuit/agent?frontend=kernel` | Frontend kernel, then Kernel: the loop, the thirteen host providers each with its request and answer, every mechanic with its rules and what it becomes, the kinds read plainly and what the model does, what each effect becomes, the two operators, and every source the manifest pins. | 1 |

**The surfaces, and the panels each declares.** Every panel is drawn with its handle and sized by its variable alone.

| Surface | Address | Drawn by | Look | Panels (variable) | Screens |
|---|---|---|---|---|---|
| Frontend kernel, a view of the coding agent's place | `/circuit/agent?frontend=files` | `live-circuit/circuit/agent/js/frontend.js` | `live-circuit/circuit/agent/frontend.css` | `circuit` (`--fk-circuit`) · `reveal` (`--fk-reveal`) · `panes` (`--fk-panes`) · `code` (`--fk-code`) · `parity` (`--fk-parity`) · `agent` (`--dock-w`) | 23 |

**The captures.** every screen: the web app and the desktop app, Dark and Light, 1600 × 1000. each scene's last screen: the web app, Dark and Light, 390 × 844. 98 captures in all.

**The runtime kernels in every circuit** ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). On *Frontend kernel, a view of the coding agent's place*, every provider a circuit draws stands under the runtime kernel that runs it, wired to it once. The kernels are Node (Node 20.19.0), .NET (.NET 10.0.6), Java (Java 21.0.12), Python (Python 3.12.10), Node · page (Node kernel law, in the page), from `frontend-kernel/data/kernels.json` at `sha256:aeaa7c9a74de120d0d6910d1dca9fd3060517d014248105119016c0a32564520`. 17 providers have a profile that names their kernel (`triage-ticket` on Node, `invoice-late-fee` on .NET, `stock-reorder` on Java, `earnings-quality` on Python, `embody` on Node · page, `measure` on Node · page, `clock` on Node · page, `timer` on Node · page, `chance` on Node · page, `keep` on Node · page, `address` on Node · page, `exchange` on Node · page, `stream` on Node · page, `clipboard` on Node · page, `download` on Node · page, `print` on Node · page, `file` on Node · page), and a provider whose port declares its entries' language is profiled by it. Every other provider stands under the run's own kernel through the generic capability invocation: Node when the run names none. Every capture of a screen on these surfaces (98 of them) records each provider it draws, the kernel it stands under, how, and its wires to a kernel. The verifier holds each provider to this rule, and each surface to at least one capture that draws one.

**Taken from the designs.** Contracts: `frontend-kernel`: `kernel`, `mechanics`, `module`, `parity`, `fixtures`, `view`, `inventory`, `uses`, `surface`, `look`, `scene`. Stylesheets: `frontend-kernel`: `styles/frontend.css`. Each is in the map with the digest it was taken at.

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
4. **`agent/frontend/scenes.test.mjs`** replays all three scenes, every beat (decision 11; the coverage map's count):
   - each act held to the screen the state before it draws: every target it presses is drawn;
   - after each beat, the page draws exactly the targets the design's `targets()` gives;
   - every word the view draws is in `agent/frontend/data/surface.json`;
   - every source carries its spec, in step with its SEJ, and every circuit stands `node-page` over each host provider;
   - each scene that moves a file ends with parity held on its last revision and the file replaced; `load` ends with both documents opened, every fixture that carries its inputs held through `node-page`, and those given by reference counted by the proof.
5. **`kernel/parity.test.mjs` and `kernel/fixtures.test.mjs`:** parity fresh by both digests, its last revision holding on every example at every step; every fixture holding through `fixtureRun` and `fixtureRunOf` alike, every outcome of every source reached, every call resolved by `node-page`.
6. **`kernel/stand-in.test.mjs`:** both parity examples run through `standIn` as `circuit-runtime.js` calls it, matching the kept parity; a machine's failure throws its `throws` message.
7. **`agent/frontend/loop.test.mjs`** runs the harness on the kept rounds (each module's `model`), and on cases derived from them that each break one check (a reply that writes an operator, a name for an outcome the writer didn't write, a hole reading for a node that isn't a hole, a spec that disagrees with its SEJ, a classified value unredacted). Each kept round holds every check, and each derived case fails exactly the check it breaks.
8. **`kernel/guard.test.mjs`** fails when a module holds as a string literal a word of two or more words from the data, a file path, a source id or a capability id, or when a glyph the data names is not in the console's sprite.
9. **The console's own tests** pass unchanged with the two files removed, and both apps are recorded again with `tools/live-circuit/parity-record.mjs`. **The coding agent's tests** pass unchanged.

## Order of work

0. **The two plans first,** each by its own plan.
1. **The governing documents** (step 1).
2. **The kernel and the two files' sources.** `kernel.js`, the three hosts, the operators, `kernels.json`'s `node-page`, the fourteen sources from the kept writing (decision 5), parity and fixtures on sfx-platform's own files. Tests 1, 2 and 5 pass.

   **This is the first thing the owner sees.** Open `kernel/parity.html` for each module in an inspection browser, as sfx-platform's live-app inspection skill describes. The file and its SEJ run side by side: navigation's detail drawn by `node-page` beside the original's, and the clock's frames and timers matched. Tell the owner as soon as it can be seen, with the address, and carry on.
3. **Frontend kernel, the view, from the kept evidence.** `frontend.js`, its words and look, the five panels, the dock's conversation lines, and the replay of both scenes. Tests 3 (on the kept reading), 4 and 8 pass. Tell the owner the address in both apps. Your walk: both themes, 1600 × 1000 and a narrow width, both scenes to the end, a mechanic pressed and its lines lit, a panel resized and its size kept after a reload.
4. **`read-by-rule`,** made from the Consumers view: the authority's revision (detection, plain, writing and boundary rules, and the three revisions) and `read-code-into-circuit`'s answer, published and activated from the API catalogue page, its fixtures passing on every kernel first: the kept reading and the kept writing, exactly. Then `sources.mjs` writes the fourteen sources from the answer (decision 5), and parity runs on navigation at revision 3. Then the live verification of the reading (Live verification, 1) at once.
5. **The loop, live,** with `ask-model` rounds held to `frontend-turn`. Then the live verification of the conversion (Live verification, 2), on `playback-clock.js` while it is still kept.
6. **The replacement.** `standIn`, the manifest, `boot.js`, both files removed, `circuit-runtime.js` through the stand-ins. Tests 6 and 9 pass. Then the live verification of the console (Live verification, 3).
7. **The owner's local proof,** then one push, on the owner's word.
8. **The documents open, and what loading found is corrected** (decision 14): the document's screen and `js/loads.js`; then the revision of the writing rules, every file written again, and the boot's contract hold. Test 4 replays `load`. Tell the owner the address of `workbench/js/graph-of`'s document as soon as it opens.
9. **The sweep,** use case by use case from 3 to 10 (decision 13), starting at once after step 8. For each: its hosts, its files read and written, its examples recorded, the model's share held, parity and fixtures, the files replaced. Tests 5, 6 and 9 pass for it, Live verification 4 runs on it, and the owner's local proof and one push follow on the owner's word. The first boundary revision (a module of functions) lands with use case 3. Tell the owner as each use case lands, with what moved: files on SEJ, bytes replaced, revisions made and exceptions met.

## Live verification

The conversion runs on inference: the model names the parts, writes the spec and declares crash-only failures, and each round is a model's. So this plan is made now, before building, and runs as soon as each step lands. The owner, in both apps against staging, then in the local proof:

1. **The reading is the rules', live.** After step 4, open Frontend kernel › `navigation.js`, then `playback-clock.js`.
   - The lens's counts are the kept reading's: 102 and 82 detections by rule, nothing left to the model.
   - The SEJ's forms are credited as decision 2's table says: 110, 33 and 14 in navigation; 215, 283 and 15 in the clock.
   - Press each mechanic: its lines light, and each rule shown is the authority's, by its digest.
   - Open Files: every file read shows its mechanics; a file not read says so.
2. **The conversion holds the model to its share.** After step 5, on `playback-clock.js`, ask the agent to convert it.
   - Watch each turn's edits marked: every form by a rule or a plain read, the model's marks only on names, types, the spec and crash-only failures.
   - The sources it writes equal the pinned sources form for form; only the spec's sentences may differ.
   - Open each round in Run Analysis as its `ask-model` run, and see a reply the harness turned back with the check it failed (a form the model tried to write), and the next round's given.
   - See parity run in the browser and hold, the fixtures reach every outcome, and the replacement proposed; approve it.
3. **The console behaves as it did.** After step 6, with both files removed:
   - open declarations, open a tree, show more of its members, and follow a related link;
   - play a replay, speed it up, step a frame, seek back, and pause;
   - see nothing differ from before, and open the Kernel screen's manifest: fourteen sources, each by its digest.
4. **Each use case of the sweep.** After it lands (step 8):
   - Files shows its files on SEJ and the bytes replaced, and each one's page shows parity held and every outcome reached;
   - the console does what that use case's files did (the page starting, a read, a layout, a drag, a live run, a download), with nothing different;
   - the conversation shows the pattern approved, and only its exceptions, each with its route taken.

5. **A converted file opens as its circuit.** After step 8, open Files › Maintenance workbench › `graph-of.sej.json`, then Files › The console › `footer.sej.json`.
   - Every check tile holds, the contract included, and its popup shows the value worked out again.
   - Press the first step of `graph-of-reads`: its SEJ, its spec and who wrote it open, and its lines light in the original.
   - Open `scenarios-of` from its port, and see its own circuit.
   - On the footer, press embody: `node-page` stands over it. Open both fixtures: each runs here and reaches its outcome.

**Who:** the owner. You admit no run beyond the reading's and the model's rounds the steps name. Your walks use the kept scenes and reads only.

## Done

Every item below holds:

- Everything in [Everything the design draws](#everything-the-design-draws) is drawn, in both apps and both themes, from real reads.
- The coverage gate (`node tools/coverage/coverage.mjs frontend-kernel`) finds every item of this plan's map evidenced: every beat of all three scenes held with its hooks found, every capture shot with its console clean and nothing admitted, every panel, every contract and the stylesheet, every provider under its kernel.
- `read-code-into-circuit` answers the kept reading for all 20 files and the kept writing for both converted files, from the authority's revision.
- Both files are removed, their fourteen sources pinned in the manifest, and the console does everything it did, its tests passing.
- Every converted file's document opens as decision 14 draws it and loads with all seven checks holding, every document holding `.sej.schema.json` and every source carrying its spec.
- Every file of use cases 3 to 10 is on SEJ or is data the sources read where it is kept, each held by parity and fixtures, and `dom.js` has left with its last importer.
- Tests 1 to 9 pass.
- Every need in decision 10 is served on staging or requested where this plan says.
- The owner has done the five live verifications against staging.
- The governing documents say what this plan says.
- The owner has used it locally and given the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| A port | One scenario run in the page: no estate run, no read | The scenario's steps |
| A host call | One provider call in the page, two contract holds | Nothing |
| Drawing | Every view drawn once per port, patched in place | The views a page has |
| Boot | `manifest.json` read once, each source's digest checked | The sources pinned |
| Reading and writing a file | One `read-code-into-circuit` run, by the file's digest and the rules' revision; run again only when either changes | The file's size |
| A revision of the rules | Each converted file written again (one run each) and its parity run again | The files converted |
| A document opened | One read of its `.sej.json` and its retired copy, seven checks and one contract hold per source, each fixture that carries its inputs run once in the page; retained inputs never read | The document's size |
| Recording a module's examples | One walk of both apps with the recorder, when the module has no examples or its file changes | The calls that reach the file |
| The authority's rules | Read once per page by `read-declaration`, by digest | The rules |
| A round of the model | One `ask-model` run; its given is the outcomes left unnamed, the inputs untyped, the holes, the spec's outline and the file's reading counts, never the file's whole text | The parts the writer left to the model |
| Parity | One headless browser, run when a file or its sources change; kept by both digests | The examples |
| A fixture | Computed in the page through `node-page`; no read, no run | The source's steps |
| A panel resized | Nothing but the browser's own storage | Nothing |
| The kept evidence | `scenes.json.gz`, measured when made and recorded in the skill | The design's scenes and the files read |

Opening the view, pressing a mechanic, opening a part or a fixture, and running the live panes admit no run, start no reader job and poll nothing.
