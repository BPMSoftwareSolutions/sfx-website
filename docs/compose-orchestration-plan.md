# Compose orchestrations: build plan

**Whole-run correction, 2026-11-16.** The owner's request supersedes the slice-1 toolbar default below: **Derive a composition** starts at the run's root and preserves every nested invocation occurrence, its parent and invoking cell execution, invocation order, each captured graph's operations/ports/edges, and observed edge transitions. Capability identity does not collapse repeated calls. An explicitly selected call retains the existing single-capability derivation.

The whole-run candidate carries `runCapture` separately from imported `source`/`scenario`. Its history and digest protect the captured structure. The composer and review draw the hierarchy, link the original run, and expose the retained graph and flow data. Graphs are shared by their retained digest; invocation instances remain distinct. Disconnected or missing graph evidence is refused rather than silently omitted.

Run `34193871-4572-f179-b63c-a192a3714ebc` supplies 55 executions, 54 calls, 17 graph definitions, and 948 edge transitions. Its evidence does **not** retain field-level input mapping expressions; the UI distinguishes observed port and flow connections from those absent expressions.

**What a whole-run composition reads and promotes (corrected 2026-11-16, flight `frontier-derive-producer-20261116`).** The whole run is kept as evidence, and its segment is derived from **what produced the run’s outcome**: the root’s own call that reached the capability the run’s output names (`policy/workbench` `retained.producerPointer`, read with the person’s own session; `src/lib/composition-run-capture.js` `producerCall`). In run `34193871` OV3’s `act` ran four times (twice `read-dsl-authoring-fingerprint`, then `generate-executive-financial-report`, then `verify-objective-fulfillment`); its output names `generate-executive-financial-report`, reached at call 522. The declaration read of that capability is proposed with its derivation kept pending (OD11), and applying it gives the candidate its `source`, its `scenario` and its cards beside the capture, so the existing source-form promotion clones that declaration (OD2). The root’s own declaration is read only when the output names no capability the root called: the run’s work is then the root’s own. A pursuit’s root is its router, and its declaration is never what a whole-run composition promotes: the fix of earlier that day read the root’s, so promoting would have cloned `request-capability-from-objective-v3`. A whole-run composition that carries no declaration yet proposes the read from its own page and from Review, and Review says what stands before the promotion and offers it. Promotion keeps its existing declaration semantics; no executor, estate protocol or operations-form promotion is added (that is slice 2).

**Status:** draft 1, 2026-11-15. **Owner:** Sidney Jones. **Direction:** “option 2: Teach the Composer how the estate composes” (2026-11-15). **Design:** [designs/compose-orchestration/](../designs/compose-orchestration/index.html), draft 1, approved by the owner (“approved”, 2026-11-15; commit `95d8d79`), with the corrections of section 4. **Extends:** [the Capability Composer plan](capability-composer-plan.md) (CC1–CC16, CD1–CD18 and its import and promotion of 2026-11-15). **Rules:** [README architecture rules](../README.md#architecture-rules), [architecture.md](architecture.md) section 3 and its flight foundation, [the authoring flight foundation](authoring-flight-foundation.md), [testing.md](testing.md), [the consumer stability contract](consumer-stability-contract.md).

**How to read it.** Section 1 is what done is. Sections 2 to 4 are the evidence, the model and what the evidence corrects in the design. Section 5 lists every statement this plan changes. Sections 7 and 8 are the two slices. Sections 9 to 11 are the checks, the flights and the risks.

## 1. Goal and done

A person, or OV3, takes an orchestration OV3 ran as **planned work**, sees it whole, derives a composition from it in the estate’s own form, and has the estate promote it into a declared capability that OV3 can reuse. Then the composition can be changed the way the estate composes: calls to other capabilities with their inputs mapped from earlier outputs.

The work is two slices. The first proves the loop end to end on mechanisms that exist today; the second makes compositions changeable.

**Every delivery is observable** (owner, 2026-11-15: “We need to ensure we always deliver the UX, and never short of that”; AGENTS rule 6). No flight lands consumer work without its screens. Each flight’s acceptance includes its pages rendering in the real app, and its landing lists the pages to open. Section 10 says what each flight lets you see.

**Slice 1 is done when** (flights F1 and F2):

1. A flight pursues “Generate a financial performance report for MSFT” as a planned OV3 step; its run belongs to the flight’s recording.
2. Its orchestration is drawn from the run’s evidence: every call, the operation that made it, its kind, in order.
3. A composition derived from the run’s `act` is saved under `workbench/composition` v5: the act capability’s authority as `source`, and a `scenario` holding its 18 operations in order with each of the 6 calls claimed as what the run called; read back valid, its digest covering the scenario.
4. The existing promotion (`promote-capability-composition`, source form) answers `PROMOTED`.
5. One run of the promoted capability, with the request the derivation run’s act received, makes the calls the scenario claims, and the composition draws that comparison.
6. A second pursuit of the objective is drawn; the landing says whether OV3’s act called the promoted capability.

Every item above is seen on the screens of section 7.4, which land with F1.

**Slice 2 is done when** (flight F5): a composition changed with a composed call (a `uses provider` call whose inputs are mapped from an earlier operation’s output) is promoted through the estate’s operations form, and one run of the result makes the calls the composition declares. An ad hoc run’s composition is refused (`NOT_QUALIFYING_WORK`).

Not done by: drafts alone, a promotion without its run, or reuse claimed from the promotion.

## 2. Evidence (discovery, 2026-11-15)

Reads only, each a retained run; the design’s section 10 and the plan’s flight records list the run ids.

**The estate**

| Finding | Source | Consequence |
|---|---|---|
| A capability is ordered operations; steps build the next request; most calls go through `generic-capability-invocation.v1`, whose target is always read at run time (`capabilityIdPath`); no configuration names a fixed target (284 port invocations across 166 capabilities share one key set) | The report capability’s declaration; `read-declared-composition`; `generic-capability-invocation.v1` r4962883 | A call that follows a step is named by that step |
| The report’s steps hard-code their callees (`prepare` → `analyze-financial-position`, `identify` → `scrape-web-page`, `deliver` → `author-workspace-file` or `download-artifact`), share state through session keys in order, and write the source’s name into their output | `analysis.finance_executive_report_step` | Copied steps move as one ordered chain; a pinned call inside it is a claim a run verifies |
| Capability DSL cannot declare a call to another capability’s scenario (`invoke-scenario` must target a scenario of the same document); `SCENARIO_CHILD` calls exist only through `capability-authoring`, which keeps no DSL and has no compile proof | `analysis.compile_capability_dsl`; OV3 r5253189 | The design’s “calls as declared children at their revisions” is not buildable |
| The compiler accepts `operation <id> uses provider <capability>` with `config:` and `input <member> from <operation> <$path>`, and `outcome from <operation> <$path>`; 31 retained DSLs use it; the published DSL spec (`capability-dsl-specification.v1`, `sha256:1b0abc59…`) does not document it | `analysis.compile_capability_dsl`; `generate-python-library-report` | The estate’s own dataflow composition: the form slice 2 uses, once the spec documents it |
| The existing promotion re-expresses an imported authority as DSL (`prepare`), compiles and proves it equal (`admit`), declares it, reads it back (`discover`, `return`); installed at r5253218; it has never run live end to end | `analysis.compose_promotion_step`; flight `frontier-compose-promotion-20261115` | Slice 1 promotes through it; its first live run is a step of the proof |
| A port definition digest includes the port’s address; identical configurations get different digests | the estate model | A copied step is pinned by its source’s port digest and proven by configuration equality |
| The composition read omits calls through `sda-projected-capability-invocation-port.v2` (`model`, `review-model` → `ask-model`), and each use of it is a capability run the person approves | `read-declared-composition` against run `94573e62`; GD14 | Slice 1 draws the run’s own evidence: each call’s kind comes from its calling cell’s port, as the run’s execution graph names it. Comparing with the declared composition (and marking “shown by the run”) is OE2’s, later |
| A run’s execution graph names every cell of every capability it ran (`execution-graph-captured.v1`: cell id `cell:mechanic:<operationId>`, its port as `authorityId`, sequence edges) | run `94573e62`’s events | A capability’s operations, in order, steps and calls, are read from the run; no capability read is needed to draw an orchestration |
| Both kept MSFT pursuits are ad hoc (`flight_recording_id` null) | `evidence.run` | The proof pursues the objective as a flight |

**The consumer**

| Finding | Source | Consequence |
|---|---|---|
| The website’s retained-run read carries no flight recording reference (U24) | `src/content/workbench-operations.json:740` | Whether a run is planned work is the estate’s to answer (slice 2) |
| `external/sfx-api/event` v1 types a nested invocation’s `capabilityId` and `rootExecutionId` only | `contracts/external/sfx-api/event.schema.json:176-223` | Reading the operation that made a call takes event v2 |
| The candidate is defined in `compose/promotion-defs` v1; replacing `compose-defs` v1 would force 40 contracts, among them `workbench/conversation` | `scripts/contracts/compat.mjs` over every `$ref` | New definitions go in a new defs file |
| Applying an OV3 proposal rebuilds the candidate without `source` | `src/lib/composition-proposal.js:197` | A defect today, fixed in F1 |
| One contract version per content collection; a stored document that fails it reads as unreadable; no content migrations | `src/store/content/documents.js:42-80,152-166` | composition v5 and composition-revision v3 are additive |
| No `compose-derive` input exists; the composer is not given `readEvents` | `contracts/workbench/input/`; `src/server/workbench/admin.js:285-291` | A new input v1; inject `readEvents` |

## 3. The model

| Object | What it is |
|---|---|
| **Orchestration** | A run’s calls as a tree, drawn from its kept evidence: each call’s capability, the operation that made it, its declared kind, its order. A replay: it ran |
| **Segment** | An ordered run of operations copied from one source capability’s declaration (its steps and the calls between them), moved and removed as one |
| **Step** | An operation done through the capability’s own port. Never written by the website; it exists only inside a segment |
| **Claimed call** | A call inside a segment. Its step names its callee; the composition records what a run called as a claim, and promotion’s run verifies it |
| **Composed call** (slice 2) | `uses provider`: a call to a declared capability, with static `config` and inputs mapped from the scenario or an earlier operation’s output path. The composition names its callee |
| **Scenario** | The candidate’s operations in order, what it was derived from, and its claims |

A card stays a capability (CD3); a binding stays a claim (CC4). Slice 1 draws a run’s own evidence; where it later meets a declaration that differs (OE2), both are drawn and the difference is named.

## 4. What the evidence corrects in the design

The design was approved before the estate discovery. These corrections hold to it everywhere else; the screens are built with them (F1, and F4 for slice 2).

| Design | Corrected | Because |
|---|---|---|
| A derived call is “Pinned by this composition”; promotion writes calls “as declared children at their revisions” (screens 5, 7) | A derived call is **claimed**: what the run called, verified by the promoted capability’s run. Its step still names it | DSL cannot declare scenario children; copied steps hard-code their callees |
| “Call another…”, “Name at run time” on a derived call (screen 5) | Not offered on a claimed call. Calling another capability is a **composed call** (slice 2) | Same |
| Move, remove or copy a single step (screen 6) | A **segment** is moved or removed as one; steps are never copied singly | Steps share ordered session state |
| A step’s identity is a configuration hash | Slice 1: the operation within the source’s pinned document. Slice 2: the source’s port definition digest, proven by configuration equality | Port digests include the address |
| Review: “Every call names its capability: 6 of 6 pinned” (screen 7) | “Every call claimed from a planned run: 6 of 6; verified by the promoted capability’s run” | Same as the first row |
| Pins hold | Pins are checked at promotion; at run time a call reaches its callee’s current revision, and the canvas says so | `generic-capability-invocation.v1` and `uses provider` run the current declaration |
| `model` and `review-model` drawn “Through a port” / “Shown by the run” (screens 2, 9) | Drawn as the run’s graph names their calling cells: `generic-capability-invocation.v1`, so “Named at run time” | Run `94573e62`’s graph (F1 foundation) |
| Derive from OV3’s whole pursuit (screen 3) | Slice 1 derives from a call: any call card offers Derive, the `act` call by default | `derivedFrom.call` is a call’s cursor |

## 5. Statements this plan changes

| Statement | Today | With this plan | Carried by |
|---|---|---|---|
| “Not a second graph vocabulary”: the canvas adds no node or edge kind of its own (composer plan, 1) | Cards and bindings | **Kept.** The canvas also draws the estate’s own composition: operations, steps, calls of the estate’s declared kinds. Kinds and words are policy data | `policy/workbench` v12 `compose.callKinds` |
| The candidate is cards, bindings and an imported `source` (composer plan 3.2) | `workbench/composition` v4 | **Extended.** The candidate may carry a `scenario`. Additive | `workbench/composition` v5, `composition-revision` v3, new `compose/orchestration-defs` v1 |
| CC4: a binding is a claim | The only relation | **Kept.** A claimed call is a different claim, verified by a run | — |
| CC6: no conversion is invented | No coerced contract, no rewritten binding | **Extended.** No step is written; steps enter only inside a copied segment. A composed call maps inputs by path, never by transformation | `orchestration-defs` |
| CC8: no order derived from bindings | — | **Kept.** Order is the operations’, as declared or as a run showed it | — |
| CD3: a card is always a capability | `kind` const | **Kept** | — |
| CC11: an admitted assembly is read, never edited; changing it derives a composition | From an assembly (U30) | **Extended.** A capability’s declaration and a run’s resolution of it are read, never edited; deriving starts a composition from them | new input `workbench/input/compose-derive` v1 |
| Promotion clones one imported capability | Request v1 requires `source` | **Slice 1: kept** (a derived composition carries its source). **Slice 2: extended** with the operations form | slice 2: `compose/promotion-request` v2, `compose/promotion-result` v2 |
| Planned work (architecture.md 3) | — | **Applied.** Slice 1: the proof flight’s run is its own planned step. Slice 2: the estate refuses an ad hoc derivation (`NOT_QUALIFYING_WORK`) | result v2 |
| The evidence read is strict on what it reads (`external/sfx-api/event` v1) | Nested invocation partly typed | **Extended.** `invokingCellId`, `scenarioId` typed | `external/sfx-api/event` v2 |
| EV7 (composer plan 9.2) | Not started | **Answered** | The composer plan’s EV7 row |

No guard, ring rule or Host API operation changes. Nothing reads or links sfx-platform.

## 6. Decisions

| ID | Decision | Settled by |
|---|---|---|
| OD1 | Derive from what OV3’s `act` called, by default. Amended 2026-11-16: the run bar’s Derive takes the whole run, and its segment is from the call that produced the run’s outcome, as the run’s output names it | OV3’s declaration: its own operations are its pursuit for any objective. A pursuit’s `act` can run several times (run `34193871`: four, reaching three capabilities), so “what `act` called” is the one its output names (`policy/workbench` `retained.producerPointer`) |
| OD2 | A derived composition carries the act capability’s authority as `source` (the import read) and the run’s claims in `scenario` | Slice 1 promotes through the existing source form; the claims are what the proof verifies |
| OD3 | Calls inside a segment are claims; composed calls name their callee | Section 4 |
| OD4 | Slice 1 draws the run’s own evidence, kinds by the calling cell’s port (policy maps the port to the estate’s kind and its words); the declared composition and its differences are drawn when OE2 lands | The composer plan: only what the estate declared, answered or kept; GD14 (a capability read is an approved run, too costly per view) |
| OD11 | Derive reuses the import flow: the import read of the derived call’s capability is proposed as a turn of the new composition’s own conversation (the conversation is started with it and names the composition), approved on its card in the composition’s OV3 panel (the approval answers back to the composition), then applied with the scenario. Corrected 2026-11-16, after the owner’s first derivation on production: the read had been proposed in a separate conversation the panel never drew, so the approval led away from the composition and nothing on it said what came next | CD8 and the import of 2026-11-15: one way in for an authority |
| OD12 | A call is identified by the cursor of its `nested-capability-invocation.v1` event | Operation ids repeat across a run (`exchange`, `deliver`); a cursor is unique and kept |
| OD5 | Steps hidden on the orchestration; shown in a capability’s operations and a composition | CC2 |
| OD6 | Call kinds, words, icons and tones are policy data, tones from `outcome-defs` v2 (positive, neutral, caution, negative); the design’s orchid becomes **neutral**, told apart by icon and dotted line | Consumer stability C02 |
| OD7 | New definitions in `compose/orchestration-defs` v1 | The cascade; the precedent of `promotion-defs` |
| OD8 | `derivedFrom` and each claim’s `shownBy` are provenance, outside the digest, carried in the request | The precedent of `source` (`composition.js:94-96`) |
| OD9 | The promoted capability’s run is the proof of the claims, compared from the identity database in the flight | The evidence lives there; the estate procedure cannot read the next run |
| OD10 | Slice 2 waits for the DSL spec to document `uses provider`, `input … from` and `outcome from` | The spec is the estate’s authority, not the compiler’s behavior |

## 7. Slice 1: the loop on existing mechanisms

### 7.1 Contracts

| Contract | Version | Change |
|---|---|---|
| `workbench/compose/orchestration-defs` | new, v1 | `scenario` (`derivedFrom` {run, call cursor, capability, read}; `operations`: `id`, the source `operationId`, `role` step or call, its `port`, and for a call its `claim` {card, capability, `shownBy` {run, call cursor}}), and the v5 `candidate` (v1’s members plus optional `scenario`) |
| `workbench/composition` | v4 → v5 | Candidate from `orchestration-defs`; keeps every v4 example and adds the derived composition |
| `workbench/composition-revision` | v2 → v3 | Candidate from `orchestration-defs`; intent gains `derive` |
| `workbench/compose/edits` · `simulate` · `compose-view` · `page-context` | v4→v5 · v4→v5 · v8→v9 · v20→v21 | Their refs; `compose-view` the orchestration and the call kinds |
| `workbench/input/compose-derive`, `compose-derive-apply` | new, v1 | Derive from a run’s call (`runId`, `call` cursor), and apply it once the import read is approved |
| `external/sfx-api/event` | v1 → v2 | Types `invokingCellId`, `scenarioId` on the nested invocation, and the members of `execution-graph-captured.v1` derive reads |
| `workbench/operations/runs` | its next version | The run page’s `orchestration` tab and its view data |
| `policy/workbench` | v11 → v12 | `compose.callKinds`: the calling cell’s port → the estate’s kind, and each kind’s word, icon and tone |
| `workbench/composition-promotion-case` | v1 → v2 | `oneOf` the clone case or a derivation case (section 9) |
| `observed/composition-promotion` | v1 → v2 | The derivation facts (section 9) |

The promotion request and result stay v1 in slice 1. The request is built from the candidate’s source, cards and bindings, as `compose-promotion.js:172-179` builds it today.

### 7.2 Ring 0 and store

- `composition.js`: `canonicalCandidate` covers the scenario’s meaning in its order (OD8 keeps provenance out); `revised`, `place`, `bind`, `unbind`, `remove`, `repin`, `restored` carry `scenario`; `integrityProblems`: every claim names a card; `remove` refuses a card a claim names (`card-called`); `removeSegment` (slice 1 has one segment).
- `composition-proposal.js:197` carries `source` and `scenario`.
- New `run-calls.js`: events (v2) → the call tree in cursor order (capability, namespace, operation from `invokingCellId`, parent, disposition) and each executed capability’s operations in graph order (step or call, port).
- New `composition-derive.js`: call tree + the derived call’s cursor + the callee cards’ pins → `scenario` and callee cards; `compareClaims` matches a run’s calls to the claims by the operation’s local name (a promoted capability’s operation ids are identity-mapped).
- A pure tidy-tree layout for the orchestration and the scenario, so views only draw.
- Store: `documents.js:59-60` to composition v5 and composition-revision v3; no migration.

### 7.3 Server

- `runs.js`: the `orchestration` tab, from the run’s events (`readEvents`) through `run-calls.js`.
- `compose-admin.js`: the `compose-derive` and `compose-derive-apply` intents (OD11); `admin.js:285-291` gives the composer `readEvents`.
- `compositions.js`: `applyDerivation` beside `applySource`; `:415` keeps the scenario.
- `compose-edits.js`: removing the segment as a post.
- The composition page’s `?compare={run}`: that run’s events through `run-calls.js` and `compareClaims`.
- `compose-promotion.js`: unchanged in slice 1 apart from keeping the scenario through revisions, and (2026-11-16, OD11) its import read, like the derivation’s, proposed in the composition’s own conversation (`compose-ask.js` `proposeOwn`; `service.js` `proposeTurn` records `compositionId` on a conversation it starts).
- The composer (`src/views/workbench/compose/pending.js`, 2026-11-16): the band of a pending import or derivation says the read’s phase in the workbench’s turn words and the next step (approve it in the OV3 panel, follow it, apply it, or derive or import again), and the empty canvas and the phone’s outline say the same step.

### 7.4 Screens

From the design, with section 4’s corrections; every action a form post or link, every selection a URL. They land with F1, in the same flight as the code under them.

| Screen | Route |
|---|---|
| The orchestration: a new tab on the existing run page, for any run the person’s session can read (workbench turns, CLI runs, flight runs). Linked from each OV3 turn and from a composition derived from the run | `/admin/workbench/network/runs/{run}?tab=orchestration` |
| A capability’s operations | the same, `&open={operation}&steps={operation}` |
| Derive | the same, `&derive={operation}` |
| The composition, a claimed call, a step | `/admin/workbench/compose/{id}`, `?inspect=operation&op={operation}` |
| Claims against a run: each claim beside the call the run made at that operation, equal or the first difference | `/admin/workbench/compose/{id}?compare={run}` |
| Review (source form, with the claims) | `/admin/workbench/compose/{id}/review` |
| The outline | the composer’s existing `?outline=1` (one mechanism, AGENTS rule 11) |

The run page’s view contract (`workbench/operations/runs` v2) gains the orchestration tab and `compose-view` v9 the scenario, the operation inspector and the comparison. As built by the F1 foundation, the version gate also moved, by reference: `query/workbench` v7 (the new query members), the content contracts `workbench` v10, `workbench-operations` v3 and `workbench-compose` v5 (the words), `view` v10, `views-page` v9, `operations-view` v5, `author-view` v6, `compose/ask` v7, `compose/catalog` v5 and `input/compose-place` v4; new: `input/compose-segment-remove` v1 and `observed/compose-orchestration` v1. `workbench/composition` v5 keeps the derivation’s provenance in a `derivation` member beside `import`, which it requires.

## 8. Slice 2: changeable compositions

**The estate** (through its authoring path and flights):

| ID | Change |
|---|---|
| OE0 | A `capability-dsl-specification-change` documenting `uses provider` with `config:` and `input <member> from <operation> <$path>`, and `outcome from <operation> <$path>` (OD10) |
| OE1 | `promote-capability-composition` gains the operations form, keeping its four steps: `prepare` verifies every pin against the model (each source revision current, each copied step’s port digest, each composed call’s callee and revision; new refusals `PROMOTION_STEP_PIN_MISMATCH`, `PROMOTION_CALL_REVISION_MISMATCH`, `NOT_QUALIFYING_WORK` from the derivation run’s flight) and writes the DSL directly (segments through the existing bind emitter; composed calls as `uses provider` with `config:` and `input` lines; `outcome from`); `admit` compares per operation (order and ids, each copied binding’s platform and configuration, each composed call’s provider and inputs) instead of the identity rewrite; `discover` unchanged; `return` compares installed with compiled as a whole. Qualified with the existing harness pattern on JSON cases before it is installed |
| OE2 | `read-declared-composition` lists calls through `sda-projected-capability-invocation-port.v2` (not blocking: drawn “shown by the run” until then) |

**The consumer** (F4, with its screens): `compose/promotion-request` v2 (`oneOf` source | operations) and `compose/promotion-result` v2 (the form, per-operation pin results, the new refusals); `policy/workbench` `compose.promotion.inputContract` → v2; composed-call edits (add a call from the catalog, map an input from an earlier operation’s output path, set the outcome) as posts; the review’s operations form.

## 9. Checks

Held to [testing.md](testing.md): contracts are the authority, no test restates a schema rule.

- **Contract examples:** composition v5 keeps v4’s and adds the derived composition; revision v3, compose-derive v1, declared-composition v1 and event v2 each carry real examples (the MSFT run’s answers, abridged).
- **Derivation cases** (case v2 in `test/fixtures/composition-promotion-cases`): the run’s events as answered, the declaration and declared-composition answers, the catalog pins, the operation derived from, the target. Primary: the MSFT run `94573e62`; the unrelated clone case stays.
- **Observed facts** (`observed/composition-promotion` v2, through rendered forms only): `orchestrationDrawn`, `derived`, `operationsInOrder`, `claimsFromRun`, `claimsCompared`, `segmentsWhole`, `digestCoversScenario`, `semanticEditInvalidates`, `promotionAdmitted`, `resultDrawn`, with v1’s facts for the clone. Slice 2 adds `composedCallMapped`, `requestCarriesOperations`, `adHocRefused`.
- **The fake API** serves a whole call tree from case data (`test/helpers/sfx-api-fake.js`).

No new guard; the register in testing.md moves the suite to v2.

## 10. Flights and order

Every part is planned, flown and landed (AGENTS rule 12). Missions are composed by the flight foundation; Frontier steps are pinned scripts; a flight’s change is authored before its plan is recorded, so the owner approves exact digests. Durations are stated only with comparable retained runs.

| Flight | Steps | What you can observe when it lands |
|---|---|---|
| **F1 slice 1, with its screens** | Apply the authored change (7.1–7.4 and fixtures, one patch by digest); generate; compat gate; tests, including the observed suite driving the rendered pages; commit; push on approval; check the deployed pages | On the live site: the Orchestration tab of any OV3 run, starting with your two MSFT pursuits of 2026-11-12 (`94573e62`, `be00f30a`); a capability’s operations; Derive; the derived composition with its claims; the outline; review; promotion through the existing form, its answer drawn; claims compared with any run |
| **F2 proof** | Pursue the objective (a planned OV3 step); derive from its act (the website’s own code against the live store, as the composition-draft flight did); promote (source form); run the promoted capability with the act’s request; pursue again | All on F1’s screens: the pursuit’s orchestration; “Financial performance report” in your Compositions; its promotion answered; its claims compared with the promoted capability’s run; the second pursuit’s orchestration, showing whether OV3’s act called the promoted capability. The landing lists each page |
| **F3 estate (slice 2)** | OE0, then OE1 through the estate’s authoring path and its harness cases | The operations form declared; nothing changes on the site until F4 |
| **F4 slice 2, with its screens** | The consumer’s request v2 and result v2; composed-call edits on the canvas and the outline (add a call from the catalog, map an input from an earlier output, set the outcome); the review’s operations form; tests; push on approval | Adding a composed call on the canvas, mapping its inputs, reviewing the operations form, and the ad hoc refusal drawn |
| **F5 proof (slice 2)** | A composition changed with one composed call, promoted and run | On F4’s screens: the changed composition, its promotion through the operations form, and its run compared with its calls |

**Order:** F1, then F2. F3 can start beside F1 (it touches only the estate); F4 follows F3; F5 follows F4. No consumer flight lands without its screens. The first live run of the source-form promotion is F2’s promote step, or the promotion flight’s remaining step (`frontier-compose-promotion-20261115`, deploy-and-prove-reuse, whose drafts landed today) if that flies first.

## 11. Risks

- **The source-form promotion has never run live.** F2 is its first live run unless the promotion flight flies first. A refusal stops F2 with its state.
- **The act’s request.** F2’s run of the promoted capability needs the request the derivation run’s act received. F2’s planning resolves where the run keeps it (the pursuit’s output or the act cell’s testimony) before F2 is recorded.
- **Reuse is OV3’s selection.** Whether System One selects the promoted capability is inference; F2 lands what happened.
- **A copied chain names its source in its output** (lineage, the artifact’s capability, the report’s footer). The promoted capability’s report still says it was generated by the source, as the clone does today.
- **Pins hold at promotion only.** A callee re-declared after promotion is what the promoted capability calls.
- **One bad event makes a run’s evidence unavailable** (`events.js:72-112`). Such a run is drawn as unavailable, never partly.
- **Slice 2 depends on OE0.** Until the spec documents `uses provider`, the operations form is not built.
