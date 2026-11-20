/* The Capability Composer's Spatial view (designs/3d-estate-engineering, approved by the owner 2026-11-20): a composition derived from a run stands as an
 * assembly on a floor you can turn. Every card is its capability's board carrying the capability's real circuit (each operation the machine of the port it
 * runs through, scaled down, on its scenario's pad, joined in declared order, with a ring where it calls another capability); the card that holds the others
 * stands them on its plate; a call is a link from the calling operation's base to the called card's base, and a binding a wire between sockets. Paths stay
 * quiet and a ring stays dark until a payload moves: Play moves one dot through the circuits, machine to machine in each one's declared order and along each
 * call to the circuit it reached and back, and each machine moves as the dot reaches it. Every board and machine wears a sticker saying what it is.
 * Built on the shared 3D layer (public/js/spatial-engine.js, SFXSpatialEngine, loaded first). The server draws the canvas, every label, leader and tag, the
 * tools and the player; this file reads the page catalog (data-ee-catalog, contracts/workbench/compose/spatial-catalog) and the view data (data-ee-view,
 * contracts/workbench/compose/spatial), builds no markup, and places, shows, marks and moves what it was given. It holds no geometry, color, setting or word:
 * all of it is the catalog's and the view's. Every selector, class, attribute and custom property it uses is declared in contracts/ui/workbench-estate-hooks.json.
 * A pick follows the part's own link (its card's inspector, ?card=), and the camera stays where the person left it for this page in this tab; the labels tool is a
 * link toggled here and by its key, and the address keeps the choice. */
(function () {
'use strict';
const doc = document, root = doc.querySelector('[data-ee-catalog]');
if (!root) return;
const stage = root.querySelector('.ee-stage[data-ee-view]');
const C = JSON.parse(root.dataset.eeCatalog), V = JSON.parse(stage.dataset.eeView);
const RAD = Math.PI / 180;
const GL = window.SFXSpatialEngine, { clamp, add, sub, scale, dot, cross, norm, blend, rgb, mul, xform, model } = GL.math;
/* A sticker on a square: its words drawn as printed (no light falls on a label), its empty pixels left out of the depth; the square facing +z, its corners
 * reading the image with the image's top at the square's top. */
const VS_IMAGE = 'attribute vec3 aPosition;attribute vec2 aUV;uniform mat4 uMVP;varying vec2 vUV;void main(){gl_Position=uMVP*vec4(aPosition,1.0);vUV=aUV;}';
const FS_IMAGE = 'precision mediump float;varying vec2 vUV;uniform sampler2D uImage;void main(){vec4 c=texture2D(uImage,vUV);if(c.a<0.01)discard;gl_FragColor=c;}';
const SQUARE = { positions: [-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, -.5, 0, .5, .5, 0, -.5, .5, 0], uv: [0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0] };
const P = C.palette, K = C.kinds, E = C.estate, CTL = C.controls, CAM = C.camera;
const mq = (q) => (window.matchMedia ? window.matchMedia(q) : { matches: false });
const reduced = mq('(prefers-reduced-motion: reduce)');
const ms = (n) => (reduced.matches ? 0 : n);
const SEL = V.selection.card || null, SEL_BINDING = V.selection.binding || null;

/* ---------------------------------------------------------------- what the server drew */
const d = (e, k) => e.dataset[k];
const by = (list, k) => new Map([...list].map((e) => [d(e, k), e]));
const pressed = (e, on) => e.setAttribute('aria-pressed', on ? 'true' : 'false');
const show = (e, on) => { if (e.hasAttribute('hidden') === on) { if (on) e.removeAttribute('hidden'); else e.setAttribute('hidden', ''); } };
const put = (e, x, y, z) => { e.style.setProperty('--ee-x', x.toFixed(1)); e.style.setProperty('--ee-y', y.toFixed(1)); if (z != null) e.style.setProperty('--ee-z', String(z)); };
const frame = root.querySelector('.ee-frame'), canvas = root.querySelector('canvas.ee-canvas'), layer = root.querySelector('.ee-labels'), leaders = root.querySelector('svg.ee-leaders');
const pill = by(root.querySelectorAll('a.ee-pill[data-ee-part]'), 'eePart'), plateEl = by(root.querySelectorAll('a.ee-plate-label[data-ee-plate]'), 'eePlate');
const line = by(root.querySelectorAll('line[data-ee-leader]'), 'eeLeader'), tip = by(root.querySelectorAll('circle[data-ee-tip]'), 'eeTip');
const tagEl = by(root.querySelectorAll('span.ee-tag[data-ee-port]'), 'eePort'), linkTag = by(root.querySelectorAll('span.ee-link-tag[data-ee-link]'), 'eeLink');
const tool = by(doc.querySelectorAll('.ee-tool[data-ee-tool]'), 'eeTool'), wbView = doc.querySelector('#wb-view');

/* ---------------------------------------------------------------- the catalog's colors and parts */
const tintOf = (i) => P[C.tints[i % C.tints.length]];
const color = (ref, tint) => (typeof ref === 'string' ? (ref === 'tint' ? tint : P[ref]) : blend(color(ref.mix[0], tint), color(ref.mix[1], tint), ref.mix[2]));
/* A part arrives packed as [mesh, at, size, color, options?], its color a name or a mix [a, b, amount]; a setting's part is the object itself. */
const unpack = (p) => (Array.isArray(p) ? { mesh: p[0], at: p[1], size: p[2], color: Array.isArray(p[3]) ? { mix: p[3] } : p[3], ...p[4] } : p);
const plain = (p) => { const { repeat, ...rest } = unpack(p); return rest; };
const expand = (list) => list.map(unpack).flatMap((p) => Array.from({ length: p.repeat ? p.repeat.count : 1 }, (_, i) => (i ? { ...p, at: p.at.map((v, j) => v + p.repeat.step[j] * i) } : p)));
const ONE = [1, 1, 1], ZERO = [0, 0, 0];
const T = (p) => model(p, ONE), S = (s) => model(ZERO, s), R = (r) => model(ZERO, ONE, r), Yaw = (deg) => R([0, deg * RAD, 0]);
const rectOf = (points, pad) => { const xs = points.map((q) => q[0]), zs = points.map((q) => q[1]); return { x1: Math.min(...xs) - pad, x2: Math.max(...xs) + pad, z1: Math.min(...zs) - pad, z2: Math.max(...zs) + pad }; };

/* ---------------------------------------------------------------- stickers: what a part is, printed on it (catalog stickers) */
/* How far a part reaches from its middle: half a box or a wedge; a round shape's radius across and half its height; a sphere's radius. */
const reachOf = (p) => (p.mesh === 'box' || p.mesh === 'wedge' ? scale(p.size, 0.5) : p.mesh === 'sphere' ? p.size : [p.size[0], p.size[1] / 2, p.size[2]]);
/* The flat front a sticker is put on, in the kind's own units: the largest front of an upright box among its fixed parts, else the front of all of them. */
const panelOf = (kindId) => {
	const parts = expand(K[kindId].object.parts);
	let best = null;
	for (const p of parts) if (p.mesh === 'box' && !(p.rotate && p.rotate.some(Boolean)) && (!best || p.size[0] * p.size[1] > best.size[0] * best.size[1])) best = p;
	if (best) return { x: best.at[0], y0: best.at[1] - best.size[1] / 2, h: best.size[1], w: best.size[0], z: best.at[2] + best.size[2] / 2 };
	const lo = [0, 1, 2].map((i) => Math.min(...parts.map((p) => p.at[i] - reachOf(p)[i]))), hi = [0, 1, 2].map((i) => Math.max(...parts.map((p) => p.at[i] + reachOf(p)[i])));
	return { x: (lo[0] + hi[0]) / 2, y0: lo[1], h: hi[1] - lo[1], w: hi[0] - lo[0], z: hi[2] };
};
/* A sticker's place on a kind (its matrix on the unit square), for a role of the catalog's stickers: standing on the panel's front, or lying on
 * the top in front of its circuit; as tall as the role says, no taller than the room, and no wider than the face, its words' proportions kept. */
const stickerOn = (kindId, role, aspect) => {
	const ST = E.stickers, R_ = ST[role], obj = K[kindId].object, M = obj.miniature, f = panelOf(kindId);
	const fit = (room, wide) => { const h = Math.min(R_.height, room * ST.fill), k = Math.min(1, wide * ST.width / (h * aspect)); return [h * aspect * k, h * k, 1]; };
	if (R_.face === 'top') {
		const parts = expand(obj.parts), front = Math.max(...parts.map((p) => p.at[2] + reachOf(p)[2])), back = M ? M.area.at[2] + M.area.size[1] / 2 : f.z, depth = front - back;
		return model([f.x, (M ? M.area.at[1] : f.y0 + f.h) + ST.standoff, back + depth / 2], fit(depth, f.w), [-Math.PI / 2, 0, 0]);
	}
	return model([f.x, f.y0 + f.h * R_.lift, f.z + ST.standoff], fit(f.h, f.w));
};
/* A sticker's image: its words on a plate, in the page's own type and the catalog's colors, made once for each text. */
const printed = new Map();
const imageOf = (text) => {
	if (printed.has(text)) return printed.get(text);
	const ST = E.stickers, px = ST.pixels, pad = Math.round(px * ST.pad), font = ST.weight + ' ' + px + 'px ' + window.getComputedStyle(root).fontFamily;
	const probe = new OffscreenCanvas(1, 1).getContext('2d');
	probe.font = font;
	const w = Math.ceil(probe.measureText(text).width) + pad * 2, h = px + pad * 2, cv = new OffscreenCanvas(w, h), g = cv.getContext('2d');
	g.fillStyle = rgb(P[ST.plate]); g.fillRect(0, 0, w, h);
	g.font = font; g.fillStyle = rgb(P[ST.ink]); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2);
	const made = { key: 'sticker:' + text, image: cv, aspect: w / h };
	printed.set(text, made);
	return made;
};

/* A rig's action at a point u (0..1) of its keys: the joints' values, eased between the two keys it stands between. */
const keysAt = (ease, keys, u) => {
	const last = keys[keys.length - 1];
	if (u <= keys[0].at) return { ...keys[0].joints };
	if (u >= last.at) return { ...last.joints };
	const i = keys.findIndex((k, n) => n < keys.length - 1 && u >= k.at && u <= keys[n + 1].at), a = keys[i], b = keys[i + 1], e = ease((u - a.at) / Math.max(1e-6, b.at - a.at)), out = {};
	for (const id of new Set([...Object.keys(a.joints), ...Object.keys(b.joints)])) { const va = a.joints[id] ?? b.joints[id], vb = b.joints[id] ?? a.joints[id]; out[id] = va + (vb - va) * e; }
	return out;
};

/* ---------------------------------------------------------------- the scene */
class EstateScene extends GL {
	constructor(cnv, host, hooks) {
		super(cnv, host, { palette: P, lighting: C.lighting, camera: CAM, controls: CTL }, hooks);
		this.cache = new Map(); this.minis = new Map(); this.joints = new Map(); this.dots = []; this.lit = new Set(); this.rigs = new Map();
		this.stand = C.base.pedestal.size[0];
	}

	/* A part list compiled for one tint: the shape, the matrix at the part's own place, the color and the glow. */
	parts(key, list, tintIndex) {
		const id = key + '|' + tintIndex;
		if (!this.cache.has(id)) {
			const tint = tintOf(tintIndex);
			this.cache.set(id, expand(list).map((p) => ({ mesh: this.mesh(p.mesh, p.mesh === 'cone' ? (p.taper || 0) : p.mesh === 'wedge' ? (p.apex == null ? 0.5 : p.apex) : 0), m: model(p.at, p.size, p.rotate), color: color(p.color, tint), glow: p.glow || 0 })));
		}
		return this.cache.get(id);
	}
	/* A kind's groups of parts: its fixed parts, and one group a joint (each moved by that joint's chain). */
	groups(kindId, tint) {
		const k = K[kindId].object, rig = k.rig;
		return [{ parts: this.parts('k:' + kindId, k.parts, tint), rig: null, joint: null }, ...(rig ? rig.joints.map((j) => ({ parts: this.parts('k:' + kindId + ':' + j.id, j.parts, tint), rig, joint: j.id })) : [])];
	}
	/* The circuit rule of a kind that is composed of a board (its miniature): the rows that give an operation the most room, a pad for each scenario, every
	 * operation at its place on it, the sequence joined in declared order, the scenario's selection joined to the next, a ring where an operation calls. */
	circuit(M, scenarios) {
		const [W, D] = M.area.size, tints = C.tints.length, bay = plain(M.bay), sequence = plain(M.traces.sequence), selection = plain(M.traces.selection), call = plain(M.call);
		let best = null;
		for (let rows = 1; rows <= M.rows; rows++) { const cols = scenarios.reduce((t, ops) => t + Math.ceil(ops.length / rows), 0), pitch = Math.min(W / cols, D / rows); if (!best || pitch > best.pitch + 1e-9) best = { rows, cols, pitch }; }
		const k = Math.min(M.scaleMax, best.pitch / M.footprint), step = k * M.footprint, x0 = M.area.at[0] - best.cols * step / 2, z0 = M.area.at[2] - best.rows * step / 2, y = M.area.at[1];
		const small = (part, at) => ({ ...part, at: [at[0] + part.at[0] * k, at[1] + part.at[1] * k, at[2] + part.at[2] * k], size: part.size.map((v) => v * k), glow: Math.min(1, (part.glow || 0) + M.glow) });
		const join = (part, a, b) => { const dx = b[0] - a[0], dz = b[2] - a[2]; return { ...part, at: [(a[0] + b[0]) / 2, y + part.at[1], (a[2] + b[2]) / 2], size: [Math.hypot(dx, dz) * part.size[0], part.size[1], part.size[2]], rotate: [0, Math.atan2(-dz, dx), 0] }; };
		const groups = [], laid = [];
		let col = 0, last = null;
		scenarios.forEach((ops, i) => {
			const cols = Math.ceil(ops.length / best.rows), gap = step * M.gap, list = [];
			list.push({ ...bay, at: [x0 + (col + cols / 2) * step, y + bay.at[1], M.area.at[2]], size: [cols * step * bay.size[0] - gap, bay.size[1], best.rows * step * bay.size[2] - gap] });
			const places = ops.map((op, j) => { const c = Math.floor(j / best.rows), r = c % 2 ? best.rows - 1 - (j % best.rows) : j % best.rows; return [x0 + (col + c + 0.5) * step, y, z0 + (r + 0.5) * step]; });
			places.forEach((at, j) => {
				if (j) list.push(join(sequence, places[j - 1], at));
				laid.push({ at, k });
				if (ops[j].call) list.push(small(call, at));
			});
			if (last && places.length) list.push(join(selection, last, places[0]));
			last = places[places.length - 1] || last;
			groups.push({ list, tint: i % tints });
			col += cols;
		});
		return { groups, laid };
	}

	/* The scene, resolved from the view data: the plate that holds the cards inside a card, every card's board and circuit, the sockets, the links and the wires. */
	build() {
		const N = E.nest, tints = C.tints.length, where = new Map(V.layout.positions.map((p) => [p.card, p.at]));
		const plates = [], objs = [], sockets = [];
		let tintNext = 0;
		const inside = (id) => V.cards.filter((c) => c.within === id);
		const portOf = (c, q) => K[c.kind].ports.find((x) => x.id === q.id);
		const socket = (c, q, at, base) => { const kp = portOf(c, q); return { id: c.id + '.' + q.id, card: c.id, role: kp.role, at, dir: kp.role === 'input' ? -1 : 1, base }; };
		const place = (c, floor, base, depth) => {
			const kids = inside(c.id);
			if (!kids.length) {
				const pos = [floor[0], base, floor[1]];
				objs.push(this.object(c, pos, depth % tints));
				for (const q of c.ports) sockets.push(socket(c, q, add(pos, portOf(c, q).at), pos[1]));
				return;
			}
			// A card that holds others: a plate under them and its own board, its ports on the plate's rim.
			const r = rectOf([floor, ...kids.map((k) => where.get(k.id))], N.pad);
			r.z2 += N.front;
			const top = base + N.step, tint = tintNext++ % tints;
			plates.push({ id: c.id, ...r, bottom: base, top, tint });
			for (const q of c.ports) { const kp = portOf(c, q); sockets.push(socket(c, q, [kp.role === 'input' ? r.x1 - N.rim : r.x2 + N.rim, top + kp.at[1], (r.z1 + r.z2) / 2], top)); }
			objs.push(this.object(c, [floor[0], top, floor[1]], tint));
			for (const k of kids) place(k, where.get(k.id), top, depth + 1);
		};
		for (const c of V.cards.filter((x) => !x.within)) place(c, where.get(c.id), 0, 0);
		const objOf = new Map(objs.map((o) => [o.id, o])), socketOf = new Map(sockets.map((s) => [s.id, s])), opOf = new Map(objs.flatMap((o) => o.ops.map((op) => [op.ref, op])));
		const parts = [...objs.map((o) => ({ id: o.id, card: o.id, at: o.pos, h: o.kind.object.labelHeight, tint: o.tint })), ...objs.flatMap((o) => o.ops.map((op) => ({ id: op.ref, card: o.id, at: add(o.pos, op.at), h: op.kind ? op.kind.object.labelHeight * op.k : 0, tint: op.kind ? op.kind.tint : o.tint })))];
		this.plates = plates; this.objs = objs; this.sockets = sockets; this.objOf = objOf; this.opOf = opOf; this.labelParts = parts;
		// What each part is, printed on it: a board's capability on the strip before its circuit, a machine's kind on its front, in the words of its own label.
		this.stickers = objs.flatMap((o) => {
			const board = imageOf(pill.get(o.id).querySelector('span.ee-pill-name').textContent.trim());
			return [{ ...board, m: mul(T(o.pos), stickerOn(o.card.kind, 'board', board.aspect)) }, ...o.ops.filter((op) => op.kind).map((op) => {
				const machine = imageOf(pill.get(op.ref).querySelector('small.ee-pill-kind').textContent.trim());
				return { ...machine, m: mul(mul(T(add(o.pos, op.at)), S([op.k, op.k, op.k])), stickerOn(op.op.kind, 'machine', machine.aspect)) };
			})];
		});
		// What is drawn of each relation: a link from the calling operation's base (the card's, where the run kept no graph) to the called card's base; a wire from socket to socket.
		const foot = (card, ref) => { const op = ref && opOf.get(card + ':' + ref); return op ? { at: add(objOf.get(card).pos, op.at), clear: this.stand * op.k } : { at: objOf.get(card).pos, clear: this.stand }; };
		this.linkOf = new Map(V.links.map((l) => [l.id, l]));
		this.links = V.links.map((l) => ({ ...l, ea: foot(l.from.card, l.from.operation), eb: foot(l.to.card), op: l.from.operation ? l.from.card + ':' + l.from.operation : null }));
		this.wires = V.bindings.map((b) => ({ ...b, a: socketOf.get(b.from.card + '.' + b.from.port), b: socketOf.get(b.to.card + '.' + b.to.port) }));
		this.paths = new Map([...this.wires.map((w) => [w.id, this.wirePath(w)]), ...this.links.map((l) => [l.id, this.linkPath(l)])]);
		this.ends = new Map([...this.wires.map((w) => [w.id, { cards: [w.from.card, w.to.card], op: null }]), ...this.links.map((l) => [l.id, { cards: [l.from.card, l.to.card], op: l.op }])]);
		// The selected card, and the parts it exchanges with (a link or a wire joins them): the labels of every other part stand back.
		this.related = new Set(SEL ? [SEL, ...[...this.ends.values()].flatMap((x) => (x.cards.includes(SEL) ? x.cards : []))] : []);
		const xs = [], zs = [], ys = [0];
		for (const p of plates) { xs.push(p.x1, p.x2); zs.push(p.z1, p.z2); ys.push(p.top); }
		for (const o of objs) { xs.push(o.pos[0] - this.stand, o.pos[0] + this.stand); zs.push(o.pos[2] - this.stand, o.pos[2] + this.stand); ys.push(o.pos[1]); }
		this.bounds = { low: [Math.min(...xs), 0, Math.min(...zs)], high: [Math.max(...xs), Math.max(...ys), Math.max(...zs)] };
		// The camera frames the plates, the feet of every board and the room above for its name.
		const pts = [];
		for (const p of plates) for (const x of [p.x1, p.x2]) for (const z of [p.z1, p.z2]) pts.push([x, p.top, z]);
		for (const o of objs) { for (const dx of [-this.stand, this.stand]) for (const dz of [-this.stand, this.stand]) pts.push(add(o.pos, [dx, 0, dz])); pts.push(add(o.pos, [0, o.kind.object.labelHeight + CAM.fit.headroom, 0])); }
		const lo = [0, 1, 2].map((i) => Math.min(...pts.map((q) => q[i]))), hi = [0, 1, 2].map((i) => Math.max(...pts.map((q) => q[i])));
		this.frame(pts, lo.map((v, i) => (v + hi[i]) / 2));
		for (const p of parts) { const c = rgb(tintOf(p.tint)); for (const e of [line.get(p.id), tip.get(p.id)]) e.style.setProperty('--ee-tint', c); pill.get(p.id).style.setProperty('--ee-tint', c); }
		for (const p of plates) plateEl.get(p.id).style.setProperty('--ee-tint', rgb(tintOf(p.tint)));
		this.ready = true;
	}
	/* A card's board with its circuit: the card's own parts, the circuit rule's pads, joins and call rings, and every operation as the machine of its port. */
	object(c, pos, tint) {
		const kind = K[c.kind], M = kind.object.miniature, o = { id: c.id, card: c, kind, tint, pos, ops: [], look: this.groups(c.kind, tint) };
		if (kind.object.rig) this.rigs.set(c.id, kind.object.rig);
		if (c.circuit.state !== 'read') return o;
		const scenarios = c.circuit.scenarios.map((sc) => sc.operations.map((op) => ({ kind: op.kind, call: op.role === 'call' })));
		const id = c.kind + '|' + JSON.stringify(scenarios.map((sc) => sc.map((x) => [x.kind, x.call])));
		if (!this.minis.has(id)) {
			const made = this.circuit(M, scenarios), n = this.minis.size;
			this.minis.set(id, { groups: made.groups.map((g, i) => ({ parts: this.parts('m:' + n + ':' + i, g.list, g.tint), rig: null, joint: null })), laid: made.laid });
		}
		const hit = this.minis.get(id), flat = c.circuit.scenarios.flatMap((sc) => sc.operations);
		o.look = [...o.look, ...hit.groups];
		o.ops = flat.map((op, n) => ({ ref: c.id + ':' + op.id, op, kind: K[op.kind] || null, at: hit.laid[n].at, k: hit.laid[n].k }));
		// An operation whose port no kind names is drawn as no machine: its pad stands and its label says it is not yet represented.
		for (const op of o.ops) if (op.kind) { o.look.push(...this.groups(op.op.kind, op.kind.tint).map((g) => ({ ...g, op }))); if (op.kind.object.rig) this.rigs.set(op.ref, op.kind.object.rig); }
		return o;
	}

	/* ---------------------------------------------------------------- moving parts */
	/* A joint's own move from its value: a turn about its pivot, or a slide along its axis, from home. */
	jointLocal(j, value) {
		const v = value - j.home, i = 'xyz'.indexOf(j.axis.slice(-1)), sign = j.axis[0] === '-' ? -1 : 1;
		if (j.type === 'prismatic') { const dv = [0, 0, 0]; dv[i] = sign * v; return T(dv); }
		const r = [0, 0, 0]; r[i] = sign * v * RAD;
		return mul(mul(T(j.at), R(r)), T(scale(j.at, -1)));
	}
	/* Every joint from the foot down to this one, composed: what moves the parts this joint carries. */
	chain(rig, ref, id) {
		const vals = this.joints.get(ref), byId = new Map(rig.joints.map((j) => [j.id, j])), path = [];
		for (let j = byId.get(id); j; j = j.parent ? byId.get(j.parent) : null) path.unshift(j);
		return path.reduce((m, j) => mul(m, this.jointLocal(j, vals[j.id] == null ? j.home : vals[j.id])), model(ZERO, ONE));
	}
	/* A part's joints, from the map of the values it is set to (null: home). */
	setJoints(map) {
		for (const [ref, vals] of Object.entries(map)) { if (vals) this.joints.set(ref, { ...(this.joints.get(ref) || {}), ...vals }); else this.joints.delete(ref); }
		this.request();
	}
	setDots(list) { this.dots = list; this.request(); }

	/* ---------------------------------------------------------------- paths: from the base of one part to the base of the next */
	straight(a, b, n) { const pts = []; for (let i = 0; i <= n; i++) pts.push(add(a, scale(sub(b, a), i / n))); return pts; }
	wirePath(w) {
		const W = E.wires, R_ = E.sockets.reach, p0 = w.a.at, q0 = w.b.at, p1 = add(p0, [R_ * w.a.dir, 0, 0]), q1 = add(q0, [R_ * w.b.dir, 0, 0]);
		if (E.paths.route === 'base') {
			// Down from the socket to its part's base, along to the next part's base, up into its socket.
			const off = E.paths.offset;
			return [p0, p1, ...this.straight([p1[0], w.a.base + off, p1[2]], [q1[0], w.b.base + off, q1[2]], W.segments), q1, q0];
		}
		const dist = Math.hypot(q1[0] - p1[0], q1[2] - p1[2]), h = Math.min(W.liftMax, dist * W.lift), pts = [p0];
		for (let i = 0; i <= W.segments; i++) { const t = i / W.segments; pts.push([p1[0] + (q1[0] - p1[0]) * t, p1[1] + (q1[1] - p1[1]) * t + Math.sin(t * Math.PI) * h, p1[2] + (q1[2] - p1[2]) * t]); }
		pts.push(q0);
		return pts;
	}
	linkPath(l) {
		const a = l.ea.at, b = l.eb.at, n = E.wires.segments;
		if (E.paths.route === 'base') {
			// Each end starts beyond its stand, just above the surface the part stands on.
			const off = E.paths.offset, dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz) || 1, u = [dx / len, dz / len];
			const ca = Math.min(l.ea.clear, len * E.paths.clearance), cb = Math.min(l.eb.clear, len * E.paths.clearance);
			return this.straight([a[0] + u[0] * ca, a[1] + off, a[2] + u[1] * ca], [b[0] - u[0] * cb, b[1] + off, b[2] - u[1] * cb], n);
		}
		const A = add(a, [0, this.stand, 0]), B = add(b, [0, this.stand, 0]), L = E.links, h = Math.min(L.liftMax, Math.hypot(B[0] - A[0], B[2] - A[2]) * L.lift), pts = [];
		for (let i = 0; i <= n; i++) { const t = i / n; pts.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + Math.sin(t * Math.PI) * h, A[2] + (B[2] - A[2]) * t]); }
		return pts;
	}
	length(pts) { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(...sub(pts[i], pts[i - 1])); return s; }
	pointAt(pts, t) {
		let want = clamp(t, 0, 1) * this.length(pts);
		for (let i = 1; i < pts.length; i++) { const seg = Math.hypot(...sub(pts[i], pts[i - 1])); if (want <= seg || i === pts.length - 1) return add(pts[i - 1], scale(sub(pts[i], pts[i - 1]), seg ? clamp(want / seg, 0, 1) : 0)); want -= seg; }
		return pts[pts.length - 1];
	}

	/* ---------------------------------------------------------------- drawing */
	/* The parts at a foot: turned about the vertical by yaw degrees, moved by pre first, blended toward a color. */
	stamp(list, foot, o = {}) {
		const yaw = o.yaw ? Yaw(o.yaw) : null;
		for (const p of list) {
			let m = o.pre ? mul(o.pre, p.m) : p.m;
			m = (yaw ? mul(yaw, m) : m).slice();
			m[12] += foot[0]; m[13] += foot[1]; m[14] += foot[2];
			this.draw(p.mesh, m, o.toward ? blend(p.color, o.toward, o.amount) : p.color, Math.min(1, p.glow + (o.glow || 0)));
		}
	}
	polyline(pts, st, o) {
		const col = o.rgb || P[st.color], alpha = Math.min(1, st.opacity);
		if (!st.dash) { for (let i = 1; i < pts.length; i++) this.tube(pts[i - 1], pts[i], st.width, col, alpha); return; }
		const [on, off] = st.dash, period = on + off;
		let s = 0;
		for (let i = 1; i < pts.length; i++) {
			const a = pts[i - 1], b = pts[i], seg = Math.hypot(...sub(b, a));
			let u = 0;
			while (u < seg - 1e-6) {
				const phase = (s + u) % period, inOn = phase < on - 1e-6, stepLen = Math.max(1e-4, Math.min(seg - u, inOn ? on - phase : period - phase));
				if (inOn) this.tube(add(a, scale(sub(b, a), u / seg)), add(a, scale(sub(b, a), (u + stepLen) / seg)), st.width, col, alpha);
				u += stepLen;
			}
			s += seg;
		}
	}
	/* How a path is drawn now: its own kind or state, as lit, selected or idle as the traffic on it says. */
	traffic(st, id, touched) {
		const PA = E.paths, t = this.lit.has(id) ? PA.active : touched ? PA.selected : PA.idle;
		return { st: { ...st, width: st.width * t.width, opacity: Math.min(1, st.opacity * t.opacity) }, rgb: t.toward ? blend(P[st.color], P[t.toward], t.amount) : null };
	}
	paint() {
		this.lit = new Set(this.dots.map((x) => x.ref).filter(Boolean));
		this.floor(); this.platesPaint(); this.behind = false;
		this.linksPaint(); this.wiresPaint(); this.objectsPaint(); this.stickersPaint(); this.socketsPaint(); this.dotsPaint();
	}
	stickersPaint() { for (const s of this.stickers) this.image(s.key, s.image, s.m); }
	/* The image program, compiled when the first sticker is drawn. */
	imageProgram() {
		const gl = this.gl, prog = gl.createProgram();
		const compile = (kind, source) => { const s = gl.createShader(kind); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
		gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS_IMAGE)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS_IMAGE)); gl.linkProgram(prog);
		if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
		const loc = { uMVP: gl.getUniformLocation(prog, 'uMVP'), uImage: gl.getUniformLocation(prog, 'uImage'), aPosition: gl.getAttribLocation(prog, 'aPosition'), aUV: gl.getAttribLocation(prog, 'aUV') };
		const position = gl.createBuffer(), uv = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, position); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(SQUARE.positions), gl.STATIC_DRAW);
		gl.bindBuffer(gl.ARRAY_BUFFER, uv); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(SQUARE.uv), gl.STATIC_DRAW);
		this.images = { prog, loc, position, uv, textures: new Map() };
		return this.images;
	}
	/* A sticker's image on the unit square facing +z, placed by its matrix; each image is uploaded once, under its key. The software painter draws it
	 * stretched over the square's corners when it faces the eye. */
	image(key, source, m) {
		if (this.soft) {
			const corners = [[-.5, .5, 0], [.5, .5, 0], [-.5, -.5, 0]].map((c) => xform(m, c)), facing = cross(sub(corners[2], corners[0]), sub(corners[1], corners[0])), screen = corners.map((c) => this.project(c));
			if (dot(facing, sub(this.eye, corners[0])) <= 0 || !screen.every(Boolean)) return;
			// The image's corners (0, 0), (width, 0) and (0, height) onto the square's top left, top right and bottom left, among the faces by depth.
			const [a, b, c] = screen, w = source.width, h = source.height, r = this.dpr;
			(this.behind ? this.back : this.faces).push({ depth: (a.depth + b.depth + c.depth) / 3, draw: (ctx) => { ctx.save(); ctx.setTransform(r * (b.x - a.x) / w, r * (b.y - a.y) / w, r * (c.x - a.x) / h, r * (c.y - a.y) / h, r * a.x, r * a.y); ctx.drawImage(source, 0, 0); ctx.restore(); } });
			return;
		}
		const gl = this.gl, im = this.images || this.imageProgram();
		let tex = im.textures.get(key);
		gl.useProgram(im.prog);
		gl.activeTexture(gl.TEXTURE0);
		if (!tex) {
			tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
			im.textures.set(key, tex);
		} else gl.bindTexture(gl.TEXTURE_2D, tex);
		gl.uniform1i(im.loc.uImage, 0); gl.uniformMatrix4fv(im.loc.uMVP, false, mul(this.vp, m));
		gl.enableVertexAttribArray(im.loc.aPosition); gl.enableVertexAttribArray(im.loc.aUV);
		gl.bindBuffer(gl.ARRAY_BUFFER, im.position); gl.vertexAttribPointer(im.loc.aPosition, 3, gl.FLOAT, false, 0, 0);
		gl.bindBuffer(gl.ARRAY_BUFFER, im.uv); gl.vertexAttribPointer(im.loc.aUV, 2, gl.FLOAT, false, 0, 0);
		gl.drawArrays(gl.TRIANGLES, 0, 6);
		gl.useProgram(this.prog);
	}
	floor() {
		const F = C.floor, b = this.bounds, step = F.grid;
		const x1 = Math.floor((b.low[0] - F.pad) / step) * step, x2 = Math.ceil((b.high[0] + F.pad) / step) * step, z1 = Math.floor((b.low[2] - F.pad) / step) * step, z2 = Math.ceil((b.high[2] + F.pad) / step) * step;
		this.draw(this.mesh('box', 0), model([(x1 + x2) / 2, F.slab.y, (z1 + z2) / 2], [x2 - x1, F.slab.thickness, z2 - z1]), P[F.slab.color]);
		const ln = [];
		for (let x = x1; x <= x2 + 1e-9; x += step) ln.push(x, F.lines.y, z1, x, F.lines.y, z2);
		for (let z = z1; z <= z2 + 1e-9; z += step) ln.push(x1, F.lines.y, z, x2, F.lines.y, z);
		this.lines(ln, P[F.lines.color], F.lines.opacity);
	}
	platesPaint() {
		const PT = C.plates, on = C.edges.states.active, box = this.mesh('box', 0);
		for (const p of this.plates) {
			const tint = tintOf(p.tint), h = Math.max(PT.thickness, p.top - p.bottom), y = p.top + PT.outlineLift;
			this.draw(box, model([(p.x1 + p.x2) / 2, p.top - h / 2 - PT.sink, (p.z1 + p.z2) / 2], [p.x2 - p.x1, h, p.z2 - p.z1]), blend(P[PT.base], tint, PT.tintMix));
			const ring = [p.x1, y, p.z1, p.x2, y, p.z1, p.x2, y, p.z1, p.x2, y, p.z2, p.x2, y, p.z2, p.x1, y, p.z2, p.x1, y, p.z2, p.x1, y, p.z1];
			if (SEL === p.id) { const s = P[C.selected[0].color]; for (let i = 0; i < ring.length; i += 6) this.tube(ring.slice(i, i + 3), ring.slice(i + 3, i + 6), on.width, s, on.opacity); } else this.lines(ring, tint, PT.outlineOpacity);
		}
	}
	linksPaint() {
		const A = C.edges.arrow;
		for (const l of this.links) {
			const pts = this.paths.get(l.id), touched = l.from.card === SEL || l.to.card === SEL, look = this.traffic(E.links.kinds[l.kind], l.id, touched), st = look.st;
			this.polyline(pts, st, { rgb: look.rgb });
			const end = this.pointAt(pts, A.at), back = this.pointAt(pts, A.before), dir = norm(sub(end, back)), side = norm(cross(dir, [0, 1, 0])), base = sub(end, scale(dir, A.length));
			for (const s of [1, -1]) this.tube(add(base, scale(side, A.half * s)), end, st.width, look.rgb || P[E.links.kinds[l.kind].color], Math.min(1, st.opacity));
		}
	}
	wiresPaint() {
		for (const w of this.wires) {
			const look = this.traffic(E.wires.states[w.state], w.id, SEL_BINDING === w.id || w.from.card === SEL || w.to.card === SEL);
			this.polyline(this.paths.get(w.id), look.st, { rgb: look.rgb });
		}
	}
	/* The parts in motion: every board's rings, its own parts and its circuit's machines, each moved by its own joints. */
	objectsPaint() {
		const L = E.lights, st = L.states[L.exchange], exchange = this.exchange();
		for (const o of this.objs) {
			this.stamp(this.parts('base', [C.base.disc, C.base.pedestal], o.tint), o.pos);
			if (SEL === o.id) this.stamp(this.parts('selected', C.selected, o.tint), o.pos);
			else if (exchange.has(o.id)) this.stamp(this.parts('light', [{ mesh: C.selected[0].mesh, at: L.ring.at, size: L.ring.size, color: st.color, glow: st.glow }], o.tint), o.pos);
			for (const g of o.look) {
				const ref = g.op ? g.op.ref : o.id;
				let pre = g.joint && this.joints.has(ref) ? this.chain(g.rig, ref, g.joint) : null;
				if (g.op) { const place = mul(T(g.op.at), S([g.op.k, g.op.k, g.op.k])); pre = pre ? mul(place, pre) : place; }
				this.stamp(g.parts, o.pos, { pre, glow: g.op ? o.kind.object.miniature.glow : 0 });
			}
		}
	}
	socketsPaint() {
		const PA = E.paths.active;
		for (const s of this.sockets) this.stamp(this.parts('s:' + s.role, E.sockets[s.role].parts, 0), s.at, { yaw: E.sockets.facing[s.role], toward: s.card === SEL ? P[PA.toward] : null, amount: PA.amount });
	}
	/* One dot for each leg moving now, at its fraction of its path (a link's or a wire's, or a leg across a board from machine to machine). */
	dotsPaint() {
		const D = C.dot, ride = E.paths.route === 'base' ? D.radius : 0, s = D.radius, c = s * D.coreScale;
		for (const dt of this.dots) {
			const p = add(this.pointAt(dt.pts || this.paths.get(dt.ref), dt.t), [0, ride, 0]);
			this.draw(this.mesh('sphere', 0), model(p, [s, s, s]), P[D.color], 0.7);
			this.draw(this.mesh('sphere', 0), model(p, [c, c, c]), P[D.core], 1);
		}
	}
	/* The parts a payload is moving to or from now: the cards at both ends of a moving link, and the operation it leaves. */
	exchange() { return new Set(this.dots.flatMap((x) => { if (x.parts) return x.parts; const e = this.ends.get(x.ref); return e.op ? [...e.cards, e.op] : e.cards; })); }
	/* What frames a card's circuit: the corners of its board's reach where it stands, and the top of every machine on it. */
	boardPoints(card) {
		const o = this.objOf.get(card), parts = expand(o.kind.object.parts), pts = [];
		const lo = [0, 1, 2].map((i) => Math.min(...parts.map((p) => p.at[i] - reachOf(p)[i]))), hi = [0, 1, 2].map((i) => Math.max(...parts.map((p) => p.at[i] + reachOf(p)[i])));
		for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) pts.push(add(o.pos, [x, y, z]));
		for (const op of o.ops) if (op.kind) pts.push(add(add(o.pos, op.at), [0, op.kind.object.labelHeight * op.k, 0]));
		return pts;
	}

	/* ---------------------------------------------------------------- labels over the scene: placed through custom properties the stylesheet reads */
	/* Which parts stand out: the selected card and its operations, the parts a payload is moving to or from, and the rest standing back while a card is selected. */
	mark() {
		const ex = this.exchange(), key = JSON.stringify([...ex]);
		if (key === this.marked) return;
		this.marked = key;
		for (const p of this.labelParts) {
			const b = pill.get(p.id);
			b.classList.toggle('is-selected', p.card === SEL); b.classList.toggle('is-dim', !!SEL && !this.related.has(p.card)); b.classList.toggle('is-lit', ex.has(p.id));
		}
		for (const p of this.plates) {
			const b = plateEl.get(p.id);
			b.classList.toggle('is-selected', p.id === SEL); b.classList.toggle('is-dim', !!SEL && !this.related.has(p.id)); b.classList.toggle('is-lit', ex.has(p.id));
		}
	}
	afterPaint() {
		const W = this.width, H = this.height, narrow = W < E.labels.narrow;
		leaders.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
		if (!state.labels) return;
		this.mark();
		const taken = [], within = (q, m) => !!q && q.x > m && q.x < W - m && q.y > m && q.y < H - m;
		for (const p of this.plates) { const e = plateEl.get(p.id), q = this.project([p.x1, p.top, p.z2]), on = !!q && q.x > -40 && q.x < W - 40 && q.y > 0 && q.y < H - 8; show(e, on); if (q) put(e, q.x, q.y); }
		const tag = (e, q, wanted) => {
			const on = wanted && within(q, 0);
			show(e, on);
			if (!on) return;
			put(e, q.x, q.y, Math.max(3, Math.round(90 - q.depth)));
			taken.push({ l: q.x - e.offsetWidth / 2 - 3, r: q.x + e.offsetWidth / 2 + 3, t: q.y - e.offsetHeight / 2 - 3, b: q.y + e.offsetHeight / 2 + 3 });
		};
		for (const s of this.sockets) tag(tagEl.get(s.id), this.project(s.at), E.labels.ports === 'all' || s.card === SEL);
		for (const [id, e] of linkTag) { const l = this.linkOf.get(id); tag(e, this.project(this.pointAt(this.paths.get(id), 0.5)), l.from.card === SEL || l.to.card === SEL || this.lit.has(id)); }
		// A part's name above it, kept clear of the others and led to its foot when it stands away from it.
		const shown = (p) => (p.id === p.card ? p.card === SEL || !narrow : E.labels.names === 'all' ? !narrow || p.card === SEL : p.card === SEL);
		const rank = (p) => (p.card === SEL ? 0 : 2) + (p.id === p.card ? 0 : 1), ordered = this.labelParts.slice().sort((a, b) => rank(a) - rank(b));
		for (const p of ordered) {
			const b = pill.get(p.id), ln = line.get(p.id), tp = tip.get(p.id), q = this.project(add(p.at, [0, p.h, 0])), foot = this.project(add(p.at, [0, p.h * E.labels.foot, 0]));
			if (!shown(p) || !q || !foot || q.x < 0 || q.x > W || q.y < 0 || q.y > H) { show(b, false); show(ln, false); show(tp, false); continue; }
			show(b, true);
			const w = b.offsetWidth || 110, h = b.offsetHeight || 24, want = q.y - 6, side = Math.min(80, w * 0.6 + 10);
			let best = null;
			for (const [dx, dy] of [[0, 0], [0, -h - 6], [-side, 0], [side, 0], [-side, -h - 6], [side, -h - 6], [0, h + 12], [-side, h + 8], [side, h + 8]]) {
				const x = clamp(q.x + dx, w / 2 + 6, Math.max(w / 2 + 6, W - w / 2 - 6)), y = clamp(want + dy, h + 8, H - 12), box = { l: x - w / 2 - 3, r: x + w / 2 + 3, t: y - h - 3, b: y + 3 };
				let overlap = 0;
				for (const r of taken) overlap += Math.max(0, Math.min(box.r, r.r) - Math.max(box.l, r.l)) * Math.max(0, Math.min(box.b, r.b) - Math.max(box.t, r.t));
				const score = overlap * 4 + Math.hypot(x - q.x, y - want) + (dy > 0 ? 18 : 0);
				if (!best || score < best.score) best = { x, y, box, score };
			}
			taken.push(best.box);
			put(b, best.x, best.y, p.card === SEL ? 100 : Math.max(3, Math.round(90 - q.depth)));
			const ex = clamp(foot.x, best.x - w / 2 + 5, best.x + w / 2 - 5), ey = clamp(foot.y, best.y - h + 3, best.y - 2), far = Math.hypot(ex - foot.x, ey - foot.y) > 11;
			show(ln, far); show(tp, far);
			if (far) { ln.setAttribute('x1', foot.x.toFixed(1)); ln.setAttribute('y1', foot.y.toFixed(1)); ln.setAttribute('x2', ex.toFixed(1)); ln.setAttribute('y2', ey.toFixed(1)); tp.setAttribute('cx', foot.x.toFixed(1)); tp.setAttribute('cy', foot.y.toFixed(1)); }
		}
	}

	/* ---------------------------------------------------------------- picking: the part under a point (pixels in the viewport), as the id its label carries, or null */
	hit(x, y) {
		const near = (p) => { const q = this.project(p); return q ? Math.hypot(x - q.x, y - q.y) : Infinity; };
		let best = null, d0 = Infinity;
		const consider = (id, dist, radius) => { if (dist < radius && dist < d0) { best = id; d0 = dist; } };
		for (const s of this.sockets) consider(s.card, near(s.at), E.pick.port);
		if (best) return best;
		for (const o of this.objs) for (const op of o.ops) consider(op.ref, near(add(add(o.pos, op.at), [0, (op.kind ? op.kind.object.labelHeight * op.k : 0) / 2, 0])), E.pick.port);
		if (best) return best;
		for (const o of this.objs) consider(o.id, near(add(o.pos, [0, o.kind.object.labelHeight / 2, 0])), E.pick.object);
		if (best) return best;
		for (const p of this.plates) {
			const c = [[p.x1, p.z1], [p.x2, p.z1], [p.x2, p.z2], [p.x1, p.z2]].map((v) => this.project([v[0], p.top, v[1]]));
			if (c.some((q) => !q)) continue;
			let inside = false;
			for (let i = 0, j = 3; i < 4; j = i++) if ((c[i].y > y) !== (c[j].y > y) && x < (c[j].x - c[i].x) * (y - c[i].y) / (c[j].y - c[i].y) + c[i].x) inside = !inside;
			if (inside) return p.id;
		}
		return null;
	}
}

/* ---------------------------------------------------------------- the controller */
const state = { labels: V.labels };
let scene = null, auto = null, view = V.layout.camera, dragging = false;
const lose = () => { root.classList.remove('ee-on'); root.classList.add('ee-failed'); };

/* Following the execution, live or replayed (AGENTS.md rule 6): while a flow plays, the camera frames the circuit the flow is in and glides
 * to the next as the dot travels a call, so nobody has to zoom to follow it. Moving the camera or choosing a view stops it until Play is pressed again. */
const tracking = { on: false, card: null };
const pressViews = () => { for (const id of Object.keys(CAM.presets)) if (tool.has(id)) pressed(tool.get(id), auto !== null && !tracking.card && id === view); };
const unfollow = () => { tracking.on = false; tracking.card = null; };
const manual = () => { auto = null; unfollow(); pressViews(); };
const goView = (name, time) => { unfollow(); view = name; auto = () => scene.preset(name); pressViews(); return scene.animateTo(auto(), time); };
const followTo = (card, time) => {
	if (!tracking.on || card === tracking.card) return;
	tracking.card = card;
	const pts = scene.boardPoints(card);
	auto = () => scene.fitOn(pts, scene.cam.tilt, scene.cam.az);
	pressViews();
	scene.animateTo(auto(), ms(time));
};
const zoomBy = (k) => { manual(); scene.zoomAt(k, 0, 0); };
/* Where the person left the camera, kept for this page in this tab only: a pick follows a link and the page is drawn again, and the view stays where they put it.
 * A view they chose is kept by name, a camera they moved as it stands. Storage a private window refuses keeps nothing, and the scene opens as declared. */
const CAMERA_KEY = 'sfx.estate.camera:' + location.pathname;
const recalled = () => { try { return JSON.parse(window.sessionStorage.getItem(CAMERA_KEY) || 'null'); } catch (err) { return null; } };
const keepCamera = () => { try { window.sessionStorage.setItem(CAMERA_KEY, JSON.stringify(auto && !tracking.card ? { view } : { cam: scene.cam, target: scene.target })); } catch (err) { /* private window */ } };

/* The labels tool is a link: its address says what pressing it does, its other state waits in data-ee-alt, and the address keeps the choice. */
const toggleLabels = () => {
	state.labels = !state.labels;
	show(layer, state.labels);
	const t = tool.get('labels'), here = t.getAttribute('href');
	pressed(t, state.labels);
	t.setAttribute('href', t.getAttribute('data-ee-alt')); t.setAttribute('data-ee-alt', here);
	window.history.replaceState(null, '', here);
	scene.request();
};
/* Expand: the scene becomes a layer over the composer's view (#wb-view's rectangle, through --ee-left, --ee-top, --ee-width and --ee-height), its
 * parent keeping the page's height (--ee-hold) and the view not scrolling under it, as the Learning Studio's figures expand; Escape lays it back. */
let expanded = false, watch = null;
const place = () => {
	const r = wbView.getBoundingClientRect(), st = root.style;
	// A fixed layer is placed from its containing block's corner: measure where it lands at no offset, then move it onto the view.
	st.setProperty('--ee-left', '0px'); st.setProperty('--ee-top', '0px');
	const o = root.getBoundingClientRect();
	st.setProperty('--ee-left', r.left - o.left + 'px'); st.setProperty('--ee-top', r.top - o.top + 'px'); st.setProperty('--ee-width', r.width + 'px'); st.setProperty('--ee-height', r.height + 'px');
};
const layOver = (on) => {
	if (on === expanded) return;
	expanded = on;
	const host = root.parentElement, t = tool.get('expand');
	if (on) {
		host.style.setProperty('--ee-hold', root.getBoundingClientRect().height + 'px'); host.classList.add('ee-holds');
		wbView.classList.add('ee-locked'); root.classList.add('ee-expanded'); place();
		if (window.ResizeObserver) { watch = new window.ResizeObserver(place); watch.observe(wbView); }
		frame.focus({ preventScroll: true });
	} else {
		if (watch) watch.disconnect();
		watch = null;
		for (const k of ['--ee-left', '--ee-top', '--ee-width', '--ee-height']) root.style.removeProperty(k);
		root.classList.remove('ee-expanded'); host.classList.remove('ee-holds'); host.style.removeProperty('--ee-hold'); wbView.classList.remove('ee-locked');
		t.focus({ preventScroll: true });
	}
	const label = on ? t.getAttribute('data-ee-on') : t.getAttribute('data-ee-off');
	pressed(t, on); t.setAttribute('aria-label', label); t.setAttribute('title', label);
	scene.resize(); if (auto) scene.setCamera(auto());
};
const useTool = (id, key) => {
	if (id === 'labels') toggleLabels();
	else if (id === 'zoom-out') zoomBy(1 / (key ? CTL.zoomKey : CTL.zoomTool));
	else if (id === 'zoom-in') zoomBy(key ? CTL.zoomKey : CTL.zoomTool);
	else if (id === 'expand') layOver(!expanded);
	else if (id in CAM.presets) goView(id, ms(CAM.moveMs));
	else goView(view, ms(CAM.moveMs));
};
const keyOf = (e) => (e.key.length === 1 ? e.key.toUpperCase() : e.key);
const toolFor = (e) => E.tools.find((t) => keyOf(e) === t.key || (t.key === '+' && e.key === '='));

/* What a pick does: follow the part's own link, its card's inspector. */
const follow = (id) => { const a = pill.get(id) || plateEl.get(id); if (a) a.click(); };

/* Triggers. An event happens to a part at a time; the part's kind says what it plays (catalog triggers: event to action name). A board passes the event on to its
 * operations in their declared order, cascade.stagger apart. Moving the drawing commands no equipment. */
const actionFor = (ref, name) => { const rig = scene.rigs.get(ref); return rig && rig.actions && rig.actions[name] ? rig.actions[name] : null; };
const triggersFor = (cards, event, at) => {
	const out = [], name = E.triggers[event];
	for (const id of cards) {
		out.push({ ref: id, at, a: actionFor(id, name) });
		scene.objOf.get(id).ops.forEach((op, i) => out.push({ ref: op.ref, at: at + i * E.cascade.stagger, a: actionFor(op.ref, name) }));
	}
	return out;
};
/* The joints every triggered part stands at, at time t: the latest trigger at or before t decides and a finished action holds its last key. */
const triggerPose = (list, t) => {
	const latest = new Map(), moves = new Set(list.filter((x) => x.a).map((x) => x.ref)), out = {};
	for (const tr of list) if (tr.at <= t + 1e-6 && (!latest.has(tr.ref) || tr.at >= latest.get(tr.ref).at)) latest.set(tr.ref, tr);
	for (const ref of moves) { const tr = latest.get(ref); if (!tr) out[ref] = null; else if (tr.a) out[ref] = keysAt(scene.ease, tr.a.keys, clamp((t - tr.at) / tr.a.seconds, 0, 1)); }
	return out;
};
const nulls = (refs) => Object.fromEntries([...refs].map((x) => [x, null]));
/* A trigger the person causes (a part picked): its parts play their action once, then stand home. */
const ev = { raf: 0, refs: new Set() };
const endEvent = () => {
	if (ev.raf) window.cancelAnimationFrame(ev.raf);
	ev.raf = 0;
	scene.setJoints(nulls(ev.refs)); ev.refs.clear();
};
const playEvent = (cards, event) => {
	if (reduced.matches) return;
	const list = triggersFor(cards, event, 0), live = list.filter((x) => x.a);
	if (!live.length) return;
	const span = Math.max(...live.map((x) => x.at + x.a.seconds)), t0 = performance.now();
	const step = (now) => {
		const t = (now - t0) / 1000;
		if (t >= span) { endEvent(); return; }
		const pose = triggerPose(list, t);
		scene.setJoints(pose); for (const ref of Object.keys(pose)) ev.refs.add(ref);
		ev.raf = window.requestAnimationFrame(step);
	};
	ev.raf = window.requestAnimationFrame(step);
};

/* ---------------------------------------------------------------- Play: the circuits' flow, a projection of what was read; nothing is admitted, nothing more is read */
/* The legs the dot runs, in order: from the selected card (when its circuit was read), else from each card no other holds, every operation of its circuit in declared order,
 * across the board from machine to machine; where an operation called another card, along the call's link to that card, through its circuit, and
 * back to the operation. A card already on the way is not entered again. A leg that ends at an operation is a step, and that machine plays as the dot arrives.
 * Each leg names the circuit the camera frames while it runs (frame): its own board's, or on a call the board the dot is travelling to. */
const legsOf = () => {
	const legs = [], open = new Set(), callOf = new Map(scene.links.filter((l) => l.op).map((l) => [l.op + '>' + l.to.card, l]));
	const visit = (cardId, from) => {
		const o = scene.objOf.get(cardId);
		let at = from;
		open.add(cardId);
		for (const op of o.ops) {
			const p = add(o.pos, op.at);
			legs.push({ pts: [at || p, p], op: op.ref, parts: [cardId, op.ref], frame: cardId });
			at = p;
			for (const called of op.op.calls || []) {
				const l = callOf.get(op.ref + '>' + called);
				if (!l || open.has(called)) continue;
				const there = scene.paths.get(l.id), end = there[there.length - 1];
				legs.push({ pts: there, ref: l.id, parts: [cardId, op.ref, called], frame: called });
				legs.push({ pts: [visit(called, end), end], parts: [called], frame: called }, { pts: there.slice().reverse(), ref: l.id, parts: [called, op.ref, cardId], frame: cardId });
				at = there[0];
			}
		}
		open.delete(cardId);
		return at || o.pos;
	};
	// The selected card's circuit when it has one read; otherwise the run's own cards, the ones no other holds.
	for (const id of SEL && scene.objOf.get(SEL).ops.length ? [SEL] : V.cards.filter((c) => !c.within).map((c) => c.id)) visit(id, null);
	return legs;
};
const run = { plan: null, t: 0, playing: false, last: 0, raf: 0, triggers: [], held: new Set(), at: 0 };
const player = () => {
	const buttons = by(doc.querySelectorAll('button.ee-step-btn[data-ee-step]'), 'eeStep'), count = doc.querySelector('span.ee-step-count[data-ee-count]'), says = doc.querySelector('p.ee-status'), list = doc.querySelector('ol.ee-steps');
	let t0 = 0;
	// A leg lasts as long as its path takes at the policy's speed, and the dot rests at each machine it reaches while the machine plays.
	const steps = legsOf().map((leg) => { const s = { ...leg, start: t0, end: t0 + scene.length(leg.pts) / E.flow.speed }; t0 = s.end + (leg.op ? E.flow.dwell : 0); return s; });
	if (!steps.length) return { play() {}, pause() {}, restart() {} };
	const total = t0, machines = steps.filter((s) => s.op).length;
	run.triggers = steps.filter((s) => s.op).map((s) => ({ ref: s.op, at: s.end, a: actionFor(s.op, E.triggers.arrive) }));
	const stepOf = (t) => { let i = 0; steps.forEach((s, n) => { if (s.start <= t + 1e-6) i = n; }); return i; };
	// What the status line says: the operation the dot is reaching, by its label's name; on a call's link, the run's own sentence for that call.
	const callStep = new Map((V.flow ? V.flow.steps : []).flatMap((ids, n) => ids.map((id) => [id, n])));
	const text = (s) => (s.op ? pill.get(s.op).querySelector('span.ee-pill-name').textContent.trim() : callStep.has(s.ref) ? list.children[callStep.get(s.ref)].textContent.replace(/\s+/g, ' ').trim() : '');
	let shownStep = -1;
	const say = (i) => {
		if (i === shownStep) return;
		shownStep = i;
		const k = steps.slice(0, i + 1).filter((s) => s.op).length;
		count.textContent = d(count, 'eeCount').replace('{k}', Math.max(1, k)).replace('{n}', machines);
		const said = text(steps[i]);
		if (said) says.textContent = said;
	};
	const release = () => { scene.setJoints(nulls(run.held)); run.held.clear(); };
	const frameAt = (t) => {
		const i = stepOf(t), s = steps[i], f = clamp((t - s.start) / Math.max(1e-6, s.end - s.start), 0, 1);
		// The camera goes to the circuit this leg runs in, arriving no sooner than the dot does.
		followTo(s.frame, Math.max(CAM.moveMs, (s.end - s.start) * 1000));
		scene.setDots(t >= total - 1e-6 ? [] : [{ ref: s.ref, pts: s.pts, t: f, parts: s.parts }]);
		const pose = triggerPose(run.triggers, t);
		for (const ref of Object.keys(pose)) run.held.add(ref);
		scene.setJoints(pose);
		say(i);
	};
	const sync = () => { pressed(buttons.get('play'), run.playing); root.classList.toggle('is-running', run.playing); };
	const tick = (now) => {
		if (!run.playing) return;
		run.t += (now - run.last) / 1000; run.last = now;
		if (run.t >= total) { run.t = total; run.playing = false; frameAt(run.t); sync(); return; }
		frameAt(run.t); run.raf = window.requestAnimationFrame(tick);
	};
	const pause = () => { run.playing = false; window.cancelAnimationFrame(run.raf); sync(); };
	const play = () => {
		endEvent(); release();
		if (run.t >= total - 1e-6) run.t = 0;
		tracking.on = true; tracking.card = null;
		if (reduced.matches) { run.t = total; frameAt(run.t); sync(); return; }
		run.playing = true; run.last = performance.now(); run.raf = window.requestAnimationFrame(tick); sync();
	};
	const restart = () => { pause(); release(); run.t = 0; shownStep = -1; play(); };
	say(0); sync();
	return { play, pause, restart };
};
let runner = null;

/* ---------------------------------------------------------------- pointer, wheel and keys on the viewport */
const gestures = () => {
	const ptrs = new Map(), on = (name, fn, opt) => frame.addEventListener(name, fn, opt);
	let g = null;
	const rel = (x, y) => { const b = frame.getBoundingClientRect(); return [x - b.left - frame.clientLeft, y - b.top - frame.clientTop]; };
	const centered = (x, y) => [x - frame.clientWidth / 2, y - frame.clientHeight / 2];
	const two = () => { const [a, b] = [...ptrs.values()], [x, y] = centered(...rel((a.x + b.x) / 2, (a.y + b.y) / 2)); return [x, y, Math.hypot(a.x - b.x, a.y - b.y)]; };
	on('contextmenu', (e) => e.preventDefault());
	on('pointerdown', (e) => {
		if (e.target.closest('.ee-tools, .ee-pill, .ee-plate-label') || (e.pointerType === 'mouse' && e.button > 2)) return;
		scene.stop(); dragging = true;
		ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
		try { frame.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
		const c = scene.cam;
		if (ptrs.size === 1) g = { kind: e.button > 0 || e.shiftKey ? 'pan' : 'turn', x: e.clientX, y: e.clientY, az: c.az, tilt: c.tilt, px: c.px, py: c.py, moved: false, button: e.button, shift: e.shiftKey };
		else if (ptrs.size === 2) { const [mx, my, dist] = two(); g = { kind: 'pinch', dist, mx, my, d: c.dist, px: c.px, py: c.py, moved: true }; }
	});
	on('pointermove', (e) => {
		if (!ptrs.has(e.pointerId) || !g) return;
		ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (g.kind === 'pinch') {
			if (ptrs.size < 2) return;
			const [cx, cy, dist] = two(), k = dist / Math.max(1, g.dist);
			manual(); scene.setCamera({ dist: g.d / k, px: cx - (g.mx - g.px) * k, py: cy - (g.my - g.py) * k });
			return;
		}
		const dx = e.clientX - g.x, dy = e.clientY - g.y;
		if (!g.moved && Math.hypot(dx, dy) < E.pick.drag) return;
		g.moved = true; manual();
		if (g.kind === 'turn') scene.setCamera({ az: g.az - dx * CTL.turn, tilt: g.tilt - dy * CTL.tilt }); else scene.setCamera({ px: g.px + dx, py: g.py + dy });
	});
	const up = (e) => {
		if (!ptrs.delete(e.pointerId)) return;
		if (ptrs.size) { g = null; return; }
		dragging = false;
		if (g && !g.moved && g.kind !== 'pinch' && e.type === 'pointerup' && g.button === 0 && !g.shift) { const [x, y] = rel(e.clientX, e.clientY), id = scene.hit(x, y); if (id) follow(id); }
		g = null;
	};
	on('pointerup', up); on('pointercancel', up);
	on('wheel', (e) => {
		e.preventDefault(); scene.stop(); manual();
		const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), [mx, my] = centered(...rel(e.clientX, e.clientY));
		scene.zoomAt(Math.exp(-dy * (e.ctrlKey ? CTL.wheelPinch : CTL.wheel)), mx, my);
	}, { passive: false });
};

const keys = (e) => {
	if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || !(e.target === doc.body || root.contains(e.target))) return;
	if (e.key === 'Escape' && expanded) { e.preventDefault(); layOver(false); return; }
	if (e.shiftKey && /^Arrow/.test(e.key) && e.target === frame) {
		manual();
		const c = scene.cam;
		scene.animateTo({ ...c, tilt: clamp(c.tilt + (e.key === 'ArrowUp' ? CTL.keyTilt : e.key === 'ArrowDown' ? -CTL.keyTilt : 0), 0, CAM.limits.tiltMax), az: c.az + (e.key === 'ArrowRight' ? -CTL.keyTurn : e.key === 'ArrowLeft' ? CTL.keyTurn : 0) }, ms(CAM.moveMs / 4));
		e.preventDefault();
		return;
	}
	const t = toolFor(e);
	if (t) { e.preventDefault(); useTool(t.id, true); }
};

/* ---------------------------------------------------------------- start */
const start = () => {
	try {
		scene = new EstateScene(canvas, frame, { onResize: () => { if (auto && !dragging) scene.setCamera(auto()); }, onLost: lose });
	} catch (err) { lose(); return; }
	scene.build();
	for (const sw of doc.querySelectorAll('span.ee-swatch[data-ee-swatch]')) {
		const [group, id] = d(sw, 'eeSwatch').split(':'), of = { wires: E.wires.states, links: E.links.kinds, lights: E.lights.states };
		sw.style.setProperty('--ee-ink', rgb(P[of[group][id].color]));
	}
	show(layer, state.labels);
	pressed(tool.get('labels'), state.labels);
	root.classList.add('ee-on');
	scene.live = true; scene.resize();
	const kept = recalled();
	view = kept && kept.view && CAM.presets[kept.view] ? kept.view : V.layout.camera;
	if (kept && kept.cam) { auto = null; scene.setCamera(kept.target ? { ...kept.cam, target: kept.target } : kept.cam); } else { auto = () => scene.preset(view); scene.setCamera(auto()); }
	pressViews();
	window.addEventListener('pagehide', keepCamera);
	gestures();
	doc.addEventListener('keydown', keys);
	doc.addEventListener('click', (e) => {
		let x;
		if ((x = e.target.closest('.ee-tool[data-ee-tool]'))) { e.preventDefault(); useTool(d(x, 'eeTool'), false); }
		else if ((x = e.target.closest('button.ee-step-btn[data-ee-step]'))) { if (d(x, 'eeStep') === 'play') { if (run.playing) runner.pause(); else runner.play(); } else runner.restart(); }
	});
	if (doc.querySelector('button.ee-step-btn[data-ee-step]')) runner = player();
	if (SEL) playEvent([SEL], 'select');
	if (reduced.addEventListener) reduced.addEventListener('change', () => scene.request());
	scene.request();
};
if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})();
