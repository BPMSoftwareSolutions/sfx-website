# The SRE dashboard (design)

A design, never shipped: an operations dashboard for the settlement platform that is a workspace of the [workspace layer](../workspace-layer/README.md) and nothing else. It takes its situation from the retail case on its stack (the same stores, batches, peak, partners, regions, the same math, the same architecture choices), declares the signals the platform would show as formulas over that situation, derives the SLO arithmetic from the signals, and draws every tile from five chart kinds the engine draws from values. Move a control on the left and every chart follows; the architecture on the right follows the same situation.

The owner, 2026-11-23: “Let's create a separate design for an SRE dashboard that's driven by the situation metrics. We need to master the observability side of things if we're really going to do this right from a real-world perspective.” And, on three Grafana-style boards and a Google Finance page: “The dashboard styling and UX should look and feel very clean like this.”

## Run it

```
node designs/sre-dashboard/scripts/check.mjs                 every check, in seconds, no browser, no estate
node --watch designs/sre-dashboard/scripts/serve.mjs         http://127.0.0.1:4183/designs/sre-dashboard/  (the review; the dashboard under workspaces/)
node designs/sre-dashboard/scripts/look.mjs retail-settlement-sre <out-dir> [--theme light] [--inputs "stores=3000&regions=2&partners=4&range=d7"] [--change protocol=files] [--focus ".sd-tile"]
```

The address is this machine's, fixture data with no identity: nothing is measured and no system is connected. The three scripts are the workspace layer's own, run with this design's folder as their root; this design holds no code of its own.

## What it shows

One dashboard, `data/workspaces/retail-settlement-sre.json`, in the workspace layer's shell: the situation in the left panel, the architecture in the right, both resizable and collapsible, the dashboard filling the view between them.

- **The head**: the title, the situation in a line (stores, batches a day, regions, partners, the compute and the store the decisions picked, the hour the range ends at), and the range as pill tabs (6H, 1D, 3D, 1W), a radio group in the page's form.
- **Six KPI tiles**, each a number as a finance tile says it, with its change in green or red and a sparkline: availability against the objective the situation sets (99.9, 99.95 or 99.99 %), error budget left, submissions now over the range, partner reply p95, headroom at peak against capacity, burn rate. Their tones come from declared bands.
- **Submissions a minute** over the range, the soft gradient under the line, the capacity the pods give as a dotted reference; **failed requests** against the objective's line.
- **Four gauges**: CPU, memory, then what the store emits (database connections of the pool with Cloud SQL, Spanner sessions with Spanner), then cache hits when the design has a cache, else the queue depth.
- **Partner reply by partner**, a heatmap with a row per partner; **status reads a minute**.
- **Pods by hour** with GKE or **instances by hour** with Cloud Run, **reconciliation lag**, **evidence events an hour**; **gateway requests a minute**, **partner calls a minute** with a partner API or **files exchanged an hour** with a file drop, **claims kept** growing with every batch; and the queue, wide, when the gauges hold the cache.
- **Reveal flow**, a switch at the top. The owner, 2026-11-24: “at the top of the dashboard we need a toggle switch for "Reveal flow" so that it can show how all the configurations and partner interfaces are being used (both 2D and 3D spatial)” and “all the scenarios they're being used in.” On, the page shows one batch through the configuration and the partner interface (the batch poster of the infographic layer, derived by reference with the decisions' picks, as the stack page shows it), the scenarios' one orchestrated Reveal flow in the windows layout, and a tile per scenario with its steps. Each figure is the infographic layer's own page, embedded, with Flat | Spatial, Dark | Light and One at a time | All at once in its own bar. The switch is an input of the situation (on or off, carried by the address), so the report says it too. The owner, 2026-11-24: “the diagrams and spatial representation must cleanly map to the dashboard configuration and situation.” So both figures are bound, not placed: the batch poster's things carry the picks' names and marks and the situation's numbers in their details (stores and batches a day, requests a second at peak, GB kept and for how long, partners and the timeout, status reads a second, KB a batch), and the scenarios' Reveal flow is the diagram's own infographic in the studio layout with its nodes bound to the picks and the situation: each node's second line is the pick's short name (GKE, Spanner, Memorystore, File drop), the provider's mark sits as a badge on the node and the partner node takes its interface's glyph (the owner, 2026-11-24: “Use icons religiously for configuration providers/partners”), and the operator and status nodes carry the stores and the reads a batch. Change a control or a choice and both figures redraw with it, Flat and Spatial alike.
- **The map, at the foot**: one row per control of the situation and everything it reaches, as chips: the configuration (the math and the decisions), the telemetry (the signals), the observability (the derived values) and the experience (the tiles), with a line that counts them.

Dark by default, Light by the switch; every color is a token of `styles/dashboard.css`, set once for each theme.

## The report, and the next steps

The owner, 2026-11-24: “ultimately, I should be able to download a detailed report of the key drives, health, configuration, situation, telemetry, and UX impact so that I can review with the team on suggested next steps for remediation.” The head carries two downloads, HTML (printable) and Markdown (to paste), of the page's own report at the situation as set: the situation, the observability (health and what is derived), the configuration (each pick, whether it was chosen over the suggestion, and why), the telemetry (each signal now, at p95, mean and peak, and what emits it), the key drivers (what each control reaches at every level), the experience (what each tile answers to), the results with their formulas, and the suggested next steps. The steps are the workspace's remedies, each a condition over the same data and a sentence with the numbers that decided it (a frozen release when the budget runs low, a shorter timeout or another region when availability suffers, more capacity, bigger pods, a word with the partners, a return to the suggested architecture); the last word, when nothing holds, is to hold the configuration. They also stand on the page, under the KPIs, with their icons. The report is the workspace layer's (`scripts/report.mjs`), built from the same records the page draws, so it cannot say anything the page does not.

## The topology

The owner, 2026-11-24: “I also need the ability to change the topology so that I can [have] flexible ways of getting a healthy score.” Three decisions of the situation's workspace are topology: partner calls (direct within the request, or queued behind the claim), pod headroom (sized to the peak, half as many again, or twice) and partner retries (none, or twice with backoff). Each is suggested from the situation and chosen on the right like any other, and each candidate carries its values in the catalog (the share of calls that fail, a scaling factor, a latency factor), which stand in the formulas through the decision that picks it: the pods, the capacity and the saturation follow the headroom; failed requests, the pods' memory, the lag and the queue follow the calls; the reply time, the calls and the failures follow the retries. The queue's signal and tile exist only with a queue. The remedies name the lever to pull, so a poor score has several ways up: a queue for availability, headroom for capacity and saturation, retries for the partners, or the situation itself. What the Reveal flow draws does not yet change with the topology: the posters' structure is the infographic layer's data, and a queue in the batch's path is a poster of its own to come.

## The health score

The owner, 2026-11-24: “and also need an overall health score for the current configuration and situation.” The head carries a health score out of a hundred on a small gauge, with its band's word (Good from 80, Fair from 60, Poor under), and on hover or focus the parts it is made of. It is arithmetic over the signals, the objective and the configuration, declared as derived values: availability (the budget left, 35 %), capacity (the headroom at peak, 20 %), saturation (what CPU or memory leaves free at p95, 15 %), partners (how far the p95 reply stays under the timeout, 15 %) and fit (a hundred when every choice is the suggested one, fifteen less for each candidate chosen over the suggestion, 15 %). The weights are in the formula, so they are data, and every part has its icon and its words.

## Every level, in sync

The owner, 2026-11-23: “We need to map: situation, configuration, user experience, telemetry, observability. These must all be in sync.” And: “when data flows through, the impact must be reflected on all levels.” The dashboard holds that as data and proves it with a check:

- **Situation → configuration.** The inputs live once, in the stack workspace; the decisions pick candidates from the one catalog. The availability objective is an input of the situation now, and the store decision reads it (99.99 % needs a store that survives a region).
- **Configuration → telemetry.** The catalog of choices declares what each candidate emits (GKE: pods, CPU, memory; Cloud Run: instances, CPU, memory; Cloud SQL: connections; Spanner: sessions; Memorystore: cache hits; a partner API: partner calls and replies; a file drop: files exchanged and replies; the gateways: gateway requests; OpenTelemetry: evidence events). A signal emitted by a decision exists only while the pick emits it, and takes the catalog's words. The telemetry decision carries its sampling step, and every signal's step reads it (`{telemetry-step}`): one point a minute while everything is kept, one every five when traces are sampled.
- **Telemetry → observability.** Availability, the budget, the burn rate and the headroom are formulas over the signals and the objective; the SLO lines on the charts read the same objective.
- **Observability → experience.** Every tile names what it draws by reference, and a tile guarded by a signal is drawn only while the signal exists, so picking Cloud Run swaps the pods tile for instances, and Spanner swaps connections for sessions.
- **A change lights what it reaches.** The owner, 2026-11-24: “each situation on left and configuration on the right must light up (for at least 5 seconds) the telemetry that it impacts when changed so that the user's attention is redirected to the correct level of observability.” Every tile carries, as data, the controls that reach it (`data-ws-impact`, from the same impact graph, an input's name or `choose-<decision>`). When a control on either panel changes, the runtime redraws the page and then lights those tiles for five seconds from the last change, a ring and a glow in the accent, and brings the first into view when it is off screen. The posters of the stack page light the same way. Without the script the page redraws whole and nothing lights.
- **A tile tells its key drivers.** The owner, 2026-11-24: “Likewise, when hovering over a telemetry card, a tool-tip of key drivers should pop up (key situations and configurations).” Every tile receives its drivers from the same graph (`@drivers`: the situation's controls and the configuration's decisions that reach it, the most direct first) and draws them as a tooltip when the title is hovered or the tile has keyboard focus (never from the tile's body, so a figure's own bar stays clear; the owner, 2026-11-24: “a tool tip is blocking my ability to change the settings (flat, spatial, etc.)”), situation chips in the accent and configuration chips in violet, with no script, in both themes.
- **Icons are the guides.** The owner, 2026-11-24: “We need to use icons religously as our guides … I should never see a bunch of text trying to fully communicate a message.” Every control, result, decision, signal, derived value and tile carries its icon in the data (a painted tile, a product mark, one of the app's glyphs), the map draws a row of icons per level, the drivers' tooltip draws icon chips, and every tile and head carries its glyph. And, the owner, 2026-11-24: “When I hover over any of the icons, I should see a popup with high-fidelity information about what that icon indicates.” Every icon on the map opens a popup on hover or keyboard focus: a control's value and purpose, a result's value and formula, a decision's pick with its kind, reason and role (and the suggestion, when the person chose otherwise), a signal's now, p95, mean and peak with what emits it and its formula, a derived value's value and formula, a tile's note; all of it the data's words, themed, with no script. And, the owner, 2026-11-24: “when I click on the icon it should take me directly to its mapped component.” Every icon on the map is a link to the component it maps: a control in the left panel, a choice card in the right, a tile or the health score on the page, a signal or a result to the first tile that draws it. The browser brings it into view and the runtime lights it for five seconds.
- **The map is generated**, never drawn by hand (`scripts/impact.mjs` in the workspace layer): one graph from the declarations, an edge wherever a formula names a value, a signal is emitted by a decision's pick, or a block refers to a value; a signal the configuration does not emit now and a tile not drawn now are left out. **The check holds** that every input reaches a signal and a tile; an input that changed nothing a person sees would be a finding.

## How it is built: data, and three generic pieces added to the engine

Everything in this folder is data under the workspace layer's contracts: a layer file, nine block types, one workspace, one stylesheet. Building the dashboard wrote no code here. What it needed that the engine did not have was added to the engine, once, generic, for every workspace ([the rule](../../docs/contract-driven-spatial.md#a-scene-is-data-building-one-writes-no-code)):

- **A situation taken from another workspace** (`situation: { file }`): that workspace's reads, vars, inputs, math, decisions and signals stand under this one's, which are laid over them by name. The dashboard declares only its range, its capacity math, its signals, its derived values and its tiles; nothing of the stack workspace is copied, and the file is read where it lives each time the page is built.
- **Signals** (`signals`, [scripts/signals.mjs](../workspace-layer/scripts/signals.mjs)): a time series declared as its level (a formula over the situation), its shape (flat, a day's curve peaking at an hour with the peak share the situation says, a growth, a random walk), its noise, its spikes and how high (a formula: the timeout), its floor, its rows (a formula: one per partner) and their names, its span (a formula: the range the person picks) and step, and `when` it exists at all. Every number comes from a generator seeded by the signal's name, so one situation draws one dashboard and the check reads the same words. A signal's statistics stand in every later formula as `{submissions-p95}`, `-now`, `-min`, `-max`, `-mean`, `-sum`, `-change`, `-change-share`.
- **Derived values** (`derived`) after the signals: availability is `100 - {errors-mean}`, the budget, the burn rate and the headroom follow. Every number of the math and the derived values also stands in `@facts/<name>` with its label, unit, digits and words.
- **The chart part** of the block grammar ([scripts/charts.mjs](../workspace-layer/scripts/charts.mjs)): a gauge, a stat, a series, bars, a heatmap, each drawn from the values its block type names, every color a class, every word it says recorded and read back by the check. A plotted chart takes a width about its tile's, so its ticks stay legible in a narrow tile.
- **One control by name** (`@control/<name>`), so a block can draw one input its own way (the range as pills) beside the controls block that draws them all.
- **Signals that follow the configuration** (`emitted-by`): the catalog of choices declares each candidate's signals, a signal emitted by a decision exists only while the pick emits it, and a decision's own values stand in formulas (`{telemetry-step}`).
- **The impact of the situation** (`@impact`, [scripts/impact.mjs](../workspace-layer/scripts/impact.mjs)): what each input reaches at every level, from the declarations, drawn by the map block and held by the check.
- **Another design on the layer**: the layer file names where it is served and reads the workspace layer's block types before its own; the server, the check and the look take a design's root. The contracts, the renderer, the runtime and its hooks stay the workspace layer's.

The signals are a design of what the dashboard would show. The build replaces the generator with the estate's own telemetry under the same contract (a signal's series, hours, rows and statistics), and nothing above it changes: the tiles, the charts, the SLO arithmetic and the words are the same data.

## The signals, from the situation

| Signal | Level | Shape |
|---|---|---|
| Submissions a minute | peak submissions a second × 60 | a day's curve, the peak hour holding the peak share |
| Status reads a minute | peak reads × 60 | a day's curve |
| Partner reply, ms, a row per partner (emitted by the partner interface) | 420 + 2 × batches in flight, capped at 60 % of the timeout; a spike a day, to the timeout | a walk |
| Failed requests, % | 0.02 + batches in flight / 4000; a spike a day, up to 0.2 + timeout / 60 | a walk |
| CPU, % (emitted by the compute) | 12 + 85 × requests / what the pods serve | a day's curve, 30 % between peaks |
| Memory, % (emitted by the compute) | 38 + batches in flight / 40 | a walk |
| Pods (GKE) or instances (Cloud Run) | pods at peak (a pod for every 25 requests a second with a third of headroom, never fewer than two) | a day's curve, half between peaks; instances nearly none between |
| Database connections (Cloud SQL) or Spanner sessions | 7 a pod of a pool of 10 | a day's curve |
| Cache hits, % (Memorystore) | 80 + reads a batch / 12 | a walk |
| Gateway requests a minute (emitted by the gateway) | requests a second × 60 | a day's curve |
| Partner calls a minute (a partner API) or files exchanged an hour (a file drop) | submissions a minute × 1.1; batches a day × peak share | a day's curve |
| Queue depth | batches in flight at peak | a day's curve, a spike every two days |
| Reconciliation lag, s | timeout / 2 + batches in flight / 20; a spike every two days, to twice the timeout | a walk |
| Claims kept, GB | the claims kept, growing by the range's share of the retention | a growth |
| Evidence events an hour (emitted by OpenTelemetry) | events a day × peak share | a day's curve |

The capacity line is what the pods can take a minute with the status reads that come with each batch counted; the range sets every signal's span, the telemetry decision its step, and every series ends at 19:00, an hour past the peak, so “now” is the busy evening.

## What it costs

| Piece | Size |
|---|---|
| The dashboard | 34,563 bytes of JSON; its page 267 KB in Dark, no figures (seventeen signals of up to 600 points each, drawn inline) |
| The catalog's emitted signals, in the workspace layer | 1,915 bytes over ten candidates |
| The ten block types | 14,926 bytes in all |
| The stylesheet | 7,380 bytes |
| Building a page | milliseconds; the check, the dashboard at every extreme of its situation, every range, every objective and every candidate, about 8 s |

Every read is a file the designs already keep; there are no estate reads and no runs. A signal is at most 600 numbers whatever the range, and nothing of a signal is written anywhere.

## What the check holds

The workspace layer's check, with this folder as its root: the layer, the block types and the dashboard to their contracts; every reference, formula, signal and decision at the defaults and at every extreme of every input, every range, every objective and every candidate chosen (41 situations); a signal emitted by a decision names a decision and a signal some candidate emits; every input reaches a signal and a tile; no page or page data in the folder; no inline style or script; the runtime's hooks; every class of the stylesheet drawn and every class drawn styled, in both themes and every situation; every word on the page, the charts' ticks and labels included, one the data declares.

## Next

1. **The owner tries it**: the range, the situation (watch the capacity line, the pods, the cache gauge appear at 3,000 stores), a candidate chosen on the right, the panels collapsed and resized, Dark and Light, and says what is off. Nothing more is built until then (the two-pages rule, [sdlc.md](../../docs/sdlc.md#who-does-what)).
2. **Then the signals from the estate**: a signal declared as a read of retained telemetry under the same contract (series, hours, rows, statistics), with the live verification plan first ([sdlc.md](../../docs/sdlc.md#who-does-what)); the generator stays for a situation nobody has run yet.
3. **Then every operations view is a dashboard**: a case study's, a flight's, a promoted capability's, each its data under the same contract, a block type added only where a view has a kind of tile no type draws yet.
