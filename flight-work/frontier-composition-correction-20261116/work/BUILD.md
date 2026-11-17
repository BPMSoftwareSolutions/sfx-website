# Composition by reference: the build, as it stands

Working notes of this flight, kept here so any agent can pick the build up (AGENTS.md rule 15). The plan is
[docs/composition-correction-plan.md](../../../docs/composition-correction-plan.md). The owner’s direction, 2026-11-16,
after the plan was proposed: “Is there some confusion about what I need done?? Agents have been screwing me over all day
by either not completing the work or deviating from the main objective.” The work is built to completion; only the push
waits for the owner’s word.

## Settled by reading (no estate change was made)

| Fact | Evidence |
|---|---|
| `operation <id> uses provider <capability>` compiles | Compile run `10da43f3-c3e5-fb42-05c5-30acf20bb0f4` (read-only) |
| An operation with no `input` line sends its provider `{}` | The compiled document of that run: the request statement starts from `N'{}'` |
| The request is mapped member by member: `input <member> from <scenario-or-operation> <json-path>`; the first operation names the scenario, a later one names the operation just before it | Compile runs `531dd069`, `3fe14deb`, `03c1395a` (refused, with that message) and `08e92150-e652-32c0-b7ef-20c1ee3a4f77` (compiled) |
| `outcome from <operation> $` answers the provider’s own outcome | The compiled outcome statement of `10da43f3` |
| A capability’s own contracts are written inline; the DSL has no contract-by-id form; `uses provider` is not in the specification, though the compiler accepts it | Specification read `b6368b66-a5e0-f95a-6285-9363d3edb44d` |
| The governed writer takes `declared-change.v1` (`contractId`, `changeKind`, `payload`) and answers `declared-change-receipt.v1` | Plain reads of `apply-declared-change` r4962755 |
| The `capability-from-dsl` payload: `capability-from-dsl-change.v1` with `source`, `isMcpTooling` and the `read-harness-authoring-state` verification members | `scripts/gcp-integration/capabilities/build.mjs` (flown 2026-11-10) |

## The design, in one screen

- **Candidate:** `cards`, `bindings`, optional `basis`, optional `derivedFrom` (`runId`, optional `call`, `capabilityId`, `readAt`, `readBy`; provenance, outside the digest). No `source`, no `scenario`, no `runCapture`.
- **Operations** are the cards in the order they were placed (their minted ids). Each binds its card’s capability as provider.
- **The DSL** (`src/lib/composition-dsl.js`, pure; its line forms are policy data): the composition’s own words, its interface (the first provider’s declared input schema and the last provider’s declared output schema, written inline because the DSL has no other form), one `uses provider` operation per card, `input <member> from …` for each top-level member of that provider’s input (from the scenario for the first card; from the card before it when a binding joins them), and `outcome from` the last.
- **Derive** (`compose-derive`, root or a call’s cursor): a new composition with a card for every capability the scope called (the whole run: every call; a call: it and every call inside it), each once, in first-call order, and `derivedFrom`. No binding, no turn, no approval. *(Corrected by the owner after the first deploy: “I should see all the capability cards from the derived run in the created composition.” The first build placed one card, for the outcome's producer.)*
- **Promote** (`compose-promote`): the DSL built on the server from the candidate and the providers’ declared contracts as read with the person’s session, sent as `declared-change.v1` / `capability-from-dsl` to the capability policy names (`apply-declared-change`), proposed as one turn. Approval is refused when the candidate changed since.
- **Read migration:** a stored composition or revision that carries `source`, `scenario`, `runCapture`, `import` or `derivation` is read without them; its cards and bindings stay; a run it named becomes `derivedFrom`; its digest is the migrated candidate’s.

## Steps

Each step's script is in `build/`, numbered in the order it ran; the verification is in `verify/`.

- [x] 1. Ring 0: `composition.js` without the copied members; `composition-dsl.js`; `run-calls.js` gains the producer's call and `derivedCall`; `composition-derive.js`, `composition-run-capture.js` and the scenario views of `orchestration-view.js` removed (01, 02, 10).
- [x] 2. Contracts: `orchestration-defs`, `promotion-defs`, `promotion-request` (the declared change, its payload closed), `composition`, `composition-revision`, `compose-view`, `simulate`, `catalog`, `query/workbench`, the compose inputs, the copy and policy contracts; `run-capture`, `imported-declaration`, `promotion-result` and four inputs removed; versions cascaded against `adad636` (03, 04, 05, 08).
- [x] 3. Store: the declared read migration (`src/store/migrations/content.json`, `contracts/migrations/content` v1, applied in `src/store/content/documents.js`); every earlier-shape example reads through it (09).
- [x] 4. Server: `compose-derive.js` and `compose-promotion.js` rewritten; `compositions.js` `applyDerived`; `compose-admin.js`, `compose-simulate.js`, `compose-documents.js`, `compose-edits.js`, `runs.js`, `admin.js`; `invocations.js` `declaredContract` (11, 12).
- [x] 5. Views and copy: the derive sheet, the composer's operations (`compose/operations.js`), the review's promotion form and DSL text, the list; `scenario.js`, `pending.js` and their styles removed (13).
- [x] 6. Cases, observations and the crawl: three cases reduced to what their checks read (102 KB, 103 KB, 17 KB, from 3.5 MB; two clone cases removed); `observed/compose-orchestration` v4, `observed/composition-promotion` v2; the crawl follows derive, compose, review, promote, approve, result (06, 07, 15).
- [x] 7. Enforcement: `architecture/composition-economy` and `scripts/contracts/sources/composition-economy.mjs`; it found the kept check storing the estate's whole answer, which now keeps its verdicts and names its run (14, 16, 17, 18).
- [x] 8. Documents: the decision's sections 4 to 6, the plan's status and what the build settled, the two superseded plans, the workbench guide, the audit's F09, the testing register (19).
- [x] 9. Verify: generation, types and the version gate (461 contracts against `adad636`) pass; the scoped compose crawl (`verify/compose-crawl.test.mjs`) is green; the DSL for run `34193871` compiles (`verify/compile-derived.mjs`, run `51be43b2-97ae-653c-58cd-46ff1c8bc471`, 2,103 characters, no diagnostics); the suite ran once, 706 of 710 passed, and the four it found (a boundary description over its bound, the copy contract’s stale example, a case’s call typed as text) were fixed in the data and the case contract and their file rerun, 502 of 502 (20).

## Landed

In production since 2026-11-16 (`main` at `d163d77`, pushed on the owner’s word, CI/CD run `44003931880`; `/healthz` answered build `d163d77ee6d0`).

The lifecycle and the generic derive and declaration: in production since 2026-11-16 (`main` at `8d508bf`, pushed on the owner’s word, CI/CD run `44012535386`; `/healthz` answered build `8d508bfc9308`).

## The owner's correction after the first deploy

Testing `d163d77` in production on run `321bffd5` (35 calls to 14 capabilities), the owner found one card and said: “I should see all the capability cards from the derived run in the created composition.” Then: “Document the entire lifecycle so that we get the shit right.” The lifecycle is [docs/composition-lifecycle.md](../../../docs/composition-lifecycle.md); derive was rebuilt to it (scripts 22 to 27): Ring 0 `derivedCapabilities`, the sheet listing the cards, the server resolving each, the cases stating the cards their derivation places, the observation's `cardsFromRun`, `everyCard` and `sizeFollowsCards`. The lesson, for every agent: an owner's requirement (“include the entire run”) is not narrowed to a heuristic of one's own (the outcome's producer); the narrowing was the defect.

## The owner's review of the lifecycle

Reading the lifecycle, the owner: “The lifecycle is generic and shouldn't know anything about the cards that are on the canvas besides the fact that they are capabilities within the estate.” “Promotion is an authoring concern.” And: “claude memory is screwing with your context.” Three things in the first lifecycle were the agent's and wrong: the run's own capability singled out and left off the canvas; promotion described as calling the cards, with the declaration made a sequence in placement order that dropped any binding between non-neighbouring cards; and a paragraph reasoning about what particular capabilities call. Corrected (scripts 28 to 31): derive places every capability that ran, the run's own first; the declaration follows the bindings, and a card fed by two, feeding two, or a cycle is refused and named, never trimmed (the estate's grammar: an operation takes the request or the operation just before it; compile runs 531dd069, 3fe14deb, 03c1395a). The project's agent memory, which carried copying-era design notes into the session, was archived to `memory-archive-2026-11-16` beside it; the repository is the record.

## The promotion form

The owner, after the deploy of `8d508bf`: “What UX did you change for promotion? Why is it prompting me "What is it for?"?” The required “What it is for” field was the agent's addition (it fed the declared capability's `intent:` line), unrequested, and drawn broken. Removed (script 32): the form asks for the new capability's id only, and the intent is the composition's own title. The other changes to the promotion panel follow from promotion by reference: the operations it would declare (or the bindings it cannot), the exact text a proposed request carries, and the change's disposition, in place of the clone's mapping and proof cases.

## What remains

- In production: derive from run `34193871`, review, promote under a new id, approve (one estate run, the owner's), then one run of the promoted capability, which shows that it calls its provider (decision section 6, condition 1).
