// Edits the composer copy and its content schema (v5 -> v6), keeping the files' own formatting.
const fs = require('fs');
const path = require('path');
const ROOT = 'c:/lab/repos/sfx-website';
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const write = (f, v) => fs.writeFileSync(path.join(ROOT, f), JSON.stringify(v, null, 2) + '\n');

/** Insert entries after a key, keeping order. */
function insertAfter(obj, after, entries) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = v;
    if (k === after) for (const [nk, nv] of Object.entries(entries)) out[nk] = nv;
  }
  return out;
}

const copyFile = 'src/content/workbench-compose.json';
const copy = read(copyFile);
const P = copy.promotion;
P.importWaiting = 'The declaration read hasn’t finished yet. Once it completes, apply it to place the capability on the canvas.';
copy.promotion = insertAfter(P, 'importWaiting', {
  importReady: 'Approve the declaration read in the OV3 panel; nothing runs until you do. Once it completes, apply it to place the capability on the canvas.',
  importDone: 'The declaration read completed. Apply it to place the capability on the canvas.',
  importEnded: 'This declaration read can’t be applied. Import the capability again to propose a new read.',
  importFollow: 'Show the read in OV3',
  importAgain: 'Import again',
  importGone: 'No longer in the conversation',
});
const D = copy.scenario.derivation;
copy.scenario.derivation = {
  pending: 'Deriving from run {run}',
  ready: 'Approve the declaration read in the OV3 panel; nothing runs until you do. Once it completes, apply the derivation to fill the canvas.',
  waiting: 'The declaration read hasn’t finished yet. Once it completes, apply the derivation to fill the canvas.',
  done: 'The declaration read completed. Apply the derivation to place its capabilities and scenario on the canvas.',
  apply: D.apply,
  ended: 'This declaration read can’t be applied. Derive again from the run’s call to propose a new read.',
  again: 'Derive again',
};
write(copyFile, copy);

const schemaFile = 'contracts/content/workbench-compose.schema.json';
const s = read(schemaFile);
if (s.$id !== 'https://www.sidefx.io/contracts/content/workbench-compose/v5.json') throw new Error('unexpected $id ' + s.$id);
s.$id = 'https://www.sidefx.io/contracts/content/workbench-compose/v6.json';
s.$comment += ' v6: a pending declaration read, step by step (promotion importReady, importDone, importEnded, importFollow, importAgain, importGone; scenario.derivation ready, done, ended, again): the read is a turn of the composition’s own conversation, approved in its OV3 panel.';
const ps = s.properties.promotion;
const str = () => ({ type: 'string', minLength: 1, maxLength: 600 });
const added = ['importReady', 'importDone', 'importEnded', 'importFollow', 'importAgain', 'importGone'];
ps.properties = insertAfter(ps.properties, 'importWaiting', Object.fromEntries(added.map((k) => [k, str()])));
const at = ps.required.indexOf('importWaiting');
ps.required.splice(at + 1, 0, ...added);
const ds = s.properties.scenario.properties.derivation;
const text = () => ({ $ref: '#/$defs/text' });
ds.required = ['pending', 'ready', 'waiting', 'done', 'apply', 'ended', 'again'];
ds.properties = Object.fromEntries(ds.required.map((k) => [k, ds.properties[k] ?? text()]));
// The example is the copy itself, as before.
s.examples = [copy];
write(schemaFile, s);

for (const f of ['contracts/manifest.json', 'contracts/boundaries.json']) {
  const p = path.join(ROOT, f);
  const t = fs.readFileSync(p, 'utf8');
  const n = t.split('https://www.sidefx.io/contracts/content/workbench-compose/v5.json').length - 1;
  if (n !== 1) throw new Error(`${f}: ${n} references`);
  fs.writeFileSync(p, t.replace('https://www.sidefx.io/contracts/content/workbench-compose/v5.json', 'https://www.sidefx.io/contracts/content/workbench-compose/v6.json'));
}
console.log('ok');
