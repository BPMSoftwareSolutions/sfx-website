// @ts-check
/**
 * What a scene's data says, computed: totals, changes, tallies, times. Pure functions with no page, shared by the renderer (js/blocks.js) and the
 * check (scripts/check.mjs), so every number a reply draws, and every number a message or fallback quotes, comes from one place.
 *
 * A text names a fact as {block.fact} or {block.fact:arg}: {q3.count}, {q3.count:!lost}, {check.from:bar}, {date.winner}. A plain {name} is filled
 * from the words' own values.
 */

/** @param {{currency: string, locale: string, compact?: boolean}} spec @param {number} n @param {number} [digits] @param {boolean} [signed] */
export function money(spec, n, digits = 0, signed = false) {
  const o = /** @type {Intl.NumberFormatOptions} */ ({ style: 'currency', currency: spec.currency, signDisplay: signed ? 'exceptZero' : 'auto' });
  if (spec.compact) Object.assign(o, { notation: 'compact', maximumSignificantDigits: 3 });
  else Object.assign(o, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return new Intl.NumberFormat(spec.locale, o).format(n);
}

/** A share as a percent. @param {string} locale @param {number} r */
export const percent = (locale, r) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(r);

/** "16:14" plus some minutes, as the locale writes a time. @param {string} locale @param {string} hhmm @param {number} [plus] */
export function clock(locale, hhmm, plus = 0) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(Date.UTC(2026, 0, 1, h, m + plus));
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(d);
}
/** Minutes since midnight. @param {string} hhmm */
export const minutesOf = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/** Every reply a scene sends, by its id. @param {any} scene @returns {Map<string, any>} */
export function blocksOf(scene) {
  const m = new Map();
  for (const b of scene.beats) if (b.kind === 'ui') m.set(b.block.id, b.block);
  return m;
}

/** The votes a poll ends with: each vote beat, and the person's own vote as the scene's await casts it. @param {any} scene @param {string} poll */
export function votesOf(scene, poll) {
  /** @type {Record<string, string>} */
  const v = {};
  for (const b of scene.beats) {
    if (b.kind === 'vote' && b.block === poll) v[b.by] = b.option;
    if (b.kind === 'await' && b.block === poll && b.action === 'vote') v[scene.thread.self] = b.option;
  }
  return v;
}

/** A sheet's rows in an order: by ARR, or by its statuses' rank then ARR. @param {any} def @param {boolean} byRisk */
export function sheetRows(def, byRisk) {
  const rank = (/** @type {any} */ r) => def.statuses[r.status].rank;
  return [...def.rows].sort((a, b) => (byRisk ? rank(a) - rank(b) : 0) || b[def.measure ?? 'arr'] - a[def.measure ?? 'arr']);
}
/** @param {any} def */
export const sheetTotal = (def) => def.rows.reduce((s, /** @type {any} */ r) => s + r.arr, 0);

/** A chart's groups, read from its sheet: each group's total and its parts by the stacked column, largest group first. @param {any} def @param {any} sheet */
export function barsOf(def, sheet) {
  /** @type {Map<string, {id: string, total: number, parts: Map<string, number>}>} */
  const g = new Map();
  for (const r of sheet.rows) {
    const k = r[def.group];
    if (!g.has(k)) g.set(k, { id: k, total: 0, parts: new Map() });
    const e = /** @type {any} */ (g.get(k));
    e.total += r[def.measure];
    e.parts.set(r[def.stack], (e.parts.get(r[def.stack]) ?? 0) + r[def.measure]);
  }
  const order = Object.entries(sheet.statuses).sort((a, b) => /** @type {any} */ (a[1]).rank - /** @type {any} */ (b[1]).rank).map(([k]) => k);
  return [...g.values()].sort((a, b) => b.total - a.total).map((e) => ({ id: e.id, total: e.total, parts: order.filter((k) => e.parts.has(k)).map((k) => ({ id: k, value: /** @type {number} */ (e.parts.get(k)) })) }));
}

/** An invoice against its quote: the lines that changed and those that match, the totals, the deposit and the balance. @param {any} def */
export function reconcileOf(def) {
  const changed = def.lines.filter((/** @type {any} */ l) => l.invoice !== l.quote);
  const matched = def.lines.filter((/** @type {any} */ l) => l.invoice === l.quote);
  const quoteTotal = def.lines.reduce((s, /** @type {any} */ l) => s + l.quote, 0);
  const invoiceTotal = def.lines.reduce((s, /** @type {any} */ l) => s + l.invoice, 0);
  const deposit = Math.round(quoteTotal * def.deposit.rate);
  return { changed, matched, quoteTotal, invoiceTotal, deposit, balance: invoiceTotal - deposit, delta: invoiceTotal - quoteTotal };
}

/** A poll's count: each option's voters, the leader, and whether everyone has voted. @param {any} def @param {Record<string, string>} votes */
export function pollOf(def, votes) {
  /** @type {Record<string, string[]>} */
  const tally = Object.fromEntries(def.options.map((/** @type {any} */ o) => [o.id, []]));
  for (const p of def.voters) if (votes[p]) tally[votes[p]].push(p);
  const most = Math.max(...Object.values(tally).map((v) => v.length));
  const leaders = def.options.filter((/** @type {any} */ o) => tally[o.id].length === most && most > 0);
  return { tally, leader: leaders.length === 1 ? leaders[0] : null, voted: Object.keys(votes).filter((p) => def.voters.includes(p)).length, closed: def.voters.every((/** @type {string} */ p) => votes[p]) };
}

/** A route's times: leave, arrive, and the minutes to spare before it is needed. @param {any} def */
export function routeOf(def) {
  return { leave: clock(def.locale, def.leave), arrive: clock(def.locale, def.leave, def.minutes), spare: minutesOf(def.by) - minutesOf(def.leave) - def.minutes, minutes: def.minutes };
}

/**
 * The facts a scene's texts can name. A fact that does not exist throws, so the check finds it before a page draws it.
 * @param {any} scene @param {Record<string, any>} people
 */
export function factsOf(scene, people) {
  const blocks = blocksOf(scene);
  const name = (/** @type {string} */ id) => people[id]?.short ?? id;
  /** @param {string} id @param {string} fact @param {string} [arg] @returns {string} */
  function fact(id, fact, arg) {
    const def = blocks.get(id);
    if (!def) throw new Error(`no reply ${id}`);
    const k = def.kind;
    if (k === 'sheet') {
      if (fact === 'count') return String(arg ? def.rows.filter((/** @type {any} */ r) => (arg.startsWith('!') ? r.status !== arg.slice(1) : r.status === arg)).length : def.rows.length);
      if (fact === 'total') return money(def.money, sheetTotal(def));
      if (fact === 'title') return def.title;
      if (fact === 'list' && arg && def.statuses[arg]) return sheetRows(def, false).filter((/** @type {any} */ r) => r.status === arg).map((/** @type {any} */ r) => `${r.account} ${money(def.money, r.arr)}`).join(', ');
    }
    if (k === 'bars' && fact === 'summary') {
      const sheet = blocks.get(def.from);
      return barsOf(def, sheet).map((g) => `${name(g.id)} ${money(sheet.money, g.total)}`).join(', ');
    }
    if (k === 'reconcile') {
      const r = reconcileOf(def);
      if (fact === 'delta') return money(def.money, Math.abs(r.delta));
      if (fact === 'balance') return money(def.money, r.balance);
      if (fact === 'changes') return String(r.changed.length);
      const line = def.lines.find((/** @type {any} */ l) => l.id === arg);
      if (fact === 'from' && line) return money(def.money, line.quote);
      if (fact === 'to' && line) return money(def.money, line.invoice);
    }
    if (k === 'approval' && fact === 'note') {
      const note = def.steps.find((/** @type {any} */ s) => s.note)?.note;
      if (note) return note;
    }
    if (k === 'payment') {
      const src = blocks.get(def.amount.block);
      if (fact === 'amount') return money(src.money, Number(fact_(def.amount.block, def.amount.fact)));
      if (fact === 'ref') return def.paid.ref;
    }
    if (k === 'terms') {
      const row = def.rows.find((/** @type {any} */ r) => r.id === arg);
      if (fact === 'from' && row?.from != null) return money(def.money, row.from);
      if (fact === 'to' && row?.to != null) return money(def.money, row.to);
    }
    if (k === 'poll' && fact === 'winner') {
      const p = pollOf(def, votesOf(scene, id));
      if (p.leader) return p.leader.label;
    }
    if (k === 'route') {
      const r = routeOf(def);
      if (fact === 'leave') return r.leave;
      if (fact === 'arrive') return r.arrive;
      if (fact === 'minutes') return String(r.minutes);
    }
    throw new Error(`${id} (${k}) has no fact ${fact}${arg ? `:${arg}` : ''}`);
  }
  /** A number another reply reads by reference (a payment's amount). @param {string} id @param {string} f */
  function fact_(id, f) {
    const def = blocks.get(id);
    if (def?.kind === 'reconcile') { const r = reconcileOf(def); if (f === 'balance') return r.balance; if (f === 'delta') return r.delta; }
    throw new Error(`${id} has no number ${f}`);
  }
  return { fact, number: fact_, blocks };
}

const NAMED = /\{([a-z0-9-]+)\.([a-z]+)(?::(!?[a-z0-9-]+))?\}|\{([a-z][a-zA-Z0-9-]*)\}/g;

/**
 * A text with its names filled: scene facts ({block.fact}) and the words' own values ({name}). An unknown name throws.
 * @param {string} text @param {Record<string, string | number>} [vars] @param {{fact: (id: string, f: string, a?: string) => string}} [facts]
 */
export function fill(text, vars = {}, facts) {
  return text.replace(NAMED, (all, id, f, arg, plain) => {
    if (plain) {
      if (!(plain in vars)) throw new Error(`“${text}” names {${plain}}, which nothing gives`);
      return String(vars[plain]);
    }
    if (!facts) throw new Error(`“${text}” names ${all} outside a scene`);
    return facts.fact(id, f, arg);
  });
}

/** Every name a text uses, for the check. @param {string} text */
export const namesIn = (text) => [...text.matchAll(NAMED)].map((m) => m[0]);
