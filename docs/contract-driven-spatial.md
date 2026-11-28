# Contract-driven content at full fidelity

**2026-11-20 · a record of what was built in one day, and why it held without deep testing**

The owner, after trying it in the app: “Our contract-driven development for content is at its highest level of fidelity that I've ever seen. The fact that you didn't even how to do deep testing to make those changes is compelling.”

This page records what was built, the method that made it safe to build that fast, and how to extend it. The build plan and its costs are in [estate-engineering-plan.md](estate-engineering-plan.md); the approved design is [designs/3d-estate-engineering](../designs/3d-estate-engineering/README.md).

## What was built

In one session, from an approved design to the product. The owner tried each step in the app before the next one started.

- **The composer's Spatial view.** A composition derived from a run stands as an assembly of capability boards. Each board carries its capability's real circuit: every operation drawn as the machine of the port it ran through, in its scenario's order, read from the run the composer already reads. Spatial adds no estate read and admits no run.
- **Stickers.** Every machine wears its mechanic's name and every board its capability's, printed on the part and read by coming close. The floating labels are off by default.
- **Play through the circuits.** The dot moves machine to machine through each circuit and along each call to the circuit it reached and back. The camera follows the execution, live or replayed, and lets go when the person moves it.
- **One set of controls on every Spatial diagram.** Top view, Tilted view, Zoom out, Zoom in, Fit and Expand, in that order, on the composer and on every Learning Studio figure.
- **Expand lays the figure over the workbench's view, to the pixel.** The figure covers the view exactly: beside the rail and the sidebar, under the header, and following the view when the sidebar opens or shuts. The page keeps its height under it, the view does not scroll, and Escape lays it back where the page was. Every Learning Studio figure Expands this one way (`public/js/scene.js` `layOver`), Flat and Spatial alike, and the composer lays its scene over the view by the same measure in its own script (`public/js/workbench-estate.js`). Its hooks (the view it finds, the classes it sets, the four measures) are declared in `contracts/ui/scene-hooks.json`, and `scripts/learning/walk-reveal-layouts.mjs` measures each edge to within half a pixel. A design page has no workbench around it, so its "fill the window" never carries into the app: there `.wb-main` isolates its layer, and a fixed figure that fills the window lies under the rail and the sidebar. The owner, 2026-11-22: “Fix this. The left side of the view is getting cut off when expanded. simple stuff, man. Make sure the precision is contract-driven.”
- **Every object moves.** The composer's 46 mechanics (67 joints) and the Learning Studio's 60 entity types (142 joints): 106 rigs, each playing its action when the flow reaches it or it is picked.

## Why it held without deep testing

Every visual fact is data under a contract, and no renderer holds one. A change is therefore either data, which its contract validates when it loads, or engine and renderer code, which the type check, the hooks comparison and the data-driven tests hold. Nothing needed a browser to be proven correct; the owner's own use was the acceptance ([sdlc.md](sdlc.md#who-does-what)).

| What | Where it lives | Its contract |
|---|---|---|
| Each mechanic's object, ports and rig | `src/content/workbench-estate-kinds/<family>.json` | `content/workbench-estate-kinds` |
| Each entity type's object and rig | `src/content/workbench-learning-objects.json` | `content/workbench-learning-objects`, the rig by reference to the one rig grammar |
| Camera, controls, triggers, stickers, paths, budgets | `src/policy/workbench-estate.json`, `src/policy/learning-spatial.json` | `policy/workbench-estate`, `policy/learning-spatial` |
| Every word the composer's view draws | `src/content/workbench-estate.json` | `content/workbench-estate` |
| What a page carries for the scene | the page catalog and the view data, built by the server | `workbench/compose/spatial-catalog`, `workbench/compose/spatial`, `workbench/learning-spatial-catalog` |
| Every selector, class, attribute and custom property a script uses | `contracts/ui/*-hooks.json` | `ui/hooks`, compared with the script's own text |

Three things are implemented once and shared by every Spatial diagram:

- **One engine**, [public/js/spatial-engine.js](../public/js/spatial-engine.js): the camera, both painters, framing a part (`fitOn`) and motion (`jointMove`, `chainOf`, `poseAt`, `setJoints`).
- **One rig grammar**, declared in `content/workbench-estate-kinds` and referenced by the Learning Studio's objects.
- **One set of rig rules**, [src/lib/spatial-rig.js](../src/lib/spatial-rig.js) (the tests reach it through [test/helpers/rigs.js](../test/helpers/rigs.js)): an action for every trigger, every joint attached where its parts meet, every action inside its joints' ranges. Both data tests use it, so does the author's check, and so does the asset kit when it assembles a person or machine from components a model chose.

## The checks, and what they cost

Every check runs in seconds. None of them is an agent crawling, a browser run or a reviewer.

| Check | What it holds |
|---|---|
| `node scripts/contracts/generate.mjs --check` | the generated validators, bundles and enums match the contracts and the data |
| the type check | the server and the loaders against their types |
| `node scripts/contracts/compat.mjs` | every contract change is a new version; `node scripts/contracts/bump.mjs` moves a contract and every contract that refers to it |
| the contract suite (936 tests) | every data file, editor bundle, registry claim and hooks file against its contract |
| the data-driven tests | the rigs, the page budgets, the page catalogs and the composer stage's markup in each state, from the data alone |
| `node --test test/critical/*.test.js` | the app boots and every page answers |
| `node scripts/spatial/check-rigs.mjs` | a rig author's answer, for one family or a draft |

## What the cheap checks caught before any push

- **The Learning Studio's page budget, twice.** The shared engine grew with the composer's sticker drawing. The drawing moved into the composer's own script, and the engine gained a generic hook (a face that paints itself) in place of composer-only code. Later the owner lifted the budget for movement.
- **The composer's catalog contract** still required three camera views after the toolbar became Top and Tilted.
- **The hooks comparison** found two selectors passed through variables, which it cannot see. Both became literals.
- **The contract suite** found a hooks purpose over its 200-character limit.
- **The version gate** required new versions of contracts already on `main`, and the bump tool carried every reference.
- **The dependency rule** found a server module reaching content through the Learning Studio's modules. The composition root now hands it the mechanics.
- **The rig checker** held all 106 rigs, and held each Learning Studio type to look exactly as before at rest: every original part kept once, unchanged, fixed or carried by a joint.

## How the work was split

The session directing the work designed the contracts and built the shared pieces. Lighter-tier agents did the volume against them:

- Five agents built the composer's Spatial view from the pinned interface: data, interface, server, script, then the crawl.
- Nine agents authored 61 rigs in parallel in about two minutes. Each was gated by the rig checker before it returned, and none edited the repository's data. The drafts were merged with [scripts/learning/merge-rigs.mjs](../scripts/learning/merge-rigs.mjs).

## The owner's decisions on the way

Each was written into this repository the same day ([AGENTS.md](../AGENTS.md) rule 15).

- “You've already generated the JSON data contracts for the mechanics, so I don't see what the problem is and why estate authoring was even brought up.” The build draws the approved design's own data.
- “STOP CRAWLING!!!” A change comes back with only its cheap checks.
- “We need to put the label of the mechanic on each of these components like a small sticker.”
- “When I click play, I want the camera to zoom in on each circuit so that the user can doesn't have to manually zoom in just to follow the execution.”
- “there's supposed to be these same controls on every spatial diagram where I can expand it, change to top or tillted view, etc.”
- “every mechanic and diagram component is to have a movement defined. No limitations are to be imposed on this.”

## A new kind of scene gets its own contract, not borrowed limits

The owner, 2026-11-21, on a warehouse floor drawn under the Learning Studio's teaching-diagram limits: “I'm not sure why we would have these limits during our exploration phase: 24 edges and six flows per diagram, with 40-character node labels.” Those limits keep a lesson's diagram readable (three to nine cards, three rows of four); the Studio's layout and renderer have none. A floor the story moves through is another kind of scene, so it has its own draft contract (`designs/business-world/contracts/floor.draft.schema.json`) with no borrowed limit, drawn by the same engine. The teaching diagram keeps its lint. A new kind of scene's own bounds are data; it gets no code of its own ([a scene is data](#a-scene-is-data-building-one-writes-no-code)).

No scene is refused for its size. The Spatial policy's byte budgets, a figure's view data and the layer a page loads, are gone (policy/learning-spatial v4, 2026-11-22). So is the Scene Builder's refusal of a candidate whose view passed 2,560 bytes (`src/policy/learning-scene-candidate.js`). The owner, 2026-11-22: “Let's remove the blocking budget test. I didn't authorize that anyway.” And on the Scene Builder's refusal: “No. We should not have refusals”.

## A generated scene is measured for noise before it lands

The owner, 2026-11-21, on the warehouse floor the Scene Builder composed (about thirty labels at once over each other and the objects, a label cut short, a hub's every link arcing across the whole floor, a row holding most of the scene with objects inside one another, trucks on the dock, a person inside a truck): “The harness needs to protect the render from noisyness (labels, arrows, congestion and lack of space, objects bunched together, etc.)”

So the agent loop that composes a scene measures its render, deterministically and with no visual inference, before the scene lands, beat by beat as people and machines move, against bounds that are policy data, never literals:

- **Space:** every object's footprint (from its type's geometry) clears every other's, at home and at every mark a beat moves something to; a floor's cells are spaced by the footprints standing in them, not by a flat card's size; a place holds what its area holds.
- **Labels:** no more labels than a shot's budget at once (the beat's focus and what the person picked; the rest on hover or pick), none cut short, none over another or over an object.
- **Arrows:** only the edges the flow is on are drawn lit, as the estate design draws them; a link does not cross the floor over other places when the layout can keep its ends near.

What the layout can mend it mends (spacing cells and marks by footprint); what only the plan can mend (too much in one place, a label too long, a link that has to cross the floor) goes back to the model's conversation as a finding, and the loop goes on until the render holds.

The consumer measures generated geometry with `src/lib/learning-scene-noise.js` against the bounds in `src/policy/learning-world-noise.json`, and the words of every finding it sends back are that policy's too (`findings`), never code. World landing resolves each selected kit component, arranges the floor, and checks the opening shot, the story and its decision branches before retaining the episode. The player uses the resulting positions, focus and active links. A finding identifies the affected object, label, link or shot so the plan station can revise it.

## A scene is data: building one writes no code

The owner, 2026-11-21, after comparing how a coding agent builds a new scene with how the consumer's agent loop builds one: “If a coding agent needs to write additional code to build a new scene then we are missing tooling that enables the process to be data-driven. If you have to write new code to build a scene then the consumer agent will have a limitation.” And: “that means we're missing the foundational invariant that the architecture requires for this level of variability.”

Objects already hold to this: a new mechanic or entity type is its parts and rig in JSON, with no code change ([below](#how-to-extend-it)). Scenes do not. Each kind of scene is its own code: a teaching pattern, a capability estate and a living business each have their own assembler and player. When a description asks for something a player cannot do yet, an agent writes player code. The warehouse episode is the record (5077941): following a robot, a part's card, the population's tally and the path a choice takes were written into the business world's story, stage and episode scripts. A coding agent can do that. The consumer's agent loop makes data, so it can only recast the kinds of scene that exist, from a fixed kit. Asked for a billboard beside a freeway with a car driving past, it has no billboard, no road and no way to drive a car along one.

The rule, for every agent:

- **A scene is data under one scene contract, played by one engine** ([the target model](architecture.md#3-target-model-invariant-core-variability-shell)). What varies from scene to scene is data: what stands where, what moves and when, what is said, measured or taught. A story, a decision, a tally or a lesson is a layer of that data, not a kind of scene with code of its own.
- **Building a scene writes data only.** If an agent has to write code to build one, the invariant is missing a piece. The piece is added to the invariant once, for every scene, under a contract version, and never written for the one scene.
- **Build with what the invariant already has.** Before adding a piece, write the scene as data with the contract as it stands. A piece is added only for a gap that stops the data from saying what the scene needs, and it stays generic: nothing in the invariant is named for one kind of subject, such as a capability. The owner, 2026-11-22, on a capability reader added to the infographic layer when an infographic of the capability could be written as data: “We've already built the infrastructure for infographics to be generated via data only. If you find something missing that prevents the variability then that's different. The foundational invariants must remain generic.” And: “Whatever we do has to be doable via data only so that we can eventually give this to a model to propose. Models won't be writing code.”
- **Parity.** An agent builds a scene with the same tools the consumer's agent loop has. Whatever the agent needed that the loop lacks is the gap to close first.
- **Nothing around the data escapes, and nothing is dropped to get there.** The owner, 2026-11-21, on the pages, page data, stylesheet and carry tool an agent wrote beside a scene's data: “The agents can produce these and therefore they escape the foundational invariants, right?” And: “we must ensure everything is data-driven for maximum variability within the foundational invariants”, “so I don't want to lose any of the functionality you've built, period.” So what an agent can write besides a scene's data is held too. **A scene is its data, and nothing else exists for it.** The owner, 2026-11-21, on a page and a page-data file written for each scene and then checked: “So I'm still confused and very concerned about these bespoke files that the scenes depend on”; “the models can't generate html and js code”. A scene's page is built when it is asked for, from its data and the object types where they live, after every check; no page, page data or other file is written for a scene, and a check finds one if it appears. A model writes a scene's JSON, and that is all a scene is. The hooks the runtime uses are declared and compared with its text, and found in the pages the layer builds. Every class its stylesheet styles is drawn, and every class drawn is styled. The sizes and settings the runtime and stylesheet use are data. A scene carried over from another layer is its data from then on: the tool that carried the business world's warehouse was retired (2026-11-28) once the warehouse had grown as data (its walls, windows and 13 sound effects), since running it again would have erased them, and the [consolidation plan](../designs/learning-studio/Learning-Experience-Consolidation-and-Retirement-Plan.md) removes the business world. When something escapes, it is brought under the invariant as data and checks, keeping everything it does; it is never removed to make the invariant hold. The design that holds this is [designs/scene-layer](../designs/scene-layer/README.md).
- **An object is its data too: what a generator computed is its recipe.** The owner, 2026-11-28, on the scripts that wrote the motor shop's, the sovereignty world's and the field guide's objects: “We need to create foundational invariants that can replace these bespoke scripts.” And: “The foundational invariants need to be driven by JSON contract/schemas so that new objects, scenes, videos, and content doesn't require bespoke code implementation.” A type whose parts are computed (fins all round a frame, a row of bolts, a leaf turned on its hinge, a chain's links, a belt laid along a curve, the finish each part wears by its colour) is written as its recipe ([contracts/recipes.draft.schema.json](../designs/scene-layer/contracts/recipes.draft.schema.json)): named values and formulas, copies, pieces with parameters, moves, bars and arcs, paths with their ways, key tables, dress rules and seeded scatter. The layer puts each type together when it loads, holds it to the type contract and the rig rules, and writes nothing for it. No object is drawn by a script of its own. A construct the grammar lacks is added to the grammar once, for every object, and a generator's output is moved onto recipes only when every type comes out the same, part for part and number for number ([the record](../designs/scene-layer/README.md#objects-are-their-recipes)).

## A scene's visual fidelity holds across the whole view

The owner, 2026-11-22, after seeing Lab 04's realistic OpenArt image behind block-built people, counters and laptops: “We only got one wall in the back. Everything inside the scenes look fake compared to the OpenArt.” A realistic image on one wall does not establish a coherent realistic scene. The people, furniture, room, equipment, lighting and camera composition must belong to the same visual treatment.

The owner clarified the Spatial requirement after seeing the photographic substitute: “We're supposed be enhancing the 3D objects.” Give rooms, people, furniture and equipment geometry, depth and their own roles. Improve their materials, light and composition together. Retained artwork belongs on declared surfaces or beyond the modeled set. Rigs move the people and equipment. The scene data drives the exact evidence on the devices.

Lab 04's warm shop shows the cost of waiting. Its cool operations workspace shows the team investigating on their laptops. Inspect the rooms from more than one angle and follow an authored action to see its movement and evidence in context.

## A scene of a situation stands the situation's counts

The owner, 2026-11-25, on a Retail closing hour world that stood one storefront for the store population and one clearing house for every partner: “When I increase the store count to 100, I should see 100 stores. The simulation needs to represent the real environment and simulation in 3D.” And: “the object counts in the simulation must map to the situational metrics.” And, in the [SRE spatial simulation product specification](../designs/simulation-layer/SRE-Spatial-Simulation-Product-Specification.md) that controls this rule (its population rules POP01 to POP10 and acceptance cases AC01 to AC24): “If I say the situation is a hundred stores, I need to see a hundred stores in the 3D spatial, not one store pretending to be a hundred.”

- **Exactly the declared set, at every distance.** For each kind, the scene's member identities equal the scenario's, with none missing, extra or bound twice; a label saying “100 stores” proves nothing. No cluster, district, count badge, billboard or sample stands in for members, near or far, and nothing caps a population: not the renderer, the contract, the authoring loop, a slider's range or a frame-time budget. Instancing and shared geometry are allowed only with every member's identity and picking kept.
- **Only in the application.** A design page helps build it; the requirement is met in the app, through its own navigation, and nowhere else.
- **Every member stands.** A scene that shows a situation stands a member for every member the situation counts: a storefront for every store, a pod for every pod standing at the moment, a clearing house for every partner, a boundary for every region. One object never stands for a count.
- **Its motion is a run's.** What moves and piles up is the run of the situation's model (designs/simulation-layer), played in the page. A store's lamp is its latest batch's state, and a pile at a stage is one crate for each batch there. The scene invents no queue, completion or timeout of its own.
- **It is data.** The scene layer declares it (scene.model, populations, piles, flows):
  - a population counts by one of the model's populations, or by a stage's units;
  - a pile counts the items in some states;
  - a flow moves a dot for every item entering a stage.

  A population of any size is drawn at once (instanced), so 5,000 stores cost one draw for each part of a storefront.
- **It is checked.** The simulation layer's check holds that every population the model counts by a situation param stands exactly that many members, at the review's situation and with the counts changed. In the application, `scripts/learning/walk-sre-world.mjs` holds the SRE dashboard's world the same way through the world's own find: every population's first member and its last stand, and not one past the last (100, 682 and 10,000 stores; 3 regions and 5 partners).
- **Every situation element stands and reads in the world.** The owner, 2026-11-25: “We need every situation to be mapped every visual 3D spatial element. … This needs to be data-driven through JSON. … Every situational element must be visible in the 3D spatial simulation.” Every input of the situation stands in the world as its own object, or as the members, tokens or held records that stand in its place (a world member's `stands`), and its value reads in the world on a plaque that prints its name and the words the workspace gives it (a thing's `spatial.plaque`). `test/contracts/simulation-world.test.js` holds every input of the workspace to it.
- **Every card stands at its own granularity and its member's scale.** The owner, 2026-11-27, on the Retail closing hour world beside its Flat and relief drawings: “All those icons/objects (the closing store, admission and work, and the partner and the evidence) need to become 3D objects in the simulation.” And: “the scale of object representation needs to match as well. So we're talking about granularity here”. Every card of the Flat drawing stands in the world as its own 3D object, once for each member of what the run counts it by, never one beside the members:
  - what belongs to a member stands at that member, as a population counted by the same population as the one it stands `per`, at the member's own scale: each store's clerk, counter and clock in that store; each partner's interface and file pickup at that partner;
  - what a batch has in a state stands as that state's own object, a token for each batch: a receipt for each acknowledged batch, a confirmation for each confirmed one, a reconciliation check for each reconciled one (a pile's `object`);
  - one object stands for a card only where the situation has exactly one: an observation window, a retention archive, the thing a run's flows, reads or attempts are routed through.
- **Nothing hides what a member does.** The owner, same day: “The roofs on the stores are blocking transactional elements that need to be visible. Hence, the roofs don't serve a visual purpose, so remove them. The stores need to reveal transactions.” A member is drawn open where its work happens: a storefront has no roof or awning, its state is a light along its back wall, and what it records and has not yet sent stands on its floor, a token for each (a population's `holds`).
- **Load is a situation, and it changes the run.** The owner: “we need a situation for transaction per store so that transaction load impacts performance accordingly.” What a store records (transactions a day) is an input; each batch carries what its store recorded since its previous batch (the model's `carries`), and admission and the partner take longer in proportion (a stage's `work`, calibrated at the measured volume so the measured numbers stand there). The dashboard's pods, CPU, capacity, partner reply time and timeouts follow the same factor.
- **Its places hold as it grows.** A member's place depends only on its number (rows, and blocks that fill square shells), so a population that grows adds members and moves none, and a found or followed member is framed among its neighbors.
- **Nothing caps a count.** A workspace input that counts what the situation declares takes a reach (how far its range control goes, for convenience) and no max; its number field takes any count.
- **Every occurrence is its own, to the transaction.** A review of the application (2026-11-25) found four faults:
  - a receipt picked before Play turned into another when its batch carried it;
  - a batch's receipts could not be inspected;
  - a pick at 100 stores × 6,000 sales a day threw;
  - status reads and partner attempts had no occurrence of their own.

  The owner: “Stop underdeliverying. We need to get this right and thorough.” And: “Make sure it's granular.” Every receipt, status read and attempt is an occurrence with its own identity, its moment and its parent (the batch that carries it, is asked after, or is attempted), in selection and on its card:
  - a receipt keeps its name and its recorded time while it waits, when a batch carries it, and when the batch's receipts are laid out over it;
  - a batch of thousands lets each of its receipts be picked;
  - a pick by click, arrow key or Find gathers no list of every candidate, so it holds at any count.
- **A tile beside a world reads the run it shows.** A dashboard value beside a world says what the run the person inspects recorded, never a formula's estimate of it (in the app, the dashboard's own tiles):
  - the partner reply p95 is the p95 of every reply the run recorded in the window;
  - health and every value derived from the run's signals are worked again from them;
  - what the run does not model stays the formula's, and says so.
- **Review fixes are made in the design first.** The owner, on the same review: “Implement this in the design surface so that I can review.” The fixes stand in `designs/simulation-layer` (the world in 3D, its `walk.mjs`, its check) and `designs/scene-layer` (the contract and runtime). The application takes them once the owner has reviewed them there. The owner reviewed them and, 2026-11-26: “Okay, integrate this into the app and close the gap.” In the app: the scene contract v5 (`polls`, `attempts`, a population's `holds.open` and `shade`, the run's words), the runtime (`public/js/scene.js`: ids `@rec`, `@read`, `@att`; Show its receipts; picking that streams its candidates), the world's data, and the dashboard: the workspace's `simulation.signals` (contract v4) names the model's measure for each signal the run supplies, so the dashboard's own tiles, its health, its report and its coach read the run. `test/contracts/simulation-world.test.js` holds the occurrences and the dashboard's reading of the run; `scripts/learning/walk-sre-world.mjs` walks them in the app.

## How to extend it

- **A new scene:** data only. If it needs code, the scene invariant is missing a piece ([above](#a-scene-is-data-building-one-writes-no-code)).
- **A new mechanic or entity type:** add its parts and rig to its family's JSON, then run `node scripts/spatial/check-rigs.mjs estate <family>` or `learning <family>`. The data tests hold the rest, and no code changes.
- **A new movement for an existing object:** move parts from its fixed list into a joint and declare the action. The checker proves it still looks the same at rest.
- **A new control:** a policy tool and its word, its handler in the script, and its hooks declared.
- **A new setting:** a policy member under its contract. The renderer reads it, never a literal.

## What CI caught after the push

CI failed three pushes in a row (9ec3859, 433473f and e91fdb7) on the same assertion of the compose crawl, in the observed test and in G2. The page was the composer's Spatial view of a run whose calls were read but whose circuits were not, and the assertion was “one text step to each step of the flow” (0 of 54).

- **The page was right; the check was stale.** Play changed when the player is drawn: from “the run called between the cards” to “a circuit was read”, because the dot now walks circuits. The crawl's helper restated that condition once for each of the player's four parts. Three moved with the server, and the list of calls did not. The owner's run keeps every circuit, so the local proof never showed the other state.
- **Only the crawl ran the check.** Agents run no crawl. The one local run of the suite crashed with its heap full after five minutes. That hid the failure, and this record then called the crash an open question about memory. A crash is a red check ([testing.md](testing.md#1-what-runs)). CI never ran out of memory: it reached the assertion in under a minute every time.
- **It stopped everything after it.** Since the Spatial view landed, CI had not run the rest of the composer's crawl, the operations, authoring and Learning Studio crawls, the comparison of each script with its hooks, or G2's check of the static files. The run after this fix is their first.

What changed:

- The helper draws every part of the player from the one condition the server uses.
- `test/contracts/workbench-estate.test.js` draws the stage from `workbench/compose/spatial`'s example in each state the player depends on (a circuit read or not, calls between the cards or not) and checks it with the crawl's own helper. It takes half a second and needs no server and no crawl. Before the fix it failed exactly as CI did (0 of 2); after it, it passes.
- A rule for every agent ([testing.md](testing.md#1-what-runs), [AGENTS.md](../AGENTS.md) rule 14): what a crawl holds about a view's markup is held without one too, by the view's data-driven unit test, so a change to what a view draws is checked before the push.

### A new page, and what it loads (a2f2df58, 2026-11-22)

CI failed the push of the Layout drop-down (a2f2df58) on two observations only the crawl made. The owner: “and then you leave failing tests on the table?? WTF???”

- **The new page was not registered.** A Reveal flow in a layout is a page of its own (`workbench-learning-flow`). Its context was held to no contract before the push: `page-context` lists every page's key and the shape of its data, and it did not list this one. The unit test drew the page from a context it made up, so nothing compared that context with the contract.
- **A rule read the new page as wrong.** The crawl held that a page with no studio Spatial view loads no 3D engine. The new page draws a scene of the scene layer, which needs the engine.

What changed:

- `page-context` v45 registers the page and its data, `workbench/learning-view` v11 `flow`. `test/contracts/learning-infographics.test.js` holds every layout page's context to `page-context`, built as the server builds it (`baseOf`: a signed form token, the sidebar, the network chip). It also checks, with the crawl's own helper (`catalogHolds`), that a page loads the 3D engine only for a figure that needs it.
- A rule for every agent ([testing.md](testing.md#1-what-runs)): a new page's unit test holds its context to `page-context`, so the page is registered before the push. A page's own contract is not enough.
- The owner, after: “Don't waste compute on crawlers. They are worthless. Rely on our tests and my verification locally, period.” ([AGENTS.md](../AGENTS.md) rule 14.)

## Scaling the scene out: one scene, checked eight times

The owner approved the business world's first 3D scene (`designs/business-world/scene.html`) and asked for it on the remaining pages. Doing that, the agent made two errors, and the owner caught them: “are you not aware that they all are structured like the same scene?”

How it happened:

- **The agent treated the pages as eight deliverables.** The build agents had made each edition its own page with its own markup. Instead of giving those pages the scene the owner had just approved, the agent wrote a new controller for that markup (`episode.js`) and copied the scene's story code into it. That made two copies of one story.
- **The copy had never run, so it was checked page by page.** With no browser to look in, the agent wanted proof that each page worked. It wrote `smoke-pages.mjs`: an HTML parser, a selector engine and code to drive each page, about 200 lines of test code. Its first run took six minutes to check one scene eight times.
- **The first error caused the second.** One story written once was already covered by the scene's own smoke run. The duplicate code is what created the need for duplicate checking.

What it broke:

- [testing.md rule 9](testing.md#2-rules-for-every-test): verify a render against its contract once, and compute the rest.
- This page's own method: what every Spatial diagram shares is implemented once (one engine, one rig grammar, one set of rig rules).
- [AGENTS.md](../AGENTS.md) rule 14: spend only what the change needs.

What changed:

- `designs/business-world/scripts/story.js` is the story written once. `scene.js` and `episode.js` only draw it.
- `scripts/smoke-scene.mjs` is the one check, and `smoke-pages.mjs` is deleted.
- The subtitle sits in the same frame on every page, as the scene shows it.
- A rule for every agent ([testing.md rule 9](testing.md#2-rules-for-every-test), [AGENTS.md](../AGENTS.md) rule 14): pages that draw one scene are one render. The code behind the scene is written once, and one run of the scene checks every page.
