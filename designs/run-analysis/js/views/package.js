// @ts-check
/**
 * An evidence package, opened: what it holds as it was packed (every cited row with its table, key and what cites it; every query with
 * the rows it returned), its digest checked against its own bytes, every cited row checked against the database by its key, and every
 * query run again beside the observation it was packed with. Nothing here replaces the packed observation: both are kept side by side.
 */
import { esc, icon, btn, word, pill, when, jsonHtml } from '../ui.js';
import GL from '../../data/glyphs.json' with { type: 'json' };

/** A result row's identity, to tell two observations apart. @param {any} r */
const rowId = (r) => JSON.stringify(r);

/** @param {any} S @param {any} D @param {any} t */
export function packageView(S, D, t) {
  const P = D.surface.package;
  const pkg = S.inv.packages.find((/** @type {any} */ p) => p.n === t.package);
  if (!pkg) return { html: `<section class="pkg"><p class="empty">${icon(GL.alert)}${esc(word(D, 'package.missing', { n: t.package }))}</p></section>`, rows: null, complete: null };
  const B = pkg.body;
  const out = [`<section class="pkg">`];
  out.push(`<header class="pkg-head"><div class="pkg-title">${icon(GL.receipt)}<h2>${esc(word(D, 'package.title', { n: pkg.n }))}</h2>${pill(P.frozen, 'cyan')}${S.fresh ? `<span title="${esc(P.freshTitle)}">${pill(P.fresh, 'green')}</span>` : ''}</div>
    <dl class="kv"><dt>${esc(P.name)}</dt><dd>${esc(B.name)}</dd><dt>${esc(P.made)}</dt><dd>${when(D, S, pkg.at, { short: true })}</dd><dt>${esc(P.database)}</dt><dd><code>${esc(B.database)}</code></dd><dt>${esc(P.rows)}</dt><dd>${pkg.rows.toLocaleString('en-US')}</dd><dt>${esc(P.queries)}</dt><dd>${pkg.queries}</dd><dt>${esc(P.size)}</dt><dd>${esc(word(D, 'package.bytes', { n: pkg.bytes.toLocaleString('en-US') }))}</dd><dt>${esc(P.digest)}</dt><dd><code title="${esc(pkg.digest)}">${esc(pkg.digest.slice(0, 27))}</code></dd></dl>
    <div class="pkg-acts">${btn('pkg:verify', { verify: true }, `${icon(GL.verify)}<span>${esc(P.verify)}</span>`, 'tb')}${btn('pkg:reproduce', { reproduce: true }, `${icon(GL.reproduce)}<span>${esc(P.reproduce)}</span>`, 'tb')}</div>
    ${t.verified ? `<p class="note tone-${t.verified.match ? 'green' : 'red'}" data-t="pkg:verified">${icon(t.verified.match ? GL.check : GL.alert)}${esc(t.verified.match ? P.verified : word(D, 'package.tampered', { digest: t.verified.digest.slice(0, 27) }))}</p>` : ''}
    ${t.reproduced ? `<p class="note tone-${t.reproduced.same === B.rows.length ? 'green' : 'amber'}" data-t="pkg:reproduced">${icon(GL.rows)}${esc(word(D, 'package.reproduced', { same: t.reproduced.same, n: B.rows.length, changed: t.reproduced.changed, gone: t.reproduced.gone, at: '' }))}</p>` : ''}</header>`);
  // The cited rows, as packed; each one's state in the database once checked.
  const shown = B.rows.slice(0, D.look.results.rowsShown);
  out.push(`<h4>${icon(GL.cited)}${esc(P.cited)} <em>${B.rows.length}</em></h4><div class="grid-wrap pkg-rows"><table class="grid mini"><thead><tr><th>#</th><th>${esc(P.table)}</th><th>${esc(P.key)}</th><th>${esc(P.citedBy)}</th><th>${esc(P.now)}</th></tr></thead><tbody>${shown.map((/** @type {any} */ r, /** @type {number} */ i) => {
    const st = t.reproduced?.states[i];
    return `<tr class="${t.row === i ? 'on' : ''}"><td>${i + 1}</td><td><code>${esc(r.table)}</code></td><td>${btn(`pkg:row:${i}`, { set: { row: t.row === i ? null : i } }, `<code>${esc(Object.values(r.key ?? {}).map(String).join(' · ').slice(0, 60))}</code>`, 'link', { title: P.rowTitle })}</td><td>${r.cites ? `${icon(GL.explanation)}<span>${esc(word(D, 'package.finding', { subject: r.cites.subject ?? r.cites.prop, finding: r.cites.finding }))}</span>` : `${icon(GL.route)}<code>${esc(String(r.row.run_id ?? '').slice(0, 8))}</code>`}</td><td>${st ? `${pill(P.states[st.state], st.state === 'same' ? 'green' : st.state === 'changed' ? 'amber' : 'red')}${st.cols?.length ? ` <em>${esc(st.cols.join(', '))}</em>` : ''}` : `<span class="muted">${esc(P.notChecked)}</span>`}</td></tr>`;
  }).join('')}</tbody></table></div>${B.rows.length > shown.length ? `<p class="muted">${esc(word(D, 'package.more', { n: B.rows.length - shown.length }))}</p>` : ''}`);
  if (t.row != null && B.rows[t.row] && !(S.layout.rightOpen && S.layout.max == null)) out.push(`<div class="pkg-row" data-t="pkg:row"><h5>${esc(word(D, 'package.rowH', { i: t.row + 1, table: B.rows[t.row].table }))}</h5><pre class="jv mono">${jsonHtml(D, JSON.stringify(B.rows[t.row].row, null, 2))}</pre></div>`);
  // The queries: the packed observation, and the same text run again now beside it.
  out.push(`<h4>${icon(GL.queriesH)}${esc(P.queriesH)} <em>${B.queries.length}</em></h4>`);
  if (!B.queries.length) out.push(`<p class="muted">${esc(P.noQueries)}</p>`);
  B.queries.forEach((/** @type {any} */ q, /** @type {number} */ i) => {
    const packed = (q.results ?? [])[0] ?? null;
    const again = t.reruns?.[i] ?? null;
    const now = again?.results?.[0] ?? null;
    const before = new Set((packed?.rows ?? []).map(rowId));
    const after = new Set((now?.rows ?? []).map(rowId));
    const added = now ? now.rows.filter((/** @type {any} */ r) => !before.has(rowId(r))) : [];
    const gone = packed && now ? packed.rows.filter((/** @type {any} */ r) => !after.has(rowId(r))) : [];
    const same = now ? now.rows.length - added.length : 0;
    const cols = (packed ?? now)?.columns ?? [];
    const head = `<tr><th></th>${cols.map((/** @type {any} */ c) => `<th>${esc(typeof c === 'string' ? c : c.name)}</th>`).join('')}</tr>`;
    const line = (/** @type {any[]} */ r, /** @type {string} */ k) => `<tr class="pk-${k}"><td>${pill(P.marks[k], k === 'added' ? 'green' : k === 'gone' ? 'red' : 'plain')}</td>${r.map((v) => `<td><code>${esc(v == null ? 'NULL' : String(v))}</code></td>`).join('')}</tr>`;
    out.push(`<div class="pkg-q"><pre class="mono">${esc(q.text)}</pre><div class="pkg-obs">
      <div class="obs"><h5>${icon(GL.archive)}${esc(word(D, 'package.packedAt', { at: q.at.slice(0, 19).replace('T', ' ') }))}</h5><b>${esc(word(D, 'package.rowsN', { n: packed?.rows.length ?? 0 }))}</b><code title="${esc(P.obsDigest)}">${esc(q.digest?.slice(0, 19) ?? '')}</code></div>
      <div class="obs">${again ? `<h5>${icon(GL.refresh)}${esc(word(D, 'package.nowAt', { at: again.atText }))}</h5><b>${esc(word(D, 'package.rowsN', { n: now?.rows.length ?? 0 }))}</b><code title="${esc(P.obsDigest)}">${esc(again.digest.slice(0, 19))}</code>` : btn(`pkg:rerun:${i + 1}`, { rerun: i }, `${icon(GL.rerun)}<span>${esc(P.rerun)}</span>`, 'tb primary')}</div></div>
      ${again ? `<p class="note tone-cyan" data-t="pkg:diff:${i + 1}">${icon(GL.difference)}${esc(word(D, 'package.diff', { added: added.length, gone: gone.length, same }))} ${esc(P.both)}</p><div class="grid-wrap"><table class="grid mini">${head}${[...added.map((/** @type {any} */ r) => line(r, 'added')), ...gone.map((/** @type {any} */ r) => line(r, 'gone'))].slice(0, D.look.results.rowsShown).join('')}</table></div>` : ''}</div>`);
  });
  out.push('</section>');
  return { html: out.join(''), rows: word(D, 'package.statusRows', { n: B.rows.length, q: B.queries.length }), complete: true };
}
