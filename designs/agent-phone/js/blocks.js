// @ts-check
/**
 * The kinds of reply Ace draws, one renderer each. A renderer is handed its reply's data (a block in data/scenes/<id>.json, held by
 * contracts/scene.draft.schema.json) and the words, states and marks of its kind (data/kinds.json), and draws into the body and foot its phone gives
 * it. Numbers come from js/facts.js; words, glyphs and colours from the data. The phone frames the drawing in its channel's own way.
 *
 * A view answers draw(), and as its kind needs: act(action, option) for a tap, set(state) and vote(by, option) for later beats, settle(rows) and end()
 * for a call.
 */
import { h, s, glyph, sleep, put } from './dom.js';
import { money, percent, clock, sheetRows, sheetTotal, barsOf, reconcileOf, pollOf, routeOf, votesOf } from './facts.js';

const tn = (/** @type {string} */ t) => `tn-${t}`;

/** @param {any} c @param {{glyph: string, tone: string, title: string, meta?: string, side?: any}} o */
function head(c, o) {
  return h('div', { class: 'ap-k-head' },
    h('span', { class: ['ap-k-icon', tn(o.tone)] }, glyph(o.glyph)),
    h('span', { class: 'ap-k-titles' }, h('span', { class: 'ap-k-title', text: o.title }), o.meta ? h('span', { class: 'ap-k-meta', text: o.meta }) : null),
    o.side ?? null);
}

/** @param {string} tone @param {string} label @param {string} [g] @param {boolean} [dot] */
const chip = (tone, label, g, dot) => h('span', { class: ['ap-chip', tn(tone)] }, dot ? h('i', { class: 'ap-dot' }) : null, g ? glyph(g) : null, h('span', { text: label }));

/** @param {string} k @param {string} v @param {string} [cls] */
const kv = (k, v, cls) => h('div', { class: ['ap-kv', cls] }, h('span', { text: k }), h('span', { class: 'ap-num', text: v }));

/** A reply's own control. @param {any} c @param {any} a @param {{label?: string, wide?: boolean, option?: string, glyph?: string}} [o] */
function button(c, a, o = {}) {
  return h('button', { type: 'button', class: ['ap-btn', a.style === 'primary' && 'is-primary', o.wide && 'is-wide'], 'data-action': a.id, 'data-option': o.option, onclick: () => c.act(a.id, o.option) },
    o.glyph ? glyph(o.glyph) : null, h('span', { text: o.label ?? c.text(a.label) }));
}

/** @param {any} c */
function sheet(c) {
  const d = c.def, st = c.st;
  st.risk = false;
  const status = (/** @type {any} */ r) => chip(d.statuses[r.status].tone, d.statuses[r.status].label);
  const meta = () => c.kw('meta', { count: d.rows.length, total: money(d.money, sheetTotal(d)) });
  /** @param {any} r @param {string} key */
  const cell = (r, key) => {
    if (key === 'owner') return h('span', { role: 'cell', title: c.D.people[r.owner].name }, c.avatar(r.owner, 'ap-mini'));
    if (key === 'arr') return h('span', { role: 'cell', class: 'ap-num', text: money(d.money, r.arr) });
    if (key === 'status') return h('span', { role: 'cell' }, status(r));
    return h('span', { role: 'cell', class: `ap-full-${key}`, text: r[key] });
  };
  const full = (/** @type {() => void} */ close) => h('div', { class: 'ap-full' },
    h('div', { class: 'ap-full-head' },
      h('span', { class: ['ap-k-icon', tn(c.kind.tone)] }, glyph(c.kind.glyph)),
      h('span', { class: 'ap-k-titles' }, h('span', { class: 'ap-k-title', text: d.title }), h('span', { class: 'ap-k-meta', text: meta() })),
      h('button', { type: 'button', class: 'ap-btn is-primary', onclick: close }, c.kw('done'))),
    h('div', { class: 'ap-full-table', role: 'table', 'aria-label': d.title },
      h('div', { class: 'ap-full-row is-head', role: 'row' }, Object.keys(d.columns).map((k) => h('span', { role: 'columnheader', text: d.columns[k] }))),
      sheetRows(d, st.risk).map((/** @type {any} */ r) => h('div', { class: 'ap-full-row', role: 'row' }, Object.keys(d.columns).map((k) => cell(r, k))))));
  return {
    draw() {
      const rows = sheetRows(d, st.risk), shown = rows.slice(0, d.preview);
      put(c.body,
        head(c, { glyph: c.kind.glyph, tone: c.kind.tone, title: d.title, meta: meta() }),
        h('div', { class: 'ap-sheet', role: 'table', 'aria-label': d.title },
          h('div', { class: 'ap-sheet-row is-head', role: 'row' }, h('span', { role: 'columnheader', text: d.columns.account }), h('span', { role: 'columnheader', text: d.columns.arr }), h('span', { role: 'columnheader', text: d.columns.status })),
          shown.map((/** @type {any} */ r) => h('div', { class: 'ap-sheet-row', role: 'row' },
            h('span', { class: 'ap-sheet-acct', role: 'cell' }, h('b', { text: r.account }), h('small', { text: c.kw('sub', { owner: c.name(r.owner), renews: r.renews }) })),
            h('span', { class: 'ap-num', role: 'cell', text: money(d.money, r.arr) }),
            h('span', { role: 'cell' }, status(r))))),
        rows.length > shown.length ? h('button', { type: 'button', class: 'ap-more', onclick: () => c.act('open') }, c.kw('more', { n: rows.length - shown.length })) : null);
      put(c.foot, ...d.actions.map((/** @type {any} */ a) => button(c, a, { label: a.kind === 'sort' && st.risk ? a.back : a.label })));
    },
    /** @param {string} id */
    act(id) {
      const a = d.actions.find((/** @type {any} */ x) => x.id === id || x.kind === id);
      if (a?.kind === 'sort') { st.risk = !st.risk; this.draw(); }
      if (a?.kind === 'open') c.overlay(full);
    },
  };
}

/** @param {any} c */
function bars(c) {
  const d = c.def, st = c.st, sheetDef = c.def_(d.from);
  const label = (/** @type {string} */ id) => c.D.people[id]?.short ?? id;
  const ranked = Object.entries(sheetDef.statuses).sort((a, b) => /** @type {any} */ (a[1]).rank - /** @type {any} */ (b[1]).rank);
  return {
    draw() {
      const groups = barsOf(d, sheetDef), most = Math.max(...groups.map((g) => g.total)), total = groups.reduce((n, g) => n + g.total, 0);
      const m = (/** @type {number} */ n) => money(sheetDef.money, n), sel = groups.find((g) => g.id === st.sel);
      put(c.body,
        head(c, { glyph: c.kind.glyph, tone: c.kind.tone, title: d.title, meta: c.kw('meta', { total: m(total), groups: groups.length }) }),
        h('div', { class: 'ap-bars' }, groups.map((g) => h('button', {
          type: 'button', class: ['ap-bar', st.sel === g.id && 'is-on'], 'data-action': 'pick', 'data-option': g.id, 'aria-pressed': String(st.sel === g.id), onclick: () => c.act('pick', g.id),
        },
        c.D.people[g.id] ? c.avatar(g.id, 'ap-mini') : null,
        h('span', { class: 'ap-bar-name', text: label(g.id) }),
        h('span', { class: 'ap-bar-lane' }, h('span', { class: 'ap-bar-track', size: { '--w': `${((g.total / most) * 100).toFixed(1)}%` } },
          g.parts.map((p) => h('i', { class: tn(sheetDef.statuses[p.id].tone), size: { 'flex-grow': p.value }, title: `${sheetDef.statuses[p.id].label} ${m(p.value)}` })))),
        h('span', { class: 'ap-num', text: m(g.total) })))),
        h('div', { class: 'ap-readout', 'aria-live': 'polite' }, sel
          ? [h('b', { text: c.kw('readout', { group: label(sel.id), total: m(sel.total) }) }), sel.parts.map((p) => chip(sheetDef.statuses[p.id].tone, c.kw('part', { label: sheetDef.statuses[p.id].label, value: m(p.value) })))]
          : h('span', { text: c.kw('hint') })),
        h('div', { class: 'ap-legend' }, ranked.map(([, S]) => h('span', { class: ['ap-key', tn(/** @type {any} */ (S).tone)] }, h('i'), /** @type {any} */ (S).label))),
        h('div', { class: 'ap-source' }, glyph(c.km('source')), c.kw('source', { title: sheetDef.title, count: sheetDef.rows.length })));
      put(c.foot);
    },
    /** @param {string} id @param {string} arg */
    act(id, arg) { if (id === 'pick') { st.sel = st.sel === arg ? null : arg; this.draw(); } },
  };
}

/** @param {any} c */
function status(c) {
  const d = c.def;
  let state = d.state;
  return {
    draw() {
      const s = d.states[state];
      put(c.body,
        head(c, { glyph: c.kind.glyph, tone: c.kind.tone, title: d.title, meta: d.reference }),
        h('div', { class: ['ap-status-result', tn(s.tone)] },
          h('span', { class: 'ap-status-mark' }, glyph(s.glyph)),
          h('strong', { text: s.label }), h('p', { text: s.detail })),
        h('ol', { class: ['ap-steps', 'ap-status-steps', tn(s.tone)] }, d.milestones.map((label, i) =>
          h('li', { class: [i < s.confirmed && 'is-done'] }, h('i'), h('span', { text: label })))),
        h('div', { class: 'ap-status-facts' }, s.rows.map(r => kv(r.label, r.value))));
    },
    set(next) { state = next; this.draw(); c.scrollDown(); },
  };
}

/** @param {any} c */
function file(c) {
  const d = c.def;
  return {
    draw() {
      put(c.body,
        h('div', { class: 'ap-file-page', 'aria-hidden': 'true' }, h('span', {}, h('i'), h('i'), h('i'), h('i'), h('i'), h('i'))),
        h('div', { class: 'ap-file-row' },
          h('span', { class: ['ap-file-type', tn(c.kind.tone)] }, glyph(c.kind.glyph), h('b', { text: d.type })),
          h('span', { class: 'ap-file-name' }, h('b', { text: d.name }), h('small', { text: c.kw('meta', { pages: d.pages, type: d.type, size: d.size }) }))));
      put(c.foot);
    },
  };
}

/** @param {any} c */
function reconcile(c) {
  const d = c.def, st = c.st;
  st.state = d.state;
  st.open = false;
  const m = (/** @type {number} */ n, signed = false) => money(d.money, n, 0, signed);
  return {
    draw() {
      const r = reconcileOf(d), S = c.ks(st.state);
      put(c.body,
        head(c, { glyph: c.kind.glyph, tone: S.tone, title: c.kw('title', { invoice: d.invoice }), meta: c.kw('meta', { quote: d.quote }) }),
        h('div', { class: 'ap-recon-state' }, chip(S.tone, c.text(S.label, { n: r.changed.length, delta: m(r.delta, true), name: c.name(d.approver) }), S.glyph)),
        r.changed.map((/** @type {any} */ l) => h('div', { class: ['ap-diff', tn('warn')] },
          h('div', { class: 'ap-diff-item', text: l.item }),
          h('div', { class: 'ap-diff-amounts' }, h('s', { text: m(l.quote) }), h('b', { class: 'ap-num', text: m(l.invoice) }), chip('warn', m(l.invoice - l.quote, true), c.km('changed'))))),
        h('button', { type: 'button', class: ['ap-matched', st.open && 'is-open'], 'aria-expanded': String(st.open), onclick: () => { st.open = !st.open; this.draw(); } },
          h('span', { class: tn('good') }, glyph(c.km('match'))), h('span', { text: c.kw('matched', { n: r.matched.length }) }), glyph(c.km('more'), 'ap-caret')),
        st.open ? h('div', { class: 'ap-matched-list' }, r.matched.map((/** @type {any} */ l) => kv(l.item, l.invoice ? m(l.invoice) : c.kw('included')))) : null,
        h('div', { class: 'ap-totals' },
          kv(c.kw('quote-total'), m(r.quoteTotal)),
          kv(c.kw('invoice-total'), m(r.invoiceTotal)),
          kv(c.kw('deposit', { rate: percent(d.money.locale, d.deposit.rate) }), m(-r.deposit)),
          kv(c.kw('balance'), m(r.balance), 'is-total')));
      put(c.foot, ...(st.state === d.state ? d.actions.map((/** @type {any} */ a) => button(c, a, { wide: true })) : []));
    },
    /** @param {string} id */
    act(id) { const a = d.actions.find((/** @type {any} */ x) => x.id === id); if (a?.becomes && st.state === d.state) { st.state = a.becomes; this.draw(); } },
  };
}

/** @param {any} c */
function approval(c) {
  const d = c.def, st = c.st;
  st.state = d.state;
  const src = c.def_(d.of.block), line = src.lines.find((/** @type {any} */ l) => l.id === d.of.line);
  return {
    draw() {
      const S = c.ks(st.state), at = d.steps.findIndex((/** @type {any} */ x) => x.id === st.state), m = (/** @type {number} */ n) => money(src.money, n);
      const note = d.steps[at]?.note;
      put(c.body,
        head(c, { glyph: c.kind.glyph, tone: S.tone, title: c.kw('title', { title: d.title }), meta: c.kw('change', { from: m(line.quote), to: m(line.invoice) }) }),
        h('div', { class: 'ap-approver' }, c.avatar(d.approver, 'ap-who'),
          h('span', { class: 'ap-approver-text' }, h('b', { text: c.D.people[d.approver].name }),
            h('span', { class: ['ap-approver-state', tn(S.tone)] }, S.glyph ? glyph(S.glyph) : h('i', { class: 'ap-dot is-pulse' }), h('span', { text: c.text(S.label, { name: c.name(d.approver) }) })))),
        h('ol', { class: ['ap-steps', tn(S.tone)] }, d.steps.map((/** @type {any} */ x, /** @type {number} */ i) => h('li', { class: [i <= at && 'is-done', i === at && 'is-now'] },
          h('i'), h('span', { text: c.ks(x.id).step }), h('small', { text: i <= at ? x.at : '' })))),
        note ? h('blockquote', { class: 'ap-quote' }, c.avatar(d.approver, 'ap-mini'), h('span', { text: note })) : null);
      put(c.foot);
    },
    /** @param {string} state */
    set(state) { st.state = state; this.draw(); c.scrollDown(); },
  };
}

/** @param {any} c */
function payment(c) {
  const d = c.def, st = c.st;
  st.state = d.state;
  const src = c.def_(d.amount.block), amount = c.facts.number(d.amount.block, d.amount.fact);
  const m = (/** @type {number} */ n, digits = 0) => money(src.money, n, digits);
  return {
    draw() {
      const S = c.ks(st.state);
      put(c.body,
        head(c, { glyph: c.kind.glyph, tone: S.tone, title: c.kw('title', { payee: c.name(d.payee) }), meta: d.for }),
        h('div', { class: 'ap-amount ap-num', text: m(amount, 2) }),
        h('div', { class: 'ap-kvs' }, kv(c.kw('from'), d.from), kv(c.kw('due'), d.due)),
        st.state === 'paid' ? h('div', { class: ['ap-paid', tn(S.tone)] }, h('span', { class: 'ap-paid-mark' }, glyph(S.glyph)),
          h('span', {}, h('b', { text: c.text(S.label, { at: d.paid.at }) }), h('small', { text: c.kw('ref', { ref: d.paid.ref, note: d.paid.note }) }))) : null);
      const paying = st.state === 'paying';
      put(c.foot, ...(st.state === 'paid' ? [] : d.actions.map((/** @type {any} */ a) => button(c, a, { wide: true, label: paying ? c.text(S.label) : c.text(a.label, { amount: m(amount) }) }))));
      if (paying) c.foot.querySelector('button')?.setAttribute('disabled', '');
    },
    async act() {
      if (st.state !== d.state) return;
      if (!c.instant()) {
        const alive = c.alive();
        st.state = 'paying';
        this.draw();
        await sleep(c.T.paying);
        if (!alive()) return;
      }
      st.state = 'paid';
      this.draw();
      c.scrollDown();
    },
  };
}

/** @param {any} c */
function terms(c) {
  const d = c.def, st = c.st;
  /** @type {Set<string>} */
  st.set = new Set();
  /** @type {Set<string>} */
  st.fresh = new Set();
  const m = (/** @type {number} */ n, signed = false) => money(d.money, n, 0, signed);
  return {
    draw() {
      const ended = c.ended();
      put(c.body,
        head(c, { glyph: c.kind.glyph, tone: c.kind.tone, title: d.title, side: chip(ended ? 'neutral' : 'bad', c.kw(ended ? 'final' : 'live'), undefined, !ended) }),
        h('div', { class: 'ap-terms' }, d.rows.map((/** @type {any} */ r) => {
          const on = st.set.has(r.id), S = c.ks(r.state);
          const value = r.value ?? c.kw('change', { from: m(r.from), to: m(r.to) });
          return h('div', { class: ['ap-term', on ? 'is-set' : 'is-open', on && st.fresh.has(r.id) && !c.instant() && 'is-fresh'] },
            h('span', { class: 'ap-term-label', text: r.label }),
            h('span', { class: 'ap-term-value', text: on ? value : c.kw('listening') }),
            on ? chip(S.tone, c.text(S.label, r.from != null ? { delta: m(r.to - r.from, true) } : {}), S.glyph) : h('span', { class: 'ap-wait', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')));
        })));
      put(c.foot);
    },
    /** @param {string[]} ids */
    settle(ids) { st.fresh = new Set(ids); for (const id of ids) st.set.add(id); this.draw(); },
    end() { st.fresh = new Set(); this.draw(); },
  };
}

/** @param {any} c */
function checklist(c) {
  const d = c.def, st = c.st;
  st.state = d.state;
  const call = c.scene.beats.find((/** @type {any} */ b) => b.kind === 'hangup');
  return {
    draw() {
      put(c.body,
        head(c, { glyph: c.kind.glyph, tone: c.kind.tone, title: d.title, meta: call ? c.kw('meta', { name: c.name(d.with), duration: call.at }) : undefined }),
        h('ul', { class: 'ap-checks' }, d.items.map((/** @type {any} */ it) => {
          const S = c.ks(it.state);
          return h('li', { class: ['ap-check', tn(S.tone), `is-${it.state}`] },
            h('span', { class: 'ap-check-mark' }, S.glyph ? glyph(S.glyph) : null),
            h('span', { class: 'ap-check-text', text: it.text }),
            h('small', { text: it.at ?? S.label }));
        })));
      const done = c.ks(st.state);
      put(c.foot, ...(st.state === d.state
        ? d.actions.map((/** @type {any} */ a) => button(c, a, { wide: true }))
        : [h('div', { class: ['ap-done', tn(done.tone)] }, glyph(done.glyph), h('span', { text: c.text(done.label, { name: c.name(st.to) }) }))]));
    },
    /** @param {string} id */
    act(id) { const a = d.actions.find((/** @type {any} */ x) => x.id === id); if (a?.becomes && st.state === d.state) { st.state = a.becomes; st.to = a.to; this.draw(); c.scrollDown(); } },
  };
}

/** @param {any} c */
function poll(c) {
  const d = c.def, st = c.st, self = c.scene.thread.self;
  /** @type {Record<string, string>} */
  st.votes = {};
  return {
    votes: () => st.votes,
    draw() {
      const p = pollOf(d, st.votes);
      put(c.body,
        head(c, { glyph: c.kind.glyph, tone: c.kind.tone, title: d.question, meta: c.kw('meta', { n: p.voted, total: d.voters.length }) }),
        h('div', { class: 'ap-opts', role: 'group', 'aria-label': d.question }, d.options.map((/** @type {any} */ o) => {
          const who = p.tally[o.id], mine = st.votes[self] === o.id, win = p.closed && p.leader?.id === o.id;
          return h('button', {
            type: 'button', class: ['ap-opt', mine && 'is-mine', win && 'is-win', p.closed && 'is-closed'], 'data-action': 'vote', 'data-option': o.id, 'aria-pressed': String(mine),
            size: { '--share': `${((who.length / d.voters.length) * 100).toFixed(1)}%` }, onclick: () => c.act('vote', o.id),
          },
          h('span', { class: 'ap-opt-fill' }),
          h('span', { class: 'ap-radio' }, mine ? glyph(c.km('mine')) : null),
          h('span', { class: 'ap-opt-text' }, h('span', { class: 'ap-opt-label' }, h('b', { text: o.label }), win ? chip('good', c.kw('winner')) : null), h('small', { text: o.meta })),
          h('span', { class: 'ap-opt-who' }, h('span', { class: 'ap-stack' }, who.map((/** @type {string} */ id) => c.avatar(id, 'ap-mini'))), h('b', { class: 'ap-num', text: who.length })));
        })),
        h('div', { class: 'ap-poll-foot', text: p.closed && p.leader ? c.kw('closed', { winner: p.leader.label }) : c.kw('open') }));
      put(c.foot);
    },
    /** @param {string} by @param {string} opt */
    vote(by, opt) { st.votes[by] = opt; this.draw(); },
    /** @param {string} id @param {string} opt */
    act(id, opt) { if (id === 'vote' && !pollOf(d, st.votes).closed) { st.votes[self] = opt; this.draw(); c.scrollDown(); } },
  };
}

/** @param {any} c */
function event(c) {
  const d = c.def, st = c.st, self = c.scene.thread.self;
  st.answers = { ...d.answers };
  return {
    draw() {
      const pollDef = c.def_(d.date.poll), votes = c.view_(d.date.poll)?.votes() ?? votesOf(c.scene, d.date.poll);
      const date = (pollOf(pollDef, votes).leader ?? pollDef.options[0]).date;
      const going = d.team.filter((/** @type {string} */ p) => st.answers[p] === 'going');
      put(c.body,
        h('div', { class: 'ap-event' },
          h('span', { class: ['ap-date', tn(c.kind.tone)] }, h('small', { text: date.month }), h('b', { text: date.day })),
          h('span', { class: 'ap-event-text' },
            h('b', { text: d.title }),
            h('span', { text: c.kw('when', { weekday: date.weekday, time: d.time }) }),
            h('span', { class: 'ap-event-place' }, glyph(c.km('place')), h('span', { text: d.place })))),
        h('div', { class: 'ap-event-team' }, h('span', { class: 'ap-stack' }, going.map((/** @type {string} */ p) => c.avatar(p, 'ap-mini'))), h('span', { text: c.kw('people', { n: going.length, guests: d.guests }) })),
        h('div', { class: 'ap-event-cal' }, glyph(c.kind.glyph), h('span', { text: c.kw('calendars', { n: d.calendars }) })),
        h('div', { class: 'ap-seg', role: 'group' }, Object.entries(c.kind.states).map(([id, S]) => h('button', {
          type: 'button', class: ['ap-seg-btn', st.answers[self] === id && 'is-on', tn(/** @type {any} */ (S).tone)], 'data-action': 'rsvp', 'data-option': id, 'aria-pressed': String(st.answers[self] === id), onclick: () => c.act('rsvp', id),
        }, /** @type {any} */ (S).label))));
      put(c.foot);
    },
    /** @param {string} id @param {string} opt */
    act(id, opt) { if (id === 'rsvp') { st.answers[self] = opt; this.draw(); } },
  };
}

/** @param {any} c */
function route(c) {
  const d = c.def, st = c.st, M = d.map;
  st.state = d.state;
  st.remind = false;
  st.drawn = false;
  const pts = (/** @type {number[][]} */ p) => p.map((x) => x.join(',')).join(' ');
  const road = (/** @type {string} */ id) => M.roads.find((/** @type {any} */ r) => r.id === id);
  /** A glyph of the data, as a mark on the map, its foot at a point. @param {string} name @param {number[]} at @param {number} size @param {string} cls @param {boolean} [foot] */
  const mark = (name, at, size, cls, foot = false) => {
    const k = size / 24, g = s('g', { class: cls, transform: `translate(${at[0] - 12 * k} ${at[1] - (foot ? 23 : 12) * k}) scale(${k})` });
    const art = glyph(name);
    art.setAttribute('width', '24');
    art.setAttribute('height', '24');
    g.append(art);
    return g;
  };
  return {
    draw() {
      const r = routeOf(d), S = c.ks(st.state), animate = !st.drawn && !c.instant();
      st.drawn = true;
      const svg = s('svg', { viewBox: `0 0 ${M.view[0]} ${M.view[1]}`, class: ['ap-map', animate ? 'is-drawing' : ''].join(' '), role: 'img', 'aria-label': c.kw('leave', { time: r.leave }) },
        s('rect', { class: 'mp-land', width: M.view[0], height: M.view[1] }),
        M.areas.map((/** @type {any} */ a) => s('polygon', { class: `mp-${a.kind}`, points: pts(a.points) })),
        ['minor', 'major'].map((size) => M.roads.filter((/** @type {any} */ x) => x.size === size).map((/** @type {any} */ x) => s('polyline', { class: `mp-casing is-${size}`, points: pts(x.points) }))),
        ['minor', 'major'].map((size) => M.roads.filter((/** @type {any} */ x) => x.size === size).map((/** @type {any} */ x) => s('polyline', { class: `mp-road is-${size}`, points: pts(x.points) }))),
        M.closures.map((/** @type {any} */ x) => s('polyline', { class: 'mp-closed-road', points: pts(road(x.road).points) })),
        s('polyline', { class: 'mp-route-casing', points: pts(M.route), pathLength: 1 }),
        s('polyline', { class: 'mp-route', points: pts(M.route), pathLength: 1 }),
        M.areas.filter((/** @type {any} */ a) => a.label).map((/** @type {any} */ a) => s('text', { class: `mp-area is-${a.kind}`, x: a.label[0], y: a.label[1], 'text-anchor': 'middle' }, a.name)),
        M.labels.map((/** @type {any} */ l) => s('text', { class: 'mp-label', x: l.at[0], y: l.at[1], 'text-anchor': l.anchor ?? 'start', transform: l.rotate ? `rotate(${l.rotate} ${l.at[0]} ${l.at[1]})` : null }, road(l.road).name)),
        M.closures.map((/** @type {any} */ x) => mark(c.km('closed'), x.at, M.marks.closed, 'mp-closure')),
        st.state === 'sharing' ? s('circle', { class: 'mp-pulse', r: M.marks.you * 0.7 }, s('animateMotion', { dur: '5s', repeatCount: 'indefinite', path: `M${M.route.map((/** @type {number[]} */ p) => p.join(' ')).join(' L')}` })) : null,
        s('circle', { class: 'mp-you-halo', cx: M.from.at[0], cy: M.from.at[1], r: M.marks.halo }),
        s('circle', { class: 'mp-you', cx: M.from.at[0], cy: M.from.at[1], r: M.marks.you }),
        mark(c.km('to'), M.to.at, M.marks.pin, 'mp-pin', true),
        [M.from, M.to].map((p) => s('text', { class: 'mp-place', x: p.labelAt[0], y: p.labelAt[1], 'text-anchor': p.anchor ?? 'middle' }, p.label)));
      put(c.body,
        h('div', { class: 'ap-map-wrap' }, svg),
        h('div', { class: 'ap-route-text' },
          h('b', { class: 'ap-route-leave', text: c.kw('leave', { time: r.leave }) }),
          h('span', { class: 'ap-route-trip', text: c.kw('trip', { minutes: r.minutes, arrive: r.arrive, spare: r.spare }) }),
          h('div', { class: 'ap-notes' }, d.notes.map((/** @type {any} */ n) => chip(n.tone, n.text, n.glyph))),
          st.state === 'sharing' ? h('div', { class: ['ap-sharing', tn(S.tone)] }, h('i', { class: 'ap-dot is-pulse' }), c.avatar(st.to, 'ap-mini'), h('span', { text: c.text(S.label, { name: c.name(st.to) }) })) : null));
      put(c.foot, ...d.actions.filter((/** @type {any} */ a) => !(a.kind === 'share' && st.state !== d.state)).map((/** @type {any} */ a) => (a.kind === 'remind'
        ? button(c, a, { label: c.text(st.remind ? a.done : a.label, { time: clock(d.locale, a.at) }), glyph: c.km(st.remind ? 'reminded' : 'remind') })
        : button(c, a))));
    },
    /** @param {string} id */
    act(id) {
      const a = d.actions.find((/** @type {any} */ x) => x.id === id);
      if (a?.kind === 'share' && st.state === d.state) { st.state = a.becomes; st.to = a.to; }
      if (a?.kind === 'remind') st.remind = !st.remind;
      this.draw();
      c.scrollDown();
    },
  };
}

/** Every kind of reply, by the name its data gives. */
export const KINDS = /** @type {Record<string, (c: any) => any>} */ ({ sheet, bars, file, status, reconcile, approval, payment, terms, checklist, poll, event, route });
