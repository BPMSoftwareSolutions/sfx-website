# The Capability Composer: build plan

**Owner clarification, 2026-11-15:** the composer exists to audit intentional variable work against shared foundational contracts: declared intent and authorization → deterministic retained flight plan → execution of that plan → landing of actual outcomes, evidence and deviations → governed promotion of qualifying work into a reusable workflow/composed capability → reuse in subsequent flights. This applies to any foundational invariant OV3 uses. OV3 and the estate are primary; the consumer is generic DR only. Failed or unresolved flights retain truthful landings. Planning is neither completion nor promotion, and ad hoc calls cannot be relabeled as planned work retrospectively. See the [governing architecture](architecture.md#3-target-model-invariant-core-variability-shell). This clarifies acceptance; it authorizes no new runtime, recovery framework or bespoke consumer implementation.

**Status:** proposal, draft 1, 2026-11-12. Designed on 2026-11-13 ([designs/capability-composer/](../designs/capability-composer/index.html), SD1) and built the same day on today's published reads (branch `capability-composer`; 6.3's "Built" column, section 9 and section 13 say what is real and what waits on which request). OV3's proposals (CB2) were built the same day on the website's own outcome contract, until the estate declares one (U34). **Owner:** Sidney Jones. **Source:** the owner's direction, [the SideFX Capability Composer](workflow-capability-orchestration-composer.md) (2026-11-12; cited below as "the source", by its section numbers). **Design:** `designs/capability-composer/`. [Section 6](#6-design-brief) is its brief, and the design pass can start from this plan as written. **Extends:** the agentic workbench ([workbench.md](workbench.md)), its declared actions and governed change ([gcp-integration-plan.md](gcp-integration-plan.md) 6.8 and 6.10, "the GCP plan") and the outcome views ([outcome-views-plan.md](outcome-views-plan.md)).
**Rules:** the [README architecture rules](../README.md#architecture-rules), [architecture.md](architecture.md), H1–H12 ([sfx-api-integration-plan.md](sfx-api-integration-plan.md)), W1–W9 ([workbench-plan.md](workbench-plan.md)), X1–X11 (the GCP plan), W10 and V1–V9 (outcome views) and the GCP integration program's invariants A–G ([gcp-integration/implementation-plan.md](gcp-integration/implementation-plan.md), section 3). This plan keeps them, and holds the whole of the work to the target model of architecture.md's section 3: [section 4](#4-the-architecture-it-holds-to) places every element in its ring, writes each invariant as a schema constraint, and shows what each kind of change takes. [Section 4.5](#45-statements-this-plan-changes) lists every statement it changes, with the choice that makes the change and the contract that carries it. It was written against the system at `d8568fc`: the as-built documents, the live contract versions, the policy and content files, the import guard's rules, the content store's registry, the client hooks contract and the catalogue baseline of 2026-11-11. Testing policy: [testing.md](testing.md).

**How to read it.** For the design pass: sections 1, 3, 4, 5 and 6. For the build: sections 7 to 11. Section 2 is the evidence both rest on.

**Owner direction, 2026-11-17, supersedes CC10 and CD10:** “we need the consumer app to own that process for the composition lifecycle”; “We need to fix the promotion process to use the consumer authoring so that it is deterministic and not dependent on the estate.” Promotion is no longer a governed change proposed as an approved turn through the estate's change lifecycle. The review's signed promote post declares the capability in the estate database ([lifecycle, 2.7](composition-lifecycle.md#27-promote-the-consumer-declares-the-composition-as-a-capability)). The composer's one effect is that declaration. CC1 still holds: the composer admits no run. Where CC10, CD10 or the rows that follow them say otherwise, this note governs.

**Lifecycle clarification, 2026-11-14:** the [capability authoring lifecycle and flywheel](capability-authoring-lifecycle.md) governs both surfaces. This graph composer connects existing declarations; `/admin/workbench/author` constructs a capability candidate. The [authoring-flight foundation](authoring-flight-foundation.md) additionally requires consumer-owned generic flight composition/control, qualified before declaration in the estate. OV3 operates it within valid authorization without a required frontier model or manual operator. The canvas is still a projection, not an arbitrary execution engine. Restrictions below on the canvas ordering business capabilities do not prohibit the consumer's generic authoring-flight foundation. Two autonomous cycles must prove subsequent reuse without consumer/Host changes; historical discovery and first-slice acceptance do not establish that qualification.

## Import and promotion (2026-11-15)

> **Superseded, 2026-11-16, by [the correction](composition-correction-plan.md) (flight `frontier-composition-correction-20261116`).** There is no import: a composition binds declared capabilities as cards. Promotion writes the composition’s DSL text, its operations bound to those capabilities as providers in the order placed, and proposes one declared change (`apply-declared-change`, `capability-from-dsl`); approval admits it only while the candidate is that revision and digest. The import and clone promotion described below are removed; read them as history.

> **Architecture violation, recorded 2026-11-16.** Import as built copies a capability’s whole declaration into the candidate, and promotion has the estate re-express that copy under a new identity: a clone. The owner defined composition as provider bindings to capabilities that already exist and named cloning a major violation ([composition by reference](composition-by-reference.md), rules CE1 to CE8). This section is kept as the record of what was built. It is not the design to extend, and its “existing generic mechanisms” do not make the copying path conformant. The correction has not started.

Flight `frontier-compose-promotion-20261115` (estate plan revision 10, digest `6e645b0a`, recording `640e2446`) connects Compose import and promotion through existing generic mechanisms. **Import:** the compositions page proposes the declared read named in `policy/workbench` `compose.promotion.import` (today `read-declared-capability-document`) as a turn in the composition's conversation. After the person approves it, *Apply the imported declaration* holds the run's answer to `workbench/compose/imported-declaration` and makes the candidate's next revision carry it as `source`: the complete authority with its identity, revision and digests (`workbench/compose/promotion-defs`). The source capability is placed as a card. `canonicalCandidate` covers the source's meaning, so its digest changes with any member of the document; the read's provenance stays outside the digest. **Promotion:** the review page offers the target form. The server resolves the saved candidate from the person's own store and prepares `composition-promotion-request.v1` for the declared promotion capability (`compose.promotion.promote`, today `promote-capability-composition`). The prepared request is proposed as a turn; approval admits it only while the candidate still has that revision and digest (the service's approval guard). The estate capability re-expresses the authority as DSL, mapping only the source-owned identifiers. It compiles the DSL and proves it equal to the identity-mapped source (refusing before any effect otherwise), declares it through `capability-from-dsl`, and reads it back. Its `composition-promotion-result.v1` is drawn on the review page. Identities are data; no consumer code names a capability. Qualification: `observed/composition-promotion` v1 over `test/fixtures/composition-promotion-cases` (testing.md); live results are in the flight's landing.

## 1. Goal

> The canvas is not the workflow engine. The canvas is an interactive projection of a governed capability composition that SideFX can validate, simulate, admit, execute, and observe. (The source.)

The shift is from invoking one capability at a time to authoring networks of capabilities, by hand on a canvas or by instructing OV3. In this repository that is three kinds of work, which this plan keeps apart:

| Work | Where it is done | Sections |
|---|---|---|
| **The experience:** finding declared capabilities, placing and connecting them, seeing what the estate says about the result, playing it, reviewing it | The workbench | 5, 6, 7 |
| **The authority:** what a capability is at a revision, what an assembly is, whether a binding holds, what a candidate would do, what a fixture run did, how a candidate is admitted | The SideFX estate, through its published interfaces (the SideFX API). Where a capability must be authored for it, that goes through the estate's governed paths: capability authoring and owner-approved flights, with the installed `sfx-api` CLI | 3.7, 7.4, 11 |
| **The collaboration:** proposing an assembly, a rearrangement or an explanation | OV3, as a run the person approved, under their own session | 3, 7.6 |

**Done when** the first slice holds (the source, 7 and 8): a person finds three declared capabilities, places them and connects their products to inputs; the estate says, binding by binding, whether each holds; OV3 suggests an improvement, which the person applies, layout apart from meaning; the person presses Play and sees what the candidate would do, with nothing run that they did not approve; and the candidate is kept with its exact capability revisions, its graph identity and its findings, and becomes an assembly only through the estate's admitted change lifecycle. Every screen shows only what the estate declared, answered or retained.

**What this plan is not.**
- **Not a workflow engine.** No execution engine behind the canvas, no provider framework, no second orchestration runtime (the source, 7). Nothing on the canvas can run.
- **Not a second graph vocabulary.** The estate has circuit assemblies and typed bindings; the canvas draws those and adds no node or edge kind of its own (the source, 1).
- **Not a domain compatibility authority.** The canvas presents estate judgments about whether business capabilities connect and how their assembly executes (CC4, CC8). The consumer's generic authoring-flight foundation separately owns plan composition, control semantics and its validation minimum; see the governing lifecycle clarification above.
- **Not an estate write.** A composition is a person's document. An assembly changes only by a declared action the person approves (CC10).
- **Not a diagramming tool.** A card is always a declared capability at a revision. There are no free shapes.
- **Not the capability groups page.** That "coming soon" page is a different idea (a reviewed set of capabilities an objective may use) and stays as it is (CD15).
- **Not shared editing.** A composition is its owner's (CC12).
- **Not public.** Nothing public changes (H6, H11, W8).

## 2. Where this starts from

### 2.1 What the source asks, and where each part lands

| The source says | Source | Lands on, as built | This plan adds |
|---|---|---|---|
| The canvas is a projection of a governed composition, never the engine | Opening | Only an approve post admits a run, once (W1, W2, X2) | CC1, CC7 |
| The composer is an authoring experience for a circuit assembly; no new graph vocabulary | 1 | The circuit catalog, the details read and the scenario read | The model of section 3; CD3 |
| Capability composition, workflow composition, orchestration and visual layout are different views of one authority | 1 | Nothing | Layout kept apart from meaning (CC2); viewpoints (CD17) |
| A new workbench mode: the canvas takes most of the screen, with a collapsible catalog and inspector and a resizable OV3 panel | 2 | The shell: the rail, the folding sidebar, the review panel beside a conversation | The screens of 6.3; the page of 6.7 |
| Dragging a capability resolves its declared identity and revision, and shows its inputs, products, contract references, outcome variants and admission status | 2 | Declared services resolve exactly this way: against the person's catalog and the details read, with the revision's digest kept as provenance | The same resolution for every card (CC3) |
| Drawing a connector evaluates the binding. Compatible: a candidate binding. Incompatible: the canvas explains why, may propose an existing transformation, and never silently invents a conversion | 2 | Nothing validates a binding | CC4, CC5, CC6; U31 |
| Any card expands into its canonical Input → Event → Outcome circuit; zoom out to the domain. The visual language is fractal | 3 | The details read answers a capability's contracts, scenarios and outcome variants; the scenario read answers its circuit | Altitudes (3.5) |
| Three simulations, never one Play button; a governed sandbox later; moving a card or pressing Play never invokes a production capability | 4 | Observation is not execution (X2, invariant F); a finished turn keeps its evidence; the run graph read answers null | CC7, CC8; 3.6 |
| OV3 proposes and explains; a layout change is not a semantic change; "AI inference remains the proposer. SideFX remains the authority" | 5 | OV3 turns, approved first; answers drawn through outcome views | CC9 |
| What can be reused, and what is missing | 6 | 2.2 and 2.3 below | Section 11 |
| The first slice: discover, compose, validate and simulate, collaborate, preserve | 7 | | The stages of section 9 |
| One assembly, several viewpoints; provider choice as an inspectable dimension | 8 | The Providers tab | CD17 |

### 2.2 What the workbench already has

| As built | Today | This plan adds |
|---|---|---|
| The circuit catalog | Read with the person's own bearer, validated, reused for that person for `catalogCacheSeconds` and never stored. The network's Overview counts it by namespace. Its contract is strict on two members a row always carries (`capabilityId`, `namespaceId`) and tolerates the rest untyped | The catalog panel and its search, on a contract version that types what the panel shows (4.5) |
| Declared services | Each resolved against the person's catalog and the capability's details: its declared name, promise, user story, scenario count and revision; the input contracts it declares; its outcome variants with their declared meanings. The turn keeps the capability, namespace and the catalog's definition digest as provenance | The same resolution for any declared capability placed on the canvas |
| The scenario read | A declared operation (`readCircuitScenario`), read today only by the P0.2 evidence script. It answers a capability's circuit, its navigation items and, by `detailId`, one item's declaration: for a contract, its JSON Schema | Expanding a card (3.5) |
| OV3 turns | Propose, approve, one admission, followed, kept once | The composition's own conversation (CD8) |
| Outcome views | Thirteen primitives; a view per outcome contract, chosen by data; the generic view; the exact data on the Data tab | A finding, an explanation and a fixture result are outcomes drawn this way (CD12) |
| Declared actions | The post, the turn's place and the approval card exist. `policy/workbench` `actions` is empty until P0.2(j), so nothing is offered (A1) | The fixture test and the proposal for admission join the closed map, each when its capability is declared |
| The governed change | The `approve-plan` action and the closure chain (the GCP plan's A4), blocked on A1 | Promotion follows it (CD10) |
| A finished turn's evidence | The basis rows, and the timing: each nested capability's execution after admission, bounded | Evidence replay over the canvas, from the store (CD13) |
| The run graph read | Null for every run the declared API executes: an answer, not a failure | Replay with the run's own topology, when published (U36) |
| The stored conversation | Keyed under the person's principal from the session; every change a conditional write; validated before each write and after each read | The same pattern for a composition |
| The shell | The rail's destinations, the sidebar, the command palette, the keyboard shortcuts, the phone drawer, toasts with Undo, every action a link or a form post | One destination, and the page of 6.7 |
| "Composer" | The objective's text box: `src/views/workbench/composer.js`, the copy's `ui.composer`, `workbench/view` `$defs/composer` | The name stays the text box's. The new surface is "Capability Composer" in words and `compose` or `composition` in code and contracts (CD16) |
| Capability groups | A "coming soon" page at `/admin/workbench/capabilities` | Nothing (CD15) |

### 2.3 What the estate publishes today

- **The catalogue:** 836 entries on 2026-11-11; 840 on 2026-11-13 (EV4, [the record of 2026-11-13](records/compose-evidence-2026-11-13.json): 741 in `sidefx:capabilities`, 99 in `sidefx:platform-capabilities`). A row always carries its capability id and namespace. The catalog contract's notes record that rows also carry, when present, a definition digest, a name, a promise, a user story, a scenario count and whether the circuit is available; no website reading uses those members yet, so none is typed.
- **A capability's details** (`capability-details.v1`): 45 named sets. The workbench reads four: the intent, the contracts (each a role and a contract id), the scenarios and the scenario outputs (the outcome variants).
- **A capability's circuit** (`live-scenario-circuit.v1`): its identity with the definition digest, its scenarios and its navigation items, each with an id, a kind and a label.
- **A run:** its events, its retained events and its graph. The graph is null for every run the declared API executes.
- **What the estate declares about compositions** (corrected 2026-11-13 by EV1, which searched all 840 entries and matched 277): none of the 14 operations in `src/policy/sfx-api.json` reads, checks or projects one, but declared capabilities come close, each a capability, so each use is a run approved first (GD14) through the declared actions (A1): `read-declared-composition` (the declared composition's edges, from a caller capability and operation to a child capability) and `read-estate-execution-topology` (capabilities, relationships, coverage); `read-topology-conformance` (the conformance gate's violations of admitted capabilities; the details read's `capability_summary` carries their conformance status and counts too); `analyze-financial-position-simulation` (the design story's financial chain run on declared fixture providers, `simulation-analysis-result.v1`), with `model-declare-fixture-provider` and `request-capability-from-objective-fixture`; `propose-capability-circuit` (`circuit-proposal.v1`: one capability's circuit proposed from a spec); and nine `analysis-capability-composition-*` wrappers (assemble, clone, contracts, decompose, draft, feature, mechanic, proof, scaffold) whose contracts take an opaque string. None checks or projects a candidate (U31, U32), runs an arbitrary candidate on fixtures (U33), proposes a composition's changes with layout apart from meaning (U34), or admits a candidate as an assembly with an identity of its own (U35).
- **The change lifecycle exists.** The baseline declares the flight chain (`plan-capability-flight`, `record-flight-plan`, `review-flight-plan`, `approve-flight-plan`, `fly-flight-plan`, `read-flight-closure`) and the declaration paths around it (`draft-capability-from-spec`, `compile-capability-dsl`, `apply-declared-change`, `read-declared-capability-document`).
- **Near neighbours, none a fit.** `verify-provider-scenario` runs one declared scenario and keeps its verdict. `retrieve-sidefx-semantic-candidates` and `ground-sidefx-semantic-query-results` search by meaning; both are capabilities, so each use is a run.

The source also describes, from other repositories, an observation-altitudes vocabulary (OA1 to OA8), local circuit drafts in a desktop client and a tool that composes one capability's declarations. They are recorded here as the source states them, for provenance. This plan takes nothing from another repository: a name or a shape enters only from a published read or the installed CLI (EV5).

### 2.4 Who owns what

| Party | Owns | Never |
|---|---|---|
| **The estate** | Capabilities and their revisions; assemblies, their bindings and their graph identity; whether a binding holds; what a candidate would do; fixtures and what a fixture run did; the change lifecycle | Takes meaning from a drawing |
| **OV3** | Proposals and explanations, as inference | Decides a binding, applies a change, admits anything |
| **The person** | Their compositions; every approval; applying a proposal | |
| **The workbench** | Keeping a person's composition; drawing what was declared, answered or kept; the layout; offering declared acts for approval, as that person | Judges a binding, orders execution, invents a conversion, runs anything without an approval, keeps an assembly of its own |

## 3. The model

The estate's objects in this section are the estate's to declare. Where the estate publishes nothing yet, the names are proposals taken from the source, and the design uses them as sample data.

### 3.1 Five separations

| Kept apart | Because |
|---|---|
| A **composition** (a person's candidate) and an **assembly** (the estate's, admitted) | Only the estate's can ever execute |
| **Meaning** (which capabilities, which bindings) and **layout** (where things sit) | "A layout change can simply move a card", and a change of meaning enters the governed change (the source, 5) |
| A **claim** (a binding as drawn) and a **finding** (the estate's answer about it) | Drawing a line proves nothing |
| A **finding** (authority) and an **explanation** or **proposal** (inference) | Inference proposes; the estate decides |
| A **projection** (nothing ran), a **fixture test** (it ran, on fixtures) and a **replay** (it ran before) | One Play button would blur what happened (the source, 4) |

### 3.2 The objects

| Object | What it is | Whose | Carries |
|---|---|---|---|
| **Capability** | A declared capability at one revision | The estate | Its id and namespace, its definition digest, its declared name and promise, its contracts by role, its scenarios, its outcome variants |
| **Card** | One placement of a capability in a composition | The person | Its own id, the capability as it was read (digest, when), its inputs and products as answered |
| **Input, product** | One row of the declaration's contracts: a role and a contract id, as answered | The estate | Which roles are inputs and which are products is policy data, never a literal in code (4.5) |
| **Candidate binding** | One product of one card offered to one input of another | The person | Its two ends. Nothing about whether it holds |
| **Candidate** | The cards and the bindings: the meaning of a composition | The person | A revision and a digest of its own |
| **Layout** | Where the cards sit, which are expanded | The person | A revision of its own. Never part of the candidate |
| **Composition** | A candidate, its layout, the last check kept about it and its trail of revisions | The person, as stored content | Each revision's author: an edit, a remedy applied or a proposal's part applied |
| **Finding** | The estate's answer about one binding, or about the whole candidate, at a digest | The estate, kept with whose read, when and the answer's digest | Whether the binding holds, as a member of its own; the rest as a record that names its contract |
| **Remedy** | What a finding names that would make a binding hold: an existing capability, or a missing contract relationship | The estate | The finding it came from |
| **Projection** | What the candidate would do, in steps, from its declarations | The estate | Order, what runs side by side, where it converges. No outcome |
| **Fixture test** | One run of the candidate on declared fixtures | The estate; approved by the person | A run like any other |
| **Replay** | A retained run's kept evidence, drawn over the canvas | The person's own run | What was kept at the run's end |
| **Proposal** | OV3's suggested changes to a composition at a digest | OV3; applied by the person | Layout operations and meaning operations, apart |
| **Explanation** | OV3's account of a finding or of two contracts' difference | OV3 | Prose, or an outcome drawn through its view |
| **Assembly** | An admitted, versioned network of capabilities with typed bindings | The estate | Its revision, digest and graph identity |
| **Promotion** | The governed change that makes a candidate an assembly's revision | The estate; approved by the person | A flight plan, its review, clearance, flight and closure |

### 3.3 The loop

```
              ┌──────────── ask OV3: an objective, approved, then a proposal ◀───────────┐
              ▼                                                                          │
find ──▶ place and connect ──▶ the estate checks ──▶ play ──▶ review ──▶ propose for admission
              ▲   (a claim)        (a finding)     (3 kinds)                    │
              │                                                                 ▼
              └── edit again ◀── does not hold · not conformant · refused ── the estate's change lifecycle
                                                                                │
                                                                 an admitted assembly, at a revision
                                                                                │
                                                       to change it: derive a composition from that revision
```

Every arrow on the top row is the person's act. Only two of them admit a run, each by its own approval card: asking OV3, and a fixture test. Proposing for admission is a third.

### 3.4 States, and the facts the frame draws itself

| What | States | Notes |
|---|---|---|
| A card's declaration | current, a newer revision exists, no longer declared, unreadable | Found by comparing the digest pinned on the card with the digest read now: one capability against itself over time (X6) |
| A binding | unchecked, checked, stale, unavailable, not published | Checked carries the estate's own answer: holds, or does not |
| The candidate | unchecked, checked, stale | Checked carries whether it is admissible, as answered |
| A composition | a draft; derived from an assembly's revision | "Proposed for admission" is derived from its conversation's turns, never typed (GD7) |
| A simulation | projected, on fixtures, replayed | Its kind is on every frame it draws |
| A proposal | proposed, for an earlier revision, applied (layout, meaning or both), dismissed | An answer that is not a valid proposal is an answer, and nothing more |

A finding's codes, a fixture run's verdicts and a flight's verdicts are the estate's. The workbench names none: their labels and tones come from each record's published view (V7, X1), so a code the estate adds needs no website change.

**Three facts the frame draws itself.** A view is data, changed with no review, so it must not be able to recolor the facts the rules turn on. Each is read from a member that is not a code, and drawn by the page above any view, as the run card is drawn above an answer (V7):

1. Whether a binding is **checked** for the candidate as it stands, and if so whether it **holds**.
2. Whether a card's declaration is **current**.
3. What a simulation **is**: projected, on fixtures, or replayed.

Everything else a record says is its view's to draw.

### 3.5 Altitudes

The source places the composer at the altitude of a circuit assembly and asks that the visual language stay fractal. The names below are the source's; EV5 confirms them from a published read before any becomes a word on a screen. EV5 (2026-11-13): no published read and not the installed CLI states "circuit domain", "circuit assembly" or "detailed circuits"; "capability circuit" is the estate's own, in four capability ids (`read-capability-circuit`, `inspect-capability-circuit`, `propose-capability-circuit`, `propose-capability-circuit-chunked`). So the screens say "Capability circuit", and plain words for the other three.

| Altitude | Shows | From | Today |
|---|---|---|---|
| Circuit domain | The domains an assembly participates in | A read of domains (U30) | Not published |
| **Circuit assembly** | Capabilities connected by typed bindings: the canvas | The composition; for an admitted one, its read (U30) | The composition is the website's; no assembly read is published |
| Capability circuit | One capability as Input → Event → Outcome: its input contracts, its scenarios, its outcome variants | The details read | Published |
| Detailed circuits | The scenario network and below, as the circuit's navigation answers them | The scenario read | Published as an operation; the workbench does not read it yet |

Expanding a card draws the altitude below, in place. The canvas never invents a level: an altitude with no published read says so.

### 3.6 Three simulations

| | Graph walkthrough | Fixture test | Evidence replay |
|---|---|---|---|
| **Evidence basis** | Declared topology and contracts | Declared fixtures | A retained run |
| **What happens** | The estate projects the candidate's steps; the canvas plays them | The estate runs the candidate on its fixtures | The canvas plays what a finished run kept |
| **Invokes** | Nothing | A run on fixtures. No production provider, as the fixture capability declares it | Nothing |
| **Admits a run** | No | Yes: by an approval card, once (W1, W2) | No |
| **Claims** | Nothing occurred. No outcome, no time, no cost | What the run's records say, as answered | What was kept, as kept |
| **Reads** | The projection (U32) | The run, followed and finished like any turn (U33, A1) | The store; the run's graph when published (U36) |
| **Real with** | U32 | U33 and A1 | Today's kept evidence |

A fourth, a governed sandbox with real providers in an isolated environment, is the source's later idea (LC4). It will be a fourth control, never a setting of these three.

### 3.7 What the composer needs from the estate (first pass)

From the baseline first; EV1 completed it on 2026-11-13 ([the record of 2026-11-13](records/compose-evidence-2026-11-13.json)).

| Needed | Nearest declared today | First resolution |
|---|---|---|
| Catalog rows that say what a capability is called and promises | The catalog read's members, every one carried (EV4) | Done: `external/sfx-api/circuits` v2 types them; no classification is published, so sections stay namespaces (CD14) |
| Reading assemblies: the list, and one with its circuits, bindings, revision, digest and graph identity | `read-declared-composition` (declared edges between capabilities) and `read-estate-execution-topology` (EV1): capabilities, so each use is an approved run; neither names an assembly with its own id, revision or graph identity | A published, effect-free read of an assembly (U30, revised): or these capabilities as declared actions, approved (A1) |
| Whether a candidate's bindings hold, with the reason and the remedies | For admitted capabilities only: `read-topology-conformance` and the details read's `capability_summary` (EV1). For a candidate: none (the `analysis-capability-composition-*` wrappers take an opaque string) | New, published effect-free (U31) |
| What a candidate would do, in steps | None | New, published effect-free; may be one operation with U31 (U32) |
| Running a candidate on fixtures | `analyze-financial-position-simulation` runs the financial chain on declared fixture providers; `model-declare-fixture-provider`, `request-capability-from-objective-fixture` (EV1). None runs an arbitrary candidate | A declared capability, admitted by approval (U33, revised): the financial chain's simulation is the first fixture act a declared action can offer (A1) |
| A change proposal with layout apart from meaning | `propose-capability-circuit` answers `circuit-proposal.v1` for one capability's circuit, from a spec (EV1); OV3's declared input carries an open payload (EV6) | A declared output contract OV3 routes to, for a composition (U34). Until then the website declares its own, `workbench/composition-proposal` v1, and the composed objective names it to OV3 (CB2, 2026-11-13) |
| Admitting a candidate as an assembly's revision | The flight chain | The chain, with the capability that plans a flight from a candidate (U35) |
| A run's graph | The graph read, which answers null | The same read, answering (U36) |

## 4. The architecture it holds to

The target model of [architecture.md](architecture.md) (section 3) applies to all of this: an invariant core, a variability shell, and contracts between them. Dependencies point inward. Every boundary has a JSON Schema contract, and a contract that isn't enforced doesn't count. An invariant is a constraint in a schema, so weakening one is a version and a review, never a data edit. A change in the facts is a data edit.

### 4.1 Rings

| Element | Ring | Why |
|---|---|---|
| The composer's rules (CC1–CC16): a projection and never the engine, layout apart from meaning, identity as declared, a binding is a claim, inference proposes, play runs nothing | 0 | Every composition of every capability on every provider depends on them. Each is written as a constraint in a contract (4.2) |
| The composition store: keyed under the person's principal; every change a conditional write; a document validated before each write and after each read | 0 | A stored composition outlives code, and is one person's |
| The edit post's order: same-origin → content type → body limit → signed token → input contract → the service | 0 | Security behavior, as for every workbench post. It does not move when an edit, a word or a card changes |
| The candidate's canonical form and digest; applying one edit or one operation of a proposal; the structural difference of two candidates (pure, bounds injected) | 0 | What a check, a proposal and a promotion are held to. A wrong digest would attach a finding to a candidate it was never made for |
| The canvas's geometry: snapping, arranging and routing (pure, bounds injected) | 0 | Shared by the arrange post and the renderer. It reads the layout and the bindings' ends, and writes only the layout |
| The estate operations the composer calls: named, each request and answer validated, bounded, with the person's own bearer | 0 | The only way the website reaches the estate (H1, H3) |
| Which capabilities the workbench may admit, and which outcome contract may be applied to a canvas | 0 | A run spends the person's session; an applied proposal changes their document. Adding either is a schema change, never a data edit |
| The stored composition and its revisions; the view data; every post; the proposal as applied; the estate's answers; the policy | 1 | The server's boundaries with its views, its store, OV3's answers and the API |
| Compositions, cards, bindings, layouts, findings, proposals | 2 | Facts and a person's own content: 0..n, with status and provenance as contracted fields (4.3) |
| How a finding, an explanation or a fixture result looks: its outcome view | 2 | Stored content, edited on the Views tab with no commit and no deploy (W10) |
| The page's frame, its styles, its client script and its words | 2 | Presentation. The script only enhances |
| The bounds and intervals (`src/policy/workbench.json`), the contract roles that are inputs and products, the template that composes an ask | 2 | Policy and declared data, each with a contract. No literal in code (rule 4) |

**Nothing here is new in kind.** Each piece reuses a pattern the site already has:

| Pattern, as built | Reused for |
|---|---|
| A conversation: one person's stored content, conditional writes, bounded | A composition |
| A declared service: resolved against the person's catalog and the details read, its revision kept as provenance | A card (CC3) |
| A provider inspection: an answer read with the person's own session, kept with who read it, when, and its digest | A check's findings (CC5) |
| An objective composed on the server from a template and a declared input, approved as exactly that text | Asking OV3 about a composition (CD9) |
| Outcome views: a closed vocabulary of primitives, bound by pointers, chosen by the outcome's contract | Findings, explanations, fixture results (CD12) |
| Declared actions: a closed map, each capability `const`, admitted only by an approval | The fixture test and the proposal for admission |
| A view's revisions: immutable, one per write, any restorable | A candidate's revisions: undo, redo, restore |
| The running card: one server renderer, swapped in by the script | The canvas: one server renderer, swapped in after each edit |

### 4.2 The invariants, as constraints

**Scope of the historical first slice:** CC9's person-applies interaction remains the manual canvas flow. It does not require a person to apply every internal proposal in an authorized autonomous authoring flight. That path must use the same grammar, conditional edits, provenance and evidence minimum through the [consumer-owned flight foundation](authoring-flight-foundation.md), with authorization measured rather than inferred from an AI answer. CC4/CC8 likewise protect estate domain authority; they do not transfer the authoring foundation's control semantics to the estate.

These come on top of the invariants the status line names. Each is stated in a schema wherever a schema can state it. What no schema can express is Ring 0 structure, and is named as such. The constraints are proposals until the contracts are written.

Two boundaries matter most. **Where an edit arrives:** each kind of edit has its own closed input contract, so a post can change only what its contract has a member for. **Where the estate answers:** the workbench's read contract pins only the members the frame reads, and hands every record inside an answer to its view as answered. It never validates a finding against the estate's own contract for it: that would make every code the estate adds a website release, against invariant G.

| Id | Invariant | From | Carried by |
|---|---|---|---|
| **CC1** | **A projection, never the engine.** A composition is a person's unadmitted candidate. It cannot be run, scheduled, triggered or admitted, and it is offered to nobody as a declared thing. Whatever executes is the estate's admitted assembly | The source, opening and 7 | `workbench/composition` v1 is closed (`additionalProperties: false`) and has no member for a run, a schedule, a trigger or an admission state. What became of it is derived from its conversation's turns (GD7). `policy/workbench` `actions`: the only capabilities the workbench may admit, each `const`. `policy/sfx-api`: `admitRun` stays the only operation that POSTs to `/runs`, its `retry` `const false`. Ring 0 structure: the composition module is handed read functions and the two effect-free operations only, so it cannot reach an admission (X2 by injection) |
| **CC2** | **Layout is not meaning.** Positions and expanded cards are presentation. No layout edit changes the candidate or its digest, and no check, projection or promotion reads the layout | The source, 1 and 5 | `workbench/composition` v1: `candidate` and `layout` are separate required members, and the candidate's `revision` and `digest` cover `candidate` alone. Each edit's input contract is closed: a move or an arrange has members for a card and grid coordinates only; a bind, an unbind, a removal or a re-pin has none for a coordinate. Placing a card is the one post that carries both, a capability and its first position. `external/sfx-api/candidate` v1, the body of a check, a projection and a promotion, is closed and has no member for a position, so a layout value cannot be sent. `workbench/composition-proposal` v1: `layout` and `meaning` are two arrays with disjoint closed operation sets (`oneOf` on a `const` `op`) |
| **CC3** | **Identity as declared, revision as read.** A card is a declared capability at the exact revision the person's own read answered. The post that places it names the capability only; the server resolves the rest from a validated answer, never from the request. A capability the catalog does not list cannot be placed | The source, 2 and 7; invariant E; X6 | `workbench/input/compose-place` v1: members for the capability's id and namespace (the patterns `policy/sfx-api` gives its path parameters) and a position; none for a name, a digest, a contract or a port. `workbench/composition` v1, a card: `required` its capability id, namespace, definition digest (a `pattern`), when it was read and its ports as answered. Ring 0 structure: the service fills them from the person's validated catalog and details reads, and answers 422 for a capability the catalog does not list, as it does for an undeclared service |
| **CC4** | **A binding is a claim until the estate answers.** A connector is a candidate binding: one product offered to one input, each named by the role and contract id its declaration answered. Whether it holds is only ever the estate's answer. The workbench judges nothing: it never compares two contracts, two contract ids or two schemas to reach a verdict. A binding without a current finding is drawn as unchecked, never as valid | The source, 2 and 6 | `workbench/composition` v1, a binding: `required` its two ends, each a card (`x-refersTo` the candidate's cards) and a port; no member for validity. The view data: a binding's `state` is an `enum` (unchecked, checked, stale, unavailable, not published); `holds` is allowed only when the state is checked (`if`/`then`), and is the answer's own boolean. Ring 0 structure: no module takes two contracts and returns a verdict |
| **CC5** | **Findings are the estate's, kept as answered.** A check is kept with whose read it was, when, the answer's digest and the candidate digest it judged. A finding for another digest is stale and drawn as stale. The frame reads no code | X6, X8; RD7's pattern | `external/sfx-api/validation` v1 (written when U31 is published): strict on what the frame reads: the candidate digest judged, each binding by the id that was sent with a `holds` boolean of its own, and `admissible`, a boolean. Tolerant of the rest: each finding is an object that names its contract. `not: {required: ["runId"]}`: an answer that names a run is not a check. An answer for another digest is never used (H4). `workbench/composition` v1 `check`: `required` its provenance; every list bounded |
| **CC6** | **No conversion is invented.** When a binding does not hold, the canvas shows the estate's reason and only the remedies the estate names. Applying one is an ordinary edit by the person. The workbench never places a card, coerces a contract or rewrites a binding on its own | The source, 2: "it must not silently invent a conversion" | The view data: a remedy `required` the finding it came from. `workbench/composition-revision` v1: `by` is an `enum` (edit, remedy, proposal), and a remedy or a proposal `required` its reference: the finding, or the turn and its part (`if`/`then`). Ring 0 structure: only a post changes a candidate |
| **CC7** | **Play runs nothing.** Three simulations, three controls. A walkthrough and a replay are reads. A fixture test is a run, admitted only by its approval card. Moving, connecting, checking, playing and replaying admit nothing | The source, 4; X2; invariant F | The view data: a simulation's `kind` is an `enum` of three, and each kind `required` its own basis (`if`/`then`). The walkthrough and the replay are GET routes. `policy/workbench` `actions`: the fixture test's capability `const`, its approval `const` `card`. The crawl's X2 assertion extends to every composer route (section 10) |
| **CC8** | **A projection claims nothing happened.** A walkthrough frame shows no outcome, duration, cost or provider's answer. The order it plays is the estate's projection; the website derives no order of execution from the bindings | The source, 4: "no outcome is claimed to have occurred"; WD3 | `external/sfx-api/projection` v1 and the view data's walkthrough step: closed, with members for the step's order, the cards it involves and its declared kind; none for an outcome, a duration or a cost. The frame draws "projected" itself (3.4). Ring 0 structure: the geometry module's ranks arrange the layout and feed nothing else |
| **CC9** | **Inference proposes; the person applies.** An OV3 answer changes a canvas only when it is an outcome naming the proposal contract the policy pins, valid against the website's contract for it, made for the candidate as it stands, and applied by the person's own post, layout apart from meaning. A proposal is drawn as a proposal and names its author. Applying one is an ordinary edit: findings go stale and the estate checks again. An explanation is shown beside the estate's finding, never in its place | The source, 5 | `policy/workbench` v5 `compose.proposal`: the contract id `const`. Until the estate declares an outcome contract OV3 routes to (U34) it is the website's own, `composition-change-proposal.v1`, which the composed objective names to OV3 (`content/workbench-compose` v3 `ask.format`); then it is the estate's, a schema change. `workbench/composition-proposal` v1: closed; `required` the candidate digest it was made for; at least one operation. `workbench/input/compose-apply` v1: the turn and a `part` (`enum`: layout, meaning), and no member for an operation's content: the server applies what the kept answer says, never what the post says. W1 is unchanged: every OV3 run is approved first |
| **CC10** | **Promotion is a governed change.** A candidate becomes an assembly's revision only through the estate's change lifecycle: a declared action proposed from the review, approved on its card, flown and closed by the estate. The proposal carries the candidate's digest and the digest of a current check | The source, 5 and 7; the GCP plan 6.8 and 6.10 | `policy/workbench` `actions`: the capability `const`, the approval `const` `card`. `workbench/input/compose-propose` v1: closed, `intent` `const`, the act from the generated action ids; no member for a state. The act's body contract `required` both digests. Ring 0 structure: the service refuses to propose while any finding is missing or stale |
| **CC11** | **An admitted assembly is read, never edited.** Its canvas has no edit. Changing it starts a composition derived from that revision, and what differs is listed by identity: cards and bindings added, removed or re-pinned. The list judges nothing | The source, 5; X6 | No input contract names an assembly as an edit's target; `compose-derive` starts a composition from one. `external/sfx-api/assembly` v1: strict on its id, revision and digest. `workbench/composition` v1 `basis`: the assembly, revision and digest as read, with whose read and when. The store's registry gains no assemblies collection |
| **CC12** | **Private to the person.** A composition is stored under its owner's principal. Another person's answers 404. Its conversation, its checks and its replays are its owner's; a replay uses only the viewer's own finished turn | W6, X7 | Ring 0 structure: the key's prefix comes from the session, never the request, and a document whose principal differs from its key is never returned. The crawl's W6 assertion extends |
| **CC13** | **Truthful absence and drift.** Not declared, not published, unchecked, stale, unavailable, no longer declared and a newer revision are each a drawn state: never a blank, never a healthy default. A capability that left the catalog stays on the canvas, and only the person removes it | X8, V5 | The view data: every optional block has a `state` `enum` carrying the absences of 6.4, and content members are allowed only in the `ok` state. A card's `declaration.state` is an `enum`. Ring 0 structure: no read removes a card |
| **CC14** | **Words are declarations.** Every word about a capability, a port, a contract, a finding or a step is data from a read or a kept answer. No module names a capability, a contract, a finding's code or a contract role | X1, V2, GD4 | The view data requires each label in data. `content/workbench-compose` v1 refuses a string shaped like a capability id or a contract id (X1's and V1's patterns). The contract roles that are inputs and products are `policy/workbench` `compose.roles` (4.5) |
| **CC15** | **Bounded, and silent in logs.** Compositions per person, cards, bindings, kept revisions, findings kept, the search text, the canvas's extent and a check's time are bounded by policy. A log line names composition, card and binding ids and dispositions, never a title, an instruction, a search text, a finding's words or a proposal's content | W7, X4, W9, X9 | `policy/workbench` `compose`: every bound with a range; `maxItems` and `maxLength` in the stored composition. `observed/log-record`, its next version, refuses those fields |
| **CC16** | **Server-rendered and inert.** The canvas is SVG the server renders through the escaping templates. Every edit is a form post that works without a script. The script moves only what the server rendered and submits those forms. No inline style, no markup built from strings, no library | `policy/http`; H2; the workbench's "everything works without this script" | `policy/http` is unchanged: the site-wide CSP holds on every composer response. `contracts/ui/workbench-compose-hooks.json`: the script uses exactly the declared hooks and sets only the declared attributes. `observed/rendered-classes`: every class the canvas renders is styled or a declared hook. G2 covers every page the server can render |

### 4.3 Facts are variability

Compositions, cards, bindings, findings and proposals record what a person made and what the estate said. The five rules of architecture.md's "Facts are variability" apply to them:

1. **Every fact collection is 0..n.** No contract puts `minItems: 1` on a person's compositions, a candidate's cards or bindings, a check's findings, a finding's remedies, the catalog's rows or the admitted assemblies. Each empty state is data in the copy file, and the page renders it generically. An empty composition is a composition; "no assemblies admitted" is a state of the world.
2. **Status and provenance are contracted fields from shared definitions,** rendered generically: a declaration as read (its digest and when), who read a kept check and when (the existing `capturedBy`), the candidate digest a finding or a proposal was made for, and the absence states. A capability gaining a revision or a binding losing its finding is a field in an answer, never an edit to a page.
3. **Removing content never removes capability.** With no validation, no projection, no proposal contract and no assembly read, which is today, every panel, route, view and contract still stands and says "not published". A capability that left the catalog keeps its card.
4. **Generated lists handle the empty set.** The generated action ids accept nothing today, and gain each act as its capability is declared. The simulations offered follow from them.
5. **Non-empty is for composition only.** A binding must have both ends, and a proposal at least one operation: without them the object means nothing. A candidate with no cards is meaningful, so it is 0..n.

A provider's name is a fact too, and so is a catalog section: each is an identifier as answered, never an `enum` in the website. The three kinds of simulation are meaning, and stay a closed list. A card is always a capability: `kind` is `const`, so a new kind of thing on the canvas is a version and a review, which is how the estate's vocabulary stays the only one (CD3).

### 4.4 What each change takes

The test of the boundaries: a change in the first group must never need code or a contract version. If one does, the boundary is in the wrong place.

| Change | Takes |
|---|---|
| A new capability in the estate, or a new revision of one | Nothing. It is in the next catalog read; a card pinned to the earlier revision says so |
| A new composition, card or binding | The person's edit. Stored content: no commit, no deploy |
| A new code in a finding, a new remedy, a new kind of step in a projection | The estate's answer, and a label and tone in the record's view. No website change (3.4) |
| How a finding, an explanation or a fixture result looks | Its outcome view, on the Views tab |
| A new provider behind a capability | The estate's declaration. No website change |
| A new catalog section | Nothing: sections are what the catalog answers (CD14) |
| The frame's words, an empty state, the template that composes an ask | `src/content/workbench-compose.json` |
| A bound or an interval; which contract roles are inputs and products | `src/policy/workbench.json`, within its contract's range |
| An admitted assembly, or a new revision of one | The estate's change lifecycle. No website change |
| *Deliberately harder:* a new kind of edit | An input contract, the code that applies it, and a review |
| *Deliberately harder:* a new simulation, or any capability the workbench may admit | A `policy/workbench` schema version, and a review (CC7) |
| *Deliberately harder:* another outcome contract that may change a canvas | A `policy/workbench` schema version, and a review (CC9) |
| *Deliberately harder:* a new kind of thing on the canvas | A `workbench/composition` version, and a review (4.3) |
| *Deliberately harder:* a new viewpoint or a new primitive | Code, a contract and a review (V3) |

### 4.5 Statements this plan changes

| Stated today | Where | Becomes | By | Carried by |
|---|---|---|---|---|
| The rail's destinations are a new objective, projects, capability groups, the OV3 network and archived | workbench.md, "The interface" | Compose joins them | CD1 | `content/workbench` v4 (a closed copy contract: the rail's and the sidebar's Compose); the rail is drawn from the copy, so `workbench/view`'s `nav` needed nothing |
| The catalog contract is strict on a row's capability id and namespace, and tolerates the other members "since no reading uses them" | `external/sfx-api/circuits` v1 | It types the members the catalog panel shows (the name, the promise, the definition digest, the scenario count, whether the circuit is available), each optional. A row without a name shows its id (X8) | CD14 | `external/sfx-api/circuits` v2. Every answer v1 accepted that carries those members with the types the API's sources record stays valid; EV4 confirms on a real answer |
| The catalog is read for an editor's reading, the network page and the home; a capability's details for a declared service | architecture.md 7.2, SideFX API (estate) and (declarations) | Also in the Capability Composer: the catalog when its panel opens or searches; the details when a card is placed, inspected or re-pinned. With the person's own bearer, reused for that person only within the existing cache intervals, never on a public page (H6) | CC3 | No policy version: the operations are unchanged |
| The scenario read is made by the P0.2 evidence script | architecture.md 7.2; `policy/sfx-api` `readCircuitScenario`'s `$comment` | Also by the workbench when a person expands a card, with their own bearer | 3.5 | The `$comment` reworded (an annotation, so no version). `external/sfx-api/scenario` v2 only if the canvas reads a member v1 leaves untyped (EV3) |
| Every estate operation but sign-in, sign-out and the admission is a `const` GET | `policy/sfx-api` v4; X2's "carried by" | Two more POSTs join, each only when published: a check and a projection of a candidate. Neither is to `/runs`, neither creates a run, and neither is ever retried. X2 holds as written: only an approving post admits | CD6 | The next version of `policy/sfx-api`: method and path `const`, `retry` `const false`, each with its own response bound and timeout; the body checked against `external/sfx-api/candidate` before it leaves |
| An objective is typed, or composed from a declared service's template and its one input | workbench.md, "A turn's life", step 1 | Also composed from a composition: the frame's template, the person's instruction and the candidate, whole. The approval card shows exactly that text (W1) | CD8, CD9 | `workbench/input/compose-ask` v1; `content/workbench-compose` v1 (the template names each placeholder exactly once, by `pattern`) |
| A conversation started from a program board keeps its unit | workbench.md, "Conversations and projects" | One started from a composition keeps the composition; a turn keeps the candidate digest it was composed from. Each new member optional, nothing narrowed (X10) | CD8 | `workbench/conversation` v4, its new members from `workbench/compose-defs` v1 (`workbench/journey` stays v1, section 13) |
| An approval answers 303 to its conversation | workbench.md, "Routes" | To the composition, when the conversation records one. The target is derived from the stored conversation, never from the request | CD8 | `query/workbench` v4 (the notices) |
| The declared actions are a closed map, none declared yet; the GCP plan's 6.8 lists five | architecture.md 3; the GCP plan 6.8 | The map also names the composer's acts (7.6), each capability `const`, each added in the policy version that ships with its declared capability | CD7, CD10 | `policy/workbench` v4 and later |
| An outcome's contract id meets code in one place, the views store's lookup | V2 | One more: the contract that makes an answer a proposal is named in policy, `const`, as the OV3 entry is. No module names it | CC9 | `policy/workbench` `compose.proposal` |
| The client scripts are `site.js`, `workbench.js`, `workbench-door.js` and `workbench-views.js`, and the workbench's sets classes and CSSOM custom properties only | `ui/hooks` v3 (a closed `script` list); `public/js/workbench.js` | `public/js/workbench-compose.js` joins. It also sets declared SVG geometry attributes on elements the server rendered. It builds no markup and sets no inline style | CC16 | `ui/hooks` v4; `contracts/ui/workbench-compose-hooks.json` |
| Which contract role is an input is a literal in code (`contract_role === 'INPUT'`) | `src/server/workbench/declarations.js` | It is policy data: the roles that are inputs and the roles that are products. A role in neither list is shown as a declared contract of the card, not as a port (V5). The literal moves there in the same change, so this plan adds none | CC14 | `policy/workbench` v4: `compose.roles` |
| The workbench's stored collections are conversations, inspections, views and view revisions | `src/store/content/documents.js` | Compositions and their revisions join | CD2 | `workbench/composition` v1, `workbench/composition-revision` v1 |

**Kept on purpose:**
- **Admission.** Only an explicit post admits, once, and the client never retries it (W1, W2). An instruction to OV3 is an objective like any other: approved first. Nothing on the canvas shortens that.
- **No new role** (CD10), and nothing public: no route, page, header or cookie (H6, H11, W8, G13).
- **The browser never talks to the API** (H2). No socket, no stream to the page, no client-side graph library, no bundler.
- **The site-wide CSP.** No new response class; the canvas needs none (CC16).
- **No runtime dependency.** Validators are generated; the image still has no `node_modules`.
- **A finished turn is never rewritten** (W5, X6). Applying a proposal changes the composition; the turn that carried it stays as it was read.
- **State answers carry no content** (GD9). The composer adds no state answer: a turn in its panel is polled through its conversation's.
- **No new follower.** A fixture test is followed as any run is, and the bearer is held no longer than today (X11).
- **Stored compositions stay readable.** `workbench/composition` changes only additively, or with a declared migration on read, as conversations do (X10).
- **Capability groups** stay the page they are (CD15).
- **The deployment.** It gains no step and no check. The two collections are key prefixes in the content store that exists ([deploy.md](deploy.md#what-changes-the-deployment)).
- **No dependency on another repository.** Names and shapes come from published reads and the installed CLI.

## 5. Design choices

Each follows from the source, an invariant, the architecture or what is built, so none is left for the owner to decide. The design pass and the build work from them as written.

| Id | Choice | Settled by |
|---|---|---|
| CD1 | **The Capability Composer is a destination of the signed-in workbench,** at `/admin/workbench/compose`, for the `workbench` role | The source (2): "a new workbench mode alongside your existing conversation and network experiences". WD1 and H11: the session surface is the admin URL space |
| CD2 | **A composition is the person's stored content; an assembly is the estate's.** The website keeps the first, in a contract shaped so the estate could adopt it, and never the second | The source's own line between a candidate that is retained and an assembly that is admitted (7), and its note that drafts are unadmitted planning documents (6). W6. VD1 is the precedent: views live in the website's store now and with the estate later |
| CD3 | **The estate's vocabulary and no other.** Capability, capability circuit, circuit assembly, binding, scenario, outcome. No gateway, lane, trigger or connector kind of the website's own. Running side by side and converging are shapes the bindings make, not things placed | The source (1): "We shouldn't create another graph vocabulary" |
| CD4 | **The first slice is the source's five steps on three declared capabilities.** The website builds discover, compose and preserve on today's published reads, and evidence replay on what turns already keep. What needs the estate says "not published" until it is | The source (7); X8; section 2.3 |
| CD5 | **The canvas is server-rendered SVG, every edit is a form post, and drag-and-drop is an enhancement.** A drag submits the same form its menu does | The site's CSP (no inline style or script, pinned in `policy/http`); H2; "everything works without this script" (workbench.md); no runtime dependency (architecture.md 7.5). A dragging movement needs a pointer-free alternative in any case |
| CD6 | **The estate is asked on each change of meaning, when it publishes the check as effect-free.** The edit is saved first; a check that fails leaves the bindings unchecked and says so. If first evidence shows only a capability can answer, the check is a run the person approves, and bindings stay unchecked until they do | The source (2): a connector is evaluated when it is drawn. X2. GD14 gives the contingency: the workbench never admits a run in order to read |
| CD7 | **Three simulations, three controls, three evidence bases,** each named on every frame it draws | The source (4): "rather than have one ambiguous Play button" |
| CD8 | **OV3 works through the composition's own conversation.** Each instruction is an objective, approved before it runs. Its answer changes the canvas only as a contracted proposal, its layout part and its meaning part applied separately | W1, WD2. The source (5): "OV3 should not immediately execute that instruction"; "those are not the same action". V1 |
| CD9 | **The candidate travels inside the composed objective, whole or not at all.** One that does not fit the objective's bound is not sent, and the panel says by how much | OV3's input takes an objective; its bound is 8,000 characters and the policy's is 4,000 today. V5: nothing is silently dropped. W1: the person approves exactly that text. A candidate sent by reference waits on EV6 and U34. EV6 (2026-11-13): OV3 declares its input as `objective-pursuit-request.v1` (objective, principalId, conversationId, contractId and an open payload) and `objective-summary-route.v1`; the website admits OV3 through the front door's `agent-objective-request.v1`, as every run since 2026-11-11 has, so the candidate stays inside the composed objective until the front door passes a payload through (LC3) |
| CD10 | **Promotion is a declared action in the person's own conversation, and there is no new role.** Who may admit an assembly is the estate's authority; an approval it refuses shows as refused | The source (7): "promote it only through the admitted change lifecycle". The GCP plan's `approve-plan` (6.8, A4), which names no role. H8 |
| CD11 | **An admitted assembly opens read-only; changing it derives a composition from its revision** | The source (5): a change of meaning "must enter the governed change process". X6 |
| CD12 | **A finding, an explanation and a fixture result are outcomes drawn through their views.** The frame draws only the three facts of 3.4 | W10, V7 |
| CD13 | **Evidence replay starts from what the turn kept.** The run's own graph joins when the read answers one | W5: a past turn renders from the store. Invariant F. The graph read answers null today |
| CD14 | **Catalog sections are what the estate answers:** the namespace today, its classification when published. The website holds no taxonomy. Finding by meaning is OV3's work, as an approved objective; the panel's search is a plain filter over what the catalog answered | X1, GD4. The source's four section names are an illustration. The estate's semantic search is a capability, so each use is a run (GD14) |
| CD15 | **Capability groups are not this.** The page stays "coming soon", and a composition is not a group | The request is the composer. Nothing in it asks for groups |
| CD16 | **The words of 6.6.** "Composer" alone stays the objective's text box | Section 2.2: the name is taken, in code, copy and contracts |
| CD17 | **A viewpoint changes what is drawn, never the candidate.** Capabilities and Contracts first, from today's reads. Providers, Workflow and Orchestration appear as "not published" until the estate publishes each | The source (1 and 8): "The same assembly. Different viewpoints" |
| CD18 | **A composition is managed like any document of the person's:** rename, duplicate, delete with a confirmation, undo and redo of each edit, a restorable trail | Standard practice, and what conversations and views already do |

## 6. Design brief

The design pass produces HTML screens in `designs/capability-composer/`, in the same family as [designs/gcp-integration/](../designs/gcp-integration/index.html) and [designs/outcome-views/](../designs/outcome-views/index.html).

### 6.1 What to deliver

| File | What |
|---|---|
| `index.html` | The review page: the screens framed, the loop, the rules, the design choices, the design system (6.10) |
| `workbench.html` | The clickable prototype: one hash route per screen (the keys of 6.3), `+still` to stop motion and `+embed` to hide the prototype's own controls. Sample data, no network calls, dark only |
| `css/site.css`, `css/workbench.css`, `css/workbench-views.css` | Snapshots of the live stylesheets, each with a first line naming the commit it was taken at. The live file is the truth |
| `css/compose.css` | The new components. Every class is new and `wb-` prefixed, so a build can lift the file as it is; `gx-` marks the prototype's controls, which a build drops. An element's base style is its final state |
| `js/data.js` | Every sample record: the catalog, the declarations, the compositions (candidate and layout apart), the checks, the projection, the proposals, the runs |
| `js/core.js` | The one canvas renderer, the resolver that draws a record through its view (as `designs/outcome-views/js/outcomes.js` does), the chrome and the router |
| `js/screens/*.js` | The screens, grouped as 6.3 groups them, so they can be drawn in parallel |
| `js/art.js` | The live sprite and emblems, and the new icons: 24 px grid, 1.7 stroke, round caps and joins, `currentColor` |

The chrome repeats the live workbench's markup (the rail, the top bar, the approval card, the running card, the review panel). Designs never ship: the image carries only `src/`, `public/`, `server.js` and `package.json`. The review page is published privately for the owner's review.

**The prototype draws the canvas as the build must.** One function takes a composition and returns SVG. Positions are geometry attributes, never inline style. The prototype may move cards with a script; it may not draw what the server could not.

### 6.2 The story to tell

One composition, start to finish, with invented times, digests and findings. The capability identities are real ones from the catalogue baseline of 2026-11-11; their ports, contracts, bindings, findings and steps are invented, and the review page says so.

1. A person opens Compose and starts a composition. They search the catalog for "financial" and place `read-yahoo-financial-statements`. The card resolves: its declared name, its exact revision, its inputs and products with the contract each carries, its outcome variants.
2. They place `normalize-financial-position` and `analyze-financial-position`, and draw a connector from the statements' product to the normalizer's input. A candidate binding appears, unchecked. The estate answers: it holds.
3. They draw another, from the statements straight to the analysis. The estate answers: it does not hold, and why: the analysis takes a normalized position. It names one remedy, a capability that produces one, which is already on the canvas. Nothing is converted for them.
4. They press Play on the walkthrough. Three steps, in the order the estate projected. The banner says nothing ran.
5. They ask OV3: "Add market-price evidence beside the statements, and bring both together before the analysis." The panel shows the composed objective on its approval card. They approve; the run is followed; a proposal arrives. It has two parts. Layout: three cards move. Meaning: one capability added, two bindings added.
6. They apply the layout. Nothing else changes. They inspect the meaning: each operation, each capability resolved against the catalog. They apply it. The candidate is at a new revision; its findings are stale, then checked. One new binding does not hold.
7. They ask "Why can't these two connect?" OV3's explanation appears beside the estate's finding, marked as an explanation.
8. They fix it by hand, and approve a fixture test. The run is followed over the canvas. One card's fixture fails; the card shows it, and the result is drawn through its view under the run card.
9. They replay last week's report run over the canvas. Two of its kept steps light two cards. Four steps have no card here and are listed.
10. A capability gains a revision overnight. Its card says so. They take the new revision; the findings go stale and are checked again.
11. They open the review: every capability at its exact revision, every binding with a current finding, the candidate's digest. They propose it for admission, approve the card, and follow the change to its closure. The assembly exists, at revision 1, with its graph identity.
12. Later they change it: a composition derived from revision 1, and a list of what differs.

Variants the screens also need: the validation not published (today's truth: every binding unchecked); the catalog unavailable; a capability no longer declared; no SideFX session (a break-glass viewer: compositions open from the store, nothing can be read or asked); an answer from OV3 that is not a proposal; a proposal made for an earlier revision; an empty catalog search.

### 6.3 The screens

"Step" is one of the source's five (7). "Real with" names what a screen needs to show real data: "today" means the reads that exist, a U names an upstream request of section 11, and A1 and A4 are the GCP plan's items.

| # | Key | Screen | Step | Real with | It shows | Built (2026-11-13) |
|---|---|---|---|---|---|---|
| | | **Find and start** | | | | |
| 1 | `compositions` | Compositions | Preserve | Today; U30 for assemblies | The person's compositions, each with its title, when it was last edited, its size and its last check as read. The admitted assemblies as the estate declares them. New composition. Both empty states | Built: the list with each one's size, revision, last edit and last check as read; New, rename, duplicate, delete; the limit; both empty states. Assemblies: not published (U30) |
| 2 | `empty` | A new composition | Discover | Today | An empty canvas with the catalog open, and the two ways to begin: place a capability, or ask OV3 | Built |
| 3 | `catalog` | The catalog panel | Discover | Today; U29 for names on every row | Search across the estate; sections as the estate answers them; each row with its declared name, id, namespace, revision, scenario count and whether its circuit is available; Add to the canvas. None found, unavailable, and a SideFX sign-in needed | Built on `circuits` v2; EV4 (2026-11-13) confirmed every member on a real account, and the panel no longer shows `circuitAvailable` |
| | | **Compose** | | | | |
| 4 | `place` | A capability placed | Compose | Today | The card resolving, then resolved. Its anatomy: declared name and id, the exact revision, inputs on one side and products on the other, the contract each carries, outcome variants, scenario count | Built: resolved from the person's own catalog and details reads (CC3) |
| 5 | `inspect-capability` | The inspector, on a card | Compose | Today | Intent, promise and user story as declared; contracts by role; scenarios; outcome variants with their declared meanings; whose read, when and the digest; Take the newer revision; Remove | Built |
| 6 | `connect` | Drawing a connector | Compose | Today | From a product to an input. While dragging, every input is a target and none is pre-judged. Dropped: a candidate binding, unchecked. The same act from a menu, with no pointer | Built: from the outline and the inspector's forms, and by drag (CP5) |
| 7 | `binding-holds` | A binding that holds | Validate | U31 | The fact the frame draws; the finding through its view; whose read, when and the digest | Drawn from a kept check; no check is published (U31), so today every binding says so |
| 8 | `binding-fails` | A binding that does not hold | Validate | U31 | The estate's reason, about a contract or about authority. The remedies it names: an existing capability, a missing contract relationship. Each is a suggestion to apply. Nothing is converted | Drawn from a kept check; remedies wait on U31 (VL2) |
| 9 | `inspect-binding` | The inspector, on a binding | Validate | Today; U31 | Both ends, each with its declared contract, side by side and unjudged. The finding and its Data tab. Ask OV3 why. Remove | Built; the finding when a check is kept, else not published |
| 10 | `findings` | The candidate's findings | Validate | U31 | Everything the last check said: per binding, and about the whole. Admissible or not, as answered. When, and whose read. Stale. Check now | Built; today: no check is published |
| 11 | `expand` | A card expanded | Compose | Today | Its canonical circuit in place: Input → Event → Outcome. Deeper items as the circuit's navigation answers them, by their own kinds | Built, from the scenario read (EV3 read it on 2026-11-13) |
| 12 | `altitudes` | The altitude control | Compose | Today; U30 | Domain (not published), assembly (here), capability circuit, detailed circuits. Where you are, and the way back | Built; the domain: not published (U30) |
| 13 | `viewpoints` | One candidate, several viewpoints | Compose | Today; U37 | Capabilities and Contracts drawn; Providers, Workflow and Orchestration as not published. The candidate's digest is the same in each | Built: Capabilities and Contracts; the other three not published (U37) |
| 14 | `drift` | The estate moved | Preserve | Today | A card with a newer revision; one no longer declared; one whose declaration could not be read. The findings they make stale | Built: current, newer (Take it), no longer declared, unreadable |
| 15 | `outline` | The outline form | Compose | Today | The same composition as a list: each card, its ports, its bindings, with the forms that place, bind and remove. For phones, for no script, for a screen reader | Built |
| | | **Simulate** | | | | |
| 16 | `simulate` | Three simulations | Simulate | Today | The three side by side: what each is, its evidence basis, what it invokes, whether it needs an approval, what it waits on | Built |
| 17 | `walkthrough` | A walkthrough, at a step | Simulate | U32 | The step's cards lit; what runs side by side; where it converges. "Projected from declarations. Nothing ran." Step, play, pause, restart; the list of steps | Drawn not published (U32) |
| 18 | `fixture-approve` | Approve a fixture test | Simulate | U33, A1 | The approval card: exactly what will run, on which fixtures, at which candidate digest, as whom. The refused state | Drawn not declared (U33, A1) |
| 19 | `fixture-run` | A fixture test, followed and finished | Simulate | U33, A1 | The run followed over the canvas, card by card as its events name them. One card failed. The run card, and the result through its view | Drawn not declared (U33, A1) |
| 20 | `replay` | Evidence replay | Simulate | Today; U36 for the graph | Choose one of your finished runs. Its kept steps over the cards whose capability each names. Steps with no card, listed. "No graph was kept for this run" | Built, from what a turn kept; on a real kept run with EV7 |
| | | **Collaborate** | | | | |
| 21 | `ask` | Asking OV3 | Collaborate | Today | The panel: the instruction, the composed objective on its approval card with the candidate inside it, the run followed. A candidate too large to send | Built: composed on the server, approved in the composition's own conversation; too large refused (CD9) |
| 22 | `proposal` | A proposal on the canvas | Collaborate | Today, on the website's contract (U34 for the estate's) | Proposed changes ghosted. Two groups, layout and meaning, each with its own Apply. The author named. A proposal made for an earlier revision | Built: recognized by the contract id policy pins and validated; ghosted on the canvas and in the outline; the tray in its turn, each part with its own Apply, and Dismiss; one made for an earlier revision shown as what it was |
| 23 | `proposal-meaning` | Inspect the meaning changes | Collaborate | Today, on the website's contract (U34 for the estate's) | Each operation; each capability it names resolved against the catalog, and one that is not declared; the contracts involved. Apply, or dismiss | Built (`?inspect=proposal&turn=`): each operation; each place resolved against the person's own catalog and details reads (CC3), one not declared blocking the part; the contracts involved, listed and never compared |
| 24 | `applied` | After applying | Collaborate | Today, on the website's contract (U34 for the estate's) | The candidate at its next revision; the trail entry that names the proposal; findings stale, then checked; Undo | Built: the candidate at its next revision, kept `by: proposal` with its turn and part, which the trail names; Undo in the notice; the findings stale, then checked, with U31 |
| 25 | `why` | "Why can't these two connect?" | Collaborate | Today for the answer; U31 for the finding | OV3's explanation, marked as one, beside the estate's finding | Built: OV3's answer in the inference frame; the finding beside it with U31 |
| 26 | `not-a-proposal` | An answer that is not a proposal | Collaborate | Today | An answer shown as an answer, with nothing to apply; one that names the proposal contract and violates it, named as such | Built: an answer in prose; one that names the proposal contract and does not meet it, with what it violates |
| | | **Preserve and promote** | | | | |
| 27 | `review` | Review before admission | Preserve | U31, U35 | The candidate at its digest: each capability at its exact revision, each binding with its current finding, what is unchecked or stale and why that blocks. The graph identity as answered. The layout is not part of it | Built: blocked today by unchecked bindings (U31) and proposing not declared (U35) |
| 28 | `promote-approve` | Approve the proposal for admission | Preserve | U35 (closed for imported candidates, 2026-11-15) | The approval card: the exact promotion request (candidate revision and digest, imported source, target identity, proof cases), as whom. The refused state: a candidate changed since preparation | Built for an imported candidate: [Import and promotion](#import-and-promotion-2026-11-15) |
| 29 | `promotion` | The change, followed | Preserve | U35 (closed for imported candidates) | The promotion run followed in the conversation; its answer (status, mapping, proof cases, declared change, installed declaration) drawn on the review page | Built for an imported candidate: [Import and promotion](#import-and-promotion-2026-11-15) |
| 30 | `assembly` | An admitted assembly | Preserve | U30 | A read-only canvas; its revision, digest and graph identity; the compositions derived from it; Change it | Drawn not published (U30) |
| 31 | `difference` | What differs | Preserve | U30 | A composition against the assembly revision it derives from: cards and bindings added, removed, re-pinned. A list by identity, with no verdict | Not published (U30) |
| | | **States** | | | | |
| 32 | `states` | Every state, named | — | — | Each state of 3.4 and each absence of 6.4, on a card, a binding, a panel and a banner | Every state reached by the crawl (posts, seeded documents, fixtures through the real views) |

### 6.4 States every screen draws

Each of these is a screen state in its own right, never a blank and never a healthy-looking default (CC13, X8).

| State | Says |
|---|---|
| Not declared | The estate declares no capability for this. Today's truth for the fixture test and the promotion (a proposal works through the website's own outcome contract until U34: CB2) |
| Not published | The estate holds it, and no read gives it to this consumer yet. Today's truth for the check, the projection and every assembly |
| Unchecked | A binding or a candidate the estate has not judged as it stands |
| Stale | A finding or a proposal made for an earlier revision of the candidate. Shown as what it was, never as current |
| Unavailable | The read failed just now. What was last read is shown as last read |
| As read | Whose read it is and when, for anything kept |
| Newer revision | The estate declares a later revision than the card pins |
| No longer declared | The catalog does not list the card's capability any more |
| None | Read, and there is nothing: no compositions, no rows, no findings, no remedies, no runs to replay |
| Projected | Nothing ran |
| Proposed | OV3's suggestion, not yet the person's |
| Uncertain | An admission or a step whose effect is not established |
| Refused | An approval the estate did not accept, with its code |
| Sign-in needed | No SideFX session to read or run as |

### 6.5 Rules the design holds

- **Nothing on the canvas runs.** No control on a card, a binding or the canvas starts anything. Whatever runs is offered as an act, and an act ends at an approval card that names exactly what runs and as whom (CC1, CC7).
- **A line is a claim.** A connector with no current finding looks unchecked. Only a finding that holds earns the positive tone, and unchecked is never drawn as a lighter kind of valid (CC4).
- **The frame owns three facts.** Checked and holds, current, and the kind of a simulation are drawn by the page and look the same on every screen. No view can restyle them (3.4).
- **Meaning and layout are told apart.** Wherever a change is listed (a proposal, a trail, a difference), the two are separate groups with separate controls (CC2).
- **Authority and inference are told apart.** The estate's finding and OV3's explanation never share a frame, a tone or a mark. What OV3 drafted names OV3 (CC9).
- **Three simulations never look alike.** Each has its own control and its own banner, present on every frame (CC7). A walkthrough frame has no positive or negative tone at all: nothing happened (CC8).
- **No pre-judging.** While a connector is dragged, no input is highlighted as compatible or dimmed as not. The two contracts are shown; the eye may compare them, and the page does not (CC4).
- **No estimate.** No time remaining, no cost, no percentage of progress, no score for a composition (WD3).
- **Evidence is one step away.** Every fact shows where it came from: a declaration's digest, a read's time and reader, a run. Every record has its Data tab.
- **The words about a capability, a contract, a finding or a step are data.** In the prototype they come from the sample records and their views, never from a screen's code (CC14).
- **Frame and data are told apart.** On every screen it is possible to say which part is the workbench's frame, which is a declaration as read, which is a record drawn through its view, and which is an absence the page states.
- **Empty is designed.** Every list and the canvas itself have their empty states, as data (4.3).
- **Everything has a pointer-free way.** Place, move, connect, select and remove each work from the keyboard and from a menu (CD5).
- **Motion means something is being played or followed.** Still when finished, and stepwise under reduced motion.
- **The sample is labeled** on the review page and wherever a figure could be read as real.

### 6.6 Words

| Word | Means | Never |
|---|---|---|
| **Capability Composer** | The surface. "Compose" on the rail | "Composer" alone: that is the objective's text box. "Workflow builder", "designer" |
| **Composition** | A person's candidate and its layout | "Workflow", "pipeline", "assembly" |
| **Assembly** | The estate's, admitted, at a revision | A composition |
| **Card** | A capability placed on the canvas | "Node", "block", "step" |
| **Input, product** | What a capability takes and produces, by its declared contracts | "Port" in copy; "socket", "pin" |
| **Connector** | The line as drawn | |
| **Binding** | The claim the line makes: a product offered to an input | "Edge", "link", "wire" |
| **Holds** | The estate's answer about a binding | "Valid", "OK", "compatible" as the page's own judgement |
| **Finding** | What the estate answered about a candidate | "Error", "warning" as the page's own words |
| **Remedy** | What a finding names that would make a binding hold | "Fix", "auto-fix", "conversion" |
| **Check** | Asking the estate about the candidate as it stands | "Validate" as something the page does |
| **Walkthrough** | The projection, played | "Run", "preview run", "dry run" |
| **Fixture test** | A run on declared fixtures | "Simulation" alone, "test run" |
| **Evidence replay** | A retained run's evidence, played | "Rerun" |
| **Proposal** | OV3's suggested changes | "Suggestion applied", "auto-arrange" for a change of meaning |
| **Explanation** | OV3's account | "Finding" |
| **Propose for admission** | Starting the governed change | "Publish", "deploy", "save to the estate" |
| **Viewpoint** | What is drawn of one candidate | "Mode" |
| **Altitude** | How far in | "Zoom level": zoom is only size |

The workbench's words stand: objective, conversation, workplan, declared service, kept (WD4, GD8).

### 6.7 The page

The canvas takes most of the screen (the source, 2). The workbench's rail stays; its sidebar folds while a composition is open, as it does beside the review panel.

| Region | Holds | Behavior |
|---|---|---|
| Top bar | The breadcrumb (Compose, then the title), the composition's menu (rename, duplicate, delete), the OV3 pill | The workbench's own |
| Status strip | Draft, or the assembly revision it derives from. The candidate's revision and short digest. The last check: when, whose read, and whether it is for the candidate as it stands. How many cards have moved under it | The frame's facts. Always visible |
| Mode | Compose, Simulate, Review | Links. Each is a URL |
| Catalog panel | Search, sections, rows | Collapsible. Left of the canvas |
| Canvas | Cards and connectors. A toolbar: zoom, fit, arrange, viewpoint, altitude, undo and redo, the outline form | Pan and zoom. A card or a binding selected is a URL, so the inspector works without a script |
| Inspector | The selected card, the selected binding, or the candidate's findings | Collapsible. Right of the canvas |
| OV3 panel | The composition's conversation: the instruction box, the approval card, the running card, the answer or the proposal, each as the conversation page renders it | Resizable. Its instruction box is labeled "Ask OV3" |

Panel widths, which panels are open, and pan and zoom are a viewer's conveniences: kept in their browser, never in the composition. On a phone the canvas gives way to the outline form, and each panel is a sheet.

### 6.8 Navigation and the expected behavior

- **Rail:** Compose, beside projects and the OV3 network.
- **Breadcrumb:** Compose, then the composition's title; for an assembly, its name as answered and its revision.
- **Command palette:** new composition, the open composition's Check, Walkthrough and Review, the latest composition.
- **From a card:** to its capability's circuit (expand), and to the declared service that offers it, when one does.
- **From a finished turn** that ran a capability on the canvas: Replay over this composition.
- **From the panel:** the full conversation. From the conversation: back to its composition.
- **Keyboard:** focus moves card to card along the bindings with the arrow keys; Enter opens the inspector; a move mode nudges the focused card with the arrows and ends on Enter or Esc; connect starts from the focused product and picks its target from a list; Delete removes with Undo; Ctrl+Z and Ctrl+Shift+Z undo and redo; the walkthrough steps with the arrows; Esc closes a panel or cancels a drag.
- **Touch:** drag to move, a long press for a card's menu, and connect from the menu.
- **Phones:** the outline form; panels as sheets; the tab bar of a simulation scrolls.
- **Without scripts:** every edit is a form on the outline or in a menu; the walkthrough's steps are links; Check is a button.
- **Screen readers:** the outline is the canvas's accessible form, and the SVG names itself and points to it.

### 6.9 Components

Use what exists first: the approval card, the running card with its steps and kept rows, the result tile, the review panel, the network's tab bar and cards, the toasts with Undo, the menus, and the thirteen outcome primitives (`headline`, `figure`, `status`, `facts`, `score`, `table`, `list`, `callout`, `document`, `evidence`, `markdown`, `section`, `nested`) with their four tones.

New, and the frame's own (none is an outcome primitive):

| Component | For |
|---|---|
| Card | A capability on the canvas: collapsed, expanded, selected, focused, dragged, ghosted (proposed), and each declaration state of 3.4 |
| Input and product marks | A card's ports, with the contract each carries |
| Connector | A binding in each state of 3.4; the connector being drawn; a ghosted one |
| Canvas toolbar | Zoom, fit, arrange, viewpoint, altitude, undo and redo |
| Status strip | The frame's facts about the composition |
| Simulation banner | The kind and its evidence basis, on every frame |
| Proposal tray | The two groups of a proposal, each with its Apply |
| Catalog row | A declared capability, with Add |
| Outline | The composition as a list with its forms |

Two record shapes may not compose from the thirteen primitives: a finding that relates two contracts member by member, and the difference of two candidates. For each, the design first draws the record with the existing primitives and proposes a new one only where that fails, saying what it adds (V3). The incident operations design names `relations` and `comparison` as candidates; if either is built first, the composer uses it.

No new design token is expected: the four tones carry a binding's states, and the canvas's surface uses the workbench's. If the design needs one, it names it, and it joins `designs/tokens.json` (WD5).

### 6.10 What the design decides, and the review page

The design decides the arrangement and proportions of the page of 6.7, a card's anatomy, how a binding's five states and a declaration's four are told apart without relying on color alone, how the three simulations are told apart, how a proposal's ghosted changes read against the candidate, the altitude and viewpoint controls, the outline form, the new icons, and every phone layout. It does not reopen sections 3 to 5; if a screen cannot be drawn within them, that is a finding for the decision log, not a quiet departure.

The review page's sections, in order: the screens (grouped as 6.3 groups them, each tagged with its step, what it is real with and the rules it shows); the loop; the five separations; the rings (one screen marked up as frame, declaration, record and absence, and the table of 4.4: what each change takes); the rules (CC1–CC16, each with its screens); a composition is data (one composition's JSON beside its canvas, candidate and layout apart, with a check); the three simulations; navigation; what it reads (each read marked published, not published or new); the design choices (CD1–CD18, each with what settles it); the design system; the files. It has a "Decisions for you" section only if the design finds a question nothing here settles.

### 6.11 The design is done when

- All 32 screens exist as hash routes, at desktop and phone width, and each state of 6.4 is drawn at least once.
- The story of 6.2 can be followed from screen to screen, and the same identifiers, revisions and digests appear wherever the same thing is shown.
- No control on any canvas runs anything, and every act ends at an approval card.
- Every canvas is drawn from a sample composition by the one renderer. Each sample composition, check, projection and proposal is one JSON object that satisfies the constraints of 4.2, so it can become its contract's `examples`.
- Changing a sample's layout moves cards and changes nothing else. Changing a sample finding changes a connector's state. Neither needs a change to a screen's own code: the prototype shows the boundary it asks the build to keep.
- Every finding, explanation and fixture result is drawn from sample data through a view declaration, with its Data tab.
- Each rule CC1–CC16 names at least one screen that shows it.
- Every edit the canvas offers by pointer is also shown from the keyboard and from the outline.
- The review page says, per screen, what would be real today and what waits for which item or request of sections 9 and 11.

## 7. Target design (the build)

Proposed, and corrected from the design when SD3 closes.

### 7.1 Rings

| Ring | What | Where |
|---|---|---|
| 0 | The composition store and its service: the candidate apart from the layout, conditional writes, the digest, drift, the check kept, a proposal applied, the revision trail. The pure parts: the candidate's canonical form and digest, one edit applied, one proposal operation applied, the difference of two candidates; the canvas's geometry. The estate operations, when published. The routes and their post pipeline | `src/server/workbench/compositions.js`; `src/lib/composition.js`, `src/lib/canvas-layout.js`; `src/sfx-api/assemblies.js`; `src/server/workbench/admin.js`; `src/lib/workbench-paths.js` |
| 1 | Section 8 | `contracts/` |
| 2 | The pages, the canvas's SVG renderer, the panels, the outline; the styles lifted from the design; the client script; the copy and the ask's template | `src/views/pages/workbench-compose*.js`, `src/views/workbench/compose/`, `public/css/workbench-compose.css`, `public/js/workbench-compose.js`, `src/content/workbench-compose.json` |

**Imports (G1).** `src/app.js` stays the composition root and the only importer of `src/sfx-api/`. It hands `compositions.js` the catalog, details and scenario reads and, when they are published, the check, the projection and the assembly reads: never an admission. Asking OV3 and proposing an act go through the turn lifecycle in `service.js`, which stays the only path to an admission. `src/lib/composition.js` and `src/lib/canvas-layout.js` never reach policy; their bounds are injected. Nothing under `src/sfx-api/` imports policy.

### 7.2 Routes

All under `/admin/workbench`, behind the admin gate with role `workbench`, built by `src/lib/workbench-paths.js`. Nothing public changes.

| Path | Methods | What |
|---|---|---|
| `/compose` | GET, POST | The person's compositions, and the admitted assemblies when a read publishes them. POST `new` starts a composition (303 to it) |
| `/compose/{compositionId}` | GET, POST | The Capability Composer. The query selects what is shown: the catalog's search and section, the selected card or binding, the viewpoint, the outline form. POST: the edits of 7.5 |
| `/compose/{compositionId}/simulate` | GET | The walkthrough at a step, or a replay of one of the viewer's finished turns. Reads; nothing is admitted |
| `/compose/{compositionId}/review` | GET | Review before admission |
| `/compose/assemblies/{assemblyId}` | GET, POST | An admitted assembly, read-only. POST `derive` starts a composition from its revision. Answers "not published" until U30 |
| `/c/{id}` (exists) | GET, POST | The composition's conversation: an ask or an act is approved by the existing `approve` intent, and the answer returns to the composition (4.5) |

Another person's composition and an unknown one both answer 404. A POST to a GET-only route answers 405.

### 7.3 Data

- **A composition** is stored content: collection `compositions`, contract `workbench/composition` v1, key `p<principal>.<composition id>`, validated before every write and after every read, every change a conditional write.
  - `candidate`: its `revision` and `digest`; the cards, each with an `id`, the capability as read and its ports as answered; the bindings, each with an `id` and two ends; and, when derived, its `basis`.
  - `layout`: its own `revision`; a position per card, on the grid; which cards are expanded.
  - `check`: the last answer kept about the candidate, with whose read, when, the answer's digest and the candidate digest judged; bounded.
- **A candidate's revisions** are immutable: collection `composition-revisions`, contract `workbench/composition-revision` v1, key `p<principal>.<composition id>.<revision>`, one per change of meaning, each naming what made it (CC6). Undo, redo and restore write a new revision from a kept one. The newest `compose.revisionsKept` are kept.
- **A conversation** (`workbench/conversation`, its next version) may record the composition it was started from, and a turn the candidate digest it was composed from. Each new member is optional and nothing is narrowed (X10).
- **An assembly** is never stored. It is read with the viewer's own bearer and reused for that person within a cache interval.
- **Bounds** (`policy/workbench` `compose`, each with a range): compositions per person, cards and bindings per candidate, revisions kept, findings kept and the characters of each, the search text, the catalog rows shown, a walkthrough's steps, the canvas's extent and its grid, the form body, a check's timeout and how long its answer is reused. The values are settled with the design (the canvas's extent) and the first evidence (the check's time).

### 7.4 What it reads

| Read | For | Until it exists |
|---|---|---|
| The catalog (exists) | Screens 1 to 3; resolving a card | |
| A capability's details (exists) | Screens 4, 5, 11, 14 | |
| A capability's circuit (exists; not yet read by the workbench) | Screens 11 and 12 | |
| What a finished turn kept (the store) | Screen 20 | |
| A check of a candidate (U31) | Screens 7 to 10, 27 | Every binding is unchecked, and the panel says no check is published to this consumer |
| A projection of a candidate (U32) | Screen 17 | The walkthrough says the same |
| Assemblies, and one assembly (U30) | Screens 1, 12, 30, 31 | The same. A composition has no basis |
| A run's graph (exists; answers null) | Screen 20 | The replay says no graph was kept, and shows the kept steps |

Each new operation joins `policy/sfx-api` only when sfx-api publishes it, with the person's own bearer, its own response bound and its own timeout. A read's contract is strict only on what the frame reads; the records inside an answer go to their views as answered (section 8).

### 7.5 The edits

Each is a post with its own input contract `workbench/input/compose-<intent>` v1, through the editor's pipeline: same-origin, content type, body limit, a signed token bound to the viewer, the input contract, then the service. A refusal is 403, 415, 413 or 400 and changes nothing. A change answers 303 with a notice; a stale write answers the conflict notice and applies nothing.

| Kind | Intents | Changes |
|---|---|---|
| Meaning | `place`, `bind`, `unbind`, `remove`, `repin`, `apply` (a proposal's meaning part, or a remedy), `undo`, `redo`, `restore` | The candidate: a new revision and digest. The kept check becomes stale. Under CD6 the estate is then asked |
| Layout | `move`, `arrange`, `expand`, `apply` (a proposal's layout part) | The layout only |
| The document | `new`, `rename`, `duplicate`, `delete`, `derive` | The composition itself |
| Asking the estate | `check` | Nothing in the candidate. The answer is kept as the check |
| Asking OV3 | `ask` | A turn in the composition's conversation, waiting for approval. It admits nothing |
| An act | `propose` | A turn for one declared action, waiting for approval. It admits nothing |

### 7.6 Acts

They join `policy/workbench` `actions` under the GCP plan's rule (6.8): a closed map, each capability `const`, each added in the version that ships with its declared capability, each with its body contract mirrored from the declared input. All wait for the actions engine (A1).

| Act | Capability | Approval |
|---|---|---|
| A fixture test | The estate's, when declared (U33) | Card: the candidate digest, the fixtures, as whom |
| Propose for admission | The estate's, when declared (U35) | Card: the candidate digest and the check's digest |
| Approve the plan | `approve-flight-plan` (the GCP plan's `approve-plan`, A4) | Card: the plan's digest and the person's statement |
| A check, under CD6's contingency only | The estate's, if only a capability can answer | Card |

Asking OV3 is not an act of this table: it is an objective, admitted as OV3 with the composed text verbatim, as every objective is.

### 7.7 The canvas

- **Rendered on the server.** One renderer takes a composition's view data and returns SVG through the escaping templates. A card is a group at its position; a connector is a path between two ports; geometry is attributes. Every label the estate supplied is escaped text.
- **One element for each thing the script moves.** The connector being drawn and the ghost of a card being dragged are rendered by the server, hidden; the script shows and moves them. So the script builds no markup.
- **The script only enhances.** It drags a card and submits that card's move form; drags a catalog row and submits that row's place form with where it was dropped; draws a connector and submits the bind form; pans and zooms; runs the keyboard of 6.8; plays a walkthrough's steps; and after an edit fetches the page and swaps in the canvas as the server rendered it, so the canvas has one renderer. It uses exactly the hooks its hooks file declares.
- **An edit that fails says so.** The card returns to where the server says it is.

## 8. Contracts

Every boundary this plan opens, with the contract that governs it, what the schema pins and how it is enforced, in the form of architecture.md's catalog (7.2). "Next" meant the version after the one live at `d8568fc`; the build took the version after main's at `134c331`, given here (corrected 2026-11-13, section 13). The incident operations plan claims some of the same numbers, and whichever lands second takes the one after. Each contract is registered in `contracts/manifest.json` and in its boundary of `contracts/boundaries.json`, and `compat.mjs` gates every version.

| Boundary | Contracts | What the schema pins | Enforced by |
|---|---|---|---|
| **Inputs** ||||
| Workbench input | `workbench/input/compose-*` v1, one per intent of 7.5 | Each closed, `intent` `const`. CC2: a layout post has no member for meaning, and the reverse. CC3: placing names a capability and a position only. CC9: applying names a turn and a part. CC10: proposing names an act from the generated action ids. Read only after the same-origin check, the content-type and body limits and a signed token bound to the viewer | runtime-validator, observed |
| Query parameters | `query/workbench` v4 | The search text (bounded, and a `pattern` of the characters an id or a name uses), the section, the selected card or binding, the viewpoint, the outline form, the simulation's kind, step and turn, and the new notices | runtime-validator, observed |
| **Policy** ||||
| Workbench policy | `policy/workbench` v4 and later | CC15: `compose`, every bound with a range. CC14: `compose.roles`. CC9 (v5): `compose.proposal`, the contract id `const` (the website's own until U34), and `compose.proposalsKept`. CC7, CC10: each act's capability, namespace, input contract and approval `const` | runtime-data, manifest-source, editor-bundle |
| SideFX API policy | `policy/sfx-api` next (v5), when the check and the projection are published | The check and the projection: method and path `const`, `retry` `const false`, each with its response bound and timeout. The assembly reads: `const` GETs. `admitRun` unchanged | runtime-data, manifest-source, editor-bundle |
| **Outputs we produce** ||||
| Rendered pages | `page-context` v11; `workbench/compose-view` v1, composed of one part per region (`workbench/compose/catalog`, `canvas`, `edits`, `simulate`, `ask` v1); `workbench/view` v4 (the conversation's link back) and `workbench/views-page` v3 (its reference to the view) | CC4, CC7, CC8, CC13, as 4.2 states them. Every optional block has its `state` (6.4), and every word about a capability, a contract, a finding or a step arrives as data (CC14) | manifest-source, observed (full crawl) |
| Logs | `observed/log-record` v6 | CC15 | observed |
| Classes and client hooks | `ui/hooks` v4, `contracts/ui/workbench-compose-hooks.json` (data), `observed/rendered-classes` | The script uses exactly the declared hooks and sets exactly the declared attributes; every class the canvas and its panels render is styled or a declared hook | manifest-source, editor-bundle, observed |
| **Storage** ||||
| Compositions | `workbench/composition` v1 (shared `workbench/compose-defs` v1) | CC1, CC2, CC3, CC4, CC5, CC11, CC15, as 4.2 states them. Cards and bindings are `x-uniqueBy` their `id`; a binding's ends and a position's card are `x-refersTo` the candidate's cards. Validated before every write and after every read (`src/store/content/documents.js` gains the collection) | runtime-validator, observed |
| Candidate revisions | `workbench/composition-revision` v1 | CC6: what made each revision, with its reference. Immutable | runtime-validator, observed |
| Conversations | `workbench/conversation` v4 (its new members from `workbench/compose-defs` v1; `workbench/journey` stays v1) | The optional members of 7.3. The new version accepts every document the earlier ones accepted, and keeps their `examples` (X10) | runtime-validator, observed |
| **External services** ||||
| SideFX API (estate) | `external/sfx-api/circuits` v2 | The members the catalog panel shows, each optional and typed (4.5) | runtime-validator, observed (no data file ships it, so not runtime-data) |
| SideFX API (declarations) | `external/sfx-api/scenario` v2, only if EV3 shows the canvas reads a member v1 leaves untyped | Strict on what the expanded card shows, tolerant of the rest | runtime-validator, observed |
| SideFX API (assemblies) | `external/sfx-api/candidate`, `validation`, `projection`, `assemblies`, `assembly` v1, each written when its operation is published | The body: closed, with no member for a position (CC2), checked before it leaves. The answers: strict on the members the frame reads (the digest judged, each binding's `holds`, `admissible`, a step's order and cards, an assembly's id, revision and digest), none of them a code; tolerant of the rest. A record inside an answer is an object that names its contract, handed to its view as answered and never validated against the record's contract here (invariant G). An answer must be about what was asked, and a violating one is unavailable, never partly used (H4) | runtime-validator, observed |
| SideFX API (acts) | `external/sfx-api/action-*` v1 for each act of 7.6 | The admission body, mirrored from the declared input contract and checked before it leaves | runtime-validator, observed |
| A proposal, from OV3's answer | `workbench/composition-proposal` v1 | CC9, CC2: closed; the candidate digest it was made for; two disjoint operation sets. An answer that names the proposal contract and violates this one is shown as not a proposal, and nothing of it is applied | runtime-validator, observed |
| **Content and design** ||||
| Site content | `content/workbench-compose` v1; `content/workbench` v4 | The frame's words, every empty state and the ask's template; a string shaped like a capability id or a contract id is refused (CC14). `content/workbench` because its rail labels and its `notices`, which must list exactly the codes of `query/workbench`, both gain members | runtime-data, editor-bundle |
| Design tokens | `design/tokens` | Unchanged; no new token is expected (6.9) | manifest-source, editor-bundle |
| **The contract system itself** ||||
| Manifest, registry | `manifest`, `boundaries` | One new boundary, the assembly operations; the others join boundaries that exist | suite, manifest-source, editor-bundle |

**Examples are part of the contract.** The design's sample compositions, checks, projections and proposals (6.11) are written so that they become these contracts' `examples`. The crawl's fixtures and the fake API's answers come from them through `exampleOf`, never typed by hand.

**A list two contracts share is declared once.** The simulation kinds, the viewpoints and the edit intents are each one definition that the query contract, the view data and the copy's fieldset refer to, as form copy covers exactly each form's fields. None is hand-copied.

## 9. Stages and items

Statuses: Not started, In progress, Done, Blocked (by what is named). W is the website's work. An item's status changes in the same commit as its work, with the evidence.

### 9.1 SD: the design

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| SD1 | The design, by section 6 | 6.11 holds; the review page is published privately | Nothing | Done 2026-11-13: designs/capability-composer/, 32 screens and 68 variants (100 routes), each clean at 1440 and 390 px (no sideways scroll, no inline style, no missing icon, no console error); the review page published privately |
| SD2 | The owner's review | A row in section 13 | SD1 | Done 2026-11-13: the owner asked for the build ("spin up multiple agents and let's get the capability composer implemented"), so the design stands as drawn |
| SD3 | This plan corrected from the design: 6.3 gains what is built and what is missing per screen; sections 5, 7 and 8 take what the design found; the bounds of 7.3 take their values; the design's samples are set aside as the contracts' `examples` | The plan and the design agree | SD2 | Done 2026-11-13, with the build: the bounds of 7.3 take the design's values (`policy/workbench` v4 `compose`); the design's story is the contracts' examples (the stored composition and its revisions, built with `src/lib/composition.js`, so every digest is its candidate's); section 8's versions and 4.5's rows corrected (section 13) |

### 9.2 EV: first evidence

Reads and records. Nothing is built on a shape that one of these could change.

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| EV1 | Read the whole catalogue (a read; it admits nothing) for anything that declares an assembly, a binding, a composition's validation, a projection, a fixture run or a change proposal | Each row of 3.7 says reuse, revise or new, with the entry's digest; the read is kept as a dated record under the catalogue baseline's contract | The owner's session | Done 2026-11-13 ([the record of 2026-11-13](records/compose-evidence-2026-11-13.json), run by the owner's CLI session): 277 of 840 entries match; each row of 3.7 says what is near and what is still new, and 2.3 is corrected |
| EV2 | What the details read says a capability takes and produces: of its 45 sets, which name ports; the contract roles as answered | 3.2's "input, product" corrected; `compose.roles` has its values | The owner's session | Done 2026-11-13: 120 contract rows of 31 capabilities, every one INPUT or OUTCOME (`compose.roles` confirmed); the scenarios set carries `scenario_id`, `scenario_name`, `is_root`, `given`, `when`, `then` (typed in `external/sfx-api/details` v2); no set names a port |
| EV3 | What the scenario read's navigation carries per kind, and what a contract's detail holds | Screen 11 corrected; `scenario` v2 written or found unneeded | The owner's session | Done 2026-11-13: 34 scenario reads, 31 AVAILABLE and 3 DECLARATION_INCOMPLETE, 1,254 navigation items of kinds binding, capability, contract, event, implementation, input, operation, platform, port, provider and more, each with a status; a contract's detail holds its JSON Schema. Screen 11 draws them by kind; `scenario` v2 is not needed |
| EV4 | What a catalog row carries on the live API, from a real account, and what "admission status" is published as | `circuits` v2's members confirmed as contract `examples` | The owner's session | Done 2026-11-13: every member the panel shows is carried, as `circuits` v2 types it (a promise may be empty). `circuitAvailable` is false on all 840 rows while the scenario read answers for them, so it is not whether a circuit can be read: the panel no longer shows it and the canvas reads the circuit regardless. No admission status is published |
| EV5 | The altitude names and "circuit assembly" as a published read or the CLI states them | 3.5 and 6.6 use published names only | The owner's session | Done 2026-11-13: only "capability circuit" is the estate's (3.5); the screens use plain words for the other altitudes |
| EV6 | What OV3's input accepts beyond an objective: a reference, an attachment | CD9 kept, or corrected with its date | The owner's session | Done 2026-11-13: see CD9 (OV3's declared input and the front door's) |
| EV7 | What a real multi-capability run keeps per step: whether each nested capability is named, and how | Screen 20's mapping corrected. This is the GCP plan's P0.2(b) record | P0.2 | Not started |

### 9.3 CP: discover, compose, preserve (steps 1, 2 and 5)

On today's published reads.

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| CP1 (W) | The foundation: the contracts of section 8 that need no upstream answer, the policy block, the two collections, the paths, the copy file, the crawl's fixtures from the contracts' `examples`. The contract-role literal moves to policy | The contract suite is green with the new boundaries registered; no role literal left in `src/server/workbench/` | SD3 | Done 2026-11-13 (`814684e`, `7a19deb`): the contracts of section 8 that wait on nothing, the `compose` policy block with `compose.roles` (the literal is gone from `src/server/workbench/`), the two collections, the routes, the copy file, the composer's crawl with the contracts' examples as its catalog; the contract suite green (363 tests). `external/sfx-api/circuits` v2 is CP3's |
| CP2 (W) | Compositions and a new one; rename, duplicate, delete | Screens 1 and 2 | CP1 | Done 2026-11-13 (`171a9c7`): screens 1 and 2 |
| CP3 (W) | The catalog panel: search, sections, rows, Add | Screen 3 on a real catalog | CP1; EV4 | Done 2026-11-13 (`171a9c7`) on the crawl's catalog, with `external/sfx-api/circuits` v2; on a real catalog with EV4 (blocked on the CLI session) |
| CP4 (W) | The canvas, server-rendered: place, move, arrange, bind, unbind, remove; the inspector; the outline; undo, redo and the trail | Screens 4 to 6, 9, 15; every binding says unchecked and why | CP1 | Done 2026-11-13 (`814684e`, `859b459`, `593bc55`): screens 4 to 6, 9 and 15; every binding says it is not checked because no check is published, and a kept check is drawn as checked or stale |
| CP5 (W) | The script: drag, connect, pan and zoom, the keyboard, the swap | Every pointer act of CP4 also from the keyboard; the hooks file matches the script | CP4 | Done 2026-11-13 (`2441213`): every pointer act also from the keyboard and the outline; the hooks file matches the script (the contract suite proves it); checked in headless Chrome at 1440, 390, a touch tablet and reduced motion (58 checks, no console error or CSP report) |
| CP6 (W) | A card expanded; the altitude control | Screens 11 and 12 | CP4; EV3, EV5 | Done 2026-11-13 (`859b459`): screens 11 and 12 from the scenario read; the altitude names stay the plan's until EV5 (blocked on the CLI session) |
| CP7 (W) | Drift: a newer revision, no longer declared, unreadable; re-pin | Screen 14 | CP4 | Done 2026-11-13 (`593bc55`): screen 14 |
| CP8 (W) | The Capabilities and Contracts viewpoints | Screen 13, the rest as not published | CP4 | Done 2026-11-13 (`859b459`): screen 13 |

### 9.4 RP: evidence replay (step 3, the part that exists)

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| RP1 (W) | The simulate page and its three kinds, two of them not published or not declared | Screen 16 | CP4 | Done 2026-11-13 (`89e50fd`): screen 16, the walkthrough not published, the fixture test not declared |
| RP2 (W) | Replay of the viewer's own finished turn from what it kept | Screen 20 on a real kept run; nothing is read from the API | RP1; EV7 | Done 2026-11-13 (`89e50fd`) on kept runs in the crawl; nothing is read from the API. On a real kept run with EV7 (P0.2) |

### 9.5 VL: validate (step 3)

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| VL1 (W) | The check: the operation, the body, the answer kept, the three states of a checked binding, stale after an edit | Screens 7, 8 and 10; an answer for another digest is not used | U31; CP4 | Blocked: U31. What it draws is built (a kept check as checked, holds, stale; review's blocks) |
| VL2 (W) | Remedies, applied as edits | Screen 8's remedy places a card or draws a binding only by the person's post | VL1 | Blocked: U31 |
| VL3 (W) | A view for each finding contract | Each finding draws through its view; a mismatch is named | VL1; the estate's finding contracts | Blocked: the estate's finding contracts. Records already draw through their published views, generically without one |

### 9.6 SM: simulate (step 3)

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| SM1 (W) | The walkthrough from the estate's projection | Screen 17 | U32; RP1 | Blocked: U32. Screen 17 draws it not published |
| SM2 (W) | The fixture test: the act, its approval, the run followed over the canvas, its result | Screens 18 and 19 | U33; the GCP plan's A1 | Blocked: U33 and A1. Screens 18 and 19 draw it not declared |

### 9.7 CB: collaborate (step 4)

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| CB1 (W) | The OV3 panel: the composition's conversation, the ask composed and approved, the answer shown | Screens 21 and 26; a candidate past the bound is not sent | CP4 | Done 2026-11-13 (`bb23676`): screens 21 and 26; a candidate past the bound is not sent; the approval returns to the composition |
| CB2 (W) | A proposal: recognized by the pinned contract, validated, ghosted, applied in two parts, refused for an earlier revision | Screens 22 to 24 | CB1 (U34 for the estate's contract) | Done 2026-11-13 (`b298a1b`), on the website's own outcome contract until U34: recognized, validated, ghosted on the canvas and in the outline, applied in two parts by the person's posts, refused for an earlier revision, dismissed; what became of each kept in the composition |
| CB3 (W) | Ask OV3 why, from a binding | Screen 25 | CB1; VL1 for the finding beside it | Done 2026-11-13 (`bb23676`) for OV3's side: "why" from a binding, answered as an explanation; the finding beside it with VL1 |

### 9.8 PM: promote (step 5)

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| PM1 (W) | Review before admission, and the proposal for admission | Screens 27 and 28 | VL1; U35; the GCP plan's A1 | Screen 27 done 2026-11-13 (`89e50fd`); proposing (screen 28) built 2026-11-15 for imported candidates (flight frontier-compose-promotion-20261115, [Import and promotion](#import-and-promotion-2026-11-15)) |
| PM2 (W) | The change, followed to its closure | Screen 29 | PM1; the GCP plan's A4 | Blocked: PM1, A4. Screen 29 draws it not declared |
| PM3 (W) | Assemblies: the list, one read-only, derive, what differs | Screens 30 and 31, and screen 1's second list | U30 | Blocked: U30. Screens 30, 31 and screen 1's second list draw it not published |

### 9.9 LC: later

| ID | Item | Trigger |
|---|---|---|
| LC1 | The Providers, Workflow and Orchestration viewpoints | The estate publishes each (U37) |
| LC2 | The domain altitude | U30's domains |
| LC3 | A candidate sent to OV3 by reference | EV6; U34 |
| LC4 | A governed sandbox exercise, as a fourth simulation | The source's later idea; the estate declares it |
| LC5 | A composition filed in a project | The owner asks |
| LC6 | Compositions kept by the estate | The estate publishes candidate storage (CD2's later stage) |
| LC7 | An assembly's layout shared between people | A second person needs to read one assembly the same way |

### 9.10 Order, and how the build splits

SD1 can start now and waits on nothing. EV1 to EV6 need only a session. CP and RP wait on the design and on no upstream answer: they are the first build. VL, SM, CB2 and PM each wait on the request named, and a website item may be built before its request is answered once its contract is written here: the fake API then serves the contract's examples, and the first real answer is the check (H4).

The build splits after CP1. With the contracts, the policy, the store and the fixtures in place, four tracks own separate files: the catalog (CP3), the canvas and its service (CP4, CP7, CP8), the script (CP5) and the simulate page (RP1, RP2). The shared JSON (the manifest, the boundary registry, the copy) is merged structurally, entry by entry.

## 10. Checks

The testing policy holds: contracts are the authority, and a new check needs the owner's approval before it is written.

**The contract suite** covers the new boundaries through the existing crawls: every page context, post, redirect's query, stored composition and revision, API answer and log line against its contract; the canvas in every state its contract allows (screen 32 is that gallery); the script against its hooks file. The crawls' existing assertions extend, as they do for each plan: X2 (no composer page, edit, check, walkthrough or replay admits a run; only the approval of an ask or an act does), W6 (another person's composition, its simulate page and its review answer 404, and another person's turn cannot be replayed), X4 (every bound of `policy/workbench` `compose` holds on what was stored).

**Guard extensions, each pending the owner's approval** (registered in [testing.md](testing.md) before it is written):

| Guard | Extension |
|---|---|
| G3 | Every composer post refuses a cross-origin post, a cross-site Referer, a post with neither Origin nor Referer, a tokenless post, a forged token and a token rendered for another viewer; nothing is stored, no run is admitted, and nothing reaches the API. A capability's name, a contract id, a finding's words and a proposal's labels that carry hostile strings render escaped and inert on the canvas, in the inspector and in the outline |
| G7 | A composition's title, an instruction, a search text, a finding's words and a proposal's content never reach a log |
| G11 | The bearer reaches the check, the projection and the assembly reads only in `Authorization`, and appears in no response or log |
| G12 | With the API unreachable, slow, answering contract violations or a non-JSON 502: every registered page returns 200, a composition renders from the store with its kept check shown as last read, and an edit is still saved |

No new guard is proposed, and no test restates a rule. Each of CC1–CC16 is a constraint in a contract, which the suite enforces generically, or Ring 0 structure (4.2). Two gaps are stated, not assumed away. Nothing checks a create-only or stale write of the content store directly: testing.md lists that guard as proposed and not approved, and the candidate's immutable revisions are one more reason for it. And nothing checks what `raw()` receives (architecture.md, section 4, item 9): the canvas renderer uses the escaping templates only, and until that guard exists the G3 extension above is what shows it.

## 11. Upstream requests

Numbered after the boot camp plan's U26–U28, which were uncommitted on 2026-11-12; if those change, these are renumbered in the same commit. The website never works around them (H1). Where the estate has no capability for one, it is authored through the estate's governed paths, never as code in this website.

| ID | Request | Of | For |
|---|---|---|---|
| U29 | The catalog read's rows, typed and documented: the declared name, the promise, the definition digest, the scenario count, whether the circuit is available, and the estate's own classification of the capability | sfx-api | CD14; screen 3 |
| U30 | Published reads, under the caller's session, of circuit assemblies: the list, and one with its capability circuits (each by id, namespace and definition digest), its typed bindings, its revision, digest and graph identity, and the domains it participates in | sfx-api, the estate | CC11; screens 1, 12, 30, 31 |
| U31 | A check of a candidate, published effect-free under the caller's session: it creates no run and changes nothing. It answers for the digest of the candidate it judged: per binding whether it holds, as a member of its own; the reason, about a contract or about authority; the remedies the estate names; and whether the whole is admissible | sfx-api, the estate | CC4, CC5, CC6; screens 7 to 10, 27 |
| U32 | A projection of a candidate, published the same way: its steps in order, what runs side by side, where it converges, and the gates it declares. It may be one operation with U31 | sfx-api, the estate | CC8; screen 17 |
| U33 | A declared capability that runs a candidate on declared fixtures in isolation, with its input and outcome contracts, and a read of the fixtures a scenario declares | The estate | CC7; screens 18, 19 |
| U34 | A declared outcome contract for a change proposal (layout operations apart from meaning operations, and the candidate digest it was made for) that OV3 routes to; and OV3's input accepting a candidate by reference. Until then the website declares the outcome contract (`workbench/composition-proposal` v1, pinned by `policy/workbench` v5) and the composed objective names it to OV3; whether OV3 answers in it is seen on its first real run | The estate | CC9; screens 22 to 24; LC3 |
| U35 | The governed change for an assembly: the capability that plans a flight from a candidate at a digest, through the existing chain, and after its closure the assembly's identity and revision | The estate | CC10; screens 27 to 29 |
| U36 | The run graph answered for runs the declared API executes | sfx-api | CD13; screen 20 |
| U37 | An assembly's other declared views: its route's sequence, its orchestration policy (waits, retries, approvals, convergence) and the provider behind each capability | sfx-api, the estate | CD17; LC1 |

Already asked, and needed here too: U10 (the offered services and providers), U11 (OV3's output carrying a structured outcome, which a proposal is), U17 (an outcome contract's schema by id), and the GCP plan's P0.2(b), P0.2(j), A1 and A4.

## 12. Keeping this plan current

- Update an item's status in the same commit as its work, with the evidence: a commit, a run identifier, a record.
- Record each decision in section 13 with its date and source, and change the rows it affects.
- When first evidence corrects a row of 2.3, 3.5, 3.7 or 7, correct it in place, with the date.
- When the design closes (SD3), give 6.3 its "built" and "still missing" columns and keep them truthful.
- When an upstream request is answered, re-check its contract against the website's copy, unblock the item, and note the first real answer.
- Register every new check in [testing.md](testing.md) before it is written.
- Push to `main` only when the owner says so; every push deploys.
- **The owner's standing gates this plan meets:** the guard extensions of section 10, and a session for EV1 to EV6. Neither holds up the design.

## 13. Decision log

| Date | Entry |
|---|---|
| 2026-11-12 | **Draft 1**, from the owner's direction "the SideFX Capability Composer" and the request for a durable plan that guides the design of the screens and reinforces the target architecture model. Written against `d8568fc`. The source's ideas are mapped onto what the workbench has (2.1, 2.2) and what the estate publishes (2.3); what the composer needs from the estate is resolved against the catalogue baseline as a first pass (3.7); the design brief names 32 screens (6.3). CD1–CD18 are recorded as choices with what settles each; no question is left for the owner before the design starts. Checked against the code the architecture describes, and four things found there shaped the plan. (1) "Composer" is already the objective's text box in code, copy and contracts, so the new surface is the Capability Composer and `compose` (CD16). (2) Which contract role is an input is a literal in `src/server/workbench/declarations.js`; the plan moves it to policy rather than add a second (CC14, 4.5). (3) The catalog contract types only a row's id and namespace, so the catalog panel needs a version of it, not only a view (4.5). (4) `policy/sfx-api` holds every estate operation but the admission to a `const` GET; a check and a projection of a candidate are POSTs that admit nothing, listed as a change rather than left implied (4.5, CD6). The site's CSP, its script rule and its no-dependency rule settle the canvas as server-rendered SVG with form posts (CD5, CC16). |
| 2026-11-13 | **The design (SD1)**, in [designs/capability-composer/](../designs/capability-composer/index.html): the 32 screens of 6.3 and 68 variants, drawn by one SVG renderer from sample records that keep candidate, layout and check apart. Within what 6.10 leaves to the design, it drew three things the brief did not spell out: during a walkthrough, a fixture test or a replay, connectors are drawn neutral, with no binding facts (a walkthrough frame carries no tone, CC8, and the other two follow it); an admitted assembly's bindings carry no fact marks, since they are no longer claims; and the Contracts viewpoint dims the cards' names and brings their contracts forward instead of labeling both ends of every connector. Sections 3 to 5 are unchanged. SD2, the owner's review, is next. |
| 2026-11-13 | **The build**, on branch `capability-composer`, pushed to main on 2026-11-13 at the owner's word (`a654669`), after the owner asked for it ("spin up multiple agents and let's get the capability composer implemented", SD2): a foundation (CP1), then five tracks in parallel (the catalog, the canvas, the edits, simulate and review, asking OV3), then the client script, each merged with every gate green. What is built is everything today's reads allow (6.3's "Built" column); every other screen draws its absence (not published, not declared), and nothing is faked. Choices the build made within the plan, each where it applies: (1) `workbench/journey` stays v1: the composer's shared definitions are a new contract, `workbench/compose-defs` v1, because a new journey `$id` would have forced a version on the twelve contracts that reference it. (2) The versions taken are the next after main's at `134c331` (the GCP integration and the outcome views had taken the numbers section 8 named): `workbench/conversation` v4, `workbench/view` v4 and `workbench/views-page` v3, `query/workbench` v4, `policy/workbench` v4, `content/workbench` v4, `page-context` v11, `ui/hooks` v4 (which also refuses `style` and `on*` attributes: CC16 as a constraint), `observed/log-record` v6, `external/sfx-api/circuits` v2. (3) A composition's id is `m` and 12 base-36 characters; its posts are `compose-<intent>` (the workbench's input bundle keys a validator by its file, and a conversation already has `move`, `rename`, `delete` and `restore`). (4) Every edit of meaning carries `at`, the candidate revision its form showed, so 7.5's stale write is exact: a form made for an earlier revision changes nothing. (5) The view data is one part per region (`workbench/compose/*`) composed by `workbench/compose-view` v1, beside `workbench/view`. (6) The right column holds one panel: the inspector while something is selected, else the OV3 panel; `?panel=` names either, and is the phone's sheet. (7) `compose.roles` holds INPUT and OUTCOME from the catalogue baseline of 2026-11-11. (8) Policy gained `compose.circuitItemsShown` and `compose.replayRunsShown`. The first evidence (EV1 to EV6) is blocked: the owner's CLI session had expired; its script and record contract are ready (`scripts/records/compose-evidence.mjs`). The guard extensions of section 10 are registered in [testing.md](testing.md), pending the owner. Two found once the script ran in a browser (`c82a221`): an edit now comes back to the view it was made in (the viewpoint, the altitude, the outline, the panel, the selection and the search, read from the page the post came from and each through `query/workbench`), and the catalog's and the OV3 panel's sheets have a close link on a phone. |
| 2026-11-13 | **Finishing the build, the OV3 panel always present, and OV3's proposals (CB2)**, at the owner's word: nothing in the plan leaves work undone, "OV3 needs to always be available for the user's request instead of hidden", and "as a user, I want to use OV3 to compose things". The finishing work, on today's reads (`f7503df`, `0ffb393`): the command palette's entries and `GET /compose/latest`; Undo in a change of meaning's toast; cancel and restore back to the composition; Replay over this composition from a finished turn; the declared service from a card; scenarios with their given, when and then; the move and connect announcements; the busy pill; the simulate pages' read-only outline; review's findings through their views; a chosen replay run; the tablet layout; the list's thumbnails; the moved-cards count; one binding-fact implementation; the frame's facts worded once; and the evidence EV1 to EV6, read with the owner's session (3.7, 2.3 corrected). **The OV3 panel is always on the page** (`8c83a91`): the build's choice (6) drew one panel on the right, the inspector while something was selected and the OV3 panel otherwise, which hid OV3 whenever a card or a binding was selected. 6.7 and the design's page have both regions, so the inspector now sits beside the OV3 panel, over the canvas's right edge where the canvas would be left too narrow, and a phone's panel bar always offers OV3. **CB2** (`b298a1b`) changes one invariant's enforcement, CC9's pin, which was to be joined when the estate declares a proposal contract (U34): the website declares `composition-change-proposal.v1` (`workbench/composition-proposal` v1, pinned by `policy/workbench` v5 `compose.proposal`), and the ask's template shows OV3 its form (`content/workbench-compose` v3 `ask.format`, filled from policy, so no module names the id). Everything else CC9 says holds as written. An answer is a proposal only when it names the pinned id and is valid; it is applied only to the candidate it was made for, by the person's own post, in two parts; the server applies the kept answer, never the post. Its meaning part places, then unbinds, then binds, as one candidate revision kept `by: proposal` with the ids the composition mints. A placed card takes the layout part's move for it, else the first free spot. What became of each proposal is the composition's (`workbench/composition` v3 `proposals`); the turn is never rewritten (W5). W10's V1 is unchanged: an answer is an outcome only when the reply is exactly that JSON object, so one wrapped in prose or a code fence is shown as an answer. The form takes about 1,400 of the objective's 4,000 characters (`limits.objectiveMaxChars`; OV3's own bound is 8,000), so CD9's bound is met sooner by a larger composition with a long instruction. The versions this took: `policy/workbench` v5, `workbench/composition` v3, `query/workbench` v5 and `content/workbench` v5 (`inspect=proposal`, five notices), `workbench/compose-view` v3 with the new part `workbench/compose/proposal` v1, `page-context` v13, `content/workbench-compose` v3, the inputs `compose-apply` and `compose-dismiss` v1; and, for the references that changed, `workbench/view` v5, `workbench/views-page` v4, `workbench/compose/catalog` v3, `workbench/compose/ask` v2 and `workbench/input/compose-place` v2. |
| 2026-11-17 | **Promotion is the consumer's own declaration** (owner: “we need the consumer app to own that process for the composition lifecycle”). Supersedes CC10 and CD10 (promotion through the estate's change lifecycle as an approved turn). The review's signed post declares in the estate database, with the `unfed` refusal after the last promotion's 15 operations, 14 of them unfed, became 79 operations and 143 provider rows. No turn, no OV3, no estate run; CC1 holds. See [the lifecycle](composition-lifecycle.md#27-promote-the-consumer-declares-the-composition-as-a-capability) |
