# The capability experience (design)

How every capability the estate runs looks to the person who asked for it. Each scenario circuit is drawn as a UI component, under a **UI/UX contract** that aligns with the capability's own contract and circuit. So while the estate works toward the person's objective, every step has something to show.

This design is a reference for sfx-platform. Nothing here ships, and sfx-platform takes nothing from this folder: when it builds the experience, the contracts, data, engine and tests are made in sfx-platform, in its own source ([rule 8](../../AGENTS.md), [the decision](../../docs/live-circuit-implementation-review.md#one-console-for-the-desktop-and-web-apps)).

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

- **The objective heads the run.** The objective component shows what was asked (“Generate the executive financial report for AVGO.”) and its steps on one track. Each step is a beat that lights as it works, acts out what it does (a flask bubbles while analyzing, a globe turns while fetching, a pen writes), and turns green with its time when it is done. Values appear as they become known: the capability chosen, the ticker, whether the result was verified.
- **The work it hands off opens as its own card.** The report capability stands as a report component. Its five stages sit side by side and light in turn. The company, its FP&A score and grade, the models that wrote and reviewed the commentary and how much each wrote appear when their steps finish. The capabilities it invokes stand as tiles whose rings fill as their steps run, and the web reads are gathered into **Sources consulted**.
- **Every step shows what it is making.** Under the stages, each step's panels appear as it starts, shimmering with what it is doing, and fill when it is done. In run 321bffd5:
  - **Sources consulted:** each source's own figures, as that read returns. The financial data and the statistics Finance15 returned (each input, its value and where it came from), the statement pages read, Yahoo's price and key statistics (status, HTTP and response hash), and the figures checked against Yahoo's.
  - **Analyze:** the scorecard, the valuation (with its reference DCF and sensitivity), liquidity and leverage, and the financial health checks.
  - **Company:** the company's profile. Its name and ticker, price, market cap, enterprise value, shares, revenue, net income, free cash flow, EPS, beta, dividend and multiples.
  - **Commentary:** the analyst's commentary as it was written, set in two columns: the report's headline, executive summary, what the numbers do not say, strengths, risks, what to watch, the bottom line and the data's caveats. Then the reviewer's notes, rule by rule.
  - **Finalize:** every deterministic check, with its kind, severity, result and detail.
- **The report itself** appears at the end, set as a document (its headings, paragraphs, lists and tables), read from the run's output.
- **Every end reads in its tone.** The report ended *Report ready* (GENERATED). The analysis tile ended *Refused*. The web scrapes and the objective returned outcomes their contracts do not declare, so they read *unmatched* in amber, never as success.
- **Every part opens.** Pointing at a part shows a popup from the data: the operations it stands for, its times, what it invoked and the end it reached. Clicking opens that capability's UI/UX contract beside its circuit.

## The UI/UX contract

Each capability has one: `data/experiences/<capability>.json`, under [contracts/experience.draft.schema.json](contracts/experience.draft.schema.json).

| Part | What it says |
|---|---|
| `aligns` | The capability it is written for, by identity and digest: its experience, its authority (id, version, digest), its scenario's digest, and its input and outcome contracts. |
| `component` | The kind of component (objective, report, or the plain steps), its title, promise, glyph and artwork. Also its headline fact, the input fields it shows, its stages, and its regions (which invoked capabilities it gathers). |
| `steps` | One per operation of the circuit: its beat kind, its words while doing, once done and if failed. Either it stands as a beat, or it folds into another beat (`into`). Its stage, how a capability it invokes appears (`card`, `tile` or `folded`) and where that capability's output stands in its own (`child.output`). What it shows (`shows`), each a JSON pointer into the capability's own output, drawn as one of the vocabulary's kinds of value. |
| `shows` | A value beside its step (words, a number, a badge), or a panel under the stages: `facts` (a grid of values), `sections` (sections of a document the output carries, set as written) or `table` (one table, its rows picked by a column and its columns chosen). A document's part is selected by its structure, never its words (`from`: sections by heading or level, and of each all of it, its paragraphs, its list or its first table); a fact may be one cell of a table. `wide` takes the whole row. |
| `regions` | Rows of tiles gathered from everything the component invokes, and panels under them (`shows`), each waiting for a gathered capability (`after`), or only the executions of it one operation invoked (`by`), so a source's figures fill as that source returns. |
| `result`, `ends` | What it shows when it returns, and an end for every outcome variant plus `unmatched`, each with its tone, words and glyph. |

The vocabulary those contracts are written in is [data/kinds/kinds.json](data/kinds/kinds.json), under [its contract](contracts/kinds.draft.schema.json):

- 3 component kinds;
- 24 beat kinds, each with the motion it acts out;
- 8 kinds of value a contract shows, each with where it stands, its height and its glyph;
- the three ways an invoked capability is presented;
- the rules a draft is derived by, the tones, the layout's sizes and every word the stages say.

A new beat kind, component kind or kind of value is a new entry there and its look in the stylesheet, never code.

**Two are authored**, as the two-pages rule asks:

- the objective (`request-capability-from-objective-v3`), which heads every run;
- the report it handed the work to (`generate-executive-financial-report`).

**The other thirteen are derived** from what their capability declares (`scripts/derive.mjs`):

- every operation becomes a beat;
- its kind comes from the call it made in a kept run, or else from its port's platform, or else from its declared kind (an operation none of these names is refused, never guessed);
- its words are the operation's name;
- every capability it invoked becomes a tile;
- every declared variant gets an end, toned by its classification.

So nothing the estate runs is invisible before anyone writes a contract, and authoring only gives it the person's words.

## The alignment check

`scripts/align.mjs` holds every UI/UX contract to what it must align with. Anything it finds fails the check (`scripts/check.mjs`).

- **The capability's contract:** the same authority version and digest, scenario digest, and input and outcome contracts. Every input field it names is one the input contract has. There is an end for every variant and for `unmatched`, and no end for anything else.
- **The scenario circuit:** a step for every declared operation, and none for an operation the circuit lacks. The exception is a step marked `ran`, for an operation a kept run executed that the declaration no longer has. Every folded step folds into a beat in the same stage.
- **Every kept run:** a step for every operation that ran. A step whose operation the run's graph made a call says how the invoked capability appears; a step that called nothing says nothing.
- **The vocabulary:** every beat, component and value kind is declared, every glyph is one of the app's, and every emblem is retained artwork.
- **Where each value stands:** a panel stands under a stage or in a region, a region's panel waits for a capability the region gathers (and, with `by`, for one an operation of a kept run invoked), a document's part is selected only where a part is drawn, and a cell only for a fact.

What the estate says that a contract draws as it is goes on the capability's alignment page as a note, beside its circuit. In run 321bffd5:

- The objective executed six operations that its current declaration (version 125006) no longer has, and it returned `RETURNED`, which its outcome contract does not declare.
- Four invoked capabilities returned outcomes their contracts do not declare: `COMMITTED`, `MODEL_RESPONSE_OBTAINED`, `DELIVERED` and `completed`.

## How it is drawn

Every page is a workspace on the [workspace layer](../workspace-layer/README.md) and nothing else.

- **Laying out.** `scripts/stage.mjs` lays each stage out as data (`data/stages`, under [contracts/stage.draft.schema.json](contracts/stage.draft.schema.json)). The `stage` block draws it as SVG with no code.
- **The run's clock.** Everything that changes is an SVG animation with values and key times from the data: a part appearing, a beat's state, a ring filling, the clock's hand. These follow the run's kept timeline.
- **Motion.** Each beat kind's motion is a rule in [styles/experience.css](styles/experience.css), played in its *doing* state.
- **No script.** The page has no runtime and works without one.

The run's structure and times are its kept timeline, read once from its events by `scripts/read-timeline.mjs` (`data/timelines`, [its contract](contracts/timeline.draft.schema.json)). That is every execution, who invoked it, when it was admitted and returned, what it returned, and every time each operation ran. It holds no value.

The values are never kept. A stage names each value by a pointer into the run's output, and for a document there the part its contract selects. The server reads that output where the estate retains it (`scripts/live.mjs`, `readRunOutput`), sets each selected part as blocks (`scripts/document.mjs`: headings, paragraphs, list items and tables, each line as runs marked bold, italic or code), and holds the values in memory. The stage block draws those blocks with no code.

Where the richer content comes from: the run's own output carries the report's whole document (27 KB), its validation checks and its model receipts, and that is where every panel reads. The run's events keep a step's payload inline for only 122 of its 1,518 cells, the rest by digest, so no panel reads them. The kept timeline does name the operation that invoked each execution (`fetch-financial-data`, `scrape-key-statistics`), which is how a source's panel fills as that source returns.

That uses a generic piece added to the workspace layer, `live` in a layer's `data/layer.json`:

- **The declaration:** a document the pages read by name, the contract it is held to, the design's reader that reads it, and what the read answers when nothing is held.
- **The read:** the layer's server calls the reader once before it serves, and the check never does.
- **The layer's own check:** a design whose pages load no runtime is no longer held to the runtime's selectors.
- **The example:** a live declaration may say it has one (`example`). Its reader then answers `example(file)`, a document under the contract built from the stage's own labels, one of every block and mark, nothing read. The check draws every page with it held too, so what only a read draws (a table, a heading, a bold run) is held to the stylesheet and words checks like the rest.

## What it costs

| What | Bytes | Grows with |
|---|---|---|
| A run's timeline | 53 KB for 36 executions and 227 operation runs | the run's executions and operations, never its values |
| A run's stage | 84 KB | the same |
| A run's values, held in memory | 75 KB (the report's document set as blocks, and every selected part) | the documents the output carries |
| A UI/UX contract | 1 to 6 KB (36 KB for all 15) | the capability's operations |
| An alignment stage | 3 to 15 KB (136 KB for all 15) | the same |

Building a page reads these files, plus one read of the run's output when the server starts. No estate run is admitted, viewing reads nothing more, and nothing of a run's output is written.

## What the build needs

sfx-platform builds this in its own source, from its own copies of the contracts, with its tests driven by them, as [the decision](../../docs/live-circuit-implementation-review.md#one-console-for-the-desktop-and-web-apps) says for the console:

1. **The vocabulary and the UI/UX contract as platform contracts.** Derive a draft for every declared capability; author the ones people meet most.
2. **The alignment check as a contract-driven test,** run over every contract against its capability and the platform's retained runs.
3. **The stage drawn live from the run's events** as they arrive, instead of from a kept timeline. A beat lights on its cell's testimony, and a card or tile opens on a nested invocation.
4. **Each invoked capability's own output, per execution.** Today the run's events keep a payload inline for only some cells and the rest by digest, so this design shows values only from the run's own output (the objective's, and the report's inside it, whose document records each source). A tile showing its own retrieval as it lands, for a capability whose caller keeps no such record, needs the estate to retain each execution's output, read through the existing output and evidence operations.

## Files

- `contracts/`: the vocabulary, the UI/UX contract, a run's timeline, a stage, and the live values.
- `data/kinds`, `data/experiences`, `data/timelines`, `data/stages`: what the contracts hold.
- `data/blocks`: the `stage` and `cap-strip` block types.
- `data/workspaces`: the two pages.
- `scripts/`:
  - `model.mjs` reads it all;
  - `derive.mjs`, `align.mjs` and `stage.mjs` derive, check and lay out;
  - `read-timeline.mjs` and `live.mjs` read the run, and `document.mjs` sets a document's selected parts as blocks;
  - `serve.mjs` and `check.mjs` serve and check it.
- `styles/experience.css`: how it looks and moves, in Dark and Light.
