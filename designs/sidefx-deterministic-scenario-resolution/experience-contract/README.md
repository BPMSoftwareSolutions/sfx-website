# The engineer’s experience contract

[Scenario-Driven Architecture](../../../docs/scenario-driven-architecture.md#the-law) governs this design. The owner adopted the principle on 22 December 2026. The [original statement](owner's%20original%20statement.md) puts the user’s experience first. The [service contract](../data/experience-contract.json) carries that goal into the design and each downstream consumer.

The engineer starts with a repository of code and asks the SideFX agent to transform it. The [three scenes](../README.md#the-scenes) are **Transform**, **Verify** and **Publish**, in that order. The [original review](review.md) records the earlier design. Its six demonstrations, proposed patches and counts are historical evidence. Where any example or instruction conflicts with the engineer’s experience, correct the downstream work.

## Apply the same rule at every entry

1. **Design.** The canonical feature owns the actor, goal, conditions, Event and recognizable outcomes. Scene and beat identities point to the claims they demonstrate. Each visible status is conditional on its own evidence. Preserve plain human language. Display the feature reference on inspection rather than exposing internal IDs in user copy.
2. **Service.** Declare the goal, consumer, interfaces, responsibilities and acceptance criteria. One scene may express several scenarios. Several scenes can be views of one service. The micro frontend and backend fulfill the same contract. Each downstream participant, including each agent and model, has a consumer contract naming what it consumes and produces, the scenario it serves, the limits of its authority and how its work is verified.
3. **Composition.** Trace every consumed Input to its origin and every Product to its consumer, declared external boundary or terminal obligation. Preserve the operation that calls, the result the caller consumes, the guard that permits it and the original obligation. Keep selection, fan-out, convergence and bounded returns distinct. Never generate edges from scene or source order.
4. **Modernization.** On import, the agent inventories public behavior and effects, infers competing explanations, proposes contracts, supplies distinguishing fixtures and repairs candidates within the authorized scope. A distinct consumer, precondition, bounded responsibility and independently testable outcome justify a scenario. Mechanical code remains subordinate. Apply the same test to a new feature or an existing implementation. A method may serve many scenarios and a scenario may span many methods.
5. **Recomposition.** Check every relationship and every change in observable ordering. A claim that must precede a network effect must still precede it. A shared identity check invoked three times remains three obligations to recheck at the required moments. Evaluate normal, refused, uncertain, interrupted and concurrent paths. Preserve the original implementation until the required evidence and replacement authority exist.
6. **Evidence.** Verify the intended experience and original behavior separately. Record approved departures from legacy behavior. Compare output, durable state, side effects, order, multiplicity, forbidden effects and user disclosure. Invalidate affected evidence by dependency, then follow the impact to every consuming scenario and upstream goal. Ordinary fixture success is scoped to its cases. A formal claim names a property, assumptions, domain, method and evidence.
7. **Change control.** A changed feature invalidates dependent claims for review. A changed embedder, binding or implementation reopens the affected parity and experience checks. Retain previous evidence against its own revision. Never let a generated caption, model answer or successful provider call authorize its own claim.

## How the contract reaches the work

- The [canonical feature](../data/experience-contract.json) describes the engineer’s request. Each feature discovered in the repository describes a consumer’s need. The [shared schema](../../circuit-maintenance/contracts/experience-contract.draft.schema.json) connects the service, its feature and its consumers.
- The [scene data](../data/scenes) binds each beat to a scenario and its obligations through `serves`. The [shared player](../../language-foundry/js/player.js) shows the reference beside the caption. A caption describes the work. The evidence establishes that the work happened.
- The [design check](../scripts/check.mjs) and [integration coverage](../../../docs/integration/README.md) must trace every beat in both directions. When scenes change, their digests, references and affected evidence must follow. A passing check against an earlier scene set cannot validate the current experience.

## Limits of the original review

The [earlier demonstrations](../README.md#where-the-six-earlier-scenes-belong) explain the resolver and assembly. They establish no claim that the complete repository was transformed, verified or published.

The separate [Foundry approval example](../../sidefx-foundry/data/boundary.json) explored two contenders, each with one conditional claim and one opportunity to send. Its six orderings establish the result only within those bounds. The negative control allowed both claims. The example makes no claim about database isolation, crash recovery, exact delivery or Java in general.
