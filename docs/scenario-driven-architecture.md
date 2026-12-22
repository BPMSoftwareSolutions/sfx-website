# Scenario-Driven Architecture: the experience is the first upstream contract

This is SideFX's governing principle. It stands above every other rule in this repository, and every design, plan, build, refactor, modernization, integration and agent is held to it. Anything written before it, whether a design, an implementation, an integration plan or a record, is evidence of what exists, never precedent. Where one differs, it is brought under the principle. Nothing new is modeled on it.

## The owner's statement

The owner, 2026-12-22, word for word:

> So, let me be clear that in this ontology, everything has an upstream, downstream flow. There should be no disconnect from that. So that means even from the design surface, from a UX perspective, that's our first upstream flow is from a user perspective, a user experience. What is that experience should be? That's the first contract. That's upstream. Then everything downstream, fulfilling that contract are downstream contracts, downstream flow, downstream circuits. So from the scenario perspective, when we're looking at this canonically, anything that we build, anything that we refactor, any type of modernization needs to fully establish the upstream, downstream flow. Now, we have worst case scenarios where you have methods that have a lot of code in them. Let's say I got a method. The method got about a thousand lines of code in it. It's a mess. But nonetheless, if we take a look at that method and break it down effectively, one, it's trying to fulfill different things. We'll notice that it's trying to fulfill different responsibilities. So those responsibilities turn into scenarios. And so we figure out what those responsibilities are and the obligations, whether that is trying to fulfill. And we establish what the upstream, downstream flow should be agentically. And that establishes the obvious scenario circuits where we can have actual input event with its providers providing the data and then the outcome for each of those. So that thousand lines of code for one method may turn into 30 scenarios with five providers each. But the nice thing is is that formal verification is achievable because every last one of those responsibilities have computational capability where we can actually determine through calculation formal verification of its outcomes. And that could be easily done through the fixtures. So this is a, this is the flow that we need to be doing. And even the design surface right now in the SFX website, instead of just random captions, all of that needs to be canonical. It needs to be speaking the language of the canonical feature that each scene is describing (gherkin). Each scenario/use case in the scene must describe the canonical feature given (input) when (event) then (outcome). So, and I may have a scene that has multiple scenarios in it. I would look at that as a service. A micro front end service. Or a microservice. I'm looking at that as a service. And that's how we can establish achieving a specific goal and relating that goal to a service. And also to a micro front end. And so we're going to get a lot more canonical and connected to upstream contract all the way downstream. That needs to be our gospel throughout the entire ontology, throughout the entire architecture. We need to stick to that because that way we won't have drift and everything will be intentional all the way from design all the way through implementation and integration. And then our agents that are built inside the system to actually do modernization work and to actually extract code from the GitHub repos, now it's also playing by this exact same rules, by the exact same laws of decomposition and recomposition. Reconstructing things to have real true meaning in a scenario-driven architecture

And, the same day: “We need to make these principles durable and unmistakable as guiding principles so that legacy designs and implementations don't drown these principles out.”

The discussion that worked the statement through, and its first application, are kept in [designs/sidefx-deterministic-scenario-resolution/experience-contract](../designs/sidefx-deterministic-scenario-resolution/experience-contract/README.md).

## The law

> Every artifact traces upstream to the experience it exists to fulfill and downstream to the contracts, responsibilities, circuits and physical effects that fulfill it. Evidence returns through those same identities to establish that the experience was delivered.

It governs greenfield work, design, modernization, refactoring, integration, the agents inside the system and verification alike. There is one ontology and one line of contracts, from what a person intends down to what physically happens, and back to a verified experience.

```mermaid
flowchart TD
    A[User goal] --> B[Experience contract]
    B --> C[Canonical feature]
    C --> D[Service]
    D --> E[Design scenes and the micro frontend]
    D --> F[Integrated capability circuit]
    E --> F
    F --> G[Scenarios]
    G --> J[Responsibilities]
    J --> K[Mechanics]
    K --> L[Providers]
    L --> M[Physical effects]
    M -. Evidence .-> G
    G -. Outcome verification .-> B
```

Every level answers three questions:

- **Upstream.** What obligation am I fulfilling, and for whom?
- **Downstream.** What responsibilities must I consume or delegate to fulfill it?
- **Evidence.** How do I establish that the promised result became true?

## It governs every kind of work the same way

1. **Design.** A design starts from its experience contract: who the experience is for, what they must accomplish, and the canonical feature that speaks for it, with its actor, goal, conditions, Event and outcomes. A scene is a view of a service. Every scenario or use case a scene holds is described as the canonical feature's scenario in Gherkin: Given its input, When its event, Then its outcome. Each beat names the scenario it demonstrates, and its caption speaks that scenario's language in plain words, never internal ids. The reference sits beside the caption and is shown on inspection. Each status the screen shows is conditional on its own evidence.
2. **Service.** A scene that holds several scenarios is a service, a micro frontend and the microservices behind it, declared by its goal, its consumer, its interfaces, its responsibilities and its acceptance. Several scenes can be views of one service. A micro frontend and a backend realize different sides of the same contract, and a deployment boundary between them needs a reason of its own. Every consumer downstream of the experience contract holds a consumer contract of its own, the agents and models that do the work included: what it consumes and produces, the scenarios it serves, its Given, When and Then, what it must never do, and how it's proven. The owner, 2026-12-22: “Every downstream consumer from the original upstream experience contract must have a consumer contract, including the agents involved in the transformation.”
3. **Composition.** Every input a scenario consumes traces to its origin, and every product it makes traces to its consumer, a declared external boundary or a terminal obligation. A connection keeps the operation that calls, the result the caller consumes, the guard that permits it and the obligation it serves. Selection, fan-out, convergence and bounded returns stay distinct. No edge is made from scene order or source order.
4. **Modernization.** The agents inside the system decompose code by this law. On import, the agent inventories public behavior and effects, infers competing explanations of the responsibilities behind them, proposes each as a contract with the fixtures that tell the explanations apart, and repairs candidates within the authorized scope. A rule decides which explanation holds, and only the governing process admits it. A distinct consumer, precondition, bounded responsibility and independently testable outcome justify a scenario. Mechanical code stays subordinate to the obligations it serves: a method may serve many scenarios, and a scenario may span many methods. The same test applies to a new feature and to an existing implementation. A thousand-line method may become thirty scenarios with five providers each. Those numbers come from the obligations discovered, never from the code's shape.
5. **Recomposition.** Every relationship, and every change in observable ordering, is checked. A claim that must precede a network effect still precedes it after recomposition. A shared check invoked three times stays three obligations to recheck at the moments they're required. Normal, refused, uncertain, interrupted and concurrent paths are all evaluated. The original implementation stays until the required evidence and the authority to replace it exist.
6. **Evidence.** The intended experience and the original behavior are verified separately, and an approved departure from legacy behavior is recorded. Verification compares output, durable state, side effects, order, multiplicity, forbidden effects and what the person is told. A change invalidates the evidence that depends on it, and the impact is followed to every consuming scenario and upstream to the goal. Verification has standings. A fixture establishes behavior for the cases it exercises. Exhaustive bounded exploration establishes behavior within its stated bounds. A formal claim names its property, its assumptions, its domain, its method and its evidence. Every responsibility has computational capability, so its outcomes can be calculated and verified by its fixtures.
7. **Change control.** A changed feature reopens the claims that depend on it. A changed binding, embedder or implementation reopens the parity and experience checks it affects. Earlier evidence is kept against its own revision. A generated caption, a model's answer or a successful provider call never authorizes its own claim.

## It takes precedence over what came before

- **Legacy is evidence, never precedent.** A design, plan, implementation or record written before 2026-12-22 shows what exists. It doesn't show what's right. No agent cites one to argue against this principle, and no new work is modeled on one that doesn't hold to it.
- **A difference is a deviation to correct, never a decision to hand back.** Where existing work disagrees with the principle, the work is brought under it ([AGENTS.md rule 1](../AGENTS.md)).
- **A design that holds no experience contract owes one.** Every integration plan's coverage map counts it (`experience: "owed"` on the design, `totals.owed`). It is brought under the principle in the piece of work that next changes its scenes, its captions rewritten to speak its feature.
- **An implementation follows the experience contract its design carries.** Where the code an integration plan names differs from it, that code is what gets modernized.

## How it is held

The principle is held by contracts and checks, so prose alone never carries it:

- **The experience contract** ([designs/circuit-maintenance/contracts/experience-contract.draft.schema.json](../designs/circuit-maintenance/contracts/experience-contract.draft.schema.json)) is shared by every design. A design keeps it as `data/experience-contract.json`. It holds the service (its consumer, goal, surface, the sides that realize it and what is settled about its boundaries) and the canonical feature, held to circuit maintenance's feature-spec contract.
- **Every consumer holds a consumer contract** ([designs/circuit-maintenance/contracts/consumer-contract.draft.schema.json](../designs/circuit-maintenance/contracts/consumer-contract.draft.schema.json)). The experience contract lists its consumers, each with its kind (agent, model, capability, platform or module), its side, the contracts it consumes and produces by id, the scenarios it serves, its Given, When and Then, what it must never do, and how it's proven. An agent or a model holds at least one `never` and is proven by the agent loop. The design's check derives the flow from those ids: every contract consumed is the input or another consumer's product, every product is consumed or is the outcome, and every consumer stands on a path from the input to the outcome.
- **Every beat names what it serves.** In a design that holds an experience contract, its scene contract requires `serves` on every beat: the feature's scenario the beat demonstrates and the obligations it touches. The design's check holds it both ways. Every beat serves a scenario of the feature, every scenario and every obligation is demonstrated by a beat, the feature's story is for the service's consumer, and whatever realizes the service and the feature's providers is what the design's needs are met by.
- **Captions speak the feature, to be heard.** A beat's caption says the scenario's meaning in plain words and is measured against the speech policy ([src/policy/video-production.json](../src/policy/video-production.json) `speech`). The scene player draws the reference beside it, the scenario in Gherkin (Given its input, When its event, Then its outcome) shown on hover or keyboard focus and never read out (`lc.serves` in [the shared player](../designs/language-foundry/js/player.js)). A design's review page shows each use case with the scenarios its scene demonstrates, in the same Gherkin.
- **Every integration plan carries it to sfx-platform.** The coverage map names each design's experience contract by service, feature and digest, and each beat's `serves` ([docs/integration/scripts/coverage.mjs](integration/scripts/coverage.mjs)). Its `--check` fails on a beat that serves a scenario its design doesn't hold, or that serves none in a design that holds one. sfx-platform's evidence ledger records the reference it drew beside each caption (`reference`), and the verifier holds it.

## Where it stands

- [Transform a repository into scenario circuits](../designs/sidefx-deterministic-scenario-resolution/README.md#the-scenes) applies the principle to four goals in SideFX. **Transform** turns the entire repository into canonical features and executable, monotonic scenario circuits. **Verify** checks each outcome and handoff with computational fixtures. **Publish** persists the verified features and circuits in cloud storage. **Execute** runs a published circuit through its bound kernels with the engineer’s input and traces the resulting effects back to the consumer.
- [Foundry](../designs/sidefx-foundry/README.md)'s approval modernization decomposes `WorkbenchService.approve` into six responsibilities, each with what it requires and what it establishes, down to the approving engineer who consumes the result.
- The coverage maps in [docs/integration/coverage](integration/coverage) count every other design plan by plan, as `owed`.
