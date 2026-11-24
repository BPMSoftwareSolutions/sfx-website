# The workspace layer (design)

**2026-11-23 · a design: it never ships.** Start it with `node --watch designs/workspace-layer/scripts/serve.mjs` and open the address it prints (http://127.0.0.1:4182/designs/workspace-layer/): the review page, and two workspaces. Ctrl+C stops it. Nothing needs a restart: data is read on every request, the contracts again when one changes, and `--watch` restarts the server when the layer's own code changes. The server starts the infographic layer's own server beside it for the figures, and stops it with itself.

**A workspace is its data, and nothing else exists for it.** Its page is built when it is asked for, from `data/workspaces/<id>.json` and what it names where that lives, after every check. No page, page data or other file is written for a workspace. A model can write a workspace's JSON; it never writes a page.

## Why

The owner, 2026-11-23, after the posters of the infographic layer: “This is actually how I want our workspaces to be architected. Do you see how dynamically we can create posts? Imagine the ability to dynamically create interactive UI/UX, most of which through JSON unless more generic stable invariant functionality needs to be implemented. It will stabilize as we reinforce each stable invariant. This will essentially be a foundational invariant of the entire UX/UI. It would close the loop on the declarative experience at high-fidelity. This is key in education, and effectively business, healthcare, manufacturing, retail, transportation, etc. This is the product direction we've been trying to achieve at scale. Let's solidify this direction with our first proof. We will start with the retail side.” And: “we'll start with an initial design in the /designs/ surface.”

Then, on the first proof (a page at parity with the app's, narrow and textual): “We need it to be rich with icons, creative/illustrative artwork, UX, and spatial stacking. Take a look at [the Givzey stack poster]. What we have now is way too narrow. It needs to take up the entire view port of the middle UI slot panel in order to leverage content effectively.” And the product idea: “imagine the user having the ability to control the scale of the situation and we use math to determine the right design/architectural solution … those mathematical and situational inputs can drive the display of provider choices (cloud, dependencies, vendor applications, etc.) … and it all dynamically renders.”

Then, on the situation drawn as a section of the page: “The situation controls belong in a side panel off to the left so: as I change the controls on the left, I'll see the updates on the right (or middle if right side panel is displayed); I can shrink the middle by sizing the left (or right) panel; the situation controls have their own illustrative icons and artwork to represent what they control (we have hundreds of icons, and have the ability to make customized photocraft artwork for situations); I can configure providers/vendor apps/dependencies used to evolve the architecture for the right situation; the suggested architecture/design choices can be presented based on situational settings.”

Today a page of the workbench is code. The Learning Studio's case study (`src/views/workbench/learning.js` `caseStudyPage`) holds its sections, its pairs, its disclosures, its chips, its Reveal code and Reveal flows as one recipe in code; every page of the studio is another function in the same file. Its words are content and its figures are the infographic layer's, but what stands on the page, in what order, in what kind of part, at what width, from what situation, cannot change without a code change. The scene layer made a 3D scene data; the infographic layer made a 2D infographic data. This design makes the page data, and the situation it is drawn from data too.

This design proves the invariant the pages are missing: **one workspace contract, drawn by one renderer from one grammar of block types, every word read where it lives, the situation a person sets and what follows from it in the same document, every figure bound to it, so building a page writes data only.**

## What a workspace is

| What | Where | Its contract |
|---|---|---|
| A workspace: what it reads, by name, where that lives (a content file, a folder of them, an index built over one, a catalog of choices); its vars; its theme; the situation a person sets (`inputs`, each with its glyph or painted tile), the math that follows (`math`) and the decisions they make (`decisions`, each with the candidates a person may pick instead); its side panels (`panels`), the blocks in its top bar and on its page, each a block type's name and a value for each of the type's slots; the page of the app's it draws at parity | `data/workspaces/<id>.json` | `contracts/workspace.draft.schema.json` |
| A block type: what a kind of UI part is: its slots (words, content, records, a flag, a value, a document) and its parts in one grammar of HTML elements, groups, slots, icons, code, figures, marks and words | `data/blocks/<id>.json` | `contracts/block.draft.schema.json` |
| A catalog of choices: the candidates a workspace's decisions pick among, each with its kind (a cloud service, a dependency, a vendor's application, a design choice), its mark or glyph, its role and its qualification | `data/choices/<id>.json` | `contracts/choices.draft.schema.json` |
| What every page shares: where block types, workspaces, catalogs and diagrams are read, the workbench's address the links start from, where the infographic layer's figures are and how one is framed, the stylesheets and the runtime a page loads, the themes, the classes an icon's size and a line of code take, every word the pages say that no workspace says | `data/layer.json` | `contracts/layer.draft.schema.json` |
| Every selector and attribute the runtime uses | `data/hooks.json` | `contracts/hooks.draft.schema.json` |

Most of it is read where it lives and copied nowhere:
- **The words** are the app's: the case study's content (`src/content/workbench-learning-case-study.json`), the Learning Studio's words (`src/content/workbench-learning.json`), the workbench's, the projects', the catalog that places every brief and module, and the worked labs. A workspace holds bindings into them (`@case/lede`, `@words/case/people`), never copies.
- **The figures** are the infographic layer's: a Reveal flow of a Learning Studio diagram in a layout, an infographic (a poster) or a sheet, each that layer's own page embedded whole, with its Layout drop-down, Flat | Spatial, Dark | Light, One at a time | All at once, traces and controls. A figure's frame has the figure's own shape (a spacer in the canvas's proportions, the bar's share added), so the whole drawing shows at the page's width. Every diagram a workspace places is offered every layout, derived from the workspaces' own data; nothing of the infographic layer's data is changed for it.
- **The styles** are the app's own stylesheets (`site.css`, `workbench.css`, `workbench-machinery.css`, `workbench-learning.css`), so a block at parity with an app part looks the same; the Light theme's tokens are the infographic layer's. The layer's stylesheet styles only what the app has no piece for: the page's frame outside the shell (a workspace fills the view it stands in), the design's header, a figure's frame, the situation's controls, the choices, a mark, and the review.
- **The glyphs** are the app's (`src/views/workbench/icons.js`), by name; **the marks** are the infographic layer's retained tiles, by asset id; **the lines of code** are classified by the app's own source grammars (`src/policy/learning-source.js`), as the reader draws them.

## The grammar

**A value** is a literal, a reference into what the workspace reads (`@case/title`, `@briefs/{@b}/item/title`: a reference inside a reference's path is resolved first; a segment ending in `?` names a member the data may lack), a template (`invariant-{@v/id}`), words with a treatment (`{"text": "@v/rule", "spans": "code"}` draws its backtick spans as code; `digits` writes a number with so many decimals; `replace` and `except` for an anchor and an optional tone), the app's own template filled (`{"fill": "@words/nav/lab", "with": {…}}`), one record or one run of blocks for each member of a list (`{"each": "@case/people", "as": "person", "fields": {…}}`, `{"each": …, "blocks": […]}`, with `@item`, `@key`, `@index`, `@n`, `@first` and `@last` beside each member), or a document handed on whole to a data slot (`{"data": […]}`), every string in it a value.

**A read** is a file, a folder (one object by file name) or an index: every value at a path with `*` for each member, keyed by one of its members, carrying the holders on its path it asks for. `briefs` is every brief of every module of every course, by id, carrying its course. Nothing is copied: the index is built when the page is built.

**The situation** is data a person sets: each input a number in a range with a step, or a choice among options, with a default, and its own glyph (one of the app's) or painted tile (an artwork asset of the infographic layer's, a PhotoCraft piece); the page's address carries the values (`?stores=5000&regions=3`), the `controls` block draws them (a range with its readout, a select, each beside its tile), and the blocks read them as `@inputs/<name>`. **The math** is formulas over the inputs and the math before it (`{stores} * {batches} / 3600`: arithmetic, comparisons, `and`, `or`, `not`, `min`, `max`, `round`, `ceil`, `floor`, `abs`, `sqrt`, `log10`, `ln`, string literals, and nothing else: `scripts/math.mjs` reads them; nothing is evaluated as code), read as `@math/<name>`. **The decisions** are each the first of their options whose condition holds (an option without one is the last word): the suggestion, with its reason and the numbers that decided it (`{requests} requests a second at peak …`), and anything else the option says. A decision may name its `candidates`, and the person may pick one instead (`?choose-store=spanner`): the decision then holds the pick in use beside the suggestion, and the `choices` block draws both, with a select to change it. Read as `@decisions/<name>`: `pick`, `suggested`, `chosen`, `because`, `candidates`.

**The panels.** A workspace may declare a left and a right panel, each a title and blocks: the left for what the person sets, the right for what follows. Each is a native disclosure (the person collapses it by its title) that stays in view while the page scrolls, with a splitter between it and the page: the runtime drags it by pointer, the arrow keys move it when it has focus, and the width is kept in the browser for that panel, so the view between the panels is as wide as the person leaves it. Without the script the browser's own handle at the panel's foot resizes it. The owner, 2026-11-23, on a first version that relied on that handle alone: “left and right panels need to be resizeable.” When the workspace has anything to set, the whole page is one GET form with its own button in the left panel. With the runtime, a change to any control asks the server for the page at the new situation and puts the view, the right panel's body and the theme links in place again, so the panels stay where the person left them and the page follows; without it, the button draws the page again whole.

**A block type** declares its slots and draws its parts. A part is an element (a tag, class tokens, attributes in their order, then words, children or a slot's content), a group, a slot alone, an icon, code, a figure, a mark or words alone; repeated over a list with `each`, drawn only when a value holds with `when` or does not with `unless`. A class token whose reference has nothing behind it is dropped, so an optional class is a template with an optional slot (`wb-tag-{@tone}`). A type's parts name only its slots and the members it repeats over, never a source, so a type is generic and a workspace binds it. Twenty-seven types draw the two workspaces: `crumbs`, `page-head`, `primary`, `note`, `section`, `panel`, `stack`, `columns`, `pairs`, `disclosure`, `inline-links`, `chips`, `muted`, `paragraph`, `meta`, `gherkin-steps`, `figure`, `reveal-flow`, `reveal-code`, `evidence-figure`, `evidence-tag`, `editor`, `actions`, `cards`, `heading`, `controls`, `choices`.

**A figure bound to the situation** is a derived figure: the workspace lays its own words, marks and tones over an infographic's things by id (`things`, a data slot: `{"id": "claim", "label": "@platform/candidates/{@decisions/store/pick}/title", "artwork": {"logo": {"asset": "…/mark"}}}`), and the layer builds the derived infographic with the infographic layer's own modules (`scripts/figures.mjs`: the infographic as that layer flattened it, each override merged into the thing it names, as the engine lays an infographic's own things over its structure's), holds it to that layer's own checks, and serves it under an id of its own (`figures/<workspace>/<figure>`, the page's inputs on its address) while the server runs, so its own trace, view and theme links find it. Nothing of the infographic is copied.

**Every interaction is native and works with no script.** A disclosure is a details element that opens in place; the panels are disclosures the browser can resize; chips, crumbs, brief and lab links are links; the situation and the architecture are one GET form with its own button; the theme is two links the server remembers in a cookie; a figure's runtime is the infographic layer's own, inside its embed. The layer's one script (`scripts/workspace.js`, its hooks in `data/hooks.json`) drags the panels' splitters, keeps a range's readout current and, as a control changes, puts the page at the new situation in place beside the panels.

## Today's case study draws the same, from data

`data/workspaces/retail-settlement.json` is the Learning Studio's shared case study as the app draws it today (`src/views/workbench/learning.js` `caseStudyPage`): the breadcrumb, the head, the synthetic note, who depends on it with its Reveal flow, the eight invariants as disclosures (each with its rule, its question, its briefs linked into their courses and its worked labs), one batch's path open with the topology as text under it, the candidate providers with their module chips, the six scenarios as disclosures with the feature file under Reveal code and the scenarios' Reveal flow, the evidence legend, and the way back. 97 blocks of 21 types, 14 KB of JSON, 9 reads.

**Markup parity holds.** The workspace names the app's page (`parity`), and `scripts/check.mjs` renders that page now with the app's own view module (`scripts/today.mjs`: the chrome built from the view contract's own shape as the app's tests build one, the project and the study the workspace names), cuts its `.wb-page` body out, and compares it with the workspace's, the figures left aside (the infographic layer draws those either way), the app's address removed from links and whitespace folded: 42,200 characters the same. The review page shows both side by side, drawn now. Attribute order, class order and the spaces between inline parts came from the app's own markup, so the block types' data is the app's markup, member by member.

## The retail case, on its stack: full width, rich, and dynamic

`data/workspaces/retail-settlement-stack.json` is the same case as the owner asked for it: it fills the view, and it is as rich as a poster. Every figure is the infographic layer's, embedded whole at the page's width, playing as soon as it shows:

| Where | What stands there |
|---|---|
| The left panel: the situation | Ten controls, each beside its painted tile: stores, batches a store sends, the share in the busiest hour, status reads per batch, the partner's reply timeout, batch size, years of evidence kept, regions, partners, and the partner's interface (API or file drop). A change draws the page again beside the panel. |
| The right panel: the architecture | The `choices` block: one card per decision with the candidate in use (its mark, kind and role), why the situation suggests what it suggests, and, where the decision names candidates, a select to use another (the gateway, the compute, the store, the cache, the artifacts, the partner's interface, the release); a candidate picked by hand is marked “Chosen by you”, the suggestion still named. |
| The numbers that decide it | `retail-settlement-numbers`: three measures (batches a day, peak load, claims kept) with their formulas and assumptions, and three facts (batches in flight at the partner's timeout, evidence events a day, regions and partners), every value bound to the math. |
| The work that must keep running | `retail-settlement-situation`: three painted scenes (a store at closing, the operations desk, the integration bench), each with its outcome readout and conditions, and the situation brief, its obligation bound to the number of stores. |
| Who depends on it | The people's Reveal flow in the Ledger layout (ink portraits on a ledger page), with their needs beside it. |
| What must stay true | `retail-settlement-invariants`: the eight invariants as titled facts in two panels, before and after the partner, one trace visiting them; and a card into each invariant's first brief, with its course's glyph and its question. |
| One batch end to end | `retail-settlement-batch`: five zones (submit, admit once, effect bounded, reconcile, read) and the platform strip under them, both flows at once; the gateway, the compute, the store, the artifacts, the partner, the cache, the provisioning, the build, the release and the signals bound to the situation's choices, each by its mark. |
| How the settlement stack works | `retail-settlement-stack`: the layers as rings (contract and identity, admission and claim, reconciliation, reading, platform), each layer's product by its mark, bound to the choices; and what each layer guarantees. |
| Scenarios | The scenarios' Reveal flow in the Every trace layout (all six at once), the six scenarios in two columns, and the feature file open. |
| How the Studio labels evidence | The legend. |

**The situation picks the platform.** With the defaults (120 stores, 2 batches each, 1 region, 1 partner) the batch runs through Cloud API Gateway, Cloud Run, Cloud SQL, Cloud Storage, the partner's API, the store read directly, Terraform, Cloud Build, Cloud Deploy and OpenTelemetry keeping every trace. At 5,000 stores across 3 regions with 3 partners, 200 reads a batch and files exchanged, the same page draws Apigee, Google Kubernetes Engine, Cloud Spanner, Cloud Storage, a partner file drop, Memorystore for Redis, Terraform, Cloud Build, Helm and OpenTelemetry sampling traces at 10%: the choices block says why with the numbers, and the batch and stack posters carry the marks. The thresholds are illustrative sizing for a teaching proposal, not a universal default; the case study says no store, partner or cloud system is connected, and this workspace says so too.

**The new artwork.** `sketch-store-closing` is a fourth painted scene of the infographic layer (its `scripts/sketches.mjs`, four motifs, PhotoCraft): a clerk at the counter sends the day's batch from the terminal while the last customer leaves by the lit door, the cobalt stroke carrying the batch on. Ten painted tiles stand beside the situation's controls (`sketch-tile-stores` … `sketch-tile-interface`: shop fronts, a stack of sheets, a clock with its busiest hour, a screen, an hourglass, a parcel with its measure, archive boxes, a globe, a store and a bank, a file and a partner's machine), each one object the eye reads at 64 pixels. Four marks join the company-stacks set (Terraform, Helm, Cloud Spanner, Cloud Storage, from Simple Icons 16.37.0); Google Cloud, Kubernetes, PostgreSQL, Redis and OpenTelemetry were already there.

**What the infographic layer gained for this.** An infographic's or a sheet's page embedded as the figure alone (`?embed`, as its Reveal flows already were), the five retail posters, the scene and the marks. Its own check holds everything (`node designs/infographic-layer/scripts/check.mjs`).

## Building a workspace

1. Write any block type the workspace needs that `data/blocks` lacks: its slots, its parts, no code. Write any poster it needs in the infographic layer, as data under that layer's contract.
2. Write the workspace, `data/workspaces/<id>.json`: what it reads, its situation, math and decisions if it has them, and its blocks. The server shows it on the next request.
3. Check it and look at it:

```
node designs/workspace-layer/scripts/check.mjs
node --watch designs/workspace-layer/scripts/serve.mjs [--port <port>]
node designs/workspace-layer/scripts/look.mjs <workspace-id | review> <out-dir> [--theme dark|light] [--at <id or selector>] [--open <id or selector>,...] [--inputs "stores=5000&regions=3"] [--drag left:-120] [--settle <ms>]
```

`check.mjs` takes about twelve seconds. For every workspace it checks:
- its contract, and every block type, slot, glyph, source language, diagram, infographic, sheet and mark it names;
- every reference it draws, in every theme: a name nothing is called, a path into data with nothing there, a record without its fields, a slot given words where blocks were asked for;
- every formula and every decision, at the inputs' defaults, with each input at its least and its most, and with each candidate of each decision chosen (34 situations for the retail case), and every pick and candidate in a catalog the workspace reads;
- every figure: the infographic layer offers that diagram that layout or has that infographic or sheet, and the figure's page holds that layer's own checks, a derived figure at every one of those situations too, since its words and marks change with them;
- its parity with the app's page, where it names one;
- every catalog of choices: each candidate's kind the catalog's, each mark retained by the infographic layer, each glyph the app's.

Then it checks what sits around the data:
- nothing exists for a workspace but its data;
- the pages carry no inline style or script;
- the runtime uses exactly the hooks `data/hooks.json` declares, and every selector it declares is found in the pages the layer builds;
- every class the stylesheet styles is drawn or toggled by the runtime, and every class drawn is styled by it or by a stylesheet the page loads;
- every word a page says, read back from the page itself (its text, its tips and labels), is one the data declares: the workspace's sources, its situation and decisions, or the layer's own words (docs/testing.md rule 8).

**If a workspace needs code, the layer is missing a piece.** Add it to the layer for every workspace (a contract member and the renderer, once), never for the one.

## What it costs

| Piece | Size |
|---|---|
| The case study workspace at parity | 14,216 bytes of JSON; its page 82 KB in Dark |
| The retail case on its stack | 29 KB of JSON (its situation, math and decisions 7 KB); its page 70 KB, before its figures |
| The 27 block types | 25 KB in all, each under 3 KB |
| The catalog of choices | 5 KB |
| The five retail posters, in the infographic layer | 38 KB of JSON; the store scene 863 KB by digest; the ten tiles 1.3 MB; the four marks 41 KB |
| A figure | the infographic layer's own page, embedded: 120 to 320 KB, its runtimes cached once for every figure; a derived figure is built in about 50 ms when asked for |
| Building a page | about 20 ms; the check, both workspaces at every extreme with the parity, about 12 s |

Every read is a file the design or the app already keeps. There are no estate reads and no runs.

## What differs from the app, and why

- **Figures** are embedded as the infographic layer's own pages, each in a frame of its own shape, so a figure's Expand fills its frame and not the page; the build inlines them as the app does, and Expand lays the figure over the workbench's view as every figure does ([contract-driven-spatial.md](../../docs/contract-driven-spatial.md)).
- **The breadcrumb** stands in the workbench's top bar in the app; here the workspace declares it (`top`) and the page draws it over itself, since the shell is not here.
- **Links** go to the workbench's own address (`data/layer.json` `app`), so every brief, module, lab and course link works from the design.
- **Width.** A workspace fills the view it stands in; the app's page language caps a page at 1000 px. The owner, 2026-11-23: “It needs to take up the entire view port of the middle UI slot panel in order to leverage content effectively.” The parity workspace keeps the app's markup and takes the width too.

## Next

1. **The owner tries the two workspaces**: the retail case on its stack first (move the situation in the left panel and watch the page follow; pick a candidate in the right panel and watch the posters carry it; collapse and resize the panels; every figure's layouts, views and themes), then the parity page, and says what is off. Nothing more is built until then (the two-pages rule, [sdlc.md](../../docs/sdlc.md#who-does-what)).
2. **Then the build, on the case study page**: the renderer, the resolver, the formulas and the block grammar as one engine in the app (`src/lib/workspace/`), the drafts registered as the app's contracts (`content/workspace`, `content/workspace-block`, `content/workspace-choices`, `policy/workspace`), the block types, the catalog and the workspaces promoted as content with the infographic layer's posters, and `/p/{id}/learning/case-studies/{study}` drawn from the workspace with the figures inlined as the app inlines them and the situation on the page's address. The parity check becomes the page's own data-driven unit test, so the built page is held to the markup the owner approved; the derived figures are drawn by the app's own infographic engine from the same overrides.
3. **Then every other page of the Learning Studio is a workspace**: a catalog, a course, a lesson, a lab, each its data under the same contract, its block types added only where a page has a kind of part no type draws yet; and every case study its situation, math, decisions and posters.
4. **The consumer's agent loop writes workspaces**: `problems()` is already the check a model's workspace would be held to, with its findings in words a model can act on (`@case/peopl: nothing at peopl`, `block panel: its slot body is required`, `math peak: {reads} … needs a number`, `decision store: no option holds`). Its loop is built after the owner confirms the pages, with its live verification plan first ([sdlc.md](../../docs/sdlc.md#who-does-what)).
