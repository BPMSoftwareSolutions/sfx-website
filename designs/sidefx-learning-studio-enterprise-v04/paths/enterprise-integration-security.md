# Enterprise Integration & Security

**Status:** 15 lesson briefs; not completed interactive courseware.
**Audience:** API, integration and security-focused software engineers

## Prerequisites

- Can read HTTP and JSON contracts
- Understands business vs technical identity

## Modules and instructional obligations

### I01 — API and domain contracts

**Mechanisms:** HTTP, JSON Schema, OpenAPI, versioning.  
**Principal competencies:** PE-01, PE-02, PE-05.  
**Why product teams benefit:** A published API contract becomes a stable way to change implementations without breaking consumers.

**I01.1 · What does 202 Accepted mean?** — Has work finished, or has the service merely accepted responsibility?

- Investigation: Design response semantics for accepted, refused, completed and uncertain processing. Do not use HTTP status as business fulfillment evidence.
- Counterexample: A caller treats a 202 response as proof that funds are settled.
- Evidence: A contract and request/response examples that distinguish receipt from reconciliation.

**I01.2 · Change a schema without breaking a caller** — Which variations are compatible with an existing consumer?

- Investigation: Propose a new optional field and a removed field, then run both against old and new client fixtures.
- Counterexample: A producer changes a required field type and old clients crash.
- Evidence: A compatibility matrix with explicitly refused changes.

**I01.3 · Timeouts and ambiguity** — Can a client infer failure when the response disappears?

- Investigation: Introduce a timeout after the provider records a request; compare inquiry, idempotency and re-submission paths.
- Counterexample: The client blindly repeats a consequential POST because the first response timed out.
- Evidence: A nonduplicating retry/recovery decision backed by an execution log.

### I02 — Events and durable boundaries

**Mechanisms:** Event-driven systems, ordering, outbox, consumers.  
**Principal competencies:** PE-01, PE-02, PE-04.  
**Why product teams benefit:** Teams can add event consumers without rewriting the domain transaction or inventing delivery guarantees.

**I02.1 · Which event does the customer actually care about?** — Is submission, acceptance or reconciliation the event that matters?

- Investigation: Define event vocabulary from domain state transitions, not transport library callbacks.
- Counterexample: A consumer reads `batch.sent` as `batch.settled`.
- Evidence: Events with distinct identities, contracts and evidence owners.

**I02.2 · Crash between commit and publish** — What happens when the DB commits but publishing fails?

- Investigation: Compare dual-write, outbox and a deliberately held publication under process interruption.
- Counterexample: The DB says completed and no event was ever delivered.
- Evidence: A recoverable state machine and a test for no lost required publication.

**I02.3 · Duplicate or reordered events** — Do consumers stay correct when delivery is at least once?

- Investigation: Inject duplicate and out-of-order observations, then design idempotent consumers and ordering constraints.
- Counterexample: An older notification overwrites a newer reconciled status.
- Evidence: A ledger showing valid final state and rejected stale transitions.

### I03 — Enterprise and ERP integration

**Mechanisms:** Adapter contracts, protocol simulation, data mapping, reconciliation.  
**Principal competencies:** PE-01, PE-04, PE-05, PE-06.  
**Why product teams benefit:** Business teams can integrate another vendor without rebuilding identity, transports and reconciliation every time.

**I03.1 · Model a partner contract before connecting** — What can we implement while an external provider is not ready?

- Investigation: Describe the partner input and confirmed response, then implement a deterministic local simulator with error fixtures.
- Counterexample: A simulator responds instantly while the real provider requires eventual confirmation.
- Evidence: A simulation-to-live qualification gap list and the exact contract both must meet.

**I03.2 · Translate legacy identifiers without losing meaning** — Where should ERP/customer-specific variations live?

- Investigation: Compare two store or ERP identifier mappings behind a stable canonical contract. Reject ambiguous or lossy mappings.
- Counterexample: Two old store identifiers normalize to one new identifier.
- Evidence: A reversible mapping table and unmappable input test.

**I03.3 · Reconcile, don’t assume** — What proves both companies agree on a settlement?

- Investigation: Build a reconciliation ledger comparing outbound submission, partner acknowledgment and final confirmation.
- Counterexample: The integration shows success because every HTTP request returned 200.
- Evidence: A mismatch report showing the exact unsupported claim and source.

### I04 — OAuth 2.0 and OpenID Connect

**Mechanisms:** Authorization code, PKCE, access token, ID token, scopes and audiences.  
**Principal competencies:** PE-01, PE-02, PE-03.  
**Why product teams benefit:** Reuse established authorization mechanics while leaving each domain accountable for sensitive operations.

**I04.1 · Who authenticated, and who may act?** — Is an ID token an access token?

- Investigation: Trace OIDC sign-in and OAuth authorization through a client, authorization server, gateway and resource server.
- Counterexample: An application treats a valid login as permission to approve every batch.
- Evidence: A token-purpose map and a negative test rejecting an ID token used as an API bearer token.

**I04.2 · Protect the code flow** — Why must the authorization code be bound to this transaction?

- Investigation: Investigate redirect URI matching, PKCE, state/nonce and token replay threats against the current BCP.
- Counterexample: An attacker injects a code issued for a different session.
- Evidence: A flow drawing and negative cases for wrong redirect, mismatched verifier and replay.

**I04.3 · Who validates the token?** — Can Apigee take away domain authorization work?

- Investigation: Distinguish gateway token checks from issuer, audience, expiry and role/ownership decisions at the appropriate resources.
- Counterexample: A gateway accepts a token for one audience and forwards it to another.
- Evidence: A policy ownership table and tests for authenticated-but-unauthorized requests.

Official references: `oauth-bcp`, `oidc-core`, `apigee-oauth`. See the source index.

### I05 — Zero trust and data protection

**Mechanisms:** Workload identity, least privilege, mTLS, secret policy and auditing.  
**Principal competencies:** PE-01, PE-03, PE-04, PE-07.  
**Why product teams benefit:** Establish reusable trust and audit boundaries without requiring every team to manage long-lived keys.

**I05.1 · Stop shipping credentials with containers** — How does a GKE workload access Cloud Storage securely?

- Investigation: Compare Workload Identity Federation with embedded service-account keys. Inspect IAM grants and short-lived credential flow.
- Counterexample: A compromised Pod inherits broad storage access from an unnecessarily powerful service account.
- Evidence: An authorization denial fixture and a grant matrix limited to required object operations.

**I05.2 · Private network is not permission** — Does being inside the cluster authorize a write?

- Investigation: Compare network controls, service identity, OAuth claims and domain authorization as separate checks.
- Counterexample: An internal service can read another tenant’s settlement merely because it shares the VPC.
- Evidence: A defense-in-depth matrix with one negative request per boundary.

**I05.3 · Observe without leaking secrets** — What should traces, audit logs and incident captures retain?

- Investigation: Define high-value identifiers and forbidden sensitive fields for service calls, authentication and settlement data.
- Counterexample: Debug logging inadvertently captures bearer tokens.
- Evidence: A redacted trace example and tests that fail if tokens or sensitive payloads are emitted.

Official references: `gke-workload-identity`, `otel-conventions`. See the source index.

---

**Content discipline:** These are instructor design briefs. The learner-facing narration, runnable snippets, negative fixtures, source reveals and acceptance feedback must be authored and verified before any lesson is marked available.
