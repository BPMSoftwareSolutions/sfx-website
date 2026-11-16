# Flight foundation (consumer, DR) — execution handoff

**Status: revision 2 recorded, approved ("Proceed.") and in execution (recording `d015b918-2ab0-4b7b-ba7d-845eda58cf4b`). Revision 1 ran steps 1–5 and its deployment and is superseded.**

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-flight-foundation-consumer-20261115` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `flight-foundation-consumer-20261115` |
| Recorded revision | **2** (record run `346458dd-291e-e481-c2bb-145478709e11`; read back in `ada8d753-907e-c7a4-1702-bda51acf2f44`) |
| Recorded digest | `2bc97bddffe210bf3a6ec484da6aa69000e82332a7671f8a8ac0f49f158382e6` (SHA-256 of `objective + NUL + stepsJson`, recomputed from the read-back) |
| Brief digest | `sha256:b9941ff387a310d27165a342e7fd81146f9de3eab0c0eac14e57fe37e0c6959e` |
| Previous revision | 1, digest `6dce6b0887326093f5960efc50b10f869938153aafef8880061c7ae7ab945b5b`, recording `6687dc95-899a-43db-b555-43058ecf86f6` (steps 1–5 and the deployment of `65520fe`) |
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

**Revision 2.** Revision 1 (recording `6687dc95-899a-43db-b555-43058ecf86f6`) ran steps 1–5 and the deployment of step 6. Foundation version 1 is qualified and deployed in commit `65520fe`; no plan pins it. Comparing that release with the estate declaration found gaps the estate would inherit:

- The composer's answer and the release document have no contract.
- The composer's input is the closed mission contract, so six refusal codes could never reach an estate composer.
- Composition depends on a size bound and a schema evaluator that the release does not pin.
- The serialization text does not state the key order the code implements.
- Frontier actions pin no input or output contract, so "validated before effect" is not met for them.
- The projection does not carry the exact estate inputs: the record digest and the promise retention request.

This revision closes them as foundation version 2, before any plan pins the foundation, then proves and lands the release. Revision 1's recording closes as superseded with its actual results.

## 2. The foundation (invariant) this flight fixes

| Part | Invariant content |
|---|---|
| Open | Read the exact plan revision with `read-flight-plan`. Verify SHA-256 of `objective + NUL + stepsJson`. Approve that digest with `approve-flight-plan`. Begin the recording with `begin-flight-recording`. No alternate read path |
| Every step | **Typed input:** a literal, or a binding to an earlier step's declared output by JSON path. **Pinned action:** an estate capability (id, revision, digest) or a Frontier local action (script path, script digest, working directory), each with its input and output contract snapshots (id, revision, digest, schema text). **Validated before effect:** the complete bound input against its pinned input contract. **Explicit acceptance:** an expectation over the output. **Retained runs:** its runs are attached to the recording |
| Transitions | Closed. A step runs only after every dependency passed. Acceptance met means passed; otherwise the flight stops with the step's actual state (failed, refused or uncertain) retained. No step declares recover, retry, fallback, waitWhen or an alternate route, and no step is skipped |
| Close | Local work is retained as `frontier:local-work` run evidence and every run is attached. The recording is completed with actual outcomes, evidence references and deviations, then read back |
| Determinism | Canonical JSON: object keys sorted by UTF-16 code units (JavaScript `Array.prototype.sort`), arrays in order, strings and numbers as `JSON.stringify` writes them (no escaped solidus), no whitespace. Digests are SHA-256 of the canonical UTF-8 bytes, never of bytes as received. Every plan pins the foundation by id, version and digest |
| Composition inputs | The foundation, the mission, and what the release pins: the size bound and the schema evaluation profile (`policy/authoring-evaluation` v1) with its evaluation bound. The evaluation bound is a time bound: a schema whose evaluation exceeds it is refused, and the release names the bound |
| Conventions | Estate calls go through the installed `sfx-api` CLI with JSON built in memory and a fresh idempotency key per call. No evidence on disk. Model and tool identities are metadata. A change of scope needs a successor revision |
| Executors | A plan whose steps are all estate steps is flown by `fly-flight-plan`. A plan with any Frontier step is flown by its Frontier executor, which performs estate steps through the CLI and local steps locally, under the same open, obligations, transitions and close. A Frontier step runs its script at the pinned digest with the complete input held to its input contract, and its output is held to its output contract |
| Classes | `general` requires no steps beyond the mission's own. `authoring` requires the eight stages and obligations of `workbench/flight/grammar` v2. Classes are foundation data, versioned with it |
| Version | Foundation version 2. Version 1 (commit `65520fe`) was deployed but never pinned by a plan or declared; it is superseded before landing |

A **mission** carries: objective, principal, agent and promise ids, work class, class, inputs, and steps. Each step has an id, purpose, dependencies, executor (`estate` or `frontier`), action pin with its input and output contracts, input and acceptance. A mission also names its outputs with their consumers, and its own constraints. A mission cannot declare or change open, close, step obligations or transitions.

## 3. Bindings

| Item | Binding |
|---|---|
| Contracts | `contracts/flight/foundation` v2; `flight/mission` v2 (Frontier actions pin input and output contract snapshots); `flight/plan` v2; `flight/execution` v2 (adds `recordDigest` and `promiseChange`); `flight/executor-plan` v2; `flight/case` v2; `flight/composition-request` v1 (`{mission}`, the mission any JSON value); `flight/composition` v1 (the composer's answer); `flight/release` v1 (the release document); `observed/flight-foundation` v1; `workbench/flight/response` v4. All registered in `contracts/manifest.json` and `contracts/boundaries.json`. Version 1 of each changed flight contract is retired |
| Refusal codes | `MISSION_INVALID`, `STEP_DUPLICATE`, `DEPENDENCY_CYCLE`, `BINDING_FORWARD`, `BINDING_UNKNOWN_OUTPUT`, `STEP_ACTION_UNPINNED`, `STEP_INPUT_UNTYPED`, `STEP_INPUT_INVALID`, `STEP_ACCEPTANCE_MISSING`, `EXECUTOR_UNSUPPORTED`, `ROUTE_NOT_PERMITTED`, `ENVELOPE_OVERRIDE`, `CLASS_STAGE_MISSING`. Check order: the six shape refusals (`ENVELOPE_OVERRIDE`, `ROUTE_NOT_PERMITTED`, `EXECUTOR_UNSUPPORTED`, `STEP_ACTION_UNPINNED`, `STEP_ACCEPTANCE_MISSING`, `STEP_INPUT_UNTYPED`) before schema validation (`MISSION_INVALID`); then the class's required steps; then each step in order (duplicate, dependency, bindings, action pin and contract snapshots, literal input); then obligation coverage. The first refusal is the answer, as exactly one diagnostic `{code, subject}`. A refused mission yields no plan |
| Composer | `src/lib/flight.js` `composeFlight(mission, context)` returns `{disposition: 'composed', plan, execution}` or `{disposition: 'refused', diagnostics}`, held to `flight/composition` v1. Pure: no I/O, no clock, no randomness, bounds and judges injected |
| Authoring | `src/lib/authoring-flight.js` composes through `composeFlight` as class `authoring`. Its 21 cases and every `observed/authoring-flight` v2 fact stay green. Any changed contract is a new version, and no check is weakened |
| Projection | `stepsJson`: canonical JSON `[header, ...steps]`. The header is `{stepId: plan-header, contractId: estate-flight-plan.v1, promiseId, flightType: execution, workClass, unknowns: [], foundation: {id, version, digest, planDigest, missionDigest, class, bindings, subject}}`, where `bindings` lists each estate step's capability, optional execution, input and output pins, and `subject` is the class subject when there is one. Estate steps use the existing executor vocabulary (`capabilityId`, `input`, `bindingMode`, `pins`, `bind`, `obligationIds`, `expect`) and carry no `recover`. Frontier steps carry `executor: frontier` and their action pin (script, script digest, working directory, input and output contract pins). The promise's obligations are the mission's obligations, each with the canonical JSON of the `{stepId, expect}` of the steps that establish it as evidence |
| Estate inputs | `execution.record` is the `record-flight-plan` request. `execution.recordDigest` is SHA-256 of `objective + NUL + stepsJson`. `execution.promiseChange` is the `apply-declared-change` request that retains the promise as `flight-promise:<promiseId>`: its text is the canonical promise, and its retention fields are foundation projection data |
| DR tool | `scripts/flight/compose.mjs <request, mission or case>` composes offline and prints the `flight/composition` v1 answer as canonical JSON; exit 2 when refused |
| Release tool | `scripts/flight/release.mjs <commit>` prints the `flight/release` v1 document of a commit from its committed bytes: the foundation pin; every flight contract (`$id`, path, SHA-256); the composer modules (path, SHA-256); the case corpus (files and digest); the size bound; the evaluation profile and its bound |
| Policy | `docs/architecture.md` "Flights: foundation invariant, mission variability" states version 2: Frontier contracts, the serialization rule, the composition and release contracts. The two foundation flights are recorded by the existing recorder, because the release they build does not exist until they land; every plan recorded after the release lands is composed |
| Cases | `test/fixtures/flight-missions/`: `composition-draft` (mission data of `frontier-compose-draft-20261115`, Frontier steps with input and output contracts), `estate-read-pinned-declaration` (estate-only; flown in step 5), an `authoring` class mission from an existing authoring-flight case, one refusal case for each refusal code, and a Frontier `STEP_INPUT_INVALID` case |
| Estate flight capabilities (existing) | `record-flight-plan`, `review-flight-plan`, `approve-flight-plan`, `resolve-flight-clearance`, `begin-flight-recording`, `attach-run-to-recording`, `complete-flight-recording`, `read-flight-recording`, `read-flight-plan`, `fly-flight-plan`, `fly-flight-step`, `read-flight-closure`; the promise through `apply-declared-change` `content-artifact-change` `flight-promise:<promiseId>` |

## 4. Execution sequence

### Step 1 — pin-revision

**Inputs:** the authorized revision 2 of this plan, the authenticated session, revision 1's recording.

1. Read this revision, verify its digest, obtain approval and begin its recording.
2. Close revision 1. Retain its step 6 deployment work (the push of `65520fe`, the CI/CD run and the health reads) on its recording. Complete that recording with its actual results: steps 1–5 and the deployment done, superseded by revision 2 before the DR proof. Read it back.
3. Pin `65520fe` (`origin/main`) as the source baseline for the schema version gate.

**Output and acceptance:** revision 1 is closed with its actual results, and the baseline is retained by run ID.

### Step 2 — revise-contracts

**Inputs:** step 1.

Author and register the section 3 contract changes, then run `node scripts/contracts/generate.mjs` and `node scripts/contracts/compat.mjs --base <baseline> --require-base`.

**Output and acceptance:** the contracts are generated and registered, and every change is a new version.

### Step 3 — revise-composer

**Inputs:** step 2.

1. In `composeFlight`, hold Frontier actions to their contract snapshots like estate actions, validate the answer against `flight/composition` v1, and project `recordDigest` and `promiseChange`.
2. Update `scripts/flight/compose.mjs` and add `scripts/flight/release.mjs`.
3. Update the policy text and the `docs/testing.md` registration.

**Output and acceptance:** the typecheck passes; `src/lib/flight.js` imports no I/O, clock or random source; the tools carry no estate protocol literal.

### Step 4 — requalify

**Inputs:** step 3 and the case corpus.

`observed/flight-foundation` measures, over every case, the revision 1 facts (determinism, envelope invariance, variability isolation, refusal exactness, projection fidelity, no routes) and additionally:

1. Every answer holds to `flight/composition` v1.
2. `recordDigest` equals SHA-256 of `objective + NUL + stepsJson`, computed independently.
3. `promiseChange` retains exactly the canonical promise as `flight-promise:<promiseId>`.
4. Frontier steps project their pinned action and contract pins, and the Frontier `STEP_INPUT_INVALID` case is refused with that code.

Every `observed/authoring-flight` v2 fact holds through the composer. Then run the release checks:

```powershell
node scripts/contracts/generate.mjs --check
npm run typecheck   # its script, tsc -p ., is run directly while the local npm install cannot start
node scripts/contracts/compat.mjs --base <baseline> --require-base
$testFiles = @(Get-ChildItem test/*/*.test.js | ForEach-Object FullName)
node --test $testFiles
git diff --check
```

**Output and acceptance:** every observation and release check passes. Red results along the way are retained with their fixes.

### Step 5 — deploy-and-prove-dr

**Inputs:** the qualified revision. This plan's approval covers the pushes, the proof records and the proof flight below.

1. Commit this flight's changes on `main` and push. Require the CI/CD workflow to succeed, `/healthz` to report the commit, and `/healthz/ready` to report `azure-table`.
2. Prove the DR flight end to end:
   - Compose `estate-read-pinned-declaration` offline with `scripts/flight/compose.mjs`.
   - Retain its promise with `execution.promiseChange`.
   - Record `execution.record` (agent `frontier-flight-foundation-dr-proof-20261115`) through `record-flight-plan`.
   - Read it back. The digest must equal `execution.recordDigest`, and `stepsJson` must be byte-identical.
   - Review it with `review-flight-plan`, which must answer CONFORMANT.
   - Approve it with this plan's owner statement.
   - Require `resolve-flight-clearance` to answer CLEARED.
   - Fly it with `fly-flight-plan`, which must answer COMPLETE.
   - Read its closure.
3. Prove the downstream consumer:
   - Compose the `composition-draft` mission offline.
   - Retain its promise, and record it as `frontier-compose-draft-20261115` revision 2.
   - Read it back and verify its digest.
   - Review it, and retain the verdict and every finding as the input of the estate flight.
   - Bring that flight's review document to the recorded revision.

**Output and acceptance:**

- The workflow succeeds and the build is identified.
- The DR proof flight is COMPLETE, flown by the existing estate executor from a consumer-composed plan.
- The composition-draft revision 2 is recorded at the composer's digest, and its review findings are retained.

### Step 6 — land-foundation-release

**Inputs:** steps 1–5.

1. Produce the release document with `scripts/flight/release.mjs` at the deployed commit, and record its canonical digest.
2. Commit this flight's remaining working files on `main` and push. Require the CI/CD workflow to succeed.
3. Complete the recording with the plan revision and digest, the release document and its digest, the qualification, the proof runs and the deviations, then read it back.

**Output and acceptance:** the retained landing names the exact foundation release that the estate flight declares.

<!-- estate-plan-body:end -->
