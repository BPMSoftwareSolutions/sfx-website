# Publishing bound to the capability catalogue contract: the design, 2026-12-17

**A dated decision record, written for sfx-platform's agent.** It answers sfx-platform's report on its commit `6bbdbe83`, *Bind the capability catalogue contract end to end*, which found the adopted publishing design breaking the contract in four places (CAT-PAGES, CAT-STATE, CAT-SIGNALS, CAT-PLAN), and its next, `1f5d10a8`, *Link each catalogue objective's feasibility verdict to its evidence*. It follows [catalogue-publishing-2026-12-17.md](catalogue-publishing-2026-12-17.md), which stays as written.

## Adopt from

Adopt from the sfx-website commit that adds this record: `git log -1 --format=%H -- docs/catalogue-contract-2026-12-17.md` names it. Take it into `live-circuit/circuit/api-catalogue/` as [decision 18 of the integration plan](api-catalogue-maintenance-integration.md#18-publishing-any-number-of-capabilities) says. That plan's coverage map lists every scene, beat, screen and contract by digest. Every change named here is made in sfx-platform, and nothing in sfx-platform reads sfx-website.

## What was asked

The owner: “We need to update the design scenes in API capability catalogue for the UX/UI enhancements bound to the contract.” Then, on `1f5d10a8`'s table of what each objective can reach: “We need to ensure these signals are in the scene.”

## What was decided

1. **CAT-PAGES: four reads to open, a document only when opened.** The page reads the pointer, the index (each command's entry and its fixtures by digest, about 0.4 KB a command, 33 KB in all), every outline by its document's digest, asked for at once (241 KB), and the receipts (85 KB). It first draws in about 3.5 s, against the 5 s objective: the shell, then the pointer and the index two at a time; the history fills in after. An outline the client keeps is never read again. Read again reads the four again and admits no run. The index's fixtures carry the outcome each expects and what it proves.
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
6. **What each objective can reach (`1f5d10a8`).**
   - **The record.** Each objective in `objectives` carries sfx-platform's feasibility record with no `verdict`: `reachOf` computes it by the contract's rule. Evidence the design holds names it by `held`, a pointer into its data, or by `run`, a run the store keeps; the design's check holds each to its quote.
   - **The verdicts.** On 2026-12-17: Page, Activate, Every kernel and Nothing blocked are reachable. Discover is narrow. Open, Publish and Roll back are not reachable. First request and Headroom are unverified.
   - **The board** names each objective's verdict beside its state, under a legend of the four. Beneath it, what every publisher operation pays: Read again's 25.2 s with no writes (`f7c50fdd`), the 63 s an activation waited before admission (`e8718364`) and a warm request's 0.84 s.
   - **The reach lens.** Pressing an objective, or a judged figure on a run, opens its reach on one screen: a bar for each check (best, target, what the page observed), what the person sees, whether it is acceptable (proposed), the options with their owners, and every figure behind the verdict with where it is retained.
   - **The cost strip** draws the wait before admission beside a run's time.
   - **The simulation** starts every publisher run from Read again's floor, costs a read or a request through the host at a warm request plus the host's measured cost per byte, and first draws a page after the shell with the pointer and the index two at a time. So Publish and Roll back miss 20 s and 10 s in every scene, as their evidence says they must through the publisher, and the scenes that said they held now say why they miss.
   - **A new scene,** `publish-reach`, plays it: the board, a narrow objective, the publisher's floor, the options, the two figures nothing measures, then a publication, an activation and a roll back each judged as their evidence says.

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

Each target is a number in `objectives`, and a change to one changes that file alone. With the evidence, sfx-platform proposes resetting Discover and Open to 1.5 s, Page to its first draw, Publish to about 45 s and Roll back to about 30 s; each objective's `acceptable` says so. The targets stay as they are until the owner decides.

## What sfx-platform's tests follow

- CAT-SIGNALS reads its targets from `objectives`, never `budgets`, and its test receipts carry `changes`, as the receipt contract requires.
- CAT-STATE drops its binding at `receipt#/properties/closed`.
- CAT-PAGES holds each page to the reads in decision 1.
- CAT-PLAN holds the `revision` reason.
- The feasibility test computes each verdict as `reachOf` does, and the page draws it on the board and the reach lens.

## What sfx-api showed

The design's readers read sfx-api at `63f5a3a` the same day. The staging host serves image revision 17, with the C#, Node, Python and Java kernels on a 10 s pointer refresh.
