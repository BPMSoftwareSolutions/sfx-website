// @ts-check
/**
 * The repair agent's dock, held on the pages as they are drawn: every page of every capability in every state of the walk (data/repair/walk.json),
 * built as the design's server builds it, and read back.
 *   - the dock is drawn on every view (hidden while closed) and declared as a resizable panel of the page (the panels block, the shared splitter);
 *   - each repair drawn is repairOf's (circuit maintenance js/repair.js), its edits' JSON as drawn, and each proof proveRepair's (cleared:raised:fixtures);
 *   - every repair approved as a pattern holds, on one capability and across the estate, and each pattern card's counts are patternOf's, its proved
 *     count proveRepair's; each rule's counts are repairPlanOf's;
 *   - the sweep across both designations is drawn across the estate: every designation, and every finding's class one of the vocabulary's
 *     (data/kinds/kinds.json derive.findings), so each carries its route and where its repair lands; no class is a refusal;
 *   - every fixture a proof runs names its declared outcome (expect.outcome) and holds only by reaching it, resolved through a kernel with only
 *     providers' answers mocked (circuit maintenance's fixtureRunOf): a caught run never holds, and testing takes no refusal as a pass;
 *   - the walk's lines read as speech (the production policy's speech rules, the producer's own measure).
 *
 *   import { dockHolds } from './dock-check.mjs';   dockHolds()   // prints one line per check, answers how many found
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadLayer, held } from '../../workspace-layer/scripts/layer.mjs';
import { workspacePageOf } from '../../workspace-layer/scripts/pages.mjs';
import { figuresOf } from '../../workspace-layer/scripts/figures.mjs';
import { docksOf, hold } from './dock.mjs';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(DESIGN, '../..');
const CM = (/** @type {string} */ p) => pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance', p)).href;
const { repairOf, proveRepair, repairPlanOf } = await import(CM('js/repair.js'));
const { featureFindingsOf } = await import(CM('js/feature.js'));
const { patternOf, rid } = await import(CM('js/dock.js'));
const { fixtureRunOf } = await import(CM('js/from-sej.js'));
const { measure, said } = await import(pathToFileURL(path.join(ROOT, 'scripts/video/speech.mjs')).href);

const unesc = (/** @type {string} */ s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** The text of a drawn code block, line by line. @param {string} html the block's markup from its first line */
const textOf = (html) => html.split('<span class="cx-ln">').slice(1).map((l) => unesc(l.replace(/<[^>]*>/g, ''))).join('\n');

export function dockHolds() {
  const FILE = 'designs/capability-experience/live/docks.json';
  held.set(FILE, hold(FILE));
  const L = loadLayer(DESIGN), F = figuresOf(), X = docksOf(), { o, walk } = X;
  /** @type {Record<string, string[]>} */
  const found = { panel: [], repairs: [], patterns: [], sweep: [], fixtures: [], speech: [] };
  const n = { pages: 0, repairs: 0, proofs: 0, approved: 0, cards: 0, rows: 0, classes: 0, fixtures: 0 };
  const routes = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/kinds/kinds.json'), 'utf8')).derive.findings;
  const pages = [...X.caps.map((cap) => ({ ws: 'alignment', cap, inputs: { cap } })), { ws: 'objective', cap: X.objective, inputs: {} }];
  for (const ws of ['alignment', 'objective']) {
    const p = L.workspaces[ws].blocks.find((/** @type {any} */ b) => b.block === 'panels')?.panels.find((/** @type {any} */ x) => x.selector === '.ag-dock');
    if (!p) found.panel.push(`${ws}: the dock is not a declared panel of the page`);
  }
  for (const pg of pages) for (const { id: state } of walk.states) {
    const html = workspacePageOf(L, pg.ws, { figures: F, inputs: { ...pg.inputs, agent: state } }).html, w = X.worlds[pg.cap][state], at = `${pg.ws} ${pg.cap} ${state}`;
    n.pages += 1;
    if (!/<aside class="ag-dock"/.test(html)) found.panel.push(`${at}: no dock is drawn`);
    if (/data-t="top:agent"/.test(html) === false) found.panel.push(`${at}: no Agent button in the top bar`);
    if (state === 'closed' !== /<aside class="ag-dock"[^>]* hidden/.test(html)) found.panel.push(`${at}: the dock is ${state === 'closed' ? 'open while closed' : 'hidden while open'}`);
    // Each repair drawn: the edits repairOf writes for its finding, and proveRepair's counts.
    for (const m of html.matchAll(/data-t="rp:([^"]+)"[^]*?(?=data-t="rp:|<\/ol>)/g)) {
      const [key, r, spot] = m[1].split(':');
      const f = [w, X.world].map((x) => x[key]?.feature ? featureFindingsOf(x[key].feature, x[key], { specs: X.specs }).find((y) => y.rule === r && String(y.at ?? y.part).replace(/\//g, '.') === spot) : null).find(Boolean);
      const wf = f && featureFindingsOf(w[key].feature, w[key], { specs: X.specs }).some((y) => rid(key, y) === m[1]) ? w : X.world;
      if (!f) { found.repairs.push(`${at}: ${m[1]} is drawn and no finding is`); continue; }
      const want = repairOf(f, wf[key], { recipes: o.recipes, world: wf });
      const code = /data-repair="[^"]*">([^]*?)<\/code>/.exec(m[0]);
      if (!want.edits.length) { if (code) found.repairs.push(`${at}: ${m[1]} draws edits repairOf does not write`); continue; }
      n.repairs += 1;
      if (!code || textOf(code[1]) !== JSON.stringify(want.edits, null, 2)) found.repairs.push(`${at}: the repair drawn for ${m[1]} is not repairOf's`);
      const p = proveRepair(wf, key, want.edits, { specs: X.specs });
      n.proofs += 1;
      if (!m[0].includes(`data-proof="${p.cleared.length}:${p.raised.length}:${p.fixtures.changed.length}"`)) found.repairs.push(`${at}: the proof drawn for ${m[1]} is not proveRepair's`);
      // A repair approved on the capability holds.
      if (html.includes(`<li class="rp-item is-done" data-t="rp:${m[1]}"`)) { n.approved += 1; if (!p.holds) found.patterns.push(`${at}: ${m[1]} was approved and its proof does not hold`); }
    }
    // The sweep, across the estate: every designation drawn, every class the vocabulary's, with its route.
    if (state === 'estate' || state === 'done') {
      for (const d of walk.sweep.designations) if (!html.includes(`data-t="rp-designation:${d.id}"`)) found.sweep.push(`${at}: designation ${d.id} is not drawn`);
      for (const [, k, c] of html.matchAll(/data-t="rp-class:([^"]+)" data-n="(\d+)"/g)) { n.classes += 1; if (!routes[k]?.route) found.sweep.push(`${at}: finding class ${k} has no route`); if (c !== String(walk.sweep.findings.find((/** @type {any} */ x) => x.class === k)?.count)) found.sweep.push(`${at}: ${k} counts ${c}, and the sweep says otherwise`); }
      const sw = html.indexOf('data-t="rp-sweep"');
      if (sw < 0) found.sweep.push(`${at}: the sweep is not drawn`);
      else if (/refus/i.test(html.slice(sw, html.indexOf('</section>', sw)))) found.sweep.push(`${at}: the sweep draws a refusal`);
    }
    // Each rule's counts, repairPlanOf's; each pattern card, patternOf's, its proved count proveRepair's; approving it applies only what holds.
    const plan = repairPlanOf(w, { recipes: o.recipes, specs: X.specs });
    for (const [, r, c] of html.matchAll(/data-t="rp-rule:([^"]+)" data-counts="([^"]+)"/g)) { n.rows += 1; const b = plan.byRule[r]; if (!b || c !== [b.found, b.proved, b.auto, b.held].join(':')) found.patterns.push(`${at}: the counts of ${r} are not repairPlanOf's`); }
    for (const [, r, all, proved] of html.matchAll(/data-t="rp-card:([^"]+)" data-card="(\d+):(\d+)"/g)) {
      n.cards += 1;
      const its = patternOf(w, plan, r, { ...o, state: {} }), holds = its.filter((/** @type {any} */ x) => proveRepair(w, x.key, x.edits, { specs: X.specs }).holds).length;
      if (Number(all) === 0) found.patterns.push(`${at}: the ${r} card is drawn empty`);
      if (Number(all) !== its.length || Number(proved) !== holds) found.patterns.push(`${at}: the ${r} card counts ${all}:${proved}, and proveRepair proves ${holds} of ${its.length}`);
    }
  }
  // Across the estate, the pattern approved: every repair applied held, and what failed is still found.
  for (const cap of X.caps) {
    const before = X.worlds[cap].approved, after = X.worlds[cap].done, plan = repairPlanOf(before, { recipes: o.recipes, specs: X.specs });
    for (const it of patternOf(before, plan, walk.rule, { ...o, state: {} })) {
      const p = proveRepair(before, it.key, it.edits, { specs: X.specs }), still = featureFindingsOf(after[it.key].feature, after[it.key], { specs: X.specs }).some((f) => rid(it.key, f) === it.id);
      n.approved += 1;
      if (p.holds === still) found.patterns.push(`${cap} done: ${it.id} ${p.holds ? 'holds and was not applied' : 'does not hold and was applied'}`);
    }
  }
  // Every fixture a proof runs: its declared outcome named, and held only by reaching it.
  for (const [cap, src] of Object.entries(X.world)) for (const ex of /** @type {any} */ (src).examples ?? []) {
    n.fixtures += 1;
    if (!ex.expect?.outcome) { found.fixtures.push(`${cap} ${ex.label}: names no declared outcome`); continue; }
    const r = fixtureRunOf(src, ex, { world: X.world });
    if (!r.holds || r.caught || r.outcome !== ex.expect.outcome) found.fixtures.push(`${cap} ${ex.label}: ends at ${r.outcome ?? (r.caught ? 'a caught run' : 'no outcome')}, and declares ${ex.expect.outcome}`);
  }
  held.delete(FILE);
  // The walk's lines, as they are heard.
  const policy = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/policy/video-production.json'), 'utf8'));
  for (const f of measure([...walk.states.filter((/** @type {any} */ s) => s.say).map((/** @type {any} */ s) => ({ id: s.id, say: s.say })), { id: 'sweep', say: walk.sweep.say }], policy.speech.rules, (/** @type {string} */ s) => said(s, { measured: true }))) found.speech.push(`${f.id} · ${f.finding}`);
  const line = (/** @type {string} */ what, /** @type {string[]} */ f) => { for (const x of f.slice(0, 20)) console.log(`dock:   ${x}`); console.log(`dock: ${f.length ? `✗ ${f.length} found:` : '✓'} ${what}`); return f.length; };
  return line(`the dock is drawn on all ${n.pages} pages of the walk (every capability, every state) with the Agent button, hidden only while closed, and is a declared panel of both pages`, found.panel)
    + line(`each repair drawn is repairOf's (${n.repairs}) and each proof proveRepair's (${n.proofs})`, found.repairs)
    + line(`every repair approved as a pattern holds (${n.approved}), each pattern card's counts are patternOf's and proveRepair's (${n.cards}), each rule's counts repairPlanOf's (${n.rows})`, found.patterns)
    + line(`the sweep across ${walk.sweep.designations.length} designations is drawn, every finding's class (${n.classes} drawn) the vocabulary's, with its route; none a refusal`, found.sweep)
    + line(`every fixture a proof runs names its declared outcome and holds only by reaching it (${n.fixtures} fixtures)`, found.fixtures)
    + line(`the walk's ${walk.states.filter((/** @type {any} */ s) => s.say).length + 1} lines read as speech (the production policy's speech rules)`, found.speech);
}
