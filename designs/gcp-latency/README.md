# GCP latency workbench (design)

A design for finding what makes a request on Google Cloud slow and fixing it in code, across any product a request passes through: a load balancer, an Apigee proxy, a Cloud Run service, pods on GKE, Cloud SQL, Memorystore, or a Google API. This is a design and never ships.

The owner, 2026-11-27: “We need a programmatical/infra-as-code way to troubleshoot GCP latency issues. Let's design our own UI in the design surface for troubleshooting and solving GCP latency issues. We need the flexibility (pods, apigee, cloud runs, gke, etc.) to configure GCP effectively to solve latency issues.”

## The idea

An investigation is data, and so is a fix.

- **The path** is a list of hops. Each hop is a product from the catalogue.
- **The evidence** is Cloud Monitoring series. An observed case names its exports by file and SHA-256. A fixture case declares a model.
- **The diagnosis** is methods turning those series into findings. Each finding holds or fails by its own formula, computed every time the page is drawn.
- **The fix** is a setting. Every setting is an attribute in OpenTofu or an element in an Apigee proxy bundle. Moving one recomputes the whole day, writes the change as code, and gives the plan the estate would run.
- **The check after** reads the same signals again, with the same methods.

The same loop serves every product: observe, diagnose, change, plan and apply, verify. Adding a product, a method's policy or an investigation is a JSON file, with no code.

Every read is a **probe** written in a structured language: one clause a line, checked as you type, compiled to Google's own request, run where it can be, and kept as OpenTofu if you want it to run without you ([Probes](#probes-in-a-structured-language)).

## Run it

Node alone, from the repository root. The server listens on 127.0.0.1 and answers only GET.

```
node designs/gcp-latency/scripts/serve.mjs [--port 4187]
```

- Review page: `http://127.0.0.1:4187/designs/gcp-latency/`
- Prototype: `http://127.0.0.1:4187/designs/gcp-latency/prototype.html`

Both read fixture data on this machine, with no sign-in. Ctrl+C stops the server. Data is read on every request, so a change to a case shows on the next load.

The prototype's address carries the case, the tab, the selected hop and any changed settings, so a link reproduces what you see. For example:

```
prototype.html#case=settlement-closing-hour&tab=change&run-min=7&run-cpu=2&run-boost=1&gke-max=16&gke-target=60&gke-cpu=1&profile-ttl=3600
```

The same engine from the command line:

```
node designs/gcp-latency/scripts/investigate.mjs                                   every case, with its verdicts
node designs/gcp-latency/scripts/investigate.mjs settlement-closing-hour --proposal   findings, spans, cost and the change as code
node designs/gcp-latency/scripts/investigate.mjs settlement-closing-hour run-min=14    any setting, as <setting>=<value>
node designs/gcp-latency/scripts/investigate.mjs compute-api-404 --json               the view, as the page gets it
node designs/gcp-latency/scripts/gcp-api-traffic.mjs <export.csv | export.zip> ...    any Consumed API export (moved here from designs/learning-studio/scripts)
node designs/gcp-latency/scripts/run-probe.mjs compute-api-404 --probe probe-404 --run  one of a case's probes, run
node designs/gcp-latency/scripts/run-probe.mjs compute-api-404 my.probe --run          a probe from a file, or - for standard input
node designs/gcp-latency/scripts/run-probe.mjs settlement-closing-hour --all            every probe of a case
node designs/gcp-latency/scripts/run-controller.mjs settlement-closing-hour            the controller's rounds, until one waits for you
node designs/gcp-latency/scripts/run-controller.mjs settlement-closing-hour --mode within-limits --approved 1   applying within its limits, one approval given
```

Check the design. This takes about 5 seconds and needs no browser, estate or network:

```
node designs/gcp-latency/scripts/check.mjs
```

See it as a person does: screenshots, with hover and clicks made by the browser's own mouse.

```
node designs/gcp-latency/scripts/look.mjs <out-dir> [--only review,observed,fixture,change,plan,probes,probe-error,probe-fixture,control,control-none,control-phone,verify,phone] [--theme dark|light|both]
```

## What the prototype shows

- **Header:** breadcrumbs, Search (⌘K or Ctrl+K: cases, tabs, hops, findings and settings), Dark and Light, and Sign in.
- **Investigations** on the left, each with a count of findings per verdict.
- **Evidence** on the right. It shows what the selected item rests on:
  - for a chart, the probe that reads it and its `projects.timeSeries.list` parameters, plus PromQL;
  - for a method, its rule, policy values and command;
  - for a finding, the formula that holds it and the facts it was held on;
  - for a setting, its file, resource and attribute.

  With nothing selected, it shows the case file and the command that reruns it.
- **Path:**
  - The hops as product marks or glyphs, joined by the request's route. Hovering shows what a hop is and what it reads; selecting it opens its charts, its Cloud Monitoring metrics, the causes it is known for, and its settings as code.
  - For an observed API, the second section shows who calls it and at what rate.
  - For a fixture, it shows where the p99 request's time goes at the busiest moment, against the objective.
- **Findings:** each with its verdict (Act, Open, Watch, Expected, Resolved or Met) and its claim, every number computed. Also the methods that found it, Google's own words where they settle it, the decision, the open question, the settings that move it, and its charts. Charts read by hover or by the arrow keys.
- **Change:**
  - Every setting of the case, grouped by hop, each with its value now and the proposal's value. A setting a product cannot take says why: managed connection pooling needs Cloud SQL Enterprise Plus.
  - Use the proposal, or move any setting. The effect shows at once: the p99 before and after, each finding whose verdict moved, the p99 over the day, and the cost in vCPU-hours a day.
  - Below that, the change as code (HCL and the proxy bundle's XML) and the plan: plan, approve the digest, apply, verify.
- **Probes:** the case's probes, and an editor for writing one: highlighted as the parser reads it, each error underlined at its place with what it expects, what may be written at the caret, Google's requests, and the OpenTofu that keeps it. Run (⌘↵) shows what it read, what its methods found, and whether each expectation holds.
- **Controller:** the case's controller, if it has one: what it holds, the causes it watches, the settings it may move and how far, and its rounds one a day. Each round reads, decides, plans, and is approved or applied within limits; Approve and apply moves it on a round. See [A controller](#a-controller).
- **Verify:** what must move after the apply, the metric to read, and what counts as fixed. For the observed case, the two probes that settle who calls (the export by credential, and the audit logs), ready to copy or open in Probes.

## Probes, in a structured language

A probe is text. Each line is one clause, and its first word says which. The language's words are all data in `data/probe-language.json`: sources, clauses, aligners, reducers, units, labels, regions and the rest. The parser holds none of them.

```
probe probe-404 "Not-found answers, against a 30-second beat"
from metric serviceruntime.googleapis.com/api/request_count on consumed_api
where service = "compute.googleapis.com" and response_code = "404"
window 2026-11-13T06:00Z to 2026-11-27T06:00Z
align rate every 1h
reduce sum
analyze period, shift
expect period = 30s
expect median between 118/h and 122/h
```

- **Sources:**
  - `from metric <type> on <resource>`, Cloud Monitoring time series;
  - `from logs`, Cloud Logging entries, counted;
  - `from traces`, the slowest Cloud Trace traces;
  - `from request <METHOD> <url>`, a request timed phase by phase from Google's regions.
- **Clauses:** `where`, `window`, `align`, `reduce … by`, `count … by`, `take slowest`, `repeat … from`, `measure`, `analyze`, `expect` and `keep as`. The order is fixed, and each source says which clauses it needs.
- **Checked as written, against the catalogue.**
  - A metric's bare label is resolved to `resource.labels` or `metric.labels`. A label the resource lacks is an error that lists the labels it has.
  - The aligner must fit the metric's kind, and the reducer must fit the aligner.
  - An alert needs a point expectation (`min`, `max` or `now`). An uptime check needs three regions.
  - Errors come with their line and column and what was expected there.
- **Compiled to Google's own requests:**
  - `projects.timeSeries.list` parameters, and the same series in PromQL;
  - a Cloud Logging `entries.list` filter;
  - a Cloud Trace `projects.traces.list` filter;
  - a timed request.
- **Run where the design can.**
  - On the observed case, a metric probe is answered from the export it matches: same metric, aligner and period; its extra conditions only on labels the export keeps apart; summed across fewer labels only when it sums. Otherwise it says what the exports lack.
  - On the fixture, it is answered from the model's series for that metric on that hop.
  - Logs, traces and requests say what the build does.
- **The methods are the findings' methods.** `analyze period` is the same code that holds the 404 finding. The engine's findings now reason through the same analyzers probes run.
- **Kept as code:**
  - a metric probe as a `google_monitoring_alert_policy` (each point expectation becomes a condition, its threshold in the metric's own unit);
  - a request as a `google_monitoring_uptime_check_config`;
  - a log count as a `google_logging_metric`.
- **One text, one structure.** A probe's structured form holds `contracts/probe.draft.schema.json` and prints back to the same text, so a model can write JSON and a person can write text. `check.mjs` holds every probe of every case to both.

Every query the cases make is a probe:
- an export names the probe that made it;
- a chart and a verification name the probe that reads them;
- a fixture's chart carries the probe the build would run in place of its generated series.

Your case has eight probes:
- the three that made the exports;
- the 404 beat;
- Subnetworks.Get stopping;
- the allocation spikes;
- the export that would settle who calls (the exports don't keep `credential_id`, so the design says so);
- the audit-log probe that reads who fetches the permission probe, kept as a log-based metric.

The fixture has six: the p99 at the load balancer (kept as an alert), warm instances, the pods' CPU, the ledger's connections, the slowest traces, and a three-region request kept as an uptime check.

## A controller

A case can declare a controller (`controller` in its file, held by the case contract). It runs the loop the pages already show: read, decide, plan, approve, apply, and the next read is the check. Nothing in it is code. It is the case's own probes, findings and settings, with limits:

- **What it holds:** `targets`, probes of the case with expectations. A round holds when every expectation holds.
- **The causes it watches:** `causes`, findings of the case, each held by its own formula. When a target does not hold, each cause that stands moves the first of its settings the controller may move that is not at its limit, one step. A cause with no such setting is named in the round as outside its reach.
- **What it may change:** `moves`, settings of the model: which way (`up` or `down`), the step (a ranged setting) or one option at a time, and the limit (`most` or `least`, inside the catalogue's range). Every move goes one way toward a limit, so its rounds always end: every target holds, a round waits for you, or nothing left may move.
- **When it applies:** `approve`. `each` waits for you to approve every plan, by its digest. `within-limits` applies a plan inside the limits at once, unless it raises the case's costs past `budget`, which waits for you whichever way it applies.
- **How often:** `every`, in the probe language's durations. The fixture's controller reads the day just ended at midnight, after the closing hour.

The fixture's controller holds the objective (`p99`) and the ledger's connections (`ledger`). Approving each plan, p99 at closing goes 2,238 ms, 1,768, 1,504, 1,066, 803, then 744 ms on the sixth day, which holds. Applying within limits, rounds 1 to 3 apply themselves and round 4 waits: it would raise the warm instances and pods from 226 to 274 vCPU-hours a day, past the budget of 250. The client's network (38 ms) stands in every round and is named as outside its reach.

A first design held a third target, `pods-cpu` (`expect max < 0.8`). The autoscaler targets 80% of the request, so once it has pods enough it holds the CPU at 0.80, the line itself. The saturation finding resolves while that probe keeps failing, and the controller was left with a failing target and no cause standing. A target an autoscaler holds at its own line is the autoscaler's, not the controller's.

Each round keeps references only: its reads' values by probe, its changes by setting, its plan by digest. The plan's document stays with the estate and the series stay where they are read.

## The two investigations

Two pages first, as AGENTS.md asks for a heavy visual. Every other investigation is data under the same contract.

### Compute Engine API: 120 not-found answers an hour (observed)

This case uses the owner's three exports from project sidefx-514513 for Nov 13 to 27, read where they are kept in `designs/learning-studio/`, by digest. Every number is computed from them on each view, by `gcp-api-traffic.mjs`:

- **Expected.** The 404s are the GKE Ingress controller's permission probe:
  - 120.0 an hour, one every 30.000 s, in all 336 hours;
  - in 10 of 14 days the running count stays within 1.02 calls of that beat;
  - BackendServicesService.Get is the only method whose median allows 121 an hour.

  Google's troubleshooting page calls this not-found expected, and the finding quotes it.
- **Expected.** The disk lists are the PD CSI driver's one-minute reconcile (184 and 60 an hour).
- **Expected.** The regional Gets are once a minute and succeed.
- **Open.** Successful calls fell from 813.3 to 783.2 an hour from Nov 20, 17:00 CST, when SubnetworksService.Get stopped. A restart burst of 887 calls followed an hour later. Not an OpenTofu run.
- **Expected.** The two allocation “spikes” are single calls at their bucket midpoints.
- **Expected.** The API's own p50 (104.0 ms) and p99 (367.0 ms) did not move. The recovery rule held in 336 of 336 hours.

No change is proposed. Verify gives the export that settles the open finding: calls by method, response code and credential.

### Settlement API at closing hour (design fixture)

A fixture that exercises every kind of setting. Its signals are generated by the workspace engine's seeded generator (`src/lib/workspace/signals.js`) from formulas in the case, evaluated by its formula engine (`src/lib/workspace/math.js`). Nothing is connected, and the page says so.

At 21:00 the p99 request takes 2,238 ms against 800. Most of it is a cold start on Cloud Run (1,186 ms), the queue at saturated pods (509 ms) and an uncached Apigee callout (180 ms).

The proposal takes it to 388 ms:
- 7 warm instances at 2 vCPU, with the startup boost;
- up to 16 pods of a whole vCPU at a 60% target;
- a one-hour response cache.

Two things the engine catches without being told:
- **A cache only helps the p99 below 1% misses.** At a 300 s TTL the p50 is served from cache, but the p99 still waits on the callout.
- **Warming more instances can break the database.** 14 warm instances open 112 connections against Cloud SQL's 100, so the connections finding turns from Watch to Act and the p99 pays a 250 ms retry.

The model is an approximation, and the case says what each formula rests on. The p99 wait at a pod is S·ln(100ρ)/(1 − ρ). A cold start costs the startup time × (1 − fewest ÷ needed). Stacking each span's p99 is the worst case. In the build, the p99 request's own spans come from Cloud Trace.

## Files and their contracts

Every contract is a draft in `contracts/`. A draft is not registered in the app. `check.mjs` holds each one.

| File | Contract | What it is |
| --- | --- | --- |
| `data/catalogue.json` | `catalogue.draft.schema.json` | Products: each product's signals (metric type, resource, kind, unit), known causes and settings (OpenTofu resource and attribute, or Apigee bundle file and element, with range or options). Also each metric kind's aligner and reducer, and each monitored resource's filter. Metric names were checked against Google's metrics lists on 2026-11-27. |
| `data/methods.json` | `methods.draft.schema.json` | How it reasons: timer period, level shift, stopped or started, calls behind a median, one slow call, steady latency, where the time goes, cold starts, saturated pods, connections past the limit, cache misses at the tail, against the objective. Each has its rule, policy values and command. |
| `data/cases/<id>.json` | `case.draft.schema.json` | One investigation: path, evidence (exports by digest, or a model), its probes, charts, findings with their formulas, proposal, verification, and a fixture's controller. |
| `data/probe-language.json` | `language.draft.schema.json` | The probe language: sources, clauses and their order, aligners and reducers (with their API names and what each follows), operators, durations, units, stats, phases, regions, methods, keeps, each monitored resource's labels, log and trace fields, and a template for each source. |
| A probe's structured form | `probe.draft.schema.json` | What a probe's text reads as, and prints back from. |
| `data/panel.json` | `panel.draft.schema.json` | Every word the pages say that is not a case's or the catalogue's. `app.js` and the engine hold none; `check.mjs` proves every word looked up is declared and every word declared is looked up. |
| The engine's answer (`api/view`) | `view.draft.schema.json` | What a page draws of a case at a set of settings. |

Code (prototype only):
- `scripts/engine.mjs`, the engine;
- `scripts/probe.mjs`, the probe language: parser, printer, compiler, suggestions, keep-as-code, and the methods probes and findings share;
- `scripts/run-probe.mjs`, probes from the command line;
- `scripts/run-controller.mjs`, a controller's rounds from the command line;
- `scripts/common.mjs`, the shared words and formats;
- `scripts/gcp-api-traffic.mjs`, the export reader;
- `scripts/serve.mjs`, `scripts/investigate.mjs`, `scripts/check.mjs` and `scripts/look.mjs`;
- `app.js` and `app.css`, which draw both pages;
- `index.html` and `prototype.html`.

It reuses, by reference and unchanged:
- the workspace engine's signals and formulas;
- the app's glyphs (`src/views/workbench/icons.js`);
- the infographic layer's product marks;
- `designs/tokens.json`.

## Adding to it

- **A product:** add it to `data/catalogue.json` with its signals, causes and settings. Its settings name the OpenTofu resource and attribute, or the bundle file and element.
- **An investigation:** add a `data/cases/<id>.json`. An observed one names its exports by file and SHA-256, and the probes that made them. A fixture declares its model. Each finding names its methods and the formula that holds it.
- **A method's threshold:** change its policy in `data/methods.json`.
- **A controller:** add `controller` to a fixture's case: its targets, the causes it watches, the settings it may move and their limits, how it applies, and a budget. `check.mjs` holds every reference and runs it round by round in both ways.

Run `check.mjs`. If a case needs code, the engine is missing a generic piece. Add it once, for every case.

## What it costs

- **Viewing.** A view is computed from data on this machine. In the build, viewing reads retained series and admits no estate run.
  - The observed case's view is 78 KB, with its eight probes compiled: about 160 ms the first time, 50 ms after.
  - A fixture's view with settings changed is 85 KB, about 90 ms.
- **Data.** The case files are about 19 KB each. The exports stay where they are: 269 KB across three files, read by reference and copied nowhere.
- **A probe, as you type.** One read of the text, with no estate run: a 3.7 KB answer, computed in under a millisecond. Running one in the design reads the exports already analyzed, or the model: about 30 ms and 23 KB for a two-week hourly series.
- **Running a probe (build).** One estate run per Run, as the person, keeping what it read by digest. Its cost grows with the probe's window and series, not with views. Typing never runs anything.
- **Observing again (build).** One estate run, admitted as the person, that runs the case's probes and keeps the series by digest. The cost grows with the window and the number of series, not with the number of views.
- **Changing (build).** One `plan-gcp-infrastructure` run per plan. One `apply-gcp-infrastructure-plan` run for the approved digest.
- **A controller's view.** 13 KB for one round, 28 KB for six, most of it the chart's day for each round: about 140 ms the first time, 20 ms after. A model's run at the same settings is kept for the life of a load, so rounds and views share it.
- **A controller's round (build).** A round where everything holds is one estate run per target (2 here). A round that changes something adds one plan and, once approved, one apply (4 here). It keeps at most 627 bytes: about 223 KB for a year of daily rounds. Viewing its rounds admits nothing.
- **`check.mjs`.** About 5 seconds. It computes 44 views (8 of them the controller's, approved round by round in both ways) and reads, prints, compiles and runs 14 probes and 4 templates.

## What the build adds

- **A read of Cloud Monitoring.** It is an estate capability, admitted as the person when they press Observe again. It keeps the series by digest, and views read what is kept.
  - The catalogue baseline of 2026-11-11 (`docs/gcp-integration/catalogue-baseline-2026-11-11.json`) declares nothing for monitoring or time series.
  - The live catalogue is read first. If the capability is still not declared there, the consumer's deterministic authoring declares it.
  - No new sfx-api operation.
- **Probes run through the estate.** One read capability per source: Monitoring, Logging, Trace, and timed requests from Google's regions. Each takes the compiled request the probe already shows and returns series under the probe's result. The language's resource labels are read from `monitoredResourceDescriptors` rather than kept by hand.
- **The change runs through the capabilities that already plan and apply `infra/gcp-integration`.** They are `plan-gcp-infrastructure` and `apply-gcp-infrastructure-plan`, with answers under `infrastructure-plan.v1`. The owner approves a plan's digest, and only that saved plan is applied.
  - The fixture's settings include Kubernetes resources (the HPA, a Deployment's requests) and an Apigee bundle.
  - Whether the estate's plan carries the kubernetes provider and a bundle is checked against the capability at the build. If it does not, the change draws what it cannot plan.
- **A controller runs on a schedule you authorize once.** Each round is planned work, carried out and landed: its declared intent is the controller in the case, its authorization the schedule and each approval, its plan the estate's saved plan by digest, and its landing the next round's read, with what stood outside its reach recorded as a deviation. Each read, plan and apply is an estate run kept by digest; viewing the rounds admits none. A round past its budget, or with a target its moves cannot reach, comes back to you.
  - The view pages its rounds: the latest page (a week), with holding rounds in a row drawn as one ("held Dec 2 to Dec 9") and the chart drawing the rounds on that page. A view's size is bounded by its page, not by how long the controller has run.
  - Scaling back down is not designed yet. The fixture's controller only moves toward its limits, so it never gives back capacity when the load falls. A move back needs a margin and a hold time, so that it does not swing between two settings.
- **The pages become a workspace of the workspace layer.** The path, the p99 breakdown, the change as code and the plan become generic parts for every workspace, and the charts become its series kind.
- **Contracts are registered before the build.** The catalogue, the methods, a case and the view are registered in `contracts/manifest.json`, and the facts the observation tests measure on the rendered pages are pinned, so a build that draws otherwise is red.

## Open

- **The Nov 20 drop.** Which controller read the subnetwork every 2 minutes until Nov 20, 17:00 CST is not known. The export by credential in Verify, or the cluster's operations for that day, settles it. Both need the owner's sign-in.
- **The regional Gets.** That they read the control plane's private endpoint rests on elimination.
- **Two filters to confirm.** The load balancer's filter uses `backend_target_name`. The Apigee metrics are beta in Google's list. Both are checked against a real project at the build.
- **Not run in the design.** Logs, traces and requests can't run here: there are no logs, traces or network to read. Their compiled requests and their code are checked; their results are not.
- **PromQL is approximate.** It is written by rule from Cloud Monitoring's naming. It is checked against a real project at the build, as the filters are.
- **Scaling back down.** See what the build adds: a controller that only raises capacity never gives it back.
- **No Spatial view.** The path is drawn Flat only. A Spatial path (each hop standing, the p99 request walking it) is a next design if wanted.
