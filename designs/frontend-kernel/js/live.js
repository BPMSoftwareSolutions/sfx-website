// @ts-check
/**
 * Try it (live.html): one converted file live in a page of its own, the shell keeping it in a frame over its file screen's live pane, so a
 * redraw of the shell never reloads it. On the left the file as the coding agent keeps its copy, on the right its SEJ at the scene's last
 * revision through the frontend kernel, both on the module's live example, with the browser's own hosts: real time and timers for a
 * machine, the page's own elements for a view. A person presses either side as they would the console; the shell's buttons press one of
 * the module's live controls (its `live` data: the same actions the parity examples press) on both sides in order. Under each side, what it
 * handed out of its ports.
 *
 *   live.html?module=<id>&theme=dark|light      the shell posts { control: <id> } to press a control
 */
import { createKernel } from './kernel.js';
import { hostsOf } from './hosts.js';
import { applySejEdits } from '../../circuit-maintenance/js/from-sej.js';
import { fill } from '../../circuit-maintenance/js/model.js';

const q = new URLSearchParams(location.search);
document.documentElement.dataset.theme = q.get('theme') ?? 'dark';
/** @type {any} */
const D = await fetch('bundle.json').then((r) => r.json());
const m = D.modules[q.get('module') ?? ''] ?? Object.values(D.modules)[0];
const W = D.surface.parity;
const ex = m.examples[m.live.example];

// The sources at the scene's last revision, as the scene wrote them.
const beats = D.scenes[m.scene].chapters.flatMap((/** @type {any} */ c) => c.beats);
const last = beats.findIndex((/** @type {any} */ b) => b.id === m.revisions.at(-1).beat);
const world = applySejEdits({}, beats.slice(0, last + 1).flatMap((/** @type {any} */ b) => b.sej ?? []));
const sources = Object.fromEntries(m.sources.map((/** @type {string} */ s) => [s, world[s]]));

const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const A = /** @type {HTMLElement} */ (document.getElementById('a')), B = /** @type {HTMLElement} */ (document.getElementById('b'));
const logA = /** @type {HTMLElement} */ (document.getElementById('out-a')), logB = /** @type {HTMLElement} */ (document.getElementById('out-b'));
/** @type {HTMLElement} */ (document.getElementById('head-a')).textContent = `${W.sideA} · ${m.file}`;
/** @type {HTMLElement} */ (document.getElementById('head-b')).textContent = `${W.sideB} · ${m.sources.length} sources`;
for (const h of document.querySelectorAll('[data-handed]')) h.textContent = W.handed;
/** What a side handed out, newest first, the last few. @param {HTMLElement} log @param {string} port @param {any} v */
const handed = (log, port, v) => {
  const li = document.createElement('li');
  li.innerHTML = `<b>${esc(port)}</b> <code>${esc(v === undefined || v === null ? '' : JSON.stringify(v).slice(0, 140))}</code>`;
  log.prepend(li);
  while (log.children.length > 6) log.lastElementChild?.remove();
};

const mod = await import(m.address);
const kernel = createKernel({ app: m.app, sources, profiles: D.kernel.profiles, hosts: hostsOf(document), contracts: D.kernel.contracts });
for (const port of Object.keys(m.app.ports).filter((p) => m.app.ports[p].out)) kernel.on(port, (/** @type {any} */ d) => handed(logB, port, d));
kernel.on('failed', (/** @type {any} */ f) => handed(logB, 'failed', f?.outcome ?? f));
kernel.on('fault', (/** @type {any} */ f) => handed(logB, 'fault', f?.caught?.errors?.[0]?.message ?? f));

/** @type {any} */ let clock = null;
if (m.original.kind === 'machine') {
  // The class on its own defaults (performance.now and setTimeout), the kernel on its clock and timer hosts: each keeps its own time.
  const step = ex.actions.find((/** @type {any} */ a) => a.method === 'new');
  // Constructed as its shape says: data from the example's load step, each callback a port it hands out, each option a host stands
  // behind left to the class's own default.
  const w = { ...step.with, timeline: ex.timeline };
  const args = m.original.construct.map((/** @type {any} */ c) => {
    if (c.data) return w[c.param];
    if (c.port) return (/** @type {any} */ x) => handed(logA, c.port, x ?? null);
    return Object.fromEntries(c.options.filter((/** @type {any} */ x) => x.data && w[x.key] !== undefined && w[x.key] !== null).map((/** @type {any} */ x) => [x.key, w[x.key]]));
  });
  clock = new (mod[m.original.call])(...args);
  await kernel.raise(step.port, { ...step.with, timeline: ex.timeline });
  A.innerHTML = B.innerHTML = '<div class="lv-bar"><i></i></div><p class="lv-at"></p><pre class="lv-fields"></pre>';
  const show = (/** @type {HTMLElement} */ el, /** @type {any} */ c) => {
    if (!c) return;
    /** @type {HTMLElement} */ (el.querySelector('.lv-bar > i')).style.width = `${(100 * c.position) / ex.timeline.duration}%`;
    /** @type {HTMLElement} */ (el.querySelector('.lv-at')).textContent = fill(W.position, { position: Math.round(c.position), duration: ex.timeline.duration, index: c.index, frames: ex.timeline.frames.length, rate: c.rate });
    /** @type {HTMLElement} */ (el.querySelector('.lv-fields')).textContent = JSON.stringify({ index: c.index, position: Math.round(c.position), rate: c.rate, paused: c.paused, done: c.done });
  };
  const frame = () => { show(A, clock); show(B, kernel.state()[m.original.state]); requestAnimationFrame(frame); };
  frame();
} else {
  // The function on the example's declaration, on the left; the kernel's region on the right, opened on the same data.
  // Called as its shape says: its region first, each callback a port it hands out, the rest the example's data.
  const [region] = m.original.open;
  mod[m.original.call](...m.original.open.map((/** @type {string} */ n) => (n === region ? A : m.original.out?.[n] ? (/** @type {any} */ t) => handed(logA, m.original.out[n], t) : ex.data[n])));
  await kernel.mount(m.original.region, B);
  await kernel.raise('open', Object.fromEntries(m.original.open.filter((/** @type {string} */ n) => n !== region && !m.original.out?.[n]).map((/** @type {string} */ n) => [n, ex.data[n]])));
}

/** The tree at a path of member labels. @param {Element} root @param {string[]} at */
function treeAt(root, at) {
  let t = root.querySelector(':scope > details.authority-tree');
  for (const label of at) {
    if (!t) return null;
    t = [...t.querySelectorAll(':scope > .authority-children > details.authority-tree')].find((d) => (d.querySelector(':scope > summary')?.textContent ?? '').startsWith(`${label} · `)) ?? null;
  }
  return t;
}
/** The element a view action presses on one side. @param {Element} root @param {any} a */
function elementOf(root, a) {
  if (a.do === 'toggle') return treeAt(root, a.at)?.querySelector(':scope > summary') ?? null;
  if (a.do === 'more') return treeAt(root, a.at)?.querySelector(':scope > button') ?? null;
  if (a.do === 'json') return [...root.querySelectorAll(':scope > details:not(.authority-tree)')].at(-1)?.querySelector(':scope > summary') ?? null;
  if (a.do === 'link') return [...root.querySelectorAll(':scope > nav a')].at(a.n) ?? null;
  return null;
}
/** One action on both sides, as the parity bench plays it. @param {any} a */
async function act(a) {
  if (a.method) {
    const args = (a.args ?? []).map((/** @type {any} */ x) => (x === '@reset' ? () => handed(logA, 'reset', null) : x));
    try { clock[a.method](...args); } catch (e) { handed(logA, 'failed', m.original.throws?.[String(/** @type {any} */ (e).message)] ?? String(/** @type {any} */ (e).message)); }
    await kernel.raise(a.port, a.with ?? null);
    return;
  }
  for (const side of [A, B]) {
    const el = /** @type {HTMLElement | null} */ (elementOf(side, a));
    if (!el) continue;
    // A summary toggles its details on a click, an anchor follows its handler: the browser's own click, as a person's.
    el.click();
    await new Promise((ok) => setTimeout(ok, 60));
  }
}
let busy = Promise.resolve();
addEventListener('message', (ev) => {
  if (ev.origin !== location.origin) return;
  const c = m.live.controls.find((/** @type {any} */ x) => x.id === ev.data?.control);
  if (!c) return;
  busy = busy.then(async () => { for (const a of c.actions) await act(a); });
});
// A link inside the left side's declaration stays on the page, as the console's own navigation does.
A.addEventListener('click', (ev) => { if (/** @type {HTMLElement} */ (ev.target).closest('a[href="#"]')) ev.preventDefault(); });
document.body.dataset.ready = '1';
