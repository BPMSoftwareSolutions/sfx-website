// @ts-check
/**
 * The Identity SQL Studio, as an engineer who knows SSMS expects it: the editor with line numbers over its results, on a session of its own
 * (or one shared with another tab), its transaction state always shown; F5 and Ctrl+E execute the selection or the whole text, Alt+Break
 * cancels, Ctrl+R hides the results. Every result set in its own grid, row counts and messages in order with exact line numbers, estimated
 * and actual plans, the sessions and locks of the engine, and each execution's own text kept apart from later edits. The visual join editor
 * and the text are one document: the diagram is drawn from the text's FROM and JOINs and a change to it rewrites only the words it owns.
 * Any column that names a run, attempt or event opens it. The engine is the design's own (js/sql/engine.js), standing in for Azure SQL.
 * Beside the editor, the agent composes a query from the person's words or repairs one the database refused, every draft checked by the
 * harness before it is offered (js/views/sqlagent.js, js/sqlagent.js).
 */
import { esc, icon, btn, field, word, when, pill, toneOf } from '../ui.js';
import { dbOf } from '../app.js';
import { agentPane } from './sqlagent.js';
import GL from '../../data/glyphs.json' with { type: 'json' };

/** @param {any} S @param {any} D @param {any} t */
export function sqlView(S, D, t) {
  const Q = D.surface.sql;
  const db = dbOf(S, D);
  const sess = db.session(t.session);
  const text = S.form[`sql:${t.id}`] ?? '';
  const last = t.runs[t.runs.length - 1] ?? null;
  const waiting = last?.state === 'waiting';
  const edited = last && last.whole && last.text !== text;
  const shared = S.tabs.filter((/** @type {any} */ x) => x.kind === 'sql' && x.session === t.session).length > 1;
  const out = [`<section class="sq${t.resultsOpen ? '' : ' no-results'}${t.agent?.open ? ' with-agent' : ''} split-${S.layout.split}">`];
  out.push(`<div class="sq-bar">
    <span class="sq-target">${icon(GL.database)}<b>${esc(D.objects.read.database)}</b></span>
    <span class="sq-sess" title="${esc(Q.sessionTitle)}">${icon(GL.link)}<code>${esc(word(D, 'sql.spid', { spid: t.session }))}</code><span>${esc(sess.login)}</span>${shared ? pill(Q.shared, 'violet') : ''}</span>
    <span class="sq-tran">${icon(GL.lock)}${sess.tran ? pill(word(D, 'sql.tranOpen', { n: sess.tran.count }), 'amber') : pill(Q.noTran, 'plain')}<span class="muted">${esc(sess.isolation)}</span></span>
    ${waiting ? `<span class="sq-wait">${pill(Q.waiting, 'amber')}${esc(word(D, 'sql.waitingOn', { spid: last.answers[last.answers.length - 1]?.waiting?.blockedBy ?? '?', wait: last.answers[last.answers.length - 1]?.waiting?.waitType ?? '' }))}</span>` : ''}
    <span class="grow"></span>
    <span class="sq-opt">${icon(GL.timeoutNone)}${esc(Q.timeoutNone)}</span><span class="sq-opt">${icon(GL.streaming)}${esc(Q.streaming)}</span>
    ${t.from ? btn('sql:from', { tab: t.from.tab }, `${icon(GL.undo)}<span>${esc(word(D, 'sql.backTo', { view: t.from.title }))}</span>`, 'link') : ''}
  </div>`);
  out.push(`<div class="sq-split" style="--res:${S.layout.results}">`);
  // Editor or diagram: one document.
  const mode = t.editor ?? 'text';
  out.push(`<div class="sq-ed"><div class="sq-edbar"><div class="seg sm">${['text', 'diagram'].map((m) => btn(`ed:${m}`, { set: { editor: m } }, `${icon(m === 'text' ? GL.braces : GL.relations)}<span>${esc(Q.editors[m])}</span>`, `seg-b${mode === m ? ' on' : ''}`, { pressed: mode === m })).join('')}</div>
    ${t.sel ? `<span class="sq-selinfo">${icon(GL.pointer)}${esc(word(D, 'sql.selected', { n: t.sel[1] - t.sel[0] }))}${btn('sel:clear', { selectText: null }, icon(GL.close), 'tb icon-only sm', { title: Q.clearSel })}</span>` : ''}
    ${edited ? `<span class="sq-dirty" title="${esc(Q.editedTitle)}">${icon(GL.edited)}${esc(Q.edited)}</span>` : ''}
    <span class="grow"></span>
    <label class="sel-l">${esc(Q.snippet)} <select data-t="snippet" data-cmd-select="snippet"><option value="">${esc(Q.snippetPick)}</option>${Object.keys(D.surface.sql.snippets).map((k) => `<option value="${esc(k)}">${esc(Q.snippetWords[k] ?? k)}</option>`).join('')}</select></label>
    ${btn('format', { format: true }, icon(GL.outline), 'tb icon-only sm', { title: Q.format, key: 'Ctrl+K Ctrl+D' })}
    ${btn('sq:agent', { agentPane: 'toggle' }, `${icon(GL.sqlAgent)}<span>${esc(D.surface.sqlAgent.title)}</span>`, `tb sm${t.agent?.open ? ' on' : ''}`, { title: D.surface.sqlAgent.toggle, key: 'Ctrl+I', pressed: !!t.agent?.open })}
  </div>`);
  if (mode === 'diagram') out.push(diagramOf(S, D, t, text));
  else {
    const lines = text.split('\n');
    const errLine = last?.answers.flatMap((/** @type {any} */ a) => a.messages ?? []).find((/** @type {any} */ m) => m.kind === 'error')?.line ?? null;
    const errAbs = errLine != null && last ? errLine : null;
    out.push(`<div class="sq-code"><ol class="gutter" aria-hidden="true">${lines.map((_, i) => `<li class="${errAbs === i + 1 ? 'err' : ''}">${i + 1}</li>`).join('')}</ol>${field(S, `sql:${t.id}`, { area: Math.max(12, lines.length + 2), mono: true, cls: 'sql-text', hint: Q.hint })}</div>`);
  }
  out.push('</div>');
  // Results.
  if (t.resultsOpen) out.push(`<div class="splitter h" role="separator" tabindex="0" aria-orientation="horizontal" aria-label="${esc(Q.splitter)}" data-split="results" data-t="split:results"></div>${resultsOf(S, D, t, db)}`);
  out.push('</div>');
  if (t.agent?.open) out.push(agentPane(S, D, t));
  out.push('</section>');
  const rows = last ? last.answers.reduce((/** @type {number} */ s, /** @type {any} */ a) => s + (a.results ?? []).reduce((/** @type {number} */ k, /** @type {any} */ r) => k + r.rows.length, 0), 0) : null;
  return { html: out.join(''), rows: rows == null ? null : word(D, 'sql.statusRows', { n: rows.toLocaleString('en-US') }), complete: last ? (last.state === 'done' ? true : D.surface.words[last.state] ?? last.state) : null, at: last?.at ?? S.now };
}

/** The results pane: each execution's result sets, messages, plan, the engine's sessions and locks, and the history. @param {any} S @param {any} D @param {any} t @param {any} db */
function resultsOf(S, D, t, db) {
  const Q = D.surface.sql;
  const last = t.runs[t.runs.length - 1] ?? null;
  const sets = last ? last.answers.flatMap((/** @type {any} */ a, /** @type {number} */ ai) => (a.results ?? []).map((/** @type {any} */ r, /** @type {number} */ ri) => ({ ...r, ai, ri, line: a.line }))) : [];
  const msgs = last ? last.answers.flatMap((/** @type {any} */ a) => (a.messages ?? []).map((/** @type {any} */ m) => ({ ...m, line: m.line != null ? m.line + (a.line - 1) : null }))) : [];
  const errs = msgs.filter((/** @type {any} */ m) => m.kind === 'error').length;
  const plans = last ? last.answers.flatMap((/** @type {any} */ a) => a.plans ?? []) : [];
  const tabs = [['results', GL.results, word(D, 'sql.resultsN', { n: sets.length })], ['messages', errs ? GL.messagesFailed : GL.messages, word(D, 'sql.messagesN', { n: msgs.length })], ['plan', GL.plan, Q.plan], ['sessions', GL.sessions, Q.sessions], ['history', GL.history, word(D, 'sql.historyN', { n: t.runs.length })]];
  const head = `<div class="sq-rtabs" role="tablist">${tabs.map(([k, g, w]) => btn(`res:${k}`, { resultsView: k }, `${icon(g)}<span>${esc(w)}</span>`, `seg-b${t.view === k ? ' on' : ''}${k === 'messages' && errs ? ' bad' : ''}`, { role: 'tab', pressed: t.view === k })).join('')}<span class="grow"></span>${last ? `<span class="sq-exec">${esc(word(D, 'sql.executed', { n: last.n, spid: last.session }))} ${when(D, S, last.at, { short: true })} ${pill(D.surface.words[last.state] ?? last.state, toneOf(last.state === 'done' ? (errs ? 'failed' : 'ok') : last.state === 'waiting' ? 'active' : 'failed'))}${last.whole ? '' : pill(Q.selection, 'cyan')}</span>` : ''}</div>`;
  let body = '';
  if (t.view === 'results') body = !last ? `<p class="muted pad">${esc(Q.noRun)}</p>` : sets.length ? sets.map((r, i) => gridOf(S, D, t, r, i)).join('') : `<p class="muted pad">${esc(Q.noResults)}</p>`;
  if (t.view === 'messages') body = `<pre class="msgs mono">${msgs.map((/** @type {any} */ m) => (m.kind === 'error' ? `<span class="m-err">${esc(m.header?.replace(/Line \d+/, `Line ${m.line}`) ?? '')}\n${esc(m.text)}</span>` : `<span class="m-${esc(m.kind)}">${esc(m.text)}</span>`)).join('\n') || esc(Q.noMessages)}${last ? `\n\n<span class="m-info">${esc(word(D, 'sql.completionAt'))} ${when(D, S, last.at)}</span>` : ''}${last?.state === 'canceled' ? `\n<span class="m-err">${esc(Q.canceledMsg)}</span>` : ''}</pre>${errs ? `<div class="msg-acts">${btn('msg:repair', { agentRepair: true }, `${icon(GL.repairAsk)}<span>${esc(D.surface.sqlAgent.repairAsk)}</span>`, 'tb sm', { title: D.surface.sqlAgent.repairTitle })}</div>` : ''}`;
  if (t.view === 'plan') body = plans.length ? `<div class="plans">${plans.map((/** @type {any} */ p, /** @type {number} */ i) => `<div class="plan"><h5>${esc(word(D, 'sql.planOf', { n: p.statement ?? i + 1, kind: last.plan === 'estimated' ? Q.estimated : Q.actual }))}</h5>${planNode(D, p, last.plan !== 'estimated')}</div>`).join('')}</div>` : `<p class="muted pad">${esc(Q.noPlan)}</p>`;
  if (t.view === 'sessions') body = sessionsOf(S, D, t, db);
  if (t.view === 'history') body = `<ol class="hist">${t.runs.map((/** @type {any} */ r) => `<li>${when(D, S, r.at, { short: true })} <code>${esc(word(D, 'sql.spid', { spid: r.session }))}</code> ${pill(D.surface.words[r.state] ?? r.state, toneOf(r.state === 'done' ? 'ok' : r.state === 'waiting' ? 'active' : 'failed'))} ${r.whole ? '' : pill(Q.selection, 'cyan')}<pre class="mono">${esc(r.text)}</pre>${Object.keys(r.bindings ?? {}).length ? `<p class="muted">${esc(Q.bindings)} ${Object.entries(r.bindings).map(([k, v]) => `<code>${esc(k)}=${esc(v)}</code>`).join(' ')}</p>` : ''}</li>`).reverse().join('')}</ol>`;
  return `<div class="sq-res">${head}<div class="sq-rbody">${body}</div></div>`;
}

/** One result set as a grid: every row (duplicates kept), each column's type, any id that names a run, attempt or event a door to it. @param {any} S @param {any} D @param {any} t @param {any} r @param {number} i */
function gridOf(S, D, t, r, i) {
  const Q = D.surface.sql;
  const cols = r.columns.map((/** @type {any} */ c) => c.name.toLowerCase());
  const runCol = cols.findIndex((/** @type {string} */ c) => c === 'run_id' || c === 'holder_run_id' || c === 'said_by_run_id');
  const attCol = cols.indexOf('attempt');
  const curCol = cols.findIndex((/** @type {string} */ c) => c === 'cursor_id' || c === 'first_cursor');
  const shown = r.rows.slice(0, D.look.results.rowsShown);
  const map = runCol >= 0 ? (attCol >= 0 ? Q.mapAttempt : curCol >= 0 ? Q.mapEvent : Q.mapRun) : null;
  const sel = S.sel?.kind === 'cell' && S.sel.tab === t.id && S.sel.set === i ? S.sel : null;
  return `<div class="rset"><div class="rset-h"><b>${esc(word(D, 'sql.resultN', { n: i + 1 }))}</b><span>${esc(word(D, 'sql.rowsN', { n: r.rows.length.toLocaleString('en-US') }))}</span>${map ? `<span class="map">${icon(GL.link)}${esc(map)}</span>` : `<span class="muted">${esc(Q.noMap)}</span>`}<span class="grow"></span>${btn(`pin:${i}`, { pin: { result: i } }, `${icon(GL.pin)}<span>${esc(Q.pin)}</span>`, 'tb sm')}${btn(`copy:${i}`, { copy: `result ${i + 1}` }, `${icon(GL.copyHeaders)}<span>${esc(Q.copyHeaders)}</span>`, 'tb sm')}${btn(`export:${i}`, { export: true }, `${icon(GL.exportStream)}<span>${esc(Q.exportStream)}</span>`, 'tb sm')}</div>
  <div class="grid-wrap"><table class="grid sqlg"><thead><tr><th class="rn">#</th>${r.columns.map((/** @type {any} */ c) => `<th><span>${esc(c.name || Q.noName)}</span><em>${esc(c.type)}</em></th>`).join('')}</tr></thead><tbody>${shown.map((/** @type {any[]} */ row, /** @type {number} */ ri) => `<tr>${`<td class="rn">${ri + 1}</td>`}${row.map((v, ci) => {
    const s = v == null ? 'NULL' : String(v);
    const on = sel && sel.row === ri && sel.col === ci;
    const open = ci === runCol && v != null ? btn(`open:${i}:${ri}`, { open: { kind: 'run', run: String(v), ...(curCol >= 0 && row[curCol] != null ? { cursor: Number(row[curCol]) } : {}), ...(attCol >= 0 ? { attempt: Number(row[attCol]) } : {}) } }, icon(GL.route), 'cf show', { title: Q.openRun }) : '';
    return `<td class="${v == null ? 'null' : typeof v === 'number' ? 'num' : ''}${on ? ' on' : ''}">${btn(`cell:${i}:${ri}:${ci}`, { select: { kind: 'cell', tab: t.id, run: t.runs.length - 1, set: i, row: ri, col: ci } }, esc(s.length > D.look.results.cellMax ? `${s.slice(0, D.look.results.cellMax)}…` : s), 'cell-b mono')}${open}</td>`;
  }).join('')}</tr>`).join('')}</tbody></table></div>${r.rows.length > shown.length ? `<p class="muted">${esc(word(D, 'sql.moreRows', { shown: shown.length, n: r.rows.length.toLocaleString('en-US') }))}</p>` : ''}</div>`;
}

/** A plan operator and its children: estimated against actual rows, cost share, predicate. @param {any} D @param {any} p @param {boolean} actual */
function planNode(D, p, actual) {
  const off = actual && p.actualRows != null && p.estimatedRows > 0 ? p.actualRows / p.estimatedRows : 1;
  const warn = actual && (off > 10 || off < 0.1);
  return `<div class="pn"><div class="pn-op${warn ? ' warn' : ''}"><b>${esc(p.op)}</b>${p.logical ? `<span>${esc(p.logical)}</span>` : ''}${p.object ? `<code>${esc(p.object)}</code>` : ''}<span class="cost" style="--c:${Math.round((p.costShare ?? 0) * 100)}%"><i></i>${Math.round((p.costShare ?? 0) * 100)}%</span>
    <span class="rows">${esc(word(D, 'sql.estRows', { n: p.estimatedRows }))}${actual && p.actualRows != null ? ` · ${esc(word(D, 'sql.actRows', { n: p.actualRows }))}` : ''}</span>${p.predicate ? `<code class="pred">${esc(p.predicate)}</code>` : ''}</div>${(p.children ?? []).length ? `<div class="pn-kids">${p.children.map((/** @type {any} */ c) => planNode(D, c, actual)).join('')}</div>` : ''}</div>`;
}

/** The engine's sessions, requests, waits and locks, now: who blocks whom, on what, and the actions an engineer can take. @param {any} S @param {any} D @param {any} t @param {any} db */
function sessionsOf(S, D, t, db) {
  const Q = D.surface.sql;
  const ss = db.sessions();
  const locks = db.locks();
  return `<div class="sess"><table class="grid"><thead><tr><th>${esc(Q.cols.spid)}</th><th>${esc(Q.cols.login)}</th><th>${esc(Q.cols.program)}</th><th>${esc(Q.cols.status)}</th><th>${esc(Q.cols.tran)}</th><th>${esc(Q.cols.isolation)}</th><th>${esc(Q.cols.blockedBy)}</th><th>${esc(Q.cols.wait)}</th><th></th></tr></thead><tbody>${ss.map((/** @type {any} */ s) => `<tr class="${s.spid === t.session ? 'on' : ''}"><td><code>${s.spid}</code></td><td>${esc(s.login)}</td><td>${esc(s.program)}</td><td>${pill(s.status, s.waitingOn ? 'amber' : 'plain')}</td><td>${s.openTran}</td><td>${esc(s.isolation)}</td><td>${s.waitingOn ? `<code>${s.waitingOn.spid}</code>` : ''}</td><td>${s.waitingOn ? `<code>${esc(s.waitingOn.waitType)}</code> <code class="res">${esc(s.waitingOn.resource)}</code>` : ''}</td><td>${s.spid !== t.session ? btn(`kill:${s.spid}`, { insert: `\nKILL ${s.spid};` }, `${icon(GL.kill)}<span>${esc(Q.kill)}</span>`, 'link') : ''}</td></tr>`).join('')}</tbody></table>
  <h5>${esc(word(D, 'sql.locksN', { n: locks.length }))}</h5><table class="grid"><thead><tr><th>${esc(Q.cols.spid)}</th><th>${esc(Q.cols.resource)}</th><th>${esc(Q.cols.mode)}</th><th>${esc(Q.cols.lockStatus)}</th></tr></thead><tbody>${locks.map((/** @type {any} */ l) => `<tr><td><code>${l.spid}</code></td><td><code class="res">${esc(l.resource)}</code></td><td><code>${esc(l.mode)}</code></td><td>${pill(l.status, l.status === 'WAIT' ? 'amber' : 'green')}</td></tr>`).join('') || `<tr><td colspan="4" class="none">${esc(Q.noLocks)}</td></tr>`}</tbody></table></div>`;
}

/**
 * The FROM and JOINs of a statement, as the diagram draws them: each table or apply with its alias, each join with its kind and predicate,
 * and where in the text its kind is written, so the diagram changes only those words. @param {string} text
 */
export function joinsOf(text) {
  /** @type {any[]} */
  const items = [];
  const re = /\b(FROM|(?:(LEFT|RIGHT|FULL)(?:\s+OUTER)?|INNER|CROSS)?\s*JOIN|(CROSS|OUTER)\s+APPLY)\s+([\w.[\]#]+)(?:\s+(?:AS\s+)?(?!ON\b|WHERE\b|LEFT\b|RIGHT\b|INNER\b|FULL\b|CROSS\b|OUTER\b|JOIN\b|GROUP\b|ORDER\b)(\w+))?(?:\s+ON\s+([\s\S]*?)(?=\b(?:LEFT|RIGHT|FULL|INNER|CROSS|OUTER|JOIN|WHERE|GROUP|ORDER|UNION|OFFSET|HAVING)\b|;|$))?/gi;
  let m;
  while ((m = re.exec(text))) {
    const word = m[1].toUpperCase().replace(/\s+/g, ' ');
    if (word === 'FROM' && /\(\s*$/.test(text.slice(0, m.index))) continue;
    const kind = word === 'FROM' ? 'from' : /APPLY/.test(word) ? word.toLowerCase().replace(' ', '-') : word.startsWith('LEFT') ? 'left' : word.startsWith('RIGHT') ? 'right' : word.startsWith('FULL') ? 'full' : word.startsWith('CROSS') ? 'cross' : 'inner';
    const table = m[4].replace(/[[\]]/g, '');
    items.push({ kind, at: m.index, len: m[1].length, table, alias: m[5] ?? table.split('.').pop(), on: (m[6] ?? '').trim() || null });
  }
  return items;
}
/** What the diagram can't draw and keeps verbatim. @param {string} text */
const verbatimOf = (text) => [/\bWITH\s+\w+\s+AS\s*\(/i.test(text) ? 'cte' : null, /\(\s*SELECT\b/i.test(text) ? 'subquery' : null, /\bOVER\s*\(/i.test(text) ? 'window' : null, /\bUNION\b/i.test(text) ? 'union' : null, /\bOPENJSON\b/i.test(text) ? 'json' : null].filter(Boolean);

/** The visual join editor: the statement's tables, their columns as the catalog has them, the joins with kind, predicate and cardinality. @param {any} S @param {any} D @param {any} t @param {string} text */
function diagramOf(S, D, t, text) {
  const Q = D.surface.sql.diagram;
  const J = joinsOf(text);
  const objs = [...D.objects.objects, ...D.proposed.objects];
  const find = (/** @type {string} */ n) => objs.find((/** @type {any} */ o) => `${o.schema}.${o.name}`.toLowerCase() === n.replace(/[[\]]/g, '').toLowerCase());
  if (!J.length) return `<div class="jd empty-lens">${icon(GL.none)}<span>${esc(Q.none)}</span></div>`;
  const boxes = J.map((j, i) => {
    const o = find(j.table);
    const cols = o?.columns?.slice(0, 9) ?? [];
    const card = i === 0 ? '' : cardinalityOf(D, J[0], j, objs);
    const kinds = ['inner', 'left', 'right', 'full', 'cross'].map((k) => btn(`jk:${i}:${k}`, { joinKind: { index: i, kind: k } }, esc(Q.kinds[k]), `seg-b${j.kind === k ? ' on' : ''}`, { pressed: j.kind === k })).join('');
    return `<div class="jb${o?.need ? ' proposed' : ''}" data-t="table:${esc(j.alias)}">
      <div class="jb-h">${icon(o ? GL.rows : GL.calc)}<b>${esc(j.table)}</b><em>${esc(j.alias)}</em>${o?.need ? `<i class="tag tone-violet">${esc(o.need)}</i>` : ''}</div>
      ${i ? `<div class="jb-j"><div class="seg sm">${j.kind.includes('apply') ? `<span class="seg-b on">${esc(Q.kinds[j.kind] ?? j.kind)}</span>` : kinds}</div>${j.on ? `<code>${esc(j.on)}</code>` : ''}${card ? `<span class="card">${esc(card)}</span>` : ''}</div>` : `<div class="jb-j muted">${esc(Q.root)}</div>`}
      <ul>${cols.map((/** @type {any} */ c) => `<li><code>${esc(c.name)}</code><em>${esc(c.type)}</em></li>`).join('')}${(o?.columns?.length ?? 0) > 9 ? `<li class="muted">${esc(word(D, 'sql.diagram.more', { n: o.columns.length - 9 }))}</li>` : ''}</ul>
    </div>`;
  });
  const keep = verbatimOf(text);
  const suggest = suggestOf(D, J, objs);
  return `<div class="jd"><div class="jd-row">${boxes.join(`<span class="jd-arrow">${icon(GL.arrowRight)}</span>`)}</div>
    ${keep.length ? `<p class="note tone-cyan">${icon(GL.braces)}${esc(word(D, 'sql.diagram.verbatim', { parts: keep.map((k) => Q.parts[/** @type {string} */ (k)]).join(', ') }))}</p>` : ''}
    ${suggest.length ? `<div class="jd-add"><span>${esc(Q.add)}</span>${suggest.map((s, i) => btn(`addjoin:${i}`, { addJoin: s }, `${icon(GL.add)}<code>${esc(s.table)}</code><span>${esc(s.on)}</span>`, 'tb sm')).join('')}</div>` : ''}</div>`;
}
/** A join's cardinality from the catalog's keys: one-to-one, one-to-many, many-to-one. @param {any} D @param {any} a @param {any} b @param {any[]} objs */
function cardinalityOf(D, a, b, objs) {
  const ob = objs.find((/** @type {any} */ o) => `${o.schema}.${o.name}`.toLowerCase() === b.table.toLowerCase());
  const pk = ob?.indexes?.find((/** @type {any} */ i) => i.primary)?.keys ?? [];
  const onCols = [...String(b.on ?? '').matchAll(new RegExp(`\\b${b.alias}\\.(\\w+)`, 'gi'))].map((m) => m[1].toLowerCase());
  const unique = pk.length && pk.every((/** @type {string} */ k) => onCols.includes(k.toLowerCase()));
  return unique ? D.surface.sql.diagram.toOne : D.surface.sql.diagram.toMany;
}
/**
 * Joins the catalog suggests from what's drawn: first the drawn tables' foreign keys, each joined on its own columns, then the tables that
 * hold the root's run_id, joined on it. Each gets a short alias of its own. @param {any} D @param {any[]} J @param {any[]} objs
 */
function suggestOf(D, J, objs) {
  const have = new Set(J.map((j) => j.table.toLowerCase()));
  const aliases = new Set(J.map((j) => String(j.alias).toLowerCase()));
  const objOf = (/** @type {string} */ n) => objs.find((/** @type {any} */ o) => `${o.schema}.${o.name}`.toLowerCase() === n.toLowerCase());
  const aliasOf = (/** @type {string} */ n) => { const base = n.split('.').pop().split('_').map((x) => x[0]).join(''); let a = base, k = 2; while (aliases.has(a)) a = `${base}${k++}`; aliases.add(a); return a; };
  /** @type {any[]} */
  const out = [];
  for (const j of J) for (const fk of objOf(j.table)?.foreignKeys ?? []) {
    if (have.has(fk.references.toLowerCase())) continue;
    have.add(fk.references.toLowerCase());
    const alias = aliasOf(fk.references);
    out.push({ table: fk.references, alias, kind: 'inner', on: fk.columns.map((/** @type {string} */ c, /** @type {number} */ i) => `${alias}.${fk.refColumns[i]} = ${j.alias}.${c}`).join(' AND ') });
  }
  const root = J[0];
  if (objOf(root.table)?.columns?.some((/** @type {any} */ c) => c.name === 'run_id')) for (const n of D.surface.sql.diagram.suggest) {
    if (have.has(n.toLowerCase()) || !objOf(n)?.columns?.some((/** @type {any} */ c) => c.name === 'run_id')) continue;
    have.add(n.toLowerCase());
    const alias = aliasOf(n);
    out.push({ table: n, alias, kind: 'left', on: `${alias}.run_id = ${root.alias}.run_id` });
  }
  return out;
}
export { field };
