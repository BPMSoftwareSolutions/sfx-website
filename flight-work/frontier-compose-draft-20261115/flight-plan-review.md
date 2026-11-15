# Composition draft flight — review

**Status: revision 2 recorded, composed by the flight foundation v2. Estate review: NOT_CONFORMANT (4 findings). Execution awaits the owner's authorization.**

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-compose-draft-20261115` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `compose-draft-20261115` |
| Recorded revision | **2** (record run `47a21613-47de-e3ea-18b2-1a2997141b7a`; read back in `011ead04-9173-b915-20cc-7d841ae3b0f2`) |
| Recorded digest | `adbecde9331dc2dc8038b52e6ac66fa10034aa42b37ed512eb1b1b5c93451515` (SHA-256 of `objective + NUL + stepsJson`; equal to the composer's `execution.recordDigest`) |
| Composition | Mission `test/fixtures/flight-missions/composition-draft.json`, composed by `scripts/flight/compose.mjs`; foundation `sidefx-flight-foundation` v2 `sha256:0e7d45740f3564ce7ea7ff17bcf380a7d8557953bc0dc66cd2c949a91f9e6d97`; plan `sha256:4670ab773e36cf41782bda6e22eb56397364183b75d22326a2d1c7d51eff1b92` |
| Review | run `76072957-2fb0-5ecf-41c9-7aa95470c7b9` |
| Receipts, evidence and transactional data | `sfx-identity-database` |

Revision 2 is composed, not written: the estate retains its projection (`stepsJson`) at the digest above, and this document is generated from the same mission. Revision 1 (digest `122f0c735bbdc592f0549d1afe70ad62b098a146a699ab6e151a645a4942261a`) was written by hand and is superseded.

## Objective

Create saved, principal-owned Capability Composer drafts from declared capabilities through the website's own Compose code and the existing declaration read, verified by read-back, as the input of Compose promotion.

## Steps

| Step | Executor and action | Input | Acceptance | Establishes |
|---|---|---|---|---|
| `grant-store-access` (after none) | frontier: `flight-work/frontier-compose-draft-20261115/work/create-draft/grant-store-access.mjs` at `sha256:186c619a0319…`, input `grant-store-access-input.v1`, output `grant-store-access-output.v1` | `{"assignee":"sjones@bpmsoftwaresolutions.com","role":"Storage Blob Data Contributor","scope":"/subscriptions/878efc24-f06f-4255-83c0-2d38e71dc51c/resourceGroups/sidefx_group/providers/Microsoft.Storage/storageAccounts/sfxweb878efc24/blobServices/default/containers/content"}` | `$.scope` equals `/subscriptions/878efc24-f06f-4255-83c0-2d38e71dc51c/resourceGroups/sidefx_group/providers/Microsoft.Storage/storageAccounts/sfxweb878efc24/blobServices/default/containers/content` | `store-access-granted` |
| `prove-store-access` (after `grant-store-access`) | frontier: `flight-work/frontier-compose-draft-20261115/work/create-draft/prove-store-access.mjs` at `sha256:86a72a25b6c6…`, input `prove-store-access-input.v1`, output `prove-store-access-output.v1` | `{"blobEndpoint":"https://sfxweb878efc24.blob.core.windows.net","container":"content","principalKey":"p565de6d4ebcd408b935904d21dc62183"}` | `$.listing` equals `ok` | `store-access-proven` |
| `create-draft-financial` (after `prove-store-access`) | frontier: `flight-work/frontier-compose-draft-20261115/work/create-draft/compose-draft.mjs` at `sha256:549e73b399c6…`, input `compose-draft-input.v1`, output `compose-draft-output.v1` | `{"caseId":"generate-executive-financial-report"}` | `$.state` equals `DRAFT_CREATED` | `financial-draft-created` |
| `create-draft-unrelated` (after `prove-store-access`) | frontier: `flight-work/frontier-compose-draft-20261115/work/create-draft/compose-draft.mjs` at `sha256:549e73b399c6…`, input `compose-draft-input.v1`, output `compose-draft-output.v1` | `{"caseId":"analysis-read-estate-model-identity"}` | `$.state` equals `DRAFT_CREATED` | `unrelated-draft-created` |

## Obligations

- `store-access-granted`: The executor holds Storage Blob Data Contributor on the live content container.
- `store-access-proven`: The executor lists the principal's compositions in the live content store.
- `financial-draft-created`: A saved draft carries the complete imported authority of generate-executive-financial-report, verified by read-back.
- `unrelated-draft-created`: A saved draft carries the complete imported authority of analysis-read-estate-model-identity, verified by read-back.

## Outputs

- `financial-draft` from `create-draft-financial` `$.draft`, for frontier-compose-promotion-20261115 deploy-and-prove-reuse 5.2
- `unrelated-draft` from `create-draft-unrelated` `$.draft`, for frontier-compose-promotion-20261115 deploy-and-prove-reuse 5.7

## Constraints

- Creates drafts only: no promotion, no estate declaration, no consumer code change.

## Estate review of revision 2

Verdict **NOT_CONFORMANT**. These findings are the input of the estate foundation flight (`frontier-flight-foundation-estate-20261115`), which holds the review to the foundation.

| Step | Code | Detail |
|---|---|---|
| `grant-store-access` | `STEP_CAPABILITY_UNKNOWN` | (none) |
| `prove-store-access` | `STEP_CAPABILITY_UNKNOWN` | (none) |
| `create-draft-financial` | `STEP_CAPABILITY_UNKNOWN` | (none) |
| `create-draft-unrelated` | `STEP_CAPABILITY_UNKNOWN` | (none) |
