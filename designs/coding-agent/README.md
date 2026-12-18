# SideFX coding agent (design)

One conversation in the signed-in Workbench. The engineer asks anything. A question ends with an answer. A request to build grows one assistant turn below it, in plain language, with short lines saying what was done. A line opens only when the engineer asks, and it opens onto the named object behind it, at the revision the message pinned. A code file can be attached too: the agent reads it into SEJ and a capability circuit, checks the circuit against what the code really returns, and runs it live ([below](#code-into-a-circuit)). So can a whole repository, as a zip: it becomes a group of circuits, one for each way the code is entered and one for what they share, and the conversations about it are kept in a project ([below](#a-repository-into-a-circuit-group)). And code that already works can give up its reusable parts: the agent reads the whole import graph, makes a capability only of a function that works data out and that other modules call, and replaces that function's body with a call of it ([below](#existing-code-into-reusable-capabilities)). While the work goes on, the engineer can keep typing, steer the turn, queue a follow-up, stop it, or open Circuit Maintenance or Run Analysis and come back to the same place. The commission is [sidefx-coding-agent.md](sidefx-coding-agent.md).

sfx-platform builds it by [its integration plan](../../docs/coding-agent-integration.md), which takes the platform from what it has today to everything here.

This is a design, under [AGENTS.md rule 7](../../AGENTS.md). It draws what should be and shows it working by simulation. It calls no model, admits no run and touches nothing outside this folder. What the backend can't do yet is drawn working and recorded as a need ([data/needs.json](data/needs.json)), never left out. Where conversations live and what manages them is settled [below](#where-conversations-live-and-what-manages-them), so the app decides none of it.

**Cost.** One page load reads `bundle.json`, the app's icon sprite, the app's editor stylesheet (`public/css/workbench-learning.css`, 37 KB), the app's editor lexer (`src/lib/source-syntax.js`, 5 KB) and `styles/blueprint.css` (10 KB). `bundle.json` is about 2,240 KB, made in about 1.4 s:

- the code programs, 1,197 KB: the four files (C# 98 KB, Java 87 KB, Python 81 KB, Node 74 KB), the warehouse service's four circuits (place-order 146 KB, price-order-line 89 KB, reorder-nightly 65 KB, quote-order 50 KB), and the live circuit's twelve (505 KB: execution-cursors 180 KB, the other eleven 17 to 40 KB each). Each holds its code and constructs, and the circuit it builds at each revision with its run on every example, all worked out when the bundle is made. Every page carries all twenty, so each program adds to every load: execution-cursors' examples are 50 KB of its 180, a deck and a run each. A repository's circuits are most of it, and they grow with its use cases and their examples. The build reads a program when a line opens onto it, never with the page;
- the repositories, 711 KB: the warehouse service's 20 files' text (24 KB) and its two readings (42 KB); the live circuit's 26 files (334 KB) and its two readings (301 KB), each every member weighed, entry, shared member and construct the profiles read;
- how code becomes circuits, with the SEJ operators the design declares, and the reading profiles, 45 KB;
- every capability the conversations write as its SEJ source at each revision (circuit maintenance's source contract), 216 KB: each of the twenty programs at each revision with its examples, the pickup check at its three, and the dividend check at each try. A line that compares two revisions draws them with circuit maintenance's shared strip;
- the sources read where they are kept, 62 KB: circuit maintenance's dividend session, description and scene, and Run Analysis's claim rules and blocked story;
- the conversations, 74 KB;
- the scenes, 55 KB;
- what circuit maintenance draws a circuit with, 15 KB: its kinds, its circuit words, its layout and art, and its model providers;
- the words, the story and the needs, 16 to 19 KB each;
- the languages code is coloured in, 14 KB: the app's Java, Gherkin, YAML, XML and SQL profiles and the five this design drafts ([below](#code-in-colour));
- the subjects, keys and look, under 7 KB each.

A click or a tick is one `step` and one morph of the page. A running turn ticks every 250 ms (`look.live.tick`) and only while some turn is working. Replaying a whole scene in Node takes a few milliseconds, so stepping back recomputes from the start. Opening a circuit draws it from the bundle with circuit maintenance's own layout and drawing, a few milliseconds, and runs nothing. Colouring a text takes 4 to 22 ms the first time it is drawn and nothing after: each text is classified once per bundle. The design keeps its conversations in the browser's local storage, a few KB each; the build keeps them in the identity database, as below. Nothing else is written, and nothing grows with use.

## Run it

```
node designs/coding-agent/scripts/serve.mjs                     serves on http://127.0.0.1:4196 (with Run Analysis and Circuit Maintenance beside it)
  http://127.0.0.1:4196/designs/coding-agent/                   the review page
  http://127.0.0.1:4196/designs/coding-agent/prototype.html     the conversation
  http://127.0.0.1:4196/designs/coding-agent/prototype.html?scene=pickup        a scene, played
     &at=<step> &play=0 (paused) &closed=1 (details closed) &guided=1 (your turn) &fresh=1 (a new conversation)

  http://127.0.0.1:4196/designs/coding-agent/prototype.html?scene=node          a Node file into a circuit, run live (python, csharp, java: the same in each)
  http://127.0.0.1:4196/designs/coding-agent/prototype.html?scene=repository    a Spring Boot repository into a circuit group, in a new project
  http://127.0.0.1:4196/designs/coding-agent/prototype.html?scene=project       a conversation moved into the project, and the project asked for more
  http://127.0.0.1:4196/designs/coding-agent/prototype.html?scene=reuse         the live circuit's code made capabilities, and the code replaced by them

node designs/coding-agent/scripts/check.mjs                     every check (a few seconds); --write re-pins the rendered observations
node designs/coding-agent/scripts/look.mjs <out-dir>            screenshots as a person sees them (a walk, not a check); --only review,live,phone,screens-node,…
node designs/coding-agent/scripts/code-run.mjs [program]        runs each attached code file in its own language on its examples into data/code-runs.json (Node, and python, dotnet and java on the PATH; a repository as its own application, with Maven; a Node codebase's own tests, on its code and as replaced)
node designs/coding-agent/scripts/repo-zip.mjs                  writes each repository's zip, to attach from your own computer (made the same every time, and git ignores it)
node designs/coding-agent/scripts/blueprint-css.mjs             makes styles/blueprint.css from circuit maintenance's stylesheet (its blueprint, estate and strip rules); --check says if it differs
node designs/coding-agent/scripts/sej-sources.mjs [scene …]     writes each program's feature file, each scene's SEJ world and every beat's edits from the design's own data (a few seconds)
node designs/circuit-maintenance/scripts/from-sej-try.mjs --edits designs/coding-agent/data/scenes/node.json   replays a scene's edits and says what each beat did
node designs/coding-agent/scripts/conversation-read.mjs         reads what the identity database's conversation package has today, for the backend team (az login; metadata only); --print writes nothing
```

Every script says how it is used at its top. The server, the look and the checks start nothing they don't stop.

## The scenes

Each scene plays on the conversation itself. The cursor moves to a part and presses it, text is typed into the composer, keys are pressed, and simulated time passes where the scene says. A scene acts only through parts the screen draws. Every scene can also be played with its details closed: the player skips every click that opens a line, and the conversation still has to tell the request, the progress, the difficulty, the correction and the result.

| Scene | What the engineer does | Where it ends | Steps |
|---|---|---|---|
| Ask a question, get an answer | Asks the difference between an application lease and a database lock | Two short paragraphs, nothing built and nothing to choose. Each opens onto the Run Analysis passage it rests on | 5 |
| Build a pickup check, and look back while it works | Asks for the pickup availability check from the brief. The exact fit fails, and the agent says so and corrects it. While the rerun goes on, opens the earlier edit, then only the customer preview, and follows a value to its recorded source | Revision 2 resolved in four languages, AVAILABLE on Python, and the draft typed earlier still there | 22 |
| Correct a requirement mid-turn | Asks “keep one unit on the shelf” while the turn runs | The correction taken at the next checkpoint and acknowledged, the corrected work after it, the revisions compared through the edit, “Why?” answered about that edit, and SHORT on the run | 10 |
| Ask why an invocation was blocked | Asks why the MCD statements run was blocked | The claim's findings, one contradicted and one missing, followed into Run Analysis at the claim and back to the same place with the draft kept | 8 |
| The dividend authoring, as one conversation | Asks for a dividend safety check | Circuit maintenance's whole session as one conversation, with nothing left out: the search, the description, the bindings, the blueprint, the approval, the repair, the gauge, the new component, the build and MSFT's SAFE at 23.6% and 2.97×. It opens Circuit Maintenance at its beat and comes back | 24 |
| Turn a Node file into a circuit, and run it live | Attaches a ticket router written in Node and asks for its circuit | The code read line by line, the model call bound to `ask-model`, the routing as SEJ, the circuit laid out, the W-9 ticket's queue found different from the code and mended, and the run lit across the circuit to PAGE_ON_CALL, as the code returns; then the circuit authored through the catalogue | 29 |
| Turn a Python file into a circuit, and run it live | Attaches an earnings-quality module written in Python and asks for its circuit | The statements read bound to `read-yahoo-financial-statements`, the arithmetic and the grading as SEJ, Microsoft's 134 against the circuit's 133 found and the rounding mended, and the run on McDonald's lit to STRONG at 117%, as the code returns; then the circuit authored through the catalogue | 29 |
| Turn a C# file into a circuit, and run it live | Attaches an invoice late-fee class written in C# and asks for its circuit | The billing API's read bound to `http-exchange` with the key named in the vault, the fee as SEJ, Northwind's 3082 cents against the circuit's 3083 found and mended to round a half as `Math.Round` does, and the run on Contoso's invoice lit to FEE_DUE at 1545 cents, as the code returns; then the circuit authored through the catalogue | 29 |
| Turn a Java file into a circuit, and run it live | Attaches a stock-reorder class written in Java and asks for its circuit | The JDBC query bound to `sql-database-reader`, the reorder rules as SEJ, the decaf's DISCONTINUED against the circuit's REORDER found and mended to compare the status as `equalsIgnoreCase` does, and the run on the espresso beans lit to REORDER for 216 units, as the code returns; then the circuit authored through the catalogue | 29 |
| Turn a Spring Boot repository into circuits, in a project | Makes a project, attaches the warehouse service as a zip and asks for capability circuits | Three ways in and the pricing both routes reach, read with the Java and Spring Boot profiles, 87 of 89 constructs by rule. Four circuits drawn as a group, the pricing bound by reference. Three of 25 examples differ from the service run in Spring Boot, two of them its own tests: HALF_EVEN, which the model read. Mended once in the pricing, both callers pinned, the rule learned and the repository read again entirely by rule. place-order runs live with the pricing nested, PLACED at 95074 cents, reorder-nightly is scheduled at 2:00 every night, Chicago time, and the project holds the group | 31 |
| Keep conversations in a project, and ask it for more | Moves the Java conversation into the project from its menu, opens the project's page and asks for tonight's reorder | Nothing attached again: reorder-nightly runs from the group and ends ORDERED, as the service does, its schedule running it every night, and the new conversation is kept in the project | 11 |
| Make reusable capabilities of existing code, and replace the code with them | Makes a project, attaches the live circuit's viewer as a zip (circuit-runtime.js and every file it imports) and asks for reusable capabilities with the code replaced | The whole import graph read, 23 modules and 265 functions, each weighed by what it does: 150 stay code (they draw, call out, keep state or read the clock), 103 could, and 12 become capabilities, text, times, orderings and fractions said by the SEJ operators the design declares. One of 62 examples differs from the code run in Node; it's mended and the rule learned. On the engineer's word the twelve are declared, each function's body becomes a call of its capability, pinned, and the codebase's own tests pass 6 of 6 on the code as it was and as replaced. The change is written into sfx-platform's live-circuit against dca3fb7, where the person sees it | 34 |
| Repair a capability beside the conversation, then the same pattern everywhere | Opens the ticket router's conversation again, opens the agent from the top bar, approves the agent's two repairs as one pattern, then the pattern across the workspace, and closes the agent | The agent's own cursor opens the two scenarios no fixture proves and names the examples that end there, each proof holding and the spec shown before and after in the shared strip. Approved as one, then across every capability the workspace keeps: eight repairs on four capabilities, every one proved. Two findings stay held with why, and nothing is left open | 8 |
| Stop, reconnect, queue, and work in the background | Stops a turn with Escape, loses the connection, queues a follow-up with Alt+Enter, starts another conversation and comes back | A stop requested and then confirmed, the dropped lines recovered and counted, the queued turn run in order, and the background turn finished while away | 13 |

The scenes are data ([data/scenes](data/scenes), contract [scene](contracts/scene.draft.schema.json)). Each has chapters, and each step has its narration and its actions: `click`, `hover`, `type`, `key`, `clock`, `net` and `wait`. A step marked `detail` belongs only to play with details open. `js/scene.js` replays them, pure, and both the player and the checks use it.

What a step does to the expressions is data too. A scene keeps its starting SEJ sources (`sejWorld`), and a step in which the conversation builds or updates a circuit carries its edits (`sej`, circuit maintenance's [edit contract](../circuit-maintenance/contracts/sej-edit.draft.schema.json)). Reading the code writes the outcomes' expressions, binding a call writes its request, writing a step writes its expression, a mend is a change at its pointer, and a call bound to another circuit of the group is bound through its port. `scripts/sej-sources.mjs` writes them from the design's own data by replaying the scene: each occurrence that lands in a step and builds or updates a circuit (`data/transform.json` `builds`) sets its capability's source. While a step plays, circuit maintenance's shared strip shows under its work what it did, the world before against the world after, every changed expression previewed on the capability's examples, with no click. The design keeps no SEJ diff of its own: a line that compares two revisions draws the same strip.

**Every capability begins from its feature spec.** The owner, 2026-12-11: “the initial SEJ authoring must be derived from the feature spec in the scenes so that we see the connection.” The agent's first artifact for each program is its canonical feature spec (circuit maintenance's [feature-spec contract](../circuit-maintenance/contracts/feature-spec.draft.schema.json)), written from the code it read and the blueprint: the purpose and story, the input, each outcome and the answer that decides it, the providers its calls bind (another circuit of the group by that circuit's own spec), and each scenario with the examples that end where it does. `scripts/sej-sources.mjs` makes it and writes it as [data/features/&lt;program&gt;.feature](data/features); the source carries it as `feature`, so the beat that reads the code is a `feature` edit, the SEJ scaffolded from it, and every later edit shows its spec lines and telemetry in the strip. Nothing the data doesn't say is written: a scenario that shares its outcome with another names no fixture (a warning), and no service level is proposed, since nothing here measures one. Each example is a fixture expecting the outcome the code ends at; the parity line's fixtures run each one on the circuit with every call mocked by the example's answer and every request to another circuit of the group held to what that circuit takes (circuit maintenance's `fixtureRunOf` and `fixtureHtmlOf`). A call the program makes only when its request composes a member (`calls[].when`) isn't made where that member is null. A click on any part of a circuit shows the piece of the spec it comes from beside its SEJ (`linkedRevealHtmlOf`), and a circuit's panel and its spec raise where the two disagree (`featureFindingsOf`): `stock-reorder` and `run-executed` at revision 1 end a fixture elsewhere than their scenario says, and revision 2 clears it. The check holds that every feature file is its source's spec and reads back as itself, that every capability begins from its spec, and that no scene ends with a block.

The spec's view draws its outline from the data too: each kind of line's glyph and each finding level's glyph are `data/surface.json` `spec`, and the outline's indent is `data/look.json` `spec`, each under its contract. Every panel resizes by the designs' one splitter (circuit maintenance's `js/splitter.js`), each handle titled with its panel's name: the rail, the conversations and the conversation in the app (`data/look.json` `panels.app`), and the player and its expressions in the scene player (`panels.player`). A panel can be hidden and brought back, and none is frozen.

## The repair agent, beside the conversation

The owner, 2026-12-11: “On any screen, the user should have access to an agent that can assist in the authoring and repair of a circuit.” And, after trying circuit maintenance's repair scenes: “roll the dock out everywhere”. The conversation's own agent authors; the repair agent stands beside it, circuit maintenance's one dock ([its js/dock.js](../circuit-maintenance/js/dock.js), [how a design adds it](../circuit-maintenance/README.md#adding-the-dock-to-a-design)), and this design keeps no repair code of its own.

- **Its world** is this design's own SEJ sources, each with its feature spec: every program at its last revision, the pickup check at its last and the dividend check at its last try (`D.sej`). The specs of the providers they name are circuit maintenance's kept ones, read by reference (`D.repair.features`, only those named), and so are its recipes, what it holds back and why, what it learned, when a pattern is stable (its `data/repairs.json`), its words (surface `agent.repair`) and its checks' names and glyphs.
- **The capability it works on** is the one open in the conversation: the one the line the person opened names, else the one the conversation is about (`js/repairs.js` `capOf`), or one picked from the estate's cards.
- **Agent** is in the top bar on every screen. Open, the dock is a fourth column beside the conversation, declared in `data/look.json` `panels.app` (`.ca-agent`, `--dock-w`) and resized by the shared splitter. Under it, each repair the agent has opened and the person not yet approved is drawn by circuit maintenance's shared strip, the capability before against after, each changed part previewed on its examples.
- **Its commands** (`repair: { open | start | approve | approveRule | auto | pilot | pause | inspect | visit | estate }`) are handled by `js/repairs.js` `repairStep`. An approved repair's edits are applied by circuit maintenance's own edit path (`applySejEdits`), the one every scene's edits take, so the world the dock reads next is the world with them.
- **A beat the agent plays** is `"by": "repair"` in the scene, and the player moves the agent's own cursor for it.
- **The check** holds that each repair drawn is `repairOf`'s and each proof `proveRepair`'s, each pattern card counts what `proveRepair` proves, the rows are `repairPlanOf`'s, every repair approved as a pattern holds, the agent is in every screen's top bar and drawn open as its declared panel, and a scene the agent plays in is narrated to be heard and ends with nothing open.

**Cost.** The dock's data in the bundle is about 26 KB: circuit maintenance's recipes, words and check names, and the five provider specs its world names. Its world is the sources the bundle already keeps. Opening it works out the open capability's findings, repairs and proofs, and the estate's plan over its 22 sources once per world, about 90 ms; a click that approves applies its edits once, and nothing is written.

## Code into a circuit

The owner, 2026-12-09: “Create a scene for each language: Node, Python, CSharp, Java. Where we can attached a code file and transform the code into a capability circuit.” And: “The design needs to show how to convert/reverse engineer code from the four languages in separate scenes into SEJ, and then a capability circuity, and then run it live.”

Each language is its own scene and its own conversation, and each goes the same way:

1. **Attach.** The file is attached in the composer, which takes `.mjs`, `.js`, `.py`, `.cs` and `.java`.
2. **Read.** The agent reads the code into constructs: each one's lines, what it says, and the part of the circuit it becomes. The code view marks the lines it read.
3. **Bind.** Each call the code makes outside itself is weighed against the catalogue's capabilities, and the closest is bound as its step's provider.
4. **SEJ.** Each step that works a value out is written as SEJ, shown beside the lines it came from.
5. **Circuit.** The blueprint is laid out into a capability circuit by circuit maintenance's own engine and drawn as Circuit Maintenance draws it.
6. **Check.** The code and the circuit run on the same examples. Where they differ, the agent says which example and which member differs, shows the SEJ that works it out, mends it at the next revision, and checks again until every example is the same.
7. **Run live.** On the engineer's word, the run plays across the circuit. Each step lights as the turn says it lands: the current step white, the steps done green, the outcome at the end, with the capability's own message beneath. The whole circuit stays at full strength the whole time, and nothing around the lit step is faded. The strip beneath the circuit says the run and how far it has got (“Running now: … · 2 of 4 steps done”), then its outcome. The owner, 2026-12-09: “the circuits should not be dimmed out.”

What the code returns is never typed. `scripts/code-run.mjs` runs each file in its own language (Node 20.19.0, Python 3.12.10, .NET 10.0.6 and Java 21.0.12 here; C# is built with `dotnet build` and Java with `javac`, into the OS temp folder), each outside call answered by the example's simulated answer, and keeps the results under the file's digest. `scripts/programs.mjs` builds and runs the circuit at each revision with circuit maintenance's engine (`layoutOf`, `buildEditsOf`, `runBuilt`), read where that design keeps it. The checks fail when a file changes and isn't run again.

The programs are data ([data/programs](data/programs), contract [program](contracts/program.draft.schema.json)): the file, its entry, its constructs, its calls, its blueprint, its SEJ at each revision, how the code's members read as the circuit's, and its examples. The four scenes are the same data on the same contracts: a program, a conversation and a scene each, and a harness for the language in `scripts/code`. The owner tried Node and Python first, as rule 7 asks of a visual that repeats, and on “These look good. Proceed with C# and Java scenes” C# and Java followed as data on the same contracts. The program contract gained one thing for them: a parity's `values`, which reads an enum the code returns as the circuit's outcome.

## A repository into a circuit group

The owner, 2026-12-09: “In the coding agent, we are teach the agent how to transform all types of code to circuits. The key is not implementing bespoke functionality for a specific language or particular code file, but implementing the foundational invariants that apply to all languages and code files so that the transformation process becomes more and more deterministic.” And: “We need to develop a scene for multiple use cases of transforming a zip file of Java spring boot code into actual capability circuits. … The coding agent conversations also need the ability to create and save conversations to projects. Simply because we will be ultimateily transforming entire GitHub Repos to Capability Estates or Capability Circuit Groups.”

**What holds for every language** is data, read by one reader that names no language, no framework and no file:

- [data/transform.json](data/transform.json) ([contract](contracts/transform.draft.schema.json)): the 28 kinds of construct and the parts of a circuit each becomes (the same kinds the program contract allows, held by the check), the ways code is entered (a route, a schedule, a member two entries share, a function) and the circuit each makes, the rounding modes as whole-number SEJ with holes, the SEJ operators the design declares beyond the kernels' own (text, instants, sorting, folds, fractions, and a pinned capability run by reference), and the ratchet below.
- [data/profiles](data/profiles) ([contract](contracts/profile.draft.schema.json)): a language or a framework is a profile of rules, each a kind, the pattern that recognizes it and the revision that added it. Java has 27 rules and Spring Boot 18. A language's profile applies by extension, a framework's by what the build declares, and the profile says how a block closes (braces or indentation).
- [js/reading.js](js/reading.js): the reader. It finds the repository's ways in by its entry rules, builds the call graph through the members each type holds, finds what two or more ways in reach, and reads each construct by a rule of its kind, or leaves it to the model and says so.

**The ratchet** makes it more deterministic with each repository:

1. A construct a rule recognizes is read by that rule, the same way every time. One no rule recognizes is read by the model, and the reading says so.
2. Every reading is checked by running the code and the circuits on the same examples, the code's own tests first.
3. Where they differ, the reading is mended until they agree. Where the model read it, that agreed reading becomes a rule of the profile, with the example that proved it.
4. The next reading uses the profile's newer revision, so the same construct is read by rule.

The warehouse service shows it once. At revision 1, 87 of its 89 constructs are read by rule, and the two `setScale(2, RoundingMode.HALF_EVEN)` roundings are left to the model, which reads them as rounding a half cent up. Run beside the service, three of 25 examples differ, two of them its own tests (`PricingServiceTest`, `OrderControllerTest`). The pricing is mended once, both callers are pinned to it, and `java/half-even` is learned. At revision 2 all 89 are read by rule and all 25 are the same.

**A repository becomes a group.** Each way in becomes a circuit, and a member two of them reach becomes one capability that both bind by reference, pinned at its revision (`revisions[].pins` in the program, `binds: "group"` on the call). It is never copied. The group is drawn as Circuit Maintenance's estate view draws its chips: each chip holds that circuit's own blueprint, with an arrow from each step that invokes another, the whole group fitted to the view. A chip opens its circuit. Live, the running circuit lights, and a shared one lights nested in it once the step that invokes it is reached.

**What the service does is never typed.** `scripts/code-run.mjs` runs the repository as its own application, as one Spring Boot app (with its classpath from Maven, an H2 database seeded from the examples' answers and the supplier's API stubbed on a local port), through `scripts/code/spring/Harness.java`. It keeps, for each example, what the entry returned or raised, what it sent, and every row it wrote. The circuits are compared on all three: a row the code wrote against the request the circuit's writer step sent. A refused order writes nothing on either side, because the circuit's write steps run only when their request is composed (need `conditional-step`).

**Projects.** A project is made from the sidebar or a conversation's menu, and a conversation is moved into one from its menu. A project's page shows its source (the zip, its stack and files), its circuit group at its last revision with how much of it was read by rule, the profiles that read it as icons, and its conversations. Its composer starts a conversation inside it that already has the group, so nothing is attached again.

**Two scenes first.** The repository scene and the project scene are the heavy visual, built first for the owner to try (rule 7). Profiles for Node, Python and C# repositories follow as data under the same contracts once the owner confirms.

## Existing code into reusable capabilities

The owner, 2026-12-09: “Let's also create a scene for importing the circuit-runtime.js and it's 16 dependencies … We need to show how we can create reusable capabilities out of existing code in the codebase, and eplace the existing code with the declared capabilities.” And, of the attempt before: “You can see how the most recent attempt failed.” That attempt read circuit-runtime.js alone into one 66-step capability, bound the clock and timers to capabilities it invented, declared three more “from this reading”, and left 16 calls bound to nothing.

**What holds for every codebase** is data ([data/transform.json](data/transform.json) `effects`, `verdicts` and `extract`), read by the same reader:

1. Read every file the code you start from imports, and every file those import: the whole graph, never one file alone.
2. Read each function's effects by rule (drawing, the network, storage, the clock, timers, chance, the browser, state), and carry what a function calls to it. The JavaScript profile's effect rules say what each looks like ([data/profiles/javascript.json](data/profiles/javascript.json)).
3. A function that draws, calls out, keeps state or reads the clock stays code. The clock, a timer or the page is never made a capability: what stays code is what calls the capabilities.
4. A function that takes and gives data, with no effect, becomes a capability where another module calls it. A module isn't a capability; a function is.
5. A call is bound only to a capability that exists. One with nothing behind it is never declared.
6. Each capability is checked against the function it stands in for, on the codebase's own tests and examples, before anything is replaced.
7. The function's body becomes a call of the capability, its revision and digest pinned as data beside the code; its head stays, so nothing that calls it changes ([js/replace.js](js/replace.js), with the profile's `replace` templates).
8. The codebase's own tests run again on the replaced code, and the change goes to the repository it came from, never anywhere else.

**The live circuit shows it.** The repository ([data/repos/live-circuit.json](data/repos/live-circuit.json)) is a copy of sfx-platform's `live-circuit` at commit `dca3fb7`, as a person would attach it: nothing here reads sfx-platform (rule 8), and the replacement is a change made there, written into it, never here. circuit-runtime.js imports 12 files directly, 23 modules in all, plus the registry one of them reads. Of its 265 functions, 150 stay code, 103 could become capabilities if another module called them, and 12 do: `ended`, `executed`, `bareRunId`, `joinedRow`, `retainedRows` and `mergeRuns` in estate-runs.mjs, `scenarioCaller` and `executionCursors` in execution-cursor.js, `capturedTimestamp` in deck-trace.js, `milliseconds` and `traceCsv` in run-evidence.mjs, and `workspaceUrl` in workspace-url.mjs. `componentEvidence` is not one: it calls `joinTestimony`, which works on the run's map of cells, so it stays code with it. Text, times, orderings, folds and fractions never keep a function code: SEJ says them with the operators the design declares ([data/transform.json](data/transform.json) `operators`, answered by [js/operators.js](js/operators.js) through circuit maintenance's evaluator), each as JavaScript answers the same work, and every kernel answering them is a need (`sej-text-time-order`). A capability that uses another binds it by reference: `joinedRow` binds `bare-run-id` as a step, and `executionCursors` runs `scenario-caller`'s circuit where it walks up from a nested scenario (the `capability` operator, at the revision its own revision pins). Eleven of the twelve have no provider (need `pure-capability`). Run beside the code in Node on 62 examples, 16 of them its own tests, `executed` differs on a row with no list of capabilities, which the model read; it is mended at revision 2 and `javascript/optional-call` is learned. The twelve bodies become calls through `capabilities.js`, which the platform publishes (need `in-process-capability`). A parameter its callers hold as a URLSearchParams is handed on as its record, an answer the code gives as NaN is read where the circuit carries nothing, and an outcome the code raised as an error is raised again, as its pin names it. Until the platform publishes it, `scripts/code-run.mjs` runs the codebase's tests with the design's own stand-in, and they pass 6 of 6 on the code as it was and as replaced. Then the change is written into live-circuit against `dca3fb7` (need `source-change`): the twelve bodies, the pins and `capabilities.js`, with the tests' result, and the scene ends there, complete. No branch, pull request or review stands between the change and the person.

## Code in colour

The owner, 2026-12-09: “all code displayed needs to have color. You already see this with the Java code in the learning studio of sfx-website application. Therefore, all code displayed in the coding agent tool need color schemes as well.” And: “That applies to JSON as well.”

Every block of code and every JSON value the conversation shows is drawn the way the Workbench's editor draws the Learning Studio's Java. It uses the app's one editor renderer's lexer (`src/lib/source-syntax.js`), the language's profile, and the app's palette (`wb-ls-syn-*` in `public/css/workbench-learning.css`), each read where the app keeps it. `js/syntax.js` lays the lines out as the editor does: numbered where a file is shown, with indentation guides at the language's tab stops, and a long line hung under its own indentation, broken after a dot, a bracket or a comma.

| What is shown | In |
|---|---|
| An attached file, the lines read marked | Its own language: JavaScript for Node, Python, C#, Java |
| A call's code, and the code beside the circuit | The file's language |
| SEJ, a blueprint's specification, evidence, a run's input and result, a trace's values, a value in a sentence | JSON |
| A selection as its decision list, before and after an edit | The decision list (`sej-decisions`) |
| A feature and its scenarios | Gherkin |

Java and Gherkin are the app's profiles (`src/policy/learning-source.json`), named in `app.uses` of [data/languages.json](data/languages.json). JSON, JavaScript, Python, C# and the decision list are drafted there by this design under the app's own profile contract (`language` in `contracts/policy/learning-source.schema.json`), and its contract is [languages](contracts/languages.draft.schema.json). The build adds them to the app's policy as they are (need `code-colour`). No language is named in code: a file is read in the profile that lists its extension.

**A field that takes JSON is in colour too, as it's typed.** The owner, 2026-12-10: “All components that accept JSON needs to ensure the JSON is displayed with the right CSS colors.” `editOf` draws the field: its text in the language's colours, with the indentation guides, under the field itself, whose own glyphs are clear. The two share one font, one tab stop and one wrapping, so each character sits on its own colour, and the caret, the selection, the keys and the value stay the field's. They stack in one cell, so the field grows with its text and scrolls past its height. A page that draws itself again on each key changes only the colours under the field. `paintOf` colours JSON inside a frame a page already draws (its own `<pre>`, with its own height and wrapping). The other designs that show or take JSON use the same module: circuit maintenance (a capability's declaration, the raw JSON, SEJ and its sample input and result, a step's configuration, a selection's expression, a provider's documents and a call's arguments), API catalogue maintenance (a fixture's input) and run analysis (a run's input, an imported request and every JSON value its documents show). Circuit maintenance and API catalogue maintenance name the JSON profile here in their `kinds.json` `languages`, run analysis reads it through circuit maintenance's, and all three wear the rules in circuit maintenance's `styles/circuit.css` with the app's palette values in both themes.

## The acceptance

The brief's eight acceptance items, each held at the scene steps the review page links to ([data/story.json](data/story.json), `acceptance`):

1. An unrelated engineering question is answered with no assignment and no capability to pick.
2. The dividend authoring is replayed as one conversation, with every turn, provider decision, repair and result.
3. The pickup failure is reproduced, and the earlier edit opens while the rerun goes on. Later lines arrive below it, and the opened line stays still.
4. Only the customer preview is opened, a value is followed to its binding and recorded source, it is closed again, and the draft is still there.
5. A requirement is corrected mid-turn, and the acknowledged change is told apart from the work already done.
6. Why an invocation was blocked: the claimed evidence is followed into Run Analysis and back.
7. Stop, reconnect, a queued follow-up, background work, the keys, a phone's width and a reload.
8. The whole demonstration still tells its story with every detail closed.

What the owner asked since is held the same way, each part at its steps (`requests` in the story): each language its own scene, the code attached, read into SEJ, laid out as a circuit, checked against what the code returns, and run live; and a repository read by one set of invariants and profiles into a circuit group, mended once where shared, made more deterministic by a learned rule, run live with the shared circuit nested, and kept in a project.

## What is real, and what is the design's

- **The Workbench's.** The shell, rail, sidebar, messages, emblem, icons and composer, drawn with the app's own stylesheets (`public/css/site.css`, `workbench.css`), icon sprite and emblem (`src/views/workbench`). Code is coloured by the app's editor lexer and palette (`src/lib/source-syntax.js`, `public/css/workbench-learning.css`).
- **The design's.** Every reply is scripted and every result simulated. The pickup check is the design's own declaration ([data/subjects](data/subjects)). Its outcomes are worked out by circuit maintenance's own SEJ evaluator, which `js/sej.js` imports where it is kept.
- **The code's.** The Node, Python, C# and Java files and the warehouse service are the design's own ([data/code](data/code)), and each is run for real on every example: a file in its own language, the repository as its own Spring Boot application. Only the answers from outside the code are simulated, the same answers the circuit's runs get.
- **Read by reference.** The dividend authoring is circuit maintenance's session, description and scene. The blocked invocation and the claim rules are Run Analysis's. `data/sources.json` names each by path and pointer, and `scripts/bundle.mjs` reads them where they are kept, never copied. Each line that rests on one names it.
- **Read from the identity database, for reference.** What the conversation package has today, read from its catalog views (`scripts/conversation-read.mjs`, [data/identity/conversation.json](data/identity/conversation.json)). No row was read, and nothing in the design is decided by it.
- **Destinations as they are.** Circuit Maintenance and Run Analysis open over the conversation at the place a line names. Each is served by its own server, answered through this design's at its own address beside this one (`../<design>/<page>`), so it opens the same here and in Workbench › Designs, and the conversation keeps its place while one is open.

## Where conversations live, and what manages them

This section is for whoever builds the conversation: sfx-platform's desktop and web apps, or this website's Workbench. Both follow the same answer. The app draws the screens, calls what is named here, and keeps nothing of a conversation itself.

Everything here starts from what the screens let a person do. None of it is decided by what the identity database, the catalogue, OV3 or the kernels do today. The backend serves the front end: each thing the screens need is a need the backend team meets, in whatever way it chooses. The owner, 2026-12-08: “don't make decisions based on what limitations you see today or based on what you see today. It is up to the back end team. It is up to the back end to support the front end. So there are no limits on what we can do.”

### Decided

- **Conversations live in the identity database.** A conversation belongs to the person who has it, so it is kept with the person. Every device and every app draws the same conversation from there: a reload, a phone, or a conversation left working in the background.
- **The API capability catalogue manages them.** Everything the app does with a conversation is a catalogue capability.
  - One that only reads is a synchronous query on its route, so looking never admits a run ([AGENTS.md rule 2](../../AGENTS.md)).
  - One that changes something is a command, admitted as a run through `POST /runs`.
  - The engineering process stays on the catalogue's stable surface ([the foundation](../../docs/authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores)), and the app never calls an estate capability to manage a conversation.
- **The app keeps nothing of a conversation.** Neither sfx-platform's apps nor the website's content store keep one. The Workbench's conversations, today in the content store's `workbench` collection (`workbench/conversation` v10), move to the identity database when the Workbench builds this design. The browser keeps only what belongs to its own screen, per device: which lines are open, the scroll anchor, the composer's draft and the captions choice.
- **A line references its run's evidence, never copies it** ([composition by reference](../../docs/composition-by-reference.md)). What a line says comes from the run that did the work, and the conversation names that run.
- **It moves with the migration.** The identity database moves to Cloud SQL with everything else ([the GCP plan](../gcp-cluster/README.md)), and conversations go with it.

### The capabilities the app calls

| Capability | Operation | Intent · mode · history · result | What the screen gets |
|---|---|---|---|
| `list-agent-conversations` | `GET /conversations` | query · synchronous · transient · response | The sidebar: every one of the person's conversations, with title, project, pin, archive, and whether its work is going on |
| `read-agent-conversation` | `GET /conversations/{conversationId}` | query · synchronous · transient · response | One conversation as the screen draws it. That is every turn; every line of each turn, with the object it pins; each finish; and the messages waiting: a steer not yet taken, a stop requested, the queue |
| `follow-agent-conversations` | `GET /conversations/events` | query · synchronous · transient · stream | One live stream for the screen. It carries every occurrence of the open conversation as it happens, and each change to the person's other conversations, so the sidebar stays current |
| `send-agent-message` | `POST /runs` | command · asynchronous · durable · retrieval | The composer's Send and Queue: a new turn (and a new conversation, for the first message), a steer, or a queued follow-up |
| `withdraw-agent-message` | `POST /runs` | command · asynchronous · durable · retrieval | A queued message taken back before it starts |
| `stop-agent-turn` | `POST /runs` | command · asynchronous · durable · retrieval | The working turn stopped at its next checkpoint |
| `resume-agent-turn` | `POST /runs` | command · asynchronous · durable · retrieval | The stopped turn carried on from where it stopped |
| `arrange-agent-conversation` | `POST /runs` | command · asynchronous · durable · retrieval | Rename, pin, archive or restore, and move to a project |
| `keep-agent-attachment` | `POST /runs` | command · asynchronous · durable · retrieval | A file kept once as the person's, named by its SHA-256 |

Each capability is published in the API capability catalogue with its fixtures and activated when they pass, the way the [catalogue maintenance design](../api-catalogue-maintenance/README.md) shows. What each one sends and answers is what the screens draw. The catalogue authors those contracts from this design's view data, and no existing contract is a reason to answer less.

The runs that read or run code (`read-code-into-circuit`, `read-repository-into-circuits`, `run-code-on-examples`, `run-application-on-examples`) change no domain state; submitting each is still a command, so each is command · asynchronous · durable · retrieval.

### What happens, from the screen's side

1. **Send.** With nothing working, the message starts a turn; the first message also starts a new conversation. The screen mints the message's ID, so a retried click never sends twice.
2. **Following the work.** Every line arrives on `follow-agent-conversations` as it happens. Each line carries its stable ID, its moment, its kind, its turn, and the object it names, by identity, revision and digest. The words the agent says arrive the same way, and the turn ends with its finish: what changed and what was checked. A turn ends with its work done, never with something left open: what the backend has yet to add is a need below, and the scene shows the work as the design declares it.
3. **Steer.** While a turn works, Send steers it. The agent takes the correction at its next checkpoint and acknowledges it there. The screen marks that point: the work before it was done before the correction, and the work after it is the corrected work.
4. **Queue.** Queue keeps the message waiting under the composer. Queued messages start in order when the working turn finishes, whether or not anyone is watching. The person can take one back until it starts.
5. **Stop and resume.** Stop shows as requested at once and as confirmed when the turn stops at its next checkpoint. A stopped turn holds the queue. Resume carries the same turn on from where it stopped.
6. **A dropped connection.** The stream picks up from the last ID the screen had, sends nothing twice, and the screen says how many lines came back.
7. **Reload, another device, coming back.** The screen reads the conversation whole with `read-agent-conversation`, then follows it live. A conversation left working in the background has kept working, and the screen shows where it got to.
8. **An earlier line.** A line opens onto its object at the revision it pinned, read by its digest with `read-declaration`, so later edits never change what it shows.

### Who builds what

- **The backend team:** the identity database keeping conversations, the catalogue's capabilities, and OV3 working the way the turn shows. That means taking a steer or a stop at its next checkpoint, resuming from one, saying what it does as it goes, pinning each object it names, and working when nobody watches. How each is built is theirs.
- **The app:** only screens. It calls the capabilities above, follows the stream, draws every state named here, and keeps nothing but its own screen's state. In this website, the routes enter its sfx-api policy through the boundary's change control once the catalogue activates them ([the boundary](../../docs/sfx-api-foundation-boundary.md#limits-and-change-control)).

### What there is today, for the backend team

This is context, never a constraint:

- **The conversation package.** The identity database already has one, installed on 2026-11-07. It has conversation, thread and turn tables and one procedure, `conversation.manage`, with 11 actions. `scripts/conversation-read.mjs` reads its shape from the catalog views (no rows) into [data/identity/conversation.json](data/identity/conversation.json).
- **The estate's `manage-conversation`.** The estate declares this capability, which reaches the same procedure.

The backend team extends, replaces or retires either to meet the capabilities above. Nothing here asks the screens to fit what exists.

### What it costs, from the screen's side

- **Per view.** The sidebar is one read. Opening a conversation is one read and one stream for everything the screen shows live.
- **Per action.** One run each for send, withdraw, stop, resume, arrange and attach.
- **Bytes.**
  - A line costs the conversation a reference to its run's evidence, never a copy.
  - An attachment is kept once and named by its digest.
  - What the conversation keeps grows with its turns and messages, never with the size of what a line names.

### The needs

Each need says where it lands and the scene steps that show it ([data/needs.json](data/needs.json); the review page draws each in full). None is an sfx-api operation.

| Need | Lands in | What | Shown at |
|---|---|---|---|
| `list-agent-conversations` | Catalogue, `GET /conversations` | The sidebar | Resilience, `elsewhere` |
| `read-agent-conversation` | Catalogue, `GET /conversations/{conversationId}` | A conversation whole, as the screen draws it | Resilience, `returned` |
| `follow-agent-conversations` | Catalogue, `GET /conversations/events` | One live stream, resumed after a drop | Pickup, `later`; Resilience, `lost`, `recovered`, `elsewhere` |
| `send-agent-message` | Catalogue, `POST /runs` | Send and Queue: a turn, a steer or a follow-up | Question, `ask`; Pickup, `ask`; Correction, `steer`, `taken`; Resilience, `queue`, `queued-ran` |
| `withdraw-agent-message` | Catalogue, `POST /runs` | A queued message taken back | Resilience, `queue` |
| `stop-agent-turn` | Catalogue, `POST /runs` | Requested, then confirmed at the next checkpoint | Resilience, `stop`, `stopped` |
| `resume-agent-turn` | Catalogue, `POST /runs` | The same turn carried on | Resilience, `resume` |
| `arrange-agent-conversation` | Catalogue, `POST /runs` | Rename, pin, archive, make a project and move a conversation into it | Repository, `new`; Project, `moved`; and the Workbench today (`src/views/workbench/menus.js`) |
| `keep-agent-attachment` | Catalogue, `POST /runs` | A file kept once, by digest | Dividend, `ask` |
| Conversations kept with the person | Identity database | Everything a conversation is, for every device | Resilience, `background`, `returned` |
| OV3 works the way the turn shows | OV3 | Steers and stops at checkpoints, resume, its words as it goes, its finish | Pickup, `failed`; Correction, `taken`; Resilience, `stopped`, `resume` |
| Each line pins its object | OV3 | Identity, revision and digest on every line | Pickup, `edit-open`, `later` |
| Destinations open at a place and hand back | The app | Circuit Maintenance at a beat, Run Analysis at a claim, and back | Blocked, `away`, `back`; Dividend, `circuit` |
| Each kernel's own observations | Catalogue (`verify`) | Each language's own result on every example | Pickup, `finished` |
| `read-code-into-circuit` | Catalogue, `POST /runs` | An attached file read into constructs, bound calls, a blueprint and SEJ | Node, `read`, `guard`; Python, `read`, `guard`; C#, `read`, `guard`; Java, `read`, `guard` |
| `run-code-on-examples` | Catalogue, `POST /runs` | The code run in its own language, sandboxed, on each example, kept under its digest | Node, `differs`, `same`; Python, `differs`, `same`; C#, `differs`, `same`; Java, `differs`, `same` |
| The code's own decimals | Catalogue (`decimal-arithmetic`, circuit maintenance's) | SEJ that keeps the code's own decimal figure, not a whole percent | Python, `msft`, `where` |
| A run told as it goes | OV3 | Each step said as it lands, from the run's own events, so the circuit lights as the turn tells it | Node, `admitted`, `ended`; Python, `ended`; C#, `admitted`, `ended`; Java, `admitted`, `ended` |
| Code in colour in every language shown | The app (`src/policy/learning-source.json`) | The profiles drafted in `data/languages.json` added to the app's editor policy as they are | Node, Python, C# and Java, `code`; C#, `sej`; Pickup, `later`; Blocked, `missing`; Repository, `files` |
| `read-repository-into-circuits` | Catalogue, `POST /runs` | A zip read with the profiles its build names: every way in, what two share, each construct by rule or by the model; for code whose functions become capabilities, the whole import graph and every function weighed by what it does | Repository, `read`, `entries`, `coverage`, `left`; Reuse, `read`, `graph`, `members` |
| `run-application-on-examples` | Catalogue, `POST /runs` | The repository run as its own application on every example: what it returned, raised, sent and wrote; and a codebase's own tests on its code and as replaced | Repository, `differs`, `test`, `same`; Reuse, `differs`, `ran`, `tests` |
| Reading profiles that learn | Catalogue | Profiles kept by revision; a model's reading that parity confirms becomes a rule | Repository, `learned`, `rule`, `same`; Reuse, `rule`, `same` |
| A circuit bound by reference, pinned | Catalogue (`author-capability`, circuit maintenance's) | A step binds another circuit of its group at a pinned revision, and runs it nested | Repository, `group`, `chip`, `learned`, `nested` |
| `sql-database-writer` | Catalogue | Runs an INSERT, UPDATE or DELETE and answers the rows it changed | Repository, `writer`, `ended` |
| A step that runs only when it is asked | Catalogue | A step whose request isn't composed answers SKIPPED and calls nothing | Repository, `same`, `ended` |
| Steps as one unit | Catalogue | `@Transactional`: the order's row and the reservation both or neither | Repository, `ended` |
| A run on a schedule | Catalogue | A run admitted on the cron and zone the circuit declares | Repository, `scheduled`; Project, `known`, `ordered` |
| Projects kept with the person | Identity database | Each project's name, colour, conversations, and its source and group by reference | Repository, `new`, `held`; Project, `moved`, `page`, `kept` |
| A capability with no provider | Catalogue (Circuit Maintenance's specification) | A capability whose every step is a transformation binds no provider | Reuse, `written`, `group` |
| The declared SEJ operators, in every kernel | Catalogue | Every kernel's evaluator answers the operators the design declares for text, instants, sorting, folds, fractions and a pinned capability run by reference, as the design's evaluator does | Reuse, `weighed`, `sej` |
| A capability run where the code runs | Catalogue | The module the replaced code imports: each declaration read once by its digest and run in the code's own process | Reuse, `diff`, `pins`, `tests` |
| The change goes where the code lives | OV3 | The replacement written into the repository it came from, with its tests passing, and written nowhere else | Reuse, `proposed`, `tests` |

The design also relies on six of circuit maintenance's needs, which are recorded there and not repeated here: author-capability, store-declaration, read-declaration, search-catalogue, verify and decimal-arithmetic.

## The checks

`scripts/check.mjs` holds the following, with no browser. A finding exits 1.

- Every contract compiles under its own `$id`, and every data file meets the contract it names with `$schema`.
- Every glyph the data and the code name is in the app's sprite.
- Everything referenced exists: the source pointers, the story's scenes, screens and acceptance steps, the needs' steps and shared needs, and circuit maintenance's beats.
- Every scene plays, and the view contract holds at each step.
  - Nothing reads `undefined` or `NaN`.
  - No line is drawn twice.
  - Nothing opens by itself.
- Leaving for a destination and coming back restores what was open, the anchor and the draft.
- Every conversation tells the same words with its details closed as with them open.
- The dividend replay leaves out nothing of circuit maintenance's session.
- The pickup run is AVAILABLE, and SHORT after the shelf correction.
- Each attached code file holds what its conversation says of it:
  - its blueprint holds circuit maintenance's specification contract and lays out with nothing found;
  - each call's bound capability is in the catalogue and is its step's provider;
  - each construct's words are on its lines, its part is in the drawn circuit, and its pointer is a node of the last SEJ;
  - what the code returned was observed of the file as it is now;
  - the example a difficulty names differs at its revision, and every example is the same at the last;
  - the live run is admitted, ends in success and is the same as the code;
  - a call bound to another circuit of the group names a use case of the same repository, one the catalogue lacks names a need, and every pin names a revision that exists.
- Code becomes circuits by one set of kinds: `transform.json`'s kinds are the program contract's, and each construct's part is one its kind becomes.
- Every profile's rules compile as the reader compiles them. A rounding rule names a shape, and a learned rule's example differs before the revision that taught it and agrees at it.
- Each repository is read as its programs say: its build holds its stack, each test an example names is the repository's, and each reading finds exactly the ways in its programs enter, at the profile revisions and with the pins its revision names. Each construct a rounding rule reads is that rule's shape in its SEJ, what the model read at one revision a rule reads at the next, and at the last revision nothing is left to the model. A test an example names is one as the profile reading its file says a test is named, and a function a program stands in for is one the reading weighs as a capability, found by its effects and its callers.
- A capability with no provider holds circuit maintenance's specification with none, and the need that asks the specification to take it is recorded (`pure-capability`). Every need an effect names is recorded. The SEJ operators the design declares are the ones `js/operators.js` answers; each a program uses carries the operands it requires, and a capability it runs by reference is a program at the revision its own revision pins.
- Each codebase whose functions capabilities stand in for: `js/replace.js` replaces each program's function once by a call of its capability, and the codebase's own tests ran on its files as they are, at the revisions and digests pinned now, every one passing on its code and with the capabilities standing in.
- `styles/blueprint.css` is what circuit maintenance's stylesheet makes now (`blueprint-css.mjs --check`).
- Every language is drawn in: the app's profiles it names are the app's, no drafted profile reuses an app id or another's extension, each grammar compiles with the app's lexer, and each attached file has a profile whose tokens give its text back exactly, in colour.
- Every line opens onto its object, three levels down, and every block of code and JSON value drawn there is in colour, in a language a profile declares. A `<pre>` that names no language is a finding.
- The rendered observations match those pinned in [data/observed.json](data/observed.json). `--write` re-pins them when the screens change on purpose.

`scripts/look.mjs` is the walk the owner's eye judges, using the browser's own mouse and keys. It covers:

- the review page;
- a new conversation;
- the pickup request followed in real time, in which the opened edit must not move while lines arrive;
- a reload;
- a phone's width and its drawer;
- Run Analysis and back;
- a scene playing;
- every step of a scene (`beats-<scene>`);
- each screen the review page shows of a scene, scrolled as the review page scrolls it (`screens-<scene>`).

## How it is built

- **One state and one reducer.** `step(S, cmd, D)` returns the next state, `view(S, D)` returns the page's HTML, and the page is morphed in place with circuit maintenance's `morph` (`js/app.js`). Commands are data on the element that carries them (`data-t`, `data-cmd`). The keys are data too ([data/keys.json](data/keys.json)), each with the state it applies in.
- **The stream.** A turn's lines carry the second they arrive at, and a running turn has an elapsed time and a cursor (`js/stream.js`):
  - A stop is requested, then confirmed at the next checkpoint.
  - A steer is acknowledged at the next checkpoint, and the turn takes its corrected branch.
  - A queued message starts when the running turn ends.
  - With the connection down the cursor holds, and reconnecting says how many lines came back.
- **Inspection.** A line opens one level at a time onto its object at the revision its turn pinned. Only the levels the person opens are drawn (`js/inspect.js`).
- **Words, glyphs and look are data** ([data/surface.json](data/surface.json), [data/look.json](data/look.json)). An outcome's glyph and tone come from its subject.
- **The contracts are drafts** in [contracts](contracts). Each has the `$id` `https://www.sidefx.io/designs/coding-agent/<name>.draft.json`.

## Files

| Path | What it holds |
|---|---|
| `index.html`, `js/review.js` | The review page: the scenes, the screens replayed at their steps, the acceptance, the needs, what is real |
| `prototype.html`, `js/prototype.js` | The conversation, live: the clock, the keys, local storage, export |
| `js/app.js`, `js/stream.js`, `js/inspect.js`, `js/sej.js` | The state, the stream, inspection, and SEJ traces and diffs over circuit maintenance's evaluator |
| `js/operators.js` | The SEJ operators the design declares, registered with circuit maintenance's evaluator by its `declare`, the capability operator among them |
| `js/program.js` | An attached code file: its code, constructs, calls, SEJ beside the code, the circuit drawn and lit, the code beside the circuit, and the live run |
| `js/syntax.js` | Code in colour: the app's editor lexer over each language's profile, laid out in lines as the editor lays them out; a field that takes code, in colour as it's typed (`editOf`); colour inside a page's own frame (`paintOf`) |
| `js/reading.js` | The one reader: a repository read with its profiles' rules into ways in, shared members, the call graph and each construct by rule or by the model |
| `js/repo.js`, `js/group.js` | What a line about a repository opens onto (the repository, its ways in, coverage, the group, a rule, the checks), and the circuit group drawn as the estate view draws chips |
| `js/reuse.js`, `js/replace.js` | What a line about code whose functions become capabilities opens onto (the import graph, every function weighed, the replacement, the codebase's own tests), and the replacement itself, from the profile's templates |
| `js/scene.js`, `js/player.js` | The scene replay and the player |
| `data/` | The words, look, keys, story, needs, sources, languages, conversations, subjects, scenes and pinned observations; `data/identity`, the conversation package as read; `data/programs` and `data/code`, the attached code files, the warehouse service and the live circuit's copy; `data/repos`, each repository and its revisions; `data/transform.json` and `data/profiles`, how code becomes circuits and the rules that read it; `data/code-runs.json`, what each returned in its own language or application; `data/features`, each program's feature spec as its feature file |
| `contracts/` | The eighteen draft contracts |
| `scripts/` | `serve.mjs`, `bundle.mjs`, `check.mjs`, `look.mjs`, `conversation-read.mjs`, `programs.mjs`, `program-try.mjs`, `code-run.mjs` and its harnesses in `code/` (Spring Boot's in `code/spring`), `repo-zip.mjs`, `blueprint-css.mjs` |
| `styles/coding-agent.css` | The design's styles over the Workbench's own |
| `styles/blueprint.css` | Circuit Maintenance's circuit and estate styles, made by `blueprint-css.mjs` and scoped to the drawing |
