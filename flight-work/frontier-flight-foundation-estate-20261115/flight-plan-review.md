# Flight foundation (estate, primary) — execution handoff

**Status: recorded (revision 1). Execution awaits the owner's authorization and the landing of the consumer flight.**

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-flight-foundation-estate-20261115` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `flight-foundation-estate-20261115` |
| Recorded revision | **1** (record run `fb6c79fe-d236-9cd3-d89f-c52d65770404`; read back in `2f3d919a-219e-ecf8-9167-7691e26d9cd7`) |
| Recorded digest | `4d3a59cb569a581811d0fda0eef644b404cc6bce7a3b9498c5ec8fd40a0aad98` (SHA-256 of `objective + NUL + stepsJson`, recomputed from the read-back) |
| Brief digest | `sha256:b7ab3d0b51ee05debb7b237a4e017e0593b87f11df7e7c7acdad0fa2e1e1982a` |
| Order | Second of two. Depends on the landed release of `frontier-flight-foundation-consumer-20261115` |
| Executor | One Frontier agent, using existing estate capabilities and local tools |
| Workspace | `C:\lab\repos\sfx-website`, branch `main` |
| Local working source | `flight-work/frontier-flight-foundation-estate-20261115/work/<step-id>/` |
| Receipts, evidence and transactional data | `sfx-identity-database` |

The body below is retained verbatim in this estate plan, together with its SHA-256. This Markdown is the owner's review document. The retained plan and its authorization govern execution.

<!-- estate-plan-body:start -->

## 1. Mission and proof

Declare the generic deterministic flight foundation in the estate, which is the primary path:

**the consumer's landed foundation release → retained as a declared release → a conforming estate composer (`compose-flight-plan`) → the estate review held to the foundation → a foundation-composed flight recorded, reviewed, approved, cleared, flown and closed entirely by the estate.**

The release, contracts and semantics are the consumer flight's, unchanged. The estate composer is a projection of the same release. Conformance means byte-identical plans and digests on the release's case corpus, measured. As in the consumer foundation, there are no fallbacks, defensive branches, recovery routes or retries.

## 2. Bound inputs

| Item | Binding |
|---|---|
| Foundation release | The landing of `frontier-flight-foundation-consumer-20261115`: the consumer commit, the ids and digests of `contracts/flight/*` and `observed/flight-foundation`, the `src/lib/flight.js` digest, and the `test/fixtures/flight-missions` corpus digest |
| Release record | `apply-declared-change` `content-artifact-change` with `artifactKind` `flight-foundation-release:sidefx-flight-foundation:v1` and text the canonical release document |
| Estate composer | Capability `compose-flight-plan` (input `flight-mission.v1`, output `flight-composition.v1`, both inlining the consumer contracts without metadata), declared through `capability-from-dsl`. Its implementation is SQL installed through `engineering-change`: the foundation's canonical JSON serialization and a step procedure that composes and projects. The source is retained through `content-artifact-change`; the grant is `grantExecuteOn` on the declared-change envelope |
| Estate review | The existing `review-flight-plan`, whose implementation is revised through `engineering-change`, for plans pinning the declared release only |
| Existing estate flight capabilities | `record-flight-plan`, `approve-flight-plan`, `resolve-flight-clearance`, `begin-flight-recording`, `attach-run-to-recording`, `complete-flight-recording`, `read-flight-recording`, `read-flight-plan`, `fly-flight-plan`, `fly-flight-step`, `read-flight-closure`, `compile-capability-dsl`, `read-declared-capability-document`, `sql-database-reader` |
| Proof missions | `estate-read-pinned-declaration` and `composition-draft` from the release's case corpus |

## 3. Review held to the foundation

For a plan whose header pins the declared release, `review-flight-plan` reviews by the foundation:

- A Frontier step with its pinned local action, typed input and acceptance is reviewed as declared, not as `STEP_CAPABILITY_UNKNOWN`.
- A step declaring recover, retry, fallback or an alternate route is NOT_CONFORMANT with `ROUTE_NOT_PERMITTED`.
- A foundation pin different from the declared release is NOT_CONFORMANT with `FOUNDATION_UNDECLARED`.

The review keeps its existing findings for estate steps. A plan without a foundation pin is reviewed exactly as it is today.

## 4. Execution sequence

### Step 1 — pin-release-and-estate

**Inputs:** the authorized revision of this plan, the authenticated session, and the consumer flight's landed recording.

1. Read this plan, verify its digest, obtain approval and begin its recording.
2. Read the consumer flight's recording. Pin the release from it, and verify each contract and the composer and corpus digests against the commit it names.
3. Read the declarations and implementation definitions of `review-flight-plan`, `fly-flight-plan` and `fly-flight-step`. Read the review findings retained for `frontier-compose-draft-20261115` revision 2. Confirm `compose-flight-plan` is not yet declared.

**Output and acceptance:** the release, the existing review and execution vocabulary, and the target availability are retained by run ID.

### Step 2 — retain-foundation-release

**Inputs:** step 1.

Retain the canonical release document through the release record, and read it back.

**Output and acceptance:** the release is committed, and its digest equals the digest of the pinned release document.

### Step 3 — implement-estate-composer

**Inputs:** steps 1–2.

1. Author the SQL and the `compose-flight-plan` DSL. Bind the sources and the exact mutation requests to the recording before applying them.
2. Retain the source, run the `engineering-change` preflight and commit with the grant, compile the DSL, and declare it through `capability-from-dsl`.
3. Read back the installed definitions, the declaration and the grant.

**Output and acceptance:** the installed procedure and function equal the approved sources, the installed declaration equals the compiled approved DSL, and `EXECUTE` is granted to the reader.

### Step 4 — hold-review-to-foundation

**Inputs:** steps 1–3, section 3.

Revise the `review-flight-plan` implementation as section 3 states. Bind the source and request before applying, apply through `engineering-change`, and read the definition back.

**Output and acceptance:** the installed definition equals the approved source.

### Step 5 — qualify-conformance

**Inputs:** steps 2–4, the release's case corpus.

For every case:

1. Run `compose-flight-plan`. A composed case must give `stepsJson`, plan digest and mission digest byte-identical to the consumer composer at the release commit. A refused case must give the same refusal code.
2. Record each composed case under a qualification agent `frontier-flight-foundation-qualify-<case>`, with its promise, and review it.

**Output and acceptance:**

- Every conformance comparison holds.
- Every valid case reviews CONFORMANT, including the Frontier steps of `composition-draft`.
- The `ROUTE_NOT_PERMITTED` case reviews NOT_CONFORMANT with that code.
- Every review of a plan without a foundation pin returns the same verdict and findings as before step 4. This is measured on the plans read in step 1.

### Step 6 — prove-primary-flight

**Inputs:** step 5. This plan's approval covers the proof records and the proof flight below.

1. Run `estate-read-pinned-declaration` end to end in the estate:
   - Compose it with `compose-flight-plan`.
   - Retain its promise.
   - Record it as agent `frontier-flight-foundation-primary-proof-20261115`.
   - Read it back. Its digest must equal the consumer DR proof's digest for the same mission.
   - Review it, which must answer CONFORMANT.
   - Approve it with this plan's owner statement.
   - Resolve its clearance, which must answer CLEARED.
   - Fly it with `fly-flight-plan`, which must answer COMPLETE.
   - Read its closure.
2. Compose `composition-draft` with `compose-flight-plan`. Its digest must equal `frontier-compose-draft-20261115` revision 2. Review that revision again; it must answer CONFORMANT.

**Output and acceptance:**

- The estate composes, reviews, clears and flies a foundation plan to COMPLETE.
- The composition-draft plan is the same in both composers and conforms.

### Step 7 — land-estate-declaration

**Inputs:** steps 1–6.

1. Update `docs/authoring-flight-foundation.md` and `docs/architecture.md` with the declared release, the estate composer and review, and the measured conformance.
2. Complete the recording with the plan revision and digest, the release record, the installed artifacts, the conformance and review results, the proof flight and its closure, and the deviations, then read it back.

**Output and acceptance:** a truthful retained landing shows the same foundation release declared and operating in the estate as the primary path, with the consumer as its qualified DR source.

<!-- estate-plan-body:end -->
