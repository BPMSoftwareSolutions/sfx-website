/* The Learning Studio's Spatial view (designs/sidefx-learning-studio-spatial-v05, approved 2026-11-19): every teaching figure's
 * Flat | Spatial switch. Spatial draws the figure's view data (data-sp-view, drawn by the server with the page's catalog in
 * data-sp-catalog) as a WebGL scene of the catalog's objects: an object for each node, a tinted plate for each group, an arc for
 * each edge and the picked flow's dot; Canvas 2D draws it where WebGL is missing. The server draws every element and every word.
 * This file builds no markup: it toggles classes, sets attributes, text and CSS custom properties on what is there, and draws on
 * the canvas through public/js/spatial-engine.js (SFXSpatialEngine, loaded first), which holds the 3D layer this file draws its scene
 * with. The drawing's SMIL clock is public/js/workbench.js's; this reads it for the dot and restores it on leaving Spatial.
 * Deep links: ?sp-figure=SECTION&sp-mode=spatial|flat&sp-flow=N&sp-step=K&sp-select=NODE&sp-view=top|tilted&sp-expand=1&sp-still=1.
 * Every selector is a literal, so the hooks the test suite extracts are all the hooks there are:
 * contracts/ui/workbench-spatial-hooks.json declares exactly those. */
(function () {
'use strict';
const doc = document, root = doc.querySelector('[data-sp-catalog]');
if (!root) return;
// The page's catalog: data its contract and the learning crawl hold, so it is read as it is.
const C = JSON.parse(root.dataset.spCatalog);
const PI = Math.PI, KEY = 'sfx.spatial.mode';
// How the scene answers a drag, a key, the wheel and the screen: the policy's controls (policy/learning-spatial), in the catalog.
const CTL = C.controls, TURN = CTL.turn, TILT = CTL.tilt, KEY_TURN = CTL.keyTurn, KEY_TILT = CTL.keyTilt, ZOOM_KEY = CTL.zoomKey, ZOOM_TOOL = CTL.zoomTool, WHEEL = CTL.wheel, WHEEL_PINCH = CTL.wheelPinch;
const mq = (q) => (window.matchMedia ? window.matchMedia(q) : { matches: false });
const reduced = mq('(prefers-reduced-motion: reduce)');
const figs = [];
let raf = 0;

// The 3D layer (public/js/spatial-engine.js) holds the vectors, the shapes, the camera and both painters; this file holds the scene.
const GL = window.SFXSpatialEngine, { clamp, add, sub, scale, cross, norm, blend, rgb, mul, model } = GL.math;
const { expand: expandParts, meshParameter } = GL.parts;
const d = (e, k) => e.dataset[k];
const by = (list, k) => new Map([...list].map((e) => [d(e, k), e]));
const pressed = (e, on) => e.setAttribute('aria-pressed', on ? 'true' : 'false');
const show = (e, on) => { if (e && e.hasAttribute('hidden') === on) { if (on) e.removeAttribute('hidden'); else e.setAttribute('hidden', ''); } };
const ms = () => (reduced.matches ? 0 : C.camera.easeMs);
const remembered = () => { try { return window.sessionStorage.getItem(KEY); } catch (e) { return null; } };
const remember = (v) => { try { window.sessionStorage.setItem(KEY, v); } catch (e) { /* private window */ } };

/* ---------------------------------------------------------------- the renderer of one figure */
const make = (f, onResize) => {
	const canvas = f.canvas, P = C.palette, E = C.edges, K = C.camera;
	const tintOf = (i) => P[C.tints[i % C.tints.length]];
	const cache = new Map();
	let scene = { plates: [], objs: [], arcs: [], notes: [], bounds: null }, st = { selectedId: null, currentIds: new Set(), activeEdges: new Set(), reached: new Set(), dim: new Set(), tags: new Set(), focus: new Set(), dot: null };
	let marks = '';
	// The engine draws a pass: the floor and the plates behind, then the arcs, the objects and the dot, then the labels over the canvas.
	const r = new (class extends GL {
		paint() { floor(); platesPaint(); this.behind = false; arcsPaint(); objectsPaint(); dotPaint(); }
		afterPaint() { placeLabels(); }
	})(canvas, f.stage, { palette: P, lighting: C.lighting, camera: K, controls: CTL }, { onResize, onLost: () => f.lose() });
	const draw = (kind, m, color, emission, alpha) => r.draw(kind, m, color, emission, alpha), lines = (points, color, alpha) => r.lines(points, color, alpha), tube = (a, b, px, color, alpha) => r.tube(a, b, px, color, alpha), project = (p) => r.project(p);


	/* the catalog's colors and parts */
	const color = (ref, tint) => (typeof ref === 'string' ? (ref === 'tint' ? tint : P[ref]) : blend(color(ref.mix[0], tint), color(ref.mix[1], tint), ref.mix[2]));
	/* The shape a part is drawn with: a cone and a wedge are made once for each taper and apex a part declares. */
	const shape = (p) => r.mesh(p.mesh, meshParameter(p));
	/* A part list compiled for one tint, with its dimmed colors, as matrices at the object's foot. */
	const parts = (key, list, tintIndex) => {
		const id = key + '|' + tintIndex;
		if (!cache.has(id)) {
			const tint = tintOf(tintIndex), toward = P[C.dim.toward];
			cache.set(id, expandParts(list).map((p) => { const c = color(p.color, tint); return { mesh: shape(p), m: model(p.at, p.size, p.rotate), color: c, dim: blend(c, toward, C.dim.amount), glow: p.glow || 0 }; }));
		}
		return cache.get(id);
	};
	/* Parts at a foot, a joint's moved first by its chain (pre). */
	const paintParts = (list, foot, dim, pre) => { for (const p of list) { const m = pre ? mul(pre, p.m) : p.m.slice(); m[12] += foot[0]; m[13] += foot[1]; m[14] += foot[2]; draw(p.mesh, m, dim ? p.dim : p.color, p.glow); } };

	/* the scene */
	r.setScene = (view) => {
		const u = C.world.unit, [x0, y0, w, h] = view.content, cx = x0 + w / 2, cy = y0 + h / 2, wx = (v) => (v - cx) / u, wz = (v) => (v - cy) / u;
		const plates = view.groups.map((g, i) => ({ id: g.id, x1: wx(g.box[0]), x2: wx(g.box[0] + g.box[2]), z1: wz(g.box[1]), z2: wz(g.box[1] + g.box[3]), tint: i % C.tints.length, level: 0 }));
		// The back rows stand higher: a plate rises one step above the tallest plate wholly in front of it.
		for (const p of [...plates].sort((a, b) => b.z2 - a.z2)) p.level = plates.reduce((hi, o) => (o !== p && o.z1 >= p.z2 - 1e-6 ? Math.max(hi, o.level + C.plates.terraceStep) : hi), 0);
		const plateOf = new Map(plates.map((p) => [p.id, p]));
		const objs = view.nodes.map((n) => { const p = plateOf.get(n.group); return { id: n.id, kind: n.object, tint: p.tint, pos: [wx(n.box[0] + n.box[2] / 2), p.level, wz(n.box[1] + n.box[3] / 2)] }; });
		const byId = new Map(objs.map((o) => [o.id, o]));
		const arcs = view.edges.filter((e) => byId.has(e.from) && byId.has(e.to)).map((e) => ({ id: e.id, from: byId.get(e.from), to: byId.get(e.to) }));
		const notes = view.notes.filter((n) => byId.has(n.node)).map((n) => ({ obj: byId.get(n.node), el: f.noteEl.get(n.node) }));
		const xs = plates.flatMap((p) => [p.x1, p.x2]), zs = plates.flatMap((p) => [p.z1, p.z2]);
		scene = { plates, objs, byId, arcs, notes, bounds: { low: [Math.min(...xs), 0, Math.min(...zs)], high: [Math.max(...xs), Math.max(...plates.map((p) => p.level)), Math.max(...zs)] } };
		// The camera frames the whole scene: the plates and the tops of the objects, with room above for their labels.
		const { low, high } = scene.bounds, pts = [];
		for (const p of scene.plates) for (const x of [p.x1, p.x2]) for (const z of [p.z1, p.z2]) pts.push([x, p.level, z]);
		for (const o of scene.objs) pts.push([o.pos[0], o.pos[1], o.pos[2]], [o.pos[0], o.pos[1] + C.types[o.kind].labelHeight + K.fit.headroom, o.pos[2]]);
		r.frame(pts, [(low[0] + high[0]) / 2, high[1] / 2 + .6, (low[2] + high[2]) / 2]);
		r.ready = true;
		for (const p of plates) { const e = f.plateEl.get(p.id); if (e) e.style.setProperty('--sp-tint', rgb(tintOf(p.tint))); }
		for (const o of objs) {
			const c = rgb(tintOf(o.tint)), line = f.line.get(o.id), tip = f.tip.get(o.id);
			if (line) line.style.setProperty('--sp-tint', c);
			if (tip) tip.style.setProperty('--sp-tint', c);
		}
		r.setState({});
	};
	/* The action an object's type plays for a name (its rig's), or null. */
	r.actionOf = (id, name) => { const o = scene.byId.get(id); return o ? C.types[o.kind].rig.actions[name] || null : null; };
	/* What frames some nodes: each one's foot and the top of its label's room. */
	r.pointsOf = (ids) => ids.flatMap((id) => { const o = scene.byId.get(id); return o ? [o.pos, add(o.pos, [0, C.types[o.kind].labelHeight, 0])] : []; });
	r.setState = (next) => {
		for (const k of Object.keys(next)) st[k] = ['reached', 'dim', 'tags', 'currentIds', 'activeEdges', 'focus'].includes(k) ? new Set(next[k]) : next[k];
		const key = st.selectedId + '|' + [...st.currentIds] + '|' + [...st.dim];
		if (key !== marks) {
			marks = key;
			for (const [id, b] of f.pill) {
				b.classList.toggle('is-selected', st.selectedId === id); b.classList.toggle('is-current', st.currentIds.has(id)); b.classList.toggle('is-dim', st.dim.has(id));
				pressed(b, st.selectedId === id);
			}
		}
		r.request();
	};

	const edgePoint = (a, t) => {
		const p = add(a.from.pos, [0, E.anchor, 0]), q = add(a.to.pos, [0, E.anchor, 0]), len = Math.hypot(q[0] - p[0], q[2] - p[2]);
		return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + Math.sin(t * PI) * Math.min(E.liftMax, len * E.lift), p[2] + (q[2] - p[2]) * t];
	};
	const floor = () => {
		const F = C.floor, b = scene.bounds, step = F.grid;
		const x1 = Math.floor((b.low[0] - F.pad) / step) * step, x2 = Math.ceil((b.high[0] + F.pad) / step) * step, z1 = Math.floor((b.low[2] - F.pad) / step) * step, z2 = Math.ceil((b.high[2] + F.pad) / step) * step;
		draw('box', model([(x1 + x2) / 2, F.slab.y, (z1 + z2) / 2], [x2 - x1, F.slab.thickness, z2 - z1]), P[F.slab.color]);
		const ln = [];
		for (let x = x1; x <= x2 + 1e-9; x += step) ln.push(x, F.lines.y, z1, x, F.lines.y, z2);
		for (let z = z1; z <= z2 + 1e-9; z += step) ln.push(x1, F.lines.y, z, x2, F.lines.y, z);
		lines(ln, P[F.lines.color], F.lines.opacity);
	};
	const platesPaint = () => {
		const T = C.plates;
		for (const p of scene.plates) {
			const tint = tintOf(p.tint), top = p.level - T.sink, y = p.level + T.outlineLift;
			draw('box', model([(p.x1 + p.x2) / 2, top - T.thickness / 2, (p.z1 + p.z2) / 2], [p.x2 - p.x1, T.thickness, p.z2 - p.z1]), blend(P[T.base], tint, T.tintMix));
			lines([p.x1, y, p.z1, p.x2, y, p.z1, p.x2, y, p.z1, p.x2, y, p.z2, p.x2, y, p.z2, p.x1, y, p.z2, p.x1, y, p.z2, p.x1, y, p.z1], tint, T.outlineOpacity);
		}
	};
	/* An arc the Reveal flow's code carries out (st.focus) is drawn in the focus color, at least the policy's focus width and opacity. */
	const arcsPaint = () => {
		const col = P[E.color], F = E.focus;
		for (const a of scene.arcs) {
			const active = st.activeEdges.has(a.id);
			const k0 = E.states[active || (!f.data.labelBudget && (a.from.id === st.selectedId || a.to.id === st.selectedId)) ? 'active' : !f.data.labelBudget && st.reached.has(a.id) ? 'reached' : 'dim'];
			const marked = st.focus.has(a.id) && (!f.data.labelBudget || active), c = marked ? P[F.color] : col;
			const s = marked ? { width: Math.max(k0.width, F.width), opacity: Math.max(k0.opacity, F.opacity), arrow: Math.max(k0.arrow, F.arrow) } : k0;
			let prev = edgePoint(a, 0);
			for (let i = 1; i <= E.segments; i++) { const p = edgePoint(a, i / E.segments); tube(prev, p, s.width, c, s.opacity); prev = p; }
			const tip = edgePoint(a, E.arrow.at), before = edgePoint(a, E.arrow.before), dir = norm(sub(tip, before)), side = norm(cross(dir, [0, 1, 0])), base = sub(tip, scale(dir, E.arrow.length));
			for (const k of [1, -1]) tube(add(base, scale(side, E.arrow.half * k)), tip, s.width, c, s.arrow);
		}
	};
	const objectsPaint = () => {
		for (const o of scene.objs) {
			const dim = st.dim.has(o.id);
			paintParts(parts('base', [C.base.disc, C.base.pedestal], o.tint), o.pos, dim);
			if (o.id === st.selectedId) paintParts(parts('selected', C.selected, o.tint), o.pos, false);
			else if (st.currentIds.has(o.id)) paintParts(parts('current', C.current, o.tint), o.pos, false);
			paintParts(parts(o.kind, C.types[o.kind].parts, o.tint), o.pos, dim);
			// Every object moves (its type's rig): each joint's parts, moved by the chain from the foot down to that joint.
			const rig = C.types[o.kind].rig, values = r.joints.get(o.id);
			for (const j of rig.joints) paintParts(parts(o.kind + ':' + j.id, j.parts, o.tint), o.pos, dim, values ? r.chainOf(rig, values, j.id) : null);
		}
	};
	/* One dot for each arc of the step, every dot at the same fraction of its own arc: a fork shows them splitting, a join meeting. */
	const dotPaint = () => {
		const dt = st.dot;
		if (!dt) return;
		for (const a of scene.arcs.filter((x) => dt.edges.includes(x.id))) {
			const D = C.dot, p = edgePoint(a, clamp(dt.t, 0, 1)), s = D.radius, c = s * D.coreScale;
			draw('sphere', model(p, [s, s, s]), P[D.color], .7);
			draw('sphere', model(p, [c, c, c]), P[D.core], 1);
		}
	};

	/* labels over the scene: placed through custom properties the stylesheet reads (--sp-x, --sp-y, --sp-z) and declared leader geometry */
	const put = (e, p, z) => { e.style.setProperty('--sp-x', p.x.toFixed(1)); e.style.setProperty('--sp-y', p.y.toFixed(1)); if (z != null) e.style.setProperty('--sp-z', String(z)); };
	const placeLabels = () => {
		const W = r.width, H = r.height;
		if (f.data.labelBudget) {
			const active = new Set([...new Set([...st.currentIds, st.selectedId, st.hoveredId].filter(Boolean))].slice(0, f.data.labelBudget));
			for (const [id, label] of f.pill) show(label, active.has(id));
			return;
		}
		f.leaders.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
		for (const p of scene.plates) {
			const e = f.plateEl.get(p.id), q = e && project([p.x1, p.level, p.z2]);
			if (!e) continue;
			show(e, !!q && q.x > -40 && q.x < W - 40 && q.y > 0 && q.y < H - 8);
			if (q) put(e, q);
		}
		const taken = [];
		const tag = (e, q, on, above) => {
			const shown = on && !!q && q.x > 0 && q.x < W && q.y > 0 && q.y < H;
			show(e, shown);
			if (!shown) return;
			const w = e.offsetWidth, h = e.offsetHeight, x = clamp(q.x, w / 2 + 4, Math.max(w / 2 + 4, W - w / 2 - 4)), top = above ? q.y : q.y - h / 2;
			put(e, { x, y: q.y });
			taken.push({ l: x - w / 2 - 3, r: x + w / 2 + 3, t: top - 3, b: top + h + 3 });
		};
		for (const n of scene.notes) if (n.el) tag(n.el, project(add(n.obj.pos, [0, 0, .62])), !st.dim.has(n.obj.id), true);
		for (const a of scene.arcs) { const e = f.edgeEl.get(a.id); if (e) tag(e, project(edgePoint(a, .5)), st.tags.has(a.id), false); }
		for (const o of [...scene.objs].sort((a, b) => (a.id === st.selectedId ? -1 : 0) - (b.id === st.selectedId ? -1 : 0))) {
			const b = f.pill.get(o.id), line = f.line.get(o.id), tip = f.tip.get(o.id), q = project(add(o.pos, [0, C.types[o.kind].labelHeight, 0])), foot = project(add(o.pos, [0, E.anchor, 0]));
			if (!b) continue;
			if (!q || !foot || q.x < 0 || q.x > W || q.y < 0 || q.y > H) { show(b, false); show(line, false); show(tip, false); continue; }
			show(b, true);
			const w = b.offsetWidth || 120, h = b.offsetHeight || 26, want = q.y - 7, side = Math.min(90, w * .65 + 12);
			let best = null;
			for (const [dx, dy] of [[0, 0], [0, -h - 7], [-side, 0], [side, 0], [-side, -h - 7], [side, -h - 7], [-side, h + 8], [side, h + 8], [0, h + 13]]) {
				const x = clamp(q.x + dx, w / 2 + 8, Math.max(w / 2 + 8, W - w / 2 - 8)), y = clamp(want + dy, h + 10, H - 18), box = { l: x - w / 2 - 3, r: x + w / 2 + 3, t: y - h - 3, b: y + 3 };
				let overlap = 0;
				for (const t of taken) overlap += Math.max(0, Math.min(box.r, t.r) - Math.max(box.l, t.l)) * Math.max(0, Math.min(box.b, t.b) - Math.max(box.t, t.t));
				const score = overlap * 4 + Math.hypot(x - q.x, y - want) + (dy > 0 ? 18 : 0);
				if (!best || score < best.score) best = { x, y, box, score };
			}
			taken.push(best.box);
			put(b, best, o.id === st.selectedId ? 100 : Math.max(3, Math.round(90 - q.depth)));
			const ex = clamp(foot.x, best.x - w / 2 + 5, best.x + w / 2 - 5), ey = clamp(foot.y, best.y - h + 3, best.y - 2), far = Math.hypot(ex - foot.x, ey - foot.y) > 11;
			show(line, far); show(tip, far);
			if (far && line && tip) { line.setAttribute('x1', foot.x.toFixed(1)); line.setAttribute('y1', foot.y.toFixed(1)); line.setAttribute('x2', ex.toFixed(1)); line.setAttribute('y2', ey.toFixed(1)); tip.setAttribute('cx', foot.x.toFixed(1)); tip.setAttribute('cy', foot.y.toFixed(1)); }
		}
	};
	/* The object under a point (pixels in the viewport), or null. */
	r.pickObject = (x, y) => r.pick(scene.objs.map((o) => ({ id: o.id, at: add(o.pos, [0, .8, 0]) })), x, y);
	/* Where an object stands on the screen, in viewport pixels. */
	r.screen = (id) => { const o = scene.byId && scene.byId.get(id), p = o && r.vp && project(add(o.pos, [0, .8, 0])); return p ? { x: p.x, y: p.y } : null; };
	r.resize();
	return r;
};

/* ---------------------------------------------------------------- the figure's clock (its SMIL, read-only here) */
const flowN = (f) => { const x = f.el.querySelector('.dg-pick-input:checked'); return x ? Number(x.value) : f.data.flows[0].n; };
const flow = (f) => f.data.flows.find((x) => x.n === flowN(f));
const stopped = (f) => { const b = f.el.querySelector('.dg-stop-input'); return !!(b && b.checked); };
const frozen = (f) => stopped(f) || reduced.matches || !!(f.det && !f.det.open);
const isRun = (f) => f.s.clock === 'playing' && !frozen(f);
const timing = (f, n) => {
	if (f.tm[n]) return f.tm[n];
	const c = (f.tm[n] = { dur: 0, edges: {} }), pre = '#' + f.data.prefix + '-route-';
	const all = [...f.svg.querySelectorAll('g.dg-motion')], mine = all.filter((g) => g.hasAttribute('data-flow') && Number(d(g, 'flow')) === n);
	for (const g of mine.length ? mine : all.filter((x) => !x.hasAttribute('data-flow'))) {
		for (const am of g.querySelectorAll('animateMotion')) {
			const mp = am.querySelector('mpath'), h = mp && mp.getAttribute('href');
			if (!h || h.indexOf(pre) !== 0) continue;
			const id = h.slice(pre.length), kt = am.getAttribute('keyTimes').split(';').map(Number), e = c.edges[id];
			c.dur = parseFloat(am.getAttribute('dur'));
			if (!e) c.edges[id] = { s: kt[1], e: kt[2] }; else { e.s = Math.min(e.s, kt[1]); e.e = Math.min(e.e, kt[2]); }
		}
	}
	// A step's window runs from the earliest start to the latest end of its edges' windows (equal by construction).
	c.steps = f.data.flows.find((x) => x.n === n).steps.map((ids) => ({ s: Math.min(...ids.map((id) => c.edges[id].s)), e: Math.max(...ids.map((id) => c.edges[id].e)) }));
	return c;
};
const arrival = (f, k) => { const c = timing(f, flowN(f)); return c.steps[k - 1].e * c.dur; };
const clockStep = (f) => {
	const c = timing(f, flowN(f)), t = c.dur ? f.svg.getCurrentTime() % c.dur : 0;
	let k = 1;
	c.steps.forEach((w, i) => { if (w.s * c.dur <= t) k = i + 1; });
	return k;
};
const curStep = (f) => (f.s.clock === 'step' ? f.s.step : clockStep(f));
/* The dots: the edges of the step they are on and how far along them (0..1), the same for every edge of the step. At a step they stand at the end of their edges. */
const dotAt = (f) => {
	const c = timing(f, flowN(f)), steps = flow(f).steps;
	if (!c.dur) return null;
	let i = 0, t;
	if (f.s.clock === 'step') { i = f.s.step - 1; t = arrival(f, f.s.step); } else {
		t = f.svg.getCurrentTime() % c.dur;
		c.steps.forEach((w, j) => { if (w.s * c.dur <= t) i = j; });
	}
	const w = c.steps[i];
	return { edges: steps[i], t: clamp((t - w.s * c.dur) / Math.max(0.001, (w.e - w.s) * c.dur), 0, 1) };
};
/* What the figure's controls say now, told to the renderer: the selection, the arriving objects, the step's arcs, the dots, what is off the flow. */
const sync = (f) => {
	const edges = flow(f).edges, steps = flow(f).steps, k = curStep(f), n = flowN(f);
	f.r.setState({ selectedId: f.s.selected, currentIds: steps[k - 1].map((id) => f.edge[id].to), activeEdges: steps[k - 1], reached: steps.slice(0, k - 1).flat(), tags: edges, focus: f.focus, dim: f.data.flows.length > 1 ? f.data.nodes.filter((nd) => !nd.on.includes(n)).map((nd) => nd.id) : [], dot: dotAt(f) });
};
const tick = () => {
	raf = 0;
	let again = false;
	for (const f of figs) {
		if (!f.r || !f.r.live || !isRun(f)) continue;
		const k = clockStep(f);
		sync(f); again = true;
		if (k !== f.lastStep) { f.lastStep = k; follow(f, k); move(f, arriving(f, k), 'arrive'); updateUi(f); }
	}
	if (again) raf = window.requestAnimationFrame(tick);
};
const wake = () => { if (!raf) raf = window.requestAnimationFrame(tick); };
/* The clock is workbench.js's while Flat; a held step keeps the drawing paused until Play. */
const restoreClock = (f) => {
	f.s.clock = 'playing';
	if (frozen(f)) f.svg.pauseAnimations(); else f.svg.unpauseAnimations();
};
const reapply = (f) => {
	if (!f.r || f.s.mode !== 'spatial') return;
	if (f.s.clock !== 'playing') f.svg.pauseAnimations();
	sync(f); updateUi(f); wake();
};
/* Following the flow (AGENTS.md rule 6): Play or a step frames the step's nodes, from where the dot leaves to where it arrives, and the camera glides
 * there as the dot goes; a hand on the camera or a view chosen stops it until Play or a step again. */
const follow = (f, k) => {
	if (!f.follows || !f.r) return;
	const pts = f.r.pointsOf(flow(f).steps[k - 1].flatMap((id) => [f.edge[id].from, f.edge[id].to]));
	f.auto = () => f.r.fitOn(pts, f.r.cam.tilt, f.r.cam.az);
	f.r.animateTo(f.auto(), ms());
};
/* Movement (policy triggers): every object moves. The objects an event happens to play their type's action once, then stand home; an
 * earlier one's objects stand home at once. Reduced motion holds them still. */
const move = (f, ids, event) => {
	if (!f.r || reduced.matches) return;
	const name = C.triggers[event], list = ids.map((id) => ({ ref: id, at: 0, a: f.r.actionOf(id, name) })).filter((x) => x.a);
	if (!list.length) return;
	const home = (refs) => f.r.setJoints(Object.fromEntries([...refs].map((ref) => [ref, null])));
	if (f.moving) { window.cancelAnimationFrame(f.moving.raf); home(f.moving.refs); }
	const span = Math.max(...list.map((x) => x.a.seconds)), t0 = performance.now(), m = (f.moving = { raf: 0, refs: list.map((x) => x.ref) });
	const step = (now) => {
		const t = (now - t0) / 1000;
		if (t >= span) { home(m.refs); f.moving = null; return; }
		f.r.setJoints(f.r.poseAt(list, t)); m.raf = window.requestAnimationFrame(step);
	};
	m.raf = window.requestAnimationFrame(step);
};
/* The objects a step's dots arrive at. */
const arriving = (f, k) => flow(f).steps[k - 1].map((id) => f.edge[id].to);
const goStep = (f, k) => {
	f.s.clock = 'step'; f.s.step = clamp(k, 1, flow(f).steps.length); f.follows = true;
	f.svg.pauseAnimations(); f.svg.setCurrentTime(Math.max(0, arrival(f, f.s.step) - 0.02));
	sync(f); follow(f, f.s.step); move(f, arriving(f, f.s.step), 'arrive'); updateUi(f); wake();
};
const play = (f) => {
	if (frozen(f)) return;
	f.s.clock = 'playing'; f.lastStep = 0; f.follows = true;
	f.svg.unpauseAnimations();
	updateUi(f); wake();
};
const pickFlow = (f, n) => { for (const x of f.el.querySelectorAll('.dg-pick-input')) if (Number(x.value) === n && !x.checked) x.click(); };

/* ---------------------------------------------------------------- selection and the inspector (server-drawn; shown, hidden and filled) */
const select = (f, id) => {
	f.s.selected = id && f.nodes[id] ? id : null;
	for (const b of f.chips) pressed(b, d(b, 'spChip') === f.s.selected);
	sync(f); inspect(f);
	if (f.s.selected) move(f, [f.s.selected], 'select');
};
const inspect = (f) => {
	const id = f.s.selected, n = id && f.nodes[id];
	show(f.empty, !n); show(f.card, !!n);
	if (!n) return;
	const T = C.types[n.object], note = f.data.notes.find((x) => x.node === id), words = { name: n.label, type: T.label, means: T.meaning, inside: f.data.groups.find((g) => g.id === n.group).label, note: note ? note.label : '' };
	for (const e of f.fields) e.textContent = words[d(e, 'spField')];
	let into = 0, out = 0;
	for (const e of f.ins) { const on = d(e, 'spIn') === id; show(e, on); if (on) into++; }
	for (const e of f.outs) { const on = d(e, 'spOut') === id; show(e, on); if (on) out++; }
	let flows = 0;
	for (const b of f.flowBtns) { const on = n.on.includes(Number(d(b, 'spFlow'))); show(b, on); if (on) flows++; if (on && Number(d(b, 'spFlow')) === flowN(f)) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
	const rows = { note: !!note, in: into > 0, out: out > 0, flows: flows > 0 };
	for (const e of f.rows) show(e, rows[d(e, 'spRow')]);
};
/* The nearest object in a direction on the screen. */
const nearest = (f, dir) => {
	const [W, H] = f.r.size(), cur = f.s.selected && f.r.screen(f.s.selected), o = cur || { x: W / 2, y: H / 2 };
	let best = null, bs = 1e12;
	for (const n of f.data.nodes) {
		const p = f.r.screen(n.id);
		if (!p || n.id === f.s.selected) continue;
		const dx = p.x - o.x, dy = p.y - o.y, along = dx * dir[0] + dy * dir[1];
		if (cur && along <= 2) continue;
		const score = cur ? along + 2 * Math.abs(dx * dir[1] - dy * dir[0]) : Math.hypot(dx, dy);
		if (score < bs) { bs = score; best = n.id; }
	}
	return best;
};

/* The step bar, the toolbar's pressed states and Play's. Every word is the server's: the count's template, the figure's own step lines. */
const updateUi = (f) => {
	const steps = flow(f).steps.length, k = curStep(f), run = isRun(f), ol = [...f.el.querySelectorAll('ol.dg-steps')].find((x) => Number(x.getAttribute('data-flow')) === flowN(f)), li = ol.children[k - 1];
	f.count.textContent = d(f.count, 'spCount').replace('{k}', k).replace('{n}', steps);
	f.stepText.textContent = li ? li.textContent.replace(/\s+/g, ' ').trim() : '';
	f.stepText.setAttribute('aria-live', run ? 'off' : 'polite');
	f.step.get('prev').disabled = k <= 1; f.step.get('next').disabled = k >= steps; f.step.get('play').disabled = frozen(f);
	pressed(f.step.get('play'), run);
	pressed(f.tool.get('top'), f.s.kind === 'top'); pressed(f.tool.get('tilted'), f.s.kind === 'tilted'); pressed(f.tool.get('expand'), f.s.expanded);
	const label = d(f.tool.get('expand'), f.s.expanded ? 'spOn' : 'spOff');
	f.tool.get('expand').setAttribute('aria-label', label); f.tool.get('expand').setAttribute('title', label);
};
const setSwitch = (f) => { for (const b of f.opts) pressed(b, d(b, 'spMode') === f.s.mode); };

/* ---------------------------------------------------------------- the camera */
/* A view is a camera the renderer fits to the whole scene. It stays fitted (also when the viewport changes) until a hand moves it. */
const viewKind = (f, kind) => {
	f.s.kind = kind; f.follows = false; f.auto = () => f.r.preset(kind);
	f.r.animateTo(f.auto(), ms()).then(() => updateUi(f));
	updateUi(f);
};
const manual = (f) => { f.auto = null; f.follows = false; f.frame.classList.add('sp-seen'); };
const refit = (f) => { f.follows = false; f.auto = () => f.r.preset(f.s.kind); f.r.animateTo(f.auto(), ms() && 220); };
const zoomBy = (f, k) => { manual(f); f.r.zoomAt(k, 0, 0); };

/* Pointer and keyboard on the camera. Returns the key handler, which answers whether it used the key. */
const gestures = (f) => {
	const fr = f.frame, ptrs = new Map(), on = (ev, fn, opt) => fr.addEventListener(ev, fn, opt);
	let g = null;
	const rel = (x, y) => { const b = fr.getBoundingClientRect(); return [x - b.left - fr.clientLeft - fr.clientWidth / 2, y - b.top - fr.clientTop - fr.clientHeight / 2]; };
	const two = () => { const [a, b] = [...ptrs.values()]; return [...rel((a.x + b.x) / 2, (a.y + b.y) / 2), Math.hypot(a.x - b.x, a.y - b.y)]; };
	on('contextmenu', (e) => { if (f.s.mode === 'spatial') e.preventDefault(); });
	on('pointerdown', (e) => {
		if (f.s.mode !== 'spatial' || e.target.closest('.sp-tools, .sp-pill') || (e.pointerType === 'mouse' && e.button > 2)) return;
		f.r.stop(); f.drag = true; fr.classList.add('sp-seen');
		ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
		try { fr.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
		const c = f.r.cam;
		if (ptrs.size === 1) g = { kind: e.button > 0 || e.shiftKey ? 'pan' : 'turn', x: e.clientX, y: e.clientY, az: c.az, tilt: c.tilt, px: c.px, py: c.py, moved: false };
		else if (ptrs.size === 2) { const [mx, my, dist] = two(); g = { kind: 'pinch', dist, mx, my, d: c.dist, px: c.px, py: c.py, moved: true }; }
	});
	on('pointermove', (e) => {
		if (!ptrs.has(e.pointerId) || !g) {
			if (f.data.labelBudget && f.s.mode === 'spatial') {
				const [x, y] = rel(e.clientX, e.clientY);
				const hoveredId = f.r.pickObject(x + fr.clientWidth / 2, y + fr.clientHeight / 2);
				f.canvas.title = f.nodes[hoveredId]?.label ?? '';
				f.r.setState({ hoveredId });
			}
			return;
		}
		ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (g.kind === 'pinch') {
			if (ptrs.size < 2) return;
			const [cx, cy, dist] = two(), k = dist / Math.max(1, g.dist);
			f.r.setCamera({ dist: g.d / k, px: cx - (g.mx - g.px) * k, py: cy - (g.my - g.py) * k });
		} else {
			const dx = e.clientX - g.x, dy = e.clientY - g.y;
			if (!g.moved && Math.hypot(dx, dy) < 4) return;
			if (!g.moved) { g.moved = true; fr.classList.add('sp-grabbing'); }
			if (g.kind === 'turn') f.r.setCamera({ az: g.az - dx * TURN, tilt: g.tilt - dy * TILT }); else f.r.setCamera({ px: g.px + dx, py: g.py + dy });
		}
		manual(f);
	});
	const up = (e) => {
		if (!ptrs.delete(e.pointerId)) return;
		if (ptrs.size) { g = null; return; }
		fr.classList.remove('sp-grabbing'); f.drag = false;
		if (g && !g.moved && g.kind !== 'pinch' && e.type === 'pointerup') { const [x, y] = rel(e.clientX, e.clientY); select(f, f.r.pickObject(x + fr.clientWidth / 2, y + fr.clientHeight / 2)); }
		g = null;
	};
	on('pointerup', up); on('pointercancel', up);
	if (f.data.labelBudget) on('pointerleave', () => { f.canvas.title = ''; f.r.setState({ hoveredId: null }); });
	on('wheel', (e) => {
		if (f.s.mode !== 'spatial') return;
		e.preventDefault(); f.r.stop(); manual(f);
		const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), [mx, my] = rel(e.clientX, e.clientY);
		f.r.zoomAt(Math.exp(-dy * (e.ctrlKey ? WHEEL_PINCH : WHEEL)), mx, my);
	}, { passive: false });
	return (e) => {
		const c = f.r.cam, k = e.key, lk = k.toLowerCase();
		if (e.shiftKey && /^Arrow/.test(k)) {
			manual(f);
			f.r.animateTo({ ...c, tilt: clamp(c.tilt + (k === 'ArrowUp' ? KEY_TILT : k === 'ArrowDown' ? -KEY_TILT : 0), 0, C.camera.limits.tiltMax), az: c.az + (k === 'ArrowRight' ? -KEY_TURN : k === 'ArrowLeft' ? KEY_TURN : 0) }, ms() && 160);
		} else if (k === '+' || k === '=') zoomBy(f, ZOOM_KEY);
		else if (k === '-' || k === '_') zoomBy(f, 1 / ZOOM_KEY);
		else if (k === '0') refit(f);
		else if (lk === 't' || lk === 'v') viewKind(f, lk === 't' ? 'top' : 'tilted');
		else return false;
		return true;
	};
};

/* Expand: the figure becomes a fixed layer over #wb-view's rectangle, set through custom properties (--sp-left, --sp-top, --sp-width,
 * --sp-height, --sp-vh); its parent keeps the page's height (--sp-hold) and #wb-view stops scrolling. */
const place = (f) => {
	const v = doc.querySelector('#wb-view'), r = v ? v.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }, st = f.el.style;
	// A fixed layer is placed from its containing block's corner (the page's, which contains layout): measure it, then offset.
	st.setProperty('--sp-left', '0px'); st.setProperty('--sp-top', '0px');
	const o = f.el.getBoundingClientRect();
	st.setProperty('--sp-left', r.left - o.left + 'px'); st.setProperty('--sp-top', r.top - o.top + 'px'); st.setProperty('--sp-width', r.width + 'px'); st.setProperty('--sp-height', r.height + 'px');
	f.el.classList.toggle('sp-wide', r.width >= CTL.wideAt); f.el.scrollTop = 0;
	st.setProperty('--sp-vh', Math.max(480, r.height - f.frame.offsetTop - f.stepbar.offsetHeight - 26) + 'px');
};
const unlayer = (f, focus) => {
	if (!f.s.expanded) return;
	const v = doc.querySelector('#wb-view'), host = f.el.parentElement;
	f.s.expanded = false;
	if (f.ro) f.ro.disconnect();
	f.ro = null;
	for (const k of ['--sp-left', '--sp-top', '--sp-width', '--sp-height', '--sp-vh']) f.el.style.removeProperty(k);
	f.el.classList.remove('sp-expanded', 'sp-wide');
	host.classList.remove('sp-holds'); host.style.removeProperty('--sp-hold');
	if (v) { v.classList.remove('sp-locked'); if (v.scrollTop !== f.scroll) v.scrollTop = f.scroll; }
	if (focus) f.tool.get('expand').focus({ preventScroll: true });
};
const expand = (f, on) => {
	if (!!on === f.s.expanded) return;
	if (!on) { unlayer(f, true); } else {
		const v = doc.querySelector('#wb-view'), host = f.el.parentElement;
		f.s.expanded = true; f.scroll = v ? v.scrollTop : 0;
		host.style.setProperty('--sp-hold', f.el.getBoundingClientRect().height + 'px'); host.classList.add('sp-holds');
		if (v) v.classList.add('sp-locked');
		f.el.classList.add('sp-expanded'); place(f);
		if (v && window.ResizeObserver) { f.ro = new window.ResizeObserver(() => place(f)); f.ro.observe(v); }
		f.frame.focus({ preventScroll: true });
	}
	f.r.resize(); if (f.auto) f.r.setCamera(f.auto());
	updateUi(f);
};

/* ---------------------------------------------------------------- a figure's modes */
const fail = (f) => {
	f.el.classList.remove('sp-on'); f.el.classList.add('sp-failed');
	f.s.mode = 'flat'; f.chose = true; setSwitch(f);
};
/* Spatial in: the objects stand, seen from above, and the camera eases to the tilted view. */
const enter = (f, o) => {
	const opt = o || {};
	if (f.s.mode === 'spatial') return;
	if (!f.data) load(f);
	f.el.classList.add('sp-on');
	if (!f.r) {
		try { f.r = make(f, () => { if (f.auto && !f.drag) f.r.setCamera(f.auto()); }); f.r.setScene(f.data); } catch (e) { f.r = null; fail(f); return; }
		listen(f);
	}
	const kind = opt.kind || 'tilted';
	Object.assign(f.s, { mode: 'spatial', clock: 'playing', kind }); f.lastStep = 0;
	f.r.live = f.visible || !!opt.now; f.r.resize();
	f.auto = () => f.r.preset(kind);
	setSwitch(f); select(f, f.s.selected); updateUi(f); wake();
	if (opt.instant || reduced.matches || kind === 'top') { f.r.setCamera(f.auto()); return; }
	f.r.setCamera(f.r.preset('top'));
	f.r.animateTo(f.auto(), ms());
};
const leave = (f) => {
	if (f.s.mode !== 'spatial') return;
	unlayer(f, false);
	f.s.mode = 'flat'; f.r.live = false; f.r.stop(); f.drag = false;
	f.el.classList.remove('sp-on');
	setSwitch(f); restoreClock(f);
};

/* The figure's view data, read when it first turns Spatial, and the server-drawn elements it drives. */
/* The view data names a node's group, a note's node, an edge's ends and a flow's edges by their place in its own lists, and a flow
 * carries steps only when it forks or joins (src/policy/learning-spatial.js packView): here each is its id again, and every flow has
 * its edges and its steps, one edge a step where it declares none. */
const unpack = (v) => {
	const nodeAt = (i) => v.nodes[i].id, edgeAt = (i) => v.edges[i].id;
	return { ...v,
		nodes: v.nodes.map((n) => ({ ...n, group: v.groups[n.group].id })),
		notes: v.notes.map((n) => ({ ...n, node: nodeAt(n.node) })),
		edges: v.edges.map((e) => ({ ...e, from: nodeAt(e.from), to: nodeAt(e.to) })),
		flows: v.flows.map((fl) => { const steps = fl.steps ? fl.steps.map((s) => s.map(edgeAt)) : fl.edges.map((i) => [edgeAt(i)]); return { n: fl.n, edges: steps.flat(), steps }; }) };
};
const load = (f) => {
	f.data = unpack(JSON.parse(f.stage.dataset.spView));
	const q = f.el, s = f.stage, dt = f.data;
	f.pill = by(f.el.querySelectorAll('button.sp-pill[data-sp-pill]'), 'spPill'); f.line = by(s.querySelectorAll('line[data-sp-leader]'), 'spLeader'); f.tip = by(s.querySelectorAll('circle[data-sp-tip]'), 'spTip');
	if (dt.labelMeasure) GL.labelRail(f.pill.values(), dt.labelMeasure);
	f.plateEl = by(s.querySelectorAll('span.sp-plate-label[data-sp-plate]'), 'spPlate'); f.noteEl = by(s.querySelectorAll('span.sp-note[data-sp-note]'), 'spNote'); f.edgeEl = by(s.querySelectorAll('span.sp-edge-tag[data-sp-edge]'), 'spEdge');
	f.leaders = s.querySelector('svg.sp-leaders');
	f.tool = by(q.querySelectorAll('button.sp-tool[data-sp-tool]'), 'spTool'); f.step = by(q.querySelectorAll('button.sp-step-btn[data-sp-step]'), 'spStep');
	f.count = q.querySelector('span.sp-step-count[data-sp-count]'); f.stepText = q.querySelector('p.sp-step-text'); f.stepbar = q.querySelector('div.sp-stepbar');
	f.empty = q.querySelector('p.sp-empty'); f.card = q.querySelector('div.sp-card');
	f.fields = [...q.querySelectorAll('[data-sp-field]')]; f.rows = [...q.querySelectorAll('[data-sp-row]')]; f.ins = [...q.querySelectorAll('[data-sp-in]')]; f.outs = [...q.querySelectorAll('[data-sp-out]')];
	f.flowBtns = [...q.querySelectorAll('button.sp-flow[data-sp-flow]')]; f.chips = [...q.querySelectorAll('button.sp-chip[data-sp-chip]')];
	f.edge = Object.fromEntries(dt.edges.map((e) => [e.id, e]));
	f.nodes = Object.fromEntries(dt.nodes.map((n) => [n.id, n]));
	// A node is on a flow when that flow's edges touch it.
	for (const n of dt.nodes) n.on = dt.flows.filter((fl) => fl.edges.some((id) => f.edge[id] && (f.edge[id].from === n.id || f.edge[id].to === n.id))).map((fl) => fl.n);
};
/* The handlers of a figure that has turned Spatial: its camera, keys and controls. Each does nothing while the figure is Flat. */
const listen = (f) => {
	const camera = gestures(f), dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, spatial = () => f.s.mode === 'spatial';
	f.el.addEventListener('click', (e) => {
		if (!spatial()) return;
		const t = e.target;
		let x;
		if ((x = t.closest('button.sp-tool[data-sp-tool]'))) {
			const tool = d(x, 'spTool');
			if (tool === 'top' || tool === 'tilted') viewKind(f, tool); else if (tool === 'zoom-in') zoomBy(f, ZOOM_TOOL); else if (tool === 'zoom-out') zoomBy(f, 1 / ZOOM_TOOL); else if (tool === 'fit') refit(f); else expand(f, !f.s.expanded);
		} else if ((x = t.closest('button.sp-step-btn[data-sp-step]'))) {
			const k = d(x, 'spStep');
			if (k === 'play') { if (isRun(f)) goStep(f, curStep(f)); else play(f); } else goStep(f, curStep(f) + (k === 'next' ? 1 : -1));
		} else if ((x = t.closest('button.sp-pill[data-sp-pill]'))) select(f, d(x, 'spPill'));
		else if ((x = t.closest('button.sp-chip[data-sp-chip]'))) select(f, d(x, 'spChip'));
		else if ((x = t.closest('button.sp-link[data-sp-select]'))) select(f, d(x, 'spSelect'));
		else if ((x = t.closest('button.sp-flow[data-sp-flow]'))) pickFlow(f, Number(d(x, 'spFlow')));
	});
	f.frame.addEventListener('keydown', (e) => {
		if (!spatial() || e.ctrlKey || e.metaKey || e.altKey) return;
		const k = e.key;
		let used = true;
		f.frame.classList.add('sp-seen');
		if (camera(e)) used = true;
		else if (dirs[k]) { const id = nearest(f, dirs[k]); if (id) { select(f, id); f.pill.get(id).focus({ preventScroll: true }); } }
		else if (k === '[' || k === ']') goStep(f, curStep(f) + (k === ']' ? 1 : -1));
		else if (k.toLowerCase() === 'p') { if (!f.step.get('play').disabled) f.step.get('play').click(); }
		else used = false;
		if (used) e.preventDefault();
	});
	f.el.addEventListener('keydown', (e) => {
		if (e.key !== 'Escape' || !spatial() || (!f.s.selected && !f.s.expanded)) return;
		e.preventDefault(); e.stopPropagation();
		select(f, null); expand(f, false);
	});
	f.el.addEventListener('change', (e) => {
		if (!spatial()) return;
		if (e.target.matches('.dg-pick-input')) { if (f.s.clock === 'step') goStep(f, 1); else { f.lastStep = 0; reapply(f); } inspect(f); } else if (e.target.matches('.dg-stop-input')) reapply(f);
	});
	if (f.det) f.det.addEventListener('toggle', () => reapply(f));
};
/* Called when the renderer loses its WebGL context: back to the figure's own drawing. */
const loseContext = (f) => { leave(f); fail(f); };

const init = (el) => {
	const stage = el.querySelector('.sp-stage'), sw = el.querySelector('.sp-switch'), canvas = stage && stage.querySelector('canvas.sp-canvas'), svg = stage && stage.querySelector('svg.dg');
	if (!stage || !sw || !canvas || !svg) return;
	// A figure a Reveal flow draws marks the edges its code carries out (data-dg-focus on the Reveal flow).
	const marked = el.closest('[data-dg-focus]');
	const f = { el, stage, sw, canvas, svg, frame: el.querySelector('.dg-frame'), det: el.closest('[data-flow-reveal]'), section: d(el, 'section'), focus: marked ? marked.getAttribute('data-dg-focus').split(' ') : [], opts: [...sw.querySelectorAll('button.sp-opt[data-sp-mode]')], tm: {}, visible: false, r: null, data: null, s: { mode: 'flat', clock: 'playing', step: 1, kind: 'tilted', expanded: false, selected: null } };
	f.lose = () => loseContext(f);
	sw.addEventListener('click', (e) => {
		const b = e.target.closest('button.sp-opt[data-sp-mode]');
		if (!b) return;
		f.chose = true;
		if (d(b, 'spMode') === 'spatial') { remember('spatial'); enter(f, { now: true }); } else { remember('flat'); leave(f); }
	});
	figs.push(f);
	show(sw, true);
};

/* The figures: those drawn with the page, and each one a Reveal flow draws when it first opens (public/js/workbench.js announces it
 * with a dg-figure event). A canvas can be drawn when the first figure's canvas gives a context; each figure then draws on its own. */
let able = null, io = null;
const begin = () => {
	if (window.IntersectionObserver) {
		io = new window.IntersectionObserver((entries) => {
			for (const e of entries) {
				const f = figs.find((x) => x.el === e.target);
				f.visible = e.isIntersecting;
				if (f.r && f.s.mode === 'spatial') { f.r.live = f.visible; if (f.visible) { f.r.resize(); f.r.request(); } }
				if (f.visible && !f.chose && remembered() === 'spatial') { f.chose = true; enter(f, {}); }
			}
			wake();
		}, { rootMargin: `${CTL.nearScreen}px` });
	}
	if (reduced.addEventListener) reduced.addEventListener('change', () => figs.forEach(reapply));
};
const adopt = (fg) => {
	if (able === null) {
		const first = fg.querySelector('canvas.sp-canvas');
		if (!first) return;
		able = !!GL.acquire(first);
		if (able) begin();
	}
	if (!able) return;
	const before = figs.length;
	init(fg);
	if (figs.length === before) return;
	const f = figs[figs.length - 1];
	if (io) io.observe(f.el); else f.visible = true;
};
const start = () => {
	doc.addEventListener('dg-figure', (e) => adopt(e.target));
	doc.querySelectorAll('figure.dg-figure').forEach(adopt);
	deepLink();
};
const deepLink = () => {
	const q = new URLSearchParams(window.location.search), f = figs.find((x) => x.section === q.get('sp-figure'));
	if (!f) return;
	f.chose = true;
	for (let x = f.el.closest('details'); x; x = x.parentElement && x.parentElement.closest('details')) x.open = true;
	if (q.get('sp-flow')) pickFlow(f, Number(q.get('sp-flow')));
	if (q.get('sp-mode') === 'spatial') {
		if (!f.data) load(f);
		if (f.nodes[q.get('sp-select')]) f.s.selected = q.get('sp-select');
		enter(f, { instant: true, now: true, kind: q.get('sp-view') === 'top' ? 'top' : 'tilted' });
		if (f.s.mode !== 'spatial') return;
		f.el.scrollIntoView({ block: 'start' });
		if (q.get('sp-expand') === '1') expand(f, true);
		if (q.get('sp-step')) goStep(f, Number(q.get('sp-step'))); else if (q.get('sp-still') === '1') goStep(f, curStep(f));
	} else f.el.scrollIntoView({ block: 'start' });
};
if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})();
