# Flight foundation (consumer, DR) — execution handoff

**Status: recorded (revision 1). Execution awaits the owner's authorization.**

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-flight-foundation-consumer-20261115` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `flight-foundation-consumer-20261115` |
| Recorded revision | **1** (record run `a3d25f16-82e4-4eee-fda3-b0e99aeff553`; read back in `2e1c6661-94fd-e511-17d6-da7a22d87881`) |
| Recorded digest | `6dce6b0887326093f5960efc50b10f869938153aafef8880061c7ae7ab945b5b` (SHA-256 of `objective + NUL + stepsJson`, recomputed from the read-back) |
| Brief digest | `sha256:6375bc37b5f1ba988efab71b0abbc1b47cfec9b725b4c21a90d0b1139e340bf1` |
| Order | First of two. The estate declaration (`frontier-flight-foundation-estate-20261115`) consumes this flight's landed release |
| Executor | One Frontier agent, using existing estate capabilities and local tools |
| Workspace | `C:\lab\repos\sfx-website`, branch `main` |
| Local working source | `flight-work/frontier-flight-foundation-consumer-20261115/work/<step-id>/` |
| Receipts, evidence and transactional data | `sfx-identity-database` |

The body below is retained verbatim in this estate plan, together with its SHA-256. This Markdown is the owner's review document. The retained plan and its authorization govern execution.

<!-- estate-plan-body:start -->

## 1. Mission and proof

Build the generic deterministic flight foundation in the consumer as the normative source and DR backup. Every flight then declares only its variability:

**mission (variability) + foundation vN (invariant) → deterministic composition → plan and digest → projection into the existing estate recording format → recorded, reviewed, approved, flown and landed by the existing owners.**

The foundation is the invariant every flight inherits: the envelope that opens and closes a flight, the obligations every step carries, and the closed set of transitions. A mission carries only its objective, inputs, steps, contracts, acceptance and outputs. The same mission and foundation always compose the same bytes and digest.

There are no fallbacks, defensive branches, recovery routes or retries. A step meets its acceptance, or the flight stops and keeps its actual state. Different work needs a successor revision.

The consumer builds and qualifies the foundation first. The estate declares the same release afterwards, in the separate flight `frontier-flight-foundation-estate-20261115`. That is the order.

## 2. The foundation (invariant) this flight fixes

| Part | Invariant content |
|---|---|
| Open | Read the exact plan revision with `read-flight-plan`. Verify SHA-256 of `objective + NUL + stepsJson`. Approve that digest with `approve-flight-plan`. Begin the recording with `begin-flight-recording`. No alternate read path |
| Every step | **Typed input:** a literal, or a binding to an earlier step's declared output by JSON path. **Pinned action:** an estate capability (id, revision, input and output contract revisions and digests) or a Frontier local action (script path, script digest, working directory). **Validated before effect:** the complete bound input against its pinned contract. **Explicit acceptance:** an expectation over the output. **Retained runs:** its runs are attached to the recording |
| Transitions | Closed. A step runs only after every dependency passed. Acceptance met means passed; otherwise the flight stops with the step's actual state (failed, refused or uncertain) retained. No step declares recover, retry, fallback or an alternate route, and no step is skipped |
| Close | Local work is retained as `frontier:local-work` run evidence and every run is attached. The recording is completed with actual outcomes, evidence references and deviations, then read back |
| Determinism | Canonical JSON (object keys in code-point order, arrays in order, `JSON.stringify` string escaping, no whitespace). Every plan pins the foundation by id, version and digest |
| Conventions | Estate calls go through the installed `sfx-api` CLI with JSON built in memory and a fresh idempotency key per call. No evidence on disk. Model and tool identities are metadata. A change of scope needs a successor revision |
| Executors | A plan whose steps are all estate steps is flown by `fly-flight-plan`. A plan with any Frontier step is flown by its Frontier executor, which performs estate steps through the CLI and local steps locally, under the same open, obligations, transitions and close |
| Classes | `general` requires no steps beyond the mission's own. `authoring` requires the eight stages and obligations of `workbench/flight/grammar` v2. Classes are foundation data, versioned with it |

A **mission** carries: objective, principal, agent and promise ids, work class, class, inputs, and steps. Each step has an id, purpose, dependencies, executor (`estate` or `frontier`), action pin, input, output contract and acceptance. A mission also names its outputs with their consumers, and its own constraints. A mission cannot declare or change open, close, step obligations or transitions.

## 3. Bindings

| Item | Binding |
|---|---|
| Contracts | `contracts/flight/foundation` v1 (open, step obligations, transitions, close, classes, minimum and refusal codes); `contracts/flight/mission` v1; `contracts/flight/plan` v1; `contracts/flight/execution` v1 (the existing `flight-promise.v1` and recording request, header-plus-steps `estate-flight-plan.v1`); `contracts/flight/case` v1; `contracts/observed/flight-foundation` v1. All registered in `contracts/manifest.json` and `contracts/boundaries.json` |
| Refusal codes | `MISSION_INVALID`, `STEP_DUPLICATE`, `DEPENDENCY_CYCLE`, `BINDING_FORWARD`, `BINDING_UNKNOWN_OUTPUT`, `STEP_ACTION_UNPINNED`, `STEP_INPUT_UNTYPED`, `STEP_INPUT_INVALID`, `STEP_ACCEPTANCE_MISSING`, `EXECUTOR_UNSUPPORTED`, `ROUTE_NOT_PERMITTED`, `ENVELOPE_OVERRIDE`, `CLASS_STAGE_MISSING`. A refused mission yields no plan |
| Composer | `src/lib/flight.js` `composeFlight(mission, context)` returns `{disposition: 'composed', plan, execution}` or `{disposition: 'refused', diagnostics}`. Pure: no I/O, no clock, no randomness, bounds injected |
| Authoring | `src/lib/authoring-flight.js` composes through `composeFlight` as class `authoring`. Its 21 cases and every `observed/authoring-flight` v2 fact stay green. Any changed contract is a new version, and no check is weakened |
| Projection | `stepsJson`: canonical JSON `[header, ...steps]`. The header is `{stepId: plan-header, contractId: estate-flight-plan.v1, promiseId, flightType: execution, workClass, unknowns: [], foundation: {id: sidefx-flight-foundation, version, digest, planDigest, missionDigest}}`. Estate steps use the existing executor vocabulary (`capabilityId`, `input`, `bindingMode`, `pins`, `bind`, `obligationIds`, `expect`) and carry no `recover`. Frontier steps carry `executor: frontier` and their pinned local action. The promise's obligations are the foundation's step obligations plus the mission's outputs |
| DR tool | `scripts/flight/compose.mjs <mission.json>` composes offline and prints the plan digest and the exact `record-flight-plan` and promise inputs |
| Policy | `docs/architecture.md` §3 adds "Flights: foundation invariant, mission variability". `flight-work/README.md` and `docs/authoring-flight-foundation.md` reference it |
| Cases | `test/fixtures/flight-missions/`: `composition-draft` (mission data of `frontier-compose-draft-20261115`, estate and Frontier steps), `estate-read-pinned-declaration` (estate-only; flown in step 6), an `authoring` class mission from an existing authoring-flight case, and one refusal case for each refusal code |
| Estate flight capabilities (existing) | `record-flight-plan`, `review-flight-plan`, `approve-flight-plan`, `resolve-flight-clearance`, `begin-flight-recording`, `attach-run-to-recording`, `complete-flight-recording`, `read-flight-recording`, `read-flight-plan`, `fly-flight-plan`, `fly-flight-step`, `read-flight-closure`; the promise through `apply-declared-change` `content-artifact-change` `flight-promise:<promiseId>` |

## 4. Execution sequence

### Step 1 — pin-inputs

**Inputs:** the authorized revision of this plan, the authenticated session, section 3.

1. Read this plan, verify its digest, obtain approval and begin its recording.
2. Inspect branch, HEAD, status and diff. Pin HEAD as the flight's source baseline for the schema version gate.
3. Read the declarations of the existing estate flight capabilities in section 3. Read one plan the estate has flown, with its review and flight closure, as the recorder and executor vocabulary. Read `src/lib/authoring-flight.js` and the `workbench/flight/*` contracts.

**Output and acceptance:** the baseline, the existing vocabulary and the capability revisions are retained by run ID.

### Step 2 — establish-policy

**Inputs:** step 1.

1. Add "Flights: foundation invariant, mission variability" to `docs/architecture.md` §3. It states the section 2 table as the target model, the prohibition of fallbacks, defensive branches, recovery routes and retries in flights, and the rule that an envelope change is a new foundation version qualified before adoption.
2. Point `flight-work/README.md` and `docs/authoring-flight-foundation.md` to it. Remove any instruction in them that prescribes an alternate plan-read path.

**Output and acceptance:** the policy is in place, and no repository document prescribes a fallback for a flight step.

### Step 3 — contracts-first

**Inputs:** steps 1–2.

Author and register the section 3 contracts, then run `node scripts/contracts/generate.mjs` and `node scripts/contracts/compat.mjs --base <baseline> --require-base`.

**Output and acceptance:** the contracts are generated and registered, and every change is a new version.

### Step 4 — implement-composer

**Inputs:** step 3.

1. Implement `composeFlight` and the projection.
2. Rebase `composeAuthoringFlight` onto it as class `authoring`.
3. Add `scripts/flight/compose.mjs`.

**Output and acceptance:** the typecheck passes; `src/lib/flight.js` imports no I/O, clock or random source.

### Step 5 — qualify

**Inputs:** step 4 and the case corpus.

`observed/flight-foundation` measures, over every case:

1. **Determinism:** two compositions of the same mission give the same bytes and digest.
2. **Envelope invariance:** the foundation pin and the foundation-derived parts are byte-identical across all missions.
3. **Variability isolation:** changing one mission member changes the mission digest and only the parts derived from it.
4. **Refusal exactness:** each refusal case yields its declared code and no plan.
5. **Projection fidelity:** `execution` holds to `flight/execution` v1, and steps map one to one with their pins, binds and expectations.
6. **No routes:** no plan carries recover, retry, fallback or an alternate route.
7. **Authoring equivalence:** every `observed/authoring-flight` v2 fact holds through the rebased composer.

Then run the release checks:

```powershell
node scripts/contracts/generate.mjs --check
npm run typecheck
node scripts/contracts/compat.mjs --base <baseline> --require-base
$testFiles = @(Get-ChildItem test/*/*.test.js | ForEach-Object FullName)
node --test $testFiles
git diff --check
```

**Output and acceptance:** every observation and release check passes. Red results along the way are retained with their fixes.

### Step 6 — deploy-and-prove-dr

**Inputs:** the qualified revision. This plan's approval covers the push, the proof records and the proof flight below.

1. Commit this flight's changes on `main` and push. Require the CI/CD workflow to succeed, `/healthz` to report the commit, and `/healthz/ready` to report `azure-table`.
2. Prove the DR flight end to end:
   - Compose `estate-read-pinned-declaration` offline with `scripts/flight/compose.mjs`.
   - Retain its promise.
   - Record it as agent `frontier-flight-foundation-dr-proof-20261115` through `record-flight-plan`.
   - Read it back and verify the digest equals the offline digest.
   - Review it with `review-flight-plan`, which must answer CONFORMANT.
   - Approve it with this plan's owner statement.
   - Require `resolve-flight-clearance` to answer CLEARED.
   - Fly it with `fly-flight-plan`, which must answer COMPLETE.
   - Read its closure.
3. Prove the downstream consumer:
   - Compose the `composition-draft` mission offline.
   - Record it as `frontier-compose-draft-20261115` revision 2 with its promise.
   - Read it back and verify its digest.
   - Review it, and retain the verdict and every finding as the input of the estate flight.

**Output and acceptance:**

- The workflow succeeds and the build is identified.
- The DR proof flight is COMPLETE, flown by the existing estate executor from a consumer-composed plan.
- The composition-draft revision 2 is recorded at the composer's digest, and its review findings are retained.

### Step 7 — land-foundation-release

**Inputs:** steps 1–6.

1. Register the qualification in `docs/testing.md`.
2. Record the foundation release in this flight's landing:
   - the consumer commit;
   - the contract ids and digests;
   - the `src/lib/flight.js` digest;
   - the case corpus digest.
3. Complete the recording with the plan revision and digest, the release, the qualification, the proof runs and the deviations, then read it back.

**Output and acceptance:** the retained landing names the exact foundation release that the estate flight declares.

<!-- estate-plan-body:end -->
