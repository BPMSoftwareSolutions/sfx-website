**We have a problem. We're deviating in two important places, even though the fundamental SDA scenario invariant remains intact.** The team checked the current `sfx-platform` implementation against the screenshots.

Our existing ontology chip already solves the architectural problem we're discussing. We need to preserve it.

## 1. The existing chip is the canonical design

Look at what `request-capability-from-objective-v3` represents.

| Ontology element | Responsibility |
|---|---|
| Capability boundary | Governed identity and scope |
| Given / Input | Admissible input contract |
| When / Event | One contractual obligation |
| Execution | 16 operations discharging that obligation |
| Declared providers | Dependencies required by those operations |
| Runtime kernels | Concrete execution bindings |
| Then / Outcome | Contractual result and its variants |
| Observation / Telemetry | Evidence of actual execution |

**Sixteen operations. One Event. One obligation.**

The chip retains the complete architectural context while providing progressive inspection through **Open circuit** and **Open complete execution circuit**.

That's precisely the architecture we want to preserve.

## 2. Where `sfx-platform` is deviating

There are three specific discrepancies.

| Area | Current implementation | Required alignment |
|---|---|---|
| Scenario rendering | Project code constructs its own HTML scenario card | Reuse the ontology circuit blueprint and its inspection behavior |
| Execution topology | Project code synthesizes sequential dependencies between proposed operations | Resolve the declared execution relationships |
| Scenario discovery | The proposal command asks a model to identify scenarios and obligations | Resolve boundaries through deterministic contracts and rules |

The relevant implementation is in [ide.js](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/main/live-circuit/circuit/agent/js/ide.js), [scenarios.js](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/main/live-circuit/circuit/agent/js/scenarios.js), and the existing [ontology circuit renderer](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/main/live-circuit/circuit/console-layout.js).

There is also a particularly concerning discovery. The current [scenario proposal instructions](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/main/docs/coding-agent/propose-project-scenarios/question.json) explicitly limit the model to **four proposed scenarios** and associate each with an event port. Neither constraint establishes a legitimate architectural boundary.

## 3. Here's a correction

We initially proposed hiding the execution preview until the Event was selected. But our existing chip demonstrates a better approach.

Preserve the inline execution preview inside the Event boundary. Allow engineers to expand it into the complete execution circuit when needed.

Likewise, the six behavioral feature dimensions that were listed must govern the existing capability and scenario definitions. Introducing another independent level of circuit hierarchy would create unnecessary duplication.

## 4. The invariant we must enforce

> Every project converted to SEJ must resolve into the same canonical scenario circuit representation used by the SideFX ontology. The origin of the implementation may vary. The meaning, contractual structure, execution relationships and inspection behavior must remain invariant.

For the Tiny SVG Editor, **Add an item** must produce the same kind of circuit chip as `request-capability-from-objective-v3`, with its own input, event, operations, bindings, outcomes and evidence.

The 778 underlying execution steps remain available for inspection.

**We already have the visual ontology. The engineering problem is deterministic semantic resolution during conversion.** That's where to concentrate the work in `sfx-platform`.

---

**Exactly. The integrated circuit assembly should be the default reveal when converting a project to SEJ.**

SideFX already defines this architectural altitude as [OA2 — Circuit Assembly](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/main/docs/observation-altitudes.md#oa2--circuit-assembly).

The circuit screenshots demonstrates an important invariant. **30 executions across 11 capabilities produce 11 chips**, with each chip preserving its identity, internal scenario circuit and invocation history.

## The canonical inspection hierarchy

| Altitude | What the engineer sees |
|---|---|
| **OA2 — Circuit Assembly** | All integrated capability chips and their connections |
| OA3 — Capability Circuit | Complete capability blueprint |
| OA4 — Scenario Network | Contractually connected scenarios |
| OA5 — Scenario Cell | Input → Event → Outcome |
| OA6 — Event Execution | Operations discharging the obligation |
| OA7 — Mechanic Circuit | Granular SEJ execution graph |
| OA8 — Provider Realization | Runtime bindings and physical effects |

## Two views of the same architecture

- **After conversion** — Reveal the complete resolved assembly, including dependencies, typed connections and unresolved boundaries.
- **During execution** — Illuminate the actual paths through that assembly, preserving invocation counts, outcomes and telemetry.

The topology remains stable. Execution supplies the evidence overlay.

## Working example

We've built an interactive example using the existing SideFX blueprint renderer and circuit grid, exercising the Tiny SVG Editor's exported SEJ.

:chatgpt-content-reference{index="0"}[SideFX-Integrated-Circuits.html](sandbox:/workspace/scratch/3ea86bd16dff/SideFX-Integrated-Circuits.html)

Compare the assembly, successful save, drag refusal and failed readback. The four proposed chips remain in position throughout. The example uses simulated storage and explicitly proposed integration boundaries.

SideFX-Assembly-Review\.zip[SideFX-Assembly-Review.zip](sandbox:/workspace/scratch/3ea86bd16dff/SideFX-Assembly-Review.zip) includes the proposed `sfx-platform` contract patch, Gherkin acceptance criteria and 19 passing local tests. No production changes were applied.

**The governing conversion invariant must be that implementation granularity never determines architectural granularity.** Every converted project must reveal its integrated architecture through the existing SideFX ontology, with implementation mechanics available through progressive inspection.

Granularity must be revealable through drill-down circuit components on the main chip. Not some side menu of granular circuits, like the current implementation subscribes to.

The design surface must show how the huge granular circuits appearing in the current implementation are no longer the case in the new design.