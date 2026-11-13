// Runs: what happened (designs/incident-operations, screens 23 to 29, and the variants run-timing and run-data).
// The owner asked on 2026-11-12: "We want screens to be able to inspect incomplete evidence runs as well and trouble
// shoot what happened. Failures must be inspectable." A run has three facets kept apart, like an incident's three
// states: the RUN (the run store's state and exit code), the OUTCOME (what the capability answered) and the EVIDENCE
// (capture, trace, events, payloads). "Completed" is the run store's word for a process that ended; it never reads as
// success. The workbench diagnoses nothing: it shows codes, counts, order, times and gaps, words from the outcome's view,
// and says plainly what the evidence cannot tell. Every number is computed from IO_DATA.RUNS at render time. Opening a
// run reads it; nothing here admits anything, and nothing is retried on its own.
//
// Routes: #runs (the OV3 network's Runs tab; filters as flags: +not-fulfilled +failed +evidence-incomplete +running);
// the real OV3 run's tabs #run #run-turns #run-evidence #run-timing #run-data (#run+continue opens the approval card,
// #run+ask the composer); the other runs' pages carry their tab as a flag: #run-failed+evidence, #run-incomplete+timing,
// #act-run+data and so on.
(() => {
  'use strict';
  const IO = window.IO;
  if (!IO || typeof IO.screen !== 'function') return;
  const esc = IO.esc;
  const ic = IO.ic;
  const D = () => IO.data();
  const RUNS = () => D().RUNS || {};

  /* ============================================================== frame knowledge */
  // The SideFX API's run reads (src/policy/sfx-api.json at 82bb358): every fact names the read that answered it.
  const READS = {
    readRun: 'GET /runs/{runId}', readRunOutput: 'GET /runs/{runId}/output', readRunEvents: 'GET /runs/{runId}/events',
    streamRunEvents: 'GET /runs/{runId}/events/stream', readRetainedRun: 'GET /retained-runs/{runId}',
  };
  // A run id, as the policy's path parameter states it.
  const RUN_ID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
  // The account keeps a diagnostic's text trimmed at either end and at most this many characters (the reduction, RN2).
  const TEXT_BOUND = 600;
  // The SHA-256 of zero bytes, in hex and in base64: a digest equal to it names no bytes at all.
  const EMPTY_SHA256 = ['e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', '47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='];
  // STOPGAP, reported: records.js has no member for what the run store's own row answered about a run's flight
  // recording. The owner queried run 82edb03d's row on 2026-11-12: flight_recording_id was null. Keyed by run id and
  // shaped like a run account's member, so it can move into RUNS.ov3 as it is.
  const RUN_STORE_ROWS = {
    '82edb03d-1f36-41c2-aa2b-80e132a90051': { column: 'flight_recording_id', flightRecordingId: null, readOn: '2026-11-12', how: 'The owner’s own query of the run store' },
  };
  // Each run's page. The real OV3 run has a route per tab; the other runs carry their tab as a flag.
  const PAGE_OF = { ov3: 'run', plan: 'run-failed', incomplete: 'run-incomplete', act: 'act-run' };
  const TABS = ['summary', 'turns', 'evidence', 'timing', 'data'];
  const OV3_HREFS = { summary: 'run', turns: 'run-turns', evidence: 'run-evidence', timing: 'run-timing', data: 'run-data' };
  const hrefsOf = (key) => (key === 'run' ? OV3_HREFS : Object.fromEntries(TABS.map((t) => [t, t === 'summary' ? key : `${key}+${t}`])));
  const tabOf = (flags) => TABS.find((t) => flags && flags.has(t)) || 'summary';
  const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const word = (n) => WORDS[n] || String(n);

  /* ===================================================================== helpers */
  const num = (n) => (n == null || !Number.isFinite(Number(n)) ? '' : Number(n).toLocaleString('en-US'));
  const muted = (t) => `<span class="wb-muted">${esc(t)}</span>`;
  /** Seconds as the live workbench writes them ("8.9s", "1m 18s"), and below a tenth of a second in ms ("4 ms"). */
  const secs = (s) => { const n = Number(s); if (s == null || s === '' || !Number.isFinite(n)) return ''; return n > 0 && n < 0.1 ? `${Math.round(n * 1000)} ms` : IO.dur(n); };
  const sinceIso = (a, b) => (Date.parse(b) - Date.parse(a)) / 1000;
  /** A time in ET with its milliseconds ("3:10:12.014 PM ET"), the exact ISO string in title. */
  const whenMs = (iso) => {
    if (!iso) return '';
    const m = /\.(\d+)/.exec(String(iso));
    const ms = (m ? m[1] : '0').slice(0, 3).padEnd(3, '0');
    const text = IO.whenText(iso, { seconds: true });
    return `<time datetime="${esc(iso)}" title="${esc(iso)}">${esc(/^0+$/.test(ms) ? text : text.replace(/(:\d{2})( [AP]M)/, `$1.${ms}$2`))}</time>`;
  };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dateText = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}, ${d.slice(0, 4)}` : String(d || ''));
  const andList = (arr) => { const a = arr.map(String); return a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`; };
  /** [1, 2, 3, 5] → "1 to 3 and 5". */
  function ranges(nums) {
    const out = []; let s = null; let p = null;
    for (const n of nums) { if (s == null) { s = n; p = n; } else if (n === p + 1) p = n; else { out.push(s === p ? `${s}` : `${s} to ${p}`); s = n; p = n; } }
    if (s != null) out.push(s === p ? `${s}` : `${s} to ${p}`);
    return andList(out);
  }
  const facts = (rows) => { const list = (rows || []).filter(Boolean); return list.length ? `<dl class="wb-rn-dl">${list.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''; };
  const tile = (n, label, title) => `<div${title ? ` title="${esc(title)}"` : ''}><b>${esc(n)}</b><span>${esc(label)}</span></div>`;
  const sec = (title, body, o = {}) => `<section class="wb-rn-sec${o.cls ? ` ${o.cls}` : ''}" aria-label="${esc(title)}"><div class="wb-rn-h"><h2>${o.icon ? ic(o.icon, 'wb-i-sm') : ''}<span>${esc(title)}</span></h2>${o.sub ? `<p>${o.sub}</p>` : ''}</div>${body}</section>`;
  const readChip = (name) => `<span class="wb-rn-read" title="${esc(READS[name] || '')}">${ic('database', 'wb-i-xs')}<code>${esc(name)}</code></span>`;
  const reads = (names) => (names && names.length ? `<p class="wb-rn-reads"><span>Answered by</span>${names.map(readChip).join('')}</p>` : '');
  /** A code no published view labels here (run store, evidence, an outcome without a view): shown as itself. */
  const rawCode = (c) => (c == null ? muted('None') : `<span class="wb-out-chip wb-out-neutral wb-code-raw" title="No published view labels this code here, so it shows as itself"><i aria-hidden="true"></i><code>${esc(c)}</code></span>`);
  const storeCode = (c) => `<code class="wb-rn-code">${esc(c == null ? 'unknown' : c)}</code>`;
  const keptMark = (text) => `<span class="wb-rn-mk wb-rn-mk-kept">${ic('ledger', 'wb-i-xs')}${esc(text || 'Kept')}</span>`;
  const partialMark = (text) => `<span class="wb-rn-mk wb-rn-mk-partial">${ic('gap', 'wb-i-xs')}${esc(text || 'Partial')}</span>`;
  const notKept = (text) => `<span class="wb-rn-nokeep">${ic('gap', 'wb-i-xs')}${esc(text || 'Not kept')}</span>`;
  /** The ledger's states: the 6.4 vocabulary plus "kept" and "partial". */
  const mark = (state, text) => (state === 'kept' ? keptMark(text) : state === 'partial' ? partialMark(text) : IO.stateMark(state, text));
  const idChip = (value, label) => `<span class="wb-rn-inl"><code title="${esc(label)}">${esc(value)}</code>${IO.copyBtn(value, label)}</span>`;
  const btn = (href, icon, label) => `<a class="wb-btn wb-btn-ghost wb-btn-sm" href="#${esc(href)}">${ic(icon, 'wb-i-sm')}${esc(label)}</a>`;

  /* ======================================================== runs, views, codes */
  const accounts = () => Object.entries(RUNS()).filter(([k, x]) => k !== 'list' && x && typeof x === 'object' && !Array.isArray(x) && x.runId);
  const accountOf = (runId) => { const e = accounts().find(([, a]) => a.runId === runId); return e ? e[1] : null; };
  const pageOf = (account) => { const e = accounts().find(([, a]) => a === account); return e ? PAGE_OF[e[0]] || null : null; };
  const rowOf = (runId) => (RUNS().list || []).find((r) => r.runId === runId) || null;
  const outcomeOf = (run) => (run && run.outcome && typeof run.outcome === 'object' ? run.outcome : null);
  const contractOf = (run) => { const o = outcomeOf(run); return (o && o.contractId) || null; };
  const viewOf = (run) => (contractOf(run) ? IO.view(contractOf(run)) : null);
  /** The map a view uses for a pointer (any block's binding, or its outcomeStatus). */
  function mapFor(v, pointer) {
    let found = null;
    const visit = (x) => {
      if (found || !x || typeof x !== 'object') return;
      if (Array.isArray(x)) { x.forEach(visit); return; }
      if (x.pointer === pointer && typeof x.map === 'string') { found = x.map; return; }
      Object.values(x).forEach(visit);
    };
    if (v) visit(v.blocks);
    if (!found && v && v.outcomeStatus && v.outcomeStatus.pointer === pointer) found = v.outcomeStatus.map;
    return found;
  }
  /** A member of the outcome through its view's map, when the view binds it; else as itself. */
  const outCode = (run, pointer, value) => { const m = mapFor(viewOf(run), pointer); return m ? IO.code(value, contractOf(run), m) : rawCode(value); };
  /** One kind of block of the outcome's view, drawn by the resolver (the view's own words), or ''. */
  function viewPart(run, primitive) {
    const v = viewOf(run);
    if (!v || !Array.isArray(v.blocks)) return '';
    const blocks = v.blocks.filter((b) => b.primitive === primitive);
    if (!blocks.length) return '';
    const r = IO.renderView({ ...v, blocks }, outcomeOf(run), { also: false });
    return r.ok ? r.html : '';
  }
  const turnsOf = (run) => (Array.isArray(run && run.turns) ? run.turns : []);
  const consulted = (t) => t && t.model != null;
  /** The map the outcome's view labels a turn's decision with (its timeline's binding of /detail). */
  const detailMap = (run) => mapFor(viewOf(run), '/detail') || 'details';
  const decision = (run, codeValue) => IO.code(codeValue, contractOf(run), detailMap(run));
  const decisionLabel = (run, codeValue) => IO.codeInfo(codeValue, contractOf(run), detailMap(run)).label;
  /** The estate record a run produced (a record whose `run` is this run), e.g. an incident's act. */
  const recordOfRun = (run) => Object.values(D().R || {}).find((x) => x && !Array.isArray(x) && x.contractId && x.run === run.runId) || null;
  /** Which units' payloads are kept: turns, or cells. */
  function coverage(run) {
    const unit = Array.isArray(run.turns) ? 'turn' : Array.isArray(run.cells) ? 'cell' : null;
    const units = unit === 'turn' ? run.turns.map((t) => ({ n: t.turn, kept: !!t.payloadKept })) : unit === 'cell' ? run.cells.map((c, i) => ({ n: i + 1, kept: !!c.payloadKept })) : [];
    const kept = units.filter((u) => u.kept);
    return { unit, units, kept, state: !units.length ? null : kept.length === units.length ? 'kept' : kept.length ? 'partial' : 'none' };
  }
  /** Run-length rows of a code sequence: [{code, n, first, last}]. */
  function rle(codes) {
    const rows = [];
    codes.forEach((c, i) => { const r = rows[rows.length - 1]; if (r && r.code === c) { r.n += 1; r.last = i; } else rows.push({ code: c, n: 1, first: i, last: i }); });
    return rows;
  }
  /**
   * The longest stretch where the same rows (two or more) repeat at least twice, matched by code only; whether each
   * repeat had the same counts; and the rows that begin the same period again after it. No meaning is attached: it is a
   * pattern over codes, not a cause.
   */
  function repetition(rows) {
    let best = null;
    for (let p = 2; p <= Math.floor(rows.length / 2); p += 1) {
      for (let s = 0; s + 2 * p <= rows.length; s += 1) {
        let reps = 1;
        while (s + (reps + 1) * p <= rows.length && rows.slice(s + reps * p, s + (reps + 1) * p).every((r, i) => r.code === rows[s + i].code)) reps += 1;
        if (reps >= 2 && (!best || reps * p > best.reps * best.p)) best = { s, p, reps };
      }
    }
    if (!best) return null;
    const unit = rows.slice(best.s, best.s + best.p);
    const end = best.s + best.reps * best.p;
    let tail = 0;
    while (end + tail < rows.length && tail < best.p && rows[end + tail].code === unit[tail].code) tail += 1;
    const sameCounts = Array.from({ length: best.reps }, (_, k) => rows.slice(best.s + k * best.p, best.s + (k + 1) * best.p)).every((g) => g.every((r, i) => r.n === unit[i].n));
    return { ...best, unit, from: rows[best.s], to: rows[end - 1], tail: rows.slice(end, end + tail), after: rows.slice(end + tail), sameCounts };
  }

  /* ============================================================ the three facets */
  /** Each facet in detail, with the read that answered it. */
  function facetsDetail(run) {
    const ret = run.retained || {};
    const ev = run.events || {};
    const out = outcomeOf(run);
    const v = viewOf(run);
    const cov = coverage(run);
    const store = facts([
      ['State', storeCode(run.state)],
      ['Exit code', run.exitCode != null ? storeCode(run.exitCode) : muted('None: no end is recorded')],
      run.endedAt ? ['Took', `${esc(IO.between(run.admittedAt, run.endedAt))} <span class="wb-muted">from admission to its end</span>`] : null,
      !run.endedAt && run.readAt ? ['Running for', `${esc(IO.between(run.runStoreSince || run.startedAt || run.admittedAt, run.readAt))} <span class="wb-muted">as read</span>`] : null,
    ]);
    let outHtml;
    if (out) {
      const status = viewPart(run, 'status');
      const r = v && v.outcomeStatus ? IO.resolve(out, v.outcomeStatus.pointer) : { ok: false };
      outHtml = status || (r.ok ? IO.code(r.value, out.contractId, v.outcomeStatus.map) : rawCode(out.status));
      outHtml += `<p class="wb-rn-fd-c">${ic('file', 'wb-i-xs')}<code>${esc(out.contractId || 'No contract named')}</code></p>`;
    } else if (run.flight) {
      const act = recordOfRun(run);
      const av = act ? IO.view(act.contractId) : null;
      const vc = (c, ptr) => { const m = mapFor(av, ptr); return m ? IO.code(c, act.contractId, m) : rawCode(c); };
      outHtml = facts([['Verdict', vc(run.flight.verdict, '/flight/verdict')], ['Closure', vc(run.flight.closure, '/flight/closure')]]) + `<p class="wb-rn-fd-c">${ic('route', 'wb-i-xs')}<span>The flight’s own verdicts</span></p>`;
    } else outHtml = IO.absence('none', { compact: true, title: run.endedAt ? 'No outcome' : 'No outcome yet' });
    const evidence = facts([
      ['Capture', ret.captureStatus ? storeCode(ret.captureStatus) : muted('Not reported')],
      ['Trace', ret.traceComplete === true ? 'Complete' : ret.traceComplete === false ? 'Not complete' : muted('Not reported')],
      ['Events', ev.count ? `${num(ev.count)}${ev.gaps === 0 ? ', contiguous' : ev.gaps ? `, ${num(ev.gaps)} gaps` : ''}${ev.dropped === 0 ? ', none dropped' : ev.dropped ? `, ${num(ev.dropped)} dropped` : ''}` : `${num(ev.count || 0)} <span class="wb-muted">so far</span>`],
      cov.units.length ? ['Payloads', cov.state === 'kept' ? `Every ${cov.unit}’s` : cov.state === 'partial' ? `${partialMark('Partial')} <span>${esc(cov.unit === 'turn' ? 'turns' : 'cells')} ${esc(ranges(cov.kept.map((u) => u.n)))} only, of ${num(cov.units.length)}</span>` : 'None kept'] : null,
    ]);
    const col = (key, icon, title, body, names) => `<div class="wb-rn-fd" data-facet="${key}"><p class="wb-rn-fd-k">${ic(icon, 'wb-i-xs')}${esc(title)}</p>${body}${reads(names)}</div>`;
    return `<div class="wb-rn-fac3" role="group" aria-label="The run store’s state, the outcome and the evidence, kept apart">
        ${col('store', 'database', 'Run store', store, ['readRun'])}
        ${col('outcome', 'contract', 'Outcome', outHtml, out ? ['readRunOutput'] : [])}
        ${col('evidence', 'ledger', 'Evidence', evidence, ['readRetainedRun', 'readRunEvents'])}
      </div>${run.state === 'completed' ? `<p class="wb-rn-note">${ic('info', 'wb-i-xs')}<span>Completed is the run store’s word for a process that ended. It says nothing about the objective: that is the outcome’s to say.</span></p>` : ''}`;
  }

  /* ============================================================== the run pages */
  /** The real OV3 run's summary (any run that answers turns): where it stopped, facets, counts, repeats, gaps, acts. */
  function summaryTurns(run, key) {
    const out = outcomeOf(run) || {};
    const turns = turnsOf(run);
    const last = turns[turns.length - 1];
    const cont = out.continuation || null;
    const totalTurns = out.turnCount != null ? out.turnCount : turns.length;
    const hrefs = hrefsOf(key);

    // Where it stopped.
    const stop = last ? `<div class="wb-rn-stop">
        <span class="wb-rn-stop-ico" aria-hidden="true">${ic('stop', 'wb-i-sm')}</span>
        <div class="wb-rn-stop-main">
          <p class="wb-rn-stop-t"><b>Turn ${esc(last.turn)} of ${esc(totalTurns)}</b>${decision(run, last.detail)}</p>
          <p class="wb-rn-stop-m">${whenMs(last.at)} · ${esc(secs(last.sinceAdmission))} after admission${run.endedAt ? ` · the run store recorded its end at ${whenMs(run.endedAt)}, exit code ${esc(run.exitCode)}` : ''}</p>
          ${cont ? `<p class="wb-rn-stop-m">${cont.reason && cont.reason !== last.detail ? `Its continuation is kept: ${decision(run, cont.reason)}. ` : 'Its continuation is kept. '}<span class="wb-rn-q">“${esc(cont.nextObligation || '')}”</span></p>` : ''}
        </div></div>` : IO.absence('none', { title: 'No turn is in the account' });

    // What it did, counted.
    const byCode = new Map();
    turns.forEach((t) => byCode.set(t.detail, (byCode.get(t.detail) || 0) + 1));
    const models = turns.filter(consulted);
    const calls = Array.isArray(out.calls) ? out.calls.length : null;
    const counted = `<div class="wb-counts">${tile(num(turns.length), 'turns')}${calls != null ? tile(num(calls), calls === 1 ? 'capability call' : 'capability calls') : ''}${tile(num(models.length), models.length === 1 ? 'model consultation' : 'model consultations')}</div>
      <p class="wb-rn-sub">Each decision, counted by its code</p>
      <div class="wb-counts wb-rn-bycode">${[...byCode].map(([c, n]) => tile(num(n), decisionLabel(run, c), c)).join('')}</div>`;

    // In order, repeats counted: the pattern over codes, then the outcome through its view (its timeline groups repeats).
    const rows = rle(turns.map((t) => t.detail));
    const rep = repetition(rows);
    const turnAt = (i) => turns[i] && turns[i].turn;
    const unitText = (u) => u.map((r) => `${decision(run, r.code)}${r.n > 1 ? `<span class="wb-rn-x">× ${num(r.n)}</span>` : ''}`).join('<span class="wb-rn-then">then</span>');
    const repeat = rep ? `<div class="wb-rn-repeat">
        <span class="wb-rn-repeat-ico" aria-hidden="true">${ic('loop', 'wb-i-sm')}</span>
        <div class="wb-rn-repeat-main">
          <p><b>The same ${esc(word(rep.p))} steps repeat ${esc(word(rep.reps))} times</b>, from turn ${esc(turnAt(rep.from.first))} to turn ${esc(turnAt(rep.to.last))}${rep.sameCounts ? ', the same way each time' : ''}:</p>
          <p class="wb-rn-seq">${unitText(rep.unit)}</p>
          ${rep.tail.length ? `<p>Then ${rep.tail.length === 1 ? 'the first of them' : `the first ${esc(word(rep.tail.length))} of them`} again (turns ${esc(turnAt(rep.tail[0].first))} to ${esc(turnAt(rep.tail[rep.tail.length - 1].last))})${rep.after.length ? `, and ${rep.after.map((r) => `turn${r.n > 1 ? 's' : ''} ${esc(r.n > 1 ? `${turnAt(r.first)} to ${turnAt(r.last)}` : turnAt(r.first))}: ${decision(run, r.code)}`).join(', ')}` : ''}.</p>` : ''}
          <p class="wb-rn-fine">A pattern over the decisions’ codes, found by the workbench. It attaches no meaning and names no cause.</p>
        </div></div>` : '';
    const card = IO.recordCard({ doc: out, title: 'The outcome, as answered', viewHref: hrefs.summary, dataHref: hrefs.data, kept: run.readAt ? { by: run.readBy, at: run.readAt, digest: run.outputDigest } : undefined });

    // What the evidence cannot tell.
    const blind = turns.filter((t) => consulted(t) && !t.payloadKept);
    const keptTurns = turns.filter((t) => t.payloadKept).map((t) => t.turn);
    const blindLabels = [...new Set(blind.map((t) => decisionLabel(run, t.detail)))];
    const cant = [];
    if (blind.length) cant.push(`<li>${ic('gap', 'wb-i-sm')}<div><b>What the model was asked and answered at turns ${esc(andList(blind.map((t) => t.turn)))}.</b> Each decided ${blindLabels.map((l) => `“${esc(l)}”`).join(' or ')} after a model was consulted (${esc(andList(blind.map((t) => secs(t.modelSeconds))))}), and none of their payloads is kept: payloads are kept for turns ${esc(ranges(keptTurns))} only. So which capability it considered, and which argument it needed, is not in the retained evidence.</div></li>`);
    if (turns.length) cant.push(`<li>${ic('gap', 'wb-i-sm')}<div><b>Why each turn decided what it did.</b> The evidence keeps each turn’s decision code and times, not its reason. U24 asks the estate to keep each control turn’s reason.</div></li>`);
    const cantHtml = cant.length ? `<ul class="wb-rn-cant">${cant.join('')}</ul>` : IO.absence('none', { title: 'Nothing the account lacks', text: 'Every turn’s payloads are kept.' });

    // What was kept.
    const kept = `<div class="wb-rn-kept">
        ${typeof out.reply === 'string' ? `<div class="wb-rn-kept-i"><p class="wb-rn-fd-k">${ic('chat', 'wb-i-xs')}The reply, as answered</p><blockquote class="wb-rn-quote">${esc(out.reply)}</blockquote></div>` : ''}
        ${cont ? `<div class="wb-rn-kept-i"><p class="wb-rn-fd-k">${ic('resume', 'wb-i-xs')}The continuation <code>${esc(cont.contractId || '')}</code></p>${facts([cont.reason ? ['Reason', decision(run, cont.reason)] : null, cont.nextObligation ? ['Next obligation', esc(cont.nextObligation)] : null, cont.resumeInput && cont.resumeInput.conversationId ? ['Resume with', idChip(cont.resumeInput.conversationId, 'Conversation ID')] : null])}</div>` : ''}
      </div>`;

    // What you can do.
    const acts = [];
    if (cont && cont.resumeInput) acts.push(`<div class="wb-rn-act"><h3>${ic('resume', 'wb-i-sm')}Continue from where it stopped</h3><p>An act: OV3 is admitted again with the kept conversation, up to its segment budget (this run reached it at turn ${esc(last ? last.turn : totalTurns)}). It runs only when you approve its card, once, with your own session.</p><p class="wb-rn-waits">${ic('hourglass', 'wb-i-xs')}<span>Waits for U23 and RN3</span></p>${btn(`${hrefs.summary}+continue`, 'act', 'Review the act')}</div>`);
    if (out.objective || run.objective) acts.push(`<div class="wb-rn-act"><h3>${ic('compose', 'wb-i-sm')}Ask again with what it needed</h3><p>A new objective, in its conversation. The composer starts empty; what was asked is quoted beside it. Nothing is sent until you send it.</p>${btn(`${hrefs.summary}+ask`, 'chat', 'Open the composer')}</div>`);

    return [
      sec('Where it stopped', stop, { icon: 'stop' }),
      sec('The three facets, apart', facetsDetail(run), { icon: 'layers', sub: 'Each with the read that answered it' }),
      sec('What it did, counted', counted, { icon: 'calc', sub: 'Computed from the turns, by code' }),
      sec('In order, repeats counted', repeat + card, { icon: 'timeline' }),
      sec('What the evidence cannot tell', cantHtml, { icon: 'gap' }),
      sec('What was kept', kept, { icon: 'ledger' }),
      acts.length ? sec('What you can do', `<div class="wb-rn-acts">${acts.join('')}</div>`, { icon: 'act', sub: 'Opening this page ran nothing. Nothing is retried on its own.' }) : '',
    ].join('');
  }

  /** The approval card for continuing from a continuation (RN3), in a panel. */
  function continuePanel(run, key) {
    const out = outcomeOf(run) || {};
    const cont = out.continuation || {};
    const turns = turnsOf(run);
    const last = turns[turns.length - 1];
    const me = D().VIEWER || {};
    const conv = cont.resumeInput && cont.resumeInput.conversationId;
    const card = IO.approvalCard({
      state: 'ready', icon: 'resume', title: 'Continue from where it stopped',
      what: { text: cont.nextObligation || '', capability: (run.capability || {}).subject, payload: { resumeInput: cont.resumeInput || {} } },
      on: `The kept conversation ${conv || ''}${out.retention && out.retention.recordDisposition ? ` (its record ${out.retention.recordDisposition.toLowerCase()})` : ''}`,
      authority: 'Your own approval, once. OV3 is the workbench’s admitted entry; continuing is an act of its own',
      as: me.name || '',
      effect: `OV3 runs again from the kept conversation, up to its segment budget. This run reached it at turn ${last ? last.turn : ''}`,
      repeats: 'The continuation retains the original objective and prior effects, as answered. Nothing is retried on its own; another continuation is another approval',
      blocks: [{ h: 'Waits for', span2: true, html: `<p class="wb-plan-row">${ic('hourglass', 'wb-i-sm')}<span><b>U23</b>: OV3’s input accepts a continuation’s resume input. Today the admission sends the objective only.</span></p><p class="wb-plan-row">${ic('hourglass', 'wb-i-sm')}<span><b>RN3</b>: continuing from a continuation, as an act of the workbench.</span></p>` }],
      approveHref: key, cancelHref: key, approveLabel: 'Approve and continue',
    });
    return IO.panel({ icon: 'resume', title: 'Continue from where it stopped', sub: esc(`Run ${IO.short(run.runId, 8)}`), closeHref: key, body: card, foot: `${ic('shield', 'wb-i-xs')}<span>Approving admits one run with your own session. This card is the only way in.</span>` });
  }
  /** "Ask again": the composer, empty, with what was asked quoted. */
  function askDock(run) {
    const asked = String(run.objective || (outcomeOf(run) || {}).objective || '');
    const first = asked.split(/\r?\n/).find((x) => x.trim()) || '';
    return `<div class="wb-rn-askq"><p class="wb-rn-fd-k">${ic('chat', 'wb-i-xs')}What was asked, quoted for reference</p><blockquote class="wb-rn-quote">${esc(first)}</blockquote></div>${IO.composer({ placeholder: 'State the objective again, with what it needed…' })}${IO.dockNote(`Nothing is sent until you send it. A new objective is a new run; run ${IO.short(run.runId, 8)} stays as it is.`)}`;
  }

  /** Every member of a record whose text spans lines, verbatim, with the members beside it. */
  function verbatim(doc) {
    const found = [];
    const walk = (x, p) => {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) { x.forEach((y, i) => walk(y, `${p}/${i}`)); return; }
      const texts = Object.entries(x).filter(([, y]) => typeof y === 'string' && /\r?\n/.test(y));
      if (texts.length) found.push({ pointer: p || '/', obj: x, texts });
      Object.entries(x).forEach(([k, y]) => { if (y && typeof y === 'object') walk(y, `${p}/${k}`); });
    };
    walk(doc, '');
    return found;
  }
  /** Pointers of a record whose value is the digest of zero bytes. */
  function emptyDigests(doc) {
    const found = [];
    const walk = (x, p) => {
      if (typeof x === 'string') { if (EMPTY_SHA256.includes(x.replace(/^sha256:/, ''))) found.push(p); return; }
      if (x && typeof x === 'object') Object.entries(x).forEach(([k, y]) => walk(y, `${p}/${k}`));
    };
    walk(doc, '');
    return found;
  }

  /** A run that answers cells (the plan): facets, the outcome through its view, its texts verbatim, its cells. */
  function summaryCells(run, key) {
    const out = outcomeOf(run);
    const hrefs = hrefsOf(key);
    const lede = run.context ? `<p class="wb-rn-lede">${esc(run.context)}.${run.source && run.source !== 'workbench' ? ` Started outside the workbench (<code>${esc(run.source)}</code>), so the workbench holds no conversation for it; it was reached by its id.` : ''}</p>` : '';
    const found = out ? verbatim(out) : [];
    const longest = Math.max(0, ...found.flatMap((f) => f.texts.map(([, t]) => t.length)));
    const texts = found.map((f) => {
      const beside = Object.entries(f.obj).filter(([, y]) => y == null || typeof y !== 'object').filter(([, y]) => !(typeof y === 'string' && /\r?\n/.test(y)));
      return `<div class="wb-rn-verb"><p class="wb-rn-verb-h"><code>${esc(f.pointer)}</code>${beside.map(([k, y]) => `<span>${esc(k)} <code>${esc(y === null ? 'null' : y === '' ? '""' : String(y))}</code></span>`).join('')}</p>
        ${f.texts.map(([k, t]) => `<p class="wb-rn-verb-k"><code>${esc(k)}</code><span>${num(t.length)} characters, verbatim</span></p><pre class="wb-rn-pre" tabindex="0" aria-label="${esc(`${f.pointer}/${k}`)}, verbatim">${esc(t)}</pre>`).join('')}</div>`;
    }).join('');
    const empties = out ? emptyDigests(out) : [];
    const failure = found.length ? `${texts}
        <p class="wb-rn-note">${ic('info', 'wb-i-xs')}<span>Exactly as the account keeps each text: trimmed at either end, at most ${num(TEXT_BOUND)} characters. ${longest < TEXT_BOUND ? 'None reached that bound, so nothing was cut.' : 'At least one reached that bound and may be cut.'} Nothing is edited or explained.</span></p>
        ${empties.map((p) => `<p class="wb-rn-note">${ic('digest', 'wb-i-xs')}<span>The digest at <code>${esc(p)}</code> is the SHA-256 of zero bytes: it names no bytes at all.</span></p>`).join('')}` : IO.absence('none', { title: 'No text spans lines', text: 'The outcome carries no multi-line text to show verbatim.' });
    const cells = Array.isArray(run.cells) ? cellsTable(run) : '';
    return [
      lede,
      sec('The three facets, apart', facetsDetail(run), { icon: 'layers', sub: 'Each with the read that answered it' }),
      out ? sec('The outcome, as answered', IO.recordCard({ doc: out, title: 'The outcome', viewHref: hrefs.summary, dataHref: hrefs.data, kept: run.readAt ? { by: run.readBy, at: run.readAt, digest: run.outputDigest } : undefined }), { icon: 'contract', sub: 'Drawn by its published view' }) : '',
      sec('The failure, as answered', failure, { icon: 'alert', sub: 'Every text of the outcome that spans lines, unedited, with the members beside it' }),
      cells ? sec('Its cells, in order', cells, { icon: 'cube', sub: 'Each cell’s duration and variant, as the evidence holds them' }) : '',
      sec('What you can do here', IO.absence('not-declared', { title: 'No act is offered', text: 'No planning act is declared for the workbench, so this page runs nothing. The run stays as it was answered, and nothing is retried on its own.' }), { icon: 'act' }),
    ].join('');
  }
  const cellsTable = (run) => `<div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">Cell</th><th scope="col">Altitude</th><th scope="col" class="wb-n">Took</th><th scope="col">Variant</th><th scope="col">Payload</th></tr></thead><tbody>${run.cells.map((c) => `<tr><td><code>${esc(c.cell)}</code></td><td>${esc(c.altitude || '')}</td><td class="wb-n">${esc(secs(c.seconds))}</td><td>${rawCode(c.variant)}</td><td>${c.payloadKept ? keptMark() : notKept()}</td></tr>`).join('')}</tbody></table></div>`;

  /** A run whose end was never seen: what exists and since when, what is missing, where the reads disagree. */
  function summaryUnended(run, key) {
    const ret = run.retained || {};
    const ev = run.events || {};
    const st = run.stream || null;
    const seen = run.lastSeen || null;
    const since = run.runStoreSince || run.startedAt || run.admittedAt;
    const hero = IO.absence('uncertain', {
      title: 'Its end was never seen', text: 'The run store records no end, and there is no outcome. Nothing is retried on its own.', by: run.readBy, at: run.readAt,
      action: { href: key, label: 'Check now', icon: 'refresh' },
      html: `<p class="wb-rn-since">${ic('clock', 'wb-i-xs')}<span>The run store says ${storeCode(run.state)} since ${whenMs(since)}: ${esc(IO.between(since, run.readAt))} as read.</span></p>`,
    });
    const item = (o) => (o ? `<li><span class="wb-rn-ex-ico" aria-hidden="true">${ic(o.icon, 'wb-i-sm')}</span><div class="wb-rn-ex-main"><p>${o.what}</p>${o.when ? `<p class="wb-rn-ex-when">${o.when}</p>` : ''}${o.note ? `<p class="wb-rn-ex-note">${esc(o.note)}</p>` : ''}</div>${o.read ? readChip(o.read) : ''}</li>` : '');
    const exists = [
      { icon: 'database', what: `The run store’s row: ${storeCode(run.state)}`, when: `since ${whenMs(since)}`, read: 'readRun' },
      seen ? { icon: 'signal', what: `The last event the follower saw: cursor <code>${num(seen.cursor)}</code>, ${esc(seen.kind || 'an event')}${seen.step ? ` of <code>${esc(seen.step)}</code>` : ''}`, when: `${whenMs(seen.at)} · ${esc(secs(sinceIso(run.admittedAt, seen.at)))} after admission`, read: 'streamRunEvents' } : null,
      st ? { icon: 'stop', what: `The stream’s end, with the run store’s state ${storeCode(st.endState)}`, when: whenMs(st.endedAt), note: st.note, read: 'streamRunEvents' } : null,
      { icon: 'chat', what: `What was asked, in its conversation${run.conversation && run.conversation.title ? `: ${esc(run.conversation.title)}` : ''}`, when: `admitted ${whenMs(run.admittedAt)}` },
    ];
    const missing = [
      { icon: 'stop', what: 'The run’s end: no end time, no exit code', read: 'readRun' },
      { icon: 'contract', what: 'The output: none', note: 'A run answers its output once it has ended.', read: 'readRunOutput' },
      { icon: 'ledger', what: `The events: ${num(ev.count || 0)}${ev.chunks != null ? `, in ${num(ev.chunks)} chunks` : ''}`, note: ev.note, read: 'readRunEvents' },
      { icon: 'digest', what: `The capture: ${storeCode(ret.captureStatus)}, latest cursor <code>${num(ret.latestCursor)}</code>, trace ${ret.traceComplete ? 'complete' : 'not complete'}, ${ret.materialDigest ? 'its material digest kept' : 'no material digest'}`, read: 'readRetainedRun' },
    ];
    const dis = [];
    if (seen && ret.latestCursor != null && seen.cursor !== ret.latestCursor) dis.push([`The follower saw events up to cursor <code>${num(seen.cursor)}</code>`, `The retained run’s latest cursor is <code>${num(ret.latestCursor)}</code>`]);
    if (st && st.endState && st.endState !== run.state) dis.push([`The stream ended at ${whenMs(st.endedAt)} with the run store’s state ${storeCode(st.endState)}`, `The run store says ${storeCode(run.state)}, as read at ${whenMs(run.readAt)}`]);
    const quiet = seen && run.readAt ? `<p class="wb-rn-note">${ic('clock', 'wb-i-xs')}<span>No event seen for ${esc(IO.between(seen.at, run.readAt))}: from ${whenMs(seen.at)} to the read at ${whenMs(run.readAt)}.</span></p>` : '';
    const disHtml = dis.length ? `<ul class="wb-rn-vs">${dis.map(([a, b]) => `<li><p>${a}</p><span class="wb-rn-vs-sep" aria-hidden="true">${ic('reconcile', 'wb-i-xs')}</span><p>${b}</p></li>`).join('')}</ul>${quiet}<p class="wb-rn-fine">The workbench does not say why. It shows each read as it answered.</p>` : IO.absence('none', { title: 'The reads agree' });
    const change = `<div class="wb-rn-change"><p><b>The run store recording an end.</b> Then the run’s evidence is read once and kept, with whose read it was and when (RN2).</p><p>Until then nothing here is kept. Check now reads the run, the retained run and the events once, with your own session; it admits nothing.</p>${btn(key, 'refresh', 'Check now')}</div>`;
    return [
      hero,
      sec('What exists, and since when', `<ul class="wb-rn-ex">${exists.map(item).join('')}</ul>`, { icon: 'eye' }),
      sec('What is missing', `<ul class="wb-rn-ex wb-rn-ex-miss">${missing.map(item).join('')}</ul>`, { icon: 'gap' }),
      sec('Where the reads disagree', disHtml, { icon: 'reconcile', sub: 'Side by side, as each answered' }),
      sec('What would change it', change, { icon: 'hourglass' }),
    ].join('');
  }

  /** A run that is a flight (an incident's act): its promise, clearance, recording, verdicts, obligations, steps. */
  function summaryFlight(run) {
    const f = run.flight || {};
    const R = D().R || {};
    const me = D().VIEWER || {};
    const act = recordOfRun(run);
    const av = act ? IO.view(act.contractId) : null;
    const vc = (c, ptr) => { const m = mapFor(av, ptr); return m ? IO.code(c, act.contractId, m) : rawCode(c); };
    const inc = Object.values(R).find((x) => x && !Array.isArray(x) && x.incidentId === run.incidentId && x.title && Array.isArray(x.responsibilities)) || null;
    const iv = inc ? IO.view(inc.contractId) : null;
    // The operations responsibility (the frame's role, RI11): the act ran under the incident's delegation, not an approval.
    const ops = inc ? inc.responsibilities.find((r) => r.role === 'OPERATIONS' && r.holder === me.name) : null;
    const roleLabel = ops && iv ? IO.codeInfo(ops.role, iv, mapFor(iv, '/roles') || 'roles').label : '';
    const steps = Array.isArray(f.steps) ? f.steps : [];
    const belongs = `<div class="wb-rn-belongs">
        <p>${ic('siren', 'wb-i-sm')}<span>${act ? `The act <b>${esc(act.act)}</b>, of the incident ` : 'An act of the incident '}${inc ? `<a href="#responding">${esc(inc.title)}</a>` : `<code>${esc(run.incidentId || '')}</code>`}</span></p>
        <p>${ic('delegated', 'wb-i-sm')}<span>It ran under the incident’s delegation${f.clearance && f.clearance.profile ? ` (<code>${esc(f.clearance.profile)}</code>)` : ''}, not an approval of yours.${ops ? ` It is among your runs because you hold the incident’s ${esc(roleLabel.toLowerCase())} responsibility (<code>${esc(ops.delegation || '')}</code>).` : ''}</span></p>
      </div>`;
    const flight = facts([
      f.promise ? ['Promise', esc(f.promise)] : null,
      f.planDigest ? ['Plan', IO.dig('Plan', f.planDigest)] : null,
      f.clearance ? ['Clearance', `<span class="wb-rn-inl">${vc(f.clearance.kind, '/authority/kind')}<code>${esc(f.clearance.profile || '')}</code>${IO.dig('Profile', f.clearance.digest)}</span>`] : null,
      f.recording ? ['Recording', `<span class="wb-rn-inl"><code>${esc(f.recording)}</code>${IO.dig('Recording', f.recordingDigest)}</span>`] : null,
      steps.length ? ['Opened and closed', `${whenMs(steps[0].at)} to ${whenMs(steps[steps.length - 1].at)} <span class="wb-muted">· its first and last steps</span>`] : null,
      ['Verdict', vc(f.verdict, '/flight/verdict')],
      ['Closure', `<span class="wb-rn-inl">${vc(f.closure, '/flight/closure')}${IO.dig('Closure', f.closureDigest)}</span>`],
    ]);
    const obligations = Array.isArray(f.obligations) && f.obligations.length ? `<div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">Obligation</th><th scope="col">Its evidence</th><th scope="col">State</th></tr></thead><tbody>${f.obligations.map((o) => `<tr><td>${esc(o.obligation)}</td><td>${esc(o.evidence)}</td><td>${rawCode(o.state)}</td></tr>`).join('')}</tbody></table></div>` : IO.absence('none', { title: 'No obligation named' });
    const stepsHtml = steps.length ? `<div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">Step</th><th scope="col">At</th><th scope="col" class="wb-n">After admission</th><th scope="col">Verdict</th></tr></thead><tbody>${steps.map((s) => `<tr><td>${esc(s.step)}</td><td>${whenMs(s.at)}</td><td class="wb-n">${esc(secs(sinceIso(run.admittedAt, s.at)))}</td><td>${vc(s.verdict, '/flight/verdict')}</td></tr>`).join('')}</tbody></table></div>` : IO.absence('none', { title: 'No step recorded' });
    const other = accounts().map(([, a]) => a).find((a) => a !== run && !a.flight && a.real === true);
    const otherKey = other ? pageOf(other) : null;
    const contrast = other ? `<p class="wb-rn-contrast">${ic('info', 'wb-i-xs')}<span>A capability run has no flight recording: run ${otherKey ? `<a href="#${esc(otherKey)}"><code>${esc(IO.short(other.runId, 8))}</code></a>` : `<code>${esc(IO.short(other.runId, 8))}</code>`} (<code>${esc((other.capability || {}).subject || '')}</code>) was admitted as a capability, not flown under a flight plan.</span></p>` : '';
    const physical = act && act.effect ? `<p class="wb-rn-note">${ic('recovery', 'wb-i-xs')}<span>Its promise closed: ${esc(act.effect.statement)}. That is physical evidence. Restoration is a separate assessment, on the incident’s <a href="#recovery">Recovery</a> tab.</span></p>` : '';
    return [
      sec('Whose run it is', belongs, { icon: 'user' }),
      sec('The three facets, apart', facetsDetail(run), { icon: 'layers', sub: 'Each with the read that answered it' }),
      sec('Its flight', `<div class="wb-rn-box">${flight}</div>${contrast}`, { icon: 'route' }),
      sec('Each obligation, with its evidence', obligations, { icon: 'checklist' }),
      sec('Its steps, with their times', stepsHtml + physical, { icon: 'timeline' }),
      act ? sec('The act, as the incident keeps it', IO.recordCard({ doc: act, title: 'The act' }), { icon: 'act' }) : '',
    ].join('');
  }

  function summaryOf(run, key) {
    if (turnsOf(run).length) return summaryTurns(run, key);
    if (run.flight) return summaryFlight(run, key);
    if (!run.endedAt) return summaryUnended(run, key);
    return summaryCells(run, key);
  }

  /* ================================================================== turns tab */
  function turnsTab(run, key) {
    const turns = turnsOf(run);
    if (!turns.length) {
      if (Array.isArray(run.cells)) return sec('Its steps', `<p class="wb-rn-lede">This run’s account names cells, not turns: ${num(run.cells.length)} of them, in order.</p>${cellsTable(run)}`, { icon: 'cube' });
      if (run.flight && Array.isArray(run.flight.steps)) return sec('Its steps', `<p class="wb-rn-lede">This run is a flight: its account names the flight’s steps, not turns. They are on its <a href="#${esc(hrefsOf(key).summary)}">summary</a>.</p>`, { icon: 'route' });
      return IO.absence('none', { title: 'No turn yet', text: (run.events && run.events.note) || 'The account names no turn.' });
    }
    const models = turns.filter(consulted);
    const kept = turns.filter((t) => t.payloadKept);
    const dispatched = turns.filter((t) => t.dispatched != null);
    const modelTotal = models.reduce((s, t) => s + Number(t.modelSeconds || 0), 0);
    const nest = new Map();
    turns.forEach((t) => { const seen = new Set(); (t.nested || []).forEach((c) => { const x = nest.get(c) || { n: 0, turns: 0 }; x.n += 1; if (!seen.has(c)) { x.turns += 1; seen.add(c); } nest.set(c, x); }); });
    const nestTotal = [...nest.values()].reduce((s, x) => s + x.n, 0);
    const counts = `<div class="wb-counts">${tile(num(turns.length), 'turns')}${tile(num(models.length), `with a model consulted · ${secs(modelTotal)} in all`)}${tile(num(kept.length), kept.length ? `with payloads kept · turns ${ranges(kept.map((t) => t.turn))}` : 'with payloads kept')}${tile(num(dispatched.length), 'dispatched a capability')}${tile(num(nestTotal), 'nested invocations made by the turns')}</div>
      <div class="wb-tbl-wrap"><table class="wb-tbl"><caption>Nested invocations, counted by capability</caption><thead><tr><th scope="col">Capability</th><th scope="col" class="wb-n">Invocations</th><th scope="col" class="wb-n">In turns</th></tr></thead><tbody>${[...nest].map(([c, x]) => `<tr><td><code>${esc(c)}</code></td><td class="wb-n">${num(x.n)}</td><td class="wb-n">${num(x.turns)} of ${num(turns.length)}</td></tr>`).join('')}</tbody></table></div>`;

    const keptAnswers = run.kept && typeof run.kept === 'object' ? run.kept : {};
    const nestedText = (t) => { const m = new Map(); (t.nested || []).forEach((c) => m.set(c, (m.get(c) || 0) + 1)); return [...m].map(([c, n]) => `${c} ×${n}`).join(', '); };
    const plus = (s) => (s == null ? '' : `+${secs(s)}`);
    const turnCells = (t) => ({
      n: `<b>${esc(t.turn)}</b>`,
      at: `<span title="${esc(t.at || '')}${t.seconds != null ? ` · took ${esc(secs(t.seconds))}` : ''}">${esc(plus(t.sinceAdmission))}</span>`,
      d: decision(run, t.detail),
      m: consulted(t) ? `<span class="wb-rn-model">${ic('sparkle', 'wb-i-xs')}<code>${esc(t.model)}</code><b>${esc(secs(t.modelSeconds))}</b></span>` : `<span class="wb-muted" title="No model was consulted. The turn’s model step took ${esc(secs(t.modelSeconds))}">None</span>`,
      x: `<span title="${esc(nestedText(t))}">${num((t.nested || []).length)}</span>`,
      s: t.dispatched != null ? `<code>${esc(t.dispatched)}</code>` : muted('None'),
      p: t.payloadKept ? keptMark() : notKept(),
    });
    const noteOf = (t) => {
      if (!consulted(t)) return keptAnswers[t.turn] ? `<p class="wb-rn-tnote">${ic('ledger', 'wb-i-xs')}<span>This turn’s payloads are kept: system one’s answers are below.</span></p>` : '';
      return t.payloadKept
        ? `<p class="wb-rn-tnote">${ic('sparkle', 'wb-i-xs')}<span>A model was consulted for ${esc(secs(t.modelSeconds))}. This turn’s payloads are kept${keptAnswers[t.turn] ? ': system one’s answers are below' : ''}.</span></p>`
        : `<p class="wb-rn-tnote wb-rn-tnote-gap">${ic('gap', 'wb-i-xs')}<span>A model was consulted for ${esc(secs(t.modelSeconds))}; its answer is not in the retained evidence.</span></p>`;
    };
    const cells = (o) => `<span class="wb-rn-tc wb-rn-tc-n" data-k="Turn">${o.n}</span><span class="wb-rn-tc wb-rn-tc-at" data-k="After admission">${o.at}</span><span class="wb-rn-tc wb-rn-tc-d" data-k="Decision">${o.d}</span><span class="wb-rn-tc" data-k="Model">${o.m}</span><span class="wb-rn-tc wb-rn-tc-x" data-k="Nested">${o.x}</span><span class="wb-rn-tc" data-k="Dispatched">${o.s}</span><span class="wb-rn-tc" data-k="Payload">${o.p}</span>`;
    const turnRow = (t) => `<div class="wb-rn-tr">${cells(turnCells(t))}${noteOf(t)}</div>`;
    const groupCells = (g) => {
      const f = g[0]; const l = g[g.length - 1];
      const m = g.filter(consulted); const k = g.filter((t) => t.payloadKept);
      return {
        n: `${ic('chev-right', 'wb-i-xs wb-rn-chev')}<b>${esc(f.turn)}–${esc(l.turn)}</b>`,
        at: `<span title="${esc(f.at || '')}">${esc(plus(f.sinceAdmission))}</span>`,
        d: `${decision(run, f.detail)}<span class="wb-rn-x" title="${g.length} consecutive turns with the same decision, counted once">× ${num(g.length)}</span>`,
        m: m.length ? `<span class="wb-rn-model">${ic('sparkle', 'wb-i-xs')}<b>${num(m.length)} · ${esc(secs(m.reduce((s, t) => s + Number(t.modelSeconds || 0), 0)))}</b></span>` : muted('None'),
        x: num(g.reduce((s, t) => s + (t.nested || []).length, 0)),
        s: g.some((t) => t.dispatched != null) ? `${num(g.filter((t) => t.dispatched != null).length)}` : muted('None'),
        p: k.length === g.length ? keptMark() : k.length ? `${keptMark(`Turn${k.length > 1 ? 's' : ''} ${ranges(k.map((t) => t.turn))} only`)}` : notKept(),
      };
    };
    const groups = rle(turns.map((t) => t.detail)).map((r) => turns.slice(r.first, r.last + 1));
    const list = `<div class="wb-rn-turns">
        <div class="wb-rn-thead" aria-hidden="true"><span>Turn</span><span>After admission</span><span>Decision</span><span>Model</span><span>Nested</span><span>Dispatched</span><span>Payload</span></div>
        <ol class="wb-rn-tl" aria-label="Turn by turn, equal decisions grouped">${groups.map((g) => (g.length === 1 ? `<li>${turnRow(g[0])}</li>` : `<li><details class="wb-rn-tg"><summary class="wb-rn-tr wb-rn-tr-g">${cells(groupCells(g))}</summary><div class="wb-rn-tsub">${g.map(turnRow).join('')}</div></details></li>`)).join('')}</ol>
      </div>
      <p class="wb-rn-fine">${num(turns.length)} turns in ${num(groups.length)} rows: consecutive equal decisions are grouped and counted, never multiplied. Open a group for its turns.</p>`;

    const keptNs = Object.keys(keptAnswers).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
    const answers = keptNs.map((n) => {
      const k = keptAnswers[n] || {};
      const t = turns.find((x) => x.turn === n);
      return `<article class="wb-rn-ans-card"><header class="wb-rn-ans-h"><b>Turn ${esc(n)}</b>${t ? decision(run, t.detail) : ''}<span class="wb-rn-ans-m">${k.model ? `<code>${esc(k.model)}</code>` : ''}${k.status ? rawCode(k.status) : ''}</span></header>
        <div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">Asked</th><th scope="col">Choice</th><th scope="col" class="wb-n">Confidence</th><th scope="col">Its highest answers</th></tr></thead><tbody>${Object.entries(k.answers || {}).map(([q, a]) => `<tr><td><code>${esc(q)}</code></td><td><code>${esc(a.choice)}</code></td><td class="wb-n">${esc(String(a.confidence))}</td><td><ul class="wb-rn-cands">${(a.top || []).map(([c, p]) => `<li><code>${esc(c)}</code><b>${esc(String(p))}</b></li>`).join('')}</ul></td></tr>`).join('')}</tbody></table></div>
        ${k.usage ? `<p class="wb-rn-ans-f">${num(k.usage.input_tokens)} tokens in · ${num(k.usage.output_tokens)} out</p>` : ''}</article>`;
    }).join('');
    const notKeptTurns = turns.filter((t) => !t.payloadKept).map((t) => t.turn);
    const answersSec = keptNs.length ? `<div class="wb-rn-ans">${answers}</div>${notKeptTurns.length ? `<p class="wb-rn-note">${ic('gap', 'wb-i-xs')}<span>Turns ${esc(ranges(notKeptTurns))} kept no payloads: what system one and the model answered there is not in the retained evidence.</span></p>` : ''}` : IO.absence('none', { title: 'No answer is kept', text: 'No turn’s payloads are in the retained evidence.' });

    return [
      sec('Counted first', counts, { icon: 'calc', sub: 'From the run’s events' }),
      sec('Turn by turn', list, { icon: 'loop', sub: 'The decision by its view’s label; the code is in its title' }),
      sec('What the kept turns answered', answersSec, { icon: 'ledger', sub: 'System one’s choices and confidences, exactly as kept' }),
    ].join('');
  }

  /* =============================================================== evidence tab */
  function ledger(run, key) {
    const ret = run.retained || {};
    const ev = run.events || {};
    const out = outcomeOf(run);
    const v = viewOf(run);
    const turns = turnsOf(run);
    const cov = coverage(run);
    const rows = [];
    const add = (r) => rows.push(r);
    add({
      what: 'The run store', reads: ['readRun'], state: 'as-read', title: 'As read', value: storeCode(run.state),
      facts: [
        ['Exit code', run.exitCode != null ? storeCode(run.exitCode) : muted('None: no end is recorded')],
        ['Admitted', whenMs(run.admittedAt)],
        ['Started', run.startedAt ? whenMs(run.startedAt) : muted('Not reported')],
        ['Ended', run.endedAt ? `${whenMs(run.endedAt)} <span class="wb-muted">· ${esc(IO.between(run.admittedAt, run.endedAt))} after admission</span>` : muted('Not recorded')],
        !run.endedAt && run.readAt ? ['Running for', `${esc(IO.between(run.runStoreSince || run.startedAt || run.admittedAt, run.readAt))} <span class="wb-muted">as read</span>`] : null,
        run.partial != null ? ['Partial', run.partial ? 'Yes' : 'No'] : null,
      ],
      note: run.state === 'completed' ? 'Completed is the run store’s word for a process that ended. It says nothing about the objective: that is the outcome’s to say.' : !run.endedAt ? 'The run store records no end. Until it does, the run is read again on Check now and never kept.' : '',
    });
    const capState = ret.captureStatus === 'complete' ? 'kept' : ret.captureStatus === 'capturing' ? 'uncertain' : ret.captureStatus ? 'partial' : 'none';
    add({
      what: 'The capture', reads: ['readRetainedRun'], state: capState, title: capState === 'uncertain' ? 'Not complete' : undefined,
      value: ret.captureStatus ? storeCode(ret.captureStatus) : muted('Not reported'),
      facts: [['Trace complete', ret.traceComplete === true ? 'Yes' : ret.traceComplete === false ? 'No' : muted('Not reported')], ['Latest cursor', ret.latestCursor != null ? `<code>${num(ret.latestCursor)}</code>` : muted('Not reported')], ['Material digest', ret.materialDigest ? IO.dig('Material', ret.materialDigest) : muted('None yet')]],
    });
    if (ev.count > 0) {
      const clean = ev.gaps === 0 && !ev.dropped;
      const kinds = ev.kinds ? Object.entries(ev.kinds).sort((a, b) => b[1] - a[1]) : [];
      add({
        what: 'The events', reads: ['readRunEvents'], state: clean ? 'kept' : 'partial', value: `${num(ev.count)} events`,
        facts: [
          ev.firstCursor != null ? ['Cursors', `${num(ev.firstCursor)} to ${num(ev.lastCursor)}${ev.gaps === 0 ? ', contiguous' : `, ${num(ev.gaps)} gaps`}`] : ['Gaps', ev.gaps === 0 ? 'None' : num(ev.gaps)],
          ['Dropped', ev.dropped ? num(ev.dropped) : 'None'],
          ev.captureRecords != null ? ['Capture records', num(ev.captureRecords)] : null,
        ],
        extra: kinds.length ? `<details class="wb-rn-kinds" open><summary>${num(kinds.length)} kinds, counted</summary><div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">Kind</th><th scope="col" class="wb-n">Events</th></tr></thead><tbody>${kinds.map(([k, n]) => `<tr><td><code>${esc(k)}</code></td><td class="wb-n">${num(n)}</td></tr>`).join('')}</tbody></table></div></details>` : '',
      });
    } else add({ what: 'The events', reads: ['readRunEvents'], state: 'none', title: 'None yet', value: `${num(ev.count || 0)} events`, facts: [ev.chunks != null ? ['Chunks', num(ev.chunks)] : null], note: ev.note || '' });
    const pay = run.payloads || null;
    if (pay || cov.units.length) {
      const st = cov.state || (pay && pay.without === 0 ? 'kept' : 'partial');
      const unitWord = cov.unit === 'turn' ? 'Turns' : 'Cells';
      add({
        what: 'Payloads', reads: ['readRunEvents'], state: st, title: st === 'kept' ? (cov.units.length ? `Kept for every ${cov.unit}` : 'Kept') : undefined,
        value: pay ? `${num(pay.kept)} of ${num(pay.testimonies)} testimonies carry their payloads` : `${num(cov.kept.length)} of ${num(cov.units.length)}`,
        facts: [
          pay && pay.from ? ['Kept from', `${whenMs(pay.from)} to ${whenMs(pay.to)}`] : null,
          cov.units.length ? [unitWord, cov.state === 'kept' ? `Every ${cov.unit}’s: ${num(cov.units.length)} of ${num(cov.units.length)}` : cov.kept.length ? `${esc(ranges(cov.kept.map((u) => u.n)))} only, of ${num(cov.units.length)}` : `None of ${num(cov.units.length)}`] : null,
          pay ? ['The others', `${num(pay.without)} carry none`] : null,
        ],
      });
    }
    add({ what: 'The graph', reads: ['readRetainedRun'], state: ret.graph == null ? 'none' : 'kept', value: ret.graph == null ? 'None' : 'Kept', note: ret.graph == null ? 'The run store keeps no graph for runs the SideFX API executes: an answer, not a failure.' : '' });
    if (out) {
      add({ what: 'The output', reads: ['readRunOutput'], state: 'kept', value: storeCode(out.contractId), facts: [out.status != null ? ['Status', outCode(run, '/status', out.status)] : null, run.outputDigest ? ['Digest', IO.dig('Output', run.outputDigest)] : null, ['As data', `<a href="#${esc(hrefsOf(key).data)}">The outcome, exactly as kept</a>`]] });
    } else if (run.output && run.output.available === false) add({ what: 'The output', reads: ['readRunOutput'], state: 'none', title: 'None yet', value: 'No output', note: 'A run answers its output once it has ended.' });
    if (out && out.summaryStatus != null) add({ what: 'The summary', reads: ['readRunOutput'], state: 'as-read', title: 'As answered', value: outCode(run, '/summaryStatus', out.summaryStatus), facts: [out.summaryDisposition ? ['Disposition', outCode(run, '/summaryDisposition', out.summaryDisposition)] : null, typeof out.summary === 'string' ? ['It carries', `“${esc(out.summary)}”${out.summary === out.reply ? ' <span class="wb-muted">· the same words as the reply</span>' : ''}`] : null] });
    if (out && Array.isArray(out.calls)) {
      const n = out.calls.length;
      add({ what: 'Capability calls', reads: ['readRunOutput'], state: n ? 'kept' : 'none', title: n ? undefined : 'None', value: `${num(n)} ${n === 1 ? 'call' : 'calls'}`, facts: [out.callsFailed != null ? ['Failed', num(out.callsFailed)] : null, out.callsDeviated != null ? ['Deviated', num(out.callsDeviated)] : null, turns.length ? ['Turns that dispatched one', `${num(turns.filter((t) => t.dispatched != null).length)} of ${num(turns.length)}`] : null] });
    }
    if (out && out.continuation) {
      const c = out.continuation;
      add({ what: 'The continuation', reads: ['readRunOutput'], state: 'kept', value: storeCode(c.contractId || ''), facts: [c.reason ? ['Reason', decision(run, c.reason)] : null, c.nextObligation ? ['Next obligation', esc(c.nextObligation)] : null, c.resumeInput && c.resumeInput.conversationId ? ['Resume with', idChip(c.resumeInput.conversationId, 'Conversation ID')] : null] });
    }
    if (out && out.retention) {
      const r = out.retention;
      const added = Number(r.memoryFactsAdded || 0);
      add({ what: 'Memory', reads: ['readRunOutput'], state: added ? 'kept' : 'none', title: added ? undefined : 'No fact added', value: `${num(added)} ${added === 1 ? 'fact' : 'facts'} added`, facts: [r.recordDisposition ? ['Its record', rawCode(r.recordDisposition)] : null, r.recordKind ? ['Record kind', `<code>${esc(r.recordKind)}</code>`] : null, Array.isArray(out.remembered) ? ['Remembered', out.remembered.length ? num(out.remembered.length) : 'Nothing'] : null] });
    }
    if (run.flight) {
      const act = recordOfRun(run);
      const av = act ? IO.view(act.contractId) : null;
      const vc = (c, ptr) => { const m = mapFor(av, ptr); return m ? IO.code(c, act.contractId, m) : rawCode(c); };
      add({ what: 'The flight recording', reads: ['readRun'], state: run.flight.recording ? 'kept' : 'none', value: run.flight.recording ? `<code>${esc(run.flight.recording)}</code>` : 'None', facts: [run.flight.recordingDigest ? ['Digest', IO.dig('Recording', run.flight.recordingDigest)] : null, ['Verdict', vc(run.flight.verdict, '/flight/verdict')], ['Closure', vc(run.flight.closure, '/flight/closure')]] });
    } else {
      const row = RUN_STORE_ROWS[run.runId];
      const me = D().VIEWER || {};
      add({
        what: 'The flight recording', reads: ['readRun', 'readRetainedRun'], state: 'none', value: 'None',
        facts: row ? [['The run store’s row', `<code>${esc(row.column)}</code> <code>${row.flightRecordingId == null ? 'null' : esc(row.flightRecordingId)}</code> <span class="wb-muted">· ${esc(row.how)}, ${esc(dateText(row.readOn))}${me.name ? ` (${esc(me.name)})` : ''}</span>`]] : [],
        note: 'The run was admitted as a capability run, not flown under a flight plan, so no flight recording was opened. The retained-run read does not carry a recording’s reference (U24).',
      });
    }
    if (ret.trust) add({ what: 'Trust', reads: ['readRetainedRun'], state: 'as-read', title: 'As answered', value: rawCode(ret.trust) });
    if (run.stream) {
      const s = run.stream; const l = run.lastSeen || {};
      add({ what: 'The follower’s stream', reads: ['streamRunEvents'], state: 'as-read', title: 'As seen', value: `Ended with ${storeCode(s.endState)}`, facts: [l.cursor != null ? ['Last event seen', `cursor <code>${num(l.cursor)}</code> · ${esc(l.kind || '')}${l.step ? ` of <code>${esc(l.step)}</code>` : ''} · ${whenMs(l.at)}`] : null, s.endedAt ? ['Ended', whenMs(s.endedAt)] : null], note: s.note || '' });
    }
    add({
      what: 'This page’s reads', reads: ['readRun', 'readRunOutput', 'readRunEvents', 'readRetainedRun'].concat(run.stream ? ['streamRunEvents'] : []), state: 'as-read', title: 'As read',
      value: run.readAt ? `Read by <b>${esc(IO.personName(run.readBy) || run.readBy || '')}</b>, ${IO.when(run.readAt, { date: true, seconds: true })}` : muted('Not reported'),
      facts: [ret.materialDigest ? ['Material digest', IO.dig('Material', ret.materialDigest)] : null, run.outputDigest ? ['Output digest', IO.dig('Output', run.outputDigest)] : null],
      note: 'With that person’s own SideFX session. Reading admitted nothing, and nothing is retried on its own.',
    });
    return rows;
  }
  const STATE_WORD = { kept: 'kept', partial: 'partial', 'as-read': 'as read or as answered', none: 'none', uncertain: 'not established', unavailable: 'unavailable', 'not-published': 'not published', 'not-declared': 'not declared', refused: 'refused' };
  function evidenceTab(run, key) {
    const rows = ledger(run, key);
    const order = ['kept', 'partial', 'uncertain', 'as-read', 'none', 'unavailable', 'not-published', 'not-declared', 'refused'];
    const by = new Map();
    rows.forEach((r) => by.set(r.state, (by.get(r.state) || 0) + 1));
    const counts = `<div class="wb-counts">${tile(num(rows.length), 'pieces of evidence')}${order.filter((s) => by.has(s)).map((s) => tile(num(by.get(s)), STATE_WORD[s] || s)).join('')}</div>`;
    const items = rows.map((r) => `<li class="wb-rn-lg" data-state="${esc(r.state)}">
        <div class="wb-rn-lg-mk">${mark(r.state, r.title)}</div>
        <div class="wb-rn-lg-main">
          <div class="wb-rn-lg-h"><h3>${esc(r.what)}</h3><span class="wb-rn-lg-v">${r.value}</span></div>
          ${facts(r.facts)}${r.extra || ''}${r.note ? `<p class="wb-rn-lg-note">${esc(r.note)}</p>` : ''}${reads(r.reads)}
        </div></li>`).join('');
    return [
      sec('Counted first', counts, { icon: 'calc', sub: 'Each state from the six-point-four vocabulary, plus kept and partial' }),
      sec('The ledger', `<ol class="wb-rn-ledger">${items}</ol>`, { icon: 'ledger', sub: 'Each piece of evidence, its state, its facts and the read that answered it' }),
    ].join('');
  }

  /* ================================================================= timing tab */
  /** Whole 2% steps (the live wb-len-N, wb-pos-N) for parts of a total, summing to 50. */
  function lens(parts, total) {
    const raw = parts.map((p) => (total > 0 ? (Math.max(0, p) / total) * 50 : 0));
    const out = raw.map((r) => (r > 0 ? Math.max(1, Math.floor(r)) : 0));
    let left = 50 - out.reduce((s, x) => s + x, 0);
    const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]);
    for (let k = 0; left > 0 && k < order.length * 2; k += 1) { const i = order[k % order.length][1]; if (raw[i] > 0) { out[i] += 1; left -= 1; } }
    for (let k = 0; left < 0 && k < 100; k += 1) { const i = out.indexOf(Math.max(...out)); out[i] -= 1; left += 1; }
    return out;
  }
  const pos = (start, total) => Math.max(0, Math.min(49, Math.round((start / total) * 50)));
  const len = (d, total, p) => Math.max(1, Math.min(50 - p, Math.round((d / total) * 50)));
  function timingTab(run, key) {
    const turns = turnsOf(run);
    if (!run.endedAt) {
      const seen = run.lastSeen || null; const st = run.stream || null;
      const since = run.runStoreSince || run.startedAt || run.admittedAt;
      const rows = [
        ['Admitted', whenMs(run.admittedAt), '+0s'],
        seen ? ['The last event the follower saw', whenMs(seen.at), `+${secs(sinceIso(run.admittedAt, seen.at))}`] : null,
        st ? ['The stream’s end', whenMs(st.endedAt), `+${secs(sinceIso(run.admittedAt, st.endedAt))}`] : null,
        run.readAt ? ['This read', whenMs(run.readAt), `+${secs(sinceIso(run.admittedAt, run.readAt))}`] : null,
      ].filter(Boolean);
      return [
        IO.absence('uncertain', { title: 'No total: the run has not ended', text: `The run store says it has been running since admission. Its time so far is a read, not a duration.`, html: `<p class="wb-rn-since">${ic('clock', 'wb-i-xs')}<span>${esc(IO.between(since, run.readAt))} as read at ${whenMs(run.readAt)}.</span></p>` }),
        sec('What has a time', `<div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">What</th><th scope="col">At</th><th scope="col" class="wb-n">After admission</th></tr></thead><tbody>${rows.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td>${b}</td><td class="wb-n">${esc(c)}</td></tr>`).join('')}</tbody></table></div>`, { icon: 'clock' }),
      ].join('');
    }
    const total = sinceIso(run.admittedAt, run.endedAt);
    const top = `<div class="wb-t3-top"><b>${esc(IO.between(run.admittedAt, run.endedAt))}</b><span>from admission to the run store’s end</span></div>`;
    if (turns.length) {
      const first = Number(turns[0].sinceAdmission || 0);
      const last = turns[turns.length - 1];
      const lastEnd = Number(last.sinceAdmission || 0) + Number(last.seconds || 0);
      const parts = [first, lastEnd - first, Math.max(0, total - lastEnd)];
      const L = lens(parts, total);
      const cls = ['wb-rn-seg-q', 'wb-t3-a', 'wb-rn-seg-q'];
      const names = ['Before the first turn', `In the ${num(turns.length)} turns`, 'After the last turn, to the run store’s end'];
      const t3 = `<div class="wb-t3">${top}<div class="wb-t3-bar" aria-hidden="true">${parts.map((p, i) => (L[i] ? `<i class="${cls[i]} wb-len-${L[i]}"></i>` : '')).join('')}</div>
        <div class="wb-t3-legend">${parts.map((p, i) => `<div><i class="${cls[i]}" aria-hidden="true"></i><b>${esc(secs(p))}</b><span>${esc(names[i])}</span></div>`).join('')}</div></div>`;
      const models = turns.filter(consulted);
      const modelTotal = models.reduce((s, t) => s + Number(t.modelSeconds || 0), 0);
      const longest = models.slice().sort((a, b) => Number(b.modelSeconds) - Number(a.modelSeconds))[0];
      const modelLine = models.length ? `<p class="wb-rn-note">${ic('sparkle', 'wb-i-xs')}<span><b>${esc(secs(modelTotal))}</b> in ${num(models.length)} model consultations, inside the turns (turns ${esc(andList(models.map((t) => t.turn)))}); the longest ${esc(secs(longest.modelSeconds))}, at turn ${esc(longest.turn)}.</span></p>` : '';
      const groups = rle(turns.map((t) => t.detail)).map((r) => turns.slice(r.first, r.last + 1));
      const wf = groups.map((g) => {
        const f = g[0]; const l = g[g.length - 1];
        const start = Number(f.sinceAdmission || 0);
        const end = Number(l.sinceAdmission || 0) + Number(l.seconds || 0);
        const p = pos(start, total); const n = len(end - start, total, p);
        const m = g.filter(consulted);
        const name = `${g.length > 1 ? `${f.turn}–${l.turn}` : f.turn} · ${decisionLabel(run, f.detail)}${g.length > 1 ? ` × ${g.length}` : ''}`;
        return `<div class="wb-wf-row${m.length ? ' is-pick' : ''}" role="row">
          <span class="wb-wf-name" role="cell" title="${esc(name)}">${m.length ? ic('sparkle', 'wb-i-xs') : ''}<span>${esc(name)}</span></span>
          <span class="wb-wf-track" role="cell"><i class="wb-pos-${p} wb-len-${n}" aria-hidden="true"></i><span class="visually-hidden">starts at ${esc(secs(start))}</span></span>
          <span class="wb-wf-dur" role="cell">${esc(secs(end - start))}</span></div>`;
      }).join('');
      const axis = `<div class="wb-wf-axis" aria-hidden="true"><span></span><div>${[0, total / 3, (2 * total) / 3, total].map((s) => `<span>${esc(secs(s) || '0s')}</span>`).join('')}</div><span></span></div>`;
      return [
        sec('Where the time went', t3 + modelLine, { icon: 'stopwatch', sub: 'From the run’s retained evidence · reading it ran nothing' }),
        sec('Step by step', `<div class="wb-wf wb-rn-wf" role="table" aria-label="Step by step">${wf}${axis}</div><p class="wb-rn-fine">Seconds after admission. Equal decisions in a row are one bar; a highlighted bar is a turn in which a model was consulted.</p>`, { icon: 'timeline', sub: 'Turns, equal decisions grouped' }),
        sec('Not in the timing', `<ul class="wb-rn-cant"><li>${ic('gap', 'wb-i-sm')}<div>Where the time inside a turn went beyond its model step: the evidence keeps each turn’s duration and its model step’s, not its other steps’.</div></li></ul>`, { icon: 'gap' }),
      ].join('');
    }
    if (run.flight && Array.isArray(run.flight.steps)) {
      const rows = run.flight.steps.map((s) => `<tr><td>${esc(s.step)}</td><td>${whenMs(s.at)}</td><td class="wb-n">${esc(secs(sinceIso(run.admittedAt, s.at)))}</td></tr>`).join('');
      return [
        sec('Where the time went', `<div class="wb-t3">${top}</div>`, { icon: 'stopwatch', sub: 'From the run’s retained evidence · reading it ran nothing' }),
        sec('Step by step', `<div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">Step</th><th scope="col">At</th><th scope="col" class="wb-n">After admission</th></tr></thead><tbody>${rows}</tbody></table></div><p class="wb-rn-fine">The account keeps when each step was recorded, not how long each took.</p>`, { icon: 'timeline' }),
      ].join('');
    }
    if (Array.isArray(run.cells)) {
      const rows = run.cells.map((c) => `<tr><td><code>${esc(c.cell)}</code></td><td>${esc(c.altitude || '')}</td><td class="wb-n">${esc(secs(c.seconds))}</td></tr>`).join('');
      return [
        sec('Where the time went', `<div class="wb-t3">${top}</div>`, { icon: 'stopwatch', sub: 'From the run’s retained evidence · reading it ran nothing' }),
        sec('Cell by cell', `<div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">Cell</th><th scope="col">Altitude</th><th scope="col" class="wb-n">Took</th></tr></thead><tbody>${rows}</tbody></table></div><p class="wb-rn-fine">The account keeps each cell’s duration, not when it started, so the cells are listed, not placed on a time axis.</p>`, { icon: 'cube' }),
      ].join('');
    }
    return sec('Where the time went', `<div class="wb-t3">${top}</div>`, { icon: 'stopwatch' });
  }

  /* =================================================================== data tab */
  function dataTab(run, key) {
    const out = outcomeOf(run);
    const hrefs = hrefsOf(key);
    const v = viewOf(run);
    let outCard;
    if (out) {
      let status = '';
      if (v && v.outcomeStatus) { const r = IO.resolve(out, v.outcomeStatus.pointer); if (r.ok) status = `<span class="wb-out-card-status"><span>Status</span>${IO.code(r.value, out.contractId, v.outcomeStatus.map)}</span>`; }
      outCard = `<section class="wb-out-card wb-rec" aria-label="The outcome, as data">
        <header class="wb-out-header"><span class="wb-rec-title">The outcome</span><span class="wb-out-contract">${ic('file', 'wb-i-xs')}<span>${esc(out.contractId || 'No contract named')}</span></span>${status}<nav class="wb-out-tabs" aria-label="The record"><a class="wb-out-tab wb-out-tablink" href="#${esc(hrefs.summary)}">View</a><a class="wb-out-tab wb-out-tablink" href="#${esc(hrefs.data)}" aria-current="page">${ic('database', 'wb-i-xs')}Data</a></nav></header>
        <div class="wb-out-panel wb-out-data-panel">${IO.dataView(out, { caption: 'The outcome as this design keeps it, reduced from the answer. The digest is the output’s as answered, so it is not this text’s', digest: run.outputDigest, by: run.readBy, at: run.readAt })}</div>
        <footer class="wb-out-footer"><span>${ic('layers', 'wb-i-xs')}<span>${v ? `The View tab draws it with view <b>${esc(v.name)} r${esc(v.revision)}</b>` : 'No view: the View tab draws it from its field names'}</span></span></footer>
      </section>`;
    } else outCard = IO.absence('none', { title: run.endedAt ? 'No outcome' : 'No outcome yet', text: run.endedAt ? 'The run answered no output.' : 'A run answers its output once it has ended.' });
    const { outcome, ...account } = run;
    const accountCard = `<div class="wb-card"><div class="wb-card-h"><h3>${ic('braces', 'wb-i-sm')}The run’s account</h3>${run.real === true ? IO.realMark('Real · retained') : run.real === false ? IO.sampleMark('Sample') : ''}</div><div class="wb-card-b">${IO.dataView(account, { caption: 'The run’s account: its evidence reduced to counts, times, codes and digests (the kept account of RN2), without its outcome', by: run.readBy, at: run.readAt })}</div></div>`;
    return [
      sec('The outcome, exactly as kept', outCard, { icon: 'contract' }),
      sec('The account the pages draw from', accountCard, { icon: 'braces' }),
    ].join('');
  }

  /* =============================================================== a run's page */
  function runPage(which, key, fixedTab) {
    return ({ flags }) => {
      const run = RUNS()[which];
      if (!run) return { where: 'runs', incidentPill: 'none', top: IO.crumbs([['runs', 'receipt', 'Runs'], [null, 'receipt', 'A run']]), body: `<div class="wb-page">${IO.absence('not-published', { title: 'This run is not in the sample data' })}</div>` };
      const tab = fixedTab || tabOf(flags);
      const row = rowOf(run.runId);
      const frameRun = { ...run, what: run.what || (row && row.what) };
      const body = tab === 'turns' ? turnsTab(run, key) : tab === 'evidence' ? evidenceTab(run, key) : tab === 'timing' ? timingTab(run, key) : tab === 'data' ? dataTab(run, key) : summaryOf(run, key);
      // The incident pill shows an ACTIVE incident's last state read: only the act's run is read while one is active.
      const spec = { ...IO.runFrame({ run: frameRun, tab, body, hrefs: hrefsOf(key) }), incidentPill: which === 'act' ? 'active' : 'none' };
      const out = outcomeOf(run);
      if (tab === 'summary' && flags && flags.has('continue') && out && out.continuation) spec.panel = continuePanel(run, key);
      if (tab === 'summary' && flags && flags.has('ask') && (run.objective || (out && out.objective))) spec.dock = askDock(run);
      return spec;
    };
  }

  /* ================================================================ the Runs page */
  const FILTERS = [
    ['all', 'All', () => true, 'Every run of yours the workbench knows'],
    ['not-fulfilled', 'Not fulfilled', (r, o) => o.tone === 'negative' || o.tone === 'caution', 'Outcomes their view marks caution or negative'],
    ['failed', 'Failed', (r) => r.run === 'failed', 'The run store says failed'],
    ['evidence-incomplete', 'Evidence incomplete', (r) => r.evidence !== 'complete', 'The capture is not complete'],
    ['running', 'Running', (r) => r.run === 'running' || r.run === 'admitted', 'The run store records no end'],
  ];
  /** A list row's outcome: through its view's map when its account names the contract, else as itself. */
  function rowOutcome(row) {
    const acc = accountOf(row.runId);
    const contract = acc && acc.outcome && acc.outcome.contractId;
    const v = contract ? IO.view(contract) : null;
    const map = v && v.outcomeStatus ? v.outcomeStatus.map : null;
    const info = row.outcome != null && map ? IO.codeInfo(row.outcome, v, map) : null;
    const pursuitMap = v ? mapFor(v, '/pursuitDisposition') : null;
    return {
      tone: info && info.mapped ? info.tone : '',
      html: row.outcome == null ? IO.absence('none', { compact: true, title: row.run === 'running' || row.run === 'admitted' ? 'None yet' : 'None' }) : `${map ? IO.code(row.outcome, contract, map) : rawCode(row.outcome)}${row.pursuit ? (pursuitMap ? IO.code(row.pursuit, contract, pursuitMap) : rawCode(row.pursuit)) : ''}`,
    };
  }
  function runRow(row) {
    const o = rowOutcome(row);
    const acc = accountOf(row.runId);
    const cov = acc ? coverage(acc) : null;
    const href = row.screen && IO.has(row.screen) ? row.screen : null;
    const inner = `<span class="wb-rn-row-ico" aria-hidden="true">${ic('receipt', 'wb-i-sm')}</span>
      <span class="wb-rn-row-main">
        <span class="wb-rn-row-t">${esc(row.what || row.capability || 'A run')}</span>
        <span class="wb-rn-row-m"><code>${esc(row.capability || '')}</code><span>${ic('route', 'wb-i-xs')}${esc(row.from || '')}</span><span>${IO.when(row.at, { date: true })}</span><code class="wb-rn-id" title="${esc(row.runId)}">${esc(IO.short(row.runId, 8))}</code>${row.real === true ? IO.realMark('Real') : IO.sampleMark('Sample')}</span>
        ${row.failure ? `<span class="wb-rn-fail">${ic('alert', 'wb-i-xs')}<span>Failure, as answered</span><code>${esc(row.failure)}</code></span>` : ''}
      </span>
      <span class="wb-rn-fac" role="group" aria-label="The run, the outcome and the evidence, kept apart">
        <span class="wb-rn-f"><small>Run</small><span class="wb-rn-fv">${storeCode(row.run)}${row.exitCode != null ? `<span class="wb-rn-exit">exit ${esc(row.exitCode)}</span>` : ''}</span></span>
        <span class="wb-rn-f"><small>Outcome</small><span class="wb-rn-fv">${o.html}</span></span>
        <span class="wb-rn-f"><small>Evidence</small><span class="wb-rn-fv">${storeCode(row.evidence)}${cov && cov.state === 'partial' ? partialMark('Payloads partial') : ''}</span></span>
      </span>
      ${href ? `<span class="wb-rn-chev-go" aria-hidden="true">${ic('chev-right', 'wb-i-sm')}</span>` : '<span class="gx-rn-nolink">Not drawn in this prototype</span>'}`;
    return `<li class="wb-rn-row">${href ? `<a class="wb-rn-row-a" href="#${esc(href)}">${inner}</a>` : `<div class="wb-rn-row-a wb-rn-row-static">${inner}</div>`}</li>`;
  }
  function runsScreen({ flags }) {
    const all = (RUNS().list || []).slice().sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    const withOutcome = all.map((r) => ({ r, o: rowOutcome(r) }));
    const active = FILTERS.find(([k]) => flags && flags.has(k)) || FILTERS[0];
    const shown = withOutcome.filter(({ r, o }) => active[2](r, o)).map(({ r }) => r);
    const filters = `<nav class="wb-rn-filters" aria-label="Filter your runs" data-gx-tabs>${FILTERS.map(([k, label, f, title]) => `<a class="wb-rn-filter" href="#runs${k === 'all' ? '' : `+${k}`}" title="${esc(title)}"${k === active[0] ? ' aria-current="page"' : ''}>${esc(label)}<small>${num(withOutcome.filter(({ r, o }) => f(r, o)).length)}</small></a>`).join('')}</nav>`;
    const real = all.filter((r) => r.real === true).length;
    const example = (RUNS().plan && RUNS().plan.runId) || '';
    const inspect = `<form class="wb-rn-inspect" method="get" action="" role="search" aria-label="Inspect a run by its id">
        <div class="wb-rn-inspect-t"><b>${ic('inspect', 'wb-i-sm')}Inspect a run by its id</b><span>One read, with your own session. The SideFX API answers only your own runs.</span></div>
        <div class="wb-rn-inspect-f"><label class="wb-field"><span>Run id</span><input type="text" name="run" autocomplete="off" spellcheck="false" pattern="${RUN_ID}" placeholder="${esc(example ? `e.g. ${example}` : 'A run id')}"></label><button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${ic('inspect', 'wb-i-sm')}Inspect</button></div>
        ${example && IO.has('run-failed') ? `<a class="gx-rn-try" href="#run-failed">${ic('flask', 'wb-i-xs')}In the prototype: inspect <code>${esc(IO.short(example, 8))}</code></a>` : ''}
      </form>`;
    const listHtml = !all.length
      ? IO.absence('none', { title: 'No runs yet', text: 'A run appears here once the workbench admits it for you, or once you inspect one of yours by its id.' })
      : shown.length ? `<ol class="wb-rn-list" aria-label="Your runs, newest first">${shown.map(runRow).join('')}</ol>`
        : IO.absence('none', { title: 'No run here', text: 'None of your runs matches this filter.', action: { href: 'runs', label: 'Show all', icon: 'list' } });
    const body = `<p class="wbm-tab-lede">Your own runs, newest first: those the workbench admitted for you (from a conversation, a board unit or an incident’s act) and those you inspected by their id. The SideFX API has no read that lists a person’s runs, and answers only your own. Each run keeps three facets apart: the run store’s state, the outcome, the evidence. Opening one reads it; nothing is admitted or retried.</p>
      ${inspect}
      <div class="wb-rn-listhead">${filters}<p class="wb-rn-tally">${num(all.length)} runs · ${num(real)} real, ${num(all.length - real)} samples</p></div>
      ${listHtml}`;
    return { ...IO.netPage({ tab: 'runs', body, counts: { runs: all.length } }), incidentPill: 'none' };
  }

  /* ================================================================= registration */
  const PERSON = { group: 'runs', for: 'person', step: '—' };
  IO.screen('runs', { ...PERSON, n: 23, title: 'Runs', rules: ['RI9', 'RI11', 'RI12'],
    text: 'The viewer’s own runs, newest first, each with its three facets apart (run, outcome, evidence), filters as links, and a way to inspect any run of their own by its id.',
    real: 'The runs the workbench admitted are in its own store, and each facet comes from readRun, readRunOutput and readRetainedRun, all in policy/sfx-api today. No read lists a person’s runs, so a run started elsewhere appears once inspected by its id. Two rows are real; the others are samples.',
    waits: 'RN1. Listing runs started outside the workbench would need a read that lists a person’s own runs: no upstream request names one yet.' }, runsScreen);
  IO.screen('run', { ...PERSON, n: 24, title: 'A run that was not fulfilled', rules: ['RI3', 'RI9', 'RI12', 'RI13'],
    text: 'The real OV3 run: where it stopped, its three facets apart, what it did counted, the steps it repeated, what the evidence cannot tell, what was kept, and the two acts it allows.',
    real: 'Real: the owner’s run of Nov 12, read with the owner’s session through readRun, readRunOutput, readRunEvents and readRetainedRun (all in policy/sfx-api). Every number is computed from that read.',
    waits: 'RN1 (the run page); RN2 (the kept account); RN3 and U23 for Continue (today OV3’s admission sends the objective only); U24 (each control turn’s reason).' }, runPage('ov3', 'run', 'summary'));
  IO.screen('run-turns', { ...PERSON, n: 25, title: 'Its turns', rules: ['RI12', 'RI13'],
    text: 'The real run’s control turns, counted first, then one by one: the decision by its view’s label, the model consulted, nested invocations, dispatches and payloads; equal decisions grouped; system one’s kept answers.',
    real: 'Real: every turn, its times, its model step and its nested invocations come from the run’s events (readRunEvents), read with the owner’s session.',
    waits: 'RN2; U24 (each control turn’s reason, which the retained evidence does not keep today).' }, runPage('ov3', 'run', 'turns'));
  IO.screen('run-evidence', { ...PERSON, n: 26, title: 'Its evidence, row by row', rules: ['RI5', 'RI12', 'RI16'],
    text: 'The ledger of the real run’s evidence, counted first: each piece with its state (kept, partial, none, as read or answered), its facts and the read that answered it.',
    real: 'Real: every row but one is answered by the four run reads in policy/sfx-api today; the flight recording’s absence came from the owner’s own query of the run store’s row.',
    waits: 'RN1, RN2; U24 (the retained-run read naming a run’s flight recording).' }, runPage('ov3', 'run', 'evidence'));
  IO.screen('run-failed', { ...PERSON, n: 27, title: 'A failed plan, as answered', rules: ['RI3', 'RI12'],
    text: 'A real run the SideFX CLI admitted, reached by its id: completed with exit code 0 and an outcome that says the plan failed, its diagnostics verbatim, its cells and their times; no interpretation and no act.',
    real: 'Real: the owner’s run of Nov 12, admitted from the SideFX CLI and read with the owner’s session; the outcome and its diagnostics as answered.',
    waits: 'RN1 (a run started outside the workbench is reached by its id: no read lists a person’s runs).' }, runPage('plan', 'run-failed'));
  IO.screen('run-incomplete', { ...PERSON, n: 28, title: 'A run whose end was never seen', rules: ['RI5', 'RI9'],
    text: 'A sample run the run store still calls running: what exists and since when, what is missing, where the reads disagree, Check now as one read, and what would change it.',
    real: 'readRun, readRetainedRun, readRunEvents and streamRunEvents answer these states today; the run itself is a sample.',
    waits: 'RN1, RN2 (an incomplete run is never kept: Check now reads it again).' }, runPage('incomplete', 'run-incomplete'));
  IO.screen('act-run', { group: 'runs', for: 'operations', step: 3, n: 29, title: 'An act’s run: a flight', rules: ['RI3', 'RI6', 'RI9', 'RI11'],
    text: 'The incident’s restart act’s run, which is a flight: its promise, plan, clearance, recording, verdict and closure, each obligation with its evidence and its steps, set against a capability run, which has no flight recording.',
    real: 'Nothing of this run: the incident, its act and its flight are samples. fly-flight-plan’s recordings are the estate’s today.',
    waits: 'RS1 and RS2 (the protocol, the response profile, the act’s turn); FE2 (what a flight plan, a clearance and a recording carry today).' }, runPage('act', 'act-run'));
  IO.screen('run-timing', { group: 'runs', for: 'person', title: 'Its timing' }, runPage('ov3', 'run', 'timing'));
  IO.screen('run-data', { group: 'runs', for: 'person', title: 'Its outcome, as data' }, runPage('ov3', 'run', 'data'));
})();
