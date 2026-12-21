// @ts-check
/**
 * Deterministic scenario resolution's screens, drawn in circuit maintenance's shell (its top bar, view bar, stage, lenses, tiles, chips and
 * the agent's dock, styles/circuit.css) from the bundle alone, and the state each beat leaves. Every circuit is circuit maintenance's drawing
 * of an SEJ source (layoutCircuit, drawCircuit) with its kernel above each provider, lit by a run of the shared engine (fixtureRunOf, through
 * lightsOf). Every disposition is the resolver's run (js/resolve.js): nothing here decides what an action serves. Every word is
 * data/surface.json's; every glyph a role of data/glyphs.json.
 *
 * Three views, narrow and deep: Resolution (each public action of a project beside the obligations in scope, an arrow for each answer the
 * resolver gave, and the action open tied on its obligation's scenario circuit, facet by facet, expected beside observed), Scenarios (the
 * scenarios document the resolution projects: each scenario's circuit, its operations bound to the project's circuits by content, every
 * step claimed or unassigned with its reason), and Rules (the resolver itself, its circuit, run on its fixtures through the kernel).
 *
 *   initial(D, id) · begin(D, s, k) · apply(D, s, t) · seek(D, id, k) · targets(D, s) · viaOf(D, s, t) · shellHtml(D, s) · factsOf(D, s) · gainOf(D, s)
 */
import { contextOf } from './resolve.js';
import { fill } from '../../circuit-maintenance/js/model.js';
import { icon } from '../../circuit-maintenance/js/lens.js';
import { layoutCircuit } from '../../circuit-maintenance/js/layout.js';
import { drawCircuit, cut } from '../../circuit-maintenance/js/draw.js';
import { lightsOf } from '../../circuit-maintenance/js/lights.js';
import { fixtureRunOf, circuitDocOfSej } from '../../circuit-maintenance/js/from-sej.js';
import { revealOfDoc, stripOfSources, stripHtmlOf } from '../../circuit-maintenance/js/sej-strip.js';
import { gherkinOf } from '../../circuit-maintenance/js/feature.js';
import { paintOf, inlineOf } from '../../coding-agent/js/syntax.js';
import GL from '../data/glyphs.json' with { type: 'json' };

export const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {any} scene */
export const beatsOf = (scene) => scene.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => ({ ...b, chapter: c.id })));

/** The resolution context of a bundle, worked out once. @type {WeakMap<any, any>} */
const contexts = new WeakMap();
/** @param {any} D */
export const ctx = (D) => { if (!contexts.has(D)) contexts.set(D, contextOf(D)); return contexts.get(D); };
/** @param {any} D @param {string | null} id */
const dispo = (D, id) => D.dispositions.dispositions.find((/** @type {any} */ x) => x.id === id) ?? null;
/** @param {any} D @param {string | null} d */
const toneOf = (D, d) => dispo(D, d)?.tone ?? 'info';
/** @param {any} D @param {string} v a candidate's verdict, or a facet's */
const verdictOf = (D, v) => D.dispositions.verdicts.find((/** @type {any} */ x) => x.id === v) ?? { id: v, tone: 'info', glyph: GL.unknown, word: v };
/** @param {any} D @param {string} id */
const declOf = (D, id) => D.obligations.obligations.find((/** @type {any} */ o) => o.id === id);
/** @param {any} D @param {string} id */
const revOf = (D, id) => D.project.revisions.find((/** @type {any} */ r) => r.id === id);
const short = (/** @type {string} */ d) => String(d ?? '').replace(/^sha256:/, '').slice(0, 10);

// ------------------------------------------------------------------ the state

/** @param {any} D @param {string} id */
export function initial(D, id) {
  const st0 = D.scenes[id].start ?? {};
  return {
    scene: id, at: 0, view: st0.view ?? D.surface.views[0].id, rev: st0.rev ?? D.project.revisions[0].id,
    landed: [...(st0.landed ?? [st0.rev ?? D.project.revisions[0].id])], observed: [...(st0.observed ?? [])], resolved: [...(st0.resolved ?? [])],
    inScope: [...(st0.inScope ?? [])], supplied: [...(st0.supplied ?? [])], accepted: { ...(st0.accepted ?? {}) }, worded: st0.worded ?? true,
    trigger: /** @type {string | null} */ (null), cand: /** @type {string | null} */ (null), tie: /** @type {string | null} */ (null), item: /** @type {string | null} */ (null),
    scenario: /** @type {string | null} */ (null), sel: /** @type {string | null} */ (null), focus: /** @type {string | null} */ (null), fixture: /** @type {string | null} */ (null),
    ranFixtures: !!st0.ranFixtures, edit: /** @type {any} */ (null), dock: !!st0.dock, said: /** @type {any[]} */ ([]), form: /** @type {Record<string, string>} */ ({}), quiet: false,
    presses: 0, runs: /** @type {string[]} */ ([]),
  };
}

/** What the state has resolved at its revision: nothing until Resolve is pressed there. @param {any} D @param {any} s */
const resOf = (D, s) => (s.resolved.includes(s.rev) ? ctx(D).resolution(s) : []);
/** @param {any} D @param {any} s @param {string | null} [a] */
const resAt = (D, s, a = s.trigger) => resOf(D, s).find((/** @type {any} */ x) => x.trigger.action === a) ?? null;
/** The scenarios document at the state, once resolved there. @param {any} D @param {any} s */
const docOf = (D, s) => (s.resolved.includes(s.rev) ? ctx(D).document(s) : null);

/** The facts an agent's words are filled from. @param {any} D @param {any} s */
export function factsOf(D, s) {
  const R = ctx(D), w = R.world(s.rev), rd = R.reading(s.rev), res = resOf(D, s), x = resAt(D, s), doc = docOf(D, s), cov = R.coverage(s);
  const counts = Object.fromEntries(D.dispositions.dispositions.map((/** @type {any} */ d) => [d.id, res.filter((/** @type {any} */ r) => r.disposition === d.id).length]));
  return {
    project: D.project.name, revision: w.label, digest: short(w.digest), circuits: rd.circuits, steps: rd.steps, found: cov.found, observed: cov.observed, resolved: cov.resolved,
    claimed: doc?.coverage.claimed ?? 0, unassigned: doc?.coverage.unassigned ?? rd.steps, scenarios: doc?.scenarios.length ?? 0,
    action: x?.trigger.action ?? null, disposition: x?.disposition ?? null, obligation: x?.ids[0] ? declOf(D, x.ids[0]).title : null, candidates: x?.ids.length ?? 0,
    semantic: doc ? short(doc.digests.semantic) : null, binding: doc ? short(doc.digests.binding) : null, declarations: s.inScope.length,
    fixtures: D.fixtures.fixtures.length, ...counts,
  };
}

/** As beat k begins: the agent's turn, when the beat is the agent's: what it presses, then what it says, filled from the facts. @param {any} D @param {any} s @param {number} k */
export function begin(D, s, k) {
  const b = beatsOf(D.scenes[s.scene])[k];
  let x = { ...s, at: k + 1 };
  if (b?.agent) {
    for (const t of b.agent.press ?? []) x = apply(D, x, t);
    x = { ...x, dock: true, quiet: false, said: [...x.said, { glyph: b.agent.glyph, says: fill(b.agent.says, factsOf(D, x)), evidence: (b.agent.evidence ?? []).map((/** @type {any} */ e) => turnEvidence(D, x, e)) }] };
  }
  return x;
}

/** The presses that do the work. */
const WORK = new Set(['resolve', 'observe', 'supply', 'declare', 'choose', 'accept', 'fixtures']);

/** The state after a target is pressed. @param {any} D @param {any} s @param {string} t */
export function apply(D, s, t) {
  const [kind, ...rest] = t.split(':'), id = rest.join(':');
  if (WORK.has(kind)) s = { ...s, presses: s.presses + 1 };
  const open = (/** @type {any} */ x) => ({ ...x, quiet: false, dock: true });
  const R = ctx(D);
  switch (kind) {
    case 'agent': return { ...s, dock: !s.dock };
    case 'ask': return { ...s, said: [...s.said, { you: true, says: s.form.ask ?? '' }], form: { ...s.form, ask: '' } };
    case 'view': return { ...s, view: id, sel: null, item: null, focus: null, quiet: false };
    case 'resolve': {
      const x = { ...s, resolved: [...new Set([...s.resolved, s.rev])] };
      return { ...x, runs: [...s.runs, ...R.resolution(x).map((/** @type {any} */ r) => `${s.rev}|${r.trigger.action}|${r.disposition}`)] };
    }
    case 'observe': { const x = { ...s, observed: [...new Set([...s.observed, s.rev])], item: null }; return x.resolved.includes(x.rev) ? { ...x, runs: [...x.runs, ...R.resolution(x).map((/** @type {any} */ r) => `${x.rev}|${r.trigger.action}|${r.disposition}|observed`)] } : x; }
    case 'supply': { const x = { ...s, supplied: [...new Set([...s.supplied, id])], tie: null }; return { ...x, runs: [...x.runs, ...rerun(D, x)] }; }
    case 'declare': { const x = { ...s, inScope: [...new Set([...s.inScope, id])], tie: null, focus: null }; return { ...x, runs: [...x.runs, ...rerun(D, x)] }; }
    case 'choose': { const [a, o] = id.split('|'); const x = { ...s, accepted: { ...s.accepted, [a]: o }, tie: null, cand: o }; return { ...x, runs: [...x.runs, ...rerun(D, x)] }; }
    case 'accept': {
      const acc = { ...s.accepted };
      for (const r of resOf(D, s)) if (r.disposition === D.ruleset.proposes) acc[r.trigger.action] = r.ids[0];
      return { ...s, accepted: acc };
    }
    case 'land': {
      const x = { ...s, rev: id, landed: [...new Set([...s.landed, id])], edit: { from: s.rev, to: id }, tie: null, item: null, sel: null };
      // A revision lands and its actions are resolved again at once, on the evidence kept.
      const y = s.resolved.includes(s.rev) ? { ...x, resolved: [...new Set([...x.resolved, id])] } : x;
      return { ...y, runs: [...y.runs, ...(y.resolved.includes(id) ? R.resolution(y).map((/** @type {any} */ r) => `${id}|${r.trigger.action}|${r.disposition}`) : [])] };
    }
    case 'rev': return { ...s, rev: id, tie: null, item: null, sel: null };
    case 'trigger': { if (s.trigger === id) return { ...s, trigger: null, cand: null, tie: null }; const r = resAt(D, s, id); return { ...s, view: D.surface.views[0].id, trigger: id, cand: r?.ids[0] ?? r?.verdicts[0]?.id ?? null, tie: null, item: null, sel: null, focus: null }; }
    case 'cand': return { ...s, cand: id, tie: null, sel: null };
    case 'tie': return s.tie === id ? { ...s, tie: null } : { ...s, tie: id, sel: null };
    case 'case': return s.item === id ? { ...s, item: null } : open({ ...s, item: id, focus: null, sel: null });
    case 'scenario': return s.scenario === id ? { ...s, scenario: null, sel: null } : { ...s, view: D.surface.views[1].id, scenario: id, sel: null, item: null, focus: null };
    case 'part': return s.sel === id ? { ...s, sel: null } : open({ ...s, sel: id, focus: null, item: null });
    case 'tile': case 'unassigned': case 'decl': return s.focus === t ? { ...s, focus: null } : open({ ...s, focus: t, sel: null, item: null });
    case 'gain': return s.focus === 'gain' ? { ...s, focus: null } : open({ ...s, focus: 'gain', sel: null, item: null });
    case 'worded': return { ...s, worded: !s.worded };
    case 'fixtures': return { ...s, ranFixtures: true, runs: [...s.runs, ...D.fixtures.fixtures.map((/** @type {any} */ f) => `fixture|${f.id}`)] };
    case 'fixture': return s.fixture === id ? { ...s, fixture: null } : open({ ...s, fixture: id, sel: null, focus: null });
    case 'close': return s.focus ? { ...s, focus: null } : s.sel ? { ...s, sel: null } : s.item ? { ...s, item: null } : s.fixture ? { ...s, fixture: null } : { ...s, quiet: true };
    case 'cam': case 'theme': return s;
    default: throw new Error(`no target ${t}`);
  }
}
/** The resolver's runs a change brings, once the revision is resolved. @param {any} D @param {any} s */
const rerun = (D, s) => (s.resolved.includes(s.rev) ? ctx(D).resolution(s).map((/** @type {any} */ r) => `${s.rev}|${r.trigger.action}|${r.disposition}|${s.inScope.length}|${s.supplied.length}|${Object.keys(s.accepted).length}`) : []);

/** @param {any} s @param {string} t @param {string} text */
export const typeIn = (s, t, text) => ({ ...s, form: { ...s.form, [t.replace(/^input:/, '')]: text } });
/** What a beat types leaves in its field. @param {any} D @param {any} s @param {any} a */
export const typedOf = (D, s, a) => (a.append ? (s.form[String(a.type).replace(/^input:/, '')] ?? '') + a.text : a.text);

/** The state after the first k beats of a scene. @param {any} D @param {string} id @param {number} k */
export function seek(D, id, k) {
  let s = initial(D, id);
  for (const [j, b] of beatsOf(D.scenes[id]).slice(0, k).entries()) {
    s = begin(D, s, j);
    for (const a of b.do) {
      const t = a.click ?? a.hover ?? a.type;
      if (!t) continue;
      if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
      if (a.click) s = apply(D, s, a.click);
      else if (a.type) s = typeIn(s, a.type, typedOf(D, s, a));
    }
  }
  return { ...s, at: k };
}

/** What a person presses first to bring a target into view. @param {any} D @param {any} s @param {string} t */
export function viaOf(D, s, t) {
  if (!s.dock && /^(input:ask|ask:go)$/.test(t)) return 'agent';
  // A scenario is opened from the Scenarios view, a fixture from the Rules view: the person presses its tab first.
  const on = { scenario: D.surface.views[1].id, fixture: D.surface.views[2].id, fixtures: D.surface.views[2].id }[t.split(':')[0]];
  if (on && s.view !== on) return `view:${on}`;
  return null;
}

/** Every target the screen draws now, read from the page itself. @param {any} D @param {any} s */
export function targets(D, s) {
  const out = new Set(['agent', 'theme']);
  for (const m of shellHtml(D, s).matchAll(/data-t="([^"]+)"/g)) out.add(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  return out;
}

// ------------------------------------------------------------------ small parts

const btn = (/** @type {string} */ t, /** @type {string} */ inner, cls = '', label = '') => `<button type="button" class="${cls}" data-t="${esc(t)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}>${inner}</button>`;
const lens = (/** @type {string} */ tone, /** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ line, /** @type {string} */ body, cls = '', acts = '') => `<section class="lens ${cls}"><header class="lens-head tone-${tone}"><span class="medal">${icon(g)}</span><div class="lens-title"><h2 title="${esc(title)}">${esc(title)}</h2>${line ? `<p title="${esc(line)}">${esc(line)}</p>` : ''}</div>${acts ? `<span class="opts">${acts}</span>` : ''}</header>${body}</section>`;
const tile = (/** @type {string} */ tone, /** @type {string} */ g, /** @type {string} */ l, /** @type {any} */ v, /** @type {string} */ about, t = '', on = false, full = v) => `<div class="tile tone-${tone}${on ? ' on' : ''}" tabindex="0"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="tile-l">${esc(l)}</span><span class="tile-v">${esc(v)}</span><span class="pop" role="tooltip"><b>${esc(l)} · ${esc(full)}</b><span>${esc(about)}</span></span></div>`;
const guide = (/** @type {string} */ g, /** @type {string} */ title, about = '', cls = '', t = '', extra = '') => `<span class="chips sr-g"><span class="chip ${cls}" tabindex="0" aria-label="${esc(title)}"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="chip-w">${esc(title)}</span><span class="pop" role="tooltip"><b>${esc(title)}</b>${extra}${about ? `<span>${esc(about)}</span>` : ''}</span></span></span>`;
const json = (/** @type {any} */ D, /** @type {any} */ v) => `<pre class="sej-out">${paintOf(D, 'json', JSON.stringify(v, null, 2))}</pre>`;
const place = (/** @type {any} */ D) => D.shell.places.find((/** @type {any} */ p) => p.id === D.surface.place);
const camBar = (/** @type {any} */ D) => `<div class="cam sr-cam">${D.look.camera.controls.map((/** @type {string} */ k) => btn(`cam:${k}`, `${icon(k)}<span class="sr">${esc(D.surface.camera[k])}</span>`, 'tb icon-only', D.surface.camera[k])).join('')}</div>`;
/** A canvas the camera fits a drawing to. @param {string} id @param {number} w @param {number} h @param {string} svg @param {string} label */
const canvas = (id, w, h, svg, label, focus = '') => `<div class="sr-canvas" data-drawing="${esc(id)}" data-focus="${esc(focus)}" style="--sr-aspect: ${Math.round(w)} / ${Math.round(h)}" role="figure" aria-label="${esc(label)}">${svg}</div>`;
/** A value in colour, inline. @param {any} D @param {any} v */
const inline = (D, v) => inlineOf(D, v === undefined ? null : v);
const paint = (/** @type {any} */ D) => (/** @type {string} */ l, /** @type {string} */ x) => paintOf(D, D.languages[l] ? l : 'json', x);
const pill = (/** @type {any} */ D, /** @type {string | null} */ d) => `<span class="sr-disp tone-${toneOf(D, d)}">${icon(dispo(D, d)?.glyph ?? GL.unknown)}<b>${esc(d ?? D.surface.resolution.notResolved)}</b></span>`;

// ------------------------------------------------------------------ circuits

/** A circuit laid out once per source. @type {WeakMap<any, any>} */
const laidOut = new WeakMap();
/** @param {any} D @param {any} src @param {string} kernel */
function laid(D, src, kernel) {
  if (!laidOut.has(src)) { const doc = circuitDocOfSej(src); laidOut.set(src, { doc, lay: layoutCircuit(doc, [], D.cm.look.layout, { edit: false, kernels: D.cm.kernels, kernel }) }); }
  return laidOut.get(src);
}
/** A run, as circuit maintenance's lights read it. @param {any} r @param {any} src @param {string} kernel */
const litOf = (r, src, kernel) => {
  const o = src.outcomes.find((/** @type {any} */ x) => x.id === r.outcome);
  return { kernel, given: r.given, steps: r.steps.map((/** @type {any} */ y) => ({ op: y.name, result: y.skipped ? 'skip' : r.caught?.step === y.name ? 'fail' : 'ok', answer: y.calls?.[0]?.answer, value: y.value })), outcome: o ? { id: o.id, classification: o.classification } : { id: null, classification: 'unmatched' } };
};
/** @param {any} D @param {any} src @param {string} kernel @param {any} run */
function lightsFor(D, src, kernel, run) {
  if (!run) return new Map();
  return lightsOf({ circuits: { [src.id]: laid(D, src, kernel).doc }, roles: [] }, D.cm, src.id, litOf(run, src, kernel), null, { kernel });
}
/** A circuit's SVG, its parts pressable as part:<id>, or bare inside a chip. @param {any} D @param {any} src @param {string} kernel @param {any} o */
function circuitSvg(D, src, kernel, o = {}) {
  const c = laid(D, src, kernel);
  const svg = drawCircuit(c.lay, { D: D.cm, c: c.doc, cap: src.id, sel: o.sel ?? null, related: o.related ?? new Set(), lights: o.lights ?? new Map(), lit: false, mini: !!o.mini });
  return o.mini ? svg.replace(/ data-t="[^"]*"/g, '') : svg.replace(/data-t="([^"]+)"/g, (_, t) => `data-t="part:${t}"`);
}
/** The part a tie's end names: the part itself, else the first of its kind. @param {any} lay @param {string} end */
const partAt = (lay, end) => lay.parts.find((/** @type {any} */ p) => p.t === end) ?? lay.parts.find((/** @type {any} */ p) => p.t.startsWith(`${end}:`)) ?? lay.parts.find((/** @type {any} */ p) => p.t === 'then');

/**
 * A scenario's SEJ, written by rule from its obligation's declaration and the project's binding: its input the spec's fields, one step for
 * each operation (realized by the page kernel over the ranges it is bound to), and one outcome for each variant, selected by the change the
 * observation answers. Written the same way for every obligation; never by hand. @param {any} D @param {any} sc a scenario of the document
 */
const scenarioSources = new Map();
export function scenarioSej(D, sc) {
  const key = JSON.stringify(sc);
  if (!scenarioSources.has(key)) {
    const d = declOf(D, sc.obligation), last = sc.operations.at(-1)?.id, X = D.ruleset.scenario;
    scenarioSources.set(key, {
      id: sc.id, intent: sc.event.responsibility,
      given: sc.input.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, schema: { type: f.type, description: f.says } })),
      steps: [
        ...sc.operations.map((/** @type {any} */ op) => ({ name: op.id, provider: X.provider, expression: { op: 'object', fields: { operation: op.label, at: { op: 'literal', value: op.at } } } })),
        { name: X.answer, expression: { op: 'object', fields: { change: { op: 'path', path: `${last}.${X.change}` } } } },
      ],
      outcomes: d.contracts.variants.map((/** @type {any} */ v) => ({ id: v.outcome, classification: X.classes[v.classification], when: { op: 'equals', left: { op: 'path', path: `${X.answer}.${X.change}` }, right: v.change } })),
    });
  }
  return scenarioSources.get(key);
}
/** A case run on a scenario's circuit through the page kernel: every operation answered by what the case observed. @param {any} D @param {any} src @param {any} d @param {string} c @param {any} o */
function caseRun(D, src, d, c, o) {
  const v = d.contracts.variants.find((/** @type {any} */ x) => x.id === d.evidence.cases.find((/** @type {any} */ k) => k.case === c)?.variant);
  const answers = Object.fromEntries(src.steps.filter((/** @type {any} */ st) => st.provider).map((/** @type {any} */ st) => [st.name, { change: o?.change ?? null }]));
  return fixtureRunOf(src, { label: c, given: {}, answers, expect: v ? { outcome: v.outcome } : null }, { world: {}, kernels: D.cm.kernels, kernel: D.ruleset.scenario.kernel });
}

/**
 * A tie pressed, opened on the drawing over its ends: each end outlined, its values in a callout numbered as the tie is, a line between
 * two ends, the verdict at the foot of the last. @param {any} D @param {any} T @param {{ w: number, h: number }} whole
 */
function tieOver(D, T, whole) {
  const L = D.look.tie.part;
  const over = (/** @type {any} */ b) => { const up = b.y - L.gap - L.h; return { x: Math.max(0, Math.min(b.x + b.w / 2 - L.w / 2, whole.w - L.w)), y: up >= 0 ? up : Math.max(0, Math.min(b.y + b.h + L.gap, whole.h - L.h)), w: L.w, h: L.h }; };
  const at = T.ends.map((/** @type {any} */ e) => ({ ...e, call: over(e.box) }));
  if (at.length > 1 && Math.abs(at[0].call.x - at[1].call.x) < L.w + L.gap && Math.abs(at[0].call.y - at[1].call.y) < L.h + L.gap) at[1].call = { ...at[1].call, x: at[0].call.x + L.w + L.gap, y: at[0].call.y };
  const mid = (/** @type {any} */ b) => [b.x + b.w / 2, b.y + b.h / 2];
  const out = [`<g class="sr-tieon tone-${T.tone}" role="group" aria-label="${esc(T.title)}"><title>${esc(T.title)}</title>`];
  for (const e of at) out.push(`<rect class="sr-call-end" x="${e.box.x - 4}" y="${e.box.y - 4}" width="${e.box.w + 8}" height="${e.box.h + 8}" rx="12"/>`);
  if (at.length > 1) { const [[x1, y1], [x2, y2]] = [mid(at[0].call), mid(at[1].call)]; out.push(`<line class="sr-call-tie" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`); }
  at.forEach((/** @type {any} */ e, /** @type {number} */ i) => {
    const rows = e.rows.map((/** @type {any[]} */ [k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('');
    const foot = i === at.length - 1 ? `<p class="sr-call-v">${icon(T.verdict.glyph)}<span>${esc(T.verdict.word)}</span></p>` : '';
    out.push(`<foreignObject x="${e.call.x}" y="${e.call.y}" width="${e.call.w}" height="${e.call.h}"><div xmlns="http://www.w3.org/1999/xhtml" class="sr-call tone-${T.tone}" style="--sr-call: ${L.font}px"><b class="sr-call-h"><i class="sr-calln">${esc(T.n)}</i><span>${e.head}</span></b><dl class="sr-call-rows ${L.rows}">${rows}</dl>${foot}</div></foreignObject>`);
  });
  out.push('</g>');
  return out.join('');
}

/**
 * A board: chips, each holding a circuit's own drawing at the chip's scale, in columns and rows, with an arrow for each tie between two.
 * @param {any} D @param {any[]} items { id, t, col, row, title, sub, glyph, tone, on?, circuit?: { src, kernel, run? }, value? } @param {any[]} arrows { from, to, tone, label? } @param {string} title
 */
function board(D, items, arrows, title) {
  const L = D.look.board, C = L.chip, at = new Map();
  for (const it of items) at.set(it.id, { ...it, x: L.pad + it.col * (C.w + L.gap * 3), y: L.pad + L.title + it.row * (C.h + L.gap), w: C.w, h: C.h });
  const all = [...at.values()], W = Math.max(...all.map((c) => c.x + c.w)) + L.pad, H = Math.max(...all.map((c) => c.y + c.h)) + L.pad;
  const out = [`<svg class="estate sr-board" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(title)}">`, `<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(title)}</text>`];
  out.push('<defs><marker id="sr-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="arrow-head"/></marker></defs>');
  for (const a of arrows) {
    const p = at.get(a.from), q = at.get(a.to);
    if (!p || !q) continue;
    // An arrow leaves the side of its chip that faces the chip it points at.
    const back = p.col > q.col, sx = back ? p.x : p.x + p.w, sy = p.y + p.h / 2, tx = back ? q.x + q.w + 2 : q.x - 2, ty = q.y + q.h / 2, mx = (sx + tx) / 2;
    out.push(`<path class="inv sr-arc tone-${a.tone}" d="M${sx},${sy} C${mx},${sy} ${mx},${ty} ${tx},${ty}" marker-end="url(#sr-arrow)"/><circle class="pin sr-pin tone-${a.tone}" cx="${sx}" cy="${sy}" r="3.5"/>`);
  }
  for (const c of all) {
    out.push(`<g class="chip sr-chip tone-${c.tone ?? 'info'}${c.on ? ' on' : ''}"${c.t ? ` data-t="${esc(c.t)}" tabindex="0" role="button"` : ''} aria-label="${esc(c.title)}">`);
    out.push(`<title>${esc([c.title, c.sub].filter(Boolean).join(' · '))}</title><rect class="chip-box" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="12"/>`);
    out.push(`<use href="#i-${c.glyph}" x="${c.x + 12}" y="${c.y + 9}" width="18" height="18" class="gl chip-g"/>`);
    out.push(`<text class="chip-name" x="${c.x + 38}" y="${c.y + 23}">${esc(cut(c.title, c.w - 50, 14))}</text>`);
    if (c.circuit) {
      const lc = laid(D, c.circuit.src, c.circuit.kernel), svg = circuitSvg(D, c.circuit.src, c.circuit.kernel, { mini: true, lights: lightsFor(D, c.circuit.src, c.circuit.kernel, c.circuit.run) });
      out.push(`<svg x="${c.x + C.inset}" y="${c.y + C.head}" width="${c.w - C.inset * 2}" height="${c.h - C.head - C.foot}" viewBox="0 0 ${lc.lay.w} ${lc.lay.h}" preserveAspectRatio="xMidYMid meet">${svg.replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>$/, '</g>')}</svg>`);
    } else if (c.value !== undefined) out.push(`<foreignObject x="${c.x + C.inset}" y="${c.y + C.head}" width="${c.w - C.inset * 2}" height="${c.h - C.head - C.foot}"><div xmlns="http://www.w3.org/1999/xhtml" class="sr-chipv">${inline(D, c.value)}</div></foreignObject>`);
    if (c.sub) out.push(`<text class="chip-end" x="${c.x + 14}" y="${c.y + c.h - 12}">${esc(cut(c.sub, c.w - 28, 12))}</text>`);
    out.push('</g>');
  }
  out.push('</svg>');
  return { svg: out.join(''), w: W, h: H };
}

/** A grid of cells: a row for each action, a column for each case, each cell what the case observed, lit by the open obligation's verdict. @param {any} D @param {any[]} rows @param {string[]} cols @param {(r: any, c: string) => any} cell @param {string} title @param {string | null} sel */
function cells(D, rows, cols, cell, title, sel) {
  const L = D.look.cells, W = L.pad * 2 + L.side + cols.length * (L.w + L.gap), H = L.pad * 2 + L.title + L.axis + rows.length * (L.h + L.gap);
  const out = [`<svg class="sr-cells" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(title)}"><text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(title)}</text>`];
  cols.forEach((c, i) => out.push(`<text class="sr-axis" x="${L.pad + L.side + i * (L.w + L.gap) + L.w / 2}" y="${L.pad + L.title + L.axis - 8}" text-anchor="middle">${esc(cut(D.obligations.cases.find((/** @type {any} */ k) => k.id === c)?.label ?? c, L.w, 11))}</text>`));
  rows.forEach((r, j) => {
    const y = L.pad + L.title + L.axis + j * (L.h + L.gap);
    out.push(`<text class="sr-axis" x="${L.pad + L.side - 8}" y="${y + L.h / 2 + 4}" text-anchor="end">${esc(cut(r.trigger.action, L.side - 10, 11))}</text>`);
    cols.forEach((c, i) => {
      const x = L.pad + L.side + i * (L.w + L.gap), v = cell(r, c), key = `${r.trigger.action}|${c}`;
      out.push(`<g class="sr-cell tone-${v.tone}${sel === key ? ' on' : ''}${v.simulated ? ' sim' : ''}" data-t="case:${esc(key)}" tabindex="0" role="button"><title>${esc(`${r.trigger.action} · ${c} · ${v.label}`)}</title><rect x="${x}" y="${y}" width="${L.w}" height="${L.h}" rx="8"/><text x="${x + L.w / 2}" y="${y + L.h / 2 + 4}" text-anchor="middle">${esc(cut(v.label, L.w - 8, 10))}</text></g>`);
    });
  });
  out.push('</svg>');
  return { svg: out.join(''), w: W, h: H };
}

// ------------------------------------------------------------------ the shell

/** @param {any} D @param {any} s */
function top(D, s) {
  const B = Object.fromEntries(D.shell.bar.map((/** @type {any} */ b) => [b.id, b])), p = place(D), v = D.surface.views.find((/** @type {any} */ x) => x.id === s.view);
  const crumbs = [`<span class="crumb">${icon(p.glyph)}<span>${esc(p.label)}</span></span>`, `<span class="crumb">${icon(GL.code)}<span>${esc(D.surface.code)}</span></span>`, `<span class="crumb">${icon(D.project.glyph)}<span>${esc(D.project.name)}</span></span>`];
  crumbs.push(`<span class="crumb here">${icon(v.glyph)}<span>${esc(v.label)}</span></span>`);
  return `<header class="top"><span class="brand">${icon(B.brand.glyph)}<b>${esc(B.brand.label)}</b><span>${esc(D.surface.shell.client)}</span></span>`
    + `<nav class="crumbs" aria-label="${esc(D.shell.trail.label)}">${crumbs.join(`<i class="sep">${icon(GL.trail)}</i>`)}</nav>`
    + `<div class="top-acts">${btn('agent', `${icon(B.agent.glyph)}<span>${esc(B.agent.label)}</span>`, `tb${s.dock ? ' on' : ''}`, B.agent.about)}`
    + btn('theme', `${icon(B.theme.glyph)}<span class="sr">${esc(B.theme.label)}</span>`, 'tb icon-only', B.theme.label) + '</div></header>';
}
/** @param {any} D @param {any} s */
function viewbar(D, s) {
  const seg = D.shell.places.map((/** @type {any} */ x) => `<span class="seg-b${x.id === D.surface.place ? ' on' : ''}" title="${esc(x.title)}">${icon(x.glyph)}${x.id === D.surface.place ? `<span>${esc(x.label)}</span>` : `<span class="sr">${esc(x.label)}</span>`}</span>`).join('');
  const views = D.surface.views.map((/** @type {any} */ v) => btn(`view:${v.id}`, `${icon(v.glyph)}<span>${esc(v.label)}</span>`, `seg-b${v.id === s.view ? ' on' : ''}`, v.about)).join('');
  const now = D.surface.views.find((/** @type {any} */ v) => v.id === s.view).about;
  return `<div class="viewbar"><div class="seg" role="tablist" aria-label="${esc(D.shell.rail.label)}">${seg}</div><div class="seg">${views}</div><p class="hint" title="${esc(now)}">${esc(now)}</p></div>`;
}

/** The tiles every view stands on: what each counts, worked out from the resolution; each opens its record. @param {any} D @param {any} s */
function tiles(D, s) {
  const R = ctx(D), w = R.world(s.rev), rd = R.reading(s.rev), cov = R.coverage(s), doc = docOf(D, s), T = D.surface.tile;
  const done = s.resolved.includes(s.rev);
  const v = (/** @type {any} */ t) => {
    if (t.shows === 'revision') return [fill(T.revision, { label: w.label }), 'info', fill(T.full, { label: w.label, digest: short(w.digest) })];
    if (t.shows === 'discovery') return [fill(T.discovery, cov), cov.observed === cov.found ? 'green' : 'info'];
    if (t.shows === 'resolution') return done ? [fill(T.resolution, cov), cov.resolved === cov.observed ? 'green' : 'amber'] : [T.none, 'info'];
    if (t.shows === 'steps') return done && doc ? [fill(T.steps, doc.coverage), 'info'] : [fill(T.stepsRead, rd), 'info'];
    if (t.shows === 'rules') return [fill(T.rules, { digest: short(D.ruleset.digest) }), 'info'];
    if (t.shows === 'semantic') return doc ? [fill(T.digest, { digest: short(doc.digests.semantic) }), 'green'] : [T.none, 'info'];
    if (t.shows === 'binding') return doc ? [fill(T.digest, { digest: short(doc.digests.binding) }), 'info'] : [T.none, 'info'];
    return [T.none, 'info'];
  };
  return `<div class="tiles sr-tiles sr-compact">${D.surface.tiles.map((/** @type {any} */ t) => { const [val, tone, full] = v(t); return tile(tone, t.glyph, t.label, val, t.about, `tile:${t.id}`, s.focus === `tile:${t.id}`, full ?? val); }).join('')}${gainTile(D, s)}</div>`;
}

/** The revisions landed so far, each pressable: the one open lit, its digest on hover. @param {any} D @param {any} s */
function revBar(D, s) {
  if (s.landed.length < 2) return '';
  const R = ctx(D), W = D.surface.edit;
  return `<div class="seg sr-revs" role="tablist" aria-label="${esc(W.revisions)}">${s.landed.map((/** @type {string} */ id) => { const w = R.world(id); return btn(`rev:${id}`, `${icon(GL.trail)}<span>${esc(w.label)}</span>`, `seg-b${id === s.rev ? ' on' : ''}`, `${w.label} · ${short(w.digest)}`); }).join('')}</div>`;
}
/** What the last revision changed in the SEJ, before and after: circuit maintenance's shared strip. @param {any} D @param {any} s */
function editStrip(D, s) {
  const E = s.edit;
  if (!E || E.to !== s.rev) return revBar(D, s);
  const R = ctx(D), a = R.world(E.from), b = R.world(E.to);
  const ids = [...new Set([...Object.keys(a.sources), ...Object.keys(b.sources)])].filter((k) => JSON.stringify(a.sources[k] ?? null) !== JSON.stringify(b.sources[k] ?? null));
  const items = ids.slice(0, D.look.strip.most).map((k) => stripHtmlOf(stripOfSources(a.sources[k] ?? null, b.sources[k] ?? null, { D: D.cm }), { D: D.cm, W: D.cm.strip, paint: paint(D) })).join('');
  const more = ids.length > D.look.strip.most ? `<p class="ed-note">${icon(GL.edit)}<span>${esc(fill(D.surface.edit.more, { n: ids.length - D.look.strip.most }))}</span></p>` : '';
  return `${revBar(D, s)}<section class="sej-strip sr-strip" aria-label="${esc(D.surface.edit.title)}"><h3 class="sr-strip-h">${icon(GL.edit)}<span>${esc(fill(D.surface.edit.line, { from: a.label, to: b.label, n: ids.length, edits: revOf(D, E.to).edits ?? '' }))}</span></h3>${items}${more}</section>`;
}

// ------------------------------------------------------------------ Resolution

/** @param {any} D @param {any} s */
function resolutionPage(D, s) {
  const W = D.surface.resolution, R = ctx(D), rd = R.reading(s.rev), res = resOf(D, s), w = R.world(s.rev), done = s.resolved.includes(s.rev);
  const decls = R.declarations(s);
  // The board: each action holding its own circuit, each obligation in scope holding its scenario circuit, an arrow for each answer.
  const controls = rd.triggers.filter((/** @type {any} */ t) => res.some((/** @type {any} */ r) => r.trigger.id === t.id) || t.kind === D.ruleset.resolves);
  // The actions stand either side of the obligations, so the board is as wide as it is tall and every chip reads at the canvas's size.
  const rows = Math.max(1, Math.ceil(controls.length / 2));
  const chips = controls.map((/** @type {any} */ t, /** @type {number} */ i) => {
    const r = res.find((/** @type {any} */ x) => x.trigger.id === t.id);
    return { id: t.id, t: `trigger:${t.action}`, on: s.trigger === t.action, col: i < rows ? 0 : 2, row: i % rows, title: t.action, sub: r ? r.disposition : W.notResolved, glyph: t.glyph, tone: r ? toneOf(D, r.disposition) : 'info', circuit: { src: w.sources[t.roots[0]], kernel: D.ruleset.scenario.kernel } };
  });
  decls.forEach((/** @type {any} */ d, /** @type {number} */ i) => chips.push({ id: d.id, t: `decl:${d.id}`, on: s.focus === `decl:${d.id}`, col: 1, row: decls.length > 1 ? (i * (rows - 1)) / (decls.length - 1) : (rows - 1) / 2, title: d.title, sub: d.identity.owner, glyph: d.glyph, tone: 'info', value: { namespace: d.identity.namespace, feature: d.identity.feature, variants: d.contracts.variants.map((/** @type {any} */ v) => v.outcome) } }));
  const arrows = res.flatMap((/** @type {any} */ r) => (r.ids.length ? r.ids : []).map((/** @type {string} */ id) => ({ from: r.trigger.id, to: id, tone: toneOf(D, r.disposition) })));
  const b = board(D, chips, arrows, fill(W.board, { found: rd.triggers.length, n: controls.length, obligations: decls.length }));
  const acts = done ? '' : btn('resolve', `${icon(GL.resolve)}<span>${esc(W.resolve)}</span>`, 'act primary', W.resolveAbout);
  const stale = res.some((/** @type {any} */ r) => r.disposition === D.ruleset.stale);
  const observe = done && stale ? btn('observe', `${icon(GL.observe)}<span>${esc(W.observe)}</span>`, 'act primary', W.observeAbout) : '';
  const proposed = res.some((/** @type {any} */ r) => r.disposition === D.ruleset.proposes);
  const accept = done && proposed ? btn('accept', `${icon(GL.accept)}<span>${esc(W.accept)}</span>`, 'act primary', W.acceptAbout) : '';
  const tally = done ? `<div class="sr-tally">${D.dispositions.dispositions.map((/** @type {any} */ x) => { const n = res.filter((/** @type {any} */ r) => r.disposition === x.id).length; return n ? guide(x.glyph, `${x.id} · ${n}`, x.about, `tone-${x.tone}`) : ''; }).join('')}</div>` : `<p class="ed-note">${icon(GL.resolve)}<span>${esc(fill(W.unresolved, { n: controls.length }))}</span></p>`;
  // An action open, the board folds to a row of its actions, the open one lit, so its ties stand in view beneath; pressed again, it unfolds.
  const row = `<div class="sr-obs sr-row-acts">${controls.map((/** @type {any} */ t) => { const r = res.find((/** @type {any} */ x) => x.trigger.id === t.id), x = r ? dispo(D, r.disposition) : null; return guide(x?.glyph ?? t.glyph, `${t.action} · ${r?.disposition ?? W.notResolved}`, x?.about ?? W.notResolved, `tone-${x?.tone ?? 'info'}${s.trigger === t.action ? ' on' : ''}`, `trigger:${t.action}`); }).join('')}</div>`;
  const body = s.trigger ? `${row}` : `${tally}<div class="sr-runh">${camBar(D)}</div>${canvas(`board-${s.rev}-${decls.length}`, b.w, b.h, b.svg, W.title, `${s.trigger ?? ''}`)}`;
  const boardLens = lens(stale ? 'amber' : 'info', GL.resolve, W.title, fill(W.line, { revision: w.label, n: controls.length, obligations: decls.length }), body, s.trigger ? 'sr-run sr-boardf' : 'sr-run sr-boardl', `${s.trigger ? revBar(D, s) : ''}${acts}${observe}${accept}`);
  return `<div class="sr-page">${tiles(D, s)}${s.trigger ? '' : editStrip(D, s)}${boardLens}${s.trigger ? tieLens(D, s) : ''}${done ? observationsLens(D, s) : ''}</div>`;
}

/** The ties of one action's resolution against one candidate: each facet, expected (the declaration) beside observed (the facts). @param {any} D @param {any} r @param {any} d */
export function tiesOf(D, r, d) {
  const T = D.surface.ties, c = r.candidates.find((/** @type {any} */ x) => x.id === d.id), f = r.facts;
  if (!c) return [];
  const ok = (/** @type {boolean} */ b) => (b ? D.ruleset.facet.holds : D.ruleset.facet.fails);
  const ties = [
    { id: 'identity', label: T.identity, ends: ['given', 'event'], expected: { namespace: d.identity.namespace, scope: d.policies.scope, invocation: d.policies.invocation }, observed: { namespace: f.namespace, scope: f.scope, invocation: f.invocation }, verdict: ok(c.identity) },
    { id: 'policy', label: T.policy, ends: ['event', 'then'], expected: { policy: d.policies.policy, allowed: d.policies.allowed, required: d.policies.required }, observed: { policy: f.policy, effects: f.effects, inventoryComplete: f.inventoryComplete }, verdict: ok(c.policy && c.effects) },
    { id: 'input', label: T.input, ends: [`field:${d.contracts.request}`, 'given'], expected: { [d.contracts.request]: c.input.expected }, observed: { [d.contracts.request]: c.input.observed }, verdict: c.input.verdict },
    ...c.cases.map((/** @type {any} */ k) => { const v = d.contracts.variants.find((/** @type {any} */ x) => x.change === k.expected); return { id: `case-${k.case}`, case: k.case, label: fill(T.case, { case: D.obligations.cases.find((/** @type {any} */ x) => x.id === k.case)?.label ?? k.case }), ends: ['given', `variant:${v?.outcome ?? ''}`], expected: { change: k.expected, outcome: v?.outcome ?? null }, observed: { change: k.observed }, verdict: k.verdict }; }),
  ];
  return ties.map((x, i) => ({ ...x, n: i + 1 }));
}

/** The action open: tied on its obligation's scenario circuit, every facet numbered on the parts it ends on, the one pressed opened over them. @param {any} D @param {any} s */
function tieLens(D, s) {
  const W = D.surface.resolution, R = ctx(D), r = resAt(D, s);
  if (!r) return lens('info', GL.unknown, s.trigger, W.notResolved, '', 'sr-run sr-tiel');
  const decls = R.declarations(s), cands = r.verdicts.filter((/** @type {any} */ v) => v.verdict !== D.ruleset.outside || r.verdicts.length < 2);
  const d = decls.find((/** @type {any} */ x) => x.id === s.cand) ?? decls.find((/** @type {any} */ x) => x.id === cands[0]?.id);
  const tabs = r.verdicts.map((/** @type {any} */ v) => { const V = verdictOf(D, v.verdict), x = declOf(D, v.id); return btn(`cand:${v.id}`, `${icon(V.glyph)}<span>${esc(x.title)} · ${esc(V.word)}</span>`, `seg-b${d?.id === v.id ? ' on' : ''} tone-${V.tone}`, x.identity.owner); }).join('');
  if (!d) return lens(toneOf(D, r.disposition), dispo(D, r.disposition)?.glyph ?? GL.unknown, r.trigger.action, `${r.disposition} · ${dispo(D, r.disposition)?.about ?? ''}`, `<p class="ed-note">${icon(GL.unknown)}<span>${esc(W.noCandidates)}</span></p>`, 'sr-run sr-tiel');
  // The obligation's scenario circuit, as the projection writes it for this action.
  const sc = scenarioFor(D, s, d, r), src = scenarioSej(D, sc), c = laid(D, src, D.ruleset.scenario.kernel), ties = tiesOf(D, r, d);
  const tieOn = ties.find((x) => String(x.n) === s.tie) ?? null;
  const obs = ctx(D).evidenceAt(s), o = tieOn?.case && obs ? ctx(D).observations(obs)?.[r.trigger.action]?.[tieOn.case] ?? null : null;
  const run = tieOn?.case ? caseRun(D, src, d, tieOn.case, o) : null;
  const related = s.sel ? new Set([s.sel, ...c.lay.wires.filter((/** @type {any} */ x) => x.from === s.sel || x.to === s.sel).flatMap((/** @type {any} */ x) => [x.from, x.to])]) : new Set();
  let svg = circuitSvg(D, src, D.ruleset.scenario.kernel, { sel: s.sel, related, lights: lightsFor(D, src, D.ruleset.scenario.kernel, run) });
  const stack = new Map(), badges = [];
  for (const x of ties) for (const end of x.ends) {
    const p = partAt(c.lay, end); if (!p) continue;
    const k = stack.get(p.t) ?? 0; stack.set(p.t, k + 1);
    const tone = verdictOf(D, x.verdict).tone;
    badges.push(`<g class="sr-tie tone-${tone}${s.tie === String(x.n) ? ' on' : ''}" data-t="tie:${x.n}"><title>${esc(`${x.n} · ${x.label}`)}</title><circle cx="${p.x + p.w - 8 - k * 24}" cy="${p.y + 8}" r="11"/><text x="${p.x + p.w - 8 - k * 24}" y="${p.y + 12}" text-anchor="middle">${x.n}</text></g>`);
  }
  let open = '';
  if (tieOn) {
    const V = verdictOf(D, tieOn.verdict), [a, b2] = tieOn.ends.map((/** @type {string} */ e) => partAt(c.lay, e)), head = esc(`${tieOn.n} · ${tieOn.label}`);
    open = tieOver(D, { title: head, tone: V.tone, n: tieOn.n, verdict: { glyph: V.glyph, word: V.word }, ends: [{ box: a, head: esc(fill(W.declared, { title: d.title })), rows: [[W.expected, inline(D, tieOn.expected)]] }, { box: b2 ?? a, head: esc(fill(W.observedBy, { action: r.trigger.action })), rows: [[W.observed, inline(D, tieOn.observed)]] }] }, { w: c.lay.w, h: c.lay.h });
  }
  svg = svg.replace(/<\/svg>\s*$/, `${badges.join('')}${open}</svg>`);
  const strip = `<div class="sr-tierow"><div class="sr-obs">${ties.map((x) => { const V = verdictOf(D, x.verdict); return guide(V.glyph, `${x.n} · ${x.label}`, V.about, `tone-${V.tone}${s.tie === String(x.n) ? ' on' : ''}`, `tie:${x.n}`); }).join('')}</div>${camBar(D)}</div>`;
  const acts = actsFor(D, s, r, d);
  return lens(toneOf(D, r.disposition), dispo(D, r.disposition)?.glyph ?? GL.unknown, `${r.trigger.action} · ${r.disposition}`, fill(W.tieLine, { obligation: d.title, n: ties.length, kernel: D.ruleset.scenario.kernel }), `<div class="seg sr-cands">${tabs}</div>${strip}${canvas(`ties-${r.trigger.action}-${d.id}-${s.rev}`, c.lay.w, c.lay.h, svg, d.title, `${s.tie ?? ''}/${s.sel ?? ''}`)}`, 'sr-run sr-tiel', acts);
}
/** What the open resolution calls for, each an act the data declares (data/acts.json). @param {any} D @param {any} s @param {any} r @param {any} d */
function actsFor(D, s, r, d) {
  return D.acts.filter((/** @type {any} */ a) => a.when.dispositions.includes(r.disposition) && (!a.when.action || a.when.action === r.trigger.action) && (!a.when.obligation || a.when.obligation === d.id) && !(a.does.supply && s.supplied.includes(a.does.supply)) && !(a.does.declare && s.inScope.includes(a.does.declare)))
    .map((/** @type {any} */ a) => btn(a.does.supply ? `supply:${a.does.supply}` : a.does.declare ? `declare:${a.does.declare}` : `choose:${r.trigger.action}|${d.id}`, `${icon(a.glyph)}<span>${esc(fill(a.label, { obligation: d.title }))}</span>`, 'act primary', a.about)).join('');
}
/** The scenario an obligation stands as for an action: the document's where it is in it, else the projection of this action alone. @param {any} D @param {any} s @param {any} d @param {any} r */
function scenarioFor(D, s, d, r) {
  const doc = docOf(D, s), sc = doc?.scenarios.find((/** @type {any} */ x) => x.obligation === d.id);
  if (sc) return sc;
  const spec = d.spec, b = d.bindings.find((/** @type {any} */ x) => x.project === D.project.id);
  return { id: d.intent.scenario, obligation: d.id, input: { fields: spec.input.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, says: f.says })) }, event: spec.event, operations: (b?.operations ?? []).map((/** @type {any} */ op) => ({ id: op.id, label: op.label, at: op.receives && !op.at ? r.trigger.roots.map((/** @type {string} */ x) => ({ circuit: x })) : op.at })) };
}

/** What each action observed on each case, a cell each, lit by the open action's obligation where one is open. @param {any} D @param {any} s */
function observationsLens(D, s) {
  const W = D.surface.observations, R = ctx(D), res = resOf(D, s), at = R.evidenceAt(s), obs = at ? R.observations(at) : null;
  const cols = [...new Set(R.declarations(s).flatMap((/** @type {any} */ d) => d.evidence.cases.map((/** @type {any} */ c) => c.case)))];
  const cell = (/** @type {any} */ r, /** @type {string} */ c) => {
    const o = obs?.[r.trigger.action]?.[c] ?? null, cand = r.candidates.find((/** @type {any} */ x) => x.id === (r.ids[0] ?? null))?.cases.find((/** @type {any} */ k) => k.case === c);
    return { label: o ? D.surface.changes[o.change] ?? o.change : W.unseen, tone: !o ? 'amber' : cand ? verdictOf(D, cand.verdict).tone : 'info', simulated: !!o?.simulated };
  };
  const b = cells(D, res, cols, cell, fill(W.title, { revision: at ? R.world(at).label : W.none, n: res.length, cases: cols.length }), s.item);
  return lens('info', GL.observe, fill(W.title, { revision: at ? R.world(at).label : W.none, n: res.length, cases: cols.length }), W.line, `<div class="sr-runh">${camBar(D)}</div>${canvas(`cells-${at}-${cols.length}`, b.w, b.h, b.svg, W.line, s.item ?? '')}`, 'sr-run sr-cellsl');
}

// ------------------------------------------------------------------ Scenarios

/** @param {any} D @param {any} s */
function scenariosPage(D, s) {
  const W = D.surface.scenarios, R = ctx(D), doc = docOf(D, s), w = R.world(s.rev);
  if (!doc) return `<div class="sr-page">${tiles(D, s)}${lens('info', GL.scenario, W.title, W.empty, `<p class="ed-note">${icon(GL.resolve)}<span>${esc(W.emptyAbout)}</span></p>`, 'sr-run', btn('resolve', `${icon(GL.resolve)}<span>${esc(D.surface.resolution.resolve)}</span>`, 'act primary', D.surface.resolution.resolveAbout))}</div>`;
  const words = (/** @type {any} */ sc) => (s.worded ? D.wording.scenarios[sc.obligation]?.label ?? sc.label : sc.label);
  const chips = doc.scenarios.map((/** @type {any} */ sc, /** @type {number} */ i) => ({ id: sc.id, t: `scenario:${sc.id}`, on: s.scenario === sc.id, col: i % 3, row: Math.floor(i / 3), title: words(sc), sub: `${sc.identity} · ${sc.actions.length} · ${sc.stands.join(', ')}`, glyph: declOf(D, sc.obligation).glyph, tone: sc.stands.every((/** @type {string} */ x) => D.ruleset.resolved.includes(x)) ? 'green' : 'amber', circuit: { src: scenarioSej(D, sc), kernel: D.ruleset.scenario.kernel } }));
  const b = board(D, chips, [], fill(W.board, { n: doc.scenarios.length, revision: w.label }));
  const accept = resOf(D, s).some((/** @type {any} */ r) => r.disposition === D.ruleset.proposes) ? btn('accept', `${icon(GL.accept)}<span>${esc(D.surface.resolution.accept)}</span>`, 'act primary', D.surface.resolution.acceptAbout) : '';
  const word = btn('worded', `${icon(GL.wording)}<span>${esc(s.worded ? W.wordingOn : W.wordingOff)}</span>`, `seg-b${s.worded ? ' on' : ''}`, W.wordingAbout);
  const sc = doc.scenarios.find((/** @type {any} */ x) => x.id === s.scenario);
  // A scenario open, the document folds to a row of its scenarios, the open one lit, so its circuit stands in view beneath.
  const row = `<div class="sr-tierow"><div class="sr-obs">${doc.scenarios.map((/** @type {any} */ x) => guide(declOf(D, x.obligation).glyph, `${words(x)} · ${x.stands.join(', ')}`, `${x.identity} · ${x.actions.join(', ')}`, `tone-${x.stands.every((/** @type {string} */ y) => D.ruleset.resolved.includes(y)) ? 'green' : 'amber'}${s.scenario === x.id ? ' on' : ''}`, `scenario:${x.id}`)).join('')}</div><div class="seg">${word}</div></div>`;
  const body = sc ? row : `<div class="sr-runh"><div class="seg">${word}</div>${camBar(D)}</div>${canvas(`doc-${s.rev}-${doc.scenarios.length}-${s.worded}`, b.w, b.h, b.svg, W.title, s.scenario ?? '')}`;
  const docLens = lens('info', GL.scenario, W.title, fill(W.line, { n: doc.scenarios.length, contract: doc.contractId, claimed: doc.coverage.claimed, steps: doc.coverage.steps }), body, sc ? 'sr-run sr-docf' : 'sr-run sr-docl', accept);
  return `<div class="sr-page">${tiles(D, s)}${revBar(D, s)}${docLens}${sc ? scenarioLens(D, s, sc) : ''}${unassignedLens(D, s, doc)}</div>`;
}
/** One scenario's circuit, its operations bound by content, each case a fixture run through the page kernel. @param {any} D @param {any} s @param {any} sc */
function scenarioLens(D, s, sc) {
  const W = D.surface.scenarios, d = declOf(D, sc.obligation), src = scenarioSej(D, sc), c = laid(D, src, D.ruleset.scenario.kernel), R = ctx(D);
  const at = R.evidenceAt(s), action = sc.actions[0], o = (k) => (at ? R.observations(at)?.[action]?.[k] ?? null : null);
  const runs = d.evidence.cases.map((/** @type {any} */ k) => ({ k, run: caseRun(D, src, d, k.case, o(k.case)) }));
  const lit = runs.find((x) => `${sc.id}|${x.k.case}` === s.item)?.run ?? null;
  const related = s.sel ? new Set([s.sel, ...c.lay.wires.filter((/** @type {any} */ x) => x.from === s.sel || x.to === s.sel).flatMap((/** @type {any} */ x) => [x.from, x.to])]) : new Set();
  const svg = circuitSvg(D, src, D.ruleset.scenario.kernel, { sel: s.sel, related, lights: lightsFor(D, src, D.ruleset.scenario.kernel, lit) });
  const fx = `<div class="sr-obs">${runs.map(({ k, run }) => guide(run.holds ? GL.ok : GL.counterexample, fill(W.fixture, { case: D.obligations.cases.find((/** @type {any} */ x) => x.id === k.case)?.label ?? k.case, action, outcome: run.outcome ?? W.none }), run.holds ? W.holds : W.fails, `tone-${run.holds ? 'green' : 'red'}${s.item === `${sc.id}|${k.case}` ? ' on' : ''}`, `case:${sc.id}|${k.case}`)).join('')}</div>`;
  const moved = R.declarations(s).find((/** @type {any} */ x) => x.id === d.id)?.bindings.flatMap((/** @type {any} */ b) => b.operations.flatMap((/** @type {any} */ op) => (op.bound ?? []).filter((/** @type {any} */ a) => a.moved).map((/** @type {any} */ a) => fill(W.moved, { op: op.label, from: a.moved, to: a.circuit })))) ?? [];
  const note = moved.length ? `<p class="ed-note">${icon(GL.moved)}<span>${esc(moved.join(' · '))}</span></p>` : '';
  return lens(sc.stands.every((/** @type {string} */ x) => D.ruleset.resolved.includes(x)) ? 'green' : 'amber', d.glyph, s.worded ? D.wording.scenarios[sc.obligation]?.label ?? sc.label : sc.label, fill(W.scenarioLine, { actions: sc.actions.join(', '), identity: sc.identity, kernel: D.ruleset.scenario.kernel }), `${note}<div class="sr-tierow">${fx}${camBar(D)}</div>${canvas(`sc-${sc.id}-${s.rev}`, c.lay.w, c.lay.h, svg, sc.label, `${s.sel ?? ''}/${s.item ?? ''}`)}`, 'sr-run sr-scl');
}
/** Every step no operation claims, by circuit, with its reason by rule: a row of guides, each opening its circuit's record. @param {any} D @param {any} s @param {any} doc */
function unassignedLens(D, s, doc) {
  const W = D.surface.scenarios, K = Object.fromEntries(D.project.reading.unassigned.map((/** @type {any} */ u) => [u.kind, u]));
  const by = D.project.reading.unassigned.map((/** @type {any} */ u) => ({ u, xs: doc.unassigned.filter((/** @type {any} */ x) => x.kind === u.kind) })).filter((x) => x.xs.length);
  const rows = by.map(({ u, xs }) => `<div class="sr-ua"><p class="sr-ua-h">${icon(u.glyph)}<b>${esc(fill(W.kind, { kind: D.surface.kinds[u.kind], n: xs.reduce((k, /** @type {any} */ x) => k + x.steps, 0) }))}</b><span>${esc(K[u.kind].says)}</span></p><div class="sr-obs">${xs.map((/** @type {any} */ x) => guide(GL.circuit, `${x.at} · ${x.steps}`, K[u.kind].says, s.focus === `unassigned:${x.at}` ? 'on' : '', `unassigned:${x.at}`)).join('')}</div></div>`).join('');
  return lens('info', GL.unassigned, fill(W.unassigned, doc.coverage), W.unassignedLine, rows, 'sr-run sr-ual');
}

// ------------------------------------------------------------------ Rules

/** The resolver's own circuit, run on its fixtures through the catalogue's kernel. @param {any} D @param {any} s */
function rulesPage(D, s) {
  const W = D.surface.rules, src = D.resolver, k = D.ruleset.kernel, c = laid(D, src, k);
  const fx = D.fixtures.fixtures, f = fx.find((/** @type {any} */ x) => x.id === s.fixture) ?? null;
  const run = f && s.ranFixtures ? fixtureRun(D, f) : null;
  const related = s.sel ? new Set([s.sel, ...c.lay.wires.filter((/** @type {any} */ x) => x.from === s.sel || x.to === s.sel).flatMap((/** @type {any} */ x) => [x.from, x.to])]) : new Set();
  const svg = circuitSvg(D, src, k, { sel: s.sel, related, lights: lightsFor(D, src, k, run) });
  const held = s.ranFixtures ? fx.filter((/** @type {any} */ x) => fixtureRun(D, x).holds).length : 0;
  const chips = `<div class="sr-obs">${fx.map((/** @type {any} */ x) => { const r = s.ranFixtures ? fixtureRun(D, x) : null; return guide(r ? (r.holds ? GL.ok : GL.counterexample) : GL.fixture, x.twin ? fill(W.twin, { expect: x.expect }) : x.expect, `${x.label}. ${r ? fill(W.reached, { outcome: r.outcome ?? W.none }) : W.notRun}`, `${r ? `tone-${r.holds ? 'green' : 'red'}` : ''}${s.fixture === x.id ? ' on' : ''}`, `fixture:${x.id}`); }).join('')}</div>`;
  const acts = s.ranFixtures ? '' : btn('fixtures', `${icon(GL.run)}<span>${esc(W.run)}</span>`, 'act primary', W.runAbout);
  const circuitLens = lens('info', GL.rules, src.id, fill(W.line, { steps: src.steps.length, outcomes: src.outcomes.length, kernel: k, digest: short(D.ruleset.digest) }), `<div class="sr-runh">${camBar(D)}</div>${canvas(`rules-${src.id}`, c.lay.w, c.lay.h, svg, src.id, `${s.fixture ?? ''}/${s.sel ?? ''}`)}`, 'sr-run sr-rulesl');
  const fixtureLens = lens(s.ranFixtures ? (held === fx.length ? 'green' : 'red') : 'info', GL.fixture, fill(W.fixtures, { n: fx.length, held }), W.fixturesLine, chips, 'sr-run sr-fxl', acts);
  return `<div class="sr-page">${tiles(D, s)}${fixtureLens}${circuitLens}</div>`;
}
/** A fixture of the resolver, its input put together from the inventory example and its change, run through the kernel. @param {any} D @param {any} f */
const fixtureRuns = new WeakMap();
export function fixtureRun(D, f) {
  if (!fixtureRuns.has(f)) fixtureRuns.set(f, fixtureRunOf(D.resolver, { label: f.id, given: f.given, expect: { outcome: f.expect } }, { kernels: D.cm.kernels, kernel: D.ruleset.kernel }));
  return fixtureRuns.get(f);
}

// ------------------------------------------------------------------ the dock: the agent, and the record behind what is pressed

/** @param {any} D @param {any} s */
function dock(D, s) {
  const W = D.surface.dock;
  const head = `<header>${icon(GL.agent)}<div><b>${esc(W.title)}</b><small>${esc(W.mode)}</small></div>${btn('agent', icon(GL.close), 'tb icon-only', D.shell.dock.label)}</header>`;
  const turns = s.said.map((/** @type {any} */ t) => (t.you ? `<li class="rp-item sr-you"><small>${esc(W.you)}</small><span>${esc(t.says)}</span></li>` : `<li class="rp-item sr-turn"><div class="sr-row">${icon(t.glyph)}<b>${esc(t.says)}</b></div>${(t.evidence ?? []).map((/** @type {any} */ e) => `<div class="sr-ev"><p class="sr-q">${icon(e.glyph)} ${esc(e.label)} <code>${esc(e.from)}</code></p>${json(D, e.value)}</div>`).join('')}</li>`)).join('');
  const ask = `<textarea class="sr-ask" data-t="input:ask" data-form="ask" rows="3" placeholder="${esc(W.ask)}">${esc(s.form.ask ?? '')}</textarea><span class="opts">${btn('ask:go', `${icon(GL.send)}<span>${esc(W.send)}</span>`, 'act primary')}</span>`;
  const ev = s.quiet ? '' : evidenceHtml(D, s);
  return `<aside class="ag-dock sr-dock${ev ? ' has-evidence' : ''}" aria-label="${esc(D.shell.dock.label)}">${head}${ev}<div class="sr-talk">${s.said.length || ev ? '' : `<p class="ed-note">${icon(GL.note)}<span>${esc(W.about)}</span></p>`}<ol class="rp-list">${turns}</ol>${ask}</div></aside>`;
}

/** What an agent's turn rests on, worked out from the data at the moment it speaks. @param {any} D @param {any} s @param {any} e { kind } */
function turnEvidence(D, s, e) {
  const K = D.surface.evidence.kinds[e.kind], R = ctx(D), r = resAt(D, s), doc = docOf(D, s);
  /** @type {any} */ let v = null;
  if (e.kind === 'reading') { const rd = R.reading(s.rev); v = { revision: R.world(s.rev).digest, circuits: rd.circuits, steps: rd.steps, triggers: rd.triggers.map((/** @type {any} */ t) => ({ [t.kind]: t.action, roots: t.roots, effects: t.effects })) }; }
  else if (e.kind === 'dispositions') v = Object.fromEntries(resOf(D, s).map((/** @type {any} */ x) => [x.trigger.action, x.ids.length ? { [x.disposition]: x.ids } : x.disposition]));
  else if (e.kind === 'facts') v = r?.facts ?? null;
  else if (e.kind === 'verdicts') v = r ? Object.fromEntries(r.verdicts.map((/** @type {any} */ x) => [x.id, x.verdict])) : null;
  else if (e.kind === 'coverage') v = doc ? { ...doc.coverage, ...R.coverage(s) } : R.coverage(s);
  else if (e.kind === 'digests') v = doc ? { revision: doc.revision, ...doc.digests } : null;
  else if (e.kind === 'edit') v = s.edit ? { from: R.world(s.edit.from).digest, to: R.world(s.edit.to).digest, edits: D.edits[revOf(D, s.edit.to).edits] ?? null } : null;
  else if (e.kind === 'declaration') { const d = declOf(D, e.of); v = d ? { identity: d.identity, intent: d.intent, policies: d.policies, evidence: d.evidence } : null; }
  else if (e.kind === 'binding') v = D.obligations.supplied.find((/** @type {any} */ x) => x.id === e.of)?.binding ?? null;
  else if (e.kind === 'followed') v = R.declarations(s).flatMap((/** @type {any} */ d) => d.bindings.flatMap((/** @type {any} */ b) => b.operations.flatMap((/** @type {any} */ op) => (op.bound ?? []).filter((/** @type {any} */ a) => a.moved).map((/** @type {any} */ a) => ({ obligation: d.id, operation: op.id, from: a.moved, to: a.circuit, content: a.content })))));
  else if (e.kind === 'fixtures') v = Object.fromEntries(D.fixtures.fixtures.map((/** @type {any} */ f) => [f.id, { expects: f.expect, reached: fixtureRun(D, f).outcome }]));
  return { glyph: K.glyph, label: fill(K.label, { ...factsOf(D, s), ...e }), from: fill(K.from, e), value: v };
}

// ------------------------------------------------------------------ what a scene saves

/** The state a scene starts at, worked out once. @type {WeakMap<any, Map<string, any>>} */
const starts = new WeakMap();
/** @param {any} D @param {string} id */
const startOf = (D, id) => { if (!starts.has(D)) starts.set(D, new Map()); const m = /** @type {Map<string, any>} */ (starts.get(D)); if (!m.has(id)) m.set(id, initial(D, id)); return m.get(id); };
/**
 * What a scene has saved the person so far: every facet comparison the resolver made on its runs (each a judgement made by hand otherwise:
 * a declaration read against an action's facts), every step its scenarios claim (each placed by hand otherwise) and every binding checked by
 * content, beside the presses that did the work here. Worked out from the runs it kept, never typed. @param {any} D @param {any} s
 */
export function gainOf(D, s) {
  const base = startOf(D, s.scene), R = ctx(D), fresh = s.runs.filter((/** @type {string} */ x) => !base.runs.includes(x));
  if (!fresh.length) return null;
  let compared = 0;
  const seen = new Set();
  for (const key of fresh) {
    if (key.startsWith('fixture|')) { const f = D.fixtures.fixtures.find((/** @type {any} */ x) => `fixture|${x.id}` === key); compared += (fixtureRun(D, f).result?.candidates ?? []).reduce((n, /** @type {any} */ c) => n + 3 + c.cases.length, 0); continue; }
    if (seen.has(key)) continue;
    seen.add(key);
    const [rev, action] = key.split('|'), x = R.resolution({ ...s, rev }).find((/** @type {any} */ y) => y.trigger.action === action);
    compared += (x?.candidates ?? []).reduce((n, /** @type {any} */ c) => n + 3 + c.cases.length, 0);
  }
  const doc = docOf(D, s), d0 = s.resolved.includes(base.rev) && base.resolved.includes(base.rev) ? R.document(base) : null;
  const placed = Math.max(0, (doc?.coverage.claimed ?? 0) - (d0?.coverage.claimed ?? 0)) || (doc && !d0 ? doc.coverage.claimed : 0);
  const checked = doc ? R.declarations(s).reduce((n, /** @type {any} */ d) => n + d.bindings.reduce((k, /** @type {any} */ b) => k + b.operations.reduce((j, /** @type {any} */ op) => j + (op.bound?.length ?? 0), 0), 0), 0) : 0;
  const before = compared + placed + checked, here = s.presses - base.presses;
  return { compared, placed, checked, before, here, saved: before, records: { runs: fresh.length, compared, placed, checked, presses: here } };
}
/** @param {any} D @param {any} s */
function gainTile(D, s) {
  const g = gainOf(D, s), G = D.surface.gain;
  return g ? tile('green', GL.gain, G.word, fill(G.tile, { n: g.saved }), G.about, 'gain', s.focus === 'gain') : '';
}

/** The record behind what is pressed, at its pointer, with what produced it. @param {any} D @param {any} s */
function evidenceHtml(D, s) {
  const E = D.surface.evidence, R = ctx(D);
  const head = (/** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ sub) => `<header class="sr-ev-h">${icon(g)}<b>${esc(title)}</b>${btn('close', icon(GL.close), 'tb icon-only', E.close)}<small>${esc(sub)}</small></header>`;
  const block = (/** @type {string} */ h, /** @type {any} */ v, from = '') => `<div class="sr-ev"><p class="sr-q">${esc(h)}${from ? ` <code>${esc(from)}</code>` : ''}</p>${json(D, v)}</div>`;
  const proc = (/** @type {string} */ p) => `<p class="sr-proc">${icon(GL.process)}<span>${esc(E.process)}</span> <code>${esc(p)}</code></p>`;
  const wrap = (/** @type {string} */ inner) => `<section class="sr-evidence" aria-label="${esc(E.aria)}">${inner}</section>`;
  if (s.focus === 'gain') {
    const g = gainOf(D, s), G = D.surface.gain;
    if (g) {
      const bar = (/** @type {string} */ label, /** @type {number} */ n, /** @type {string} */ words, /** @type {string} */ tone) => `<div class="sr-bar tone-${tone}"><span>${esc(label)}</span><i style="--sr-w: ${Math.max(2, Math.round((100 * n) / g.before))}%"></i><b>${esc(words)}</b></div>`;
      const lines = [['compared', GL.compare], ['placed', GL.scenario], ['checked', GL.moved]].filter(([k]) => /** @type {any} */ (g)[k]).map(([k, gl]) => [gl, fill(G[k], { n: /** @type {any} */ (g)[k] })]);
      return wrap(`${head(GL.gain, G.word, G.about)}<div class="sr-gain">${bar(G.before, g.before, fill(G.by, { n: g.before }), 'amber')}${bar(G.here, g.here, fill(g.here === 1 ? G.press : G.presses, { n: g.here }), 'green')}</div><ul class="sr-gainl">${lines.map(([gl, w]) => `<li>${icon(gl)}<span>${esc(w)}</span></li>`).join('')}</ul>${block(G.from, g.records)}${proc(E.processes.gain)}`);
    }
  }
  if (s.focus?.startsWith('tile:')) {
    const t = D.surface.tiles.find((/** @type {any} */ x) => `tile:${x.id}` === s.focus), doc = docOf(D, s), w = R.world(s.rev);
    const v = t.shows === 'revision' ? { id: w.id, digest: w.digest, reported: w.reported ?? null, edits: w.edits ?? null, circuits: Object.keys(w.sources).length }
      : t.shows === 'discovery' ? { ...R.coverage(s), triggers: R.reading(s.rev).triggers.map((/** @type {any} */ x) => `${x.kind}:${x.action}`) }
      : t.shows === 'resolution' ? { ...R.coverage(s), dispositions: Object.fromEntries(resOf(D, s).map((/** @type {any} */ x) => [x.trigger.action, x.disposition])) }
      : t.shows === 'steps' ? doc?.coverage ?? { steps: R.reading(s.rev).steps }
      : t.shows === 'rules' ? { capability: D.ruleset.capability, digest: D.ruleset.digest, kernel: D.ruleset.kernel, from: D.ruleset.from }
      : doc ? { revision: doc.revision, ...doc.digests } : null;
    return wrap(`${head(t.glyph, t.label, t.about)}${block(E.record, v, t.from)}${proc(E.processes[t.shows])}`);
  }
  if (s.focus?.startsWith('decl:')) {
    const d = declOf(D, s.focus.slice(5));
    return wrap(`${head(d.glyph, d.title, `${d.identity.feature} · ${d.identity.owner}`)}${block(E.declaration, { identity: d.identity, intent: d.intent, contracts: d.contracts, policies: d.policies, evidence: d.evidence, bindings: d.bindings }, `data/obligations.json /obligations/${d.id}`)}<div class="sr-ev"><p class="sr-q">${esc(E.spec)}</p><pre class="sej-out">${paintOf(D, 'gherkin', gherkinOf(d.spec))}</pre></div>${proc(E.processes.declaration)}`);
  }
  if (s.focus?.startsWith('unassigned:')) {
    const c = s.focus.slice(11), src = R.world(s.rev).sources[c], x = docOf(D, s)?.unassigned.find((/** @type {any} */ u) => u.at === c);
    return wrap(`${head(GL.unassigned, c, x ? D.surface.kinds[x.kind] : '')}${block(E.unassigned, x, `scenarios.json /unassigned`)}${block(E.sej, src ? { id: src.id, intent: src.intent, steps: src.steps.map((/** @type {any} */ st) => st.name) } : null, `${D.project.revisions.find((/** @type {any} */ r) => r.id === s.rev).taken?.file ?? revOf(D, s.rev).edits} /${c}`)}${proc(E.processes.unassigned)}`);
  }
  if (s.item && s.view === D.surface.views[0].id) {
    const [a, c] = s.item.split('|'), at = R.evidenceAt(s), o = at ? R.observations(at)?.[a]?.[c] ?? null : null, k = D.obligations.cases.find((/** @type {any} */ x) => x.id === c);
    return wrap(`${head(GL.observe, `${a} · ${k?.label ?? c}`, k?.given ?? '')}${block(E.observation, o, o?.real ? `${o.real} /observed` : `data/evidence.json /sets/${at}`)}${block(E.case, k?.fixture ?? null, 'data/obligations.json /cases')}${proc(o?.real ? E.processes.real : E.processes.simulated)}`);
  }
  if (s.item && s.view === D.surface.views[1].id) {
    const [sid, c] = s.item.split('|'), doc = docOf(D, s), sc = doc?.scenarios.find((/** @type {any} */ x) => x.id === sid);
    if (sc) {
      const d = declOf(D, sc.obligation), at = R.evidenceAt(s), o = at ? R.observations(at)?.[sc.actions[0]]?.[c] ?? null : null, run = caseRun(D, scenarioSej(D, sc), d, c, o);
      return wrap(`${head(run.holds ? GL.ok : GL.counterexample, fill(D.surface.scenarios.fixture, { case: c, action: sc.actions[0], outcome: run.outcome ?? '' }), run.holds ? D.surface.scenarios.holds : D.surface.scenarios.fails)}${block(E.run, { given: D.obligations.cases.find((/** @type {any} */ x) => x.id === c)?.fixture ?? null, answered: o ? { change: o.change } : null, expect: run.expect, outcome: run.outcome, holds: run.holds, kernel: run.kernel }, `${sc.id} · ${c}`)}${proc(E.processes.fixture)}`);
    }
  }
  if (s.fixture && s.view === D.surface.views[2].id) {
    const f = D.fixtures.fixtures.find((/** @type {any} */ x) => x.id === s.fixture), r = s.ranFixtures ? fixtureRun(D, f) : null;
    return wrap(`${head(r ? (r.holds ? GL.ok : GL.counterexample) : GL.fixture, f.label, f.about)}${block(E.fixture, { given: f.given, expect: f.expect }, `data/fixtures.json /fixtures/${f.id}`)}${r ? block(E.run, { outcome: r.outcome, holds: r.holds, result: r.result ? { disposition: r.result.disposition, ids: r.result.ids, verdicts: r.result.verdicts } : null, kernel: r.kernel }) : ''}${proc(E.processes.fixture)}`);
  }
  if (s.sel) {
    const src = s.view === D.surface.views[2].id ? D.resolver : selSource(D, s);
    if (src) {
      const [kind, ...rest] = s.sel.split(':'), key = rest.join(':'), c = laid(D, src, s.view === D.surface.views[2].id ? D.ruleset.kernel : D.ruleset.scenario.kernel);
      const st = kind === 'operation' ? src.steps.find((/** @type {any} */ x) => x.name === key || `${x.name}-request` === key) : null;
      const sej = st ?? (kind === 'variant' ? src.outcomes.find((/** @type {any} */ o) => o.id === key) : kind === 'field' ? src.given.find((/** @type {any} */ g) => g.name === key) : revealOfDoc(c.doc, s.sel)?.expression ?? (kind === 'then' ? src.outcomes : kind === 'given' ? src.given : null)) ?? null;
      const bound = st?.expression?.fields?.at?.value ?? null;
      const check = bound ? bound.map((/** @type {any} */ a) => { const b = R.boundOf(s.rev, s.rev, a); return { ...a, content: b.content, holds: b.holds }; }) : null;
      return wrap(`${head(GL.edit, key || kind, `${src.id} · ${s.sel}`)}${block(E.sej, sej, `${src.id}${st ? ` /steps/${st.name}` : ''}`)}${check ? block(E.bound, check) : ''}${proc(s.view === D.surface.views[2].id ? E.processes.resolver : E.processes.projection)}`);
    }
  }
  if (s.trigger && s.view === D.surface.views[0].id) {
    const r = resAt(D, s);
    if (r) return wrap(`${head(dispo(D, r.disposition)?.glyph ?? GL.unknown, `${r.trigger.action} · ${r.disposition}`, dispo(D, r.disposition)?.about ?? '')}${block(E.facts, r.facts, `${r.trigger.kind}:${r.trigger.action} · ${r.trigger.at.join(', ')}`)}${block(E.answer, { disposition: r.disposition, ids: r.ids, verdicts: r.verdicts }, `${D.ruleset.capability} · ${short(D.ruleset.digest)}`)}${proc(E.processes.resolver)}`);
  }
  return '';
}
/** The SEJ source a pressed part belongs to on the Resolution or Scenarios view. @param {any} D @param {any} s */
function selSource(D, s) {
  if (s.view === D.surface.views[1].id) { const sc = docOf(D, s)?.scenarios.find((/** @type {any} */ x) => x.id === s.scenario); return sc ? scenarioSej(D, sc) : null; }
  const r = resAt(D, s), d = r ? ctx(D).declarations(s).find((/** @type {any} */ x) => x.id === s.cand) : null;
  return r && d ? scenarioSej(D, scenarioFor(D, s, d, r)) : null;
}

/** @param {any} D @param {any} s */
function page(D, s) {
  const i = D.surface.views.findIndex((/** @type {any} */ v) => v.id === s.view);
  return i === 1 ? scenariosPage(D, s) : i === 2 ? rulesPage(D, s) : resolutionPage(D, s);
}

/** The whole page. @param {any} D @param {any} s */
export function shellHtml(D, s) {
  return `<div id="sr" class="app sr-app">${top(D, s)}${viewbar(D, s)}<main class="stage sr-stage${s.dock ? ' has-dock' : ''}">${page(D, s)}${s.dock ? dock(D, s) : ''}</main></div>`;
}
