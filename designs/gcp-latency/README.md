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
```

Check the design. This takes about 7 seconds and needs no browser, estate or network:

```
node designs/gcp-latency/scripts/check.mjs
```

See it as a person does: screenshots, with hover and clicks made by the browser's own mouse.

```
node designs/gcp-latency/scripts/look.mjs <out-dir> [--only review,observed,fixture,change,plan,verify,phone] [--theme dark|light|both]
```

## What the prototype shows

- **Header:** breadcrumbs, Search (⌘K or Ctrl+K: cases, tabs, hops, findings and settings), Dark and Light, and Sign in.
- **Investigations** on the left, each with a count of findings per verdict.
- **Evidence** on the right. It shows what the selected item rests on:
  - for a chart, its Cloud Monitoring query as `projects.timeSeries.list` parameters, plus PromQL where given;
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
- **Verify:** what must move after the apply, the metric to read, and what counts as fixed. For the observed case, the one export that settles who calls, with its query ready to copy.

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
| `data/cases/<id>.json` | `case.draft.schema.json` | One investigation: path, evidence (exports by digest, or a model), queries, charts, findings with their formulas, proposal, verification. |
| `data/panel.json` | `panel.draft.schema.json` | Every word the pages say that is not a case's or the catalogue's. `app.js` and the engine hold none; `check.mjs` proves every word looked up is declared and every word declared is looked up. |
| The engine's answer (`api/view`) | `view.draft.schema.json` | What a page draws of a case at a set of settings. |

Code (prototype only):
- `scripts/engine.mjs`, the engine;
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
- **An investigation:** add a `data/cases/<id>.json`. An observed one names its exports by file and SHA-256, plus the queries that made them. A fixture declares its model. Each finding names its methods and the formula that holds it.
- **A method's threshold:** change its policy in `data/methods.json`.

Run `check.mjs`. If a case needs code, the engine is missing a generic piece. Add it once, for every case.

## What it costs

- **Viewing.** A view is computed from data on this machine. In the build, viewing reads retained series and admits no estate run.
  - The observed case's view is 56 KB: about 160 ms the first time, 50 ms after.
  - A fixture's view with settings changed is 54 KB, about 90 ms.
- **Data.** The case files are about 19 KB each. The exports stay where they are: 269 KB across three files, read by reference and copied nowhere.
- **Observing again (build).** One estate run, admitted as the person, that reads Cloud Monitoring for the case's queries and keeps the series by digest. The cost grows with the window and the number of series, not with the number of views.
- **Changing (build).** One `plan-gcp-infrastructure` run per plan. One `apply-gcp-infrastructure-plan` run for the approved digest.
- **`check.mjs`.** About 7 seconds; it computes 36 views.

## What the build adds

- **A read of Cloud Monitoring.** It is an estate capability, admitted as the person when they press Observe again. It keeps the series by digest, and views read what is kept.
  - The catalogue baseline of 2026-11-11 (`docs/gcp-integration/catalogue-baseline-2026-11-11.json`) declares nothing for monitoring or time series.
  - The live catalogue is read first. If the capability is still not declared there, the consumer's deterministic authoring declares it.
  - No new sfx-api operation.
- **The change runs through the capabilities that already plan and apply `infra/gcp-integration`.** They are `plan-gcp-infrastructure` and `apply-gcp-infrastructure-plan`, with answers under `infrastructure-plan.v1`. The owner approves a plan's digest, and only that saved plan is applied.
  - The fixture's settings include Kubernetes resources (the HPA, a Deployment's requests) and an Apigee bundle.
  - Whether the estate's plan carries the kubernetes provider and a bundle is checked against the capability at the build. If it does not, the change draws what it cannot plan.
- **The pages become a workspace of the workspace layer.** The path, the p99 breakdown, the change as code and the plan become generic parts for every workspace, and the charts become its series kind.
- **Contracts are registered before the build.** The catalogue, the methods, a case and the view are registered in `contracts/manifest.json`, and the facts the observation tests measure on the rendered pages are pinned, so a build that draws otherwise is red.

## Open

- **The Nov 20 drop.** Which controller read the subnetwork every 2 minutes until Nov 20, 17:00 CST is not known. The export by credential in Verify, or the cluster's operations for that day, settles it. Both need the owner's sign-in.
- **The regional Gets.** That they read the control plane's private endpoint rests on elimination.
- **Two filters to confirm.** The load balancer's filter uses `backend_target_name`. The Apigee metrics are beta in Google's list. Both are checked against a real project at the build.
- **No Spatial view.** The path is drawn Flat only. A Spatial path (each hop standing, the p99 request walking it) is a next design if wanted.
