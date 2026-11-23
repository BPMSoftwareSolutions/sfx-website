# How a change ships

The owner, 2026-11-17: “we need a way to prove this out locally instead of pushing, deploying, and releasing first. We need an efficient SDLC.”

Every push to `main` deploys to production, and takes 9 to 15 minutes from the push to the new build serving (the CI runs of 2026-11-16 and 17). So a push is never how a change is tried. A change is proven on your machine, in the app, against the real estate, and then pushed once.

## The stages

| Stage | Who | What | Cost |
|---|---|---|---|
| 1. Design | The agent; you approve | A change to what someone sees or does starts as screens in `designs/<name>/` and the contracts that pin them ([AGENTS.md](../AGENTS.md) rule 7) | Nothing in the estate |
| 2. Build | The agent | Built to the approved contracts | |
| 3. Check | The agent | The checks the change can affect, once ([testing.md](testing.md#1-what-runs)), then a walk of what it changed, in the app, seen working (below) | About 16 seconds; about 6 minutes more when behavior can change; a walk costs what its steps cost in the estate |
| 4. Prove locally | You | `node scripts/proof/local.mjs`, then the change in the app at `http://localhost:3000` | Only what the stages you walk cost in the estate, the same as in production |
| 5. Push | The agent, on your word | One push per proven change: CI runs every gate, builds the image, deploys, and waits for the new build | 9 to 15 minutes |
| 6. Look in production | You | Open what changed, once | |

A problem found in stage 4 is fixed, checked and proven again locally: the app restarts on every save, so the loop takes seconds. It is never pushed to be tried. Documents, contract annotations and changes to checks alone skip stage 4, because nothing in them shows in the app.

## The local proof

Sign in to Azure once (`az login`): the estate database signs you in with it. Then:

```powershell
node scripts/proof/local.mjs    # then sign in at http://localhost:3000/admin/sign-in
```

| Real | On your machine |
|---|---|
| The SideFX API production uses, with your own SideFX sign-in | This app's own documents: conversations, compositions, run accounts and sessions, in `data/proof` |
| The estate database production uses, as your Azure sign-in (`az login`); production uses its SQL login | |

- **What you do there is real.** A capability you declare stays declared in the estate, and a run you approve runs and stays among your runs. Nothing is copied anywhere.
- **Nothing reaches production's documents.** The proof switches Azure storage off, so a local build never writes a document the deployed site would have to read.
- **A fresh `data/proof` holds none of production's documents:** no runs listed, and none of your conversations, compositions or published outcome views (an outcome is drawn from its field names until a view is published here). On OV3 network → Runs, open a run with **Inspect a run by its id**; from then on it is listed. Delete `data/proof` to start over.
- **A saved change restarts the app** and you stay signed in: the session and form keys are made for each proof, in memory, and are never written or shown. **Ctrl+C stops it.**
- **What it can't show** is production's storage and identities. The deploy checks those itself (`/healthz` must report the new build, `/healthz/ready` the Azure store), and stage 6 is your look.

The settings are [`.env.proof`](../.env.proof). It holds no secrets, and CI checks it against `contracts/env-proof.schema.json`. The launcher is [`scripts/proof/local.mjs`](../scripts/proof/local.mjs).

## Who does what

- **An example you give is the requirement.** What it shows is designed and built as shown. An agent doesn't drop part of it on its own reading of a standard. Where the example seems to conflict with a standard, the agent asks you before the design goes further. The owner, 2026-11-19, on a spatial design that replaced the physical objects of the owner's example with flat cards: “Are you telling me you don't see these physical objects in the original example I gave you?? These are the objects we need to use and the experience needs to look like this. How was this ignored??”
- **Design work stays on the design surface.** While a change is a design, every file it touches is under `designs/<name>/`. The repository's own `scripts/`, `src/`, `test/` and `contracts/` are left alone, even to prepare for a build that has not been approved. The owner, 2026-11-22, on a promote script changed during a design: “Don't do unnecessary shit”, “Use the design surface only” and “Don't touch scripts folder outside of the design surface.”
- **A heavy visual is tried on two pages first.** When a design's visual repeats across many pages, the agent builds it on two pages that carry it, plus anything you need to see all of its parts, and stops there. You try those pages and say what's off before any compute goes into the rest. Once you confirm them, their contract is the approved one. Every other page is then its own data (the JSON of each visual) under that contract, built and verified cheaply by computation ([testing.md rule 9](testing.md#2-rules-for-every-test)). The owner, 2026-11-19: “With something as heavy as this, dealing with numerous pages, the user needs to at least experience what the design of 2 pages containing the visuals will look like. This way, the user has the ability to chime in if there is something off … Once the user verifies, then all testing and development beyond that should be stupid cheap because the UX is aligned with the contract of the first two pages that the user confirms, and everything else can be data-driven through the JSON for each visual under that approved contract.”
- **A build draws the approved design's own data.** The JSON the design pinned under its contracts moves into the app as content and policy data, registered like every other data file. The build puts no estate delivery or authoring step in front of it that the design did not have. The owner, 2026-11-20, on a build plan that sent the mechanics' vocabulary through the estate first: “You've already generated the JSON data contracts for the mechanics, so I don't see what the problem is and why estate authoring was even brought up.”
- **The agent runs no crawl.** A correction comes straight back: the agent makes it, runs only the cheap checks it can affect (the generation, type and version gates, the critical tests, the data tests, in seconds), walks the one flow it changed (next) and hands it back, and you verify it by using it. The owner, 2026-11-20, on a change held back for a crawl (an agent out there crawling, not the test suite): “All that time crawling web pages is silly when we are already contract driven. Just make the change and let me verify.” And: “STOP CRAWLING!!!”
- **A change to a flow that runs on inference starts with its live verification plan.** Where what the change does depends on a model's answers (the Scene Builder's agent loop, any conveyor of model calls), local checks can only prove what the code does with answers it is handed. So before building, the agent states the live run it will make: which description or request, through which steps, what each step should show in your run table, what failure looks like and what it will do then, and what counts as working. It makes that run as early as the change can, and again before the handback, and reports what the run showed, not what the checks showed. The owner, 2026-11-21, on a rework begun with local refactors and tests and no live run: “What we've built depends on inference, so live verification is critical.” And: “How are we starting a development cycle with no live verification plan??”
- **Checks passing is not done: the agent sees its change work.** Before it hands a change back, the agent walks the flow it changed, in the app, as you would, and sees it work; a fix to something you reported walks what you did. A walk is that one flow, not a crawl and not a run of the observation tests, and it costs what its steps cost in the estate. Where the flow needs your identity, it uses the session your `sfx login` keeps on this machine, handed to the walk on stdin and never shown, written or ended, in an app of its own beside your proof, so your proof and its documents are untouched; it never asks for your password. [`scripts/learning/walk-scene-builder.mjs`](../scripts/learning/walk-scene-builder.mjs) walks the Scene Builder. The owner, 2026-11-21, on a fix handed back with its checks passing but not tried: “Were you able to test it out and see it work?” … “Then you're not done.” And, on how the agent would sign in: “I'm already signed in on the CLI.”
- **The agent** designs, builds and checks. It starts the proof once to see that it starts, stops it, and hands over what changed and which stages to walk. The command it hands over is the one it ran, exactly: `node scripts/proof/local.mjs`, with Node alone, because npm is broken on your machine ([deploy.md](deploy.md)). It never asks for your password, and it derives, customizes or promotes nothing for your proof ([AGENTS.md](../AGENTS.md) rule 16): its walk runs beside your proof, not in it.
- **You** prove the change in the app and say when to push. You are the one who confirms an implementation, by using it. The owner, 2026-11-18: “I don't need some agent confirming the implementation. I am the one that confirms the implementation through direct experience.” So once stage 3's checks pass and its walk works, no agent reviews or confirms the implementation: the agent hands it over for stage 4. The owner, 2026-11-19, on a build that queued a gap review, three judges and deliberate breaks of the page to test its new checks: “That's too long. This sounds like a lot of stuff I can do myself to verify instead having the agents take on the world of verification.” The agent's share of verification is stage 3: its checks and its walk. It adds no stage of its own before the handover: no reviewer, judge or critic, and no breaking the page to test a check. The checks are schema-bound and deterministic ([testing.md](testing.md#1-what-runs)).
- **The push is the agent's last step.** It pushes on your word and moves on; you watch CI, the deploy and production (stages 5 and 6). The owner, 2026-11-19: “don't monitor ci/cd. I'll take care of that.”
- **A handoff that names a local address** says which kind it is: the local proof (your sign-in, the real estate) or a preview with fixture data and a fake identity.
