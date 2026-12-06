# Ontology maintenance (design)

A design that never ships. It shows where the estate's ontology is looked after: what the review of 2026-12-05 found across the 862 declared capabilities, the one declaration or provider each finding is repaired on, and the change set the repair becomes. It is built on the [workspace layer](../workspace-layer/README.md) and holds no code of its own. Its 11 screens, block types, words and the estate's data it draws are all JSON under draft contracts. sfx-platform builds the screens from this design in its own source. Nothing here imports from sfx-platform, and sfx-platform takes nothing from here (AGENTS.md rule 8).

The owner's review is kept as [reference/estate-ontology-review.md](reference/estate-ontology-review.md), and the owner's ten screens are kept in [reference/](reference). Each screen is drawn as the owner's example shows it. The figures come from the estate's own read, never from an example's.

## Narrow and deep, from the levels

- **One review, one queue.** Findings opens on the queue of every check that found something, the worst first. A finding opens beside the queue with its evidence and one button to the screen where it is repaired.
- **One declaration, five levels.** Identity, affordance, scenario, execution and physical are drawn as one circuit of five steps. The open step is lit and the rest are dimmed. Its facts show as tiles beneath, and its proposal sits beside them.
- **Icons guide; words stay short.** Every state, kind, level, severity and scope is a glyph with a name of a few words. What it means opens in a popup on hover or keyboard focus. A long explanation becomes a question with its popup.
- **Every link lands lit.** Every node of a graph, row of a table, chip and tile is a link to where its subject is worked on, and the part the page is open on is lit.

## Run it

```
node designs/ontology-maintenance/scripts/check.mjs                 every check, in seconds, no browser, no estate
node --watch designs/ontology-maintenance/scripts/serve.mjs         http://127.0.0.1:4186/designs/ontology-maintenance/  (the review; the screens under workspaces/)
node designs/ontology-maintenance/scripts/ontology.mjs [--check]    lay the trend charts and the identity map out again from the kept documents
node designs/ontology-maintenance/scripts/ontology.mjs --read <dir> --environment Staging   lay every document out again from a kept read
node designs/ontology-maintenance/scripts/capture.mjs --into <dir> [--all]                 read the catalogue and the sample again (sfx login session)
node designs/workspace-layer/scripts/look.mjs trends <out-dir> --design ontology-maintenance [--theme dark] [--inputs "measure=placeholder-promise&span=last-4"]
```

The screens show the staging estate as it was read on 2026-12-05. Serving them needs no sign-in and makes no call to the estate.

The capture goes through the website's own client (`readCircuits`, `readCircuitDetails`) with the session `sfx login` keeps. It makes GET reads only and never prints the bearer. It keeps the answers outside the repository: a declaration is never copied in, and a document here holds only what a screen draws of it, named by its identity and digest.

The estate topology the review read has no operation in the website's client, and none is invented for it (rule 2). Its one kept answer (500 of 862 capabilities, 0 relationships) is what the relationships finding rests on.

## The screens

| Screen | The owner's example | What it draws from the read |
|---|---|---|
| [Findings](http://127.0.0.1:4186/designs/ontology-maintenance/workspaces/findings) | [findings and repair queue](reference/ontology-findings-and-repair-queue.png) | The coverage tiles (862 entries, 62 declarations sampled, 230 of 230 contract references resolved), then the queue of 20 checks filtered by scope and severity. The open finding shows its evidence, its members and the screen it is repaired on. |
| [Explorer](http://127.0.0.1:4186/designs/ontology-maintenance/workspaces/explorer) | [semantic graph](reference/ontology-explorer-semantic-graph.png) | Four declarations, each at one hop or two, with incoming links followed or not, each graph laid out ahead of time. Beside the graph are the declaration's semantic objects, or the source its read returned. A mechanic the details reader refuses (422) is drawn from its callers and from the providers that list it. |
| [Declarations](http://127.0.0.1:4186/designs/ontology-maintenance/workspaces/declarations) | [scenario editor](reference/repair-declaration-scenario-editor.png) | One declaration on its five levels. Each level's facts show with their states, and the change set's proposal at that level shows as Given, When and Then. Beside them is what its own read says, with a link to the source rows. |
| [Classification](http://127.0.0.1:4186/designs/ontology-maintenance/workspaces/classification) | [classification manager](reference/sidefx-ontology-classification-manager.png) | The proposed domains of the 761 product capabilities, matched by keyword, with 191 unplaced. The open domain's capabilities show ten to a page with their digests, beside the classification drafted for a selection. |
| [Providers](http://127.0.0.1:4186/designs/ontology-maintenance/workspaces/providers) | [missing provider identity](reference/resolve-missing-provider-identity.png) | `generic-capability-invocation` (two sampled capabilities name it, and the estate refuses both) and `fixture-166-provider` (with no role). Each is drawn as a graph, with the ways to resolve it, the checks its repair must pass and its preview. |
| [Relationships](http://127.0.0.1:4186/designs/ontology-maintenance/workspaces/relationships) | none: the review's finding | What depends on a capability, read from the operations inside the sampled declarations, because the published topology holds no relationships. Two capabilities are drawn, each with its calls counted. |
| [Vocabulary](http://127.0.0.1:4186/designs/ontology-maintenance/workspaces/vocabulary) | [outcome vocabulary](reference/outcome-vocabulary-classification-review.png) | The 254 status words the catalogue uses, grouped by what they say (179 are used once). The open term shows its classification, the question its meaning turns on and the decision a reviewer stages. |
| [Generations](http://127.0.0.1:4186/designs/ontology-maintenance/workspaces/generations) | [reconcile versions](reference/reconcile-capability-versions-in-ontology.png) | Two capabilities declared under several IDs, with each version in order and its gaps marked. Any two versions are compared field by field, beside the disposition proposed, the identity that stays and its callers. |
| [Consistency](http://127.0.0.1:4186/designs/ontology-maintenance/workspaces/consistency) | [semantic consistency](reference/trace-semantic-consistency-across-levels.png) | A promise traced down the five levels, each level with its state and the rule that found something. Beside them are the open level's question, what it declares, the scenario's outcome and the change set that would make them agree. |
| [Quality trends](http://127.0.0.1:4186/designs/ontology-maintenance/workspaces/trends) | [quality trends](reference/ontology-quality-trends-dashboard.png) | The coverage, then the open measure's count over the last 2 to 6 reviews and the latest review's three counts. The reviews can be compared side by side. The sampled findings appear under the like-scopes warning. |
| [Change sets](http://127.0.0.1:4186/designs/ontology-maintenance/workspaces/changes) | [change set review](reference/declaration-change-set-review-dashboard.png) | Seven change sets, each drafted from a finding. Each shows its changes (current beside proposed), how the proposal is marked, the rule that stops the finding coming back (warn or block), its validation checks with their states and the evidence it still needs. |

Where an example and the read differ, the read wins. The examples' own identifiers and dates (`CS-01427`, 24 Jan 2025, 19 of 62) are the read's here (`cs-0003`, 05 Dec 2026, 18 of 62).

Only one review has been read, so the trend draws the five reviews before it from the owner's example. They are marked illustrative: drawn hollow on a dashed line, chipped *Illustrative history* and listed as illustrative when compared. Each review read from now on joins as measured ([data/checks/history.json](data/checks/history.json)). The example gives a trend for template descriptions only, so the other two measures show their one measured review.

## The documents and their contracts

| Document | Contract | What it holds |
|---|---|---|
| [data/checks/checks.json](data/checks/checks.json) | [checks](contracts/checks.draft.schema.json) | The 20 checks as data: what each matches, its level, severity and scope, its evidence and the screen it is repaired on. Also the sample, the fixtures and the keyword domains. |
| [data/checks/history.json](data/checks/history.json) | [checks](contracts/checks.draft.schema.json) | The reviews before the kept one, each measured or illustrative, and the measures the trend draws. |
| [data/review/](data/review) | [review](contracts/review.draft.schema.json) | The review: what was read, the coverage figures, every check's findings with members and evidence, the status vocabulary and the classification in pages. |
| [data/subjects/](data/subjects) | [subject](contracts/subject.draft.schema.json) | The drawn declarations with their five levels and facts, the two providers, and the two version families with their lineage. |
| [data/graphs/](data/graphs) | [graph](contracts/graph.draft.schema.json) | Every graph and chart, laid out in the drawing's own units: the explorer's 16, the providers' 2, the relationships' 2 and the trend's 15. |
| [data/changes/](data/changes) | [change set](contracts/change-set.draft.schema.json) | Seven change sets, each with what it changes, the pages it opens on, its checks and the rule that prevents its finding coming back. Nothing is applied. |
| [data/surface/surface.json](data/surface/surface.json), [select.json](data/surface/select.json) | [surface](contracts/surface.draft.schema.json) | Every word a screen says that is not the estate's or a check's, with the glyphs and tones of each state, kind, level and scope. The identity map lights the part a page is open on. |
| [data/workspaces/](data/workspaces) | the workspace layer's | The 11 screens. |

The design adds 37 block types in [data/blocks](data/blocks), each an `om-` part under the layer's block contract, with their look in [styles/ontology.css](styles/ontology.css). It also reuses the layer's `controls` block.

## What it costs

- **Read:** one catalogue read (862 entries, 1 request) and one details read per sampled declaration (62 read in full and 8 refused, one request at a time). Opening a screen starts no estate run and reads nothing; the build makes the same GET reads, under the same contracts, when a screen is opened.
- **Stored:** the design's documents total about 790 KB. The review is 27 KB, its classification 80 KB and its vocabulary 6 KB. A drawn declaration is 8 to 16 KB, a version family 16 to 32 KB, a graph or chart at most 8 KB and a change set about 4 KB. The largest grows with the capabilities a domain holds, so it is kept in pages of ten.
- **A screen:** 46 to 64 KB, with the review page at 75 KB. Only the open finding, level, graph and page are on a screen, and no screen draws more than one graph.

## What the build needs that the estate lacks

- **Relationships.** The topology read returned 500 of 862 capabilities and 0 relationships. The relationships screen draws dependencies from the operations inside each declaration. The build reads them the same way until the topology publishes them.
- **Platform mechanics.** The details reader refused 8 declarations, all platform mechanics in `sidefx:platform-capabilities` (`CELL_EXECUTION_FAILED`, 422). Their screens draw them from their callers and the providers that list them, and their repair is the first change set (`cs-0001`).
- **A kept history of reviews.** Each review's counts join [data/checks/history.json](data/checks/history.json) as measured, so the trend replaces the illustrative reviews one by one.
- **Applying a change set.** Submit for approval is drawn disabled until every check holds. A submitted change set goes through the estate's authoring, or the consumer's deterministic authoring as its backup, as one authoring request. No sfx-api operation is added for it.
