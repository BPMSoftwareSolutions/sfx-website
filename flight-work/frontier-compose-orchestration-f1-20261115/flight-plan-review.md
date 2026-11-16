# F1: compose orchestrations, slice 1 — review

**Status: revision 1 recorded, composed by the flight foundation v2. Estate review: CONFORMANT (0 findings). Execution awaits the owner’s authorization.**

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-compose-orchestration-f1-20261115` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `compose-orchestration-f1-20261115` (retained in run `422ceb50-9ff1-42de-2360-ee1ee03d0b29`) |
| Recorded revision | **1** (record run `4cca9c6e-50aa-eb32-57ed-94c151f4bb7a`; read back in `7b9cc4c6-9cf5-e32a-6815-307ac8ffbe48`) |
| Recorded digest | `f3662263af9b366dc69054a722af0ab08f1484fb2ae81da4a204f617c474ba4a` (SHA-256 of `objective + NUL + stepsJson`) |
| Composition | Mission `flight-work/frontier-compose-orchestration-f1-20261115/work/plan/mission.json`, built by `work/plan/mission.mjs`, composed by `scripts/flight/compose.mjs`; foundation `sidefx-flight-foundation` v2; plan `sha256:f29b0b94c68c5f494a398f6e4244d221e8a478afcc396c00cec4a5a3d0485f79` |
| The change it lands | Commit `9dcc82aeb9527cb8d5d84d67bd457e1d41cf2dbd` (slice 1 of [the plan](../../docs/compose-orchestration-plan.md): contracts, Ring 0, server and screens) |
| Review | run `d7fd026d-bbcc-b812-f716-330e735cd0a8` |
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
| `head` (after none) | Hold the working tree to the pinned change. | `{"check":"head","commit":"9dcc82aeb9527cb8d5d84d67bd457e1d41cf2dbd","flightDir":"flight-work/frontier-compose-orchestration-f1-20261115/"}` | `$.ok` equals `true` | `change-pinned` |
| `generate` (after `head`) | Generated files match the contracts. | `{"check":"generate"}` | `$.ok` equals `true` | `generated-current` |
| `typecheck` (after `generate`) | The project type-checks. | `{"check":"typecheck"}` | `$.ok` equals `true` | `types-hold` |
| `compat` (after `typecheck`) | Every changed contract is versioned against the base. | `{"base":"95d8d79987438cf97ab9a252c22bb895ecfe718d","check":"compat"}` | `$.ok` equals `true` | `contracts-versioned` |
| `tests` (after `compat`) | Every test passes. | `{"check":"tests"}` | `$.ok` equals `true` | `tests-pass` |
| `push` (after `tests`) | Push main. | `{"check":"push","contains":"9dcc82aeb9527cb8d5d84d67bd457e1d41cf2dbd"}` | `$.ok` equals `true` | `pushed` |
| `ci` (after `push`) | Watch the pushed commit's CI/CD run to its end. | `{"check":"ci"}` + commit from push $.remote | `$.ok` equals `true` | `ci-green` |
| `deploy` (after `push`, `ci`) | Production names the pushed build. | `{"check":"deploy"}` + commit from push $.remote | `$.ok` equals `true` | `deployed` |

Every step runs `flight-work/frontier-compose-orchestration-f1-20261115/work/land/land.mjs` at `sha256:a2fc2cf7a9a555e0296282417eb87b83e390adc51e973828c0f783b34a290b5c`.

## Obligations

- `change-pinned`: The pinned change 9dcc82aeb9527cb8d5d84d67bd457e1d41cf2dbd is what lands; nothing after it but this flight's own working files.
- `generated-current`: Every generated file matches its contracts.
- `types-hold`: The project type-checks.
- `contracts-versioned`: Every changed contract carries its new version against the base.
- `tests-pass`: Every test passes, the observed suites through rendered pages included.
- `pushed`: main on the origin is the landed commit.
- `ci-green`: The CI/CD run of the landed commit concludes success.
- `deployed`: Production names the landed commit's build.

## Constraints

- No estate change and no estate call but the flight's own recording.
- Push only through this plan's approval; every page it lands is listed in the landing.

## Estate review of revision 1

Verdict **CONFORMANT**.

No findings.
