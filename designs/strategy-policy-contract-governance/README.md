# From strategy to outcome

[strategy-to-outcome.svg](strategy-to-outcome.svg) is the poster of the six-stage governed flow, animated. [strategy-to-outcome.gif](strategy-to-outcome.gif) is the same loop as a GIF, for places an SVG can't play, and [strategy-to-outcome.png](strategy-to-outcome.png) is its still.

## The dot obeys the governed workflow invariant

The owner, 2026-11-19, on a first version in which every stage looped its own dot: “Ensure that just one dot flows through all levels sequentially because this is literally a governed workflow invariant … it can split out into separate dots in parallel processes but must remain in sync once combined back to one dot.” And on a first stage 06 that sent one dot down one branch a pass: “Level 06 only has one dot moving through the paralell path.”

- **One dot, in order.** It crosses stage 01, then 02, through to 06. A stage starts only after the dot has left the one before, so no two stages move at once.
- **Every fork is parallel and splits it in sync.** At stage 03's fork the dot becomes two that move side by side through both events and rejoin as one before Outcome. At stage 04 the two reach both bound providers at the same moment, and one dot carries on into stage 05. At stage 06 two gold dots reach the admitted outcome and the governed disposition together, and the next pass starts with one dot at 01.
- **What it touches lights.** Every part the dot connects with or flows through pulses as the dot arrives, and the part it sets out from pulses as it leaves: the Learning Studio diagrams' pulse, in the poster's teal (gold for stage 06). The owner, 2026-11-19: “Each component that the dot connects with and flows through must light up.”
- **Its stage lights.** A stage's number lights while the dot is in it and hands the light to the next as the dot moves on, so a viewer can follow it level by level. Stage 06 stays lit until the next pass starts at 01.
- Stage 02 draws no connector, so its dot crosses the contract along the centre seam, left to right.

One timeline drives it: a 12.5-second pass, each stage's slot set by its `begin` and `keyTimes`, every dot at about 170 units a second. Reduced motion hides the dots and the lights.

## The spatial version

[strategy-to-outcome-spatial.svg](strategy-to-outcome-spatial.svg), [.png](strategy-to-outcome-spatial.png) and [.gif](strategy-to-outcome-spatial.gif) draw each stage's components as the physical objects of the [spatial design](../sidefx-learning-studio-spatial-v05/README.md), on a plate, joined by arcs, with the same flow: one dot, stage after stage, splitting at every fork, each object lighting as the dot reaches it.

- Its renderer, catalog and contracts are used as they are, by path. [spatial.mjs](spatial.mjs) runs the renderer's Canvas drawing for each stage in Chrome and writes what it paints as SVG.
- Everything else it draws with is data under a contract. [spatial/poster.json](spatial/poster.json), under [spatial/poster.schema.json](spatial/poster.schema.json), sets the arrangement (`stacked`, or `beside` with the words at the left), the sizes, the words, the colors, the scenes' label sizes, the tones each stage takes, the camera and the flow's timing. The contract's defaults fill whatever the file leaves out, except the words, which the file must give. The tool holds no value of its own.
- Each stage is view data under that design's view contract: [spatial/01.json](spatial/01.json) to [06.json](spatial/06.json).
- Each component is the type it is. Seven had no type in the spatial vocabulary, so [spatial/governance.json](spatial/governance.json) models them under the same object-types contract: strategy (a compass), policy (a rulebook), obligation (a checklist), outcome (a target), event (a diamond marker), claim (a flag) and disposition (a gavel).
- [spatial.test.mjs](spatial.test.mjs) is where conformance is proven, and nowhere else: spatial.mjs trusts its data and checks nothing. The test holds the data to its contracts and, with contracts built from the data itself, proves every name it uses resolves. Then it reads the drawing back in Chrome, by the names the drawing gives its parts, and holds what it measures to [spatial/observed.schema.json](spatial/observed.schema.json) and to what the data declares. The flow's invariants must hold: the stages in order, every fork moving together, every merge arriving together, each object lighting as the dot reaches it. Every word drawn must come from the data, and every word in the data must be drawn. The facts are kept in [spatial/observed.json](spatial/observed.json).

The owner, 2026-11-19: “make sure it's driven by a JSON schema contract so that this is configurable … we need room for optionality and variability of the configuration.” “the test itself should be driven by the contract as well.” “The test needs to ensure all the content comes from the JSON and that the JSON passes the schema.” “the unit test needs to ensure data-driven conformance so that the responsibility is implemented in the right place, and we don't have to do defensive programming.”

| Stage | Components and their types |
| --- | --- |
| 01 | Strategy: strategy. Policy: policy. |
| 02 | Contract: contract. Obligations: obligation. Outcomes: outcome. Conditions: check. Admissible evidence: record. |
| 03 | Input: message. Event, twice: event. Outcome: outcome. |
| 04 | Existing mechanics: service. Bound provider, twice: cloud. |
| 05 | Evidence: record. Provenance: telemetry. Outcome claim: claim. |
| 06 | Boundary: gate. Admitted outcome: outcome. Governed disposition: disposition. |

## Tools

- [frames.mjs](frames.mjs) draws moments of the SVG as stills, in one PNG.
- [gif.mjs](gif.mjs) writes the GIF: `node designs/strategy-policy-contract-governance/gif.mjs` records one whole loop at 20 frames a second.
- [spatial.mjs](spatial.mjs) draws the spatial SVG and its still from the data: `node designs/strategy-policy-contract-governance/spatial.mjs`. [spatial.test.mjs](spatial.test.mjs) proves the data and the drawing conform: `node --test designs/strategy-policy-contract-governance/spatial.test.mjs`. Its GIF is `node designs/strategy-policy-contract-governance/gif.mjs --svg designs/strategy-policy-contract-governance/strategy-to-outcome-spatial.svg --out designs/strategy-policy-contract-governance/strategy-to-outcome-spatial.gif`.

Each tool's options are at its top.

gif.mjs was checked once, on 2026-11-19, by looking at eight moments Chrome decoded from a GIF it wrote, and at that GIF's first frame in full. While gif.mjs has sha256 `ce0b4c1c87bb96896231a7dfe56407654c6f518b308b3d5754e5a9bd2994a015`, a GIF it writes needs no look. A GIF's own bytes vary a little from run to run, so its digest is no record.

spatial.mjs was looked at once, on 2026-11-19: its still, and moments of its animation with every fork among them. Since then spatial.test.mjs verifies every version, with no look. While spatial.mjs has sha256 `407c443a7982f7cf63d56042ec68b87bb07cfbf042672445842b0727577e568a` and the spatial design's renderer and contracts are unchanged, a version drawn from data that passes the test needs no look.
