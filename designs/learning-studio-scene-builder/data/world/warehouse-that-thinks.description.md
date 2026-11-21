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
