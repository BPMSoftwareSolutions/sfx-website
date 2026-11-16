# F1b: deriving and importing in the composer — review

**Status: revision 1 LANDED on 2026-11-16 (recording `96b052de-fbcd-41c4-8792-f3e8a415c95b`): `f817f09` is on main and in production.**

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-compose-orchestration-f1b-20261116` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `compose-orchestration-f1b-20261116` (retained in run `2a2484c9-7d60-f84a-b4ac-2eee9894db55`) |
| Recorded revision | **1** (record run `370309c6-a7ec-074b-e278-5f75b8765a9c`; read back in `c01802c3-57f9-1c30-072f-43bdbf6d2bfa`) |
| Recorded digest | `21de0815ea3247397bebc85980dfa4509f72ac9a7ec09fabf1dafbae8ef20d9e` (SHA-256 of `objective + NUL + stepsJson`) |
| Composition | Mission `flight-work/frontier-compose-orchestration-f1b-20261116/work/plan/mission.json`, built by `work/plan/mission.mjs`, composed by `scripts/flight/compose.mjs`; foundation `sidefx-flight-foundation` v2; plan `sha256:057803dfe5defef8374705189a8bdef18d1475b177eb04ab57231848e8f34e99` |
| The change it lands | Commit `535dceb5e0a4a67532c6f8351423f04ac4795ed3` and the commits before it that are not on the origin’s main: `535dceb` (Composer: a declaration read is approved in the composition's OV3 panel). The push also carries this revision’s plan commit |
| Review | run `eac968d4-6721-e419-c095-1f798565e71e` |
| Receipts, evidence and transactional data | `sfx-identity-database` |

## What you will see when it lands

On https://www.sidefx.io, signed in:

- **Derive from a call card** on either MSFT pursuit’s Orchestration tab:
  - https://www.sidefx.io/admin/workbench/network/runs/94573e62-be18-41c2-e323-8a39bb79d7a6?tab=orchestration
  - https://www.sidefx.io/admin/workbench/network/runs/be00f30a-389b-778e-3011-279cc8811b72?tab=orchestration
  The new composition opens with the declaration read’s approval card in its OV3 panel. The band names the read’s phase in plain words, and the canvas says what comes next instead of “Nothing on the canvas yet”.
- **Approve the read** in the panel. You come back to the composition, and the panel follows the read while it runs.
- **Apply the derivation** once it has finished. The canvas shows the capability’s operations in order, its steps and claimed calls, and the called capabilities as cards.
- **Importing a declaration** works the same way: its read is approved in the composer’s OV3 panel.
- **A composition derived before this change**, such as `mamovrlhk788w`, keeps its read in the separate conversation it was proposed in.

## Objective

Land the composer's derive and import fix with its screens: the declaration read proposed in the composition's own conversation and approved in its OV3 panel, the approval returning to the composition, the read's phase in plain words and the pending canvas saying what comes next, held to the CI checks and deployed.

## Steps

| Step | Purpose | Input | Acceptance | Establishes |
|---|---|---|---|---|
| `head` (after none) | Hold the working tree to the pinned change. | `{"check":"head","commit":"535dceb5e0a4a67532c6f8351423f04ac4795ed3","flightDir":"flight-work/frontier-compose-orchestration-f1b-20261116/","others":["README.md","docs/retirement-wealth-workshop-strategy.md","flight-work/frontier-retirement-wealth-strategy-20261116/","flight-work/frontier-avgo-repair-20261116/","flight-work/frontier-avgo-run-investigation-20261116/"]}` | `$.ok` equals `true` | `change-pinned` |
| `generate` (after `head`) | Generated files match the contracts. | `{"check":"generate"}` | `$.ok` equals `true` | `generated-current` |
| `typecheck` (after `generate`) | The project type-checks. | `{"check":"typecheck"}` | `$.ok` equals `true` | `types-hold` |
| `compat` (after `typecheck`) | Every changed contract is versioned against the base. | `{"base":"6f50dac17e550ae67937587cf8b56d85efc439d3","check":"compat"}` | `$.ok` equals `true` | `contracts-versioned` |
| `tests` (after `compat`) | Every test passes. | `{"check":"tests"}` | `$.ok` equals `true` | `tests-pass` |
| `push` (after `head`, `tests`) | Push the commit the head check held to main. | `{"check":"push","contains":"535dceb5e0a4a67532c6f8351423f04ac4795ed3"}` + ref from head $.head | `$.ok` equals `true` | `pushed` |
| `ci` (after `push`) | Watch the pushed commit's CI/CD run to its end. | `{"check":"ci"}` + commit from push $.remote | `$.ok` equals `true` | `ci-green` |
| `deploy` (after `push`, `ci`) | Production names the pushed build. | `{"check":"deploy"}` + commit from push $.remote | `$.ok` equals `true` | `deployed` |

Every step runs `flight-work/frontier-compose-orchestration-f1b-20261116/work/land/land.mjs` at `sha256:aff715337a3e1562b41b08f775e559ae182ab415eac17c5c0e1f914c341de9ae`.

## Obligations

- `change-pinned`: The pinned change 535dceb5e0a4a67532c6f8351423f04ac4795ed3 is what lands; every commit after it is this flight's own working files, and nothing uncommitted is foreign but another flight's work at the named paths.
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

## Estate review of revision 1

Verdict **CONFORMANT**.

No findings.

## Landing of revision 1: LANDED (2026-11-16)

- **Open.** Read `d3dc885f-0d1f-3f4a-3294-97c2e4c9975a` and verified the digest. Approved with the owner’s statement “approved” (`0bdcec56-d2c8-0125-7a1f-cb23e550a41b`, CLEARED). Began recording `96b052de-fbcd-41c4-8792-f3e8a415c95b` (`c9d44941-43e4-8e1f-586d-bedf12729c0e`).
- **Steps.** Every step passed.

  | Step | Result |
  |---|---|
  | `head` | `f817f09`. The others’ named paths were left uncommitted. |
  | `generate`, `typecheck` | Passed |
  | `compat` | Versioned against `6f50dac` |
  | `tests` | 711 of 711 (13:57:27 to 14:03:40Z) |
  | `push` | `f817f09` to main |
  | `ci` | CI/CD run 43881860512 succeeded: test, deploy-script-tests and deploy (14:03:43 to 14:11:36Z) |
  | `deploy` | Production `/healthz` reported build `f817f09392d0` |

- **Close.**
  - **Local work.** `local-b46fa224-c27b-45cc-9478-0dc6f04fd1aa` was retained and verified (material `sha256:be935c28…`). It holds the flight’s events and the discovery: the owner’s report, the root cause, the build agent’s report with its suite runs and screenshot digests, and the pre-flight gates and suite.
  - **Attachments.** 10 runs attached and none refused.
  - **Completion.** The recording was completed (`d1af0b30-33fa-ab7d-6623-d178d42a9517`) and read back (`d54c963b-4cbf-f305-5777-06ae28f1f0f3`).
- **Pages.** These are on https://www.sidefx.io, signed in:
  - Derive from a call card on https://www.sidefx.io/admin/workbench/network/runs/94573e62-be18-41c2-e323-8a39bb79d7a6?tab=orchestration or https://www.sidefx.io/admin/workbench/network/runs/be00f30a-389b-778e-3011-279cc8811b72?tab=orchestration.
  - Then, on the new composition: the read’s approval in its OV3 panel, the phase in the band, and Apply the derivation once it has finished.
