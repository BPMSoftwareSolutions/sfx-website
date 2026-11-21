/* The Business World's 3D stage (designs/business-world/scripts/stage.js), window.SFXEpisodeStage: the lesson's own Spatial scene, drawn as the
 * Learning Studio's Spatial figure draws it (public/js/workbench-spatial.js: tinted terraced plates, an object on each node, an arc for each edge,
 * the flow's dots), with the characters of a story standing in it. It subclasses the shared engine (public/js/spatial-engine.js, loaded first) and
 * draws only what its data declares: world.catalog (the scene's system, every entity type and its rig, the character types, the world's machines),
 * world.view (the module's Spatial view), world.flow, world.stage (shots, walk, move, places, cast) and world.episode (cast, machines, places,
 * marks). It holds no colour, no word and no setting of its own, builds no markup, and sets the labels it is given only through custom
 * properties and `hidden`.
 *
 *   const stage = new SFXEpisodeStage(canvas, host, world, { labels: Map<'node:<id>'|'cast:<id>'|'place:<id>', HTMLElement>, onManual: () => {} });
 *   stage.state({ dots: [{ edge, u }], cast: { [castId]: { at: [x, z], facing, action, elapsed } }, nodes: { [nodeId]: { action, elapsed } }, lit: [...], current: [...] })
 *       dots: one sphere for each, at fraction u of its edge's arc. cast: where each character stands (world units), the way it faces (degrees, 0 faces +z)
 *       and the action of its type's rig it plays (the stage's walk action loops, the others play once and hold their last key). A machine of
 *       the world (a robot, a truck, a shelf rack) is given the same way under its own id, drawn at its type's own size; its move action loops.
 *       One left out stands at its home mark. nodes: the action a node's object plays. current: nodes that wear the figure's "current" ring. lit: nodes the story has
 *       reached: they keep their colour when off the flow, wear the figure's quieter ring, and edges between two lit nodes are drawn as reached.
 *       A node a cast member plays keeps its base but not its object: the character stands there instead.
 *   stage.markAt(id) -> { at: [x, z], facing }    stage.castAt(id) -> [x, y, z]    stage.nodeAt(id) -> [x, y, z]
 *   stage.followFrame(id) -> the frame that follows a cast member or a machine: it and the place it stands in
 *   stage.stroll(forward, turn) a walk through the floor: steps (forward < 0 back) and turns (left > 0) as world.stage.stroll says; the person's camera
 *   stage.shot(frame, name, ms) -> Promise        frame is ids of nodes, cast members or places (bare or 'node:' / 'cast:' / 'place:'), or 'all'
 *   stage.tool(id) 'top' | 'tilted' | 'zoom-out' | 'zoom-in' | 'fit'       stage.following (true until a hand moves the camera)
 *   SFXEpisodeStage.solo(canvas, host, catalog, typeId, { onManual }) -> a turntable of one object on a small plate: .play(action) -> Promise, .stop()
 * A drag turns, shift or the right button pans, the wheel and a pinch zoom, as in the figure; each tells options.onManual() and sets following false. */
(function () {
'use strict';
const GL = window.SFXSpatialEngine, { clamp, add, sub, scale, cross, norm, blend, mul, model } = GL.math;
const PI = Math.PI, RAD = PI / 180;
const reduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const calm = () => reduced.matches;
const free = (t) => !(t && t.closest && t.closest('button, a, input, select, textarea'));

/* ---------------------------------------------------------------- the catalog's parts, compiled for an engine */
const makeKit = (engine, C) => {
	const P = C.palette, cache = new Map(), toward = P[C.dim.toward];
	const tintOf = (i) => P[C.tints[i % C.tints.length]];
	const color = (ref, tint) => (typeof ref === 'string' ? (ref === 'tint' ? tint : P[ref]) : blend(color(ref.mix[0], tint), color(ref.mix[1], tint), ref.mix[2]));
	/* A part list with each repeat written out. A type's parts arrive packed as [mesh, at, size, color, options?], a mix as [a, b, amount]. */
	const expand = (list) => list.map((p) => (Array.isArray(p) ? { mesh: p[0], at: p[1], size: p[2], color: Array.isArray(p[3]) ? { mix: p[3] } : p[3], ...p[4] } : p))
		.flatMap((p) => Array.from({ length: p.repeat ? p.repeat.count : 1 }, (_, i) => (i ? { ...p, at: p.at.map((v, j) => v + p.repeat.step[j] * i) } : p)));
	const shape = (p) => engine.mesh(p.mesh, p.mesh === 'cone' ? (p.taper || 0) : p.mesh === 'wedge' ? (p.apex == null ? .5 : p.apex) : 0);
	/* A part list compiled for one tint and one dimming, as matrices at the object's foot. */
	const parts = (key, list, tintIndex, amount) => {
		const id = key + '|' + tintIndex + '|' + amount;
		if (!cache.has(id)) {
			const tint = tintOf(tintIndex);
			cache.set(id, expand(list).map((p) => { const c = color(p.color, tint); return { mesh: shape(p), m: model(p.at, p.size, p.rotate), color: c, dim: blend(c, toward, amount), glow: p.glow || 0 }; }));
		}
		return cache.get(id);
	};
	/* Parts at a foot: a joint's chain first (pre), then the turn and size of the whole (turn). */
	const paintParts = (list, foot, dim, pre, turn) => {
		for (const p of list) {
			let m = pre ? mul(pre, p.m) : p.m.slice();
			if (turn) m = mul(turn, m);
			m[12] += foot[0]; m[13] += foot[1]; m[14] += foot[2];
			engine.draw(p.mesh, m, dim ? p.dim : p.color, p.glow);
		}
	};
	/* An object of a type: its parts and each joint's parts, the joints standing at values (null: home). */
	const paintType = (kind, type, tintIndex, amount, foot, dim, values, turn) => {
		paintParts(parts(kind, type.parts, tintIndex, amount), foot, dim, null, turn);
		for (const j of type.rig.joints) paintParts(parts(kind + ':' + j.id, j.parts, tintIndex, amount), foot, dim, values ? engine.chainOf(type.rig, values, j.id) : null, turn);
	};
	return { tintOf, parts, paintParts, paintType };
};

/* The joint values an action stands at after elapsed seconds; a looping one wraps, the others hold their last key. */
const poseOf = (engine, type, name, elapsed, loop) => {
	const a = name && type.rig.actions[name];
	if (!a) return null;
	const u = elapsed / a.seconds;
	return GL.keysAt(engine.ease, a.keys, loop ? ((u % 1) + 1) % 1 : clamp(u, 0, 1));
};

/* ---------------------------------------------------------------- the camera's hand: a drag turns, shift or the right button pans, the wheel and a pinch zoom */
const gestures = (engine, host, touched) => {
	const K = engine.controls, canvas = engine.canvas, ptrs = new Map();
	let g = null;
	canvas.style.setProperty('touch-action', 'none');
	const rel = (x, y) => { const b = canvas.getBoundingClientRect(); return [x - b.left - b.width / 2, y - b.top - b.height / 2]; };
	const two = () => { const [a, b] = [...ptrs.values()]; return [...rel((a.x + b.x) / 2, (a.y + b.y) / 2), Math.hypot(a.x - b.x, a.y - b.y)]; };
	host.addEventListener('contextmenu', (e) => { if (free(e.target)) e.preventDefault(); });
	host.addEventListener('pointerdown', (e) => {
		if (!free(e.target) || (e.pointerType === 'mouse' && e.button > 2)) return;
		ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
		try { host.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
		const c = engine.cam;
		if (ptrs.size === 1) g = { kind: e.button > 0 || e.shiftKey ? 'pan' : 'turn', x: e.clientX, y: e.clientY, az: c.az, tilt: c.tilt, px: c.px, py: c.py, moved: false };
		else if (ptrs.size === 2) { const [mx, my, dist] = two(); g = { kind: 'pinch', dist, mx, my, d: c.dist, px: c.px, py: c.py, moved: true, told: false }; }
	});
	host.addEventListener('pointermove', (e) => {
		if (!ptrs.has(e.pointerId) || !g) return;
		ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (g.kind === 'pinch') {
			if (ptrs.size < 2) return;
			if (!g.told) { g.told = true; touched(); }
			const [cx, cy, dist] = two(), k = dist / Math.max(1, g.dist);
			engine.setCamera({ dist: g.d / k, px: cx - (g.mx - g.px) * k, py: cy - (g.my - g.py) * k });
			return;
		}
		const dx = e.clientX - g.x, dy = e.clientY - g.y;
		if (!g.moved && Math.hypot(dx, dy) < 4) return;
		if (!g.moved) { g.moved = true; touched(); }
		if (g.kind === 'turn') engine.setCamera({ az: g.az - dx * K.turn, tilt: g.tilt - dy * K.tilt }); else engine.setCamera({ px: g.px + dx, py: g.py + dy });
	});
	const up = (e) => {
		if (!ptrs.delete(e.pointerId)) return;
		if (ptrs.size) { g = null; return; }
		g = null;
	};
	host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
	host.addEventListener('wheel', (e) => {
		e.preventDefault(); touched();
		const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), [mx, my] = rel(e.clientX, e.clientY);
		engine.zoomAt(Math.exp(-dy * (e.ctrlKey ? K.wheelPinch : K.wheel)), mx, my);
	}, { passive: false });
};

/* ---------------------------------------------------------------- the episode's stage */
class SFXEpisodeStage extends GL {
	constructor(canvas, host, world, options) {
		const C = world.catalog;
		super(canvas, host, { palette: C.palette, lighting: C.lighting, camera: C.camera, controls: C.controls }, { onLost: options.onLost });
		this.world = world; this.C = C; this.S = world.stage; this.labels = options.labels; this.told = options.onManual;
		this.kit = makeKit(this, C);
		this.following = true; this.kind = 'tilted'; this.auto = null;
		this.s = { dots: [], cast: {}, nodes: {}, lit: new Set(), current: new Set() };
		this.build();
		this.ready = true; this.live = true;
		this.auto = () => this.preset(this.kind);
		this.resize();
		this.setCamera(this.auto());
		gestures(this, host, () => { this.stop(); this.following = false; this.auto = null; this.told(); });
	}

	/* ---- the scene's data, as the figure sets it: plates, objects, arcs; then what an episode adds: places, marks, cast */
	build() {
		const { C, world, S } = this, view = world.view, ep = world.episode, u = C.world.unit, [x0, y0, w, h] = view.content, cx = x0 + w / 2, cy = y0 + h / 2;
		const wx = (v) => (v - cx) / u, wz = (v) => (v - cy) / u, T = C.plates;
		this.wx = wx; this.wz = wz;
		const plates = view.groups.map((g, i) => ({ id: g.id, x1: wx(g.box[0]), x2: wx(g.box[0] + g.box[2]), z1: wz(g.box[1]), z2: wz(g.box[1] + g.box[3]), tint: i % C.tints.length, level: 0 }));
		for (const p of [...plates].sort((a, b) => b.z2 - a.z2)) p.level = plates.reduce((hi, o) => (o !== p && o.z1 >= p.z2 - 1e-6 ? Math.max(hi, o.level + T.terraceStep) : hi), 0);
		const plateOf = new Map(plates.map((p) => [p.id, p]));
		const objs = view.nodes.map((n) => { const p = plateOf.get(n.group); return { id: n.id, kind: n.object, tint: p.tint, pos: [wx(n.box[0] + n.box[2] / 2), p.level, wz(n.box[1] + n.box[3] / 2)], box: n.box }; });
		const byId = new Map(objs.map((o) => [o.id, o]));
		const arcs = view.edges.map((e) => ({ id: e.id, from: byId.get(e.from), to: byId.get(e.to) }));
		const xs = plates.flatMap((p) => [p.x1, p.x2]), zs = plates.flatMap((p) => [p.z1, p.z2]);
		this.plates = plates; this.objs = objs; this.byId = byId; this.arcs = arcs; this.arcById = new Map(arcs.map((a) => [a.id, a]));
		this.bounds = { low: [Math.min(...xs), 0, Math.min(...zs)], high: [Math.max(...xs), Math.max(...plates.map((p) => p.level)), Math.max(...zs)] };
		// What is on the flow: the nodes its edges touch. Everything else is dimmed, as the figure dims a node off the picked flow.
		const onEdges = new Set(world.flow.steps.flat());
		this.onFlow = new Set(view.edges.filter((e) => onEdges.has(e.id)).flatMap((e) => [e.from, e.to]));
		// The cast: each character's type, tint and home; the nodes they play. Then the machines: each its world type, at its own size.
		const chars = world.cast.characters;
		this.cast = ep.cast.map((c) => { const ch = chars.find((x) => x.id === c.character), at = chars.indexOf(ch); return { id: c.character, kind: ch.object, type: C.types[ch.object], tint: at, plays: c.plays || null, home: c.home, scale: S.cast.scale, loop: S.walk.action }; })
			.concat((ep.machines || []).map((m, i) => ({ id: m.id, kind: m.object, type: C.types[m.object], tint: i, plays: null, home: m.home, scale: 1, loop: S.move.action })));
		this.played = new Set(this.cast.filter((c) => c.plays).map((c) => c.plays));
		this.marks = new Map(ep.scene.marks.map((m) => [m.id, m]));
		// The parts the story moves or acts with: each keeps its own place to come back to; the story's state says where it is now.
		this.actors = new Set(ep.beats.flatMap((b) => [...Object.keys(b.blocking || {}), ...(b.actions || []).map((a) => a.who)]).filter((id) => byId.has(id)));
		for (const id of this.actors) { const o = byId.get(id); o.home = o.pos.slice(); o.facing = 0; o.acting = null; }
		// The places: a low wall behind and beside the cells of a place's nodes, a cell being a node's box, at least as wide as the object's base.
		const half = C.base.disc.size[0] / 2, wall = S.places;
		this.places = ep.scene.places.map((pl) => {
			let x1 = Infinity, x2 = -Infinity, z1 = Infinity, z2 = -Infinity, lo = Infinity, hi = -Infinity;
			for (const id of pl.nodes) {
				const o = byId.get(id), b = o.box;
				x1 = Math.min(x1, wx(b[0]), o.pos[0] - half); x2 = Math.max(x2, wx(b[0] + b[2]), o.pos[0] + half);
				z1 = Math.min(z1, wz(b[1]), o.pos[2] - half); z2 = Math.max(z2, wz(b[1] + b[3]), o.pos[2] + half);
				lo = Math.min(lo, o.pos[1]); hi = Math.max(hi, o.pos[1]);
			}
			x1 += wall.inset; x2 -= wall.inset; z1 += wall.inset; z2 -= wall.inset;
			return { id: pl.place, x1, x2, z1, z2, lo, hi, top: hi + wall.wallHeight, sign: [(x1 + x2) / 2, hi + wall.wallHeight + wall.wallHeight / 2, z1] };
		});
		// The camera frames the plates, the tops of the objects with room for their labels, the walls and signs, and where the cast may stand.
		const K = C.camera, pts = [], { low, high } = this.bounds, tall = Math.max(...this.cast.map((c) => c.type.labelHeight * c.scale));
		for (const p of plates) for (const x of [p.x1, p.x2]) for (const z of [p.z1, p.z2]) pts.push([x, p.level, z]);
		for (const o of objs) pts.push([o.pos[0], o.pos[1], o.pos[2]], [o.pos[0], o.pos[1] + C.types[o.kind].labelHeight + K.fit.headroom, o.pos[2]]);
		for (const pl of this.places) for (const x of [pl.x1, pl.x2]) for (const z of [pl.z1, pl.z2]) pts.push([x, pl.lo, z], [x, pl.sign[1] + wall.wallHeight, z]);
		for (const m of this.marks.keys()) { const a = this.markAt(m).at; pts.push([a[0], this.groundAt(a[0], a[1]), a[1]], [a[0], this.groundAt(a[0], a[1]) + tall + K.fit.headroom, a[1]]); }
		this.frame(pts, [(low[0] + high[0]) / 2, high[1] / 2 + .6, (low[2] + high[2]) / 2]);
	}

	/* ---- what the page asks of it */
	markAt(id) {
		const m = this.marks.get(id), o = this.byId.get(m.node);
		return { at: [o.pos[0] + m.offset[0], o.pos[2] + m.offset[1]], facing: m.facing };
	}
	/* The level of the plate under a point, or of the nearest plate. */
	groundAt(x, z) {
		let best = null, bd = Infinity;
		for (const p of this.plates) {
			const d = Math.hypot(Math.max(p.x1 - x, 0, x - p.x2), Math.max(p.z1 - z, 0, z - p.z2));
			if (d < bd - 1e-9 || (Math.abs(d - bd) <= 1e-9 && p.level > best.level)) { best = p; bd = d; }
		}
		return best.level;
	}
	/* Where a cast member stands now: the state's, else its home mark. */
	standing(c) {
		const given = this.s.cast[c.id], home = this.markAt(c.home);
		return given ? { at: given.at, facing: given.facing, action: given.action, elapsed: given.elapsed } : { at: home.at, facing: home.facing, action: null, elapsed: 0 };
	}
	castAt(id) {
		if (this.actors.has(id)) return this.byId.get(id).pos.slice();
		const c = this.cast.find((x) => x.id === id), at = this.standing(c).at;
		return [at[0], this.groundAt(at[0], at[1]), at[1]];
	}
	nodeAt(id) { return this.byId.get(id).pos.slice(); }
	/* A walk through the floor: the point the camera looks at steps along the ground the way the camera faces, the camera turns about it, and
	 * the first step brings it down to the stroll's tilt and distance. A walk stays within the floor's edge and its margin. As with a drag, the
	 * person has the camera now. */
	stroll(forward, turn) {
		const W = this.S.stroll, cam = this.cam, { low, high } = this.bounds;
		this.stop(); this.following = false; this.auto = null; this.told();
		const az = cam.az + turn * W.turn, yaw = az * RAD, t = this.target.slice();
		t[0] = clamp(t[0] - Math.sin(yaw) * forward * W.step, low[0] - W.margin, high[0] + W.margin);
		t[2] = clamp(t[2] - Math.cos(yaw) * forward * W.step, low[2] - W.margin, high[2] + W.margin);
		t[1] = this.groundAt(t[0], t[2]);
		this.animateTo({ tilt: Math.min(cam.tilt, W.tilt), az, dist: Math.min(cam.dist, W.distance), px: 0, py: 0, target: t }, this.ms(W.ms));
	}
	/* What a camera that follows a cast member or a machine frames: it and the place it stands in (the nearest place when it is between two). */
	followFrame(id) {
		const p = this.castAt(id);
		let best = null, bd = Infinity;
		for (const pl of this.places) { const d = Math.hypot(Math.max(pl.x1 - p[0], 0, p[0] - pl.x2), Math.max(pl.z1 - p[2], 0, p[2] - pl.z2)); if (d < bd) { bd = d; best = pl; } }
		return best ? ['cast:' + id, 'place:' + best.id] : ['cast:' + id];
	}
	state(next) {
		this.s = { dots: next.dots || [], cast: next.cast || {}, nodes: next.nodes || {}, lit: new Set(next.lit || []), current: new Set(next.current || []) };
		for (const id of this.actors) {
			const o = this.byId.get(id), here = this.s.cast[id];
			if (here) { o.pos = [here.at[0], this.groundAt(here.at[0], here.at[1]), here.at[1]]; o.facing = here.facing; o.acting = here.action ? { action: here.action, elapsed: here.elapsed } : null; }
			else { o.pos = o.home.slice(); o.facing = 0; o.acting = null; }
		}
		this.request();
	}

	/* ---- the camera: shots, tools, its hand */
	ms(ms) { return calm() && this.S.reducedMotion.cutCamera ? 0 : ms; }
	/* The points a frame shows: each node's, cast member's or place's foot and the top of its label's room. */
	pointsOf(frame) {
		const out = [], bare = (id) => id.replace(/^(node|cast|place):/, '');
		for (const raw of frame) {
			const id = bare(raw), c = raw.indexOf('place:') !== 0 && raw.indexOf('node:') !== 0 && this.cast.find((x) => x.id === id), pl = !c && this.places.find((x) => x.id === id);
			if (c) { const p = this.castAt(id); out.push(p, add(p, [0, c.type.labelHeight * c.scale, 0])); }
			else if (pl) out.push([pl.x1, pl.lo, pl.z1], [pl.x2, pl.lo, pl.z2], [pl.x1, pl.sign[1], pl.z1], [pl.x2, pl.sign[1], pl.z1]);
			else { const o = this.byId.get(id); out.push(o.pos, add(o.pos, [0, this.C.types[o.kind].labelHeight, 0])); }
		}
		return out;
	}
	/* The camera that frames the scene whole, from an angle (the scene's own framing is kept). */
	wholeAt(tilt, az) { const c = this.fit(tilt, az); return { ...c, target: this.target }; }
	shot(frame, name, ms) {
		const s = this.S.shots[name];
		this.auto = frame === 'all' ? () => this.wholeAt(s.tilt, s.azimuth) : () => this.fitOn(this.pointsOf(frame), s.tilt, s.azimuth);
		return this.animateTo(this.auto(), this.ms(ms));
	}
	tool(id) {
		const K = this.controls, ease = this.ms(this.camera.easeMs);
		this.stop(); this.following = false; this.told();
		if (id === 'top' || id === 'tilted') { this.kind = id; this.auto = () => this.preset(id); this.animateTo(this.auto(), ease); }
		else if (id === 'fit') { this.auto = () => this.preset(this.kind); this.animateTo(this.auto(), ease); }
		else { this.auto = null; this.zoomAt(id === 'zoom-in' ? K.zoomTool : 1 / K.zoomTool, 0, 0); }
	}
	/* A changed size refits the camera, unless a hand has it. */
	onResize() { if (this.auto) this.setCamera(this.auto()); }

	/* ---- drawing, as the figure draws: the floor and the plates behind, then the arcs, the objects and the dots; then the labels over the canvas */
	paint() { this.floor(); this.platesPaint(); this.wallsPaint(); this.behind = false; this.arcsPaint(); this.nodesPaint(); this.castPaint(); this.dotsPaint(); }
	afterPaint() { this.placeLabels(); }
	edgePoint(a, t) {
		const E = this.C.edges, p = add(a.from.pos, [0, E.anchor, 0]), q = add(a.to.pos, [0, E.anchor, 0]), len = Math.hypot(q[0] - p[0], q[2] - p[2]);
		return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + Math.sin(t * PI) * Math.min(E.liftMax, len * E.lift), p[2] + (q[2] - p[2]) * t];
	}
	floor() {
		const F = this.C.floor, P = this.C.palette, b = this.bounds, step = F.grid;
		const x1 = Math.floor((b.low[0] - F.pad) / step) * step, x2 = Math.ceil((b.high[0] + F.pad) / step) * step, z1 = Math.floor((b.low[2] - F.pad) / step) * step, z2 = Math.ceil((b.high[2] + F.pad) / step) * step;
		this.draw('box', model([(x1 + x2) / 2, F.slab.y, (z1 + z2) / 2], [x2 - x1, F.slab.thickness, z2 - z1]), P[F.slab.color]);
		const ln = [];
		for (let x = x1; x <= x2 + 1e-9; x += step) ln.push(x, F.lines.y, z1, x, F.lines.y, z2);
		for (let z = z1; z <= z2 + 1e-9; z += step) ln.push(x1, F.lines.y, z, x2, F.lines.y, z);
		this.lines(ln, P[F.lines.color], F.lines.opacity);
	}
	platesPaint() {
		const T = this.C.plates, P = this.C.palette;
		for (const p of this.plates) {
			const tint = this.kit.tintOf(p.tint), top = p.level - T.sink, y = p.level + T.outlineLift;
			this.draw('box', model([(p.x1 + p.x2) / 2, top - T.thickness / 2, (p.z1 + p.z2) / 2], [p.x2 - p.x1, T.thickness, p.z2 - p.z1]), blend(P[T.base], tint, T.tintMix));
			this.lines([p.x1, y, p.z1, p.x2, y, p.z1, p.x2, y, p.z1, p.x2, y, p.z2, p.x2, y, p.z2, p.x1, y, p.z2, p.x1, y, p.z2, p.x1, y, p.z1], tint, T.outlineOpacity);
		}
	}
	/* Each place's room: a wall behind its cells and one at each side, open to the viewer, and a sign on the back wall. */
	wallsPaint() {
		const W = this.S.places, P = this.C.palette, wall = P[W.color], sign = P[W.signColor], t = W.wallThickness, hgt = W.wallHeight;
		for (const p of this.places) {
			const rise = p.top - p.lo, mid = p.lo + rise / 2;
			this.draw('box', model([(p.x1 + p.x2) / 2, mid, p.z1], [p.x2 - p.x1 + t, rise, t]), wall);
			for (const x of [p.x1, p.x2]) this.draw('box', model([x, mid, (p.z1 + p.z2) / 2], [t, rise, p.z2 - p.z1]), wall);
			this.draw('box', model(p.sign, [hgt, hgt, t]), sign, .25);
		}
	}
	arcsPaint() {
		const E = this.C.edges, col = this.C.palette[E.color], active = new Set(this.s.dots.map((d) => d.edge));
		for (const a of this.arcs) {
			const s = E.states[active.has(a.id) ? 'active' : this.s.lit.has(a.from.id) && this.s.lit.has(a.to.id) ? 'reached' : 'dim'];
			let prev = this.edgePoint(a, 0);
			for (let i = 1; i <= E.segments; i++) { const p = this.edgePoint(a, i / E.segments); this.tube(prev, p, s.width, col, s.opacity); prev = p; }
			const tip = this.edgePoint(a, E.arrow.at), before = this.edgePoint(a, E.arrow.before), dir = norm(sub(tip, before)), side = norm(cross(dir, [0, 1, 0])), base = sub(tip, scale(dir, E.arrow.length));
			for (const k of [1, -1]) this.tube(add(base, scale(side, E.arrow.half * k)), tip, s.width, col, s.arrow);
		}
	}
	nodesPaint() {
		const C = this.C, K = this.kit, held = calm() && this.S.reducedMotion.holdCast, amount = C.dim.amount;
		for (const o of this.objs) {
			const lit = this.s.lit.has(o.id), now = this.s.current.has(o.id), dim = this.onFlow.size > 0 && !this.onFlow.has(o.id) && !lit && !now;
			K.paintParts(K.parts('base', [C.base.disc, C.base.pedestal], o.tint, amount), o.pos, dim);
			if (now) K.paintParts(K.parts('current', C.current, o.tint, amount), o.pos, false);
			else if (lit) K.paintParts(K.parts('lit', [C.selected[1]], o.tint, amount), o.pos, false);
			if (this.played.has(o.id)) continue;
			const given = o.acting || this.s.nodes[o.id], type = C.types[o.kind], turn = o.facing ? model([0, 0, 0], [1, 1, 1], [0, o.facing * RAD, 0]) : null;
			K.paintType(o.kind, type, o.tint, amount, o.pos, dim, held || !given ? null : poseOf(this, type, given.action, given.elapsed, given.action === this.S.move.action), turn);
		}
	}
	castPaint() {
		const S = this.S, K = this.kit, held = calm() && S.reducedMotion.holdCast, amount = S.cast.offFlowDim;
		for (const c of this.cast) {
			const sc = c.scale;
			const here = this.standing(c), foot = [here.at[0], this.groundAt(here.at[0], here.at[1]), here.at[1]];
			let near = null, bd = Infinity;
			for (const o of this.objs) { const d = Math.hypot(o.pos[0] - here.at[0], o.pos[2] - here.at[1]); if (d < bd) { bd = d; near = o; } }
			const turn = model([0, 0, 0], [sc, sc, sc], [0, here.facing * RAD, 0]);
			K.paintType('cast:' + c.kind, c.type, c.tint, amount, foot, this.onFlow.size > 0 && !this.onFlow.has(near.id), held ? null : poseOf(this, c.type, here.action, here.elapsed, here.action === c.loop), turn);
		}
	}
	/* One dot for each {edge, u}: a fork shows several, each at its own fraction of its own arc. */
	dotsPaint() {
		const D = this.C.dot, P = this.C.palette;
		for (const d of this.s.dots) {
			const p = this.edgePoint(this.arcById.get(d.edge), clamp(d.u, 0, 1)), s = D.radius, c = s * D.coreScale;
			this.draw('sphere', model(p, [s, s, s]), P[D.color], .7);
			this.draw('sphere', model(p, [c, c, c]), P[D.core], 1);
		}
	}

	/* ---- labels over the canvas, placed through --sp-x, --sp-y and --sp-z; a part behind the camera or off the canvas hides its label */
	placeLabels() {
		const W = this.width, H = this.height, C = this.C, taken = [];
		const show = (e, on) => { if (e.hidden === on) e.hidden = !on; };
		const put = (e, x, y, z) => { e.style.setProperty('--sp-x', x.toFixed(1)); e.style.setProperty('--sp-y', y.toFixed(1)); e.style.setProperty('--sp-z', String(z)); };
		const layer = (q) => Math.max(3, Math.round(90 - q.depth));
		for (const p of this.places) {
			const e = this.labels.get('place:' + p.id), q = this.project(p.sign);
			if (!e) continue;
			const on = !!q && q.x > 0 && q.x < W && q.y > 0 && q.y < H;
			show(e, on);
			if (!on) continue;
			const w = e.offsetWidth, h = e.offsetHeight, x = clamp(q.x, w / 2 + 4, Math.max(w / 2 + 4, W - w / 2 - 4));
			put(e, x, q.y, layer(q));
			taken.push({ l: x - w / 2 - 3, r: x + w / 2 + 3, t: q.y - h / 2 - 3, b: q.y + h / 2 + 3 });
		}
		// A pill sits over the top of its part, moved aside by the first of the figure's candidate places that overlaps the least.
		const pill = (e, q) => {
			if (!q || q.x < 0 || q.x > W || q.y < 0 || q.y > H) { show(e, false); return; }
			show(e, true);
			const w = e.offsetWidth, h = e.offsetHeight, want = q.y - 7, side = Math.min(90, w * .65 + 12);
			let best = null;
			for (const [dx, dy] of [[0, 0], [0, -h - 7], [-side, 0], [side, 0], [-side, -h - 7], [side, -h - 7], [-side, h + 8], [side, h + 8], [0, h + 13]]) {
				const x = clamp(q.x + dx, w / 2 + 8, Math.max(w / 2 + 8, W - w / 2 - 8)), y = clamp(want + dy, h + 10, H - 18), box = { l: x - w / 2 - 3, r: x + w / 2 + 3, t: y - h - 3, b: y + 3 };
				let overlap = 0;
				for (const t of taken) overlap += Math.max(0, Math.min(box.r, t.r) - Math.max(box.l, t.l)) * Math.max(0, Math.min(box.b, t.b) - Math.max(box.t, t.t));
				const score = overlap * 4 + Math.hypot(x - q.x, y - want) + (dy > 0 ? 18 : 0);
				if (!best || score < best.score) best = { x, y, box, score };
			}
			taken.push(best.box);
			put(e, best.x, best.y, layer(q));
		};
		for (const c of this.cast) { const e = this.labels.get('cast:' + c.id); if (e) pill(e, this.project(add(this.castAt(c.id), [0, c.type.labelHeight * c.scale, 0]))); }
		for (const o of this.objs) { const e = this.labels.get('node:' + o.id); if (e) pill(e, this.project(add(o.pos, [0, C.types[o.kind].labelHeight, 0]))); }
	}
}

/* ---------------------------------------------------------------- one object on a turntable */
class Solo extends GL {
	constructor(canvas, host, catalog, typeId, options) {
		super(canvas, host, { palette: catalog.palette, lighting: catalog.lighting, camera: catalog.camera, controls: catalog.controls }, {});
		const C = catalog, K = C.camera;
		this.C = C; this.kind = typeId; this.type = C.types[typeId]; this.kit = makeKit(this, C);
		this.reach = C.base.disc.size[0] / 2 + C.floor.grid / 2; this.spin = !calm(); this.act = null; this.raf = 0; this.speed = C.controls.keyTurn;
		const r = this.reach, top = this.type.labelHeight + K.fit.headroom;
		this.frame([[-r, 0, -r], [r, 0, -r], [r, 0, r], [-r, 0, r], [0, top, 0]], [0, top / 2, 0]);
		this.ready = true; this.live = true;
		Object.assign(this.cam, { tilt: K.presets.tilted.tilt, az: K.presets.tilted.azimuth });
		this.resize();
		this.setCamera(this.fit(this.cam.tilt, this.cam.az));
		gestures(this, host, () => { super.stop(); this.spin = false; options.onManual(); });
		if (this.spin) this.loop();
	}
	/* The small plate the object stands on, then the object and its base. */
	paint() {
		const C = this.C, T = C.plates, P = C.palette, K = this.kit, tint = K.tintOf(0), r = this.reach, y = -T.outlineLift;
		this.draw('box', model([0, -T.sink - T.thickness / 2, 0], [2 * r, T.thickness, 2 * r]), blend(P[T.base], tint, T.tintMix));
		this.lines([-r, y, -r, r, y, -r, r, y, -r, r, y, r, r, y, r, -r, y, r, -r, y, r, -r, y, -r], tint, T.outlineOpacity);
		this.behind = false;
		K.paintParts(K.parts('base', [C.base.disc, C.base.pedestal], 0, C.dim.amount), [0, 0, 0], false);
		K.paintType(this.kind, this.type, 0, C.dim.amount, [0, 0, 0], false, this.joints.get('solo') || null);
	}
	onResize() { this.setCamera(this.fit(this.cam.tilt, this.cam.az)); }
	/* One frame loop for the turn and the action; it ends when neither is running or the host has left the page. */
	loop() {
		if (this.raf) return;
		let last = performance.now();
		const step = (now) => {
			this.raf = 0;
			if (!this.host.isConnected) { this.spin = false; this.finish(); return; }
			const dt = (now - last) / 1000;
			last = now;
			if (this.spin) this.setCamera({ az: this.cam.az + dt * this.speed });
			if (this.act) {
				const t = (now - this.act.t0) / 1000;
				if (t >= this.act.a.seconds) this.finish(); else this.setJoints({ solo: GL.keysAt(this.ease, this.act.a.keys, t / this.act.a.seconds) });
			}
			if (this.spin || this.act) this.raf = window.requestAnimationFrame(step);
		};
		this.raf = window.requestAnimationFrame(step);
	}
	/* The action ends: the object stands home. */
	finish() {
		const act = this.act;
		this.act = null;
		this.setJoints({ solo: null });
		if (act) act.resolve();
	}
	/* Poses the type's action over its seconds; resolves when it has finished (or been stopped). */
	play(name) {
		const a = this.type.rig.actions[name];
		if (!a) return Promise.resolve();
		this.finish();
		return new Promise((resolve) => { this.act = { a, t0: performance.now(), resolve }; this.loop(); });
	}
	/* Ends the action (the object stands home) and the turn. */
	stop() {
		super.stop();
		this.spin = false;
		if (this.raf) { window.cancelAnimationFrame(this.raf); this.raf = 0; }
		this.finish();
	}
}

SFXEpisodeStage.solo = (canvas, host, catalog, typeId, options) => new Solo(canvas, host, catalog, typeId, options);
window.SFXEpisodeStage = SFXEpisodeStage;
})();
