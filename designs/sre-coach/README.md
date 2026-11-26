# SRE Coach (design)

A coach for the SRE dashboard (`designs/sre-dashboard`). A person asks a question. A model proposes one experiment. The dashboard's own engine runs it on a copy of the scenario and says what moved. The model then explains the result, held to the engine's numbers. The person keeps the experiment or restores the baseline.

This is a design. It never ships. Its prototype plays real recorded runs beside the live dashboard.

## Why

The owner: "We need model inference to accelerate and elevate learning, experimentation, and solutioning."

The coach does that inside the dashboard the learner already uses. The model speaks. The engine decides. Nothing the model says about a number is believed until the engine has computed it.

## Three states, kept apart

- **Proposed**: the model's testimony. A hypothesis, its evidence, the changes, the expected effects, the success criteria.
- **Evaluated**: the dashboard's engine. Deterministic. The same proposal at the same scenario gives the same result.
- **Explained**: the model again, held to the result's numbers. For several changes it is also held to what each change did alone (the attribution).

## Run it

Node alone, from the repository root.

```
node designs/sre-coach/scripts/serve.mjs [--port 4185]
```

It prints two addresses and serves on 127.0.0.1 only. Port P (default 4185) serves the design. Port P+1 serves the dashboard the prototype shows in its frame. Ctrl+C stops both. Only GET is answered.

- Review page: `http://127.0.0.1:4185/designs/sre-coach/`
- Prototype: `http://127.0.0.1:4185/designs/sre-coach/prototype.html`

The prototype's address takes these parameters:

- `session=<id>`: `reach-90` (the default), `explain-metric` or `limits`.
- `turn=<n>`: start at that turn. The earlier turns are already played, as recorded.
- `step=ask|runs|answer|result|explained`: stop there.
- `state=unavailable|stalled|refused|sign-in|limit`: draw that state.
- `theme=dark|light`: the theme (Dark by default). The Dark and Light toggle in the top bar also sets it on the dashboard frame.

Example: `prototype.html?session=reach-90&turn=4&step=explained`.

The server also answers four computed, read-only questions, under `/designs/sre-coach/api/`:

- `sessions`: every session's header.
- `facts?<scenario query>`: the goal, its parts, and the dashboard's values at that scenario.
- `validate?scenario=<query>&lever=<name>&to=<value>`: what the evaluator finds in a change.
- `config`: where the dashboard is.

Look at it as a person does, with screenshots and any page error:

```
node designs/sre-coach/scripts/look.mjs <out-dir> [--only walk,turn4,limits,refused,review] [--theme dark|light|both] [--width 1440] [--height 900]
```

It starts both servers on free ports and headless Chrome, and closes all of them when it ends. It exits 1 when a page threw. `CHROME` names the browser (a Mac's Google Chrome by default).

Hold the design, in seconds, with no browser and no estate:

```
node designs/sre-coach/scripts/check.mjs
```

The tools that need no browser:

```
node designs/sre-coach/scripts/evaluate.mjs <proposal.json> --scenario "<query>"      # run a proposal on a copy of the scenario
node designs/sre-coach/scripts/context.mjs "<query>" --ask "<words>"                  # the state the model is given, and its size
node designs/sre-coach/scripts/rules.mjs --wire                                       # the wire schemas and their sizes
node designs/sre-coach/scripts/rules.mjs <answer.json> "<query>"                      # the findings of an answer at a scenario
node designs/sre-coach/scripts/record.mjs <session-id> --ask "<words>" --baseline "<query>" [--keep]
node designs/sre-coach/scripts/record.mjs <session-id> --reexplain <turn>
node designs/sre-coach/scripts/record.mjs probe --offline <answer.json> <explanation.json> --baseline "<query>" --ask "<words>"
```

`record.mjs` without `--offline` is one live turn. It makes an estate run per call, through the installed `sfx-api` CLI, as the person signed in on this machine (`sfx-api login`). On this CLI the request goes in a file: `--input @file`, never standard input. The script does that for you. `SFX_API` names a different command (the checks use a stand-in, never the estate). A live turn is appended to the session. Never edit a recorded session by hand.

## Files and their contracts

Every contract is a draft in `contracts/`. A draft is not registered in the app yet. `check.mjs` holds each one.

- `data/coach.json`, under `coach.draft.schema.json`: the coach declared as data. The dashboard it coaches, the estate capability it asks, the lever roles, the goal, the starters, and every sentence the harness says.
- The model's answer, under `answer.draft.schema.json`.
- A proposal, under `proposal.draft.schema.json`.
- The evaluator's result, under `result.draft.schema.json`.
- The model's explanation, under `explanation.draft.schema.json`.
- `data/sessions/*.json`, under `session.draft.schema.json`: the recorded sessions.
- `data/panel.json`, under `panel.draft.schema.json`: every word the prototype and the review page show that is not from a session or `coach.json`. `coach.js` and `review.js` hold no English of their own. `check.mjs` proves every word they look up is declared, and every word declared is looked up.
- `prototype.html`, `coach.js`, `coach.css`: the prototype.
- `index.html`, `review.js`, `review.css`: the review page.
- `scripts/`: `serve`, `look`, `check`, `evaluate`, `context`, `rules`, `record` and `estate`.

## The sessions

Every model answer in them was made live by the estate's `ask-model` (deepseek-flash, on the staging estate) and held by the harness. Every result is the dashboard's engine. The harness reads the model's JSON, holds it to its contract and to the state, and sends what it found back into the same conversation as a new run, until the answer holds.

- **reach-90**, four turns:
  - 79 to 84, mixed.
  - 84 to 88, mixed.
  - 88 to 84, hurt. The coach proposed lowering the pod floor to raise saturation, which the formulas forbid. The evaluator caught it.
  - 88 to 90, helped, once the state carried the leverage (what each control alone makes of the goal from here).
- **explain-metric**, one turn. Queuing lifted the submissions' budget while request availability stayed at 99.998. That is the dashboard's population lesson, learned live.
- **limits**, one turn, explained twice. A two-change hypothesis took Health from 59 to 90. The first explanation credited the pods with what the timeout did. The evaluator now records what each change did alone, and the second explanation credits each correctly.

Every turn landed a contracted answer. Every accepted experiment evaluated. Every explanation's numbers held to the result. One evaluator note remains on reach-90 turn 2: an expected value, unconfirmed, that names nothing in the dashboard.

Also on record: the probe run `ac3675cc-a8e8-4793-85c5-0daccd684839` (37.2 s, 159/80 tokens), and the first answer run, `f07cdf74-6414-4558-9409-0a2948c29010`, which the estate marked `RESPONSE_FORMAT_NOT_SATISFIED`.

## What the runs taught the design

- **A refused format still carries the text.** The estate marks an answer its own format check refuses as `RESPONSE_FORMAT_NOT_SATISFIED`, but it still carries the model's text. The harness reads that text and sends its own findings back, as the app's conveyor does (run `f07cdf74`).
- **Give the coach numbers for each control.** Without them it guessed wrong (reach-90 turn 3). The state now carries the leverage, computed by the evaluator in about 3.5 s. Asked again, the coach reached 90 (turn 4).
- **Credit each change for what it did.** The evaluator records the attribution, and the explanation must name each moved value's drivers (limits turn 1, first explanation).
- **A gap no rule catches yet.** In explain-metric the coach paired "error budget left 89 %" with request availability. The budget belongs to submission success. A review station that checks each claim's population is proposed for the build.

## What it costs

- Per turn: 1 to 3 answer runs and 1 to 3 explain runs. Each takes about 40 to 50 s, with 5,000 to 9,000 tokens in and 500 to 900 out.
- The state is about 22 KB at the reach-90 scenario. The leverage is 5.8 KB of that, and takes 3.5 s to compute.
- The evaluator takes about 75 ms a render. An experiment is 2 renders, plus one more per change for the attribution.
- Stored per turn: the question, the answer, the result and the explanation, by run id and digest. No copy of the report, and none of a model's raw output.
- Each run counts in the person's hourly admissions (30 an hour today). A turn takes 2 to 6.

## What the build adds

- The lever roles, the goal and the coach declaration become workspace contract members and policy: the app's contracts, registered and versioned.
- The evaluator's pieces (diff, success, attribution, leverage) go in the workspace engine, `src/lib/workspace`: one generic piece for every workspace.
- The loop reuses the Scene Builder's `sceneAgent` with two stations (answer, explain) under the coach policy. It admits the estate's `ask-model` as the person through the existing admission, output and evidence operations. No new sfx-api operation.
- A POST intent on the dashboard's route (ask, run experiment, keep, restore), with the redirect-and-refresh pattern the Scene Builder uses.
- Stores for coach sessions, calls and experiments. They hold a scenario by its query and every model answer by run id and digest.
- The panel becomes a tab of the dashboard's right panel.
- The pod floor control moves into the app's dashboard.
- The observation facts and the panel's view data are pinned as contracts first (AGENTS.md rule 7).
- Then the live verification plan runs again, in the app, through the owner's proof.

## In the app

The coach is built into the Learning Studio's SRE dashboard (`/admin/workbench/p/learning-studio/learning/sre-dashboard`) as the first section of the right panel (`#coach`). Nothing here was changed to build it; this folder stays the design and its recorded sessions.

- **Declaration and words:** `src/content/workspaces/coaches/retail-settlement-sre.json` (levers' roles, the goal, the starters) and `src/policy/workspace-coach.json` (the model binding, the stations' lines, every word). Contracts are under `contracts/workbench/workspace-coach/`, `contracts/content/workspace-coach.schema.json` and `contracts/policy/workspace-coach.schema.json`. The pod floor is now an input of the app's dashboard.
- **Engine:** `src/lib/workspace/coach.js` (leverage, evaluation, attribution, the answer and explanation rules), generic over the declaration.
- **Server:** `src/server/workbench/workspace-coach.js`, the `coach-ask`, `coach-run` and `coach-new` intents of the dashboard's route in `admin.js`, and the shared admit-poll-read in `estate-call.js`. A question admits one `ask-model` run as the person; viewing and polling admit nothing.
- **Panel:** `src/views/workbench/workspace-coach.js`, styled in `public/css/workbench-workspace.css`, no script.
- **Examples:** `node scripts/contracts/coach-examples.mjs` writes the contracts' examples from `data/sessions/`; `--check` holds them.

To try it: start the local proof (`node scripts/proof/local.mjs`), sign in, open the SRE dashboard and find the coach section at the top of the right panel. Click a starter or ask, wait while the page refreshes itself, then Run experiment. The dashboard beside it shows the experiment, and "Back to the baseline" returns. The live walk of one turn is `scripts/learning/walk-sre-coach.mjs` (usage at its top); it admits real runs, so it is run only on the owner's word.

## Open

- The population review station (a System One station, typed) is proposed, not built. No rule catches the explain-metric mistake yet.
- The state is about 22 KB at the reach-90 scenario and can pass 12 KB of context. How the build holds that is not decided here.
- The pod floor is an input of the app's dashboard now, so capacity is a lever the coach can change there too.
- **Scaling is configuration (2026-11-26).** The dashboard design's compute card now carries its pick's settings: the fewest, the most, the share busy it scales out at, the size and the requests one holds at once, and the queued calls' workers ([the dashboard's README](../sre-dashboard/README.md#scaling-is-configuration)). Each is an engineering control in `data/coach.json`, so the leverage shows the coach what each does alone and a proposal names them as it names a decision. Its experiment is the dashboard's own address, which draws the settings on the card as the proposal set them. At the reach-90 situation, on the design's generated signals, the evaluator takes "Pod size 2 vCPU · 4 GiB and queued partner calls" from 77 to 91 at 96 vCPU-hours a day, where "Fewest pods 10" reaches 84 at 240. `transactions` gained its role (situation), which the check had found missing. The state at the defaults is now 32.5 KB (it was 22.9 KB). No live turn was recorded on the new levers: that is one `record.mjs` turn, run on the owner's word.
- The prototype plays recorded results. Only the dashboard frame is evaluated live. `check.mjs` proves each recorded result recomputes equal.
- "Ask this next" plays the next recorded turn. It says "Not recorded yet" when there is none.
- Two lesson run ids on the review page are a reading of the data (limits turn 1, calls 5 and 7; the explain-metric answer run).
- The dashboard is a full-width three-pane page, so it looks cramped in the frame at 1440 px.
