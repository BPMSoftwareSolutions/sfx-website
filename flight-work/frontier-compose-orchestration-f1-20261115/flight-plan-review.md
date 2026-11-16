# F1: compose orchestrations, slice 1 — review

**Status: revision 2 LANDED on 2026-11-16 (recording `e2f1d24c-d9a4-4045-82da-bbadee66c6da`): `41643e7` is on main and in production. Revision 1 stopped at `tests` (below).**

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-compose-orchestration-f1-20261115` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `compose-orchestration-f1-20261115` (retained in run `03694592-f68b-a0bf-7758-c420aa430398`) |
| Recorded revision | **2** (record run `cd2bed15-de2e-b958-b5c3-3c2cb54f3933`; read back in `6275cf44-472c-c4a9-b738-fe3e239fb251`) |
| Recorded digest | `d5531499cd53a9d57d217970e264713afa8ed8e17e0748795f515ce992f3a555` (SHA-256 of `objective + NUL + stepsJson`) |
| Composition | Mission `flight-work/frontier-compose-orchestration-f1-20261115/work/plan/mission.json`, built by `work/plan/mission.mjs`, composed by `scripts/flight/compose.mjs`; foundation `sidefx-flight-foundation` v2; plan `sha256:e9b02eecf39cef3631dcef86be9c1aedc8c10946e1ea0f5be72e20c504c1b897` |
| The change it lands | Commit `ce9cfca465912080b9e37622d4e0e40688e51e06` and the commits before it that are not on the origin’s main: `081ed30` and `c2d5414` (the plan); `9dcc82a`, slice 1 of [the plan](../../docs/compose-orchestration-plan.md) (contracts, Ring 0, server and screens); `609aadc` (revision 1’s plan); `ce9cfca` (the evidence session). The push also carries this revision’s plan commit |
| Review | run `ffa5a2d3-d191-9e31-1a80-646e62680ac0` |
| Receipts, evidence and transactional data | `sfx-identity-database` |

## What you will see when it lands

On https://www.sidefx.io, signed in:

- **The orchestration of any OV3 run**: the run page’s new Orchestration tab. Your two MSFT pursuits of 2026-11-12:
  - https://www.sidefx.io/admin/workbench/network/runs/94573e62-be18-41c2-e323-8a39bb79d7a6?tab=orchestration
  - https://www.sidefx.io/admin/workbench/network/runs/be00f30a-389b-778e-3011-279cc8811b72?tab=orchestration
  Every call from OV3 down to the page scrapes, its kind and time; open a capability for its steps and calls; the outline.
- **Derive a composition** from any call card (the act by default): the import read is proposed in the composition’s conversation; approve it, and the composition opens with its scenario: the capability’s operations in order, steps and claimed calls, the called capabilities as cards.
- **An operation inspected**, **the claims compared with a run** (`?compare={run}`), **the outline** (`?outline=1`) and **the review page** with the claims beside the existing promotion.

## Objective

Land slice 1 of compose orchestrations with its screens: the orchestration of any run, deriving a composition from a call, its claims, their comparison with a run, and review, held to the CI checks and deployed.

## Steps

| Step | Purpose | Input | Acceptance | Establishes |
|---|---|---|---|---|
| `head` (after none) | Hold the working tree to the pinned change. | `{"check":"head","commit":"ce9cfca465912080b9e37622d4e0e40688e51e06","flightDir":"flight-work/frontier-compose-orchestration-f1-20261115/","others":["README.md","docs/retirement-wealth-workshop-strategy.md","flight-work/frontier-retirement-wealth-strategy-20261116/"]}` | `$.ok` equals `true` | `change-pinned` |
| `generate` (after `head`) | Generated files match the contracts. | `{"check":"generate"}` | `$.ok` equals `true` | `generated-current` |
| `typecheck` (after `generate`) | The project type-checks. | `{"check":"typecheck"}` | `$.ok` equals `true` | `types-hold` |
| `compat` (after `typecheck`) | Every changed contract is versioned against the base. | `{"base":"95d8d79987438cf97ab9a252c22bb895ecfe718d","check":"compat"}` | `$.ok` equals `true` | `contracts-versioned` |
| `tests` (after `compat`) | Every test passes. | `{"check":"tests"}` | `$.ok` equals `true` | `tests-pass` |
| `push` (after `head`, `tests`) | Push the commit the head check held to main. | `{"check":"push","contains":"ce9cfca465912080b9e37622d4e0e40688e51e06"}` + ref from head $.head | `$.ok` equals `true` | `pushed` |
| `ci` (after `push`) | Watch the pushed commit's CI/CD run to its end. | `{"check":"ci"}` + commit from push $.remote | `$.ok` equals `true` | `ci-green` |
| `deploy` (after `push`, `ci`) | Production names the pushed build. | `{"check":"deploy"}` + commit from push $.remote | `$.ok` equals `true` | `deployed` |

Every step runs `flight-work/frontier-compose-orchestration-f1-20261115/work/land/land.mjs` at `sha256:f6a24f50c683c1b7708723f14a33c9562154e27660e63842cc3e4fd2b88df8ff`.

## Obligations

- `change-pinned`: The pinned change ce9cfca465912080b9e37622d4e0e40688e51e06 is what lands; every commit after it is this flight's own working files, and nothing uncommitted is foreign but another flight's work at the named paths.
- `generated-current`: Every generated file matches its contracts.
- `types-hold`: The project type-checks.
- `contracts-versioned`: Every changed contract carries its new version against the base.
- `tests-pass`: Every test passes, the observed suites through rendered pages included.
- `pushed`: main on the origin is the commit the head check held, which contains the pinned change.
- `ci-green`: The CI/CD run of the landed commit concludes success.
- `deployed`: Production names the landed commit's build.

## Constraints

- No estate change and no estate call but the flight's own recording.
- Push only through this plan's approval; every page it lands is listed in the landing.
- Another flight's uncommitted work in this checkout (the named paths) is left as it is: no check reads it, and it is not changed, committed or pushed.

## Estate review of revision 2

Verdict **CONFORMANT**.

No findings.

## Revision 1: STOPPED at `tests` (2026-11-16)

- **Open.** The first open, at 10:53:41Z, ended at `read-flight-plan` with `SESSION_EXPIRED` before any run: no approval, recording or push. The owner signed in again. The second open at 10:56:27Z read the plan (`82153374-9e57-a855-9083-c3b546bb435f`) and verified its digest. It was approved with the owner’s statement “approved” (`519b514d-a0d5-e1c4-e423-2dbfd2e07e56`, CLEARED) and began recording `dd866fd2-3340-403d-938b-0a17ba35f61c` (`04b04716-8937-9514-da6f-9c4501d6f560`).
- **Steps.** `head`, `generate`, `typecheck` and `compat` passed: 465 contracts were versioned against `95d8d79`. `tests` failed at 11:01:28Z after 259 s. It counted 538 tests: 537 passed and 1 failed. The failure was the observed suite’s parent test, “every observed contract holds for everything the running site emits”, which ended before its 173 subtests ran. The check kept only the output’s last 2,400 characters, which did not reach the failure, so its cause was not retained. `push`, `ci` and `deploy` did not run, and nothing was pushed.
- **Close.** `register-run-evidence` (`904132bb-0458-1747-d80c-46a1d83b1d73`) was refused with `EVIDENCE_SESSION_REQUIRED`, because the shared evidence helper named the session of the previous sign-in. The flight’s local work was not retained and its runs were not attached. The recording was completed with the STOPPED landing (`b604b834-a611-1c41-b887-f9d12652ea88`, read back in `3cec74db-13c3-834e-5126-6e7fb7996134`), which names the open runs and every step’s output.

## Discovery between revisions 1 and 2

This work ran on 2026-11-16 from the session’s scratchpad. Its scripts are now in `work/diagnose/`, and its outputs are retained with revision 2’s local work, not kept on disk.

- **The failure did not recur.** The registered test files passed 711 of 711, both from the shell (428 s) and through the tests check’s own invocation (402 s, `work/diagnose/tests-like-land.mjs`). The observed suite alone passed 174 of 174. Revision 1’s run (259 s) was full length: full runs took 235 to 254 s on 2026-11-15 and 402 to 428 s on 2026-11-16. Its failure therefore came at or near the end of the crawl, in the crawl itself or in the check that runs between the crawl and the subtests.
- **Candidate causes, none shown.**
  - Memory. The observed suite’s process peaked at 3,277 MB of heap against a 4,144 MB limit, at its end (`work/diagnose/heap-sampler.cjs`), with its working set paged (15.7 GB RAM, 2.2 GB free). No `node.exe` crash or low-memory event appears in the Windows logs for 10:56 to 11:03Z.
  - Timing. The crawl’s real-time waits include `until()` in `test/helpers/workbench-admin.js`, bounded at 8 s, which a loaded machine can exceed.
- **CI registration.** GitHub registered this repository’s CI/CD runs 1 to 3 s after the pushes of 2026-11-13 to 15. Revision 1’s `ci` check would have looked once, about 2 s after its push.
- **Another flight’s work in this checkout.** Uncommitted files appeared here from 11:14Z, belonging to `frontier-retirement-wealth-strategy-20261116`, whose mission is not to push: `README.md`, `docs/retirement-wealth-workshop-strategy.md` and its flight folder. No check reads them. No test or helper reads `README.md`, `docs/` or `flight-work/`, `tsconfig.json` includes only `src/**/*.js` and `server.js`, and the contract scripts read only `contracts/`.

## What revision 2 changes

- **The pinned change, `ce9cfca`.** The shared evidence helper retains work under the client’s current session (`estate.mjs` `session()`).
- **`land.mjs`**, at the digest every step names:
  - `head` accepts uncommitted changes only at the other flight’s named paths. Committed, they would be foreign.
  - `tests` keeps each failing test’s TAP block, the end of its stderr and the end of its output.
  - `push` sends exactly the commit `head` held, bound from its output, rather than whatever `main` is by then.
  - `ci` looks the run up every 5 s until it is registered, for up to 2 minutes.
- **`fly.mjs`.** It retains this discovery with the flight’s local work and attaches revision 1’s runs, which revision 1’s close could not attach, as evidence revision 2 was planned from.

## Landing of revision 2: LANDED (2026-11-16)

- **Open.** Read `4089faf9-c7f1-0975-51dd-c995caf5a75c` and verified the digest. Approved with the owner’s statement “approved” (`35cac9e0-1504-54a1-c168-debe7ba4f921`, CLEARED). Began recording `e2f1d24c-d9a4-4045-82da-bbadee66c6da` (`47b1b7f8-f4f5-0972-4694-f1aa5c54c586`).
- **Steps.** Every step passed.

  | Step | Result |
  |---|---|
  | `head` | `41643e7`, 9 files after the pinned change, none foreign. The other flight’s 8 paths were left uncommitted. |
  | `generate`, `typecheck` | Passed |
  | `compat` | 465 contracts versioned against `95d8d79` |
  | `tests` | 711 of 711 (11:45:18 to 11:52:42Z) |
  | `push` | `95d8d79..41643e7` to main |
  | `ci` | CI/CD run 43861585580 succeeded: test, deploy-script-tests and deploy (11:52:47 to 12:03:23Z) |
  | `deploy` | Production `/healthz` reported build `41643e7f6ff7` |

- **Close.**
  - **Local work.** `local-45eb197a-3a6e-464b-a90b-126d9ee45c28` was retained and attached, with the flight’s events and the discovery between revisions.
  - **Attaching stopped early.** It stopped at `FLIGHT_RECORDING_RUN_CONFLICT` (attach run `d927b9dc-b3ee-6a51-43fd-a4157ad8a203`): revision 1’s begin run `04b04716` already belongs to revision 1’s recording, because `begin-flight-recording` attaches its own run.
  - **Attached** to `e2f1d24c`: revision 1’s planning runs (`422ceb50`, `4cca9c6e`, `7b9cc4c6`, `d7fd026d`), revision 1’s plan read and approval (`82153374`, `519b514d`), and revision 2’s begin run.
  - **Retained but not attached:** revision 1’s close runs (`904132bb`, `b604b834`, `3cec74db`), revision 2’s planning runs (`03694592`, `cd2bed15`, `6275cf44`, `ffa5a2d3`), and revision 2’s plan read and approval (`4089faf9`, `35cac9e0`). Linking them, and changing the helper to try every attach and skip runs the estate attaches itself, is planned work for F2.
  - **Completion.** The recording was completed with the LANDED landing (`75e5a604-f96d-f1ed-0385-2e88732078f0`, read back in `3384e75e-00a7-f768-59d0-f1a7a5c5c2e2`).
  - **After the landing.** One read of each run’s recording through `sql-database-reader` (`227d86ff-8e28-e27c-42dc-8a15151a77df`) produced the attachment state above.
- **Pages.** These are on https://www.sidefx.io, signed in:
  - https://www.sidefx.io/admin/workbench/network/runs/94573e62-be18-41c2-e323-8a39bb79d7a6?tab=orchestration
  - https://www.sidefx.io/admin/workbench/network/runs/be00f30a-389b-778e-3011-279cc8811b72?tab=orchestration
  - https://www.sidefx.io/admin/workbench/compose: derive from a call card, then the composition with `?inspect=operation&op=`, `?compare={run}`, `?outline=1` and `/review`
