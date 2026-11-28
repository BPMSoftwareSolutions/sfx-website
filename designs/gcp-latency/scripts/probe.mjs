// @ts-check
/**
 * The probe language (designs/gcp-latency): a probe written as text, one clause a line, read into its structured form (contracts/probe.draft.schema.json),
 * held to the language (data/probe-language.json) and the catalogue, compiled to Google's own requests (Cloud Monitoring's projects.timeSeries.list
 * and PromQL, a Cloud Logging query, a Cloud Trace filter, an uptime check's request), run where the design can run it, and kept as infrastructure code.
 * Prototype only: nothing here ships. Every word, aligner, reducer, unit and label is the language's data; this module holds the grammar's shape only.
 *
 * From the command line: scripts/run-probe.mjs.
 *
 *   import { parse, print, compile, keepOf, suggest, analyzeSeries } from './probe.mjs';
 *   parse(text, L, C)        -> { probe | null, errors, warnings, tokens }   L: the language, C: the catalogue
 *   print(probe, L)          -> the probe's canonical text (parse(print(p)) is p)
 *   compile(probe, L, C, at) -> Google's requests for it, at the moment `at` (ISO) a `window last` ends
 *   keepOf(probe, L, C, compiled) -> { kind, resource, hcl } or { why } when it cannot be kept
 *   suggest(text, at, L, C)  -> { start, end, items: [{ text, about }] }    what may stand at the caret
 *   analyzeSeries(method, series, policy, say) -> the method's facts, each { value, text }
 */
import { lattice, leastCalls, bucketOf, shift, median, presence } from './gcp-api-traffic.mjs';
import { fmt, moment, windowText } from './common.mjs';

// ---- the lexer: one line at a time, every token with its place in the whole text

/** @typedef {{ kind: string, text: string, start: number, end: number, value?: any, unit?: string, message?: string }} Token */

/** @param {string} line @param {number} base the line's offset in the text */
function lexLine(line, base) {
  /** @type {Token[]} */
  const out = [];
  let i = 0;
  while (i < line.length) {
    if (/\s/.test(line[i])) { i += 1; continue; }
    const rest = line.slice(i);
    const at = (/** @type {string} */ kind, /** @type {string} */ text, extra = {}) => { out.push({ kind, text, start: base + i, end: base + i + text.length, ...extra }); i += text.length; };
    let m;
    if (line[i] === '#') { at('comment', rest); break; }
    if (line[i] === '"') {
      let j = i + 1, value = '';
      while (j < line.length && line[j] !== '"') { if (line[j] === '\\' && j + 1 < line.length) { value += line[j + 1]; j += 2; } else { value += line[j]; j += 1; } }
      if (j >= line.length) { at('error', rest, { message: 'unclosed' }); break; }
      at('string', line.slice(i, j + 1), { value });
      continue;
    }
    if ((m = /^https?:\/\/[^\s"]+/.exec(rest))) { at('url', m[0], { value: m[0] }); continue; }
    if ((m = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})/.exec(rest))) { at('time', m[0], { value: m[0] }); continue; }
    if ((m = /^(\d+(?:\.\d+)?)(ms|us|s|m|h|d|%|\/h|\/s)?(?![A-Za-z0-9_])/.exec(rest))) { at('number', m[0], { value: Number(m[1]), unit: m[2] ?? null }); continue; }
    if ((m = /^(!=|=~|!~|<=|>=|=|<|>)/.exec(rest))) { at('op', m[0], { value: m[0] }); continue; }
    if ((m = /^[,()]/.exec(rest))) { at('punct', m[0], { value: m[0] }); continue; }
    if ((m = /^[A-Za-z_][A-Za-z0-9_./-]*/.exec(rest))) { at('word', m[0], { value: m[0] }); continue; }
    at('error', rest.split(/\s/)[0], { message: 'unknown' });
  }
  return out;
}

/** Every line of a text with its tokens. @param {string} text */
function lines(text) {
  const out = [];
  let base = 0;
  for (const [n, line] of text.split('\n').entries()) { out.push({ n: n + 1, base, text: line, tokens: lexLine(line, base) }); base += line.length + 1; }
  return out;
}

// ---- the parser

/**
 * A probe's text, read: its structured form when it holds, every error and warning at its place, and every token with its kind for drawing.
 * @param {string} text @param {any} L the language @param {any} C the catalogue
 */
export function parse(text, L, C) {
  /** @type {{ start: number, end: number, line: number, col: number, message: string, expected?: string[] }[]} */
  const errors = [], warnings = [];
  /** @type {{ kind: string, start: number, end: number }[]} */
  const tokens = [];
  /** @type {any} */
  const p = { expect: [] };
  /** @type {Record<string, { start: number, end: number }>} */
  const spans = {};
  const all = lines(text);
  const place = (/** @type {number} */ start) => { const l = all.findLast((x) => x.base <= start) ?? all[0]; return { line: l.n, col: start - l.base + 1 }; };
  const err = (/** @type {{ start: number, end: number }} */ t, /** @type {string} */ message, /** @type {string[]} */ expected = [], list = errors) => list.push({ start: t.start, end: Math.max(t.end, t.start + 1), ...place(t.start), message, ...(expected.length ? { expected } : {}) });
  const clauseNames = Object.keys(L.clauses);

  for (const ln of all) {
    const toks = ln.tokens.filter((t) => t.kind !== 'comment');
    for (const t of ln.tokens) tokens.push({ kind: t.kind === 'word' ? (t === toks[0] && clauseNames.includes(t.text) ? 'clause' : L.words.includes(t.text) ? 'keyword' : 'word') : t.kind, start: t.start, end: t.end });
    if (!toks.length) continue;
    const bad = toks.find((t) => t.kind === 'error');
    if (bad) { err(bad, bad.message === 'unclosed' ? 'This string is not closed: end it with ".' : `“${bad.text}” is not a word of the language.`); continue; }
    const head = toks[0];
    if (head.kind !== 'word' || !clauseNames.includes(head.text)) { err(head, `A line starts with a clause, not “${head.text}”.`, clauseNames); continue; }
    const clause = head.text;
    if (p[clause] !== undefined && !L.repeatable.includes(clause)) { err(head, `“${clause}” is said once.`); continue; }
    spans[clause] = { start: head.start, end: ln.base + ln.text.length };
    let i = 1;
    const peek = () => toks[i];
    const end = { start: ln.base + ln.text.length, end: ln.base + ln.text.length + 1, kind: 'end', text: '' };
    /** Take a token of a kind (and, for a word, one of the words given); otherwise an error naming what was expected. */
    const take = (/** @type {string} */ kind, /** @type {string[]} */ words = [], /** @type {string} */ what = '') => {
      const t = toks[i] ?? end;
      if (t.kind === kind && (!words.length || words.includes(t.text))) { i += 1; return t; }
      throw Object.assign(new Error(`${clause}: ${what || (words.length ? words.join(' or ') : kind)} is expected${t.kind === 'end' ? ' here' : `, not “${t.text}”`}.`), { at: t, expected: words });
    };
    const list = (/** @type {() => any} */ one) => { const out = [one()]; while (peek()?.kind === 'punct' && peek()?.text === ',') { i += 1; out.push(one()); } return out; };
    const value = () => {
      const t = peek() ?? end;
      if (t.kind === 'string') { i += 1; return { value: t.value }; }
      if (t.kind === 'number') { i += 1; return t.unit ? { value: t.value, unit: t.unit } : { value: t.value }; }
      if (t.kind === 'word') { i += 1; return { value: t.text }; }
      throw Object.assign(new Error(`${clause}: a value is expected${t.kind === 'end' ? ' here' : `, not “${t.text}”`}.`), { at: t, expected: [] });
    };
    try {
      switch (clause) {
        case 'probe': {
          const id = take('word', [], 'the probe’s id');
          if (!/^[a-z][a-z0-9-]*$/.test(id.text)) err(id, 'An id is lowercase letters, digits and hyphens, starting with a letter.');
          p.id = id.text;
          p.title = peek()?.kind === 'string' ? take('string').value : p.id;
          break;
        }
        case 'from': {
          const kind = take('word', Object.keys(L.sources), 'what it reads');
          if (kind.text === 'metric') {
            const metric = take('word', [], 'a metric type');
            take('word', ['on']);
            const resource = take('word', [], 'a monitored resource type');
            p.source = { kind: 'metric', metric: metric.text, resource: resource.text };
            spans.metric = metric; spans.resource = resource;
          } else if (kind.text === 'request') {
            const verb = take('word', L.verbs, 'a method');
            const url = take('url', [], 'an https address');
            p.source = { kind: 'request', method: verb.text, url: url.value };
          } else p.source = { kind: kind.text };
          break;
        }
        case 'where': {
          p.where = [];
          do {
            const field = take('word', [], 'a field');
            const op = peek()?.kind === 'word' && peek()?.text === 'in' ? take('word', ['in']) : take('op', [], 'an operator');
            if (op.text === 'in') {
              take('punct', ['('], '(');
              const values = list(value).map((v) => v.value);
              take('punct', [')'], ')');
              p.where.push({ field: field.text, op: 'in', values });
            } else p.where.push({ field: field.text, op: op.text, ...value() });
            spans[`where.${p.where.length - 1}`] = { start: field.start, end: toks[i - 1].end };
          } while (peek()?.kind === 'word' && peek()?.text === 'and' && (i += 1));
          break;
        }
        case 'window': {
          if (peek()?.kind === 'word' && peek()?.text === 'last') { i += 1; const d = take('number', [], 'a duration'); p.window = { last: `${d.value}${d.unit ?? ''}` }; spans.windowLast = d; }
          else { const a = take('time', [], '“last” or a time'); take('word', ['to']); const b = take('time', [], 'a time'); p.window = { from: a.value, to: b.value }; }
          break;
        }
        case 'align': {
          const a = take('word', Object.keys(L.aligners), 'an aligner');
          take('word', ['every']);
          const d = take('number', [], 'a duration');
          p.align = { aligner: a.text, every: `${d.value}${d.unit ?? ''}` };
          spans.aligner = a; spans.alignEvery = d;
          break;
        }
        case 'reduce': {
          const reducers = list(() => take('word', Object.keys(L.reducers), 'a reducer').text);
          const by = peek()?.kind === 'word' && peek()?.text === 'by' ? (i += 1, list(() => take('word', [], 'a label').text)) : [];
          p.reduce = { reducers, by };
          break;
        }
        case 'count': {
          take('word', ['every']);
          const d = take('number', [], 'a duration');
          const by = peek()?.kind === 'word' && peek()?.text === 'by' ? (i += 1, list(() => take('word', [], 'a field').text)) : [];
          p.count = { every: `${d.value}${d.unit ?? ''}`, by };
          spans.countEvery = d;
          break;
        }
        case 'take': { take('word', ['slowest']); const n = take('number', [], 'how many'); p.take = { slowest: n.value }; break; }
        case 'repeat': {
          const n = take('number', [], 'how many');
          take('word', ['every']);
          const d = take('number', [], 'a duration');
          take('word', ['from']);
          const regions = list(() => take('word', Object.keys(L.regions), 'a region').text);
          p.repeat = { n: n.value, every: `${d.value}${d.unit ?? ''}`, from: regions };
          spans.repeatEvery = d;
          break;
        }
        case 'measure': p.measure = list(() => take('word', Object.keys(L.phases), 'a phase').text); break;
        case 'analyze': p.analyze = list(() => take('word', [], 'a method').text); spans.analyze = { start: toks[1]?.start ?? head.start, end: toks.at(-1)?.end ?? head.end }; break;
        case 'expect': {
          const stat = take('word', [...Object.keys(L.stats), ...Object.keys(L.phases)], 'what to expect of');
          const pct = peek()?.kind === 'word' && L.percentiles.includes(peek()?.text) ? take('word').text : null;
          /** @type {any} */
          const e = { stat: stat.text, ...(pct ? { percentile: pct } : {}) };
          if (peek()?.kind === 'word' && peek()?.text === 'between') { i += 1; const a = value(); take('word', ['and']); const b = value(); e.between = [a, b]; }
          else { e.op = take('op', [], 'an operator').text; Object.assign(e, value()); }
          spans[`expect.${p.expect.length}`] = { start: head.start, end: ln.base + ln.text.length };
          p.expect.push(e);
          break;
        }
        case 'keep': { take('word', ['as']); p.keep = take('word', Object.keys(L.keeps), 'what to keep it as').text; spans.keep = head; break; }
      }
      if (i < toks.length) err(toks[i], `${clause}: “${toks[i].text}” is more than the clause says.`);
    } catch (e) {
      const x = /** @type {any} */ (e);
      if (!x.at) throw e;
      err(x.at, x.message, x.expected);
    }
  }
  if (!p.expect.length) delete p.expect;
  if (errors.length) return { probe: null, errors: errors.sort((a, b) => a.start - b.start), warnings, tokens };

  // What the language holds beyond the grammar: the order of clauses, what each source needs and allows, and every name against the catalogue.
  const whole = { start: 0, end: Math.max(1, text.length) };
  const first = all.find((l) => l.tokens.some((t) => t.kind !== 'comment'));
  if (!p.id) err(whole, 'A probe starts with: probe <id> "<title>".', ['probe']);
  else if (first?.tokens[0]?.text !== 'probe') err(spans.probe, 'The probe line comes first.');
  if (!p.source) { err(whole, 'A probe says what it reads: from metric, logs, traces or request.', ['from']); return { probe: null, errors, warnings, tokens }; }
  const src = p.source.kind;
  for (const c of Object.keys(L.clauses)) if (p[c] !== undefined && c !== 'probe' && c !== 'from' && !L.clauses[c].sources.includes(src)) err(spans[c] ?? whole, `A probe from ${src} has no “${c}” clause.`);
  for (const c of L.sources[src].requires) if (p[c] === undefined) err({ start: text.length, end: text.length + 1 }, `A probe from ${src} needs a “${c}” line: ${L.clauses[c].syntax}.`, [c]);
  const seconds = (/** @type {string} */ d) => { const m = /^(\d+(?:\.\d+)?)(s|m|h|d)$/.exec(d); return m ? Number(m[1]) * L.durations[m[2]] : null; };
  for (const [k, d] of [['windowLast', p.window?.last], ['alignEvery', p.align?.every], ['countEvery', p.count?.every], ['repeatEvery', p.repeat?.every]]) if (d !== undefined && seconds(/** @type {string} */ (d)) === null) err(spans[/** @type {string} */ (k)], `${d} is not a duration: a number and s, m, h or d.`);
  if (p.window?.from && !(Date.parse(p.window.from) < Date.parse(p.window.to))) err(spans.window, 'The window’s first time comes before its second.');

  if (src === 'metric') {
    const sig = signalOf(C, p.source.metric, p.source.resource);
    if (!L.labels[p.source.resource]) err(spans.resource, `${p.source.resource} is not a monitored resource the language knows.`, Object.keys(L.labels));
    if (!sig) warn(spans.metric, `${p.source.metric} on ${p.source.resource} is not in the catalogue; the request is still made as written.`);
    const kind = sig?.kind;
    if (kind && p.align && !L.aligners[p.align.aligner].kinds.includes(kind)) err(spans.aligner, `A ${kind} is not aligned by ${p.align.aligner}; it takes ${Object.entries(L.aligners).filter(([, a]) => /** @type {any} */ (a).kinds.includes(kind)).map(([n]) => n).join(', ')}.`);
    for (const r of p.reduce?.reducers ?? []) if (p.align && !L.reducers[r].after.includes(p.align.aligner)) err(spans.reduce, `${r} does not follow align ${p.align.aligner}.`);
    const fields = [...(p.where ?? []).map((/** @type {any} */ w, /** @type {number} */ k) => [w.field, spans[`where.${k}`]]), ...(p.reduce?.by ?? []).map((/** @type {string} */ b) => [b, spans.reduce])];
    for (const [f, at] of fields) if (L.labels[p.source.resource] && !fieldOf(L, p.source.resource, f)) err(at, `${f} is not a label of ${p.source.resource}. Its labels: ${[...L.labels[p.source.resource].resource, ...L.labels[p.source.resource].metric].join(', ')}.`);
    for (const w of p.where ?? []) if (['<', '<=', '>', '>='].includes(w.op)) err(spans.where, `A label is compared by =, !=, =~, !~ or in, not ${w.op}.`);
  }
  if (src === 'logs') for (const w of p.where ?? []) if (w.op === 'in') err(spans.where, 'A log field is compared one value at a time; write it with and.');
  if (src === 'traces') for (const [k, w] of (p.where ?? []).entries()) { const f = L.traceFields[w.field]; if (!f) err(spans[`where.${k}`], `${w.field} is not a field of a trace: ${Object.keys(L.traceFields).join(', ')}.`); else if (!f.ops[w.op]) err(spans[`where.${k}`], `${w.field} is compared by ${Object.keys(f.ops).join(' or ')}.`); }
  for (const m of p.analyze ?? []) if (!ANALYZERS[m]) err(spans.analyze, `${m} is not a method a probe can run: ${Object.keys(ANALYZERS).join(', ')}.`);
  for (const [k, e] of (p.expect ?? []).entries()) {
    const at = spans[`expect.${k}`];
    const phase = L.phases[e.stat] !== undefined;
    if (src === 'request' && !phase) err(at, `A request's expectation names a phase: ${Object.keys(L.phases).join(', ')}.`);
    if (src !== 'request' && phase) err(at, `${e.stat} is a phase of a request; a series has ${Object.keys(L.stats).join(', ')}.`);
    if (phase && !e.percentile) err(at, `Say which percentile of ${e.stat}: ${L.percentiles.join(', ')}.`);
    if (phase && !(p.measure ?? []).includes(e.stat)) err(at, `${e.stat} is not measured; add it to “measure”.`);
    for (const v of e.between ?? [e]) if (v.unit && !L.units[v.unit] && !L.durations[v.unit]) err(at, `${v.unit} is not a unit.`);
  }
  if (p.keep) {
    const k = L.keeps[p.keep];
    if (k.source !== src) err(spans.keep, `A probe from ${src} is not kept as ${p.keep}; it is kept as ${Object.entries(L.keeps).filter(([, x]) => /** @type {any} */ (x).source === src).map(([n]) => n).join(', ') || 'nothing'}.`);
    else if (p.keep === 'uptime' && (p.repeat?.from.length ?? 0) < k['least-regions']) err(spans.keep, `An uptime check runs from at least ${k['least-regions']} regions.`);
    else if (p.keep === 'alert' && !(p.expect ?? []).some((/** @type {any} */ e) => L.stats[e.stat]?.point)) err(spans.keep, `An alert checks each point: expect ${Object.entries(L.stats).filter(([, s]) => /** @type {any} */ (s).point).map(([n]) => n).join(', ')} of it.`);
  }
  errors.sort((a, b) => a.start - b.start);
  return { probe: errors.length ? null : p, errors, warnings, tokens };

  /** @param {any} t @param {string} message */
  function warn(t, message) { err(t, message, [], warnings); }
}

/** The catalogue's signal for a metric on a resource, with its product. @param {any} C @param {string} metric @param {string} resource */
export function signalOf(C, metric, resource) {
  for (const [pid, p] of Object.entries(C.products)) for (const [sid, s] of Object.entries(/** @type {any} */ (p).signals)) if (/** @type {any} */ (s).metric === metric && /** @type {any} */ (s).resource === resource) return { ...(/** @type {any} */ (s)), product: pid, id: sid };
  return null;
}
/** A field of a metric probe as Cloud Monitoring names it, or null. @param {any} L @param {string} resource @param {string} f */
export function fieldOf(L, resource, f) {
  const known = L.labels[resource];
  let m;
  if ((m = /^(resource|metric)\.(?:labels\.)?([a-z_]+)$/.exec(f))) return `${m[1]}.labels.${m[2]}`;
  if (!known) return null;
  if (known.resource.includes(f)) return `resource.labels.${f}`;
  if (known.metric.includes(f)) return `metric.labels.${f}`;
  return null;
}

// ---- the canonical text

/** @param {{ value: any, unit?: string }} v */
const valueText = (v) => (typeof v.value === 'number' ? `${v.value}${v.unit ?? ''}` : /^[A-Za-z_][A-Za-z0-9_./-]*$/.test(v.value) && !/^\d/.test(v.value) ? JSON.stringify(v.value) : JSON.stringify(v.value));
/** A probe's canonical text: its clauses in the language's order, one a line. @param {any} p @param {any} L */
export function print(p, L) {
  const out = [];
  for (const c of L.order) {
    const x = p[c === 'probe' ? 'id' : c === 'from' ? 'source' : c];
    if (x === undefined) continue;
    switch (c) {
      case 'probe': out.push(`probe ${p.id} ${JSON.stringify(p.title)}`); break;
      case 'from': out.push(x.kind === 'metric' ? `from metric ${x.metric} on ${x.resource}` : x.kind === 'request' ? `from request ${x.method} ${x.url}` : `from ${x.kind}`); break;
      case 'where': out.push(`where ${x.map((/** @type {any} */ w) => (w.op === 'in' ? `${w.field} in (${w.values.map((/** @type {any} */ v) => JSON.stringify(v)).join(', ')})` : `${w.field} ${w.op} ${valueText(w)}`)).join(' and ')}`); break;
      case 'window': out.push(x.last ? `window last ${x.last}` : `window ${x.from} to ${x.to}`); break;
      case 'align': out.push(`align ${x.aligner} every ${x.every}`); break;
      case 'reduce': out.push(`reduce ${x.reducers.join(', ')}${x.by.length ? ` by ${x.by.join(', ')}` : ''}`); break;
      case 'count': out.push(`count every ${x.every}${x.by.length ? ` by ${x.by.join(', ')}` : ''}`); break;
      case 'take': out.push(`take slowest ${x.slowest}`); break;
      case 'repeat': out.push(`repeat ${x.n} every ${x.every} from ${x.from.join(', ')}`); break;
      case 'measure': out.push(`measure ${x.join(', ')}`); break;
      case 'analyze': out.push(`analyze ${x.join(', ')}`); break;
      case 'expect': for (const e of x) out.push(`expect ${e.stat}${e.percentile ? ` ${e.percentile}` : ''} ${e.between ? `between ${valueText(e.between[0])} and ${valueText(e.between[1])}` : `${e.op} ${valueText(e)}`}`); break;
      case 'keep': out.push(`keep as ${x}`); break;
    }
  }
  return out.join('\n');
}

// ---- compiling to Google's requests

const seconds = (/** @type {any} */ L, /** @type {string} */ d) => { const m = /^(\d+(?:\.\d+)?)(s|m|h|d)$/.exec(d); return m ? Number(m[1]) * L.durations[m[2]] : 0; };
/** A probe's window as two moments, a `last` window ending at `at`. @param {any} p @param {any} L @param {string} at */
export function windowOf(p, L, at) {
  if (!p.window) return null;
  if (p.window.from) return { startTime: new Date(p.window.from).toISOString(), endTime: new Date(p.window.to).toISOString() };
  const end = new Date(at).getTime();
  return { startTime: new Date(end - seconds(L, p.window.last) * 1000).toISOString(), endTime: new Date(end).toISOString() };
}
const quote = (/** @type {any} */ v) => JSON.stringify(String(v));

/**
 * The requests a probe makes, as Google's APIs take them.
 * @param {any} p @param {any} L @param {any} C @param {string} at the moment a `last` window ends
 */
export function compile(p, L, C, at) {
  const interval = windowOf(p, L, at);
  if (p.source.kind === 'metric') {
    const sig = signalOf(C, p.source.metric, p.source.resource);
    const conds = (p.where ?? []).map((/** @type {any} */ w) => {
      const f = fieldOf(L, p.source.resource, w.field);
      if (w.op === 'in') return `${f} = one_of(${w.values.map(quote).join(', ')})`;
      if (w.op === '=~') return `${f} = monitoring.regex.full_match(${quote(w.value)})`;
      if (w.op === '!~') return `NOT ${f} = monitoring.regex.full_match(${quote(w.value)})`;
      return `${f} ${w.op} ${quote(w.value)}`;
    });
    const filter = [`metric.type="${p.source.metric}"`, `resource.type="${p.source.resource}"`, ...conds].join(' AND ');
    const groupByFields = p.reduce.by.map((/** @type {string} */ b) => fieldOf(L, p.source.resource, b));
    const requests = p.reduce.reducers.map((/** @type {string} */ r) => ({ name: 'projects.timeSeries.list', filter, 'interval.startTime': interval?.startTime, 'interval.endTime': interval?.endTime, 'aggregation.alignmentPeriod': `${seconds(L, p.align.every)}s`, 'aggregation.perSeriesAligner': L.aligners[p.align.aligner].api, 'aggregation.crossSeriesReducer': L.reducers[r].api, 'aggregation.groupByFields': groupByFields }));
    return { kind: 'metric', kindOfMetric: sig?.kind ?? null, unit: sig?.unit ?? null, filter, groupByFields, requests, promql: promqlOf(p, L, sig) };
  }
  if (p.source.kind === 'logs') {
    const conds = (p.where ?? []).map((/** @type {any} */ w) => `${w.field}${w.op === '=' ? '=' : ` ${w.op} `}${typeof w.value === 'number' ? w.value : quote(w.value)}`.replace(/ (=~|!~|!=) /, '$1'));
    const filter = [...conds, ...(interval ? [`timestamp>="${interval.startTime}"`, `timestamp<"${interval.endTime}"`] : [])].join(' AND ');
    return { kind: 'logs', filter, requests: [{ name: 'entries.list', resourceNames: ['projects/{project}'], filter, orderBy: 'timestamp asc', pageSize: 1000 }], count: p.count };
  }
  if (p.source.kind === 'traces') {
    const filter = (p.where ?? []).map((/** @type {any} */ w) => L.traceFields[w.field].ops[w.op].replace('{v}', typeof w.value === 'number' ? `${w.value}${w.unit ?? ''}` : w.value)).join(' ');
    return { kind: 'traces', filter, requests: [{ name: 'projects.traces.list', filter, startTime: interval?.startTime, endTime: interval?.endTime, orderBy: 'duration desc', pageSize: p.take.slowest, view: 'COMPLETE' }] };
  }
  const u = new URL(p.source.url);
  return { kind: 'request', requests: [{ name: 'request', method: p.source.method, host: u.host, path: `${u.pathname}${u.search}`, port: u.port ? Number(u.port) : u.protocol === 'https:' ? 443 : 80, tls: u.protocol === 'https:', times: p.repeat.n, everySeconds: seconds(L, p.repeat.every), regions: p.repeat.from.map((/** @type {string} */ r) => L.regions[r]), measure: p.measure }] };
}

/** The same series in PromQL, where Cloud Monitoring's PromQL can say it. @param {any} p @param {any} L @param {any} sig */
function promqlOf(p, L, sig) {
  const [domain, ...rest] = p.source.metric.split('/');
  const name = domain === 'prometheus.googleapis.com' ? rest.slice(0, -1).join('_') : `${domain.replace(/\./g, '_')}:${rest.join('_').replace(/\./g, '_')}`;
  const sel = [`monitored_resource="${p.source.resource}"`, ...(p.where ?? []).map((/** @type {any} */ w) => {
    const f = String(fieldOf(L, p.source.resource, w.field)).replace(/^(resource|metric)\.labels\./, '');
    if (w.op === 'in') return `${f}=~"${w.values.map((/** @type {any} */ v) => String(v).replace(/[.]/g, '\\\\.')).join('|')}"`;
    return `${f}${w.op === '=' ? '=' : w.op}${quote(w.value)}`;
  })].join(', ');
  const by = p.reduce.by.map((/** @type {string} */ b) => String(fieldOf(L, p.source.resource, b)).replace(/^(resource|metric)\.labels\./, ''));
  const range = p.align.every;
  const kind = sig?.kind;
  return p.reduce.reducers.map((/** @type {string} */ r) => {
    if (kind === 'distribution' && /^p\d+$/.test(r)) return `histogram_quantile(${Number(r.slice(1)) / 100}, sum by (${['le', ...by].join(', ')}) (rate(${name}_bucket{${sel}}[${range}])))`;
    const agg = { sum: 'sum', mean: 'avg', max: 'max', min: 'min', count: 'count', none: '' }[/** @type {string} */ (r)];
    if (agg === undefined) return null;
    const inner = kind === 'count' ? `${p.align.aligner === 'rate' ? 'rate' : 'increase'}(${name}{${sel}}[${range}])` : `${{ mean: 'avg', max: 'max', min: 'min', sum: 'sum' }[/** @type {string} */ (p.align.aligner)] ?? 'avg'}_over_time(${name}{${sel}}[${range}])`;
    return agg ? `${agg}${by.length ? ` by (${by.join(', ')})` : ''} (${inner})` : inner;
  }).filter(Boolean).join('\n') || null;
}

// ---- keeping a probe as infrastructure code

const hclName = (/** @type {string} */ id) => id.replace(/-/g, '_');
/** @param {any} p @param {any} L @param {any} C @param {any} compiled */
export function keepOf(p, L, C, compiled) {
  const kind = p.keep ?? Object.keys(L.keeps).find((k) => L.keeps[k].source === p.source.kind);
  if (!kind) return { why: 'traces' };
  const k = L.keeps[kind];
  const name = hclName(p.id);
  if (kind === 'alert') {
    const points = (p.expect ?? []).filter((/** @type {any} */ e) => L.stats[e.stat]?.point);
    if (!points.length) return { kind, resource: k.resource, why: 'points' };
    const req = compiled.requests[0];
    const inverse = /** @type {Record<string, string>} */ ({ '<': 'COMPARISON_GT', '<=': 'COMPARISON_GT', '>': 'COMPARISON_LT', '>=': 'COMPARISON_LT', '=': 'COMPARISON_NE', '!=': 'COMPARISON_EQ' });
    const conditions = points.flatMap((/** @type {any} */ e) => (e.between ? [{ e, cmp: 'COMPARISON_LT', v: e.between[0] }, { e, cmp: 'COMPARISON_GT', v: e.between[1] }] : [{ e, cmp: inverse[e.op], v: e }]));
    const hcl = [
      `resource "${k.resource}" "${name}" {`,
      `  display_name = ${JSON.stringify(p.title)}`,
      '  combiner     = "OR"',
      ...conditions.flatMap(({ e, cmp, v }) => {
        const threshold = alertValue(L, v, compiled.unit, p.align.aligner);
        return [
          '  conditions {',
          `    display_name = ${JSON.stringify(`${e.stat} ${e.between ? `between ${valueText(e.between[0])} and ${valueText(e.between[1])}` : `${e.op} ${valueText(e)}`}`)}`,
          '    condition_threshold {',
          `      filter          = ${JSON.stringify(compiled.filter)}`,
          `      comparison      = "${cmp}"`,
          `      threshold_value = ${threshold}`,
          `      duration        = "${req['aggregation.alignmentPeriod']}"`,
          '      aggregations {',
          `        alignment_period     = "${req['aggregation.alignmentPeriod']}"`,
          `        per_series_aligner   = "${req['aggregation.perSeriesAligner']}"`,
          `        cross_series_reducer = "${req['aggregation.crossSeriesReducer']}"`,
          ...(req['aggregation.groupByFields'].length ? [`        group_by_fields      = ${JSON.stringify(req['aggregation.groupByFields'])}`] : []),
          '      }',
          '    }',
          '  }',
        ];
      }),
      '}',
    ];
    return { kind, resource: k.resource, hcl: hcl.join('\n') };
  }
  if (kind === 'uptime') {
    const r = compiled.requests[0];
    if (r.regions.length < k['least-regions']) return { kind, resource: k.resource, why: 'regions' };
    const period = k.periods.find((/** @type {number} */ s) => s >= r.everySeconds) ?? k.periods.at(-1);
    const hcl = [
      `resource "${k.resource}" "${name}" {`,
      `  display_name     = ${JSON.stringify(p.title)}`,
      '  timeout          = "10s"',
      `  period           = "${period}s"`,
      `  selected_regions = ${JSON.stringify(r.regions)}`,
      '  http_check {',
      `    request_method = "${r.method}"`,
      `    path           = ${JSON.stringify(r.path)}`,
      `    port           = ${r.port}`,
      `    use_ssl        = ${r.tls}`,
      `    validate_ssl   = ${r.tls}`,
      '  }',
      '  monitored_resource {',
      '    type   = "uptime_url"',
      '    labels = {',
      '      project_id = var.project',
      `      host       = ${JSON.stringify(r.host)}`,
      '    }',
      '  }',
      '}',
    ];
    return { kind, resource: k.resource, hcl: hcl.join('\n'), period };
  }
  const keyOf = (/** @type {string} */ f) => f.split('.').at(-1)?.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase() ?? f;
  const filter = compiled.filter.replace(/ AND timestamp>=.*$/, '');
  const hcl = [
    `resource "${k.resource}" "${name}" {`,
    `  name   = "${p.id}"`,
    `  filter = ${JSON.stringify(filter)}`,
    '  metric_descriptor {',
    '    metric_kind = "DELTA"',
    '    value_type  = "INT64"',
    ...(p.count.by).flatMap((/** @type {string} */ f) => ['    labels {', `      key        = "${keyOf(f)}"`, '      value_type = "STRING"', '    }']),
    '  }',
    ...(p.count.by.length ? ['  label_extractors = {', ...p.count.by.map((/** @type {string} */ f) => `    "${keyOf(f)}" = "EXTRACT(${f})"`), '  }'] : []),
    '}',
  ];
  return { kind, resource: k.resource, hcl: hcl.join('\n') };
}
/** An expectation's value as the alert's threshold, in the metric's own unit (a rate a second; a time in the metric's time unit). @param {any} L @param {any} v @param {string | null} unit @param {string} aligner */
function alertValue(L, v, unit, aligner) {
  const u = v.unit ? L.units[v.unit] : null;
  let x = v.value;
  if (u?.kind === 'time' && unit && L.units[unit]?.kind === 'time') x = (v.value * u.ms) / L.units[unit].ms;
  else if (u?.kind === 'rate' && aligner === 'rate') x = (v.value * u.perHour) / 3600;
  else if (u?.kind === 'share') x = v.value * u.share;
  return Number(x.toPrecision(6));
}

// ---- what may stand at the caret

/**
 * What may be written at a place in the text: the clauses a line may start with, or the words, fields, metrics, aligners, reducers, methods, stats or
 * kinds a clause takes there, each with what it means; and the stretch of text a choice replaces.
 * @param {string} text @param {number} at @param {any} L @param {any} C
 */
export function suggest(text, at, L, C) {
  const all = lines(text);
  const ln = all.findLast((l) => l.base <= at) ?? all[0];
  const toks = ln.tokens.filter((t) => t.kind !== 'comment');
  // The word at the caret is being written, unless it is a whole word of the language already: then what comes after it is suggested.
  const touching = toks.find((t) => t.start < at && at <= t.end && t.kind === 'word');
  const whole = touching && at === touching.end && (L.words.includes(touching.text) || (touching === toks[0] && L.clauses[touching.text]));
  const cur = whole ? undefined : touching;
  const before = toks.filter((t) => t.end <= (cur ? cur.start : at));
  const start = cur ? cur.start : at, end = cur ? cur.end : at;
  const prefix = cur ? text.slice(cur.start, at) : '';
  const gap = !cur && at > 0 && !/\s/.test(text[at - 1]) ? ' ' : '';
  const parsed = parse(text, L, C);
  /** @type {any} */
  const p = parsed.probe ?? partial(text, L);
  const src = p.source?.kind;
  /** @type {{ text: string, about: string }[]} */
  let items = [];
  const last = before.at(-1)?.text;
  const clause = before[0]?.text;
  if (!before.length) {
    const used = new Set(all.filter((l) => l !== ln).map((l) => l.tokens[0]?.text));
    items = L.order.filter((/** @type {string} */ c) => (!used.has(c) || L.repeatable.includes(c)) && (!src || c === 'probe' || c === 'from' || L.clauses[c].sources.includes(src))).map((/** @type {string} */ c) => ({ text: `${c} `, about: L.clauses[c].syntax }));
  } else if (clause === 'from') {
    if (before.length === 1) items = Object.entries(L.sources).map(([k, s]) => ({ text: `${k} `, about: /** @type {any} */ (s).about }));
    else if (last === 'metric') items = Object.values(C.products).flatMap((pr) => Object.values(/** @type {any} */ (pr).signals).map((s) => ({ text: `${/** @type {any} */ (s).metric} on ${/** @type {any} */ (s).resource}`, about: `${/** @type {any} */ (pr).short}: ${/** @type {any} */ (s).label}` })));
    else if (last === 'request') items = L.verbs.map((/** @type {string} */ v) => ({ text: `${v} `, about: v }));
  } else if (clause === 'where' || ((clause === 'reduce' || clause === 'count') && before.some((t) => t.text === 'by'))) {
    const fieldPlace = clause === 'where' ? (last === 'where' || last === 'and') : (last === 'by' || last === ',');
    if (fieldPlace) {
      if (src === 'metric' && L.labels[p.source?.resource]) items = [...L.labels[p.source.resource].resource.map((/** @type {string} */ f) => ({ text: f, about: `resource.labels.${f}` })), ...L.labels[p.source.resource].metric.map((/** @type {string} */ f) => ({ text: f, about: `metric.labels.${f}` }))];
      else if (src === 'logs') items = L.logFields.map((/** @type {string} */ f) => ({ text: f, about: 'LogEntry' }));
      else if (src === 'traces') items = Object.entries(L.traceFields).map(([f, x]) => ({ text: f, about: /** @type {any} */ (x).about }));
    } else if (clause === 'where' && before.at(-1)?.kind === 'word') items = Object.entries(L.ops).map(([o, x]) => ({ text: `${o} `, about: /** @type {any} */ (x).about }));
  } else if (clause === 'align') {
    if (before.length === 1) { const kind = src === 'metric' ? signalOf(C, p.source.metric, p.source.resource)?.kind : null; items = Object.entries(L.aligners).filter(([, a]) => !kind || /** @type {any} */ (a).kinds.includes(kind)).map(([n, a]) => ({ text: `${n} every `, about: /** @type {any} */ (a).about })); }
  } else if (clause === 'reduce') {
    if (last === 'reduce' || last === ',') items = Object.entries(L.reducers).filter(([, r]) => !p.align || /** @type {any} */ (r).after.includes(p.align.aligner)).map(([n, r]) => ({ text: n, about: /** @type {any} */ (r).about }));
    else items = [{ text: ' by ', about: L.clauses.reduce.syntax }];
  } else if (clause === 'window' && before.length === 1) items = [{ text: 'last 1d', about: L.clauses.window.about }, { text: 'last 14d', about: L.clauses.window.about }];
  else if (clause === 'analyze') items = Object.keys(ANALYZERS).map((m) => ({ text: m, about: m }));
  else if (clause === 'expect' && before.length === 1) items = (src === 'request' ? Object.entries(L.phases).map(([k, v]) => ({ text: `${k} p95 `, about: /** @type {string} */ (v) })) : Object.entries(L.stats).map(([k, v]) => ({ text: `${k} `, about: /** @type {any} */ (v).about })));
  else if (clause === 'keep') items = before.length === 1 ? [{ text: 'as ', about: L.clauses.keep.about }] : Object.entries(L.keeps).filter(([, k]) => !src || /** @type {any} */ (k).source === src).map(([n, k]) => ({ text: n, about: /** @type {any} */ (k).about }));
  else if (clause === 'repeat' && (last === 'from' || last === ',')) items = Object.keys(L.regions).map((r) => ({ text: r, about: L.regions[r] }));
  else if (clause === 'measure') items = Object.entries(L.phases).map(([k, v]) => ({ text: k, about: /** @type {string} */ (v) }));
  if (prefix) items = items.filter((x) => x.text.toLowerCase().startsWith(prefix.toLowerCase()) && x.text.trim() !== prefix);
  return { start, end, items: items.slice(0, 40).map((x) => ({ ...x, text: `${gap}${x.text}` })) };
}
/** What can be read of a text that does not hold yet: its source, for suggestions. @param {string} text @param {any} L */
function partial(text, L) {
  /** @type {any} */
  const p = {};
  for (const ln of lines(text)) {
    const t = ln.tokens;
    if (t[0]?.text === 'from' && t[1]) p.source = t[1].text === 'metric' ? { kind: 'metric', metric: t[2]?.text, resource: t[4]?.text } : { kind: t[1].text };
    if (t[0]?.text === 'align' && t[1] && L.aligners[t[1].text]) p.align = { aligner: t[1].text };
  }
  return p;
}

// ---- the methods a probe runs on a series it read

/**
 * A series as the methods read it: its values in its unit (calls an hour, or ms), each window's start, the window's length in seconds, and, for a
 * latency read at its median, the same values in seconds (the bucket arithmetic needs them).
 * @typedef {{ kind: 'count' | 'latency' | 'other', values: (number | null)[], starts: string[], step: number, seconds?: (number | null)[], recovery?: { fits: number, checked: number } }} Series
 */
/** @type {Record<string, (s: Series, policy: any, say: (k: string, f?: any) => string) => Record<string, { value: number, text: string }>>} */
export const ANALYZERS = {
  period(s, policy) {
    const hourly = s.values.map((v) => v ?? 0);
    const m = median(hourly) ?? 0;
    const period = m ? 3600 / m : 0;
    const L2 = period ? lattice(hourly, period) : { days: [], widest: 0 };
    const steady = L2.days.filter((b) => b <= policy['steady-band']);
    return {
      rate: { value: m, text: fmt(m, 1) }, period: { value: period, text: fmt(period, 3) }, windows: { value: s.values.length, text: fmt(s.values.length) },
      seen: { value: s.values.filter((v) => v).length, text: fmt(s.values.filter((v) => v).length) },
      days: { value: L2.days.length, text: fmt(L2.days.length) }, steady: { value: steady.length, text: fmt(steady.length) },
      band: { value: Math.max(0, ...steady), text: fmt(Math.max(0, ...steady), 2) }, widest: { value: L2.widest, text: fmt(L2.widest, 2) },
    };
  },
  shift(s, _policy, say) {
    const values = s.values.map((v) => v ?? 0);
    const sh = shift(values);
    const mean = values.reduce((a, b) => a + b, 0) / (values.length || 1);
    if (!sh || !(sh.t > 10 && Math.abs(sh.mb - sh.ma) > 0.01 * Math.abs(mean))) return { shifted: { value: 0, text: '0' } };
    const bursts = sh.outliers.filter((i) => i >= sh.s);
    const b = bursts[0] ?? sh.outliers[0];
    return {
      shifted: { value: 1, text: '1' }, before: { value: sh.ma, text: fmt(sh.ma, 1) }, after: { value: sh.mb, text: fmt(sh.mb, 1) },
      change: { value: sh.mb - sh.ma, text: fmt(sh.mb - sh.ma, 1) }, se: { value: sh.se, text: fmt(sh.se, 2) }, at: { value: sh.s, text: moment(s.starts[sh.s]) },
      burst: { value: b !== undefined ? values[b] : 0, text: b !== undefined ? fmt(values[b]) : say('none') }, 'burst-window': { value: b ?? -1, text: b !== undefined ? windowText(s.starts[b], s.step) : say('none') },
    };
  },
  presence(s) {
    const ch = presence(s.values);
    const pct = (/** @type {number} */ v) => `${fmt(v * 100)}%`;
    const stopped = ch ? ch.after < ch.before : false;
    const lastSeen = [...s.values.keys()].reverse().find((i) => s.values[i] !== null), firstSeen = [...s.values.keys()].find((i) => s.values[i] !== null);
    return {
      stopped: { value: ch && stopped ? 1 : 0, text: ch && stopped ? '1' : '0' }, started: { value: ch && !stopped ? 1 : 0, text: ch && !stopped ? '1' : '0' },
      before: { value: ch?.before ?? 0, text: pct(ch?.before ?? 0) }, after: { value: ch?.after ?? 0, text: pct(ch?.after ?? 0) },
      at: { value: ch?.s ?? -1, text: ch ? moment(s.starts[ch.s]) : '' },
      edge: { value: 0, text: ch ? (stopped ? (lastSeen !== undefined ? windowText(s.starts[lastSeen], s.step) : '') : (firstSeen !== undefined ? windowText(s.starts[firstSeen], s.step) : '')) : '' },
    };
  },
  recovery(s) {
    if (s.recovery) return { fits: { value: s.recovery.fits, text: fmt(s.recovery.fits) }, checked: { value: s.recovery.checked, text: fmt(s.recovery.checked) } };
    const calls = (s.seconds ?? []).map((v) => (v === null ? null : leastCalls(v)));
    const max = Math.max(0, ...calls.filter((x) => x !== null).map(Number));
    const med = median(calls) ?? 0;
    return { calls: { value: max, text: fmt(max) }, every: { value: max ? 3600 / max : 0, text: fmt(max ? 3600 / max : 0) }, median: { value: med, text: fmt(med) } };
  },
  'single-call'(s, policy, say) {
    const secs = s.seconds ?? [];
    const present = /** @type {number[]} */ (secs.filter((v) => v !== null));
    const usual = (median(present) ?? 0) * 1000;
    const hours = secs.map((v, i) => ({ v, i })).filter((h) => h.v !== null && /** @type {number} */ (h.v) * 1000 >= policy['least-factor'] * usual - 1e-9);
    const single = hours.filter((h) => Math.abs(bucketOf(/** @type {number} */ (h.v)).f - 0.5) < 1e-6 && leastCalls(/** @type {number} */ (h.v)) === 1);
    const list = hours.map((h) => say('single.item', { at: windowText(s.starts[h.i], s.step), ms: fmt(/** @type {number} */ (h.v) * 1000, 1), lo: fmt(bucketOf(/** @type {number} */ (h.v)).lo, 1), hi: fmt(bucketOf(/** @type {number} */ (h.v)).hi, 1) }));
    return {
      hours: { value: hours.length, text: fmt(hours.length) }, single: { value: single.length, text: fmt(single.length) },
      factor: { value: policy['least-factor'], text: fmt(policy['least-factor']) }, usual: { value: usual, text: fmt(usual, 1) }, list: { value: 0, text: list.join(say('sep.list')) },
    };
  },
  steady(s) {
    const ms = /** @type {number[]} */ (s.values.filter((v) => v !== null));
    const sh = shift(ms), mean = ms.reduce((a, b) => a + b, 0) / (ms.length || 1);
    const shifted = sh && sh.t > 10 && Math.abs(sh.mb - sh.ma) > 0.01 * Math.abs(mean) ? 1 : 0;
    const m = median(ms) ?? 0;
    return { median: { value: m, text: fmt(m, 1) }, shifted: { value: shifted, text: String(shifted) }, highest: { value: Math.max(...ms), text: fmt(Math.max(...ms), 1) } };
  },
};
/** @param {string} method @param {Series} series @param {any} policy @param {(k: string, f?: any) => string} say */
export function analyzeSeries(method, series, policy, say) { return ANALYZERS[method](series, policy, say); }
