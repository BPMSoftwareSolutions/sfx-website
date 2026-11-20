# Google Cloud Platform Engineering

**Status:** 24 lesson briefs; not completed interactive courseware.
**Audience:** Application architects, cloud and platform engineers

## Prerequisites

- Can trace one HTTP request to a durable effect
- Can explain identity vs permission
- Understands local vs remote failure

## Modules and instructional obligations

### G01 — Workload selection and GKE

**Mechanisms:** GKE Autopilot, Standard, Pod lifecycle, Cloud Run.  
**Principal competencies:** PE-01, PE-04, PE-05, PE-06.  
**Why product teams benefit:** Give product teams a supported workload contract instead of making every team operate a bespoke cluster.

**G01.1 · Choose the runtime for a stateless API** — Does this service truly need Kubernetes?

- Investigation: Run the same workload contract through a candidate GKE and Cloud Run profile. Compare operational controls, startup, request patterns and expected cost; do not select by fashion.
- Counterexample: Both can return 200 during a demo yet have very different operations and scaling burdens.
- Evidence: An ADR stating why each runtime qualifies or fails, with missing measurements called out.

**G01.2 · A Pod that never becomes Ready** — What does Kubernetes know, and what does it not know?

- Investigation: Inspect resource requests, image pulls, scheduling, readiness and startup probes. Introduce a delayed dependency without changing the API contract.
- Counterexample: The process answers /healthz while its required dependency is unavailable.
- Evidence: A time-ordered event sequence, probe observations, and a truthful user-facing status.

**G01.3 · Service routing and isolation** — Why can a healthy Pod still be unreachable?

- Investigation: Trace Service selectors, endpoints, DNS, ingress/gateway and NetworkPolicy. Change one selector or policy at a time.
- Counterexample: All Pods are Ready but client connections time out.
- Evidence: A request path diagram and a negative fixture isolating the failing boundary.

Official references: `gke-autopilot`, `gke-best-practices`. See the source index.

### G02 — Apigee API boundaries

**Mechanisms:** API proxy, OAuthV2, quota, SpikeArrest.  
**Principal competencies:** PE-01, PE-03, PE-04, PE-06.  
**Why product teams benefit:** Centralize supported API exposure mechanics without stealing domain authorization from product teams.

**G02.1 · What belongs at the API gateway?** — Which checks should callers face before they reach the service?

- Investigation: Place TLS termination, request-size limits, token checks and routing in the boundary where justified; distinguish gateway screening from domain permission.
- Counterexample: A valid token passes the gateway but the caller lacks access to the requested settlement.
- Evidence: A policy ownership matrix and a positive/negative API request corpus.

**G02.2 · Rate limit without hiding overload** — Is a quota the same as protection from traffic spikes?

- Investigation: Compare Quota and SpikeArrest over a bursty synthetic request trace. Identify which limit applies per app, proxy and backend.
- Counterexample: A large brief spike triggers backend overload even though the monthly quota is not exhausted.
- Evidence: A policy configuration and counted accepted/rejected requests under the defined window.

**G02.3 · Change the provider behind a stable API** — What can change without a new consumer release?

- Investigation: Compare two backend bindings that satisfy the same published API contract. Investigate incompatibilities before cutover.
- Counterexample: An optional response field becomes required without versioning and breaks a client.
- Evidence: A compatibility matrix, refusal fixtures and safe rollback plan.

Official references: `apigee-oauth`, `apigee-quota`. See the source index.

### G03 — Spanner as an authoritative store

**Mechanisms:** Spanner transactions, isolation, concurrency, emulator.  
**Principal competencies:** PE-01, PE-02, PE-04, PE-05.  
**Why product teams benefit:** Let teams reuse a clear transaction and reconciliation contract instead of independently inventing consistency rules.

**G03.1 · The claim must commit first** — Can two callers both authorize the same effect?

- Investigation: Model the READY-to-SUBMITTING transition in a short Spanner transaction and reason about competing updates. Keep the remote provider invocation outside that transaction.
- Counterexample: Both callers saw READY before competing to write.
- Evidence: A concurrent fixture and the committed result observed from a new read.

**G03.2 · Read-only work versus read-write work** — What does the chosen isolation level guarantee?

- Investigation: Compare a consistent read-only snapshot, a short read-write transaction and a stale read profile with an explicit freshness budget.
- Counterexample: A report silently treats an intentionally stale read as a current settlement decision.
- Evidence: A schedule with permitted observations and transaction outcomes.

**G03.3 · Test the emulator honestly** — What can local Spanner testing actually prove?

- Investigation: Run contract and transaction-shape tests against the emulator, then enumerate IAM, latency, performance and production contention that remain unproven.
- Counterexample: An emulator test passes despite an authorization failure that the emulator cannot simulate.
- Evidence: A conformance report divided into emulator-proven, cloud-required and unknown assertions.

Official references: `spanner-transactions`, `spanner-emulator`. See the source index.

### G04 — Memorystore and derived state

**Mechanisms:** Valkey, Redis, cache-aside, expiry, failure handling.  
**Principal competencies:** PE-01, PE-02, PE-04, PE-06.  
**Why product teams benefit:** Give product teams predictable caching mechanics without allowing caches to become hidden business authorities.

**G04.1 · The cache disagrees with the database** — Which system decides whether a batch is settled?

- Investigation: Trace cache hit/miss/refresh while the authoritative transaction store changes. Write down what is acceptable to serve stale.
- Counterexample: An outdated cached status says SETTLED while the source of truth still says PENDING.
- Evidence: A consistency contract and counterexample proving a cache hit cannot establish settlement truth.

**G04.2 · Cache outage under load** — Should a cache failure stop the business operation?

- Investigation: Design bounded fallback, request coalescing and limits on database load. Distinguish data that can be omitted from data required for safety.
- Counterexample: Cache loss generates enough fallback requests to exhaust database connections.
- Evidence: A load/fault fixture and recorded downstream concurrency; no made-up SLO results.

**G04.3 · Choosing a managed cache** — Can Valkey and Redis profiles be swapped blindly?

- Investigation: Compare supported commands, availability, network controls, persistence assumptions and service classes. Admit only the required mechanic.
- Counterexample: A migration changes eviction or command behavior and invalidates stored-session assumptions.
- Evidence: A provider equivalence profile with unresolved differences highlighted.

Official references: `memorystore`. See the source index.

### G05 — Cloud Storage and evidence

**Mechanisms:** Object generations, checksums, IAM, retention, soft delete.  
**Principal competencies:** PE-01, PE-03, PE-04, PE-07.  
**Why product teams benefit:** Keep artifact identity and recovery requirements explicit while preventing every feature team from inventing storage rules.

**G05.1 · Preserve the exact report** — How do we know the downloaded artifact is the one that was produced?

- Investigation: Write a synthetic report, pin generation and digest, then compare read responses against the recorded reference.
- Counterexample: A filename stays the same while its object contents change.
- Evidence: Exact-byte identity and a negative mismatched-generation read.

**G05.2 · Delete, restore and retain** — Does versioning protect every kind of deletion?

- Investigation: Compare Object Versioning, soft delete, retention rules and bucket deletion for the specific recovery objective.
- Counterexample: A bucket is deleted and the team mistakenly assumes object versioning alone can restore it.
- Evidence: A recovery plan identifying which object and bucket actions are protected.

**G05.3 · Permissions are not object consistency** — When is a read-after-write guarantee different from access revocation?

- Investigation: Differentiate strong object reads from the documented propagation delay for IAM updates. Test permissions independently.
- Counterexample: An operator assumes removing a role instantly revokes all access.
- Evidence: A two-axis consistency/effective-access matrix with an explicit revocation limitation.

Official references: `storage-consistency`, `storage-versioning`. See the source index.

### G06 — Terraform and resource governance

**Mechanisms:** Terraform plan, modules, state, drift, test.  
**Principal competencies:** PE-01, PE-03, PE-05, PE-06, PE-07.  
**Why product teams benefit:** Turn environment creation into a repeatable platform product with clear change ownership and review.

**G06.1 · Who owns the infrastructure state?** — Should a console edit survive the next Terraform plan?

- Investigation: Inspect a synthetic network rule, compare desired configuration, observed drift and approved exceptions before planning reconciliation.
- Counterexample: A direct console fix prevents an outage but is silently overwritten by the next apply.
- Evidence: A decision record for the rule and a plan explaining every changed resource.

**G06.2 · Test without building the cloud** — What does terraform test do by default?

- Investigation: Compare plan-mode and mocked module tests with tests that apply short-lived real resources. Require explicit approval for the latter.
- Counterexample: The team runs a default integration test in a production account believing it to be read-only.
- Evidence: A test classification that states whether any external resources were created.

**G06.3 · Create a safe reusable module** — How can a product team request an environment without hand-authoring every resource?

- Investigation: Design input variables for region, workload class, network isolation, budgets and ownership; reject unknown or unsafe combinations.
- Counterexample: A broadly reusable module grants administrator privileges to all workloads.
- Evidence: A module contract, negative inputs, expected plan, and review of additional permissions.

Official references: `terraform-tests`. See the source index.

### G07 — Helm and application rollout

**Mechanisms:** Helm charts, manifests, values, upgrades, rollbacks.  
**Principal competencies:** PE-01, PE-04, PE-05, PE-07.  
**Why product teams benefit:** Make releases predictable across teams while preserving explicit workload-specific decisions.

**G07.1 · Package one workload contract** — What belongs in Helm values, and what belongs in an admitted environment profile?

- Investigation: Create a minimal chart for a stateless API with image digest, resources, probes and service identity supplied by configuration.
- Counterexample: A chart accepts a missing image reference and deploys an unknown artifact.
- Evidence: Rendered manifests, schema checks and a list of unsupported configurations.

**G07.2 · Roll back what can actually roll back** — Does helm rollback restore the whole business system?

- Investigation: Reason about a manifest rollback after a database migration and an accepted external settlement effect. Separate three independent rollback boundaries.
- Counterexample: The prior Pod image returns, but its old code cannot read the migrated schema.
- Evidence: A rollback matrix for configuration, schema/data and external effects.

**G07.3 · Compare release strategies** — Canary, blue/green or rolling upgrade—which property matters?

- Investigation: Design a small comparison against traffic shift, availability, rollback time, state compatibility and service cost.
- Counterexample: A green deployment silently routes new-version traffic to the wrong tenant.
- Evidence: Selection rationale and an SLO/failure gating plan.

Official references: `helm-upgrade`. See the source index.

### G08 — CI/CD and delivery governance

**Mechanisms:** Cloud Build, Cloud Deploy, artifact identity, promotion gates.  
**Principal competencies:** PE-02, PE-03, PE-04, PE-06, PE-07.  
**Why product teams benefit:** Reduce manual release coordination without making verification or production change authority implicit.

**G08.1 · Build once, promote deliberately** — How do we prove staging and production are using the same artifact?

- Investigation: Tie a signed/image-digest identity through build, stage, verification and promotion. Separately inspect environment-specific configuration.
- Counterexample: A different secret or network policy makes identical binaries behave differently.
- Evidence: A release identity graph and a counterexample where artifact parity does not imply config parity.

**G08.2 · Stop a bad rollout** — When should a deployment halt before customers are harmed?

- Investigation: Design deterministic gates based on contract tests, migration compatibility, SLO signals and recorded approval.
- Counterexample: A new release returns 200 yet cannot fulfill a complete user request.
- Evidence: A negative canary fixture and precise stop/recovery instructions.

**G08.3 · The release that failed after success** — What can deployment rollback prove?

- Investigation: Compare Cloud Deploy rollback to data-state and remote-effect recovery. Collect the evidence needed for each independent claim.
- Counterexample: The rollout is reverted but an external partner still holds the request it accepted.
- Evidence: Release/rollout receipt plus an explicit list of unreversed effects.

Official references: `cloud-build`, `cloud-deploy`. See the source index.

---

**Content discipline:** These are instructor design briefs. The learner-facing narration, runnable snippets, negative fixtures, source reveals and acceptance feedback must be authored and verified before any lesson is marked available.
