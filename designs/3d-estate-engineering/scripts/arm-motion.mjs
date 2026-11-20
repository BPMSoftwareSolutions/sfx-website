// A pick-and-place motion for a rigged arm, solved from a cell's declared geometry (design draft, never ships).
//   node designs/3d-estate-engineering/scripts/arm-motion.mjs <assembly> <arm> <part> <seat> <after> <seconds> <grip> <lift>
//   node designs/3d-estate-engineering/scripts/arm-motion.mjs workcell arm part seat g-controller-arm 6 0.046 0.35
// Writes, into every outcome of data/assemblies/<assembly>.json whose flow has the item <after>, the motion an exercise of
// the cell would keep: the arm's joint values over <seconds> (data/kinds rig: its turret, shoulder, elbow, wrist, twist
// and fingers), and the part carried by the arm's tool from the moment it is gripped to the moment it is released.
// Everything is solved from the data: where the arm stands and turns (its body and frame), its rig (pivots, link lengths,
// tool point, limits), where the part stands and where it is held (its kind's hold), and where it is placed (the <seat>
// pose parameter, in its frame; the part comes to rest with its foot on that point and turned to that frame). The joints
// are solved in closed form (the turret toward the target, two links in the arm's plane, the wrist keeping the gripper
// upright, the twist lining the fingers up across the part), then checked by forward kinematics with the renderer's own
// conventions; the tool stops if a target is out of reach, a joint leaves its range, or the check misses by a micron.
// <grip> is how far each finger closes on the part; <lift> how far above a target the arm approaches it, in world units.
// The motion is a sample, as the cell is: what a controller's kept joint states would replay.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESIGN = path.resolve(HERE, '..');
const [assemblyId, armId, partId, seatId, after, secondsArg, gripArg, liftArg] = process.argv.slice(2);
if (!liftArg) { console.error('Usage: node designs/3d-estate-engineering/scripts/arm-motion.mjs <assembly> <arm> <part> <seat> <after> <seconds> <grip> <lift>'); process.exit(2); }
const seconds = Number(secondsArg), grip = Number(gripArg), lift = Number(liftArg);
const json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const file = path.join(DESIGN, 'data', 'assemblies', `${assemblyId}.json`);
const A = json(file), catalog = json(path.join(DESIGN, 'data', 'catalog.json'));
const kinds = {};
for (const f of catalog.families) Object.assign(kinds, json(path.join(DESIGN, 'data', 'kinds', `${f}.json`)).kinds);
const spatial = json(path.resolve(DESIGN, '..', 'sidefx-learning-studio-spatial-v05', 'data', 'spatial-objects.json'));
const metre = catalog.world.metre, pedestal = spatial.base.pedestal, standTop = pedestal.at[1] + pedestal.size[1] / 2;

/* ------------------------------------------------------------------ the renderer's own conventions (scripts/estate-renderer.js) */
const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), scale = (a, k) => a.map((v) => v * k);
const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const T = (p) => { const m = I(); m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; return m; };
const Ry = (deg) => { const m = I(), c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; };
const Rxyz = (r) => { let m = I(); for (let a = 0; a < 3; a++) { const v = r[a] || 0; if (!v) continue; const q = I(), c = Math.cos(v), s = Math.sin(v); if (a === 0) { q[5] = c; q[6] = s; q[9] = -s; q[10] = c; } if (a === 1) { q[0] = c; q[2] = -s; q[8] = s; q[10] = c; } if (a === 2) { q[0] = c; q[1] = s; q[4] = -s; q[5] = c; } m = mul(m, q); } return m; };
const turn = (deg, v) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]]; };
const jointLocal = (j, value) => {
	const v = value - j.home, i = 'xyz'.indexOf(j.axis.slice(-1)), sign = j.axis[0] === '-' ? -1 : 1;
	if (j.type === 'prismatic') { const d = [0, 0, 0]; d[i] = sign * v; return T(d); }
	const r = [0, 0, 0]; r[i] = sign * v * RAD;
	return mul(mul(T(j.at), Rxyz(r)), T(scale(j.at, -1)));
};
const chain = (rig, id, vals) => { const byId = new Map(rig.joints.map((j) => [j.id, j])), path = []; for (let j = byId.get(id); j; j = j.parent ? byId.get(j.parent) : null) path.unshift(j); return path.reduce((m, j) => mul(m, jointLocal(j, vals[j.id] ?? j.home)), I()); };
// The frames, as the renderer places them: the cell's own frame where the layout stands it, each other in its parent.
const F = new Map(), cell = A.layout.cell || { at: [0, 0], yaw: 0 };
for (const f of A.frames || []) { const parent = f.parent ? F.get(f.parent) : { origin: [cell.at[0], 0, cell.at[1]], yaw: cell.yaw }; F.set(f.id, { origin: add(parent.origin, turn(parent.yaw, scale(f.at, metre))), yaw: parent.yaw + f.yaw }); }
const toWorld = (frame, metres) => add(F.get(frame).origin, turn(F.get(frame).yaw, scale(metres, metre)));
const body = (id) => { const b = A.bodies.find((x) => x.id === id); return { ...b, pos: toWorld(b.frame, b.at), yaw: F.get(b.frame).yaw + b.yaw, kind: kinds[b.kind] }; };

/* ------------------------------------------------------------------ the arm, the part and the seat, from the data */
const arm = body(armId), part = body(partId), rig = arm.kind.object.rig, J = Object.fromEntries(rig.joints.map((j) => [j.id, j]));
const seat = A.parameters.find((p) => p.id === seatId), hold = part.kind.object.hold;
// The arm's chain, read from its rig: a turret about the vertical, then three hinges in one plane, a twist, and fingers.
const turret = rig.joints.find((j) => !j.parent), hinges = rig.joints.filter((j) => j.type === 'revolute' && j.axis.endsWith('z'));
const [shoulder, elbow, wrist] = hinges, twist = rig.joints.find((j) => j.parent === wrist.id && j.axis.endsWith('y')), fingers = rig.joints.filter((j) => j.type === 'prismatic');
const toolFrame = (vals) => mul(mul(mul(T(arm.pos), Ry(arm.yaw)), chain(rig, rig.tool.joint, vals)), T(rig.tool.at));
const norm180 = (d) => ((d + 540) % 360) - 180, norm90 = (d) => { let x = norm180(d); if (x > 90) x -= 180; if (x < -90) x += 180; return x; };
const L1 = Math.hypot(elbow.at[0] - shoulder.at[0], elbow.at[1] - shoulder.at[1]), L2 = Math.hypot(wrist.at[0] - elbow.at[0], wrist.at[1] - elbow.at[1]);
const home1 = Math.atan2(elbow.at[1] - shoulder.at[1], elbow.at[0] - shoulder.at[0]), home2 = Math.atan2(wrist.at[1] - elbow.at[1], wrist.at[0] - elbow.at[0]);
const below = sub(wrist.at, rig.tool.at); // the tool hangs this far below the wrist's pivot while the gripper stands upright

/** The joints that put the tool on a point, upright, turned to a yaw. */
function solve(P, toolYaw, what) {
	const local = turn(-arm.yaw, sub(P, arm.pos));
	const theta = Math.atan2(-local[2], local[0]) * DEG, r = Math.hypot(local[0], local[2]) - below[0];
	const W = [r, local[1] + below[1]], S = shoulder.at, D = Math.hypot(W[0] - S[0], W[1] - S[1]);
	if (D > L1 + L2 - 1e-6 || D < Math.abs(L1 - L2) + 1e-6) throw new Error(`${what} is out of the arm's reach (${D.toFixed(3)} from its shoulder; it reaches ${(L1 + L2).toFixed(3)}).`);
	const phi1 = Math.atan2(W[1] - S[1], W[0] - S[0]) + Math.acos((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D));
	const E = [S[0] + L1 * Math.cos(phi1), S[1] + L1 * Math.sin(phi1)], phi2 = Math.atan2(W[1] - E[1], W[0] - E[0]);
	const s = (phi1 - home1) * DEG, e = (phi2 - phi1 - (home2 - home1)) * DEG;
	const vals = { [turret.id]: theta, [shoulder.id]: s, [elbow.id]: e, [wrist.id]: -(s + e), [twist.id]: norm180(toolYaw - arm.yaw - theta) };
	// The check: forward kinematics with the renderer's conventions puts the tool on the point, upright, at that yaw.
	const M = toolFrame(vals), miss = Math.hypot(M[12] - P[0], M[13] - P[1], M[14] - P[2]), upright = M[5], yaw = Math.atan2(-M[2], M[0]) * DEG;
	if (miss > 1e-6 || upright < 1 - 1e-9 || Math.abs(norm180(yaw - toolYaw)) > 1e-6) throw new Error(`${what}: the check missed (${miss.toExponential(2)} from the point, upright ${upright.toFixed(9)}, yaw ${yaw.toFixed(4)} for ${toolYaw.toFixed(4)}).`);
	for (const [id, v] of Object.entries(vals)) if (v < J[id].min || v > J[id].max) throw new Error(`${what}: ${id} would stand at ${v.toFixed(2)}, outside ${J[id].min} to ${J[id].max}.`);
	return { vals, miss };
}

/* ------------------------------------------------------------------ the targets */
const up = [0, lift, 0];
const pick = add(part.pos, turn(part.yaw, hold));
// The fingers close across the part: the tool turned to the part's own yaw, the nearer of its two ways.
const pickTurn = Math.atan2(-turn(-arm.yaw, sub(pick, arm.pos))[2], turn(-arm.yaw, sub(pick, arm.pos))[0]) * DEG;
const gripYaw = arm.yaw + pickTurn + norm90(part.yaw - arm.yaw - pickTurn);
// It comes to rest on the seat, turned to the seat's frame: its foot on the point, its stand left behind.
const restYaw = F.get(seat.frame).yaw, rest = sub(toWorld(seat.frame, seat.value), [0, standTop, 0]);
const place = add(rest, turn(restYaw, hold)), placeYaw = gripYaw + (restYaw - part.yaw);
const poses = {
	home: { vals: Object.fromEntries(rig.joints.map((j) => [j.id, j.home])) },
	'above-pick': solve(add(pick, up), gripYaw, 'Above the part'),
	pick: solve(pick, gripYaw, 'The part'),
	'above-place': solve(add(place, up), placeYaw, 'Above the seat'),
	place: solve(place, placeYaw, 'The seat'),
};
const closed = Object.fromEntries(fingers.map((j) => [j.id, grip])), open = Object.fromEntries(fingers.map((j) => [j.id, j.home]));
for (const j of fingers) if (grip < j.min || grip > j.max) throw new Error(`${j.id} cannot close ${grip}: its range is ${j.min} to ${j.max}.`);

/* ------------------------------------------------------------------ the choreography: approach, grip, lift, swing, seat, release, leave */
const PLAN = [[0, 'home', open], [0.16, 'above-pick', open], [0.3, 'pick', open], [0.36, 'pick', closed], [0.5, 'above-pick', closed], [0.7, 'above-place', closed], [0.8, 'place', closed], [0.86, 'place', open], [0.92, 'above-place', open], [1, 'home', open]];
const GRIPPED = 0.36, RELEASED = 0.83;
const round = (id, v) => (J[id].type === 'prismatic' ? Math.round(v * 10000) / 10000 : Math.round(v * 100) / 100);
const keys = PLAN.map(([at, pose, fingersAt]) => ({ at, joints: Object.fromEntries(Object.entries({ ...poses[pose].vals, ...fingersAt }).map(([id, v]) => [id, round(id, v)])) }));
const motion = [{ part: armId, after, seconds, keys }, { part: partId, after, seconds, carry: { by: armId, from: GRIPPED, to: RELEASED } }];
const flows = new Set((A.flows || []).filter((f) => f.steps.flat().includes(after)).map((f) => f.id)), written = [];
for (const o of A.outcomes || []) { if (flows.has(o.flow)) { o.motion = motion; written.push(o.id); } else delete o.motion; }
fs.writeFileSync(file, `${JSON.stringify(A, null, 2)}\n`);

/* ------------------------------------------------------------------ what was solved */
const f = (v) => v.toFixed(3);
console.log(`${path.relative(process.cwd(), file).replaceAll('\\', '/')}: motion written to ${written.join(', ')}`);
console.log(`  arm reaches ${f(L1 + L2)} from its shoulder; the part is held at [${pick.map(f)}], seated at [${place.map(f)}]`);
for (const name of ['above-pick', 'pick', 'above-place', 'place']) console.log(`  ${name.padEnd(12)} ${Object.entries(poses[name].vals).map(([id, v]) => `${id} ${v.toFixed(1)}`).join(', ')}  (missed by ${poses[name].miss.toExponential(1)})`);
