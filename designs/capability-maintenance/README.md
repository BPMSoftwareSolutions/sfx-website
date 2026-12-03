# The capability console (design)

A design, never shipped: a place to look after every declared capability in the estate. It opens on the capability's **scenario circuit**, and every part of the circuit is a link one level deeper, down to the one thing that is changed there. Every edit joins one change set, which is then declared as a single authoring request. The catalogue lists every capability the estate declares and puts the ones that need work first. The design is built on the [workspace layer](../workspace-layer/README.md) and holds no code of its own: its pages, block types, words, circuits and the capabilities it shows are all JSON under draft contracts.

The owner, 2026-12-02: “In the designs surface, let's create an entire maintenance UI/UX to manage every aspect of a declared capability in the estate.”

## Narrow and deep, from the scenario circuit

The first version had a tab for each part of a capability, eleven of them, each a page of cards and text. The owner corrected it, 2026-12-02: “I think we need some lessons in real UX/UI design. Narrow and deep is the way to go. Everything needs to start with the scenario circuit.” And: “The user should be able to drilldown into the circuit components to maintain them. This should always be a visual experience. The user shouldn't need to read a bunch of text to navigate and make changes.” And, on the platform's wide blueprint: “Don't forget about this view.”

So the console holds to these rules, and so does every maintenance surface built after it:

- **It starts with the circuit.** A capability's page is its scenario circuit, never a summary or a tab strip. The catalogue opens a capability onto it.
- **Narrow and deep.** Each level shows one thing: the circuit, then a lane or a page of operations, then one operation, provider, field or outcome, then what is changed there. A level shows a few big tiles, never a wall of cards. The drill trail at the top shows how deep the page is and leads back up.
- **The picture is the navigation.** Every node of the circuit is a link. The open component lights up and everything else dims, so the circuit stays the map while its lens opens beneath it on the same screen. Arrows step to the one before and after it.
- **Icons and emblems guide; words stay short.** Each node, tile and action is a glyph or a product emblem with a name of a few words. What it means, its value and its unit open in a popup on hover or keyboard focus.

## Run it

```
node designs/capability-maintenance/scripts/check.mjs                 every check, in seconds, no browser, no estate
node --watch designs/capability-maintenance/scripts/serve.mjs         http://127.0.0.1:4184/designs/capability-maintenance/  (the review; the pages under workspaces/)
node designs/capability-maintenance/scripts/circuit.mjs [--check]     lay every capability's circuit out again, in its four views (data/circuits)
node designs/capability-maintenance/scripts/capture.mjs [<id> ...]    read the catalogue and the consoles' capabilities from the estate again (az CLI identity)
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

## The four views of the circuit

The toolbar over the circuit picks the view, the capability and the catalogue or change set. Every view draws the same components, so a drill keeps its place when the view changes.

| View | What it draws | After |
|---|---|---|
| Scenario circuit blueprint (`look=wide`, the default) | Every page of operations side by side in one execution lane. Above each page are the providers it calls, each with its executor, and a call box for each operation it answers, wired down to the step that owns it. Given is on the left, the event across the middle, Then on the right, and the runs beneath. The drawing keeps one scale and scrolls across when it is wider than the screen. | The platform's blueprint (the owner's screenshot) |
| Circuit in rows (`look=blueprint`) | The same circuit folded into a row per page, to fit a screen. | |
| Capability node (`look=node`) | The capability as one node with its input, event and outcome, its state, evidence and details. The capabilities that call it are above, the providers it binds beside it, the database authority to its left and its outcomes below. | [reference/capability-node.png](reference/capability-node.png) |
| SideFX node language (`look=language`) | The capability as a junction: the incoming request, provider support, the database authority, the success terminal with its result, and the failure terminals on the rejection path. | [reference/sidefx-node-language.png](reference/sidefx-node-language.png) |

A dot replays the last run in every view, step by step. Each step goes out from its operation through its port or call box to the provider that answers it, then back the same way, before the run moves on. A failed run stops at the operation where it failed (in the node and language views it then goes to the end it reached). The dot is hidden when the reader asks for reduced motion.

The route is data, not drawing code. Each view's `trace` in [views.json](data/circuit/views.json) names the parts the dot visits: entering, on each step, on to the next step, at a failed step, and leaving or ending, along with its speed. In each drawing, every wire records the two parts it joins, and every node records its kind of part and the steps it takes part in. One walk in [scripts/circuit.mjs](scripts/circuit.mjs) (`traceOf`) follows those wires for every view. It refuses to generate a route that asks for a part the drawing lacks, or a hop that no wire draws, so the dot never goes where nothing is drawn. The owner, 2026-12-02, on a dot that ran along the operations only: “It flows through the live circuit without going up through the provider bindings/ports/slots.” And: “Make sure this shit is contract-driven and not bespoke or hardcoded.”

## The levels

A page's address is the capability, the view and the open component: `?cap=<id>&look=<view>&at=<kind>&n=<n>`. (`view` is a parameter the design server keeps for itself, so the input is `look`.)

| Level | `at` | What opens beneath the circuit |
|---|---|---|
| The circuit | `circuit` | The capability's vitals: values filled, its words, its label, the change set. |
| The capability | `boundary` (1); discovery (2), rules (3), lifecycle (4) | Its catalogue values; whether OV3 is offered it and its inquiries; the estate's rules with their refusals; its lifecycle and retirement. |
| Input contract, a field | `given`, `field` | The contract, then one field: its type, whether it is required, what it carries. |
| Event | `event` | Its words, its definition beside its columns, with a field to change each. |
| A page of operations | `page` | The flow as it runs today, and the design that runs steps at once. |
| An operation | `operation` | Its port, platform, provider, time in the last run and binding (SQL or JSON), with actions to bind another provider, run it beside the one before, insert one after or remove it. |
| A provider | `provider` | Its input, event and outcome, and the operations it answers. |
| An outcome | `outcome` | Each variant and whether the last run reached it, and the end that no variant matches. |
| Runs | `observe` | Each run, completed or failed where it failed. |
| Execution authority | `authority` | Its version label against its newest definition, and every version. |
| Change set | `change` | Each edit before and after, the statements a declaration runs, and how it can end. |

Every action opens the change set. In the build, an edit joins the change set instead of navigating to it.

## The documents and their contracts

| Document | Contract | What it holds |
|---|---|---|
| [data/catalogue/catalogue.json](data/catalogue/catalogue.json) | [catalogue](contracts/catalogue.draft.schema.json) | Every capability as one compact row, the catalogue's health, the queues in pages and the groups. |
| [data/capabilities/&lt;id&gt;.json](data/capabilities) | [capability](contracts/capability.draft.schema.json) | One capability whole, as the console draws it. Tri-state columns become status words when captured, so no block has to tell false from NULL. |
| [data/runs/&lt;id&gt;.json](data/runs) | [runs](contracts/runs.draft.schema.json) | Its runs and OV3's selections. Each names the file in this repository that records it. Runs are not kept in the estate database. |
| [data/work/&lt;id&gt;.json](data/work) | [work](contracts/work.draft.schema.json) | Its lifecycle stages with evidence, the proposals, the retirement holds, and a sample change set. |
| [data/console/console.json](data/console/console.json) | [console](contracts/console.draft.schema.json) | Every word the console says: tabs, statuses, catalogue values, rules and their refusals, platforms, lifecycle, authoring statements, outcomes and the page size. |
| [data/circuit/views.json](data/circuit/views.json) | [views](contracts/views.draft.schema.json) | The four views as data: how each lays its parts out (in the drawing's own units), the route its dot takes, the tone each kind of part takes, the glyph each kind of thing wears, which lens each level opens, and every word a circuit says that is not the estate's. Nothing in it names a capability. |
| [data/circuits/&lt;id&gt;.json](data/circuits) | [circuit](contracts/circuit.draft.schema.json) | One capability's circuit, laid out by [scripts/circuit.mjs](scripts/circuit.mjs) from its capability, runs and work documents: each view's frames, wires (each with the parts it joins), words, nodes (with their popups, links and the part each is on the dot's route), the dot's route, what each component lights, and each component's head, tiles, actions and code. |
| [data/workspaces/capability.json](data/workspaces/capability.json), [catalogue.json](data/workspaces/catalogue.json) | the workspace layer's | The two pages. The console is one workspace with `cap`, `look`, `at` and `n` inputs: the toolbar, the circuit, the open component's head and tiles, then the lens its level opens. |

The design adds 18 block types in [data/blocks](data/blocks), each a `cm-` part under the layer's block contract, with their look in [styles/console.css](styles/console.css). The circuit is one of them: an SVG drawn from its laid-out data, each node a link that shows its popup on hover or focus. The others new to this version are the drill trail, the toolbar and the open component's head. It also reuses the workspace layer's controls, figure and Gherkin steps, and the SRE dashboard's pills and bar charts.

## What it costs

- **Capture:** one read-only batch for the whole catalogue, plus one batch per capability. In the build, the same reads run when a page is opened, under the same contracts. Opening a page starts no estate run.
- **Stored:** the catalogue is 149 KB for 866 rows (about 170 bytes a row). A capability is 26 KB for the 18-operation report and 15 KB for v12, growing with its operations and versions. The runs, by contrast, name their evidence and never copy it.
- **Laid out:** a circuit document is 306 KB for the 18-operation report and 192 KB for v12, four views each. About two thirds of that is the popups' words. It grows with the operations, since every view draws each one. It is computed from the capability document, so the build can lay it out when the page is asked for and keep nothing.
- **A page:** the console is about 148 KB on the wide blueprint or in rows, 74 KB in the node or language view, 153 KB with an operation open and 161 KB on the change set. Only the view shown is on the page. The catalogue is about 147 KB, and most of that is the 866 group members inside collapsed details. A queue page never holds more than 40 rows, whatever the size of its queue.

## What the workspace layer gained

These additions are generic, for every design built on the layer:

- `documents` in a layer's `data/layer.json`: folders of JSON that a design's workspaces read, each held to a named draft contract by the loader and allowed by the file check.
- The tags `caption`, `textarea`, `progress` and `meter`, and the attributes `rows`, `readonly`, `required`, `maxlength`, `low`, `high` and `optimum`, in the block contract.
- The SVG tags (`svg`, `g`, `rect`, `circle`, `line`, `path`, `polygon`, `text`, `tspan`, `use`, `foreignObject`, `animateMotion`, `defs`, `marker` and gradients) and their geometry attributes, in the block contract, so a block can draw a diagram whose every node is a link.
- `reference/` is a folder a design may keep: the owner's example images the design is drawn to.
- The words check now counts the theme switch's labels, which `data/layer.json themes` declares. Before, a design passed only when another sentence happened to contain “Light”.

## What the build needs that the estate lacks

- `retireFromEstateModel`, marked as designed in the console's statements. Today, retiring can only set debt and withdraw from OV3, while the current estate model still points at the capability ([lifecycle 2.8](../../docs/composition-lifecycle.md)). The consumer's deterministic authoring gets the statement first, and it is then mirrored in the estate.
- Runs and OV3's selections, read through the SideFX API's existing evidence operations under the runs contract. "Run it" goes through the existing admission.
