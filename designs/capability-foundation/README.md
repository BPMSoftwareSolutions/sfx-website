# Capability foundation

## Review the Lifecycle canvas and the lease question

From the repository root run `node designs/capability-foundation/scripts/serve.mjs --port 4397`. Open [Lifecycle beside Consumers](http://127.0.0.1:4397/designs/api-catalogue-maintenance/prototype.html?view=lifecycle). This design server adds the view to the catalogue shell for review. The standalone sibling servers and the shipped app are unchanged.

Select **Play use case**, or [start at the held request](http://127.0.0.1:4397/designs/api-catalogue-maintenance/prototype.html?view=lifecycle&step=5). Open **Invocations** to see where the turn stopped. Select **Verified** and follow its receipts back to generation 49. Choose to resume and watch **Available** light when the engineer resolves the command. [See the turn produce the answer](http://127.0.0.1:4397/designs/api-catalogue-maintenance/prototype.html?view=lifecycle&step=11), then step through observation, citation and delivery. Only the engineer’s read lights **Fulfilled**.

The declarations were read from estate model 34. The recovery, runs and receipts simulate the proposed lifecycle. Playing it makes no estate writes or inference calls. The flask opens a circuit in the revision editor. A revision stays in this tab and has no run evidence of its own.

This is the two-screen review in [the transformation](transformation.md). The other eleven cases wait for the owner's review. The original version remains available below.

## First version

Follow a request from discovery to delivery. Inspect the declarations behind nine shared responsibilities, repair a failed decision, and see exactly what proves each readiness claim.

[Review the scenes and screens](index.html) · [Open the workspace](prototype.html) · [Original brief](reusable-foundational-capabilities.md)

This is a design simulation. All names, grants, observations, receipts and outcomes on the screens are examples. The lease scene starts from the reported unanswered question and demonstrates a proposed recovery. Nothing here invokes a model, admits a run, changes a catalogue, writes to a repository or grants access.

## Open the design

From the repository root, run `node designs/capability-foundation/scripts/serve.mjs` and open [the review](http://127.0.0.1:4197/designs/capability-foundation/). The server assembles the validated documents, shared Workbench icons, theme and browser validator. Opening the HTML directly from disk skips that assembly.

Start with **Prove the recipient can open the result**. Six claims have evidence. Open the seventh, inspect the refusal, then grant access to the named recipient and check delivery. The report and calculation stay the same.

The review links to fourteen representative screens. Its coverage table crosses all twelve use cases with the nine responsibilities. Select a cell to open the relevant decision. A dash means the scene does not exercise that responsibility. It says nothing about operational availability.

## Use the workspace

- **Decision** shows the request, observation, next action and typed scenario. Choose the action yourself, including an unsafe alternative, to see why a transition is held. Cancel leaves the same evidence in place.
- **Declaration** opens the whole design document, both member bindings, examples and digest. Try a revision, change an edge type, check it, repair it and store the trial. Download it from Trial revisions. Trials live in this tab. A changed draft has no inherited qualification.
- **Receipts** opens the flight in reverse order. Follow an observation to its basis or earlier receipt. Save evidence exports only the current simulated history, marked as a simulation.
- **Lifecycle** distinguishes prior evidence, steps ahead and stages outside this flight. Select a stage for its governing rules, responsibilities and receipts.
- **Foundations** shows the reusable responsibilities this flight exercises. Inspect the input, result, effect boundary, acceptance check, failure response and other callers.
- **Readiness** keeps declaration, completeness, publication, selection, caller availability, verification and fulfillment separate. Open a claim for its source. An unproven claim links to a preview of the later proof. Going there moves the simulation clock.
- Play, pause, restart, step, scrub, change speed or hide captions. Guided mode waits for the person. Space toggles playback, arrows step, Home and End seek, Ctrl or Command K finds a scene or action, and Escape closes an inspector. Copy a paused address to return to the same position. On a phone use Scenes and Readiness above the request.

The ordinary action and the player reach the same retained design states. Playback and seeking preview decisions, including authorizations. In the product, inspecting a state is a read. Only a separate authorized operation can change it.

## Use cases and acceptance

| Scene | Decision to inspect | What closes the request |
| --- | --- | --- |
| [Pickup](prototype.html?scene=pickup&play=0) | Repair a unit mismatch and a strict comparison | Both sides of the inclusive threshold agree and the desk opens the decision |
| [Reuse](prototype.html?scene=reuse&play=0) | Resolve the same digest as a different caller | Checkout uses its own grant without a duplicate declaration |
| [Invoice](prototype.html?scene=invoice&play=0) | Correct the C# midpoint binding in memory | Nine observations agree across three language profiles |
| [Grant](prototype.html?scene=grant&play=0) | Narrow a proposed warehouse grant | One scoped hold is returned |
| [Lost reply](prototype.html?scene=lost&play=0) | Reconcile a committed effect | The existing hold is delivered without a second write |
| [Absent effect](prototype.html?scene=absent&play=0) | Establish a terminal abort and absence | A retry under the same key commits once |
| [Conflict](prototype.html?scene=conflict&play=0) | Preserve a competing zone change | Rebased qualification covers both rules before selection |
| [Lease](prototype.html?scene=lease&play=0) | Resume the missing source obligation | The original conversation receives a checked, cited answer |
| [Delivery](prototype.html?scene=delivery&play=0) | Repair recipient access | The analyst opens the original report |
| [Restoration](prototype.html?scene=rollback&play=0) | Move the pointer and an independent pin | Both callers resolve the qualified revision and the retired run remains inspectable |
| [Verifier](prototype.html?scene=foundation&play=0) | Qualify a shared verifier independently | The negative and positive controls agree and all dependent workflows resolve |
| [Source](prototype.html?scene=source&play=0) | Repair one differing branch | Eight paired results agree and the authorized proposal is readable without a merge |

## Implementation handoff

The workspace brings evidence together for design review. In the product, use the existing shell and the named surfaces. The API catalogue authors, composes, checks, publishes and selects. The estate owns declarations and stores the complete document against the expected basis. Identity retains actors, runs and evidence. The API host and SDA kernel remain stable. The platform presents published projections. A responsibility can be provided by several declarations or a composition. The names in the coverage table describe behavior and imply no new host routes.

The declaration contract here describes the complete input to this design's two-member examples. Its digest identifies the canonical design document. Production authoring binds the real declaration, dependency closure, expected parent digest and review manifest. The local editor checks schema and edge compatibility and exports a trial. It cannot qualify a new live implementation. The scene observations are retained separately from the expected vectors.

| Change | Source |
| --- | --- |
| Responsibilities, owners, lifecycle, claims, icons, use case order and screen links | [Foundation data](data/foundation.json) and [contract](contracts/first-foundation.draft.schema.json) |
| A request, declaration, variants, decisions, evidence and observations | [Scene documents](data/scenes/) and [contract](contracts/first-scene.draft.schema.json) |
| Transition prerequisites, comparison and digest lineage | [Shared model](js/model.js) |
| Pinned screen facts | [Observations](data/screens.json) and [view contract](contracts/first-view.draft.schema.json) |
| Review, workspace, playback and responsive layout | [Renderer](js/page.js) and [styles](styles/foundation.css) |

Add a case as data. Give every decision an admissible choice, a rejected choice and the reason. Keep earlier failures visible. End with recipient evidence. A new case using the same mechanisms needs no renderer branch.

## Check a change

Run these from this folder.

```text
node scripts/check.mjs
node scripts/scene.mjs lost --at 4
node scripts/look.mjs
```

The cheap check validates contracts, shared identities, transitions, digests, adverse evidence and pinned screens. The browser walk uses installed Chrome and real pointer input at 1360 and 390 pixels in both themes. It exercises every scene, refused choices, claims, lifecycle, examples and an invalid then repaired trial. Supply a temporary output directory to the walk to keep review images. Inspect an intentional screen change before refreshing the pins with `node scripts/check.mjs --record`. Recheck the resulting diff.

The server reads the scene documents once per bundle request. The browser replays only the selected prefix to move backward. No recorded image or duplicate page implementation is needed. The check pins stay outside the page load.
