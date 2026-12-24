# Transform a repository into scenario circuits in sfx-platform: the integration plan

**As of:** 2026-12-22. **For:** sfx-platform's coding agent.

**The governing principle:** [Scenario-Driven Architecture](scenario-driven-architecture.md). The experience is the first upstream contract, and everything this plan builds is downstream of it. Where anything in sfx-platform, or in this plan's earlier revisions, differs from it, the principle wins.

The [design](../designs/sidefx-deterministic-scenario-resolution/README.md) and its [experience contract](../designs/sidefx-deterministic-scenario-resolution/data/experience-contract.json) define this plan’s <!--fact:scenes-->nine<!--/fact--> scenes in order (<!--fact:scene-ids-->`build`, `arrange`, `prove`, `language`, `transform`, `verify`, `publish`, `execute` and `debug`<!--/fact-->). The [owner’s statement and review](../designs/sidefx-deterministic-scenario-resolution/experience-contract/README.md) explain how each obligation traces to the experience. The [resolution proposal](../designs/sidefx-deterministic-scenario-resolution/SideFX-Deterministic-Scenario-Resolution.md), [qualification](../designs/sidefx-deterministic-scenario-resolution/qualification/README.md) and [assembly review](../designs/sidefx-deterministic-scenario-resolution/assembly-review/review.md) document earlier work. The drawing project <!--fact:repo-->`BPMSoftwareSolutions/tiny-svg-editor`<!--/fact--> illustrates the flow.

- **Transform.** The engineer asks the agent once, and the project comes back as canonical features and monotonic scenario circuits. Every behavior is a scenario, every step is accounted for, and the one choice no case can decide comes back once.
- **Verify.** Every case of every scenario runs through its kernel to the outcome it declares, failures included, and the deciding rule runs on its own fixtures in either order. Any part of a verified circuit opens the original lines it came from, at the commit the project was imported at, with a link the team reviews.
- **Publish.** The engineer approves the pattern once. The catalogue declares the verified features. SideFX stores the canonical features and their scenario circuits in cloud storage by digest. When only code locations change, the agent follows the content and stores only the new binding.
- **Execute.** The engineer runs the integrated circuit on project input, an editable computational fixture or the full fixture set. The project’s application or terminal responds in real time beside the active calls. Each case retains its own expected and observed results.
- **Debug.** Reproduce an unexpected effect, follow its provider to the original source, review the agent’s proposed change and verify the repair on a separate revision.

The design names <!--fact:uses-->nine<!--/fact--> use cases, and each is a scene.

**Adopt these three plans first:**

- [The shared SEJ engine](sej-engine-integration.md): the engine every circuit is drawn by, the shell and its dock, the one splitter, `fixtureRunOf`, and the kernels over every provider.
- [The coding agent](coding-agent-integration.md): projects, the place Project code opens in, and the catalogue commands the agent runs.
- [The frontend kernel](frontend-kernel-integration.md): the IDE (`agent/js/ide.js`), the page reader, node-page and its sandboxed frames, and Project code's scenarios board.

**Read against:** sfx-platform at `4e23e6be` (“Declare the agent's proposal of a project's scenarios, derived by rule before the model is asked”) with those three plans landed on it, with a clean working tree. Above all:

- `docs/observation-altitudes.md` describes the implementation levels. The experience determines which of them the engineer sees (decision 3).
- `docs/frontend-kernel/project-scenarios.md`: the board's altitudes, the scenarios document, proving a variant, and the agent's proposal;
- `live-circuit/circuit/console-layout.js`: the ontology's chip (`wideView`), and the estate view (`estateView`) that lays chips out on `sej/js/estate-grid.js` (`estateGrid`) with an arrow for each invocation;
- `live-circuit/circuit/agent/js/ide.js`: the board (`scenarioBoardHtml`, `scenariosOf`, `scenarioShown`, `scenarioDecision`, `scenarioProposal`), which draws each scenario as an HTML card of its own;
- `live-circuit/circuit/agent/js/scenarios.js`: the scenario reader (`readScenarios`, `proposalRequestOf`, `proposalOf`), whose scenario SEJ feeds each operation the one before it;
- `live-circuit/circuit/agent/frontend/contracts/project-scenarios.schema.json` and the two `propose-project-scenarios-*` contracts beside it;
- `docs/coding-agent/propose-project-scenarios/form.mjs` and `question.json`, and `tools/frontend-kernel/page/propose.test.mjs`;
- `live-circuit/circuit/sej/js/verify.js`, `verify-scenario.js` and `sej/data/dispositions.json`;
- `live-circuit/circuit/kernel/js/project-page.js`.

Apply the experience contract first. If this plan, a prior review or a platform document conflicts with it, correct the downstream instruction. A limitation of the prototype cannot narrow what the engineer receives.

**The feature files settle every question.** Each scene has one canonical `.feature` file, and each step of the scene is one of its scenarios: Given its input, When its event, Then its outcome, with the providers that drive its effects named. What a step shows, presses and reaches is what its scenario says. Where this plan and a feature file seem to differ, the feature file is right and this plan is the deviation. Ask the owner nothing a feature file answers ([the rule](scenario-driven-architecture.md#how-it-is-held)).

**The engineering process is independent of the example repository** ([the design's rule](../designs/sidefx-deterministic-scenario-resolution/README.md#how-each-step-gets-its-caption)). The features state reusable responsibilities. Their scenario ids, titles, Given, When, Then and providers stay the same whatever project is transformed, in whatever language, framework or interface. The drawing project is the example, and it only supplies data: its operations, sources, cases and outcomes come from its subject features, the scene bindings, its fixtures and its run evidence. Nothing in sfx-platform is written for the example. Changing the project changes no feature, decision, module or test, only the data they read. Where this plan names the drawing project's actions (Save, Capture, a drag), they illustrate the obligation and never are it.

**sfx-website is not the change surface.** Every change this plan names is made in sfx-platform. Change nothing in sfx-website. Nothing in sfx-platform reads, imports, links or pins sfx-website, during the work or after it:

- no importer;
- no sync;
- no tool pointed at sfx-website;
- no path or URL to it in any file.

Read this plan and the design once, as the specification, and write what they say into sfx-platform's own source. Take the design's JSON and stylesheet as text, changed only where a decision below says. From then on those files are sfx-platform's, changed in place. The adoption commit's message names the design commit it was read at. No file does.

## What the owner asked for

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario<!--/bound-->

The owner, 2026-12-22, looking at Project code in sfx-platform, a converted drawing project with hundreds of steps listed as unassigned and a circuit for each function: “are these scenes implicating that the engineer is manually fixing the code conversion to SEJ?? We need to nail down the actual experience contract for the engineer once and for all. As an engineer, I want my AI agent to successfully transform an entire repository of code to canonical features, monotonic scenario circuits, with an upstream-to-downstream-consumer flow that is formally verifiable with computational fixtures. There should be very little friction in this process. I shouldn't see all these unresolved steps and meaningless circuits.”

Then, in order:

- “Every downstream consumer from the original upstream experience contract must have a consumer contract, including the agents involved in the transformation.”
- “The very first goal for an engineer is to "transform" code to scenario circuits using the agent in SideFX.”
- “so there is transform, verify, and publish (persist the canonical feature(s) and scenario circuits in cloud storage)”
- “and the scenario circuits from the transformation must be executabled through the kernel(s). Hence, there needs to be a fourth scene called "execute"”

That is the experience contract this plan builds, and the verbs are its scenes. Build comes first, because Transform's agent is software and is built the way all software is. Debug is available when a check or execution exposes an issue. The agent does the reading, resolving, binding, inferring, accounting and verifying behind it, and brings back only a choice no case can decide.

The earlier assembly review describes how to draw the result after Transform. Keep its guidance on canonical chips, declared calls and inspection wherever it serves the current experience. Where it reaches below the chip into a function's own mechanic circuit (OA7), the experience overrides it: the engineer never enters one (decision 3).

- “Every project converted to SEJ must resolve into the same canonical scenario circuit representation used by the SideFX ontology. The origin of the implementation may vary. The meaning, contractual structure, execution relationships and inspection behavior must remain invariant.”
- “The integrated circuit assembly should be the default reveal when converting a project to SEJ.” And: “The topology remains stable. Execution supplies the evidence overlay.”
- “Preserve the inline execution preview inside the Event boundary.” And: “the six behavioral feature dimensions that were listed must govern the existing capability and scenario definitions. Introducing another independent level of circuit hierarchy would create unnecessary duplication.”
- “Granularity must be revealable through drill-down circuit components on the main chip. Not some side menu of granular circuits, like the current implementation subscribes to.”
- “The governing conversion invariant must be that implementation granularity never determines architectural granularity.”

It names three places sfx-platform deviates, and this plan removes each: Project code builds its own HTML scenario card; it synthesizes sequential dependencies between proposed operations; and the proposal asks a model to identify scenarios, limited to “**four proposed scenarios**” each associated with an event port: “Neither constraint establishes a legitimate architectural boundary.”

The inference model proposes competing responsibilities, selects a default and explains why its predictions fit the observations. The resolver independently checks every candidate. The wording model can change labels only after the meaning and bindings are fixed.

The owner, 2026-12-22, put the experience upstream of all of it ([the governing principle](scenario-driven-architecture.md), quoted there in full): “from a UX perspective, that's our first upstream flow is from a user perspective, a user experience. What is that experience should be? That's the first contract.” On the agents that modernize: “those responsibilities turn into scenarios. And so we figure out what those responsibilities are and the obligations, whether that is trying to fulfill. And we establish what the upstream, downstream flow should be agentically.” On the scenes: “It needs to be speaking the language of the canonical feature that each scene is describing (gherkin). Each scenario/use case in the scene must describe the canonical feature given (input) when (event) then (outcome).” And: “I may have a scene that has multiple scenarios in it. I would look at that as a service. A micro front end service. Or a microservice.”

## What you are building

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `transform`, `inspect-assembly`, `inspect-responsibility`; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) `verify`; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) `publish`; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) `execute`; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) `reproduce-issue` · consumers `transformation-agent`, `console-layout-js`, `ide-js`<!--/bound-->

Today, Project code draws a converted project as a circuit for each function of its page (<!--fact:steps-->778<!--/fact--> steps for the drawing project), lists the steps no scenario claims for the engineer, draws each proposed scenario as an HTML card, and asks a model which events belong together. The engineer is left to finish the conversion by hand. This plan replaces all of it with the engineer's six verbs, with the agent doing the work.

1. **Transform** (decision 4). The agent converts the revision, discovers and resolves every behavior by rule, supplies the bindings in scope, infers what no declaration explains and drafts what the rule keeps, and accounts for every step. It comes back as the circuit assembly with every step accounted for, and nothing unresolved drawn. A choice no case can decide comes back once, on the candidates' chips (decision 7).
2. **Verify** (decisions 12 and 22). Every case of every scenario runs through its kernel to the outcome it declares, and the deciding rule runs on its fixtures. Any input, provider, outcome or operation pressed opens the original lines it came from.
3. **Publish** (decision 19). On the engineer's approval of the pattern, the catalogue declares the features, each identity is retained, and the features and their circuits are stored in cloud storage by digest.
4. **Execute** (decision 20). Run the entire published circuit on current input or isolated fixtures. Edit a working copy and see the new result immediately, or run every case and inspect the application or terminal as each effect arrives.
5. **Debug** (decision 20, repair). From a failure in Verify or Execute, follow the first incorrect effect to source, compare the proposed repair and prove the fix on the unchanged case and its consumers.

Explorer stays beside the editor and tracks the current selection. The next command follows the revision across open files and the <!--fact:views-->two<!--/fact--> circuit views (<!--fact:view-ids-->`assembly` and `rules`<!--/fact-->):

1. **Assembly.** It opens at OA2, the circuit assembly: every scenario the resolution writes, and every member the assembly declares, is the ontology's canonical chip, the one `wideView` draws, laid out on the estate grid. Every call one chip makes to another is a typed connection out of a pin over the calling operation. Anything left for the engineer stands on one band beneath, never as an edge. After Transform the band says nothing is left unresolved. A run lights the paths it took, with counts and outcomes, and the topology doesn't move. Selecting a component keeps the scenario visible as decision 3 describes.
2. **Rules.** The deciding rule's own circuit, run on its fixtures, each reaching the disposition it declares.

The two circuit views share the IDE's bar, the camera, the agent's dock and the player's controls. Every circuit is the shared engine's, with the kernel that runs each provider above it.

Both are views of one service, <!--fact:service-->`repository-transformation`<!--/fact-->, declared by the design's experience contract: an engineer's AI agent transforms a repository into canonical features and scenario circuits, and the engineer verifies, publishes and executes them. Its canonical feature's scenarios are what every scene demonstrates, beat by beat (decision 18), and every consumer downstream of it, the agent and its models included, holds a consumer contract (decision 21).

## Where sfx-platform stands, and what stays

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `decompose`, `infer`, `account-for-steps`, `inspect-assembly`, `inspect-responsibility` · consumers `propose-project-scenarios`, `bind-feature-obligation`, `scenarios-sej-js`, `console-layout-js`, `ide-js`<!--/bound-->

At `4e23e6be`, most of what the transformation stands on is already built:

- Project code opens the repository in the editor with Explorer in the left sidebar. Assembly shows the connected scenarios at OA2.
- The scenarios document is kept as a project edit at `scenarios/scenarios.json`, held to `project-scenarios.schema.json`.
- At that revision the engineer edited the project through Accept and Reject.
- Each variant is proved by a fixture on node-page in a sandboxed frame, under the shared verifier's claim rules.
- `propose-project-scenarios` is built as derive, ask and answer, with its fixture twin.
- The console draws the ontology's chip (`wideView`) and an estate of chips with an arrow for each invocation (`estateView` on `estateGrid`).

Keep the shared engine, project documents and sandboxed page verification. The following changes replace the earlier workflow, including individual acceptance of proposals.

- the press that proposes scenarios goes: Transform is the engineer's one request, and the agent runs the conversion, discovery and resolution in that turn;
- the agent supplies the bindings the obligations in scope need, through the catalogue, and the engineer supplies none;
- for an action no declaration explains, and for a behavior no button presses, the inference model proposes competing responsibilities and selects a default with the cases that tell them apart, the resolver confirms it independently, and the agent drafts it; only Publish declares it;
- every step is accounted for: the list of unassigned steps left for the engineer goes, and a step no responsibility claims is a gap the agent closes before Transform is done;
- Transform opens its result on the assembly, drawn with the console’s chip and estate grid;
- the list of implementation circuits goes, and bindings and source evidence stay on the scenario that owns them;
- the press that opens a function's own mechanic circuit (OA7) goes: an operation pressed opens its responsibility, its SEJ and its original lines on the chip (decisions 3 and 22);
- the scenario reader writes each operation's dependency from what its binding declares, never from the operation before it;
- the `ask` step stops deciding what belongs together, and `question.json`'s cap of four scenarios and its port association go with it;
- the scenario reader finds each range by its content (its circuit, the digest of its steps and their count), never by a step's or a function's name or position (decision 6);
- the document gains its members, its digests and its unassigned kinds;
- evidence is read only at its revision's own digest, and nothing carries an earlier revision's observations into a later one (decision 9);
- every contract a consumer names has its schema, held where the value is produced and where it is consumed, and each scene ends on its own outcome contract (decision 23);
- Verify runs every case through its kernel, Publish stores the features and circuits by digest, and Execute runs a published circuit through its kernels;
- a fixture run or an executed run is joined to the chips by its invocations and drawn as an overlay.

## What you must not do

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario<!--/bound-->

<!--never:begin: written by docs/integration/scripts/coverage.mjs from each consumer contract's never. Do not edit it by hand: change the contract, then run the tool. -->

Each bound is a consumer contract's own, written from the design's `data/experience-contract.json` (`consumers`, each one's `never`). The contract is the authority: to change a bound, change the contract, and sfx-platform's tests hold each consumer to its own.

- **SideFX agent** (`transformation-agent`) never:
  - publish or declare anything without the engineer’s approval of the pattern
  - make a choice the evidence leaves open
  - count a refusal to run a fixture, an unanswered call or a missed outcome as a pass
  - write SEJ by hand: the reader and the writer write it by rule
  - see a secret’s value, or a classified value before it’s redacted
  - cap, sample or skip a file, a language or a behavior of the repository
  - leave the engineer a step to claim, a binding to supply, a candidate to admit or a scenario to accept one by one
  - ask the engineer or the owner what a feature file already answers
  - accept an inference that selects no default or supports it with no case that tells the alternatives apart
  - silence a failure by changing the expected behavior, bypassing a check or publishing an unverified repair
  - set a turn’s contract id over the one its producer wrote, or end a turn on a status its scene doesn’t declare
  - run Execute: a run request goes from the circuit view straight to the scenario runner
  - keep a document in a conversation, or hand the page anything its scene’s outcome doesn’t name
- **inference model** (`inference-model`) never:
  - leave the default to the resolver, use candidate order or confidence as evidence, or authorize its own choice
  - declare, admit or publish anything
  - see a classified value before it’s redacted
  - cap the candidates or the scenarios
- **wording model** (`wording-model`) never:
  - change an identity, a boundary, a binding or an outcome
  - word a scenario the rule hasn’t settled
- **code reader** (`read-code-into-circuit`) never:
  - ask a model to read a whole file or the repository
  - cap the files, the characters or the languages it reads
- **bound kernel** (`bound-kernel`) never:
  - relabel evidence for a revision with another digest, or answer one revision from another’s evidence
- **scenario discovery** (`propose-project-scenarios`) never:
  - decide a disposition itself: the rule decides
  - let a model’s answer change a disposition
- **resolver** (`resolve-scenario-obligation`) never:
  - pick between declarations that both fit
  - answer differently for another order of declarations
  - answer with a score in place of a disposition and the evidence for each verdict
- **binding service** (`bind-feature-obligation`) never:
  - bind or follow by a function’s or a step’s name or position
- **verifier** (`verify-scenario`) never:
  - count a refusal to run a fixture or an unanswered call as a pass
  - mock the kernel, or run a case on a kernel its binding doesn’t name
  - count an unreproduced issue, a changed expectation or a missing downstream check as a verified fix
  - let the shared engine’s interpreter stand in for the kernel
- **identity service** (`retain-scenario-identity`) never:
  - replace an accepted identity silently
  - retain a published identity: its declaration is its record
- **catalogue** (`declare-feature-obligation`) never:
  - declare without the engineer’s approval
  - author through the estate’s own writers, declared-change kinds or builder
- **publisher** (`publish-project-scenarios`) never:
  - publish a scenario with a fixture that misses its outcome, or a revision whose verification is stale
  - store again what’s already stored by its digest
- **scenario runner** (`run-scenario-circuit`) never:
  - substitute a controlled answer in project mode, mock an internal call or a kernel in fixture mode, or count a trial as verification
  - run a step on a kernel its binding doesn’t name
  - let a fixture’s verdict, a replayed run or a publication record stand in for the new run
  - report a missing binding, an unanswered call or a stopped run as success, or accept input its request contract refuses
  - run stale source after an edit, mutate the project during a fixture or let a prior run supply the current result
  - substitute a successful trace for evidence of what the user received
  - show a sibling invocation as the active stack frame
  - skip a breakpoint whose condition the kernel refused, or pause where it evaluated false
  - show a screen captured at another revision, case or step, or one the run’s own code did not draw
  - interpret SEJ in its own process in place of the kernel its binding names
- **scenario reader** (`scenarios-js`) never:
  - find a range by a step’s or a function’s name or position
  - invent locations for unbound parts or substitute a moving branch for the reviewed commit
  - link lines whose content it hasn’t checked against the commit the project was imported at
- **declared calls** (`scenarios-sej-js`) never:
  - draw a call no declaration makes
  - make an operation depend on the one before it
- **assembly** (`console-layout-js`) never:
  - draw a function of the code as a circuit of its own
  - draw a circuit no interpretation names
  - leave a step after Transform that no scenario or member claims
- **circuit view** (`ide-js`) never:
  - list granular circuits beside the chip
  - draw a scenario as anything but the ontology’s chip: no card, tile or stand-in, at any level
  - open a function’s own mechanic circuit from any part of the chip
  - make a level of a facet: a facet lights the parts of the chip it governs
  - admit a run when a view opens or a part is pressed
  - draw a step that isn’t a scenario of its scene’s feature, a caption the feature doesn’t write, or a clause the screen doesn’t show
  - serve the design’s simulated data, or draw what the backend can’t serve yet as a refusal
  - open a project’s own address on any screen but this experience, draw Transform disabled or call it unavailable, or keep the experience behind a replay or capture host
  - alter a verified fixture, its expectation or the published circuit through a working copy
- **run overlay** (`invocation-join`) never:
  - move the topology for a run
  - keep an earlier output when the active run changes, or present a missing output as confirmed
  - display late events from a superseded invocation or substitute a fixture expectation for observed output
- **project editor** (`sej-editor`) never:
  - substitute an imported file or the last successful parse for invalid working SEJ
  - publish an unverified buffer, duplicate a shared circuit at each call site or persist an editor decoration as source
  - put the file explorer in a competing view or open an editor just to highlight a file
  - write a breakpoint, a condition or a cursor into an SEJ file or its digest
  - evaluate a condition itself: the kernel evaluates it on the frame’s own values
  - fill an expression, a condition or a fixture by inference: the engineer writes it, and a completion comes from the contracts, never a model
  - change the working revision from a draft: only an accepted change the edit applier applies does
- **Gherkin compiler** (`compile-gherkin`) never:
  - draw a circuit before its SEJ is written
  - guess an expression the feature doesn’t settle
  - overwrite an expression the engineer wrote that the feature still names
  - call a model: it compiles by rule
- **binder** (`bind-provider-port`) never:
  - bind a provider to a stand-in, or to a kernel its profile doesn’t name
  - call a model: it binds by rule
- **assembler** (`assemble-software`) never:
  - assemble around a failing or unrun fixture
  - assemble a circuit an input of which reaches no outcome
  - write code for an entry: the entry is data its kernel runs
  - count a refusal, a caught request, an unanswered call or a missed outcome as a pass
  - call a model: it assembles by rule
- **coverage verifier** (`verify-circuit-coverage`) never:
  - call a model: it covers by rule
  - sample inputs: every boundary its contracts admit is tried
  - guess a value no contract bounds
- **fixture generator** (`generate-fixtures`) never:
  - call a model: it generates by rule
  - sample inputs: every boundary it can name is tried
  - invent an answer: every answer is recorded from a run
  - name a fixture: the engineer names each
- **adapter generator** (`generate-adapters`) never:
  - call a model: it writes by rule
  - edit a file it wrote: a revision of its rules writes it again
  - write a port whose recipe, schema and contracts disagree
- **workspace** (`workspace-layout-js`) never:
  - fix a window’s size, place or orientation in code: every one is the arrangement’s
  - draw a dock guide that would change nothing
  - lose a window: one hidden, folded or floating is always in the Window menu
  - cover the work with a window slid out: it stands beside the work, the other windows giving way
- **layout keeper** (`keep-workspace-layout`) never:
  - keep a layout under another engineer’s settings
  - call a model: it keeps and hands back by rule
- **language projector** (`project-sej-expression`) never:
  - call a model: it writes by rule
  - write anything the SEJ doesn’t hold
  - write one view from another revision than the one it names
- **expression reader** (`read-expression-into-sej`) never:
  - call a model: it reads by rule
  - approximate a construct the profile doesn’t name
  - add a provider to a circuit: the feature declares it first
- **projection verifier** (`verify-expression-projection`) never:
  - evaluate SEJ itself: the kernel evaluates it
  - call a model: it compares by rule
  - verify on another revision than the change was read on
- **edit applier** (`apply-circuit-edit`) never:
  - apply a change whose verification names another revision
  - run the draft: only the scenario runner does
  - assemble the project: assembly stays a separate action
- **program admitter** (`admit-sej-program`) never:
  - call a model: it admits by rule
  - run a fixture: admission decides what may run, never what a run answers
  - change the SEJ it checks
- **kernel comparer** (`compare-kernel-runs`) never:
  - call a model: it compares by rule
  - pass a fixture a kernel didn't run
  - carry a proof to a revision it didn't run on

<!--never:end-->

## Decisions

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario<!--/bound-->

### 1. Project code starts with Transform and shows the resulting assembly

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `transform`, `inspect-assembly`, `inspect-responsibility`, `word-scenarios`; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) `verify`; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) `publish`; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) `execute` · consumers `transformation-agent`, `console-layout-js`, `ide-js` · contracts `surface`, `assembly`, `repository-transformation-request.v1`, `repository-transformation-result.v1`, `project-assembly.v1`<!--/bound-->

Assembly and Rules are views of Project code (`/circuit/agent?frontend=project&project=<id>`), glyphs as the design's `data/surface.json` `views` lists them. The view bar stands on the board's head. The address gains `view=<id>`, so each view has its own address and Back returns to it. The trail reads Coding agent, Project code, the project and the view. The design's shell words (`data/surface.json` `shell`) are its own pages'. The IDE draws its bar, rail and trail from `navigation.json` as today.

Project code opens on the repository with Explorer visible with Transform as its primary command. When the agent returns the SEJ project, both trees remain available. Assembly at OA2 shows the same project's connected scenarios. The next command follows the revision in the editor, Assembly and the selected circuit.

The address is this experience for every project. A project opened at `/circuit/agent?frontend=project&project=<id>` is drawn by the same views the replay plays (`resolution-view.js`), from the project's own reads: its imported files in Explorer, its source and Transform ready to press. The earlier IDE leaves the address in the same step (order of work, step 2). Remove its Files and GitHub tree, its board, and the board's notes that a revision has no saved assembly or that Transform is unavailable. Nothing reaches those views only through a replay or a capture host. Transform is never drawn disabled or called unavailable. If the engineer presses it before the agent's turn is served (step 3), the message names the need `agent`, as every need is drawn.

- Transform, until the revision is transformed;
- none, while a choice is left for the engineer;
- Verify, once every action stands for a feature;
- Publish, once every case holds;
- Execute, once the revision is published and a published circuit can run.

The assembly is drawn by `console-layout.js`. Each chip is `wideView` of the scenario's circuit, sized to its blueprint and placed by `estateGrid`. Each call is an arrow from a pin over the calling operation, along the lane above, into the callee's side, labelled by the operation and typed by the callee's request and product (need `assembly`). A call drawn dashed is declared but hasn't been run. A call a run went through is solid, with its count. A drafted chip says so on its line (`data/surface.json` `assembly.drafted`) until Publish declares it. Beneath stands one band (`assembly.band`): what is left for the engineer to decide, each a guide pressed to open it, or, when nothing is, that every step is accounted for and nothing is left unresolved (`assembly.bandNone`). The files, source and preview panes, and the panes under the board (Checks, SEJ, Change, Path, Receipt), stay where they are and do what they do. The board's own Expand (`wide`) gives a view the whole width, the bar above and the dock beside it. Every capture is taken that way.

**Reason:** the owner, 2026-12-22: “I shouldn't see all these unresolved steps and meaningless circuits.” The review: “The integrated circuit assembly should be the default reveal when converting a project to SEJ.” And: “implementation granularity never determines architectural granularity.” And, later the same day, on Project code opening the drawing project on the earlier IDE, its Transform disabled while the coverage gate held every beat from replays of the kept evidence: “There's no way I should be seeing this screen in project code (sfx-platform). Did it not integrate the experience contracts correctly??”

### 2. Every scenario is the canonical chip

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `inspect-responsibility`, `compare-alternatives`, `check-default` · consumers `ide-js` · contracts `assembly`<!--/bound-->

Every scenario of the document and every member the assembly declares is drawn as the ontology's chip, the one `wideView` draws for `request-capability-from-objective-v3` (need `canonical-chip`): the capability boundary, Given with its fields, the Event with its operations inline, the providers each under the kernel that runs it, Then with its variants, and the observation band. A scenario's circuit is written by rule from its declaration (decision 6), so the same kind of chip comes from a converted page, a catalogue capability or an estate capability. `scenarioBoardHtml`'s HTML card is removed, and nothing replaces it but the chip.

The chip's head names the scenario and its actions, each at its disposition and pressed to tie it out. Beside it stand the six facets, each a guide that lights the parts it governs (the design's `data/surface.json` `facets`: identity the boundary, intent the Event, contracts the Given and Then, policies the providers and kernels, evidence the observation band, bindings the operations and slots). An action is tied on its candidate's chip, one numbered tie for each facet, and a tie pressed opens expected beside observed over its two ends. A candidate the agent inferred is marked as inferred, with the trial's line: what the rule answered for it (`assembly.trialLine`).

**Reason:** the review: “For the Tiny SVG Editor, **Add an item** must produce the same kind of circuit chip as `request-capability-from-objective-v3`, with its own input, event, operations, bindings, outcomes and evidence.” And: “Our existing ontology chip already solves the architectural problem we're discussing. We need to preserve it.”

### 3. Granularity is a drill-down on the chip

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `inspect-responsibility`; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) `inspect-visits`, `inspect-kernel` · consumers `ide-js`, `invocation-join` · contracts `surface`<!--/bound-->

Each level beneath the assembly is reached by pressing a part of the chip, never chosen from a list. The design's `data/surface.json` `levels` gives the <!--fact:levels-->six<!--/fact--> levels (<!--fact:level-codes-->`OA2`, `OA3`, `OA4`, `OA5`, `OA6` and `OA8`<!--/fact-->) with their words:

- **OA2, Circuit assembly.** A chip pressed opens it.
- **OA3, Capability circuit.** The chip at full size, its Event's operations inline.
- **OA4, Scenario network.** The cases the chip declares, a cell for each, beside the chip.
- **OA5, Scenario cell.** A case pressed runs on the chip through the kernel: the path it took lit, the variant it reached. A run's own visit answers it where one was kept (decision 10).
- **OA6, Event execution.** Select an operation to see its responsibility, source and SEJ alongside the current case. After code moves, an operation's binding is followed to its new location while the behavior stays the same. A separate action follows a declared call to its canonical scenario.
- **OA8, Provider and kernel.** Select the provider to see the kernel that ran it and the result its caller received.

The engineer never enters a mechanic circuit (OA7). A function gives implementation evidence. It cannot establish the responsibility, outcome or downstream consumption required of a scenario. So the drill-down goes from OA6 to OA8, and nothing on any level opens a function's own circuit. The earlier proposal to expose every implementation level is superseded.

Every level above the one open stays on the path as a crumb with its code, and pressing it goes back. The <!--fact:steps-->778<!--/fact--> steps stay inspectable as the ranges each operation is bound to: an operation pressed at OA6 shows its responsibility, its SEJ and its original lines (decision 22). The reading is never drawn in their place.

**Reason:** the review: “Granularity must be revealable through drill-down circuit components on the main chip. Not some side menu of granular circuits, like the current implementation subscribes to.” And `docs/observation-altitudes.md`, the hierarchy sfx-platform already declares, less OA7. The owner, 2026-12-22: “That mechanic circuit doesn't establish meaning, which is the problem we're trying to solve in the first place.”

### 4. Transform converts, discovers, resolves and accounts in one turn

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `transform`, `read-behavior`, `decompose`, `infer`, `exception`, `account-for-steps`, `word-scenarios` · consumers `transformation-agent`, `read-code-into-circuit`, `bound-kernel`, `propose-project-scenarios`, `resolve-scenario-obligation`, `inference-model`, `wording-model`, `bind-feature-obligation` · contracts `repository-transformation-request.v1`, `inference`, `resolution`, `wording`, `evidence`, `repository-transformation-result.v1`, `project-facts.v1`, `observation-request.v1`, `project-observations.v1`, `scenario-inference.v1`, `scenario-wording.v1`, `project-resolution.v1`, `project-scenarios.v1`<!--/bound-->

Transform is the engineer's first request to the agent (the design's `data/surface.json` `verbs.transform.asks`: “Transform this project into canonical features and scenario circuits.”). The transformation agent (need `agent`) runs the whole of it in one turn, under the engineer's authorization, and again on every revision landed after it. No other press starts any of it, and Project code draws no other button for it.

The agent reads the revision into SEJ with `read-code-into-circuit`, then runs `propose-project-scenarios` on it. That command keeps its id, its request and its place in the catalogue. Its steps become:

1. **derive.** As today, it holds the request to its contract and derives the events, what each reaches, and the guards. It also reads each action's facts from `read-code-into-circuit` by the revision's digest (need `facts`). The reader reads every file of the commit, with no cap on files, characters or languages, and answers `project-facts.v1` (decision 23).
2. **observe.** Run each case on the kernel its binding names, asked for as `observation-request.v1` (need `observe`, decision 9). Where evidence is already kept for the revision's SEJ digest, it reads that and runs nothing.
3. **bind.** For each obligation in scope that has no binding for this revision, the agent supplies it through `bind-feature-obligation`: the action's request and each operation's ranges by content (decision 6). A binding holds from the revision it was made at, and a later revision whose code changed under it is bound again the same way.
4. **resolve.** It runs `resolve-scenario-obligation` once for each action, through the kernel, on the action's facts, the evidence and the declarations in scope.
5. **infer.** For an unexplained action, ask the inference model for [`scenario-inference.v1`](../designs/sidefx-deterministic-scenario-resolution/contracts/inference.draft.schema.json). It must propose competing obligations in six facets, select one of them as the default and support its recommendation with the source circuit, revision digest and distinguishing cases. For each case it returns the observed effect and each alternative’s predicted effect. The default must explain every observation. Every rival must disagree on at least one case. Account separately for gestures, exports and startup even where no button starts them. Every value a declaration classifies reaches the model through its `x-redact`, its digest or masked where it stands; a classification never refuses the transformation.

   Validate those claims against the code, bindings, obligations and observations for the same revision. Give the resolver the candidates and facts without the default or rationale. Draft only a unique result that agrees with the model. A missing, contradicted or stale recommendation returns to the model with the failed comparison for repair. Seek additional evidence when the cases do not distinguish the alternatives. A genuine business choice between equally supported declarations follows decision 7. Only Publish declares a draft.
6. **account.** Every step of the revision is claimed by a scenario's ranges or a member's. The agent accounts for each behavior a member serves (its trigger, the design's inference `accounts`), and a step no responsibility claims is a gap in the transformation that it closes by inferring the behavior it serves. Transform isn't done while one is left, and none is ever listed for the engineer to claim.
7. **word.** It asks the wording model one question, and only when the engineer has wording on: a label for each scenario whose identity, boundaries and bindings are already fixed. The answer changes no id, no operation, no binding and no disposition. It's held to `scenario-wording.v1`, labels only, and anything else in it is dropped. Every word of a label is the project's own (its identifiers split into words, its strings and its comments), its feature's, or one of the plain words in the design's `data/wording.json` `plain`; a label that uses another goes back to the model with the words it failed on. On the assembly the engineer can turn the wording off and see each chip's feature title with the same meaning's digest (`word-scenarios`).
8. **answer.** It gives back three documents. The first is the scenarios document (decision 8). The second is the resolution record, one answer for each action (the design's `contracts/resolution.draft.schema.json`, contract <!--fact:record-contract-->`project-resolution.v1`<!--/fact-->). The third records the model’s alternatives, recommended default, rationale and case comparisons for each unexplained action. Keep the resolver’s verdicts distinct from the recommendation. The turn ends on `repository-transformation-result.v1` (decision 23): `TRANSFORMED` only when every step is claimed, every operation is bound and every provider stands under a kernel, and it claims no verification, which is Verify's. Every document the turn makes is kept in cloud storage by its digest at `projects/{project}/{kind}/{digest}.json` (need `store`), and the outcome names each in `documents`: the facts, the observations, each SEJ source, the scenarios document, the resolution record and the working project. The page reads each there. Nothing reaches the page any other way: no hand-back beside the outcome, and no document kept in a conversation. `TRANSFORMED` leaves no file unread (`coverage.unread` is empty). Where the project's pinned commit no longer stands on its host, the request's `revision` is the stored import's digest. The reader reads that import, and no range links to a commit.

`question.json` no longer asks the model to propose or group scenarios. Its cap (“Propose at most {most} scenarios”) and its association of each scenario with an event port are removed. How many scenarios a project has, and which actions each serves, is what the resolver answers. The inference question asks for explanations of one behavior, never for scenarios, and caps nothing. The page keeps the three documents as project edits: `scenarios/scenarios.json`, `scenarios/resolution.json` and `scenarios/inference.json`. An answer for a revision other than the one the board shows is dropped, even in the same project. The fixture twin keeps derive, observe, bind, resolve, infer, account and answer, with `infer` and `word` answered from recorded runs. The twin ends with every action at `PROPOSED` but the one the evidence can't decide, every step accounted for, with wording off and with wording on, and the meaning's digest is the same both ways.

**Reason:** the owner, 2026-12-22: “As an engineer, I want my AI agent to successfully transform an entire repository of code to canonical features, monotonic scenario circuits … There should be very little friction in this process.” And: “The very first goal for an engineer is to "transform" code to scenario circuits using the agent in SideFX.” The product decision: “Keep the existing `propose-project-scenarios` command. Resolve feature, policy and rule references through declarations.” And: “Reject a late result for a different revision, even in the same project.” The review, on the cap: “Neither constraint establishes a legitimate architectural boundary.”

### 5. Every action gets an explicit answer, never a score

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `compare-alternatives`, `check-default`, `distinguish-alternatives`, `decompose`, `infer`; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) `rules` · consumers `resolve-scenario-obligation`, `propose-project-scenarios`, `inference-model` · contracts `ruleset`, `dispositions`<!--/bound-->

The resolver is a rule set written as SEJ, the design's `data/sej/resolve-scenario-obligation.json`, run by the <!--fact:resolver-kernel-->`node`<!--/fact--> kernel. It reads an action's facts beside every obligation declared in scope. For each candidate it compares identity, policy and effects, then each case the obligation declares, expected against observed. It answers one of <!--fact:dispositions-->nine<!--/fact--> dispositions (<!--fact:disposition-ids-->`PROPOSED`, `RETAINED`, `AMBIGUOUS`, `INCOMPLETE`, `NO_MATCH`, `CONFLICT`, `STALE`, `INVALID_RULESET` and `NO_PROFILE`<!--/fact-->). Only <!--fact:resolved-ids-->`PROPOSED` and `RETAINED`<!--/fact--> put an action in a scenario. Each comparison is one of the facet verdicts <!--fact:verdict-ids-->`satisfied`, `contradicted`, `unknown`, `unbound`, `match` and `outside`<!--/fact-->, each with its glyph and tone in `data/dispositions.json`.

These dispositions are the resolution's own. They are not the verifier's results (`FIXTURE_PASSED`, `COUNTEREXAMPLE` and the rest in `sej/data/dispositions.json`), and neither is drawn as the other. A scenario's fixtures stand at the verifier's results, as today. The resolver's answer is the same in either order of declarations, and its fixtures hold that (decision 12).

**Reason:** the product decision: “If that connection cannot be established, SideFX retains the implementation and reports the specific missing fact.” A disposition names that fact, and a score would hide it.

### 6. Obligations are declared in six facets, bound by content, and their calls declared

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `account-for-steps`, `inspect-assembly`; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) `inspect-spec`, `compare-bindings` · consumers `declare-feature-obligation`, `bind-feature-obligation`, `scenarios-js`, `scenarios-sej-js` · contracts `obligations`, `feature-obligation.v1`, `feature-spec`<!--/bound-->

An obligation is declared in six facets: identity, intent, contracts, policies, evidence and bindings. Its canonical feature spec is linked by identity (the design's `data/obligations.json`, <!--fact:obligations-->twelve<!--/fact--> obligations: <!--fact:obligation-ids-->`drawing.add-one-selected-item`, `drawing.add-one-container`, `drawing.restyle-selected-item`, `drawing.move-selected-item`, `drawing.align-selected-right`, `ide.save-drawing`, `drawing.capture-drawing`, `project.read-file`, `project.write-file`, `drawing.drag-item`, `drawing.open-drawing` and `editor.start-editor`<!--/fact-->). Some are declared before Transform. The rest are the ones the agent inferred and drafted, each marked with what it was inferred from. The assembly declares <!--fact:members-->four<!--/fact--> members (<!--fact:member-ids-->`ide.save-drawing`, `drawing.capture-drawing`, `project.read-file` and `project.write-file`<!--/fact-->, the design's `data/assembly.json`): the IDE's save and the project's file reads and writes, which no button of the page presses, each with the trigger that starts it and the kernel it runs on. The evidence facet names the cases each is observed on (<!--fact:cases-->twelve<!--/fact--> in the scenes), each a setup that says which variant it expects, and the probe that observes it. Declaring is `declare-feature-obligation`. Binding to a project is `bind-feature-obligation`, which keeps the action's request and, for each operation, one of:

- the ranges of the project's circuits that discharge it, each bound by its content: its circuit, the digest of its steps and their count (`{circuit, content, steps}`);
- the capability it invokes (`invokes`), whose request it sends and whose product it takes back;
- the adapter that discharges it outside the project (`adapter`);

and, where it runs only after another operation's change, that guard (`when`: the operation and its change). Both are the catalogue's authoring, stored by the estate as given. A binding names the revision it holds from (`since`), and a revision reads the latest binding in its own lineage.

The scenario reader (`scenarios.js`) writes the scenario's SEJ from those declarations (need `declared-calls`): one step for each operation, its provider the callee, the adapter or the page's provider, and its guard where one is declared. Today each operation's expression reads the one before it (`ops[i - 1]`); that goes. Nothing reads an operation's position. Each bound range is found by its content: a run of steps in a circuit whose digest is the range's. A range found in its own circuit holds. One found in exactly one other circuit has moved, and is followed there and drawn with the move (`from → to`, by content). One found nowhere, or in more than one circuit, doesn't hold: it is `STALE`, and the agent binds it again on the next Transform. No step's or function's name or position finds a range; step names only label a range already found.

**Reason:** the review: “Project code synthesizes sequential dependencies between proposed operations”, required: “Resolve the declared execution relationships.” And the owner's rule in `project-scenarios.md`: “Extracting a helper, moving a callback to another line or replacing a provider with an equivalent one keeps the scenarios.” A name is local to a revision, and content is not.

### 7. What the engineer decides is kept

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `exception`, `retain-decision` · consumers `transformation-agent`, `retain-scenario-identity` · contracts `acts`, `identity-choice.v1`, `accepted-identity.v1`<!--/bound-->

The engineer decides one thing in the whole flow: an `AMBIGUOUS` action, which Transform brings back once with both consequences, on the candidates' chips. The engineer chooses the obligation it serves on the candidate's chip. That choice is the act `choose-obligation`, the design's <!--fact:acts-->one<!--/fact--> act (`data/acts.json`), pressed beside the answer that calls for it and naming the capability that does it (`by`). The circuit view sends it as `identity-choice.v1`, and `retain-scenario-identity` keeps it in the catalogue by project, action and revision. Its `accepted-identity.v1` names the scenarios document with the identity in it, by digest: the document Verify is asked for next. The agent never makes the choice.

Everything else is kept by Publish (decision 19). Each `PROPOSED` action's identity turns to `declared` by its declaration (`feature-obligation.v1`), which is its record, so nothing is retained for it. From then on the resolver reads the declaration as accepted and answers `RETAINED` while the facts still fit. When they no longer fit, it answers `CONFLICT`, never a silent replacement. Reject removes a scenario as today.

**Reason:** the owner, 2026-12-22, on scenes where the engineer pressed through bindings, admissions and acceptance: “are these scenes implicating that the engineer is manually fixing the code conversion to SEJ??” The product decision: “In the UI preserve accepted identities and their previous revision when proposals merge.” A question settled once doesn't come back.

### 8. The scenarios document carries its meaning and its binding

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `account-for-steps`; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) `compare-bindings` · consumers `scenarios-js` · contracts `document`, `project`<!--/bound-->

`project-scenarios.schema.json` takes on the design's `contracts/document.draft.schema.json`. Its contract id stays <!--fact:document-contract-->`project-scenarios.v1`<!--/fact-->. What it gains:

- each scenario's `actions`, and the dispositions it `stands` at; a declared member's `trigger` and `kernel`, with its basis `declared`, or `proposed` while the agent's draft is unpublished;
- each operation's ranges (`at`: a circuit, the digest of its bound steps' content and their count), or what it `invokes`, or its `adapter`, and `broken` when a bound range no longer stands;
- each unassigned range's `kind` and its step count, while Transform is still accounting for it. The kind is one of the reading's <!--fact:kinds-->six<!--/fact--> (<!--fact:kind-ids-->`entry`, `gesture`, `unresolved`, `start`, `library` and `outside`<!--/fact-->), assigned by the first of `reading.assign`'s rules that holds, and tells the agent which behavior to infer. The kind's words and glyph are the design's `data/project.json` `reading.unassigned`. A transformed revision has none;
- `coverage`: the revision's steps, how many are claimed, and how many are unassigned;
- `digests`. **Semantic** covers obligations, actions, outcomes and operations, with labels and locations left out. **Binding** covers every bound range by its content;
- `proposed.rules`, the resolver's digest, beside `proposed.run`.

The agent uses `unassigned[].says` to diagnose gaps during Transform. Reprocess older documents that lack digests before presenting a completed transformation. Changing wording moves neither digest. Moving code changes the binding digest and preserves the meaning. Compute the assembly from the document and the declarations.

**Reason:** the product decision: “Add content-based binding checks and an exhaustive assignment check.” The two digests let a person and a check tell a change of meaning from a change of location at a glance.

### 9. Evidence is kept by the revision's digest

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `read-behavior`; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) `moved` · consumers `bound-kernel` · contracts `evidence`, `observation-request.v1`, `project-observations.v1`<!--/bound-->

Transform runs each action on each case in scope through the kernel its binding names, for a page node-page in a sandboxed frame of its own, as fixtures run today (decision 4, step 2). It records four things apart: the setup, the probe before, the event and the probe after. What each action did is kept by the revision's SEJ digest at `scenarios/evidence/<digest>.json`. A revision whose SEJ has the same digest reads that evidence and runs nothing. A revision whose digest differs is observed again. Its old evidence is never relabelled with the new digest. The observations are `project-observations.v1`, asked for by `observation-request.v1` (decision 23), and are read only for a revision with the same digest: nothing carries an earlier revision's observations into a later one, and a revision with none of its own is observed, never answered from another's. The kept evidence is `project-observations.v1`, kept in cloud storage by the revision's SEJ digest like every other document. Reading kept evidence in place of running is for Transform's observations only. A Verify case, an Execute run and a Debug rerun always run again, even at a digest seen before, and no kept evidence or earlier run supplies their result. A trigger no circuit is drawn for, such as a binding-only Save, read or write, is asked for by its adapter binding (`observation-request.v1` `binding`), so every behavior is observed. Each case keeps the completions it started, copied before the probe after reads.

Today `project-page.js` reads the after-probes before the completions are copied. That is replaced, so the probe after reads what the event left (need `observe`).

**Reason:** the product decision: “Never relabel old evidence with the new digest.” And the owner, 2026-11-16: “Everything we do from now on needs to be inexpensive and cheap.”

### 10. A run lights the topology and never redraws it

<!--bound-->**Bound upstream:** [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) `inspect-fixtures`; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) `check-delivery`, `trace-handoff`, `review-execution` · consumers `invocation-join`, `verify-scenario` · contracts `assembly`<!--/bound-->

A run of a circuit, a fixture's during Verify or an executed one, is recorded through its kernels as visits. Each visit names its chip, the visit it came from, the operation it came through and the variant it reached (the design's `contracts/assembly.draft.schema.json` `$defs/traces`; the design keeps <!--fact:traces-->three<!--/fact--> recorded runs of the save in `assembly-review/observations.json`). It is joined to the assembly by run, revision, parent visit and operation (need `trace-overlay`), and held: every visit's chip is in the assembly, its parent came earlier, the operation is one its parent declares as a call to it, its result is a variant its chip declares, and the run has one root. A mismatch is reported apart, and the run is drawn only where it holds.

The runs stand as a row above the assembly (`assembly.runs`), each with its visit count. Pressed, a run turns each call it went through solid with its count and marks each chip with its visits and the variant it reached. Every chip stays where it was, and a call the run didn't take stays dashed. On a chip, the run is that chip's scenario cell (OA5), answered by its own visits. Select an operation that collects results to see each one its callee returned. Join the caller’s request to the matching child visit and the product returned to that caller by revision, run, parent and operation. A raw step count cannot prove a handoff.

The topology stays stable so the engineer can compare two runs of the same circuit. Two runs can follow the same calls in the same order and still reach different results, and the overlay shows where they part.

### 11. Where each need lands

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario · contracts `needs`<!--/bound-->

Each need is the backend's, with the beats that rely on it and what meets it (the design's `data/needs.json`, <!--fact:needs-->thirty-five<!--/fact--> needs). Write them into `docs/request-scenario-resolution-backends-2026-12-21.md` (step 1) and into the API catalogue's consumer `api-catalogue/data/consumers/scenario-resolution.json`.

**The names are settled.** *Met by* is each need's `by`: the id it is declared, published, bound and asked for under, everywhere. The coverage gate holds this table to it. Choose no other name, and ask the owner for none.

| Need | Met by | Served by | What it is |
|---|---|---|---|
| `agent` | `transformation-agent` | sfx-platform | The engineer's agent: Transform, Verify and Publish run in the agent loop under the engineer's authorization, each turn ending on its scene's outcome as its producer wrote it, classified values redacted and never refused, only a choice no case can decide brought back (decisions 4, 12, 19, 21 and 23) |
| `models` | `inference-model` and `wording-model` | sfx-platform | The inference model chooses one default and justifies it with case evidence. The wording model labels settled scenarios. Neither can authorize a draft or publish it (decisions 4 and 21). |
| `resolve-by-rule` | `propose-project-scenarios` | sfx-platform | The coding agent's command, run within Transform: derive, observe, bind, resolve, infer, account, word and answer, the rule deciding every disposition and nothing capping the scenarios (decision 4) |
| `resolver` | `resolve-scenario-obligation` | API capability catalogue | The resolver as a versioned capability, written as SEJ, published by digest, run by the kernel and proven by its fixtures |
| `declare` | `declare-feature-obligation` | API capability catalogue | An obligation declared in its six facets, its feature spec linked by identity, stored by the estate as given; a feature the agent drafted is declared this way when the engineer publishes |
| `bind` | `bind-feature-obligation` | API capability catalogue | A declared obligation bound to a project from a revision on: its request, and each operation's ranges by the digest of their content, the capability it invokes or its adapter, and its guard |
| `retain` | `retain-scenario-identity` | API capability catalogue | The engineer's one choice kept by project, action and revision, read by the resolver as accepted, its answer naming the scenarios document with the identity in it; a published identity is its declaration |
| `facts` | `read-code-into-circuit` | sfx-platform | Every file of the commit read, with no cap on files, characters or languages, and each public action's facts beside the SEJ in `project-facts.v1`: its trigger, what it reaches, its effects and reads, whether its inventory is complete, and each circuit's original lines |
| `observe` | `bound-kernel` | sfx-platform | Select the kernel by the project binding. Record the setup, the probe before, the event and the probe after apart in `project-observations.v1`, read only at their revision's own digest. The drawing example uses `node-page`. |
| `binding-content` | `scenarios-js` | sfx-platform | `live-circuit/circuit/agent/js/scenarios.js`: each range found by its content, never by a name or a position, a moved range followed, every step traced to a responsibility before Transform completes, and each selected component's original lines answered at the imported commit (`component-source.v1`, decision 22) |
| `flow-contracts` | `flow-contract-schemas` | sfx-platform | Every contract a consumer names, as a JSON Schema in `frontend/contracts/flow`, one per id, each held where its value is produced and consumed; each scene's request exactly its feature's input and its outcome exactly its feature's outcomes (decision 23) |
| `digests` | `project-scenarios-schema` | sfx-platform | `project-scenarios.schema.json` with the semantic and binding digests, the declared members, coverage and each unassigned range's kind |
| `verify` | `verify-scenario` | sfx-platform | `sej/js/verify-scenario.js`: each case on a scenario's circuit run through its kernel, reaching the outcome it declares, failures included; one that misses it fails (decision 12) |
| `publish` | `publish-project-scenarios` | sfx-platform | The coding agent's command for Publish, on `scenario-publication-request.v1`: on the engineer's one approval, given by the signed-in engineer, each drafted feature declared, and the features, circuits and fixture sets written to cloud storage only where absent, read back and receipted, or `UNPUBLISHED` with its reason; a revision whose meaning is unchanged stores only its binding (decision 19) |
| `execute` | `run-scenario-circuit` | sfx-platform | Execute project input or isolated fixtures through the integrated circuit’s bound kernels. Stream provider visits with the corresponding UI or terminal events. Keep every case and its comparison, including failures (decision 20). |
| `store` | `project-store` | sfx-platform | Cloud storage: every document of the experience kept by digest at `projects/{project}/{kind}/{digest}.json`, written only where absent, read back by digest, each held to its kind's contract where written and read (decisions 4, 12 and 19) |
| `project-files` | `sej-editor` | sfx-platform | Resolve project paths, source spans, completions, working digests and kernel frames through the same scenario and invocation identities. |
| `assembly` | `console-layout-js` | sfx-platform | `live-circuit/circuit/console-layout.js`: the assembly of a project's chips on the estate grid, its declared calls as typed connections and its band of what is left to decide, arranged apart from any run (decision 1) |
| `canonical-chip` | `ide-js` | sfx-platform | `live-circuit/circuit/agent/js/ide.js`: every scenario drawn as the ontology's chip, drilled down by its parts through the levels decision 3 names and never into a mechanic circuit, the facets lighting what they govern, any part pressed showing its responsibility, SEJ and original lines beside the case's result, the next verb on it (decisions 1 to 3 and 22) |
| `declared-calls` | `scenarios-sej-js` | sfx-platform | The scenario's SEJ written from each operation's declared ranges, call, adapter and guard, never from its position (decision 6) |
| `compile` | `compile-gherkin` | API capability catalogue | The Gherkin compiler, by rule: a canonical feature validated as it is typed and refused at the first line it can't read (a table row not closed or short of its table's cells, a scenario naming a provider no row declares); its circuit written in SEJ (the input as the given, a step for each provider row in order with the fields it takes, an outcome for each it declares, every open expression marked); and on every change that SEJ updated in place, every expression already written kept, so the feature and its SEJ never drift. While the feature is refused the SEJ stays as it last compiled. Published by digest, proven by fixtures. |
| `bind-port` | `bind-provider-port` | API capability catalogue | A provider bound by its port: the request and answer contracts of the capability that carries it out, named by reference, under the kernel its profile names, else the run's kernel through the generic capability invocation |
| `cover` | `verify-circuit-coverage` | API capability catalogue | The coverage verifier, by rule: every outcome's condition tried at each boundary value its inputs' contracts admit (each constant and enumerated value, both values of a boolean, either side of each compared number within its bounds), each input no outcome reaches named with what each condition answered there, in `circuit-coverage.v1` naming the circuit by its digest. Published by digest, proven by fixtures. |
| `generate-fixtures` | `generate-fixtures` | API capability catalogue | The fixture generator, by rule: each value a decision reads tried at its boundaries (the coverage verifier's, either side of every value a seed row holds, each key the seed rows hold and the least key its pattern admits that none holds), each input run for real against a fresh database or on the answers its providers recorded, and the run nearest each path's boundaries kept with every answer, in `fixture-generation.v1` naming the circuit by its digest; a caught run is counted, never kept |
| `generate-adapters` | `generate-adapters` | API capability catalogue | The adapter generator, by rule: a port written in every kernel's language from the engineer's recipe (`adapter-recipe.v1`), the port's contracts, the database's schema and each language's adapter rules by revision, every line credited to its rule, in `adapter-generation.v1`; a finding names its pointer and writes nothing, and a difference is mended by a rule revision that writes every port it touches again |
| `assemble` | `assemble-software` | API capability catalogue | The built software's `software-manifest.v1`: the entry its interface declares, taking the feature's input and answering its outcome, every file by its digest where cloud storage keeps it and the kernel over each provider, written only when every fixture holds and every input reaches an outcome |
| `trace-overlay` | `invocation-join` | sfx-platform | A fixture's or an executed run joined to the assembly by run, revision, parent visit and operation, each mismatch reported apart, drawn as an overlay, and an executed run's application or terminal output shown beside its circuit, tied to the same run (decisions 10 and 20) |
| `arrange-windows` | `workspace-layout-js` | sfx-platform | Every window of Project code arranged as Visual Studio Professional arranges its windows, by circuit maintenance's `js/windows.js` from the design's `data/windows.json`: splits resized and flipped, windows docked by the guides, tabbed, floated, folded to an edge, hidden, maximized and brought back, sources opened in new document groups, each mode keeping its own arrangement, nothing ever under its least size (Arrange the windows of the workspace) |
| `keep-layout` | `keep-workspace-layout` | API capability catalogue | A named window layout kept by the digest of its arrangement, `workspace-layout.v1`, written only where absent, read back and applied by its name or its key; never a file, a buffer or a digest of the project |
| `admit-program` | `admit-sej-program` | sfx-platform | Each runtime kernel admits a circuit as one SEJ program by its own program contract as it loads it, and refuses an operator its profile leaves out at its pointer, with its code, before anything runs (Prove) |
| `compare-kernels` | `compare-kernel-runs` | sfx-platform | Every fixture compared across every kernel and each compiled projection beside its kernel, the first pointer where one parts named, and the proof of the revision answered `PROVEN` only when every kernel, projection and end-to-end case agrees (Prove) |
| `project-expression` | `project-sej-expression` | API capability catalogue | An SEJ circuit written in a language by its profile, with a map from each range to its SEJ pointer, in `expression-projection.v1`; a language is a profile read by digest, never code (Edit a circuit in its language) |
| `read-expression` | `read-expression-into-sej` | API capability catalogue | One expression written in a profile's language read back into SEJ by the same forms: one SEJ edit, unchanged, or refused at its range with why, in `expression-change.v1` |
| `verify-projection` | `verify-expression-projection` | API capability catalogue | A changed expression worked out by the language's own rules beside the kernel's SEJ on every fixture's input, the first pointer where they differ named with both values, in `expression-verification.v1` |
| `apply-edit` | `apply-circuit-edit` | API capability catalogue | An accepted change applied only when its verification holds on the revision it started from, else refused naming the fixture and pointer or both revisions, in `circuit-language-edit-result.v1` |

**What each replaces.** Each of these goes when its need is served, and nothing keeps the old way beside it:

| Need | Replaces |
|---|---|
| `agent` | The steps Project code lists as unassigned for the engineer, and the scenarios the engineer accepts one by one |
| `resolve-by-rule` | The `ask` step's grouping in `docs/coding-agent/propose-project-scenarios/form.mjs`, the model's grouping request in `live-circuit/circuit/agent/js/page.js`, `question.json`'s cap of four proposed scenarios, each tied to an event port, and the press that proposes scenarios |
| `observe` | The after-probes `live-circuit/circuit/kernel/js/project-page.js` reads before the completions are copied |
| `binding-content` | Ranges resolved by name in `live-circuit/circuit/agent/js/scenarios.js` |
| `digests` | `project-scenarios.schema.json` as it stands at `4e23e6be` |
| `assembly` | The estate view's membership taken only from reached executions, with one root when none is kept, in `live-circuit/circuit/console-layout.js`; and All circuits as a list beside the board |
| `canonical-chip` | The scenario card `live-circuit/circuit/agent/js/ide.js` draws as HTML of its own |
| `declared-calls` | The sequential dependency in `live-circuit/circuit/agent/js/scenarios.js`, each operation fed the one before it |

The needs the catalogue serves are new: read the whole catalogue first, and bind an existing capability where one already does the same work, by its own id, declaring nothing twice. The rest are sfx-platform's own: its agent and the models it binds, the commands it publishes, its reader, its page kernel, its modules and a contract.

**Reason:** the owner, 2026-12-07: “The backend serves the frontend.” And, 2026-12-19: “why is this unsettled in the design?” Every need names what meets it, so none comes back as a question.

### 12. Verify runs every case and the rule on their fixtures

<!--bound-->**Bound upstream:** [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) `verify`, `check-outcomes`, `inspect-fixtures`, `inspect-effect`, `verify-counterexample`, `rules` · consumers `verify-scenario`, `bound-kernel`, `resolve-scenario-obligation` · contracts `scenario-verification-request.v1`, `fixtures`, `scenario-verification.v1`<!--/bound-->

Verify is the engineer's second request (`data/surface.json` `verbs.verify`). Its `scenario-verification-request.v1` goes to `verify-scenario`, which runs every case of every scenario and member in the transformed revision (need `verify`), and the agent's turn ends on what it answers. Each case runs through its kernel exactly as a real run is resolved, only a provider's answer mocked, each payload held to its provider's contract and each mocked answer to the contract of what it answers. A case holds only by reaching the outcome it declares, failures included: a case that declares a failure holds by reaching that failure, never by being refused (in the example, Save's mismatched readback). A case caught at a contract, a call no fixture answers, or an outcome missed fails, and Publish isn't offered while one does. The status line's *Fixtures hold* stands at how many of the cases hold. Each case stands as a fixture in its chip's Given, and pressed it runs there, its run lit (decision 10). The verifier answers `scenario-verification.v1`: `VERIFIED` only when every case, handoff and rule fixture holds, bound to the working project it ran on; a changed buffer makes it stale. The request names that working project by its `working-project.v1` digest, and the verifier reads every document it needs from cloud storage by the digests the request names, never from the agent's memory. Each case keeps its input, its mocked answers and its observed effects, so Debug starts from it. `UNVERIFIED` names at least one row that fails.

In the same turn, the deciding rule runs on its <!--fact:fixtures-->17<!--/fact--> fixtures (the design's `data/fixtures.json`): the qualification's inventory cases in the six facets, plus the same declarations in reverse order, each marked with its `twin`. Rules draws the resolver's circuit and its fixtures. Run the fixtures runs each through the kernel. In the design, `fixtureRunOf` simulates the kernel. In sfx-platform every step of every case and rule fixture goes to the kernel its binding names, and the shared engine's interpreter never stands in for it. Each holds only by reaching the disposition it declares, and a twin holds only when it answers what its twin answers. In sfx-platform the circuit and fixtures are read from the catalogue by the resolver's digest, never kept as a copy.

On a verified circuit, any input, provider, outcome or operation pressed opens the original lines it came from beside the case's result, so the team reviews the circuit against the code (decision 22).

**Reason:** the owner, 2026-12-22: “an upstream-to-downstream-consumer flow that is formally verifiable with computational fixtures.” And: “We should never get a refusal in testing mocks.” The qualification: “An ambiguous classification stays unresolved in either rule order.”

### 13. The scenes are replayed against Project code

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario · contracts `scene`, `uses`, `taken`<!--/bound-->

The editor, Assembly and Rules share state through `js/view.js` with `initial`, `begin` (the agent's turn, its words filled from the facts the data gives), `apply` (each target pressed, the six verbs among them), `seek` and `targets`. The engine under it is the design's `js/resolve.js`, which gives the facts, the run, the resolution, the record, the document, the assembly and the held trace. Take both as sfx-platform's own modules (see [Files in sfx-platform](#files-in-sfx-platform)).

The design's simulated data are the replay's kept evidence at `docs/frontend-kernel/design/resolution.json.gz`, never served. That covers its obligations and members, the inferences, evidence sets, recorded runs, wording, the resolver's fixtures, the first revision as taken, the revisions after it as SEJ edits, the source review's ranges (`data/source-review.json` `parts`, with the original files they point into), and the qualification's measurements. The reading's rules (`data/project.json` `reading`) are served, as `data/resolution/reading.json`. The source review's words (`data/source-review.json` `words`) are served, as `data/resolution/source-review.json`. `agent/frontend/resolution.test.mjs` replays every scene beat by beat from it. It holds each target a beat names to be drawn on the screen the state before it, and each beat's caption and the fields each clause shows as decision 18 says. It holds each scene's ending to its `ends`: the revision, the dispositions, the scenarios, no step unassigned, verified, published and executed where declared, and the meaning's and binding's digests same or moved as declared. Every action it resolved must stand for a feature, and the document and the record held to their contracts.

**Reason:** the design is the acceptance. The map says how many beats, and the replay holds each one. The product contract's projection fidelity: the platform ships no synthetic, example or fixture data.

### 14. No frozen panels

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario · contracts `look`, `fit`<!--/bound-->

Every window of Project code stands in the workspace the windows engine lays out (circuit maintenance's `js/windows.js`, from the design's `data/windows.json` under contract `windows`; see *Arrange the windows of the workspace*). No window has a fixed place: each is resized by its sash, docked, tabbed, floated, folded, hidden and brought back, and keeps its size and place in its mode's arrangement. The engineer's arrangement is kept in the browser and restored on the next visit.

Inside the windows, the circuit views declare their panels in `data/look.json` `panels`:

- the dock's evidence above the agent's turns (`--sr-ev`, edge `bottom`);
- the assembly and the chip open on it (`--sr-asm`, edge `bottom`);
- the resolver's circuit (`--sr-rules`, edge `bottom`).

No region's share is written as a number. Every frame of the design's stylesheet and the shell's is declared in circuit maintenance's `data/fit.json` or the design's as a panel sized by its variable, or as a block; the workspace's frames (`.wl`, `.wl-window`, the edges' slide-outs) are blocks whose size is the arrangement's. Each panel is resized by the one splitter, hidden and brought back, and keeps its size. The player's panel is the design's own and is not taken. Every drawing stands on a canvas the camera fits, and none scrolls; a chip too long for its canvas is shown by its pages, as the shared camera frames any long circuit.

**Reason:** the owner, 2026-12-11: “the UI should never have frozen panels or frozen sidebars that the user can't resize.”

### 15. Every circuit stands its runtime kernels over its providers

<!--bound-->**Bound upstream:** [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) `rules`; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) `execute-providers`, `inspect-kernel` · consumers `resolve-scenario-obligation`, `run-scenario-circuit`<!--/bound-->

Every provider a circuit draws stands under the kernel that runs it, wired once ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). The resolver runs on <!--fact:resolver-kernel-->`node`<!--/fact-->. A scenario's circuit is written by rule from its declaration: one step for each operation, carried out by node-page's <!--fact:scenario-provider-->`embody`<!--/fact--> provider over the ranges it is bound to, by the capability it invokes, or by its adapter. It runs on <!--fact:scenario-kernel-->`node-page`<!--/fact--> unless its binding names another, and a callee stands under its own binding's kernel. Its outcome is selected by the change the case observed. The page draws them with circuit maintenance's `data/kernels.json`.

**Reason:** the owner, 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.” And, 2026-12-22: “the scenario circuits from the transformation must be executabled through the kernel(s).”

### 16. The dock is the evidence of what is pressed

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `check-default`; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) `inspect-publication`, `inspect-spec`; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) `inspect-visits` · consumers `ide-js` · contracts `surface`<!--/bound-->

Pressing any status item, chip, call, band guide, facet, part, run, action, tie, step, range or fixture shows in the dock the record it is drawn from, at its exact pointer, and the process that produced it. Each kind has its own glyph and source, from the design's `data/surface.json` `evidence`:

- the assembly, and the typed call with its request and product;
- the declaration in its six facets, a facet as the declaration gives it, and its feature spec;
- the action's facts, and the resolver's answer;
- what the agent inferred, with the case that tells the candidates apart;
- the case as declared, and what it observed;
- the proof: each case's run and whether it reached its outcome;
- the publication: what was stored, where and by which digest;
- the run, visit by visit;
- each range, checked by content, and where a moved range was followed from;
- the SEJ of the part, with its value on the lit run, and the provider and kernel that realize it;
- the original source of the part: each contributing range at the imported commit, its lines highlighted, with its review link (decision 22);
- the fixture.

Each is shown in colour, with where it is read from, and pressed again it lets go. The agent's turns are a headline filled from the data's facts, with the evidence they rest on.

**Reason:** the owner, 2026-12-16: “we are verifying literally everything that is on display.” And: “We're making the engineer smarter, not lazier.”

### 17. Every scene ends on what it saves

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `transform-savings`; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) `verify-savings`; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) `publish-savings`; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) `review-execution` · consumers `console-layout-js`, `verify-scenario`, `publish-project-scenarios`, `invocation-join` · contracts `surface`<!--/bound-->

Every scene ends on Saves (the design's `data/surface.json` `gain`): a command at the end of the toolbar of every pane of Project code, the assembly's views included. It sets the way before beside this way. On one side are the judgements a person would otherwise make by hand:

- every facet the resolver compared;
- every step its scenarios placed;
- every bound range checked by content;
- every case run and held;
- every artifact stored by digest;
- every visit of a run held to its call.

On the other are the presses it took. Each count is worked out from the record, the document, the scenario reader's checks, the proof, the publication and the held runs (the design's `js/view.js` `gainOf`), and the records behind it are one press away. In sfx-platform each count is read from the real record, so nothing simulated is counted: each scene's outcome carries them as `handled`, written by its producer from its own record, and Saves reads them and works none out.

**Reason:** the owner, 2026-12-19: “The design should never yield zero productivity gain.”

### 18. Every beat serves the experience contract

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario · contracts `scene`<!--/bound-->

The design's `data/experience-contract.json` is the first upstream contract of everything above, held to circuit maintenance's `contracts/experience-contract.draft.schema.json` (the [shared engine's plan](sej-engine-integration.md) adopts that contract with the feature spec's). It declares the service <!--fact:service-->`repository-transformation`<!--/fact-->:

- its consumer, an engineer, and the goal they reach, in the owner's words;
- the surface it plays on, Project code;
- its two sides: the micro frontend (<!--fact:frontend-side-->`console-layout-js`, `ide-js`, `scenarios-js`, `scenarios-sej-js`, `invocation-join`, `sej-editor` and `workspace-layout-js`<!--/fact-->) and the backend (<!--fact:backend-side-->`transformation-agent`, `inference-model`, `wording-model`, `read-code-into-circuit`, `bound-kernel`, `propose-project-scenarios`, `resolve-scenario-obligation`, `bind-feature-obligation`, `verify-scenario`, `retain-scenario-identity`, `declare-feature-obligation`, `publish-project-scenarios`, `run-scenario-circuit`, `compile-gherkin`, `bind-provider-port`, `verify-circuit-coverage`, `generate-fixtures`, `generate-adapters`, `assemble-software`, `keep-workspace-layout`, `project-sej-expression`, `read-expression-into-sej`, `verify-expression-projection`, `apply-circuit-edit`, `admit-sej-program` and `compare-kernel-runs`<!--/fact-->), each named by the id decision 11 gives it;
- one canonical `.feature` file for each of the <!--fact:features-->nine<!--/fact--> scenes, each with its own story, input, event, outcomes and providers: <!--fact:build-scenarios-->twenty-one<!--/fact--> scenarios for Build, <!--fact:arrange-scenarios-->seventeen<!--/fact--> for Arrange, <!--fact:transform-scenarios-->fourteen<!--/fact--> for Transform, <!--fact:verify-scenarios-->eighteen<!--/fact--> for Verify, <!--fact:publish-scenarios-->twenty<!--/fact--> for Publish, <!--fact:execute-scenarios-->twelve<!--/fact--> for Execute and <!--fact:debug-scenarios-->ten<!--/fact--> for Debug. Every scenario is one step of its scene and names the providers that drive its effects.
- its consumers, each held to a consumer contract (decision 21).

Project code keeps its contract at `frontend/contracts/experience-contract.schema.json`, the service at `frontend/data/resolution/experience-contract.json` and the feature files under `frontend/data/resolution/features/`. Each scene reads its own file. `resolution-contracts.test.mjs` compares each JSON feature with the result of parsing its Gherkin through `featureOfGherkin`.

Each step demonstrates one scenario from its scene’s feature. Its ID and `serves.scenario` must match the scenario tag. The player uses `captionOf` to render Given, When and Then. It highlights the declared providers in the clauses they drive. The scenario title opens the reference. Read the rendered scenario ID, visible text with line breaks and highlighted provider IDs independently as `reference`, `caption` and `providers`.

Each beat's `shows` (the design's scene contract) says what the screen draws for each clause: `given`, `when` and `then` each name the field shown, with its glyph, its label and the value it reads from the state; `require` gives the facts those values have at that beat; and `shows.source` is the digest of the scenario's caption and providers. A scenario reworded in its feature file fails its beat until its `shows` is read again against the new words, so a caption never drifts from what the screen shows. The coverage map carries each beat's caption, providers and the fields each clause shows (`visuals`).

For each clause, `resolution.test.mjs` must also capture the evidence visible in Project code. Record the distinct fields on screen in reading order as `visuals.given`, `visuals.when` and `visuals.then`, each the field the beat's `shows` names. They stand in the Scenario run window: the step's scenario as Gherkin, a data table under each clause (circuit maintenance's `js/visual.js` `visualGherkin`). A visible field must have a value grounded in the current input, action or result. Compare those values to the contracts and run data, and in the replay to the beat's `require`. An offscreen element, a hidden transcript, a copy of the caption or a provider name alone cannot satisfy a clause. Keep the screen capture with its replay. A different field, a failed comparison or an absent visual fails the step.

A scenario names each provider that drives its effects by the words the screen uses: a provider of the service by its consumer contract's `word`, and a provider of a subject feature's own circuit by the experience contract's `providerNames`. Each name occurs in the clause it drives.

The service's sides are what the needs are met by. A side that names an id decision 11 doesn't give, or a consumer no need is met by, is a deviation in this plan, never in the code that follows it.

**Reason:** the owner, 2026-12-22: “We need to nail down the actual experience contract for the engineer once and for all.” And: “Each step in the scene is a scenario (give x, when y happens, then z is the outcome).” And: “.feature files essentially drive the captions. That makes the captions in the scenes canonical and part of the validation process once sfx-platform integrates.” And: “the caption needs to call out the providers within each scenario that drives the effects.” And: “from a UX perspective, that's our first upstream flow is from a user perspective, a user experience. What is that experience should be? That's the first contract.” And: “Each scenario/use case in the scene must describe the canonical feature given (input) when (event) then (outcome).” And: “there should be a separate feature file for each scene. Each feature file has multiple scenarios that drive the steps in the scene.” And: “conforming to feature write-ups should always settle questions.” And: “that means our feature write-ups must be clear and concise with no confusion or room for ambiguity.”

### 19. Publish persists the features and circuits by digest

<!--bound-->**Bound upstream:** [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) `publish`, `persist-features`, `inspect-publication`, `inspect-spec`, `moved`, `publish-binding` · consumers `publish-project-scenarios`, `declare-feature-obligation`, `bind-feature-obligation`, `verify-scenario` · contracts `scenario-publication-request.v1`, `published-scenarios.v1`<!--/bound-->

Publish is the engineer's third request (`data/surface.json` `verbs.publish`), offered once every case holds. One press approves the pattern across every verified feature of the revision: the `authorization` of its `scenario-publication-request.v1`, the approved pattern's digest, who approved it and when. (`publication-request.v1` is the estate's publication lifecycle's id, with another shape, and stays there.) The request goes to `publish-project-scenarios` (need `publish`), and the agent's turn ends on what it answers. The publisher:

1. declares each feature the agent drafted through `declare-feature-obligation`, in its six facets with its feature spec in Gherkin, and the estate stores it as given;
2. turns each `PROPOSED` identity to `declared`: its declaration is its record, and nothing is retained for it (decision 7);
3. persists the canonical features, their executable scenario circuits and the scenarios document in cloud storage by digest, using `projects/{project}/{kind}/{digest}.json` (`data/surface.json` `publish.at`), writing each object only where it is absent, reading it back and reusing content already stored,
4. retrieves the stored artifacts, checks their digests against the verified revision and returns `published-scenarios.v1` with the revision, feature and scenario identities, digests and storage references.

When the feature and circuit digests are unchanged, store only the new binding (`publish.same`). That's what a revision that only moves code does. The agent follows each moved range by content, transforms and verifies the revision, and Publish stores one document. The status line's *Published* item stands at the record, and pressed it shows what was stored and where. Nothing is published without the engineer's press, and the agent never presses it.

The approver is the signed-in engineer. `authorization.by` must be the identity the publisher's own run's admission records, and no other port confirms it. Otherwise, or when the verification is stale or a digest read back differs, the publisher answers `UNPUBLISHED` with its reason, and stores and names nothing. For each feature, `published-scenarios.v1` keeps where its spec, its circuit and its fixture set are kept, each with its digest. It also keeps a receipt for every object written: its kind, where it is, the digest written and the digest read back. The fixture set keeps each fixture's input and declared external answers, so Execute copies a case from it. Cloud storage is the need `store`.

**Reason:** the owner, 2026-12-22: “so there is transform, verify, and publish (persist the canonical feature(s) and scenario circuits in cloud storage)”. And the owner, 2026-11-16: “Everything we do from now on needs to be inexpensive and cheap.” Storing by digest stores nothing twice.

### 20. Execute runs a published circuit through its kernels

<!--bound-->**Bound upstream:** [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) `execute`, `execute-providers`, `check-delivery`, `inspect-output`, `inspect-visits`, `inspect-supplier`, `trace-handoff`, `inspect-refusal`, `run-fixture`, `edit-fixture`, `invalid-fixture`, `reset-fixture`, `run-integrated`, `compare-fixtures` · consumers `run-scenario-circuit`, `invocation-join`, `ide-js` · contracts `scenario-run-request.v1`, `scenario-run.v1`, `run-output.v1`, `scenario-execution-result.v1`<!--/bound-->

Execute is available after publication. The engineer selects current project input, an individual computational fixture or the integrated circuit’s complete set. The circuit view sends a `scenario-run-request.v1` straight to the scenario runner, with the circuit's content digest, the mode, the fixture (left out on project input), the input and the input's digest (`inputRevision`). Execute is no agent turn. The scenario runner carries out the request as follows.

- resolves the feature, scenario and circuit by identity and digest at the published revision;
- runs the circuit's SEJ through the kernel each provider's binding names, a callee under its own binding's kernel (in the example, Save is coordinated on Node, Capture runs on node-page, and the file reads and writes on Node);
- sends each call through its declared connection. Project runs call the bound providers directly. Only declared external answers can be controlled in isolated fixtures.
- records each visit (`scenario-run.v1`) with its parent, the operation it came through and the variant it reached, and the steps each kernel ran;
- keeps each call with its provider, kernel, request, answer and provenance, `bound` or `controlled`, and each visit a caller started with the caller's request and what it returned. A project run takes only `bound` answers.
- orders the run's events, each visit, frame and terminal chunk, by fixture, input revision, invocation, visit and sequence, in `events`;
- runs the project's interface in the kernel its binding names: a page on node-page in a sandboxed frame of its own, and a command on node.

An edited working file runs by the request's `working` digest, never the published copy, and `fixture` is required in fixture mode.

The run is drawn by decision 10's overlay on the same assembly, and `invocation-join` answers `scenario-execution-result.v1`: `EXECUTED` only when the declared outcome reached the consumer and the output belongs to this run, revision, input and circuit, otherwise `UNEXECUTED` with its reason. Beside the observed outcome it keeps the fixture's `expected`, for refused input the failing `field` and its `constraint`, and for the integrated set every case in `cases`. Each provider's result reaches the operation that consumes it, and the run ends at one of its declared outcomes. A declared failure reaches the consumer as that failure, and the effects it prevents don't happen (in the example, during a drag Capture refuses, neither file operation runs, and the editor gets `refused`).

**Fixture execution.** Select a verified case by identity and digest. Copy its input and external answers into an isolated working area and retain its original expectation. Execute every reached responsibility through its bound kernel. A provider inside the integrated circuit must consume its caller’s actual request and return its result. Keep each case’s state and external effects isolated. Reset restores the original case and reruns it. No edit changes the project, canonical fixtures, verification evidence or publication.

**Immediate feedback.** Every valid edit supersedes the previous input revision and starts a new invocation. Clear the prior result on invalid data and identify the field and constraint. Order UI frames or terminal chunks alongside their active calls by run, case, input revision, visit and event sequence. Discard late or unrelated events. Animate the project’s interface as it changes. Stream a terminal’s output channels as bytes arrive and retain its final exit status. A final screen alone cannot demonstrate what happened during the run.

**Integrated set.** One action starts every fixture of the selected entry circuit, including the active working copy. Start every other case from the original data. Keep running after a difference. Compare outcomes, values, visit order and effects, including effects a refusal should have prevented. Preserve each expected and observed result. Selecting one restores its own path, input and output. Report missing or incomplete cases. A completed set can contain differences.

**What the user received stands beside the circuit** ([the Execute feature](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature)). The transformed project decides the interface. For a project with a user interface, the run keeps the application's rendered state from this invocation and shows it beside the circuit: the user's selection, what visibly changed, and any refusal or error. For a command-line project, it keeps and shows the command, its standard output, its standard error and its exit status, in a terminal. `run-scenario-circuit` retains that output with the run's visits. `invocation-join` ties it to the run, the revision, the input, the circuit and the visits responsible for it. The output stays while the engineer inspects the circuit, and choosing another run replaces both together. A trace, a status, a digest, an earlier run or the expected result never shows what the user received. If the output is missing, or belongs to another run, the run ends `UNEXECUTED` with that reason, and nothing confirms the outcome. A missing binding, an unanswered call or a stopped run is never reported as success. A fixture's verdict, an earlier run or a publication record never stands in for the new run. Each project execution uses the existing admission. Each fixture invocation carries its own identity within the trial. Inspecting a component or selecting a completed result starts no additional run.

**Reason:** the owner, 2026-12-22: “the scenario circuits from the transformation must be executabled through the kernel(s). Hence, there needs to be a fourth scene called "execute"”. Verify answers whether a circuit meets its obligations on controlled cases. Execute answers what that same circuit did for the engineer's input.

### The SEJ project in the editor

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `browse-projects`, `open-circuit-file`, `follow-file-call`, `track-circuit`, `hide-explorer`, `restore-explorer`; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) `compare-source-files`, `verify`; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) `inspect-project-files`, `publish`; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) `run-file`; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) `inspect-sej`, `assist-edit`, `edit-sej`, `pause-file`, `step-into`, `step-over`, `step-out` · consumers `sej-editor`, `verify-scenario`, `run-scenario-circuit`, `invocation-join`, `publish-project-scenarios` · contracts `working-project.v1`<!--/bound-->

Start with the canonical Gherkin. A scenario identifies the obligation, its providers and the observable result. The original repository is read-only evidence at a commit. After transformation, the editable SEJ files are the executable source of truth. Each circuit has its own file linked to its feature and fixtures. Expand an operation to follow its declared call, including repeated calls to the same file. Follow the caller back. A comparison opens the corresponding original lines beside the SEJ.

Explorer is a left sidebar, visible by default alongside open file tabs, source comparison, Assembly, Rules, execution output and debugging. Its toggle and Ctrl+B control only layout. The assembly root selects the manifest. Selecting a chip, operation or nested call reveals the owning SEJ in the tree without replacing the drawing. Opening a file is a separate action. Retain the last selection in Rules and follow the active frame in Debug. While hidden, track new selections. On restore, expand the ancestors and scroll the selected file into view. The original tab set, edits, revision, case and paused stack survive the layout change.

Resolve completion candidates against the schema, declared providers, selected operation and pinned source. Applying a suggestion changes only the selected token in the working file. Preserve the failing revision. A changed buffer invalidates prior proof. Run a named fixture against the working content and identify that content by digest. Pause at an operation, enter its callee, step over a call or return to the next caller operation. The selected tab, highlighted line, circuit, stack, input, provider and returned value must identify the same invocation.

The catalogue prepares and verifies a manifest of paths, content digests, fixture and feature links and call references. Publish stores that verified revision in cloud storage. Exclude the imported tree, cursor state, drafts and unverified changes. The design exercises local buffers, recorded provider answers and fixture traces. The platform supplies durable working files, kernel pause and resume events, fresh provider execution and storage receipts.

### Debug a failure and verify the repair

<!--bound-->**Bound upstream:** [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) `reproduce-issue`, `locate-divergence`, `propose-fix`, `apply-fix`, `retry-failure`, `verify-fix`, `review-debugging` · consumers `run-scenario-circuit`, `invocation-join`, `ide-js`, `scenarios-js`, `transformation-agent`, `verify-scenario` · contracts `scenario-debug-request.v1`, `scenario-repair.v1`, `scenario-debug-result.v1`<!--/bound-->

The [Debug feature](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) is the sixth scene. Debug can start from Verify or Execute. The engineer needs the failure, its first cause and a reviewable change on the circuit. A successful execution of a declared refusal alone is no reason to open an issue.

1. Pass the circuit and revision digests and original fixture or invocation reference in `scenario-debug-request.v1`. Preserve the expected and observed outcomes. Reproduce with the same inputs, controlled external answers and bound kernels in isolation.
2. Compare ordered effects from the first difference. Follow the binding to the responsible operation, provider and original source. Distinguish the imported commit from a changed working line. If reproduction or localization fails, keep `ISSUE_OPEN` with the missing evidence.
3. The SideFX agent writes a bounded repair itself, in its loop, in `scenario-repair.v1` with its reason. The engineer's approval comes back in `scenario-debug-request.v1` `approval`, naming the repair by digest, who approved it and when. Only that repair is applied, and the applied repair records the approval. Show the reason, before and after code, affected consumers and revision identities. Apply the reviewed change only on an isolated working revision. Preserve the original failure, expectation and published revision.
4. Rerun the same case, then every affected scenario and downstream consumer: every scenario whose circuit calls the repaired circuit through a declared call, and every case that reaches the changed operation. Every rerun runs again. Compare the actual outcomes and prevented effects with the original obligations. Missing or failing checks keep publication blocked. `verify-scenario` answers `scenario-debug-result.v1`. `FIX_VERIFIED` names the working revision, its scenarios document and its working project by digest, everything Verify's request on the working revision names, and returns to the existing Publish flow. It grants no approval.

`scenario-repair.v1` is the proposed repair, never the verified outcome: its cause on the circuit and in the original lines, the change as SEJ before and after, every affected consumer, and its state, `PROPOSED` and then `APPLIED` with its working revision.

### Breakpoints, conditions and the application beside the step

<!--bound-->**Bound upstream:** [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) `set-breakpoint`, `condition-breakpoint`, `debug-fixtures`, `run-to-cursor`, `watch-application` · consumers `sej-editor`, `run-scenario-circuit`, `invocation-join` · contracts `debug-session.v1`, `debug-pause.v1`, `run-output.v1`<!--/bound-->

The engineer debugs SEJ as in any IDE: breakpoints, conditional breakpoints, run to cursor and stepping, with the application beside the paused step.

1. **Breakpoints.** The gutter beside a step's line, and F9 on it, toggle a breakpoint on that operation. The Breakpoints list under the editor shows each one by file and step, edits its condition and removes it. A breakpoint is the editor's, never written into an SEJ file, the manifest or a digest.
2. **Conditions.** A condition is an SEJ expression of the kernel's operators. Its field paints it as JSON as it is typed, and checks, before it can be kept, that every operator is the kernel's and that it reads only the circuit's given and the steps before the breakpoint's, listing what it reads. Kept empty, the breakpoint has no condition.
3. **The kernel evaluates a condition** on the paused step's scope (the given and every earlier step's answer), with the evaluator that runs the circuit. The editor never evaluates one. A condition the kernel refuses stops the run and shows the refusal.
4. **Debug every fixture** runs each fixture of the circuit in turn. It runs on through each breakpoint whose condition is false, lists each it passed with the value the condition had, and pauses where it holds. Continue (F5) runs on to the next. Where no file the runs reach holds a breakpoint, the session pauses on entry.
5. **Run to cursor** (Ctrl+F10 on the step's line, or the step pressed in the flow while paused) runs on to the operation under the cursor, stopping sooner only at a breakpoint that holds.
6. **The application stands beside the paused step**, as its user sees it after the last operation that ran: a UI project's screen, or a CLI project's terminal with its command, output and errors. Each step changes it, and Expand gives it the whole view. Each screen is captured from the project's own code on the fixture's input, kept by digest, never drawn.
7. **`debug-session.v1` and `debug-pause.v1`.** The editor sends `debug-session.v1` to `run-scenario-circuit` for each command: the revision and circuit digests, the fixtures, the command, every breakpoint with its condition, and the cursor. It answers `debug-pause.v1`: why it stopped, the stack, the scope, what it passed, each finished fixture's result and the screen's frame. `invocation-join` draws that frame beside the step.

The design captures its screens by running the drawing project's own `src/main.js` at each revision, attributing every change of the page to the step whose operation made it ([`scripts/screens.mjs`](../designs/sidefx-deterministic-scenario-resolution/scripts/screens.mjs), [`data/screens.json`](../designs/sidefx-deterministic-scenario-resolution/data/screens.json), held to [`contracts/screens.draft.schema.json`](../designs/sidefx-deterministic-scenario-resolution/contracts/screens.draft.schema.json)). The platform captures them from the project's run in its kernel.

**Reason:** the owner, 2026-12-22: “For debugging, we need the ability to set breakpoints so that we can step into execution and set cursor positions as well. We should also be able to see the UI (or CLI) of the application change will stepping through the code. Conditional breakpoints are a norm in software engineering, so we must support that as well.”

### Build software from a new SEJ project

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario · consumers `compile-gherkin`, `bind-provider-port`, `assemble-software`, `verify-circuit-coverage`, `sej-editor`, `ide-js`, `run-scenario-circuit`, `invocation-join`, `generate-fixtures` · contracts `software-build-request.v1`, `software-manifest.v1`, `software-build-result.v1`, `circuit-coverage.v1`, `working-project.v1`, `feature-spec`, `sej-source`, `debug-session.v1`, `debug-pause.v1`<!--/bound-->

The [Build feature](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) is the first scene. All software is built the same way from a new SEJ project, whether a CLI, a UI, an API or an agent. Transform's agent is software, and Build is how it is built. The design's example builds that agent ([`data/build.json`](../designs/sidefx-deterministic-scenario-resolution/data/build.json)). Nothing in sfx-platform is written for the example.

1. **A new project.** The engineer names it and chooses how its user reaches it: `cli`, `ui`, `api` or `agent`. The name and the choice are held to the feature's own input fields before the project is created. It opens empty, holding only its manifest.
2. **No model writes any of it.** The engineer types the feature, the SEJ the compiler leaves open, each fixture's name and each breakpoint's condition. Every tool that helps works by rule: `compile-gherkin`, `bind-provider-port`, the project editor's completions, `verify-circuit-coverage`, `generate-fixtures` and `assemble-software`. The dock is an inspector in Build, with no agent and nothing to ask.
3. **The canonical feature comes first, and the Gherkin compiler keeps the SEJ in step.** The engineer types the feature in the project editor, painted in colour as it is typed. `compile-gherkin` validates it at every keystroke and refuses it at the first line it can't read: a table row not closed or short of its table's cells, or a scenario naming a provider no row declares. The editor shows the refusal at that line and keeps the SEJ as it last compiled. Each time the feature compiles, the compiler writes the circuit in SEJ: the input as its given, a step for each provider row in order, an outcome for each the feature declares, and every expression it leaves open marked. A change that compiles updates the SEJ in place: what the feature adds is added and left open, what it drops is dropped, and every expression already written is kept. The feature and its SEJ never drift, and each step's change shows as SEJ before and after.
4. **Binding and completions, by rule.** `bind-provider-port` binds each provider by its port in one press. Its contracts are named by reference to the flow contracts, under the kernel its profile names, and a provider the feature adds later is bound by the same rule. The project editor completes each open request field from the bound ports' contracts: the value a port's request fixes, else the earlier answer of its name, by digest. A field nothing answers yet stays open until the feature gives it an answer. The engineer accepts the completions and types each outcome's condition in SEJ. The circuit view draws the circuit from that SEJ, with the kernel above each provider.
5. **Any step pressed** shows its SEJ beside its piece of the feature, linked.
6. **Every input reaches an outcome.** Once every outcome has its condition, `verify-circuit-coverage` tries each condition at the boundary values its inputs' contracts admit: each constant and enumerated value, both values of a boolean, and either side of each number a condition compares, within its bounds. It answers `circuit-coverage.v1`, naming each input no outcome reaches with what each condition answered there, and the circuit view shows it. The engineer settles it in the feature: the example declares `UNTRANSFORMED` for no choice open with steps left unplaced, with its scenario and fixture. The editor's Format document realigns the feature's tables by the same rule the compiler writes them. The compiler adds the outcome to the SEJ with its condition open, the engineer writes the condition, and the verifier, rerun on every change, finds every input reaching one outcome.
7. **Testing.** `generate-fixtures` writes a fixture for every path to an outcome, by rule (circuit maintenance's `js/paths.js`, taken as sfx-platform's own). It tries each value a decision reads at its boundaries on the answers the providers recorded on the project's own input, every other answer as recorded, and keeps the run nearest each path's boundaries. It answers `fixture-generation.v1`, and the engineer names each fixture before it is kept. Only the providers' answers are mocked. `run-scenario-circuit` runs each fixture through its kernels. A fixture holds only by reaching the outcome it declares. One a contract catches is a failure to repair, never a pass.
8. **Debugging.** A caught fixture is debugged in the editor. The runner pauses where the contract caught it, with its request beside that contract. The editor offers the completion for the field that contract requires; the engineer accepts it, and every fixture already run reruns on the repaired SEJ. A conditional breakpoint is SEJ the engineer types and the kernel evaluates on each fixture's scope, pausing only where it holds, with the same `debug-session.v1` and `debug-pause.v1` as Debug.
9. **Assembly.** Only when every fixture holds and every input reaches an outcome on the same digests does `assemble-software` write the entry the interface declares, and `software-manifest.v1`: every file by its digest and where cloud storage keeps it, and the kernel above each provider. It answers `software-build-result.v1`: `BUILT` with the manifest's digest, or `UNBUILT` naming the feature, fixture, step and side that failed (`uncovered` where an input reaches no outcome).
10. **What was built stays built.** The manifest the assembler kept is immutable. A change after it, a refused feature among them, leaves that manifest as it was: the result answers `UNBUILT` with side `changed` and names the kept manifest as `kept`, and the project is unbuilt until it is assembled again.
11. **The built software runs** on the project's own input through `run-scenario-circuit`, and the run overlay shows what its user receives.
12. **Transform names the agent it ran.** `repository-transformation-result.v1` `agent` is the `software-manifest.v1` Build assembled, by its digest.

The design writes every example of the Build contracts by playing the scene to its end ([`scripts/build-examples.mjs`](../designs/sidefx-deterministic-scenario-resolution/scripts/build-examples.mjs)). The example's fixtures are the fixture generator's on the answers Transform's first turn recorded ([`data/build/recorded.json`](../designs/sidefx-deterministic-scenario-resolution/data/build/recorded.json)), each document by its digest. [`scripts/generate-fixtures.mjs`](../designs/sidefx-deterministic-scenario-resolution/scripts/generate-fixtures.mjs) writes them, and the design's check holds each tie.

**Reason:** the owner, 2026-12-22: “The only way for the "Transform" feature can be developed is via the "Build" process. So we're missing a "Build" process where we can "build" an app (e.g., CLI, UI, API, etc.) via a "new" SEJ project. In fact, the agent that will be used to do the "Transform" needs to built.” And: “This is a "Build" feature. A transformation-agent is a bespoke feature that we're using for the example.” And: “We build software. An agent is software.” And: “the build process involves testing and debugging”. And, 2026-12-23: “we are not using inference (build agent) in this build process. We want to demonstrate how an engineer can build a transformation agent from scratch. Make sure .feature gherkin has colour in the editor. All source should have colour.” And: “we need a gherkin compiler as a provider to validate the gherkin, and autogenerate the SEJ scaffold. We need scenarios for the engineer updating the gherkin and seeing the SEJ auto-magically updating and staying in sync (no drift).” And: “that "Project code agent" should not be visible in the build scene”. And, on the deterministic providers to add to the build: “Let's spin up some agents to see what other deterministic providers we can implement in the IDE that will facilitate and automate the engineer's build process!” Then: “yes, start with the fixture generator and adapter generator”.

### Arrange the windows of the workspace

<!--bound-->**Bound upstream:** [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario · consumers `workspace-layout-js`, `keep-workspace-layout` · contracts `workspace-layout-request.v1`, `workspace-arrangement.v1`, `workspace-layout.v1`, `workspace-layout-result.v1`<!--/bound-->

The [Arrange feature](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) starts where Build ends. Every window of Project code is the engineer's to arrange, as Visual Studio Professional arranges its windows, so no tool or source is crowded out and any source can have the whole view.

1. **One engine, from data.** `workspace-layout-js` is circuit maintenance's `js/windows.js`, taken as sfx-platform's own (the [shared engine's plan](sej-engine-integration.md) adopts it with its contract `windows`). It reads the design's [`data/windows.json`](../designs/sidefx-deterministic-scenario-resolution/data/windows.json): every window with its word, its least size and, for the Explorer and the Inspector, the press that shows and hides it; each mode's first arrangement (building, editing code and the assembly each keep their own), with the Explorer and the Inspector (the agent, outside Build) folded to their edges and the Scenario run under the work; the Window menu's words; and the keys. A folded window slides out on its own when a step has something for it (a press that reveals a path in the Explorer, or opens a record, or the agent speaking) and folds again when the work moves on. A window slides out beside the work, back in the room it folded from (`slidOf`), the other windows giving way, so it never covers the work. The page hands the engine the windows it draws and draws what `windowsHtml` gives. It decides nothing about where a window stands, and names no window.
2. **An arrangement is data.** It is a tree of splits, each across or down with a share for each part, whose leaves are groups of tabs; the windows floating over it by their boxes; the windows folded to an edge; the hidden ones and where each last stood; and the one maximized (`workspace-arrangement.v1`, circuit maintenance's `$defs/arrangement`). Every press is a pure function of it.
3. **What the engineer does.** Drag a sash, or move it with the arrow keys, to resize a split. Flip a split across or down. Drag a tab onto a dock guide to dock it to an edge or tab it into a group, or anywhere else to float it, and drag a floating window by its title or its corner. Fold a tool window to its edge (Auto hide) and slide it out. Open a source in a new vertical or horizontal document group, so two sources stand side by side, each in colour. Maximize the active window and restore it with Shift+Alt+Enter. Hide a window and pick it again in the Window menu, where every window is listed. Escape cancels a move.
4. **Nothing is crowded out.** Each part of a split is drawn no smaller than the least size of the windows in it, whatever its share. At the workspace's frame (`data/windows.json` `frame`), no window stands under its least size at any step of the scene.
5. **Layouts are kept by digest.** Save window layout names the arrangement. `keep-workspace-layout` keeps it as `workspace-layout.v1` by the digest of the arrangement, written only where absent and read back. Apply window layout, or Ctrl+Alt and the layout's number, puts it back exactly. Reset window layout returns the mode to its first arrangement. A layout holds windows and shares only, never a file, a buffer or a project's digest. Its words come from the arrangement it keeps.
6. **The scene's outcome.** The page sends `workspace-layout-request.v1`, which holds exactly the feature's input fields. `workspace-layout-js` answers `workspace-layout-result.v1`: `ARRANGED` with every window placed, none under its least size and the layouts kept, or `UNARRANGED` naming the window that failed. Its `handled` counts what the scene handled.

The design writes every example of the Arrange contracts by playing the scene to its end ([`scripts/build-examples.mjs`](../designs/sidefx-deterministic-scenario-resolution/scripts/build-examples.mjs)). Its check replays each drag and key as the person makes them, holds every arrangement to the contract at every beat, and holds that no window is under its least size.

**Reason:** the owner, 2026-12-23: “As an engineer, I want to control my views in the project editor and IDE so that my software tools and panels are not crowded and I can focus on any source I want at any given time. I want the ability to resize split views, change the orientation of windows and panels just like I'm used to in Visual Studio Profressional. As an engineer, I don't want to be limited to some fixed view of my project windows.”

### Edit a circuit in its language

<!--bound-->**Bound upstream:** [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario · consumers `sej-editor`, `project-sej-expression`, `read-expression-into-sej`, `run-scenario-circuit`, `verify-expression-projection`, `apply-circuit-edit` · contracts `circuit-language-edit-request.v1`, `expression-projection.v1`, `expression-draft.v1`, `expression-change.v1`, `expression-verification.v1`, `edit-decision.v1`, `circuit-language-edit-result.v1`, `language`<!--/bound-->

The [Edit feature](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) starts on the place-order circuit Prove proved. The engineer reads and edits one of its SEJ expressions in a language they already use: Node, Java, C# or Python. Nothing changes until every fixture holds and both evaluations agree on the current revision.

1. **A language is a profile, never code.** Each language is a document under circuit maintenance's `contracts/language-profile.draft.schema.json`, read by its digest: the type and provider names, how a step, its fields and an outcome are written, how a path reads the given and a step's answer, its literals, quotes and grouping, its types, its numbers (integer width and how it divides) and its forms. A form is a pattern with its precedence and its arguments. The same forms write SEJ as source and read source back into SEJ. Circuit maintenance's `js/expression.js` is the one engine (`projectCircuit`, `readExpression`, `firstDifference`), taken as sfx-platform's own. The design's profiles are [`node.json`](../designs/sidefx-deterministic-scenario-resolution/data/languages/node.json), [`java.json`](../designs/sidefx-deterministic-scenario-resolution/data/languages/java.json), [`csharp.json`](../designs/sidefx-deterministic-scenario-resolution/data/languages/csharp.json) and [`python.json`](../designs/sidefx-deterministic-scenario-resolution/data/languages/python.json) in `data/languages`. A profile writes each SEJ operator so the language means what the kernel computes: SEJ's divide is an integer quotient truncated toward zero, written `a / b` in Java and C#, `Math.trunc(a / b)` in Node and `int(a / b)` in Python. Adding a language adds a profile and changes no code.
2. **The projection.** `project-sej-expression` writes the whole circuit in the profile's language as `expression-projection.v1`: the source, kept by digest, and a map from each range to the SEJ pointer it stands for. A selected part of the circuit highlights its range, and a pressed range names its pointer. The view is a window of its own (`language` in `data/windows.json`, one for each profile open), painted in colour by the editor's language profile.
3. **The draft is kept apart.** Edit opens the selected expression as `expression-draft.v1`. `read-expression-into-sej` reads it back into SEJ by the same forms against the circuit's steps and their answer contracts. It answers `expression-change.v1` in one of three ways: one SEJ edit, shown before and after; unchanged, when the text reads back to the SEJ it came from; or refused at the range it can't read, with why. A draft can be refused for a call outside the profile, a step the feature doesn't declare, an answer no earlier step gives, a member its contract lacks, a type or a chained comparison. A step the feature doesn't declare opens the feature, where the provider is declared first.
4. **It runs on the fixtures with the answers they recorded.** `run-scenario-circuit` replays the candidate on every fixture through its kernels, each provider answering as it recorded. A call whose request differs from the recorded one is left unanswered, and that fails. A run that reaches no outcome fails too, and the opened fixture shows the value each outcome's condition tested. Breakpoints stop the replay in the projected source with each recorded answer beside the expression that reads it.
5. **Both evaluations are compared.** `verify-expression-projection` works the expression out by the language's own rules beside the kernel's SEJ on every fixture's input. It names the first pointer, deepest first, where the two differ, with both values. Only the nodes a run evaluates are compared: a branch neither runtime takes never is. In the design that is Java's `1.2` against SEJ's integer `1`: the engineer's `* 1.0` makes Java divide as a double, and SEJ reads `1.0` as the integer it is. The proof compiles that draft as typed and runs it natively, and it parts from the kernel on the same fixture the verifier names. Its answer is `expression-verification.v1`.
6. **Only an accepted change that still holds is applied.** The page sends `circuit-language-edit-request.v1`, which holds exactly the feature's input fields, and the engineer's `edit-decision.v1`. `apply-circuit-edit` answers `circuit-language-edit-result.v1`, naming every document by digest, with one of three outcomes. `APPLIED` means the edit is on a new working revision and every open language view is rewritten from the new SEJ. `UNCHANGED` means the draft was discarded or reads back to the same SEJ. `REFUSED` names the failing fixture and pointer, the refused range, or both revision digests when the revision moved on after verification. Its `handled` counts what the scene handled.

The design writes every example of these contracts by playing the scene press by press ([`scripts/build-examples.mjs`](../designs/sidefx-deterministic-scenario-resolution/scripts/build-examples.mjs)). Its check holds every document the edit writes to its contract at every beat, and holds that the scene ends `APPLIED` on a new revision.

**Reason:** the owner, 2026-12-23, on the next scene after Arrange: “Let's proceed with this next”, and “Did you build out the scene for this???”

### Prove a capability end to end on every kernel

<!--bound-->**Bound upstream:** [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario · consumers `sej-editor`, `compile-gherkin`, `admit-sej-program`, `bind-provider-port`, `run-scenario-circuit`, `compare-kernel-runs`, `project-sej-expression`, `ide-js`, `invocation-join`, `generate-adapters`, `generate-fixtures` · contracts `end-to-end-proof-request.v1`, `program-admission.v1`, `kernel-comparison.v1`, `end-to-end-proof-result.v1`, `build-project`, `prove`<!--/bound-->

The [Prove feature](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) builds a backend capability that reads and writes a SQLite database, and a frontend capability that calls it. It proves both on Node, Java, C# and Python, then runs the two end to end. Every count the scene shows comes from a real run recorded in [`data/prove/proof.json`](../designs/sidefx-deterministic-scenario-resolution/data/prove/proof.json), never from a simulation.

1. **Two projects, one source.** Each project is a document under `contracts/build-project.draft.schema.json`. It holds its canonical feature, its stages' SEJ edits, its fixtures, the kernels each provider runs on (`profiles`), each port's recipe or hand-written implementation in each language and, for the backend, its database schema. The design's projects are [`data/projects/shop.json`](../designs/sidefx-deterministic-scenario-resolution/data/projects/shop.json), the place-order capability and its orders database, and [`data/projects/shop-web.json`](../designs/sidefx-deterministic-scenario-resolution/data/projects/shop-web.json), the order page. The page and the proof read them through one function (`projectsOf` in `scripts/bundle.mjs`), so what the scene draws is what was run.
2. **Admission comes before any run.** `admit-sej-program` writes the circuit as one SDA program, a transformation for each step's condition and expression and each outcome's condition. Each kernel's own program contract admits it as the kernel loads it, and answers `program-admission.v1`. An operator the profile leaves out, the design's `trim` under `sej-pure.v3`, is refused at its pointer with `SEJ_EXPRESSION_REJECTED` on all four kernels, and the SEJ stays as it was.
3. **The adapter generator writes the database calls.** The engineer writes each call once, as a query in the port's recipe (`adapter-recipe.v1`, held to circuit maintenance's `contracts/adapter-recipe.draft.schema.json`). `generate-adapters` writes the port in every kernel's language by rule: from the recipe, the port's contracts, the database's schema and each language's adapter rules ([`data/adapters`](../designs/sidefx-deterministic-scenario-resolution/data/adapters), each under `contracts/adapter-profile.draft.schema.json`), with circuit maintenance's `js/adapter.js` (`adapterOf`, `rulesAt`), taken as sfx-platform's own. Every line is credited to the rules that wrote it, and their revision is written into the file. It answers `adapter-generation.v1`. A finding names its pointer and nothing is written. Adding a language adds its rules and changes no code.
4. **The fixture generator keeps a fixture for every path, from real runs.** `generate-fixtures` reads the seed database through the port's recipe. It tries each value a decision reads at its boundaries, either side of every seed value it is compared with, each key the seed rows hold and the least key its pattern admits that none holds. Each input runs for real on the backend's kernel against a fresh database. For each path it keeps the run nearest its boundaries, every answer recorded from that run, and answers `fixture-generation.v1`. The project's fixtures are exactly these, each named by the engineer: the proof fails on a path with no fixture, a fixture no run produced, a branch no fixture takes or a run caught before an outcome.
5. **Every fixture runs on every kernel against a fresh database.** `run-scenario-circuit` runs the SEJ on each kernel's `TransformationProgram` and each provider call on that language's own implementation, each run on its own copy of the database. Nothing is mocked in a kernel run.
6. **The kernels are compared.** `compare-kernel-runs` compares each fixture's outcome, answer, step values and database rows across the kernels, and answers `kernel-comparison.v1`. Before its repair, the design's Java implementation reads a missing limit as `0` where the others read `null`. The comparer names `/steps/item/answer/limit` on the first fixture it parts on. The repair is a revision of Java's adapter rules, each edit at its pointer in the rules ([`data/projects/shop/repair.json`](../designs/sidefx-deterministic-scenario-resolution/data/projects/shop/repair.json)), never an edit to a file: `generate-adapters` writes that adapter again from the revised rules, and the fixture reruns on every kernel.
7. **Projectability is proven by running it.** The circuit is projected into each language by its profile and compiled: Java with `-Xlint:all -Werror`, C# with nullable checks and warnings as errors. Each projection runs natively on the same fixtures and implementations, and must agree with its kernel on outcome, answer and rows. Every projected expression must read back to the SEJ it was written from. A projection that only compiles proves nothing.
8. **The frontend calls the backend for real.** The frontend's fixtures run with their providers mocked, each held to its contract. End to end, its call to the backend runs on each kernel against a fresh database, its page provider is the real implementation, and every mocked answer must equal what the real run answered.
9. **The proof answers one revision.** `compare-kernel-runs` answers `end-to-end-proof-result.v1`. It is `PROVEN` only when every kernel agrees on every backend fixture, every projection agrees with its kernel and every end-to-end case is the same on every kernel. Otherwise it is `UNPROVEN`, naming what failed and where. Its `handled` counts what the scene handled. A proof never carries to a revision it didn't run on.

The Edit scene's drafts are in the proof too (`drafts` in [`data/prove/plan.json`](../designs/sidefx-deterministic-scenario-resolution/data/prove/plan.json)). Each draft's SEJ, projected into every language, must agree with its kernel. The text as typed is compiled and run natively in its own language, and every fixture where it parts from the kernel must be one the projection verifier named.

The design's [`scripts/prove/prove.mjs`](../designs/sidefx-deterministic-scenario-resolution/scripts/prove/prove.mjs) runs the proof against the SDA kernels and records it with the digest of every input it read. The design's bundle refuses a proof whose inputs have changed since it ran. In sfx-platform the same comparisons run through its own runtime kernels; the script shows what is compared and is never code to copy.

**Reason:** the owner, 2026-12-23: “As an engineer, I want to prove that my backend capability (e.g., database (sqllite) access) will run in all supporting languages.” And: “The engineer needs to be able to build a frontend capability and a backend capability, and then execute end-to-end.” And: “projectability needs to be proven. No BS”. And: “yes, start with the fixture generator and adapter generator”.

### 21. Every consumer holds a consumer contract

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario · consumers `transformation-agent`, `inference-model`, `wording-model`, `read-code-into-circuit`, `bound-kernel`, `propose-project-scenarios`, `resolve-scenario-obligation`, `bind-feature-obligation`, `verify-scenario`, `retain-scenario-identity`, `declare-feature-obligation`, `publish-project-scenarios`, `run-scenario-circuit`, `scenarios-js`, `scenarios-sej-js`, `console-layout-js`, `ide-js`, `invocation-join`, `sej-editor`, `compile-gherkin`, `bind-provider-port`, `assemble-software`, `verify-circuit-coverage`, `workspace-layout-js`, `keep-workspace-layout`, `project-sej-expression`, `read-expression-into-sej`, `verify-expression-projection`, `apply-circuit-edit`, `admit-sej-program`, `compare-kernel-runs`, `generate-fixtures`, `generate-adapters`<!--/bound-->

Every consumer downstream of the experience contract is declared in it with its own contract, held to circuit maintenance's `contracts/consumer-contract.draft.schema.json`: <!--fact:consumers-->thirty-three<!--/fact--> consumers, the agent and its models among them. Each says:

- its word and kind (agent, model, capability, platform or module) and the side it stands on;
- the contracts it consumes and produces, by id;
- the scenarios it serves;
- its Given, When and Then;
- what it must never do: an agent or a model holds at least one;
- how it's proven: by fixtures, by the agent loop, or by its render; an agent or a model is proven by the loop.

The flow is derived from those ids, never drawn by hand. Each scene has its own input and outcome contract. A consumer serves exactly the scenarios whose captions name it, and a feature's provider table is exactly the providers its captions name, each row of its consumer's kind. Every contract consumed is a scene's input or produced by another consumer, and every contract produced is consumed or is a scene's outcome. Within each scene a consumer fires on any one contract that is the scene's input or produced in the scene, and reads the rest by identity and digest; producing the input starts the path, consuming or producing the outcome ends it, and every provider of the scene stands on a path. Each outcome has one producer, the consumer that decides it, and reaches the engineer through a micro frontend serving its scene. Every consumer of a side is in that side's list. The transformation agent's loop holds each turn's output to its scene's outcome contract, with the contract id its producer wrote, and what fails goes back into the same conversation until it holds ([authoring-flight-foundation.md 5.1](authoring-flight-foundation.md#51-model-output-that-must-hold-a-contract-is-made-in-an-agent-loop)). The inference model's candidates are held to the obligation contract before the rule tries them, and the wording model's answer to the wording form. The inference model must recommend a default. The resolver determines which obligation holds and only the catalogue can declare it on approval.

Adopt the consumer contract with the experience contract, as `frontend/contracts/consumer-contract.schema.json`. `resolution-contracts.test.mjs` holds every consumer to it and the flow as above (Tests 1).

**Reason:** the owner, 2026-12-22: “Every downstream consumer from the original upstream experience contract must have a consumer contract, including the agents involved in the transformation.”

### 22. Any part of a circuit traces to its original lines

<!--bound-->**Bound upstream:** [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) `review-input`, `review-provider`, `review-outcome`, `review-operation`; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) `follow-binding` · consumers `scenarios-js`, `ide-js` · contracts `source-review`, `component-source.v1`<!--/bound-->

The [Verify feature](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) governs this. On a verified circuit the engineer selects an input, a provider, an outcome or an operation. The original code opens beside the circuit and the case's result, and the team reviews the circuit against the code from the link. `ide-js` keeps the selected component, the case and its result in view on the same circuit while the source shows. Selecting an operation leaves the case it was selected on lit.

`scenarios-js` answers `component-source.v1` for the selected component, from the imported revision and its bindings, never from a step's name:

- the scenario, the component, the revision and its SEJ digest;
- each contributing range, in the order the circuit runs them, even across modules: the operation it serves, the repository, the immutable commit, the file, and its first and last lines;
- each range's link, written from the project's link template (the design's `data/project.json` `from.link`), naming the commit and never a branch.

A range read from a file no circuit was drawn for names its file at the commit and no circuit. A range whose content no longer matches says `unavailable`, with its reason, and carries no lines and no link.

Which ranges a component has comes from its bindings. An input's are where its fields are read. An outcome's are where its variant is reached. An operation's are the ranges it is bound to. A provider's are those of every operation it carries out. A part with no lines of its own, such as an observation or the boundary, shows the code that contributed to its result. A module from another repository, such as an adapter, links to its own repository and commit.

Links always name the commit the project was imported at. A range at a later revision claims those lines only when its content still matches the import by decision 6's content check. Otherwise, and wherever a file the range names isn't at that commit, the component says no verified range exists at this revision (`data/source-review.json` `words.unavailable`), and no link is guessed. The source shows in colour with the shared editor renderer, the contributing lines marked and a line of context either side. Each range has Open on GitHub and Copy link. Copy link says it copied, or offers the link to select where the clipboard is refused. All locations are listed when several functions contribute. Every word is `data/source-review.json` `words`.

Replay the four review scenarios (`review-input`, `review-provider`, `review-outcome` and `review-operation`) by selecting the input, the provider, the outcome and the operation each of those steps names in the scene data (in the example, the pointer input, the page provider, the grouped outcome and Drop). Check the marked lines, and where both Open and Copy link lead, against the imported bytes. A provider shows every range its bindings give. Selecting an operation leaves its case visible.

**Reason:** the owner, 2026-12-22: “As an engineer, I want to also verify against the original code. So if I click on a scenario circuit component (operation, provider, input, outcome, etc.) from the transformation, I want to link it back to the original source in my code review with the team.”

### 23. Every contract a consumer names has its schema, and each scene ends on its own outcome

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) `transform`, `exception`; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) `verify`; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) `publish`; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) `execute`; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) `verify-fix`, `apply-fix` · consumers `transformation-agent`, `verify-scenario`, `publish-project-scenarios`, `run-scenario-circuit`, `invocation-join`, `ide-js` · contracts `repository-transformation-request.v1`, `repository-transformation-result.v1`, `scenario-verification-request.v1`, `scenario-verification.v1`, `scenario-publication-request.v1`, `published-scenarios.v1`, `scenario-run-request.v1`, `scenario-execution-result.v1`, `scenario-debug-request.v1`, `scenario-debug-result.v1`, `project-scenarios.v1`, `component-source.v1`, `scenario-run.v1`, `working-project.v1`, `scenario-repair.v1`, `project-facts.v1`, `project-observations.v1`, `sej-source`, `feature-obligation.v1`, `scenario-inference.v1`, `project-resolution.v1`, `scenario-wording.v1`, `observation-request.v1`, `accepted-identity.v1`, `identity-choice.v1`, `feature-spec`, `run-output.v1`, `circuit-selection.v1`, `project-assembly.v1`, `debug-session.v1`, `debug-pause.v1`<!--/bound-->

Every contract a consumer of the experience consumes or produces, and each scene's input and outcome, is a JSON Schema of the design's, one file per id: `contracts/flow/<id>.draft.schema.json` (<!--fact:flow-contracts-->fifty-three<!--/fact--> contracts). Adopt each as `frontend/contracts/flow/<id>.schema.json`, and hold every value to it where it is produced and where it is consumed. Each versioned one requires its own `contractId` as a constant. Each carries an example from the drawing project's own data, or is held to what the design computes: the scenarios document, the resolution record, the assembly, the model's recommendation and a run's output.

What the contracts settle:

- **Each scene ends on its own outcome.** Transform ends on `repository-transformation-result.v1`, Verify on `scenario-verification.v1`, Publish on `published-scenarios.v1`, Execute on `scenario-execution-result.v1` and Debug on `scenario-debug-result.v1`. None is wrapped in another, and each outcome's statuses are exactly its feature's outcomes. Each has one producer, the consumer that decides it. The agent's turn for Transform, Verify, Publish and Debug ends on its scene's outcome as its producer wrote it. The turn never sets a `contractId` over the producer's, and never ends on a status its scene doesn't declare.
- **`TRANSFORMED` is a transformation, never a verification.** It is answered only when every step is claimed, every operation is bound and every provider stands under a kernel. Verify proves the fixtures. A choice no case can decide ends the turn on `EXCEPTION`, with the evidence on both sides. With no choice open and steps left unplaced, the turn ends on `UNTRANSFORMED`, naming each step, never reporting them as transformed.
- **Each request is exactly its feature's input.** The circuit view holds each request to its contract before it sends it. In Transform's request, `repository` is the repository's owner and name on its host, never the project id, and `revision` is the full commit hash. Execute's request carries the circuit's content digest, the mode, the fixture (left out on project input), the input and the input's digest. Publish's `authorization` is the approved pattern's digest, who approved it and when. Debug's `evidence` is the failing fixture or invocation with its input, answers, expected outcome and observed effects.
- **Execute is no agent turn.** The circuit view sends `scenario-run-request.v1` straight to `run-scenario-circuit`, and `invocation-join` answers `scenario-execution-result.v1`. The agent never runs Execute.
- **Verify and Publish reach their outcomes without the agent's direct step.** `verify-scenario` consumes `scenario-verification-request.v1`, and `publish-project-scenarios` consumes `scenario-publication-request.v1`. The agent hands each request on and ends its turn on what comes back.
- **The publication request is `scenario-publication-request.v1`.** `publication-request.v1` is the estate's publication lifecycle's id, with another shape, and stays there.
- **`scenario-repair.v1` is the proposed repair** ([Debug a failure and verify the repair](#debug-a-failure-and-verify-the-repair)). The verified outcome is `scenario-debug-result.v1`.
- **`working-project.v1`** is the transformed project as it is edited: its import's repository and commit, the manifest of SEJ files by path and digest, each working buffer with the digest it was opened from and its own, and each fixture's working copy. Every run and every verification names the buffers it ran on by that digest.
- **`scenario-inference.v1`** is the model's one recommendation, the design's `contracts/inference.draft.schema.json` `$defs/response`, with its `contractId`. The design's simulation file around it is no contract of a reply.
- **`project-scenarios.v1`** is the design's `contracts/document.draft.schema.json` with its `contractId` fixed (decision 8). The old shape of `project-scenarios.schema.json`, and every reader of it, retire in the same step.
- **`project-facts.v1`** is produced by `read-code-into-circuit`, never worked out in the page. It reads every file of the commit with no cap on files, characters or languages, lists every file of the commit by path, digest and language (the original tree the explorer draws), lists a construct no rule writes as a hole the model reads, and answers each public action's trigger, sources, effects and reads, and each circuit's original lines. A complete inventory has no holes.
- **`project-observations.v1`** records each case's `setup`, `before`, `event` and `after` apart, with its `change` and its `request`, for one revision's digest, asked for by `observation-request.v1` (decision 9).
- **`accepted-identity.v1`** carries the evidence it was accepted on, by digest, so the resolver can tell whether it still holds, and the scenarios document with the identity in it (decision 7). `identity-choice.v1` is the engineer's one choice.
- **The project's own words** are its identifiers split into words, its strings and its comments. Every word of a label is one of them, its feature's, or one of the plain words in the design's `data/wording.json` `plain`. `scenario-wording.v1` names the meaning's digest it leaves as it is.
- **Every document travels by digest.** What a scene makes is kept in cloud storage at `projects/{project}/{kind}/{digest}.json` and named in its outcome. Every consumer reads it there by that digest. No hand-back carries anything beside an outcome.
- **Each scene can be asked from the last.** Verify's request is built from Transform's outcome, or the engineer's choice, or the debug result. Publish's comes from the verification. Execute's comes from the published fixture set. Debug's evidence comes from the failing case or run, which keeps its input, answers, expected outcome and effects.
- **Each scene's outcome carries what it handled** (`handled`), the counts Saves reads.
- **One project id.** Every contract holds a project to `^[A-Za-z0-9-]{1,80}$`, the id identity issues, a digit or a capital allowed first.
- **Classified values are redacted, never refused.** A value a declaration classifies reaches a model only through its `x-redact`: its digest, or masked where it stands. A classification on a declaration in scope never stops the transformation.
- **Captions, `serves` and the provider table agree** (decision 21). The provider kinds are `capability`, `model`, `statement`, `platform`, `agent` and `module` (circuit maintenance's `contracts/feature-spec.draft.schema.json`).
- **The catalogue's forms are whole.** `resolve-scenario-obligation`'s SEJ source is a file of sfx-platform's own repository, taken from the design's `data/sej/resolve-scenario-obligation.json` by its digest. `propose-project-scenarios`, `publish-project-scenarios` and `read-code-into-circuit` are each published from the API catalogue page in the form their consumer contracts name: discovery whole, publication beyond a local form, the reader over the whole repository. `bind-feature-obligation`, `declare-feature-obligation` and `retain-scenario-identity` are declared, published and activated there, and `transformation-agent` is bound in the catalogue generation that serves Project code. Each is done on the owner's word (decision 11).

**Reason:** the owner, 2026-12-22: “Every downstream consumer from the original upstream experience contract must have a consumer contract, including the agents involved in the transformation.” A contract named by id and held by no schema binds nothing. And: “conforming to feature write-ups should always settle questions.”

## Step 1: the governing documents, in sfx-platform

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario<!--/bound-->

Correct these first:

1. **The governing principle.** Write sfx-platform's own `docs/scenario-driven-architecture.md`, taking [the governing principle](scenario-driven-architecture.md) as text, its links made sfx-platform's own or dropped. Then, at the head of `AGENTS.md`, before every other rule, add:

   > **The experience is the first upstream contract** (`docs/scenario-driven-architecture.md`). Every artifact traces upstream to the experience it exists to fulfill and downstream to the contracts, responsibilities, circuits and physical effects that fulfill it, and evidence returns through those same identities. It stands above every other rule here. Code and documents written before 2026-12-22 are evidence of what exists, never precedent: where one differs, it's brought under the principle, and nothing new is modeled on it. Each scene has one canonical `.feature` file, and each step of the scene is one of its scenarios: Given its input, When its event, Then its outcome. The step's caption is written from it, naming the providers that drive its effects, and the screen shows every clause. The feature settles every question: what a step shows, presses and reaches is what its scenario says, and every write-up is clear and concise, each clause one plain sentence in the words the screen shows. A scene that holds several scenarios is a service, a micro frontend and the microservices behind it, declared by its experience contract, and every consumer downstream of it, agents and models included, holds a consumer contract. The agents inside the system decompose code by the same law. A model proposes the competing responsibilities behind a behavior, selects a default and justifies it with the cases that tell them apart. A rule independently confirms which holds, and only the governing process admits it. Implementation granularity never sets architectural granularity: a function redrawn as its own circuit establishes no meaning and is never drawn as one.
2. **`docs/sla/product-contract.md`:**
   - In the row *Frontend kernel*, replace “The coding agent proposes them through `propose-project-scenarios` on the person's press, and that command is drawn as not available until the catalogue serves it. A proposal stays proposed until the person accepts it.” with, as written:

     ```
     The engineer asks the coding agent to Transform the project, and it runs `propose-project-scenarios` within that turn: each public action is observed on its cases and answered by the resolver (`resolve-scenario-obligation`) run by rule through the kernel on the action's facts and the obligations declared in scope, at an explicit disposition, never a score. The agent supplies the bindings in scope. For a behavior no declaration explains, the model selects and justifies a default among competing responsibilities and the agent drafts it only after independent confirmation by the resolver; only Publish declares it, through the catalogue's authoring. Every step is accounted for. A model also words labels once identity, boundaries and bindings are fixed; it caps nothing, and with wording off the meaning's digest is the same. Each bound range holds by its content, and each operation's dependency is what its binding declares. Only a choice no case can decide comes back to the engineer, once, and a published or chosen identity is retained.
     ```
   - After the row *Formal verification*, add this row, as written:

     ```
     | Repository transformation | An engineer presses six verbs in Project code, and the coding agent does the work behind each. Build makes software of any kind (a CLI, a UI, an API or an agent, Transform's own agent included) from a new SEJ project: the circuit scaffolded from its canonical feature, completed and bound in SEJ the engineer sees before and after, every fixture run through its kernels, a caught one debugged and repaired, and the software assembled only when every fixture holds. Transform converts the project and comes back as canonical features and monotonic scenario circuits, every step accounted for and only a choice no case can decide brought back once. Verify runs every case of every scenario through its kernel to the outcome it declares, failures included, and the deciding rule on its fixtures in either order of declarations. Publish, on the engineer's one approval, declares the features through the API capability catalogue, retains each identity, and stores the features and their circuits in cloud storage by digest; a revision that only moves code stores only its binding. Execute accepts project input, editable computational fixtures or a complete integrated set. Watch application or terminal effects alongside the active calls, then inspect the expected and observed result of any case. Debug follows a failure through its source and verifies a reviewed fix on a working revision. Explorer tracks selections beside the editor and circuit views. Assembly shows the same circuits at OA2 with every scenario and declared member the ontology's canonical chip, every call a typed connection, and a run an overlay that lights paths with counts and outcomes on a stable topology. Granularity is a drill-down on the chip's own parts (OA3 to OA6, then OA8, an operation's provider and kernel), never into a function's own mechanic circuit; the six facets light the parts they govern. Any part of a verified circuit opens the original lines it came from at the imported commit, with a review link, and a range whose content can't be proven is marked unavailable. Evidence is kept by the revision's digest and never relabelled. Every scene ends on what it saves. Every scene of the service (`repository-transformation`) has one canonical feature, each beat is one of its scenarios, its caption written from it with its providers named, and each clause shown on the screen. Every consumer of the service, the agent and its models included, holds a consumer contract. | SFX platform build; the resolver, declaring, binding and retaining are the catalogue's | The six scenes, replayed against Project code (agent/frontend/resolution.test.mjs); every case and the resolver's fixtures each reaching their outcome, twins alike; each scene is done against staging by the owner (Live verification) |
     ```
3. **`AGENTS.md`:** after the frontend kernel's bullet, add:

   > An engineer presses six verbs on a project, and the coding agent does the work behind each: Build, Transform, Verify, Publish, Execute and Debug. Build makes software of any kind from a new SEJ project, Transform's agent included: scaffolded from its canonical feature, completed and bound in SEJ, tested on fixtures through its kernels, debugged and repaired, and assembled only when every fixture holds. Transform comes back as canonical features and scenario circuits with every step accounted for; nothing is left for the engineer to claim, bind, admit or accept one by one, and only a choice no case can decide comes back, once. Use the Explorer sidebar to compare the imported repository with the executable SEJ project, edit a file, run it and step across calls. In Assembly every scenario uses the ontology's chip (`console-layout.js` `wideView` on `estateGrid`) and every level beneath it a drill-down on the chip's parts, never a card, a side list or a function's own mechanic circuit. Any part of a circuit opens the original lines it came from at the imported commit, and a range whose content can't be proven is marked unavailable, never linked. Scenarios are resolved by rule (`agent/js/resolution.js`), never grouped or capped by a model: `propose-project-scenarios` runs `resolve-scenario-obligation` through the kernel. For a behavior no declaration explains, a model proposes competing responsibilities, selects a default and justifies it with the cases that tell them apart. The resolver confirms it independently, the agent drafts it, and only Publish declares it through the catalogue. A disposition is what that run reached; none is typed. A bound range holds by its content, and an operation depends on what its binding declares, never on its position. Verify holds a case only when it reaches its outcome. Execute runs current input, a working copy or the full fixture set through the integrated circuit. Each valid edit reruns immediately. Watch the application or terminal beside the active calls and inspect each case’s results. Debug reproduces a failure and verifies a reviewed fix against the same fixture and its consumers. Every consumer of the experience contract, the agent and its models included, holds a consumer contract. Each scene's steps are the scenarios of its own `.feature` file, captioned from them with their providers named and every clause shown on the screen; the feature settles every question. The view state is `agent/js/resolution-view.js`, replayed by `agent/frontend/resolution.test.mjs`.
4. **`docs/frontend-kernel/project-scenarios.md`:** rewrite *The agent's proposal* and *How the command is built* as decisions 4 to 9 say. Add the members, the two digests and the unassigned kinds to *The scenarios document*. Rewrite *What Project code shows* as decisions 1 to 3, 10, 12, 19, 20 and 22 say: the six verbs, the file workspace and connected assembly, the canonical chip, the drill-down, the run overlay, and the original lines of any part. *Open* keeps its two items.
5. **`docs/observation-altitudes.md`:** under *OA2 — Circuit Assembly*, add that the Assembly view of the transformed project opens there, its chips the scenarios the resolution writes and the members its bindings declare, as decision 1 says. Under *OA7 — Mechanic Circuit*, add that the engineer's experience never reaches it: the chip's drill-down goes from OA6 to OA8, because a function redrawn as SEJ establishes no responsibility, outcome or consumer (decision 3).
6. **`docs/request-scenario-resolution-backends-2026-12-21.md`:** a dated request, written as `request-verification-backends-2026-12-19.md` is, with decision 11's tables.
7. **`docs/frontend-kernel/README.md`:** the dated record of this adoption, kept as each step lands.

## Files in sfx-platform

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario<!--/bound-->

```
live-circuit/circuit/
  console-layout.js                 the assembly: chips on the estate grid, declared calls, the band of what is left to
                                    decide, arranged apart from any run (decision 1)
live-circuit/circuit/agent/
  js/ide.js                         the view bar, the assembly, the canonical chip with its drill-down, the next verb
                                    (decisions 1 to 3), and any part's original lines beside the case (decision 22); the
                                    HTML scenario card, the unassigned list, All circuits and the mechanic circuit removed
  js/scenarios.js                   ranges checked by content, a moved range followed, every step traced to its responsibility, the
                                    scenario's SEJ written from declared calls, never from position (decision 6), and each
                                    selected component's original lines at the imported commit (decision 22)
  js/resolution.js                  the design's js/resolve.js: facts, the run, the resolution, the record, the document,
                                    the assembly and the held trace
  js/resolution-view.js             the design's js/view.js: the state, the six verbs and the editor, Assembly and Rules (decision 13)
  js/build.js                       the design's js/build.js: Build, a new SEJ project scaffolded, completed, bound, tested,
                                    debugged and assembled, every file by its digest (Build software from a new SEJ project)
  js/windows.js                     circuit maintenance's js/windows.js, as the shared engine's plan takes it: every window of
                                    Project code arranged, each mode's arrangement kept (Arrange the windows of the workspace)
  js/project-files.js               the editor’s paths, working files, manifest and invocation frames
  js/editor.js                      the Explorer, editor, comparison and debug console
  js/resolution-camera.js           the design's js/camera.js
  frontend.css                      the design's styles/sidefx-deterministic-scenario-resolution.css, under the board's scope
  frontend/
    contracts/                      every contract the map takes, .draft dropped, each holding what is served, what is read
                                    from the catalogue and the estate, and the kept evidence; project-scenarios.schema.json
                                    replaced by the design's document; experience-contract.schema.json and
                                    consumer-contract.schema.json (decisions 18 and 21); component-source.schema.json,
                                    the answer decision 22 lists
    data/resolution/
      surface.json  look.json  fit.json  glyphs.json  uses.json  needs.json  ruleset.json  dispositions.json  acts.json
      windows.json                  the design's data/windows.json: every window, each mode's first arrangement, the Window menu
      experience-contract.json      the service, its canonical features and its consumers (decisions 18 and 21)
      build.json                    the design's data/build.json: the software the Build scene builds, and its words
      features/                     the .feature files, one for each scene, each scene's captions read from its own
      reading.json                  the design's data/project.json reading: triggers, the unassigned kinds and their rules
      source-review.json            the design's data/source-review.json words (decision 22)
    resolution.test.mjs  resolution-contracts.test.mjs  resolution-guard.test.mjs
  kernel/js/project-page.js         the probe after reads what the event left (decision 9); each visit of a run recorded with
                                    its parent and the operation it came through (decision 10)
  kernel/js/run-scenario-circuit.js a published circuit run on the engineer's input through its bound kernels (decision 20)
docs/coding-agent/transformation-agent/
  form.mjs  models.json             the agent's turn for Transform, Verify and Publish in the agent loop, and the model bound
                                    for each role (decisions 4, 12, 19 and 21)
docs/coding-agent/propose-project-scenarios/
  form.mjs  question.json           derive, observe, bind, resolve, infer, account, word, answer, run within Transform; no
                                    cap and no port association (decision 4)
docs/coding-agent/publish-project-scenarios/
  form.mjs                          declare, retain and store by digest on the engineer's approval (decision 19)
docs/frontend-kernel/design/
  resolution.json.gz                the replay's kept evidence, never served: the scenes, the obligations and members, the
                                    evidence sets, the inferences, the recorded runs, the wording, the resolver's fixtures,
                                    the first revision as taken, the later revisions as SEJ edits, the source review's
                                    ranges, and the qualification's measurements
api-catalogue/data/consumers/scenario-resolution.json   its needs (decision 11)
web-assets.mjs                      the modules and files above, and no kept evidence
```

The design's `data/taken/` holds the drawing project's first revision as Project code's Download SEJ saved it. sfx-platform reads that revision from the project itself, and keeps no copy. The design's `data/source/` holds the original files the source review shows. sfx-platform reads a project's original files from the revision it imported, and keeps no copy of them either. The resolver's SEJ and fixtures are the catalogue's, read by digest. The design's player, review page, `scripts/`, `assembly-review/` and screenshots are not served.

## Everything the design draws

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario · contracts `surface`, `look`<!--/bound-->

Build every item, in both apps and both themes. Each is in the design's data and its `js/view.js`.

**Under every view:** the status line, each item its icon, its label and its value, the full value on hover (`data/surface.json` `tiles`): the revision with its digest, discovered, resolved, steps accounted for, fixtures holding, published, and the binding's digest. Each, pressed, opens its record. In the toolbar above the view stand the project's revisions (<!--fact:revisions-->four<!--/fact-->), each pressed to show it.

**Before Transform:** the board saying the project isn't transformed yet, Transform as its one button, and the dock's suggested request.

**Assembly, OA2:**

- The chips on the estate grid, each the canonical chip with its name, its end and its foot (what it stands at or what starts it), Open circuit on its head, and a drafted chip's line; the calls between them, each from a pin over its operation, labelled, typed, dashed until a run goes through it.
- The band beneath: what is left for the engineer to decide, each a guide pressed to open it, or that every step is accounted for and nothing is left unresolved.
- The runs as a row, each with its visits; pressed, the calls it took solid with their counts and the chips it visited marked with their visits and variants.
- An executed run's output beside the circuit (decision 20): the application as this run left it, or the terminal with the command, its output, its errors and its exit status. It stays while the circuit is inspected, is replaced with the run, and where it can't be confirmed shows why.
- The next verb, while one is due.
- Wording on and off, the meaning's digest unchanged either way.

**A scenario circuit and its evidence**

- The path from the assembly, each level a crumb with its code, the one open marked.
- The chip at full size, with its actions at their dispositions (or its trigger, for a member), the six facets as guides lighting what they govern, its declaration one press away, and the next verb.
- An action tied on its candidate's chip: the candidates as tabs with their verdicts, a candidate the agent inferred marked as inferred with the trial's line, the facets as numbered ties on the parts they end on, and a tie pressed opening expected beside observed over its two ends with the verdict. Where the evidence can't decide, the choice beside it, pressed once, its change shown as SEJ before beside after.
- The scenario network beneath: a cell for each case the chip declares, lit by whether it reached its outcome; pressed, the case run on the chip with its path lit.
- Selecting an operation keeps the circuit visible and shows its responsibility, its SEJ and its binding. Following a declared call opens the called scenario with a path back.
- Selecting a provider shows the kernel that ran it and the result its caller received, each returned item checked against the visits and their parent.
- **Original source** (decision 22): an input, a provider, an outcome or an operation selected opens its original lines beside the circuit and the case's result. It shows the responsibility, then each contributing range as its file and lines at the imported commit, in colour with the lines marked and a line of context either side, with Open on GitHub and Copy link on each. Every location is listed when several contribute. Where no range is proven, it shows the unavailable note.
- The path holds only the levels decision 3 names, and nothing on it opens a function's own circuit.

**Rules:** the resolver's circuit, its kernel above it, and its fixtures as chips, each with what it expects (a twin says it is reversed). Run the fixtures; then each fixture lit by whether it reached its disposition, and pressed to light its run on the circuit.

**The dock (decision 16):** above, the evidence of what is pressed, by kind, in colour, with where it is read from. Below, the engineer's words and each of the agent's turns: a one-line headline filled from the data's facts, and the evidence it rests on. The question box and Send.

**Saves (decision 17):** pressed, the way before beside this way as two bars, what it counts, and the records behind it.

**The workspace:** every window in its group with its tabs, the sashes between splits with their flips, the folded tabs along each edge and the one slid out, the floating windows, the dock guides while a window is moved, the one maximized, and the Window menu with every window, the layouts kept and their keys (`data/windows.json`).

**The shell:** Coding agent in the rail, the trail to the view, the view bar, the Window menu, and the board's Expand.

## Coverage: every scene and screen, traced and proved

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario · contracts `scene`<!--/bound-->

The owner, 2026-12-12: “There needs to be a clear mapping in the documentation that captures all design scenes and screens, and how they need to be integrated in sfx-platform with complete traceability and validation in a data-driven approach (JSON schema and contracts) so that when the sfx-platform agent is done with a specific integration plan, it can validate that all scenes and screens are covered (leveraging screenshots, logs, contracts, css, etc.).”

This plan's coverage map names every scene of the design, with every chapter, beat and hook, the screens they end on, and the captures each screen needs: both apps and both themes at 1600 × 1000, and each scene's last screen at a phone's width. It also names the <!--fact:panels-->three<!--/fact--> panels, the contracts and the stylesheet taken from the design, each by id and digest, and the kernel every provider must stand under. It is generated from the design's data, so its counts are the design's: <!--fact:beats-->148<!--/fact--> beats and <!--fact:captures-->154<!--/fact--> captures. sfx-website's [`docs/integration/`](integration/README.md) holds its contracts, the verifier and a worked example of the ledger.

1. **Adopt the map** with the design, as `docs/coverage/scenario-resolution.json`.
2. **Write the evidence as each step lands,** with `SFX_COVERAGE=scenario-resolution`:
   - `agent/frontend/resolution.test.mjs` (Tests 2) writes each beat: held, every hook found on the screen the state before it draws, the view data's digest;
   - `agent/frontend/resolution-contracts.test.mjs` (Tests 1) writes each adopted contract held;
   - the capture tool shoots every capture with the board given the whole view, each panel on the first capture that draws it, and each capture's providers with the kernel each stands under;
   - the stylesheet check writes the design's stylesheet carried in `frontend.css`, value for value.
3. **A replay proves the views, never that anything produces what they draw.** Each scenario is fulfilled only by a real execution of the real modules that reaches its outcome on project data, or by its fixture run through the kernel with only external answers mocked. Record that execution beside the beat's replay. Never count a replay, a capture or a hand-built value as fulfillment.
4. **Run the gate** before you hand the plan back: `node tools/coverage/coverage.mjs scenario-resolution`. It exits 0 only when every item of the map is evidenced. Paste its last lines into `docs/frontend-kernel/README.md` (step 1).

<!-- coverage:begin: written by docs/integration/scripts/coverage.mjs from docs/integration/plans/scenario-resolution.json and the designs' data. Do not edit it by hand: run the tool. -->

**The map:** [`docs/integration/coverage/scenario-resolution.json`](integration/coverage/scenario-resolution.json), held to [its contract](integration/contracts/coverage.draft.schema.json). Map digest `sha256:e561fb7594a6cfebb2ecedd67a35a9d9f436f6251c42564a64d882f1ef3fbc76`. Every count here is the map's, read from the designs' data; where other prose in this plan gives a different number, the map is right.

| Design | Plays on | Replayed by | Scenes | Screens | Beats | With SEJ edits | The agent's | Hooks |
|---|---|---|---|---|---|---|---|---|
| `sidefx-deterministic-scenario-resolution` | Project code, the coding agent's IDE for a project (`/circuit/agent?frontend=project&project=<id>`) | `live-circuit/circuit/agent/frontend/resolution.test.mjs` | 9 | 34 | 148 | 0 | 8 | 157 |
| **All** | | | 9 | 34 | 148 | 0 | 8 | 157 |

**Every scene, and the screens it ends its chapters on, in order.** A scene's screen is reached by replaying the scene through that chapter's last beat.

| Scene | Screens (chapters) | Beats | With SEJ edits | The agent's |
|---|---|---|---|---|
| `sidefx-deterministic-scenario-resolution/arrange`: Arrange the windows of the workspace | `fold` · `dock` · `split` · `focus` · `layouts` | 17 | 0 | 0 |
| `sidefx-deterministic-scenario-resolution/build`: Build software from a new SEJ project | `start` · `build` · `sync` · `cover` · `test` · `ship` | 21 | 0 | 0 |
| `sidefx-deterministic-scenario-resolution/debug`: Debug a failing scenario and verify a fix | `diagnose` · `watch` · `fix` · `regression` · `stepping` | 19 | 0 | 0 |
| `sidefx-deterministic-scenario-resolution/execute`: Execute the integrated circuit and watch the application respond | `run` · `drill` · `trials` | 17 | 0 | 0 |
| `sidefx-deterministic-scenario-resolution/language`: Edit a circuit in its language | `read` · `request` · `condition` · `accept` | 14 | 0 | 0 |
| `sidefx-deterministic-scenario-resolution/prove`: Prove a capability end to end on every kernel | `backend` · `kernels` · `frontend` | 18 | 0 | 0 |
| `sidefx-deterministic-scenario-resolution/publish`: Publish the canonical features to cloud storage | `publish` · `moved` | 10 | 0 | 2 |
| `sidefx-deterministic-scenario-resolution/transform`: Transform the project into scenario circuits | `ask` · `decide` · `see` | 20 | 0 | 5 |
| `sidefx-deterministic-scenario-resolution/verify`: Verify circuits against fixtures and the original code | `verify` · `cases` · `rule` | 12 | 0 | 1 |

**The experience contract, upstream of every beat** ([the rule](scenario-driven-architecture.md)). `sidefx-deterministic-scenario-resolution` serves `repository-transformation` at `sha256:e4e18bcc0959af17877e97f004bd406348a083a41400addc45e6c16abb0fe83a`. Each of its 148 steps demonstrates a scenario in its scene’s feature. `build` reads `data/features/build-software.v1.feature`, `arrange` reads `data/features/arrange-workspace.v1.feature`, `language` reads `data/features/edit-circuit-in-language.v1.feature`, `prove` reads `data/features/prove-capability-end-to-end.v1.feature`, `transform` reads `data/features/transform-repository.v1.feature`, `verify` reads `data/features/verify-repository.v1.feature`, `publish` reads `data/features/publish-repository.v1.feature`, `execute` reads `data/features/execute-scenario-circuit.v1.feature`, `debug` reads `data/features/debug-scenario-circuit.v1.feature`. Replay checks the scenario reference, visible Given, When and Then, highlighted providers and the fields visible in the application for each clause. The caption alone cannot establish any of those fields.

**The surfaces, and the panels each declares.** Every panel is drawn with its handle and sized by its variable alone.

| Surface | Address | Drawn by | Look | Panels (variable) | Screens |
|---|---|---|---|---|---|
| Project code, the coding agent's IDE for a project | `/circuit/agent?frontend=project&project=<id>` | `live-circuit/circuit/agent/js/ide.js` | `live-circuit/circuit/agent/frontend.css` | `evidence` (`--sr-ev`) · `assembly` (`--sr-asm`) · `rules` (`--sr-rules`) | 34 |

**The captures.** every screen: the web app and the desktop app, Dark and Light, 1600 × 1000. each scene's last screen: the web app, Dark and Light, 390 × 844. 154 captures in all.

**The runtime kernels in every circuit** ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). On *Project code, the coding agent's IDE for a project*, every provider a circuit draws stands under the runtime kernel that runs it, wired to it once. The kernels are Node (Node 20.19.0), .NET (.NET 10.0.6), Java (Java 21.0.12), Python (Python 3.12.10), Node · page (Node kernel law, in the page), from `frontend-kernel/data/kernels.json` at `sha256:aeaa7c9a74de120d0d6910d1dca9fd3060517d014248105119016c0a32564520`. 17 providers have a profile that names their kernel (`triage-ticket` on Node, `invoice-late-fee` on .NET, `stock-reorder` on Java, `earnings-quality` on Python, `embody` on Node · page, `measure` on Node · page, `clock` on Node · page, `timer` on Node · page, `chance` on Node · page, `keep` on Node · page, `address` on Node · page, `exchange` on Node · page, `stream` on Node · page, `clipboard` on Node · page, `download` on Node · page, `print` on Node · page, `file` on Node · page), and a provider whose port declares its entries' language is profiled by it. Every other provider stands under the run's own kernel through the generic capability invocation: Node when the run names none. Every capture of a screen on these surfaces (154 of them) records each provider it draws, the kernel it stands under, how, and its wires to a kernel. The verifier holds each provider to this rule, and each surface to at least one capture that draws one.

**Taken from the designs.** Contracts: `sidefx-deterministic-scenario-resolution`: `ruleset`, `obligations`, `dispositions`, `fixtures`, `project`, `evidence`, `wording`, `resolution`, `document`, `assembly`, `acts`, `inference`, `taken`, `source-review`, `scene`, `surface`, `look`, `uses`, `needs`, `fit`, `run-output`, `language`, `build-project`, `prove`. Stylesheets: `sidefx-deterministic-scenario-resolution`: `styles/sidefx-deterministic-scenario-resolution.css`. Each is in the map with the digest it was taken at.

<!-- coverage:end -->

## Tests

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario<!--/bound-->

All of these are driven by the contracts, the data and the kept evidence. None types an expected word, value, selector or count.

1. **`agent/frontend/resolution-contracts.test.mjs`**: every file is registered once and served from `web-assets.mjs`, and no kept evidence is. Every document holds its contract, and every SEJ source and edit holds the shared SEJ contracts. Every scenarios document, resolution record and publication record the commands answer holds its contract. Every consumer of the experience contract holds the consumer contract, and the flow holds from input to outcome (decision 21). Each scene has a feature file of its own, and each file parses through `featureOfGherkin` to the feature the experience contract holds for its scene. Every beat serves a scenario of its own scene's feature, with the same id, and its `shows.source` is the digest of that scenario's caption and providers (decision 18). No feature file names an identity of the example project: its name, its files, its actions, its obligations or its cases, and every provider a scenario tags serves that scenario in its consumer contract.
2. **`agent/frontend/resolution.test.mjs`** replays every scene, every beat, from the kept evidence (decision 13; the coverage map's count). It holds:
   - each target a beat names, drawn on the screen the state before it;
   - the next verb drawn wherever the engineer is, and none while a choice is left;
   - each beat's rendered scenario reference, caption and highlighted providers equal to its scenario, and each clause's fields read off the screen equal to its `shows`, with the values its `require` gives (decision 18);
   - every scenario and member drawn as the canonical chip, every level beneath reached by pressing a part of it, only the levels the data names, no list of circuits beside it, and no press reaching a function's own circuit (decision 3);
   - each review step's marked lines, and where Open and Copy link lead, equal to the imported bytes at those lines, with the case still in view (decision 22);
   - each run held visit by visit, and the assembly's chips and calls the same with and without it;
   - every element the screen draws for pressing, changing the state when pressed;
   - the agent's words, naming only facts the data gives;
   - each scene's ending, at its `ends`, with no step unassigned and every action it resolved standing for a feature;
   - each scene's saving, greater than nothing (decision 17).
3. **`tools/frontend-kernel/page/propose.test.mjs`**, extended over the drawing project's first revision, holds that:
   - the resolver proposes the add controls for the add obligation, where the qualification fitted them;
   - the resolver's scenarios claim the steps the qualification's projection claimed, and Transform leaves no step unassigned;
   - `question.json` asks for no scenarios and caps none;
   - wording on and off gives the same meaning's digest;
   - an answer for another revision is dropped;
   - every case of every scenario reaches its outcome through its kernel, and every fixture of the resolver reaches its disposition, each twin answering as its twin does;
   - every source range a component answers holds the imported revision's bytes at those lines, at the immutable commit; a range whose content moved is followed, and one whose content changed is unavailable, never linked;
   - publishing a revision that only moves code reuses the stored features and circuits after their digests are checked;
   - executing a retrieved circuit produces a new run for the supplied input, with each visit tied to the declared call, provider and kernel, and the output it gave the user retained with it; a run whose output is missing or another run's ends `UNEXECUTED`.
4. **`agent/frontend/resolution-guard.test.mjs`** fails when a module names anything the data holds as a literal: an obligation or member, an action, a disposition, a verdict, a kind, an act, a verb, a case, an outcome, a trigger, a provider, a level, a facet, a scenario or a clause of its caption, a source word, an identity of the example project, or a glyph where a glyph goes (each glyph is a role in `glyphs.json`). It also fails when a glyph the data names is not in the console's sprite, and when a scenario's SEJ reads an operation by its position. It covers `console-layout.js`, `ide.js`, `scenarios.js` and `project-experience.js` with the resolution's own modules.
5. **The shared plan's tests** still hold every page's panels, and `frontend.css` fixes no size along a panel's edge. Every box the stylesheet gives a fixed size is declared in `data/resolution/fit.json` (contract `fit`) and held with the shell's by the shared `fit.js`, so no word bleeds out of a tile, chip, callout or lens.
6. **`agent/frontend/resolution-flow.test.mjs`** holds the flow contracts (decision 23). The tests in sfx-platform that expect evidence carried from an earlier revision, or a range found by its name, turn red first, and then hold the opposite:
   - every contract id a consumer names, and each scene's input and outcome, resolves to its adopted schema, each versioned one requiring its own `contractId`, and every example holds;
   - every value is held to its contract where it is produced and where it is consumed: each agent turn, the reader, the kernel, the resolver, discovery, the verifier, the publisher, the runner, the overlay and each module;
   - each turn's status is one of its scene's outcomes, and its `contractId` is its scene's outcome contract as its producer wrote it;
   - each request carries exactly its feature's input fields;
   - every consumer serves exactly the scenarios whose captions name it, every provider row has its consumer's kind, each scene's input reaches its outcome among the consumers that serve it, and the coverage map's consumer section lists every consumer;
   - evidence is read only at its revision's own digest, and a revision with none of its own is observed;
   - no range is found by a step's or a function's name or position;
   - on a real project's Transform turn, every part drawn opens at least one line range of the import;
   - the reader reads a repository with no cap on files, characters or languages;
   - a classified value reaches a model redacted, and is never refused;
   - each refusal path ends on its scene's failure: Verify on a refused run, an unanswered call and a missed outcome; Execute on a missing output and on another run's output; Debug on an unreproduced issue; Publish on an approver who isn't the run's signed-in engineer;
   - the cycle runs on a real project with the real modules, each scene's request built from the outcome before it, every document read from cloud storage by the digest an outcome names, and nothing injected but an external provider's answer in fixture mode;
   - a project id with a digit first, and one with a capital, holds every contract;
   - a project run refuses a `controlled` answer, and every step is answered by the kernel its binding names.
7. **`agent/frontend/resolution-debug.test.mjs`** holds the debugger ([Breakpoints, conditions and the application beside the step](#breakpoints-conditions-and-the-application-beside-the-step)) on the drawing project's own fixtures:
   - setting and clearing a breakpoint leaves every SEJ file and the manifest's digests as they were;
   - a condition with an operator the kernel lacks, or reading a step at or after its breakpoint, can't be kept;
   - debugging every fixture pauses exactly in the fixtures where the kernel evaluates the condition true on that fixture's scope, and lists every other one as passed with its value;
   - run to cursor pauses at the cursor's operation, or sooner at a breakpoint that holds;
   - every `debug-pause.v1` holds its contract, and its screen is the frame the project's own code drew on that fixture's input after the last step that ran, for a UI project and a CLI project alike.

## Order of work

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario<!--/bound-->

0. **The three plans first,** each by its own plan.
1. **The governing documents** (step 1).
2. **The contracts and the views, from the kept evidence.** The view bar, the contracts, the data, the assembly in `console-layout.js`, the canonical chip and its drill-down in `ide.js`, `resolution.js`, `resolution-view.js`, the camera and the stylesheet. Tests 1, 2, 4 and 5 pass, and test 6's contract checks.

   In the same step the views take over Project code's own address for every project, from the project's own reads, and the earlier IDE leaves it (decision 1). Only the kept evidence stays behind the replay. The address never does.

   **This is the first thing the owner sees.** Answer everything from the kept evidence inside an inspection browser only, as sfx-platform's live-app inspection skill describes. Tell the owner as soon as it can be seen, with the address to open in both apps, and carry on. What they see first is `transform`, from the imported source to the executable files, their links and the assembly with every step accounted for. After that comes `verify`, every case run through its kernel.
3. **The agent and its commands.** The transformation agent's turn for each verb, the models it binds, `propose-project-scenarios` as decision 4 says with `question.json` without its cap and its twin republished, and `publish-project-scenarios`. Test 3 passes.
4. **The scenario reader and the page kernel.** Declared calls, binding by content, the unassigned kinds, the evidence by digest, each run's visits recorded with their parents, `run-scenario-circuit`, and each component's original lines (decisions 6, 8, 9, 10, 20 and 22).
5. **The needs,** each served as decision 11 says, the request updated as each is served.
6. **The live verification** (below), its step 1 as soon as `agent`, `resolver` and `facts` are served, the rest as each need is.
7. **The owner's local proof,** then one push, on the owner's word.

## Live verification

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario · consumers `inference-model`, `wording-model`<!--/bound-->

The owner walks it on the drawing project, the design's example. Each step walks the scenarios of its feature, which hold for any project; the drawing project's actions and values below are what its scene data and fixtures supply.

The transformation runs on inference in two places: the competing responsibilities the inference model proposes for a behavior no declaration explains, with the default it selects and the cases that justify it, and the wording model's labels. So this plan is made now, before building, and runs as soon as step 6 can. The owner runs it in both apps against staging, then in the local proof. Each scene is walked by its feature file, scenario by scenario in order, each Given, When and Then seen on the screen and not only in the caption. The steps below are what to watch most closely.

1. **Transform.** Open the drawing project before it's transformed, and see Project code say so with Transform as its one button. Press it once, with wording off. See the agent's turn read the code, decompose it, infer what no declaration explains and account for every step. **Move right** gets two candidates (moving the item one step, or aligning it with the edge), and the model recommends the nudge. Check the model’s case predictions against the recorded effects. Only the nudge fits when there is room to move. Both explanations fit at the edge. The resolver must confirm the default in either order. Dragging an item, opening a drawing and starting the editor are accounted for as the behaviors they serve. **+ Container** comes back as the one choice, adding an item and making a group both fitting. Choose to make a group. Open the drag's circuit and see one feature connect every function a drag spans. See the assembly with every step accounted for and nothing unresolved, every chip a named scenario of a canonical feature, and the drafted ones marked. Turn wording on and see the labels change while the meaning's digest stays the same.
2. **Verify.** Press Verify. See every case run through its kernel and hold, Save's mismatch case reach the failure it declares, and *Fixtures hold* stand at all of them. Open Rules and see each fixture reach its disposition, twins alike. On the drag circuit's grouped case, select the pointer input, the page provider, the grouped outcome and Drop in turn. See each open its original lines at the imported commit beside the grouped case, every location listed where several functions contribute. Open each link and copy it, and see both land on those lines.
3. **Publish.** Press Publish. See the drafted features declared, every action `RETAINED`, and the features, their circuits and the document stored in cloud storage, each by its digest. Read them back from storage by those digests. Land a revision that only moves code. See the agent follow each moved range by content, transform and verify the revision, and Publish store only its new binding, the meaning's digest unchanged.
4. **Execute.** Select Save with the drawing as it stands and press Execute. See a new run through Node and node-page light its path on the same assembly, the file written and read back, and `saved` reach the editor. Beside the circuit, see the editor as this run left it, and then the drawing reopened from the saved file with every item and the selection restored. Start a drag and execute again. See Capture refuse, neither file operation run, `refused` reach the editor, and the editor beside the circuit still showing the active drag. Follow the call to Capture and see one row for each item, in order. Select the page provider and see which kernel supplied those rows to Save. Select the verified fixture and change the readback. See the new bytes and the difference from the original expectation immediately. Try an invalid input and check that the old result disappears. Reset and run the entire integrated fixture set. Observe the editor move with the input events and see each call light in order. Inspect the refusal, including the absent file visits. Confirm the published project and verification evidence are unchanged.
5. **Debug.** Reproduce the failing capacity case and locate the shared check. Follow the pinned original source and compare the local edit. Review a repair on a new revision and rerun the unchanged input. Inspect both affected consumers and all regression results. Confirm that the failure and original publication remain available.

**What failure looks like:**

- Project code at a project's own address drawing anything but this experience: the earlier Files and GitHub tree, a board saying the revision has no saved assembly, or Transform disabled or called unavailable;
- a step left unassigned after Transform, or a circuit drawn that isn't a named scenario of a feature or a member;
- a press the engineer must make that the agent could: a binding, an admission, an acceptance one by one;
- a choice brought back that a case could decide, or the same choice brought back twice;
- a scenario drawn as anything but the canonical chip, or a level reached from a list;
- a chip or a call that moves when a run is overlaid;
- an operation that depends on the one before it with no declaration saying so;
- a disposition decided by a model, a count of scenarios capped, or a score anywhere;
- a drafted feature declared before Publish, or anything published without the engineer's press;
- a fixture that failed to run or missed its expected outcome counted as a pass;
- a project run with a substituted provider, an internal call bypassed in a fixture, a trial that changes the project, or a new invocation answered by a previous verdict or replay,
- a fixture edit that leaves stale output, a skipped case, an application that shows only the final frame or terminal events from the wrong invocation,
- an execution confirmed without the output this run gave the user, or beside output from another run;
- a beat whose reference isn't the scenario it serves, a caption typed rather than read from its feature, or a clause the screen doesn't show;
- a function's own mechanic circuit reached from the chip;
- a source link to lines whose bytes differ from the imported revision, or to a branch instead of the commit;
- a meaning's digest that moves with wording;
- a range found by a step's or a function's name, or one that holds when its content changed;
- evidence relabelled with another revision's digest, or carried from an earlier revision into a later one;
- a turn whose `contractId` or status isn't its scene's outcome's, or `TRANSFORMED` taken for a verification;
- a classified value refused instead of redacted, or a file, a language or a character left unread;
- a run admitted by opening a view;
- a late answer drawn on the wrong revision;
- a saving that counts anything no run kept.

Each is mended where it arose (the agent's loop, a rule, a contract, a reader, the layout) and the step run again.

**Who:** the owner. You admit no run. Your walks play the scenes from the kept evidence, and they also open Project code at a real project's own address, as a person does, to see the experience there with Transform ready to press. Opening a view admits no run.

## Done

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario<!--/bound-->

Every item below holds:

- Everything in [Everything the design draws](#everything-the-design-draws) is drawn, in both apps and both themes, from real reads.
- Every project opened at Project code's own address opens on this experience, with Transform ready to press. The earlier IDE is gone from that address. A replay or capture drawn from the kept evidence proves the views. It never proves the address.
- The coverage gate (`node tools/coverage/coverage.mjs scenario-resolution`) finds every item of this plan's map evidenced: every beat of every scene held with its hooks found, every capture shot with its console clean and nothing admitted, every panel, every provider under its kernel, every contract and the stylesheet.
- The shared IDE still works and its tests cover the new workflow.
- Tests 1 to 6 pass.
- Every contract a consumer names is held by its schema where its value is produced and consumed, and each scene ends on its own outcome (decision 23).
- A transformed project has no step unassigned, and the engineer can debug an unexpected result without changing the published revision.
- No model decides a membership, a binding or a disposition anywhere in sfx-platform, nothing a model inferred is declared before Publish, and nothing caps the scenarios.
- Every consumer of the experience contract holds its consumer contract, the agent and its models included.
- For every step, the replay’s scenario identity, rendered caption and highlighted provider identities match its scene's feature file, and each clause's visible fields match its `shows`. The governing principle heads sfx-platform’s `AGENTS.md`.
- No scenario is drawn as an HTML card, no operation depends on its position, and no press reaches a mechanic circuit.
- Every input, provider, outcome and operation of a verified circuit opens its original lines at the imported commit, and no link names lines whose bytes weren't checked.
- Every need in decision 11 is served on staging.
- The owner has done the live verification against staging.
- The governing documents say what this plan says.
- The owner has used it locally and given the word to push.

## What it costs

<!--bound-->**Bound upstream:** [Build](../designs/sidefx-deterministic-scenario-resolution/data/features/build-software.v1.feature) every scenario; [Arrange](../designs/sidefx-deterministic-scenario-resolution/data/features/arrange-workspace.v1.feature) every scenario; [Language](../designs/sidefx-deterministic-scenario-resolution/data/features/edit-circuit-in-language.v1.feature) every scenario; [Prove](../designs/sidefx-deterministic-scenario-resolution/data/features/prove-capability-end-to-end.v1.feature) every scenario; [Transform](../designs/sidefx-deterministic-scenario-resolution/data/features/transform-repository.v1.feature) every scenario; [Verify](../designs/sidefx-deterministic-scenario-resolution/data/features/verify-repository.v1.feature) every scenario; [Publish](../designs/sidefx-deterministic-scenario-resolution/data/features/publish-repository.v1.feature) every scenario; [Execute](../designs/sidefx-deterministic-scenario-resolution/data/features/execute-scenario-circuit.v1.feature) every scenario; [Debug](../designs/sidefx-deterministic-scenario-resolution/data/features/debug-scenario-circuit.v1.feature) every scenario · consumers `propose-project-scenarios`, `inference-model`, `wording-model`, `bound-kernel`, `verify-scenario`, `publish-project-scenarios`, `retain-scenario-identity`, `run-scenario-circuit`, `console-layout-js`, `invocation-join`, `scenarios-js`<!--/bound-->

| What | Cost | Grows with |
|---|---|---|
| Transform | One read into SEJ and one run of `propose-project-scenarios` per revision transformed or landed: the resolver run once for each action through the kernel, and one bind per obligation in scope with no binding for the revision. The record is about 2.4 KB an action and the document about 2 KB a scenario, each a project edit | The actions, the obligations in scope and their cases |
| Inference, within Transform | A model recommendation for each unexplained action, with evidence for each alternative and an independent resolver trial. The agent returns deficient recommendations for correction. | Actions, candidate obligations and distinguishing fixtures |
| Wording | One question to the wording model per Transform, only with wording on: labels only | The scenarios |
| Observing, within Transform | One sandboxed frame per case per action. What each did is kept by the revision's digest and read again for any revision with the same SEJ | The actions and the cases |
| A revision landed | The bound ranges checked by content in the page; the resolver run again only for actions whose facts changed | What changed |
| Verify | Each case run through its kernel with only providers' answers mocked, and the resolver's fixtures through `fixtureRunOf`; no admission | The cases and the fixtures |
| Publish | One catalogue run per drafted feature declared and per identity retained, a few hundred bytes each stored by the estate; each circuit and the document stored once by digest, a circuit already stored never stored again | The features the revision changed |
| Choose | One catalogue run, a few hundred bytes stored by the estate | Nothing |
| Execute | Execute project inputs and isolated fixture sets through bound kernels. Stream the active visits and matching application or terminal events, including immediate reruns of valid edits. | Each invocation, observed effects and fixture comparison |
| Debug | Reproduce the failure, review its cause and apply an isolated fix. Verify the unchanged fixture and all affected consumers. | Failure, source, working change and regression results |
| The assembly | Computed from the document and the declarations already kept, laid out once per revision; no read, no run | The chips and their calls |
| A run overlaid | The run's visits read once by run and revision, held and kept; no admission | The visits |
| A part's original lines | Read from the project's imported files and its bindings, already kept, each range checked by its content once per revision; no run | The contributing ranges |
| Opening a view, pressing a chip, part, call, action, tie or cell | Computed from the record and the document already kept; no read, no run | Nothing |
| A panel resized | Nothing but the browser's own storage | Nothing |

Opening a view, drilling down a chip, overlaying a run or pressing a tie admits no run, starts no job and polls nothing.
