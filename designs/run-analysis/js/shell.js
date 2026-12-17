// @ts-check
/**
 * The workspace's frame at 1600 × 1000: the connection strip, the document tabs, the command bar, the object tree on the left, the active
 * document in the middle, the evidence inspector on the right, and the status strip along the bottom; the command palette over it. Every
 * pane can be hidden, resized by its named splitter, maximized and restored; narrow, one pane shows at a time with a switch between them,
 * the context kept. Words are data/surface.json's, commands data/commands.json's.
 */
import { esc, icon, btn, field, word, when, pill } from './ui.js';
import { activeOf, titleOf, dbOf } from './app.js';
import { explorerView } from './views/explorer.js';
import { runView } from './views/run.js';
import { sqlView } from './views/sql.js';
import { claimView } from './views/claim.js';
import { compareView } from './views/compare.js';
import { analyzeView } from './views/analyze.js';
import { newrunView } from './views/newrun.js';
import { sessionView } from './views/session.js';
import { objectView } from './views/object.js';
import { packageView } from './views/package.js';
import { inspectorOf } from './views/inspector.js';
import { treeOf } from './views/tree.js';
import { dockOf } from './dock.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** @type {Record<string, Function>} */
const VIEWS = { explorer: explorerView, run: runView, sql: sqlView, claim: claimView, compare: compareView, analyze: analyzeView, newrun: newrunView, session: sessionView, object: objectView, package: packageView };
/** @type {Record<string, string>} */
export const GLYPH = { explorer: 'history', run: 'route', sql: 'database', claim: 'explanation', compare: 'comparison', analyze: 'trend', newrun: 'play', session: 'chat', object: 'blocks', package: 'receipt' };

/** The whole workspace. @param {any} S @param {any} D @param {any} cache */
export function shell(S, D, cache) {
  const t = activeOf(S);
  const L = S.layout;
  const V = t ? VIEWS[t.kind](S, D, t, cache) : { html: empty(D), rows: null, complete: null };
  const left = L.leftOpen && L.max == null, right = L.rightOpen && L.max == null;
  const cols = L.narrow ? '1fr' : [left ? 'var(--left) 5px' : '', 'minmax(0,1fr)', right ? '5px var(--right)' : ''].filter(Boolean).join(' ');
  const pane = L.narrow ? L.pane : null;
  const out = [];
  out.push(`<div class="ra${L.narrow ? ' is-narrow' : ''}${L.max ? ` max-${L.max}` : ''}" data-kind="${t?.kind ?? ''}">`);
  out.push(strip(S, D));
  out.push(tabs(S, D));
  out.push(commandBar(S, D, t));
  if (L.narrow) out.push(`<div class="narrow-switch seg" role="tablist" aria-label="${esc(word(D, 'shell.panes'))}">${['tree', 'main', 'inspector'].map((p) => btn(`pane:${p}`, { pane: p }, `${icon(p === 'tree' ? GL.sidebar : p === 'main' ? GL.canvas : GL.panelRight)}<span>${esc(word(D, `shell.pane.${p}`))}</span>`, `seg-b${pane === p ? ' on' : ''}`, { role: 'tab', pressed: pane === p })).join('')}</div>`);
  out.push('<div class="ra-stage">');
  out.push(`<div class="ra-body" style="--left:${L.left}px;--right:${L.right}px;grid-template-columns:${cols}">`);
  if ((left && !L.narrow) || pane === 'tree') out.push(`<aside class="tree" aria-label="${esc(word(D, 'tree.aria'))}">${treeOf(S, D)}</aside>${L.narrow ? '' : splitter(D, 'left', L.left)}`);
  if (!L.narrow || pane === 'main') out.push(`<main class="main${t?.detached ? ' is-detached' : ''}" aria-label="${esc(t ? titleOf(D, t) : word(D, 'shell.empty'))}">${t?.detached ? detached(D, t) : V.html}</main>`);
  if ((right && !L.narrow) || pane === 'inspector') out.push(`${L.narrow ? '' : splitter(D, 'right', L.right)}<aside class="insp" aria-label="${esc(word(D, 'inspector.aria'))}">${inspectorOf(S, D)}</aside>`);
  out.push('</div>');
  // The repair agent's dock, beside every view (js/dock.js).
  out.push(dockOf(S, D), '</div>');
  out.push(status(S, D, t, V));
  if (S.palette) out.push(palette(S, D, t));
  if (S.toast) out.push(toast(S, D));
  out.push('</div>');
  return out.join('');
}

/** The connection strip: what the workspace is connected to, as whom, which data it shows, the zone and the clock. @param {any} S @param {any} D */
function strip(S, D) {
  const r = D.objects.read, me = D.fixture.principals.find((/** @type {any} */ p) => p.me);
  return `<header class="strip">
    <div class="brand">${icon(GL.brand)}<b>SideFX</b><span>${esc(word(D, 'shell.product'))}</span></div>
    <div class="conn" title="${esc(word(D, 'shell.connTitle', { server: r.server, database: r.database }))}">${icon(GL.database)}<code>${esc(r.server.split('.')[0])}</code><span class="sl">/</span><b>${esc(r.database)}</b>
      <span class="conn-e">${esc(word(D, 'shell.engine', { compat: D.objects.engine.compatibility }))}</span>${D.objects.engine.readCommittedSnapshot ? `<span class="conn-e">${esc(word(D, 'shell.rcsi'))}</span>` : ''}</div>
    <div class="who">${icon(GL.user)}<span>${esc(me.name)}</span></div>
    <div class="src" title="${esc(word(D, 'shell.sourceTitle', { at: r.at }))}">${pill(word(D, 'shell.catalog'), 'cyan')}${pill(word(D, 'shell.synthetic'), 'amber')}${pill(word(D, 'shell.proposed'), 'violet')}</div>
    <div class="grow"></div>
    <div class="zone seg" role="group" aria-label="${esc(word(D, 'shell.zone'))}">${['utc', 'local'].map((z) => btn(`zone:${z}`, { zone: z }, esc(D.look.zones[z].label), `seg-b${S.zone === z ? ' on' : ''}`, { pressed: S.zone === z })).join('')}
      ${btn('zone:utc-beside', { showUtc: !S.utc }, icon(GL.globe), `seg-b${S.utc ? ' on' : ''}`, { title: word(D, 'shell.utcBeside'), pressed: S.utc, off: S.zone === 'utc' })}</div>
    <div class="clock" title="${esc(word(D, 'shell.clockTitle'))}">${icon(GL.clock)}${when(D, S, S.now, { short: true })}</div>
    ${btn('top:agent', { repair: { open: 'toggle' } }, `${icon(GL.sparkle)}<span>${esc(D.cm.repair.open)}</span>`, `tb${S.repair?.open ? ' on' : ''}`, { pressed: !!S.repair?.open, title: D.cm.repair.panel })}
    ${btn('palette', { palette: true }, `${icon(GL.search)}<span>${esc(word(D, 'shell.palette'))}</span>`, 'tb', { key: 'Ctrl+K' })}
    ${btn('theme', { theme: 'toggle' }, icon(GL.eye), 'tb icon-only', { title: word(D, 'shell.theme') })}
  </header>`;
}

/** The document tabs, each closable and detachable, and the new-document menu. @param {any} S @param {any} D */
function tabs(S, D) {
  const out = S.tabs.map((/** @type {any} */ x) => {
    const on = x.id === S.active;
    const title = titleOf(D, x);
    const sess = x.kind === 'sql' ? `<span class="tab-s">${esc(word(D, 'sql.spid', { spid: x.session }))}</span>` : '';
    const dirty = x.kind === 'sql' && x.runs.length && (S.form[`sql:${x.id}`] ?? '') !== x.runs[x.runs.length - 1].text && x.runs[x.runs.length - 1].whole ? '<i class="dirty" title="edited since it ran"></i>' : '';
    return `<div class="tab${on ? ' on' : ''}${x.detached ? ' detached' : ''}" role="presentation">${btn(`tab:${x.id}`, { tab: x.id }, `${icon(GLYPH[x.kind])}<span class="tab-t">${esc(title)}</span>${sess}${dirty}`, 'tab-b', { role: 'tab', pressed: on, title })}${btn(`detach:${x.id}`, { detach: x.id }, icon(GL.external), 'tab-x', { title: word(D, x.detached ? 'shell.dock' : 'shell.detach') })}${btn(`close:${x.id}`, { close: x.id }, icon(GL.close), 'tab-x', { title: word(D, 'shell.close') })}</div>`;
  });
  const menu = S.menu === 'new' ? `<div class="menu" role="menu">${D.surface.shell.newMenu.map((/** @type {any} */ m) => btn(`new:${m.id}`, { open: m.open }, `${icon(m.glyph)}<span>${esc(m.word)}</span>${m.key ? `<kbd>${esc(m.key)}</kbd>` : ''}`, 'menu-i', { role: 'menuitem' })).join('')}</div>` : '';
  return `<nav class="tabs" role="tablist" aria-label="${esc(word(D, 'shell.tabs'))}">${out.join('')}<div class="tab-new">${btn('new', { menu: S.menu === 'new' ? null : 'new', menuKeep: true }, icon(GL.add), 'tb icon-only', { title: word(D, 'shell.new') })}${menu}</div></nav>`;
}

/** The command bar: the commands the active document offers, each with its key. @param {any} S @param {any} D @param {any} t */
function commandBar(S, D, t) {
  const kind = t?.kind ?? '';
  const mine = D.commands.commands.filter((/** @type {any} */ c) => c.in.includes(kind) && c.bar !== false);
  const L = S.layout;
  const off = (/** @type {any} */ c) => (c.id === 'cancel' ? !(t?.runs?.length && t.runs[t.runs.length - 1].state === 'waiting') : c.id === 'compare' ? (t?.checked?.length ?? 0) < 2 : false);
  const on = (/** @type {any} */ c) => (c.id === 'actual' ? !!t?.actualPlan : c.id === 'results' ? !!t?.resultsOpen : c.id === 'freeze' ? t?.q?.membership === 'frozen' : c.id === 'follow' ? t?.q?.membership === 'live' : false);
  const bar = mine.map((/** @type {any} */ c) => btn(`cmd:${c.id}`, c.cmd, `${icon(c.glyph)}<span>${esc(c.word)}</span>`, `cb${on(c) ? ' on' : ''}`, { key: c.key, off: off(c), title: c.word }));
  const lay = [
    btn('lay:tree', { layout: { left: 'toggle' } }, icon(GL.sidebar), `cb icon-only${L.leftOpen ? ' on' : ''}`, { title: word(D, 'shell.toggleTree'), key: 'Ctrl+Alt+L', pressed: L.leftOpen }),
    btn('lay:max', { max: 'main' }, icon(L.max ? GL.collapse : GL.expand), `cb icon-only${L.max ? ' on' : ''}`, { title: word(D, L.max ? 'shell.restorePane' : 'shell.maxPane'), key: 'Ctrl+Shift+Space', pressed: !!L.max }),
    btn('lay:restore', { layout: { restore: true } }, icon(GL.restart), 'cb icon-only', { title: word(D, 'shell.restoreLayout') }),
    btn('lay:narrow', { narrow: !L.narrow }, icon(L.narrow ? GL.desktop : GL.phone), `cb icon-only${L.narrow ? ' on' : ''}`, { title: word(D, L.narrow ? 'shell.wide' : 'shell.narrow'), pressed: L.narrow }),
    btn('lay:inspector', { layout: { right: 'toggle' } }, icon(GL.panelRight), `cb icon-only${L.rightOpen ? ' on' : ''}`, { title: word(D, 'shell.toggleInspector'), key: 'Ctrl+Alt+I', pressed: L.rightOpen }),
  ];
  return `<div class="cmdbar" role="toolbar" aria-label="${esc(word(D, 'shell.commands'))}">${bar.join('')}<span class="grow"></span>${btn('cmd:save', { saveInvestigation: true }, `${icon(GL.archive)}<span>${esc(word(D, 'inv.save'))}</span>`, 'cb', { key: 'Ctrl+S' })}${btn('cmd:package', { package: true }, `${icon(GL.receipt)}<span>${esc(word(D, 'inv.package'))}</span>`, 'cb')}<span class="cb-sep"></span>${lay.join('')}</div>`;
}

/** A named splitter: drag it, or focus it and use the arrow keys. @param {any} D @param {string} side @param {number} at */
const splitter = (D, side, at) => `<div class="splitter" role="separator" tabindex="0" aria-orientation="vertical" aria-label="${esc(word(D, `shell.splitter.${side}`))}" aria-valuenow="${at}" data-split="${side}" data-t="split:${side}"></div>`;

/** The status strip: database, session, transaction, zone, capture time, rows returned, completeness. @param {any} S @param {any} D @param {any} t @param {any} V */
function status(S, D, t, V) {
  const sess = t?.kind === 'sql' && S.engine.db ? S.engine.db.session(t.session) : null;
  const tran = sess?.tran ? word(D, 'status.tran', { depth: sess.tran.count, iso: sess.isolation }) : sess ? word(D, 'status.noTran', { iso: sess.isolation }) : word(D, 'status.noSession');
  const item = (/** @type {string} */ g, /** @type {string} */ k, /** @type {string} */ v, /** @type {string} */ cls = '') => `<span class="st ${cls}" title="${esc(word(D, `status.${k}`))}">${icon(g)}<span>${v}</span></span>`;
  return `<footer class="status" role="status">
    ${item(GL.database, 'database', esc(D.objects.read.database))}
    ${item(GL.session, 'session', sess ? esc(word(D, 'sql.spid', { spid: t.session })) : esc(word(D, 'status.none')))}
    ${item(GL.transaction, 'transaction', esc(tran), sess?.tran ? 'warn' : '')}
    ${item(GL.zone, 'zone', esc(D.look.zones[S.zone].label))}
    ${item(GL.capture, 'capture', when(D, S, V.at ?? S.now, { short: true }))}
    ${item(GL.rows, 'rows', V.rows == null ? esc(word(D, 'status.none')) : esc(V.rows))}
    ${item(V.complete === false ? GL.gap : GL.verified, 'complete', esc(V.complete == null ? word(D, 'status.none') : V.complete === true ? word(D, 'status.whole') : String(V.complete)), V.complete === true ? 'ok' : V.complete == null ? '' : 'warn')}
    <span class="grow"></span>
    <span class="st sim">${icon(GL.fixture)}<span>${esc(word(D, 'status.simulation'))}</span></span>
  </footer>`;
}

/** The command palette: every command, found by its words, with its key. @param {any} S @param {any} D @param {any} t */
function palette(S, D, t) {
  const q = String(S.form['palette:q'] ?? '').toLowerCase();
  const kind = t?.kind ?? '';
  const all = D.commands.commands.filter((/** @type {any} */ c) => c.in.includes('*') || c.in.includes(kind));
  const found = all.filter((/** @type {any} */ c) => !q || c.word.toLowerCase().includes(q));
  return `<div class="palette-back">${btn('palette:close', { palette: false }, '', 'palette-x', { title: word(D, 'shell.close') })}<div class="palette" role="dialog" aria-label="${esc(word(D, 'shell.palette'))}">
    <div class="pal-in">${icon(GL.search)}${field(S, 'palette:q', { hint: word(D, 'shell.paletteHint') })}</div>
    <div class="pal-list" role="listbox">${found.map((/** @type {any} */ c) => btn(`pal:${c.id}`, c.cmd, `${icon(c.glyph)}<span>${esc(c.word)}</span>${c.key ? `<kbd>${esc(c.key)}</kbd>` : ''}`, 'pal-i', { role: 'option' })).join('') || `<p class="muted">${esc(word(D, 'shell.paletteNone'))}</p>`}</div>
  </div></div>`;
}

/** What a toast says after an action. @param {any} S @param {any} D */
function toast(S, D) {
  const x = S.toast;
  const text = x.kind === 'export' ? word(D, 'toast.export', { rows: x.rows, matched: x.matched, independent: x.independent, digest: x.digest.slice(0, 19), format: x.format }) : x.kind === 'saved' ? word(D, 'toast.saved', { n: x.n, digest: x.digest.slice(0, 19) }) : x.kind === 'package' ? word(D, 'toast.package', { n: x.n, rows: x.rows, digest: x.digest.slice(0, 19) }) : x.kind === 'export-sql' ? word(D, 'toast.exportSql') : x.kind === 'copied' ? word(D, 'toast.copied', { text: String(x.text).length > 48 ? `${String(x.text).slice(0, 48)}…` : x.text }) : x.kind === 'catalog' ? word(D, 'toast.catalog', { at: x.at }) : '';
  const ok = x.kind !== 'export' || x.rows === x.independent;
  return `<div class="toast tone-${ok ? 'green' : 'red'}" role="status" data-t="toast">${icon(ok ? GL.checkCircle : GL.alert)}<span>${esc(text)}</span></div>`;
}

/** No document open. @param {any} D */
const empty = (D) => `<div class="empty">${icon(GL.history, 'big')}<h2>${esc(word(D, 'shell.emptyTitle'))}</h2><p>${esc(word(D, 'shell.emptyBody'))}</p>${btn('empty:explorer', { open: { kind: 'explorer', scope: 'all' } }, `${icon(GL.history)}<span>${esc(word(D, 'tree.all'))}</span>`, 'tb primary')}</div>`;
/** A tab moved to its own window. @param {any} D @param {any} t */
const detached = (D, t) => `<div class="empty">${icon(GL.external, 'big')}<h2>${esc(word(D, 'shell.detachedTitle'))}</h2><p>${esc(word(D, 'shell.detachedBody'))}</p>${btn(`dock:${t.id}`, { detach: t.id }, `${icon(GL.undo)}<span>${esc(word(D, 'shell.dock'))}</span>`, 'tb primary')}</div>`;

export { dbOf };
