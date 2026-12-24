// @ts-check
/**
 * Prove a capability end to end on every kernel: the backend Build builds in the scene's project (js/build.js keeps it) and the frontend
 * that calls it (kept here, a project of the bundle's beside it), each drawn from the data scripts/prove/prove.mjs ran for real. Nothing
 * here runs a kernel or a compiler: every table is the proof's record (D.prove.proof), by digest, and the bundle refuses a proof of
 * anything since changed, so what the screen shows is what ran.
 *
 *   - The program admitter: the backend's SEJ as a program each kernel's contract admits, and the draft with an operator its profile
 *     leaves out refused at its pointer (the plan's admission cases, data/prove/plan.json).
 *   - The adapter generator: the database port written in every kernel's language from the engineer's recipe (circuit maintenance's
 *     js/adapter.js, in the bundle), every line credited to the rule that wrote it, at the rules' revision.
 *   - The fixture generator: every boundary input run for real against a fresh database, a fixture kept for every path (the proof's).
 *   - The scenario runner: every backend fixture on every kernel, each against a fresh copy of the database, before and after the repair.
 *   - The kernel comparer: the first pointer where the kernel that differs parts from the others, its value beside theirs, and the repair:
 *     a revision of that kernel's adapter rules, the adapter written again by the generator.
 *   - The language projector: the circuit written in each kernel's language, compiled with warnings as errors, run natively on every
 *     fixture and every expression read back to its SEJ.
 *   - The frontend: its feature typed and compiled into its SEJ (Build's compileOf and worldOf), the backend capability bound to the step
 *     that calls it, its fixtures run through the page kernel, and the form submitted end to end with the backend on each kernel.
 *
 * Every word and glyph is data/prove.json's, every value the proof's, every project the bundle's; nothing the data holds is written here.
 *
 *   proveStart() · provePress(D, s, id) · proveType(D, s, t, text) · proveData(D, s) · proveCounts(key) · proveWindows(D, s, ui)
 *   proveEvidence(D, s, ui) · provePresent(D, s) · proveActive(D, s) · proveOpened(D, s, y, id)
 */
import { worldOf, workOf, runOf, projectData, compileOf, kernelsOf } from './build.js';
import { fixtureRunOf } from '../../circuit-maintenance/js/from-sej.js';
import { sha256, canonical } from '../../circuit-maintenance/js/declaration.js';
import { fill } from '../../circuit-maintenance/js/model.js';
import { icon } from '../../circuit-maintenance/js/lens.js';
import { editOf } from '../../coding-agent/js/syntax.js';
import { stripOfSources, stripHtmlOf } from '../../circuit-maintenance/js/sej-strip.js';

const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const short = (/** @type {string} */ d) => String(d ?? '').replace(/^sha256:/, '').slice(0, 10);
const base = (/** @type {string} */ p) => String(p).split('/').at(-1) ?? '';

/** The proof's steps, in the order the engineer takes them: only the next is offered. */
const STEPS = ['write', 'admit', 'try', 'adapters', 'bind', 'fixtures', 'run', 'compare', 'repair', 'prove', 'project', 'web', 'web-bind', 'web-write', 'web-run', 'submit', 'every'];

/** The proof's state: nothing done, no frontend yet, nothing selected. */
export const proveStart = () => ({ did: /** @type {string[]} */ ([]), web: /** @type {any} */ (null), sel: /** @type {string | null} */ (null), focus: /** @type {string | null} */ (null), front: false });

// ------------------------------------------------------------------ the two projects and the proof

/** @param {any} D */ const X = (D) => D.prove.proof;
/** @param {any} D */ const backProject = (D) => D.projects[D.prove.plan.backend];
/** @param {any} D */ const webProject = (D) => D.projects[D.prove.plan.frontend];
/** A kernel's name, as the kernels document gives it. @param {any} D @param {string} k */
const kernelWord = (D, k) => D.cm.kernels.kernels.find((/** @type {any} */ x) => x.id === k)?.word ?? k;
/** @param {any} s @param {string} step */ const did = (s, step) => !!s.prove?.did.includes(step);
/** The backend's circuit, as Build keeps the scene's project. @param {any} D @param {any} s */
function backendOf(D, s) {
  if (!s.build?.created || !s.build.spec) return null;
  const w = worldOf(D, workOf(s.build));
  return w[s.build.spec.id] ?? null;
}
/** The frontend's work, kept as Build keeps a project's. @param {any} D @param {any} s */
const webWork = (D, s) => ({ project: D.prove.plan.frontend, spec: s.prove?.web?.spec ?? null, done: s.prove?.web?.done ?? [], typed: {}, extra: [] });
/** The frontend's circuit at what was written. @param {any} D @param {any} s */
function frontendOf(D, s) {
  if (!s.prove?.web?.spec) return null;
  return worldOf(D, webWork(D, s))[s.prove.web.spec.id] ?? null;
}
/** The step that ends the proof's run of a given step, once each, by its place in the order. @param {any} D @param {any} s */
function nextOf(D, s) {
  const p = s.prove, b = s.build;
  if (!p || !b?.spec) return null;
  const Db = projectData(D, b.project), binds = Db.build.stages.filter((/** @type {any} */ st) => st.how === 'press').every((/** @type {any} */ st) => b.done.includes(st.id));
  for (const step of STEPS) {
    if (step === 'bind') { if (!binds) return step; continue; }
    if (!p.did.includes(step)) return step;
    // The frontend's steps wait on its feature compiling.
    if (step === 'web' && !p.web?.spec) return null;
  }
  return null;
}
/**
 * Every backend fixture on every kernel: each kernel's outcome and the rows it left, the implementation that differs as it stood before
 * its repair until the engineer repairs it. @param {any} D @param {any} s
 */
function matrixOf(D, s) {
  const P = X(D), dv = P.divergence, repaired = did(s, 'repair');
  return P.backend.map((/** @type {any} */ r, /** @type {number} */ i) => {
    const kernels = Object.fromEntries(P.kernels.map((/** @type {string} */ k) => {
      const c = !repaired && dv && k === dv.kernel ? dv.runs[i] : r.kernels[k];
      return [k, { outcome: c.outcome, rows: c.rows }];
    }));
    const first = kernels[P.kernels[0]];
    return { label: r.label, given: r.given, expect: r.expect.outcome, kernels, agree: P.kernels.every((/** @type {string} */ k) => kernels[k].outcome === first.outcome && kernels[k].rows === first.rows) };
  });
}
/** The first case the frontend runs end to end, and its run on the first kernel. @param {any} D */
const caseOf = (D) => X(D).endToEnd[0];
/** The backend fixture an end-to-end case's call is: the one whose input is the request the frontend sent. @param {any} D @param {any} s @param {any} c */
function backendCase(D, s, c) {
  const src = backendOf(D, s), k = X(D).kernels[0], order = c?.kernels[k]?.order;
  if (!src || !order) return null;
  const step = frontendOf(D, s)?.steps.find((/** @type {any} */ x) => x.provider === src.id);
  const sent = step ? fixtureRunOf(frontendOf(D, s), { label: c.label, given: c.given, answers: webAnswers(D, s, c.label), expect: null }, { world: { [src.id]: src } }).steps.find((/** @type {any} */ x) => x.name === step.name)?.calls?.[0]?.request : null;
  return (src.examples ?? []).find((/** @type {any} */ f) => canonical(f.given) === canonical(sent)) ?? null;
}
/** A frontend fixture's recorded answers, by its label. @param {any} D @param {any} s @param {string} label */
const webAnswers = (D, s, label) => (frontendOf(D, s)?.examples ?? []).find((/** @type {any} */ f) => f.label === label)?.answers ?? {};

/** Each port the adapter generator wrote, as it stands: before the rules' repair until the engineer revises them. @param {any} D @param {any} s */
const adaptersOf = (D, s) => backProject(D).implementations.filter((/** @type {any} */ x) => x.recipe).map((/** @type {any} */ x) => (x.before && !did(s, 'repair') ? { ...x, ...x.before, rules: { ...x.rules, ...x.before.rules } } : x));
/** What the adapter generator answers for the backend's port (adapter-generation.v1), as its files stand. @param {any} D @param {any} s */
export function adapterGenerationDoc(D, s) {
  const B = backProject(D), xs = adaptersOf(D, s), recipe = xs[0]?.recipe;
  return { contractId: D.prove.contracts.adapters, project: B.project, port: xs[0]?.port, recipe: sha256(canonical(B.recipes[recipe])),
    adapters: xs.map((/** @type {any} */ x) => ({ kernel: x.kernel, language: x.language, file: x.file ?? base(x.path), lines: x.text.split('\n').length - 1, credited: x.credits.filter((/** @type {any} */ c) => c.rules.length).length, digest: x.digest, rules: x.written ? (x.before && !did(s, 'repair') ? x.before.rules : x.written) : x.rules })), findings: [] };
}
/** What the engineer wrote for the backend's port (adapter-recipe.v1), kept by its digest. @param {any} D */
export function adapterRecipeDoc(D) {
  const B = backProject(D), x = B.implementations.find((/** @type {any} */ i) => i.recipe), recipe = B.recipes[x.recipe], digest = sha256(canonical(recipe));
  return { contractId: D.prove.contracts.recipe, project: B.project, port: x.port, digest, at: fill(D.prove.store, { project: B.project, kind: D.prove.contracts.recipe, hex: digest.slice(7) }), recipe };
}
/** What the fixture generator answered for the backend, on real runs (fixture-generation.v1), as the proof recorded it. @param {any} D */
export function fixtureGenerationOfProof(D) {
  const G = X(D).generation;
  return { contractId: D.prove.contracts.generation, project: backProject(D).project, circuit: G.circuit, on: D.prove.generation.on, kernel: G.kernel, tried: G.tried, caught: G.caught, branches: G.branches,
    fixtures: G.fixtures.map((/** @type {any} */ f) => ({ label: f.label, given: f.given, outcome: f.outcome, slack: f.slack, tried: f.tried, path: f.path, answers: f.answers })) };
}
/** The working revision the proof answers: every file it ran on, by its bytes. @param {any} D */
const revisionOf = (D) => sha256(canonical(X(D).inputs));
/** The Prove feature: its input and outcome contracts. @param {any} D */
const proveFeature = (D) => D.experience.features.find((/** @type {any} */ f) => f.feature.input.contract === D.prove.contracts.request)?.feature;
/** What the engineer asks the proof (end-to-end-proof-request.v1). @param {any} D */
export const proofRequestDoc = (D) => ({ contractId: D.prove.contracts.request, revision: revisionOf(D), frontend: webProject(D).features[0].spec.id, backend: backProject(D).features[0].spec.id, kernels: X(D).kernels });
/** What the program admitter answered for each case the plan admits or refuses (program-admission.v1), as the proof recorded it. @param {any} D */
export function admissionDocs(D) {
  const P = X(D), S = D.prove.statuses;
  return D.prove.plan.admission.map((/** @type {any} */ a) => {
    const r = P.admission.find((/** @type {any} */ x) => x.label === a.label), admitted = P.kernels.every((/** @type {string} */ k) => r.kernels[k].admitted);
    return { contractId: D.prove.contracts.admission, revision: revisionOf(D), circuit: backProject(D).features[0].spec.id, program: r.program, transformations: r.transformations, contract: P.sda.contract, profile: P.sda.profile,
      kernels: P.kernels.map((/** @type {string} */ k) => (r.kernels[k].admitted ? { kernel: k, admitted: true } : { kernel: k, admitted: false, refused: r.kernels[k].refused, pointer: a.edit.change })), status: admitted ? S.admitted : S.refused };
  });
}
/** What the kernel comparer answered (kernel-comparison.v1): every fixture on every kernel as the kernels first ran, then after the repair. @param {any} D */
export function comparisonDocs(D) {
  const P = X(D), S = D.prove.statuses, dv = P.divergence;
  const docOf = (/** @type {boolean} */ before) => {
    const fixtures = P.backend.map((/** @type {any} */ r, /** @type {number} */ i) => {
      const at = (/** @type {string} */ k) => (before && dv && k === dv.kernel ? dv.runs[i] : r.kernels[k]);
      const outcomes = Object.fromEntries(P.kernels.map((/** @type {string} */ k) => [k, at(k).outcome])), rows = Object.fromEntries(P.kernels.map((/** @type {string} */ k) => [k, at(k).rows]));
      return { label: r.label, outcomes, rows, agree: P.kernels.every((/** @type {string} */ k) => outcomes[k] === outcomes[P.kernels[0]] && rows[k] === rows[P.kernels[0]]) };
    });
    const first = before && dv ? { kernel: dv.kernel, fixture: dv.fixture, pointer: dv.pointer, expected: dv.expected, observed: dv.observed } : null;
    return { contractId: D.prove.contracts.comparison, revision: revisionOf(D), circuit: backProject(D).features[0].spec.id, kernels: P.kernels, fixtures, first, status: fixtures.every((x) => x.agree) ? S.agree : S.differ };
  };
  return dv ? [docOf(true), docOf(false)] : [docOf(false)];
}
/** Where the proof ends (end-to-end-proof-result.v1): what it proved, by digest, and what it handled. @param {any} D @param {any} handled */
export function proofResultDoc(D, handled) {
  const P = X(D);
  return { ...proofRequestDoc(D), contractId: proveFeature(D)?.outcomeContract, program: P.program.digest,
    projections: Object.fromEntries(P.kernels.map((/** @type {string} */ k) => [k, { file: P.projections[k].file, digest: P.projections[k].digest, readBack: P.projections[k].readBack }])),
    backendFixtures: P.backend.length, cases: P.endToEnd.map((/** @type {any} */ r) => ({ label: r.label, shown: Object.fromEntries(P.kernels.map((/** @type {string} */ k) => [k, r.kernels[k].shown])), outcome: Object.fromEntries(P.kernels.map((/** @type {string} */ k) => [k, r.kernels[k].outcome])), agree: r.agree })),
    status: P.verdict, handled };
}

// ------------------------------------------------------------------ the presses

/** The backend with what the engineer wrote pasted in: every step of the project a tool doesn't write in a press, its change kept to show. @param {any} D @param {any} b */
function written(D, b) {
  const Db = projectData(D, b.project), ids = Db.build.stages.filter((/** @type {any} */ st) => st.how !== 'press' && st.how !== 'generate' && !b.done.includes(st.id)).map((/** @type {any} */ st) => st.id);
  const from = workOf(b), to = { ...from, done: [...b.done, ...ids] };
  return { ...b, done: to.done, edit: { from, to, stage: ids[0], group: '' }, sel: null, focus: null };
}
/** What a run key counts toward what the scene saved. @param {string} key prove|admit|kernels|expressions · prove|run|fixtures|kernels · prove|compare|values · prove|project|expressions|runs · prove|bind|ports · prove|compile|steps · prove|adapt|files|lines · prove|generate|runs|fixtures */
export function proveCounts(key) {
  const [, kind, ...x] = key.split('|'), n = (/** @type {string} */ v) => Number(v) || 0, c = { compared: 0, placed: 0, checked: 0, traced: 0, proved: 0, stored: 0 };
  if (kind === 'admit') c.checked = n(x[0]) * n(x[1]);
  if (kind === 'run') c.proved = n(x[0]) * n(x[1]);
  if (kind === 'compare') c.compared = n(x[0]);
  if (kind === 'project') { c.placed = n(x[0]); c.proved = n(x[1]); }
  if (kind === 'bind') c.checked = n(x[0]);
  if (kind === 'compile') c.placed = n(x[0]);
  if (kind === 'record') c.stored = n(x[0]);
  if (kind === 'adapt') { c.placed = n(x[1]); c.checked = n(x[0]); }
  if (kind === 'generate') { c.proved = n(x[0]); c.placed = n(x[1]); }
  return c;
}
/** The state after a press of the proof's. @param {any} D @param {any} s @param {string} id the target after `prove:` */
export function provePress(D, s, id) {
  const p = s.prove, [cmd, ...rest] = id.split(':'), arg = rest.join(':');
  if (!p) return s;
  const P = X(D), K = P.kernels, n = P.backend.length;
  const set = (/** @type {any} */ x, /** @type {any} */ more = {}) => ({ ...s, ...more, prove: { ...p, ...x } });
  const step = (/** @type {string} */ name, /** @type {string[]} */ keys, /** @type {any} */ more = {}, /** @type {any} */ x = {}) => (nextOf(D, s) !== name ? s
    : set({ did: [...p.did, name], front: true, sel: null, focus: null, ...x }, { runs: [...s.runs, ...keys], dock: true, quiet: false, focus: null, ...more }));
  const expressions = P.program.transformations;
  switch (cmd) {
    case 'write': return step('write', [], { build: written(D, s.build) });
    case 'admit': return step('admit', [`prove|admit|${K.length}|${expressions}`]);
    case 'try': return step('try', [`prove|admit|${K.length}|${expressions}`]);
    // The adapter generator writes the port in every kernel's language: each file opened in the project editor, the first in front.
    case 'adapters': {
      const files = adaptersOf(D, s).map((/** @type {any} */ x) => `${D.surface.workspace.paths.providers}/${base(x.path)}`), lines = adaptersOf(D, s).reduce((a, /** @type {any} */ x) => a + x.text.split('\n').length - 1, 0);
      return step('adapters', [`prove|adapt|${files.length}|${lines}`], { build: { ...s.build, adapted: true }, ide: { ...s.ide, tabs: [...new Set([...s.ide.tabs, ...files])], file: files[0], expanded: [...new Set([...s.ide.expanded, files[0].split('/')[0]])] } }, { front: false });
    }
    // The fixture generator's fixtures, from real runs: the stage it writes, each fixture named as the project keeps it, opened in the project editor.
    case 'fixtures': {
      const b = s.build, Db = projectData(D, b.project), ids = Db.build.stages.filter((/** @type {any} */ st) => st.how === 'generate' && !b.done.includes(st.id)).map((/** @type {any} */ st) => st.id);
      const from = workOf(b), to = { ...from, done: [...b.done, ...ids] }, src = worldOf(D, to)[b.spec.id], file = `${D.surface.workspace.paths.fixtures}/${src.id}.json`;
      return step('fixtures', [`prove|generate|${P.generation.tried}|${P.generation.fixtures.length}`], { build: { ...b, done: to.done, edit: { from, to, stage: ids[0], group: '' }, sel: null, focus: null }, ide: { ...s.ide, tabs: [...new Set([...s.ide.tabs, file])], file, expanded: [...new Set([...s.ide.expanded, file.split('/')[0]])] } }, { front: false });
    }
    case 'run': return step('run', [`prove|run|${n}|${K.length}`]);
    case 'compare': return step('compare', [`prove|compare|${n * (K.length - 1)}`]);
    case 'repair': {
      const x = backProject(D).implementations.find((/** @type {any} */ i) => i.kernel === backProject(D).repair.rules), file = `${D.surface.workspace.paths.providers}/${base(x.path)}`, tabs = s.ide.tabs.includes(file) ? s.ide.tabs : [...s.ide.tabs, file];
      return step('repair', [`prove|run|1|${K.length}`], { build: { ...s.build, repaired: true }, ide: { ...s.ide, tabs, file } }, { front: false });
    }
    case 'prove': return step('prove', [`prove|compare|${n * K.length}`, `prove|record|1`]);
    case 'project': {
      const read = K.reduce((a, /** @type {string} */ k) => a + P.projections[k].readBack.held, 0);
      return step('project', [`prove|project|${read}|${n * K.length}`]);
    }
    case 'web': return step('web', [], {}, { web: { feature: null, spec: null, done: [], from: null } });
    case 'web-write': {
      const Dw = projectData(D, D.prove.plan.frontend), ids = Dw.build.stages.filter((/** @type {any} */ st) => st.how !== 'press').map((/** @type {any} */ st) => st.id);
      return step('web-write', [], {}, { web: { ...p.web, done: [...p.web.done, ...ids.filter((/** @type {string} */ x) => !p.web.done.includes(x))], from: webWork(D, s) } });
    }
    case 'web-bind': {
      const Dw = projectData(D, D.prove.plan.frontend), ids = Dw.build.stages.filter((/** @type {any} */ st) => st.how === 'press').map((/** @type {any} */ st) => st.id);
      const ports = Dw.build.stages.filter((/** @type {any} */ st) => st.how === 'press').reduce((a, /** @type {any} */ st) => a + st.edits.length, 0);
      return step('web-bind', [`prove|bind|${ports}`], {}, { web: { ...p.web, done: [...p.web.done, ...ids], from: webWork(D, s) } });
    }
    case 'web-run': return step('web-run', [`prove|run|${X(D).frontend.length}|1`]);
    case 'submit': return step('submit', [`prove|run|1|1`]);
    case 'every': return step('every', [`prove|run|${P.endToEnd.length * K.length - 1}|1`, `prove|compare|${P.endToEnd.length * (K.length - 1)}`]);
    // What is displayed is selectable: a cell, a projection, a case, a part of a circuit or a change, its record in the inspector.
    case 'cell': case 'proj': case 'case': case 'part': case 'back': case 'admission': case 'diff': case 'adapter': case 'gen':
      return set({ sel: p.sel === `${cmd}:${arg}` ? null : `${cmd}:${arg}`, focus: null }, { dock: true, quiet: false, focus: null });
    case 'strip': return set({ focus: p.focus === `strip:${arg}` ? null : `strip:${arg}`, sel: null }, { dock: true, quiet: false, focus: null });
    case 'front': return p.front ? s : set({ front: true });
    case 'close': return p.sel || p.focus ? set({ sel: null, focus: null }) : s;
    default: throw new Error(`no target prove:${id}`);
  }
}
/** A press of Build's after it lands: a kernel pressed above a provider opens that kernel's implementation of it in the project editor. @param {any} D @param {any} s @param {any} y @param {string} id */
export function proveOpened(D, s, y, id) {
  const m = /^part:kernel:(.+)$/.exec(id), B = backProject(D);
  if (!s.prove || !m || !y.build?.sel) return y;
  const x = B.implementations.find((/** @type {any} */ i) => i.kernel === m[1]), file = x ? `${D.surface.workspace.paths.providers}/${base(x.path)}` : null;
  if (!file) return y;
  // Opened as any file is opened: its tab in front and its folder expanded, so Explorer shows where it stands.
  return { ...y, prove: { ...y.prove, front: false }, ide: { ...y.ide, tabs: y.ide.tabs.includes(file) ? y.ide.tabs : [...y.ide.tabs, file], file, expanded: [...new Set([...y.ide.expanded, file.split('/')[0]])] } };
}
/** The frontend's feature, typed into its editor and compiled as it is typed. @param {any} D @param {any} s @param {string} t @param {string} text */
export function proveType(D, s, t, text) {
  if (t !== 'input:prove-feature' || !s.prove?.web) return s;
  const Dw = projectData(D, D.prove.plan.frontend), c = compileOf(Dw, text), web = { ...s.prove.web, feature: text };
  if (!c?.spec || (web.spec && canonical(c.spec) === canonical(web.spec))) return { ...s, prove: { ...s.prove, web } };
  const before = frontendOf(D, s), next = { ...s, prove: { ...s.prove, web: { ...web, spec: c.spec, from: webWork(D, s) } } }, after = frontendOf(D, next);
  const size = (/** @type {any} */ x) => (x ? x.steps.length + x.outcomes.length : 0);
  return { ...next, runs: [...s.runs, `prove|compile|${Math.max(0, size(after) - size(before))}`] };
}
/** The proof window, once there is something to prove. @param {any} D @param {any} s */
export const provePresent = (D, s) => (s.prove && s.build?.spec ? [D.prove.window] : []);
/** The proof window in front, when its last press put it there. @param {any} D @param {any} s */
export const proveActive = (D, s) => (s.prove?.front && s.build?.spec ? D.prove.window : null);

// ------------------------------------------------------------------ what the screens read

/** What a beat shows of the proof, every value from the proof's record or the projects as written. @param {any} D @param {any} s */
export function proveData(D, s) {
  const p = s.prove;
  if (!p) return null;
  const P = X(D), K = P.kernels, B = backProject(D), F = webProject(D), plan = D.prove.plan, W = D.prove.words;
  const src = backendOf(D, s), web = frontendOf(D, s), rows = matrixOf(D, s), dv = P.divergence, refused = plan.admission.find((/** @type {any} */ a) => a.edit);
  const refusal = refused ? P.admission.find((/** @type {any} */ a) => a.label === refused.label) : null;
  const opened = B.implementations.find((/** @type {any} */ x) => s.ide.file === `${D.surface.workspace.paths.providers}/${base(x.path)}`);
  const calls = web?.steps.find((/** @type {any} */ x) => x.provider === src?.id)?.name ?? '';
  const c = caseOf(D), k0 = K[0], wf = web ? (web.examples ?? []).map((/** @type {any} */ f) => ({ f, r: fixtureRunOf(web, f, { world: src ? { [src.id]: src } : {} }) })) : [];
  return {
    next: nextOf(D, s), backend: B.name, frontend: F.name, kernels: K.length, kernelWords: K.map((/** @type {string} */ k) => kernelWord(D, k)).join(' · '),
    program: short(P.program.digest), transformations: P.program.transformations, profile: P.sda.profile.id,
    admitted: did(s, 'admit') ? K.filter((/** @type {string} */ k) => P.admission[0].kernels[k].admitted).length : 0,
    refused: did(s, 'try') && refusal ? { code: refusal.kernels[k0].refused, pointer: refused.edit.change, operator: refused.edit.to.op, label: refused.label, kernels: K.filter((/** @type {string} */ k) => refusal.kernels[k].refused).length, kept: !!src && !JSON.stringify(src).includes(JSON.stringify({ op: refused.edit.to.op }).slice(1, -1)) } : null,
    steps: src?.steps.length ?? 0, calls: src ? src.steps.filter((/** @type {any} */ x) => x.provider).length : 0, providers: src?.providers?.length ?? 0,
    implementations: B.implementations.length,
    // What the engineer wrote for the port, and what the adapter generator wrote from it in every kernel's language.
    recipe: (() => { const r = Object.values(B.recipes ?? {})[0]; return r ? { calls: r.operations.reduce((a, /** @type {any} */ o) => a + (o.read ? 1 : o.write.length), 0), rules: adaptersOf(D, s).length } : null; })(),
    adapted: did(s, 'adapters') ? (() => { const g = adapterGenerationDoc(D, s), lines = g.adapters.reduce((a, x) => a + x.lines, 0), credited = g.adapters.reduce((a, x) => a + x.credited, 0); return { files: g.adapters.length, lines, credited, uncredited: lines - credited }; })() : null,
    adapterRows: did(s, 'adapters') ? adapterGenerationDoc(D, s).adapters.map((x) => [x.file, String(x.lines), fill(W.ruleRevision, x.rules)]) : [],
    // The fixture generator's answer on real runs, as the proof recorded it.
    generated: did(s, 'fixtures') ? { seeds: Object.values(P.generation.seeds).reduce((a, /** @type {number} */ x) => a + x, 0), tried: P.generation.tried, kernel: kernelWord(D, P.generation.kernel), fixtures: P.generation.fixtures.length, branches: P.generation.branches.all, taken: P.generation.branches.taken, caught: P.generation.caught } : null,
    generatedRows: did(s, 'fixtures') ? P.generation.fixtures.map((/** @type {any} */ f) => [f.label, f.outcome, f.slack.join(' · ')]) : [],
    // Each bound provider and the kernels drawn above it, as its profile names them.
    above: src ? Math.max(0, ...src.steps.filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => [projectData(D, s.build.project).build.profiles[x.provider] ?? []].flat().length)) : 0,
    kernelRows: src ? [...new Set(src.steps.filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => x.provider))].map((id) => [id, [projectData(D, s.build.project).build.profiles[id] ?? []].flat().map((/** @type {string} */ k) => kernelWord(D, k)).join(' · ')]) : [],
    opened: opened ? { kernel: kernelWord(D, opened.kernel), file: base(opened.path), language: opened.language, lines: String(opened.text).split('\n').length } : null,
    fixtures: rows.length, runs: did(s, 'run') ? rows.length * K.length : 0, agree: did(s, 'run') ? rows.filter((r) => r.agree).length : 0, parted: did(s, 'run') ? rows.filter((r) => !r.agree).length : 0,
    divergence: did(s, 'compare') && dv ? { rule: fill(W.ruleAt, { kernel: kernelWord(D, dv.kernel), pointer: B.repair.edits.filter((/** @type {any} */ e) => typeof e.before !== 'number').map((/** @type {any} */ e) => e.pointer).join(' · ') }), kernel: kernelWord(D, dv.kernel), fixture: dv.fixture, pointer: dv.pointer, expected: dv.expected === null ? W.none : JSON.stringify(dv.expected), observed: dv.observed === null ? W.none : JSON.stringify(dv.observed), outcome: dv.outcomes[dv.kernel], others: dv.outcomes.others, file: base(dv.file) } : null,
    repaired: did(s, 'repair') ? { file: base(dv?.file ?? ''), edits: B.repair.edits.length, before: dv?.revisions.before, after: dv?.revisions.after, agree: rows.find((r) => r.label === dv?.fixture)?.agree ?? false } : null,
    proven: did(s, 'prove') ? { verdict: P.verdict, revision: short(P.program.digest), rows: rows.filter((r) => r.agree).length, on: P.proven } : null,
    projections: did(s, 'project') ? { languages: K.length, expressions: K.reduce((a, /** @type {string} */ k) => a + P.projections[k].readBack.expressions, 0), held: K.reduce((a, /** @type {string} */ k) => a + P.projections[k].readBack.held, 0), agree: P.backend.filter((/** @type {any} */ r) => K.every((/** @type {string} */ k) => canonical(r.projections[k]) === canonical(r.kernels[k]))).length, files: K.map((/** @type {string} */ k) => P.projections[k].file).join(' · ') } : null,
    web: web ? { steps: web.steps.length, calls, bound: did(s, 'web-bind'), fixtures: wf.length, held: did(s, 'web-run') ? wf.filter((x) => x.r.holds).length : 0, outcomes: wf.map((x) => x.r.outcome).join(' · '), kernel: kernelWord(D, kernelsOf(projectData(D, F.project)).kernel) } : null,
    e2e: did(s, 'submit') && c ? { kernel: kernelWord(D, k0), case: c.label, shown: c.kernels[k0].shown, outcome: c.kernels[k0].outcome, steps: c.kernels[k0].steps.length } : null,
    every: did(s, 'every') ? { kernels: K.length, cases: P.endToEnd.length, agree: P.endToEnd.filter((/** @type {any} */ r) => r.agree).length, shown: P.endToEnd.map((/** @type {any} */ r) => r.kernels[k0].shown).join(' · ') } : null,
    words: W,
  };
}

// ------------------------------------------------------------------ the windows

/** A table, its head and its rows of cells. @param {string[]} head @param {string[][]} rows @param {string} cls */
const table = (head, rows, cls = '') => `<table class="sr-ptable ${cls}"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.join('')}</tr>`).join('')}</tbody></table>`;
/** A cell that opens its record. @param {any} ui @param {string} t @param {string} text @param {string} tone @param {boolean} on @param {string} about */
const cell = (ui, t, text, tone, on, about) => `<td>${ui.btn(t, `<span>${esc(text)}</span>`, `sr-pcell tone-${tone}${on ? ' on' : ''}`, about)}</td>`;

/**
 * The proof window: admission, every fixture on every kernel, the first difference and its repair, the projections, the frontend on the
 * backend and its preview, each section as the step that fills it is taken. @param {any} D @param {any} s @param {any} ui
 */
export function proveWindows(D, s, ui) {
  const p = s.prove;
  if (!p || !s.build?.spec) return null;
  const P = X(D), K = P.kernels, W = D.prove.words, G = D.prove.glyphs, d = /** @type {any} */ (proveData(D, s)), plan = D.prove.plan, B = backProject(D);
  const next = d.next, sel = p.sel;
  const act = (/** @type {string} */ cmd, /** @type {string} */ g, /** @type {string} */ word, /** @type {string} */ about) => (next === cmd ? ui.btn(`prove:${cmd}`, `${icon(g)}<span>${esc(word)}</span>`, 'act primary', about) : '');
  const refused = plan.admission.find((/** @type {any} */ a) => a.edit);
  const acts = act('write', G.write, W.write, W.writeAbout) + act('admit', G.admit, W.admit, W.admitAbout) + (refused ? act('try', G.refuse, refused.label, W.tryAbout) : '')
    + act('adapters', G.adapt, W.adapters, W.adaptersAbout) + act('fixtures', G.fixture, W.generate, W.generateAbout)
    + act('run', G.run, W.run, W.runAbout) + act('compare', G.compare, W.compare, W.compareAbout) + act('repair', G.repair, W.repair, W.repairAbout)
    + act('prove', G.prove, W.prove, W.proveAbout) + act('project', G.project, W.project, W.projectAbout) + act('web', G.write, W.webFeature, W.webFeatureAbout)
    + act('web-write', G.write, W.write, W.writeAbout) + act('web-bind', G.bind, W.webBind, W.webBindAbout) + act('web-run', G.run, W.webRun, W.webRunAbout)
    + act('every', G.every, W.every, W.everyAbout);
  const out = [];
  const section = (/** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ line, /** @type {string} */ body) => `<section class="sr-psec"><h3 class="sr-strip-h">${icon(g)}<span>${esc(title)}</span>${line ? `<small>${esc(line)}</small>` : ''}</h3>${body}</section>`;
  // Admission: each kernel's contract on the program as written, then on the draft with the operator its profile leaves out.
  if (did(s, 'admit')) {
    const cases = plan.admission.filter((/** @type {any} */ a) => !a.edit || did(s, 'try'));
    const head = [W.kernel, ...cases.map((/** @type {any} */ a) => a.label)];
    const rows = K.map((/** @type {string} */ k) => [`<th>${esc(kernelWord(D, k))}</th>`, ...cases.map((/** @type {any} */ a) => {
      const r = P.admission.find((/** @type {any} */ x) => x.label === a.label).kernels[k], t = `prove:admission:${a.label}:${k}`;
      return cell(ui, t, r.admitted ? W.admitted : fill(W.refusedAt, { code: r.refused, pointer: a.edit.change }), r.admitted ? 'green' : 'red', sel === `admission:${a.label}:${k}`, D.prove.words.processes.admission);
    })]);
    const draft = did(s, 'try') && refused ? `<div class="sr-pdraft">${ui.paint('json', JSON.stringify(refused.edit.to))}</div>` : '';
    out.push(section(G.admit, W.admission, fill(W.admissionLine, d), table(head, rows) + draft));
  }
  // The port written in every kernel's language: each file, its lines, the rules' revision that wrote it, every line credited.
  if (d.adapted) {
    const rows = adapterGenerationDoc(D, s).adapters.map((x) => [`<th>${esc(kernelWord(D, x.kernel))}</th>`, cell(ui, `prove:adapter:${x.kernel}`, x.file, 'info', sel === `adapter:${x.kernel}`, D.prove.words.processes.adapters), `<td>${x.lines}</td>`, `<td><code>${esc(fill(W.ruleRevision, x.rules))}</code></td>`, `<td class="tone-${x.credited === x.lines ? 'green' : 'red'}">${x.credited} / ${x.lines}</td>`]);
    out.push(section(G.adapt, W.adaptersTitle, fill(W.adaptersLine, d.adapted), table([W.kernel, W.file, W.lines, W.rules, W.credited], rows)));
  }
  // A fixture for every path, from real runs: each fixture's outcome, how near its boundaries it ran, and the decisions on its path.
  if (d.generated) {
    const rows = P.generation.fixtures.map((/** @type {any} */ f, /** @type {number} */ i) => [`<th>${esc(f.label)}</th>`, cell(ui, `prove:gen:${i}`, f.outcome, 'green', sel === `gen:${i}`, D.prove.words.processes.generation), `<td><code>${esc(f.slack.join(' · '))}</code></td>`, `<td>${f.path.length}</td>`]);
    out.push(section(G.fixture, W.generationTitle, fill(W.generationLine, d.generated), table([W.fixture, W.outcome, W.slack, W.path], rows)));
  }
  // Every fixture on every kernel, each cell its outcome; a kernel that parts from the first is marked where it parts.
  if (did(s, 'run')) {
    const rows = matrixOf(D, s).map((r) => [`<th>${esc(r.label)}</th>`, ...K.map((/** @type {string} */ k) => {
      const c = r.kernels[k], first = r.kernels[K[0]], parts = c.outcome !== first.outcome || c.rows !== first.rows;
      return cell(ui, `prove:cell:${r.label}:${k}`, c.outcome, parts ? 'red' : 'green', sel === `cell:${r.label}:${k}`, `${kernelWord(D, k)} · ${r.label} · ${W.rows} ${short(c.rows)}`);
    })]);
    out.push(section(G.run, W.matrix, fill(W.matrixLine, d), table([W.fixture, ...K.map((/** @type {string} */ k) => kernelWord(D, k))], rows)));
  }
  // The first difference: the pointer, what the others answered beside what the kernel that differs answered, and the repair.
  if (d.divergence) {
    const v = d.divergence, tie = (/** @type {string} */ h, /** @type {string} */ who, /** @type {string} */ value, /** @type {string} */ tone) => `<div class="sr-ptie tone-${tone}"><b class="sr-tie-n">1</b><span>${esc(h)} · ${esc(who)}</span><code>${esc(value)}</code></div>`;
    // The repair: each edit to the kernel's adapter rules, its pointer with the rule before and after, in colour.
    const repair = d.repaired ? `<div class="sr-pdiff">${B.repair.edits.map((/** @type {any} */ e, /** @type {number} */ i) => ui.btn(`prove:diff:${i}`, `<small>${esc(e.pointer)}</small><del>${ui.paint('json', JSON.stringify(e.before) ?? ' ')}</del><ins>${ui.paint('json', JSON.stringify(e.after))}</ins>`, `sr-pchange${sel === `diff:${i}` ? ' on' : ''}`, `${W.repaired} · ${fill(W.ruleRevision, { id: B.repair.rules, revision: d.repaired.after })}`)).join('')}</div>` : '';
    out.push(section(G.compare, W.divergence, `${v.fixture} · ${v.pointer}`, `<div class="sr-pties">${tie(W.expected, K.filter((/** @type {string} */ k) => kernelWord(D, k) !== v.kernel).map((/** @type {string} */ k) => kernelWord(D, k)).join(' · '), v.expected, 'green')}${tie(W.observed, v.kernel, v.observed, d.repaired ? 'green' : 'red')}</div>${repair}`));
  }
  if (d.proven) out.push(section(G.prove, `${W.proven} · ${d.proven.verdict}`, fill(W.revision, { revision: d.proven.revision }), ''));
  // The circuit written in each kernel's language: the file, how it was compiled, every expression read back, and whether it agrees.
  if (d.projections) {
    const rows = K.map((/** @type {string} */ k) => {
      const x = P.projections[k], agree = P.backend.every((/** @type {any} */ r) => canonical(r.projections[k]) === canonical(r.kernels[k]));
      return [`<th>${esc(kernelWord(D, k))}</th>`, cell(ui, `prove:proj:${k}`, x.file, 'info', sel === `proj:${k}`, D.prove.words.processes.projection), `<td>${x.lines}</td>`, `<td><code>${esc(x.compiler)}</code></td>`, `<td>${x.readBack.held} / ${x.readBack.expressions}</td>`, `<td class="tone-${agree ? 'green' : 'red'}">${icon(agree ? G.prove : G.refuse)}</td>`];
    });
    out.push(section(G.project, W.projections, fill(W.projectionsLine, d.projections), table([W.kernel, W.file, W.lines, W.compiler, W.readBack, W.agrees], rows)));
  }
  // The frontend: its feature typed and compiled, its circuit with the backend's drawn inside the step that calls it, and its preview.
  if (did(s, 'web')) out.push(frontendHtml(D, s, ui, d));
  const body = out.length ? out.join('') : `<p class="ed-note sr-win-note">${icon(G.write)}<span>${esc(W.pending)}</span></p>`;
  return { proof: `<div class="sr-page sr-win sr-proof">${ui.lens(d.parted && !d.repaired ? 'red' : 'info', G.kernel, W.title, fill(W.line, d), `<div class="sr-pbody">${body}</div>`, 'sr-run', acts)}</div>` };
}

/** The frontend's part of the proof window. @param {any} D @param {any} s @param {any} ui @param {any} d */
function frontendHtml(D, s, ui, d) {
  const p = s.prove, W = D.prove.words, G = D.prove.glyphs, P = X(D), K = P.kernels, F = webProject(D);
  const web = frontendOf(D, s), src = backendOf(D, s), Kw = kernelsOf(projectData(D, F.project)), Kb = kernelsOf(projectData(D, s.build.project));
  const editor = `<div class="sr-bfeature">${editOf(D, 'gherkin', p.web.feature ?? '', `data-t="input:prove-feature" data-form="prove-feature" aria-label="${esc(F.features[0].path)}" placeholder="${esc(W.featureHint)}"`)}</div>`;
  if (!web) return `<section class="sr-psec">${editor}</section>`;
  const c = caseOf(D), k0 = K[0];
  // What the step just taken changed in the frontend's SEJ, before and after.
  const was = p.web.from ? worldOf(D, p.web.from)[web.id] ?? null : null;
  const strip = was && canonical(was) !== canonical(web) ? `<section class="sej-strip sr-strip">${stripHtmlOf(stripOfSources(was, web, { D: D.cm }), { D: D.cm, W: D.cm.strip, paint: ui.paint }).replace(/data-t="strip-([a-z-]+)"/g, 'data-t="prove:strip:$1"')}</section>` : '';
  // Lit by its fixture, then by the case submitted end to end, the backend lit by the call the frontend made.
  const fx = did(s, 'submit') && c ? { label: c.label, given: c.given, answers: webAnswers(D, s, c.label), expect: null } : did(s, 'web-run') ? web.examples?.[0] : null;
  const run = fx ? fixtureRunOf(web, fx, { world: src ? { [src.id]: src } : {}, kernel: Kw.kernel, kernels: Kw.kernels }) : null;
  const drawn = ui.circuit(web, Kw, { sel: p.sel?.startsWith('part:') ? p.sel.slice(5) : null, lights: ui.lights(web, Kw, run), prefix: 'prove:part:' });
  const bc = did(s, 'submit') ? backendCase(D, s, c) : null, brun = bc && src ? runOf(projectData(D, s.build.project), src, bc) : null;
  const inside = d.web.bound && src ? (() => { const b = ui.circuit(src, Kb, { sel: p.sel?.startsWith('back:') ? p.sel.slice(5) : null, lights: ui.lights(src, Kb, brun), prefix: 'prove:back:' }); return `<figure class="sr-pinside"><figcaption>${icon(G.bind)}<span>${esc(d.web.calls)} · ${esc(src.id)}</span></figcaption><div class="sr-canvas" data-drawing="prove-back-${esc(String(!!brun))}" style="--sr-aspect: ${Math.round(b.w)} / ${Math.round(b.h)}" role="figure" aria-label="${esc(src.id)}">${b.svg}</div></figure>`; })() : '';
  const circuit = `<div class="sr-canvas" data-drawing="prove-web-${esc(String(fx?.label ?? ''))}" style="--sr-aspect: ${Math.round(drawn.w)} / ${Math.round(drawn.h)}" role="figure" aria-label="${esc(web.id)}">${drawn.svg}</div>`;
  const out = [`<section class="sr-psec"><h3 class="sr-strip-h">${icon(G.page)}<span>${esc(fill(W.frontendTitle, d))}</span><small>${esc(fill(W.frontendLine, d.web))}</small></h3>${editor}${strip}${circuit}${inside}</section>`];
  if (did(s, 'web-run')) {
    const rows = (web.examples ?? []).map((/** @type {any} */ f) => { const r = fixtureRunOf(web, f, { world: src ? { [src.id]: src } : {} }); return [`<th>${esc(f.label)}</th>`, cell(ui, `prove:case:${f.label}:`, r.outcome ?? '', r.holds ? 'green' : 'red', p.sel === `case:${f.label}:`, D.prove.words.processes.frontend)]; });
    out.push(`<section class="sr-psec">${table([W.fixture, W.outcome], rows)}</section>`);
    // The preview: the form as the first case types it, submitted on the first kernel, then on every kernel.
    const form = c ? Object.entries(c.given).map(([k, v]) => `<label class="sr-bfield"><span>${esc(k)}</span><input type="text" readonly value="${esc(v)}"></label>`).join('') : '';
    const notice = did(s, 'submit') ? `<p class="sr-pnotice tone-${c.kernels[k0].outcome === web.outcomes.find((/** @type {any} */ o) => o.classification === 'success')?.id ? 'green' : 'amber'}" role="status">${esc(c.kernels[k0].shown)}</p>` : '';
    const submit = d.next === 'submit' ? ui.btn('prove:submit', `${icon(G.submit)}<span>${esc(W.submit)}</span>`, 'act primary', fill(W.submitAbout, { kernel: kernelWord(D, k0) })) : '';
    out.push(`<section class="sr-psec sr-ppreview"><h3 class="sr-strip-h">${icon(G.page)}<span>${esc(W.preview)}</span><small>${esc(F.name)}</small></h3><form class="sr-pform" onsubmit="return false">${form}${submit}</form>${notice}</section>`);
  }
  if (did(s, 'every')) {
    const rows = P.endToEnd.map((/** @type {any} */ r) => [`<th>${esc(r.label)}</th>`, ...K.map((/** @type {string} */ k) => cell(ui, `prove:case:${r.label}:${k}`, r.kernels[k].shown, r.agree ? 'green' : 'red', p.sel === `case:${r.label}:${k}`, D.prove.words.processes.endToEnd))]);
    out.push(`<section class="sr-psec"><h3 class="sr-strip-h">${icon(G.every)}<span>${esc(W.endToEnd)}</span><small>${esc(fill(W.endToEndLine, d.every))}</small></h3>${table([W.fixture, ...K.map((/** @type {string} */ k) => kernelWord(D, k))], rows)}</section>`);
  }
  return out.join('');
}

/** The record behind what is selected in the proof window, with what produced it. @param {any} D @param {any} s @param {any} ui */
export function proveEvidence(D, s, ui) {
  const p = s.prove;
  if (!p || (!p.sel && !p.focus)) return '';
  const P = X(D), W = D.prove.words, G = D.prove.glyphs, E = W.processes, B = backProject(D);
  const card = (/** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ sub, /** @type {any} */ v, /** @type {string} */ proc) => ui.wrap(`${ui.head(g, title, sub)}${ui.block(W.record, v, '')}${ui.proc(proc)}`);
  const [kind, ...rest] = String(p.sel ?? p.focus).split(':'), arg = rest.join(':');
  const toolchain = { sda: P.sda, toolchains: P.toolchains };
  if (kind === 'admission') { const k = rest.at(-1) ?? '', label = rest.slice(0, -1).join(':'), a = P.admission.find((/** @type {any} */ x) => x.label === label); return card(G.admit, `${label} · ${kernelWord(D, k)}`, P.sda.profile.id, { case: label, kernel: k, answer: a.kernels[k], program: P.program, ...toolchain }, E.admission); }
  if (kind === 'cell') {
    const k = rest.at(-1) ?? '', label = rest.slice(0, -1).join(':'), r = matrixOf(D, s).find((x) => x.label === label), rec = P.backend.find((/** @type {any} */ x) => x.label === label);
    const before = !did(s, 'repair') && P.divergence?.kernel === k;
    return card(G.run, `${label} · ${kernelWord(D, k)}`, r?.kernels[k].outcome ?? '', { fixture: label, given: rec.given, kernel: k, ...(before ? { implementation: P.divergence.before, run: P.divergence.runs.find((/** @type {any} */ x) => x.label === label) } : { implementation: P.projections[k].implementations, run: rec.kernels[k] }), program: P.program.digest }, before ? E.divergence : E.run);
  }
  if (kind === 'diff') { const e = B.repair.edits[Number(arg)]; return card(G.repair, `${W.repaired} · ${e.pointer}`, kernelWord(D, P.divergence.kernel), { rules: B.repair.rules, pointer: e.pointer, before: e.before, after: e.after, revisions: P.divergence.revisions, file: P.divergence.file, digests: { before: P.divergence.before, after: P.divergence.after } }, E.adapters); }
  if (kind === 'adapter') { const g = adapterGenerationDoc(D, s), x = adaptersOf(D, s).find((/** @type {any} */ i) => i.kernel === arg); return card(G.adapt, base(x?.path ?? ''), kernelWord(D, arg), { ...g, adapters: g.adapters.filter((a) => a.kernel === arg), credits: x?.credits ?? [] }, E.adapters); }
  if (kind === 'gen') { const f = P.generation.fixtures[Number(arg)]; return card(G.fixture, f?.label ?? '', f?.outcome ?? '', { ...f, kernel: P.generation.kernel, known: P.generation.known, recipe: P.generation.recipe }, E.generation); }
  if (kind === 'proj') return card(G.project, P.projections[arg].file, kernelWord(D, arg), { kernel: arg, ...P.projections[arg], runs: P.backend.map((/** @type {any} */ r) => ({ fixture: r.label, projection: r.projections[arg], kernel: r.kernels[arg] })) }, E.projection);
  if (kind === 'case') {
    const k = rest.at(-1) ?? '', label = rest.slice(0, -1).join(':');
    if (!k) { const f = P.frontend.find((/** @type {any} */ x) => x.label === label); return card(G.fixture, label, f?.outcome ?? '', f, E.frontend); }
    const r = P.endToEnd.find((/** @type {any} */ x) => x.label === label);
    return card(G.page, `${label} · ${kernelWord(D, k)}`, r.kernels[k].shown, { case: label, given: r.given, kernel: k, ...r.kernels[k] }, E.endToEnd);
  }
  if (kind === 'part' || kind === 'back') {
    const src = kind === 'part' ? frontendOf(D, s) : backendOf(D, s), step = src?.steps.find((/** @type {any} */ x) => arg.endsWith(`:${x.name}`) || arg === x.name);
    return card(G.kernel, arg, src?.id ?? '', step ?? { part: arg, circuit: src?.id }, kind === 'part' ? E.frontend : E.run);
  }
  if (kind === 'strip') { const web = frontendOf(D, s); return card(G.write, arg, web?.id ?? '', web ? { id: web.id, steps: web.steps, outcomes: web.outcomes } : null, E.frontend); }
  return '';
}
