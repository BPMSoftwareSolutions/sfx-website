# Spring Bootcamp — A Course Inside the Principal Software Engineering Path

**V0.2 design addition, 2026-11-18.** The Spring course is deliberately NOT the final credential. It is the first real programming-context laboratory in a cross-domain principal engineering program. An understanding of Java syntax is taught as a stepping stone to execution truth, ownership, security, reliability, reversible modernization and organizational leverage. The course's 36 lessons remain intact below. The complete competency/stage/capstone authority proposal is in [PRINCIPAL-PATH.md](PRINCIPAL-PATH.md).

**Governing course bridge:** each lesson must connect `source mechanism → declared invariant → failure pressure → modernization/scale implication → decisions removed from downstream teams → proof`. Correct multiple-choice answers and clicked tooltips alone never establish mastery.

## Principal engineering crosswalk — all 36 Spring lessons

| Spring lesson | Principal competencies | Concrete engineering pressure / downstream benefit |
|---|---|---|
| `00.1` | PE-01 / PE-07 | Separate consumer presentation from Host execution authority and eliminate domain guessing by web teams. |
| `00.2` | PE-01 / PE-07 | Prove bean discovery only, not blanket security/reliability guarantees; hide boot mechanics from consumers. |
| `00.3` | PE-01 / PE-07 | Classify what a repository test proves versus what a live receipt would prove; prevent false readiness. |
| `01.1` | PE-02 / PE-06 | Distinguish final reference from object immutability to avoid unsafe concurrency assumptions in shared services. |
| `01.2` | PE-02 / PE-06 | Constructor injection makes dependencies explicit and lets alternate providers qualify behind contracts. |
| `01.3` | PE-02 / PE-06 | Lifecycle/shutdown ownership prevents leaked capacity across independent consumers. |
| `01.4` | PE-02 / PE-06 | Use records and virtual threads where their real semantics reduce accidental state and throughput assumptions. |
| `02.1` | PE-01 / PE-06 | Keep HTTP controllers transport-only so domain changes do not cause presentation rewrites. |
| `02.2` | PE-01 / PE-06 | Validate at the appropriate boundary before admitting effects; preserve one shared consumer contract. |
| `02.3` | PE-01 / PE-06 | Keep HTML rendering distinct from capability execution; UI release should not carry domain policy. |
| `02.4` | PE-01 / PE-06 | Prove presentation security and error semantics across controlled request journeys. |
| `03.1` | PE-03 / PE-01 | Centralize shared access checks in the filter chain while preventing silent domain authorization transfer. |
| `03.2` | PE-03 / PE-01 | Distinguish identity proof and role authority to support multiple consumers without authority inflation. |
| `03.3` | PE-03 / PE-01 | Show where proxy method-security advice intercepts and where it does not, including direct service calls. |
| `03.4` | PE-03 / PE-01 | Enforce session and ownership rules below the web route; the JavaFX consumer should inherit protection. |
| `04.1` | PE-02 / PE-04 | Make persistence constraints and migration ownership visible; do not confuse DB transaction with whole effect. |
| `04.2` | PE-02 / PE-04 | Protect claim-before-effect invariant under proxy/self-call refactoring; share one admission policy. |
| `04.3` | PE-02 / PE-04 | Use compare-and-set to remove race-dependent decision making from downstream features. |
| `04.4` | PE-02 / PE-04 | Represent uncertain remote effects honestly and prohibit blind retries across local/remote boundaries. |
| `04.5` | PE-02 / PE-04 | Prove two concurrent approvers produce at most one remote submit, even if local readers see uncertain state. |
| `05.1` | PE-04 / PE-07 | Centralize HTTP contract, deadline and bearer mechanics behind the Host boundary. |
| `05.2` | PE-04 / PE-07 | Declare retry eligibility per operation; applying a generic retry to admitRun can duplicate effects. |
| `05.3` | PE-04 / PE-07 | Bound streaming resources and require evidence for observed events; no unbounded UI polling. |
| `05.4` | PE-04 / PE-07 | Separate canceled observation from cancellation of admitted work for truthful user experience. |
| `06.1` | PE-01 / PE-07 | Module boundaries prevent one consumer feature from importing another module’s private implementation. |
| `06.2` | PE-01 / PE-07 | Match proof type to claim: unit, component, contract, integration, load, failure and live operations are different. |
| `06.3` | PE-01 / PE-07 | Transport/schema conformance cannot alone prove business fulfillment. |
| `06.4` | PE-01 / PE-07 | A green build is necessary for some changes but does not qualify runtime readiness or enterprise resilience. |
| `07.1` | PE-04 / PE-06 | Use declared profiles so environments can differ without copy-pasted product implementation. |
| `07.2` | PE-04 / PE-06 | Distinguish process liveness, database readiness, Host connectivity and user-observed objective. |
| `07.3` | PE-04 / PE-06 | Bound concurrency and shutdown to prevent resource contention and protect graceful degradation. |
| `07.4` | PE-04 / PE-06 | Web and JavaFX share service contracts so delivery surfaces can evolve independently. |
| `08.1` | PE-01 / PE-05 / PE-07 | Write one capability obligation with a measurable experience, not a framework-first design. |
| `08.2` | PE-01 / PE-05 / PE-07 | Compare concrete alternatives and identify the first divergence at the true execution boundary. |
| `08.3` | PE-01 / PE-05 / PE-07 | Derive proof obligations for security, reliability, scale, maintainability, and reversibility. |
| `08.4` | PE-01 / PE-05 / PE-07 | Defend a reversible decision with counter-evidence, ownership, and an organizational benefit. |

**Across the course:** the Spring annotation lab is one proof-bearing specimen; the case clinic and modernization lab show how the same principles matter outside Spring. The principal capstone demands actual boundary, incident, migration and team-enablement evidence before any reviewed demonstration can be claimed.

---

# Spring Bootcamp — Complete Curriculum Design

**Design syllabus:** 9 modules, 36 specified lessons. Only lesson 04.2 is interactive. This is not a claim that 36 instructional lessons are fully authored, tested or deployed.

## Learning promise

Given a real Spring-based enterprise interaction, the learner can predict implementation behavior, explain security and transaction boundaries, compare alternatives, and cite verification evidence without inventing execution proof.

### Intended audience

Experienced backend/platform engineers; optional Java syntax refresh

### Prerequisites

- Java 21 JDK
- Maven wrapper
- Ability to read Java and HTTP requests

## Teaching format

Start with a code-review claim, an operational constraint or a disputed observation. Give the learner pinned code, a realistic input and the mechanism that makes the outcome worth predicting. Ask for a trace, counterexample, test result or review decision that could be wrong. An explanation should say where the guarantee comes from, which assumption matters and what the cited evidence leaves unproven.

The [course](course.html) links all 36 investigations to their source and names the evidence to bring. Use the interactive cycle **Inspect → Predict → Compare/Test → Explain → Assess → Reinforce** for the worked lab. Definitions help the learner read the code. Assessment uses attributable attempts and a rubric.

Course references open the pinned source in Learning Studio. The language profile determines token colors and indentation using the Workbench's monospace typography. Keep the original line numbers and whitespace, mark the cited line, and keep the path and revision visible. Documents use the Workbench's readable content layout. Editor highlighting describes syntax. A highlighted type name does not establish its runtime binding.

Pair code-backed reasoning with a collapsed **Reveal code** control. Give each answer or comparison lane the lines that support its own claim, then name what to look for in the excerpt. Keep the learner on the page with their draft or answer in place. Use pinned line references for repository code and label proposed refactors or test fragments at the point of reading.

## Full module and lesson map


### Module 00 — Follow a Real Enterprise Request
**Outcome:** Trace an actual request from presentation through governed authority to observable outcome.

**00.1 Map the source and ownership**
- Scenario: Given the application modules, when an operation is traced, then the learner identifies which system owns its meaning.
- Proof obligation: Draw a call path and label boundaries.
- Source: [`docs/architecture.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/architecture.md)
- Source: [`src/main/java/com/sidefx/consumer/ConsumerApplication.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/ConsumerApplication.java)

**00.2 Understand the Spring entry point**
- Scenario: Given a process startup, when Spring scans the application, then the learner explains what objects and boundaries are established.
- Proof obligation: Predict changes when method-security advice is removed.
- Source: [`src/main/java/com/sidefx/consumer/ConsumerApplication.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/ConsumerApplication.java)

**00.3 Classify claims and evidence**
- Scenario: Given a README and test receipt, when conclusions are drawn, then demonstrated, simulated and unproven outcomes remain distinct.
- Proof obligation: Label five statements with their evidence level.
- Source: [`README.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/README.md)
- Source: [`docs/implementation-status.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/implementation-status.md)


### Module 01 — Java 21 & Spring Dependency Injection
**Outcome:** Explain Java object semantics and Spring-managed dependency construction.

**01.1 private, final and object identity**
- Scenario: Given a final service field, when the referenced object mutates, then the learner distinguishes reference stability from immutability.
- Proof obligation: Explain why final does not make TransactionTemplate immutable.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)

**01.2 Constructor injection and bean selection**
- Scenario: Given a managed service, when the application starts, then required collaborators resolve from the context.
- Proof obligation: Trace WorkbenchService constructor dependencies.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)

**01.3 Bean lifecycle and cleanup**
- Scenario: Given a HostGateway bean, when the context closes, then shutdown-owned resources are explained.
- Proof obligation: Locate the lifecycle hook and list owned resources.
- Source: [`src/main/java/com/sidefx/consumer/host/HostGateway.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/HostGateway.java)

**01.4 Java records and virtual threads**
- Scenario: Given a service result and concurrent transport test, when data crosses a boundary, then Java constructs are selected correctly.
- Proof obligation: Contrast immutable record shape with executor/cancellation behavior.
- Source: [`src/main/java/com/sidefx/consumer/host/HostResponse.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/HostResponse.java)
- Source: [`src/test/java/com/sidefx/consumer/host/HostGatewayTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/host/HostGatewayTest.java)


### Module 02 — Spring MVC & Presentation Contracts
**Outcome:** Explain binding, routing and delivery without turning HTTP controllers into domain authorities.

**02.1 Controller, model and redirect**
- Scenario: Given an interaction POST, when staged, then the client reaches the resulting resource by redirect.
- Proof obligation: Trace POST /interactions to redirect.
- Source: [`src/main/java/com/sidefx/consumer/web/WorkbenchController.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/web/WorkbenchController.java)

**02.2 Contract admission before delivery**
- Scenario: Given inbound JSON, when prepared, then schema and wire-precision checks precede admission.
- Proof obligation: Predict rejection of precision-losing input.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)

**02.3 HTML rendering vs domain execution**
- Scenario: Given a Thymeleaf view, when it is rendered, then no remote admission is inferred.
- Proof obligation: Identify read-only rendering path and service call.
- Source: [`src/main/java/com/sidefx/consumer/web/WorkbenchController.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/web/WorkbenchController.java)
- Source: [`src/test/java/com/sidefx/consumer/web/WebJourneyTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/web/WebJourneyTest.java)

**02.4 MockMvc across boundaries**
- Scenario: Given browser requests, when sent without CSRF or origin authority, then refusal is observed.
- Proof obligation: Inspect one test that proves a forbidden write.
- Source: [`src/test/java/com/sidefx/consumer/web/WebJourneyTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/web/WebJourneyTest.java)


### Module 03 — Spring Security & Identity
**Outcome:** Distinguish authentication, authorization, session validity and proof of a consequential effect.

**03.1 FilterChain as an HTTP boundary**
- Scenario: Given a request, when routed, then its applicable matcher and policy are identified.
- Proof obligation: Predict /actuator/info refusal.
- Source: [`src/main/java/com/sidefx/consumer/configuration/WebSecurityConfiguration.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/configuration/WebSecurityConfiguration.java)

**03.2 Host identity vs consumer authority**
- Scenario: Given a valid Host sign-in, when no local role is admitted, then session establishment is refused.
- Proof obligation: Explain the not-admitted sign-in test.
- Source: [`src/main/java/com/sidefx/consumer/identity/IdentityService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/identity/IdentityService.java)
- Source: [`src/test/java/com/sidefx/consumer/web/SignInJourneyTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/web/SignInJourneyTest.java)

**03.3 Method security and Spring proxies**
- Scenario: Given @PreAuthorize at service entry, when calls cross or bypass a proxy, then advice behavior is predicted.
- Proof obligation: Compare external call and this.method() self-call.
- Source: [`src/main/java/com/sidefx/consumer/ConsumerApplication.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/ConsumerApplication.java)
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)

**03.4 CSRF, session invalidation, and ownership**
- Scenario: Given a signed-in session, when an unsafe request arrives, then browser and method/service guards are located.
- Proof obligation: Explain why a forged cross-origin POST is forbidden.
- Source: [`src/main/java/com/sidefx/consumer/configuration/WebSecurityConfiguration.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/configuration/WebSecurityConfiguration.java)
- Source: [`src/test/java/com/sidefx/consumer/web/WebJourneyTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/web/WebJourneyTest.java)


### Module 04 — JDBC, Transactions & Distributed Effects
**Outcome:** Predict the guarantee a local Spring transaction can and cannot provide during a remote effect.

**04.1 JdbcClient, Flyway and local consistency**
- Scenario: Given a declared schema and draft update, when persisted, then local atomicity and optimistic concurrency are identified.
- Proof obligation: Show stale edit rejection and rollback evidence.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)
- Source: [`src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java)

**04.2 TransactionTemplate versus proxy interception**
- Scenario: Given a public NOT_SUPPORTED approval and a private helper refactor, when claimSubmission is called internally, then actual advice behavior is predicted.
- Proof obligation: Compare explicit claim transaction with an annotation-only self-call; cite source and mechanism.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)
- Source: [`src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java)

**04.3 Compare-and-set protects intent**
- Scenario: Given a reviewed version and digest, when stale, then the approval operation is rejected before Host admission.
- Proof obligation: Locate the conditional UPDATE and corresponding test.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)
- Source: [`src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java)

**04.4 The remote effect cannot be rolled back**
- Scenario: Given a lost Host answer, when local status is inspected, then UNCERTAIN is preserved rather than automatically retried.
- Proof obligation: Explain ambiguous admission and one-time send evidence.
- Source: [`src/main/java/com/sidefx/consumer/host/HostGateway.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/HostGateway.java)
- Source: [`src/test/java/com/sidefx/consumer/host/HostGatewayTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/host/HostGatewayTest.java)

**04.5 Concurrent approval and transaction isolation**
- Scenario: Given two simultaneous approvals, when racing for READY, then exactly one claim advances.
- Proof obligation: Trace latch-based race test and CAS outcome.
- Source: [`src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java)


### Module 05 — Host Integration, Retry & Streaming
**Outcome:** Classify transport failures and preserve execution evidence across bounded external calls.

**05.1 RestClient transport design**
- Scenario: Given an admitted Host operation, when invoked, then URI, bearer, body, timeout and reply contract are resolved.
- Proof obligation: Trace one callResponse path without creating new domain dispatch.
- Source: [`src/main/java/com/sidefx/consumer/host/HostGateway.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/HostGateway.java)

**05.2 Retry policy is not a blanket default**
- Scenario: Given a failing read versus an ambiguous admitRun, when considered for retry, then effect risks are classified.
- Proof obligation: Predict attempt counts for a 503 admission.
- Source: [`src/main/java/com/sidefx/consumer/host/HostGateway.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/HostGateway.java)
- Source: [`src/test/java/com/sidefx/consumer/host/HostGatewayTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/host/HostGatewayTest.java)

**05.3 SSE and bounded observation**
- Scenario: Given a retained run stream, when frames arrive, then cancellation, byte and time limits are observed.
- Proof obligation: Identify the bounds in follow().
- Source: [`src/main/java/com/sidefx/consumer/host/HostGateway.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/HostGateway.java)
- Source: [`src/main/java/com/sidefx/consumer/host/EventStreamParser.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/EventStreamParser.java)

**05.4 Cancellation is not revocation of execution**
- Scenario: Given a closed browser stream, when observation stops, then a prior admitted run remains conceptually separate.
- Proof obligation: Explain what closes locally and what is not canceled.
- Source: [`src/main/java/com/sidefx/consumer/host/StreamCancellation.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/StreamCancellation.java)
- Source: [`README.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/README.md)


### Module 06 — Modulith, Tests & Architecture Conformance
**Outcome:** Verify that packages, services and observations preserve declared boundaries.

**06.1 Spring Modulith module boundaries**
- Scenario: Given an imported application graph, when verified, then invalid package dependencies are detected.
- Proof obligation: Explain the ArchitectureTest assertion and evidence limits.
- Source: [`src/test/java/com/sidefx/consumer/ArchitectureTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/ArchitectureTest.java)
- Source: [`docs/architecture.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/architecture.md)

**06.2 Choose the right test boundary**
- Scenario: Given a changed security controller, when verifying, then MockMvc is distinguished from isolated service and integration tests.
- Proof obligation: Identify tests that cross the real Spring filter chain.
- Source: [`src/test/java/com/sidefx/consumer/web/WebJourneyTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/web/WebJourneyTest.java)

**06.3 Contract tests vs execution evidence**
- Scenario: Given a contract-valid Host response, when assessed, then transport success is not mistaken for domain fulfillment.
- Proof obligation: Locate a digest/identity verification test.
- Source: [`src/test/java/com/sidefx/consumer/host/HostGatewayTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/host/HostGatewayTest.java)

**06.4 When a passing build proves too little**
- Scenario: Given a CI and checkpoint report, when qualifying release, then deployment and interactive acceptance gaps are preserved.
- Proof obligation: Classify green local tests, native compilation, real Host execution and production readiness.
- Source: [`docs/implementation-status.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/implementation-status.md)
- Source: [`README.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/README.md)


### Module 07 — Operations, Runtime Profiles & JavaFX
**Outcome:** Separate application process readiness, transport availability and desktop interaction safety.

**07.1 Configuration, profiles and resource policies**
- Scenario: Given local vs deployed profiles, when Boot binds config, then security and datasource choices are accounted for.
- Proof obligation: Explain local cookie behavior and production defaults.
- Source: [`src/main/resources/application.yml`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/resources/application.yml)
- Source: [`src/main/resources/application-local.yml`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/resources/application-local.yml)

**07.2 Actuator and the readiness contract**
- Scenario: Given a healthy local process but unavailable Host, when queried, then the correct scope of readiness is explained.
- Proof obligation: Compare /healthz and actuator readiness.
- Source: [`src/main/java/com/sidefx/consumer/operations/HealthController.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/operations/HealthController.java)
- Source: [`src/main/resources/application.yml`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/resources/application.yml)

**07.3 Executor bounds and shutdown**
- Scenario: Given a Spring-managed task executor, when loaded, then concurrency and resource lifecycle are explained.
- Proof obligation: Map ConsumerPolicy threads to the configured task executor.
- Source: [`src/main/java/com/sidefx/consumer/configuration/ExecutionConfiguration.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/configuration/ExecutionConfiguration.java)

**07.4 Shared service, different presentation**
- Scenario: Given a JavaFX and web client, when executing a capability, then services and authority remain shared.
- Proof obligation: Find the desktop launcher and test evidence boundaries.
- Source: [`src/desktop/java/com/sidefx/consumer/desktop/DesktopLauncher.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/desktop/java/com/sidefx/consumer/desktop/DesktopLauncher.java)
- Source: [`docs/architecture.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/architecture.md)


### Module 08 — Capstone: Review an Enterprise Refactor
**Outcome:** Produce a defensible, source-grounded architecture review before permitting a consequential change.

**08.1 State the feature obligation**
- Scenario: Given a proposed refactor, when reviewing, then invariant and accepted behavior are explicit.
- Proof obligation: Write one Input–Event–Outcome scenario and source references.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)

**08.2 Compare two implementation paths**
- Scenario: Given alternative transaction designs, when analyzed, then method-call topology and failure behavior are separated.
- Proof obligation: Create before/after graph with every unproven claim marked.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)

**08.3 Derive proof obligations**
- Scenario: Given a chosen design, when qualifying, then tests are selected for security, idempotence, concurrency, and failure.
- Proof obligation: Select an executable fixture for each guarantee.
- Source: [`src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java)
- Source: [`src/test/java/com/sidefx/consumer/host/HostGatewayTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/host/HostGatewayTest.java)

**08.4 Defend the engineering decision**
- Scenario: Given incomplete evidence, when recommending a design, then remaining uncertainty and next verification are explicit.
- Proof obligation: Deliver annotated architecture decision with falsifiable reasoning.
- Source: [`docs/architecture.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/architecture.md)
- Source: [`docs/implementation-status.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/implementation-status.md)


## The interactive lesson: 04.2

The [interactive code review](lesson.html) asks whether an annotation-only helper preserves the actual `TransactionTemplate` boundary. The default pool can make both implementations return the same result. Disabling auto-commit and observing the row from a separate connection makes the alternatives distinguishable.

Learners predict both callers' behavior from a shared READY row and explain what remains durable at each point between claim commit, transport, remote acceptance and result retention. The [Check tab](assessment.html) identifies the limits of the existing latch and wire tests. The proposed fault schedules are exercises with expected results. The pinned source links show the implementation and fixtures that already exist.

## Assessment design for the complete course

- **Knowledge:** precise explanation of Java syntax and Spring semantics in the given context.
- **Prediction:** choose an execution outcome before looking at a trace or test.
- **Evidence:** match a claim to the exact source/test and state its scope.
- **Architecture:** compare alternatives by invariants, not by superficial amount of code.
- **Transfer:** apply the same principle to a different service or environment.

The capstone requires a named invariant, two competing designs, a behavior forecast, an evidence plan, a residual uncertainty statement and a falsifiable review disposition. A learner should be able to fail one element without losing independent evidence of others.

## Learning record minimum

`learnerId`, `courseId`, `courseRevision`, `lessonId`, `competencyIds`, `attemptId`, `responseDigest`, `evaluationProfile`, `assessmentDisposition`, `sourceRevision`, `feedbackRef`, `evaluatedAt`. Separate a source observation from an assessor interpretation and from the learner-facing competency state. Do not collect more personal data than the course legitimately needs.

## Content lifecycle

Source discovery → factual anchor verification → lesson design → learner trial → factual and pedagogical review → lesson revision → assessment verification → release. An upstream source change produces a new candidate revision; it must not silently rewrite an existing lesson’s meaning or evidence.
