# Capability authoring conformance: build plan

**Status:** draft 5, 2026-11-14. **Critical product work: estate-primary authoring, generic consumer DR and autonomous OV3 operation remain open (section 8.2, AF1–AF6).** The earlier consumer foundation and generic-test cleanup deployed at `14ca30b78619`; that evidence does not qualify the expanded flight invariant. [Authoring governance](authoring-governance.md) records history. Section 8.1 retains LC1–LC4 integration evidence; LC0 now governs their process. **Owner:** Sidney Jones. **Historical baseline:** `d41f806`, integrated through `249334b` and follow-ups. Earlier acceptance remains binding.

Governing sources: [authoring-flight foundation](authoring-flight-foundation.md), [architecture](architecture.md), [consumer stability contract](consumer-stability-contract.md), [testing policy](testing.md), [authoring governance](authoring-governance.md), and the [component assessment](capability-authoring-port-assessment.md). H1–H12, W1–W10, X1–X11, V1–V9 and C01–C13 apply. No new Host API operation is authorized.

The [capability authoring lifecycle](capability-authoring-lifecycle.md) governs users, handoffs, OV3's role and end-to-end completion. Its two-cycle proof supplements the foundation gates below; a deployed editor or green controlled suite cannot establish live admission and subsequent reuse.

## 1. Goal

The stable authoring foundation lives in the consumer. A person can author, validate, construct, copy and revise a candidate using generic mechanisms and versioned consumer contracts. Business identity, provider, language, source, profile definitions and producer forms vary as data. Estate availability or declaration changes cannot redefine the consumer grammar, invalidate retained history, relax evidence acceptance or require a consumer release for supported variation.

### 1.1 Where the invariant lives

The owner: “We need the foundational invariant to exist in the consumer so that change in the estate can't break authoring. The estate exists as a high-change surface.”

OV3 and the estate own primary authoring and repair operation within authorization, without a required frontier model. The consumer supplies generic DR support for repairs and outages OV3 cannot yet fulfill: shared grammar, evaluation, deterministic construction, typed bindings, projection, revisions, request correlation, verification and uncertainty presentation. Qualification governs both paths. Existing services retain execution and recovery; no bespoke consumer workflow is permitted. External effects, admission, installation, simulation and domain fulfillment retain their existing owners; the consumer cannot manufacture their outcomes.

Local authoring must work without resolving a live profile. Remote verification may be unavailable. That is an observed state, never permission to disable local editing or label an unverified result verified. There are no U40–U43 upstream prerequisites for the local foundation. End-to-end delivery qualification still requires evidence from the existing execution path; removing an upstream request does not manufacture that evidence.

**Completion:** every required authoring observation passes without skips, expected-failure wrappers, identity allowlists or a bespoke runner; the same consumer artifact handles unrelated declarations and estate variations; actual approval, transmission and final-call readback agree; complete artifacts remain available. Existing API-boundary and consumer-stability failures must also clear before claiming full consumer conformance. A fixed count of unrelated failures is not an acceptance rule.

## 2. Review findings and evidence

### 2.1 The five findings addressed by this revision

| Finding | Correction | Enforcement |
|---|---|---|
| R1. Governing text permits the stable composition foundation to remain in the kernel | Correct the assessment's decision, architecture's Ring 0 rule and stability-contract ownership. Distinguish the implemented port from the target invariant | Existing grammar, validation, determinism and independence observations, plus `observed/authoring-local-stability` |
| R2. Result acceptance follows a mutable schema fetched after execution | Consumer-owned verification floor plus retained producer contract identity, revision, canonical bytes and digest, correlated to execution. A latest-schema read cannot reinterpret an earlier answer | `workbench/authoring-verification`, `observed/authoring-verification`; changed, permissive and missing declaration cases |
| R3. Unavailable validation keeps today's bound/stale display | Separate correlation from verification. Unavailable or nonconforming evidence is preserved but cannot be bound/stale verification | Verification observation requires both independently measured conformance and provenance for bound/stale |
| R4. A profile label lets fulfillment survive semantic edits | Separate reusable profile definition from candidate-scoped assessment. Bind assessment to candidate, request, profile revision/digest and run/output evidence | Verification subject contract, profile-state contract, `observed/authoring-profile-scope`, same-profile source-edit case |
| R5. Open payload schema and document size are treated as proof of delivery | Measure the full serialized admission and final-call payload; account for projection duplication, escaping and envelope bytes. Qualify actual forwarding | `observed/authoring-transport` v2; structured-carrier and projection-expansion cases; independent source/readback qualification still required for release |

These are additional governance findings over the original six implementation gaps: incomplete schema evaluation, final-call misbinding, incompatible producer requests, absent result fidelity, missing profile assessments and objective-size restrictions.

### 2.2 Historical baseline

The earlier governance run recorded **459 tests: 449 passing, 10 failing, zero skipped**. Four observation failures covered the six authoring gaps; existing API surface, continuity, program-authority and authoring-independence failures also remained. The failed parent was included. This is historical evidence, not the expected count after adding observations. Current results belong in [authoring governance](authoring-governance.md).

The earlier review recorded failed CI deployments after `fbd2d8f` and established no production-storage claim. The later successful deployment is recorded in [authoring governance](authoring-governance.md#deployed-foundation-result). Stored-contract evolution must remain additive regardless of what was deployed.

### 2.3 Measurement corrections

| Defect in the previous measurement | Correction and retained requirement |
|---|---|
| A multi-call script reported the first request as the final call's input | Record the actual final CALL. Request/result correlation must agree with that call, even when an earlier call matched |
| The ordinary proof fixture omitted an expectation required by its selected producer contract | Supply the missing expectation in the ordinary fixture. Keep `proof-without-expectation` as adverse data; never invent an expectation in production |
| A malformed clone result was required both to remain unchanged and to conform | Preserve the result; require nonconforming/unavailable presentation when it fails. The independent consumer verification floor still applies |
| The profile observation demanded a run immediately after import | Allow explicit `unresolved` before any approval. Observe verified or stale assessment only with its real invocation. Requirements can select `after: checks` |
| Ordinary correlation fixtures required bound/stale without any execution-pinned contract | Remove those positive verification expectations. The dedicated `pinned-verification` case still requires bound then stale; safety-only cases cannot replace that positive obligation |

### 2.4 Source evidence and ownership

Platform source at `1b56b2a92592085f5d3e81bfa19891bb918081f0` is qualification evidence, not the universal grammar or a claim of live publication. The proof component expects scalar `expectPath`/`expectEquals`; the mechanic component expects an outcome; source clone fidelity differs from the earlier qualification shape. These differences must enter through declared forms and schemas, never producer-specific branches.

The recorded OV3 input accepts an open payload ([EV6](records/compose-evidence-2026-11-13.json)). This establishes schema permission only. It does not establish payload forwarding, a deployed request-size budget or acceptance by any particular producer. A source-declared Host cap is likewise not a live measurement.

## 3. The model

1. Construct and validate locally under the consumer grammar. Retain semantic revisions and artifact digests independently of the estate.
2. Select a retained, versioned profile definition or explicitly use the grammar's own form. Evaluate a declared projection and retain the exact request and form snapshot.
3. Resolve and pin the applicable contracts before approval when available. Show the complete attachment/reference, byte count, digest, contract/profile pins and any unresolved verification dependency. Merely opening a page admits nothing.
4. Approve that exact request through the established conversation path. Serialize and measure the complete admission, including envelope and escaping. One approval admits at most one run.
5. Read output with the person's bearer. Correlate only the final CALL with its result, exact request and execution target. Compare structured payloads canonically and text byte-for-byte.
6. Verify the execution-associated contract snapshot and producer result independently of current metadata. Apply the consumer minimum even if the producer schema is `true`. Missing execution association is unavailable verification.
7. Preserve the answer, provenance and diagnostics. Display verified/bound only for the current subject, stale only for previously verified evidence about another candidate, and otherwise correlated, nonconforming, incomplete or unavailable as appropriate.

## 4. The architecture it holds to

### 4.1 Rings

Ring 0 contains generic evaluation, construction, projection, revision, correlation and verification mechanisms. Ring 1 contains consumer-owned versioned grammars, acceptance rules and budget schemas. Ring 2 supplies values and declarations. Producer schemas may add constraints; they cannot modify the consumer minimum. Inward modules import no variable policy; callers inject validated data.

### 4.2 Invariants

| ID | Requirement |
|---|---|
| AC0 | Consumer-owned local authoring survives absent, changed or invalid estate declarations without changing its artifact or semantic output |
| AC1 | Declared schemas are evaluated independently of a consumer keyword allowlist; unsupported/evaluation-unavailable is explicit |
| AC2 | Identical semantic declarations produce identical artifacts; title/layout edits do not change the candidate; semantic edits retain a new revision |
| AC3 | Correlation belongs to the final invocation's exact request and target, never an earlier convenient match |
| AC4 | Producer forms are data interpreted by one generic projection; the chosen form and any incompatibility are retained |
| AC5 | Verification requires the consumer minimum, execution-pinned producer schema, independently evaluated result and authorized readback; unknown never means verified |
| AC6 | Profile definitions are reusable; assessment and fulfilled obligations are scoped to candidate/request/profile revisions and their evidence |
| AC7 | The supported document domain has complete delivery, measured over full serialized requests or verified retained references. Projection size and forwarding cannot be assumed |
| AC8 | No new Host API operations, per-capability branches, case-specific assertions or silent truncation |

### 4.3 Statements this plan changes

The assessment's kernel-location statement, architecture's “built”/“only advisory red” completion implication, mutable-current-schema acceptance, unavailable-as-bound behavior, profile-ID-only applicability and fixed document-size allowance are superseded. The current governed constraints are in sections 6–7. Earlier schema versions already on `HEAD` are not edited without a version bump. This revision changes test contracts and governing documents; production contract evolution remains planned.

## 5. Design choices

The consumer owns generic mechanisms and a verification floor. It owns no producer's business member names. An absent or incompatible producer form preserves local work and is reported explicitly; a generic fallback does not certify producer acceptance. Profile definitions can be retained for reuse, while their candidate assessments have separate lifetimes. Remote results never confer readiness or admission merely because they correlate to a request.

Transport uses established admission and output operations. Payload forwarding must be qualified before it is called supported. A contracted retained-reference path is acceptable only when exact artifact availability, authorization, retrieval and digest agreement are observed. Adding a URL field or raising an arbitrary limit does not satisfy AC7.

## 6. Target design

### 6.1 Validation fidelity

Implement Draft 2020-12 evaluation in the consumer with isolated, bounded execution. Independently qualify resource IDs, anchors, embedded references, dynamic scope, annotations, `unevaluatedProperties`/`unevaluatedItems` through applicators, arrays, conditionals and invalid schemas. The present independent Ajv configuration treats `format` and content keywords as annotations; tests must not claim these were asserted. External unresolved references, other dialects and exhausted resource budgets produce explicit diagnostics, never false validity. Consumer vocabulary restrictions must not suppress the independent reference verdict.

**Contract-driven qualification (owner direction, built in stage VF).** The evaluation semantics are a contract: `policy/authoring-evaluation` v1 and its one instance. The independent reference is configured from it: @hyperjump/json-schema 1.18.0 (a test-only devDependency, owner-approved; the runtime stays dependency-free), Draft 2020-12, the schema registered locally and no retrieval of any kind, format and content as annotations, the version checked against the lockfile. **Declared reference change, not unchanged acceptance:** the reference was Ajv 8.20.0 (strict false, allErrors, documented removeKeyword) until the corpus showed it contradicts the declared semantics on 17 cases (hard-wired nullable, an implicit $recursiveAnchor shape, inexact multipleOf, an empty enum refused, $dynamicRef, relative $id references, JavaScript member names, unevaluated* through if and $dynamicRef; $async yields a promise). Before: Ajv disagreed with the expected verdicts on 17 of 182 cases; after: the hyperjump reference disagrees on none, and the consumer on none. Ajv remains the generator's compiler for the website contracts only. Every case that qualifies the semantics carries an expectation with provenance (`workbench/authoring-case` v4); the reference, the stored and the rendered verdicts must all equal it. The pinned corpus is the JSON-Schema-Test-Suite at the commit the profile names; its dialect-2020 groups whose schema is an object and which hold object instances (the grammar's proof inputs are objects) become cases, the groups that need a fetch expect the schema state invalid by the profile, and specification-derived cases cover vendor extensions, earlier-draft keywords, annotations, malformed schemas and another dialect.

### 6.2 Evidence binding

The final CALL alone determines correlation. Missing readable input is no-call/incomplete; different input is unbound; matching input without that invocation's result is incomplete. Matching text or canonical structured payload plus matching execution target establishes correlation only. It does not establish verified evidence. Keep earlier calls for inspection without borrowing their request for a later result.

### 6.3 Requests and declared forms

Define the consumer's default request grammar and a closed, data-only projection grammar. The source is `{document, candidate}`. Copy rules may map arrays positionally; there are no scripts, arbitrary function names or producer identities in dispatch. Missing sources, conflicting destinations, unsupported constructs and expansion bounds have contracted diagnostics. The page retains the chosen form's identity, revision, schema and digest, the projected bytes, and the source members omitted by that form.

Pin the selected form at proposal time. Refreshing a definition creates a new version; it never rewrites the meaning of an already approved check. Qualification projects fixture data independently and compares it with the actual request. A projection can duplicate a complete artifact, and JSON escaping can expand it again inside the admission.

### 6.4 Consumer-owned verification and pinned contracts

`workbench/authoring-verification` v1 states the minimum internal record: candidate/request digests, profile identity/revision/digest, invocation run/request/output digests, retained producer schema identity/revision/digest/bytes, and obligation evidence. A fulfilled obligation must carry evidence. This is an internal acceptance contract, not a new API response shape.

Producer schemas are additional constraints. Validate the actual retained result against the schema associated with execution, and validate the internal record against the consumer minimum. Compare recorded digests and identities to independently observed bytes and authorized delivery; structural validity alone is insufficient.

Use established scenario reads for contract data. Pin the schema before approval where possible and prove that execution used that pin. A retained execution receipt may establish the exact revision later, but a current read with the same `contractId` cannot. If the existing output does not establish which revision executed, preserve the correlated result as unverified/unavailable. Do not invent an API operation or a receipt locally to close the gap.

Retain the original schema bytes, canonical digest, revision and evaluation result. Later schema loosening, replacement or removal cannot upgrade or reinterpret historical evidence. A stricter consumer floor introduced in a later version requires an explicit new assessment, preserving the old record.

| Evidence condition | Presentation |
|---|---|
| Exact correlation; all minimum, contract and provenance checks pass; current candidate matches | Bound/verified |
| Those checks passed for a retained earlier candidate | Stale verification, with its original subject |
| Correlation exists but schema/provenance/evaluation is unavailable | Correlated/unverified or unavailable; never bound/stale |
| Consumer minimum or producer result contract is violated | Nonconforming; preserve result and diagnostics |
| Input, target or result association is wrong/missing | Unbound/incomplete |

### 6.5 Profile definitions and candidate assessments

A reusable profile definition carries identity, revision, digest, obligation definitions and declared forms. Definitions do not carry fulfilled state for whichever draft happens to name the profile. A candidate assessment separately records candidate digest, request digest, profile revision/digest, per-obligation results and authorized run/output references.

Import starts unresolved without a fabricated run. An approved profile check may resolve a definition and assess a particular candidate. An edit to source, feature, contracts, proof or any other semantic input makes prior assessments stale, even with the same profile ID. Title/layout changes leave the semantic subject unchanged. Copying keeps no checks or fulfilled claims. Refreshing a profile revision requires a new assessment; it cannot silently reuse the previous revision's success.

Retain historical evidence and mark applicability explicitly. The consumer does not compute domain fulfillment. It checks that the externally supplied fulfillment claim has the required provenance for this subject. The shared profile observation compares actual view state to the corresponding stored check, admitted run, bearer-authenticated output read and execution profile pin, not whichever check ran most recently.

### 6.6 Transport

Retain the exact typed request or digest-addressed artifact reference with the proposed turn. Approval covers its bytes, contract/form/profile pins and complete semantics. The objective may describe it concisely, but cannot be its only carrier.

Measure UTF-8 bytes of the fully serialized admission after projection, JSON escaping and envelope construction. A projection may copy one value twice: source byte size plus fixed overhead is not an upper bound. Define versioned budgets for projection work, expansion, complete admission and retained artifact retrieval. Before submission, select a qualified complete delivery path that covers the accepted document domain. Do not silently reduce that domain to fit an objective or truncate an artifact.

The generic observation compares the rendered request with the actual structured admission carrier and the final CALL's input. It records the raw received admission bytes against the selected qualification budget. Rejection or failed forwarding remains explicit and leaves local authoring intact. A test budget is not proof of a deployed Host cap.

Release qualification must include source-verified forwarding behavior and an authorized execution/readback on the established path, including large and expanding requests or complete retained-reference retrieval. Fake responses cannot establish live forwarding. Missing proof leaves transport qualification open; it is not a completed foundation with a stated limitation.

**As built (2026-11-14, `6f4e9fa`, merged `249334b`).** The exact request is the turn's attachment, never part of the objective: `content/workbench-author` v2's objective pattern requires the request's `{digest}` and `{bytes}` and refuses `{request}`. `src/lib/admission-body.js` builds and measures the admission body, so measurement and sending share one function. The policy's budgets: `attachmentMaxBytes` 262,144 and `admissionMaxBytes` 589,824, which is 2 x `outputMaxBytes` (262,144; embedding canonical JSON in a string at most doubles it, since only the quote and the backslash double) plus 65,536 for the envelope and objective. Approving admits OV3 through `objective-pursuit-request.v1` with the request at `payload.payload.input`. The turn card shows the attachment's label, bytes, digest and whole text (`workbench/view` v8 `turn.attachment`, `content/workbench` v8). Release qualification is the script `scripts/records/authoring-transport.mjs`; its record contract is `records/authoring-transport` v1.

**What the live runs showed (2026-11-14, `sfx-api-test.azurewebsites.net`, two runs of `scripts/records/authoring-transport.mjs`).** The real API accepted every admission, including the expanding request at 524,905 bytes on the wire, within the declared budget. The first run's readback could not establish the final call's input, and it did not say why, so the script was changed to record the output read, the call count, the final call and the outcome. On the second run, the expanding request's run completed and its output was read: OV3 made **no call at all** and ended `NOT_FULFILLED`. The large request's run was still running when the bounded wait ended. OV3, an agent of the estate, does not forward an attached request to a checker. Forwarding through OV3 is therefore not a qualified delivery path. The records are kept for the estate work, not in this revision.

**Separation (owner, 2026-11-14).** The foundational invariants in the consumer ship on their own: local authoring, deterministic construction and revisions, the generic projection, final-call correlation, the verification minimum, outcome continuity and program authority, each enforced by the generic suite. How the estate delivers a check is variability and is worked separately: a qualified, deterministic delivery path, such as admitting the declared checker capability directly. That change surface never blocks the stable invariant. Until such a path is qualified, a check's evidence is drawn only as what the consumer can prove: correlated, nonconforming, unbound or incomplete. It is never verified without proof.

### 6.7 Case documents and shared observations

`workbench/authoring-case` v5 supplies estate modes, producer schema revisions before and after admission, profile pins, request forms, complete-wire budgets, requirement timing and explicit corpus membership. The existing HTTP driver consumes these as data. It records facts; the registered observed schemas decide acceptance.

Current cases include unrelated domains, unsupported grammar, pasted receipt, invalid JSON, standard schema vocabulary, repeated calls, absent expectations, missing fidelity, declaration drift/removal, an execution-pinned positive case followed by a same-profile semantic edit, and an expanding projection. Local stability reimports the same document with normal, disconnected and malformed API responses and compares complete constructed candidates and shipped files.

Implementation qualification must extend those same data contracts and generic observations for changed/malformed profile definitions, all semantic edit types, copy/restore, bounded projection expansion and retained-reference retrieval. This revision does not claim that those planned paths already exist. Add coverage through JSON cases and shared boundary measurements, never case-ID branches or one test per finding.

## 7. Contracts

The table records the initial governance revision. Runtime adoption and later versions are recorded in section 8, [authoring governance](authoring-governance.md) and [testing](testing.md); it is not the current implementation status. LC1–LC4 must extend these registered mechanisms as specified in the [lifecycle decision](capability-authoring-lifecycle.md#5-proof-and-generic-enforcement).

| Contract | Status in this revision | Enforcement |
|---|---|---|
| `workbench/authoring-verification` v1 | New consumer minimum and profile state grammar | Referenced qualification and observed values; runtime adoption remains to implement |
| `observed/authoring-verification` v1 | New execution snapshot, minimum, result and provenance constraints | Existing observed suite |
| `observed/authoring-profile-scope` v1 | New candidate/profile/invocation applicability constraints | Existing observed suite |
| `observed/authoring-local-stability` v1 | New estate-availability independence constraint | Existing observed suite |
| `observed/authoring-contract-fidelity` v2 | Malformed results must remain visible and unverified; unresolved profile is valid before approval | Existing observed suite |
| `observed/authoring-transport` v2 | Complete admission bytes, structured carrier, final forwarding and projection agreement | Existing observed suite |
| `observed/authoring-evidence` v3 | Final-call measurement retained; correlated/nonconforming states admitted | Existing observed suite |
| `workbench/authoring-case` v3 | Shared data-driven qualification scenarios | Manifest source validation |

Existing validation v2, grammar, determinism, revisions and independence constraints continue. New production request/profile/delivery schemas and additive versions of authoring storage, conversation, views and policy must be registered when implemented. Select their versions against the then-current baseline; this plan does not reserve stale version numbers. Regenerate generated files; never hand-edit them.

## 8. Stages and items

| ID | Work | Completion evidence | Status |
|---|---|---|---|
| GOV | Resolve R1–R5 in governing docs and shared red contracts | Registered schemas, measured observations and documented test results | Implemented in this revision |
| FD | Adopt consumer verification/request/profile/delivery grammars at runtime | Additive storage migration, validated boundaries and unchanged business identities in code | Built, `d747510`: contracts, the module split (`src/lib/authoring-evidence.js`, `authoring-projection.js`, `authoring-profile.js`; server `authoring-evidence.js`, `authoring-requests.js`, `authoring-profiles.js`), additive versions (`authoring-draft` v2 accepts every v1 document, `policy/workbench` v9, `conversation` v6, `admission` v3) |
| VF | Complete evaluator qualification | Reference agreement and diagnostic matrix through shared cases | Built, `38fee65` and `3fd57d8` (merged after `249334b`): the consumer's own evaluator from the specification, qualified by `policy/authoring-evaluation` v1, `observed/authoring-validation` v3 and the 182-case corpus (see [testing](testing.md)) |
| EB | Final-call correlation, including structured payloads | Evidence observations pass for multiple-call and changed-input cases | Built, `5fec918`, merged `a48d75c` |
| RS | Execution pinning, consumer minimum and explicit unverified states | Drift/removal/malformed/positive verification cases pass | Built, `5fec918`, merged `a48d75c`: verification minimum, execution-pinned snapshots read through `readCircuitScenario` by `detailId`, correlated and nonconforming states |
| PR | Separate profile definition from candidate assessment | Import unresolved; verified/stale provenance; semantic-edit/copy cases pass | Built, `9ced0c2`, merged `a27cfc6`; finished `3ec7bdf`: the verification record is accepted by its run, not by a digest of other bytes (the two digests belong to different domains and were never equal, so every real profile check had stayed unresolved). Positive cases: `pr-verified-assessment`, `pr-semantic-edit`, `pr-refreshed-revision`, `pr-malformed-delivery` |
| RQ | Generic projection and pinned request forms | Unrelated forms, changes, omissions and expansion measured independently | Built, `354c619`, merged `dd50aee`: one data-only projection, grammar forms as data that reproduce the earlier request texts, forms pinned per check, diagnostics (`rq-refused-forms` cases) |
| TR | Complete delivery and reference path where needed | Full wire-budget and approved/final-call agreement; source and authorized readback evidence | Built, `6f4e9fa`, merged `249334b` (section 6.6). Release qualification is open: the first live run recorded `qualified: false`; the second run is recorded in 6.6 |
| CLOSE | Integrate and qualify the target | All required authoring and governing architecture gates pass, documentation matches observed behavior | Foundation deployed at `14ca30b78619`; live delivery and lifecycle qualification remain open under LC1–LC4. See [authoring governance](authoring-governance.md) for the verified scope |

The build also carried two consumer-stability findings the owner named: F02 (progression and assessment are the estate's; `0f4f32f`, `447149c`, merged `8265417`) and F03 (a structured outcome kept whole; `a36f8a1`, merged `bb14369`, with a follow-up on `ac-co` after the inspection showed the first pass did not close it), and the F08 boundary correction (merged `3432ecf`). See the [audit](consumer-stability-audit.md).

Dependency order: GOV, FD; then VF/EB; then RS/PR/RQ; then TR and CLOSE. Evidence-driven sequencing may overlap independent work but does not waive any gate.

### 8.1 Lifecycle closure

The [lifecycle decision](capability-authoring-lifecycle.md#4-open-connections-and-ownership) is authoritative for ownership and evidence. These are implementation obligations, not new claims of live estate availability. Verify current declarations/session first. Register and enforce the generic contracts before claiming each connection complete; preserve existing acceptance and expose missing coverage through the existing suite.

| ID | Work | Closure evidence | Status |
|---|---|---|---|
| LC1 | Connect OV3-produced documents/revision proposals to the same reviewed authoring path | Shared grammar and revision fidelity, including stale-target refusal | Consumer handoff built and controlled cases passing; live OV3 proposal qualification remains open |
| LC2 | Qualify generic authorized checker invocation through existing Host operations | Exact approved target/input executed, complete delivery and execution-associated verification | Generic declaration preparation and approval built; live delivery and execution pin qualification remain open |
| LC3 | Connect checked candidate, governed admission and rediscovery | Estate decision binds the checked artifacts to the admitted revision actually discovered | Open; integrated lifecycle proof not recorded |
| LC4 | Run a subsequent objective that reuses the admitted result | Two real cycles, traceable successful reuse, unchanged consumer artifact and Host surface, generic observations passing | Open; no two-cycle qualification record |

**Owner execution delegation, 2026-11-14.** After approving the corrected checker run, the owner directed: “Get me out of the middle. I already made my request to get this work done.” This authorizes the integrator to prepare, review and execute the checks, evidence reads, governed capability admission and reuse needed for LC1–LC4, and to validate and deploy the website work. Preserve a concrete declaration/payload approval record for each run under this delegated scope; do not ask again for routine steps it covers. The product’s explicit approval boundary, the fixed Host surface and every verification invariant remain in force. Architectural violations or unrelated consequential changes remain outside the delegation.

Dependency order for new work is section 8.2: consumer contracts and implementation, consumer qualification, faithful estate declaration, then autonomous LC1–LC4 qualification. Read-only estate discovery may inform bindings earlier; estate experimentation cannot become the source of the authoring workflow. The [proof specification](capability-authoring-lifecycle.md#5-proof-and-generic-enforcement) requires live evidence and controlled JSON cases. Local foundation availability remains independent of estate execution.

**Current discovery, 2026-11-14 at 23:05 UTC.** The installed CLI session answered `live` through `readSession` on `sfx-api-test.azurewebsites.net`. The complete authorized catalogue returned 840 rows (response digest `sha256:212a2d89d74f31f0e2e84328c00d15532a07d9b1e60b03fba4c9c709cfa5313a`). The established details and scenario reads resolved the feature and proof checkers at capability revisions `5253192` and `5253198`; their input contract revisions `126475` and `126478` both declare an `input` string. The draft checker resolved at capability revision `5253208`, input revision `126483`. `admit-capability-authority` (revision `3`) and `verify-admitted-capability-lifecycle` (revision `208`) also answered with declarations. Their presence is discovery evidence, not permission to admit a candidate or proof of successful execution. Production health reported build `2189f439b424`, with Azure Table and Blob readiness healthy.

**LC1 consumer implementation.** A document selected from an owned, completed, explicitly approved conversation run can be staged on the draft page. `workbench/authoring-proposal` retains the authenticated output digest, run/turn, selected JSON pointer, complete document and target revision/candidate digest. The page shows the document and construction diagnostics before a separate Apply post; application uses the same conditional edit and immutable revision path as human input. No proposal post admits a run. `observed/authoring-proposals` and JSON cases extend the existing crawl for unrelated documents, malformed/missing documents, intervening semantic edits and duplicate application. The existing HTTP crawl passes these five cases. Live OV3 handoff qualification remains open.

**LC2 consumer implementation.** The draft page offers the complete authorized catalogue and one generic invocation form. It resolves the selected root input contract through the existing catalogue/details/scenario reads, validates the complete input with the consumer evaluator and retains the reviewed schema bytes, revision and digests. The approval card shows the entire invocation; approval freshly resolves the declaration and refuses drift before the conditional admitting write. Duplicate approval admits nothing. The existing `admitRun` carries the selected target and exact declared input. No new Host operation or answer contract is introduced. Seven controlled cases cover unrelated targets, text and structured requests, declaration drift, invalid input, unauthorized targets, conflicting contract revisions and schema-digest mismatch. The observation also judges the actual serialized wire input against the declared schema using the independent reference. Direct outputs are retained whole and remain unverified; a nested CALL cannot supply the missing direct execution association.

**Live diagnostic, 2026-11-14 at 23:37 UTC.** One explicitly approved 761-byte request reached `analysis-capability-composition-feature` in run `e5ac7a0f-7e0d-fcc2-4818-c381a9bc398f`. It completed, but its result refused the request with `FEATURE_REQUEST_INVALID`. Output response digest: `sha256:144385cfc1ed15c66f32f133e72b0ad7035c943f175883f8a943f2c2019e37f0`. The 19 authenticated, digest-checked retained events (`sha256:5d00d46b6175cbbdf497e03ec49259bf00cb1d40e9c1ac596e0e47aa207c70d8`) expose the extra contract/payload envelope in the mechanic testimony input. This found a consumer delivery defect: the generic adapter must send the declared input itself, not impose OV3’s input wrapper on every declaration. The adapter and raw-wire observation were corrected. The run, retained run, graph and events were read; none establishes the executed contract revision or schema digest. This is diagnostic evidence, not successful checker or lifecycle qualification.

**Delegated live follow-through, 2026-11-15 UTC (2026-11-14 owner local date).** The corrected direct feature invocation completed in run `8596df3d-b3b2-a2d5-f634-d032ccf62dab`: the 683-byte admission body had digest `sha256:5d8b92325bbbee9e20e6028bd531452218af4902179e966c6f8b01be7694d67c`; the output response had digest `sha256:b39dd27975f8efac8c9efefb0090136b954272fad0542f6e6ef5891043276e3a`. Its feature result was `COMPOSED` with no diagnostics. Authenticated retained events (`sha256:548ed4dbc007aba7f8bddeed2a3fbd212161f3319632ef5353deee29cf946fdf`) name the feature graph and show the complete approved input in its mechanic testimony. The root scenario testimony instead names the resulting state as its input; it cannot be substituted for the ingress input.

The declared `read-estate-execution-revision` run `613d2496-8368-4b9d-ad56-e92a7d227a50` returned `REVISION_UNAVAILABLE` for that execution (response digest `sha256:d5acccc5fffcb6036a474ff582e13e38109524764b6e121e5ee57cd1b9e3a421`). Its `currentRevision` is not an executed revision. `read-estate-execution-provenance` run `b1eb6693-471c-fda7-a26f-24253a1df4ef` reports independent process delivery with classification `UNKNOWN`, not execution contract/profile pins. `read-run-cell-testimony` run `9b08ed9a-f1bc-495a-2aa2-b1225c17a6d1` returned `FAILED`: its deployed decoder could not start `node`. The website's established events reader did decode and digest-check those same 19 events, without inventing a replacement Host read. The declared trust-policy read also confirms that retained digests and returned outcomes alone do not confer verification or admission.

OV3 proposal run `34335bde-4842-bb24-7c0f-f276f315afae` and its prescribed continuation `5f4d1f07-2f9d-301a-e6ba-534195143c54` both returned `OBJECTIVE_ENTRY_SELECTION_UNQUALIFIED`, `NO_DISPATCH_EVIDENCE` and `NOT_FULFILLED`. Neither delivered an authoring document, so neither is counted as LC1. The consumer now explicitly supports either a JSON object or JSON-encoded text at the reviewed output pointer; malformed text is refused before staging. Seven proposal cases cover both representations through the same grammar, conditional apply and immutable provenance path.

The complete authorized catalogue was reread and still contained 840 entries at the same digest. `read-harness-authoring-state` run `f098a829-47c5-9f9f-6017-43497c08c4d4` returned the admitted `capability-from-dsl` registration, payload schema, installer and verification route (response digest `sha256:f2d423d305badc35ee6c7b96ed16f888220f2c721a26b8be61bdc7933b30d5c5`). This establishes a declared governed path, not a candidate's admission. The dedicated draft author was exercised and its returned diagnostics followed; no permanent capability admission or two-cycle reuse is claimed. LC1–LC4 remain open wherever the live evidence above fails their governing requirements. Approval is no longer the obstacle.

**Large and expanding delivery.** Two initial requests with eight inquiries returned `FEATURE_INQUIRIES_INVALID`; the checker requires exactly three. Corrected requests of 4,138 and 20,471 UTF-8 bytes completed in runs `28f03189-7c40-2cc0-fa1c-aab78e3a952e` and `6c297ce5-b582-18b4-d76f-90ceed048c0f`, both `COMPOSED` with no diagnostics. Output response digests: `sha256:ebf678ba2cf9c5a86444192f9622b68aa839f0bf886980840536dcb69c5e6574` and `sha256:ea9da63675b7bd014fc0f0e8b47a9b553b6b55d44c22a90f983e85d895c0d41e`. Their authenticated traces retain input references rather than complete input bytes. The references match the submitted root-input JSON digests and byte lengths, but `read-retained-artifact` runs `39488326-5e9a-baf0-f5b0-49fb1453eedd` and `8a2cc185-00f2-7a31-eec8-2d08325f997f` both returned `NOT_FOUND`. Complete authorized reference retrieval and execution-pinned verification therefore remain unqualified. Nine controlled invocation cases now enforce full wire delivery, including large and expanding projections, independently of these live limitations.

<a id="82-consumer-owned-flight-foundation"></a>

### 8.2 Shared flight foundation and generic consumer DR

**Implementation scope, owner clarification 2026-11-15:** deliver the smallest deterministic contract-driven composition change by reusing existing mechanisms. The current task has a ten-minute total timebox, including verification. AF1–AF6 describe product obligations, not permission to build new defensive layers or subsystems. In particular, reuse existing state/recovery/execution mechanisms for AF2; AF6 capacity work is outside this composition task. Preserve all acceptance and report unfinished work honestly. The [scope rule](authoring-flight-foundation.md#implementation-scope-the-smallest-composition-invariant) governs this plan.

**Owner decision, 2026-11-14.** The authoring process, including flight-plan composition, is a critical product invariant. The [governing decision](authoring-flight-foundation.md) defines the plan model, stage structure, inference boundaries, durable execution and change protection. This is required scope, not an optional later enhancement. LC0 is open until the foundation and its estate declaration are qualified; LC1–LC4 must run through it to establish completion.

| ID | Deliverable and responsible owner | Acceptance evidence | Status |
|---|---|---|---|
| AF1 | Consumer contract owner: versioned request, foundation release, recipe/profile compatibility, plan, transition, evidence and observation contracts | Registered schemas encode the minimum; the existing generic driver measures it; JSON cases expose absent or defective behavior without weakening the five existing findings | Open; this revision documents requirements only |
| AF2 | Shared foundation maintainer: generic deterministic flight composition; integrate existing control, headless entry, durable state and recovery | Same pinned semantic inputs yield the same plan; typed bindings, authorization, candidate lineage, declared transitions and safe resumption hold across unrelated cases | Open; editor/candidate construction is not this deliverable |
| AF3 | Consumer qualifier: independent adversarial observations | Mutable estate declarations cannot alter control/acceptance; local authoring survives outage; proof and result completeness, duplicate/concurrent effects and tenant isolation are measured through the shared suite | Open; historical passing counts do not qualify it |
| AF4 | Estate integrator: bind the exact qualified shared foundation through established mechanisms | Release/source/contract identity, admitted executable binding and actual execution association agree; no separately maintained estate workflow fork | Open; remote experiments are supporting evidence only |
| AF5 | OV3 integrator: autonomous authoring and subsequent reuse, including requested outcome-view publication | Two live cycles with fixed consumer/Host artifacts; complete inference/proof/admission/discovery/result evidence; no frontier model, manual SQL or external local operator in the normal path | Open; successful direct invocation alone is insufficient |
| AF6 | Product operations: qualified deployment and capacity strategy | Explicit workload/SLO evidence for concurrency, restart, isolation, queues/backpressure and complete delivery; GCP/AWS/Azure remain provider variation | Open; no million-user capacity claim is established |

The 2026-11-15 owner clarification makes OV3/estate primary and the consumer DR only. Qualification of changed contracts and mechanisms precedes reliance on a new binding; it does not require normal operation to pass through the consumer. AF4 precedes closure of AF5. AF6 establishes the actual supported operating scale and cannot be inferred from one flight. Use shared consumer mechanisms and existing estate capabilities. Do not implement another workflow language, per-capability runner or cloud-specific authoring foundation.

The generic qualification corpus must include changed foundation/recipe/executor revisions; attempts to omit proof or weaken schemas; model refusal/malformed output; candidate revision after review; nested and large typed delivery; missing artifact retrieval; duplicate or concurrent resume; uncertain effects; foreign evidence; complete result return; and routine operation without frontier assistance. Requirements are schema data; observers independently collect facts. Missing implementation keeps its acceptance red once the observations are executable. Until then, record the missing enforcement explicitly.

Actual execution/provider metadata must prove the pinned binding; a self-reported digest is insufficient. Preserve existing acceptance, all historical evidence and the fixed Host surface. Frontier assistance may help repair a demonstrated foundation defect through shared contracts and a versioned release; it cannot become an implicit normal workflow step.

## 9. Checks

Use the existing generator, schema version gate, TypeScript check, generic source/observed suites and whitespace check. No test class, bespoke guard or capability-specific unit test is added. Missing observations fail. Valid schema examples are not fake proof of implementation conformance.

The driver continues existing approval and ownership assertions. New acceptance conditions live in JSON Schema. Fixing a recorder must not relax a rule. Every correction in section 2.3 is registered in [testing](testing.md). Existing security coverage work remains separate; this revision does not claim new G3/G7/G11/G12 coverage or make it the mechanism for architectural acceptance.

## 10. The estate as variability

A missing definition leaves local editing operational and remote assessment unresolved. A new definition changes future explicitly selected forms and assessments, not old requests or verdicts. A permissive result schema cannot lower the consumer floor. A disappeared contract cannot make old evidence current. A changed profile ID or revision cannot inherit fulfilled obligations. A forwarding failure is a delivery failure, not a defect in the candidate.

There are no new Host API requests in this plan. Where existing metadata cannot prove execution association, report that evidence gap explicitly. Local foundation completion is consumer-owned; end-to-end execution qualification must still be demonstrated on the existing external boundary.

## 11. Build discipline

Keep generic mechanisms independent of variable policy and producer identities. Make schema changes and boundary registrations concrete before runtime changes. Land one shared mechanism with unrelated case documents. Recompute observations after changes; do not replace them with author-supplied zero counters or a source search alone.

## 12. Risks and decisions

Resource bounds are legitimate governance, not permission for silent loss or an uncheckable accepted domain. External unavailability is legitimate uncertainty, not verified evidence. Supported grammar may evolve through a deliberate versioned foundation change, never a producer-specific exception. Transport qualification requires real evidence even when all loopback observations pass.

## 13. Governing-document reconciliation

This revision updates the assessment, architecture, consumer stability contract, testing record and authoring governance together. Historical port and test records remain historical; their completion implications are explicitly superseded. No live qualification, deployment, commit or push follows merely from editing this plan.

## 14. Decision log

| Date | Entry |
|---|---|
| 2026-11-14 | Draft 5 records the critical consumer-owned authoring-flight foundation: composition/control implemented and qualified in the consumer first, then declared for autonomous OV3 operation. Adds LC0, AF1–AF6 and C13; fixes the ambiguity in domain-workflow ownership; requires normal operation without a frontier model. Defines plan contents, inference boundaries, recovery, outcome-view publication and generic contract qualification. Documentation only: new executable contracts/observations and runtime qualification remain open |
| 2026-11-14 | Draft 1 captured the port's red gaps and measurement defects, but depended on four estate requests and producer-specific request rendering |
| 2026-11-14 | Draft 2 moved authoring ownership to the consumer, replaced bespoke rendering with declared projection and withdrew U40–U43 |
| 2026-11-14 | Draft 3 resolves all five review findings: consistent consumer ownership, consumer minimum plus execution-pinned schemas, explicit unverified states, candidate-scoped profile assessments, and measured complete transport. Governance enforcement is implemented; production conformance remains open |
| 2026-11-14 | The build, on `authoring-conformance`: stages FD, VF, EB, RS, PR, RQ and TR built and merged by track, with the F02, F03 and F08 work. The inspection corrected the build: the first outcome-retention pass left F03 open (an API-valid 59,714-byte outcome past 2,000 members was omitted); the program-decision checker could be satisfied by diagnostic fields alone (every claim is now bound to one delivered decision record); profile checks never resolved (the record is matched by its run); the evaluator adapted from Ajv and its dependencies was discarded because it made the comparison non-independent, and the consumer's own evaluator was written from the specification, with the owner's contract-driven qualification and the reference moved to `@hyperjump/json-schema` (owner-approved). Transport release qualification is evidence-driven: the first live run recorded `qualified: false` (6.6). No deployment, push or claim of full conformance |
