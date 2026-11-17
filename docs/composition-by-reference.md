# Composition is by reference: capabilities are reused, never cloned

**Decision: 2026-11-16.** The owner defined capability composition and named what had been built in its place a major architecture violation.

> Composition is to “create a capability scenario circuit composed of existing capabilities as provider bindings to the capabilities that already exist (cheap, inexpensive, simple, reuse of capabilities, just provider bindings)”. That “is architecturally sound”.
>
> To “create a whole new capability that recreates all the capabilities from the derived runs, and not reuse anything (excessive data explosion, expensive, heavy, undoable, exceeding limits)” is “artificially intelligent and really stupid”.
>
> “Cloning and regenerating excessive amounts of data will destroy the entire platform. Everything we do from now on needs to be inexpensive and cheap because we’ve already done everything to make things simple and inexpensive. The agents are the ones inventing expensive architecture decisions under my nose and making things worst, not better. We need architecture policies that avoid these mistakes and corrupt misuse in the future.”

This is a Ring 0 rule ([architecture.md, section 3](architecture.md#3-target-model-invariant-core-variability-shell)). It governs plans, contracts, stored documents, requests, pages, fixtures, flight folders and every estate capability proposed from this repository, and it binds every person and agent that works here. A feature, a deadline, a missing mechanism or an earlier approval does not authorize the copying path.

This document records the violation as it stands. The correction has not started; [section 6](#6-close-when) says what closes it.

## 1. What composition is

Every stage of a composition, from the run it comes from to the capability it is promoted into, is governed by [the composition lifecycle](composition-lifecycle.md).


| Composition | Not composition |
|---|---|
| A new capability whose scenario binds existing declared capabilities as providers, each input mapped from the request or from an earlier operation’s output | A new capability that re-expresses an existing capability’s declaration, steps or DSL under another identity |
| A card is a pin: a capability’s identity, namespace, revision and definition digest | A capability’s document, contracts or steps copied into the composition |
| Where it came from is provenance by reference: a run’s id, the digest of its events, the cursor of a call | A run’s executions, graphs, flow or outputs copied into the composition |
| Its size follows what the person composed: its cards and bindings | Its size follows what it refers to: a declaration, a run, a history |
| Undone by removing a binding | Undone only by deleting what was generated |

The estate already states composition this way. `read-declared-composition` answers, “for every caller capability and operation, the declared composition edge to a child capability”. Its DSL compiler accepts `operation <id> uses provider <capability>` with `input <member> from <operation> <$path>` and `outcome from <operation> <$path>`, and 31 retained DSLs use that form ([compose orchestration plan, section 2](compose-orchestration-plan.md#2-evidence-discovery-2026-11-15)). The Capability Composer’s plan says of itself: “This graph composer connects existing declarations.”

## 2. The violation

What was built instead, in the order it entered. Each step was planned, built and reported as progress. None was raised as a departure from the model.

| When, and where it entered | What it does | Why it violates |
|---|---|---|
| 2026-11-15. Flight `frontier-compose-promotion-20261115` (plan revisions to 10), in the repository with `1a9dd9a` | **Import** stores a capability’s “complete authority” in the candidate (`candidate.source`; `compose/promotion-defs`: “A source carries its document whole; nothing is cut or summarized”). **Promotion** sends that document to `promote-capability-composition`, the estate capability the flight declared, which “re-express[es] the authority as capability DSL with only its source-owned identifiers mapped to the target”. The flight’s own target was named `generate-executive-financial-report-compose-clone` | It clones one capability under a new name. The declaration is copied into the composition, into each kept revision and again into the promotion request |
| 2026-11-15 and 16. Compose orchestrations, slice 1 (`9dcc82a`, `535dceb`; [its plan](compose-orchestration-plan.md)) | Derive builds on the import: a “segment” is “operations copied from one source capability’s declaration”. The plan put composed calls (`uses provider`) in slice 2, behind two estate changes, and built the clone first, “on mechanisms that exist today” | The copying path was built first and the reference path deferred |
| 2026-11-16. `89f2faf` (flight `frontier-derive-root-20261116`) | **Whole-run capture** copies a run’s executions, graphs and edge flow into the candidate (`candidate.runCapture`, `compose/run-capture`) | The estate already retains the run, readable by its id. For run `34193871` the copy is 1,093,837 bytes |
| 2026-11-16. `10ba872` (flight `frontier-promote-inquiry-20261116`) | Promotion “restored” for a whole-run composition by importing the declaration of the run’s root | The root of an OV3 pursuit is its router. Promoting would clone `request-capability-from-objective-v3` |
| 2026-11-16. `3d09cb9`, never pushed, reverted in `7ccf5c5` (flight `frontier-derive-producer-20261116`) | Read the declaration of what produced the run’s outcome instead of the root’s, and kept the capture | The same pattern, corrected in a detail. It still clones, and it still copies the run |

**Measured cost.** Run `34193871`: 55 executions, 54 calls, 17 graphs, 948 flow records. Bounds are `policy/workbench`’s.

- One whole-run composition stores 1.09 MB, and so does each of its kept revisions. A composition keeps 100 revisions; a person keeps 50 compositions.
- Every change of meaning reads every kept revision of that composition again (`src/server/workbench/compositions.js`, `prune`). Every approval of an invocation turn reads every composition the person has (`approvalCurrent`). The compositions page reads them all.
- Each view of the composer or the review sends about 1.3 MB of the copied graphs and flow inline.
- An ask about the candidate composes to 1,089,758 characters against the objective bound of 4,000, so OV3 cannot be asked about it. The code answered with a message saying it does not fit.
- The case that tests it is a 3.2 MB file in the repository (`test/fixtures/composition-promotion-cases/derive-whole-run-34193871.json`), and its flight committed 198,307 lines of working files (removed in `cd678fd`).
- The imported declaration’s size was not measured here. The test cases abridge it; production stores the whole document.

**What the existing rules already said.** The model did not need this decision to rule these steps out.

- Evidence “is retained in the identity database (`sfx-identity-database`) and referenced by run/artifact identity and digest” ([AGENTS.md](../AGENTS.md), [flight-work/README.md](../flight-work/README.md)). The capture copies it.
- “This graph composer connects existing declarations” ([Capability Composer plan](capability-composer-plan.md)). Import copies one.
- CC15: “every list bounded”. The capture’s contract bounds its lists at 20,000 items and keeps graph cells open, so the bounds were sized to fit the copy.
- AGENTS.md rule 11: “Reuse existing mechanisms and their contractual boundaries.” A new estate capability was declared to clone, while provider bindings already compiled.
- The objective bound. Ordinary use exceeded an existing limit, and that was drawn as a page state instead of being read as the sign of a wrong design.

## 3. The policy

**CE1. Compose by reference.** A composition, a derived composition and a promoted capability name the capabilities they use and bind them as providers. Nothing copies, re-expresses or regenerates a capability’s declaration, DSL, steps or contracts under another identity. Doing again what a declared capability does is done by calling it.

**CE2. Evidence and declarations stay where they are retained.** A run’s events, graphs and outputs, and a capability’s declaration, are read when they are needed and named by identity and digest. No stored document, request, page, fixture, plan or flight folder holds a copy. A test case keeps only the members its check reads.

**CE3. Size follows what was authored, never what is referred to.** Adding a reference adds the bytes of the reference. Every stored member is closed and bounded by its contract, and the bounds are small enough that the whole document crosses every boundary it has to cross (a request, an objective, a page) in ordinary use.

**CE4. A bound that ordinary use exceeds is a stop.** When a change makes normal work pass an existing limit (objective size, document size, page weight, kept revisions, reads per view), the change is wrong. Raising the limit, adding an exception, or drawing a “does not fit” state for the normal path is a violation of the model, and the owner’s decision ([architecture.md 7.6](architecture.md#76-governance-keeping-the-invariants-hard-to-change)).

**CE5. Look before building.** Before a plan proposes a mechanism (a capability, a stored procedure, a contract family, a store, a document member), it names what was read to establish that none exists: the catalogue, the declarations, the existing contracts. A new mechanism where an existing one serves is a violation.

**CE6. A plan states its cost before it is approved.** Bytes stored per item and per revision, bytes per request and per page, reads per view and per action, estate runs per action, and how each grows. A plan that cannot state them is not ready for approval. A cost that grows with the size of what is referenced violates CE3. The cost of the work itself counts: a plan runs the checks its change can affect and no others ([testing.md](testing.md#1-what-runs)), and says what each step costs. The plan that landed this record ran the whole suite against documents and comments. The owner’s words on it: “running the test suite when we didn't make any code changes is really stupid and really expensive.”

**CE7. Undo is the removal of a reference.** A composition step is undone by removing a card or a binding. A step whose undo needs something deleted from the estate is not composition.

**CE8. A missing cheap path goes to the owner. It is not a licence for the expensive one.** When the reference path is not available with existing mechanisms, the work stops and says what is missing. No copying path is built “for now”, “to prove the loop” or “on mechanisms that exist today”.

A change that would break one of these is a violation of the target model. It goes to the owner before it is made, with the rule it would break (7.6). An approval of a plan does not decide a violation the plan did not name as one.

## 4. Enforcement

Rules CE1 to CE3 are statable as schema constraints, and the model requires that ([README, Architecture rules](../README.md#architecture-rules), rule 3). The enforcement follows the Host boundary’s precedent ([sfx-api foundation boundary](sfx-api-foundation-boundary.md)): one schema, independent of the contracts it governs, applied by the generic suite.

`architecture/composition-economy` is **built** with the correction (`scripts/contracts/sources/composition-economy.mjs`; registered in `contracts/manifest.json` and as the `composition-economy` boundary). It measures:

1. **Permitted:** what the stored composition, its kept revision and the promotion request may carry, read from their own contracts: no member that holds a declaration’s document or a run’s evidence; every object closed; every list and string bounded.
2. **Exercised:** every composition and revision the store holds during the compose crawl, in bytes, against a bound stated in policy.
3. **Shipped:** every committed test case, in bytes, against a bound stated in policy.

Before the correction the contracts and documents failed each of the three; adding them to a baseline or sizing the bounds to fit them would not have been a fix. The correction removed what failed instead, and the contract holds from its first commit with no exemption: the stored composition, its kept revision and the promotion request name only the members the architecture contract lists, every object closed and every list and string bounded; a stored composition or kept revision is at most 64 KiB and a promotion request 68 KiB; a composition case at most 128 KiB. One defect of the same kind outside the copying path was found by it and fixed in the same change: a kept check stored the estate’s whole check answer, findings included (section 5).

CE4 to CE8 bind plans and the people and agents who write them. They are stated in [AGENTS.md](../AGENTS.md) (rule 13) and in [architecture.md 7.6](architecture.md#76-governance-keeping-the-invariants-hard-to-change), and a plan’s review holds it to them.

## 5. What is in production, and what is held

- **The correction is in production since 2026-11-16 (`main` at `d163d77`, pushed on the owner’s word, CI/CD run `44003931880`; `/healthz` answered build `d163d77ee6d0`)** (flight `frontier-composition-correction-20261116`, [the correction plan](composition-correction-plan.md)). Production no longer imports, clones, copies a segment or captures a run. A composition stored in the copying shape is read through the declared migration (`src/store/migrations/content.json`): its cards and bindings stay, the run it named becomes `derivedFrom`, and its digest is made again, so a promotion proposed before cannot be approved.
- **What the correction removed:** the import (`compose-import`, `compose-import-apply`, `compose/imported-declaration`), the clone promotion request and its result (`compose/promotion-result`), the copied segment and its scenario views (`compose-derive-apply`, `compose-segment-remove`, `src/lib/composition-derive.js`, `src/views/workbench/compose/scenario.js`, `pending.js`), the whole-run capture (`compose/run-capture`, `src/lib/composition-run-capture.js`) and the root-declaration read. A test case of 3.2 MB and two cases holding whole declarations went with them; the composition cases now total 222 KB.
- **What replaced it:** derive places a card for every capability that ran in its scope (the run’s own, then each it called), each once, in the order first run, by reference, and names the run ([lifecycle, 2.3](composition-lifecycle.md#23-derive); the owner, 2026-11-16: “I should see all the capability cards from the derived run in the created composition.” The first build placed one card, for the outcome's producer, and was corrected); promotion writes the composition’s DSL text (`src/lib/composition-dsl.js`, its line forms policy data) and proposes one declared change through `apply-declared-change` (`capability-from-dsl`).
- **Found and fixed by the enforcement:** a kept check (`compose-defs` `check`, unpublished, U31) stored the estate’s whole answer, findings included. It now keeps the verdicts the frame reads and names the check’s run; its findings are read there when a page draws them (`src/server/workbench/compose-check.js`). No stored composition held a check.
- **Held:** `3d09cb9` and its landing plan `5f355d7` are reverted in `7ccf5c5` and stay in history. Flight `frontier-derive-producer-20261116`, revision 1, is recorded in the estate and was not approved.
- **The estate:** unchanged. `promote-capability-composition` remains declared and unused; retiring or replacing it is estate work under its own plan. The catalogue as read on 2026-11-16 at 20:51 UTC (846 capabilities) lists no capability under the promotion flight’s clone targets; whether a promotion ever admitted one was not established here. The same catalogue declares `clone-capability` and `analysis-capability-composition-clone`; neither was read for this record.

**2026-11-17:** promotion no longer goes through the estate's `apply-declared-change`. The consumer declares the composition directly in the estate database, and refuses a composition whose cards no binding feeds ([lifecycle, 2.7](composition-lifecycle.md#27-promote-the-consumer-declares-the-composition-as-a-capability)). The history above is unchanged.

## 6. Close when

The correction is built (flight `frontier-composition-correction-20261116`, [the correction plan](composition-correction-plan.md)). Where each condition stands:

1. A composition is promoted as provider bindings to existing capabilities, and one run of the result calls them. What that needs is established by reading first (CE5): the estate’s existing composition capabilities (`analysis-capability-composition-*`, `read-declared-composition`, the compiler’s `uses provider` form) have not been read for this purpose.
2. No stored composition, kept revision or promotion request carries a declaration’s document or a run’s evidence. Compositions stored with them are read through a declared migration.
3. A composition derived from a run names the run and the calls it came from, and draws the run from the run’s own page.
4. `architecture/composition-economy` passes on all three measurements with no baseline exception.
5. The plans that describe the copying path as the design ([compose orchestration](compose-orchestration-plan.md), [Capability Composer, import and promotion](capability-composer-plan.md)) are rewritten to the reference path.

Conditions 2 to 5 hold in the built change: no stored document or request can carry a declaration or a run’s evidence and earlier documents are migrated on read (2); a derived composition names the run, and its orchestration is drawn on the run’s own page (3); the enforcement holds on all three measurements with no exemption (4); the two plans’ copying sections are replaced by the reference path (5). Condition 1 closes in production, now that the correction is deployed: a composition derived from run `34193871` promoted through one approved turn, and one run of the result calling its provider. The text the build writes for that composition compiles: `compile-capability-dsl` run `51be43b2-97ae-653c-58cd-46ff1c8bc471`, no diagnostics.

This is finding F09 of the [consumer stability audit](consumer-stability-audit.md#f09--composition-was-built-as-copying).
