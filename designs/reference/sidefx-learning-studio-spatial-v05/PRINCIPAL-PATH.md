# SideFX Learning Studio — The Principal Engineering Path

**Status:** Proposed design authority, not an admitted learning platform or certification. 2026-11-18.
**Position:** Language and framework proficiency are prerequisites to engineering influence, not evidence of principal-engineer competence.
**Product promise:** A learner can repeatedly reduce the number of unnecessary technical decisions, cross-team handoffs, uncontrolled effects, unbounded failure modes, and expensive migration commitments that downstream product teams must confront—while preserving domain ownership, security, reliability and change optionality.

## 1. The question every lesson must answer

> Which decisions should a consumer product team **no longer need to reinvent**, because a principal engineer has identified and established an appropriate shared boundary?

A lesson is shallow if its end state is “the student can name this annotation” or “the student can deploy this service.” A strong lesson works from a concrete product obligation to a verified execution or failure condition, then upward to its effect on organizational autonomy and future change.

The working teaching grammar, for *every* technical course:

1. **User / business obligation** — what must become true and for whom?
2. **Mechanism** — how does the current implementation actually behave? What does the framework supply, and what doesn't it supply?
3. **Boundary / owner** — which component or team should own the invariant, policy, contract, effect, or choice?
4. **Failure / adversary** — where can the promised experience fail, including identity, concurrency, security, provider, and change failures?
5. **Alternative / modernization decision** — preserve, replace, wrap, project, externalize, or retire; what is the smallest safe change and what is its rollback story?
6. **System/organizational leverage** — what recurring team decisions, coordination work, maintenance burden and constraints change as a result?
7. **Evidence** — how do we prove the actual guarantee, report counter-evidence, and distinguish simulated from live outcomes?

The model must support an outcome of **“no architectural change is justified.”** Simplicity is a decision with evidence, not a failure to innovate.

## 2. Seven principal engineering competency axes

These competencies are cross-cutting: Spring, Java, cloud, PHP, databases and AI are learning contexts, **not separate philosophies**.

| ID | Competency | The learner must demonstrate | Observable failure to avoid | Outcome for product teams |
| --- | --- | --- | --- | --- |
| PE-01 | Responsibility and authority | Model the obligation, domain owner, contract, and allowed variation without moving meaning into framework mechanics | A controller, provider or agent decides domain policy ad hoc | Fewer ambiguous handoffs and domain-specific assumptions in generic infrastructure |
| PE-02 | Mechanisms and execution truth | Trace real execution, call topology, transaction/identity/proxy boundaries, and prove claimed guarantees | “The annotation says it, therefore it happened” | Mechanism reuse without hidden behavioral surprises |
| PE-03 | Security by design | Identify supply-chain exposure, asset inventory, secure defaults, identity, effect authorization, least privilege, remediation ownership | The consumer must discover and patch supplier defaults alone | Known security responsibilities become centrally enforceable and auditable |
| PE-04 | Reliability and operational resilience | Define user-centric SLIs/SLOs, failure isolation, capacity/degradation policy, recovery and rehearsal evidence | Green liveness or uptime dashboards disguise broken user outcomes | Safer delivery, reduced outage blast radius, faster response |
| PE-05 | Safe modernization and evolvability | Establish equivalence seams, strangler/replacement options, cutover gates, rollback and data consistency strategy | “Modernization” becomes rewrite, migration, or vendor replacement by default | Legacy investments retained while future choices become less costly |
| PE-06 | Platform leverage and cognitive load | Identify recurring decisions and build appropriately narrow paved paths, templates, contracts, observability and ownership | Central platform becomes a giant ticket queue or hides domain decisions | Teams deliver meaningful differences independently with less time-to-value |
| PE-07 | Evidence, economics and leadership | Produce falsifiable architecture decisions, measure effect on risk/effort/throughput, lead cross-team change | Slideware, vanity scores, or cargo-cult abstractions treated as proof | Decisions can be inspected, challenged, revised and justified in economic terms |

**Non-negotiable:** No competency is demonstrated by multiple-choice correctness alone. Some stages require a written decision and a scenario test. The strongest stage requires evidence from a real or rigorously simulated cross-boundary experiment, with simulation expressly labeled.

## 3. Progressive path to principal-level influence

### Stage A — Read the actual system (engineer)
**Input:** Pinned source, contracts, fixture and product expectation. **Obligation:** Trace a complete input → event → outcome without inventing behavior. **Evidence:** Source-linked call graph and an executable test or explicit absence of one. **Failure of stage:** Confusing a method name, annotation, unit test or HTTP 200 with domain fulfillment.

### Stage B — Design the right boundary (senior)
**Input:** A proposed behavior change, current dependency graph, and ownership matrix. **Obligation:** Identify the stable invariant and the expected variation. **Evidence:** Decision record, bounded contract, negative cases, owner assignment, and consequence of no change. **Failure:** More components, DTOs, adapters, or services with no demonstrated need; responsibilities split by aesthetic layering rather than a real change axis.

### Stage C — Withstand production pressure (senior/staff)
**Input:** Dependency failure, threat advisory, load shift, uncertain remote effect, data divergence, or degraded capacity. **Obligation:** Preserve or truthfully degrade the promised experience. **Evidence:** User-centric SLI, fault injection, failure-classification trace, rollback/repair plan and measured or simulated recovery. **Failure:** Test success claimed as global safety or a healthy pod claimed as successful user experience.

### Stage D — Modernize with reversibility (staff/principal)
**Input:** A legacy estate, business constraints, supported migration seam, and deployment profile. **Obligation:** Establish a strategy preserving business function and future optionality. **Evidence:** Inventory, compatibility surface, shadow/differential tests, migration slice, rollout/rollback gates, data ownership and dependency plan. **Failure:** Starting with a rewrite or cloud mandate without examining existing asset economics and domain boundaries.

### Stage E — Make many teams independently effective (principal)
**Input:** Repeated friction across product teams; platform/UX/security/SRE capacity constraints. **Obligation:** Provide a bounded, secure, observable, self-service capability that lowers recurring coordination while preserving local business autonomy. **Evidence:** Team journey before/after, recurring questions eliminated, adoption and exception rates, change lead time, review toil, SLO and incident change; dissent and counter-evidence included. **Failure:** The platform becomes a monolithic approval gate, a new lock-in, or an abstraction nobody can operate without its authors.

No artificial years-of-experience or job-title equivalence is granted. A learning record can report which proofs were demonstrated; it does not certify someone is a principal engineer.

## 4. The seven mandatory demonstration artifacts

| Artifact | Exercise | Proof obligation | Consumer-team advantage |
| --- | --- | --- | --- |
| D1 Execution Trace | Follow Spring `approve()` from HTTP to remote admission | Evidence of proxy vs self-call and local vs remote transaction scope | Fewer bespoke concurrency/error assumptions |
| D2 Contract Boundary | Define invariants and an owner for external effect admission | Invalid requests refused before effect; no retry on uncertain admission | Product features can reuse the guarded effect |
| D3 Failure Rehearsal | Simulate mailbox provider outage with shared dependency degradation | Explicit user outcome/SLI, bounded fallbacks, recovery, negative result | Product teams can degrade gracefully without owning provider internals |
| D4 Security Remediation | Respond to a PHP vulnerability in a mixed-version supplier estate | Version inventory, exposure, patch gate, evidence and urgent exception | Consumers need not independently reinvent patch response |
| D5 Modernization Slice | Replace one legacy read behind a stable interface | Contract parity, observed divergences, reversible routing, rollback | Change language/provider without rewriting domain meaning |
| D6 Golden Path | Create a reusable service onboarding/publish path | Day-zero experience, time-to-first-verified-operation, overrides, team ownership | Teams deliver without repeat infrastructure/security tickets |
| D7 Principal Review | Defend a modernization + resilience program with explicit tradeoffs | Risk/cost/optionality/SLO/cognitive-load evidence, decision & dissent | Enterprise can scale safely, not simply deploy more software |

Only D1 is worked through in the v0.1 Spring proxy prototype. The v0.2 prototype additionally gives **design interactions**, not live proof, for D3/D5/D7. The other demonstrations remain contractual content requirements.

## 5. The engineering leverage equation (diagnostic, not a magic score)

Define a *decision inventory* for one bounded product journey before and after a shared capability is introduced. Classify each decision as domain-specific (should remain with the product team), reusable mechanism (candidate for platform ownership), or contingent (needs evidence). Record the actor who previously needed to decide, the lead time, and repeat rate. Do not claim cause simply because these values change together.

**Candidate measures** (select only those actually useful for the cohort):

- Time from meaningful product change to first verified end-to-end outcome, including external waiting and rework.
- Number of recurring implementation/security/infra decisions a team must make for a bounded feature, separated from legitimate domain decisions.
- Number of distinct organizational approvals or queues required to achieve a routine product outcome.
- Reuse adoption, exception requests and time spent escaping the paved road when justified.
- Deployment lead time, change fail rate, failed-deployment recovery and deployment rework rate (DORA's definitions; not invented “velocity”).
- User-observed availability, latency, and SLO error-budget consumption; actual drills and recoverability.
- Cost and ownership of the common platform per independent consumer; switching/exit cost and ability to change providers.

Confounds include new-team learning, changed workload complexity, added product requirements, and differences in incident reporting. Measurements should include denominator, window, source, limitations, and whether a comparison is truly causal.

## 6. Bridge from an ordinary Spring lesson to principal influence

**Lesson 04.2 — `TransactionTemplate` versus private self-invocation**

- Language: `private final TransactionTemplate` vs private method annotation.
- Mechanism: Spring proxy-based `@Transactional` advice only on eligible proxied calls; the explicit template creates the transaction directly.
- Boundary: Consumer persistence claim commits locally before `HostGateway.admitRun`, which is a separate physical effect.
- Failure pressure: lost HTTP reply after remote acceptance; concurrent approval; process crash during `SUBMITTING`.
- Alternative: preserve explicit template; or split a genuine proxied collaborator with a narrowly defined claim port **only if** justified and tested. Do not promote the private method refactor as equivalent.
- Modernization significance: a stable *approved-effect boundary* allows the remote Host, SQL implementation or consumer delivery surface to evolve independently.
- Organizational consequence: every downstream feature avoids re-solving one-time admission, retry ambiguity, owner-scoped approval and evidence retention.
- Evidence: pinned `WorkbenchService.java` + `HostGatewayTest.java` + `ConsumerPersistenceTest.java`, a conceptual compare and a deliberately failing/repair test in disposable workspace. Do **not** claim live estate invocation or a compile/run unless one was actually executed.

## 7. Peer review questions that cannot be skipped

1. Who owns the promised user outcome, and who owns the physical execution?
2. What invariant makes this case not another downstream special case?
3. What is the smallest sufficient modernization step; what happens if we do nothing?
4. What does the system do when this dependency disappears or returns a partial/ambiguous response?
5. What is the maximum blast radius of a wrong policy/configuration/release, and how is it bounded?
6. Can a new consumer adopt the capability without gaining additional privilege or understanding vendor internals?
7. What new coupling, operational burden, team dependency or vendor lock-in did our abstraction introduce?
8. Which evidence disproves the recommendation or causes the rollout to stop?
9. Is the feature more useful to an end user, or only more intricate to an architect?
10. What does the second adoption cost compared with the first?

## 8. Counterexample policy

The studio SHALL teach productive disagreement. A solution can be **held** for insufficient data; a fully managed platform may be the wrong economics; Cloud Run can be better than GKE for a stateless workload; a monolith can be safer and cheaper than microservices; standard library code can be simpler than an abstraction. We never grade the learner for agreeing with a preferred SideFX architecture. We grade whether the decision meets the declared, evidence-supported obligations.

## 9. Completion language

Supported statuses are `not-attempted`, `explored`, `demonstrated`, `needs-reinforcement`, `held-insufficient-evidence`, and `superseded-by-new-lesson`. "Certified principal engineer" and unqualified "production safe" are prohibited absent separate, genuinely external proof and approval.

## 10. Source anchor and standards note

Standards are external guidance for the lesson **not** auto-imported authority into SideFX. Source links and dates live in `RELIABILITY-CASES.md`. Program measures are proposed test objectives, not outcomes that have been observed. Course history is pinned to the original repository revision so later code changes never rewrite what a learner originally inspected.
