// @ts-check
/**
 * The read-by-rule review, put together for the pages (data/catalogue.json, contract catalogue.draft): how the API catalogue meets the
 * frontend kernel's need, read-by-rule. Everything it can work out it works out here, from what the design holds, never typed:
 *
 *   - the commands reviewed, as their SEJ (data/commands, circuit maintenance's SEJ source contract), with their fixtures' inputs and
 *     answers composed by reference ($file, $read, $measured, $verified, $selected, $answer) from the coding agent's copy of the console,
 *     the reading by rule and the writer, so a fixture names the clock's bytes and never copies them;
 *   - the parser's declarations, in order, each definition's references filled ($parser, $file, $folder, $program, $contract, $digest) and
 *     digested, so the dependency carries the library's digest, the port the dependency's, the provider the port's and the binding the
 *     provider's; and the bound provider's profile onto the Node kernel, with the run's kernels;
 *   - the recorded inspection beside the independent records: the estate's providers as the infographic layer read them, sorted by kind,
 *     namespace and ID, refused on a duplicate, in pages, and the receipt's digest over their canonical keys and definition digests; the
 *     four comparisons, each expected, observed, first difference and source; and the decision, the first row whose facts all hold;
 *   - the trace of one line: what the rules found on it, the forms the writer credited to that line in the step it wrote, the step itself,
 *     and the step evaluated on each example by the kernels' evaluator.
 *
 *   import { catalogueOf } from './catalogue.mjs'   catalogueOf(ajv, { mechanics, readOf, cm }) → D.catalogue; throws on the first that fails
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { canonical, sha256 } from '../../circuit-maintenance/js/declaration.js';
import { preview } from '../../circuit-maintenance/js/sej.js';
import { fixtureRunOf, readsOf } from '../../circuit-maintenance/js/from-sej.js';
import '../js/operators.js';
import { DESIGN, DESIGNS, mine, writtenOf } from './compose.mjs';

/** The digest of bytes, as the catalogue keeps every digest. @param {Buffer | string} b */
const digestOf = (b) => `sha256:${crypto.createHash('sha256').update(b).digest('hex')}`;
/** A file's bytes and digest. @param {string} p a path from the design's folder */
const fileOf = (p) => { const b = fs.readFileSync(path.join(DESIGN, p)); return { bytes: b.length, digest: digestOf(b) }; };
/** A folder's files, each by its digest, and the digest of that listing. @param {string} p */
function folderOf(p) {
  const files = fs.readdirSync(path.join(DESIGN, p)).sort().map((n) => ({ name: n, ...fileOf(`${p}/${n}`) }));
  return { files: files.length, bytes: files.reduce((a, f) => a + f.bytes, 0), digest: sha256(canonical(files.map((f) => ({ name: f.name, digest: f.digest })))) };
}

/**
 * @param {any} ajv the design's validator, circuit maintenance's SEJ source contract among its schemas
 * @param {{ mechanics: any, readOf: Record<string, any>, cm: any }} o
 */
export function catalogueOf(ajv, o) {
  const C = mine('data/catalogue.json');
  const hold = ajv.getSchema('https://www.sidefx.io/designs/frontend-kernel/catalogue.draft.json');
  if (!hold(C)) throw new Error(`data/catalogue.json breaks catalogue: ${ajv.errorsText(hold.errors, { separator: '; ' })}`);
  const sourceOk = ajv.getSchema('https://www.sidefx.io/designs/circuit-maintenance/sej-source.draft.json');

  // The files a fixture names, by their short names: their bytes as the attachment carries them, and what the rules read in them.
  const files = Object.fromEntries(Object.entries(C.files).filter(([k]) => k !== 'root').map(([k, f]) => {
    const b = fs.readFileSync(path.join(DESIGNS, C.files.root, /** @type {string} */ (f)));
    return [k, { name: f, bytes: b.length, digest: digestOf(b), content: b.toString('base64'), text: b.toString('utf8'), reading: o.readOf[/** @type {string} */ (f)] }];
  }));

  // The program and the library, from the bytes the design holds.
  const modules = C.program.modules.map((/** @type {any} */ m) => ({ ...m, ...fileOf(m.path) }));
  const program = { modules: modules.map((/** @type {any} */ m) => ({ role: m.role, path: m.path, digest: m.digest })), digest: sha256(canonical(modules.map((/** @type {any} */ m) => ({ role: m.role, digest: m.digest })))) };
  const member = C.declarations.find((/** @type {any} */ d) => d.id === 'acorn-v1');
  const artifacts = { archive: folderOf(member.definition.artifacts.archive.$folder), member: fileOf(member.definition.artifacts.member.$file) };

  // The commands, as their SEJ; a provider's contract is named by command/provider/request|answer.
  /** @type {Record<string, any>} */
  const raw = Object.fromEntries(C.commands.map((/** @type {string} */ id) => [id, mine(`data/commands/${id}.json`)]));
  const contractOf = (/** @type {string} */ ref) => { const [cmd, prov, side] = ref.split('/'); const p = raw[cmd]?.providers?.find((/** @type {any} */ x) => x.id === prov); if (!p?.[side]) throw new Error(`catalogue: no contract ${ref}`); return { title: p[side].title ?? `${prov}-${side}`, digest: sha256(canonical(p[side])) }; };

  // The declarations, each definition's references filled in order and digested.
  /** @type {Record<string, string>} */
  const digests = {};
  const fill = (/** @type {any} */ v) => {
    if (Array.isArray(v)) return v.map(fill);
    if (!v || typeof v !== 'object') return v;
    if ('$digest' in v) { if (!digests[v.$digest]) throw new Error(`catalogue: ${v.$digest} is named before it is declared`); return digests[v.$digest]; }
    if ('$parser' in v) return o.mechanics.parser[v.$parser];
    if ('$program' in v) return program;
    if ('$contract' in v) return contractOf(v.$contract);
    if ('$file' in v) { const { $file, ...rest } = v; return { ...rest, ...fileOf($file) }; }
    if ('$folder' in v) { const { $folder, ...rest } = v; return { ...rest, ...folderOf($folder) }; }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)]));
  };
  const declarations = C.declarations.map((/** @type {any} */ d) => {
    const definition = fill(d.definition);
    digests[d.id] = sha256(canonical(definition));
    return { ...d, definition, digest: digests[d.id], key: { kind: definition.kind, namespace: definition.namespace, id: definition.id } };
  });
  const B = C.bound, provider = declarations.find((/** @type {any} */ d) => d.definition.kind === 'PROVIDER' && d.definition.id === B.provider), binding = declarations.find((/** @type {any} */ d) => d.id === B.binding);
  // The bound provider's profile onto the Node kernel, as a run resolves it: its entry, its program by digest, and the host's binding.
  const profile = { kernel: B.kernel, source: B.provider, runtime: B.runtime, entry: { module: B.provider, export: provider.definition.operation }, digest: program.digest, host: { mechanicId: B.port, providerProfileId: provider.definition.profile, providerProfileDigest: provider.digest, implementationRef: binding.definition.implementationRef } };
  const kernels = { kernels: o.cm.kernels.kernels, profiles: { ...o.cm.kernels.profiles, [B.provider]: profile } };

  // The clock's reading by rule, and its writing at each revision a fixture asks for.
  const clock = files.clock, R = clock.reading;
  // A file's module (data/modules), by the file it converts, and what the writer writes of it at a revision.
  const moduleOf = Object.fromEntries(fs.readdirSync(path.join(DESIGN, 'data/modules')).map((n) => mine(`data/modules/${n}`)).map((m) => [m.file, m.id]));
  const writing = (/** @type {string} */ file, /** @type {number} */ n) => {
    const w = writtenOf(moduleOf[file], n), credits = { rule: 0, read: 0, model: 0 };
    for (const xs of Object.values(/** @type {Record<string, any[]>} */ (w.trace))) for (const f of xs) /** @type {any} */ (credits)[f.by] += 1;
    return { revision: n, sources: Object.keys(w.sources).length, boundaries: Object.keys(w.app.ports).length, credits, holes: w.holes.length, digest: sha256(canonical(w.sources)) };
  };
  const prepared = (/** @type {string} */ k) => ({ file: files[k].name, source: files[k].text, bytes: files[k].bytes, digest: files[k].digest, artifacts: { archive: artifacts.archive.digest, member: artifacts.member.digest }, mapping: C.mapping.id, authority: C.mapping.authority, preparation: 'READY' });
  /** The answer the parser gives for a file: its reading by rule, and its writing at a revision when asked; a refusal carries its reason only. @param {any} f @param {string} status @param {string | undefined} reason @param {any} w */
  const answerFor = (f, status, reason, w) => ({ status, ...(reason ? { reason } : {}), file: f.name, digest: f.digest, parser: { library: o.mechanics.parser.word, version: o.mechanics.parser.version }, authority: C.mapping.authority, ...(status === 'REFUSED' ? {} : { reading: { nodes: f.reading.nodes, detections: f.reading.found.length, plain: f.reading.plain, model: f.reading.model.length } }), ...(w && status !== 'REFUSED' ? { writing: w } : {}) });
  /** A fixture's composed values, filled by reference. @param {any} v @returns {any} */
  const compose = (v) => {
    if (Array.isArray(v)) return v.map(compose);
    if (!v || typeof v !== 'object') return v;
    if ('$file' in v) { const f = files[v.$file]; return { name: f.name, digest: files[v.digestOf ?? v.$file].digest, content: f.content }; }
    if ('$read' in v) { const { $read, ...rest } = v; return { ...prepared($read), ...compose(rest) }; }
    if ('$measured' in v) { const f = files[v.$measured]; return { status: 'MEASURED', file: f.name, source: f.text, bytes: f.bytes, digest: f.digest }; }
    if ('$verified' in v) return { status: 'VERIFIED', artifacts: { archive: artifacts.archive.digest, member: artifacts.member.digest } };
    if ('$selected' in v) return { status: 'READY', mapping: C.mapping.id, authority: C.mapping.authority };
    if ('$answer' in v) {
      const f = files[v.$answer];
      return answerFor(f, v.status, v.reason, v.writing ? writing(f.name, v.writing) : null);
    }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, compose(x)]));
  };
  /** @type {Record<string, any>} */
  const commands = {};
  for (const [id, src] of Object.entries(raw)) {
    if (!sourceOk(src)) throw new Error(`data/commands/${id}.json breaks the SEJ source contract: ${ajv.errorsText(sourceOk.errors, { separator: '; ' })}`);
    commands[id] = { ...src, examples: src.examples.map((/** @type {any} */ e) => ({ ...e, given: compose(e.given), answers: compose(e.answers ?? {}) })) };
  }

  // The recorded inspection, and the independent records: the estate's providers, as the infographic layer read them.
  const I = C.inspection, S = I.selection;
  const emblems = path.join(DESIGNS, S.from);
  const keys = fs.readdirSync(emblems).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(emblems, f), 'utf8')).subject).filter((s) => s?.kind === I.requested.kind)
    .map((s) => ({ kind: s.kind, namespace: s.namespace, id: s.id, digest: s.digest }))
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.namespace.localeCompare(b.namespace) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const keyOf = (/** @type {any} */ k) => `${k.kind} ${k.namespace}/${k.id}`;
  const seen = new Set();
  for (const k of keys) { if (seen.has(keyOf(k))) throw new Error(`catalogue: the selection holds ${keyOf(k)} twice`); seen.add(keyOf(k)); }
  const listDigest = (/** @type {any[]} */ xs) => sha256(canonical(xs.map((k) => ({ kind: k.kind, namespace: k.namespace, id: k.id, digest: k.digest }))));
  const pages = [];
  for (let i = 0; i < keys.length; i += S.page) { const xs = keys.slice(i, i + S.page); pages.push({ n: pages.length + 1, count: xs.length, first: xs[0].id, last: xs.at(-1).id, holds: xs.some((k) => keyOf(k) === keyOf(I.requested)) }); }
  const receipt = { ...S.receipt, count: keys.length, digest: listDigest(keys) };
  const observed = { count: pages.reduce((a, p) => a + p.count, 0), digest: listDigest(pages.flatMap((p, i) => keys.slice(i * S.page, i * S.page + p.count))) };
  const known = keys.find((k) => k.id === I.known);
  if (!known) throw new Error(`catalogue: the known provider ${I.known} is not in the selection`);
  const lookup = { key: { kind: known.kind, namespace: known.namespace, id: known.id }, reported: 'DECLARED', digest: known.digest };
  // What points to the provider in the active selection: the declarations there that name it. None of the parser's is active yet.
  const refs = keys.filter((k) => k.id !== I.requested.id && JSON.stringify(k).includes(I.requested.id));
  const scoped = ['environment', 'generation', 'snapshot', 'access'];
  const row = (/** @type {string} */ what, /** @type {any} */ expected, /** @type {any} */ obs, /** @type {string} */ source) => ({ what, expected, observed: obs, same: canonical(expected) === canonical(obs), source });
  /**
   * A tie of a board: one claim, expected beside observed by canonical value, its source, the parts of the board at its two ends, the state it
   * waits for (open, line, follow, read, decide, stored:<declaration>, ran), the values its words take, and anything else it carries (the
   * comparison it belongs to, the declaration it is about).
   * @param {string} id @param {string} word @param {string} after @param {any} expected @param {any} observed @param {string} source @param {string[]} ends @param {any} vars @param {any} [more]
   */
  const tie = (id, word, after, expected, observed, source, ends, vars, more = {}) => ({ id, word, after, expected, observed, same: canonical(expected) === canonical(observed), source, ends, vars, ...more });
  const numbered = (/** @type {any[]} */ xs) => xs.map((x, i) => ({ ...x, n: i + 1 }));
  const pick = (/** @type {any} */ o, /** @type {string[]} */ ks) => Object.fromEntries(ks.map((k) => [k, o[k]]));

  // Is the provider there: the verification is a capability's run. The catalogue's own command (C.checks), given what the inspection
  // recorded, reads the selection, its receipt and a provider known to be there through their providers, compares them four ways and decides
  // by the review's table; its fixtures' answers are composed by reference from the records read above, never copied. Its ties stand on its
  // circuit: each end is the part that holds the value (the inspection given, the selection, the receipt, the lookup, the comparison, the
  // outcome), the expected end first.
  const kinds = ['BINDING', 'PROFILE', 'DEPENDENCY', 'ARTIFACT'];
  const pageOf = (/** @type {string} */ id) => pages.find((p, i) => keys.slice(i * S.page, i * S.page + p.count).some((k) => k.id === id))?.n ?? null;
  const knownPage = pageOf(known.id), held = keys.find((k) => keyOf(k) === keyOf(I.requested));
  const inspected = /** @type {Record<string, any>} */ ({
    given: { requested: I.requested, returned: I.returned, read: I.read, reported: I.reported, scope: I.scope, known: I.known, page: S.page },
    selection: { scope: S.scope, pages: pages.map(({ n, count, first, last }) => ({ n, count, first, last })), count: observed.count, digest: observed.digest, key: held ? { page: pageOf(held.id), digest: held.digest } : null, known: { page: knownPage, digest: known.digest }, refs: Object.fromEntries(kinds.map((k) => [k, refs.filter((r) => r.kind === k).length])) },
    receipt: { snapshot: receipt.snapshot, recorded: receipt.recorded, count: receipt.count, digest: receipt.digest },
    known: lookup,
    knownKey: lookup.key,
    // Where the known provider stands in the selection: the page it is on and its digest there.
    knownOn: { page: knownPage, digest: known.digest },
    // A selection that holds a current definition of the key: the provider's own declaration, on a page of it.
    held: { page: pages.length - 1, digest: digests[declarations.find((/** @type {any} */ d) => d.definition.kind === I.requested.kind && d.definition.id === I.requested.id).id] },
  });
  /** A check's fixture values, filled by reference from the records read here. @param {any} v @returns {any} */
  const byRef = (v) => {
    if (Array.isArray(v)) return v.map(byRef);
    if (!v || typeof v !== 'object') return v;
    if ('$inspection' in v) { const { $inspection, ...rest } = v; if (!($inspection in inspected)) throw new Error(`catalogue: no record ${$inspection} to compose`); return { ...inspected[$inspection], ...byRef(rest) }; }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, byRef(x)]));
  };
  for (const id of C.checks) {
    const src = mine(`data/commands/${id}.json`);
    if (!sourceOk(src)) throw new Error(`data/commands/${id}.json breaks the SEJ source contract: ${ajv.errorsText(sourceOk.errors, { separator: '; ' })}`);
    commands[id] = { ...src, examples: src.examples.map((/** @type {any} */ e) => ({ ...e, given: byRef(e.given), answers: byRef(e.answers ?? {}) })) };
  }
  const check = commands[C.checks[0]], verified = fixtureRunOf(check, check.examples[0], { world: commands, kernels, kernel: B.kernel });
  const valueOf = (/** @type {string} */ name) => { const st = verified.steps.find((/** @type {any} */ x) => x.name === name); return st?.kind === 'call' ? st.calls[0]?.answer ?? null : st?.value ?? null; };
  const g = check.examples[0].given[check.given[0].name], facts = valueOf('compare');
  const decided = C.decision.find((/** @type {any} */ d) => (d.reported === '*' || d.reported === g.reported) && Object.entries(d.if).every(([k, v]) => facts[k] === v));
  /**
   * A verification board, driven by its command's fixtures: every fixture runs through the kernel, and each tie's two expressions are read off
   * that run by the kernels' evaluator (the given, each step's value by its name, the records the board names); the step a tie waits for is
   * the last step either reads, and a tie whose step the run never reached waits. The words, ends and order are the board's data; the fixture
   * the board opens on (else the first) gives the values it stands with.
   * @param {string} q @param {any} b
   */
  const boardOf = (q, b) => {
    const src = commands[b.command], names = src.steps.map((/** @type {any} */ x) => x.name), records = Object.fromEntries((b.records ?? []).map((/** @type {string} */ k) => [k, C[k]]));
    // A tie waits for the last step it reads and the last step its ends stand on (an operation's own step, the outcome at the run's end).
    const endOf = (/** @type {string} */ x) => (x === 'outcome' ? names.length - 1 : x.startsWith('operation:') ? names.indexOf(x.slice(10)) : -1);
    const stepOf = (/** @type {any[]} */ xs, /** @type {string[]} */ at) => Math.max(-1, ...xs.flatMap((x) => readsOf(x)).map((n) => names.indexOf(n)), ...at.map(endOf));
    const runs = src.examples.map((/** @type {any} */ e) => {
      const run = fixtureRunOf(src, e, { world: commands, kernels, kernel: B.kernel });
      const input = { ...records, ...run.given, ...Object.fromEntries(run.steps.filter((/** @type {any} */ x) => !x.skipped).map((/** @type {any} */ x) => [x.name, x.kind === 'call' ? x.calls?.[0]?.answer ?? null : x.value ?? null])) };
      const ev = (/** @type {any} */ x, /** @type {string} */ what) => { const r = preview(x, { input }); if ('refused' in r) throw new Error(`catalogue: the ${q} board's ${what} refuses "${e.label}": ${r.refused}`); return r.value ?? null; };
      const ties = Object.fromEntries(b.ties.map((/** @type {any} */ t) => {
        const step = stepOf([t.expected, t.observed, ...Object.values(t.vars ?? {})], t.at), at = t.at.map((/** @type {string} */ x) => (x === 'outcome' ? `variant:${run.outcome}` : x));
        const reached = step < 0 || (!!run.steps[step] && !run.steps[step].skipped);
        if (!reached) return [t.id, { step, at, reached }];
        const expected = ev(t.expected, `${t.id} expected`), observed = ev(t.observed, `${t.id} observed`);
        return [t.id, { step, at, reached, expected, observed, same: canonical(expected) === canonical(observed), vars: Object.fromEntries(Object.entries(t.vars ?? {}).map(([k, x]) => [k, ev(x, `${t.id} ${k}`)])) }];
      }));
      return { label: e.label, expect: e.expect.outcome, outcome: run.outcome, holds: run.holds, steps: names.length, ties };
    });
    const first = runs[b.opens ?? 0];
    const ties = numbered(b.ties.map((/** @type {any} */ t) => ({ id: t.id, word: t.word, group: t.group, on: t.at, after: 'run', source: first.label, ends: [...new Set(t.at.map((/** @type {string} */ x) => `part:${x}`))], ...first.ties[t.id] })));
    return { command: b.command, opens: b.opens ?? null, ties, runs };
  };
  const inspectionBoard = boardOf('inspection', C.boards.inspection);
  const unverified = C.decision.find((/** @type {any} */ d) => d.reported === '*');


  // The trace of one line: what the rules found there, the step the writer wrote from it, who wrote each form, and the step on each example.
  const T = C.trace, w = writtenOf(T.module, T.revision), src = w.sources[T.source], step = src.steps.find((/** @type {any} */ s) => s.name === T.step);
  const found = R.found.filter((/** @type {any} */ f) => f.line <= T.line && f.end >= T.line);
  const forms = (w.trace[T.source] ?? []).filter((/** @type {any} */ x) => x.line === T.line && x.at === T.step);
  if (!found.length || !forms.length) throw new Error(`catalogue: nothing was found or written at line ${T.line} of ${T.module}`);
  const evals = T.examples.map((/** @type {any} */ e) => {
    const r = preview(step.expression, { input: e.given });
    if ('refused' in r) throw new Error(`catalogue: ${T.step} refuses ${e.label}: ${r.refused}`);
    return { ...e, value: r.value };
  });
  const lines = clock.text.split('\n'), text = lines[T.line - 1];
  // The tie-out: each tie holds one claim of the trace, expected beside observed, and names the parts of the board at its two ends. The line
  // runs as JavaScript on each example (its this the example's member) beside the step the kernels' evaluator gives, and beside the rival
  // rule's operator in place of the traced rule's, so the example that tells the two apart is shown; a detection the writer has no template
  // for is the left of the one it has, and that part of the step answers on each example as the detection's own JavaScript does.
  const detects = o.mechanics.mechanics.flatMap((/** @type {any} */ m) => m.rules), detectOf = (/** @type {string} */ id) => detects.find((/** @type {any} */ r) => r.id === id);
  const templateOf = (/** @type {string} */ id) => o.mechanics.writes.rules.find((/** @type {any} */ r) => r.id === id)?.sej ?? null;
  /** @param {any} v @param {string[]} out */
  const opsOf = (v, out = []) => { if (Array.isArray(v)) v.forEach((x) => opsOf(x, out)); else if (v && typeof v === 'object') { if (typeof v.op === 'string') out.push(v.op); Object.values(v).forEach((x) => opsOf(x, out)); } return out; };
  /** The part of an expression where a template holds {$: name}. @param {any} t @param {any} x @param {string} name @returns {any} */
  const bound = (t, x, name) => { if (!t || typeof t !== 'object') return undefined; if (t.$ === name) return x; for (const [k, v] of Object.entries(t)) { const r = bound(v, x?.[k], name); if (r !== undefined) return r; } return undefined; };
  const js = (/** @type {string} */ code, /** @type {any} */ e) => { const v = Function(`"use strict"; return (${code});`).call(e.given[T.this]); return v === undefined ? null : v; };
  const sej = (/** @type {any} */ x, /** @type {any} */ e) => { const r = preview(x, { input: e.given }); if ('refused' in r) throw new Error(`catalogue: the step refuses ${e.label}: ${r.refused}`); return r.value ?? null; };
  const outer = found.find((/** @type {any} */ f) => templateOf(f.rule)), op = detectOf(outer.rule).operator[0], rival = detectOf(T.rival);
  const rivalText = outer.text.split(op).join(rival.operator[0]);
  const inner = found.filter((/** @type {any} */ f) => f !== outer && !templateOf(f.rule) && outer.text.startsWith(f.text) && outer.text.slice(f.text.length).trim().startsWith(op));
  const left = bound(templateOf(outer.rule), step.expression, 'left');
  const tried = evals.map((/** @type {any} */ e) => ({ ...e, js: js(outer.text, e), rival: js(rivalText, e), left: { js: inner[0] ? js(inner[0].text, e) : null, sej: left ? sej(left, e) : null } }));
  const all = (w.trace[T.source] ?? []).filter((/** @type {any} */ x) => x.at === T.step), holes = w.holes.filter((/** @type {any} */ h) => h.source === T.source && h.line === T.line);
  const credited = [...new Set(all.filter((/** @type {any} */ x) => x.rule === outer.rule).map((/** @type {any} */ x) => x.form.replace(/^op:/, '')))];
  const req = commands[C.commands[1]].examples[0];
  const tells = tried.find((/** @type {any} */ e) => canonical(e.rival) !== canonical(e.js));
  const at = { line: T.line };
  const traceTies = numbered([
    tie('bytes', 'bytes', 'open', req.given.request.digest, clock.digest, req.label, ['code'], at),
    ...found.map((/** @type {any} */ f) => tie(`span-${f.rule}`, 'span', 'line', f.text, text.slice(f.col, f.endCol), clock.name, [`span:${f.rule}`, `det:${f.rule}`], { ...at, rule: f.rule, from: f.col + 1, to: f.endCol })),
    tie('template', 'template', 'follow', [...new Set(opsOf(templateOf(outer.rule)))], credited, `${outer.rule} · revision ${forms.find((/** @type {any} */ x) => x.rule === outer.rule)?.n ?? ''}`, [`det:${outer.rule}`, 'by:rule'], { rule: outer.rule }),
    tie('line', 'line', 'follow', all.length, all.filter((/** @type {any} */ x) => x.line === T.line).length, `${T.source} › ${T.step}`, ['by:rule', 'by:read', 'by:model'], at),
    tie('model', 'model', 'follow', [0, 0], [all.filter((/** @type {any} */ x) => x.by === 'model').length, holes.length], `${T.module} revision ${T.revision}`, ['by:model'], {}),
    ...inner.map((/** @type {any} */ f) => tie('left', 'left', 'follow', tried.map((e) => e.left.js), tried.map((e) => e.left.sej), `${outer.rule} › left`, [`det:${f.rule}`, 'col:left'], { rule: f.rule })),
    tie('parity', 'parity', 'follow', tried.map((e) => e.js), tried.map((e) => e.value), 'kernels’ evaluator', ['col:js', 'col:step'], {}),
    tie('tells', 'tells', 'follow', 'differs', tells ? 'differs' : 'same', tells?.label ?? '', [`eval:${tells?.id ?? ''}`, 'col:rival'], { rule: outer.rule, at: tells?.id ?? null }),
  ]);
  const trace = { ...T, file: clock.name, digest: clock.digest, bytes: clock.bytes, code: lines.slice(Math.max(0, T.line - 5), T.line + 3).join('\n'), from: Math.max(1, T.line - 4), text, found: found.map((/** @type {any} */ f) => ({ ...f, template: templateOf(f.rule) })), forms, all, expression: step.expression, evals: tried, rivalText, outer: outer.rule, steps: src.steps.map((/** @type {any} */ s) => s.name), tells: tells?.id ?? null, rules: o.mechanics.writes.revisions.find((/** @type {any} */ r) => r.n === T.revision) };

  // Which parser will run, and did it read the file: the child run through the Node kernel, its read step resolved by the bound provider's
  // profile; the chain of declarations, each carrying the digest of the next; and the request the read step sent, its bytes counted and its
  // digest computed again from the source it carried, so a digest the request only claims can't pass for one that was read.
  const childSrc = commands[C.commands[1]], childRun = fixtureRunOf(childSrc, childSrc.examples[0], { world: commands, kernels, kernel: B.kernel });
  const readStep = childRun.steps.find((/** @type {any} */ x) => x.provider === B.provider), res = readStep?.resolution ?? {}, sent = readStep?.calls?.[0]?.request ?? {};
  const kind = (/** @type {string} */ k) => declarations.find((/** @type {any} */ d) => d.definition.kind === k);
  const [dBinding, dProvider, dPort, dDependency, dLibrary] = ['BINDING', 'PROVIDER', 'PORT', 'DEPENDENCY', 'LIBRARY'].map(kind);
  const lib = dLibrary.definition, said = childRun.result?.parser ?? {};
  // Both checks stand on the child's own circuit: each tie's two ends are parts of it, the expected end first, so the board draws the tie
  // between them (the request it was given, the read step, the slot on the parser's port, the provider, the Node kernel, the outcome).
  const P = { provider: `provider:${B.provider}`, kernel: `kernel:${B.kernel}`, slot: `slot:${childSrc.id}-${readStep?.name}`, read: `operation:${readStep?.name}`, given: `field:${childSrc.given[0].name}`, outcome: `variant:${childRun.outcome}` };
  const on = (/** @type {string} */ x, /** @type {string} */ y) => /** @type {[string[], any]} */ ([[...new Set([`part:${x}`, `part:${y}`])], { at: [x, y] }]);
  const circuitTie = (/** @type {string} */ id, /** @type {string} */ word, /** @type {any} */ expected, /** @type {any} */ observed, /** @type {string} */ source, /** @type {[string[], any]} */ at, /** @type {any} */ vars = {}) => tie(id, word, 'open', expected, observed, source, at[0], vars, at[1]);
  const parserTies = numbered([
    circuitTie('binding-provider', 'carries', dProvider.digest, dBinding.definition.provider.digest, dBinding.id, on(P.provider, P.slot), { from: dBinding.definition.kind, to: dProvider.definition.kind }),
    circuitTie('provider-port', 'carries', dPort.digest, dProvider.definition.port.digest, dProvider.id, on(P.slot, P.provider), { from: dProvider.definition.kind, to: dPort.definition.kind }),
    circuitTie('port-dependency', 'carries', dDependency.digest, dPort.definition.implementation.digest, dPort.id, on(P.kernel, P.slot), { from: dPort.definition.kind, to: dDependency.definition.kind }),
    circuitTie('dependency-library', 'carries', dLibrary.digest, dDependency.definition.library.digest, dDependency.id, on(P.kernel, P.kernel), { from: dDependency.definition.kind, to: dLibrary.definition.kind }),
    circuitTie('profile-provider', 'profileOf', dProvider.digest, profile.host.providerProfileDigest, B.kernel, on(P.provider, P.kernel)),
    circuitTie('kernel', 'kernel', profile.kernel, res.kernel ?? null, childSrc.examples[0].label, on(P.kernel, P.read)),
    circuitTie('profile', 'profile', dProvider.definition.profile, res.profile ?? null, childSrc.examples[0].label, on(P.provider, P.read)),
    circuitTie('program', 'program', program.digest, res.digest ?? null, childSrc.examples[0].label, on(P.kernel, P.read)),
    circuitTie('library', 'library', `${lib.library} ${lib.version}`, `${said.library ?? ''} ${said.version ?? ''}`, childSrc.examples[0].label, on(P.kernel, P.outcome)),
  ]);
  const got = { file: sent.file ?? null, bytes: typeof sent.source === 'string' ? Buffer.byteLength(sent.source, 'utf8') : null, digest: sent.digest ?? null, computed: typeof sent.source === 'string' ? digestOf(Buffer.from(sent.source, 'utf8')) : null };
  const bytesTies = numbered([
    circuitTie('call', 'call', B.provider, readStep?.provider ?? null, `${childSrc.id} › ${readStep?.name ?? ''}`, on(P.provider, P.read)),
    circuitTie('file', 'file', clock.name, got.file, childSrc.examples[0].label, on(P.given, P.provider)),
    circuitTie('count', 'count', clock.bytes, got.bytes, childSrc.examples[0].label, on(P.given, P.provider)),
    circuitTie('claimed', 'claimed', clock.digest, got.digest, childSrc.examples[0].label, on(P.given, P.read)),
    circuitTie('computed', 'computed', clock.digest, got.computed, childSrc.examples[0].label, on(P.given, P.provider)),
  ]);
  // The parser declared, on one board: each definition sent whole, expecting the absence the review confirmed; each one the estate stores
  // compared by digest, the receipt's against the definition reviewed; the provider carrying the stored port's and program's digests before
  // it is declared; and the child run once, its read step resolved through the port to the profile bound.
  const storedOf = (/** @type {any} */ d) => sha256(canonical(JSON.parse(JSON.stringify(d.definition))));
  const sentWith = Object.fromEntries(declarations.map((/** @type {any} */ d) => [d.definition.kind.toLowerCase(), d.expects]));
  const declareTies = numbered([
    tie('expects', 'expects', 'open', Object.fromEntries(Object.keys(sentWith).map((k) => [k, decided.reported])), sentWith, decided.word, ['confirmed', 'sent:expect'], {}),
    ...declarations.slice(0, 3).map((/** @type {any} */ d) => tie(`stored-${d.definition.kind.toLowerCase()}`, 'stored', `stored:${d.id}`, d.digest, storedOf(d), 'receipt', [`decl:${d.definition.kind.toLowerCase()}:reviewed`, `decl:${d.definition.kind.toLowerCase()}:stored`], { kind: d.definition.kind.toLowerCase() }, { decl: d.id })),
    tie('profile-port', 'carries', `stored:${dPort.id}`, dPort.digest, dProvider.definition.port.digest, 'receipt', ['def:port', 'decl:port:stored'], { from: 'provider', to: 'port' }, { decl: dProvider.id }),
    tie('profile-program', 'carries', `stored:${dPort.id}`, dDependency.digest, dProvider.definition.dependency.digest, 'receipt', ['def:dependency', 'decl:dependency:stored'], { from: 'provider', to: 'program' }, { decl: dProvider.id }),
    ...declarations.slice(3).map((/** @type {any} */ d) => tie(`stored-${d.definition.kind.toLowerCase()}`, 'stored', `stored:${d.id}`, d.digest, storedOf(d), 'receipt', [`decl:${d.definition.kind.toLowerCase()}:reviewed`, `decl:${d.definition.kind.toLowerCase()}:stored`], { kind: d.definition.kind.toLowerCase() }, { decl: d.id })),
    tie('ran', 'ran', 'ran', { profile: dBinding.definition.profile.id, kernel: profile.kernel, program: profile.digest }, { profile: res.profile ?? null, kernel: res.kernel ?? null, program: res.digest ?? null }, childSrc.examples[0].label, ['run:bound', 'run:resolved', `part:provider:${B.provider}`], {}),
  ]);
  const boards = { inspection: inspectionBoard, declare: { of: 'inspection', ties: declareTies }, parser: { ties: parserTies, run: { label: childSrc.examples[0].label } }, bytes: { ties: bytesTies }, trace: { ties: traceTies } };
  const ids = Object.values(boards).flatMap((x) => x.ties.map((/** @type {any} */ t) => t.id));
  if (new Set(ids).size !== ids.length) throw new Error('catalogue: two ties of the review share an id');

  // Activation, worked out from what the review holds. A generation is what it adds over the one before it, each by kind, id and digest, and
  // its digest covers that and the one before: 57 is the selection its receipt records; 58 adds the parser's declarations, the child command
  // and the rules at authority 3, so the child is active before the parent calls it; 59 adds the reader at revision 2, the command revised
  // with it, and the consumer's 25 cases.
  const G = C.generations, A = C.activation, parent = commands[C.commands[0]], child = commands[C.commands[1]], rules = sha256(canonical(o.mechanics));
  const generationOf = (/** @type {number} */ n, /** @type {string} */ previous, /** @type {any[]} */ adds) => ({ n, previous, adds, digest: sha256(canonical({ n, previous, adds })) });
  const g57 = generationOf(G.active.n, receipt.digest, []);
  const g58 = generationOf(G.child.n, g57.digest, [
    ...declarations.map((/** @type {any} */ d) => ({ kind: d.key.kind, id: d.key.id, digest: d.digest })),
    { kind: 'COMMAND', id: child.id, revision: child.revision, digest: sha256(canonical(raw[child.id])) },
    { kind: 'MAPPING', id: C.mapping.id, revision: C.mapping.authority, digest: rules },
  ]);
  // The consumer's cases: each group's files at its revisions, each a complete input and the answer the program gives, both by canonical digest.
  const pilots = Object.fromEntries(Object.entries(C.files).filter(([k]) => k !== 'root'));
  const retained = (/** @type {string} */ name) => { const b = fs.readFileSync(path.join(DESIGNS, C.files.root, name)); return { name, digest: digestOf(b), content: b.toString('base64'), reading: o.readOf[name] }; };
  const model = parent.examples.find((/** @type {any} */ e) => e.given.frontend?.model)?.given.frontend.model;
  let position = 0;
  const cases = C.cases.flatMap((/** @type {any} */ g) => {
    const names = g.take.files === 'others' ? Object.keys(o.readOf).filter((f) => !Object.values(pilots).includes(f)).sort() : g.take.files.map((/** @type {string} */ k) => pilots[k]);
    const made = names.flatMap((/** @type {string} */ name) => g.take.revisions.map((/** @type {number | null} */ rev) => {
      const f = retained(name), frontend = { includeSource: false, ...(g.take.model ? { model } : {}), ...(rev != null ? { revision: rev } : {}) };
      const answer = answerFor(f, rev != null ? 'WRITTEN' : 'READ', undefined, g.take.model ? writing(name, rev ?? C.mapping.writing.at(-1)) : null);
      position += 1;
      return { group: g.id, position, file: name, revision: rev, input: sha256(canonical({ file: { name, digest: f.digest, content: f.content }, frontend })), answer: sha256(canonical(answer)), status: answer.status, reading: answer.reading, writing: answer.writing ?? null };
    }));
    if (made.length !== g.count) throw new Error(`catalogue: the ${g.id} cases are ${made.length}, where the consumer names ${g.count}`);
    return made;
  });
  const g59 = generationOf(G.candidate.n, g58.digest, [
    { kind: 'COMMAND', id: parent.id, revision: parent.revision, digest: sha256(canonical(raw[parent.id])) },
    { kind: 'COMMAND', id: A.together.id, selects: { mapping: C.mapping.id, authority: C.mapping.authority, digest: rules }, digest: sha256(canonical({ id: A.together.id, selects: { mapping: C.mapping.id, authority: C.mapping.authority, digest: rules } })) },
    { kind: 'CASES', id: C.consumer.id, count: cases.length, digest: sha256(canonical(cases.map((c) => ({ position: c.position, input: c.input, answer: c.answer })))) },
  ]);
  // The activation run's observation of each case, in the candidate generation, by command and fixture position; each case is paired with its own.
  const runOf = (/** @type {any} */ x) => `run-${sha256(canonical(x)).slice(7, 19)}`;
  const observations = cases.map((c) => ({ generation: G.candidate.n, command: parent.id, position: c.position, file: c.file, revision: c.revision, run: runOf({ generation: G.candidate.n, command: parent.id, position: c.position }), input: c.input, answer: c.answer }));
  const pairs = cases.map((c) => { const ob = observations.filter((x) => x.command === parent.id && x.position === c.position); return { ...c, observed: ob[0] ?? null, same: ob.length === 1 && ob[0].generation === G.candidate.n && ob[0].input === c.input && ob[0].answer === c.answer }; });
  const receipt59 = { run: runOf({ generation: G.candidate.n, consumer: C.consumer.id }), generation: G.candidate.n, digest: g59.digest, status: 'ACTIVATED', failures: pairs.filter((p) => !p.same).map((p) => p.position) };
  const fresh = { generation: G.candidate.n, digest: g59.digest };
  const recordOf = { authority: { what: `${C.mapping.id} · authority ${C.mapping.authority}`, digest: rules }, library: { what: member.id, digest: digests[member.id] }, archive: { what: member.definition.artifacts.archive.$folder, digest: artifacts.archive.digest }, member: { what: member.definition.artifacts.member.$file, digest: artifacts.member.digest } };
  const childIn58 = g58.adds.find((/** @type {any} */ x) => x.id === child.id);
  const calls = parent.steps.filter((/** @type {any} */ s) => s.provider);
  const stages = [
    { id: 'start', rows: [
      row('generation', G.active.n, G.active.n, 'active'), row('digest', g57.digest, g57.digest, 'active'),
      ...A.previous.map((/** @type {any} */ p) => row(`${p.kind} ${p.id}`, `revision ${p.revision}`, `revision ${p.revision}`, `generation ${G.active.n}`)),
      row('inspection', decided.word, decided.word, 'inspection'), row('program', program.digest, program.digest, 'declaration'),
    ] },
    { id: 'child', rows: [
      ...A.stored.records.map((/** @type {string} */ k) => row(/** @type {any} */ (recordOf)[k].what, /** @type {any} */ (recordOf)[k].digest, /** @type {any} */ (recordOf)[k].digest, A.stored.command)),
      row('generation', G.child.n, G.child.n, 'active'), row(child.id, childIn58.digest, childIn58.digest, `generation ${G.child.n}`),
      row(parent.id, `revision ${A.previous[0].revision}`, `revision ${A.previous[0].revision}`, `generation ${G.child.n}`),
    ] },
    { id: 'stage', rows: [
      row(child.id, sha256(canonical(raw[child.id])), childIn58.digest, `generation ${G.child.n}`),
      row('steps', A.previous[0].steps, parent.steps.length, `${parent.id} revision ${parent.revision}`),
      row('calls', A.previous[0].calls, calls.length, `${parent.id} revision ${parent.revision}`),
      row('authority', C.mapping.authority, g59.adds.find((/** @type {any} */ x) => x.id === A.together.id).selects.authority, A.together.id),
      row('pairs', C.cases.reduce((/** @type {number} */ a, /** @type {any} */ g) => a + g.count, 0), cases.length, C.consumer.id),
      row('stale', 0, cases.filter((c) => !c.input || !c.answer).length, C.consumer.id),
    ] },
    { id: 'publish', rows: [row('candidate', g59.digest, g59.digest, `generation ${G.candidate.n}`), row('active', G.child.n, G.child.n, 'active')] },
    { id: 'activate', rows: [
      row('generation', fresh.generation, receipt59.generation, 'receipt'), row('digest', fresh.digest, receipt59.digest, 'receipt'),
      row('status', 'ACTIVATED', receipt59.status, 'receipt'), row('failures', 0, receipt59.failures.length, 'receipt'),
    ] },
    { id: 'verify', rows: [
      row('generation', receipt59.generation, fresh.generation, 'active'), row('authority', C.mapping.authority, C.mapping.authority, A.together.id),
      row('cases', cases.length, pairs.filter((p) => p.same).length, C.consumer.id), row('binding', binding.digest, binding.digest, `generation ${G.candidate.n}`),
    ] },
  ].map((s) => ({ ...s, holds: s.rows.every((r) => r.same), first: s.rows.find((r) => !r.same)?.what ?? null }));
  const activation = { ...A, generations: [g57, g58, g59], pairs, observations, receipt: receipt59, fresh, stages, calls: calls.map((/** @type {any} */ s) => ({ step: s.name, provider: s.provider, added: s.provider === child.id })) };

  return {
    ...C, order: C.commands, commands, declarations, profile, kernels, program: { ...program, modules }, artifacts, writing: writing(files.clock.name, T.revision),
    clock: { name: clock.name, bytes: clock.bytes, digest: clock.digest, reading: { nodes: R.nodes, detections: R.found.length, plain: R.plain, model: R.model.length } },
    inspection: { ...I, keys: keys.length, pages, receipt, observed, lookup, facts, decided, unverified },
    trace, activation, boards,
  };
}
