# Transform a repository into scenario circuits

Software of any kind is built from a new SEJ project, the SideFX agent included. The agent transforms the whole repository into canonical features and executable scenario circuits. The engineer verifies the flow, publishes to cloud storage and executes the circuits through their bound kernels. Execute accepts project input, a working copy of a computational fixture or the entire integrated circuit’s fixture set. The engineer sees the application or terminal respond as the calls happen. Debug traces unexpected results to source and verifies a fix on a separate revision.

## The engineer’s experience contract

**The experience is the first upstream contract.** [Scenario-Driven Architecture](../../docs/scenario-driven-architecture.md#the-law) governs this design. The owner stated the engineer’s goal on 2026-12-22.

> As an engineer, I want my AI agent to successfully transform an entire repository of code to canonical features, monotonic scenario circuits, with an upstream-to-downstream-consumer flow that is formally verifiable with computational fixtures. There should be very little friction in this process. I shouldn't see all these unresolved steps and meaningless circuits.

**When sources disagree, follow the engineer’s goal.** The [experience contract](data/experience-contract.json) expresses it for this service. Every scene, consumer contract, implementation, fixture and integration plan must trace to it. Correct any conflicting instruction, including one in this README. Earlier designs, measurements and working code are evidence of what existed. They cannot narrow the goal, add a task for the engineer or justify a missing outcome.

**The first screen starts with code.** In Project code, the engineer selects a repository and revision and asks the SideFX agent to transform it. The agent discovers behavior, tests competing explanations and repairs gaps. The engineer can follow any result back to the code without classifying functions, wiring circuits or working through a queue of unresolved steps.

The [owner’s original statement](experience-contract/owner's%20original%20statement.md) puts the engineer’s experience first. The [review](experience-contract/review.md#1-the-complete-contractual-hierarchy) traces it down to physical effects and back. The [adopted rules](experience-contract/README.md#apply-the-same-rule-at-every-entry) apply to the design, the agent and the code it modernizes.

The nine scenes describe one service, `repository-transformation`. The engineer’s goals have distinct canonical features named `build-software.v1`, `arrange-workspace.v1`, `prove-capability-end-to-end.v1`, `edit-circuit-in-language.v1`, `transform-repository.v1`, `verify-repository.v1`, `publish-repository.v1`, `execute-scenario-circuit.v1` and `debug-scenario-circuit.v1`. Each scene starts from its own request and ends on its own outcome: Build on `software-build-result.v1`, Arrange on `workspace-layout-result.v1`, Prove on `end-to-end-proof-result.v1`, Edit on `circuit-language-edit-result.v1`, Transform on `repository-transformation-result.v1`, Verify on `scenario-verification.v1`, Publish on `published-scenarios.v1`, Execute on `scenario-execution-result.v1` and Debug on `scenario-debug-result.v1`. The features discovered in the repository describe what their own consumers need.

## The scenes

[Build](#build) comes first, because the agent that transforms is software and all software is built the same way. [Arrange](#arrange) starts where Build ends: every window of the workspace is the engineer's to arrange, in every scene. [Prove](#prove) builds a backend capability and a frontend capability that calls it, and proves both on every kernel and in every language, end to end, on real runs. [Edit](#edit) lets the engineer read and change the proven circuit's expressions in a language they already use. Then start with [Transform](#1-transform), then [Verify](#2-verify), [Publish](#3-publish) and [Execute](#4-execute). [Debug](#5-debug) is available when verification or execution exposes an issue. It can start before publication. Feature, scenario, revision, fixture and invocation identities connect the work.

### Build

[Read how software is built from a new SEJ project, tested and debugged](data/features/build-software.v1.feature).

The engineer builds software of any kind from a new SEJ project: a CLI, a UI, an API or an agent. An agent is software, so the agent that does Transform is built the same way. The example builds that agent ([`data/build.json`](data/build.json)). Nothing in the feature or the code is written for the example. No model writes any of it: the engineer writes the feature, the open SEJ, the fixtures' names and the conditions, and every tool that helps works by rule. Build's dock is an inspector, with no agent in it. Every source it shows is in colour: the Gherkin as it's typed, and the SEJ, the fixtures and the conditions.

1. **Start a project.** Name it and choose how its user reaches it. It opens empty, holding only its manifest.
2. **Write the canonical feature first.** The engineer types it in the project editor, painted in colour as it's typed. The Gherkin compiler checks every keystroke and refuses the feature at the first line it can't read: a table row not closed or short of its table's cells, or a scenario naming a provider no row declares. Each time the feature compiles, the compiler writes its circuit in SEJ: a step for each provider row, an outcome for each it declares, and every expression it can't settle marked open.
3. **Bind and complete, by rule.** The binder binds every provider by its port in one press. The project editor completes each open request field from the bound ports' contracts: the value a port's request fixes, else the earlier answer of its name, by digest. The engineer accepts each completion and types each outcome's condition in SEJ. Each step's change shows as SEJ before and after, and the circuit view draws the circuit from that SEJ, with the kernel above each provider. Pressing a step shows its SEJ beside its piece of the feature.
4. **Change the feature, and the SEJ follows.** A scenario that names a provider before its row exists is refused at that line, and the SEJ stays as it last compiled. Writing the row compiles the feature again. The SEJ is updated in place: the new step is added, bound by the same rule and left open, and every expression already written is kept. The engineer accepts the new completions, and the feature and its SEJ stay in sync. They never drift, and the design's check holds that at every step.
5. **Cover every input.** Once each outcome has its condition, the coverage verifier tries every condition at the boundary values its inputs' contracts admit and names any input no outcome reaches ([`circuit-coverage.v1`](contracts/flow/circuit-coverage.v1.draft.schema.json), by [`js/coverage.js`](../circuit-maintenance/js/coverage.js), no model). In the example, no choice open with steps left unplaced reaches nothing. The engineer settles it in the feature: an `UNTRANSFORMED` outcome with its scenario, laid out again by Format document. The compiler adds the outcome to the SEJ with its condition open, the engineer writes it, and every input reaches one outcome.
6. **Test and debug.** The fixture generator writes a fixture for every path to an outcome ([`fixture-generation.v1`](contracts/flow/fixture-generation.v1.draft.schema.json), by [`js/paths.js`](../circuit-maintenance/js/paths.js), no model). It tries each value a decision reads at its boundaries on the answers the providers recorded on the project's own input ([`data/build/recorded.json`](data/build/recorded.json)), every other answer as recorded, and keeps the run nearest each path's boundaries. The engineer names each one before it's kept. Only the providers' answers are mocked, and the scenario runner runs each fixture through its kernels. A fixture a contract catches is a failure to repair, never a pass. Debug it to where it was caught, with its request beside the contract. The editor offers the completion for the field that contract requires; accepted, it repairs the SEJ and every fixture reruns. A conditional breakpoint the engineer types pauses only in the fixtures where the kernel finds it true.
7. **Assemble and run.** Only when every fixture holds and every input reaches an outcome on the same digests does the assembler write the entry the interface declares and the manifest, every file by its digest. The built software then runs on the project's own input.

**Build ends with `BUILT` only when every fixture holds, every input reaches an outcome and the manifest is written.** Otherwise it answers `UNBUILT`, naming the feature, fixture, step and side that failed. What was built stays built: a change after it, a refused feature among them, leaves the kept manifest as it was, and the result answers `UNBUILT` with side `changed`, naming that manifest as `kept`, until the project is assembled again. The example's fixtures are the fixture generator's on the answers Transform's first turn recorded, each document by its digest; [`scripts/generate-fixtures.mjs`](scripts/generate-fixtures.mjs) writes them and the design's check holds them to the generator. Transform's result names the agent it ran by the digest of the manifest Build wrote. [`scripts/build-examples.mjs`](scripts/build-examples.mjs) writes the Build contracts' examples by playing the scene to its end, and the design's check holds every tie.

The owner, 2026-12-22: “The only way for the "Transform" feature can be developed is via the "Build" process. So we're missing a "Build" process where we can "build" an app (e.g., CLI, UI, API, etc.) via a "new" SEJ project. In fact, the agent that will be used to do the "Transform" needs to built.” And: “This is a "Build" feature. A transformation-agent is a bespoke feature that we're using for the example.” And: “We build software. An agent is software.” And: “the build process involves testing and debugging”.

The owner, 2026-12-23: “we are not using inference (build agent) in this build process. We want to demonstrate how an engineer can build a transformation agent from scratch. Make sure .feature gherkin has colour in the editor. All source should have colour.” And: “The first thing you need to do is update the canonical feature”. And: “we need a gherkin compiler as a provider to validate the gherkin, and autogenerate the SEJ scaffold. We need scenarios for the engineer updating the gherkin and seeing the SEJ auto-magically updating and staying in sync (no drift).” And: “that "Project code agent" should not be visible in the build scene”. And, on the deterministic providers to add: “Let's spin up some agents to see what other deterministic providers we can implement in the IDE that will facilitate and automate the engineer's build process!” Then: “yes, start with the fixture generator and adapter generator”.

### Arrange

[Read how the engineer arranges the windows of the workspace](data/features/arrange-workspace.v1.feature).

Every window of Project code is the engineer's to arrange, as Visual Studio Professional arranges its windows, so no tool or source is crowded out and any source can have the whole view. The windows are the Explorer, the project editor's sources, the circuit view, SEJ changes, the Scenario run, the Inspector, the project view and the application. Circuit maintenance's one layout engine ([`js/windows.js`](../circuit-maintenance/js/windows.js), contract [`windows`](../circuit-maintenance/contracts/windows.draft.schema.json)) lays them out from [`data/windows.json`](data/windows.json). Building, editing code and the assembly each keep an arrangement of their own, and the view decides nothing about where a window stands. Each mode's first arrangement folds the Explorer and the Inspector (the agent, outside Build) to their edges (see [the code and the circuit](#the-code-and-the-circuit)). Arrange starts from them folded too, and its first steps slide each out, fold it again and pin it open, as its feature's scenarios say.

1. **Dock, tab and hide.** Drag a window's tab and the dock guides show. Drop it on an edge guide to dock it there, or on a group's centre guide to tab it into that group. Hide a window and pick it again in the Window menu, which lists every window.
2. **Split, flip and resize.** Drag the sash between two parts, or move it with the arrow keys. Flip a split from across to down. Fold a tool window to its edge (Auto hide) and slide it out when it's needed. Open a source in a new vertical document group, and the feature and its SEJ stand side by side, each in colour.
3. **Float and maximize.** Drag a tab anywhere but a guide to float it, then drag it by its title or size it by its corner. Shift+Alt+Enter maximizes the active window and restores it.
4. **Save, reset and apply layouts.** Save window layout keeps the arrangement under a name. The layout keeper keeps it by the digest of the arrangement, never a file or a project's digest. Reset window layout returns the mode to its first arrangement, and Ctrl+Alt+1 applies the saved one exactly.

Each part of a split is drawn no smaller than its windows' least size, and the design's check holds that no window stands under its least size at any step. Every arrangement is held to the contract's `$defs/arrangement`. Arrange ends with `ARRANGED`, every window placed and the layout kept, else `UNARRANGED` naming the window that failed. Outside the scene, the engineer's arrangement is kept in the browser and restored on the next visit.

The owner, 2026-12-23: “As an engineer, I want to control my views in the project editor and IDE so that my software tools and panels are not crowded and I can focus on any source I want at any given time. I want the ability to resize split views, change the orientation of windows and panels just like I'm used to in Visual Studio Profressional. As an engineer, I don't want to be limited to some fixed view of my project windows.”

### Prove

[Read how the engineer proves a capability end to end on every kernel](data/features/prove-capability-end-to-end.v1.feature).

The engineer builds a backend capability that reads and writes a SQLite database ([`data/projects/shop.json`](data/projects/shop.json), place-order) and a frontend capability that calls it ([`data/projects/shop-web.json`](data/projects/shop-web.json), the order page). Both are proven on Node, Java, C# and Python. Every count the scene shows is a real run, recorded by digest in [`data/prove/proof.json`](data/prove/proof.json) by [`scripts/prove/prove.mjs`](scripts/prove/prove.mjs). The page and the proof read the same project data.

1. **Admit.** Each kernel's own SEJ program contract (scenario-driven-architecture's) admits the circuit as one program before anything runs. An operator the profile leaves out, `trim` under `sej-pure.v3`, is refused at its pointer on all four kernels.
2. **Generate the database calls.** The engineer writes each call once, as a query in the port's recipe ([`data/projects/shop/recipe.json`](data/projects/shop/recipe.json), [`adapter-recipe.v1`](contracts/flow/adapter-recipe.v1.draft.schema.json)). The adapter generator ([`js/adapter.js`](../circuit-maintenance/js/adapter.js), no model) writes the port in every kernel's language from the recipe, the port's contracts, the database's schema and each language's adapter rules ([`data/adapters`](data/adapters)). Every line is credited to the rule that wrote it, at the rules' revision. Nobody hand-writes an adapter, and a new language is new rules.
3. **Generate the fixtures from real runs.** The fixture generator reads the seed database through the recipe and runs every boundary input for real on the backend's kernel, each against a fresh database. It keeps a fixture for every path, the run nearest its boundaries with every answer it recorded, for the engineer to name. The proof fails on a path with no fixture or a fixture no run produced.
4. **Run every kernel.** Every fixture runs on each kernel's `TransformationProgram`, each provider call on that language's own implementation, each run on a fresh copy of the database. Nothing is mocked.
5. **Compare and repair.** The kernel comparer compares outcome, answer, step values and rows. Before its repair Java's adapter rules read a missing limit as `0` where the others read `null`, and the comparer names `/steps/item/answer/limit`. The repair is a revision of that rule ([`data/projects/shop/repair.json`](data/projects/shop/repair.json)), never an edit to a file: the adapter generator writes the Java adapter again, and the fixture reruns on every kernel.
6. **Prove projectability by running it.** The circuit is projected into each language, compiled (Java `-Xlint:all -Werror`, C# warnings as errors) and run natively on the same fixtures and implementations. It must agree with its kernel on outcome, answer and rows, and every expression must read back to its SEJ. A projection that only compiles proves nothing.
7. **Run end to end.** The frontend's fixtures run with their providers mocked, then for real: its call to the backend on each kernel against a fresh database, its page provider real, and every mocked answer equal to what the real run answered.

Prove ends `PROVEN` only when every kernel agrees on every fixture, every projection agrees with its kernel and every end-to-end case is the same on every kernel. The design's bundle refuses a proof whose inputs changed since it ran, so a change to a project, a profile or the engine is proven again before the page shows it. The Edit scene's drafts are run too: each one's SEJ in every language beside its kernel, and its text as typed, compiled and run natively, so the projection verifier is held to what the language really answers. That run found the Node profile writing SEJ's truncating divide as JavaScript's exact `/`; it now writes `Math.trunc(a / b)`, and Python writes `int(a / b)`.

The owner, 2026-12-23: “As an engineer, I want to prove that my backend capability (e.g., database (sqllite) access) will run in all supporting languages.” And: “The engineer needs to be able to build a frontend capability and a backend capability, and then execute end-to-end.” And: “projectability needs to be proven. No BS”. And: “yes, start with the fixture generator and adapter generator”.

### Edit

[Read how the engineer edits a circuit expression in its language](data/features/edit-circuit-in-language.v1.feature).

The engineer reads the place-order circuit Prove proved in Node, Java, C# or Python and edits one expression there. The SEJ stays the source of truth: nothing changes until every fixture holds and both evaluations agree on the current revision.

1. **A language is a profile.** Each language is data under circuit maintenance's [`language-profile`](../circuit-maintenance/contracts/language-profile.draft.schema.json) contract ([`node`](data/languages/node.json), [`java`](data/languages/java.json), [`csharp`](data/languages/csharp.json), [`python`](data/languages/python.json)). Its forms both write SEJ as source and read source back into SEJ, by one engine ([`js/expression.js`](../circuit-maintenance/js/expression.js)). A new language adds a profile and no code.
2. **Read it.** Select a part of the circuit and the language projector writes the whole circuit in the language picked, the selected expression's range highlighted. Press any expression in the source to select its SEJ pointer. Breakpoints replay a fixture with the answers its providers recorded, each beside the expression that reads it.
3. **Draft it apart.** Edit opens the expression as a draft. The expression reader reads it back into one SEJ edit, shown before and after in SEJ changes. Text that reads back to the same SEJ is unchanged. A call outside the profile, a step the feature doesn't declare, a type or a chained comparison is refused at its range, and an undeclared step opens the feature to declare it first.
4. **Prove it.** The scenario runner replays the candidate on every fixture with the recorded answers. A request no recording answers fails, and so does a run that reaches no outcome, where each outcome's tested value shows. The projection verifier works the expression out by the language's own rules beside SEJ and names the first pointer where they differ, comparing only what a run evaluates: Java's `1.2` against SEJ's integer `1`, where `* 1.0` makes Java divide as a double and SEJ reads `1.0` as the integer it is. The proof runs that draft natively, and it parts from the kernel on the same fixture.
5. **Apply it.** The edit applier applies an accepted change only when its verification holds on the revision it started from. Otherwise it refuses, naming the failing fixture and pointer, or both revision digests when the revision moved on. On `APPLIED` every open language view is rewritten from the new SEJ. A discarded draft leaves it `UNCHANGED`.

### 1. Transform

[Read how the agent accounts for repository behavior and produces connected files](data/features/transform-repository.v1.feature).

The agent reads the code into SEJ and inventories public behavior and effects. It identifies who needs each result, the preconditions, the responsibility and the independently testable outcome. A thousand-line method might yield thirty scenarios. One scenario might cross several files. The responsibilities determine the count. A helper stays visible beneath the operation it serves.

A **monotonic scenario circuit** moves forward from its input through one event and its provider calls. Each invocation reaches exactly one of the scenario’s declared outcomes. Each connection shows who supplies a value, which operation consumes it and under what condition. The path ends at a downstream consumer, a declared external boundary or a terminal effect.

The editor opens the executable project. The Explorer sidebar keeps the imported code and transformed files together. Assembly shows how the same scenarios connect. The agent works out the bindings, including behavior that starts without a button press. When a declaration is missing, the [inference model must select and justify a default](#how-the-model-selects-a-default). Only a business choice that evidence cannot settle comes back to the engineer, once, with both consequences. The agent keeps that choice while the evidence holds.

**Transform is complete when every behavior and every step has a traceable responsibility and every resulting circuit can run through its bound kernels.** A diagram without executable SEJ or a provider without a kernel leaves the work incomplete. The same holds for sampled code, hidden gaps and unclaimed steps.

### 2. Verify

[Read how the engineer checks the transformed revision against fixtures and original source](data/features/verify-repository.v1.feature).

The [verification scopes](experience-contract/review.md#4-formal-verification-becomes-compositional) connect an individual calculation to the engineer’s goal.

| Scope | What the fixtures and comparisons must establish |
|---|---|
| Provider | The result satisfies the contract of the operation that called it. |
| Scenario | The actual outcome and its effects meet the scenario’s postconditions. |
| Connection | The upstream result supplies the downstream input under the declared condition. |
| Composition | The combined paths fulfill the parent obligation, preserve call order and repeated checks, and prevent forbidden effects. |
| Modernization | The agent compares the original and reconstructed behavior and records any authorized difference. |
| Experience | The consumer receives the promised result, including the correct durable state and message. |

**Verify is complete when all required fixtures reach their declared outcomes and the handoffs hold.** The agent checks normal, refused, uncertain, interrupted and concurrent paths where they apply. Only provider answers may be mocked. The kernel executes each case. A missed outcome, an unanswered call or a run stopped by a contract check fails verification. The agent shows the counterexample on the circuit, repairs the problem within its authority and reruns the affected scenarios and their consumers. A failing revision cannot be published.

Evidence follows the same revision, feature and scenario identities back to the engineer’s goal. A passing fixture establishes its case. Exhaustive exploration covers its stated bounds. A formal claim states the property, assumptions, domain, method and evidence. Matching legacy behavior alone cannot establish that the intended experience was delivered.

#### Review a circuit against the original code

The [Verify feature](data/features/verify-repository.v1.feature) requires a link from any selected circuit component to its original implementation. The drawing project demonstrates the rule with the **Dropped on a group** fixture. Select a component on the transformed circuit. The circuit stays on that case, the selection lights up and the dock shows the matching code. The engineer can open the lines on GitHub or copy a link to use in the team’s code review. Each link pins the repository, commit, file and line range.

| Selection | What the team can check |
|---|---|
| Pointer input | The code records the pointer ID and captures the pointer at lines 98–103. |
| Page provider | Five functions support the drag. Each has its own source range and review link. |
| Grouped outcome | Lines 160–162 show the item being added to the group. |
| Drop operation | Lines 147–170 show the entire function beside the grouped result. |

These examples use the imported page adapter. The [project record](data/project.json) distinguishes the project path `src/main.js` from its source in `sfx-platform`, `tools/frontend-kernel/page/editor/main.js`. The [source ranges](data/source-review.json) narrow the imported functions to the statements behind individual inputs and outcomes. Where several functions contribute, show all their locations. When a recorded edit traces to a specific original range, label that range **Original revision** and distinguish it from the working change. If the binding and edit history cannot establish the source, report the range as unavailable. Never point at an unrelated line or the latest branch. A source link helps a reviewer inspect the implementation. The fixtures still determine the verification result.

### 3. Publish

[Read which files and evidence must be present before publication](data/features/publish-repository.v1.feature).

The engineer’s approval covers the pattern across the verified features. The [API capability catalogue](../../docs/authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores) composes the declarations. The estate stores them as given. The published result identifies the revision, features and circuits by digest, with [references to the evidence](../../docs/composition-by-reference.md).

**Publish is complete when the stored features and circuits can be retrieved for the verified revision and their digests match.** Approval or a successful write response alone cannot establish that result. The agent handles the check.

When code moves, the agent follows each binding by content, transforms the new revision and verifies it again. If the meaning and circuit content are unchanged, publication stores only the new binding. Changes to behavior reopen the affected claims through all their consumers. Prior evidence stays attached to its original revision.

### 4. Execute

[Read how to run a circuit from its file and observe the application](data/features/execute-scenario-circuit.v1.feature).

SideFX resolves the selected feature, scenario and circuit by identity and digest. Project mode uses the engineer’s input or current project state and calls the bound providers directly. Fixture mode starts from an isolated working copy of the declared inputs and external answers. Both modes run the integrated circuit through the kernels named by its bindings. Internal providers actually consume their callers’ requests and return their results. Only the declared external boundaries can supply controlled answers in a fixture.

- **Run one fixture.** Select a case to see its initial input, expected outcome, actual result, provider visits and application output together.
- **Try an edge case.** Edit an input or external answer. Each valid change runs immediately. Replace the path and output together, ignoring late events from earlier inputs. Show the failing constraint and clear the previous result on invalid input. Reset restores the original data and runs it again.
- **Run all fixtures.** Start once at the integrated circuit’s entry point. Include the active working copy and start every other case from its original data. Isolate cases from one another and from the project. Follow every reached call, including repeated visits and returns. A guard can prevent downstream work. An expected refusal matches only when the forbidden effects are absent.
- **Inspect any result.** Keep the expected and observed outcomes and effects for every case. A difference stays visible as the remaining fixtures run. Selecting a result reopens its input, application state or terminal output and path. Editing a completed case starts a new trial. No trial overwrites the verified fixture, the project, the publication or verification evidence.

**Execute is complete when the declared outcome reaches the consumer and the engineer can inspect that invocation’s output.** The [Execute feature](data/features/execute-scenario-circuit.v1.feature) applies to any transformed project. The [output contract](contracts/run-output.draft.schema.json) links the displayed result to the same revision, input, circuit, run and responsible visits.

| Interface declared by the project | Evidence the engineer sees beside the circuit |
|---|---|
| Application | The project’s rendered frames as inputs, selections, state changes, refusals and errors occur, synchronized with the active visit. Keep the final state available for inspection. |
| Command line | The invoked command, standard output and standard error as separate literal streams as they arrive, followed by exit status. An empty stream stays distinguishable from a missing stream. |

Inspecting a provider preserves the output. Selecting another run replaces the circuit evidence and output together. Show which downstream effects a refusal prevented. A declared refusal or failure is a result the user can receive. Missing or unrelated output leaves the execution unconfirmed, as does a missing binding, an unanswered call or a stopped run.

Verify establishes whether a revision meets its obligations. Execute lets the engineer experiment with that published revision and see what each invocation does. A previous verdict, recorded trace or publication alone cannot establish a fresh run.

### 5. Debug

[Read how to trace an unexpected result, edit the SEJ and test the repair](data/features/debug-scenario-circuit.v1.feature).

The [Debug feature](data/features/debug-scenario-circuit.v1.feature) owns reproduction, diagnosis, repair and regression checking. A refusal that matches its contract is an expected outcome. An observed difference is evidence to investigate.

1. **Reproduce.** Pin the failing revision and circuit by digest. Keep the input, external answers, expected result and observed effects. Replay the same case through the bound kernels in isolation.
2. **Find the first difference.** Follow the first incorrect effect to the responsible operation, provider and binding. Link the original code at its imported commit. Distinguish that source from any local change.
3. **Step through the failure.** Set a breakpoint on the operation and give it a condition in SEJ. The editor checks that the condition reads only the circuit’s inputs and earlier steps. Debug every fixture: the kernel evaluates the condition on each fixture’s scope, runs on where it’s false and pauses where it holds. Run to the cursor, then step. The application stands beside the paused step as its user sees it, and each step changes it.
4. **Review the fix.** Show why the proposed edit addresses the cause, the exact before and after code and the affected consumers. Apply the reviewed change to a separate working revision. Preserve the original fixture, expected outcome, failure and publication.
5. **Prove the repair.** Repeat the unchanged case and compare both actual results with the original expectation. Recheck the affected responsibilities, their downstream consumers and the regression set. Keep the evidence under the new revision.

**Debug ends with `FIX_VERIFIED` only when the original failure is resolved and all required checks hold.** Otherwise keep `ISSUE_OPEN`, identify the missing or failing evidence and block publication. The engineer can return to the existing Publish flow once the repair is verified. Applying a change grants no approval to publish.

## The code and the circuit

An engineer works in two things: the code and the circuit. The code is the feature's Gherkin, which governs what is built, its SEJ, and that SEJ written in a language the engineer reads. The circuit is the scenario circuit in focus, drawn from that SEJ and in step with it. Every pane of Project code holds one of them, whole, and nothing else.

**Every component acts.** Nothing on a pane only reports: no tiles, no header cards, no rows of chips, no popup text. What the engineer needs to know is read off the work itself, the circuit lit by the run and the code marked where it was caught.

**Every action is a deterministic provider's, run where the work is, its result landing in the code and the circuit.**

- The fixtures stand in the circuit's Given. The head runs them all through the scenario runner, and each fixture runs from where it stands. Each is lit by what it reached, held or caught, and the one driving the run lit on the circuit is marked.
- With a breakpoint held in a language view, a fixture pressed on the circuit is replayed to it.
- A pane's toolbar holds its providers' commands, flat and keyed, as an IDE's tool window does: bind, generate the fixtures, cover every input, debug the fixture in focus when it's caught, assemble, run, and the languages the circuit is written in. Each stands only where it applies. The camera's controls end the toolbar.
- The Gherkin compiler answers at every keystroke. A line it refuses stands under the editor as an IDE puts a problem; a feature it compiles needs nothing said, its SEJ updated in step.
- What a run answers in an editor's pane is a list of results, each row opening its record in the Inspector.

**The assembly's views hold to the same rule.** Transform, Verify, Publish, Execute and Debug work in the same panes:

- The project view is a toolbar and the circuit. On the assembly the toolbar holds the command the project calls for (Transform, Verify, Publish or Execute), the wording, the revisions landed and the runs recorded. On a chip its first row is the path down from the assembly (OA2 to OA5) and its second holds the chip's actions with their resolutions, the candidates, the acts the resolution calls for, a call to follow and the six facets. Each case the chip's evidence names stands in its circuit's Given as a fixture. The head runs them all, and each runs from where it stands, lit once run. A tie stands on the drawing as its number, at its ends.
- Rules is the resolver's circuit with its fixtures in its Given, run from there.
- What the project's state counts stands in a status line under the view, as an IDE's status bar: revision, discovered, resolved, steps accounted for, fixtures holding, published and the binding. Each item, pressed, opens its record.

**Tool windows auto-hide.** The Explorer and the Inspector (the agent, outside Build) fold to their edges, and each slides out on its own when a step has something for it, folding again when the work moves on, as an auto-hidden window does in Visual Studio. It slides out beside the work, back in the room it folded from, the other windows giving way, so it never covers the code, the circuit or the Scenario run the step is showing. Arrange's first chapter plays each decision as a scenario of its feature: the Inspector slides out for a record, folds again when the part is pressed again, the Explorer slides out to reveal a path, and both are pinned open; Reset brings the folded default back. The Explorer slides out when a press reveals a path in it. The Inspector slides out when a press opens a record or the agent speaks. A part inside a folded window is reached as a person reaches it: its tab pressed, the window slid out. Pinned, a window stands where it is put.

**The step's evidence is the Scenario run.** A window under the work in every mode shows the step's scenario as Gherkin, in the editor's colours. Before the action lands it shows the scenario as written. After it lands, under each clause, a data table holds what the screen shows for that clause, with each provider named where it acts. The Inspector holds only the record behind what is pressed: a line naming it and where it came from, the record in colour, and the process that made it.

The owner, 2026-12-23: “This application is still being presented like a basic consumer application. An engineer does not want to see a bunch of components. An engineer wants to work directly with the "code" and the "circuit", period.” And: “Fixtures need to be available and accessible via the circuit.” And: “engineers don't want informational components, they want actionable components.” And: “our deterministic providers in every scenario must facilitate actionable execution with aligned automation.” And: “the explorer and inspector can auto-hide themselves. They don't need to be visible through the entire scene(s).”

## Work in the transformed project

Start every change in the [canonical feature files](data/features). They define the observable behavior, the providers responsible for it and the captions. Change the scenarios first, then update the contract projection, scene actions, visible evidence and checks together. A caption alone cannot establish that a scenario works.

**Explorer is a collapsible sidebar.** It opens with the original repository at its imported commit. After Transform, the Explorer keeps that code read-only alongside the project that will be published. **SEJ is the executable source of truth after transformation.** The feature still defines the required behavior. The original implementation remains available as evidence.

The Explorer stands folded at its edge beside the active file, source comparison, Assembly, Rules, application output and debugger, and slides out when a step reveals a path in it. Selecting a circuit in Assembly slides it out, expands the circuit's folder and highlights its SEJ file without opening an editor over the diagram. The assembly root points to `project.json`. Calls and returns follow the corresponding files. Selecting a file in the tree opens its editor tab. Rules keeps the project selection.

Use the sidebar icon at the top left or Ctrl+B to hide or restore Explorer. The circuit gets the available width. Continue navigating while the sidebar is hidden. Opening it again reveals the current selection. Hiding a folder or the entire sidebar preserves the open tabs, working edits, active fixture and paused stack.

| In the Explorer | What the engineer can inspect |
| --- | --- |
| Original repository | The pinned source and separately identified source references. Compare source opens the corresponding original lines beside the selected SEJ operation. |
| `features/` | The canonical Gherkin linked from the selected circuit. |
| `circuits/` | One `.sej.json` file per scenario circuit. Expand the active file’s declared calls, open a callee and return through a caller. Two calls to the same file remain distinct. |
| `bindings/` | Executable provider definitions shared by the operations that use them. A binding supports a responsibility and does not introduce another scenario. |
| `fixtures/` | Inputs, expectations and case identities for the circuit. Use Execute to vary the data in isolation. |
| `project.json` | The publication manifest with paths and content digests. It links each circuit to its feature, fixtures and calls. The imported repository stays outside this set. |

**Edit and run.** Open an SEJ tab and use IntelliSense or Ctrl+Space. The suggestion identifies its basis in the schema, provider declaration or original source. Accept with Enter or Tab. A working edit invalidates the previous result. Ctrl+S saves the draft in this session. Run fixture evaluates the current circuit against the selected case. A passing case alone cannot approve a revision for publication.

**Step through a fixture.** Debug file or F5 pauses on the first executed operation. F11 enters a declared call, F10 advances past an operation and Shift+F11 returns to the caller. F5 continues. The highlighted step, active line, stack, input, provider and returned value follow the same invocation. Each return resumes after the call, even when the same file is invoked again.

**Breakpoints, conditions and the cursor.** Press the gutter beside a step, or F9 on its line, to set a breakpoint. The Breakpoints list under the editor edits each one’s condition and removes it. A condition is an SEJ expression of the kernel’s operators, painted as JSON as it’s typed. It can be kept only when every operator is the kernel’s and it reads only the circuit’s given and the steps before its own. Debug every fixture runs each case in turn and pauses only where the kernel finds the condition true. It lists the cases it passed, with the condition’s value. While paused, pressing a step in the flow, or Ctrl+F10 on its line, sets the cursor, and Run to cursor runs on to it. A breakpoint is never part of an SEJ file or its digest.

**The application beside the step.** While paused, the application stands beside the editor as its user sees it after the last operation that ran: a UI project’s screen, or a CLI project’s terminal. Expand gives it the whole view. The design captures every screen by running the drawing project’s own code at the revision ([`scripts/screens.mjs`](scripts/screens.mjs) writes [`data/screens.json`](data/screens.json), held to [its contract](contracts/screens.draft.schema.json)). Each change of the page is attributed to the step whose operation made it, so at the capacity regression the 65th item appears on Create and is selected on Position.

**What the prototype proves.** The local player reconstructs the project from pinned declarations, imports and observed bindings. The first transformed revision has ten scenario files. The later repair example has eleven. Both expose 31 executable binding files. The editor runs scenario definitions through the shared fixture engine using recorded provider answers. The repair example accepts the exact reviewed change and replays its recorded revision. An unsupported binding change requires new evidence. Working edits stay in memory and seeking a scene reconstructs its recorded state. The [platform integration](../../docs/scenario-resolution-integration.md#the-sej-project-in-the-editor) must supply durable edits, live kernel control, fresh effects and cloud publication.

## One example from Transform to Debug

In the drawing project, one canonical feature is [Save a drawing to its project file](data/obligations.json). The engineer needs the file to contain exactly the drawing on screen. That obligation yields one Save scenario with three possible outcomes. These [recorded cases](assembly-review/observations.json) show what its computational fixtures must distinguish.

| Given | When | Then | Evidence the engineer can inspect |
|---|---|---|---|
| A drawing is ready | The engineer saves it | The editor reports `saved` | The file read back has the same digest as the file written. |
| A drag is active | The engineer saves it | The editor reports `refused` | Capture reports the active drag and no write occurs. |
| The write was acknowledged | The editor reads back different content | The editor reports `unverified` | The two digests differ, so the editor cannot claim success. |

The two runs that reach the file have the same calls in the same order. Only the comparison of the written bytes with the bytes read back distinguishes `saved` from `unverified`. A successful write response cannot prove that the engineer’s drawing was saved.

Here `refused` is a declared result of the editor’s Save operation. Its fixture must run to that result and establish that neither read nor write occurred. A refusal to execute the fixture proves nothing about Save and fails verification.

Publish stores the **Save** feature and its circuits alongside the rest of the verified transformation. In Execute, the drawing session and file name supply the input. The Node kernel coordinates Save. The page kernel captures the drawing. Save checks the file, writes it and reads it back through the file providers on Node. It compares the returned bytes before reporting success. During a drag, capture declines and neither file provider should run.

**Try it in the [Execute fixture editor](prototype.html?scene=execute&at=10&play=0).** Change the drawing name and watch the destination change. Enter different bytes in **Readback override** and inspect **File bytes**. The observed outcome becomes **Unverified**. Switch to **Dragging** to see the active drag, the two visits and the absence of a file. Enter a slash in the name to see validation clear the result. Choose **Reset**, then **Run all fixtures**. The integrated Save circuit covers Save, Capture, Read and Write. Its three cases take five, two and five visits. The repository-wide Verify count also includes other scenarios. Watch the editor and calls together, pause or resume, and select any completed result to inspect it.

In the [Debug scene](data/scenes/debug.json), the same 64-item fixture exposes a regression in revision 2. The editor adds a circle, leaving 65 items. Select **Check availability** to follow the shared operation to the page provider and original source at `src/main.js` line 60. **Propose fix** shows how the changed limit affects both shape and container creation. **Apply to working revision** restores the original bound in revision 3. **Rerun original fixture** shows 64 items and the expected capacity outcome. **Verify** checks six cases across both consumers and all 24 project cases in total. The original publication remains at revision 1. The [recorded observations](data/evidence.json) and [revision edits](data/edits) supply this example.

## How the model selects a default

The [inference model’s consumer contract](data/experience-contract.json) requires a [`scenario-inference.v1` response](contracts/inference.draft.schema.json) for each unexplained action. The model owns the recommendation. The resolver independently determines whether the proposed behavior holds. Neither can publish a declaration.

1. The model identifies the action, source circuit and revision. It proposes competing responsibilities as feature obligations with distinguishing computational fixtures.
2. It selects **one default** from the proposed alternatives. It explains why the observed effects favor it, with each candidate’s prediction and the actual observation for every case. Include cases where the candidates agree.
3. The agent checks the claims against that revision’s code, obligations and observations. Each rival must disagree with at least one observed result that the default explains. An omitted case, a stale observation, a confidence score or list position cannot establish the choice.
4. The resolver runs on the facts and candidates without seeing the recommendation. Only a unique match agreeing with the default permits a draft. The agent returns deficient responses to the model with the failed check and seeks further evidence. It never silently chooses the first candidate. A genuine business tie between equally supported obligations follows the single-choice path in Transform.

For [Move right](data/inference.json), the model recommends **Move the selected item**.

| Fixture | Nudge one step | Align right | Observation |
|---|---|---|---|
| Room on the right | Advance one step | Move to the edge | The item advances one step. This favors the nudge. |
| Already at the edge | Stay in place | Stay in place | The item stays in place. This case alone cannot decide. |

The [resolver check](scripts/check.mjs) repeats the trial in both candidate orders. The [agent’s evidence](js/view.js) keeps its default, rationale, predictions and observed effects beside the independent verdicts. The prototype uses a recorded example of the contract with simulated evidence. It does not exercise live inference.

## How each step gets its caption

**The engineering process is independent of the example repository.** A change of project, language, framework or interface must leave the six engineering features intact. Their scenario IDs, titles, Given, When, Then and provider tags express reusable responsibilities. The sample project supplies the actual operations, data, sources and outcomes through its own subject features, scene bindings, fixtures and run evidence.

For example, `inspect-refusal` requires the engineer to see the refusal and which effects it prevented. The drawing fixture supplies the active gesture, the selected rectangle and the absence of file access. Replacing that project changes those facts. The governing scenario stays the same.

[Transform](data/features/transform-repository.v1.feature), [Verify](data/features/verify-repository.v1.feature), [Publish](data/features/publish-repository.v1.feature), [Execute](data/features/execute-scenario-circuit.v1.feature) and [Debug](data/features/debug-scenario-circuit.v1.feature) each have a canonical feature file. It describes the scene’s goal, inputs, event, outcomes and providers, followed by the scenarios in playback order. **One player step is exactly one tagged scenario.** The Gherkin summaries above describe each scene’s goal. The player reads its steps directly from the feature file.

```gherkin
@scenario:infer @providers:inference-model,resolve-scenario-obligation
Scenario: Explain a new behavior
  Given no feature explains a behavior
  When the inference model proposes alternatives and justifies a default
  Then the resolver confirms the choice against every case
```

The [scene contract](contracts/scene.draft.schema.json) binds each step’s ID and `serves.scenario` to the same `@scenario`. The caption shows the feature’s exact Given, When and Then. Each `@providers` entry names a service consumer responsible for this scenario and highlights its spoken name in When or Then. The project supplies concrete provider and kernel identities on the circuit and in the visit record. An implementation name cannot stand in for a service role.

The [shared reader](../circuit-maintenance/scripts/experience.mjs) checks each JSON projection, the one-to-one mapping, provider names and the order of the callouts. The [design check](scripts/check.mjs) also checks the features against project and fixture identifiers and requires every tagged provider to serve the scenario in the service contract. During review, apply the substitution test to the meaning of every clause. Changing the example repository must never require rewriting a process scenario.

## What the engineer must see at every step

**The screen must demonstrate every claim in the scenario.** Read the screen with the caption hidden. The engineer must be able to identify the starting state, the action or provider call and the resulting change. A copied sentence, an unrelated circuit, a hidden transcript or a number without its underlying record cannot establish an effect.

| Clause | What must be visible in Project code | Example from the drawing project |
|---|---|---|
| Given | The actual input and conditions that distinguish this case | The store acknowledged a write. The record shows its digest. |
| When | The operation or interaction and the provider responsible for it | The file reader returns the stored bytes. Its digest appears below the written digest. |
| Then | The observed result, the comparison that establishes it and its consequence for the consumer | Different digests lead to `unverified`. Matching digests lead to `saved`. During a drag, the trace ends at Capture with no file calls. |

Each step’s `shows.given`, `shows.when` and `shows.then` in the [scene data](data/scenes) bind the three clauses of the Scenario run window to [values from the current circuit and its records](js/view.js). The player acts on the application. Once the action lands, the [shared rendering logic](../circuit-maintenance/js/visual.js) (`visualGherkin`) writes the step's scenario as Gherkin, each clause with a data table of the evidence under it, and names the providers where they act in the clause. A movement or containment shows its observed effect in the clause's table. The underlying case determines the effect. The recorded row visits show collection order and completion, without inventing row contents.

For **Move right**, the circuit and comparison show the alternatives, each prediction, the observation and the model’s justified default. For **Container**, both features fit the same three cases. The engineer chooses once. Only after the identity service retains the choice can the binding service show every step accounted for. The check requires `claimed` to equal `steps` and no step to remain unassigned.

The [design check](scripts/check.mjs) replays the actions, tests the comparisons in `shows.require`, and checks the rendered evidence for each clause and provider. The [integration map](../../docs/integration/coverage/scenario-resolution.json) names the fields to find in the rendered application. The sfx-platform replay must collect those fields independently in `visuals.given`, `visuals.when` and `visuals.then`, alongside the visible caption, provider IDs and scenario reference. Compare the visible values to the run and keep the screen capture. A missing clause, incorrect result or hidden field fails the step.

### Changing a scenario

Edit the scene’s `.feature` file first and refresh the projection. Walk each changed step, update its actions and visuals, and check the comparisons. The reader pins the exact clauses and ordered providers in `shows.source`. If they change, the check stops and reports the new digest. Record that digest once the visual describes the changed scenario. Regenerate the map and run the design check from the repository root.

```sh
node designs/circuit-maintenance/scripts/experience.mjs designs/sidefx-deterministic-scenario-resolution --write
node docs/integration/scripts/coverage.mjs
```

## What it holds to

The [experience contract](data/experience-contract.json) names the service, its canonical feature and its downstream consumers. Follow an input to the work it starts, then follow each result to the next consumer. Use the same identities to trace the evidence back to the engineer. A scene may demonstrate several scenarios. The scene names describe the engineer’s goals. They place no limit on the number of scenarios, features, providers or fixtures.

| What to check | Evidence that establishes it |
|---|---|
| Every step serves a purpose | Compare discovered triggers with observed triggers, observed behaviors with settled behaviors, and all code steps with steps bound to responsibilities. Include controls, gestures, entry points and startup. Inspect the operation behind any count. |
| Every connection has a reason | The caller names the operation, input source, condition and result it consumes. Trace each visit to that call. Layout, source order and scene order cannot establish a dependency. |
| Every consumer has a contract | Each participant, including the transformation agent and the models it calls, declares the contracts it consumes and produces, the scenarios it serves, its Given, When and Then, the limits of its authority and how its work is checked. |
| The agent works within its authority | The model selects and justifies one default. The agent validates the evidence and the resolver checks the alternatives independently. Only the wording model is limited to labeling settled scenarios. |
| The engineer can inspect the result | Follow a feature’s circuit to its specification, SEJ, operations, providers and kernels. A run lights the calls it took on the same topology. Keep the order and count of repeated calls, including both reads in Save. Show time or work saved only when the underlying measurements support the comparison. |
| Every scene is accountable | Every [beat](contracts/scene.draft.schema.json) shows its own feature scenario, names the providers driving the effects and identifies the obligations it touches. Every obligation has a beat. Each visible status requires its own evidence. |
| Every contract has its schema | Every contract a consumer consumes or produces, and every scene’s request and outcome, is [a schema of its own](contracts/flow), one per id. A request carries exactly its feature’s input. An outcome’s statuses are exactly its feature’s outcomes, and it has one producer. A consumer serves exactly the scenarios whose captions name it, each provider row has its consumer’s kind, and within each scene every provider stands on a path from the request to the outcome. |
| Evidence answers only its own revision | The bound kernel’s observations are read only for a revision with the same digest. A revision with none of its own is observed again, never answered from another’s. A binding finds its range by content, its circuit, the digest of its steps and their count, never by a step’s or a function’s name or position. |
| Every document travels by digest | Each document a scene makes is kept in cloud storage at `projects/{project}/{kind}/{digest}.json` and named by digest in its scene’s outcome: Transform’s facts, observations, SEJ sources, scenarios document, resolution and working project. Every consumer reads it there by that digest. Nothing is handed back another way or kept in a conversation. Kept is not published. Publish’s record names what is published, with a receipt for each object read back. |
| Each scene can be asked from the last | Verify’s request names the revision, the scenarios document and the working project, all from Transform’s outcome or the engineer’s choice. Publish’s request names the verification. Execute copies its input from the published fixture set, which keeps each fixture’s input and declared answers. Debug’s evidence comes from the failing case, which keeps its input, mocked answers and observed effects. Verify on a repair takes the debug result’s revision, scenarios and working project. |
| Every run says where each answer came from | Each call a run makes keeps its provider, kernel, request, answer and provenance: bound, or a fixture’s declared answer. A project run takes only bound answers. Frames and terminal chunks are ordered by fixture, input revision, invocation, visit and sequence. Every step runs on the kernel its binding names. The shared engine’s interpreter never stands in for the kernel. |
| One project id | Every contract holds a project to identity’s own id: letters, digits and hyphens, up to 80, a digit or a capital allowed first. |

**Assembly and Rules share the editor’s Explorer sidebar.** After Transform, Assembly shows each scenario as the [canonical chip](data/surface.json) with its input, event, operations, providers, kernels and outcomes. Open a part to see the work behind it and the evidence in the dock. During Verify, Rules shows how the resolver performs on its own fixtures. No view adds a scene or requires an extra action to complete the transformation.

**A function alone cannot establish a scenario.** Each circuit must identify the experience it serves, the input and event, the responsibility, the promised outcome and the consumer that needs it. The engineer can follow a declared call to another canonical scenario. A selected operation, its implementation, original lines, provider and kernel all stay on the owning circuit. Never open a separate mechanic circuit (OA7). A list of instructions cannot establish that a consumer received the promised result.

In [Execute](data/features/execute-scenario-circuit.v1.feature), Save requests a snapshot through `capture-request.v1`. The page provider collects one row per item in drawing order. Capture returns `capture-result.v1` to the same Save invocation. The design matches the parent visit, calling operation, declared contract, recorded row count and returned rows. The engineer can select the provider to see the kernel that supplied the result. A drag in progress takes the refusal path before any file access.

## What the backend must add

The [consumer contracts](data/experience-contract.json) describe how the service fulfills each goal, and every contract they hand each other has its [schema](contracts/flow). These are the principal handoffs, from each scene’s request to its outcome.

| Scene | How the work reaches the engineer |
|---|---|
| Build | No model takes part. `compile-gherkin` validates each feature as it is typed and writes its circuit in SEJ, updating it in place on every change that compiles, so the two never drift. `bind-provider-port` binds each provider by its port, and the project editor completes the open request fields from those ports' contracts. `verify-circuit-coverage` answers `circuit-coverage.v1`, naming each input no outcome reaches. `generate-fixtures` answers `fixture-generation.v1`, a fixture for every path on the recorded answers. `run-scenario-circuit` runs every fixture through its kernels. The circuit view sends `software-build-request.v1`: the project, how its user reaches it and each feature by its digest. `assemble-software` writes `software-manifest.v1`, every file by its digest, and answers `software-build-result.v1`, counting what it handled. Transform's result names the agent it ran by that manifest's digest. |
| Prove | `compile-gherkin` writes both capabilities' SEJ. `admit-sej-program` admits the backend as one SDA program by each kernel's own contract, answering `program-admission.v1`. `generate-adapters` writes the database port in every kernel's language from the engineer's `adapter-recipe.v1`, answering `adapter-generation.v1`, and `generate-fixtures` answers `fixture-generation.v1` from real runs against a fresh database. `run-scenario-circuit` runs every fixture on every kernel against a fresh database, and every projection natively. `compare-kernel-runs` answers `kernel-comparison.v1` and the proof, `end-to-end-proof-result.v1`, counting what it handled. |
| Transform | The circuit view sends `repository-transformation-request.v1`: the repository’s owner and name, and the commit, or the stored import’s digest where that commit no longer stands. `read-code-into-circuit` reads every file of the commit, with no cap, into SEJ and `project-facts.v1`. `propose-project-scenarios` asks the `bound-kernel` to observe each case (`observation-request.v1`, answered as `project-observations.v1`), runs `resolve-scenario-obligation`, asks the inference model for `scenario-inference.v1` and the wording model for `scenario-wording.v1`, and writes `project-scenarios.v1`. `bind-feature-obligation` binds operations by content. Every classified value reaches a model redacted, never refused. The agent’s turn ends on `repository-transformation-result.v1`, which claims no verification and names every document it kept by digest. The page reads each there. The assembly draws the features and typed calls. The engineer’s one choice goes to `retain-scenario-identity` as `identity-choice.v1`, which answers `accepted-identity.v1` naming the scenarios document Verify is asked for next. |
| Verify | The circuit view sends `scenario-verification-request.v1` to `verify-scenario`, which runs the fixtures on the bound kernels, checks every handoff and runs the resolver on its own [fixtures](data/fixtures.json) in both declaration orders, then answers `scenario-verification.v1`, bound to the working project’s digest, each case with its input, mocked answers and observed effects. `ide-js` keeps the selected component and result in view while `scenarios-js` answers `component-source.v1` for code review. |
| Publish | The circuit view sends `scenario-publication-request.v1` with the approved pattern’s digest, who approved it and when. `declare-feature-obligation` declares the verified features. `publish-project-scenarios` writes the features, circuits, fixture sets and scenarios document to cloud storage only where absent, reads each back, and answers `published-scenarios.v1` with a receipt for each. The approver is the signed-in engineer the run’s admission records. Otherwise, or on a stale verification or a digest read back that differs, it answers `UNPUBLISHED` with the reason. A published identity is its declaration. |
| Execute | The circuit view sends `scenario-run-request.v1` straight to `run-scenario-circuit`: the circuit’s content digest, the mode, the fixture, the input and its digest. No agent turn runs it. The runner hands every step to the kernel its binding names and records `scenario-run.v1`, with each call’s provenance and the ordered events, and `run-output.v1`. `invocation-join` answers `scenario-execution-result.v1`, confirmed only for this run’s own output, with expected beside observed and, for the set, every case. |
| Debug | The circuit view sends `scenario-debug-request.v1`. `run-scenario-circuit` reproduces the issue. `scenarios-js` locates the source. The agent writes an isolated change, with its reason, in `scenario-repair.v1`. The engineer’s approval goes back in `scenario-debug-request.v1`, naming the repair by digest, and only that repair is applied. `verify-scenario` checks the repair, every scenario whose circuit calls the repaired one and every case reaching the changed operation, always running them again, and answers `scenario-debug-result.v1` with the working revision Verify and Publish take next. `ide-js` and `invocation-join` keep both results visible. While the engineer steps, the editor sends `debug-session.v1` with its breakpoints, conditions and cursor, and `run-scenario-circuit` answers `debug-pause.v1`: where it stopped and why, the scope, the fixtures it passed and the screen after the last step. |

The catalogue’s capabilities are published whole, from the API catalogue page, on the owner’s word: the resolver from its own SEJ source, discovery as the whole form its consumer contract names, the publisher beyond a local form, the reader over the whole repository, and the binding, declaring and identity services declared and activated. The [backend needs](data/needs.json) say what meets each one.

The [scenarios document](contracts/document.draft.schema.json) and [resolution record](contracts/resolution.draft.schema.json) show what the agent derived and why. Verification requires the fixture results. Publication requires evidence of persistence. The [use cases](data/uses.json), [scenes](data/scenes), [backend needs](data/needs.json) and [integration plan](../../docs/scenario-resolution-integration.md) must follow the experience contract.

## Where the six earlier scenes belong

The following IDs identify earlier prototype demonstrations. They have no authority over the six-scene experience.

| Earlier demonstration | Work the agent does within the experience |
|---|---|
| `resolve` | Discover and explain behavior during Transform. For [Move right](data/inference.json), a drawing with room to the right distinguishes a nudge from alignment to the edge. |
| `assembly` | Show the connected features after Transform, inspect fixture runs during Verify and show the new invocation during Execute. |
| `ambiguous` | Ask once during Transform for a [business decision](data/acts.json) that evidence cannot settle. |
| `counterexample` | Show the failed expectation, repair and rerun during Verify. |
| `stale` | Follow moved code during Transform, verify the revision again and reuse unchanged content during Publish. |
| `rules` | Check the [resolver](data/sej/resolve-scenario-obligation.json) as part of Verify. |

## Evidence and its limits

The [research](research.md), [resolution proposal](SideFX-Deterministic-Scenario-Resolution.md), [offline qualification](qualification/README.md) and [assembly review](assembly-review/README.md) record earlier experiments. Their scope, measurements, proposed interfaces and screen sequences describe those experiments only.

- The [drawing project revision](data/taken/tiny-svg-editor.revision-1.sej.json) contained 31 source circuits and 778 steps. The [qualification](qualification/results/summary.json) matched five controls to the add-item obligation and accounted for 213 steps for that obligation. This is partial evidence for one responsibility. It establishes neither whole-repository coverage nor a target number of circuits.
- The [Execute scene](data/scenes/execute.json) uses [recorded visits](assembly-review/observations.json) and [Chromium output](data/run-output.json). The [recorder](assembly-review/record-output.mjs) exercises the imported SEJ through the pinned page kernel and captures intermediate application frames and file bytes. The [fixture settings](data/assembly.json) bind the case inputs and controlled file boundary. The [local runner](js/trials.js) compares bytes, runs the projected scenarios through the shared fixture engine and plays the captured UI states in visit order. The editor demonstrates the UI contract. Terminal output has contract checks. The design uses isolated, in-memory effects and recorded application frames. Fresh application execution and live event streaming belong to the platform integration.
- The [other revisions](data/edits), [additional observations](data/evidence.json), [inferred responsibilities](data/inference.json) and [wording](data/wording.json) illustrate design behavior. The [shared player](../language-foundry/js/player.js) and [surface data](data/surface.json) present that behavior. A simulation cannot establish a live run or durable storage.

## Run it

The prototype uses recorded and simulated data. It calls no live model, admits no estate run and writes nothing to cloud storage. Start the local server from the repository root, then open [Build](prototype.html?scene=build), [Arrange](prototype.html?scene=arrange), [Prove](prototype.html?scene=prove), [Edit](prototype.html?scene=language), [Transform](prototype.html?scene=transform), [Verify](prototype.html?scene=verify), [Publish](prototype.html?scene=publish), [Execute](prototype.html?scene=execute) or [Debug](prototype.html?scene=debug) at the address it prints.

```sh
node designs/sidefx-deterministic-scenario-resolution/scripts/serve.mjs
```

The [design check](scripts/check.mjs) replays the available scenes against their contracts. Prove's proof is run again with `node designs/sidefx-deterministic-scenario-resolution/scripts/prove/prove.mjs --write` (Node 22.5+, Python 3.10+, a JDK 21, the .NET 10 SDK and scenario-driven-architecture checked out beside this repository). The [walk tool](scripts/look.mjs) records screenshots in a chosen output directory.

```sh
node designs/sidefx-deterministic-scenario-resolution/scripts/check.mjs
node designs/sidefx-deterministic-scenario-resolution/scripts/look.mjs <out-dir>
```
