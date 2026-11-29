# GCP cluster for the executive financial report (research)

The owner, 2026-11-29: “we need to design a GCP cluster architecture so that the capability can run orchestrated across multiple pods in node.” And: “Most effective means ensuring that workloads that need to run in parallel actually run concurrently.” And: “I think we need to review the evidence runs of previous reports that were generated to truly assess the SLOs we're trying to achieve.”

**The document to review is [index.html](index.html)**: open it in a browser (it needs no server). It covers SideFX on Azure today and on GCP in the future, in one vocabulary; the evidence of past report runs; what the GCP and Kubernetes control plane can do; and the SLOs. This README covers only the tools behind it.

**The goal:** work that can run in parallel runs concurrently. The SLOs come from the retained runs of the reports already generated, not from an earlier plan ([sdlc.md](../../docs/sdlc.md#who-does-what)).

## Read the evidence

Reads only. They admit no run and keep no copy of a run: each run is named by id in [data/report-runs.json](data/report-runs.json) and read where it is retained.

```
node designs/gcp-cluster/scripts/report-timings.mjs          where each report's time goes (about 20 seconds)
node designs/gcp-cluster/scripts/report-timings.mjs --json
node designs/gcp-cluster/scripts/evidence.mjs schema         the run evidence store's tables (needs this machine's IP in the SQL server's firewall)
```

`report-timings.mjs` uses your `sfx-api login` session (each run's output) and your `az login` (the run accounts in the site's store).

## What the runs show (read 2026-11-29)

There are seven runs and nine report executions, 2026-11-12 to 2026-11-17, all on staging, with the model `deepseek-flash`.

- **Nothing ran concurrently.** In every run, no two executions overlapped: 0 of 6, 0 of 18 and 0 of 130.
- **A report takes 46 to 51 seconds.** One took 62 s, and one took 89 s: in run `4c7a4a4b` the reviewer's answer hit its 8,192-token cap and took 28.5 s.
- **Half of that comes before the first model call:** 22 to 27 s (46 s in `4c7a4a4b`), spent in steps 1 to 6 (prepare, the two dispatches, identify, compose). What runs inside them is in the run's events.
- **The two model calls take about 10 to 11 s each, one after the other.** The reviewer reads the analyst's answer, so they cannot overlap.
- **Rendering, validation and delivery take 1 to 3 s.**
- **OV3 adds about 10 s before the report and about 1 s after it.**
