// @ts-check
/**
 * A walk of a world in 3D as a person uses it, for the flows the granular occurrences changed (the SRE spatial simulation product specification: every
 * batch, attempt and transaction individually addressable): the world's pages built by a server of the walk's own on a free port of this machine
 * (scripts/serve.mjs, closed when the walk ends), opened in headless Chrome with WebGL, driven through the page's own controls (Find, Play, the card's
 * Show its receipts, the arrow keys, a click on the canvas, a thing's Follow), and what the card and the page say read back against the same run
 * computed here. A walk, not a check: it prints each step with what it saw, writes a screenshot of each world to the folder named (throwaway images,
 * never the design's), and exits 1 when a step does not see what the run says or a page throws. Chrome is the one named by CHROME (on the owner's Mac:
 * "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome").
 *
 *   node designs/simulation-layer/scripts/walk.mjs <out-dir> [--world retail-closing-world] [--store S-068] [--only 1,2,3,4]
 *
 * What it walks, at the review's situation with 100 stores:
 *   - a receipt picked while it waits at its store keeps its name and the time it was recorded through Play, and its card then names the batch that
 *     carried it, that batch's state as it moves on, and Show its receipts;
 *   - the batch's card names its first and last receipt and how many it carries; a status read's card and an attempt's card each name the read or
 *     attempt, its batch, its store and its time; the dashboard under the world says the p95 of every reply the run recorded;
 *   - at 6,000 transactions a store a day: the batch's card names its thousands of receipts, Show its receipts lays them out and the arrow keys step
 *     onto them one by one; a click on the canvas and the arrow keys pick without an error; a retry's attempt is found by its name;
 *   - at 24 transactions a day: the form keeps 24, the 24th receipt is found (not recorded yet when the moment is before it) and the 25th is not;
 *   - the status-reads kiosk, followed, at 20 reads a batch and at 84: two screenshots to compare.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadLayer, runOf, dashboardOf, M, written } from './layer.mjs';
import { start } from './serve.mjs';

const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const sceneLayer = await import('../../scene-layer/scripts/layer.mjs');
const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const worldId = option('--world') ?? 'retail-closing-world', storeName = option('--store') ?? 'S-068';
// --only: the parts of the walk to take (1 a receipt through Play, 2 thousands a day, 3 a few a day, 4 the kiosk), all when absent.
const only = new Set((option('--only') ?? '1,2,3,4').split(',').map((x) => x.trim()));
const [out] = args;
if (!out) { console.error('usage: walk.mjs <out-dir> [--world retail-closing-world] [--store S-068]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

const L = loadLayer(), SL = sceneLayer.loadLayer(), SC = SL.scenes[worldId], Wm = SC.model.words, review = L.layer.review;
const bindingId = Object.keys(L.bindings).find((b) => L.bindings[b].model === SC.model.file.split('/').pop().replace(/\.json$/, ''));
if (!bindingId) { console.error(`no binding runs the model of ${worldId}`); process.exit(2); }
const fill = (/** @type {string} */ t, /** @type {Record<string, unknown>} */ v) => t.replace(/\{([a-zA-Z][a-zA-Z0-9-]*)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const dayClock = (/** @type {number} */ t) => { const s = ((t % 86400) + 86400) % 86400; return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), Math.floor(s % 60)].map((v) => String(v).padStart(2, '0')).join(':'); };
const sleep = (/** @type {number} */ ms) => new Promise((done) => setTimeout(done, ms));

let failed = false;
/** A step: what it saw, and whether that is what the run says. @param {boolean} ok @param {string} what @param {unknown} [saw] */
const step = (ok, what, saw) => { if (!ok) failed = true; console.log(`  ${ok ? 'ok ' : 'NOT'} ${what}${saw === undefined ? '' : `\n        saw: ${typeof saw === 'string' ? saw : JSON.stringify(saw)}`}`); };

/** The run a world's address plays, computed here, and how its moments map to the scene's time. @param {Record<string, string>} more */
function runAt(more) {
  const p = new URLSearchParams(review.situation);
  for (const [k, v] of Object.entries(more)) p.set(k, v);
  const r = runOf(L, bindingId, p.toString(), { scenario: 'none' });
  if (!r.run) throw new Error(`the run at ${p} found: ${(r.found ?? []).join('; ')}`);
  const run = r.run, R = run.R, src = R.arrivals.from, from = R.time.window[0];
  let m = -1;
  for (let x = 0; x < R.populations[src].count; x++) if (M.nameOf(run, src, x) === storeName) m = x;
  if (m < 0) throw new Error(`no store is named ${storeName} at ${p}`);
  const items = [];
  for (let x = run.memberFrom[m]; x < run.memberFrom[m + 1]; x++) items.push(run.memberOrder[x]);
  return { r, run, R, p, m, items, scene: (/** @type {number} */ T) => (T - from) / SC.model.pace, at: (/** @type {number} */ hh, /** @type {number} */ mm) => R.time.last * 86400 + hh * 3600 + mm * 60 };
}

const server = await start(0);
const browser = await launch({ webgl: true });
/** A world's page opened at a moment of the scene, ready. @param {URLSearchParams} p @param {number} t */
async function open(p, t) {
  const page = await browser.page({ width: 1440, height: 1000 });
  const q = new URLSearchParams(p);
  q.set('t', String(t));
  await page.goto(`${server.url}worlds/${worldId}?${q}`);
  await page.until('document.querySelector("[data-sl-figure][data-sl-ready]") ? 1 : 0', 120000);
  return page;
}
/** The run's card as the page shows it: its kind, title and rows, the clock, and Show its receipts (null when it is not offered). @param {any} page */
const cardOf = async (page) => JSON.parse(await page.evaluate(`JSON.stringify((() => {
  const c = document.querySelector('[data-sl-model-card]'), card = document.querySelector('[data-sl-card]'), o = document.querySelector('[data-sl-open-run]');
  const clock = document.querySelector('[data-sl-clock]')?.textContent ?? '';
  if (!c || c.hidden || !card || card.hidden) return { clock };
  const rows = {};
  for (const dt of c.querySelectorAll('[data-sl-mc-rows] dt')) rows[dt.textContent] = dt.nextElementSibling ? dt.nextElementSibling.textContent : '';
  return { kind: c.querySelector('[data-sl-mc-kind]').textContent, title: c.querySelector('[data-sl-mc-title]').textContent, rows, clock, open: o && !o.hidden ? o.getAttribute('aria-pressed') : null };
})())`));
/** Find, as a person types it into the world's Find and presses its button; what Find said back (empty when it found it). @param {any} page @param {string} text */
const find = async (page, text) => { const said = await page.evaluate(`(() => { const i = document.querySelector('[data-sl-find-input]'); i.value = ${JSON.stringify(text)}; document.querySelector('[data-sl-find-go]').click(); return document.querySelector('[data-sl-find-said]')?.textContent ?? ''; })()`); await sleep(250); return said; };
/** A key pressed on the page, as the keyboard sends it (the scene listens on the document). @param {any} page @param {string} key */
const key = async (page, key) => { await page.evaluate(`document.activeElement && document.activeElement.blur && document.activeElement.blur(), document.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true }))`); await sleep(200); };
const play = (/** @type {any} */ page) => page.evaluate(`document.querySelector('[data-sl-time="play"]').click()`);
const playing = async (/** @type {any} */ page) => (await page.evaluate(`document.querySelector('[data-sl-time="play"]').getAttribute('aria-pressed')`)) === 'true';
/** Play until the card says what is asked (or the time given runs out), then pause; the card it stopped at. @param {any} page @param {(c: any) => boolean} until @param {number} ms */
async function playUntil(page, until, ms) {
  if (!(await playing(page))) await play(page);
  let c = await cardOf(page);
  for (let waited = 0; waited < ms && !until(c); waited += 120) { await sleep(120); c = await cardOf(page); }
  if (await playing(page)) await play(page);
  return cardOf(page);
}
const shot = async (/** @type {any} */ page, /** @type {string} */ name) => { const file = path.join(out, name); await page.screenshot(file); console.log(`  shot ${file}`); };
const errors = (/** @type {any} */ page, /** @type {string} */ name) => step(page.errors.length === 0, `${name}: the page threw nothing`, page.errors.length ? page.errors.slice(0, 3) : undefined);

try {
  // 1. A receipt keeps its identity through batching, and playback shows where it went.
  if (only.has('1')) {
    const w = runAt({ stores: '100' }), { run, R, m } = w, C = R.arrivals.carries, I = run.items;
    const day = R.time.days - 1, opening = w.at(Math.floor(SC.model.opens), Math.round((SC.model.opens % 1) * 60));
    // The first batch of the store's last day that arrives after the opening, and the third receipt it carries.
    const next = w.items.find((i) => I.day[i] === day && I.arrive[i] > opening && I.carried[i] >= 3);
    if (next === undefined) throw new Error(`${storeName} sends no batch with receipts after the opening`);
    const from = M.pending(run, m, I.arrive[next] - 1e-6).from, g = from + 2, rec = M.recordOf(run, m, g), batch = M.idOf(run, next);
    console.log(`\n${worldId} at ${w.p} (${storeName}'s ${batch} arrives ${dayClock(I.arrive[next])} carrying ${I.carried[next]} receipts; ${rec.name} recorded ${dayClock(rec.at)})`);
    const page = await open(w.p, w.scene(Math.min(opening, I.arrive[next] - 30)));
    step(!(await find(page, rec.name)), `Find ${rec.name}`);
    let c = await cardOf(page);
    step(c.kind === Wm.transaction && c.title === rec.name && c.rows[Wm.recorded] === dayClock(rec.at) && c.rows[Wm.now] === Wm.waits, `its card names it, the time it was recorded, and that it waits at its store`, c);
    c = await playUntil(page, (x) => !!x.rows?.[Wm.carriedBy], 60000);
    step(c.title === rec.name && c.rows?.[Wm.recorded] === dayClock(rec.at), `played past ${dayClock(I.arrive[next])}, the card still names ${rec.name}, recorded ${dayClock(rec.at)}`, { title: c.title, recorded: c.rows?.[Wm.recorded], clock: c.clock });
    step((c.rows?.[Wm.carriedBy] ?? '').startsWith(`${batch} · ${Wm.arrived} ${dayClock(I.arrive[next])}`), `and says ${batch} carried it, sent ${dayClock(I.arrive[next])}`, c.rows?.[Wm.carriedBy]);
    const states = new Set([c.rows?.[Wm.then]]);
    for (let k = 0; k < 3; k++) { c = await playUntil(page, (x) => !!x.rows && !states.has(x.rows[Wm.then]), 20000); if (c.rows?.[Wm.then]) states.add(c.rows[Wm.then]); }
    step(c.title === rec.name && states.size > 1, `playing on, its batch's state moves on while the card stays ${rec.name}`, [...states]);
    step(c.open === 'false', `the card offers ${Wm.show}`, c.open);
    await page.evaluate(`document.querySelector('[data-sl-open-run]').click()`);
    await sleep(300);
    c = await cardOf(page);
    step(c.open === 'true', `${Wm.show}: laid out (the button now says ${Wm.hide})`, c.open);
    await shot(page, '1-receipt-carried.png');
    // The batch, a status read of it, an attempt of it.
    step(!(await find(page, batch)), `Find ${batch}`);
    c = await cardOf(page);
    const firstRec = M.recordOf(run, m, from).name, lastRec = M.recordOf(run, m, from + I.carried[next] - 1).name;
    step(c.title === batch && c.rows?.[Wm.carries] === fill(Wm.receipts, { first: firstRec, last: lastRec, n: written(I.carried[next], 0) }), `its card names the receipts it carries, ${firstRec} to ${lastRec}`, c.rows?.[Wm.carries]);
    const polls = M.item(run, next).polls, r3 = polls.first + 2 * polls.every, readName = fill(SC.polls.name, { item: batch, n: 3 });
    step(!(await find(page, readName)), `Find ${readName}`);
    c = await cardOf(page);
    step(c.kind === Wm.read && c.title === readName && c.rows?.[Wm.asked] === dayClock(r3) && c.rows?.[Wm.of] === batch && c.rows?.[Wm.from] === storeName, `a status read's card: asked ${dayClock(r3)}, of ${batch}, from ${storeName}`, c);
    const a0 = run.attemptsOrder[run.attemptsFrom[next]];
    if (run.attemptsFrom[next + 1] > run.attemptsFrom[next]) {
      const attName = fill(SC.attempts.name, { item: batch, n: run.attempts.no[a0] });
      step(!(await find(page, attName)), `Find ${attName}`);
      c = await cardOf(page);
      step(c.kind === Wm.anAttempt && c.title === attName && c.rows?.[Wm.of] === batch && c.rows?.[Wm.started] === dayClock(run.attempts.start[a0]), `an attempt's card: of ${batch}, started ${dayClock(run.attempts.start[a0])}`, c);
    }
    // The dashboard under the world: the partner reply p95 of every reply the run recorded.
    const D = dashboardOf(L, w.r), lat = D.signals.latency;
    const said = await page.evaluate(`document.querySelector('.from-run')?.innerText ?? ''`);
    step(said.includes(written(lat.p95, lat.digits)) && said.includes(fill(L.words.observedReplies, { count: written(lat.observed.count, 0), hours: written((w.r.window[1] - w.r.window[0]) / 3600, 0), to: dayClock(w.r.window[1]) })), `the dashboard under the world says the p95 of all ${lat.observed.count} replies: ${written(lat.p95, lat.digits)} ${lat.unit} (the formula alone: ${written(D.formula.signals.latency.p95, lat.digits)})`);
    errors(page, 'the world at 100 stores');
    await page.close();
  }

  // 2. At 6,000 transactions a store a day: a batch of thousands of receipts, each reachable; clicks and arrows pick without an error.
  if (only.has('2')) {
    const w = runAt({ stores: '100', transactions: '6000' }), { run, R, m } = w, I = run.items, day = R.time.days - 1;
    const big = w.items.filter((i) => I.day[i] === day).sort((a, b) => I.carried[b] - I.carried[a])[0], batch = M.idOf(run, big), from = M.pending(run, m, I.arrive[big] - 1e-6).from;
    console.log(`\n${worldId} at ${w.p} (${batch} carries ${written(I.carried[big], 0)} receipts)`);
    // A minute before the batch leaves: the store's card counts what it holds as the run does, and its stack stands each receipt apart.
    {
      const before = I.arrive[big] - 60, held = M.pending(run, m, before), first = await open(w.p, w.scene(before));
      step(!(await find(first, storeName)), `Find ${storeName}, a minute before ${batch} leaves`);
      const sc = await cardOf(first), want = fill(Wm.held, { n: written(held.count, 0), time: dayClock(held.since) });
      step(sc.rows?.[R.arrivals.carries.label] === want, `its card: ${R.arrivals.carries.label} ${want}`, sc.rows);
      await sleep(1500);
      await shot(first, '2a-store-holding-its-receipts.png');
      errors(first, `${storeName} before its batch`);
      await first.close();
    }
    const page = await open(w.p, w.scene(I.arrive[big] + 60));
    step(!(await find(page, batch)), `Find ${batch}`);
    let c = await cardOf(page);
    step(c.rows?.[Wm.carries] === fill(Wm.receipts, { first: M.recordOf(run, m, from).name, last: M.recordOf(run, m, from + I.carried[big] - 1).name, n: written(I.carried[big], 0) }), `its card names all ${written(I.carried[big], 0)} receipts it carries`, c.rows?.[Wm.carries]);
    await page.evaluate(`document.querySelector('[data-sl-open-run]').click()`);
    await sleep(400);
    c = await cardOf(page);
    step(c.open === 'true', `${Wm.show} on ${batch}`, c.open);
    await shot(page, '2-batch-receipts-shown.png');
    const seen = [];
    for (const k of ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowUp']) { await key(page, k); c = await cardOf(page); seen.push(`${k}: ${c.title ?? '(none)'}${c.rows?.[Wm.carriedBy] ? ` · ${c.rows[Wm.carriedBy]}` : ''}`); }
    step(seen.some((s) => s.includes(`${Wm.arrived}`) && s.includes(batch)), `the arrow keys step onto ${batch}'s receipts one by one`, seen);
    await shot(page, '3-a-receipt-of-the-batch.png');
    // A click on the canvas, and arrows from there.
    const before = page.errors.length;
    await page.evaluate(`(() => { const host = document.querySelector('[data-sl-host]'), b = host.getBoundingClientRect(), o = { bubbles: true, pointerId: 7, isPrimary: true, clientX: b.left + b.width * 0.62, clientY: b.top + b.height * 0.55, button: 0, pointerType: 'mouse' }; host.dispatchEvent(new PointerEvent('pointerdown', o)); host.dispatchEvent(new PointerEvent('pointerup', o)); })()`);
    await sleep(400);
    const clicked = await cardOf(page), walked = [];
    for (const k of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) { await key(page, k); walked.push((await cardOf(page)).title ?? '(none)'); }
    step(page.errors.length === before, `a click on the canvas and the arrow keys pick at ${written(R.populations[R.arrivals.from].count, 0)} stores × ${written(R.arrivals.carries.each, 0)} a day without an error`, { clicked: clicked.title ?? '(none)', arrows: walked, errors: page.errors.slice(before, before + 2) });
    // A retry, found by its name.
    let retry = -1;
    for (let i = 0; i < run.N && retry < 0; i++) if (run.attemptsFrom[i + 1] - run.attemptsFrom[i] >= 2 && I.day[i] === day && I.arrive[i] <= I.arrive[big] + 60) retry = i;
    if (retry >= 0) {
      const a = run.attemptsOrder[run.attemptsFrom[retry] + 1], name = fill(SC.attempts.name, { item: M.idOf(run, retry), n: run.attempts.no[a] });
      step(!(await find(page, name)), `Find ${name} (a retry)`);
      c = await cardOf(page);
      step(c.kind === Wm.anAttempt && c.title === name && c.rows?.[Wm.of] === M.idOf(run, retry) && c.rows?.[Wm.started] === dayClock(run.attempts.start[a]), `its card: of ${M.idOf(run, retry)}, started ${dayClock(run.attempts.start[a])}`, c);
    } else console.log('  (no retry before this moment to find)');
    errors(page, 'the world at 6,000 a day');
    await page.close();
  }

  // 3. At 24 transactions a day: the form keeps 24, the 24th receipt is found and the 25th is not.
  if (only.has('3')) {
    const w = runAt({ stores: '100', transactions: '24' }), { run, R, m } = w, I = run.items, day = R.time.days - 1, moment = w.at(17, 31);
    console.log(`\n${worldId} at ${w.p}`);
    const page = await open(w.p, w.scene(moment));
    const value = await page.evaluate(`document.querySelector('input[name="transactions"]')?.value ?? ''`), max = await page.evaluate(`document.querySelector('input[name="transactions"]')?.getAttribute('max')`);
    step(value === '24' && max === null, `the form keeps 24 transactions a day, with no most`, { value, max });
    const g = day * R.arrivals.carries.each + 23, rec = M.recordOf(run, m, g);
    step(!(await find(page, rec.name)), `Find ${rec.name}`);
    const c = await cardOf(page);
    const want = rec.at > moment ? fill(Wm.notYet, { time: dayClock(rec.at) }) : dayClock(rec.at);
    step(c.title === rec.name && c.rows?.[Wm.recorded] === want, `its card: ${want}`, c.rows);
    const past = `${storeName}·T25`, said = await find(page, past);
    step(said === fill(Wm.notFound, { id: past }), `Find ${past}: ${fill(Wm.notFound, { id: past })}`, said);
    errors(page, 'the world at 24 a day');
    await page.close();
  }

  // 4. The status reads, at 20 a batch and at 84: the kiosk followed at the busiest moment, a screenshot of each.
  for (const reads of only.has('4') ? ['20', '84'] : []) {
    const w = runAt({ stores: '100', reads });
    const page = await open(w.p, w.scene(w.at(17, 55)));
    await page.evaluate(`(() => { document.querySelector('[data-sl-label="kiosk"]').click(); const f = document.querySelector('[data-sl-follow="kiosk"]'); if (f) f.click(); })()`);
    await sleep(2500);
    await shot(page, `4-kiosk-${reads}-reads.png`);
    errors(page, `the world at ${reads} reads a batch`);
    await page.close();
  }
} catch (e) {
  failed = true;
  console.log(`  NOT the walk went on: ${/** @type {Error} */ (e).stack ?? e}`);
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
