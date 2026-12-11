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
const { live, roleAt } = await imp('js/model.js');
const P = await imp('js/providers.js');
const { applySejEdits } = await imp('js/from-sej.js');
const { featureOfSource } = await imp('js/feature.js');
const D = bundle();

/**
 * The sources the engine holds for the capabilities a scene writes, each as the SEJ source contract has it, and for `keys` (capabilities the
 * estate keeps that the scene changes) what of them SEJ holds: each step with an expression or a model role. What a circuit's source bundle
 * keeps is read as the source members it is: its named transformations, where its outcomes continue (each later scenario is a circuit of its own, js/app.js
 * laterOf, read as any other). @param {any} S @param {any} D @param {string[]} [keys]
 */
export function worldOf(S, D, keys = []) {
  /** @type {Record<string, any>} */ const w = {};
  for (const [cap, c] of Object.entries(S.E.circuits)) {
    if (!live(c) || (!keys.includes(cap) && (D.circuits[cap] || /** @type {any} */ (c)._state !== 'added'))) continue;
    const src = sourceOfWritten(S.E, D, cap), B = /** @type {any} */ (c).bundle ?? {}, ops = /** @type {any} */ (c).operations ?? [];
    // Each step as the source holds it: its expression, the provider it calls with the role its model is chosen by, a list it calls once per item
    // of, or the statement the estate keeps for it as written. A call the estate binds with no provider named of its own names its platform.
    const stepOf = (/** @type {any} */ s) => {
      const op = ops.find((/** @type {any} */ o) => o.name === s.name && live(o)), r = op?.kind === 'invocation' ? roleAt(S.E, cap, s.name) : null;
      if (op?.kind === 'statement' && !s.expression) return { name: s.name, statement: { language: op.language, text: op.configuration?.statement ?? op.binding } };
      const provider = s.provider ?? r?.via ?? (op?.kind === 'invocation' && keys.includes(cap) ? op.provider : null);
      if (!s.expression && !provider) return null;
      return { name: s.name, ...(provider ? { provider } : {}), ...(s.expression ? { expression: s.expression } : {}), ...(r ? { role: { selection: r.selection ?? null, ...(r.instructions ? { instructions: r.instructions } : {}) } } : {}), ...(op?.each ? { each: op.each.items, as: op.each.as, limit: op.each.limit } : {}) };
    };
    const continues = (B.transitions ?? []).filter((/** @type {any} */ t) => t.topologyKind === 'selection' && t.from?.scenarioId === cap).map((/** @type {any} */ t) => ({ outcome: t.selectsVariant, scenario: t.to.scenarioId, ...(t.edgeGroupId ? { group: t.edgeGroupId } : {}), ...((B.edgeGroups ?? []).find((/** @type {any} */ g) => g.groupId === t.edgeGroupId)?.policy ? { policy: B.edgeGroups.find((/** @type {any} */ g) => g.groupId === t.edgeGroupId).policy } : {}) }));
    w[cap] = {
      id: cap,
      given: src.given.map((/** @type {any} */ f) => ({ name: f.name, ...(f.type ? { type: f.type } : {}), ...(f.schema ? { schema: f.schema } : {}) })),
      steps: src.steps.map((/** @type {any} */ s) => stepOf(s)).filter(Boolean),
      outcomes: src.outcomes.filter((/** @type {any} */ o) => o.when).map((/** @type {any} */ o) => ({ id: o.id, ...(o.classification ? { classification: o.classification } : {}), when: o.when })),
      ...Object.fromEntries(MEMBERS.filter(([m]) => src[m]?.length).map(([m]) => [m, src[m]])),
      ...((B.semanticTransformations ?? []).length ? { named: B.semanticTransformations.map((/** @type {any} */ t) => ({ id: t.id, expression: t.expression })) } : {}),
      ...(continues.length ? { continues } : {}),
      ...(src.answer ? { answer: src.answer } : {}),
    };
    // Its spec, in step with what the source holds (js/feature.js featureOfSource), as applySejEdits keeps it.
    if (/** @type {any} */ (c).feature) w[cap].feature = featureOfSource(/** @type {any} */ (c).feature, w[cap]);
  }
  return w;
}

/** The source's other lists: each by the member that tells its items apart, and the edit that writes one. */
export const MEMBERS = /** @type {const} */ ([['providers', 'id', 'provider'], ['examples', 'label', 'example'], ['named', 'id', 'named'], ['continues', 'outcome', 'continues']]);
const ptr = (/** @type {string} */ k) => k.replace(/~/g, '~0').replace(/\//g, '~1');

/** The smallest changes between two parts of a spec, into lists too, a member added at its own pointer. @param {any} a @param {any} b @param {string} at @returns {{ at: string, to: any }[]} */
const deep = (a, b, at) => (JSON.stringify(a) === JSON.stringify(b) ? [] : a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b) && (!Array.isArray(a) || a.length === b.length) && Object.keys(a).every((k) => k in b)
  ? Object.keys(b).flatMap((k) => (k in a ? deep(a[k], b[k], at + '/' + ptr(k)) : [{ at: at + '/' + ptr(k), to: b[k] }])) : [{ at, to: b }]);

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
 * With `members`, the source's other lists (MEMBERS), its answer and each step's each, as, limit and role are written too (a caller that kept
 * only steps and outcomes before passes none and gets what it got).
 * @param {any} w0 @param {any} w1 @param {Map<string, any>} specs caps this beat scaffolded, with their specs @param {(provider: string) => boolean} [binds] @param {boolean} [members]
 */
export function editsOf(w0, w1, specs, binds = () => false, members = false) {
  /** @type {any[]} */ const out = [];
  for (const [k, n] of Object.entries(w1)) {
    const p = w0[k], mark = out.length;
    // A capability that begins with its feature spec is scaffolded from it (the `feature` edit); what else differs is written on top.
    const fed = !p && members && n.feature ? applySejEdits(w0, [{ source: k, feature: n.feature }])[k] : null;
    if (!p) {
      if (specs.has(k)) { out.push({ source: k, scaffold: specs.get(k) }); continue; }
      out.push(fed ? { source: k, feature: n.feature } : { source: k, create: { id: k, given: [], steps: [], outcomes: [] } });
    }
    const base = p ?? fed ?? { given: [], steps: [], outcomes: [] };
    // After a scaffold the world is what the scaffold wrote; what else differs is written on top of it.
    const was = !p && specs.has(k) ? null : base;
    if (!was) continue;
    for (const g of n.given) if (JSON.stringify(was.given.find((/** @type {any} */ x) => x.name === g.name)) !== JSON.stringify(g)) out.push({ source: k, given: g });
    for (const g of was.given) if (!n.given.some((/** @type {any} */ x) => x.name === g.name)) out.push({ source: k, remove: `/given/${g.name}` });
    for (const s of n.steps) {
      const q = was.steps.find((/** @type {any} */ x) => x.name === s.name);
      if (!q) { const { provider, ...rest } = s; const known = provider && s.expression && !s.each && (w0[provider] || w1[provider] || binds(provider)); out.push({ source: k, step: known ? rest : s }); if (known) out.push({ source: k, bind: { step: s.name, provider } }); }
      else for (const m of members ? ['expression', 'each', 'as', 'limit', 'role'] : ['expression']) for (const l of leaves(q[m], s[m], `/steps/${s.name}/${m}`)) out.push({ source: k, change: l.at, to: l.to });
    }
    for (const s of was.steps) if (!n.steps.some((/** @type {any} */ x) => x.name === s.name)) out.push({ source: k, remove: `/steps/${s.name}` });
    for (const o of n.outcomes) {
      const q = was.outcomes.find((/** @type {any} */ x) => x.id === o.id);
      if (!q) out.push({ source: k, outcome: o });
      else for (const l of leaves(q.when, o.when, `/outcomes/${o.id}/when`)) out.push({ source: k, change: l.at, to: l.to });
    }
    for (const o of was.outcomes) if (!n.outcomes.some((/** @type {any} */ x) => x.id === o.id)) out.push({ source: k, remove: `/outcomes/${o.id}` });
    for (const [m, by, as] of members ? MEMBERS : []) {
      for (const x of n[m] ?? []) {
        const q = (was[m] ?? []).find((/** @type {any} */ y) => y[by] === x[by]);
        if (!q) out.push({ source: k, [as]: x });
        else for (const l of leaves(q, x, `/${m}/${ptr(x[by])}`)) out.push({ source: k, change: l.at, to: l.to });
      }
      for (const x of was[m] ?? []) if (!(n[m] ?? []).some((/** @type {any} */ y) => y[by] === x[by])) out.push({ source: k, remove: `/${m}/${ptr(x[by])}` });
    }
    if (members && n.answer && JSON.stringify(was.answer) !== JSON.stringify(n.answer)) out.push({ source: k, answer: n.answer });
    // What its spec says beyond what the SEJ brings it in step with (js/feature.js featureOfSource): a change at its pointer in the spec.
    if (members && n.feature) {
      const mid = applySejEdits({ ...w0, [k]: base }, out.slice(mark).filter((e) => !e.feature && !e.create))[k];
      for (const l of deep(mid.feature, n.feature, '/feature')) out.push({ source: k, change: l.at, to: l.to });
    }
  }
  for (const k of Object.keys(w0)) if (!w1[k]) out.push({ source: k, drop: true });
  return out;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : D.sej.authors;
  for (const id of ids) {
    const file = path.join(DESIGN, 'data/scenes', id + '.json');
    const scene = JSON.parse(fs.readFileSync(file, 'utf8'));
    const keys = Object.keys(scene.sejWorld ?? {});
    let S = initial(D, D.scenes[id].start), w = worldOf(S, D, keys);
    const start = w;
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
      const w1 = worldOf(S, D, keys), e = editsOf(w, w1, specs, (p) => !!D.circuits[p], true);
      edits.push(e);
      w = w1;
    }
    let i = 0;
    for (const c of scene.chapters) for (const b of c.beats) { const e = edits[i++]; if (e.length) b.sej = e; else delete b.sej; }
    scene.sejWorld = start;
    fs.writeFileSync(file, JSON.stringify(scene, null, 2) + '\n');
    console.log(id + ': ' + edits.filter((e) => e.length).length + ' beats carry edits');
  }
}
