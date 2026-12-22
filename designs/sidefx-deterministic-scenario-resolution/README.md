# Transform a repository into scenario circuits

In SideFX, an engineer asks the AI agent to **Transform** an entire repository into canonical features and scenario circuits, **Verify** the flow to downstream consumers, then **Publish** the verified features and circuits to cloud storage.

## The engineer’s experience contract

The owner set the goal on 2026-12-22.

> As an engineer, I want my AI agent to successfully transform an entire repository of code to canonical features, monotonic scenario circuits, with an upstream-to-downstream-consumer flow that is formally verifiable with computational fixtures. There should be very little friction in this process. I shouldn't see all these unresolved steps and meaningless circuits.

**The first screen starts with code.** In Project code, the engineer selects a repository and revision and asks the SideFX agent to transform it. The agent takes responsibility for discovering behavior, explaining it, testing competing explanations and repairing gaps. The engineer can follow any result back to the code without having to classify functions, wire circuits or work through a queue of unresolved steps.

The [owner’s original statement](experience-contract/owner's%20original%20statement.md) puts the engineer’s experience first. The [review](experience-contract/review.md#1-the-complete-contractual-hierarchy) traces it down to physical effects and back. The [adopted rules](experience-contract/README.md#apply-the-same-rule-at-every-entry) apply to the design, the agent and the code it modernizes.

The [experience contract](data/experience-contract.json) describes one service. In Project code the engineer asks for a transformation, inspects the result and publishes it. The agent, kernels and API capability catalogue carry out that request. The canonical feature describing **the engineer’s task** governs the three scenes. The canonical features **discovered in the repository** each describe what their own consumers need.

## The scenes

The design requires exactly three scenes, in order. They follow the same repository revision from the first request to the stored result. Each scene can demonstrate several scenarios. Each beat names its scenario in `serves`, and its caption uses the language of that scenario’s Given, When or Then.

### 1. Transform

```gherkin
Given the entire repository at a specific revision and the engineer's authorization
When the engineer asks the SideFX agent to transform the code
Then every behavior belongs to a named scenario of a canonical feature
And every code step is accounted for by the responsibility it serves
And the engineer can follow each scenario from its input to the consumer of its outcome
```

The agent reads the code into SEJ and inventories public behavior and effects. It identifies who needs each result, the preconditions, the responsibility and the independently testable outcome. A thousand-line method might yield thirty scenarios. One scenario might cross several files. The responsibilities determine the count. A helper stays visible beneath the operation it serves.

A **monotonic scenario circuit** runs forward from one input through one event and its provider calls to exactly one outcome. Where the code branches to different outcomes, the agent gives each path its own scenario. Each connection shows who supplies a value, which operation consumes it and under what condition. The path ends at a downstream consumer, a declared external boundary or a terminal effect.

The first result shows those features and connected circuits. If two explanations fit, the agent finds a fixture that distinguishes them and a versioned rule evaluates the evidence. Only a business choice the evidence cannot settle comes back to the engineer, once, with both consequences. The agent remembers the answer and finishes the transformation. Hiding an unaccounted step would still leave the transformation incomplete.

### 2. Verify

```gherkin
Given the transformed revision and the expected outcomes of its scenarios
When the agent runs the computational fixtures through the designated kernels
Then each fixture reaches its declared outcome and checks the effects its consumers depend on
And the engineer can inspect the expected and observed results on the same circuit
```

The [verification scopes](experience-contract/review.md#4-formal-verification-becomes-compositional) connect an individual calculation to the engineer’s goal.

| Scope | What the fixtures and comparisons must establish |
|---|---|
| Provider | The result satisfies the contract of the operation that called it. |
| Scenario | The actual outcome and its effects meet the scenario’s postconditions. |
| Connection | The upstream result supplies the downstream input under the declared condition. |
| Composition | The combined paths fulfill the parent obligation, preserving call order, repeated checks and forbidden effects. |
| Modernization | The agent compares the original and reconstructed behavior and records any authorized difference. |
| Experience | The consumer receives the promised result, including the correct durable state and message. |

The agent checks normal, refused, uncertain, interrupted and concurrent paths where they apply. A missed outcome is a counterexample. The agent shows the discrepancy, repairs it within its authority and reruns the affected scenarios and their consumers. A successful provider call alone cannot establish that the person got the promised result.

Evidence follows the same revision, feature and scenario identities back to the engineer’s goal. A passing fixture establishes its case. Exhaustive exploration covers its stated bounds. A formal claim states the property, assumptions, domain, method and evidence. On a later revision the agent follows moved code by content, keeps prior evidence tied to its revision and rechecks the claims affected by the change.

### 3. Publish

```gherkin
Given the verified canonical features and scenario circuits for this revision
When the engineer publishes them under an approved pattern
Then SideFX persists every canonical feature and its scenario circuits in cloud storage
And the engineer can reopen the published revision and trace each circuit to its feature and evidence
```

The engineer approves a pattern once. The [API capability catalogue](../../docs/authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores) composes the declarations and the estate stores them as given. The published result identifies the revision, the stored features and their circuits by digest, with [references to the evidence](../../docs/composition-by-reference.md). If only the code location changes, the new binding can point to the same verified content.

**Published** means both the feature definitions and the circuits can be retrieved from cloud storage. A local drawing, a passing verification run or an approval alone leaves that outcome unproven.

## One example through all three scenes

In the drawing project, the engineer asks the agent to transform the repository. One feature it finds is [Save a drawing to its project file](data/obligations.json). The editor consumes the result of capturing the drawing, writing the file and reading it back. The agent separates the three outcomes and verifies them against the [recorded runs](assembly-review/observations.json).

| Given | When | Then | Evidence the engineer can inspect |
|---|---|---|---|
| A drawing is ready | The engineer saves it | The editor reports `saved` | The file read back has the same digest as the file written. |
| A drag is active | The engineer saves it | The editor reports `refused` | Capture reports the active drag and no write occurs. |
| The write was acknowledged | The editor reads back different content | The editor reports `unverified` | The two digests differ, so the editor cannot claim success. |

The last two fixtures pass only if the circuit reaches the specified outcome and respects its effects. A test that stops at an unexpected error fails. Publishing preserves the **Save** feature and the circuits for all three outcomes alongside the other verified features of the revision. Saving the drawing itself is the behavior under test. Publishing stores the transformation.

## Where the six earlier scenes belong

The former scene IDs describe work inside the three goals. They no longer define the engineer’s navigation.

| Former scene | Where the engineer encounters that work |
|---|---|
| `resolve` | **Transform** discovers actions, infers candidate responsibilities and resolves them by rule. |
| `assembly` | **Transform** reveals the connected features. **Verify** lights the recorded path on that same drawing. |
| `ambiguous` | **Transform** asks once for a business decision only when fixtures cannot distinguish the alternatives. |
| `counterexample` | **Verify** shows the failed expectation, the agent’s repair and the rerun. |
| `stale` | **Verify** rechecks the affected behavior. **Publish** keeps the revised binding to unchanged content. |
| `rules` | **Verify** tests the resolver on its own fixtures, including reversed declaration order. |

**Publish** supplies the missing final outcome. The engineer can leave Project code and later recover the verified features and their circuits from cloud storage.

## Run it

This is a [design simulation](../../AGENTS.md). The prototype uses recorded and simulated data. It calls no live model, admits no estate run and writes nothing to cloud storage. The three scenes above define acceptance. The [use cases](data/uses.json) and [scene files](data/scenes) determine what the local player can demonstrate.

From the repository root, start the design server with the following command. It prints the local review address and the available scene links.

```sh
node designs/sidefx-deterministic-scenario-resolution/scripts/serve.mjs
```

The [design check](scripts/check.mjs) replays the scenes against their contracts. The [walk tool](scripts/look.mjs) records screenshots in a chosen output directory.

```sh
node designs/sidefx-deterministic-scenario-resolution/scripts/check.mjs
node designs/sidefx-deterministic-scenario-resolution/scripts/look.mjs <out-dir>
```

## How deterministic scenario resolution supports the engineer

The [research](research.md), [resolution proposal](SideFX-Deterministic-Scenario-Resolution.md), [offline qualification](qualification/README.md) and [assembly review](assembly-review/review.md) explain the mechanics. The original reader produced 31 circuits and 778 steps for the drawing project. Those numbers measure the code underneath the features. The [experience contract](data/experience-contract.json) determines what opens in front of the engineer.

- **Discovery runs inside Transform.** The agent observes actions on their cases during conversion and again as revisions land. The scenarios document includes operations initiated outside the page controls, such as the IDE’s save and the project’s file reads and writes.
- **The resolver evaluates evidence.** The kernel runs the [versioned SEJ rule](data/sej/resolve-scenario-obligation.json) against the facts and six facets of each obligation in scope — identity, intent, contracts, policies, evidence and bindings. The [dispositions](data/dispositions.json) explain decisions and guide the agent’s next action. A model can propose explanations or improve wording. With the facts and declarations fixed, wording cannot change the decision.
- **Assembly and Rules are inspection views.** After transformation, Assembly shows the canonical chips and typed calls. Pressing a chip reveals the capability, scenario network, one case, the event’s operations, the source circuits and the provider under its kernel (OA2 through OA8). Rules lets the engineer inspect the resolver’s own [fixtures](data/fixtures.json). Neither view requires a separate task.

## What it holds to

1. **Resolve by rule.** The [reader](data/project.json) supplies the facts. The [resolver](js/resolve.js) runs its SEJ through `fixtureRunOf` and the Node kernel. The decision is independent of names, presentation and declaration order. In the [qualification](qualification/results/summary.json), five controls matched the add-item obligation, which accounted for 213 of 778 steps. That measures one obligation in isolation. The whole transformation must cover the remaining steps too.
2. **Account for the entire revision.** Count observed triggers against discovered triggers, settled behaviors against observed behaviors, and steps bound to responsibilities against all steps. Include gestures, entry points and startup alongside controls. A reason why a step remains unassigned helps the agent repair the gap. That step still counts as unassigned.
3. **Resolve exceptions once.** For [Move right](data/inference.json), a drawing with room to the right distinguishes a nudge from alignment to the edge. The rule tests the candidates for that action alone. If the evidence still supports both, the engineer [chooses once](data/acts.json). Keep the accepted identity while the evidence holds. Surface a contradiction with its counterexample.
4. **Trace every binding by content.** Each operation names the source ranges it uses and the calls or changes it depends on. The scenarios document tracks meaning separately from binding. Wording and location do not determine meaning. A moved range can be found by its content. A changed range requires fresh evidence for the affected claims.
5. **Keep evidence with its revision.** The digest of the SEJ names the revision. The shared `applySejEdits` applies [edits](data/edits) to the original. Observations can be reused when the same content recurs. Never relabel an earlier run as evidence of a later run.
6. **Inspect evidence on the circuit.** Select a component to see its feature specification, SEJ, expected result, observed result and verdict. Each level opens from the same chip, with the path back visible ([surface levels](data/surface.json)). Each provider sits under the kernel that runs it.
7. **Replay the actual calls.** The [assembly](data/assembly.json) pins the [recorded runs](assembly-review/observations.json) by digest. Each visit must follow a call its parent declares and return an outcome its chip declares, with one root per run. The [trace](js/resolve.js) lights those calls on the existing topology. Screen order and operation order alone create no dependencies.
8. **Keep the design driven by contracts.** Obligations, fixtures, revisions, actions, cases and [glyphs](data/glyphs.json) are data. The design uses circuit maintenance’s shell, chips, dock, SEJ strip and shared scene player. The [stylesheet](styles/sidefx-deterministic-scenario-resolution.css) supplies the remaining layout with fixed boxes declared in [data/fit.json](data/fit.json).
9. **Trace the experience in both directions.** Each [beat](contracts/scene.draft.schema.json) names its scenario and obligations. Every scenario and obligation must appear in a beat. The player shows the Gherkin reference on hover or focus, and the review page groups the scenarios under the goal they demonstrate. Every success indication requires evidence for that specific outcome. The review, player, [use cases](data/uses.json), [backend needs](data/needs.json) and [integration coverage](../../docs/integration/README.md) must agree on the same three scenes.

## What is real, and what is the design's

**Read where it is kept:**
- The drawing project's first revision, [data/taken/tiny-svg-editor.revision-1.sej.json](data/taken/tiny-svg-editor.revision-1.sej.json): every circuit as Project code's Download SEJ saves it, written from tiny-svg-editor by sfx-platform's page reader. Its digest is the revision the research qualified.
- The qualification's measurements of each control on a drawing with room, a full drawing and an active drag, read from [qualification/results/summary.json](qualification/results/summary.json) by its bytes.
- The qualification's counterexample at capacity 65.
- The assembly review's three recorded runs of the save flow, [assembly-review/observations.json](assembly-review/observations.json), by its bytes.

**The design's own, under its contracts:**
- The obligations, the members the assembly declares and their feature specs ([data/obligations.json](data/obligations.json), [data/assembly.json](data/assembly.json)).
- The revisions after the first, as SEJ edits.
- The observations the qualification didn't take ([data/evidence.json](data/evidence.json) `sets`), drawn dashed as simulated.
- The experience contract: the service and its canonical feature ([data/experience-contract.json](data/experience-contract.json)).
- What the agent infers ([data/inference.json](data/inference.json)).
- The model's wording ([data/wording.json](data/wording.json)).

**Worked out from them:** every trigger, fact, answer, scenario, typed call, boundary, digest, coverage count and saving.

## What the backend must add

[Backend needs](data/needs.json) connects each dependency to the beats it serves. The [integration plan](../../docs/scenario-resolution-integration.md) records the platform work. The acceptance criteria for that work come from the three scenes above. Earlier coverage of the six resolver demonstrations cannot establish that a repository was transformed, verified and published.

| Scene | What must happen behind Project code |
|---|---|
| Transform | `read-code-into-circuit` supplies the facts. `propose-project-scenarios` runs during conversion and proposes responsibilities and distinguishing fixtures without a fixed scenario limit. The catalogue’s `resolve-scenario-obligation` decides by rule. The scenario reader checks bindings by content. |
| Verify | `verify-scenario` runs each scenario’s fixtures through its kernel. The page kernel (`node-page`) records setup, the event and probes separately by revision digest. Project code joins each invocation and result to its circuit so the engineer can trace the evidence. |
| Publish | The catalogue authors the approved declarations and bindings through `declare-feature-obligation`, `bind-feature-obligation` and `retain-scenario-identity`. The storage operation must persist the features and their circuits in cloud storage and make both retrievable by identity and digest. |

The [scenarios document](contracts/document.draft.schema.json) and [resolution record](contracts/resolution.draft.schema.json) describe what the agent derived and how it reached each decision. Proving publication also requires retrieving the stored artifacts for the verified revision.

## Cost

- **The bundle** is about 450 KB, put together on request in about a third of a second. Most of it is the taken revision (440 KB on disk), read once by its bytes.
- **A resolution** runs the resolver once for each action. For the seven buttons that's about fifty milliseconds the first time, most of it spent reading the revision, and about five after that. Each run is kept by the digest of its facts and declarations, so a second discovery, a revision with the same SEJ, or a view drawn again runs nothing new. A revision that lands runs it once for each of its actions. An inference runs it once more for the action it was made for, with the candidates beside the declarations.
- **The assembly** is computed once for each state from the document and the declarations; a run's overlay reads the recorded trace once and keeps it by revision and case.
- **A view, a press, a tie:** each is computed from results already worked out. Nothing is copied: the revision is read where it is kept, and every observation and binding names what it covers by digest.
