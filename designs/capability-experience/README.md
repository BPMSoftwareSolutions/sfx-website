# The capability experience (design)

How every capability the estate runs looks to the person who asked for it. Each scenario circuit is drawn as a UI component, under a **UI/UX contract** that aligns with the capability's own contract and circuit. So while the estate works toward the person's objective, every step has something to show.

This design is the specification sfx-platform builds the experience from, as [its integration plan](../../docs/capability-experience-integration.md) says. Nothing here ships. sfx-platform writes the contracts, data, engine and tests into its own source, and nothing in sfx-platform reads, imports, links or pins this folder ([rule 8](../../AGENTS.md), [the decision](../../docs/live-circuit-implementation-review.md#one-console-for-the-desktop-and-web-apps)).

The owner, 2026-12-04: “We now need to develop a design surface to show how each of the scenario circuits can be represented by an actual UX/UI component so that as capabilities are being executed to achieve a request objective, the user have a clean visual/informative experience throughout the execution. This means that the we will need the ability to create visual UI/UX contracts that align with the capability contract and scenario circuit blueprint so that every step has the ability to provide a visual experience.”

## Run it

```
node designs/capability-experience/scripts/serve.mjs [--port 4185]
node designs/capability-experience/scripts/check.mjs
```

The server reads run 321bffd5's output once when it starts, with the session your `sfx login` keeps, and holds the values in memory. Without a session, every value says it was not read, and why. Nothing read is written anywhere.

- `workspaces/objective`: run 321bffd5 as the person lives it, on the run's own clock (63 s, then a 6 s hold, then it plays again).
- `workspaces/alignment?cap=<capability>`: a capability's UI/UX contract beside its scenario circuit, then the vocabulary.

## What the person sees

- **The objective heads the run.** The objective component shows what was asked (“Generate the executive financial report for AVGO.”) and its steps on one track. Each step is a beat that lights as it works, acts out what it does (a flask bubbles while analyzing, a globe turns while fetching, a pen writes), and turns green with its time when it is done. Values appear as they become known: the capability chosen, why, whether the result was verified.
- **The work it hands off opens as its own card.** The report capability stands as a report component. Its five stages sit side by side and light in turn. Its head shows the ticker it was handed, its own declared input field, read where the objective's output keeps the input it handed the report, so the objective's contract names nothing of the report. The company, its FP&A score and grade, the models that wrote and reviewed the commentary and how much each wrote appear when their steps finish. The capabilities it invokes stand as tiles whose rings fill as their steps run, and the web reads are gathered into **Sources consulted**.
- **Every step shows what it is making.** Under the stages, each step's panels appear as it starts, shimmering with what it is doing, and fill when it is done. In run 321bffd5:
  - **Sources consulted:** each source's own figures, as that read returns. The financial data and the statistics Finance15 returned (each input, its value and where it came from), and a chart of what it returned in dollars (EBITDA, operating and free cash flow, cash, debt and net debt). Then what Finance15's own response says, read from where the run keeps it: how revenue becomes cash (a funnel from revenue through gross profit, EBITDA and operating cash flow to free cash flow, each a share of revenue), the margins as concentric rings, where the analysts put the price (the span from the lowest target to the highest, the median and mean marked on it, and the price now as a dot, wherever it falls), growth and returns as bars from zero, and what the analysts say (their recommendation, mean rating and count, revenue and cash per share, debt to equity). Then the statement pages read, Yahoo's price and key statistics (status, HTTP and response hash), and the figures checked against Yahoo's.
  - **Analyze:** the FP&A score as a gauge against its maximum, with its grade, and the scorecard's profile as a radar of every dimension against its own maximum, each vertex's tip saying what drove it. How market cap becomes enterprise value: the market cap, the net debt added to it, and the enterprise value it comes to. The valuation multiples as dots on one scale, those the report could not compute written as n/a. The valuation as written (with its reference DCF and sensitivity), liquidity and leverage, and the health checks, each a meter against its rule with the rule marked and PASS or FAIL beside it, the report's findings under them.
  - **Company:** the company's profile. Its name and ticker, price, market cap, enterprise value, shares, revenue, net income, free cash flow, EPS, beta, dividend and multiples.
  - **Commentary:** the analyst's commentary as it was written, set in two columns: the report's headline, executive summary, what the numbers do not say, strengths, risks, what to watch, the bottom line and the data's caveats. Then the reviewer's notes, rule by rule.
  - **Finalize:** the deterministic checks by result as a donut, and every check as a cell of a waffle grouped by severity, each cell in its result's tone with its glyph, its tip the check's detail; every check under the chart with its kind, severity, result and detail.
- **Every value stands whole.** A value beside its step, a fact in a panel and a field in a card's head each stand in a box as tall as its words and as wide as its label. Nothing is cut short with “…” or clipped at the bottom. A number or a badge takes half a stage's row, and its whole row when its label needs it (“Tokens out”, “Validation”). A fact in a panel takes as many cells as its label needs (“Mean rating, 1 a strong buy”). A step's time stands right under the words it follows.
- **Every chart answers the pointer and the keyboard.** Each bar, dot, ring, slice, cell and vertex shows a tip with its figure as the report writes it (the full number where the bar writes it short, in billions), and each chart's figures stand under it as a table. A pass or a fail is never colour alone: it carries its glyph and its word, and a segment its count.
- **The report itself** appears at the end, set as a document (its headings, paragraphs, lists and tables), read from the run's output.
- **Every end reads in its tone.** The report ended *Report ready* (GENERATED). The analysis tile ended *Refused*. The web scrapes and the objective returned outcomes their contracts do not declare, so they read *unmatched* in amber, never as success.
- **Every part opens.** Pointing at a part shows a popup from the data: the operations it stands for, its times, what it invoked and the end it reached. Clicking opens that capability's UI/UX contract beside its circuit, where each operation that calls a provider names the runtime kernel that runs it (“runs on Node”, its glyph in the kernels' green), as every circuit stands its kernels.

## The UI/UX contract

Each capability has one: `data/experiences/<capability>.json`, under [contracts/experience.draft.schema.json](contracts/experience.draft.schema.json).

| Part | What it says |
|---|---|
| `aligns` | The capability it is written for, by identity and digest: its experience, its authority (id, version, digest), its scenario's digest, and its input and outcome contracts. |
| `component` | The kind of component (objective, report, or the plain steps), its title, promise, glyph and artwork. Also its headline fact, the input fields it shows, its stages, and its regions (which invoked capabilities it gathers). |
| `steps` | One per operation of the circuit: its beat kind, its words while doing, once done and if failed. Either it stands as a beat, or it folds into another beat (`into`). Its stage, how a capability it invokes appears (`card`, `tile` or `folded`) and where that capability's output stands in its own (`child.output`). For a card, where the input it handed that capability stands (`child.input`): the card's head shows that capability's own `given` fields from there. What it shows (`shows`), each a JSON pointer into the capability's own output, drawn as one of the vocabulary's kinds of value. |
| `shows` | A value beside its step (words, a number, a badge), or a panel under the stages: `facts` (a grid of values), `sections` (sections of a document the output carries, set as written) `table` (one table, its rows picked by a column and its columns chosen) or `chart` (below). A document's part is selected by its structure, never its words (`from`: sections by heading or level, and of each all of it, its paragraphs, its list or its first table); a fact may be one cell of a table. `wide` takes the whole row. |
| `chart` | One of the vocabulary's charts and the figures it reads, as its form says. `rows` read the show's own table by its columns (each row's name, and its figure, maximum, rule, result, group or note, those its form needs). `items` are figures, each a pointer or one cell of a document's table, a bridge's each a `step` (`total`, `add` or `less`) and a range's each a `role` (`low`, `high`, `mark` or `now`). `count` counts the table's rows by a column. `tones` gives a result its status and glyph, and `prefix` writes $ before a figure the source writes without it. |
| `regions` | Rows of tiles gathered from everything the component invokes, and panels under them (`shows`), each waiting for a gathered capability (`after`), or only the executions of it one operation invoked (`by`), so a source's figures fill as that source returns. With `cell`, a panel reads that execution's own outcome at one of its operations, where the run's events keep it, instead of the component's output. |
| `result`, `ends` | What it shows when it returns, and an end for every outcome variant plus `unmatched`, each with its tone, words and glyph. |

The vocabulary those contracts are written in is [data/kinds/kinds.json](data/kinds/kinds.json), under [its contract](contracts/kinds.draft.schema.json):

- 3 component kinds;
- 26 beat kinds, each with the motion it acts out;
- 9 kinds of value a contract shows, each with where it stands, its glyph and how tall it is. A value beside its step declares its value line, and its box is derived around that line (below);
- 12 charts, each with what it reads (rows of a table, figures, or a count), the columns it needs and what stands under it: gauge, radar and meters (a figure against its maximum or rule), bars and dots (figures on one scale), bridge (a total built from additions and deductions), funnel (each figure a share of the first), rings (percentages as concentric arcs), range (a span with marks and a figure now), diverge (bars either side of zero), donut (a count by category) and waffle (a cell per row, grouped);
- the statuses a result takes (good, warn, bad);
- the three ways an invoked capability is presented;
- the rules a draft is derived by, the tones, the layout's and the charts' sizes, and every word the stages and charts say.

A new beat kind, component kind or kind of value is a new entry there and its look in the stylesheet, never code. A new chart is an entry there, its layout in `scripts/chart.mjs` and its look in the stylesheet.

**Two are authored**, as the two-pages rule asks:

- the objective (`request-capability-from-objective-v3`), which heads every run;
- the report it handed the work to (`generate-executive-financial-report`).

**The other thirteen are derived** from what their capability declares (`scripts/derive.mjs`):

- its circuit is all its scenarios: every scenario the capability lists, read from the estate into `data/graphs` (`scripts/read-graph.mjs`, [its contract](contracts/graph.draft.schema.json), identity and digest only), or its declaration's operations where no graph is read;
- every operation becomes a beat, placed by its kind with the rules in `kinds.json` `derive.operations`, and none is refused:
  - an invoke-port by the call it made in a kept run, or else its port's platform, or else its declared kind, or else the kind's own beat;
  - an invoke-scenario as an `enter` beat for the scenario it runs, that scenario's beats folded under it;
  - a for-each as a `repeat` beat, its bound shown;
  - a project-state as a beat of its own;
- an operation the read can't place whole (an invoke-port bound to no port, an invoke-scenario whose target is unread, a for-each whose body is unread) is drawn as what it is and carries its finding, one of `kinds.json` `derive.findings`, each with its route and where its repair lands;
- its words are the operation's name;
- every capability it invoked becomes a tile;
- every declared variant gets an end, toned by its classification.

So nothing the estate runs is invisible before anyone writes a contract, and authoring only gives it the person's words.

## The alignment check

`scripts/align.mjs` holds every UI/UX contract to what it must align with. Anything it finds fails the check (`scripts/check.mjs`).

- **The capability's contract:** the same authority version and digest, scenario digest, and input and outcome contracts. Every input field it names is one the input contract has. There is an end for every variant and for `unmatched`, and no end for anything else.
- **The scenario circuit, which is all its scenarios:** a step for every operation of the scenarios the contract draws (`aligns.scenarios`, each by id and digest, else every scenario of its graph), and none for an operation they lack. The exception is a step marked `ran`, for an operation a kept run executed that no scenario of the declaration has. Every folded step folds into a beat in the same stage. Every finding a step carries is one of the vocabulary's, so it has its route. No run is needed.
- **Every kept run:** a step for every operation that ran. A step whose operation the run's graph made a call says how the invoked capability appears; a step that called nothing says nothing.
- **The vocabulary:** every beat, component and value kind is declared, every glyph is one of the app's, and every emblem is retained artwork.
- **Where each value stands:** a panel stands under a stage or in a region, a region's panel waits for a capability the region gathers (and, with `by`, for one an operation of a kept run invoked), a document's part is selected only where a part is drawn, and a cell only for a fact or a chart's item.
- **What each chart reads:** its form is the vocabulary's, it names what that form reads and nothing else (items, the show's own table, or a count of it), the table has the columns the form needs, only a bridge's items name steps and only a range's name roles, and its statuses and glyphs are declared.
- **Where a kept outcome is read:** `cell` stands only on a region's panel, and names an operation a kept run of that capability ran.

What the estate says that a contract draws as it is goes on the capability's alignment page as a note, beside its circuit. In run 321bffd5:

- The objective's contract draws three of its six scenarios (the root, the turn and the finish), and all 16 steps align with them. The other three (routed, model summary, deterministic summary) are noted: a run that enters one draws its beats by the derive rules. It returned `RETURNED`, which its outcome contract does not declare.
- Four invoked capabilities returned outcomes their contracts do not declare: `COMMITTED`, `MODEL_RESPONSE_OBTAINED`, `DELIVERED` and `completed`.

## How it is drawn

Every page is a workspace on the [workspace layer](../workspace-layer/README.md) and nothing else.

- **Laying out.** `scripts/stage.mjs` lays each stage out as data (`data/stages`, under [contracts/stage.draft.schema.json](contracts/stage.draft.schema.json)). The `stage` block draws it as SVG with no code.
- **The run's clock.** Everything that changes is an SVG animation with values and key times from the data: a part appearing, a beat's state, a ring filling, the clock's hand. These follow the run's kept timeline.
- **Motion.** Each beat kind's motion is a rule in [styles/experience.css](styles/experience.css), played in its *doing* state.
- **The value box.** A value beside its step, a fact and a field in a card's head each stand in the vocabulary's value box (`kinds.json` `stage.value`): its border and padding, its label line (glyph and words in capitals), a gap, and its kind's value line (`line`: words 22, a number 24, a badge 22 with its pill).
  - **Its height** is the sum of those, never a number typed beside them. A row of boxes is as tall as its tallest.
  - **Its least width** is its label's: the glyph, the gap and each character at `labelChar` (8.4), the widest a label's character measured in the design's font stack. A cell too narrow for the label is never chosen.
  - **The stylesheet sets every one of those lines exactly** (`line-height`, `height`, `padding`), never a line-height inherited from the page or left to the font. That was what clipped the values: the page's 1.5 made a number's line 27 tall in a box with room for 21.
  - **`stage.mjs --check` holds it** (`fits`): every value box a stage lays out is at least its kind's height and its label's width, and the stylesheet sets the numbers the vocabulary declares.
- **No script.** The page has no runtime and works without one.

The run's structure and times are its kept timeline, read once from its events by `scripts/read-timeline.mjs` (`data/timelines`, [its contract](contracts/timeline.draft.schema.json)). That is every execution, who invoked it, when it was admitted and returned, what it returned, and every time each operation ran. It holds no value.

The values are never kept. A stage names each value by a pointer into the run's output, and for a document there the part its contract selects. The server reads that output where the estate retains it (`scripts/live.mjs`, `readRunOutput`), sets each selected part as blocks (`scripts/document.mjs`: headings, paragraphs, list items and tables, each line as runs marked bold, italic or code), and holds the values in memory. The stage block draws those blocks with no code.

A chart is laid out the same way, in memory. `scripts/chart.mjs` reads each figure in any of the forms the report writes (a dollar figure with a T or B suffix, a number with thousands separators, a multiple with an x, n/a) and lays the chart out to its panel's width as rectangles, paths, lines, words and glyphs, each with its class, plus a mark per figure with its tip (contract: `chart` in [contracts/live.draft.schema.json](contracts/live.draft.schema.json)). The stage block draws that as SVG, and the stylesheet shows a tip on hover or focus, so the page still has no script. Its sizes and words are the vocabulary's. Bars are one hue, the theme's accent, and touching segments keep a 2px gap. The colours were run through the dataviz palette validator against both themes' surfaces. The accent clears contrast in both. Green and red separate poorly for deuteranopia (ΔE 4.8 on the dark surface), which is why a status always carries its glyph and word.

The app's own chart engine draws gauges, stats, time series, hourly bars and heatmaps. Some of these forms the app draws (a gauge), most it does not (radar, meters, ranked bars and dots, bridge, funnel, rings, range, diverging bars, donut, waffle), and a design never changes the app's source, so this design carries its own engine. Where bars fall either side of zero they take two hues, the accent for above and a warm orange for below (`--cx-warm`, #d9863c dark and #b35c1e light, with the light accent #4b53c4); that pair passed every check of the palette validator on both surfaces, and the build adds the warm token to the theme. Zero stands where the figures put it, at the left when none falls below it.

Where the richer content comes from: the run's own output carries the report's whole document (27 KB), its validation checks and its model receipts, and that is where every panel reads. The run's events keep a step's payload inline for only 122 of its 1,518 cells, the rest by digest. One of those kept inline is what Finance15's financial data answered, its whole response (revenue, gross profit, EBITDA, cash flows, margins, growth, returns, the analysts' targets and rating), so the panels that name it read it there (`readRunEvents`, once, and only when a panel asks; about 3 s), finding the execution by the kept timeline and the outcome by its operation's cell. The statement pages and the price history Yahoo answered are kept by digest only, and no read reaches a digest, so no panel draws them. The kept timeline does name the operation that invoked each execution (`fetch-financial-data`, `scrape-key-statistics`), which is how a source's panel fills as that source returns.

That uses a generic piece added to the workspace layer, `live` in a layer's `data/layer.json`:

- **The declaration:** a document the pages read by name, the contract it is held to, the design's reader that reads it, and what the read answers when nothing is held.
- **The read:** the layer's server calls the reader once before it serves, and the check never does.
- **The layer's own check:** a design whose pages load no runtime is no longer held to the runtime's selectors.
- **The example:** a live declaration may say it has one (`example`). Its reader then answers `example(file)`, a document under the contract built from the stage's own labels, one of every block and mark, nothing read. The check draws every page with it held too, so what only a read draws (a table, a heading, a bold run) is held to the stylesheet and words checks like the rest.

## What it costs

| What | Bytes | Grows with |
|---|---|---|
| A run's timeline | 53 KB for 36 executions and 227 operation runs | the run's executions and operations, never its values |
| A run's stage | 104 KB | the same |
| A run's values, held in memory | 129 KB (the report's document set as blocks, every selected part, and the twelve charts' drawings, 68 KB), read in about 2.5 s: the output once and the events once | the documents the output carries, a chart's rows, and the kept outcomes a panel names |
| A UI/UX contract | 1 to 6 KB (36 KB for all 15) | the capability's operations |
| An alignment stage | 3 to 15 KB (136 KB for all 15) | the same |

Building a page reads these files, plus one read of the run's output when the server starts. No estate run is admitted, viewing reads nothing more, and nothing of a run's output is written.

## Building it in sfx-platform

[The integration plan](../../docs/capability-experience-integration.md) is the plan sfx-platform's agent builds this from, written for that agent. In brief:

- The experience is its own page in both clients, reached by a switch from the live circuit console and back. The console keeps every function as it is today.
- One engine, this design's, draws any run of any capability from UI/UX contracts: the authored ones (the objective's and the report's), else one derived from the capability's declaration. No capability is named in code.
- The look is this design's, with no deviation.
- The playback exports tied out against the UI/UX contracts, the scenario circuits and the run's evidence, as the estate playback does.
- The tests are driven by the contracts and by kept retained evidence.

## Files

- `contracts/`: the vocabulary, the UI/UX contract, a capability's scenario graph, a run's timeline, a stage, and the live values.
- `data/kinds`, `data/experiences`, `data/timelines`, `data/stages`: what the contracts hold.
- `data/blocks`: the `stage` and `cap-strip` block types.
- `data/workspaces`: the two pages.
- `scripts/`:
  - `model.mjs` reads it all;
  - `derive.mjs`, `align.mjs` and `stage.mjs` derive, check and lay out;
  - `read-graph.mjs` reads a capability's scenario graph (`data/graphs`), read-only; `read-timeline.mjs` and `live.mjs` read the run, `document.mjs` sets a document's selected parts as blocks, and `chart.mjs` lays out its charts;
  - `serve.mjs` and `check.mjs` serve and check it.
- `styles/experience.css`: how it looks and moves, in Dark and Light.

## The repair agent, on every page

The owner, 2026-12-11: “On any screen, the user should have access to an agent that can assist in the authoring and repair of a circuit.” And, after circuit maintenance's repair scenes: “roll the dock out everywhere”. This design has no scene player, so the dock stands on its pages and the repair is walked by their links.

- **The world** is the circuits this design draws, read where [circuit maintenance](../circuit-maintenance/README.md#adding-the-dock-to-a-design) keeps them (its `data/circuits`, the 15 capabilities of run 321bffd5) with its kept feature specs (`data/features`), made into SEJ sources by its shared dock (`js/dock.js` `worldOfCircuits`). Its recipes, words (`surface.json` `agent.repair`) and JSON profile are read there too.
- **The walk** (`data/repair/walk.json`, [its contract](contracts/walk.draft.schema.json)) is the `agent` input, set by link: closed, open (the findings), written (the agent opens every `outcome-by-status` repair of the capability, with its edits, its proof and the strip before and after), approved (the person approves them as one pattern), across the estate (the rule's counts, each pattern a card with a sample before and after), and done (the pattern approved across the estate: each repair whose proof holds is applied, the rest left with their reason). Across the estate also draws **the sweep across both designations** (`walk.json` `sweep`): the estate's `sidefx:capabilities` (761) and `sidefx:platform-capabilities` (106) and the API catalogue's generation 54 (60), and every finding by class with its count, its route and where its repair lands (an estate capability's repair composed by author-capability and stored in its designation, a catalogue capability's a new generation, a reader's change made in sfx-platform). Its goal: every capability in both designations drawn, and every finding with its route. Each state says who acts and what is said, held to the speech rules.
- **Worked out when the server starts.** `scripts/dock.mjs` is a live reader (`data/layer.json` `live`, `live/docks.json`, [its contract](contracts/dock.draft.schema.json)): it works out every capability's dock in every state with the shared dock's own functions (`dockViewOf`, `estateViewOf`, `patternOf`, `proveRepair`, `stripOfSources`), each code once as lines of tokens in the app's palette (`wb-ls-syn-<role>`), and the server holds it in memory; nothing is written. Its example (every part the walk draws, hidden) is what the layer's check draws. The `repair-dock`, `dock-estate` and `agent-button` blocks draw it with no code, and draw nothing while it is not held. The pages still have no runtime but the shared splitter.
- **On every page.** The Agent button is in the top bar of both pages; the dock is drawn on the right edge (hidden while closed) and declared as a resizable panel (`agent`, `.ag-dock`, `--dock-w`) in each page's `panels`, sized by the shared splitter.
- **Held** by `scripts/dock-check.mjs` (part of `scripts/check.mjs`): every page of every capability in every state is built and read back; the dock is drawn with its button on each and declared as a panel; each repair drawn is `repairOf`'s and each proof `proveRepair`'s; every repair approved as a pattern holds, each card's counts are `patternOf`'s and each rule's `repairPlanOf`'s; the sweep is drawn with every designation and every class's route, and draws no refusal; every fixture a proof runs names its declared outcome (`expect.outcome`) and holds only by reaching it, through circuit maintenance's `fixtureRunOf` (a caught run never holds); the walk's lines read as speech. 
- **Cost:** nothing on disk. The server works the docks out once at start (about 2 s, about 940 KB in memory for 15 capabilities, growing with their findings); a page reads one capability's state; the check builds 96 pages in about 16 s.
