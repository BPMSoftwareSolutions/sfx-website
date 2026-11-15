# Capability authoring lifecycle and flywheel

**Decision: 2026-11-14. Owner: Sidney Jones. Status: governing completion requirements; end-to-end qualification remains open.** This records the owner's direction to make the users, process, OV3's role and proof of reuse unambiguous. It governs lifecycle completion alongside the [consumer stability contract](consumer-stability-contract.md), [authoring governance](authoring-governance.md) and [fixed Host API boundary](sfx-api-foundation-boundary.md). The [conformance plan](authoring-conformance-plan.md#81-lifecycle-closure) owns implementation tracking.

The consumer foundation is deployed at `14ca30b786195b976a5ba8f5a9f702aba26165b2` ([successful CI/CD](https://github.com/BPMSoftwareSolutions/sfx-website/actions/runs/43643361248)); production health reported build `14ca30b78619`. Deployment and passing consumer observations establish neither successful live checker delivery nor the complete lifecycle. This decision adds documentation; it does not claim that the remaining lifecycle contracts, adapters or live evidence already exist.

## 1. Users and authority

| Participant | Uses and owns | Authority boundary |
|---|---|---|
| Person pursuing an objective | States the outcome in the workbench, reviews proposals and approves execution or governed changes | The target experience does not require this person to write schemas or mechanic source. Approval is explicit and scoped; a broad objective does not approve every later change |
| Capability builder | Uses `/admin/workbench/author` to create, import, copy, inspect and revise a capability's feature, contracts, mechanic and proof | Local construction produces a candidate, not an admitted capability |
| Solution builder | Uses `/admin/workbench/compose` to select and connect already declared capabilities | A drawn binding or candidate graph is not an estate compatibility verdict or executable assembly |
| OV3 | Discovers authorized capabilities, proposes reuse or missing capability work, explains evidence and proposes revisions | Inference proposes. It cannot manufacture verification, grant approval or replace the estate's admission decision |
| Consumer foundation | Validates authoring documents, constructs artifacts, preserves revisions, projects requests, presents approvals and verifies received evidence | It remains generic across capability, provider, language and profile identities; it does not execute mechanics or decide domain fulfillment |
| Declared estate capabilities | Perform authoritative checks, proof execution, compatibility judgments, governed admission and execution | Their results must carry sufficient execution-associated evidence for the consumer to accept the claimed status |

These are responsibilities, not new access roles. One person may be both kinds of builder. Existing principal ownership, access controls and session protections continue to apply. Capability authoring creates a declaration; graph composition assembles existing declarations. Their documents remain distinct while using shared foundation mechanisms.

## 2. Required lifecycle

| Step | Responsible participant | Required handoff and evidence |
|---|---|---|
| 1. State and discover | Person and OV3 | An objective plus discovery of the authorized estate's current declarations and revisions. Record the discovery basis; searching or opening a page does not authorize a new execution |
| 2. Reuse or propose | OV3 and builder | Propose use of existing capabilities when they satisfy the objective. A missing capability produces a contracted authoring document or a revision-targeted change proposal, with provenance |
| 3. Construct and review | Consumer and person | Validate against the same authoring grammar for human and agent inputs. The person reviews and applies proposed changes to the intended revision. Keep artifacts, semantic digest and history; reject stale or malformed proposals without silently repairing meaning |
| 4. Check the candidate | Person, generic invocation adapter and declared checker | Approve the exact target, candidate, complete request and contract/profile pins. Admit once through the established Host operation. Match actual executed input and output to the approved invocation; retain the execution-associated contracts and evidence |
| 5. Admit the result | Person and estate lifecycle | Successful checks support the governed admission decision. Keep the association from checked candidate and artifacts to admitted identity/revision, including any estate transformation. The consumer cannot infer admission from a local success label |
| 6. Discover and use | Estate discovery, OV3 and person | Rediscover the admitted capability through existing interfaces. An approved run uses that declared revision and produces an authoritative outcome with evidence |
| 7. Reuse and improve | A subsequent objective, OV3 and builders | A later objective reuses that admitted result. Findings inform explicit revisions, reusable profiles and JSON qualification cases; evidence applicability is re-evaluated for the new subject |

Every execution uses the existing approval, authorization, session and idempotency boundaries. Applying a local edit and admitting a run remain distinct actions. Failed checks return to a new candidate revision with diagnostics; previous evidence is retained with explicit applicability. A semantic edit stales prior assessment; a copy starts unverified. Retaining a reusable profile definition does not transfer another candidate's fulfilled obligations.

The two feedback loops are:

- **Authoring reuse:** declaration and profile → candidate → checked and admitted capability → later discovery and reuse → less repeated authoring work.
- **Governance:** observed failure → reproducible JSON case → shared observation → schema-enforced acceptance → protection for every subsequent declaration and change.

Improvement requires explicit retained data and measured use. No automatic learning, global template library, import of all existing capabilities or measured productivity gain is implied by the deployed editor.

## 3. OV3's place in the loop

OV3 is the objective-facing collaborator before construction and after findings: discover, propose, explain and revise. It may coordinate approved declared operations. The deterministic invocation adapter owns delivery of an already approved checker request to its declared target. The consumer must not depend on OV3 interpreting a prose instruction to forward exact bytes.

The current authoring adapter proposes an OV3 turn carrying the request as an attachment. The [recorded live qualification](authoring-conformance-plan.md#66-transport) accepted admissions, but an expanding request's completed run made no checker call and returned `NOT_FULFILLED`; the large run remained unresolved at the bounded wait. This path is unqualified. Rewording the objective, accepting an attachment or reporting a completed OV3 run cannot close delivery qualification.

The required integration resolves an authorized declared operation and pins its input contract, target and complete payload before approval. Direct checker admission through the existing Host admission operation is the intended deterministic route to qualify. Any declared intermediate operation must prove equivalent complete delivery and execution association. Neither route authorizes a new Host endpoint, a per-checker consumer implementation, a hard-coded capability allowlist or accepting an arbitrary posted capability ID as authority.

## 4. Open connections and ownership

| ID | Work and implementation owner | Required closure evidence | Current evidence |
|---|---|---|---|
| LC1 | OV3-to-authoring handoff. Consumer owns generic import/edit handling; estate owns any published proposal declaration | An OV3-produced document or revision proposal enters the same grammar and revision path as human input, with reviewed application and stale-target refusal | Reviewed proposal staging/application is implemented for JSON objects and JSON text, with shared controlled cases. Live OV3 proposal and continuation stopped before dispatch; qualification remains open |
| LC2 | Approved candidate-to-checker delivery. Consumer owns generic authorized invocation and evidence acceptance; estate owns the checker and execution metadata | Live target and complete executed input match approval; result satisfies both the execution-pinned producer contract and consumer minimum, including large and expanding requests | Generic direct invocation is implemented. Corrected live checks returned COMPOSED; execution revision is unavailable and large-input references could not be retrieved. Verification remains open |
| LC3 | Verified candidate-to-admission-to-discovery. Estate owns the lifecycle and declarations; consumer owns generic presentation and provenance retention | Checked artifacts link through the governed decision to an admitted identity/revision, rediscovered through established operations; graph composition also requires estate binding/simulation authority | Existing lifecycle declarations are historical discovery evidence. No integrated authoring-to-admission-to-discovery proof is recorded here |
| LC4 | Subsequent objective reuse. Consumer integrator owns the evidence record; estate owns execution and fulfillment | A second real objective reuses the first cycle's admitted revision successfully, with unchanged consumer artifact and Host operation surface | No two-cycle qualification record is established |

Start by verifying the current authorized catalogue, relevant declarations/contracts and session through established interfaces. Record what was read and when; old catalogue counts and plans do not prove current availability or absence. Reuse published mechanisms before proposing missing estate work. Missing estate evidence leaves that connection open while consumer-owned work proceeds. No dependency on the sibling platform repository is introduced.

## 5. Proof and generic enforcement

Completion requires two successive real cycles on one qualified consumer artifact:

1. **Cycle A:** author or revise a capability, execute its required checks/proofs, obtain governed admission, rediscover the admitted revision and successfully use it.
2. **Cycle B:** satisfy a subsequent objective by reusing that admitted revision. Record how the prior result participated; a second draft or a catalogue entry alone does not establish reuse.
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
