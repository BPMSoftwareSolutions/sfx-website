# Flight foundation (estate, primary) — execution handoff

**Status: revision 5 landed (recording `1ddc8c3f-6ec5-45ac-817d-9bfed36b2dce`). The release is declared in the estate, the existing review holds foundation-pinned plans to it, and a foundation-composed plan was flown to COMPLETE by the existing flight capabilities.**

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-flight-foundation-estate-20261115` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `flight-foundation-estate-20261115` |
| Recorded revision | **5** (record run `b3b4e1a6-12cb-0eb3-4c67-ede51cab0741`; read back in `bb035ba4-77be-5bb4-9761-750e2098bc7c`) |
| Recorded digest | `83d067d71585c3be44c7873681f01bf7fafae12cb40e4924b19ed8de78cb3cc5` (SHA-256 of `objective + NUL + stepsJson`, recomputed from the read-back) |
| Brief digest | `sha256:5296ff30141044cb3efad35a9ab50117ce0af371d263f2dd3a525f7dfc7ab677` |
| Previous revisions | 4, digest `920eae3f57a1492016ecafe3c8590eeab183797f47a5bcc833aa56b1c1dcd6be`, recording `5e82930b-bff9-403c-88b5-f453e8054ad4`, closed STOPPED; 3 and 2 closed SUPERSEDED_PARTIAL; 1 never approved |
| Order | Second of two. Consumes the consumer release of commit `5111a03552b28bd4e7b1468c56ed5b12c8c89bb9` (foundation v2), landed in recording `d015b918-2ab0-4b7b-ba7d-845eda58cf4b` |
| Executor | One Frontier agent, using existing estate capabilities and local tools |
| Workspace | `C:\lab\repos\sfx-website`, branch `main` |
| Local working source | `flight-work/frontier-flight-foundation-estate-20261115/work/<step-id>/` |
| Receipts, evidence and transactional data | `sfx-identity-database` |

The body below is retained verbatim in this estate plan, together with its SHA-256. This Markdown is the owner's review document. The retained plan and its authorization govern execution.

<!-- estate-plan-body:start -->

## 1. Mission and proof

Declare the generic deterministic flight foundation in the estate, which is the primary path, through the estate's existing flight capabilities and its normal authoring path:

**the consumer's foundation release → retained in the estate as the declared release → the existing `review-flight-plan` held to it → a foundation-composed plan recorded, reviewed, approved, cleared, flown and closed by the existing flight capabilities.**

The estate's flight capabilities already work: they flew the consumer-composed DR proof to COMPLETE (`frontier-flight-foundation-dr-proof-20261115`, PROMISE_CLOSED). Nothing new is built around them. The release is retained with one `content-artifact-change`. The review gains the foundation's checks through one `engineering-change` of its existing procedure. Composition stays with the release's normative composer (`scripts/flight/compose.mjs`, entry point `composeRequest`). There are no fallbacks, defensive branches, recovery routes or retries.

**Revision 5.** Revisions 2–4 tried to run the consumer's composer inside the estate through new Node and C# bindings. That blocked the goal, and the owner stopped it. Revision 5 takes the simple path. The binding declarations those revisions left in the estate are unused and listed in revision 4's landing.

**Inexpensive execution.** Every estate call is one bounded attempt; an unanswered call is recorded and never waited on. Evidence is referenced by run ID in the landing.

## 2. Bound inputs

| Item | Binding |
|---|---|
| Foundation release | The release document of commit `5111a03` (`node scripts/flight/release.mjs 5111a03`), canonical digest `sha256:35090585dd0e62279fc130b39cfdab7f99282ed4e9322602e810dd78559faf2e`: foundation `sidefx-flight-foundation` v2 `sha256:0e7d45740f3564ce7ea7ff17bcf380a7d8557953bc0dc66cd2c949a91f9e6d97` |
| Release record | `apply-declared-change` `content-artifact-change`, `artifactKind` `flight-foundation-release:sidefx-flight-foundation:v2`, text the canonical release document |
| Review revision | `work/hold-review-to-foundation/review_flight_plan_step.sql`, SHA-256 `f42857deed20fe2b9a5e43e4fe6d01871417171e373e6ff36cd36f4bc745fe33`. It is the current procedure (SHA-256 `02191ce7…`, run `dd3148b0-ebb5-5482-7d72-f4f4b3cfa799`) with three checks for plans whose header pins `sidefx-flight-foundation`. Frontier steps are reviewed by their action pin instead of as `STEP_CAPABILITY_UNKNOWN` (`STEP_ACTION_UNPINNED` when the pin is incomplete). A forbidden transition (`recover`, `retry`, `fallback`, `waitWhen`, `alternate`, `skip`) in a step or its `expect` is `ROUTE_NOT_PERMITTED`. A pin that differs from the declared release is `FOUNDATION_UNDECLARED`. Plans without the pin take exactly today's path. `CREATE OR ALTER` keeps the procedure's permissions |
| Requests | Built by `work/hold-review-to-foundation/requests.mjs` and bound in section 3 by input digest |
| Primary proof mission | `work/declare-estate-composer/primary-proof-mission.json` (`sha256:ed2074650147e1e402ec10b06b7801b9af46dfab547c673da91878543e68e79c`), agent and promise `frontier-flight-foundation-primary-proof-20261115`, composed by the DR tool to plan `sha256:aae65c2999b99f8dabc7d62a481ee3b3713a4ed5f7c3302457fb7f3aac2258d9` and record digest `bab8173a726a2f8c39c36ad4259d18df62f6dca2c31381b7a7341a2ca156e27a` |
| Reference plan | `authoring-release-checks-20261115` (no foundation pin): its review must be the same before and after the revision |

## 3. Execution sequence

### Step 1 — pin-revision

**Inputs:** the authorized revision 5, the authenticated session.

Read this revision, verify its digest, obtain approval and begin its recording. Recompute the release document from the commit and verify its digest equals section 2.

**Output and acceptance:** the recording is begun and the release digest equals section 2.

### Step 2 — declare-release

Retain the release document: `apply-declared-change`, input digest `sha256:6be95dd61089841d3046f07ac4d02f09b9a88b66d6607fc9968e57fdbc65e95c`.

**Output and acceptance:** `$.disposition` COMMITTED.

### Step 3 — hold-review-to-foundation

| Order | Request | Capability | Input digest | Acceptance |
|---|---|---|---|---|
| 1 | review the reference plan before | `review-flight-plan` | `{principalId, agentId: authoring-release-checks-20261115}` | answers a verdict |
| 2 | retain the review source | `apply-declared-change` | `sha256:39687e134fa262b4b4d1d1d1f8af585bcf8495dde18492d53178d027cee8f7ff` | COMMITTED |
| 3 | `engineering-change` preflight | `apply-declared-change` | `sha256:34e99388c5e6726b29ae7204c2f2497ead4e0d1ec8db66497eafff35e95588a8` | admitted, no refusal |
| 4 | `engineering-change` commit | `apply-declared-change` | `sha256:29159fd176599d6a0bb7bf153f655d5b6e6b6110b0ff05b34aa79c03925d4ffc` | COMMITTED |
| 5 | read the definition back | `sql-database-reader` | `sha256:aefacf79fac62f27b7027d7550633c5433eb897a824256ea0db9c7a0032d4d47` | equals the source |
| 6 | review the reference plan after | `review-flight-plan` | as order 1 | the same verdict and finding codes as order 1 |

### Step 4 — prove-primary-flight

Through the existing flight capabilities, with the DR tool's exact estate inputs:

1. Retain the promise (`sha256:9782394da0ce52e43719a826f80b0bcb273f0023e6ab42273c8c6721d9c56f8d`), which must answer COMMITTED.
2. Record the plan (`sha256:2f30857e6b8171491f6fd68d53a0b3a7e4f00cdbe0d6766a5902f0c67b50f0f1`), whose digest must be `bab8173a…`.
3. Read it back; it must be byte-identical.
4. Review it, which must answer CONFORMANT.
5. Approve it with this plan's owner statement.
6. Resolve its clearance, which must answer CLEARED.
7. Fly it with `fly-flight-plan`, which must answer COMPLETE.
8. Read its closure, which must answer PROMISE_CLOSED.

**Output and acceptance:** a foundation-composed plan is reviewed by the foundation and flown to COMPLETE by the estate.

### Step 5 — qualify-review

1. Review `frontier-compose-draft-20261115` revision 2 again, which must answer CONFORMANT.
2. Run two tampered projections of the primary plan, each under its own qualification identities: retain its promise, record it, review it.
   - **Route case:** `waitWhen` added to step `read-dsl-pin`; promise `sha256:b092bbea7467a2eb48616d5380f3701c711d8cc6c9ddcc00258889fef7b95080`, record `sha256:d9c0c42283737ef41fb3c6b9f7c55525646e1d75c3939b5b8e07896de5c59153`. Its review must answer NOT_CONFORMANT with `ROUTE_NOT_PERMITTED`.
   - **Pin case:** a foundation digest of zeros; promise `sha256:c11e4b7d2fc54dbba7744a6e6ce8c086f3cc82de86eff401aa4b17a5a09311f3`, record `sha256:69d0a74a83a7f7039d431f325fcf0e5a739014b3cc34af84550d4e5424cf150c`. Its review must answer NOT_CONFORMANT with `FOUNDATION_UNDECLARED`.

**Output and acceptance:** as stated in each item.

### Step 6 — land-estate-declaration

1. Commit this flight's working files on `main` and push; this plan's approval covers the push.
2. Complete the recording with the plan revision and digest, the release record, the review revision, the proof flight and its closure, the qualification and the deviations, each by run ID.

**Output and acceptance:** the retained landing shows the foundation release declared in the estate, the existing review held to it, and a foundation plan flown to COMPLETE by the existing flight capabilities.

<!-- estate-plan-body:end -->
