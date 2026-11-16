// @ts-check
/**
 * Product illustrations (decorative app-window mocks) for the product pages. Markup only; every
 * label and row comes from the page content. Contracts: contracts/content/features/<name>.schema.json
 */
import { html, raw } from '../../lib/html.js';
import { mockWindow, agentLine } from '../components.js';
import { rich } from '../blocks/rich.js';

/**
 * @typedef {import('../blocks/rich.js').Rich} Rich
 * @typedef {{text: string, tone?: string}} Chip
 * @typedef {{chips: Chip[], text?: string}} Foot
 */

/** @param {Chip} c */
const chip = (c) => html`<span class="${c.tone ? `p-chip ${c.tone}` : 'p-chip'}">${c.text}</span>`;

/** @param {{title: string, chip: Chip}} h */
const head = (h) => html`<div class="p-mock-head"><span>${h.title}</span>${chip(h.chip)}</div>`;

/** @param {Foot} f */
const foot = (f) => html`<div class="p-mock-foot">${f.chips.map(chip)}${f.text ? html`<span>${f.text}</span>` : ''}</div>`;

/** @param {unknown[]} items @param {string} sep whitespace between items (formatting only) */
const joined = (items, sep) => items.flatMap((it, i) => (i ? [raw(sep), it] : [it]));

/** @param {{key: string, value: string}[]} rows */
const kvRows = (rows) => rows.map((r) => html`<div><dt>${r.key}</dt><dd>${r.value}</dd></div>`);

/**
 * Chat thread: a question, an agent answer with references, and a system update.
 * @param {{windowTitle: string, question: {initials: string, who: string, time: string, text: string}, answer: {who: string, time: string, text: string, refs: {text: string, tone?: string}[]}, system: Rich}} p
 */
export function threadMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body p-thread">
  <div class="p-msg">
    <span class="p-avatar">${p.question.initials}</span>
    <div><div class="p-msg-who">${p.question.who} <span class="p-time">${p.question.time}</span></div>
    <p>${p.question.text}</p></div>
  </div>
  <div class="p-msg agent">
    <span class="av"></span>
    <div><div class="p-msg-who">${p.answer.who} <span class="p-time">${p.answer.time}</span></div>
    <p>${p.answer.text}</p>
    <div class="p-msg-refs">${p.answer.refs.map((r) => html`<span class="${r.tone ? `p-chip ${r.tone}` : 'p-chip'}">${r.text}</span>`)}</div></div>
  </div>
  <div class="p-msg system">
    <span class="p-sys-dot"></span>
    <p>${rich(p.system)}</p>
  </div>
</div>`,
  });
}

/* ------------------------------------------------------------------ intake */

/**
 * Triage inbox: requests by source with their next owner, plus an agent summary line.
 * @param {{windowTitle: string, head: {title: string, chip: Chip}, rows: {src: string, title: string, meta: string, to: string}[], agent: {name: string, text: string}}} p
 */
export function triageMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  ${head(p.head)}
  ${p.rows.map(
    (r) => html`<div class="p-tri-row"><span class="p-src">${r.src}</span><span class="p-tri-title">${r.title}</span><span class="p-tri-meta">${r.meta}</span><span class="p-tri-to">→ ${r.to}</span></div>`
  )}
  ${agentLine({ name: p.agent.name, text: p.agent.text })}
</div>`,
  });
}

/**
 * Watcher profile: key/value rows and a routing preview.
 * @param {{windowTitle: string, rows: {key: string, value: string}[], chips: Chip[]}} p
 */
export function watcherMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <dl class="p-kv">${kvRows(p.rows)}</dl>
  <div class="p-route-preview">${p.chips.map(chip)}</div>
</div>`,
  });
}

/**
 * Intake contract: required fields with their state, and a footer.
 * @param {{windowTitle: string, items: {state: string, text: string, note?: string}[], foot: Foot}} p
 */
export function contractMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <ul class="p-check">
    ${joined(
      p.items.map((it) => html`<li class="${it.state}"><span class="p-dot"></span>${it.text}${it.note ? html`<span class="p-check-note">${it.note}</span>` : ''}</li>`),
      '\n    '
    )}
  </ul>
  ${foot(p.foot)}
</div>`,
  });
}

/* -------------------------------------------------------------------- plan */

/**
 * Roadmap timeline: month columns, bars per initiative and a legend.
 * @param {{windowTitle: string, head: {title: string, chip: Chip}, months: string[], bars: {state: string, label: string, id: string}[], legend: {state: string, label: string}[]}} p
 */
export function roadmapMock(p) {
  const letters = 'abcdefgh';
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  ${head(p.head)}
  <div class="p-roadmap">
    ${p.months.map((m, i) => html`<span class="p-month m${i + 1}">${m}</span>`)}
    ${p.bars.map(
      (b, i) => html`<div class="p-bar p-bar-${letters[i]} ${b.state}"><span class="p-bar-label">${b.label}</span><span class="p-bar-id">${b.id}</span></div>`
    )}
  </div>
  <div class="p-legend">${p.legend.map((l) => html`<span class="p-key ${l.state}">${l.label}</span>`)}</div>
</div>`,
  });
}

/**
 * Intent document: wide key/value rows and a footer.
 * @param {{windowTitle: string, rows: {key: string, value: string}[], foot: Foot}} p
 */
export function intentMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <dl class="p-kv p-kv-wide">${kvRows(p.rows)}</dl>
  ${foot(p.foot)}
</div>`,
  });
}

/**
 * Capability table: capability, declared document, status.
 * @param {{windowTitle: string, columns: string[], rows: {cap: string, doc: string, state: string, label: string}[]}} p
 */
export function capabilityMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-cap-row p-cap-head">${p.columns.map((c) => html`<span>${c}</span>`)}</div>
  ${p.rows.map(
    (r) => html`<div class="p-cap-row"><span class="p-mono">${r.cap}</span><span class="p-mono p-muted">${r.doc}</span><span class="p-status ${r.state}"><span class="p-dot"></span>${r.label}</span></div>`
  )}
</div>`,
  });
}

/* ------------------------------------------------------------------ agents */

/**
 * Agent activity log; the last entry is the current step.
 * @param {{windowTitle: string, agent: string, chip: Chip, log: {time: string, what: string, detail: string}[], foot: Foot}} p
 */
export function activityMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-mock-head"><span class="p-agent-name"><span class="av"></span>${p.agent}</span>${chip(p.chip)}</div>
  <ol class="p-log">
    ${p.log.map(
      (l, i) => html`<li class="${i === p.log.length - 1 ? 'current' : ''}"><span class="p-time">${l.time}</span><span class="p-log-what">${l.what}</span><span class="p-log-detail">${l.detail}</span></li>`
    )}
  </ol>
  ${foot(p.foot)}
</div>`,
  });
}

/**
 * Agent scope: what it can and cannot do.
 * @param {{windowTitle: string, columns: {title: string, state: string, items: string[]}[], foot: Foot}} p
 */
export function scopeMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-scope">
    ${joined(
      p.columns.map(
        (c) => html`<div><div class="p-scope-h">${c.title}</div><ul class="p-check">
      ${joined(
        c.items.map((it) => html`<li class="${c.state}"><span class="p-dot"></span>${it}</li>`),
        '\n      '
      )}
    </ul></div>`
      ),
      '\n    '
    )}
  </div>
  ${foot(p.foot)}
</div>`,
  });
}

/**
 * Issue receipt rows (key, value, optional approved status).
 * @param {{windowTitle: string, rows: {key: string, value: string, status?: string}[]}} p
 */
export function agentReceiptMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-receipt">
    ${p.rows.map(
      (r) => html`<div class="p-receipt-row"><span class="p-receipt-k">${r.key}</span><span class="p-receipt-v">${r.value}</span>${r.status ? html`<span class="p-status ok"><span class="p-dot"></span>${r.status}</span>` : html`<span></span>`}</div>`
    )}
  </div>
</div>`,
  });
}

/* ------------------------------------------------------------------- build */

/**
 * A change under review: branch, change with diff stats, checks and an agent line.
 * @param {{windowTitle: string, head: {title: string, chip: Chip}, branch: {key: string, value: string}, change: {key: string, value: string, added: string, removed: string}, checks: {state: string, name: string, detail: string}[], agent: {name: string, text: string}}} p
 */
export function changeMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  ${head(p.head)}
  <dl class="p-kv">
    <div><dt>${p.branch.key}</dt><dd>${p.branch.value}</dd></div>
    <div><dt>${p.change.key}</dt><dd>${p.change.value} <span class="p-diff"><span class="add">${p.change.added}</span> <span class="del">${p.change.removed}</span></span></dd></div>
  </dl>
  <ul class="p-check p-checks">
    ${p.checks.map(
      (c) => html`<li class="${c.state}"><span class="p-dot"></span>${c.name}<span class="p-check-note">${c.detail}</span></li>`
    )}
  </ul>
  ${agentLine({ name: p.agent.name, text: p.agent.text })}
</div>`,
  });
}

/**
 * Build flow steps with their state.
 * @param {{windowTitle: string, steps: {label: string, state: string}[], foot: Foot}} p
 */
export function flowMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <ol class="p-flow">
    ${p.steps.map((f) => html`<li class="${f.state}"><span class="p-flow-dot"></span><span>${f.label}</span></li>`)}
  </ol>
  ${foot(p.foot)}
</div>`,
  });
}

/**
 * Artifact digests table.
 * @param {{windowTitle: string, columns: string[], rows: {artifact: string, digest: string, writer: string}[], foot: Foot}} p
 */
export function digestMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-cap-row p-cap-head">${p.columns.map((c) => html`<span>${c}</span>`)}</div>
  ${p.rows.map(
    (r) => html`<div class="p-cap-row"><span class="p-mono">${r.artifact}</span><span class="p-mono p-muted">${r.digest}</span><span class="p-muted">${r.writer}</span></div>`
  )}
  ${foot(p.foot)}
</div>`,
  });
}

/**
 * Routed asks list with status and owner.
 * @param {{windowTitle: string, rows: {from: string, ask: string, state: string, status: string, owner: string}[]}} p
 */
export function asksMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  ${p.rows.map(
    (r) => html`<div class="p-tri-row"><span class="p-src">${r.from}</span><span class="p-tri-title">${r.ask}</span><span class="p-status ${r.state}"><span class="p-dot"></span>${r.status}</span><span class="p-tri-to">${r.owner}</span></div>`
  )}
</div>`,
  });
}
