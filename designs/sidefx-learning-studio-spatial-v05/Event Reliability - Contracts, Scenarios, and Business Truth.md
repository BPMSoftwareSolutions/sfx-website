Yes. And I think we've identified a significant improvement for **SideFX Learning Studio**.

The I02 lesson you shared—*Which event matters? Crash between commit and publish. Duplicate or reordered events*—contains valuable technical material. But its teaching sequence is backward.

It begins by explaining distributed-system problems and their technical solutions, rather than first establishing the architectural foundation that makes those problems manageable.

**We should teach the governing invariant first, the business scenarios second, and the implementation mechanics third.**

That changes the entire learning experience.

The foundational rule is:

> Every workflow boundary is governed by a declared contract. Its status advances only when the required evidence satisfies that contract. Otherwise, the boundary produces a governed disposition, which may initiate another scenario.

This applies whether the execution is synchronous, asynchronous, involves five parallel processes, or depends on a human or external provider.

And critically, **failure scenarios are not architectural exceptions to this model. They are ordinary consumers of the same model.**

Let's turn that into a revised lesson that teaches engineers to reason from business meaning toward execution, rather than from implementation problems backward toward meaning.

# I02 — Event Reliability: Contracts, Scenarios, and Business Truth

**Learning path:** Enterprise Integration & Reliability\
**Case study:** Retail payment batch B-104\
**Core principle:** Contractual boundaries govern the progression of business truth.

## The question

**How does a customer know what is actually true about a transaction when work crosses multiple systems, providers, and independently executing scenarios?**

The answer begins with the business contract—not the messaging technology.

A business workflow consists of governed boundaries. Each boundary has an obligation, admissible input, required evidence, and a defined outcome or disposition.

A boundary advances only when its governing contract is satisfied.

When it is not satisfied, the condition remains observable and is handled through the applicable governed scenario.

### The invariant

**Input → Event → Outcome**

Each scenario establishes one bounded obligation. Its admitted outcome may become the input to another scenario.

A capability may compose many such scenarios, including sequential steps, asynchronous operations, fan-out, convergence, and failure handling.

The underlying execution law remains the same.

## The business situation

A customer submits batch B-104 containing 100 payment instructions.

The business accepts the batch for processing. Payment processing proceeds asynchronously. Eventually, 98 instructions succeed and two are rejected. All 100 instructions are accounted for by reconciliation.

The customer needs to know the current established truth.

**Accepted** does not mean settled. **Published** does not mean processed. **Reconciled** does not necessarily mean every payment succeeded.

Those meanings come from business policy and are expressed through the applicable contracts.

## Identify the boundaries before designing behavior

| Boundary               | Contractual obligation                                              | Possible governed dispositions                      |
| ---------------------- | ------------------------------------------------------------------- | --------------------------------------------------- |
| Submission             | Admit or refuse the submitted batch                                 | Accepted, refused, unresolved                       |
| Publication            | Preserve and communicate the accepted business fact                 | Owed, confirmed, unconfirmed, blocked               |
| Consumption            | Evaluate an incoming event against the consumer contract            | Applied, duplicate, deferred, rejected, conflicting |
| Settlement observation | Obtain attributable provider results                                | Observed, pending, uncertain, rejected              |
| Reconciliation         | Account for the required instructions against their results         | Reconciled, reconciled with exceptions, unresolved  |
| Customer status        | Present only the business conclusion supported by admitted evidence | Current known status, pending, under review         |

These are illustrative dispositions, not a universal state vocabulary. The business determines the actual vocabulary, obligations, applicability rules, and permitted transitions.

### Fan-out and convergence

A boundary may depend on several independently executing scenarios.

For example, a reconciliation boundary may require settlement records, instruction identities, applicable policy results, and exception dispositions.

Each supplying scenario establishes its own contractually governed outcome.

The convergence boundary admits the next transition only when the required combination of outcomes and evidence satisfies its contract.

An independent branch does not block unrelated activity unless an authorized dependency requires it.

---

## I02.1 — Which event matters?

**Lesson question:** What business fact is the system entitled to assert?

Investigate a batch that has been accepted but not yet settled.

The learner identifies the boundary responsible for acceptance, the contract governing that assertion, and the evidence required to establish it.

Now introduce `batch.sent`.

Does that mean a message was published, a provider received the batch, or the funds settled?

The answer cannot be inferred from the event name alone. The governing contract must establish the meaning.

**Scenario obligation:** Establish a customer-visible batch status from admitted business evidence.

**Exercise:** Provide only a dispatch receipt. Attempt to report the batch as settled.

**Expected result:** The settlement claim is not admitted because the required settlement evidence is absent.

**What the learner must demonstrate:** The ability to distinguish an event representation, a transport receipt, and an authorized business outcome without confusing their responsibilities.

---

## I02.2 — Crash between commit and publish

**Lesson question:** What remains true, and what remains owed, when an execution is interrupted?

The batch acceptance has been committed, but the process stops before publishing the corresponding event.

This does not require inventing a new architecture.

The publication boundary already has a contractual obligation. The implementation must preserve enough durable state for that obligation to remain recoverable.

For the worked database-and-broker realization, the learner uses a transactional outbox: the business transition and publication obligation are recorded atomically.

The outbox is a **supporting implementation mechanism**, not the foundational business contract.

**Scenario obligation:** Preserve an owed publication across an execution interruption.

**Exercise:** Stop execution immediately after the business commit, then resume the publisher.

**Expected result:** The accepted business fact remains established, its publication obligation remains observable, and recovery can continue.

Now inject another condition: the provider accepts the publication but its acknowledgment is lost.

The resulting status is uncertain under the publication contract. The system cannot infer that the action failed merely because the response was not received.

A governed retry or reconciliation scenario resolves the outstanding obligation according to the declared policy.

**What the learner must demonstrate:** The ability to distinguish a committed business fact, an outstanding publication responsibility, and evidence that a transport handoff occurred.

---

## I02.3 — Duplicate or reordered events

**Lesson question:** When does an incoming observation justify changing an established state?

A consumer receives a batch-status event.

Its governing contract determines whether the event may advance the consumer's state.

The consumer evaluates the event's identity, applicable revision or ordering rules, authority, content, and required evidence.

Now inject three conditions.

**Duplicate delivery:** The identical event arrives again. Its processing scenario establishes a duplicate disposition without repeating the protected business effect.

**Out-of-order delivery:** A superseded status snapshot arrives after a newer admitted snapshot. The older snapshot cannot improperly replace the newer conclusion. Incremental events requiring missing predecessors may instead be held or recovered, as declared.

**Conflicting evidence:** An event identity arrives with incompatible content. The consumer retains a conflict disposition instead of silently admitting the new assertion.

These outcomes belong to the applicable consumer scenarios. They do not require application-specific interpretation hidden inside the execution kernel.

**What the learner must demonstrate:** The ability to explain why each observation advances, leaves unchanged, delays, or refuses a state transition.

---

## One executable scenario to anchor the experience

**Feature:** Report the current established status of a customer batch

**Scenario:** Resolve an evidence-justified batch status

**Given** an admitted batch identity and its available authoritative evidence

**When** the current batch status is resolved

**Then** the customer receives a status justified by the governing business contract

**And** the resulting status has an attributable evidence receipt

The underlying event may expand into additional governed scenarios. Each scenario retains one bounded responsibility and produces an admissible result or explicit non-success disposition.

A transport event is not automatically the `When` event of an SDA scenario. A received transport event may instead form part of that scenario's input.

## Interactive reliability laboratory

The learner runs the same canonical circuit under different conditions.

| Injected condition                           | What must become observable                                        |
| -------------------------------------------- | ------------------------------------------------------------------ |
| Only batch acceptance exists                 | Accepted is reported; settlement is not asserted                   |
| Process crashes after commit                 | Publication remains owed and recoverable                           |
| Provider response is missing                 | Uncertainty is recorded; no unsupported failure or success claim   |
| Identical event arrives twice                | The protected business effect occurs no more than once             |
| Older status snapshot arrives late           | It cannot improperly replace a newer authoritative status          |
| Incremental event has a missing prerequisite | The required work remains unresolved and recoverable               |
| 98 payments succeed; two fail                | Reconciliation and payment success are reported as different facts |
| New authoritative correction arrives         | The status may legitimately change, preserving its prior history   |

Each exercise uses the same execution architecture.

What varies is the input condition, applicable contract, scenario disposition, provider configuration, and evidence.

## Verification and proof

The learner should be able to inspect the declared authority and the observed execution.

The primary proof obligations are:

**Contract admission:** No boundary advances without satisfying the applicable contract.

**Evidence sufficiency:** A business claim cannot be established using evidence that supports only a weaker claim.

**Publication recovery:** A committed transition requiring publication retains a recoverable publication obligation.

**Duplicate safety:** Repeated delivery does not repeat the protected effect within the declared scope.

**Ordering and correction:** Older or invalid evidence cannot silently replace an authoritative conclusion, while valid corrections remain possible.

**Customer truth:** Every presented status is attributable to the contract, relevant evidence, and established business disposition.

Contract tests evaluate examples and rejected conditions. Controlled failures exercise the recovery scenarios. Formal verification can evaluate safety and liveness properties under explicit model assumptions. Execution receipts then show what actually occurred in the observed run.

The level of assurance depends on the business and regulatory obligations. Physical effects require appropriate physical or provider evidence where the business contract calls for it.

## Evolving the capability

Not every business condition will be anticipated during initial design.

When a new condition is observed, the organization evaluates its business meaning and decides how the capability should respond.

That response might involve an existing governed exception route, a human operation, a changed policy, an additional scenario, or a new capability.

The change follows the existing governed lifecycle: revise the applicable declaration, verify the change, admit the new version, and release it under the approved applicability policy.

A genuinely missing execution primitive may require platform engineering, but ordinary business variation should not automatically require a new runtime mechanism.

## Final learning outcome

The learner can design, execute, and defend an event-driven business workflow in which each boundary owns a clear obligation, every claimed status is supported by admissible evidence, failure modes have governed dispositions, and new business learning can be incorporated without casually expanding the execution architecture.

**The measure of success is not whether every message was delivered. It is whether the system establishes and communicates only the business truth that its contracts and evidence justify.**

## **What changes in the teaching strategy**

I'd retain your original detailed analysis as an **advanced implementation reference**, especially its excellent explanations of outbox transactions, inbox processing, publication acknowledgment ambiguity, snapshots versus incremental events, and fault-injection techniques.

But those details should be revealed only as the learner descends into the relevant scenario's execution mechanics. They should not dominate the opening lesson.

The instructional sequence becomes:

1

**Business promise**

What must become true?

2

**Boundary contract**

What conditions govern this step?

3

**Scenario composition**

Which outcomes supply the next boundary?

4

**Evidence and verification**

What justifies the status?

5

**Execution realization**

Which mechanisms perform the responsibility?

6

**Observation and evolution**

What happened, and what should change?

There's a powerful educational test here:

**Can the learner explain why the business transaction is reliable before knowing what an outbox, Kafka, or an idempotent consumer is?**

They should be able to explain the contractual requirements first. Then, when they explore the mechanics, they can understand exactly *why* a particular technology or pattern is useful, what obligation it satisfies, and what evidence proves it worked.

That's how the lesson teaches architecture rather than just distributed-systems troubleshooting. And it's much closer to the engineering judgment we want SideFX Learning Studio to develop.
