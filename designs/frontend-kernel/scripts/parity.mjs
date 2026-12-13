// @ts-check
/**
 * Parity, run in a real browser: each converted file's original (the coding agent's copy of the console's file, imported as the console
 * imports it) and its SEJ run by the frontend kernel, side by side in one headless Chrome page (parity.html), on the module's examples,
 * driven the same way: a view module's tree, links and buttons pressed with the browser's own mouse on each side in turn; a machine
 * module's methods called with the same time and the same timer ids handed to both. After every action it compares what each side drew
 * (the region's markup), what each handed out of its ports (the callbacks' calls), and every fault. Each revision of the rules the scene
 * writes at is run, so the first writing's real differences are kept beside the mended one's; and where the rules have been revised since
 * (a later scene's mend), the file written again by the last revision is run too (again), as every converted file is when a rule changes.
 * The results are kept by the digests of the original file and of each revision's sources, so the check knows when they are stale.
 *
 *   node designs/frontend-kernel/scripts/parity.mjs [module ...]     default: every module in data/modules
 *   → data/parity/<module>.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { launch } from '../../sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs';
import { canonical, sha256 } from '../../circuit-maintenance/js/declaration.js';
import { start } from './serve.mjs';
import { DESIGN, DESIGNS, mine, moduleOf, revisionsOf, againOf, deckOf, timelineOf } from './compose.mjs';

const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(DESIGN, 'data/modules')).map((f) => f.replace(/\.json$/, ''));
const K = mine('data/kernel.json');
const hostsText = fs.readFileSync(path.join(DESIGN, 'js/hosts.js'), 'utf8');
/** Each host provider's profile: the kernel that resolves it, its entry and the digest of the code it loads. */
const profiles = Object.fromEntries(K.hosts.map((/** @type {any} */ h) => [h.id, { kernel: K.kernel.id, profile: `${K.kernel.id}/${h.id}`, entry: `frontend-kernel/js/hosts.js#${h.id}`, digest: sha256(hostsText) }]));
const contracts = Object.fromEntries(K.hosts.map((/** @type {any} */ h) => [h.id, { request: h.request, answer: h.answer }]));

/** The first place two texts part, with a little of each around it. @param {string} a @param {string} b */
function parting(a, b) {
  if (a === b) return null;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const from = Math.max(0, i - 80);
  return { at: i, a: a.slice(from, i + 160), b: b.slice(from, i + 160) };
}

const server = await start(0);
const browser = await launch();
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
try {
  for (const id of ids) {
    const m = moduleOf(id);
    const copy = fs.readFileSync(path.join(DESIGNS, m.copy), 'utf8');
    const revisions = [];
    const again = againOf(id);
    for (const rev of [...revisionsOf(m.scene), ...(again ? [again] : [])]) {
      const examples = [];
      for (const ex of m.examples) {
        const page = await browser.page({ width: 1600, height: 1000 });
        await page.goto(`${server.url}parity.html`);
        await page.until('window.P && true', 20000);
        const kind = m.original.kind ?? 'view';
        const example = kind === 'view' ? deckOf(ex.deck) : null;
        const job = { kind, original: `/designs/${m.copy}`, call: m.original.call, args: m.original.open ?? [], out: m.original.out ?? {}, region: m.original.region, stateAt: m.original.state, construct: m.original.construct, throws: m.original.throws ?? {}, app: m.app, sources: rev.sources, profiles, contracts, example };
        await page.evaluate(`P.load(${JSON.stringify(job)})`);
        const steps = [];
        for (const a0 of ex.actions) {
          // A machine's load step is handed the timeline it names, composed from the kept run.
          const a = a0.method === 'new' ? { ...a0, with: { ...a0.with, timeline: timelineOf(a0.with.timeline) } } : a0;
          let pressed = { a: true, b: true };
          if (a.do === 'open') await page.evaluate('P.open()');
          else if (a.method || a.get) await page.evaluate(`P.call(${JSON.stringify(a)})`);
          else if (a.do === 'fire') await page.evaluate(`P.fire(${JSON.stringify(a)})`);
          else {
            for (const side of /** @type {const} */ (['a', 'b'])) {
              const at = await page.evaluate(`P.where(${JSON.stringify(side)}, ${JSON.stringify(a)})`);
              pressed[side] = !!at;
              if (!at) continue;
              await page.mouse('mouseMoved', at.x, at.y);
              await page.mouse('mousePressed', at.x, at.y);
              await page.mouse('mouseReleased', at.x, at.y);
              await sleep(60);
            }
          }
          await page.until('P.settled()', 5000);
          await sleep(40);
          const s = await page.evaluate('P.snapshot()');
          const drew = parting(s.a, s.b), out = parting(JSON.stringify(s.outA), JSON.stringify(s.outB)), timers = parting(JSON.stringify(s.timersA), JSON.stringify(s.timersB));
          const same = !drew && !out && !timers && pressed.a === pressed.b && !s.faults.length && !s.href;
          steps.push({ action: a0, same, pressed, drew: { a: sha256(s.a ?? ''), b: sha256(s.b ?? ''), parting: drew }, out: { a: s.outA, b: s.outB, parting: out }, ...(s.timersA.length || s.timersB.length ? { timers: { a: s.timersA, b: s.timersB, parting: timers } } : {}), faults: s.faults, followedHref: s.href });
        }
        if (page.errors.length) steps.push({ errors: page.errors });
        examples.push({ label: ex.label, holds: steps.every((x) => x.same) && !page.errors.length, steps });
        await page.close();
      }
      revisions.push({ n: rev.n, beat: rev.beat, ...(rev.again ? { again: true } : {}), digest: rev.digest, holds: examples.every((x) => x.holds), examples });
      console.log(`${id} revision ${rev.n} (${rev.again ? 'written again' : rev.beat}): ${examples.map((x) => `${x.label}: ${x.holds ? 'same' : `differs at step ${x.steps.findIndex((s) => !s.same) + 1} of ${x.steps.length}`}`).join('; ')}`);
    }
    const out = { $schema: '../../contracts/parity.draft.schema.json', module: id, file: m.file, copy: { path: m.copy, digest: sha256(copy), bytes: Buffer.byteLength(copy) }, hosts: sha256(hostsText), kernel: sha256(fs.readFileSync(path.join(DESIGN, 'js/kernel.js'), 'utf8')), ran: new Date().toISOString(), browser: 'Chrome, headless, the installed one', revisions };
    fs.writeFileSync(path.join(DESIGN, `data/parity/${id}.json`), JSON.stringify(out, null, 1) + '\n');
  }
} finally {
  await browser.close();
  await server.close();
}
