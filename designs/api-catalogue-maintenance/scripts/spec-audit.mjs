// @ts-check
/**
 * The spec audit: every beat of every scene replayed with the design's own step (js/scene.js act) and held to the feature spec it touches.
 * Each beat is one of four kinds, read from what it does and the screen it leaves:
 *   a  it changes a capability, command or circuit (it carries SEJ edits): the strip shows, for every source it changes, its SEJ before and
 *      after, the spec lines it changes (or that the spec is unchanged) and its telemetry (or that it is unchanged);
 *   b  it opens or inspects one (an editor, a command, a circuit or a part of it): the screen reaches its spec, a part as its spec beside its
 *      SEJ (linkedRevealHtmlOf), a circuit as its whole spec, anything else as a link to it (data-spec-of);
 *   c  it changes what is offered or read about one elsewhere (the change set, a generation, a consumer's need, Google Cloud's capabilities,
 *      a store a capability's statements read): the screen links each one it names to its spec;
 *   d  it touches no capability (SQL, the estimate, settings): said so.
 * A capability or command of the catalogue that keeps no spec at all falls short wherever it is shown.
 *
 *   node designs/api-catalogue-maintenance/scripts/spec-audit.mjs     writes data/spec-audit.json and prints every shortfall; exits 1 on one
 *   import { auditOf } from './spec-audit.mjs';   auditOf(D) → [{ scene, beat, kind, ids, short: [] }]
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, bundle } from './bundle.mjs';

const at = (/** @type {string} */ p) => pathToFileURL(path.join(DESIGN, p)).href;
const { beatsOf, act, startOf, stripAt } = await import(at('js/scene.js'));
const { view, popupOf } = await import(at('js/app.js'));
const { partOf } = await import(at('js/lens.js'));
const { consumerOf, makeFor, makeOf } = await import(at('js/consumer.js'));
const { declBehind } = await import(at('js/declare.js'));
const { specOf, specsNaming } = await import(at('js/declare-draw.js'));

/** What the screen a beat leaves is about: its kind and the capabilities it names. @param {any} S @param {any} D */
function lookOf(S, D) {
  const ed = S.editor, { kind, key } = partOf(S.sel ?? ''), C = consumerOf(S, D);
  const made = (/** @type {any} */ m) => (!m || m.kind === 'foundation' || m.kind === 'own' ? null : m.kind === 'sql' ? specsNaming(S, D, m.id) : [m.id, ...(m.kind === 'command' && declBehind(D, m.id) ? [declBehind(D, m.id).id] : [])]);
  if (ed?.declare) return { kind: 'b', ids: ed.wrote ? [ed.declare] : [] };
  if (ed?.id === 'new') return { kind: 'b', ids: [], whole: true };
  if (ed?.make) { const ids = made(makeOf(C, ed.make)); return ids ? { kind: 'b', ids } : { kind: 'd', ids: [] }; }
  if (ed?.key) return { kind: 'b', ids: [ed.key] };
  if (S.panel === 'changes') return { kind: 'c', ids: [...new Set(S.changes.map((/** @type {any} */ c) => c.cap)), ...S.decl] };
  if (S.view === 'circuit' && S.cap) return { kind: 'b', ids: [S.cap], part: kind, circuit: true };
  if (kind === 'command' || kind === 'op') return { kind: 'b', ids: [key] };
  if (kind === 'need') { const ids = made(makeFor(C, key)); return ids ? { kind: 'c', ids } : { kind: 'd', ids: [] }; }
  if (kind === 'gen') { const g = S.gens.find((/** @type {any} */ x) => x.id === key); return { kind: 'c', ids: [...g.added, ...g.revised, ...(g.declaredNew ?? [])] }; }
  if (kind === 'gcap') return { kind: 'c', ids: [key] };
  return { kind: 'd', ids: [] };
}

/** Every beat of every scene, audited. @param {any} D */
export function auditOf(D) {
  const out = [];
  for (const id of D.story.scenes) {
    const scene = D.scenes[id];
    let S = startOf(D, scene);
    for (const [i, b] of beatsOf(scene).entries()) {
      for (const a of b.do) S = act(S, a, D, view(S, D));
      const strip = stripAt(D, scene, i), html = view(S, D, strip), short = [];
      // a: every source the beat changes, its spec and its telemetry, changed or said to be as they were.
      if (b.sej) for (const sec of strip.split('<section class="strip-item"').slice(1)) {
        const cap = /data-strip="([^"]*)"/.exec(sec)?.[1];
        if (!/data-t="strip-(spec|specSame)"|data-t="specSame"/.test(sec)) short.push(`${cap}: its strip says nothing of its spec`);
        if (!/data-t="strip-telemetry"|data-t="telemetrySame"/.test(sec)) short.push(`${cap}: its strip says nothing of its telemetry`);
      }
      const L = lookOf(S, D);
      for (const x of L.ids) {
        const spec = specOf(S, D, x);
        if (!spec) { if (S.E.circuits[x]) short.push(`${x} keeps no feature spec`); continue; }
        const reached = L.part ? html.includes('class="lk-') : L.circuit ? html.includes('data-t="spec-text"') : html.includes(`data-spec-of="${x}"`);
        if (!reached) short.push(`${x}: the screen doesn't reach its spec`);
      }
      // A capability hovered: its popup says the tool it is offered as, from its spec.
      const h = b.do.at(-1)?.hover, hid = h?.split(':').at(-1);
      if (h && specOf(S, D, hid) && !popupOf(S, D, h).includes(`data-spec-of="${hid}"`)) short.push(`${hid}: its popup doesn't reach its spec`);
      if (h && specOf(S, D, hid) && L.kind === 'd') L.kind = 'c';
      if (L.whole && html.includes('data-sej') && !html.includes('data-t="spec-text"')) short.push('the new command shows no spec beside its SEJ');
      out.push({ scene: id, beat: b.id, kind: b.sej ? 'a' : L.kind, ids: L.ids, short });
    }
  }
  return out;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const R = auditOf(bundle()), bad = R.filter((r) => r.short.length);
  fs.writeFileSync(path.join(DESIGN, 'data/spec-audit.json'), JSON.stringify({ $schema: '../contracts/spec-audit.draft.schema.json', about: 'Every beat of every scene held to the feature spec it touches (scripts/spec-audit.mjs): a changes, b inspects, c offers elsewhere, d touches no capability.', beats: R }, null, 1) + '\n');
  const by = (/** @type {string} */ k) => `${k} ${R.filter((r) => r.kind === k).length} (${bad.filter((r) => r.kind === k).length} short)`;
  for (const r of bad) console.log(`${r.scene} ${r.beat} [${r.kind}]: ${r.short.join('; ')}`);
  console.log(`${R.length} beats: ${['a', 'b', 'c', 'd'].map(by).join(', ')}`);
  process.exit(bad.length ? 1 : 0);
}
