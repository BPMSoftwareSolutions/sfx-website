// @ts-check
/**
 * What the user sees after each step of a run, captured by running the project's own code: the page kernel's screen beside the debugger.
 *
 * For each run data/screens.json declares (a revision, a circuit, a case and the control pressed), the project's entry and library are
 * loaded fresh against a small DOM, with the literal the revision's SEJ changes at a repair's line put in place of the original's (the
 * same substitution the diagnostic shows). The case's own setup runs first: its `openDrawing` rows are the first rows of the app's own
 * drawing, grown by pressing the add controls the data names in turn, and a pointer goes down where the case says. The screen is
 * captured, then the control is pressed. Every change to the page is credited to the step whose binding holds the code that made it: the
 * innermost project function on the stack, found by the reading's origins (path and lines), is a code circuit; the step whose ranges bind
 * that circuit made it, and where several steps bind it, the one whose range (found by content) holds the method the change was made by.
 * The screen after each step is the page as it stood when the next step's first change began, or at the end. Nothing is typed: every
 * frame is the page the project's code drew, serialized as the recordings are, and its facts are read from it.
 *
 *   node designs/sidefx-deterministic-scenario-resolution/scripts/screens.mjs          writes the captures and frames into data/screens.json
 *   node designs/sidefx-deterministic-scenario-resolution/scripts/screens.mjs --check  fails unless data/screens.json is what it writes
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle, DESIGN } from './bundle.mjs';
import { initial, workspaceApi, ctx } from '../js/view.js';
import { sha256 } from '../../circuit-maintenance/js/declaration.js';
import { fact } from '../../circuit-maintenance/js/visual.js';

const FILE = path.join(DESIGN, 'data/screens.json');
const NS = 'http://www.w3.org/2000/svg';

/** A page small enough to hold what the project's code does to it, and to serialize it as the recordings do. */
function page() {
  /** @type {null | ((node: any, method: string) => void)} */
  let watch = null;
  const esc = (/** @type {string} */ v, /** @type {boolean} */ attr) => v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replace(/"/g, attr ? '&quot;' : '"');
  /** @param {string} sel */
  const matcher = (sel) => {
    const parts = sel.split(',').map((x) => x.trim());
    return (/** @type {any} */ el) => parts.some((p) => {
      const m = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(p);
      if (m) return m[2] === undefined ? el.attrs.has(m[1]) : el.attrs.get(m[1]) === m[2];
      return el.tag === p;
    });
  };
  class El {
    /** @param {string} tag @param {string | null} ns */
    constructor(tag, ns) { this.tag = tag; this.ns = ns; this.attrs = new Map(); /** @type {any[]} */ this.kids = []; /** @type {any} */ this.parentNode = null; this.text = ''; /** @type {Record<string, Function[]>} */ this.on = {}; }
    get parentElement() { return this.parentNode; }
    get isConnected() { let x = /** @type {any} */ (this); while (x.parentNode) x = x.parentNode; return x === doc.body; }
    /** @param {string} k @param {any} v */
    setAttribute(k, v) { watch?.(this, 'setAttribute'); this.attrs.set(k, String(v)); }
    /** @param {string} k */
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
    /** @param {...any} nodes */
    append(...nodes) { watch?.(this, 'append'); for (const n of nodes) { if (n.parentNode) n.parentNode.kids = n.parentNode.kids.filter((/** @type {any} */ k) => k !== n); n.parentNode = this; this.kids.push(n); } }
    /** @param {...any} nodes */
    replaceChildren(...nodes) { watch?.(this, 'replaceChildren'); for (const k of this.kids) k.parentNode = null; this.kids = []; this.text = ''; this.append(...nodes); }
    get textContent() { return this.text + this.kids.map((k) => k.textContent).join(''); }
    set textContent(v) { watch?.(this, 'textContent'); for (const k of this.kids) k.parentNode = null; this.kids = []; this.text = String(v); }
    /** @param {string} sel @returns {any[]} */
    querySelectorAll(sel) { const ok = matcher(sel), out = /** @type {any[]} */ ([]); const walk = (/** @type {any} */ x) => { for (const k of x.kids) { if (ok(k)) out.push(k); walk(k); } }; walk(this); return out; }
    /** @param {string} sel */
    querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
    /** @param {string} sel */
    closest(sel) { const ok = matcher(sel); let x = /** @type {any} */ (this); while (x && !ok(x)) x = x.parentNode; return x; }
    /** Where the element stands: its transforms and its ancestors', translation and scale. */
    getScreenCTM() {
      /** @type {any} */ let m = { a: 1, d: 1, e: 0, f: 0 };
      const chain = []; for (let x = /** @type {any} */ (this); x; x = x.parentNode) chain.unshift(x);
      for (const x of chain) for (const [, op, args] of String(x.attrs.get('transform') ?? '').matchAll(/(translate|scale)\(([^)]*)\)/g)) {
        const [p, q = p] = args.split(/[\s,]+/).filter(Boolean).map(Number);
        m = op === 'translate' ? { ...m, e: m.e + m.a * p, f: m.f + m.d * q } : { ...m, a: m.a * p, d: m.d * q };
      }
      return m;
    }
    /** @param {string} type @param {Function} fn */
    addEventListener(type, fn) { (this.on[type] ??= []).push(fn); }
    removeEventListener() {}
    setPointerCapture() {}
    /** @param {any} ev */
    dispatch(ev) { for (const fn of this.on[ev.type] ?? []) fn(ev); }
    /** @param {boolean} [root] @returns {string} */
    serialize(root = false) {
      const attrs = [...(root ? [['xmlns', NS]] : []), ...this.attrs].map(([k, v]) => ` ${k}="${esc(v, true)}"`).join('');
      const inner = esc(this.text, false) + this.kids.map((k) => k.serialize()).join('');
      return inner ? `<${this.tag}${attrs}>${inner}</${this.tag}>` : `<${this.tag}${attrs}/>`;
    }
  }
  const doc = { body: new El('body', null), createElementNS: (/** @type {string} */ ns, /** @type {string} */ tag) => new El(tag, ns), createElement: (/** @type {string} */ tag) => new El(tag, null) };
  return { doc, watching: (/** @type {any} */ fn) => { watch = fn; } };
}

/** The library's types taken out, each line kept where it was so the reading's lines still name it. @param {string} ts */
const plain = (ts) => ts.split('\n').map((l) => /^export type /.test(l) ? '' : l
  .replace(/\s+as\s+[\w|<>]+(?=\))/g, '')
  .replace(/(\(|,\s*)(\w+)\s*:\s*(?:Record<[^>]*>|[\w|]+)/g, '$1$2')).join('\n');

/** What the screen shows: the image as the recordings hold it, and its facts read from the page. @param {any} board @param {any} doc */
function frameOf(board, doc) {
  const items = board.querySelectorAll('[data-name]'), names = items.map((/** @type {any} */ x) => x.getAttribute('data-name'));
  // The selected item is the one whose outline the page has drawn: every other item's is none, or was never set.
  const selected = items.find((/** @type {any} */ x) => (x.getAttribute('stroke') ?? 'none') !== 'none');
  const texts = board.kids.filter((/** @type {any} */ x) => x.tag === 'text');
  return {
    image: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(board.serialize(true)),
    description: names.join(', '),
    facts: { selection: selected?.getAttribute('data-name') ?? null, items: names, dragging: items.some((/** @type {any} */ x) => x.getAttribute('cursor') === 'grabbing'),
      controls: doc.body.kids.filter((/** @type {any} */ x) => x.tag === 'button').map((/** @type {any} */ x) => x.textContent), caption: texts[0]?.textContent ?? '' },
  };
}

let loads = 0;
/** The project's code at a revision, loaded fresh on a page of its own. @param {any} D @param {any} R @param {string} rev */
async function load(D, R, rev) {
  const F = D.project.from, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-screens-'));
  const lines = D.code[F.entry].split('\n');
  for (const spec of D.project.repairs) {
    const step = (/** @type {any} */ w) => w.sources[spec.source]?.steps.find((/** @type {any} */ x) => x.name === spec.step);
    const good = fact(step(R.world(spec.baseline)), spec.value), here = fact(step(R.world(rev)), spec.value);
    if (here !== good) lines[spec.line - 1] = lines[spec.line - 1].replace(String(good), String(here));
  }
  const name = (/** @type {string} */ p) => path.basename(p).replace(/\.ts$/, '.js');
  fs.writeFileSync(path.join(dir, name(F.entry)), lines.join('\n'));
  fs.writeFileSync(path.join(dir, name(F.library)), plain(D.code[F.library]));
  const P = page();
  /** @type {any} */ (globalThis).document = P.doc;
  const app = await import(pathToFileURL(path.join(dir, name(F.entry))).href + '?load=' + ++loads);
  const board = P.doc.body.kids.find((/** @type {any} */ x) => x.tag === 'svg');
  const files = { [name(F.entry)]: F.entry, [name(F.library)]: F.library };
  return { app, board, doc: P.doc, watching: P.watching, files, dir };
}

/** The first rows of the app's own drawing, grown by pressing the add controls in turn. @param {any} D @param {any} R @param {any} spec @param {number} n */
async function rowsOf(D, R, spec, n) {
  const x = await load(D, R, spec.revision);
  const press = (/** @type {string} */ label) => x.doc.body.kids.find((/** @type {any} */ b) => b.tag === 'button' && b.textContent === label).dispatch({ type: 'click' });
  for (let i = 0; x.board.querySelectorAll('[data-name]').length < n; i++) press(D.screens.grow[i % D.screens.grow.length]);
  fs.rmSync(x.dir, { recursive: true, force: true });
  return x.app.saveDrawing().slice(0, n);
}

/** One declared run: its setup, its given, the screen before it and after each of its steps. @param {any} D @param {any} R @param {any} spec */
async function capture(D, R, spec) {
  const s0 = initial(D, 'debug'), s = { ...s0, rev: spec.revision, resolved: [...new Set([...s0.resolved, spec.revision])], observed: [...new Set([...s0.observed, spec.revision])] };
  const api = workspaceApi(D, s), sc = api.doc.scenarios.find((/** @type {any} */ x) => x.id === spec.circuit), sej = api.sej(sc);
  const kase = D.obligations.cases.find((/** @type {any} */ c) => c.id === spec.case);
  const open = kase.fixture.given.find((/** @type {any} */ g) => g.call === 'openDrawing'), down = kase.fixture.given.find((/** @type {any} */ g) => g.pointer === 'down');
  const rows = await rowsOf(D, R, spec, open.rows);
  const x = await load(D, R, spec.revision);
  x.app.openDrawing(rows);
  if (down) { const item = x.board.querySelector(down.on), m = item.getScreenCTM(); x.board.dispatch({ type: 'pointerdown', button: 0, pointerId: 1, target: item, clientX: m.e, clientY: m.f }); }
  const before = frameOf(x.board, x.doc);
  const read = { rows, dragging: before.facts.dragging };
  const given = Object.fromEntries(Object.entries(spec.given).map(([k, v]) => [k, /** @type {any} */ (v).from ? /** @type {any} */ (read)[/** @type {any} */ (v).from] : /** @type {any} */ (v).value]));
  // Which steps bind each code circuit, and with which ranges: read from the circuit's own SEJ, each range found by content.
  const steps = sej.steps.map((/** @type {any} */ st) => st.name);
  /** @type {Map<string, { step: number, run: any[] }[]>} */ const binds = new Map();
  sej.steps.forEach((/** @type {any} */ st, /** @type {number} */ i) => {
    for (const a of st.expression?.fields?.at?.value ?? []) binds.set(a.circuit, [...(binds.get(a.circuit) ?? []), { step: i, run: R.rangeOf(R.world(spec.revision).sources[a.circuit], a) ?? [] }]);
  });
  const origins = Object.entries(D.review.origins).filter(([id]) => !Object.values(x.files).includes(id));
  /** @param {string} file @param {number} line */
  const circuitAt = (file, line) => origins.filter(([, o]) => o.path === file && o.from <= line && line <= o.to).sort((p, q) => (p[1].to - p[1].from) - (q[1].to - q[1].from))[0]?.[0];
  /** @type {Record<string, any>} */ const after = {};
  let at = 0, screen = before;
  x.watching((/** @type {any} */ node, /** @type {string} */ method) => {
    if (!node.isConnected) return;
    const frames = String(new Error().stack).split('\n').map((l) => /\((file:[^)]+):(\d+):\d+\)$|at (file:\S+):(\d+):\d+$/.exec(l)).filter(Boolean);
    const own = frames.map((m) => ({ file: x.files[path.basename(new URL(/** @type {any} */ (m)[1] ?? /** @type {any} */ (m)[3]).pathname)], line: Number(/** @type {any} */ (m)[2] ?? /** @type {any} */ (m)[4]) })).find((f) => f.file);
    const circuit = own && circuitAt(own.file, own.line), by = circuit ? binds.get(circuit) ?? [] : [];
    const hit = by.length === 1 ? by[0] : by.find((b) => b.run.some((/** @type {any} */ st) => st.expression?.fields?.action === 'method' && st.expression.fields.name === method));
    if (!hit) throw new Error(`${spec.revision} ${spec.circuit} ${spec.case}: no step of ${spec.circuit} binds the ${method} made at ${own?.file}:${own?.line} (${circuit ?? 'no circuit'})`);
    if (hit.step < at) throw new Error(`${spec.circuit}: ${steps[hit.step]} changed the page after ${steps[at]}`);
    for (; at < hit.step; at++) after[steps[at]] = screen = frameOf(x.board, x.doc);
  });
  if (spec.call) x.app[spec.call](); else x.doc.body.kids.find((/** @type {any} */ b) => b.tag === 'button' && b.textContent === spec.press).dispatch({ type: 'click' });
  x.watching(null);
  screen = frameOf(x.board, x.doc);
  for (; at < steps.length; at++) after[steps[at]] = screen;
  fs.rmSync(x.dir, { recursive: true, force: true });
  return { before, after, given, sc };
}

/** Every declared run, captured; the frames each held once by their digest. @param {any} D */
export async function screensOf(D) {
  const R = ctx(D);
  /** @type {Record<string, any>} */ const frames = {};
  const keep = (/** @type {any} */ f) => { const id = sha256(f.image); frames[id] = f; return id; };
  const captures = [];
  for (const spec of D.screens.runs) {
    const c = await capture(D, R, spec);
    captures.push({ revision: spec.revision, digest: R.world(spec.revision).digest, circuit: spec.circuit, case: spec.case, ...(spec.call ? { call: spec.call } : { press: spec.press }), kind: 'ui',
      given: c.given, before: keep(c.before), after: Object.fromEntries(Object.entries(c.after).map(([k, f]) => [k, keep(f)])) });
  }
  return { captures, frames: Object.fromEntries(Object.entries(frames).sort(([a], [b]) => a.localeCompare(b))) };
}

/** data/screens.json as the tool writes it. @param {any} D */
export async function written(D) {
  const own = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const { captures, frames } = await screensOf(D);
  return JSON.stringify({ ...own, captures, frames }, null, 1) + '\n';
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const D = bundle(), text = await written(D);
  if (process.argv.includes('--check')) {
    if (fs.readFileSync(FILE, 'utf8') !== text) { console.error('data/screens.json is not what scripts/screens.mjs writes: run it'); process.exit(1); }
    console.log('data/screens.json is what the project\'s code draws');
  } else { fs.writeFileSync(FILE, text); console.log(`data/screens.json: ${JSON.parse(text).captures.length} runs, ${Object.keys(JSON.parse(text).frames).length} frames`); }
}
