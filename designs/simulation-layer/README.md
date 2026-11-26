# The simulation layer (design)

A design, never shipped: one model of a situation's operation, run as state and events, that every view explains. The world, the dashboard's charts, the report and the coach all read the same run. It answers [the Retail closing hour direction](../sre-dashboard/situation-driven-3D-spatial-world.md#8-keep-one-underlying-model-for-the-scene-charts-report-and-coach): “The experiment produces state and events. Every view explains those same state and events.”

**The controlling requirement is the [SRE spatial simulation product specification](SRE-Spatial-Simulation-Product-Specification.md)** (the owner's, 2026-11-25). It supersedes any reading that lets a representative object, cluster, sample or cap stand for a declared population, and any reading that a page here completes the product: this design helps build it, and the product is complete only in the application, against the specification's acceptance cases AC01 to AC24.

It was built beside the Retail closing hour world that another agent built at the same time (its objects in `src/content/retail-closing-objects.json`, its world the infographic `retail-closing-hour`). On 2026-11-25 the owner split the work: the world is that agent's, and the simulation is this design's. That world followed one illustrative batch (RC-01) through authored handoffs, on one object for each population, which the specification forbids. This layer supplies the batches, their states and the populations, and [maps its run onto that world's things](#the-world).

## Run it

```
node designs/simulation-layer/scripts/check.mjs                 every check, about 20 s, no browser, no estate
node --watch designs/simulation-layer/scripts/serve.mjs         http://127.0.0.1:4189/designs/simulation-layer/  (the review, the run pages, the world in 3D)
node designs/simulation-layer/scripts/look.mjs <out-dir> [--paths "<path>,…"] [--wait <ms>] [--tap "<x>,<y>;…"] [--webgl]   screenshots (CHROME names the browser)
node designs/simulation-layer/scripts/walk.mjs <out-dir> [--only 1,2,3,4]   the world in 3D used as a person uses it, read back against the run, about 3.5 min
```

The world in 3D is at `worlds/retail-closing-world?<situation>`: the form above it carries the situation, and Run draws it again.

The address is this machine's. It uses fixture data with no identity: the situation is the SRE dashboard design's, read where it lives, and nothing asks the estate for anything.

## What a model is

| What | Where | Its contract |
|---|---|---|
| A model: params (what the situation sets), values (formulas over them), the run's days and window, populations (stores, regions, partners), states in the order work moves through them, arrivals, stages, scenarios, measures | `src/content/simulation/models/<id>.json` (the application's) | `contracts/content/simulation-model.schema.json` (the application's) |
| How a workspace's situation sets a model's params, the words it lends, and which of its signals each measure is | `data/bindings/<id>.json` | `contracts/binding.draft.schema.json` |
| Experiments: where each starts, what it changes, the coach's question, the lesson, and what it claims, as formulas | `data/experiments/<id>.json` | `contracts/experiments.draft.schema.json` |
| What the run says about each thing of a world drawn elsewhere | `data/worlds/<id>.json` | `contracts/world.draft.schema.json` |
| The layer's settings, the anchors the design states, every word | `data/layer.json` | `contracts/layer.draft.schema.json` |

The engine is `public/js/simulation-model.js` (the application's own, which this design runs too), one script that names no model and runs the same in a page (`window.SFXModel`) and in Node. A page can therefore run the model itself from the resolved model (a few KB), and a check reads the same items and numbers.

- **Whole items, exact totals.** Each day every store sends its batches. Each hour's share of the day's curve is rounded to whole batches that add up to the day's total, so the busiest hour holds exactly its share: 716 of 2,046 at 35 %. A seeded shuffle that depends only on the day and the number of batches deals them to stores. A change to the curve therefore moves batches in time and keeps who sent them.
- **Stages.** A stage is one of four kinds:
  - **servers:** first come, first served. A fixed number of servers, or units sized each hour to that hour's load, with a floor. A new unit takes time to start, and a unit no longer needed drains its work first. A server may be held until a later call resolves: direct calls hold the pod's slot while the partner answers.
  - **call:** an attempt to a stage that takes calls. The caller waits up to a deadline, then tries again after a doubling backoff. The partner does the work whether or not anyone is still waiting. What follows the call shows what the caller knows (awaiting, timed out with the outcome uncertain, or acknowledged) until the confirmation makes the outcome known.
  - **delay:** a drawn time.
  - **tick:** waits for the next run of a fixed period, such as reconciliation every 15 minutes.
- **Common random numbers.** Every draw is named by the batch, the stage and what it is for. The same batch takes the same time at the same stage in every run of the same schedule, so an experiment changes only what it declares. Distributions are tables read by straight lines, and the generator is integer arithmetic, so no step depends on a JavaScript engine's own exp or log.
- **Status reads** are spread evenly over each batch's first half hour (84 reads a batch at the defaults). They are counted as a rate rather than as events, so 171,864 reads a day cost nothing per read. One batch's reads can still be listed: when each came.

## The retail closing day

`src/content/simulation/models/retail-closing-day.json` (the application's content, under its contract `contracts/content/simulation-model.schema.json`). Stores submit batches. Service units (pods or instances, as the compute decision says) admit them. The partner acknowledges a batch and confirms it later, and the ledger reconciles what is confirmed. The topology decides the path:

| Configuration | Path |
|---|---|
| Direct calls, partner API | admission holds its slot → call (the store's request waits for the reply) → confirmation → reconciliation |
| Queued calls, partner API | admission answers the store → dispatch queue (waiting to be dispatched) → call → confirmation → reconciliation |
| File drop | admission → the next file → deposit → pickup → partner processing → confirmation → reconciliation |

The states are kept apart, as §3 of the direction asks:

- being admitted
- waiting to be dispatched
- waiting for the next file
- awaiting the partner's reply
- deposited, awaiting pickup
- with the partner
- **timed out, outcome uncertain**
- acknowledged, awaiting confirmation
- confirmed, awaiting reconciliation
- reconciled

A retry is another attempt of the same batch, never a second batch.

Two declared scenarios change the partner, on the last day only:
- **The partner slows at closing:** from 17:30 it takes 30 to 60 s a batch.
- **The partner holds every reply 40 seconds:** from 17:00.

At the review's situation (682 stores, 3 batches, 35 %, 84 reads, a 4-pod floor, 6H), and at the defaults of the dashboard's configuration (Cloud Run, direct calls, retry with backoff):

- **Anchors.** Every number the direction states comes out of the model's values, and the check holds each one: 2,046 batches a day, 716.1 expected in the busiest hour, 0.199 submissions and 16.709 status reads a second at its average, 511.5 MB a day, and 1.307 TB over seven years.
- **By 19:00** (now), 1,542 batches have been sent. 33 are acknowledged and awaiting confirmation, 173 confirmed and awaiting the 19:00 reconciliation, and 1,336 reconciled.
- **Load.** The units' rate in use at 19:00 is 16.9 %. The dashboard's own pod-utilization formula gives 16.908 %.
- **With the slow partner,** every call in the last minutes expires and every submission answered then fails. 101 batches stand uncertain and 18 are awaiting a reply. The partner's reply grows to minutes as its queue grows.
- **With queued calls under the same slow partner,** no submission fails, and 89 batches wait to be dispatched. That is the real waiting state, the dispatch relationship and the separation of accepting from calling that the direction asks a topology change to create.


**What a batch carries.** The model's arrivals carry a count each store records (`carries`: transactions a store records a day, one by one over its open hours from a moment of its own), and each batch carries what its store recorded since its previous batch; what is recorded and not yet sent waits at the store (`SFXModel.pending`, each record by its identity with `SFXModel.recordOf`). Admission and the partner take longer for what a batch carries (a stage's `work`: its drawn time is for a batch carrying the measured volume, a fixed share the same for any batch, the rest in proportion), and the units are sized for that work. A scenario that fixes a stage's time (a reply held at 40 seconds) replaces it whole, whatever the batch carries. At the measured volume (600 a day) every anchor and experiment holds as before.
## The experiments

`data/experiments/retail-closing-hour.json` holds the direction's three experiments. Each starts from a declared situation and changes only what it declares. Every decision of the dashboard that can be chosen stays at its starting pick unless the change names it, and the page says which suggestions would have moved. Without that, a 60-second timeout would have switched the dashboard to queued calls behind the learner's back; the check found it, because experiment C's claims failed.

| Experiment | The change | What the runs bear out (checked) |
|---|---|---|
| A · Watch closing time arrive | busiest hour 35 % → 70 % (compute held at Cloud Run, which 70 % would suggest switching to GKE) | the day stays 2,046 batches; the busiest hour's volume doubles; up to 25 submissions a minute, not 13; the units' rate in use goes 16.9 % → 33.8 %; up to 64 batches wait for confirmation at once, not 35 |
| B · Add capacity while the partner is slow | fewest units 4 → 8, the partner slowed at closing | twice the units stand and each holds half the slots; 101 batches are uncertain and 18 awaiting in both runs; not one batch stands in a different state at the end |
| C · Move the timeout, preserve the response | timeout 30 s → 60 s, the partner holding every reply 40 s, no retries (calls held direct) | the partner's reply takes the same time in both; at 30 s every call in those hours expires (the store is told it failed, the batch stands uncertain, the confirmation still arrives minutes later), at 60 s none does; waiting longer holds the slots longer |

Each claim is a formula over both runs, and a claim the model does not bear out is a finding of the check, not a page.

## What each view reads

`scripts/layer.mjs` draws the workspace at the address's situation through the workspace layer's own engine (records only). It sets the model's params from it through the binding, runs the model, and hands each view the same run:

| View | Its read | What it gets |
|---|---|---|
| The world | `worldOf(L, world, r, t)`; in a page, `SFXModel.at(run, t)` | each world thing's readings and words at the moment the learner stands at; every pile (stage, instance, state, count, the batch there longest); every unit's state and load; the state of each store's latest batch |
| The charts | `signalsOf(L, r)` | for each dashboard signal the binding maps, the model's measure on that signal's own grid (span, step, end), written exactly as the workspace writes a signal: series, hourly means and sums, rows, now, min, max, mean, p95, sum, change |
| The report | `summaryOf(L, r)` | what stands at the window's end: the states, the answers (and the share that failed), the attempts, the retries, the unresolved and the oldest of them, where the time went |
| The coach | `evidenceOf(L, r)`, `experimentOf(L, file, id)` | where work waited most and when, the unresolved pile, the batch waiting longest there (its whole history), where the time went by stage; and an experiment's two runs, compared batch by batch, with what it bears out |
| A batch | `itemOf(r, id, t)` | its store, district, region and partner; every state with its time; every attempt with its outcome; its answer; its status reads; where it stands at a moment and what it waits on |

Fourteen of the dashboard's signals are mapped: submissions, reads, failed submissions, partner calls, partner calls past the timeout, partner reply, acknowledged not yet confirmed, the queue, pods or instances, the oldest unresolved, late batches, reconciliation lag, files exchanged. They are mapped, not wired: the dashboard still draws its formula generator until the build. The review's run page sets each mapped signal beside the generator's, so the difference one model makes is visible first.

## The world

`data/worlds/retail-closing-hour.json` names 21 of the world's things by id (read in both the app's file and the design's) and says what the run shows at each. Each thing has readings (a count of batches in some states at a stage, a measure at the moment, a value, a param, the binding's words, the units standing, batches sent and scheduled, the batch waiting longest) and a sentence over them. Under the slow partner at 18:30, for example:
- Batch RC-01 reads "S-480·2: timed out, outcome uncertain since 18:21".
- The submission boundary reads "100.00 % of the submissions answered in the last minute failed".
- The reply deadline reads "A 30 s deadline: 60 batches timed out with their outcome uncertain; 100.0 % of the last minute's calls expired".

A thing with a stage is where that stage's pile stands. The check fills every thing at every hour, at the review's situation and under each scenario.

## The world in 3D

The owner, 2026-11-25: “When I increase the store count to 100, I should see 100 stores. The simulation needs to represent the real environment and simulation in 3D.” And: “the object counts in the simulation must map to the situational metrics.”

**It now stands in the application**, which is where it counts (the specification's steps 1 and 2): the SRE dashboard's Retail closing hour figure, in Spatial, plays this model's run at the dashboard's situation, every store, region, service unit and partner its own object and every batch its own token, found by its identity (see [the dashboard's README](../sre-dashboard/README.md#retail-closing-hour) and `scripts/learning/walk-sre-world.mjs`). The page below remains for working on the model.

`worlds/retail-closing-world?<situation>` stands the run in 3D. It is a scene of the scene layer (`designs/scene-layer/data/scenes/retail-closing-world.json`), data only, that plays this layer's model. The page runs the model at the situation the address carries, and every count in the world is the run's:

| In the world | As many as | Its look now |
|---|---|---|
| Storefronts, in districts of 80 | the stores | a lamp in the state of the store's latest batch |
| Pods (or instances), in their region | the units standing at the moment (never fewer than the floor) | their ring in their state: starting, ready, busy, draining |
| Regional boundaries | the regions | |
| Clearing houses | the partners | each with its own pile of batches awaiting a reply or timed out |
| Crates | the batches in each state, at the stage that holds them | the state's tone: admitted, waiting to be dispatched, at the partner, acknowledged, confirmed, reconciled |
| Dots | every batch moving: from its own store to the submission boundary, from the boundary to its partner, from the partner to reconciliation | |

At 100 stores the town stands 100 storefronts, and at 682 it stands 682. The other objects stand beside the town:
- the submission boundary;
- the durable claim;
- the dispatch queue;
- the reply deadline;
- the ledger;
- the archive.

The scene opens at 17:30 and plays a minute of the run a second, through the busiest hour to 19:00. Speed, Top, Tilted, Zoom and Fit are the scene layer's own.

Pick a store to see its district and every batch it sent today with its state. Pick a pod to see its state and the slots it holds. Pick a pile to see its count by state and the batch waiting longest there.

The form above the world holds:
- every input of the SRE dashboard's situation;
- the decisions that change the run's way (partner calls, retries, headroom, compute);
- the partner's condition.

The objects are the shared catalog's: the storefront and the clearing house of `src/content/retail-closing-objects.json`, the Learning Studio's pods and gates, and a crate (`designs/scene-layer/data/objects/run-tokens.json`).

### Every occurrence its own

A review of the application (2026-11-25) found:
- a receipt picked before Play turned into another one when its batch carried it, recorded at a time still to come;
- a batch's receipts could not be inspected;
- a pick at 100 stores × 6,000 sales a day threw a RangeError;
- status reads and partner attempts had no occurrence of their own;
- the transactions field took steps of 50.

The owner: “Implement this in the design surface so that I can review” and “Make sure it's granular”. In this world every receipt, read and attempt is now its own occurrence: its own name, its own moment, and the batch it belongs to. All of it is data in the world's scene, under the scene layer's contract.

| Occurrence | Named | Its card |
|---|---|---|
| A receipt a store records | `S-068·T3` (its store, its number that day) | when it was recorded (or that it is not yet, and when it will be); its store; that it waits for the store's next batch, or the batch that carried it, when that batch was sent, and the batch's state as it moves on |
| A batch | `S-068·2` | its store, region and partner; its first and last receipt and how many (`S-068·T1 to S-068·T4388, 4,388 of them`); its state, where it stands, when it was sent, every attempt, what happened to it |
| A status read | `S-068·2·R3` (a pip at the kiosk) | when it was asked, its store, its batch, and the batch's state then |
| A partner attempt | `S-068·2·A1`, a retry `S-100·1·A2` (a chip in its partner's lane; one past its deadline in the tray there) | its batch, its store, its partner, when it started, its deadline, and its outcome once it has one |

How a person reaches them:
- **Find** takes every name above.
- **Show its receipts**, on a batch's card or a carried receipt's, lays the batch's receipts out over it, each still the receipt it was at its store.
- **The arrow keys** step to the nearest occurrence that way, one receipt at a time among thousands. A click picks too. Neither gathers every candidate at once, so 100 stores × 6,000 a day picks as 10 stores do.
- A store's held receipts and a batch's laid-out ones are shaded as a three-dimensional checkerboard, so thousands read as separate slips and never as one block.
- The kiosk's pips are the reads asked in the last minute, so 84 reads a batch stand more than 20.
- The transactions field takes any whole number (24 stands as 24), with no most.

### The dashboard, from this run

Under the world, the dashboard's values say what this run recorded over the dashboard's window, not what the situation's formulas estimate (`dashboardOf` in `scripts/layer.mjs`):
- **Partner reply p95** is the p95 of every reply the partners gave in the window: for example, 1,715 ms from 179 replies, where the formula alone says 724 ms. Each partner's own p95 sits beside it, and the chart draws the run's points with the formula's.
- **Health and its parts** are worked again, in the dashboard's own order and formulas, over the run's signals:
  - every signal the binding maps to a measure is the run's;
  - every signal combined from those is combined again;
  - what the run does not model (CPU and memory) stays the formula's, and its icon says so.

  At 100 stores and 6,000 sales a day the run says health 44 (poor), where the formulas said 85.
- Each value's icon, and the icons of the signals it reads, open on hover or keyboard focus with what each one stands for.

## What it costs

| Piece | Size |
|---|---|
| The engine | `public/js/simulation-model.js`, 52 KB of plain script with its comments, the same in a page and a check |
| The retail model | 16 KB of JSON; the binding, the experiments and the world 12 KB together |
| A run at the review's situation | 1,542 batches, 7,471 state entries, about 30 ms |
| Larger runs | 5,000 stores × 12 batches, one day: 45,222 batches in 0.3 s. A week at 682 stores: 15,864 batches in 0.13 s. The most extreme corner (5,000 × 12, a week, 100 % in one hour): 480,000 batches in about 6.5 s |
| A run through the binding | about 0.4 s, nearly all of it the workspace drawing its records |
| A page that runs the model itself | the resolved model, a few KB; no event log is sent |
| The world in 3D at the review's situation | 34 KB of page data (the scene, its types, the resolved model). Each population is one instanced draw for each part of its type, so 682 storefronts are 42 draws and 5,000 are the same 42. Every crate of a pile is one instance |

There are no estate reads and no runs. Nothing is written: a run is recomputed from its situation when it is asked for.

## What the check holds

`scripts/check.mjs`, about 20 s:
- **Data:** every file holds its draft contract.
- **The model at its defaults:**
  - it resolves with nothing found;
  - its schedule is exact (each day's total, the busiest hour's whole share);
  - every batch's history begins at its arrival and runs forward, and every identity is one batch's;
  - two runs are the same entry for entry;
  - at every hour every batch sent stands in exactly one state;
  - the views agree: a count read as a series ends where a picture of the moment stands, and arrivals read as a rate add up to the batches sent;
  - every measure is a number at every point.
- **The binding, at 60 situations of the SRE dashboard** (its defaults; every input at its least, its most, or for a count with no most as far as its range reaches, and each choice; every candidate of every decision): the workspace draws, every param comes to a value, the model resolves and runs with nothing found, and every run holds what the model's run holds. The six anchors hold at the review's situation.
- **Every occurrence,** at the review's situation and at 100 stores with 6,000 and with 24 sales a day:
  - every receipt a store records waits at its store or is carried by exactly one of its batches;
  - each batch carries exactly what its store recorded since its previous one, its last receipt recorded before it was sent and the next one after;
  - every batch is asked after as many times as the situation's reads, each read after the batch arrived;
  - every batch's attempts are numbered 1, 2, … in the order they start;
  - the dashboard's partner reply p95 is the p95 of every reply the run recorded in its window, counted from the run's own requests, and every derived value that reads it is worked from it.
- **Each experiment:** both runs hold, they share every batch, and every claim is borne out.
- **The world:** every thing is one of the world's, every reading names something the model has, and every sentence is filled at every hour under every scenario.
- **The pages:** every page builds; the review pages carry no script and no style attribute; the stylesheet and the pages agree on every class.
- **The world in 3D,** at the review's situation and with the counts changed (100 stores, 3 partners, 2 regions):
  - it builds with nothing found;
  - every population the model counts by a situation param stands exactly that many members;
  - its only scripts are its runtime's files and its data;
  - every class it draws is styled.
- **The design's own folder** holds nothing but its contracts, data, tools and runtime.

## Next

1. **Promoted to the application on 2026-11-26, after the owner's review.** The owner: “Okay, integrate this into the app and close the gap.” The app's scene contract (v5: `polls`, `attempts`, a population's `holds.open` and `shade`, the run's words), its runtime (`public/js/scene.js`), the world (`src/content/infographic/infographics/retail-closing-hour.json`) and the dashboard (the workspace's `simulation.signals`, contract v4) carry each piece below, held by `test/contracts/simulation-world.test.js` and walked by `scripts/learning/walk-sre-world.mjs`:
   - a receipt's identity (`@rec:<store>:<n>`), its card, and Show its receipts;
   - selection that gathers nothing;
   - reads and attempts as occurrences;
   - the checkerboard shade;
   - the dashboard's values from the run (`dashboardOf`).

   The app's dashboard document gives `tx-reference`, `tx-fixed`, `tx-factor` and `work` their glyphs, as the design's does, and transactions take any whole number.
2. **Then the build, wiring the run into the world and the dashboard:**
   - the engine and its contracts move into the app;
   - the SRE dashboard declares the model and takes the mapped signals from it, so its tiles, derived values, report and coach read the run;
   - the world prints `worldOf` on its things' inspectors, stands each stage's pile at its thing, and plays the waiting batch where RC-01 stands;
   - the coach's spatial actions come from `evidenceOf` and the experiments: show where work is waiting, follow an affected batch, highlight the limiting dependency, compare the proposed configuration.

   The dashboard's numbers change when its signals come from the run, so the SRE coach design's recorded sessions are recorded again then. Its check holds each recorded result to the engine.
