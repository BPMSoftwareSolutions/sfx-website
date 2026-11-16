// Working file of this flight: record.mjs is F1b's (flight-work/frontier-compose-orchestration-f1b-20261116/work/plan/
// record.mjs) under this flight's name, with this flight's review document: its title, what it lands and what was done
// before the plan was recorded.
//   node flight-work/frontier-derive-producer-20261116/work/plan/make-record.mjs
import fs from 'node:fs';

let s = fs.readFileSync('flight-work/frontier-compose-orchestration-f1b-20261116/work/plan/record.mjs', 'utf8');
const once = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 90)}`); s = s.replace(a, () => b); };
s = s.replaceAll('frontier-compose-orchestration-f1b-20261116', 'frontier-derive-producer-20261116');
once('const doc = `# F1b: deriving and importing in the composer — review', 'const doc = `# Whole-run compositions derive and promote what produced the outcome — review');
once("const runs = ['94573e62-be18-41c2-e323-8a39bb79d7a6', 'be00f30a-389b-778e-3011-279cc8811b72'];", "const runs = ['34193871-4572-f179-b63c-a192a3714ebc'];");
const from = s.indexOf('- **Derive from a call card** on either MSFT pursuit');
const to = s.indexOf('## Objective', from);
if (from < 0 || to < 0) throw new Error('what you will see');
s = s.slice(0, from) + [
  '- **Derive a composition** on the run’s Orchestration tab takes the whole run:',
  "${runs.map((r) => `  - ${SITE}/admin/workbench/network/runs/${r}?tab=orchestration`).join('\\n')}",
  '  Its sheet says what it starts from: what `act` called, `generate-executive-financial-report`, which is what produced this run’s outcome. It no longer reads the router, `request-capability-from-objective-v3`.',
  '- **The new composition** opens with the band “Deriving from run …”, the declaration read waiting for your approval in its OV3 panel, and the whole captured run (55 executions) below it.',
  '- **Approve the read**, then **Apply the derivation**. The canvas shows that capability’s 18 operations in order with its 6 claimed calls and their cards; the captured run stays below them.',
  '- **Review** says what stands before the promotion at every stage (a read to approve, a read to apply), with the button for it, instead of leaving the promotion form out. Once the derivation is applied it shows **Propose promotion**, and what it promotes is `generate-executive-financial-report`.',
  '- **Compositions made today before this change** keep what they hold. A whole run kept without a declaration (such as `m0mltqnw97dlf`) shows **Propose the declaration read** on its page and on Review. One whose pending read is still the router’s (such as `mttr9zfc4lgdu`): cancel that read in its OV3 panel and the band offers **Derive again**, or delete the draft and derive again from the run. A draft that already applied the router’s declaration would promote the router: delete it.',
  '',
  '## Before this plan was recorded',
  '',
  'The review of commits `89f2faf`, `a73e89c` and `10ba872`, this change and its checks were done at the owner’s request before this plan existed: local work only, and no estate call but a check of the CLI session. The change is the pinned commit; this plan lands it. Its checks before the commit: generation, the type check, the contract version gate against `cd678fd`, and the full suite (713 of 713). The review read 4,904 documents written by the pre-change code back through the current storage boundary in a scratch copy outside `flight-work` (none unreadable); that copy is not part of this flight’s folder.',
  '',
  '',
]
  // Prose lines carry code ticks, escaped for the template literal they land in; the runs line is an expression of it.
  .map((l) => (l.startsWith('${runs.map(') ? l : l.replaceAll('`', '\\`')))
  .join('\n') + s.slice(to);
fs.writeFileSync('flight-work/frontier-derive-producer-20261116/work/plan/record.mjs', s);
console.log('record.mjs written');
