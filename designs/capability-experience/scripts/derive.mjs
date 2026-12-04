// @ts-check
/**
 * Drafts a UI/UX contract (contracts/experience.draft.schema.json) for every capability that has none, from its declared operations
 * alone, so every capability has an experience before anyone authors one: each operation a beat of its own, its beat read from the rules in
 * data/kinds/kinds.json derive (a call in a kept run's graph, then the platform of the port it is bound through, then its declared kind; an
 * operation none of them names is refused, never given a beat by guess), its words the operation's name, each capability it invokes a tile,
 * and an end for every variant its outcome contract declares, toned by the variant's classification, and the end no variant matches.
 * A derived contract says origin: derived. An authored contract is never written over.
 *
 *   node designs/capability-experience/scripts/derive.mjs            draft every capability a kept run executed that has no contract, and redraft derived ones
 *   node designs/capability-experience/scripts/derive.mjs --check    write nothing; exit 1 when a derived contract is not what its capability derives
 */
import fs from 'node:fs';
import path from 'node:path';
import { load, declared, executionsOf, spoken, emblemOf, ROOT } from './model.mjs';

const check = process.argv.includes('--check');
const M = load();
const K = M.kinds;
/** @type {string[]} */
const refused = [];
let wrote = 0, differ = 0;
const ids = [...new Set([...M.timelines.values()].flatMap((t) => t.executions.map((/** @type {any} */ x) => x.capability)))].sort();
for (const id of ids) {
  const had = M.experiences.get(id);
  if (had?.origin === 'authored') continue;
  const cap = M.capabilities.get(id);
  if (!cap) { refused.push(`${id}: a kept run executed it, and no capability document of the console's holds it`); continue; }
  const calls = new Set(executionsOf(M, id).flatMap(({ x }) => x.operations.filter((/** @type {any} */ o) => o.role === 'call').map((/** @type {any} */ o) => o.id)));
  const steps = declared(cap).map((/** @type {any} */ o) => {
    const call = calls.has(o.name);
    const beat = call ? K.derive.call : K.derive.platforms[o.platform] ?? K.derive.kinds[o.kind];
    if (!beat) refused.push(`${id} ${o.name}: no rule of kinds.json derive names its platform (${o.platform}) or its kind (${o.kind})`);
    return { operation: o.name, beat: beat ?? K.derive.call, say: { doing: spoken(o.name), done: spoken(o.name) }, presents: 'beat', ...(call ? { child: { as: K.derive.child } } : {}) };
  });
  const tone = (/** @type {string} */ c) => K.tones[c === 'success' ? 'success' : 'failure'];
  const ends = [
    ...cap.then.variants.map((/** @type {any} */ v) => ({ variant: v.id, tone: tone(v.classification), say: spoken(v.id.toLowerCase().replace(/_/g, '-')), glyph: K.derive.ends[tone(v.classification)] })),
    { variant: 'unmatched', tone: K.tones.unmatched, say: spoken('unmatched'), glyph: K.derive.ends[K.tones.unmatched] },
  ];
  const doc = {
    $schema: '../../contracts/experience.draft.schema.json',
    capability: id,
    origin: 'derived',
    aligns: {
      experience: cap.words?.experience?.id ?? null,
      authority: { id: cap.authority.id, version: cap.authority.version, digest: cap.authority.digest },
      scenario: cap.scenario.digest,
      input: cap.contracts.input,
      output: cap.contracts.output,
    },
    component: { kind: K.derive.component, title: cap.name, glyph: K.derive.glyph, emblem: emblemOf(M, cap) },
    steps,
    ends,
  };
  const text = JSON.stringify(doc, null, 1) + '\n';
  const file = path.join(ROOT, M.folders.experiences, `${id}.json`);
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) continue;
  if (check) { differ++; console.log(`derive.mjs: ${id} is not what its capability derives`); continue; }
  fs.writeFileSync(file, text);
  wrote++;
}
for (const r of refused) console.log(`derive.mjs: refused: ${r}`);
if (!check) console.log(`derive.mjs: ${wrote} derived contract${wrote === 1 ? '' : 's'} written, ${ids.length} capabilities in the kept runs`);
process.exit(refused.length || differ ? 1 : 0);
