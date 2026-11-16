// Flight frontier-compose-orchestration-f1-20261115, authoring the foundation: the derived composition example
// (build-example.mjs, its source abridged) put in place of the whole one in workbench/composition v5 and
// workbench/composition-revision v3, each contract's $comment saying what the example is. Run from the repository root.
import fs from 'node:fs';

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`);
const derived = read(new URL('derived-composition.json', import.meta.url));
const NOTE = " The derived example (the one with a scenario) is src/lib/composition-derive.js's derivation of run 94573e62's call 150 (OV3's act, generate-executive-financial-report r4952561, 2026-11-12): its 18 operations in graph order, its 6 calls claimed with the cards the catalogue baseline of 2026-11-11 pins (definition digests) at the revisions and contracts read on 2026-11-15; the source's document is abridged to its identity and its scenario's operations (documentDigest is the estate's for the whole document; the candidate's digest is Ring 0's over what is kept); the composition's id, title, conversation, times and the import read's run are samples.";
{
  const f = 'contracts/workbench/composition.schema.json';
  const s = read(f);
  const at = s.examples.findIndex((e) => e.candidate.scenario);
  s.examples[at] = derived;
  if (!s.$comment.includes(NOTE)) s.$comment += NOTE;
  write(f, s);
}
{
  const f = 'contracts/workbench/composition-revision.schema.json';
  const s = read(f);
  const at = s.examples.findIndex((e) => e.candidate.scenario);
  s.examples[at] = { ...s.examples[at], id: `${derived.id}.${derived.candidate.revision}`, at: derived.updatedAt, candidate: derived.candidate };
  if (!s.$comment.includes(NOTE)) s.$comment += NOTE;
  write(f, s);
}
console.log(derived.candidate.digest);
