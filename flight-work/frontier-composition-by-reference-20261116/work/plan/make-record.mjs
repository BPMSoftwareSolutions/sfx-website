// Working file of this flight: record.mjs is F1b's (flight-work/frontier-compose-orchestration-f1b-20261116/work/plan/
// record.mjs) under this flight's name, with this flight's review document: its title, what it lands and what was done
// before the plan was recorded.
//   node flight-work/frontier-composition-by-reference-20261116/work/plan/make-record.mjs
import fs from 'node:fs';

let s = fs.readFileSync('flight-work/frontier-compose-orchestration-f1b-20261116/work/plan/record.mjs', 'utf8');
const once = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 90)}`); s = s.replace(a, () => b); };
s = s.replaceAll('frontier-compose-orchestration-f1b-20261116', 'frontier-composition-by-reference-20261116');
once('const doc = `# F1b: deriving and importing in the composer — review', 'const doc = `# Composition is by reference: the violation recorded and the policy set — review');
once("const runs = ['94573e62-be18-41c2-e323-8a39bb79d7a6', 'be00f30a-389b-778e-3011-279cc8811b72'];\n", '');
const from = s.indexOf('## What you will see when it lands');
const to = s.indexOf('## Objective', from);
if (from < 0 || to < 0) throw new Error('what you will see');
s = s.slice(0, from) + [
  '## What it lands',
  '',
  'Documents, contract annotations and module header comments. No behavior of the site changes, no contract version moves, and no check is added, removed or weakened. The correction of the violation is not part of this flight.',
  '',
  '- **The decision:** `docs/composition-by-reference.md`. Your definition of composition in your words, the violation in the order it entered with its measured cost, rules CE1 to CE8, the enforcement contract as specified (not built), what is in production and what is held, and the five conditions that close it.',
  '- **The model:** `docs/architecture.md`. A note at the top, a Ring 0 rule in section 3, two classification rows, and in 7.6 the new examples of a violation and the statement that an approved plan does not decide a departure it did not name as one.',
  '- **The rules agents read:** `AGENTS.md` (a Read first entry and rule 13) and `README.md` (architecture rule 10).',
  '- **The audit:** `docs/consumer-stability-audit.md`, finding F09.',
  '- **The plans and the design that built the copying path:** a banner on `docs/compose-orchestration-plan.md`, on the import and promotion section of `docs/capability-composer-plan.md`, and on `designs/compose-orchestration/index.html`; a note at the top of `docs/testing.md` that the composition observations hold the copying path to its own behavior.',
  '- **Where the violation lives:** the annotations of `compose/promotion-defs`, `compose/promotion-request` and `compose/run-capture`, and the headers of `compose-promotion.js`, `compose-derive.js`, `composition-run-capture.js` and `composition-derive.js`, each saying what it is and not to extend it.',
  '',
  '## Before this plan was recorded',
  '',
  'The record was written at the owner’s request before this plan existed: local work only, and no estate call. It is the pinned commit; this plan lands it. The push also carries, in history only, the producer fix that was built earlier the same day and held (`3d09cb9`, its plan `5f355d7`) and the revert that takes both out of the tree (`7ccf5c5`). Flight `frontier-derive-producer-20261116`, revision 1, stays recorded in the estate, unapproved.',
  '',
  '',
]
  // Prose lines carry code ticks, escaped for the template literal they land in.
  .map((l) => l.replaceAll('`', '\\`'))
  .join('\n') + s.slice(to);
fs.writeFileSync('flight-work/frontier-composition-by-reference-20261116/work/plan/record.mjs', s);
console.log('record.mjs written');
