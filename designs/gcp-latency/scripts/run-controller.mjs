#!/usr/bin/env node
// @ts-check
/**
 * Runs a case's controller from the command line: the same engine the workbench's Controller tab draws (scripts/engine.mjs), from the case's
 * settings, round by round, with the approvals given. Prototype only: nothing here ships.
 *
 *   node designs/gcp-latency/scripts/run-controller.mjs <case> [--mode each|within-limits] [--approved <n>] [--json]
 *
 *   --mode       how a change is applied: each (every plan waits for a person) or within-limits; the case's own when absent
 *   --approved   how many plans a person has approved so far (0 when absent): the rounds run until one waits for the next approval
 *   --json       the controller's view (contracts/view.draft.schema.json, controller) instead of words
 *
 * Prints each round: what it read, what it moved and why, its plan by digest, who approved it, and what it cost. Exit 1 when the last round has a
 * target that does not hold and nothing left it may move, 2 on a usage error.
 */
import { load, viewOf, say } from './engine.mjs';

const args = process.argv.slice(2);
const opt = (/** @type {string} */ f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const id = args[0];
const D = load();
const usage = 'usage: node designs/gcp-latency/scripts/run-controller.mjs <case> [--mode each|within-limits] [--approved <n>] [--json]';
if (!id || id.startsWith('--')) { console.error(usage); process.exit(2); }
if (!D.cases[id]) { console.error(`no case ${id}; the cases are ${Object.keys(D.cases).join(', ')}`); process.exit(2); }
const mode = opt('--mode'), approved = opt('--approved');
if (mode && !['each', 'within-limits'].includes(mode)) { console.error(usage); process.exit(2); }
if (approved !== undefined && !/^\d+$/.test(approved)) { console.error(usage); process.exit(2); }
const v = /** @type {any} */ (viewOf(D, id, { ...(mode ? { mode } : {}), ...(approved ? { approved } : {}) }));
const k = v.controller;
if (!k) { console.error(say(D, 'control.none.title')); process.exit(2); }
if (args.includes('--json')) { console.log(JSON.stringify(k, null, 2)); process.exit(k.outcome === 'stuck' ? 1 : 0); }

console.log(`${k.title}\n${k.cadence} · ${say(D, `control.mode.${k.mode}`)}${k.budget ? ` · ${say(D, 'control.budget', { most: k.budget.text })}` : ''}\n`);
for (const r of k.rounds) {
  console.log(`${say(D, 'control.round.label', { n: r.n })} · ${r.when} · ${say(D, `control.state.${r.state}`)}`);
  for (const x of r.reads) for (const e of x.expects) console.log(`  ${e.holds ? '✓' : '✗'} ${x.title}: ${e.value} (expect ${e.expect})`);
  for (const ch of r.changes) console.log(`  → ${ch.label} (${ch.hopName}): ${ch.fromText} → ${ch.toText}, ${say(D, 'control.round.because', { causes: ch.causes.map((/** @type {any} */ c) => c.title).join('; ') })}`);
  for (const x of r.spent) console.log(`  · ${say(D, 'control.round.spent', { title: x.title })}`);
  for (const x of r.outside) console.log(`  · ${say(D, 'control.round.outside', { title: x.title, hop: x.hopName })}`);
  if (r.plan) console.log(`  ${say(D, 'control.round.plan', { digest: r.plan.digest.slice(0, 12), n: r.plan.resources.length })}: ${r.plan.resources.join(', ')}`);
  const fill = { digest: r.plan?.digest.slice(0, 12) ?? '', from: r.spend, to: r.spendAfter ?? '', most: k.budget?.text ?? '', every: k.every };
  console.log(`  ${r.state === 'applied' && r.overBudget ? say(D, 'control.say.applied.budget', fill) : r.state === 'applied' ? say(D, `control.say.applied.${r.by}`, fill) : r.state === 'waiting' && r.overBudget ? say(D, 'control.say.waiting.budget', fill) : say(D, `control.say.${r.state}`, fill)}`);
  console.log(`  ${r.cost.text}\n`);
}
console.log(say(D, `control.outcome.${k.outcome}`, { n: k.rounds.length }));
if (k.next !== null) console.log(`node designs/gcp-latency/scripts/run-controller.mjs ${id} --mode ${k.mode} --approved ${k.next}`);
process.exit(k.outcome === 'stuck' ? 1 : 0);
