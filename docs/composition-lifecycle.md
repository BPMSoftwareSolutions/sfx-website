# Composition lifecycle

**Mandatory Instructions**: Create a deterministic foundational invariant for capability authoring in the consumer application that does not depend on anything in the estate database. Anything less than that is not sufficient. Nothing below this line should contradict these instructions.

**The owner's words, 2026-11-17, that settle the meaning:** “The estate database is a high change surface, and therefore we need a foundational invariant outside of that change surface to declare any capabilities we need in the estate database.” The invariant does not depend on anything in the estate database and can declare a capability in it — this ensures we can declare capabilities in the estate database from the consumer application. “Once we create the deterministic authoring capability in the consumer, we will declare a mirror of that authoring capability in the estate so that model providers in the estate (OV3 agent network) can declare capabilities without dependence on the consumer app. This allows two ways of declaring capabilities, and if something breaks the capability authoring in the estate, the consumer will always be a viable backup for OV3.” Composition drafts typically derived from runs (composition `mcie4vckvq7qu`, derived from run `321bffd5-2dc3-7ed3-c468-1eaba69bf3b1`) must prove the consumer-side authoring: the draft's 15 orchestrated capabilities promoted to an authored capability of about 15 operations that bind to providers from the composition. “The composition promotion feature is just an inexpensive way to declare new capabilities out of existing capabilities without rewriting the capabilities themselves — composing workflows from existing capabilities, leveraging existing capabilities via provider bindings.” “All this functionality is already native in the estate (over 800+ capabilities) so this is not new functionality; we're simply extending the robustness and flexibility of capability authoring.”

**Recorded 2026-11-16 at the owner's direction:** “Document the entire lifecycle so that we get the shit right.” **Owner:** Sidney Jones. **Governs:** every stage of a composition, from the run it may come from to the capability it is promoted into and that capability's own runs. It is bound by the rules of [composition by reference](composition-by-reference.md) (CE1 to CE8) and sits beside the [capability authoring lifecycle](capability-authoring-lifecycle.md), which governs authoring a new declaration. A composition binds existing capabilities and copies none of them. Promoting it is authoring: the consumer declares a new capability whose circuit binds them, directly in the estate database (2.7).

**The lifecycle is generic.** The owner, 2026-11-16: “The lifecycle is generic and shouldn't know anything about the cards that are on the canvas besides the fact that they are capabilities within the estate.” No stage decides anything by what a capability is, what it does or what it calls. A card is a capability in the estate, pinned; a binding is the person's claim; nothing else about either is known here.

A change to any stage is checked against this document first. A stage it does not describe is not built until it is written here.

## 1. The lifecycle at a glance

```
 an objective ─► a run ─► its Orchestration tab ─► Derive ─► a composition ─► compose (edit) ─► Review ─► Promote (declares)
                                                                                                         │
       the second cycle: derive from that run ◄─ a run of it ◄─ discover and use ◄─ declared ◄─────────┘
```

| Stage | Who acts | Where | Reads | Stores | Estate runs | Approval |
|---|---|---|---|---|---|---|
| 1. A run | The person, OV3 | The workbench conversation | | The turn, its run id | One (the objective) | The person's, of the objective |
| 2. Read its orchestration | The person | The run's Orchestration tab | The run's events, once per view | Nothing | None | None |
| 3. Derive | The person | The derive sheet | The run's events; the person's catalog and the details of each capability placed | A composition: its cards and the run it came from | None | None |
| 4. Compose | The person; OV3 by proposal | The composer | The person's catalog and details, as cards are placed or re-pinned | Each change of meaning as a kept revision; the layout apart | None (asking OV3 is a turn, approved like any) | Only an ask's turn |
| 5. Check | The estate | The composer, the review | The check run's answer, when findings are drawn | The check's verdicts and its run id | One per check, when published (U31) | The person's |
| 6. Review | The person | The review page | The composition; each provider's declared contract, when promoting | Nothing | None | None |
| 7. Promote: declare (authoring) | The person; the consumer | The review's signed promote post | The providers' declared contracts (one read), then the authoring pipeline's statements against the estate database | The promotion's declared reference on the composition: target, revision, digest, state, the change | None | The person's signed post |
| 8. Discover and use | OV3; the person | An objective, or a direct declared invocation | The catalog | As any run | One per use | The person's |
| 9. The second cycle | The person | The new run's Orchestration tab | As stage 2 | As stage 3 | None | None |

## 2. The stages

### 2.1 A run

A person states an objective; OV3 pursues it as a run the person approves. The run's evidence (its events, graphs and output) is retained in the estate, under its run id. The workbench keeps the turn and the run id, and for a finished run whose evidence is complete, a bounded run account (RN2). **The run is the source of truth about what happened; nothing later copies it** (CE2).

### 2.2 Reading the run's orchestration

The run page's **Orchestration** tab draws what the run called from its retained events, read with the viewer's own session when the tab is viewed: one card per execution (the run's own capability, then every call), each row the operation that made a call, its kind in the estate's words, its time from the run's start. Cards open by links; a card with a kept graph shows its steps; the outline draws the same tree. The bar counts the calls and the distinct capabilities called (“35 calls to 14 capabilities, 7 deep”). Viewing reads only. Nothing is stored.

### 2.3 Derive

**The owner, 2026-11-16, testing the correction in production:** “I should see all the capability cards from the derived run in the created composition.” The first build of the correction placed one card, for the capability that produced the run's outcome. That narrowed what the owner asked for and is corrected here.

- **Scope.** The run bar's **Derive a composition** derives from the whole run. A card's derive action derives from that call.
- **What is placed.** One card for every capability that ran in the scope, each capability once, in the order it first ran. For the whole run, that is the run's own capability and every capability it called, at any depth (a run whose bar reads “35 calls to 14 capabilities” places 15 cards: its own and the 14). For a call, it is that call's capability and every capability called inside it. No card is placed or left out for what it is or does: every capability that ran is a card.
- **How each card is made.** Each capability is resolved from the person's own catalog and details reads (CC3). A card is a pin: identity, namespace, definition digest, revision, name, declared contract ids, scenario count, outcome variants. A capability the person's catalog does not list, or one it names no definition digest for, refuses the derivation with that notice. Nothing is placed partly.
- **What is named.** `derivedFrom`: the run id, the call's cursor (absent for the whole run), the capability whose execution was the scope, and whose read it was and when. Provenance only: outside the digest.
- **How it is wired: nothing is left to the person.** The owner, 2026-11-17, choosing option C of [the derived wiring design](../designs/derived-wiring/index.html): “Let's go with option C.” The scope's own capability is the first card and the composition's one operation: it takes the composition's input, whole, as the run's own request was. Every other card is placed **inside** it (the card's `within`: that card's id), drawn on the canvas inside it, by reference, and is no operation of the composition: the scope's capability calls it itself, as it did in the run, forming every request with its own steps. So a derived composition is complete as derived: its promotion declares three operations (one that names the scope's capability and forms its request, one that calls it, one that returns its answer), the form `v14` was declared in and ran. Doing again what a capability does is calling it (CE1): none of its steps is copied, re-expressed or bound into the new capability. The design also drew the run's own steps as the composition's operations (option B), the clone CE1 rules out, and mapped requests (option A), which the run's evidence can derive for only one of its six calls.
- **What is not derived.** No binding and no mapping. The run's evidence keeps which capability called which, not which output fed which input, and the composer never invents a mapping (CC6). Bindings are the person's claims, or an OV3 proposal the person applies. No step, no operation, no graph, no event, no output and no declaration is copied (CE1, CE2).
- **The sheet says so before deriving** ([the lifecycle design](../designs/derived-lifecycle/index.html), step 2). Each listed card is marked as taking your input or as inside the first card; **How it is wired** names the capability that takes the input and counts the cards inside it; the title is the objective the run was asked (the person’s own words in the conversation it came from, else as the run’s answer kept it), cut to the title’s bound, for a whole run, and the scope’s capability for a call. The title becomes the new capability’s intent once promoted.
- **No run, no approval.** Deriving reads; it admits nothing and proposes no turn.
- **Bound.** At most `policy/workbench` `compose.cardsMax` (40) cards. A scope that called more distinct capabilities is refused (`limit-cards`); deriving from one of its calls is the way in (CE4: the bound is not raised).

### 2.4 Compose

The composer is where the person, and OV3 through proposals, shape the composition.

- **Meaning and layout are apart** (CC2). Meaning is the candidate: its cards and bindings, the admitted assembly it derives from when it has one, and `derivedFrom`. The layout (positions, expanded cards) has its own revision and changes no digest.
- **Edits of meaning.** Place a card from the catalog panel; bind a product of one card to an input of another (a claim, never judged by the page, CC4); unbind; remove a card and its bindings; re-pin a card to the revision its catalog declares now (X6); undo, redo, restore a kept revision. Each is a conditional write refused when the form was rendered for another revision, and each is kept as an immutable revision (CC6). Undo is the removal of a reference (CE7).
- **How a composition with cards inside another is drawn** ([the lifecycle design](../designs/derived-lifecycle/index.html), step 3; the owner, 2026-11-17, on a composer that drew every card on a grid: “this is not matching the UX flow at all”). As the run page’s Orchestration tab draws a run, never as a grid: the composition’s own card lists its operations, then, under the card holding the others, the calls that card’s capability made in the run (cursor order), each naming the operation that made it and reaching the composition’s card for the capability it called; those cards to its right. Opening a card (selecting it) opens the calls that lead to it, a column further each, as the Orchestration tab opens a card’s ancestors, so every card is reached. The run is the Orchestration tab’s events read, at most once per `declarationCacheSeconds` for each person and run; only its calls are held, in memory, and nothing of it is stored. When it cannot be read just now, the cards inside are drawn from the composition alone, and the page says so. The page’s contract (`workbench/compose-view` v17 composer) carries this chain (`workbench/compose/chain` v1) whenever a card is inside another, and never the grid then.
- **Cards inside another (2.3).** A card inside another is no operation: no binding names it, and the page offers none (a post that tries answers `conflict`). Removing the card it is inside leaves each card that was inside it on the canvas as a card of its own, an operation once bound into the chain: that is how the person makes the run's calls the composition's own. Re-pinning keeps where a card is.
- **Expanded cards.** Expanding a card draws that capability's own declared circuit from a scenario read: what it calls stays inside it, by reference.
- **OV3.** Asking OV3 proposes a turn in the composition's own conversation, carrying the candidate's canonical form within `policy/workbench` `objectiveMaxChars` (4,000). OV3's proposals (`composition-change-proposal.v1`) are applied part by part or dismissed; nothing applies itself.
- **Bounds.** 50 compositions a person; 40 cards; 80 bindings; 100 revisions kept; 50 undo steps.

### 2.5 Check

Whether a binding holds is the estate's answer. No check is published to this consumer yet (U31): every binding is drawn as a claim. When one is, the composition keeps the check's verdicts (the digest judged, admissible, each binding's holds) and the check's run id; its findings are read from that run when the inspector or the review draws them, and drawn as not read just now when that read fails. A check of an earlier candidate is drawn as stale and its verdicts are not used.

### 2.6 Review

The review shows the candidate at its digest, what blocks a proposal, each capability at its exact revision with its declaration now, each binding with its finding, what the estate said about the whole, the layout named as not part of the meaning, and the promotion: what the signed post would assemble — the operations, their providers and their binding configurations, and how many cards are inside one — or the cards that are not wired, and the form.

### 2.7 Promote: the consumer declares the composition as a capability

The owner, 2026-11-16: “Promotion is an authoring concern.” The owner, 2026-11-17: “we need the consumer app to own that process for the composition lifecycle” and “We need to fix the promotion process to use the consumer authoring so that it is deterministic and not dependent on the estate.” Promotion is one act: the review's signed promote post assembles the authoring request from the saved composition, and the consumer's authoring capability declares it directly in the estate database. No DSL, no estate compiler, no estate stored procedure, no turn, no OV3, no sfx-api call, no estate run. The estate only stores what the consumer wrote, and the consumer verifies that it stored exactly that.

**The authoring capability** (`src/server/workbench/estate-authoring.js`; the statements in `src/policy/estate-authoring.json`) is one generic operation, `author(request)`, and it is the deterministic foundational invariant: the same request always produces the same rows and the same digests; a replay adds nothing. The invariant and the variability are separate ([architecture](architecture.md)): the module owns the write semantics — semantic objects and their content-addressed definitions, the display labels, the capability shell, the contracts, the scenario with its event and execution authority, one port and operation per flow entry, the document ledger — and computes every digest itself. Everything variable is data the request supplies:

- **capabilityId, feature, contracts** — the new capability's id, its words (intent, outcome, inquiries, given/when/then), and its two contracts (one input, one output, each an id with an inline schema).
- **providers** — for every providerId the flow names, the provider's registry catalog JSON and its display label, verbatim.
- **flow** — one operation per entry, in order: its name, its providerId, and its **port binding configuration** — the platform the port binds and the exact configuration JSON, verbatim. What a configuration carries (an overlay provider id, dispatch paths, a statement, a transformation reference — any of the estate's binding forms) is the composition draft's choice. The module decides none of it: that is what keeps it a foundational invariant instead of a bespoke tool.

**What the promotion assembles from the saved composition** (`src/server/workbench/compose-promotion.js`, one read of the estate database): the target the person named; the feature from the composition's title, through the word forms of `policy/workbench` `compose.promotion.feature`; the contracts from the first and last providers' declared schemas; every distinct card capability as a provider named by identity and the digest of its declaration there (never copied; a capability not declared as a provider is refused, `provider-undeclared`); and the flow, by `compose.promotion.steps` — for every step in the chain's order (a card inside another is no step: 2.3), one operation that names the step's provider (its capability, namespace and root scenario as the estate declares them) and forms its request from what the step takes (the first step the composition's input, each later one the answer of the step before, until the draft gives a step its own mapping), and one that calls it, its `providerId` the step's capability (the overlay); then one that returns the last answer. The estate calls a fixed capability in exactly these two operations (its own `generate-executive-financial-report` calls `ask-model` so); no estate port names and calls a provider in one. Nothing is invented, renamed or left out.

**The write and the verification.** The pipeline runs as the consumer's own SQL statements, each idempotent and content-addressed, under the website's own sign-in ([the flight foundation](authoring-flight-foundation.md)). Then the consumer reads back what the estate stored and compares it with the consumer's computed canonical bytes, digest for digest; a divergence refuses the declaration (`AUTHORING_*_DIVERGENT`). Then the estate's own checks judge it: topology conformance (`model.assert_capability_topology_conformance`) and execution authority conformance (`model.assert_execution_authority_conformance`), and a real invocation, whose run shows the operations executing and their providers called.

**The rules the estate enforces** — each one a refusal or a kernel failure when missed, learned one at a time and all built into the module:
- a display label on the capability and on every referenced provider (`TOPOLOGY_LABEL_MISSING`, `TOPOLOGY_PROVIDER_LABEL_MISSING`);
- the positional operation identity — the typed rows carry `<capability>.operation.<1-based>`, matching the authority's canonical operations one to one (`EXECUTION_OPERATION_IDENTITY_DIVERGENT`);
- ports live in the capability's own namespace (`sidefx:capability:<id>`) — the kernel resolves every operation's port binding there, and a port anywhere else compiles to nothing and the kernel fails with a null reference;
- the scenario's full tag set (`@root-scenario` among them) and the root scenario row (`SCENARIO_ROOT_NOT_UNIQUE_OR_UNRESOLVED`);
- the estate pointer points at the newest estate-linked definition (`GRAPH_COMPILER_INVALID_INTERFACE_AUTHORITY`).

**The defect lineage, recorded so no one repeats it.** The first promotion, of composition `mcie4vckvq7qu` (derived from run `321bffd5`), sent DSL the estate's compiler expanded into 79 operations and 143 provider rows: the estate installed exactly what the website sent, and the owner called it bogus. Each attempt after it taught one rule: `v5` proved the DSL compiler is estate-dependent and out; `v6` (runtime dispatch) declared no bindings; `v7` (pinned ports) showed none; `v8`–`v10` taught the labels, the positional identity, the root tags and the port namespace; `v11` completed, but its run (`5042002d`) was given a hand-built input naming `read-dsl-authoring-fingerprint` as the dispatch target, and all seven of its operations called that one capability: none called its provider. `v12`, the first promotion assembled from the saved draft (revision 17) by the promotion process, declared seven operations and six overlay providers, conformant; its run (`80fd3995`) failed at the first operation, `REQUEST_NAMED_INVOCATION_CAPABILITY_ID_MISSING:executionTarget`: the estate's `generic-capability-invocation.v1` calls whatever capability the request names, never a capability its port names. `v13`, the same draft with `sda-projected-capability-invocation-port.v2` naming each provider by its document digest, declared and conformant; its run (`4fcfd312`) failed at the first operation, `PROJECTED_CAPABILITY_BINDING_REFERENCE_MISSING`: that port also needs the provider's projected binding, which these providers do not declare. The estate's own capabilities call a fixed capability in two operations: an inline transformation naming it as a literal (`executionTarget`) and wrapping the request (`dispatchRequest`), then the request-named dispatch (`generate-executive-financial-report-compose-model-port` and `-model-port`). The attempts remain in the estate as v3–v13; the true path is the authoring request above, assembled by the consumer and written by the consumer.

**How promotion work is proven: from the draft, in the app.** The owner, 2026-11-17: “customize the composition draft, and have Sidney take a look at it in the app to see if that looks good. Once Sidney says yes that looks good then get back to debugging the promotion process for V12. Once V12 is declared, invoke it to make sure it returns the same result as the run it was derived from.” The order is fixed: (1) the composition draft is customized with the app's own composition operations, each change a kept revision; (2) the owner reviews it in the app and says yes; (3) the draft is promoted through the promotion process, its authoring request assembled from the saved draft; (4) the declared capability is invoked, and its answer is compared with the answer of the run the draft was derived from. An authoring request assembled by hand in a script, outside the draft, proves nothing about promotion and is never the route: it skips the draft the promotion is driven by and the owner's review. The owner, 2026-11-17, on a draft an agent derived by script: “shouldn't I be proving out the entire lifecycle??” The proof is the owner's, in the app, at every stage, and it is made locally before anything is pushed (`node scripts/proof/local.mjs`, [sdlc.md](sdlc.md); the owner, 2026-11-17: “we need a way to prove this out locally instead of pushing, deploying, and releasing first”): derive from the run's Orchestration tab (2.3), compose (2.4), review and promote (2.6, 2.7), run the declared capability and compare its answer with the source run's (2.8), and derive again from that run (2.9). An agent's script prepares, reads and verifies; it derives, customizes or promotes nothing for a proof, and acts only where the app cannot yet (today, running the declared capability on its own), saying so. The whole lifecycle under option C is drawn in [designs/derived-lifecycle](../designs/derived-lifecycle/index.html).

**What the person sees.** The review shows what the promotion would assemble — the operations, their providers and their binding configurations — and offers the signed post only when the composition is fully wired (every operation after the first takes what the operation before it answers; nothing is invented). The review's state is computed from the stored composition with no read: `empty`, `not-configured`, `ready`, then the stored reference's `declaring`, `declared`, `refused`, `uncertain` or `unavailable`, drawn stale when the candidate changed since.

**What is stored.** The composition's promotion is a declared reference (`workbench/compose/promotion-defs` v6): route `estate-database`, target (capability id and namespace), revision, digest, request digest, state, when requested and settled, and for a declaration the source digest, document digest, capability version and change id. The capability itself is what the estate stores; the composition stores only the reference.

**Everything the catalogue keeps is filled, completely and correctly.** The owner, 2026-11-18, on `generate-executive-financial-report-v17`, declared by this promotion: “relevant_inquery[x] is not set for the promoted composition v17. All data needs to be filled out completely and correctly.” A promotion writes every value the estate's catalogue keeps for a capability, its relevant inquiries among them, as the estate's own authoring would: never a NULL the estate fills for its own. Built 2026-11-18: the consumer's authoring writes the three relevant inquiries (a promotion's three forms, `compose.promotion.feature.inquiries`), whether OV3 may select the capability (the request's `tooling`; a promoted composition is not offered while its operation may call OV3 itself, `compose.promotion.tooling`) and that it is no technical debt, every time it declares, so declaring again corrects an earlier row (`workbench/estate-authoring-request` v2). v17's stay NULL until it is declared again.

### 2.8 Discover and use

The new capability is an ordinary declared capability: it appears in the person's catalog, can be placed on another composition, and is run like any other, by an objective OV3 pursues (OV3's selection is the estate's) or by a direct declared invocation the person approves. A run of it calls its providers; its Orchestration tab shows them as calls, each with its own calls inside.

- **OV3 selects only what is meant to be selected.** The owner, 2026-11-18: “Many of the failed promotion attempts are set as MCP tooling.” `generate-executive-financial-report-v2` to `-v7` and `estate-database-direct-check` are offered to OV3 (`is_mcp_tooling`), each with relevant inquiries. For the objective “Generate financial performance report for AVGO” (v17's run `d97c10a4`), OV3's selector picked `-v3`, whose first inquiry is “generate financial performance report”: a scaffold whose input needs a conversation and a contract that an objective does not give. The model answered that it needs evidence, and in 32 turns OV3 never made the report (NOT_FULFILLED). A failed or abandoned promotion is never left offered to OV3.
- **Catalogue maintenance.** The owner, 2026-11-18: “we don't have a lifecycle to deleting/scrapping capabilities (that we don't want) from the database. Why would we keep junk in our capability catalogue?” A capability nobody wants is retired by a deterministic lifecycle: the consumer's first, then mirrored in the estate, as the consumer's authoring will be. Open.

### 2.9 The second cycle

Deriving from a run of the promoted capability places its providers' capabilities as cards, as stage 2.3 does for any run. Reuse is proven when a later objective's run uses the promoted capability and its evidence shows the providers called (the [authoring lifecycle](capability-authoring-lifecycle.md#5-proof-and-generic-enforcement)'s two-cycle proof, for composition).

### 2.10 The authoring's mirror in the estate

The owner, 2026-11-18: “mirroring the consumer's deterministic estate-authoring as a declared capability in the estate. Use estate-authoring to declare itself in the database.” `author-capability-in-estate-database` is the consumer's authoring as a capability of the estate: one operation, `author`, on the estate's run-statement port (`sfx-estate-run-statement-port.v1`, provider `sfx-estate-database-run-statement` by the digest of its selected definition), whose one statement is the authoring step for step. Its input contract is the authoring request's (`workbench/estate-authoring-request`), its output contract the authoring's answer (`workbench/estate-authoring-result`). The statement is made from the authoring's own policy by `src/lib/authoring-mirror.js`: every write is one of the policy's statements, run as written with its placeholders as parameters, and the texts and digests the consumer computes are computed the same way, so both paths write the same rows. It is atomic: a refusal writes nothing.

- **Declared by the authoring itself** (`node scripts/authoring/declare-mirror.mjs declare`): the consumer's authoring wrote it, with every catalogue value filled and not offered to OV3 (`tooling` false) until OV3's own authoring through it is proven.
- **Both paths proven equal** (`node scripts/authoring/declare-mirror.mjs trial`: the mirror's statement run in the estate database with the mirror's own request as its input, in a transaction rolled back). Before the declaration it declared the mirror through the estate's path and verified its port; after it, it found every text the consumer wrote and answered the same capability, version, operation and port keys and the same document and port digests.
- **Changes with the authoring.** A change to the authoring's statements changes the mirror's statement; declaring it again writes the new version.

## 3. What is stored, and how big

| Document | Collection | Holds | Bound |
|---|---|---|---|
| A composition | `compositions`, keyed by principal | Title, counters, undo history, the candidate (cards, each with the card it is inside when it is one; bindings, basis, `derivedFrom`), the layout, the last check's verdicts and run id, OV3 proposals' dispositions, the latest promotion's reference (declared, or a legacy turn's) | 64 KiB (`architecture/composition-economy`) |
| A kept revision | `composition-revisions`, create-only | The candidate at that revision, what made it | 64 KiB; 100 kept |
| A promotion's text | Not stored: the authoring request is assembled from the candidate at the post, written once, named by its digests | Nothing | Assembled and sent once |
| The run | The estate | Events, graphs, output | Never copied |
| A provider's declaration | The estate | Its document, contracts, steps | Never copied; the request names its contracts by id |
| The declared capability | The estate database | Its declaration | Written once, by the consumer's own statements |

A composition stored before the correction with a copied declaration, scenario or run is read through the declared migration (`src/store/migrations/content.json`): its cards and bindings stay, the run it named becomes `derivedFrom`, its digest is made again, so a promotion is made from its new digest only.

## 4. What each stage costs

| Stage | Reads | Estate runs | Bytes it adds |
|---|---|---|---|
| Read the orchestration | One events read per view | None | None |
| Compose a composition with cards inside another | The run’s events read, at most once per `declarationCacheSeconds` (600 seconds) for each person and run | None | None |
| Derive | One events read; one catalog read and one details read per capability placed (both cached for `declarationCacheSeconds`) | None | About 1 KB per card (the card it is inside: about 15 bytes more), and the run's id |
| An edit of meaning | The catalog and details of a card placed or re-pinned | None | One kept revision |
| Review | The composition; for findings, one read of the check's run | None | None |
| Promote (declare) | One contracts read, then the authoring pipeline's batches: one per provider declaration, one per contract, one per flow entry, the shell, the ledger and the read-back — about thirty small batches total, each content-addressed and idempotent | None; no sfx-api call, no estate run | One composition write: the promotion's reference only |

Nothing grows with the size of a run or of a declaration.

## 5. What never happens

- A declaration, a step, an operation, a contract set or a DSL of an existing capability copied into a composition, a request, a page, a test case or a flight folder (CE1, CE2).
- A run's events, graphs, flow or output copied anywhere; it is named by its id (CE2).
- A capability re-expressed under another identity (a clone). Doing again what a capability does is calling it (CE1).
- A binding, a mapping or a conversion invented (CC4, CC6).
- A bound raised, or an exception drawn, so that ordinary use fits (CE4).
- A run admitted by the composer (CC1), or a promotion that proposes a turn, calls OV3 or reads by sfx-api.
- An estate procedure called by the consumer's authoring statements: the invariant test refuses any statement that EXECs one.
- A binding configuration hardcoded into the authoring module: platforms, provider catalogs and configurations are data the composition draft supplies.
- A composition promoted before it is fully wired (an operation after the first would take nothing from the one before it), or a capability declared twice.

## 6. States and refusals

| Stage | State or notice | Means |
|---|---|---|
| Orchestration | `none`, `partial`, `unavailable`, `needs-identity`, `disabled` | Nothing kept yet; still running; the read failed; the session ended; sign-in is off |
| Derive | `composition-derived` | The composition holds the scope's capability cards: the first takes its input, every other is inside it |
| Derive | `not-derivable` | The run holds no such call |
| Derive | `not-in-catalog`, `not-pinnable`, `unavailable` | A capability the person's catalog does not list, one with no definition digest, or a read that failed |
| Derive | `limit-cards`, `limit-compositions` | More capabilities than a composition holds; the person's compositions are at their bound |
| Edit | `conflict` | The form was rendered for another revision |
| Review | `not-wired`, with the cards named | An operation after the first takes nothing from the one before it; the post is not offered until the composition is wired |
| Promote | `declared` | Written, read back and verified: every stored byte matches the consumer's computed bytes, and the estate's conformance checks pass |
| Promote | `refused`, with the step and the estate's error | The request was invalid (`AUTHORING_REQUEST_INVALID`), a write was refused, or the read-back diverged (`AUTHORING_*_DIVERGENT`) |
| Promote | `unavailable`, `not-configured` | No connection or sign-in; no estate database configured |

## 7. Enforcement

- **Contracts:** every boundary above has its registered contract (`workbench/composition`, `workbench/composition-revision`, `workbench/compose/*`, `workbench/input/compose-*`, `policy/workbench` `compose`; the authoring invariant: `policy/estate-authoring` and `workbench/estate-authoring-request`).
- **Architecture:** `architecture/composition-economy` holds what the stored composition, its revision and the promotion request may carry (only named members; closed and bounded), what ordinary use stores, and the composition cases committed, in bytes.
- **The authoring invariant:** `test/invariants/estate-authoring.test.js` proves determinism (the same request sends the same statements, byte for byte), refusal before anything is sent, the canonical text's stability, and that no authoring statement calls an estate procedure.
- **The estate's own checks:** topology conformance and execution-authority conformance (both must answer CONFORMANT), then a real invocation whose run shows the operations executing and their providers called.
- **Observations:** `observed/compose-orchestration` and `observed/composition-promotion` measure every stage above over the cases in `test/fixtures/composition-promotion-cases`, through Ring 0 and through the rendered pages and forms, each fact computed independently from the case.

## 8. The owner's words that govern this

| Date | Words | Where it binds |
|---|---|---|
| 2026-11-16 | Composition is “a capability scenario circuit composed of existing capabilities as provider bindings to the capabilities that already exist (cheap, inexpensive, simple, reuse of capabilities, just provider bindings)” | The whole lifecycle; [the decision](composition-by-reference.md) |
| 2026-11-16 | “Cloning and regenerating excessive amounts of data will destroy the entire platform. Everything we do from now on needs to be inexpensive and cheap.” | CE1 to CE8; sections 3 to 5 |
| 2026-11-16 | “I should see all the capability cards from the derived run in the created composition.” | 2.3 |
| 2026-11-16 | “Document the entire lifecycle so that we get the shit right.” | This document |
| 2026-11-16 | “The lifecycle is generic and shouldn't know anything about the cards that are on the canvas besides the fact that they are capabilities within the estate.” | Every stage |
| 2026-11-16 | “Promotion is an authoring concern.” | 2.7 |
| 2026-11-17 | “we need the consumer app to own that process for the composition lifecycle” | 2.7 |
| 2026-11-17 | “fed, unfed, admission, refusal, etc. We're being buried in terminology that is blocking a very simple implementation strategy.” | The whole lifecycle: keep it plain |
| 2026-11-17 | “The estate database is a high change surface, and therefore we need a foundational invariant outside of that change surface to declare any capabilities we need in the estate database.” | The Mandatory Instructions |
| 2026-11-17 | “Once we create the deterministic authoring capability in the consumer, we will declare a mirror of that authoring capability in the estate so that model providers in the estate (OV3 agent network) can declare capabilities without dependence on the consumer app. This allows two ways of declaring capabilities, and if something breaks the capability authoring in the estate, the consumer will always be a viable backup for OV3.” | 2.7, 2.8: the mirror and the two ways |
| 2026-11-17 | “We need to prove that the consumer side capability authoring can promote the composition draft (15 orchestrated capabilities) to an authored capability that contains ~15 operations that bind to providers (capabilities) from the composition.” | 2.7: the proof — composition `mcie4vckvq7qu`, derived from run `321bffd5` |
| 2026-11-17 | “All this functionality is already native in the estate (over 800+ capabilities) so this is not new functionality; we're simply extending the robustness and flexibility of capability authoring.” | The whole lifecycle |
| 2026-11-17 | “We need to fix the promotion process to use the consumer authoring so that it is deterministic and not dependent on the estate.” | 2.7 |
| 2026-11-17 | “Why not simply use SQL instead of DSL so that we're not estate-dependent?” | 2.7: the consumer's authoring is its own SQL |
| 2026-11-17 | “The foundational invariant is supposed to leave room for variability and optionality... the configuration will ultimately be dictated by the composition draft. There are many different types of provider binding configurations. So don't hardcode the configuration into the foundational invariant.” | 2.7: the invariant/variability split |
| 2026-11-17 | “All seven need to be overlays.” | 2.7: the binding configuration the owner asked for, as data |
| 2026-11-17 | “customize the composition draft, and have Sidney take a look at it in the app to see if that looks good. Once Sidney says yes that looks good then get back to debugging the promotion process for V12. Once V12 is declared, invoke it to make sure it returns the same result as the run it was derived from.” | 2.7: how promotion work is proven, from the draft, in the app |
| 2026-11-17 | About the last promotion: “the corrupt capability has over 140 providers”, “The last promotion was bogus”, “it does have excessive operations”. | 2.7, the defect lineage |
| 2026-11-17 | “The same payload shapes need to be derived from the original run orchestration so that we can achieve the exact same outcome. The whole idea is that the user should basically have nothing to do when deriving from a run, but maintain the option to customize as a given feature.” | 2.3: how a derived composition is wired |
| 2026-11-17 | “Let's go with option C” ([the derived wiring design](../designs/derived-wiring/index.html)) | 2.3, 2.4: the scope's capability takes the input; every other card is inside it |

## 9. Status

| Stage | Status |
|---|---|
| 2.1, 2.2 | In production |
| 2.3 Derive | Every capability that ran in the scope, the run's own included: in production since 2026-11-16 (`main` at `8d508bf`, CI/CD run `44012535386`; `/healthz` answered build `8d508bfc9308`). A composition derived before it holds what the earlier build placed. The default wiring (option C, the owner's choice of 2026-11-17): in production since `2dae46d`; the sheet saying how it is wired, with the run's objective as the title: pushed 2026-11-18; a composition derived before it has no card inside another, so it stays as it was |
| 2.4 | In production. A composition with a card inside another drawn as its chain, never as a grid (option C; [the lifecycle design](../designs/derived-lifecycle/index.html), step 3): pushed 2026-11-18 |
| 2.5 Check | The verdicts and the check run's reference are in production; no check is published (U31) |
| 2.6, 2.7 | The promotion process assembles the authoring request from the saved draft and the consumer's module writes it, every port read back at the version each operation invokes; each step is two operations (`compose.promotion.steps`). Two configurations of the run's derivation, both approved by the owner in the app on 2026-11-17 (“We need to prove both. The foundational invariant is meant to enable variability, not suppress it.”): `mnzt87txjelwk` (the run's own capability alone) declared as `generate-executive-financial-report-v14`, 3 operations, 1 overlay provider; `mcie4vckvq7qu` (its seven top-level steps) declared as `-v15`, 15 operations, 6 overlay providers; both CONFORMANT. Nothing is pushed: the promotion record is not yet stored on the drafts |
| 2.8, 2.9 | Run with run `321bffd5`'s objective: `v14`'s run (`4c7a4a4b`) exit 0 with the same answer on 14 of 19 facts (RETURNED, ANSWERED, FULFILLED; the report GENERATED for AVGO, Broadcom Inc., FPA 3.8833 C+, validation FINDINGS, retention COMMITTED, delivery DELIVERED, the same rules digest); the pursuit inside is an agent loop and took 4 turns, not 1, and its report is a trial. `v15`'s run (`848abf5d`) called each of its seven providers in the draft's order, the first promoted capability to do so; each step took the step before's answer, so the steps after the first refused what they got (`REPORT_TICKER_REQUIRED`, `DECLARED_CHANGE_ENVELOPE_INVALID`): configuration 2 needs each step's request mapping in the draft, next. The reuse half is open. `v17` (2026-11-18, promoted from the local proof) ran as declared, its one operation calling `request-capability-from-objective-v3` (run `d97c10a4`, objective “Generate financial performance report for AVGO”): OV3 selected the failed promotion `-v3` by its inquiry and never made the report, NOT_FULFILLED after 32 turns (2.8). Next (the owner, 2026-11-18): the consumer's deterministic estate authoring mirrored as a declared capability in the estate, declared by that authoring itself; OV3 proven to author in the estate on its own; deterministic catalogue maintenance, the consumer's first, then mirrored |
| 2.10 The mirror | Declared 2026-11-18 by the consumer's authoring: `author-capability-in-estate-database`, capability 111899, version 5273253, document `sha256:0d050f019462752183456c214c707d0dc6b4ee76f3cddd3ab9f2f08f223395bc`, port `sha256:84e0b9c45d4d0a4c1c5bbcc5d0c0a1c462f20889a3056ce4082f1373c213d201`; the estate's path answers the same keys and digests. Not offered to OV3. Next: OV3 runs it, without the consumer |
