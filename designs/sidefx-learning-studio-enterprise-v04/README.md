# SideFX Learning Studio — Enterprise Engineering Curriculum Expansion

**Design release:** v0.4 candidate, 18 November 2026  
**Status:** Content and interaction-design handoff, **not** deployed courseware, an admitted capability, a production workload, or a certified assessment.  
**Repository basis:** `BPMSoftwareSolutions/sfx-website` (read at `a748f55412cd9cf1cae825842f71029b27de1511`) and `BPMSoftwareSolutions/sfx-springboot` (read at `607713693aaf1c1b07edf671294db7158c9dafbd`). Refresh and reconcile both before integration.

## The promise

A learner should be able to examine a real engineering problem, read the code and contracts that govern it, predict what will happen, test that prediction, and explain what a product team gains or loses from an architectural decision.

This expansion builds on the existing Spring Bootcamp and the site's seven established principal-engineering competencies (`PE-01` through `PE-07`). It **does not rename or replace** those competencies or the Learning Studio's existing five-stage progression.

The new material covers:

1. **Google Cloud Platform Engineering:** GKE, Apigee, Spanner, Memorystore (Valkey/Redis), Cloud Storage, Terraform, Helm, CI/CD and workload identity.
2. **Enterprise Integration & Security:** APIs, asynchronous boundaries, external-system reliability, OAuth 2.0, OIDC, authorization, zero trust and data protection.
3. **Reliability & Performance:** SLOs, JVM and Kubernetes diagnosis, retries, bulkheads, circuit breakers, metrics, logs and traces.
4. **Modernization & Architecture Governance:** incremental migration, compatibility, architecture contracts, software supply chain, release control and engineering team autonomy.
5. **Cross-Language Engineering:** Java/Spring, C#/.NET, Python and TypeScript/Node; Go is an optional target for infrastructure/provider analysis.

The existing 36 Spring Bootcamp lessons remain the foundation. The new catalog contains **69 distinct lesson briefs** across these paths, plus five fully authored scenario-driven lab specimens. A *brief* is an instructional obligation and activity design, **not** a completed interactive lesson.

## One case study, reused across disciplines

**Retail Settlement & Reconciliation** is a fictional, synthetic enterprise workload. Multiple stores submit settlement records. A consumer validates a submitted batch, records a durable claim, hands bounded work to a provider, and later reconciles an authoritative result. Other views show status, inventory of outstanding work, and service reliability. The exact business logic is intentionally small; the engineering challenges are real.

The case is *inspired by* the user's experience in payment services, retail ERP, release engineering and platform development. Figures in the user's supplied professional profile (for example $1M+ daily settlements) **are historical statements supplied by the user, not synthetic fixture targets or independently verified results**. They do not appear as factual claims about this training workload.

The curriculum reuses the **shape** of the transaction challenge in `sfx-springboot/WorkbenchService.approve()` without pretending that `sfx-springboot` already implements GCP settlement processing. When source code does not exist, the Learning Studio must label it `teaching-example` or `proposed-implementation`, never `repository-source` or `tested`.

## Read this package in order

- `LEARNING-ARCHITECTURE.md`: product, learning progression, authority, and shared case.
- `paths/*.md`: curated topic progressions with linked learning obligations and expected proof.
- `labs/*.md`: complete instructor-quality lab designs, learner questions, source snippets, failure schedules, checks, and grading guidance.
- `specs/curriculum.json`: machine-readable, **candidate** lesson brief inventory.
- `specs/retail-settlement.feature`: sample Gherkin scenario contracts (teaching proposal, not executable SDA authority).
- `references/OFFICIAL-SOURCES.md`: authoritative product references and applicability limits.
- `INTEGRATION-HANDOFF.md`: exact SFX existing components, contract gate, and no-new-bootstrap rules.
- `acceptance/ACCEPTANCE.md`: design and assessment criteria.

## Non-negotiable separation

| Kind | Example | What it proves |
|---|---|---|
| Repository source | Pinned `WorkbenchService.java` | Exact implementation text exists at this revision |
| Framework standard | RFC 9700, OIDC Core, GKE documentation | A published requirement or documented provider behavior |
| Teaching example | Synthetic YAML, HCL, Java, OAuth policy | A concept can be explained; **not** production behavior |
| Local fixture result | Result of a specific isolated test | That exact fixture performed as observed |
| Cloud integration result | Recorded run against an authorized cloud environment | Observed provider behavior in that environment, at that time |
| Learner demonstration | Prediction, explanation, code review, evidence report | What the learner actually demonstrated, under specified assistance and conditions |

**Do not invent successful cloud runs, costs, credentials, test receipts or performance measurements.** No learner page read is authorized to provision infrastructure or admit an enterprise effect. Execution requires a separate admitted, authorized action.
