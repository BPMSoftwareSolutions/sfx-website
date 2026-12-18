# Publishing bound to the capability catalogue contract: the design, 2026-12-17

**A dated decision record, written for sfx-platform's agent.** It answers sfx-platform's report on its commit `6bbdbe83`, *Bind the capability catalogue contract end to end*, which found the adopted publishing design breaking the contract in four places (CAT-PAGES, CAT-STATE, CAT-SIGNALS, CAT-PLAN). It follows [catalogue-publishing-2026-12-17.md](catalogue-publishing-2026-12-17.md), which stays as written.

## Adopt from

Adopt from the sfx-website commit that adds this record: `git log -1 --format=%H -- docs/catalogue-contract-2026-12-17.md` names it. Take it into `live-circuit/circuit/api-catalogue/` as [decision 18 of the integration plan](api-catalogue-maintenance-integration.md#18-publishing-any-number-of-capabilities) says. That plan's coverage map lists every scene, beat, screen and contract by digest. Every change named here is made in sfx-platform, and nothing in sfx-platform reads sfx-website.

## What was asked

The owner: “We need to update the design scenes in API capability catalogue for the UX/UI enhancements bound to the contract.”

## What was decided

1. **CAT-PAGES: four reads to open, a document only when opened.** The page reads the pointer, the index (each command's entry and its fixtures by digest, about 0.4 KB a command, 33 KB in all), every outline by its document's digest, asked for at once (241 KB), and the receipts (85 KB). That is about a second, against the 5 s objective. An outline the client keeps is never read again. Read again reads the four again and admits no run. The index's fixtures carry the outcome each expects and what it proves.
2. **CAT-STATE: nothing waits on a receipt.** A run's state is its receipt's status. A run with no receipt is writing until the kernel's delivery limit has passed since it was admitted, then settled. Activate stays offered, and the receipt has no `closed` member. The *Nothing blocked* objective holds.
3. **CAT-SIGNALS: one judge.** The design's `data/publishing.json` `objectives` are the contract's ten service levels, and replace `budgets`. `judgeOf` decides every figure the page draws:
   - **holds:** at or under its target;
   - **misses:** past it;
   - **not verified:** nothing read shows it, or it falls outside the objective;
   - **not available yet:** what it needs is not published.

   The cost strip judges a run's time by its operation's objective: rollback by 10 s and publish by 20 s. Activation is judged by 60 s for 10 fresh fixtures or fewer. Kernel time is judged by half the 195 s delivery limit and memory by the Pod's 8 GiB request; memory misses when it is past that. A receipt without `changes` leaves a publication's time not verified. The overview's service levels board judges every objective over what the page observed.
4. **CAT-PLAN: another image is a reason.** Every observation names the image it ran in. Evidence under another image than the one the cluster serves runs fresh (`revision`). The reason comes after an unknown dependency and before another authority. Roll back checks that the earlier generation's evidence ran in the serving image.
5. **What the screens add.**
   - **Who is publishing:** the top bar's person opens who is publishing. Only an operator is offered Stage, Publish, Activate, Roll back and Retire.
   - **A pointer move:** each kernel's logo says when it answered from the active generation, judged by the propagation objective. A first request's added time is judged by the cold-start objective.
   - **Refused writes:** another person's write is refused with sfx-api's `HOST_CATALOG_CHANGED`.
   - **A new scene,** `publish-release`, plays a new image: the change on it runs fresh, and the roll back to the generation before it is refused.

## The targets

sfx-platform proposed the targets, and the owner confirms them:

| Objective | Target |
|---|---|
| Reading the index or one document | 1 s |
| Opening a page | 5 s |
| Roll back | 10 s |
| Every kernel answering after a move | 15 s |
| Time a first request adds | 1 s |
| A delivery's kernel time | half the delivery limit |
| Index size | 2 KiB a command |
| Publish | 20 s (from the adopted design) |
| Activate | 60 s (from the adopted design) |

Each target is a number in `objectives`, and a change to one changes that file alone.

## What sfx-platform's tests follow

- CAT-SIGNALS reads its targets from `objectives`, never `budgets`, and its test receipts carry `changes`, as the receipt contract requires.
- CAT-STATE drops its binding at `receipt#/properties/closed`.
- CAT-PAGES holds each page to the reads in decision 1.
- CAT-PLAN holds the `revision` reason.

## What sfx-api showed

The design's readers read sfx-api at `63f5a3a` the same day. The staging host serves image revision 17, with the C#, Node, Python and Java kernels on a 10 s pointer refresh.
