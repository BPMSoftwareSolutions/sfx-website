// Outcome views: the design prototype (designs/outcome-views, docs/outcome-views-plan.md).
// One page, many screens: each screen is a hash name (#quote); "+still" freezes motion and "+embed" hides the
// prototype's controls, which is how the review page frames every screen. The chrome repeats the live workbench's
// markup (src/views/workbench/shell.js, unchanged since f6c169e) so the live stylesheet styles it.
//
// What this prototype demonstrates, not just draws: every outcome card below is rendered by a small resolver from
// the VIEWS declarations (data) and the outcome (data), the way W10 says the workbench will: pointers, formats,
// value maps, conditions, the generic view and V5's "also in this outcome". No screen names a capability in code.
//
// Data: the NVDA and MSFT outcomes are the owner's real runs of 2026-11-12, as their screenshots show them (the
// MSFT answer's `delivery` object is cut off in the screenshot and is shown as cut). Kestrel Dynamics (KSTD), its
// report text, the Markdown reply, the later NVDA run and the other samples are invented.
(() => {
  'use strict';
  const ART = window.OV_ART;

  /* ============================================================ helpers */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ic = (n, cls) => `<svg class="wb-i${cls ? ` ${cls}` : ''}" aria-hidden="true" focusable="false"><use href="#i-${n}"></use></svg>`;
  const short = (d, n = 12) => (String(d).startsWith('sha256:') ? `${String(d).slice(0, 7 + n)}…` : String(d).length > n + 2 ? `${String(d).slice(0, n)}…` : String(d));
  const keys = (...ks) => `<span class="wb-keys">${ks.map((k) => `<kbd>${k}</kbd>`).join('')}</span>`;
  const copyBtn = (value, what) => `<button class="wb-copy" type="button" data-copy="${esc(value)}" aria-label="Copy ${esc(what)}" title="Copy ${esc(what)}">${ic('copy', 'wb-i-xs wb-copy-i')}${ic('check', 'wb-i-xs wb-copied-i')}</button>`;
  const humanize = (k) => {
    const s = String(k).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase().trim();
    return s.replace(/\b(id|url|uuid|fpa|ov3|api)\b/g, (m) => m.toUpperCase()).replace(/^./, (c) => c.toUpperCase());
  };
  const resolve = (doc, pointer) => {
    if (pointer === '') return { ok: true, value: doc };
    let at = doc;
    for (const raw of pointer.slice(1).split('/')) {
      const token = raw.replace(/~1/g, '/').replace(/~0/g, '~');
      if (Array.isArray(at)) { if (!/^(0|[1-9][0-9]*)$/.test(token) || Number(token) >= at.length) return { ok: false }; at = at[Number(token)]; }
      else if (at !== null && typeof at === 'object' && Object.hasOwn(at, token)) at = at[token];
      else return { ok: false };
    }
    return { ok: true, value: at };
  };

  /* ========================================================= sample data */
  const VIEWER = { name: 'Sidney Jones', initials: 'SJ', principal: '565de6d4-ebcd-408b-9359-04d21dc62183' };
  // The panels a person resizes (contract ../circuit-maintenance/contracts/panels.draft.schema.json; the shared splitter reads them).
  const PANELS = [
    { id: 'sidebar', selector: '.wb-side', edge: 'right', variable: '--side-w', min: 200, max: 480, size: 276 },
    { id: 'reader', selector: '.wb-reader', edge: 'left', variable: '--ov-reader-w', min: 360, max: 1200, size: 880 },
    { id: 'blocks', selector: '.wb-ed > .wb-ed-pane:first-child', edge: 'right', variable: '--ov-blocks-w', min: 200, max: 520, size: 300 },
    { id: 'callout', selector: '.wb-ed > .wb-ed-pane:last-child', edge: 'left', variable: '--ov-form-w', min: 240, max: 600, size: 340 },
  ];
  const SPLIT_WORDS = { handle: 'Drag to resize the {panel}; double click or Enter hides it and brings it back', collapsed: 'hidden' };
  // The owner's real NVDA answer (2026-11-12, 07:19 AM), exactly as the reply carried it.
  const NVDA_TEXT = '{"contractId":"equity-market-price-evidence.v1","disposition":"EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED","payload":{"symbol":"NVDA","region":"US","currency":"USD","observedPrice":173.73,"observedMarketTime":1794430800,"marketState":"PRE","exchange":"NMS","sourceAttribution":"Nasdaq Real Time Price"},"providerTestimony":{"bindingId":"rapidapi-davethebeast-yahoo-finance166-stock-price.v1-EDITED","providerId":"rapidapi/davethebeast/yahoo-finance166","nativeShape":"quoteSummary.result.0.price"}}';
  const NVDA = JSON.parse(NVDA_TEXT);
  // The owner's real MSFT answer (07:25 AM), as far as the screenshot shows it.
  const MSFT_TEXT = '{"contractId":"executive-financial-report.v1","status":"GENERATED","ticker":"MSFT","companyName":"Microsoft Corporation","analysisStatus":"REFUSED","fpaScore":2.750000000000000e+000,"fpaGrade":"D\\u002B","report":{"artifactId":"b66d9389-9e57-48fd-9822-3ceb744a9e33","contentDigest":"sha256:933f40c7b9bcf4ec93156ef07e6fcbd67812d70672128e06914f693760d55046","byteLength":23070,"name":"TRIAL-MSFT-executive-financial-report-2026-11-12.md","mediaType":"text/markdown","ownerPrincipalId":"565de6d4-ebcd-408b-9359-04d21dc62183","action":"MINTED"},"retentionDisposition":"COMMITTED","deliveryDisposition":"DELIVERED","delivery":{"contractId":"artifact-delivery-';
  const MSFT = JSON.parse(`${MSFT_TEXT.slice(0, MSFT_TEXT.lastIndexOf(',"delivery"'))}}`);
  MSFT.delivery = { __cut: true, contractId: 'artifact-delivery-…' };
  // Invented: a later NVDA answer with no price (for the mismatch), and Kestrel Dynamics (for the reader).
  const NVDA_LATER = { ...NVDA, payload: { ...NVDA.payload, observedPrice: null, observedMarketTime: 1794517200, marketState: 'CLOSED' } };
  const KSTD = {
    contractId: 'executive-financial-report.v1', status: 'GENERATED', ticker: 'KSTD', companyName: 'Kestrel Dynamics Inc.', analysisStatus: 'ANALYZED', fpaScore: 3.6, fpaGrade: 'B',
    report: { artifactId: '4c1e0b77-2a9d-4f35-b8e6-90d3c7a15e24', contentDigest: 'sha256:5e0b9d2c7f41a8e3b6c05d9e2f7a4b18c3e6d90f2a5b7c8e1d4f63a90b2c5e7d', byteLength: 21488, name: 'TRIAL-KSTD-executive-financial-report-2026-11-12.md', mediaType: 'text/markdown', ownerPrincipalId: VIEWER.principal, action: 'MINTED' },
    retentionDisposition: 'COMMITTED', deliveryDisposition: 'DELIVERED',
  };

  /* ================================================= the views (data, V9) */
  const EQUITY_R2 = {
    contractId: 'equity-market-price-evidence.v1', name: 'Equity price', revision: 2, state: 'published',
    outcomeStatus: { pointer: '/disposition', map: 'dispositions' },
    blocks: [
      { primitive: 'headline', title: { pointer: '/payload/symbol', as: 'text' }, subtitle: { pointer: '/payload/exchange', as: 'code', map: 'exchanges' }, status: { pointer: '/payload/marketState', as: 'code', map: 'marketStates' } },
      { primitive: 'figure', label: 'Price', value: { pointer: '/payload/observedPrice', as: 'currency', currency: { pointer: '/payload/currency' } }, time: { pointer: '/payload/observedMarketTime', as: 'date-time', encoding: 'epoch-seconds' },
        caption: [
          { when: { pointer: '/payload/marketState', equals: 'REGULAR' }, text: 'Live regular-market price' },
          { when: { pointer: '/payload/marketState', in: ['PREPRE', 'PRE', 'POST', 'POSTPOST', 'CLOSED'] }, text: 'Last regular-market price' },
        ] },
      { primitive: 'facts', rows: [
        { label: 'Exchange', value: { pointer: '/payload/exchange', as: 'code', map: 'exchanges' } },
        { label: 'Region', value: { pointer: '/payload/region', as: 'text' } },
        { label: 'Currency', value: { pointer: '/payload/currency', as: 'text' } },
      ] },
      { primitive: 'evidence', label: 'Where this came from', items: [
        { label: 'Source', value: { pointer: '/payload/sourceAttribution', as: 'text' } },
        { label: 'Provider', value: { pointer: '/providerTestimony/providerId', as: 'id' } },
        { label: 'Binding', value: { pointer: '/providerTestimony/bindingId', as: 'id' } },
        { label: 'Native shape', value: { pointer: '/providerTestimony/nativeShape', as: 'id' } },
      ] },
    ],
    omitted: [],
    maps: {
      dispositions: { EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED: { label: 'Price resolved', tone: 'positive' } },
      marketStates: { PRE: { label: 'Pre-market', tone: 'caution' }, REGULAR: { label: 'Market open', tone: 'positive' }, POST: { label: 'After hours', tone: 'caution' }, CLOSED: { label: 'Market closed', tone: 'neutral' } },
      exchanges: { NMS: { label: 'Nasdaq Global Select' } },
    },
  };
  // The draft the editor screens show: r2 plus a callout outside regular hours and two more exchanges.
  const EQUITY_R3 = JSON.parse(JSON.stringify(EQUITY_R2));
  EQUITY_R3.revision = 3; EQUITY_R3.state = 'draft';
  EQUITY_R3.blocks.splice(2, 0, { primitive: 'callout', when: { pointer: '/payload/marketState', in: ['PRE', 'POST'] }, tone: 'caution', text: 'Outside regular hours. This is the last regular-session price, not a pre-market or after-hours quote.' });
  EQUITY_R3.maps.exchanges = { NMS: { label: 'Nasdaq Global Select' }, NYQ: { label: 'New York Stock Exchange' }, NGM: { label: 'Nasdaq Global Market' } };

  const REPORT_R1 = {
    contractId: 'executive-financial-report.v1', name: 'Executive financial report', revision: 1, state: 'published',
    outcomeStatus: { pointer: '/status', map: 'statuses' },
    blocks: [
      { primitive: 'headline', kicker: 'Executive financial report', title: { pointer: '/companyName', as: 'text' }, subtitle: { pointer: '/ticker', as: 'code' } },
      { primitive: 'status', items: [
        { label: 'Analysis', value: { pointer: '/analysisStatus', as: 'code', map: 'analysis' } },
        { label: 'Delivery', value: { pointer: '/deliveryDisposition', as: 'code', map: 'delivery' } },
        { label: 'Retention', value: { pointer: '/retentionDisposition', as: 'code', map: 'retention' } },
      ] },
      { primitive: 'callout', when: { pointer: '/analysisStatus', equals: 'REFUSED' }, tone: 'caution', text: 'The analysis step refused this company, so the score has no analysis behind it. Read the report’s caveats before relying on it.' },
      { primitive: 'score', label: 'FPA score', value: { pointer: '/fpaScore', as: 'decimal', places: 2 }, grade: { pointer: '/fpaGrade', as: 'text' } },
      { primitive: 'document', label: 'The report', id: { pointer: '/report/artifactId' }, digest: { pointer: '/report/contentDigest' }, mediaType: { pointer: '/report/mediaType' }, bytes: { pointer: '/report/byteLength' }, name: { pointer: '/report/name' } },
      { primitive: 'facts', label: 'Kept', rows: [
        { label: 'Artifact', value: { pointer: '/report/artifactId', as: 'id' } },
        { label: 'Owner', value: { pointer: '/report/ownerPrincipalId', as: 'principal' } },
        { label: 'Action', value: { pointer: '/report/action', as: 'code', map: 'actions' } },
      ] },
      { primitive: 'nested', label: 'Delivery receipt', pointer: '/delivery', optional: true },
    ],
    omitted: [],
    maps: {
      statuses: { GENERATED: { label: 'Generated', tone: 'positive' }, PARTIAL: { label: 'Partial', tone: 'caution' }, NOT_RETAINED: { label: 'Not kept', tone: 'negative' } },
      analysis: { REFUSED: { label: 'Refused', tone: 'negative' } },
      delivery: { DELIVERED: { label: 'Delivered', tone: 'positive' } },
      retention: { COMMITTED: { label: 'Committed', tone: 'positive' } },
      actions: { MINTED: { label: 'Minted', tone: 'neutral' } },
    },
  };
  window.OV_VIEWS = { equityR2: EQUITY_R2, equityR3: EQUITY_R3, reportR1: REPORT_R1 };

  /* ==================================================== the resolver (V1–V7) */
  const TONE = { positive: 'is-pos', neutral: 'is-neu', caution: 'is-cau', negative: 'is-neg' };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const utc = (ms) => { const d = new Date(ms); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`; };
  const ET = (ms) => { const d = new Date(ms - 5 * 3600e3); const h = d.getUTCHours(); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${(h % 12) || 12}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'} ET`; };

  /** A code through its map (V7): a label and a tone, or the raw code in the neutral tone. */
  function codeChip(value, mapName, view) {
    const entry = mapName && view && view.maps && view.maps[mapName] ? view.maps[mapName][value] : undefined;
    if (entry && !entry.tone) return `<span title="${esc(value)}">${esc(entry.label)}</span>`;
    if (entry) return `<span class="wb-tc ${TONE[entry.tone]}"><i></i>${esc(entry.label)}</span>`;
    return `<span class="wb-tc is-raw" title="This code has no label in the view’s map, so it shows as itself"><i></i><code>${esc(value)}</code></span>`;
  }
  /** One bound value, formatted (V4). Returns {ok, html, text} or {ok:false, why}. */
  function format(binding, doc, view) {
    const r = resolve(doc, binding.pointer);
    if (!r.ok) return { ok: false, why: `Nothing was found at ${binding.pointer}` };
    const v = r.value;
    const as = binding.as || 'text';
    const need = (t) => ({ ok: false, why: `${t} was expected at ${binding.pointer}, and it is ${v === null ? 'null' : typeof v}` });
    switch (as) {
      case 'text': return typeof v === 'string' ? { ok: true, html: esc(v), text: v } : need('Text');
      case 'code': return typeof v === 'string' ? { ok: true, html: binding.map ? codeChip(v, binding.map, view) : `<code>${esc(v)}</code>`, text: v } : need('A code');
      case 'id': return typeof v === 'string' ? { ok: true, html: `<code>${esc(v)}</code>`, text: v } : need('An id');
      case 'decimal': return typeof v === 'number' ? { ok: true, html: esc(v.toFixed(binding.places ?? 2)), text: v.toFixed(binding.places ?? 2) } : need('A number');
      case 'number': return typeof v === 'number' ? { ok: true, html: esc(v.toLocaleString('en-US')), text: String(v) } : need('A number');
      case 'bytes': return typeof v === 'number' ? { ok: true, html: `${v.toLocaleString('en-US')} bytes`, text: `${v.toLocaleString('en-US')} bytes` } : need('A number');
      case 'currency': {
        if (typeof v !== 'number') return need('A number');
        const c = binding.currency && binding.currency.pointer ? resolve(doc, binding.currency.pointer) : { ok: true, value: binding.currency };
        const code = c.ok && typeof c.value === 'string' ? c.value : '';
        const sym = { USD: '$', EUR: '€', GBP: '£' }[code] || '';
        return { ok: true, html: `${sym}${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, text: `${sym}${v}`, unit: code };
      }
      case 'date-time': {
        if (typeof v !== 'number' && typeof v !== 'string') return need('A time');
        const ms = binding.encoding === 'epoch-seconds' ? Number(v) * 1000 : binding.encoding === 'epoch-ms' ? Number(v) : Date.parse(v);
        return Number.isFinite(ms) ? { ok: true, html: `${esc(ET(ms))}`, text: utc(ms), raw: v } : need('A time');
      }
      case 'principal': return typeof v === 'string' ? { ok: true, html: v === VIEWER.principal ? `You <small>${esc(short(v, 8))}</small>` : `<code>${esc(v)}</code>`, text: v } : need('An id');
      default: return { ok: true, html: esc(JSON.stringify(v)), text: String(v) };
    }
  }
  const holds = (when, doc) => {
    const r = resolve(doc, when.pointer);
    if ('exists' in when) return r.ok === when.exists;
    if (!r.ok) return false;
    if ('equals' in when) return r.value === when.equals;
    if ('in' in when) return when.in.includes(r.value);
    return false;
  };
  const thumb = () => `<svg class="wb-doc-thumb" viewBox="0 0 72 90" aria-hidden="true"><rect width="72" height="90" fill="#fbfbf9"/><rect x="7" y="8" width="26" height="2.6" rx="1.3" fill="#9aa0b3"/><rect x="7" y="13" width="44" height="5" rx="2" fill="#1e2026"/><rect x="7" y="22" width="58" height="1.3" fill="#1e2026"/><rect x="7" y="27" width="58" height="3" rx="1" fill="#c9ccd6"/><rect x="7" y="32" width="50" height="3" rx="1" fill="#c9ccd6"/><rect x="7" y="40" width="58" height="16" rx="2" fill="#eceef5"/><rect x="7" y="60" width="58" height="3" rx="1" fill="#c9ccd6"/><rect x="7" y="65" width="54" height="3" rx="1" fill="#c9ccd6"/><rect x="7" y="70" width="40" height="3" rx="1" fill="#c9ccd6"/><rect x="7" y="78" width="58" height="6" rx="1.5" fill="#fbf0d2"/></svg>`;

  /** Draw one block from its declaration and the outcome. Returns {html, used: [pointers], fail}. */
  function block(b, doc, view, o) {
    const used = [];
    const val = (binding, required = true) => {
      if (!binding) return null;
      used.push(binding.pointer);
      if (binding.currency && binding.currency.pointer) used.push(binding.currency.pointer);
      const f = format(binding, doc, view);
      if (!f.ok && required) throw Object.assign(new Error(f.why), { mismatch: true });
      return f.ok ? f : null;
    };
    switch (b.primitive) {
      case 'headline': {
        const t = val(b.title); const s = val(b.subtitle, false); const st = val(b.status, false);
        return { used, html: `<div class="wb-pr-head${o.sel === 'headline' ? ' is-sel' : ''}"><div class="wb-pr-head-t">${b.kicker ? `<span class="wb-eyebrow">${esc(b.kicker)}</span>` : ''}<h3>${t.html}</h3>${s ? `<p>${s.html}</p>` : ''}</div>${st ? st.html : ''}</div>` };
      }
      case 'figure': {
        const v = val(b.value); const t = val(b.time, false);
        const cap = (b.caption || []).find((c) => holds(c.when, doc));
        (b.caption || []).forEach((c) => used.push(c.when.pointer));
        return { used, html: `<div class="wb-pr-fig${o.sel === 'figure' ? ' is-sel' : ''}"><span class="wb-eyebrow">${esc(b.label)}</span><div class="wb-pr-fig-v"><b>${v.html}</b>${v.unit ? `<span>${esc(v.unit)}</span>` : ''}</div>${cap ? `<p class="wb-pr-fig-c">${esc(cap.text)}</p>` : ''}${t ? `<p class="wb-pr-fig-t">${ic('clock', 'wb-i-xs')}${t.html}<code>${esc(t.text)}</code></p>` : ''}</div>` };
      }
      case 'status':
        return { used, html: `<div class="wb-pr-status">${b.items.map((it) => { const f = val(it.value, false); return `<div><small>${esc(it.label)}</small>${f ? f.html : '<span class="wb-tc is-neu"><i></i>Not reported</span>'}</div>`; }).join('')}</div>` };
      case 'facts':
        return { used, html: `${b.label ? `<div class="wb-blk-h"><span class="wb-eyebrow">${esc(b.label)}</span></div>` : ''}<dl class="wb-pr-facts">${b.rows.map((r) => { const f = val(r.value, false); return `<div><dt>${esc(r.label)}</dt><dd>${f ? f.html : '<span class="wb-muted">Not reported</span>'}</dd></div>`; }).join('')}</dl>` };
      case 'callout':
        used.push(b.when.pointer);
        return { used, html: holds(b.when, doc) ? `<div class="wb-pr-call ${TONE[b.tone]}">${ic(b.tone === 'positive' ? 'check-circle' : b.tone === 'negative' ? 'alert' : 'info', 'wb-i-sm')}<p>${esc(b.text)}</p></div>` : '' };
      case 'score': {
        const v = val(b.value); const g = val(b.grade, false);
        const scale = b.scale ? `<div class="wb-gauge"><div class="wb-gauge-bar"><i class="wb-w-${Math.round(((Number(v.text) - b.scale.min) / (b.scale.max - b.scale.min)) * 20)}"></i></div><div class="wb-gauge-ends"><span>${b.scale.min}</span><span>${b.scale.max}</span></div></div>` : '<p>No scale is declared for this score, so no gauge is drawn. The view shows the number and grade as answered.</p>';
        return { used, html: `<div class="wb-pr-score"><div class="wb-pr-score-v"><small>${esc(b.label)}</small><b>${v.html}</b></div>${g ? `<span class="wb-grade" title="Grade">${g.html}</span>` : ''}${scale}</div>` };
      }
      case 'document': {
        const n = val(b.name); const d = val(b.digest); const m = val(b.mediaType, false); const by = val({ ...b.bytes, as: 'bytes' }, false); val(b.id);
        const kind = m && m.text === 'text/markdown' ? 'Markdown' : m ? m.text : 'Document';
        const readable = o.docReadable;
        return { used, html: `<div class="wb-pr-doc${readable ? ' is-ok' : ''}"><a href="#reader" aria-label="Read the report">${thumb()}</a><div><span class="wb-eyebrow">${esc(b.label)}</span><p class="wb-doc-t">${n.html}</p>
          <div class="wb-doc-m"><span>${ic('file', 'wb-i-xs')}${esc(kind)}</span>${by ? `<span>${esc(by.text)}</span>` : ''}<span title="${esc(d.text)}"><code>${esc(short(d.text))}</code></span>${readable ? `<span class="wb-seal">${ic('verified', 'wb-i-xs')}Digest verified</span>` : ''}</div>
          <div class="wb-doc-a"><a class="wb-btn wb-btn-primary wb-btn-sm" href="#reader">${ic('panel-right', 'wb-i-sm')}Read the report</a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#reader">${ic('download', 'wb-i-sm')}Download</a></div>
          ${readable ? '' : `<p class="wb-doc-state">${ic('info', 'wb-i-xs')}<b>Not readable here yet.</b> <span>The SideFX API doesn’t publish a read of an artifact’s bytes (U16). Once it does, the report opens here, checked against this digest.</span></p>`}</div></div>` };
      }
      case 'evidence':
        return { used, html: `<div class="wb-pr-ev"><span class="wb-eyebrow">${esc(b.label)}</span><ul>${b.items.map((it) => { const f = val(it.value, false); return f ? `<li>${esc(it.label)} <code>${esc(f.text)}</code></li>` : ''; }).join('')}</ul></div>` };
      case 'nested': {
        used.push(b.pointer);
        const r = resolve(doc, b.pointer);
        if (!r.ok) return { used, html: '' };
        const cut = r.value && r.value.__cut;
        return { used, html: `<div class="wb-pr-nest"><div class="wb-pr-nest-h">${ic('nest', 'wb-i-xs')}<b>${esc(b.label)}</b><code>${esc(r.value.contractId || '')}</code><span class="wb-tc is-neu"><i></i>No view yet</span></div>
          <p class="wb-muted">${cut ? 'Its members are cut off in the screenshot this design was drawn from. In the workbench it draws with its own contract’s view when one is published (VD7), else generically.' : 'Drawn with its own contract’s view, or generically.'}</p></div>` };
      }
      default: return { used, html: '' };
    }
  }
  /** Every leaf pointer of an outcome, for V5. */
  const leaves = (v, p = '') => (v && typeof v === 'object' && !Array.isArray(v) && !v.__cut ? Object.entries(v).flatMap(([k, x]) => leaves(x, `${p}/${k.replace(/~/g, '~0').replace(/\//g, '~1')}`)) : [p]);
  /** Render an outcome by its view. Returns {ok, html, also} or {ok:false, why}. */
  function renderView(view, doc, o = {}) {
    try {
      const out = view.blocks.map((b) => block(b, doc, view, o));
      const used = new Set(out.flatMap((x) => x.used).concat(['/contractId', view.outcomeStatus ? view.outcomeStatus.pointer : '']).concat((view.omitted || []).map((x) => x.pointer)));
      const also = leaves(doc).filter((p) => ![...used].some((u) => p === u || p.startsWith(`${u}/`)));
      const alsoHtml = also.length ? `<div class="wb-also"><span class="wb-eyebrow">Also in this outcome</span><ul>${also.map((p) => { const r = resolve(doc, p); return `<li><code>${esc(p)}</code><span>${esc(JSON.stringify(r.value))}</span></li>`; }).join('')}</ul></div>` : '';
      return { ok: true, html: out.map((x) => x.html).join('') + alsoHtml };
    } catch (e) {
      if (e.mismatch) return { ok: false, why: e.message };
      throw e;
    }
  }

  /* ===================================================== the generic view */
  function genericValue(v) {
    if (v === null) return '<span class="wb-muted">empty</span>';
    if (typeof v === 'boolean') return v ? 'Yes' : 'No';
    if (typeof v === 'number') return `<span class="wb-num">${esc(String(v))}</span>`;
    if (typeof v === 'string') {
      if (/^sha256:[0-9a-f]{64}$/.test(v)) return `<code title="${esc(v)}">${esc(short(v))}</code>`;
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) return `<code>${esc(v)}</code>`;
      if (/^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(v)) return `<span class="wb-tc is-raw"><i></i><code>${esc(v)}</code></span>`;
      return esc(v);
    }
    if (Array.isArray(v)) return v.map((x) => `<span class="wb-tc is-neu">${esc(String(x))}</span>`).join(' ');
    return '';
  }
  function genericView(doc) {
    const top = Object.entries(doc).filter(([k, v]) => k !== 'contractId' && (v === null || typeof v !== 'object' || Array.isArray(v)));
    const groups = Object.entries(doc).filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v));
    const rows = (entries) => entries.map(([k, v]) => `<div class="wb-gv-row"><span class="wb-gv-k">${esc(humanize(k))}</span><span class="wb-gv-v">${genericValue(v)}</span></div>`).join('');
    return `<div class="wb-gv">${top.length ? `<section class="wb-gv-group"><h4>Outcome</h4>${rows(top)}</section>` : ''}${groups.map(([k, v]) => `<section class="wb-gv-group"><h4>${esc(humanize(k))} <code>/${esc(k)}</code></h4>${v.__cut ? `<div class="wb-gv-row"><span class="wb-gv-k">Contract ID</span><span class="wb-gv-v"><code>${esc(v.contractId)}</code> <span class="wb-muted">(the rest is cut off in the screenshot)</span></span></div>` : rows(Object.entries(v).filter(([, x]) => x === null || typeof x !== 'object'))}</section>`).join('')}</div>`;
  }

  /* ========================================================== the Data tab */
  function jsonHtml(v, ind = '') {
    const pad = `${ind}  `;
    if (v === null) return '<span class="j-b">null</span>';
    if (typeof v === 'boolean') return `<span class="j-b">${v}</span>`;
    if (typeof v === 'number') return `<span class="j-n">${v}</span>`;
    if (typeof v === 'string') return `<span class="j-s">${esc(JSON.stringify(v))}</span>`;
    if (v.__cut) return `<span class="j-p">{</span>\n${pad}<span class="j-k">"contractId"</span><span class="j-p">: </span><span class="j-s">"artifact-delivery-</span><span class="j-cut">   the screenshot this design was drawn from ends here</span>\n${ind}<span class="j-p">}</span>`;
    if (Array.isArray(v)) return `<span class="j-p">[</span>${v.map((x) => `\n${pad}${jsonHtml(x, pad)}`).join('<span class="j-p">,</span>')}\n${ind}<span class="j-p">]</span>`;
    return `<span class="j-p">{</span>${Object.entries(v).map(([k, x]) => `\n${pad}<span class="j-k">${esc(JSON.stringify(k))}</span><span class="j-p">: </span>${jsonHtml(x, pad)}`).join('<span class="j-p">,</span>')}\n${ind}<span class="j-p">}</span>`;
  }
  function dataView(doc, text, digest) {
    return `<div class="wb-data-h">${ic('braces', 'wb-i-sm')}<span><b>Exactly as OV3 answered</b>, pretty-printed: ${text.length.toLocaleString('en-US')} characters of the run’s answer${digest ? `, sha256 <code>${esc(digest)}</code>` : ''}</span><button class="wb-btn wb-btn-ghost wb-btn-sm" type="button" data-copy="${esc(text)}">${ic('copy', 'wb-i-sm')}Copy</button></div><pre class="wb-json">${jsonHtml(doc)}</pre>`;
  }

  /* ======================================================= the outcome card */
  function outcomeCard(o) {
    const doc = o.doc;
    const view = o.view;
    let body; let foot; let status = '';
    if (view && view.outcomeStatus) { const r = resolve(doc, view.outcomeStatus.pointer); if (r.ok) status = codeChip(r.value, view.outcomeStatus.map, view); }
    if (o.tab === 'data') {
      body = dataView(doc, o.text, o.digest);
      foot = view ? `<span>${ic('blocks', 'wb-i-xs')}View <b>${esc(view.name)} r${view.revision}</b></span>` : `<span>${ic('blocks', 'wb-i-xs')}No view yet</span>`;
    } else if (view) {
      const r = renderView(view, doc, o);
      if (r.ok) {
        body = r.html;
        foot = `<span>${ic('blocks', 'wb-i-xs')}Shown with view <b>${esc(view.name)} r${view.revision}</b></span>`;
      } else {
        status = '';
        body = `<div class="wb-mismatch">${ic('alert', 'wb-i-sm')}<div><p><b>Doesn’t match its view (${esc(view.name)} r${view.revision}).</b> ${esc(r.why)}.</p><p>Shown from its field names instead. The view isn’t used for this outcome, and nothing of it is guessed.</p></div></div>${genericView(doc)}`;
        foot = `<span>${ic('alert', 'wb-i-xs')}Mismatch with <b>${esc(view.name)} r${view.revision}</b></span>`;
      }
    } else {
      body = `${o.editor === false ? '' : `<div class="wb-nudge">${ic('wand', 'wb-i-sm')}<span><b>No view for this outcome yet.</b> It’s shown from its own field names.</span><a class="wb-btn wb-btn-accent wb-btn-sm" href="#editor">${ic('blocks', 'wb-i-sm')}Design a view</a></div>`}${genericView(doc)}`;
      foot = `<span>${ic('blocks', 'wb-i-xs')}Generic view</span>`;
    }
    const tabs = `<nav class="wb-oc-tabs" role="tablist" aria-label="The outcome"><a class="wb-oc-tab" role="tab" href="#${o.viewHref || 'quote'}" aria-selected="${o.tab !== 'data'}">${ic('eye', 'wb-i-xs')}View</a><a class="wb-oc-tab" role="tab" href="#${o.dataHref || 'data'}" aria-selected="${o.tab === 'data'}">${ic('braces', 'wb-i-xs')}Data</a></nav>`;
    return `<section class="wb-oc${o.view && body.includes('wb-mismatch') ? ' is-mismatch' : ''}" aria-label="The outcome">
      <div class="wb-oc-head"><span class="wb-oc-contract">${ic('contract', 'wb-i-xs')}<span>${esc(doc.contractId)}</span></span>${status}${tabs}</div>
      <div class="wb-oc-body">${body}</div>
      <div class="wb-oc-foot">${foot}<span class="wb-grow"></span>${o.editor === false ? '' : `<a href="#editor">${ic('pencil', 'wb-i-xs')}${view ? 'Edit view' : 'Design a view'}</a>`}</div>
    </section>`;
  }

  /* ============================================================== chrome */
  const railLink = (href, icon, label, current, extra = '') => `<a class="wb-rail-btn" href="${href}" aria-label="${label}" data-tip="${label}"${current ? ' aria-current="page"' : ''}>${ic(icon)}${extra}</a>`;
  function accountPop(p) {
    return `<div class="wb-pop"><div class="wb-pop-head"><span class="wb-avatar" aria-hidden="true">${p.initials}</span><div><b>${p.name}</b><span>SideFX session</span></div></div>
      <button class="wb-mi wb-mi-soon" type="button" aria-disabled="true">${ic('sliders', 'wb-i-sm')}<span class="wb-mi-text">Settings</span><span class="wb-mi-end"><span class="wb-badge-soon">Soon</span></span></button>
      <button class="wb-mi" type="button">${ic('keyboard', 'wb-i-sm')}<span class="wb-mi-text">Keyboard shortcuts</span><span class="wb-mi-end">${keys('Ctrl', '/')}</span></button>
      <div class="wb-msep" role="separator"></div><button class="wb-mi" type="button">${ic('logout', 'wb-i-sm')}<span class="wb-mi-text">Sign out</span></button></div>`;
  }
  function rail(s) {
    const w = s.where;
    return `<nav class="wb-rail" aria-label="Workbench">
      <a class="wb-rail-brand" href="#quote" aria-label="Workbench: new objective" data-tip="Workbench">${ic('brand')}</a>
      <button class="wb-rail-btn" type="button" aria-label="${s.sideClosed ? 'Open sidebar' : 'Close sidebar'}" data-tip="${s.sideClosed ? 'Open sidebar' : 'Close sidebar'}" data-gx-side>${ic('sidebar')}</button>
      <span class="wb-rail-div" aria-hidden="true"></span>
      ${railLink('#quote', 'home', 'Workbench', w === 'conversation')}
      ${railLink('#views', 'folders', 'Projects · coming soon', false, '<span class="wb-rail-soon" aria-hidden="true"></span>')}
      ${railLink('#views', 'hexagons', 'Capability groups · coming soon', false, '<span class="wb-rail-soon" aria-hidden="true"></span>')}
      ${railLink('#views', 'network', 'OV3 network', w === 'network', '<span class="wb-rail-dot wb-state-ok" aria-hidden="true"></span>')}
      ${railLink('#views', 'archive', 'Archived', false)}
      <span class="wb-rail-sep"></span>
      <button class="wb-rail-btn" type="button" aria-label="Keyboard shortcuts" data-tip="Keyboard shortcuts">${ic('keyboard')}</button>
      <details class="wb-menu wb-account-menu wb-rail-account"><summary class="wb-rail-btn" aria-label="Account: ${VIEWER.name}"><span class="wb-avatar" aria-hidden="true">${VIEWER.initials}</span></summary>${accountPop(VIEWER)}</details>
    </nav>`;
  }
  const CONVS = [
    { id: 'nvda', title: 'What’s NVDA market price today?', href: '#quote' },
    { id: 'msft', title: 'Generate a financial performance report for MSFT', href: '#report' },
    { id: 'kstd', title: 'Generate a financial performance report for KSTD', href: '#reader' },
    { id: 'md', title: 'Which capabilities answer financial questions?', href: '#markdown' },
    { id: 'nvda2', title: 'What’s NVDA market price now?', href: '#mismatch' },
  ];
  function convRow(c, current) {
    return `<div class="wb-conv${c.id === current ? ' wb-current' : ''}"><a class="wb-conv-link" href="${c.href || '#'}"${c.id === current ? ' aria-current="page"' : ''}>${c.pdot ? `<span class="wb-conv-pdot wb-pc-${c.pdot}" aria-hidden="true"></span>` : ''}<span class="wb-conv-title">${esc(c.title)}</span></a>
      <details class="wb-menu wb-conv-menu"><summary class="wb-more" aria-label="Options for ${esc(c.title)}">${ic('dots', 'wb-i-sm')}</summary><div class="wb-pop">
        <button class="wb-mi" type="button">${ic('pencil', 'wb-i-sm')}<span class="wb-mi-text">Rename</span></button><button class="wb-mi" type="button">${ic('folder-move', 'wb-i-sm')}<span class="wb-mi-text">Move to project</span></button>
        <button class="wb-mi" type="button">${ic('pin', 'wb-i-sm')}<span class="wb-mi-text">Pin</span></button><button class="wb-mi" type="button">${ic('archive', 'wb-i-sm')}<span class="wb-mi-text">Archive</span></button>
        <div class="wb-msep" role="separator"></div><button class="wb-mi wb-mi-danger" type="button">${ic('trash', 'wb-i-sm')}<span class="wb-mi-text">Delete</span></button></div></details></div>`;
  }
  const PROJECTS = [['GCP integration', 'indigo', 0], ['OV3 Foundry Integration', 'indigo', 2], ['Environmental Intelligence Observatory', 'green', 1], ['Reporting Flights', 'gold', 0], ['SideFX Website', 'orchid', 0]];
  function sidebar(s) {
    const sec = (label, body, extra = '') => `<details class="wb-sec" open><summary class="wb-sec-head"><span class="wb-sec-toggle">${label}${ic('chev-down', 'wb-i-xs')}</span></summary>${extra}<div class="wb-sec-body">${body}</div></details>`;
    const projects = PROJECTS.map(([n, c, k]) => `<div class="wb-proj wb-pc-${c}"><details class="wb-proj-fold"><summary class="wb-proj-toggle" aria-label="Show the conversations in ${n}">${ic('folder', 'wb-i-sm wb-fold')}${ic('chev-right', 'wb-i-sm wb-chev')}</summary><div class="wb-proj-list"><p class="wb-proj-empty">Drag a conversation here</p></div></details><a class="wb-proj-link" href="#views"><span>${n}</span></a><span class="wb-proj-count"><span aria-hidden="true">${k}</span></span></div>`).join('');
    const groups = `<p class="wb-sec-group">Today</p>${CONVS.map((c) => convRow(c, s.current)).join('')}<p class="wb-sec-group">Yesterday</p>${convRow({ id: 'y1', title: 'Plan the reporting flights backfill' }, s.current)}<p class="wb-sec-group">Previous 7 days</p>${convRow({ id: 'y2', title: 'Audit the sign-in walkthrough' }, s.current)}`;
    return `<aside class="wb-side" id="wb-side" aria-label="Sidebar"><div class="wb-side-inner">
      <div class="wb-side-head"><a class="wb-side-brand" href="#quote">${ic('brand')}<span>Workbench</span></a><span class="wb-side-tag">OV3</span><span class="wb-grow"></span><button class="wb-icon-btn wb-sm wb-only-phone" type="button" aria-label="Close navigation" data-gx-drawer-close>${ic('x', 'wb-i-sm')}</button></div>
      <div class="wb-side-actions"><a class="wb-side-row wb-new" href="#quote">${ic('compose', 'wb-i-sm')}<span>New objective</span><span class="wb-end">${keys('Ctrl', 'Shift', 'O')}</span></a><button class="wb-side-row" type="button">${ic('search', 'wb-i-sm')}<span>Search</span><span class="wb-end">${keys('Ctrl', 'K')}</span></button></div>
      <nav class="wb-side-dest" aria-label="Workbench destinations"><a class="wb-side-row" href="#views">${ic('folders', 'wb-i-sm')}<span>Projects</span><span class="wb-badge-soon wb-end-badge">Soon</span></a><a class="wb-side-row" href="#views">${ic('network', 'wb-i-sm')}<span>OV3 network</span></a><a class="wb-side-row" href="#views">${ic('archive', 'wb-i-sm')}<span>Archived</span><span class="wb-end-count">2</span></a></nav>
      <nav class="wb-side-scroll" aria-label="Conversations and projects">
        ${sec('Pinned', convRow({ id: 'pin', title: 'Weekly estate health readout', pdot: 'green' }, s.current))}
        ${sec('Projects', projects, `<a class="wb-sec-add" href="#views" aria-label="New project · coming soon" title="New project · coming soon">${ic('plus', 'wb-i-sm')}</a>`)}
        ${sec('Conversations', groups)}
        <a class="wb-side-row wb-side-archived" href="#views">${ic('archive', 'wb-i-sm')}<span>Archived</span><span class="wb-end-count">2</span></a>
      </nav>
      <div class="wb-side-foot"><details class="wb-menu wb-account-menu"><summary class="wb-account"><span class="wb-avatar" aria-hidden="true">${VIEWER.initials}</span><span class="wb-who"><span class="wb-who-name">${VIEWER.name}</span><span class="wb-who-sub">SideFX session</span></span>${ic('chev-updown', 'wb-i-sm')}</summary>${accountPop(VIEWER)}</details></div>
    </div></aside>`;
  }
  const netPill = `<a class="wb-net-pill wb-state-ok" href="#views" title="The SideFX API at the workbench’s last call. Open the OV3 network."><span class="wb-pulse" aria-hidden="true"></span><b>OV3</b><span class="wb-sep" aria-hidden="true"></span><span class="wb-pill-lbl">Reachable</span></a>`;
  const crumb = (href, icon, label) => `<a class="wb-crumb" href="${href}">${ic(icon, 'wb-i-sm')}<span>${esc(label)}</span></a><span class="wb-crumb-sep" aria-hidden="true">/</span>`;
  const pageTitle = (icon, label) => `<span class="wb-page-title">${ic(icon, 'wb-i-sm')}<span>${esc(label)}</span></span>`;
  const convTitle = (title) => `<h1 class="wb-tb-title"><span class="wb-t">${esc(title)}</span></h1><details class="wb-menu wb-title-menu"><summary class="wb-icon-btn wb-sm wb-title-more" aria-label="Conversation options">${ic('chev-down', 'wb-i-xs')}</summary><div class="wb-pop"><button class="wb-mi" type="button">${ic('pencil', 'wb-i-sm')}<span class="wb-mi-text">Rename</span></button><button class="wb-mi" type="button">${ic('pin', 'wb-i-sm')}<span class="wb-mi-text">Pin</span></button></div></details>`;
  const composer = (placeholder) => `<form class="wb-composer" data-gx-composer><label class="visually-hidden" for="gx-objective">Objective</label><textarea class="wb-cmp-input" id="gx-objective" rows="1" placeholder="${placeholder}"></textarea>
    <div class="wb-cmp-bar"><details class="wb-menu wb-plus"><summary class="wb-round" aria-label="Add context">${ic('plus')}</summary><div class="wb-pop wb-pop-wide"><p class="wb-mlabel">Add context</p><button class="wb-mi wb-mi-soon" type="button" aria-disabled="true">${ic('hexagons', 'wb-i-sm')}<span class="wb-mi-text">Attach a capability group<small>Reuse a reviewed set of capabilities</small></span><span class="wb-mi-end"><span class="wb-badge-soon">Soon</span></span></button></div></details>
      <a class="wb-chip-btn wb-net-chip wb-state-ok" href="#views"><span class="wb-dot" aria-hidden="true"></span><b>OV3</b><span class="wb-chip-lbl">Reachable</span></a><span class="wb-grow"></span>
      <button class="wb-round wb-mic" type="button" aria-disabled="true" aria-label="Dictation · coming soon">${ic('mic', 'wb-i-sm')}<span class="wb-soon-dot" aria-hidden="true"></span></button><button class="wb-send" type="submit" aria-label="Send objective">${ic('arrow-up', 'wb-i-sm')}</button></div></form>`;
  const dockNote = `<p class="wb-dock-note">${ic('shield', 'wb-i-xs')}<span>Nothing runs until you approve it. Every run uses your own SideFX session.</span></p>`;
  function shell(s) {
    return `<a class="wb-skip" href="#wb-view">Skip to content</a>
<div class="wb-app${s.sideClosed ? ' wb-side-closed' : ''}" id="wb-app">
  ${rail(s)}${sidebar(s)}
  <button class="wb-scrim" type="button" tabindex="-1" aria-hidden="true" data-gx-drawer-close></button>
  <div class="wb-main${s.reader ? ' wb-reading' : ''}" data-wb-route="${s.route || s.where}">
    <div class="wb-ambient" aria-hidden="true"><div class="wb-orb"></div></div>
    <header class="wb-top"><div class="wb-tb-left"><button class="wb-icon-btn wb-only-phone" type="button" aria-label="Open navigation" data-gx-drawer>${ic('menu')}</button>${s.top}</div><div class="wb-tb-right">${netPill}<a class="wb-icon-btn wb-only-phone" href="#quote" aria-label="New objective">${ic('compose')}</a></div></header>
    <div class="wb-view" id="wb-view" tabindex="-1">${s.body}</div>
    ${s.dock ? `<div class="wb-dock">${s.dock}</div>` : ''}
    ${s.reader || ''}${s.overlay || ''}
  </div>
</div>`;
  }

  /* ========================================================== the thread */
  const userMsg = (text, time) => `<div class="wb-msg-user"><div class="wb-bubble">${esc(text)}</div><div class="wb-meta-chips"><span class="wb-mchip">${ic('clock', 'wb-i-xs')}${time}</span></div></div>`;
  const netMsg = (time, inner) => `<div class="wb-msg-net"><div class="wb-net-ava" aria-hidden="true">${ART.mini}</div><div class="wb-net-body"><div class="wb-msg-head"><b>OV3 network</b><span>${time}</span></div>${inner}</div></div>`;
  const turn = (inner) => `<article class="wb-turn" data-wb-phase="completed">${inner}</article>`;
  function runCard(run, took) {
    return `<section class="wb-run wb-run-done" aria-label="Run details"><div class="wb-run-head"><span class="wb-run-ico">${ic('network', 'wb-i-sm')}</span><div class="wb-run-ttl"><b>Run completed</b><span class="wb-run-id">${run}</span></div><span class="wb-pill wb-pill-done">${ic('check', 'wb-i-xs')}Completed</span><span class="wb-run-elapsed" title="Duration">${took}</span></div>
      <div class="wb-badges"><span class="wb-badge"><small>Fulfillment</small><code>FULFILLED</code></span><span class="wb-badge"><small>Disposition</small><code>RETURNED</code></span><span class="wb-badge"><small>Pursuit</small><code>ANSWERED</code></span></div>
      <details class="wb-run-more"><summary class="wb-run-sum"><span>Turns</span><span class="wb-count">1</span>${ic('chev-down', 'wb-i-xs wb-run-chev')}</summary><p class="wb-steps-none">One turn: OV3 called the capability and returned its outcome.</p></details>
      <div class="wb-run-foot"><span>Turns <b>1</b></span><span>Calls failed <b>0</b></span><span>Calls deviated <b>0</b></span><span>Exit code <b>0</b></span></div></section>`;
  }
  const receipts = (items) => `<div class="wb-receipts" aria-label="Receipts">${items.join('')}</div>`;
  const rcRun = (id) => `<span class="wb-rc">${ic('receipt', 'wb-i-xs')}Run <code>${id}</code>${copyBtn(id, 'Run')}</span>`;
  const rc = (icon, label, value) => `<span class="wb-rc">${ic(icon, 'wb-i-xs')}${label}${value ? ` <code>${esc(value)}</code>` : ''}</span>`;
  const NVDA_RECEIPTS = receipts([rcRun('f3bcd6be-e78a-f82f-8ba4-485bebb4f999'), `<span class="wb-rc" title="As the screenshot shows it">${ic('shield', 'wb-i-xs')}Digest <code>sha256:b903b4be73cb…</code></span>`, rc('clock', 'Read 07:20 AM'), rc('chat', 'OV3 conversation', '08d6fd10-f4e8-4d9d-ba6a-644994983ff0'), rc('file', 'Output', 'objective-pursuit.v1')]);
  const nvdaTurn = (answer) => turn(userMsg('What’s NVDA market price today?', '07:18 AM') + netMsg('07:19 AM', runCard('f3bcd6be-e78a-f82f-8ba4-485bebb4f999', '24s') + answer + NVDA_RECEIPTS));
  const marker = (cls, icon, text) => `<p class="${cls}">${ic(icon, 'wb-i-xs')}${text}</p>`;
  const convScreen = (current, title, body, extra = {}) => ({ where: 'conversation', current, top: convTitle(title), body: `<div class="wb-thread">${body}</div>`, dock: composer('State a follow-up objective…') + dockNote, ...extra });

  /* ============================================================= screens */
  const S = {};
  S.before = () => convScreen('nvda', 'What’s NVDA market price today?', marker('wb-real', 'eye', 'The live workbench today: the reply printed as text') + nvdaTurn(`<div class="wb-answer"><div class="wb-prose"><p>${esc(NVDA_TEXT)}</p></div></div>`));
  S.generic = () => convScreen('nvda', 'What’s NVDA market price today?', marker('wb-sample', 'flask', 'Stage 1: no view yet, so the generic view') + nvdaTurn(outcomeCard({ doc: NVDA, text: NVDA_TEXT, viewHref: 'generic', dataHref: 'data' })), { scrollTo: '.wb-oc' });
  S.quote = () => convScreen('nvda', 'What’s NVDA market price today?', nvdaTurn(outcomeCard({ doc: NVDA, view: EQUITY_R2, text: NVDA_TEXT })), { scrollTo: '.wb-oc' });
  S.data = () => convScreen('nvda', 'What’s NVDA market price today?', nvdaTurn(outcomeCard({ doc: NVDA, view: EQUITY_R2, text: NVDA_TEXT, tab: 'data', digest: 'b903b4be73cb…' })), { scrollTo: '.wb-oc' });
  S.report = () => convScreen('msft', 'Generate a financial performance report for MSFT', turn(userMsg('Generate a financial performance report for MSFT', '07:24 AM') + netMsg('07:25 AM', runCard('be00f30a-389b-778e-3011-279cc8811b72', '1m 24s') + outcomeCard({ doc: MSFT, view: REPORT_R1, text: MSFT_TEXT, viewHref: 'report', dataHref: 'report' }) + receipts([rcRun('be00f30a-389b-778e-3011-279cc8811b72'), rc('clock', 'Read 07:26 AM'), rc('file', 'Output', 'objective-pursuit.v1')]))), { scrollTo: '.wb-oc' });

  function reportPaper() {
    return `<article class="wb-paper" aria-label="The report">
      <header class="rp-top"><div><p class="rp-kick">Executive financial report</p><p class="rp-name">Kestrel Dynamics Inc.</p></div><div class="rp-meta"><b>KSTD</b>Generated Nov 12, 2026<br>FPA score 3.60 · grade B</div></header>
      <div class="wb-md">
        <h2 id="summary">Summary</h2>
        <p>Kestrel grew revenue <strong>11.4%</strong> in FY2025 and widened its gross margin by 1.4 points, so pricing held as volume rose. Operating leverage lifted the operating margin to 18.7%, cash conversion was solid, and leverage is low.</p>
        <h2 id="headline-figures">Headline figures</h2>
        <div class="table-scroll"><table class="md-table"><thead><tr><th>Measure</th><th>FY2024</th><th>FY2025</th><th>Change</th></tr></thead><tbody>
          <tr><td>Revenue ($M)</td><td>4,327</td><td>4,820</td><td>+11.4%</td></tr><tr><td>Gross margin</td><td>59.8%</td><td>61.2%</td><td>+1.4 pts</td></tr><tr><td>Operating margin</td><td>17.1%</td><td>18.7%</td><td>+1.6 pts</td></tr><tr><td>Free cash flow ($M)</td><td>—</td><td>612</td><td>—</td></tr><tr><td>Net debt to EBITDA</td><td>—</td><td>0.57×</td><td>—</td></tr></tbody></table></div>
        <h2 id="inputs-and-sources">Inputs and sources</h2>
        <p>16 inputs: 14 from <code>rapidapi/yahoo-finance15</code> fundamentals, 2 from the Yahoo Finance statement pages, the fallback.</p>
        <div class="table-scroll"><table class="md-table"><thead><tr><th>Input</th><th>Period</th><th>Value ($M)</th><th>Source</th></tr></thead><tbody>
          <tr><td>Revenue</td><td>FY2025</td><td>4,820</td><td>fundamentals</td></tr><tr><td>Gross profit</td><td>FY2025</td><td>2,950</td><td>fundamentals</td></tr><tr><td>Operating income</td><td>FY2025</td><td>901</td><td>fundamentals</td></tr><tr><td>Capital expenditure</td><td>FY2025</td><td>299</td><td>statement page</td></tr></tbody></table></div>
        <h2 id="commentary">Commentary</h2>
        <p>Revenue rose 11.4% to $4.82B while the gross margin widened from 59.8% to 61.2%, which suggests pricing held as volume grew. Operating income grew faster than revenue, lifting the operating margin by 1.6 points.</p>
        <p>Free cash flow of $612M is 12.7% of revenue after $299M of capital expenditure. With net debt at 0.57× EBITDA, the balance sheet leaves room to keep investing.</p>
        <blockquote><p>Written by the governed model lane for financial commentary. A second governed pass reviewed it against the computed tables and found no unsupported claims.</p></blockquote>
        <h2 id="caveats">Caveats and missing inputs</h2>
        <ul><li><strong>Segment revenue.</strong> Neither approved source reports it, so the report makes no claims about segments.</li><li><strong>Q3 2026 cash flow.</strong> Not yet published by either source; free cash flow uses FY2025.</li></ul>
      </div>
      <footer class="rp-foot">The report’s own Markdown, rendered through the site’s Markdown subset: raw HTML never passes through. Artifact <code>4c1e0b77…</code> · <code>sha256:5e0b9d2c7f41…</code> · 21,488 bytes · the header is drawn from the outcome’s view.</footer>
    </article>`;
  }
  S.reader = () => convScreen('kstd', 'Generate a financial performance report for KSTD',
    marker('wb-sample', 'flask', 'After U16 · a sample company') + turn(userMsg('Generate a financial performance report for KSTD', '07:48 AM') + netMsg('07:49 AM', runCard('5a2f8c31-0d4e-4b7a-9c16-e83b0f2d7a95', '1m 18s') + outcomeCard({ doc: KSTD, view: REPORT_R1, text: JSON.stringify(KSTD), docReadable: true, viewHref: 'reader', dataHref: 'reader' }))),
    { sideClosed: true, dock: composer('Ask about this report…'), scrollTo: '.wb-pr-doc',
      reader: `<aside class="wb-reader" aria-label="The report">
        <div class="wb-rd-head"><span class="wb-rd-ico">${ic('file', 'wb-i-sm')}</span><div class="wb-rd-title"><b>TRIAL-KSTD-executive-financial-report-2026-11-12.md</b><span>Markdown · 21,488 bytes · from run 5a2f8c31</span></div>
          <div class="wb-rd-actions"><button class="wb-icon-btn" type="button" aria-label="Download the report" title="Download: the same bytes">${ic('download', 'wb-i-sm')}</button><a class="wb-icon-btn" href="#report" aria-label="Close the report" title="Close (Esc)">${ic('x', 'wb-i-sm')}</a></div></div>
        <div class="wb-tabs" role="tablist" aria-label="The report"><a class="wb-tab" role="tab" href="#reader" aria-selected="true">${ic('page', 'wb-i-sm')}Report</a><a class="wb-tab" role="tab" href="#reader" aria-selected="false">${ic('pilcrow', 'wb-i-sm')}Markdown</a><span class="wb-tab-end">${ic('verified', 'wb-i-xs')}Digest verified</span></div>
        <div class="wb-rd-body" role="tabpanel">${reportPaper()}</div>
        <div class="wb-rd-foot"><span>${ic('check-circle', 'wb-i-xs')}Opening this ran nothing</span><span>Read with your SideFX session</span><span><code>sha256:5e0b9d2c7f41…</code></span></div>
      </aside>` });

  S.markdown = () => convScreen('md', 'Which capabilities answer financial questions?', marker('wb-sample', 'flask', 'A prose reply, through the Markdown subset · sample text') + turn(userMsg('Which capabilities answer financial questions?', '07:56 AM') + netMsg('07:56 AM', `${runCard('9e47b0c2-61d8-4f3a-a5e2-0c7d9b14f863', '11s')}<div class="wb-answer"><div class="wb-md">
      <h2>Financial capabilities in the catalog</h2>
      <p>Four declared capabilities answer questions about one company’s finances. Each names the sources it read.</p>
      <div class="table-scroll"><table class="md-table"><thead><tr><th>Capability</th><th>Answers with</th></tr></thead><tbody>
        <tr><td><code>generate-executive-financial-report</code></td><td>A report, kept as an artifact (<code>executive-financial-report.v1</code>)</td></tr>
        <tr><td><code>analyze-financial-position</code></td><td>Valuation, liquidity and leverage ratios</td></tr>
        <tr><td><code>score-financial-performance</code></td><td>A score and a grade</td></tr>
        <tr><td><code>normalize-financial-position</code></td><td>One company’s statements, normalized</td></tr></tbody></table></div>
      <p><strong>Market prices</strong> come from a separate capability, which answers with <code>equity-market-price-evidence.v1</code>.</p>
      <ul><li>Ask for a report by ticker: “Generate a financial performance report for MSFT”.</li><li>Ask for a price by symbol: “What’s NVDA market price today?”.</li></ul>
    </div></div>${receipts([rcRun('9e47b0c2-61d8-4f3a-a5e2-0c7d9b14f863'), rc('file', 'Output', 'objective-pursuit.v1')])}`)));

  S.mismatch = () => convScreen('nvda2', 'What’s NVDA market price now?', marker('wb-sample', 'flask', 'A later, invented answer with no price') + turn(userMsg('What’s NVDA market price now?', '6:02 PM') + netMsg('6:02 PM', runCard('c7d2e910-4b3f-4a86-b0d5-2e9f61a8c047', '19s') + outcomeCard({ doc: NVDA_LATER, view: EQUITY_R2, text: JSON.stringify(NVDA_LATER), viewHref: 'mismatch', dataHref: 'mismatch' }))), { scrollTo: '.wb-oc' });

  /* ------------------------------------------------------ the Views tab */
  const netHead = (tab) => `<div class="wb-page-head"><div><p class="wb-kicker">${ic('network', 'wb-i-xs')}OV3</p><h1>OV3 network</h1><p class="wb-lede">The SideFX estate’s objective entry, the capabilities it can call, and how their answers are shown here.</p></div></div>
    <nav class="wb-ptabs" role="tablist" aria-label="OV3 network"><a class="wb-tab" role="tab" aria-selected="false" href="#views">${ic('network', 'wb-i-sm')}Overview</a><a class="wb-tab" role="tab" aria-selected="false" href="#views">${ic('cube', 'wb-i-sm')}Providers</a><a class="wb-tab" role="tab" aria-selected="${tab === 'views'}" href="#views">${ic('blocks', 'wb-i-sm')}Views <small>2</small></a><a class="wb-tab" role="tab" aria-selected="${tab === 'prims'}" href="#primitives">${ic('layers', 'wb-i-sm')}Primitives <small>13</small></a></nav>`;
  S.views = () => ({
    where: 'network', route: 'network', current: null, top: pageTitle('network', 'OV3 network'),
    body: `<div class="wb-page">${netHead('views')}
      <div class="wb-vsum"><div><b>2</b><span>Views published</span></div><div><b>1</b><span>Draft open</span></div><div><b>2</b><span>Outcomes seen without a view</span></div><div><b>13</b><span>Primitives (inventory v1)</span></div></div>
      <div class="wb-vt" role="table" aria-label="Outcome views">
        <div class="wb-vt-row wb-vt-h" role="row"><span>Outcome contract</span><span>View</span><span>State</span><span>Blocks</span><span>In your runs</span><span></span></div>
        <div class="wb-vt-row" role="row"><div class="wb-vt-c"><span class="wb-ico">${ic('figure', 'wb-i-sm')}</span><div><code>equity-market-price-evidence.v1</code><small>Last seen today, 07:19 AM</small></div></div><div><b>Equity price</b><div class="wb-vt-w">You · today, 7:41 AM</div></div><div><span class="wb-vpill is-pub">${ic('check', 'wb-i-xs')}r2</span> <span class="wb-vpill is-draft">Draft r3</span></div><span class="wb-vt-n">4</span><span class="wb-vt-n">3</span><div class="wb-vt-a"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#editor">${ic('pencil', 'wb-i-sm')}Edit</a></div></div>
        <div class="wb-vt-row" role="row"><div class="wb-vt-c"><span class="wb-ico">${ic('file', 'wb-i-sm')}</span><div><code>executive-financial-report.v1</code><small>Last seen today, 07:49 AM</small></div></div><div><b>Executive financial report</b><div class="wb-vt-w">You · today, 7:52 AM</div></div><div><span class="wb-vpill is-pub">${ic('check', 'wb-i-xs')}r1</span></div><span class="wb-vt-n">7</span><span class="wb-vt-n">2</span><div class="wb-vt-a"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#report">${ic('pencil', 'wb-i-sm')}Edit</a></div></div>
        <div class="wb-vt-row is-none" role="row"><div class="wb-vt-c"><span class="wb-ico">${ic('nest', 'wb-i-sm')}</span><div><code>artifact-delivery-…</code><small>Inside each report’s delivery</small></div></div><div class="wb-vt-w">Shown generically</div><div><span class="wb-vpill is-none">No view</span></div><span class="wb-vt-n">—</span><span class="wb-vt-n">2</span><div class="wb-vt-a"><a class="wb-btn wb-btn-accent wb-btn-sm" href="#editor">${ic('wand', 'wb-i-sm')}Design a view</a></div></div>
        <div class="wb-vt-row is-none" role="row"><div class="wb-vt-c"><span class="wb-ico">${ic('page', 'wb-i-sm')}</span><div><code>markdown-page-publication.v1</code><small>Last seen yesterday · sample</small></div></div><div class="wb-vt-w">Shown generically</div><div><span class="wb-vpill is-none">No view</span></div><span class="wb-vt-n">—</span><span class="wb-vt-n">1</span><div class="wb-vt-a"><a class="wb-btn wb-btn-accent wb-btn-sm" href="#editor">${ic('wand', 'wb-i-sm')}Design a view</a></div></div>
      </div>
      <div class="wb-section-h"><h2>From an answer to its view</h2><span class="wb-muted">No deploy at any step</span></div>
      <ol class="wb-howto"><li><b>See it generically</b>A new outcome is drawn from its own field names, with its exact data one tab away.</li><li><b>Design its view</b>Pick primitives and bind each to a field of the outcome by pointing at it.</li><li><b>Preview and check</b>The real renderer draws your draft against your own runs; the checks must pass.</li><li><b>Publish</b>Every card for that contract uses the new revision from the next page load.</li></ol>
      <div class="wb-section-h"><h2>What a view can and can’t do</h2></div>
      <ul class="wb-checks"><li class="is-ok">${ic('check-circle', 'wb-i-sm')}<span><b>It can</b>choose and order primitives, label them, bind any field by pointer, format values, map codes to words and tones, and show a note when a condition holds.</span></li><li class="is-warn">${ic('lock', 'wb-i-sm')}<span><b>It can’t</b>run code, carry HTML, CSS, scripts or links, read another person’s data, change the run’s own state, or hide a field without saying so.</span></li></ul>
    </div>`,
  });

  /* ------------------------------------------------------------ the editor */
  function editor(overlay) {
    const blockItem = (icon, name, sum, cur) => `<li class="wb-ed-block"${cur ? ' aria-current="true"' : ''}>${ic('grip', 'wb-i-xs wb-grip')}<span class="wb-ico">${ic(icon, 'wb-i-sm')}</span><span><b>${name}</b><small>${esc(sum)}</small></span>${ic('chev-right', 'wb-i-xs')}</li>`;
    const tree = [['/disposition', 'bound', 0], ['/payload', 'grp', 0], ['/symbol', 'bound', 1], ['/region', 'bound', 1], ['/currency', 'bound', 1], ['/observedPrice', 'bound', 1], ['/observedMarketTime', 'bound', 1], ['/marketState', 'bound sel', 1], ['/exchange', 'bound', 1], ['/sourceAttribution', 'bound', 1], ['/providerTestimony', 'grp', 0], ['/bindingId', 'bound', 1], ['/providerId', 'bound', 1], ['/nativeShape', 'bound', 1]];
    const card = outcomeCard({ doc: NVDA, view: EQUITY_R3, text: NVDA_TEXT, editor: false, viewHref: 'editor', dataHref: 'editor' });
    return {
      where: 'network', route: 'editor', current: null, sideClosed: true,
      top: crumb('#views', 'network', 'OV3 network') + crumb('#views', 'blocks', 'Views') + pageTitle('figure', 'Equity price'),
      body: `<div class="wb-ed-wrap">
        <div class="wb-ed-bar"><h1>Equity price <span class="wb-vpill is-draft">Draft r3</span></h1><code>equity-market-price-evidence.v1</code><span class="wb-ed-saved">Saved a moment ago · based on r2</span><span class="wb-grow"></span>
          <a class="wb-btn wb-btn-quiet wb-btn-sm" href="#views">${ic('history', 'wb-i-sm')}History</a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#editor">${ic('braces', 'wb-i-sm')}JSON</a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#editor">${ic('check', 'wb-i-sm')}Save draft</a><a class="wb-btn wb-btn-accent wb-btn-sm" href="#publish">${ic('publish', 'wb-i-sm')}Publish r3</a></div>
        <div class="wb-ed">
          <div class="wb-ed-pane"><p class="wb-ed-ph">${ic('blocks', 'wb-i-xs')}Blocks<span class="wb-grow"></span><span>5</span></p>
            <ol class="wb-ed-blocks">${blockItem('heading', 'Headline', '/payload/symbol · exchange · state')}${blockItem('figure', 'Figure', '/payload/observedPrice · USD')}${blockItem('info', 'Callout', 'when marketState in PRE, POST', true)}${blockItem('rows', 'Facts', '3 rows')}${blockItem('receipt', 'Evidence', '4 items')}</ol>
            <a class="wb-ed-add" href="#primitives">${ic('plus', 'wb-i-sm')}Add a block</a>
            <p class="wb-ed-ph">${ic('braces', 'wb-i-xs')}Fields in your sample<span class="wb-grow"></span><span>12 of 12 shown</span></p>
            <ol class="wb-tree">${tree.map(([p, st, d]) => `<li class="${st.split(' ').map((x) => (x === 'grp' ? 'is-grp' : x === 'sel' ? 'is-sel' : x === 'bound' ? 'is-bound' : '')).join(' ')}${d ? ' is-d1' : ''}"><span>${esc(p)}</span><span>${st.includes('grp') ? '' : 'shown'}</span></li>`).join('')}</ol>
          </div>
          <div class="wb-ed-pane wb-ed-prev"><div class="wb-ed-prevbar"><span class="wb-ed-sample">${ic('receipt', 'wb-i-xs')}Your run · today 07:19 AM <code>f3bcd6be</code>${ic('chev-down', 'wb-i-xs')}</span><span class="wb-muted">1 of 3 of your runs</span><span class="wb-grow"></span><span class="wb-seg"><span class="is-on">${ic('desktop', 'wb-i-xs')}Desktop</span><span>${ic('phone', 'wb-i-xs')}Phone</span></span></div>
            <div class="wb-ed-canvas">${card}</div></div>
          <div class="wb-ed-pane"><p class="wb-ed-ph">${ic('info', 'wb-i-xs')}Callout</p>
            <div class="wb-ed-form">
              <div class="wb-ed-f"><p>Show it when</p><div class="wb-ed-in is-ok">${ic('pointer', 'wb-i-xs')}<span class="wb-ptr">/payload/marketState</span><small>is one of</small></div><div class="wb-ed-in"><span class="wb-tc is-cau"><i></i>PRE</span><span class="wb-tc is-cau"><i></i>POST</span><span class="wb-grow"></span><small>+ add</small></div><p class="wb-ed-res">${ic('check', 'wb-i-xs')}Holds for this sample: <code>PRE</code></p></div>
              <div class="wb-ed-f"><p>Tone</p><div class="wb-ed-row"><div class="wb-ed-in is-ok"><span class="wb-tc is-cau"><i></i>Caution</span>${ic('chev-down', 'wb-i-xs')}</div></div></div>
              <div class="wb-ed-f"><p>Text</p><div class="wb-ed-in"><span>Outside regular hours. This is the last regular-session price, not a pre-market or after-hours quote.</span></div><p class="wb-muted">Plain text, up to 400 characters. No links or markup.</p></div>
            </div>
            <div class="wb-ed-sep"></div>
            <p class="wb-ed-ph">${ic('checklist', 'wb-i-xs')}Checks<span class="wb-grow"></span><span>5 pass · 1 note</span></p>
            <ul class="wb-checks">
              <li class="is-ok">${ic('check-circle', 'wb-i-sm')}<span><b>The view is valid</b>Against <code>workbench/outcome-view</code> v1.</span></li>
              <li class="is-ok">${ic('check-circle', 'wb-i-sm')}<span><b>Every required pointer resolves</b>In all 3 of your runs, with the declared type.</span></li>
              <li class="is-ok">${ic('check-circle', 'wb-i-sm')}<span><b>Every code seen has a label</b>PRE, NMS and the resolved disposition.</span></li>
              <li class="is-ok">${ic('check-circle', 'wb-i-sm')}<span><b>Nothing is dropped</b>12 of 12 fields shown, none omitted.</span></li>
              <li class="is-ok">${ic('check-circle', 'wb-i-sm')}<span><b>Text renders inert</b>Every label is escaped plain text.</span></li>
              <li class="is-warn">${ic('info', 'wb-i-sm')}<span><b>Codes not seen yet</b>REGULAR, POST and CLOSED have labels but no run has shown them. That’s fine when they’re expected.</span></li>
            </ul>
          </div>
        </div></div>`,
      overlay,
    };
  }
  S.editor = () => editor('');
  S.publish = () => editor(`<div class="wb-pub" role="dialog" aria-modal="true" aria-labelledby="gx-pub-h"><div class="wb-pub-dlg">
      <div class="wb-pub-h"><span class="wb-ico">${ic('publish', 'wb-i-sm')}</span><div><b id="gx-pub-h">Publish Equity price r3?</b><span>For <code>equity-market-price-evidence.v1</code>, replacing r2</span></div></div>
      <div class="wb-pub-b"><span class="wb-eyebrow">What changes</span><ul>
        <li>${ic('plus', 'wb-i-xs')}<span>A callout outside regular hours: “Outside regular hours. This is the last regular-session price…”</span></li>
        <li>${ic('plus', 'wb-i-xs')}<span>Two exchanges get names: NYQ (New York Stock Exchange) and NGM (Nasdaq Global Market).</span></li></ul>
        <span class="wb-eyebrow">What happens</span><ul>
        <li>${ic('refresh', 'wb-i-xs')}<span>Every card for this contract, for everyone, uses r3 from its next page load. <b>Nothing is deployed.</b></span></li>
        <li class="is-keep">${ic('lock', 'wb-i-xs')}<span>The outcomes and their digests don’t change, and the Data tab still shows each one exactly.</span></li>
        <li class="is-keep">${ic('history', 'wb-i-xs')}<span>r2 is kept and can be restored from History.</span></li></ul></div>
      <div class="wb-pub-a"><a class="wb-btn wb-btn-accent" href="#quote">${ic('publish', 'wb-i-sm')}Publish r3</a><a class="wb-btn wb-btn-quiet" href="#editor">Cancel</a><span>All 5 checks pass</span></div>
    </div></div>`);

  /* -------------------------------------------------------- the inventory */
  S.primitives = () => {
    const P = [
      ['headline', 'heading', 'The outcome’s name line: kicker, title, subtitle and a status.', ['title', 'subtitle', 'status'], { primitive: 'headline', title: { pointer: '/payload/symbol', as: 'text' }, subtitle: { pointer: '/payload/exchange', as: 'code', map: 'exchanges' }, status: { pointer: '/payload/marketState', as: 'code', map: 'marketStates' } }, NVDA, EQUITY_R2],
      ['figure', 'figure', 'One prominent value, with its label, caption and time.', ['value', 'time', 'caption'], EQUITY_R2.blocks[1], NVDA, EQUITY_R2],
      ['status', 'badge', 'A row of labeled states, each through its value map.', ['items'], REPORT_R1.blocks[1], MSFT, REPORT_R1],
      ['facts', 'rows', 'Label and value rows in any format.', ['rows'], EQUITY_R2.blocks[2], NVDA, EQUITY_R2],
      ['score', 'gauge', 'A score with its grade; a gauge only when the scale is declared.', ['value', 'grade', 'scale'], REPORT_R1.blocks[3], MSFT, REPORT_R1],
      ['callout', 'info', 'A note shown only while its condition holds.', ['when', 'tone', 'text'], REPORT_R1.blocks[2], MSFT, REPORT_R1],
      ['document', 'file', 'An artifact the outcome names; its bytes open in the reader, verified.', ['id', 'digest', 'mediaType', 'bytes', 'name'], REPORT_R1.blocks[4], KSTD, REPORT_R1, { docReadable: true }],
      ['evidence', 'receipt', 'Where the outcome came from: sources, providers, bindings.', ['items'], EQUITY_R2.blocks[3], NVDA, EQUITY_R2],
      ['table', 'statement', 'An array of objects as rows, up to the row bound.', ['rows', 'columns'], null],
      ['list', 'list', 'An array of strings, as chips or bullets.', ['items'], null],
      ['markdown', 'pilcrow', 'A string field through the Markdown subset.', ['value'], null],
      ['section', 'layers', 'A titled group of blocks, one level deep.', ['label', 'blocks'], null],
      ['nested', 'nest', 'An object that names its own contract, drawn with that contract’s view.', ['pointer'], REPORT_R1.blocks[6], MSFT, REPORT_R1],
    ];
    const staticDemo = {
      table: '<div class="wb-pr-table"><table><thead><tr><th>Input</th><th>Period</th><th class="wb-n">Value ($M)</th></tr></thead><tbody><tr><td>Revenue</td><td>FY2025</td><td class="wb-n">4,820</td></tr><tr><td>Gross profit</td><td>FY2025</td><td class="wb-n">2,950</td></tr></tbody></table></div>',
      list: '<div class="wb-pr-list"><span>sidefx:capabilities</span><span>sidefx:estate</span><span>sidefx:reporting</span></div>',
      markdown: '<div class="wb-md"><p>Revenue rose <strong>11.4%</strong> while the gross margin widened, so pricing held as volume grew.</p></div>',
      section: '<div class="wb-pr-sec"><h4>Kept</h4><dl class="wb-pr-facts"><div><dt>Action</dt><dd><span class="wb-tc is-neu"><i></i>Minted</span></dd></div><div><dt>Owner</dt><dd>You</dd></div></dl></div>',
    };
    return {
      where: 'network', route: 'network', current: null, top: pageTitle('network', 'OV3 network'),
      body: `<div class="wb-page">${netHead('prims')}
        <div class="wb-section-h"><h2>The primitive inventory, v1</h2><span class="wb-muted">A view composes only these</span></div>
        <p class="wb-h-sub wb-muted">Each primitive has a closed props contract. A new view is data; a new primitive is code and a contract, reviewed. The samples below are drawn by the same resolver from the views’ own declarations.</p>
        <div class="wb-prims">${P.map(([name, icon, text, binds, decl, doc, view, opts]) => {
          let demo = staticDemo[name] || '';
          if (decl) { try { demo = block(decl, doc, view, opts || {}).html; } catch (e) { demo = ''; } }
          return `<article class="wb-prim"><div class="wb-prim-h"><span class="wb-ico">${ic(icon, 'wb-i-sm')}</span><b>${name}</b><span>v1</span></div><p>${esc(text)}</p><div class="wb-prim-binds">${binds.map((x) => `<span>${x}</span>`).join('')}</div><div class="wb-prim-demo">${demo}</div></article>`;
        }).join('')}</div>
      </div>`,
    };
  };

  /* ============================================================== router */
  const ORDER = [
    ['The answer', [['before', 'Today: printed as text'], ['generic', 'No view yet: the generic view'], ['quote', 'With its view'], ['data', 'The Data tab'], ['report', 'A report, with its view'], ['reader', 'The report, read'], ['markdown', 'A prose reply'], ['mismatch', 'A mismatch, named']]],
    ['Managing views', [['views', 'The Views tab'], ['editor', 'The view editor'], ['publish', 'Publish'], ['primitives', 'The primitive inventory']]],
  ];
  function parse() {
    const parts = decodeURIComponent(location.hash.replace(/^#/, '')).split('+');
    return { name: S[parts[0]] ? parts[0] : 'quote', still: parts.includes('still'), embed: parts.includes('embed') };
  }
  function protoPanel(name) {
    let n = 0;
    return `<details class="gx-proto"><summary>${ic('flask', 'wb-i-xs')}Screens</summary><div class="gx-proto-list">${ORDER.map(([g, list]) => `<p>${g}</p>${list.map(([k, t]) => `<a href="#${k}"${k === name ? ' aria-current="true"' : ''}><span>${++n}</span>${t}</a>`).join('')}`).join('')}</div></details>`;
  }
  function render() {
    const { name, still, embed } = parse();
    const s = S[name]();
    document.body.classList.toggle('gx-still', still);
    document.getElementById('main').innerHTML = shell(s) + (embed ? '' : protoPanel(name));
    document.title = `${name.replace(/-/g, ' ')} · Outcome views prototype`;
    split.then((m) => m?.resizable(document.body, PANELS, { key: 'outcome-views.panels', words: SPLIT_WORDS }));
    const view = document.getElementById('wb-view');
    view.scrollTop = 0;
    if (s.scrollTo) {
      const el = view.querySelector(s.scrollTo);
      if (el) requestAnimationFrame(() => { view.scrollTop = Math.max(0, el.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop - 90); });
    }
  }

  // No frozen panels: circuit maintenance's shared splitter, over PANELS.
  const split = import('../../circuit-maintenance/js/splitter.js').catch(() => null);
  /* ========================================================= interactions */
  document.body.insertAdjacentHTML('afterbegin', ART.sprite);
  window.addEventListener('hashchange', render);
  document.addEventListener('click', (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    const copy = t.closest('[data-copy]');
    if (copy) {
      e.preventDefault();
      const done = () => { copy.classList.add('is-copied'); setTimeout(() => copy.classList.remove('is-copied'), 1400); };
      try { navigator.clipboard.writeText(copy.dataset.copy).then(done, done); } catch (_) { done(); }
      return;
    }
    if (t.closest('[data-gx-side]')) { document.getElementById('wb-app').classList.toggle('wb-side-closed'); return; }
    if (t.closest('[data-gx-drawer]')) { document.getElementById('wb-app').classList.add('wb-drawer-open'); return; }
    if (t.closest('[data-gx-drawer-close]')) { document.getElementById('wb-app').classList.remove('wb-drawer-open'); return; }
    if (t.closest('a[href="#"]')) e.preventDefault();
  });
  document.addEventListener('submit', (e) => e.preventDefault());
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.querySelector('.wb-reader')) location.hash = 'report';
    if (e.key === 'Escape') document.getElementById('wb-app')?.classList.remove('wb-drawer-open');
  });
  render();
})();
