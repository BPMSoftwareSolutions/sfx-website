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
  const writing = (/** @type {number} */ n) => { const w = writtenOf(C.trace.module, n); return { revision: n, sources: Object.keys(w.sources).length, holes: w.holes.length, digest: sha256(canonical(w.sources)) }; };
  const prepared = (/** @type {string} */ k) => ({ file: files[k].name, source: files[k].text, bytes: files[k].bytes, digest: files[k].digest, artifacts: { archive: artifacts.archive.digest, member: artifacts.member.digest }, mapping: C.mapping.id, authority: C.mapping.authority, preparation: 'READY' });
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
      const f = files[v.$answer], w = v.writing ? writing(v.writing) : null;
      return { status: v.status, ...(v.reason ? { reason: v.reason } : {}), file: f.name, digest: f.digest, parser: { library: o.mechanics.parser.word, version: o.mechanics.parser.version }, authority: C.mapping.authority, ...(v.status === 'REFUSED' ? {} : { reading: { nodes: f.reading.nodes, detections: f.reading.found.length, plain: f.reading.plain, model: f.reading.model.length } }), ...(w && v.status !== 'REFUSED' ? { writing: { revision: w.revision, sources: w.sources, holes: w.holes } } : {}) };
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
  const compares = [
    { id: 'same', rows: [
      ...['kind', 'namespace', 'id'].map((k) => row(k, I.requested[k], I.returned[k], 'inspection')),
      ...scoped.map((k) => row(k, I.scope[k], S.scope[k], 'selection')),
    ] },
    { id: 'complete', rows: [
      row('count', receipt.count, observed.count, 'receipt'),
      row('digest', receipt.digest, observed.digest, 'receipt'),
      row('pages', pages.length, pages.length, 'selection'),
      row(keyOf(I.requested), 'absent', pages.some((p) => p.holds) ? 'present' : 'absent', 'selection'),
    ] },
    { id: 'known', rows: [row(keyOf(lookup.key), known.digest, lookup.digest, 'receipt'), row('state', 'DECLARED', lookup.reported, 'inspection')] },
    { id: 'refs', rows: ['BINDING', 'PROFILE', 'DEPENDENCY', 'ARTIFACT'].map((k) => row(k, 'none', refs.filter((r) => r.kind === k).length ? `${refs.length}` : 'none', 'selection')) },
  ].map((c) => ({ ...c, holds: c.rows.every((r) => r.same), first: c.rows.find((r) => !r.same)?.what ?? null }));
  const facts = { complete: compares[1].holds, inSelection: pages.some((p) => p.holds), known: compares[2].holds, conflicts: !compares[3].holds, scope: compares[0].holds, sameDigest: compares[2].holds };
  const decided = C.decision.find((/** @type {any} */ d) => (d.reported === '*' || d.reported === I.reported) && Object.entries(d.if).every(([k, v]) => /** @type {any} */ (facts)[k] === v));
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
  const lines = clock.text.split('\n');
  const trace = { ...T, file: clock.name, digest: clock.digest, bytes: clock.bytes, code: lines.slice(Math.max(0, T.line - 9), T.line + 4).join('\n'), from: Math.max(1, T.line - 8), text: lines[T.line - 1], found, forms, expression: step.expression, evals, rules: o.mechanics.writes.revisions.find((/** @type {any} */ r) => r.n === T.revision) };

  return {
    ...C, order: C.commands, commands, declarations, profile, kernels, program: { ...program, modules }, artifacts, writing: writing(T.revision),
    clock: { name: clock.name, bytes: clock.bytes, digest: clock.digest, reading: { nodes: R.nodes, detections: R.found.length, plain: R.plain, model: R.model.length } },
    inspection: { ...I, keys: keys.length, pages, receipt, observed, lookup, compares, facts, decided, unverified },
    trace,
  };
}
