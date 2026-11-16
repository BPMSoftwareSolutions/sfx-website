# Composition promotion flight — execution handoff

**Status: plan prepared for handoff. Execution awaits the owner’s authorization.**

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-compose-promotion-20261115` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `compose-promotion-20261115` |
| Recorded revision | **10** |
| Recorded digest | `6e645b0a340d89c1ddabae96390fb7834f467528b3ebe41630522bfa6eab195f` |
| Executor | One Frontier agent, using existing estate capabilities and local tools |
| Workspace | `C:\lab\repos\sfx-website`, branch `main` |
| Source baseline | `c82dac3da71d907320d19d2d1db10f2cfb4cf867` |
| Local working source | `flight-work/frontier-compose-promotion-20261115/work/<step-id>/` |
| Receipts, evidence and transactional data | `sfx-identity-database` |

The body below is retained verbatim in this estate plan, together with its SHA-256. This Markdown is the owner’s review document. The retained plan and its authorization govern execution.

<!-- estate-plan-body:start -->

## 1. Mission and proof

Close the Compose promotion gap by executing this path:

**Read `generate-executive-financial-report` → import its complete declaration into a Compose draft → promote that saved draft under a new capability identity → compare the admitted capability with the original → invoke both through the API → land the results.**

The target is `sidefx:capabilities / generate-executive-financial-report-compose-clone`. “Clone” describes the resulting capability. The operation being qualified is Compose promotion. Every admission must trace back to the exact saved Compose candidate.

The flight is deterministic because it fixes the source, target, transformation, execution sequence and acceptance. Model prose, live market values, timestamps and generated execution IDs remain outputs of the existing capability. They are evaluated through their contracts rather than required to be byte-identical across independent runs.

The Frontier agent executes this implementation flight, including its local work. The existing flight recording supplies the retained plan, run association and landing. The product remains OV3/estate-primary, with generic consumer DR support, as governed by `docs/authoring-flight-foundation.md`.

## 2. Bound source and existing mechanisms

| Item | Binding established during planning |
|---|---|
| Source capability | `sidefx:capabilities / generate-executive-financial-report`, capability version `4952561` |
| Retained authority | `sidefx-capability-authority.v1`; digest `sha256:d175f47dce28d15ecfad476209a76f134c030e399daaa17e019e5509a701cad4` |
| Retained DSL | Digest `sha256:447b92aabfe083e4a05914853000469f133088c2edf0a8127d7e7f9704c4d7e6`; 9,577 UTF-8 bytes |
| Input | `executive-financial-report-request.v3`; schema digest `sha256:1f87617adf5eefa08692665f14f7034ef9c6ce7f80fa406bed0fa1aae5cab5d4` |
| Outcome | `executive-financial-report.v1`; schema digest `sha256:73d0146663fd4fa2d4a93f47b553caa64ddb5f9647794e60761659ac27c12a5d` |
| Source topology | One root scenario, 18 ordered operations, 13 port bindings |
| Exact nested binding | Existing `sda-projected-capability-invocation-port.v2`, declared `ADMITTED`; definition digest `sha256:f321f893103898cf7c9f1d2011b41bbae4ee968f6c8af893f1bf40c5c1df3ecc` |
| Binding provider | `ScenarioKernel.NodePlatform.Execution.ProjectedCapabilityInvocationAndBinding`; definition digest `sha256:98db9145f0e6fda4acc15713502e3625ab62ecdb5d01b5d84dfe358e02ac7027` |
| Compiler | Existing `compile-capability-dsl`, input `{source}` |
| Declaration writer | Existing `apply-declared-change`, family `capability-from-dsl` |
| Consumer handoff | Existing `invocations.prepare/current` → `service.proposeTurn` → existing approval → `runs.admitDeclared` |

The source already uses the projected v2 port for its model and review-model operations. Its configuration binds `bindingDigest` to `sha256:8c8e99a9c4347c2290d09bfd552e1d9487f60d9986a0af809804d1749e84cd57` and `capabilityAuthorityDigest` to `sha256:752b661c8ee4a5a2f0e9af3267350695ee6648a053039683f7aa94d51b26402b`. Preserve its application/provider authorities, request/result configuration and `lineageMode: retain-nested-execution` unchanged.

That is the existing mechanism for selecting a digest-bound child authority and execution binding. A capability revision identifies the selected declaration; the authority and binding digests identify the executable selection. Qualification compares those pins with actual nested execution evidence. The source also uses `generic-capability-invocation.v1` for named dispatch. Preserve those declared dispatch semantics and compare their actual resolved targets and revisions; a name alone is not an exact revision pin.

The source’s existing SQL procedures, transformations, providers and credential handling remain shared dependencies of the promoted declaration. The work is a generic Compose import and promotion connection, using the existing compiler, writer, invocation and evidence mechanisms.

## 3. Draft, promotion and comparison contracts

Extend the existing registered Compose contracts and shared observations before implementing the missing connection. The financial capability’s identity and expected topology belong in JSON case data.

The imported candidate must retain the complete authority and its source identity/revision/digests as semantic input. Preserve all scenarios, operation order, contracts, transformations, port configuration and dependencies. The canvas is a projection of that meaning. Extend the existing candidate/basis schema and `canonicalCandidate` digest coverage to carry the imported declaration losslessly. The retained DSL and the imported authority must compile to the same meaning.

The promotion request binds the authenticated principal, saved composition ID, candidate revision/full digest, complete canonical candidate, target identity and proof cases. Declare `promote-capability-composition` with `composition-promotion-request.v1` and `composition-promotion-result.v1`; its selection is policy/declaration data. The server resolves the saved candidate through its existing principal-scoped store.

Promotion compiles the candidate into the existing authority/DSL representation under the selected target identity. Its identity mapping covers only source-owned capability, scenario, operation, port, event and input/outcome identifiers and their references. Shared contract IDs, procedures, transformations, child capabilities, bindings and provider authorities retain their values. Record the mapping as part of the compilation result.

Use one generic comparison: apply the inverse identity mapping to the promoted authority, canonicalize JSON object keys while preserving array order, and compare it with the imported source authority. Compare input/output schemas, ordered operations, port configurations and dependency pins as measured facts. Compare the saved candidate’s compilation with the installed declaration as well. Run IDs, approvals and historical success claims are new execution records, not cloned authority.

The promotion result binds candidate, compiled source, admitted identity/revision/digest and proof-run references. The existing authoring stages remain entry, candidate, validate, prove, admit, publish, discover and return. Shared observations calculate equality, digests and lineage; registered JSON Schemas determine acceptance.

## 4. Execution sequence

Execute these six steps in dependency order. Each step retains its inputs, work and measured result in the same flight recording.

### Step 1 — pin-inputs-and-reuse

**Inputs:** authorized revision of this plan, authenticated session and the source bindings in section 2.

1. Read this plan with `read-flight-plan`. Verify SHA-256 of UTF-8 `objective + NUL + stepsJson` against its retained digest. Obtain approval for that revision and begin its recording.
2. Inspect branch, HEAD, status and diff in the main workspace. Identify this flight’s changed paths separately from the existing staged/deleted files.
3. Read the source with `read-declared-capability-document`, and read its retained DSL through `sql-database-reader` using `sfx-estate-database`. Resolve `model.capability_dsl_source` joined to `source.content_object` by the exact source digest in section 2. Read current catalog/details and the existing DSL/change-family contracts.
4. Bind the complete source authority, DSL, contract schemas, selected dependency declarations and executable digests to the flight. Confirm the source identity/revision and planned target availability. Capture the source’s full topology and identity mapping as case data.
5. Reconcile earlier recordings `95722e76-4e0c-4f31-8e17-f246bd328a43`, `e5aa23fd-5844-4700-9e11-a66477acee80`, `ca4baf94-ab47-43df-8727-0fd53bdc1fa3` and the outcome of run `dd899659-a91a-79b3-d9a1-6fc311664cdf` before related mutations.

**Output and acceptance:** exact source and mechanism bindings, target disposition, baseline and prior-attempt results are retained. Any changed source is resolved by updating this same plan before using it.

### Step 2 — implement-estate-promotion

**Inputs:** pinned declaration/candidate contracts, identity mapping and existing authoring stages.

1. Implement the generic candidate-to-DSL promotion projection and its request/result schemas using the existing composition and declaration machinery.
2. Produce the exact compiled authority, DSL, identity mapping, child bindings, ordered execution/proof steps and source digests from the candidate. Repeated compilation of the same semantic candidate must produce the same artifacts.
3. Bind the generated implementation source and exact mutation request to this same estate plan before applying it. Use `engineering-change` for a required SQL implementation change and `capability-from-dsl` for the declaration, with their existing verification contracts.
4. Compile with `compile-capability-dsl`, apply the approved mutation through `apply-declared-change`, then read back the installed promotion declaration and executable bindings.
5. Retain implementation, verification and readback runs in the flight recording.

**Output and acceptance:** the generic promotion operation is installed, its declared interface is read back, and its compiled artifacts match the approved mutation.

### Step 3 — connect-compose-review

**Inputs:** the declared promotion interface and the existing Compose storage/invocation services.

| Existing location | Work to execute |
|---|---|
| `contracts/workbench/composition.schema.json`, `compose-defs.schema.json`, `src/lib/composition.js` | Carry the complete imported authority and source binding through the candidate, revision and digest path. |
| `src/server/workbench/compose-store.js`, existing Compose service/admin routes | Import the declared source into a saved principal-owned draft; retain meaning revisions and expose its stable link. |
| `src/server/workbench/compose-simulate.js` | Produce declared promotion target and typed request states from the saved candidate. |
| `src/server/workbench/compose-admin.js` | Add the schema-governed Review action through existing intent/security handling. |
| `src/server/workbench/admin.js` | Supply the existing invocation service to Compose. |
| `src/views/workbench/compose/simulate.js` and existing Compose views | Expose import, source review, promotion proposal and returned result through the normal UI. |
| Existing invocation/conversation contracts and services | Retain source ID/revision/digest through prepare, approval, admission and returned result. |
| Existing content/policy JSON and manifest/boundaries | Register/version schemas and declare labels, bounds and operation bindings as data. |

The existing owner list is `/admin/workbench/compose`; a saved draft is `/admin/workbench/compose/<compositionId>` and its Review page appends `/review`. Storage remains `compositions/p<principal without hyphens>.<id>.json` and immutable `composition-revisions` in the consumer content store. These are authoring documents. Admission and execution evidence resides in the identity database.

**Output and acceptance:** a person can import the source, save and inspect its complete meaning, select the target identity, review the exact request, approve it and inspect its result through Compose. The server resolves the principal-owned candidate and checks its revision at approval.

### Step 4 — qualify-promotion

**Inputs:** integrated source/contracts and the existing JSON case corpus/shared observation runner.

Add JSON cases for source import → saved draft → promotion → installed-authority comparison. Use the financial report as the primary case and `analysis-read-estate-model-identity` as an unrelated source through the same path. Derive expected contracts and topology from each case’s pinned source.

The generic observations measure:

1. Full declaration round-trip through the saved candidate and its compiled source.
2. Identity-normalized source/admitted-authority equality and unchanged shared dependencies.
3. Actual request delivery, executed child bindings, proof, admission and source-to-result lineage.
4. Semantic edits invalidating old preparation, title/layout edits preserving meaning, principal ownership and duplicate-approval behavior.
5. Refusal before effects for a mismatched authority/binding, invalid input or failed proof; complete retention of large/nested values.

Compare the original and promoted capability under the same controlled dependency inputs in the existing case runner. Govern expected equality and allowed output variation in case contracts. Retain observed red and green results against the same acceptance.

After implementation run the existing release checks:

```powershell
node scripts/contracts/generate.mjs
node scripts/contracts/generate.mjs --check
npm run typecheck
node scripts/contracts/compat.mjs --base c82dac3da71d907320d19d2d1db10f2cfb4cf867 --require-base
$testFiles = @(Get-ChildItem test/*/*.test.js | ForEach-Object FullName)
node --test $testFiles
git diff --check
```

**Output and acceptance:** the integrated implementation passes the registered contract observations and existing release checks. The source identity selects case data; the same observations evaluate every case.

### Step 5 — deploy-and-prove-reuse

**Inputs:** qualified integrated revision and the owner’s authorization covering release and the live proof calls below.

1. Commit this flight’s source/contracts/cases/docs on main and push through the existing CI/CD workflow. Require that workflow to succeed and `/healthz` to identify the deployed commit; verify `/healthz/ready`.
2. In the live Compose UI, import the pinned financial declaration, save its complete draft and retain its actual composition ID/revision/digest.
3. From that draft’s Review page, propose promotion to `generate-executive-financial-report-compose-clone` and approve the exact prepared request. Follow the admitted run through proof and admission.
4. Rediscover the resulting capability through the catalog and read back its full declaration. Execute the generic comparison in section 3 against the original and saved draft.
5. Invoke original and promoted capability through the API with each of these inputs, using separate run IDs/idempotency keys: `{"ticker":"MSFT","scenarioCount":100,"ownerPrincipalId":"565de6d4-ebcd-408b-9359-04d21dc62183"}` and `{"ticker":"AAPL","scenarioCount":100,"ownerPrincipalId":"565de6d4-ebcd-408b-9359-04d21dc62183"}`. These are four live report calls, using the report’s existing model, retention and delivery behavior.
6. Require the published input/outcome contracts and the case’s successful-report expectations to hold, including `GENERATED`, the report address and model testimony. Compare actual operation order, child selections, pinned model bindings, output structure and lineage. Record live-value differences through the declared comparison rules; retain failures as failures.
7. Import `analysis-read-estate-model-identity` through the same Compose path, promote it to `analysis-read-estate-model-identity-compose-clone`, rediscover it and invoke it with its published empty input. Compare it with its source using the same generic observation, with the deployed consumer/Host surface unchanged.

**Output and acceptance:** the saved Compose drafts produced admitted capabilities, declaration comparisons pass, both financial inputs succeed for the original and promoted capability, the unrelated case succeeds, and all actual runs are associated with the flight.

### Step 6 — land-promotion-closure

**Inputs:** completed step results and identity-database references.

1. Update the existing governing/product documentation with the implemented Compose import/promotion behavior and measured qualification.
2. Complete the recording with the exact plan revision/digest, source and candidate pins, promoted identities/revisions, identity mappings, comparison results, proof/admission/discovery/reuse runs, local-work runs, deployed build and actual deviations.
3. Read the recording back and verify that it retains those results. Report the promotion gap closed when all required observations pass; otherwise report the actual remaining obligations.

**Output and acceptance:** a truthful, retained landing demonstrates that Compose promotion creates reusable estate capabilities. This Frontier repair’s evidence remains distinct from subsequent OV3 autonomous lifecycle qualification.

## 5. Execution tools and accounting

Use the installed authenticated CLI with JSON constructed in memory:

```powershell
$request | ConvertTo-Json -Depth 100 -Compress |
  sfx-api capability observe <capability-id> --namespace sidefx:capabilities --input - --input-type json --json --timeout 30 --idempotency-key <attempt-uuid>
sfx-api run <returned-run-id> --json
```

Obtain variable IDs and digests from the named producing step. Resume a submitted attempt by its returned run ID. The same plan identity is used throughout.

| Capability | Input |
|---|---|
| `read-flight-plan` | `{principalId,agentId}` |
| `record-flight-plan` | `{principalId,agentId,objective,stepsJson}` |
| `approve-flight-plan` | `{principalId,agentId,planDigest,ownerStatement}` |
| `begin-flight-recording` | `{principalId,agentId,flightRecordingId}` |
| `read-flight-recording` | `{principalId,flightRecordingId}` |
| `attach-run-to-recording` | `{principalId,runId,flightRecordingId}` |
| `complete-flight-recording` | `{principalId,flightRecordingId,frontierResponse}`; structured actual landing serialized as text |
| `read-declared-capability-document` | `{capabilityId,namespaceId:"sidefx:capabilities"}` |
| `read-capability-dsl-specification` | `{}` |
| `read-harness-authoring-state` | `{changeKind,includeDefinitions:true}` |
| `compile-capability-dsl` | `{source}` |
| `read-run-evidence` | `{principalId,runId}` |

For local command groups, use the existing external-run evidence mechanism:

1. Obtain the actual authenticated session ID with `read-api-session` (`{}`).
2. Register `local-<UUID>` through `register-run-evidence` with `{runId,principalId,sessionId,capabilityId:"frontier-compose-promotion-20261115",namespaceId:"frontier:local-work",writerId:"frontier"}`.
3. Retain the plan/step, exact command, cwd and source/input digests before execution; retain actual start/end times, exit code, output and changed paths afterward.
4. Append events with `append-run-trace-chunks`: `{runId,writerId,chunks:[{firstCursor,lastCursor,recordCount,sha256,content}]}`. Encode each JSON event array as Brotli-compressed UTF-8, base64 `content`, and raw lowercase 64-hex SHA-256 of the compressed bytes. Use contiguous cursors starting at 1 and chunks within the existing 1 MiB compressed limit.
5. Complete through `complete-run-evidence`: `{runId,writerId,runJson,outputJson,latestCursor}`. The JSON strings describe the actual terminal state/result. Attach the run to the recording and verify it with `read-run-evidence`.

Working source and draft declarations belong under this flight’s workspace directory. Receipts, command output and execution evidence are retained in the identity database. Existing capabilities own database access and credentials.

## 6. Planning basis and handoff state

The source declaration was read in run `a3c824d1-bb75-9200-206d-0df1654c89f4`; its retained DSL digest/size in `89a9b18c-503c-07c7-c6a8-66de29ad44e4`. The projected v2 mechanism was read in `0084a641-0020-2863-be4e-d2722970b06e`; its provider declaration in `f6b866b4-8130-00e0-011d-cf4ddb6e5621`. The existing independent digest-bound child example, `read-authorized-file-through-capability`, was read in `d72911fe-6dd1-ca90-5b4c-cc73528037af` and `63b483e4-6349-0afc-819e-fc2b2b42354a`.

These reads settle the plan’s mechanism selection. Runtime binding fidelity and promotion completion are measured by steps 4–6. The workflow, source, target, comparison and execution order are fixed here; implementation artifacts and actual execution IDs are outputs of those steps.

This revision is prepared for handoff. The current authorization remains planning only. The flight has not been flown.

<!-- estate-plan-body:end -->
