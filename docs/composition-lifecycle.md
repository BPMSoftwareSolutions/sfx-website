# Composition lifecycle

**Recorded 2026-11-16 at the owner's direction:** “Document the entire lifecycle so that we get the shit right.” **Owner:** Sidney Jones. **Governs:** every stage of a composition, from the run it may come from to the capability it is promoted into and that capability's own runs. It is bound by the rules of [composition by reference](composition-by-reference.md) (CE1 to CE8) and sits beside the [capability authoring lifecycle](capability-authoring-lifecycle.md), which governs authoring a new declaration. A composition binds existing capabilities and copies none of them. Promoting it is authoring: one governed change declares a new capability whose circuit binds them (2.7).

**The lifecycle is generic.** The owner, 2026-11-16: “The lifecycle is generic and shouldn't know anything about the cards that are on the canvas besides the fact that they are capabilities within the estate.” No stage decides anything by what a capability is, what it does or what it calls. A card is a capability in the estate, pinned; a binding is the person's claim; nothing else about either is known here.

A change to any stage is checked against this document first. A stage it does not describe is not built until it is written here.

## 1. The lifecycle at a glance

```
 an objective ─► a run ─► its Orchestration tab ─► Derive ─► a composition ─► compose (edit) ─► Review ─► Promote
                                                                                                         │
       the second cycle: derive from that run ◄─ a run of it ◄─ discover and use ◄─ declared ◄─ approve ◄┘
```

| Stage | Who acts | Where | Reads | Stores | Estate runs | Approval |
|---|---|---|---|---|---|---|
| 1. A run | The person, OV3 | The workbench conversation | | The turn, its run id | One (the objective) | The person's, of the objective |
| 2. Read its orchestration | The person | The run's Orchestration tab | The run's events, once per view | Nothing | None | None |
| 3. Derive | The person | The derive sheet | The run's events; the person's catalog and the details of each capability placed | A composition: its cards and the run it came from | None | None |
| 4. Compose | The person; OV3 by proposal | The composer | The person's catalog and details, as cards are placed or re-pinned | Each change of meaning as a kept revision; the layout apart | None (asking OV3 is a turn, approved like any) | Only an ask's turn |
| 5. Check | The estate | The composer, the review | The check run's answer, when findings are drawn | The check's verdicts and its run id | One per check, when published (U31) | The person's |
| 6. Review | The person | The review page | The composition; each provider's declared contract, when promoting | Nothing | None | None |
| 7. Promote (authoring) | The person | The review's promotion form | Each needed provider's declared contract; the writer's declared input | The promotion's reference: target, revision, digest, request digest, turn | None: it proposes; it calls nothing | Proposes one turn |
| 8. Approve and declare | The person; the estate | The conversation | The preparation again, at approval | The turn's run id | One: `apply-declared-change` | The person's, of that turn |
| 9. Discover and use | OV3; the person | An objective, or a direct declared invocation | The catalog | As any run | One per use | The person's |
| 10. The second cycle | The person | The new run's Orchestration tab | As stage 2 | As stage 3 | None | None |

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
- **What is not derived.** No binding. The run's evidence keeps which capability called which, not which output fed which input, and the composer never invents a mapping (CC6). Bindings are the person's claims, or an OV3 proposal the person applies. No step, no operation, no graph, no event, no output and no declaration is copied (CE1, CE2).
- **No run, no approval.** Deriving reads; it admits nothing and proposes no turn.
- **Bound.** At most `policy/workbench` `compose.cardsMax` (40) cards. A scope that called more distinct capabilities is refused (`limit-cards`); deriving from one of its calls is the way in (CE4: the bound is not raised).

### 2.4 Compose

The composer is where the person, and OV3 through proposals, shape the composition.

- **Meaning and layout are apart** (CC2). Meaning is the candidate: its cards and bindings, the admitted assembly it derives from when it has one, and `derivedFrom`. The layout (positions, expanded cards) has its own revision and changes no digest.
- **Edits of meaning.** Place a card from the catalog panel; bind a product of one card to an input of another (a claim, never judged by the page, CC4); unbind; remove a card and its bindings; re-pin a card to the revision its catalog declares now (X6); undo, redo, restore a kept revision. Each is a conditional write refused when the form was rendered for another revision, and each is kept as an immutable revision (CC6). Undo is the removal of a reference (CE7).
- **Expanded cards.** Expanding a card draws that capability's own declared circuit from a scenario read: what it calls stays inside it, by reference.
- **OV3.** Asking OV3 proposes a turn in the composition's own conversation, carrying the candidate's canonical form within `policy/workbench` `objectiveMaxChars` (4,000). OV3's proposals (`composition-change-proposal.v1`) are applied part by part or dismissed; nothing applies itself.
- **Bounds.** 50 compositions a person; 40 cards; 80 bindings; 100 revisions kept; 50 undo steps.

### 2.5 Check

Whether a binding holds is the estate's answer. No check is published to this consumer yet (U31): every binding is drawn as a claim. When one is, the composition keeps the check's verdicts (the digest judged, admissible, each binding's holds) and the check's run id; its findings are read from that run when the inspector or the review draws them, and drawn as not read just now when that read fails. A check of an earlier candidate is drawn as stale and its verdicts are not used.

### 2.6 Review

The review shows the candidate at its digest, what blocks a proposal, each capability at its exact revision with its declaration now, each binding with its finding, what the estate said about the whole, the layout named as not part of the meaning, and the promotion: the operations as they would be declared (2.7), or the bindings the estate's grammar cannot declare, and the form.

### 2.7 Promote: authoring the composition as a capability

The owner, 2026-11-16: “Promotion is an authoring concern.” Promotion proposes one governed change that declares a new capability. It calls none of the composition's capabilities: the only run it leads to is that change itself, once the person approves it (2.8). What the declared capability does when someone later runs it is what its declaration says, and nothing in this lifecycle reasons about it.

- **What is declared: the composition, as composed.** One scenario. Each card is one operation bound to its card's capability as provider (`operation <new capability>.<card> uses provider <capability>`): a provider binding. Each binding is declared as the data passing between the two operations it joins, member by member: each top-level member of the receiving provider's declared input, read under its own name from the operation that feeds it. Nothing is renamed, invented or left out (CC6).
- **What the estate's grammar can declare.** The estate's DSL takes an operation's input from the scenario's request (for its first operation) or from the operation just before it, and from nothing else. Its compiler refuses anything else: `DSL_VALUE_INVALID` “does not lead to this operation; name the scenario for its first operation, or the operation just before it” (compile runs `531dd069-803d-bb51-438e-59e6671d41ae`, `3fe14deb-5447-111a-bb7f-13de29c0b24c`, `03c1395a-7cde-13f4-7c38-0abe4dd65c5e`). So the operations' order is the bindings': a card a binding feeds is declared right after the card that feeds it. Where no binding decides the order, cards keep the order they were placed in. The first operation takes the scenario's request; an operation no binding feeds takes no input.
- **What the grammar cannot declare is refused, never trimmed.** A card fed by two cards, a card that feeds two cards, or bindings that form a cycle cannot be written in that grammar. The review names those bindings and offers no promotion until they change; a promotion posted for them is refused. Nothing is dropped and nothing is reordered against a binding. Widening the grammar is estate work, and the owner's decision (CE8).
- **The interface.** The DSL has no way to name a contract by id, so the composition's input contract is the first operation's provider's declared input schema and its output contract the last operation's provider's declared output schema, written inline as the person's reads answer them. That is the one text a composition carries that another capability also declares; it grows with nothing else.
- **What the person gives.** The new capability's id, nothing else. Its intent is the composition's own title, which the person already named.
- **The text.** Written on the server from the saved candidate (`src/lib/composition-dsl.js`; every line form is `policy/workbench` `compose.promotion.forms`), at most 65,536 characters (the estate compiler's bound).
- **The request.** One declared change: `declared-change.v1`, change kind `capability-from-dsl`, its payload `capability-from-dsl-change.v1` with the text and the members the policy names. Validated against `workbench/compose/promotion-request`, then prepared against the writer's own declared input (`invocations.prepare`: catalogue membership, the declared root input, its exact revision, the payload's conformance).
- **The turn.** Proposed in the conversation; nothing is admitted. The review shows the exact text the request carries.

### 2.8 Approve and declare

The person approves the turn in the conversation. At approval the preparation is made again against the current declarations, and the turn is admitted only while the composition still holds the revision and digest the request was made from; otherwise it is refused (`conflict`). One approval admits one run; a second approval of the same turn admits nothing (W2). The estate's `apply-declared-change` compiles the text and declares the capability, verified through `read-harness-authoring-state`; the review draws its disposition as the run answered it (`compose.promotion.resultPointer`). A refused change declares nothing.

### 2.9 Discover and use

The new capability is an ordinary declared capability: it appears in the person's catalog, can be placed on another composition, and is run like any other, by an objective OV3 pursues (OV3's selection is the estate's) or by a direct declared invocation the person approves. A run of it calls its providers; its Orchestration tab shows them as calls, each with its own calls inside.

### 2.10 The second cycle

Deriving from a run of the promoted capability places its providers' capabilities as cards, as stage 2.3 does for any run. Reuse is proven when a later objective's run uses the promoted capability and its evidence shows the providers called (the [authoring lifecycle](capability-authoring-lifecycle.md#5-proof-and-generic-enforcement)'s two-cycle proof, for composition).

## 3. What is stored, and how big

| Document | Collection | Holds | Bound |
|---|---|---|---|
| A composition | `compositions`, keyed by principal | Title, counters, undo history, the candidate (cards, bindings, basis, `derivedFrom`), the layout, the last check's verdicts and run id, OV3 proposals' dispositions, the latest promotion's reference | 64 KiB (`architecture/composition-economy`) |
| A kept revision | `composition-revisions`, create-only | The candidate at that revision, what made it | 64 KiB; 100 kept |
| A promotion request | The proposed turn's invocation | The declared change and its text | 68 KiB |
| The run | The estate | Events, graphs, output | Never copied |
| A provider's declaration | The estate | Its document, contracts, steps | Never copied; two schemas written into the interface (2.7) |

A composition stored before the correction with a copied declaration, scenario or run is read through the declared migration (`src/store/migrations/content.json`): its cards and bindings stay, the run it named becomes `derivedFrom`, its digest is made again, so a promotion proposed from it cannot be approved.

## 4. What each stage costs

| Stage | Reads | Estate runs | Bytes it adds |
|---|---|---|---|
| Read the orchestration | One events read per view | None | None |
| Derive | One events read; one catalog read and one details read per capability placed (both cached for `declarationCacheSeconds`) | None | About 1 KB per card, and the run's id |
| An edit of meaning | The catalog and details of a card placed or re-pinned | None | One kept revision |
| Review | The composition; for findings, one read of the check's run | None | None |
| Promote | One declared-contract read per provider whose schema is written or whose input is mapped; one preparation of the writer | None | The text (2,103 characters for the one-operation composition of run `34193871`) |
| Approve | The preparation again | One | The turn's run id |

Nothing grows with the size of a run or of a declaration.

## 5. What never happens

- A declaration, a step, an operation, a contract set or a DSL of an existing capability copied into a composition, a request, a page, a test case or a flight folder (CE1, CE2).
- A run's events, graphs, flow or output copied anywhere; it is named by its id (CE2).
- A capability re-expressed under another identity (a clone). Doing again what a capability does is calling it (CE1).
- A binding, a mapping or a conversion invented (CC4, CC6).
- A bound raised, or an exception drawn, so that ordinary use fits (CE4).
- Anything admitted without the person's approval of that turn (CC1, W1).

## 6. States and refusals

| Stage | State or notice | Means |
|---|---|---|
| Orchestration | `none`, `partial`, `unavailable`, `needs-identity`, `disabled` | Nothing kept yet; still running; the read failed; the session ended; sign-in is off |
| Derive | `composition-derived` | The composition holds the scope's capability cards |
| Derive | `not-derivable` | The run holds no such call |
| Derive | `not-in-catalog`, `not-pinnable`, `unavailable` | A capability the person's catalog does not list, one with no definition digest, or a read that failed |
| Derive | `limit-cards`, `limit-compositions` | More capabilities than a composition holds; the person's compositions are at their bound |
| Edit | `conflict` | The form was rendered for another revision |
| Review | `undeclarable`, with the bindings named | Bindings the estate's grammar cannot declare (2.7); no promotion is offered until they change |
| Promote | `conflict`, `not-declared`, `too-large`, `unavailable` | Another revision, bindings the grammar cannot declare, or a request that does not conform; a provider or the writer not declared; the text over its bound; a read failed |
| Approve | `conflict` | The candidate changed since the promotion was proposed, or a declaration changed since it was prepared |

## 7. Enforcement

- **Contracts:** every boundary above has its registered contract (`workbench/composition`, `workbench/composition-revision`, `workbench/compose/*`, `workbench/input/compose-*`, `policy/workbench` `compose`).
- **Architecture:** `architecture/composition-economy` holds what the stored composition, its revision and the promotion request may carry (only named members; closed and bounded), what ordinary use stores, and the composition cases committed, in bytes.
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

## 9. Status

| Stage | Status |
|---|---|
| 2.1, 2.2 | In production |
| 2.3 Derive | Every capability that ran in the scope, the run's own included: in production since 2026-11-16 (`main` at `8d508bf`, CI/CD run `44012535386`; `/healthz` answered build `8d508bfc9308`). A composition derived before it holds what the earlier build placed |
| 2.4 | In production |
| 2.5 Check | The verdicts and the check run's reference are in production; no check is published (U31) |
| 2.6, 2.7 | The declaration follows the bindings and refuses, named, what the grammar cannot declare: in production since 2026-11-16 (`main` at `8d508bf`, CI/CD run `44012535386`; `/healthz` answered build `8d508bfc9308`) |
| 2.8 | In production since `d163d77`; the first promotion in production is the owner's |
| 2.9, 2.10 | Open: proven when a promoted capability is declared, run, and a later objective uses it |
