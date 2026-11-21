// Usage: node designs/business-world/scripts/check-proposed-diagrams.mjs
// Runs the server's module checks (src/lib/learning-modules.js moduleProblems, with the studio's own diagram contract, steps and lint)
// on reliability-performance R01 with the proposed diagrams in designs/business-world/data/diagrams/ standing in for the shipped ones
// (any diagram not proposed there is the shipped one). Prints each problem and exits 1, or prints ok. Reads files only.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import Ajv from 'ajv/dist/2020.js';
import { lintDiagram } from '../../../src/lib/learning-diagram.js';
import { moduleProblems } from '../../../src/lib/learning-modules.js';

const root = resolve(import.meta.dirname, '../../..');
const json = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const bare = ({ $schema: _s, ...rest }) => rest;
const ajv = new Ajv({ allErrors: true, strict: false });
for (const f of readdirSync(join(root, 'contracts/generated')).filter((x) => x.endsWith('.json'))) {
  const s = json(`contracts/generated/${f}`);
  if (s.$id && !ajv.getSchema(s.$id)) ajv.addSchema(s);
}
const contract = ajv.compile(json('contracts/content/workbench-learning-diagram.schema.json'));
const kit = { theme: bare(json('src/policy/learning-diagram-theme.json')), metrics: bare(json('src/policy/learning-diagram-metrics.json')) };
const copy = json('src/content/workbench-learning.json');
const M = json('src/content/workbench-learning-modules/reliability-performance-r01.json');
const problems = [];
const read = new Map();
const diagram = (id) => {
  if (!read.has(id)) {
    const proposed = `designs/business-world/data/diagrams/${id}.json`;
    const file = existsSync(join(root, proposed)) ? proposed : `src/content/workbench-learning-diagrams/${id}.json`;
    const spec = json(file);
    // the proposed file points at the editor bundle from its own folder; the contract pins the shipped path, so check it as shipped
    if (!contract({ ...spec, $schema: json("contracts/content/workbench-learning-diagram.schema.json").properties.$schema.const })) problems.push(`${file}: ${ajv.errorsText(contract.errors)}`);
    for (const f of spec.flows ?? []) if (f.steps && f.steps.flat().join() !== f.edges.join()) problems.push(`${file}: flow ${f.id}'s steps are not its edges in order`);
    for (const i of lintDiagram(bare(spec), kit)) problems.push(`${file}: ${i}`);
    read.set(id, spec);
  }
  return read.get(id);
};
problems.push(...moduleProblems(M, {
  catalog: json('src/content/workbench-learning-catalog.json'),
  stages: copy.standard.sequence.map((s) => s.id),
  references: new Set(json('src/content/workbench-learning-references.json').references.map((r) => r.id)),
  labIds: new Set(readdirSync(join(root, 'src/content/workbench-learning-labs')).map((f) => f.replace(/\.json$/, ''))),
  diagram,
}));
for (const p of problems) console.log(p);
console.log(problems.length ? `${problems.length} problem(s)` : 'ok: the module and its proposed diagrams agree');
process.exitCode = problems.length ? 1 : 0;
