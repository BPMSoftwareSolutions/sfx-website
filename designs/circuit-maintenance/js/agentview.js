// @ts-check
/**
 * The authoring agent, as a person works with it (data/agent/sessions, simulated: the design calls no model and admits no run). The person does
 * four things: asks, gives a description, approves the blueprint and runs what was built. The agent does the rest. Asked, it searches the
 * catalogue and shows the closest three, none doing it, and asks for a description. Given one, it takes its own turns: it reads the description
 * (every passage it took something from marked), settles what the description left open, chooses what to reuse, and writes the blueprint (its
 * specification: the feature in Gherkin, its provider bindings, its scenarios and outcomes, its experience), drawn by the workbench's own drawing.
 * Each turn adds a card of its work to the screen, which the person can open but needn't. Approving hands the build to the agent, which works the
 * workbench with the workbench's own operations (the agent scene's beats); while it builds, its panel docks beside the workbench: what it says,
 * the checks its loop answers and its plan, each part ticked as it lands, and at the end, Run it.
 *
 *   import { agentCanvasOf, agentLensOf, agentDockOf, agentDrawingOf, agentStep, simulatedRunOf } from './agentview.js';
 */
import { esc, cut } from './draw.js';
import { fill, itemOf, findingsOf, blankOf } from './model.js';
import { btn, icon } from './lens.js';
import { layoutOf, runBuilt } from './agent.js';
import { circuitOf } from './app.js';
import { previewOf, named } from './experience.js';

const live = (/** @type {any} */ i) => !!i && i._state !== 'removed';
/** The stages of a conversation, in order, and the stage each point of it stands on. */
const STAGES = ['ask', 'describe', 'read', 'settle', 'reuse', 'blueprint', 'build'];
/** @type {Record<string, string>} */
const STAGE_AT = { ready: 'ask', searched: 'describe', read: 'read', settled: 'settle', reuse: 'reuse', blueprint: 'blueprint', building: 'build' };
const ORDER = ['ready', 'searched', 'read', 'settled', 'reuse', 'blueprint', 'building'];
/** The agent's turns between the description and the blueprint, each a card of its work. */
const WORK = [['read', 'read'], ['settled', 'settled'], ['reuse', 'reuse'], ['blueprint', 'spec']];

/** The session the view plays: the one named, else the first kept. @param {any} S @param {any} D */
export const sessionOf = (S, D) => D.sessions?.[S.agent?.session ?? ''] ?? Object.values(D.sessions ?? {})[0] ?? null;
/** Where the conversation is. @param {any} S */
const atOf = (S) => S.agent?.at ?? 'ready';
/** Whether the conversation has reached a point. @param {any} S @param {string} at */
const reached = (S, at) => ORDER.indexOf(atOf(S)) >= ORDER.indexOf(at);
/** The specification the agent wrote: its last draft. @param {any} S @param {any} s */
export const approvedOf = (S, s) => s?.drafts[s.drafts.length - 1]?.specification ?? null;
/** A step's operation on the lane: a model or System One step by its role, any other by its name. @param {any} st */
const opOf = (st) => st.role ?? st.name;
/** Every step of a specification, in its scenarios' order. @param {any} spec */
const stepsOf = (spec) => spec.scenarios.flatMap((/** @type {any} */ sc) => sc.event.steps.map((/** @type {any} */ st) => ({ ...st, scenario: sc.id })));

/** The specification's first scenario alone, its continuations dropped: the lane the workbench draws. Later scenarios live in its source. @param {any} spec */
function laneOnly(spec) {
  const root = spec.scenarios[0], names = root.event.steps.map((/** @type {any} */ st) => st.name), ids = root.then.outcomes.map((/** @type {any} */ o) => o.id);
  return { ...spec, scenarios: [{ ...root, then: { ...root.then, outcomes: root.then.outcomes.map((/** @type {any} */ o) => { const { continues, ...x } = o; return x; }) } }], experience: { ...spec.experience, steps: spec.experience.steps.filter((/** @type {any} */ b) => names.includes(b.step)), outcomes: spec.experience.outcomes.filter((/** @type {any} */ o) => ids.includes(o.outcome)) } };
}

/** @type {WeakMap<object, Map<string, any>>} */
const laidCache = new WeakMap();
/**
 * The blueprint laid out on the state's estate, as the workbench would draw it (js/agent.js layoutOf), worked out once for each estate.
 * @param {any} S @param {any} D @returns {{ S: any, findings: string[], spec: any } | null}
 */
export function laidOf(S, D) {
  const s = sessionOf(S, D), spec = approvedOf(S, s);
  if (!spec) return null;
  let m = laidCache.get(S.E);
  if (!m) { m = new Map(); laidCache.set(S.E, m); }
  if (!m.has(s.id)) { const L = layoutOf({ ...S, changes: [], last: {} }, D, laneOnly(spec)); m.set(s.id, { ...L, spec }); }
  return m.get(s.id);
}

/** A blank blueprint, before anything is specified. @param {any} S @param {any} D */
function blankCanvas(S, D) {
  const id = D.surface.agent.untitled;
  return circuitOf({ ...S, E: { ...S.E, circuits: { ...S.E.circuits, [id]: blankOf(id, D) } }, cap: id, sel: null, editor: null, panel: null, last: {} }, D).svg;
}

/** What the canvas shows at each point, so the camera frames it again when it changes. @param {any} S @param {any} D */
export function agentDrawingOf(S, D) {
  const at = atOf(S), s = sessionOf(S, D);
  if (at === 'searched') return `agent:near:${S.agent?.near ?? s?.search.nearest[0]?.capability}`;
  return reached(S, 'read') ? 'agent:blueprint' : `agent:${at}`;
}

/** The canvas: the closest capability's blueprint once searched, the agent's blueprint from its reading on, else a blank one. @param {any} S @param {any} D */
export function agentCanvasOf(S, D) {
  const s = sessionOf(S, D), at = atOf(S);
  if (!s) return blankCanvas(S, D);
  if (at === 'searched') {
    const near = S.agent?.near ?? s.search.nearest[0]?.capability;
    return S.E.circuits[near] ? circuitOf({ ...S, cap: near, sel: null, editor: null, panel: null, last: {} }, D).svg : blankCanvas(S, D);
  }
  if (reached(S, 'read')) {
    const L = laidOf(S, D);
    if (L && !L.findings.length) return circuitOf({ ...L.S, sel: S.sel, editor: null, panel: null, last: {} }, D).svg;
  }
  return blankCanvas(S, D);
}

/** A tile, as the lens draws one. @param {string} t @param {{ word: string, glyph: string, value: string, sub?: string, tone?: string, go?: any, pop?: string, on?: boolean, cls?: string }} v */
function tile(t, v) {
  const inner = `${icon(v.glyph, `tone-${v.tone ?? 'plain'}`)}<span class="tile-l">${esc(v.word)}</span><b class="tile-v">${esc(cut(v.value, 220, 13))}</b>${v.sub ? `<small class="tile-s">${esc(cut(v.sub, 220, 10))}</small>` : ''}<span class="pop" role="tooltip"><b>${esc(v.word)}</b><span>${esc(v.pop ?? v.value)}</span></span>`;
  const cls = `tile tone-${v.tone ?? 'plain'}${v.on ? ' on' : ''}${v.cls ? ` ${v.cls}` : ''}`;
  return v.go ? btn(`tile:${t}`, v.go, inner, cls) : `<div class="${cls}" tabindex="0" data-t="tile:${esc(t)}">${inner}</div>`;
}

/** One message of the conversation. @param {any} D @param {'agent' | 'you'} who @param {string} body the message's markup */
const msg = (D, who, body) => `<div class="ag-msg ag-${who}"><span class="ag-who">${who === 'agent' ? icon('sparkle') : esc(D.surface.agent.youMark)}</span><div class="ag-text">${body}</div></div>`;

/** The description, as the conversation holds it: a card naming it, where it came from and how long it is. @param {any} D @param {any} s */
function pastedCard(D, s) {
  const W = D.surface.agent, title = (s.description.text.match(/^#\s+(.+)$/m)?.[1] ?? '').replace(/^Capability:\s*/, '');
  return btn('agent:open-description', { agent: { doc: true } }, `${icon('file')}<span><b>${esc(title)}</b><small>${esc(fill(W.pasted, { from: s.description.from, n: s.description.text.length.toLocaleString('en-US') }))}</small></span>`, 'ag-card');
}

/** The conversation so far, in order, from the session's own words. @param {any} S @param {any} D @param {any} s */
function threadOf(S, D, s) {
  const out = [msg(D, 'agent', esc(s.says.ready))];
  if (reached(S, 'searched')) out.push(msg(D, 'you', esc(S.agent?.asked ?? s.request)), msg(D, 'agent', esc(s.says.searched)));
  if (reached(S, 'read')) out.push(msg(D, 'you', pastedCard(D, s)), msg(D, 'agent', esc(s.says.read)));
  if (reached(S, 'settled')) out.push(msg(D, 'agent', esc(s.says.settled)));
  if (reached(S, 'reuse')) out.push(msg(D, 'agent', esc(s.says.reuse)));
  if (reached(S, 'blueprint')) out.push(msg(D, 'agent', esc(s.says.blueprint)));
  if (reached(S, 'building')) out.push(msg(D, 'agent', esc(s.says.approved)));
  return out;
}

/** The box the person writes in: the request, then the description (with the paste from where it was written); quiet while the agent works. @param {any} S @param {any} D @param {any} s */
function composerOf(S, D, s) {
  const W = D.surface.agent, at = atOf(S), text = String(S.form?.['agent-say'] ?? '');
  const open = at === 'ready' || at === 'searched';
  const paste = at === 'searched' ? btn('agent:paste', { agent: { paste: true } }, `${icon('file')}<span>${esc(fill(W.paste, { from: s.description.from }))}</span>`, 'chip') : '';
  const hint = at === 'searched' ? W.describeHint : open ? W.say : reached(S, 'blueprint') ? W.approveHint : W.working;
  return `<div class="ag-compose${at === 'searched' ? ' is-long' : ''}"><textarea data-t="input:agent-say" data-form="agent-say" rows="${at === 'searched' ? 7 : 2}" placeholder="${esc(hint)}" spellcheck="false"${open ? '' : ' disabled'}>${esc(text)}</textarea><div class="ag-compose-foot">${paste}<small>${esc(W.simulated)}</small>${btn('agent:send', { agent: { send: true } }, `${icon('arrow-right')}<span>${esc(W.send)}</span>`, 'act primary', !open || !text.trim())}</div></div>`;
}

/** The rail of stages, the reached ones ticked. @param {any} S @param {any} D */
function railOf(S, D) {
  const W = D.surface.agent, here = STAGE_AT[atOf(S)] ?? 'ask', i = STAGES.indexOf(here);
  return `<nav class="ag-rail">${STAGES.map((st, k) => { const w = W.stages[st]; const state = k < i ? 'done' : k === i ? 'here' : 'later'; return `<span class="ag-stage is-${state}">${icon(k < i ? 'check' : w.glyph)}<span>${esc(w.word)}</span></span>`; }).join(`<span class="ag-rail-line"></span>`)}</nav>`;
}

/** The description, each passage the agent took something from marked, the open one lit. @param {any} S @param {any} D @param {any} s */
function markedOf(S, D, s) {
  const W = D.surface.agent, on = S.agent?.take ?? null;
  const inline = (/** @type {string} */ t) => esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
  const lines = s.description.text.split('\n').map((/** @type {string} */ line) => {
    const hits = s.reading.takes.map((/** @type {any} */ t) => ({ t, at: line.indexOf(t.quote) })).filter((/** @type {any} */ h) => h.at >= 0).sort((/** @type {any} */ a, /** @type {any} */ b) => a.at - b.at);
    let out = '', from = 0;
    for (const h of hits) {
      if (h.at < from) continue;
      out += inline(line.slice(from, h.at));
      out += btn(`mark:${h.t.id}`, { agent: { take: on === h.t.id ? null : h.t.id, sel: on === h.t.id ? null : h.t.part } }, `${inline(h.t.quote)}<span class="pop" role="tooltip"><b>${esc(W.kinds[h.t.kind].word)}</b><span>${esc(h.t.becomes)}</span></span>`, `ag-mark k-${h.t.kind}${on === h.t.id ? ' on' : ''}`);
      from = h.at + h.t.quote.length;
    }
    out += inline(line.slice(from));
    const head = line.match(/^(#+)\s+(.*)$/);
    if (head) return `<p class="ag-h${head[1].length}">${inline(head[2])}</p>`;
    return line.trim() ? `<p${/^\s*([-*]|\d+\.)\s/.test(line) ? ` class="ag-li${/^\s{2,}/.test(line) ? ' ag-li2' : ''}"` : ''}>${out.replace(/^\s*([-*]|\d+\.)\s/, '')}</p>` : '';
  });
  return `<div class="ag-doc">${lines.join('')}</div>`;
}

/** What the agent took, grouped by kind. @param {any} S @param {any} D @param {any} s */
function takesOf(S, D, s) {
  const W = D.surface.agent, on = S.agent?.take ?? null;
  return `<div class="ag-takes">${Object.entries(W.kinds).map(([kind, w]) => {
    const ts = s.reading.takes.filter((/** @type {any} */ t) => t.kind === kind);
    if (!ts.length) return '';
    return `<div class="ag-group"><span class="ag-group-h">${icon(/** @type {any} */ (w).glyph)}${esc(/** @type {any} */ (w).word)}</span><div class="ag-chips">${ts.map((/** @type {any} */ t) => btn(`take:${t.id}`, { agent: { take: on === t.id ? null : t.id, sel: on === t.id ? null : t.part } }, `<span>${esc(t.id)}</span><span class="pop" role="tooltip"><b>${esc(t.quote.replace(/\*\*|`/g, ''))}</b><span>${esc(t.becomes)}</span></span>`, `chip k-${kind}${on === t.id ? ' on' : ''}`)).join('')}</div></div>`;
  }).join('')}</div>`;
}

/** What the description left open, each with the agent's answer and why; the person can pick another. @param {any} S @param {any} D @param {any} s */
function settledOf(S, D, s) {
  const W = D.surface.agent;
  return `<div class="ag-settled">${s.reading.questions.map((/** @type {any} */ q) => {
    const chosen = S.agent?.q?.[q.id] ?? q.chosen;
    return `<div class="ag-q" data-t="q:${esc(q.id)}" tabindex="0"><p>${icon('question')}<span>${esc(q.asks)}</span></p><div class="opts">${q.options.map((/** @type {any} */ o) => btn(`q:${q.id}:${o.id}`, { agent: { q: { [q.id]: o.id } } }, `${chosen === o.id ? icon('check') : ''}<span>${esc(o.word)}</span>`, `opt${chosen === o.id ? ' on' : ''}`)).join('')}</div><small>${esc(chosen === q.chosen ? q.because : W.changedAnswer)}</small></div>`;
  }).join('')}</div>`;
}

/** How each step is done: a capability from the catalogue (the others that could, in its popup), an expression, or a model. @param {any} S @param {any} D @param {any} s */
function reuseOf(S, D, s) {
  const W = D.surface.agent, steps = stepsOf(approvedOf(S, s));
  return `<div class="ag-binds">${s.binding.map((/** @type {any} */ b) => {
    const st = steps.find((/** @type {any} */ x) => x.name === b.step), k = D.kinds.steps.find((/** @type {any} */ x) => x.id === st?.kind);
    const how = !b.provider ? { word: W.worked, glyph: 'derive', tone: 'blue' } : st?.kind === 'invocation' || st?.kind === 'for-each' ? { word: W.reused, glyph: D.kinds.kinds.capability.glyph, tone: 'green' } : { word: W.modelled, glyph: 'sparkle', tone: 'violet' };
    const others = (b.others ?? []).map((/** @type {any} */ o) => `${o.capability}: ${o.why}`).join('\n');
    const part = st?.scenario === approvedOf(S, s).scenarios[0].id ? `operation:${opOf(st ?? { name: b.step })}` : null;
    const on = !!part && S.sel === part;
    return btn(`bind:${b.step}`, { agent: { sel: on ? null : part } }, `<span class="ag-bind-step">${icon(k?.glyph ?? (st?.kind === 'for-each' ? 'rows' : 'stages'))}<b>${esc(b.step)}</b><small>${esc(k?.word ?? W.forEachWord)}</small></span><span class="ag-bind-arrow">${icon('arrow-right')}</span><span class="ag-bind-to tone-${how.tone}">${icon(how.glyph)}<b>${esc(b.provider ?? how.word)}</b><small>${esc(b.provider ? how.word : W.noProvider)}</small></span><span class="ag-bind-why">${esc(b.why)}</span>${others ? `<span class="ag-bind-others">${icon('cluster')}<span>${esc(fill(W.others, { n: b.others.length }))}</span></span>` : ''}<span class="pop" role="tooltip"><b>${esc(b.step)}</b><span>${esc(b.why)}${others ? `\n\n${W.othersHead}\n${others}` : ''}</span></span>`, `ag-bind${on ? ' on' : ''}`);
  }).join('')}</div>`;
}

/** The feature, written up in Gherkin as the specification holds it. @param {any} D @param {any} spec */
function featureOf(D, spec) {
  const G = D.surface.agent.gherkin, f = spec.feature;
  const step = (/** @type {string} */ line) => { const [k, ...rest] = line.split(' '); return `<p class="gk-step"><b class="gk-k">${esc(k)}</b> ${esc(rest.join(' '))}</p>`; };
  return `<div class="ag-feature"><p class="gk-head"><b class="gk-k">${esc(G.feature)}:</b> ${esc(f.title)}</p>${f.narrative.map((/** @type {string} */ l) => `<p class="gk-say">${esc(l)}</p>`).join('')}${f.scenarios.map((/** @type {any} */ sc) => `<div class="gk-sc"><p class="gk-head"><b class="gk-k">${esc(G.scenario)}:</b> ${esc(sc.title)}${sc.outcome ? ` <span class="gk-out">${esc(sc.outcome)}</span>` : ''}</p>${sc.steps.map(step).join('')}</div>`).join('')}</div>`;
}

/** Each step's provider binding: what it calls, through which kind, with what its request is composed from. @param {any} D @param {any} spec */
function bindingsOf(D, spec) {
  const W = D.surface.agent;
  return `<table class="ag-bindings"><thead><tr><th>${esc(W.cols.step)}</th><th>${esc(W.cols.kind)}</th><th>${esc(W.cols.provider)}</th><th>${esc(W.cols.request)}</th></tr></thead><tbody>${stepsOf(spec).map((/** @type {any} */ st) => {
    const k = D.kinds.steps.find((/** @type {any} */ x) => x.id === st.kind);
    const req = st.kind === 'for-each' ? fill(W.forEachReq, { over: st.over, bound: st.bound }) : st.passes ? st.passes.map((/** @type {any} */ p) => `${p.to} ← ${p.from ?? JSON.stringify(p.value)}`).join(', ') : st.uses ? fill(W.uses, { list: st.uses.join(', ') }) : '—';
    return `<tr><td><code>${esc(opOf(st))}</code>${st.scenario !== spec.scenarios[0].id ? `<small>${esc(st.scenario)}</small>` : ''}</td><td>${esc(k?.word ?? W.forEachWord)}</td><td>${st.provider ? `<code>${esc(st.provider)}</code>` : esc(W.noProvider)}</td><td>${esc(req)}</td></tr>`;
  }).join('')}</tbody></table>`;
}

/** Where a part came from: the passages of the description it was taken from, else that the agent added it. @param {any} D @param {any} s @param {string | null} part */
function traceOf(D, s, part) {
  const W = D.surface.agent;
  if (!part) return `<p class="ag-trace is-none">${icon('info')}<span>${esc(W.traceHint)}</span></p>`;
  const ts = s.reading.takes.filter((/** @type {any} */ t) => t.part === part);
  return `<div class="ag-trace">${icon(ts.length ? 'file' : 'sparkle')}<div><b>${esc(part)}</b>${ts.length ? ts.map((/** @type {any} */ t) => `<q>${esc(t.quote.replace(/\*\*|`/g, ''))}</q>`).join('') : `<span>${esc(W.added)}</span>`}</div></div>`;
}

/** The blueprint: what it holds as tiles, what the agent settled, the feature, the provider bindings, where a part came from, and approving. @param {any} S @param {any} D @param {any} s */
function blueprintOf(S, D, s) {
  const W = D.surface.agent, T = W.tiles, spec = approvedOf(S, s), root = spec.scenarios[0], open = S.agent?.look ?? null;
  const steps = stepsOf(spec), outs = spec.scenarios.flatMap((/** @type {any} */ sc) => sc.then.outcomes), later = spec.scenarios.slice(1);
  const calls = root.event.steps.filter((/** @type {any} */ st) => st.provider).length;
  const tiles = [
    tile('spec:given', { word: T.given, glyph: D.kinds.kinds.field.glyph, value: root.given.fields.map((/** @type {any} */ f) => f.name).join(', '), sub: fill(T.fields, { n: root.given.fields.length, r: root.given.fields.filter((/** @type {any} */ f) => f.required).length }), pop: root.given.fields.map((/** @type {any} */ f) => `${f.name} · ${f.type}${f.required ? ` · ${W.required}` : ''}\n${f.description}`).join('\n\n'), go: { agent: { sel: 'given' } }, on: S.sel === 'given' }),
    tile('spec:event', { word: T.event, glyph: 'stages', value: fill(T.steps, { n: steps.length }), sub: root.event.steps.map((/** @type {any} */ st) => st.name).join(' → '), pop: steps.map((/** @type {any} */ st) => `${st.name} · ${D.kinds.steps.find((/** @type {any} */ k) => k.id === st.kind)?.word ?? W.forEachWord}${st.provider ? ` · ${st.provider}` : ''}\n${st.does}`).join('\n\n'), go: { agent: { sel: 'event' } }, on: S.sel === 'event' }),
    tile('spec:then', { word: T.then, glyph: 'check-circle', value: fill(T.outcomes, { n: outs.length }), sub: outs.map((/** @type {any} */ o) => o.id).join(', '), pop: outs.map((/** @type {any} */ o) => `${o.id} · ${o.classification}${o.continues ? ` → ${o.continues}` : ''}\n${o.when}`).join('\n\n'), go: { agent: { sel: 'then' } }, on: S.sel === 'then' }),
    tile('spec:experience', { word: T.experience, glyph: 'eye', value: fill(T.beats, { n: spec.experience.steps.length, e: spec.experience.outcomes.length }), sub: W.previewIt, pop: spec.experience.outcomes.map((/** @type {any} */ o) => `${o.outcome}: ${named(o.say)}`).join('\n'), go: { agent: { look: open === 'experience' ? null : 'experience' } }, on: open === 'experience' }),
    ...(later.length ? [tile('spec:source', { word: T.source, glyph: 'layers', value: later.map((/** @type {any} */ x) => x.id).join(', '), sub: later.flatMap((/** @type {any} */ x) => x.event.steps).map((/** @type {any} */ st) => st.kind === 'for-each' ? fill(T.forEach, { over: st.over, bound: st.bound }) : st.name).join(', '), pop: later.map((/** @type {any} */ x) => `${x.id}: ${x.event.steps.map((/** @type {any} */ st) => st.does).join(' ')}\n${fill(T.from, { list: spec.scenarios.flatMap((/** @type {any} */ sc) => sc.then.outcomes.filter((/** @type {any} */ o) => o.continues === x.id).map((/** @type {any} */ o) => o.id)).join(', ') })}`).join('\n\n'), tone: 'blue' })] : []),
    tile('spec:cost', { word: T.cost, glyph: 'gauge', value: fill(T.calls, { n: calls }), sub: fill(T.reused, { n: spec.providers.filter((/** @type {any} */ p) => p.use === 'existing').length }), pop: spec.providers.map((/** @type {any} */ p) => `${p.id} · ${p.use === 'existing' ? T.existing : T.newOne}\n${p.for}`).join('\n\n') }),
  ];
  // The rest of the blueprint is there to open, never in the way: the feature, the provider bindings, what was settled, the experience.
  const looks = ['feature', 'bindings', 'settled', 'experience'].map((k) => btn(`look:${k}`, { agent: { look: open === k ? null : k } }, `${icon(W.looks[k].glyph)}<span>${esc(W.looks[k].word)}</span>`, `chip${open === k ? ' on' : ''}`)).join('');
  const L = laidOf(S, D);
  const body = open === 'feature' ? featureOf(D, spec) : open === 'bindings' ? bindingsOf(D, spec) : open === 'settled' ? settledOf(S, D, s) : open === 'experience' && L ? `<div class="ag-xp">${previewOf(L.S, D, spec.capability.id, { mode: 'design' })}</div>` : '';
  const acts = `<div class="acts">${btn('agent:approve', { agent: { approve: true } }, `${icon('check')}<span>${esc(W.approve)}</span>`, 'act primary', !!L?.findings.length || reached(S, 'building'))}<p class="ed-note">${esc(W.approveNote)}</p></div>`;
  return `<div class="ag-looks">${looks}</div>${body}<div class="tiles">${tiles.join('')}</div>${traceOf(D, s, S.sel)}${acts}`;
}

/** One card of the agent's work: its header always, its body when open. @param {any} S @param {any} D @param {string} id @param {string} summary @param {string} body @param {boolean} open */
function workCard(S, D, id, summary, body, open) {
  const w = D.surface.agent.work[id];
  return `<section class="ag-work-card${open ? ' is-open' : ''}">${btn(`work:${id}`, { agent: { open: open ? 'none' : id } }, `${icon(w.glyph)}<span><b>${esc(w.word)}</b><small>${esc(summary)}</small></span>${icon(open ? 'chev-down' : 'chev-right')}`, 'ag-work-h')}${open ? `<div class="ag-work-b">${body}</div>` : ''}</section>`;
}

/** The screen of the point the conversation is at. @param {any} S @param {any} D @param {any} s */
function workOf(S, D, s) {
  const W = D.surface.agent, at = atOf(S);
  if (S.agent?.doc) return `<div class="ag-work-h0">${btn('agent:close-description', { agent: { doc: false } }, `${icon('undo')}<span>${esc(W.back)}</span>`, 'act ghost')}</div><pre class="agent-desc">${esc(s.description.text)}</pre>`;
  if (at === 'ready') return `<div class="tiles">${STAGES.map((st) => tile(`how:${st}`, { word: W.stages[st].word, glyph: W.stages[st].glyph, value: W.how[st] })).join('')}</div>`;
  if (at === 'searched') {
    const near = S.agent?.near ?? s.search.nearest[0]?.capability;
    const words = `<p class="ag-searched">${icon('search')}<span>${esc(fill(W.searchedFor, { n: s.search.looked }))}</span>${s.search.words.map((/** @type {string} */ w) => `<span class="chip">${esc(w)}</span>`).join('')}</p>`;
    const tiles = s.search.nearest.map((/** @type {any} */ n) => tile(`near:${n.capability}`, { word: fill(W.match, { n: n.match }), glyph: D.kinds.kinds.capability.glyph, value: n.capability, sub: n.lacks, pop: `${W.gives}: ${n.gives}\n${W.lacks}: ${n.lacks}`, tone: 'warn', go: { agent: { near: n.capability } }, on: near === n.capability, cls: 'ag-near' }));
    return `${words}<div class="tiles">${tiles.join('')}</div><div class="ag-how">${icon('file')}<div><b>${esc(W.describeTitle)}</b><p>${esc(W.describeWhat)}</p></div></div>`;
  }
  // From the description on, the agent's work: a card for each turn it has taken, the newest open unless the person opened another.
  const spec = approvedOf(S, s), n = (/** @type {string} */ k) => s.reading.takes.filter((/** @type {any} */ t) => t.kind === k).length;
  const taken = Object.keys(W.kinds).filter((k) => n(k)).map((k) => `${n(k)} ${W.kinds[k].word.toLowerCase()}`).join(', ');
  const kinds = stepsOf(spec).map((/** @type {any} */ st) => (st.kind === 'transform' ? 'worked' : ['model', 'system-one'].includes(st.kind) ? 'modelled' : 'reused'));
  const summary = {
    read: fill(W.work.read.sum, { n: s.reading.takes.length, kinds: taken }),
    settled: fill(W.work.settled.sum, { n: s.reading.questions.length, left: s.reading.questions.filter((/** @type {any} */ q) => q.about && (S.agent?.q?.[q.id] ?? q.chosen) !== 'keep').map((/** @type {any} */ q) => q.about.split(':').pop()).join(', ') || '—' }),
    reuse: fill(W.work.reuse.sum, { reused: kinds.filter((/** @type {string} */ k) => k === 'reused').length, worked: kinds.filter((/** @type {string} */ k) => k === 'worked').length, modelled: kinds.filter((/** @type {string} */ k) => k === 'modelled').length }),
    spec: fill(W.work.spec.sum, { sc: spec.scenarios.length, steps: stepsOf(spec).length, outs: spec.scenarios.flatMap((/** @type {any} */ sc) => sc.then.outcomes).length, gk: spec.feature.scenarios.length }),
  };
  const done = WORK.filter(([point]) => reached(S, point)).map(([, id]) => id);
  const newest = done[done.length - 1];
  const openId = S.agent?.open === 'none' ? null : S.agent?.open ?? newest;
  /** @type {Record<string, () => string>} */
  const bodies = { read: () => `<div class="ag-read">${markedOf(S, D, s)}${takesOf(S, D, s)}</div>`, settled: () => settledOf(S, D, s), reuse: () => reuseOf(S, D, s), spec: () => blueprintOf(S, D, s) };
  const working = WORK.find(([point]) => !reached(S, point));
  const next = working && !reached(S, 'building') ? `<p class="ag-working">${icon('sparkle')}<span>${esc(W.work[working[1]].doing)}</span></p>` : '';
  return `${done.map((id) => workCard(S, D, id, summary[/** @type {keyof typeof summary} */ (id)], openId === id ? bodies[id]() : '', openId === id)).join('')}${next}`;
}

/** The lens beneath: the conversation beside the screen of the point it is at. @param {any} S @param {any} D */
export function agentLensOf(S, D) {
  const W = D.surface.agent, s = sessionOf(S, D);
  if (!s) return `<section class="lens"><header class="lens-head tone-blue"><span class="medal">${icon('sparkle')}</span><div class="lens-title"><h2>${esc(W.view)}</h2><p>${esc(W.none)}</p></div></header></section>`;
  const title = reached(S, 'searched') ? S.agent?.asked ?? s.request : W.view;
  const head = `<header class="lens-head tone-violet"><span class="medal">${icon('sparkle')}</span><div class="lens-title"><h2>${esc(title)}</h2><p>${esc(W.stages[STAGE_AT[atOf(S)] ?? 'ask'].doing)}</p></div>${railOf(S, D)}</header>`;
  return `<section class="lens ag">${head}<div class="ag-body"><div class="ag-talk"><div class="ag-thread">${threadOf(S, D, s).reverse().join('')}</div>${composerOf(S, D, s)}</div><div class="ag-work">${workOf(S, D, s)}</div></div></section>`;
}

// ------------------------------------------------------------------ the agent at work, beside the workbench

/**
 * The agent's plan for the blueprint the person approved, each part ticked as it stands on the workbench: its fields, steps and expressions,
 * outcomes, what its result carries, its words, its experience, its later scenario with its for-each and transition, its named transformation,
 * a run of what it built on the description's own example, its offer to models, and its authoring through the catalogue. Worked out from the
 * state alone.
 * @param {any} S @param {any} D @param {any} s @returns {{ kind: string, label: string, done: boolean, gone?: boolean }[]}
 */
export function planOf(S, D, s) {
  const W = D.surface.agent.plan, spec = approvedOf(S, s), cap = spec.capability.id, c = S.E.circuits[cap], root = spec.scenarios[0];
  const has = (/** @type {string} */ kind, /** @type {string} */ key) => !!c && live(itemOf(S.E, cap, kind, key, D));
  // What the person's answers did to the parts they were asked about while it built: taken out, or renamed.
  const asked = S.agent?.asks ?? {};
  /** @type {Map<string, any>} */
  const fate = new Map((s.says.asks ?? []).map((/** @type {any} */ a) => [a.about, a.options.find((/** @type {any} */ o) => o.id === asked[a.id])]).filter((/** @type {any[]} */ [, o]) => o && (o.removes || o.becomes)));
  const row = (/** @type {string} */ kind, /** @type {string} */ key, /** @type {string} */ word) => { const o = fate.get(`${kind}:${key}`); if (o?.removes) return { kind, label: fill(word, { name: key, id: key }), done: !has(kind, key), gone: true }; const [k, now] = o?.becomes ? o.becomes.split(':') : [kind, key]; return { kind, label: fill(word, { name: now, id: now }), done: has(k, now) }; };
  /** @type {{ kind: string, label: string, done: boolean, gone?: boolean }[]} */
  const rows = [{ kind: 'capability', label: fill(W.capability, { id: cap }), done: !!c }];
  for (const f of root.given.fields) rows.push(row('field', f.name, W.field));
  for (const st of root.event.steps) {
    rows.push({ kind: 'operation', label: fill(W.step, { name: opOf(st) }), done: has('operation', opOf(st)) });
    if (st.kind === 'transform') { const op = itemOf(S.E, cap, 'operation', st.name, D); rows.push({ kind: 'expression', label: fill(W.expression, { name: st.name }), done: Object.keys(op?.configuration?.expression?.fields ?? {}).length > 0 || op?.configuration?.expression?.op === 'let' }); }
  }
  for (const o of root.then.outcomes) rows.push(row('variant', o.id, W.outcome));
  rows.push({ kind: 'then', label: W.carries, done: !!c && (c.then?.members ?? []).filter(live).length > 0 });
  rows.push({ kind: 'capability', label: W.words, done: !!c && !!c.words?.promise && !!c.identity?.domain && (c.inquiries ?? []).length > 0 });
  rows.push({ kind: 'experience', label: W.experience, done: !!c?.experience && live(c.experience) });
  for (const sc of spec.scenarios.slice(1)) {
    rows.push({ kind: 'source', label: fill(W.scenario, { id: sc.id }), done: (c?.bundle?.scenarios ?? []).some((/** @type {any} */ x) => x.scenarioId === sc.id) });
    rows.push({ kind: 'source', label: fill(W.forEach, { id: sc.id }), done: (c?.bundle?.executionAuthorities ?? []).some((/** @type {any} */ x) => x.owningScenarioId === sc.id && (x.operations ?? []).some((/** @type {any} */ o) => o.kind === 'for-each')) });
    rows.push({ kind: 'source', label: fill(W.transition, { id: sc.id }), done: (c?.bundle?.transitions ?? []).some((/** @type {any} */ t) => t.to?.scenarioId === sc.id && t.edgeGroupId) });
  }
  rows.push({ kind: 'source', label: W.named, done: (c?.bundle?.semanticTransformations ?? []).length > 0 });
  const ex = root.given.fields.find((/** @type {any} */ f) => f.example !== undefined);
  rows.push({ kind: 'run', label: fill(W.tried, { field: ex?.name ?? '', value: ex?.example ?? '' }), done: !!S.last?.[cap] });
  rows.push({ kind: 'entry', label: W.offered, done: !!c && c.mcp === true });
  rows.push({ kind: 'proposal', label: W.authored, done: !!c && !!S.receipt && !S.changes.some((/** @type {any} */ ch) => ch.cap === cap) });
  return rows;
}

/** What the agent asks while it builds, once its part is reached. @param {any} S @param {any} D @param {any} s @param {string} cap */
const asksOf = (S, D, s, cap) => (s.says.asks ?? []).filter((/** @type {any} */ a) => { const [kind, key] = a.after.split(':'); return !!S.E.circuits[cap] && live(itemOf(S.E, cap, kind, key, D)); });

/** The agent's panel beside the workbench while it builds: what it says, the checks its loop answers, its plan, and at the end, Run it. @param {any} S @param {any} D */
export function agentDockOf(S, D) {
  if (!S.agent?.building || S.view === 'agent') return '';
  const W = D.surface.agent, s = sessionOf(S, D);
  if (!s) return '';
  const spec = approvedOf(S, s), cap = spec.capability.id, rows = planOf(S, D, s), done = rows.filter((r) => r.done).length, built = done === rows.length;
  const mine = S.changes.filter((/** @type {any} */ ch) => ch.cap === cap).length;
  const found = S.E.circuits[cap] ? findingsOf(S.E, cap, D) : [];
  const now = rows.findIndex((r) => !r.done);
  const talk = [msg(D, 'agent', esc(s.says.approved))];
  for (const a of asksOf(S, D, s, cap)) {
    const answer = S.agent?.asks?.[a.id];
    talk.push(msg(D, 'agent', `${esc(a.says)}${answer ? '' : `<span class="opts">${a.options.map((/** @type {any} */ o) => btn(`ask:${a.id}:${o.id}`, { agent: { asks: { [a.id]: o.id } } }, `<span>${esc(o.word)}</span>`, 'opt')).join('')}</span>`}`));
    if (answer) talk.push(msg(D, 'you', esc(a.options.find((/** @type {any} */ o) => o.id === answer)?.word ?? answer)), msg(D, 'agent', esc(a.then)));
  }
  if (built) talk.push(msg(D, 'agent', `${esc(s.says.built)}<span class="opts">${btn('agent:run-it', { agent: { runIt: true } }, `${icon('play')}<span>${esc(W.runIt)}</span>`, 'act primary')}</span>`));
  const checks = found.length
    ? `<ul class="ag-checks">${found.slice(0, D.look.agent.checks).map((f) => `<li class="sev-${esc(f.severity)}">${icon(f.severity === 'danger' ? 'alert' : 'finding')}<span>${esc(f.rule.title)}</span><small>${esc(f.key ?? '')}</small></li>`).join('')}${found.length > D.look.agent.checks ? `<li class="more">${esc(fill(W.moreChecks, { n: found.length - D.look.agent.checks }))}</li>` : ''}</ul>`
    : `<p class="ag-clean">${icon('check-circle')}<span>${esc(S.E.circuits[cap] ? W.clean : W.nothingYet)}</span></p>`;
  const plan = `<ol class="ag-plan">${rows.map((r, k) => `<li class="${r.done ? 'is-done' : k === now ? 'is-now' : 'is-later'}${r.gone ? ' is-gone' : ''}">${icon(r.done ? (r.gone ? 'trash' : 'check') : D.kinds.kinds[r.kind]?.glyph ?? (r.kind === 'expression' ? 'derive' : r.kind === 'source' ? 'layers' : r.kind === 'run' ? 'play' : r.kind === 'proposal' ? 'proposal' : 'dots'))}<span>${esc(r.label)}</span></li>`).join('')}</ol>`;
  const open = S.E.circuits[cap] && !(S.view === 'circuit' && S.cap === cap) && !built ? btn('agent:open-built', { open: cap }, `${icon('route')}<span>${esc(W.openIt)}</span>`, 'act ghost') : '';
  return `<aside class="ag-dock" aria-label="${esc(W.view)}"><header>${icon('sparkle')}<div><b>${esc(fill(built ? W.built : W.building, { id: cap }))}</b><small>${esc(fill(W.progress, { done, n: rows.length, changes: mine }))}</small></div>${open}</header><div class="ag-bar"><span style="width:${Math.round((100 * done) / rows.length)}%"></span></div><div class="ag-thread">${talk.reverse().join('')}</div><h4>${icon('finding')}${esc(found.length ? fill(W.toFix, { n: found.length }) : W.checks)}</h4>${checks}<h4>${icon('stages')}${esc(W.planHead)}</h4>${plan}</aside>`;
}

// ------------------------------------------------------------------ commands and runs

/**
 * A command of the agent's view, on the state T the workbench has already made of S. The person sends the request and the description,
 * answers what it settled, opens what it shows and approves; the agent takes its turns (turn), from its reading to its blueprint.
 * @param {any} S @param {any} T @param {any} D @param {any} c the command's agent member
 */
export function agentStep(S, T, D, c) {
  const s = sessionOf(S, D), A = S.agent ?? {}, at = atOf(S), form = { ...S.form };
  if (c.send) {
    const text = String(S.form?.['agent-say'] ?? '').trim();
    if (!text || !s) return T;
    delete form['agent-say'];
    if (at === 'ready') return { ...T, form, agent: { ...A, at: 'searched', asked: text } };
    if (at === 'searched') return { ...T, form, sel: null, agent: { ...A, at: 'read', described: text, open: undefined } };
    return T;
  }
  if (c.paste && s) return { ...T, form: { ...form, 'agent-say': s.description.text } };
  if (c.turn) { const i = ORDER.indexOf(at); return ['read', 'settled', 'reuse'].includes(at) ? { ...T, sel: null, agent: { ...A, at: ORDER[i + 1], open: undefined, take: null } } : T; }
  if (c.approve) return { ...T, view: 'estate', cap: null, sel: null, trail: [], editor: null, panel: null, from: 'agent', agent: { ...A, at: 'building', building: true, open: undefined, doc: false }, toast: fill(D.surface.agent.approvedToast, { id: approvedOf(S, s)?.capability.id ?? '' }) };
  if (c.runIt) { const cap = approvedOf(S, s)?.capability.id; return cap && S.E.circuits[cap] ? { ...T, view: 'circuit', cap, trail: [cap], sel: null, editor: null, panel: 'run', form: {} } : T; }
  if (c.q) return { ...T, agent: { ...A, q: { ...(A.q ?? {}), ...c.q } } };
  if (c.asks) return { ...T, agent: { ...A, asks: { ...(A.asks ?? {}), ...c.asks } } };
  const { sel, ...rest } = c;
  return { ...T, ...(sel !== undefined ? { sel } : {}), agent: { ...A, ...rest } };
}

/**
 * A run of a capability an agent session built, simulated: the session's run for the input the person typed (S.form in-<field>), each call
 * answered as the session says, everything else worked out by the circuit itself (js/agent.js runBuilt). Null when no session built it, or no
 * run is kept for that input.
 * @param {any} S @param {any} D @param {string} cap @returns {{ result: any, outcome: string | null } | null}
 */
export function simulatedRunOf(S, D, cap) {
  for (const s of Object.values(D.sessions ?? {})) {
    if (!s.drafts.some((/** @type {any} */ d) => d.specification.capability.id === cap)) continue;
    const run = s.runs.find((/** @type {any} */ r) => Object.entries(r.given).every(([k, v]) => String(S.form?.[`in-${k}`] ?? '').trim().toUpperCase() === String(v).toUpperCase()));
    if (!run) return null;
    const ran = runBuilt(S.E, D, cap, { ...run.given }, (/** @type {any} */ op) => run.answers[op.name]);
    return { result: ran.result, outcome: ran.result?.status ?? null };
  }
  return null;
}
