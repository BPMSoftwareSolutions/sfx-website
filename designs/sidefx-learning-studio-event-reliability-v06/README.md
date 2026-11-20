# Module I02, rebuilt to the authoring standard (design v06)

A design, never shipped. Module I02 of Integration & Security, **Event Reliability: Contracts, Scenarios, and Business Truth**, taught the way the owner's two documents ask: the governing rule first, the business scenarios second, the mechanics third. It is the first worked example of the [SideFX Learning Studio authoring standard](../learning-studio/AUTHORING.md), on two pages first (AGENTS.md rule 7): the module lesson and its reliability laboratory, with the course page they open from.

Open [index.html](index.html) for the review, or the screens directly: [the module](screens/module-i02.html), [the laboratory](screens/laboratory-i02.html), [the course page](screens/course-enterprise-integration-security.html#module-I02). Everything opens over `file://`.

## Sources

- [Event Reliability - Contracts, Scenarios, and Business Truth.md](../strategy-policy-contract-governance/Event%20Reliability%20-%20Contracts,%20Scenarios,%20and%20Business%20Truth.md), SHA-256 `b22a73b45f9a7e8dd9d17accba0f0cd1aae47a7b2f887cbd6fdb437bfabaa97c`.
- [SideFX Learning Studio authoring standard.md](SideFX%20Learning%20Studio%20authoring%20standard.md), SHA-256 `51561298500036147c1a4af269abb93e9f314a715ed8949d2cad8837e9ccf165`.

Every plain string in `data/module-i02.json`, `data/laboratory.json` and the standard's words in the other data files is quoted from these, checked by `verify.mjs`. Copy the design wrote is held as `{"authored": ...}`, marked on the screens and listed on the review page.

## What is here

| Path | What it holds |
|---|---|
| `data/module-i02.json` | The module: the governing rule, the six stages, the question, the situation (batch B-104), the six boundaries, fan-out and convergence, the three scenario lessons each in the six stages, the executable scenario, the proof obligations, evolution and the outcome. |
| `data/laboratory.json` | The eight injected conditions: each one's boundary, expected disposition (from that boundary's vocabulary), proof obligations and lesson. |
| `data/evidence.json` | The standard's six evidence categories, the nine receipt fields and what passing means. |
| `data/meanings.json` | What an edge or a group can mean, and how each is drawn. |
| `data/views.json` | The three coordinated views; the responsibility view is the app's own `module-i02` diagram, read where the app keeps it, with its meanings and the boundary each component realizes. |
| `data/diagrams/`, `data/scenes/` | The contract view (`i02-boundaries`) and the convergence diagram (`i02-convergence`), in the app's diagram and scene contracts plus three extensions: edge and group `means`, and flow `steps`. |
| `data/references.json` | Nine published references, each with an exact quote and the day it was read. |
| `data/gates.json`, `data/copy.json`, `data/review.json` | The publication gates, the screens' words, the review page's words. |
| `contracts/` | A draft contract (`DRAFT_NOT_ADMITTED`) for every data file, for `screen-facts.json` and for `view.json`. |
| `screen-facts.json` | What the crawl measures on the rendered screens, each fact tied to the gates it serves. |
| `scripts/render.mjs` | Boots the app in-process with fixture data, takes its course page, replaces module I02's block and draws the module and the laboratory in the same shell. Writes `screens/` and `view.json`. |
| `scripts/verify.mjs`, `scripts/review.mjs` | Computation-only checks (contracts, the owner's words, digests, the facts, the gates); the review page, written only when they pass. |
| `data/flow-policy.json` | How a flow's parallel branches move and route: the step timings, how a step's branches keep together, the trail and pulse timings, and the fork routes' margins and spacing. No renderer or tool here holds these as literals. |
| `scripts/workbench-spatial.js` | The design's copy of the app's Spatial script (`public/js/workbench-spatial.js`), moving by the steps in each figure's view data: a fork splits the dot in sync, a join rejoins it. Copied into `screens/` by the render. |
| `scripts/fork-join.mjs` | Lays out a fork and a join of more than two branches as waypoint routes the app's grid can draw. |
| `scripts/look.mjs` | The one look in Chrome, screenshots to a folder outside the design. |

## Rebuild

```
node designs/sidefx-learning-studio-event-reliability-v06/scripts/render.mjs
node designs/sidefx-learning-studio-event-reliability-v06/scripts/review.mjs
```

The render holds (stops) when a data file breaks its contract, a diagram breaks the app's diagram or scene contract or lint, or a cross-reference names nothing. `review.mjs` runs `verify.mjs` first.

## What implementing it would take

Nothing in the app changes until the owner confirms the two pages. The design implies, each as data under a contract: a module lesson (stages and parts) and a laboratory (conditions and receipts) in the catalog's contracts, with their routes; `means` on diagram edges and groups and `steps` on flows in the diagram contract, drawn by the 2D renderer and the Spatial script alike (this design carries its copy of the Spatial script that moves by steps, `scripts/workbench-spatial.js`); the `practitioner` reference form; the six evidence categories in the studio's evidence vocabulary; the structural publication gates as checks over every lesson; and the motion timings the app's renderer holds as literals today (src/lib/learning-diagram.js `flowMotion`: the lead, the shortest step, the trail and pulse offsets) moved into the diagram theme's policy, as `data/flow-policy.json` drafts them.
