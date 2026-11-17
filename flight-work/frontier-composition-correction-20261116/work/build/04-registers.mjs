// Build step 2b: the registers without the removed contracts.
//   node flight-work/frontier-composition-correction-20261116/work/build/04-registers.mjs
import fs from 'node:fs';

const GONE = /\/contracts\/workbench\/(compose\/(promotion-result|imported-declaration|run-capture)|input\/(compose-import|compose-import-apply|compose-derive-apply|compose-segment-remove))\/v\d+\.json$/;
let removed = 0;
const strip = (v) => {
  if (Array.isArray(v)) {
    for (let i = v.length - 1; i >= 0; i -= 1) {
      const e = v[i];
      if (e && typeof e === 'object' && typeof e.schema === 'string' && GONE.test(e.schema)) { v.splice(i, 1); removed += 1; } else strip(e);
    }
  } else if (v && typeof v === 'object') Object.values(v).forEach(strip);
};
for (const f of ['contracts/manifest.json', 'contracts/boundaries.json']) {
  const text = fs.readFileSync(f, 'utf8');
  const doc = JSON.parse(text);
  if (`${JSON.stringify(doc, null, 2)}\n` !== text) throw new Error(`${f} does not round-trip`);
  const before = removed;
  strip(doc);
  fs.writeFileSync(f, `${JSON.stringify(doc, null, 2)}\n`);
  console.log(f, 'removed', removed - before);
}
