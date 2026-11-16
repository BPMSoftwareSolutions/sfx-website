// @ts-check
/**
 * The run page's Orchestration tab (docs/compose-orchestration-plan.md 7.4; designs/compose-orchestration screens 1 to 3,
 * with the plan's section 4 corrections): what a run called, drawn from its own kept evidence, as the view data
 * (contracts/workbench/compose/orchestration-defs.schema.json orchestration) places it. Every box, row and link is placed
 * by src/lib/orchestration-view.js (Ring 0); this module only draws them, each part at the place the data names.
 *
 *   orchestrationTab(x, d)   the tab's body: the run bar (its calls counted, its start, the canvas or the outline,
 *                            Derive), the canvas (server-rendered SVG: a card per executed capability, a row per call or,
 *                            with its steps shown, per operation, a link per call coloured by its kind's tone), the kinds
 *                            drawn, the outline (the same tree as a list: keyboards, screen readers, phones), every state
 *                            (needs identity, sign-in off, nothing kept, unavailable, partial, no call, cut), and the
 *                            derive sheet (?derive=<call>) posting workbench/input/compose-derive
 *   kindBadge(kind)          a call's kind as policy/workbench compose.callKinds words it (icon, word, tone), or the port
 *                            itself when no kind maps it: shared with the composer's scenario (./compose/scenario.js)
 *   treeLink(l, cls?)        a connector from the row that made a call to the card it reached
 *   partSvg(...)             a card's part (its head, a row, its foot) at its place: HTML in a foreignObject
 *   orchestrationLink(runId) a turn's way to its run's Orchestration tab (src/views/workbench/turns.js)
 *
 * Every selection is URL state (open, steps, derive, outline: query/workbench v7), so every action is a link and works
 * without a script; Derive is the only form, and it admits nothing (it proposes a declaration read). A kind is told apart
 * by its icon, its word and its line (a tone's pattern), never by colour alone. Times are offsets from the run's first
 * kept event. Words: src/content/workbench-operations.json runs.orchestration.
 */
import { html, cx, raw } from '../../lib/html.js';
import { icon } from './icons.js';
import { paths } from './menus.js';
import { post } from './forms.js';
import { fill, fillHtml } from './copy.js';
import { time } from './format.js';
import { absence, opsCopy } from './operations-frame.js';

/** The Orchestration tab's words (content/workbench-operations runs.orchestration). */
const O = opsCopy.runs.orchestration;
/** The derive sheet's words. */
const D = O.derive;
/** The SVG's margin around the placed extent, so a link's end dot and a card's outline are never cut. */
const PAD = 10;

/** @param {number} n */
const num = (n) => n.toLocaleString('en-US');
/** A time as an offset from the run's first kept event: "+10.1s". @param {number} ms */
export const offset = (ms) => fill(O.offset, { seconds: (ms / 1000).toFixed(1) });

/**
 * A call's kind as policy words it (orchestration-defs kind): its icon and word, its tone as a class; the port in the
 * title, so the platform it came from is always one hover away.
 * @param {{port: string, word: string, icon: string, tone: string, kind?: string}} k
 */
export const kindBadge = (k) => html`<span class="${cx('wb-oc-kind', `wb-oc-t-${k.tone}`)}" title="${k.port}">${icon(k.icon, 'wb-i-xs')}<span>${k.word}</span></span>`;

/** A step's badge: the capability's own port does it (OD5). @param {string} port */
export const stepBadge = (port) => html`<span class="wb-oc-kind wb-oc-t-step" title="${port}">${icon('statement', 'wb-i-xs')}<span>${O.step}</span></span>`;

/**
 * A connector from (x1, y1) on a calling row's right edge to (x2, y2) on the called card's head: a curve, a dot at each
 * end, its tone as a class (its line pattern says the tone too).
 * @param {{x1: number, y1: number, x2: number, y2: number, tone?: string}} l @param {string} [cls]
 */
export function treeLink(l, cls) {
  const mx = (l.x1 + l.x2) / 2;
  const tone = `wb-oc-t-${l.tone ?? 'step'}`;
  return html`<path class="${cx('wb-oc-link', tone, cls)}" d="M${l.x1} ${l.y1} C${mx} ${l.y1}, ${mx} ${l.y2}, ${l.x2} ${l.y2}"></path><circle class="${cx('wb-oc-dot', tone)}" cx="${l.x1}" cy="${l.y1}" r="3"></circle><circle class="${cx('wb-oc-dot', tone)}" cx="${l.x2}" cy="${l.y2}" r="3"></circle>`;
}

/**
 * One part of a placed box (its head, a row or its foot) at its place, as HTML in a foreignObject: the SVG gives the
 * geometry (attributes, never a style), the stylesheet the look.
 * @param {number} x @param {number} y @param {number} w @param {number} h @param {unknown} body
 */
export const partSvg = (x, y, w, h, body) => html`<foreignObject x="${x}" y="${y}" width="${w}" height="${h}">${body}</foreignObject>`;

/**
 * The SVG of a placed tree, sized to its extent with a margin, naming itself.
 * @param {{width: number, height: number}} extent @param {string} label @param {unknown} links @param {unknown} cards @param {string} [cls]
 */
export function treeSvg(extent, label, links, cards, cls) {
  const w = extent.width + PAD * 2;
  const h = extent.height + PAD * 2;
  return html`<svg class="${cx('wb-oc-svg', cls)}" width="${w}" height="${h}" viewBox="${-PAD} ${-PAD} ${w} ${h}" role="group" aria-label="${label}"><g class="wb-oc-links">${links}</g><g>${cards}</g></svg>`;
}

/**
 * A turn's way to its run's Orchestration tab: in a finished run card's head (wb-run-oc), or among a running one's receipts.
 * @param {string} runId @param {string} [cls]
 */
export const orchestrationLink = (runId, cls = 'wb-rc') => html`<a class="${cls}" href="${paths.withQuery(paths.networkRun(runId), { tab: 'orchestration' })}" aria-label="${opsCopy.runs.orchestration.label}" title="${opsCopy.runs.orchestration.label}">${icon('route', 'wb-i-xs')}<span>${opsCopy.runs.tabs.orchestration}</span></a>`;

/* ===================================================================== URL state */
/**
 * The tab's own path with its URL state: each change on top of the state now; the derive sheet is closed unless the
 * change names one.
 * @param {any} o the view data @param {{open?: string, steps?: string | null, derive?: number | 'root', outline?: boolean}} change
 */
function hrefOf(o, change) {
  const open = change.open ?? o.open;
  const steps = change.steps === null ? undefined : change.steps ?? o.steps;
  const outline = change.outline ?? o.outline === true;
  return paths.withQuery(o.capturePath ?? paths.networkRun(o.runId), {
    tab: o.capturePath ? undefined : 'orchestration',
    open: open === 'root' ? undefined : open,
    steps,
    derive: change.derive !== undefined ? String(change.derive) : undefined,
    outline: outline ? '1' : undefined,
  });
}

/** Each drawn card's parent, by the links that reach it. @param {any} o @returns {Map<string, string>} */
const parentsOf = (o) => new Map(o.links.map((/** @type {any} */ l) => [l.to, l.from]));

/** Whether a card is the key or lies under it. @param {Map<string, string>} parents @param {string | undefined} key @param {string} under */
function within(parents, key, under) {
  for (let at = key, guard = 0; at !== undefined && guard <= parents.size; guard++, at = parents.get(at)) if (at === under) return true;
  return false;
}

/* ==================================================================== the canvas */
/**
 * What a card's head does: open it (its calls inside), fold it (back to its caller), show or hide its steps, derive from
 * it; each a link, each named for a screen reader. labelled: each with its word beside its icon (the outline's, where
 * there is room and a finger needs a bigger target).
 * @param {any} o @param {any} c @param {Map<string, string>} parents @param {boolean} [labelled]
 */
function cardActs(o, c, parents, labelled = false) {
  /** @param {string} href @param {string} ic @param {string} word @param {string} label @param {boolean} [on] */
  const act = (href, ic, word, label, on) => (labelled
    ? html`<a class="${cx('wb-oc-act', 'is-text', on && 'is-on')}" href="${href}" aria-label="${label}"${on ? raw(' aria-pressed="true"') : ''}>${icon(ic, 'wb-i-xs')}<span>${word}</span></a>`
    : html`<a class="${cx('wb-oc-act', on && 'is-on')}" href="${href}" aria-label="${label}" title="${label}"${on ? raw(' aria-pressed="true"') : ''}>${icon(ic, 'wb-i-xs')}</a>`);
  const acts = [];
  if (c.graph && c.counts.steps > 0 && c.open) acts.push(c.steps ? act(hrefOf(o, { steps: null }), 'statement', O.hideSteps, O.hideSteps, true) : act(hrefOf(o, { steps: c.key }), 'statement', O.showSteps, O.showSteps));
  if (c.graph && !o.capturePath) acts.push(act(hrefOf(o, { derive: c.key === 'root' ? 'root' : Number(c.key) }), 'derive', D.submit, `${D.submit}: ${c.capabilityId}`));
  if (c.key !== 'root' && c.inside > 0) {
    const parent = parents.get(c.key) ?? 'root';
    acts.push(c.open
      ? act(hrefOf(o, { open: parent, ...(within(parents, o.steps, c.key) ? { steps: null } : {}) }), 'chev-down', O.fold, `${O.fold}: ${c.capabilityId}`)
      : act(hrefOf(o, { open: c.key }), 'chev-right', O.open, `${O.open}: ${c.capabilityId}`));
  }
  return acts.length ? html`<span class="wb-oc-acts">${acts}</span>` : '';
}

/** What a card's meta line says: what its execution returned, as answered (codes, never judged: X1), and its namespace. @param {any} c */
function metaOf(c) {
  const r = c.returned;
  const parts = [
    ...(r ? [fill(O.returned, { variant: r.outcomeVariant ?? r.disposition })] : []),
    ...(r?.outcomeContractId ? [r.outcomeContractId] : c.namespaceId ? [c.namespaceId] : []),
  ];
  return parts.join(' · ');
}

/**
 * One row of an open card: a call (its operation, its kind, when; a link that opens the card it reached when that card
 * has calls inside) or, with the card's steps shown, an operation (a step, or a call with what it reached).
 * @param {any} o @param {any} c @param {any} r @param {Map<string, any>} byKey
 */
function rowHtml(o, c, r, byKey) {
  const n = html`<span class="wb-oc-n">${r.position ?? ''}</span>`;
  const name = r.local ?? r.operationId ?? '';
  if (r.role === 'step') return html`<div class="wb-oc-row is-step" title="${O.stepNote}">${n}${icon('statement', 'wb-i-xs')}<span class="wb-oc-op">${name}</span><span class="wb-oc-grow"></span>${stepBadge(r.port)}</div>`;
  const first = r.calls[0];
  const child = first ? byKey.get(String(first.cursor)) : undefined;
  const more = r.calls.length > 1 ? html`<span class="wb-oc-more">×${r.calls.length}</span>` : '';
  const body = html`${n}${icon('arrow-right', 'wb-i-xs')}<span class="wb-oc-op" title="${first ? `${name} → ${first.capabilityId}` : name}">${name}</span><span class="wb-oc-grow"></span>${r.kind ? kindBadge(r.kind) : ''}${more}${first ? html`<span class="wb-oc-at">${offset(first.offsetMs)}</span>` : ''}`;
  return child && child.inside > 0 && !child.open
    ? html`<a class="wb-oc-row is-call" href="${hrefOf(o, { open: child.key })}" aria-label="${`${O.open}: ${name} → ${child.capabilityId}`}">${body}</a>`
    : html`<div class="wb-oc-row is-call">${body}</div>`;
}

/**
 * One card at its box: its frame, its head (what it is, what it returned, its acts), its rows and its foot.
 * @param {any} o @param {any} c @param {Map<string, any>} byKey @param {Map<string, string>} parents
 */
function cardSvg(o, c, byKey, parents) {
  const { x, y, w, h } = c.box;
  const m = o.metrics;
  const leaf = c.inside === 0;
  const head = html`<div class="wb-oc-hd">${icon(c.key === 'root' ? 'network' : leaf ? 'cube' : 'card', 'wb-i-sm')}<span class="wb-oc-name" title="${c.capabilityId}">${c.capabilityId || O.label}</span>${cardActs(o, c, parents)}<span class="wb-oc-meta" title="${c.graph ? metaOf(c) : O.noGraph}">${c.graph ? '' : html`${icon('gap', 'wb-i-xs')}`}${metaOf(c)}</span></div>`;
  const rows = c.rows.map((/** @type {any} */ r, /** @type {number} */ i) => partSvg(x, y + m.head + i * m.row, w, m.row, rowHtml(o, c, r, byKey)));
  /** @type {unknown} */
  let foot = '';
  if (c.foot === 'inside') foot = html`<a class="wb-oc-ft" href="${hrefOf(o, { open: c.key })}">${icon('nest', 'wb-i-xs')}<span>${c.inside === 1 ? O.insideOne : fill(O.inside, { count: num(c.inside) })}</span></a>`;
  if (c.foot === 'steps') foot = html`<a class="wb-oc-ft" href="${hrefOf(o, { steps: c.key })}">${icon('statement', 'wb-i-xs')}<span>${c.counts.steps === 1 ? O.stepsOne : fill(O.steps, { count: num(c.counts.steps) })}</span></a>`;
  const derive = o.derive && String(o.derive.call) === c.key;
  return html`<g class="${cx('wb-oc-card', c.key === 'root' && 'is-root', leaf && 'is-leaf', c.open && 'is-open', derive && 'is-derive')}"><rect class="wb-oc-box" x="${x}" y="${y}" width="${w}" height="${h}" rx="11"></rect>${partSvg(x, y, w, m.head, head)}${rows}${foot ? partSvg(x, y + h - m.foot, w, m.foot, foot) : ''}</g>`;
}

/** The canvas: every card and link as placed. @param {any} o */
function canvas(o) {
  const byKey = new Map(o.cards.map((/** @type {any} */ c) => [c.key, c]));
  const parents = parentsOf(o);
  return treeSvg(o.extent, O.label, o.links.map((/** @type {any} */ l) => treeLink(l)), o.cards.map((/** @type {any} */ c) => cardSvg(o, c, byKey, parents)));
}

/** The kinds drawn, each with its line, icon and word; and a step. @param {any} o */
function legend(o) {
  const swatch = (/** @type {string} */ tone) => html`<svg class="wb-oc-swatch" viewBox="0 0 26 8" aria-hidden="true" focusable="false"><path class="${cx('wb-oc-link', `wb-oc-t-${tone}`)}" d="M1 4 H25"></path></svg>`;
  return html`<div class="wb-oc-legend" role="group" aria-label="${O.kinds}"><b>${O.kinds}</b>${o.kinds.map((/** @type {any} */ k) => html`<span class="wb-oc-lk">${swatch(k.tone)}${kindBadge(k)}</span>`)}<span class="wb-oc-lk">${stepBadge(O.stepNote)}</span><span class="wb-oc-lnote">${O.kindsNote}</span></div>`;
}

/* =================================================================== the outline */
/**
 * The same tree as a list (the canvas's accessible form, and the phone's view): each open card's rows in order, each
 * call with the card it reached nested under it, with the same acts as the canvas.
 * @param {any} o
 */
function outline(o) {
  const byKey = new Map(o.cards.map((/** @type {any} */ c) => [c.key, c]));
  const parents = parentsOf(o);
  /** @param {any} c @returns {unknown} */
  const cardLine = (c) => html`<div class="wb-oc-ol-card">${icon(c.key === 'root' ? 'network' : c.inside === 0 ? 'cube' : 'card', 'wb-i-sm')}<b>${c.capabilityId || O.label}</b>${cardActs(o, c, parents, true)}<span class="wb-oc-ol-meta">${metaOf(c)}</span></div>`;
  /** @param {any} c @returns {unknown} */
  const rowsOf = (c) => {
    if (!c.open) {
      return c.inside > 0 ? html`<p class="wb-oc-ol-more"><a href="${hrefOf(o, { open: c.key })}">${icon('nest', 'wb-i-xs')}${c.inside === 1 ? O.insideOne : fill(O.inside, { count: num(c.inside) })}</a></p>` : '';
    }
    const items = c.rows.map((/** @type {any} */ r) => {
      const name = r.local ?? r.operationId ?? '';
      const n = html`<span class="wb-oc-n">${r.position ?? ''}</span>`;
      if (r.role === 'step') return html`<li class="is-step"><div class="wb-oc-ol-row">${n}${icon('statement', 'wb-i-xs')}<code>${name}</code>${stepBadge(r.port)}</div></li>`;
      return html`<li><div class="wb-oc-ol-row">${n}${icon('arrow-right', 'wb-i-xs')}<code>${name}</code>${r.kind ? kindBadge(r.kind) : ''}${r.calls[0] ? html`<span class="wb-oc-at">${offset(r.calls[0].offsetMs)}</span>` : ''}</div>
        ${r.calls.length ? html`<ul class="wb-oc-ol-calls">${r.calls.map((/** @type {any} */ ref) => {
          const child = byKey.get(String(ref.cursor));
          return html`<li>${child ? html`${cardLine(child)}${rowsOf(child)}` : html`<div class="wb-oc-ol-card">${icon('card', 'wb-i-sm')}<b>${ref.capabilityId}</b></div>`}</li>`;
        })}</ul>` : ''}</li>`;
    });
    const stepsLink = c.foot === 'steps' ? html`<p class="wb-oc-ol-more"><a href="${hrefOf(o, { steps: c.key })}">${icon('statement', 'wb-i-xs')}${c.counts.steps === 1 ? O.stepsOne : fill(O.steps, { count: num(c.counts.steps) })}</a></p>` : '';
    return html`${items.length ? html`<ol class="wb-oc-ol-rows">${items}</ol>` : ''}${stepsLink}`;
  };
  const root = byKey.get('root');
  return html`<section class="wb-oc-ol" aria-labelledby="wb-oc-ol-h"><h3 class="wb-oc-ol-h" id="wb-oc-ol-h">${icon('outline', 'wb-i-sm')}${O.outline}</h3>
    ${root ? html`<div class="wb-oc-ol-tree">${cardLine(root)}${rowsOf(root)}</div>` : ''}
  </section>`;
}

/* ============================================================== the derive sheet */
/**
 * The derive sheet (?derive=<call>): the call it starts from and what the composition will carry, or why it can't be
 * derived; a title; and the post (workbench/input/compose-derive), which proposes the declaration read of the call's
 * capability and admits nothing. Cancel is a link back.
 * @param {any} o @param {any} d
 */
function sheet(o, d) {
  const s = o.derive;
  const root = s.call === 'root';
  const title = root ? D.rootTitle : D.title;
  const close = hrefOf(o, {});
  const from = html`<div class="wb-oc-from"><p class="wb-oc-sheet-k">${D.from}</p>
      <div class="wb-oc-choice">${icon('card', 'wb-i-sm')}<div><b>${root && !s.local && !s.operationId ? D.fromRoot : fill(D.fromCall, { operation: s.local ?? s.operationId ?? String(s.call) })}</b><code>${s.capabilityId}</code><small>${root ? D.rootFromNote : D.fromNote}</small></div></div>
      <p class="wb-oc-hint">${icon('info', 'wb-i-xs')}<span>${root ? D.rootAnother : D.another}</span></p></div>`;
  const head = html`<div class="wb-oc-sheet-h">${icon('derive', 'wb-i-sm')}<h3 id="wb-oc-sheet-t">${title}</h3><a class="wb-icon-btn wb-sm" href="${close}" aria-label="${D.cancel}" title="${D.cancel}">${icon('x', 'wb-i-sm')}</a></div>`;
  if (!s.derivable) {
    return html`<div class="wb-oc-scrim"><section class="wb-oc-sheet" role="dialog" aria-labelledby="wb-oc-sheet-t">${head}<div class="wb-oc-sheet-b">${from}${absence('refused', { title: D.title, text: D.refusals[s.refusal] })}</div><div class="wb-oc-sheet-f"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${close}">${D.cancel}</a></div></section></div>`;
  }
  // The sheet is the dialog; the form inside it posts.
  const k = s.counts;
  const tile = (/** @type {string} */ words, /** @type {number} */ count) => html`<div>${fillHtml(words, { count: html`<b>${num(count)}</b>` })}</div>`;
  const body = html`${head}<div class="wb-oc-sheet-b">${from}
      <div class="wb-oc-carry" role="group" aria-label="${D.carries}"><p class="wb-oc-sheet-k">${D.carries}</p>${root ? tile(D.executions, k.executions) : ''}${tile(D.operations, k.operations)}${tile(root ? D.rootSteps : D.steps, k.steps)}${tile(root ? D.rootCalls : D.calls, k.calls)}</div>
      <label class="wb-field wb-oc-title"><span>${D.titleLabel}</span><input name="title" value="${s.capabilityId}" required maxlength="200" autocomplete="off" spellcheck="false" autofocus></label>
      <p class="wb-oc-hint">${icon('shield', 'wb-i-xs')}<span>${root ? D.rootNote : D.note}</span></p>
    </div>
    <div class="wb-oc-sheet-f"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${close}">${D.cancel}</a><button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">${icon('derive', 'wb-i-sm')}${D.submit}</button></div>`;
  return html`<div class="wb-oc-scrim"><section class="wb-oc-sheet" role="dialog" aria-labelledby="wb-oc-sheet-t">${post({ cls: 'wb-oc-form', action: paths.compose(), intent: 'compose-derive', token: d.token, fields: { runId: o.runId, call: String(s.call) }, body })}</section></div>`;
}

/* ===================================================================== the tab */
/** A state no read could draw: the frame's title with the tab's own words (6.4). @param {string} state */
function unread(state) {
  const text = state === 'none' ? O.none : state === 'unavailable' ? O.unavailable : state === 'disabled' ? O.disabled : O.needsIdentity;
  return absence(state, { text });
}

/**
 * The Orchestration tab's body (run.orchestration): its state when nothing can be drawn, else the run bar, the canvas or
 * the outline, the kinds, and the derive sheet when one is asked for.
 * @param {any} x the run's page (workbench/operations/runs run) @param {any} d the page's data (its form token)
 */
export function orchestrationTab(x, d) {
  const o = x.orchestration;
  if (!o) return unread(x.state === 'disabled' ? 'disabled' : 'needs-identity');
  if (o.state !== 'ok' && o.state !== 'partial') return html`<p class="wbm-tab-lede">${O.lede}</p>${unread(o.state)}`;
  const k = o.counts;
  const calls = k.calls === 0 ? O.noCalls : k.calls === 1 ? O.countsOne : fill(O.counts, { calls: num(k.calls), capabilities: num(k.capabilities), depth: num(k.depth) });
  const views = html`<nav class="wb-oc-views" aria-label="${O.label}"><a href="${hrefOf(o, { outline: false })}"${o.outline ? '' : raw(' aria-current="page"')}>${icon('canvas', 'wb-i-xs')}<span>${O.canvas}</span></a><a href="${hrefOf(o, { outline: true })}"${o.outline ? raw(' aria-current="page"') : ''}>${icon('outline', 'wb-i-xs')}<span>${O.outline}</span></a></nav>`;
  const work = !o.capturePath && o.work !== undefined ? html`<a class="wb-btn wb-btn-primary wb-btn-sm" href="${hrefOf(o, { derive: o.work })}">${icon('derive', 'wb-i-sm')}${D.action}</a>` : '';
  const bar = html`<div class="wb-oc-bar" role="group" aria-label="${O.label}">
      <span class="wb-oc-sx">${icon('route', 'wb-i-xs')}<span>${calls}</span></span>
      ${o.startedAt ? html`<span class="wb-oc-sx wb-oc-sx-quiet">${icon('clock', 'wb-i-xs')}<span>${fillHtml(O.started, { time: time(o.startedAt) })}</span></span>` : ''}
      <span class="wb-oc-grow"></span>${views}${work}
    </div>`;
  const notes = [
    o.state === 'partial' ? html`<p class="wb-oc-note is-warn">${icon('gap', 'wb-i-xs')}<span>${O.partial}</span></p>` : '',
    o.truncated ? html`<p class="wb-oc-note is-warn">${icon('gap', 'wb-i-xs')}<span>${fill(O.truncated, { count: num(o.cards.length - 1) })}</span></p>` : '',
  ];
  return html`<div class="${cx('wb-oc', o.outline && 'is-outline', o.derive && 'has-sheet')}">
    ${o.derive ? sheet(o, d) : ''}
    <p class="wbm-tab-lede">${O.lede}</p>
    ${bar}${notes}
    <div class="wb-oc-stage"><div class="wb-oc-canvas" tabindex="0" role="region" aria-label="${O.label}">${canvas(o)}</div>${legend(o)}</div>
    ${outline(o)}
    <p class="wb-oc-source">${icon('ledger', 'wb-i-xs')}<span>${O.source}</span></p>
  </div>`;
}

/** The same hierarchy from a saved candidate, with local navigation and no derive action. @param {any} o @param {string} path */
export function capturedOrchestration(o, path) {
  return orchestrationTab({ orchestration: { ...o, capturePath: path } }, {});
}
