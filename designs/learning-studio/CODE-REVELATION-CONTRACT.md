# SideFX Learning Studio — Code Revelation Contract

**Design amendment v0.3 · 2026-11-18**  
**Status:** Proposed governing interaction and provenance contract for review; **not** a deployed implementation, released policy, measured run, or new SideFX Host API.  
**Scope:** All learning surfaces in `sfx-website`, beginning with Spring Bootcamp lesson 04.2, *The approval boundary*. Supersedes no existing approved website typography, shell, project navigation, source authority, access policy, or SDLC rule.

## 1. Product law

> **Every meaningful technical explanation must let the learner inspect the relevant implementation and supporting evidence; every code fragment must let the learner recover the behavior, responsibility, invariant, and consequence it represents.**

This is a **bidirectional cognitive connection**, not a universal “show a snippet” feature:

```
NATURAL LANGUAGE                 SOURCE / DECLARED MECHANIC
What is claimed?  <----------- > What exactly does the implementation say?
      |                                |
      v                                v
ARCHITECTURAL OBLIGATION   <---->   EXECUTION / TEST / TRACE
What must remain true?             What is actually established?
      |                                |
      +--------------+-----------------+
                     v
        CONSUMER / ORGANIZATIONAL EFFECT
        What becomes easier, safer, or more autonomous?
```

Where a learning claim has **no executable source** (a framework rule, incident fact, managerial decision, learning goal, or unverified hypothesis), the reveal must point to its *appropriate evidence kind*, never fabricate code to fill a space.

## 2. What "Reveal code" means in the interface

A learner can initiate revelation from a **claim, term, answer, incorrect option, comparison step, learner explanation, or principal-review finding**. The same revelation mechanism resolves the selected item's bound reference; do not implement five disconnected term popovers, answer explainers, and comparison drawers.

**Entry point:** one consistent `Reveal implementation` / `Show source` affordance, contextual to the selected claim or step. Language-token buttons remain independently selectable (`private`, `final`, `TransactionTemplate`, `@Transactional`, `REQUIRES_NEW`, etc.). The control is available throughout the learning journey, but may disclose progressively when the exercise is intended to assess unaided prediction.

**Inspector displays, in order:**

1. **Claim:** The exact proposition being investigated, in human language.
2. **Meaning:** What the learner should understand; include scope and important limits.
3. **Source:** Real file path, repository and immutable commit, line-range, syntax-highlighted bounded excerpt, and the exact highlighted expression. Show syntax semantics on token selection.
4. **Mechanism:** Where in the call path or state transition the selected source actually operates; highlight corresponding flow node and vice versa.
5. **Proof:** Linked test/fixture, recorded trace or framework documentation; distinguish inspected code from an actually executed test result.
6. **Consequence:** Which contractual invariant is preserved or lost, and why a downstream product team benefits or inherits a decision.
7. **Alternatives:** Source/hypothetical comparison where relevant; preserve negative and counter-evidence.

The inspector opens **in context**: desktop side-by-side with source and activity; narrow screens use an accessible bottom sheet or inline expansion. Never take the learner to a separate unrelated editor as the only way to see the code. Use the existing SideFX typography, syntax, icons, shell, focus and navigation conventions.

**Source citations open inside Learning Studio.** A clickable citation opens the exact pinned line or range in the in-app source reader. Show the repository and immutable commit as provenance alongside the inline excerpt. The learner can return to the activity from the reader.

## 3. Coverage across every screen

| Learning surface | What "reveal" must expose | Learning consequence |
| --- | --- | --- |
| **Catalog / learning path / course** | A representative source-backed specimen and why it supports the competency; a learning objective is not falsely called executable code | Connect course promises to engineering reality |
| **Explore** | Select individual symbols, modifiers, annotations, methods, contract spans; inspect meaning and call-site context | Fluency reading source, not memorizing descriptions |
| **Predict** | After the learner's eligible attempt, link each answer option to code or contract/test evidence; let learner inspect why distractors fail | Explain the boundary, not just memorize C |
| **Compare** | Synchronize the `as written` and `hypothetical` code with paired execution timelines and explicit observation points; stepping a flow highlights the responsible lines | See exactly what changes and what does not |
| **Explain** | After the learner writes from memory, overlay source spans against claims in the explanation; show omitted and unsupported claims without falsifying grades | Translate code back into precise natural-language reasoning |
| **Check** | For every correct and incorrect response, reveal the relevant source, state transition, test or open proof gap | Judgment must survive consequence, not just answer matching |
| **Incident clinic** | Show verified advisory/incident facts first; link example mitigation code *only if it exists*, labeled illustrative unless tested | Avoid deriving real incident causality from invented examples |
| **Modernization lab** | Reveal before/after seams, contracts, migration code, differential tests, rollback gates and any unexplained divergence | Modernization is evidenced compatibility, not a prettier rewrite |
| **Principal review / capstone** | Open each finding's supporting code, architecture contract, test, observed trace and counter-evidence; permit `NOT_PROVEN` | Hold reviews accountable to inspectable proof |
| **Cross-language examples** | Show language-native alternative implementations and semantic alignment to the same obligation, with unproven differences explicit | Teach transferable concepts without false one-to-one equivalence |

### The actual screenshot patterns

- The current **Predict** screen has `Check answer` and `Read the reasoning`. Add the **implementation evidence behind the selected and rejected choices**, not merely another paragraph below the radio group.
- **Compare** shows a numbered execution step and two prose paths. Each side should reveal the *specific code and call boundary* that makes that step true (or only hypothetical). The reader can select step 1, then select `@Transactional` and see where advice applies.
- **Explain** should support honest unaided recall first, then an explicit `Compare my explanation to source` action with source-based critique.
- **Check** can reveal the persisted `SUBMITTING`→`UNCERTAIN` mapping, and why a second admission call is disallowed; do not claim the mapping proves whether the remote Host accepted.
- The **Java/Python/JavaScript/TypeScript/Go/C#** view should declare whether each snippet is a repository file, a manually reviewed teaching equivalent, or a proposed translation; each language remains native rather than mirroring Java syntax artificially.

## 4. Grounded example: Lesson 04.2 — The approval boundary

**Claim A:** “The local `SUBMITTING` claim is committed before the remote admission attempt.”

- **Real source:** `BPMSoftwareSolutions/sfx-springboot`, snapshot `607713693aaf1c1b07edf671294db7158c9dafbd`; `src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java` lines 80–123, focal lines 92–96 (`TransactionTemplate` conditional `UPDATE`) and 100–103 (`host.call("admitRun", ...)`).
- **Mechanism:** `@Transactional(NOT_SUPPORTED)` on the externally proxied `approve`; explicit `PROPAGATION_REQUIRES_NEW` configured in the constructor at lines 48–55; local claim write, then a distinct remote effect.
- **Supporting tests to inspect:** `src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java`: `readsNeverAdmitAndApprovalForwardsExactReviewedRequestOnce`, `uncertainAndInterruptedAdmissionsCannotBeResubmitted`, `simultaneousApprovalCannotCrossTheCommittedSubmissionClaim`; and `src/test/java/com/sidefx/consumer/host/HostGatewayTest.java`: `unknownAdmissionIsNeverRetried`.
- **Evidence limit:** Test source inspection is not itself a newly observed test execution. These tests use fixtures/fakes, not a live remote estate. Display neither runtime metrics nor a PASS claim unless a corresponding pinned execution receipt exists.
- **Architectural meaning:** A remote operation may be accepted despite a lost reply. The local transaction does not undo remote effects. An explicit committed claim limits duplicate consumer submission.
- **Team effect:** Features using this shared approval boundary do not each invent their own uncertain-response retry policy.

**Claim B:** “Moving the guarded `UPDATE` to a private `@Transactional(REQUIRES_NEW)` method called via `this` is behavior-preserving.”

- **Status:** **Hypothesis to reject/verify, not repository source.**
- **Reasoned mechanism:** Proxy-based Spring transaction advice does not apply to private self-invocation. The outer `NOT_SUPPORTED` still applies when entered through the managed bean; the proposed private helper does not gain a proxied `REQUIRES_NEW` boundary. A JDBC connection used outside the intended transaction may autocommit, so merely observing a row at Host arrival is not conclusive proof that the annotation worked.
- **Required discriminating experiment:** Use controlled connections and a known transaction/auto-commit policy; inspect transaction synchronization/state during the helper, the write and independent reader's visibility, the concurrent losing caller, and the persisted outcome after an injected failure. Explicitly distinguish `as written`, `hypothetical`, `reasoned schedule`, `test-run testimony`.
- **Critical negative proof:** “Both versions returned ADMITTED once” does not establish transactional equivalence.

**Claim C:** “A retained `SUBMITTING` record with no confirmed local result should be presented as `UNCERTAIN`.”

- **Source:** Same class, mapping method lines 157–172, focal `visibleStatus = "SUBMITTING".equals(status) ? "UNCERTAIN" : status;`.
- **Limit:** `UNCERTAIN` describes local knowledge, not a negative Host result. `REFUSED` and `ADMITTED` require different evidence.

## 5. Data/contract boundary — proposal only

Do not store an explanation as loose HTML plus an arbitrary code sample. One authoritative *claim* should bind to one or more typed evidence anchors. A lightweight design example:

```json
{
  "claimId": "spring.approval.claim-committed-before-send.v1",
  "statement": "The submission claim commits before remote admission",
  "competencyIds": ["transaction-boundaries", "distributed-effects"],
  "anchors": [
    {
      "kind": "repository-source",
      "repository": "BPMSoftwareSolutions/sfx-springboot",
      "commit": "607713693aaf1c1b07edf671294db7158c9dafbd",
      "path": "src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java",
      "lineStart": 92,
      "lineEnd": 103,
      "focusedLines": [92, 96, 102],
      "role": "implements-the-claimed-sequence"
    },
    {
      "kind": "test-source",
      "repository": "BPMSoftwareSolutions/sfx-springboot",
      "commit": "607713693aaf1c1b07edf671294db7158c9dafbd",
      "path": "src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java",
      "symbol": "uncertainAndInterruptedAdmissionsCannotBeResubmitted",
      "role": "asserts-a-negative-case"
    }
  ],
  "interpretationStatus": "reviewed-source-behavior",
  "runtimeEvidence": null
}
```

This is **not** an accepted `sfx-website` schema or proof of a completed test run. The repo agent must adapt the model to existing JSON Schema, source authority and projection contracts, and require exact source-content verification before displaying a claim as pinned. Never invent a SHA-256 or a source digest; resolve them from exact bytes. On mismatch, show a **source changed/held** state rather than silently retargeting to HEAD.

### Distinguish five important kinds of revelation

- `repository-source`: exact authorized bytes from a pinned repository revision.
- `framework-rule`: authoritative external specification or documentation with version/scope.
- `teaching-equivalent`: reviewed illustrative code that explains a mechanism; not the product's original source.
- `hypothetical-refactor`: candidate code whose behavior must be predicted/tested; not a shipped implementation.
- `execution-testimony`: actual run, fixture, environment and outcome with identity/time/digest if available; not a diagram inferred from text.

A source reference **supports** or **contradicts** a claim; code does not automatically prove a distributed runtime outcome. A rendered diagram is not a trace. A compiled example is not evidence of production resilience.

## 6. Cognitive reinforcement policy

1. **Predict before revealing when appropriate.** In an assessment-mode prompt, preserve the unaided attempt before making the answer evidence visible; in practice mode, allow self-directed revealing immediately. Neither mode hides safety-critical explanations. Do not pretend an assisted response was unaided.
2. **Progressive inspection:** concept hint → source lines → call/transaction flow → tests/negative cases → principal consequence; learner chooses depth. Do not flood the lesson with code by default.
3. **Bidirectional recall:** the learner must eventually translate *prose to code* (“locate the guard”), *code to prose* (“explain the invariant”), and *code to experiment* (“design a test that would falsify the claim”).
4. **Stable anchors across sessions:** the same term/line/claim identities are reused across Explore, Predict, Compare, Explain and Check; do not regenerate different snippets and explanations for the same claim.
5. **Spaced retrieval:** later labs can ask the learner to reconstruct the concept without revealing first, then show the same original source and any new evidence; the learning history must distinguish attempt context and assistance state.
6. **No unearned awards:** a reveal click, answer choice, or completed interaction is not a principal-engineering competency proof. Keep scored/evaluated/human-reviewed signals separate.

## 7. Security, provenance, economics and accessibility

- **Authorization:** source visibility respects repository/private-license access, course enrollment and individual learner scope. Never leak private code into public lessons, search indexes, shared social cards, or AI-generated feedback without authorization.
- **Cost:** store immutable references, tight source spans, content addresses, and cacheable syntax tokens; avoid copying large repositories or generating separate code blobs per answer. Lazy-load source when opened. Do not require model inference to resolve a known claim-to-source mapping.
- **No unauthorized effects:** reading/revealing code is a read-only learning operation. A runnable test must use an isolated, explicitly authorized fixture/sandbox; no new SFX Host API routes or estate invocations from page reads.
- **Fidelity:** if the source or referenced version no longer matches, show held/missing proof rather than quietly updating to a different method. Preserve the prior evidence for history.
- **Interaction:** all clickable tokens and reveal controls support keyboard and screen reader; clear focus indication, accessible role/name, Escape behavior and focus return. Mobile inspector respects the existing workbench drawer/overlay conventions. Code is selectable and not an image. No hover-only teaching requirement.
- **Reuse:** one shared revelation contract and UI primitive supplies all activities and courses. Platform-neutral source/claim/evidence binding, with language-specific highlighting provided by existing/approved syntax mechanisms. Do not add per-language bespoke page handlers.

## 8. First vertical slice and acceptance gates

**Scope:** Spring Bootcamp lesson 04.2 only; no speculative code-execution platform.

**One complete learner journey:**

```
Explore real source
  -> select @Transactional / private / final / TransactionTemplate
  -> inspect contextual meaning and evidence anchor
  -> Predict outcome without spoilers
  -> reveal which source supports/rebuts each answer option
  -> Compare paired code, flow nodes and observed vs hypothetical statuses
  -> Explain from memory, then show source-based critique
  -> Check a fault outcome; reveal map() + concurrency tests
  -> articulate principal-level team leverage and remaining uncertainty
```

Required verifiable gates:

| Gate | Acceptance fact |
| --- | --- |
| R1 | On every lesson activity, a meaningful assertion has `Reveal implementation` or an explicitly labeled non-code evidence route; no orphan explanations. |
| R2 | Selecting a source term highlights its exact source span and explains language semantics *and* architectural consequence. |
| R3 | Selecting a compare step highlights the relevant lines in **both** actual and hypothetical views; absent evidence remains absent. |
| R4 | Predict and Check support right **and wrong** options with attributable counterexamples and preserve assisted/unaided status. |
| R5 | Explain allows unaided learner writing, then reveal; no fabricated grading or equivalence. |
| R6 | Private self-invocation is distinguished from externally proxied invocation; `public` alone does not fix `this` calls. |
| R7 | `SUBMITTING` shown as `UNCERTAIN` only describes locally retained knowledge; remote acceptance is not inferred. |
| R8 | Cross-language tabs identify exact repo implementation vs teaching equivalence; test parity is claimed only with actual conformance evidence. |
| R9 | Mobile and keyboard users can inspect the same sources and return focus to the invoking assertion. |
| R10 | Source pins are verified, authorized, and fail closed on missing/mismatched bytes. |
| R11 | A reveal action performs no remote execution or capability admission; tests/simulations are separate explicit user actions. |
| R12 | No new logo/theme/shell/Host API is introduced; the live product reuses SFX CSS/icons/navigational semantics. |

**Implementation order:** (1) claim-to-evidence contract and fixture, (2) one shared reveal inspector and inverse code-to-claim selection, (3) hook all five lesson activities, (4) source/test parity and assisted-state tests, (5) extend via the same primitive to incident clinic, modernization and principal reviews. Follow `docs/sdlc.md`: owner approves design, repo agent builds/checks, owner proves locally, push only on owner's word.

## 9. Failure cases the design should reveal, not hide

- An explainer has a syntactically plausible Java snippet but no source pin → **ILLUSTRATIVE ONLY**.
- A model produces six identical-looking implementations but no proven shared semantics → **PARITY NOT ESTABLISHED**.
- A test is present in the repository but wasn't executed for this lesson revision → **TEST SOURCE AVAILABLE; RUN NOT OBSERVED**.
- A snippet is pinned to a different commit or its bytes changed → **SOURCE HELD; REVIEW REQUIRED**.
- The learner clicks “reveal” before predicting in practice mode → **ASSISTED LEARNING**, not misconduct.
- A user is unauthorized for private source → **UNAVAILABLE** with no fallback to the source bytes.
- A learner says “The Host rejected the request” after seeing an absent run ID → show the `UNCERTAIN` classification and challenge the inference, not just mark the multiple choice wrong.

## 10. What success would look like

A learner who originally recognizes `@Transactional` as a Java annotation can, later and without prompts:

- locate the real proxy and transaction boundary in unfamiliar Spring code;
- predict the consequences of a refactor, including self-invocation and auto-commit;
- propose a falsifiable transaction/concurrency test and explain what the test does **not** establish;
- communicate a sound architectural invariant in natural language;
- judge whether the change reduces or increases downstream teams' recurring decisions and operational risk.

**That is code fluency in service of principal engineering: understand meaning, locate its embodiment, test the effect, preserve the invariant, and make future product delivery easier.**

## 11. Analyze code

[Analyze code](source/WorkbenchService.java.analysis.html) extends the source reader with five views. Explain traces the responsibility and invariant. Code smells starts an investigation. SOLID tests applicability against the selected boundary. Quality connects a claim to its evidence and limits. Refactor compares the current code and proposed alternatives before the learner defends a decision.

Each finding carries an independent status. An **observed fact** describes what the pinned source or a reproducible static check establishes. A **candidate concern** names the change and the observation that would confirm or rebut it. A **verified defect** needs an attributable reproduction of a violated contract. An **accepted trade-off** records the decision, cost and conditions that could change it. Evidence that does not meet the bar remains explicitly unproven.

An alternative identifies the expected benefit, preserved invariants, behavioral differences, verification needs and modernization consequences. Compare correctness, security, reliability, maintainability, extensibility, modernization and downstream team impact. Keeping the current implementation is a valid decision. SOLID applicability is scoped to the relationship and source inspected.

The [first specimen](code-analysis.json) uses the lesson's pinned files and test source plus labeled proposals. The preview does not execute a test. The target design uses one finding and comparison contract with language-specific analyzers that supply native facts. Model proposals need independent evidence before gaining verified status. Execution requires an authorized isolated fixture. Source analysis has read-only access to the authorized reference, and a missing investigation has an explicit unavailable state.

Use [Natural Technical Instruction](WRITING.md) when explaining how the code works and what the evidence supports. Read the explanation aloud with its code visible so a reviewer can check the wording against the implementation.

## 12. Code tooltips

Use one tooltip for the editor wherever the Studio shows source, examples or proposed changes. Hover, tap or focus a term to read its explanation beside the code. F2 starts keyboard browsing within a code block. The arrow keys move between terms and Escape closes the tooltip. Existing links to the source inspector keep their click and keyboard behavior.

Author terms in [the glossary](code-hints.json) using [the draft schema](contracts/code-hints.draft.schema.json). Match a lesson note to its pinned source and line. For other tokens, look up the language and spelling, then try the shared glossary. Where the grammar can only tell you the role, label the tooltip **Syntax guide** and point the reader to the declaration or import. Only a known declaration can establish a type, method or annotation’s identity. Words inside comments and strings keep their original syntax coloring.

Use the same renderer for published excerpts, full files, Markdown fences, comparisons and Reveal code. Keep the source text, original line numbers and evidence labels intact. Load the glossary once and put only term references in the editor markup.

## 13. Reveal flow

Diagrams meet [the diagram standard](../sidefx-learning-studio-enterprise-v04/DIAGRAMS.md). Every **Reveal code** has a **Reveal flow** beside it, its own: the path that code takes through the page's diagram, with the edges the code carries out marked, as the pairing beside the code declares ([§6](../sidefx-learning-studio-enterprise-v04/DIAGRAMS.md#6-placement-is-recorded-not-sprinkled)). No two on a page are the same, and both lanes of a comparison can be open side by side. The owner, 2026-11-20: “there should be no where in the learning system where there is a "Reveal code" without an accompanied "Reveal flow".” And: “duplicate reveal flow doesn't exist on any page. … If the code changed in reveal code then that change should be represented in reveal flow.”

Each module has one orchestrated diagram of the system its investigations act on, in a closed **Reveal flow** under the module's outcome. Each investigation with a path through that system is a named flow; the learner picks one and the diagram dims what is off its path. Lesson 04.2 shows module 04's diagram with its own path picked first. Where a module's diagram sits, or why it has none, is recorded in [the placements](../sidefx-learning-studio-enterprise-v04/data/diagram-placements.json). The owner, 2026-11-19: “We need orchestration. Like this one should have been one orchestrated diagram.”
