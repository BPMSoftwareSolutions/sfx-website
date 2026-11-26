# The SRE dashboard (design)

A design, never shipped: an operations dashboard for the settlement platform that is a workspace of the [workspace layer](../workspace-layer/README.md) and nothing else. It takes its situation from the retail case on its stack (the same stores, batches, peak, partners, regions, the same math, the same architecture choices), declares the signals the platform would show as formulas over that situation, derives the SLO arithmetic from the signals, and draws every tile from five chart kinds the engine draws from values. Move a control on the left and every chart follows; the architecture on the right follows the same situation.

On 2026-11-25 the owner handed over a review of the exported report (the Markdown report of this dashboard, read with its screenshots) and asked for the changes it names. This README says what each one did: the business questions now lead; every value says what it rests on; the decision assessment replaced the fit score; the change decision is on the page; and the model's arithmetic was tightened where the review found it loose (the busiest-hour average, the gateway sum, the partner margin, units, pod sizing, delivery and packaging, the window). Nothing here quotes the review as an owner's words; the owner's own earlier words stay as they were written.

The owner, 2026-11-23: “Let's create a separate design for an SRE dashboard that's driven by the situation metrics. We need to master the observability side of things if we're really going to do this right from a real-world perspective.” And, on three Grafana-style boards and a Google Finance page: “The dashboard styling and UX should look and feel very clean like this.”

## Run it

```
node designs/sre-dashboard/scripts/check.mjs                 every check, in seconds, no browser, no estate
node --watch designs/sre-dashboard/scripts/serve.mjs         http://127.0.0.1:4183/designs/sre-dashboard/  (the review; the dashboard under workspaces/)
node designs/sre-dashboard/scripts/look.mjs retail-settlement-sre <out-dir> [--theme light] [--inputs "stores=3000&regions=2&partners=4&range=d7"] [--change protocol=files] [--focus ".sd-tile"]
```

The address serves fixture data on this machine without sign-in. The check, preview and browser walk use the workspace layer with this design’s folder as their root.

## Photographic cards to try

Open the [retail dashboard preview](http://127.0.0.1:4183/designs/sre-dashboard/workspaces/retail-settlement-sre?theme=light). The four business cards follow a store’s sales into a batch, track the settlement deadline, match the partner’s result to the ledger and replay delayed work. A different photograph anchors each lesson. The readings, deadlines, notes and trends come from the dashboard’s selected situation and time window.

Hover or focus a step to read what it means. Select it to open the corresponding control or chart. Each card ends with a question students can answer before revealing the explanation.

The six KPI cards use a shorter format. The reading and its trend stay in view. Open the question to interpret the metric and jump to the chart or business question that puts it in context. For example, compare request availability with submission success, or burn rate with the budget remaining.

The decision assessment opens as a compact overview of the selected products. The gateway, compute runtime and authoritative store have photographic cues. Open a card to inspect the assumptions and thresholds for its current selection. Expand **Design rationale, workload and cost** for the remaining evidence. Each product mark links to its configuration. [Try the decision cards](http://127.0.0.1:4183/designs/sre-dashboard/workspaces/retail-settlement-sre?range=h6&theme=dark#assessment-gateway).

The business cards use the [photographic lesson block](data/blocks/photo-lesson.json). The KPI tiles place a [cover photograph](data/blocks/cover-photo.json) on their headers and use the workspace’s native disclosures below their stats. Their subjects, text alternatives, evidence links and answers are in the [dashboard declaration](data/workspaces/retail-settlement-sre.json). The generated photographs are retained once as card-size AVIF plates in [one external stylesheet](styles/photo-plates.css).

<details>
<summary>Image generation prompts for the decision cards</summary>

The gateway reuses the existing network-ports photograph. The built-in image generator produced the following two photographs, retained at 720 pixels wide as AVIFs in the design’s [photo stylesheet](styles/photo-plates.css).

- **Compute runtime.** A photorealistic macro editorial photograph for a small SRE teaching card about compute runtime. An unbranded brushed silver processor seated in a dark graphite server motherboard, flanked by fine copper heat sink fins, amber practical light skimming metal with a subtle teal reflection. Real machined textures. Landscape composition, the chip and fins extend horizontally through the middle third so a very shallow banner crop will still read. Sharp enough to recognize instantly at thumbnail size. Documentary product photography, no people, labels, writing, logos, diagrams or graphic overlays.
- **Authoritative store.** A photorealistic editorial photograph for a small SRE teaching card about the authoritative record of a transaction. A charcoal fountain pen resting on a warm cream, ruled, open financial ledger, orderly rows of small handwritten entries, softly blurred enough that no words are legible. Dark green clothbound spine, soft daylight across paper fibers. Tight landscape composition, strong horizontal lines, pen nib and open book in middle third so that a shallow banner crop will read. Real documentary still life, restrained warm color, no overlay, no logos or decoration.

</details>

## What it shows

One dashboard, `data/workspaces/retail-settlement-sre.json`, in the workspace layer's shell: the situation in the left panel, the architecture in the right, both resizable and collapsible, the dashboard filling the view between them.

- **The head**: the title, the situation in a line (stores, batches a day, regions, partners, the compute and the store the decisions picked, the hour the range ends at), and the range as pill tabs (6H, 1D, 3D, 1W), a radio group in the page's form.
- **Four business tiles first**, one for each question the retailer asks (see [the business questions](#the-business-questions-come-first)): can a store submit its batch, does an accepted batch finish on time, is the result correct, can operators recover delayed work.
- **Six KPI tiles**, each a number as a finance tile says it, with its change in green or red and a sparkline: request availability (every gateway request, its note saying how much of it is status reads), error budget left (over the window shown, with the share of the compliance period's budget it spent), submissions now over the range, partner reply p95 (its note giving the share of calls that completed before the timeout), headroom at the busiest-hour average against capacity, burn rate (over the window shown). Their tones come from declared bands.
- **The decision assessment** and **the change decision**, each a wide tile of its own, below the figures and the next steps (see [the assessment](#the-decision-assessment-replaced-the-fit-score) and [the change decision](#a-change-and-how-much-it-may-reach)).
- **Submissions a minute** over the range, the soft gradient under the line, the capacity the pods give as a dotted reference; **failed submissions** against the objective's line; **partner calls past the timeout** and **acknowledged, not yet confirmed**, each its own tile.
- **Four gauges**: CPU, memory, then what the store emits (database connections of the pool with Cloud SQL, Spanner sessions with Spanner), then cache hits when the design has a cache, else the queue depth.
- **Partner reply by partner**, a heatmap with a row per partner; **status reads a minute**.
- **Pods by hour** with GKE or **instances by hour** with Cloud Run, **reconciliation lag**, **evidence events an hour**; **gateway requests a minute**, **partner calls a minute** with a partner API or **files exchanged an hour** with a file drop, **claims kept** growing with every batch; and the queue, wide, when the gauges hold the cache.
- **Reveal flow**, a switch at the top. The owner, 2026-11-24: “at the top of the dashboard we need a toggle switch for "Reveal flow" so that it can show how all the configurations and partner interfaces are being used (both 2D and 3D spatial)” and “all the scenarios they're being used in.” On, the page shows one batch through the configuration and the partner interface (the batch poster of the infographic layer, derived by reference with the decisions' picks, as the stack page shows it), the scenarios' one orchestrated Reveal flow in the windows layout, and a tile per scenario with its steps. Each figure is the infographic layer's own page, embedded, with Flat | Spatial, Dark | Light and One at a time | All at once in its own bar. The switch is an input of the situation (on or off, carried by the address), so the report says it too. The owner, 2026-11-24: “the diagrams and spatial representation must cleanly map to the dashboard configuration and situation.” So both figures are bound, not placed: the batch poster's things carry the picks' names and marks and the situation's numbers in their details (stores and batches a day, requests a second at the busiest-hour average, GB kept (decimal) and for how long, partners and the timeout, status reads a second, KB a batch), and the scenarios' Reveal flow is the diagram's own infographic in the studio layout with its nodes bound to the picks and the situation: each node's second line is the pick's short name (GKE, Spanner, Memorystore, File drop), the provider's mark sits as a badge on the node and the partner node takes its interface's glyph (the owner, 2026-11-24: “Use icons religiously for configuration providers/partners”), and the operator and status nodes carry the stores and the reads a batch. Change a control or a choice and both figures redraw with it, Flat and Spatial alike.
- **The map, at the foot**: one row per control of the situation and everything it reaches, as chips: the configuration (the math and the decisions), the telemetry (the signals), the observability (the derived values) and the experience (the tiles), with a line that counts them. A value that changes with the control is drawn plain; a value that only shares something with it is drawn dashed and muted, and its popup says which kind of link it is ([related links](#related-links-on-the-map)).

Dark by default, Light by the switch; every color is a token of `styles/dashboard.css`, set once for each theme.

## The report, and the next steps

The owner, 2026-11-24: “ultimately, I should be able to download a detailed report of the key drives, health, configuration, situation, telemetry, and UX impact so that I can review with the team on suggested next steps for remediation.” The head carries two downloads, HTML (printable) and Markdown (to paste), of the page's own report at the situation as set: the situation, the observability (health and what is derived), the configuration (each pick, whether the person chose it over the suggestion, why it was suggested and, apart, why it is selected, and what does not hold), the decision assessment (the six questions for each pick), the telemetry (each signal now, at p95, mean and busiest value, and what emits it), the key drivers (what each control reaches at every level, a related link written as related), the experience (what each tile answers to), the results with their formulas, and the suggested next steps. Every value in the situation, the observability, the telemetry and the results carries a Basis column. The steps are the workspace's remedies, each a condition over the same data and a sentence with the numbers that decided it (a frozen release when the budget runs low, a shorter timeout or another region when availability suffers, more capacity, bigger pods, a word with the partners, resolving the unsupported assumptions in the decisions, examining status polling when it is nearly every request, chasing late confirmations); the last word, when nothing holds, is to hold the configuration. They also stand on the page, under the KPIs, with their icons. The report is the workspace layer's (`scripts/report.mjs`), built from the same records the page draws, so it cannot say anything the page does not.

## The topology

The owner, 2026-11-24: “I also need the ability to change the topology so that I can [have] flexible ways of getting a healthy score.” Three decisions of the situation's workspace are topology: partner calls (direct within the request, or queued behind the claim), pod headroom (sized to the busiest hour, half as many again, or twice) and partner retries (none, or twice with backoff). Each is suggested from the situation and chosen on the right like any other, and each candidate carries its values in the catalog (the share of calls that fail, a scaling factor, a latency factor), which stand in the formulas through the decision that picks it: the pods, the capacity and the saturation follow the headroom; failed requests, the pods' memory, the lag and the queue follow the calls; the reply time, the calls and the failures follow the retries. The queue's signal and tile exist only with a queue. The remedies name the lever to pull, so a poor score has several ways up: a queue for availability, headroom for capacity and saturation, retries for the partners, or the situation itself. In Retail closing hour, a queued call places a queue and a worker between admission and the partner. Direct calls take the direct handoff.

## Retail closing hour

**The controlling requirement is the [SRE spatial simulation product specification](../simulation-layer/SRE-Spatial-Simulation-Product-Specification.md).** The owner, 2026-11-25: “If I say the situation is a hundred stores, I need to see a hundred stores in the 3D spatial, not one store pretending to be a hundred.” Every store, settlement partner, region and service replica the situation declares stands as its own selectable 3D object, and every active batch and attempt as its own token where it waits or executes. The world's populations are the run's populations: a set equality per kind, with no representative object, sample, cap or aggregate stand-in at any distance, and no slider range or graphics budget limiting a count. It is complete only in the application, through the dashboard's own navigation, and only against the specification's acceptance cases AC01 to AC24. A design page may help build it and never counts as done.

Turn on **Reveal flow** in the Learning Studio SRE dashboard. The figure opens in Spatial and plays the simulated closing day, its clock saying the simulated time of day (Play and Speed move it; playing faster changes only how fast it moves, never what the run says). Select an object in the scene, or type a store's name (S-066) or a batch's identity (S-066·2, S-066 2 or S-066-2) into **Find a store or batch**, to inspect its state and evidence: the camera frames it once among its neighbors and stays yours, and **Follow** on its card keeps it framed as the run moves it. The arrow keys step to the nearest object, member or batch that way. Flat shows the same route and values as a diagram; it supplements the world and never replaces its entities.

What stands, all of it from the run of `retail-closing-day` at the dashboard's situation (the workspace's `simulation`: its params from the situation, and its words, such as whether a service unit is a pod or an instance, from the decisions):

- **A storefront for every store**, in blocks of a hundred that fill square shells, so a store's place depends only on its number and adding stores moves none. It has no roof or awning, so its work shows: every transaction it recorded since its last batch stands on its floor as its own slip, and its next batch carries them away. Its state is a light along its back wall, in its latest batch's state; its card says how many transactions wait and since when, and lists every batch it sent today with its state. A slip's card names the transaction and when it was recorded.
- **A boundary for every region** with **a unit for every service unit** the run stands in it, each in its own state (starting, ready, busy, draining) and with the requests it holds.
- **A clearing house for every settlement partner**, its own waiting work piled in front of it.
- **A token for every batch** where it stands: being admitted, waiting to be dispatched (only with queued calls), in a file (only with file drop), waiting for the partner's reply, acknowledged and awaiting confirmation, confirmed and awaiting reconciliation, reconciled. A batch's card gives its store, region and partner, its state now and since when, where it stands and with how many, when it was sent, every attempt with its outcome (a timeout says the partner may still do the work) and what happened to it, entry by entry. A dot moves for every batch entering the gate, the partner and the ledger.

**Every situation element stands and reads in the world.** Each of the situation's inputs stands as its own object (the counter, the clock, the kiosk, the reel, the gate, the payload, the deadline, the interface, the archive) or as the members that stand in its place (stores, regions, units, partners, batches, transactions), and a plaque over it prints its name and its value as the dashboard words it (“Status inquiries · 84 per batch · 16.7 peak reads/s”). The mapping is the infographic's JSON (each thing's `spatial.plaque`, each world member's `stands`), and `test/contracts/simulation-world.test.js` holds every input to it.

**Transactions a store records a day** is a situation input (600 by default; no cap). Each batch carries its store's transactions since its previous batch, so admission and the partner take longer in proportion: 20 % of a batch's work is fixed and the rest grows with what it carries, calibrated at 600 a day, where every measured number stands as it was. The dashboard follows the same factor: at 6,000 a day the partner's p95 reply rises from 0.7 s to about 6 s and the health score from 79 to 75; at 30,000 the reply reaches its cap, timeouts rise and the score falls to 56. The world shows it as growing piles of slips in every store, busier units and more batches waiting at the partner.

The counts have no cap. Stores, batches, regions, partners and the fewest units are typed into a number field; the range beside each reaches only as far as is convenient. The world, the controls and `scripts/learning/walk-sre-world.mjs` (which finds every population's first and last member and not one past, at 100, 682 and 10,000 stores) hold it.

Not yet, in the specification's order: the dashboard's charts, the report and the coach read the workspace's own signal generator, not this run (step 4); Reveal follows no batch of the run yet, so Flat still traces the route a batch takes (steps 3 and 4); the coach's spatial actions, persistence, measured scale and the full walkthrough (steps 5 to 7).

| Part of the world | What the learner can inspect |
| --- | --- |
| Closing stores | One storefront for every store the situation counts (S-001 to S-682 at the reference situation), in illustrative placement: each its own identity, place, state and batches. A clerk and checkout prepare batches, a clock gives the busiest-hour share, and a separate kiosk reads existing batch status. |
| Admission and work | One pod for every service replica the run keeps in each region, each with its own state (starting, ready, busy, draining). Every batch the run has admitted waits or executes as its own token in its state's place, and a queue stands only when calls are queued. The payload caliper gives the batch size; the deadline dial the timeout. |
| Clearing and evidence | One clearing house for every settlement partner, each with its own assigned work. The API path distinguishes acknowledgment from final confirmation. File exchange has a deposit tray and a pickup step. The archive shows retention and projected payload volume. The observation reel gives the selected lookback. |

The models are catalog entries. Another world can reuse the storefront, checkout, clock, kiosk or archive by its object ID, place it with `at`, and place independently selectable objects inside it with `on`. Each model declares its geometry, materials and moving joints once, and a population draws every member from that one declaration by instancing that keeps each member's identity and picking. [Shared object catalog](../../src/content/retail-closing-objects.json)

The figure binds each control to the dashboard's own inputs, decisions and calculated values, and its populations and work to the run of the [simulation model](../simulation-layer/README.md) at the dashboard's situation: the same run the dashboard's charts, the report and the coach read. In the app, the workspace's `simulation` names the model's measure for each signal the run supplies (`signals`: submissions, reads, failures, partner calls and timeouts, the partner reply, the queue, the units, the oldest unresolved batch, late batches, the lag and files), so those signals are the run's on their own grids, the partner reply's p95 is the p95 of every reply the run recorded in the window, and the health score, the remedies, the report and the coach are worked from them. CPU, memory and what else the run does not model stay the situation's formulas, and an icon's popup says which (2026-11-26). A larger situation stands more objects, one for each entity. Viewing, orbiting, selecting or scrubbing never admits an estate run or calls a model. [World declaration](../infographic-layer/data/infographics/retail-closing-hour.json) · [Workspace bindings](data/workspaces/retail-settlement-sre.json)

## The health score

The owner, 2026-11-24: “and also need an overall health score for the current configuration and situation.” The head carries a health score out of a hundred on a small gauge, with its band's word (Good from 80, Fair from 60, Poor under), and on hover or focus the parts it is made of. It is arithmetic over the signals, the objective and the configuration, declared as derived values: availability (the budget left, 35), capacity (the headroom at the busiest-hour average, 20), saturation (what CPU or memory leaves free at p95, 15) and partners (the p95 timeout margin, 15). The weights are math entries of the workspace, each a named engineering judgment with its icon and its words, and the score is their weighted mean.

**Fit is no longer part of it.** The score used to carry a fifth part: a hundred when every choice was the suggested one, fifteen less for each choice that differed. The arithmetic was right and the reading was wrong. A company may have a sound reason for every override (a platform team it already has, a contract, a migration under way), so agreeing with a suggestion says nothing about whether the system is healthy. The part is gone, and so is the remedy that said to return to the suggested architecture. What replaced it holds each choice to its own assumptions ([the decision assessment](#the-decision-assessment-replaced-the-fit-score)), and the remedy now says to resolve the assumptions that do not hold.

**The partners part is a margin, not a success rate.** It is one less the p95 reply over the timeout: how far the slowest ordinary replies stay under the limit. The share of calls that completed before the timeout is a different number, measured by its own signal (partner calls past the timeout) and drawn by its own tile, and the tile's note says which is which. The review found the old "98 %" was the margin read as a success rate.

## The business questions come first

The review's point: the report described availability in terms of requests, and the scenario is about settlement. The top of the dashboard now asks four questions the retailer would ask, each a tile with its evidence in its note:

| Question | What answers it |
|---|---|
| Can a store submit its batch? | Submission success: eligible submission attempts that succeed over the window (well-formed batches from enrolled stores; a batch refused as invalid is not an attempt), against the objective. |
| Does an accepted batch finish on time? | The share confirmed by the partner and reconciled in the ledger within the reconciliation deadline (four hours), not only acknowledged. Its change line says how many batches are acknowledged and not yet confirmed. |
| Is the result correct? | Confirmations missing at the deadline, a day; duplicate postings and unexplained differences in the note. The design asserts there are none of the last two, so any point above zero is an incident. |
| Can operators recover delayed work? | The oldest unresolved batch, with the replays' success and the minutes to replay what is in flight in the note. |

**The objective is held to eligible submissions.** The availability objective the situation sets is now the success of eligible submissions. Request availability (every gateway request) is still shown, apart, and its note says what it counts: most of it is status reads, so it can hold while submissions fail. The review's example is 100 submissions with 84 reads each and five failed submissions: counting everything gives 99.941 %, and 5 % of the batches failed. Failed submissions and failed status reads are separate signals, so each population is named.

**An acknowledgment is not a confirmation.** The partner interface now declares how long it takes from acknowledgment (or receipt, for a file drop) to confirmation, in the catalog, and the dashboard carries it as a signal and a tile: batches acknowledged and not yet confirmed. The late batches, the oldest unresolved batch and the on-time share are derived from the same delay.

## Every value says its basis

The review asked the experience to tell three things apart, so every input, derived value, signal and decision says which it is, as data:

- **Calculated**: a result. It follows from its formula and the values it names.
- **Modeling assumption**: taken as given by the model, not measured here. Measure it to replace it. A signal is an assumption unless it says otherwise (the generator stands in for telemetry); so are the pod rate, the containment time and the confirmation delay.
- **Engineering judgment**: a choice someone makes and defends. The weights of the health score, the pod floor and target utilization, the detection time, the stage's budget, the objective, the timeout and the lookback window are judgments; a decision's selection is one too, and the assessment states its reasons and what would reopen it.

The basis shows as a small icon and a popup (hover or keyboard focus, themed, no script) on the tile heads, the controls, the map's icons, the assessment and the change decision, and the report has a Basis column. A tile's popup lists the bases of the values it draws, each with its own label, so one tile can say it rests on a calculation and two assumptions. An input says its basis only when the data declares one; the policy gives no default for inputs, so none is made up.

## Scaling is configuration

The owner, 2026-11-26: “The architecture/configuration does not have the ability to control scale-up/scale-down as it relates to drivers that determine health. For instance, when I ask the SRE coach to propose a way to reach 90% health, the coeach will propose, but I don't have a way to validate the proposition by simply configuring the architecture according to the proposal.”

What was missing, measured at the reach-90 situation (682 stores, 3 batches, 35 % peak, 84 reads): the one control that moved Health was the fewest pods, in the situation panel, so the only way to 90 was ten pods idling at 7 %. Memory had no pod in its formula, so saturation stayed near 60 whatever ran. Pod headroom multiplied a need the floor already covered, so all three of its choices scored the same. The pods tile and the parts of Health read different pod counts. And the ceiling, the target, the pod's size, its concurrency and the queue's workers were constants, or not there at all.

Now the card of what scales carries its settings, on the right, in its product's words:

| Setting | On GKE | On Cloud Run | Default | What it moves |
|---|---|---|---|---|
| The fewest | Fewest pods | Fewest instances | 2 | how far the autoscaler scales in: the replicas off-peak, compute a day |
| The most | Most pods | Most instances | 10 | how far it scales out: past it the work overflows and fails (submissions past what the pods serve), CPU runs hot, headroom goes |
| The target | Scale out at CPU | Scale out at | 77 % busy | the share it holds the pods to: lower keeps headroom and CPU down, at more pods |
| The size | Pod size | Instance size | 1 vCPU · 2 GiB | what a pod serves (25 requests a second a vCPU) and the memory it holds: CPU and memory both |
| Concurrency | Requests a pod holds at once | Requests an instance holds at once | 80 | the pods the held requests need (a direct partner call holds its batch until the reply), memory |
| Workers | Workers calling the partner (on Queued partner calls) | | 8 | how fast the queue drains: queue depth, reconciliation lag |

Each setting with a suggestion that follows the situation says it under its field: the fewest (two a region), the most (twice what the busiest hour needs) and the workers (half again what the busiest hour keeps busy). Each icon opens a popup with what the product does with the setting and its basis. A map link to a setting lands on it and lights it.

**The model follows the settings point by point.** The replicas are a signal combined from the submissions and the status reads: at each point, the work over what a replica serves at the target, and the held requests over what it holds at the target, the more of the two, held between the fewest and the most. So the pods by hour scale out into the busiest hour and back in after. CPU, memory and the overflow are combined from the replicas at each point. Memory is the service at rest (760 MiB, an assumption) and the requests each pod holds (four times its batch, an assumption), over the pod's memory: more pods share the held requests, and a larger pod holds the same in less of itself. Failed submissions are the calls' failures plus the overflow. The pods at the busiest hour, which the capacity and the headroom read, are the same formula at the busiest-hour average. Compute a day is the replicas' mean times 24 times the vCPU of each, the configuration's cost in structure, never a price.

**The remedies name the setting to change.** The most holds the pods back: raise it to the suggestion. The fewest is above the most. Headroom is low: scale out sooner. CPU or memory leaves little: the setting for whichever runs hotter (more pods do not lower memory; a larger pod does). The workers fall behind. And the fewest runs far above what the busiest hour needs: lower it and let the autoscaler scale out when the load comes. The two availability remedies that blamed the timeout and the direct calls now hold only while the pods are not short.

**The coach proposes settings, and the engine checks them.** Every setting is an engineering control in [the coach's levers](../sre-coach/data/coach.json), so a proposal names them as it names a decision, the leverage tells the coach what each does alone, and a proposal's experiment is the dashboard's own address. At the reach-90 situation, by the coach's evaluator (`node designs/sre-coach/scripts/evaluate.mjs <proposal.json> --scenario "stores=682&batches=3&peak=35&reads=84&range=h6"`), on this design's generated signals (the app reads the run, so its numbers differ):

| Proposal | Health | Compute a day |
|---|---|---|
| As configured | 77 | 48 vCPU-hours |
| Fewest pods 10, the old way up | 84 | 240 vCPU-hours |
| Pod size 2 vCPU · 4 GiB | 84 | 96 vCPU-hours |
| Pod size 2 vCPU · 4 GiB and queued partner calls | 91, the goal reached | 96 vCPU-hours |

Try it, with the server running (`node --watch designs/sre-dashboard/scripts/serve.mjs`):

- The reach-90 situation as configured: http://127.0.0.1:4183/designs/sre-dashboard/workspaces/retail-settlement-sre?stores=682&batches=3&peak=35&reads=84&range=h6
- The proposal that reaches 90, set on the compute and partner-calls cards: http://127.0.0.1:4183/designs/sre-dashboard/workspaces/retail-settlement-sre?stores=682&batches=3&peak=35&reads=84&range=h6&pod-size=two&choose-calls=queued-calls
- The ceiling holding the pods back (5,000 stores, at most 10 pods), then raised to 40: http://127.0.0.1:4183/designs/sre-dashboard/workspaces/retail-settlement-sre?stores=5000&batches=6&peak=60&range=h24&choose-compute=gke and the same with `&pod-max=40`
- Queued calls with two workers: http://127.0.0.1:4183/designs/sre-dashboard/workspaces/retail-settlement-sre?stores=5000&batches=6&peak=60&range=h24&choose-calls=queued-calls&workers=2&pod-max=40

**How it is data.** A candidate of the catalog declares the settings it offers (`settings`, beside the `signals` it emits), each in its product's words. The workspace holds each setting's value as an input of the same name, placed inline (`placement: inline`), so the situation panel does not draw it. The choices block draws a pick's settings on its card with their fields, in the same form as every other control. A setting a pick offers that the workspace holds no input for is a finding. The stack's Pod headroom keeps its three choices and stopped saying 77 %.

**What the build adds.** The engine is the app's (`src/lib/workspace`), so this design changes data only, and three things wait for the build:

1. A setting is configuration. An input a pick's settings name counts as configuration in the impact, as a signal a pick emits follows the configuration: violet chips among the key drivers, the configuration level of the map and the report's configuration section, and it exists only while the pick offers it. Here the settings still read as situation in the drivers, the map and the report.
2. The run takes the settings. The simulation's params bind the fewest (`floor`), a ceiling the model does not have yet, the rate from the size (`unit-rate`), the target (`unit-target`), the concurrency (`unit-slots`) and the workers (`dispatchers`); and the capacity and CPU parts of Health read the run's units.
3. The coach's state grows from 22.9 KB to 32.5 KB with the new levers and values (the context budget was already open).
4. Each value's words are formatted once. The impact formats a value's popup words again for every input that reaches it, so five more inputs and the values they reach took a render from about 83 ms to about 145 ms (records only, a week's range, measured against HEAD's copy on 2026-11-26) and the design check from about 33 s to about 68 s. Formatting each value once, whatever reaches it, removes the growth.

## The window and the compliance period

The review asked for the window to be explicit. Two periods are now kept apart and named wherever the objective is:

- **The window** is the lookback the range pills set (6 hours to a week). The budget left, the burn rate and the availability are over the window, and their notes say how many hours it is.
- **The compliance period** is what the objective is promised over, 28 days, a judgment of the workspace. A tile says how much of the whole period's error budget the window spent: the burn over the window times its hours, over the period's hours. A burn of 1.00 spends the period's budget in exactly that period.

## The decision assessment replaced the fit score

For every decision, the dashboard holds the pick to six questions the review listed, each answered in words from the catalog's data and the situation's numbers:

1. **Requirement and evidence**: the behavior it must provide here, and the evidence that it does.
2. **Workload envelope**: what it is qualified for, with the situation's numbers in the sentence.
3. **Operability**: what running it asks of this company (ownership, skills, recovery).
4. **Cost**: what is billed and what it costs the team, in structure and never prices.
5. **Why it is selected**: the company's own reason. It is kept apart from **why it was suggested**, which is the situation's rule and its numbers. Before, one line served both, so the GKE row held the reason for a request-scaled runtime and the direct-store row held the reason for a cache.
6. **Reconsider when**: measurable thresholds that would reopen the choice.

Between them stand the **assumptions** the selection rests on. Each holds while its formula holds in the situation, and says "Not verified: it needs evidence" when nothing in the model can check it. A threshold is reached or not reached by its own formula. The assumptions that fail and the thresholds reached are counted as the assumptions that do not hold, which feed the remedy: "Resolve the unsupported assumptions in these decisions."

The overview flags missing evidence even at the defaults. Cloud Run needs a cold-start measurement at closing. A failed assumption or reached threshold takes priority and marks the choice **Reconsider**. Its open assessment lists each condition and its state. A decision counts as chosen only when the person's pick differs from the suggestion: the old "Helm (chosen over Helm)" is gone.

## A change, and how much it may reach

The review's connection to the safe-change story is one proposed change, a fix for a vulnerable dependency in the settlement service, and the questions the system must answer before it goes out. The page carries them as one tile, with the bound beside them:

**Q + λτ ≤ B.** Q is the exposed, unresolved work (the cohort's share of the batches acknowledged and not yet confirmed now). λ is the cohort's arrival rate. τ is the detection time plus the containment time. B is the first stage's budget, in batches. The tile shows the room left, B − (Q + λτ), and every term with its basis.

- **λ is read at the busiest minute**, not at the hour's average, and the tile says it is still modeled, not measured. The same bound with the hour's average is shown beside it, labeled smaller and not a bound, since an hour's average hides the bursts at closing. The bound supports expanding a rollout only once the closing burst, the containment interval and the cohort's isolation are measured, and the first of the six step lines says exactly that.
- **How much goes first** is a decision of its own (one store in twenty, a quarter of the stores, or every store), suggested from the batches a day and assessed like the others. The cohort's share multiplies Q and λ.
- **The five questions** stand beside the bound: what behavior the change could affect, what must remain true (an acknowledgment is never taken for a confirmation, a retry never posts twice, accepted work stays recoverable), what evidence qualifies the candidate, how much exposure is permitted first, and what causes expansion, a hold or recovery. Reverting a release does not undo ledger writes already committed, and the tile says so.

## Related links on the map

The review noticed that the export said status reads affect the "Claims kept" tile although the retained-payload formula has no read count. The link was real but not a value one: both signals share the telemetry's sampling step. The impact map now tells four kinds of link apart. One changes the value (a formula names it, a block draws it). The other three are related only: it **shares the sampling step**, **the configuration decides that it exists**, or **it decides whether the thing is drawn**. A value reached by a changing link is drawn as before; a value reached only by a related link is drawn dashed and muted, its popup says which kind, and the report writes it as related. Everything that was reached before is still reached, so the lights and the drivers' tooltip follow as they did.

## Every level, in sync

The owner, 2026-11-23: “We need to map: situation, configuration, user experience, telemetry, observability. These must all be in sync.” And: “when data flows through, the impact must be reflected on all levels.” The dashboard holds that as data and proves it with a check:

- **Situation → configuration.** The inputs live once, in the stack workspace; the decisions pick candidates from the one catalog. The availability objective is an input of the situation now, and the store decision reads it (99.99 % needs a store that survives a region).
- **Configuration → telemetry.** The catalog of choices declares what each candidate emits (GKE: pods, CPU, memory; Cloud Run: instances, CPU, memory; Cloud SQL: connections; Spanner: sessions; Memorystore: cache hits; a partner API: partner calls and replies; a file drop: files exchanged and replies; the gateways: gateway requests; OpenTelemetry: evidence events). A signal emitted by a decision exists only while the pick emits it, and takes the catalog's words. The telemetry decision carries its sampling step, and every signal's step reads it (`{telemetry-step}`): one point a minute while everything is kept, one every five when traces are sampled.
- **Telemetry → observability.** Submission success, availability, the budget, the burn rate and the headroom are formulas over the signals and the objective; the SLO lines on the charts read the same objective.
- **Observability → experience.** Every tile names what it draws by reference, and a tile guarded by a signal is drawn only while the signal exists, so picking Cloud Run swaps the pods tile for instances, and Spanner swaps connections for sessions.
- **A change lights what it reaches.** The owner, 2026-11-24: “each situation on left and configuration on the right must light up (for at least 5 seconds) the telemetry that it impacts when changed so that the user's attention is redirected to the correct level of observability.” Every tile carries, as data, the controls that reach it (`data-ws-impact`, from the same impact graph, an input's name or `choose-<decision>`). When a control on either panel changes, the runtime redraws the page and then lights those tiles for five seconds from the last change, a ring and a glow in the accent, and brings the first into view when it is off screen. The posters of the stack page light the same way. Without the script the page redraws whole and nothing lights.
- **A tile tells its key drivers.** The owner, 2026-11-24: “Likewise, when hovering over a telemetry card, a tool-tip of key drivers should pop up (key situations and configurations).” Every tile receives its drivers from the same graph (`@drivers`: the situation's controls and the configuration's decisions that reach it, the most direct first) and draws them as a tooltip when the title is hovered or the tile has keyboard focus (never from the tile's body, so a figure's own bar stays clear; the owner, 2026-11-24: “a tool tip is blocking my ability to change the settings (flat, spatial, etc.)”), situation chips in the accent and configuration chips in violet, with no script, in both themes.
- **Icons are the guides.** The owner, 2026-11-24: “We need to use icons religously as our guides … I should never see a bunch of text trying to fully communicate a message.” Every control, result, decision, signal, derived value and tile carries its icon in the data (a painted tile, a product mark, one of the app's glyphs), the map draws a row of icons per level, the drivers' tooltip draws icon chips, and every tile and head carries its glyph. And, the owner, 2026-11-24: “When I hover over any of the icons, I should see a popup with high-fidelity information about what that icon indicates.” Every icon on the map opens a popup on hover or keyboard focus: a control's value and purpose, a result's value and formula, a decision's pick with its kind, role and, apart, why it was suggested and why it is selected (and the suggestion, when the person chose otherwise), a signal's now, p95, mean and peak with what emits it and its formula, a derived value's value and formula, a tile's note; all of it the data's words, themed, with no script. And, the owner, 2026-11-24: “when I click on the icon it should take me directly to its mapped component.” Every icon on the map is a link to the component it maps: a control in the left panel, a choice card in the right, a tile or the health score on the page, a signal or a result to the first tile that draws it. The browser brings it into view and the runtime lights it for five seconds.
- **The map is generated**, never drawn by hand (`scripts/impact.mjs` in the workspace layer): one graph from the declarations, an edge wherever a formula names a value, a signal is emitted by a decision's pick, or a block refers to a value, each edge of a kind (it changes the value, or it is related only); a signal the configuration does not emit now and a tile not drawn now are left out. **The check holds** that every input reaches a signal and a tile; an input that changed nothing a person sees would be a finding.

## How it is built: data, and three generic pieces added to the engine

Everything in this folder is data under the workspace layer's contracts: a layer file, sixteen block types, one workspace, one stylesheet. Building the dashboard wrote no code here. What it needed that the engine did not have was added to the engine, once, generic, for every workspace ([the rule](../../docs/contract-driven-spatial.md#a-scene-is-data-building-one-writes-no-code)):

- **A situation taken from another workspace** (`situation: { file }`): that workspace's reads, vars, inputs, math, decisions and signals stand under this one's, which are laid over them by name. The dashboard declares only its range, its capacity math, its signals, its derived values and its tiles; nothing of the stack workspace is copied, and the file is read where it lives each time the page is built.
- **Signals** (`signals`, [scripts/signals.mjs](../workspace-layer/scripts/signals.mjs)): a time series declared as its level (a formula over the situation), its shape (flat, a day's curve peaking at an hour with the peak share the situation says, a growth, a random walk), its noise, its spikes and how high (a formula: the timeout), its floor, its rows (a formula: one per partner) and their names, its span (a formula: the range the person picks) and step, and `when` it exists at all. Every number comes from a generator seeded by the signal's name, so one situation draws one dashboard and the check reads the same words. A signal's statistics stand in every later formula as `{submissions-p95}`, `-now`, `-min`, `-max`, `-mean`, `-sum`, `-change`, `-change-share`.
- **Derived values** (`derived`) after the signals: submission success is `100 - 100 * {failed-submissions-sum} / (60 * {submissions-sum})` (the failures as an hourly rate over the submissions as a rate, point by point), request availability is the same over every gateway request, and the budget, the burn rate and the headroom follow. Every number of the math and the derived values also stands in `@facts/<name>` with its label, unit, digits, basis and words.
- **The chart part** of the block grammar ([scripts/charts.mjs](../workspace-layer/scripts/charts.mjs)): a gauge, a stat, a series, bars, a heatmap, each drawn from the values its block type names, every color a class, every word it says recorded and read back by the check. A plotted chart takes a width about its tile's, so its ticks stay legible in a narrow tile.
- **One control by name** (`@control/<name>`), so a block can draw one input its own way (the range as pills) beside the controls block that draws them all.
- **Signals that follow the configuration** (`emitted-by`): the catalog of choices declares each candidate's signals, a signal emitted by a decision exists only while the pick emits it, and a decision's own values stand in formulas (`{telemetry-step}`).
- **The impact of the situation** (`@impact`, [scripts/impact.mjs](../workspace-layer/scripts/impact.mjs)): what each input reaches at every level, from the declarations, drawn by the map block and held by the check.
- **A basis on every value, signals combined point by point, a decision assessment, and typed impact edges** (added for the review of 2026-11-25; the [workspace layer's README](../workspace-layer/README.md#what-the-review-of-2026-11-25-added-four-generic-pieces) says what each is). The dashboard declares its gateway as the sum of its submissions and its reads, its failed requests as the sum of two hourly rates, and the assessment of each decision in data; no tile computes anything.
- **Another design on the layer**: the layer file names where it is served and reads the workspace layer's block types before its own; the server, the check and the look take a design's root. The contracts, the renderer, the runtime and its hooks stay the workspace layer's.

The signals are a design of what the dashboard would show. The build replaces the generator with the estate's own telemetry under the same contract (a signal's series, hours, rows and statistics), and nothing above it changes: the tiles, the charts, the SLO arithmetic and the words are the same data.

## The signals, from the situation

| Signal | Level | Shape |
|---|---|---|
| Submissions a minute | busiest-hour average submissions a second × 60 | a day's curve, the busiest hour holding the share the situation says |
| Status reads a minute | busiest-hour average reads × 60 | a day's curve |
| Replicas | at each point, the work over what a replica serves at the target, or the held requests over what it holds at the target, the more of the two, held between the fewest and the most | follows its sources |
| Partner reply, ms, a row per partner (emitted by the partner interface) | 420 + 2 × batches in flight, capped at 60 % of the timeout; a spike a day, to the timeout | a walk |
| Failed submissions from the calls, % | 0.02 + batches in flight / 4000; a spike a day, up to 0.2 + timeout / 60 | a walk |
| Submissions past what the pods serve, % | at each point, the work beyond what the replicas then running serve | follows its sources |
| Failed submissions, % | those from the calls plus those past what the pods serve, point by point | follows its sources |
| Failed status reads, % | 0.002, assumed small and steady | a walk |
| Failed submissions, as an hourly rate | submissions a minute × the failed share × 60 / 100 (combined point by point) | follows its sources |
| Failed status reads, as an hourly rate | status reads a minute × the failed share × 60 / 100 (combined point by point) | follows its sources |
| CPU, % (emitted by the compute) | at each point, 12 + 85 × the work / what the replicas then running serve | follows its sources |
| Memory, % (emitted by the compute) | at each point, (760 MiB at rest + the requests a replica holds × four times a batch) / the pod's memory | follows its sources |
| Pods (GKE) or instances (Cloud Run) | the replicas | follows its sources: the floor between closings, scaled out into the busiest hour |
| Database connections (Cloud SQL) or Spanner sessions | 7 a pod of a pool of 10 | a day's curve |
| Cache hits, % (Memorystore) | 80 + reads a batch / 12 | a walk |
| Gateway requests a minute (emitted by the gateway) | submissions + status reads, point by point | follows its sources |
| Failed requests, as an hourly rate | failed submissions + failed status reads, point by point | follows its sources |
| Partner calls a minute (a partner API) or files exchanged an hour (a file drop) | submissions a minute × 1.1; batches a day × peak share | a day's curve |
| Partner calls past the timeout, % (emitted by the partner interface) | 0.02 + batches in flight / 1000; a spike a day, to at most 5 | a walk |
| Acknowledged, not yet confirmed (emitted by the partner interface) | busiest-hour average submissions × the interface's confirmation delay | a day's curve |
| Batches past the deadline, % | the timeouts' mean × the share no retry or queue recovers, over four | a walk |
| Duplicate postings, unexplained differences | zero: the design asserts none | flat |
| Oldest unresolved batch, min | (confirmation delay + reconciliation lag p95) / 60; a spike when a partner stalls | a walk |
| Replays that fail, % | as likely as a first call's timeout | a walk |
| Queue depth | batches in flight at the busiest-hour average, and half of what piles up when the workers fall behind | a day's curve, a spike every two days |
| Reconciliation lag, s | timeout / 2 + batches in flight / 20, and the wait behind a queue the workers fall behind on; a spike every two days, to twice the timeout | a walk |
| Claims kept, GB | the claims kept, growing by the range's share of the retention | a growth |
| Evidence events an hour (emitted by OpenTelemetry) | events a day × peak share | a day's curve |

The capacity line is what the pods can take a minute with the status reads that come with each batch counted; the range sets every signal's span, the telemetry decision its step, and every series ends at 19:00, an hour past the busiest, so “now” is the busy evening. Gateway requests are the point-by-point sum of submissions and status reads, so the three always agree (in the review's report they did not: 744 status reads and 9.1 submissions a minute against 735 gateway requests, where the sum is 753.1). The retained claims are in decimal units: the kilobytes of a batch times the batches kept, over 1,000,000 for gigabytes, where the old formula divided by 1,048,576 and called the result GB.

**Pod sizing says what it assumes.** A vCPU serves 25 requests a second (an assumption: a load test at the busiest minute would replace it), so a pod serves that times its size's vCPU. The autoscaler holds the pods to the share they scale out at (77 % by default), never fewer than the fewest (two, so one can fail or roll out while the other serves) and never more than the most; all three are settings on the compute card, each a judgment ([scaling is configuration](#scaling-is-configuration)). The pods the work needs, the pods the held requests need, the pods drawn, the pods the most holds back and the pods' utilization at the busiest-hour average are values, each with its formula; at the review's situation the floor sets the count, and the utilization says how far under the target that leaves it.

**"Peak" is gone from the words.** Dividing an hour's volume by 3,600 gives an average, so the rate is labeled the busiest-hour average request rate (and its siblings, submissions and status reads, say the same). Synchronized closings, retries or shorter bursts could need much more, and the remedies that cite the busiest minute say so. **Status reads' share of the modeled requests** is a named value now (95.2 % at the defaults, 98.8 % at the review's situation), and when it reaches 95 % a remedy says to examine status polling before scaling for it: why that many reads a batch, what each costs, and what freshness the stores need.

**Delivery and packaging are two decisions.** Cloud Deploy (promotion through stages, with approval) and Helm (a chart for a cluster) were offered as alternatives in one release decision, and they are not: Cloud Deploy renders a release through Skaffold with Helm or plain manifests. Delivery now picks between Cloud Deploy and deploying from the build; packaging picks between Helm (suggested for a cluster) and plain manifests (suggested for Cloud Run). The assessment says the packaging holds only where its assumption does: a chart renders Kubernetes objects, so Helm is flagged on Cloud Run.

## What it costs

| Piece | Size |
|---|---|
| The dashboard | 115 KB of JSON (115,471 bytes), measured 2026-11-26: thirty-two signals of up to 600 points each, drawn inline, twenty-four derived values, the decision assessment, the change decision and the six scaling settings as data (the settings, their math, signals and remedies added 13 KB); the page at the defaults, in Dark, 1.1 MB (1,143,466 bytes), built in about 0.3 s |
| The catalog of choices, in the workspace layer | 19 KB over twenty-nine candidates, with the signals each emits and the settings GKE, Cloud Run and queued calls offer |
| The sixteen block types | 85 KB in all, the impact map the largest at 48 KB |
| The stylesheet | 20 KB |
| Building a page | about 0.3 s; the check, the dashboard at every extreme of its situation, every range, every objective and every candidate (71 situations, twelve more for the settings), about 68 s |

Every read is a file the designs already keep; there are no estate reads and no runs. A signal is at most 600 numbers whatever the range, and nothing of a signal is written anywhere. A combined signal costs a loop over its source's points and stores nothing more than any other signal; the basis, the assessment and the related links add words to the records and no reads.

## What the check holds

The workspace layer's check, with this folder as its root: the layer, the block types and the dashboard to their contracts; every reference, formula, signal and decision at the defaults and at every extreme of every input, every range, every objective and every candidate chosen (55 situations); a signal emitted by a decision names a decision and a signal some candidate emits; every input reaches a signal and a tile; every assessment names a candidate of its decision; no page or page data in the folder; no inline style or script; the runtime's hooks; every class of the stylesheet drawn and every class drawn styled, in both themes and every situation; every word on the page, the charts' ticks and labels included, one the data declares.

## Next

1. **The owner tries it**: the range, the situation (watch the capacity line, the pods, the cache gauge appear at 3,000 stores), a candidate chosen on the right, the compute card's settings ([scaling is configuration](#scaling-is-configuration): the links there open each case), the panels collapsed and resized, Dark and Light, and says what is off. Nothing more is built until then (the two-pages rule, [sdlc.md](../../docs/sdlc.md#who-does-what)).
2. **Then the signals from the estate**: a signal declared as a read of retained telemetry under the same contract (series, hours, rows, statistics), with the live verification plan first ([sdlc.md](../../docs/sdlc.md#who-does-what)); the generator stays for a situation nobody has run yet.
3. **Then every operations view is a dashboard**: a case study's, a flight's, a promoted capability's, each its data under the same contract, a block type added only where a view has a kind of tile no type draws yet.
