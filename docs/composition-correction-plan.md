# Composition by reference: the correction plan

**Status:** built and verified 2026-11-16 (flight `frontier-composition-correction-20261116`; its working notes are [BUILD.md](../flight-work/frontier-composition-correction-20261116/work/BUILD.md)). Landed: in production since 2026-11-16 (`main` at `d163d77`, pushed on the owner’s word, CI/CD run `44003931880`; `/healthz` answered build `d163d77ee6d0`). Built at the owner’s direction (“Is there some confusion about what I need done?? Agents have been screwing me over all day by either not completing the work or deviating from the main objective.”), after this plan was proposed. **Owner:** Sidney Jones. **Corrects:** finding F09 and the violation recorded in [composition by reference](composition-by-reference.md); its rules CE1 to CE8 govern this plan. **Replaces as the design:** slice 1 and slice 2 of the [compose orchestration plan](compose-orchestration-plan.md) and the import and promotion section of the [Capability Composer plan](capability-composer-plan.md).

## 1. What was read before proposing anything (CE5)

| Read | Source | What it established |
|---|---|---|
| The estate catalogue, 846 capabilities | The snapshot of 2026-11-16 20:51 UTC in `flight-work/frontier-promote-inquiry-20261116` | `compile-capability-dsl` compiles DSL text to an authority document. `apply-declared-change` is the governed writer. A search of the names and promises found no capability whose job is to promote a composition by provider binding, and none is needed |
| The nine `analysis-capability-composition-*` capabilities | [Port assessment](capability-authoring-port-assessment.md) | They author one capability of the SQL-procedure profile. They do not compose capabilities and are not used here |
| A retained DSL that already composes by provider | Estate run `935b3a1f-fbe0-1377-0164-65e32aaddf66`, `read-capability-dsl-source` of `generate-python-library-report` | The form: `operation <id> uses provider <capability>`, an optional `config:` line, `input <member> from <operation> <$path>`, `outcome from <operation> <$path>` |
| How this repository already declares a capability from DSL | `scripts/gcp-integration/capabilities/build.mjs` | `apply-declared-change` with change kind `capability-from-dsl` and a `capability-from-dsl-change.v1` payload carrying the source text, verified through `read-harness-authoring-state`. Flown on 2026-11-10 |
| The smallest composition for run `34193871` | Estate run `10da43f3-c3e5-fb42-05c5-30acf20bb0f4`, `compile-capability-dsl` (read-only) of `flight-work/frontier-composition-correction-20261116/work/discover/proof.dsl` | **COMPILED, no diagnostics.** 1,125 bytes of source with one operation, `uses provider generate-executive-financial-report`. The compiler bound that operation to `generic-capability-invocation.v1` and generated the request and outcome steps around it |
| The website’s own model | [Authoring lifecycle](capability-authoring-lifecycle.md), section 1 | “Capability authoring creates a declaration; graph composition assembles existing declarations.” Cards are pins and bindings are claims; that base is conformant. Import, clone promotion, the copied segment and the capture were added on top of it |

Both estate runs were read-only planning reads made outside a recorded flight. Nothing was declared.

## 2. The mechanism

Only what exists.

- **A composition** is its cards (pins of declared capabilities), its bindings, and its operations in order. Each operation binds one card’s capability as its provider and takes each input from the request or from an earlier operation’s output, by path. Where it came from is a reference: the run’s id, its events digest and the cursors of the calls.
- **Deriving from a run** *(corrected by the owner, 2026-11-16: “I should see all the capability cards from the derived run in the created composition.” Derive now places a card for every capability the run, or the call, called: [lifecycle, 2.3](composition-lifecycle.md#23-derive). The text that follows is what this plan first proposed.)* places one card and one operation for the capability the run’s own output names as what produced its outcome (`policy/workbench` `retained.producerPointer`). It reads the run’s events and output, which the run page already reads. It admits nothing and needs no approval. Any call card on the Orchestration tab can be derived from the same way.
- **Promoting** writes the composition’s DSL text on the server, from line forms held as policy data, and proposes one turn: `apply-declared-change`, change kind `capability-from-dsl`. The person approves it in the composition’s conversation, as every effect is approved today. A separate read-only turn, `compile-capability-dsl`, checks the text first when the person asks.
- **The estate is not changed.** No capability is added. `promote-capability-composition` stays declared and unused; retiring it is estate work under its own plan.

## 3. What is removed

`candidate.source` and the import; the source-form promotion request; the segment of copied steps and its scenario views; `candidate.runCapture`, the whole-run capture and its panel; the root-declaration read. The Orchestration tab stays: it draws a run from the run’s own evidence when it is viewed, and stores nothing.

Compositions stored with those members are read through a declared migration (X10): the members are dropped, the cards and bindings stay, and a known run id becomes the composition’s reference. The same migration reads kept revisions. Stored bytes shrink when a composition is next saved; old revisions leave with the normal pruning.

## 4. Enforcement

`architecture/composition-economy`, as specified in [the decision, section 4](composition-by-reference.md#4-enforcement), lands in the same change as the removal, so it is green from its first commit and `main` is never red. **It is a new check and needs the owner’s approval** (README rule 8); approving this plan approves it. The 3.2 MB case is replaced by one reduced to the members its check reads.

## 5. Steps and their cost (CE6)

| Step | What | Cost |
|---|---|---|
| 1. Happy path on the estate, no consumer change | Declare a one-operation composition bound to a cheap read capability (for example `count-declared-capabilities`) under a test identity, run it once, and read its events to see that it called its provider | Two approved estate runs (the declare, and one run of the new capability, which calls a read) and one read of that run’s events. About one minute. It is an estate change: one capability declared, under the owner’s approval |
| 2. Consumer build | The DSL writer (one pure function, its line forms in policy); derive by reference; promotion through the existing change; the removal and the read migration; the enforcement contract; the screens of section 6 | One change. Roughly 400 lines added and 1,500 removed, plus the mechanical contract version references. The suite runs once, about six minutes, because behavior changes |
| 3. Landing | Push on approval, CI, deploy | One CI run, about eleven minutes. No local suite in the landing plan |
| 4. Proof in production | On run `34193871`: Derive, Review, Promote to a new identity, approve | No estate run to derive. One approved estate run to promote. Running the promoted capability runs the report itself and is the owner’s choice |

**What it costs to use, once built**

| | By reference | Today |
|---|---|---|
| A stored composition and each kept revision | A few kilobytes (an estimate, measured in step 2). It grows with the number of cards, never with the run or with any declaration | 1.09 MB for run `34193871`, plus the whole imported declaration |
| A composer or review page | The composition and, on review, its DSL text (1,125 bytes in the proof) | About 1.3 MB of copied graphs and flow inline |
| Deriving from a run | No estate run, no approval | One declaration read to approve, then an apply |
| Promoting | One approved estate run; the request is the DSL text and a few hundred bytes | One approved estate run carrying the whole declaration, after the import above |
| Asking OV3 about it | Expected to fit the 4,000-character objective for a few cards; measured in step 2 | Over the bound by more than a million characters |

## 6. Screens

Every step that changes the consumer lands its screens. Run page, derive sheet: what the composition will bind, and that nothing is copied. Composer: the cards, the operations in order, no pending read. Review: the DSL text exactly as it will be declared, the promotion turn and its result. Compositions list. Removed with their contracts and copy: the import form, the imported-declaration band, the segment and claims panels, the captured-run panel.

## 7. What the reading did not settle

Each is settled in step 1 or at the start of step 2 by one read or one run. If the answer is not what this plan assumes, the work stops and comes back with what is missing (CE8); no other path is built in its place.

1. **What an operation with no `input` line sends its provider.** The proof compiled that way. Only a run shows that it sends the composition’s own request.
2. **Whether a composition must declare outcome variants** beyond its output contract. The GCP builder reconciles variants in a separate declared change.
3. **Whether a contract can be named by its id instead of written inline.** The composition’s own input and output contracts are its interface and are authored; a pass-through should not have to copy its provider’s schema.
4. **The exact `capability-from-dsl-change.v1` contract at its current revision,** read through the invocation preparation the website already uses.
5. **How a binding becomes an `input … from` line.** A binding is a claim between contracts; the DSL maps a member from a path. The default is the whole earlier output as the member the provider declares; the person can change the member and the path.

## 7a. What the build settled

1. **An operation with no `input` line sends its provider `{}`** (the compiled request of run `10da43f3`), so each operation’s request is mapped member by member, `input <member> from <scenario or operation> $.<member>`; the first operation names the scenario, a later one only the operation before it (compile runs `531dd069`, `3fe14deb`, `03c1395a` refused, `08e92150-e652-32c0-b7ef-20c1ee3a4f77` compiled).
2. **Outcome variants** are not written; the estate’s change answers whether it requires them, and the run’s disposition is drawn as answered.
3. **No contract-by-id form exists** (specification read `b6368b66-a5e0-f95a-6285-9363d3edb44d`): the composition’s interface is the first provider’s declared input schema and the last provider’s declared output schema, written inline, as the person’s own reads answer them. That is the one text a composition carries that another capability also declares; its size is the two schemas’, and it grows with nothing else.
4. **The declared change** is `declared-change.v1` with change kind `capability-from-dsl` and a `capability-from-dsl-change.v1` payload (plain reads of `apply-declared-change` r4962755; `scripts/gcp-integration/capabilities/build.mjs`), all policy data (`policy/workbench` `compose.promotion`).
5. **A binding becomes an `input … from` line**, member by member under the members’ own names (CC6). As first built, only a binding between neighbouring cards in placement order was declared and any other was dropped; the owner’s review of the lifecycle (“Promotion is an authoring concern.”) corrected it: the declaration follows the bindings, and what the estate’s grammar cannot declare is refused and named ([lifecycle, 2.7](composition-lifecycle.md#27-promote-authoring-the-composition-as-a-capability)).

**Verified against the estate (read-only):** the text the build writes for a composition derived from run `34193871` (one operation, `uses provider generate-executive-financial-report`, its interface the provider’s declared `executive-financial-report-request.v3` and `executive-financial-report.v1`) is 2,103 characters and compiles with no diagnostics: `compile-capability-dsl` run `51be43b2-97ae-653c-58cd-46ff1c8bc471`. Every top-level member of the provider’s input is mapped, optional ones included; what the estate sends for a member a request omits is its own answer, which the first run of a promoted capability shows.

**Measured cost, as built.** Deriving: one events read with the person’s session (the run page already makes it), one catalog read and one details read per capability placed (both cached), no estate run, no approval; the stored composition holds one card per capability the run called and the run’s id. Promoting: one declared-contract read per provider whose schema is written or whose members are mapped, one preparation of the governed writer, and one approved estate run; the request is the DSL text and a few hundred bytes. The enforcement bounds every stored composition and kept revision at 64 KiB and every request at 68 KiB, and the crawl measures each one it stores. The composition cases are 102 KB, 103 KB and 17 KB (from 3.5 MB).

**Beyond the plan, found by the enforcement:** a kept check stored the estate’s whole check answer. It now keeps the verdicts and names its run; findings are read from the run when drawn (one read per view that draws them).

## 8. Done when

The five conditions of [the decision, section 6](composition-by-reference.md#6-close-when) hold, and a composition derived from run `34193871` is promoted in production through one approved turn and carries no declaration and no run evidence.
