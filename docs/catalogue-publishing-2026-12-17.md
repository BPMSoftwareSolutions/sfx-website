# Publishing any number of capabilities: the design, 2026-12-17

**A dated decision record, written for sfx-platform's agent.** It answers sfx-platform's request of 2026-12-17 (its `docs/request-catalogue-publishing-design-2026-12-17.md`), which read the API catalogue maintenance design at `24d859e2`.

## Adopt from

Adopt from the sfx-website commit that adds this record: `git log -1 --format=%H -- docs/catalogue-publishing-2026-12-17.md` names it. The design was built on `6b6cae97`. Take it into `live-circuit/circuit/api-catalogue/` as [decision 18 of the integration plan](api-catalogue-maintenance-integration.md#18-publishing-any-number-of-capabilities) says. That plan's coverage map lists every scene, beat, screen and contract by digest. Every change named here is made in sfx-platform, and nothing in sfx-platform reads sfx-website.

## What was asked

The owner, as the request quotes: “We need to be able to publish one capability at a time. We also need the ability to publish two at a time, three at a time, and so forth. The publishing process should not force the entire catalogue to be published. We need full flexibility of publishing capabilities to the catalogue, without running into memory issues and other friction. Capability publishing needs to be cheap, fast, and inexpensive as it relates to time and resources.”

## What was decided

1. **A publication carries only its changes.** A request (`host-catalog-change.v2`) names its basis and any number of changes (add, revise, fixtures only, route, retire), each whole. A document or fixture the store already keeps is named by its digest and never sent again. Its key is the digest of its basis and changes, so a retry answers the candidate it already made (`ALREADY_PUBLISHED`) and writes nothing twice.
2. **A generation is an index by digest.** Each command's document, fixtures and route are named by digest. Documents and fixtures are written once. What a publication writes grows with the change, never with the catalogue.
3. **Activation verifies what the change touches, and says why** (`host-catalog-activation-plan.v1`). A fixture runs fresh when its command:
   - changed;
   - gained fixtures;
   - moved its route;
   - calls a changed or retired command;
   - reads state one keeps;
   - names its target only at run time;
   - holds evidence observed under another authority;
   - has incomplete evidence.

   Every other fixture is reused, naming its run and revision. A command proven only by refusals, or by nothing, is counted apart and never passes. A retired command's caller or reader refuses the candidate before anything runs.
4. **The pointer moves only by a conditional write.** A moved pointer refuses with what moved. The person rebases, or is refused with what conflicts, and nothing staged is lost.
5. **Roll back checks, then moves.** The earlier generation reads back by its digest, everything it names is kept, its evidence is kept and its authority is unchanged. No fixture runs again.
6. **Read again closes what was left open, by evidence**: past the delivery limit, no output, no generation written, or the pointer unmoved.
7. **Cost is always on the screen.** Every receipt (`host-catalog-receipt.v2`) carries its writes by digest, its fixtures fresh, reused and apart, its refusals, and its cost: bytes, time, memory, deliveries and the largest delivery's kernel time. Each is shown against the budgets, the kernel's 195 s delivery limit and the whole-catalogue form.
8. **Only Publish, Activate, Roll back and Read again admit a run.** The API host and the SDA kernel are unchanged. `publish-host-capabilities` stays in the image. What its exception must cover is listed, each with why, in the design's `data/publishing.json` `exception`.

## The scenes

There are nine scenes, each a chapter of beats. Each ends with nothing staged, no candidate waiting and no run open, and the design's check holds them there:

| Scene | What it shows |
| --- | --- |
| `publish-open` | the pointer and the index are read; a document only when opened |
| `publish-one` | one capability |
| `publish-several` | the Foundry's three source commands and their three twins, two of six sent while four wait |
| `publish-verify` | what activation verifies and why, a moved route and a refusal included |
| `publish-revise` | a revision, a fixture-only change and a retirement |
| `publish-two-people` | two people publishing at once |
| `publish-failed` | a lost connection, the kernel limit and a refused document |
| `publish-rollback` | roll back |
| `publish-cost` | the largest change and the smallest, each beside what the store's own run took |

The design's README, under [Publishing any number of capabilities](../designs/api-catalogue-maintenance/README.md#publishing-any-number-of-capabilities), describes each. The words for every state, cost and refusal are the design's `data/surface.json` `publishing`. The draft contracts are the design's `contracts/change-request`, `receipt`, `plan` and `publishing`.

## What the store showed

The design's readers read it on 2026-12-17, read only:

- Generation 83 holds 77 commands, not the 83 the request counts.
- Four runs have no receipt: `cb106d23`, `eb4050ef`, `799cb6b9` and `9fda3e5c`. The last two are the whole-catalogue form past the 195 s delivery limit.
- Two empty answers were recorded as passed: `read-estate-sql-inventory` and `read-active-host-catalog`.
- 46 commands are proven by no success: 34 only by refusals, 12 by nothing.
- Generation 83's own publication (`01969a2a`) was a single-command change, and it still took 269 s. Its activation ran all 96 fixtures in 535 s.
