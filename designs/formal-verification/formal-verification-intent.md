This is one of the most consequential engineering opportunities for SideFX.

We've already made an architectural decision that changes the economics of formal verification. By extracting executable decisions into **Semantic Executable JSON (SEJ)**, we've made much of the behavior that normally has to be reconstructed from source code directly available for inspection, reasoning and verification.

And our observation about observability is particularly important. There is an established field of engineering called **runtime verification** that aligns closely with what we're describing.

We will bring these disciplines together inside SideFX under one overarching objective.

> **Establish that a capability's declared behavior is correct, that its execution conforms to that declaration, and that its actual effects fulfill the intended business outcome.**

Those are three distinct claims, and SideFX has an opportunity to connect them through a single engineering experience.

# 1. What formal verification means in industry

In general engineering, verification and validation are established disciplines. ISO/IEC/IEEE 15288:2023 provides a systems engineering lifecycle framework, and NASA's Systems Engineering Handbook identifies inspection, analysis, demonstration and testing as verification methods. [System life cycle processes](https://committee.iso.org/cms/live/live/en/sites/isoorg/contents/data/standard/08/17/81702.html?utm_source=chatgpt.com)

Formal verification is a mathematically rigorous subset of that broader discipline. NIST describes it as establishing properties of hardware or software designs through logic, formal specifications and precise inference rules. [xlinux.nist.gov](https://xlinux.nist.gov/dads/HTML/formalverf.html?utm_source=chatgpt.com)

Here is how we will line up the engineering disciplines with SideFX.

| Engineering discipline | Question being answered | SideFX application |
|---|---|---|
| Specification | What must be true? | Feature specification, scenario, input and outcome contracts |
| Static verification | Is the declared structure valid? | SEJ schema, references, bindings and dependencies |
| Formal verification | Must the specified property hold throughout the modeled domain? | Mathematical reasoning over SEJ expressions and circuits |
| Model checking | Can any reachable state violate an invariant? | Topology, transitions, concurrency and failure states |
| Testing | Does this particular case behave correctly? | Fixtures and conformance vectors |
| Runtime verification | Did this execution obey its specification? | Flight recorder, event stream and trace analysis |
| Validation | Did the system fulfill the actual need? | Business outcome and independently observed effects |
| Observability | Can we understand and explain what happened? | Explorer, circuit visualization and Run analysis |

NASA makes an important distinction between satisfying engineering requirements and satisfying stakeholder expectations in the intended operating environment. Both matter. [NASA](https://www.nasa.gov/reference/5-4-product-validation/?utm_source=chatgpt.com)

**SideFX has the opportunity to make all eight disciplines accessible through the same executable representation.**

# 2. What Anthropic has actually published

There are several related developments, including a very recent one that I suspect prompted this conversation.

## October 22, 2026 — Formal software verification at scale

Anthropic published [LLMs are making formal software verification feasible at a much larger scale](https://www.anthropic.com/research/formal-verification), in collaboration with Theorem.

The results are significant.

| Measurement | Reported result |
|---|---:|
| Open-source libraries | 123 |
| Verified entry points | 239 |
| Generated Rocq proof code | Approximately 180 million lines |
| Typical proof size | Approximately 600,000 lines |
| Target architecture | RISC-V |
| Input bound | Under 64 MB |

Claude generated mathematical proofs over compiled executable instructions. The Rocq proof checker independently verified those proofs.

Their principal guarantee concerned crash freedom under specified execution conditions, including assumptions about memory, operating system behavior and threading. [anthropic.com](https://www.anthropic.com/research/formal-verification?utm_source=chatgpt.com)

That last detail matters enormously.

Claude produces the proof. An independent mathematical mechanism determines whether the proof holds.

That aligns beautifully with our separation of intelligence and execution authority.

## November 9, 2026 — Claude Fable 5.2 and Mythos 5.2

Anthropic announced improvements in mathematical reasoning, coding and formalization, including formalizing the proof of Fermat's Last Theorem in 30 hours. [anthropic.com](https://www.anthropic.com/claude-fable-and-mythos-5-2?utm_source=chatgpt.com)

## December 2026 — Rattle

This is the development we've been hearing about.

Anthropic has released [Rattle](https://github.com/anthropics/rattle), a research-preview systems programming language designed around end-to-end verification.

It incorporates:

- A Rust-like programming language.
- A dependent-type proof assistant called AnTT.
- Preconditions and postconditions on functions.
- Formal semantics for its intermediate representation.
- Compiler backends designed to preserve program semantics through executable generation.
- Formal models of x86 and Linux.

Anthropic explicitly acknowledges known soundness gaps and advises against production use at this stage. [anthropics/rattle · GitHub](https://github.com/anthropics/rattle?utm_source=chatgpt.com)

This is especially relevant to SideFX because Rattle is a language and verification toolchain, distinct from the Claude model releases.

Anthropic is engineering a programming environment in which correctness can be established throughout translation and compilation.

**SideFX can pursue that same rigor at the level of declared enterprise capabilities.**

# 3. Where SideFX changes the equation

Consider the difference in starting representations.

| Concern | Traditional software verification | SideFX opportunity |
|---|---|---|
| Business decisions | Recover from executable code | Inspect declared SEJ expressions |
| Execution topology | Derive from control and data flow | Read declared circuit relationships |
| Dependencies | Resolve through program analysis | Inspect declared bindings |
| Input requirements | Extract or author specifications | Resolve input contracts |
| Expected outcomes | Establish formal postconditions | Resolve outcome contracts |
| External effects | Model calls and side effects | Inspect declared provider operations |
| Execution history | Instrument the implementation | Consume retained execution evidence |
| Language variability | Verify language-specific behavior | Verify implementations against shared semantic law |
| Human comprehension | Interpret proof artifacts and code | Inspect the executable circuit |

The architectural advantage is that much of the information required to construct a formal model is already an engineering artifact in SideFX.

There is a qualification here that we will make foundational.

**JSON provides a representation. Formal semantics establish its mathematical meaning.**

For every supported SEJ operation, we need a precise definition of its behavior, including its failure conditions, type rules, numeric semantics, missing values and observable effects.

Once those definitions exist, we can reuse them across every capability that employs those operations.

That is where the economics become very interesting.

# 4. The scenario is already a natural unit of verification

Start with our foundational law.

\[
\text{Input} \xrightarrow{\text{Event}} \text{Outcome}
\]

In formal methods, we can express the correctness obligation using a Hoare triple.

\[
\{P\}\;E\;\{Q\}
\]

Where:

- \(P\) describes the conditions that must hold before execution.
- \(E\) describes the declared event mechanics.
- \(Q\) describes the conditions that must hold following successful completion.

For total correctness, we must also establish termination under the stated assumptions.

Now apply this to an entire capability circuit.

Every scenario has an input obligation, a transformation or event, and an outcome obligation. Every connection establishes a relationship between an upstream outcome and a downstream input.

That gives us a particularly powerful verification opportunity.

\[
\forall x,\quad
Q_{\text{upstream}}(x)
\Rightarrow
P_{\text{downstream}}(x)
\]

Every possible upstream outcome crossing that connection must satisfy the downstream consumer's requirements, accounting for the declared binding and route conditions.

We can verify this **before executing the capability**.

And we can subsequently verify that the actual value crossing that connection satisfied those same requirements.

That is the relationship between mathematical verification and observability that we're identifying.

# 5. I tested this against an actual SideFX circuit

In our repositories, we have something particularly interesting.

We already have a declared capability named [`governed-formal-verification`](https://github.com/BPMSoftwareSolutions/sfx-embody/blob/5fe691de90e0c070b131b25e1e4dfd46daa96c41/sql/migrations/declare-governed-formal-verification-capability.commit.sql).

Its declaration contains 11 scenarios, 10 transitions and eight verification readings.

I extracted the declaration and independently examined its routing logic. I also matched all 11 declared statement digests against our [September 28 retained evidence](https://github.com/BPMSoftwareSolutions/sfx-embody/blob/5fe691de90e0c070b131b25e1e4dfd46daa96c41/docs/research/scenario-inspection-48h/governed-tool-delivery.json).

Then I conducted a simple experiment.

I exhaustively checked the eight declared reading choices in a local routing model. Afterward, I deliberately exchanged the coverage and cycle verification destinations in a hypothetical copy.

**Every connection continued to have matching input and outcome contract identities. Two requests went to the wrong verifier.**

You can explore that difference by changing the connection model below.







This illustrates why structural verification alone is insufficient. A circuit can be connected correctly according to its contract identities while carrying the wrong business meaning.

I found another interesting distinction. The intermediate routing schema accepts all 16 combinations of the two group names and eight reading names. Only eight combinations have corresponding downstream selection behavior. The declared root routes correctly constrain the reachable combinations.

That is precisely why we need to reason about **reachability, semantic relationships and topology together**.

This was a read-only analysis of the repository declaration and retained evidence. I did not execute the live estate, change the repository or establish a mathematical proof of the SQL implementation.

# 6. Formal verification across the entire architecture

We will establish verification at seven altitudes within SideFX.

## Altitude 1 — Expression verification

Can an individual SEJ expression be proven correct?

- Arithmetic correctness.
- Type compatibility.
- Null and missing-value behavior.
- Boundary conditions.
- Determinism.
- Defined failure behavior.

## Altitude 2 — Scenario verification

Does each scenario fulfill its singular obligation?

- Input admission.
- Event responsibility.
- Outcome correctness.
- Failure disposition.
- Termination.

## Altitude 3 — Circuit verification

Does the composition of scenarios preserve correctness?

- Reachability.
- Transition completeness.
- Dependency ordering.
- Data lineage.
- Unreachable outcomes.
- Unintended cycles.
- Preservation of invariants.

## Altitude 4 — Provider verification

Does a provider satisfy the obligations under which the circuit depends upon it?

- Request and response contracts.
- Failure semantics.
- Authorized effects.
- Idempotency.
- Timeout behavior.
- Independent effect confirmation.

## Altitude 5 — Kernel verification

Does each language kernel faithfully interpret the same semantic authority?

\[
\operatorname{Execute}_{L}(D,I)
\equiv
\operatorname{Semantics}(D,I)
\]

Here, \(L\) is an admitted language, \(D\) is the declaration and \(I\) is the input. Equivalence must include the contractually observable results, errors and effects.

This is where our Cross-Apply architecture becomes especially valuable.

## Altitude 6 — Runtime verification

Does the observed execution belong to the set of behaviors permitted by the declared circuit?

This includes the actual:

- Scenario sequence.
- Input and outcome values.
- Provider invocations.
- Nested capability invocations.
- State transitions.
- Effect receipts.
- Failure and recovery behavior.

## Altitude 7 — Business fulfillment verification

Did the intended outcome actually occur in the enterprise?

An order submitted successfully, an inventory reservation committed successfully and a customer receiving the correct product are different claims requiring different evidence.

This final altitude is where verification becomes directly meaningful to the business.

# 7. Observability is part of the verification discipline

Our thinking here is strongly supported by existing industry research.

TLA+ supports a technique called **trace validation**, where recorded implementation states are mapped to formal specification states to determine whether observed executions conform to the specification. Its documentation explicitly distinguishes this from exhaustive verification. [docs.tlapl.us](https://docs.tlapl.us/using:tlc:trace_validation?utm_source=chatgpt.com)

Amazon has also published extensive work on applying formal methods to distributed systems. Its S3 engineering research combines executable reference models, property-based testing and model checking to investigate correctness, concurrency and crash consistency. [amazon.science](https://www.amazon.science/publications/how-amazon-web-services-uses-formal-methods?trk=article-ssr-frontend-pulse_little-text-block\&utm_source=chatgpt.com)

Even Anthropic's November publication about migrating its Messages API from Python to Rust describes comparing behavior at individual execution stages and replaying model responses to isolate differences between implementations. [anthropic.com](https://www.anthropic.com/research/migrating-api-to-rust?utm_source=chatgpt.com)

SideFX can bring these practices together naturally.

```mermaid
flowchart TD
    A["Canonical business specification"] --> B["SEJ capability circuit"]
    A --> C["Independent verification obligations"]

    B --> D["Formal model"]
    C --> D

    B --> E["Fixture execution"]
    B --> F["Authorized live execution"]

    D --> G["Proofs and counterexamples"]
    E --> H["Fixture evidence"]
    F --> I["Flight recorder and effect receipts"]

    G --> J["Verification assessment"]
    H --> J
    I --> J
    C --> J

    J --> K["Observable circuit"]
    K --> L["Business fulfillment assessment"]
    J --> M["Findings and regression fixtures"]
    M --> E
```

The circuit becomes the common point of reference for everything the system knows about its own correctness.

# 8. Fixtures give us the tightening loop

This is where we will extend our thinking.

Fixtures have at least four distinct responsibilities within a formal verification architecture.

| Fixture responsibility | Value |
|---|---|
| Concrete witness | Demonstrates that a particular valid execution exists |
| Regression protection | Preserves previously established behavior |
| Boundary exploration | Exercises important input and failure conditions |
| Counterexample preservation | Converts discovered violations into repeatable tests |

The fourth one is especially powerful.

Imagine the formal verifier discovers an input that causes a circuit to violate an inventory invariant.

The estate could:

1. Retain the counterexample.
2. Materialize it as a candidate fixture.
3. Execute the fixture through the appropriate kernel.
4. Reveal the failing scenario and data transition.
5. Identify affected downstream consumers.
6. Produce a governed repair proposal.
7. Reverify the affected properties.
8. Retain the fixture against future regressions.

Every discovered defect can permanently strengthen the verification coverage of the estate.

A fixture passing establishes correctness for that exercised case. An exhaustive check over a complete finite domain can establish a stronger property. A mathematical proof can establish correctness across an entire specified domain.

The distinction should always be visible to the engineer.

# 9. Let's take a real enterprise example

Consider the retail scenario we've discussed before.

**Two registers attempt to purchase the last available unit of inventory.**

Both registers could individually pass their fixtures. Both could receive valid responses. Every API contract could be satisfied. The database could remain operational throughout the transaction.

The business could still sell the same unit twice.

We need to establish several properties.

| Property | Verification obligation |
|---|---|
| Inventory safety | Available inventory never becomes negative |
| Reservation uniqueness | One unit cannot have two active owners |
| Atomicity | A failed reservation cannot leave a partial inventory mutation |
| Idempotency | Retrying the same purchase cannot consume another unit |
| Liveness | Each admitted request eventually reaches a defined disposition, under stated assumptions |
| Trace conformance | Every observed mutation corresponds to an authorized operation |
| Reconciliation | Committed sales agree with actual inventory movement |

The formal model can explore possible execution orderings between the two registers, including those that ordinary fixture execution may never encounter.

The flight recorder can establish which ordering occurred during a particular live transaction.

The business evidence can establish whether the inventory and sales records ultimately agree.

This is where the mathematics, topology, observability and business outcome converge.

# 10. What SideFX already has

We reviewed the existing architectural and verification work across `scenario-driven-architecture`, `sfx-embody` and `sfx-platform`.

There is a substantial foundation already in place.

| Existing work | Significance |
|---|---|
| [Formal verification architecture](https://github.com/BPMSoftwareSolutions/scenario-driven-architecture/blob/main/docs/sidefx-formal-verification.md) | Defines the relationship between declarations, transition systems and proof obligations |
| [Formal verification readiness assessment](https://github.com/BPMSoftwareSolutions/sfx-embody/blob/main/docs/formal-verification-readiness.md) | Identifies the distinction between derivable obligations and missing semantic authority |
| [Governed verification capability](https://github.com/BPMSoftwareSolutions/sfx-embody/blob/main/sql/migrations/declare-governed-formal-verification-capability.commit.sql) | Declares eight verification readings |
| [Run evidence trust policy](https://github.com/BPMSoftwareSolutions/sfx-embody/blob/main/sql/inspect/run-evidence-trust/README.md) | Establishes requirements for evaluating evidence claims |
| [Evidence evaluator acceptance](https://github.com/BPMSoftwareSolutions/sfx-embody/blob/main/sql/inspect/run-evidence-trust/evaluator-acceptance.json) | Records 32 synthetic fixtures with matching expected and actual dispositions |
| [Current product contract](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/538e4b88e2d661059a59c6cbf891a4804c33ee46/docs/sla/product-contract.md#contract-driven-verification) | Requires independent behavioral evidence and distinguishes structural checks from behavioral equivalence |
| [Visible SEJ conversion verification](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/main/docs/frontend-kernel/visible-conversion-verification.md) | Proposes direct inspection of source, circuit, coverage and behavioral differences |

Interestingly, our [existing claim rules](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/538e4b88e2d661059a59c6cbf891a4804c33ee46/live-circuit/circuit/claim-rules.v1.json) already recognize the danger of making formal-verification claims without a corresponding proof-discharge receipt.

The discipline is already emerging throughout the architecture.

The historical records establish a foundation. They don't establish the current production coverage of those mechanisms, which would require a fresh estate assessment.

# 11. The architectural direction we will take

We will carry forward the principle we just established in the product contract.

**Capability invocation remains the invariant. Verification methodology becomes variability.**

Formal verification itself becomes a family of governed capabilities.

| Proposed capability | Responsibility |
|---|---|
| `derive-verification-obligations` | Determine what must be established |
| `verify-expression-properties` | Establish mathematical expression properties |
| `verify-scenario-contract` | Evaluate scenario preconditions and postconditions |
| `verify-circuit-topology` | Establish graph and reachability properties |
| `verify-data-flow` | Establish upstream and downstream semantic compatibility |
| `verify-kernel-conformance` | Establish fidelity to shared execution semantics |
| `verify-execution-trace` | Compare observed behavior with permitted behavior |
| `verify-business-fulfillment` | Evaluate independent evidence of intended outcomes |
| `materialize-counterexample-fixture` | Preserve a discovered violation as a regression case |
| `evaluate-verification-coverage` | Report established claims and remaining obligations |

These are proposed responsibilities to reconcile against existing capabilities before introducing any new identities.

The underlying verification technologies can vary.

- SMT solvers such as Z3.
- TLA+ and TLC for stateful and concurrent systems.
- Rocq or Lean for mathematical proofs.
- Property-based testing.
- Existing kernel conformance mechanisms.
- Deterministic runtime trace monitors.
- AI-assisted specification and proof generation.

The language kernel remains a translator. Verification policy stays declared. Specialized mathematical engines become providers behind admitted capability contracts.

A model may propose an invariant, discover a counterexample or generate a candidate proof. The estate determines what is admitted, what was checked and what evidence supports the claim.

# 12. What the engineer should experience

This is where our current IDE and circuit visualization work becomes exceptionally valuable.

Imagine opening any capability in Explorer and selecting a scenario.

The engineer can immediately inspect:

- **Declared intent** — What is supposed to happen?
- **Formal properties** — What must always hold?
- **Established proofs** — What has been mathematically demonstrated?
- **Fixtures** — Which concrete cases have been exercised?
- **Observed executions** — What actually happened?
- **Dependencies** — Which assumptions and downstream consumers are affected?
- **Counterexamples** — How can the property be violated?
- **Fulfillment evidence** — What establishes that the business result occurred?

Every finding should be navigable back to the precise declaration, expression, connection, invocation or receipt.

We will also insist that each verification result retain its own meaning.

| Disposition | Meaning |
|---|---|
| `PROVED` | A mathematical obligation has been discharged within its stated scope |
| `BOUNDED_VERIFIED` | All possibilities within an explicit bound have been checked |
| `FIXTURE_PASSED` | A particular controlled execution met its expectations |
| `OBSERVED_CONFORMANT` | A recorded execution satisfied the checked properties |
| `COUNTEREXAMPLE` | A violating case has been established |
| `ASSUMPTION_REQUIRED` | Correctness depends on an unresolved external guarantee |
| `NOT_OBSERVABLE` | Available evidence cannot establish the claim |
| `STALE` | The evidence no longer applies to the current revision |

We will resist reducing all of that to a single confidence score. An engineer should be able to distinguish exactly what has been established, how it was established and what remains unknown.

# 13. The biggest opportunity for SideFX

Anthropic is demonstrating that AI can dramatically reduce the cost of producing mathematical proofs.

SideFX has the opportunity to dramatically reduce the cost of **establishing, maintaining, observing and evolving verified enterprise behavior**.

Consider the compounding effect.

- Verify a shared semantic operation and reuse its guarantee.
- Verify a kernel's implementation of that operation across languages.
- Compose operations into scenarios with known properties.
- Compose scenarios into capability circuits.
- Establish the assumptions under which providers may be substituted.
- Continuously evaluate execution evidence against those properties.
- Reverify affected obligations whenever a declaration changes.
- Preserve counterexamples as durable engineering knowledge.

Over time, the estate accumulates verified capabilities, verified relationships and reusable mathematical guarantees.

And the engineer operating that estate doesn't have to be a mathematician. Mathematical expertise remains important in establishing sound semantics, specifications and proof mechanisms. The platform can make those mechanisms available to every engineer through the circuit experience.

**My recommendation is to make verification an intrinsic property of the SideFX capability lifecycle.**

The most valuable starting point is the frontend kernel and Foundry work we're already doing. Establish a complete, independently checkable verification path from original source through SEJ conversion, semantic equivalence, circuit execution, observed behavior and the resulting visual experience.

Then extend that same verification architecture across the enterprise estate.

That gives us a very compelling evolution of the SideFX proposition.

> **Declare the intent. Verify the circuit. Govern the execution. Observe the outcome. Establish fulfillment.**