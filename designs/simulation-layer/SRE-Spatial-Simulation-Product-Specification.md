# SRE Spatial Simulation Product Specification

**Version:** 1.0  
**Date:** November 25, 2026  
**Product:** Scenario driven SRE simulation, spatial exploration, and AI assisted learning in the application  
**Controlling requirement:** Every declared spatial entity has its own individual 3D representation. One hundred stores means one hundred stores.

## 1 Correct the implementation direction

This specification supersedes the earlier assistant guidance that allowed a representative store, cluster, district, building, particle, or other aggregate object to stand in for multiple declared entities. It also supersedes any interpretation that the requested outcome is satisfied by a preview, demonstration page, canned animation, or disconnected prototype.

The product must let a person configure a situation, enter the corresponding 3D world, inspect its individual entities, run the modeled workload through the selected topology, investigate its consequences, and use the connected inference provider to learn through evaluated experiments.

### Required corrective work

1. Stop implementation work that depends on representative entities, population sampling, arbitrary entity caps, or reduced demonstration populations.
2. Remove those assumptions from the affected requirements, scene declarations, rendering policies, acceptance criteria, and agent work instructions. A new specification alongside an active contradictory requirement is insufficient.
3. Preserve useful existing capabilities: shared geometry, rigs, artwork, scene controls, data contracts, reporting, inference connections, and the application shell.
4. Update the existing owning documentation, including the SRE dashboard and scene documentation and their shared agent instructions, to reference this product requirement. Do not leave the correction only in a model's conversation or private memory.
5. Rework affected implementation against the requirements and acceptance cases below. A completed implementation must function through the actual application and its existing contracts.

The user supplied the correction explicitly: “If I say the situation is a hundred stores, I need to see a hundred stores in the 3D spatial, not one store pretending to be a hundred.” That instruction controls over previous assistant suggestions and contradictory derived requirements.

## 2 Product outcome

The person can declare 100 stores and see 100 distinct, navigable, individually selectable 3D stores. They can change the count to 682 and see 682 stores. Each store has its own identity, position, activity, state, and inspectable evidence.

The same applies to declared partners, regions, service replicas, and other entity populations. The selected configuration determines the actual simulated topology and behavior. The 3D world, dashboard, report, and coach describe the same scenario revision, run, entities, and time.

Simulation is a complete product capability. It must execute the declared model and produce inspectable results. A simulation result must be identified as simulated; calling the feature a real product does not turn modeled results into observed production telemetry.

### Required user journey

1. Open the SRE workspace through normal application navigation.
2. Set the situation and configuration.
3. Enter Spatial and see the complete declared world.
4. Run, pause, step, or replay the situation.
5. Select a store, batch, service instance, queue, partner, or other relevant object and inspect its state and evidence.
6. Ask the coach a focused question about that object or the current result.
7. Inspect and run a proposed experiment against a preserved baseline.
8. Compare the resulting world, metrics, business outcomes, and configuration changes.
9. Save, reopen, and export the scenario and results through the application's established mechanisms.

## 3 Literal population requirements

The requirements in this section are mandatory product behavior.

| Requirement | Required behavior |
| --- | --- |
| POP01 Exact cardinality | The number of spatial instances of each declared entity type equals that population in the authoritative scenario state. |
| POP02 Individual representation | Every entity has its own 3D instance. No object represents several stores, partners, replicas, regions, or active work items. |
| POP03 Stable identity | Each entity has a unique stable identity independent of its mesh, draw call, label, array position, camera distance, or rendering order. |
| POP04 Individual interaction | Every instance supports independent selection, highlighting, inspection, and navigation to its own evidence. |
| POP05 Distinguishable placement | Entities occupy distinguishable positions. Coincident objects, objects buried inside inaccessible geometry, and permanently unreachable instances do not satisfy cardinality. |
| POP06 Complete world | All declared entities exist in the world when it is presented as ready. Entities must not be fabricated only when a person searches for them or zooms into an aggregate proxy. |
| POP07 Stable changes | Increasing a population adds the corresponding entities; decreasing it removes or deactivates the intended entities in a new scenario revision. Retained entities keep their identities and associations. Historical runs retain their original populations. |
| POP08 No imposed population cap | The renderer, schema, authoring loop, or input control must not impose an arbitrary maximum entity count, sample the population, or silently truncate it to satisfy a drawing budget. |
| POP09 Honest optimization | Shared assets, GPU instancing, batching, and per-entity geometry optimization preserve the entity-to-instance mapping, individual 3D presence, state, and interaction. |
| POP10 Complete comparison | Baseline and candidate views each contain their declared entities. A comparison cannot substitute summary objects for either world. |

For each entity type k, a completed scene must satisfy:

`scenario entity IDs(k) = scene instance entity IDs(k)`

This is set equality, with no missing IDs, extra IDs, or duplicate bindings. A label saying “100 stores” does not prove that 100 stores were rendered.

A render instance is the individually positioned and selectable 3D representation of one entity. It may share geometry and materials with other instances. The requirement does not demand a separate asset file or GPU draw call for every entity.

### Camera visibility and population

Natural perspective, occlusion, and the camera's field of view determine which surfaces are visible at a particular moment. They do not change the world population. Moving the camera must reveal the individual entities that occupy the newly visible area.

Fit must frame the complete declared world. An entity remains an individual 3D entity when far away. It must not turn into a representative district, count badge, billboard, or other aggregate stand-in. A count or chart may supplement the scene but cannot replace its entities.

Focus should highlight or dim relevant objects while retaining the surrounding world. An explicit user filter may change what the person chooses to view; the interface must identify that filter and provide a clear way to restore the complete view. Filtering is never an automatic workaround for a population budget.

## 4 Reference situation and exact accounting

The current reference situation is an executable acceptance case, not a hard-coded scene or a population ceiling.

| Parameter | Reference value | Meaning |
| --- | ---: | --- |
| Stores | 682 | Exactly 682 store entities and individual 3D store instances. |
| Batches per store | 3 per day | 2,046 distinct logical batches scheduled over a complete modeled day. |
| Busiest-hour share | 35% | A declared distribution of the daily workload; the hourly expectation is 716.1 batches. |
| Status reads per batch | 84 | 171,864 scheduled status inquiries for the complete daily batch cohort under this fixed-count workload definition. |
| Partner reply timeout | 30 seconds | A deadline for an attempt, separate from the partner's actual response and final confirmation. |
| Batch payload | 250 KB | Decimal payload size. Count, payload size, and storage overhead are separate quantities. |
| Evidence retention | 7 years | A policy over evidence age and retained scope. |
| Regions | 1 | One declared deployment region with its assigned resources. |
| Settlement partners | 1 | One individually represented external partner. |
| Partner interface | API or file drop | The selected protocol determines the actual interaction sequence. |
| Availability objective | 99.9%, 99.95%, or 99.99% | Success of eligible batch submissions at admission; status-read availability is counted separately. |
| Lookback | 6H, 1D, 3D, or 1W | The selected reporting and inspection interval. |
| Minimum service replicas | 4 | Four desired minimum replicas, represented individually; actual serving, starting, draining, and failed states remain distinguishable. |
| Reveal | On or off | Enables following an identified batch without changing the underlying simulation. |

The fixed-count workload schedules 84 reads per batch. Their timestamps follow a declared schedule or polling policy. Reads may cross the selected reporting window; a six-hour report counts only the events in its defined population and interval. If an experiment changes polling behavior so that the offered read count changes, that is an explicit workload change and must appear in the comparison.

### Planning arithmetic

| Quantity | Calculation | Result |
| --- | --- | ---: |
| Daily batches | 682 × 3 | 2,046 |
| Expected busiest-hour batches | 2,046 × 0.35 | 716.1 |
| Busiest-hour average submissions | 716.1 / 3,600 | 0.1989167 per second |
| Expected reads at the same hourly concentration | 0.1989167 × 84 | 16.709 per second |
| Combined planning request rate | 0.1989167 + 16.709 | 16.9079167 per second |
| Raw batch payload per day | 2,046 × 250 KB | 511.5 MB |
| Raw retained payload over seven 365-day years | 511.5 MB × 365 × 7 | 1.3068825 TB |

The read-rate and combined-rate calculations assume the reads follow the same hourly concentration as submissions. Actual simulated rates must follow the scheduled individual events. These planning averages are not instantaneous peak rates or measured capacities.

The retention projection assumes constant workload, decimal units, 365-day years, and full retention. Metadata, indexes, replicas, backups, and compression have their own declared contributions. A projection is not evidence that seven years of history have been loaded.

### Integer scheduling

Batches are whole entities. A reference scheduler may allocate 716 of the 2,046 batches to the busiest hour using an explicit nearest-integer quota, and distribute the rest under the declared schedule. It must expose the target share and the realized count. Another scheduling policy must be equally explicit and reproducible. No fractional batch is drawn as a business entity.

The same scheduling rule applies when the store count changes. For example, 100 stores produce 300 daily batches and exactly 105 batches at a 35% busiest-hour allocation.

## 5 Shared state and evidence

Use the application's existing owners for scenario declarations, configuration, simulation, runs, identity, evidence, and reports. This feature must not create a competing authority or copy entire referenced records into every view.

The required semantic relationship is:

`scenario revision + configuration revision + declared inputs + event history + simulation time → current state`

The dashboard, spatial scene, report, and coach context are projections of that current state. Animation is derived from state and events. Animation completion cannot independently mark a batch confirmed or improve a health score.

### Information that must be addressable

| Record | Required information |
| --- | --- |
| Scenario | Identity and revision; business populations and constraints; workload and timing declarations; selected topology and providers; units; objectives; model assumptions. |
| Entity | Stable identity and type; ownership and containment; relationships; spatial placement; current state; evidence references. |
| Run | Identity; exact scenario and model versions; start state; time basis; schedule and random-stream identities where relevant; provenance; results and evidence references. |
| Event | Identity; event time and ordering; affected entity; logical batch and attempt identities where relevant; action, outcome, and reason; source and destination; provenance. |
| Experiment | Baseline reference; proposed configuration changes; constraints; candidate run reference; evaluated differences and explanation. |

These are required semantics to bind into existing contracts, not permission to invent parallel stores, APIs, or duplicate document families. Extend an existing generic contract only where a demonstrated requirement cannot be expressed, and version the affected boundary.

Reopening the same retained run must recover the same entities, events, and outcomes. Scrubbing time must reconstruct the corresponding state, including which replicas were serving, which attempts were active, and which batches remained unresolved.

## 6 Work and outcome semantics

A batch, a request attempt, a status inquiry, and a partner confirmation are separate identities and events. Their relationships must be inspectable.

| Meaning | Required representation |
| --- | --- |
| Batch scheduled | A distinct business work item belongs to its store and submission schedule. |
| Submission attempted | An eligible or ineligible admission attempt has its own outcome. Eligibility rules are explicit. |
| Submission accepted | The service accepted responsibility under the declared contract. This does not mean the partner confirmed settlement. |
| Waiting for dispatch | Work waits in a queue only when the selected topology provides that queue. |
| Attempt active | An identified attempt is awaiting a response, with its own start time and deadline. |
| Acknowledged | The partner or transport acknowledged receipt under its contract. |
| Awaiting confirmation | The business result remains unresolved after acknowledgment. |
| Timed out | The caller's deadline expired. Remote work may still be ongoing or may have completed. |
| Retry | A new attempt refers to the same logical batch and follows the declared retry and idempotency policy. |
| Confirmed | Required partner evidence establishes the business result. |
| Awaiting reconciliation | Confirmation exists but the required ledger comparison or update is incomplete. |
| Reconciled | The declared reconciliation obligation has completed with supporting evidence. |
| Failed or needs investigation | An explicit condition requires recovery or investigation. A timeout alone is not proof that remote work failed. |

These states may occupy different dimensions of the model. For example, a batch can remain accepted while its current partner attempt is timed out. Do not flatten independent states into one misleading color.

Every active modeled batch and attempt must remain individually addressable and spatially inspectable. Overview metrics may summarize their state; representative packages or particles must not replace individual active work items. Temporal playback need not display events from outside the selected time as though they were occurring now.

### Conservation and correlation

At each reporting boundary, the counted batch population must reconcile to disjoint declared batch categories. Multiple attempts never create additional logical batches. Multiple status reads never create additional settlement submissions. A partner's delayed reply must resolve to the appropriate attempt and original batch rather than a convenient new visual object.

Admission success, request availability, final confirmation, reconciliation timeliness, and correctness are separately defined measures. Their populations, windows, and sources must be visible.

## 7 Executable topology

Choosing a topology or provider changes the configuration used by the simulation and the structure presented in Spatial. A name, badge, or icon change alone is insufficient.

| Choice | Required operational and spatial effect |
| --- | --- |
| Runtime and replicas | Represent the actual modeled service instances, desired population, current serving states, scheduling or scaling behavior, and qualified capacity assumptions. A provider's logical execution units must have accurate names. |
| Direct or queued partner calls | Change dispatch and waiting behavior. Queued operation creates a queue entity and routes work through it; direct operation preserves its actual coupling. |
| Authoritative store | Bind reads, writes, connections or sessions, and consistency behavior to the selected store model. Show its role and relevant modeled operating state. |
| Cache present or absent | Route relevant inquiries through the configured cache. Model hit, miss, expiry, fallback, freshness, and failure behavior explicitly. A cache never becomes the authority for reconciliation by decoration. |
| Artifact storage | Route artifact creation, reference, retention, and retrieval through the selected storage role. Keep artifact payload and authoritative business records distinguishable. |
| Partner population | Instantiate every partner separately, with assigned work, interface, response behavior, confirmation behavior, and state. Additional partners are not automatically interchangeable. |
| API transport | Model request initiation, response or timeout, acknowledgment where applicable, and separately defined final confirmation. |
| File transport | Model file creation, placement, pickup, processing, and returned evidence under the partner contract. The file's logical identity and included batch identities are retained. |
| Retry policy | Change attempts, delays, backoff, and interaction with idempotency or duplicate prevention. Do not change the original business identity. |
| Regional placement | Instantiate each region and its assigned resources. Routing, replication, failover, and shared dependencies must be declared before continuity is asserted. |
| Resource headroom | Change capacity or scaling settings under the selected resource model, with their resulting utilization, cost inputs, and downstream effects. |

A minimum of four replicas is a desired population. During a declared failure or rollout, distinguish four desired replicas from the number actually serving. Show failed, draining, starting, and replacement instances according to the modeled lifecycle. Merely placing four objects does not establish failure tolerance.

Illustratively, a claim that remaining service capacity covers one unavailable replica requires an appropriate qualified demand envelope and capacity model, such as `maximum admitted rate ≤ (n − 1) × qualified replica capacity × target utilization`, together with routing and downstream assumptions. The condition must not be inferred from replica count alone.

Provider behavior and performance assumptions belong in the selected model's data. The inference model and renderer must not invent unqualified product limits or secretly substitute a different provider implementation.

## 8 Spatial composition and visual behavior

The scene must represent the actual configured population, relationships, lifecycle states, and consequences. Geometry is a means of understanding the operating situation.

### Business environment

Each store is an individual 3D environment or individually modeled storefront with its own position and state. The person can approach it, select it, and inspect its activity. Its interior and human activity can become more detailed through navigation while the store remains the same entity.

Geographic placement must be identified as supplied geography or illustrative placement. One deployment region does not imply that all stores occupy one real city. Region boundaries represent declared deployment scope; any zone or physical placement claim needs its own data.

### Operating environment

Service instances, queues, data stores, caches, artifacts, and partner interfaces are individually inspectable. A logical execution cutaway must communicate that it models execution rather than asserting an unobserved physical data center layout.

The state of work must be visible where that work actually waits or executes. A queue's depth comes from queued work. Acknowledged but unconfirmed batches accumulate in their own state. A status inquiry follows its declared read path. The animation must not conflate these states for visual convenience.

### Human experience

Where a scene includes staff or SREs, their actions must correspond to the modeled situation. A store's screen shows its batch status. An SRE inspecting that case sees the same identity, timeline, and evidence. Completion is shown when the required business evidence exists.

### Artistic treatment

Graphite contours, paint-like materials, and selective crayon or pastel accents may enrich actual 3D objects. People, equipment, storefronts, rooms, documents, and service objects retain geometry, depth, motion, selection, and roles. Generated artwork can supply materials or declared surfaces; a flat image or video cannot replace the modeled world.

Every object's operational state must remain understandable in both themes and without color alone. Exact labels, units, timestamps, and identifiers are rendered as text, not baked into generated art.

## 9 Controls and their consequences

| Control | Required consequence |
| --- | --- |
| Store count | Add or remove the exact number of store entities and spatial instances; derive the workload from the changed population. |
| Batches per store | Change the scheduled batch population under the declared period. |
| Busiest-hour share | Redistribute arrival times while preserving the declared daily batch count. |
| Reads per batch | Change the declared inquiry workload; retain the distinction between inquiry and settlement identities. |
| Partner timeout | Move the attempt deadline and update the behavior that depends on it. Do not alter the partner's response time solely because the timeout changed. |
| Payload size | Change bytes and any explicitly modeled transfer, processing, or storage effects. Do not multiply the batch population. |
| Retention | Change retained scope, expiry, and storage projection. Do not fabricate historical events or animate seven years of arrivals during a six-hour replay. |
| Region count | Create the exact number of region entities and their configured resource assignments and inter-region relationships. |
| Partner count | Create the exact number of partners and explicit work assignments. |
| Partner interface | Change the actual protocol and work sequence. |
| Availability objective | Re-evaluate the stated eligible-submission SLO against the same relevant outcomes. An objective change does not retroactively change the events. |
| Lookback | Recompute reporting over the requested interval without changing the identity or meaning of historical events. |
| Minimum replicas | Change the desired minimum instance population and the modeled controller behavior. |
| Reveal | Follow the selected work and evidence while preserving the entire world and its simulation state. |

Changes to a running experiment create an explicit candidate revision or are recorded as declared interventions. They must not silently rewrite the baseline history. The interface distinguishes changing business demand from improving the configuration under fixed demand.

## 10 Navigation and interaction

The product provides the established Top, Tilted, Zoom out, Zoom in, Fit, and Expand controls, with consistent ordering and behavior. The person can pan and orbit, select any entity, search by identity, and frame the selected object. Keyboard interaction must reach the same entities and evidence.

The camera belongs to the person. Follow is an explicit mode. A manual camera action exits following and retains that choice until the person explicitly resumes. A redraw, slider change, time jump, coach message, or entity update must not seize the camera.

Fit frames every entity in the declared world. Show selected frames one entity without changing population. Reveal follows the selected batch while the surrounding operating world remains present. Expand uses the existing application viewport behavior and preserves the coach, navigation, and restoration controls as appropriate to that layout.

The person can play, pause, step events, scrub time, change playback speed, and reset or replay a retained run. Playback speed is visibly distinct from simulated event timing. Faster presentation must not improve latency, throughput, or SLO results.

An entity inspector exposes identity, type, state, ownership, relationships, configuration, current measures, and relevant history. Related icons navigate to the actual corresponding object and highlight it. A tooltip alone does not replace individual selection.

The scene must preserve stable placement across compatible baseline and candidate configurations. New entities are placed without unnecessarily rearranging the whole world. Necessary layout changes retain navigable identity correspondence.

## 11 Dashboard and report coherence

The application must expose one selected scenario revision, run, time, and reporting window across its spatial and conventional views. Changing view does not rerun the scenario, change a seed, change metric definitions, or alter populations.

The report includes the selected parameters, derived calculations, assumptions, engineering choices, provider configuration, actual run outcomes, metric definitions, and experiment comparison. It references the same underlying evidence the scene and dashboard use.

Required distinctions include:

- Desired replicas versus actual serving replicas.
- Active requests versus queued work versus acknowledged but unconfirmed batches.
- Eligible submissions versus status inquiries.
- Admission availability versus confirmation and reconciliation outcomes.
- A planning average versus a measured or simulated peak over a stated interval.
- A timeout margin versus the fraction of attempts that met their deadline.
- A declared model capacity versus a capacity qualified by evidence.
- Raw payload storage versus metadata, replicas, and backup footprint.

The health score is computed by its declared evaluator and identified as a score out of 100. Availability remains a separately defined percentage. A different provider choice cannot earn or lose health merely because it agrees or disagrees with a suggestion. Cost and operational tradeoffs remain visible alongside reliability outcomes.

Simulation, retained replay, and any connected observed telemetry must retain their provenance and coverage. Existing live integrations must not silently fall back to simulated values while appearing live. This specification requires the product simulation and its retained replay; it does not require new live-cloud connectors merely to render a simulated world.

## 12 AI coach integration

Use the inference providers available through the application's established invocation and authorization paths. The coach is part of the product workspace and remains accessible during scene selection and exploration.

The coach receives the current question, selected entity, scenario and run references, relevant report evidence, declared formulas and assumptions, available configuration fields and provider candidates, applicable constraints, and experiment history. Read referenced information where it is owned; do not copy the entire estate or run into every model request.

### Required teaching behavior

1. Identify one supported observation relevant to the question.
2. Explain one relationship at the requested depth.
3. Propose a complete experiment when useful, including all coordinated settings needed by that hypothesis.
4. Expose the exact proposed changes, expected effects, tradeoffs, assumptions, and success criteria.
5. Submit the proposal to the application's validator and evaluator.
6. Explain the evaluated result, including a result that did not improve the situation.

The coach can offer Show where work waits, Follow this batch, Highlight this dependency, Explain this metric, and Compare this experiment. These actions resolve to real entity and evidence identities. Camera movement requires the person's selected spatial action and obeys camera ownership.

The model may predict an improvement; only a completed evaluation supplies an evaluated result. The interface must distinguish proposed, running, evaluated, and failed or incomplete experiments. A model response cannot set the health score, invent telemetry, mark work complete, or silently change the scenario.

For a goal such as 55/100 to 90/100, retain the business obligations, demand, objective, and scoring rules unless the person explicitly chooses to change them. Changing the problem is a separate scenario comparison, not proof of an improved configuration under the original conditions.

The coach must identify an unreachable target, unresolved assumption, or missing model parameter when relevant. It must not manufacture a successful experiment to satisfy the requested score. It should teach through focused responses, with deeper formulas and evidence available on demand.

## 13 Experiments and repeatability

A baseline and candidate comparison preserves starting state, workload schedule, external response schedule where appropriate, observation period, and model version. Only the declared experimental changes differ.

The same random seed alone is insufficient when a changed topology consumes random values in a different order. Use retained external schedules or stable independent random streams so that the same modeled stores and external conditions remain comparable.

Both runs retain their own complete world and results. Synchronized time, stable camera framing, and corresponding entity selection allow direct comparison. The interface must show the configuration difference and relevant outcome differences, including costs or resource consumption when modeled.

### Required teaching experiments

**Concentrated arrivals:** Change the busiest-hour share from 35% to 70% while retaining 2,046 daily batches. Show the changed arrival pattern and resulting behavior. Do not double daily work. The expected busiest-hour batch volume changes from 716.1 to 1,432.2, with integer scheduling made explicit.

**Capacity versus a delayed partner:** Preserve the workload and external partner schedule, then increase the minimum service population from four to eight. Show eight individual replicas and their states. If the partner remains the limiting dependency, additional compute must not automatically improve the partner's behavior or complete unresolved work.

**Timeout versus response time:** Under an explicit experiment, hold an API response at 40 seconds. Compare 30-second and 60-second deadlines. The response remains at 40 seconds; attempt outcomes and modeled waiting or retry behavior change according to the selected topology. Final business confirmation follows its own declared timing.

**Queue topology:** Compare direct and queued partner dispatch under the same arrivals and external behavior. The queued candidate introduces an actual queue, dispatch events, waiting work, and capacity behavior. The direct candidate follows its own actual path. Business completion remains separately evaluated from admission.

## 14 Rendering and scale engineering

Scale is an engineering obligation. It must not be handled by changing the declared world into a smaller world.

### Permitted implementation techniques

- Share meshes, textures, materials, and rig definitions by reference.
- Use GPU instancing or batching with a correct per-instance entity identity and picking map.
- Optimize individual geometry while preserving each entity's recognizable 3D presence, location, state, and interaction.
- Use spatial indexes, efficient visibility determination, and normal frustum or occlusion culling. Every newly visible entity must render individually when the camera reveals it.
- Separate simulation updates from display refresh and use suitable worker execution where it preserves ordering and reproducibility.
- Apply incremental state and geometry updates rather than reconstructing unrelated entities.
- Cache reusable assets and reference retained history without duplicating it across surfaces.

### Prohibited substitutions

- One store, district, or count badge standing in for several stores.
- One representative active batch or request particle standing in for several active identities.
- Keeping 682 records while rendering only a sample of the stores.
- Hidden maxObjects, maxStores, or similar population truncation policies.
- A slider limit that becomes the maximum scenario size without a business requirement.
- Lowering the configured count or deleting entities when frame time rises.
- Replacing individual entities with aggregate proxies at a distance.
- Calling an incomplete or truncated scene ready.
- Canned motion or independently generated curves presented as the evaluated consequences of configuration changes.

The input experience must support specifying the declared count beyond the convenience range of a slider. Counts remain valid according to the business contract; an arbitrary graphics budget is not a business rule.

### Scale measurements

Use the existing applicable performance targets and record actual behavior on the declared target environment. Where a target is missing, make the performance policy explicit in the owning product contract rather than inventing a count ceiling.

Record scenario and active-event counts, device and GPU, browser and build, viewport, load-to-complete-world time, frame-time distribution, memory, interaction latency, simulation throughput, and state-to-view delay. Measure with the complete workload and individual entities present.

Required cardinality checks include 100 and 682 stores. Larger cases such as 1,000 and 10,000 stores exercise scaling; these are test points, not supported-population ceilings. Continue scale investigation from measured bottlenecks without changing the semantic requirement.

A resource failure must remain an explicit failed or incomplete run with its retained inputs and evidence. It does not become a successful smaller simulation, and it is not a reason to redefine the requested population. Physical hardware measurements do not justify claiming unlimited throughput or memory.

## 15 Product integration and durability

The feature must be reachable through the actual SRE and learning workspace, under its existing navigation, session, permissions, themes, accessibility, and responsive-layout behavior. A design-surface page may support development; it does not satisfy product completion.

Use the existing application controls, provider connections, state owners, capability invocation boundaries, and evidence mechanisms. Viewing, orbiting, selecting, or scrubbing an existing scene must not create an estate run or invoke inference merely to redraw the world.

Save scenario revisions and experiment results through established persistence. Reopening a run restores its exact model and evidence references. The person's camera and presentation preferences must not alter simulation results.

Incomplete loads, absent evidence, model-provider failures, and interrupted experiments have explicit recoverable states. Preserve the person's scenario and baseline. Never substitute invented results for a failed inference or evaluation.

The scene definition, object definitions, population bindings, topology bindings, state-to-visual rules, timeline behavior, interactions, and permitted presentation variation belong in enforced generic contracts and declarations. A new retail situation must be expressible as data. It must not require per-scenario HTML, JavaScript, a new renderer, or a named special case in the shared engine.

When an existing generic primitive cannot express a mandatory requirement, implement that primitive once in its owning foundation and bind it through a versioned contract. Do not preserve a deficient representation merely because an old diagram renderer already exists.

## 16 Acceptance criteria

The implementation is accepted against product behavior, not screenshots or object-count labels alone. Use the existing cheap contract checks and targeted behavioral checks. Reuse their observations for the actual application walkthrough and the owner's direct experience; do not create a broad duplicate verification framework.

| Case | Action | Required result |
| --- | --- | --- |
| AC01 Literal 100 | Set stores to 100 and open Spatial. | Exactly 100 unique store identities map to 100 individually positioned 3D instances. All are individually selectable and navigable. Fit frames the complete world. |
| AC02 Literal 682 | Set stores to 682. | Exactly 682 individual stores exist and render when visible. No district, cluster, or representative store replaces any of them. |
| AC03 Population change | Change 100 to 101, then to 682, then back to 100. | Exact populations at each revision; retained identities remain stable; no duplicates, orphan geometry, stale selections, or silent sampling. |
| AC04 Individual state | Change one selected store's modeled state. | Only that entity and the effects required by the model change. Shared assets do not cause state to leak into other stores. |
| AC05 Other populations | Configure four replicas, three regions, and five partners in a valid scenario. | Four individual desired replica representations at initialization, three region entities, and five partner entities, with correct declared assignments and independently inspectable state. |
| AC06 Full workload | Run the reference scenario over a complete daily cohort. | 2,046 logical batches and 171,864 scheduled reads under the fixed-count policy, explicit integer peak allocation, individual identities, and correct interval accounting. |
| AC07 Visual optimization | Enable the optimized renderer and navigate the whole 682-store world. | Entity-set equality remains exact; every store can be revealed and selected; no distance-based aggregate replacement. |
| AC08 Capacity change | Compare four and eight replicas under a preserved workload. | Four and eight individual replicas respectively, with simulation behavior and metrics derived from their declared capacities and dependencies. |
| AC09 Queue topology | Switch between valid direct and queued dispatch configurations. | Structure, state, routing, and events change; a queue is present only when configured. Label-only changes fail. |
| AC10 Interface change | Compare API and file exchange. | Actual protocol sequences change, with preserved batch identity and separate receipt, confirmation, and reconciliation. |
| AC11 Timeout experiment | Hold a response at 40 seconds and compare 30-second and 60-second timeouts. | Response timing stays fixed; deadline and dependent outcomes change. Timeout does not imply remote nonexecution. |
| AC12 Retry identity | Run a timeout and retry case. | Separate attempts correlate to one logical batch. Business success is not duplicated by visual or event handling. |
| AC13 Outcome distinction | Delay final confirmation after acknowledgment. | The batch remains visibly acknowledged and unresolved until confirmation; reconciliation is evaluated separately. |
| AC14 Availability population | Introduce submission failures while status reads succeed. | Submission availability uses eligible submission attempts; read traffic does not dilute that objective. |
| AC15 Region behavior | Add a region or partner. | All new entities appear. Routing and resilience follow declared behavior; added count alone does not assert redundancy. |
| AC16 Retention and size | Change payload size and retention. | Byte accounting and evidence scope update without changing batch count or fabricating loaded history. Units remain explicit. |
| AC17 Shared evidence | Select one batch and its time across scene, dashboard, report, and coach. | Identity, state, timestamps, outcomes, and provenance agree. |
| AC18 Repeatability | Reopen and replay a retained run; rerun a controlled comparison. | Same specified inputs and model produce reproducible results; baseline and candidate share the intended external conditions. |
| AC19 Camera ownership | Move the camera manually during follow, then scrub or change a control. | Manual ownership persists until the person explicitly resumes following. |
| AC20 Coach experiment | Ask for improvement and run the coach's proposed configuration change. | Exact changes are reviewable, validated, evaluated, and explained using real experiment output. No inferred result is marked evaluated before execution. |
| AC21 Preserved constraints | Request a higher health target under fixed demand and objective. | The coach preserves those constraints and scoring rules; any proposed change to the problem is separately identified. |
| AC22 Persistence | Save and reopen a scenario and completed experiment in the application. | Correct revisions, populations, selections where applicable, evidence references, and results are restored. |
| AC23 Scale | Exercise 100, 682, and larger declared populations with workload activity. | Report measured performance with exact entity populations intact. No arbitrary cap or successful truncated scene. |
| AC24 Product completion | Walk the full journey in the actual application with its real inference-provider connection and normal session. | Configure, explore, run, inspect, ask, evaluate, compare, save, reopen, and report all work through the product. A standalone prototype does not pass. |

## 17 Completion and implementation order

Implementation may proceed in increments, but completion requires the full product journey and acceptance criteria. An increment is not permission to replace the requested world with representative entities or to declare a preview complete.

1. Correct the owning requirements and remove conflicting population and prototype assumptions.
2. Establish exact population, identity, placement, and selection through the existing scene foundation. Prove 100 and 682 individual stores in the application.
3. Bind the full selected topology, individual events, and lifecycle states to the common scenario and simulation state.
4. Connect dashboard, report, replay, and inspector evidence to those same identities and times.
5. Integrate the existing inference-provider path with validated experiments and spatial teaching actions.
6. Complete persistence, camera behavior, accessibility, failure handling, and measured scale work.
7. Run the relevant checks and the full product walkthrough. The owner confirms the experience through direct use. Release follows the repository's existing release process.

The decisive acceptance is: declare 100 stores, see 100 real individual store objects, operate the declared system, investigate a particular batch, change the configuration, and inspect the evaluated consequence in the same product.

## 18 Requirement sources

- Sidney Jones's November 25, 2026 instructions in this conversation: literal individual spatial populations, no imposed population limits, real product intent, and correction of prior aggregation guidance.
- The current situation supplied in this conversation: 682 stores, three daily batches, 35% busiest hour, 84 reads per batch, 30-second partner timeout, 250 KB payload, seven-year retention, one region, one partner, separately defined submission availability, and a four-replica minimum.
- [SRE dashboard owning documentation](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/designs/sre-dashboard/README.md).
- [Scene layer owning documentation](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/designs/scene-layer/README.md).
- [Contract driven spatial foundation](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/docs/contract-driven-spatial.md).
- [Shared repository agent instructions](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/AGENTS.md).

The user's explicit corrections control when an earlier suggestion or derived document conflicts with this specification. The sources above establish context and existing ownership; their historical descriptions do not waive the product requirements here.
