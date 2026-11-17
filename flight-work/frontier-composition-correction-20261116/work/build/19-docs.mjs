// Build step 8: the documents say what was built. The decision's status and close-when, the plan's status and what the
// build settled, the two superseded plans, the workbench guide, the audit's finding, the testing register.
//   node flight-work/frontier-composition-correction-20261116/work/build/19-docs.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };
/** Replace from the start of `a` up to (not including) `b`. */
const between = (s, a, b, text) => { const i = s.indexOf(a); const j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error(`not found: ${a.slice(0, 80)}`); return s.slice(0, i) + text + s.slice(j); };
const FLIGHT = 'frontier-composition-correction-20261116';

// ------------------------------------------------------------------ the decision
edit('docs/composition-by-reference.md', (s) => {
  s = once(s, '`architecture/composition-economy` is **not built yet**. It is the first step of the correction, and a new check needs the owner’s approval (README rule 8). It will measure:', '`architecture/composition-economy` is **built** with the correction (`scripts/contracts/sources/composition-economy.mjs`; registered in `contracts/manifest.json` and as the `composition-economy` boundary). It measures:');
  s = once(s, 'Today’s contracts and documents fail each of the three. Those are real defects, as the Host boundary’s red baseline was, and adding them to a baseline or sizing the bounds to fit them is not a fix. Because a red contract stops the deploy, it lands with the owner’s word.', 'Before the correction the contracts and documents failed each of the three; adding them to a baseline or sizing the bounds to fit them would not have been a fix. The correction removed what failed instead, and the contract holds from its first commit with no exemption: the stored composition, its kept revision and the promotion request name only the members the architecture contract lists, every object closed and every list and string bounded; a stored composition or kept revision is at most 64 KiB and a promotion request 68 KiB; a composition case at most 128 KiB. One defect of the same kind outside the copying path was found by it and fixed in the same change: a kept check stored the estate’s whole check answer, findings included (section 5).');
  s = between(s, '## 5. What is in production, and what is held', '## 6. Close when', `## 5. What is in production, and what is held

- **The correction is built and verified, not yet in production** (flight \`${FLIGHT}\`, [the correction plan](composition-correction-plan.md)). Production (\`main\` at \`adad636\` and earlier) still imports whole declarations, promotes by cloning, captures whole runs and reads the root’s declaration for a whole-run composition. Until the correction is deployed, a promotion proposed from a whole-run composition must not be approved. Once it is deployed, a composition stored in the copying shape is read through the declared migration (\`src/store/migrations/content.json\`): its cards and bindings stay, the run it named becomes \`derivedFrom\`, and its digest is made again, so a promotion proposed before cannot be approved.
- **What the correction removed:** the import (\`compose-import\`, \`compose-import-apply\`, \`compose/imported-declaration\`), the clone promotion request and its result (\`compose/promotion-result\`), the copied segment and its scenario views (\`compose-derive-apply\`, \`compose-segment-remove\`, \`src/lib/composition-derive.js\`, \`src/views/workbench/compose/scenario.js\`, \`pending.js\`), the whole-run capture (\`compose/run-capture\`, \`src/lib/composition-run-capture.js\`) and the root-declaration read. A test case of 3.2 MB and two cases holding whole declarations went with them; the composition cases now total 222 KB.
- **What replaced it:** derive binds one card by reference (the capability that produced the run’s outcome, or the call’s) and names the run; promotion writes the composition’s DSL text (\`src/lib/composition-dsl.js\`, its line forms policy data) and proposes one declared change through \`apply-declared-change\` (\`capability-from-dsl\`).
- **Found and fixed by the enforcement:** a kept check (\`compose-defs\` \`check\`, unpublished, U31) stored the estate’s whole answer, findings included. It now keeps the verdicts the frame reads and names the check’s run; its findings are read there when a page draws them (\`src/server/workbench/compose-check.js\`). No stored composition held a check.
- **Held:** \`3d09cb9\` and its landing plan \`5f355d7\` are reverted in \`7ccf5c5\` and stay in history. Flight \`frontier-derive-producer-20261116\`, revision 1, is recorded in the estate and was not approved.
- **The estate:** unchanged. \`promote-capability-composition\` remains declared and unused; retiring or replacing it is estate work under its own plan. The catalogue as read on 2026-11-16 at 20:51 UTC (846 capabilities) lists no capability under the promotion flight’s clone targets; whether a promotion ever admitted one was not established here. The same catalogue declares \`clone-capability\` and \`analysis-capability-composition-clone\`; neither was read for this record.

`);
  s = between(s, '## 6. Close when', '1. A composition is promoted as provider bindings', `## 6. Close when

The correction is built (flight \`${FLIGHT}\`, [the correction plan](composition-correction-plan.md)). Where each condition stands:

`);
  s = once(s, `5. The plans that describe the copying path as the design ([compose orchestration](compose-orchestration-plan.md), [Capability Composer, import and promotion](capability-composer-plan.md)) are rewritten to the reference path.`, `5. The plans that describe the copying path as the design ([compose orchestration](compose-orchestration-plan.md), [Capability Composer, import and promotion](capability-composer-plan.md)) are rewritten to the reference path.

Conditions 2 to 5 hold in the built change: no stored document or request can carry a declaration or a run’s evidence and earlier documents are migrated on read (2); a derived composition names the run, and its orchestration is drawn on the run’s own page (3); the enforcement holds on all three measurements with no exemption (4); the two plans’ copying sections are replaced by the reference path (5). Condition 1 closes in production, after the push: a composition derived from run \`34193871\` promoted through one approved turn, and one run of the result calling its provider. The text the build writes for that composition compiles (step 9 of the plan).`);
  return s;
});

// ------------------------------------------------------------------ the plan
edit('docs/composition-correction-plan.md', (s) => {
  s = once(s, '**Status:** proposal, 2026-11-16. Not approved, nothing built.', `**Status:** built and verified 2026-11-16 (flight \`${FLIGHT}\`; its working notes are [BUILD.md](../flight-work/${FLIGHT}/work/BUILD.md)). Not yet pushed: the push is the owner’s word. Built at the owner’s direction (“Is there some confusion about what I need done?? Agents have been screwing me over all day by either not completing the work or deviating from the main objective.”), after this plan was proposed.`);
  s = once(s, '## 8. Done when', `## 7a. What the build settled

1. **An operation with no \`input\` line sends its provider \`{}\`** (the compiled request of run \`10da43f3\`), so each operation’s request is mapped member by member, \`input <member> from <scenario or operation> $.<member>\`; the first operation names the scenario, a later one only the operation before it (compile runs \`531dd069\`, \`3fe14deb\`, \`03c1395a\` refused, \`08e92150-e652-32c0-b7ef-20c1ee3a4f77\` compiled).
2. **Outcome variants** are not written; the estate’s change answers whether it requires them, and the run’s disposition is drawn as answered.
3. **No contract-by-id form exists** (specification read \`b6368b66-a5e0-f95a-6285-9363d3edb44d\`): the composition’s interface is the first provider’s declared input schema and the last provider’s declared output schema, written inline, as the person’s own reads answer them. That is the one text a composition carries that another capability also declares; its size is the two schemas’, and it grows with nothing else.
4. **The declared change** is \`declared-change.v1\` with change kind \`capability-from-dsl\` and a \`capability-from-dsl-change.v1\` payload (plain reads of \`apply-declared-change\` r4962755; \`scripts/gcp-integration/capabilities/build.mjs\`), all policy data (\`policy/workbench\` \`compose.promotion\`).
5. **A binding becomes an \`input … from\` line** when it joins a card to the card placed just before it: each top-level member of the later provider’s declared input is read under its own name from the earlier operation’s outcome. Cards not joined that way send their provider nothing; no member is renamed or invented (CC6).

**Measured cost, as built.** Deriving: one events read and one output read with the person’s session (the run page already makes both), no estate run, no approval; the stored composition holds one card and the run’s id. Promoting: one declared-contract read per provider whose schema is written or whose members are mapped, one preparation of the governed writer, and one approved estate run; the request is the DSL text and a few hundred bytes. The enforcement bounds every stored composition and kept revision at 64 KiB and every request at 68 KiB, and the crawl measures each one it stores. The composition cases are 102 KB, 103 KB and 17 KB (from 3.5 MB).

**Beyond the plan, found by the enforcement:** a kept check stored the estate’s whole check answer. It now keeps the verdicts and names its run; findings are read from the run when drawn (one read per view that draws them).

## 8. Done when`);
  return s;
});

// ------------------------------------------------------------------ the superseded plans
edit('docs/compose-orchestration-plan.md', (s) => once(s, '> **Architecture violation, recorded 2026-11-16. Do not build further on this plan as written.**', `> **Superseded, 2026-11-16, by [the correction](composition-correction-plan.md) (flight \`${FLIGHT}\`).** What stays of this plan is the run page’s Orchestration tab (sections on drawing a run from its own evidence). Derive now binds one card by reference and names the run; the scenario, its claims, the segment, the comparison and the whole-run capture described below are removed. Read the sections on them as history.
>
> **Architecture violation, recorded 2026-11-16. Do not build further on this plan as written.**`));
edit('docs/capability-composer-plan.md', (s) => {
  const i = s.indexOf('Import and promotion');
  if (i < 0) throw new Error('import and promotion section');
  const line = s.indexOf('\n', i);
  return `${s.slice(0, line + 1)}
> **Superseded, 2026-11-16, by [the correction](composition-correction-plan.md) (flight \`${FLIGHT}\`).** There is no import: a composition binds declared capabilities as cards. Promotion writes the composition’s DSL text, its operations bound to those capabilities as providers in the order placed, and proposes one declared change (\`apply-declared-change\`, \`capability-from-dsl\`); approval admits it only while the candidate is that revision and digest. The import and clone promotion described below are removed; read them as history.
${s.slice(line + 1)}`;
});

// ------------------------------------------------------------------ the workbench guide
edit('docs/workbench.md', (s) => {
  s = between(s, '- **Compose orchestrations** ([plan](compose-orchestration-plan.md), slice 1):', '- **Logs** name composition,', `- **Compose orchestrations, by reference** ([composition by reference](composition-by-reference.md), [correction](composition-correction-plan.md)): a run's **Orchestration tab** draws what it called from its retained events (each card a capability, each row the operation that made a call, its kind in the estate's words from \`policy/workbench\` \`compose.callKinds\`, its time from the run's start), opens a card by a link, shows a card's steps, and lists the same tree as an outline; each OV3 turn links to it. **Derive** (the run bar's for the whole run; any card's for its call) opens a sheet naming the capability the composition will bind: for the whole run, what the run's output names as the producer of its outcome (\`policy/workbench\` \`retained.producerPointer\`), else the run's own; for a call, the capability it reached. Its post (\`compose-derive\`) makes a composition with that one card, resolved from the person's own reads, and names the run (\`derivedFrom\`); nothing of the run or of the capability is kept, nothing is proposed or admitted. The status strip links back to the run.
- **Operations and promotion**: the composer draws the operations a promotion would declare, the cards in the order they were placed, each bound as a provider, fed by the composition's request, by the card before it when a binding joins them, or by nothing. **Review** offers **Promote to a new capability** (\`compose-promote\`: a new capability id and what it is for): the server writes the composition's DSL text from the saved candidate (\`src/lib/composition-dsl.js\`; the line forms are \`policy/workbench\` \`compose.promotion.forms\`) and the providers' declared contracts as the person's reads answer them, and proposes one declared change (\`apply-declared-change\`, \`capability-from-dsl\`) as a turn; only its approval admits it, and only while the candidate is that revision and digest. The review shows the exact text the request carries and, once the run finished, the change's disposition.
- **A kept check** keeps its verdicts (admissible, each binding's holds) and names its run; its findings are read from that run when the inspector or the review draws them, and drawn as not read just now when that read fails.
`);
  s = once(s, 'POST `compose-new` starts one (303 to it); `compose-import` and `compose-derive` (from a run\'s Orchestration tab) start one with a declaration read proposed as a turn of its own conversation, approved in its OV3 panel (303 to it) |', 'POST `compose-new` starts one (303 to it); `compose-derive` (from a run\'s Orchestration tab) starts one with one card bound by reference and the run named (303 to it) |');
  s = once(s, "`inspect` (`findings`, `trail`, `proposal` with `turn`, `operation` with `op`), `turn`, `viewpoint`, `altitude`, `outline`, `panel`, `confirm`, `compare` (a run whose calls the claims are compared with).", "`inspect` (`findings`, `trail`, `proposal` with `turn`), `turn`, `viewpoint`, `altitude`, `outline`, `panel`, `confirm`.");
  s = once(s, '`compose-apply`, `compose-dismiss`, `compose-import-apply`, `compose-promote`, `compose-derive-apply`, `compose-segment-remove` |', '`compose-apply`, `compose-dismiss`, `compose-promote` |');
  return s;
});

// ------------------------------------------------------------------ the audit
edit('docs/consumer-stability-audit.md', (s) => {
  const i = s.indexOf('### F09 — Composition was built as copying');
  if (i < 0) throw new Error('F09');
  const line = s.indexOf('\n', i);
  return `${s.slice(0, line + 1)}
**Status, 2026-11-16: corrected, not yet in production** (flight \`${FLIGHT}\`; [the correction](composition-correction-plan.md)). The import, clone promotion, copied segment and whole-run capture are removed; derive and promotion are by reference; stored compositions are migrated on read; \`architecture/composition-economy\` holds with no exemption.
${s.slice(line + 1)}`;
});

// ------------------------------------------------------------------ the testing register
edit('docs/testing.md', (s) => once(s, '# Testing policy\n', `# Testing policy

**Registered 2026-11-16, composition by reference (flight \`${FLIGHT}\`; [the correction](composition-correction-plan.md)):** \`architecture/composition-economy\` v1 is new: one schema, independent of the contracts it governs, over three measurements (\`scripts/contracts/sources/composition-economy.mjs\`): what the stored composition, its kept revision and the promotion request may carry, read from their own contracts with every reference followed (only the members it names; no open object, no unbounded list or string), checked by the manifest-source suite; every composition, kept revision and promotion request the compose crawl stores or prepares, in bytes (observed); every composition case, in bytes (manifest-source). \`observed/compose-orchestration\` v4 and \`observed/composition-promotion\` v2 restate the composition facts by reference over \`workbench/composition-promotion-case\` v5: the run read for its Orchestration tab, derive binding one card and naming the run with nothing of it kept, edits carrying the reference, the operations in placement order, the DSL binding each card as a provider, its text independent of the run's size, an earlier-shape composition read through the migration, and through the rendered forms the derive sheet, a provider bound, the review, the request (a declared change carrying the DSL text, conforming to the writer's declared input), a stale approval refused, one admission, the disposition drawn. The three cases keep only the members their checks read (102 KB, 103 KB, 17 KB; from 3.5 MB); the two cases that held whole declarations, \`test/helpers/composition-promotion.js\` (the clone's comparison) and \`test/helpers/workbench-compose-orchestration.js\` (the copying crawl, folded into \`workbench-compose-promotion.js\`) are removed with the path they measured. No check was deleted to get green: each removed fact measured a removed mechanism. The kept check's findings are read from its run, and the edits and simulate tracks draw both that read and its failure.

`));
