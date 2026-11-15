# Flight foundation (estate, primary) — execution handoff

**Status: revision 4 recorded; awaiting the owner's approval. Revision 3 declared the composer for Node through to the profile schema boundary; the runtime answered on the C# kernel. Revision 4 declares it through C#, as the owner directed.**

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-flight-foundation-estate-20261115` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `flight-foundation-estate-20261115` |
| Recorded revision | **4** (record run `0ebdcdf2-5a06-a0e7-0c41-5e04cb76d575`; read back in `8d67e5c4-58a8-d65b-6086-5ffa7d85dde3`) |
| Recorded digest | `920eae3f57a1492016ecafe3c8590eeab183797f47a5bcc833aa56b1c1dcd6be` (SHA-256 of `objective + NUL + stepsJson`, recomputed from the read-back) |
| Brief digest | `sha256:d047110d6049d878a762a8b781103cdb92b61a7412962d97993af9dd6ef30660` |
| Previous revisions | 3, digest `b62b4e1f5f28a8ddcadc94cabf848522a9fd85a4aa252f43410b2d971179d251`, recording `80d5556d-66e9-4a5a-90ba-3ddd4435e2cb` (step 1, and step 2 through its ninth request); 2, digest `1bac96ab8ad54d5adf22c50edcafac50e22583b6004bd356bd7a76edad56f41d`, recording `07ae5372-9b04-4ce3-b127-e0564468bfe2` (step 1 only); 1, digest `4d3a59cb569a581811d0fda0eef644b404cc6bce7a3b9498c5ec8fd40a0aad98` (never approved) |
| Order | Second of two. Consumes the consumer release of commit `5111a03552b28bd4e7b1468c56ed5b12c8c89bb9` (foundation v2) |
| Executor | One Frontier agent, using existing estate capabilities and local tools |
| Workspace | `C:\lab\repos\sfx-website`, branch `main` |
| Local working source | `flight-work/frontier-flight-foundation-estate-20261115/work/<step-id>/` |
| Receipts, evidence and transactional data | `sfx-identity-database` |

The body below is retained verbatim in this estate plan, together with its SHA-256. This Markdown is the owner's review document. The retained plan and its authorization govern execution.

<!-- estate-plan-body:start -->

## 1. Mission and proof

Declare the generic deterministic flight foundation in the estate, which is the primary path:

**the consumer's foundation release → its own entry point declared in the estate as `compose-flight-plan` → a foundation plan composed by the estate, then recorded, reviewed, approved, cleared, flown and closed by the estate → the review held to the foundation.**

The estate runs the release's own entry point (`src/lib/flight-release.js` `composeRequest`), not a second implementation. Conformance is byte-identical answers on the release's case corpus, measured. There are no fallbacks, defensive branches, recovery routes or retries.

**Happy path first.** The first proof is the primary flight: composed by the estate and flown to COMPLETE. Corpus conformance and the review revision follow it.

**Inexpensive execution.** Every estate call is one bounded attempt. A call that does not answer is recorded as unanswered, never waited on or retried. Independent calls run concurrently. There are no catalogue sweeps.

**Revision 4: through C#.** Under revision 3 the Node declarations committed at their planned digests, and the first composition answered `PROVIDER_LANGUAGE_UNAVAILABLE` on the C# kernel (section 3, E8). The owner directed: "Declare it through C#. I'm not accepting any blockers right now." Revision 4 adds the C# program to the same DEPENDENCY, in the estate's proven shape for running Node from C# (E9–E11). It declares the program's mechanic, PROVIDER and runner binding, and binds `compose-flight-plan` to them. Every request is bound by its input digest, and the exact process was proven locally before recording.

**Revision 3: the plan is deterministic.** Revision 2's step 2 was not. It said "as the port resolves modules" and "Node delivery selected explicitly" without knowing how either worked, and the mechanics were discovered while executing step 1. Section 3 records what was discovered and the runs that show it. Section 4 binds every request of step 2 by its exact input digest before anything is applied. A plan names exact actions; discovery is planning work, finished before approval.

## 2. Bound inputs

| Item | Binding |
|---|---|
| Foundation release | The release document of commit `5111a03552b28bd4e7b1468c56ed5b12c8c89bb9` (`node scripts/flight/release.mjs 5111a03`), canonical digest `sha256:35090585dd0e62279fc130b39cfdab7f99282ed4e9322602e810dd78559faf2e`: foundation `sidefx-flight-foundation` v2 `sha256:0e7d45740f3564ce7ea7ff17bcf380a7d8557953bc0dc66cd2c949a91f9e6d97`, entry point `src/lib/flight-release.js` `composeRequest` and the 7 modules it loads, the 17-case corpus `sha256:3625caf1ed701628935aff319c921ce1f346041cc2f635c0d0b0f9bd9955b81a`, and the composition context (size bound 589824, evaluation profile `authoring-declared-schema-evaluation` v1, time bound 250 ms) |
| Release record | `apply-declared-change` `content-artifact-change`, `artifactKind` `flight-foundation-release:sidefx-flight-foundation:v2`, text the canonical release document |
| Estate composer | The section 4 step 2 requests, built by `work/declare-estate-composer/build-csharp.mjs` from the release:
- the DEPENDENCY `sidefx:dependencies/sfx-flight-foundation`, revised so its `compose` operation carries a `csharp` program beside the declared `node` program;
- mechanic `compose-flight-plan-csharp-port.v1` (projection target `csharp`);
- PROVIDER `sfx-flight-foundation-compose-csharp` (`sda-provider-profile.v2`, a C# profile over `System.Diagnostics.Process`) and its runner entry and overlay on `run-declared-graph-execute`;
- `compose-flight-plan` declared again, with its compose port bound to them.

The C# program starts `node -e <bootstrap>` (3,647 characters). It writes the release modules on standard input (gzipped JSON of the committed blobs, base64, payload `sha256:8158d5ca1c64f67683e25f77d540a0447825859fe10e2870638f03ccc3abf049`), followed by the request. The bootstrap checks every module against its release digest, materializes the modules in a fresh temporary directory, imports `composeRequest` and prints its answer. The revision 3 Node declarations stay declared through to the profile schema boundary |
| Estate review | The existing `review-flight-plan`, whose implementation is revised through `engineering-change`, for plans pinning the declared release only |
| Primary proof mission | `work/declare-estate-composer/primary-proof-mission.json`, digest `sha256:ed2074650147e1e402ec10b06b7801b9af46dfab547c673da91878543e68e79c`: the `estate-read-pinned-declaration` mission with its own agent and promise `frontier-flight-foundation-primary-proof-20261115`. The DR tool composes it to plan `sha256:aae65c2999b99f8dabc7d62a481ee3b3713a4ed5f7c3302457fb7f3aac2258d9`, record digest `bab8173a726a2f8c39c36ad4259d18df62f6dca2c31381b7a7341a2ca156e27a`, and canonical answer `sha256:5dc04646ae98aedf97cfbb612919f7dcf7741db415d58bddc4c404a419d7aa5b` |
| Downstream plan | `frontier-compose-draft-20261115` revision 2, recorded at `adbecde9331dc2dc8038b52e6ac66fa10034aa42b37ed512eb1b1b5c93451515`; review NOT_CONFORMANT, four `STEP_CAPABILITY_UNKNOWN` (run `76072957-2fb0-5ecf-41c9-7aa95470c7b9`) |

## 3. Discovered in revision 2 (step 1), now bound

| # | Discovery | Evidence |
|---|---|---|
| E1 | A Node binding in this estate is five declarations: a DEPENDENCY (`model-declare-semantic-object`), a mechanic (`model-declare-platform-capability`), a PROVIDER with an `sda-provider-profile.v2` profile (`model-declare-provider-identity`), a runner entry and overlay on `sidefx:capability:run-declared-graph` `run-declared-graph-execute` (`model-declare-port-provider-binding`), and the capability from DSL, whose `platform bind` names the mechanic with `config {providerId, dependency}` (`capability-from-dsl`, then `model-reconcile-scenario-variants`). The pattern is `npm-semver` and this repository's GCP builder | runs `a5575e17-af4b-19ce-d222-5c5c112c85d0`, `cf986952-a1b2-270e-65e7-e67e1bbec5a9`, `551c3482-12d0-d23d-5ebe-7e1712b9f9cd`, `15fc156b-92f6-3f51-d597-0d9f2d62c68d`; `scripts/gcp-integration/capabilities/build.mjs` |
| E2 | A Node runner entry is `{providerProfileId, language: node, module, export, factory, effectClassification, operations, sourceProviderDefinitionDigest}`, and its overlay is `{mechanicId, providerProfileId, providerProfileDigest, implementationRef}` | run `15fc156b-92f6-3f51-d597-0d9f2d62c68d` |
| E3 | Capability outcomes carry `contractId` and a `status` that the scenario variants classify. So the composer's answer is returned as `flight-composition-outcome.v1 {contractId, status: COMPOSED, REFUSED or UNAVAILABLE, answer}` through the standard transformation port `sda-authority-transformation-port.v1`. Conformance compares `$.answer` with the DR tool's answer | run `551c3482-12d0-d23d-5ebe-7e1712b9f9cd` (`version-satisfies-range`) |
| E4 | Today the API runs capabilities on the C# kernel, and a provider declared only for Node answers `PROVIDER_LANGUAGE_UNAVAILABLE`. Owner decision (2026-11-15): Node is declared through to the profile schema boundary, using C# is acceptable as well, and there are no blockers | runs `51520222-6f8e-84ac-fc07-a03797c6944e` (probe: `{"language":"csharp"}`), `d66b1cb1-53ea-003c-0e25-a4581cd1221c` (`version-satisfies-range`) |
| E5 | A Node DEPENDENCY names its package and export, and the Node resolver resolves it like any package (`npm-semver` pins an npm release). The flight foundation DEPENDENCY names module `sfx-flight-foundation` with the release's entry point and modules by digest. Resolution beyond the profile is the platform's | run `a5575e17-af4b-19ce-d222-5c5c112c85d0` |
| E6 | `compose-flight-plan` is not declared, and neither is a capability document for `npm-semver` (it is a DEPENDENCY and PROVIDER, conformed by `version-satisfies-range`) | runs `1d8d44ca-29eb-a42f-2f8e-09b87ca92360`, `575f2272-e549-f47a-e454-96481ab413df` |
| E7 | A grant on the declared-change envelope applies to SQL engineering sources only. This binding installs no SQL, so it carries no grant | the composition promotion flight's deviation D5 |
| E8 | Under revision 3, the eight Node declarations committed at their planned digests: DEPENDENCY `3c659ecf…`, PROVIDER `8cefdae7…`, DSL `9850a464…`, document `sha256:86511ba4…`. The first composition answered `PROVIDER_LANGUAGE_UNAVAILABLE: 'sfx-flight-foundation-compose' is declared for 'node', not 'csharp'` | runs `0439c156-c1b7-8556-e1cb-fb1cab2dd2f4`, `9ce96fde-9d61-cde1-64e6-5e6b048e2686`, `357d3425-08da-a012-aca6-28741c273be0`, `763fdb43-abd6-3a86-b9c3-f14ab92e9585`, `9810ffb6-d9cb-a021-dde4-f2ca9eeeaf13`, `773b2ef8-9485-264b-c9ca-7c662eebdce9`, `3046d13b-e974-a8eb-bd26-93a355a33cd3`, `06a1bac1-71c9-a1f2-2818-a5372094c2ac`; `3fa28fa8-08dc-b3bd-56a5-7dad55a8d05d` |
| E9 | The estate runs Node from the C# kernel in a proven shape: `brotli-codec` and `tree-sitter-*`. Their programs set `FileName` to `node`, pass `-e <script>`, redirect standard input and output, write and close standard input, read standard output to the end, wait for exit, and return `json-text`. Each declares "the Node.js runtime (node) on the host PATH" as its host dependency. No declaration uses `GZipStream` or `TarReader`, so Node is not downloaded | runs `e596a9f3-db51-13ae-f670-c4073fed97a1`, `92cc728c-53e8-0313-08b3-2d832d339b0e`, `0c0cadc9-44da-db67-1fb5-86c311b5f91f` |
| E10 | The program interpreter passes enums as integer literals and converts a base64 JSON string to bytes where a .NET parameter takes bytes. Disposal goes through `release`, and asynchronous calls take `await` | runs `9bc8110f-4e94-5c02-8497-749c5017645b`, `7c443f2c-352a-87ee-45f9-d0ee2b6fec70` (`opentofu-cli` `acquire`) |
| E11 | The exact C# process (`node -e <bootstrap>`, standard input the payload, a newline and the request), run locally on Node 20.19.0, answers the primary proof mission with the DR tool's answer, `sha256:5dc04646ae98aedf97cfbb612919f7dcf7741db415d58bddc4c404a419d7aa5b` | local, before recording |

## 4. Execution sequence

### Step 1 — pin-revision

**Inputs:** the authorized revision 4 of this plan, the authenticated session, revision 3's recording.

1. Read this revision, verify its digest, obtain approval and begin its recording.
2. Close revision 3's recording with its actual results: step 1 done; step 2's eight Node declarations committed, and its ninth request answered `PROVIDER_LANGUAGE_UNAVAILABLE`; superseded by revision 4.
3. Recompute the release document from the commit and verify its digest equals section 2.

**Output and acceptance:** revision 3 is closed, and the release digest equals section 2.

### Step 2 — declare-estate-composer

**Inputs:** step 1 and the requests below, rebuilt by `build-csharp.mjs requests` and checked equal to these input digests before any is applied.

| Order | Request | Capability | Input digest | Acceptance |
|---|---|---|---|---|
| 1 | DEPENDENCY `sfx-flight-foundation` revised with the csharp program (definition digest `7f292271bc807620f8e73082eb1b969c02e75d948294e4933c20ebf46fc93d02`) | `model-declare-semantic-object` | `sha256:96e4dca2ddf1d5aa2870ed7cf53402bf83ea1d46acf63700d523269c1e22084a` | `$.status` COMMITTED |
| 2 | mechanic `compose-flight-plan-csharp-port.v1` | `model-declare-platform-capability` | `sha256:7be1c58bb7865b6ed647335dc36e416efe25b78ff6b6cf89956084fc769cea03` | `$.status` COMMITTED |
| 3 | PROVIDER `sfx-flight-foundation-compose-csharp` (definition digest `f7f37dbe71be453eff4cac38f90077b8c90fec6f63bb6c459624930817d71d01`, profile `sha256:7298c3ccbff9175eb7bfa0818ba6eb591872a848204e4a83f4e149eeede3fb93`) | `model-declare-provider-identity` | `sha256:29e682254d11a230b03d3a4c9907a9a082fdf9ff70d0abe760beb106690594eb` | `$.status` COMMITTED |
| 4 | runner entry and overlay | `model-declare-port-provider-binding` | `sha256:19b470e7ad28baa7143f4d67a028868df74cef171de462c8cb40f333a7978511` | `$.status` COMMITTED |
| 5 | compile the DSL (DSL `sha256:17fcffa5ba92334d90a75b94881c4e939d9d9d6c57f87b5e7ff6d32b4768e9cc`) | `compile-capability-dsl` | `sha256:2f9c9b84bf4091307bf84ee859af5dc5f6f42697ac735795c85d3687cde9df7e` | `$.status` COMPILED, no diagnostics |
| 6 | declare `compose-flight-plan` again | `apply-declared-change` (`capability-from-dsl`) | `sha256:cc33e1b618e6b4cd19c5f07a9ae7d585ccac3f4415294ef3cdced0090b0611a7` | `$.disposition` COMMITTED |
| 7 | variants COMPOSED, REFUSED (success), UNAVAILABLE (failure) | `model-reconcile-scenario-variants` | `sha256:5c2d651e93fa98d278aa6186f7f1d5599963b62e65769c7d8c83f10b89bb1ef6` | `$.status` COMMITTED |
| 8 | read the declaration back | `read-declared-capability-document` | `sha256:c863fee8e3d72c864ccadaa887925c871a5a38977d582d38f15fa41b5906c3ca` | `$.documentInstalled` true, bound to `compose-flight-plan-csharp-port.v1` |
| 9 | compose the primary proof mission | `compose-flight-plan` | `{mission}` of section 2 | `$.status` COMPOSED and canonical `$.answer` equal to `sha256:5dc04646ae98aedf97cfbb612919f7dcf7741db415d58bddc4c404a419d7aa5b`. A named runtime refusal is the step's actual state |

**Output and acceptance:** every request meets its acceptance, and the estate's first composition is byte-identical to the DR tool's.

### Step 3 — prove-primary-flight

**Inputs:** step 2. This plan's approval covers the proof records and the proof flight.

1. Retain the estate-composed promise with `$.answer.execution.promiseChange`, record `$.answer.execution.record`, and read it back. The digest must equal `bab8173a726a2f8c39c36ad4259d18df62f6dca2c31381b7a7341a2ca156e27a`, and `stepsJson` must be byte-identical.
2. Review it, which must answer CONFORMANT. Approve it with this plan's owner statement. Require the clearance to answer CLEARED. Fly it with `fly-flight-plan`, which must answer COMPLETE. Read its closure.

**Output and acceptance:** the estate composes, reviews, clears and flies a foundation plan to COMPLETE.

### Step 4 — qualify-conformance

**Inputs:** step 2 and the release corpus.

Compose every corpus case with `compose-flight-plan`, concurrently. Each `$.answer` must equal the DR tool's answer at the release commit, byte for byte: a composed plan with its exact estate inputs, or the same single refusal diagnostic.

**Output and acceptance:** every comparison holds.

### Step 5 — hold-review-to-foundation

**Inputs:** steps 1–4.

For a plan whose header pins the declared release, `review-flight-plan` reviews by the foundation:

- A Frontier step with its action pin (script, script digest, working directory, input and output contract pins), typed input and acceptance is reviewed as declared, not as `STEP_CAPABILITY_UNKNOWN`.
- A step or expectation naming a forbidden transition (`recover`, `retry`, `fallback`, `waitWhen`, `alternate`, `skip`) is NOT_CONFORMANT with `ROUTE_NOT_PERMITTED`.
- A foundation pin different from the declared release is NOT_CONFORMANT with `FOUNDATION_UNDECLARED`.

The review keeps its existing findings for estate steps. A plan without a foundation pin is reviewed exactly as it is today.

1. Read the review implementation once, author the revision, bind its source and request to the recording, apply it through `engineering-change`, and read the definition back.
2. Review `frontier-compose-draft-20261115` revision 2 again, which must answer CONFORMANT.
3. Record two tampered projections of the primary proof plan under their own qualification identities: one with `waitWhen` added to a step, and one with a different foundation digest. Their reviews must answer NOT_CONFORMANT with `ROUTE_NOT_PERMITTED` and `FOUNDATION_UNDECLARED` respectively.
4. Review the primary proof plan again (CONFORMANT), and one plan without a foundation pin (the same verdict and findings as before this step).

**Output and acceptance:** as stated in each item.

### Step 6 — land-estate-declaration

**Inputs:** steps 1–5.

1. Retain the release document through the release record and read it back. Its digest must equal section 2.
2. Update `docs/authoring-flight-foundation.md` and `docs/architecture.md` with the declared release, the estate composer binding and the measured conformance. Commit on `main` and push; this plan's approval covers the push. Require the CI/CD workflow to succeed.
3. Retain the evidence once. Complete the recording with the plan revision and digest, the release record, the installed artifacts, the conformance and review results, the proof flight and its closure, and the deviations. Read it back once.

**Output and acceptance:** a truthful retained landing shows the same foundation release declared and operating in the estate as the primary path, with the consumer as its qualified DR source.

<!-- estate-plan-body:end -->
