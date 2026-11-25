**The situation should generate an explorable world. The configuration should determine how that world operates. The simulation should make the consequences visible.**

For this dashboard, the world is **a retailer moving through its closing day**: stores submit batches, work gets admitted, partners acknowledge and confirm it, reconciliation completes, and people experience the result.

That gives the 3D scene a purpose: **help the learner see where work is, what it is waiting for, and what a proposed change actually changes.**

I checked the [dashboard design README](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/designs/sre-dashboard/README.md). It identifies the current gap directly: Reveal updates names and values from the situation, but topology choices do not yet change the flow’s structure. That is the deeper change to make.

## 1. Start with the retailer’s world

Imagine opening Spatial and seeing a carefully composed, living retail landscape.

> **Corrected 2026-11-25.** The [SRE spatial simulation product specification](../simulation-layer/SRE-Spatial-Simulation-Product-Specification.md) controls this design. Every passage below that let a cluster, district, aggregate stream or representative object stand for several stores, partners, replicas or batches is replaced by the literal rule: every declared entity and every active batch and attempt stands as its own 3D object at every distance. The owner: “If I say the situation is a hundred stores, I need to see a hundred stores in the 3D spatial, not one store pretending to be a hundred.”

Every store the situation declares stands as its own storefront, in illustrative placement. As the simulated day advances, activity follows their submission schedule. Some stores have finished their work. Others have submitted a batch and are awaiting confirmation. A few may have work that needs attention.

At a distance, you can understand the whole situation, and every store is still there, individually. Move closer and the meaning becomes more specific:

- Each store is its own object, selectable from any distance.
- A store opens into its closing activity.
- A selected batch reveals its actual progress.
- A waiting batch exposes the dependency holding it up.
- Selecting that dependency reveals the relevant configuration and evidence.

**The same batch identity and the same simulation time remain selected throughout.**

That continuity matters. The learner follows one business obligation across several scales of explanation.

### Three useful perspectives within that world

| Perspective | What the learner sees | What it helps answer |
|---|---|---|
| **The business** | Stores, staff, submissions, unresolved work, completed reconciliation | “Who is affected, and what are they waiting for?” |
| **The work** | Batches in their distinct states, attempts, acknowledgments, confirmations, retries | “Where is the work, and what must happen next?” |
| **The infrastructure** | Deployment boundaries, service instances, queues, stores, caches, partner interfaces | “Which configuration or dependency explains this behavior?” |

The infrastructure perspective can be a logical cutaway into the operating world. It should be clearly represented as a model of execution. Four pods are four service replicas; drawing them should not imply four physical servers.

The store and operations-room perspectives can contain actual people, desks, devices, and activity. A store manager’s screen and an SRE’s laptop should show evidence about the same selected batch.

## 2. Every situation control needs a meaningful visual consequence

Using your updated values—**250 KB batches and a four-pod minimum**—this is how I would map the controls into the experience.

| Situation or configuration | What changes in the 3D world |
|---|---|
| **682 stores** | Exactly 682 individual storefronts stand, each with its own identity, place and state. Changing the count adds or removes stores; no cluster, district or count badge replaces any of them. |
| **Three batches per store per day** | Each store produces submission events according to the modeled schedule. Those events become work that progresses through the system. |
| **35% in the busiest hour** | Arrivals become concentrated during that hour. The learner sees the demand wave approach, enter, and move through the system. |
| **84 status reads per batch** | A distinct stream of inquiries appears around existing work. Selecting a batch exposes its status inquiries without confusing them with new settlement submissions. |
| **30-second partner timeout** | Each active request attempt has a deadline. Expiration changes the attempt’s state and may leave the business outcome unresolved. |
| **250 KB per batch** | Payload size affects modeled transfer demand and retained volume. The batch remains one batch; its payload is inspectable with an exact unit. |
| **Seven years of evidence** | The archive exposes age cohorts, retention boundaries, and projected footprint. Historical evidence is visually distinct from work arriving during the current replay. |
| **One region** | The deployment has one visible regional boundary. Adding a region creates another boundary and exposes the placement, routing, and replication decisions that connect them. |
| **One settlement partner** | Work converges on one external dependency. Additional partners create separate destinations with their own assigned work and behavior. |
| **API or file drop** | The interaction changes: request/response and subsequent confirmation, or file preparation, deposit, pickup, processing, and returned evidence. |
| **Submission availability objective** | Success and failure are evaluated at the eligible-submission boundary. Status-read results and final settlement outcomes remain separately visible. |
| **6H / 1D / 3D / 1W** | The observation interval changes while the world retains its identities and structural meaning. |
| **Four minimum pods** | The desired service population starts at four. The learner can distinguish ready, busy, draining, unavailable, and replacement instances when the model supports those states. |
| **Reveal flow** | The learner follows a particular batch through the world, with its current state, attempts, dependencies, and evidence exposed. |

There are two particularly important implications.

**A topology change must change the represented behavior.** Choosing queued partner calls should create a real waiting state, a dispatch relationship, and the corresponding separation between accepting work and contacting the partner.

**A provider change should affect what the provider actually changes.** A runtime selection can change its operating model, configuration, and capacity behavior. A product mark alone cannot explain that difference.

## 3. The world should make accumulation visible

This is one of the strongest things spatial representation can contribute.

On a chart, queue depth is a line.

In the world, the learner can see work accumulating at a particular boundary while other parts of the system continue operating.

But we need to be precise about **which work is accumulating**. These states should remain distinguishable:

- Waiting to be dispatched.
- An active request awaiting a response.
- Acknowledged work awaiting final confirmation.
- An attempt that timed out while its outcome remains uncertain.
- Confirmed work awaiting reconciliation.
- Completed, reconciled work.

Each can have its own recognizable placement and treatment. Color can reinforce the distinction, with shape, motion, and labels supplying additional meaning.

A retry should visibly belong to the **same batch**. It is another attempt to resolve the obligation. It should not silently become a second business transaction.

Now the learner can observe something important:

> Stores are still submitting successfully, status inquiries are still working, and acknowledged batches are accumulating before confirmation.

The scene makes those simultaneous facts understandable.

## 4. Use scale to reveal relationships

We support the full population, every entity present, while keeping labels and connections from competing for attention: labels and emphasis are what gets budgeted, never the objects.

At the widest view, all 682 stores stand individually; Fit frames every one of them. Zooming closer shows more of each store's detail. Selecting a particular store brings its own activity into focus.

The same principle applies to work:

- Every active batch stands as its own token where it waits or executes; a rate may be printed beside them, never in place of them.
- Tokens stand in their state's place, so the groups of work by state are made of the individual batches.
- Selecting a batch resolves to one identified batch and its history.

**Changing visual detail must never change the underlying counts or outcomes.**

The current situation already provides useful quantitative anchors:

\[
682 \times 3 = 2{,}046\text{ batches per day}
\]

\[
2{,}046 \times 35\% = 716.1
\]

That second number is the **expected busiest-hour volume**. A discrete simulation schedules whole batches while preserving its declared daily totals and distribution.

With 84 reads per batch, the busiest-hour average becomes approximately:

- **0.199 submissions per second**
- **16.709 status reads per second**

That disparity should be perceptible. Selecting the gateway could reveal how much activity is checking existing work.

For storage, assuming decimal units and a constant workload:

\[
2{,}046 \times 250\text{ KB}
=511.5\text{ MB per day}
\]

Seven 365-day years produce approximately **1.307 TB of raw batch payload**, before metadata, indexes, replication, and backups. The archive can reveal that calculation when selected.

The visual representation makes the relationship intuitive; the precise value remains available at the object.

## 5. Build the teaching around changes the learner can watch

Three experiments would demonstrate the value of this design immediately.

### Experiment A: Watch closing time arrive

Start with the declared 35% busiest-hour share.

The learner sees stores submit, service instances accept work, and batches progress through the partner relationship.

Then concentrate 70% of the same daily volume into the busiest hour.

**The daily batch count stays at 2,046. The busiest-hour average doubles.**

The scene should show what that concentration does to occupancy, waiting, and completion under the selected configuration. Stores and system components retain their positions so the learner can compare the consequences directly.

The coach can ask:

> “We did not add any daily work. Why did this become harder to handle?”

That is a focused lesson about arrival patterns.

### Experiment B: Add capacity while the partner is slow

Preserve the workload and introduce a declared partner-delay scenario.

The learner sees where unfinished work collects. Then increase the minimum service capacity from four pods to eight.

More service instances appear, and modeled service capacity changes. If the partner remains the limiting dependency, the unresolved work remains there.

The coach points to that location:

> “We added capacity here. The work is waiting over there. What would need to change at that boundary?”

The learner can see why a configuration change may be technically valid and still fail to address the problem.

### Experiment C: Move the timeout, preserve the response

For a specific teaching experiment, hold a partner API response at 40 seconds.

Run the same attempt with a 30-second timeout, then a 60-second timeout.

The response still occurs at 40 seconds. The deadline moves. Attempt handling, waiting occupancy, and possible retry behavior can change according to the selected policy.

The learner watches the distinction between:

- How long the partner takes.
- How long the caller is willing to wait.
- Whether the business outcome is known.
- When final settlement confirmation arrives.

That makes an otherwise abstract distinction concrete.

## 6. Give the coach spatial teaching actions

The coach should be able to act on the learner’s view as well as answer in text.

When asked **“Why is health low?”**, it could offer:

- **Show where work is waiting**
- **Follow an affected batch**
- **Highlight the limiting dependency**
- **Compare the proposed configuration**

When asked **“Would another region help?”**, it should reveal which responsibilities would move, which dependencies would remain shared, and which routing or replication assumptions the experiment requires.

A second region must not automatically appear as a guarantee of continuity. Similarly, a second partner must not automatically imply that either partner can fulfill the other’s obligations.

The teaching sequence becomes:

**Point to the evidence → explain one relationship → run an experiment → reveal the consequence.**

Camera guidance should be optional. **Show me** can frame the relevant activity; once the person moves the camera, they retain control until they explicitly resume following. Preserve the familiar Top, Tilted, Zoom, Fit, and Expand controls.

## 7. Make the artistic treatment belong to the objects

The crayon, pencil, and paint direction can work beautifully in this world.

I would use:

- **Graphite contours** for storefronts, equipment, people, and architectural detail.
- **Gouache materials** for buildings, furniture, work surfaces, and landscape.
- **Selective wax or oil-pastel accents** for the selected cohort, an unresolved obligation, or the path being explained.
- **Crisp rendered values** on screens, labels, and inspection surfaces.

The result could resemble a finely crafted miniature world with an artist’s hand visible in its surfaces.

The objects still have depth, parallax, articulated movement, selection, and meaningful roles. Store staff handle closing work. SREs inspect evidence on their laptops. Service instances expose their operating states. The selected batch remains traceable across the whole experience.

Your existing [spatial contract](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/docs/contract-driven-spatial.md) already establishes that objects remain independently modeled and artwork enhances their surfaces. That foundation supports this direction.

## 8. Keep one underlying model for the scene, charts, report, and coach

This is the essential implementation relationship:

**The experiment produces state and events. Every view explains those same state and events.**

The 3D scene should not independently invent a queue, a completion, a timeout, or a recovery because it makes an appealing animation.

For a comparison, preserve:

- The starting state and workload schedule.
- The selected time interval and any simulation seed.
- Stable object identities and camera framing.
- Everything except the declared experimental changes.

Then a batch that is unresolved in the scene is unresolved in the report. A chart’s successful-submission count agrees with the admission events. The coach can point to the exact evidence behind its explanation.

The [scene layer](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/designs/scene-layer/README.md) already describes scenes as data played through a shared runtime. Extend that foundation where necessary with generic declarations for populations, state bindings, containment, aggregation, and interactions. The retailer-specific choices belong in the scene’s data.

## The direction I would give your Claude agents

**Build “Retail closing hour” as the first complete situation-driven spatial experience.**

Its acceptance moment should be this:

> I can see the represented stores, watch the closing-hour workload arrive, select a delayed batch, discover its waiting state, inspect the dependency responsible, run a configuration experiment, and watch the changed outcome under the same conditions.

That gives every part of the experience a job: the situation establishes the world, the configuration establishes its operating structure, the simulation supplies consequences, and the coach helps the learner understand them.
