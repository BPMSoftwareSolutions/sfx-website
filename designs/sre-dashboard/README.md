# The SRE dashboard (design)

A design, never shipped: an operations dashboard for the settlement platform that is a workspace of the [workspace layer](../workspace-layer/README.md) and nothing else. It takes its situation from the retail case on its stack (the same stores, batches, peak, partners, regions, the same math, the same architecture choices), declares the signals the platform would show as formulas over that situation, derives the SLO arithmetic from the signals, and draws every tile from five chart kinds the engine draws from values. Move a control on the left and every chart follows; the architecture on the right follows the same situation.

The owner, 2026-11-23: “Let's create a separate design for an SRE dashboard that's driven by the situation metrics. We need to master the observability side of things if we're really going to do this right from a real-world perspective.” And, on three Grafana-style boards and a Google Finance page: “The dashboard styling and UX should look and feel very clean like this.”

## Run it

```
node designs/sre-dashboard/scripts/check.mjs                 every check, in seconds, no browser, no estate
node --watch designs/sre-dashboard/scripts/serve.mjs         http://127.0.0.1:4183/designs/sre-dashboard/  (the review; the dashboard under workspaces/)
node designs/sre-dashboard/scripts/look.mjs retail-settlement-sre <out-dir> [--theme light] [--inputs "stores=3000&regions=2&partners=4&range=d7"]
```

The address is this machine's, fixture data with no identity: nothing is measured and no system is connected. The three scripts are the workspace layer's own, run with this design's folder as their root; this design holds no code of its own.

## What it shows

One dashboard, `data/workspaces/retail-settlement-sre.json`, in the workspace layer's shell: the situation in the left panel, the architecture in the right, both resizable and collapsible, the dashboard filling the view between them.

- **The head**: the title, the situation in a line (stores, batches a day, regions, partners, the compute and the store the decisions picked, the hour the range ends at), and the range as pill tabs (6H, 1D, 3D, 1W), a radio group in the page's form.
- **Six KPI tiles**, each a number as a finance tile says it, with its change in green or red and a sparkline: availability against the 99.9 % objective, error budget left, submissions now over the range, partner reply p95, headroom at peak against capacity, burn rate. Their tones come from declared bands.
- **Submissions a minute** over the range, the soft gradient under the line, the capacity the pods give as a dotted reference; **failed requests** against the SLO line.
- **Four gauges**: CPU, memory, database connections of the pool, and cache hits, which exists only when the design has a cache (the cache signal's `when`); otherwise the queue depth takes its place.
- **Partner reply by partner**, a heatmap with a row per partner; **status reads a minute**.
- **Pods by hour** as bars, **reconciliation lag**, **queue depth** or **evidence events an hour**, **claims kept** growing with every batch.

Dark by default, Light by the switch; every color is a token of `styles/dashboard.css`, set once for each theme.

## How it is built: data, and three generic pieces added to the engine

Everything in this folder is data under the workspace layer's contracts: a layer file, nine block types, one workspace, one stylesheet. Building the dashboard wrote no code here. What it needed that the engine did not have was added to the engine, once, generic, for every workspace ([the rule](../../docs/contract-driven-spatial.md#a-scene-is-data-building-one-writes-no-code)):

- **A situation taken from another workspace** (`situation: { file }`): that workspace's reads, vars, inputs, math, decisions and signals stand under this one's, which are laid over them by name. The dashboard declares only its range, its capacity math, its signals, its derived values and its tiles; nothing of the stack workspace is copied, and the file is read where it lives each time the page is built.
- **Signals** (`signals`, [scripts/signals.mjs](../workspace-layer/scripts/signals.mjs)): a time series declared as its level (a formula over the situation), its shape (flat, a day's curve peaking at an hour with the peak share the situation says, a growth, a random walk), its noise, its spikes and how high (a formula: the timeout), its floor, its rows (a formula: one per partner) and their names, its span (a formula: the range the person picks) and step, and `when` it exists at all. Every number comes from a generator seeded by the signal's name, so one situation draws one dashboard and the check reads the same words. A signal's statistics stand in every later formula as `{submissions-p95}`, `-now`, `-min`, `-max`, `-mean`, `-sum`, `-change`, `-change-share`.
- **Derived values** (`derived`) after the signals: availability is `100 - {errors-mean}`, the budget, the burn rate and the headroom follow. Every number of the math and the derived values also stands in `@facts/<name>` with its label, unit, digits and words.
- **The chart part** of the block grammar ([scripts/charts.mjs](../workspace-layer/scripts/charts.mjs)): a gauge, a stat, a series, bars, a heatmap, each drawn from the values its block type names, every color a class, every word it says recorded and read back by the check. A plotted chart takes a width about its tile's, so its ticks stay legible in a narrow tile.
- **One control by name** (`@control/<name>`), so a block can draw one input its own way (the range as pills) beside the controls block that draws them all.
- **Another design on the layer**: the layer file names where it is served and reads the workspace layer's block types before its own; the server, the check and the look take a design's root. The contracts, the renderer, the runtime and its hooks stay the workspace layer's.

The signals are a design of what the dashboard would show. The build replaces the generator with the estate's own telemetry under the same contract (a signal's series, hours, rows and statistics), and nothing above it changes: the tiles, the charts, the SLO arithmetic and the words are the same data.

## The signals, from the situation

| Signal | Level | Shape |
|---|---|---|
| Submissions a minute | peak submissions a second × 60 | a day's curve, the peak hour holding the peak share |
| Status reads a minute | peak reads × 60 | a day's curve |
| Partner reply, ms, a row per partner | 420 + 2 × batches in flight, capped at 60 % of the timeout; a spike a day, to the timeout | a walk |
| Failed requests, % | 0.02 + batches in flight / 4000; a spike a day, up to 0.2 + timeout / 60 | a walk |
| CPU, % | 12 + 85 × requests / what the pods serve | a day's curve, 30 % between peaks |
| Memory, % | 38 + batches in flight / 40 | a walk |
| Pods | pods at peak (a pod for every 25 requests a second with a third of headroom, never fewer than two) | a day's curve, half between peaks |
| Database connections | 7 a pod of a pool of 10 | a day's curve |
| Cache hits, %, only with a cache | 80 + reads a batch / 12 | a walk |
| Queue depth | batches in flight at peak | a day's curve, a spike every two days |
| Reconciliation lag, s | timeout / 2 + batches in flight / 20; a spike every two days, to twice the timeout | a walk |
| Claims kept, GB | the claims kept, growing by the range's share of the retention | a growth |
| Evidence events an hour | events a day × peak share | a day's curve |

The capacity line is what the pods can take a minute with the status reads that come with each batch counted; the range sets every signal's span, and every series ends at 19:00, an hour past the peak, so “now” is the busy evening.

## What it costs

| Piece | Size |
|---|---|
| The dashboard | 27,225 bytes of JSON; its page 141 KB in Dark, no figures |
| The nine block types | 10,509 bytes in all |
| The stylesheet | 5,836 bytes |
| Building a page | milliseconds; the check, the dashboard at every extreme of its situation and every range, about 3 s |

Every read is a file the designs already keep; there are no estate reads and no runs. A signal of 24 hours at 5 minutes is 288 numbers, a week at 17 minutes 600, and nothing of a signal is written anywhere.

## What the check holds

The workspace layer's check, with this folder as its root: the layer, the block types and the dashboard to their contracts; every reference, formula, signal and decision at the defaults and at every extreme of every input, every range and every candidate chosen (38 situations); no page or page data in the folder; no inline style or script; the runtime's hooks; every class of the stylesheet drawn and every class drawn styled, in both themes and every situation; every word on the page, the charts' ticks and labels included, one the data declares.

## Next

1. **The owner tries it**: the range, the situation (watch the capacity line, the pods, the cache gauge appear at 3,000 stores), a candidate chosen on the right, the panels collapsed and resized, Dark and Light, and says what is off. Nothing more is built until then (the two-pages rule, [sdlc.md](../../docs/sdlc.md#who-does-what)).
2. **Then the signals from the estate**: a signal declared as a read of retained telemetry under the same contract (series, hours, rows, statistics), with the live verification plan first ([sdlc.md](../../docs/sdlc.md#who-does-what)); the generator stays for a situation nobody has run yet.
3. **Then every operations view is a dashboard**: a case study's, a flight's, a promoted capability's, each its data under the same contract, a block type added only where a view has a kind of tile no type draws yet.
