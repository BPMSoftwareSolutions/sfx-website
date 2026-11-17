// Build step 10c: the contracts, copy and sheet for derive by capability cards (docs/composition-lifecycle.md 2.3), the
// case contract and the observation restated. Versions cascade against d163d77 (08-versions.mjs BASE=d163d77).
//   node flight-work/frontier-composition-correction-20261116/work/build/24-derive-contracts.mjs
import fs from 'node:fs';

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => { fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); console.log('wrote', f); };
const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };
const OWNER = '(docs/composition-lifecycle.md 2.3; the owner, 2026-11-16: “I should see all the capability cards from the derived run in the created composition.”)';
const fact = (comment) => ({ const: true, $comment: comment });

{
  const f = 'contracts/workbench/compose/orchestration-defs.schema.json';
  const s = read(f);
  const d = s.$defs.deriveSheet;
  d.required = [...d.required, 'capabilities'];
  d.$comment = `The derive sheet (?derive=root or a call’s cursor) ${OWNER}: the scope (the whole run, or a call with the operation that made it, capabilityId being the scope’s own) and every capability card a composition derived from it places, each once, in the order it was first called. Nothing of the run or of a capability is copied. No sheet when the run holds no such call. Deriving posts workbench/input/compose-derive.`;
  d.properties.capabilities = { type: 'array', minItems: 1, maxItems: 200, uniqueItems: true, items: { $ref: 'https://www.sidefx.io/contracts/workbench/compose-defs/v2.json#/$defs/capabilityId' } };
  s.$defs.derivedFrom.$comment = `Where a candidate was derived from ${OWNER}: the run, the call whose scope it was (absent for the whole run), the scope’s own capability, and whose read of the run it was and when. A reference: nothing of the run is kept. Provenance, outside the digest.`;
  write(f, s);
}
{
  const f = 'contracts/workbench/input/compose-derive.schema.json';
  const s = read(f);
  s.description = 'A new composition derived from a run, by reference: one card for every capability the scope called (the whole run, or one call and every call inside it), each once, in the order it was first called, and the run named as where it came from. The server reads the run’s events with the viewer’s own session and resolves each card from their own catalog and details reads; nothing of the run or of a capability is copied, no binding is derived, no turn is proposed and nothing is admitted. Posted capability identities are never trusted.';
  write(f, s);
}
{
  const f = 'contracts/content/workbench-operations.schema.json';
  const s = read(f);
  const d = s.properties.runs.properties.orchestration.properties.derive;
  d.required = [...d.required, 'cards'];
  d.properties.cards = { $ref: '#/$defs/text' };
  write(f, s);
  const cf = 'src/content/workbench-operations.json';
  const c = read(cf);
  Object.assign(c.runs.orchestration.derive, {
    fromRoot: 'This run',
    fromNote: 'A card for every capability it called, each once, in the order it was first called. Each is bound by reference: nothing of the run or of the capabilities is copied.',
    cards: '{count} capability cards',
    note: 'Deriving makes a composition with these cards and names this run. It runs nothing and needs no approval. Bind them, remove any the new capability should not call on its own, then review and promote.',
  });
  write(cf, c);
}
{
  const f = 'contracts/workbench/composition-promotion-case.schema.json';
  const s = read(f);
  s.properties.expect = {
    type: 'object', additionalProperties: false, required: ['capabilityId', 'capabilities', 'provenance'],
    $comment: `What the derivation must place, stated independently of the implementation ${OWNER}: the scope’s own capability, and every capability the scope called, each once, in the order it was first called.`,
    properties: {
      capabilityId: s.properties.expect.properties.capabilityId,
      capabilities: { type: 'array', minItems: 1, maxItems: 40, uniqueItems: true, items: s.properties.expect.properties.capabilityId },
      provenance: s.properties.expect.properties.provenance,
    },
  };
  s.properties.providers.$comment = 'The declared contracts the fake estate answers for the capabilities whose contracts the checks read: the first two cards the derivation places (the crawl binds the first to the second). Every other card is answered with a fixture contract of its own id.';
  write(f, s);
}
{
  const f = 'contracts/observed/compose-orchestration.schema.json';
  const s = read(f);
  const p = s.properties;
  const req = s.required;
  const swap = (from, to, comment) => { p[to] = fact(comment); delete p[from]; req[req.indexOf(from)] = to; };
  swap('producerNamed', 'cardsFromRun', `The capabilities deriving places are the case’s, and an independent walk of the run’s events gives them: every capability the scope called, each once, in the order it was first called (the whole run: every call; a call: it and every call inside it) ${OWNER}.`);
  swap('oneCard', 'everyCard', 'The derived candidate holds one card for each of those capabilities, in that order, and no binding; derivedFrom names the run, the call whose scope it was (absent for the whole run) and the scope’s own capability.');
  swap('sourceIndependentOfRun', 'sizeFollowsCards', 'The derived candidate and its DSL text are the same when the run’s events keep only each capability’s first call (no graph, no return, no repeated call), and the text is within policy/workbench compose.promotion.sourceMaxChars: their size follows the capabilities placed, never the run’s.');
  p.operationsInPlacementOrder.$comment = 'The operations are the derived cards in the order placed: the first fed by the composition’s request, the second by the first once a binding joins them, every other by nothing.';
  p.dslByReference.$comment = 'The DSL names each card’s capability once, as the provider of its own operation, in order; maps each top-level member of the first provider’s input from the scenario and, once bound, each of the second’s from the operation before it; answers the last operation’s outcome; and holds no schema but the first provider’s input and the last provider’s outcome.';
  s.$comment = `${s.$comment} v5 ${OWNER}: derive places every capability card of its scope.`;
  s.properties.screens.properties.sheetByReference.$comment = 'The derive sheet (the run bar’s Derive for the whole run, a card’s for a call) lists every capability card the composition will place, the case’s, in order, and offers nothing copied.';
  s.properties.screens.properties.derivedWithoutRun.$comment = 'Deriving makes a composition with exactly those cards, in that order, and the run named; it admits no run and proposes no turn.';
  s.properties.screens.properties.operationsDrawn.$comment = 'The composer and the review draw one operation per card, in order, with each provider and what feeds it; binding the first card to the second through the rendered forms feeds the second from the first.';
  write(f, s);
}

// ------------------------------------------------------------------ the sheet lists the cards
edit('src/views/workbench/orchestration.js', (s) => {
  s = once(s, ` * The derive sheet (?derive=root or a call's cursor): what the composition will bind as the provider of its first
 * operation (for the whole run, what produced the run's outcome) and the operation that called it, a title, and the post
 * (workbench/input/compose-derive). Nothing of the run or of the capability is copied; deriving runs nothing and needs no
 * approval. Cancel is a link back.`, ` * The derive sheet (?derive=root or a call's cursor; docs/composition-lifecycle.md 2.3): the scope (this run, or what an
 * operation called), every capability card the composition will place, in order, a title, and the post
 * (workbench/input/compose-derive). Nothing of the run or of a capability is copied; deriving runs nothing and needs no
 * approval. Cancel is a link back.`);
  s = once(s, `      <p class="wb-oc-hint">\${icon('info', 'wb-i-xs')}<span>\${D.another}</span></p></div>\`;`, `      <p class="wb-oc-hint">\${icon('info', 'wb-i-xs')}<span>\${D.another}</span></p></div>
    <div class="wb-oc-from"><p class="wb-oc-sheet-k">\${fill(D.cards, { count: num(s.capabilities.length) })}</p><ol class="wb-oc-cards">\${s.capabilities.map((/** @type {string} */ id) => html\`<li><code>\${id}</code></li>\`)}</ol></div>\`;`);
  s = once(s, `      <div class="wb-oc-choice">\${icon('card', 'wb-i-sm')}<div><b>\${root ? D.fromRoot : fill(D.fromCall, { operation: named ?? String(s.call) })}</b><code>\${s.capabilityId}</code><small>\${D.fromNote}</small></div></div>`, `      <div class="wb-oc-choice">\${icon('route', 'wb-i-sm')}<div><b>\${root ? D.fromRoot : fill(D.fromCall, { operation: named ?? String(s.call) })}</b><code>\${s.capabilityId}</code><small>\${D.fromNote}</small></div></div>`);
  return s;
});
edit('public/css/workbench.css', (s) => once(s, `.wb-oc-title{max-width:none}`, `.wb-oc-title{max-width:none}
.wb-oc-cards{margin:6px 0 0;padding-left:22px;display:grid;gap:3px;max-height:260px;overflow:auto;font-size:12.5px}
.wb-oc-cards code{color:var(--accent-light);overflow-wrap:anywhere}`));
