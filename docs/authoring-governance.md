# Authoring governance and review gates

**2026-11-14. Status: enforced target requirements; production implementation remains nonconformant.** The [conformance plan, draft 3](authoring-conformance-plan.md) resolves all five review findings. This record supersedes the completion implications of the port at `70ed3b9` and the earlier “only advisory is red” statement. This revision changes contracts, shared qualification and governing documents; runtime source and public assets are unchanged.

## Governing invariant

The consumer owns the stable authoring foundation: versioned grammar, local schema evaluation, deterministic construction, generic projection, revisions, correlation and evidence acceptance. The estate supplies variable declarations and execution results. It cannot change the consumer's minimum verification rule, disable local authoring or make supported variability require a consumer release.

Execution, admission, installation and domain fulfillment remain externally owned. Local authoring and verification of received evidence confer none of those authorities. Complete delivery of the accepted document domain remains required. Resource budgets must be explicit and measured; truncation, silent loss or an objective-size restriction cannot become a completion exception.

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

`workbench/authoring-case` v3 governs JSON documents under `test/fixtures/authoring-cases/`. The existing `test/helpers/workbench-author.js` drives real HTTP forms, approval, storage and views against the fake API. `authoring-measure.js` independently computes canonical digests, evaluates schemas and projections, and compares actual boundary values. The fake serves variable declarations on the existing scenario operation and records raw admission bytes; no new HTTP operation is introduced.

Cases select versioned qualification contracts and supply variation: estate availability, producer schema before/after admission, profile pins, result bodies, multiple calls, forms, wire budgets, edits and requirement timing. Case identities never select helper behavior. All observed contracts are registered in `contracts/manifest.json` and `contracts/boundaries.json`; the existing generic source and observed suites enforce them. No new guard, test class, per-finding unit test, skip, expected failure or allowlist is introduced.

| Measurement corrected | Why the requirement remains strict |
|---|---|
| Record the final scripted CALL's input, not the first | The output's result must still match the final invocation; the recorder now measures the right fact |
| Give the ordinary proof fixture its missing expectation and a declared producer form | The request still must conform. `proof-without-expectation` preserves the adverse document; the consumer must not invent data |
| Permit preserving a malformed result as nonconforming/unavailable | Previously the consumer was required to repair an immutable external answer. The result is preserved and verified presentation is forbidden |
| Represent unresolved profile before any approval | No fabricated run is needed at import; verified/stale states still require evidence and exact subject scope |
| Remove bound/stale expectations from correlation-only fixtures | The dedicated execution-pinned positive fixture still requires bound then stale; an implementation cannot pass by making every check unavailable |

The source-qualified proof contract remains a profile qualification, not a universal scalar-expectation restriction. Its source provenance remains `sfx-platform@1b56b2a92592085f5d3e81bfa19891bb918081f0`. Target verification and profile records are internal consumer contracts, not newly invented API response contracts or claims of current estate publication.

## Completion and remaining implementation

These gates expose gaps; they do not implement runtime pinning, profile resolution, full schema evaluation or delivery. Existing stored and view contracts still require additive evolution and runtime adoption. The new profile and verification schemas are enforced over observations now; they are not yet production validators on those boundaries.

The local-stability observation currently exercises reimport/construction with normal, disconnected and malformed API responses. It does not certify every edit under outages. The shared mechanism must extend through semantic edits, copy/restore, definition drift, larger artifacts and retained-reference retrieval as those paths are implemented. Missing planned coverage remains explicit work, not an exception to the invariant.

Fake execution metadata establishes the target qualification scenarios, not live publication of an execution receipt. Source-verified forwarding and an authorized execution/readback on the existing transport remain necessary for end-to-end qualification. A permissive OV3 payload declaration is not that proof. If the established output cannot prove the executed schema revision, remote verification remains unavailable while local authoring continues.

The G3/G7/G11/G12 post-coverage work remains separate and is not claimed by this revision. Audit F08 and the other consumer-stability failures remain open. Required red gates block a conformance claim; no fixed number of tolerated failures establishes completion.

## Verified result

The earlier baseline at `d41f806` was **459 tests, 449 passing, 10 failing, zero skipped**. The completed updated run of `node --test test` reports **466 tests, 454 passing, 12 failing, zero skipped/cancelled**. The new local-stability observation passes. The new verification and profile-scope observations are red, exposing absent consumer verification records, execution snapshots and candidate-scoped profile state. Existing authoring validation, correlation, fidelity, transport and independence failures remain, alongside the permitted/exercised API boundary, outcome continuity and program-authority failures. The failed observed-suite parent is included in the total. The crawl completes; these are schema violations, not missing measurements or driver errors.

Schema generation, versioning against `HEAD` (**392 authored contracts**), TypeScript and whitespace checks pass. The source/registration contract suites report 243 passing and the one pre-existing permitted API-surface failure. Runtime source and public assets have no diff. No live execution, deployment or forwarding qualification is claimed by these loopback results.

Use `node --test test` (the repository's `npm test` target). Unqualified discovery can include other checkouts under `.claude/worktrees`; those are not this checkout's qualification.
