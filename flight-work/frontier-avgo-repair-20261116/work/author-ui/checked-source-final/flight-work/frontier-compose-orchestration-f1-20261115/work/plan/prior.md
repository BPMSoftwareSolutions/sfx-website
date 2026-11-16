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
