/* Estate engineering renderer (design draft, never ships). Draws one engineering assembly (data/assemblies/<id>.json under
 * contracts/estate-assembly.draft.schema.json), or the sheet of every kind, in 3D. It EXTENDS the Learning Studio spatial
 * renderer the owner approved on 2026-11-19 (designs/sidefx-learning-studio-spatial-v05/scripts/spatial-renderer.js), loaded
 * unchanged and by reference: its WebGL and Canvas software paths, mesh builders, lighting, camera, floor and the
 * spatial catalog's palette and sixty types. What an authoring scene adds is drawn here from data/catalog.json and
 * data/kinds/<family>.json: nested plates, port sockets, wires (bindings), links (calls and relations), state lights,
 * see-through volumes, coordinate frames, dimension lines, handles, proposals as ghosts, the exploded view, picking and
 * dragging. It holds no geometry beyond the base's seven unit shapes, no color, no size, no setting and no word: every
 * one comes from the catalog, the kinds or the assembly. Labels are HTML over the canvas (classes ee-*, styled by
 * estate.css); a value from the data is marked data-ee-value.
 *
 *   <script src=".../spatial-objects.js"></script> <script src=".../spatial-renderer.js"></script>
 *   <script src="estate-data-<page>.js"></script> <script src="estate-renderer.js"></script> <script src="estate.js"></script>
 *
 *   const C = SFXEstateRenderer.catalog(window.SFXSpatialObjects, SFXEstate.catalog, SFXEstate.kinds)
 *   const r = new SFXEstateRenderer(host, { catalog: C, label, onSelect(ref), onFallback(err), onResize() })
 *   r.load(assembly) | r.loadSheet()                one assembly, or every kind family by family
 *   r.setView({ open, removed, bindings, moved, explode, run, proposal, frames, labels, selected, entered, lights, draft })
 *     labels: false draws no label over the scene (no name, plate, port, frame or measure): the person's labels tool
 *   r.preset(name) | r.fitTo(ref or [refs]) -> camera;  r.setCamera(c) | r.animateTo(c, ms) | r.zoomAt(k, x, y) | r.pan(dx, dy)
 *   r.pick(x, y) -> { type, ref, card?, port?, role? } | null      type: card plate cell body space port handle wire link kind
 *   r.floorAt(x, y, h) -> [x, z] | null;  r.dragCard(ref, x, y) -> [x, z];  r.dragBody(id, x, y) / r.dragHandle(id, x, y) -> metres
 *   r.plan(flowId, waits?) -> { steps: [{ items: [{ ref, from, to, length }], start, end, hold }], period };  r.setDots([{ ref, t }])
 *       waits: [{ after: ref, seconds }]: the flow holds that long after the dot finishes that item (a kept motion plays there)
 *   r.setJoints({ ref: { joint: value } | null })   a rigged part's joints (data/kinds rig); null: home. Changes nothing kept.
 *   r.setCarried({ ref: { by, grip, release? } | null })   a part held by another's tool: it rides rigidly from the grip (the
 *       carrier's joint values when it gripped) and stays where the release left it; without release it follows the carrier now
 *   r.rigOf(ref) | r.pose(ref) -> { joint: value } | r.toolAt(ref) -> [x, y, z] | r.ease(u)
 *   Paths (data/catalog paths): a link or a wire runs from the base of one part to the base of the next (route base) or over
 *       them (route arc); it is lit only while a dot is on it (active), drawn as selected when it touches the chosen part, and
 *       dim otherwise (idle).
 *   r.circuitRefs(ref) -> the refs of the operations a part's board carries, in their declared order (each moves by its own
 *       joints, keyed by its ref: a card's operation is <card>:<operation>, a sample on the sheet <ref>:s<i>o<j>)
 *   r.parts() -> what is drawn (for the outline and the read-back); r.measure(id) -> { value, unit }; r.screen(ref) -> { x, y }
 * Plain ES2020; no dependency. */
(() => {
'use strict';
const Base = window.SFXSpatialRenderer;
const PI = Math.PI, RAD = PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const scale = (a, s) => a.map((v) => v * s);
const dot = (a, b) => a.reduce((v, x, i) => v + x * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => scale(a, 1 / (len3(a) || 1));
const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const T = (p) => { const m = I(); m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; return m; };
const S = (s) => { const m = I(); m[0] = s[0]; m[5] = s[1]; m[10] = s[2]; return m; };
const Ry = (deg) => { const m = I(), c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; };
const Rxyz = (r) => { let m = I(); if (!r) return m; for (let a = 0; a < 3; a++) { const v = r[a] || 0; if (!v) continue; const q = I(), c = Math.cos(v), s = Math.sin(v); if (a === 0) { q[5] = c; q[6] = s; q[9] = -s; q[10] = c; } if (a === 1) { q[0] = c; q[2] = -s; q[8] = s; q[10] = c; } if (a === 2) { q[0] = c; q[1] = s; q[4] = -s; q[5] = c; } m = mul(m, q); } return m; };
/* A point turned about the vertical by deg (the same turn as Ry). */
const turn = (deg, v) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]]; };
const snapTo = (v, step) => Math.round(v / step) * step;
/* The inverse of a turn and a move (no size): the turn transposed, the move undone. */
const rigidInverse = (m) => { const o = I(); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[c * 4 + r] = m[r * 4 + c]; for (let r = 0; r < 3; r++) o[12 + r] = -(o[r] * m[12] + o[4 + r] * m[13] + o[8 + r] * m[14]); return o; };

class SFXEstateRenderer extends Base {
	/* The catalog the base draws with (the spatial catalog, as approved) and what this design adds to it, by reference. */
	static catalog(spatial, estate, families) {
		const kinds = {};
		// A kind takes its family's tint, wherever it is drawn: at full size, small on a circuit, and on the sheet.
		families.forEach((f, i) => { for (const [id, k] of Object.entries(f.kinds)) kinds[id] = { ...k, id, family: f.family, tint: i % spatial.tints.length }; });
		const camera = { ...spatial.camera, fov: estate.camera.fov, presets: { ...spatial.camera.presets, ...estate.camera.presets }, limits: estate.camera.limits };
		return { ...spatial, camera, estate, kinds, families };
	}

	constructor(host, options = {}) {
		super(host, options);
		this.canvas.className = 'ee-canvas'; this.overlay.className = 'ee-labels';
		if (options.label) this.canvas.setAttribute('aria-label', options.label);
		this.E = this.C.estate; this.A = null; this.sheet = false;
		this.V = { open: [], removed: [], bindings: null, moved: {}, explode: 0, run: false, proposal: false, frames: false, labels: this.E.labels.shown, selected: null, entered: null, lights: {}, draft: null };
		this.dots = []; this.labelKey = ''; this.minis = new Map(); this.joints = new Map(); this.carried = new Map(); this.rigs = new Map();
	}

	/* ---------------------------------------------------------------- data in */
	load(assembly) { this.A = assembly; this.sheet = false; this.V.open = [...assembly.layout.open]; this.V.explode = assembly.layout.explode; this._build(); }
	loadSheet() { this.A = null; this.sheet = true; this._build(); }
	setView(next) { Object.assign(this.V, next); this._build(); }
	getView() { return { ...this.V }; }
	setDots(list) { this.dots = list || []; this.dirty = true; this.request(); }
	setJoints(map) {
		for (const [ref, vals] of Object.entries(map || {})) { if (vals) this.joints.set(ref, { ...(this.joints.get(ref) || {}), ...vals }); else this.joints.delete(ref); }
		this.dirty = true; this.request();
	}
	setCarried(map) {
		for (const [ref, c] of Object.entries(map || {})) {
			if (c) { this.carried.set(ref, c); continue; }
			this.carried.delete(ref);
			const o = this.scene.objOf && this.scene.objOf.get(ref);
			if (o && o.home) { o.pos = o.home; delete o.home; delete o.world; }
		}
		this.dirty = true; this.request();
	}
	rigOf(ref) { const o = this.scene.objOf && this.scene.objOf.get(ref), k = o && this.C.kinds[o.kind]; return k && !k.object.type && k.object.rig ? k.object.rig : null; }
	pose(ref) { const rig = this.rigOf(ref); if (!rig) return null; const vals = this.joints.get(ref) || {}; return Object.fromEntries(rig.joints.map((j) => [j.id, vals[j.id] == null ? j.home : vals[j.id]])); }
	toolAt(ref) { const m = this._toolFrame(ref); return m ? [m[12], m[13], m[14]] : null; }

	/* ---------------------------------------------------------------- the scene, resolved */
	_kindParts(kindId) {
		const k = this.C.kinds[kindId];
		if (k.object.type) return this.C.types[k.object.type].parts;
		if (!k.object.rig) return k.object.parts;
		if (!this.rigs.has(kindId)) this.rigs.set(kindId, [...k.object.parts, ...k.object.rig.joints.flatMap((j) => j.parts)]);
		return this.rigs.get(kindId);
	}
	_kindHeight(kindId) { const k = this.C.kinds[kindId]; return k.object.type ? this.C.types[k.object.type].labelHeight : k.object.labelHeight; }
	_build() { this.looks = new Map(); if (this.sheet) this._buildSheet(); else if (this.A) this._buildAssembly(); this._labels(); this.dirty = true; this.request(); }
	/* A kind's groups of parts: its fixed parts, and one group a joint (each moved by that joint's chain). */
	_groupsOf(kindId, tint) {
		const k = this.C.kinds[kindId], rig = !k.object.type && k.object.rig;
		return rig ? [{ key: `k:${kindId}`, list: k.object.parts, tint }, ...rig.joints.map((j) => ({ key: `k:${kindId}:${j.id}`, list: j.parts, tint, joint: j.id }))] : [{ key: `k:${kindId}`, list: this._kindParts(kindId), tint }];
	}
	/* The groups of parts one object is drawn as, each with its tint. A kind whose object carries a miniature (a capability is a
	 * circuit) is composed here from the scene's own data: every operation of the card's circuit as its own kind's object, scaled
	 * down, on its scenario's pad and joined in its declared order. Nothing stands in for an operation, and the places, pads and
	 * joins are the kind's (data/kinds), never this file's. Two parts draw alike only when their circuits are alike. */
	_look(o) {
		const cached = this.looks && this.looks.get(o);
		if (cached) return cached;
		const groups = this._lookOf(o);
		if (this.looks) this.looks.set(o, groups);
		return groups;
	}
	/* A board's operations, each drawn as its own kind, small, at its place, moved by its own joints. */
	circuitRefs(ref) { const o = this.scene.objOf && this.scene.objOf.get(ref); return o ? this._look(o).filter((g) => g.op && !g.joint && g.first).map((g) => g.op.ref) : []; }
	_lookOf(o) {
		const k = this.C.kinds[o.kind], M = k.object.miniature;
		const own = this._groupsOf(o.kind, o.tint);
		if (!M) return own;
		const circuit = o.type === 'card' && this.A ? this.A.circuits.find((c) => c.card === o.card.id) : null;
		const scenarios = circuit ? circuit.scenarios.map((sc) => sc.cells.map((cl) => ({ kind: cl.kind, call: cl.role === 'call', ref: `${o.card.id}:${cl.id}` }))) : o.type === 'kind' ? M.sample.map((sc, i) => sc.map((kind, j) => ({ kind, call: false, ref: `${o.ref}:s${i}o${j}` }))) : [];
		if (!scenarios.length) return own;
		const id = `${o.kind}|${JSON.stringify(scenarios.map((sc) => sc.map(({ kind, call }) => [kind, call])))}`;
		let hit = this.minis.get(id);
		if (!hit) { hit = this._miniature(M, scenarios, this.minis.size); this.minis.set(id, hit); }
		const refs = scenarios.flat().map((x) => x.ref);
		return [...own, ...hit.groups, ...hit.ops.flatMap((op, n) => this._groupsOf(op.kind, this.C.kinds[op.kind].tint).map((g, i) => ({ ...g, first: i === 0, op: { ref: refs[n], kind: op.kind, at: op.at, k: op.k, glow: M.glow } })))];
	}
	/* A joint's own move, from its value: a turn about its pivot, or a slide along its axis, from home. */
	_jointLocal(j, value) {
		const v = value - j.home, i = 'xyz'.indexOf(j.axis.slice(-1)), sign = j.axis[0] === '-' ? -1 : 1;
		if (j.type === 'prismatic') { const d = [0, 0, 0]; d[i] = sign * v; return T(d); }
		const r = [0, 0, 0]; r[i] = sign * v * RAD;
		return mul(mul(T(j.at), Rxyz(r)), T(scale(j.at, -1)));
	}
	/* Every joint from the foot down to this one, composed: what moves the parts this joint carries. */
	_chain(o, id, vals) {
		const rig = this.C.kinds[o.kind].object.rig, V = vals || this.joints.get(o.ref) || {}, byId = new Map(rig.joints.map((j) => [j.id, j])), path = [];
		for (let j = byId.get(id); j; j = j.parent ? byId.get(j.parent) : null) path.unshift(j);
		return path.reduce((m, j) => mul(m, this._jointLocal(j, V[j.id] == null ? j.home : V[j.id])), I());
	}
	/* Where a rigged part's tool is and how it is turned, in the world: from its foot, its yaw and its joints. */
	_toolFrame(ref, vals) {
		const o = this.scene.objOf && this.scene.objOf.get(ref), rig = this.rigOf(ref);
		if (!o || !rig || !rig.tool) return null;
		return mul(mul(mul(T(o.home || o.pos), Ry(o.yaw)), this._chain(o, rig.tool.joint, vals)), T(rig.tool.at));
	}
	/* A socket on a moving part stands where its joint has taken it; the wires that end on it follow. */
	_rideSockets() {
		let moved = false;
		for (const s of this.scene.sockets) {
			if (!s.kp || !s.kp.joint || s.plate) continue;
			const o = this.scene.objOf.get(s.owner);
			if (!o) continue;
			const m = mul(mul(T(o.pos), Ry(o.yaw)), this._chain(o, s.kp.joint)), p = s.kp.at;
			const at = [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
			if (at.some((v, i) => Math.abs(v - s.at[i]) > 1e-9)) { s.at = at; moved = true; }
		}
		this._socketsMoved = moved;
		if (moved) for (const w of this.scene.wires) this.paths.set(w.id, this._wirePath(w));
	}
	/* A carried part rides its carrier rigidly from the moment it was gripped. */
	_carryAll() {
		for (const [ref, c] of this.carried) {
			const o = this.scene.objOf.get(ref);
			if (!o || !this.scene.objOf.get(c.by)) continue;
			if (!o.home) o.home = o.pos.slice();
			const grip = this._toolFrame(c.by, c.grip), now = this._toolFrame(c.by, c.release || null);
			o.world = mul(mul(now, rigidInverse(grip)), mul(T(o.home), Ry(o.yaw)));
			o.pos = [o.world[12], o.world[13], o.world[14]];
		}
	}
	_miniature(M, scenarios, n) {
		const [W, D] = M.area.size, tints = this.C.tints.length;
		// The rows that give an operation the most room: a scenario's operations run down a column and on to the next.
		let best = null;
		for (let rows = 1; rows <= M.rows; rows++) { const cols = scenarios.reduce((t, ops) => t + Math.ceil(ops.length / rows), 0), pitch = Math.min(W / cols, D / rows); if (!best || pitch > best.pitch + 1e-9) best = { rows, cols, pitch }; }
		const k = Math.min(M.scaleMax, best.pitch / M.footprint), step = k * M.footprint, x0 = M.area.at[0] - best.cols * step / 2, z0 = M.area.at[2] - best.rows * step / 2, y = M.area.at[1];
		const small = (part, at) => { const { repeat, ...q } = part; return { ...q, at: [at[0] + q.at[0] * k, at[1] + q.at[1] * k, at[2] + q.at[2] * k], size: q.size.map((v) => v * k), glow: Math.min(1, (q.glow || 0) + M.glow) }; };
		const join = (part, a, b) => { const dx = b[0] - a[0], dz = b[2] - a[2]; return { ...part, at: [(a[0] + b[0]) / 2, y + part.at[1], (a[2] + b[2]) / 2], size: [Math.hypot(dx, dz) * part.size[0], part.size[1], part.size[2]], rotate: [0, Math.atan2(-dz, dx), 0] }; };
		const groups = [], laid = [];
		let col = 0, last = null;
		scenarios.forEach((ops, i) => {
			const cols = Math.ceil(ops.length / best.rows), gap = step * 0.1, list = [];
			list.push({ ...M.bay, at: [x0 + (col + cols / 2) * step, y + M.bay.at[1], M.area.at[2]], size: [cols * step * M.bay.size[0] - gap, M.bay.size[1], best.rows * step * M.bay.size[2] - gap] });
			const places = ops.map((op, j) => { const c = Math.floor(j / best.rows), r = c % 2 ? best.rows - 1 - (j % best.rows) : j % best.rows; return [x0 + (col + c + 0.5) * step, y, z0 + (r + 0.5) * step]; });
			places.forEach((at, j) => {
				if (j) list.push(join(M.traces.sequence, places[j - 1], at));
				laid.push({ kind: ops[j].kind, at, k });
				if (ops[j].call) list.push(small(M.call, at));
			});
			if (last && places.length) list.push(join(M.traces.selection, last, places[0]));
			last = places[places.length - 1] || last;
			groups.push({ key: `m:${n}:${i}`, list, tint: i % tints });
			col += cols;
		});
		return { groups, ops: laid };
	}

	_frameIndex() {
		const A = this.A, m = this.E.world.metre, F = new Map(), cell = A.layout.cell || { at: [0, 0], yaw: 0 };
		const pending = [...(A.frames || [])];
		for (let guard = 0; pending.length && guard < 64; guard++) {
			const f = pending.shift(), parent = f.parent ? F.get(f.parent) : { origin: [cell.at[0], 0, cell.at[1]], yaw: cell.yaw };
			if (!parent) { pending.push(f); continue; }
			F.set(f.id, { id: f.id, label: f.label, origin: add(parent.origin, turn(parent.yaw, scale(f.at, m))), yaw: parent.yaw + f.yaw, parent: f.parent || null });
		}
		this.F = F;
	}
	toWorld(frameId, metres) { const f = this.F.get(frameId); return add(f.origin, turn(f.yaw, scale(metres, this.E.world.metre))); }
	toFrame(frameId, world) { const f = this.F.get(frameId); return scale(turn(-f.yaw, sub(world, f.origin)), 1 / this.E.world.metre); }
	_paramPoint(id) { const p = this.params.get(id); return this.V.moved[id] || p.value; }

	_buildAssembly() {
		const A = this.A, V = this.V, E = this.E, N = E.nest, X = E.explode, e = V.explode;
		const removed = new Set(V.removed), open = new Set(V.open);
		this._frameIndex();
		this.params = new Map((A.parameters || []).map((p) => [p.id, p]));
		this.paramBy = new Map((A.parameters || []).map((p) => [`${p.owner}|${p.parameter}`, p]));
		const cards = A.cards.filter((c) => !removed.has(c.id)).map((c) => ({ ...c, within: c.within && !removed.has(c.within) ? c.within : null }));
		const posOf = (id) => { const m = V.moved[id]; if (m) return m; const q = A.layout.positions.find((x) => x.card === id); return q ? q.at : [0, 0]; };
		const children = (id) => cards.filter((c) => c.within === id);
		const circuitOf = (id) => (open.has(id) ? A.circuits.find((c) => c.card === id) : null);
		const plates = [], objs = [], sockets = [];
		const half = 0.75, tints = this.C.tints.length;
		const rect = (pts, pad) => { const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]); return { x1: Math.min(...xs) - pad, x2: Math.max(...xs) + pad, z1: Math.min(...zs) - pad, z2: Math.max(...zs) + pad }; };
		const corners = (r) => [[r.x1, r.z1], [r.x2, r.z2]];
		const spread = (q, c) => [c[0] + (q[0] - c[0]) * (1 + (X.spread - 1) * e), c[1] + (q[1] - c[1]) * (1 + (X.spread - 1) * e)];
		const grow = (r, c) => ({ x1: c[0] + (r.x1 - c[0]) * (1 + (X.spread - 1) * e), x2: c[0] + (r.x2 - c[0]) * (1 + (X.spread - 1) * e), z1: c[1] + (r.z1 - c[1]) * (1 + (X.spread - 1) * e), z2: c[1] + (r.z2 - c[1]) * (1 + (X.spread - 1) * e) });
		// An open card's bays: where its circuit stands at full size, from where the card stands.
		const baysOf = (c, origin) => {
			const circuit = circuitOf(c.id);
			return circuit ? circuit.scenarios.map((sc, i) => { const centre = [origin[0] + sc.at[0], origin[1] + sc.at[1]], cells = sc.cells.map((cl) => ({ ...cl, floor: [centre[0] + cl.at[0], centre[1] + cl.at[1]] })); return { s: sc, i, centre, cells, owned: circuit.owned, r: rect(cells.map((cl) => cl.floor), half * 1.15) }; }) : [];
		};
		// The floor an open card takes: the plate that holds its bays.
		const takes = (c, at) => { const bays = baysOf(c, at); if (!bays.length) return null; const r = rect(bays.flatMap((b) => corners(b.r)), N.pad); r.z2 += N.front; return r; };
		// Cards that stand together make room for one that is opened: each steps off its plate by the shortest way.
		const settle = (list) => {
			const P = new Map(list.map((c) => [c.id, [...posOf(c.id)]])), m = half + 0.35;
			for (const c of list) {
				const r = children(c.id).length ? null : takes(c, P.get(c.id));
				if (!r) continue;
				for (const other of list) {
					const q = P.get(other.id);
					if (other === c || q[0] <= r.x1 - m || q[0] >= r.x2 + m || q[1] <= r.z1 - m || q[1] >= r.z2 + m) continue;
					const ways = [[r.x1 - m - q[0], 0], [r.x2 + m - q[0], 0], [0, r.z1 - m - q[1]], [0, r.z2 + m - q[1]]].sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
					q[0] += ways[0][0]; q[1] += ways[0][1];
				}
			}
			return P;
		};
		const portsOn = (c, pos) => { for (const q of c.ports) { const kp = this.C.kinds[c.kind].ports.find((x) => x.id === q.id); sockets.push({ ref: `${c.id}.${q.id}`, card: c.id, port: q.id, role: kp.role, contractId: q.contractId, at: add(pos, kp.at), dir: kp.role === 'input' ? -1 : 1, owner: c.id, kp, base: pos[1] }); } };
		let tintNext = 0;
		const placeCard = (c, floor, base, depth) => {
			const kids = children(c.id), bays = baysOf(c, floor);
			if (!kids.length && !bays.length) {
				const pos = [floor[0], base, floor[1]];
				objs.push({ ref: c.id, type: 'card', kind: c.kind, label: c.capabilityId, value: true, pos, yaw: 0, depth, tint: depth % tints, card: c });
				portsOn(c, pos);
				return;
			}
			// An assembly: a plate that holds what is inside it (its cards, by reference) and its own circuit: at full size in
			// its bays when it is open, and as its own board, standing where the card stands, when it is not.
			const P = settle(kids);
			const pts = [...kids.flatMap((kid) => { const r = takes(kid, P.get(kid.id)); return r ? corners(r) : [P.get(kid.id)]; }), ...bays.flatMap((b) => corners(b.r)), ...(bays.length ? [] : [floor])];
			const raw = rect(pts, N.pad); raw.z2 += N.front;
			const centre = [(raw.x1 + raw.x2) / 2, (raw.z1 + raw.z2) / 2], r = grow(raw, centre);
			const top = base + N.step, lift = X.lift * e, tint = tintNext++ % tints;
			plates.push({ ref: c.id, type: 'plate', label: c.capabilityId, value: true, card: c, ...r, bottom: base, top, tint, depth });
			for (const q of c.ports) {
				const kp = this.C.kinds[c.kind].ports.find((x) => x.id === q.id), x = kp.role === 'input' ? r.x1 - N.rim : r.x2 + N.rim;
				sockets.push({ ref: `${c.id}.${q.id}`, card: c.id, port: q.id, role: kp.role, contractId: q.contractId, at: [x, top + 0.2, (r.z1 + r.z2) / 2], dir: kp.role === 'input' ? -1 : 1, plate: true, base: top });
			}
			if (kids.length && !bays.length) { const at = spread(floor, centre); objs.push({ ref: c.id, type: 'card', kind: c.kind, label: c.capabilityId, value: true, pos: [at[0], top + lift, at[1]], yaw: 0, depth: depth + 1, tint, card: c, self: true }); }
			for (const kid of kids) placeCard(kid, spread(P.get(kid.id), centre), top + lift, depth + 1);
			for (const b of bays) {
				const bc = spread(b.centre, centre), dx = bc[0] - b.centre[0], dz = bc[1] - b.centre[1], bTop = top + lift + N.step, tintB = b.i % tints;
				plates.push({ ref: `${c.id}:${b.s.id}`, type: 'bay', label: b.s.label, value: false, x1: b.r.x1 + dx, x2: b.r.x2 + dx, z1: b.r.z1 + dz, z2: b.r.z2 + dz, bottom: top + lift, top: bTop, tint: tintB, depth: depth + 1, card: c });
				for (const cl of b.cells) {
					const pos = [cl.floor[0] + dx, bTop + lift, cl.floor[1] + dz], ref = `${c.id}:${cl.id}`;
					objs.push({ ref, type: 'cell', kind: cl.kind, label: cl.label, value: false, pos, yaw: 0, depth: depth + 2, tint: this.C.kinds[cl.kind].tint, cell: cl, card: c, owned: b.owned });
					for (const kp of this.C.kinds[cl.kind].ports) sockets.push({ ref: `${ref}.${kp.id}`, cell: ref, port: kp.id, role: kp.role, at: add(pos, kp.at), dir: kp.role === 'input' ? -1 : 1, owner: ref, kp, base: pos[1] });
				}
			}
		};
		const own = cards.filter((q) => !q.within), P0 = settle(own);
		for (const c of own) placeCard(c, P0.get(c.id), 0, 0);
		// The physical cell: bodies and spaces at their poses in their frames. Moving one is the model.
		for (const b of A.bodies || []) {
			const at = V.moved[b.id] || b.at, pos = this.toWorld(b.frame, at), f = this.F.get(b.frame);
			objs.push({ ref: b.id, type: 'body', kind: b.kind, label: b.label, value: false, pos, yaw: f.yaw + b.yaw, depth: 0, tint: this.C.kinds[b.kind].tint, body: b });
		}
		for (const s of (A.annotations || []).filter((a) => a.kind && !a.measure)) {
			const pos = this.toWorld(s.frame, V.moved[s.id] || s.at), f = this.F.get(s.frame);
			objs.push({ ref: s.id, type: 'space', kind: s.kind, label: s.label, value: false, pos, yaw: f.yaw, depth: 0, tint: this.C.kinds[s.kind].tint, space: s });
		}
		const objOf = new Map(objs.map((o) => [o.ref, o])), plateOf = new Map(plates.filter((p) => p.type === 'plate').map((p) => [p.ref, p]));
		const socketOf = new Map(sockets.map((s) => [s.ref, s]));
		// What is drawn of each relation.
		const anchor = (ref) => {
			const o = objOf.get(ref);
			if (o) return add(o.pos, [0, this._kindHeight(o.kind) * 0.55, 0]);
			const p = plateOf.get(ref);
			return p ? [(p.x1 + p.x2) / 2, p.top + 0.25, p.z2 - 0.2] : null;
		};
		const shown = (l) => (l.shown === 'run' ? V.run : l.shown === 'circuit' ? true : true);
		// The base of an end: an object's foot, beyond its stand; a plate's top at its middle.
		const stand = this.C.base.pedestal.size[0];
		const foot = (ref) => { const o = objOf.get(ref); if (o) return { at: o.pos, clear: stand }; const p = plateOf.get(ref); return p ? { at: [(p.x1 + p.x2) / 2, p.top, (p.z1 + p.z2) / 2], clear: 0 } : null; };
		const links = A.links.filter(shown).map((l) => ({ ...l, a: anchor(l.from), b: anchor(l.to), ea: foot(l.from), eb: foot(l.to) })).filter((l) => l.a && l.b);
		const bindingList = V.bindings || A.bindings;
		const wires = bindingList.map((b) => ({ ...b, a: socketOf.get(`${b.from.card}.${b.from.port}`), b: socketOf.get(`${b.to.card}.${b.to.port}`) })).filter((w) => w.a && w.b);
		const ghosts = [], ghostWires = [];
		if (V.proposal && A.proposal) {
			for (const mv of A.proposal.layout) { const o = objOf.get(mv.card); if (o) ghosts.push({ ...o, ref: `ghost:${mv.card}`, pos: [mv.at[0], o.pos[1], mv.at[1]] }); }
			for (const bd of A.proposal.meaning) { const a = socketOf.get(`${bd.from.card}.${bd.from.port}`), b = socketOf.get(`${bd.to.card}.${bd.to.port}`); if (a && b) ghostWires.push({ id: bd.binding, state: 'proposed', a, b, ghost: true }); }
		}
		const handles = [...this.params.values()].filter((p) => p.frame && this._paramType(p) === 'pose').map((p) => ({ ref: p.id, param: p, at: this.toWorld(p.frame, this._paramPoint(p.id)) }));
		const dims = (A.annotations || []).filter((a) => a.measure).map((d) => {
			const pt = (v) => this.toWorld(d.frame, typeof v === 'string' ? this._paramPoint(v) : v);
			return { ...d, a: pt(d.from), b: pt(d.to) };
		});
		const xs = [], zs = [], ys = [0];
		for (const p of plates) { xs.push(p.x1, p.x2); zs.push(p.z1, p.z2); ys.push(p.top); }
		for (const o of objs) { xs.push(o.pos[0] - 1, o.pos[0] + 1); zs.push(o.pos[2] - 1, o.pos[2] + 1); ys.push(o.pos[1]); }
		this.scene = { plates, objs, objOf, plateOf, sockets, socketOf, links, wires, ghosts, ghostWires, handles, dims, bounds: { low: [Math.min(...xs), 0, Math.min(...zs)], high: [Math.max(...xs), Math.max(...ys), Math.max(...zs)] } };
		this.paths = new Map([...wires.map((w) => [w.id, this._wirePath(w)]), ...links.map((l) => [l.id, this._linkPath(l)])]);
		this.ends = new Map([...wires.map((w) => [w.id, [w.from.card, w.to.card]]), ...links.map((l) => [l.id, [l.from, l.to]])]);
	}
	_paramType(p) { const owner = this.scene && this.scene.objOf ? null : null; const kindId = this._ownerKind(p.owner); const def = kindId && this.C.kinds[kindId].parameters.items.find((q) => q.id === p.parameter); return def ? def.type : null; }
	_ownerKind(ref) {
		const A = this.A, b = (A.bodies || []).find((q) => q.id === ref); if (b) return b.kind;
		const s = (A.annotations || []).find((q) => q.id === ref); if (s) return s.kind;
		const c = A.cards.find((q) => q.id === ref); if (c) return c.kind;
		const [card, cell] = ref.split(':'), circuit = A.circuits.find((q) => q.card === card);
		const found = circuit && circuit.scenarios.flatMap((q) => q.cells).find((q) => q.id === cell);
		return found ? found.kind : null;
	}

	_buildSheet() {
		const C = this.C, Sp = C.specimen, objs = [], plates = [], sockets = [];
		let x = 0, z = 0, rowDepth = 0, col = 0, width = 0;
		const widths = [];
		C.families.forEach((f, i) => {
			const ids = Object.keys(f.kinds), cols = Math.min(ids.length, Sp.columns), rows = Math.ceil(ids.length / cols);
			const w = cols * Sp.gap[0] + Sp.margin * 2, d = rows * Sp.gap[1] + Sp.margin * 2 + Sp.room * 0.4;
			if (col === Sp.across) { col = 0; x = 0; z += rowDepth + Sp.gutter[1]; rowDepth = 0; }
			widths[col] = Math.max(widths[col] || 0, w);
			const x0 = col === 0 ? 0 : widths.slice(0, col).reduce((a, b) => a + b + Sp.gutter[0], 0);
			plates.push({ ref: `family:${f.family}`, type: 'family', label: f.label, value: false, x1: x0, x2: x0 + w, z1: z, z2: z + d, bottom: 0, top: this.E.nest.step, tint: i % C.tints.length, depth: 0 });
			ids.forEach((id, j) => {
				const pos = [x0 + Sp.margin + (j % cols + 0.5) * Sp.gap[0], this.E.nest.step, z + Sp.margin + (Math.floor(j / cols) + 0.5) * Sp.gap[1]];
				objs.push({ ref: `kind:${id}`, type: 'kind', kind: id, label: C.kinds[id].label, value: false, pos, yaw: 0, depth: 1, tint: i % C.tints.length, standing: C.kinds[id].standing });
				for (const kp of C.kinds[id].ports) sockets.push({ ref: `kind:${id}.${kp.id}`, port: kp.id, role: kp.role, at: add(pos, kp.at), dir: kp.role === 'input' ? -1 : 1, owner: `kind:${id}`, kp, base: pos[1] });
			});
			rowDepth = Math.max(rowDepth, d); col += 1; width = Math.max(width, x0 + w);
		});
		const xs = plates.flatMap((p) => [p.x1, p.x2]), zs = plates.flatMap((p) => [p.z1, p.z2]);
		this.F = new Map(); this.params = new Map(); this.paramBy = new Map();
		this.scene = { plates, objs, objOf: new Map(objs.map((o) => [o.ref, o])), plateOf: new Map(), sockets, socketOf: new Map(sockets.map((s) => [s.ref, s])), links: [], wires: [], ghosts: [], ghostWires: [], handles: [], dims: [], bounds: { low: [Math.min(...xs), 0, Math.min(...zs)], high: [Math.max(...xs), 2, Math.max(...zs)] } };
		this.paths = new Map(); this.ends = new Map();
	}

	/* ---------------------------------------------------------------- paths: wires leave and reach a socket straight, links arc */
	_wirePath(w) {
		const W = this.E.wires, R = this.E.sockets.reach, p0 = w.a.at, q0 = w.b.at, p1 = add(p0, [R * w.a.dir, 0, 0]), q1 = add(q0, [R * w.b.dir, 0, 0]);
		if (this.E.paths.route === 'base') {
			// Down from the socket to its part's base, along to the next part's base, up into its socket.
			const off = this.E.paths.offset, a = [p1[0], (w.a.base == null ? p1[1] : w.a.base) + off, p1[2]], b = [q1[0], (w.b.base == null ? (w.a.base == null ? q1[1] : w.a.base) : w.b.base) + off, q1[2]];
			return [p0, p1, ...this._straight(a, b, W.segments), q1, q0];
		}
		const d = Math.hypot(q1[0] - p1[0], q1[2] - p1[2]), h = Math.min(W.liftMax, d * W.lift), pts = [p0];
		for (let i = 0; i <= W.segments; i++) { const t = i / W.segments; pts.push([p1[0] + (q1[0] - p1[0]) * t, p1[1] + (q1[1] - p1[1]) * t + Math.sin(t * PI) * h, p1[2] + (q1[2] - p1[2]) * t]); }
		pts.push(q0);
		return pts;
	}
	_straight(a, b, n) { const pts = []; for (let i = 0; i <= n; i++) pts.push(add(a, scale(sub(b, a), i / n))); return pts; }
	_linkPath(l) {
		if (this.E.paths.route === 'base' && l.ea && l.eb) {
			// From one part's base to the next: each end starts beyond its stand, just above the surface the part stands on.
			const off = this.E.paths.offset, d = [l.eb.at[0] - l.ea.at[0], l.eb.at[2] - l.ea.at[2]], len = Math.hypot(d[0], d[1]) || 1, u = [d[0] / len, d[1] / len];
			const ca = Math.min(l.ea.clear, len * 0.4), cb = Math.min(l.eb.clear, len * 0.4);
			return this._straight([l.ea.at[0] + u[0] * ca, l.ea.at[1] + off, l.ea.at[2] + u[1] * ca], [l.eb.at[0] - u[0] * cb, l.eb.at[1] + off, l.eb.at[2] - u[1] * cb], this.E.wires.segments);
		}
		const L = this.E.links, n = this.E.wires.segments, d = Math.hypot(l.b[0] - l.a[0], l.b[2] - l.a[2]), h = Math.min(L.liftMax, d * L.lift), pts = [];
		for (let i = 0; i <= n; i++) { const t = i / n; pts.push([l.a[0] + (l.b[0] - l.a[0]) * t, l.a[1] + (l.b[1] - l.a[1]) * t + Math.sin(t * PI) * h, l.a[2] + (l.b[2] - l.a[2]) * t]); }
		return pts;
	}
	_length(pts) { let s = 0; for (let i = 1; i < pts.length; i++) s += len3(sub(pts[i], pts[i - 1])); return s; }
	_at(pts, t) {
		const total = this._length(pts); let want = clamp(t, 0, 1) * total;
		for (let i = 1; i < pts.length; i++) { const seg = len3(sub(pts[i], pts[i - 1])); if (want <= seg || i === pts.length - 1) return add(pts[i - 1], scale(sub(pts[i], pts[i - 1]), seg ? clamp(want / seg, 0, 1) : 0)); want -= seg; }
		return pts[pts.length - 1];
	}

	/* ---------------------------------------------------------------- drawing */
	_paint(parts, foot, yaw, o = {}) {
		const Y = !o.world && yaw ? Ry(yaw) : null;
		for (const p of parts) {
			let m = o.pre ? mul(o.pre, p.m) : p.m;
			if (o.world) m = mul(o.world, m);
			else { m = (Y ? mul(Y, m) : m).slice(); m[12] += foot[0]; m[13] += foot[1]; m[14] += foot[2]; }
			let color = o.dim ? p.dim : p.color;
			if (o.toward) color = blend(color, o.toward, o.amount);
			this._draw(p.mesh, m, color, Math.min(1, p.glow + (o.glow || 0)), o.alpha == null ? 1 : o.alpha);
		}
	}
	_part(p, tint) { return { mesh: this._shape(p), m: mul(mul(T(p.at), Rxyz(p.rotate)), S(p.size)), color: this._color(p.color, tint), glow: p.glow || 0 }; }
	_polyline(pts, st, o = {}) {
		const color = o.rgb || this.C.palette[st.color], alpha = Math.min(1, st.opacity * (o.alpha == null ? 1 : o.alpha)), width = st.width * (o.wide || 1);
		if (!st.dash) { for (let i = 1; i < pts.length; i++) this._tube(pts[i - 1], pts[i], width, color, alpha); return; }
		const [on, off] = st.dash, period = on + off;
		let s = 0;
		for (let i = 1; i < pts.length; i++) {
			const a = pts[i - 1], b = pts[i], seg = len3(sub(b, a));
			let u = 0;
			while (u < seg - 1e-6) {
				const phase = (s + u) % period, inOn = phase < on - 1e-6, step = Math.max(1e-4, Math.min(seg - u, inOn ? on - phase : period - phase));
				if (inOn) this._tube(add(a, scale(sub(b, a), u / seg)), add(a, scale(sub(b, a), (u + step) / seg)), width, color, alpha);
				u += step;
			}
			s += seg;
		}
	}
	_podiums() {
		const C = this.C, P = C.plates, sel = this.V.selected;
		for (const p of this.scene.plates) {
			const tint = C.palette[C.tints[p.tint]], h = Math.max(P.thickness, p.top - p.bottom), dim = this._dimmed(p.ref);
			const color = blend(C.palette[P.base], tint, P.tintMix * (p.type === 'bay' ? 2.2 : 1));
			this._draw('box', mul(T([(p.x1 + p.x2) / 2, p.top - h / 2 - P.sink, (p.z1 + p.z2) / 2]), S([p.x2 - p.x1, h, p.z2 - p.z1])), dim ? blend(color, C.palette[C.dim.toward], C.dim.amount) : color);
			const y = p.top + P.outlineLift, ring = [p.x1, y, p.z1, p.x2, y, p.z1, p.x2, y, p.z1, p.x2, y, p.z2, p.x2, y, p.z2, p.x1, y, p.z2, p.x1, y, p.z2, p.x1, y, p.z1];
			if (sel === p.ref) { const s = C.palette.selection; for (let i = 0; i < ring.length; i += 6) this._tube(ring.slice(i, i + 3), ring.slice(i + 3, i + 6), 2.2, s, 0.95); }
			else this._lines(ring, tint, dim ? P.outlineOpacity * 0.4 : P.outlineOpacity);
		}
		// Tethers: in the exploded view, what floats above a plate stays tied to it.
		if (this.V.explode > 0.01) for (const o of this.scene.objs) {
			if (!o.depth || o.type === 'body' || o.type === 'space') continue;
			const p = this.scene.plates.find((q) => q.card && q.top < o.pos[1] - 1e-3 && o.pos[0] >= q.x1 && o.pos[0] <= q.x2 && o.pos[2] >= q.z1 && o.pos[2] <= q.z2 && q.depth === o.depth - 1);
			if (p) this._lines([o.pos[0], p.top, o.pos[2], o.pos[0], o.pos[1], o.pos[2]], C.palette[C.tints[o.tint]], 0.35 * this.V.explode);
		}
	}
	_dimmed(ref) {
		const V = this.V;
		if (V.entered) { const inside = ref === V.entered || ref.startsWith(`${V.entered}:`) || (this.scene.objOf.get(ref) && this.scene.objOf.get(ref).card && (this.scene.objOf.get(ref).card.within === V.entered || this.scene.objOf.get(ref).card.id === V.entered)); return !inside; }
		return false;
	}
	_objectsE() {
		const C = this.C, L = this.E.lights, V = this.V, exchange = new Set(this.dots.flatMap((d) => this.ends.get(d.ref) || []));
		for (const o of this.scene.objs) {
			// A carried part leaves its stand where it was declared; its rings stay at the stand too.
			const dim = this._dimmed(o.ref), foot = o.home || o.pos;
			if (o.type !== 'space') this._paint(this._parts('base', [C.base.disc, C.base.pedestal], o.tint), foot, 0, { dim });
			const light = V.lights[o.ref], live = exchange.has(o.ref), shown = live ? (light && light !== 'idle' ? light : L.exchange) : null;
			if (V.selected === o.ref) this._paint(this._parts('selected', C.selected, o.tint), foot, 0);
			else if (shown && shown !== 'idle') { const st = L.states[shown]; this._paint([this._part({ mesh: 'ring', at: L.ring.at, size: L.ring.size, color: st.color, glow: st.glow }, C.palette[C.tints[o.tint]])], foot, 0); }
			this._paintLook(o, { dim, world: o.world || null });
		}
	}
	_paintLook(o, opts, at = o.pos) {
		for (const g of this._look(o)) {
			let pre = g.joint ? this._chain(g.op ? { kind: g.op.kind, ref: g.op.ref } : o, g.joint) : null;
			if (g.op) { const place = mul(T(g.op.at), S([g.op.k, g.op.k, g.op.k])); pre = pre ? mul(place, pre) : place; }
			this._paint(this._parts(g.key, g.list, g.tint), at, o.yaw, { ...opts, pre, glow: g.op ? g.op.glow : 0 });
		}
	}
	_socketsE() {
		const E = this.E, sel = this.V.selected, draft = this.V.draft;
		for (const s of this.scene.sockets) {
			const owner = s.card || s.cell || s.ref.split('.')[0], dim = this._dimmed(owner), lit = sel === owner || sel === s.ref || (draft && draft.from && draft.from === s.ref);
			const parts = this._parts(`s:${s.role}`, E.sockets[s.role].parts, 0);
			this._paint(parts, s.at, s.dir > 0 ? 0 : 180, { dim: dim && !lit, toward: lit ? this.C.palette.white : null, amount: 0.25 });
		}
	}
	/* How a path is drawn now: its own kind or state, as lit, selected or idle as the traffic on it says. */
	_traffic(st, id, touched) {
		const P = this.E.paths, t = this.lit && this.lit.has(id) ? P.active : touched ? P.selected : P.idle;
		return { st: { ...st, width: st.width * t.width, opacity: Math.min(1, st.opacity * t.opacity) }, rgb: t.toward ? blend(this.C.palette[st.color], this.C.palette[t.toward], t.amount) : null };
	}
	_wiresE() {
		const W = this.E.wires.states, sel = this.V.selected;
		this.lit = new Set(this.dots.map((d) => d.ref));
		for (const w of this.scene.wires) {
			const dim = this._dimmed(w.from.card) && this._dimmed(w.to.card), touched = sel === w.id || sel === w.from.card || sel === w.to.card, look = this._traffic(W[w.state], w.id, touched);
			this._polyline(this.paths.get(w.id), look.st, { rgb: look.rgb, alpha: dim ? 0.35 : 1 });
		}
		for (const w of this.scene.ghostWires) this._polyline(this._wirePath(w), W.proposed);
		const d = this.V.draft;
		if (d && d.from && d.to) { const a = this.scene.socketOf.get(d.from); if (a) this._polyline(this._wirePath({ a, b: { at: d.to, dir: -a.dir } }), W.unchecked, { alpha: 0.8 }); }
	}
	_linksE() {
		const K = this.E.links.kinds, E = this.C.edges, sel = this.V.selected;
		for (const l of this.scene.links) {
			const pts = this.paths.get(l.id), touched = !!sel && (l.from === sel || l.to === sel || l.id === sel), dim = this._dimmed(l.from) && this._dimmed(l.to), look = this._traffic(K[l.kind], l.id, touched), st = look.st, alpha = dim ? 0.3 : 1;
			this._polyline(pts, st, { rgb: look.rgb, alpha });
			const tip = this._at(pts, E.arrow.at), back = this._at(pts, E.arrow.before), dir = norm(sub(tip, back)), side = norm(cross(dir, [0, 1, 0])), base = sub(tip, scale(dir, E.arrow.length));
			for (const s of [1, -1]) this._tube(add(base, scale(side, E.arrow.half * s)), tip, st.width, look.rgb || this.C.palette[st.color], Math.min(1, st.opacity * alpha));
		}
	}
	_framesE() {
		if (!this.V.frames || !this.F) return;
		const Fr = this.E.frames, P = this.C.palette;
		for (const f of this.F.values()) {
			for (const [axis, v] of [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, 1]]]) this._tube(f.origin, add(f.origin, scale(turn(f.yaw, v), Fr.length)), Fr.width, P[Fr.axes[axis].color], Fr.opacity);
			this._draw('sphere', mul(T(f.origin), S([Fr.origin.radius, Fr.origin.radius, Fr.origin.radius])), P[Fr.origin.color], 0.6);
		}
	}
	_dimsE() {
		const D = this.E.dimensions, color = this.C.palette[D.color];
		for (const d of this.scene.dims) {
			const up = [0, D.rise, 0], a = add(d.a, up), b = add(d.b, up);
			this._tube(d.a, a, D.width * 0.6, color, D.opacity * 0.6); this._tube(d.b, b, D.width * 0.6, color, D.opacity * 0.6);
			this._tube(a, b, D.width, color, D.opacity);
			for (const p of [a, b]) this._tube(add(p, [0, -D.tick, 0]), add(p, [0, D.tick, 0]), D.width, color, D.opacity);
		}
	}
	_handlesE() { const H = this.E.handles; for (const h of this.scene.handles) this._paint(this._parts('h:pose', H.pose.parts, 0), h.at, 0, { toward: this.V.selected === h.ref ? this.C.palette.white : null, amount: 0.3 }); }
	_glass() {
		const C = this.C, Vo = this.E.volumes, G = this.E.ghost, toward = C.palette[G.toward];
		if (this.gl) this.gl.depthMask(false);
		for (const o of this.scene.ghosts) this._paintLook(o, { alpha: G.opacity, toward, amount: G.amount });
		for (const o of this.scene.objs) {
			const k = this.C.kinds[o.kind]; if (!k.volumes) continue;
			const tint = C.palette[C.tints[o.tint]], sel = this.V.selected === o.ref, dim = this._dimmed(o.ref);
			for (const v of k.volumes) {
				let at = v.at, size = v.size;
				const sized = v.sizedBy && this.paramBy && this.paramBy.get(`${o.ref}|${v.sizedBy}`);
				if (sized) { size = this._paramPoint(sized.id).map((x) => Math.abs(x) * this.E.world.metre); at = [v.at[0], v.at[1] - v.size[1] / 2 + size[1] / 2, v.at[2]]; }
				let local = mul(mul(T(at), Rxyz(v.rotate)), S(size));
				if (v.joint) local = mul(this._chain(o, v.joint), local);
				const m = mul(T(o.pos), mul(Ry(o.yaw), local)), color = this._color(v.color, tint);
				this._draw(this._shape(v), m, color, 0.15, (v.opacity + (sel ? Vo.selected : 0)) * (dim ? 0.4 : 1));
			}
		}
		if (this.gl) this.gl.depthMask(true);
	}
	_dotsE() {
		const D = this.C.dot;
		const ride = this.E.paths.route === 'base' ? D.radius : 0;
		for (const d of this.dots) { const pts = this.paths.get(d.ref); if (!pts) continue; const p = add(this._at(pts, d.t), [0, ride, 0]); this._draw('sphere', mul(T(p), S([D.radius, D.radius, D.radius])), this.C.palette[D.color], 0.7); this._draw('sphere', mul(T(p), S([D.radius * D.coreScale, D.radius * D.coreScale, D.radius * D.coreScale])), this.C.palette[D.core], 1); }
	}
	render() {
		if (this.disposed || this.lost || !this.scene.bounds || !this.host.isConnected || !this.host.offsetWidth || !this.host.offsetHeight) return;
		this.dirty = false;
		if ((this.width < this.E.labels.narrow) !== this._narrow) { this._narrow = this.width < this.E.labels.narrow; this._labels(); }
		const { tilt, az, dist, px, py } = this.cam, view = this._view(tilt, az, dist, this.target);
		this.eye = view.eye; this.vp = this._pan(view.vp, px, py);
		if (this.software) { this._softwareFaces = []; this._softwareBack = []; this._back = true; } else { const g = this.gl; g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.useProgram(this.program); g.uniform3fv(this.loc.uEye, this.eye); }
		if (this.carried.size) this._carryAll();
		if (this.joints.size || this._socketsMoved) this._rideSockets();
		this._floor(); this._podiums(); this._back = false;
		this.lit = new Set(this.dots.map((d) => d.ref));
		this._linksE(); this._wiresE(); this._objectsE(); this._socketsE(); this._framesE(); this._dimsE(); this._handlesE(); this._dotsE(); this._glass();
		if (this.software) this._paintSoftware();
		this._place();
	}

	/* ---------------------------------------------------------------- labels over the scene */
	_labels() {
		const doc = document, S0 = this.scene, V = this.V, E = this.E;
		const el = (tag, cls, text, value) => { const e = doc.createElement(tag); e.className = cls; if (text != null) e.textContent = text; if (value) e.setAttribute('data-ee-value', ''); return e; };
		const narrow = this.width < E.labels.narrow, shown = V.labels !== false;
		// Labels off (the labels tool): nothing is drawn over the scene; the inspector and the outline still name every part.
		const names = shown ? S0.objs.filter((o) => (V.selected === o.ref || (!narrow && (E.labels.names === 'all' || !V.entered || !this._dimmed(o.ref))))) : [];
		const plates = shown ? S0.plates : [];
		const tags = [];
		const chosen = shown && V.selected;
		if (chosen) for (const s of S0.sockets) if ((s.card || s.cell || s.ref.split('.')[0]) === chosen && s.contractId) tags.push({ key: `p:${s.ref}`, kind: 'port', at: s.at, text: s.contractId, value: true, role: s.role });
		if (shown && V.frames && this.F) for (const f of this.F.values()) { tags.push({ key: `f:${f.id}`, kind: 'frame', at: f.origin, text: f.label }); for (const [axis, v] of [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, 1]]]) tags.push({ key: `a:${f.id}:${axis}`, kind: 'axis', at: add(f.origin, scale(turn(f.yaw, v), E.frames.length * 1.12)), text: E.frames.axes[axis].label, axis }); }
		if (shown) for (const d of S0.dims) tags.push({ key: `d:${d.id}`, kind: 'dim', at: add(scale(add(d.a, d.b), 0.5), [0, E.dimensions.rise, 0]), text: d.label, measure: d.id });
		const key = JSON.stringify([names.map((o) => o.ref + o.type), plates.map((p) => p.ref), tags.map((t) => t.key), V.selected]);
		if (key === this.labelKey) return;
		this.labelKey = key;
		this.overlay.replaceChildren(); this.pills = []; this.tagEls = []; this.plateEls = [];
		const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'ee-leaders'); svg.setAttribute('aria-hidden', 'true'); this.overlay.append(svg); this.leaderSVG = svg;
		for (const p of plates) {
			const e = el('button', `ee-plate-label ee-${p.type}`); e.type = 'button'; e.dataset.ref = p.ref;
			e.append(el('span', 'ee-plate-name', p.label, p.value)); e.style.setProperty('--ee-tint', this._css(this.C.palette[this.C.tints[p.tint]]));
			e.addEventListener('click', () => this.options.onSelect && this.options.onSelect(p.ref));
			this.overlay.append(e); this.plateEls.push({ p, e });
		}
		for (const o of names) {
			const b = el('button', 'ee-pill'); b.type = 'button'; b.dataset.ref = o.ref; b.dataset.type = o.type;
			b.append(el('span', 'ee-pill-name', o.label, o.value), el('small', 'ee-pill-kind', this.C.kinds[o.kind].label));
			if (this.C.kinds[o.kind].standing === 'proposed') b.classList.add('is-proposed');
			b.addEventListener('click', () => this.options.onSelect && this.options.onSelect(o.ref));
			const line = doc.createElementNS(svg.namespaceURI, 'line'), tip = doc.createElementNS(svg.namespaceURI, 'circle');
			const tint = this._css(this.C.palette[this.C.tints[o.tint]]); line.setAttribute('stroke', tint); tip.setAttribute('fill', tint); svg.append(line, tip);
			this.overlay.append(b); this.pills.push({ o, b, line, tip });
		}
		for (const t of tags) {
			const e = el('div', `ee-tag ee-tag-${t.kind}`);
			if (t.kind === 'dim') { e.append(el('span', 'ee-tag-label', t.text)); const v = el('b', 'ee-tag-value', '', true); e.append(v); t.valueEl = v; }
			else e.append(el('span', 'ee-tag-label', t.text, t.value));
			if (t.axis) e.dataset.axis = t.axis;
			if (t.role) e.dataset.role = t.role;
			this.overlay.append(e); this.tagEls.push({ t, e });
		}
		this._pillState();
	}
	_css(c) { return `rgb(${c.map((v) => Math.round(clamp(v, 0, 1) * 255)).join(',')})`; }
	_pillState() {
		for (const { o, b } of this.pills || []) { b.classList.toggle('is-selected', this.V.selected === o.ref); b.classList.toggle('is-dim', this._dimmed(o.ref)); b.setAttribute('aria-pressed', String(this.V.selected === o.ref)); }
		for (const { p, e } of this.plateEls || []) { e.classList.toggle('is-selected', this.V.selected === p.ref); e.classList.toggle('is-dim', this._dimmed(p.ref)); }
	}
	_place() {
		const W = this.width, H = this.height, show = (e, on) => { e.style.display = on ? '' : 'none'; };
		this._pillState();
		this.leaderSVG.setAttribute('viewBox', `0 0 ${W} ${H}`);
		const taken = [];
		for (const { p, e } of this.plateEls) { const q = this._project([p.x1, p.top, p.z2]); const on = !!q && q.x > -40 && q.x < W - 30 && q.y > 0 && q.y < H - 8; show(e, on); if (on) { e.style.left = q.x + 'px'; e.style.top = q.y + 'px'; } }
		for (const { t, e } of this.tagEls) {
			const q = this._project(t.at), on = !!q && q.x > 0 && q.x < W && q.y > 0 && q.y < H;
			show(e, on); if (!on) continue;
			if (t.valueEl) { const m = this.measure(t.measure); t.valueEl.textContent = `${m.value} ${m.unit}`; }
			e.style.left = q.x + 'px'; e.style.top = q.y + 'px';
			taken.push({ l: q.x - e.offsetWidth / 2 - 3, r: q.x + e.offsetWidth / 2 + 3, t: q.y - e.offsetHeight / 2 - 3, b: q.y + e.offsetHeight / 2 + 3 });
		}
		const sel = this.V.selected, ordered = this.pills.slice().sort((a, b) => (a.o.ref === sel ? -1 : 0) - (b.o.ref === sel ? -1 : 0));
		for (const { o, b, line, tip } of ordered) {
			const p = this._project(add(o.pos, [0, this._kindHeight(o.kind), 0])), foot = this._project(add(o.pos, [0, this._kindHeight(o.kind) * 0.55, 0]));
			if (!p || !foot || p.x < 0 || p.x > W || p.y < 0 || p.y > H) { show(b, false); show(line, false); show(tip, false); continue; }
			show(b, true);
			const w = b.offsetWidth || 110, h = b.offsetHeight || 24, want = p.y - 6, side = Math.min(80, w * 0.6 + 10);
			let best = null;
			for (const [dx, dy] of [[0, 0], [0, -h - 6], [-side, 0], [side, 0], [-side, -h - 6], [side, -h - 6], [0, h + 12], [-side, h + 8], [side, h + 8]]) {
				const x = clamp(p.x + dx, w / 2 + 6, Math.max(w / 2 + 6, W - w / 2 - 6)), y = clamp(want + dy, h + 8, H - 12), box = { l: x - w / 2 - 3, r: x + w / 2 + 3, t: y - h - 3, b: y + 3 };
				let overlap = 0;
				for (const r of taken) overlap += Math.max(0, Math.min(box.r, r.r) - Math.max(box.l, r.l)) * Math.max(0, Math.min(box.b, r.b) - Math.max(box.t, r.t));
				const score = overlap * 4 + Math.hypot(x - p.x, y - want) + (dy > 0 ? 18 : 0);
				if (!best || score < best.score) best = { x, y, box, score };
			}
			taken.push(best.box);
			b.style.left = best.x + 'px'; b.style.top = best.y + 'px'; b.style.zIndex = String(o.ref === sel ? 100 : Math.max(3, Math.round(90 - p.depth)));
			const ex = clamp(foot.x, best.x - w / 2 + 5, best.x + w / 2 - 5), ey = clamp(foot.y, best.y - h + 3, best.y - 2), far = Math.hypot(ex - foot.x, ey - foot.y) > 11;
			show(line, far); show(tip, far);
			if (far) { line.setAttribute('x1', foot.x); line.setAttribute('y1', foot.y); line.setAttribute('x2', ex); line.setAttribute('y2', ey); tip.setAttribute('cx', foot.x); tip.setAttribute('cy', foot.y); }
		}
	}

	/* ---------------------------------------------------------------- the camera */
	_points(only) {
		const S0 = this.scene, pts = [], list = only == null ? null : [].concat(only);
		const inside = (ref) => !list || list.some((x) => ref === x || ref.startsWith(`${x}:`) || ref.startsWith(`${x}.`) || (S0.objOf.get(ref) && S0.objOf.get(ref).card && S0.objOf.get(ref).card.within === x));
		for (const p of S0.plates) if (inside(p.ref)) for (const x of [p.x1, p.x2]) for (const z of [p.z1, p.z2]) pts.push([x, p.top, z]);
		// An object is framed with its foot's corners and the room its name needs; a proposal's ghosts are framed too.
		const foot = this.C.base.pedestal.size[0];
		for (const o of [...S0.objs, ...(only ? [] : S0.ghosts)]) if (inside(o.ref)) { for (const dx of [-foot, foot]) for (const dz of [-foot, foot]) pts.push(add(o.pos, [dx, 0, dz])); pts.push(add(o.pos, [0, this._kindHeight(o.kind) + this.C.camera.fit.headroom, 0])); }
		return pts.length ? pts : [[0, 0, 0]];
	}
	fit(tilt, az, only) {
		const K = this.C.camera, pts = this._points(only);
		const lo = [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.min(...pts.map((p) => p[2]))], hi = [Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[2]))];
		const target = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
		const extent = (dist) => {
			const { vp } = this._view(tilt, az, dist, target);
			let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
			for (const p of pts) { const q = this._pt(vp, p); if (!q) return { w: Infinity, h: Infinity }; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
			return { w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
		};
		let lo2 = 1, hi2 = 800;
		for (let i = 0; i < 34; i++) { const mid = (lo2 + hi2) / 2, e = extent(mid); if (e.w <= this.width * K.fit.width && e.h <= this.height * K.fit.height) hi2 = mid; else lo2 = mid; }
		const e = extent(hi2);
		if (!only) this.fitDist = hi2;
		this.target = target;
		return { tilt, az, dist: hi2, px: this.width / 2 - e.cx, py: this.height / 2 - e.cy };
	}
	preset(name) { const p = this.C.camera.presets[name]; return this.fit(p.tilt, p.azimuth); }
	fitTo(ref) { return this.fit(this.cam.tilt, this.cam.az, ref); }

	/* ---------------------------------------------------------------- picking and dragging */
	pick(x, y) {
		const S0 = this.scene, E = this.E, near = (p, r) => { const q = this._project(p); return q ? { d: Math.hypot(x - q.x, y - q.y), q } : null; };
		let best = null;
		const consider = (hit, d, r) => { if (d < r && (!best || d < best.d)) best = { ...hit, d }; };
		for (const h of S0.handles) { const n = near(h.at, 0); if (n) consider({ type: 'handle', ref: h.ref }, n.d, E.handles.grab); }
		if (best) return best;
		for (const s of S0.sockets) { const n = near(s.at, 0); if (n) consider({ type: 'port', ref: s.ref, card: s.card || null, cell: s.cell || null, port: s.port, role: s.role }, n.d, E.pick.port); }
		if (best) return best;
		for (const o of S0.objs) { const n = near(add(o.pos, [0, this._kindHeight(o.kind) * 0.45, 0]), 0); if (n) consider({ type: o.type, ref: o.ref }, n.d + n.q.depth * 0.3, clamp(this.height / n.q.depth * 1.2, 18, E.pick.object)); }
		if (best) return best;
		const segHit = (pts) => { let m = Infinity; let prev = this._project(pts[0]); for (let i = 1; i < pts.length; i++) { const q = this._project(pts[i]); if (prev && q) { const vx = q.x - prev.x, vy = q.y - prev.y, l2 = vx * vx + vy * vy || 1, t = clamp(((x - prev.x) * vx + (y - prev.y) * vy) / l2, 0, 1); m = Math.min(m, Math.hypot(x - prev.x - vx * t, y - prev.y - vy * t)); } prev = q; } return m; };
		for (const w of S0.wires) consider({ type: 'wire', ref: w.id }, segHit(this.paths.get(w.id)), 7);
		for (const l of S0.links) consider({ type: 'link', ref: l.id }, segHit(this.paths.get(l.id)), 6);
		if (best) return best;
		for (const p of S0.plates) {
			const c = [[p.x1, p.top, p.z1], [p.x2, p.top, p.z1], [p.x2, p.top, p.z2], [p.x1, p.top, p.z2]].map((v) => this._project(v));
			if (c.some((q) => !q)) continue;
			let inside = false; for (let i = 0, j = 3; i < 4; j = i++) if ((c[i].y > y) !== (c[j].y > y) && x < (c[j].x - c[i].x) * (y - c[i].y) / (c[j].y - c[i].y) + c[i].x) inside = !inside;
			if (inside && (!best || p.depth > best.depthOf)) best = { type: p.type === 'family' ? 'family' : 'plate', ref: p.ref, d: 0, depthOf: p.depth };
		}
		return best;
	}
	/* The point of the plane y = h under a point of the viewport. */
	floorAt(x, y, h = 0) {
		const K = this.C.camera, f = Math.tan(K.fov / 2), aspect = this.width / this.height;
		const nx = (2 * x / this.width - 1) - 2 * this.cam.px / this.width, ny = (1 - 2 * y / this.height) + 2 * this.cam.py / this.height;
		const z = norm(sub(this.eye, this.target)), xa = norm(cross([0, 1, 0], z)), ya = cross(z, xa);
		const dir = norm(add(add(scale(z, -1), scale(xa, nx * f * aspect)), scale(ya, ny * f)));
		if (Math.abs(dir[1]) < 1e-6) return null;
		const t = (h - this.eye[1]) / dir[1];
		return t > 0 ? [this.eye[0] + dir[0] * t, this.eye[2] + dir[2] * t] : null;
	}
	dragCard(ref, x, y) { const o = this.scene.objOf.get(ref) || this.scene.plateOf.get(ref), h = o.pos ? o.pos[1] : o.top, p = this.floorAt(x, y, h); return p && [snapTo(p[0], this.E.drag.snap), snapTo(p[1], this.E.drag.snap)]; }
	dragBody(id, x, y) {
		const b = this.scene.objOf.get(id), p = this.floorAt(x, y, b.pos[1]); if (!p) return null;
		const frame = b.body ? b.body.frame : b.space.frame, m = this.toFrame(frame, [p[0], b.pos[1], p[1]]), step = this.E.drag.snap / this.E.world.metre;
		const was = this.V.moved[id] || (b.body || b.space).at;
		return [snapTo(m[0], step), was[1], snapTo(m[2], step)];
	}
	dragHandle(id, x, y) {
		const h = this.scene.handles.find((q) => q.ref === id), p = this.floorAt(x, y, h.at[1]); if (!p) return null;
		const m = this.toFrame(h.param.frame, [p[0], h.at[1], p[1]]), was = this._paramPoint(id);
		return [snapTo(m[0], 0.001), was[1], snapTo(m[2], 0.001)];
	}

	/* ---------------------------------------------------------------- flows: one dot that splits at a fork and rejoins */
	plan(flowId, waits = []) {
		const f = this.A.flows.find((q) => q.id === flowId), F = this.E.flow, steps = [];
		let t = 0;
		for (const refs of f.steps) {
			const items = refs.filter((ref) => this.paths.has(ref)).map((ref) => { const w = this.scene.wires.find((q) => q.id === ref), l = this.scene.links.find((q) => q.id === ref); return { ref, from: w ? w.from.card : l.from, to: w ? w.to.card : l.to, length: this._length(this.paths.get(ref)) }; });
			if (!items.length) continue;
			const dur = Math.max(...items.map((i) => i.length)) / F.speed;
			const hold = Math.max(0, ...waits.filter((w) => items.some((i) => i.ref === w.after)).map((w) => w.seconds));
			steps.push({ items, start: t, end: t + dur, hold }); t += dur + F.dwell + hold;
		}
		return { steps, period: t + F.rest };
	}

	/* ---------------------------------------------------------------- read back */
	parts() {
		const S0 = this.scene;
		return [...S0.plates.map((p) => ({ ref: p.ref, type: p.type, label: p.label, depth: p.depth })), ...S0.objs.map((o) => ({ ref: o.ref, type: o.type, kind: o.kind, kindLabel: this.C.kinds[o.kind].label, label: o.label, depth: o.depth, standing: this.C.kinds[o.kind].standing, parts: this._look(o).reduce((t, g) => t + this._expand(g.list).length, 0), ...(this.rigOf(o.ref) ? { pose: this.pose(o.ref) } : {}), ...(o.world ? { carried: o.pos.map((v) => Math.round(v * 1000) / 1000) } : {}) })), ...S0.wires.map((w) => ({ ref: w.id, type: 'wire', state: w.state })), ...S0.links.map((l) => ({ ref: l.id, type: 'link', kind: l.kind }))];
	}
	measure(id) {
		const d = this.scene.dims.find((q) => q.id === id), metres = len3(sub(d.b, d.a)) / this.E.world.metre;
		return { value: d.unit === 'mm' ? Math.round(metres * 1000) : Math.round(metres * 1000) / 1000, unit: d.unit };
	}
	screen(ref) {
		const o = this.scene.objOf.get(ref), p = this.scene.plateOf.get(ref), s = this.scene.socketOf.get(ref);
		const at = o ? add(o.pos, [0, this._kindHeight(o.kind) * 0.5, 0]) : p ? [(p.x1 + p.x2) / 2, p.top, (p.z1 + p.z2) / 2] : s ? s.at : null;
		const q = at && this.vp && this._project(at); return q ? { x: q.x, y: q.y } : null;
	}
	snapshot() { const S0 = this.scene; return { renderer: this.renderer, plates: S0.plates.length, objects: S0.objs.length, sockets: S0.sockets.length, wires: S0.wires.length, links: S0.links.length, camera: { ...this.cam }, zoom: this.fitDist / this.cam.dist, selected: this.V.selected, entered: this.V.entered, explode: this.V.explode, joints: Object.fromEntries(this.joints), carried: [...this.carried.keys()], lit: [...new Set(this.dots.map((d) => d.ref))] }; }
}
window.SFXEstateRenderer = SFXEstateRenderer;
})();
