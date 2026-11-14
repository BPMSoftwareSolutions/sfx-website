// @ts-check
/**
 * A project's program (docs/gcp-integration-plan.md GD7, section 6.10; R1, screen 16; docs/incident-operations-plan.md
 * PG1, screen 21): the plan it is written from, the program's tabs (Demonstrations, the After tab under the program's own
 * name, and the board's Conversations), and the board: done when; the
 * questions, each with the estate's answer state or "Not decided"; the estate's decision (track PA, C05: not declared,
 * not asked, not issued, or issued with its revision, whose approved run delivered it and how old, and a way to ask the
 * estate); the demonstrations with their depths and units, each demonstration with the estate's assessment and each claim
 * with its receipt (decided by the estate: the decision's contract and revision, and the evidence it rests on, linked
 * when it is the viewer's own run); each unit with its own run's progress (its conversation's latest turn phase, said as
 * "Your run", never an assessment), its plan item, kind and what it waits on when the program declares them, and a link
 * to its conversation or a way to start it; the owner inputs; and a composer that starts the unit the page names or the
 * estate names next, pre-filled with its request (the board picks none itself). Every word about the
 * program is ctx.data, the program's declared data (X1); the chrome's words are src/content/workbench-machinery.json.
 * ctx.data: contracts/workbench/view.schema.json#/$defs/project with program, and #/$defs/projectAfter.
 *
 * Forms (test/helpers/workbench-forms.js finds them by these): the unit composer posts intent objective to the
 * project page with hidden project and unit fields and a textarea named objective, by the composer's conventions
 * (./composer.js). It is the page's composer for the client script (data-wb-composer): Enter sends, Shift+Enter
 * breaks a line, and it grows with its text. Asking the estate posts intent program-decision to the project page (a
 * proposed turn, approved on its card: it admits nothing), only while a declared action keeps program.
 */
import { html, raw, cx } from '../../lib/html.js';
import { machineryCopy } from '../../content/workbench.js';
import { ui, fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { time, shortDigest } from './format.js';
import { hidden, post } from './forms.js';
import { asRead } from './operations-frame.js';
import { conversationItem, emptyState } from './lists.js';
import { paths } from './shell.js';

const CURRENT = raw(' aria-current="page"');

/** A tag's tone per state: green when it is done or given, gold when it needs the owner, indigo while it moves. */
const DEMONSTRATION_TONE = /** @type {Record<string, string>} */ ({ 'not-issued': 'muted', 'not-started': 'muted', 'in-progress': 'indigo', done: 'green' });
/** A question's tag tone: green once the estate answered it. */
const QUESTION_TONE = /** @type {Record<string, string>} */ ({ 'not-issued': 'muted', open: 'muted', answered: 'green' });
/** The decision's tag tone per state. */
const DECISION_TONE = /** @type {Record<string, string>} */ ({ none: 'muted', 'not-issued': 'gold', issued: 'green' });
const INPUT_TONE = /** @type {Record<string, string>} */ ({ needed: 'gold', default: 'muted', provided: 'green' });

/** A small label. @param {unknown} label @param {string} tone green (the default), indigo, gold, muted or danger */
const tag = (label, tone) => html`<span class="${cx('wbm-tag', tone !== 'green' && `wbm-tag-${tone}`)}">${label}</span>`;

/** A source document, linked when it says where it can be read. @param {any} source */
export function sourceTitle(source) {
  return source.href ? html`<a class="wbm-src-link" href="${source.href}" rel="noopener noreferrer">${source.title}</a>` : source.title;
}

/**
 * The project's head on a program's pages: its name and color, the plan it is written from (its revision and
 * status), the plan's link, and managing the project, which is coming soon.
 * @param {any} d ctx.data (project) @param {any} source the program's source
 */
export function programHero(d, source) {
  const p = d.project;
  const m = machineryCopy.program;
  return html`<div class="wb-page-head">
      <div class="${cx('wb-proj-hero', `wb-pc-${p.color}`)}"><span class="wb-pc-ico">${icon('folder')}</span><div><h1>${p.name}</h1><p class="wb-sub">${source.title} · ${source.revision} · ${source.status}</p></div></div>
      <div class="wb-row">
        ${source.href ? html`<a class="wb-btn wb-btn-ghost" href="${source.href}" rel="noopener noreferrer" title="${m.planLinkTitle}">${icon('file', 'wb-i-sm')}${m.planLink}</a>` : ''}
        <a class="wb-btn wb-btn-ghost" href="${paths.projects()}">${icon('sliders', 'wb-i-sm')}${ui.projectPage.manage}<span class="wb-badge-soon">${ui.soon}</span></a>
      </div>
    </div>
    ${p.description ? html`<p class="wb-lede">${p.description}</p>` : ''}`;
}

/**
 * The program's tabs: links between its pages. Conversations is the board's own section, so it links there.
 * @param {any} d ctx.data (project, conversations on the board) @param {'demonstrations'|'after'} active
 */
export function programTabs(d, active) {
  const m = machineryCopy.program;
  const id = d.project.id;
  // PG1: the After tab's name is the program's own word (the board's afterLabel, the After page's label).
  const afterLabel = d.program?.afterLabel ?? d.after?.label;
  /** @param {string} key @param {string} href @param {string} ic @param {string} label @param {unknown} [end] */
  const tab = (key, href, ic, label, end) => html`<a class="wbm-tab" href="${href}"${active === key ? CURRENT : ''}>${icon(ic, 'wb-i-sm')}<span>${label}</span>${end ?? ''}</a>`;
  return html`<nav class="wbm-tabs" aria-label="${m.tabsLabel}">
    ${tab('demonstrations', paths.project(id), 'sparkle', m.tabs.demonstrations)}
    ${tab('after', paths.projectAfter(id), 'route', afterLabel)}
    ${tab('conversations', `${paths.project(id)}#wbm-conversations`, 'chat', m.tabs.conversations, d.conversations ? html`<small>${d.conversations.length}</small>` : '')}
  </nav>`;
}

/**
 * A claim's receipt (track PA; C05, C09): decided by the estate, with the decision's contract and revision, and every
 * reference it rests on as delivered (the approved run that delivered it, the estate run whose outcome it is, the
 * record's digest, then the claim's own evidence), each linked to its conversation when it is the viewer's own run.
 * @param {any} g the board @param {any} authority the claim's receipt
 */
function receipt(g, authority) {
  const m = machineryCopy.program.decision;
  const links = new Map((g.evidenceLinks ?? []).map((/** @type {any} */ l) => [l.ref, l.conversationId]));
  return html`<details class="wbm-receipt"><summary>${icon('shield', 'wb-i-xs')}<span>${m.receipt}</span><small>${fill(m.receiptText, { contract: authority.contractId, revision: authority.revision })}</small></summary>
    <p class="wbm-receipt-refs"><span>${m.evidence}</span>${authority.evidenceRefs.map((/** @type {string} */ ref) =>
      links.has(ref) ? html`<a href="${paths.conversation(links.get(ref))}"><code title="${ref}">${shortDigest(ref)}</code></a>` : html`<code title="${ref}">${shortDigest(ref)}</code>`
    )}</p>
  </details>`;
}

/**
 * The estate's decision (track PA; C05, C10): not declared (nothing offered), not asked yet, not issued, or issued with
 * its revision and when; whose approved run delivered it and how old; and, while a declared action keeps program, a way
 * to ask the estate (a proposed turn in a conversation of its own: nothing runs until the person approves it there).
 * @param {any} d ctx.data (program, project, run, token)
 */
function decisionPanel(d) {
  const m = machineryCopy.program.decision;
  const x = d.program.decision;
  const declared = x.query.state === 'ok';
  const label = x.state === 'issued' ? fill(m.issued, { revision: x.revision }) : x.state === 'not-issued' ? m.notIssued : declared ? m.none : m.notDeclared;
  const text = x.state === 'issued' ? fillHtml(m.issuedText, { time: time(x.issuedAt) }) : x.state === 'not-issued' ? m.notIssuedText : declared ? m.noneText : m.notDeclaredText;
  const blocked = d.run.canRun ? '' : machineryCopy.program.blocked[d.run.reason ?? 'needs-identity'];
  return html`<section class="wbm-decision" aria-labelledby="wbm-decision-h">
    <div class="wb-section-h wbm-wrap"><h2 id="wbm-decision-h">${m.heading}</h2>${tag(label, declared || x.state !== 'none' ? DECISION_TONE[x.state] : 'muted')}</div>
    <p class="wbm-decision-text">${text}</p>
    ${x.asRead ? asRead(x.asRead) : ''}
    <p class="wbm-hint wbm-hint-row">${icon('info', 'wb-i-xs')}<span>${m.hint}</span></p>
    ${declared
      ? html`${post({ cls: 'wbm-decision-ask', action: paths.project(d.project.id), intent: 'program-decision', token: d.token, body: html`<button class="wb-btn wb-btn-ghost" type="submit">${icon('sparkle', 'wb-i-sm')}${x.state === 'none' ? m.ask : m.askAgain}</button>` })}
        <p class="wbm-hint">${m.askHint}</p>
        ${blocked ? html`<p class="wb-blocked-note wb-blocked-left">${icon('lock', 'wb-i-xs')}<span>${blocked}</span></p>` : ''}`
      : ''}
  </section>`;
}

/** Done when, and the questions that need retained answers. @param {any} g the board */
function doneWhen(g) {
  const m = machineryCopy.program;
  return html`<section class="wbm-mvp" aria-labelledby="wbm-done-h">
    <div class="wbm-mvp-done"><h2 id="wbm-done-h">${m.doneWhen}</h2><p>${g.doneWhen}</p></div>
    ${g.questions.length
      ? html`<div class="wbm-mvp-q"><h3>${m.questions}</h3><ul class="wbm-questions">${g.questions.map(
          (/** @type {any} */ q) => html`<li class="${cx('wbm-q', q.state === 'answered' && 'wbm-q-answered')}">
            <div><b>${q.text}</b>${q.detail ? html`<small>${q.detail}</small>` : ''}<small class="wbm-q-from">${fill(q.onward ? m.questionFromOnward : m.questionFrom, { number: q.demonstration })}</small>${q.authority ? receipt(g, q.authority) : ''}</div>
            ${tag(m.questionState[q.state], QUESTION_TONE[q.state])}
          </li>`
        )}</ul></div>`
      : ''}
  </section>`;
}

/**
 * One unit: its number, title and details, its state, and a link to its conversation, or to start it.
 * @param {any} d ctx.data @param {any} u the unit
 */
function unitRow(d, u) {
  const m = machineryCopy.program;
  const words = { number: u.number, title: u.title };
  const go = u.conversationId
    ? html`<a class="wbm-unit-go" href="${paths.conversation(u.conversationId)}" aria-label="${fill(m.openLabel, words)}">${m.open}${icon('arrow-right', 'wb-i-xs')}</a>`
    : u.state === 'not-started'
      ? html`<a class="wbm-unit-go" href="${paths.withQuery(paths.project(d.project.id), { unit: u.key })}#wbm-start" aria-label="${fill(m.startLabel, words)}">${m.start}${icon('arrow-right', 'wb-i-xs')}</a>`
      : '';
  return html`<li class="${cx('wbm-unit', `wbm-u-${u.state}`, d.composer.unit === u.key && 'wbm-unit-on')}">
    <span class="wbm-unit-n"><span class="visually-hidden">${fill(m.unit, { number: u.number })}</span><span aria-hidden="true">${u.number}</span></span>
    <div class="wbm-unit-main">
      <b>${u.title}</b>
      ${u.id || u.kind ? html`<p class="wb-hl-unit-id">${u.id ? html`<code>${u.id}</code>` : ''}${(u.kind ?? []).map((/** @type {string} */ k) => html`<span class="wbm-tag wbm-tag-muted" title="${m.kinds[k]}">${k}</span>`)}</p>` : ''}
      ${u.waits?.length ? html`<p class="wb-hl-waits">${icon('hourglass', 'wb-i-xs')}<span>${m.waits}</span>${u.waits.map((/** @type {string} */ w) => (/^[A-Z]{1,3}[0-9]{1,2}(?:\.[0-9]{1,2})?$/.test(w) ? html`<code>${w}</code>` : html`<span class="wb-hl-wait">${w}</span>`))}</p>` : ''}
      ${u.detail ? html`<details class="wbm-more"><summary>${m.details}</summary><p>${u.detail}</p></details>` : ''}
      ${u.evidence?.length ? evidenceOf(u.evidence) : ''}
      <p class="wbm-unit-foot"><span class="wbm-unit-state">${u.owner ? '' : html`<span class="wbm-run-label">${m.runState}</span> `}${m.unitState[u.state]}</span>${go}</p>
    </div>
  </li>`;
}

/** A tag's tone per evidence result. */
const EVIDENCE_TONE = /** @type {Record<string, string>} */ ({ passed: 'green', failed: 'gold', blocked: 'gold' });

/**
 * An owner unit's retained receipts, newest last: what each shows, the outcome as retained, and where it is kept
 * (a run id, or a record with its repository and revision), with its digest. The board derives no state from them.
 * @param {any[]} evidence
 */
function evidenceOf(evidence) {
  const m = machineryCopy.program;
  return html`<details class="wbm-more wbm-fe" open><summary>${m.evidence} <small>${m.evidenceHint} · ${evidence.length}</small></summary><ol>${evidence.map(
    (/** @type {any} */ e) => html`<li>${tag(m.evidenceResult[e.result], EVIDENCE_TONE[e.result])} ${e.label}${e.outcome ? html` <code>${e.outcome}</code>` : ''} <small>${e.ref.kind === 'run' ? m.evidenceRun : m.evidenceRecord} <code>${e.ref.kind === 'record' ? `${e.ref.repository}@${e.ref.revision}:${e.ref.id}` : e.ref.id}</code>${e.digest ? html` · <code title="${e.digest}">${e.digest.slice(0, 19)}…</code>` : ''} · ${time(e.at)}</small></li>`
  )}</ol></details>`;
}

/** One demonstration: its number and state, its title, what it shows, its depths, its first evidence and units. @param {any} d @param {any} x */
function demonstration(d, x) {
  const m = machineryCopy.program;
  const id = `wbm-demo-${x.number}`;
  return html`<article class="wbm-demo" aria-labelledby="${id}">
    <div class="wbm-demo-head">
      <p class="wbm-demo-n"><b>${fill(m.demonstration, { number: x.number })}</b>${tag(m.demonstrationState[x.state], DEMONSTRATION_TONE[x.state])}</p>
      <h3 id="${id}">${x.title}</h3>
      ${x.detail ? html`<p class="wbm-demo-detail">${x.detail}</p>` : ''}
      ${x.authority ? receipt(d.program, x.authority) : ''}
      ${x.depths.length ? html`<ul class="wbm-depths" aria-label="${m.depths}">${x.depths.map((/** @type {string} */ depth) => html`<li class="wbm-tag wbm-tag-indigo">${depth}</li>`)}</ul>` : ''}
    </div>
    ${x.firstEvidence
      ? html`<details class="wbm-more wbm-fe"><summary>${m.firstEvidence} <small>${m.firstEvidenceHint} · ${x.firstEvidence.length}</small></summary><ol>${x.firstEvidence.map((/** @type {string} */ e) => html`<li>${e}</li>`)}</ol></details>`
      : ''}
    <ol class="wbm-units">${x.units.map((/** @type {any} */ u) => unitRow(d, u))}</ol>
  </article>`;
}

/** The owner inputs, each with its state. @param {any} g the board */
function inputs(g) {
  const m = machineryCopy.program;
  return html`<div class="wb-section-h wbm-wrap"><h2>${m.inputs}</h2>${g.inputsNote ? html`<span class="wb-muted">${g.inputsNote}</span>` : ''}</div>
    <ul class="wbm-inputs">${g.inputs.map(
      (/** @type {any} */ i) => html`<li class="${cx('wbm-input', `wbm-input-${i.state}`)}">${icon(i.state === 'needed' ? 'info' : 'check-circle', 'wb-i-sm')}<div><b>${i.title}</b>${i.detail ? html`<small>${i.detail}</small>` : ''}</div>${tag(m.inputState[i.state], INPUT_TONE[i.state])}</li>`
    )}</ul>`;
}

/**
 * The composer that starts a unit: an objective post to the project, with the unit, pre-filled with its request
 * (or what a refused post typed, with why it was refused).
 * @param {any} d ctx.data (token, project, composer)
 */
function unitComposer(d) {
  const m = machineryCopy.program;
  const c = d.composer;
  const error = c.error ? fill(ui.composer.errors[c.error] ?? c.error, { max: c.maxChars }) : '';
  return html`<form class="${cx('wb-composer', 'wbm-composer', error && 'wb-composer-error')}" method="post" action="${paths.project(d.project.id)}" data-intent="objective" data-wb-composer>
    ${hidden('_token', d.token)}${hidden('intent', 'objective')}${hidden('project', d.project.id)}${hidden('unit', c.unit)}
    <label class="visually-hidden" for="wb-objective">${m.composerLabel}</label>
    <textarea class="wb-cmp-input" id="wb-objective" name="objective" rows="6" maxlength="${c.maxChars}" required${error ? html` aria-invalid="true" aria-describedby="wb-objective-error"` : ''}>${c.objective ?? c.request ?? ''}</textarea>
    ${error ? html`<p class="wb-cmp-error" id="wb-objective-error" role="alert">${icon('alert', 'wb-i-xs')}<span>${error}</span></p>` : ''}
    <div class="wb-cmp-bar"><span class="wb-grow"></span><button class="wb-send" type="submit" aria-label="${m.send}" title="${m.send}">${icon('arrow-up', 'wb-i-sm')}</button></div>
  </form>`;
}

/**
 * Starting a unit: which unit the composer starts (the one the page named, else the one the estate's decision names
 * next), the composer, and what it does; with neither, a way to choose one (the board picks none, C05); or, when every
 * unit the workbench can start has a conversation, where to go instead.
 * @param {any} d ctx.data
 */
function start(d) {
  const m = machineryCopy.program;
  const g = d.program;
  const key = d.composer.unit;
  const demo = key ? g.demonstrations.find((/** @type {any} */ x) => x.units.some((/** @type {any} */ u) => u.key === key)) : undefined;
  const unit = demo?.units.find((/** @type {any} */ u) => u.key === key);
  const blocked = d.run.canRun ? '' : m.blocked[d.run.reason ?? 'needs-identity'];
  // C05: with no unit named and none the estate names next, the board picks none: the person chooses one.
  const open = g.demonstrations.some((/** @type {any} */ x) => x.units.some((/** @type {any} */ u) => !u.owner && u.state === 'not-started'));
  const heading = unit ? (key === g.next ? m.startNext : m.startChosen) : m.noUnit;
  return html`<section class="wbm-start" id="wbm-start" aria-labelledby="wbm-start-h">
    <div class="wb-section-h"><h2 id="wbm-start-h">${heading}</h2></div>
    ${unit
      ? html`<p class="wbm-start-for">${tag(fill(m.startFor, { demonstration: demo.number, unit: unit.number }), 'indigo')}<b>${unit.title}</b></p>
        ${unitComposer(d)}
        ${blocked ? html`<p class="wb-blocked-note wb-blocked-left">${icon('lock', 'wb-i-xs')}<span>${blocked}</span></p>` : ''}
        <p class="wbm-hint wbm-hint-row">${icon('shield', 'wb-i-xs')}<span>${m.startHint}</span></p>
        <p class="wbm-hint wbm-hint-row">${icon('clip', 'wb-i-xs')}<span>${m.attachSoon}${g.source.href ? html` ${sourceTitle(g.source)}` : ''}</span></p>`
      : open
        ? html`<p class="wbm-hint wbm-hint-row">${icon('route', 'wb-i-xs')}<span>${m.noUnitText}</span></p>`
        : emptyState('check-circle', m.noneLeft, m.noneLeftText)}
  </section>`;
}

/** The project's conversations, the board's Conversations tab. @param {any} d ctx.data (conversations) */
function conversations(d) {
  const m = machineryCopy.program;
  return html`<div class="wb-section-h wbm-anchor" id="wbm-conversations"><h2>${m.conversations}</h2><span class="wb-muted">${d.conversations.length}</span></div>
    ${d.conversations.length
      ? html`<div class="wb-conv-list">${d.conversations.map((/** @type {any} */ s) => conversationItem(d, s))}</div>`
      : emptyState('chat', m.conversationsEmpty, m.conversationsEmptyText)}`;
}

/**
 * The legend of the kind letters the program's units use (PG1), only for the letters in use.
 * @param {any} g the board
 */
function kindsLegend(g) {
  const m = machineryCopy.program;
  const used = /** @type {string[]} */ (['E', 'G', 'W']).filter((k) => g.demonstrations.some((/** @type {any} */ x) => x.units.some((/** @type {any} */ u) => (u.kind ?? []).includes(k))));
  return used.length ? html`<p class="wbm-hint wb-hl-kinds">${used.map((k) => html`${tag(k, 'muted')} ${m.kinds[k]} `)}</p>` : '';
}

/**
 * The program's board, below the project's head and tabs.
 * @param {any} d ctx.data (project, program, composer, run, conversations, token)
 */
export function programBoard(d) {
  const m = machineryCopy.program;
  const g = d.program;
  return html`${doneWhen(g)}
    ${decisionPanel(d)}
    <div class="wb-section-h wbm-wrap"><h2>${m.demonstrations}</h2><span class="wb-muted">${m.statesHint}</span></div>
    ${kindsLegend(g)}
    <div class="wbm-demos">${g.demonstrations.map((/** @type {any} */ x) => demonstration(d, x))}</div>
    ${g.inputs.length ? inputs(g) : ''}
    ${start(d)}
    ${conversations(d)}`;
}
