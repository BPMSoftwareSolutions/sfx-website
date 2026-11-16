# Estate authoring alignment — deterministic repair flight

**Status: planning only. Revision 4 links every planned duration to retained identity-database evidence. It plans the first ten-minute flight; the full repair is not supported inside one ten-minute clock. Nothing is approved and nothing has flown.**

| Field | Value |
|---|---|
| Plan / agent ID | `frontier-estate-authoring-alignment-20261115` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `estate-authoring-alignment-20261115` |
| Estate revision / digest | **4** / `915cea8b6f1eba5e57298535a82d99a7fe6d0ada097f0b88fdef41ed83a09b41` |
| Body digest | `sha256:36d8269f6c227e39dec5a17796a761f7a9e03f2bab11d39e8486ef74b08487bc` |
| Recorded / read back | Record run `f4abf3d6-2972-dc09-5b69-c08cfe06a50f` (2026-11-15T17:31:38Z); read-back run `8493cb72-44af-8f22-f609-7e27ca76ebe0`: digest recomputed equal, retained body equal to this document |
| Supersedes | Revision 3, `0b05774e4a853aec51ac766e449bea2d2d7639b280349c058d264958baa94258` (one wrong statement about retained target reads, corrected here; timing unchanged). Revision 3 superseded revision 2, `5522ab631f8b7765b2cbb3c761709473b485ad135e79e0acdc0118f5b85a1209` (unmeasured allocations) |
| Executor | One Frontier agent using existing estate capabilities and the local coding environment |
| Workspace | `C:\lab\repos\sfx-website`, main |
| Consumer reference commit | `c7986f5ba1a439222a1e135b385600140a9c27f9` |
| Local working source | `flight-work/frontier-estate-authoring-alignment-20261115/work/<step-id>/` |
| Receipts, evidence and transactional data | `sfx-identity-database` |
| Planning evidence for this revision | Local-work runs `local-7f391ada-92dd-4fcd-98cb-956824b9fa17` (timing basis) and `local-7870ddfd-a5c2-47b5-8705-015007957fc8` (correction) |

The marked body is retained verbatim in the estate plan with its digest. This file is the handoff document.

<!-- estate-plan-body:start -->

## Mission and fixed execution path

**Use the consumer’s established authoring capabilities to repair the estate’s authoring capabilities.** The consumer is the DR authoring tool for this mission; the estate is the change surface and becomes the normal authoring path after qualification.

Mission path: **pin the consumer foundation and estate targets → import the estate declarations into consumer authoring → construct the repair candidates → compose their deterministic repair steps with the consumer foundation → compile, apply and read back through existing estate capabilities → compare both paths under the same contracts and cases → prove estate authoring and reuse → land.**

The consumer’s current semantics and acceptance are the reference. Frontier work supplies the necessary repair source and declaration data through that foundation. The consumer constructs, validates, digests and composes; existing estate mechanisms apply effects. Model identity is execution metadata.

**This revision plans one flight: the first.** It pins the plan, the consumer reference and the nine target declarations under one recording and lands the measured result. Section 3 gives the evidence for that scope. Section 5 lists the rest of the mission and what evidence exists for each part. No repair is made by this flight.

## 1. Pinned reference and repair targets

The reference consists of `src/lib/authoring.js`, `authoring-flight.js`, `authoring-evidence.js`, `authoring-profile.js`, `authoring-projection.js`, `json-schema.js`, their registered contracts, evaluation/profile policy and existing generic observations.

| Reference group | Count | SHA-256 of sorted file/digest manifest |
|---|---:|---|
| Six foundation modules above | 6 | `45356cfdbbbf5232ab19fdb818142cc4877b02e7eeb1fbd0acaf77a036aa449d` |
| Authoring and flight contracts | 33 | `33febd1d1ae4ebdcc85373032e2f0f22913f856b3b5f86b1bf3debea7c2fc49f` |
| Existing authoring JSON corpus | 242 | `811018a78390bbe9d8aedff7c693c6b9323914c2a2e550b265d1b4516a436189` |
| Existing authoring observation helpers | 2 | `4480ede3d60d5b7dedfb1d4e8df719917678d91b763a9d5f2bf4dd094ad93cfb` |
| Workbench/evaluation policy | 2 | `af75055986d613b351ab919b9e9088a58956d4ad0f5504c3f979eb403f76ec0b` |

Manifest calculation: sort forward-slash relative paths lexicographically; form objects `{path,digest}` with `digest` equal to `sha256:` plus SHA-256 of exact file bytes; hash UTF-8 `JSON.stringify` of that array. Contract membership is `contracts/workbench/authoring*.schema.json`, all files under `contracts/workbench/authoring/` and `contracts/workbench/flight/`, plus `contracts/observed/authoring*.schema.json`. Corpus membership is every file under `test/fixtures/authoring*` directories and matching top-level authoring files. Helpers are `test/helpers/authoring-flight.js` and `authoring-measure.js`; policy is `src/policy/workbench.json` and `authoring-evaluation.json`. The bytes are the pinned commit’s blobs.

**Reference state measured at planning (2026-11-15T17:17Z, retained in the planning evidence run).** All five manifests reproduce from the blobs of commit `c7986f5`. Main was at `0f2303a0848d545ef4b9765f3c53ad3cc702f281`: four groups are identical there; the policy manifest is `477a1063eda27c873194c5a4538794b096e6240be643d5c758040de615076414` because `src/policy/workbench.json` gained the `compose.promotion` member. Its `authoring` member is identical. The reference stays pinned to `c7986f5`; a flight that runs consumer functions must run them from that commit or record a re-pin first.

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

**These nine digests have no identified source run.** Revisions 1 and 2 state them without naming the read that produced them. For this principal, no retained run output since 2026-11-10 carries the assemble digest other than reads and records of this plan (query run `74f57541-6b35-585e-67be-92f8222abd78`). Revision 2 also reported 841 catalog capabilities and `{input:string,estate_model_pk?:integer}` inputs for the feature, assembly and proof contracts; those statements carry no run identity either. The first flight reads the nine declarations under its recording and records where each pinned digest occurs, or that it does not.

**They are not the procedures’ definition digests.** The nine procedure sources were read under this principal on 2026-11-15T03:44–03:46Z, before revision 1. None of the retained definition digests equals its pin (query run `6b0ba812-56b5-08a7-84f8-c930e7ea12cc`):

| Target | Retained `read-declared-object-source` run | Definition digest then |
|---|---|---|
| `…-assemble` | `32a67770-7a9c-b3d1-0ecd-906b0a6cdcf2` | `sha256:cb4bbd45b95a5dc7d60f994d5080a7d22410819319afc1142bf4768a1cfda680` |
| `…-clone` | `46c8f7f0-293e-033f-ca46-b29c08ae547d` | `sha256:c3fe7833892de464b56f5cb187aa52be31ff7dac80694fdf57c5c35c2aed9dfc` |
| `…-contracts` | `c8c96721-5013-d2e0-9a0a-3d5539442eca` | `sha256:1f0b8764e1693e5c49a0b63b9a84fe6b02dc71e4c3e53fa46f02a3b1c6b32ef7` |
| `…-decompose` | `8c68f139-d0e1-2e16-a8f0-a93cfe9df517` | `sha256:38b0cba24a04b1732bef412f5bf1cf8a3a7209e8896c57773f5df8842a5c45ce` |
| `…-draft` | `e1b0fc15-2a19-612b-7399-e0a050e7f73b` | `sha256:66446f310d0bf9c096dff20a8fa78c3c22333eb0ba0470e20080932b1d8b2c6d` |
| `…-feature` | `78ee7588-d31c-0796-062d-d9955c9cde7f` | `sha256:e35623265648585fc2fc20a3f134d31fda444e8c3f462398247aab7429c8a53f` |
| `…-mechanic` | `cd733cc9-6c45-70fd-a7da-ee10292ab954` | `sha256:d5c7c2624c9ac2f7f301fbdf71e9cfd94cd784d956f4dc8b8d4badb692b67f9d` |
| `…-proof` | `a3839fd6-dc8b-6e77-e211-9543eab307da` | `sha256:ba24a4f9bd066681f8f3c06a2f238f40ab37d8d6b1ee605a146c7918ddf18f58` |
| `…-scaffold` | `57cb0997-bc2c-238e-0a68-4539b0db73d2` | `sha256:eda7ca545e81bd513a8c5c6210c56a80dd4c9430f45e61135fbcc314cc6837fc` |

Revision 3 said no retained read of the nine targets preceded revision 1. That was wrong: the search behind it covered only part of the day. This revision corrects it; the correction is retained in run `local-7870ddfd-a5c2-47b5-8705-015007957fc8`. No timing figure is affected.

## 2. Required alignment

This is the mission’s acceptance. It is unchanged from revision 2.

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

## 3. Ten-minute SLO: what the retained evidence supports

### 3.1 Finding

Revision 2 allocated 45, 105, 180, 150 and 90 seconds plus a 30-second allowance. Those figures were assigned, not measured, and its source and contract references did not support them. This revision withdraws them. Every duration below is derived from completed runs retained in `sfx-identity-database`, named by run identity. An operation with no comparable retained execution is named and carries no duration.

Three measured facts set the scale:

1. **One estate call costs the executor a fixed 5.0 s at the median and 6.9 s at the 90th percentile, on top of the call’s own wait.** Measured over 148 consecutive pairs of sequential calls through the installed client.
2. **Every run is also attached to the recording, which is a second call.** A read that the flight keeps as evidence therefore costs about 12 s expected and 28 s conservatively.
3. **The only retained execution of “author, install and read back one estate capability” took 1,811 s** (run `local-a806c8b8-d786-4c41-bdc0-0cd82c6215ce`, acceptance met). This mission has up to ten such units.

**The mission is not supported inside one 600-second clock.** The reads, recording and landing of revision 2’s step 1 alone come to 380.8 s expected and 717.6 s conservative, against its 45 s target, before any import or case evaluation. Authoring one repair exceeds three clocks on the only comparable.

**The owner’s SLO is unchanged at elapsed time strictly below 600 seconds.** What changes is what one clock covers: one flight, meaning one recording from its first execution action to its confirmed landing. Revision 2 ran one clock across the whole mission, and the evidence does not support that. Work that does not fit a flight is reported as the remaining gap and flown under a successor revision. This revision plans the first flight: 37 estate calls, **242.4 s expected and 454.7 s conservative**, leaving 145.3 s.

A measured run supports an estimate. The flight still has to meet the SLO, and its own retained timing decides whether it did.

### 3.2 Timing basis

Source: `evidence.run` joined to `evidence.run_completion` in `sfx-identity-database`, read through `sql-database-reader`. Scope: principal `565de6d4-ebcd-408b-9359-04d21dc62183`, admissions from 2026-11-01T00:00Z to 2026-11-15T17:15Z, runs whose retained state is `completed`. **Wait** is run end minus admission, which is what a caller waits once the estate admits the call. Percentiles are values of actual retained runs. The retained events of each named run carry its exact input by digest, the provider profile that executed it, its start and end times and its outcome: `sfx-api run <ID> --events`.

| Capability | Completed / admitted | Wait p50 | Wait p90 | Slowest | Run at p50 | Run at p90 |
|---|---:|---:|---:|---:|---|---|
| `read-flight-plan` | 70 / 72 | 2.0 s | 5.5 s | 41.7 s | `297f4317-b37d-7189-703a-8f49088caef8` | `aeb98dd0-c532-ec3c-a624-0cb73073464a` |
| `record-flight-plan` | 90 / 91 | 3.0 s | 8.1 s | 63.9 s | `cdba9045-3b0b-1ea5-6172-1dc3d5b06192` | `aa24076e-9b37-054b-807e-9c3a159359b9` |
| `review-flight-plan` | 121 / 121 | 4.8 s | 10.0 s | 175.4 s | `b31de43b-1df8-60b5-450f-a34a21cbac05` | `572ba125-a407-fcb4-d9e7-d652c39557ad` |
| `approve-flight-plan` | 87 / 87 | 5.5 s | 15.5 s | 77.3 s | `aa42c50a-ce90-c6f4-495f-f8152a855b5d` | `e728dd44-fad0-ceec-52d8-9754542867bb` |
| `begin-flight-recording` | 4 / 4 | 3.8 s | 5.8 s | 5.8 s | `74a6d877-cbb1-5ea6-934e-5ba5e2484dc5` | `e4091aba-519c-3f7b-d867-0298fab74ca0` |
| `attach-run-to-recording` | 158 / 158 | 1.1 s | 1.8 s | 8.1 s | `8a7800aa-53c2-424b-df06-0ebc16746050` | `478c50cf-ab7d-b9a2-e1f9-ed69b78a05da` |
| `complete-flight-recording` | 3 / 3 | 2.0 s | 4.6 s | 4.6 s | `8eb6d25d-c3ab-dfce-f761-244fe6fa79e9` | `c836a534-5850-d182-3982-115aceb294e1` |
| `read-flight-recording` | 16 / 17 | 1.5 s | 2.3 s | 35.3 s | `6f7ecc48-af8a-96a0-d6f1-b28a90b63254` | `b7a0f270-f462-afd8-dbae-61cdb0fda43e` |
| `register-run-evidence` | 7 / 7 | 1.2 s | 4.5 s | 4.5 s | `9a7fa13a-daca-4a6a-441e-00b038a20506` | `f73d6fdb-02ad-0c98-70be-eb782f7a88d3` |
| `append-run-trace-chunks` | 7 / 7 | 1.3 s | 5.8 s | 5.8 s | `371f0f33-2fcf-9abe-5785-f9fe05ef3836` | `88eff538-5f1e-804c-4126-8e84eaf02f17` |
| `complete-run-evidence` | 7 / 7 | 0.8 s | 1.6 s | 1.6 s | `e811573d-ed81-95d5-4d89-1f4187790029` | `4d96f247-a6bc-3af7-2ed4-cd5826b6284f` |
| `read-run-evidence` | 13 / 13 | 1.2 s | 2.5 s | 3.2 s | `0911481e-43f4-7285-89c1-97ddf25552cc` | `8f002181-13ef-dd7b-1fae-e04868d988fe` |
| `read-declared-capability-document` | 641 / 646 | 1.0 s | 11.9 s | 3052.7 s | `1e03b79b-3ecd-e72b-91dc-4f77b77266f9` | `4a750c61-ec06-4d48-a5a5-24bca7c70f8a` |
| `read-declared-object-source` | 289 / 289 | 1.0 s | 6.9 s | 93.3 s | `79d2de76-c4d9-36c7-8114-59599bd51fe0` | `4be81105-5717-ef2a-d347-2d2b577abb7f` |
| `read-harness-authoring-state` | 35 / 35 | 3.4 s | 14.1 s | 67.4 s | `922b6e0d-f8bb-f089-e6fc-cd7d5fc14cdd` | `9254688a-abff-1e96-a789-c0507b72ca9e` |
| `compile-capability-dsl` | 67 / 67 | 20.3 s | 150.9 s | 387.4 s | `98917017-09ca-725b-a936-70ebcc77e85e` | `9bd570d7-00b8-d3c4-b0da-d71c3860c59c` |
| `apply-declared-change` | 521 / 546 | 4.2 s | 34.8 s | 376.2 s | `41addd18-89db-4b35-c7c3-7abb36eed47b` | `4906d98f-ed98-df90-c299-e3a8972803f2` |
| `analysis-capability-composition-feature` | 8 / 8 | 4.4 s | 135.5 s | 135.5 s | `28f03189-7c40-2cc0-fa1c-aab78e3a952e` | `5d923fe4-6c2c-714f-ad21-ac6160988ed1` |
| `request-capability-from-objective-v3` | 310 / 350 | 44.0 s | 147.7 s | 2139.4 s | `3784d0f4-fb98-5a33-91d1-5445bdf27731` | `5250aadb-2fac-0d09-e63f-db7a9b4e8c5a` |
| `verify-objective-fulfillment` | 8 / 8 | 18.5 s | 78.6 s | 78.6 s | `e83978d8-38d0-1604-a13e-ae3eef3ab89a` | `644d87c7-5d3c-347b-eea7-6e19374b99de` |

**No completed retained run in the window, so no duration:** the other eight targets (`…-contracts`, `-mechanic`, `-proof`, `-assemble`, `-scaffold`, `-decompose`, `-clone`, `-draft`), `project-consumer-execution-embodiment-plan`, `probe-for-each-echo`, and `compose-authoring-flight`, which this mission creates.

**Client fixed cost per sequential call.** From 148 consecutive pairs of `attach-run-to-recording` admissions in one session: admission-to-admission gap 6.2 s p50, 8.9 s p90, 12.8 s maximum. Subtracting the earlier call’s wait gives the fixed cost of the client around one call: **5,043 ms p50, 6,937 ms p90**, 10,980 ms maximum.

**Concurrency is not budgeted.** The largest retained group of reads admitted together is seven (19.3 s, first run `f1c88bfc-7e67-fb29-239d-266ea5dac982`), and their waits grew from 1.3 s to 14.2 s across the group. No retained execution issues nine or more at once, so every call is budgeted as sequential. The executor may issue independent reads together; the budget does not depend on it.

**Local command.** `reference-manifests.mjs` took 7,026 ms and 6,787 ms; both executions are events of the planning evidence run.

**Frontier step work**, from retained `frontier:local-work` runs of the sibling flight `frontier-compose-promotion-20261115`:

| Run | Step | Window | Acceptance |
|---|---|---:|---|
| `local-f4d4deee-91ee-4260-8a89-2b91dd5d0793` | Pin inputs, verify plan, reconcile prior attempts | 2,110 s | Met |
| `local-a806c8b8-d786-4c41-bdc0-0cd82c6215ce` | Implement, install and read back one capability: one 23,878-byte procedure and its declaration | 1,811 s | Met |
| `local-1b28804f-f26d-4bcc-8daf-e9b6ebe72210` | Connect the consumer review path | 1,273 s | Met |

| Timing evidence | Identity |
|---|---|
| T1 Per-capability waits | Query runs `3d68e62a-25c0-babf-49ad-685dbffeeea6` (statistics), `5f6edecd-a289-7e79-102c-2708b84e5294` (named runs) |
| T2 Client fixed cost and read groups | Query runs `5e8e2a0f-eaa7-4689-552f-66d927fca6b7`, `6cb4fd90-920d-2106-9aa4-cf544771d9c2` |
| T3 Local command and budget arithmetic | Local-work run `local-7f391ada-92dd-4fcd-98cb-956824b9fa17`, material digest `04a3f1d59d07cce6bfb9ef449d76a6e2cc687843358edd5fd489ff143eb5b837` |
| T4 Frontier step windows | Query run `d9221255-d762-5a33-a2d1-aa00c50d1733` |

T3 holds all of the above as eight events, with the script digests and the four failed read-only queries made while measuring. Its correction run `local-7870ddfd-a5c2-47b5-8705-015007957fc8` holds the nine retained source reads of section 1. Reproduce with `node flight-work/frontier-estate-authoring-alignment-20261115/work/plan-timing-basis/timing-basis.mjs`, `call-cycle.mjs` and `flight-budget.mjs`.

### 3.3 First flight budget

Rule: every estate call is sequential. **Expected** is the client fixed cost p50 plus the capability’s wait p50. **Conservative** is the fixed cost p90 plus the wait p90, so it assumes every call lands at its 90th percentile at once. A step’s target is its conservative sum. A local command counts at its largest retained measurement.

| Step | Estate calls | Expected | Target | Cumulative target |
|---|---:|---:|---:|---:|
| `pin-plan-and-reference` | 4, plus one local command | 39.6 s | 64.1 s | 01:04.1 |
| `read-and-compare-targets` | 9 | 54.6 s | 169.7 s | 03:53.8 |
| `retain-and-land` | 24 | 148.1 s | 220.9 s | 07:34.7 |
| **Flight** | **37** | **242.4 s** | **454.7 s** | **145.3 s inside the 600 s SLO** |

| Step | Call | Count | Expected | Conservative |
|---|---|---:|---:|---:|
| 1 | `read-flight-plan` | 1 | 7,026 ms | 12,456 ms |
| 1 | `approve-flight-plan` | 1 | 10,498 ms | 22,425 ms |
| 1 | `begin-flight-recording` | 1 | 8,868 ms | 12,716 ms |
| 1 | `read-run-evidence` | 1 | 6,204 ms | 9,475 ms |
| 1 | Local `reference-manifests.mjs` | 1 | 7,026 ms | 7,026 ms |
| 2 | `read-declared-capability-document` | 9 | 54,612 ms | 169,659 ms |
| 3 | `register-run-evidence` | 1 | 6,273 ms | 11,440 ms |
| 3 | `append-run-trace-chunks` | 1 | 6,309 ms | 12,779 ms |
| 3 | `complete-run-evidence` | 1 | 5,887 ms | 8,574 ms |
| 3 | `read-run-evidence` | 1 | 6,204 ms | 9,475 ms |
| 3 | `attach-run-to-recording` | 18 | 109,908 ms | 157,842 ms |
| 3 | `complete-flight-recording` | 1 | 7,032 ms | 11,567 ms |
| 3 | `read-flight-recording` | 1 | 6,536 ms | 9,231 ms |

Limits of this evidence, stated so the budget is not read as more than it is:

- **Small samples.** `begin-flight-recording` has four completed runs in the window, `complete-flight-recording` three, and the three evidence writes seven each. Their 90th percentile is their slowest run.
- **Long tails.** The slowest retained declaration read waited 3,052.7 s. No budget covers that; the deadline rule does.
- **The nine source reads and two change-family reads of revision 2’s step 1 are not in this flight.** With them the conservative sum is 717.6 s. They are the first item of section 5.

**Deadline rule.** One monotonic clock starts at the start of the first `read-flight-plan` call and stops at the end of the confirming `read-flight-recording`. Step 3 begins no later than 06:19.1 on that clock, which is 600 s less its 220.9 s target, with whatever steps 1 and 2 have completed. A call still open then is recorded by run identity as still running. Each step records actual start, end, elapsed milliseconds, target and the run identities that support it. A step over its target is a recorded step miss. A flight at or over 600 s is a recorded SLO miss; the mission is not extended silently and acceptance does not change.

### 3.4 The rest of the mission by the same evidence

Every later flight carries the same fixed cost for its own pin step, landing calls and the nine attaches of its own bookkeeping runs: **132.8 s expected, 206.1 s conservative**. What remains for work is 467 s expected and 394 s conservative.

| Remaining work | Comparable retained evidence | Evidence-derived size | Fits one flight? |
|---|---|---|---|
| Read the nine procedure sources and the two change-family contracts | 289 and 35 completed runs | 138.4 s expected, 262.9 s conservative, with attaches | Yes: 469.0 s conservative with the fixed cost |
| Import the nine declarations as consumer candidates | None. The consumer’s import takes a whole authoring document; no existing function builds one from an estate declaration and its procedure | No duration | Not established |
| Run the applicable cases through the nine estate components | Feature only: 8 runs, 4.4 s p50, 135.5 s p90. The other eight have no retained run. Which cases apply to which component, and how a case becomes each component’s input, is not specified | Feature: 15.6 s expected, 151.3 s conservative per case with its attach. Others: none | Not established |
| Author the repairs | One capability in 1,811 s. `project-consumer-execution-embodiment-plan` has no retained run | 1,811 s per unit on the only comparable; up to ten units | No. One unit exceeds three clocks |
| Record, review and approve a successor revision | 90, 121 and 87 completed runs | 28.4 s expected, 54.4 s conservative | Yes |
| Install one repaired unit: compile, three applies, two readbacks, six attaches | 67 compiles, 521 applies | 101.9 s expected, 368.3 s conservative. Its proof run is unmeasured for eight components | One unit per flight conservatively: 574.3 s with the fixed cost |
| Shared-contract parity | The registered suite took 342.1 s and 459.4 s in the sibling flight’s working logs (`checks-2.log`, `tests-1.log`). Run `local-3cb287d7-8534-4a46-8e52-b2f6b28c1cd9` retains the pass, not the duration. Live observation of the nine roles: none | At least 342 s locally, without identity-database timing | Not established |
| Estate authoring and reuse through OV3 | 310 completed runs | Two runs with attaches: 110.2 s expected, 326.7 s conservative | Yes: 532.8 s conservative with the fixed cost, before the documentation updates |

Counting only the parts that have retained timing, the mission needs this flight, a second read flight, one install flight per repaired unit and one reuse flight. Import, case evaluation, authoring and parity have no evidence-linked duration yet, and authoring is the largest of them.

**Rule for every later flight.** It is a successor revision of this same plan, recorded before execution. Its budget is computed by the rule in 3.3 from the basis current at that time. An operation with no comparable retained execution carries no duration: its first execution is flown under the deadline rule, and its retained timing becomes the basis for the next plan.

### 3.5 Evidence index — exact execution inputs

All repository evidence is pinned to commit `c7986f5ba1a439222a1e135b385600140a9c27f9` and the manifests in section 1. E1, E3, E4 and the first half of E2 are inputs to the first flight. The others are inputs to the remaining mission and are kept here unchanged.

| ID | Exact evidence / input | Established fact and action it supports |
|---|---|---|
| E1 | [authoring.js](../../src/lib/authoring.js): `construct`, `requestOf`, `canonicalDigest`; [authoring-flight.js](../../src/lib/authoring-flight.js): `composeAuthoringFlight`; [json-schema.js](../../src/lib/json-schema.js): `evaluateDeclared` | Existing consumer construction, typed request projection, canonical digests, evaluation and deterministic flight composition. |
| E2 | The nine identities/digests in section 1; direct `read-declared-capability-document` inputs `{capabilityId:<listed identity>,namespaceId:"sidefx:capabilities"}`; source inputs `{objectName:"analysis.capability_composition_<suffix>",kind:"PROCEDURE"}` for feature/contracts/mechanic/proof/assemble/scaffold/decompose/clone/draft | Exact estate targets and their reads. The first flight makes the nine declaration reads. The source reads belong to section 5. |
| E3 | [authoring document](../../contracts/workbench/authoring-document.schema.json), [authoring definitions](../../contracts/workbench/authoring-defs.schema.json), [profile contract](../../contracts/workbench/authoring-profile.schema.json), [flight request](../../contracts/workbench/flight/request.schema.json), [flight grammar](../../contracts/workbench/flight/grammar.schema.json), [executor projection](../../contracts/workbench/flight/executor-plan.schema.json) | The accepted document/request structures, profile obligations, eight stage identities and typed executor vocabulary. |
| E4 | [flight observer](../../test/helpers/authoring-flight.js), [measurement helper](../../test/helpers/authoring-measure.js), [flight acceptance schema](../../contracts/observed/authoring-flight.schema.json), and the 242-file corpus pinned in section 1 | Existing generic comparison, independent digest/projection calculation and acceptance. Synthetic fixture executors are controlled case data, not live estate bindings. |
| E5 | `compile-capability-dsl` input `{source}`; `read-harness-authoring-state` inputs `{changeKind:"engineering-change",includeDefinitions:true}` and `{changeKind:"capability-from-dsl",includeDefinitions:true}`; `apply-declared-change` | Existing compiler and governed writers. The installed writer source was inspected in retained run `e50654b3-7c16-b255-f84e-942a70859258`; the family registration was retained in `f098a829-47c5-9f9f-6017-43497c08c4d4`. |
| E6 | [cold-chain case](../../test/fixtures/authoring-cases/cold-chain-consignment.json), [clinic case](../../test/fixtures/authoring-cases/clinic-referral-triage.json), [invoice case](../../test/fixtures/authoring-cases/supplier-invoice-reconciliation.json), [telemetry case](../../test/fixtures/authoring-cases/telemetry-label-normalization.json); all existing authoring/flight cases | Concrete unrelated subjects and profile variation. Their `submit.json` or `request.document` members are the candidate inputs; existing `expect`/`expected` and requirements are the acceptance data. |
| E7 | Retained `read-declared-capability-document` run `669e3428-09ad-b774-bf0e-3dc6ac8a9a5d`, source `probe-for-each-echo`, authority digest `sha256:a22c0f2e35d1ebd84167b510fe518eca34f85a3f7378b78143f973dc5a3692a0` | An actual declared graph with `for-each` and the existing authority transformation port. Its declared input is `{items:object[]}`; its outcome is an array of objects. |
| E8 | Identity evidence capabilities and wire encoding in section 6; retained trace source run `21c22af0-02ad-1ac2-81a9-f20aadce9f5b`, registration source run `b2184ac8-2eea-0edd-a7f1-b2ea7d6c2806`, and this plan’s revision-1 record run `02bbbccf-fc87-beaf-3116-1530e21e1dbb` | Established database accounting and plan lineage. |

Retained evidence is retrieved with `read-run-evidence` and `{principalId:"565de6d4-ebcd-408b-9359-04d21dc62183",runId:<exact ID above>}`, or the installed `sfx-api run <ID> --json`.

## 4. First flight: execution sequence

One Frontier executor, one recording, one clock. Estate calls are the 37 in section 3.3 and no others. Local files go in `work/<step-id>/`.

### Step 1 — pin-plan-and-reference

**Target 64.1 s; expected 39.6 s; cumulative 01:04.1. Inputs: E1, E3, E4, T1–T3.**

1. `read-flight-plan` with `{principalId,agentId}`. The clock starts at the start of this call. Recompute SHA-256 of `objective`, a NUL byte and `stepsJson`; it must equal the returned plan digest and the digest the owner approved. The header’s `executionBriefMarkdown` must equal this document’s marked body.
2. `approve-flight-plan` with `{principalId,agentId,planDigest,ownerStatement}`, carrying the owner’s statement for this exact digest. Then `begin-flight-recording` with `{principalId,agentId,flightRecordingId}` and a new UUID. If approval is refused or the recording does not begin, stop: there is no recording to land. Retain the refusal as local run evidence under section 6 and report it.
3. `read-run-evidence` with `{principalId,runId:<the begin-flight-recording run>}`. Its `sessionId` is the session identity for local evidence. `read-api-session` returned a null session identity in the sibling flight (deviation D3 in run `local-f4d4deee-91ee-4260-8a89-2b91dd5d0793`) and is not used.
4. Record `git rev-parse HEAD` and `git status --short`. Run `node flight-work/frontier-estate-authoring-alignment-20261115/work/plan-timing-basis/reference-manifests.mjs`. The five manifests at the pinned commit must equal section 1. Record the working-tree comparison as measured; the policy group is known to differ at main.

**Output / advance:** the approved snapshot under a begun recording, the session identity and five manifest results. A pinned-commit mismatch is reference drift: record it and continue, since this flight runs no consumer function.

### Step 2 — read-and-compare-targets

**Target 169.7 s; expected 54.6 s; cumulative 03:53.8. Inputs: E2.**

1. Nine `read-declared-capability-document` calls with `{capabilityId:<target>,namespaceId:"sidefx:capabilities"}`, in the order of the section 1 table.
2. For each target record the read’s run identity, `documentInstalled`, `documentDigest` and the returned byte length. Search the returned output for the pinned digest value and record every JSON pointer where it occurs, or `pin-not-found`. `pin-not-found` is a finding about the pin, which has no identified source; it is not a failed read.
3. A failed read, or `documentInstalled:false`, is recorded against that target. The remaining reads continue.

**Output / advance:** nine target states `{capabilityId,runId,documentInstalled,documentDigest,pinnedDigest,pinFoundAt}`. The documents stay in their retained read runs.

### Step 3 — retain-and-land

**Target 220.9 s; expected 148.1 s; cumulative 07:34.7. Begins no later than 06:19.1. Inputs: E8 and the outputs of steps 1 and 2.**

1. Retain the flight’s local work as one run under section 6: `register-run-evidence`, `append-run-trace-chunks`, `complete-run-evidence`, then `read-run-evidence` to confirm `captureStatus` is `complete`, `traceComplete` is true and `latestCursor` equals the event count.
2. Attach 18 runs to the recording with `attach-run-to-recording`, one call each: the four of step 1, the nine reads, the local run, the three evidence writes and the confirming read.
3. `complete-flight-recording` with the landing serialized as text, then `read-flight-recording` to confirm it is retained. The clock stops at the end of that read.

The landing states the plan revision and digest, start and landing times, elapsed milliseconds, each step’s actual start, end, elapsed time, target, whether the target was met and its run identities, the five manifest results, the nine target states, any drift, any still-running run identities, deviations, whether the flight met the SLO, and that section 5 was not flown. The timing observation validates against the SLO schema in the plan header.

**Completion of this flight:** the plan, the consumer reference and the nine target declarations are pinned under one recording; the pinned digests are either located or reported as not found; measured timing for every step is retained; the landing is confirmed. This flight repairs nothing. The mission completion below is not claimed.

## 5. Remaining mission

Not authorized and not timed by this revision. Each item is flown under a successor revision recorded before execution. The instructions are carried from revision 2 with their allocations removed.

**Mission completion:** the consumer DR foundation repaired the estate; all nine roles and the estate flight composer satisfy the shared contracts; estate authoring and subsequent reuse are evidenced; the identity database retains the complete landing. Report each unmet obligation explicitly if a required observation fails.

### R1 — read sources, import and measure differences

1. Resolve the nine source inputs in E2 and the two change-family contracts in E5. Compare each source’s definition digest with the one retained on 2026-11-15T03:44–03:46Z (section 1) and record actual revisions.
2. Import the declarations and mechanics as repair candidates through the consumer’s existing authoring document/revision path. Retain source-to-candidate identity, complete source artifacts and candidate digests.
3. Evaluate the existing applicable JSON cases through the consumer reference and current estate components. Decode published envelopes using declared projections. Retain the differences by contract, pointer and target revision.

**Open before this can be planned as a deterministic flight:** the mapping from an estate declaration and its procedure to an authoring document; which cases apply to which component; how a case becomes each component’s input. None exists as a consumer function or as plan data. Those differences determine the repair data; section 2 determines acceptance.

### R2 — author and compose repairs

1. Author the required mechanic/schema/profile changes in those consumer candidates. Use the existing `construct`, declared-schema evaluator, revision handling and profile assessment. The resulting source artifacts carry exact digests.
2. Prepare the estate binding of the shared flight composer from the same reference implementation and transitive closure. Use the existing `project-consumer-execution-embodiment-plan` declaration (input `capability-authority-declaration.v1`) for its target authority/closure/mechanics projection, followed by the existing governed declaration path.
3. Build the typed repair requests using `contracts/workbench/flight/request.schema.json`. Bind request document, profile snapshot, recipe digest and every role’s capability/execution/input/output pins, projection, typed prior-step bindings and acceptance.
4. Call the existing consumer `composeAuthoringFlight` for each repair request. Preserve the eight stages exactly: entry, candidate, validate, prove, admit, publish, discover, return. Compose twice from the same pinned input and compare the complete semantic plan and digest.
5. Retain the generated execution projections, implementation sources, exact change requests and proof cases. Incorporate those bound outputs into a successor revision of this same plan before applying effects. Every mutation has exact request bytes, expected after-state, verification call and source digest.

**Open:** the owner approves a plan digest the owner reviewed. A generated successor revision needs that approval before its effects, and the wait is part of that flight’s clock or precedes it.

### R3 — execute estate repairs

1. Execute the approved generated repair steps in their dependency order using existing estate capabilities. The Frontier executor carries the consumer-produced typed payloads unchanged.
2. Compile each declared DSL artifact through `compile-capability-dsl` with `{source}`. Apply implementation changes through `apply-declared-change` using the published `engineering-change` and `capability-from-dsl` family contracts.
3. Install the shared foundation binding before component revisions that depend on it. Apply component repairs in this fixed dependency order: feature, contracts, mechanic, proof, assemble, scaffold, decompose, clone, draft. Components already conforming retain their revisions and receive measured conformance results.
4. Execute each generated proof/verification step. Read back the installed source, public contracts and executable binding. Compare the actual after-state with the consumer-authored candidate and approved mutation.
5. Attach every admission, proof and readback run to the flight recording. Resume an uncertain submitted attempt by its existing run/idempotency identity.

### R4 — prove shared-contract parity

1. Apply the same pinned authoring/validation/flight JSON cases to the consumer reference and repaired estate bindings. Use `test/helpers/authoring-measure.js`, `test/helpers/authoring-flight.js` and the registered `contracts/observed/authoring-*.schema.json` observations. Extend only their generic remote measurement adapter and missing parity observation fields when required.
2. Compare complete typed candidate/artifact values and digests, diagnostic meanings, profile obligations, evidence association and flight stages/bindings/acceptance. Published envelope differences are projected through declared data. Contract-declared execution metadata is measured separately from semantic equality.
3. Include unrelated domains/profiles, invalid proof input, missing stages, changed acceptance, stale revisions, mismatched digests, typed/null/nested values, complete large delivery, pasted or unrelated evidence and a changed profile revision. Add variations as JSON case documents.
4. Require every target/role to appear in measured coverage. Run the existing registered authoring observations and contract checks for any changed observation schema. Validate live estate observations against the same acceptance.
5. Recompute the consumer implementation and governing contract digests. Retain before/after measurements and the exact repaired estate revisions. A successful status alone does not supply a missing measurement.

### R5 — prove primary reuse and land the mission

1. Bind OV3’s authoring role/recipe data to the qualified estate revisions and shared foundation release. Use its existing invocation and flight machinery.
2. Execute the fixed authoring case to produce `authoring-alignment-echo-20261115`. Let the estate compose and run its authoring flight through proof, admission, discovery and result return. Retain the actual foundation binding and provider selections, and compare the first fixed input with the unchanged source baseline.
3. Execute the fixed subsequent reuse input through an objective that discovers and uses the admitted capability on the same consumer/Host release. Compare the complete result with the source baseline. The normal authoring/reuse cycles use the repaired estate path; the Frontier executor observes their results.
4. Update `docs/authoring-conformance-plan.md`, `docs/capability-authoring-lifecycle.md` and the foundation’s qualification references with the exact measured state.

**Fixed live authoring and reuse case.** Use E7’s full retained authority and its shared input/output contracts. The new declared identity is `sidefx:capabilities / authoring-alignment-echo-20261115`. Produce it through the repaired estate authoring path under OV3. Preserve shared child/provider bindings; rename only source-owned identifiers and their references. The first API input is `{"items":[{"case":"scalar","value":7},{"case":"nested","value":{"ok":true,"tags":["a",null]}}]}`. The subsequent reuse input is `{"items":[{"case":"reuse","value":0}]}`. Invoke the unchanged source with the same inputs as the comparison baseline. Require the published outcome schema and equality with that baseline’s complete typed output, plus actual authoring/admission/discovery and independent reuse lineage.

## 6. Tools, local work and evidence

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
| `read-run-evidence` | `{principalId,runId}` |
| `register-run-evidence` | `{runId,principalId,sessionId,capabilityId,namespaceId,writerId}` |
| `append-run-trace-chunks` | `{runId,writerId,chunks:[{firstCursor,lastCursor,recordCount,sha256,content}]}` |
| `complete-run-evidence` | `{runId,writerId,runJson,outputJson,latestCursor}` |

Local work in the first flight is reading the pinned consumer reference and computing its manifests. Work in main and `flight-work/frontier-estate-authoring-alignment-20261115/work/<step-id>/`; preserve unrelated changes. The consumer product implementation stays fixed. A consumer product deployment is outside these steps.

For the flight’s local command group take the session identity from step 1, allocate `local-<UUID>`, and call `register-run-evidence` with `{runId,principalId,sessionId,capabilityId:"frontier-estate-authoring-alignment-20261115",namespaceId:"frontier:local-work",writerId:"frontier"}`. Retain plan/step, command, cwd and input/source digests, then actual times, exit code, output and changed paths.

Append through `append-run-trace-chunks`. Encode a UTF-8 JSON event array with Brotli; use base64 content and raw lowercase 64-hex SHA-256 of compressed bytes, contiguous cursors starting at 1 and the existing 1 MiB compressed chunk bound. Complete through `complete-run-evidence`, attach to the recording and verify through `read-run-evidence`.

Working source and declaration drafts may be files. Execution output, receipts and evidence remain in `sfx-identity-database`.

<!-- estate-plan-body:end -->
