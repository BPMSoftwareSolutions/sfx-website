// @ts-check
/**
 * The authoring agent's view: a session the agent loop recorded live (data/agent/sessions, scripts/agent.mjs), replayed. The canvas is the
 * blueprint the agent specified, laid out with the engine's own edits (js/agent.js layoutOf) and drawn by the workbench's own drawing; beneath it,
 * the conversation: what was asked, what the person described, and each station as a big tile (choose, look, specify), its rounds one level
 * deeper, each round's run, model, time and tokens, and what the harness told the model, in popups. Approving lays the blueprint out in the
 * workbench with its changes staged, the way a person's edits are, and opens it there.
 *
 *   import { agentCanvasOf, agentLensOf, sessionOf, laidOf } from './agentview.js';
 */
import { esc, cut } from './draw.js';
import { fill } from './model.js';
import { btn, icon } from './lens.js';
import { layoutOf } from './agent.js';
import { circuitOf } from './app.js';
import { named } from './experience.js';

/** The session the view replays: the one named, else the first kept. @param {any} S @param {any} D */
export const sessionOf = (S, D) => D.sessions?.[S.agent?.session ?? ''] ?? Object.values(D.sessions ?? {})[0] ?? null;
/** A station of a session. @param {any} s @param {string} name */
const stationOf = (s, name) => s?.stations.find((/** @type {any} */ x) => x.station === name) ?? null;
/** The specification the session's agent wrote and the harness held, or null. @param {any} s */
export const specOf = (s) => stationOf(s, 'specify')?.held ?? null;

/** @type {WeakMap<object, Map<string, any>>} */
const laidCache = new WeakMap();
/**
 * The session's specification laid out on the state's estate, as approving would (js/agent.js layoutOf), worked out once for each estate.
 * @param {any} S @param {any} D @returns {{ S: any, findings: string[], spec: any } | null}
 */
export function laidOf(S, D) {
  const s = sessionOf(S, D), spec = specOf(s);
  if (!spec) return null;
  let m = laidCache.get(S.E);
  if (!m) { m = new Map(); laidCache.set(S.E, m); }
  if (!m.has(s.id)) { const L = layoutOf({ ...S, changes: [] }, D, D.agent, spec); m.set(s.id, { ...L, spec }); }
  return m.get(s.id);
}

/** The canvas: the blueprint the agent specified, drawn by the workbench's own drawing; nothing specified yet, the request. @param {any} S @param {any} D */
export function agentCanvasOf(S, D) {
  const W = D.surface.agent, L = laidOf(S, D);
  if (L) return circuitOf({ ...L.S, sel: null, editor: null, panel: null, last: {} }, D).svg;
  const s = sessionOf(S, D);
  return `<svg class="estate" viewBox="0 0 900 220" width="900" height="220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(W.view)}"><text class="est-t" x="32" y="60">${esc(W.view)}</text><text class="est-s" x="32" y="90">${esc(s ? s.request : W.none)}</text></svg>`;
}

/** A tile, as the lens draws one. @param {string} t @param {{ word: string, glyph: string, value: string, sub?: string, tone?: string, go?: any, pop?: string, on?: boolean }} v */
function tile(t, v) {
  const inner = `${icon(v.glyph, `tone-${v.tone ?? 'plain'}`)}<span class="tile-l">${esc(v.word)}</span><b class="tile-v">${esc(cut(v.value, 220, 13))}</b>${v.sub ? `<small class="tile-s">${esc(cut(v.sub, 220, 10))}</small>` : ''}<span class="pop" role="tooltip"><b>${esc(v.word)}</b><span>${esc(v.pop ?? v.value)}</span></span>`;
  return v.go ? btn(`tile:${t}`, v.go, inner, `tile tone-${v.tone ?? 'plain'}${v.on ? ' on' : ''}`) : `<div class="tile tone-${v.tone ?? 'plain'}" tabindex="0" data-t="tile:${esc(t)}">${inner}</div>`;
}

/** What a station's rounds came to: runs, tokens in and out, seconds. @param {any[]} rounds */
const tally = (rounds) => rounds.reduce((a, r) => ({ runs: a.runs + 1, input: a.input + r.tokens.input, output: a.output + r.tokens.output, seconds: a.seconds + (r.seconds ?? 0) }), { runs: 0, input: 0, output: 0, seconds: 0 });

/** One station's tile: what it came to, its rounds and time beneath. @param {any} S @param {any} D @param {any} st */
function stationTile(S, D, st) {
  const W = D.surface.agent, w = W.stations[st.station], t = tally(st.rounds), h = st.held;
  const value = !h ? (W.stop[st.stop] ?? st.stop)
    : st.station === 'choose' ? (h.capability === 'none' ? W.none_chosen : fill(W.chosen, { id: h.capability }))
    : st.station === 'look' ? h.phrases.join(' · ')
    : st.station === 'specify' ? h.capability.id : W.held;
  const pop = st.station === 'choose' && h ? h.why : st.station === 'look' && h ? h.phrases.join('\n') : value;
  return tile(`agent:${st.station}`, { word: w.word, glyph: w.glyph, value, sub: `${st.rounds.length === 1 ? W.roundOne : fill(W.rounds, { n: st.rounds.length })} · ${t.seconds} s · ${t.input + t.output} tokens`, tone: h ? 'ok' : 'danger', pop, go: { agent: { open: S.agent?.open === st.station ? null : st.station } }, on: S.agent?.open === st.station });
}

/** A round's tile: held or what it was told to mend, its run, model, time and tokens, and every finding in its popup. @param {any} D @param {any} r @param {number} i */
function roundTile(D, r, i) {
  const W = D.surface.agent;
  return tile(`round:${i + 1}`, { word: fill(W.round, { n: i + 1 }), glyph: r.findings.length ? 'finding' : 'check-circle', value: r.findings.length ? fill(W.mended, { n: r.findings.length }) : W.held, sub: `${fill(W.run, { id: String(r.run ?? '—').slice(0, 8) })} · ${fill(W.runPop, { model: r.model ?? '—', seconds: r.seconds ?? '—', input: r.tokens.input, output: r.tokens.output })}`, tone: r.findings.length ? 'warn' : 'ok', pop: r.findings.length ? `${W.findings}\n${r.findings.map((/** @type {string} */ f) => `• ${f}`).join('\n')}` : W.holds });
}

/** What the specification holds, as tiles: its given, providers (new ones marked), scenarios, steps, outcomes and experience. @param {any} D @param {any} spec */
function specTiles(D, spec) {
  const W = D.surface.agent, T = W.tiles, root = spec.scenarios[0];
  const steps = spec.scenarios.flatMap((/** @type {any} */ sc) => sc.event.steps), outs = spec.scenarios.flatMap((/** @type {any} */ sc) => sc.then.outcomes);
  return [
    tile('spec:given', { word: T.fields, glyph: 'pilcrow', value: root.given.fields.map((/** @type {any} */ f) => `${f.name}${f.required ? '*' : ''}`).join(', '), pop: root.given.fields.map((/** @type {any} */ f) => `${f.name} · ${f.type}${f.required ? ' · required' : ''}\n${f.description}`).join('\n\n') }),
    tile('spec:providers', { word: T.providers, glyph: 'cluster', value: spec.providers.map((/** @type {any} */ p) => p.id).join(', '), sub: spec.providers.some((/** @type {any} */ p) => p.use === 'new') ? T.newProvider : T.existing, tone: spec.providers.some((/** @type {any} */ p) => p.use === 'new') ? 'warn' : 'plain', pop: spec.providers.map((/** @type {any} */ p) => `${p.id} · ${p.use === 'new' ? T.newProvider : T.existing}\n${p.for}`).join('\n\n') }),
    tile('spec:scenarios', { word: T.scenarios, glyph: 'route', value: String(spec.scenarios.length), sub: spec.scenarios.map((/** @type {any} */ sc) => sc.id).join(', '), pop: spec.scenarios.map((/** @type {any} */ sc) => `${sc.id}: ${sc.event.steps.length} steps, ${sc.then.outcomes.length} outcomes`).join('\n') }),
    tile('spec:steps', { word: T.steps, glyph: 'stages', value: String(steps.length), sub: steps.map((/** @type {any} */ s) => s.name).join(', '), pop: steps.map((/** @type {any} */ s) => `${s.name} · ${D.kinds.steps.find((/** @type {any} */ k) => k.id === s.kind)?.word ?? s.kind}${s.provider ? ` · ${s.provider}` : ''}\n${s.does}`).join('\n\n') }),
    tile('spec:outcomes', { word: T.outcomes, glyph: 'check-circle', value: String(outs.length), sub: outs.map((/** @type {any} */ o) => o.id).join(', '), pop: outs.map((/** @type {any} */ o) => `${o.id} · ${o.classification}\n${o.when}`).join('\n\n') }),
    tile('spec:experience', { word: T.experience, glyph: 'eye', value: named(spec.experience.doing), sub: `${spec.experience.steps.length} beats · ${spec.experience.outcomes.length} ends`, pop: spec.experience.outcomes.map((/** @type {any} */ o) => `${o.outcome}: ${named(o.say)}`).join('\n') }),
  ];
}

/** The lens beneath: what was asked and described, the stations, the open one's rounds, and approving. @param {any} S @param {any} D */
export function agentLensOf(S, D) {
  const W = D.surface.agent, s = sessionOf(S, D);
  if (!s) return `<section class="lens"><header class="lens-head tone-blue"><span class="medal">${icon('sparkle')}</span><div class="lens-title"><h2>${esc(W.view)}</h2><p>${esc(W.none)}</p></div></header></section>`;
  const spec = specOf(s), open = S.agent?.open ?? null, st = open ? stationOf(s, open) : null;
  const all = tally(s.stations.flatMap((/** @type {any} */ x) => x.rounds));
  const head = `<header class="lens-head tone-blue"><span class="medal">${icon('sparkle')}</span><div class="lens-title"><h2>${esc(fill(W.asked, {}))}: ${esc(s.request)}</h2><p>${esc(`${all.runs} runs · ${all.input + all.output} tokens · ${all.seconds} s · ${s.estate} · ${s.recorded.slice(0, 10)}`)}</p></div><div class="chips">${btn('agent:description', { agent: { open: open === 'description' ? null : 'description' } }, `${icon('file')}<span>${esc(W.description)}</span>`, `chip${open === 'description' ? ' on' : ''}`)}</div></header>`;
  const tiles = s.stations.map((/** @type {any} */ x) => stationTile(S, D, x));
  let deeper = '';
  if (open === 'description') deeper = `<pre class="agent-desc">${esc(s.description.text)}</pre>`;
  else if (st) deeper = `<div class="tiles">${st.rounds.map((/** @type {any} */ r, /** @type {number} */ i) => roundTile(D, r, i)).join('')}</div>${st.station === 'specify' && spec ? `<div class="tiles">${specTiles(D, spec).join('')}</div>` : ''}`;
  const L = laidOf(S, D);
  const acts = spec ? `<div class="acts">${btn('agent:approve', { agent: { approve: true } }, `${icon('check')}<span>${esc(W.approve)}</span>`, 'act primary', !!L?.findings.length)}<p class="ed-note">${esc(W.approveNote)}</p></div>` : '';
  return `<section class="lens">${head}<div class="tiles">${tiles.join('')}</div>${deeper}${acts}</section>`;
}

/**
 * Approving: the session's blueprint laid out in the workbench, its changes staged as a person's edits are, and opened there.
 * @param {any} S @param {any} D
 */
export function approve(S, D) {
  const s = sessionOf(S, D), spec = specOf(s);
  if (!spec) return S;
  const L = layoutOf(S, D, D.agent, spec);
  const cap = spec.capability.id;
  return { ...L.S, view: 'circuit', cap, trail: [cap], from: 'agent', sel: null, editor: null, panel: null, form: {}, toast: fill(D.surface.agent.approved, { id: cap, n: L.S.changes.length - S.changes.length }) };
}
