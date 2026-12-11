// @ts-check
/**
 * Writes each beat's `sej` edits (contracts/sej-edit.draft.schema.json) into the scenes that author capabilities, from what the beat's own
 * actions make: a scaffold beat (a provider's, or a new capability's) a `scaffold` edit, a typed step a `step` edit with exactly the expression saved, a typed selection an `outcome`
 * edit, a changed expression a `change` at the pointer that differs, a call to a capability (one the scene wrote, or one the catalogue has) a `step` and then a `bind`. The scene's
 * starting world (`sejWorld`) is empty. scripts/check.mjs then holds the engine's sources after every beat equal to applySejEdits of the edits.
 *
 *   node designs/circuit-maintenance/scripts/sej-edits.mjs            every scene in data/sej.json `authors`
 *   node designs/circuit-maintenance/scripts/sej-edits.mjs sej compose  only those
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, bundle } from './bundle.mjs';

const imp = (/** @type {string} */ p) => import(pathToFileURL(path.join(DESIGN, p)).href);
const { beatsOf, act } = await imp('js/scene.js');
const { initial, sourceOfWritten, newScaffoldOf } = await imp('js/app.js');
const { live } = await imp('js/model.js');
const P = await imp('js/providers.js');
const D = bundle();

/** The sources the engine holds for the capabilities a scene writes, each as the SEJ source contract has it. @param {any} S */
export function worldOf(S, D) {
  /** @type {Record<string, any>} */ const w = {};
  for (const [cap, c] of Object.entries(S.E.circuits)) {
    if (D.circuits[cap] || !live(c) || /** @type {any} */ (c)._state !== 'added') continue;
    const src = sourceOfWritten(S.E, D, cap);
    w[cap] = {
      id: cap,
      given: src.given.map((/** @type {any} */ f) => ({ name: f.name, ...(f.type ? { type: f.type } : {}), ...(f.schema ? { schema: f.schema } : {}) })),
      steps: src.steps.filter((/** @type {any} */ s) => s.expression).map((/** @type {any} */ s) => ({ name: s.name, ...(s.provider ? { provider: s.provider } : {}), expression: s.expression })),
      outcomes: src.outcomes.filter((/** @type {any} */ o) => o.when).map((/** @type {any} */ o) => ({ id: o.id, ...(o.classification ? { classification: o.classification } : {}), when: o.when })),
    };
  }
  return w;
}

/** The smallest leaf changes between two expressions, by pointer into them. @param {any} a @param {any} b @param {string} at @returns {{ at: string, to: any }[]} */
function leaves(a, b, at) {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  const obj = (/** @type {any} */ x) => x && typeof x === 'object' && !Array.isArray(x);
  if (obj(a) && obj(b) && JSON.stringify(Object.keys(a)) === JSON.stringify(Object.keys(b))) return Object.keys(a).flatMap((k) => leaves(a[k], b[k], at + '/' + k.replace(/~/g, '~0').replace(/\//g, '~1')));
  return [{ at, to: b }];
}

/**
 * The edits that take one world to the next. A step that calls a capability the scene wrote is written, then bound to it (`bind`); so is one
 * that calls any provider `binds` accepts (the fractal: a capability bound into the call step's slot through its port).
 * @param {any} w0 @param {any} w1 @param {Map<string, any>} specs caps this beat scaffolded, with their specs @param {(provider: string) => boolean} [binds]
 */
export function editsOf(w0, w1, specs, binds = () => false) {
  /** @type {any[]} */ const out = [];
  for (const [k, n] of Object.entries(w1)) {
    const p = w0[k];
    if (!p) {
      if (specs.has(k)) { out.push({ source: k, scaffold: specs.get(k) }); continue; }
      out.push({ source: k, create: { id: k, given: [], steps: [], outcomes: [] } });
    }
    const base = p ?? { given: [], steps: [], outcomes: [] };
    // After a scaffold the world is what the scaffold wrote; what else differs is written on top of it.
    const was = !p && specs.has(k) ? null : base;
    if (!was) continue;
    for (const g of n.given) if (JSON.stringify(was.given.find((/** @type {any} */ x) => x.name === g.name)) !== JSON.stringify(g)) out.push({ source: k, given: g });
    for (const g of was.given) if (!n.given.some((/** @type {any} */ x) => x.name === g.name)) out.push({ source: k, remove: `/given/${g.name}` });
    for (const s of n.steps) {
      const q = was.steps.find((/** @type {any} */ x) => x.name === s.name);
      if (!q) { const { provider, ...rest } = s; const known = provider && (w0[provider] || w1[provider] || binds(provider)); out.push({ source: k, step: known ? rest : s }); if (known) out.push({ source: k, bind: { step: s.name, provider } }); }
      else for (const l of leaves(q.expression, s.expression, `/steps/${s.name}/expression`)) out.push({ source: k, change: l.at, to: l.to });
    }
    for (const s of was.steps) if (!n.steps.some((/** @type {any} */ x) => x.name === s.name)) out.push({ source: k, remove: `/steps/${s.name}` });
    for (const o of n.outcomes) {
      const q = was.outcomes.find((/** @type {any} */ x) => x.id === o.id);
      if (!q) out.push({ source: k, outcome: o });
      else for (const l of leaves(q.when, o.when, `/outcomes/${o.id}/when`)) out.push({ source: k, change: l.at, to: l.to });
    }
    for (const o of was.outcomes) if (!n.outcomes.some((/** @type {any} */ x) => x.id === o.id)) out.push({ source: k, remove: `/outcomes/${o.id}` });
  }
  for (const k of Object.keys(w0)) if (!w1[k]) out.push({ source: k, drop: true });
  return out;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : D.sej.authors;
  for (const id of ids) {
    const file = path.join(DESIGN, 'data/scenes', id + '.json');
    const scene = JSON.parse(fs.readFileSync(file, 'utf8'));
    let S = initial(D, D.scenes[id].start), w = worldOf(S, D);
    const beats = beatsOf(D.scenes[id]);
    const edits = [];
    for (const b of beats) {
      const specs = new Map();
      for (const a of b.do) {
        const S0 = S;
        S = act(S0, a, D);
        if (a.click === 'ok' && S0.editor?.id === 'pv-scaffold') {
          const p = P.partsOf(S0, D).ports.find((/** @type {any} */ x) => `port:${x.id}` === S0.sel);
          const cap = String(S0.form.id).trim();
          if (p) { const { open, ...spec } = { ...P.scaffoldSpecOf(D, p, cap), open: 0 }; specs.set(cap, spec); }
        }
        // A new capability is scaffolded from what it is named with.
        if (a.click === 'ok' && S0.editor?.id === 'new') { const spec = newScaffoldOf(S0, D); specs.set(spec.id, spec); }
      }
      const w1 = worldOf(S, D), e = editsOf(w, w1, specs, (p) => !!D.circuits[p]);
      edits.push(e);
      w = w1;
    }
    let i = 0;
    for (const c of scene.chapters) for (const b of c.beats) { const e = edits[i++]; if (e.length) b.sej = e; else delete b.sej; }
    scene.sejWorld = {};
    fs.writeFileSync(file, JSON.stringify(scene, null, 2) + '\n');
    console.log(id + ': ' + edits.filter((e) => e.length).length + ' beats carry edits');
  }
}
