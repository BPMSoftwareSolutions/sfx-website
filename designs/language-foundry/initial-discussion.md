I created a working **SideFX language foundry** around one rule: **the contract governs what a passage is allowed to mean; the writer has room to say it naturally.**

Language-Foundry.md[Language-Foundry.md](sandbox:/workspace/scratch/908b40a6bb34/foundry/Language-Foundry.md) · SideFX-Language-Foundry.zip[SideFX-Language-Foundry.zip](sandbox:/workspace/scratch/908b40a6bb34/SideFX-Language-Foundry.zip)

The clearest example came from the production screen. A file that passes browser parity is labeled **“SEJ, held.”** Someone familiar with the project might understand “held.” Someone looking at that screen for the first time has to guess. **“Matched in browser tests”** tells them what happened. The detail underneath explains that the original file and its SEJ behaved the same way in every example tested. Calling it “Ready to replace” would introduce an approval decision the tests never made. That’s the kind of intent drift the foundry is designed to catch. [Production screen wording](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/e602573958f079c3ec7932e52c375f018379ab3b/live-circuit/circuit/agent/frontend/data/surface.json)

I found three other patterns worth preserving in the contract.

| Surface | What I found | How the foundry handles it |
|---|---|---|
| Design scene | The opening says all 181 files are still code. That describes a moment in the replay. Read on its own, it sounds like today’s inventory. | “At the start of this replay, all 181 console files are JavaScript.” The narration carries its time context. The scene’s `do` field owns the actions. [Navigation scene](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/designs/frontend-kernel/data/scenes/navigation.json) |
| Design documentation | The integration plan explicitly addresses a coding agent and tells it how to settle conflicting instructions. Copying that paragraph onto a screen would carry those instructions to another audience. | A human overview can say, “The integration work belongs in sfx-platform.” The full implementation directive stays with the engineering plan. [Integration plan](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/docs/frontend-kernel-integration.md) |
| User stories and Gherkin | The Reveal story asks for “attributable implementation testimony.” The underlying need is specific and understandable. | “I need to be able to trace those findings back to the file.” The companion Gherkin example keeps the starting condition, event, and digest-bound result explicit. |

**The deterministic part is the passage from reviewed meaning to published wording.** Each entry identifies its source, intended surface, facts, and basis for the claim. A simulation, a recorded observation, and a requirement each say something different about the world. Once wording is reviewed, the projector reproduces it exactly. It rejects changed source excerpts, mismatched facts, lost placeholders, and unexpected fields such as an action embedded in a narration record.

That gives you a practical boundary for model inference. A model can propose a clearer sentence. The proposal cannot grant approval, dispatch a scene action, or turn a design goal into a claim about production. A schema can enforce that boundary in the data. Editorial review still decides whether a sentence sounds like something you would actually say and whether a reader will take the intended meaning from it.

The package contains the JSON Schema, eight worked records, a wording catalogue, a projector, and regression checks. Schema validation and the projection tests passed. This is a runnable reference implementation. Integration into the two repositories and browser verification of the rewritten copy remain open.

---

I’d call this the **SideFX content refinery**. For phase one, I’d give it a concrete job: **take one complete UI surface from existing copy to published, verified wording, then use what you learned to clean up the next surface at lower cost.**

The unit of work matters. If you send a model a thousand isolated strings, it can make each one sound better while making the application harder to understand. On the Files screen, “SEJ, held” and “Replaced” describe different states. The refinery needs to see them together, along with the evidence that puts a file in each state. **Review by screen and user task. Reuse by meaning. Publish by revision.**

### How I’d run the first phase

| Step | What happens | What you keep |
|---|---|---|
| **1. Inventory the Files screen** | Enumerate the visible labels, state descriptions, tooltips, empty states, and errors. Capture where each appears, who sees it, what triggers it, and which values are inserted at runtime. Record wording that already works, such as “Close.” | A baseline you can check for completeness and revisit when the screen changes. |
| **2. Use the frontier model for the first editorial pass** | Give it the screen in context, the state definitions, and a few examples of how you would explain them. Have it propose wording and identify any distinction the source leaves unclear. Review the proposals together as a screen. | Accepted wording, rejected alternatives with reasons, and unresolved questions assigned to the owner of the behavior. |
| **3. Extract a rule from repeated decisions** | Take a decision such as “a status label names what the available evidence establishes.” Try it on a different state or screen that was held out of the first pass. Include a case where similar wording would be wrong. | A versioned rule, its applicability conditions, and fixtures showing where it applies and where it must stop. |
| **4. Route each new item to the least expensive qualified path** | An exact match on meaning, evidence, surface role, and placeholders reuses approved wording. A qualified deterministic rule handles known variations. The estate’s **Typesafe AI** provider proposes wording for bounded cases it has demonstrated it can handle. Novel cases go to the frontier model. Ambiguous product meaning goes to its owner. | Each decision records which route handled it, which rule or provider revision it used, and what passed review. |
| **5. Publish and verify the screen** | Publish the approved content revision through the governed API catalogue. Have the UI load it and exercise the actual states in the browser. Check what users see, including placeholder substitution, accessible names, and whether the wording still fits. | A receipt connecting the reviewed copy, published digest, and revision the client actually displayed. |

### What makes this distributable

I’d make the **reader and publisher** the one-time integration. The UI binds a stable content ID to each place where words appear. The refinery publishes immutable, versioned content bundles to cloud storage through the API catalogue. A small manifest selects the approved bundle for each surface and locale. Clients resolve that manifest, verify the bundle, and use one revision consistently across the screen. A wording correction then takes a content publication. A rollback selects the previous approved revision. Neither operation requires rebuilding the front end.

The editorial rules and provider routing can evolve independently of the published words. Promoting a rule or qualifying Typesafe AI changes how the **next candidate** is produced. It does not silently rewrite copy people are already reading. And opening a screen never requires an inference call. **The model cost is incurred once during refinement; every client can reuse the published result.**

I’d qualify Typesafe AI **one content family at a time**. File-state labels are a reasonable first family. Test it on held-out examples, especially adjacent states such as “matched in browser tests” and “approved for replacement.” Track whether it preserves that distinction, whether reviewers accept its wording unchanged, and what each accepted item costs. A provider that performs well on state labels can take that workload while error-recovery instructions follow their own qualification path. That keeps provider choice variable and makes the acceptance criteria durable.

**My phase-one completion test would be two publications.** First, publish the cleaned-up Files screen and verify it in the client. Then change one approved phrase, publish again, confirm the new revision appears, and restore the earlier revision. Do the second publication with **no frontier call and no front-end deployment**. That proves the operating model you actually want. The measure of progress after that is how much of the next screen can go from inventory to publication using decisions the estate already knows how to make.
