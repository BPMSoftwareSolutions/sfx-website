// Build step 9a: what the suite found. The composition-economy boundary's words within the register's 240 characters;
// the composer copy contract's own example is the copy as it now stands; a case's call is the cursor or root.
//   node flight-work/frontier-composition-correction-20261116/work/build/20-suite-fixes.mjs
import fs from 'node:fs';

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => { fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); console.log('wrote', f); };

{
  const f = 'contracts/boundaries.json';
  const b = read(f);
  const x = b.boundaries.find((y) => y.id === 'composition-economy');
  x.carries = 'Compositions by reference: what a stored composition, its kept revision and a promotion request may carry (closed, bounded, no declaration or run evidence), what ordinary use stores, and the cases committed, in bytes.';
  if (x.carries.length > 240) throw new Error(`carries ${x.carries.length}`);
  write(f, b);
}
{
  const f = 'contracts/content/workbench-compose.schema.json';
  const s = read(f);
  s.examples = [read('src/content/workbench-compose.json')];
  write(f, s);
}
{
  const f = 'contracts/workbench/composition-promotion-case.schema.json';
  const s = read(f);
  const ODEFS = 'https://www.sidefx.io/contracts/workbench/compose/orchestration-defs/v4.json';
  s.properties.derive.properties.call = { anyOf: [{ const: 'root' }, { $ref: `${ODEFS}#/$defs/cursor` }], $comment: 'The whole run (root), or the cursor of the call derived from.' };
  write(f, s);
}
