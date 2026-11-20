**Yes. This should become the governing authoring discipline for SideFX Learning Studio: establish the invariant and business obligation, define the scenarios and required evidence, then reveal the implementation that carries those responsibilities.**

The repository review gives us the actual component relationships. Your attachment gives us the order in which those relationships should be taught. Together, they establish a stronger requirement:

> **Every taught guarantee must connect a business promise, a boundary contract, a scenario obligation, an execution realization, and inspectable evidence.**

I’ve combined those requirements into a reusable standard and applied them to the Java/Spring session:

[**SideFX Learning Studio authoring standard and lesson 01**](https://chatgpt.com/space/page_7e0ce5e4b4cc8191a967c3dc717bc567)

The document includes the teaching sequence, diagram rules, evidence requirements, revised lesson briefs, laboratory acceptance criteria, and publication gates.

## 1. The lesson must establish the obligation before explaining the component

The learner should encounter a component as the answer to an architectural question.

For this session, the opening question becomes:

> **How does the workbench preserve an approved request’s meaning while crossing local persistence and remote Host boundaries—and establish what it is entitled to tell the user afterward?**

That gives the learner a reason to investigate transaction policy, dependency selection, cancellation, response identity, and capacity.

The opening invariant should be the one established in your attachment:

> Every workflow boundary is governed by a declared contract. Its state advances only when the required admissible evidence satisfies that contract. Otherwise, it produces the applicable governed disposition, which may supply the input to another scenario.

Then introduce the business situation:

A person reviews a staged request, including its version and digest, and approves it. The consumer records that submission is underway, contacts the Host, and retains the supported admission disposition. Later, the person can inspect the existing run or observe its progress.

That situation is grounded in the implementation. `WorkbenchService.approve(...)` checks the reviewed request, commits `SUBMITTING`, calls the Host, and subsequently records `ADMITTED`, `REFUSED`, or `UNCERTAIN`. A retained `SUBMITTING` value is exposed as `UNCERTAIN`. [Source: WorkbenchService approval and state projection](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/8f0f34002969afee7c1cfd919ccc7bdbb0950dc0/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java#L80-L171).

The learner can now distinguish the claims involved:

- The request was staged.
- The person approved a particular request.
- Submission was attempted.
- The Host admitted the request.
- A run produced an observable result.
- The business obligation was fulfilled.

**Each statement requires evidence appropriate to its meaning.** The lesson must preserve those distinctions as it moves into the code.

## 2. The instructional sequence becomes a required structure

I used your six-stage sequence as the core authoring requirement.

| Stage | What the learner must establish |
|---|---|
| **Business promise** | What must become true for the person or organization? |
| **Boundary contract** | Who owns this responsibility, what input is admissible, and what evidence permits its disposition? |
| **Scenario composition** | Which bounded outcome supplies the next responsibility? |
| **Evidence and verification** | What observations would justify the claim, including under adverse conditions? |
| **Execution realization** | Which components and mechanisms perform the responsibility? |
| **Observation and evolution** | What occurred, and how should a newly discovered condition change the governed capability? |

The governing invariant appears before that worked sequence.

Java and Spring details remain available throughout the lesson as implementation references. The default progression introduces them when the learner understands the obligation they are supposed to support.

For example, the learner first establishes:

> “This operation’s transaction policy must remain stable while concurrent requests execute.”

Then the lesson reveals the question:

> “Does a `private final TransactionTemplate` establish that condition?”

That makes the language feature accountable to a previously declared requirement.

## 3. The diagram must preserve meaning across views

The missing `WorkbenchService → HostGateway` connection demonstrated why visual accuracy belongs in this discipline.

A component diagram must show the actual responsibilities and interactions required by the selected scenario. The learner should be able to descend through three coordinated views:

| View | What it explains |
|---|---|
| **Contract and scenario** | Why the work exists, what must become true, and which evidence justifies the outcome. |
| **Responsibility and interaction** | Which components own the work and how the obligation crosses their boundaries. |
| **Execution detail** | The methods, configuration, transactions, cancellation paths, and observations that realize the obligation. |

These should be views of the same declared relationships.

For the approval path, the source establishes:

**Desktop operation → WorkbenchService → HostGateway → Host**

The workbench service also coordinates its local persistence through `TransactionTemplate` and `JdbcClient`. [Sources: desktop approval action](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/8f0f34002969afee7c1cfd919ccc7bdbb0950dc0/src/desktop/java/com/sidefx/consumer/desktop/admin/RecordActions.java#L43-L55) and [WorkbenchService dependencies and calls](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/8f0f34002969afee7c1cfd919ccc7bdbb0950dc0/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java#L36-L138).

For continuing SSE observation, the source establishes a separate worker path:

**RunObserver worker → HostGateway.follow(...) → Host**

That distinction must survive in the diagram. [Source: RunObserver worker and follow call](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/8f0f34002969afee7c1cfd919ccc7bdbb0950dc0/src/main/java/com/sidefx/consumer/workbench/RunObserver.java#L31-L63).

### What each connection must communicate

An arrow should identify whether it means:

- Constructor dependency.
- Runtime invocation.
- Returned information.
- Cancellation.
- Event delivery.
- Evidence reference.

The visual groups also need clear meanings. A teaching category such as “Injected beans” is different from a process boundary or transaction scope.

For the Studio’s 2D and 3D views, I would require **one authoritative relationship model with stable identities**. Moving a component or changing the camera should change presentation while preserving every semantic connection.

Business meaning still has to come from declarations. Extracting a call graph can establish implementation relationships; it cannot independently decide what business claim those calls are authorized to establish.

## 4. The Java/Spring lessons should be reframed around their obligations

The saved revision retains the original technical subjects and changes the primary questions.

### `01.1` — Can another request change this operation’s transaction policy?

**Business promise:** Concurrent work must not silently change the persistence policy governing this operation.

**Boundary invariant:** The local transition executes under its admitted transaction policy.

**Scenario obligation:** Establish the submission claim under that policy.

The learner first identifies the evidence needed:

1. The policy intended for request A.
2. The policy actually received by the transaction manager.
3. The resulting transaction behavior.
4. The committed state visible independently.

Then introduce the faulty laboratory realization: A changes a shared template’s setting, B replaces it, and A executes.

The lesson’s result is the comparison between **intended policy and applied policy**. Object identity and final-field semantics explain how the implementation permits the interference.

The current source constructs the template and configures `REQUIRES_NEW` in the constructor. The per-request mutation is a proposed fault injection, rather than an established defect in that implementation. [Source: template construction and configuration](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/8f0f34002969afee7c1cfd919ccc7bdbb0950dc0/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java#L36-L55).

There is a source-specific qualification worth preserving: `stage()` and `approve()` are annotated `NOT_SUPPORTED`. A laboratory demonstration of `REQUIRED` joining an outer transaction must deliberately establish that context; changing the template setting alone does not demonstrate that behavior in the normal service path. [Source: transactional entry points](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/8f0f34002969afee7c1cfd919ccc7bdbb0950dc0/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java#L57-L81).

That is how the two disciplines reinforce one another: the contractual question determines the exercise, and the actual source determines how the exercise must be constructed.

### `01.2` — Does rollback govern the row this operation changes?

**Business promise:** A failed local change must not remain committed because the transaction manager governed a different resource.

**Boundary invariant:** The SQL change participates in the intended transaction for the intended datasource resource.

**Scenario obligation:** Roll back the local consumer change.

A canonical scenario can remain narrow:

> **Given** an isolated consumer row with an established committed value  
> **When** its local change is rolled back  
> **Then** the consumer row retains that committed value  
> **And** an independent read records the rollback result

The evidence determines the investigation:

- Identify the actual client, manager, and datasource bindings.
- Confirm the operation updated exactly one fixture row.
- Force rollback after the update.
- Wait for the transaction to finish.
- Read the committed result through an independent connection.
- Include a successful commit control.

Only then does the lesson descend into constructor injection, bean selection, qualifiers, and transaction-aware connection lookup.

The constructor is relevant because it receives `JdbcClient` and `PlatformTransactionManager` independently. The obligation concerns whether those dependencies govern the same intended resource. [Source: current constructor](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/8f0f34002969afee7c1cfd919ccc7bdbb0950dc0/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java#L48-L54).

### `01.3` — What responsibility remains when local observation ends?

**Business promise:** Ending an observation must discharge its local resource obligations.

**Boundary invariant:** Resources remain owned until the relevant cleanup obligation has been fulfilled.

This subject contains several responsibilities that should have separate scenarios:

| Scenario | Single result |
|---|---|
| Release an ended local observation | Its owned resources are released. |
| Receive a result after its desktop interaction was superseded | The stale presentation update is discarded. |
| Report run status after local waiting stops | The status is justified by authoritative run evidence. |

Body closure and worker exit are two measurements supporting the resource-release obligation. They should not be combined with remote cancellation and presentation behavior into one overloaded scenario.

The laboratory should establish that a read is blocked, invoke the actual cancellation entry point, and observe body closure and worker exit within a declared deadline.

That creates a clear reason to study the cancellation handle, `finally` cleanup, session lifecycle, and bean destruction.

In the source, `RunObserver` closes follower cancellation handles when it stops followers and during destruction. The foreground desktop “Stop waiting” action has a different scope and explicitly tells the user that it does not cancel an estate run. [Sources: observer cleanup](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/8f0f34002969afee7c1cfd919ccc7bdbb0950dc0/src/main/java/com/sidefx/consumer/workbench/RunObserver.java#L79-L85) and [foreground cancellation](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/8f0f34002969afee7c1cfd919ccc7bdbb0950dc0/src/desktop/java/com/sidefx/consumer/desktop/DesktopWorkbench.java#L539-L547).

### `01.4A` — Is this still the evidence that was captured?

**Business promise:** A representation presented as original evidence remains attributable to the representation covered by its digest.

**Scenario obligation:** Determine whether the presented representation matches the captured evidence.

The learner identifies:

- The captured bytes.
- The digest input and convention.
- The preserved text.
- The parsed tree.
- The representation being presented after a controlled mutation.

The Java record becomes relevant because the learner now needs to know whether the type itself preserves that relationship.

The current gateway creates `HostResponse` from the parsed body, decoded text, and hash of the received bytes. The record exposes a `JsonNode` component without defensive copying. [Sources: response construction](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/8f0f34002969afee7c1cfd919ccc7bdbb0950dc0/src/main/java/com/sidefx/consumer/host/HostGateway.java#L235-L256) and [HostResponse declaration](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/8f0f34002969afee7c1cfd919ccc7bdbb0950dc0/src/main/java/com/sidefx/consumer/host/HostResponse.java).

The exercise should demonstrate which representation the digest supports after the tree changes. It must not imply that the record automatically rejects an unsupported evidence claim.

### `01.4B` — How much observation work may be admitted?

**Business promise:** Increased offered concurrency must respect the declared observation capacity.

**Scenario obligation:** Resolve an observation request against available capacity.

First establish what is bounded:

- Tracked followers?
- Open response bodies?
- Live HTTP exchanges?
- Database connections?
- Remote operations?

Those quantities require different observation points.

Then reveal the executor mechanism. The existing `RunObserver` already uses virtual threads and separately checks `maxFollowers` before registering another follower. At capacity, its current `watch()` method skips additional followers; it does not return a newly defined capacity-refusal receipt. [Source: observer admission and executor](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/8f0f34002969afee7c1cfd919ccc7bdbb0950dc0/src/main/java/com/sidefx/consumer/workbench/RunObserver.java#L31-L63).

If the teaching contract requires an externally inspectable capacity disposition, the lesson should identify that as a requirement to instrument or implement.

**A count of registered followers supports a claim about registration. A claim about live downstream work requires observations of that downstream work.**

## 5. Failure conditions remain inside the same architectural model

This is one of the strongest requirements in your attachment.

The learner should understand the boundary before an adverse condition is introduced. The condition then tests whether the declared obligation remains intact.

For the workbench example:

| Condition | Contractual question |
|---|---|
| The Host response is lost | What admission disposition is justified by the remaining evidence? |
| A competing request changes a shared setting | Did this operation execute under its admitted policy? |
| The wrong transaction manager is selected | Did rollback govern the resource actually changed? |
| Observation ends during a blocked read | Has the local resource obligation been discharged? |
| A parsed tree changes after hashing | Which representation remains attributable to the captured evidence? |
| More observation work arrives than capacity permits | What work was admitted, and what disposition applies to the rest? |

The applicable result might be uncertainty, refusal, an unchanged row, a stopped local observation, or an identified mismatch.

Those can be correct results.

Consequently, a successful laboratory assessment should mean:

> **The scenario produced the disposition required by its contract under the injected condition, and the evidence supports that conclusion.**

It should not depend on every operation ending in a business success state.

## 6. The Studio must make the strength of evidence explicit

I added a requirement to distinguish these evidence categories:

| Category | What it establishes |
|---|---|
| **Declared requirement** | What the governing contract requires. |
| **Inspected source** | What implementation and configuration exist at the identified revision. |
| **Test definition** | What a test is designed to evaluate. |
| **Executed test** | What occurred under the specified test conditions. |
| **Formal result** | What a model establishes under explicit assumptions. |
| **Observed execution** | What the identified run recorded at its instrumented boundaries. |

This distinction applies to the Studio itself.

For example:

- The source can establish that `WorkbenchService` receives `HostGateway`.
- A controlled run can establish that a particular approval traversed that dependency.
- A model can establish a safety property under its declared assumptions.
- A provider receipt can establish a particular external observation.

The lesson must claim only what its evidence supports.

Each laboratory receipt should identify the obligation, applicable contract or policy revision, implementation revision, input or fixture, injected condition, observation point, expected disposition, observed disposition, and scope of the conclusion.

That receipt is a **requirement for the learning experience**. It should be mapped to existing application evidence where available, with any additional instrumentation identified explicitly.

## 7. This should become a lesson publication gate

The discipline needs to affect whether a lesson is admitted for publication.

I defined these acceptance conditions in the standard:

| Gate | Required condition |
|---|---|
| **Meaning** | The opening establishes the invariant, business promise, and supported claim. |
| **Scenario scope** | Each scenario owns one obligation, produces one result, and has an attributable signal. |
| **Composition** | Dependencies and alternative dispositions are expressed outside individual scenario bodies. |
| **Ownership** | Every boundary identifies its owner, admitted input, evidence, and applicable policy. |
| **Diagram fidelity** | The selected execution path includes its actual component relationships and labels their meanings. |
| **Provenance** | Source and policy references identify the revision used by the lesson. |
| **Verification** | Acceptance criteria are observable at the boundary being claimed. |
| **Assurance** | Requirements, source findings, test results, formal results, and live observations remain distinguishable. |
| **Failure handling** | Ambiguous and unsuccessful conditions have governed, visible dispositions. |
| **Evolution** | Changes have an explicit qualification and release path. |

Some checks can be structural: missing contracts, dangling edges, absent evidence links, or inconsistent identities across views.

Other checks require semantic review: whether the contract expresses the right business obligation, whether the scenario contains one responsibility, and whether the evidence is sufficient.

The authored standard and revised lesson are complete. Connecting these gates to the Studio’s authoring and publishing workflow is the implementation step that would make the discipline enforceable in the product. The saved text has been checked; its rendered Page layout has not been previewed.

**The learner should leave able to state what must be true, identify what would prove it, locate the realization responsible for it, and explain how it can change without losing its governing meaning.**
