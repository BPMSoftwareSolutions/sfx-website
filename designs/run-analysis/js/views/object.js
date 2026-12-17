// @ts-check
/**
 * A database object as the catalog gives it, whether or not any run relationship is known: a table's columns, keys, indexes, foreign keys
 * and checks; a procedure's or function's parameters and its definition, kept by digest; what it references and what references it. A
 * proposed object is marked with the need that adds it. Script it as a query, or open it in SQL Studio on a session of its own.
 */
import { esc, icon, btn, word, pill, when } from '../ui.js';
import { worldOf } from '../app.js';
import { ticksOf } from '../time.js';
import GL from '../../data/glyphs.json' with { type: 'json' };

/** Every object the tree lists: the catalog's and the proposed. @param {any} D */
export const objectsOf = (D) => [...D.objects.objects.map((/** @type {any} */ o) => ({ ...o, proposed: false })), ...D.proposed.objects.map((/** @type {any} */ o) => ({ ...o, proposed: true }))];

/** @param {any} S @param {any} D @param {any} t */
export function objectView(S, D, t) {
  const O = D.surface.object;
  const all = objectsOf(D);
  const o = all.find((x) => `${x.schema}.${x.name}` === t.object);
  if (!o) return { html: `<section class="obj"><p class="empty">${icon(GL.alert)}${esc(word(D, 'object.missing', { name: t.object }))}</p></section>`, rows: null, complete: null };
  const key = `${o.schema}.${o.name}`;
  const W = worldOf(S, D);
  const held = W.tables[key]?.length ?? null;
  const dependents = all.filter((x) => (x.references ?? []).includes(key) || (x.foreignKeys ?? []).some((/** @type {any} */ f) => f.references === key));
  const views = o.type === 'table' ? ['columns', 'indexes', 'keys', 'dependents'] : ['parameters', 'definition', 'references', 'dependents'];
  const view = views.includes(t.view) ? t.view : views[0];
  const cols = o.columns ?? [];
  const select = o.type === 'table' ? `SELECT TOP (100) ${cols.map((/** @type {any} */ c) => `[${c.name}]`).join(', ')}\nFROM [${o.schema}].[${o.name}];` : o.type === 'procedure' ? `DECLARE ${(o.parameters ?? []).filter((/** @type {any} */ p) => p.output).map((/** @type {any} */ p) => `${p.name} ${p.type}${p.type.startsWith('n') ? '(max)' : ''}`).join(', ') || '@rc int'};\nEXEC [${o.schema}].[${o.name}] ${(o.parameters ?? []).map((/** @type {any} */ p) => `${p.name} = ${p.output ? `${p.name} OUTPUT` : 'NULL'}`).join(', ')};` : `SELECT [${o.schema}].[${o.name}](${(o.parameters ?? []).map(() => 'NULL').join(', ')});`;
  const out = [`<section class="obj"><header class="obj-head">${icon(O.typeGlyphs[o.type] ?? GL.cube)}<h2><span class="muted">${esc(o.schema)}.</span>${esc(o.name)}</h2>${pill(O.types[o.type] ?? o.type, 'plain')}${o.proposed ? pill(word(D, 'object.proposed', { need: o.need }), 'violet', o.about ?? '') : ''}
    <dl class="kv">${o.created ? `<dt>${esc(O.created)}</dt><dd>${when(D, S, ticksOf(o.created), { short: true })}</dd>` : ''}${o.modified ? `<dt>${esc(O.modified)}</dt><dd>${when(D, S, ticksOf(o.modified), { short: true })}</dd>` : ''}
    ${o.rows != null ? `<dt>${esc(O.rows)}</dt><dd>${esc(Number(o.rows).toLocaleString('en-US'))} <em class="muted">${esc(word(D, 'object.rowsAt', { at: D.objects.read.at.slice(0, 16).replace('T', ' ') }))}</em></dd>` : ''}
    ${held != null ? `<dt>${esc(O.held)}</dt><dd>${esc(held.toLocaleString('en-US'))} <em class="muted">${esc(O.heldNote)}</em></dd>` : ''}</dl>
    <div class="obj-acts">${btn('obj:script', { open: { kind: 'sql', text: select, title: o.name } }, `${icon(GL.scriptSelect)}<span>${esc(o.type === 'table' ? O.scriptSelect : O.scriptExec)}</span>`, 'tb primary')}
    ${btn('obj:copy', { copy: key }, `${icon(GL.copyName)}<span>${esc(O.copyName)}</span>`, 'tb')}
    ${o.type === 'table' ? btn('obj:explore', { open: { kind: 'sql', text: `SELECT COUNT_BIG(*) AS [rows]\nFROM [${o.schema}].[${o.name}];`, title: o.name } }, `${icon(GL.count)}<span>${esc(O.count)}</span>`, 'tb') : ''}</div>
    ${o.about ? `<p class="note tone-violet">${icon(GL.info)}${esc(o.about)}</p>` : ''}</header>`];
  out.push(`<nav class="seg" role="tablist">${views.map((v) => btn(`obj:view:${v}`, { set: { view: v } }, `${esc(O.views[v])}${v === 'dependents' ? ` <em>${dependents.length}</em>` : ''}`, `seg-b${view === v ? ' on' : ''}`, { role: 'tab', pressed: view === v })).join('')}</nav>`);
  if (view === 'columns') out.push(table([O.col.name, O.col.type, O.col.nullable, O.col.key], cols.map((/** @type {any} */ c) => [`<code>${esc(c.name)}</code>`, `<code>${esc(typeOf(c))}</code>`, c.nullable ? esc(O.yes) : `<b>${esc(O.no)}</b>`, keysOf(o, c.name).map((k) => pill(O.keyKinds[k], k === 'pk' ? 'gold' : 'cyan')).join(' ')])));
  if (view === 'indexes') out.push(table([O.ix.name, O.ix.kind, O.ix.keys, O.ix.includes], (o.indexes ?? []).map((/** @type {any} */ x) => [`<code>${esc(x.name)}</code>`, `${esc(x.kind)}${x.primary ? ` ${pill(O.keyKinds.pk, 'gold')}` : x.unique ? ` ${pill(O.unique, 'cyan')}` : ''}`, x.keys.map((/** @type {string} */ k) => `<code>${esc(k)}</code>`).join(', '), (x.includes ?? []).map((/** @type {string} */ k) => `<code>${esc(k)}</code>`).join(', ')])));
  if (view === 'keys') out.push(table([O.fk.name, O.fk.columns, O.fk.references], (o.foreignKeys ?? []).map((/** @type {any} */ f) => [`<code>${esc(f.name)}</code>`, (f.columns ?? []).map((/** @type {string} */ c) => `<code>${esc(c)}</code>`).join(', '), btn(`obj:ref:${f.references}`, { open: { kind: 'object', object: f.references }, select: { kind: 'object', object: f.references } }, `${icon(GL.rows)}<code>${esc(f.references)}</code>`, 'link')])) + ((o.checks ?? []).length ? `<h4>${esc(O.checks)}</h4>${table([O.fk.name, O.check], o.checks.map((/** @type {any} */ c) => [`<code>${esc(c.name)}</code>`, `<code>${esc(c.definition ?? c.sha256 ?? '')}</code>`]))}` : ''));
  if (view === 'parameters') out.push(table([O.col.name, O.col.type, O.direction], (o.parameters ?? []).map((/** @type {any} */ p) => [`<code>${esc(p.name)}</code>`, `<code>${esc(p.type)}</code>`, p.output ? pill(O.output, 'amber') : esc(O.input)])));
  if (view === 'definition') out.push(o.definition ? `<div class="obj-def"><p>${esc(word(D, 'object.definitionKept', { bytes: Number(o.definition.bytes).toLocaleString('en-US') }))}</p><code class="dg" title="sha256:${esc(o.definition.sha256)}">sha256:${esc(o.definition.sha256)}</code><p class="muted">${icon(GL.definitionWhy)}${esc(O.definitionWhy)}</p></div>` : o.proposed && D.proposed.procedures?.[key] ? `<pre class="jv mono">${esc(D.proposed.procedures[key].body ?? D.proposed.procedures[key])}</pre>` : `<p class="muted">${esc(O.noDefinition)}</p>`);
  if (view === 'references') out.push(listOf(D, o.references ?? [], all));
  if (view === 'dependents') out.push(dependents.length ? listOf(D, dependents.map((x) => `${x.schema}.${x.name}`), all) : `<p class="muted">${esc(O.noDependents)}</p>`);
  out.push(`<h4>${icon(GL.script)}${esc(O.script)}</h4><pre class="jv mono">${esc(select)}</pre></section>`);
  return { html: out.join(''), rows: null, complete: null };
}

/** A column's type as the catalog spells it. @param {any} c */
const typeOf = (c) => `${c.type}${c.length != null ? `(${c.length})` : c.precision != null ? `(${c.precision}${c.scale != null ? `, ${c.scale}` : ''})` : ''}`;
/** The keys a column takes part in: primary, unique, foreign. @param {any} o @param {string} name */
function keysOf(o, name) {
  const k = [];
  if ((o.indexes ?? []).some((/** @type {any} */ x) => x.primary && x.keys.some((/** @type {string} */ y) => y.split(' ')[0] === name))) k.push('pk');
  if ((o.foreignKeys ?? []).some((/** @type {any} */ f) => (f.columns ?? []).includes(name))) k.push('fk');
  return k;
}
/** A plain table of cells already escaped. @param {string[]} head @param {string[][]} rows */
const table = (head, rows) => `<table class="grid mini sticky"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
/** Objects by name, each a link to itself. @param {any} D @param {string[]} names @param {any[]} all */
const listOf = (D, names, all) => `<ul class="obj-list">${names.map((n) => { const x = all.find((y) => `${y.schema}.${y.name}` === n); return `<li>${btn(`obj:go:${n}`, { open: { kind: 'object', object: n }, select: { kind: 'object', object: n } }, `${icon(D.surface.object.typeGlyphs[x?.type] ?? GL.cube)}<code>${esc(n)}</code>${x ? '' : ` <em class="muted">${esc(D.surface.object.notInCatalog)}</em>`}`, 'link')}</li>`; }).join('')}</ul>`;
