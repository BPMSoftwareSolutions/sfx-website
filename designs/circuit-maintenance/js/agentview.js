// @ts-check
/**
 * The authoring agent, as a person works with it (data/agent/sessions, simulated: the design calls no model and admits no run). The agent's view
 * walks one conversation through its stages, each a screen of its own: asked (the catalogue searched, the closest three, none doing it),
 * described (a description pasted from ChatGPT), read (the description marked where each part of the blueprint came from, and what it left open,
 * answered), reused (each step's provider from the catalogue, or worked out, or asked of a model), and the blueprint (drawn by the workbench's own
 * drawing from the agent's specification, every part traced to its line, each change the person asks for drawn as a new draft). Approving hands
 * the work to the agent, which builds it on the workbench with the workbench's own operations (the agent scene's beats); while it builds, its
 * panel docks beside the workbench: what it says and asks, the checks the loop answers, and its plan, each part ticked as it lands.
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
/** The stages of a conversation, in order, and the screen each point of it stands on. */
const STAGES = ['ask', 'describe', 'read', 'reuse', 'blueprint', 'build'];
/** @type {Record<string, string>} */
const STAGE_AT = { ready: 'ask', searched: 'ask', describe: 'describe', read: 'read', reuse: 'reuse', blueprint: 'blueprint', building: 'build' };
const ORDER = ['ready', 'searched', 'describe', 'read', 'reuse', 'blueprint', 'building'];

/** The session the view plays: the one named, else the first kept. @param {any} S @param {any} D */
export const sessionOf = (S, D) => D.sessions?.[S.agent?.session ?? ''] ?? Object.values(D.sessions ?? {})[0] ?? null;
/** Where the conversation is. @param {any} S */
const atOf = (S) => S.agent?.at ?? 'ready';
/** Whether the conversation has reached a point. @param {any} S @param {string} at */
const reached = (S, at) => ORDER.indexOf(atOf(S)) >= ORDER.indexOf(at);
/** The draft a screen shows: the first while reading and reusing, else the latest the person has reached. @param {any} S @param {any} s */
const draftAt = (S, s) => (['read', 'reuse'].includes(atOf(S)) ? 0 : Math.min(S.agent?.draft ?? 0, s.drafts.length - 1));
/** The specification the person approves: the last draft reached. @param {any} S @param {any} s */
export const approvedOf = (S, s) => s?.drafts[Math.min(S.agent?.draft ?? 0, s.drafts.length - 1)]?.specification ?? null;
/** A step's operation on the lane: a model or System One step by its role, any other by its name. @param {any} st */
const opOf = (st) => st.role ?? st.name;

/** The specification's first scenario alone, its continuations dropped: the lane the workbench draws. Later scenarios live in its source. @param {any} spec */
function laneOnly(spec) {
  const root = spec.scenarios[0], names = root.event.steps.map((/** @type {any} */ st) => st.name), ids = root.then.outcomes.map((/** @type {any} */ o) => o.id);
  return { ...spec, scenarios: [{ ...root, then: { ...root.then, outcomes: root.then.outcomes.map((/** @type {any} */ o) => { const { continues, ...x } = o; return x; }) } }], experience: { ...spec.experience, steps: spec.experience.steps.filter((/** @type {any} */ b) => names.includes(b.step)), outcomes: spec.experience.outcomes.filter((/** @type {any} */ o) => ids.includes(o.outcome)) } };
}

/** @type {WeakMap<object, Map<string, any>>} */
const laidCache = new WeakMap();
/**
 * A draft laid out on the state's estate, as the workbench would draw it (js/agent.js layoutOf), worked out once for each estate.
 * @param {any} S @param {any} D @param {number} i @returns {{ S: any, findings: string[], spec: any } | null}
 */
export function laidOf(S, D, i) {
  const s = sessionOf(S, D), spec = s?.drafts[i]?.specification;
  if (!spec) return null;
  let m = laidCache.get(S.E);
  if (!m) { m = new Map(); laidCache.set(S.E, m); }
  const key = `${s.id}:${i}`;
  if (!m.has(key)) { const L = layoutOf({ ...S, changes: [], last: {} }, D, laneOnly(spec)); m.set(key, { ...L, spec }); }
  return m.get(key);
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
  if (['read', 'reuse', 'blueprint'].includes(at) && s) return `agent:draft:${draftAt(S, s)}`;
  return `agent:${at}`;
}

/** The canvas: the closest capability's blueprint while asking, the agent's draft while specifying, else a blank blueprint. @param {any} S @param {any} D */
export function agentCanvasOf(S, D) {
  const s = sessionOf(S, D), at = atOf(S);
  if (!s) return blankCanvas(S, D);
  if (at === 'searched') {
    const near = S.agent?.near ?? s.search.nearest[0]?.capability;
    return S.E.circuits[near] ? circuitOf({ ...S, cap: near, sel: null, editor: null, panel: null, last: {} }, D).svg : blankCanvas(S, D);
  }
  if (['read', 'reuse', 'blueprint'].includes(at)) {
    const L = laidOf(S, D, draftAt(S, s));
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

/** The description, pasted, as the conversation holds it: a card naming it, where it came from and how long it is. @param {any} D @param {any} s */
function pastedCard(D, s) {
  const W = D.surface.agent, title = (s.description.text.match(/^#\s+(.+)$/m)?.[1] ?? '').replace(/^Capability:\s*/, '');
  return btn('agent:open-description', { agent: { doc: true } }, `${icon('file')}<span><b>${esc(title)}</b><small>${esc(fill(W.pasted, { from: s.description.from, n: s.description.text.length.toLocaleString('en-US') }))}</small></span>`, 'ag-card');
}

/** The conversation so far, in order, from the session's own words. @param {any} S @param {any} D @param {any} s */
function threadOf(S, D, s) {
  const W = D.surface.agent, out = [msg(D, 'agent', esc(s.says.ready))];
  if (reached(S, 'searched')) out.push(msg(D, 'you', esc(S.agent?.asked ?? s.request)), msg(D, 'agent', esc(s.says.searched)));
  if (reached(S, 'describe')) out.push(msg(D, 'you', esc(W.describeIt)), msg(D, 'agent', esc(s.says.describe)));
  if (reached(S, 'read')) out.push(msg(D, 'you', pastedCard(D, s)), msg(D, 'agent', esc(s.says.read)));
  if (reached(S, 'reuse')) out.push(msg(D, 'agent', esc(s.says.reuse)));
  if (reached(S, 'blueprint')) out.push(msg(D, 'agent', esc(s.says.blueprint)));
  for (let i = 1; i <= Math.min(S.agent?.draft ?? 0, s.drafts.length - 1) && reached(S, 'blueprint'); i += 1) out.push(msg(D, 'you', esc(s.drafts[i].asked)), msg(D, 'agent', esc(s.says.revised)));
  if (reached(S, 'building')) out.push(msg(D, 'agent', esc(s.says.approved)));
  return out;
}

/** The box the person writes in, and what sending does at this point. @param {any} S @param {any} D @param {any} s */
function composerOf(S, D, s) {
  const W = D.surface.agent, at = atOf(S), text = String(S.form?.['agent-say'] ?? '');
  const more = at === 'blueprint' && (S.agent?.draft ?? 0) < s.drafts.length - 1;
  const open = at === 'ready' || at === 'describe' || more;
  const paste = at === 'describe' ? btn('agent:paste', { agent: { paste: true } }, `${icon('file')}<span>${esc(fill(W.paste, { from: s.description.from }))}</span>`, 'chip') : '';
  return `<div class="ag-compose${at === 'describe' ? ' is-long' : ''}"><textarea data-t="input:agent-say" data-form="agent-say" rows="${at === 'describe' ? 7 : 2}" placeholder="${esc(at === 'describe' ? W.describeHint : at === 'blueprint' ? W.changeHint : W.say)}" spellcheck="false"${open ? '' : ' disabled'}>${esc(text)}</textarea><div class="ag-compose-foot">${paste}<small>${esc(W.simulated)}</small>${btn('agent:send', { agent: { send: true } }, `${icon('arrow-right')}<span>${esc(W.send)}</span>`, 'act primary', !open || !text.trim())}</div></div>`;
}

/** The rail of stages, the reached ones a link back to their screen. @param {any} S @param {any} D */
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

/** What the agent took, grouped by kind, and what the description left open, each answered. @param {any} S @param {any} D @param {any} s */
function takesOf(S, D, s) {
  const W = D.surface.agent, on = S.agent?.take ?? null;
  const groups = Object.entries(W.kinds).map(([kind, w]) => {
    const ts = s.reading.takes.filter((/** @type {any} */ t) => t.kind === kind);
    if (!ts.length) return '';
    return `<div class="ag-group"><span class="ag-group-h">${icon(/** @type {any} */ (w).glyph)}${esc(/** @type {any} */ (w).word)}</span><div class="ag-chips">${ts.map((/** @type {any} */ t) => btn(`take:${t.id}`, { agent: { take: on === t.id ? null : t.id, sel: on === t.id ? null : t.part } }, `<span>${esc(t.part.split(':').pop() ?? '')}</span><span class="pop" role="tooltip"><b>${esc(t.quote.replace(/\*\*|`/g, ''))}</b><span>${esc(t.becomes)}</span></span>`, `chip k-${kind}${on === t.id ? ' on' : ''}`)).join('')}</div></div>`;
  }).join('');
  const qs = s.reading.questions.map((/** @type {any} */ q) => {
    const chosen = S.agent?.q?.[q.id] ?? q.chosen;
    return `<div class="ag-q" data-t="q:${esc(q.id)}" tabindex="0"><p>${icon('question')}<span>${esc(q.asks)}</span></p><div class="opts">${q.options.map((/** @type {any} */ o) => btn(`q:${q.id}:${o.id}`, { agent: { q: { [q.id]: o.id } } }, `${chosen === o.id ? icon('check') : ''}<span>${esc(o.word)}</span>`, `opt${chosen === o.id ? ' on' : ''}`)).join('')}</div><small>${esc(chosen === q.chosen ? q.because : W.changedAnswer)}</small></div>`;
  }).join('');
  return `<div class="ag-takes"><h3>${esc(W.took)}</h3>${groups}<h3>${esc(fill(W.open, { n: s.reading.questions.length }))}</h3>${qs}</div>`;
}

/** How each step is done: a capability from the catalogue (the others that could, in its popup), an expression, or a model. @param {any} S @param {any} D @param {any} s */
function reuseOf(S, D, s) {
  const W = D.surface.agent, spec = s.drafts[0].specification, steps = spec.scenarios[0].event.steps;
  return `<div class="ag-binds">${s.binding.map((/** @type {any} */ b) => {
    const st = steps.find((/** @type {any} */ x) => x.name === b.step), k = D.kinds.steps.find((/** @type {any} */ x) => x.id === st?.kind);
    const how = !b.provider ? { word: W.worked, glyph: 'derive', tone: 'blue' } : st?.kind === 'invocation' ? { word: W.reused, glyph: D.kinds.kinds.capability.glyph, tone: 'green' } : { word: W.modelled, glyph: 'sparkle', tone: 'violet' };
    const others = (b.others ?? []).map((/** @type {any} */ o) => `${o.capability}: ${o.why}`).join('\n');
    const on = S.sel === `operation:${opOf(st ?? { name: b.step })}`;
    return btn(`bind:${b.step}`, { agent: { sel: on ? null : `operation:${opOf(st ?? { name: b.step })}` } }, `<span class="ag-bind-step">${icon(k?.glyph ?? 'stages')}<b>${esc(b.step)}</b><small>${esc(k?.word ?? '')}</small></span><span class="ag-bind-arrow">${icon('arrow-right')}</span><span class="ag-bind-to tone-${how.tone}">${icon(how.glyph)}<b>${esc(b.provider ?? how.word)}</b><small>${esc(b.provider ? how.word : W.noProvider)}</small></span><span class="ag-bind-why">${esc(b.why)}</span>${others ? `<span class="ag-bind-others">${icon('cluster')}<span>${esc(fill(W.others, { n: b.others.length }))}</span></span>` : ''}<span class="pop" role="tooltip"><b>${esc(b.step)}</b><span>${esc(b.why)}${others ? `\n\n${W.othersHead}\n${others}` : ''}</span></span>`, `ag-bind${on ? ' on' : ''}`);
  }).join('')}</div>`;
}

/** Where a part came from: the passages of the description it was taken from, else that the agent added it. @param {any} D @param {any} s @param {string | null} part */
function traceOf(D, s, part) {
  const W = D.surface.agent;
  if (!part) return `<p class="ag-trace is-none">${icon('info')}<span>${esc(W.traceHint)}</span></p>`;
  const ts = s.reading.takes.filter((/** @type {any} */ t) => t.part === part);
  return `<div class="ag-trace">${icon(ts.length ? 'file' : 'sparkle')}<div><b>${esc(part)}</b>${ts.length ? ts.map((/** @type {any} */ t) => `<q>${esc(t.quote.replace(/\*\*|`/g, ''))}</q>`).join('') : `<span>${esc(W.added)}</span>`}</div></div>`;
}

/** The blueprint's screen: what the draft holds as tiles, where a part came from, what the last change did, and approving. @param {any} S @param {any} D @param {any} s */
function blueprintOf(S, D, s) {
  const W = D.surface.agent, T = W.tiles, i = draftAt(S, s), d = s.drafts[i], spec = d.specification, root = spec.scenarios[0], open = S.agent?.open ?? null;
  const steps = root.event.steps, outs = root.then.outcomes, later = spec.scenarios.slice(1);
  const calls = steps.filter((/** @type {any} */ st) => st.provider).length;
  const tiles = [
    tile('spec:given', { word: T.given, glyph: D.kinds.kinds.field.glyph, value: root.given.fields.map((/** @type {any} */ f) => f.name).join(', '), sub: fill(T.fields, { n: root.given.fields.length, r: root.given.fields.filter((/** @type {any} */ f) => f.required).length }), pop: root.given.fields.map((/** @type {any} */ f) => `${f.name} · ${f.type}${f.required ? ` · ${W.required}` : ''}\n${f.description}`).join('\n\n'), go: { agent: { sel: 'given' } }, on: S.sel === 'given' }),
    tile('spec:event', { word: T.event, glyph: 'stages', value: fill(T.steps, { n: steps.length }), sub: steps.map((/** @type {any} */ st) => st.name).join(' → '), pop: steps.map((/** @type {any} */ st) => `${st.name} · ${D.kinds.steps.find((/** @type {any} */ k) => k.id === st.kind)?.word ?? st.kind}${st.provider ? ` · ${st.provider}` : ''}\n${st.does}`).join('\n\n'), go: { agent: { sel: 'event' } }, on: S.sel === 'event' }),
    tile('spec:then', { word: T.then, glyph: 'check-circle', value: fill(T.outcomes, { n: outs.length }), sub: outs.map((/** @type {any} */ o) => o.id).join(', '), pop: outs.map((/** @type {any} */ o) => `${o.id} · ${o.classification}${o.continues ? ` → ${o.continues}` : ''}\n${o.when}`).join('\n\n'), go: { agent: { sel: 'then' } }, on: S.sel === 'then' }),
    tile('spec:experience', { word: T.experience, glyph: 'eye', value: fill(T.beats, { n: spec.experience.steps.length, e: spec.experience.outcomes.length }), sub: W.previewIt, pop: spec.experience.outcomes.map((/** @type {any} */ o) => `${o.outcome}: ${named(o.say)}`).join('\n'), go: { agent: { open: open === 'experience' ? null : 'experience' } }, on: open === 'experience' }),
    ...(later.length ? [tile('spec:source', { word: T.source, glyph: 'layers', value: later.map((/** @type {any} */ x) => x.id).join(', '), sub: later.flatMap((/** @type {any} */ x) => x.event.steps).map((/** @type {any} */ st) => st.kind === 'for-each' ? fill(T.forEach, { over: st.over, bound: st.bound }) : st.name).join(', '), pop: later.map((/** @type {any} */ x) => `${x.id}: ${x.event.steps.map((/** @type {any} */ st) => st.does).join(' ')}\n${fill(T.from, { list: spec.scenarios.flatMap((/** @type {any} */ sc) => sc.then.outcomes.filter((/** @type {any} */ o) => o.continues === x.id).map((/** @type {any} */ o) => o.id)).join(', ') })}`).join('\n\n'), tone: 'blue' })] : []),
    tile('spec:cost', { word: T.cost, glyph: 'gauge', value: fill(T.calls, { n: calls }), sub: fill(T.reused, { n: spec.providers.filter((/** @type {any} */ p) => p.use === 'existing').length }), pop: spec.providers.map((/** @type {any} */ p) => `${p.id} · ${p.use === 'existing' ? T.existing : T.newOne}\n${p.for}`).join('\n\n') }),
  ];
  const changes = d.changes?.length ? `<div class="ag-delta"><h3>${icon('pencil')}${esc(fill(W.changed, { n: d.changes.length }))}</h3>${d.changes.map((/** @type {any} */ c, /** @type {number} */ k) => btn(`delta:${k + 1}`, c.part ? { agent: { sel: c.part } } : { agent: {} }, `${icon(c.verb === 'add' ? 'plus' : c.verb === 'remove' ? 'trash' : 'pencil')}<b>${esc(W.verbs[c.verb])} ${esc(W.whats[c.what])}</b><span>${esc(c.says)}</span>`, `ag-change v-${c.verb}`)).join('')}</div>` : '';
  const L = laidOf(S, D, i);
  const preview = open === 'experience' && L ? `<div class="ag-xp">${previewOf(L.S, D, spec.capability.id, { mode: 'design' })}</div>` : '';
  const acts = `<div class="acts">${btn('agent:approve', { agent: { approve: true } }, `${icon('check')}<span>${esc(W.approve)}</span>`, 'act primary', !!L?.findings.length || reached(S, 'building'))}<p class="ed-note">${esc(W.approveNote)}</p></div>`;
  return `<div class="tiles">${tiles.join('')}</div>${traceOf(D, s, S.sel)}${changes}${preview}${acts}`;
}

/** The screen of the point the conversation is at. @param {any} S @param {any} D @param {any} s */
function workOf(S, D, s) {
  const W = D.surface.agent, at = atOf(S);
  if (S.agent?.doc) return `<div class="ag-work-h">${btn('agent:close-description', { agent: { doc: false } }, `${icon('undo')}<span>${esc(W.back)}</span>`, 'act ghost')}</div><pre class="agent-desc">${esc(s.description.text)}</pre>`;
  if (at === 'ready') return `<div class="tiles">${STAGES.map((st) => tile(`how:${st}`, { word: W.stages[st].word, glyph: W.stages[st].glyph, value: W.how[st] })).join('')}</div>`;
  if (at === 'searched') {
    const near = S.agent?.near ?? s.search.nearest[0]?.capability;
    const words = `<p class="ag-searched">${icon('search')}<span>${esc(fill(W.searchedFor, { n: s.search.looked }))}</span>${s.search.words.map((/** @type {string} */ w) => `<span class="chip">${esc(w)}</span>`).join('')}</p>`;
    const tiles = s.search.nearest.map((/** @type {any} */ n) => tile(`near:${n.capability}`, { word: fill(W.match, { n: n.match }), glyph: D.kinds.kinds.capability.glyph, value: n.capability, sub: n.lacks, pop: `${W.gives}: ${n.gives}\n${W.lacks}: ${n.lacks}`, tone: 'warn', go: { agent: { near: n.capability } }, on: near === n.capability, cls: 'ag-near' }));
    return `${words}<div class="tiles">${tiles.join('')}</div><div class="acts">${btn('agent:describe', { agent: { describe: true } }, `${icon('file')}<span>${esc(W.describeIt)}</span>`, 'act primary')}<p class="ed-note">${esc(W.describeNote)}</p></div>`;
  }
  if (at === 'describe') return `<div class="ag-how">${icon('file')}<div><b>${esc(W.describeTitle)}</b><p>${esc(W.describeWhat)}</p></div></div>`;
  if (at === 'read') return `<div class="ag-read">${markedOf(S, D, s)}${takesOf(S, D, s)}</div><div class="acts">${btn('agent:next', { agent: { next: true } }, `${icon('arrow-right')}<span>${esc(W.looksRight)}</span>`, 'act primary')}</div>`;
  if (at === 'reuse') return `${reuseOf(S, D, s)}<div class="acts">${btn('agent:next', { agent: { next: true } }, `${icon('route')}<span>${esc(W.drawIt)}</span>`, 'act primary')}</div>`;
  if (at === 'blueprint' || at === 'building') return blueprintOf(S, D, s);
  return '';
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
 * The agent's plan for what the person approved, each part ticked as it stands on the workbench: its fields, steps and expressions, outcomes,
 * what its result carries, its words, its experience, its later scenario with its transition, edge group and named transformation, its offer to
 * models, and a run. Worked out from the state alone.
 * @param {any} S @param {any} D @param {any} s @returns {{ kind: string, label: string, done: boolean, gone?: boolean }[]}
 */
export function planOf(S, D, s) {
  const W = D.surface.agent.plan, spec = approvedOf(S, s), cap = spec.capability.id, c = S.E.circuits[cap], root = spec.scenarios[0];
  const has = (/** @type {string} */ kind, /** @type {string} */ key) => !!c && live(itemOf(S.E, cap, kind, key, D));
  // What the person's answers did to the parts they were asked about: taken out, or renamed.
  const asked = S.agent?.asks ?? {};
  /** @type {Map<string, any>} */
  const fate = new Map((s.says.asks ?? []).map((/** @type {any} */ a) => [a.about, a.options.find((/** @type {any} */ o) => o.id === asked[a.id])]).filter((/** @type {any[]} */ [, o]) => o && (o.removes || o.becomes)));
  const row = (/** @type {string} */ kind, /** @type {string} */ key, /** @type {string} */ word) => { const o = fate.get(`${kind}:${key}`); if (o?.removes) return { kind, label: fill(word, { name: key, id: key }), done: !has(kind, key), gone: true }; const [k, now] = o?.becomes ? o.becomes.split(':') : [kind, key]; return { kind, label: fill(word, { name: now, id: now }), done: has(k, now) }; };
  /** @type {{ kind: string, label: string, done: boolean, gone?: boolean }[]} */
  const rows = [{ kind: 'capability', label: fill(W.capability, { id: cap }), done: !!c }];
  for (const f of root.given.fields) rows.push(row('field', f.name, W.field));
  for (const st of root.event.steps) {
    rows.push({ kind: 'operation', label: fill(W.step, { name: opOf(st) }), done: has('operation', opOf(st)) });
    if (st.kind === 'transform') rows.push({ kind: 'expression', label: fill(W.expression, { name: st.name }), done: Object.keys(itemOf(S.E, cap, 'operation', st.name, D)?.configuration?.expression?.fields ?? {}).length > 0 || itemOf(S.E, cap, 'operation', st.name, D)?.configuration?.expression?.op === 'let' });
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
  rows.push({ kind: 'entry', label: W.offered, done: !!c && c.mcp === true });
  rows.push({ kind: 'run', label: W.tried, done: !!S.last?.[cap] });
  return rows;
}

/** What the agent asks while it builds, once its part is reached and until it is answered. @param {any} S @param {any} D @param {any} s @param {string} cap */
const asksOf = (S, D, s, cap) => (s.says.asks ?? []).filter((/** @type {any} */ a) => { const [kind, key] = a.after.split(':'); return !!S.E.circuits[cap] && live(itemOf(S.E, cap, kind, key, D)); });

/** The agent's panel beside the workbench while it builds: what it says and asks, the checks its loop answers, and its plan. @param {any} S @param {any} D */
export function agentDockOf(S, D) {
  if (!S.agent?.building || S.view === 'agent') return '';
  const W = D.surface.agent, s = sessionOf(S, D);
  if (!s) return '';
  const spec = approvedOf(S, s), cap = spec.capability.id, rows = planOf(S, D, s), done = rows.filter((r) => r.done).length;
  const mine = S.changes.filter((/** @type {any} */ ch) => ch.cap === cap).length;
  const found = S.E.circuits[cap] ? findingsOf(S.E, cap, D) : [];
  const now = rows.findIndex((r) => !r.done);
  const talk = [msg(D, 'agent', esc(s.says.approved))];
  for (const a of asksOf(S, D, s, cap)) {
    const answer = S.agent?.asks?.[a.id];
    talk.push(msg(D, 'agent', `${esc(a.says)}${answer ? '' : `<span class="opts">${a.options.map((/** @type {any} */ o) => btn(`ask:${a.id}:${o.id}`, { agent: { asks: { [a.id]: o.id } } }, `<span>${esc(o.word)}</span>`, 'opt')).join('')}</span>`}`));
    if (answer) talk.push(msg(D, 'you', esc(a.options.find((/** @type {any} */ o) => o.id === answer)?.word ?? answer)), msg(D, 'agent', esc(a.then)));
  }
  if (done === rows.length) talk.push(msg(D, 'agent', esc(s.says.built)));
  const checks = found.length
    ? `<ul class="ag-checks">${found.slice(0, D.look.agent.checks).map((f) => `<li class="sev-${esc(f.severity)}">${icon(f.severity === 'danger' ? 'alert' : 'finding')}<span>${esc(f.rule.title)}</span><small>${esc(f.key ?? '')}</small></li>`).join('')}${found.length > D.look.agent.checks ? `<li class="more">${esc(fill(W.moreChecks, { n: found.length - D.look.agent.checks }))}</li>` : ''}</ul>`
    : `<p class="ag-clean">${icon('check-circle')}<span>${esc(S.E.circuits[cap] ? W.clean : W.nothingYet)}</span></p>`;
  const plan = `<ol class="ag-plan">${rows.map((r, k) => `<li class="${r.done ? 'is-done' : k === now ? 'is-now' : 'is-later'}${r.gone ? ' is-gone' : ''}">${icon(r.done ? (r.gone ? 'trash' : 'check') : D.kinds.kinds[r.kind]?.glyph ?? (r.kind === 'expression' ? 'derive' : r.kind === 'source' ? 'layers' : r.kind === 'run' ? 'play' : 'dots'))}<span>${esc(r.label)}</span></li>`).join('')}</ol>`;
  const open = S.E.circuits[cap] && !(S.view === 'circuit' && S.cap === cap) ? btn('agent:open-built', { open: cap }, `${icon('route')}<span>${esc(W.openIt)}</span>`, 'act ghost') : '';
  return `<aside class="ag-dock" aria-label="${esc(W.view)}"><header>${icon('sparkle')}<div><b>${esc(fill(done === rows.length ? W.built : W.building, { id: cap }))}</b><small>${esc(fill(W.progress, { done, n: rows.length, changes: mine }))}</small></div>${open}</header><div class="ag-bar"><span style="width:${Math.round((100 * done) / rows.length)}%"></span></div><div class="ag-thread">${talk.reverse().join('')}</div><h4>${icon('finding')}${esc(found.length ? fill(W.toFix, { n: found.length }) : W.checks)}</h4>${checks}<h4>${icon('stages')}${esc(W.planHead)}</h4>${plan}<div class="ag-compose"><textarea rows="1" disabled placeholder="${esc(W.say)}"></textarea></div></aside>`;
}

// ------------------------------------------------------------------ commands and runs

/** The conversation's next point after this one. @param {string} at */
const nextOf = (at) => ORDER[Math.min(ORDER.indexOf(at) + 1, ORDER.length - 1)];

/**
 * A command of the agent's view, on the state T the workbench has already made of S.
 * @param {any} S @param {any} T @param {any} D @param {any} c the command's agent member
 */
export function agentStep(S, T, D, c) {
  const s = sessionOf(S, D), A = S.agent ?? {}, at = atOf(S), form = { ...S.form };
  if (c.send) {
    const text = String(S.form?.['agent-say'] ?? '').trim();
    if (!text || !s) return T;
    delete form['agent-say'];
    if (at === 'ready') return { ...T, form, agent: { ...A, at: 'searched', asked: text } };
    if (at === 'describe') return { ...T, form, sel: null, agent: { ...A, at: 'read', described: text } };
    if (at === 'blueprint' && (A.draft ?? 0) < s.drafts.length - 1) return { ...T, form, sel: s.drafts[(A.draft ?? 0) + 1].changes?.find((/** @type {any} */ x) => x.part)?.part ?? null, agent: { ...A, draft: (A.draft ?? 0) + 1, open: null } };
    return T;
  }
  if (c.paste && s) return { ...T, form: { ...form, 'agent-say': s.description.text } };
  if (c.describe) return { ...T, agent: { ...A, at: 'describe' } };
  if (c.next) return { ...T, sel: null, agent: { ...A, at: nextOf(at), take: null, open: null } };
  if (c.approve) return { ...T, view: 'estate', cap: null, sel: null, trail: [], editor: null, panel: null, from: 'agent', agent: { ...A, at: 'building', building: true, open: null, doc: false }, toast: fill(D.surface.agent.approvedToast, { id: approvedOf(S, s)?.capability.id ?? '' }) };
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
    const given = Object.fromEntries(Object.keys(run.given).map((k) => [k, run.given[k]]));
    const ran = runBuilt(S.E, D, cap, given, (/** @type {any} */ op) => run.answers[op.name]);
    return { result: ran.result, outcome: ran.result?.status ?? null };
  }
  return null;
}
