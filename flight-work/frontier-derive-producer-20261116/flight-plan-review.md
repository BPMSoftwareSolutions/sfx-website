# Whole-run compositions derive and promote what produced the outcome — review

**Status: revision 1 recorded, composed by the flight foundation v2. Estate review: CONFORMANT (0 findings). Execution awaits the owner’s authorization.**

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-derive-producer-20261116` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `derive-producer-20261116` (retained in run `7cb821de-fe05-7422-5d27-3647c9eecedc`) |
| Recorded revision | **1** (record run `4097108c-bcaa-c0ee-62b3-80ed9e1d9b82`; read back in `beec1df8-2e14-a1cc-bb03-53742b4a5163`) |
| Recorded digest | `f80eccea94076f4394e62212dddf7fa62c4f0fbc6dfb27af55d46e9d22dea6ed` (SHA-256 of `objective + NUL + stepsJson`) |
| Composition | Mission `flight-work/frontier-derive-producer-20261116/work/plan/mission.json`, built by `work/plan/mission.mjs`, composed by `scripts/flight/compose.mjs`; foundation `sidefx-flight-foundation` v2; plan `sha256:50976be11f2998b20dd77209384634d361ed3d005c1dd9664aabf5490a381f9d` |
| The change it lands | Commit `3d09cb967c41f206a5d645aeab6c800543b5741e` and the commits before it that are not on the origin’s main: `3d09cb9` (Whole-run composition: derive and promote what produced the run's outcome, not its root). The push also carries this revision’s plan commit |
| Review | run `91b8949f-195e-7740-c6f8-3e6f0de4222d` |
| Receipts, evidence and transactional data | `sfx-identity-database` |

## What you will see when it lands

On https://www.sidefx.io, signed in:

- **Derive a composition** on the run’s Orchestration tab takes the whole run:
  - https://www.sidefx.io/admin/workbench/network/runs/34193871-4572-f179-b63c-a192a3714ebc?tab=orchestration
  Its sheet says what it starts from: what `act` called, `generate-executive-financial-report`, which is what produced this run’s outcome. It no longer reads the router, `request-capability-from-objective-v3`.
- **The new composition** opens with the band “Deriving from run …”, the declaration read waiting for your approval in its OV3 panel, and the whole captured run (55 executions) below it.
- **Approve the read**, then **Apply the derivation**. The canvas shows that capability’s 18 operations in order with its 6 claimed calls and their cards; the captured run stays below them.
- **Review** says what stands before the promotion at every stage (a read to approve, a read to apply), with the button for it, instead of leaving the promotion form out. Once the derivation is applied it shows **Propose promotion**, and what it promotes is `generate-executive-financial-report`.
- **Compositions made today before this change** keep what they hold. A whole run kept without a declaration (such as `m0mltqnw97dlf`) shows **Propose the declaration read** on its page and on Review. One whose pending read is still the router’s (such as `mttr9zfc4lgdu`): cancel that read in its OV3 panel and the band offers **Derive again**, or delete the draft and derive again from the run. A draft that already applied the router’s declaration would promote the router: delete it.

## Before this plan was recorded

The review of commits `89f2faf`, `a73e89c` and `10ba872`, this change and its checks were done at the owner’s request before this plan existed: local work only, and no estate call but a check of the CLI session. The change is the pinned commit; this plan lands it. Its checks before the commit: generation, the type check, the contract version gate against `cd678fd`, and the full suite (713 of 713). The review read 4,904 documents written by the pre-change code back through the current storage boundary in a scratch copy outside `flight-work` (none unreadable); that copy is not part of this flight’s folder.

## Objective

Land the whole-run composition fix with its screens: a whole-run derivation keeps the run and reads, derives and promotes the declaration of what produced the run's outcome (the root's call that reached the capability the run's output names), never its root's router; the composer and the review say what stands before the promotion and offer it; held to the CI checks and deployed.

## Steps

| Step | Purpose | Input | Acceptance | Establishes |
|---|---|---|---|---|
| `head` (after none) | Hold the working tree to the pinned change. | `{"check":"head","commit":"3d09cb967c41f206a5d645aeab6c800543b5741e","flightDir":"flight-work/frontier-derive-producer-20261116/","others":["flight-work/frontier-derive-inspect-20261116/","flight-work/frontier-derive-root-20261116/","flight-work/frontier-promote-inquiry-20261116/"]}` | `$.ok` equals `true` | `change-pinned` |
| `generate` (after `head`) | Generated files match the contracts. | `{"check":"generate"}` | `$.ok` equals `true` | `generated-current` |
| `typecheck` (after `generate`) | The project type-checks. | `{"check":"typecheck"}` | `$.ok` equals `true` | `types-hold` |
| `compat` (after `typecheck`) | Every changed contract is versioned against the base. | `{"base":"cd678fd68e2d3e130419d66fc8f1d5f9fa58f129","check":"compat"}` | `$.ok` equals `true` | `contracts-versioned` |
| `tests` (after `compat`) | Every test passes. | `{"check":"tests"}` | `$.ok` equals `true` | `tests-pass` |
| `push` (after `head`, `tests`) | Push the commit the head check held to main. | `{"check":"push","contains":"3d09cb967c41f206a5d645aeab6c800543b5741e"}` + ref from head $.head | `$.ok` equals `true` | `pushed` |
| `ci` (after `push`) | Watch the pushed commit's CI/CD run to its end. | `{"check":"ci"}` + commit from push $.remote | `$.ok` equals `true` | `ci-green` |
| `deploy` (after `push`, `ci`) | Production names the pushed build. | `{"check":"deploy"}` + commit from push $.remote | `$.ok` equals `true` | `deployed` |

Every step runs `flight-work/frontier-derive-producer-20261116/work/land/land.mjs` at `sha256:b3e137d32b4508c4e5c5b5575209757320fe25be481fbcfac64bac9883bff113`.

## Obligations

- `change-pinned`: The pinned change 3d09cb967c41f206a5d645aeab6c800543b5741e is what lands; every commit after it is this flight's own working files, and nothing uncommitted is foreign but other flights' working folders at the named paths.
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
- Other flights' working folders in this checkout (the named paths) are left as they are: no check reads them, and they are not changed, committed or pushed.

## Estate review of revision 1

Verdict **CONFORMANT**.

No findings.
