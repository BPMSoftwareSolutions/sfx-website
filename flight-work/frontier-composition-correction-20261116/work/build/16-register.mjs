// Build step 7b: architecture/composition-economy registered (manifest sources and observed, the boundary), and the
// compose crawl measuring every stored composition, kept revision and prepared promotion request against it; the
// registers' words for the composition contracts restated by reference.
//   node flight-work/frontier-composition-correction-20261116/work/build/16-register.mjs
import fs from 'node:fs';

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => { fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); console.log('wrote', f); };
const ID = 'https://www.sidefx.io/contracts/architecture/composition-economy/v1.json';
const MODULE = 'scripts/contracts/sources/composition-economy.mjs';

{
  const m = read('contracts/manifest.json');
  const at = m.sources.findIndex((e) => e.schema.includes('/architecture/sfx-api-boundary/') && e.export === 'permittedSurface');
  if (at < 0) throw new Error('sfx-api-boundary source');
  m.sources.splice(at + 1, 0,
    { schema: ID, module: MODULE, export: 'permittedEconomy', description: 'What the stored composition, its kept revision and the promotion request may carry, read from their own contracts with every reference followed: only the members the architecture names, every object closed, every list and string bounded (docs/composition-by-reference.md CE1 to CE3).' },
    { schema: ID, module: MODULE, export: 'shippedEconomy', description: 'Every committed composition case, in bytes: a case keeps only the members its check reads (CE2).' });
  const ob = m.observed.findIndex((e) => e.schema.includes('/architecture/sfx-api-boundary/'));
  m.observed.splice(ob + 1, 0, { schema: ID, description: 'Every composition, kept revision and promotion request the Capability Composer crawl stores or prepares, in bytes (test/helpers/workbench-compose.js): ordinary use stays within the bound (CE3, CE4).' });
  const say = (schema, description) => { for (const k of ['sources', 'observed', 'validators']) for (const e of m[k]) if (e.schema.includes(schema)) e.description = description; };
  say('/workbench/composition-promotion-case/', 'Composition cases (a run’s events reduced to the members deriving and the Orchestration tab read, the call derived from, the capability it binds and the providers’ declared contracts) driven by the Capability Composer crawl and the compose orchestration observation.');
  say('/observed/composition-promotion/', 'Every composition case the Capability Composer crawl promotes by reference (test/helpers/workbench-compose-promotion.js)');
  say('/observed/compose-orchestration/', 'Every composition case of test/fixtures/composition-promotion-cases, through the foundation’s Ring 0 (the run’s calls, the derivation by reference, the DSL, the read migration and the trees placed, each measured independently: test/helpers/compose-orchestration.js) and through its screens (the compose crawl’s rendered pages and forms: test/helpers/workbench-compose-promotion.js)');
  for (const e of m.observed) if (e.schema.includes('/workbench/input/compose-derive/')) e.description = 'Every derive post the Orchestration tab’s rendered derive sheet makes during the Capability Composer’s crawl (test/helpers/workbench-compose-promotion.js)';
  for (const e of m.observed) if (e.schema.includes('/workbench/input/compose-promote/')) e.description = 'Every promotion post the Capability Composer’s rendered review form makes during its crawl (test/helpers/workbench-compose-promotion.js)';
  for (const e of m.observed) if (e.schema.includes('/workbench/compose/promotion-request/')) e.description = 'Every promotion request the Capability Composer’s crawl prepares from a saved composition: the declared change carrying its DSL text (test/helpers/workbench-compose.js)';
  for (const e of m.validators) if (e.schema.includes('/workbench/compose/promotion-request/')) e.description = 'Every promotion request the Capability Composer prepares (the declared change carrying the composition’s DSL text) is validated before its invocation is prepared and proposed (src/server/workbench/compose-promotion.js)';
  write('contracts/manifest.json', m);
}
{
  const b = read('contracts/boundaries.json');
  const at = b.boundaries.findIndex((x) => x.id === 'sfx-api-foundation');
  b.boundaries.splice(at + 1, 0, {
    id: 'composition-economy',
    from: 'server',
    to: 'storage',
    carries: 'Compositions by reference: what a stored composition, its kept revision and a promotion request may carry (no declaration, no run’s evidence; closed and bounded), what ordinary use stores, and the composition cases committed, each in bytes (docs/composition-by-reference.md).',
    contracts: [{ schema: ID, enforcedBy: ['manifest-source', 'observed'] }],
  });
  write('contracts/boundaries.json', b);
}
{
  const f = 'test/helpers/workbench-compose.js';
  let s = fs.readFileSync(f, 'utf8');
  const once = (a, c) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 100)}`); s = s.replace(a, () => c); };
  once(`import { driveComposition } from './workbench-compose-promotion.js';`, `import { driveComposition } from './workbench-compose-promotion.js';
import { storedEconomy } from '../../scripts/contracts/sources/composition-economy.mjs';`);
  once(`  [...requests.values()].forEach((r, i) => add('workbench/compose/promotion-request.schema.json', \`workbench compose: promotion request \${i + 1} (\${r.payload.source.length} characters)\`, r));`, `  [...requests.values()].forEach((r, i) => add('workbench/compose/promotion-request.schema.json', \`workbench compose: promotion request \${i + 1} (\${r.payload.source.length} characters)\`, r));
  // Composition economy (architecture/composition-economy, exercised): every composition, kept revision and promotion
  // request this crawl stored or prepared, in bytes.
  [...requests.values()].forEach((r, i) => add('architecture/composition-economy.schema.json', \`workbench compose: promotion request \${i + 1}, in bytes\`, storedEconomy('promotion-request', r)));
  [...kept.compositions.values()].forEach((doc, i) => add('architecture/composition-economy.schema.json', \`workbench compose: stored composition \${i + 1} (\${doc.compositionId} r\${doc.candidate.revision}), in bytes\`, storedEconomy('composition', doc)));
  [...kept['composition-revisions'].values()].forEach((doc, i) => add('architecture/composition-economy.schema.json', \`workbench compose: kept revision \${i + 1} (\${doc.id}), in bytes\`, storedEconomy('composition-revision', doc)));`);
  fs.writeFileSync(f, s);
  console.log('wrote', f);
}
