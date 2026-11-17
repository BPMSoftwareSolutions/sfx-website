// Build step 11d: the documents say the generic lifecycle (docs/composition-lifecycle.md 2.3, 2.7), and the owner's
// words are written where every agent reads them (AGENTS.md rule 15).
//   node flight-work/frontier-composition-correction-20261116/work/build/31-generic-docs.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };
const GENERIC = '“The lifecycle is generic and shouldn\'t know anything about the cards that are on the canvas besides the fact that they are capabilities within the estate.”';
const AUTHORING = '“Promotion is an authoring concern.”';

edit('AGENTS.md', (s) => once(s, '(derive places every capability card of its scope).', `(derive places every capability card of its scope); ${GENERIC} ${AUTHORING} No stage decides anything by what a capability is or does.`));

edit('docs/workbench.md', (s) => {
  s = once(s, 'opens a sheet listing every capability card the composition will hold: each capability the run (or the call, with every call inside it) called, once, in the order first called ([composition lifecycle](composition-lifecycle.md), 2.3).', 'opens a sheet listing every capability card the composition will hold: every capability that ran in its scope (the whole run: its own capability, then each it called; a call: its capability and each called inside it), once, in the order each first ran ([composition lifecycle](composition-lifecycle.md), 2.3).');
  s = once(s, '- **Operations and promotion**: the composer draws the operations a promotion would declare, the cards in the order they were placed, each bound as a provider, fed by the composition\'s request, by the card before it when a binding joins them, or by nothing.', '- **Operations and promotion** ([lifecycle](composition-lifecycle.md), 2.7): the composer draws the operations a promotion would declare, the composition as composed: one per card, each bound as a provider, in the order the bindings give (a card a binding feeds right after the card that feeds it; otherwise the order placed), fed by the composition\'s request, by the operation before it, or by nothing. Bindings the estate\'s grammar cannot declare (a card fed by two cards, a card feeding two, a cycle) are named in their place, and no promotion is offered. Promotion is authoring: it calls none of the cards\' capabilities.');
  return s;
});

edit('docs/composition-correction-plan.md', (s) => once(s, '5. **A binding becomes an `input … from` line** when it joins a card to the card placed just before it: each top-level member of the later provider’s declared input is read under its own name from the earlier operation’s outcome. Cards not joined that way send their provider nothing; no member is renamed or invented (CC6).', '5. **A binding becomes an `input … from` line**, member by member under the members’ own names (CC6). As first built, only a binding between neighbouring cards in placement order was declared and any other was dropped; the owner’s review of the lifecycle (“Promotion is an authoring concern.”) corrected it: the declaration follows the bindings, and what the estate’s grammar cannot declare is refused and named ([lifecycle, 2.7](composition-lifecycle.md#27-promote-authoring-the-composition-as-a-capability)).'));

edit('docs/composition-by-reference.md', (s) => once(s, '- **What replaced it:** derive places a card for every capability the run (or the call) called, each once, in the order first called, by reference, and names the run', '- **What replaced it:** derive places a card for every capability that ran in its scope (the run’s own, then each it called), each once, in the order first run, by reference, and names the run'));

edit('docs/testing.md', (s) => once(s, 'derive placing a card for every capability its scope called, each once in first-call order, and naming the run with nothing of it kept, edits carrying the reference, the operations in placement order, the DSL binding each card as a provider,', 'derive placing a card for every capability that ran in its scope, each once in first-run order, and naming the run with nothing of it kept, edits carrying the reference, the declaration following the bindings and refusing, named, what the estate’s grammar cannot declare, the DSL binding each card as a provider,'));

edit('flight-work/frontier-composition-correction-20261116/work/BUILD.md', (s) => once(s, '## What remains', `## The owner's review of the lifecycle

Reading the lifecycle, the owner: ${GENERIC} ${AUTHORING} And: “claude memory is screwing with your context.” Three things in the first lifecycle were the agent's and wrong: the run's own capability singled out and left off the canvas; promotion described as calling the cards, with the declaration made a sequence in placement order that dropped any binding between non-neighbouring cards; and a paragraph reasoning about what particular capabilities call. Corrected (scripts 28 to 31): derive places every capability that ran, the run's own first; the declaration follows the bindings, and a card fed by two, feeding two, or a cycle is refused and named, never trimmed (the estate's grammar: an operation takes the request or the operation just before it; compile runs 531dd069, 3fe14deb, 03c1395a). The project's agent memory, which carried copying-era design notes into the session, was archived to \`memory-archive-2026-11-16\` beside it; the repository is the record.

## What remains`));
