# SideFX moves from Azure to Google Cloud (the migration plan)

The owner, 2026-11-30: “We need to fully migrate from Azure to GCP. There should be no confusion in this request, and no ambiguity moving forward. The documentation and analysis should not cause any confusion or lead to any ambiguity as well.”

The owner, 2026-11-29: “we need to design a GCP cluster architecture so that the capability can run orchestrated across multiple pods in node.” And: “Most effective means ensuring that workloads that need to run in parallel actually run concurrently.” And: “I think we need to review the evidence runs of previous reports that were generated to truly assess the SLOs we're trying to achieve.”

**The plan is [index.html](index.html)**: open it in a browser (it needs no server). This README says the same things in brief, and holds the tools behind every number. The decision itself is recorded in [docs/gcp-integration/README.md](../../docs/gcp-integration/README.md).

## The decision

- **Everything moves.** All 37 resources on Azure are named in the plan's section 7, each with the one place it lands, or the reason it is deleted.
- **Nothing stays.** The migration is finished when Azure holds nothing of SideFX and those resources are deleted.
- **It is not conditional.** No finding and no measurement reopens it. A finding changes how a piece moves or how it is sized.

The plan keeps three kinds of statement apart: what is **decided**, what is **measured on Google Cloud** (each with the step that measures it and what the number sets), and the **evidence** of how SideFX runs on Azure today.

## Where each piece lands

Read from Azure on 2026-11-30: one subscription, 37 resources. Everything that runs there is SideFX's.

| On Azure today | On Google Cloud |
| --- | --- |
| One App Service plan carrying six live workloads: the production website, the report API and its kernel, the API host, two more sites and the lab service | Six Deployments on GKE Autopilot in us-east4. Production is the cluster `sfx-production`; `sfx-development`, which stands, is where each piece is run and proved first |
| Azure SQL databases `sidefx` (the estate, 3.7 GB) and `sfx-identity` (identity and run evidence, 14.9 GB) | One Cloud SQL for SQL Server 2025 instance holding both, at 4 vCPU. Workloads reach it on a private address; a person's machine reaches it only through the Cloud SQL Auth Proxy |
| Entra sign-in to the databases | A SQL Server login for each workload and each person, kept in Secret Manager and readable only by its owner's Google identity |
| Storage container `content` and table `leads` | A Cloud Storage bucket, and a Firestore collection |
| Storage containers `desktop` and `desktop-catalog` (23.7 GB of downloads) | Cloud Storage buckets behind the Gateway |
| Container registry (nine repositories), Key Vault (17 secrets) | Artifact Registry, Secret Manager |
| Three GitHub identities, and the identity each of the six workloads signs in with (part of each app, not a resource of its own) | Workload Identity Federation for GitHub, and a Google service account for each workload |
| Certificates for sidefx.io and www.sidefx.io | Google-managed certificates on production's Gateway. Each cluster has one Gateway; development's serves test names. The DNS stays where it is hosted; its records change at the cutover |
| Application Insights and Log Analytics (no request recorded in 30 days) | Cloud Logging, Cloud Monitoring, Cloud Trace |
| Trusted Signing account | A Cloud KMS key with a publicly trusted code signing certificate |
| A manual Container Apps job last run in May and its environment, two other repositories' GitHub identities, three unfed Application Insights components and their action group, four workspaces, two certificates with no app, and the server's own `master` database | Deleted with the rest in step 6: nothing runs behind them |

Everything on Google Cloud is created through the estate's `plan-gcp-infrastructure` and `apply-gcp-infrastructure-plan`, from OpenTofu in [infra/gcp-integration/](../../infra/gcp-integration/), each plan approved by its digest. Project `sidefx-514513`, region us-east4.

## The order of the migration

Each step ends with its proof. Azure keeps serving until step 5, when its apps stop, and nothing on it is deleted until step 6.

1. **Foundation.** The APIs, the production cluster, the Cloud SQL instance, the buckets, Firestore, Artifact Registry, Secret Manager, the identities, the Gateway and its certificates, and the budget. The code signing certificate is ordered.
2. **Images.** The nine repositories are copied to Artifact Registry by digest. This repository's pipeline is changed here; the pipelines that build the other images are changed in their own repositories. All push to Artifact Registry before step 4.
3. **Data, first copy.** With Azure still serving: both databases imported to Cloud SQL, storage copied, the leads table and the secrets carried over. The import is timed.
4. **Workloads.** The six workloads run on `sfx-development` against the copies, on test names. A report is generated through Google Cloud, the paired baseline is repeated on the same clock, no slower than Azure, and the desktop build signs with its new certificate. A piece that measures short is fixed on Google Cloud and measured again; it is never a reason to keep it on Azure.
5. **Cutover, in one window.** The Azure apps stop, the final copies of the databases, the storage and the leads table are made and checked, the workloads start on `sfx-production`, and the DNS records change.
6. **Azure removed.** Seven days after the cutover, once a restore from a Cloud SQL backup has been proved: all 37 resources are deleted, and this repository's Azure code, templates and documents go with them.

**What only the owner does:** approves each plan by its digest; makes one grant in step 1 so the infrastructure account can create identities; sets the project's budget; obtains the code signing certificate; changes the DNS records at their host (the certificates' authorization in step 1, the address records' time-to-live in step 4, the address records in step 5).

## The report's own fixes

Four changes make the report correct and faster. They are changes to the capability's declaration and SQL, which live in the estate database and move with it, and for fix 3 to provider code as well. They are not migration steps: they do not wait for the migration, and the migration does not wait for them.

1. Bound the reviewer's answer.
2. Restore the statements source, so a report's analysis validates.
3. Take page handling out of SQL, and fetch the two fallback pages only when they are needed: 9 to 12 s a report, and most of what a report costs the database.
4. Declare the analysis's seven fetches concurrent, with the mechanism the kernel has, and drop the report's own second fetch of the chart: 3 to 5 s.

With its reviewer healthy, a report today is about 50 s; fixes 3 and 4 take that to about 37 s. That sum is an estimate, measured by the first report run with fixes 3 and 4 in.

## After landing: more than one report at once

The report API lands as one worker, as it runs today. Then: run records, idempotency keys and events are kept where every worker reads them, and the host finishes the run in hand before it stops (changes to the report API's host, image `sidefx/sfx-platform`, made in that image's own repository); the second worker is added, with autoscaling on runs in flight; and the load test runs one, two, four and eight reports at once on Google Cloud.

## What the evidence shows (read 2026-11-29)

None of this is a condition on moving. It sets how the target is built.

1. **Where a report's time goes.** About 21 s in two model calls when the reviewer is healthy, and today about 14 s in the kernel between steps, 9 s in the estate database handling four scraped pages, and 4 to 7 s on eight fetches made one after another.
2. **One report already loads the estate database.** With one report at a time, its busiest minute averaged 17% to 95% of the database's 100 DTU and peaked at 99%. On Google Cloud it lands on four times that capacity.
3. **The reviewer failed in three of the last four reports.** It ran to its 8,192-token cap, took 24 to 29 s and returned nothing usable, so those reports were published unreviewed. No output limit is declared.
4. **Every report whose result is retained, all eight, was delivered with its analysis refused.** The statement pages yield no statements, six inputs are missing and the DCF is empty: 12 to 16 failed validation checks in every report.
5. **Each API host feeds one kernel process**, and keeps run records, idempotency keys and events in its own memory.
6. **SideFX can already overlap declared branches.** The kernel has run a declared group of branches concurrently since 2026-09-21, witnessed live on 2026-10-16. This report's declaration is 18 steps in sequence and does not use it. Only waits on the network overlap; an attempt's SQL stays one statement at a time.

## Read the evidence

Reads only. They admit no run and keep no copy of a run: each run is named by id in [data/report-runs.json](data/report-runs.json) and read where it is retained. They read Azure, because that is where SideFX runs until the cutover. After it, the same reads run against Cloud SQL, Cloud Storage and Cloud Monitoring.

```
node designs/gcp-cluster/scripts/report-timings.mjs          each report's phases, its reviewer's outcome, what it delivered (about 20 seconds)
node designs/gcp-cluster/scripts/report-timings.mjs --json
node designs/gcp-cluster/scripts/step-timings.mjs            where one report's seconds go, step by step, from the retained events of run 519e707b
node designs/gcp-cluster/scripts/step-timings.mjs <capture.json>
node scripts/proof/cli-session.mjs | node designs/gcp-cluster/scripts/run-events.mjs <runId> <out.json>   a run's events from the staging API, for step-timings
node designs/gcp-cluster/scripts/database-load.mjs           the estate database's load in the minutes each report ran (about 35 seconds)
node designs/gcp-cluster/scripts/database-load.mjs --from 2026-11-29T16:09Z --to 2026-11-29T16:18Z
node designs/gcp-cluster/scripts/evidence.mjs schema         the run evidence store's tables
node designs/gcp-cluster/scripts/look.mjs <out-dir>          screenshots of the plan page: desktop and phone, light and dark
```

- `report-timings.mjs` uses your `sfx-api login` session (each run's output) and your `az login` (the run accounts in the site's store).
- `step-timings.mjs` reads one file: a capture of a run's events. It sums each step's own testimony, so nothing in it is estimated.
- `run-events.mjs` takes your session on standard input from the repository's custody path and never shows or writes it. Write its capture to a throwaway folder. The API host keeps events in its own memory: an older run, or any run after the host restarts, answers with an error. The CLI's own `--events` read fails on these runs (“Invalid API event page”).
- `database-load.mjs` reads Azure Monitor with your `az login`. The metric is by the minute, and a minute also holds whatever else ran in it: read a report's row as a floor and a ceiling.
- `evidence.mjs` is refused from this machine: Azure SQL's firewall has no rule for its address. What it would read is read from the Cloud SQL copy in step 3.

## What the runs show (read 2026-11-29)

There are ten runs: seven from 2026-11-12 to 2026-11-17, and the three of the staging baseline of 2026-11-29 (one report alone, then two submitted 26 ms apart). All ran on Azure staging with the model `deepseek-flash`. Eight reports carry model receipts.

- **Nothing ran concurrently.** Inside a run, no two executions overlapped: 0 of 6, 0 of 18 and 0 of 130. Across runs, the two reports submitted together overlapped for 0.00 s: the second started 4.12 s after the first was delivered, having waited 71.57 s.
- **A report takes 46 to 51 s** when its reviewer is healthy. With the reviewer at its cap it takes 63 to 89 s. The first report after idle took 150.50 s from submission to delivery (147.52 s as a run): one SQL step waited 50 s and two RapidAPI calls took 33 s.
- **Where the seconds go** (five reports with step testimony): two model calls, 21 to 39 s; eight fetches on the network, 4 to 7 s, one after another; what was fetched, handled in SQL, 9 to 12 s; the kernel between steps, 3 to 7 s on 2026-11-16 and about 14 s on 2026-11-29; everything else under 3 s.
- **The model lane.** The analyst takes 10 to 13 s. The reviewer took about 10.5 s until 2026-11-17 and 19.6 to 28.5 s in the last four reports, under the same writing rules.
- **Every analysis was refused**, with 12 to 16 validation errors. Five of eight reports were reviewed.
- **The estate database** sits at 4% to 6% idle. In the minutes one report ran, it averaged up to 95% and peaked at up to 99%.
- **OV3 adds about 10 s before the report and about 1 s after it.**

## Files

| File | What it is |
| --- | --- |
| [index.html](index.html) | The migration plan. |
| [data/report-runs.json](data/report-runs.json) | The runs, by id only, under [contracts/report-runs.draft.schema.json](contracts/report-runs.draft.schema.json). |
| [scripts/](scripts/) | The tools above. Each says at its top what it reads and how to run it. |
