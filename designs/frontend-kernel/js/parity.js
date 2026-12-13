// @ts-check
/**
 * The parity bench's page side (parity.html): one converted file's original, as the coding agent keeps its copy, and its SEJ run by the
 * frontend kernel, loaded side by side and driven the same way. scripts/parity.mjs hands it a job, asks where to press (the browser's own
 * mouse presses there, on each side in turn), and reads back what each side drew, what each handed out of its ports, and every fault.
 *
 *   P.load(job)              the original module imported, the kernel made over the job's app, sources, profiles and contracts
 *   P.open()                 a view module's call (the original function on region A) and the kernel's open port, on the same data
 *   P.call(step)             a machine module's step: the same method on the original and the same port on the kernel, with the same
 *                            time and timer ids handed to both (step.now, the clock reads in order)
 *   P.where(side, action)    the point to press for an action on one side, scrolled into view, or null when it isn't drawn
 *   P.settled()              true when the kernel has nothing left to run
 *   P.snapshot()             { a, b, outA, outB, faults, href } what each side shows now
 */
import { createKernel } from './kernel.js';
import { hostsOf } from './hosts.js';

/** @type {any} */ let job = null;
/** @type {any} */ let kernel = null;
/** @type {any} */ let mod = null;
/** @type {HTMLElement} */ let A;
/** @type {HTMLElement} */ let B;
/** @type {any[]} */ let outA = [];
/** @type {any[]} */ let outB = [];
/** @type {any[]} */ let faults = [];
/** @type {any} */ let machine = null;
/** @type {{ now: number[], timers: any[] }} what both sides are handed, in order */
const handed = { now: [], timers: [] };

/** The tree at a path of member labels, from the root tree of a region. @param {Element} root @param {string[]} at */
function treeAt(root, at) {
  let t = root.querySelector(':scope > details.authority-tree');
  for (const label of at) {
    if (!t) return null;
    t = [...t.querySelectorAll(':scope > .authority-children > details.authority-tree')].find((d) => (d.querySelector(':scope > summary')?.textContent ?? '').startsWith(`${label} · `)) ?? null;
  }
  return t;
}
/** The element an action presses on one side. @param {Element} root @param {any} a */
function elementOf(root, a) {
  if (a.do === 'toggle') return treeAt(root, a.at)?.querySelector(':scope > summary') ?? null;
  if (a.do === 'more') return treeAt(root, a.at)?.querySelector(':scope > button') ?? null;
  if (a.do === 'json') return [...root.querySelectorAll(':scope > details:not(.authority-tree)')].at(-1)?.querySelector(':scope > summary') ?? null;
  if (a.do === 'link') return [...root.querySelectorAll(':scope > nav a')].at(a.n) ?? null;
  return null;
}

/** @type {any} */ (window).P = {
  /** @param {any} j */
  async load(j) {
    job = j; outA = []; outB = []; faults = []; handed.now = []; handed.timers = [];
    A = document.createElement('div'); B = document.createElement('div');
    /** @type {HTMLElement} */ (document.getElementById('a')).replaceChildren(A);
    /** @type {HTMLElement} */ (document.getElementById('b')).replaceChildren(B);
    mod = await import(j.original);
    const hosts = { ...hostsOf(document), ...(j.kind === 'machine' ? scripted() : {}) };
    kernel = createKernel({ app: j.app, sources: j.sources, profiles: j.profiles, hosts, contracts: j.contracts });
    for (const port of Object.keys(j.app.ports).filter((p) => j.app.ports[p].out)) kernel.on(port, (/** @type {any} */ d) => outB.push({ port, with: d ?? null }));
    kernel.on('fault', (/** @type {any} */ f) => faults.push({ side: 'b', ...f }));
    if (j.kind === 'view') await kernel.mount(j.region, B);
    return true;
  },
  async open() {
    // The shape says what the function is called with: its region first (region A here), then data from the example, each callback a
    // recorder of the port it stands for. The kernel's open port is handed the same data.
    const ex = job.example, [region, ...rest] = job.args;
    const data = rest.filter((/** @type {string} */ n) => !job.out?.[n]);
    const args = job.args.map((/** @type {string} */ n) => (n === region ? A : job.out?.[n] ? (/** @type {any} */ t) => outA.push({ port: job.out[n], with: t ?? null }) : ex[n]));
    try { mod[job.call](...args); } catch (e) { faults.push({ side: 'a', threw: String(/** @type {any} */ (e).message) }); }
    await kernel.raise('open', Object.fromEntries(data.map((/** @type {string} */ n) => [n, ex[n]])));
  },
  /** @param {any} step */
  async call(step) {
    // The time each side reads is the same list, read in order; a timer each sets answers the same id.
    if (step.method === 'new') machine = original(step.with);
    else {
      machine.nowList = [...(step.now ?? [])];
      // A function handed as an argument is named by the port it stands for: '@<port>'.
      const args = (step.args ?? []).map((/** @type {any} */ a) => (typeof a === 'string' && a.startsWith('@') ? () => outA.push({ port: a.slice(1), with: null }) : a));
      try {
        if (step.get) outA.push({ port: step.out, with: machine.clock[step.get] });
        else machine.clock[step.method](...args);
      } catch (e) { const m = String(/** @type {any} */ (e).message); outA.push({ failed: job.throws?.[m] ?? m }); }
    }
    handed.now = [...(step.now ?? [])];
    const r = await kernel.raise(step.port, step.with ?? null);
    if (r?.failed) outB.push({ failed: r.run.outcome });
    return true;
  },
  /** The timer each side set last fired, as the browser fires it when its delay runs out, with the time it reads then. @param {any} step */
  async fire(step) {
    const a = machine.timers.at(-1), b = scriptedTimers.at(-1);
    machine.nowList = [...(step.now ?? [])];
    handed.now = [...(step.now ?? [])];
    if (a && !a.cleared) { a.cleared = true; a.fn(); }
    if (b && !b.cleared) { b.cleared = true; await kernel.raise(b.port, null); }
    return true;
  },
  /** @param {'a' | 'b'} side @param {any} action */
  where(side, action) {
    const el = elementOf(side === 'a' ? A : B, action);
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left + Math.min(r.width / 2, 40)), y: Math.round(r.top + r.height / 2) };
  },
  settled: () => kernel.idle(),
  snapshot() {
    const state = job.kind === 'machine' ? { a: machine ? fieldsOf(machine.clock) : null, b: kernel.state()[job.stateAt] ?? null } : null;
    return { a: job.kind === 'view' ? A.innerHTML : sorted(state?.a), b: job.kind === 'view' ? B.innerHTML : sorted(state?.b), outA: structuredClone(outA), outB: structuredClone(outB), timersA: machine ? machine.timers.map((/** @type {any} */ t) => ({ id: t.id, after: t.after, cleared: t.cleared })) : [], timersB: scriptedTimers.map((t) => ({ id: t.id, after: t.after, cleared: t.cleared })), faults: structuredClone(faults), href: location.href.endsWith('#') };
  },
};

/** @type {{ id: number, port: string, after: number, cleared: boolean }[]} the timers the kernel's side set, by the scripted timer host */
let scriptedTimers = [];
/** The clock and timer hosts on the kernel's side, handed the same time and ids as the original's injected now, set and clear. */
function scripted() {
  scriptedTimers = [];
  return {
    clock: () => ({ now: handed.now.shift() ?? NaN }),
    timer: (/** @type {any} */ req) => {
      if (req.set) { const t = { id: scriptedTimers.length + 1, port: req.set.port, after: req.set.after, cleared: false }; scriptedTimers.push(t); return { id: t.id }; }
      const t = scriptedTimers.find((x) => x.id === req.clear);
      if (t) t.cleared = true;
      return { cleared: req.clear ?? null };
    },
  };
}
/**
 * The original class made as its shape says (the writer's, from the constructor's parameters): each data parameter from what the load port
 * is handed, each function it calls a callback that records the port it stands for, each option a host stands behind handed the same time
 * and timers the kernel's side is.
 * @param {any} w what the kernel's load port is handed
 */
function original(w) {
  /** @type {any} */
  const m = { nowList: [], timers: [] };
  /** @type {Record<string, Record<string, any>>} what each host's option is, on the original's side */
  const injected = {
    clock: { _: () => m.nowList.shift() ?? NaN },
    timer: {
      set: (/** @type {any} */ fn, /** @type {number} */ after) => { const t = { id: m.timers.length + 1, fn, after, cleared: false }; m.timers.push(t); return t.id; },
      clear: (/** @type {any} */ id) => { const t = m.timers.find((/** @type {any} */ x) => x.id === id); if (t) t.cleared = true; },
    },
  };
  const args = job.construct.map((/** @type {any} */ c) => {
    if (c.data) return w[c.param];
    if (c.port) return (/** @type {any} */ x) => outA.push({ port: c.port, with: x ?? null });
    return Object.fromEntries(c.options.flatMap((/** @type {any} */ x) => (x.data ? (w[x.key] === undefined || w[x.key] === null ? [] : [[x.key, w[x.key]]]) : [[x.key, injected[x.host.provider][x.host.request ?? '_']]])));
  });
  const Class = mod[job.call];
  m.clock = new Class(...args);
  return m;
}
/** The fields of an instance, as a document: what the kernel keeps in its state instead (a function is a port or a host, never state). @param {any} o */
const fieldsOf = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v !== 'function'));
/** A document as text with its keys in order, a member that is nothing left out (JSON holds no undefined, so absent and null are one), so two sides that keep the same fields compare equal. @param {any} v @returns {string} */
const sorted = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().filter((k) => x[k] !== null && x[k] !== undefined).map((k) => [k, x[k]])) : x));
