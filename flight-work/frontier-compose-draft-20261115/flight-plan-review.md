# Composition draft flight — execution handoff

**Status: recorded (revision 1). Execution awaits the owner's authorization.**

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-compose-draft-20261115` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `compose-draft-20261115` |
| Recorded revision | **1** (run `8af0618c-8cc1-2fcc-883e-75cb69329bb2`, 2026-11-15T17:21:22Z) |
| Recorded digest | `122f0c735bbdc592f0549d1afe70ad62b098a146a699ab6e151a645a4942261a` (SHA-256 of `objective + NUL + stepsJson`, verified locally) |
| Brief digest | `sha256:4719cdc9145942cf11b4b9f9f67d384657d575b5fb96ebc579cc8e9eebda83c4` |
| Executor | One Frontier agent, using existing estate capabilities and the website's own Compose code |
| Workspace | `C:\lab\repos\sfx-website`, branch `main` |
| Local working source | `flight-work/frontier-compose-draft-20261115/work/<step-id>/` |
| Receipts, evidence and transactional data | `sfx-identity-database` |

The body below is retained verbatim in this estate plan, together with its SHA-256. This Markdown is the owner's review document. The retained plan and its authorization govern execution.

<!-- estate-plan-body:start -->

## 1. Mission and proof

Create a saved, principal-owned Capability Composer draft from a declared capability, deterministically and repeatably:

**Read the declared capability → hold its answer to the imported-declaration contract → create the composition → apply the import as its next revision → read the saved draft back and verify it.**

The flight creates one draft for each source listed in section 2. Each draft is the input of the promotion flight `frontier-compose-promotion-20261115` (revision 10, steps 5.2–5.3 and 5.7), which promotes the saved draft. This flight creates drafts only: it admits no promotion, declares nothing in the estate and changes no consumer code.

The workflow is fixed here. Variable values are data: the source identities, the principal and the draft titles. Run IDs, composition IDs, timestamps and digests are outputs.

## 2. Sources and bindings

| Source capability | Namespace | Draft title | Consumed by |
|---|---|---|---|
| `generate-executive-financial-report` | `sidefx:capabilities` | `Import generate-executive-financial-report` | Promotion flight step 5.2 (target `generate-executive-financial-report-compose-clone`) |
| `analysis-read-estate-model-identity` | `sidefx:capabilities` | `Import analysis-read-estate-model-identity` | Promotion flight step 5.7 (target `analysis-read-estate-model-identity-compose-clone`) |

| Item | Binding |
|---|---|
| Declaration read | `read-declared-capability-document` `{capabilityId, namespaceId}`, the import the policy declares (`policy/workbench` `compose.promotion.import`) |
| Answer contract | `workbench/compose/imported-declaration` v1 |
| Card pins | `sql-database-reader` on `sfx-estate-database`: the source's newest `model.capability_version` (revision, definition digest, name) |
| Draft writer | The website's Compose code at the deployed commit: `src/server/workbench/compositions.js` (`create`, `changeMeaning` with intent `import`) and `src/lib/composition.js` (`place`, `revised`, `moveTo`, `candidateDigest`) |
| Store | The live consumer content store `https://sfxweb878efc24.blob.core.windows.net`, container `content`, through `src/store/content` with Azure CLI authentication. Every document is validated against `workbench/composition` v4 and `workbench/composition-revision` v2 on write and on read |
| Storage | `compositions/p565de6d4ebcd408b935904d21dc62183.<compositionId>.json` and `composition-revisions/…<compositionId>.<revision>.json` |
| Store access | The executor's Azure CLI identity `sjones@bpmsoftwaresolutions.com` holds `Storage Blob Data Contributor` on the container `content` of `sfxweb878efc24`. This plan's approval authorizes the assignment if it is missing |
| Estate session | The installed `sfx-api` CLI, authenticated as the principal |
| Script | `flight-work/frontier-compose-draft-20261115/work/create-draft/compose-draft.mjs <source>` |

## 3. Draft contract

A draft holds:

- the candidate at revision 1;
- the source capability placed as card `c1` at the grid origin, pinned at the source's current revision and definition digest, with its root scenario's input and outcome contracts;
- `candidate.source`, the complete authority as the read answered it, with its capability ID, namespace, revision, document digest, read run, read time and reader.

`canonicalCandidate` covers the source's identity, revision, digests and whole document. Its provenance stays outside the digest. The kept revision records intent `import`.

A read whose answer fails the contract, names another capability, or reports an uninstalled document creates no draft. A pin whose revision differs from the read's current revision creates no draft. Neither is retried silently.

## 4. Execution sequence

### Step 1 — pin-plan-and-access

**Inputs:** the authorized revision of this plan, the authenticated session, section 2.

1. Read this plan with `read-flight-plan` and verify SHA-256 of UTF-8 `objective + NUL + stepsJson` against its retained digest. If a `read-flight-plan` run is admitted but never dispatched, read the same `evidence.flight_plan` row through `sql-database-reader` on `sfx-identity-database` in bounded chunks and verify the same digest. Obtain approval for that revision and begin its recording.
2. Check store access: list `compositions` with the principal's prefix through `src/store/content`. If the store answers 403, run `az role assignment create --assignee sjones@bpmsoftwaresolutions.com --role "Storage Blob Data Contributor" --scope /subscriptions/878efc24-f06f-4255-83c0-2d38e71dc51c/resourceGroups/sidefx_group/providers/Microsoft.Storage/storageAccounts/sfxweb878efc24/blobServices/default/containers/content`. Then repeat the listing every 30 seconds, at most 20 times, until it succeeds.

**Output and acceptance:** the plan digest is verified, the recording has begun, and the listing succeeds. The assignment, if made, is retained with its ID. No document is written in this step.

### Step 2 — read-sources

**Inputs:** step 1, the sources in section 2.

For each source:

1. Run `read-declared-capability-document` `{capabilityId, namespaceId}`. Hold the answer to `workbench/compose/imported-declaration` v1 and require `capabilityId` and `document.capabilityId` to equal the source.
2. Read the card pins with `sql-database-reader`.

**Output and acceptance:** each answer and its pins are retained by their run IDs, with the document digest and the current revision.

### Step 3 — create-drafts

**Inputs:** the answers and pins from step 2.

For each source, run `compose-draft.mjs <source>`:

1. Create the composition with `compositions.create(principal, title)`.
2. Apply the import with `compositions.changeMeaning(principal, id, 0, …)` and intent `import`, as section 3 specifies.
3. Read the draft back from the store.

**Output and acceptance:**

- The draft exists under the principal at candidate revision 1, with its revision kept.
- `candidateDigest` recomputed from the read-back candidate equals its stored digest.
- `candidate.source.document` is byte-equal (JSON) to the read answer's document.
- `candidate.source.documentDigest` and `capabilityRevision` equal the read's answer and pins.
- The draft's review page is `/admin/workbench/compose/<compositionId>/review`.

### Step 4 — land-drafts

**Inputs:** steps 1–3 and the identity-database references.

1. Retain local work through `register-run-evidence`, `append-run-trace-chunks` and `complete-run-evidence` (namespace `frontier:local-work`), and attach every run to the recording.
2. Complete the recording with:
   - the plan revision and digest;
   - the store-access disposition;
   - each draft's composition ID, revision, candidate digest, source document digest, source revision and read run;
   - the runs and deviations.
3. Read the recording back and verify it retains these results.

**Output and acceptance:** a truthful landing retains each draft's identity, which the promotion flight consumes. A source without a draft is reported with its actual reason.

## 5. Execution tools

Estate calls go through the installed CLI with JSON built in memory and a fresh idempotency key per call. Local work runs the scripts named in section 2 from the repository at the deployed commit. Outputs are not saved on disk; their runs retain them.

<!-- estate-plan-body:end -->
