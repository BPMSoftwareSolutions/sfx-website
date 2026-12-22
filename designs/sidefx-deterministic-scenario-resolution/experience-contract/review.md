**The user experience is the first upstream contract in Scenario-Driven Architecture.**

That is the architectural principle we need to make explicit throughout SideFX. Our previous discussion started one altitude too low by beginning with the conversion of code into scenarios.

The architecture begins with the experience someone is trying to achieve. Everything downstream exists to fulfill that experience.

## 1. The complete contractual hierarchy

```mermaid
flowchart TD
    A[User goal] --> B[Experience contract]
    B --> C[Canonical feature]
    C --> D[Service]
    D --> E[Design scene / Micro frontend]
    D --> F[Integrated capability circuit]
    E --> F
    F --> G[Scenario A]
    F --> H[Scenario B]
    F --> I[Scenario C]
    G --> J[Execution responsibilities]
    J --> K[Mechanics]
    K --> L[Providers]
    L --> M[Physical effects]
    M -. Evidence .-> G
    G -. Outcome verification .-> B
```

Every level has three fundamental questions to answer.

- **Upstream** — What obligation am I fulfilling, and for whom?
- **Downstream** — What responsibilities must I consume or delegate to fulfill it?
- **Evidence** — How do I establish that the promised result became true?

This applies recursively throughout the ontology.

## 2. The design surface becomes contractual

A scene in `sfx-website` must be a consumable representation of a canonical feature.

| Design element | Canonical authority |
|---|---|
| User objective | Experience contract |
| Scene | Service experience |
| Chapter | Related responsibilities |
| Interaction | Scenario Event |
| Displayed data | Input or Product contract |
| Caption | Canonical feature or scenario meaning |
| Success indication | Verified Outcome |
| Error indication | Declared refusal or failure variant |
| Micro frontend | Realization of the service experience |

A scene can encompass multiple scenarios. Those scenarios can compose a logical service delivered through a micro frontend and supported by multiple backend services.

The canonical feature remains the shared authority across those surfaces.

## 3. Modernization becomes architectural reconstruction

Our hypothetical thousand-line method is an excellent example.

An agent should approach that method by asking:

1. What experience ultimately requires this behavior?
2. What independent responsibilities are concealed within it?
3. What does each responsibility consume and establish?
4. Which responsibilities depend on one another?
5. Which responsibilities have independently verifiable outcomes?
6. How should they be recomposed into a monotonic circuit?
7. Does the reconstructed composition fulfill the original experience?

A thousand-line method could legitimately yield 30 scenarios with five providers each. Those quantities emerge from the obligations discovered.

**The architecture determines the decomposition. The legacy implementation supplies evidence for discovering it.**

## 4. Formal verification becomes compositional

Each extracted obligation becomes an opportunity for computational verification.

| Verification scope | What must be established |
|---|---|
| Scenario | Its Outcome satisfies its postcondition |
| Provider | Its result satisfies the consuming contract |
| Connection | The upstream Product satisfies the downstream Input |
| Composition | Combined scenarios fulfill the parent obligation |
| Modernization | Original and reconstructed behavior are reconciled |
| Experience | The user receives the promised result |

Fixtures establish behavior for exercised cases. Exhaustive bounded exploration establishes behavior within its defined bounds. General formal proof requires a property and a sound verification method covering the claimed domain.

SideFX already distinguishes those verification standings.

## 5. We've applied this to the actual repositories

We've examined the current `sfx-website` and `sfx-platform` sources.

Their scenario-resolution design already has identical structural coverage maps. We've extended that example into a proposed experience contract covering:

- **6 design scenes**
- **17 chapters**
- **66 contract-linked captions**
- **15 revised agent messages**
- **9 proposed review scenarios**
- **8 existing subject feature specifications**

We've also examined Foundry's actual `WorkbenchService.approve()` modernization example. It already identifies six distinct responsibilities.

We've tested a bounded concurrency model across all six legal inter-leavings of two competing approvals. Each preserved the single-submission invariant under an atomic conditional claim. Removing that condition exposed duplicate submissions.

That is a practical illustration of the engineering value we're describing.

## Durable architecture and engineering materials

We've captured the proposed architectural clarification, including an expandable comparison of all 66 existing and revised captions.

**:chatgpt-content-reference{index="0"}[SideFX-Experience-Contract.html](sandbox:/workspace/scratch/3ea86bd16dff/SideFX-Experience-Contract.html)**

The engineering package includes the canonical feature draft, traceability mapping, modernization decomposition, caption patch and executable verification checks.

**:chatgpt-content-reference{index="1"}[SideFX-Experience-Checks.zip](sandbox:/workspace/scratch/3ea86bd16dff/SideFX-Experience-Checks.zip)**

The structural checks passed, and the caption patch applied cleanly to a local copy. Browser rendering could not be verified in this environment. The work covers the selected design and Foundry example. Neither repository has been changed or deployed.

---

## The architectural law I would establish

> **Every artifact in Scenario-Driven Architecture must be traceable upstream to the experience it exists to fulfill and downstream to the contracts, responsibilities, circuits and physical effects that fulfill it. Evidence must return through those same identities to establish experience closure.**

This must govern greenfield development, design authoring, modernization, refactoring, integration, agentic engineering and verification equally.

**One ontology. One contractual lineage. From human intent through physical realization and back to verified experience.**
