# Capability authoring conformance: build plan

**Status:** proposal, draft 1, 2026-11-14. Nothing in it is built. **Owner:** Sidney Jones. **Source:** the [authoring governance record](authoring-governance.md) (2026-11-14), which registered four red observed contracts over the authoring port and left production unchanged. **Extends:** the [capability authoring port assessment](capability-authoring-port-assessment.md) and its as-built record.
**Rules:** the [README architecture rules](../README.md#architecture-rules), [architecture.md](architecture.md), H1–H12 ([sfx-api-integration-plan.md](sfx-api-integration-plan.md)), W1–W9 ([workbench-plan.md](workbench-plan.md)), X1–X11 ([gcp-integration-plan.md](gcp-integration-plan.md)), W10 and V1–V9 ([outcome-views-plan.md](outcome-views-plan.md)) and C01–C12 ([consumer-stability-contract.md](consumer-stability-contract.md)). This plan keeps them. [Section 4.3](#43-statements-this-plan-changes) lists every statement it changes, with the choice that makes the change and the contract version that carries it. It was written against `main` at `70ed3b9` plus the governance work, which is still uncommitted in the working tree. Testing policy: [testing.md](testing.md).

**How to read it.** Section 2 is the evidence, including five findings the review did not have. Sections 5 and 6 are the design. Sections 8 to 11 are the build. Section 4.3 and section 12 are what asking for this plan to be built decides.

## 1. Goal

> The authoring foundation must support the accepted document domain through generic contracts. A prose objective's size, a consumer keyword allowlist, a profile label, or a passing fake response cannot redefine that domain. (The governance record.)

The review exposed five gaps. Each is held by an observed contract that is red today.

| Gap, as the review states it | Red contract | Fix | Sections |
|---|---|---|---|
| Consumer restrictions mask schema validation | `observed/authoring-validation` v2 | The declared-schema evaluator implements Draft 2020-12 completely | 6.1 |
| Incorrect call/result binding | `observed/authoring-evidence` v2 | Evidence binds to the run's final call only | 6.2 |
| Incompatible producer requests | `observed/authoring-contract-fidelity` v1 (request) | A check's request gets its own contract, in the producer's member names | 6.3 |
| Missing fidelity evidence | `observed/authoring-contract-fidelity` v1 (result) | A result that violates its declared contract is never drawn as about the candidate | 6.4 |
| Missing profile obligations | `observed/authoring-contract-fidelity` v1 (profile) | The profile is resolved by the estate through an approved check, and shown with its provenance | 6.5 |
| Accepted drafts blocked by objective-size limits | `observed/authoring-transport` v1 | The request travels as the admission's typed payload, not in its prose | 6.6 |

**Done when** the four contracts above pass in `node --test test` with no skip, no expected-failure wrapper and no case allowlist, every measurement change of section 6.7 is registered in [testing.md](testing.md), and the suite's remaining failures are exactly the six that predate this work (2.1). Passing in the crawl proves the consumer's half against a fake estate. Live conformance also needs the estate units of [section 10](#10-upstream-requests) and a first real run, and this plan does not claim either.

**What this plan is not.** It does not migrate audit F08's advisory read, so `observed/authoring-independence` stays red until that separate work. It does not touch the three consumer-stability reds. It asks nothing of sfx-api: every route it uses is one of the fourteen established operations. It adds no test class, no per-case assertion and no runtime dependency.

## 2. Where this starts from

### 2.1 The suite today

Reproduced on 2026-11-14 with `node --test test`: **459 tests, 449 passing, 10 failing, zero skipped**, as the governance record states.

| Failing | Owner of the fix |
|---|---|
| `observed/authoring-validation` v2, `observed/authoring-evidence` v2, `observed/authoring-contract-fidelity` v1, `observed/authoring-transport` v1 | **This plan** |
| `observed/authoring-independence` v1 (one unknown operation: the advisory read) | Audit F08's migration |
| `architecture/sfx-api-boundary` v1, twice (the permitted surface in the source suite, the exercised surface in the observed suite) | The consumer-stability refactor |
| `observed/consumer-outcome-continuity` v1, `observed/consumer-program-authority` v1 | The consumer-stability refactor |
| The observed suite's parent test | Clears with its last child |

**Never deployed.** `origin/main` is at `70ed3b9`, but all five CI runs since `fbd2d8f` (2026-11-14 13:20Z) concluded in failure; in the first and the latest, checked job by job, the test step failed and the deploy job was skipped. The authoring port has therefore not reached production, which holds no document in `authoring-drafts` or `authoring-revisions`. Stored-contract changes below are still made additively (X10), so nothing depends on this staying true.

### 2.2 What each red observation says, and why

| Observation | Violation as reported | Root cause |
|---|---|---|
| Validation: `clinic-referral-triage` (2 cases), `standard-schema-vocabulary` (2 cases) | The reference validator returns a verdict; the consumer stores `unsupported` and `unvalidated` | [authoring.js:181-185](../src/lib/authoring.js#L181-L185) stops at the vocabulary contract, which refuses `format`, `$id`, `$schema` beside other keywords, and `unevaluatedProperties` ([vocabulary.schema.json](../contracts/workbench/authoring/vocabulary.schema.json) `$comment`) |
| Evidence: `repeated-checker-calls` | Drawn `bound`; the final call received another request | [authoring.js:328-335](../src/lib/authoring.js#L328-L335) searches every call for a matching text, then attaches `invocationResult`, which is the last call's result |
| Fidelity, request: `cold-chain-consignment` | The proof request fails the source-qualified contract | [authoring.js:301](../src/lib/authoring.js#L301) forwards the grammar's nested `expect: {path, equals}`. The producer reads flat `expectPath` and `expectEquals` |
| Fidelity, result: `supplier-invoice-reconciliation` (twice: bound, then stale) | A `COMPOSED` row with `fidelity: []` is kept and drawn as the estate's answer about the candidate | Nothing holds a result to any contract: [authoring.js:400-411](../src/server/workbench/authoring.js#L400-L411) keeps it verbatim |
| Fidelity, profile: `clinic-referral-triage` | The view has no `profileVerification` | The profile is a bare id ([authoring-defs](../contracts/workbench/authoring-defs.schema.json) `profile`); nothing resolves it |
| Transport: `artifact-beyond-objective` | The mechanic check is not offered | [authoring-admin.js:167](../src/server/workbench/authoring-admin.js#L167) and [authoring.js:322](../src/server/workbench/authoring.js#L322) refuse a request whose objective passes `limits.objectiveMaxChars` (4,000) |

### 2.3 What the research found beyond the review

Each finding was verified against code, the cited platform revision or a recorded estate reading. The first changes how the gates can be met, so it comes first.

**F-A. Three of the six measurements cannot pass through a production change alone.** The rule each one states is right. The measurement, as written, is not satisfiable by any consumer.

| Measurement | Why no production change satisfies it | How verified |
|---|---|---|
| Evidence, `repeated-checker-calls` | With the binding fixed, the stored binding becomes `other-input`, and the contract then requires two request digests. The driver records the first call's text as "received" ([workbench-author.js:93](../test/helpers/workbench-author.js#L93)), so only one digest exists | Scratch copy of the repository: the fix alone leaves `requestDigests must NOT have fewer than 2 items`; with the driver recording the final call's text, the contract passes |
| Fidelity, request, `cold-chain-consignment` | The contract requires `expectPath` and `expectEquals` on every case. The fixture's third case has no expectation at all, and the consumer may not invent one | Scratch copy: with the request flattened, the errors are `/proof/cases/2 must have required property 'expectPath'` and `'expectEquals'`; with an expectation added to that case, the request conforms |
| Fidelity, result, `supplier-invoice-reconciliation` | The fixture scripts the estate to answer `fidelity: []`, expects `bound`, and requires the kept result to hold a non-empty `fidelity`. A consumer can keep the answer or refuse it; it cannot make the estate's answer conform | By reading [the case](../test/fixtures/authoring-cases/supplier-invoice-reconciliation.json) against [workbench-author.js:224-227](../test/helpers/workbench-author.js#L224-L227) |
| Fidelity, profile, `clinic-referral-triage` | The requirement is read from the page straight after import ([workbench-author.js:295-299](../test/helpers/workbench-author.js#L295-L299)) and requires `evidence.runId`. No run can exist then: only an approval admits one (W1), and opening a page admits nothing (X2) | By reading the driver against the contract's `required` |

Section 6.7 corrects each measurement without weakening its rule, and says why.

**F-B. The mechanic request matches no producer either.** The review qualified the proof request only. At the cited revision the mechanic component reads `{capabilityId, outcome: {contractId, discriminator?, successVariant?}, mechanic: {procedureName?, source?, from?}}` (`mechanic.mjs:1-3`; `capabilities.json:90` closes the top level and requires `outcome`). The website sends `{capabilityId, profile, mechanic}` ([authoring.js:300](../src/lib/authoring.js#L300)): `outcome` is missing, so the producer answers `MECHANIC_OUTCOME_CONTRACT_REQUIRED`, and `profile`, `language`, `provider` and `references` are members it never reads. The feature and contracts requests do match their producers (`feature.mjs:2`, `contracts.mjs:2-3`).

**F-C. The fixtures answer the mechanic check with a clone result.** Clone is a different component: its request is `{sourceCapabilityId, targetCapabilityId, procedureName?, proof}` and its fidelity is about a copy's equivalence to its source. The qualification shape `rows[].fidelity` is a target, not a source reading: the source puts fidelity at `clone.fidelity`, with entries `{n, altitude, verdict, targetDigest}`, and when nothing was compared the member is absent, not an empty array (`clone.mjs:90-109, 120-121`; the weakness is recorded in the components' `README.md:35-36`).

**F-D. No profile exists as data in the estate source.** `sql-procedure-capability-scaffold.v1` is a constant (`scaffold-ports.mjs:4`). It has no revision, no digest and no declared obligations. Its restrictions are code: exactly three inquiries (`feature.mjs:52`), at most twenty cases (`proof.mjs:46`), scalar expectations (`proof.mjs:50-54`). There is nothing the website could resolve today, by any route.

**F-E. OV3's declared input already takes a typed payload, and states no bound on the objective.** The recorded reading of 2026-11-13 ([compose-evidence-2026-11-13.json](records/compose-evidence-2026-11-13.json), item EV6, read through `readCircuitScenario`) gives `objective-pursuit-request.v1` as: `objective` (string, no `maxLength`), `principalId`, `conversationId` (at most 64), `contractId` (string) and `payload` (object), none required, open. The website already admits OV3 under this contract for continuations ([runs.js:98-110](../src/sfx-api/runs.js#L98-L110)). The 8,000-character bound on an objective is the website's own definition, and 4,000 is its policy.

**F-F. The request a check sends has no contract.** It is the one authoring value that leaves the website for the estate, and the boundary register has no entry for it. That is how a wrong shape reached the estate's door unnoticed.

**F-G. A structured call never binds.** The binder reads a call's request as `input.input` or `input.payload.input`, a string ([authoring.js:323-327](../src/lib/authoring.js#L323-L327)). The estate's own composition capabilities declare structured requests (`capabilities.json`), and OV3's recorded output shows calls as `input: {contractId, payload: {…}}`. Such a call would be read as no call at all.

**F-H. The reference validator's behaviour, measured.** The measurer's Ajv (Draft 2020-12, `strict: false`) was probed on what the vocabulary contract excludes:

| Declared schema uses | Reference |
|---|---|
| `format` (any name), `contentEncoding`, `contentMediaType`, a keyword it does not know | Compiles; the keyword is not asserted |
| `$schema` (2020-12), `$id`, `$anchor`, `$dynamicRef` and `$dynamicAnchor`, a `$ref` to an embedded `$id` | Compiles and resolves |
| `unevaluatedProperties`, `unevaluatedItems` (through `allOf`, `if`/`then`, `dependentSchemas`, `prefixItems`) | Asserted |
| Draft-07 `definitions` behind a pointer `$ref`; draft-07 `dependencies` | Resolved; `dependencies` is asserted |
| A `$ref` outside the document, another dialect's `$schema`, a pattern that is no regular expression, a keyword with a value of the wrong shape, a root that is neither object nor boolean | Does not compile |

### 2.4 Who owns what

| Owner | In this plan |
|---|---|
| Consumer (this repository) | The evaluator, the binding rule, the request contract, holding a result to its declared contract, showing a resolved profile with its provenance, carrying a request intact, and honest display of what is unavailable |
| Established Host API | Nothing changes. `admitRun`, `readRunOutput` and `readCircuitScenario` are used as established |
| Estate | Whether OV3 hands a payload to the capability it calls, what a composition success must carry, profiles as declared records, and input contracts that state what the checkers require ([section 10](#10-upstream-requests)) |

## 3. The model

A check, after this plan, from the person's click to the page:

1. **Render.** The concern's request is rendered from the kept document into the form `workbench/authoring-request` states, and validated against that contract. Its text is canonical JSON; its digest is over those exact bytes.
2. **Propose.** A turn is proposed in the person's conversation. Its objective is a short instruction naming the concern and the request's digest. The request itself rides on the turn as an attachment. Nothing is admitted.
3. **Approve.** The conversation shows the instruction and the attachment (its contract, digest, size and text). The person approves exactly that (W1). One admission follows (W2), under OV3's declared `objective-pursuit-request.v1`, with the attachment as its typed payload.
4. **Read.** Once the run ends, its output is read once through `readRunOutput` with the person's bearer.
5. **Bind.** The output's final call is the only call considered. It bound the candidate if it received exactly the request, as text or as a structured payload whose canonical form is that text, and the output carries that capability's own result.
6. **Hold.** The result is held to the contract the estate declares for it, read through `readCircuitScenario`, and evaluated by the same evaluator that judges declared schemas.
7. **Draw.** Bound, stale, unbound, incomplete, nonconforming, ended or unavailable. Only bound evidence of a conforming result is drawn as about the candidate as it stands.

A profile is resolved the same way: it is a fifth concern a person can ask about, and what the page shows of a profile is what a bound, conforming answer said, with the run and digest it came from.

## 4. The architecture it holds to

### 4.1 Rings

| Element | Ring | Why |
|---|---|---|
| The evaluator ([json-schema.js](../src/lib/json-schema.js)), the binding rule and request rendering ([authoring.js](../src/lib/authoring.js)) | 0 | The same mechanism for every draft; no policy import (G1): keywords and bounds are injected |
| `workbench/authoring/vocabulary` v2, `workbench/authoring-request` v1, `workbench/authoring-defs` v2 and the contracts that reference it | 1 | The dialect, the request form and the evidence states are schema constraints |
| `policy/workbench` v8 `authoring.requestMaxBytes` | 1 (pinned), 2 (value) | A bound is policy, never a literal in code |
| Case documents under `test/fixtures/authoring-cases/` | 2 | Variation is data; adding a case is a JSON file |
| Profiles, checker identities, result contracts | Estate | They reach the website as answers and declarations, never as consumer code |

### 4.2 The invariants, as constraints

| Id | Invariant | From | Carried by |
|---|---|---|---|
| AC1 | A declared schema the dialect accepts is evaluated completely. No keyword list of the consumer's can turn a verdict into "unvalidated" | Governance row 6; P01 | `observed/authoring-validation` v2; `workbench/authoring/vocabulary` v2 |
| AC2 | A keyword the dialect does not assert is kept, named on the page and never counted as satisfied | P01 "never silently ignored" | `authoring-defs` v2 `candidate.notAsserted` |
| AC3 | A result belongs to the final call. Evidence is about the candidate only when that call received exactly the candidate's request | Governance row 3 | `observed/authoring-evidence` v2; `authoring-defs` v2 `binding` |
| AC4 | No request leaves the website in a shape its contract does not state | Governance row 1; contracts are mandatory | `workbench/authoring-request` v1, enforced before a turn is proposed |
| AC5 | A result that violates the contract declared for it is never drawn as about the candidate | Governance row 4; P02 | `authoring-defs` v2 `evidenceState: nonconforming`; `observed/authoring-contract-fidelity` v2 |
| AC6 | What the page says of a profile comes only from the estate's answer to a run the person approved, with that run and its output digest | Governance row 5; P03 | `workbench/author-view` v2 `profileVerification`; fidelity v2 origin facts |
| AC7 | Every check of an accepted document is offered and proposed, and the admitted request is byte for byte the rendered one | Governance row 2 | `observed/authoring-transport` v2; `policy/workbench` v8 |
| AC8 | The consumer names no capability, profile or business subject, and uses no operation outside the established fourteen | C08; H1 | `observed/authoring-independence` (its rules unchanged) |

### 4.3 Statements this plan changes

Each is listed with what it becomes. Everything else in the cited documents stands as written.

| Stated today | Where | Becomes | By | Carried by |
|---|---|---|---|---|
| Evidence is bound when the estate's record shows "its call received exactly that request text" | Architecture 3 (authoring foundation); `authoring-defs` v1 `binding` | The run's final call, and only it | AD2 | `authoring-defs` v2 |
| A declared schema is "held to the supported vocabulary's contract", and one outside it is `unsupported` with its cases `unvalidated` | Architecture 7.5 and the Ring 0 classification; `vocabulary` v1 | The vocabulary is all of Draft 2020-12. `unsupported` remains only for a schema that declares another dialect | AD1 | `vocabulary` v2; `authoring-defs` v2 |
| "A check carries its request inside OV3's objective", and a larger one is refused (`check-too-large`) | Assessment, as built; `author-view` v1 `fits` | The request is the admission's typed payload. Every request of an accepted document fits its bound, so the refusal and its notice are removed | AD6 | `external/sfx-api/admission` v3; `workbench/conversation` v6; `policy/workbench` v8 |
| The person "approves exactly that text" (the objective) | W1; CD9 | They approve the instruction and the attachment, both shown | AD6 | `workbench/view` v7 |
| A check's request is "a capability id and that concern's part" of the document | `authoring.js` `requestOf`; `authoring-defs` `checkConcern` | The form `workbench/authoring-request` states. A mechanic check carries the outcome contract and the source, and the page names the members it does not carry | AD3, AD4 | `workbench/authoring-request` v1 |
| "A clone-shaped answer with empty fidelity documents is drawn as the estate's answer about this candidate, verbatim, and nothing more" | Assessment, P02 as built | Drawn `nonconforming` when the estate's declared result contract requires what it lacks | AD5 | `authoring-defs` v2 |
| "A profile's required obligations are not known to the consumer, and nothing here claims them" | Assessment, unresolved gaps | Known only as the estate's bound answer, shown with its run and digest. Still no member for readiness, admission or equivalence | AD7 | `author-view` v2 |
| The check concerns are feature, contracts, mechanic and proof | `authoring-defs` v1 `checkConcern` | `profile` joins | AD7 | `authoring-defs` v2 |
| `errors` is empty for every boundary | `observed/authoring-contract-fidelity` v1 | For the request and profile boundaries, unchanged. For the result boundary: empty, or the check is not drawn `bound` or `stale` | AD5 | Fidelity v2 |
| Naming the `author-*` posts in G3, G7, G11 and G12 "is a guard extension that rule 5 reserves for the owner's approval" | testing.md rule 4; assessment | Named by this plan ([section 9](#9-checks)), so approved with it under architecture 7.6 | AD9 | The guard register |

**Kept on purpose.** Approval first and one admission per approval (W1, W2). Opening a page reads and never admits (X2). A draft is its owner's (W6). Stored drafts stay readable: every stored-contract change is additive (X10). The grammar stays closed: a pasted receipt is still refused with its pointer (P03). Digest domains stay named and are never compared across (P04). The image gains no runtime dependency: the evaluator stays the website's own code, and Ajv stays the independent reference in the measurer. A result past `authoring.evidenceMaxBytes` is still kept by digest and drawn incomplete, never cut.

## 5. Design choices

| Id | Choice | Why |
|---|---|---|
| AD1 | The evaluator implements Draft 2020-12 completely, and follows the reference validator where the two could differ (2.3 F-H, including its treatment of draft-07 `dependencies`) | The observation makes the reference the authority. An evaluator of the website's own keeps the measurement independent; shipping Ajv would compare it with itself and add a runtime dependency |
| AD2 | Evidence binds to the output's final call | `invocationResult` is the last call's whole outcome (`output.schema.json` `$comment`; [service.js:394](../src/server/workbench/service.js#L394)) |
| AD3 | The request has one website-owned contract, `workbench/authoring-request` v1, whose members are the producer's where a source-qualified producer exists | One form per grammar version keeps the consumer free of profile and capability branches (AC8). A profile whose checker wants another shape is the estate's to adapt |
| AD4 | A check is never withheld for a profile restriction. A request the producer would refuse is still sent, and the estate's refusal is the evidence | `authoring-defs`: "Profile restrictions … are not grammar rules: the estate's check of a profile answers them". Withholding would also break AC7 |
| AD5 | A result is held to the contract the estate declares for the capability that answered, read through the established scenario read and evaluated by the generic evaluator. When no contract can be read, the page says so and makes no conformance claim | The rule must not be a list of capabilities in the consumer. It then enforces whatever the estate declares, including P02 once the estate declares it (U41) |
| AD6 | The request rides as the typed payload of `objective-pursuit-request.v1` (`contractId` and `payload`), for every check, large or small | Recorded estate evidence (F-E). One path to qualify instead of two. It also removes an agent copying kilobytes of text out of prose, which is the least reliable step in today's design |
| AD7 | The profile is resolved by asking: a fifth check concern, proposed, approved, bound and held like the others | W1 and X2 leave no other route to an estate answer, and the gate's own `evidence: {runId, outputDigest}` describes a run |
| AD8 | Every stored-contract change is additive | X10; `documents.js` returns no document that violates its collection's one contract version |
| AD9 | This plan names the guard extensions for the drafts' posts | Architecture 7.6: a guard extension a requested plan names is approved with that plan. It closes the gap the governance record leaves open |
| AD10 | Fixture corrections change what a case measures, never what its contract accepts, and each is registered in testing.md with its reason | The governance record: "A fixture selects a contract and supplies variation; it cannot redefine the acceptance rule" |

## 6. Target design

### 6.1 Validation fidelity

**Contract.** `workbench/authoring/vocabulary` v2 states the whole dialect: every Draft 2020-12 keyword with the value shape its meta-schema gives it, `$schema` pinned to the 2020-12 URI, and other members allowed. Its `properties` remain the one list of keywords the evaluator asserts; the server still hands that list in ([authoring.js:43](../src/server/workbench/authoring.js#L43)).

**Evaluator** ([json-schema.js](../src/lib/json-schema.js)), still self-contained, still run in a vm context under `authoring.evaluationMs`:

1. An index pass over the schema's resources: each `$id` resolved against its base, each `$anchor` and `$dynamicAnchor`.
2. `$ref` resolved as a URI reference: a JSON pointer, a plain-name anchor or an embedded resource. A target outside the document is a problem of the schema (`invalid`), as the reference refuses it.
3. `$dynamicRef` through the dynamic scope: the outermost resource entered that declares the anchor, else as a `$ref`.
4. Annotation results. Evaluation returns, beside the verdict, the property names and item indexes it evaluated. `unevaluatedProperties` and `unevaluatedItems` apply after the in-place applicators (`allOf`, `anyOf`, `oneOf`, `if`/`then`/`else`, `$ref`, `$dynamicRef`, `dependentSchemas`). A subschema that fails contributes none, and every `anyOf` branch is evaluated.
5. `dependencies` asserted as the reference does. `format`, the `content*` keywords and any keyword outside the contract's list are not asserted, and are returned as `notAsserted: [{pointer, keyword}]`.
6. The "keyword outside the supported vocabulary" refusal is removed. Time and depth bounds stay: past them the cases are `unavailable`.

**Construction** ([authoring.js](../src/lib/authoring.js) `judgeSchema`). A schema with another `$schema` is `unsupported`. Any other refusal by the vocabulary contract is a keyword used wrongly: `invalid`, with its pointer and keyword. Otherwise the schema is evaluated. The candidate gains `notAsserted` (schema, pointer, keyword), which is not a diagnostic: a schema with `format` no longer makes a candidate incomplete, and the page lists the keyword under "Kept, not asserted".

**Cases.** New case documents carry the matrix of 2.3 F-H, each with expected verdicts: identity and anchors; dynamic references; unevaluated properties and items through each applicator; annotations (`format`, `content*`, an unknown keyword); the draft-07 spellings; and the schemas that do not compile.

### 6.2 Evidence binding

**Rule** ([authoring.js](../src/lib/authoring.js) `bindingOf`). Take the output's `CALL` turns in order. None: `no-call`. Otherwise only the last is considered:

| The final call | Binding |
|---|---|
| Carries no readable request | `no-call` |
| Received another request | `other-input`, with that call's capability and digest |
| Received the request, and `invocationResult.executionTarget` is that capability with an object result | `exact` |
| Received the request, without such a result | `no-result` |

**A call's request** is its `input.input` or `input.payload.input` when that is a string (compared as text), and otherwise its `input.payload` when that is an object (compared by its canonical-json.v1 text). The request text is itself canonical JSON, so one comparison serves both (F-G).

`authoring-defs` v2 restates the `binding` members for the final call. The final-call rule was verified in a scratch copy: with it and the driver correction of 6.7, `observed/authoring-evidence` v2 passes and determinism and revisions stay green. The structured comparison was not part of that run.

### 6.3 Request contracts

**`workbench/authoring-request` v1**, a runtime-validated contract and a new register entry (server to estate), closed at every level, one form per concern:

| Concern | Form | Source at `1b56b2a` |
|---|---|---|
| feature | `{capabilityId, feature: {intent, outcome, inquiries, given, when, then}}` | `feature.mjs:2`. Unchanged |
| contracts | `{capabilityId, contracts: {input, output, variants}}` | `contracts.mjs:2-3`. Unchanged |
| proof | `{capabilityId, inputContract, proof: {cases: [{name, input, expectPath?, expectEquals?}]}}` | `proof.mjs:11-24`. `expect.path` and `expect.equals` are written as the two flat members; a case without an expectation carries neither |
| mechanic | `{capabilityId, outcome: {contractId, discriminator?, successVariant?}, mechanic: {source?}}` | `mechanic.mjs:1-3`. `outcome` is the output contract's id, the candidate's derived discriminator and the first success variant; `source` is the artifact's exact text |
| profile | `{profile: {id}}` | No source producer exists (F-D); the form is the website's, asked of the estate in U42 |

Members absent from the document stay absent: the contract fixes names and types, not completeness, which the estate judges (AD4). `requestOf` renders to the contract, and the server validates the rendering with the generated validator before it proposes a turn. A rendering that fails is a server defect: nothing is proposed and it is logged without the document's words (W9).

**What a mechanic check does not carry.** The page states it beside the request: the profile, language, provider and references are not part of this check. The profile has its own concern (6.5).

**Qualification.** `observed/authoring-contract-fidelity` v2 adds `featureRequest`, `contractsRequest` and `mechanicRequest` beside `proofRequest`, each a snapshot of the cited source with its provenance, so the defect class of F-B cannot return for any concern. One case selects each.

### 6.4 Result conformance

When evidence is kept ([authoring.js](../src/server/workbench/authoring.js) `evidenceFor`), an `exact` result is held to its declared contract, once:

1. Read the scenario of the capability that answered (`evidence.target`) through `readScenario` ([estate.js:93](../src/sfx-api/estate.js#L93)), with the person's bearer.
2. Find the contract item whose identity is the result's own `contractId`, and read its body (`detailId`).
3. Evaluate the result against that body with the evaluator of 6.1, under the same time bound.

The evidence keeps `conformance: {state: conforms | violates | unavailable, contractId?, errors?}`. `violates` draws the check `nonconforming`: the answer is shown verbatim with the places it fails, and it is never bound or stale. `unavailable` (no such capability or contract readable, or the bound passed) draws as today, and the page says the result was not held to a declared contract. Both reads are observations (X2), made with the person's own session (W3), and the service is handed `readScenario`; it does not import the client (G1).

This does not close P02 by itself. The estate's declared clone result contract today requires only `contractId` and `status` (`capabilities.json`), so a success without fidelity conforms to it. The consumer enforces what the estate declares; U41 asks the estate to declare it.

### 6.5 Profile resolution

`profile` becomes a check concern. Asking, approving, reading and binding are those of any check. A bound, conforming answer is read through `workbench/authoring-profile-resolution` v1, the website's statement of the members it reads: `{profile: {id, revision, digest}, obligations: [{id, state}]}`, with `state` one of pending, fulfilled, refused, unavailable as the estate gave it.

The view gains `profileVerification`: the resolved profile, its obligations, and `evidence: {runId, outputDigest}` from the check. It is present only when the newest profile check is bound, its answer conforms, and the profile it names is the document's. After an edit that changes the profile, the earlier answer is stale and the member is absent. The website computes no obligation state and has no member that says ready.

**Origin is measured, not asserted.** The fidelity observation for this boundary gains facts the measurer takes from the fake API's own record: the run was admitted under the check's turn after an approval, its output was read with the person's bearer, the view's `outputDigest` is the SHA-256 of the output the fake served, and the profile id in the view is the document's. A `profileVerification` filled any other way fails them.

### 6.6 Transport

**The turn.** A proposed turn may carry `attachment: {contractId, digest, bytes, text}` (`workbench/conversation` v6, additive). The objective becomes a short instruction from `content/workbench-author`: which concern, the attachment's digest, pass it unchanged as the input of the capability that checks it, answer with that capability's result.

**The admission.** [service.js](../src/server/workbench/service.js) `approve` hands the attachment to [runs.js](../src/sfx-api/runs.js) `admit`, which sends the pursuit form:

```json
{ "contractId": "objective-pursuit-request.v1",
  "payload": { "objective": "…", "principalId": "…",
               "contractId": "<the request contract's id>",
               "payload": { "input": "<the request text>" } } }
```

`external/sfx-api/admission` v3 adds this variant beside the two it has, closed, with its provenance: the recorded reading of F-E. The operation, path, headers and idempotency key are unchanged.

**The bound.** `policy/workbench` v8 adds `authoring.requestMaxBytes`, pinned by its schema to be at least the largest `documentMaxBytes` the schema allows plus the envelope. A concern's request is a projection of the document, so every accepted document's every request fits. `fits`, the `check-too-large` disposition and its notice are removed from the view contract, the query contract and the content.

**The approval.** The conversation draws the attachment on the proposed turn: contract, digest, size, and the text in a collapsed block. Display may be collapsed; what is sent is never cut.

**What stays unknown until a real run.** Whether OV3 hands a pursuit payload to the capability it calls (U40). If it does not, the final call did not receive the request, the evidence is `unbound`, and nothing is attributed to the candidate. The failure is visible and safe, as it is today.

### 6.7 Case documents and measurements

`workbench/authoring-case` v3 adds: `profile` as a check concern; `requirements[].after` (`import` or `checks`, default `import`); a call's `form` (`text` or `structured`); and `estate.contracts`, the result contracts the fake estate declares for a case, served through its scenario read.

| Change | Rule it serves | Why it is not a weakening |
|---|---|---|
| The driver records the final call's text as the text the estate's call received | AC3 | It makes the recorded fact true. Without it the contract cannot tell a correct `other-input` from an incorrect one |
| `cold-chain-consignment`: its third case gains an expectation | AC4 | The case selects the legacy proof contract, so its document must be one that producer admits. A new case, `proof-case-without-expectation`, keeps the adverse document: its check is offered, sent as written, and the estate's `REFUSED` is drawn bound |
| `supplier-invoice-reconciliation`: its mechanic check is answered by a mechanic result. New case `copy-without-fidelity`: a success with no fidelity under a declared contract that requires it, expected `nonconforming`. New case `copy-with-fidelity`: five equivalent entries, expected `bound` | AC5 | v1 could only be met by a fake that answers well. v2 also requires the consumer to refuse the bad answer, which v1 never tested. The fidelity shape moves to where the source puts it (`clone.fidelity`, F-C) |
| `clinic-referral-triage`: a profile check with a scripted resolution; its requirement is read after the checks | AC6 | The contract's own `evidence.runId` cannot exist before an approval. The rule (resolved revision, digest, obligations, evidence) is unchanged, and origin facts are added |
| `observed/authoring-transport` v2: beside `offered` and `proposed`, the digest of the request found in the admission body equals the rendered request's, for every approved check. New case `large-source-checked`: an 18,000-character source, approved, answered exactly, expected `bound` | AC7 | "Proposed intact" becomes a measured fact; v1 measured only that a form and a conversation existed |
| The measurer's own request rendering follows `workbench/authoring-request`, written from the contract, not imported from `src/` | AC4 | It stays an independent recomputation |
| The fake estate's scenario read answers scripted contract bodies | AC5 | The contract arrives through the route production uses |

## 7. Contracts

| Boundary | Contracts | What the schema pins | Enforced by |
|---|---|---|---|
| Capability authoring | `workbench/authoring-defs` v2 and the nineteen contracts that reference it, each at its next version, with `authoring-draft` v2 and `authoring-revision` v2 in the content store's registry | Additive only: `candidate.notAsserted`, `evidence.conformance`, `evidenceState: nonconforming`, `checkConcern: profile`, the binding's final-call meaning | runtime-validator, observed |
| Declared-schema dialect | `workbench/authoring/vocabulary` v2 | Every 2020-12 keyword's value shape; the dialect URI; unknown members allowed | runtime-validator |
| Request to the estate (new) | `workbench/authoring-request` v1; `workbench/authoring-profile-resolution` v1 | The five request forms, closed; the members read from a profile answer | runtime-validator, observed |
| Admission | `external/sfx-api/admission` v3 | The pursuit variant with a typed payload | runtime-validator (before sending) |
| Conversations | `workbench/conversation` v6 | An optional `attachment` on a turn | runtime-validator, observed |
| Views | `workbench/author-view` v2, `workbench/view` v7, `page-context` v16 | `profileVerification`, conformance and `notAsserted` on the draft page; the attachment on a proposed turn; no `fits` | observed |
| Policy and words | `policy/workbench` v8, `content/workbench-author` v2, `query/workbench-author` v2 | `authoring.requestMaxBytes` and its floor; the new states' words; no `check-too-large` | runtime-data, observed |
| Conformance | `workbench/authoring-case` v3; `observed/authoring-contract-fidelity` v2; `observed/authoring-transport` v2 | Section 6.7 | manifest-source, observed |

`observed/authoring-validation` v2, `observed/authoring-evidence` v2 and `observed/authoring-independence` keep their rules. The ones that reference `authoring-defs` move to its v2 with it: in place where the version is still unpublished, as a new version where it is already on `main` (independence, grammar, determinism and revisions are, at v1). Every version this plan introduces is new against `origin/main` and may be refined in place until it is pushed; the version gate compares with `main`.

## 8. Stages and items

Statuses: Not started, In progress, Done, Blocked (by what is named). An item's status changes in the same commit as its work, with the evidence.

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| BL1 | Commit the governance work as the red baseline, on a branch | The working tree is clean; the suite reports the ten failures of 2.1 | — | Not started |
| BL2 | Confirm nothing was deployed with the authoring port | The CI runs since `fbd2d8f` are listed in the commit, each failed before deploy | — | Not started |
| FD1 | The contract foundation: `authoring-defs` v2 and its referrers, `authoring-case` v3, the registry and manifest entries, generated validators | `generate.mjs --check`, `typecheck` and the version gate pass; no observation changes colour | BL1 | Not started |
| EB1 | The final-call binding and the structured request (6.2) | `bindingOf` follows the table | FD1 | Not started |
| EB2 | The driver's and the measurer's final-call facts, and cases for a matching final call after another, and a structured call | `observed/authoring-evidence` v2 passes | EB1 | Not started |
| RQ1 | `workbench/authoring-request` v1, its validator, its register entry; `requestOf` renders to it for five concerns | A rendering outside the contract proposes nothing | FD1 | Not started |
| RQ2 | The mechanic form, and the page's statement of what a check does not carry | The mechanic request matches `mechanicRequest` | RQ1 | Not started |
| RQ3 | Fidelity v2's four request snapshots; the measurer's rendering; the case corrections of 6.7 | The request observations pass for all four concerns | RQ1, RQ2 | Not started |
| VF1 | `vocabulary` v2 | It accepts every schema of the 6.1 cases that the reference compiles, and refuses the wrong shapes | FD1 | Not started |
| VF2 | The evaluator: resources, references, dynamic references, annotation results, the unevaluated keywords, `dependencies`, `notAsserted` | Each 6.1 case agrees with the reference | VF1 | Not started |
| VF3 | Construction, the candidate's `notAsserted`, the page and its words | `observed/authoring-validation` v2 passes; determinism stays green | VF2 | Not started |
| TR1 | The turn's attachment, the admission variant, `approve` and `admit` | An approved check's admission body validates against `admission` v3 | FD1 | Not started |
| TR2 | `authoring.requestMaxBytes`; removal of `fits` and `check-too-large`; the conversation's attachment block | No accepted document has a check that is not offered | TR1, RQ1 | Not started |
| TR3 | Transport v2 and `large-source-checked` | `observed/authoring-transport` v2 passes | TR2, EB2 | Not started |
| RS1 | Conformance when evidence is kept; `nonconforming`; the fake's scripted contracts | The three states are drawn as 6.4 says | EB2, VF2 | Not started |
| RS2 | The copy cases and the fidelity v2 result rule | The result observations pass | RS1 | Not started |
| PR1 | The `profile` concern, `authoring-profile-resolution` v1, `profileVerification` | The clinic case's view carries it after its check, and not before | RS1, RQ1 | Not started |
| PR2 | The origin facts | `observed/authoring-contract-fidelity` v2 passes in full | PR1 | Not started |
| CL1 | Guard extensions G3, G7, G11, G12 for the drafts' posts | Each extension passes, and the register names the commit | TR2, PR1 | Not started |
| CL2 | Documents: architecture 3, 7.2 and 7.5; testing.md; the assessment's as-built record; the governance record's verified result; a link to this plan from both | The stale statements of 4.3 and section 13 are gone | All above | Not started |
| CL3 | The full suite, and the release | Section 1's "Done when"; the push waits for the owner's word | CL2 | Not started |

## 9. Checks

The testing policy holds: contracts are the authority, and nothing here restates a schema rule in a test.

**The contract suite** covers every change through the existing authoring crawl. The crawl's existing assertions stand: X2 (asking admits nothing; one run per approval) and W6 (another person's draft answers 404). Its assertion that the admission carries the request text becomes the transport observation's digest fact.

**Measurement changes**, each registered in [testing.md](testing.md) in the commit that makes it: the seven rows of 6.7.

**Guard extensions**, named here and so approved with this plan (AD9):

| Guard | Extension |
|---|---|
| G3 | Every `author-*` post is refused without a session, with another person's token, cross-origin, with the wrong content type and past the body bound, and changes nothing when refused |
| G7 | No draft post's failure or log line carries a document's words, a schema, a source artifact or a request text |
| G11 | The bearer used for a check's output and scenario reads never appears in a page, a stored draft or a log |
| G12 | With the API unavailable, the drafts page and a draft still render; checks draw `unavailable`; nothing is admitted |

No new guard and no new test class is proposed.

## 10. Upstream requests

Numbered after the incident plan's U39. All are asked of the estate, none of sfx-api, and each is authored through the estate's governed paths, never as code in this website. The website's half is built ahead against the fake, as with U8, and is honest without them: evidence is unbound, a conformance claim is not made, or a profile is unresolved.

| ID | Request | Of | For |
|---|---|---|---|
| U40 | OV3 hands a pursuit request's typed payload (`contractId`, `payload`) unchanged to the capability it calls, as that capability's input, and its output's call record shows the input received. This is the same need as the Composer's "candidate by reference" (U34, LC3) | The estate | AD6; 6.6; TR1–TR3 |
| U41 | The clone composition refuses when either compile returns no document, and the composition capabilities' declared result contracts state what a success carries (for a clone: its fidelity entries, each with a verdict and a target digest) | The estate | AD5; 6.4; P02 |
| U42 | Authoring profiles as declared records with an id, a revision, a digest and their obligations, and a declared capability that answers one profile's resolution under the caller's authorization, through approved admission and run output | The estate | AD7; 6.5 |
| U43 | The composition checkers' declared input contracts state what their procedures require (today `proof`, `mechanic` and `outcome` are declared as bare objects), and a checker is declared for the mechanic concern (the reading of 2026-11-14 lists feature, contracts, proof, draft and clone) | The estate | AD3, AD4; 6.3 |

## 11. Build split

FD1 lands first, alone. Four lanes then run in parallel, each in its own worktree, each owning its files:

| Lane | Items | Owns |
|---|---|---|
| Validation | VF1–VF3 | `src/lib/json-schema.js`, the vocabulary contract, the schema case documents, the candidate section of the draft page |
| Binding and requests | EB1–EB2, RQ1–RQ3 | `src/lib/authoring.js`, `workbench/authoring-request`, the measurer's rendering and call facts |
| Transport | TR1–TR3 | `src/server/workbench/service.js`, `src/sfx-api/runs.js`, the admission and conversation contracts, the conversation view, the policy |
| Results and profile | RS1–RS2, PR1–PR2 | `src/server/workbench/authoring.js`, `authoring-admin.js`, the checks section of the draft page, the fake's contract scripting |

Shared files are merged by the integrator, structurally and in lane order: `contracts/manifest.json`, `contracts/boundaries.json`, `src/content/workbench-author.json`, `test/helpers/workbench-author.js` and `src/generated/`, which is regenerated, never merged by hand. RS1 starts once EB2 and VF2 are merged. CL1–CL3 follow the last lane.

Each lane proves itself with `node scripts/contracts/generate.mjs --check`, `npm run typecheck`, `node scripts/contracts/compat.mjs --base origin/main --require-base` and `node --test test`.

## 12. Risks, and what asking for this plan decides

**Risks.**

| Risk | Handling |
|---|---|
| Parity with the reference grows without end | The 6.1 case matrix is the scope. A difference a later case exposes is a red observation and a new item, as the policy intends |
| The fuller evaluator passes `evaluationMs` on a slow CI machine and a case reads `unavailable` | VF2 measures the 6.1 cases' evaluation times. A change to the bound is a policy edit, made only on that evidence |
| OV3 does not forward the payload | Seen on the first real run as `unbound` evidence; U40. No candidate is ever credited |
| The Host bounds a request body below `requestMaxBytes` | Unknown from this repository. An admission the Host refuses is already drawn truthfully (W4); the first large real check records the fact |
| A request of 100 KB or more on the draft page | The page shows the digest and size and collapses the text; W7 |

**Decided by asking for this plan to be built** (architecture 7.6): the ten statements of 4.3, the fixture and measurement corrections of 6.7, and the guard extensions of section 9.

**The owner's standing gates this plan meets:** the push to `main`; the estate units U40–U43, which are the owner's to author; and any read made in the owner's own session against the live estate.

## 13. Keeping this plan current

- Update an item's status in the same commit as its work, with the evidence: a commit, a run identifier, a record.
- Register every measurement change in [testing.md](testing.md) before it is written.
- Push to `main` only when the owner says so. CI is red for the reasons of 2.1 whatever this plan does, so a push does not deploy until those clear.
- Statements elsewhere that this plan makes stale, corrected by CL2: architecture 3 ("red only for audit F08's advisory read"); architecture 7.2, whose workbench input and policy rows omit `author-*` and `policy/workbench` v7; and architecture's reference to `test/contracts/versions.test.js`, which does not exist.

## 14. Decision log

| Date | Entry |
|---|---|
| 2026-11-14 | Draft 1, from the governance record and the research of section 2. Verified in a scratch copy: the final-call binding with the driver's correction turns `observed/authoring-evidence` v2 green; flattening the proof expectation alone leaves the request observation red for the case without an expectation |
