// @ts-check
/**
 * Writes the canonical feature spec of every circuit the design keeps (data/circuits) as data/features/<id>.feature, from what the estate keeps
 * of it and nothing else: its words (who asks, what it does, what it promises), its estate scenario's Given, When and Then and its event's
 * responsibility where capability maintenance captured them (designs/capability-maintenance/data/estate), its input fields, its outcomes,
 * and the providers its steps call (a capability with a spec of its own, a statement, a platform). What the estate doesn't say stays unsaid,
 * and js/feature.js featureFindingsOf raises it (an outcome with no words, a provider not said what it's asked for). A spec already written
 * by a person (one a scene authors from) is left as it is.
 *
 *   node designs/circuit-maintenance/scripts/features-read.mjs           every circuit without a spec
 *   node designs/circuit-maintenance/scripts/features-read.mjs --check   exit 1 when a written spec differs from what the estate says now
 */
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN, ROOT } from './bundle.mjs';
import { gherkinOf } from '../js/feature.js';

const OUT = path.join(DESIGN, 'data/features'), ESTATE = path.join(ROOT, 'designs/capability-maintenance/data/estate');
const AUTHORED = ['assess-capital-intensity'];
const circuits = fs.readdirSync(path.join(DESIGN, 'data/circuits')).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/circuits', f), 'utf8')));
const ids = new Set(circuits.map((c) => c.id));

/** The spec the estate's own data gives a circuit. @param {any} c */
export function specOfCircuit(c) {
  const e = fs.existsSync(path.join(ESTATE, c.id + '.json')) ? JSON.parse(fs.readFileSync(path.join(ESTATE, c.id + '.json'), 'utf8')) : null;
  const w = c.words ?? {}, steps = e?.scenario?.steps ?? [], said = (/** @type {string} */ k) => steps.filter((/** @type {any} */ s) => s.keyword === k).map((/** @type {any} */ s) => s.text);
  const ops = (c.operations ?? []).filter((/** @type {any} */ o) => !o.for);
  return {
    id: c.id,
    title: c.name ?? c.id,
    story: { as: w.actor ?? 'caller', want: w.intent ?? c.name ?? c.id, soThat: w.promise ?? w.outcome ?? w.intent ?? c.name ?? c.id },
    ...(w.outcome ? { purpose: w.outcome } : {}),
    input: { contract: c.given?.contract ?? c.id + '-request.v1', fields: (c.given?.fields ?? []).map((/** @type {any} */ f) => ({ name: f.name, ...(f.type ? { type: f.type } : {}), ...(f.schema ? { schema: f.schema } : {}), ...(f.schema?.description ? { says: f.schema.description } : {}) })) },
    event: { id: c.id + '-requested', responsibility: e?.scenario?.event?.responsibility ?? said('When')[0] ?? w.intent ?? c.name ?? c.id },
    outcomes: (c.then?.variants ?? []).map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification ?? null })),
    ...(c.then?.contract ? { outcomeContract: c.then.contract } : {}),
    providers: ops.filter((/** @type {any} */ o) => o.calls || o.kind === 'statement' || o.provider).map((/** @type {any} */ o) => (o.calls
      ? { id: o.calls, step: o.name, kind: 'capability', spec: ids.has(o.calls) ? o.calls : null }
      : { id: o.provider, step: o.name, kind: o.kind === 'statement' ? 'statement' : 'platform' })),
    scenarios: steps.length ? [{ id: e.scenario.id, title: e.scenario.name ?? c.name ?? c.id, given: said('Given'), when: said('When'), then: said('Then') }] : [],
    levels: [],
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(DESIGN, 'scripts/features-read.mjs')) {
  const check = process.argv.includes('--check');
  let differs = 0;
  for (const c of circuits) {
    if (AUTHORED.includes(c.id)) continue;
    const file = path.join(OUT, c.id + '.feature'), text = gherkinOf(specOfCircuit(c));
    if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { differs += 1; console.log(`${c.id}: its spec is not what the estate says now`); } }
    else fs.writeFileSync(file, text);
  }
  console.log(check ? (differs ? `${differs} spec(s) differ` : 'every spec is what the estate says') : `${circuits.length - AUTHORED.length} specs written to data/features`);
  process.exit(differs ? 1 : 0);
}
