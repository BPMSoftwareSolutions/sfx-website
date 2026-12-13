I’d make the **project** the unit of authoring and the **circuit revision** the unit of execution. You and the agent can work across an entire project in a familiar IDE. Either of you can write a function, change an import, or refactor three files. Saving those edits creates a draft the platform can read. The only artifact eligible to run is a circuit revision, under the authority granted for that particular run.

There’s an important difference from the modernization work you’ve already done. When migrating an existing front end, you have a known implementation whose behavior you can compare against the SEJ in a browser. **For newly authored code, the original has never run. What establishes correctness is the user’s intended outcome, the declared properties of the circuit, and the fixtures that exercise it.** That changes what the IDE needs to put on screen. [Front-end kernel design and parity workflow](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/designs/frontend-kernel/README.md)

### What working in the IDE should feel like

Say you open a project and tell the agent, **“Show me how many units of this part are available at the selected store.”** The agent writes a Node function. You can edit it yourself. Beside the editor, the circuit board appears as the project reader resolves the draft.

1. **Select the inventory lookup in the editor.** The board highlights the corresponding provider port. You can see which store and part number go out, what comes back, and where the quantity becomes the result. Select the port on the board and the editor takes you back to the call that produced it. This should work across file boundaries.
2. **Inspect what the dependency contributes.** A local import resolves to another part of the project. A recognized external operation becomes a required port with a candidate provider binding. An unresolved dependency remains visible at the call site. That gives you the automatic discovery you want while keeping a crucial distinction intact: importing a package expresses a dependency; the estate decides which provider and effects the circuit may use.
3. **Run the fixtures on the board.** Give the fixture provider three answers: twelve units, zero units, and lookup unavailable. Watch the path and outcome for each. If the agent wrote a fallback that turns an unavailable lookup into zero stock, you can see the exact point where *“we couldn’t find out”* became *“the store has none.”* You can correct the draft and inspect the circuit change before a store system receives a request.
4. **Admit a live run of the inspected revision.** The estate checks the circuit digest, provider binding, and granted scope. The receipt identifies what actually ran. A later edit that adds a reservation call produces a different revision and exposes a new effect on the board. The earlier read-only admission cannot carry that change into execution.

That example gets to the alignment issue. An inventory lookup and an inventory reservation can both be valid code. Both can pass tests written around their own behavior. **The user asked a question about stock. The board gives them a place to notice that the proposed implementation also changes stock.** A declared property such as “every reachable provider operation is read-only” lets the verifier check that intent across the resolved graph, including paths the fixtures never visit.

### Give the agent the same inspection surface

I’d have the agent review both **the rendered board and the circuit behind it**. The screenshot answers questions a person would care about: Is the reservation branch visible? Can I follow it to the provider? Does the label tell me that it changes inventory? The structured graph answers a different question: Which reachable operation has that effect, and which source span introduced it?

The agent’s finding should join those views in one inspectable statement: *“This branch can reserve a unit. Your request only asks for availability.”* Clicking the finding should select the node, open the source line, and show the violated property. Pin the screenshot, graph finding, property result, and fixture traces to the same circuit revision. That makes visual review useful and gives formal verification a precise claim to check.

### Where I’d start in SFX

Extend the existing **coding-agent project** with an editable file tree, source tabs and diffs, the existing circuit inspector, and a fixture runner. The platform already records project and conversation membership across browser and desktop. Its project record explicitly leaves repository holdings and circuit-group revisions as separate evidence obligations. Those two pieces are the bridge from a project that holds conversations to an IDE that can tell you *which files produced the circuit you’re looking at*. [Platform project record](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/main/docs/coding-agent/projects/README.md) · [Website inspection design](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/designs/frontend-kernel/README.md)

**The first acceptance demonstration should be small enough to watch end to end.** A human and an agent edit a two-file Node project. An import crosses the file boundary. One external call becomes a provider port. The board updates. A user clicks from source to port and back, runs the three inventory fixtures, and sees an unintended write rejected by the read-only property. After correction, the estate admits the exact inspected revision and returns its receipt. Throughout that demonstration, the draft source is only ever read as data.

That is the foundation I’d carry into the other kernels, the front end, the back end, and the API catalogue. Each target supplies its reader, mappings, and provider contracts. The engineering discipline stays consistent: **people and agents can freely propose behavior in code; the path to real effects runs through a circuit whose intent, dependencies, and authority can be inspected together.**

---

Yes. **The running UI should be right there in the IDE, and you should be able to click it.** That’s why the front end is the right first target. You can write an interaction, inspect the circuit it produces, then experience that interaction yourself while the source and circuit are still in view.

Take the navigation tree you already have. You and the agent edit what happens when someone expands a declaration. The circuit board updates. You choose a fixture containing a declaration with three children and press **Run circuit**. The declaration appears in the preview. You click its disclosure arrow. Three rows open. Beside it, the board highlights the event your click raised, the state change, and the call that drew those rows. Select that call and the editor takes you back to the source that produced it.

I’d give the IDE three linked views:

| View | What you can do there |
|---|---|
| **Source** | Write with the agent, review its diff, and select an expression to find it on the circuit. |
| **Circuit** | Inspect the inputs, state, outcomes, and provider bindings. Choose a fixture and run the inspected revision. |
| **Preview** | Use the actual rendered UI. Click, type, expand, or dismiss something and see the path your action took. |

The preview can be **visually real while its data is controlled**. The page kernel handles the click and renders the result. A fixture supplies the declaration. Switch to a declaration with no children and click again. Now you can judge whether the empty state makes sense to a person, and the agent can capture that same rendered state and link its observation to the circuit trace.

One detail matters for trust: **keep the running preview pinned to the revision the user chose.** If the agent edits the source while you’re interacting with it, the IDE can say *“Draft changed · Preview running revision 12.”* When you run the new revision, the preview, board, and trace move together. You always know which behavior you just saw, and the draft retains its role as authoring input.

That gives you a concrete first acceptance test: **edit a Node interaction, inspect its circuit, run it with a fixture, click the resulting UI, and trace that exact click back to the source—all inside the same project.**
