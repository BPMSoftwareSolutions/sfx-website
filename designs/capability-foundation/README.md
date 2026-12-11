# Capability foundation

The Lifecycle view of API catalogue maintenance, beside Consumers. One request is followed through the thirteen stages of a capability's life, drawn as a scenario circuit that the run lights. The seven readiness states each light from their own receipt, and the nine foundational capabilities are lanes of the estate's own declarations. Nineteen use cases play on it, each a scene of its own: a request held at the stage where it stopped, the decision that carries it on, and the run that ends FULFILLED. Where a sibling design already plays a moment in depth, the scene opens that sibling's beat framed.

The last seven are the hard parts the commission names ([§6](reusable-foundational-capabilities.md#6-the-hard-parts)). The first is authoring itself: an engineer writes a capability from scratch in SEJ, the kernels' expression language, in circuit maintenance's guided editor, and the catalogue's author-capability compiles it, composes the declaration whole, mints its digest and checks every input ends in an outcome before the estate stores it complete. The next five are catalogue commands already published and active, each run holding where the capability behind it has no declaration: running supplied code sandboxed, comparable evidence across four languages, circuit groups from a whole repository, an application verified across its circuits, and parity before a change is handed over. The seventh is OV3's own selection and fulfillment, after 64 turns that left the lease question unanswered. In each of those six, the next generation declares what's missing through the catalogue, from 50 to 56, and the API host and the kernel stay as they are. Every scene that authors or changes a capability opens its SEJ, in colour: as written, previewed on an example, and every change before and after. Clicking a stage or an outcome on the lifecycle circuit reveals the expression behind it, previewed on the run. Each of the six that declare a catalogue capability opens, framed, the API catalogue maintenance scene that authors it (`declare-sandbox`, `declare-kernel-evidence`, `declare-groups`, `declare-application`, `declare-parity`, `declare-selection`), at the beat where the capability, typed in one expression at a time, arrives as the provider of its command's step through its port. The seven capabilities they declare are in [what the backend must add](data/needs.json).

## Open it

From the repository root, run `node designs/capability-foundation/scripts/serve.mjs` and open [the review page](http://127.0.0.1:4397/designs/capability-foundation/), or go straight to [the Lifecycle view](http://127.0.0.1:4397/designs/capability-foundation/prototype.html?view=lifecycle). Published, it's under Workbench › Designs. The prototype is API catalogue maintenance's own page, read where that design keeps it, with the Lifecycle view mounted beside Consumers.

Pick a use case in the row of use cases, or from the review page, and select **Play use case**. It plays in the scene player the sibling designs share: a cursor works the view as a person would, pressing each stage, state, chip and choice, with the step's words as its caption. Step through it, scrub its ticks, change the speed, turn captions off, or take **Your turn** and press each part yourself. The first is the lease: [start at the held request](http://127.0.0.1:4397/designs/capability-foundation/prototype.html?view=lifecycle&scene=lease&at=5&play=0). Open **Invocations** to see where the turn stopped. Select **Verified** and follow its receipts back to generation 49. Choose to resume and watch **Available** light when the engineer resolves the command. [See the turn produce the answer](http://127.0.0.1:4397/designs/capability-foundation/prototype.html?view=lifecycle&scene=lease&at=11&play=0), then step through observation, citation and delivery. Only the engineer's read lights **Fulfilled** ([the end](http://127.0.0.1:4397/designs/capability-foundation/prototype.html?view=lifecycle&scene=lease&at=15&play=0)). Any scene opens by its address: `scene=` the use case, `at=` the step, `play=0` to hold it there. The hard parts start with [composing a declaration](http://127.0.0.1:4397/designs/capability-foundation/prototype.html?view=lifecycle&scene=compose&at=0&play=0).

The declarations were read from estate model 34. The runs, receipts, checkpoints and effects simulate the proposed lifecycle: playing it calls no model, admits no run and writes nothing. The flask opens a circuit in the revision editor, and a revision stays in its tab.

## What's here

| What | Data and its contract |
| --- | --- |
| The stages, readiness states, invariants, components and the nine lanes, each provider with its standing | [lifecycle.json](data/lifecycle.json), [contract](contracts/lifecycle.draft.schema.json) |
| The use cases | [uses.json](data/uses.json), [contract](contracts/uses.draft.schema.json) |
| The nineteen scenes, one for each use case, in circuit maintenance's scene grammar | [scenes/](data/scenes/), [contract](contracts/scene.draft.schema.json) |
| Each scene's two runs, the held one and the one that carries it on, with their receipts | [runs/](data/runs/), [contract](contracts/run.draft.schema.json) |
| What the backend must add, with the scenes' beats that show each need | [needs.json](data/needs.json), [contract](contracts/needs.draft.schema.json) |
| The lifecycle's own circuit and the proposed ones | [circuits/](data/circuits/), [contract](contracts/circuit.draft.schema.json) |
| The candidates read from the estate, and the stage bindings | [candidates.json](data/candidates.json), [bindings.json](data/bindings.json), their contracts in [contracts/](contracts/) |
| Every word, glyph, size and pace the view draws with | [surface.json](data/surface.json), [kinds.json](data/kinds.json), [look.json](data/look.json) |
| The review page | [story.json](data/story.json), [contract](contracts/story.draft.schema.json) |
| The facts pinned on the rendered screens | [screens.json](data/screens.json), [contract](contracts/screens.draft.schema.json) |

The view is drawn by [js/mount.js](js/mount.js), [js/view.js](js/view.js) and [js/fold.js](js/fold.js) with [styles/lifecycle.css](styles/lifecycle.css), on circuit maintenance's engine. The review page is [js/review.js](js/review.js). [scripts/serve.mjs](scripts/serve.mjs) serves both; [scripts/lifecycle.mjs](scripts/lifecycle.mjs) assembles the view's data and holds it to its contracts.

## Check a change

From the repository root:

```
node designs/capability-foundation/scripts/contracts.mjs    every contract compiles and its examples hold, in seconds
node designs/capability-foundation/scripts/check.mjs        every data file, reference, digest, beat and word, in seconds, no browser
node designs/capability-foundation/scripts/look.mjs         one walk with real pointer input at 1360 and 390 pixels in both themes
```

`scripts/read.mjs --check` and `scripts/blueprints.mjs --check` compare the kept declarations and blueprints with the estate through circuit maintenance's SELECT reader, and need the local estate sign-in. `scripts/derive.mjs` writes the design circuits and simulation digests from the lifecycle, the bindings and the runs. `LIFECYCLE_USES=<id>[,<id>]` narrows the derive step and the check to the use cases named, for work on one scene.

## What comes next

Your walk of the nineteen scenes. Once you're happy with them, this README absorbs the [transformation](transformation.md) plan, which keeps the decisions and the order of work until then. The commission is [reusable-foundational-capabilities.md](reusable-foundational-capabilities.md).
