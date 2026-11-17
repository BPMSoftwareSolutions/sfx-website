# Composition is by reference: the violation recorded and the policy set — review

**Status: revision 1 LANDED on 2026-11-17 at 00:37 UTC (recording `74b1968b-de87-453f-936f-ab70a0137ca9`, COMPLETED and read back): `87df98f` is on main and in production.** Approved with the owner’s statement “approved.” (run `6034ce7e-cc4c-9007-cd15-ec4e02a08181`, CLEARED). Every step passed: head, generate, typecheck and compat in 16 seconds; tests 713 of 713 in 5 minutes 10 seconds; the push; CI/CD run `43987845619` (success); production `/healthz` naming build `87df98fddd89`.

**What the owner said of this plan while it flew:** “running the test suite when we didn't make any code changes is really stupid and really expensive.” The tests step proved nothing about a change of documents, annotations and comments, and cost five of the flight’s six minutes of checks. It is the case AGENTS.md rule 14 and [the testing policy’s table](../../docs/testing.md#1-what-runs) were written for; no later plan for such a change carries it.

| Field | Value |
|---|---|
| Estate plan / agent ID | `frontier-composition-by-reference-20261116` |
| Principal | `565de6d4-ebcd-408b-9359-04d21dc62183` |
| Promise | `composition-by-reference-20261116` (retained in run `b70ea4b8-3a29-9a24-7163-b742701833e8`) |
| Recorded revision | **1** (record run `af03fe47-b458-636b-c2e0-76aaa139f8bb`; read back in `b3f0a4df-215a-86c8-e948-df5ef32111df`) |
| Recorded digest | `5a205a45acc3ed19a2a5e6d28ab5f5ce7a5ea9b73d5d09c59c697232a8dd6308` (SHA-256 of `objective + NUL + stepsJson`) |
| Composition | Mission `flight-work/frontier-composition-by-reference-20261116/work/plan/mission.json`, built by `work/plan/mission.mjs`, composed by `scripts/flight/compose.mjs`; foundation `sidefx-flight-foundation` v2; plan `sha256:75aed796c1735db285a212aa9c9d04103b6f4849ba0bfe74eb792a7a0f537c2a` |
| The change it lands | Commit `645cfe352bd984daef36825debf986e9faa580d4` and the commits before it that are not on the origin’s main: `3d09cb9` (Whole-run composition: derive and promote what produced the run's outcome, not its root); `5f355d7` (Flight frontier-derive-producer-20261116: its landing plan, revision 1 recorded, CONFORMANT); `7ccf5c5` (Hold the whole-run producer fix: reverted before landing (3d09cb9, 5f355d7)); `645cfe3` (Record the composition violation and set the policy: composition is by reference). The push also carries this revision’s plan commit |
| Review | run `3da612e8-83c3-3d8f-a43f-fe361a50426c` |
| Receipts, evidence and transactional data | `sfx-identity-database` |

## What it lands

Documents, contract annotations and module header comments. No behavior of the site changes, no contract version moves, and no check is added, removed or weakened. The correction of the violation is not part of this flight.

- **The decision:** `docs/composition-by-reference.md`. Your definition of composition in your words, the violation in the order it entered with its measured cost, rules CE1 to CE8, the enforcement contract as specified (not built), what is in production and what is held, and the five conditions that close it.
- **The model:** `docs/architecture.md`. A note at the top, a Ring 0 rule in section 3, two classification rows, and in 7.6 the new examples of a violation and the statement that an approved plan does not decide a departure it did not name as one.
- **The rules agents read:** `AGENTS.md` (a Read first entry and rule 13) and `README.md` (architecture rule 10).
- **The audit:** `docs/consumer-stability-audit.md`, finding F09.
- **The plans and the design that built the copying path:** a banner on `docs/compose-orchestration-plan.md`, on the import and promotion section of `docs/capability-composer-plan.md`, and on `designs/compose-orchestration/index.html`; a note at the top of `docs/testing.md` that the composition observations hold the copying path to its own behavior.
- **Where the violation lives:** the annotations of `compose/promotion-defs`, `compose/promotion-request` and `compose/run-capture`, and the headers of `compose-promotion.js`, `compose-derive.js`, `composition-run-capture.js` and `composition-derive.js`, each saying what it is and not to extend it.

## Before this plan was recorded

The record was written at the owner’s request before this plan existed: local work only, and no estate call. It is the pinned commit; this plan lands it. The push also carries, in history only, the producer fix that was built earlier the same day and held (`3d09cb9`, its plan `5f355d7`) and the revert that takes both out of the tree (`7ccf5c5`). Flight `frontier-derive-producer-20261116`, revision 1, stays recorded in the estate, unapproved.

## Objective

Land the record of the composition violation and the policy the owner set: composition is provider bindings to existing capabilities, nothing is cloned or copied, cost follows what is authored, and a limit passed is a stop (rules CE1 to CE8), written into the decision document, the architecture model, the agent and README rules, the audit, the two plans, and the contracts and modules that carry the violation. No behavior of the site changes and the correction is not part of this flight; held to the CI checks and deployed.

## Steps

| Step | Purpose | Input | Acceptance | Establishes |
|---|---|---|---|---|
| `head` (after none) | Hold the working tree to the pinned change. | `{"check":"head","commit":"645cfe352bd984daef36825debf986e9faa580d4","flightDir":"flight-work/frontier-composition-by-reference-20261116/","others":["flight-work/frontier-derive-inspect-20261116/","flight-work/frontier-derive-root-20261116/","flight-work/frontier-promote-inquiry-20261116/","flight-work/frontier-derive-producer-20261116/"]}` | `$.ok` equals `true` | `change-pinned` |
| `generate` (after `head`) | Generated files match the contracts. | `{"check":"generate"}` | `$.ok` equals `true` | `generated-current` |
| `typecheck` (after `generate`) | The project type-checks. | `{"check":"typecheck"}` | `$.ok` equals `true` | `types-hold` |
| `compat` (after `typecheck`) | Every changed contract is versioned against the base. | `{"base":"cd678fd68e2d3e130419d66fc8f1d5f9fa58f129","check":"compat"}` | `$.ok` equals `true` | `contracts-versioned` |
| `tests` (after `compat`) | Every test passes. | `{"check":"tests"}` | `$.ok` equals `true` | `tests-pass` |
| `push` (after `head`, `tests`) | Push the commit the head check held to main. | `{"check":"push","contains":"645cfe352bd984daef36825debf986e9faa580d4"}` + ref from head $.head | `$.ok` equals `true` | `pushed` |
| `ci` (after `push`) | Watch the pushed commit's CI/CD run to its end. | `{"check":"ci"}` + commit from push $.remote | `$.ok` equals `true` | `ci-green` |
| `deploy` (after `push`, `ci`) | Production names the pushed build. | `{"check":"deploy"}` + commit from push $.remote | `$.ok` equals `true` | `deployed` |

Every step runs `flight-work/frontier-composition-by-reference-20261116/work/land/land.mjs` at `sha256:9025b7f25bbcd0f8c54a71c3f16c5937d3d64f4be2e79008bb5b10e2e7099e65`.

## Obligations

- `change-pinned`: The pinned change 645cfe352bd984daef36825debf986e9faa580d4 is what lands; every commit after it is this flight's own working files, and nothing uncommitted is foreign but other flights' working folders at the named paths.
- `generated-current`: Every generated file matches its contracts.
- `types-hold`: The project type-checks.
- `contracts-versioned`: Every changed contract carries its new version against the base; this change edits annotations only, so no version moves.
- `tests-pass`: Every test passes, the observed suites through rendered pages included.
- `pushed`: main on the origin is the commit the head check held, which contains the pinned change.
- `ci-green`: The CI/CD run of the landed commit concludes success.
- `deployed`: Production names the landed commit's build.

## Constraints

- No estate change and no estate call but the flight's own recording.
- Documents, contract annotations and module header comments only: no contract version moves, no check is added, removed or weakened, and no behavior of the site changes.
- The push carries the held producer fix (3d09cb9, 5f355d7) and its revert (7ccf5c5) in history; the tree it deploys holds neither.
- Push only through this plan's approval.
- Other flights' working folders in this checkout (the named paths) are left as they are: no check reads them, and they are not changed, committed or pushed.

## Estate review of revision 1

Verdict **CONFORMANT**.

No findings.
