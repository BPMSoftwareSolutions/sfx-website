**The main finding: JEV already gets substantial use and makes consequential decisions. Its opportunity is to take a stronger role in checking that the generated scene actually expresses the requested business behavior. The explicit fidelity review currently belongs to `ask-model`.**

## 1. What the orchestration actually does

For a business scene such as the warehouse, the current flow is:

```mermaid
flowchart TD
    A["Scene description"] --> B["JEV: choose scene grammar"]
    B --> C["ask-model: director's brief"]
    C --> D["ask-model: compose plan"]
    D --> E["ask-model: review fidelity"]
    E -->|"Gaps: repair plan"| D
    E -->|"No gaps"| F["JEV: types, assets and grounding"]
    F --> G["Assemble and check scene"]
    G -->|"Findings: repair plan"| D
    G -->|"Checks pass"| H["Retain scene"]
```

Each generative station has its own JSON validation and repair conversation. The plan’s conversation also receives findings from later assembly. That is a functioning agent loop: it retains previous answers and feedback, checks the output, and stops when the answer or findings stop progressing. [Conveyor](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/server/workbench/learning-scene-conveyor.js#L234-L297) · [Agent loop](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/lib/learning-scene-agent.js#L67-L126)

### JEV is already comparable by invocation count

These are the baseline calls for a successful first pass through each current scene path:

| Scene path | `ask-system-one` | `ask-model` |
|---|---:|---:|
| Teaching pattern | 2: grammar and pattern selections | 0 |
| Capability estate | 2: grammar and estate typing | 1: compose plan |
| Business world | At least 3: grammar, structure, grounding; additional calls for kit selection and question batches | 3: brief, plan, fidelity review |

World typing batches questions in groups of 40, so one typing stage can involve several JEV runs. Repairs, retries, and reuse change the actual number of admissions. [Station orchestration](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/server/workbench/learning-scene-conveyor.js#L164-L285) · [Batch policy](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/policy/learning-scene-world-questions.json#L117-L118)

So your expectation is already substantially reflected in the **amount of participation**. The more useful question is **which fidelity decisions each capability owns**.

## 2. JEV’s decisions already affect the scene deeply

JEV is doing much more than assigning visual labels.

| Area | What JEV decides | Effect on the generated scene |
|---|---|---|
| Scene grammar | Pattern, estate, or business world | Selects the entire construction path |
| Objects and machines | Which declared kind represents each part | Determines the geometry and rig used |
| Information flow | Invocation, event, return, evidence, dependency, cancellation | Determines the meaning of the connections |
| Characters | Existing person or new person, figure, voice | Establishes cast identity and presentation |
| Asset composition | Applicable clothing, color, prop, fitting, motion choices | Composes variations from the existing kit |
| Business decision | Which option holds the governing rule | Influences how the learner’s decision is evaluated |
| Conditions and observations | Which declared condition applies and what can demonstrate it | Shapes the teaching simulation and its interpretation |
| Evidence grounding | Which lesson passages explain and support an option | Connects decisions to retained teaching sources |
| Generated estate mechanics | Operation kinds, binding inclusion and state, call kind, stopping point, outcome, publication, concurrency | Shapes the circuit and its playback |

Those choices are consumed by assembly. For example, the option JEV identifies as holding the rule affects the training decision; its object choices drive the spatial representations; and its link classifications become the graph’s edge meanings. [World questions](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/lib/learning-scene-world-plan.js#L230-L311) · [World assembly](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/server/workbench/learning-world-episode.js#L97-L183) · [Estate questions](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/server/workbench/learning-scene-estate.js#L51-L79) · [Kit selection](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/policy/learning-world-kit.js#L118-L151)

**That is meaningful semantic responsibility.** JEV already helps determine what the scene’s objects, connections, decisions, and evidence mean.

## 3. The biggest gap: JEV mostly judges what the generated plan already contains

The world typing request builds its questions by iterating over the plan’s existing parts, machines, links, people, options, and beats. That means an omission in the plan can also become an omission in the questions.

For example, if the description requires a carrier handoff and the generated plan leaves it out, JEV receives no general requirement question asking whether that handoff is represented. It classifies the links and beats that exist. The explicit check for missing requested behavior is performed by the `ask-model` fidelity station. [Question construction](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/lib/learning-scene-world-plan.js#L230-L265) · [Fidelity review instructions](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/policy/learning-scene-world-questions.json#L194-L205)

There are two consequences:

- **The generative capability proposes the plan and supplies its explicit completeness review.** Those are separate conversations, but they use the same capability boundary.
- **The semantic review happens before JEV’s selections and final assembly.** It does not inspect the scene after those selections have changed its representations, interpretations, and training behavior. [Review and assembly order](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/server/workbench/learning-scene-conveyor.js#L257-L297)

This is where I would expand JEV’s role.

For the warehouse, JEV could answer explicit questions grounded in the original request:

| Requirement | Typed judgment needed |
|---|---|
| Inventory must be allocated before fulfillment | Does the represented execution preserve that prerequisite? |
| A robot fails while carrying an urgent order | Does a beat represent the affected robot, order, failure, and resulting interruption? |
| Another robot, a human, or a delay are available responses | Are all three choices represented with distinct consequences? |
| Independent work continues during recovery | Does the choreography preserve that concurrency? |
| Fulfillment requires carrier handoff | Does the scene establish that evidence before counting the order as fulfilled? |
| Ports and provider bindings are inspectable | Do the represented connections identify the requested interfaces and relationships? |

These would be proposed judgments such as **supported, missing, contradicted, or not established**, with references to the relevant scene elements.

The critical design point is that the checklist must come from the **original request**, with its source text retained. A checklist derived only from the generated plan will inherit the plan’s omissions.

## 4. Repair currently goes back to `ask-model`, even when a JEV selection caused the problem

This is the most concrete orchestration improvement I found.

The world assembler checks whether a selected object’s rig supports the actions required by the plan. If it does not, assembly produces a finding. The conveyor then sends that finding to the **plan-generating conversation**. It does not first return the incompatible selection to the JEV typing station. [Rig compatibility check](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/server/workbench/learning-world-episode.js#L196-L211) · [Repair destination](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/server/workbench/learning-scene-conveyor.js#L275-L297)

Consider a hypothetical case:

1. The plan correctly requires a machine to perform an action.
2. JEV selects a representation whose rig cannot perform it.
3. Assembly identifies the incompatibility.
4. `ask-model` is asked to revise the plan.

The repair may then change valid business choreography when the appropriate correction is a different representation.

**Feedback should return to the decision that needs correction.**

| Finding | Appropriate repair destination |
|---|---|
| Required business step or participant is missing | `ask-model` composition |
| Object or rig selection is incompatible with required work | `ask-system-one` selection |
| Link meaning conflicts with its described responsibility | `ask-system-one` semantic typing |
| Requested behavior exceeds what the scene contract can express | Explicitly identify the representation gap |
| Geometry or label arrangement fails a mechanical rule | Deterministic arrangement or the plan field responsible |

The current loop already has the machinery for collecting findings and repeating work. Making that feedback more precise would help both capabilities spend their work on the right problem.

## 5. Type safety is enforced; semantic uncertainty is only partly represented

The typed-answer harness verifies:

- The returned status is `ANSWERED`.
- The answer holds its schema.
- Each requested question has the expected answer kind.
- Each choice belongs to that question’s declared options.

Those are useful guarantees. They establish that the response is usable by the consumer. [Typed-answer validation](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/server/workbench/learning-scene-conveyor.js#L109-L116) · [Typing loop](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/server/workbench/learning-scene-conveyor.js#L164-L199)

For choice answers, confidence and probabilities are optional, and the conveyor does not use them to distinguish an ambiguous selection from a clear one. More significantly, some consequential questions offer no way to say that none of the candidates fits. The retained-event routing questions, for example, require one of the plan’s existing links for each event. [Answer contract](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/contracts/workbench/scene-conveyor/system-one-answer.schema.json#L37-L89) · [Event-link questions](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/lib/learning-scene-world-plan.js#L263-L265)

The available teaching interpretations are also scoped to the world policy’s fixed lesson, **R01.1**. That is deliberate in the current implementation. As the builder expands into more business settings, that vocabulary determines which exercises, conditions, and supporting passages JEV can select. [Lesson binding](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/policy/learning-world-kit.js#L162-L203)

I would address this through **explicit no-fit or insufficient-evidence answers at consequential decisions**, followed by targeted repair. Probability thresholds should come from observed performance; adding an arbitrary confidence cutoff would provide little assurance.

## 6. Ports, bindings, and physical actions expose another fidelity constraint

Your emphasis on binding matters here.

In the **description-generated estate scene**, assembly currently creates one synthetic `input` port and one synthetic `outcome` port per capability, with generated sample contract names. Proposed provider bindings connect those endpoints. JEV decides whether a binding is stated, its displayed state, and its call kind. It is not selecting among detailed, actual operation-specific port and slot identities in this path. [Generated ports and bindings](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/server/workbench/learning-scene-estate.js#L119-L159)

The business-world plan has a similar limit in its physical action vocabulary:

- A move identifies **who** moves and **where**.
- An action identifies **who** acts and one of `works`, `fails`, `points`, or `worries`.

It does not express a general manipulation relationship such as “this worker transfers this parcel into this truck” through an action with the relevant participants. [Movement and action contract](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/contracts/workbench/scene-conveyor/world-plan.schema.json#L91-L135)

**That creates a ceiling on what additional inference can accomplish.** For the CAD experience you are describing, the scene needs to carry the mechanical relationships whose fidelity you want JEV to assess: the particular port, binding, participant, action, and resulting effect.

The existing estate identities and contracts should supply those facts when the scene represents real mechanics. JEV can then evaluate whether the selected representations and relationships preserve their meaning.

## 7. What the existing evidence establishes

The retained warehouse design records:

- **Five `ask-model` runs:** one brief, one plan, three reviews.
- **Four JEV typing and grounding runs**, plus a separate JEV grammar-selection run.

That gives **five recorded runs on each side**. The same historical record retains **15 unresolved review findings**. Those are recorded findings, not fifteen independently verified defects. This is an earlier design artifact; the current production loop has stronger repair and stopping behavior. [Warehouse composition record](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/designs/learning-studio-scene-builder/data/world/warehouse-that-thinks.json#L5-L47) · [Typing records](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/designs/learning-studio-scene-builder/data/world/warehouse-that-thinks.json#L2011-L2027) · [Grammar record](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/designs/learning-studio-scene-builder/data/grammar/warehouse-that-thinks.json#L4-L9)

The current implementation also checks the assembled scene: object footprints, spacing, link geometry, label constraints, supported movements, and projected playback data. Those checks feed findings into the loop. They operate on scene data and geometry; they do not constitute a semantic inspection of every rendered interaction. [Landing checks](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/server/workbench/learning-world-episode.js#L555-L640) · [Geometry checks](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/src/lib/learning-scene-noise.js#L101-L146)

The repository’s testing policy makes the evidence boundary clear: contract fixtures prove how the code handles supplied answers; a live run establishes how the inference loop performs on an actual request. I reviewed source and retained records here; I did not admit a new scene-building run. [Testing policy](https://github.com/BPMSoftwareSolutions/sfx-website/blob/84dc017c81f851ec8ceb9e7e79127c9b17188d63/docs/testing.md#L3-L10)

## The change I would prioritize

**Give JEV an explicit fidelity role in the existing conveyor: judge source requirements against the candidate and assembled scene, then route each failure to the responsible station.**

The division of work would be:

- **`ask-model`:** compose and revise the brief, business story, topology, dialogue, and choreography.
- **`ask-system-one`:** select declared representations, interpret relationships, assess requirement coverage and contradictions, and identify whether the scene’s evidence supports its claims.
- **Consumer harness:** enforce contracts, assemble the scene, calculate mechanical checks, apply declared acceptance rules, and retain the results.

I would use the warehouse request to prove that change: each required stage represented, all three recovery choices exercised, independent work continuing, and fulfillment counted only after the scene establishes the required evidence.

JEV already has a substantial place in the builder. **The next gain is making its typed judgments responsible for detecting missing or inconsistent business meaning—and ensuring those judgments can cause the right repair.**
