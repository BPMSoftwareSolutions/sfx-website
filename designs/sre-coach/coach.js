// PROTOTYPE ONLY (designs/sre-coach): a design never ships. The coach panel of the SRE dashboard, drawn from data: a recorded session (data/sessions), the
// coach's declaration (data/coach.json), every word of the page (data/panel.json), and what the dashboard says at a scenario (/api/facts). It plays the
// session's recorded runs back; the experiments' results are the recorded ones, and the dashboard beside it is drawn by the dashboard's own engine.
// Address: ?session=<id> &turn=<n> (start at that turn, the earlier ones played as recorded) &step=ask|runs|answer|result|explained (stop there)
//          &state=unavailable|stalled|refused|sign-in|limit &theme=dark|light
// This file holds no English word of its own: a word is looked up by its key, declared in data/panel.json (check.mjs holds that every key used is declared).
(() => {
  'use strict';
  const BASE = '/designs/sre-coach/';
  const params = new URLSearchParams(location.search);
  const STEPS = ['ask', 'runs', 'answer', 'result', 'explained'];
  const STAGE = { asked: 0, answered: 1, checking: 2, resulted: 3, explaining: 4, explained: 5 };
  const RUN_MS = 600;
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** @type {any} */
  const S = {
    words: {}, coach: null, sessions: [], session: null, config: null,
    theme: params.get('theme') === 'light' ? 'light' : 'dark',
    scenario: '', workingFacts: null, view: { query: '', n: 0 },
    cache: new Map(), turns: [], ask: '', starter: '', metric: '', toggled: new Map(),
    fast: false, busy: false, autoExplain: params.get('step') !== 'result', note: '', state: params.get('state') ?? '', stateData: null, flash: '', popId: 0,
  };

  // ---- words and numbers
  /** @param {string} key @param {Record<string, any>} [values] */
  function word(key, values = {}) {
    const t = S.words[key];
    if (typeof t !== 'string') throw new Error(`data/panel.json has no ${key}`);
    return t.replace(/\{([A-Za-z][A-Za-z0-9.-]*)\}/g, (_m, k) => { if (!(k in values)) throw new Error(`${key} needs {${k}}`); return String(values[k]); });
  }
  /** A sentence of the coach's own (data/coach.json words). @param {string} key @param {Record<string, any>} [values] */
  function coachWord(key, values = {}) {
    const t = S.coach.words[key];
    if (typeof t !== 'string') throw new Error(`data/coach.json words has no ${key}`);
    return t.replace(/\{([A-Za-z][A-Za-z0-9-]*)\}/g, (_m, k) => String(values[k] ?? `{${k}}`));
  }
  const esc = (/** @type {any} */ s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
  const num = (/** @type {any} */ v) => (typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 6 }) : String(v));
  const withUnit = (/** @type {any} */ v, /** @type {any} */ unit) => (unit ? word('value.withUnit', { value: num(v), unit }) : num(v));
  const signed = (/** @type {number} */ d) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${num(Math.abs(d))}`;
  const $ = (/** @type {string} */ sel, /** @type {ParentNode} */ root = document) => root.querySelector(sel);
  const getJSON = async (/** @type {string} */ url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };
  const sleep = (/** @type {number} */ ms) => new Promise((done) => setTimeout(done, ms));
  const wait = (/** @type {number} */ ms) => (S.fast ? Promise.resolve() : sleep(ms));

  /** What the dashboard says at a scenario, kept once asked. @param {string} query */
  async function facts(query) {
    if (!S.cache.has(query)) S.cache.set(query, getJSON(`${BASE}api/facts?${query}`));
    return S.cache.get(query);
  }

  // ---- what a name is, at a scenario
  /** @param {any} f @param {string} name */
  const nameOf = (f, name) => f?.names?.[name];
  /** A name as a learner reads it. @param {any} f @param {string} name */
  function labelOf(f, name) {
    const n = nameOf(f, name);
    if (!n) return name;
    return n.kind === 'stat' ? word('name.stat', { label: n.label, stat: n.stat }) : n.label;
  }
  const unitOf = (/** @type {any} */ f, /** @type {string} */ name) => nameOf(f, name)?.unit ?? null;
  const leverOf = (/** @type {any} */ f, /** @type {string} */ name) => f.levers.find((/** @type {any} */ l) => l.name === name);
  /** A lever's value as a person reads it: a decision's pick by its title. @param {any} l @param {any} v */
  function leverValue(l, v) {
    if (l?.candidates) return l.candidates.find((/** @type {any} */ c) => c.id === v)?.title ?? String(v);
    return withUnit(v, l?.unit);
  }
  const roleOf = (/** @type {string} */ role) => S.coach.roles[role] ?? { word: role, about: '' };

  // ---- icons: a label for each, so a reader of the screen knows it
  const PATHS = {
    check: 'M3 8.5l3.2 3.2L13 4.8', cross: 'M4 4l8 8M12 4l-8 8', up: 'M8 13V3M4 7l4-4 4 4', down: 'M8 3v10M4 9l4 4 4-4', same: 'M3 6h10M3 10h10',
    lock: 'M5 7V5a3 3 0 016 0v2M4 7h8v6H4z', arrow: 'M3 8h10M9 4l4 4-4 4', undo: 'M4 7h6a3 3 0 010 6H6M4 7l3-3M4 7l3 3', pin: 'M8 2l1.6 3.6L13.5 6l-2.9 2.6.8 3.9L8 10.6 4.6 12.5l.8-3.9L2.5 6l3.9-.4z',
    run: 'M4 3l9 5-9 5z', info: 'M8 14A6 6 0 108 2a6 6 0 000 12zM8 7.4v3.4M8 5.2v.1', warn: 'M8 3l6 10H2zM8 7v3M8 11.5v.2', spin: 'M8 2a6 6 0 106 6',
  };
  /** @param {keyof typeof PATHS} name @param {string} [label] */
  const icon = (name, label) => `<svg class="sc-i sc-i-${name}" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}><path d="${PATHS[name]}"/></svg>`;

  // ---- popups: open on hover and on focus; placed in the window by the page, so no panel clips them
  /** @param {string} trigger @param {string} body @param {string} [cls] */
  function popped(trigger, body, cls = '') {
    S.popId += 1;
    const id = `sc-pop-${S.popId}`;
    return `<span class="sc-has-pop">${trigger.replace('<button', `<button aria-describedby="${id}"`)}<span class="sc-pop ${cls}" role="tooltip" id="${id}">${body}</span></span>`;
  }
  /** What a name is, at a scenario: its label and value, as a chip with the popup that says it. @param {any} f @param {string} name @param {{ before?: any, after?: any }} [moved] */
  function nameChip(f, name, moved) {
    const n = nameOf(f, name);
    const trigger = `<button type="button" class="sc-chip sc-ref">${esc(labelOf(f, name))}</button>`;
    let body = '';
    if (!n) body = `<b>${esc(name)}</b><span>${esc(word('pop.unknown'))}</span>`;
    else if (n.kind === 'signal') body = `<b>${esc(n.label)}</b><span class="sc-stats">${['now', 'p95', 'mean', 'max'].map((k) => esc(word('pop.stat', { stat: k, value: withUnit(n.stats[k], n.unit) }))).join('')}</span>`;
    else body = `<b>${esc(labelOf(f, name))}</b><span>${esc(withUnit(n.value, n.unit))}</span>${n.about ? `<span class="sc-pop-about">${esc(n.about)}</span>` : ''}`;
    if (moved && moved.before !== undefined) body += `<span class="sc-pop-moved">${esc(word('pop.moved', { before: withUnit(moved.before, unitOf(f, name)), after: withUnit(moved.after, unitOf(f, name)) }))}</span>`;
    return popped(trigger, body);
  }
  /** Places a popup in the window, beside what opened it. @param {Element} host */
  function placePop(host) {
    const pop = /** @type {HTMLElement | null} */ (host.querySelector('.sc-pop'));
    if (!pop) return;
    const r = host.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    const left = Math.max(8, Math.min(r.left, innerWidth - w - 8));
    const below = r.bottom + 6;
    pop.style.left = `${left}px`;
    pop.style.top = `${below + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : below}px`;
  }

  // ---- the bar and the page's frame
  function frameHTML() {
    const sessions = S.sessions.map((/** @type {any} */ s) => `<option value="${esc(s.id)}"${s.id === S.session.id ? ' selected' : ''}>${esc(s.title)}</option>`).join('');
    const theme = (/** @type {string} */ id, /** @type {string} */ label) => `<button type="button" data-act="theme" data-theme-id="${id}" aria-pressed="${S.theme === id}">${esc(label)}</button>`;
    return `<header class="sc-top">
      <span class="sc-tag">${esc(word('bar.design'))}</span>
      <h1 class="sc-brand">${esc(word('bar.brand'))}</h1>
      <label class="sc-select-wrap"><span class="sc-sr">${esc(word('bar.session'))}</span><select id="sc-session" class="sc-select">${sessions}</select></label>
      <span class="sc-spacer"></span>
      <div class="sc-seg" role="group" aria-label="${esc(word('bar.theme'))}">${theme('dark', word('bar.dark'))}${theme('light', word('bar.light'))}</div>
    </header>
    <main class="sc-main">
      <section class="sc-stage" aria-label="${esc(word('stage.label'))}">
        <div class="sc-strip" id="sc-strip"></div>
        <iframe id="sc-frame" class="sc-frame" title="${esc(word('stage.frame'))}"></iframe>
      </section>
      <aside class="sc-panel" id="sc-panel" aria-label="${esc(word('panel.label'))}">
        <div id="sc-goal"></div>
        <div id="sc-ask-box"></div>
        <div id="sc-thread" class="sc-thread" aria-live="polite"></div>
        <div id="sc-history"></div>
        <div id="sc-evidence"></div>
      </aside>
    </main>`;
  }

  /** Shows a scenario in the dashboard's frame. @param {string} query @param {number} [n] the turn whose experiment it is */
  function showView(query, n = 0) {
    S.view = { query, n };
    const frame = /** @type {HTMLIFrameElement} */ ($('#sc-frame'));
    const q = new URLSearchParams(query);
    q.set('theme', S.theme);
    const src = `${S.config.dashboard}?${q}`;
    if (frame.getAttribute('data-src') !== src) {
      frame.setAttribute('data-src', src);
      frame.addEventListener('load', () => frame.setAttribute('data-loaded', src), { once: true });
      frame.src = src;
    }
    renderStrip();
  }
  function renderStrip() {
    const v = S.view, el = /** @type {HTMLElement} */ ($('#sc-strip'));
    const kind = v.query === S.scenario ? (v.query === S.session.baseline ? 'baseline' : 'working') : 'experiment';
    const kinds = { baseline: word('strip.baseline'), working: word('strip.working'), experiment: word('strip.experiment', { n: v.n }) };
    el.innerHTML = `<span class="sc-strip-kind sc-strip-${kind}">${esc(kinds[/** @type {'baseline' | 'working' | 'experiment'} */ (kind)])}</span>
      <span class="sc-strip-query" title="${esc(v.query)}">${esc(diffLine(v.query))}</span>
      ${kind === 'experiment' ? `<button type="button" class="sc-link" data-act="back">${icon('undo')}${esc(word('strip.back'))}</button>` : ''}`;
  }
  /** What a scenario sets apart from the session's baseline, in a line; the baseline itself when nothing differs. @param {string} query */
  function diffLine(query) {
    const base = new URLSearchParams(S.session.baseline), q = new URLSearchParams(query);
    const parts = [...q].filter(([k, v]) => base.get(k) !== v).map(([k, v]) => word('strip.set', { name: k, value: v }));
    return parts.length ? parts.join(word('sep.list')) : word('strip.asBaseline');
  }

  // ---- the goal
  function renderGoal() {
    const f = S.workingFacts, el = /** @type {HTMLElement} */ ($('#sc-goal'));
    if (!f) { el.innerHTML = ''; return; }
    const g = f.goal, target = S.session.goal.target, a = f.availability;
    const held = g.holds.map((/** @type {string} */ role) => {
      const items = f.levers.filter((/** @type {any} */ l) => l.role === role).map((/** @type {any} */ l) => `<li><span>${esc(l.label)}</span><b>${esc(leverValue(l, l.pick ?? l.value))}</b></li>`).join('');
      return `<div class="sc-hold"><h4>${esc(roleOf(role).word)}</h4><p>${esc(roleOf(role).about)}</p><ul>${items}</ul></div>`;
    }).join('');
    const holds = popped(`<button type="button" class="sc-chip sc-chip-hold">${icon('lock')}${esc(word('holds.chip'))}</button>`, `<p class="sc-pop-lead">${esc(word('holds.lead'))}</p>${held}<p class="sc-pop-rule">${esc(word('holds.rules'))}</p>`, 'sc-pop-wide');
    const avail = popped(`<button type="button" class="sc-plain">${esc(word('goal.availability', { value: withUnit(a.value, a.unit) }))}</button>`,
      `<b>${esc(a.label)}</b><span>${esc(word('goal.availabilityAbout', { objective: withUnit(f.objective.value, f.objective.unit), request: withUnit(f.requestAvailability.value, f.requestAvailability.unit) }))}</span>`);
    el.innerHTML = `<section class="sc-sec sc-goal" aria-labelledby="sc-goal-h">
      <div class="sc-goal-top"><h2 id="sc-goal-h" class="sc-goal-line"><span class="sc-goal-now">${esc(word('goal.now', { label: g.label, now: num(g.value), max: g.max }))}</span> <span class="sc-goal-target">${esc(word('goal.target', { target }))}</span></h2>${holds}</div>
      <div class="sc-meter" role="img" aria-label="${esc(word('goal.meter', { label: g.label, now: num(g.value), max: g.max, target }))}"><i class="sc-meter-fill" style="width:${Math.min(100, (g.value / g.max) * 100)}%"></i><i class="sc-meter-target" style="left:${Math.min(100, (target / g.max) * 100)}%"></i></div>
      <p class="sc-avail">${avail}</p>
    </section>`;
  }

  // ---- starters and the ask box
  /** Fills a starter's words from what the dashboard says now. @param {string} text */
  function fill(text) {
    const f = S.workingFacts;
    return text.replace(/\{([a-z][a-z0-9-]*)\}/g, (m, name) => {
      if (name === 'target') return String(S.session.goal.target);
      const pick = f.names[S.metric];
      if (name === 'metric') return pick ? labelOf(f, S.metric) : m;
      if (name === 'value') return pick ? withUnit(pick.value, pick.unit) : m;
      const n = f.names[name];
      return n && n.value !== undefined ? withUnit(n.value, n.unit) : m;
    });
  }
  const nextRec = () => S.session.turns[S.turns.length];
  const locked = () => S.state === 'sign-in' || S.state === 'limit';
  function renderAskBox() {
    const f = S.workingFacts, el = /** @type {HTMLElement} */ ($('#sc-ask-box'));
    if (!f) { el.innerHTML = ''; return; }
    const chips = S.coach.starters.map((/** @type {any} */ s) => `<button type="button" class="sc-chip sc-starter" data-act="starter" data-starter="${esc(s.id)}" aria-pressed="${S.starter === s.id}">${esc(fill(s.label))}</button>`).join('');
    const group = (/** @type {string} */ g, /** @type {string} */ label) => `<optgroup label="${esc(label)}">${f.metrics.filter((/** @type {any} */ m) => m.group === g).map((/** @type {any} */ m) => `<option value="${esc(m.name)}"${m.name === S.metric ? ' selected' : ''}>${esc(word('metric.option', { label: m.label, value: withUnit(m.value, m.unit) }))}</option>`).join('')}</optgroup>`;
    const picker = S.starter === 'explain' ? `<label class="sc-metric"><span>${esc(word('ask.metric'))}</span><select id="sc-metric" class="sc-select">${group('part', word('metric.parts'))}${group('kpi', word('metric.kpis'))}</select></label>` : '';
    const off = S.busy || locked() || !nextRec();
    el.innerHTML = `<section class="sc-sec sc-ask" aria-label="${esc(word('ask.label'))}">
      <div class="sc-chips" role="group" aria-label="${esc(word('ask.starters'))}">${chips}</div>${picker}
      <label class="sc-sr" for="sc-ask">${esc(word('ask.box'))}</label>
      <textarea id="sc-ask" class="sc-textarea" rows="3"${locked() ? ' disabled' : ''}>${esc(S.ask)}</textarea>
      <div class="sc-ask-row"><button type="button" class="sc-btn sc-btn-primary" data-act="ask"${off ? ' disabled' : ''}>${esc(word('ask.button'))}</button><span class="sc-note">${esc(S.note || (nextRec() || S.busy ? '' : word('ask.noMore')))}</span></div>
      <p class="sc-note">${esc(word('ask.prototype'))}</p>
    </section>`;
  }

  // ---- the thread: one turn after another
  function renderThread() {
    const el = /** @type {HTMLElement} */ ($('#sc-thread'));
    el.innerHTML = S.turns.map(turnHTML).join('') + stateHTML();
    if (S.flash) {
      const target = document.getElementById(S.flash);
      if (target) { target.classList.add('is-flash'); setTimeout(() => target.classList.remove('is-flash'), 2200); }
      S.flash = '';
    }
  }
  const isOpen = (/** @type {string} */ key, /** @type {boolean} */ def = false) => (S.toggled.has(key) ? S.toggled.get(key) : def);
  const detailsOpen = (/** @type {string} */ key, /** @type {boolean} */ def) => `data-key="${esc(key)}"${isOpen(key, def) ? ' open' : ''}`;

  /** @param {any} t */
  function turnHTML(t) {
    const inner = turnBody(t);
    if (!t.past) return inner;
    const r = t.rec.result, g = r ? word('turn.goalMoved', { label: S.workingFacts.goal.label, before: r.goal.before, after: r.goal.after }) : '';
    const v = t.rec.explanation ? verdictHTML(t.rec.explanation.verdict) : '';
    return `<details class="sc-past" ${detailsOpen(`past:${t.n}`, false)}><summary><span class="sc-past-n">${esc(word('turn.n', { n: t.n }))}</span><span class="sc-past-q">${esc(t.text)}</span><span class="sc-past-g">${esc(g)}</span>${v}</summary>${inner}</details>`;
  }
  /** @param {any} t */
  function turnBody(t) {
    const rec = t.rec, parts = [`<article class="sc-turn" id="turn-${t.n}">`, questionHTML(t.text, t)];
    parts.push(runsHTML(t, 'answer'));
    if (t.stage >= STAGE.answered) {
      parts.push(answerHTML(t));
      if (rec.answer.proposal) parts.push(proposalHTML(t));
    }
    if (t.stage >= STAGE.checking) parts.push(checksHTML(t));
    if (t.stage >= STAGE.resulted) { parts.push(resultHTML(t)); parts.push(turnActionsHTML(t)); }
    if (t.stage >= STAGE.explaining) parts.push(runsHTML(t, 'explain'));
    if (t.stage >= STAGE.explained) parts.push(explanationHTML(t));
    parts.push('</article>');
    return parts.join('');
  }
  /** @param {string} text @param {any} [t] */
  function questionHTML(text, t) {
    const note = t && t.rec.ask !== text ? `<p class="sc-note">${esc(word('turn.recordedAsk', { ask: t.rec.ask }))}</p>` : '';
    const follow = t && t.followed ? `<p class="sc-note">${esc(word('turn.followed'))}</p>` : '';
    return `<div class="sc-q"><span class="sc-q-who">${esc(word('turn.you'))}</span><p>${esc(text)}</p>${note}${follow}</div>`;
  }

  // the runs: the agent loop made visible
  /** @param {any} t @param {'answer' | 'explain'} station */
  function runsHTML(t, station) {
    const r = t.runs[station];
    if (!r.started) return '';
    const calls = t.rec.calls.filter((/** @type {any} */ c) => c.station === station);
    const shown = calls.slice(0, r.shown), sent = calls.filter((/** @type {any} */ c) => c.findings.length).length;
    const rows = shown.map((/** @type {any} */ c) => rowHTML(c, false)).join('') + (r.running && r.shown < calls.length ? rowHTML(calls[r.shown], true) : '');
    const stationWord = station === 'answer' ? word('station.answer') : word('station.explain');
    if (!r.done) return `<section class="sc-runs" aria-label="${esc(word('runs.label', { station: stationWord }))}"><ol class="sc-run-list">${rows}</ol></section>`;
    const count = calls.length === 1 ? word('runs.one') : word('runs.many', { n: calls.length });
    const back = sent ? word('runs.sentSome', { n: sent }) : word('runs.holds');
    return `<details class="sc-runs sc-runs-done" ${detailsOpen(`runs:${t.n}:${station}`, false)}><summary>${esc(word('runs.summary', { station: stationWord, runs: count, sent: back }))}</summary><ol class="sc-run-list">${rows}</ol></details>`;
  }
  /** @param {any} c @param {boolean} running */
  function rowHTML(c, running) {
    const stationWord = c.station === 'answer' ? word('station.answer') : word('station.explain');
    const head = word('runs.row', { station: stationWord, run: c.run.slice(0, 8), seconds: c.seconds, tin: num(c.tokens.in), tout: num(c.tokens.out) });
    const mark = running ? `<span class="sc-i-spin">${icon('spin', word('runs.running'))}</span>` : c.findings.length ? icon('warn', word('runs.sentBackIcon')) : icon('check', word('runs.holds'));
    const outcome = running ? '' : c.findings.length ? `<ul class="sc-run-findings">${c.findings.map((/** @type {string} */ x) => `<li>${esc(word('runs.sentBack', { finding: x }))}</li>`).join('')}</ul>` : `<span class="sc-run-ok">${esc(word('runs.holds'))}</span>`;
    const again = c.superseded && !running ? `<span class="sc-chip sc-chip-again">${esc(word('runs.again'))}</span>` : '';
    return `<li class="sc-run${c.superseded ? ' is-superseded' : ''}${running ? ' is-running' : ''}"><div class="sc-run-head">${mark}<span class="sc-run-text">${esc(head)}</span>${again}</div>${outcome}</li>`;
  }

  // the answer and the proposal
  /** @param {any} t */
  function answerHTML(t) {
    const a = t.rec.answer, f = t.facts;
    const chip = a.proposal ? `<span class="sc-state sc-state-proposed">${esc(word('chip.proposed'))}</span>` : '';
    return `<section class="sc-card sc-answer" id="answer-${t.n}"><header><h3>${esc(word('answer.title'))}</h3>${chip}</header>
      <div class="sc-part"><h4>${esc(word('answer.notice'))}</h4><p>${esc(a.notice.text)}</p><p class="sc-refs">${a.notice.refs.map((/** @type {string} */ r) => nameChip(f, r)).join('')}</p></div>
      <div class="sc-part"><h4>${esc(word('answer.try'))}</h4><p>${esc(a.try.text)}</p></div>
      <div class="sc-part"><h4>${esc(word('answer.watch'))}</h4><p>${esc(a.watch.text)}</p></div></section>`;
  }
  /** A role as a badge. @param {string} role */
  const roleBadge = (role) => `<span class="sc-role sc-role-${esc(role)}">${esc(roleOf(role).word)}</span>`;
  /** The changes of a proposal as rows, from the levers at its scenario. @param {any} f @param {any[]} changes */
  function changeRows(f, changes) {
    return changes.map((ch) => {
      const l = leverOf(f, ch.lever);
      return { lever: ch.lever, label: l?.label ?? ch.lever, role: l?.role ?? 'control', from: leverValue(l, l?.pick ?? l?.value), to: leverValue(l, ch.to) };
    });
  }
  /** @param {any} t */
  function proposalHTML(t) {
    const p = t.rec.answer.proposal, f = t.facts, ran = t.stage >= STAGE.checking;
    const rows = changeRows(f, p.changes).map((c) => `<li class="sc-change" data-change="${esc(c.lever)}">${roleBadge(c.role)}<span class="sc-change-text">${esc(word('change.row', { label: c.label, from: c.from, to: c.to }))}</span></li>`).join('');
    const dir = (/** @type {string} */ d) => (d === 'up' ? { g: word('dir.up'), l: word('dir.upLabel') } : d === 'down' ? { g: word('dir.down'), l: word('dir.downLabel') } : { g: word('dir.same'), l: word('dir.sameLabel') });
    const evidence = p.evidence.map((/** @type {any} */ e) => `<li><b>${esc(labelOf(f, e.name))}</b><span class="sc-val">${esc(withUnit(e.value, unitOf(f, e.name)))}</span><p>${esc(e.why)}</p></li>`).join('');
    const expected = p.expected.map((/** @type {any} */ e) => `<li><span class="sc-dir" role="img" aria-label="${esc(dir(e.direction).l)}">${esc(dir(e.direction).g)}</span><div><b>${esc(labelOf(f, e.name))}</b><p>${esc(e.why)}</p></div></li>`).join('');
    const success = p.success.map((/** @type {any} */ s) => `<li><code>${esc(s.holds)}</code><p>${esc(s.words)}</p></li>`).join('');
    const assumes = p.assumptions.length ? `<h4>${esc(word('proposal.assumptions'))}</h4><ul class="sc-plain-list">${p.assumptions.map((/** @type {string} */ x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
    const expect = ran ? '' : `<label class="sc-expect"><span>${esc(word('proposal.expect'))}</span><input id="sc-expect" class="sc-input" type="text" maxlength="200" placeholder="${esc(word('proposal.expectHint'))}" value="${esc(t.expect)}"></label>`;
    const off = ran || S.busy || t.past ? ' disabled' : '';
    return `<section class="sc-card sc-proposal" id="proposal-${t.n}"><header><h3>${esc(word('proposal.title'))}</h3></header>
      <p class="sc-hyp"><span class="sc-label">${esc(word('proposal.hypothesis'))}</span>${esc(p.hypothesis)}</p>
      <h4>${esc(word('proposal.changes'))}</h4><ul class="sc-changes">${rows}</ul>
      <h4>${esc(word('proposal.expected'))}</h4><ul class="sc-expected">${expected}</ul>
      <h4>${esc(word('proposal.success'))}</h4><ul class="sc-success">${success}</ul>
      <details class="sc-why" ${detailsOpen(`why:${t.n}`, false)}><summary>${esc(word('proposal.why'))}</summary><h4>${esc(word('proposal.evidence'))}</h4><ul class="sc-evidence-list">${evidence}</ul>${assumes}</details>
      ${expect}
      <div class="sc-actions"><button type="button" class="sc-btn sc-btn-primary" data-act="run" data-turn="${t.n}"${off}>${icon('run')}${esc(word('action.run'))}</button><button type="button" class="sc-btn" data-act="why" data-turn="${t.n}">${esc(word('action.why'))}</button><button type="button" class="sc-btn" data-act="show" data-turn="${t.n}">${esc(word('action.show'))}</button></div></section>`;
  }

  // running the experiment, and what came of it
  /** @param {any} t */
  function checksHTML(t) {
    const lines = [word('exp.check'), word('exp.run')];
    const items = lines.map((x, i) => {
      const state = t.check > i + 1 || (t.check === 3) ? 'done' : t.check === i + 1 ? 'run' : 'wait';
      if (state === 'wait') return '';
      return `<li class="is-${state}">${state === 'run' ? `<span class="sc-i-spin">${icon('spin', word('runs.running'))}</span>` : icon('check', word('exp.done'))}<span>${esc(x)}</span></li>`;
    }).join('');
    return `<ul class="sc-checks" aria-label="${esc(word('exp.label'))}">${items}</ul>`;
  }
  /** The values an experiment moved most: the goal's parts first, then up to eight more by how far they went. @param {any} r @param {string[]} parts @param {string} goal */
  function movedMost(r, parts, goal) {
    const byName = new Map(r.values.map((/** @type {any} */ v) => [v.name, v]));
    const first = parts.filter((p) => byName.has(p)).map((p) => byName.get(p));
    const rest = r.values.filter((/** @type {any} */ v) => v.name !== goal && !parts.includes(v.name) && v.delta !== null).sort((/** @type {any} */ a, /** @type {any} */ b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 8);
    return [...first, ...rest];
  }
  /** @param {any} v */
  const movedRow = (v) => `<li><span class="sc-moved-label">${esc(v.label)}</span><span class="sc-moved-val">${esc(word('value.change', { before: withUnit(v.before, v.unit), after: withUnit(v.after, v.unit), delta: v.delta === null ? word('value.new') : signed(v.delta) }))}</span></li>`;
  /** @param {any} t */
  function resultHTML(t) {
    const r = t.rec.result, f = t.facts, g = r.goal, parts = f.goal.parts.map((/** @type {any} */ p) => p.name);
    const crit = r.success.map((/** @type {any} */ s) => `<li class="${s.met ? 'is-met' : 'is-not'}">${icon(s.met ? 'check' : 'cross', s.met ? word('result.met') : word('result.notMet'))}<div><p>${esc(s.words)}</p><code>${esc(s.holds)}</code><span class="sc-named">${Object.entries(s.named).map(([n, v]) => esc(word('result.named', { label: labelOf(f, n), value: withUnit(v, unitOf(f, n)) }))).join(esc(word('sep.list')))}</span></div></li>`).join('');
    const dirGlyph = (/** @type {string} */ d) => (d === 'up' ? word('dir.up') : d === 'down' ? word('dir.down') : word('dir.same'));
    const exp = r.expected.map((/** @type {any} */ e) => `<li class="${e.held ? 'is-met' : 'is-not'}">${icon(e.held ? 'check' : 'cross', e.held ? word('result.held') : word('result.notHeld'))}<div><b>${esc(word('result.expectedLine', { label: labelOf(f, e.name), dir: dirGlyph(e.direction) }))}</b><span>${esc(word('value.range', { before: withUnit(e.before, unitOf(f, e.name)), after: withUnit(e.after, unitOf(f, e.name)) }))}</span></div></li>`).join('');
    const top = movedMost(r, parts, g.name);
    const followed = r.decisions.map((/** @type {any} */ d) => `<li>${esc(word('result.followed', { label: d.label, before: d.before, after: d.after }))}</li>`).join('');
    const sig = (/** @type {any} */ s) => `<tr><th scope="row">${esc(s.label)}</th>${['now', 'p95', 'mean', 'max'].map((k) => `<td>${esc(word('value.range', { before: num(s.before?.[k] ?? 0), after: num(s.after?.[k] ?? 0) }))}</td>`).join('')}</tr>`;
    const all = `<details class="sc-all" ${detailsOpen(`all:${t.n}`, false)}><summary>${esc(word('result.all', { values: r.values.length, signals: r.signals.length }))}</summary>
      <ul class="sc-moved">${r.values.map(movedRow).join('')}</ul>
      ${r.signals.length ? `<div class="sc-table-wrap"><table class="sc-table"><thead><tr><th scope="col">${esc(word('result.signals'))}</th>${['now', 'p95', 'mean', 'max'].map((k) => `<th scope="col">${esc(k)}</th>`).join('')}</tr></thead><tbody>${r.signals.map(sig).join('')}</tbody></table></div>` : ''}</details>`;
    const attribution = r.attribution ? attributionHTML(r, f, parts, g.name) : '';
    const notes = r.findings.length ? `<ul class="sc-notes">${r.findings.map((/** @type {string} */ x) => `<li>${icon('info', word('result.note'))}${esc(x)}</li>`).join('')}</ul>` : '';
    const expectedBy = t.expect ? `<p class="sc-expected-by"><span class="sc-label">${esc(word('result.youExpected'))}</span>${esc(t.expect)}</p>` : '';
    return `<section class="sc-card sc-result" id="result-${t.n}"><header><h3>${esc(word('result.title'))}</h3><span class="sc-state sc-state-evaluated">${esc(word('chip.evaluated'))}</span></header>
      <p class="sc-goal-move"><b>${esc(word('result.goal', { label: f.goal.label, before: g.before, after: g.after }))}</b> <span>${esc(word('result.target', { target: g.target }))}</span> <span class="sc-badge ${g.reached ? 'is-good' : 'is-poor'}">${esc(g.reached ? word('result.reached') : word('result.notReached'))}</span></p>
      ${expectedBy}
      <h4>${esc(word('result.criteria'))}</h4><ul class="sc-checklist">${crit}</ul>
      <h4>${esc(word('result.effects'))}</h4><ul class="sc-checklist">${exp}</ul>
      <h4>${esc(word('result.moved'))}</h4><ul class="sc-moved">${top.map(movedRow).join('')}</ul>
      ${followed ? `<ul class="sc-followed">${followed}</ul>` : ''}
      ${attribution}${notes}${all}</section>`;
  }
  /** What each change did alone, beside what they did together. @param {any} r @param {any} f @param {string[]} parts @param {string} goal */
  function attributionHTML(r, f, parts, goal) {
    const names = [goal, ...parts, ...r.values.filter((/** @type {any} */ v) => v.name !== goal && !parts.includes(v.name)).sort((/** @type {any} */ a, /** @type {any} */ b) => Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0)).slice(0, 4).map((/** @type {any} */ v) => v.name)].filter((n, i, all) => all.indexOf(n) === i && r.values.some((/** @type {any} */ v) => v.name === n));
    const heads = r.attribution.map((/** @type {any} */ a) => `<th scope="col">${esc(word('result.alone', { label: leverOf(f, a.lever)?.label ?? a.lever }))}</th>`).join('');
    const rows = names.map((n) => {
      const v = r.values.find((/** @type {any} */ x) => x.name === n);
      return `<tr><th scope="row">${esc(v.label)}</th>${r.attribution.map((/** @type {any} */ a) => `<td>${esc(signed(a.moved[n] ?? 0))}</td>`).join('')}<td class="sc-together">${esc(signed(v.delta ?? 0))}</td></tr>`;
    }).join('');
    return `<h4>${esc(word('result.attribution'))}</h4><div class="sc-table-wrap"><table class="sc-table"><thead><tr><th scope="col">${esc(word('result.value'))}</th>${heads}<th scope="col">${esc(word('result.together'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  /** @param {any} t */
  function turnActionsHTML(t) {
    const pressed = t.kept;
    const off = S.busy || t.past ? ' disabled' : '';
    const explain = t.stage === STAGE.resulted && !S.autoExplain ? `<button type="button" class="sc-btn sc-btn-primary" data-act="explain" data-turn="${t.n}"${S.busy ? ' disabled' : ''}>${esc(word('action.explain'))}</button>` : '';
    return `<div class="sc-actions sc-turn-actions">${explain}<button type="button" class="sc-btn" data-act="keep" data-turn="${t.n}" aria-pressed="${pressed}"${off}>${icon(pressed ? 'check' : 'pin')}${esc(pressed ? word('action.kept') : word('action.keep'))}</button><button type="button" class="sc-btn" data-act="restore"${off}>${icon('undo')}${esc(word('action.restore'))}</button></div>`;
  }
  const verdictTone = (/** @type {string} */ v) => (v === 'helped' ? 'good' : v === 'hurt' || v === 'no-change' ? 'poor' : 'fair');
  const verdictHTML = (/** @type {string} */ v) => `<span class="sc-badge is-${verdictTone(v)}">${esc(({ helped: word('verdict.helped'), mixed: word('verdict.mixed'), 'no-change': word('verdict.noChange'), hurt: word('verdict.hurt') })[/** @type {'helped'} */ (v)] ?? v)}</span>`;
  /** @param {any} t */
  function explanationHTML(t) {
    const e = t.rec.explanation, f = t.facts, r = t.rec.result, after = t.afterFacts ?? f;
    const moved = e.moved.map((/** @type {any} */ m) => `<li><div class="sc-moved-head"><b>${esc(labelOf(after, m.name))}</b><span class="sc-moved-val">${esc(word('value.range', { before: withUnit(m.before, unitOf(after, m.name)), after: withUnit(m.after, unitOf(after, m.name)) }))}</span></div><p>${esc(m.why)}</p>${m.drivers ? `<p class="sc-drivers"><span class="sc-label">${esc(word('explanation.drivers'))}</span>${m.drivers.map((/** @type {string} */ d) => `<span class="sc-chip">${esc(leverOf(f, d)?.label ?? d)}</span>`).join('')}</p>` : ''}</li>`).join('');
    const unchanged = e.unchanged.map((/** @type {any} */ u) => `<li><b>${esc(labelOf(after, u.name))}</b><p>${esc(u.why)}</p></li>`).join('');
    const hasNext = S.session.turns[t.n];
    const next = `<div class="sc-next"><h4>${esc(word('explanation.next'))}</h4><p class="sc-next-q">${esc(e.next.question)}</p><p>${esc(e.next.why)}</p>
      <button type="button" class="sc-btn" data-act="askNext" data-turn="${t.n}"${S.busy || t.past ? ' disabled' : ''}>${icon('arrow')}${esc(word('action.askNext'))}</button>${hasNext || !t.noNext ? '' : `<span class="sc-note">${esc(word('ask.notRecorded'))}</span>`}</div>`;
    void r;
    return `<section class="sc-card sc-explanation" id="explanation-${t.n}"><header><h3>${esc(word('explanation.title'))}</h3><span class="sc-state sc-state-explained">${esc(word('chip.explained'))}</span>${verdictHTML(e.verdict)}</header>
      <p class="sc-lesson">${esc(e.lesson)}</p>
      <h4>${esc(word('explanation.moved'))}</h4><ul class="sc-explained">${moved}</ul>
      ${unchanged ? `<h4>${esc(word('explanation.unchanged'))}</h4><ul class="sc-explained">${unchanged}</ul>` : ''}${next}</section>`;
  }

  // the states a page draws on demand
  function stateHTML() {
    const d = S.stateData;
    if (!S.state || !d) return '';
    const q = d.turn ? questionHTML(d.turn.ask) : '';
    /** @type {Record<string, () => string>} */
    const bodies = {
      unavailable: () => `<div class="sc-banner is-poor" role="alert">${icon('warn', word('icon.warn'))}<p>${esc(word('state.unavailable'))}</p></div>`,
      'sign-in': () => `<div class="sc-banner is-fair" role="alert">${icon('lock', word('icon.lock'))}<p>${esc(word('state.signIn'))}</p></div>`,
      limit: () => `<div class="sc-banner is-fair" role="alert">${icon('info', word('icon.note'))}<p>${esc(word('state.limit', { n: word('state.limitCount'), time: d.time }))}</p></div>`,
      stalled: () => `<section class="sc-runs"><ol class="sc-run-list">${d.calls.map((/** @type {any} */ c) => rowHTML(c, false)).join('')}</ol></section><div class="sc-banner is-poor" role="alert">${icon('warn', word('icon.warn'))}<div><p>${esc(word('state.stalled'))}</p><p class="sc-stopped">${esc(coachWord('stoppedAt', { station: word('station.answer'), why: coachWord('stoppedStalled') }))}</p></div></div>`,
      refused: () => refusedHTML(d),
    };
    return `<article class="sc-turn sc-turn-state" data-state="${esc(S.state)}">${q}${bodies[S.state]?.() ?? ''}</article>`;
  }
  /** @param {any} d */
  function refusedHTML(d) {
    const f = S.workingFacts;
    const rows = changeRows(f, d.validation.changes).map((c) => `<li class="sc-change">${roleBadge(c.role)}<span class="sc-change-text">${esc(word('change.row', { label: c.label, from: c.from, to: c.to }))}</span></li>`).join('');
    return `<section class="sc-card sc-proposal"><header><h3>${esc(word('proposal.title'))}</h3><span class="sc-state sc-state-proposed">${esc(word('chip.proposed'))}</span></header><h4>${esc(word('proposal.changes'))}</h4><ul class="sc-changes">${rows}</ul></section>
      <div class="sc-banner is-poor" role="alert">${icon('cross', word('icon.refused'))}<div><p>${esc(coachWord('refused'))}</p><ul class="sc-run-findings">${d.validation.findings.map((/** @type {string} */ x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="sc-note">${esc(word('state.refusedNote'))}</p></div></div>`;
  }

  // ---- history and evidence
  function renderHistory() {
    const el = /** @type {HTMLElement} */ ($('#sc-history'));
    const done = S.turns.filter((/** @type {any} */ t) => t.stage >= STAGE.resulted);
    if (!S.workingFacts) { el.innerHTML = ''; return; }
    const items = done.map((/** @type {any} */ t) => {
      const r = t.rec.result, f = t.facts;
      const line = changeRows(f, r.changes.map((/** @type {any} */ c) => ({ lever: c.lever, to: c.to }))).map((c) => word('change.short', { label: c.label, from: c.from, to: c.to })).join(word('sep.list'));
      const reached = [word('chip.proposed'), word('chip.evaluated'), ...(t.stage >= STAGE.explained ? [word('chip.explained')] : [])];
      const cls = ['proposed', 'evaluated', 'explained'];
      return `<li><button type="button" class="sc-hist" data-act="hist" data-turn="${t.n}"><span class="sc-hist-n">${esc(word('turn.n', { n: t.n }))}</span><span class="sc-hist-line">${esc(line)}</span><span class="sc-hist-goal">${esc(word('turn.goalMoved', { label: f.goal.label, before: r.goal.before, after: r.goal.after }))}</span><span class="sc-hist-chips">${reached.map((c, i) => `<span class="sc-state sc-state-${cls[i]}">${esc(c)}</span>`).join('')}</span><span class="sc-badge ${t.kept ? 'is-good' : ''}">${esc(t.kept ? word('history.kept') : word('history.notKept'))}</span></button></li>`;
    }).join('');
    el.innerHTML = `<details class="sc-sec sc-disclosure" ${detailsOpen('history', done.length > 0)}><summary>${esc(word('history.title', { n: done.length }))}</summary>${items ? `<ul class="sc-history">${items}</ul>` : `<p class="sc-note">${esc(word('history.empty'))}</p>`}</details>`;
  }
  function renderEvidence() {
    const el = /** @type {HTMLElement} */ ($('#sc-evidence'));
    const s = S.session, rows = s.turns.flatMap((/** @type {any} */ t) => t.calls.map((/** @type {any} */ c) => ({ n: t.n, ...c })));
    const secs = rows.reduce((/** @type {number} */ a, /** @type {any} */ c) => a + c.seconds, 0), tokens = rows.reduce((/** @type {number} */ a, /** @type {any} */ c) => a + c.tokens.in + c.tokens.out, 0);
    const head = ['turn', 'station', 'run', 'model', 'seconds', 'in', 'out', 'findings', 'superseded'].map((k) => `<th scope="col">${esc(({ turn: word('evidence.turn'), station: word('evidence.station'), run: word('evidence.run'), model: word('evidence.model'), seconds: word('evidence.seconds'), in: word('evidence.in'), out: word('evidence.out'), findings: word('evidence.findings'), superseded: word('evidence.superseded') })[/** @type {'turn'} */ (k)])}</th>`).join('');
    const body = rows.map((/** @type {any} */ c) => `<tr><td>${c.n}</td><td>${esc(c.station === 'answer' ? word('station.answer') : word('station.explain'))}</td><td class="sc-mono">${esc(c.run)}</td><td>${esc(c.model)}</td><td>${c.seconds}</td><td>${num(c.tokens.in)}</td><td>${num(c.tokens.out)}</td><td>${c.findings.length}</td><td>${c.superseded ? esc(word('evidence.yes')) : ''}</td></tr>`).join('');
    const recorded = s.provenance === 'live' ? word('evidence.recorded', { estate: s.estate }) : word('evidence.offline');
    el.innerHTML = `<details class="sc-sec sc-disclosure" ${detailsOpen('evidence', false)}><summary>${esc(word('evidence.title', { n: rows.length }))}</summary>
      <div class="sc-table-wrap"><table class="sc-table sc-table-evidence"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>
      <p class="sc-totals">${esc(word('evidence.totals', { runs: rows.length, seconds: num(Math.round(secs * 10) / 10), tokens: num(tokens) }))}</p><p class="sc-note">${esc(recorded)}</p></details>`;
  }

  // ---- drawing, and where the panel is scrolled to
  function render() { renderThread(); renderHistory(); renderStrip(); }
  function renderAll() { renderGoal(); renderAskBox(); render(); renderEvidence(); }
  /** Brings what has just appeared to the top of the panel. @param {string} id */
  function reveal(id) {
    const panel = /** @type {HTMLElement} */ ($('#sc-panel')), el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop - 8;
    if (matchMedia('(max-width: 899px)').matches) el.scrollIntoView({ block: 'nearest' });
    else panel.scrollTo({ top, behavior: S.fast || reduced ? 'auto' : 'smooth' });
  }

  // ---- playing a turn
  const blankRuns = () => ({ started: false, shown: 0, running: false, done: false });
  /** @param {any} t @param {'answer' | 'explain'} station */
  async function playRuns(t, station) {
    const calls = t.rec.calls.filter((/** @type {any} */ c) => c.station === station), r = t.runs[station];
    r.started = true;
    for (let i = 0; i < calls.length; i += 1) {
      r.running = true; renderThread(); await wait(RUN_MS);
      r.running = false; r.shown = i + 1; renderThread(); await wait(RUN_MS);
    }
    r.done = true; renderThread();
  }
  /** @param {any} rec @param {string} text @param {boolean} past */
  async function makeTurn(rec, text, past) {
    const t = { n: rec.n, rec, text, past, stage: STAGE.asked, runs: { answer: blankRuns(), explain: blankRuns() }, check: 0, expect: '', kept: false, followed: false, facts: await facts(rec.scenario), afterFacts: null };
    return t;
  }
  /** Plays a recorded turn as far as a step says. @param {number} idx @param {string} upTo */
  async function playTurn(idx, upTo) {
    const rec = S.session.turns[idx];
    const t = await makeTurn(rec, S.ask || rec.ask, false);
    if (rec.scenario !== S.scenario) { t.followed = true; S.scenario = rec.scenario; S.workingFacts = t.facts; renderGoal(); }
    showView(S.scenario);
    S.ask = ''; S.note = ''; S.busy = true; S.turns.push(t);
    renderAskBox(); render();
    reveal(`turn-${t.n}`);
    await playRuns(t, 'answer');
    if (upTo === 'runs') { S.busy = false; renderAskBox(); render(); return; }
    t.stage = STAGE.answered; render(); reveal(`answer-${t.n}`);
    if (upTo === 'answer' || !rec.answer.proposal) return finishTurn(t, !rec.answer.proposal);
    await playExperiment(t, upTo);
  }
  /** @param {any} t @param {boolean} over */
  function finishTurn(t, over) {
    S.busy = false;
    if (over) S.ask = nextRec()?.ask ?? '';
    renderAskBox(); renderHistory(); render();
  }
  /** @param {any} t @param {string} [upTo] */
  async function playExperiment(t, upTo = 'explained') {
    const r = t.rec.result;
    S.busy = true; t.stage = STAGE.checking; t.check = 1; renderAskBox(); render(); reveal(`proposal-${t.n}`);
    await wait(700); t.check = 2; render();
    await wait(700); t.check = 3;
    t.afterFacts = await facts(r.experiment);
    t.stage = STAGE.resulted;
    t.kept = Boolean(t.rec.keep);
    if (t.kept) { S.scenario = r.experiment; S.workingFacts = t.afterFacts; renderGoal(); }
    showView(r.experiment, t.n);
    renderHistory(); render(); reveal(`result-${t.n}`);
    if (upTo === 'result' || !S.autoExplain) { S.busy = false; renderAskBox(); render(); return; }
    await playExplain(t);
  }
  /** @param {any} t */
  async function playExplain(t) {
    S.busy = true; t.stage = STAGE.explaining; renderAskBox(); render();
    await playRuns(t, 'explain');
    t.stage = STAGE.explained; S.busy = false; S.ask = nextRec()?.ask ?? '';
    renderAskBox(); renderHistory(); render(); reveal(`explanation-${t.n}`);
  }
  /** A turn already played, as recorded: what the earlier turns of a session were when the page starts at a later one. @param {number} idx */
  async function pastTurn(idx) {
    const rec = S.session.turns[idx], t = await makeTurn(rec, rec.ask, true);
    for (const st of ['answer', 'explain']) Object.assign(t.runs[st], { started: true, shown: rec.calls.filter((/** @type {any} */ c) => c.station === st).length, done: true });
    t.stage = rec.explanation ? STAGE.explained : STAGE.answered;
    if (rec.result) { t.check = 3; t.afterFacts = await facts(rec.result.experiment); t.kept = Boolean(rec.keep); }
    return t;
  }

  // ---- what a person does
  /** @param {string} id */
  function starter(id) {
    S.starter = id;
    const s = S.coach.starters.find((/** @type {any} */ x) => x.id === id);
    if (id === 'explain' && !S.metric) S.metric = nextRec()?.metric ?? S.workingFacts.metrics.find((/** @type {any} */ m) => m.group === 'kpi').name;
    S.ask = fill(s.ask);
    renderAskBox();
    /** @type {HTMLElement | null} */ (document.getElementById('sc-ask'))?.focus();
  }
  async function askClick() {
    if (S.busy || !nextRec()) return;
    const text = /** @type {HTMLTextAreaElement | null} */ (document.getElementById('sc-ask'))?.value ?? S.ask;
    S.ask = text.trim() ? text : '';
    await playTurn(S.turns.length, 'answer');
  }
  /** @param {any} t */
  async function askNext(t) {
    if (S.busy) return;
    if (!nextRec()) { t.noNext = true; S.note = word('ask.notRecorded'); renderAskBox(); render(); return; }
    S.ask = t.rec.explanation.next.question;
    await askClick();
  }
  /** @param {any} t */
  async function keepClick(t) {
    t.kept = !t.kept;
    S.scenario = t.kept ? t.rec.result.experiment : t.rec.scenario;
    S.workingFacts = await facts(S.scenario);
    showView(S.scenario, t.n);
    renderGoal(); renderAskBox(); renderHistory(); render();
  }
  async function restore() {
    for (const t of S.turns) t.kept = false;
    S.scenario = S.session.baseline;
    S.workingFacts = await facts(S.scenario);
    showView(S.scenario);
    renderGoal(); renderAskBox(); renderHistory(); render();
  }
  function setTheme(/** @type {string} */ id) {
    S.theme = id;
    document.documentElement.setAttribute('data-theme', id);
    document.querySelectorAll('[data-act="theme"]').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-theme-id') === id)));
    const u = new URL(location.href); u.searchParams.set('theme', id); history.replaceState(null, '', u);
    showView(S.view.query, S.view.n);
  }
  /** @param {Event} e */
  async function onClick(e) {
    const b = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('[data-act]'));
    if (!b || /** @type {HTMLButtonElement} */ (b).disabled) return;
    const act = b.getAttribute('data-act'), n = Number(b.getAttribute('data-turn')), t = S.turns.find((/** @type {any} */ x) => x.n === n);
    if (act === 'theme') setTheme(/** @type {string} */ (b.getAttribute('data-theme-id')));
    else if (act === 'starter') starter(/** @type {string} */ (b.getAttribute('data-starter')));
    else if (act === 'ask') await askClick();
    else if (act === 'askNext' && t) await askNext(t);
    else if (act === 'run' && t) await playExperiment(t);
    else if (act === 'explain' && t) await playExplain(t);
    else if (act === 'why' && t) { S.toggled.set(`why:${t.n}`, true); render(); reveal(`proposal-${t.n}`); }
    else if (act === 'show' && t) { S.flash = `proposal-${t.n}`; render(); document.querySelectorAll(`#proposal-${t.n} .sc-change`).forEach((c) => { c.classList.add('is-flash'); setTimeout(() => c.classList.remove('is-flash'), 2200); }); }
    else if (act === 'keep' && t) await keepClick(t);
    else if (act === 'restore') await restore();
    else if (act === 'hist' && t) { showView(t.rec.result.experiment, t.n); }
    else if (act === 'back') showView(S.scenario);
  }
  /** @param {Event} e */
  function onInput(e) {
    const el = /** @type {HTMLInputElement} */ (e.target);
    if (el.id === 'sc-ask') S.ask = el.value;
    else if (el.id === 'sc-expect') { const t = S.turns[S.turns.length - 1]; if (t) t.expect = el.value; }
  }
  /** @param {Event} e */
  function onChange(e) {
    const el = /** @type {HTMLSelectElement} */ (e.target);
    if (el.id === 'sc-session') { const u = new URL(location.href); u.search = ''; u.searchParams.set('session', el.value); if (S.theme === 'light') u.searchParams.set('theme', 'light'); location.href = u.href; }
    else if (el.id === 'sc-metric') { S.metric = el.value; starter('explain'); }
  }

  // ---- start
  async function init() {
    const [coach, panel, sessions, config] = await Promise.all([getJSON(`${BASE}data/coach.json`), getJSON(`${BASE}data/panel.json`), getJSON(`${BASE}api/sessions`), getJSON(`${BASE}api/config`)]);
    S.coach = coach; S.words = panel.words; S.sessions = sessions; S.config = config;
    document.documentElement.setAttribute('data-theme', S.theme);
    document.title = word('title');
    const id = params.get('session') ?? 'reach-90';
    S.session = await getJSON(`${BASE}data/sessions/${S.sessions.some((/** @type {any} */ s) => s.id === id) ? id : 'reach-90'}.json`);
    const app = /** @type {HTMLElement} */ ($('#sc-app'));
    app.innerHTML = frameHTML();
    app.addEventListener('click', onClick);
    app.addEventListener('input', onInput);
    app.addEventListener('change', onChange);
    app.addEventListener('toggle', (e) => { const d = /** @type {HTMLDetailsElement} */ (e.target); if (d.dataset?.key) S.toggled.set(d.dataset.key, d.open); }, true);
    document.addEventListener('mouseover', (e) => { const h = /** @type {Element} */ (e.target).closest?.('.sc-has-pop'); if (h) placePop(h); });
    document.addEventListener('focusin', (e) => { const h = /** @type {Element} */ (e.target).closest?.('.sc-has-pop'); if (h) placePop(h); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.activeElement instanceof HTMLElement && document.activeElement.closest('.sc-has-pop')) document.activeElement.blur(); });

    const total = S.session.turns.length;
    const start = Math.min(Math.max(Number(params.get('turn') ?? 1), 1), total);
    S.scenario = S.session.turns[start - 1].scenario;
    S.workingFacts = await facts(S.scenario);
    for (let i = 0; i < start - 1; i += 1) S.turns.push(await pastTurn(i));
    S.ask = S.session.turns[start - 1].ask;
    S.metric = S.session.turns[start - 1].metric ?? '';
    S.starter = S.metric ? 'explain' : '';
    showView(S.scenario);
    renderAll();
    if (S.state) await drawState();
    const step = params.get('step');
    if (step && step !== 'ask' && STEPS.includes(step) && !S.state) { S.fast = true; await playTurn(start - 1, step); S.fast = false; }
  }
  /** What a state on demand draws, from the session's own words and the evaluator's own validation. */
  async function drawState() {
    const turn = S.session.turns[0];
    /** @type {any} */
    const d = { turn };
    if (S.state === 'stalled') d.calls = S.session.turns.flatMap((/** @type {any} */ t) => t.calls).filter((/** @type {any} */ c) => c.station === 'answer' && c.findings.length).slice(0, 3);
    if (S.state === 'refused') d.validation = await getJSON(`${BASE}api/validate?scenario=${encodeURIComponent(S.session.baseline)}&lever=stores&to=900`);
    if (S.state === 'limit') d.time = new Date(Date.now() + 17 * 60000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    S.stateData = d;
    renderAskBox(); render();
  }
  init().catch((e) => { console.error(e); const app = $('#sc-app'); if (app) app.textContent = String(e.message ?? e); });
})();
