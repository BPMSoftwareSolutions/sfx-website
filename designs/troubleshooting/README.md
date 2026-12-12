# Troubleshooting from every angle

A design for how the agents troubleshoot in sfx-platform's desktop and web apps: never from one screen's word. The agent opens its dock in **Troubleshoot** on whatever the person is looking at, then works the question across every place that holds a piece of it (Explorer, Run analysis, the coding agent, Maintenance, the API catalogue, the workspace). It moves with the shell's own navigation, reads each screen through what that screen already reads, records each angle with its evidence whole, and holds every explanation to one rule:

- **A cause is established** when record angles from **two places** support it and none refutes it. One refutation strikes an explanation out.
- **Testimony points, rows settle.** A model's or a person's reading is kept as testimony and never counts toward a cause.
- **Missing isn't nothing.** Evidence that was never captured leaves its question unresolved, with the missing stretch named.
- **The person's word runs it.** The agent writes queries; only the person runs one, grants a secret or approves a fix.
- **A fix is checked from two places**, one of them the screen where the symptom showed.

The integrations it stands on are the ones sfx-platform has built: [coding agent](../../docs/coding-agent-integration.md), [SEJ engine](../../docs/sej-engine-integration.md), [Run Analysis](../../docs/run-analysis-integration.md), [capability experience](../../docs/capability-experience-integration.md), [API catalogue maintenance](../../docs/api-catalogue-maintenance-integration.md). Every screen the agent reads is that sibling design's own page, held in a frame and pressed by the agent's cursor, never redrawn here. The shell and the dock are the ones those designs share: circuit maintenance's stylesheet (its app, top bar, view bar, stage, lenses and tiles) and its repair agent's dock (`ag-dock`), here in Troubleshoot. This design's own stylesheets add only the frame and Explorer's run strip (`styles/troubleshoot.css`) and the dock's rows (`styles/dock.css`, the one sfx-platform takes).

**Its integration plan** is [docs/troubleshooting-integration.md](../../docs/troubleshooting-integration.md), written for sfx-platform's agent, with its coverage map (every scene, beat, hook, screen and capture) generated from this design's data. When a scene changes or a use case becomes a scene, run `node docs/integration/scripts/coverage.mjs` and the map and the plan's section are written again.

## Open it

```
node designs/troubleshooting/scripts/serve.mjs
```

Review page: http://127.0.0.1:4399/designs/troubleshooting/. A scene: `prototype.html?scene=estate-empty`. Fixture data only, no sign-in, no model called and no run admitted.

## The use cases

Ten, each entering from a different place and ending on a different fix ([data/uses.json](data/uses.json)). The check holds them diverse: no two share an entry and a fault, at least five entry places, at least six kinds of fix.

| Use case | Enters from | Read from | Scene |
|---|---|---|---|
| Maintenance can't read what it stands on | Maintenance | Maintenance, workspace, API catalogue, Explorer | `estate-empty` |
| A model said the statements run was locked | Coding agent | Coding agent, Run analysis, Maintenance | `claim-refuted` |
| The report never arrived | Explorer | Explorer, Run analysis, Maintenance | after confirmation |
| Reports got slower this week | Run analysis | Run analysis, Maintenance, API catalogue, Explorer | after confirmation |
| Callers refused since this morning's publish | API catalogue | API catalogue, Run analysis, coding agent, Maintenance | after confirmation |
| The statements read answers 401 | Explorer | Explorer, Run analysis, Maintenance, API catalogue | after confirmation |
| Did my run go through? | Explorer | Explorer, Run analysis | after confirmation |
| The experience shows a figure the run didn't return | Explorer | Explorer, Run analysis, Maintenance | after confirmation |
| A fixture run is caught at a contract | Maintenance | Maintenance, API catalogue, coding agent, Run analysis | after confirmation |
| Autopilot sent one repair back | the dock | Maintenance, Run analysis, coding agent | after confirmation |

Two scenes are built first, per the rule for a heavy visual that repeats: the owner tries them, and the other eight are written as data under the same contracts once the owner confirms.

- **estate-empty**: Maintenance › In the estate says it "could not read what it stands on". The page, the workspace's own reads, the session, the procedure behind the read (`evidence.list_run_summaries`, kept by API catalogue maintenance, cited by digest) and a query the person runs in the catalogue's SQL editor settle it: the person has no retained run, which is the page's empty state, not a refused read. A second finding: the procedure answers an unreadable bound the same way it answers no runs. The fix is the empty state (a need on the platform) and a first run from Explorer, checked on the run strip and in the estate.
- **claim-refuted**: the coding agent answered that run d58e2b30 was locked. Run Analysis's trace, lease and blocking chain and the statements circuit in Maintenance refute it and establish another run's lease as the cause; the morning's first quiet stretch stays unresolved because capture was down. The finding is recorded in Run Analysis and checked across every claim and back in the conversation.

## What it's made of

- [data/](data/): use cases, screens (what each place shows, framed or observed), an investigation per use case (explanations, angles and how each bears, findings, remedies, checks), scenes, the shell's words, the look, and the needs.
- [contracts/](contracts/): a draft schema for each; scenes share circuit maintenance's action and panel contracts.
- [js/](js/): `view.js` (the state, and the screens drawn with circuit maintenance's classes, pure), `mount.js` (the frame over each held screen), `player.js` (the shared scene player), `review.js`.
- [scripts/](scripts/): `bundle.mjs` puts the data together and holds it to the contracts; `serve.mjs`; `check.mjs`; `look.mjs` (screenshots for a walk).

```
node designs/troubleshooting/scripts/check.mjs
node designs/troubleshooting/scripts/look.mjs <out-dir> --only beats-estate-empty
```

`check.mjs` holds the data to its contracts and its references, the cited source to its digest, the narration to the speech policy, and replays every beat: each press must land on something drawn, each scene ends complete, every cause stands from two places and every fix is checked from the symptom's place.

## What the backend adds

[data/needs.json](data/needs.json), each with the beats that show it:

- **troubleshoot-dock** (sfx-platform): the dock's Troubleshoot mode, the angles ledger and the two-place rule.
- **page-reads** (sfx-platform): the shell keeps what each page read, so the agent reads a screen through its own reads.
- **estate-empty-state** (sfx-platform): In the estate draws its empty state when there's no retained run.
- **refuse-unreadable-bound** (API catalogue): the retained runs read refuses a bound it can't read instead of answering with no runs.
- **framed-pages** (sfx-platform): the agent presses parts of every place's page.
- **claims-read** (Run Analysis): claims and their findings are read by the dock.
