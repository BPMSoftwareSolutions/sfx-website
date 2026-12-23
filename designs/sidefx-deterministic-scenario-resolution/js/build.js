// @ts-check
/**
 * Build: software built from a new SEJ project, drawn in the same shell as every scene (the Explorer and the project editor, the circuit
 * view, the run overlay over it and the agent's dock). Software of every kind is built the same way, an agent included: the example builds
 * the agent Transform runs (data/build.json). Nothing here is drawn by hand. The scaffold is circuit maintenance's, from the feature
 * (applySejEdits with the feature); each later step is the SEJ edits the data keeps for it, applied by the same engine, and an edit reruns
 * every fixture already run; every fixture is run by fixtureRunOf through its kernels; a breakpoint's condition is SEJ the kernel
 * evaluates (preview) on each fixture's scope before its step; the manifest names every file by its digest, and the entry is the one the
 * interface declares. Every word is data/build.json's, every glyph a role of data/glyphs.json; nothing the data holds is written here.
 *
 *   buildStart() · buildPress(D, s, id) · buildType(s, text) · buildFiles(D, s) · buildData(D, s) · buildFacts(D, s) · buildCounts(key)
 *   buildRecord(D, s, of) · buildRequest(D, s) · buildManifest(D, s) · buildResult(D, s) · buildPage(D, s, ui) · buildEvidence(D, s, ui)
 */
import { applySejEdits, fixtureRunOf, circuitDocOfSej } from '../../circuit-maintenance/js/from-sej.js';
import { specOfPart } from '../../circuit-maintenance/js/feature.js';
import { preview } from '../../circuit-maintenance/js/sej.js';
import { validate } from '../../circuit-maintenance/js/schema.js';
import { kernelOfProvider } from '../../circuit-maintenance/js/layout.js';
import { sha256, canonical } from '../../circuit-maintenance/js/declaration.js';
import { stripOfSources, stripHtmlOf, revealOfDoc, fixtureHtmlOf, linkedRevealHtmlOf } from '../../circuit-maintenance/js/sej-strip.js';
import { fill } from '../../circuit-maintenance/js/model.js';
import { icon } from '../../circuit-maintenance/js/lens.js';
import { linesOf } from '../../coding-agent/js/syntax.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** The step the engine takes before any the data keeps: the circuit scaffolded from its feature. */
const SCAFFOLD = 'scaffold';
const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const short = (/** @type {string} */ d) => String(d ?? '').replace(/^sha256:/, '').slice(0, 10);
/** A shared reveal shown as the record itself: nothing in it is pressed again, and the provider's own spec, which Build doesn't hold, is left out. */
const unlinked = (/** @type {string} */ html) => html.replace(/<button type="button" class="lk-own"[\s\S]*?<\/button>/g, '').replace(/ data-t="[^"]*"/g, '');
const sum = (/** @type {number[]} */ xs) => xs.reduce((n, x) => n + x, 0);

/** A new project's state: nothing named, nothing written. */
export const buildStart = () => ({ name: '', iface: /** @type {string | null} */ (null), invalid: false, created: false, written: false, requested: false,
  stages: /** @type {string[]} */ ([]), ran: /** @type {string | null} */ (null), fixture: /** @type {string | null} */ (null), debug: /** @type {string | null} */ (null),
  condition: false, pauses: /** @type {string | null} */ (null), assembled: false, executed: false, sel: /** @type {string | null} */ (null),
  focus: /** @type {string | null} */ (null), edit: /** @type {any} */ (null), enlarged: false });

// ------------------------------------------------------------------ the project, worked out from the steps taken

/** The Build feature the scene speaks for: its input fields hold what the engineer names. @param {any} D @param {any} s */
const featureOf = (D, s) => D.experience.features.find((/** @type {any} */ f) => f.scene === s.scene)?.feature ?? null;
/** The kernel the run takes, and the kernel each provider's profile names. @param {any} D */
const kernelsOf = (D) => ({ kernel: D.build.kernel, kernels: { kernels: D.cm.kernels.kernels, profiles: Object.fromEntries(Object.entries(D.build.profiles).map(([p, k]) => [p, { kernel: k }])) } });

const worlds = new WeakMap();
/** The project's SEJ after the steps taken: the scaffold from each feature, then each step's edits, in the data's order. @param {any} D @param {string[]} stages */
export function worldOf(D, stages) {
  if (!worlds.has(D)) worlds.set(D, new Map());
  const m = worlds.get(D), key = stages.join('|');
  if (!m.has(key)) {
    let w = stages.includes(SCAFFOLD) ? applySejEdits({}, D.build.features.map((/** @type {any} */ f) => ({ source: f.spec.id, feature: f.spec }))) : {};
    for (const st of D.build.stages) if (stages.includes(st.id)) w = applySejEdits(w, st.edits);
    m.set(key, w);
  }
  return m.get(key);
}
/** Each feature's circuit at the steps taken. @param {any} D @param {string[]} stages */
const sourcesOf = (D, stages) => { const w = worldOf(D, stages); return D.build.features.map((/** @type {any} */ f) => w[f.spec.id]).filter(Boolean); };
/** A circuit file as the project keeps it: the SEJ alone, its ports, fixtures and feature in files of their own. @param {any} src */
const circuitOf = (src) => { const { providers, examples, feature, ...rest } = src; return rest; };
/** The providers a circuit calls, once each, in order. @param {any} src */
const providersOf = (src) => [...new Set(src.steps.filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => x.provider))];
/** Expressions the scaffold left open: a literal with no value. @param {any} v */
const openIn = (v) => { let n = 0; JSON.stringify(v ?? null, (_, x) => { if (x && x.op === 'literal' && x.value === null) n++; return x; }); return n; };
/** A port as the project keeps it: its contracts named by reference where the binder named them so. @param {any} D @param {any} p */
const keptPort = (D, p) => D.build.stages.flatMap((/** @type {any} */ st) => st.kept).filter((/** @type {any} */ e) => e.provider?.id === p.id).at(-1)?.provider ?? p;
/** A circuit as the project keeps it, its ports by reference: what a step's strip shows before and after. @param {any} D @param {any} src */
const keptOf = (D, src) => (src?.providers ? { ...src, providers: src.providers.map((/** @type {any} */ p) => keptPort(D, p)) } : src ?? null);
/** A world's short digest, the key its runs are kept under. @param {any} D @param {string[]} stages */
const worldKey = (D, stages) => short(sha256(canonical(worldOf(D, stages))));

const runs = new WeakMap();
/** A fixture run through its kernels, once per circuit. @param {any} D @param {any} src @param {any} f */
export function runOf(D, src, f) {
  if (!runs.has(src)) runs.set(src, new Map());
  const m = runs.get(src), key = JSON.stringify(f);
  if (!m.has(key)) m.set(key, fixtureRunOf(src, f, { kernel: D.build.kernel, kernels: kernelsOf(D).kernels }));
  return m.get(key);
}
/** Each request and answer a run held to its contract. @param {any} r */
const payloadsOf = (r) => sum(r.steps.flatMap((/** @type {any} */ st) => (st.calls ?? []).map((/** @type {any} */ c) => (c.request !== undefined ? 1 : 0) + (c.answerHolds ? 1 : 0))));
/** A breakpoint's condition on a fixture: the fixture run to the step, the scope there, and what the kernel finds. @param {any} D @param {any} src @param {any} f */
function pauseOf(D, src, f) {
  const C = D.build.condition, at = src.steps.findIndex((/** @type {any} */ x) => x.name === C.step);
  const r = runOf(D, { ...src, steps: src.steps.slice(0, at), outcomes: [] }, f), scope = { ...(f.given ?? {}) };
  for (const st of r.steps) /** @type {any} */ (scope)[st.name] = st.calls?.[0]?.answer ?? st.value ?? null;
  const v = r.caught ? null : preview(C.when, { input: scope });
  return { run: r, scope, holds: v?.value === true };
}
/** The paths an expression reads, in order, once each. @param {any} v @returns {string[]} */
const readsOf = (v) => { const out = /** @type {string[]} */ ([]); JSON.stringify(v ?? null, (_, x) => { if (x && x.op === 'path' && typeof x.path === 'string' && !out.includes(x.path)) out.push(x.path); return x; }); return out; };
/** The project's own input, run on the answers recorded from its providers there. @param {any} D @param {any} src */
const softwareRunOf = (D, src) => runOf(D, src, { label: D.build.words.run, given: D.build.run.given, answers: src.examples.find((/** @type {any} */ x) => x.label === D.build.run.answers)?.answers ?? {} });

// ------------------------------------------------------------------ the files, the request, the manifest and the result

const fileSets = new WeakMap();
/** Every file the project holds, by path: its features, each circuit, its ports and fixtures, and its manifest. @param {any} D @param {any} b */
function filesOf(D, b) {
  if (!fileSets.has(D)) fileSets.set(D, new Map());
  const m = fileSets.get(D), key = JSON.stringify([b.name, b.iface, b.written, b.stages, b.assembled]);
  if (m.has(key)) return m.get(key);
  const P = D.surface.workspace.paths, files = /** @type {Record<string, any>} */ ({});
  const put = (/** @type {string} */ path, /** @type {string} */ kind, /** @type {string} */ language, /** @type {any} */ value, text = `${JSON.stringify(value, null, 2)}\n`) => { files[path] = { path, name: path.split('/').at(-1), kind, language, value, text, digest: sha256(text) }; };
  if (b.written) for (const f of D.build.features) put(`${P.features}/${f.spec.id}.feature`, 'feature', 'gherkin', f.spec, f.text);
  for (const src of sourcesOf(D, b.stages)) {
    put(`${P.circuits}/${src.id}${P.sej}`, 'circuit', 'json', circuitOf(src));
    for (const p of src.providers ?? []) put(`${P.bindings}/${p.id}.json`, 'binding', 'json', keptPort(D, p));
    if (src.examples?.length) put(`${P.fixtures}/${src.id}.json`, 'fixtures', 'json', src.examples);
  }
  const listed = Object.values(files);
  put(P.manifest, 'manifest', 'json', b.assembled ? manifestOf(D, b, files) : { project: b.name, interface: b.iface, files: listed.map((f) => ({ path: f.path, kind: f.kind, digest: f.digest })) });
  m.set(key, files);
  return files;
}
/** @param {any} D @param {any} s */
export const buildFiles = (D, s) => (s.build?.created ? filesOf(D, s.build) : {});
/** Where cloud storage keeps a document of a project, by its digest. @param {any} D @param {any} b @param {string} kind @param {string} digest */
const atOf = (D, b, kind, digest) => fill(D.build.store, { project: b.name, kind, hex: digest.replace(/^sha256:/, '') });
/** The built software's manifest: the entry its interface declares, every file by digest, and the kernel over each provider. @param {any} D @param {any} b @param {Record<string, any>} files */
function manifestOf(D, b, files) {
  const P = D.surface.workspace.paths, F = D.build.features[0].spec, src = worldOf(D, b.stages)[F.id], K = kernelsOf(D);
  const iface = D.build.interfaces.find((/** @type {any} */ i) => i.id === b.iface);
  return { contractId: D.build.contracts.manifest, project: b.name, interface: b.iface,
    entry: { kind: iface.entry, circuit: files[`${P.circuits}/${src.id}${P.sej}`].digest, takes: F.input.contract, answers: F.outcomeContract, kernel: K.kernel },
    files: Object.values(files).map((f) => ({ path: f.path, kind: f.kind, digest: f.digest, at: atOf(D, b, f.path.split('/')[0], f.digest) })),
    kernels: sourcesOf(D, b.stages).flatMap(providersOf).filter((p, i, a) => a.indexOf(p) === i).map((p) => { const k = kernelOfProvider(K.kernels, p, K.kernel); return { provider: p, kernel: k?.kernel, ...(k?.through === 'profile' ? {} : { through: k?.through }) }; }) };
}
/** @param {any} D @param {any} s */
export const buildManifest = (D, s) => filesOf(D, s.build)[D.surface.workspace.paths.manifest].value;
/** The request the engineer's Build sends: the project, how its user reaches it, each feature by its digest. @param {any} D @param {any} s */
export const buildRequest = (D, s) => ({ contractId: D.build.contracts.request, project: s.build.name, interface: s.build.iface, features: D.build.features.map((/** @type {any} */ f) => sha256(f.text)) });

/**
 * What a run key counts toward what the scene saved: each expression the scaffold and the build agent wrote, each port bound, each payload
 * held to its contract, each fixture that reached its outcome, each step the built software visited and each file stored by digest.
 * @param {string} key build|scaffold|n · build|edits|stage|changes|ports · build|run|world|fixture|held|payloads · build|debug|world|fixture|payloads · build|software|world|visited|payloads · build|assemble|files
 */
export function buildCounts(key) {
  const [, kind, ...x] = key.split('|'), n = (/** @type {string} */ v) => Number(v) || 0, c = { compared: 0, placed: 0, checked: 0, traced: 0, proved: 0, stored: 0 };
  if (kind === SCAFFOLD) c.placed = n(x[0]);
  if (kind === 'edits') { c.placed = n(x[1]); c.checked = n(x[2]); }
  if (kind === 'run') { c.proved = n(x[2]); c.compared = n(x[3]); }
  if (kind === 'debug') c.compared = n(x[2]);
  if (kind === 'software') { c.traced = n(x[1]); c.compared = n(x[2]); }
  if (kind === 'assemble') c.stored = n(x[0]);
  return c;
}
/** What the build handled, from the runs it kept, each counted once. @param {any} s */
const handledOf = (s) => [...new Set(s.runs.filter((/** @type {string} */ k) => k.startsWith('build|')))].map((k) => buildCounts(/** @type {string} */ (k)))
  .reduce((a, c) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v + /** @type {any} */ (c)[k]])), { compared: 0, placed: 0, checked: 0, traced: 0, proved: 0, stored: 0 });

/** Where the build ends: each feature, its circuit and its fixtures, every document by digest, and what it handled. @param {any} D @param {any} s */
export function buildResult(D, s) {
  const b = s.build, files = filesOf(D, b), P = D.surface.workspace.paths, C = D.build.contracts;
  const feats = D.build.features.filter((/** @type {any} */ f) => worldOf(D, b.stages)[f.spec.id]).map((/** @type {any} */ f) => {
    const src = worldOf(D, b.stages)[f.spec.id], rs = (src?.examples ?? []).map((/** @type {any} */ x) => runOf(D, src, x));
    return { feature: f.spec.id, digest: sha256(f.text), circuit: files[`${P.circuits}/${src.id}${P.sej}`].digest, fixtures: rs.length, held: rs.filter((/** @type {any} */ r) => r.holds).length, rs, src };
  });
  const total = sum(feats.map((f) => f.fixtures)), held = sum(feats.map((f) => f.held)), built = b.assembled && held === total;
  const miss = feats.flatMap((f) => f.rs.filter((/** @type {any} */ r) => !r.holds).map((/** @type {any} */ r) => ({ f, r })))[0];
  const doc = (/** @type {string} */ contract, /** @type {any} */ v) => { const d = sha256(canonical(v)); return { contract, digest: d, at: atOf(D, b, contract, d) }; };
  const manifest = files[P.manifest].value;
  return { contractId: C.result, status: built ? D.build.outcomes.built : D.build.outcomes.unbuilt, project: b.name, interface: b.iface, ...(built ? { manifest: sha256(canonical(manifest)) } : {}),
    features: feats.map(({ rs, src, ...f }) => f), fixtures: { total, held },
    ...(built ? {} : { failed: miss ? { feature: miss.f.feature, fixture: miss.r.label, step: miss.r.caught?.step ?? miss.r.steps.at(-1)?.name, side: miss.r.caught?.side ?? D.build.outcomes.missed } : { feature: feats[0].feature, fixture: '', step: '', side: D.build.outcomes.missed } }),
    documents: [...D.build.features.map((/** @type {any} */ f) => doc(C.spec, f.spec)), ...feats.map((f) => doc(C.source, circuitOf(f.src))), ...(b.assembled ? [doc(C.manifest, manifest)] : [])],
    handled: handledOf(s) };
}

// ------------------------------------------------------------------ the presses

/** The state after a press of Build's. @param {any} D @param {any} s @param {string} id the target after `build:` */
export function buildPress(D, s, id) {
  const b = s.build, [cmd, ...rest] = id.split(':'), arg = rest.join(':'), P = D.surface.workspace.paths, W = D.build.words;
  const set = (/** @type {any} */ x, /** @type {any} */ more = {}) => ({ ...s, ...more, build: { ...b, ...x } });
  const open = (/** @type {string} */ path) => ({ ide: { ...s.ide, file: path, tabs: [...new Set([...s.ide.tabs, path])], expanded: path.includes('/') ? [...new Set([...s.ide.expanded, path.split('/')[0]])] : s.ide.expanded } });
  const kept = (/** @type {string[]} */ keys) => ({ runs: [...s.runs, ...keys] });
  const src = sourcesOf(D, b.stages)[0] ?? null, circuit = src ? `${P.circuits}/${src.id}${P.sej}` : P.manifest;
  const fixtureKeys = (/** @type {string[]} */ stages) => sourcesOf(D, stages).flatMap((x) => (x.examples ?? []).map((/** @type {any} */ f) => { const r = runOf(D, x, f); return `build|run|${worldKey(D, stages)}|${f.label}|${r.holds ? 1 : 0}|${payloadsOf(r)}`; }));
  switch (cmd) {
    case 'interface': return set({ iface: arg, invalid: false });
    case 'create': {
      // The name and the interface held to the Build feature's own input fields, as its request will be.
      const given = { project: b.name, interface: b.iface }, fields = featureOf(D, s)?.input.fields ?? [];
      const bad = fields.some((/** @type {any} */ f) => f.name in given && validate(f.schema, /** @type {any} */ (given)[f.name]).length);
      return bad ? set({ invalid: true }) : set({ created: true, invalid: false }, { ...open(P.manifest), quiet: false });
    }
    case 'write': return set({ written: true, sel: null, focus: null }, open(`${P.features}/${D.build.features[0].spec.id}.feature`));
    case 'go': return set({ requested: true, focus: 'request', sel: null }, { dock: true, quiet: false, focus: null, said: [...s.said, { you: true, says: W.asks }] });
    case SCAFFOLD: case 'stage': {
      const step = cmd === SCAFFOLD ? SCAFFOLD : arg, st = D.build.stages.find((/** @type {any} */ x) => x.id === step);
      if ((cmd === 'stage' && !st) || b.stages.includes(step)) return s;
      const next = [...b.stages, step], after = sourcesOf(D, next)[0];
      const edits = st?.edits ?? [], changes = edits.filter((/** @type {any} */ e) => e.change).length, ports = edits.filter((/** @type {any} */ e) => e.provider).length;
      const file = ports ? `${P.bindings}/${edits.find((/** @type {any} */ e) => e.provider).provider.id}.json` : edits.some((/** @type {any} */ e) => e.example) ? `${P.fixtures}/${after.id}.json` : `${P.circuits}/${after.id}${P.sej}`;
      const key = cmd === SCAFFOLD ? `build|${SCAFFOLD}|${sum(sourcesOf(D, next).map((x) => x.steps.length + x.outcomes.length))}` : `build|edits|${step}|${changes}|${ports}`;
      // An edit reruns every fixture already run, on the new SEJ.
      return set({ stages: next, edit: { from: b.stages, to: next, step }, debug: null, pauses: null, ran: b.ran ? worldKey(D, next) : null, sel: null, focus: null },
        { ...open(file), ...kept([key, ...(b.ran ? fixtureKeys(next) : [])]) });
    }
    case 'run-fixtures': {
      const rs = (src?.examples ?? []).map((/** @type {any} */ f) => runOf(D, src, f)), caught = rs.find((/** @type {any} */ r) => !r.holds);
      return set({ ran: worldKey(D, b.stages), fixture: (caught ?? rs[0])?.label ?? null, debug: null, pauses: null, sel: null, focus: null, edit: null }, kept(fixtureKeys(b.stages)));
    }
    case 'fixture': return set({ fixture: b.fixture === arg ? null : arg, sel: null, focus: b.fixture === arg ? null : 'fixture' }, { dock: true, quiet: false, focus: null });
    case 'debug': {
      const f = src?.examples?.find((/** @type {any} */ x) => x.label === arg);
      if (!f) return s;
      return set({ debug: arg, fixture: arg, pauses: null, sel: null, focus: null }, { ...open(circuit), ...kept([`build|debug|${worldKey(D, b.stages)}|${arg}|${payloadsOf(runOf(D, src, f))}`]) });
    }
    case 'condition': return set({ condition: !b.condition, pauses: null });
    case 'debug-all': return set({ pauses: worldKey(D, b.stages), debug: null, sel: null, focus: null }, { ...open(circuit), ...kept((src?.examples ?? []).map((/** @type {any} */ f) => `build|debug|${worldKey(D, b.stages)}|${f.label}|${payloadsOf(pauseOf(D, src, f).run)}`)) });
    case 'stop': return set({ debug: null, pauses: null });
    case 'assemble': {
      const n = Object.values(filesOf(D, { ...b, assembled: true })).filter((f) => f.kind !== 'manifest').length;
      return set({ assembled: true, edit: null, sel: null, focus: null }, { ...open(P.manifest), ...kept([`build|assemble|${n}`]) });
    }
    case 'run': {
      if (!src) return s;
      const r = softwareRunOf(D, src);
      return set({ executed: true, fixture: null, debug: null, pauses: null, sel: null, focus: 'run' }, { dock: true, quiet: false, focus: null, ...kept([`build|software|${worldKey(D, b.stages)}|${r.steps.filter((/** @type {any} */ x) => !x.skipped).length}|${payloadsOf(r)}`]) });
    }
    case 'part': return set({ sel: b.sel === arg ? null : arg, focus: null }, { dock: true, quiet: false, focus: null });
    case 'tile': return set({ focus: b.focus === `tile:${arg}` ? null : `tile:${arg}`, sel: null }, { dock: true, quiet: false, focus: null });
    case 'show': return set({ focus: b.focus === arg ? null : arg, sel: null }, { dock: true, quiet: false, focus: null });
    case 'strip': return set({ focus: b.focus === `strip:${arg}` ? null : `strip:${arg}`, sel: null }, { dock: true, quiet: false, focus: null });
    case 'zoom': return set({ enlarged: !b.enlarged });
    case 'close': return set({ sel: null, focus: null });
    case 'open': return { ...s, ...open(arg) };
    default: throw new Error(`no target build:${id}`);
  }
}
/** What the engineer types as the project's name. @param {any} s @param {string} text */
export const buildType = (s, text) => ({ ...s, build: { ...s.build, name: text, invalid: false } });

// ------------------------------------------------------------------ what the screens and the agent read

/** @param {any} D @param {any} s */
export function buildData(D, s) {
  const b = s.build;
  if (!b) return null;
  const W = D.build.words, P = D.surface.workspace.paths, files = buildFiles(D, s), F = D.build.features[0], src = sourcesOf(D, b.stages)[0] ?? null;
  const iface = D.build.interfaces.find((/** @type {any} */ i) => i.id === b.iface), K = kernelsOf(D);
  const rs = src && b.ran ? (src.examples ?? []).map((/** @type {any} */ f) => runOf(D, src, f)) : [];
  const held = rs.filter((/** @type {any} */ r) => r.holds).length, total = (src?.examples ?? []).length;
  const dbg = b.debug && src ? runOf(D, src, src.examples.find((/** @type {any} */ f) => f.label === b.debug)) : null, at = dbg?.caught ? dbg.steps.find((/** @type {any} */ x) => x.name === dbg.caught.step) : null;
  const pauses = b.pauses && src ? src.examples.map((/** @type {any} */ f) => ({ f, p: pauseOf(D, src, f) })) : null;
  const sw = b.executed && src ? softwareRunOf(D, src) : null, outcome = sw ? F.spec.outcomes.find((/** @type {any} */ o) => o.id === sw.outcome) : null;
  const step = b.sel?.startsWith('operation:') ? src?.steps.find((/** @type {any} */ x) => `operation:${x.name}` === b.sel || `operation:${x.name}${D.cm.sej.derives.requestSuffix}` === b.sel) : null;
  const row = step ? F.spec.providers.find((/** @type {any} */ p) => p.step === step.name) : null;
  const manifest = b.assembled ? files[P.manifest].value : null, ports = src?.providers?.length ?? 0;
  const kernels = src ? providersOf(src).map((p) => { const k = kernelOfProvider(K.kernels, p, K.kernel); return [p, k?.kernel, k?.through]; }) : [];
  const last = b.edit ? D.build.stages.find((/** @type {any} */ x) => x.id === b.edit.step) : null;
  const hash = (/** @type {any} */ v) => (/^[0-9a-f]{40}$/.test(String(v)) ? String(v).slice(0, 10) : String(v));
  return {
    project: b.name, name: D.build.name, interface: iface?.word ?? null, entry: iface?.entry ?? null, created: b.created, file: s.ide.file?.split('/').at(-1) || null, path: s.ide.file || null,
    files: Object.keys(files).length, features: b.written ? D.build.features.length : 0, feature: b.written ? `${F.spec.id}.feature` : null, title: F.spec.title,
    parsed: b.written ? { inputs: F.spec.input.fields.length, outcomes: F.spec.outcomes.length, providers: new Set(F.spec.providers.map((/** @type {any} */ p) => p.id)).size, steps: F.spec.providers.length, scenarios: F.spec.scenarios.length } : null,
    request: b.requested ? { contract: D.build.contracts.request, features: D.build.features.length, digest: short(sha256(F.text)) } : null,
    circuit: src?.id ?? null, steps: src?.steps.length ?? 0, open: openIn(src ? circuitOf(src) : null), outcomes: src?.outcomes.length ?? 0,
    stage: last?.word ?? (b.edit ? D.build.scaffold.word : null), wrote: last ? last.edits.length : b.edit ? (src?.steps.length ?? 0) + (src?.outcomes.length ?? 0) : 0,
    ports, kernels: kernels.map(([p, k, t]) => [p, D.cm.kernels.kernels.find((/** @type {any} */ x) => x.id === k)?.word ?? k, t]), kernelCount: new Set(kernels.map((x) => x[1])).size,
    part: b.sel ? b.sel.split(':').slice(1).join(':') || b.sel : null,
    sel: step ? { step: step.name, provider: step.provider ?? null, asks: row?.says ?? null, kernel: step.provider ? kernelOfProvider(K.kernels, step.provider, K.kernel)?.kernel : K.kernel } : null,
    fixtures: (src?.examples ?? []).map((/** @type {any} */ f) => [f.label, f.expect?.outcome ?? W.none]), total, held, ran: !!b.ran,
    caught: rs.filter((/** @type {any} */ r) => r.caught).length, results: rs.map((/** @type {any} */ r) => [r.label, r.holds ? r.outcome : fill(W.caught, r.caught)]),
    debug: at ? { fixture: dbg.label, step: dbg.caught.step, side: dbg.caught.side, error: dbg.caught.errors.map((/** @type {any} */ e) => e.message).join('; '), provider: at.provider, fields: Object.keys(at.calls?.[0]?.request ?? {}).length } : null,
    condition: b.condition ? { step: D.build.condition.step, text: JSON.stringify(D.build.condition.when), reads: readsOf(D.build.condition.when).join(', ') } : null,
    pauses: pauses ? { paused: pauses.filter((x) => x.p.holds).length, total: pauses.length, rows: pauses.map(({ f, p }) => [f.label, p.holds ? fill(W.paused, { step: D.build.condition.step }) : W.passed]) } : null,
    manifest: manifest ? { count: manifest.files.length, digest: short(sha256(canonical(manifest))), rows: manifest.files.map((/** @type {any} */ f) => [f.path, short(f.digest)]), entry: manifest.entry.kind, kernels: manifest.kernels.length } : null,
    run: sw ? { outcome: sw.outcome, says: outcome?.says ?? W.none, input: Object.values(D.build.run.given).map(hash).join(' @ '), steps: sw.steps.filter((/** @type {any} */ x) => !x.skipped).length, kernel: sw.kernel, holds: !sw.caught && !!sw.outcome } : null,
    built: b.assembled && total > 0 && held === total,
  };
}
/** The facts the build agent's words are filled from. @param {any} D @param {any} s */
export function buildFacts(D, s) {
  const d = buildData(D, s);
  return d ? { buildName: d.name, buildSteps: d.steps, buildOpen: d.open, buildWrote: d.wrote, buildPorts: d.ports, buildKernels: d.kernelCount, buildFixtures: d.total, buildHeld: d.held, buildFiles: d.manifest?.count ?? 0, buildOutcomes: d.outcomes } : {};
}
/** The record an agent's turn rests on: what the step wrote. @param {any} D @param {any} s @param {string} of */
export function buildRecord(D, s, of) {
  const b = s.build, src = sourcesOf(D, b.stages)[0] ?? null;
  if (of === SCAFFOLD) return src ? circuitOf(sourcesOf(D, [SCAFFOLD])[0]) : null;
  if (of === 'request') return b.requested ? buildRequest(D, s) : null;
  if (of === 'manifest') return b.assembled ? buildManifest(D, s) : null;
  return b.stages.includes(of) ? D.build.stages.find((/** @type {any} */ x) => x.id === of)?.kept ?? null : null;
}

// ------------------------------------------------------------------ the page

/**
 * The project editor's code: line numbers, the painted text, a breakpoint on the condition's step and the step paused at.
 * @param {any} D @param {any} f @param {any} b @param {any} ui
 */
function codeHtml(D, f, b, ui) {
  const W = D.build.words, lines = linesOf(D, f.language, f.text), source = f.text.split('\n');
  const lineOf = (/** @type {string} */ step) => source.findIndex((/** @type {string} */ l) => l.trim().startsWith(`"name": ${JSON.stringify(step)}`));
  const circuit = f.kind === 'circuit', at = circuit ? lineOf(D.build.condition.step) : -1;
  const src = sourcesOf(D, b.stages)[0], dbg = b.debug && src ? runOf(D, src, src.examples.find((/** @type {any} */ x) => x.label === b.debug)) : null;
  const pc = circuit ? (dbg?.caught ? lineOf(dbg.caught.step) : b.pauses ? at : -1) : -1;
  const label = `${b.condition ? W.removeCondition : W.setCondition} · ${D.build.condition.step}`;
  const mark = (/** @type {number} */ i) => (i === at ? `<button type="button" class="ed-bp${b.condition ? ' on cond' : ''}" data-t="build:condition" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${b.condition}"></button>` : '');
  const numbers = lines.map((_, i) => `<span class="${i === pc ? 'ed-pc' : ''}">${mark(i)}${i + 1}</span>`).join('');
  const body = lines.map((l, i) => `<div class="ed-line${i === pc ? ' ed-pc' : ''}">${l || ' '}</div>`).join('');
  return `<div class="ed-code sr-bcode" data-path="${esc(f.path)}"><div class="ed-gutter">${numbers}</div><div class="ed-text"><pre class="ed-paint">${body}</pre></div></div>`;
}

/** What stands under the code: the feature parsed, the step a debug paused at, the fixtures a condition paused in, what the software answered. @param {any} D @param {any} s @param {any} d @param {any} f @param {any} ui */
function belowHtml(D, s, d, f, ui) {
  const W = D.build.words, b = s.build, src = sourcesOf(D, b.stages)[0];
  if (d.debug) {
    const r = runOf(D, src, src.examples.find((/** @type {any} */ x) => x.label === b.debug)), st = r.steps.find((/** @type {any} */ x) => x.name === r.caught.step), c = st.calls?.[0];
    return `<section class="sr-bdebug" data-paused="${esc(d.debug.step)}"><header>${icon(GL.pause)}<b>${esc(fill(W.paused, d.debug))}</b><small>${esc(d.debug.fixture)} · ${esc(fill(W.caught, d.debug))}</small>${ui.btn('build:stop', icon(GL.stop), 'tb icon-only', W.stop)}</header>`
      + `<div class="sr-bpair"><div><p class="sr-q">${icon(GL.visit)}${esc(W.request)}</p>${ui.json(c?.request ?? null)}</div><div><p class="sr-q">${icon(GL.serves)}${esc(W.contract)} · ${esc(st.provider)}</p>${ui.json(st.contracts?.request ?? null)}</div></div>`
      + `<p class="sr-brefused" role="alert">${icon(GL.counterexample)}<b>${esc(W.refused)}</b> ${r.caught.errors.map((/** @type {any} */ e) => `<code>${esc(e.at || '/')}</code> ${esc(e.message)}`).join('; ')}</p></section>`;
  }
  if (d.pauses) {
    const C = D.build.condition, items = src.examples.map((/** @type {any} */ x) => ({ x, p: pauseOf(D, src, x) }));
    return `<section class="sr-bdebug" data-paused="${esc(C.step)}"><header>${icon(GL.condition)}<b>${esc(fill(W.pausedIn, d.pauses))}</b><small>${esc(W.condition)} · ${esc(C.step)}</small>${ui.btn('build:stop', icon(GL.stop), 'tb icon-only', W.stop)}</header>`
      + `<div class="sr-ev"><p class="sr-q">${icon(GL.condition)}${esc(W.when)}</p>${ui.json(C.when)}</div>`
      + items.map(({ x, p }) => `<div class="sr-ev"><p class="sr-q">${icon(p.holds ? GL.pause : GL.ok)}<b>${esc(x.label)}</b> · ${esc(p.holds ? fill(W.paused, C) : W.passed)}</p>${p.holds ? ui.json(Object.fromEntries(Object.entries(p.scope).filter(([k]) => !(k in (x.given ?? {}))))) : ''}</div>`).join('') + '</section>';
  }
  if (d.run && f.kind === 'manifest') {
    const r = softwareRunOf(D, src);
    return `<section class="sr-bdebug" data-run="${esc(d.run.outcome)}"><header>${icon(GL.run)}<b>${esc(W.user)}</b><small>${esc(d.run.input)}</small></header><p class="sr-q">${icon(d.run.holds ? GL.ok : GL.counterexample)}<b>${esc(d.run.outcome)}</b> · ${esc(d.run.says)}</p>${ui.json(r.result)}</section>`;
  }
  if (f.kind === 'feature' && d.parsed) return `<div class="sr-obs">${ui.guide(GL.read, W.parsed, f.value.title)}${[['inputs', GL.visit], ['outcomes', GL.ok], ['providers', GL.member], ['scenarios', GL.scenario]].map(([k, g]) => ui.guide(g, `${W[k]} · ${d.parsed[k]}`, W[`${k}About`])).join('')}</div>`;
  return '';
}

/**
 * Build's page: before the project exists, its name and how its user reaches it; then the tiles, the circuit view with the run overlay
 * over it beside the project editor, and under it what the last step changed in the SEJ. @param {any} D @param {any} s @param {any} ui
 */
export function buildPage(D, s, ui) {
  const b = s.build, W = D.build.words, d = /** @type {any} */ (buildData(D, s));
  if (!b.created) {
    const kinds = D.build.interfaces.map((/** @type {any} */ i) => ui.btn(`build:interface:${i.id}`, `${icon(i.glyph)}<span>${esc(i.word)}</span>`, `seg-b${b.iface === i.id ? ' on' : ''}`, `${W.interface} · ${i.word}`)).join('');
    const body = `<div class="sr-bnew"><label class="sr-bfield"><span>${esc(W.name)}</span><input type="text" data-t="input:build-name" data-form="build-name" value="${esc(b.name)}" spellcheck="false" autocomplete="off"${b.invalid ? ' aria-invalid="true"' : ''}></label>`
      + `<div class="sr-bfield"><span>${esc(W.interface)}</span><div class="seg" role="radiogroup" aria-label="${esc(W.interface)}">${kinds}</div></div>${b.invalid ? `<p class="ed-note" role="alert">${icon(GL.counterexample)}<span>${esc(W.invalid)}</span></p>` : ''}</div>`;
    return `<div class="sr-page">${ui.lens('info', GL.create, W.newTitle, W.newLine, body, 'sr-run sr-asml', ui.btn('build:create', `${icon(GL.create)}<span>${esc(W.create)}</span>`, 'act primary', W.createAbout))}</div>`;
  }
  const P = D.surface.workspace.paths, files = buildFiles(D, s), src = sourcesOf(D, b.stages)[0] ?? null, K = kernelsOf(D);
  // The tiles: what each counts, each opening its record.
  const ready = { project: true, features: b.written, circuit: !!src, bindings: d.ports > 0, fixtures: d.ran, manifest: b.assembled };
  const tone = { project: 'info', features: 'info', circuit: d.open ? 'amber' : 'green', bindings: 'green', fixtures: d.ran ? (d.held === d.total ? 'green' : 'red') : 'info', manifest: 'green' };
  const tiles = `<div class="tiles sr-tiles sr-compact">${D.build.tiles.map((/** @type {any} */ t) => { const on = /** @type {any} */ (ready)[t.shows], v = on ? fill(t.value, d) : t.none; return ui.tile(on ? /** @type {any} */ (tone)[t.shows] : 'info', t.glyph, t.label, v, t.about, `build:tile:${t.id}`, b.focus === `tile:${t.id}`); }).join('')}${ui.gainTile}</div>`;
  // What the last step changed in the SEJ, before and after: circuit maintenance's shared strip.
  let strip = '';
  if (b.edit && src) {
    const before = keptOf(D, sourcesOf(D, b.edit.from)[0]), after = keptOf(D, sourcesOf(D, b.edit.to)[0]);
    strip = `<section class="sej-strip sr-strip" aria-label="${esc(fill(W.strip, d))}"><h3 class="sr-strip-h">${icon(GL.edit)}<span>${esc(fill(W.strip, d))}</span></h3>${stripHtmlOf(stripOfSources(before, after, { D: D.cm }), { D: D.cm, W: D.cm.strip, paint: ui.paint }).replace(/data-t="strip-([a-z-]+)"/g, 'data-t="build:strip:$1"')}</section>`;
  }
  // The run on the circuit: the fixture debugged, else the software's run, else the fixture open.
  const lit = !src ? null : b.debug ? runOf(D, src, src.examples.find((/** @type {any} */ x) => x.label === b.debug)) : b.executed ? softwareRunOf(D, src) : b.ran ? runOf(D, src, src.examples.find((/** @type {any} */ x) => x.label === b.fixture) ?? src.examples[0]) : null;
  const drawing = src ? (() => { const c = ui.circuit(src, K, { sel: b.sel ? b.sel : null, lights: ui.lights(src, K, lit), prefix: 'build:part:' }); return ui.canvas(`build-${b.stages.join('-')}-${b.fixture}-${b.debug}-${b.executed}`, c.w, c.h, c.svg, fill(W.circuitTitle, d), b.sel ?? ''); })()
    : `<p class="ed-note">${icon(GL.agent)}<span>${esc(b.written ? W.ready : W.empty)}</span></p>`;
  // The run overlay: each fixture and what it reached, the caught ones debuggable; the conditional breakpoint's run of every fixture.
  const overlay = d.total ? `<div class="sr-obs sr-runs">${ui.guide(GL.fixture, `${W.fixtures} · ${d.ran ? fill(W.held, d) : d.total}`, W.fixturesAbout)}${(src?.examples ?? []).map((/** @type {any} */ f) => {
    const r = d.ran ? runOf(D, src, f) : null;
    return ui.guide(r ? (r.holds ? GL.ok : GL.counterexample) : GL.fixture, r ? `${f.label} · ${r.holds ? r.outcome : fill(W.caught, r.caught)}` : f.label, r?.caught ? r.caught.errors.map((/** @type {any} */ e) => e.message).join('; ') : f.expect?.outcome ?? '', `${r ? (r.holds ? 'tone-green' : 'tone-red') : ''}${b.fixture === f.label ? ' on' : ''}`, `build:fixture:${f.label}`)
      + (r && !r.holds ? ui.btn(`build:debug:${f.label}`, `${icon(GL.debug)}<span>${esc(W.debug)}</span>`, `act${b.debug === f.label ? ' on' : ''}`, W.debugAbout) : '');
  }).join('')}${d.run ? ui.guide(GL.execute, `${W.user} · ${d.run.outcome}`, d.run.says, `${d.run.holds ? 'tone-green' : 'tone-red'}${b.focus === 'run' ? ' on' : ''}`, 'build:show:run') : ''}${b.condition ? ui.btn('build:debug-all', `${icon(GL.condition)}<span>${esc(W.debugAll)}</span>`, `act${b.pauses ? ' on' : ''}`, W.debugAllAbout) : ''}</div>` : '';
  const acts = (!b.written ? ui.btn('build:write', `${icon(GL.serves)}<span>${esc(W.write)}</span>`, 'act primary', W.writeAbout) : '')
    + (b.written && !b.requested ? ui.btn('build:go', `${icon(GL.build)}<span>${esc(W.build)}</span>`, 'act primary', W.buildAbout) : '')
    + (d.total ? ui.btn('build:run-fixtures', `${icon(GL.run)}<span>${esc(W.runFixtures)}</span>`, 'act', W.runFixturesAbout) : '')
    + (b.assembled ? ui.btn('build:run', `${icon(GL.execute)}<span>${esc(W.run)}</span>`, 'act primary', W.runAbout) : '');
  // The project editor: the file open, in colour, and what stands under it.
  const f = files[s.ide.file] ?? files[P.manifest];
  const editor = `<section class="sr-output sr-project" aria-label="${esc(W.editor)}"><div class="sr-result-title"><strong title="${esc(f.path)}">${esc(f.name)}</strong><span title="${esc(f.digest)}">${esc(short(f.digest))}</span>${ui.btn('build:zoom', icon(b.enlarged ? GL.close : GL.enlarge), 'tb', b.enlarged ? W.shrink : W.expand)}</div>${codeHtml(D, f, b, ui)}${belowHtml(D, s, d, f, ui)}</section>`;
  const body = `<div class="sr-runh">${overlay}${ui.camBar}</div><div class="sr-execution${b.enlarged ? ' enlarged' : ''}">${drawing}${editor}</div>`;
  // The circuit view first, sized by its splitter; what the step changed in its SEJ under it.
  return `<div class="sr-page">${tiles}${ui.lens(d.ran && d.held < d.total ? 'red' : 'info', GL.build, fill(W.circuitTitle, d), src ? fill(W.circuitLine, d) : W.emptyLine, body, 'sr-run sr-asml', acts)}${strip}</div>`;
}

/** The record behind what is pressed in Build, at its pointer, with what produced it. @param {any} D @param {any} s @param {any} ui */
export function buildEvidence(D, s, ui) {
  const b = s.build, W = D.build.words, E = D.build.evidence, src = sourcesOf(D, b.stages)[0] ?? null, files = buildFiles(D, s), P = D.surface.workspace.paths;
  if (b.sel && src) {
    // A part revealed: the piece of the canonical feature it comes from beside the SEJ it became, linked.
    const doc = circuitDocOfSej(src), part = b.sel, r = revealOfDoc(doc, part), st = src.steps.find((/** @type {any} */ x) => `operation:${x.name}` === part);
    const sej = ui.block(E.sej, st ?? r?.expression ?? null, `${src.id}${st ? ` /steps/${st.name}` : ''}`);
    const reveal = linkedRevealHtmlOf(specOfPart(D.build.features[0].spec, part, { requestSuffix: D.cm.sej.derives.requestSuffix }), sej, { D: D.cm, W: D.cm.panels.feature, paint: ui.paint, icon });
    return ui.wrap(`${ui.head(GL.edit, part.split(':').slice(1).join(':') || part, `${src.id} · ${part}`)}${unlinked(reveal)}${ui.proc(E.processes.part)}`);
  }
  if (b.focus === 'request' && b.requested) return ui.wrap(`${ui.head(GL.build, W.build, W.asks)}${ui.block(E.request, buildRequest(D, s), D.build.contracts.request)}${ui.proc(E.processes.request)}`);
  if (b.focus === 'fixture' && b.fixture && src && b.ran) {
    const r = runOf(D, src, src.examples.find((/** @type {any} */ x) => x.label === b.fixture));
    const html = fixtureHtmlOf(r, { D: D.cm, W: D.cm.panels.fixture, paint: ui.paint, icon, kernels: D.cm.kernels.kernels });
    return ui.wrap(`${ui.head(r.holds ? GL.ok : GL.counterexample, r.label, r.holds ? r.outcome : fill(W.caught, r.caught))}${unlinked(html)}${ui.proc(E.processes.fixture)}`);
  }
  if (b.focus === 'run' && b.executed && src) {
    const r = softwareRunOf(D, src);
    return ui.wrap(`${ui.head(GL.execute, W.user, r.outcome ?? W.none)}${ui.block(E.run, { given: r.given, outcome: r.outcome, result: r.result, kernel: r.kernel, steps: r.steps.map((/** @type {any} */ x) => x.name) })}${ui.proc(E.processes.run)}`);
  }
  if (b.focus?.startsWith('strip:') && b.edit) {
    // A part of the strip pressed: what the step changed, the part's own piece of it where the strip keeps one by that name.
    const item = /** @type {any} */ (stripOfSources(keptOf(D, sourcesOf(D, b.edit.from)[0]), keptOf(D, sourcesOf(D, b.edit.to)[0]), { D: D.cm })), part = b.focus.slice(6), d = /** @type {any} */ (buildData(D, s));
    return ui.wrap(`${ui.head(GL.edit, fill(W.strip, d), part)}${ui.block(E.strip, part in item ? item[part] : item, `${item.cap} · ${part}`)}${ui.proc(E.processes.strip)}`);
  }
  if (b.focus?.startsWith('tile:')) {
    const t = D.build.tiles.find((/** @type {any} */ x) => `tile:${x.id}` === b.focus), v = t.shows === 'project' ? files[P.manifest]?.value ?? null
      : t.shows === 'features' ? (b.written ? D.build.features.map((/** @type {any} */ f) => ({ feature: f.spec.id, digest: sha256(f.text), scenarios: f.spec.scenarios.map((/** @type {any} */ x) => x.id) })) : null)
      : t.shows === 'circuit' ? (src ? circuitOf(src) : null)
      : t.shows === 'bindings' ? (src?.providers ?? []).map((/** @type {any} */ p) => keptPort(D, p))
      : t.shows === 'fixtures' ? (src?.examples ?? []).map((/** @type {any} */ f) => { const r = b.ran ? runOf(D, src, f) : null; return { fixture: f.label, expect: f.expect?.outcome ?? null, reached: r?.outcome ?? null, caught: r?.caught ?? null }; })
      : b.assembled ? buildResult(D, s) : null;
    return ui.wrap(`${ui.head(t.glyph, t.label, t.about)}${ui.block(E.record, v, t.from)}${ui.proc(E.processes[t.shows])}`);
  }
  return '';
}
