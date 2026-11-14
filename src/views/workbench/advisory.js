// @ts-check
/**
 * The person's advisory on their own turn (docs/incident-operations-plan.md 6.3 screens 14 to 16; RD8, RI10, RS4, RV3):
 * the person track's view, drawn from workbench/operations/person advisory (the view turn's `advisory`).
 *
 *   14  running   inside the running card, so it is swapped with it (the card's advisory revision, data-wb-advisory, is
 *                 what the state answer repeats: workbench/state v3)
 *   15  kept      below the finished turn: its last state, kept with the turn when the run ended, with its age
 *   16  ended     for a turn whose run ended undelivered: inside its finished card, what exists and what is missing as its
 *                 retained facts carry them (endedInCard, the card's one hook in ./turns.js); below it, its retained
 *                 advisory with its age, the fresh advisory query's state (read-run-advisory, U21: not declared, said and
 *                 never offered) and the next action (the person's to approve once an outcome names one, A2, U11: until
 *                 then said to be named by none)
 *
 * Statement by statement, each with the fact it rests on (this run, a kept digest, the service's state), its words and
 * labels as the estate composed them (X1), its record as answered one step away (Data). Nothing of the incident's inside,
 * no other person's request and nothing that leads into the incident (6.7: from the person's turn nothing leads into
 * the incident). The word is "advisory" (6.6). The advisory is the record the person's own run carries (RD8): a run that
 * carried none shows none, and nothing is composed in its place (7.4). Tones: the
 * advisory is neutral whatever it says; kept rows are the live green, a missing step is danger (the design's).
 *
 * Interface: advisoryBlock(a); a: workbench/operations/person#/$defs/advisory.
 */
import { html, cx } from '../../lib/html.js';
import { icon } from './icons.js';
import { time, shortDigest } from './format.js';
import { fill, fillHtml } from './copy.js';
import { opsCopy, stateMark } from './operations-frame.js';
import { dataPanel } from './outcome/index.js';

/** @returns {any} */
const words = () => opsCopy.person;

/** A short digest, whole on hover. @param {string} digest */
const digestCode = (digest) => html`<code title="${digest}">${shortDigest(digest)}</code>`;

/**
 * One fact a statement rests on (RI10): its label as answered and, for a digest or the service's state, its value as
 * answered. The frame's word for the kind is the chip's title.
 * @param {any} ref
 */
function fact(ref) {
  const C = words();
  const ic = ref.kind === 'run' ? 'receipt' : ref.kind === 'digest' ? 'digest' : 'gauge';
  return html`<span class="${cx('wb-rc', 'wb-ref', ref.kind === 'state' && 'wb-pn-state')}" data-kind="${ref.kind}" title="${C.refs[ref.kind]}">${icon(ic, 'wb-i-xs')}<span class="wb-ref-k">${ref.label}</span>${ref.kind === 'digest' ? digestCode(ref.value) : ref.kind === 'state' ? html`<code>${ref.value}</code>` : ''}</span>`;
}

/** @param {number} n @param {{one: string, many: string}} forms */
const counted = (n, forms) => (n === 1 ? forms.one : fill(forms.many, { count: n }));

/**
 * The statements, each with its facts, the withheld count and the cut (RI10, X4).
 * @param {any} advisory operations-defs advisory, as the turn may show it @param {number | undefined} withheld @param {boolean} [truncated]
 */
function statements(advisory, withheld, truncated) {
  const C = words();
  const list = advisory.statements.length
    ? html`<ol class="wb-pn-st">${advisory.statements.map((/** @type {any} */ s) => html`<li class="wb-pn-s"><p class="wb-pn-s-t">${s.text}</p><p class="wb-pn-s-f"><span class="wb-pn-s-k">${C.restsOn}</span>${s.evidence.map(fact)}</p></li>`)}</ol>`
    : html`<p class="wb-pn-s-none wb-muted">${C.noStatement}</p>`;
  return html`${list}
    ${withheld ? html`<p class="wb-pn-nf">${icon('eye-off', 'wb-i-xs')}<span>${counted(withheld, C.withheld)}</span></p>` : ''}
    ${truncated ? html`<p class="wb-pn-nf wb-pn-cut">${icon('gap', 'wb-i-xs')}<span>${C.truncated}</span></p>` : ''}`;
}

/**
 * The advisory card: its head (when and how many), its rehearsal mark, its statements, its provenance and its record as
 * answered.
 * @param {any} r the read (state ok or as-read) @param {{advisory: any, readAt: string, cohort: string, withheld?: number, truncated?: true}} shown
 * @param {unknown} [note] a note above the statements (the last read's)
 */
function card(r, shown, note = '') {
  const C = words();
  const a = shown.advisory;
  const sub = fillHtml(C.sub[r.when], { time: time(a.sentAt) });
  return html`<section class="wb-pn-advisory" aria-label="${C.head}"${r.revision ? html` data-wb-advisory="${String(r.revision)}"` : ''}>
    <header class="wb-pn-nh"><span class="wb-pn-nico">${icon('advisory', 'wb-i-sm')}</span><div class="wb-pn-ntt"><b>${C.head}</b><span>${sub}</span></div><span class="wb-pn-n">${counted(a.statements.length, C.count)}</span></header>
    ${shown.cohort === 'rehearsal' ? html`<p class="wb-pn-nf">${stateMark('rehearsal')}<span>${C.rehearsal}</span></p>` : ''}
    ${note}
    ${statements(a, shown.withheld, shown.truncated)}
    <p class="wb-pn-nf">${icon('lock', 'wb-i-xs')}<span>${fillHtml(C.foot[r.when], { time: time(shown.readAt) })}</span></p>
    <details class="wb-pn-ndata"><summary>${icon('database', 'wb-i-xs')}<span>${C.data}</span>${icon('chev-down', 'wb-i-xs wb-pn-chev')}</summary><div class="wb-pn-data">${dataPanel(JSON.stringify(a, null, 2), true)}</div></details>
  </section>`;
}

/**
 * A block that shows no advisory, as its 6.4 state (the person's words).
 * @param {string} state @param {{title: string, text: string}} s
 */
function absent(state, s) {
  const ic = state === 'not-declared' ? 'gap' : 'alert';
  return html`<div class="${cx('wb-abs', `wb-abs-${state}`, 'wb-pn-abs')}" role="note"><span class="wb-abs-ico">${icon(ic, 'wb-i-sm')}</span><div class="wb-abs-body"><p class="wb-abs-t"><b>${s.title}</b></p><p class="wb-abs-x">${s.text}</p></div></div>`;
}

/** The advisory at one of its three moments, or its state. @param {any} r workbench/operations/person read */
function readBlock(r) {
  if (r.state === 'ok' || r.state === 'as-read') return card(r, r);
  if (r.state === 'unavailable' && r.lastRead) {
    const C = words();
    const note = html`<div class="wb-pn-last" role="note">${icon('alert', 'wb-i-xs')}<span><b>${C.states.lastRead.title}</b> ${fillHtml(C.states.lastRead.text, { time: time(r.lastRead.readAt) })}</span></div>`;
    return card(r, r.lastRead, note);
  }
  return absent(r.state, words().states[r.state]);
}

/**
 * Screen 16: a fresh advisory after the run ended is an approved read-run-advisory query (U21): while it is not declared,
 * said and never offered.
 * @param {{state: string} | undefined} fresh
 */
const freshOf = (fresh) => (fresh && fresh.state === 'not-declared' ? absent('not-declared', words().ended.fresh) : '');

/**
 * Screen 16: what exists and what is missing, as the turn's retained facts carry them.
 * @param {any} e workbench/operations/person ended
 */
function exists(e) {
  const C = words().ended;
  const row = (/** @type {boolean} */ ok, /** @type {unknown} */ title, /** @type {unknown} */ detail, /** @type {string} */ end) =>
    html`<div class="${cx('wb-pn-ex', ok ? 'wb-pn-ex-ok' : 'wb-pn-ex-no')}"><span class="wb-pn-ex-ico">${icon(ok ? 'check' : 'x', 'wb-i-sm')}</span><div class="wb-pn-ex-main"><p class="wb-pn-ex-t">${title}</p><p class="wb-pn-ex-d">${detail}</p></div><span class="wb-pn-ex-end">${end}</span></div>`;
  const run = html`<code title="${e.request.runId}">${e.request.runId.slice(0, 8)}</code>`;
  return html`<section class="wb-pn-ended" aria-label="${C.head}">
    <div class="wb-pn-eh"><b>${C.head}</b><span>${C.sub}</span></div>
    <div class="wb-pn-exists">
      ${row(true, C.request, e.request.admittedAt ? fillHtml(C.requestText, { time: time(e.request.admittedAt), run }) : fillHtml(C.requestNoTime, { run }), C.kept)}
      ${e.exists.map((/** @type {any} */ k) => row(true, k.label, html`${fillHtml(C.keptAt, { time: time(k.at) })} · ${digestCode(k.digest)}`, C.kept))}
      ${e.missing.map((/** @type {any} */ s) => row(false, s.label, html`${s.startedAt ? html`${fillHtml(C.startedAt, { time: time(s.startedAt) })} ` : ''}${C.steps[s.state]}`, C.missing))}
    </div>
  </section>`;
}

/** Screen 16: the next action, named by no outcome yet (A2, U11): said, and nothing runs on its own. */
function nextAction() {
  const C = words().ended.next;
  return html`<section class="wb-pn-nextline" aria-label="${C.head}">${icon('info', 'wb-i-sm')}<div><b>${C.head}</b><span>${C.notNamed}</span></div></section>`;
}

/**
 * The advisory below a turn (15, 16) or inside its running card (14); for a turn whose run ended undelivered, its retained
 * advisory, the fresh query's state and its next action (what exists and what is missing is drawn inside the card:
 * endedInCard).
 * @param {any} a workbench/operations/person advisory (the view turn's), or undefined
 */
export function advisoryBlock(a) {
  if (!a) return '';
  if (!a.ended) return a.read ? readBlock(a.read) : '';
  return html`<div class="wb-pn-end">${a.read ? readBlock(a.read) : ''}${freshOf(a.ended.fresh)}${nextAction()}</div>`;
}

/**
 * Screen 16, inside the finished run card as the design draws it (after the outcome): what exists and what is missing.
 * @param {any} a workbench/operations/person advisory (the view turn's), or undefined
 */
export const endedInCard = (a) => (a?.ended ? exists(a.ended) : '');
