// @ts-check
/**
 * Writes data/recipes/solidcraft-mw-stator-windings.json: the end windings of the motor shop's stator (mw-stator-stand) in SolidCraft, in the stator's
 * frame (millimetres, the core's axis along x at height AX, the front end at +x): 48 lap coils swept along 3D splines, slot cuffs, lacing cord, leads.
 *   node designs/craft-suite/scripts/stator-windings-recipe.mjs [<out.json>]    (default the catalog's recipe file)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? path.join(HERE, '../data/recipes/solidcraft-mw-stator-windings.json');
const AX = 1120, N = 48, SLOT = 360 / N, SPAN = 10;
const r1 = (/** @type {number} */ v) => Math.round(v * 100) / 100;
/** A point at angle a (degrees from straight up, turning toward +z) and radius r, at x. @param {number} x @param {number} r @param {number} a */
const at = (x, r, a) => { const t = a * Math.PI / 180; return [r1(x), r1(AX + r * Math.cos(t)), r1(r * Math.sin(t))]; };
/** @type {{command: string, params: Record<string, any>}[]} */
const steps = [];
const add = (/** @type {string} */ command, /** @type {Record<string, any>} */ params) => steps.push({ command, params });

// The coil's centre line: out of the slot straight, bending out along a cone, over a rounded nose (a hyperbola, so no tight knuckle) at the outer end,
// back into the slot SPAN slots on; the outer layer of the slot on the way out, the inner layer on the way back, so neighbours lie over each other.
const half = SPAN * SLOT / 2, ROUT = 369, RIN = 343, X0 = 604, XN = 868, XS = 650, SLOPE = 0.66, W = 36;
/** The cone's radius at x. @param {number} x */
const cone = (x) => 356 + (x - XS) * 0.62;
/** The coil's fit points; lift raises it off the cone. @param {number} lift */
const coilPath = (lift) => {
  const pts = [at(X0, ROUT, 0), at(XS, ROUT, 0)];
  const mm = (/** @type {number} */ deg) => deg * Math.PI / 180 * 500;       // arc length at the nose radius
  const hyp = (/** @type {number} */ vmm) => Math.sqrt(vmm * vmm + W * W) - W;
  const top = XN - hyp(mm(half)) * SLOPE;                                      // where the straight legs would meet the slot at x = XS
  const n = 16;
  for (let i = 1; i < n; i++) {
    const v = -half + (2 * half * i) / n, x = XN - hyp(mm(Math.abs(v))) * SLOPE * ((XN - XS) / (XN - top));
    pts.push(at(x, cone(x) + lift - 13 * v / half, v + half));
  }
  pts.push(at(XS, RIN, 2 * half), at(X0, RIN, 2 * half));
  return pts;
};

const rect = (/** @type {number} */ x, /** @type {string} */ name, /** @type {number} */ r, /** @type {number} */ w, /** @type {number} */ t, /** @type {number} */ rad) => {
  add('sketch.create', { plane: 'YZ', offset: x, name });
  add('sketch.rectangle.rounded', { p0: [AX + r - t / 2, -w / 2], p1: [AX + r + t / 2, w / 2], radius: rad });
};
const axis = { origin: [0, AX, 0], dir: [1, 0, 0] };

const mat = (/** @type {string} */ color, /** @type {number} */ metallic, /** @type {number} */ roughness) => ({ color, pbr: { metallic, roughness, dielectric_ior: 1.5 } });
const paint = (/** @type {string[]} */ bodies, /** @type {ReturnType<typeof mat>} */ m) => add('appearance.assign', { bodies, ...m });
const mirrored = (/** @type {number[][]} */ pts) => pts.map(([x, y, z]) => [-x, y, z]);

// The coils: one swept with a rounded-rectangle section, 48 round the bore; the back end swept again on the mirrored path.
rect(X0, 'coil-section', ROUT, 20, 11, 4);
add('sketch.create3d', { name: 'coil-path' });
add('sketch.spline3d', { points: coilPath(0) });
add('solid.sweep', { sketch: 'coil-section', path_sketch: 'coil-path', path: ['w1'], body_name: 'Windings-front', name: 'coil' });
add('solid.pattern.circular', { bodies: ['Windings-front'], axis, count: N });
rect(-X0, 'coil-section-back', ROUT, 20, 11, 4);
add('sketch.create3d', { name: 'coil-path-back' });
add('sketch.spline3d', { points: mirrored(coilPath(0)) });
add('solid.sweep', { sketch: 'coil-section-back', path_sketch: 'coil-path-back', path: ['w1'], body_name: 'Windings-back', name: 'coil-back' });
add('solid.pattern.circular', { bodies: ['Windings-back'], axis, count: N });
paint(['Windings-front', 'Windings-back'], mat('#B8622C', 0.85, 0.3));

// Slot cuffs: the insulating sleeve where each coil pair leaves its slot, both ends one body.
rect(618, 'cuff-section', (ROUT + RIN) / 2, 36, ROUT - RIN + 16, 6);
add('solid.extrude', { sketch: 'cuff-section', distance: 44, body_name: 'Sleeves', name: 'cuff' });
rect(-662, 'cuff-section-back', (ROUT + RIN) / 2, 36, ROUT - RIN + 16, 6);
add('solid.extrude', { sketch: 'cuff-section-back', distance: 44, operation: 'join', targets: ['Sleeves'], touching: 'one_body', name: 'cuff-back' });
add('solid.pattern.circular', { bodies: ['Sleeves'], axis, count: N });
paint(['Sleeves'], mat('#D8C49A', 0, 0.8));

// Lacing cord: two rings round each crown, one on the cone and one round the noses.
/** @param {string} name @param {number} x @param {number} r */
const ring = (name, x, r) => {
  add('sketch.create3d', { name });
  add('sketch.arc3d', { start: at(x, r, 0), through: at(x, r, 90), end: at(x, r, 180) });
  add('sketch.arc3d', { start: at(x, r, 180), through: at(x, r, 270), end: at(x, r, 360) });
};
let first = true;
for (const [name, x, r] of [['lace-a', 722, cone(722) + 21], ['lace-b', 846, cone(846) + 5], ['lace-c', -722, cone(722) + 21], ['lace-d', -846, cone(846) + 5]]) {
  ring(String(name), Number(x), Number(r));
  add('solid.pipe', { path_sketch: name, path: ['w1', 'w2'], diameter: 5, body_name: 'Lacing', name, ...(first ? {} : { operation: 'join', targets: ['Lacing'] }) });
  first = false;
}
paint(['Lacing'], mat('#F2EFE6', 0, 0.85));

// Leads: three cables from the front crown to the terminal box, each ending in a lug.
add('sketch.create3d', { name: 'leads' });
for (const dy of [-34, 0, 34]) {
  const y = AX + dy;
  add('sketch.spline3d', { points: [[850, y, 400], [885, y, 470], [905, y, 560], [880, y, 650], [800, y, 695], [600, y, 705], [400, y, 705], [260, y, 705], [212, y, 705]] });
}
add('solid.pipe', { path_sketch: 'leads', path: ['w1'], diameter: 15, body_name: 'Leads', name: 'lead-1' });
add('solid.pipe', { path_sketch: 'leads', path: ['w2'], diameter: 15, operation: 'join', targets: ['Leads'], name: 'lead-2' });
add('solid.pipe', { path_sketch: 'leads', path: ['w3'], diameter: 15, operation: 'join', targets: ['Leads'], name: 'lead-3' });
paint(['Leads'], mat('#1D1D20', 0, 0.55));
for (const dy of [-34, 0, 34]) add('solid.cylinder', { diameter: 22, height: 26, base: [186, AX + dy, 705], axis: 'X', body_name: 'Lugs', operation: dy === -34 ? 'new' : 'join', ...(dy === -34 ? {} : { targets: ['Lugs'] }), name: 'lug' });
paint(['Lugs'], mat('#C98A52', 0.9, 0.3));

add('file.export', { path: '{work}/model.glb', format: 'glb', chord: 1.5 });
fs.writeFileSync(out, JSON.stringify({
  $schema: '../../contracts/recipe.draft.schema.json', app: 'solidcraft', title: 'Stator end windings, in solids',
  about: 'The end windings of a rewound motor stator: 48 diamond lap coils a side, each swept along a 3D spline from its slot out along a cone, over a rounded nose and back a coil span on, so neighbours lie over each other in a basket weave, with slot cuffs, lacing cord and three leads.',
  shows: 'A rounded-rectangle section swept along a 3D spline, patterned round the bore and mirrored to the other end, piped lacing rings, and leads piped along 3D splines, in the stator frame.',
  feeds: ['scene'], steps, outputs: { model: 'model.glb' },
}, null, 1) + '\n');
