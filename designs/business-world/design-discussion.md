# The owner's brief, verbatim

2026-11-20. Every quoted word in this design's data (`{"from": "design-discussion.md", "quote": …}`) is checked against this file by `node designs/business-world/scripts/check.mjs`.

---

This is how we need to proceed. Someone could watch a character solve a business problem on the YouTube channel, open that same scenario in Learning Studio, and then put the character, buildings, machines, and workflow pieces on a table to rehearse it with their team.

That connects the whole idea: **a business world people can watch, explore, practice in, and physically assemble.**

## The character gives mechanics a purpose

The current scenes already have objects, relationships, and movement. The next layer gives the viewer a reason to care:

- **A person:** Who are we following?
- **An objective:** What are they trying to accomplish for someone?
- **An obligation:** What must the business actually deliver?
- **A complication:** What makes the outcome uncertain or difficult?
- **A decision:** What can the character legitimately do next?
- **Evidence:** What establishes what happened?

Let's attach characters to **business roles**, with their stories taking them through the relevant mechanics. A devops engineer, warehouse coordinator, payroll specialist, customer service representative, and data center operator each encounter different parts of the same operational world.

That also preserves the teaching discipline. The business promise comes first. The contract defines fulfillment. The composed scenarios show how people and systems work toward it. The mechanics become understandable through their role in that story.

## Picture one complete episode

### “Maya’s last shipment of the day”

Maya coordinates a warehouse. A customer needs a replacement order handed to the carrier before the afternoon cutoff.

We see the customer, the order, inventory being reserved, the packing station, and the carrier gate. The camera follows the work. The soundtrack builds as the deadline approaches.

Then the carrier’s handoff acknowledgement fails to arrive.

Now there is a meaningful question:

> **What evidence allows Maya to tell the customer that their replacement has actually left the warehouse?**

The audience can see the machinery moving. Maya can see that the request was accepted. But the story’s resolution depends on the handoff evidence required by the contract.

A reconciliation scenario might recover the carrier’s authoritative record for that parcel. Or the episode might end with the handoff still unresolved and a clearly owned follow-up obligation.

The tension comes directly from the business process: a person wants to keep a promise, and the available evidence determines what they can truthfully say and do.

### The same story has several editions

| Edition | What people experience |
|---|---|
| **Live operations** | Follow the current operation, with observation times and explicit known or unresolved states. |
| **Playback** | Reconstruct a particular execution from its retained evidence. |
| **Simulation** | Introduce a declared fault—such as the missing acknowledgement—and explore the resulting decisions. |
| **Interactive training** | Take Maya’s role, make a choice, and inspect the evidence supporting its consequences. |
| **YouTube episode** | Watch an edited story with characters, camera direction, dialogue, sound, and a debrief. |
| **Physical tabletop exercise** | Assemble the warehouse, packing station, carrier gate, parcel, and characters; work through the scenario together. |

A disaster recovery exercise could use the same cast and setting with a different initiating event. A facilities exercise could move the viewpoint to the person responsible for keeping that warehouse operational.


We'll start with this one:

https://www.sidefx.io/admin/workbench/p/learning-studio/learning/courses/reliability-performance#brief-R01-2

---

Then, the same day: “If you feel more comfortable creating the design first to give you an idea of the architecture runway then go ahead and create the design in the designs folder.”

On the first 3D scene (`scene.html`): “All I see is 2D, right now. Instead of running some expensive process, just create one scene for me right now in 3D spatial.” Then, having played it: “Wow! Now that's powerful! Yeah, baby. Let's scale that out for the remaining. Perfect.”

And: “We'll use filmcraft for the video output that the user can download: https://github.com/storytold/filmcraft”, with the owner's checkout at `C:\labs\Repos\filmcraft` (v0.8.0). The design pins FilmCraft's latest release, 0.20.1 (2026-11-12), whose Windows CLI was downloaded, checked against the release's SHA256SUMS.txt and run headless to make the film (`data/film.json`, `scripts/film.mjs`).

---

On 2026-11-21, to the Scene Builder (designs/learning-studio-scene-builder): “A scene like this:”, with this description, from which the episode warehouse-that-thinks is composed:

Create an interactive 3D simulation titled **"The Warehouse That Thinks — Fulfill 100 Customer Orders."**

Build a realistic, bustling fulfillment center with warehouse workers, autonomous mobile robots, forklifts, conveyor belts, inventory shelves, packing stations, loading docks, and delivery trucks.

**Business objective:** Fulfill 100 customer orders accurately, on time, and without shipping unavailable inventory.

A warehouse manager is the main character. She receives 100 new customer orders on her operations dashboard and must coordinate the warehouse to fulfill them.

Animate the complete business process:

1. **Orders arrive:** Customer orders appear on the dashboard. Watch order data travel into the warehouse management system.
2. **Inventory reservation:** The inventory system checks stock levels and reserves available products. Show successful reservations and out-of-stock exceptions.
3. **Robot dispatch:** Autonomous robots receive picking assignments. Watch robots travel between shelves, collect products, and deliver them to packing stations.
4. **Human collaboration:** Warehouse employees verify items, pack boxes, print shipping labels, and resolve exceptions.
5. **Unexpected disruption:** A robot breaks down in an aisle while carrying an urgent order. The manager receives an alert and must decide whether to assign another robot, send a human worker, or delay the order.
6. **Recovery:** Animate the chosen response. Show how affected orders are rerouted while independent warehouse operations continue.
7. **Shipping:** Completed packages move along conveyors to loading docks. Workers load delivery trucks and confirm carrier handoffs.
8. **Business outcome:** Display orders fulfilled, delayed orders, inventory accuracy, processing time, and actual shipping confirmations.

**Make the entire environment interactive.**

Allow the user to walk through the warehouse, orbit the camera, follow individual robots, select employees, inspect inventory shelves, and enter the control room.

Clicking any machine, robot, workstation, or software system should reveal its operating responsibility, input/output ports, provider bindings, current execution state, and observable results.

Let the user pause execution, inspect the failure, select a recovery option, resume operations, and replay what happened.

Show information flowing between the customer ordering system, warehouse management system, robot fleet controller, inventory database, and shipping provider as animated connections.

**Governing rule:** An accepted order is not a fulfilled order. Fulfillment requires verified inventory allocation, successful picking and packing, and confirmed carrier handoff.

End with a live operations dashboard showing which orders were genuinely fulfilled, which remain unresolved, and the evidence supporting each result.

Make this feel like a living business with people, machines, decisions, movement, consequences, and measurable outcomes—not a static architecture diagram.
