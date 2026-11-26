// @ts-check
/**
 * The simulation layer's pages (designs/simulation-layer), built when they are asked for, never written to a file: the review, a run's page (the
 * acceptance moment in two dimensions), an experiment's page, and the page that lists what a run or an experiment found instead. Every word a page says
 * is the layer's words (data/layer.json words), a model's, a binding's, a world's or an experiment's own words, or a number; every setting is the
 * layer's pages (data/layer.json pages). No page carries a script or a style attribute: each interaction is a link or a form that GETs. The charts are
 * the workspace layer's own (src/lib/workspace/charts.js), drawn with the SRE dashboard's chart policy and words.
 *
 *   import { reviewOf, runPageOf, experimentPageOf, refusedOf, BASE } from './pages.mjs';
 *   reviewOf(L, { theme })                                  -> html
 *   runPageOf(L, binding, params, { theme })                -> { html, found }   params: the whole address's query (a URLSearchParams)
 *   experimentPageOf(L, file, id, params, { theme })        -> { html, found }
 *   refusedOf(L, title, found, { theme })                   -> html
 */
import { chart } from '../../../src/lib/workspace/charts.js';
import { M, runOf, windowOf, signalsOf, dashboardOf, summaryOf, evidenceOf, experimentOf, worldOf, thingsOf, situationOf, configurationOf, momentOf, clockOf, timeOf, itemOf, written, workspaceLayer } from './layer.mjs';
// The world in 3D is a scene of the scene layer, built by that layer's own page builder; its icons are the app's.
const sceneLayer = await import('../../scene-layer/scripts/layer.mjs');
const scenePages = await import('../../scene-layer/scripts/pages.mjs');
const { iconSprite, icon } = await import('../../../src/views/workbench/icons.js');

export const BASE = '/designs/simulation-layer/';
/** The address keys a page owns; every other member of an address is the workspace's situation. */
export const OWN = new Set(['scenario', 't', 'at', 'item', 'stage', 'theme']);

/** @param {unknown} s */
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
/** @param {number} v */
const num = (v) => written(v, Number.isInteger(v) ? 0 : 1);

/**
 * The layer's words as a page says them: a template filled from values, escaped. A word the data does not have is a fault, never a blank.
 * @param {any} L
 */
function wordsOf(L) {
  /** @type {(k: string, v?: Record<string, unknown>) => string} */
  const W = (k, v = {}) => {
    const t = L.words[k];
    if (typeof t !== 'string') throw new Error(`data/layer.json words has no word ${k}`);
    return esc(t.replace(/\{([a-zA-Z][a-zA-Z0-9-]*)\}/g, (m, n) => (n in v ? String(v[n]) : m)));
  };
  /** @type {(k: string) => string[]} */
  const WA = (k) => { const t = L.words[k]; if (!Array.isArray(t)) throw new Error(`data/layer.json words has no list ${k}`); return t.map(esc); };
  return { W, WA };
}

/** A query string from members; a member given null is left out. @param {Record<string, string | null | undefined>} members */
const queryOf = (members) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(members)) if (v !== null && v !== undefined) p.set(k, v); return p.toString(); };
/** An address with some members changed (null removes one), as an escaped href. @param {string} path @param {URLSearchParams} params @param {Record<string, string | null>} change */
function hrefOf(path, params, change = {}) {
  const p = new URLSearchParams(params);
  for (const [k, v] of Object.entries(change)) { if (v === null) p.delete(k); else p.set(k, v); }
  const q = p.toString();
  return esc(`${BASE}${path}${q ? `?${q}` : ''}`);
}

/** The page around a body. @param {any} L @param {{ theme: string, title: string, crumbs: string, body: string, path: string, params?: URLSearchParams }} o */
function shell(L, o) {
  const { W } = wordsOf(L), themes = L.layer.pages.themes;
  const params = o.params ?? new URLSearchParams();
  const swap = themes.map((/** @type {string} */ id) => `<a class="theme${id === o.theme ? ' now' : ''}" href="${hrefOf(o.path, params, { theme: id })}"${id === o.theme ? ' aria-current="true"' : ''}>${W(`theme-${id}`)}</a>`).join('');
  return `<!doctype html>
<html lang="${W('lang')}" data-theme="${esc(o.theme)}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(o.title)}</title>${(o.styles ?? []).map((/** @type {string} */ s) => `<link rel="stylesheet" href="${esc(s)}">`).join('')}<link rel="stylesheet" href="${esc(`${BASE}styles/simulation.css`)}"></head>
<body>
${o.before ?? ''}<header class="bar"><nav class="crumbs" aria-label="${W('crumbsLabel')}">${o.crumbs}</nav><nav class="themes" aria-label="${W('themeLabel')}">${swap}</nav></header>
<main class="page${o.wide ? ' wide' : ''}">${o.body}</main>
${o.after ?? ''}</body>
</html>`;
}

/** A page of what was found, in place of what was asked for. @param {any} L @param {string} title @param {string[]} found @param {{ theme: string }} o */
export function refusedOf(L, title, found, o) {
  const { W } = wordsOf(L);
  const body = `<section class="tile"><h1 class="title">${esc(title)}</h1><p class="note">${W('refused')}</p><ul class="found">${found.map((f) => `<li>${esc(f)}</li>`).join('')}</ul><p><a class="link" href="${esc(BASE)}">${W('toReview')}</a></p></section>`;
  return shell(L, { theme: o.theme, title: `${L.words.title} · ${title}`, crumbs: `<a href="${esc(BASE)}">${W('title')}</a>`, body, path: '' });
}

/** @param {any} L @param {string} word @param {string} body @param {string} [about] */
const tile = (L, word, body, about = '') => `<section class="tile"><h2 class="tile-title">${wordsOf(L).W(word)}</h2>${about ? `<p class="note">${about}</p>` : ''}${body}</section>`;

/** The review: what the layer proves, its anchors at the review's situation, and every way in. @param {any} L @param {{ theme: string }} o */
export function reviewOf(L, o) {
  const { W, WA } = wordsOf(L), review = L.layer.review, r = runOf(L, review.binding, review.situation);
  if (!r.run) return refusedOf(L, L.words.title, r.found ?? [], o);
  const model = L.models[r.binding.model], p = new URLSearchParams(review.situation);
  const rows = L.layer.anchors.map((/** @type {any} */ a) => {
    const v = r.R.values[a.value], held = v !== undefined && Number(v.toFixed(a.digits)) === a.is;
    return `<tr><td>${esc(a.says)}</td><td class="n">${esc(written(Number(v), a.digits))}</td><td class="hold${held ? ' held' : ''}">${W(held ? 'held' : 'notHeld')}</td></tr>`;
  }).join('');
  const runHref = (/** @type {Record<string, string | null>} */ c) => hrefOf(`runs/${r.binding.id}`, p, c);
  const scenarios = Object.entries(/** @type {Record<string, any>} */ (model.scenarios ?? {})).map(([id, s]) => `<li><a class="link" href="${runHref({ scenario: id })}">${esc(s.label)}</a><span class="note"> ${esc(s.about)}</span></li>`).join('');
  const experiments = Object.entries(/** @type {Record<string, any>} */ (L.experiments)).flatMap(([file, set]) => set.experiments.map((/** @type {any} */ x) => `<li><a class="link" href="${esc(`${BASE}experiments/${file}/${x.id}`)}">${esc(x.label)}</a><span class="note"> ${esc(x.about)}</span></li>`)).join('');
  const world = esc(String(L.words.appWorld).replace('{situation}', review.situation));
  const body = `
<header class="head"><h1 class="title">${W('title')}</h1><span class="badge">${W('design')}</span><p class="note">${W('about')}</p></header>
${tile(L, 'provesHeading', `<ul class="plain">${WA('proves').map((t) => `<li>${t}</li>`).join('')}</ul>`)}
${tile(L, 'anchorsHeading', `<table class="grid"><thead><tr><th>${W('colSays')}</th><th class="n">${W('colValue')}</th><th>${W('colHeld')}</th></tr></thead><tbody>${rows}</tbody></table>`, W('anchorsAbout'))}
${tile(L, 'runsHeading', `<ul class="plain"><li><a class="link" href="${runHref({})}">${W('runReview')}</a></li>${scenarios}</ul>`)}
${tile(L, 'experimentsHeading', `<ul class="plain">${experiments}</ul>`)}
${tile(L, 'worldHeading', `<p><a class="link" href="${world}">${W('worldOpen')}</a> <span class="badge">${W('localProof')}</span></p>`, W('worldAbout'))}`;
  return shell(L, { theme: o.theme, title: L.words.title, crumbs: `<span>${W('title')}</span>`, body, path: '' });
}

/** The chip of a state: its tone, label and count. @param {any} R @param {string} id @param {number} n @param {string} [extra] */
const stateChip = (R, id, n, extra = '') => { const s = R.states[id]; return `<span class="chip${extra} ch-t-${esc(s.tone)}" title="${esc(s.about)}"><i class="dot"></i><span class="chip-label">${esc(s.label)}</span><b class="chip-n">${esc(written(n, 0))}</b></span>`; };

/** The moment's links: each whole hour of the window, and the steps back and forward. @param {any} L @param {any} r @param {number} t @param {string} path @param {URLSearchParams} params */
function momentLinks(L, r, t, path, params) {
  const { W } = wordsOf(L), [w0, w1] = r.window, P = L.layer.pages;
  const hours = [];
  for (let s = Math.ceil(w0 / 3600) * 3600; s <= w1; s += 3600) hours.push(s);
  const at = (/** @type {number} */ s) => hrefOf(path, params, { t: timeOf(r.run, s), at: null });
  const hourLinks = hours.map((s) => `<a class="pill${Math.abs(s - t) < 30 ? ' now' : ''}" href="${at(s)}">${esc(timeOf(r.run, s))}</a>`).join('');
  const moves = P.moves.map((/** @type {number} */ d) => `<a class="pill" href="${hrefOf(path, params, { at: String(Math.min(w1, Math.max(w0, Math.round(t + d)))), t: null })}">${W(d < 0 ? 'back' : 'forward', { n: Math.abs(d) / 60 })}</a>`).join('');
  const c = clockOf(r.run, t);
  return `<div class="moment"><span class="now-time">${esc(c.time)}</span><span class="pills">${hourLinks}</span><span class="pills">${moves}</span></div>`;
}

/** An item, whole, in words: who, where it stands, its history, attempts, answer and status reads. @param {any} L @param {any} r @param {any} x @param {{ path?: string, params?: URLSearchParams }} o */
function itemCard(L, r, x, o) {
  const { W } = wordsOf(L), now = x.now;
  const stageLink = (/** @type {string} */ stage, /** @type {string} */ label) => (o.path && o.params ? `<a class="link" href="${hrefOf(o.path, o.params, { stage })}">${esc(label)}</a>` : esc(label));
  const ident = [['itemId', x.id], ['itemStore', x.member.name], ['itemDistrict', x.member.group?.name], ['itemRegion', x.members.regions?.name], ['itemPartner', x.members.partners?.name]]
    .filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `<div class="kv"><dt>${W(/** @type {string} */ (k))}</dt><dd>${esc(v)}</dd></div>`).join('');
  const standing = now ? `<p class="stand ch-t-${esc(now.tone)}"><i class="dot"></i><b>${esc(now.stateLabel)}</b> ${W('since', { time: now.clock.time })} ${W('waitsOn')} ${stageLink(now.stage, now.waitsOn)}</p><p class="note">${esc(now.about)}</p>` : `<p class="note">${W('notArrived')}</p>`;
  const history = x.history.map((/** @type {any} */ h) => `<tr class="ch-t-${esc(h.tone)}${now && h.at > o.t ? ' later' : ''}"><td class="n">${esc(h.clock.time)}</td><td>${esc(h.stageLabel)}</td><td><i class="dot"></i> ${esc(h.stateLabel)}</td></tr>`).join('');
  const attempts = x.attempts.map((/** @type {any} */ a) => `<tr><td class="n">${esc(a.no)}</td><td class="n">${esc(a.startClock.time)}</td><td class="n">${a.endClock ? esc(a.endClock.time) : esc(L.layer.pages.none)}</td><td>${esc(a.outcome)}</td><td>${esc(a.partner ?? L.layer.pages.none)}</td><td class="n">${a.seconds === null ? esc(L.layer.pages.none) : esc(written(a.seconds, 2))}</td></tr>`).join('');
  const answer = x.answer ? `<p>${W(x.answer.ok ? 'answerOk' : 'answerFailed', { time: x.answerClock.time })}</p>` : `<p class="note">${W('noAnswer')}</p>`;
  const polls = x.polls ? `<p>${W('polls', { count: written(x.polls.count, 0), every: written(x.polls.every, 1), over: written(x.polls.over, 0) })}</p>` : '';
  return `<div class="item"><dl class="kvs">${ident}</dl>${standing}
<h3 class="sub">${W('historyHeading')}</h3><table class="grid"><thead><tr><th class="n">${W('colTime')}</th><th>${W('colStage')}</th><th>${W('colState')}</th></tr></thead><tbody>${history}</tbody></table>
<h3 class="sub">${W('attemptsHeading')}</h3>${attempts ? `<table class="grid"><thead><tr><th class="n">${W('colNo')}</th><th class="n">${W('colStart')}</th><th class="n">${W('colEnd')}</th><th>${W('colOutcome')}</th><th>${W('colPartner')}</th><th class="n">${W('colSeconds')}</th></tr></thead><tbody>${attempts}</tbody></table>` : `<p class="note">${W('noAttempts')}</p>`}
<h3 class="sub">${W('answerHeading')}</h3>${answer}${polls}</div>`;
}

/** A chart as the workspace layer draws it. @param {any} L @param {any} spec */
function drawn(L, spec) {
  const WL = workspaceLayer('sre-dashboard'), size = L.layer.pages.chart;
  const c = chart({ width: size.width, height: size.height, ...spec }, { policy: WL.layer.charts, words: WL.words.chart });
  return c ? c.html : '';
}

/** The stage card: what the stage is and what stands at it now. @param {any} L @param {any} r @param {any} stage @param {number} t @param {any} A @param {any} ev */
function stageCard(L, r, stage, t, A, ev) {
  const { W } = wordsOf(L), P = L.layer.pages, R = r.R;
  const at = (/** @type {any} */ o, /** @type {string} */ path) => path.split('.').reduce((x, k) => (x === undefined || x === null ? undefined : x[k]), o);
  const numbers = P.stageNumbers.map((/** @type {string} */ path) => ({ path, v: at(stage, path) })).filter((/** @type {any} */ n) => typeof n.v === 'number')
    .map((/** @type {any} */ n) => `<div class="kv"><dt>${W(`stage-${n.path.replaceAll('.', '-')}`)}</dt><dd>${esc(num(n.v))}</dd></div>`).join('');
  const name = (/** @type {number} */ i) => (stage.per ? M.nameOf(r.run, stage.per, i) : P.none);
  const piles = A.piles.filter((/** @type {any} */ p) => p.stage === stage.id).map((/** @type {any} */ p) => `<li class="ch-t-${esc(R.states[p.state]?.tone ?? '')}"><i class="dot"></i>${W('pile', { instance: name(p.instance), state: R.states[p.state]?.label ?? p.state, count: written(p.count, 0) })}</li>`).join('');
  const units = A.units.filter((/** @type {any} */ u) => u.stage === stage.id).map((/** @type {any} */ u) => `<li>${W('unit', { instance: name(u.instance), n: u.n, state: u.state, busy: written(u.busy, 0) })}</li>`).join('');
  const spent = ev.where.filter((/** @type {any} */ w) => w.stage === stage.id).reduce((/** @type {number} */ n, /** @type {any} */ w) => n + w.seconds, 0) / 3600;
  return `<section class="tile" id="stage"><h2 class="tile-title">${esc(stage.label)}</h2><p class="note">${esc(stage.about)}</p>
<dl class="kvs">${numbers}</dl>
<h3 class="sub">${W('pilesHeading')}</h3>${piles ? `<ul class="plain">${piles}</ul>` : `<p class="note">${W('nothingHere')}</p>`}
${units ? `<h3 class="sub">${W('unitsHeading')}</h3><ul class="units">${units}</ul>` : ''}
<p>${W('itemHours', { hours: written(spent, 1) })}</p></section>`;
}

/** The run page: the acceptance moment in two dimensions. @param {any} L @param {string} bindingId @param {URLSearchParams} params @param {{ theme: string }} o @returns {{ html: string, found: string[] }} */
export function runPageOf(L, bindingId, params, o) {
  const { W } = wordsOf(L), P = L.layer.pages;
  const situation = new URLSearchParams(); for (const [k, v] of params) if (!OWN.has(k)) situation.set(k, v);
  const scenario = params.get('scenario');
  const r = runOf(L, bindingId, situation.toString(), scenario ? { scenario } : {});
  if (!r.run) { const found = r.found ?? []; return { found, html: refusedOf(L, bindingId, found, o) }; }
  if (r.found?.length) return { found: r.found, html: refusedOf(L, bindingId, r.found, o) };
  // The evidence is read up to the moment the page stands at, so the coach's read, the batch shown and the world's batch are one and the same.
  const R = r.R, run = r.run, path = `runs/${bindingId}`, t = momentOf(r, params), A = M.at(run, t), grid = windowOf(r, L), ev = evidenceOf(L, r, t);
  const model = L.models[r.binding.model];
  const sit = situationOf(r).map((/** @type {any} */ c) => `<span class="chip" title="${esc(c.about ?? '')}"><span class="chip-label">${esc(c.label)}</span><b class="chip-n">${esc(c.words)}</b>${c.unit ? `<span class="chip-unit">${esc(c.unit)}</span>` : ''}</span>`).join('');
  const conf = configurationOf(r).filter((/** @type {any} */ c) => c.configurable).map((/** @type {any} */ c) => `<span class="chip${c.chosen ? ' chosen' : ''}" title="${esc(c.title)}"><span class="chip-label">${esc(c.label)}</span><b class="chip-n">${esc(c.short)}</b>${c.chosen ? `<span class="chip-unit">${W('chosenMark')}</span>` : ''}</span>`).join('');
  const active = R.scenario?.id ?? 'none';
  const scen = [['none', L.words.scenarioNone], ...Object.entries(/** @type {Record<string, any>} */ (model.scenarios ?? {})).map(([id, s]) => [id, s.label])]
    .map(([id, label]) => `<a class="pill${id === active ? ' now' : ''}" href="${hrefOf(path, params, { scenario: id })}"${id === active ? ' aria-current="true"' : ''}>${esc(label)}</a>`).join('');
  const states = Object.keys(R.states).map((id) => stateChip(R, id, A.states[id] ?? 0)).join('');

  const worldId = Object.keys(L.worlds).find((id) => L.worlds[id].binding === bindingId);
  const world = worldId ? (() => {
    const got = worldOf(L, worldId, r, t);
    return `<ul class="world">${thingsOf(L, worldId).map((th) => { const x = got.things[th.id]; return `<li><span class="world-label">${th.stage ? `<a class="link" href="${hrefOf(path, params, { stage: th.stage })}">${esc(th.label)}</a>` : esc(th.label)}</span><span class="world-says">${esc(x.says)}</span></li>`; }).join('')}</ul>`;
  })() : '';

  const itemId = params.get('item') ?? ev.unresolved?.item.id ?? ev.waiting?.item.id ?? null;
  const it = itemId ? itemOf(r, itemId, t) : null;
  const itemBody = it ? itemCard(L, r, it, { t, path, params }) : `<p class="note">${W('noItem')}</p>`;

  const stage = params.get('stage') ? R.stages.find((/** @type {any} */ s) => s.id === params.get('stage')) : null;

  const evRow = (/** @type {string} */ word, /** @type {any} */ x) => (x ? `<tr><th>${W(word)}</th><td>${esc(x.label)}</td><td>${esc(x.stateLabel)}</td><td class="n">${esc(written(x.count, 0))}</td><td class="n"><a class="link" href="${hrefOf(path, params, { at: String(Math.round(x.at)), t: null, stage: x.stage })}">${esc(timeOf(run, x.at))}</a></td><td><a class="link" href="${hrefOf(path, params, { item: x.item.id })}">${esc(x.item.id)}</a></td></tr>` : '');
  const bars = drawn(L, { kind: 'bars', values: ev.where.map((/** @type {any} */ w) => Number((w.seconds / 3600).toFixed(1))), labels: ev.where.map((/** @type {any} */ w) => w.label), unit: L.words.itemHoursUnit, digits: 0, tone: 'accent' });
  const evidence = `<table class="grid"><thead><tr><th></th><th>${W('colStage')}</th><th>${W('colState')}</th><th class="n">${W('colCount')}</th><th class="n">${W('colAt')}</th><th>${W('colBatch')}</th></tr></thead><tbody>${evRow('evWaited', ev.waiting)}${evRow('evUnresolved', ev.unresolved)}</tbody></table><h3 class="sub">${W('timeWentHeading')}</h3>${bars}`;

  const open = new Set(Object.entries(R.states).filter(([, s]) => P.waitingKinds.includes(/** @type {any} */ (s).kind)).map(([id]) => id)), list = [];
  for (let i = 0; i < A.arrived && list.length < P.unresolved; i++) { const s = M.stateOf(run, i, t); if (s && open.has(s.state)) list.push({ id: M.idOf(run, i), state: s.state, since: s.since }); }
  const unresolved = list.length ? `<ul class="plain">${list.map((x) => `<li class="ch-t-${esc(R.states[x.state].tone)}"><i class="dot"></i><a class="link" href="${hrefOf(path, params, { item: x.id })}">${esc(x.id)}</a> ${esc(R.states[x.state].label)} <span class="note">${W('since', { time: timeOf(run, x.since) })}</span></li>`).join('')}</ul>` : `<p class="note">${W('noneWaiting')}</p>`;

  const span = R.params.span, end = R.params['end-hour'];
  /** @type {string[]} */
  const problems = [];
  const lineOf = (/** @type {any} */ m, /** @type {string} */ tone, /** @type {string} */ label) => { const got = M.measure(run, m, grid); if (got.found) { problems.push(...got.found); return null; } return { label, values: got.series, tone }; };
  // One small chart a state, each in its own tone: five long names do not share one legend.
  const charts = P.stateChart.map((/** @type {string} */ s) => {
    const line = lineOf({ label: R.states[s].label, of: 'in', states: [s], unit: L.words.batchesUnit }, R.states[s].tone, R.states[s].label);
    return line ? `<section class="tile"><h2 class="tile-title">${esc(R.states[s].label)}</h2>${drawn(L, { kind: 'series', lines: [line], span, end, digits: 0, unit: L.words.batchesUnit })}</section>` : '';
  }).filter(Boolean);
  for (const name of P.runCharts) {
    const m = R.measures[name]; if (!m) { problems.push(name); continue; }
    const line = lineOf(m, 'accent', m.label);
    if (line) charts.push(`<section class="tile"><h2 class="tile-title">${esc(m.label)}</h2>${drawn(L, { kind: 'series', lines: [line], span, end, digits: m.digits ?? 0, unit: m.unit })}</section>`);
  }
  const sigs = signalsOf(L, r), drawnSignals = /** @type {Record<string, any>} */ (r.records.data.signals);
  const signalTiles = Object.entries(sigs).map(([name, rec]) => {
    const own = drawnSignals[name];
    const stat = (/** @type {any} */ x, /** @type {string} */ tone, /** @type {string} */ label) => `<tr class="ch-t-${tone}"><th><i class="dot"></i>${esc(label)}</th><td class="n">${esc(written(x.now, rec.digits))}</td><td class="n">${esc(written(x.p95, rec.digits))}</td><td class="n">${esc(written(x.mean, rec.digits))}</td></tr>`;
    return `<section class="tile"><h2 class="tile-title">${esc(rec.label)}</h2>${drawn(L, { kind: 'series', lines: [{ label: L.words.lineModel, values: rec.series, tone: 'accent' }, { label: L.words.lineWorkspace, values: own.series, tone: 'metal', area: false }], span: rec.span, end: rec.end, digits: rec.digits, unit: rec.unit })}
<table class="grid"><thead><tr><th></th><th class="n">${W('statNow')}</th><th class="n">${W('statP95')}</th><th class="n">${W('statMean')}</th></tr></thead><tbody>${stat(rec, 'accent', L.words.lineModel)}${stat(own, 'metal', L.words.lineWorkspace)}</tbody></table></section>`;
  });

  const s = summaryOf(L, r);
  const rep = [['repScheduled', num(s.scheduled)], ['repArrived', num(s.arrived)], ['repOk', num(s.answers.ok)], ['repFailed', num(s.answers.failed)], ['repShare', `${written(s.answers.share, 1)} %`], ['repAttempts', num(s.attempts.total)], ['repExpired', num(s.attempts.expired)], ['repRetried', num(s.attempts.retried)], ['repUnresolved', num(s.unresolved)]]
    .map(([k, v]) => `<tr><th>${W(k)}</th><td class="n">${esc(v)}</td></tr>`).join('') + (s.oldest ? `<tr class="ch-t-${esc(R.states[s.oldest.state].tone)}"><th>${W('repOldest')}</th><td class="n"><a class="link" href="${hrefOf(path, params, { item: s.oldest.id })}">${esc(s.oldest.id)}</a> ${esc(R.states[s.oldest.state].label)}</td></tr>` : '');
  const exps = Object.entries(/** @type {Record<string, any>} */ (L.experiments)).filter(([, set]) => set.binding === bindingId).flatMap(([file, set]) => set.experiments.map((/** @type {any} */ x) => `<li><a class="link" href="${esc(`${BASE}experiments/${file}/${x.id}`)}">${esc(x.label)}</a></li>`)).join('');

  const body = `
<header class="head"><h1 class="title">${esc(R.title ?? model.title ?? bindingId)}</h1><p class="note">${W('runAbout')}</p></header>
${tile(L, 'situationHeading', `<div class="chips">${sit}</div>`)}
${tile(L, 'configurationHeading', `<div class="chips">${conf}</div>`)}
${tile(L, 'scenarioHeading', `<div class="pills">${scen}</div>${R.scenario ? `<p class="note">${esc(R.scenario.about)}</p>` : ''}`)}
${tile(L, 'momentHeading', momentLinks(L, r, t, path, params))}
${tile(L, 'statesHeading', `<div class="chips">${states}</div>`)}
${tile(L, 'worldNowHeading', world)}
${stage ? stageCard(L, r, stage, t, A, ev) : ''}
${tile(L, 'batchHeading', itemBody)}
${tile(L, 'evidenceHeading', evidence, W('evidenceAbout'))}
${tile(L, 'unresolvedHeading', unresolved)}
<div class="charts">${charts.join('')}</div>
<h2 class="section">${W('signalsHeading')}</h2><div class="charts">${signalTiles.join('')}</div>
${tile(L, 'reportHeading', `<table class="grid"><tbody>${rep}</tbody></table>`)}
${tile(L, 'experimentsHeading', `<ul class="plain">${exps}</ul>`)}
${problems.length ? `<ul class="found">${problems.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
  const crumbs = `<a href="${esc(BASE)}">${W('title')}</a><span class="sep">${W('sep')}</span><span>${esc(R.title ?? bindingId)}</span>`;
  return { found: [], html: shell(L, { theme: o.theme, title: `${L.words.title} · ${R.title ?? bindingId}`, crumbs, body, path, params }) };
}

/** The experiment page: two runs of one model, side by side. @param {any} L @param {string} file @param {string} id @param {URLSearchParams} params @param {{ theme: string }} o @returns {{ html: string, found: string[] }} */
export function experimentPageOf(L, file, id, params, o) {
  const { W } = wordsOf(L), P = L.layer.pages;
  const e = experimentOf(L, file, id);
  if (!e.before || !e.after || (e.found?.length ?? 0) > 0) { const found = e.found?.length ? e.found : [`${file}/${id}`]; return { found, html: refusedOf(L, id, found, o) }; }
  const { experiment: x, before, after, compare, watch, holds, held } = e, path = `experiments/${file}/${id}`, R = before.R;
  const t = momentOf(before, params), Ab = M.at(before.run, t), Aa = M.at(after.run, t);
  const chip = (/** @type {string} */ label, /** @type {string} */ value, /** @type {string} */ about = '') => `<span class="chip" title="${esc(about)}"><span class="chip-label">${esc(label)}</span><b class="chip-n">${esc(value)}</b></span>`;
  const sitB = situationOf(before), sitA = situationOf(after), confA = configurationOf(after), scenarios = L.models[before.binding.model].scenarios ?? {};
  // A param of the model the experiment sets is named by the model's own label, and a scenario by its own.
  const params0 = L.models[before.binding.model].params, ownChip = (/** @type {string} */ k, /** @type {any} */ v) => chip(params0[k]?.label ?? k, String(scenarios[v]?.label ?? v), params0[k]?.about ?? '');
  const start = sitB.map((/** @type {any} */ c) => chip(c.label, `${c.words}${c.unit ? ` ${c.unit}` : ''}`, c.about)).join('') + Object.entries(/** @type {Record<string, any>} */ (x.from.model)).map(([k, v]) => ownChip(k, v)).join('');
  const change = Object.entries(/** @type {Record<string, string>} */ (x.change.situation)).map(([k, v]) => {
    const c = sitA.find((/** @type {any} */ y) => y.name === k), d = confA.find((/** @type {any} */ y) => `choose-${y.name}` === k);
    return c ? chip(c.label, `${c.words}${c.unit ? ` ${c.unit}` : ''}`, c.about) : d ? chip(d.label, d.short, d.title) : chip(k, v);
  }).join('') + Object.entries(/** @type {Record<string, any>} */ (x.change.model)).map(([k, v]) => ownChip(k, v)).join('');
  // A held decision: its pick, named as the starting run names it, and what the changed situation would suggest, named as the changed run names it.
  const decisions = configurationOf(before), decisionsAfter = configurationOf(after);
  const heldRows = held.map((/** @type {any} */ h) => `<tr><th>${esc(h.label)}</th><td>${esc(decisions.find((/** @type {any} */ c) => c.name === h.decision)?.title ?? h.pick)}</td><td>${W('wouldSuggest')} ${esc(decisionsAfter.find((/** @type {any} */ c) => c.name === h.decision)?.suggestedTitle ?? h.suggested)}</td></tr>`).join('');
  const holdRows = holds.map((/** @type {any} */ h) => `<li class="hold${h.held ? ' held' : ''}"><b>${W(h.held ? 'held' : 'notHeld')}</b> ${esc(h.says)}</li>`).join('');
  const pair = (/** @type {string} */ id) => stateChip(R, id, Ab.states[id] ?? 0, ' before') + `<span class="arrow">${W('arrow')}</span>` + stateChip(R, id, Aa.states[id] ?? 0);
  const pairs = Object.keys(R.states).map((s) => `<div class="pair">${pair(s)}</div>`).join('');
  const differs = [];
  let total = 0;
  for (let i = 0; i < Math.min(Ab.arrived, Aa.arrived); i++) {
    const b = M.stateOf(before.run, i, t), a = M.stateOf(after.run, i, t);
    if (b && a && b.state !== a.state) { total++; if (differs.length < P.differs) differs.push({ id: M.idOf(before.run, i), b: b.state, a: a.state }); }
  }
  const differRows = differs.map((d) => `<tr><td><a class="link" href="${hrefOf(path, params, { item: d.id })}">${esc(d.id)}</a></td><td class="ch-t-${esc(R.states[d.b].tone)}"><i class="dot"></i> ${esc(R.states[d.b].label)}</td><td>${W('arrow')}</td><td class="ch-t-${esc(R.states[d.a].tone)}"><i class="dot"></i> ${esc(R.states[d.a].label)}</td></tr>`).join('');
  const evB = evidenceOf(L, before, t), chosen = params.get('item') ?? differs[0]?.id ?? evB.unresolved?.item.id ?? evB.waiting?.item.id ?? null;
  const itB = chosen ? itemOf(before, chosen, t) : null, itA = chosen ? itemOf(after, chosen, t) : null;
  const side = itB && itA ? `<div class="side"><div><h3 class="sub">${W('before')}</h3>${itemCard(L, before, itB, { t })}</div><div><h3 class="sub">${W('after')}</h3>${itemCard(L, after, itA, { t })}</div></div>` : `<p class="note">${W('noItem')}</p>`;
  const span = R.params.span, end = R.params['end-hour'];
  const watches = watch.map((/** @type {any} */ w) => `<section class="tile"><h2 class="tile-title">${esc(w.label)}</h2>${drawn(L, { kind: 'series', lines: [{ label: L.words.before, values: w.before, tone: 'metal', area: false }, { label: L.words.after, values: w.after, tone: 'accent' }], span, end, digits: w.digits, unit: w.unit })}</section>`).join('');
  const worldId = Object.keys(L.worlds).find((wid) => L.worlds[wid].binding === before.binding.id);
  const world = worldId ? (() => {
    const gb = worldOf(L, worldId, before, t), ga = worldOf(L, worldId, after, t);
    return `<table class="grid"><thead><tr><th></th><th>${W('before')}</th><th>${W('after')}</th></tr></thead><tbody>${thingsOf(L, worldId).map((th) => `<tr><th>${esc(th.label)}</th><td>${esc(gb.things[th.id].says)}</td><td>${esc(ga.things[th.id].says)}</td></tr>`).join('')}</tbody></table>`;
  })() : '';
  const body = `
<header class="head"><h1 class="title">${esc(x.label)}</h1><p class="note">${esc(x.about)}</p></header>
${tile(L, 'askHeading', `<p class="ask">${esc(x.ask)}</p>`)}
${tile(L, 'lessonHeading', `<p>${esc(x.lesson)}</p>`)}
${tile(L, 'startHeading', `<div class="chips">${start}</div>`)}
${tile(L, 'changeHeading', `<div class="chips">${change}</div>`)}
${heldRows ? tile(L, 'heldHeading', `<table class="grid"><tbody>${heldRows}</tbody></table>`, W('heldAbout')) : ''}
${tile(L, 'holdsHeading', `<ul class="plain">${holdRows}</ul>`)}
${tile(L, 'momentHeading', momentLinks(L, before, t, path, params))}
${tile(L, 'statesBeforeAfter', `<div class="pairs">${pairs}</div>`)}
${tile(L, 'differsHeading', differRows ? `<p class="note">${W('differsCount', { shown: differs.length, total })}</p><table class="grid"><tbody>${differRows}</tbody></table>` : `<p class="note">${W('noDiffers')}</p>`)}
${tile(L, 'batchHeading', side)}
<div class="charts">${watches}</div>
${tile(L, 'worldNowHeading', world)}`;
  const crumbs = `<a href="${esc(BASE)}">${W('title')}</a><span class="sep">${W('sep')}</span><span>${esc(x.label)}</span>`;
  return { found: [], html: shell(L, { theme: o.theme, title: `${L.words.title} · ${x.label}`, crumbs, body, path, params }) };
}

/** Every address the pages link to the layer's own routes; the server's route table reads it. */
export const ROUTES = { runs: `${BASE}runs/`, experiments: `${BASE}experiments/`, worlds: `${BASE}worlds/`, styles: `${BASE}styles/simulation.css` };

/**
 * A world in 3D: a scene of the scene layer that plays a run, the run at the situation the address carries (its binding is the one whose model the
 * scene plays). Every member of every population the run counts stands in it, so a situation of 100 stores stands 100 storefronts. Above it, the
 * situation as a form (every input of the workspace, the decisions that change the run's way, and the model's own conditions); sending it runs the
 * model again and draws the world again.
 * @param {any} L @param {string} sceneId @param {URLSearchParams} params @param {{ theme: string }} o @returns {{ html: string, found: string[] }}
 */
export function worldPageOf(L, sceneId, params, o) {
  const { W } = wordsOf(L), SL = sceneLayer.loadLayer(), scene = SL.scenes[sceneId];
  if (!scene?.model) return { found: [W('notFound')], html: refusedOf(L, sceneId, [W('notFound')], o) };
  const modelId = scene.model.file.split('/').pop().replace(/\.json$/, ''), bindingId = Object.keys(L.bindings).find((b) => L.bindings[b].model === modelId);
  if (!bindingId) return { found: [W('notFound')], html: refusedOf(L, sceneId, [W('notFound')], o) };
  const situation = new URLSearchParams();
  for (const [k, v] of params) if (!WORLD_OWN.has(k)) situation.set(k, v);
  const scenario = params.get('scenario') ?? 'none', r = runOf(L, bindingId, situation.toString(), { scenario });
  const found = [...(r.found ?? []), ...sceneLayer.problems(SL, sceneId)];
  if (!r.run || found.length) return { found, html: refusedOf(L, scene.title, found, o) };
  const { figure, data, scripts } = scenePages.figureOf(SL, sceneId, { model: r.R });
  // The situation as a form: each input of the workspace (but what only shows or hides a view), the decisions that change the run's way, the model's own.
  const controls = r.records.data.controls.filter((/** @type {any} */ c) => c.kind !== 'switch');
  const field = (/** @type {string} */ name, /** @type {string} */ label, /** @type {string} */ input) => `<label class="field"><span class="field-label">${esc(label)}</span>${input}</label>`;
  const select = (/** @type {string} */ name, /** @type {[string, string][]} */ options, /** @type {string} */ value) => `<select name="${esc(name)}">${options.map(([id, label]) => `<option value="${esc(id)}"${id === value ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select>`;
  // A count the situation declares has no most (its range only reaches as far as is convenient), so its field takes any value from its least up, a
  // whole one at a time where its step is 1: 24 transactions a day stands as 24.
  const inputs = controls.map((/** @type {any} */ c) => c.kind === 'choice'
    ? field(c.name, c.label, select(c.name, c.options.map((/** @type {any} */ x) => [x.id, x.label]), String(c.value)))
    : field(c.name, `${c.label}${c.unit ? ` (${c.unit})` : ''}`, `<input type="number" name="${esc(c.name)}" min="${esc(c.min)}"${c.bounded === false ? '' : ` max="${esc(c.max)}"`} step="${esc(c.step ?? 1)}" value="${esc(c.value)}">`)).join('');
  const WL = workspaceLayer(r.binding.workspace.design), candidates = Object.assign({}, ...Object.values(/** @type {Record<string, any>} */ (WL.choices)).map((c) => c.candidates));
  const decisions = (/** @type {string[]} */ (L.layer.pages.worldDecisions)).map((name) => {
    const d = r.records.data.decisions[name];
    return d?.configurable ? field(`choose-${name}`, d.label, select(`choose-${name}`, d.candidates.map((/** @type {any} */ c) => [c.id, candidates[c.id]?.title ?? c.id]), d.pick)) : '';
  }).join('');
  const model = L.models[modelId], conditions = field('scenario', model.params.scenario.label, select('scenario', [['none', W('scenarioNone')], ...Object.entries(/** @type {Record<string, any>} */ (model.scenarios ?? {})).map(([id, s]) => [id, s.label])], scenario));
  const form = `<form class="world-form" method="get" action="${esc(`${ROUTES.worlds}${sceneId}`)}"><div class="fields">${inputs}${decisions}${conditions}</div><button type="submit" class="run">${W('worldRun')}</button></form>`;
  const counts = W('worldCounts', { stores: written(r.R.populations.stores?.count ?? 0, 0), regions: written(r.R.populations.regions?.count ?? 0, 0), partners: written(r.R.populations.partners?.count ?? 0, 0), batches: written(r.R.values['batches-a-day'] ?? 0, 0) });
  const body = `<header class="head"><h1 class="title">${esc(scene.title)}</h1><p class="note">${esc(scene.about)}</p><p class="note">${esc(counts)}</p></header>
${form}
<div class="world3d">${figure}</div>
${fromRunOf(L, r)}`;
  const crumbs = `<a href="${esc(BASE)}">${W('title')}</a><span class="sep">${W('sep')}</span><span>${esc(scene.title)}</span>`;
  return {
    found: [],
    html: shell(L, { theme: o.theme, title: `${L.words.title} · ${scene.title}`, crumbs, body, path: `worlds/${sceneId}`, params, wide: true, styles: L.layer.pages.worldStyles,
      before: String(iconSprite()), after: `${data}\n${scripts.map((s) => `<script src="${esc(s)}"></script>`).join('\n')}` }),
  };
}
/** What a world's address carries that is not the situation. */
const WORLD_OWN = new Set(['scenario', 'theme', 't', 'play', 'choose']);

/**
 * The dashboard as the run the world plays says it (dashboardOf), under the world: each signal the layer's pages name (data/layer.json
 * pages.fromRun.signals) from what the run recorded over the dashboard's window (a reply's p95 of every reply the partners gave, each partner's own
 * beside it, the run's points and the situation's formula drawn together), and each derived value they name (pages.fromRun.derived) worked again
 * from the run, beside what the formula alone would say. Each value carries its icon and the icons of the signals it reads, the run's or, where the
 * run does not model one, the formula's; every icon says on hover or keyboard focus what it stands for, from the data, with no script.
 * @param {any} L @param {any} r
 */
function fromRunOf(L, r) {
  const { W } = wordsOf(L), F = L.layer.pages.fromRun, D = dashboardOf(L, r), run = r.run, decl = r.records.data.decl, vars = D.decl.vars ?? {};
  /** An icon as a guide: its name on hover, and the lines (each already written as HTML) that say what it stands for. @param {string} glyph @param {string} label @param {string[]} lines @param {string} [tone] */
  const guide = (glyph, label, lines, tone = '') => `<span class="guide${tone ? ` guide-${tone}` : ''}" tabindex="0" aria-label="${esc(label)}">${String(icon(glyph, 'wb-i-sm'))}<span class="guide-pop" role="tooltip"><b class="guide-title">${esc(label)}</b>${lines.filter(Boolean).map((l) => `<span class="guide-line">${l}</span>`).join('')}</span></span>`;
  /** A signal's statistics in words: its p95, mean and latest point. @param {any} rec */
  const stats = (rec) => `${W('statP95')} ${esc(written(rec.p95, rec.digits))} ${esc(rec.unit ?? '')} · ${W('statMean')} ${esc(written(rec.mean, rec.digits))} ${esc(rec.unit ?? '')} · ${W('statNow')} ${esc(written(rec.now, rec.digits))} ${esc(rec.unit ?? '')}`;
  /** A signal a value reads, as its icon: the run's (its statistics from the run) or the formula's (the run does not model it). @param {string} s @param {boolean} ran */
  const signalGuide = (s, ran) => { const rec = D.signals[s], glyph = decl[s]?.glyph; return glyph && rec ? guide(glyph, rec.label ?? decl[s].label ?? s, [W(ran ? 'readsRun' : 'readsFormula'), stats(rec)], ran ? 'run' : 'formula') : ''; };
  const hours = written((r.window[1] - r.window[0]) / 3600, 0), to = clockOf(run, r.window[1]).time;
  const tiles = (/** @type {string[]} */ (F.signals)).map((name) => {
    const rec = D.signals[name], own = D.formula.signals[name], o = rec?.observed;
    if (!rec || !D.fromRun.has(name)) return '';
    const said = o ? W('observedReplies', { count: written(o.count, 0), hours, to }) : W('observedPoints', { hours, to });
    const partners = o && o.rows.some((/** @type {any} */ x) => x.name) ? `<table class="grid"><thead><tr><th>${W('colPartner')}</th><th class="n">${W('colReplies')}</th><th class="n">${W('statP95')}</th></tr></thead><tbody>${o.rows.map((/** @type {any} */ x) => `<tr><td>${esc(x.name)}</td><td class="n">${esc(written(x.count, 0))}</td><td class="n">${esc(written(x.p95, rec.digits))} ${esc(rec.unit)}</td></tr>`).join('')}</tbody></table>` : '';
    const chart = drawn(L, { kind: 'series', lines: [{ label: L.words.lineModel, values: rec.series, tone: 'accent' }, ...(own ? [{ label: L.words.lineWorkspace, values: own.series, tone: 'metal', area: false }] : [])], span: rec.span, end: rec.end, digits: rec.digits, unit: rec.unit });
    return `<section class="tile"><h3 class="tile-title">${decl[name]?.glyph ? signalGuide(name, true) : ''} ${esc(rec.label)} · ${W('statP95')}</h3>
<p class="kpi"><b class="kpi-n">${esc(written(rec.p95, rec.digits))}</b> <span class="kpi-unit">${esc(rec.unit)}</span></p><p class="note">${said}</p>${own ? `<p class="note">${W('formulaAlone', { value: written(own.p95, own.digits), unit: own.unit })}</p>` : ''}${partners}${chart}</section>`;
  }).join('');
  const bands = /** @type {Record<string, string[]>} */ (F.bands ?? {});
  /** A derived value as the dashboard writes it: a band in the dashboard's own word for it, else its number and unit. @param {string} name @param {number} v */
  const value = (name, v) => { const m = D.decl.derived[name], b = bands[name]; return b ? esc(vars[b[Math.max(0, Math.min(b.length - 1, Math.round(v) - 1))]] ?? written(v, 0)) : `${esc(written(v, m.digits ?? 0))}${m.unit ? ` ${esc(m.unit)}` : ''}`; };
  const rows = (/** @type {string[]} */ (F.derived)).map((name) => {
    const m = D.decl.derived[name];
    if (!m) return '';
    const reads = D.readsOf(name), icons = [...reads.run.map((s) => signalGuide(s, true)), ...reads.formula.map((s) => signalGuide(s, false))].join('');
    const mark = m.glyph ? guide(m.glyph, m.label, [m.about ? esc(m.about) : '', `<code>${esc(m.is)}</code>`]) : '';
    return `<tr><th>${mark} ${esc(m.label)}</th><td class="n">${value(name, D.derived[name])}</td><td class="n">${value(name, D.formula.derived[name])}</td><td><span class="reads">${icons}</span></td></tr>`;
  }).join('');
  const derivedTile = `<section class="tile"><h3 class="tile-title">${W('fromRunHealth')}</h3><table class="grid"><thead><tr><th></th><th class="n">${W('colFromRun')}</th><th class="n">${W('colFormula')}</th><th>${W('colReads')}</th></tr></thead><tbody>${rows}</tbody></table></section>`;
  return `<section class="from-run"><h2 class="section">${W('fromRunHeading')}</h2><p class="note">${W('fromRunAbout', { hours, to })}</p>
<div class="charts">${tiles}${derivedTile}</div>${D.found.length ? `<ul class="found">${D.found.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}</section>`;
}
