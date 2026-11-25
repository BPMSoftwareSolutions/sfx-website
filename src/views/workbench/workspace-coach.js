// @ts-check
/**
 * The coach of a workspace, drawn from the `coach` member of workbench/workspace-view (the contract's examples are the states):
 * the goal with what it holds constant, the starters and the ask form, one turn after another (the runs as the harness sent
 * them back, the answer, the proposal, the result, the explanation, the next question) and the run evidence. Every word is
 * one of policy/workspace-coach's panel words, its role words or the data; no script is needed: every action is a plain
 * POST, and a running turn refreshes the page through the response header.
 *
 * The workspace's page wraps its panels in a GET form (the dashboard's controls), and a form cannot hold a form. The posts
 * are therefore small forms (`shells`) the page draws after that one, and each control here names the shell it belongs to
 * with its `form` attribute, so a control the page swaps in with the panel still posts through a shell that stands.
 */
import { html, raw } from '../../lib/html.js';
import { workspaceCoachPolicy } from '../../policy/workspace.js';
import { fill, ui } from './copy.js';
import { icon } from './icons.js';
import { paths } from './shell.js';

const P = /** @type {Record<string, string>} */ (workspaceCoachPolicy.panel);
const ROLES = /** @type {Record<string, {word: string, about: string}>} */ (workspaceCoachPolicy.roles);

/** A panel word, its placeholders filled. @param {string} key @param {Record<string, string | number>} [values] */
export function word(key, values) {
  const text = P[key];
  if (typeof text !== 'string') throw new Error(`policy/workspace-coach has no panel word ${key}`);
  return values ? fill(text, values) : text;
}

/** The shells the page draws after its GET form, by the purpose each serves. */
export const SHELLS = Object.freeze({ ask: 'ws-coach-ask', pick: 'ws-coach-pick', run: 'ws-coach-run', fresh: 'ws-coach-new' });

/** @param {unknown} v */
const num = (v) => (typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 6 }) : String(v));
/** @param {unknown} v @param {string | undefined} unit */
const withUnit = (v, unit) => (unit ? word('value.withUnit', { value: num(v), unit }) : num(v));
/** @param {number} d */
const signed = (d) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${num(Math.abs(d))}`;
/** A value a result may not have: new. @param {unknown} v @param {string | undefined} unit */
const maybe = (v, unit) => (v === null || v === undefined ? word('value.new') : withUnit(v, unit));
/** @param {string} verdict */
const verdictTone = (verdict) => (verdict === 'helped' ? 'good' : verdict === 'hurt' || verdict === 'no-change' ? 'poor' : 'fair');
/** @param {string} verdict */
const verdictWord = (verdict) => word(`verdict.${verdict === 'no-change' ? 'noChange' : verdict}`);
const DIRECTIONS = /** @type {const} */ ({ up: 'up', down: 'down', same: 'same' });
/** @param {string} direction */
const glyphOf = (direction) => word(`dir.${DIRECTIONS[/** @type {'up'} */ (direction)]}`);
/** @param {string} direction */
const directionWord = (direction) => word(`dir.${DIRECTIONS[/** @type {'up'} */ (direction)]}Label`);

/**
 * The coach's section of the page and the shells its controls post through.
 * @param {any} coach the view's coach member
 * @param {{ token?: string }} [context] the form key the page was given
 * @returns {{ panel: import('../../lib/html.js').SafeHtml, shells: import('../../lib/html.js').SafeHtml }}
 */
export function coachView(coach, context = {}) {
  const token = context.token ?? '';
  let pops = 0;

  /** The popup of a guide: opens on hover and on keyboard focus, themed, with no script. @param {unknown} trigger @param {unknown} body @param {string} [cls] */
  const popped = (trigger, body, cls = '') => {
    pops += 1;
    const id = `ws-coach-pop-${pops}`;
    return html`<span class="ws-coach-has-pop"><span class="ws-coach-guide ${cls}" tabindex="0" aria-describedby="${id}">${trigger}</span><span class="ws-coach-pop" role="tooltip" id="${id}">${body}</span></span>`;
  };

  /** What a name is called: the goal's parts, what the coach named, what the result showed. @type {Map<string, string>} */
  const labels = new Map(coach.metrics.map((/** @type {any} */ m) => [m.name, m.label]));
  for (const turn of coach.turns) {
    for (const ref of turn.answer?.notice.refs ?? []) labels.set(ref.name, ref.label);
    for (const m of turn.result?.moved ?? []) labels.set(m.name, m.label);
    for (const e of turn.result?.expected ?? []) labels.set(e.name, e.label);
    for (const m of turn.explanation?.moved ?? []) labels.set(m.name, m.label);
    for (const u of turn.explanation?.unchanged ?? []) labels.set(u.name, u.label);
    for (const c of turn.proposal?.changes ?? []) labels.set(c.lever, c.label);
  }
  /** @param {string} name */
  const labelOf = (name) => labels.get(name) ?? name;
  /** @param {string} role */
  const roleOf = (role) => ROLES[role];

  const ready = coach.state !== 'sign-in';
  const locked = coach.state === 'running' || coach.state === 'limit';
  const hidden = (/** @type {string} */ shell, /** @type {string} */ name, /** @type {string} */ value) => html`<input type="hidden" name="${name}" value="${value}" form="${shell}">`;
  const keyed = (/** @type {string} */ shell, /** @type {string} */ intent) => html`${hidden(shell, '_token', token)}${hidden(shell, 'intent', intent)}`;

  // ---- the goal
  const g = coach.goal;
  /** @type {Map<string, any[]>} */
  const heldByRole = new Map();
  for (const h of g.holds) heldByRole.set(h.role, [...(heldByRole.get(h.role) ?? []), h]);
  const held = [...heldByRole].map(([role, items]) => html`<div class="ws-coach-hold"><h4>${roleOf(role).word}</h4><p>${roleOf(role).about}</p>
      <ul>${items.map((item) => html`<li><span>${item.label}</span><b>${num(item.value)}</b></li>`)}</ul></div>`);
  const holds = popped(html`${icon('lock', 'wb-i-xs')}${word('holds.chip')}`, html`<p class="ws-coach-pop-lead">${word('holds.lead')}</p>${held}<p class="ws-coach-pop-rule">${word('holds.rules')}</p>`, 'ws-coach-chip ws-coach-chip-hold');
  const share = (/** @type {number} */ v) => `${Math.max(0, Math.min(100, (v / g.max) * 100))}`;
  const meterLabel = word('goal.meter', { label: g.label, now: num(g.now), max: num(g.max), target: num(g.target) });
  const meter = html`<svg class="ws-coach-meter" viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label="${meterLabel}"><rect class="ws-coach-meter-track" x="0" y="1" width="100" height="4" rx="2"></rect><rect class="ws-coach-meter-fill" x="0" y="1" width="${share(g.now)}" height="4" rx="2"></rect><rect class="ws-coach-meter-target" x="${share(g.target)}" y="0" width="1" height="6"></rect></svg>`;
  const availability = word('goal.availability', { value: withUnit(g.availability.value, g.availability.unit) });
  const goal = html`<section class="ws-coach-goal" aria-labelledby="ws-coach-goal-h">
    <div class="ws-coach-goal-top"><h3 id="ws-coach-goal-h" class="ws-coach-goal-line"><span>${word('goal.now', { label: g.label, now: num(g.now), max: num(g.max) })}</span> <span class="ws-coach-goal-target">${word('goal.target', { target: num(g.target) })}</span></h3>${holds}</div>
    ${meter}
    <p class="ws-coach-avail">${popped(availability, html`<b>${g.availability.label}</b><span>${withUnit(g.availability.value, g.availability.unit)}</span>`, 'ws-coach-plain')}</p>
  </section>`;

  // ---- the ask form and the starters
  const starters = coach.starters.map((/** @type {any} */ s) => html`<button type="submit" class="ws-coach-chip ws-coach-starter" form="${SHELLS.pick}" name="question" value="${s.ask}"${locked ? raw(' disabled') : ''}>${s.label}</button>`);
  const picked = coach.form?.metric;
  const metrics = html`<label class="ws-coach-metric"><span>${word('ask.metric')}</span>
    <select name="metric" class="ws-coach-select" form="${SHELLS.ask}"${locked ? raw(' disabled') : ''}>
      <option value="" disabled${picked ? '' : raw(' selected')}>${word('ask.metric')}</option>
      ${coach.metrics.map((/** @type {any} */ m) => html`<option value="${m.name}"${picked === m.name ? raw(' selected') : ''}>${m.label}</option>`)}
    </select></label>`;
  const asking = coach.form ? html`<section class="ws-coach-ask" aria-label="${word('ask.label')}">
    <div class="ws-coach-chips" role="group" aria-label="${word('ask.starters')}">${starters}</div>
    ${coach.form.notice ? html`<p class="ws-coach-banner ws-coach-tone-fair" role="alert">${icon('alert', 'wb-i-sm')}<span>${coach.form.notice}</span></p>` : ''}
    ${metrics}
    <label class="visually-hidden" for="ws-coach-question">${word('ask.box')}</label>
    <textarea id="ws-coach-question" name="question" class="ws-coach-textarea" rows="3" maxlength="${coach.form.maxChars}" required form="${SHELLS.ask}"${locked ? raw(' disabled') : ''}>${coach.form.question ?? ''}</textarea>
    <div class="ws-coach-ask-row"><button type="submit" class="ws-coach-btn ws-coach-btn-primary" form="${SHELLS.ask}"${locked ? raw(' disabled') : ''}>${icon('ask', 'wb-i-sm')}${word('ask.button')}</button></div>
    ${hidden(SHELLS.ask, 'scenario', coach.form.scenario)}${hidden(SHELLS.pick, 'scenario', coach.form.scenario)}
    ${keyed(SHELLS.ask, 'coach-ask')}${keyed(SHELLS.pick, 'coach-ask')}
  </section>` : '';

  // ---- the state of the coach itself
  /** @type {unknown} */
  const running = coach.turns.find((/** @type {any} */ t) => t.state === 'running' || t.state === 'explaining');
  const banner = coach.state === 'sign-in'
    ? html`<p class="ws-coach-banner ws-coach-tone-fair" role="alert">${icon('lock', 'wb-i-sm')}<span>${word('state.signIn')} <a class="ws-coach-link" href="${coach.signIn.href}">${word('state.signInAction')}</a></span></p>`
    : coach.state === 'limit'
      ? html`<p class="ws-coach-banner ws-coach-tone-fair" role="alert">${icon('clock', 'wb-i-sm')}<span>${word('state.limit', { n: coach.limit.count, time: coach.limit.next })}</span></p>`
      : coach.state === 'running'
        ? html`<p class="ws-coach-banner ws-coach-tone-accent" role="status">${icon('hourglass', 'wb-i-sm')}<span>${word('state.running', { n: /** @type {any} */ (running)?.n ?? coach.turns.length, seconds: workspaceCoachPolicy.model.wait })} ${coach.form ? html`<a class="ws-coach-link" href="${paths.withQuery(coach.form.action, Object.fromEntries(new URLSearchParams(coach.form.scenario)))}">${ui.progress.check}</a>` : ''}</span></p>`
        : '';

  // ---- the runs: the agent loop made visible
  /** @param {any} run */
  const runRow = (run) => {
    const station = word(`station.${run.station}`);
    const full = run.seconds !== undefined && run.tokensIn !== undefined && run.tokensOut !== undefined && run.run;
    const head = full
      ? word('runs.row', { station, run: run.run.slice(0, 8), seconds: num(run.seconds), tin: num(run.tokensIn), tout: num(run.tokensOut) })
      : [station, ...(run.run ? [run.run.slice(0, 8)] : [])].join(word('sep.list'));
    const live = run.state === 'admitting' || run.state === 'running';
    const sent = run.state === 'output' && run.findings.length > 0;
    const settled = run.state === 'output' && !sent;
    const markWord = live ? word('runs.running') : sent ? word('runs.sentBackIcon') : settled ? word('runs.holds') : word(`stop.${run.state}`);
    const mark = popped(icon(live ? 'hourglass' : settled ? 'check-circle' : 'alert', 'wb-i-sm'), markWord, `ws-coach-mark ws-coach-mark-${live ? 'live' : settled ? 'held' : 'sent'}`);
    const outcome = sent
      ? html`<ul class="ws-coach-findings">${run.findings.map((/** @type {string} */ f) => html`<li>${word('runs.sentBack', { finding: f })}</li>`)}</ul>`
      : settled ? html`<span class="ws-coach-run-ok">${word('runs.holds')}</span>` : live ? '' : html`<span class="ws-coach-run-stop">${word(`stop.${run.state}`)}</span>`;
    return html`<li class="ws-coach-run" data-coach-run="${run.run ?? ''}" data-run-state="${run.state}"><div class="ws-coach-run-head">${mark}<span class="ws-coach-run-text">${head}</span></div>${outcome}</li>`;
  };
  /** @param {any} turn @param {'answer' | 'explain'} station */
  const runsOf = (turn, station) => {
    const runs = turn.runs.filter((/** @type {any} */ r) => r.station === station);
    if (!runs.length) return '';
    const stationWord = word(`station.${station}`);
    const settled = !(station === 'answer' ? turn.state === 'running' : turn.state === 'explaining');
    const rows = html`<ol class="ws-coach-run-list">${runs.map(runRow)}</ol>`;
    if (!settled) return html`<section class="ws-coach-runs" aria-label="${word('runs.label', { station: stationWord })}">${rows}</section>`;
    const sent = runs.filter((/** @type {any} */ r) => r.findings.length).length;
    const count = runs.length === 1 ? word('runs.one') : word('runs.many', { n: runs.length });
    const summary = word('runs.summary', { station: stationWord, runs: count, sent: sent ? word('runs.sentSome', { n: sent }) : word('runs.holds') });
    return html`<details class="ws-coach-runs ws-coach-runs-done"><summary>${summary}</summary>${rows}</details>`;
  };

  // ---- the answer and the proposal
  /** @param {any} ref */
  const refChip = (ref) => popped(ref.label, html`<b>${ref.label}</b>${ref.value === undefined ? '' : html`<span>${withUnit(ref.value, ref.unit)}</span>`}`, 'ws-coach-chip ws-coach-ref');
  /** @param {string} cls @param {string} text */
  const stateChip = (cls, text) => html`<span class="ws-coach-state ws-coach-state-${cls}">${text}</span>`;
  /** @param {any} turn */
  const answerCard = (turn) => {
    const a = turn.answer;
    return html`<section class="ws-coach-card ws-coach-answer" id="coach-answer-${turn.n}"><header><h4>${word('answer.title')}</h4>${turn.proposal ? stateChip('proposed', word('chip.proposed')) : ''}</header>
      <div class="ws-coach-part"><h5>${word('answer.notice')}</h5><p>${a.notice.text}</p>${a.notice.refs.length ? html`<p class="ws-coach-refs">${a.notice.refs.map(refChip)}</p>` : ''}</div>
      <div class="ws-coach-part"><h5>${word('answer.try')}</h5><p>${a.try}</p></div>
      <div class="ws-coach-part"><h5>${word('answer.watch')}</h5><p>${a.watch}</p></div></section>`;
  };
  /** @param {string} role */
  const roleBadge = (role) => html`<span class="ws-coach-role ws-coach-role-${role}">${roleOf(role).word}</span>`;
  /** @param {any} turn */
  const proposalCard = (turn) => {
    const p = turn.proposal;
    const changes = p.changes.map((/** @type {any} */ c) => html`<li class="ws-coach-change" data-change="${c.lever}">${roleBadge(c.role)}<span>${word('change.row', { label: c.label, from: num(c.from), to: num(c.to) })}</span></li>`);
    const expected = p.expected.map((/** @type {any} */ e) => html`<li>${popped(glyphOf(e.direction), directionWord(e.direction), 'ws-coach-dir')}<div><b>${labelOf(e.name)}</b><p>${e.why}</p></div></li>`);
    const success = p.success.map((/** @type {any} */ s) => html`<li><code>${s.holds}</code><p>${s.words}</p></li>`);
    const evidence = p.evidence.map((/** @type {any} */ e) => html`<li><b>${labelOf(e.name)}</b><span class="ws-coach-val">${num(e.value)}</span><p>${e.why}</p></li>`);
    const assumptions = p.assumptions?.length ? html`<h5>${word('proposal.assumptions')}</h5><ul class="ws-coach-plain-list">${p.assumptions.map((/** @type {string} */ x) => html`<li>${x}</li>`)}</ul>` : '';
    const run = turn.run ? html`<div class="ws-coach-actions"><button type="submit" class="ws-coach-btn ws-coach-btn-primary" form="${SHELLS.run}" formaction="${turn.run.action}" name="turn" value="${turn.run.turn}"${locked ? raw(' disabled') : ''}>${icon('play', 'wb-i-sm')}${word('action.run')}</button>${keyed(SHELLS.run, 'coach-run')}</div>` : '';
    return html`<section class="ws-coach-card ws-coach-proposal" id="coach-proposal-${turn.n}"><header><h4>${word('proposal.title')}</h4></header>
      <p class="ws-coach-hyp"><span class="ws-coach-label">${word('proposal.hypothesis')}</span>${p.hypothesis}</p>
      <h5>${word('proposal.changes')}</h5><ul class="ws-coach-list">${changes}</ul>
      <h5>${word('proposal.expected')}</h5><ul class="ws-coach-expected">${expected}</ul>
      <h5>${word('proposal.success')}</h5><ul class="ws-coach-list ws-coach-success">${success}</ul>
      <details class="ws-coach-why"><summary>${word('proposal.why')}</summary><h5>${word('proposal.evidence')}</h5><ul class="ws-coach-list ws-coach-evidence-list">${evidence}</ul>${assumptions}</details>
      ${run}</section>`;
  };

  // ---- the result
  /** @param {any} m */
  const movedRow = (m) => html`<li><span class="ws-coach-moved-label">${m.label}</span><span class="ws-coach-moved-val">${word('value.change', { before: maybe(m.before, m.unit), after: maybe(m.after, m.unit), delta: m.delta === null || m.delta === undefined ? word('value.new') : signed(m.delta) })}</span></li>`;
  /** @param {any} result */
  const attribution = (result) => {
    if (!result.attribution) return '';
    const names = [...new Set(result.attribution.flatMap((/** @type {any} */ a) => a.moved.map((/** @type {any} */ m) => m.name)))];
    const together = new Map(result.moved.map((/** @type {any} */ m) => [m.name, m.delta]));
    const delta = (/** @type {any} */ a, /** @type {string} */ name) => a.moved.find((/** @type {any} */ m) => m.name === name)?.delta ?? 0;
    return html`<h5>${word('result.attribution')}</h5><div class="ws-coach-table-wrap"><table class="ws-coach-table"><thead><tr><th scope="col">${word('result.value')}</th>${result.attribution.map((/** @type {any} */ a) => html`<th scope="col">${word('result.alone', { label: a.label ?? labelOf(a.lever) })}</th>`)}<th scope="col">${word('result.together')}</th></tr></thead>
      <tbody>${names.map((name) => html`<tr><th scope="row">${labelOf(/** @type {string} */ (name))}</th>${result.attribution.map((/** @type {any} */ a) => html`<td>${signed(delta(a, /** @type {string} */ (name)))}</td>`)}<td class="ws-coach-together">${together.get(/** @type {string} */ (name)) === undefined || together.get(/** @type {string} */ (name)) === null ? word('value.new') : signed(/** @type {number} */ (together.get(/** @type {string} */ (name))))}</td></tr>`)}</tbody></table></div>`;
  };
  /** @param {boolean} met */
  const mark = (met) => icon(met ? 'check-circle' : 'x', 'wb-i-sm');
  /** @param {any} turn */
  const resultCard = (turn) => {
    const r = turn.result;
    const checks = r.success.map((/** @type {any} */ s) => html`<li class="${s.met ? 'is-met' : 'is-not'}">${popped(mark(s.met), s.met ? word('result.met') : word('result.notMet'), 'ws-coach-mark')}<div><p>${s.words}</p><code>${s.holds}</code>${s.named?.length ? html`<span class="ws-coach-named">${s.named.map((/** @type {any} */ n) => word('result.named', { label: n.label, value: withUnit(n.value, n.unit) })).join(word('sep.list'))}</span>` : ''}</div></li>`);
    const effects = r.expected.map((/** @type {any} */ e) => html`<li class="${e.held ? 'is-met' : 'is-not'}">${popped(mark(e.held), e.held ? word('result.held') : word('result.notHeld'), 'ws-coach-mark')}<div><b>${word('result.expectedLine', { label: e.label, dir: glyphOf(e.direction) })}</b><span>${word('value.range', { before: maybe(e.before, undefined), after: maybe(e.after, undefined) })}</span></div></li>`);
    const goalMove = r.goal ? html`<p class="ws-coach-goal-move"><b>${word('result.goal', { label: g.label, before: num(r.goal.before), after: num(r.goal.after) })}</b> <span>${word('result.target', { target: num(r.goal.target) })}</span> <span class="ws-coach-badge ws-coach-tone-${r.goal.reached ? 'good' : 'poor'}">${r.goal.reached ? word('result.reached') : word('result.notReached')}</span></p>` : '';
    return html`<section class="ws-coach-card ws-coach-result" id="coach-result-${turn.n}"><header><h4>${word('result.title')}</h4>${stateChip('evaluated', word('chip.evaluated'))}</header>
      ${goalMove}
      ${r.success.length ? html`<h5>${word('result.criteria')}</h5><ul class="ws-coach-checklist">${checks}</ul>` : ''}
      ${r.expected.length ? html`<h5>${word('result.effects')}</h5><ul class="ws-coach-checklist">${effects}</ul>` : ''}
      ${r.moved.length ? html`<h5>${word('result.moved')}</h5><ul class="ws-coach-moved">${r.moved.map(movedRow)}</ul>` : ''}
      ${r.movedCount ? html`<p class="ws-coach-note">${word('result.all', r.movedCount)}</p>` : ''}
      ${r.decisions?.length ? html`<ul class="ws-coach-followed">${r.decisions.map((/** @type {any} */ d) => html`<li>${word('result.followed', d)}</li>`)}</ul>` : ''}
      ${attribution(r)}
      ${r.findings.length ? html`<ul class="ws-coach-notes">${r.findings.map((/** @type {string} */ x) => html`<li>${popped(icon('info', 'wb-i-sm'), word('result.note'), 'ws-coach-mark')}<span>${x}</span></li>`)}</ul>` : ''}
    </section>`;
  };

  // ---- the explanation
  /** @param {string} verdict */
  const verdictBadge = (verdict) => html`<span class="ws-coach-badge ws-coach-tone-${verdictTone(verdict)}">${verdictWord(verdict)}</span>`;
  /** @param {any} turn */
  const explanationCard = (turn) => {
    const e = turn.explanation;
    const moved = e.moved.map((/** @type {any} */ m) => html`<li><div class="ws-coach-moved-head"><b>${m.label}</b><span class="ws-coach-moved-val">${word('value.range', { before: num(m.before), after: num(m.after) })}</span></div><p>${m.why}</p>${m.drivers?.length ? html`<p class="ws-coach-drivers"><span class="ws-coach-label">${word('explanation.drivers')}</span>${m.drivers.map((/** @type {string} */ d) => html`<span class="ws-coach-chip">${labelOf(d)}</span>`)}</p>` : ''}</li>`);
    const unchanged = e.unchanged.map((/** @type {any} */ u) => html`<li><b>${u.label}</b><p>${u.why}</p></li>`);
    const next = html`<div class="ws-coach-next"><h5>${word('explanation.next')}</h5><p class="ws-coach-next-q">${e.next.question}</p><p>${e.next.why}</p>
      <button type="submit" class="ws-coach-btn" form="${SHELLS.pick}" name="question" value="${e.next.question}"${locked ? raw(' disabled') : ''}>${icon('arrow-right', 'wb-i-sm')}${word('ask.button')}</button></div>`;
    return html`<section class="ws-coach-card ws-coach-explanation" id="coach-explanation-${turn.n}"><header><h4>${word('explanation.title')}</h4>${stateChip('explained', word('chip.explained'))}${verdictBadge(e.verdict)}</header>
      <p class="ws-coach-lesson">${e.lesson}</p>
      <h5>${word('explanation.moved')}</h5><ul class="ws-coach-explained">${moved}</ul>
      ${unchanged.length ? html`<h5>${word('explanation.unchanged')}</h5><ul class="ws-coach-explained">${unchanged}</ul>` : ''}${next}
      ${turn.links ? html`<p class="ws-coach-links"><a class="ws-coach-link" href="${turn.links.experiment}">${icon('external', 'wb-i-xs')}${word('link.experiment')}</a><a class="ws-coach-link" href="${turn.links.baseline}">${icon('undo', 'wb-i-xs')}${word('link.baseline')}</a></p>` : ''}</section>`;
  };

  // ---- a turn
  /** @param {any} turn */
  const stopBanner = (turn) => html`<div class="ws-coach-banner ws-coach-tone-poor" role="alert">${icon('alert', 'wb-i-sm')}<div><p>${word('stop.at', { station: word(`station.${turn.stop.station}`), why: word(`stop.${turn.stop.state}`) })}</p>${turn.stop.findings.length ? html`<ul class="ws-coach-findings">${turn.stop.findings.map((/** @type {string} */ f) => html`<li>${f}</li>`)}</ul>` : ''}</div></div>`;
  /** @param {any} turn */
  const refusal = (turn) => html`<div class="ws-coach-banner ws-coach-tone-poor" role="alert">${icon('refused', 'wb-i-sm')}<div><p><b>${word('chip.refused')}</b></p><ul class="ws-coach-findings">${turn.result.findings.map((/** @type {string} */ f) => html`<li>${f}</li>`)}</ul><p class="ws-coach-note">${word('state.refusedNote')}</p></div></div>`;
  /** @param {any} turn */
  const turnBody = (turn) => html`<article class="ws-coach-turn" id="coach-turn-${turn.n}" data-coach-turn="${turn.id}" data-turn-state="${turn.state}">
    <div class="ws-coach-q"><span class="ws-coach-q-who">${word('turn.you')}</span><p>${turn.question}</p></div>
    ${runsOf(turn, 'answer')}
    ${turn.answer ? answerCard(turn) : ''}${turn.proposal ? proposalCard(turn) : ''}
    ${turn.state === 'refused' ? refusal(turn) : ''}
    ${turn.result?.accepted ? resultCard(turn) : ''}
    ${runsOf(turn, 'explain')}
    ${turn.explanation ? explanationCard(turn) : ''}
    ${turn.state === 'stopped' && turn.stop ? stopBanner(turn) : ''}
  </article>`;
  const shown = coach.turns.slice(-workspaceCoachPolicy.limits.turnsShown);
  const thread = shown.map((/** @type {any} */ turn, /** @type {number} */ i) => {
    if (i === shown.length - 1) return turnBody(turn);
    const moved = turn.result?.goal ? word('turn.goalMoved', { label: g.label, before: num(turn.result.goal.before), after: num(turn.result.goal.after) }) : '';
    return html`<details class="ws-coach-past"><summary><span class="ws-coach-past-n">${word('turn.n', { n: turn.n })}</span><span class="ws-coach-past-q">${turn.question}</span><span class="ws-coach-past-g">${moved}</span>${turn.explanation ? verdictBadge(turn.explanation.verdict) : ''}</summary>${turnBody(turn)}</details>`;
  });

  // ---- the run evidence and a new conversation
  const rows = coach.turns.flatMap((/** @type {any} */ turn) => turn.runs.map((/** @type {any} */ run) => ({ n: turn.n, ...run })));
  const evidence = rows.length ? html`<details class="ws-coach-evidence"><summary>${word('evidence.title', { n: coach.evidence.runs })}</summary>
    <div class="ws-coach-table-wrap"><table class="ws-coach-table"><thead><tr>${['turn', 'station', 'run', 'model', 'seconds', 'in', 'out', 'findings'].map((key) => html`<th scope="col">${word(`evidence.${key}`)}</th>`)}</tr></thead>
    <tbody>${rows.map((/** @type {any} */ r) => html`<tr><td>${r.n}</td><td>${word(`station.${r.station}`)}</td><td class="ws-coach-mono">${r.run ?? ''}</td><td>${r.model ?? ''}</td><td>${r.seconds === undefined ? '' : num(r.seconds)}</td><td>${r.tokensIn === undefined ? '' : num(r.tokensIn)}</td><td>${r.tokensOut === undefined ? '' : num(r.tokensOut)}</td><td>${r.findings.length}</td></tr>`)}</tbody></table></div>
    ${coach.evidence.seconds === undefined ? '' : html`<p class="ws-coach-totals">${word('evidence.totals', { runs: coach.evidence.runs, seconds: num(coach.evidence.seconds), tokens: num((coach.evidence.tokensIn ?? 0) + (coach.evidence.tokensOut ?? 0)) })}</p>`}</details>` : '';
  const fresh = coach.newSession ? html`<div class="ws-coach-new"><button type="submit" class="ws-coach-btn" form="${SHELLS.fresh}" formaction="${coach.newSession.action}"${coach.state === 'running' ? raw(' disabled') : ''}>${icon('restart', 'wb-i-sm')}${word('new.button')}</button><p class="ws-coach-note">${word('new.about')}</p>${keyed(SHELLS.fresh, 'coach-new')}</div>` : '';

  const panel = html`<section class="ws-coach" id="coach" aria-label="${word('panel.label')}" data-coach-state="${coach.state}">
    <h2 class="ws-coach-title">${icon('ask', 'wb-i-sm')}${word('panel.label')}</h2>
    ${goal}${banner}${ready ? asking : ''}
    <div class="ws-coach-thread" aria-live="polite">${thread}</div>
    ${evidence}${fresh}
  </section>`;
  const shells = ready
    ? html`${[[SHELLS.ask, coach.form?.action], [SHELLS.pick, coach.form?.action], [SHELLS.run, coach.form?.action], [SHELLS.fresh, coach.form?.action]].map(([id, action]) => html`<form id="${id}" class="ws-coach-shell" method="post" action="${action}"></form>`)}`
    : html``;
  return { panel, shells };
}
