// @ts-check
/**
 * Drafts a UI/UX contract (contracts/experience.draft.schema.json) for every capability that has none, from its declared operations
 * alone, so every capability has an experience before anyone authors one. Its circuit is all its scenarios (model.mjs circuitOf), and every
 * operation is placed by its kind, never refused, by the rules in data/kinds/kinds.json derive.operations: an invoke-port by the call it made
 * in a kept run, else its port's platform, else its declared kind, else the kind's own beat; an invoke-scenario as a beat that enters the
 * scenario it runs, that scenario's beats folded under it; a for-each as its body's beat repeated, its bound shown; a project-state as a
 * beat. An operation the read cannot place whole (an invoke-port bound to no port, an invoke-scenario whose target is unread, a for-each whose
 * body is unread) is drawn as what it is and carries its dock finding (derive.findings), which names its route. Its words are the operation's
 * name, each capability it invokes a tile, and an end for every variant its outcome contract declares, toned by the variant's
 * classification, and the end no variant matches. A derived contract says origin: derived. An authored contract is never written over.
 *
 *   node designs/capability-experience/scripts/derive.mjs            draft every capability a kept run executed that has no contract, and redraft derived ones
 *   node designs/capability-experience/scripts/derive.mjs --check    write nothing; exit 1 when a derived contract is not what its capability derives,
 *                                                                    or a capability a kept run executed is not drawn
 */
import fs from 'node:fs';
import path from 'node:path';
import { load, circuitOf, executionsOf, spoken, emblemOf, ROOT } from './model.mjs';

const check = process.argv.includes('--check');
const M = load();
const K = M.kinds;
/** A capability that is not drawn: the only failure, besides a contract that is not what it derives. @type {string[]} */
const undrawn = [];
let wrote = 0, differ = 0;
const ids = [...new Set([...M.timelines.values()].flatMap((t) => t.executions.map((/** @type {any} */ x) => x.capability)))].sort();
for (const id of ids) {
  const had = M.experiences.get(id);
  if (had?.origin === 'authored') continue;
  const cap = M.capabilities.get(id);
  if (!cap) { undrawn.push(`${id}: a kept run executed it, and no capability document of the console's holds it`); continue; }
  const calls = new Set(executionsOf(M, id).flatMap(({ x }) => x.operations.filter((/** @type {any} */ o) => o.role === 'call').map((/** @type {any} */ o) => o.id)));
  const ops = circuitOf(M, cap), graph = M.graphs.get(id);
  // A scenario an invoke-scenario runs folds under it (and under what that one folds into).
  const enters = new Map(ops.filter((o) => o.does === 'invoke-scenario' && o.runs).map((o) => [o.runs, o]));
  const host = (/** @type {any} */ o) => { let h = enters.get(o.scenario), n = 0; while (h && enters.get(h.scenario) && n++ < ops.length) h = enters.get(h.scenario); return h; };
  const steps = ops.map((/** @type {any} */ o) => {
    const call = calls.has(o.name), rule = K.derive.operations[o.does], into = host(o);
    const unplaced = (o.does === 'invoke-port' && !o.port) || (o.does === 'invoke-scenario' && !o.runs) || (o.does === 'for-each' && !o.body);
    const beat = o.does === 'invoke-port' ? (call ? K.derive.call : K.derive.platforms[o.platform] ?? K.derive.kinds[o.kind] ?? rule.beat) : rule.beat;
    return {
      operation: o.name, beat, say: { doing: spoken(o.name), done: spoken(o.name) }, ...(into ? { presents: 'folded', into: into.name } : { presents: 'beat' }),
      ...(call ? { child: { as: K.derive.child } } : {}), ...(o.runs ? { enters: o.runs } : {}), ...(o.does === 'for-each' ? { repeats: { bound: o.bound ?? null } } : {}),
      ...(unplaced ? { finding: rule.unplaced } : {}),
    };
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
      ...(graph && graph.scenarios.length > 1 ? { scenarios: graph.scenarios.map((/** @type {any} */ g) => ({ id: g.id, digest: g.digest })) } : {}),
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
for (const r of undrawn) console.log(`derive.mjs: not drawn: ${r}`);
if (!check) console.log(`derive.mjs: ${wrote} derived contract${wrote === 1 ? '' : 's'} written, ${ids.length} capabilities in the kept runs`);
process.exit(undrawn.length || differ ? 1 : 0);
