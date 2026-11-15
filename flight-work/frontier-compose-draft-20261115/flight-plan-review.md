# Composition draft flight — review

**Status: revision 3 LANDED (recording `987f47b2-97f3-4385-aa22-9b675e0332fb`): approved "approved", all four steps passed, every obligation established. Two saved drafts, `mrlnix4d1ejn6` and `mww2eo4tdw6xg`, are the outputs for Compose promotion. See [Landing](#landing).**

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-compose-draft-20261115` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `compose-draft-20261115` |
| Recorded revision | **3** (record run `29c6c5ac-fea5-28a9-5d84-72de9949c0c4`; read back in `291ee65a-0fe3-8f3b-bb14-c595f91e25e9`) |
| Recorded digest | `32de57cbbb043d2aceea7d91b65f2bfcdec140673a63b7d65264de341ec1fc40` (SHA-256 of `objective + NUL + stepsJson`; equal to the composer's `execution.recordDigest`) |
| Composition | Mission `flight-work/frontier-compose-draft-20261115/work/plan/mission-revision-3.json`, built by `work/plan/revision-3.mjs`, composed by `scripts/flight/compose.mjs`; foundation `sidefx-flight-foundation` v2 `sha256:0e7d45740f3564ce7ea7ff17bcf380a7d8557953bc0dc66cd2c949a91f9e6d97`; plan `sha256:6de26eae66234f544eb93ee5d633a44e192402aa6ae494c5020aadc706ca8112` |
| Review | run `564b8bd5-ef6f-6788-e838-5d61756cbf07` |
| Receipts, evidence and transactional data | `sfx-identity-database` |

Revision 3 is composed, not written: the estate retains its projection (`stepsJson`) at the digest above, and this document is generated from the same mission.

## Revision 3

Revision 3 supersedes revision 2 (digest `adbecde9331dc2dc8038b52e6ac66fa10034aa42b37ed512eb1b1b5c93451515`), which was never approved or flown. It changes one pin: `grant-store-access` runs its script at `sha256:d3240379e4d07d129d337d0b2f813e32b7447e3fe94b0015edfdd83788f5ca44` instead of `sha256:186c619a0319552de18eb8c2bbb0ef945638301e600d7496c82bdd2acb7875aa`. Everything else is revision 2's mission (`test/fixtures/flight-missions/composition-draft.json`), and the promise is unchanged.

Discovered before revision 2 was approved (2026-11-15):

- **The role name was split.** On Windows, `az` is `az.cmd`. Node runs it through `cmd.exe`, which gets the arguments joined by spaces and unquoted. A read-only `az role assignment list` with revision 2's argument passing answered `unrecognized arguments: Blob Data Contributor` (exit 2). The corrected script quotes each value on Windows, and the same passing answered the list (`[]`).
- **The executor held no blob data role.** Owner on the subscription and User Access Administrator at the root are management roles; neither reads blobs. The account allows public network access with no IP rules, and shared-key access is off, so an Entra data role is the only gate.
- **Role propagation.** A new assignment can take minutes to reach the data plane, and `prove-store-access` runs right after `grant-store-access` with no wait. The assignment is therefore made before the flight opens, by the owner (the executor's tool policy refused it). Step 1 then answers the existing assignment as it stands, and step 2 lists with a role that has already propagated.

## Objective

Create saved, principal-owned Capability Composer drafts from declared capabilities through the website's own Compose code and the existing declaration read, verified by read-back, as the input of Compose promotion.

## Steps

| Step | Executor and action | Input | Acceptance | Establishes |
|---|---|---|---|---|
| `grant-store-access` (after none) | frontier: `flight-work/frontier-compose-draft-20261115/work/create-draft/grant-store-access.mjs` at `sha256:d3240379e4d0…`, input `grant-store-access-input.v1`, output `grant-store-access-output.v1` | `{"assignee":"sjones@bpmsoftwaresolutions.com","role":"Storage Blob Data Contributor","scope":"/subscriptions/878efc24-f06f-4255-83c0-2d38e71dc51c/resourceGroups/sidefx_group/providers/Microsoft.Storage/storageAccounts/sfxweb878efc24/blobServices/default/containers/content"}` | `$.scope` equals `/subscriptions/878efc24-f06f-4255-83c0-2d38e71dc51c/resourceGroups/sidefx_group/providers/Microsoft.Storage/storageAccounts/sfxweb878efc24/blobServices/default/containers/content` | `store-access-granted` |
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

## Estate review of revision 3

Verdict **CONFORMANT**.

No findings.

## Landing

**LANDED**, 2026-11-15 21:56:48Z–21:58Z, by `work/fly/fly.mjs` from commit `9504a73907713ff93d5ebee88ff48c4784094ae1`.

| Part | Run |
|---|---|
| Read the plan (revision 3, digest verified) | `8b032db9-dfdc-e31e-7614-295e28697d7f` |
| Approve ("approved"; clearance CLEARED) | `57fc711d-8327-761b-3266-9dc0e30df170` |
| Begin recording `987f47b2-97f3-4385-aa22-9b675e0332fb` | `1638aa83-7323-0fc6-3fe1-d87a781098b1` |
| Retain local work (`local-c75e323f-8aaa-4e77-8498-2bea59022b61`, material `b1d70302e1c50cbdd98ad5dcb362d04849a6a4bb74c538718ead47c6a2512362`, verified; 15 runs attached) | register `0a299458-16dd-006a-2f0c-d80fcbe74078`, append `d20f2f44-909c-0ef3-cac6-fdc1d92c54f3`, complete `3a1d36a4-31ff-eaa9-bc2f-3caf1e7a096d`, read `9ae08904-b6a6-28b8-f806-8708356086b5` |
| Complete the recording (COMPLETED) | `416758d1-a469-955a-ff25-42c49d8c72ab` |
| Read it back | `d73ee581-0daa-ac32-c4ac-3dff79ec529f` |

| Step | State | Result |
|---|---|---|
| `grant-store-access` | passed | Answered the owner's assignment `7408c6d3-86bc-4fbf-9faa-0af647451f9a` at the container scope |
| `prove-store-access` | passed | Listing `ok`; one composition existed before the drafts |
| `create-draft-financial` | passed | Draft `mrlnix4d1ejn6`, candidate revision 1, digest recomputed, source lossless (declaration read `b01710ba-1847-929c-8c5f-80f9c98941e9`, pins `6498cc0b-f7c6-6a3c-4030-49fb19f87f55`) |
| `create-draft-unrelated` | passed | Draft `mww2eo4tdw6xg`, candidate revision 1, digest recomputed, source lossless (declaration read `98b2d452-b85d-456d-a5a2-78e3f5c74ee8`, pins `be97de86-8511-0cc4-6579-3f192ecc42b3`) |

Outputs for `frontier-compose-promotion-20261115`:

- `financial-draft` (deploy-and-prove-reuse 5.2): `mrlnix4d1ejn6`, `/admin/workbench/compose/mrlnix4d1ejn6`, candidate `sha256:2eb161a960e84f7c4e3f95fe26be6cca66f374bc270da215e9be6a390ac377d7`, document `sha256:d175f47dce28d15ecfad476209a76f134c030e399daaa17e019e5509a701cad4`
- `unrelated-draft` (deploy-and-prove-reuse 5.7): `mww2eo4tdw6xg`, `/admin/workbench/compose/mww2eo4tdw6xg`, candidate `sha256:f730925a66022d8cbe30a2255743ee9f98e93a368a3b22d4f26fe15e500cf12a`, document `sha256:2cbb84ed5164976afbf31a9b6bf1708dc94ff8d7cbe93ade68f79133610df52f`

Deviations, retained in the landing: D1, revision 2 was superseded before approval (the role-name split); D2, the owner made the role assignment after the executor's attempt was refused by its tool policy; D3, the owner-allowed pre-open reads and probes, each an event of the local-work run.
