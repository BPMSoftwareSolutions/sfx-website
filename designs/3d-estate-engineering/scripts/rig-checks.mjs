// What every rig must hold, computed from the data alone (design draft, never ships). Used by check.mjs (the facts
// kinds-move and rigs-attached) and by check-rigs.mjs (a rig author's check of the families they edit). No browser and no
// look: a joint is attached when its pivot touches a part it carries and a part of what it rides on, measured on the
// parts' bounding spheres; a sliding joint's parts keep touching what they slide on at both ends of their travel.
//   import { rigFindings } from './rig-checks.mjs';  rigFindings(kinds, triggers) -> { moves: [...], attached: [...] }
// kinds: { id: kind } with each kind's family file data; triggers: data/catalog.json triggers.

const TOUCH = 0.06; // how near two surfaces count as meeting, in the object's own units

/** A part's copies, each with its centre, once its repeat is written out. */
const copies = (p) => Array.from({ length: p.repeat ? p.repeat.count : 1 }, (_, i) => p.at.map((v, j) => v + (p.repeat ? p.repeat.step[j] * i : 0)));
/** How far a part reaches from its centre: half a box's diagonal; a round shape's radius and half its height; a sphere's radius. */
const reach = (p) => {
	const [x, y, z] = p.size;
	if (p.mesh === 'box' || p.mesh === 'wedge') return Math.hypot(x, y, z) / 2;
	if (p.mesh === 'sphere') return Math.max(x, y, z);
	return Math.hypot(Math.max(x, z), y / 2);
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const touchesPoint = (parts, point) => parts.some((p) => copies(p).some((c) => dist(c, point) <= reach(p) + TOUCH));
const touchesParts = (parts, others, shift = [0, 0, 0]) => parts.some((p) => copies(p).some((c) => others.some((q) => copies(q).some((d) => dist(c.map((v, i) => v + shift[i]), d) <= reach(p) + reach(q) + TOUCH))));

export function rigFindings(kinds, triggers) {
	const moves = [], attached = [];
	const wanted = [...new Set(Object.values(triggers))];
	for (const [id, k] of Object.entries(kinds)) {
		if ('type' in k.object) { moves.push(`${id} draws a borrowed object, which cannot move: give it its own`); continue; }
		const rig = k.object.rig;
		if (!rig) { if (!k.object.miniature) moves.push(`${id} has no rig`); continue; }
		const missing = wanted.filter((a) => !(rig.actions && rig.actions[a]));
		if (missing.length && !k.object.miniature) moves.push(`${id} declares no ${missing.join(', ')} action`);
		const byId = new Map(rig.joints.map((j) => [j.id, j]));
		for (const j of rig.joints) {
			const rides = j.parent ? byId.get(j.parent).parts : k.object.parts;
			if (j.type === 'revolute') {
				if (!touchesPoint(j.parts, j.at)) attached.push(`${id} ${j.id}: the pivot touches none of the parts it carries`);
				if (!touchesPoint(rides, j.at)) attached.push(`${id} ${j.id}: the pivot touches nothing of what it rides on`);
			} else {
				const i = 'xyz'.indexOf(j.axis.slice(-1)), sign = j.axis[0] === '-' ? -1 : 1;
				for (const v of [j.min, j.max]) {
					const shift = [0, 0, 0]; shift[i] = sign * (v - j.home);
					if (!touchesParts(j.parts, rides, shift)) attached.push(`${id} ${j.id}: at ${v} its parts leave what they slide on`);
				}
			}
		}
		for (const port of k.ports) if (port.joint && !byId.has(port.joint)) attached.push(`${id} port ${port.id} rides ${port.joint}, which is no joint of it`);
		for (const v of k.volumes ?? []) if (v.joint && !byId.has(v.joint)) attached.push(`${id} a volume rides ${v.joint}, which is no joint of it`);
	}
	return { moves, attached };
}
