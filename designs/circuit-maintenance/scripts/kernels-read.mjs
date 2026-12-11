// @ts-check
/**
 * Lays out what the circuit engine draws for providers that run in a language kernel: each provider's profile (the language its kernel
 * reads, the entry fields that kernel's schema asks for, the code's digest, the host overlay that binds it, and the example it ran on with
 * the answer the code itself returned), the circuit of each provider capability that wraps its code, and the simulated trial the caller's
 * run answers its steps from. Everything is read where the coding agent design keeps it (data/programs, data/code-runs.json), never
 * invented: the kernels' words, runtimes and marks are data/kernels.json `kernels` (kept by hand under its contract).
 *
 *   node designs/circuit-maintenance/scripts/kernels-read.mjs            write data/kernels.json `profiles`, data/circuits/<provider>.json, data/trials/review-customer-account.json
 *   node designs/circuit-maintenance/scripts/kernels-read.mjs --check    write nothing; exit 1 when a kept document differs from what the reads give
 */
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN, ROOT } from './circuit-of.mjs';
import { circuitDocOfSej } from '../js/from-sej.js';
import { canonical, sha256 } from '../js/declaration.js';

const check = process.argv.includes('--check');
const CODING = 'designs/coding-agent/data';
const read = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const runs = read(`${CODING}/code-runs.json`);
const digestOf = (/** @type {any} */ v) => { const h = sha256(canonical(v)); return h.startsWith('sha256:') ? h : `sha256:${h}`; };
const P = (/** @type {string} */ p) => ({ op: 'path', path: p });
/** The entry each program's kernel resolves, as the code declares it (file, namespace, class, method). */
const ENTRY = {
  'triage-ticket': { kernel: 'node', entry: { module: 'triage-ticket.mjs', export: 'triageTicket' } },
  'invoice-late-fee': { kernel: 'csharp', entry: { type: 'Billing.Fees.LateFees', method: 'AssessAsync', assembly: 'InvoiceLateFee' } },
  'stock-reorder': { kernel: 'java', entry: { type: 'com.example.warehouse.StockReorder', method: 'advise' } },
  'earnings-quality': { kernel: 'python', entry: { module: 'earnings_quality', export: 'earnings_quality' } },
};
/** The example each program ran on in the story. */
const EXAMPLE = { 'triage-ticket': 'billing', 'invoice-late-fee': 'contoso', 'stock-reorder': 'espresso', 'earnings-quality': 'mcd' };
const norm = (/** @type {any} */ s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

const kept = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/kernels.json'), 'utf8'));
/** @type {Record<string, any>} */
const profiles = {};
/** @type {Record<string, string>} */
const out = {};
/** @type {Record<string, any>} */
const answers = {};
for (const [id, e] of Object.entries(ENTRY)) {
  const prog = read(`${CODING}/programs/${id}.json`), run = runs.programs[id], ex = prog.examples.find((/** @type {any} */ x) => x.id === EXAMPLE[/** @type {keyof typeof EXAMPLE} */ (id)]);
  const returned = run.observed[ex.id].returned;
  const core = { kernel: e.kernel, entry: e.entry, digest: run.digest };
  const file = `designs/coding-agent/${run.file}`;
  profiles[id] = {
    kernel: e.kernel, source: id, file, runtime: run.runtime, entry: e.entry, digest: run.digest,
    host: { mechanicId: 'generic-capability-invocation.v1', providerProfileId: `${id}.${e.kernel}.v1`, providerProfileDigest: digestOf(core), implementationRef: `${file}#${e.entry.export ?? `${e.entry.type}.${e.entry.method}`}` },
    example: ex.id, given: ex.given, answer: returned,
  };
  answers[id] = returned;
  // The circuit that wraps the code: its call and its work, written as the program's own expressions.
  const scenario = prog.specification.scenarios[0], sej = prog.revisions.at(-1).sej;
  const steps = [];
  for (const call of prog.calls) {
    const req = Object.keys(sej).find((k) => k.endsWith('-request'));
    const uses = scenario.event.steps.find((/** @type {any} */ s) => s.name === call.step)?.uses ?? scenario.given.fields.map((/** @type {any} */ f) => f.name);
    steps.push({ name: call.step, provider: call.capability, expression: req ? sej[req] : { op: 'object', fields: Object.fromEntries(uses.map((/** @type {string} */ u) => [u, P(u)])) } });
  }
  const work = Object.keys(sej).filter((k) => !k.endsWith('-request'));
  for (const k of work) steps.push({ name: k, provider: null, expression: sej[k] });
  const last = work.at(-1);
  const outcomes = [];
  for (const o of scenario.then.outcomes) {
    const member = Object.entries(returned).find(([, v]) => typeof v === 'string' && norm(v) === norm(o.id))?.[0] ?? Object.entries(Object.values(run.observed).map((/** @type {any} */ x) => x.returned ?? {}).reduce((a, b) => ({ ...a, ...Object.fromEntries(Object.entries(b).filter(([, v]) => typeof v === 'string' && norm(v) === norm(o.id))) }), {}))[0]?.[0];
    if (member) outcomes.push({ id: o.id, classification: o.classification, when: { op: 'equals', left: P(`${last}.${member}`), right: { op: 'literal', value: Object.values(run.observed).map((/** @type {any} */ x) => x.returned ?? {}).flatMap((x) => Object.values(x)).find((v) => typeof v === 'string' && norm(v) === norm(o.id)) } } });
  }
  const doc = circuitDocOfSej({ id, intent: scenario.intent, given: scenario.given.fields.map((/** @type {any} */ f) => ({ name: f.name, type: ['string', 'integer', 'number', 'boolean', 'enum'].includes(f.type) ? f.type : 'string' })), steps, outcomes }, { file: `${CODING}/programs/${id}.json` });
  out[`data/circuits/${id}.json`] = `${JSON.stringify(doc, null, 1)}\n`;
}

// The simulated trial of the caller: each call step answers what the code itself returned.
const trial = {
  $schema: '../../contracts/trial.draft.schema.json', id: 'review-customer-account', simulated: true, capability: 'review-customer-account',
  about: 'A trial run of the weekly customer account review a person authors here, simulated: each step that calls a provider answers what that provider\'s code itself returned on its example (data/kernels.json profiles, read from the coding agent design\'s code-runs.json). The step that selects the outcome is worked out by the circuit\'s own expressions.',
  runs: [{
    given: { subject: 'Charged twice for March', body: 'Two identical charges on the 3rd.', invoiceId: 'in_3QvB8nTx2LkP', sku: 'CAF-10442', ticker: 'MCD' },
    answers: { triage: answers['triage-ticket'], 'late-fee': answers['invoice-late-fee'], reorder: answers['stock-reorder'], credit: answers['earnings-quality'] },
  }],
};
out['data/trials/review-customer-account.json'] = `${JSON.stringify(trial, null, 1)}\n`;
kept.profiles = profiles;
out['data/kernels.json'] = `${JSON.stringify(kept, null, 1)}\n`;

let differs = 0;
for (const [rel, body] of Object.entries(out)) {
  const file = path.join(DESIGN, rel), was = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (check) { if (was !== body) { differs += 1; console.log(`differs: ${rel}`); } continue; }
  if (was !== body) fs.writeFileSync(file, body);
}
if (check) { console.log(differs ? `${differs} documents differ from the reads` : `all ${Object.keys(out).length} documents are as the reads give them`); process.exit(differs ? 1 : 0); }
console.log(`wrote ${Object.keys(out).length} documents`);
