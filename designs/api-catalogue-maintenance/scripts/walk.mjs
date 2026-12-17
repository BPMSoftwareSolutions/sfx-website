// @ts-check
/**
 * A walk through a publishing scene with no browser: each beat played from the scene's start (js/scene.js, the code the player runs), and after
 * it what is open, the toast, each run it admitted (its receipt's status, generation and cost) and, when a generation is open, its plan's ties
 * by number, so a scene's clicks are written against what the screens really number. A walk, not a check: it prints and exits 1 when a beat's
 * action can't be done.
 *
 *   node designs/api-catalogue-maintenance/scripts/walk.mjs <scene> [--ties]
 *
 *   --ties   every tie of each plan opened, not only its fresh ones
 */
import { bundle } from './bundle.mjs';

const { act, beatsOf, startOf } = await import('../js/scene.js');
const M = await import('../js/publishing.js');

const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--')), all = args.includes('--ties');
if (!id) { console.error('usage: node designs/api-catalogue-maintenance/scripts/walk.mjs <scene> [--ties]'); process.exit(2); }
const D = bundle(), scene = D.scenes[id];
if (!scene) { console.error(`no scene ${id}`); process.exit(2); }

let S = startOf(D, scene), failed = false;
/** @param {any} P */
const said = (P) => `pointer ${P.pointer.generation} · open ${P.open ?? '—'} · person ${P.person} · staged ${M.mineOf(P).map((/** @type {any} */ x) => `${x.picked ? '+' : '-'}${x.action}:${x.capability}`).join(' ') || '—'}`;
if (S.P) console.log(`start: ${said(S.P)}`);
for (const [k, b] of beatsOf(scene).entries()) {
  const runs = S.P?.runs.length ?? 0;
  for (const a of b.do) {
    try { S = act(S, a, D); } catch (e) { failed = true; console.log(`  ! ${JSON.stringify(a)}: ${/** @type {Error} */ (e).message}`); }
  }
  console.log(`${k + 1}. ${scene.chapters[b.chapter].id}/${b.id}${S.toast ? ` · "${S.toast}"` : ''}`);
  if (!S.P) continue;
  console.log(`   ${said(S.P)}`);
  for (const r of S.P.runs.slice(runs)) {
    const x = r.receipt;
    console.log(`   run ${r.run.slice(7, 15)} ${x ? `${x.operation} ${x.status} gen ${x.generation ?? '—'} · ${x.cost ? `${x.cost.ms} ms · sent ${x.cost.sent} B · written ${x.cost.written} B · kernel ${x.cost.kernelMs} ms` : ''}${x.refusals?.length ? ` · ${x.refusals.map((/** @type {any} */ f) => `${f.code}:${f.capability ?? ''}`).join(' ')}` : ''}${x.findings?.length ? ` · findings ${x.findings.map((/** @type {any} */ f) => f.capability).join(' ')}` : ''}${x.closed?.length ? ` · closed ${x.closed.length}` : ''}` : `NO RECEIPT · wrote ${r.lost?.writes.length}`}`);
  }
  const open = S.P.open ?? '';
  if (open.startsWith('gen:')) {
    const n = Number(open.slice(4)), g = M.genAt(S.P, n);
    if (g?.made === 'design') {
      const plan = M.planOf(S.P, D, n), ties = M.tiesOf(plan);
      console.log(`   plan ${n}: ${ties.filter((t) => t.fresh).length} fresh · ${ties.filter((t) => !t.fresh).length} reused · ${plan.apart.length} apart${plan.refusals.length ? ` · refuses ${plan.refusals.map((/** @type {any} */ r) => `${r.code}:${r.capability}`).join(' ')}` : ''}`);
      for (const t of ties) if (t.fresh || all) console.log(`     tie ${t.n} ${t.capability} ${t.why}${t.because ? `(${t.because})` : ''} expects ${t.expected.outcome}`);
    }
  }
}
process.exit(failed ? 1 : 0);
