# The capability console (design)

A design, never shipped: a place to look after every declared capability in the estate. It opens on the capability's **scenario circuit**, and every part of the circuit is a link one level deeper, down to the one thing that is changed there. Every edit joins one change set, which is then declared as a single authoring request. The catalogue lists every capability the estate declares and puts the ones that need work first. The design is built on the [workspace layer](../workspace-layer/README.md) and holds no code of its own: its pages, block types, words, circuits and the capabilities it shows are all JSON under draft contracts.

The owner, 2026-12-02: “In the designs surface, let's create an entire maintenance UI/UX to manage every aspect of a declared capability in the estate.”

## Narrow and deep, from the scenario circuit

The owner, 2026-12-02, on a first version that spread a capability over pages of cards and text: “I think we need some lessons in real UX/UI design. Narrow and deep is the way to go. Everything needs to start with the scenario circuit.” And: “The user should be able to drilldown into the circuit components to maintain them. This should always be a visual experience. The user shouldn't need to read a bunch of text to navigate and make changes.” And, on the platform's wide blueprint: “Don't forget about this view.”

The first version is gone, not kept beside this one: its pages, block types, words and data were removed, and what it maintained moved into the levels below. The owner, 2026-12-02: “we need to clean up this design because that initial design was not correct. We shouldnot be be leaving that around causing confusion.” A design the owner corrects is replaced, never left standing next to its correction.

So the console holds to these rules, and so does every maintenance surface built after it:

- **It starts with the circuit.** A capability's page is its scenario circuit, never a summary or a tab strip. The catalogue opens a capability onto it.
- **Narrow and deep.** Each level shows one thing: the circuit, then a lane or a page of operations, then one operation, provider, field or outcome, then the one value changed there, drawn as its field. A level shows a few big tiles, in rows under short headings where it has more than one kind, never a wall of cards. The drill trail at the top shows how deep the page is and leads back up.
- **The picture is the navigation.** Every node of the circuit is a link. The open component lights up and everything else dims, so the circuit stays the map while its lens opens beneath it on the same screen. Arrows step to the one before and after it.
- **Icons and emblems guide; words stay short.** Each node, tile and action is a glyph or a product emblem with a name of a few words. What it means, its value and its unit open in a popup on hover or keyboard focus.

## Run it

```
node designs/capability-maintenance/scripts/check.mjs                 every check, in seconds, no browser, no estate
node --watch designs/capability-maintenance/scripts/serve.mjs         http://127.0.0.1:4184/designs/capability-maintenance/  (the review; the pages under workspaces/)
node designs/capability-maintenance/scripts/circuit.mjs [--check]     lay every capability's circuit out again, in its five views and its dock (data/circuits)
node designs/capability-maintenance/scripts/dock.mjs [--write]        hold the repair agent's dock (its repairs, proofs and approvals, the dock on every page); --write lays out the catalogue's
node designs/capability-maintenance/scripts/capture.mjs [<id> ...]    read the catalogue and the consoles' capabilities from the estate again (az CLI identity)
node designs/capability-maintenance/scripts/capture.mjs --into data/estate <id> ...   read the capabilities a run executed, for the estate view's chips
node designs/capability-maintenance/scripts/read-executions.mjs <id> <runId>          read a run's executions from its events (sfx login) into its run
node designs/capability-maintenance/scripts/read-executions.mjs <id> --structure <read.json>   or lay them out from a kept read of the run's structure
node designs/workspace-layer/scripts/look.mjs capability <out-dir> --design capability-maintenance [--theme light] [--inputs "look=node&at=operation&n=7"]
```

The pages show data captured from the estate on 2026-12-02 (estate model 34). Serving them needs no sign-in and makes no call to the estate. The capture runs SELECT statements only: [scripts/estate.mjs](scripts/estate.mjs) refuses any batch that writes. The owner's two example images are kept in [reference/](reference).

## The two capabilities to try first

The two-pages rule applies, so the console is drawn for two capabilities only. The owner looks at both, and nothing more is built until the owner confirms. Each one shows a different kind of problem:

- **[generate-executive-financial-report](http://127.0.0.1:4184/designs/capability-maintenance/workspaces/capability)**: the report the estate makes. It is offered to OV3, has three good inquiries and completed run 321bffd5 in 48.3 s. Two of the estate's rules fail for it, and both show as badges on the circuit:
  - Its version label points at `sha256:455f2fa4…`, but its newest definition is `sha256:7d6d02f9…`. The compiler refuses that (`GRAPH_COMPILER_INVALID_INTERFACE_AUTHORITY`), and 82 of the estate's 762 labels have the same problem.
  - Its words exist only in its definition. The catalogue's actor, intent, outcome and experience columns are NULL, as they are for 648 of the 862 current versions.

  Three abandoned promotions (v12, v13 and v15) still call it. They are drawn above it in the capability node view.
- **[generate-executive-financial-report-v12](http://127.0.0.1:4184/designs/capability-maintenance/workspaces/capability?cap=generate-executive-financial-report-v12)**: a promotion that failed. Its only run (80fd3995) stopped at its first operation with `REQUEST_NAMED_INVOCATION_CAPABILITY_ID_MISSING`, which the circuit shows as a red first step and a red run. The console proposes retiring it and shows the change set that would do it.

The **[catalogue](http://127.0.0.1:4184/designs/capability-maintenance/workspaces/catalogue)** counts all 866 capabilities. 727 need work. 126 of those are offered to OV3 with a value missing, so they come first.

## The five views of the circuit

The toolbar over the circuit picks the view, the capability and the catalogue or change set. Every view draws the same components, so a drill keeps its place when the view changes.

| View | What it draws | After |
|---|---|---|
| Scenario circuit blueprint (`look=wide`, the default) | Every page of operations side by side in one execution lane. Above each page are the providers it calls, each with its executor, and a call box for each operation it answers, wired down to the step that owns it. Given is on the left, the event across the middle, Then on the right, and the runs beneath. The drawing keeps one scale and scrolls across when it is wider than the screen. | The platform's blueprint (the owner's screenshot) |
| Circuit in rows (`look=blueprint`) | The same circuit folded into a row per page, to fit a screen. | |
| Capability node (`look=node`) | The capability as one node with its input, event and outcome, its state, evidence and details. The capabilities that call it are above, the providers it binds beside it, the database authority to its left and its outcomes below. | [reference/capability-node.png](reference/capability-node.png) |
| SideFX node language (`look=language`) | The capability as a junction: the incoming request, provider support, the database authority, the success terminal with its result, and the failure terminals on the rejection path. | [reference/sidefx-node-language.png](reference/sidefx-node-language.png) |
| In the estate (`look=estate`) | The last run across the estate: every capability it executed is a chip holding its scenario circuit blueprint, appearing as the run invokes it, with an arrow for each invocation (see [In the estate](#in-the-estate)). | The platform's live estate view (the owner's photo) |

**The runtime kernels stand over the providers in every view.** Each view draws one kernel box for each kernel its providers run on, on the providers' far side from the lane, with a wire from every provider to its kernel: a kernel row over each page in the blueprint, a band at the head of each row in rows, a column beyond the providers in the node and language views, and every chip's blueprint in the estate, where an invocation's arrow leaves from the kernel that ran it. A provider runs on the kernel its profile names, otherwise the run's own through the generic capability invocation (circuit maintenance's `kernelOfProvider`). The estate's providers have no profiles, so they stand under Node, where the estate runs them. Each box carries its language's mark, its word, its runtime and how many providers it runs, and its popup names them and how. The kernel geometry, tone and words are each view's data in [views.json](data/circuit/views.json), and `scripts/circuit.mjs` holds that every provider in every view has exactly one wire to the kernel that rule names. The owner, 2026-12-12: “The runtime kernel (Node, C#, Python, Java) must exist in the scenario circuit topology above each provider.”

A dot replays the last run in every view, step by step. Each step goes out from its operation through its port or call box to the provider that answers it and into the kernel that runs that provider, then back the same way, before the run moves on. A failed run stops at the operation where it failed (in the node and language views it then goes to the end it reached). The dot, its lights and its trail are hidden when the reader asks for reduced motion.

The route is data, not drawing code. Each view's `trace` in [views.json](data/circuit/views.json) names the parts the dot visits: entering, on each step, on to the next step, at a failed step, and leaving or ending, along with its speed. In each drawing, every wire records the two parts it joins, and every node records its kind of part and the steps it takes part in. One walk in [scripts/circuit.mjs](scripts/circuit.mjs) (`traceOf`) follows those wires for every view. It refuses to generate a route that asks for a part the drawing lacks, or a hop that no wire draws, so the dot never goes where nothing is drawn. The owner, 2026-12-02, on a dot that ran along the operations only: “It flows through the live circuit without going up through the provider bindings/ports/slots.” And: “Make sure this shit is contract-driven and not bespoke or hardcoded.”

Each part lights as the dot passes, by the platform's live circuit's rules (sfx-platform `live-circuit/circuit/traversal.js`, read as reference and never linked):

- **Current:** the innermost part under the dot (white outline and glow). On a wire, nothing is current.
- **Busy:** a part waiting on what it called (dashed blue). That is a step while its provider answers, the call box between, and the scenario's own event from the start until the outcome returns.
- **What it did, once passed:** green for a step that completed, red for one that failed; violet for a call box or provider it went through.
- **The boundary**, whether the dot crosses it or not:
  - **Input:** the Given contract (the node's Input row) lights gold from the run's admission.
  - **Fields:** each field lights dashed gold. The platform marks a field this way when the run didn't publish its input's shape, and none of the runs here publish it.
  - **Outcome:** when the run returns, Then and the end it reached light: green for a completed run, red at a declared failure. Where what came back matches no declared variant, they light amber, the platform's defect (v12).
- **Kept lit:** a passed part stays lit, and the route behind the dot stays lit along its own wires. You can see at a glance which way the run went.
- **The end:** the run's end holds for a moment before the replay starts again.

None of this is drawn by hand. Each view's `trace` names its parts whose completion is their own (`own`), its input (`input`) and fields (`fields`), what waits on the whole run (`waits`), what the run returns through (`returns`), the hold and the sampling step. Only a part on the route is ever under the dot. `lightsOf` in [scripts/circuit.mjs](scripts/circuit.mjs) works each part's states out of the drawing's geometry and the run, as one class at a time on the dot's own clock. It also reads busy from the route's own steps, never by guessing from the picture. The owner, 2026-12-03: “let's take a look at sfx-platform, and how the live circuit lights up each component as data passes through. Are you telling me that you don't see that or that it's not obvious in the code?” And: “you don't see that components remain lit to give the user that's observing indication that the path for a specific component has been passed?” And: “the given/input and then/output components get lit accordingly as well, right?”

## In the estate

The estate view draws the last run as the platform's live estate view does. Every capability the run executed is a chip, with pins along its top and bottom edges:

- **Its blueprint:** the chip holds that capability's scenario circuit blueprint, the same drawing the console's wide view makes (`wideView`), at the chip's scale: Given, the pages of operations with their providers and call boxes, Then, and the runs band. Every part of it keeps its popup, its light and, for the two consoles, its link, in the estate's own units.
- **Its head and foot:** the capability's name and emblem, **Inspect ↗** where it has a console here, then what its execution has reached (input received, event observed with the outcome pending, outcome returned, each in turn on the run's clock) and how many distinct executions the run made of it.
- **The grid:** chips stand in the order the run first reached them, in as many columns as bring the grid nearest the screen's shape (`grid.aspect`).
- **Invocations:** each is an arrow out of a pin over the provider that made the call (a provider that dispatches at run time gets a pin for each capability it reached), along the gutters, into the left edge of the chip it invoked, beside its Given. The answer goes from its Then back out the same way.
- **The run:** the dot follows the run's calls from blueprint to blueprint and back, each part lighting by the same rules as the other views. A chip appears as the dot first reaches it, and the canvas glides out to fit every chip shown so far, from the run's own chip at the start to all of them at the end.

What ran is drawn, not what is declared today. Where a run executed operations its capability's current declaration no longer has (request-capability-from-objective-v3 ran 16; its current version declares 10), the chip's blueprint draws the 16 that ran: each it still declares as declared, and each other on the port the run bound it through. Its popup says so.

Everything here is data: the chip, pin, grid and fit geometry, the route (`trace` with `through: calls`, and `call` and `back` for the hops out of and into a chip) and every word are in [views.json](data/circuit/views.json). The run's call tree is kept with the run in [data/runs](data/runs): `read-executions.mjs` reads it from the run's events with times and returns once `sfx login` points at the run's endpoint, or lays it out from the structure the 3d estate design already read (no times). The other 14 capabilities' declarations are in [data/estate](data/estate), read by the capture tool with `--into`; they are not consoles, so the two-pages rule holds.

The owner, 2026-12-03: “Do you not see the estate view in sfx-platform where multiple circuits appear as they are invoked (nested, child, etc.)?” And: “Is there a problem with fulfilling my estate view request??” On the photo of the platform's view: “the display view is auto-adjusted to fit the live circuits on the screen as they popup dynamically.” And: “I'm confused how you don't see that it's the scenario circuit blueprint that is supposed to be displayed in the chips.”

## The repair agent, on every view

The owner, 2026-12-11: “On any screen, the user should have access to an agent that can assist in the authoring and repair of a circuit.” And, after circuit maintenance's repair scenes: “roll the dock out everywhere”.

The **Agent** button (the sparkle in the toolbar, with how many findings the capability has) opens the repair dock beside the circuit on every view. The dock is circuit maintenance's one shared dock ([js/dock.js](../circuit-maintenance/js/dock.js)), read by reference: `worldOfCircuits` over the 16 circuits this console draws (its two capabilities and the 14 its last run executed), as circuit maintenance keeps them with their feature specs; its recipes, kept examples and words are circuit maintenance's. [scripts/dock.mjs](scripts/dock.mjs) lays it out into each circuit document's `dock` (contract [circuit](contracts/circuit.draft.schema.json)), and the dock block ([data/blocks/dock.json](data/blocks/dock.json)) draws it. It is a resizable panel (`agent` in the console's panels, the shared splitter's `--dock-w`).

This design has no scene player, so the repair is walked by the page's `agent` input, each state the one before it with the dock's own command applied by this design's handler (`stepOf`), every link in the dock the next address:

| `agent` | What the screen shows |
|---|---|
| `open` | The agent's findings on the capability, each with the SEJ repair `repairOf` writes, in colour, and its proof (`proveRepair`), or the words it drafts where only a person can give them. |
| `repair` | The agent opens the first pattern that proves (on v12, the selection of RETURNED; on the report, three outcomes at once): each repair with the SEJ it changes before and after. |
| `approved` | The person approves the pattern: its edits join the change set, this design's edit path, and what it learned is kept. |
| `estate` | Repair across the estate: each rule's counts over the 16 circuits, and a card for the pattern that proves (25 repairs on 9 capabilities), with one sample before and after. |
| `pattern` | The person approves the pattern as one: every repair that holds is applied, the plan is read again, and nothing is left open. |

`scripts/check.mjs` holds it: each repair drawn is `repairOf`'s and each proof `proveRepair`'s, every approved repair holds, the walk ends with nothing open, and the Agent button and the dock are drawn on every view. JSON in the dock is painted as JSON: `scripts/dock.mjs` classifies it with the app's own lexer and the JSON profile the coding agent's design drafts (`designs/coding-agent/data/languages.json`, read where circuit maintenance's `kinds.json` names it), and the block draws each token in the shared palette. The layer's own code part reads only the app's profiles, which have no JSON yet; the build adds the drafted one to `src/policy`.

The **catalogue** has the Agent button and the dock too, opening on repair across the estate: the world is the catalogue's 55 capabilities whose circuits circuit maintenance keeps (`agent` = `estate`, then `pattern`, where the pattern that proves, 62 repairs on 28 capabilities, is approved as one). `node scripts/dock.mjs --write` lays it out into `data/catalogue/catalogue.json` `dock`, and `scripts/capture.mjs` keeps it when it reads the catalogue again.

## The levels

A page's address is the capability, the view and the open component: `?cap=<id>&look=<view>&at=<kind>&n=<n>`. (`view` is a parameter the design server keeps for itself, so the input is `look`.)

| Level | `at` | What opens beneath the circuit |
|---|---|---|
| The circuit | `circuit` | The capability's vitals (values filled, its words, its label, its last run, the change set), then what the console proposes, each opening where it is done. |
| The capability | `boundary` (1) | Its offering, rules, lifecycle, words, label and runs, each a tile opening its level. |
| How OV3 finds it | `boundary` (2) | Whether it is offered, its three inquiries, its skill, and what OV3 picked instead for objectives like its own. |
| A relevant inquiry | `inquiry` (1 to 3) | The inquiry as a field, where the catalogue keeps it, and whether an edit of it waits. |
| The estate's rules | `boundary` (3) | Each rule held or broken, its refusal and fix in its popup, opening where it is fixed; every value the catalogue keeps, filled or missing, opening where it is written; its debt, silent failures and visuals. |
| Where it stands | `boundary` (4) | Each lifecycle stage with its evidence; whether it can be retired, what retiring writes and what it keeps. |
| Input contract, a field | `given`, `field` | The contract's fields and its contracts, then one field: its type, whether it is required, what it carries. |
| Event | `event` | Its state and authority, its four words, and its scenario as the estate keeps it (each step opening where it stands, its tags, feature file and document). |
| A word of it | `word` (1 to 4) | Its definition's words beside the catalogue's column, as a field, and whether an edit of it waits. |
| A page of operations | `page` | Each operation's time in the last run, and on the first page the infographic of the flow as it runs today. |
| An operation | `operation` | Its port, platform, provider, time in the last run and binding (SQL or JSON), with actions to bind another provider, run it beside the one before, insert one after or remove it. |
| A provider | `provider` | Its input, event and outcome, and the operations it answers. |
| An outcome | `outcome` | Each variant and whether the last run reached it, and the end that no variant matches. |
| Runs | `observe` | Each run, completed or opening the operation it failed at, and where the last run's time went, stage by stage, beside the design. |
| Execution authority | `authority` | Its version label against its newest definition, and every version, newest first, with what each added and removed. |
| Change set | `change` | Each edit before and after, opening where it was made; the statements a declaration runs, by what they do; the rules it makes hold; and each way a declaration ends. |

Every action opens the change set. In the build, an edit joins the change set instead of navigating to it. The circuit tool refuses to lay out a link (a tile, a trail step, an action, an arrow) that opens no level. `at` is a choice set only by the page's links, never drawn as a select, so it names every kind of level there is.

## The documents and their contracts

| Document | Contract | What it holds |
|---|---|---|
| [data/catalogue/catalogue.json](data/catalogue/catalogue.json) | [catalogue](contracts/catalogue.draft.schema.json) | Every capability as one compact row, the catalogue's health, the queues in pages and the groups. |
| [data/capabilities/&lt;id&gt;.json](data/capabilities) | [capability](contracts/capability.draft.schema.json) | One capability whole, as the console draws it. Tri-state columns become status words when captured, so no block has to tell false from NULL. |
| [data/runs/&lt;id&gt;.json](data/runs) | [runs](contracts/runs.draft.schema.json) | Its runs and OV3's selections. Each names the file in this repository that records it. Runs are not kept in the estate database. A run may keep its executions: every capability it executed, the execution and operation that invoked each, and each one's operations in graph order with their ports and calls, as read by `read-executions.mjs`. |
| [data/estate/&lt;id&gt;.json](data/estate) | [capability](contracts/capability.draft.schema.json) | Each other capability a kept run executed, as its chip in the estate view draws it. These are not consoles. |
| [data/work/&lt;id&gt;.json](data/work) | [work](contracts/work.draft.schema.json) | Its lifecycle stages with evidence, the proposals (each with the level it is done at), the retirement holds, and a sample change set (each edit with the level it was made at). |
| [data/console/console.json](data/console/console.json) | [console](contracts/console.draft.schema.json) | Every word the console says: statuses, catalogue values (each with the level it is written at), rules and their refusals (each with the level it is fixed at), platforms, lifecycle (each stage with its level), authoring statements, outcomes and the page size. |
| [data/circuit/views.json](data/circuit/views.json) | [views](contracts/views.draft.schema.json) | The five views as data: how each lays its parts out (in the drawing's own units), the route its dot takes, the tone each kind of part takes, the glyph each kind of thing wears, each kind of level, the glyph and level of each step keyword, how long a tile's value runs before it is cut, and every word a circuit says that is not the estate's. Nothing in it names a capability. |
| [data/circuits/&lt;id&gt;.json](data/circuits) | [circuit](contracts/circuit.draft.schema.json) | One capability's circuit, laid out by [scripts/circuit.mjs](scripts/circuit.mjs) from its capability, runs and work documents: each view's frames, wires (each with the parts it joins), words, nodes (with their popups, links and the part each is on the dot's route), the dot's route, what each component lights, and each component's head, tiles (in rows under headings), actions, code, the field it changes and its figure. |
| [data/workspaces/capability.json](data/workspaces/capability.json), [catalogue.json](data/workspaces/catalogue.json) | the workspace layer's | The two pages. The console is one workspace with `cap`, `look`, `at` and `n` inputs: the toolbar, the circuit, then the open component's head, field, tiles, code, further rows of tiles and figure. |

The design adds 11 block types in [data/blocks](data/blocks), each a `cm-` part under the layer's block contract, with their look in [styles/console.css](styles/console.css). The console draws with seven of them: the circuit (an SVG drawn from its laid-out data, each node a link that shows its popup on hover or focus), the toolbar, the open component's head, the drill trail, the tiles (`vitals`), the word field and a quote; the catalogue with the rest and the tiles. It also reuses the workspace layer's stack, figure, editor and controls, and the SRE dashboard's pills.

## What it costs

- **Capture:** one read-only batch for the whole catalogue, plus one batch per capability. In the build, the same reads run when a page is opened, under the same contracts. Opening a page starts no estate run.
- **Stored:** the catalogue is 149 KB for 866 rows (about 170 bytes a row). A capability is 27 KB for the 18-operation report and 16 KB for v12, growing with its operations and versions. The runs, by contrast, name their evidence and never copy it.
- **The estate's chips:** 14 declarations, 264 KB in data/estate, read once; the run's call tree is 35 KB in its run (36 executions).
- **Laid out:** a circuit document is 1,283 KB for the 18-operation report and 281 KB for v12, five views each, with every level's tiles. The report's estate view is 906 KB of that: 15 blueprints, 601 parts with their popups and 380 lights. It grows with the capabilities a run executes and their operations, since it draws each one's blueprint. Most of it is the popups' words; the lights are about 9 KB a view. It grows with the operations, since every view draws each one. It is computed from the capability document, so the build can lay it out when the page is asked for and keep nothing.
- **A page:** the estate view is 1.2 MB for the report's run (15 chips) and 113 KB for v12's (one); the build can draw each chip from the blueprint its capability's own page already lays out, cached by capability, instead of inlining it per run. The console is about 172 KB on the wide blueprint or in rows, 82 to 85 KB in the node or language view, 174 KB with an operation open, 178 KB on the change set and 181 KB on the estate's rules, the fullest level. Lighting the parts and the trail added about 18 KB to a wide page and 4 KB to a node page, and no script: the browser plays them. Only the view shown and the level open are on the page; the flow's figure is the infographic layer's own page in a frame, so it adds nothing to it. The catalogue is about 147 KB, and most of that is the 866 group members inside collapsed details. A queue page never holds more than 40 rows, whatever the size of its queue.

## What the workspace layer gained

These additions are generic, for every design built on the layer:

- `documents` in a layer's `data/layer.json`: folders of JSON that a design's workspaces read, each held to a named draft contract by the loader and allowed by the file check.
- The tags `caption`, `textarea`, `progress` and `meter`, and the attributes `rows`, `readonly`, `required`, `maxlength`, `low`, `high` and `optimum`, in the block contract.
- The SVG tags (`svg`, `g`, `rect`, `circle`, `line`, `path`, `polygon`, `text`, `tspan`, `use`, `foreignObject`, `animateMotion`, `animate`, `defs`, `marker` and gradients) and their geometry attributes, in the block contract, so a block can draw a diagram whose every node is a link. With `animate`, a part can change its class on a clock from data: the lights are drawn this way.
- The stylesheet check counts the classes an `animate` puts on a part (`attributeName="class"`) as drawn.
- An `animate` may also show a part on a clock (`visibility`: the estate's chips appear as the run invokes them) and move the drawing's own view box (`viewBox`: the canvas fits the chips shown so far). A drawing may hold another drawing in a nested `svg` at its own scale (each chip's blueprint).
- `reference/` is a folder a design may keep: the owner's example images the design is drawn to.
- A choice input may say `set: link`: set only by the page's own links (a part of a drawing opened by a click) and never drawn as a select, so it is not held to a select's twelve options.
- An input may not take a name the design server keeps for itself (`theme`, `view`, `trace` …): the workspace contract refuses it, and the server reads the same list.
- The words check now counts the theme switch's labels, which `data/layer.json themes` declares. Before, a design passed only when another sentence happened to contain “Light”.

## What the build needs that the estate lacks

- `retireFromEstateModel`, marked as designed in the console's statements. Today, retiring can only set debt and withdraw from OV3, while the current estate model still points at the capability ([lifecycle 2.8](../../docs/composition-lifecycle.md)). The consumer's deterministic authoring gets the statement first, and it is then mirrored in the estate.
- Runs and OV3's selections, read through the SideFX API's existing evidence operations under the runs contract. "Run it" goes through the existing admission.

## How the platform built it

sfx-platform imported this design at `c055123e` into its live circuit. It draws the five views from this design's data and engine, but builds the capability, the levels, the lights, the catalogue, the change set and the run strip in code, with their words in it, and checks none of these contracts. [The review of 2026-12-03](../../docs/live-circuit-implementation-review.md) records what it holds, where it departs, and what the model asks of it. sfx-platform's desktop and web apps draw its console from one set of contracts, one engine and one set of tests the contracts drive, all kept in sfx-platform as its own source. This design is not their change surface, and the platform takes nothing more from it ([the decision](../../docs/live-circuit-implementation-review.md#one-console-for-the-desktop-and-web-apps)).
