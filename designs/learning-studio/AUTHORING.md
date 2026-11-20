# SideFX Learning Studio authoring standard

Every lesson, module, laboratory, case and course in the Learning Studio is authored to this standard. The owner, 2026-11-19, on module I02: “We should teach the governing invariant first, the business scenarios second, and the implementation mechanics third.” And on this standard: “Yes! The ‘SideFX Learning Studio authoring standard’ can be applied across the studio.”

The owner's sources, kept as written: [Event Reliability: Contracts, Scenarios, and Business Truth](../strategy-policy-contract-governance/Event%20Reliability%20-%20Contracts,%20Scenarios,%20and%20Business%20Truth.md) (SHA-256 `b22a73b45f9a7e8d…`) and [the authoring standard](../sidefx-learning-studio-event-reliability-v06/SideFX%20Learning%20Studio%20authoring%20standard.md) (SHA-256 `51561298500036147c…`). Where this page and those differ, the owner's words win. The first worked example is the I02 design, [designs/sidefx-learning-studio-event-reliability-v06](../sidefx-learning-studio-event-reliability-v06/README.md). The [writing standard](WRITING.md) still governs the voice, and the [diagram standard](../sidefx-learning-studio-enterprise-v04/DIAGRAMS.md) still governs diagrams.

## 1. The governing rule comes first

> Every taught guarantee must connect a business promise, a boundary contract, a scenario obligation, an execution realization, and inspectable evidence.

A lesson opens with the governing invariant, before any component:

> Every workflow boundary is governed by a declared contract. Its status advances only when the required evidence satisfies that contract. Otherwise, the boundary produces a governed disposition, which may initiate another scenario.

Then it states the business promise and the claims the system is entitled to make, each kept apart from the others (staged, approved, submitted, admitted, run, fulfilled). A component appears as the answer to an architectural question. Failure scenarios are not exceptions to this model; they are ordinary consumers of it.

## 2. Six stages

The governing invariant comes before the sequence. Each scenario is taught in this order:

| Stage | What the learner establishes |
|---|---|
| Business promise | What must become true for the person or organization? |
| Boundary contract | Who owns this responsibility, what input is admissible, and what evidence permits its disposition? |
| Scenario composition | Which bounded outcome supplies the next responsibility? |
| Evidence and verification | What observations would justify the claim, including under adverse conditions? |
| Execution realization | Which components and mechanisms perform the responsibility? |
| Observation and evolution | What occurred, and how should a newly discovered condition change the governed capability? |

Implementation detail stays available as reference, but the default progression reveals it at execution realization, in a collapsed reveal that opens in place, once the learner knows the obligation it serves. The test of a lesson: can the learner explain why the business transaction is reliable before knowing what the mechanism is (an outbox, Kafka, an idempotent consumer, a `TransactionTemplate`)?

## 3. Scenarios and laboratories

Each scenario owns one obligation, produces one result and has an attributable signal. Dependencies and alternative dispositions are composition, written outside the scenario bodies. An injected condition tests whether the declared obligation holds. Uncertainty, refusal, an unchanged row, a stopped observation or an identified mismatch can be the correct result. A laboratory passes when “the scenario produced the disposition required by its contract under the injected condition, and the evidence supports that conclusion”, never because every operation ended in success.

## 4. Evidence says how strong it is

A lesson claims only what its evidence supports. A claim about the system names its category:

| Category | What it establishes |
|---|---|
| Declared requirement | What the governing contract requires. |
| Inspected source | What implementation and configuration exist at the identified revision. |
| Test definition | What a test is designed to evaluate. |
| Executed test | What occurred under the specified test conditions. |
| Formal result | What a model establishes under explicit assumptions. |
| Observed execution | What the identified run recorded at its instrumented boundaries. |

A published reference supports a claim about a technology (what Kafka promises), never about this system. A laboratory receipt names the obligation, the contract or policy revision, the implementation revision, the input or fixture, the injected condition, the observation point, the expected disposition, the observed disposition and the scope of the conclusion. A field nothing has established says so (“not run”); it is never filled in.

## 5. Diagrams keep their meaning across views

A scenario's diagrams are coordinated views of one relationship model: **contract and scenario** (why the work exists and what justifies the outcome), **responsibility and interaction** (which components own the work and how the obligation crosses them) and **execution detail** (the methods, configuration, transactions, cancellation paths and observations). Identities are stable across views: a flow keeps its id in every view, and its name is its scenario lesson's ("I02.1 Which event matters?") in every view that draws it, the scenarios in the same order; a component names the boundary it realizes. The lesson's title is the one source of the name: `node scripts/learning/name-flows.mjs` names the flows from it, and the server refuses a module whose views disagree (src/lib/learning-modules.js).

Every edge declares what it means: constructor dependency, runtime invocation, returned information, cancellation, event delivery or evidence reference. Every group declares what it is: a teaching category, a process boundary, a transaction scope or an owner. Each meaning has a declared representation, and the text version names it. Every diagram has both views, Flat and Spatial, and they present the same model: moving the camera or a component never changes a connection, and a fork splits the dot in both. An extracted call graph can establish implementation relationships; it cannot decide what business claim those calls are authorized to establish.

## 6. The publication gate

A lesson is published only when it passes every gate. Structural gates are checks over the content's data and run with its other checks. Semantic gates are the owner's review, by using the lesson ([sdlc.md](../../docs/sdlc.md)).

| Gate | Required condition | Kind |
|---|---|---|
| Meaning | The opening establishes the invariant, business promise and supported claim. | review |
| Scenario scope | Each scenario owns one obligation, produces one result and has an attributable signal. | review |
| Composition | Dependencies and alternative dispositions are expressed outside individual scenario bodies. | structural |
| Ownership | Every boundary identifies its owner, admitted input, evidence and applicable policy. | structural |
| Diagram fidelity | The selected execution path includes its actual component relationships and labels their meanings. | structural |
| Provenance | Source and policy references identify the revision used by the lesson. | structural |
| Verification | Acceptance criteria are observable at the boundary being claimed. | structural |
| Assurance | Requirements, source findings, test results, formal results and live observations remain distinguishable. | structural |
| Failure handling | Ambiguous and unsuccessful conditions have governed, visible dispositions. | structural |
| Evolution | Changes have an explicit qualification and release path. | review |

## 7. Applying it across the studio

Module I02 is rebuilt first, as the design's two pages: the module lesson and its reliability laboratory. Once the owner confirms them, every other course's lessons, briefs and labs are rewritten to this standard as data under the same contracts, starting with Spring Bootcamp's module 01 (the owner's source reframes 01.1 to 01.4B around their obligations).
