# GCP cluster for the executive financial report (research)

The owner, 2026-11-29: “we need to design a GCP cluster architecture so that the capability can run orchestrated across multiple pods in node.” And: “Most effective means ensuring that workloads that need to run in parallel actually run concurrently.” And: “I think we need to review the evidence runs of previous reports that were generated to truly assess the SLOs we're trying to achieve.” And, on this plan: “Let's review the plan and ensure we're achieving optimal performance and capability”.

**The document to review is [index.html](index.html)**: open it in a browser (it needs no server). It covers SideFX on Azure today and on GCP in the future, in one vocabulary; the evidence of past report runs; what the GCP and Kubernetes control plane can do; and the SLOs. It opens with what the review of 2026-11-29 found and ends with the order of work. This README gives the same findings in brief, and the tools behind every number.

**The goal:** work that can run in parallel runs concurrently. That is two things, decided in two places. How many reports run at once is capacity: kernel workers, and the estate database they all share. Which steps of one report overlap is the capability's own declaration, run inside one kernel. The SLOs come from the retained runs of the reports already generated, not from an earlier plan ([sdlc.md](../../docs/sdlc.md#who-does-what)).

## What the review found (2026-11-29)

A cluster will not, by itself, make reports concurrent or fast. Most of what decides that can be fixed and measured before anything moves.

1. **The time is not where the plan's first fork was.** Forking the company lookup beside the financial analysis saves about 1.2 s of a 50 s report. A report spends about 21 s in two model calls when its reviewer is healthy, and today about 14 s in the kernel between steps, 9 s in the estate database handling four scraped pages, and 4 to 6 s on eight fetches made one after another.
2. **One report already loads the estate database.** With one report at a time, its busiest minute averaged 17% to 95% of the database's 100 DTU and peaked at 99%. A handful of reports at once fills it, wherever the pods run.
3. **The reviewer failed in three of the last four reports.** It ran to its 8,192-token cap, took 24 to 29 s and returned nothing usable, so those reports were published unreviewed. No output limit is declared.
4. **Every report whose result is retained, all eight, was delivered with its analysis refused.** The statement pages yield no statements, six inputs are missing and the DCF is empty: 12 to 16 failed validation checks in every report.
5. **Reports queue because each API host feeds one kernel process**, and the host keeps run records, idempotency keys and events in its own memory. A second replica needs a way back to the replica that holds a run, and a drain.
6. **SideFX can already overlap declared branches.** The kernel has run a declared group of branches concurrently since 2026-09-21, witnessed live on 2026-10-16. This report's declaration is 18 steps in sequence and does not use it. Only waits on the network overlap; an attempt's SQL stays one statement at a time.
7. **A cluster already stands.** `sfx-development`, Autopilot, us-east4, applied 2026-11-12 through the estate's plan and apply capabilities, with nothing deployed in it ([docs/gcp-integration/records/](../../docs/gcp-integration/records/), [infra/gcp-integration/](../../infra/gcp-integration/)). These are facts on the ground, not decisions.

## The order of work

Each step is measured before the next begins. The first four need no cluster.

1. Bound the reviewer's answer.
2. Restore the statements source, so a report's analysis validates.
3. Take page handling out of SQL, and stop fetching what is only a fallback: 9 to 12 s a report, and most of what a report costs the database.
4. Declare the analysis's seven fetches concurrent, with the mechanism the kernel has: 3 to 5 s.
5. Size the database from what a report then costs it, with two and with four reports at once.
6. Settle how a worker holds a run: kernels to a pod, where run state and idempotency live, the drain.
7. Then measure on the cluster that stands, and set the sizing and the latency objective from those numbers.

With its reviewer healthy, a report today is about 50 s; steps 3 and 4 take that to about 37 s. That sum is an estimate until a run shows it.

## Read the evidence

Reads only. They admit no run and keep no copy of a run: each run is named by id in [data/report-runs.json](data/report-runs.json) and read where it is retained.

```
node designs/gcp-cluster/scripts/report-timings.mjs          each report's phases, its reviewer's outcome, what it delivered (about 20 seconds)
node designs/gcp-cluster/scripts/report-timings.mjs --json
node designs/gcp-cluster/scripts/step-timings.mjs            where one report's seconds go, step by step, from the retained events of run 519e707b
node designs/gcp-cluster/scripts/step-timings.mjs <capture.json>
node scripts/proof/cli-session.mjs | node designs/gcp-cluster/scripts/run-events.mjs <runId> <out.json>   a run's events from the staging API, for step-timings
node designs/gcp-cluster/scripts/database-load.mjs           the estate database's load in the minutes each report ran (about 35 seconds)
node designs/gcp-cluster/scripts/database-load.mjs --from 2026-11-29T16:09Z --to 2026-11-29T16:18Z
node designs/gcp-cluster/scripts/evidence.mjs schema         the run evidence store's tables (needs this machine's IP in the SQL server's firewall)
node designs/gcp-cluster/scripts/look.mjs <out-dir>          screenshots of the plan page: desktop and phone, light and dark
```

- `report-timings.mjs` uses your `sfx-api login` session (each run's output) and your `az login` (the run accounts in the site's store).
- `step-timings.mjs` reads one file: a capture of a run's events. It sums each step's own testimony, so nothing in it is estimated.
- `run-events.mjs` takes your session on standard input from the repository's custody path and never shows or writes it. Write its capture to a throwaway folder. The API host keeps events in its own memory: an older run, or any run after the host restarts, answers with an error. The CLI's own `--events` read fails on these runs (“Invalid API event page”).
- `database-load.mjs` reads Azure Monitor with your `az login`. The metric is by the minute, and a minute also holds whatever else ran in it: read a report's row as a floor and a ceiling.
- `evidence.mjs` is refused today: Azure SQL rejects this machine's address. A firewall rule needs the owner's approval.

## What the runs show (read 2026-11-29)

There are ten runs: seven from 2026-11-12 to 2026-11-17, and the three of the staging baseline of 2026-11-29 (one report alone, then two submitted 26 ms apart). All ran on staging with the model `deepseek-flash`. Eight reports carry model receipts.

- **Nothing ran concurrently.** Inside a run, no two executions overlapped: 0 of 6, 0 of 18 and 0 of 130. Across runs, the two reports submitted together overlapped for 0.00 s: the second started 4.12 s after the first was delivered, having waited 71.57 s.
- **A report takes 46 to 51 s** when its reviewer is healthy. With the reviewer at its cap it takes 63 to 89 s. The first report after idle took 147.5 s: one SQL step waited 50 s and two RapidAPI calls took 33 s.
- **Where the seconds go** (five reports with step testimony): two model calls, 21 to 39 s; eight fetches on the network, 4 to 7 s, one after another; what was fetched, handled in SQL, 9 to 12 s; the kernel between steps, 3 to 7 s on 2026-11-16 and about 14 s on 2026-11-29; everything else under 3 s.
- **The model lane.** The analyst takes 10 to 13 s. The reviewer took about 10.5 s until 2026-11-17 and 19.6 to 28.5 s in the last four reports, under the same writing rules.
- **Every analysis was refused**, with 12 to 16 validation errors. Five of eight reports were reviewed.
- **The estate database** sits at 4% to 6% idle. In the minutes one report ran, it averaged up to 95% and peaked at up to 99%.
- **OV3 adds about 10 s before the report and about 1 s after it.**

## Files

| File | What it is |
| --- | --- |
| [index.html](index.html) | The plan and its review. |
| [data/report-runs.json](data/report-runs.json) | The runs, by id only, under [contracts/report-runs.draft.schema.json](contracts/report-runs.draft.schema.json). |
| [scripts/](scripts/) | The tools above. Each says at its top what it reads and how to run it. |
