// PROTOTYPE ONLY (designs/sre-coach): a design never ships. The review page of the SRE Coach design, drawn from data: the recorded sessions
// (data/sessions), the coach's declaration (data/coach.json), the draft contracts (contracts/), what the dashboard says at the baseline (/api/facts) and
// every word of the page (data/panel.json). It holds no English word of its own: a word is looked up by its key, declared in data/panel.json
// (check.mjs holds that every key used is declared).
(() => {
  'use strict';
  const BASE = '/designs/sre-coach/';
  const params = new URLSearchParams(location.search);
  const CONTRACTS = ['coach', 'answer', 'proposal', 'result', 'explanation', 'session', 'panel'];
  /** @type {any} */
  const S = { words: {}, coach: null, sessions: [], schemas: {}, facts: null, theme: params.get('theme') === 'light' ? 'light' : 'dark' };

  /** @param {string} key @param {Record<string, any>} [values] */
  function word(key, values = {}) {
    const t = S.words[key];
    if (typeof t !== 'string') throw new Error(`data/panel.json has no ${key}`);
    return t.replace(/\{([A-Za-z][A-Za-z0-9.-]*)\}/g, (_m, k) => { if (!(k in values)) throw new Error(`${key} needs {${k}}`); return String(values[k]); });
  }
  const esc = (/** @type {any} */ s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
  const num = (/** @type {any} */ v) => (typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 6 }) : String(v));
  const withUnit = (/** @type {any} */ v, /** @type {any} */ unit) => (unit ? word('value.withUnit', { value: num(v), unit }) : num(v));
  const getJSON = async (/** @type {string} */ url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };
  const range = (/** @type {number[]} */ xs, /** @type {number} */ digits = 0) => { const lo = Math.min(...xs), hi = Math.max(...xs); const f = (/** @type {number} */ v) => num(Number(v.toFixed(digits))); return lo === hi ? f(lo) : word('review.range', { lo: f(lo), hi: f(hi) }); };
  const sec = (/** @type {string} */ id, /** @type {string} */ title, /** @type {string} */ body, /** @type {string} */ lead = '') => `<section class="rv-sec" id="${id}" aria-labelledby="${id}-h"><h2 id="${id}-h">${esc(title)}</h2>${lead ? `<p class="rv-lead">${esc(lead)}</p>` : ''}${body}</section>`;
  const pre = (/** @type {any} */ x) => `<pre class="rv-json"><code>${esc(JSON.stringify(x, null, 2))}</code></pre>`;
  const session = (/** @type {string} */ id) => S.sessions.find((/** @type {any} */ s) => s.id === id);
  const stationWord = (/** @type {string} */ s) => (s === 'answer' ? word('station.answer') : word('station.explain'));

  // ---- 1. the coach and its cycle
  const WHO = ['learner', 'model', 'evaluator'];
  /** The cycle: six steps in a ring, each labelled with who does it. */
  function cycleSVG() {
    const steps = [
      { label: word('review.cycle.understand'), who: 'learner' }, { label: word('review.cycle.propose'), who: 'model' }, { label: word('review.cycle.experiment'), who: 'evaluator' },
      { label: word('review.cycle.compare'), who: 'evaluator' }, { label: word('review.cycle.explain'), who: 'model' }, { label: word('review.cycle.again'), who: 'learner' },
    ];
    const whoWord = (/** @type {string} */ w) => (w === 'learner' ? word('review.who.learner') : w === 'model' ? word('review.who.model') : word('review.who.evaluator'));
    const cx = 320, cy = 230, rx = 230, ry = 160, hw = 70, hh = 24, gap = 9;
    const at = (/** @type {number} */ i) => { const a = ((-90 + i * 60) * Math.PI) / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; };
    const arrows = steps.map((_s, i) => {
      const [x1, y1] = at(i), [x2, y2] = at(i + 1), dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
      const t = Math.min(Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : Infinity, Math.abs(dy) > 1e-6 ? hh / Math.abs(dy) : Infinity) + gap / len;
      return `<path class="rv-arc" d="M${(x1 + dx * t).toFixed(1)} ${(y1 + dy * t).toFixed(1)} L${(x2 - dx * t).toFixed(1)} ${(y2 - dy * t).toFixed(1)}" marker-end="url(#rv-head)"/>`;
    }).join('');
    const nodes = steps.map((s, i) => {
      const [x, y] = at(i);
      return `<g class="rv-node rv-who-${s.who}" transform="translate(${(x - hw).toFixed(1)} ${(y - hh).toFixed(1)})"><rect width="${hw * 2}" height="${hh * 2}" rx="12"/><text x="${hw}" y="21" class="rv-node-step" text-anchor="middle">${esc(`${i + 1}. ${s.label}`)}</text><text x="${hw}" y="38" class="rv-node-who" text-anchor="middle">${esc(whoWord(s.who))}</text></g>`;
    }).join('');
    const legend = WHO.map((w, i) => `<g class="rv-who-${w}" transform="translate(${200 + i * 100} 446)"><rect width="14" height="14" rx="4" class="rv-key"/><text x="20" y="12" class="rv-legend">${esc(whoWord(w))}</text></g>`).join('');
    return `<svg class="rv-cycle" viewBox="0 0 640 472" role="img" aria-label="${esc(word('review.cycle.label'))}"><defs><marker id="rv-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1l8 4-8 4z" class="rv-head"/></marker></defs>${arrows}${nodes}<text x="${cx}" y="${cy - 4}" text-anchor="middle" class="rv-center">${esc(word('review.cycle.center'))}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" class="rv-center-sub">${esc(word('review.cycle.centerSub'))}</text>${legend}</svg>`;
  }
  function intro() {
    return `<section class="rv-sec rv-hero" id="coach" aria-labelledby="coach-h"><h1 id="coach-h">${esc(word('review.s1.title'))}</h1>
      <blockquote class="rv-quote"><p>${esc(word('review.s1.quote'))}</p><footer>${esc(word('review.s1.owner'))}</footer></blockquote>
      <div class="rv-hero-grid"><div><p class="rv-lead">${esc(word('review.s1.lead'))}</p><p>${esc(word('review.s1.how'))}</p></div><figure class="rv-figure">${cycleSVG()}<figcaption>${esc(word('review.cycle.caption'))}</figcaption></figure></div></section>`;
  }

  // ---- 2. try it
  /** @param {string} href @param {string} title @param {string} about */
  const card = (href, title, about) => `<a class="rv-card" href="${esc(href)}"><b>${esc(title)}</b><span>${esc(about)}</span></a>`;
  function tryIt() {
    const p = `${BASE}prototype.html`;
    const runs = [
      card(`${p}?session=reach-90`, word('review.try.reach1.title'), word('review.try.reach1.about')),
      card(`${p}?session=reach-90&turn=3&step=explained`, word('review.try.reach3.title'), word('review.try.reach3.about')),
      card(`${p}?session=reach-90&turn=4&step=explained`, word('review.try.reach4.title'), word('review.try.reach4.about')),
      card(`${p}?session=explain-metric`, word('review.try.metric.title'), word('review.try.metric.about')),
      card(`${p}?session=limits&step=explained`, word('review.try.limits.title'), word('review.try.limits.about')),
    ].join('');
    const states = [
      card(`${p}?state=unavailable`, word('review.try.unavailable.title'), word('review.try.unavailable.about')),
      card(`${p}?state=stalled`, word('review.try.stalled.title'), word('review.try.stalled.about')),
      card(`${p}?state=refused`, word('review.try.refused.title'), word('review.try.refused.about')),
      card(`${p}?state=sign-in`, word('review.try.signin.title'), word('review.try.signin.about')),
      card(`${p}?state=limit`, word('review.try.limit.title'), word('review.try.limit.about')),
    ].join('');
    return sec('try', word('review.s2.title'), `<div class="rv-cards">${runs}</div><h3>${esc(word('review.s2.states'))}</h3><div class="rv-cards">${states}</div>`, word('review.s2.lead'));
  }

  // ---- 3. three states
  function threeStates() {
    const one = (/** @type {string} */ cls, /** @type {string} */ chip, /** @type {string} */ who, /** @type {string} */ text) => `<article class="rv-state"><span class="sc-state sc-state-${cls}">${esc(chip)}</span><h3>${esc(who)}</h3><p>${esc(text)}</p></article>`;
    return sec('states', word('review.s3.title'), `<div class="rv-three">${one('proposed', word('chip.proposed'), word('review.s3.proposed.who'), word('review.s3.proposed.text'))}${one('evaluated', word('chip.evaluated'), word('review.s3.evaluated.who'), word('review.s3.evaluated.text'))}${one('explained', word('chip.explained'), word('review.s3.explained.who'), word('review.s3.explained.text'))}</div>`, word('review.s3.lead'));
  }

  // ---- 4. the levers and the goal
  function levers() {
    const f = S.facts, c = S.coach;
    const role = (/** @type {string} */ r) => c.roles[r] ?? { word: r, about: '' };
    const value = (/** @type {any} */ l) => (l.candidates ? (l.candidates.find((/** @type {any} */ x) => x.id === l.pick)?.title ?? l.pick) : withUnit(l.value, l.unit));
    const rows = f.levers.map((/** @type {any} */ l) => `<tr><th scope="row">${esc(l.label)}<code>${esc(l.name)}</code></th><td><span class="sc-role sc-role-${esc(l.role)}">${esc(role(l.role).word)}</span></td><td class="rv-num">${esc(value(l))}</td><td>${esc(l.permitted)}</td></tr>`).join('');
    const legend = `<dl class="rv-roles">${Object.keys(c.roles).map((r) => `<div><dt><span class="sc-role sc-role-${esc(r)}">${esc(role(r).word)}</span></dt><dd>${esc(role(r).about)}</dd></div>`).join('')}</dl>`;
    const table = `${legend}<div class="sc-table-wrap"><table class="sc-table rv-table"><thead><tr><th scope="col">${esc(word('review.levers.lever'))}</th><th scope="col">${esc(word('review.levers.role'))}</th><th scope="col">${esc(word('review.levers.now'))}</th><th scope="col">${esc(word('review.levers.takes'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    const g = f.goal, held = g.holds.map((/** @type {string} */ r) => role(r).word).join(word('sep.list'));
    const parts = g.parts.map((/** @type {any} */ p) => `<tr><th scope="row">${esc(p.label)}<code>${esc(p.name)}</code></th><td class="rv-num">${esc(withUnit(p.value, p.unit))}</td><td><code>${esc(p.formula ?? '')}</code></td></tr>`).join('');
    const goal = `<h3>${esc(word('review.goal.title'))}</h3>
      <dl class="rv-facts"><div><dt>${esc(word('review.goal.value'))}</dt><dd>${esc(word('review.goal.valueText', { label: g.label, now: num(g.value), max: g.max }))}</dd></div><div><dt>${esc(word('review.goal.target'))}</dt><dd>${esc(num(S.sessions[0].goal.target))}</dd></div><div><dt>${esc(word('review.goal.holds'))}</dt><dd>${esc(held)}</dd></div><div><dt>${esc(word('review.goal.formula'))}</dt><dd><code>${esc(g.formula ?? '')}</code></dd></div></dl>
      <div class="sc-table-wrap"><table class="sc-table rv-table"><thead><tr><th scope="col">${esc(word('review.goal.part'))}</th><th scope="col">${esc(word('review.levers.now'))}</th><th scope="col">${esc(word('review.goal.formula'))}</th></tr></thead><tbody>${parts}</tbody></table></div>`;
    return sec('levers', word('review.s4.title'), `${table}${goal}`, word('review.s4.lead', { scenario: S.sessions[0].baseline }));
  }

  // ---- 5. the contracts
  const firstSentence = (/** @type {string} */ t) => { const m = /^.*?\.(?:\s|$)/.exec(t); return (m ? m[0] : t).trim(); };
  function contracts() {
    const turn = (/** @type {string} */ id, /** @type {number} */ n) => session(id).turns[n - 1];
    const reach4 = turn('reach-90', 4), reach1 = turn('reach-90', 1), limits1 = turn('limits', 1);
    const { id, title, provenance, estate, baseline, goal } = session('reach-90');
    const { answer: _a, result: _r, explanation: _e, ...bare } = reach1;
    const examples = /** @type {Record<string, [string, any][]>} */ ({
      coach: [[word('review.ex.coach'), { goals: S.coach.goals, starters: S.coach.starters, levers: S.coach.levers }]],
      answer: [[word('review.ex.answer'), reach4.answer]],
      proposal: [[word('review.ex.proposal'), reach4.answer.proposal]],
      result: [[word('review.ex.result'), reach1.result], [word('review.ex.resultAttribution'), limits1.result]],
      explanation: [[word('review.ex.explanation'), reach4.explanation]],
      session: [[word('review.ex.session'), { id, title, provenance, estate, baseline, goal, turns: [{ ...bare, calls: bare.calls.slice(0, 2) }] }]],
      panel: [[word('review.ex.panel'), { words: Object.fromEntries(Object.entries(S.words).slice(0, 12)) }]],
    });
    const cards = CONTRACTS.map((n) => {
      const s = S.schemas[n];
      const ex = examples[n].map(([what, data]) => `<details class="rv-ex"><summary>${esc(word('review.contract.example', { what }))}</summary>${pre(data)}</details>`).join('');
      return `<article class="rv-contract"><h3>${esc(s.title)}</h3><p>${esc(firstSentence(s.description))}</p><p class="rv-file">${esc(word('review.contract.file'))} <code>${esc(`designs/sre-coach/contracts/${n}.draft.schema.json`)}</code></p>${ex}</article>`;
    }).join('');
    return sec('contracts', word('review.s5.title'), `<div class="rv-contracts">${cards}</div>`, word('review.s5.lead'));
  }

  // ---- 6. the live runs
  /** The harness's own sentences, as patterns: each template of data/coach.json words with its placeholders open. @param {string[]} keys */
  const patternsOf = (keys) => keys.map((k) => new RegExp(`^${String(S.coach.words[k]).replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{[A-Za-z-]+\}/g, '[\\s\\S]+')}$`));
  const GROUPS = [
    { id: 'contract', keys: ['contract', 'contractExtra', 'contractMissing', 'contractEnum', 'noAnswer', 'notJson', 'notObject'] },
    { id: 'names', keys: ['unknownRef', 'unknownEvidence', 'unknownExpected', 'evidenceValue', 'evidenceSignal', 'noLever', 'formulaNames'] },
    { id: 'numbers', keys: ['movedValue', 'verdict'] },
    { id: 'claims', keys: ['unknownMoved', 'unknownUnchanged'] },
    { id: 'drivers', keys: ['driversMissing', 'driverNotChange', 'driverIdle', 'driverMissed'] },
  ];
  const groupTitle = (/** @type {string} */ id) => ({ contract: word('review.sent.contract'), names: word('review.sent.names'), numbers: word('review.sent.numbers'), claims: word('review.sent.claims'), drivers: word('review.sent.drivers') })[/** @type {'contract'} */ (id)];
  const allCalls = () => S.sessions.flatMap((/** @type {any} */ s) => s.turns.flatMap((/** @type {any} */ t) => t.calls.map((/** @type {any} */ c) => ({ session: s.id, n: t.n, ...c }))));
  function liveRuns() {
    const calls = allCalls();
    const head = [word('review.runs.session'), word('evidence.turn'), word('evidence.station'), word('evidence.run'), word('evidence.seconds'), word('evidence.in'), word('evidence.out'), word('evidence.findings'), word('evidence.superseded')];
    const rows = calls.map((/** @type {any} */ c) => `<tr><td>${esc(c.session)}</td><td>${c.n}</td><td>${esc(stationWord(c.station))}</td><td class="sc-mono">${esc(c.run)}</td><td>${c.seconds}</td><td>${num(c.tokens.in)}</td><td>${num(c.tokens.out)}</td><td>${c.findings.length}</td><td>${c.superseded ? esc(word('evidence.yes')) : ''}</td></tr>`).join('');
    const secs = calls.reduce((/** @type {number} */ a, /** @type {any} */ c) => a + c.seconds, 0), tokens = calls.reduce((/** @type {number} */ a, /** @type {any} */ c) => a + c.tokens.in + c.tokens.out, 0);
    const table = `<details class="rv-ex" open><summary>${esc(word('review.runs.table', { n: calls.length }))}</summary><div class="sc-table-wrap"><table class="sc-table rv-table"><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></details>
      <p class="sc-totals">${esc(word('evidence.totals', { runs: calls.length, seconds: num(Math.round(secs * 10) / 10), tokens: num(tokens) }))}</p>`;
    const patterns = GROUPS.map((g) => ({ id: g.id, res: patternsOf(g.keys) }));
    const sent = calls.flatMap((/** @type {any} */ c) => c.findings.map((/** @type {string} */ x) => ({ text: x, run: c.run, id: patterns.find((p) => p.res.some((re) => re.test(x)))?.id })));
    const found = GROUPS.map((g) => {
      const hits = sent.filter((h) => h.id === g.id);
      const unique = [...new Map(hits.map((h) => [h.text, h])).values()].slice(0, 3);
      return `<li><h4>${esc(groupTitle(g.id))}<span class="sc-badge">${esc(word('review.sent.count', { n: hits.length }))}</span></h4><ul>${unique.map((h) => `<li>${esc(h.text)} <code>${esc(h.run.slice(0, 8))}</code></li>`).join('')}</ul></li>`;
    }).join('');
    const first = session('reach-90').turns[0].calls[0];
    const extra = `<ul class="rv-runs-notes"><li>${esc(word('review.runs.probe'))}</li><li>${esc(word('review.runs.first', { run: first.run, seconds: first.seconds, tin: num(first.tokens.in), tout: num(first.tokens.out) }))}</li></ul>`;
    return sec('runs', word('review.s6.title'), `${table}<h3>${esc(word('review.sent.title'))}</h3><ul class="rv-sent">${found}</ul>${extra}`, word('review.s6.lead'));
  }

  // ---- 7. what the runs taught the design
  function lessons() {
    const run = (/** @type {string} */ id, /** @type {number} */ n, /** @type {number} */ i) => session(id).turns[n - 1].calls[i].run;
    const items = [
      { title: word('review.l1.title'), text: word('review.l1.text'), runs: [run('reach-90', 1, 0)] },
      { title: word('review.l2.title'), text: word('review.l2.text'), runs: [run('reach-90', 3, 0), run('reach-90', 4, 1)] },
      { title: word('review.l3.title'), text: word('review.l3.text'), runs: [run('limits', 1, 4), run('limits', 1, 6)] },
      { title: word('review.l4.title'), text: word('review.l4.text'), runs: [run('explain-metric', 1, 2)] },
    ];
    return sec('lessons', word('review.s7.title'), `<ol class="rv-lessons">${items.map((it) => `<li><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p><p class="rv-runids">${it.runs.map((r) => `<code>${esc(word('review.lesson.run', { run: r }))}</code>`).join('')}</p></li>`).join('')}</ol>`, word('review.s7.lead'));
  }

  // ---- 8. what it costs
  function costs() {
    const calls = allCalls(), turns = S.sessions.flatMap((/** @type {any} */ s) => s.turns);
    const by = (/** @type {string} */ st) => calls.filter((/** @type {any} */ c) => c.station === st);
    const perTurn = (/** @type {string} */ st) => turns.map((/** @type {any} */ t) => t.calls.filter((/** @type {any} */ c) => c.station === st && !c.superseded).length).filter((/** @type {number} */ n) => n > 0);
    const row = (/** @type {string} */ st) => `<tr><th scope="row">${esc(stationWord(st))}</th><td>${esc(range(perTurn(st)))}</td><td>${esc(range(by(st).map((/** @type {any} */ c) => c.seconds)))}</td><td>${esc(range(by(st).map((/** @type {any} */ c) => c.tokens.in)))}</td><td>${esc(range(by(st).map((/** @type {any} */ c) => c.tokens.out)))}</td></tr>`;
    const stand = turns.map((/** @type {any} */ t) => t.calls.filter((/** @type {any} */ c) => !c.superseded).length);
    const table = `<div class="sc-table-wrap"><table class="sc-table rv-table"><thead><tr><th scope="col">${esc(word('evidence.station'))}</th><th scope="col">${esc(word('review.cost.runs'))}</th><th scope="col">${esc(word('evidence.seconds'))}</th><th scope="col">${esc(word('evidence.in'))}</th><th scope="col">${esc(word('evidence.out'))}</th></tr></thead><tbody>${row('answer')}${row('explain')}</tbody></table></div>`;
    const lines = [word('review.cost.turn', { runs: range(stand) }), word('review.cost.state'), word('review.cost.evaluator'), word('review.cost.stored'), word('review.cost.admissions')];
    return sec('costs', word('review.s8.title'), `${table}<ul class="rv-list">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`, word('review.s8.lead'));
  }

  // ---- 9. the live verification plan
  function verification() {
    const verdict = (/** @type {string} */ v) => ({ helped: word('verdict.helped'), mixed: word('verdict.mixed'), 'no-change': word('verdict.noChange'), hurt: word('verdict.hurt') })[/** @type {'helped'} */ (v)] ?? v;
    const turnsOf = (/** @type {string} */ id) => session(id).turns.map((/** @type {any} */ t) => word('review.verify.turn', { before: t.result.goal.before, after: t.result.goal.after, verdict: verdict(t.explanation.verdict).toLowerCase() })).join(word('sep.list'));
    const plan = [
      { id: 'probe', text: word('review.verify.probe') },
      { id: 'reach-90', text: word('review.verify.reach', { turns: turnsOf('reach-90') }) },
      { id: 'explain-metric', text: word('review.verify.metric', { turns: turnsOf('explain-metric') }) },
      { id: 'limits', text: word('review.verify.limits', { turns: turnsOf('limits') }) },
    ];
    return sec('verify', word('review.s9.title'), `<ol class="rv-list rv-plan">${plan.map((p) => `<li>${esc(p.text)}</li>`).join('')}</ol><p class="rv-callout">${esc(word('review.verify.held'))}</p>`, word('review.s9.lead'));
  }

  // ---- 10. what the build adds
  function build() {
    const items = [word('review.build.1'), word('review.build.2'), word('review.build.3'), word('review.build.4'), word('review.build.5'), word('review.build.6'), word('review.build.7'), word('review.build.8')];
    return sec('build', word('review.s10.title'), `<ul class="rv-list">${items.map((l) => `<li>${esc(l)}</li>`).join('')}</ul><p class="rv-callout">${esc(word('review.build.then'))}</p>`, word('review.s10.lead'));
  }

  function frame() {
    const theme = (/** @type {string} */ id, /** @type {string} */ label) => `<button type="button" data-theme-id="${id}" aria-pressed="${S.theme === id}">${esc(label)}</button>`;
    const nav = [['coach', word('review.s1.title')], ['try', word('review.s2.title')], ['states', word('review.s3.title')], ['levers', word('review.s4.title')], ['contracts', word('review.s5.title')], ['runs', word('review.s6.title')], ['lessons', word('review.s7.title')], ['costs', word('review.s8.title')], ['verify', word('review.s9.title')], ['build', word('review.s10.title')]];
    return `<header class="sc-top rv-top"><span class="sc-tag">${esc(word('bar.design'))}</span><h1 class="sc-brand">${esc(word('review.bar.brand'))}</h1><span class="sc-spacer"></span><a class="sc-btn sc-btn-primary rv-open" href="${BASE}prototype.html">${esc(word('review.bar.prototype'))}</a><div class="sc-seg" role="group" aria-label="${esc(word('bar.theme'))}">${theme('dark', word('bar.dark'))}${theme('light', word('bar.light'))}</div></header>
      <div class="rv-body"><nav class="rv-nav" aria-label="${esc(word('review.nav'))}"><ol>${nav.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`).join('')}</ol></nav><main class="rv-main">${intro()}${tryIt()}${threeStates()}${levers()}${contracts()}${liveRuns()}${lessons()}${costs()}${verification()}${build()}</main></div>`;
  }

  async function init() {
    const [coach, panel, list, cfg] = await Promise.all([getJSON(`${BASE}data/coach.json`), getJSON(`${BASE}data/panel.json`), getJSON(`${BASE}api/sessions`), getJSON(`${BASE}api/config`)]);
    void cfg;
    S.coach = coach; S.words = panel.words;
    document.documentElement.setAttribute('data-theme', S.theme);
    document.title = word('review.title');
    S.sessions = await Promise.all(list.map((/** @type {any} */ s) => getJSON(`${BASE}data/sessions/${s.id}.json`)));
    S.schemas = Object.fromEntries(await Promise.all(CONTRACTS.map(async (n) => [n, await getJSON(`${BASE}contracts/${n}.draft.schema.json`)])));
    S.facts = await getJSON(`${BASE}api/facts?${S.sessions[0].baseline}`);
    const app = /** @type {HTMLElement} */ (document.getElementById('rv-app'));
    app.innerHTML = frame();
    app.addEventListener('click', (e) => {
      const b = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('[data-theme-id]'));
      if (!b) return;
      S.theme = /** @type {string} */ (b.getAttribute('data-theme-id'));
      document.documentElement.setAttribute('data-theme', S.theme);
      app.querySelectorAll('[data-theme-id]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const u = new URL(location.href); u.searchParams.set('theme', S.theme); history.replaceState(null, '', u);
    });
  }
  init().catch((e) => { console.error(e); const app = document.getElementById('rv-app'); if (app) app.textContent = String(e.message ?? e); });
})();
