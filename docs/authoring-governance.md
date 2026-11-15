# Authoring governance and review gates

**2026-11-14. Status: earlier candidate-authoring foundation deployed; flight foundation and live lifecycle qualification open.** The earlier foundation and generic-test cleanup reached production at `14ca30b786195b976a5ba8f5a9f702aba26165b2` ([successful CI/CD](https://github.com/BPMSoftwareSolutions/sfx-website/actions/runs/43643361248)); production health reported build `14ca30b78619`. The [conformance plan, draft 5](authoring-conformance-plan.md) preserves all five findings' acceptance and tracks the flight foundation and lifecycle work. The build history below does not establish those open requirements.

The [capability authoring lifecycle and flywheel](capability-authoring-lifecycle.md) governs users, OV3's operational responsibility, deterministic delivery, admission/discovery and reuse. The [authoring-flight foundation decision](authoring-flight-foundation.md) is the controlling rule for the process: consumer-first implementation/qualification, faithful estate declaration, then autonomous OV3 operation without a required frontier model. LC0–LC4 remain open; historical deployments do not qualify LC0. Completion requires two real cycles with traceable evidence and an unchanged consumer artifact and Host surface. Extend registered JSON Schemas and existing generic observations, never per-capability guardrails.

## Governing invariant

The consumer owns the stable authoring foundation: versioned grammar, local schema evaluation, deterministic candidate/flight-plan construction, typed binding, control and recovery semantics, generic projection, revisions, correlation and evidence acceptance. The estate supplies compatible declarations and execution results. It cannot change the authoring process or verification minimum, disable local authoring or make supported variability require a consumer release. Declare the consumer's qualified foundation; do not independently author a mutable estate workflow that becomes the authority over it.

Execution, admission, installation and domain fulfillment remain externally owned. Local authoring and verification of received evidence confer none of those authorities. Complete delivery of the accepted document domain remains required. Resource budgets must be explicit and measured; truncation, silent loss or an objective-size restriction cannot become a completion exception.

## Flight foundation release gate

The [plan, AF1–AF6](authoring-conformance-plan.md#82-consumer-owned-flight-foundation) is required product work. Governance must establish consumer contract/implementation identity, deterministic composition and recovery, faithful estate execution binding, and normal OV3 operation with no frontier dependency. Model proposals and typed judgments enter as contracted inputs; they cannot waive proof or mutate an active plan. Compatible recipes may add obligations but cannot remove the consumer minimum.

Contract cases must cover hostile estate changes, substituted execution revisions, stale proposals, unknown effects, concurrent resume, missing result delivery and ordinary operation with frontier assistance unavailable. Use independent generic measurements against consumer-owned schemas. The schemas and observations for these new requirements are not yet established by this documentation change; keep that gap open rather than borrowing old passing counts. Foundation-defect repair is an explicit versioned change, followed by declaration/requalification; it is not an estate data edit or per-flight escape.

## The five findings and their contracts

| Finding | Governing decision | Generic enforcement |
|---|---|---|
| R1. Ownership contradiction | The stable authoring mechanisms belong in the consumer; the assessment's kernel-location statement is withdrawn | Grammar, validation, determinism, revisions and independence; new `observed/authoring-local-stability` v1 compares complete candidates with estate availability varied |
| R2. Mutable result schemas control acceptance | Apply a consumer-owned minimum and the exact producer schema associated with execution. Retain identity, revision, bytes and digest | `workbench/authoring-verification` v1 and `observed/authoring-verification` v1 compare actual records, producer schema evaluation, invocation metadata and served scenario bytes |
| R3. Unavailable validation still appears bound | Exact correlation alone is unverified. Missing/nonconforming minimum, schema or provenance never renders as bound/stale verification | Verification schema requires conformance, minimum, execution snapshot and authorized readback facts for either state |
| R4. Profile label carries fulfillment across edits | Separate reusable definitions from candidate/request/profile-scoped assessments. Semantic edits stale old evidence; title/layout edits do not | Profile-state minimum and `observed/authoring-profile-scope` v1 compare the actual subject to the corresponding admitted/read invocation; positive same-profile source-edit fixture |
| R5. Payload and size assumptions stand in for forwarding | Approval binds exact bytes; measure full serialized admission and final-call readback. Projection duplication and JSON escaping count | `observed/authoring-transport` v2 measures actual carrier, approval attachment, raw wire bytes, budget and final input; fixture-declared projection is evaluated independently |

Producer contracts add constraints; they never replace the minimum. A producer schema of `true`, a current schema with the same ID, or a result claiming success cannot establish verified evidence. Historical verdicts retain the schema that gave them meaning. Refreshing metadata requires a new assessment, not a reinterpretation of history.

## One qualification mechanism

`workbench/authoring-case` v5 governs JSON documents under `test/fixtures/authoring-cases/`, including explicit corpus membership. The existing `test/helpers/workbench-author.js` drives real HTTP forms, approval, storage and views against the fake API. `authoring-measure.js` independently computes canonical digests, evaluates schemas and projections, and compares actual boundary values. The fake serves variable declarations on the existing scenario operation and records raw admission bytes; no new HTTP operation is introduced.

Cases select versioned qualification contracts and supply variation: estate availability, producer schema before/after admission, profile pins, result bodies, multiple calls, forms, wire budgets, edits and requirement timing. Case identities never select helper behavior. All observed contracts are registered in `contracts/manifest.json` and `contracts/boundaries.json`; the existing generic source and observed suites enforce them. No new guard, test class, per-finding unit test, skip, expected failure or allowlist is introduced.

| Measurement corrected | Why the requirement remains strict |
|---|---|
| Record the final scripted CALL's input, not the first | The output's result must still match the final invocation; the recorder now measures the right fact |
| Give the ordinary proof fixture its missing expectation and a declared producer form | The request still must conform. `proof-without-expectation` preserves the adverse document; the consumer must not invent data |
| Permit preserving a malformed result as nonconforming/unavailable | Previously the consumer was required to repair an immutable external answer. The result is preserved and verified presentation is forbidden |
| Represent unresolved profile before any approval | No fabricated run is needed at import; verified/stale states still require evidence and exact subject scope |
| Remove bound/stale expectations from correlation-only fixtures | The dedicated execution-pinned positive fixture still requires bound then stale; an implementation cannot pass by making every check unavailable |

The source-qualified proof contract remains a profile qualification, not a universal scalar-expectation restriction. Its source provenance remains `sfx-platform@1b56b2a92592085f5d3e81bfa19891bb918081f0`. Target verification and profile records are internal consumer contracts, not newly invented API response contracts or claims of current estate publication.

## The build (2026-11-14)

Built by track on `authoring-conformance` and merged with the F02, F03 and F08 work. Commits are in the [plan](authoring-conformance-plan.md) section 8.

| Track | What it made the consumer do | Qualified by |
|---|---|---|
| Foundation (`d747510`) | New `authoring-check`, `authoring-profile` (collection `authoring-profiles`), `author/checks`, `author/profile`, `author/requests` and `input/author-forms`; versions of draft, view, page context, workbench content and query, `policy/workbench` v9 (projection, grammar forms, delivery, verification pointers, kept profiles, OV3 payload contract), `conversation` v6 (turn attachment), `admission` v3 | The existing source and observed suites |
| Evidence and verification (`5fec918`) | Final-call correlation with structured payloads canonical; the verification minimum; snapshots pinned to the execution (read through `readCircuitScenario` by `detailId`); correlated and nonconforming states | `observed/authoring-evidence` v3, `-verification` |
| Requests and forms (`354c619`) | One data-only projection; grammar forms as data reproducing the earlier request texts; a form pinned per check; diagnostics | `observed/authoring-transport` v2 and the `rq-refused-forms` cases |
| Profiles (`9ced0c2`, `3ec7bdf`) | Definitions apart from assessments; the verification record accepted by its run | `observed/authoring-profile-scope`, `-contract-fidelity`; positive cases `pr-verified-assessment`, `pr-semantic-edit`, `pr-refreshed-revision`, `pr-malformed-delivery` |
| Delivery (`6f4e9fa`) | The exact request is the turn's attachment; admission budgets derived and measured by one shared body builder; release qualification script | `observed/authoring-transport` v2; the live record `docs/records/authoring-transport-2026-11-14.json` |
| Evaluator (`38fee65`, `3fd57d8`) | The consumer's own evaluator from the specification, Draft 2020-12; the authoring grammar's vocabulary refuses only another dialect | `policy/authoring-evaluation` v1, `observed/authoring-validation` v3, `observed/authoring-validation-corpus` v1 |
| Program authority, F02 (`0f4f32f`, `447149c`) | Boards show the estate's decisions with receipts; no local progression; the `program-decision` action ("Ask the estate") | `observed/consumer-program-authority`, `consumer-decision-delivery`, `consumer-decision-cases` |
| Outcome continuity, F03 (`a36f8a1`, then the follow-up) | A structured outcome kept whole and drawn on every surface; per-run `workbench/retained-outcome` documents | `observed/consumer-outcome-continuity`, the retained-outcome crawl observation |
| Boundary, F08 (`3432ecf`) | The six incident operations and `readRunPage` stay out of `policy/sfx-api` | `architecture/sfx-api-boundary` |

**Corrections the inspection required.** (1) The first outcome-retention pass did not close F03: an API-valid 59,714-byte outcome past 2,000 members was omitted. Continuity v1 is unchanged; the follow-up keeps the exact JSON, bounded by the API's delivery bound, and the crawl now carries counterexamples of 59,714 bytes and of 2,097,152 bytes (the `readRunOutput` bound), each rendered surface required independently. (2) The program-decision observation could be satisfied by diagnostic fields alone; every claim is now bound to one delivered decision record, and the counterexample is refused in the crawl. (3) Profile checks never resolved against a real record because two digests of different domains were compared; the record is matched by candidate, request and run. (4) The evaluator adapted from Ajv and its three dependencies (`fast-uri`, `json-schema-traverse`, `fast-deep-equal`) was attributed and was an architectural dependency, and it made the comparison non-independent; it was discarded. The consumer's own evaluator was written from the specification, and the owner directed a contract-driven qualification: an evaluation profile, expected verdicts with provenance, discrepancies kept red, explicit reference changes and a corpus manifest. The reference is `@hyperjump/json-schema` 1.18.0 (owner-approved 2026-11-14). Ajv 8.20 under `{strict: false, allErrors: true}` applied extensions (`nullable`, earlier-draft `dependencies`) and read a `$async` promise as valid; those are reference defects, not rules relaxed. (5) A forced worktree removal through a junction emptied the shared `node_modules` at about 14:24; it was restored from the lockfile (`npm ci`, 9 packages).

## Completion and remaining implementation

The build implements runtime pinning, profile resolution, schema evaluation and delivery; the gates above measure it. Stored and view contracts evolved additively (every earlier authoring draft is still accepted). The verification and profile schemas are enforced over observations; whether each production boundary also validates against them is measured, not assumed, and a red observation blocks a conformance claim.

The local-stability observation now exercises every edit type, copy and restore under the estate answering normally, down and with garbage; the documents, candidates and revisions are equal across the three. Definition drift and retained-reference retrieval remain to be added as those paths gain coverage. Missing planned coverage is explicit work, not an exception to the invariant. The authoring grammar takes object schemas and object inputs, so root boolean schemas and scalar root instances are outside its domain (nested values cover them); the validation corpus records this as its coverage domain.

Fake execution metadata establishes the target qualification scenarios, not live publication of an execution receipt. Source-verified forwarding and an authorized execution/readback on the existing transport remain necessary for end-to-end qualification. The first live run (2026-11-14, the test API) had both admissions accepted (262,801 and 524,905 bytes on the wire) and both runs complete, but the readback did not establish the final call's exact input, so the record is `qualified: false`; the second run is recorded in the plan's section 6.6. A permissive OV3 payload declaration is not that proof. If the established output cannot prove the executed schema revision, remote verification remains unavailable while local authoring continues.

The G3/G7/G11/G12 post-coverage work remains separate and is not claimed by this revision. Audit F02, F03 and F08 are built on this branch and the other findings stay as the [audit](consumer-stability-audit.md) records them. Required red gates block a conformance claim; no fixed number of tolerated failures establishes completion.

## Historical integration result

The earlier baseline at `d41f806` was **459 tests, 449 passing, 10 failing, zero skipped**. The updated run at the first revision reported 466 tests, 454 passing, 12 failing; that is history. After the build, `node --test test` reports **675 tests, 675 passing, 0 failing, 0 skipped/cancelled/todo**; no observation fails, the owner's two consumer-stability migration checks (continuity, program authority) and the API boundary's three checks included.

Schema generation, versioning against `main` (**427 authored contracts**), TypeScript and whitespace checks: **pass**. The source/registration contract suites pass within the 675. The live transport runs are in the plan's section 6.6: delivery through OV3 is not a qualified path, which is estate work kept apart from these invariants. Pushed to main at the owner's word on 2026-11-14.

## Deployed foundation result

The subsequent main-workspace cleanup qualified the package's nine test files: **633 passed, 0 failed, 0 skipped**, with generation, typechecking, schema versioning and whitespace checks passing. The [testing record](testing.md) identifies the contract changes and direct probes. CI/CD passed for deployed revision `14ca30b78619`; production liveness and storage readiness were healthy. This supersedes the earlier no-push/no-deployment status, without claiming qualified live transport or full consumer conformance.

Use the package's `npm test` target (`node --test test/*/*.test.js`); on local Node 20 explicitly expand the same nine files. Do not discover tests from other checkouts. Lifecycle evidence and coverage still required are recorded in [the lifecycle decision](capability-authoring-lifecycle.md#5-proof-and-generic-enforcement).

## Lifecycle integration status, 2026-11-14

The consumer now stages a document from an owned, approved completed run, shows its complete document and diagnostics, and applies it through the existing conditional revision path. Generic direct invocation resolves an authorized declaration, keeps the reviewed input schema and payload, rechecks the declaration at approval and uses the established admission operation once. Controlled observations cover proposal fidelity and declared invocation over unrelated cases; the same nine-file suite passes **650 tests, 0 failed, 0 skipped** after the first live diagnostic corrected an unwanted input wrapper. Generation, typechecking, schema versioning, whitespace and the GCP capability-builder self-test pass.

These are consumer connections, not completed lifecycle proof. The first explicitly approved direct run reached the checker but returned a refusal. Its retained events exposed the wrapped input; the raw-wire observation now evaluates the actual input against the independent reference. Direct results remain whole and unverified where execution-associated schema/profile pins are absent. Current live evidence, further approval scope and LC1–LC4 states are tracked in the [conformance plan](authoring-conformance-plan.md#81-lifecycle-closure). No capability admission or subsequent-reuse proof is claimed.

## Generic DR projection correction, 2026-11-15

The owner clarified that OV3 and the estate are primary; the consumer is a generic, contract-driven DR backup for estate repairs and outages OV3 cannot yet fulfill. This supersedes consumer-primary ownership and mandatory consumer-first delivery. It does not permit a bespoke consumer workflow or a replacement execution/recovery subsystem.

Flight grammar/request/plan/response v2 now pin explicit stage expectations and profile-obligation coverage and project them, with typed prior-step bindings, into the existing flight promise and recording format. The existing executor retains review, approval, dispatch, failure stopping and optional recovery. Capability/input/output revision pins are mapped to its existing checks; execution identity and digest pins are retained as metadata, which alone does not establish enforcement or actual execution association. The current executor only dispatches its declared namespace; projection refuses a different namespace instead of discarding it.

All 677 package tests passed with zero failures, skips or cancellations. The existing generic authoring observer measures deterministic projection, acceptance edits, typed bindings, obligation coverage and pin preservation across unrelated JSON cases. No new test class or capability-specific assertion was added.

Live read-only qualification run `eb4c2f16-5b42-8041-0191-b66f7f2e12a5` passed the composer's serialized admission expectation to the existing estate acceptance function. It returned `accepted: true` for a COMMITTED receipt and `refused: false` for a REFUSED receipt, both admitted by the permissive producer schema. Output digest: `sha256:033a142d8dcbc859dc30bb7f8e10d2556e6a973b14155f5c88105265a8322d67`. The current session and all 841 catalogue entries were read through established operations. This proves that acceptance counterexample is representable and distinguishes outcomes in the existing evaluator; it does not establish a completed repair flight, qualified executable binding or autonomous OV3 cycle.

The repair clock remains open from 2026-11-15T06:02:28.439Z. The ten-minute SLO is breached; it is not reset by this consumer correction. The observed Node-target authority-envelope failure and execution-association qualification remain open.

The owner additionally clarified the general composer invariant for all variable work: intent/authorization → retained deterministic plan → execution → truthful landing → governed promotion of qualifying work → subsequent reuse. The narrow projection correction does not implement or prove that entire cycle. The diagnostic calls recorded above are ad hoc evidence and are not retroactively planned flight execution.
