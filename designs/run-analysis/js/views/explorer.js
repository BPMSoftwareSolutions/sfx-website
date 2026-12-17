// @ts-check
/**
 * The Run Explorer: the whole database's history at a grain (runs by default), with no owner predicate, hidden limit or sampling. Its head
 * holds scope, grain and search, which suggests as the person types (searching ids and words, or filtering by the capabilities whose id
 * starts with or contains the text, each counted); its filter row the time field and range (quick, picked on a calendar with the time to the
 * tick, or typed, in the zone shown with an ambiguous wall time resolved by offset, or recurring hours and weekdays), every filter as a
 * removable chip, membership live or frozen, and grouping; its summary the
 * exact count matched beside what is loaded and the distinct runs, and a collapsible chart of the matched population by day; then the grid,
 * every cell a filter, every id a door; then continuation, selection across pages and what to do with the rows.
 */
import { esc, icon, btn, field, word, when, dur, idOf, toneOf, pill, chip } from '../ui.js';
import { answer, suggestOf, daysOf, ROLLING } from '../runs.js';
import { worldOf } from '../app.js';
import { fromWall, wall, ticksOf, PER_DAY, iso7 } from '../time.js';
import { partsOf, weeksOf, addDays, lengthOf } from '../when.js';
import GL from '../../data/glyphs.json' with { type: 'json' };

/** @param {any} S @param {any} D @param {any} t */
export function explorerView(S, D, t) {
  const W = worldOf(S, D);
  const q = { ...t.q, zone: S.zone };
  const A = answer(W, D, q, S.now);
  const G = D.grains.grains[q.grain];
  const X = D.surface.explorer;
  const cols = G.columns.filter((/** @type {any} */ c) => (t.cols?.[c.id] ?? c.show));
  const out = [];
  out.push(`<section class="ex" data-grain="${esc(q.grain)}">`);
  // Head: scope, grain, search.
  out.push(`<div class="ex-head">
    <div class="seg" role="group" aria-label="${esc(X.scopeAria)}">${['all', 'mine'].map((s) => btn(`scope:${s}`, { scope: s }, `${icon(s === 'all' ? GL.all : GL.mine)}<span>${esc(s === 'all' ? X.all : X.mine)}</span>`, `seg-b${q.scope === s ? ' on' : ''}`, { pressed: q.scope === s })).join('')}</div>
    <div class="seg grains" role="tablist" aria-label="${esc(X.grainAria)}">${D.grains.order.map((/** @type {string} */ g) => btn(`grain:${g}`, { grain: g }, esc(D.grains.grains[g].word), `seg-b${q.grain === g ? ' on' : ''}`, { role: 'tab', pressed: q.grain === g })).join('')}</div>
    <form class="ex-search" data-submit="${esc(JSON.stringify({ searchEnter: true }))}">${icon(GL.search)}${searchBox(S, D, t, q, W)}${btn('search', { search: true }, esc(X.find), 'tb')}${q.search ? btn('search:clear', { search: '' }, icon(GL.close), 'tb icon-only', { title: X.clearSearch }) : ''}</form>
  </div>`);
  // Filters: time, chips, membership, grouping.
  out.push(`<div class="ex-filters">${timeRow(S, D, t, q)}</div>`);
  const chips = chipsOf(S, D, t, q);
  out.push(`<div class="ex-chips">${chips || `<span class="muted">${esc(X.noFilters)}</span>`}${chips ? btn('filters:clear', { clearScope: true }, `${icon(GL.close)}<span>${esc(X.clearAll)}</span>`, 'link') : ''}
    <span class="grow"></span>
    <span class="memb">${q.membership === 'frozen' ? `${pill(X.frozen, 'cyan')} ${when(D, S, q.frozenAt, { short: true })} ${btn('follow', { freeze: false }, `${icon(GL.follow)}<span>${esc(X.follow)}</span>`, 'tb')}` : `${pill(X.live, 'blue')} ${btn('freeze', { freeze: true }, `${icon(GL.freeze)}<span>${esc(X.freeze)}</span>`, 'tb')}`}</span>
    <label class="sel-l">${esc(X.group)} <select data-t="group" data-cmd-select="group">${['', ...G.groups ?? []].map((g) => `<option value="${esc(g)}"${(q.group ?? '') === g ? ' selected' : ''}>${esc(g ? X.groups[g] ?? g : X.noGroup)}</option>`).join('')}</select></label>
  </div>`);
  // Summary and chart.
  const sub = [`<b class="n" data-t="matched">${A.matched.toLocaleString('en-US')}</b> <span>${esc(X.matched)}</span>`, `<span>${esc(word(D, 'explorer.loaded', { loaded: (A.start + A.loaded).toLocaleString('en-US'), from: (A.start + 1).toLocaleString('en-US') }))}</span>`];
  if (q.grain !== 'runs' && q.grain !== 'sessions' && q.grain !== 'claims') sub.push(`<span>${esc(word(D, 'explorer.distinct', { n: A.distinct.toLocaleString('en-US') }))}</span>`);
  sub.push(`<span class="muted">${esc(X.asOf)} ${when(D, S, A.at, { short: true })}</span>`);
  if (t.checked.length) sub.push(`<span class="checked">${esc(word(D, 'explorer.checked', { n: t.checked.length.toLocaleString('en-US') }))}</span>`);
  out.push(`<div class="ex-sum">${sub.join('<i class="dot"></i>')}<span class="grow"></span>${btn('charts', { charts: !t.charts }, `${icon(t.charts ? GL.opened : GL.onward)}<span>${esc(X.charts)}</span>`, 'link', { pressed: t.charts })}</div>`);
  if (t.charts && q.grain === 'runs') out.push(chartOf(S, D, A));
  if (q.group) out.push(groupsOf(S, D, t, A));
  // The grid.
  out.push(`<div class="grid-wrap" role="region" aria-label="${esc(G.word)}" tabindex="0"><table class="grid${S.density === 'comfortable' ? ' roomy' : ''}"><thead><tr>
    <th class="ck">${btn('check:all', { checkAll: !t.checkedAll }, icon(t.checkedAll ? GL.check : GL.remove), 'ck-b', { title: word(D, 'explorer.checkAll', { n: A.matched }), pressed: !!t.checkedAll })}</th>
    ${cols.map((/** @type {any} */ c) => { const k = q.sort.findIndex((/** @type {any} */ s) => s.field === c.id); const s = q.sort[k]; return `<th class="c-${c.kind}" aria-sort="${s ? (s.dir === 'desc' ? 'descending' : 'ascending') : 'none'}">${btn(`sort:${c.id}`, { sort: c.id }, `<span>${esc(c.word)}</span>${s ? `${icon(s.dir === 'desc' ? GL.opened : GL.arrowUp, 'so')}${q.sort.length > 1 ? `<sup>${k + 1}</sup>` : ''}` : ''}`, 'th-b', { title: X.sortHint })}</th>`; }).join('')}
  </tr></thead><tbody>`);
  for (const r of A.rows) {
    const on = t.focus === r.key;
    out.push(`<tr class="${on ? 'on' : ''}${r.story ? ' story' : ''}" data-key="${esc(r.key)}">`);
    out.push(`<td class="ck">${btn(`check:${r.key}`, { check: r.key }, icon(t.checked.includes(r.key) ? GL.check : GL.remove), `ck-b${t.checked.includes(r.key) ? ' on' : ''}`, { pressed: t.checked.includes(r.key), title: X.check })}</td>`);
    for (const c of cols) out.push(`<td class="c-${c.kind}">${cellOf(S, D, t, r, c)}</td>`);
    out.push('</tr>');
  }
  if (!A.rows.length) {
    // Nothing here: say where the rows are when the scope hides them, never only that nothing matched.
    const elsewhere = q.scope === 'mine' ? answer(W, D, { ...q, scope: 'all' }, S.now).matched : 0;
    out.push(`<tr><td colspan="${cols.length + 1}" class="none">${icon(GL.search)}${elsewhere
      ? `<span>${esc(word(D, 'explorer.elsewhere', { n: elsewhere.toLocaleString('en-US') }))}</span>${btn('none:all', { scope: 'all' }, `${icon(GL.showAll)}<span>${esc(X.showAll)}</span>`, 'tb primary')}`
      : `<span>${esc(X.noRows)}</span>${q.scope === 'mine' || q.where.length || q.search || q.time ? btn('none:clear', { clearScope: true }, esc(X.clearAll), 'link') : ''}`}</td></tr>`);
  }
  out.push('</tbody></table></div>');
  // Foot: continuation and actions.
  const more = A.start + A.loaded < A.matched;
  out.push(`<div class="ex-foot">
    ${btn('more', { more: true }, `${icon(GL.opened)}<span>${esc(word(D, 'explorer.more', { n: Math.min(q.page.size, A.matched - A.start - A.loaded) }))}</span>`, 'tb', { off: !more })}
    ${btn('next', { nextPage: true }, `${icon(GL.next)}<span>${esc(X.next)}</span>`, 'tb', { off: !A.continuation, title: A.continuation ? word(D, 'explorer.after', { keys: Object.entries(A.continuation).map(([k, v]) => `${k}=${typeof v === 'number' && k === 'at' ? iso7(v) : v}`).join(', ') }) : '' })}
    ${q.page.after ? btn('first', { firstPage: true }, `${icon(GL.first)}<span>${esc(X.first)}</span>`, 'tb') : ''}
    <label class="sel-l">${esc(X.pageSize)} <select data-t="page-size" data-cmd-select="pageSize">${D.look.explorer.pageSizes.map((/** @type {number} */ n) => `<option value="${n}"${q.page.size === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    ${q.page.after ? `<span class="cont" title="${esc(X.contTitle)}">${icon(GL.pin)}<code>${esc(word(D, 'explorer.continued', { key: String(q.page.after.key).slice(0, 8) }))}</code></span>` : ''}
    <span class="grow"></span>
    ${field(S, `cohort:${t.id}`, { hint: X.cohortHint, cls: 'cohort-f' })}${btn('cohort', { saveCohort: true }, `${icon(GL.saveCohort)}<span>${esc(X.saveCohort)}</span>`, 'tb')}
    ${btn('compare', { compareChecked: true }, `${icon(GL.comparison)}<span>${esc(word(D, 'explorer.compare', { n: t.checked.length }))}</span>`, 'tb', { off: t.checked.length < 2 })}
    ${btn('analyze', { analyzeQuery: true }, `${icon(GL.analyze)}<span>${esc(X.analyze)}</span>`, 'tb')}
    ${btn('export', { export: true }, `${icon(GL.download)}<span>${esc(word(D, 'explorer.export', { n: A.matched.toLocaleString('en-US') }))}</span>`, 'tb')}
    ${btn('as-sql', { asSql: true }, `${icon(GL.asSql)}<span>${esc(X.asSql)}</span>`, 'tb primary', { key: 'Ctrl+Shift+Q' })}
  </div>`);
  out.push('</section>');
  return { html: out.join(''), rows: word(D, 'explorer.statusRows', { loaded: (A.start + A.loaded).toLocaleString('en-US'), matched: A.matched.toLocaleString('en-US') }), complete: true, at: A.at };
}

/** The time row: field, quick ranges, exact interval in the zone shown, recurring hours and weekdays. @param {any} S @param {any} D @param {any} t @param {any} q */
function timeRow(S, D, t, q) {
  const X = D.surface.explorer;
  const T = q.time;
  const fields = ['requested', 'admitted', 'started', 'ended', 'observed', 'persisted', 'overlap'];
  const typedFrom = S.form[`from:${t.id}`] ?? '', typedTo = S.form[`to:${t.id}`] ?? '';
  const z = D.look.zones[S.zone];
  const amb = (/** @type {string} */ s, /** @type {string} */ side) => ambiguityOf(D, z, T, s, side, '');
  return `<div class="tr">
    <span class="lbl">${icon(GL.time)}${esc(X.time)}</span>
    <div class="seg sm" role="group" aria-label="${esc(X.timeField)}">${fields.map((f) => btn(`tfield:${f}`, { time: { field: f } }, esc(X.fields[f]), `seg-b${(T?.field ?? 'admitted') === f ? ' on' : ''}`, { pressed: (T?.field ?? 'admitted') === f, title: X.fieldTitles[f] })).join('')}</div>
    <div class="seg sm" role="group" aria-label="${esc(X.quick)}">${Object.keys(ROLLING).map((k) => btn(`rolling:${k}`, { time: { rolling: k } }, esc(X.rolling[k]), `seg-b${T?.rolling === /** @type {any} */ (ROLLING)[k] ? ' on' : ''}`)).join('')}</div>
    <span class="range">${['from', 'to'].map((side) => `<span class="when${t.pick?.side === side ? ' on' : ''}"><label for="when-${side}-${esc(t.id)}">${esc(X[side])}</label><span class="when-in">${field(S, `${side}:${t.id}`, { hint: X.instantHint, mono: true, cls: 'when-f', id: `when-${side}-${t.id}`, attrs: `aria-haspopup="dialog" aria-expanded="${!!t.pick}"` })}${btn(`pick:${side}`, t.pick?.side === side ? { pick: null } : { pick: { side } }, icon(GL.calendar), `when-b${t.pick?.side === side ? ' on' : ''}`, { title: X.pickOpen, pressed: t.pick?.side === side })}</span></span>`).join('')}${btn('apply-time', { time: { typed: true } }, esc(X.apply), 'tb sm', { off: !typedFrom && !typedTo })}<em class="muted">${esc(word(D, 'explorer.inZone', { zone: z.label }))}</em>${t.pick ? pickerOf(S, D, t, q) : ''}</span>
    ${amb(typedFrom, 'from')}${amb(typedTo, 'to')}
    <span class="rec">${btn('hours:work', { time: { hours: [9, 17] } }, esc(X.workHours), `tb sm${T?.hours ? ' on' : ''}`)}${btn('days:week', { time: { weekdays: [1, 2, 3, 4, 5] } }, esc(X.weekdays), `tb sm${T?.weekdays ? ' on' : ''}`)}</span>
    ${T ? btn('time:clear', { time: null }, icon(GL.close), 'tb sm icon-only', { title: X.clearTime }) : ''}
  </div>`;
}

/**
 * A wall time the zone's clock names twice (the hour repeated when daylight time ends) offered as both instants, by offset, or one it skips
 * said to be no time at all. @param {any} D @param {any} z @param {any} T @param {string} s @param {string} side @param {string} at where it is drawn
 */
function ambiguityOf(D, z, T, s, side, at) {
  const X = D.surface.explorer;
  if (!s || /Z|[+-]\d{2}:\d{2}$/.test(s.trim())) return '';
  const xs = fromWall(s, z);
  if (xs.length === 2) return `<span class="amb" data-t="ambiguous:${at}${side}">${icon(GL.ambiguous)}<span>${esc(X.ambiguous)}</span>${xs.map((x, i) => btn(`pick:${at}${side}:${i}`, { time: { typed: true, [side === 'from' ? 'pickFrom' : 'pickTo']: i, [side === 'from' ? 'pickTo' : 'pickFrom']: side === 'from' ? T?.typed?.pickTo ?? 0 : T?.typed?.pickFrom ?? 0 } }, esc(wall(x, z).text), `tb sm${(side === 'from' ? T?.typed?.pickFrom : T?.typed?.pickTo) === i ? ' on' : ''}`)).join('')}</span>`;
  if (xs.length === 0) return `<span class="amb bad" data-t="gap:${at}${side}">${icon(GL.noSuchTime)}<span>${esc(X.noSuchTime)}</span></span>`;
  return '';
}

/**
 * The search box and, while what is typed isn't yet searched for, what it suggests: searching ids and words for it, then filtering by the
 * capabilities whose id starts with it or contains it, and the capabilities themselves, each with how many rows it holds in the rest of the
 * query, the text typed marked in each id. Arrow keys move the lit one, Enter chooses it (or searches), Esc closes the list.
 * @param {any} S @param {any} D @param {any} t @param {any} q @param {any} W
 */
function searchBox(S, D, t, q, W) {
  const X = D.surface.explorer;
  const Y = X.sug;
  const typed = S.form[`search:${t.id}`] ?? '';
  const open = !!typed.trim() && typed !== q.search && !(t.sug?.off && t.sug.for === typed);
  const L = open ? suggestOf(W, D, q, typed, S.now) : null;
  const lit = t.sug?.for === typed ? t.sug.at : -1;
  const list = `sug-${t.id}`;
  const input = field(S, `search:${t.id}`, { hint: X.searchHint, mono: true, attrs: `role="combobox" aria-autocomplete="list" aria-expanded="${!!L?.items.length}" aria-controls="${esc(list)}"${lit >= 0 ? ` aria-activedescendant="${esc(list)}-${lit}"` : ''}` });
  if (!L?.items.length) return `<span class="sug-host">${input}</span>`;
  const grain = D.grains.grains[q.grain].word.toLowerCase();
  const count = (/** @type {number} */ n) => `<span class="n" title="${esc(word(D, 'explorer.sug.count', { n: n.toLocaleString('en-US'), grain }))}">${n.toLocaleString('en-US')}</span>`;
  const mark = (/** @type {string} */ v, /** @type {number} */ at) => (at >= 0 ? `${esc(v.slice(0, at))}<mark>${esc(v.slice(at, at + L.text.length))}</mark>${esc(v.slice(at + L.text.length))}` : esc(v));
  const rows = L.items.map((it, i) => {
    const cls = `sug-i${i === lit ? ' on' : ''}`;
    const id = `${list}-${i}`;
    const opt = (/** @type {string} */ inner) => `<button type="button" id="${esc(id)}" role="option" aria-selected="${i === lit}" class="${cls}" data-t="sug:${it.op === 'is' ? `is:${esc(it.value)}` : it.op}" data-cmd="${esc(JSON.stringify({ sugPick: it }))}">${inner}</button>`;
    if (it.op === 'search') return `<div class="sug-h">${esc(Y.searchHead)}</div>${opt(`${icon(GL.search)}<span>${esc(word(D, 'explorer.sug.search', { text: L.text }))}</span><kbd>Enter</kbd>`)}`;
    const head = it.op === 'starts' || (it.op === 'has' && L.items[i - 1]?.op === 'search') ? `<div class="sug-h">${esc(Y.capHead)}</div>` : '';
    if (it.op === 'starts' || it.op === 'has') return `${head}${opt(`${icon(GL.funnel)}<span>${esc(word(D, `explorer.sug.${it.op}`, { text: L.text }))}</span>${count(it.n ?? 0)}`)}`;
    return opt(`${icon(GL.cube)}<span class="cap-id">${mark(it.value, it.at ?? -1)}</span>${count(it.n ?? 0)}`);
  }).join('');
  const foot = [L.more ? `<div class="sug-more">${esc(word(D, 'explorer.sug.more', { n: L.more }))}</div>` : '', L.none ? `<div class="sug-more">${esc(word(D, 'explorer.sug.none', { text: L.text }))}</div>` : ''].join('');
  return `<span class="sug-host">${input}<div class="sug" id="${esc(list)}" role="listbox" aria-label="${esc(Y.aria)}" data-t="suggestions">${rows}${foot}<div class="sug-keys">${esc(Y.keys)}</div></div></span>`;
}

/**
 * The date and time picker, over the time row: which end the next day picked sets, each end's instant as the field holds it; a month as six
 * weeks, every day marked by how many rows it holds at the time field filtered on, the range shaded, today ringed, the day under the keyboard
 * focused, the month and year chosen from a grid; each end's time to the tick in parts that type and step, with the start of the day, now,
 * and the same as From, the offset the zone's clock reads on that day, the instant in universal time and either instant of a repeated hour;
 * and the window's length, or why nothing can match, before Apply.
 * @param {any} S @param {any} D @param {any} t @param {any} q
 */
function pickerOf(S, D, t, q) {
  const X = D.surface.explorer;
  const P = X.pick;
  const z = D.look.zones[S.zone];
  const pk = t.pick;
  const today = wall(S.now, z).date;
  const text = (/** @type {string} */ side) => S.form[`${side}:${t.id}`] ?? '';
  // The instant an end names: its own offset when it has one, otherwise the zone's (the instant chosen of a repeated hour).
  const instant = (/** @type {string} */ side) => {
    const s = text(side);
    if (!partsOf(s)) return null;
    if (/Z|[+-]\d{2}:\d{2}$/.test(s.trim())) { const v = ticksOf(s); return Number.isNaN(v) ? null : v; }
    const xs = fromWall(s, z);
    return xs.length ? xs[Math.min((side === 'from' ? q.time?.typed?.pickFrom : q.time?.typed?.pickTo) ?? 0, xs.length - 1)] : null;
  };
  const from = partsOf(text('from')), to = partsOf(text('to'));
  // The days a range covers: From's date through To's, To's own date left out when To is its midnight (up to, not including).
  const lastDay = to ? (to.h === 0 && to.m === 0 && to.s === 0 && !to.f ? addDays(to.date, -1) : to.date) : null;
  const sides = ['from', 'to'].map((side) => btn(`pick:side:${side}`, { pickSide: side }, `<span class="k">${esc(P.sides[side])}</span><code>${esc(text(side) || P.notSet)}</code>`, `dtp-side${pk.side === side ? ' on' : ''}`, { pressed: pk.side === side, title: P.sets, role: 'tab' })).join('');
  let cal;
  if (pk.view === 'months') {
    cal = `<div class="dtp-nav">${btn('pick:year:prev', { pickYear: -1 }, icon(GL.onward, 'flip-h'), 'tb sm icon-only', { title: P.prevYear })}<b>${pk.year}</b>${btn('pick:year:next', { pickYear: 1 }, icon(GL.onward), 'tb sm icon-only', { title: P.nextYear })}</div>
      <div class="dtp-months">${P.monthsShort.map((/** @type {string} */ m, /** @type {number} */ i) => { const key = `${pk.year}-${String(i + 1).padStart(2, '0')}`; return btn(`pick:month:${key}`, { pickMonth: key }, esc(m), `dtp-m${key === pk.month ? ' on' : ''}${key === today.slice(0, 7) ? ' today' : ''}`, { title: `${P.months[i]} ${pk.year}` }); }).join('')}</div>`;
  } else {
    const W = worldOf(S, D);
    const counts = daysOf(W, D, q, S.now, z);
    const weeks = weeksOf(pk.month, D.look.explorer.pick.weekStart);
    const inMonth = [...counts].filter(([k]) => k.startsWith(pk.month)).map(([, n]) => n);
    const max = Math.max(1, ...inMonth);
    const grain = D.grains.grains[q.grain].word.toLowerCase();
    const names = Array.from({ length: 7 }, (_, i) => P.weekdays[(D.look.explorer.pick.weekStart + i) % 7]);
    const [y, mo] = pk.month.split('-').map(Number);
    cal = `<div class="dtp-nav">${btn('pick:prev', { pickShift: -1 }, icon(GL.onward, 'flip-h'), 'tb sm icon-only', { title: P.prevMonth })}${btn('pick:title', { pickView: 'months' }, `<b>${esc(P.months[mo - 1])} ${y}</b>${icon(GL.opened)}`, 'dtp-title', { title: P.chooseMonth })}${btn('pick:next', { pickShift: 1 }, icon(GL.onward), 'tb sm icon-only', { title: P.nextMonth })}</div>
      <table class="dtp-days" role="grid" aria-label="${esc(`${P.months[mo - 1]} ${y}`)}"><thead><tr>${names.map((n) => `<th scope="col">${esc(n)}</th>`).join('')}</tr></thead><tbody>${weeks.map((w) => `<tr>${w.map((d) => {
        const n = counts.get(d) ?? 0;
        const cls = ['dtp-d', d.slice(0, 7) !== pk.month ? 'out' : '', d === today ? 'today' : '', from && d === from.date ? 'from' : '', lastDay && d === lastDay ? 'to' : '', from && lastDay && d > from.date && d < lastDay ? 'in' : '', d === pk.focus ? 'focus' : ''].filter(Boolean).join(' ');
        const bar = n ? `<i class="dtp-n" style="--n:${(n / max).toFixed(3)}"></i>` : '';
        return `<td>${btn(`pick:day:${d}`, { pickDay: d }, `<span>${Number(d.slice(8))}</span>${bar}`, cls, { title: word(D, 'explorer.pick.dayTitle', { date: d, n: n.toLocaleString('en-US'), grain }) }).replace('<button ', `<button tabindex="${d === pk.focus ? 0 : -1}" `)}</td>`;
      }).join('')}</tr>`).join('')}</tbody></table>
      <div class="dtp-calfoot">${btn('pick:today', { pickToday: true }, `${icon(GL.today)}<span>${esc(P.today)}</span>`, 'link')}<span class="muted">${esc(P.keys)}</span></div>`;
  }
  const partsRow = (/** @type {'from' | 'to'} */ side) => {
    const p = partsOf(text(side));
    const at = instant(side);
    const spin = (/** @type {'h' | 'm' | 's'} */ part, /** @type {string} */ label) => `<span class="dtp-spin">${btn(`pick:${side}:${part}:up`, { pickTime: { side, part, by: 1 } }, icon(GL.opened, 'flip-v'), 'dtp-step', { title: `${label}: ${P.up}` })}${field(S, `${side}-${part}:${t.id}`, { mono: true, cls: 'dtp-part', attrs: `aria-label="${esc(`${P.sides[side]}, ${label}`)}" inputmode="numeric"`, value: p ? String(p[part]).padStart(2, '0') : '' })}${btn(`pick:${side}:${part}:down`, { pickTime: { side, part, by: -1 } }, icon(GL.opened), 'dtp-step', { title: `${label}: ${P.down}` })}</span>`;
    return `<div class="dtp-time${pk.side === side ? ' on' : ''}">
      <h5>${icon(GL.sides)}${esc(P.sides[side])}</h5>
      <div class="dtp-parts">${spin('h', P.hours)}<b>:</b>${spin('m', P.minutes)}<b>:</b>${spin('s', P.seconds)}<b>.</b>${field(S, `${side}-f:${t.id}`, { mono: true, cls: 'dtp-part frac', attrs: `aria-label="${esc(`${P.sides[side]}, ${P.fraction}`)}" inputmode="numeric" maxlength="7"`, value: p?.f ?? '' })}</div>
      <div class="dtp-presets">${btn(`pick:${side}:start`, { pickPreset: { side, preset: 'start' } }, esc(P.startOfDay), 'tb sm')}${btn(`pick:${side}:now`, { pickPreset: { side, preset: 'now' } }, esc(P.now), 'tb sm')}${side === 'to' ? btn('pick:to:same', { pickPreset: { side, preset: 'same' } }, esc(P.same), 'tb sm', { off: !text('from') }) : ''}</div>
      <div class="dtp-at">${at != null ? `<span>${esc(word(D, 'explorer.pick.offset', { zone: z.label, offset: S.zone === 'utc' ? 'Z' : wall(at, z).text }))}</span><code title="${esc(P.utc)}">${esc(iso7(at))}</code>` : `<span class="muted">${esc(P.notSet)}</span>`}</div>
      ${ambiguityOf(D, z, q.time, text(side), side, 'dtp:')}
    </div>`;
  };
  const a = instant('from'), b = instant('to');
  const say = a != null && b != null ? (b > a ? `<span class="dtp-span">${icon(GL.clock)}${esc(word(D, 'explorer.pick.window', { span: lengthOf(b - a) }))}</span>` : `<span class="amb bad">${icon(GL.empty)}<span>${esc(P.empty)}</span></span>`) : '';
  return `<div class="dtp" role="dialog" aria-label="${esc(P.aria)}" data-t="picker">
    <div class="dtp-sides" role="tablist">${sides}</div>
    <div class="dtp-body"><div class="dtp-cal">${cal}</div><div class="dtp-times">${partsRow('from')}${partsRow('to')}</div></div>
    <div class="dtp-foot">${say}<span class="grow"></span>${btn('pick:clear', { pickClear: true }, esc(P.clear), 'link')}${btn('pick:close', { pick: null }, esc(P.close), 'tb sm')}${btn('pick:apply', { time: { typed: true } }, `${icon(GL.apply)}<span>${esc(P.apply)}</span>`, 'tb sm primary', { off: !text('from') && !text('to') })}</div>
  </div>`;
}

/** Every active filter as a chip that removes it: scope, search, time, each predicate. @param {any} S @param {any} D @param {any} t @param {any} q */
function chipsOf(S, D, t, q) {
  const X = D.surface.explorer;
  const out = [];
  if (q.scope === 'mine') out.push(chip('chip:scope', X.mine, { scope: 'all' }, GL.scope));
  if (q.search) out.push(chip('chip:search', word(D, 'explorer.chipSearch', { text: q.search }), { search: '' }, GL.search));
  if (q.time) {
    const f = X.fields[q.time.field ?? 'admitted'];
    if (q.time.rolling) out.push(chip('chip:time', word(D, 'explorer.chipRolling', { field: f, span: dur(q.time.rolling * 10_000) }), { time: null }, GL.time));
    else if (q.time.from != null || q.time.to != null) out.push(chip('chip:time', word(D, 'explorer.chipRange', { field: f, from: q.time.from != null ? iso7(q.time.from) : '…', to: q.time.to != null ? iso7(q.time.to) : '…' }), { time: null }, GL.time));
    if (q.time.hours) out.push(chip('chip:hours', word(D, 'explorer.chipHours', { from: q.time.hours[0], to: q.time.hours[1], zone: D.look.zones[S.zone].label }), { time: { hours: null } }, GL.hours));
    if (q.time.weekdays) out.push(chip('chip:weekdays', X.weekdays, { time: { weekdays: null } }, GL.weekdays));
  }
  q.where.forEach((/** @type {any} */ f, /** @type {number} */ i) => out.push(chip(`chip:where:${i}`, predicateWords(D, f), { where: { remove: i } })));
  return out.join('');
}
/** A predicate in words. @param {any} D @param {any} f */
export function predicateWords(D, f) {
  const X = D.surface.explorer;
  if (f.any) return `(${f.any.map((/** @type {any} */ x) => predicateWords(D, x)).join(` ${X.or} `)})`;
  if (f.all) return `(${f.all.map((/** @type {any} */ x) => predicateWords(D, x)).join(` ${X.and} `)})`;
  if (f.none) return `${X.not} (${f.none.map((/** @type {any} */ x) => predicateWords(D, x)).join(` ${X.or} `)})`;
  const v = Array.isArray(f.value) ? f.value.map((/** @type {any} */ x) => x ?? '∅').join(', ') : f.value ?? '';
  return word(D, `explorer.ops.${f.op}`, { field: f.field, value: v });
}

/** One cell: its value drawn by kind, and a door to filter by it. @param {any} S @param {any} D @param {any} t @param {any} r @param {any} c */
function cellOf(S, D, t, r, c) {
  const v = r[c.id];
  const filt = v == null || c.kind === 'time' || c.kind === 'span' ? '' : btn(`cell:filter:${r.key}:${c.id}`, { where: { add: { field: c.id, op: 'is', value: v } } }, icon(GL.funnel), 'cf', { title: word(D, 'explorer.filterBy', { value: String(v) }) });
  let inner;
  switch (c.kind) {
    case 'time': inner = btn(`row:${r.key}`, { focus: r.key }, when(D, S, v, { short: true }), 'cell-b'); break;
    case 'id': inner = v ? (c.id === 'run' && r.run ? btn(`open:${r.key}:${c.id}`, { open: { kind: 'run', run: r.run } }, `<code class="id" title="${esc(v)}">${esc(String(v).slice(0, 8))}</code>`, 'link') : c.id === 'session' && D.fixture ? `<code class="id" title="${esc(v)}">${esc(String(v).slice(0, 8))}</code>` : `<code class="id" title="${esc(v)}">${esc(String(v).slice(0, 8))}</code>`) : `<span class="muted">${esc(D.surface.explorer.noRun)}</span>`; break;
    case 'state': case 'outcome': case 'evidence': case 'finding': inner = v == null ? '<span class="muted">—</span>' : pill(D.surface.words[v] ?? v, toneOf(v)); break;
    case 'span': inner = v == null ? '<span class="muted">—</span>' : `<span class="num">${esc(dur(v))}</span>`; break;
    case 'number': inner = v == null ? '<span class="muted">—</span>' : `<span class="num">${esc(Number(v).toLocaleString('en-US'))}</span>`; break;
    case 'bool': inner = v ? icon(GL.check) : '<span class="muted">—</span>'; break;
    case 'capability': inner = `<span class="cap">${icon(GL.cube)}<span>${esc(v ?? '')}</span>${c.id === 'capability' && r.version != null ? `<em>v${esc(r.version)}</em>` : ''}</span>`; break;
    case 'event': inner = v ? `<code class="ev">${esc(v)}</code>` : '<span class="muted">—</span>'; break;
    default: inner = v == null ? '<span class="muted">—</span>' : `<span class="tx" title="${esc(v)}">${esc(String(v))}</span>`;
  }
  return `<div class="cell">${inner}${filt}</div>`;
}

/** The matched population by day, by state: a small stacked bar per day, each bar's counts in its title, a table beside it on demand. @param {any} S @param {any} D @param {any} A */
function chartOf(S, D, A) {
  const X = D.surface.explorer;
  const z = D.look.zones[S.zone];
  const days = D.look.explorer.chartsDays;
  const end = A.at;
  const keys = Array.from({ length: days }, (_, i) => wall(end - (days - 1 - i) * PER_DAY, z).date);
  const states = ['completed', 'failed', 'active', 'incomplete', 'never'];
  /** @type {Map<string, Record<string, number>>} */
  const m = new Map(keys.map((k) => [k, Object.fromEntries(states.map((s) => [s, 0]))]));
  let outside = 0;
  for (const r of A.all) { const k = wall(r.at, z).date; const b = m.get(k); if (b && r.state in b) b[r.state] += 1; else outside += 1; }
  const max = Math.max(1, ...[...m.values()].map((b) => states.reduce((s, x) => s + b[x], 0)));
  const W = 22, H = 64, gap = 6;
  const bars = keys.map((k, i) => {
    const b = /** @type {Record<string, number>} */ (m.get(k));
    let y = H;
    const total = states.reduce((s, x) => s + b[x], 0);
    const segs = states.filter((s) => b[s]).map((s) => { const h = Math.max(2, (b[s] / max) * (H - 4)); y -= h; const r = `<rect class="bar tone-${toneOf(s)}" x="${i * (W + gap)}" y="${y.toFixed(1)}" width="${W}" height="${(h - 2).toFixed(1)}" rx="2"/>`; return r; }).join('');
    return `<g class="day" tabindex="0" data-t="chart:${k}"><title>${esc(`${k}: ${total} — ${states.filter((s) => b[s]).map((s) => `${b[s]} ${D.surface.words[s] ?? s}`).join(', ')}`)}</title><rect class="hit" x="${i * (W + gap) - 2}" y="0" width="${W + 4}" height="${H + 14}"/>${segs}<text x="${i * (W + gap) + W / 2}" y="${H + 12}" text-anchor="middle">${esc(k.slice(8))}</text></g>`;
  }).join('');
  const legend = states.map((s) => `<span class="lg tone-${toneOf(s)}"><i></i>${esc(D.surface.words[s] ?? s)}</span>`).join('');
  return `<div class="ex-chart"><svg viewBox="-4 0 ${days * (W + gap) + 4} ${H + 16}" width="${days * (W + gap) + 4}" height="${H + 16}" role="img" aria-label="${esc(X.chartAria)}">${bars}</svg><div class="lgs">${legend}<span class="muted">${esc(word(D, 'explorer.chartNote', { days, outside: outside.toLocaleString('en-US'), zone: z.label }))}</span></div></div>`;
}

/** The groups of the matched population: each its count, failures and median elapsed, a door to filter to it. @param {any} S @param {any} D @param {any} t @param {any} A */
function groupsOf(S, D, t, A) {
  const X = D.surface.explorer;
  const med = (/** @type {number[]} */ xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  return `<div class="ex-groups"><table class="grid mini"><thead><tr><th>${esc(X.groups[t.q.group] ?? t.q.group)}</th><th class="c-number">${esc(X.count)}</th><th class="c-number">${esc(X.failedN)}</th><th class="c-span">${esc(X.median)}</th><th></th></tr></thead><tbody>${A.groups.slice(0, 40).map((/** @type {any} */ g) => `<tr><td>${esc(g.key)}</td><td class="c-number"><span class="num">${g.count.toLocaleString('en-US')}</span></td><td class="c-number"><span class="num">${g.failed}</span></td><td class="c-span"><span class="num">${esc(dur(med(g.elapsed)))}</span></td><td>${t.q.group === 'day' ? '' : btn(`group:open:${g.key}`, { where: { add: { field: t.q.group, op: 'is', value: g.key === '∅' ? null : g.key } } }, icon(GL.funnel), 'cf show', { title: word(D, 'explorer.filterBy', { value: g.key }) })}</td></tr>`).join('')}</tbody></table>${A.groups.length > 40 ? `<p class="muted">${esc(word(D, 'explorer.moreGroups', { n: A.groups.length - 40 }))}</p>` : ''}</div>`;
}
