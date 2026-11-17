// Build step 10f: every document says what derive places (docs/composition-lifecycle.md 2.3), the owner's correction is
// written where every agent reads it (AGENTS.md rule 15), and the lifecycle is linked from the documents it governs.
//   node flight-work/frontier-composition-correction-20261116/work/build/27-derive-docs.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };
const WORDS = '“I should see all the capability cards from the derived run in the created composition.”';

edit('docs/composition-lifecycle.md', (s) => {
  s = once(s, '- **What is placed.** One card for every capability the scope called, each capability once, in the order it was first called. For the whole run, the scope is every call the run made (the bar\'s count of capabilities). For a call, it is that call and every call inside it, at any depth. A call that called nothing places its own capability. The run\'s own capability, the one that ran the calls, is not placed: it is named as where the composition came from.',
    '- **What is placed.** One card for every capability the scope called, each capability once, in the order it was first called. For the whole run, the scope is every call the run made: the run bar counts them (“35 calls to 14 capabilities” places 14 cards). For a call, the scope is that call and every call inside it, at any depth, so the call\'s own capability is the first card. The run\'s own capability, the one that ran the calls, is not placed: it is named as where the composition came from. A run that called nothing places its own capability.');
  return s;
});

edit('docs/composition-by-reference.md', (s) => {
  s = once(s, '- **What replaced it:** derive binds one card by reference (the capability that produced the run’s outcome, or the call’s) and names the run;', `- **What replaced it:** derive places a card for every capability the run (or the call) called, each once, in the order first called, by reference, and names the run ([lifecycle, 2.3](composition-lifecycle.md#23-derive); the owner, 2026-11-16: ${WORDS} The first build placed one card, for the outcome's producer, and was corrected);`);
  s = once(s, '## 1. What composition is', `## 1. What composition is

Every stage of a composition, from the run it comes from to the capability it is promoted into, is governed by [the composition lifecycle](composition-lifecycle.md).
`);
  return s;
});

edit('docs/composition-correction-plan.md', (s) => {
  s = once(s, '- **Deriving from a run** places one card and one operation for the capability the run’s own output names as what produced its outcome', `- **Deriving from a run** *(corrected by the owner, 2026-11-16: ${WORDS} Derive now places a card for every capability the run, or the call, called: [lifecycle, 2.3](composition-lifecycle.md#23-derive). The text that follows is what this plan first proposed.)* places one card and one operation for the capability the run’s own output names as what produced its outcome`);
  s = once(s, '**Measured cost, as built.** Deriving: one events read and one output read with the person’s session (the run page already makes both), no estate run, no approval; the stored composition holds one card and the run’s id.', '**Measured cost, as built.** Deriving: one events read with the person’s session (the run page already makes it), one catalog read and one details read per capability placed (both cached), no estate run, no approval; the stored composition holds one card per capability the run called and the run’s id.');
  return s;
});

edit('docs/workbench.md', (s) => once(s, '**Derive** (the run bar\'s for the whole run; any card\'s for its call) opens a sheet naming the capability the composition will bind: for the whole run, what the run\'s output names as the producer of its outcome (`policy/workbench` `retained.producerPointer`), else the run\'s own; for a call, the capability it reached. Its post (`compose-derive`) makes a composition with that one card, resolved from the person\'s own reads, and names the run (`derivedFrom`); nothing of the run or of the capability is kept, nothing is proposed or admitted.',
  '**Derive** (the run bar\'s for the whole run; any card\'s for its call) opens a sheet listing every capability card the composition will hold: each capability the run (or the call, with every call inside it) called, once, in the order first called ([composition lifecycle](composition-lifecycle.md), 2.3). Its post (`compose-derive`) makes a composition with those cards, each resolved from the person\'s own reads, and names the run (`derivedFrom`); no binding is derived, nothing of the run or of a capability is kept, nothing is proposed or admitted.'));

edit('docs/testing.md', (s) => once(s, 'derive binding one card and naming the run with nothing of it kept', 'derive placing a card for every capability its scope called, each once in first-call order, and naming the run with nothing of it kept'));

edit('docs/capability-authoring-lifecycle.md', (s) => once(s, 'Capability authoring creates a declaration; graph composition assembles existing declarations.', 'Capability authoring creates a declaration; graph composition assembles existing declarations, by reference ([composition lifecycle](composition-lifecycle.md)).'));

edit('AGENTS.md', (s) => once(s, '- [README, Architecture rules](README.md#architecture-rules)', `- **The composition lifecycle:** [docs/composition-lifecycle.md](docs/composition-lifecycle.md). Every stage from a run to a promoted capability and its reuse: who acts, what is read and stored, what it costs, what is approved. Change a stage there first. The owner, 2026-11-16: ${WORDS} (derive places every capability card of its scope).
- [README, Architecture rules](README.md#architecture-rules)`));

edit('flight-work/frontier-composition-correction-20261116/work/BUILD.md', (s) => {
  s = once(s, '- **Derive** (`compose-derive`, root or a call’s cursor): a new composition with one card for the capability the run’s output names as its outcome’s producer (root) or the call reached (cursor), and `derivedFrom`. No turn, no approval.', `- **Derive** (\`compose-derive\`, root or a call’s cursor): a new composition with a card for every capability the scope called (the whole run: every call; a call: it and every call inside it), each once, in first-call order, and \`derivedFrom\`. No binding, no turn, no approval. *(Corrected by the owner after the first deploy: ${WORDS} The first build placed one card, for the outcome's producer.)*`);
  s = once(s, '## What remains', `## The owner's correction after the first deploy

Testing \`d163d77\` in production on run \`321bffd5\` (35 calls to 14 capabilities), the owner found one card and said: ${WORDS} Then: “Document the entire lifecycle so that we get the shit right.” The lifecycle is [docs/composition-lifecycle.md](../../../docs/composition-lifecycle.md); derive was rebuilt to it (scripts 22 to 27): Ring 0 \`derivedCapabilities\`, the sheet listing the cards, the server resolving each, the cases stating the cards their derivation places, the observation's \`cardsFromRun\`, \`everyCard\` and \`sizeFollowsCards\`. The lesson, for every agent: an owner's requirement (“include the entire run”) is not narrowed to a heuristic of one's own (the outcome's producer); the narrowing was the defect.

## What remains`);
  return s;
});

{
  const f = 'contracts/workbench/composition-promotion-case.schema.json';
  const s = JSON.parse(fs.readFileSync(f, 'utf8'));
  s.description = 'One run a composition is derived from and promoted by reference through the Capability Composer (test/fixtures/composition-promotion-cases): the run’s events, reduced to the members deriving and the Orchestration tab read; the call derived from (root, or a call’s cursor) and the capability cards the derivation must place; and the declared contracts the fake estate answers for the first two cards, with the new capability’s id and purpose. Measured by observed/compose-orchestration and observed/composition-promotion (docs/composition-lifecycle.md).';
  fs.writeFileSync(f, `${JSON.stringify(s, null, 2)}\n`);
  console.log(f, 'ok');
}
