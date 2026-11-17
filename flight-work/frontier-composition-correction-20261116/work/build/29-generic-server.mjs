// Build step 11b: the server, contracts, copy and views for the declaration as composed (docs/composition-lifecycle.md
// 2.7): the composer and the review draw the operations, or the bindings the estate's grammar cannot declare; promotion
// is refused for them; the promotion's words say it is authoring and calls nothing.
//   node flight-work/frontier-composition-correction-20261116/work/build/29-generic-server.mjs
import fs from 'node:fs';

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => { fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); console.log('wrote', f); };
const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };
const LIFE = '(docs/composition-lifecycle.md 2.7)';

// ------------------------------------------------------------------ server
edit('src/server/workbench/compose-admin.js', (s) => once(s, `        // The operations a promotion would declare, in order (src/lib/composition-dsl.js; no read).
        operations: operationsOf(doc.candidate, deps.policy.compose.roles),`, `        // The operations a promotion would declare, as composed, or the bindings the estate's grammar cannot declare
        // (src/lib/composition-dsl.js; no read).
        ...((/** @type {import('../../lib/composition-dsl.js').Declared} */ declared) => ('error' in declared ? { undeclarable: declared.bindings } : { operations: declared.operations }))(operationsOf(doc.candidate, deps.policy.compose.roles)),`));

edit('src/server/workbench/compose-promotion.js', (s) => {
  s = once(s, ` * Promoting a composition into a new declared capability, by reference (docs/composition-by-reference.md CE1 to CE3;
 * docs/composition-correction-plan.md 2). The new capability is one scenario whose operations bind the composition's
 * cards as their providers, in the order they were placed (src/lib/composition-dsl.js): each operation names its
 * provider by id, and the estate's compiler binds that id to its own generic invocation of the declared capability.`, ` * Promoting a composition into a new declared capability, by reference: authoring (docs/composition-lifecycle.md 2.7;
 * the owner, 2026-11-16: “Promotion is an authoring concern.”). It proposes one governed change and calls none of the
 * composition's capabilities. The declared scenario is the composition as composed (src/lib/composition-dsl.js): one
 * operation per card, each binding its card's capability as provider by id, in the order the bindings give, each binding
 * declared as the data passing between its two operations; the estate's compiler binds each id to its own generic
 * invocation of the declared capability. Bindings the estate's grammar cannot declare refuse the promotion, named.`);
  s = once(s, `    const operations = operationsOf(cand, roles);
    if (!operations.length) return { notice: 'conflict' };`, `    const declared = operationsOf(cand, roles);
    if ('error' in declared || !declared.operations.length) return { notice: 'conflict' };
    const operations = declared.operations;`);
  s = once(s, `      const operations = operationsOf(doc.candidate, roles);
      if (!operations.length) return { state: 'empty' };
      const offer = { capability: declared.promote.capability, operations };`, `      const composed = operationsOf(doc.candidate, roles);
      if ('error' in composed) return { state: 'undeclarable', bindings: composed.bindings };
      const operations = composed.operations;
      if (!operations.length) return { state: 'empty' };
      const offer = { capability: declared.promote.capability, operations };`);
  return s;
});

// ------------------------------------------------------------------ contracts
{
  const f = 'contracts/workbench/compose/promotion-defs.schema.json';
  const s = read(f);
  const a = s.$defs.admission;
  a.properties.state.enum = ['empty', 'undeclarable', 'ready', 'proposed', 'finished'];
  a.properties.bindings = { type: 'array', minItems: 1, maxItems: 80, uniqueItems: true, items: { $ref: 'https://www.sidefx.io/contracts/workbench/compose-defs/v2.json#/$defs/bindingId' }, $comment: `undeclarable: the bindings the estate’s grammar cannot declare ${LIFE}: a card fed by two cards, a card feeding two, or a cycle.` };
  a.$comment = `Review before admission, the proposal and the change followed (screens 27 to 29) ${LIFE}. empty: the candidate has no card. undeclarable: bindings the estate’s grammar cannot declare, named; no promotion is offered. ready: the target form, with the declared capability that makes the change and the operations as they would be declared (one per card, each bound as provider, in the order the bindings give, and what feeds its request). proposed: the latest promotion and its turn’s phase, stale when the candidate changed since (approval is then refused), and the text its request carries. finished: the run’s declared-change disposition as answered, or its failure. Promotion is authoring: it calls none of the cards’ capabilities.`;
  s.$defs.operations.$comment = `A composition’s operations as they would be declared ${LIFE}: one per card, each bound to its capability as provider, in the order the bindings give (a card a binding feeds right after the card that feeds it; otherwise the order placed), and what feeds its request: the composition’s request (the first), the operation before it (a binding joins them), or nothing. Derived from the candidate; no read.`;
  write(f, s);
}
{
  const f = 'contracts/workbench/compose-view.schema.json';
  const s = read(f);
  s.$defs.composer.properties.operations.$comment = `The operations a promotion would declare, as composed ${LIFE} (drawn above the canvas; no read).`;
  s.$defs.composer.properties.undeclarable = { type: 'array', minItems: 1, maxItems: 80, uniqueItems: true, items: { $ref: 'https://www.sidefx.io/contracts/workbench/compose-defs/v2.json#/$defs/bindingId' }, $comment: `In the operations’ place: the bindings the estate’s grammar cannot declare ${LIFE}.` };
  s.$defs.composer.not = { required: ['operations', 'undeclarable'] };
  write(f, s);
}
{
  const f = 'contracts/content/workbench-compose.schema.json';
  const s = read(f);
  s.properties.promotion.required = [...s.properties.promotion.required, 'undeclarable'];
  s.properties.promotion.properties.undeclarable = { $ref: '#/$defs/text' };
  const cf = 'src/content/workbench-compose.json';
  const c = read(cf);
  c.promotion.undeclarable = 'The estate declares a composition as one sequence: each operation takes the request, or what the operation just before it answered. These bindings can’t be declared that way, so there is nothing to promote until they change: {bindings}.';
  c.promotion.promoteLede = 'Promoting declares a new capability: one scenario whose operations bind this composition’s capabilities as their providers, as you composed them. It copies nothing and calls nothing: each operation names its capability by id. Proposing prepares the exact change in your conversation; nothing runs until you approve it.';
  s.examples = [c];
  write(f, s);
  write(cf, c);
}

// ------------------------------------------------------------------ views
edit('src/views/workbench/compose/operations.js', (s) => {
  s = once(s, `export function operationsPanel(d) {
  const ops = d.operations ?? [];
  if (!ops.length) return '';
  const P = cc.promotion;`, `export function operationsPanel(d) {
  const P = cc.promotion;
  if (d.undeclarable?.length) {
    return html\`<section class="wb-pm-card wb-cc-opsband" aria-labelledby="wb-cc-ops-h"><h2 id="wb-cc-ops-h">\${icon('gap', 'wb-i-xs')}\${P.operationsTitle}</h2>
    <p>\${fill(P.undeclarable, { bindings: d.undeclarable.join(', ') })}</p></section>\`;
  }
  const ops = d.operations ?? [];
  if (!ops.length) return '';`);
  s = once(s, ` *   operationsPanel  above the composer's canvas: the operations in order, and the way to review and promote`, ` *   operationsPanel  above the composer's canvas: the operations as a promotion would declare them (or the bindings
 *                    the estate's grammar cannot declare), and the way to review and promote`);
  return s;
});
edit('src/views/workbench/compose/simulate.js', (s) => {
  s = once(s, `  if (d.review.admission.state === 'empty') items.push(`, `  if (d.review.admission.state === 'undeclarable') items.push(html\`<li><span class="wb-fact wb-pm-nd">\${icon('gap', 'wb-i-xs')}\${cc.promotion.operationsTitle}</span><div><p>\${fill(cc.promotion.undeclarable, { bindings: d.review.admission.bindings.join(', ') })}</p></div></li>\`);
  if (d.review.admission.state === 'empty') items.push(`);
  s = once(s, `  const form = a.state === 'empty'
    ? absence({ icon: 'gap', title: P.operationsTitle, text: P.empty })`, `  const form = a.state === 'empty'
    ? absence({ icon: 'gap', title: P.operationsTitle, text: P.empty })
    : a.state === 'undeclarable'
    ? absence({ icon: 'gap', title: P.operationsTitle, text: fill(P.undeclarable, { bindings: a.bindings.join(', ') }), tone: 'warn' })`);
  return s;
});
