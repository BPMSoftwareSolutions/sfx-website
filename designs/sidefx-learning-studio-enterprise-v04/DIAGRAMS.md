# Learning diagrams: the standard

Every diagram in the Learning Studio meets this standard. The owner, 2026-11-19, on diagrams an agent produced without one: “the agent just threw some shit together with no discipline or real methodology.” And, on three **Reveal flow** buttons under one section's three roles: “We need orchestration. Like this one should have been one orchestrated diagram.” Each rule below is enforced by a contract, the linter or a check before a diagram ships.

## 1. A diagram earns its place

A diagram shows the system the learner is studying. It names the actors and components, the boundaries between them, the order things cross those boundaries, and the place each check or guarantee lives. It answers the question a paragraph answers badly: *what talks to what, in what order, and where does it stop being safe?*

It never draws:

- the learner's study steps (“Identify → Compare → Choose”). The brief already lists them as text.
- a list of sentences in boxes.
- a code excerpt again. The diagram shows the protocol the code implements, and every **Reveal code** opens it beside the code (§6).
- a history the source doesn't state, such as the causes of a real incident.

When a section has no system to show, it has no diagram. The placement record says why (§6).

## 2. One section, one orchestrated diagram

When a section holds related units (a case's roles, its scenarios, a module's briefs, a module's investigations), they share **one** diagram of the system they act on. Each unit is a **flow**: a named path through that diagram. The page shows one flow at a time, picked by name, and dims what is off it. The dot travels only the picked path.

Never a diagram per item. A unit whose question has no path through the system gets no flow; the diagram still shows the system it asks about.

[data/diagrams/case-who-depends.json](data/diagrams/case-who-depends.json) is the model: the store operator, the operations team and the integration developer placed on one settlement system, each with their own path.

## 3. It says only what its source says

Every diagram names its source (`derivedFrom`): a lab and its path figure, or a source file and the units in it the diagram orchestrates. It draws only components, crossings, checks and limits those units' text, code or standard state. It adds no technical claim. It is a teaching example: it shows no run, no measurement and no deployment.

It never answers the question its unit asks. A brief that asks which system decides whether a batch is settled gets no "source of truth" note; a lab that asks what Ready proved gets no note saying what it proved. Where a check is the learner's to find, the note marks the place with the question ("effect reversed?"), or there is no note.

## 4. Its parts have one job each

| Part | Is | Never |
| --- | --- | --- |
| Node | A thing: an actor, service, store, artifact or boundary component. One to three words, at most two lines. | A verb phrase, a sentence or a step of study. |
| Edge | Something crossing between two nodes, in the order the source teaches, declaring what it means: constructor dependency, runtime invocation, returned information, cancellation, event delivery or evidence reference ([authoring standard §5](../learning-studio/AUTHORING.md#5-diagrams-keep-their-meaning-across-views)). | A dependency map, arrows that cross cards, or an arrow whose meaning the learner has to guess. |
| Edge label | Only where the crossing itself is the lesson (“Authenticated API request”). Only on a drop between rows or the staircase. | A caption for every arrow. |
| Group | A boundary or owner, labeled (“Authentication”, “Confirm and read”), declaring what it is: a teaching category, a process boundary, a transaction scope or an owner. At most four, each in one row. | Decoration, or a teaching category drawn as if it were a process boundary. |
| Note | Hangs under the node where a check or guarantee lives (“meaning stays fixed”), or asks the question the learner has to settle there (“effect reversed?”). At most one per node and four per diagram, a few words each. | A paragraph, or the answer a unit asks for. |
| Caption | One plain sentence from the source. | A second explanation of the lesson. |
| Flow | One unit's path, named as the unit is (“Store operator”, “G03.1 The claim must commit first”). At most six. | A unit with no path. |
| Tone | Violet marks where state is kept. | A highlight. |

## 5. One grid, one visual system, one motion

A diagram holds 3 to 9 nodes on a grid of at most three rows and four cards a row. A node's cell is declared (`at: [row, column]`) or follows its group's order. Edges are orthogonal and never cross a card: along a row between neighbours, straight down between rows in one column, the reference's staircase from a row's last card to the next row's first, or an elbow through the channel between rows. The usual compositions:

- **Path:** one row.
- **Staircase:** two rows, as in the lab 01 reference.
- **Loop:** out along the top row, down, back along the bottom (the case's people).
- **People over a system:** actors in a row above the parts they touch, each a straight drop.
- **Comparison:** two rows with no edge between them, columns aligned.
- **Fork and join:** one card's dot splits into several branches that rejoin at one card. More than two branches leave and enter at distinct points along waypoint routes (`node scripts/learning/fork-join.mjs` lays them out). Work that runs at once is drawn that way wherever a scenario has it: two approvals or callers racing for one row get a card each and meet where the race is decided, never one dot down one path. A flow whose name says its work runs at once (the theme's `concurrency.words`) forks or joins, or the lint refuses it. When a new card leaves no room, `node scripts/learning/place-cards.mjs` finds where the cards can stand within the grid's bounds, moving as few as it can; when nothing fits, the bounds stay and the owner decides. The owner, 2026-11-20: “Didn't I request that concurrency must be properly represented??”

Diagrams carry content and cells; only lab 01 pins geometry, to match its reference. They never carry their own colors, sizes or effects. Those come from one theme ([data/diagram-theme.json](data/diagram-theme.json)), measured from the reference image in [diagrams/reference/](diagrams/reference/). A dot travels the picked flow's steps in order; at a fork it splits into one dot per branch, the dots move in sync and rejoin as one (AGENTS.md rule 7). Parallelism and concurrency are data under contract, never literals in a renderer or a tool: which edges move together is the flow's steps, and how they move and route (each step's timing, how its branches keep together, how a fork's branches leave and enter a card) is declared policy, as [the I02 design's flow policy](../sidefx-learning-studio-event-reliability-v06/data/flow-policy.json) drafts it. The owner, 2026-11-20: “make sure parallelism and concurrency is data-driven by the contract as well so that we're not hard-coding stuff that is supposed to be configurable”. Each node lights as the dot arrives, and its note lights with it. Reduced motion hides the motion, a checkbox stops it without a script, and a text version lists every flow's steps.

Every diagram has both views, Flat and Spatial, and neither is limited: no diagram is drawn in one view only, and no flow, motion or part exists in one view and not the other. A diagram the Spatial view cannot draw yet is a renderer gap, closed in the same piece of work. The owner, 2026-11-20: “Do not put any limitation on flat vs spatial on any of my diagrams.”

## 6. Placement is recorded, not sprinkled

[data/diagram-placements.json](data/diagram-placements.json) lists every section a diagram could serve and what serves it: a diagram (with the flows it shows), or nothing and why.

- A lab's diagram stands open in its Explore activity, its path figure as the text version.
- Every **Reveal code**, anywhere in the studio, has a **Reveal flow** beside it, and each Reveal flow is its own: the path its code takes through the page's diagram (the lesson's reveals diagram, a worked lab's own), with the edges that code carries out marked. Its data is the pairing beside the code (`{flow, focus}`, contracts/content/workbench-learning-catalog and -lab `$defs/revealFlow`). Code that differs takes another path or marks other edges; the same code backing different claims shows what each claim is about. No two Reveal flows of a page are the same, and the loader refuses a pairing whose flow or marked edges are not the diagram's (src/lib/learning-reveals.js; check one with `node scripts/learning/check-reveals.mjs`). Code that runs at once takes a flow whose steps fork and join, in Flat and in Spatial. The page draws its diagram once, as a template; each Reveal flow draws its own copy when it opens, so a comparison's two lanes stand side by side with both figures open. Without a script each reads its path as text, its marked steps the same. The owner, 2026-11-20: “there should be no where in the learning system where there is a "Reveal code" without an accompanied "Reveal flow".” And: “duplicate reveal flow doesn't exist on any page. … If the code changed in reveal code then that change should be represented in reveal flow.” And: “When comparing, the user should be able to see both diagrams at the same time. toggling doesn't help the user's learning experience.”
- The case study has one for who depends on it, one for following a batch (open) and one for its scenarios.
- A course module has one, in a closed **Reveal flow** under the module heading, with a flow for each brief that has a path. Spring Bootcamp's modules do the same for their investigations, in both previews, by reference.
- A code excerpt, an assessment and a real incident never carry one.

## 7. Gates before it ships

1. **Contract.** [contracts/diagram.draft.schema.json](contracts/diagram.draft.schema.json): label lengths, counts, cells, flows and a declared source. Its icons are the glyphs the theme declares as data (policy/learning-diagram-theme icons.glyphs, each its shapes and ink; contracts/generated/learning-diagram-glyphs.json), so a new icon is a glyph in the theme, never a code change. The placements have their own ([contracts/diagram-placements.draft.schema.json](contracts/diagram-placements.draft.schema.json)).
2. **Source.** Every node, edge, note and flow traces to its units. A reviewer reads the source and the diagram side by side.
3. **Lint.** `node scripts/diagram.mjs --check` (all) or `--lint <spec...>`: the grid's rules above, no overlap, no label too long for its card, no piece outside the canvas, no edge crossing a card or pill, no two edges meeting at one point.
4. **Look.** The renderer is looked at, not every diagram ([testing.md rule 9](../../docs/testing.md#2-rules-for-every-test)).
   - It is rendered and inspected as an image on exemplars that, between them, use every part of the contract: groups, notes, edge labels, several flows, a pinned layout and a grid layout.
   - The look is repeated only when the renderer, the theme or the contract changes.
   - Every other diagram is verified by computation, with no look: the contract (gate 1), and the linter on its laid-out geometry (gate 3).
   - `node scripts/diagram.mjs --sheet <out.png> <spec...>` draws the exemplars with their lint results.
   - A pass that only reads the JSON, without laying it out, is not a review.
5. **Page.** The screen facts hold: each diagram is an image with its own title and description, labeled a teaching example, with its flow picker, a stop control and a text version; no code excerpt carries one.

## 8. The tools

All of them live in [scripts/](scripts/), with their usage at the top of each file:

- `diagram.mjs`: draws, lints and sheets diagrams; `--png` and `--frames` export stills and motion frames.
- `screenshot.mjs`: a screenshot of a preview page, at a width, scrolled to a position or an element.
- `reference-measure.mjs`: measures a reference image (colors, lines, boxes, ink spans, fonts), as the theme was measured.
- `diagram-fidelity.mjs` and `diagram-metrics.mjs`: compare lab 01's diagram with its reference.
- `chrome.mjs`: the headless Chrome these run on.
