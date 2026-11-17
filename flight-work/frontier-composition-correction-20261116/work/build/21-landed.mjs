// Landing record: the correction is in production (d163d77, CI/CD run 44003931880; /healthz build d163d77ee6d0).
//   node flight-work/frontier-composition-correction-20261116/work/build/21-landed.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };
const LANDED = 'in production since 2026-11-16 (`main` at `d163d77`, pushed on the owner’s word, CI/CD run `44003931880`; `/healthz` answered build `d163d77ee6d0`)';

edit('docs/composition-by-reference.md', (s) => {
  s = once(s, '- **The correction is built and verified, not yet in production** (flight `frontier-composition-correction-20261116`, [the correction plan](composition-correction-plan.md)). Production (`main` at `adad636` and earlier) still imports whole declarations, promotes by cloning, captures whole runs and reads the root’s declaration for a whole-run composition. Until the correction is deployed, a promotion proposed from a whole-run composition must not be approved. Once it is deployed, a composition stored in the copying shape', `- **The correction is ${LANDED}** (flight \`frontier-composition-correction-20261116\`, [the correction plan](composition-correction-plan.md)). Production no longer imports, clones, copies a segment or captures a run. A composition stored in the copying shape`);
  s = once(s, 'Condition 1 closes in production, after the push:', 'Condition 1 closes in production, now that the correction is deployed:');
  return s;
});
edit('docs/composition-correction-plan.md', (s) => once(s, 'Not yet pushed: the push is the owner’s word.', `Landed: ${LANDED}.`));
edit('docs/consumer-stability-audit.md', (s) => once(s, '**Status, 2026-11-16: corrected, not yet in production**', `**Status, 2026-11-16: corrected, ${LANDED}**`));
edit('flight-work/frontier-composition-correction-20261116/work/BUILD.md', (s) => once(s, `## What remains after the build

- The push, on the owner's word. CI runs every gate and deploys.
- In production:`, `## Landed

${LANDED.charAt(0).toUpperCase()}${LANDED.slice(1)}.

## What remains

- In production:`));
