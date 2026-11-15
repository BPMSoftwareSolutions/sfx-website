# Consumer Stability Contract v1

**Decision date:** 2026-11-14. **Status:** target architecture; migration required. The [gap audit](consumer-stability-audit.md) records the current implementation and executable coverage. Existing architecture documentation describes the system as built, not proof of compliance with this stronger contract.

**Authoring-flight clarification, 2026-11-15:** [estate-primary authoring and generic consumer DR](authoring-flight-foundation.md) governs flight composition/control, shared qualification and frontier-independent operation. OV3 and the estate are primary; consumer authoring is generic DR support for repairs and outages OV3 cannot yet fulfill. It clarifies C05/C10 and adds target requirement C13 below. Its executable enforcement remains open; this prose addendum is not a schema implementation.

This record normalizes the owner's supplied “SideFX — Consumer Stability Contract v1” and the instruction to establish initially red, JSON Schema contract-driven tests. It excludes the pasted renderer/CSS debris. Source attachment: `Pasted text.txt`, SHA-256 `1736647b8766a5a2b0b2acbe7cca9069e405369f146ea6d695e9c7c362bc4f24`.

## Governing law

The consumer must remain structurally independent of the number, identity, complexity, lifecycle and subject matter of estate capabilities. A new course, scenario, simulation, integration or experience that uses supported primitives must be introduced through admitted estate declarations without changing or redeploying the consumer.

“In JSON” is insufficient. JSON bundled into the website image, enumerated into generated validators, or interpreted by domain-specific controllers still couples estate changes to consumer releases. Likewise, inward imports and pure functions do not establish the correct owner of a decision.

A new reusable interaction primitive can justify a consumer release. Security, accessibility and maintenance fixes can also require releases; they must not become a route for adding domain semantics to the consumer.

The [planned work invariant](architecture.md#3-target-model-invariant-core-variability-shell) governs all foundational mechanisms used for variable work. Primary OV3/estate operation and generic consumer DR both retain declared intent and authorization, a deterministic plan, actual execution and a truthful landing. Qualifying landed work can be promoted through governance into a reusable workflow/composed capability; neither planning nor a success claim performs that promotion. Failed/unresolved landings and deviations remain visible. Unplanned work is an unaudited vulnerability, not a workflow that may be reconstructed after the fact.

## Ownership boundary

**sfx-api itself is a foundational invariant.** Consumer features do not change its established transport surface. New reads of the estate, identity data and providers are declared estate capabilities invoked through existing authorized operations. Optional, “not published” and fake-only operations are subject to the same rule. This is stated directly in [architecture section 3](architecture.md#3-target-model-invariant-core-variability-shell), with independent [JSON Schema enforcement](sfx-api-foundation-boundary.md), not merely implied by this target contract.

| Owner | Responsibilities |
|---|---|
| Consumer | Generic rendering and interaction; contract-driven DR construction/inspection for authoring and repair; versioned verification minimum; candidate/flight-scoped evidence acceptance and durable state; accessibility; honest unavailable/unsupported states |
| Established Host API | Transport, identity, authorization, supported operations, and evidence delivery across the existing external boundary |
| Estate and OV3 | Primary authoring, flight operation and repairs; experience declarations, courses, scenarios, progression, simulations, providers, fixtures, assessments, lifecycle and evidence |

```mermaid
flowchart LR
  E[Estate declarations and decisions] --> H[Established Host API]
  H --> V[Validate version and supported features]
  V --> R[Stable consumer primitives]
  R --> U[User interaction]
  U --> H
  V --> X[Explicit unsupported or unavailable result]
```

The consumer can author drafts and render editors. Domain compatibility judgments, executable meaning, simulation results and admission remain estate-owned. A local canonical layout, selection or undo operation is different from a verdict about whether the experience works.

The consumer retains generic grammar, local schema evaluation, deterministic candidate and flight-plan construction, typed bindings, projection, immutable revisions and evidence acceptance for DR. It is never a bespoke repair implementation or the primary authoring runtime. These shared mechanisms remain usable during estate change or outage without a consumer release for supported variation. OV3 and the estate own normal operation and existing execution/recovery; both paths obey the same qualified contracts. The [component port](capability-authoring-port-assessment.md) is partial; the [conformance plan](authoring-conformance-plan.md) and [governance record](authoring-governance.md) define the remaining work.

The [authoring lifecycle decision](capability-authoring-lifecycle.md) applies this ownership through proposal, candidate construction, approved checking, governed admission, discovery and subsequent reuse. Human and OV3-produced authoring data enter the same foundation. Completion requires two real cycles with the same consumer artifact and established Host operation surface; a local candidate, a successful check or a deployed editor alone cannot establish an admitted, reusable capability.

The consumer enforces its own versioned verification minimum in addition to the producer schema pinned to execution. A current schema cannot reinterpret old evidence; absent validation/provenance is unverified even when the request matches. Profile definitions are reusable data; fulfilled obligations and assessments are bound to candidate/request/profile revisions and authorized run/output evidence. Semantic edits make old assessments stale without discarding them. Whole-request budgets include projection expansion, JSON escaping and admission envelopes; complete forwarding or retained-reference retrieval must be observed. These requirements extend C08–C12 without giving the consumer authority to execute capabilities or manufacture external outcomes.

This contract does not invent a Host API operation or redesign its boundary. Names such as `getExperience`, and the illustrative primitive names in the supplied text, are conceptual examples. Published operations and admitted schemas must be established before integration. Repository references to unavailable operations describe this checkout's evidence, not all live estate capabilities.

## Invariants

| ID | Requirement | Acceptable consumer behavior | Violation |
|---|---|---|---|
| C01 | Domain sterility | Dispatch on a supported primitive or contract version | Branch on a capability/course/provider identity to decide behavior |
| C02 | Data-owned variability | Load admitted declarations at runtime | Add a bundled registry entry, generated identity enum or page module for each experience |
| C03 | Stable interaction grammar | Reuse bounded, typed inputs, actions, navigation and evidence primitives | Build an interaction handler for each scenario |
| C04 | Declarative presentation | Resolve declared bindings, formatting, ordering and semantic mappings through shared primitives | Copy resolvers or hard-code a domain's fields and meanings in a view |
| C05 | No domain workflow ownership | Present estate-issued progression and actions; use shared generic mechanisms for DR authoring | Select the next lesson/unit, infer domain prerequisites, compute business completion locally, or implement capability-specific authoring or repairs in the consumer |
| C06 | No simulation ownership | Request and display estate simulation evidence | Execute a scenario simulator or manufacture its results in the website |
| C07 | No provider ownership | Invoke an authorized operation through the Host API | Embed provider operational behavior, credentials or provider-specific orchestration in consumer UI code |
| C08 | Lifecycle independence | Admit, revise and retire supported experiences without consumer deployment | Require a consumer image rebuild for estate variability |
| C09 | Evidence fidelity | Preserve structured evidence and distinguish transport completion from domain success | Discard outcome fields, infer an answer from a completed run, or hide an incompatible binding |
| C10 | Generic consumer state only | Keep selection, layout, drafts, authoring plans and durable orchestration records with verified external evidence | Manufacture domain progression, assessments, external execution outcomes or admission authority from local state |
| C11 | Versioned compatibility | Explicitly report unsupported versions/primitives, preserve readable evidence, use a documented generic fallback | Guess domain behavior, silently execute arbitrary code, or label an unsupported experience compatible |
| C12 | Consumer growth gate | Require an observed no-consumer-change proof for additions using supported grammar | Treat a green shape check or a new JSON file in this repository as release independence |
| C13 | Estate-primary autonomous authoring and generic DR | OV3 operates qualified shared semantics in the estate; the consumer supports DR for repairs/outages OV3 cannot yet fulfill | Make the consumer primary or bespoke, bypass qualified authoring contracts, maintain a workflow fork, or require an external agent/manual operator for normal authoring |

C07 does not forbid infrastructure code for the website's own storage. Azure Table/Blob adapters are not evidence that the UI owns an estate lesson provider. C09 does not require retaining arbitrary unbounded payloads: bounds, truncation and retrievable artifact references must be explicit contracts, with observed evidence that the source remains available.

## How changes enter the system

1. An estate addition declares its inputs, presentation, authorized actions, evidence, compatibility and lifecycle through admitted contracts.
2. The consumer verifies the supported grammar and versions. Supported additions use existing primitives. Unsupported additions receive an explicit incompatibility result.
3. Interaction invokes only an established authorized operation with the existing approval, session, idempotency and same-origin protections.
4. The estate returns decisions and evidence. The consumer preserves and presents them without adding semantic conclusions.
5. The addition's conformance record proves that the consumer source, operation surface and shipped bundle did not change.

When a reusable primitive is genuinely missing, first define its versioned schema and observations. Implement it once in the foundation; exercise it with unrelated declarations. A design prototype can discover that need, but copied prototype behavior is not an admitted primitive.

## Contract-driven enforcement

Schemas state rules; generic tests validate observations. The existing `contracts/manifest.json`, `contracts/boundaries.json` and `test/contracts/observed.test.js` remain the mechanism. Observer adapters collect actual inputs and outputs; they must not decide what is acceptable or encode domain-specific expected answers.

The first executable target contracts are:

| Contract | Invariants | Measurement |
|---|---|---|
| [`consumer-outcome-continuity`](../contracts/observed/consumer-outcome-continuity.schema.json) | C09, prerequisite for C04 | Exact structured values in accepted API outputs survive in retained turns and rendered Raw data for the same run |
| [`consumer-program-authority`](../contracts/observed/consumer-program-authority.schema.json) | C05/C09 | Actual next-unit, demonstration-completion and question-answer claims require estate decision receipts |
| `observed/authoring-grammar`, `-validation`, `-determinism`, `-evidence`, `-revisions`, `-independence` (2026-11-14) | C01, C08, C09, C10, C11, C12 for authoring | Contracted case documents through the real drafts path: whole documents or explicit unsupported results; verdicts against the reference evaluator; reproducible digests; estate evidence bound by the exact request text and candidate; immutable revisions; the consumer artifact, operations and identity mentions measured across unrelated declarations. Independence is red for audit F08's advisory read on the run path. Since the 2026-11-14 build: validation is v3 (the consumer's own evaluator qualified against the pinned JSON-Schema-Test-Suite, reference `@hyperjump/json-schema`), with `observed/authoring-validation-corpus` v1 over a manifest of 182 cases |
| [`consumer-decision-delivery`](../contracts/observed/consumer-decision-delivery.schema.json) and [`consumer-decision-cases`](../contracts/observed/consumer-decision-cases.schema.json) (2026-11-14) | C05/C09/C10 | Every progression or assessment claim on a program board is bound to one decision record delivered by an approved estate run; the cases include a diagnostic-fields-only counterexample, which is refused |
| `consumer-outcome-continuity`'s retained-outcome observation (2026-11-14) | C09 | The exact outcome JSON of a run, kept in `workbench/retained-outcome` v1 and drawn whole on each rendered surface, including a 59,714-byte outcome past 2,000 members and a 2,097,152-byte outcome |

The authoring observations also include contract fidelity, full transport, consumer verification, profile scope and local stability. Their requirements are consumer-owned schemas; estate declarations cannot select a weaker minimum. Required gates remain red on the audited implementation. They run under `npm test`; there is no skip, expected-failure wrapper, allowlist or parallel architecture test framework. The schema examples are valid target examples, not deliberately invalid fixtures. The driver uses contract-derived API fixtures and the real HTTP journey.

The provenance schema introduces a proposed internal consumer receipt requirement, not a new Host API contract. Its shared `authorityReceipt` definition is reusable for other semantic decisions. It is a **necessary structural gate**, not proof of origin. An implementation cannot claim compliance merely by attaching `owner: estate` to the current local calculation. Receipt identity, revision and evidence references must be checked against actual estate delivery; a source-verified observation must accompany that migration. Existing closed payload schemas will need versioned changes when the implementation changes.

The continuity observer compares complete JSON values, independent of object key order. It accepts JSON serialization in Raw data, but not a summary, digest or a selected field list. It covers the existing crawl's nested outcome documents and, since 2026-11-14, large ones up to the API's delivery bound (each rendered surface independently). It does not yet prove every Composer path or reference retrieval beyond that bound. Those are extensions of the same boundary measurements, not reasons to weaken the requirement.

## Final acceptance proof

The target is not complete until a single generic conformance runner can consume independently authored declarations for at least these three unrelated experiences:

| Experience | Domain variability | Consumer expectation |
|---|---|---|
| AKS/Spring incident | Service topology, investigation, remediation and assessment | Supported primitives only |
| GKE recovery | Different provider, failure, progression and recovery evidence | Same consumer artifact |
| Warehouse fulfillment | Non-cloud workflow, entities, actions and outcomes | Same consumer artifact |

For each addition and revision, a schema-governed receipt must contain observed consumer source/build differences, consumer bundle digests before and after, API operation-set differences, supported-feature results and independently evaluated estate outcome evidence. Acceptance requires zero consumer source changes, zero added consumer domain branches, zero new Host API operations for an already supported interaction, equal consumer bundle digests, distinct declarations, and successful execution with independent assessment. Author-supplied “zero” counters do not count: the runner must measure them.

Adversarial cases must include an unsupported primitive/version, changed capability identity with unchanged grammar, a completed run with an unfulfilled objective, absent evidence, binding mismatch, truncated evidence and incompatible revisions. The consumer must expose incompatibility/unavailability and preserve what it knows; no fallback may invent a semantic answer or execute supplied scripts.

The cross-experience runner and measured release receipt are **not implemented by the initial two observations**. Do not report a percentage of compliance or use green structural tests as evidence of lifecycle independence. See the [audit and migration sequence](consumer-stability-audit.md) for the remaining boundaries.
