# Capability authoring lifecycle and flywheel

**Critical ownership clarification, 2026-11-15:** the [authoring-flight foundation](authoring-flight-foundation.md) governs the process described here. OV3 and the estate are primary. The consumer is a generic, contract-driven DR backup for estate repairs and outages OV3 cannot yet fulfill. Both paths use shared qualified semantics and existing execution/recovery; no bespoke consumer behavior. OV3 is not limited to proposals that a frontier agent must finish. Earlier deployments and remote experiments do not establish this expanded requirement.

**Decision: 2026-11-14. Owner: Sidney Jones. Status: governing completion requirements; end-to-end qualification remains open.** This records the owner's direction to make the users, process, OV3's role and proof of reuse unambiguous. It governs lifecycle completion alongside the [consumer stability contract](consumer-stability-contract.md), [authoring governance](authoring-governance.md) and [fixed Host API boundary](sfx-api-foundation-boundary.md). The [conformance plan](authoring-conformance-plan.md#81-lifecycle-closure) owns implementation tracking.

The earlier candidate-authoring foundation deployed at `14ca30b786195b976a5ba8f5a9f702aba26165b2` ([successful CI/CD](https://github.com/BPMSoftwareSolutions/sfx-website/actions/runs/43643361248)); production health reported build `14ca30b78619`. That deployment does not establish the expanded flight foundation, successful live checker delivery or the complete lifecycle. This decision adds documentation; it does not claim that the remaining flight/lifecycle contracts, adapters or live evidence already exist.

## 1. Users and authority

| Participant | Uses and owns | Authority boundary |
|---|---|---|
| Person pursuing an objective | States the outcome in the workbench, reviews proposals and approves execution or governed changes | The target experience does not require this person to write schemas or mechanic source. Approval is explicit and scoped; a broad objective does not approve every later change |
| Capability builder | Uses `/admin/workbench/author` to create, import, copy, inspect and revise a capability's feature, contracts, mechanic and proof | Local construction produces a candidate, not an admitted capability |
| Solution builder | Uses `/admin/workbench/compose` to select and connect already declared capabilities | A drawn binding or candidate graph is not an estate compatibility verdict or executable assembly |
| OV3 | Discovers, composes through the declared shared foundation, initiates and supervises flights, resumes after interruption, repairs candidates within declared rules and returns results | Operates within valid authorization and fixed foundation semantics. Inference cannot manufacture verification, grant authority or replace an admission decision |
| Consumer foundation | Validates documents, composes and pins flight plans, defines deterministic control/bindings/recovery, constructs artifacts, preserves revisions and verifies evidence | It remains generic across capability, provider, language and profile identities; external mechanics and domain decisions retain their existing owners |
| Declared estate capabilities | Perform authoritative checks, proof execution, compatibility judgments, governed admission and execution | Their results must carry sufficient execution-associated evidence for the consumer to accept the claimed status |

These are responsibilities, not new access roles. One person may be both kinds of builder. Existing principal ownership, access controls and session protections continue to apply. Capability authoring creates a declaration; graph composition assembles existing declarations, by reference ([composition lifecycle](composition-lifecycle.md)). Their documents remain distinct while using shared foundation mechanisms.

## 2. Required lifecycle

| Step | Responsible participant | Required handoff and evidence |
|---|---|---|
| 1. State, discover and compose | Person and OV3; generic consumer support for DR | Establish typed intent and authorization, resolve authorized declarations and compose/pin a flight through the qualified foundation. Retain discovery and recipe/profile snapshots; viewing alone authorizes no execution |
| 2. Reuse or produce | OV3 operating the flight | Follow the declared reuse/new/revise/clone path. Use admitted inference only where needed and retain each accepted proposal. A missing capability produces a contracted candidate or revision-targeted change with provenance |
| 3. Construct and review | Consumer foundation and authorized flight | Human and agent inputs use the same grammar, conditional edit and revision path. Apply proposals only within authorization; request additional review when scope requires it. Retain artifacts/digests/history and refuse stale targets |
| 4. Check and prove the candidate | OV3, generic invocation adapter and declared executors | Bind exact target, candidate, request and contract/profile pins to authorization. Match actual executed inputs/outputs; retain execution-associated contracts and evidence. Preparing proof cases is followed by their required execution |
| 5. Admit and publish the result | OV3 and estate lifecycle | Governed admission binds proven artifacts to admitted identity/revision. Publish requested outcome contracts/views and retain delivery evidence. Local success labels cannot establish external admission/publication |
| 6. Discover and use | Estate discovery, OV3 and person | Rediscover the admitted capability through existing interfaces. An approved run uses that declared revision and produces an authoritative outcome with evidence |
| 7. Reuse and improve | A subsequent objective, OV3 and builders | A later objective reuses that admitted result. Findings inform explicit revisions, reusable profiles and JSON qualification cases; evidence applicability is re-evaluated for the new subject |

Every execution uses the existing approval, authorization, session and idempotency boundaries. Applying a local edit and admitting a run remain distinct actions. Failed checks return to a new candidate revision with diagnostics; previous evidence is retained with explicit applicability. A semantic edit stales prior assessment; a copy starts unverified. Retaining a reusable profile definition does not transfer another candidate's fulfilled obligations.

An accepted scoped or standing authorization is not a requirement to ask the person again at each flight step. OV3 owns normal operational follow-through, including recovery and complete result return. The [flight contract](authoring-flight-foundation.md#3-what-an-authoring-flight-plan-contains) specifies which transitions and effects that authorization covers. No routine step may depend on a frontier model, coding chat, manual SQL or external local operator.

The two feedback loops are:

- **Authoring reuse:** declaration and profile → candidate → checked and admitted capability → later discovery and reuse → less repeated authoring work.
- **Governance:** observed failure → reproducible JSON case → shared observation → schema-enforced acceptance → protection for every subsequent declaration and change.

Improvement requires explicit retained data and measured use. No automatic learning, global template library, import of all existing capabilities or measured productivity gain is implied by the deployed editor.

## 3. OV3's place in the loop

OV3 is the operational owner of authoring flights, using the qualified shared foundation declared in the estate. Its responsibilities span composition, initiation, supervision, declared repair/recovery, admission/publication follow-through and result return. The foundation supplies the process, not mutable estate prompts or workflows. The deterministic invocation adapter owns exact request delivery; OV3 does not reinterpret prose to forward bytes.

Inference is explicit inside the flight. `ask-model` supplies generated proposals where needed; `ask-system-one` supplies typed judgments. Neither replaces deterministic plan composition, evidence verification or executed proof. Their admitted bindings and roles are data, with [qualification and frontier-independence requirements](authoring-flight-foundation.md#5-inference-providers-are-explicit-participants). This is not an unconditional two-model chain and does not require inference for a step whose input is already known.

The historical authoring adapter proposed an OV3 turn carrying the request as an attachment. The [recorded live qualification](authoring-conformance-plan.md#66-transport) accepted admissions, but an expanding request's completed run made no checker call and returned `NOT_FULFILLED`; the large run remained unresolved at the bounded wait. That path was unqualified. Rewording the objective, accepting an attachment or reporting a completed OV3 run cannot close delivery qualification.

The required integration resolves an authorized declared operation and pins its input contract, target and complete payload before approval. Direct checker admission through the existing Host admission operation is the intended deterministic route to qualify. Any declared intermediate operation must prove equivalent complete delivery and execution association. Neither route authorizes a new Host endpoint, a per-checker consumer implementation, a hard-coded capability allowlist or accepting an arbitrary posted capability ID as authority.

## 4. Open connections and ownership

| ID | Work and implementation owner | Required closure evidence | Current evidence |
|---|---|---|---|
| LC0 | Shared flight foundation with primary estate operation and generic consumer DR; foundation maintainer qualifies, estate integrator binds, OV3 operates | Qualified composition/control contracts and implementation precede declaration; actual execution binds to that release; adversarial estate changes cannot weaken the process; normal operation needs no frontier agent | Open; the [flight-foundation plan](authoring-conformance-plan.md#82-consumer-owned-flight-foundation) defines AF1–AF6. Existing editors and remote flights do not close it |
| LC1 | OV3-to-authoring handoff. Consumer owns generic import/edit handling; estate owns any published proposal declaration | An OV3-produced document or revision proposal enters the same grammar and revision path as human input, with reviewed application and stale-target refusal | Reviewed proposal staging/application is implemented for JSON objects and JSON text, with shared controlled cases. Live OV3 proposal and continuation stopped before dispatch; qualification remains open |
| LC2 | Approved candidate-to-checker delivery. Consumer owns generic authorized invocation and evidence acceptance; estate owns the checker and execution metadata | Live target and complete executed input match approval; result satisfies both the execution-pinned producer contract and consumer minimum, including large and expanding requests | Generic direct invocation is implemented. Corrected live checks returned COMPOSED; execution revision is unavailable and large-input references could not be retrieved. Verification remains open |
| LC3 | Verified candidate-to-admission-to-discovery. Estate owns the lifecycle and declarations; consumer owns generic presentation and provenance retention | Checked artifacts link through the governed decision to an admitted identity/revision, rediscovered through established operations; graph composition also requires estate binding/simulation authority | Existing lifecycle declarations are historical discovery evidence. No integrated authoring-to-admission-to-discovery proof is recorded here |
| LC4 | Subsequent objective reuse. Consumer integrator owns the evidence record; estate owns execution and fulfillment | A second real objective reuses the first cycle's admitted revision successfully, with unchanged consumer artifact and Host operation surface | No two-cycle qualification record is established |

Start by verifying the current authorized catalogue, relevant declarations/contracts and session through established interfaces. Record what was read and when; old catalogue counts and plans do not prove current availability or absence. Reuse published mechanisms before proposing missing estate work. Missing estate evidence leaves that connection open while consumer-owned work proceeds. No dependency on the sibling platform repository is introduced.

## 5. Proof and generic enforcement

Completion requires two successive real cycles on one qualified consumer artifact:

1. **Cycle A:** OV3 operates the qualified shared foundation's declared authoring flight to author/revise, execute checks/proofs, obtain governed admission, publish requested products, rediscover and use the admitted revision. Retain the complete returned result.
2. **Cycle B:** a subsequent objective reuses that admitted revision through the network. Neither cycle depends on frontier assistance, manual SQL or an external coding agent. Record how the prior result participated; a second draft or a catalogue entry alone does not establish reuse.
3. **Independence:** measure source/build identity, shipped bundle digest and the Host operation surface before and after both cycles. Supported variability changes declarations and retained data, with zero consumer changes during the qualification. Foundational implementation may occur before qualification begins.

Extend the existing registered JSON Schema contracts and generic observation suite for lifecycle coverage. New internal case/record schemas must be versioned and registered in `contracts/manifest.json` and `contracts/boundaries.json`; internal evidence records must not masquerade as newly published estate response contracts. This document states the requirements to implement, not a claim that a lifecycle schema is already enforced.

| Observation | Facts a generic observer must collect |
|---|---|
| Proposal and revision fidelity | Delivered document/edit, author, target revision, actual applied document, candidate/artifact digests, refusal and history |
| Approval and delivery | Authorized declaration and target, approval scope, exact request or complete resolved artifact, serialized admission bytes, run identity, executed input and output |
| Verification and admission | Execution-associated schema/profile snapshots, independent conformance results, subject association, estate admission decision and admitted identity/revision |
| Discovery and reuse | Actual post-admission declaration, subsequent objective/run, executed capability revision, products consumed and authoritative outcome |
| Consumer independence | Actual source/build and bundle digests, configured and exercised Host operations across both cycles |

Schemas state required coverage and acceptance. Generic adapters measure values, digests, equality and provenance; they do not duplicate acceptance rules or trust self-reported success flags. JSON cases provide unrelated subjects, profiles, identities and request forms. Changing a case's name must not change its behavior. Missing required steps or evidence fail qualification.

The same mechanism must cover positive completion and adverse variation: stale proposal targets; semantic edits and copies; changed profile/schema revisions; missing, malformed or unrelated evidence; unauthorized targets; duplicate approval; large/expanding requests and complete reference retrieval when used; failed admission; absent discovery; and estate outage while local authoring remains usable. Preserve existing acceptance. No per-capability tests, special-case assertions, identity exceptions, skips, expected-failure wrappers or second runner are permitted.

Controlled API cases prove repeatable coverage; live evidence proves actual delivery, admission and reuse. Both are required. Live qualification must evaluate the same governing requirements against measured records, retaining enough provenance for review through authorized access without committing credentials or private payloads. The existing `records/authoring-transport` record covers transport only; it is not a lifecycle receipt.

**Completion statement:** a second objective successfully reuses the first cycle's admitted capability, with traceable execution and admission evidence, passing generic contract observations and zero consumer or Host surface changes across both cycles. Until then, report each connection's actual state separately from foundation deployment.

Both cycles must use the estate-primary autonomous path above. Consumer DR repairs do not count as autonomous-cycle proof. Earlier manual or remote experiments may establish component behavior; they do not substitute for LC0 or routine-autonomy qualification.
