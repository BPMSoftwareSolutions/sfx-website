// @ts-check
/**
 * Everything the GCP latency workbench design holds, checked in seconds with no browser, no estate and no network. Prints one line per check and exits 1
 * on any finding.
 *
 *   node designs/gcp-latency/scripts/check.mjs
 *
 * What it holds:
 *   - the draft contracts compile, each under its own $id; the catalogue, the methods, the words and every case hold theirs, and each contract's examples too;
 *   - every reference in the data: a hop's product, a model lever's product setting, a finding's methods, charts and settings, a chart's and a span's
 *     hop, signal and cause, a verification's hop, signal and query, a resource a setting needs on its hop, a proposal's settings and values;
 *   - every glyph the data and the words name is the app's (src/views/workbench/icons.js), every mark has a retained tile in the infographic layer;
 *   - every export a case names is there with the SHA-256 it names;
 *   - every view: at the case's settings, at its proposal, and with each setting at its least and most (or each option), it holds the view contract,
 *     has no problem, and fills every placeholder; the same settings give the same view, byte for byte;
 *   - a controller's references: its targets are metric probes with expectations, its causes findings, its moves the model's settings within their
 *     ranges and of a cause it watches, its budget in the costs' unit; and its views, approved round by round in both ways, hold the view contract;
 *   - the words: every key app.js and the engine look up is declared in data/panel.json, and every key declared is looked up;
 *   - the pages carry no inline script or style of their own.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { DESIGN, ROOT, load, viewOf, runProbe } from './engine.mjs';
import { parse, print, ANALYZERS } from './probe.mjs';

const { iconNames } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
const { figuresOf } = await import(pathToFileURL(path.join(ROOT, 'designs/workspace-layer/scripts/figures.mjs')).href);

let failed = 0;
/** @param {string} what @param {string[]} findings */
function report(what, findings) {
  if (!findings.length) { console.log(`holds: ${what}`); return; }
  for (const f of findings) { failed += 1; console.log(`FAILS: ${what}: ${f}`); }
}
const read = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const errorsOf = (/** @type {any} */ v, /** @type {string} */ where) => (v.errors ?? []).map((/** @type {any} */ e) => `${where}${e.instancePath} ${e.message}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''}`);

// The contracts.
const NAMES = ['catalogue', 'methods', 'panel', 'case', 'view', 'language', 'probe'];
const ajv = new Ajv2020({ allErrors: true, strict: false });
/** @type {Record<string, any>} */
const schemas = {};
/** @type {Record<string, any>} */
const V = {};
{
  /** @type {string[]} */
  const found = [];
  for (const n of NAMES) {
    schemas[n] = read(path.join(DESIGN, 'contracts', `${n}.draft.schema.json`));
    if (schemas[n].$id !== `https://www.sidefx.io/designs/gcp-latency/${n}.draft.json`) found.push(`${n}: its $id is ${schemas[n].$id}`);
    try { V[n] = ajv.compile(schemas[n]); } catch (e) { found.push(`${n}: ${/** @type {Error} */ (e).message}`); }
    for (const [i, ex] of (schemas[n].examples ?? []).entries()) if (V[n] && !V[n](ex)) found.push(...errorsOf(V[n], `${n} example ${i}`));
  }
  report('the draft contracts compile, under their own ids, with their examples', found);
}

const D = load();
report('data/catalogue.json holds its contract', V.catalogue(D.catalogue) ? [] : errorsOf(V.catalogue, 'catalogue'));
report('data/methods.json holds its contract', V.methods(read(path.join(DESIGN, 'data/methods.json'))) ? [] : errorsOf(V.methods, 'methods'));
report('data/panel.json holds its contract', V.panel(D.panel) ? [] : errorsOf(V.panel, 'panel'));
report('data/probe-language.json holds its contract', V.language(D.language) ? [] : errorsOf(V.language, 'language'));
for (const [id, c] of Object.entries(D.cases)) report(`data/cases/${id}.json holds its contract`, V.case(c) ? (c.id === id ? [] : [`its id is ${c.id}`]) : errorsOf(V.case, id));

// The catalogue's own references: families, causes' signals and settings, glyphs, marks.
const glyphs = new Set(iconNames);
const F = figuresOf();
{
  /** @type {string[]} */
  const found = [];
  const glyph = (/** @type {string} */ g, /** @type {string} */ where) => { if (!glyphs.has(g)) found.push(`${where}: ${g} is not one of the app's glyphs`); };
  for (const [fid, f] of Object.entries(D.catalogue.families)) glyph(/** @type {any} */ (f).glyph, `family ${fid}`);
  for (const [pid, p] of Object.entries(D.catalogue.products)) {
    const P = /** @type {any} */ (p);
    if (!D.catalogue.families[P.family]) found.push(`${pid}: no family ${P.family}`);
    glyph(P.glyph, pid);
    if (P.mark && !F.markOf(P.mark)) found.push(`${pid}: no artwork catalog of the infographic layer has ${P.mark}`);
    for (const [sid, s] of Object.entries(P.signals)) {
      if (!D.catalogue.kinds[/** @type {any} */ (s).kind]) found.push(`${pid}.${sid}: no kind ${/** @type {any} */ (s).kind}`);
      if (!D.catalogue.resources[/** @type {any} */ (s).resource]) found.push(`${pid}.${sid}: no filter for resource ${/** @type {any} */ (s).resource}`);
    }
    for (const [lid, l] of Object.entries(P.levers)) glyph(/** @type {any} */ (l).glyph, `${pid}.${lid}`);
    for (const [cid, c] of Object.entries(P.causes)) {
      for (const s of /** @type {any} */ (c).reads) if (!P.signals[s]) found.push(`${pid} cause ${cid}: reads ${s}, which ${pid} does not emit`);
      for (const l of /** @type {any} */ (c).levers) if (!P.levers[l]) found.push(`${pid} cause ${cid}: names setting ${l}, which ${pid} does not have`);
    }
  }
  for (const [mid, m] of Object.entries(D.methods)) glyph(/** @type {any} */ (m).glyph, `method ${mid}`);
  for (const [k, x] of Object.entries(D.catalogue.kinds)) {
    if (!D.language.aligners[/** @type {any} */ (x).align]?.kinds.includes(k)) found.push(`kind ${k}: the language does not align a ${k} by ${/** @type {any} */ (x).align}`);
    if (!D.language.reducers[/** @type {any} */ (x).reduce]?.after.includes(/** @type {any} */ (x).align)) found.push(`kind ${k}: ${/** @type {any} */ (x).reduce} does not follow ${/** @type {any} */ (x).align}`);
  }
  for (const [r, frag] of Object.entries(D.catalogue.resources)) {
    if (!D.language.labels[r]) found.push(`resource ${r}: the language knows no labels of it`);
    const q = parse(`probe x\nfrom metric a.googleapis.com/b on ${r}\nwhere ${String(frag).replace('{name}', 'n')}\nwindow last 1d\nalign mean every 1h\nreduce mean`, D.language, D.catalogue);
    if (!q.probe) found.push(`resource ${r}: its condition does not read: ${q.errors.map((e) => e.message).join('; ')}`);
  }
  for (const p of Object.values(D.catalogue.products)) for (const [sid, sg] of Object.entries(/** @type {any} */ (p).signals)) if (!D.language.labels[/** @type {any} */ (sg).resource]) found.push(`${sid}: the language knows no labels of ${/** @type {any} */ (sg).resource}`);
  for (const [k, x] of Object.entries(D.language.sources)) glyph(/** @type {any} */ (x).glyph, `source ${k}`);
  for (const m of Object.keys(D.language.analyzes)) if (!ANALYZERS[m] || D.methods[m]?.basis !== 'observed') found.push(`analyzes ${m}: no observed method by that name`);
  for (const m of Object.keys(ANALYZERS)) if (!D.language.analyzes[m]) found.push(`method ${m}: the language does not say what it reads`);
  for (const [k, w] of Object.entries(D.panel.words)) if (k.endsWith('.glyph')) glyph(/** @type {string} */ (w), `word ${k}`);
  report('the catalogue and the language: families, signals, causes, kinds, resources, glyphs and marks', found);
}

// Each case's references.
for (const [id, c] of Object.entries(D.cases)) {
  /** @type {string[]} */
  const found = [];
  const C = /** @type {any} */ (c);
  const hop = (/** @type {string} */ h, /** @type {string} */ where) => { if (!C.path.hops[h]) { found.push(`${where}: no hop ${h}`); return null; } return D.catalogue.products[C.path.hops[h].product]; };
  for (const [hid, h] of Object.entries(C.path.hops)) if (!D.catalogue.products[/** @type {any} */ (h).product]) found.push(`hop ${hid}: no product ${/** @type {any} */ (h).product}`);
  const placed = C.path.columns.flat();
  for (const hid of Object.keys(C.path.hops)) if (placed.filter((/** @type {string} */ x) => x === hid).length !== 1) found.push(`hop ${hid}: placed ${placed.filter((/** @type {string} */ x) => x === hid).length} times in the columns`);
  for (const hid of placed) if (!C.path.hops[hid]) found.push(`columns: no hop ${hid}`);
  for (const e of C.path.edges) { hop(e.from, 'edge'); hop(e.to, 'edge'); }
  const charts = new Set(C.charts.map((/** @type {any} */ ch) => ch.id));
  for (const ch of C.charts) {
    hop(ch.hop, `chart ${ch.id}`);
    const p = hop(ch.of ?? ch.hop, `chart ${ch.id}`);
    if (p && !p.signals[ch.signal]) found.push(`chart ${ch.id}: ${C.path.hops[ch.of ?? ch.hop].product} emits no ${ch.signal}`);
    if (ch.probe && !C.probes?.[ch.probe]) found.push(`chart ${ch.id}: no probe ${ch.probe}`);
    for (const l of [...ch.lines, ...(ch.second?.lines ?? [])]) {
      if (l.from.export && !C.observed?.exports[l.from.export]) found.push(`chart ${ch.id}: no export ${l.from.export}`);
      if (l.from.signal && !C.model?.signals[l.from.signal]) found.push(`chart ${ch.id}: no signal ${l.from.signal}`);
    }
    for (const m of ch.marks ?? []) if (!C.findings.some((/** @type {any} */ f) => f.id === m.finding)) found.push(`chart ${ch.id}: marks no finding ${m.finding}`);
    if (ch.threshold && ch.threshold !== 'objective' && !(ch.threshold in (C.model?.levers ?? {})) && !(ch.threshold in (C.model?.facts ?? {}))) found.push(`chart ${ch.id}: its threshold ${ch.threshold} is no setting or fact`);
  }
  for (const f of C.findings) {
    hop(f.hop, `finding ${f.id}`);
    for (const ch of f.charts ?? []) if (!charts.has(ch)) found.push(`finding ${f.id}: no chart ${ch}`);
    for (const u of f.uses ?? []) { if (!D.methods[u.method] || D.methods[u.method].basis !== 'observed') found.push(`finding ${f.id}: ${u.method} is no observed method`); if (!C.observed?.exports[u.on.export]) found.push(`finding ${f.id}: no export ${u.on.export}`); }
    if (f.method && (!D.methods[f.method] || D.methods[f.method].basis !== 'model')) found.push(`finding ${f.id}: ${f.method} is no model method`);
    for (const l of f.levers ?? []) if (!C.model?.levers[l]) found.push(`finding ${f.id}: no setting ${l}`);
  }
  for (const x of C.verify) {
    if (x.hop) { const p = hop(x.hop, `verify ${x.id}`); if (p && x.signal && !p.signals[x.signal]) found.push(`verify ${x.id}: ${C.path.hops[x.hop].product} emits no ${x.signal}`); }
    if (x.probe && !C.probes?.[x.probe]) found.push(`verify ${x.id}: no probe ${x.probe}`);
  }
  if (C.observed) {
    for (const [k, x] of Object.entries(C.observed.exports)) {
      const X = /** @type {any} */ (x);
      if (!C.probes[X.probe]) found.push(`export ${k}: no probe ${X.probe}`);
    }
  }
  if (C.model) {
    for (const [lid, b] of Object.entries(C.model.levers)) {
      const B = /** @type {any} */ (b);
      const p = hop(B.hop, `setting ${lid}`);
      const l = p?.levers[B.lever];
      if (p && !l) { found.push(`setting ${lid}: ${C.path.hops[B.hop].product} has no setting ${B.lever}`); continue; }
      if (!l) continue;
      const h = C.path.hops[B.hop];
      if (l.iac.tool === 'opentofu' && !h.resources?.[l.iac.resource]) found.push(`setting ${lid}: hop ${B.hop} names no ${l.iac.resource}`);
      if (l.iac.tool === 'apigee-bundle' && !h.bundle) found.push(`setting ${lid}: hop ${B.hop} names no bundle`);
      if (l.options && !l.options.map(String).includes(String(B.value))) found.push(`setting ${lid}: ${B.value} is not one of its options`);
      if (l.range && (B.value < l.range.min || B.value > l.range.max)) found.push(`setting ${lid}: ${B.value} is outside its range`);
      if (l.requires && !C.model.facts[l.requires.fact]) found.push(`setting ${lid}: requires fact ${l.requires.fact}, which the model lacks`);
    }
    for (const s of C.model.spans) { const p = hop(s.hop, `span ${s.label}`); if (p && s.cause && !p.causes[s.cause]) found.push(`span ${s.label}: ${C.path.hops[s.hop].product} has no cause ${s.cause}`); if (s.signal && !C.model.signals[s.signal]) found.push(`span ${s.label}: no signal ${s.signal}`); }
    for (const [sid, s] of Object.entries(C.model.signals)) { const S = /** @type {any} */ (s); const p = hop(S.hop, `signal ${sid}`); if (p && S.signal && !p.signals[S.signal]) found.push(`signal ${sid}: ${C.path.hops[S.hop].product} emits no ${S.signal}`); }
    if (!C.model.signals[C.model.objective.signal]) found.push(`objective: no signal ${C.model.objective.signal}`);
    for (const [k] of Object.entries(C.proposal?.levers ?? {})) if (!C.model.levers[k]) found.push(`proposal: no setting ${k}`);
  }
  if (C.controller) {
    const K = C.controller;
    if (!C.model) found.push('controller: a controller moves a model\'s settings, and this case has no model');
    for (const t of K.targets) {
      const p = C.probes?.[t] ? parse(C.probes[t], D.language, D.catalogue).probe : null;
      if (!p) found.push(`controller: no probe ${t}`);
      else if (p.source.kind !== 'metric' || !p.expect?.length) found.push(`controller: target ${t} is not a metric probe with an expectation`);
    }
    for (const fid of K.causes) if (!C.findings.some((/** @type {any} */ x) => x.id === fid)) found.push(`controller: no finding ${fid}`);
    for (const [lid, m] of Object.entries(K.moves)) {
      const M = /** @type {any} */ (m);
      const b = C.model?.levers[lid];
      if (!b) { found.push(`controller: no setting ${lid}`); continue; }
      const l = D.catalogue.products[C.path.hops[b.hop].product].levers[b.lever];
      const ends = l.options ? [Math.min(...l.options.map(Number)), Math.max(...l.options.map(Number))] : [l.range.min, l.range.max];
      if (l.options && l.options.some((/** @type {any} */ o) => typeof o !== 'number')) found.push(`controller: ${lid} takes words, not numbers, so it has no way up or down`);
      if (l.options && M.step !== undefined) found.push(`controller: ${lid} is a setting of options, which moves one option, not a step`);
      for (const k of ['least', 'most']) if (M[k] !== undefined && (M[k] < ends[0] || M[k] > ends[1])) found.push(`controller: ${lid}'s ${k} ${M[k]} is outside its range ${ends[0]} to ${ends[1]}`);
      if (M.least !== undefined && M.most !== undefined && M.least > M.most) found.push(`controller: ${lid}'s least is above its most`);
      const limit = M.toward === 'up' ? M.most ?? ends[1] : M.least ?? ends[0];
      if (M.toward === 'up' ? limit < b.value : limit > b.value) found.push(`controller: ${lid} is at ${b.value}, already past its limit ${limit}`);
      if (!C.findings.some((/** @type {any} */ x) => K.causes.includes(x.id) && (x.levers ?? []).includes(lid))) found.push(`controller: ${lid} is no lever of a cause it watches, so it never moves`);
    }
    if (K.budget) for (const x of C.model?.costs ?? []) if (x.unit !== K.budget.unit) found.push(`controller: the cost ${x.label} is in ${x.unit}, not the budget's ${K.budget.unit}`);
  }
  report(`${id}: every reference`, found);
}

// The exports, by digest.
for (const [id, c] of Object.entries(D.cases)) {
  const C = /** @type {any} */ (c);
  if (!C.observed) continue;
  /** @type {string[]} */
  const found = [];
  const { createHash } = await import('node:crypto');
  for (const [k, x] of Object.entries(C.observed.exports)) {
    const X = /** @type {any} */ (x), file = path.join(ROOT, X.file);
    if (!fs.existsSync(file)) { found.push(`${k}: ${X.file} is not there`); continue; }
    const d = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    if (d !== X.sha256) found.push(`${k}: ${X.file} has SHA-256 ${d}`);
  }
  report(`${id}: the exports are there, by their digests`, found);
}

// Every probe: it reads with no error, prints back as the same text, holds the probe contract, compiles, is kept as code where it can be, and runs
// where the design can run it. The language's templates read too.
{
  /** @type {string[]} */
  const found = [];
  let n = 0, ran = 0;
  for (const [id, c] of Object.entries(D.cases)) {
    for (const [pid, text] of Object.entries(/** @type {any} */ (c).probes)) {
      n += 1;
      const r = parse(/** @type {string} */ (text), D.language, D.catalogue);
      const where = `${id} probe ${pid}`;
      if (!r.probe) { found.push(...r.errors.map((e) => `${where} ${e.line}:${e.col} ${e.message}`)); continue; }
      if (r.probe.id !== pid) found.push(`${where}: its id is ${r.probe.id}`);
      if (print(r.probe, D.language) !== text) found.push(`${where}: does not print back as written; its canonical text is:\n${print(r.probe, D.language)}`);
      if (!V.probe(r.probe)) found.push(...errorsOf(V.probe, `${where} structured`));
      for (const w of r.warnings) found.push(`${where} ${w.line}:${w.col} ${w.message}`);
      const x = runProbe(D, id, /** @type {string} */ (text), true);
      if (!x.compiled?.requests.length) found.push(`${where}: compiles to no request`);
      if (x.keep && !x.keep.hcl && !x.keep.why) found.push(`${where}: kept as nothing, with no reason`);
      if (x.result?.state === 'ran') ran += 1;
      if (x.probe.source.kind === 'metric' && !x.result) found.push(`${where}: did not run`);
    }
  }
  for (const [k, t] of Object.entries(D.language.templates)) {
    const r = parse(t, D.language, D.catalogue);
    if (!r.probe) found.push(...r.errors.map((e) => `template ${k} ${e.line}:${e.col} ${e.message}`));
    else if (print(r.probe, D.language) !== t) found.push(`template ${k}: does not print back as written`);
  }
  report(`${n} probes and ${Object.keys(D.language.templates).length} templates read, print back the same, hold the probe contract and compile; ${ran} ran in the design`, found);
}

// Every view: at the case's settings, its proposal, and each setting at its ends or options. Each holds the view contract, has no problem, and is the
// same when asked again of a second load, which computes everything afresh (the engine keeps a model's runs for the life of a load).
const D2 = load();
for (const [id, c] of Object.entries(D.cases)) {
  const C = /** @type {any} */ (c);
  /** @type {Record<string, string>[]} */
  const sets = [{}];
  if (C.proposal) sets.push(Object.fromEntries(Object.entries(C.proposal.levers).map(([k, v]) => [k, String(v)])));
  for (const [lid, b] of Object.entries(C.model?.levers ?? {})) {
    const l = D.catalogue.products[C.path.hops[/** @type {any} */ (b).hop].product].levers[/** @type {any} */ (b).lever];
    for (const v of l.options ?? [l.range.min, l.range.max]) sets.push({ [lid]: String(v) });
  }
  /** @type {string[]} */
  const found = [];
  for (const s of sets) {
    const where = Object.keys(s).length ? Object.entries(s).map(([k, v]) => `${k}=${v}`).join('&').slice(0, 80) : 'as it is';
    const v = viewOf(D, id, s);
    if (!V.view(v)) found.push(...errorsOf(V.view, `${where}: view`));
    for (const p of /** @type {any} */ (v).problems) found.push(`${where}: ${p}`);
    if (JSON.stringify(v) !== JSON.stringify(viewOf(D2, id, s))) found.push(`${where}: a second view is not the same`);
  }
  report(`${id}: ${sets.length} views hold the view contract, with no problem, the same each time`, found);
}

// Every controller, in each way it applies, approved round by round until no round waits: each view holds the view contract, has no problem, and
// is the same when asked again; every round but the last applied, and the last holds, waits or has nothing left to move.
for (const [id, c] of Object.entries(D.cases)) {
  const C = /** @type {any} */ (c);
  if (!C.controller) continue;
  /** @type {string[]} */
  const found = [];
  let views = 0;
  for (const mode of ['each', 'within-limits']) {
    for (let approved = 0; ; approved += 1) {
      const s = { mode, approved: String(approved) };
      const v = /** @type {any} */ (viewOf(D, id, s));
      views += 1;
      const where = `${mode}, ${approved} approved`;
      if (!V.view(v)) found.push(...errorsOf(V.view, `${where}: view`));
      for (const p of v.problems) found.push(`${where}: ${p}`);
      if (JSON.stringify(v) !== JSON.stringify(viewOf(D2, id, s))) found.push(`${where}: a second view is not the same`);
      const k = v.controller;
      if (k.rounds.slice(0, -1).some((/** @type {any} */ r) => r.state !== 'applied')) found.push(`${where}: a round before the last did not apply`);
      if (k.next === null) break;
      if (approved > k.rounds.length + 1) { found.push(`${where}: approving does not move the rounds on`); break; }
    }
  }
  report(`${id}: its controller, ${views} views, approved round by round in both ways, hold the view contract`, found);
}

// The words: every key looked up is declared, every key declared is looked up.
{
  const sources = ['app.js', 'scripts/engine.mjs', 'scripts/probe.mjs'].map((f) => fs.readFileSync(path.join(DESIGN, f), 'utf8'));
  /** @type {Set<string>} */
  const used = new Set();
  /** @type {RegExp[]} */
  const patterns = [];
  for (const src of sources) {
    // Each call's arguments, to its matching parenthesis.
    for (const m of src.matchAll(/\b(?:word|say)\(/g)) {
      let depth = 1, i = /** @type {number} */ (m.index) + m[0].length;
      const start = i;
      while (i < src.length && depth) { const ch = src[i]; if (ch === '(') depth += 1; else if (ch === ')') depth -= 1; i += 1; }
      const args = src.slice(start, i - 1).replace(/^D,\s*/, '');
      const first = args.split(/,\s*\{/)[0];
      for (const lit of first.matchAll(/'([a-z][a-zA-Z0-9-]*(?:\.[a-zA-Z0-9-]+)*)'/g)) if (lit[1].includes('.') || lit[1] in D.panel.words) used.add(lit[1]);
      const tpl = /^`([^`]+)`/.exec(first.trim());
      if (tpl) patterns.push(new RegExp(`^${tpl[1].replace(/[.]/g, '\\.').replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, '[a-zA-Z0-9.-]*')}$`));
    }
    // A key named in a variable before it is looked up (a reason chosen in a branch) is a key looked up.
    for (const lit of src.matchAll(/'([a-z][a-zA-Z0-9-]*(?:\.[a-zA-Z0-9-]+)+)'/g)) if (lit[1] in D.panel.words) used.add(lit[1]);
  }
  const declared = Object.keys(D.panel.words);
  /** @type {string[]} */
  const found = [];
  for (const k of used) if (!(k in D.panel.words)) found.push(`${k} is looked up and not declared`);
  for (const p of patterns) if (!declared.some((k) => p.test(k))) found.push(`${p} is looked up and matches no declared word`);
  for (const k of declared) if (!used.has(k) && !patterns.some((p) => p.test(k))) found.push(`${k} is declared and never looked up`);
  report(`the words: ${used.size} looked up by name and ${patterns.length} by pattern, ${declared.length} declared`, found);
}

// The pages: no inline script or style of their own.
{
  /** @type {string[]} */
  const found = [];
  for (const f of ['index.html', 'prototype.html']) {
    const html = fs.readFileSync(path.join(DESIGN, f), 'utf8');
    if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) found.push(`${f}: an inline script`);
    if (/<style\b|\sstyle="/i.test(html)) found.push(`${f}: an inline style`);
  }
  report('the pages carry no inline script or style', found);
}

// No frozen panels: data/panels.json holds the shared splitter's contract (circuit maintenance), each panel's element is one app.js draws,
// and the stylesheet sizes it from its variable, never a fixed width of its own.
{
  const panels = read(path.join(DESIGN, 'data/panels.json'));
  const v = ajv.compile(read(path.join(ROOT, 'designs/circuit-maintenance/contracts/panels.draft.schema.json')));
  const found = v(panels) ? [] : errorsOf(v, 'panels');
  const app = fs.readFileSync(path.join(DESIGN, 'app.js'), 'utf8'), css = fs.readFileSync(path.join(DESIGN, 'app.css'), 'utf8');
  for (const p of panels) {
    const cls = /\.([a-z][a-z0-9-]*)/.exec(p.selector.split(/\s|>/).filter(Boolean)[0])?.[1] ?? '';
    if (!new RegExp(`class="${cls}[" ]`).test(app)) found.push(`${p.id}: app.js draws no ${cls}`);
    if (!css.includes(`var(${p.variable}`)) found.push(`${p.id}: app.css never reads ${p.variable}`);
    for (const m of css.matchAll(new RegExp(`(?:^|[,}]\\s*)\\.${cls}\\s*\\{([^}]*)\\}`, 'g'))) if (/(?:^|;)\s*(?:width|height)\s*:\s*\d+px/.test(m[1])) found.push(`${p.id}: app.css gives .${cls} a fixed size`);
  }
  if (!fs.readFileSync(path.join(DESIGN, 'scripts/serve.mjs'), 'utf8').includes('circuit-maintenance/js/splitter.js')) found.push('the server does not serve the shared splitter');
  report(`no frozen panels: ${panels.length} panels resizable by the shared splitter, each drawn by app.js and sized by its variable`, found);
}

console.log(failed ? `${failed} findings.` : 'Everything holds.');
process.exit(failed ? 1 : 0);
