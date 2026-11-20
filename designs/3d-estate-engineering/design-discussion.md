**Yes. The deeper connection is that you’re turning operating experience into reusable engineering knowledge—and giving engineers a complete spatial language for shaping that knowledge into executable capabilities. When those capabilities govern sensors, machines, and actuators, that becomes a foundation for physical AI at scale.**

The part I was missing was **3D as the authoring medium for the estate’s behavior**, including the process of deriving new behavior from what the estate has already done.

I traced that path in the current web application. It already derives a composition from a whole run or a selected call, resolves the participating capabilities into references, preserves their containment, and retains the source run as provenance. Its composition model separates semantic changes from presentation changes. Promotion then constructs the authoring request from the saved composition and the referenced declarations. Those are concrete foundations for the experience you’re describing. [Run derivation](https://github.com/BPMSoftwareSolutions/sfx-website/blob/cc22fb7d8822f873fa2f1d0f5d6c6bea9d3dadf6/src/server/workbench/compose-derive.js) · [Composition meaning](https://github.com/BPMSoftwareSolutions/sfx-website/blob/cc22fb7d8822f873fa2f1d0f5d6c6bea9d3dadf6/src/lib/composition.js#L94) · [Promotion](https://github.com/BPMSoftwareSolutions/sfx-website/blob/cc22fb7d8822f873fa2f1d0f5d6c6bea9d3dadf6/src/server/workbench/compose-promotion.js)

## 1. A run becomes material an engineer can work with

This is the important connection between observation and authoring.

An execution reveals how an objective was pursued: which capabilities participated, where responsibility crossed boundaries, which calls were nested, and what results were recorded. The engineer can select that work and bring it into a composition.

In your complete CAD experience, that derived composition would open as an editable spatial assembly. The engineer could enter a subassembly, inspect its mechanics, expose its interfaces, change a binding, replace a realization, or compose it with another capability.

**The engineer is working with the actual capability identities that participated in the work.**

Your current implementation already preserves an important distinction here: deriving a run retains the scope capability and its nested capabilities by reference. It does not infer arbitrary output-to-input mappings from the order in which calls happened. Those mappings become explicit authoring decisions when the engineer changes the composition. [Derivation and composition semantics](https://github.com/BPMSoftwareSolutions/sfx-website/blob/cc22fb7d8822f873fa2f1d0f5d6c6bea9d3dadf6/docs/composition-lifecycle.md#L43)

That gives the larger loop a sound basis:

- **Observation supplies the experience.**
- **Authoring establishes the reusable intent, interfaces, constraints, and behavior.**
- **Qualification establishes the conditions under which that behavior holds.**
- **Promotion makes the result available for subsequent work.**
- **Subsequent execution supplies more experience.**

The significance is cumulative. A capability created through that process can become a component in another composition. Its execution can itself become the starting point for another engineering cycle.

**The estate’s operating history becomes a source of new capability.**

## 2. Every mechanic kind gets a complete authoring experience

Your requirement that every mechanic kind have a 3D representation is more consequential than a large object catalogue.

It means spatial support becomes part of how the estate exposes a mechanic’s meaning. Wherever an engineer encounters that kind, the workbench has a consistent way to represent, inspect, configure, connect, and observe it.

For the full CAD experience, the representation needs to express the mechanic’s applicable:

- Inputs, outputs, and connection points.
- Parameters and constraints.
- Internal structure and subordinate responsibilities.
- Permitted edits.
- Result variants and execution state.
- Evidence attached to an invocation.

That turns the visual vocabulary into an **engineering vocabulary**.

Consider what ordinary interactions would mean:

| CAD interaction | Meaning in the estate |
|---|---|
| Place a mechanic in an assembly | Reference a particular declared mechanic or capability definition. |
| Connect two ports | Author a specific relationship between declared interfaces. |
| Change a parameter | Revise a value that participates in the mechanic’s behavior. |
| Expand an assembly | Inspect its referenced internal structure while preserving its boundary. |
| Extract and recompose a subassembly | Deliberately change which responsibilities the new composition owns and how they connect. |
| Substitute a provider | Change the realization behind a declared obligation, subject to compatibility and qualification. |
| Exercise the assembly | Run against a specified input, environment, and set of bindings. |
| Promote the assembly | Declare the reviewed capability revision through the existing lifecycle. |

The same visual object carries the engineer from “what is this?” through “how may I change it?” to “what happened when it ran?”

And because the vocabulary is driven by the estate’s mechanic kinds, extending the estate can extend the authoring experience under the same contracts. You avoid a growing collection of bespoke editors that each understand a different fragment of the system.

**If the estate can express a mechanic, the CAD environment should provide a meaningful way to work with it.** That is the completeness requirement you’re describing.

## 3. The 3D environment can connect logical structure to physical space

This is where the physical-AI implication becomes especially interesting.

There are two kinds of spatial meaning an engineer may be working with:

**The arrangement used to understand the system.**  
For example, moving a capability assembly to the left, spreading its children apart, rotating the view, or opening an exploded view.

**The geometry that participates in the system’s behavior.**  
For example, changing a robot’s target pose, a fixture’s location, an inspection region, a permitted movement envelope, or the clearance between two physical objects.

Your existing separation between composition meaning and layout gives this a useful starting point. Today, the candidate’s digest covers identities, referenced definitions, containment, contracts, and bindings; presentation layout is separate. [Canonical composition](https://github.com/BPMSoftwareSolutions/sfx-website/blob/cc22fb7d8822f873fa2f1d0f5d6c6bea9d3dadf6/src/lib/composition.js#L94)

In the physical extension, **geometry that affects behavior belongs to the declared model**. It has units, coordinate frames, constraints, revisions, and an identifiable relationship to the physical equipment.

Moving a schematic object for readability would remain a presentation edit. Moving an authored target in the workcell would revise the capability’s physical input or configuration.

That distinction enables a much richer interface. The engineer can shape the logical assembly and the relevant physical arrangement in one environment, with each action producing the appropriate typed change.

**The workbench can understand the difference between changing the view and changing what the machine is being asked to do.**

## 4. Physical AI enters through the same capability boundaries

Imagine a manufacturing cell whose obligation is to transfer a part into a fixture and establish that it is correctly seated.

The composition could involve existing capabilities for identifying the part, estimating its pose, establishing readiness, performing the transfer, verifying placement, and recording the production result. Each scenario owns its bounded obligation.

In the spatial workbench, the engineer could inspect both the assembly of responsibilities and the physical objects involved:

- The perception mechanic consumes sensor observations.
- Its proposed pose carries the relevant frame and confidence information.
- A declared boundary determines whether that result is admissible.
- A motion provider performs the authorized transfer within its operating constraints.
- Measurements establish whether the part reached the required condition.
- The resulting evidence determines the scenario’s disposition.

The distinction you’ve been teaching with **202 Accepted versus business fulfillment** carries directly into the physical world.

A controller’s acknowledgement establishes that a command was accepted. The capability’s fulfillment criteria establish what must be observed about the part, fixture, or process before the promised outcome can be claimed.

That means the estate can coordinate **business intent, inference, software operations, and physical effects** through the same scenario discipline.

The local controller would own the time-sensitive feedback appropriate to its equipment. The estate would govern the larger obligation, authorized operation, composition, and evidence. This is compatible with existing control machinery: ROS 2 Control, for example, documents a real-time loop that reads hardware state, updates controllers, and writes hardware commands. Such a controller could serve behind a qualified physical provider boundary. [ROS2_Control: Rolling Nov 2026 documentation](https://control.ros.org/master/doc/ros2_control/controller_manager/doc/userdoc.html?utm_source=chatgpt.com)

The architecture therefore has a path to physical action without requiring the browser, a model response, or an estate-wide network round trip to perform every motor-control update.

## 5. Deterministic outcomes become an explicit engineering commitment

Your deterministic authoring foundation matters here.

The current promotion path explicitly aims for the same saved candidate and the same provider declarations to produce the same authoring request, with authoring producing the same rows and digests. That gives the design-to-declaration transition a reproducible basis. [Deterministic promotion](https://github.com/BPMSoftwareSolutions/sfx-website/blob/cc22fb7d8822f873fa2f1d0f5d6c6bea9d3dadf6/src/server/workbench/compose-promotion.js)

The physical extension carries that discipline further:

| Concern | What must be determined |
|---|---|
| **Authoring** | Which exact model results from the declared inputs and edits? |
| **Composition** | Which responsibilities, dependencies, bindings, and dispositions govern the work? |
| **Simulation** | Which model, initial state, assumptions, and simulator version produced the result? |
| **Execution** | Which authorized revision and realization performed the work? |
| **Fulfillment** | Which observations satisfy the required outcome, within the specified tolerances? |

Physical observations and learned-model outputs can vary. The governing decisions can still be precise: given the relevant state and observations, apply the declared rules and produce the required disposition.

A part being outside tolerance can lead deterministically to an identified correction obligation. Insufficient evidence can lead deterministically to an uncertain result. An inadmissible pose can lead deterministically to refusal. Those are valid outcomes of a well-defined capability.

Simulation has a similar need for explicit conditions. MuJoCo documents reproducible simulation when the required state is retained, while conditioning exact reproducibility on the simulator version and computing architecture. That is a concrete example of why the CAD model’s execution context belongs with its evidence. [MuJoCo Documentation](https://mujoco.readthedocs.io/en/stable/computation/?utm_source=chatgpt.com)

**Determinism gives the engineer a precise account of what the system will decide and what evidence justifies its result, including when the physical world departs from the expected conditions.**

## 6. Scale comes from reusable capabilities and qualified realizations

The scalable unit is the capability.

Suppose one workcell develops and qualifies a useful transfer-and-verification composition. That capability can become available for other assemblies. Another cell can bind it to different equipment when that realization satisfies the required contracts and operating conditions.

What travels across deployments is the reusable engineering knowledge:

- The obligation.
- The composition of responsibilities.
- The interfaces and constraints.
- The allowed outcomes.
- The evidence required for fulfillment.
- The qualified conditions and realization references.

Each deployment retains its own equipment bindings, calibration, observations, and execution history.

Your composition-by-reference rule is essential to that scale. A larger assembly can refer to a capability without copying its declaration or retained execution history. The same principle can support many physical instances while preserving one identifiable reusable definition and attributable evidence for each instance. [Composition by reference](https://github.com/BPMSoftwareSolutions/sfx-website/blob/cc22fb7d8822f873fa2f1d0f5d6c6bea9d3dadf6/docs/composition-by-reference.md#L59)

Then the operating feedback becomes valuable across the estate.

A recurring condition discovered at one site can motivate a proposed capability revision. That revision can be modeled, exercised, qualified, and made available to the sites where it applies. The other sites can adopt it through their own bindings and authority.

**The estate accumulates operational competence in a form that can be inspected, reused, and deliberately improved.**

## 7. The engineering process itself can become part of the estate

There is another recursive connection here.

Your repository records the deterministic authoring operation being mirrored into `author-capability-in-estate-database`, using the same authoring request and result contracts. That establishes an architectural direction in which the process for creating capabilities is itself represented as a capability. [Authoring mirror](https://github.com/BPMSoftwareSolutions/sfx-website/blob/cc22fb7d8822f873fa2f1d0f5d6c6bea9d3dadf6/docs/composition-lifecycle.md#L119)

Carry that into the CAD experience:

An engineer can inspect a run, derive a composition, and author a change. OV3 can assist by proposing a change against the same declared objects. The resulting candidate can be exercised and reviewed through the same lifecycle. The change process can retain its own execution evidence.

That creates a route toward governed improvement at two levels:

**Improving the capabilities that perform the work, and improving the capabilities that engineer those capabilities.**

The spatial environment makes both levels accessible to the human engineer. The declaration and evidence model keep the changes attributable.

So yes—the physical-AI direction follows from the larger architecture you’re describing.

**The 3D workbench becomes the place where engineers shape what the enterprise and its machines are capable of doing. Runs supply experience. Compositions turn selected experience into reusable designs. Qualification establishes where those designs hold. Promotion makes them durable. Live operation supplies the next round of evidence.**

That is the deeper loop: **the experience of operating becomes material for engineering the next capability.**
