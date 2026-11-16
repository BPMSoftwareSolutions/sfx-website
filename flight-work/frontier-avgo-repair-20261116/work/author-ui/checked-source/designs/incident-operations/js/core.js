// Incident operations: the prototype's shared core (designs/incident-operations, docs/incident-operations-plan.md 6).
// One page, many screens. Each screen file registers itself with IO.screen(key, meta, render); this file renders the
// screen the hash names on DOMContentLoaded (after every screen file ran), and again on every hash change. The hash
// is "#key" plus flags joined with "+": "+still" stops motion, "+embed" hides the prototype's own controls, "+palette"
// opens the command palette over the screen; any other flag is handed to the screen's render. An unknown key shows
// screen 5. Rendering happens only when the page has a #main element (workbench.html); the review page (index.html)
// loads this file to read IO.SCREENS and IO.GROUPS only.
//
// What the core demonstrates, not just draws (RI12, W10): every record is drawn by a small resolver from its view
// declaration (data, IO_DATA.VIEWS) and the record (data, IO_DATA.R): pointers, formats, value maps, conditions, the
// generic view when no view is published, "doesn't match its view" when a required pointer is missing, and the exact
// JSON one tab away. The words about a service, a step or a state come from the records and their views; this file
// holds frame words only (headings, empty-state sentences, button labels).
//
// The chrome repeats the live workbench's markup (src/views/workbench/*.js at 82bb358), so the snapshot stylesheets
// style it: the rail, the sidebar, the top bar with the OV3 pill, the network page's wbm-tabs, the conversation turn,
// the run card, the approval card, the review panel (wb-reader) and the command palette (wb-pal). New components carry
// new wb- classes, styled in css/operations.css; gx- marks the prototype's own controls.
//
// Conventions for screen files:
//   - Read data at render time: `const D = IO.data();` inside render, never at load (records.js may load later).
//   - Arguments named text, title, label or value are plain text and are escaped here. Arguments named html, body,
//     inner, top, dock, panel, lede, actions, extra or note are HTML: escape record strings with IO.esc first.
//   - A screen returns a shell spec (see IO.shell). IO.netPage, IO.incidentFrame, IO.runFrame and IO.conv return
//     shell specs too; spread them to add a panel or a dock: `return { ...IO.incidentFrame({...}), panel: ... }`.
(() => {
  'use strict';

  /* ================================================================ data, lazily */
  /** The sample data (js/records.js), read at call time. Every member may be missing. */
  const data = () => window.IO_DATA || {};
  const artOf = () => window.IO_ART || {};
  const SERVICES = () => data().SERVICES || [];
  /** What the prototype is drawing now: the viewer of the screen being rendered (meta.viewer or spec.viewer). */
  const CTX = { viewer: 'owner', key: '', flags: new Set() };

  /* ===================================================================== helpers */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ic = (name, cls) => `<svg class="wb-i${cls ? ` ${cls}` : ''}" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
  const short = (value, n = 12) => {
    const s = String(value ?? '');
    if (s.startsWith('sha256:')) return s.length > 7 + n ? `${s.slice(0, 7 + n)}…` : s;
    return s.length > n + 2 ? `${s.slice(0, n)}…` : s;
  };
  const copyBtn = (value, what) => `<button class="wb-copy" type="button" data-copy="${esc(value)}" aria-label="Copy ${esc(what)}" title="Copy ${esc(what)}">${ic('copy', 'wb-i-xs wb-copy-i')}${ic('check', 'wb-i-xs wb-copied-i')}</button>`;
  const keys = (...ks) => `<span class="wb-keys">${ks.map((k) => `<kbd>${esc(k)}</kbd>`).join('')}</span>`;
  const TAG_TONE = { indigo: 'wbm-tag-indigo', gold: 'wbm-tag-gold', muted: 'wbm-tag-muted', danger: 'wb-tagx-danger', orchid: 'wb-tagx-orchid' };
  /** The live tag (wbm-tag). tone: '' (green; earn it), 'indigo', 'gold', 'muted', 'danger', 'orchid'. text is HTML. */
  const tag = (text, tone = '') => `<span class="wbm-tag${TAG_TONE[tone] ? ` ${TAG_TONE[tone]}` : ''}">${text}</span>`;
  /** The live pill (wb-pill-<tone>): done, running, ready, warn, failed, quiet. icon: a sprite name, 'pulse' or 'spin'. */
  const pill = (tone, text, icon) => `<span class="wb-pill wb-pill-${tone}">${icon === 'pulse' ? '<span class="wb-pulse wb-busy" aria-hidden="true"></span>' : icon === 'spin' ? '<span class="wb-spin-sm" aria-hidden="true"></span>' : icon ? ic(icon, 'wb-i-xs') : ''}${esc(text)}</span>`;
  /** The live receipt chip (wb-rc). label is text; value shows as code; {copy: value to copy, title}. */
  const rc = (icon, label, value, o = {}) => `<span class="wb-rc"${o.title ? ` title="${esc(o.title)}"` : ''}>${ic(icon, 'wb-i-xs')}${esc(label)}${value != null && value !== '' ? ` <code>${esc(value)}</code>` : ''}${o.copy ? copyBtn(o.copy, label) : ''}</span>`;
  /** A digest as a receipt chip, shortened, with the full digest in its title and its copy button. */
  const dig = (label, digest) => (digest ? rc('digest', label, short(digest), { title: digest, copy: digest }) : '');
  const pad = (n) => String(n).padStart(2, '0');
  const isIso = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) && Number.isFinite(Date.parse(v));
  const humanize = (k) => {
    const s = String(k).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase();
    return s.replace(/\b(id|url|uuid|ov3|api|slo|gke)\b/g, (m) => m.toUpperCase()).replace(/^./, (c) => c.toUpperCase());
  };
  /** RFC 6901 pointer resolution. Returns {ok, value}. */
  const resolve = (doc, pointer) => {
    if (pointer === '' || pointer == null) return { ok: doc !== undefined, value: doc };
    let at = doc;
    for (const raw of String(pointer).slice(1).split('/')) {
      const token = raw.replace(/~1/g, '/').replace(/~0/g, '~');
      if (Array.isArray(at)) {
        if (!/^(0|[1-9][0-9]*)$/.test(token) || Number(token) >= at.length) return { ok: false };
        at = at[Number(token)];
      } else if (at !== null && typeof at === 'object' && Object.prototype.hasOwnProperty.call(at, token)) at = at[token];
      else return { ok: false };
    }
    return { ok: at !== undefined, value: at };
  };

  /* --------------------------------------------------------------- times (ET) */
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /** US Eastern offset: UTC-4 from the second Sunday of March 2:00 to the first Sunday of November 2:00, else UTC-5. */
  function etOffset(ms) {
    const y = new Date(ms).getUTCFullYear();
    const sunday = (month, nth) => { const first = new Date(Date.UTC(y, month, 1)).getUTCDay(); return Date.UTC(y, month, 1 + ((7 - first) % 7) + 7 * (nth - 1)); };
    return ms >= sunday(2, 2) + 7 * 3600e3 && ms < sunday(10, 1) + 6 * 3600e3 ? -4 : -5;
  }
  function etParts(iso) {
    const ms = typeof iso === 'number' ? iso : Date.parse(iso);
    if (!Number.isFinite(ms)) return null;
    const d = new Date(ms + etOffset(ms) * 3600e3);
    return { y: d.getUTCFullYear(), mo: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds() };
  }
  /** "2:16 PM ET"; {seconds} "2:16:20 PM ET"; {date} "Dec 3, 2:16 PM ET"; {year} adds the year; {et:false} drops "ET". */
  function whenText(iso, o = {}) {
    const p = etParts(iso);
    if (!p) return String(iso ?? '');
    const t = `${(p.h % 12) || 12}:${pad(p.mi)}${o.seconds ? `:${pad(p.s)}` : ''} ${p.h < 12 ? 'AM' : 'PM'}${o.et === false ? '' : ' ET'}`;
    return o.date ? `${MONTHS[p.mo]} ${p.d}, ${o.year ? `${p.y}, ` : ''}${t}` : t;
  }
  /** A time as <time>, in ET, with the exact ISO string in datetime and title. Empty when no time is given. */
  const when = (iso, o = {}) => (iso == null || iso === '' ? '' : `<time datetime="${esc(iso)}" title="${esc(iso)}">${esc(whenText(iso, o))}</time>`);
  const etDay = (iso) => { const p = etParts(iso); return p ? `${p.y}-${p.mo}-${p.d}` : ''; };
  /** Seconds as the live workbench writes them: "0.6s", "47s", "3m 47s", "1h 04m". */
  function dur(seconds) {
    const n = Number(seconds);
    if (seconds == null || seconds === '' || !Number.isFinite(n)) return '';
    const s = Math.abs(n);
    if (s < 60) return Number.isInteger(s) ? `${s}s` : s < 10 ? `${s.toFixed(1)}s` : `${Math.round(s)}s`;
    if (s < 3600) { let m = Math.floor(s / 60); let r = Math.round(s - m * 60); if (r === 60) { m += 1; r = 0; } return `${m}m ${pad(r)}s`; }
    let h = Math.floor(s / 3600); let m = Math.round((s - h * 3600) / 60); if (m === 60) { h += 1; m = 0; }
    return `${h}h ${pad(m)}m`;
  }
  /** The duration from one ISO time to another, as dur() writes it; '' when either is missing. */
  const between = (a, b) => { const x = Date.parse(a); const y = Date.parse(b); return Number.isFinite(x) && Number.isFinite(y) ? dur((y - x) / 1000) : ''; };

  /* -------------------------------------------------------------------- people */
  const PERSON = (who) => (who === 'pilot' ? data().PILOT : data().VIEWER) || {};
  const viewerOf = (name) => PERSON(name || CTX.viewer);
  const rolesOf = (name) => (viewerOf(name).roles || []);
  const hasRole = (role, name) => !role || rolesOf(name).includes(role);
  /** A principal or a name as the person's name; "You" for the viewer of the screen. */
  function personName(who, o = {}) {
    if (who == null || who === '') return '';
    const me = viewerOf(o.viewer);
    if (who === me.principal || (o.you && who === me.name)) return 'You';
    for (const p of [data().VIEWER, data().PILOT]) if (p && (who === p.principal)) return p.name;
    return String(who);
  }

  /* ============================================================ evidence refs */
  const REF = {
    run: ['receipt', 'Run'], digest: ['digest', 'Digest'], signal: ['signal', 'Signal'], source: ['plug', 'Source'],
    record: ['contract', 'Record'], state: ['gauge', 'State'], trace: ['waterfall', 'Trace'], flight: ['route', 'Flight'],
  };
  /**
   * One piece of evidence as a chip: {kind: run|digest|signal|source|record|state|trace|flight, label, value, href,
   * owner, owned, viewer}. Links only when href is given, and never for another person's request (RI11): pass owned:false,
   * or owner (a principal) that isn't the viewer's. Digests are shortened (full in the title); ids and digests copy.
   */
  function ref(o = {}) {
    const kind = REF[o.kind] ? o.kind : 'record';
    const value = o.value == null ? '' : String(o.value);
    const me = viewerOf(o.viewer);
    const other = o.owned === false || (o.owner != null && o.owner !== me.principal);
    const href = other ? '' : (o.href ? (String(o.href).startsWith('#') ? o.href : `#${o.href}`) : '');
    const shown = value.startsWith('sha256:') ? short(value) : value.length > 40 ? short(value, 36) : value;
    const copyable = value && (['run', 'digest', 'trace', 'flight', 'signal'].includes(kind) || value.startsWith('sha256:'));
    const inner = `${ic(REF[kind][0], 'wb-i-xs')}<span class="wb-ref-k">${esc(o.label || REF[kind][1])}</span>${value ? `<code${shown !== value ? ` title="${esc(value)}"` : ''}>${esc(shown)}</code>` : ''}`;
    return `<span class="wb-rc wb-ref${other ? ' wb-ref-other' : ''}" data-ref="${kind}"${other ? ' title="Another person’s request: shown, never linked"' : ''}>${href ? `<a class="wb-ref-a" href="${esc(href)}">${inner}</a>` : inner}${copyable ? copyBtn(value, o.label || REF[kind][1]) : ''}</span>`;
  }
  const refs = (list, o = {}) => (Array.isArray(list) && list.length ? `<span class="wb-refs">${list.map((r) => ref({ viewer: o.viewer, ...r })).join('')}</span>` : '');

  /* =============================================================== views, codes */
  /** The published view for a contract, or null (a draft is not published). */
  const view = (contractId) => {
    const v = contractId && (data().VIEWS || {})[contractId];
    return v && (!v.state || v.state === 'published') ? v : null;
  };
  const TONE = { positive: 'wb-out-positive', neutral: 'wb-out-neutral', caution: 'wb-out-caution', negative: 'wb-out-negative' };
  const viewOf = (v) => (typeof v === 'string' ? view(v) : v || null);
  /** A code through a view's map: {code, label, tone, mapped}. The tone is only what the map gives. */
  function codeInfo(value, contractIdOrView, mapName) {
    const v = viewOf(contractIdOrView);
    const entry = value != null && v && v.maps && v.maps[mapName] ? v.maps[mapName][value] : undefined;
    return entry ? { code: value, label: entry.label, tone: entry.tone || '', mapped: true } : { code: value, label: value == null ? '' : String(value), tone: '', mapped: false };
  }
  /** A code as the live chip, labelled and toned by the view's map; a map entry without a tone is plain text; an
   * unmapped code shows as itself, marked as unmapped (V7). */
  function codeChip(value, mapName, v) {
    if (value == null) return '<span class="wb-muted">Not reported</span>';
    const c = codeInfo(value, v, mapName);
    if (c.mapped && !c.tone) return `<span class="wb-code-l" title="${esc(value)}">${esc(c.label)}</span>`;
    if (c.mapped) return `<span class="wb-out-chip ${TONE[c.tone] || TONE.neutral}" title="${esc(value)}"><i aria-hidden="true"></i>${esc(c.label)}</span>`;
    return `<span class="wb-out-chip wb-out-neutral wb-code-raw" title="This code has no label in the view’s map, so it shows as itself"><i aria-hidden="true"></i><code>${esc(value)}</code></span>`;
  }
  /** IO.code(value, contractId, mapName): a code through a published view's map (a chip), or the raw code, marked. */
  const code = (value, contractId, mapName) => codeChip(value, mapName, view(contractId));

  /* -------------------------------------------------------------- the resolver */
  const EXPECT = { text: 'text', code: 'a code', id: 'an id', digest: 'a digest', number: 'a number', integer: 'an integer', decimal: 'a number', percent: 'a number', bytes: 'a byte count', currency: 'a number', 'date-time': 'a time', date: 'a date', duration: 'seconds', principal: 'a principal', bool: 'a boolean', boolean: 'a boolean' };
  const typeName = (v) => (v === undefined ? 'nothing' : v === null ? 'null' : Array.isArray(v) ? 'an array' : typeof v === 'string' ? 'a string' : typeof v === 'number' ? 'a number' : typeof v === 'boolean' ? 'a boolean' : 'an object');
  const muted = (text) => `<span class="wb-muted">${esc(text)}</span>`;
  const mismatchError = (pointer, expected, actual) => Object.assign(new Error(`Expected ${expected} at ${pointer === '' ? '""' : pointer}. Received ${actual}.`), { mismatch: true, pointer, expected, actual });

  /** Format one value by its binding. Returns {html, text} or null when the value isn't of the declared kind. */
  function formatValue(binding, v, v0, o = {}) {
    const as = binding.as || 'text';
    switch (as) {
      case 'text': return typeof v === 'string' ? { html: esc(v), text: v } : typeof v === 'number' ? { html: esc(String(v)), text: String(v) } : null;
      case 'code': return typeof v === 'string' && v ? { html: binding.map ? codeChip(v, binding.map, v0) : `<code>${esc(v)}</code>`, text: v } : null;
      case 'id': return typeof v === 'string' && v ? { html: `<code${v.length > 44 ? ` title="${esc(v)}"` : ''}>${esc(v.length > 44 ? short(v, 40) : v)}</code>`, text: v } : null;
      case 'digest': return typeof v === 'string' && v ? { html: `<code title="${esc(v)}">${esc(short(v))}</code>${copyBtn(v, 'digest')}`, text: v } : null;
      case 'number': case 'integer': return typeof v === 'number' && Number.isFinite(v) && (as === 'number' || Number.isInteger(v)) ? { html: esc(v.toLocaleString('en-US')), text: String(v) } : null;
      case 'decimal': return typeof v === 'number' && Number.isFinite(v) ? { html: esc(v.toFixed(binding.places ?? 2)), text: v.toFixed(binding.places ?? 2) } : null;
      case 'percent': return typeof v === 'number' && Number.isFinite(v) ? { html: `${esc((binding.encoding === 'ratio' ? v * 100 : v).toLocaleString('en-US', { maximumFractionDigits: 1 }))}%`, text: String(v) } : null;
      case 'bytes': return Number.isSafeInteger(v) && v >= 0 ? { html: `${v.toLocaleString('en-US')} ${v === 1 ? 'byte' : 'bytes'}`, text: String(v) } : null;
      case 'currency': {
        if (typeof v !== 'number') return null;
        const c = binding.currency && binding.currency.pointer ? resolve(o.doc, binding.currency.pointer).value : binding.currency;
        const sym = { USD: '$', EUR: '€', GBP: '£' }[c] || '';
        return { html: `${sym}${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${sym ? '' : c ? ` ${esc(c)}` : ''}`, text: String(v) };
      }
      case 'date-time': {
        const iso = typeof v === 'number' ? new Date(binding.encoding === 'epoch-ms' ? v : v * 1000).toISOString() : v;
        return isIso(iso) ? { html: when(iso, { date: o.date !== false, seconds: !!(binding.seconds || o.seconds) }), text: iso } : null;
      }
      case 'date': return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? { html: `<time datetime="${esc(v)}">${esc(`${MONTHS[Number(v.slice(5, 7)) - 1]} ${Number(v.slice(8, 10))}, ${v.slice(0, 4)}`)}</time>`, text: v } : null;
      case 'duration': return typeof v === 'number' && v >= 0 ? { html: esc(dur(v)), text: String(v) } : null;
      case 'principal': return typeof v === 'string' && v ? { html: personName(v, { viewer: o.viewer }) === v ? `<code>${esc(v)}</code>` : esc(personName(v, { viewer: o.viewer })), text: v } : null;
      case 'bool': case 'boolean': return typeof v === 'boolean' ? { html: v ? 'Yes' : 'No', text: String(v) } : null;
      default: return { html: `<code>${esc(JSON.stringify(v))}</code>`, text: JSON.stringify(v) };
    }
  }

  /** Resolve and format a binding against a source (the record, or a row relative to it). Required bindings throw a
   * mismatch when the value is missing or of another kind; others draw "Not reported" (missing) or "None" (null). */
  function bindValue(ctx, binding, opt = {}) {
    if (!binding) return null;
    const src = opt.src === undefined ? ctx.doc : opt.src;
    const ptr = binding.pointer ?? '';
    if (opt.src === undefined) ctx.used.push(ptr);
    const r = resolve(src, ptr);
    const where = `${opt.base || ''}${ptr}`;
    if (!r.ok) {
      if (opt.required && !binding.optional) throw mismatchError(where, EXPECT[binding.as || 'text'] || 'a value', 'nothing');
      return { ok: false, html: muted(binding.absence || 'Not reported'), text: '' };
    }
    const f = formatValue(binding, r.value, ctx.view, { doc: ctx.doc, date: opt.date, seconds: opt.seconds, viewer: ctx.viewer });
    if (!f) {
      if (opt.required && !binding.optional) throw mismatchError(where, EXPECT[binding.as || 'text'] || 'a value', typeName(r.value));
      return { ok: false, html: r.value === null ? muted(binding.absence || 'None') : `<code title="Not ${esc(EXPECT[binding.as || 'text'])}">${esc(JSON.stringify(r.value))}</code>`, text: '' };
    }
    return { ok: true, ...f, raw: r.value };
  }
  const blockTitle = (label) => (label ? `<h4 class="wb-out-label">${esc(label)}</h4>` : '');
  const blockNone = (text) => `<p class="wb-blk-none">${ic('list', 'wb-i-xs')}<span>${esc(text)}</span></p>`;
  const holds = (when0, doc) => {
    if (!when0) return true;
    const r = resolve(doc, when0.pointer);
    if ('exists' in when0) return r.ok === when0.exists;
    if (!r.ok) return false;
    if ('equals' in when0) return r.value === when0.equals;
    if ('in' in when0) return when0.in.includes(r.value);
    return false;
  };
  /** An array a block binds (required unless the block says optional). */
  function arrayAt(ctx, b, binding, what) {
    const ptr = binding && binding.pointer != null ? binding.pointer : '';
    ctx.used.push(ptr);
    const r = resolve(ctx.doc, ptr);
    if (!r.ok || !Array.isArray(r.value)) {
      if (b.optional) return null;
      throw mismatchError(ptr, `an array of ${what}`, typeName(r.ok ? r.value : undefined));
    }
    return r.value;
  }
  /** A value of a row-relative binding, raw (for keys, grouping and node ids). */
  const rawAt = (row, binding) => (binding ? resolve(row, binding.pointer ?? '').value : undefined);
  /** Evidence an entry carries: an array of {kind, label, value, owner, href}, drawn as refs. */
  function entryEvidence(ctx, row, binding) {
    if (!binding) return '';
    const list = rawAt(row, binding);
    return Array.isArray(list) && list.length ? `<div class="wb-tl-ev">${refs(list, { viewer: ctx.viewer })}</div>` : '';
  }

  /** Draw one block of a view. ctx = {view, doc, used, o, viewer}. */
  function block(ctx, b) {
    const val = (binding, opt = {}) => bindValue(ctx, binding, opt);
    switch (b.primitive) {
      case 'headline': {
        const t = val(b.title, { required: true }); const s = val(b.subtitle); const st = val(b.status);
        return `<header class="wb-out-headline"><div>${b.kicker ? `<span class="wb-out-label">${esc(b.kicker)}</span>` : ''}<h3>${t.html}</h3>${s ? `<p>${s.html}</p>` : ''}</div>${st && st.ok ? st.html : ''}</header>`;
      }
      case 'figure': {
        const v = val(b.value, { required: true }); const t = val(b.time);
        const cap = (b.caption || []).find((c) => { if (c.when) ctx.used.push(c.when.pointer); return holds(c.when, ctx.doc); });
        return `<figure class="wb-out-figure"><figcaption class="wb-out-label">${esc(b.label || '')}</figcaption><strong>${v.html}</strong>${cap ? `<p>${esc(cap.text)}</p>` : ''}${t && t.ok ? `<p class="wb-out-figure-time">${ic('clock', 'wb-i-xs')}${t.html}</p>` : ''}</figure>`;
      }
      case 'status': {
        const dl = `<dl class="wb-out-status">${(b.items || []).map((it) => `<div><dt class="wb-out-label">${esc(it.label)}</dt><dd>${val(it.value).html}</dd></div>`).join('')}</dl>`;
        return b.label ? `<div>${blockTitle(b.label)}${dl}</div>` : dl;
      }
      case 'facts':
        return `<div>${blockTitle(b.label)}<dl class="wb-out-facts">${(b.rows || []).map((r) => `<div><dt>${esc(r.label)}</dt><dd>${val(r.value).html}</dd></div>`).join('')}</dl></div>`;
      case 'callout': {
        if (b.when) ctx.used.push(b.when.pointer);
        if (!holds(b.when, ctx.doc)) return '';
        const tone = TONE[b.tone] ? b.tone : 'neutral';
        return `<div class="wb-out-callout ${TONE[tone]}">${ic(tone === 'negative' || tone === 'caution' ? 'alert' : 'info', 'wb-i-sm')}<p>${esc(b.text)}</p></div>`;
      }
      case 'score': {
        const v = val(b.value, { required: true }); const g = val(b.grade);
        let gauge = '';
        if (b.scale && Number.isFinite(Number(v.raw))) {
          const step = Math.max(0, Math.min(20, Math.round(((Number(v.raw) - b.scale.min) / (b.scale.max - b.scale.min)) * 20)));
          gauge = `<div class="wb-out-gauge" aria-hidden="true"><div class="wb-out-gauge-track">${step > 0 ? `<i class="wb-w-${step}"></i>` : ''}</div><div class="wb-out-gauge-ends"><span>${esc(b.scale.min)}</span><span>${esc(b.scale.max)}</span></div></div>`;
        }
        return `<div class="wb-out-score"><div><div class="wb-out-label">${esc(b.label || '')}</div><strong>${v.html}</strong></div>${g && g.ok ? `<div class="wb-out-grade">${g.html}</div>` : ''}${gauge}</div>`;
      }
      case 'document': {
        const n = val(b.name, { required: true }); const d = val({ as: 'digest', ...b.digest }, { required: true }); const id = val({ as: 'id', ...b.id }, { required: true });
        const m = val({ as: 'text', ...b.mediaType }); const by = val({ ...b.bytes, as: 'bytes' });
        return `<div class="wb-out-document"><div class="wb-out-document-icon">${ic('file', 'wb-i-lg')}</div><div>${blockTitle(b.label)}<p class="wb-out-filename">${n.html}</p>
          <dl class="wb-out-document-meta"><div><dt>Media type</dt><dd>${m ? m.html : ''}</dd></div><div><dt>Size</dt><dd>${by ? by.html : ''}</dd></div><div><dt>Artifact ID</dt><dd>${id.html}</dd></div><div><dt>Digest</dt><dd>${d.html}</dd></div></dl>
          <p class="wb-out-document-state">${ic('info', 'wb-i-xs')}<span>The bytes aren’t readable through the SideFX API yet</span></p></div></div>`;
      }
      case 'evidence':
        return `<div>${blockTitle(b.label)}<dl class="wb-out-evidence">${(b.items || []).map((it) => { const f = val(it.value); return `<div><dt>${esc(it.label)}</dt><dd>${f.html}</dd></div>`; }).join('')}</dl></div>`;
      case 'markdown': {
        const f = val({ as: 'text', ...b.value }, { required: !b.optional });
        return `<div>${blockTitle(b.label)}${f.ok ? `<div class="wb-out-md">${markdown(f.raw)}</div>` : f.html}</div>`;
      }
      case 'section':
        return `<section class="wb-out-section">${blockTitle(b.label)}${(b.blocks || []).map((x) => block(ctx, x)).join('')}</section>`;
      case 'nested': {
        ctx.used.push(b.pointer);
        const r = resolve(ctx.doc, b.pointer);
        if (!r.ok || r.value === null) {
          if (b.optional && !r.ok) return '';
          if (b.optional || r.value === null) return `<div>${blockTitle(b.label)}${muted(r.value === null ? 'None' : b.absence || 'Not reported')}</div>`;
          throw mismatchError(b.pointer, 'an object', 'nothing');
        }
        // verbatim: the object exactly as its source gave it, with the source's own field names and values (a provider's
        // payload is evidence; humanizing its keys would put words in the provider's mouth).
        if (b.verbatim) return `<div>${blockTitle(b.label)}<pre class="wb-out-json" tabindex="0" aria-label="${esc(b.label || 'As given')}"><code>${esc(JSON.stringify(r.value, null, 2))}</code></pre>${b.note ? `<p class="wb-out-more">${esc(b.note)}</p>` : ''}</div>`;
        if (typeof r.value !== 'object' || Array.isArray(r.value)) throw mismatchError(b.pointer, 'an object', typeName(r.value));
        return `<div>${blockTitle(b.label)}${nestedCard(r.value, ctx)}</div>`;
      }
      case 'table': {
        const rows = arrayAt(ctx, b, b.rows, 'rows');
        if (!rows) return b.optional ? '' : `<div>${blockTitle(b.label)}${muted(b.absence || 'Not reported')}</div>`;
        if (!rows.length) return `<div>${blockTitle(b.label)}${blockNone(b.empty || 'None')}</div>`;
        const max = b.maxRows || 50;
        const cols = b.columns || [];
        const body = rows.slice(0, max).map((row, i) => `<tr>${cols.map((c) => `<td>${bindValue(ctx, c.value, { src: row, base: `${b.rows.pointer}/${i}` }).html}</td>`).join('')}</tr>`).join('');
        return `<div class="wb-out-table"><table>${b.label ? `<caption>${esc(b.label)}</caption>` : ''}<thead><tr>${cols.map((c) => `<th scope="col">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>${rows.length > max ? `<p class="wb-out-more">${(rows.length - max).toLocaleString('en-US')} more rows in the Data tab</p>` : ''}`;
      }
      case 'list': {
        const items = arrayAt(ctx, b, b.items, 'items');
        if (!items) return `<div>${blockTitle(b.label)}${muted(b.absence || 'Not reported')}</div>`;
        if (!items.length) return `<div>${blockTitle(b.label)}${blockNone(b.empty || 'None')}</div>`;
        const lis = items.map((it, i) => `<li>${bindValue(ctx, b.item || { pointer: '', as: 'text' }, { src: it, base: `${b.items.pointer}/${i}` }).html}</li>`).join('');
        return `<div>${blockTitle(b.label)}${b.style === 'chips' ? `<ul class="wb-out-chips">${lis}</ul>` : `<ul class="wb-out-bullets">${lis}</ul>`}</div>`;
      }
      case 'timeline': return timelineBlock(ctx, b);
      case 'relations': return relationsBlock(ctx, b);
      case 'comparison': return comparisonBlock(ctx, b);
      default:
        throw Object.assign(new Error(`Unknown primitive "${b.primitive}"`), { mismatch: true, pointer: '', expected: 'a primitive of the inventory', actual: `"${b.primitive}"` });
    }
  }

  /** Markdown: paragraphs and lists only, every character escaped (no HTML, links or emphasis). */
  function markdown(text) {
    const out = [];
    let list = null;
    let para = [];
    const flushPara = () => { if (para.length) { out.push(`<p>${esc(para.join(' '))}</p>`); para = []; } };
    const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map((x) => `<li>${esc(x)}</li>`).join('')}</${list.tag}>`); list = null; } };
    for (const line of String(text ?? '').split(/\r?\n/)) {
      const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
      const num = /^\s*\d+[.)]\s+(.*)$/.exec(line);
      if (bullet || num) {
        flushPara();
        const tagName = bullet ? 'ul' : 'ol';
        if (!list || list.tag !== tagName) { flushList(); list = { tag: tagName, items: [] }; }
        list.items.push((bullet || num)[1]);
      } else if (!line.trim()) { flushPara(); flushList(); } else { flushList(); para.push(line.trim()); }
    }
    flushPara(); flushList();
    return out.join('');
  }

  /* ---------------------------------------------- candidate primitive: timeline */
  /** timeline: {entries:{pointer}, at, actor, kind (map), line, evidence (pointer to refs), group}. One row per entry;
   * with group, consecutive entries with the same kind and line collapse into one row with "× n" (RI13). */
  function timelineBlock(ctx, b) {
    const entries = arrayAt(ctx, b, b.entries, 'entries');
    if (!entries) return `<div>${blockTitle(b.label)}${muted(b.absence || 'Not reported')}</div>`;
    if (!entries.length) return `<div class="wb-tl-wrap">${blockTitle(b.label)}${blockNone(b.empty || 'No entries yet')}</div>`;
    const rows = [];
    entries.forEach((e, i) => {
      const k = JSON.stringify([rawAt(e, b.kind), rawAt(e, b.line)]);
      const last = rows[rows.length - 1];
      if (b.group && last && last.k === k) { last.n += 1; last.lastEntry = e; last.lastIndex = i; } else rows.push({ k, e, i, n: 1, lastEntry: e, lastIndex: i });
    });
    const days = new Set(b.at ? entries.map((e) => etDay(rawAt(e, b.at))).filter(Boolean) : []);
    const base = b.entries.pointer;
    const lis = rows.map((r) => {
      const at = b.at ? bindValue(ctx, b.at, { src: r.e, base: `${base}/${r.i}`, date: days.size > 1, seconds: true }) : null;
      const lastAt = r.n > 1 && b.at ? rawAt(r.lastEntry, b.at) : null;
      const actor = b.actor ? bindValue(ctx, b.actor, { src: r.e, base: `${base}/${r.i}` }) : null;
      const kindRaw = rawAt(r.e, b.kind);
      const kind = b.kind ? bindValue(ctx, b.kind, { src: r.e, base: `${base}/${r.i}` }) : null;
      const line = b.line ? bindValue(ctx, b.line, { src: r.e, base: `${base}/${r.i}` }) : null;
      const times = r.n > 1 ? `<span class="wb-tl-x" title="${r.n} consecutive entries with the same kind and line, counted once${lastAt && isIso(lastAt) ? `; the last at ${esc(whenText(lastAt, { seconds: true, date: true }))}` : ''}">× ${r.n}</span>` : '';
      return `<li class="wb-tl-row"${kindRaw != null ? ` data-kind="${esc(kindRaw)}"` : ''}>
        ${b.at ? `<span class="wb-tl-at">${at ? at.html : ''}</span>` : ''}<span class="wb-tl-node" aria-hidden="true"></span>
        <div class="wb-tl-main"><div class="wb-tl-h">${kind ? `<span class="wb-tl-kind">${kind.html}</span>` : ''}${actor && actor.ok ? `<span class="wb-tl-actor">${actor.html}</span>` : ''}${times}</div>
        ${line ? `<p class="wb-tl-line">${line.html}</p>` : ''}${entryEvidence(ctx, r.e, b.evidence)}</div></li>`;
    }).join('');
    const collapsed = entries.length - rows.length;
    return `<div class="wb-tl-wrap">${blockTitle(b.label)}<ol class="wb-tl${b.at ? '' : ' wb-tl-noat'}">${lis}</ol>${collapsed > 0 ? `<p class="wb-out-more">${entries.length.toLocaleString('en-US')} entries in ${rows.length.toLocaleString('en-US')} rows: repeats are counted, not multiplied</p>` : ''}</div>`;
  }

  /* --------------------------------------------- candidate primitive: relations */
  /** relations: {nodes:{pointer}, edges:{pointer}, node:{id, label, kind (map), state (map)}}. Nodes in levels from
   * the roots (edges {from, to}), drawn as connected cards on wide screens and as an indented list on phones: the
   * same nested list, restyled. A node reached twice is drawn once and referred to the second time. */
  function relationsBlock(ctx, b) {
    const nodes = arrayAt(ctx, b, b.nodes, 'nodes');
    const edges = b.edges ? (arrayAt(ctx, { optional: true }, b.edges, 'edges') || []) : [];
    if (!nodes) return `<div>${blockTitle(b.label)}${muted(b.absence || 'Not reported')}</div>`;
    if (!nodes.length) return `<div class="wb-rel-wrap">${blockTitle(b.label)}${blockNone(b.empty || 'Nothing is affected')}</div>`;
    const nb = b.node || {};
    const idOf = (n) => String(rawAt(n, nb.id || { pointer: '/id' }));
    const byId = new Map(nodes.map((n, i) => [idOf(n), { n, i }]));
    const kids = new Map();
    const hasParent = new Set();
    for (const e of edges) {
      const from = String(e.from); const to = String(e.to);
      if (!byId.has(from) || !byId.has(to)) continue;
      if (!kids.has(from)) kids.set(from, []);
      kids.get(from).push(to);
      hasParent.add(to);
    }
    const base = b.nodes.pointer;
    const placed = new Set();
    const card = (id) => {
      const { n, i } = byId.get(id);
      const at = { src: n, base: `${base}/${i}` };
      const label = nb.label ? bindValue(ctx, nb.label, at) : { html: esc(id) };
      const kind = nb.kind ? bindValue(ctx, nb.kind, at) : null;
      const stRaw = nb.state ? rawAt(n, nb.state) : undefined;
      const tone = nb.state && nb.state.map && stRaw != null ? codeInfo(stRaw, ctx.view, nb.state.map).tone : '';
      const state = nb.state ? bindValue(ctx, nb.state, at) : null;
      return `<div class="wb-rel-node${tone && tone !== 'neutral' ? ` wb-rel-${tone}` : ''}">${kind ? `<span class="wb-rel-kind">${kind.html}</span>` : ''}<b class="wb-rel-label">${label.html}</b>${state ? `<span class="wb-rel-state">${state.html}</span>` : ''}</div>`;
    };
    const item = (id, depth) => {
      if (placed.has(id) || depth > 12) return `<li class="wb-rel-item wb-rel-again"><div class="wb-rel-node wb-rel-ref">${ic('relations', 'wb-i-xs')}<span>${esc(byId.has(id) && nb.label ? rawAt(byId.get(id).n, nb.label) : id)}</span><small>drawn above</small></div></li>`;
      placed.add(id);
      const ch = kids.get(id) || [];
      return `<li class="wb-rel-item">${card(id)}${ch.length ? `<ul class="wb-rel-kids">${ch.map((c) => item(c, depth + 1)).join('')}</ul>` : ''}</li>`;
    };
    const roots = nodes.map(idOf).filter((id) => !hasParent.has(id));
    let html = roots.map((id) => item(id, 0)).join('');
    for (const n of nodes) { const id = idOf(n); if (!placed.has(id)) html += item(id, 0); }
    return `<div class="wb-rel-wrap">${blockTitle(b.label)}<ul class="wb-rel" aria-label="${esc(b.label || 'Relations')}">${html}</ul></div>`;
  }

  /* -------------------------------------------- candidate primitive: comparison */
  /** comparison: {left:{label, rows:{pointer}}, right:{label, rows:{pointer}}, key, line, verdict (map)}. Rows are
   * matched by key; one verdict per row; a row on one side only shows as missing on the other. */
  function comparisonBlock(ctx, b) {
    const left = arrayAt(ctx, b, b.left && b.left.rows, 'rows');
    const right = arrayAt(ctx, b, b.right && b.right.rows, 'rows');
    if (!left || !right) return `<div>${blockTitle(b.label)}${muted(b.absence || 'Not reported')}</div>`;
    const keyOf = (row) => JSON.stringify(rawAt(row, b.key || { pointer: '/key' }) ?? null);
    const rIndex = new Map(right.map((row, i) => [keyOf(row), i]));
    const lKeys = new Set(left.map(keyOf));
    const pairs = left.map((row, i) => ({ l: row, li: i, r: rIndex.has(keyOf(row)) ? right[rIndex.get(keyOf(row))] : null, ri: rIndex.get(keyOf(row)) }));
    right.forEach((row, i) => { if (!lKeys.has(keyOf(row))) pairs.push({ l: null, r: row, ri: i }); });
    if (!pairs.length) return `<div class="wb-vs-wrap">${blockTitle(b.label)}${blockNone(b.empty || 'Nothing to compare')}</div>`;
    const lLabel = (b.left && b.left.label) || 'Left';
    const rLabel = (b.right && b.right.label) || 'Right';
    const side = (row, i, sideB, label) => (row ? (b.line ? bindValue(ctx, b.line, { src: row, base: `${sideB.rows.pointer}/${i}` }).html : '') : `<span class="wb-vs-missing" title="No row with this ${esc(String(b.key && b.key.pointer || 'key').replace(/^\//, ''))} on the ${esc(label)} side">${ic('gap', 'wb-i-xs')}Missing</span>`);
    const rowsHtml = pairs.map((p) => {
      const keyRaw = rawAt(p.l || p.r, b.key || { pointer: '/key' });
      const keyHtml = b.key && b.key.as ? bindValue(ctx, b.key, { src: p.l || p.r }).html : `<code>${esc(keyRaw)}</code>`;
      const vSrc = p.r && b.verdict && resolve(p.r, b.verdict.pointer).ok ? p.r : p.l && b.verdict && resolve(p.l, b.verdict.pointer).ok ? p.l : null;
      const verdict = b.verdict ? (vSrc ? bindValue(ctx, b.verdict, { src: vSrc }).html : muted(p.r ? 'No verdict' : 'Not recorded')) : '';
      return `<div class="wb-vs-row${p.l && p.r ? '' : ' wb-vs-one'}" role="row"><span class="wb-vs-key" role="cell">${keyHtml}</span><span class="wb-vs-l" role="cell" data-side="${esc(lLabel)}">${side(p.l, p.li, b.left, lLabel)}</span><span class="wb-vs-r" role="cell" data-side="${esc(rLabel)}">${side(p.r, p.ri, b.right, rLabel)}</span>${b.verdict ? `<span class="wb-vs-v" role="cell">${verdict}</span>` : ''}</div>`;
    }).join('');
    return `<div class="wb-vs-wrap">${blockTitle(b.label)}<div class="wb-vs${b.verdict ? '' : ' wb-vs-nov'}" role="table" aria-label="${esc(b.label || 'Comparison')}"><div class="wb-vs-row wb-vs-head" role="row"><span role="columnheader">Step</span><span role="columnheader">${esc(lLabel)}</span><span role="columnheader">${esc(rLabel)}</span>${b.verdict ? '<span role="columnheader">Verdict</span>' : ''}</div>${rowsHtml}</div></div>`;
  }

  /* ------------------------------------------------------- render, generic, data */
  /** Every pointer the generic "also" section must still show: the record minus what the view drew (V5). */
  function prune(value, path, covered) {
    if (covered.some((c) => c === path || (c !== '' && path.startsWith(`${c}/`)) || c === '')) return undefined;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const out = {};
      for (const [k, v] of Object.entries(value)) {
        const p = prune(v, `${path}/${k.replace(/~/g, '~0').replace(/\//g, '~1')}`, covered);
        if (p !== undefined) out[k] = p;
      }
      return Object.keys(out).length ? out : undefined;
    }
    return value;
  }
  /** Render a record by its view. Returns {ok:true, html} or {ok:false, why, pointer, expected, actual}.
   * o: {also: 'closed' (default) | 'open' | false, viewer}. */
  function renderView(v, doc, o = {}) {
    if (!v || !Array.isArray(v.blocks)) return { ok: false, why: 'The view declares no blocks' };
    const ctx = { view: v, doc, used: [], o, viewer: o.viewer || CTX.viewer };
    try {
      const html = v.blocks.map((b) => block(ctx, b)).join('');
      const covered = ctx.used.concat(['/contractId', v.outcomeStatus ? v.outcomeStatus.pointer : '/contractId'], (v.omitted || []).map((x) => x.pointer)).filter((p) => p != null);
      const rest = o.also === false ? undefined : prune(doc, '', covered.filter((p) => p !== ''));
      const n = rest ? Object.keys(rest).length : 0;
      const also = rest && n ? `<details class="wb-out-also wb-also-fold"${o.also === 'open' ? ' open' : ''}><summary class="wb-out-label">Also in this record <span class="wb-also-n">${n}</span></summary>${genericView(rest)}</details>` : '';
      return { ok: true, html: html + also };
    } catch (e) {
      if (e.mismatch) return { ok: false, why: e.message, pointer: e.pointer, expected: e.expected, actual: e.actual };
      throw e;
    }
  }

  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const CODE_LIKE = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$|^[A-Z]{2,}$/;
  function scalarHtml(v) {
    if (v === null) return muted('empty');
    if (typeof v === 'boolean') return v ? 'Yes' : 'No';
    if (typeof v === 'number') return esc(v.toLocaleString('en-US', { maximumFractionDigits: 6 }));
    const s = String(v);
    if (/^sha256:[0-9a-f]{64}$/.test(s)) return `<code title="${esc(s)}">${esc(short(s))}</code>`;
    if (UUID.test(s)) return `<code>${esc(s)}</code>`;
    if (CODE_LIKE.test(s)) return `<span class="wb-out-chip wb-out-neutral"><i aria-hidden="true"></i>${esc(s)}</span>`;
    if (isIso(s)) return when(s, { date: true });
    if (s.length > 120 || /[\r\n]/.test(s)) return `<div class="wb-out-md">${markdown(s)}</div>`;
    return esc(s);
  }
  const gRow = (label, html) => `<dl class="wb-out-generic-row"><dt>${esc(label)}</dt><dd>${html}</dd></dl>`;
  function genericEntry(label, v, depth) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      if (depth >= 4) return gRow(label, '<span class="wb-out-more">More detail in the Data tab</span>');
      const inner = Object.entries(v).filter(([, x]) => x !== undefined);
      return `<section class="wb-out-generic-group"><h4>${esc(label)}</h4>${inner.length ? `<div class="wb-out-generic">${inner.map(([k, x]) => genericEntry(humanize(k), x, depth + 1)).join('')}</div>` : '<p class="wb-out-more">Empty</p>'}</section>`;
    }
    if (Array.isArray(v)) {
      if (!v.length) return gRow(label, muted('None'));
      if (v.every((x) => x === null || typeof x !== 'object')) return gRow(label, `<ul class="wb-out-chips">${v.map((x) => `<li>${scalarHtml(x)}</li>`).join('')}</ul>`);
      if (v.every((x) => x && typeof x === 'object' && !Array.isArray(x))) {
        const counts = new Map();
        v.forEach((row) => Object.keys(row).forEach((k) => counts.set(k, (counts.get(k) || 0) + 1)));
        const cols = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => k);
        const max = 20;
        const cell = (x) => (x === undefined ? '' : x && typeof x === 'object' ? '<span class="wb-out-more">…</span>' : scalarHtml(x));
        return `<section class="wb-out-generic-group"><h4>${esc(label)}</h4><div class="wb-out-table"><table><thead><tr>${cols.map((c) => `<th scope="col">${esc(humanize(c))}</th>`).join('')}</tr></thead><tbody>${v.slice(0, max).map((row) => `<tr>${cols.map((c) => `<td>${cell(row[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${v.length > max ? `<p class="wb-out-more">${v.length - max} more rows in the Data tab</p>` : ''}</section>`;
      }
      return gRow(label, '<span class="wb-out-more">More detail in the Data tab</span>');
    }
    return gRow(label, scalarHtml(v));
  }
  /** A record drawn from its own field names (no view): the live generic view's markup. */
  function genericView(doc) {
    if (!doc || typeof doc !== 'object') return `<p class="wb-out-more">${esc(doc == null ? 'Empty' : String(doc))}</p>`;
    const entries = Object.entries(doc).filter(([k, x]) => k !== 'contractId' && x !== undefined);
    if (!entries.length) return '<p class="wb-out-more">Empty</p>';
    return `<div class="wb-out-generic">${entries.map(([k, v]) => genericEntry(humanize(k), v, 1)).join('')}</div>`;
  }
  /** The Data tab: the exact JSON, pretty-printed, with its digest. meta: {digest, caption, by, at}. */
  function dataView(doc, meta = {}) {
    const text = JSON.stringify(doc, null, 2);
    const digest = meta.digest || (doc && typeof doc.digest === 'string' && doc.digest.startsWith('sha256:') ? doc.digest : '');
    return `<div class="wb-out-data-head"><span>${esc(meta.caption || 'The record, exactly as kept, pretty-printed')} · ${text.length.toLocaleString('en-US')} characters</span>${copyBtn(text, 'data')}</div>
      ${digest ? `<p class="wb-data-digest">${ic('digest', 'wb-i-xs')}<span>Digest</span><code title="${esc(digest)}">${esc(digest)}</code>${copyBtn(digest, 'digest')}</p>` : ''}
      ${meta.by || meta.at ? asRead({ by: meta.by, at: meta.at }) : ''}
      <pre class="wb-out-json" tabindex="0" aria-label="The record, pretty-printed"><code>${esc(text)}</code></pre>`;
  }

  let SEQ = 0;
  /** A nested object inside a record: drawn with its own contract's view, or generically (live wb-out-nested). */
  function nestedCard(obj, ctx) {
    const v = obj.contractId ? view(obj.contractId) : null;
    let body; let foot;
    if (v) {
      const r = renderView(v, obj, { also: 'closed', viewer: ctx && ctx.viewer });
      body = r.ok ? r.html : `${mismatchBlock(v, r)}${genericView(obj)}`;
      foot = r.ok ? `Shown with view <b>${esc(v.name)} r${esc(v.revision)}</b>` : `Generic view · <b>${esc(v.name)} r${esc(v.revision)}</b>`;
    } else { body = genericView(obj); foot = 'Generic view'; }
    return `<section class="wb-out-nested" aria-label="Nested record"><div class="wb-out-nested-head"><span class="wb-out-contract">${ic('file', 'wb-i-xs')}<span>${esc(obj.contractId || 'No contract named')}</span></span></div>${body}<div class="wb-out-nested-foot">${foot}</div></section>`;
  }
  const mismatchBlock = (v, r) => `<div class="wb-out-mismatch">${ic('alert', 'wb-i-sm')}<div><strong>Doesn’t match its view (${esc(v.name)} r${esc(v.revision)})</strong><p>${r.pointer != null ? `Expected ${esc(r.expected)} at <code>${esc(r.pointer === '' ? '""' : r.pointer)}</code>. Received ${esc(r.actual)}.` : esc(r.why)} Shown from its field names instead; nothing of the view is guessed.</p></div></div>`;
  const norm = (h) => (h == null || h === '' ? '' : String(h).startsWith('#') ? String(h) : `#${h}`);

  /**
   * A record as a card (the live outcome card): its contract, its status from the view's outcomeStatus, View and
   * Data tabs, the body drawn by the resolver (or generically, or "doesn't match its view"), the foot "Shown with view
   * NAME rN", and the provenance when kept is given.
   * o: {doc, view (default the published view for doc.contractId; null forces the generic view), tab: 'view'|'data',
   *     viewHref, dataHref (hash keys; when neither is given the tabs switch in place, as live), title (frame words),
   *     kept: {by, at, digest}, digest (for the Data tab), compact, also: 'closed'|'open'|false, viewer}
   */
  function recordCard(o = {}) {
    const doc = o.doc;
    if (!doc || typeof doc !== 'object') return absence('not-published', { title: o.title ? `${o.title}: not published` : undefined });
    const v = o.view === undefined ? view(doc.contractId) : viewOf(o.view);
    const id = `gx-rec-${++SEQ}`;
    const linked = !!(o.viewHref || o.dataHref);
    const tab = o.tab === 'data' ? 'data' : 'view';
    let status = '';
    if (v && v.outcomeStatus) {
      const r = resolve(doc, v.outcomeStatus.pointer);
      if (r.ok && typeof r.value === 'string') status = `<span class="wb-out-card-status"><span>Status</span>${codeChip(r.value, v.outcomeStatus.map, v)}</span>`;
    }
    let viewBody; let foot; let mismatch = false;
    if (v) {
      const r = renderView(v, doc, { also: o.also === undefined ? 'closed' : o.also, viewer: o.viewer });
      if (r.ok) { viewBody = r.html; foot = `Shown with view <b>${esc(v.name)} r${esc(v.revision)}</b>`; } else { mismatch = true; status = ''; viewBody = mismatchBlock(v, r) + genericView(doc); foot = `Generic view · <b>${esc(v.name)} r${esc(v.revision)}</b>`; }
    } else {
      viewBody = `<div class="wb-out-nudge">${ic('layers', 'wb-i-sm')}<strong>No view for this record yet: it’s shown from its own field names</strong></div>${genericView(doc)}`;
      foot = 'Generic view';
    }
    const cohort = doc.cohort === 'REHEARSAL' ? stateMark('rehearsal') : '';
    const tabs = linked
      ? `<nav class="wb-out-tabs" aria-label="The record"><a class="wb-out-tab wb-out-tablink" href="${esc(norm(o.viewHref || CTX.key))}"${tab === 'view' ? ' aria-current="page"' : ''}>View</a><a class="wb-out-tab wb-out-tablink" href="${esc(norm(o.dataHref || CTX.key))}"${tab === 'data' ? ' aria-current="page"' : ''}>${ic('database', 'wb-i-xs')}Data</a></nav>`
      : `<div class="wb-out-tabs" role="group" aria-label="The record"><label><input class="visually-hidden wb-out-tab-input" type="radio" name="${id}-tab" value="view" aria-controls="${id}-view"${tab === 'view' ? ' checked' : ''}><span class="wb-out-tab">View</span></label><label><input class="visually-hidden wb-out-tab-input" type="radio" name="${id}-tab" value="data" aria-controls="${id}-data"${tab === 'data' ? ' checked' : ''}><span class="wb-out-tab">${ic('database', 'wb-i-xs')}Data</span></label></div>`;
    const viewPanel = `<div class="wb-out-panel wb-out-view-panel" id="${id}-view">${viewBody}</div>`;
    const dataPanel = `<div class="wb-out-panel wb-out-data-panel" id="${id}-data">${dataView(doc, { digest: o.digest || (o.kept && o.kept.digest) })}</div>`;
    const kept = o.kept ? `<span class="wb-rec-kept">${ic('eye', 'wb-i-xs')}<span>As read by <b>${esc(personName(o.kept.by, { viewer: o.viewer }) || 'someone')}</b>${o.kept.at ? `, ${when(o.kept.at, { date: true })}` : ''}</span>${o.kept.digest ? `<code title="${esc(o.kept.digest)}">${esc(short(o.kept.digest))}</code>` : ''}</span>` : '';
    return `<section class="wb-out-card wb-rec${mismatch ? ' wb-out-card-mismatch' : ''}${o.compact ? ' wb-rec-compact' : ''}" aria-label="${esc(o.title || 'Record')}">
      <header class="wb-out-header">${o.title ? `<span class="wb-rec-title">${esc(o.title)}</span>` : ''}<span class="wb-out-contract">${ic('file', 'wb-i-xs')}<span>${esc(doc.contractId || 'No contract named')}</span></span>${cohort}${status}${tabs}</header>
      ${linked ? (tab === 'data' ? dataPanel : viewPanel) : viewPanel + dataPanel}
      <footer class="wb-out-footer"><span>${ic('layers', 'wb-i-xs')}<span>${foot}</span></span>${kept}</footer>
    </section>`;
  }

  /* ============================================================ the 6.4 states */
  const STATES = {
    'not-declared': { icon: 'gap', title: 'Not declared', text: 'The estate declares no capability or protocol for this yet.' },
    'not-published': { icon: 'eye-off', title: 'Not published', text: 'The estate holds it, and no read gives it to this consumer yet.' },
    unobserved: { icon: 'signal-off', title: 'Unobserved', text: 'There is no current observation of the service. Losing the observation is not evidence of health.' },
    none: { icon: 'list', title: 'None', text: 'Observed, and there is nothing.' },
    unavailable: { icon: 'alert', title: 'Unavailable', text: 'The read failed just now. What was last read is shown as last read, never as current.' },
    'as-read': { icon: 'eye', title: 'As read', text: '' },
    uncertain: { icon: 'uncertain', title: 'Uncertain', text: 'Its effect is not established. Nothing is retried on its own.' },
    refused: { icon: 'refused', title: 'Refused', text: 'The estate did not accept this approval. Nothing ran.' },
    rehearsal: { icon: 'rehearsal', title: 'Rehearsal', text: 'This belongs to a rehearsal: confined, and counted apart from the service’s real incidents.' },
  };
  const stateKey = (s) => (STATES[s] ? s : 'none');
  /**
   * A 6.4 state as a block (or, with compact, an inline mark with its words). Never a positive tone, a check or green.
   * state: not-declared | not-published | unobserved (needs since) | none | unavailable | as-read | uncertain | refused |
   * rehearsal. o: {title, text (plain text; the defaults are the frame's words), since (ISO), by, at (who read it, when:
   * "last read" for unavailable, "read" otherwise), code (refused: the estate's code), compact, action (HTML, or
   * {href, label, icon}), html (extra HTML, e.g. what was last read)}.
   */
  function absence(state, o = {}) {
    const k = stateKey(state);
    const s = STATES[k];
    const title = o.title || s.title;
    const since = k === 'unobserved' ? (o.since ? ` <span class="wb-abs-since">since ${when(o.since, { date: true })}</span>` : ' <span class="wb-abs-since">since: not stated</span>') : '';
    const text = o.text != null ? o.text : s.text;
    if (o.compact) return `<span class="wb-abs wb-abs-${k} wb-abs-compact">${ic(s.icon, 'wb-i-xs')}<b>${esc(title)}</b>${since}${o.code ? ` <code>${esc(o.code)}</code>` : ''}${text && o.text != null ? `<span class="wb-abs-x">${esc(text)}</span>` : ''}</span>`;
    const by = o.by || o.at ? `<p class="wb-abs-meta">${ic('eye', 'wb-i-xs')}<span>${k === 'unavailable' ? 'Last read' : 'Read'}${o.by ? ` by <b>${esc(personName(o.by) || o.by)}</b>` : ''}${o.at ? `, ${when(o.at, { date: true })}` : ''}</span></p>` : '';
    const codeLine = o.code ? `<p class="wb-abs-code"><span>Code</span><code>${esc(o.code)}</code></p>` : '';
    const action = o.action ? (typeof o.action === 'string' ? o.action : `<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${esc(norm(o.action.href))}">${o.action.icon ? ic(o.action.icon, 'wb-i-sm') : ''}${esc(o.action.label)}</a>`) : '';
    return `<div class="wb-abs wb-abs-${k}" role="note"><span class="wb-abs-ico">${ic(s.icon, 'wb-i-sm')}</span><div class="wb-abs-body"><p class="wb-abs-t"><b>${esc(title)}</b>${since}</p>${text ? `<p class="wb-abs-x">${esc(text)}</p>` : ''}${codeLine}${by}${o.html || ''}</div>${action ? `<div class="wb-abs-a">${action}</div>` : ''}</div>`;
  }
  /** A 6.4 state as a small inline mark: its icon and its word. */
  const stateMark = (state, text) => { const k = stateKey(state); return `<span class="wb-smk wb-smk-${k}">${ic(STATES[k].icon, 'wb-i-xs')}${esc(text || STATES[k].title)}</span>`; };
  /** Whose read it is and when, for anything kept: {by (name or principal), at, digest, what}. */
  const asRead = (o = {}) => `<p class="wb-asread">${ic('eye', 'wb-i-xs')}<span>${esc(o.what || 'As read')} by <b>${esc(personName(o.by) || 'someone')}</b>${o.at ? `, ${when(o.at, { date: true })}` : ''}</span>${o.digest ? `<code title="${esc(o.digest)}">${esc(short(o.digest))}</code>${copyBtn(o.digest, 'digest')}` : ''}</p>`;
  /** The band on every screen of a rehearsal's records (RD12). */
  const rehearsalBand = (text) => `<div class="wb-rh-band" role="note">${ic('rehearsal', 'wb-i-sm')}<b>Rehearsal</b><span>${esc(text || 'A confined disturbance. Its records carry their cohort, and nothing here is counted with the service’s real incidents.')}</span></div>`;
  /** Small labels: a figure is invented (sample), or real and retained. */
  const sampleMark = (text) => `<span class="wb-sample">${ic('flask', 'wb-i-xs')}${esc(text || 'Sample')}</span>`;
  const realMark = (text) => `<span class="wb-real">${ic('receipt', 'wb-i-xs')}${esc(text || 'Real · retained')}</span>`;

  /* ======================================================= three states, never one */
  /** Where each state's words live: [contract, map]. IO_DATA.TRIPLE may override. */
  const TRIPLE = () => ({ condition: ['service-condition.v1', 'conditions'], incident: ['incident.v1', 'states'], recovery: ['service-restoration-assessment.v1', 'recovery'], ...(data().TRIPLE || {}) });
  const TRI_SLOTS = [['condition', 'Service', 'gauge'], ['incident', 'Incident', 'siren'], ['recovery', 'Recovery', 'recovery']];
  /**
   * The three states kept apart (3.4): three separately labelled blocks, Service (the condition), Incident and Recovery,
   * each labelled and toned by its own record's view map. Never one pill, one color or one icon.
   * o: {condition: {code, at}, incident: {code, at}, recovery: {code, at}, compact}
   */
  // The three facts the frame owns (plan 3.4 and 6.5, draft 2): whether the service is observed, whether the incident is
  // active or closed, whether its restoration is verified. They come from members that are not codes (a record passed as
  // o.doc, or observed/active/verified on a slot), are drawn above any view and look the same everywhere: no view can
  // restyle them. Only a verified restoration is positive.
  const FACT = {
    condition: (d) => (d && d.condition && typeof d.condition.observed === 'boolean' ? d.condition.observed : undefined),
    incident: (d) => (d && typeof d.active === 'boolean' ? d.active : undefined),
    recovery: (d) => (d && d.recovery && typeof d.recovery.verified === 'boolean' ? d.recovery.verified : undefined),
  };
  const FACT_WORDS = { condition: ['Observation current', 'No current observation', 'eye', 'eye-off'], incident: ['Active', 'Closed', 'siren', 'archive'], recovery: ['Restoration verified', 'Restoration not verified', 'verified', 'uncertain'] };
  function factMark(key, v) {
    if (typeof v !== 'boolean') return '';
    const [yes, no, iy, ino] = FACT_WORDS[key];
    const look = key === 'recovery' ? (v ? 'pos' : 'neu') : key === 'condition' ? (v ? 'neu' : 'cau') : 'neu';
    return `<span class="wb-tri-fact wb-tri-fact-${look}" title="Drawn by the page from the read, never by a view">${ic(v ? iy : ino, 'wb-i-xs')}${v ? yes : no}</span>`;
  }
  function triple(o = {}) {
    const cfg = TRIPLE();
    const slot = ([key, label, icon]) => {
      const s = o[key];
      const fact = s && typeof s[{ condition: 'observed', incident: 'active', recovery: 'verified' }[key]] === 'boolean' ? s[{ condition: 'observed', incident: 'active', recovery: 'verified' }[key]] : FACT[key](o.doc);
      const [contract, map] = cfg[key];
      const value = s && s.code != null ? codeChip(s.code, map, view(contract)) : `<span class="wb-muted">Not reported</span>`;
      return `<div class="wb-tri" data-tri="${key}"><span class="wb-tri-k">${ic(icon, 'wb-i-xs')}${label}</span><span class="wb-tri-v">${value}</span>${factMark(key, fact)}${s && s.at ? `<span class="wb-tri-at">since ${when(s.at, { date: !!o.date })}</span>` : ''}</div>`;
    };
    return `<div class="wb-triple${o.compact ? ' wb-triple-compact' : ''}" role="group" aria-label="Service, incident and recovery, kept apart">${TRI_SLOTS.map(slot).join('')}</div>`;
  }
  /** The signal kinds' words: [contract, map]; IO_DATA.KINDS may override. */
  const KINDS = () => (data().KINDS || ['service-signal.v1', 'kinds']);
  const KIND_DEFAULT = { service: 'Service evidence', physical: 'Physical evidence', provider: 'Provider-reported' };
  /** A signal's kind: a distinct SHAPE and its word (service a circle, physical a square, provider a diamond), never a tone. */
  function kindMark(kind) {
    const k = String(kind ?? '').toLowerCase();
    const shape = k.startsWith('serv') ? 'service' : k.startsWith('phys') ? 'physical' : k.startsWith('prov') ? 'provider' : 'unknown';
    const [contract, map] = KINDS();
    const c = codeInfo(kind, view(contract), map);
    const label = c.mapped ? c.label : KIND_DEFAULT[shape] || String(kind ?? 'Unknown kind');
    return `<span class="wb-km wb-km-${shape}" title="${esc(kind)}"><i aria-hidden="true"></i>${esc(label)}</span>`;
  }

  /* ===================================================================== chrome */
  const reg = new Map();
  const has = (key) => reg.has(key);
  const firstOf = (...ks) => ks.find((k) => reg.has(k)) || ks[0];
  const railLink = (href, icon, label, current, extra = '') => `<a class="wb-rail-btn" href="${esc(href)}" aria-label="${esc(label)}" data-tip="${esc(label)}"${current ? ' aria-current="page"' : ''}>${ic(icon)}${extra}</a>`;
  const convsFor = (viewer) => (data().CONVS || []).filter((c) => (c.viewer || 'owner') === viewer);
  const homeHref = (viewer) => { const c = convsFor(viewer)[0]; return c && c.href ? c.href : '#'; };
  const netHref = (viewer) => (hasRole('operations', viewer) ? `#${firstOf('overview', 'service-levels', 'incidents')}` : `#${firstOf('runs', 'overview')}`);
  function accountPop(p) {
    return `<div class="wb-pop"><div class="wb-pop-head"><span class="wb-avatar" aria-hidden="true">${esc(p.initials || '')}</span><div><b>${esc(p.name || '')}</b><span>SideFX session</span></div></div>
      <button class="wb-mi wb-mi-soon" type="button" aria-disabled="true">${ic('sliders', 'wb-i-sm')}<span class="wb-mi-text">Settings</span><span class="wb-mi-end"><span class="wb-badge-soon">Soon</span></span></button>
      <button class="wb-mi" type="button" data-gx-palette>${ic('keyboard', 'wb-i-sm')}<span class="wb-mi-text">Search and jump</span><span class="wb-mi-end">${keys('Ctrl', 'K')}</span></button>
      <a class="wb-mi" href="#">${ic('globe', 'wb-i-sm')}<span class="wb-mi-text">SideFX website</span></a>
      <div class="wb-msep" role="separator"></div><button class="wb-mi" type="button">${ic('logout', 'wb-i-sm')}<span class="wb-mi-text">Sign out</span></button></div>`;
  }
  function rail(s) {
    const w = s.where;
    const p = PERSON(s.viewer);
    return `<nav class="wb-rail" aria-label="Workbench">
      <a class="wb-rail-brand" href="${esc(homeHref(s.viewer))}" aria-label="Workbench: new objective" data-tip="Workbench">${ic('brand')}</a>
      <button class="wb-rail-btn" type="button" aria-controls="wb-side" aria-expanded="${s.sideClosed ? 'false' : 'true'}" aria-label="${s.sideClosed ? 'Open sidebar' : 'Close sidebar'}" data-tip="${s.sideClosed ? 'Open sidebar' : 'Close sidebar'}" data-gx-side>${ic('sidebar')}</button>
      <span class="wb-rail-div" aria-hidden="true"></span>
      ${railLink(homeHref(s.viewer), 'home', 'Workbench', w === 'conversation' || w === 'home')}
      ${railLink(has('program') && hasRole('operations', s.viewer) ? '#program' : '#', 'folders', 'Projects · coming soon', w === 'project', '<span class="wb-rail-soon" aria-hidden="true"></span>')}
      ${railLink('#', 'hexagons', 'Capability groups · coming soon', false, '<span class="wb-rail-soon" aria-hidden="true"></span>')}
      ${railLink(netHref(s.viewer), 'network', 'OV3 network', w === 'network' || w === 'runs', '<span class="wb-rail-dot wb-state-ok" aria-hidden="true"></span>')}
      ${railLink('#', 'archive', 'Archived', false)}
      <span class="wb-rail-sep"></span>
      <button class="wb-rail-btn" type="button" aria-label="Search and jump" data-tip="Search and jump" data-gx-palette>${ic('search')}</button>
      <details class="wb-menu wb-account-menu wb-rail-account"><summary class="wb-rail-btn" aria-label="Account: ${esc(p.name || '')}"><span class="wb-avatar" aria-hidden="true">${esc(p.initials || '')}</span></summary>${accountPop(p)}</details>
    </nav>`;
  }
  const STATE_LABEL = { ready: 'Needs approval', running: 'Running', admitting: 'Starting' };
  function convRow(c, current) {
    const cur = c.id === current;
    const state = c.state && STATE_LABEL[c.state] ? `<span class="wb-conv-state wb-st-${esc(c.state)}" role="img" aria-label="${STATE_LABEL[c.state]}"></span>` : '';
    const dot = c.pdot ? `<span class="wb-conv-pdot wb-pc-${esc(c.pdot)}" aria-hidden="true"></span>` : '';
    return `<div class="wb-conv${cur ? ' wb-current' : ''}"><a class="wb-conv-link" href="${esc(c.href || '#')}"${cur ? ' aria-current="page"' : ''}>${dot}<span class="wb-conv-title">${esc(c.title)}</span>${state}</a>
      <details class="wb-menu wb-conv-menu"><summary class="wb-more" aria-label="Options for ${esc(c.title)}">${ic('dots', 'wb-i-sm')}</summary><div class="wb-pop">
        <button class="wb-mi" type="button">${ic('pencil', 'wb-i-sm')}<span class="wb-mi-text">Rename</span></button>
        <button class="wb-mi" type="button">${ic('folder-move', 'wb-i-sm')}<span class="wb-mi-text">Move to project</span><span class="wb-mi-end">${ic('chev-right', 'wb-i-xs')}</span></button>
        <button class="wb-mi" type="button">${ic('pin', 'wb-i-sm')}<span class="wb-mi-text">Pin</span></button>
        <button class="wb-mi" type="button">${ic('archive', 'wb-i-sm')}<span class="wb-mi-text">Archive</span></button>
        <div class="wb-msep" role="separator"></div><button class="wb-mi wb-mi-danger" type="button">${ic('trash', 'wb-i-sm')}<span class="wb-mi-text">Delete</span></button></div></details></div>`;
  }
  function projectRow(p, s) {
    const proj = Array.isArray(p) ? { name: p[0], color: p[1], count: p[2] } : p;
    const cur = s.currentProject && s.currentProject === proj.id;
    return `<div class="wb-proj wb-pc-${esc(proj.color || 'indigo')}"><details class="wb-proj-fold"><summary class="wb-proj-toggle" aria-label="Show the conversations in ${esc(proj.name)}">${ic('folder', 'wb-i-sm wb-fold')}${ic('chev-right', 'wb-i-sm wb-chev')}</summary><div class="wb-proj-list"><p class="wb-proj-empty">Drag a conversation here</p></div></details>
      <a class="wb-proj-link" href="${esc(proj.href || '#')}"${cur ? ' aria-current="page"' : ''}><span>${esc(proj.name)}</span></a><span class="wb-proj-count"><span aria-hidden="true">${esc(proj.count ?? 0)}</span><span class="visually-hidden">${esc(proj.count ?? 0)} conversations</span></span></div>`;
  }
  function sidebar(s) {
    const sec = (label, body, extra = '') => `<details class="wb-sec" open><summary class="wb-sec-head"><span class="wb-sec-toggle">${label}${ic('chev-down', 'wb-i-xs')}</span></summary>${extra}<div class="wb-sec-body">${body}</div></details>`;
    const convs = convsFor(s.viewer);
    const pinned = convs.filter((c) => c.pinned);
    const rest = convs.filter((c) => !c.pinned);
    const groups = [];
    for (const c of rest) { const g = c.group || 'Recent'; let x = groups.find((y) => y.g === g); if (!x) { x = { g, list: [] }; groups.push(x); } x.list.push(c); }
    const convBody = groups.length ? groups.map((g) => `<p class="wb-sec-group">${esc(g.g)}</p>${g.list.map((c) => convRow(c, s.current)).join('')}`).join('') : '<p class="wb-proj-empty">No conversations yet</p>';
    // A project shows to the viewer it belongs to (p.viewer, default owner) and only with its role: its own p.role, or
    // the role of the program declared on it (IO_DATA.PROGRAM.project), as the board's role gates the board.
    const prog = (data().PROGRAM && data().PROGRAM.project) || {};
    const projects = (data().PROJECTS || []).filter((p) => {
      const proj = Array.isArray(p) ? {} : p;
      const role = proj.role || (prog.id && proj.id === prog.id ? prog.role : null);
      return (proj.viewer || 'owner') === s.viewer && hasRole(role, s.viewer);
    });
    const p = PERSON(s.viewer);
    return `<aside class="wb-side" id="wb-side" aria-label="Sidebar"><div class="wb-side-inner">
      <div class="wb-side-head"><a class="wb-side-brand" href="${esc(homeHref(s.viewer))}">${ic('brand')}<span>Workbench</span></a><span class="wb-side-tag">OV3</span><span class="wb-grow"></span><button class="wb-icon-btn wb-sm wb-only-phone" type="button" aria-label="Close navigation" data-gx-drawer-close>${ic('x', 'wb-i-sm')}</button></div>
      <div class="wb-side-actions"><a class="wb-side-row wb-new" href="${esc(homeHref(s.viewer))}">${ic('compose', 'wb-i-sm')}<span>New objective</span><span class="wb-end">${keys('Ctrl', 'Shift', 'O')}</span></a><button class="wb-side-row" type="button" data-gx-palette>${ic('search', 'wb-i-sm')}<span>Search</span><span class="wb-end">${keys('Ctrl', 'K')}</span></button></div>
      <nav class="wb-side-dest" aria-label="Workbench destinations"><a class="wb-side-row" href="${hasRole('operations', s.viewer) && has('program') ? '#program' : '#'}"${s.where === 'project' ? ' aria-current="page"' : ''}>${ic('folders', 'wb-i-sm')}<span>Projects</span><span class="wb-badge-soon wb-end-badge">Soon</span></a><a class="wb-side-row" href="#">${ic('hexagons', 'wb-i-sm')}<span>Capability groups</span><span class="wb-badge-soon wb-end-badge">Soon</span></a><a class="wb-side-row" href="${esc(netHref(s.viewer))}"${s.where === 'network' || s.where === 'runs' ? ' aria-current="page"' : ''}>${ic('network', 'wb-i-sm')}<span>OV3 network</span></a><a class="wb-side-row" href="#">${ic('archive', 'wb-i-sm')}<span>Archived</span><span class="wb-end-count">0</span></a></nav>
      <nav class="wb-side-scroll" aria-label="Conversations and projects">
        ${pinned.length ? sec('Pinned', pinned.map((c) => convRow(c, s.current)).join('')) : ''}
        ${projects.length ? sec('Projects', projects.map((x) => projectRow(x, s)).join(''), `<a class="wb-sec-add" href="#" aria-label="New project · coming soon" title="New project · coming soon">${ic('plus', 'wb-i-sm')}</a>`) : ''}
        ${sec('Conversations', convBody)}
      </nav>
      <div class="wb-side-foot"><details class="wb-menu wb-account-menu"><summary class="wb-account" aria-label="Account: ${esc(p.name || '')}"><span class="wb-avatar" aria-hidden="true">${esc(p.initials || '')}</span><span class="wb-who"><span class="wb-who-name">${esc(p.name || '')}</span><span class="wb-who-sub">SideFX session</span></span>${ic('chev-updown', 'wb-i-sm')}</summary>${accountPop(p)}</details></div>
    </div></aside>`;
  }
  const netPill = (viewer) => `<a class="wb-net-pill wb-state-ok" href="${esc(netHref(viewer))}" title="The SideFX API at the workbench’s last call. Open the OV3 network."><span class="wb-pulse" aria-hidden="true"></span><b>OV3</b><span class="wb-sep" aria-hidden="true"></span><span class="wb-pill-lbl">Reachable</span></a>`;

  /** The incident the top bar reports: 'active' (default), 'closed', or {doc, code, at, href}. IO_DATA.PILL may set
   * {active: {record, at}, closed: {...}}: record names one of IO_DATA.R, at names one of IO_DATA.T (or is an ISO time). */
  function pillIncident(mode) {
    if (mode && typeof mode === 'object') return { doc: mode.doc || null, code: mode.code ?? (mode.doc && mode.doc.state), at: mode.at, href: mode.href };
    const cfg = { active: { record: 'incident', at: 'readActive' }, closed: { record: 'incidentClosed', at: 'kept' }, ...(data().PILL || {}) }[mode || 'active'];
    if (!cfg) return null;
    const doc = (data().R || {})[cfg.record] || null;
    if (!doc) return null;
    const T = data().T || {};
    const hist = Array.isArray(doc.stateHistory) && doc.stateHistory.length ? doc.stateHistory[doc.stateHistory.length - 1].at : null;
    return { doc, code: doc.state, at: isIso(cfg.at) ? cfg.at : T[cfg.at] || hist, href: cfg.href };
  }
  /** The incident pill (wb-inc-pill): the incident's LAST STATE READ and when it was read, never a live probe. */
  function incPill(spec) {
    const viewer = spec.viewer;
    if (viewer === 'pilot' || !hasRole('operations', viewer) || spec.incidentPill === 'none' || spec.incidentPill === false) return '';
    const inc = pillIncident(spec.incidentPill);
    if (!inc || inc.code == null) return '';
    const c = codeInfo(inc.code, inc.doc ? view(inc.doc.contractId) : view(TRIPLE().incident[0]), TRIPLE().incident[1]);
    const href = norm(inc.href || firstOf('incident'));
    return `<a class="wb-inc-pill${c.tone && c.tone !== 'neutral' ? ` wb-inc-${esc(c.tone)}` : ''}" href="${esc(href)}" title="The incident’s state as last read${inc.at ? ` at ${esc(whenText(inc.at, { date: true, seconds: true }))}` : ''}: a read, not a live probe. Open the incident.">${ic('siren', 'wb-i-xs')}<b>Incident</b><span class="wb-sep" aria-hidden="true"></span><span class="wb-inc-st">${esc(c.label)}</span>${inc.at ? `<span class="wb-inc-read">read ${esc(whenText(inc.at, { et: false }))}</span>` : ''}</a>`;
  }

  /**
   * The workbench around a screen: the rail, the sidebar, the top bar (the OV3 pill, and for operations the incident
   * pill), the view, the dock and a right panel (a sheet on phones). The live shell's markup.
   * spec: {where: 'network'|'conversation'|'runs'|'project', viewer: 'owner'|'pilot' (default the screen's meta.viewer,
   *        else owner), current (sidebar conversation id), currentProject, top (HTML), body (HTML), dock (HTML), panel
   *        (HTML; see IO.panel), incidentPill: 'active'|'closed'|'none'|{doc, code, at, href} (default active for
   *        operations, never for the pilot), scrollTo (selector), sideClosed, palette (items for this screen)}
   */
  function shell(spec0) {
    const s = { where: 'network', ...spec0, viewer: spec0.viewer || CTX.viewer || 'owner' };
    return `<a class="wb-skip" href="#wb-view">Skip to content</a>
<div class="wb-app${s.sideClosed ? ' wb-side-closed' : ''}" id="wb-app">
  ${rail(s)}${sidebar(s)}
  <button class="wb-scrim" type="button" tabindex="-1" aria-hidden="true" data-gx-drawer-close></button>
  <div class="wb-main${s.panel ? ' wb-reading' : ''}" data-wb-route="${esc(s.route || s.where)}">
    <div class="wb-ambient" aria-hidden="true"><div class="wb-orb"></div></div>
    <header class="wb-top"><div class="wb-tb-left"><button class="wb-icon-btn wb-only-phone" type="button" aria-controls="wb-side" aria-expanded="false" aria-label="Open navigation" data-gx-drawer>${ic('menu')}</button>${s.top || ''}</div><div class="wb-tb-right">${incPill(s)}${netPill(s.viewer)}<a class="wb-icon-btn wb-only-phone" href="${esc(homeHref(s.viewer))}" aria-label="New objective">${ic('compose')}</a></div></header>
    <div class="wb-view" id="wb-view" tabindex="-1">${s.body || ''}</div>
    ${s.dock ? `<div class="wb-dock">${s.dock}</div>` : ''}
    ${s.panel || ''}
  </div>
</div>`;
  }

  /** The top bar's page title (live wb-page-title). */
  const pageTitle = (icon, label, cls = '') => `<span class="wb-page-title${cls ? ` ${cls}` : ''}">${ic(icon, 'wb-i-sm')}<span>${esc(label)}</span></span>`;
  /** The top bar's conversation title and its menu (live). */
  const convTitle = (title) => `<h1 class="wb-tb-title"><span class="wb-t">${esc(title)}</span></h1><details class="wb-menu wb-title-menu"><summary class="wb-icon-btn wb-sm wb-title-more" aria-label="Conversation options">${ic('chev-down', 'wb-i-xs')}</summary><div class="wb-pop"><button class="wb-mi" type="button">${ic('pencil', 'wb-i-sm')}<span class="wb-mi-text">Rename</span></button><button class="wb-mi" type="button">${ic('folder-move', 'wb-i-sm')}<span class="wb-mi-text">Move to project</span><span class="wb-mi-end">${ic('chev-right', 'wb-i-xs')}</span></button><button class="wb-mi" type="button">${ic('pin', 'wb-i-sm')}<span class="wb-mi-text">Pin</span></button><button class="wb-mi" type="button">${ic('archive', 'wb-i-sm')}<span class="wb-mi-text">Archive</span></button><div class="wb-msep" role="separator"></div><button class="wb-mi wb-mi-danger" type="button">${ic('trash', 'wb-i-sm')}<span class="wb-mi-text">Delete</span></button></div></details>`;
  /** A page head (live wb-page-head): {kicker: text or {icon, text}, title (text), lede (HTML), actions (HTML)}. */
  function pageHead(o = {}) {
    const k = o.kicker == null ? null : typeof o.kicker === 'string' ? { icon: 'network', text: o.kicker } : o.kicker;
    return `<div class="wb-page-head"><div>${k ? `<p class="wb-kicker">${ic(k.icon || 'network', 'wb-i-xs')}${esc(k.text)}</p>` : ''}<h1>${esc(o.title || '')}</h1>${o.lede ? `<p class="wb-lede">${o.lede}</p>` : ''}</div>${o.actions ? `<div class="wb-row">${o.actions}</div>` : ''}</div>`;
  }
  /** Breadcrumbs for the top bar: [[hash, icon, label], ...]; the last is the current page (the live page title). */
  function crumbs(list) {
    const items = (list || []).filter(Boolean);
    return items.map(([href, icon, label], i) => (i === items.length - 1 ? pageTitle(icon || 'network', label) : `<a class="wb-crumb" href="${esc(norm(href) || '#')}">${ic(icon || 'network', 'wb-i-sm')}<span>${esc(label)}</span></a><span class="wb-crumb-sep" aria-hidden="true">/</span>`)).join('');
  }

  /* ---------------------------------------------------------- the network page */
  /** The OV3 network's tabs: [key, icon, label, role]. A tab shows only to a viewer whose roles include its role. */
  const NET_TABS = [
    ['overview', 'network', 'Overview', null], ['providers', 'layers', 'Providers', null], ['service-levels', 'target', 'Service levels', 'operations'],
    ['incidents', 'siren', 'Incidents', 'operations'], ['rehearsals', 'rehearsal', 'Rehearsals', 'operations'], ['runs', 'receipt', 'Runs', null], ['views', 'eye', 'Views', 'views'],
  ];
  /**
   * The network page's tab bar (live wbm-tabs): Overview, Providers, Service levels, Incidents, Rehearsals, Runs, Views.
   * Each links to the screen of the same key when one is registered (else it is the live tab, unchanged, and goes
   * nowhere here). o: {viewer, counts: {incidents: 1, ...}, hrefs: {key: hash}}.
   */
  function netTabs(active, o = {}) {
    const viewer = o.viewer || CTX.viewer;
    const tabs = NET_TABS.filter(([, , , role]) => hasRole(role, viewer)).map(([key, icon, label]) => {
      const target = (o.hrefs && o.hrefs[key]) || (has(key) ? key : '');
      const count = o.counts && o.counts[key] != null ? ` <small>${esc(o.counts[key])}</small>` : '';
      return `<a class="wbm-tab" href="${target ? esc(norm(target)) : '#'}"${key === active ? ' aria-current="page"' : ''}${target ? '' : ' title="The live tab, unchanged by this design"'}>${ic(icon, 'wb-i-sm')}<span>${label}</span>${count}</a>`;
    }).join('');
    return `<nav class="wbm-tabs" aria-label="OV3 network" data-gx-tabs>${tabs}</nav>`;
  }
  const NET_LEDE = 'The SideFX estate’s objective entry, the capabilities it can call, and how its services are kept.';
  /** The OV3 network page (head and tabs) around a tab's body. Returns a shell spec. o: {tab, body, viewer, lede, counts, hrefs}. */
  function netPage(o = {}) {
    const viewer = o.viewer || CTX.viewer;
    return {
      where: o.tab === 'runs' ? 'runs' : 'network', viewer, top: pageTitle('network', 'OV3 network'),
      body: `<div class="wb-page">${pageHead({ kicker: { icon: 'network', text: 'OV3' }, title: 'OV3 network', lede: o.lede || esc(NET_LEDE) })}${netTabs(o.tab, { viewer, counts: o.counts, hrefs: o.hrefs })}${o.body || ''}</div>`,
    };
  }

  /* ------------------------------------------------------- the incident's frame */
  const serviceName = (id) => { const s = SERVICES().find((x) => x.id === id); return s ? s.name : id; };
  const INC_TABS = [['overview', 'siren', 'Overview', 'incident'], ['impact', 'relations', 'Impact', 'impact'], ['response', 'protocol', 'Response', 'response-plan'], ['communications', 'envelope', 'Communications', 'communications'], ['recovery', 'recovery', 'Recovery', 'recovery'], ['learning', 'learning', 'Learning', 'learning'], ['data', 'braces', 'Data', 'incident-data']];
  /**
   * An incident's page: crumbs (OV3 network / Incidents / the title as answered), the head (the title, the service,
   * the three states, the severity with its criteria, the accountable owner and who holds command, operations and
   * communications, the four steps from the record) and the section tabs as links. Returns a shell spec.
   * o: {incident (the incident record), tab: overview|impact|response|communications|recovery|learning|data, body,
   *     hrefs: {tab: hash key} (defaults: incident, impact, response-plan, communications, recovery, learning,
   *     incident-data), read: {by, at, digest} (whose read this is), viewer, counts: {tab: n}}
   */
  function incidentFrame(o = {}) {
    const doc = o.incident || {};
    const v = view(doc.contractId) || view(TRIPLE().incident[0]);
    const viewer = o.viewer || CTX.viewer;
    const map = (value, mapName) => codeChip(value, mapName, v);
    const label = (value, mapName) => esc(codeInfo(value, v, mapName).label);
    const id = doc.incidentId || '';
    const hist = Array.isArray(doc.stateHistory) && doc.stateHistory.length ? doc.stateHistory[doc.stateHistory.length - 1].at : doc.establishedAt;
    const sev = doc.severity || {};
    const crit = Array.isArray(sev.criteria) ? sev.criteria : [];
    const person = (name, delegation) => (name ? `<span class="wb-inc-who"><b>${esc(name)}</b>${delegation ? `<small>${esc(delegation)}</small>` : ''}</span>` : absence('none', { compact: true, title: 'None named' }));
    const resp = Array.isArray(doc.responsibilities) ? doc.responsibilities : [];
    const steps = Array.isArray(doc.steps) ? doc.steps : [];
    const begun = doc.begunBy
      ? `<span class="wb-inc-dot" aria-hidden="true">·</span><span class="wb-inc-begun"><span>Begun by</span><b>${label(doc.begunBy, 'begunBy')}</b>${doc.invariant && doc.invariant.code ? `<code title="${esc(doc.invariant.statement || '')}">${esc(doc.invariant.code)}</code>` : ''}</span>` : '';
    const hrefs = { ...Object.fromEntries(INC_TABS.map(([k, , , h]) => [k, h])), ...(o.hrefs || {}) };
    const tabs = `<nav class="wbm-tabs wb-inc-tabs" aria-label="The incident" data-gx-tabs>${INC_TABS.map(([key, icon, text]) => `<a class="wbm-tab" href="${esc(norm(hrefs[key]))}"${key === (o.tab || 'overview') ? ' aria-current="page"' : ''}>${ic(icon, 'wb-i-sm')}<span>${text}</span>${o.counts && o.counts[key] != null ? ` <small>${esc(o.counts[key])}</small>` : ''}</a>`).join('')}</nav>`;
    const head = `<header class="wb-inc-head">
        <div class="wb-inc-id"><p class="wb-kicker">${ic('siren', 'wb-i-xs')}Incident <code class="wb-kick-id" title="${esc(id)}">${esc(short(id, 8))}</code>${id ? copyBtn(id, 'Incident ID') : ''}</p>
          <h1 class="wb-inc-title">${esc(doc.title || 'Untitled')}</h1>
          <p class="wb-inc-svc">${ic('contract', 'wb-i-xs')}<span>Service</span><a href="${esc(norm(firstOf('service-levels', 'signals')))}"><b>${esc(serviceName(doc.service))}</b></a>${doc.establishedAt ? `<span class="wb-inc-dot" aria-hidden="true">·</span><span>Established ${when(doc.establishedAt, { date: true })}</span>` : ''}${begun}</p></div>
        ${o.read ? asRead({ what: 'Read', ...o.read }) : ''}
      </header>`;
    const states = triple({ doc, condition: doc.condition ? { code: doc.condition.state, at: doc.condition.at } : null, incident: doc.state ? { code: doc.state, at: hist } : null, recovery: doc.recovery ? { code: doc.recovery.state, at: doc.recovery.at } : null });
    const grid = `<div class="wb-inc-grid">
        <section class="wb-inc-box" aria-label="Severity"><h2 class="wb-inc-h">Severity</h2><div class="wb-inc-sev">${sev.code ? map(sev.code, 'severity') : '<span class="wb-muted">Not reported</span>'}<span class="wb-muted">as the impact assessment answered it</span></div>
          ${crit.length ? `<ul class="wb-inc-crit">${crit.map((c) => `<li><b>${esc(c.criterion || '')}</b><span>${esc(c.basis || '')}</span></li>`).join('')}</ul>` : absence('none', { compact: true, title: 'No criterion named' })}</section>
        <section class="wb-inc-box" aria-label="Who holds it"><h2 class="wb-inc-h">Who holds it</h2><dl class="wb-inc-dl">
          <div><dt>Accountable owner</dt><dd>${person(doc.owner && doc.owner.name, doc.owner && doc.owner.delegation)}</dd></div>
          ${resp.map((r) => `<div><dt>${label(r.role, 'roles')}</dt><dd>${person(r.holder, r.delegation)}</dd></div>`).join('')}
        </dl><p class="wb-inc-note">${ic('info', 'wb-i-xs')}<span>The estate’s delegations, as answered. Nothing here sets them.</span></p></section>
      </div>`;
    const stepper = steps.length ? `<ol class="wb-inc-steps" aria-label="Where the response stands">${steps.map((st, i) => `<li class="wb-inc-step wb-inc-step-${esc(String(st.state || '').toLowerCase())}"><span class="wb-inc-step-n" aria-hidden="true">${i + 1}</span><div><b>${label(st.step, 'steps')}</b><span>${label(st.state, 'stepStates')}${st.at ? ` · ${when(st.at, { seconds: true })}` : ''}</span></div></li>`).join('')}</ol>` : '';
    return {
      where: 'network', viewer,
      top: crumbs([[firstOf('overview', 'service-levels'), 'network', 'OV3 network'], ['incidents', 'siren', 'Incidents'], [null, 'siren', doc.title || 'Incident']]),
      body: `<div class="wb-page wb-inc-page">${doc.cohort === 'REHEARSAL' ? rehearsalBand() : ''}${head}${states}${grid}${stepper}${tabs}<div class="wb-inc-body">${o.body || ''}</div></div>`,
    };
  }

  /* ------------------------------------------------------------ the run's frame */
  const RUN_TABS = [['summary', 'receipt', 'Summary', 'run'], ['turns', 'loop', 'Turns', 'run-turns'], ['evidence', 'ledger', 'Evidence', 'run-evidence'], ['timing', 'stopwatch', 'Timing', 'run-timing'], ['data', 'braces', 'Data', 'run-data']];
  /**
   * A run's page: crumbs (Runs / the run's short id), the head (what was asked or the capability, the run id to copy,
   * who admitted it and when, and the three run states kept apart: the run store's state, the outcome, the evidence)
   * and the tabs summary, turns, evidence, timing (only when its screen is registered or hrefs.timing is given), data.
   * Returns a shell spec. o: {run (an IO_DATA.RUNS entry), tab, body, hrefs: {tab: hash key}, viewer}
   */
  function runFrame(o = {}) {
    const run = o.run || {};
    const viewer = o.viewer || CTX.viewer;
    const id = run.runId || '';
    const cap = run.capability || {};
    const outcome = run.outcome && typeof run.outcome === 'object' ? run.outcome : null;
    const asked = String(run.objective || (outcome && outcome.objective) || run.what || '');
    const firstLine = asked.split(/\r?\n/).find((x) => x.trim()) || '';
    const headLine = firstLine.length > 180 ? `${firstLine.slice(0, firstLine.lastIndexOf(' ', 176) > 120 ? firstLine.lastIndexOf(' ', 176) : 176)}…` : firstLine;
    const askedMore = asked.trim() !== headLine ? `<details class="wbm-more wb-runf-more"><summary>What was asked, in full</summary><p>${esc(asked.trim())}</p></details>` : '';
    const ov = outcome ? view(outcome.contractId) : null;
    let outcomeHtml;
    if (outcome && ov && ov.outcomeStatus) { const r = resolve(outcome, ov.outcomeStatus.pointer); outcomeHtml = r.ok ? codeChip(r.value, ov.outcomeStatus.map, ov) : `<code>${esc(outcome.status || '')}</code>`; } else if (outcome) outcomeHtml = `<code>${esc(outcome.status || outcome.contractId || 'returned')}</code>`;
    else if (run.flight && (run.flight.closure || run.flight.verdict)) outcomeHtml = `<code>${esc(run.flight.closure || run.flight.verdict)}</code>`;
    else outcomeHtml = absence('none', { compact: true, title: run.endedAt ? 'No outcome' : 'No outcome yet' });
    const ret = run.retained || {};
    const ev = run.events || {};
    const evSmall = [ev.count != null ? `${Number(ev.count).toLocaleString('en-US')} events` : '', ev.gaps != null ? `${ev.gaps} gaps` : '', ret.traceComplete === true ? 'trace complete' : ret.traceComplete === false ? 'trace not complete' : ''].filter(Boolean).join(' · ');
    const conv = run.conversation && run.conversation.id ? (data().CONVS || []).find((c) => c.id === run.conversation.id) : null;
    const who = run.viewer ? PERSON(run.viewer).name : run.admittedBy || '';
    const whoChip = who ? `<span class="wb-rc" title="Whose run">${ic('user', 'wb-i-xs')}${esc(who)}</span>` : '';
    const fromChip = run.source ? `<span class="wb-rc" title="Where it was started">${ic('route', 'wb-i-xs')}From <code>${esc(run.source)}</code></span>` : '';
    const hrefs = { ...Object.fromEntries(RUN_TABS.map(([k, , , h]) => [k, h])), ...(o.hrefs || {}) };
    const tabs = RUN_TABS.filter(([k, , , h]) => k !== 'timing' || (o.hrefs && o.hrefs.timing) || has(h)).map(([key, icon, text]) => `<a class="wbm-tab" href="${esc(norm(hrefs[key]))}"${key === (o.tab || 'summary') ? ' aria-current="page"' : ''}>${ic(icon, 'wb-i-sm')}<span>${text}</span></a>`).join('');
    const st = (cls, icon, k, value, small) => `<div class="wb-runf-st" data-runstate="${cls}"><span class="wb-runf-k">${ic(icon, 'wb-i-xs')}${k}</span><span class="wb-runf-v">${value}</span>${small ? `<small>${small}</small>` : ''}</div>`;
    const head = `<header class="wb-runf-head">
        <p class="wb-kicker">${ic('receipt', 'wb-i-xs')}Run${run.real === true ? realMark('Real · retained') : run.real === false ? sampleMark('Sample') : ''}</p>
        <h1 class="wb-runf-title"${headLine !== firstLine ? ` title="${esc(firstLine)}"` : ''}>${esc(headLine || cap.subject || 'A run')}</h1>${askedMore}
        <p class="wb-runf-cap"><code>${esc(cap.subject || '')}</code>${cap.namespace ? `<span class="wb-muted">${esc(cap.namespace)}</span>` : ''}</p>
        <div class="wb-runf-ids">${id ? rc('receipt', 'Run', id, { copy: id }) : ''}${whoChip}${run.admittedAt ? `<span class="wb-rc">${ic('bolt', 'wb-i-xs')}Admitted ${when(run.admittedAt, { date: true, seconds: true })}</span>` : ''}${fromChip}${conv ? `<a class="wb-rc wb-rc-link" href="${esc(conv.href || '#')}">${ic('chat', 'wb-i-xs')}${esc(conv.title)}</a>` : run.conversation && run.conversation.title ? rc('chat', run.conversation.title, '') : ''}</div>
      </header>`;
    const states = `<div class="wb-runf-states" role="group" aria-label="The run store’s state, the outcome and the evidence, kept apart">
        ${st('store', 'database', 'Run store', `<code>${esc(run.state || 'unknown')}</code>`, [run.exitCode != null ? `exit code ${run.exitCode}` : '', run.endedAt ? `ended ${whenText(run.endedAt, { date: true })}` : run.runStoreSince ? `since ${whenText(run.runStoreSince, { date: true })}` : ''].filter(Boolean).map(esc).join(' · '))}
        ${st('outcome', 'contract', 'Outcome', outcomeHtml, outcome && outcome.contractId ? `<code>${esc(outcome.contractId)}</code>` : '')}
        ${st('evidence', 'ledger', 'Evidence', ret.captureStatus ? `<code>${esc(ret.captureStatus)}</code>` : '<span class="wb-muted">Not reported</span>', esc(evSmall))}
      </div>`;
    return {
      where: 'runs', viewer,
      top: crumbs([['runs', 'receipt', 'Runs'], [null, 'receipt', short(id, 8)]]),
      body: `<div class="wb-page wb-runf-page">${head}${states}${run.readAt ? asRead({ what: 'Read', by: run.readBy, at: run.readAt }) : ''}<nav class="wbm-tabs wb-runf-tabs" aria-label="The run" data-gx-tabs>${tabs}</nav><div class="wb-runf-body">${o.body || ''}</div></div>`,
    };
  }

  /* ------------------------------------------------------------- the review panel */
  /**
   * A right panel (live wb-reader markup; a full sheet on phones). Put it in a shell spec's panel.
   * o: {icon, title (text), sub (HTML), tabs: [{href, icon, label, selected}], body (HTML), foot (HTML), closeHref,
   *     actions (HTML)}. Esc follows closeHref.
   */
  function panel(o = {}) {
    const tabs = Array.isArray(o.tabs) && o.tabs.length ? `<div class="wb-tabs" role="tablist" aria-label="${esc(o.title || 'Panel')}" data-gx-tabs>${o.tabs.map((t) => `<a class="wb-tab" role="tab" href="${esc(norm(t.href))}" aria-selected="${t.selected ? 'true' : 'false'}">${ic(t.icon || 'page', 'wb-i-sm')}${esc(t.label)}</a>`).join('')}</div>` : '';
    return `<aside class="wb-reader" aria-labelledby="gx-pnl-h" data-gx-panel>
      <div class="wb-rd-head"><span class="wb-rd-ico wb-pnl-ico" aria-hidden="true">${ic(o.icon || 'page', 'wb-i-sm')}</span><div class="wb-rd-title"><h2 id="gx-pnl-h">${esc(o.title || '')}</h2>${o.sub ? `<span>${o.sub}</span>` : ''}</div>
        <div class="wb-rd-actions">${o.actions || ''}<a class="wb-icon-btn" href="${esc(norm(o.closeHref || CTX.key) || '#')}" aria-label="Close" title="Close (Esc)" data-gx-panel-close>${ic('x', 'wb-i-sm')}</a></div></div>
      ${tabs}<div class="wb-rd-body" role="${tabs ? 'tabpanel' : 'region'}" tabindex="0" aria-label="${esc(o.title || 'Panel')}">${o.body || ''}</div>
      ${o.foot ? `<div class="wb-rd-foot wb-pnl-foot">${o.foot}</div>` : ''}
    </aside>`;
  }

  /* ======================================================= the conversation pieces */
  const timeHtml = (t) => (isIso(t) ? when(t) : esc(t ?? ''));
  /** The person's objective (live wb-msg-user). text is text; time is ISO or text; extra is HTML chips before it. */
  const userMsg = (text, time, extra = '') => `<div class="wb-msg-user"><div class="wb-bubble">${esc(text)}</div><div class="wb-meta-chips">${extra}${time ? `<span class="wb-mchip">${ic('clock', 'wb-i-xs')}${timeHtml(time)}</span>` : ''}</div></div>`;
  /** OV3's reply (live wb-msg-net): time is ISO or text; inner is HTML; busy spins the emblem. */
  const netMsg = (time, inner, busy) => `<div class="wb-msg-net"><div class="wb-net-ava" aria-hidden="true">${busy ? artOf().miniBusy || '' : artOf().mini || ''}</div><div class="wb-net-body"><div class="wb-msg-head"><b>OV3 network</b><span>${timeHtml(time)}</span></div>${inner || ''}</div></div>`;
  /** One turn (live wb-turn): phase is completed (default), running, ready, failed, refused, uncertain, cancelled. */
  const turn = (inner, phase = 'completed') => `<article class="wb-turn" data-wb-phase="${esc(phase)}">${inner || ''}</article>`;
  /** Receipts (live wb-receipts): items is an array of HTML chips (IO.rc, IO.dig, IO.ref). */
  const receipts = (items) => `<div class="wb-receipts" aria-label="Receipts">${(items || []).filter(Boolean).join('')}</div>`;
  const RUN_PILL = { done: ['done', 'Completed', 'check'], completed: ['done', 'Completed', 'check'], running: ['running', 'Running', 'pulse'], failed: ['failed', 'Failed', 'x'], uncertain: ['warn', 'Uncertain', 'uncertain'], cancelled: ['quiet', 'Cancelled', ''], refused: ['failed', 'Refused', 'refused'], waiting: ['ready', 'Waiting', 'clock'] };
  /**
   * A run card (live wb-run): {phase: done|running|failed|uncertain|cancelled|refused|waiting, title (text), id, icon,
   * pill (HTML, overrides the phase's), elapsed (seconds or text), live: {text, last (ISO)}, facts: [HTML], outcome:
   * {code, text, small}, inner (HTML, e.g. a result tile), badges: [[label, code]], route: [{t, cap, sub, state:
   * done|now|next|fail|unknown, time (ISO or text)}], steps: [{label, det, reason, codes: []}], stepsOpen, stepsMore
   * (text), kept: [{label, digest, at}], foot: [[label, value]] or HTML, leave (text)}.
   */
  function runCard(o = {}) {
    const phase = o.phase || 'done';
    const live = phase === 'running';
    const cls = live ? 'wb-run-live' : phase === 'failed' || phase === 'refused' ? 'wb-run-failed' : 'wb-run-done';
    const p = RUN_PILL[phase] || RUN_PILL.done;
    const pillHtml = o.pill != null ? o.pill : pill(p[0], p[1], p[2]);
    const elapsed = o.elapsed != null && o.elapsed !== '' ? `<span class="wb-run-elapsed" title="${live ? 'Elapsed' : 'Duration'}">${esc(typeof o.elapsed === 'number' ? dur(o.elapsed) : o.elapsed)}</span>` : '';
    const head = `<div class="wb-run-head"><span class="wb-run-ico">${ic(o.icon || 'network', 'wb-i-sm')}</span><div class="wb-run-ttl"><b>${esc(o.title || 'Run')}</b>${o.id ? `<span class="wb-run-id">${esc(o.id)}</span>` : ''}</div>${pillHtml}${elapsed}</div>`;
    const liveLine = live ? `<div class="wb-run-track" aria-hidden="true"><i></i></div>${o.live ? `<div class="wb-live"><span class="wb-pulse wb-busy" aria-hidden="true"></span><b>${esc(o.live.text || 'Following the run’s events')}</b>${o.live.last ? `<span>Last event ${timeHtml(o.live.last)}</span>` : ''}</div>` : ''}` : '';
    const facts = o.facts && o.facts.length ? `<div class="wb-run-facts">${o.facts.map((f) => `<span class="wb-fact">${f}</span>`).join('')}</div>` : '';
    const outcome = o.outcome ? `<div class="wb-outcome"><span class="wb-oc-code">${esc(o.outcome.code)}</span><div class="wb-oc-text"><p>${esc(o.outcome.text || '')}</p>${o.outcome.small ? `<small>${o.outcome.small}</small>` : ''}</div></div>` : '';
    const badges = o.badges && o.badges.length ? `<div class="wb-badges">${o.badges.map(([l, c]) => `<span class="wb-badge"><small>${esc(l)}</small><code>${esc(c)}</code></span>`).join('')}</div>` : '';
    const node = (s, i) => (s.state === 'done' ? ic('check', 'wb-i-xs') : s.state === 'fail' ? ic('x', 'wb-i-xs') : s.state === 'unknown' ? '?' : String(i + 1));
    const route = o.route && o.route.length ? `<ol class="wb-route" aria-label="The run, step by step">${o.route.map((s, i) => `<li class="wb-rs is-${esc(s.state || 'next')}"><span class="wb-rs-node" aria-hidden="true">${node(s, i)}</span><div class="wb-rs-main"><span class="wb-rs-t">${esc(s.t)}</span>${s.cap ? `<span class="wb-rs-cap">${esc(s.cap)}</span>` : ''}${s.sub ? `<span class="wb-rs-sub">${esc(s.sub)}</span>` : ''}${s.stateText ? `<span class="wb-rs-state">${esc(s.stateText)}</span>` : ''}</div><span class="wb-rs-time">${s.time ? timeHtml(s.time) : ''}</span></li>`).join('')}</ol>` : '';
    const steps = o.steps ? `<details class="wb-run-more"${o.stepsOpen ? ' open' : ''}><summary class="wb-run-sum"><span>Turns</span><span class="wb-count">${esc(o.stepsCount ?? o.steps.length)}</span>${ic('chev-down', 'wb-i-xs wb-run-chev')}</summary>${o.steps.length ? `<ol class="wb-steps">${o.steps.map((s, i) => `<li class="wb-step"><span class="wb-node" aria-hidden="true">${i + 1}</span><div class="wb-step-main"><span class="wb-lbl"><code>${esc(s.label)}</code></span>${s.det ? `<span class="wb-det"><code>${esc(s.det)}</code></span>` : ''}${s.reason ? `<span class="wb-step-reason">${esc(s.reason)}</span>` : ''}</div><span class="wb-step-codes">${(s.codes || []).map((c) => `<code>${esc(c)}</code>`).join('')}</span></li>`).join('')}</ol>` : '<p class="wb-steps-none">No turn was kept.</p>'}${o.stepsMore ? `<p class="wb-steps-more">${esc(o.stepsMore)}</p>` : ''}</details>` : '';
    const kept = o.kept && o.kept.length ? `<div class="wb-kept"><span class="wb-eyebrow">${live ? 'Kept so far' : 'Kept'}</span>${o.kept.map((k) => `<div class="wb-kept-row">${ic('ledger', 'wb-i-xs')}<span>${esc(k.label)}</span>${k.digest ? `<code title="${esc(k.digest)}">${esc(short(k.digest))}</code>` : ''}<span class="wb-muted">${k.at ? timeHtml(k.at) : ''}</span></div>`).join('')}</div>` : '';
    const leave = o.leave ? `<p class="wb-leave">${ic('info', 'wb-i-xs')}<span>${esc(o.leave)}</span></p>` : '';
    const foot = o.foot ? `<div class="wb-run-foot">${typeof o.foot === 'string' ? o.foot : o.foot.map(([l, val]) => `<span>${esc(l)} <b>${esc(val)}</b></span>`).join('')}</div>` : '';
    return `<section class="wb-run ${cls}" aria-label="Run details">${head}${liveLine}${facts}${outcome}${o.inner || ''}${badges}${route}${kept}${steps}${leave}${foot}</section>`;
  }

  /**
   * The approval card (live wb-approve, wb-plan-grid): exactly what runs, on what, under which authority, as whom,
   * its expected effect and what may repeat. Every act ends here (RI2, RI3).
   * o: {state: ready (default)|refused|approved|waiting, icon, title (text), sub (text), what: {text, capability,
   *     payload (object, shown as JSON)}, on, authority, as, effect, repeats (text each), blocks: [{h, html, span2}],
   *     proposedBy: {name, at} (a model's proposal: named, never styled as a decision), refusal: {code, text},
   *     actions (HTML, replaces the defaults), approveHref, cancelHref, approveLabel, note (text)}
   */
  function approvalCard(o = {}) {
    const state = o.state || 'ready';
    const P = { ready: pill('ready', 'Needs approval', 'clock'), refused: pill('failed', 'Refused', 'refused'), approved: pill('quiet', 'Approved', 'check'), waiting: pill('ready', 'Waiting for the approver', 'hourglass') };
    const SUB = { ready: 'Nothing runs until you approve it', refused: 'The estate did not accept the approval', approved: 'Approved: it runs exactly as named here', waiting: 'Nothing runs until the person who may approve it does' };
    const NOTE = { ready: 'One run, exactly this, with your own SideFX session', refused: 'Nothing ran, and nothing is retried on its own', approved: 'Followed below like any run', waiting: 'Nothing runs until it is approved' };
    const block0 = (h, html, span2) => (html ? `<div class="wb-plan-block${span2 ? ' wb-span2' : ''}"><p class="wb-plan-h">${esc(h)}</p>${html}</div>` : '');
    const row = (icon, text, extra) => (text ? `<p class="wb-plan-row">${ic(icon, 'wb-i-sm')}<span>${esc(text)}</span></p>${extra || ''}` : '');
    const w = o.what || {};
    const whatHtml = `${w.text ? `<p class="wb-plan-objective">${esc(w.text)}</p>` : ''}${w.capability ? `<p class="wb-plan-row">${ic('network', 'wb-i-sm')}<code>${esc(w.capability)}</code></p>` : ''}${w.payload ? `<pre class="wb-plan-payload"><code>${esc(JSON.stringify(w.payload, null, 2))}</code></pre>` : ''}`;
    const actions = o.actions != null ? o.actions : state === 'ready'
      ? `<a class="wb-btn wb-btn-accent" href="${esc(norm(o.approveHref) || '#')}">${ic('play', 'wb-i-sm')}${esc(o.approveLabel || 'Approve and run')}</a><a class="wb-btn wb-btn-quiet" href="${esc(norm(o.cancelHref) || '#')}">Not now</a>`
      : '';
    return `<section class="wb-approve${state === 'refused' ? ' wb-approve-refused' : ''}" aria-label="${esc(o.title || 'Approve one act')}">
      <div class="wb-approve-head"><span class="wb-ah-ico">${ic(o.icon || 'act', 'wb-i-sm')}</span><div class="wb-ah-txt"><b>${esc(o.title || 'Approve one act')}</b><span>${esc(o.sub || SUB[state] || SUB.ready)}</span></div>${P[state] || ''}</div>
      ${o.proposedBy ? `<p class="wb-proposal">${ic('hypothesis', 'wb-i-xs')}<span>Proposed by <b>${esc(o.proposedBy.name)}</b>${o.proposedBy.at ? ` ${when(o.proposedBy.at)}` : ''}. A proposal: it admits nothing until a person approves it.</span></p>` : ''}
      <div class="wb-plan-grid">
        ${block0('What runs', whatHtml, true)}
        ${block0('On what', row('workload', o.on))}
        ${block0('Under which authority', row('delegated', o.authority))}
        ${block0('Runs as', o.as ? `${row('lock', o.as)}<p class="wb-plan-row wb-muted">SideFX session</p>` : '')}
        ${block0('Expected effect', row('restoration', o.effect))}
        ${block0('What may repeat', row('loop', o.repeats), true)}
        ${(o.blocks || []).map((b) => block0(b.h, b.html, b.span2)).join('')}
      </div>
      ${o.refusal ? `<div class="wb-note wb-note-danger wb-approve-refusal">${ic('refused', 'wb-i-sm')}<div class="wb-note-body"><p>${esc(o.refusal.text || 'The estate refused this approval. Nothing ran.')}</p>${o.refusal.code ? `<p class="wb-note-sub"><code>${esc(o.refusal.code)}</code></p>` : ''}</div></div>` : ''}
      <div class="wb-approve-actions">${actions}<span class="wb-approve-note">${ic('shield', 'wb-i-xs')}${esc(o.note || NOTE[state] || NOTE.ready)}</span></div>
    </section>`;
  }

  /** The composer (live wb-composer): {placeholder, disabled}. */
  const composer = (o = {}) => `<form class="wb-composer" data-gx-composer><label class="visually-hidden" for="gx-objective">Objective</label><textarea class="wb-cmp-input" id="gx-objective" rows="1" placeholder="${esc(o.placeholder || 'State a follow-up objective…')}"></textarea>
    <div class="wb-cmp-bar"><details class="wb-menu wb-plus"><summary class="wb-round" aria-label="Add context">${ic('plus')}</summary><div class="wb-pop wb-pop-wide"><p class="wb-mlabel">Add context</p><button class="wb-mi wb-mi-soon" type="button" aria-disabled="true">${ic('hexagons', 'wb-i-sm')}<span class="wb-mi-text">Attach a capability group<small>Reuse a reviewed set of capabilities</small></span><span class="wb-mi-end"><span class="wb-badge-soon">Soon</span></span></button></div></details>
      <a class="wb-chip-btn wb-net-chip wb-state-ok" href="#" title="The OV3 objective entry."><span class="wb-dot" aria-hidden="true"></span><b>OV3</b><span class="wb-chip-lbl">Reachable</span></a><span class="wb-grow"></span>
      <button class="wb-round wb-mic" type="button" aria-disabled="true" aria-label="Dictation · coming soon" title="Dictation · coming soon">${ic('mic', 'wb-i-sm')}<span class="wb-soon-dot" aria-hidden="true"></span></button><button class="wb-send" type="submit" aria-label="Send objective" title="Send objective"${o.disabled ? ' disabled' : ''}>${ic('arrow-up', 'wb-i-sm')}</button></div></form>`;
  const dockNote = (text) => `<p class="wb-dock-note">${ic('shield', 'wb-i-xs')}<span>${esc(text || 'Nothing runs until you approve it. Every run uses your own SideFX session.')}</span></p>`;
  /** A conversation screen: {current (sidebar id), title (text), body (HTML: turns), dock (HTML; default the composer
   * and its note), viewer, top (HTML, overrides the title)}. Returns a shell spec. */
  const conv = (o = {}) => ({ where: 'conversation', viewer: o.viewer || CTX.viewer, current: o.current, top: o.top || convTitle(o.title || ''), body: `<div class="wb-thread">${o.body || ''}</div>`, dock: o.dock != null ? o.dock : composer() + dockNote() });

  /* ======================================================= the command palette */
  /** The default palette: the active incident, where to go, the latest rehearsal, the viewer's conversations. */
  function defaultPalette(viewer) {
    const D = data();
    const groups = [];
    const ops = hasRole('operations', viewer) && viewer !== 'pilot';
    if (ops) {
      const inc = pillIncident('active');
      if (inc && inc.doc && has('incident')) {
        const c = codeInfo(inc.code, view(inc.doc.contractId), TRIPLE().incident[1]);
        groups.push({ group: 'Incident', items: [{ href: '#incident', icon: 'siren', label: inc.doc.title || 'The active incident', hint: `${c.label}${inc.at ? ` · read ${whenText(inc.at, { et: false })}` : ''}` }] });
      }
    }
    const go = [['service-levels', 'target', 'Service levels', 'operations'], ['incidents', 'siren', 'Incidents', 'operations'], ['rehearsals', 'rehearsal', 'Rehearsals', 'operations'], ['measures', 'measure', 'Measures', 'operations'], ['runs', 'receipt', 'Runs', null], ['program', 'folders', 'The program', 'operations']]
      .filter(([k, , , role]) => has(k) && hasRole(role, viewer) && !(role && viewer === 'pilot')).map(([k, icon, label]) => ({ href: `#${k}`, icon, label }));
    if (go.length) groups.push({ group: 'Go to', items: go });
    if (ops && has('rehearsal')) {
      const rh = (D.R && Array.isArray(D.R.rehearsals) ? D.R.rehearsals : []).slice().sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
      if (rh) groups.push({ group: 'Latest rehearsal', items: [{ href: '#rehearsal', icon: 'rehearsal', label: rh.scenario || 'The latest rehearsal', hint: rh.at ? whenText(rh.at, { date: true }) : '' }] });
    }
    const convs = convsFor(viewer).map((c) => ({ href: c.href || '#', icon: 'chat', label: c.title }));
    if (convs.length) groups.push({ group: 'Conversations', items: convs });
    return groups;
  }
  /**
   * The command palette (live wb-pal dialog). items: groups [{group, items: [{href, icon, label, hint, tint}]}], or flat
   * items each with a group. Opened by Ctrl+K, the rail's search, or the "+palette" flag.
   */
  function palette(items) {
    let groups = Array.isArray(items) ? items : [];
    if (groups.length && !groups[0].items) {
      const by = [];
      for (const it of groups) { const g = it.group || 'Go to'; let x = by.find((y) => y.group === g); if (!x) { x = { group: g, items: [] }; by.push(x); } x.items.push(it); }
      groups = by;
    }
    let n = 0;
    const body = groups.map((g) => `<div class="wb-pal-grp" role="group" aria-label="${esc(g.group)}"><p class="wb-pal-group" aria-hidden="true">${esc(g.group)}</p>${g.items.map((it) => { const i = n++; return `<a class="wb-pal-item${it.tint ? ` wb-pc-${esc(it.tint)}` : ''}" href="${esc(it.href || '#')}" role="option" id="wb-pal-${i}" tabindex="-1" aria-selected="${i === 0 ? 'true' : 'false'}" data-gx-pal="${esc(`${it.label} ${it.hint || ''} ${g.group}`.toLowerCase())}">${ic(it.icon || 'arrow-right')}<span class="wb-pal-t">${esc(it.label)}</span>${it.hint ? `<span class="wb-pal-hint">${esc(it.hint)}</span>` : ''}</a>`; }).join('')}</div>`).join('');
    return `<dialog class="wb-pal" id="wb-pal" aria-label="Search and jump">
      <div class="wb-pal-search">${ic('search')}<input class="wb-pal-input" type="text" role="combobox" aria-expanded="true" aria-controls="wb-pal-list" aria-autocomplete="list" aria-label="Search incidents, pages and conversations" placeholder="Search incidents, pages and conversations" autocomplete="off" spellcheck="false" data-gx-pal-input>${keys('Esc')}</div>
      <div class="wb-pal-list" id="wb-pal-list" role="listbox" aria-label="Search and jump">${body}<p class="wb-pal-empty" hidden data-gx-pal-empty>No matches</p></div>
      <div class="wb-pal-foot"><span>${keys('↑', '↓')}Move</span><span>${keys('Enter')}Open</span><span>${keys('Esc')}Close</span></div>
    </dialog>`;
  }

  /* ========================================================= registry and router */
  /** The review page's groups, in order. */
  const GROUPS = [
    { key: 'health', title: 'Service health' }, { key: 'incident', title: 'The incident' }, { key: 'person', title: 'The person' },
    { key: 'learning', title: 'Learning and rehearsal' }, { key: 'program', title: 'The program and the states' }, { key: 'runs', title: 'Runs: what happened' },
  ];
  /**
   * Register a screen. meta: {n, title, group, for, step, rules: ['RI2', ...], real, waits, viewer: 'owner'|'pilot'}.
   * render({key, flags}) returns a shell spec. A screen without n is a variant: routable, not listed in IO.SCREENS.
   */
  function screen(key, meta, render) {
    if (typeof key !== 'string' || !key) throw new Error('IO.screen: a key is required');
    if (typeof render !== 'function') throw new Error(`IO.screen(${key}): render must be a function`);
    if (reg.has(key)) console.warn(`IO.screen: "${key}" was registered twice; the later one stands`);
    reg.set(key, { ...(meta || {}), key, render });
  }
  const metaOf = ({ render, ...m }) => ({ ...m });
  const listed = () => [...reg.values()].filter((s) => typeof s.n === 'number').sort((a, b) => a.n - b.n);

  function parse() {
    let raw = location.hash.replace(/^#/, '');
    try { raw = decodeURIComponent(raw); } catch (_) { /* keep it raw */ }
    const parts = raw.split('+').filter((x, i) => i === 0 || x);
    return { key: parts[0] || '', flags: new Set(parts.slice(1)) };
  }
  const fallbackKey = () => { const five = listed().find((s) => s.n === 5); return five ? five.key : listed()[0] ? listed()[0].key : reg.keys().next().value; };
  function protoPanel(current) {
    const list = listed();
    const known = new Set(GROUPS.map((g) => g.key));
    const groups = GROUPS.concat(list.some((s) => !known.has(s.group)) ? [{ key: '__other', title: 'Other' }] : []);
    const curScreen = reg.get(current);
    const hashFor = (k, flag) => { const f = new Set(CTX.flags); if (f.has(flag)) f.delete(flag); else f.add(flag); return `#${[k, ...f].join('+')}`; };
    return `<details class="gx-proto"><summary>${ic('flask', 'wb-i-xs')}Screens${curScreen && curScreen.n != null ? ` <span class="gx-proto-cur">${esc(curScreen.n)} · ${esc(curScreen.title || current)}</span>` : ''}</summary><div class="gx-proto-list">
      ${groups.map((g) => { const items = list.filter((s) => (g.key === '__other' ? !known.has(s.group) : s.group === g.key)); return items.length ? `<p>${esc(g.title)}</p>${items.map((s) => `<a href="#${esc(s.key)}"${s.key === current ? ' aria-current="true"' : ''}><span>${esc(s.n)}</span>${esc(s.title || s.key)}${s.for ? `<small>${esc(s.for)}</small>` : ''}</a>`).join('')}` : ''; }).join('')}
      ${list.length ? '' : '<p>No screen is registered yet</p>'}
      <div class="gx-proto-flags"><a href="${esc(hashFor(current, 'still'))}"${CTX.flags.has('still') ? ' aria-current="true"' : ''}>Still</a><a href="${esc(hashFor(current, 'palette'))}"${CTX.flags.has('palette') ? ' aria-current="true"' : ''}>Palette</a></div>
    </div></details>`;
  }
  const errorSpec = (entry, e) => ({ where: 'network', top: pageTitle('alert', 'This screen failed to draw'), body: `<div class="wb-page"><div class="gx-error" role="alert">${ic('alert', 'wb-i-sm')}<div><b>Screen “${esc(entry ? entry.key : '?')}” failed to draw.</b><pre>${esc(e && (e.stack || e.message) || String(e))}</pre></div></div></div>` });

  let lastKey = '';
  let lastFlags = null;
  function render() {
    const main = document.getElementById('main');
    if (!main) return;
    const { key, flags } = parse();
    // Inside the review page's frames (+embed), a followed link keeps +embed and +still, so a framed screen never
    // grows the prototype's controls or starts moving.
    if (lastFlags && lastFlags.has('embed') && !flags.has('embed')) {
      ['embed', 'still'].forEach((f) => { if (lastFlags.has(f)) flags.add(f); });
      history.replaceState(null, '', `#${[key, ...flags].join('+')}`);
    }
    lastFlags = new Set(flags);
    const entry = reg.get(key) || reg.get(fallbackKey());
    CTX.flags = flags;
    CTX.key = entry ? entry.key : key;
    CTX.viewer = entry && entry.viewer === 'pilot' ? 'pilot' : 'owner';
    let spec;
    if (!entry) spec = { where: 'network', top: pageTitle('flask', 'Incident operations'), body: `<div class="wb-page"><div class="gx-error" role="alert">${ic('info', 'wb-i-sm')}<div><b>No screen is registered.</b><p>The screen files (js/screens/*.js) register their screens with IO.screen.</p></div></div></div>` };
    else {
      try { spec = entry.render({ key: entry.key, flags }) || {}; } catch (e) { console.error(e); spec = errorSpec(entry, e); }
    }
    if (spec.viewer) CTX.viewer = spec.viewer;
    let html;
    try { html = shell(spec); } catch (e) { console.error(e); html = shell(errorSpec(entry, e)); }
    const pal = palette(spec.palette || defaultPalette(CTX.viewer));
    main.innerHTML = html + pal + (flags.has('embed') ? '' : protoPanel(CTX.key));
    document.body.classList.toggle('gx-still', flags.has('still'));
    document.body.classList.toggle('gx-embed', flags.has('embed'));
    document.title = `${entry && entry.title ? entry.title : CTX.key} · Incident operations prototype`;
    const viewEl = document.getElementById('wb-view');
    if (viewEl && CTX.key !== lastKey) viewEl.scrollTop = 0;
    lastKey = CTX.key;
    if (viewEl && spec.scrollTo) {
      const el = viewEl.querySelector(spec.scrollTo);
      if (el) requestAnimationFrame(() => { viewEl.scrollTop = Math.max(0, el.getBoundingClientRect().top - viewEl.getBoundingClientRect().top + viewEl.scrollTop - 90); });
    }
    if (flags.has('palette')) openPalette();
  }

  /* ================================================================ interactions */
  function openPalette() {
    const d = document.getElementById('wb-pal');
    if (!d) return;
    try { if (!d.open) d.showModal(); } catch (_) { d.setAttribute('open', ''); }
    const input = d.querySelector('[data-gx-pal-input]');
    if (input) { input.value = ''; filterPalette(d, ''); input.focus(); }
  }
  function closePalette() {
    const d = document.getElementById('wb-pal');
    if (d && d.open) d.close();
    const { key, flags } = parse();
    if (flags.has('palette')) { flags.delete('palette'); history.replaceState(null, '', `#${[key || CTX.key, ...flags].join('+')}`); CTX.flags = flags; }
  }
  function filterPalette(d, q) {
    const items = [...d.querySelectorAll('.wb-pal-item')];
    let first = null;
    for (const it of items) { const show = !q || (it.dataset.gxPal || '').includes(q.toLowerCase()); it.hidden = !show; it.setAttribute('aria-selected', 'false'); if (show && !first) first = it; }
    d.querySelectorAll('.wb-pal-grp').forEach((g) => { g.hidden = !g.querySelector('.wb-pal-item:not([hidden])'); });
    if (first) first.setAttribute('aria-selected', 'true');
    const empty = d.querySelector('[data-gx-pal-empty]');
    if (empty) empty.hidden = !!first;
  }
  function movePalette(d, step) {
    const items = [...d.querySelectorAll('.wb-pal-item:not([hidden])')];
    if (!items.length) return;
    const i = items.findIndex((x) => x.getAttribute('aria-selected') === 'true');
    const next = items[(i + step + items.length) % items.length];
    items.forEach((x) => x.setAttribute('aria-selected', 'false'));
    next.setAttribute('aria-selected', 'true');
    next.scrollIntoView({ block: 'nearest' });
  }
  const TABLIST = '[data-gx-tabs], .wbm-tabs, .wb-tabs, nav.wb-out-tabs';
  function onKey(e) {
    const t = /** @type {HTMLElement} */ (e.target);
    const pal = document.getElementById('wb-pal');
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (pal && pal.open) closePalette(); else openPalette(); return; }
    if (pal && pal.open && t && t.closest && t.closest('#wb-pal')) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); movePalette(pal, e.key === 'ArrowDown' ? 1 : -1); return; }
      if (e.key === 'Enter') { const sel = pal.querySelector('.wb-pal-item[aria-selected="true"]:not([hidden])'); if (sel) { e.preventDefault(); pal.close(); location.hash = sel.getAttribute('href'); } return; }
      if (e.key === 'Escape') { e.preventDefault(); closePalette(); return; }
      return;
    }
    if (e.key === 'Escape') {
      const openMenu = document.querySelector('details.wb-menu[open], details.gx-proto[open]');
      if (openMenu) { openMenu.removeAttribute('open'); return; }
      const app = document.getElementById('wb-app');
      if (app && app.classList.contains('wb-drawer-open')) { app.classList.remove('wb-drawer-open'); return; }
      const close = document.querySelector('[data-gx-panel-close]');
      if (close) { e.preventDefault(); location.hash = close.getAttribute('href') || '#'; }
      return;
    }
    const list = t && t.closest ? t.closest(TABLIST) : null;
    if (list && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      const links = [...list.querySelectorAll('a, [role="tab"]')].filter((x) => !x.hidden);
      const i = links.indexOf(t.closest('a, [role="tab"]'));
      if (i < 0) return;
      e.preventDefault();
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? links.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + links.length) % links.length;
      links[next].focus();
    }
  }
  function onClick(e) {
    const t = /** @type {HTMLElement} */ (e.target);
    if (!t || !t.closest) return;
    const copy = t.closest('[data-copy]');
    if (copy) {
      e.preventDefault();
      const done = () => { copy.classList.add('is-copied'); setTimeout(() => copy.classList.remove('is-copied'), 1400); };
      try { navigator.clipboard.writeText(copy.dataset.copy).then(done, done); } catch (_) { done(); }
      return;
    }
    if (t.closest('[data-gx-palette]')) { e.preventDefault(); openPalette(); return; }
    const pal = document.getElementById('wb-pal');
    if (pal && pal.open && t === pal) { closePalette(); return; }
    if (t.closest('.wb-pal-item') && pal && pal.open) { pal.close(); return; }
    const app = document.getElementById('wb-app');
    if (t.closest('[data-gx-side]')) { if (app) app.classList.toggle('wb-side-closed'); return; }
    if (t.closest('[data-gx-drawer]')) { if (app) app.classList.add('wb-drawer-open'); return; }
    if (t.closest('[data-gx-drawer-close]')) { if (app) app.classList.remove('wb-drawer-open'); return; }
    if (t.closest('a[href="#"]')) e.preventDefault();
  }
  function boot() {
    if (!document.getElementById('main')) return;
    if (!document.querySelector('svg.wb-sprite') && artOf().sprite) document.body.insertAdjacentHTML('afterbegin', artOf().sprite);
    window.addEventListener('hashchange', render);
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    document.addEventListener('submit', (e) => e.preventDefault());
    document.addEventListener('input', (e) => { const t = /** @type {HTMLInputElement} */ (e.target); if (t && t.matches && t.matches('[data-gx-pal-input]')) filterPalette(document.getElementById('wb-pal'), t.value.trim()); });
    document.addEventListener('close', (e) => { if (e.target && e.target.id === 'wb-pal') closePalette(); }, true);
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* ======================================================================= API */
  const IO = {
    // data
    data, view, code, codeInfo,
    // helpers
    esc, ic, short, copyBtn, keys, tag, pill, rc, dig, when, whenText, dur, between, humanize, resolve, personName,
    // evidence
    ref, refs,
    // records
    recordCard, renderView, genericView, dataView, markdown,
    // the 6.4 states, marks
    absence, stateMark, asRead, rehearsalBand, sampleMark, realMark, STATES: Object.keys(STATES),
    // three states, kinds
    triple, kindMark,
    // chrome
    shell, pageTitle, convTitle, pageHead, crumbs, netTabs, netPage, incidentFrame, runFrame, panel,
    // conversation
    conv, userMsg, netMsg, turn, runCard, receipts, approvalCard, composer, dockNote,
    // palette, registry, router
    palette, defaultPalette, screen, has, GROUPS, render,
    injectSprite: () => { if (!document.querySelector('svg.wb-sprite') && artOf().sprite) document.body.insertAdjacentHTML('afterbegin', artOf().sprite); },
    get viewer() { return CTX.viewer; },
    get key() { return CTX.key; },
    get flags() { return new Set(CTX.flags); },
  };
  /** The numbered screens, in n order, as metadata (key, n, title, group, for, step, rules, real, waits, viewer). */
  Object.defineProperty(IO, 'SCREENS', { enumerable: true, get: () => listed().map(metaOf) });
  /** Every registered key, variants included. */
  Object.defineProperty(IO, 'KEYS', { enumerable: true, get: () => [...reg.keys()] });
  window.IO = IO;
})();
