/**
 * Prove the readiness data: every scene's acceptance (data/readiness/<scene>.json) run on the isolated composition (js/readiness.js), with what
 * declaration validation finds, how the run ends, and each tie expected beside observed; and the same on the basis alone.
 *
 *   node designs/api-catalogue-maintenance/scripts/readiness-prove.mjs                 every scene, the defects repaired and the gap filled
 *   node designs/api-catalogue-maintenance/scripts/readiness-prove.mjs --scene build   one scene
 *   node designs/api-catalogue-maintenance/scripts/readiness-prove.mjs --drafted       the change set as it was drafted (defects in place)
 *   node designs/api-catalogue-maintenance/scripts/readiness-prove.mjs --publish       then publish and activate the change set, and exercise it
 *   node designs/api-catalogue-maintenance/scripts/readiness-prove.mjs --hold          first hold every SEJ source to sej-source and run its own examples
 *                                                                                       through a kernel, and every scene's file to its contract
 *
 * Exits 1 when, repaired, a scene is not passing (or not ready once exercised), or validation finds anything.
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import { DESIGN, ROOT, bundle } from './bundle.mjs';

const M = await import(pathToFileURL(path.join(DESIGN, 'js/readiness.js')).href);
const arg = (/** @type {string} */ k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] ?? ''; };
const flag = (/** @type {string} */ k) => process.argv.includes(k);
const D = bundle();
const short = (/** @type {any} */ v) => { const s = JSON.stringify(v); return s === undefined ? 'undefined' : s.length > 90 ? `${s.slice(0, 87)}…` : s; };

if (flag('--hold')) {
  const ENGINE = path.join(ROOT, 'designs/circuit-maintenance'), ajv = new Ajv2020({ allErrors: true, strict: false });
  for (const c of ['circuit', 'feature-spec', 'sej-source', 'sej-edit']) ajv.addSchema(JSON.parse(fs.readFileSync(path.join(ENGINE, `contracts/${c}.draft.schema.json`), 'utf8')));
  const vs = /** @type {any} */ (ajv.getSchema('https://www.sidefx.io/designs/circuit-maintenance/sej-source.draft.json'));
  const vo = ajv.compile(JSON.parse(fs.readFileSync(path.join(DESIGN, 'contracts/readiness-objective.draft.schema.json'), 'utf8')));
  const { fixtureRunOf } = await import(pathToFileURL(path.join(ENGINE, 'js/from-sej.js')).href);
  const KERNELS = JSON.parse(fs.readFileSync(path.join(ENGINE, 'data/kernels.json'), 'utf8'));
  let held = 0;
  for (const [id, src] of Object.entries(D.readySej)) {
    if (!vs(src)) { held += 1; for (const e of vs.errors ?? []) console.log(`✗ data/sej/${id}.json${e.instancePath}: ${e.message}`); }
    for (const ex of /** @type {any} */ (src).examples ?? []) { const r = fixtureRunOf(src, ex, { kernels: KERNELS }); if (!r.holds || !r.kernel) { held += 1; console.log(`✗ data/sej/${id}.json: its example "${ex.label}" ends ${r.outcome ?? JSON.stringify(r.caught)}, expects ${ex.expect?.outcome}`); } }
  }
  for (const f of fs.readdirSync(path.join(DESIGN, 'data/readiness'))) { const doc = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/readiness', f), 'utf8')); if (!vo(doc)) { held += 1; for (const e of vo.errors ?? []) console.log(`✗ data/readiness/${f}${e.instancePath}: ${e.message}`); } }
  for (const id of [...D.readiness.changeSet.proposed, ...M.objectivesOf(D).map((/** @type {any} */ o) => o.acceptance)]) if (!D.readySej[id]) console.log(`· data/sej/${id}.json is not written yet`);
  console.log(held ? `✗ ${held} found` : '✓ every SEJ source holds sej-source and its examples, and every scene file its contract');
  if (held) process.exit(1);
}

let Y = M.readinessOf(D);
Y = M.translateOf(Y, D);
const g0 = M.graphOf(D, Y);
console.log(`graph: ${g0.nodes.length} nodes, ${g0.edges.length} edges, ${g0.contracts} contracts; missing: ${g0.missing.join(', ') || 'none'}`);
const by = (/** @type {string} */ s) => g0.nodes.filter((n) => n.status === s).map((n) => n.id);
for (const s of ['active', 'staged', 'proposed', 'kernel', 'external', 'consumer', 'missing']) console.log(`  ${s}: ${by(s).join(', ') || '—'}`);
Y = M.addMissingOf(Y, D);
Y = { ...Y, composed: true };
const drafted = flag('--drafted');
if (!drafted) { for (const d of D.readiness.defects) Y = M.repairOf(Y, D, d.id); for (const g of D.readiness.gaps) Y = M.fillOf(Y, D, g.id); }
const C = M.compositionOf(D, Y);
console.log(`composition ${C.digest.slice(7, 19)} over ${C.basis} (${C.store} in the store, ${C.drafts.length} in the change set, ${C.bytes} bytes); validation finds ${C.findings.length}`);
for (const f of C.findings) console.log(`  ✗ ${f.source}.${f.step}: ${f.rule} ${f.name}`);
Y = { ...Y, ran: true };
if (flag('--publish')) { Y = M.publishOf(Y, D); Y = M.activateOf(Y, D); Y = M.exerciseOf(Y); for (const r of Y.receipts) console.log(`receipt: ${r ? `${r.operation} ${r.status} ${r.generation ?? ''} fixtures ${short(r.fixtures)}` : 'none (lost)'}`); }

let bad = C.findings.length;
const only = arg('--scene');
for (const o of M.objectivesOf(D).filter((/** @type {any} */ x) => !only || x.scene === only)) {
  const st = M.standingOf(D, Y, o, { live: Y.exercised }), base = M.standingOf(D, Y, o, { basisOnly: true });
  console.log(`\n${o.scene}: ${st.state} · ${st.run.outcome ?? 'no outcome'}${st.caught ? ` · caught at ${st.caught.step} (${st.caught.side}: ${st.caught.errors.map((/** @type {any} */ e) => e.message).join('; ')})` : ''} · on ${D.readiness.basis} alone: ${base.state}${base.caught ? ` at ${base.caught.step}` : ''}`);
  console.log(`  steps: ${st.run.steps.map((/** @type {any} */ s) => `${s.name}:${s.kind}${s.run ? `(${s.run.outcome ?? s.run.caught?.step ?? '—'})` : ''}`).join(' ')}`);
  for (const t of st.ties) console.log(`  ${t.n}. ${t.id} [${t.level}${t.pending ? ', pending' : ''}] ${t.reached ? (t.same ? '=' : '≠') : '…'} expected ${short(t.expected)} · observed ${short(t.observed)}${t.gap ? ` · GAP ${t.gap}` : ''}`);
  if (!drafted && (st.state === 'fails' || st.state === 'unverified' || (Y.exercised && st.state !== 'ready'))) bad += 1;
}
const R = M.reportOf(D, Y);
console.log(`\nreport: ${R.ready} ready, ${R.passes} passing, ${R.fails} failing, ${R.unverified} unverified of ${R.rows.length}; on ${D.readiness.basis} alone ${R.basisReady}, with ${R.basisFixtures.passed} of ${R.basisFixtures.n} fixtures marked passing (${R.basisFixtures.empty.length} with no outcome); behavior ${R.behavior.held}/${R.behavior.n}, end-to-end ${R.e2e.held}/${R.e2e.n}`);
process.exit(bad && !drafted ? 1 : 0);
