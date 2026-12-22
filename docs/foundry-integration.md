# SideFX Foundry in sfx-platform: the integration plan

**As of:** 2026-12-16. **For:** sfx-platform's coding agent.

**The design:** [`designs/sidefx-foundry/`](../designs/sidefx-foundry/README.md) in sfx-website, at the commit of 2026-12-16 that adds this plan (`git log -1 --format=%H -- docs/foundry-integration.md`). Its <!--fact:scenes-->eleven<!--/fact--> scenes (<!--fact:scene-ids-->`boundary`, `build`, `connect`, `defect`, `open`, `reconstruct`, `replace`, `resume`, `run`, `transform` and `unverified`<!--/fact-->) are this plan's acceptance. They play the intent's worked example end to end: an empty foundry connects the organization, reads sfx-springboot, reconstructs `WorkbenchService.approve()`, writes it as modules, proves them against the original and replaces it. The design names <!--fact:uses-->seventeen<!--/fact--> use cases; each of the others becomes a scene under the same contracts once the owner confirms these three, and this plan's map grows with them (see [Coverage](#coverage-every-scene-and-screen-traced-and-proved)).

**Adopt these three plans first:** [the shared SEJ engine](sej-engine-integration.md) (the engine every circuit is drawn by, the shell and its dock, the one splitter, the kernels over every provider), [the coding agent](coding-agent-integration.md) (projects, a repository read into a circuit group, profiles and the ratchet) and [the frontend kernel](frontend-kernel-integration.md) (code written as SEJ by rule with every form credited, the inspection that holds the original, the circuit and the SEJ as one selection, and `namedLayout`).

**Read against:** sfx-platform with those three plans landed on it, with a clean working tree. Above all:

- `live-circuit/circuit/shell/data/navigation.json` and the shell's bar, rail and dock;
- the shared engine (`from-sej`, `layout`, `draw`, `lights`, the SEJ strip and the feature reveal) and the camera's `framing`;
- the coding agent's reading, its profiles and its project page;
- the frontend kernel's writer, its rules as data, its credits, and its inspection.

Read this plan whole before you change anything. It makes every choice the work needs and gives each its reason. Nothing in it is open, and nothing in it is for you to decide or to ask the owner about. Where a document in sfx-platform says otherwise, step 1 corrects that document as written here. Where this plan says nothing, the design is the answer: do what it does.

**sfx-website is not the change surface.** Every change this plan names is made in sfx-platform. Change nothing in sfx-website. Nothing in sfx-platform reads, imports, links or pins sfx-website, during the work or after it:

- no importer;
- no sync;
- no tool pointed at sfx-website;
- no path or URL to it in any file.

Read this plan and the design once, as the specification, and write what they say into sfx-platform's own source. Take the design's JSON and stylesheet as text, changed only where a decision below says. From then on those files are sfx-platform's, changed in place. The adoption commit's message names the design commit it was read at. No file does.

## What the owner asked for

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario<!--/bound-->

The owner, 2026-12-16, giving the foundry its intent: “Make the GitHub-to-Capability-Estate Foundry the next major engineering initiative around which the entire platform converges.” And, asking for these scenes: “Don't deviate from the UI/UX experience. Ensure we leverage what we have. The circuit is the primary inspection surface, along with the SEJ and original code that was converted/refactored. Code quality and modularity is key in the transformation.” And: “we are never limited on what is implemented in the backend today. The design drives what needs to be evolve in the backend moving forward.”

The intent's principle is the foundry's: “Every file must be accounted for. Every behavior must be traceable. Every decision must be discoverable. Every effect must have an identifiable execution authority.” Its worked example is the design's: “Connect to sfx-springboot. Discover every capability involved in approving an execution request. Reconstruct the scenario circuits, identify shared responsibilities, generate fixtures, execute the original and proposed implementations in isolation, and report every behavioral difference. Then open the resulting circuit in the IDE. Then execute it. Then inspect it. Then authorize its replacement when the evidence is sufficient.”

## What you are building

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario · consumers `estate-foundry`, `repository-explorer`, `workspace-editor`, `circuit-view`, `modules-board`, `verification-board`, `foundry-agent`<!--/bound-->

SideFX Foundry, a place of the one shell, beside the coding agent. It turns an organization's repositories into a capability estate:

1. **Estate.** The organization's repositories, each a chip, in lanes by language. Each lane names the reading profiles it has. The measures of the modernization dashboard sit above the board. A repository that has been read holds its reconstruction, with an arrow to each repository it depends on.
2. **Work.** A repository opened to work in, as an engineer works in an IDE: its files in the explorer, an editor with four views of one selection (its source, its circuit, its SEJ, its running preview), the project's own build and tests in a terminal, their problems, and a status line that says what will run and where. Modernization is part of the same work, never a condition for it (decision 17).
3. **Repository.** Every file placed in one area. Each way in is a circuit of its own, bound by reference to the capability the ways in share, with an arrow to the repository that serves each Host operation it calls.
4. **Inspect.** The circuit whole across the top, the original code beneath it, and the SEJ of whatever is pressed in the sidebar, as one selection. A line finds its part, a part finds its lines, and every form says who wrote it.
5. **Modules.** The method's responsibilities as circuits of their own, composed in order. Each proposal is tied on the parts it concerns and decided there. The structure is counted before and after.
6. **Verify.** Every case over the circuit, what the original did beside what the circuit did, tie by tie. The rule a difference teaches, and the replacement once every case holds.

The <!--fact:views-->six<!--/fact--> views share the shell's bar, the view bar, the agent's dock and the player's controls. Every circuit is the shared engine's, with the kernel that runs each provider above it.

## Where sfx-platform stands, and what stays

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario · consumers `workspace-editor`, `circuit-view`<!--/bound-->

The three plans above give the foundry everything it stands on: the shared engine draws every circuit, the coding agent reads a repository into a circuit group and keeps projects, and the frontend kernel writes code as SEJ by rule and inspects a conversion on its circuit. The foundry adds a place and the data it reads. It changes none of them: every page does everything it does today, and its tests pass unchanged.

## What you must not do

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario<!--/bound-->

- Write no SEJ by hand, in code, data or a test. Every source is the writer's, from the code's syntax tree and the rules.
- Copy no capability, declaration or run. A way in binds the capability it reaches by reference; a module is written from its lines; a case names its answers by line.
- Show no secret's value. The GitHub token and the bearer token are vault references everywhere a model or a person can see them.
- Name no private repository the grant doesn't let the person read, and never one in anything published.
- Draw no limit as a refusal. What the backend can't do yet is a need (decision 8) and is drawn working.
- Add no review, gate, branch or pull request step between the person and the replacement. The person authorizes it, and the change is written into the repository it came from.

<!--never:begin: written by docs/integration/scripts/coverage.mjs from each consumer contract's never. Do not edit it by hand: change the contract, then run the tool. -->

Each bound is a consumer contract's own, written from the design's `data/experience-contract.json` (`consumers`, each one's `never`). The contract is the authority: to change a bound, change the contract, and sfx-platform's tests hold each consumer to its own.

- **the foundry** (`estate-foundry`) never:
  - draw a private repository by its name
  - type a count or a description a record doesn't hold
- **the explorer** (`repository-explorer`) never:
  - leave a listed path out
  - mark a file the working copy didn't change
- **the workspace** (`workspace-editor`) never:
  - let a failed or stale build be what runs
  - show a run's evidence against a revision it didn't run on
  - claim same for a run that never reached its end
- **the circuit view** (`circuit-view`) never:
  - draw a function the reader hasn't interpreted as a circuit
  - show a classified value, or a secret beyond its vault reference
- **the modules board** (`modules-board`) never:
  - draw an arrow from line order instead of a handoff
  - change a line of the original
- **the verification board** (`verification-board`) never:
  - offer the replacement while a case differs
  - count a run caught at a contract as a held case
- **the SideFX agent** (`foundry-agent`) never:
  - see a secret's value, or a classified value before it's redacted
  - write SEJ by hand
  - change a line of the original before the engineer authorizes a replacement
  - count a missed outcome or a refusal as a held case
  - ask the engineer what a feature file already answers
- **the model** (`name-source-reading`) never:
  - write a form a rule already writes
  - see a classified value before it's redacted
  - authorize its own reading
- **the vault** (`security-vault`) never:
  - hand a token's value to the agent, a model, a log or a page
- **the repository lister** (`list-source-repositories`) never:
  - skip, sample or cap a repository
  - name a private repository on a published page
- **the repository reader** (`read-source-repository`) never:
  - change the repository
  - read past the commit it names
- **the file reader** (`read-source-file`) never:
  - install, build or change anything to read a file
- **the file accounting** (`account-repository-files`) never:
  - leave a file unplaced, or place one twice
- **the entry finder** (`find-ways-in`) never:
  - copy a capability into a way in
- **the measures** (`measure-modernization`) never:
  - type a value a record doesn't give
- **the working copy** (`make-working-copy`) never:
  - make a second working copy for the same commit
  - change the provider's repository
- **the dependency lock** (`lock-dependencies`) never:
  - write the lock into the tracked source
- **the task runner** (`run-project-task`) never:
  - turn a failed build green because tests pass
  - change the tracked source
- **the environment store** (`attach-environment-file`) never:
  - write the file into the tracked source
- **the run record** (`keep-run-identity`) never:
  - bind evidence to a revision it didn't run on
  - drop an earlier run
- **the consumer host** (`launch-in-consumer`) never:
  - run a build that doesn't hold
  - reuse a page a launch changed
- **the frontend parser** (`parse-frontend-syntax`) never:
  - lose a node's span or line
- **the Java parser** (`parse-java-syntax`) never:
  - lose a node's span or line
- **the code reader** (`read-code-into-circuit`) never:
  - write SEJ by hand
  - leave a hole drawn as a circuit
- **the Java reading rules** (`read-java-into-sej`) never:
  - write a form no rule of its revision covers
- **the signature reader** (`read-collaborator-signatures`) never:
  - invent a field name
- **the classifier** (`classify-personal-data`) never:
  - let a classified value reach a model, a log or a fixture unredacted
- **the element finder** (`page-find`) never:
  - answer an element the page doesn't hold
- **the attribute reader** (`page-read-attribute`) never:
  - change the page
- **the attribute writer** (`page-write-attribute`) never:
  - write a value the step didn't send
- **the comparison** (`compare-circuit-parity`) never:
  - claim same for a run that never reached its end
  - drop the run before it from history
- **the bound kernel** (`invoke-bound-capability`) never:
  - call when the circuit ends before the step
  - answer for a capability that never returned
- **the Java provider profile** (`java-provider-call`) never:
  - profile a provider onto a kernel its binding doesn't name
- **the module writer** (`write-module-boundary`) never:
  - create code the original doesn't hold
  - reorder an effect
- **the tie checker** (`tie-module-proposals`) never:
  - accept or decline a proposal itself
- **the case finder** (`derive-cases-from-tests`) never:
  - drop an assertion
  - leave a branch without a case
- **the original runner** (`run-original-program`) never:
  - run against a live provider
  - share state between cases
- **the parity check** (`compare-original-and-circuit`) never:
  - count a case caught at a contract as held
  - hide a difference behind a matching end
- **the rule learner** (`learn-reading-rule`) never:
  - mend a difference by editing SEJ
  - keep a rule no case proved
- **the replacement writer** (`commit-replacement`) never:
  - replace while a case differs
  - commit without the engineer's authorization

<!--never:end-->

## Decisions

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario<!--/bound-->

### 1. A place of the one shell

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) `estate-empty`, `open-repository-record`, `browse-files`; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) `open-snapshot`; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) `open-capability`, `ask-for-modules`; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) `run-in-isolation` · consumers `estate-foundry`, `repository-explorer`, `workspace-editor`, `circuit-view`, `modules-board`, `verification-board` · contracts `surface`, `look`<!--/bound-->

SideFX Foundry is a place of the shell at `/circuit/estate-foundry`, in the rail after the coding agent, glyph `hexagons`. It has <!--fact:views-->six<!--/fact--> views in the view bar, as the design's `data/surface.json` `views` lists them: Estate, Repository, Inspect, Modules and Verify. The trail reads the place, the organization, the repository and the view. The agent's dock is the shell's one dock, beside every view.

**Reason:** “Don't deviate from the UI/UX experience. Ensure we leverage what we have.” A place of the shell is how every other surface stands.

### 2. GitHub is a source provider, through the vault

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) `request-access`, `grant-access`, `list-repositories`, `ask-agent`, `read-repository`; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) `find-repository`, `open-snapshot` · consumers `security-vault`, `list-source-repositories`, `read-source-repository`, `read-source-file`, `foundry-agent` · contracts `org`, `repo`, `organization-connection.v1`, `vault-reference.v1`, `repository-listing.v1`, `repository-snapshot.v1`, `source-file.v1`<!--/bound-->

Connecting an organization asks the person for a read-only installation token, kept in the security vault (`vault:github-<organization>`, the form Security's `reference.pattern` holds). The person adds, grants, rotates and revokes it there. The foundry, the agent and every model see only the reference; the host puts the value in place when the foundry calls GitHub. Listing the organization and reading a repository at a commit are capabilities of the API catalogue (`list-source-repositories`, `read-source-repository`), admitted through `POST /runs`. The listing keeps each repository's name, language, size, last push, and whether it is private, archived or a fork. What the design keeps is the organization's listing as `gh repo list` gave it on <!--fact:taken-->2026-12-17<!--/fact--> (<!--fact:repositories-->157<!--/fact--> repositories). In the app every repository the grant reads is named; the design, published with the public website, names a private one only where the intent names it.

**Reason:** the owner: “Secrets are the person's, never a model's.” And the intent: “GitHub becomes another provider of source material to an existing transformation process.”

### 3. Every file is accounted for

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) `read-repository`, `browse-files`, `inspect-area`, `files-accounted` · consumers `account-repository-files`, `find-ways-in` · contracts `accounting`, `file-accounting.v1`, `ways-in.v1`<!--/bound-->

A repository's files are each placed in exactly one area by the first rule of `data/accounting.json` their path matches (<!--fact:areas-->11<!--/fact--> areas; sfx-springboot's <!--fact:files-->1,481<!--/fact--> files at <!--fact:commit-->`8f0f340`<!--/fact-->). The last rule takes every path, so nothing is unplaced. Each area says what the foundry makes of it, as the intent's table maps a construct to its representation. The Repository view draws an area as a tile with its count, its sample in the popup. The rules are data with the design's contract; a new kind of repository gets rules, never code.

**Reason:** the intent: “Every file must be accounted for.”

### 4. Java is written as SEJ by rule, every form credited

<!--bound-->**Bound upstream:** [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) `open-capability`, `credit-rules`, `credit-plain`, `inspect-decided-value`, `inspect-request`, `inspect-table-update`, `inspect-outcome` · consumers `parse-java-syntax`, `read-java-into-sej`, `read-collaborator-signatures`, `classify-personal-data` · contracts `rules`, `syntax-tree.v1`, `sej-source.v1`, `collaborator-signatures.v1`, `classified-values.v1`<!--/bound-->

The foundry reads Java as the frontend kernel reads JavaScript: into its syntax tree, then the SEJ written by rule from the same tree. The design's `js/java.js` is the tree (statements, and expressions by precedence, each node with its span and lines) and `js/writer.js` the writer. The rules are `data/rules.json`: <!--fact:statement-rules-->16<!--/fact--> statement rules (each a directive the writer carries out), <!--fact:call-rules-->9<!--/fact--> call rules (a collaborator's method, a Host operation by its name, a JDBC statement read column by column, the clock host) and <!--fact:expression-rules-->29<!--/fact--> expression rules (each an SEJ template over the node's parts), each in a profile (java, spring, jackson) with the revision that added it. The writer names no construct, class or method. Every form is credited as it is written: to its rule, its profile, its revision and the lines it read; to a plain read; or to the model. A node nothing writes is a hole, listed. A call's request is named as the code names it: by the member's own parameters, or by the collaborator's declaration read from the repository.

In sfx-platform the tree and the writer are one pure module pair, `estate-foundry/js/java.js` and `estate-foundry/js/writer.js`, taken from the design with the rules as data. The page runs them to draw and compare. The catalogue's reader runs the same modules when it authors (need `java-syntax`, `java-rules`), as `read-code-into-circuit` runs the frontend kernel's for JavaScript.

**Reason:** the owner, 2026-12-12: “The mechanics in node code can be easily extracted so that we rely on the model for very little inference.” The same holds for Java.

### 5. The model's share is kept by line

<!--bound-->**Bound upstream:** [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) `credit-model` · consumers `name-source-reading` · contracts `model`, `model-reading.v1`<!--/bound-->

What the model does is `data/model.json`, keyed by the line it read: each outcome's name (with the code's own message as its sentence where the code has one), each input's type, each failure the code meets only by crashing, a node no rule writes, the purpose and each step's name. Kept by line, it follows its code into every writing: the method whole, its modules, a merge. Classified values (`session.principalId` as personal data, `session.bearer` as a secret) are marked, redacted before any model reads the circuit, and the token is only ever shown as its vault reference.

**Reason:** the owner, 2026-12-16: “With inference, we should be able to establish meaning in the circuit.” And the model does very little, so what it does is kept where it can be checked.

### 6. Modules are written by the writer, at a boundary with revisions

<!--bound-->**Bound upstream:** [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) `ask-for-modules`, `write-modules`, `inspect-module`, `tie-merge-site`, `accept-merge`, `tie-split`, `decline-split` · consumers `write-module-boundary`, `tie-module-proposals`, `modules-board` · contracts `boundary`, `module-boundary.v1`, `proposal-ties.v1`<!--/bound-->

A method's module boundary is data (`data/boundary.json`): each revision names the lines of each module and creates nothing. The writer writes each module from its lines by the same rules, as a scenario circuit of its own. A module is given what it reads from before it and hands back what is read after it, with the outcome it reached (extract method). The method becomes the composition that runs its modules in order, ending where a module ends. A merge writes code found the same at several sites once, as a module each site runs. `approve()` has <!--fact:modules-->six<!--/fact--> modules at revision 2 (<!--fact:module-ids-->`recheck-approver`, `load-reviewed-request`, `require-current-declaration`, `claim-submission`, `submit-approved-request` and `retain-admission-outcome`<!--/fact-->) and the merge `confirm-signed-in` at revision 3. A proposal is kept with its decision and the ties that decided it: the merge's three sites the same call over the same values, the split's reordered effect. Not a line of the code changes until the replacement is authorized.

Each module of revision 2 declares what it `requires` and what it `establishes`, and the guard it runs under (`condition`). Every arrow between modules is a handoff, from the module that establishes a product to each module that requires it, titled by that product, never drawn from line order. The boundary's `experience` names who the flow serves (the approving engineer), its input and result, and the cases it protects; its `bounded` entry is the two-contender race on `claim-submission`, explored in every order with its unconditional control. Draw the arrows from the handoffs, and hold the flow whole: every product a module requires is established before it, none twice, and the only one nobody consumes is the result the engineer receives.

**Reason:** “Code quality and modularity is key in the transformation.” And the owner, 2026-12-16: “it's about transforming existing code to high quality design circuit and modularity.” And, 2026-12-22, on [the governing principle](scenario-driven-architecture.md): “anything that we build, anything that we refactor, any type of modernization needs to fully establish the upstream, downstream flow.”

### 7. Every case runs on the original and on the circuit, and parity decides

<!--bound-->**Bound upstream:** [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) `cases-from-tests`, `branch-case`, `run-in-isolation`, `tie-ends`, `tie-rows`, `trace-shared-cause`, `explain-difference`, `learn-rule`, `every-case-holds`, `inspect-handoff` · consumers `derive-cases-from-tests`, `run-original-program`, `compare-original-and-circuit`, `learn-reading-rule`, `verification-board` · contracts `cases`, `cases.v1`, `original-run.v1`, `parity.v1`, `reading-rule.v1`<!--/bound-->

The cases are `data/cases.json` (<!--fact:cases-->17<!--/fact--> for `approve()`): every assertion the repository's own tests make about the method, each named with the test and the lines that assert it, and one case for every branch the reading found that no test reaches. A case's answers are keyed by the line of the call they answer, so one case runs on any writing. The original runs as its own application in isolation, every provider answered from the case. The circuit runs through the Java kernel, every provider's answer mocked and held to its contract (the shared engine's `fixtureRunOf`). The two are compared on where the method ends, the admissions it sends and the rows it writes. Each comparison is three ties on the circuit: the outcome, the step that sends the admission, and the step that writes the outcome. A difference is mended in the rules, never in the SEJ: the rule it teaches (<!--fact:learned-->`catch-unchecked`<!--/fact-->) is kept with the case that proved it, and every writing is written again.

**Reason:** the intent: “execute the original and proposed implementations in isolation, and report every behavioral difference.” And the owner: “We should never get a refusal in testing mocks.” A case holds only by ending where the original ends.

### 8. Where each need lands

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario · contracts `needs`<!--/bound-->

Each need is the backend's, with the beats that rely on it and what meets it (the design's `data/needs.json`, <!--fact:needs-->29<!--/fact--> needs). Write them into `docs/request-foundry-backends-2026-12-16.md` (step 1), and the API catalogue's consumer `api-catalogue/data/consumers/foundry.json`.

**The names are settled.** *Met by* is each need's `by`: the id a capability, page provider or kernel profile is declared, published, bound and asked for under, everywhere. The coverage gate holds this table to it. Choose no other name, and ask the owner for none.

| Need | Met by | Served by | What it is |
|---|---|---|---|
| `foundry-place` | `estate-foundry`, `repository-explorer`, `workspace-editor`, `circuit-view`, `modules-board`, `verification-board` | sfx-platform | The SideFX Foundry place in the one shell, with its six views |
| `foundry-agent` | `foundry-agent` | sfx-platform | The SideFX agent in the dock: every turn held to its contract in the agent loop, acting only through the foundry’s capabilities, its words filled from their records |
| `github-source` | `list-source-repositories`, `read-source-repository`, `read-source-file`, `security-vault` | sfx-api | GitHub as a provider of source: an organization's listing and a repository's files at a commit, through an installation token kept in the vault |
| `working-copy` | `make-working-copy` | API capability catalogue | A workspace provider that owns the working tree: the resolved commit made into a working tree once, the first time an action needs one, never moved by its branch upstream |
| `dependency-lock` | `lock-dependencies` | API capability catalogue | Dependencies resolved before the first task, install scripts off, to a lock recorded by digest when the repository keeps none |
| `task-run` | `run-project-task` | API capability catalogue | A process provider that owns a task's lifecycle: its exact command, folder, environment and lock, bounded output, diagnostics by file and line, its exit and what it emitted by digest; scripts kept apart from credentials, the source grant never a grant to execute |
| `environment-file` | `attach-environment-file` | API capability catalogue | A file a project names but doesn't hold, supplied outside the tracked source with its text and digest, part of every later run's identity |
| `run-identity` | `keep-run-identity` | API capability catalogue | A run's identity kept with what it observed, earlier evidence reused only while its inputs still agree |
| `consumer-launch` | `launch-in-consumer` | sfx-platform | A library launched in its consumer page, a fresh isolated page every launch with Stop and Restart, what the page observes kept with the launch's identity |
| `typescript-reading` | `read-code-into-circuit`, `parse-frontend-syntax` | API capability catalogue | TypeScript read by rule, its types blanked in place, written as SEJ by the TypeScript and page profiles, every form credited |
| `page-providers` | `page-find`, `page-read-attribute`, `page-write-attribute` | kernels | The page's providers on the frontend kernel: find an element, read an attribute, write one, each with its contract |
| `circuit-parity` | `compare-circuit-parity` | API capability catalogue | A transformed circuit run on the original's own launches and compared with it; an unanswered call unverified, never a pass |
| `bound-capability` | `invoke-bound-capability` | API capability catalogue | A step bound to a capability on another kernel, called over HTTP, each call kept with its request, answer and receipt |
| `file-accounting` | `account-repository-files` | API capability catalogue | Every file of a repository placed in one area by accounting rules kept as data |
| `java-syntax` | `parse-java-syntax` | API capability catalogue | Java read into its syntax tree in the reading |
| `java-rules` | `read-java-into-sej` | API capability catalogue | Java, Spring Boot and Jackson rules with revisions; the SEJ written by rule, every form credited with the lines it read |
| `model-reading` | `name-source-reading` | API capability catalogue | The model's share kept by line |
| `collaborator-signatures` | `read-collaborator-signatures` | API capability catalogue | Each collaborator's declaration read from the repository, so a request is named as the collaborator names what it takes |
| `ways-in` | `find-ways-in` | API capability catalogue | A repository's ways in found by rule, each written as a circuit that binds the capability it reaches by reference |
| `java-kernel-profiles` | `java-provider-call` | kernels | Every provider a Java repository calls profiled onto the Java kernel, a Host operation through the generic capability invocation |
| `pii-classification` | `classify-personal-data` | API capability catalogue | Classified values marked in the spec, the SEJ and the contracts, redacted before any model reads the circuit |
| `module-boundary` | `write-module-boundary` | API capability catalogue | A module boundary with revisions, each module written by the writer, a merge written once and run at each site |
| `proposal-ties` | `tie-module-proposals` | API capability catalogue | A proposal kept with its decision and the ties that decided it |
| `cases-from-tests` | `derive-cases-from-tests` | API capability catalogue | Cases from a repository's own tests, each assertion a case, and a case for every branch no test reaches |
| `run-original` | `run-original-program` | kernels | The original run as its own application in isolation, every provider answered from the case, observed on where it ends, the effects it sends and the rows it writes |
| `parity` | `compare-original-and-circuit` | API capability catalogue | Original and circuit compared case by case, each difference tied on the part it concerns |
| `rule-ratchet` | `learn-reading-rule` | API capability catalogue | A rule learned from a difference, kept with the case that proved it, every writing written again |
| `measures` | `measure-modernization` | API capability catalogue | The modernization measures, worked out from the estate, the writings and the runs |
| `replacement` | `commit-replacement` | sfx-api | The replacement written by the profile's templates, committed to the repository on the person's word, its tests run again |

**The names this replaces.** Until 2026-12-19 this table gave each need's layer and no name, so sfx-platform's consumer document proposed its own. Six differ. Take the design's, in `foundry.json`, in the request and wherever a screen or a test names one:

| sfx-platform's proposal | The name | What to do |
|---|---|---|
| `open-working-copy` | `make-working-copy` | Rename |
| `run-workspace-task` | `run-project-task` | Rename |
| `transform-workspace-source` | `read-code-into-circuit`, with `parse-frontend-syntax` | Declare nothing: generation 93 already serves both. Bind them |
| `read-java-method` | `parse-java-syntax`, then `read-java-into-sej` | Two capabilities: the first answers the syntax tree, the second writes the SEJ from it by rule |
| `compare-method-behavior` | `compare-original-and-circuit` | Rename |
| `prepare-repository-replacement` | `commit-replacement` | The need is the replacement committed on the person's word. Its first three steps prepare the change, so preparing is no capability of its own |

- **Nothing published is renamed.** No generation from 83 to 93 holds any of the six.
- **One need, one make.** `foundry.json` makes each need with what *Met by* names. A need it makes today as a foundation of another capability (the environment file under the working copy, say, or the Java rules under the method reader) gets its own. `file-accounting` is `account-repository-files`, which takes the listing `read-source-repository` answers.
- **sfx-platform's four further needs.** `source-file-text` is part of `github-source` (`read-source-file`), so it goes. `github-public`, `public-file-accounting` and `public-file-text` read a public repository without a grant. They are sfx-platform's own, generation 93 serves them under the names they have, and they stay.

**Reason:** the owner, 2026-12-07: “The backend serves the frontend.” Every need is the screens', never a limit on them. And, 2026-12-17: “that's the whole point of having a design, is that the design binds the integration by its contracts”. The design's names are the ones its readiness scenes run, each with an SEJ source whose examples hold.

### 9. The replacement keeps the method's head, and pins the composition

<!--bound-->**Bound upstream:** [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) `ready-to-replace`, `authorize-replacement`, `tests-on-both`, `retired` · consumers `commit-replacement` · contracts `replacement-request.v1`, `replacement.v1`, `replacement-commit.v1`<!--/bound-->

When every case holds on the composition and every outcome is reached, Verify offers Authorize the replacement. The replacement is written by the profile's templates (`data/rules.json` `replace`). The method's annotations and head are kept, so every way in calls it as before. Its body becomes a call of the composition by its id, handed the method's parameters by name. The composition's revision and digest, and each module's digest, are pinned beside the code as data (`src/main/resources/capabilities/pins.json`). The tests that assert something about the method run again on the code as replaced, and the change is written into the repository it came from, on the person's word (need `replacement`). The composition and its modules are authored through the API capability catalogue before the change is written; the estate only stores them.

**Reason:** the intent: “authorize its replacement when the evidence is sufficient.” And the foundation decision: the catalogue authors, the estate only stores.

### 10. The measures are worked out, never typed

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) `inspect-source-coverage`, `files-accounted`; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) `decline-split`; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) `ready-to-replace`, `retired` · consumers `measure-modernization` · contracts `measures.v1`<!--/bound-->

The <!--fact:measures-->eight<!--/fact--> measures of the intent's modernization dashboard (`data/surface.json` `measures`): source coverage, behavioral coverage, decision extraction, authority coverage, capability duplication, dependency exposure, unresolved semantics and retirement readiness. Each is worked out from the estate, the writings and the runs, as the design's `scripts/bundle.mjs` `measures` works them out. Each popup says what it reveals and how it is counted. They are tiles on the estate and the repository, and a row of icon guides beside a board.

**Reason:** the owner: “Icons are the guides.” And the intent: “SideFX should be able to answer those questions directly from the reconstructed estate.”

### 11. The scenes are replayed against the place

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario · contracts `scene`, `uses`<!--/bound-->

The page's state is the design's `js/view.js`: `initial`, `begin` (the agent's turn, its words filled from the facts the data gives), `apply` (each target pressed), `seek` and `targets`. The page's step is that module, taken as sfx-platform's own. `estate-foundry/scenes.test.mjs` replays every scene beat by beat against it, holds each target a beat names to be drawn on the screen the state before it, and holds each scene's ending to its `ends`.

**Reason:** the design is the acceptance. The map says how many beats, and the replay holds each one.

### 12. No frozen panels

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario · contracts `fit`, `look`<!--/bound-->

The page declares its panels in `data/look.json` `panels`: the dock, which is the sidebar (`--fy-dock`, edge `left`), the explorer (`--fy-tree`, edge `left`, decision 16), the sidebar's evidence above the agent's turns (`--fy-ev`, edge `bottom`) and the circuit (`--fy-circ`, edge `bottom`); the original code takes the rest beneath the circuit. No region's share is written as a number: every frame of `foundry.css` is declared in the foundry's `data/fit.json` as a panel, sized by its variable, or a block. Each is resized by the one splitter, hidden and brought back, and keeps its size. The player's panel is the design's own and is not taken. Every drawing stands on a canvas the camera fits; none scrolls.

**Reason:** the owner, 2026-12-11: “the UI should never have frozen panels or frozen sidebars that the user can't resize.”

### 13. Every circuit stands its runtime kernels over its providers

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) `inspect-provider-call`; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) `bind-step-to-kernel`, `cross-with-one-request`; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) `run-in-isolation` · consumers `invoke-bound-capability`, `java-provider-call`, `circuit-view` · contracts `kernel-answer.v1`, `provider-profile.v1`<!--/bound-->

Every provider a Java repository's circuit draws is profiled onto the Java kernel, and stands under it, wired once ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). A collaborator's method runs in the application's own context, a Host operation goes through the generic capability invocation by its name, a JDBC statement through Spring's JdbcClient, and the clock through the clock host. The design's bundle profiles each one (`kernel.says` in `data/surface.json`); the page draws them with circuit maintenance's `data/kernels.json`.

**Reason:** the owner, 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.”

### 14. Only a coherent circuit is drawn

<!--bound-->**Bound upstream:** [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) `transform-function`; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) `ways-in-as-circuits`, `open-capability` · consumers `circuit-view`, `find-ways-in`<!--/bound-->

Every step is drawn by the name its interpretation gives it, with the frontend kernel's `namedLayout`, and its SEJ identifier kept for tracing. A circuit too wide to read whole opens on what is selected, or on the page of steps the run reached (the camera's `framing`), and Fit gives the whole back. A selection made by the person frames that part and the parts it touches. Once the person moves the camera, it stays theirs until Fit.

**Reason:** the owner, 2026-12-16: “Make sure the design establishes coherent circuits as mandatory.”

### 15. The sidebar is the evidence of what is pressed

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) `inspect-lane`, `inspect-dependency`, `browse-files`; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) `observe-launch`; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) `inspect-decided-value` · consumers `estate-foundry`, `repository-explorer`, `circuit-view`<!--/bound-->

Pressing any component of a circuit, on any view, shows the SEJ behind it in the sidebar: a step's `when` and expression, an outcome's `when`, a provider's contract and profile, a kernel and what it runs, a field's schema, and a chip's whole source. Each is shown as the data, in colour, with where it is read from, beside the values it took on the case pressed (every `when` evaluated by the kernels' own evaluator over the run's answers), the rule's data that wrote it and the original lines it was written from. Every element displayed, on every view, is selectable the same way: a repository (named or private), a lane, a measure, the dependency, an area, an operation, a tally, a test, a pin, a guide. Pressed, it shows the record it is drawn from at its exact pointer (`data/org.json /repositories/42`), the process that produced it (the catalogue capability whose run gives it, `list-source-repositories` or `read-source-repository`, with what took it and when), and what it is computed from; pressed again, it lets go. Every descriptive word in the sidebar is drawn from observable data: the agent's turns are a headline filled from the data's facts and the evidence blocks they rest on (`agent.evidence` in each scene), never prose; each measure's popup lists the items it counts.

**Reason:** the owner, 2026-12-16: “this is an engineering tool and therefore we are doing inspections on the circuit which is driven by semantic executable JSON (SEJ). Hence, SEJ needs to be displayed as the evidence of what's in the circuit. If we need to see descriptive text then that text needs to come from some observable data/evidence. We're making the engineer smarter, not lazier.” And: “When I click on any of the circuit components, I should definitely be observing it's SEJ behind it.”

## Step 1: the governing documents, in sfx-platform

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario<!--/bound-->

In sfx-platform, only `docs/sla/` governs. Correct these first:

1. **`docs/sla/product-contract.md`:** after the row *Coding agent*, add this row, as written:

   ```
   | SideFX Foundry | An organization connected through a token kept in the vault; its repositories in lanes by language; every file of a repository placed in one area; each way in a circuit bound to the capability it reaches; a method written as SEJ by rule from its syntax tree, every form credited to its rule, a plain read or the model; the original, the circuit and the SEJ as one selection; the method's responsibilities written as modules at a boundary with revisions, merges and splits decided on their ties; every case from the repository's tests and its branches run on the original in isolation and on the circuit through its kernel; a difference mended in the rules; the replacement authorized by the person once every case holds, the method's head kept and the composition pinned by digest. |
   ```
2. **`AGENTS.md`:** after the coding agent's bullet, add:

   > SideFX Foundry is a place of the shell (`estate-foundry/`). Its Java reading is `js/java.js` and its writer `js/writer.js`, pure, run by the page and by the catalogue's reader alike; the rules, the model's share, the accounting, the boundary and the cases are data under contracts. No SEJ is written by hand. The page's state is `js/view.js`, replayed by `scenes.test.mjs`.
3. **`docs/implementation-skills/foundry/README.md`:** write it as sfx-platform's own guide, naming no sfx-website path, with this plan's decisions, the files and the tests. Add its row to `docs/implementation-skills/README.md`.
4. **`docs/request-foundry-backends-2026-12-16.md`:** a dated request, written as `request-coding-agent-backends-2026-12-08.md` is, with decision 8's table.
5. **`docs/foundry/README.md`:** the dated record of this adoption, kept as each step lands.

## Files, in sfx-platform

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario · consumers `estate-foundry`, `repository-explorer`, `workspace-editor`, `circuit-view`, `modules-board`, `verification-board`<!--/bound-->

```
live-circuit/circuit/
  estate-foundry.html                the place
  estate-foundry/
    js/java.js                       Java's syntax tree (decision 4)
    js/writer.js                     the SEJ written by rule, and modules at a boundary (decisions 4 and 6)
    js/view.js                       the state and the six views (decision 11)
    js/work.js                       the Work view, from the shared workspace engine (decision 17)
    js/typescript.js                 TypeScript read for the writer, its types blanked in place (decision 17)
    js/camera.js                     the camera's framing over each view's drawing (decision 14)
    foundry.css                      the design's styles/foundry.css, under the page's scope
    contracts/                       the design's org, repo, accounting, rules, model, cases, boundary, scene, surface, look,
                                     uses and needs, .draft dropped
    data/
      surface.json  look.json  uses.json  needs.json  rules.json  accounting.json
      org.json  repos/<id>.json  model.json  boundary.json  cases.json   the design's, for the scenes' organization and repository
      code/<id>/                     the copied files the scenes read, each held to its digest
      workspace.json  explorer-work.json  projects/<id>.json  builds/<id>/   the workspace's document, its working copy's
                                     explorer and the project it works on, with what each build emitted, each held to its digest (decision 17)
      transforms/<id>.json  models/<id>.json   the selection transformed, its bindings and fixtures, and the model's share (decision 17)
    scenes.test.mjs  contracts.test.mjs  writer.test.mjs  parity.test.mjs  guard.test.mjs  explorer.test.mjs  workspace.test.mjs
  shell/data/navigation.json         the place in the rail
  web-assets.mjs                     the modules and files above
  api-catalogue/data/consumers/foundry.json   its needs (decision 8)
```

The design's player, review page, `scripts/` and screenshots are not served. The shell's words are `navigation.json`'s, and the design's `shell`, `player` and `panels` words are its own pages'.

### 16. The repository's explorer, on the right, as VS Code draws it, built from its contract

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) `browse-files`; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) `read-source`, `save-change`, `reopen-change` · consumers `repository-explorer`<!--/bound-->

Once a repository is read, its explorer stands on the right, between the work and the sidebar, on every view. Build it from its contract, never from this text: the foundry's `data/explorer.json`, held to circuit maintenance's contract `explorer` (`contracts/explorer.draft.schema.json`) and drawn by its one engine, `js/explorer.js`, which the shared plan has you take as sfx-platform's own. The document is the explorer's UX and UI, whole:

- **Source:** every path the listing holds (`repository.paths`, git's listing of `data/repos/<id>.json`), the listing's record (whose members fill the pointers and name the process that took it), and the pointers of a file's and a folder's record.
- **Order, compaction and filter:** folders first, each by the collation it names; a chain of folders holding one folder and no file as one row (VS Code's compact folders); the filter by path, contains, case-insensitive, drawing as it is typed.
- **Row:** its parts in order (twistie, glyph, name, marks, dot), its four states and the class each takes (selected, lit, editor, open), a file's area by the accounting's first matching rule, whose glyph and word it wears, and its hover.
- **Marks:** the converted file, the tests the cases come from and the kept files as letters (a file wears the first that holds), and the Host operations and ways in each file holds as counts, each derived by a selector over the page's data; a folder holding a marked file wears a dot. The marks' words are `surface.json` `explorer.marks`.
- **Lights and the open file:** what lights the tree (a file, an operation, an area, a test, a way in picked) and the open file on each view (the converted file on Inspect, Modules and Verify, the test file on Verify when the case pressed comes from a test), its folders opening by themselves while the lit files number at most `reveal.most`.
- **Press, tools and keys:** a file pressed is selected (pressed again, it lets go); a folder opens or closes and is selected. The tools are Reveal, Collapse and Hide, each drawn while it would change something. The keys are VS Code's (arrows, Home, End, Enter, Space), and Ctrl+Shift+E shows or hides the panel.
- **Panel:** `explorer` of `look.json` `panels` (`--fy-tree`, edge `left`), resized by the splitter, hidden and brought back, its size kept; it stands while the page has a listing and the person hasn't hidden it.
- **Record:** what a press shows in the sidebar. A file: its path, area, Host operations, ways in and, for a kept file, where it is kept, its digest and its lines, each from a selector, at its pointer (`data/repos/<id>.json /files/<i>`), with the area's rule, the process that listed it, and a kept file's content in colour. A folder: its path, files, folders and files by area.

The page draws the row models `viewOf` gives, applies the state `pressOf` gives (the sidebar showing the record of the target it selects), moves and presses by `keyOf`, recognizes the chord by `chordOf` and shows what `recordOf` gives; it decides nothing about the explorer itself. Every row is a path of the listing and every mark a fact of the data: nothing in the explorer is typed, and nothing about this repository is in code.

**Reason:** the owner, 2026-12-16: “when we open a repository, a side panel on the right should contain a tree view of the repository just like VS Code. The engineer needs to be comfortable in the platform just like using VS Code as a code editor so that there is always a clear connection to the files in the repository. That's how we keep the UI/UX and data we're retrieving honest, while at the same time enabling adoption and diffusion for engineers.”

### 17. Working in a repository, built from its contract

<!--bound-->**Bound upstream:** [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario · consumers `workspace-editor`, `foundry-agent`, `make-working-copy`, `lock-dependencies`, `run-project-task`, `attach-environment-file`, `keep-run-identity`, `launch-in-consumer`, `parse-frontend-syntax`, `read-code-into-circuit`, `page-find`, `page-read-attribute`, `page-write-attribute`, `compare-circuit-parity`, `invoke-bound-capability` · contracts `working-copy.v1`, `build-result.v1`, `launch-result.v1`, `selection-circuit.v1`, `bound-run.v1`, `comparison.v1`<!--/bound-->

A repository opens to work in from its record in the estate (Work in it), and the Work view is an engineer's IDE over it, with modernization built into the same work and never a condition for it: the explorer of its working copy on the right, an editor with four views of one selection, the panel under the editor, the project's own tasks, and a status line that says what will run and where. Build it from its contracts, never from this text: the foundry's `data/workspace.json`, held to circuit maintenance's contract `workspace` (`contracts/workspace.draft.schema.json`) and played by its one engine, `js/workspace.js`, taken as sfx-platform's own, as `explorer.js` is; the project it works on, `data/projects/<id>.json`, held to the same contract's `project`; and the working copy's explorer, `data/explorer-work.json`, under contract `explorer` (decision 16).

- **Working copy:** the repository opens as the provider's snapshot, read at once with nothing installed, built, checked out or run. The first edit, save, task or attached file makes a working tree of the resolved commit, once (`copies.needs`), its commands and their output in Output; the branch moving upstream never moves it.
- **Editor:** a tab for each file open (a dot while unsaved, M once the working copy changed it), and four views of one selection: Source, edited in colour (the coding agent's `editOf`, the file's draft in the page's form at `form`), Circuit and SEJ once the selection is transformed, and Preview once a build holds. A view whose need isn't met says what meets it and offers it. A changed file shows its diff against the commit, each side painted whole.
- **Tasks:** the project's own, as its manifest declares them, each run with its exact command, folder, environment identity and lock. Only a run of the artifact's task that exited as `tasks.artifact` says, on the working revision as it stands, supplies what runs: a failed build may have emitted files, and they are never what runs; a save or an attached file moves the revision, and an earlier build becomes history.
- **Panel:** Terminal (each command in its folder, its output and its exit, which opens the run's record), Problems (the last build's diagnostics on this revision, each opening its file at its line, with the environment file the project holds that fixes it), Output (the working copy's own log) and Tests (the last run's cases). It is `bottom` of `look.json` `panels` (`--fy-bottom`, edge `top`), resized by the splitter, hidden and brought back, its size kept.
- **Run:** what the run target names. On Original, the build that holds is launched; on a revision with none, Run builds first. A library runs in its consumer page (the project's `consumer`): the operation the call names, its arguments as typed (each typed argument a field at `run.form`, a target chosen from the page's), the page itself drawn from its markup with its element as the last launch since the page started left it, and what that launch observed (what the call returned, each attribute changed in order, the element's attributes after, its console). The host shows the artifact by digest, Stop, and Restart for a fresh page. Each launch is the project's `launches`, measured with the artifact really running in Chromium (the design's `scripts/launch.mjs --check` holds them); in sfx-platform every launch is real.
- **Transform:** Transform to SEJ writes the open file's selection (`data/transforms`, contract `transform`) by rule: TypeScript is read with its types blanked in place (the design's `js/typescript.js`, every line and column kept) and written by the foundry's writer with the TypeScript and page profiles of `data/rules.json`, the model's share its own document (`data/models`, contract `model`, each return's outcome by line in `ends`). Every form is credited to its rule and the lines it read. The Circuit view draws it with the shared engine, the page providers under the frontend kernel (Node · page), lit by its run; a part pressed shows, in this order, the lines it was written from, what it read and gave on the run, the steps that read it, the rule and its SEJ. The SEJ view shows the source whole.
- **Bindings and fixtures:** where the circuit's work runs is a choice (`bindings`): in the page, or a step bound to a capability on another kernel (the compose step on Node, called over HTTP), the kernel standing over it. The circuit's fixtures stand in Tests beside the project's own, each run as Compare when pressed: the original's page and the circuit's, a verdict on what each returned, the attributes changed in order and the element after, each call that left the page with its request and answer (or that none did), and the fixtures run before it as history. A call no fixture answers is unverified, never same. Every run is the kernel's, on the cases of the original's own launches, and a bound capability's answer is what its own expression computes, except where a fixture is planted to prove the comparison catches a wrong answer or a lost connection.
- **Environment files:** a file the project names and doesn't hold is supplied outside the tracked source, with its text and digest (`environment`), attached from the problem it fixes; the tracked source never changes for it.
- **Status line:** the working copy, the branch, the short commit, the changes, where tasks run, what Run would run and the run target, each pressed for its record.
- **Explorer:** the same engine over `data/explorer-work.json`. A file's glyph is its area's (the project's `areas`); a file the working copy changed wears M and a file the last build found problems in wears their count, both read over the page's state (`of: state`); the open file is the editor's; a file pressed opens in the editor and shows its record.
- **Keys:** the document's (`keys`): save, build and the panel, in the editor too.
- **Record:** a run, a problem, an environment file or a status item, pressed, shows the record it is read from, at its pointer in the project's document.

Every run the scenes play is recorded evidence, kept in the project with where it was measured (each run's `from`), and every file by digest. In sfx-platform each is a real run of a real working copy (live verification, step 2); a scene played is never that acceptance.

**Reason:** the owner, 2026-12-17: “SideFX Foundry needs to be an engineering environment where developers can do their everyday work, with modernization built directly into that experience.” And: “An engineer should be able to adopt SideFX before they even understand Scenario-Driven Architecture.” And: “There's an entire engineering experience missing between Connect and Reconstruct.”

## Everything the design draws

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario · contracts `surface`<!--/bound-->

Build every item, in both apps and both themes. Each is in the design's data and its `js/view.js`.

**The explorer** (decision 16), on every view once a repository is read:

- The head: the title, Reveal, Collapse every folder and Hide; the top bar's Explorer toggle beside the agent's.
- The repository and its commit, pressed for its record; the filter by name or path, drawing as it is typed, and its empty state.
- The tree: every path of the listing, folders first, compact folders, indent guides, each file its area's glyph and its marks, a folder's dot, the open file highlighted, the lit files, the selected row.
- The foot: the count shown of the count listed, and what listed them, when.
- A file pressed: its record, its area's rule, the process, and a kept file's content in colour; a folder pressed: what it holds, by area.

**Work** (decision 17), once a repository is opened to work in:

- With nothing opened: the empty state, and the way to the estate; in the estate, a repository's record offers Work in it.
- The task bar: the project's own tasks (Build, Test), what Run runs (Original, Circuit, Compare), and Save while the open file has unsaved changes.
- The editor: a tab for each file open, its unsaved dot or its M and its close; Changes for a file the working copy changed; the four views, each saying what it waits for until its need is met.
- Source: the file in colour with its line numbers, edited in place, the line a problem opened it at lit; its diff against the commit, each line kept, taken out or put in.
- Run in the task bar beside what it runs. Preview: once a build holds, the consumer's page running (its host with the artifact by digest, Stop and Restart; the call with its arguments; the page as it renders; what the last launch observed, pressed for its record); for a project with no consumer, every file the build wrote by digest; else what it waits for, and Build.
- The panel: Terminal with the toolchain's identity, each command in its folder, its output and its exit; Problems, each with its code, words, file and line, and the fix the project holds; Output with the working copy made and each file attached; Tests with each case and the count that passed; the panel's toggle.
- The status line: the working copy, branch, commit, changes, where tasks run, what Run would run, the run target, each pressed for its record.
- The working copy's explorer: every tracked path, a changed file's M, a problem count, the open file lit.

**Estate:**

- With nothing connected: the empty state, Connect GitHub, and the vault's reference with Grant read access.
- The measures as tiles, each with its icon, value and popup.
- The board: a chip for every repository in lanes by language; each lane's head with its count and the profiles that read it, or that none does yet; a private repository by its language and size; a reconstructed repository marked and holding its reconstruction; the arrow to each repository it depends on, labelled by the Host operations it calls.
- The guides for private repositories, reading profiles and the dependency; the camera's controls.

**Repository:**

- Every area as a compact tile, its count, what the foundry makes of it, its sample in the popup.
- The board: each way in a chip holding its circuit, the shared capability holding its own, and the repository it depends on; an arrow for each call.
- The Host operations as guides, each with the files that call it.

**Inspect:**

- The circuit across the top: its head, the writings (each revision of the rules crossed with each revision of the boundary), the sources of the writing (the method, or each module and the merge), the camera's controls, and the circuit itself with every step named by its interpretation.
- The original beneath it: every line with its number, its mark (written by a rule, read plainly, read by the model, runs nothing) and its code in colour, lit by the selection; the tally of forms by rule, read plainly, by the model and the holes, each a guide.
- Every part of the circuit and every line of the original, pressed, opens its SEJ in the sidebar (decision 15).

**Modules:**

- With nothing proposed: the empty state and Propose modules.
- The structure before and after: circuits, the most steps in one circuit, the most ways one piece ends, and how many times the session check is written.
- Each proposal as a guide with its decision (Accept and Decline, or the decision made).
- The board: each module a chip holding its circuit, with its responsibility's glyph and lines, an arrow for each handoff titled by its product, the merged module with an arrow from each site, and each tie numbered on the chips it ends on.
- A tie pressed, opened on the board over the chips it ends on, never in a band between panels: each end outlined, its values in a callout numbered as the tie is (the merge's call at its first site beside the site pressed; the split's order as written, with the line that says why, beside its order as split), a line between the two ends, the verdict at the foot of the last. The callout is drawn in the board's own units (the look's `tie`), so it zooms and moves with the board, and the camera frames the ends with what opened over them.
- Once the merge is accepted, the shared SEJ strip: each source the merge changed, before against after.

**Verify:**

- The cases as guides, each from its test or its branch, tinted by whether it holds once run.
- Run all, the Java kernel, and what the run found (cases that hold, outcomes reached, from tests, from branches) as guides.
- The circuit lit by the case pressed, its three ties numbered on their parts; the tie pressed opens over its part, the original beside the circuit and the verdict, framed by the camera.
- While cases differ: the rule proposed with Learn. Once learned: the shared SEJ strip of what the rule changed.
- Once every case holds: Authorize the replacement; then the replacement, before beside after, the pins, the tests that pass and each pin as a guide.

**The sidebar (decision 15):** above, the evidence of what is pressed: a part's SEJ with where it is read from, its values on the case's run, each outcome's `when` on that run, the kernel and contract of its provider, the rule's data that wrote it (match and template), the original lines it came from in colour, and its piece of the spec; a chip's whole SEJ source with its lines, what it is given and what it hands back; a case's given, what each step answered and what the original did. Below, the person's words and each of the agent's turns: a one-line headline filled from the data's facts, and the evidence it rests on as blocks of data in colour, each naming where it is read from. The question box and Send.

**The measures' popups:** each lists the items it counts (`measures.evidence`), beside what it reveals.

**The shell:** the place in the rail, the trail, and the measures on every view.

## Coverage: every scene and screen, traced and proved

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario<!--/bound-->

The owner, 2026-12-12: “There needs to be a clear mapping in the documentation that captures all design scenes and screens, and how they need to be integrated in sfx-platform with complete traceability and validation in a data-driven approach (JSON schema and contracts) so that when the sfx-platform agent is done with a specific integration plan, it can validate that all scenes and screens are covered (leveraging screenshots, logs, contracts, css, etc.).”

This plan's coverage map names every scene of the foundry design, with every chapter, beat and hook, the screens they end on, the captures each screen needs (both apps and both themes at 1600 × 1000, and each scene's last screen at a phone's width), the page's <!--fact:panels-->five<!--/fact--> panels, the contracts and the stylesheet taken from the design, each by id and digest, and the kernel every provider must stand under. It is generated from the design's data, so its counts are the design's: <!--fact:beats-->84<!--/fact--> beats and <!--fact:captures-->142<!--/fact--> captures. sfx-website's [`docs/integration/`](integration/README.md) holds its contracts, the verifier and a worked example of the ledger.

1. **Adopt the map** with the design, as `docs/coverage/foundry.json`.
2. **Write the evidence as each step lands,** with `SFX_COVERAGE=foundry`:
   - `estate-foundry/scenes.test.mjs` (Tests 2) writes each beat: held, every hook found on the screen the state before it draws, the view data's digest;
   - `estate-foundry/contracts.test.mjs` (Tests 1) writes each adopted contract held;
   - the capture tool shoots every capture, each panel on the first capture that draws it, and each capture's providers with the Java kernel each stands under;
   - the stylesheet check writes the design's `styles/foundry.css` carried in `foundry.css`, value for value.
3. **Run the gate** before you hand the plan back: `node tools/coverage/coverage.mjs foundry`. It exits 0 only when every item of the map is evidenced. Paste its last lines into `docs/foundry/README.md` (step 1).

<!-- coverage:begin: written by docs/integration/scripts/coverage.mjs from docs/integration/plans/foundry.json and the designs' data. Do not edit it by hand: run the tool. -->

**The map:** [`docs/integration/coverage/foundry.json`](integration/coverage/foundry.json), held to [its contract](integration/contracts/coverage.draft.schema.json). Map digest `sha256:864e4a063f7b2267e4a878db759ff72f0de3a7ca9f95f685462b77bd677be30a`. Every count here is the map's, read from the designs' data; where other prose in this plan gives a different number, the map is right.

| Design | Plays on | Replayed by | Scenes | Screens | Beats | With SEJ edits | The agent's | Hooks |
|---|---|---|---|---|---|---|---|---|
| `sidefx-foundry` | SideFX Foundry, a place of the one shell (`/circuit/estate-foundry`) | `live-circuit/circuit/estate-foundry/scenes.test.mjs` | 11 | 30 | 84 | 4 | 6 | 90 |
| **All** | | | 11 | 30 | 84 | 4 | 6 | 90 |

**Every scene, and the screens it ends its chapters on, in order.** A scene's screen is reached by replaying the scene through that chapter's last beat.

| Scene | Screens (chapters) | Beats | With SEJ edits | The agent's |
|---|---|---|---|---|
| `sidefx-foundry/boundary`: Cross the boundary: the circuit's compose step on Node | `bind` · `missing` | 3 | 0 | 0 |
| `sidefx-foundry/build`: Build it as it comes, and repair its environment | `fails` · `diagnose` · `repaired` | 10 | 0 | 1 |
| `sidefx-foundry/connect`: Connect the organization, and account for every repository | `empty` · `accounted` · `start` | 13 | 0 | 2 |
| `sidefx-foundry/defect`: Find a defect: a wrong answer from Node | `plant` · `holds` | 3 | 0 | 0 |
| `sidefx-foundry/open`: Open a repository, and work in it | `snapshot` · `edit` | 6 | 0 | 0 |
| `sidefx-foundry/reconstruct`: Reconstruct the approval: from its ways in to its modules | `ways` · `read` · `selection` · `modules` | 16 | 3 | 1 |
| `sidefx-foundry/replace`: Prove the modules against the original, and replace it | `cases` · `run` · `rule` · `replace` | 14 | 1 | 2 |
| `sidefx-foundry/resume`: Change it, rebuild it, and come back to it | `change` · `reopen` | 5 | 0 | 0 |
| `sidefx-foundry/run`: Run the original, and see it change what renders | `launch` · `change` | 5 | 0 | 0 |
| `sidefx-foundry/transform`: Transform translate to SEJ, inspect it, and compare it with the original | `transform` · `inspect` · `compare` | 5 | 0 | 0 |
| `sidefx-foundry/unverified`: Lose the backend: unverified, never same | `held` · `drop` · `back` | 4 | 0 | 0 |

**The experience contract, upstream of every beat** ([the rule](scenario-driven-architecture.md)). `sidefx-foundry` serves `repository-foundry` at `sha256:c02ccf3e87967109a133785efad692a192069688c572193539b235d07da8f48c`. Each of its 84 steps demonstrates a scenario in its scene’s feature. `connect` reads `data/features/connect-organization.v1.feature`, `open` reads `data/features/open-repository.v1.feature`, `build` reads `data/features/build-repository.v1.feature`, `run` reads `data/features/run-original.v1.feature`, `transform` reads `data/features/transform-selection.v1.feature`, `boundary` reads `data/features/cross-boundary.v1.feature`, `defect` reads `data/features/find-defect.v1.feature`, `unverified` reads `data/features/lose-backend.v1.feature`, `resume` reads `data/features/resume-work.v1.feature`, `reconstruct` reads `data/features/reconstruct-capability.v1.feature`, `replace` reads `data/features/replace-original.v1.feature`. Replay checks the scenario reference, visible Given, When and Then, highlighted providers and the fields visible in the application for each clause. The caption alone cannot establish any of those fields.

**The surfaces, and the panels each declares.** Every panel is drawn with its handle and sized by its variable alone.

| Surface | Address | Drawn by | Look | Panels (variable) | Screens |
|---|---|---|---|---|---|
| SideFX Foundry, a place of the one shell | `/circuit/estate-foundry` | `live-circuit/circuit/estate-foundry.html` | `live-circuit/circuit/estate-foundry/foundry.css` | `dock` (`--fy-dock`) · `explorer` (`--fy-tree`) · `bottom` (`--fy-bottom`) · `evidence` (`--fy-ev`) · `circuit` (`--fy-circ`) | 30 |

**The captures.** every screen: the web app and the desktop app, Dark and Light, 1600 × 1000. each scene's last screen: the web app, Dark and Light, 390 × 844. 142 captures in all.

**The runtime kernels in every circuit** ([the shared engine's decision 11](sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). On *SideFX Foundry, a place of the one shell*, every provider a circuit draws stands under the runtime kernel that runs it, wired to it once. The kernels are Node (Node 20.19.0), .NET (.NET 10.0.6), Java (Java 21.0.12), Python (Python 3.12.10), from `circuit-maintenance/data/kernels.json` at `sha256:df6db8e4a400989bc9e96c5a9d0f1deab929acabbd92fa7d47ca6ee31173a7d7`. 4 providers have a profile that names their kernel (`triage-ticket` on Node, `invoice-late-fee` on .NET, `stock-reorder` on Java, `earnings-quality` on Python), and a provider whose port declares its entries' language is profiled by it. Every other provider stands under the run's own kernel through the generic capability invocation: Node when the run names none. Every capture of a screen on these surfaces (142 of them) records each provider it draws, the kernel it stands under, how, and its wires to a kernel. The verifier holds each provider to this rule, and each surface to at least one capture that draws one.

**Taken from the designs.** Contracts: `sidefx-foundry`: `org`, `repo`, `accounting`, `rules`, `model`, `cases`, `boundary`, `scene`, `surface`, `look`, `uses`, `needs`, `fit`, `subject`. Stylesheets: `sidefx-foundry`: `styles/foundry.css`. Each is in the map with the digest it was taken at.

<!-- coverage:end -->

## Tests

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario<!--/bound-->

All of these are driven by the contracts, the data and the kept evidence. None types an expected word, value, selector or count.

1. **`estate-foundry/contracts.test.mjs`**: every file is registered once and served from `web-assets.mjs`; every document holds its contract; every SEJ source a writing writes holds the shared SEJ source contract, and every feature spec its contract.
2. **`estate-foundry/scenes.test.mjs`** replays every scene, every beat (decision 11; the coverage map's count): each target a beat names drawn on the screen the state before it; every element the screen draws for pressing changes the state when pressed (the open tab aside); the agent's words naming only facts the data gives; each scene ending at its `ends`.
3. **`estate-foundry/writer.test.mjs`**, over the copied code and the rules: no hole at any revision of the rules; the model's forms exactly those `data/model.json` names; every step and outcome credited with the lines it was read from; every file of the repository placed in exactly one area.
4. **`estate-foundry/parity.test.mjs`**: every case on every writing through the Java kernel, no run caught; every writing at a revision of the rules ending every case where the method written whole does; at the rules' first revision exactly the cases that taught the learned rule differ, and at the learned revision every case holds and every outcome is reached; the merge writing the session check once; the replacement keeping the method's annotations and head and pinning the composition by digest.
5. **`estate-foundry/guard.test.mjs`** fails when a module names anything the data holds as a literal: the subject's repository, method, kernel and language, a writing, a provider, a module, a proposal, a case, an outcome, a Host operation, or a glyph where a glyph goes (each glyph is a role in the foundry's `glyphs.json`, contract `glyphs`, held by the shared plan's glyph test); and when a glyph the data names is not in the console's sprite. The subject is `data/subject.json` (contract `subject`): what the scenes are about, what a run is observed on, what the measures count and the writings, whose roles are worked out from their revisions.
6. **The shared plan's tests** still hold every page's panels, and `foundry.css` fixes no size along a panel's edge. Every box `foundry.css` gives a fixed size is declared in the foundry's `data/fit.json` (contract `fit`) and held with the shell's by the shared `fit.js`, so no word bleeds out of a button, chip or lens by design.
7. **`estate-foundry/explorer.test.mjs`**, driven by `data/explorer.json` (decision 16): the document holds contract `explorer`; `explorerFindings` finds nothing over the place's data (every listed path once in the tree, in the document's order and compaction, each in an area; every mark, light and open file a listed path; every file's record at its pointer; the panel one `look.json` declares; every role the design's); and, from the document, what the place draws: each light's files drawn lit, each row's parts in the document's order and states in its classes, every key doing something on a row drawn, and Ctrl+Shift+E showing and hiding the panel. No test restates the contract: each reads its rules from the document.
8. **`estate-foundry/workspace.test.mjs`**, driven by `data/workspace.json` and the project (decision 17): the document holds contract `workspace` and the project its `project`, every kept file and emitted file held to its digest; `workspaceFindings` finds nothing (every kept file tracked and read, every run's task and environment files the project's, every task runnable with nothing attached, every diagnostic and environment file at a line its file has, the panel one `look.json` declares, every role the design's); the working copy's explorer holds `explorerFindings`; every key the document names presses something that changes the state; a failed build never stands as what runs, and one that holds does until the revision moves; and every word the page draws is the surface's. No test restates the contract: each reads its rules from the document.

## Order of work

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario<!--/bound-->

0. **The three plans first,** each by its own plan.
1. **The governing documents** (step 1).
2. **The place and its data.** The rail's entry, the page, the contracts and the data; Tests 1 and 5 pass.
3. **The writer and the parity.** `java.js`, `writer.js`, every writing and every case; Tests 3 and 4 pass.
4. **The six views and the replay.** `view.js`, `work.js`, `camera.js`, `foundry.css`; Tests 2, 7 and 8 pass.

   **This is the first thing the owner sees.** Answer everything from the kept data inside an inspection browser only, as sfx-platform's live-app inspection skill describes. Tell the owner as soon as it can be seen, with the address to open in both apps, and carry on. What they see first: `connect` from the empty state to sfx-springboot's repository, then `reconstruct` through its `selection` chapter, with the original, the circuit and the SEJ as one selection.
5. **The needs,** each served through the catalogue as decision 8 says, the request updated as each is served.
6. **The live verification** (below), its step 2 as soon as `github-source`, `working-copy` and `task-run` are served, the rest as soon as `java-rules` and `run-original` are.
7. **The owner's local proof,** then one push, on the owner's word.

## Live verification

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario · consumers `foundry-agent`, `name-source-reading`<!--/bound-->

The foundry runs on inference where the model reads: outcome names, input types, crash-only failures, a node no rule writes, and each step's meaning. So this plan is made now, before building, and runs as soon as step 6 can. The owner, in both apps against staging, then in the local proof:

1. **Connect the organization.** Add the installation token in the vault and grant read access. See every repository the grant reads, named, in lanes by language, and source coverage count them. Read sfx-springboot at its current commit: every file placed in one area, its four ways in to `approve()`, and the <!--fact:operations-->twelve<!--/fact--> Host operations it calls on sfx-api.
2. **Work in a repository.** Open tiny-svg-editor from the estate and work in it: read its source with nothing made, type one line and see the working copy made once, at the commit, and git show exactly that line after the file is closed and opened again. Build it as it comes and see it fail as the pilot's receipt says, its output written and never what runs, while its tests pass; attach the workspace configuration from its problem and see the build hold, its emitted JavaScript the digest the pilot pinned, and only that build stand as what runs. Run it: the library launched in its consumer page, the rectangle moved by 48 and 22 and then by 48 and 60, each launch's result and attributes the page's own. Transform translate to SEJ and see every form credited, nothing left to the model; run it as Compare and see the original and the circuit agree. Bind its compose step to Node, and see one real request reach Node and its answer become the transform, and no call leave the page for a target it doesn't hold. Alter Node's answer and see the element after differ while both return true; drop the connection and see unverified, with the run before it kept as history. Every command, folder, lock, tool and exit in the terminal is the real run's.
3. **Reconstruct the approval.** Open `approve()` in Inspect. See every form credited: rules for nearly all, plain reads, and the model only where no rule writes (at the first revision, the catch of `RuntimeException`). Press a part and a line, and see the selection hold across the original, the circuit and the SEJ. Open each `ask-model` round in Run Analysis, and see any reply the harness turned back with the check it failed. Propose modules, accept the merge on its ties and decline the split on its reordered effect.
4. **Prove and replace.** Run every case: the original in isolation, the circuit through the Java kernel. See the differences tied on the circuit, learn the rule, and see every writing written again and every case hold. Authorize the replacement, and see the change written into sfx-springboot with its tests passing on the code as it was and as replaced.

**What failure looks like:** a working copy made twice, or moved by its branch; a failed build standing as what runs, or a passing test turning it green; a run whose command, folder, lock or tools aren't the ones it ran with; a form credited to the model that a rule writes, a case caught or ending where the original doesn't, a module that ends a case otherwise than the method written whole, a secret's value anywhere a model sees it. Each is mended where it arose (a rule, the model's share, the boundary) and the step run again.

**Who:** the owner. You admit no run. Your walks use the kept data only.

## Done

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario<!--/bound-->

Every item below holds:

- Everything in [Everything the design draws](#everything-the-design-draws) is drawn, in both apps and both themes, from real reads.
- The coverage gate (`node tools/coverage/coverage.mjs foundry`) finds every item of this plan's map evidenced: every beat of every scene held with its hooks found, every capture shot with its console clean and nothing admitted, every panel, every provider under its kernel, every contract and the stylesheet.
- Every page does everything it did, and its tests pass.
- Tests 1 to 6 pass.
- No SEJ is written by hand anywhere in sfx-platform's foundry.
- Every need in decision 8 is served on staging.
- The owner has done the live verification against staging.
- The governing documents say what this plan says.
- The owner has used it locally and given the word to push.

## What it costs

<!--bound-->**Bound upstream:** [Connect](../designs/sidefx-foundry/data/features/connect-organization.v1.feature) every scenario; [Open](../designs/sidefx-foundry/data/features/open-repository.v1.feature) every scenario; [Build](../designs/sidefx-foundry/data/features/build-repository.v1.feature) every scenario; [Run](../designs/sidefx-foundry/data/features/run-original.v1.feature) every scenario; [Transform](../designs/sidefx-foundry/data/features/transform-selection.v1.feature) every scenario; [Boundary](../designs/sidefx-foundry/data/features/cross-boundary.v1.feature) every scenario; [Defect](../designs/sidefx-foundry/data/features/find-defect.v1.feature) every scenario; [Unverified](../designs/sidefx-foundry/data/features/lose-backend.v1.feature) every scenario; [Resume](../designs/sidefx-foundry/data/features/resume-work.v1.feature) every scenario; [Reconstruct](../designs/sidefx-foundry/data/features/reconstruct-capability.v1.feature) every scenario; [Replace](../designs/sidefx-foundry/data/features/replace-original.v1.feature) every scenario<!--/bound-->

| What | Cost | Grows with |
|---|---|---|
| Listing an organization | One `list-source-repositories` run, a few hundred bytes per repository kept | The repositories |
| Reading a repository | One `read-source-repository` run at a commit; its file list kept, a few dozen bytes per file | The files |
| Accounting | One pass of the rules over the file list, in the page | The files |
| A writing | One pass of the writer over the method's tree, well under 100 ms in the page; cached by writing and source | The method's nodes |
| A case | One fixture run per writing through the kernel, computed in the page; the original's run once per case by the backend | The cases |
| Inspect, Modules, Verify | Computed from the writings and runs already made; no read, no run | Nothing |
| A panel resized | Nothing but the browser's own storage | Nothing |
| The replacement | One authoring of the composition through the catalogue, and one change written into the repository | The modules |

Opening a view, selecting a part or pressing a tie admits no run, starts no reader job and polls nothing.
