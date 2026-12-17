// @ts-check
/**
 * The object tree on the left: the investigation (its documents, cohorts, snapshots, versions and packages), the views that open the whole
 * history, the database as its catalog gives it (every schema and object, the proposed ones marked with the need that adds them), and the
 * engine's sessions. A search finds objects by name or column. Every node opens what it names.
 */
import { esc, icon, btn, field, word, when } from '../ui.js';
import { titleOf } from '../app.js';
import { GLYPH } from '../shell.js';
import GL from '../../data/glyphs.json' with { type: 'json' };

/** Object type → glyph. @type {Record<string, string>} */
const TYPE = { table: 'rows', view: 'eye', procedure: 'act', 'scalar-function': 'calc', 'table-function': 'calc', synonym: 'link', trigger: 'bolt' };

/** @param {any} S @param {any} D */
export function treeOf(S, D) {
  const open = new Set(S.tree.open);
  const node = (/** @type {string} */ key, /** @type {string} */ g, /** @type {string} */ label, /** @type {string} */ body, /** @type {string} */ extra = '') => {
    const on = open.has(key);
    return `<div class="tn${on ? ' open' : ''}">${btn(`tree:${key}`, { treeToggle: key }, `${icon(on ? GL.opened : GL.onward, 'tw')}${icon(g)}<span>${label}</span>${extra}`, 'tn-h', { pressed: on })}${on ? `<div class="tn-b">${body}</div>` : ''}</div>`;
  };
  const leaf = (/** @type {string} */ t, /** @type {any} */ c, /** @type {string} */ g, /** @type {string} */ label, /** @type {string} */ extra = '', /** @type {boolean} */ on = false) => btn(t, c, `${icon(g)}<span>${label}</span>${extra}`, `tleaf${on ? ' on' : ''}`);
  const out = [];
  // The investigation.
  const inv = S.inv;
  const docs = S.tabs.map((/** @type {any} */ x) => leaf(`tree:tab:${x.id}`, { tab: x.id }, GLYPH[x.kind], esc(titleOf(D, x)), '', x.id === S.active)).join('');
  const cohorts = inv.cohorts.map((/** @type {any} */ k, /** @type {number} */ i) => leaf(`tree:cohort:${i}`, { open: { kind: 'explorer', q: { ...k.q, membership: 'frozen', frozenAt: k.at } } }, GL.cohort, esc(k.name), `<em>${k.keys.length}</em>`)).join('');
  const snaps = inv.snapshots.map((/** @type {any} */ k, /** @type {number} */ i) => leaf(`tree:snap:${i}`, { select: { kind: 'snapshot', i } }, GL.snap, esc(k.id), `<em>${k.rows}</em>`)).join('');
  const vers = inv.versions.map((/** @type {any} */ v) => leaf(`tree:version:${v.n}`, { reopen: { version: v.n } }, GL.version, esc(word(D, 'inv.version', { n: v.n })), `<em>${esc(v.digest.slice(7, 15))}</em>`)).join('');
  const pkgs = inv.packages.map((/** @type {any} */ p) => leaf(`tree:package:${p.n}`, { reopen: { package: p.n } }, GL.package, esc(word(D, 'inv.packageN', { n: p.n })), `<em>${p.rows}</em>`)).join('');
  out.push(node('inv', GL.inv, esc(inv.name ?? word(D, 'inv.untitled')), `${field(S, 'invName', { hint: word(D, 'inv.nameHint'), cls: 'tree-f' })}${docs}${cohorts ? `<h5>${esc(word(D, 'tree.cohorts'))}</h5>${cohorts}` : ''}${snaps ? `<h5>${esc(word(D, 'tree.snapshots'))}</h5>${snaps}` : ''}${vers ? `<h5>${esc(word(D, 'tree.versions'))}</h5>${vers}` : ''}${pkgs ? `<h5>${esc(word(D, 'tree.packages'))}</h5>${pkgs}` : ''}`));
  // The views over the whole history.
  const grains = D.grains.order.map((/** @type {string} */ g) => leaf(`tree:grain:${g}`, { open: { kind: 'explorer', scope: 'all', q: { grain: g } } }, D.grains.grains[g].glyph ?? GL.grain, esc(D.grains.grains[g].word))).join('');
  out.push(node('views', GL.views, esc(word(D, 'tree.views')), `${leaf('tree:all', { open: { kind: 'explorer', scope: 'all' } }, GL.all, esc(word(D, 'tree.all')))}${leaf('tree:mine', { open: { kind: 'explorer', scope: 'mine' } }, GL.mine, esc(word(D, 'tree.mine')))}<h5>${esc(word(D, 'tree.grains'))}</h5>${grains}${leaf('tree:claims', { open: { kind: 'claim' } }, GL.claims, esc(word(D, 'tree.claim')))}${leaf('tree:newrun', { open: { kind: 'newrun' } }, GL.newrun, esc(word(D, 'tree.newrun')))}${leaf('tree:agent', { open: { kind: 'session', session: 'assess-dividend-safety' } }, GL.agent, esc(word(D, 'tree.agent')))}`));
  // The database, as its catalog gives it, and what this design proposes.
  const q = String(S.form['tree:q'] ?? '').trim().toLowerCase();
  const objs = [...D.objects.objects.map((/** @type {any} */ o) => ({ ...o, proposed: false })), ...D.proposed.objects.map((/** @type {any} */ o) => ({ ...o, proposed: true }))];
  const hit = (/** @type {any} */ o) => !q || `${o.schema}.${o.name}`.toLowerCase().includes(q) || (o.columns ?? []).some((/** @type {any} */ c) => c.name.toLowerCase().includes(q));
  const schemas = [...new Set(objs.map((o) => o.schema))].sort();
  const dbBody = [`<div class="tree-search">${icon(GL.search)}${field(S, 'tree:q', { hint: word(D, 'tree.search'), cls: 'tree-f' })}</div>`];
  for (const sc of schemas) {
    const mine = objs.filter((o) => o.schema === sc && hit(o));
    if (q && !mine.length) continue;
    const byType = [...new Set(mine.map((o) => o.type))];
    const body = byType.map((ty) => {
      const xs = mine.filter((o) => o.type === ty).sort((a, b) => a.name.localeCompare(b.name));
      return node(`db:${sc}:${ty}`, GL.db, `${esc(word(D, `tree.types.${ty}`))} <em>${xs.length}</em>`, xs.map((o) => leaf(`tree:obj:${o.schema}.${o.name}`, { open: { kind: 'object', object: `${o.schema}.${o.name}` }, select: { kind: 'object', object: `${o.schema}.${o.name}` } }, TYPE[o.type] ?? GL.obj, esc(o.name), `${o.proposed ? `<i class="tag tone-violet" title="${esc(word(D, 'tree.proposedTitle', { need: o.need }))}">${esc(o.need)}</i>` : ''}${o.rows != null && !o.proposed ? `<em title="${esc(word(D, 'tree.rowsTitle'))}">${fmtN(o.rows)}</em>` : ''}`)).join(''));
    }).join('');
    const proposedOnly = mine.every((o) => o.proposed);
    out.push('');
    dbBody.push(q ? `<div class="tn open"><div class="tn-h static">${icon(GL.domain)}<span>${esc(sc)}</span></div><div class="tn-b">${body}</div></div>` : node(`db:${sc}`, GL.domain, `${esc(sc)}${proposedOnly ? ` <i class="tag tone-violet">${esc(word(D, 'tree.proposed'))}</i>` : ''}`, body));
  }
  out.push(node('db', GL.database, `${esc(D.objects.read.database)} <em>${objs.length}</em>`, dbBody.join(''), btn('tree:refresh', { refreshCatalog: true }, icon(GL.refresh), 'tn-a', { title: word(D, 'tree.refresh') })));
  // The engine's sessions.
  const db = S.engine.db;
  const sess = db ? db.sessions() : [];
  out.push(node('sessions', GL.sessions, `${esc(word(D, 'tree.sessions'))} <em>${sess.length}</em>`, sess.length ? sess.map((/** @type {any} */ s) => leaf(`tree:spid:${s.spid}`, { select: { kind: 'session', spid: s.spid } }, s.tran ? GL.lock : GL.link, esc(word(D, 'sql.spid', { spid: s.spid })), `<em>${esc(s.status ?? '')}</em>`)).join('') : `<p class="muted tree-p">${esc(word(D, 'tree.noSessions'))}</p>`));
  return out.join('');
}
/** A count with thousands. @param {number} n */
const fmtN = (n) => n.toLocaleString('en-US');
export { when };
