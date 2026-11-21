// @ts-check
/**
 * What every rig must hold, computed from the data alone (docs/testing.md rule 8), for every Spatial object that moves: the
 * composer's mechanics (content/workbench-estate-kinds) and the Learning Studio's objects (content/workbench-learning-objects),
 * which share one rig grammar (content/workbench-estate-kinds $defs rig). Used by their data tests and by the rig author's check
 * (scripts/spatial/check-rigs.mjs). Nothing is looked at: a joint is attached when its pivot touches a part it carries and a part
 * of what it rides on, measured on the parts' bounding spheres; a sliding joint's parts keep touching what they slide on at both
 * ends of their travel. Nothing is typed here but how near two surfaces must be to count as meeting.
 *
 *   rigProblems(name, fixed, rig, { wanted, ports, volumes }) -> string[]   every rule the rig breaks, or [] when it holds them all
 *     fixed: the object's own parts (those that stay); rig: its rig, or undefined; wanted: the action names its triggers play;
 *     ports and volumes: the object's, when it has any (each may ride a joint).
 */

/** How near two surfaces count as meeting, in an object's own units. */
export const TOUCH = 0.06;

/** A part's copies, each with its centre, once its repeat is written out. @param {any} p @returns {number[][]} */
const copies = (p) => Array.from({ length: p.repeat ? p.repeat.count : 1 }, (_, i) => /** @type {number[]} */ (p.at).map((v, j) => v + (p.repeat ? p.repeat.step[j] * i : 0)));
/** How far a part reaches from its centre: half a box's diagonal; a round shape's radius and half its height; a sphere's radius. @param {any} p */
const reach = (p) => {
  const [x, y, z] = p.size;
  if (p.mesh === 'box' || p.mesh === 'wedge') return Math.hypot(x, y, z) / 2;
  if (p.mesh === 'sphere') return Math.max(x, y, z);
  return Math.hypot(Math.max(x, z), y / 2);
};
const dist = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const touchesPoint = (/** @type {any[]} */ parts, /** @type {number[]} */ point) => parts.some((p) => copies(p).some((c) => dist(c, point) <= reach(p) + TOUCH));
const touchesParts = (/** @type {any[]} */ parts, /** @type {any[]} */ others, /** @type {number[]} */ shift) => parts.some((p) => copies(p).some((c) => others.some((q) => copies(q).some((d) => dist(c.map((v, i) => v + shift[i]), d) <= reach(p) + reach(q) + TOUCH))));

/**
 * @param {string} name what the rig belongs to, as the problems name it
 * @param {any[]} fixed the object's own parts
 * @param {any} rig its rig, or undefined
 * @param {{wanted: string[], ports?: any[], volumes?: any[]}} opts
 * @returns {string[]}
 */
export function rigProblems(name, fixed, rig, { wanted, ports = [], volumes = [] }) {
  if (!rig) return [`${name} has no rig`];
  const out = [];
  const missing = wanted.filter((action) => !rig.actions?.[action]);
  if (missing.length) out.push(`${name} declares no ${missing.join(', ')} action`);
  /** @type {Map<string, any>} */
  const joints = new Map();
  for (const j of rig.joints) {
    if (j.parent && !joints.has(j.parent)) out.push(`${name} ${j.id}: its parent ${j.parent} is not a joint before it`);
    if (!(j.min < j.max && j.home >= j.min && j.home <= j.max)) out.push(`${name} ${j.id}: home ${j.home} is outside ${j.min} to ${j.max}`);
    const rides = j.parent && joints.has(j.parent) ? joints.get(j.parent).parts : fixed;
    if (j.type === 'revolute') {
      if (!touchesPoint(j.parts, j.at)) out.push(`${name} ${j.id}: the pivot touches none of the parts it carries`);
      if (!touchesPoint(rides, j.at)) out.push(`${name} ${j.id}: the pivot touches nothing of what it rides on`);
    } else {
      const axis = 'xyz'.indexOf(j.axis.slice(-1)), sign = j.axis[0] === '-' ? -1 : 1;
      for (const v of [j.min, j.max]) {
        const shift = [0, 0, 0];
        shift[axis] = sign * (v - j.home);
        if (!touchesParts(j.parts, rides, shift)) out.push(`${name} ${j.id}: at ${v} its parts leave what they slide on`);
      }
    }
    joints.set(j.id, j);
  }
  for (const p of ports) if (p.joint && !joints.has(p.joint)) out.push(`${name} port ${p.id} rides ${p.joint}, which is no joint of it`);
  for (const v of volumes) if (v.joint && !joints.has(v.joint)) out.push(`${name} a volume rides ${v.joint}, which is no joint of it`);
  if (rig.tool && !joints.has(rig.tool.joint)) out.push(`${name}: its tool rides ${rig.tool.joint}, which is no joint of it`);
  for (const [action, a] of Object.entries(rig.actions ?? {})) {
    const at = a.keys.map((/** @type {any} */ x) => x.at);
    if (!(at[0] === 0 && at.at(-1) === 1 && at.every((/** @type {number} */ v, /** @type {number} */ i) => !i || v >= at[i - 1]))) out.push(`${name} action ${action}: keys run from at 0 to at 1, in order`);
    for (const key of a.keys) {
      for (const [id, v] of Object.entries(key.joints)) {
        const j = joints.get(id);
        if (!j) out.push(`${name} action ${action}: ${id} is no joint of it`);
        else if (!(v >= j.min && v <= j.max)) out.push(`${name} action ${action}: ${id} ${v} is outside ${j.min} to ${j.max}`);
      }
    }
  }
  return out;
}

