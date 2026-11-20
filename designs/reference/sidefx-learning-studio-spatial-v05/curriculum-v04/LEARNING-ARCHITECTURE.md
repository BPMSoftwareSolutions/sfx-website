# Learning architecture — from frameworks to principal-engineering leverage

## 1. Teach the responsibility, then the technology

The sequence starts with something a user needs to accomplish and the conditions that must hold. Learners first encounter a real problem. They investigate which layer is responsible for solving it, then inspect the language, cloud service or infrastructure mechanism that can meet that obligation.

The progression is:

1. **Read the system:** Where does the request go? What happens next? Which claims are observed, and which are guesses?
2. **Design the boundary:** Define the invariant, its owner, the permitted variations, the input and output contracts, and the failure disposition.
3. **Survive production pressure:** Introduce timeouts, duplicated calls, bad credentials, a pod restart, cache loss, a schema change or a broken release.
4. **Modernize reversibly:** Compare retaining, wrapping, replacing and retiring an existing responsibility. Demand compatibility and rollback evidence.
5. **Enable other teams:** Turn the repeatable lessons into supported, documented mechanisms that make the next product-team change simpler.

These are the same five stages already declared in `src/content/workbench-learning-catalog.json`, not a parallel competency taxonomy. Each new lesson points back to the seven existing competencies.

## 2. Case study: Retail Settlement & Reconciliation

A regional retailer receives end-of-day records from stores and settlement partners. A submitted batch must be identified, validated, accepted or rejected, and eventually reconciled with partner confirmation. An API consumer must not falsely report financial settlement merely because the partner acknowledged a request.

### Intended experience

A store operator can submit a supported batch and later learn whether it was received, accepted for processing, reconciled, rejected or still uncertain. An operations team can identify which partner, batch, execution and evidence support the status. An integration developer can change a supported transport/provider without re-authoring reconciliation semantics.

### Invariants to investigate

- **Identity:** The same logical submission has a stable business identity and an explicitly scoped authorized caller.
- **Admission:** Only a valid, authorized submission is accepted. Accepting a request does not mean settling funds.
- **Duplicate effects:** Competing callers cannot create two externally consequential submissions for the same admitted key under the specified policy.
- **Local vs remote truth:** A local database commit cannot undo a remote effect; a lost response may leave a legitimate `UNCERTAIN` outcome.
- **Reconciliation:** Settled or reconciled status requires evidence from the governing source, not a UI inference or a cached value.
- **Data protection:** Personal or financial information is not disclosed to unauthorized clients or emitted into general-purpose telemetry.
- **Deployability:** A new release can be inspected, verified, stopped or rolled back without pretending external side effects are reversible.
- **Portability:** A change in database, gateway, cache, deployment platform or language does not silently change the meaning of admission or reconciliation.

### A target-neutral topology for teaching

```text
Store / external partner
        ↓
API contract + identity / permission policy
        ↓
Submit settlement batch
        ↓
Durable claim + idempotency boundary
        ↓
Bounded integration effect (partner)
        ↓
Record received observation and reconcile with authoritative confirmation
        ↓
Read-only status / evidence view

Platform realization choices (only when needed):
- Apigee                 API gateway and traffic governance
- GKE / Cloud Run        candidate compute runtimes, evaluated independently
- Spanner                candidate authoritative transaction store
- Memorystore            candidate derived cache, never reconciliation authority
- Cloud Storage          immutable or versioned artifact references
- Terraform              declarative resource provisioning
- Helm                   Kubernetes release/package projection
- Cloud Build/Deploy     build and promotion mechanisms
- OpenTelemetry          correlated operational signals
```

Nothing in this proposal means all services are mandatory for every architecture. For each lesson learners must answer: *If I remove this dependency, what required behavior fails?* A simpler baseline is preferable when it closes the obligation with less cost and operational burden.

## 3. Content-to-experience protocol

Each lesson brief and completed lesson identifies:

- A natural question a learner would ask, expressed without dense jargon.
- The system state and a bounded scenario to investigate.
- The exact technology or language concept the learner is studying.
- A source reference (repository/commit/lines), provider specification, or clearly marked illustrative example.
- A prediction that can be wrong for a meaningful reason.
- A failure schedule or counterexample.
- The evidence needed to judge correctness and the limits of that evidence.
- The principal-engineering implication: what becomes more dependable, less repetitive or more independently changeable for consumer teams.
- The learner's explanation, including what the mechanism **does not** guarantee.

The existing **Explore → Predict → Compare → Explain → Check** interaction stays universal. `Reveal code` and the code-quality/SOLID investigation surface remain available from every meaningful technical claim. A learner can inspect both written and proposed implementation, including paired code spans during Compare. The reader remains in the Studio at all times.

## 4. Content maturity — no fake completion

- **Outline:** name, objective, owner, prerequisites, source and an honest open question.
- **Lesson brief:** one scenario, proposed exercises, expected observations and acceptance rubric.
- **Authored lesson:** complete instruction, reveal bindings, accessible interactive content, explanations and negative cases.
- **Locally qualified:** actual fixture run and source/contract acceptance results recorded for the exact revision.
- **Cloud qualified:** expressly authorized cloud execution, environment identity and attributable evidence.
- **Principal reviewed:** independent evaluation of the recommendation and supporting evidence; course completion alone does not confer a professional title.

The new inventory in this handoff is **brief-level** unless a `labs/*.md` specimen explicitly provides fully authored teaching material. Those lab specimens are *authoring assets*, not running software.

## 5. The economics of engineering instruction

The capstone question is always: **What should the next product team no longer have to understand, reimplement, negotiate or debug because we designed this foundation well?**

A team may still own its business authorization, risk appetite, information sensitivity and service-level promises. Platform abstractions cannot responsibly erase those domain decisions. The aim is to reduce *unnecessary* choice and coordination while improving correctness, not to centralize every choice into a gatekeeper team.

## 6. Cross-apply pressure

A baseline case uses a Spring Boot consumer and a declared external effect. Its responsibilities may be demonstrated through C#, Python or Node, or realized on a different cloud. Comparisons judge **observable semantic invariants** and approved variances rather than forcing every language or provider into the same architecture.

Examples:

- A C# service with explicit `TransactionScope` and a Java service with Spring transaction advice both need to prove the same local-commit and external-effect boundary; their native APIs behave differently.
- A Redis/Valkey cache provider can change without turning a cache response into a source of settlement authority.
- A GKE deployment can be compared with Cloud Run against startup, concurrency, reliability and economics. Kubernetes is not the presumptive production choice merely because it is the topic of the lab.
- An Apigee policy can reject a token, but domain authorization remains a service responsibility unless a declared policy delegates it appropriately.

## 7. Cost, safety and observability rules

Synthetic, in-memory and mocked labs must be executable without production accounts. Terraform tests can create real infrastructure by default; a workshop's ordinary test mode must use planned/mocked resources or an explicitly authorized sandbox. Secrets are never built into curriculum artifacts. Quotas, storage charges and resource teardown are part of any optional live-cloud lab. Do not invent a new SFX Host operation or a separate execution kernel for learning.
