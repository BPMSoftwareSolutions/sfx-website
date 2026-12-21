The missing piece is **deterministic resolution of behavioral feature contracts during conversion**.

SideFX already knows how to translate implementation mechanics into SEJ through declared rules. We need to apply that same engineering discipline to the resolution of meaning.

The feature ontology we described becomes the governing authority for that transformation.

## 1. Establish the canonical hierarchy

Make this an invariant across every supported language.

```mermaid
flowchart TD
    A[Capability] --> B[Behavioral Feature]
    B --> C[Scenario]
    C --> D[Input]
    C --> E[Event]
    C --> F[Outcome]
    E --> G[Operations]
    G --> H[Execution Mechanics]
    H --> I[Provider Bindings]
    I --> J[Physical Effects]
    J -. Evidence .-> F
```

The architectural responsibilities are distinct.

| Element | Governing responsibility |
|---|---|
| Capability | What the enterprise can do |
| Feature | What governed behavior is offered |
| Scenario | One independently verifiable obligation |
| Event | The responsibility for fulfilling that obligation |
| Operation | A contribution toward fulfillment |
| Mechanic | How the operation is realized |
| Provider | What physically performs the work |
| Evidence | What establishes fulfillment |

A function, callback, conditional or loop cannot independently establish a scenario boundary.

## 2. Make the six feature dimensions executable

Each dimension needs a machine-readable declaration that participates in deterministic resolution.

| Feature dimension | Deterministic resolution |
|---|---|
| Identity & Scope | Resolve namespace, ownership, canonical identity, revision and lifecycle. |
| Intent & Scenarios | Resolve the declared obligation and independently observable outcome. |
| Contracts & Interfaces | Evaluate input schemas, preconditions, postconditions and invariants. |
| Policies & Constraints | Resolve permissions, permitted effects, restrictions and applicable policies. |
| Bindings & Embodiment | Associate the obligation with its operations, mechanics and providers. |
| Observability & Evidence | Evaluate actual state transitions, effects, receipts and conformance assertions. |

**These declarations become the inputs to scenario resolution.**

The language kernel supplies implementation facts. The governed feature contract supplies their meaning.

## 3. Change the conversion process

```mermaid
flowchart TD
    A[Project source] --> B[Language reader]
    B --> C[SEJ execution graph]
    C --> D[Extract behavioral facts]
    D --> E[Resolve feature contracts]
    F[Estate ontology] --> E
    G[Declared policies] --> E
    E --> H{Unique obligation resolved?}
    H -->|Yes| I[Bind operations to Event]
    H -->|No| J[Record unresolved obligation]
    I --> K[Project Scenario Cell]
    K --> L[Verify observable outcomes]
    L --> M[Retain evidence]
```

The resolver examines:

- External invocation boundaries.
- Input and output contracts.
- State reads and mutations.
- Data and control dependencies.
- Guards and refusal conditions.
- Observable physical effects.
- Terminal and continuation conditions.
- Existing feature and scenario declarations.

These facts are extracted mechanically. They can be normalized across Java, Node, Python, C# and subsequent language implementations.

## 4. Define the scenario boundary mathematically

Represent a scenario obligation as:

\[
S=(I,E,O,P,Q,V)
\]

Where:

- \(I\) — Input contract.
- \(E\) — Event responsibility.
- \(O\) — Outcome contract.
- \(P\) — Preconditions.
- \(Q\) — Postconditions.
- \(V\) — Invariants.

For each observed behavior \(b\), resolve the set of compatible declared obligations:

\[
M(b)=\{s\in S\mid \operatorname{Compatible}(b,s)\}
\]

The resolution rules are deterministic.

| Condition | Disposition |
|---|---|
| One complete match with no unresolved competitor | `PROPOSED` |
| Multiple compatible obligations | `AMBIGUOUS` |
| No compatible obligation | `NO_MATCH` |
| Missing material evidence | `INCOMPLETE` |
| Existing accepted obligation remains compatible | `RETAINED` |
| Existing obligation contradicted | `CONFLICT` |
| Evidence belongs to another revision | `STALE` |

No confidence score. No probabilistic grouping. No frontier model deciding which interpretation sounds reasonable.

There is an important limit here. Arbitrary source code cannot always reveal its intended business obligation uniquely. SideFX can guarantee deterministic resolution and explicit uncertainty for every project. Complete semantic recovery depends on sufficient governing declarations and evidence.

## 5. We tested this against the actual editor

I built a model-free qualification using the current `sfx-platform` page kernel, scenario reader, feature contract and fixture runner.

I supplied one draft behavioral feature contract for **Add an item**, then evaluated all seven editor controls against three different starting conditions.

| Control | Resolved behavior |
|---|---|
| Rectangle | Add an item |
| Circle | Add an item |
| Triangle | Add an item |
| Diamond | Add an item |
| Container | Add an item |
| Move right | Outside this obligation |
| Paint it red | Outside this obligation |

The five creation controls resolved to one candidate scenario comprising four operations.

```mermaid
flowchart LR
    A[Drawing and requested kind] --> B[Add an item]
    B --> C[Addition result]
    B -. Inspect .-> D[Receive request]
    D --> E[Check availability]
    E --> F[Create item]
    F --> G[Position and select]
```

The qualification produced:

- **21 behavioral observations** across seven controls.
- **15 matching fixture checks** for the resolved scenario.
- **213 execution steps** attributed to that obligation.
- **565 remaining steps** explicitly outside the example's scope.
- **14 additional passing tests** of the resolution rules using an inventory domain.
- Byte-identical results across repeated executions.

I also changed the capacity threshold from 64 to 65 in an isolated copy of the SEJ. Every existing step binding still resolved by name. The behavioral contract detected the violation.

That demonstrates why semantic verification must survive implementation changes.

## 6. Where this belongs in `sfx-platform`

I inspected the latest implementation at [commit 6f74cd01](https://github.com/BPMSoftwareSolutions/sfx-platform/commit/6f74cd01a3070a4b7ced1f6dbafcc5ac37e09961). We've already implemented much of the necessary foundation.

| Existing component | Required evolution |
|---|---|
| `read-code-into-circuit` | Produce normalized behavioral facts alongside execution mechanics. |
| `feature-spec.schema.json` | Link authoritative obligation, policy and contract identities. |
| `propose-project-scenarios` | Resolve boundaries through versioned declarative rules. |
| `project-scenarios.schema.json` | Preserve the scenario projection and revision bindings. |
| `scenarios.js` | Validate binding content and exhaustive assignment. |
| `verify-scenario.js` | Continue evaluating independently observable outcome variants. |

The current [project scenarios specification](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/main/docs/frontend-kernel/project-scenarios.md#the-agents-proposal) explicitly delegates grouping events into obligations to a model.

**That is the architectural dependency will remove.**

The resolution rules belong in the estate through the capability catalogue. The existing kernel resolves them. The platform consumes the results. No additional architectural component is necessary.

## 7. The resulting engineering flywheel

Every previously unresolved obligation that an engineer establishes becomes a durable, governed declaration available to subsequent conversions.

Over time, SideFX accumulates reusable knowledge of behavioral contracts, interactions, state transitions, policies and fulfillment evidence.

The measurable objective becomes increasing deterministic resolution coverage while maintaining semantic fidelity.

\[
\text{Resolution coverage}=
\frac{\text{Resolved behavioral obligations}}
{\text{Identified behavioral obligations}}
\]

Track unknown discovery coverage separately so undiscovered behavior cannot inflate that metric.

A frontier model can remain available for optional interpretation and authoring assistance. Disabling it must leave scenario identities, boundaries, bindings and verification results unchanged.

## Engineering deliverables

- SideFX-Deterministic-Scenario-Resolution.md[SideFX-Deterministic-Scenario-Resolution.md](sandbox:/workspace/scratch/3ea86bd16dff/SideFX-Deterministic-Scenario-Resolution.md) — Proposed architectural contract, resolution rules and implementation sequence.
- SideFX-Scenario-Qualification.zip[SideFX-Scenario-Qualification.zip](sandbox:/workspace/scratch/3ea86bd16dff/SideFX-Scenario-Qualification.zip) — Executable qualification, behavioral feature declaration, native scenario projection, tests and recorded evidence.

The qualification covers one editor obligation with an explicitly authored feature profile and simulated browser environment. It establishes the feasibility of the approach. Universal language coverage, live catalogue integration and production qualification remain unimplemented. I haven't modified the repository.

**The fundamental architectural principle is that intelligence can help discover meaning, but declared behavioral contracts must govern how meaning is resolved.**