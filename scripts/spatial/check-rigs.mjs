// @ts-check
/**
 * A rig author's check, in seconds: every Spatial object's rig held to the rules every rig keeps (test/helpers/rigs.js), the rules the
 * data tests prove. Every mechanic and every diagram component moves (the owner, 2026-11-20: “every mechanic and diagram component is to
 * have a movement defined. No limitations are to be imposed on this.”).
 *
 *   node scripts/spatial/check-rigs.mjs estate [family]       the composer's mechanics (src/content/workbench-estate-kinds), or one family
 *   node scripts/spatial/check-rigs.mjs learning [family]     the Learning Studio's objects (src/content/workbench-learning-objects.json)
 *   node scripts/spatial/check-rigs.mjs draft <file.json>     a draft of Learning types' rigs, { "<type id>": { "parts": [...], "rig": {...} } }:
 *                                                             the objects with the draft in place must hold to content/workbench-learning-objects,
 *                                                             each drafted rig to the rules, and each type look at rest exactly as it does now
 *                                                             (every part it has kept once, fixed or carried by a joint, unchanged)
 *
 * Prints every problem and exits 1 when there is one; prints what it checked and exits 0 when there is none; exits 2 on a usage error.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rigProblems } from '../../test/helpers/rigs.js';
import { estateKinds, estateSettings } from '../../src/policy/workbench-estate.js';
import { spatialObjects, spatialPolicy } from '../../src/policy/learning-spatial.js';
import { dataContracts } from '../../src/generated/data-contracts.js';
import { describeErrors } from '../../src/lib/validate.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [mode, arg] = process.argv.slice(2);
const learningWanted = [...new Set(Object.values(/** @type {Record<string, string>} */ (spatialPolicy.triggers)))];
const types = /** @type {Record<string, any>} */ (spatialObjects.types);
/** @type {string[]} */
const problems = [];
let checked = 0;

if (mode === 'estate') {
  const wanted = [...new Set(Object.values(/** @type {Record<string, string>} */ (estateSettings.triggers)))];
  for (const k of Object.values(estateKinds).filter((x) => !arg || x.family === arg)) {
    problems.push(...rigProblems(k.id, k.object.parts, k.object.rig, { wanted, ports: k.ports, volumes: k.volumes }));
    checked += 1;
  }
} else if (mode === 'learning') {
  for (const [id, t] of Object.entries(types).filter(([, x]) => !arg || x.family === arg)) {
    problems.push(...rigProblems(id, t.parts, t.rig, { wanted: learningWanted }));
    checked += 1;
  }
} else if (mode === 'draft' && arg) {
  const draft = JSON.parse(fs.readFileSync(path.resolve(arg), 'utf8'));
  const file = 'src/content/workbench-learning-objects.json';
  const objects = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  for (const [id, d] of Object.entries(draft)) {
    if (!types[id]) { problems.push(`${id} is no type of ${file}`); continue; }
    // At rest a type looks as it does now: every part it has, kept once, fixed or carried by a joint, unchanged.
    const was = types[id].parts.map((/** @type {any} */ p) => JSON.stringify(p)).sort();
    const now = [...d.parts, ...(d.rig ? d.rig.joints.flatMap((/** @type {any} */ j) => j.parts) : [])].map((p) => JSON.stringify(p)).sort();
    if (JSON.stringify(was) !== JSON.stringify(now)) problems.push(`${id}: its parts at rest are not its parts now (each kept once, fixed or in a joint, unchanged)`);
    problems.push(...rigProblems(id, d.parts, d.rig, { wanted: learningWanted }));
    objects.types[id] = { ...objects.types[id], parts: d.parts, rig: d.rig };
    checked += 1;
  }
  for (const c of dataContracts[file]) if (!c.validate(objects)) problems.push(...describeErrors(/** @type {any} */ (c.validate).errors).map((e) => `contract: ${e}`));
} else {
  console.error('usage: node scripts/spatial/check-rigs.mjs estate [family] | learning [family] | draft <file.json>');
  process.exit(2);
}

if (problems.length) {
  for (const p of problems) console.log(p);
  console.log(`${problems.length} problem(s) in ${checked} rig(s)`);
  process.exit(1);
}
console.log(`ok: ${checked} rig(s) hold`);
