The foundational invariant is that **every capability follows the same declared lifecycle, regardless of what it does**. Its purpose, contracts, dependencies, composition and acceptance criteria vary. The mechanisms for constructing, authorizing, executing, verifying and evolving it remain consistent.

This is already established in our Capability Authoring SLA and Product Contract (sfx-platform's `docs/sla/authoring-sla.md` and `docs/sla/product-contract.md`, named here and not linked: nothing in this repository links sfx-platform, [AGENTS.md](../../AGENTS.md) rule 8).

## 1. Foundational invariants

| Invariant | Requirement |
|---|---|
| **Canonical identity** | Every capability, scenario, declaration, revision, run and observation has a traceable identity. |
| **Explicit purpose** | Every capability declares its intent, responsibility, expected outcome and acceptance criteria. |
| **Bounded responsibility** | Every scenario expresses Input → Event → Outcome, with explicit admissible conditions. |
| **Contract completeness** | Inputs, transformations, dependencies, bindings, effects and outcomes are explicitly declared. |
| **Deterministic construction** | The same admitted declarations produce the same structural derivation and validation results. |
| **Composability** | Capabilities can participate in larger capabilities through compatible, declared contracts. |
| **Authority containment** | Every operation and effect remains within the authenticated principal's authorized scope. |
| **Revision integrity** | Execution resolves against an identifiable, authorized revision and its dependencies. |
| **Observability** | Every execution produces sufficient evidence to establish what happened, how and why. |
| **Recoverability** | Completed work survives interruption. Execution resumes from the first unfinished obligation. |
| **Retry integrity** | Repeating an operation cannot silently duplicate its effects. |
| **Evidence-based fulfillment** | Completion requires evidence that the original acceptance criteria were satisfied. |
| **Boundary independence** | Capability-specific behavior is introduced through declarations while the API host and SDA kernel remain stable. |

## 2. The invariant capability lifecycle

Every capability should move through the same lifecycle, with explicit evidence supporting each transition.

| Stage | Required result |
|---|---|
| **Discover** | Establish whether an existing capability or composition satisfies the need. |
| **Specify** | Retain the feature, scenarios, promise and acceptance criteria. |
| **Declare** | Establish canonical contracts, mechanics, dependencies, bindings and composition. |
| **Validate** | Establish structural completeness, compatibility and executable resolution. |
| **Authorize** | Bind permitted effects to the actor, scope and applicable revisions. |
| **Publish** | Produce an identifiable, immutable candidate. |
| **Activate** | Select the qualified revision for operational use. |
| **Resolve** | Demonstrate that the intended caller can discover and select it. |
| **Execute** | Perform the declared behavior under authorized conditions. |
| **Observe** | Retain inputs, decisions, effects, outcomes and execution evidence. |
| **Verify** | Compare actual observations with declared expectations. |
| **Fulfill** | Establish that the original request was satisfied and its result delivered. |
| **Evolve** | Introduce a new revision while preserving historical identities, evidence and lineage. |

Recovery, reconciliation and authority checks apply throughout this lifecycle.

## 3. The architectural invariants

The five components retain their responsibilities across every capability.

| Component | Invariant responsibility |
|---|---|
| Estate database | Declarations, composition, routing, lifecycle, qualification and fulfillment rules. |
| Identity database | Identity, authority, conversations, runs, checkpoints and evidence. |
| SFX platform | Presentation, interaction and consumption of published projections. |
| API host | Authentication, generic admission, catalogue delivery, reads and streams. |
| SDA kernel | Execution of admitted declarations and return of observations and receipts. |

A missing capability requires additional declarations. A missing dependency requires a declared realization. A missing lifecycle operation requires a declared operation.

The same principle applies recursively to the capabilities that create and maintain other capabilities.

## 4. The distinction between readiness states

These states must remain independently provable.

| State | What it establishes |
|---|---|
| Declared | Its canonical definition exists. |
| Complete | Its applicable structural and contractual obligations are satisfied. |
| Published | An identifiable candidate exists. |
| Active | A particular revision has been selected. |
| Available | An authorized caller can resolve and use it. |
| Verified | Its declared behavior has been demonstrated. |
| Fulfilled | The original objective has been satisfied. |

Our coding-agent work illustrates why this matters. Generation 49 passed all 66 activation fixtures, yet the lease question remained unfulfilled.

## 5. What this means for implementation

We should establish a reusable set of **foundational capabilities** that implements these invariants across the estate:

- Discover and resolve capabilities.
- Declare and compose capabilities.
- Validate completeness and compatibility.
- Resolve dependencies and authority.
- Publish, activate and revise declarations.
- Execute and retain observations.
- Verify scenarios and outcomes.
- Reconcile effects and resume unfinished work.
- Establish fulfillment.

Each foundation must be verified through the declarations that provide it and their operational results. A separate catalogue entry is unnecessary when existing declarations already provide the behavior.

**The coding agent should consume these same foundations that every other capability uses.** Once established, implementing another capability becomes predominantly a matter of declaring its particular behavior, composing existing capabilities and proving its acceptance criteria.

That is the architectural leverage we should be pursuing.
## 6. The hard parts

The owner, 2026-12-10, asking for a use case and a scene for each:

> The hardest part is **declaring the underlying capabilities that make each catalogue command genuinely executable**.
>
> Publishing and activating commands is straightforward. We've proven that through generation 49. The remaining complexity lies in the declarations behind them.
>
> | Command | Main implementation challenge |
> |---|---|
> | `author-capability` | Compile, validate, compose and store complete declarations with authoritative digests. |
> | `verify` | Execute declared scenarios across supported languages and retain comparable evidence. |
> | `run-code-on-examples` | Safely evaluate supplied code and capture actual outcomes. |
> | `read-repository-into-circuits` | Derive capabilities, dependencies and circuit groups from an entire repository. |
> | `run-application-on-examples` | Verify application behavior across interconnected capabilities. |
> | `propose-repository-change` | Demonstrate behavioral parity and produce an authorized pull request. |
>
> The other significant challenge is the agent's own decision-making. We proved that it can resume a retained objective, but after 64 turns it still hadn't answered the lease question. Its selection and fulfillment declarations need improvement.
>
> **There is no architectural ambiguity.** All of this belongs in catalogue and estate declarations. The API host and SDA kernel remain unchanged.
>
> I've spent too much time validating existing functionality relative to implementing the missing declarations. That balance needs to change.

The owner corrected the `propose-repository-change` row of that table on 2026-12-11:

> That pull request idea must have been invented by the agent that addressed my request for the parity between desktop and web application. A pull request process has not been introduced as a desired design element by me. I know what fuels my fire, and it is certainly not more friction. When the time comes that we need to integrate the pull request process, then fine. I'll gladly do so because I will see an immediate need for the end user. But at the moment, we have enough overhead.

The design carries no pull request process until the owner calls for one. `propose-repository-change` shows behavioral parity (`show-behavioral-parity`, which the command calls directly) and hands the person the change, written into the repository where the code lives, with its tests passing. Nothing is opened, nothing waits for a review, and there is no branch or pull request step.
