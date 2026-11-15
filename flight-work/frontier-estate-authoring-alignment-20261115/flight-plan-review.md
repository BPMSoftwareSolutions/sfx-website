# Estate authoring alignment — deterministic repair flight

**Status: planning only; prepared for another agent to execute after owner authorization.**

| Field | Value |
|---|---|
| Plan / agent ID | `frontier-estate-authoring-alignment-20261115` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `estate-authoring-alignment-20261115` |
| Estate revision / digest | **2** / `5522ab631f8b7765b2cbb3c761709473b485ad135e79e0acdc0118f5b85a1209` |
| Executor | One Frontier agent using the consumer’s existing DR authoring foundation and existing estate execution capabilities |
| Workspace | `C:\lab\repos\sfx-website`, main |
| Consumer reference commit | `c7986f5ba1a439222a1e135b385600140a9c27f9` |
| Local working source | `flight-work/frontier-estate-authoring-alignment-20261115/work/<step-id>/` |
| Receipts, evidence and transactional data | `sfx-identity-database` |

The marked body is retained verbatim in the estate plan with its digest. This file is the handoff document.

<!-- estate-plan-body:start -->

## Mission and fixed execution path

**Use the consumer’s established authoring capabilities to repair the estate’s authoring capabilities.** The consumer is the DR authoring tool for this flight; the estate is the change surface and becomes the normal authoring path after qualification.

Execute: **pin the consumer foundation and estate targets → import the estate declarations into consumer authoring → construct the repair candidates → compose their deterministic repair steps with the consumer foundation → compile, apply and read back through existing estate capabilities → compare both paths under the same contracts and cases → prove estate authoring and reuse → land.**

The consumer’s current semantics and acceptance are the reference. Frontier work supplies the necessary repair source and declaration data through that foundation. The consumer constructs, validates, digests and composes; existing estate mechanisms apply effects. Model identity is execution metadata.

## 1. Pinned reference and repair targets

The reference consists of `src/lib/authoring.js`, `authoring-flight.js`, `authoring-evidence.js`, `authoring-profile.js`, `authoring-projection.js`, `json-schema.js`, their registered contracts, evaluation/profile policy and existing generic observations. Capture the transitive runtime/generated-validator dependencies from the reference commit when preparing its admitted estate binding.

| Reference group | Count | SHA-256 of sorted file/digest manifest |
|---|---:|---|
| Six foundation modules above | 6 | `45356cfdbbbf5232ab19fdb818142cc4877b02e7eeb1fbd0acaf77a036aa449d` |
| Authoring and flight contracts | 33 | `33febd1d1ae4ebdcc85373032e2f0f22913f856b3b5f86b1bf3debea7c2fc49f` |
| Existing authoring JSON corpus | 242 | `811018a78390bbe9d8aedff7c693c6b9323914c2a2e550b265d1b4516a436189` |
| Existing authoring observation helpers | 2 | `4480ede3d60d5b7dedfb1d4e8df719917678d91b763a9d5f2bf4dd094ad93cfb` |
| Workbench/evaluation policy | 2 | `af75055986d613b351ab919b9e9088a58956d4ad0f5504c3f979eb403f76ec0b` |

Manifest calculation: sort forward-slash relative paths lexicographically; form objects `{path,digest}` with `digest` equal to `sha256:` plus SHA-256 of exact file bytes; hash UTF-8 `JSON.stringify` of that array. Contract membership is `contracts/workbench/authoring*.schema.json`, all files under `contracts/workbench/authoring/` and `contracts/workbench/flight/`, plus `contracts/observed/authoring*.schema.json`. Corpus membership is every file under `test/fixtures/authoring*` directories and matching top-level authoring files. Helpers are `test/helpers/authoring-flight.js` and `authoring-measure.js`; policy is `src/policy/workbench.json` and `authoring-evaluation.json`.

All nine existing targets are in `sidefx:capabilities`:

| Target | Selected definition digest |
|---|---|
| `analysis-capability-composition-assemble` | `sha256:bd519e8a63ac48d98e26694f44e297d347be37b6ebc7170fd127eb3ad96d8739` |
| `analysis-capability-composition-clone` | `sha256:e4f3a13d71f05cfaf7b6ed0e60e02bb2ab6e1c665d10fdb551aa26073f37e7ec` |
| `analysis-capability-composition-contracts` | `sha256:f2a6ecb8051650093db8485d0660bc5abb8dc8a5077a1152f3cf4f8a687737ff` |
| `analysis-capability-composition-decompose` | `sha256:6bf7d98898f0b21f01e00849c83f2a4709830c13d3dc2376259565ef2433df9e` |
| `analysis-capability-composition-draft` | `sha256:639d0a8516d1d09b56dffd533b2be2416c94d5bece4499a0c186b15278530a0d` |
| `analysis-capability-composition-feature` | `sha256:bc956f72f66e7765126e78c507dfea6b282135711302fddde9d748cd3652e22e` |
| `analysis-capability-composition-mechanic` | `sha256:5291581708c953d4fb775548527890eb2abc9307f926f777e052d7d3d2e5bdcf` |
| `analysis-capability-composition-proof` | `sha256:9add34f10946d4631ec06b6711d3d84397a550acca22b9f50f00c4dc6c7e2a44` |
| `analysis-capability-composition-scaffold` | `sha256:3fd215db14ac36412ce7e9d0694269c5c0487a8e44abccfd7493ab6ac37fdb4c` |

The live catalog contained 841 capabilities during planning. Inspected feature, assembly and proof contracts currently use `{input:string,estate_model_pk?:integer}` and broadly typed result rows. Step 1 measures their actual decoded behavior; the repair aligns that behavior and its enforced contracts.

## 2. Required alignment

| Concern | Consumer reference / estate repair result |
|---|---|
| Feature and contracts | Same supported grammar, feature meaning, complete JSON Schema evaluation, canonical serialization and diagnostics. Inquiry counts and SQL naming remain profile data. |
| Mechanic and scaffold | Same artifact/source identity and profile obligations. Existing language-specific generation remains in the selected profile; the shared authoring foundation stays generic. |
| Proof | Same input admissibility and typed expectations. Executed proof evidence remains distinct from constructing proof cases. |
| Assemble and draft | Same candidate/artifact digests, complete inputs and diagnostics. Readiness/admission claims bind to actual governed decisions and evidence. |
| Decompose and clone | Full source fidelity, declared identity mapping and new candidate lineage; shared dependencies retain their identity and copies receive new assessments. |
| Profiles and evidence | Same candidate/request/profile association, execution-bound contract snapshots, revision applicability and acceptance of obligation evidence. |
| Flight composition | Same eight stages, typed bindings, recipe/profile snapshots, acceptance and deterministic plan digest as `composeAuthoringFlight`. |

Expose the shared flight composer through the estate declaration `compose-authoring-flight`, bound to the reference foundation and its existing request/response schemas. Keep the nine public component identities; use their existing declaration/provider machinery to bind the aligned foundation and selected profiles. A reproducible projection of the reference implementation supplies another executable form where required. The source, contract closure, executable revision and actual execution evidence must identify that same release.

Existing callers retain a schema-governed compatibility projection for their published envelopes. That projection decodes/encodes the whole typed value and invokes the aligned semantics. Its behavior is covered by the same cases. Profile-specific SQL requirements are enforced by the selected profile, rather than promoted into universal grammar.

## 3. Ten-minute execution SLO and attached evidence

The owner’s completion SLO is **elapsed time strictly below 600 seconds**, including plan reads, candidate construction, generated-plan binding, API waits, qualification, evidence retention and landing. Start one monotonic clock at the executor’s first action after authorized handoff; retain that UTC start and the landing receipt time. The clock continues across steps, retries, generated plan revisions and resumed attempts.

| Step | Target | Cumulative target | Required result | Evidence to use directly |
|---|---:|---:|---|---|
| `pin-and-import` | 45 s | 00:45 | Exact reference and nine imported target candidates | E1, E2, E3 |
| `author-and-compose-repairs` | 105 s | 02:30 | Consumer-constructed repair candidates and bound deterministic execution steps | E1, E3, E4 |
| `execute-estate-repairs` | 180 s | 05:30 | Applied revisions, actual proofs and matching readback | E2, E5, E8 |
| `prove-shared-contract-parity` | 150 s | 08:00 | Shared observations pass for all nine roles and the composer | E4, E6 |
| `prove-primary-reuse-and-land` | 90 s | 09:30 | Estate authoring/reuse results and retained landing | E7, E8 |
| Shared API/recording allowance | 30 s | 10:00 ceiling | Absorb measured waiting within the same clock | Actual run/recording timestamps |
| **Total allocation** | **600 s** | **Finish before 10:00** | **Work target 09:30; completion SLO <10:00** | |

Each step records actual start/end, elapsed milliseconds, target milliseconds, allowance consumed and resulting run/evidence references. A step over its target is a recorded step miss; the shared 30-second allowance does not hide it. At the flight deadline, land the actual result and retain any still-running run IDs. A missed SLO is recorded as missed rather than silently extending the mission or changing its acceptance.

These are owner-required execution targets. The evidence below establishes existing mechanisms and fixes the work path; it does not establish a measured ten-minute end-to-end runtime. The flight’s actual identity-database timing and completion evidence will establish whether the target was achieved. Candidate construction and any necessary generic adapter work are included in these budgets.

### Evidence index — exact execution inputs

All repository evidence is pinned to commit `c7986f5ba1a439222a1e135b385600140a9c27f9` and the manifests in section 1. Each executor reads the named artifact or result directly; source selection and workflow research are already settled here.

| ID | Exact evidence / input | Established fact and action it supports |
|---|---|---|
| E1 | [authoring.js](../../src/lib/authoring.js): `construct`, `requestOf`, `canonicalDigest`; [authoring-flight.js](../../src/lib/authoring-flight.js): `composeAuthoringFlight`; [json-schema.js](../../src/lib/json-schema.js): `evaluateDeclared` | Existing consumer construction, typed request projection, canonical digests, evaluation and deterministic flight composition. Reuse these functions with the pinned policy/context. |
| E2 | The nine identities/digests in section 1; direct `read-declared-capability-document` inputs `{capabilityId:<listed identity>,namespaceId:"sidefx:capabilities"}`; source inputs `{objectName:"analysis.capability_composition_<suffix>",kind:"PROCEDURE"}` for feature/contracts/mechanic/proof/assemble/scaffold/decompose/clone/draft | Exact estate targets and their source reads. Fetch these named inputs together through existing read capabilities; compare their pins once. Targeted reads acquire required bytes and check drift, rather than reopening catalog discovery. |
| E3 | [authoring document](../../contracts/workbench/authoring-document.schema.json), [authoring definitions](../../contracts/workbench/authoring-defs.schema.json), [profile contract](../../contracts/workbench/authoring-profile.schema.json), [flight request](../../contracts/workbench/flight/request.schema.json), [flight grammar](../../contracts/workbench/flight/grammar.schema.json), [executor projection](../../contracts/workbench/flight/executor-plan.schema.json) | The actual accepted document/request structures, profile obligations, eight stage identities and existing typed executor vocabulary. Use these schemas as the authority for repair data. |
| E4 | [flight observer](../../test/helpers/authoring-flight.js), [measurement helper](../../test/helpers/authoring-measure.js), [flight acceptance schema](../../contracts/observed/authoring-flight.schema.json), and the 242-file corpus pinned in section 1 | Existing generic comparison, independent digest/projection calculation and acceptance. `observeAuthoringFlights(add)` supplies the established composition observation. Synthetic fixture executors are controlled case data, not live estate bindings. |
| E5 | `compile-capability-dsl` input `{source}`; `read-harness-authoring-state` inputs `{changeKind:"engineering-change",includeDefinitions:true}` and `{changeKind:"capability-from-dsl",includeDefinitions:true}`; `apply-declared-change` | Existing compiler and governed writers. Read the two named current family contracts once, then bind their exact payloads from consumer-generated artifacts. The installed writer source was inspected in retained run `e50654b3-7c16-b255-f84e-942a70859258`; the family registration was retained in `f098a829-47c5-9f9f-6017-43497c08c4d4`. Current source/contract pins remain the execution inputs. |
| E6 | [cold-chain case](../../test/fixtures/authoring-cases/cold-chain-consignment.json), [clinic case](../../test/fixtures/authoring-cases/clinic-referral-triage.json), [invoice case](../../test/fixtures/authoring-cases/supplier-invoice-reconciliation.json), [telemetry case](../../test/fixtures/authoring-cases/telemetry-label-normalization.json); all existing authoring/flight cases | Concrete unrelated subjects and profile variation. Their `submit.json` or `request.document` members are the candidate inputs. Existing `expect`/`expected` and requirements are the acceptance data. Preserve all applicable pinned corpus coverage. |
| E7 | Retained `read-declared-capability-document` run `669e3428-09ad-b774-bf0e-3dc6ac8a9a5d`, source `probe-for-each-echo`, authority digest `sha256:a22c0f2e35d1ebd84167b510fe518eca34f85a3f7378b78143f973dc5a3692a0` | An actual declared graph with `for-each` and the existing authority transformation port. Use its complete authority as the live authoring/reuse source under the fixed new identity below. Its declared input is `{items:object[]}`; its outcome is an array of objects. |
| E8 | Identity evidence capabilities and wire encoding in section 5; retained trace source run `21c22af0-02ad-1ac2-81a9-f20aadce9f5b`, registration source run `b2184ac8-2eea-0edd-a7f1-b2ea7d6c2806`, and this plan’s revision-1 record run `02bbbccf-fc87-beaf-3116-1530e21e1dbb` | Established database accounting and plan lineage. Use the existing calls, with actual current session/run/recording identities. |

Retained evidence is retrieved with `read-run-evidence` and `{principalId:"565de6d4-ebcd-408b-9359-04d21dc62183",runId:<exact ID above>}`, or the installed `sfx-api run <ID> --json`. The index states what each result establishes, so the executor need only resolve the named artifact required for its step.

### Fixed live authoring and reuse case

Use E7’s full retained authority and its shared input/output contracts. The new declared identity is `sidefx:capabilities / authoring-alignment-echo-20261115`. Produce it through the repaired estate authoring path under OV3, using the same complete-authority source and consumer-qualified profile/recipe bindings established in steps 2–4. Preserve shared child/provider bindings; rename only source-owned identifiers and their references.

The first API input is `{"items":[{"case":"scalar","value":7},{"case":"nested","value":{"ok":true,"tags":["a",null]}}]}`. The subsequent reuse input is `{"items":[{"case":"reuse","value":0}]}`. Invoke the unchanged source with the same inputs as the comparison baseline. Require the published outcome schema and equality with that baseline’s complete typed output, plus actual authoring/admission/discovery and independent reuse lineage. Keep run identities and timing as execution metadata. This replaces selection of an unspecified “unrelated valid case” for live execution.

### Executor instructions within each allocation

Use the existing qualified functions and indexed inputs directly. Batch independent named reads and independent comparisons through existing tools; execute effects in the declared dependency order. Each effect carries the generated candidate/plan digest and produces the exact output consumed by its next step. Record any source drift or failed prerequisite against that input and the fixed acceptance. Keep the consumer reference and scope fixed throughout the timed flight.

The repair source, executable projection and after-state measurements are generated outputs of the flight, not pre-existing evidence. The source/contract links remove rediscovery; they do not manufacture repair results or a prior successful benchmark.

## 4. Execution sequence

### Step 1 — pin-and-import

**Target: 45 seconds; cumulative 00:45. Inputs: E1–E3.**

1. Read and approve the exact retained plan; begin its flight recording. Record the main workspace state and verify the reference manifests. Keep the current consumer runtime and acceptance fixed for this flight.
2. Resolve the nine exact declaration/source inputs in E2 and their selected root contracts/profile bindings in one bounded read batch. Compare against the retained digests and record actual revisions. Resolve the two change-family contracts named in E5 once for use in step 3.
3. Import the declarations and mechanics as repair candidates through the consumer’s existing authoring document/revision path. Retain source-to-candidate identity, complete source artifacts and candidate digests.
4. Evaluate the existing applicable JSON cases through the consumer reference and current estate components. Decode published envelopes using declared projections. Retain the differences by contract, pointer and target revision.

**Output / advance:** pinned consumer release, nine source-bound repair candidates and measured differences. Those differences determine the repair data; section 2 determines acceptance.

### Step 2 — author-and-compose-repairs

**Target: 105 seconds; cumulative 02:30. Inputs: E1, E3, E4 and step 1 outputs.**

1. Author the required mechanic/schema/profile changes in those consumer candidates. Use the existing `construct`, declared-schema evaluator, revision handling and profile assessment. The resulting source artifacts carry exact digests.
2. Prepare the estate binding of the shared flight composer from the same reference implementation and transitive closure. Use the existing `project-consumer-execution-embodiment-plan` declaration (input `capability-authority-declaration.v1`) for its target authority/closure/mechanics projection, followed by the existing governed declaration path.
3. Build the typed repair requests using `contracts/workbench/flight/request.schema.json`. Bind request document, profile snapshot, recipe digest and every role’s capability/execution/input/output pins, projection, typed prior-step bindings and acceptance.
4. Call the existing consumer `composeAuthoringFlight` for each repair request. Preserve the eight stages exactly: entry, candidate, validate, prove, admit, publish, discover, return. Compose twice from the same pinned input and compare the complete semantic plan and digest.
5. Retain the generated execution projections, implementation sources, exact change requests and proof cases as outputs of this step. Incorporate those bound outputs into a successor revision of this same repair plan before applying effects. Use this flight recording lineage for all generated repair steps.

**Output / advance:** consumer-authored repair candidates and deterministic, fully bound repair execution steps. Every mutation has exact request bytes, expected after-state, verification call and source digest.

### Step 3 — execute-estate-repairs

**Target: 180 seconds; cumulative 05:30. Inputs: E2, E5, E8 and the consumer-generated repair steps.**

1. Execute the approved generated repair steps in their dependency order using existing estate capabilities. The Frontier executor carries the consumer-produced typed payloads unchanged.
2. Compile each declared DSL artifact through `compile-capability-dsl` with `{source}`. Apply implementation changes through `apply-declared-change` using the published `engineering-change` and `capability-from-dsl` family contracts; their current schemas and verification routes are pinned in step 1.
3. Install the shared foundation binding before component revisions that depend on it. Apply component repairs in this fixed dependency order: feature, contracts, mechanic, proof, assemble, scaffold, decompose, clone, draft. Components already conforming retain their revisions and receive measured conformance results.
4. Execute each generated proof/verification step. Read back the installed source, public contracts and executable binding. Compare the actual after-state with the consumer-authored candidate and approved mutation.
5. Attach every admission, proof and readback run to the flight recording. Resume an uncertain submitted attempt by its existing run/idempotency identity.

**Output / advance:** installed estate repairs tied to consumer-authored candidates, passing proof runs and matching source/contract/executable readback.

### Step 4 — prove-shared-contract-parity

**Target: 150 seconds; cumulative 08:00. Inputs: E4, E6 and installed repair revisions.**

1. Apply the same pinned authoring/validation/flight JSON cases to the consumer reference and repaired estate bindings. Use `test/helpers/authoring-measure.js`, `test/helpers/authoring-flight.js` and the registered `contracts/observed/authoring-*.schema.json` observations. Extend only their generic remote measurement adapter and missing parity observation fields when required.
2. Compare complete typed candidate/artifact values and digests, diagnostic meanings, profile obligations, evidence association and flight stages/bindings/acceptance. Published envelope differences are projected through declared data. Contract-declared execution metadata is measured separately from semantic equality.
3. Include unrelated domains/profiles, invalid proof input, missing stages, changed acceptance, stale revisions, mismatched digests, typed/null/nested values, complete large delivery, pasted or unrelated evidence and a changed profile revision. Add variations as JSON case documents.
4. Require every target/role to appear in measured coverage. Run the existing registered authoring observations and contract checks for any changed observation schema. Validate live estate observations against the same acceptance.
5. Recompute the consumer implementation and governing contract digests. Retain before/after measurements and the exact repaired estate revisions.

**Output / advance:** contract-valid comparison results establish parity for all nine roles and the shared composer, with unchanged consumer behavior and acceptance. A successful status alone does not supply a missing measurement.

### Step 5 — prove-primary-reuse-and-land

**Target: 90 seconds; cumulative 09:30. Inputs: E7, E8 and qualified estate bindings.**

1. Bind OV3’s authoring role/recipe data to the qualified estate revisions and shared foundation release. Use its existing invocation and flight machinery.
2. Execute the fixed E7 authoring case to produce `authoring-alignment-echo-20261115`. Let the estate compose and run its authoring flight through proof, admission, discovery and result return. Retain the actual foundation binding and provider selections, and compare the first fixed input with the unchanged source baseline.
3. Execute the fixed subsequent reuse input through an objective that discovers and uses the admitted capability on the same consumer/Host release. Compare the complete result with the source baseline. The normal authoring/reuse cycles use the repaired estate path; this Frontier executor observes their results.
4. Update `docs/authoring-conformance-plan.md`, `docs/capability-authoring-lifecycle.md` and the foundation’s qualification references with the exact measured state.
5. Complete and read back the flight recording with source release, repaired targets, generated repair-plan/candidate digests, mutation/proof/parity/reuse runs, actual deviations, step timings and final status. Evaluate the landing timing observation against the SLO contract carried in the retained plan; record whether both completion and the under-ten-minute SLO were met.

**Completion:** the consumer DR foundation repaired the estate; all nine roles and the estate flight composer satisfy the shared contracts; estate authoring and subsequent reuse are evidenced; the identity database retains the complete landing. Report each unmet obligation explicitly if a required observation fails.

## 5. Tools, local work and evidence

Use the installed authenticated `sfx-api` and existing capabilities. Database/provider capabilities keep their existing credential handling. The Host API surface stays fixed.

| Capability | Input |
|---|---|
| `read-flight-plan` | `{principalId,agentId}` |
| `record-flight-plan` | `{principalId,agentId,objective,stepsJson}` |
| `approve-flight-plan` | `{principalId,agentId,planDigest,ownerStatement}` |
| `begin-flight-recording` | `{principalId,agentId,flightRecordingId}` |
| `attach-run-to-recording` | `{principalId,runId,flightRecordingId}` |
| `complete-flight-recording` | `{principalId,flightRecordingId,frontierResponse}`; actual structured landing serialized as text |
| `read-flight-recording` | `{principalId,flightRecordingId}` |
| `read-declared-capability-document` | `{capabilityId,namespaceId:"sidefx:capabilities"}` |
| `read-declared-object-source` | `{objectName,kind:"PROCEDURE"}`; name from the selected declaration |
| `read-harness-authoring-state` | `{changeKind,includeDefinitions:true}` |
| `compile-capability-dsl` | `{source}` |

Local work comprises reading the pinned consumer reference, authoring candidate source/contracts/projection inputs, using the existing consumer authoring functions and observations, and updating the handoff/governing documentation. Work in main and `flight-work/frontier-estate-authoring-alignment-20261115/work/<step-id>/`; preserve unrelated changes. This flight keeps the consumer product implementation fixed and repairs the estate through the existing change mechanisms. A consumer product deployment is outside these execution steps.

For each local command group obtain the actual session ID through `read-api-session`, allocate `local-<UUID>`, and call `register-run-evidence` with `{runId,principalId,sessionId,capabilityId:"frontier-estate-authoring-alignment-20261115",namespaceId:"frontier:local-work",writerId:"frontier"}`. Retain plan/step, command, cwd and input/source digests before execution, then actual times, exit code, output and changed paths.

Append through `append-run-trace-chunks` using `{runId,writerId,chunks:[{firstCursor,lastCursor,recordCount,sha256,content}]}`. Encode a UTF-8 JSON event array with Brotli; use base64 content and raw lowercase 64-hex SHA-256 of compressed bytes, contiguous cursors starting at 1 and the existing 1 MiB compressed chunk bound. Complete through `complete-run-evidence` with `{runId,writerId,runJson,outputJson,latestCursor}`, attach to the recording and verify through `read-run-evidence` with `{principalId,runId}`.

Working source and declaration drafts may be files. Execution output, receipts and evidence remain in `sfx-identity-database`. The five execution steps and their generated repair outputs belong to this same flight.

<!-- estate-plan-body:end -->
