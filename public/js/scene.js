/* The app's scene runtime (public/js/scene.js, the app's copy of designs/scene-layer/scripts/scene.js): it plays any scene under the scene contract on the
 * shared engine (public/js/spatial-engine.js) and names no scene, and it plays every scene figure a page carries, each on its own. What stands where,
 * what is printed on it, what passes along which link, what moves and when, what is said and heard, what is measured, where the time branches and what
 * the camera frames all come from the data the figure carries (its data-sl-data attribute: the scene, the object types it uses, the spatial settings,
 * the layer's, and the clip each spoken line is heard in), put there by the server that builds the page; its time is public/js/scene-timeline.js. It
 * holds no color, word or setting of its own, builds no markup (the labels, toolbar, cards, captions, readout and choices are the page's), and sets
 * styles only through custom properties, hidden and the classes its hooks contract declares (contracts/ui/scene-hooks.json).
 *
 *   window.SFXScene.start(figure)   plays one figure[data-sl-figure]; a figure already started, or null, is left alone. Every such figure on the page
 *                                   is started when the page loads.
 *   window.SFXScene.layOver(el, on)  lays a figure over the page's view for Expand, or back (below): the one way every figure Expands.
 *
 * The page tells a figure what to show, never the address: an sl-show event on the figure (detail { choose, at, play, captions }), an sl-hide event
 * (which answers in its detail the moment, whether it played and whether captions showed), and the figure's own sl-end event when it reaches its end.
 * A figure's lookups are rooted at it, and what it listens to on the page is its own: it does nothing once it is out of the page.
 *
 * Its keys, heard only when the key is pressed inside the figure and the figure is in sight: the arrows select the nearest object in that direction on the
 * screen, Shift with the arrows turns and tilts the camera, + and - zoom, 0 fits, T and V show the top and the tilted view, [ and ] go to the previous and
 * next chapter, P (and Space) plays or pauses, Escape puts a pick away, then an Expanded figure back. Every amount is the spatial policy's or the layer's.
 *
 * Two pieces here are the engine's own and move into public/js/spatial-engine.js when the layer is promoted: the camera's hand (gestures) and printing
 * an image on a square.
 */
(function () {
'use strict';
const GL = window.SFXSpatialEngine, { clamp, scale, add, sub, dot, cross, norm, blend, rgb, mul, xform, model } = GL.math;
const { expand, meshParameter } = GL.parts;
const RAD = Math.PI / 180;
const free = (t) => !(t && t.closest && t.closest('button, input, label'));
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const $ = (s, r) => r.querySelector(s), $$ = (s, r) => Array.from(r.querySelectorAll(s));
const linear = (t) => t;
const sizeOf = (s) => (Array.isArray(s) ? s : [s || 1, s || 1, s || 1]);

/* ---------------------------------------------------------------- what a type's box is (the same for every figure) */
/* How far a part reaches from its middle along x, y and z; a turned part, as far as its farthest reach every way. */
const halfOf = (p) => {
	const h = p.mesh === 'box' || p.mesh === 'wedge' ? scale(p.size, 0.5) : p.mesh === 'sphere' ? p.size.slice() : [p.size[0], p.size[1] / 2, p.size[2]];
	if (p.rotate && p.rotate.some(Boolean)) { const m = Math.max(h[0], h[1], h[2]); return [m, m, m]; }
	return h;
};
/* A type's box at home: every part, every joint's parts, every copy. */
const boundsOf = (type) => {
	const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
	for (const p of [...expand(type.parts), ...type.rig.joints.flatMap((j) => expand(j.parts))]) {
		const h = halfOf(p);
		for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.at[i] - h[i]); hi[i] = Math.max(hi[i], p.at[i] + h[i]); }
	}
	return { lo, hi };
};
const cornersOf = (b) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k & 1 ? b.hi[0] : b.lo[0], k & 2 ? b.hi[1] : b.lo[1], k & 4 ? b.hi[2] : b.lo[2]]);
const middleOf = (pts) => [0, 1, 2].map((i) => (Math.min(...pts.map((p) => p[i])) + Math.max(...pts.map((p) => p[i]))) / 2);
/* Whether a point of the floor (x, z) is inside four corners in order, seen from above. */
const inside = (q, x, z) => { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = Math.sign((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0])); if (c && s && c !== s) return false; if (c) s = c; } return true; };

/* ---------------------------------------------------------------- printing on a face: an image on a square (the engine's, on promotion) */
const VS_IMAGE = 'attribute vec3 aPosition;attribute vec2 aUV;uniform mat4 uMVP;varying vec2 vUV;void main(){gl_Position=uMVP*vec4(aPosition,1.0);vUV=aUV;}';
const FS_IMAGE = 'precision mediump float;varying vec2 vUV;uniform sampler2D uImage;uniform vec2 uTiles;uniform float uRepeat;uniform float uOpacity;void main(){vec2 uv=uRepeat>0.0?fract(vUV*uTiles):vUV;vec4 c=texture2D(uImage,uv);if(c.a==0.0)discard;gl_FragColor=vec4(c.rgb,c.a*uOpacity);}';
const SQUARE = { positions: [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], uv: [0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0] };

/* Decoding once per retained URL also keeps animation from revealing an image before it arrives. */
async function loadImages(urls) {
	const images = new Map();
	await Promise.all([...new Set(Object.values(urls))].map(async (url) => {
		const image = new Image();
		image.src = url;
		await image.decode();
		images.set(url, image);
	}));
	return images;
}

/* Sound follows the timeline. The mixer only decodes immutable clips and keeps active sources in step with their authored phase. */
function effectsMixer(settings) {
	const buffers = new Map(), voices = new Map();
	let context, master, masterLevel = settings.volume;
	const report = (error) => console.error(error);
	function unlock() {
		if (!Object.keys(settings.clips).length || !window.AudioContext) return;
		if (!context) {
			context = new window.AudioContext();
			master = context.createGain();
			master.gain.value = masterLevel;
			const limiter = context.createDynamicsCompressor();
			master.connect(limiter);
			limiter.connect(context.destination);
			for (const file of new Set(Object.values(settings.clips).map((clip) => clip.file))) {
				void fetch(file).then((reply) => {
					if (!reply.ok) throw new Error(file + ': ' + reply.status);
					return reply.arrayBuffer();
				}).then((bytes) => context.decodeAudioData(bytes)).then((buffer) => buffers.set(file, buffer)).catch(report);
			}
		}
		if (context.state !== 'running') void context.resume().catch(report);
	}

	function silence(key) {
		const held = voices.get(key), now = context.currentTime, envelope = held.gain.gain, level = envelope.value;
		envelope.cancelScheduledValues(now);
		envelope.setValueAtTime(level, now);
		envelope.linearRampToValueAtTime(0, now + settings.fade);
		held.source.stop(now + settings.fade);
		voices.delete(key);
	}

	function sync(cues, speed, duck, panOf) {
		if (!context || context.state !== 'running') return;
		const live = new Set(cues.map((cue) => cue.key)), now = context.currentTime;
		for (const key of voices.keys()) if (!live.has(key)) silence(key);
		const level = settings.volume * (duck ? settings.underVoice : 1);
		if (level !== masterLevel) {
			masterLevel = level;
			master.gain.setTargetAtTime(level, now, settings.fade);
		}
		for (const cue of cues) {
			const buffer = buffers.get(settings.clips[cue.clip].file);
			if (!buffer || cue.offset >= buffer.duration) continue;
			const rate = cue.rate * speed, pan = panOf(cue.thing);
			let held = voices.get(cue.key);
			if (held) {
				const elapsed = held.offset + (now - held.at) * held.rate;
				const predicted = cue.loop ? elapsed % buffer.duration : elapsed;
				const drift = Math.abs(cue.offset - predicted);
				const error = cue.loop ? Math.min(drift, buffer.duration - drift) : drift;
				if (error > settings.drift) { silence(cue.key); held = null; }
				else if (rate !== held.rate) {
					held.offset = predicted; held.at = now; held.rate = rate;
					held.source.playbackRate.value = rate;
				}
			}
			if (!held) {
				const source = context.createBufferSource(), gain = context.createGain(), stereo = context.createStereoPanner();
				source.buffer = buffer; source.loop = cue.loop; source.playbackRate.value = rate;
				gain.gain.value = 0;
				gain.gain.setTargetAtTime(cue.gain, now, settings.fade);
				source.connect(gain); gain.connect(stereo); stereo.connect(master);
				source.onended = () => { source.disconnect(); gain.disconnect(); stereo.disconnect(); };
				source.start(now, cue.offset);
				held = { source, gain, stereo, offset: cue.offset, at: now, rate };
				voices.set(cue.key, held);
			}
			held.stereo.pan.value = pan;
		}
	}

	return { unlock, sync };
}

/* ---------------------------------------------------------------- the camera's hand (the engine's, on promotion): a drag turns, shift or the right button
 * pans, the wheel and a pinch zoom; a tap that does not move picks. */
const gestures = (engine, host, touched, tapped) => {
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
		const tap = g && g.kind === 'turn' && !g.moved && !ptrs.size;
		g = null;
		if (tap) { const b = canvas.getBoundingClientRect(); tapped(e.clientX - b.left, e.clientY - b.top); }
	};
	host.addEventListener('pointerup', up); host.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); g = null; });
	host.addEventListener('wheel', (e) => {
		e.preventDefault(); touched();
		const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), [mx, my] = rel(e.clientX, e.clientY);
		engine.zoomAt(Math.exp(-dy * (e.ctrlKey ? K.wheelPinch : K.wheel)), mx, my);
	}, { passive: false });
};

/* The viewer's choices (Voice, Captions, Effects, Arrows), kept in this browser and shared by every figure; without them the layer's stand. */
const KEPT = 'sfx.scene-layer.';
const chosen = (name, fallback) => { try { const v = window.localStorage.getItem(KEPT + name); return v === null ? fallback : v === 'on'; } catch (e) { return fallback; } };
const keep = (name, on) => { try { window.localStorage.setItem(KEPT + name, on ? 'on' : 'off'); } catch (e) { /* kept for this visit only */ } };

/* The figures being played or played already: a figure is started once. */
const started = new WeakSet();

	/* Plays one scene figure: all it holds is in this call, so any number of figures stand on a page. */
	async function start(figure) {
	if (!figure || started.has(figure) || figure.hasAttribute('data-sl-ready')) return;
	started.add(figure);
	let D;
	try { D = JSON.parse(figure.getAttribute('data-sl-data')); } catch (err) { figure.setAttribute('data-sl-failed', ''); throw err; }
	const SC = D.scene, TY = D.types, SP = D.spatial, LY = D.layer, VO = D.voice, FX = D.sound, P = SP.palette, W = LY.words;
	const TIME = window.SFXTimeline.make(SC, { turnSeconds: LY.motion.turnSeconds, dwell: LY.flow.dwell, arrive: LY.flow.arrive, say: LY.say, direction: LY.direction, pacing: LY.pacing, ways: D.ways, types: TY, effects: FX.clips,
		voice: { gap: VO.gap, rate: VO.rate, seconds: Object.fromEntries(Object.entries(VO.clips).map(([i, c]) => [i, c.seconds])), open: Object.fromEntries(Object.entries(VO.clips).map(([i, c]) => [i, c.open])) } });
	const VIEWS = Object.assign({}, SP.camera.presets, Object.fromEntries((SC.views || []).map((v) => [v.id, { tilt: v.tilt, azimuth: v.azimuth }])));
	const reduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
	const calm = () => reduced.matches;
	const colorOf = (ref, tint) => (typeof ref === 'string' ? (ref === 'tint' ? tint : P[ref]) : blend(colorOf(ref.mix[0], tint), colorOf(ref.mix[1], tint), ref.mix[2]));
	/* What a face shows, drawn once: the ground, then the lines, the block standing where the print says and centered on the face's height, a line too
	 * wide drawn smaller. Sizes are the layer's print settings; the type is the page's. */
	const printed = (print, face, tint, font) => {
		const R = LY.print, w = face.size[0] * R.pixelsPerUnit, h = face.size[1] * R.pixelsPerUnit, k = Math.min(1, R.maxPixels / Math.max(w, h));
		const cv = document.createElement('canvas');
		cv.width = Math.max(8, Math.round(w * k)); cv.height = Math.max(8, Math.round(h * k));
		const g = cv.getContext('2d'), X = cv.width, Y = cv.height, pad = R.pad * X, inset = (print.inset || 0) * X, align = print.align || 'center';
		g.fillStyle = rgb(colorOf(print.ground, tint)); g.fillRect(0, 0, X, Y);
		const x0 = (align === 'end' ? inset : 0) + pad, x1 = X - (align === 'start' ? inset : 0) - pad, room = x1 - x0, cx = (x0 + x1) / 2;
		const tall = print.lines.map((l) => l.height * Y), space = R.gap * Y, total = tall.reduce((a, b) => a + b, 0) + space * (print.lines.length - 1);
		let y = (Y - total) / 2;
		g.textAlign = 'center'; g.textBaseline = 'middle';
		print.lines.forEach((l, i) => {
			let px = tall[i] * R.fill;
			const set = () => { g.font = (l.weight || 600) + ' ' + px.toFixed(1) + 'px ' + font; };
			set();
			const wide = g.measureText(l.text).width;
			if (wide > room) { px *= room / wide; set(); }
			g.fillStyle = rgb(colorOf(l.color, tint));
			g.fillText(l.text, cx, y + tall[i] / 2);
			y += tall[i] + space;
		});
		return cv;
	};

	/* ---------------------------------------------------------------- the scene */
	class Scene extends GL {
		constructor(canvas, host, artwork, hooks) {
			super(canvas, host, { palette: P, lighting: SP.lighting, camera: SP.camera, controls: SP.controls }, { onLost: hooks.onLost });
			this.hooks = hooks;
			this.things = new Map(SC.things.map((t) => [t.id, t]));
			// Each link drawn as its own show and route say, else the scene's arrows, else the layer's; the viewer may put them all away.
			const arrows = Object.assign({}, LY.arrows, SC.arrows);
			this.links = new Map((SC.links || []).map((l) => [l.id, Object.assign({ show: arrows.show, route: arrows.route }, l)]));
			this.floored = [...this.links.values()].some((l) => l.route === 'floor'); this.arrowsShown = LY.arrows.shown;
			this.boxes = new Map(Object.entries(TY).map(([id, type]) => [id, boundsOf(type)]));
			this.kits = new Map(); this.prints = new Map(); this.font = window.getComputedStyle(document.body).fontFamily;
			this.artwork = artwork;
			this.labels = new Map($$('[data-sl-label]', host).map((e) => [e.getAttribute('data-sl-label'), e]));
			this.made = {}; this.path = TIME.path(this.made); this.p = 0; this.state = this.path.at(this.path.authored(0));
			this.picked = null; this.selected = null; this.followId = null; this.chosen = null; this.opens = SC.camera.view; this.following = true; this.settled = false;
			const opening = this.pointsOf(SC.camera.frame, this.state);
			this.frame(opening, middleOf(opening));
			this.ready = true; this.live = true;
			this.resize();
			this.setCamera(this.fitView(this.opens));
			gestures(this, host, () => { this.stop(); this.following = false; this.followId = null; hooks.onManual(); }, (x, y) => this.pickAt(x, y));
		}
		onResize() { this.measureRoom(); if (this.following) this.aim(true); }
		/* The room the panels over the canvas leave the camera: the layer's room at the top, the bottom and the sides. (The Learning Studio's scenes,
		 * an infographic's Spatial view, carry no readout.) */
		measureRoom() {
			const C = LY.layout.clear;
			this.room = { x0: C.side, x1: Math.max(C.side + 1, this.width - C.side), y0: C.top, y1: Math.max(C.top + 1, this.height - C.bottom) };
		}
		/* The camera of a view framing the opening things. */
		fitView(view) { const K = VIEWS[view]; return this.fit(K.tilt, K.azimuth); }
		/* The scene at a moment of play, on the path the choices made take. */
		at(p) { this.p = clamp(p, 0, this.path.seconds); this.state = this.path.at(this.path.authored(this.p)); this.settled = false; this.request(); }
		/* A choice made: the path changes from where the scene is. */
		choose(choice, option) { this.made = Object.assign({}, this.made, { [choice]: option }); this.path = TIME.path(this.made); this.at(this.p); }
		reset() { this.made = {}; this.path = TIME.path(this.made); this.at(0); }

		/* A thing's matrix, from its holder's when it is on one: where it stands (or where its track has it), its turn and its size. */
		worldOf(id, state, cache) {
			if (cache.has(id)) return cache.get(id);
			const t = this.things.get(id), placed = state.place[id];
			let m = model(placed ? placed.at : t.at, sizeOf(t.scale), [0, (placed ? placed.facing : t.facing || 0) * RAD, 0]);
			if (t.on) m = mul(this.worldOf(t.on, state, cache), m);
			cache.set(id, m);
			return m;
		}
		/* The way a thing faces now, in degrees about y (0 faces +z): where its track has it, else its own, turned with what it stands on. */
		facingOf(id) {
			const t = this.things.get(id), placed = this.state.place[id], own = placed ? placed.facing : t.facing || 0;
			return t.on ? own + this.facingOf(t.on) : own;
		}
		/* The corners of some things' boxes, where they stand in a state. */
		pointsOf(ids, state) {
			const cache = new Map();
			return ids.flatMap((id) => { const m = this.worldOf(id, state, cache); return cornersOf(this.boxes.get(this.things.get(id).object)).map((c) => xform(m, c)); });
		}
		/* A thing's share of its colors: its own dim, or, when it names the options of a choice it lies on (the traces), only while another option plays. */
		dimOf(t) { return t.trace && t.trace.options.includes(this.path.chosen[t.trace.choice]) ? undefined : t.dim; }
		/* A type's parts compiled for a tint and a dim: the shape, the matrix and the color of each, the fixed ones and each joint's; a dimmed thing's colors
		 * and glow drawn at its share (a part its trace does not reach, as its figure dims it). */
		kitOf(id, tintRef, dim) {
			const key = id + '|' + JSON.stringify(tintRef || null) + '|' + (dim ?? 1);
			if (!this.kits.has(key)) {
				const type = TY[id], tint = colorOf(tintRef || SP.tints[0], P[SP.tints[0]]), k = dim ?? 1;
				const compile = (list) => expand(list).map((p) => ({ mesh: this.mesh(p.mesh, meshParameter(p)), m: model(p.at, p.size, p.rotate), color: colorOf(p.color, tint).map((c) => c * k), glow: (p.glow || 0) * k }));
				this.kits.set(key, { tint, parts: compile(type.parts), joints: new Map(type.rig.joints.map((j) => [j.id, compile(j.parts)])) });
			}
			return this.kits.get(key);
		}
		/* The action a thing plays now: the one its pick plays while it runs, else the one its tracks have it play. */
		actionOf(t) {
			const type = TY[t.object];
			if (this.picked && this.picked.id === t.id) {
				const a = type.rig.actions[this.picked.action], run = (performance.now() - this.picked.t0) / 1000;
				if (a && run < a.seconds) return { action: this.picked.action, elapsed: run, loop: false };
				this.picked = null;
			}
			const p = this.state.pose[t.id];
			return p && type.rig.actions[p.action] ? p : null;
		}
		/* The joint values a thing stands at now, or none (home): its action's, with the action of a line it is saying laid over them (the joints that
		 * action moves take its motion, the rest keep theirs), and each joint its voice moves (a mouth, a head) as far from home as the voice is loud: a
		 * share of the way to its max (a share above 0) or its min (below), at home in a pause. */
		poseOf(t) {
			const rig = TY[t.object].rig, o = this.state.over[t.id], valuesOf = (p) => {
				const a = p && rig.actions[p.action];
				return a ? GL.keysAt(p.loop ? linear : this.ease, a.keys, p.loop ? (p.elapsed / a.seconds) % 1 : clamp(p.elapsed / a.seconds, 0, 1)) : null;
			};
			const own = valuesOf(this.actionOf(t)), saying = valuesOf(o);
			let values = saying ? Object.assign(own || {}, saying) : own;
			if (o && o.set) for (const id of Object.keys(o.set)) {
				const j = rig.joints.find((x) => x.id === id);
				if (!j) continue;
				const s = o.set[id], end = s >= 0 ? j.max : j.min;
				values = Object.assign(values || {}, { [id]: j.home + (end - j.home) * Math.abs(s) });
			}
			return values;
		}
		/* Where a link's arc is, a share t of the way: from its start's foot to its end's, lifted at the policy's anchor, arched by its length. */
		arcPoint(l, t, feet) {
			const E = SP.edges, p = add(feet.get(l.from), [0, E.anchor, 0]), q = add(feet.get(l.to), [0, E.anchor, 0]), len = Math.hypot(q[0] - p[0], q[2] - p[2]);
			return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + Math.sin(t * Math.PI) * Math.min(E.liftMax, len * E.lift), p[2] + (q[2] - p[2]) * t];
		}
		/* Where a link's route is, a share t of the way: its arc, or on the floor straight from the top of the ground under its start to the top of the
		 * ground under its end (floors), the layer's floor above it. */
		routePoint(l, t, feet, floors) {
			if (l.route !== 'floor') return this.arcPoint(l, t, feet);
			const p = feet.get(l.from), q = feet.get(l.to), a = floors.get(l.from), b = floors.get(l.to);
			return [p[0] + (q[0] - p[0]) * t, a + (b - a) * t + LY.arrows.floor, p[2] + (q[2] - p[2]) * t];
		}
		/* The top of the ground under each foot, by id: the highest part of a ground thing there (a platform's floor, a pedestal), else the foot's own height. */
		floorsUnder(feet, st, cache) {
			const tops = SC.things.filter((t) => t.ground).flatMap((t) => {
				const m = this.worldOf(t.id, st, cache);
				return expand(TY[t.object].parts).map((p) => { const h = halfOf(p); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => xform(m, [p.at[0] + h[0] * i, p.at[1] + h[1], p.at[2] + h[2] * k])); });
			});
			const under = (f) => { let y = -Infinity; for (const q of tops) if (inside(q, f[0], f[2])) y = Math.max(y, q[0][1], q[1][1], q[2][1], q[3][1]); return y === -Infinity ? f[1] : y; };
			return new Map([...feet].map(([id, f]) => [id, under(f)]));
		}
		paint() {
			const cache = new Map(), st = this.state;
			for (const under of [true, false]) {
				this.behind = under;
				for (const t of SC.things) {
					if (!!t.ground !== under) continue;
					const type = TY[t.object], m = this.worldOf(t.id, st, cache), kit = this.kitOf(t.object, t.tint, this.dimOf(t)), values = this.poseOf(t);
					for (const p of kit.parts) this.draw(p.mesh, mul(m, p.m), p.color, p.glow);
					for (const j of type.rig.joints) {
						const jm = mul(m, this.chainOf(type.rig, values, j.id));
						for (const p of kit.joints.get(j.id)) this.draw(p.mesh, mul(jm, p.m), p.color, p.glow);
					}
					for (const f of type.faces || []) {
						const key = t.id + '|' + f.id, timed = st.printing[key];
						const print = timed?.show ?? t.faces?.[f.id], art = t.artwork?.[f.id];
						if (!print && !art) continue;
						const anchor = f.joint ? mul(m, this.chainOf(type.rig, values, f.joint)) : m;
						const plane = mul(anchor, model(f.at, [f.size[0], f.size[1], 1], f.rotate));
						if (art) {
							const url = D.artwork[art.asset], opacity = st.opacity[key] ?? art.opacity ?? 1;
							const tiles = art.repeat && [Math.hypot(plane[0], plane[1], plane[2]) / art.repeat[0], Math.hypot(plane[4], plane[5], plane[6]) / art.repeat[1]];
							this.image(url, this.artwork.get(url), plane, opacity, tiles);
						} else {
							// A print marked as speech follows the viewer's Captions setting.
						if (timed?.said && !captionsOn) continue;
						const printKey = timed ? 'track:' + timed.track : key;
							if (!this.prints.has(printKey)) this.prints.set(printKey, printed(print, f, kit.tint, this.font));
							this.image(printKey, this.prints.get(printKey), plane);
						}
					}
				}
			}
			this.behind = false;
			if (!this.links.size) return;
			const E = SP.edges, F = E.focus, feet = new Map();
			for (const l of this.links.values()) for (const id of [l.from, l.to]) if (!feet.has(id)) feet.set(id, xform(this.worldOf(id, st, cache), [0, 0, 0]));
			const floors = this.floored ? this.floorsUnder(feet, st, cache) : null;
			// A link's arrow: always, only while something flows along it, or never, as its show says; none while the viewer has put the arrows away. A link a
			// piece of code carries out (mark focus) is drawn in the policy's focus color, at least as wide and as plain as its focus style.
			for (const l of this.links.values()) {
				const flowing = st.active.has(l.id);
				if (!this.arrowsShown || l.show === 'never' || (l.show === 'flowing' && !flowing)) continue;
				const base = E.states[flowing ? 'active' : st.reached.has(l.id) ? 'reached' : 'dim'], marked = l.mark === 'focus', col = P[marked ? F.color : E.color];
				const s = marked ? { width: Math.max(base.width, F.width), opacity: Math.max(base.opacity, F.opacity), arrow: Math.max(base.arrow, F.arrow) } : base;
				let prev = this.routePoint(l, 0, feet, floors);
				for (let i = 1; i <= E.segments; i++) { const p = this.routePoint(l, i / E.segments, feet, floors); this.tube(prev, p, s.width, col, s.opacity); prev = p; }
				const tip = this.routePoint(l, E.arrow.at, feet, floors), before = this.routePoint(l, E.arrow.before, feet, floors), dir = norm(sub(tip, before)), side = norm(cross(dir, [0, 1, 0])), back = sub(tip, scale(dir, E.arrow.length));
				for (const k of [1, -1]) this.tube(add(back, scale(side, E.arrow.half * k)), tip, s.width, col, s.arrow);
			}
			// A flow's dots go their link's way whether its arrow shows or not; on the floor they ride on it.
			const Dt = SP.dot;
			for (const d of st.dots) {
				const l = this.links.get(d.link), p = this.routePoint(l, clamp(d.u, 0, 1), feet, floors), s = Dt.radius, c = s * Dt.coreScale;
				if (l.route === 'floor') p[1] += s;
				this.draw('sphere', model(p, [s, s, s]), P[Dt.color], LY.dots.glow);
				this.draw('sphere', model(p, [c, c, c]), P[Dt.core], LY.dots.coreGlow);
			}
		}
		/* The labels shown: all of them when there are no more than the layer's budget, else the things the camera's focus frames with the one picked and
		 * the one followed, up to the budget; each over its thing at its type's label height, hidden off the canvas. */
		afterPaint() {
			const cache = new Map(), B = LY.labels.budget, focus = this.state.focus;
			let shown = null;
			if (this.labels.size > B) {
				shown = new Set([this.selected, this.followId].filter(Boolean));
				for (const id of focus ? focus.frame : SC.camera.frame) { if (shown.size >= B) break; if (this.labels.has(id)) shown.add(id); }
			}
			for (const [id, el] of this.labels) {
				const t = this.things.get(id);
				const p = shown && !shown.has(id) ? null : this.project(xform(this.worldOf(id, this.state, cache), [0, TY[t.object].labelHeight, 0]));
				const off = !p || p.x < 0 || p.y < 0 || p.x > this.width || p.y > this.height;
				if (el.hidden !== off) el.hidden = off;
				if (off) continue;
				el.style.setProperty('--sl-x', p.x.toFixed(1)); el.style.setProperty('--sl-y', p.y.toFixed(1)); el.style.setProperty('--sl-z', String(Math.max(1, Math.round(10000 - p.depth * 10))));
			}
		}
		/* The software painter approximates perspective with affine triangles on the projected plane. */
		queueImage(source, m, opacity, tiles) {
			const at = (u, v) => xform(m, [u - 0.5, 0.5 - v, 0]);
			const corners = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)];
			const facing = cross(sub(corners[2], corners[0]), sub(corners[1], corners[0]));
			const screen = corners.map((c) => this.project(c));
			if (dot(facing, sub(this.eye, corners[0])) <= 0 || !screen.every(Boolean)) return;
			const [a, b, c, d] = screen, r = this.dpr, settings = LY.print.softwareGrid;
			const skew = Math.hypot(a.x + d.x - b.x - c.x, a.y + d.y - b.y - c.y);
			const cells = clamp(Math.ceil(Math.sqrt(skew / settings.tolerancePixels)), 1, settings.maxCellsPerSide);
			const rows = Array.from({ length: cells + 1 }, (_, y) => Array.from({ length: cells + 1 }, (_, x) => this.project(at(x / cells, y / cells))));
			const [tx, ty] = tiles ?? [1, 1], width = source.width * tx, height = source.height * ty;
			const du = width / cells, dv = height / cells;
			(this.behind ? this.back : this.faces).push({
				depth: (a.depth + b.depth + c.depth + d.depth) / 4,
				draw: (ctx) => {
					const pattern = tiles && ctx.createPattern(source, 'repeat');
					const triangle = (p, q, s, u, v, step) => {
						const ax = (q.x - p.x) / (du * step), ay = (q.y - p.y) / (du * step);
						const bx = (s.x - p.x) / (dv * step), by = (s.y - p.y) / (dv * step);
						ctx.save();
						ctx.setTransform(r, 0, 0, r, 0, 0);
						ctx.beginPath();
						ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.lineTo(s.x, s.y);
						ctx.closePath(); ctx.clip();
						ctx.setTransform(r * ax, r * ay, r * bx, r * by, r * (p.x - ax * u - bx * v), r * (p.y - ay * u - by * v));
						ctx.globalAlpha = opacity;
						if (pattern) {
							ctx.fillStyle = pattern;
							ctx.fillRect(0, 0, width, height);
						} else ctx.drawImage(source, 0, 0);
						ctx.restore();
					};
					for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) {
						triangle(rows[y][x], rows[y][x + 1], rows[y + 1][x], x * du, y * dv, 1);
						triangle(rows[y + 1][x + 1], rows[y + 1][x], rows[y][x + 1], (x + 1) * du, (y + 1) * dv, -1);
					}
				}
			});
		}
		/* An image on the unit square facing +z, placed by its matrix and uploaded once under its key. */
		image(key, source, m, opacity = 1, tiles = null) {
			if (opacity === 0) return;
			if (this.soft) return this.queueImage(source, m, opacity, tiles);
			const gl = this.gl;
			if (!this.images) {
				const prog = gl.createProgram();
				const compile = (kind, source) => { const s = gl.createShader(kind); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
				gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS_IMAGE)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS_IMAGE)); gl.linkProgram(prog);
				if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
				const position = gl.createBuffer(), uv = gl.createBuffer();
				gl.bindBuffer(gl.ARRAY_BUFFER, position); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(SQUARE.positions), gl.STATIC_DRAW);
				gl.bindBuffer(gl.ARRAY_BUFFER, uv); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(SQUARE.uv), gl.STATIC_DRAW);
				this.images = { prog, position, uv, textures: new Map(), loc: { uMVP: gl.getUniformLocation(prog, 'uMVP'), uImage: gl.getUniformLocation(prog, 'uImage'), uTiles: gl.getUniformLocation(prog, 'uTiles'), uRepeat: gl.getUniformLocation(prog, 'uRepeat'), uOpacity: gl.getUniformLocation(prog, 'uOpacity'), aPosition: gl.getAttribLocation(prog, 'aPosition'), aUV: gl.getAttribLocation(prog, 'aUV') } };
			}
			const im = this.images;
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
			gl.uniform2fv(im.loc.uTiles, tiles ?? [1, 1]);
			gl.uniform1f(im.loc.uRepeat, tiles ? 1 : 0);
			gl.uniform1f(im.loc.uOpacity, opacity);
			gl.enableVertexAttribArray(im.loc.aPosition); gl.enableVertexAttribArray(im.loc.aUV);
			gl.bindBuffer(gl.ARRAY_BUFFER, im.position); gl.vertexAttribPointer(im.loc.aPosition, 3, gl.FLOAT, false, 0, 0);
			gl.bindBuffer(gl.ARRAY_BUFFER, im.uv); gl.vertexAttribPointer(im.loc.aUV, 2, gl.FLOAT, false, 0, 0);
			gl.drawArrays(gl.TRIANGLES, 0, 6);
			gl.disableVertexAttribArray(im.loc.aUV);
			gl.useProgram(this.prog);
			gl.enableVertexAttribArray(this.loc.aPosition); gl.enableVertexAttribArray(this.loc.aNormal);
		}

		/* What the camera frames now, and as what: the thing the person follows; else the direction's focus (its things, from its view, closer by its zoom,
		 * turned by its orbit since it began, and round to the front of the thing it comes to the front of); else the opening frame. A view the person chose
		 * wins over the focus's. The camera turns the short way round to it. */
		looking() {
			const f = this.followId ? null : this.state.focus;
			const ids = this.followId ? [this.followId] : f ? f.frame : SC.camera.frame;
			const K = VIEWS[this.chosen || (f && f.view) || this.opens], turn = f ? f.orbit * Math.max(0, this.state.now - f.since) : 0;
			const around = f && f.front && !this.chosen ? this.facingOf(f.front) : 0, az = K.azimuth + around + turn;
			const c = this.fitOn(this.pointsOf(ids, this.state), K.tilt, az + 360 * Math.round((this.cam.az - az) / 360));
			if (f && f.zoom !== 1) c.dist /= f.zoom;
			// Framed clear of the panels over the canvas: the frame shrinks into the room they leave, and its middle moves to that room's middle.
			const A = this.room || { x0: 0, x1: this.width, y0: 0, y1: this.height }, s = Math.min(1, (A.x1 - A.x0) / this.width, (A.y1 - A.y0) / this.height);
			if (s < 1) { c.dist /= s; c.px = (A.x0 + A.x1) / 2 - this.width / 2 + s * c.px; c.py = (A.y0 + A.y1) / 2 - this.height / 2 + s * c.py; }
			return { c, key: (this.followId ? 'follow:' + this.followId : f ? f.key : 'opening') + '|' + (this.chosen || ''), glide: f ? f.glide : LY.direction.glide };
		}
		/* A tool asked the camera back to what it frames, over its own time. */
		retarget(ms) { this.focusKey = null; this.toolMs = ms; this.settled = false; }
		/* The camera: when what it frames changes, it comes there from where it is over the focus's glide (a cut at 0, with reduced motion, or on snap),
		 * then stays with it as it moves. Says whether it has arrived. */
		aim(snap) {
			const { c, key, glide } = this.looking(), cam = this.cam;
			if (key !== this.focusKey) {
				this.focusKey = key;
				this.from = { tilt: cam.tilt, az: cam.az, dist: cam.dist, px: cam.px, py: cam.py, target: this.target.slice() };
				this.t0 = performance.now(); this.glideMs = this.toolMs !== undefined ? this.toolMs : glide * 1000; this.toolMs = undefined;
			}
			const k = snap || calm() || !this.glideMs ? 1 : clamp((performance.now() - this.t0) / this.glideMs, 0, 1), e = this.ease(k), F = this.from, mix = (a, b) => a + (b - a) * e;
			this.setCamera(k >= 1 ? c : { tilt: mix(F.tilt, c.tilt), az: mix(F.az, c.az), dist: mix(F.dist, c.dist), px: mix(F.px, c.px), py: mix(F.py, c.py), target: F.target.map((v, i) => mix(v, c.target[i])) });
			return k >= 1;
		}
		/* A tap: the thing nearest it, by the middle of its box, picked; the ground is never picked. */
		pickAt(x, y) {
			const cache = new Map(), items = SC.things.filter((t) => !t.ground).map((t) => ({ id: t.id, at: xform(this.worldOf(t.id, this.state, cache), middleOf([this.boxes.get(t.object).lo, this.boxes.get(t.object).hi])) }));
			this.hooks.onPick(this.pick(items, x, y));
		}
		/* The nearest of some things (by id, never the ground) from the one picked, or from the middle of the canvas, in a direction on the screen (a unit
		 * vector): those a quarter turn either way of it, the nearest first, else the nearest of those ahead of it. */
		nearest(ids, dir) {
			const cache = new Map(), at = (id) => { const t = this.things.get(id), b = this.boxes.get(t.object); return this.vp ? this.project(xform(this.worldOf(id, this.state, cache), middleOf([b.lo, b.hi]))) : null; };
			const from = this.selected && this.things.has(this.selected) ? at(this.selected) : null, o = from || { x: this.width / 2, y: this.height / 2 };
			let best = null, ahead = null;
			for (const id of ids) {
				const t = this.things.get(id), p = t && !t.ground && id !== this.selected ? at(id) : null;
				if (!p) continue;
				const dx = p.x - o.x, dy = p.y - o.y, along = dx * dir[0] + dy * dir[1], aside = Math.abs(dx * dir[1] - dy * dir[0]), away = Math.hypot(dx, dy);
				if (from && along <= 0) continue;
				if (!from || along >= aside) { if (!best || away < best.away) best = { id, away }; } else if (!ahead || away < ahead.away) ahead = { id, away };
			}
			return (best || ahead || {}).id || null;
		}
		/* A thing picked plays the action every type declares for a pick. */
		play(id) { this.selected = id; this.picked = id ? { id, action: LY.pick.action, t0: performance.now() } : null; this.request(); }
		busy() { return !!this.picked || (this.following && !this.settled); }
	}

	/* ---------------------------------------------------------------- the page */
	const host = $('[data-sl-host]', figure), canvas = $('canvas[data-sl-canvas]', figure);
	const clock = $('[data-sl-clock]', figure), chapterEl = $('[data-sl-chapter]', figure), captionEl = $('[data-sl-caption]', figure), card = $('[data-sl-card]', figure);
	const tools = $$('[data-sl-tool]', figure), playBtn = $('[data-sl-time="play"]', figure);
	const parts = new Map($$('[data-sl-part]', figure).map((e) => [e.getAttribute('data-sl-part'), e]));
	const chips = new Map($$('button.sl-chip[data-sl-chip]', figure).map((e) => [e.getAttribute('data-sl-chip'), e]));
	let scene = null, playing = false, last = 0, raf = 0, rate = LY.time.speeds[0];
	const answered = new Set();
	/* The options the page gave (the address's choose=, or an sl-show's choose) stand until the page changes them: starting over (Restart, or the time
	 * looping) clears only what the person answered at a stop. */
	const given = {};
	const startOver = () => { answered.clear(); scene.reset(); for (const [c, o] of Object.entries(given)) { scene.choose(c, o); answered.add(c); } };
	/* The voices. Each spoken line's clip (the page's data: voice.clips, by the line's place among the scene's tracks) is heard while the time says the line
	 * is being said: from where the scene is in it, at the speed the scene plays, paused with the scene and while the page is hidden, put back in step when
	 * it drifts further than the layer allows, and dropped when another line begins or none is said, so never two at once. A browser that plays nothing
	 * before a person has touched the page plays from their first touch. Voice and Captions are the viewer's choice, kept in this browser; without it the
	 * layer's stand. Captions can be put away whether the lines are spoken yet or not. */
	const spoken = Object.keys(VO.clips).length > 0;
	let voiceOn = spoken && chosen('voice', VO.shown), captionsOn = chosen('captions', VO.captions), audio = null, heard = null, blocked = false;
	let effectsOn = chosen('effects', FX.shown);
	const mixer = effectsMixer(FX);
	const drop = () => { if (audio) audio.pause(); audio = null; heard = null; };
	const speak = () => {
		const v = scene.state.voice, clip = v && VO.clips[v.line];
		if (!clip || !voiceOn) { drop(); return; }
		if (heard !== v.line) { drop(); audio = new window.Audio(clip.file); audio.volume = VO.volume; heard = v.line; if (v.at > VO.drift) audio.currentTime = v.at; }
		audio.playbackRate = rate;
		if (!playing || document.hidden) { if (!audio.paused) audio.pause(); return; }
		if (audio.readyState > 0 && Math.abs(audio.currentTime - v.at) > VO.drift) audio.currentTime = Math.min(v.at, clip.seconds);
		if (audio.paused && !audio.ended && !blocked) { const p = audio.play(); if (p && p.catch) p.catch((e) => { if (e && e.name === 'NotAllowedError') blocked = true; }); }
	};
	const unblock = () => { if (!figure.isConnected) return; blocked = false; if (effectsOn) mixer.unlock(); };
	document.addEventListener('pointerdown', unblock, true);
	document.addEventListener('keydown', unblock, true);
	/* The sizes of what sits over the canvas, from the layer's data, for the stylesheet to read. */
	figure.style.setProperty('--sl-card-width', LY.layout.card + 'px');
	figure.style.setProperty('--sl-caption-width', LY.layout.caption + 'px');
	const soundFrame = () => {
		const cues = playing && effectsOn && !document.hidden ? scene.state.effects : [], positions = new Map();
		mixer.sync(cues, rate, audio && !audio.paused, (id) => {
			const feet = xform(scene.worldOf(id, scene.state, positions), [0, 0, 0]);
			const point = scene.vp && scene.project(feet);
			return point ? clamp(2 * point.x / scene.width - 1, -1, 1) : 0;
		});
	};
	try {
		const artwork = await loadImages(D.artwork);
		scene = new Scene(canvas, host, artwork, { onLost: () => { playing = false; soundFrame(); }, onManual: () => { press(); showFollow(); }, onPick: (id) => pickThing(id) });
	} catch (err) { figure.setAttribute('data-sl-failed', ''); throw err; }

	const press = () => { for (const b of tools) if (b.hasAttribute('aria-pressed') && b.getAttribute('data-sl-tool') !== 'expand') b.setAttribute('aria-pressed', String(scene.following && (scene.chosen || scene.opens) === b.getAttribute('data-sl-tool'))); };
	const setLabel = (b, on) => { const label = on ? b.getAttribute('data-sl-on') : b.getAttribute('data-sl-off'); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', label); b.setAttribute('title', label); const word = $('[data-sl-word]', b); if (word) word.textContent = label; };
	const showFollow = () => { for (const b of $$('[data-sl-follow]', figure)) setLabel(b, scene.followId === b.getAttribute('data-sl-follow')); };
	const round = (v) => { const k = Math.pow(10, LY.time.decimals); return Math.round(v * k) / k; };
	/* Everything over the canvas that the moment says: the clock, the chapter, the caption and the card's Now. */
	const show = () => {
		const st = scene.state;
		if (clock) clock.textContent = fill(W.clock, { now: scene.p.toFixed(LY.time.decimals), total: round(scene.path.seconds) });
		if (chapterEl) {
			const k = st.chapter ? scene.path.chapters.findIndex((c) => c.id === st.chapter.id) : -1;
			chapterEl.hidden = k < 0;
			if (k >= 0) chapterEl.textContent = fill(W.chapter, { k: k + 1, n: scene.path.chapters.length, title: st.chapter.title });
		}
		if (captionEl) { captionEl.hidden = !st.caption || !captionsOn; if (st.caption) captionEl.textContent = fill(W.said, { by: st.caption.by, text: st.caption.text }); }
		speak();
		soundFrame();
		if (scene.selected && parts.has(scene.selected)) {
			const now = $('[data-sl-now]', parts.get(scene.selected)), t = scene.things.get(scene.selected), a = scene.actionOf(t);
			if (now) now.textContent = a ? TY[t.object].rig.actions[a.action].label : W.idle;
		}
	};
	const setPlaying = (on) => { playing = on; if (playBtn) setLabel(playBtn, on); if (!on) soundFrame(); wake(); };
	const loop = (now) => {
		raf = 0;
		// A figure that has left the page stops: nothing is played or heard for it.
		if (!figure.isConnected) { playing = false; soundFrame(); drop(); last = 0; return; }
		const dt = last ? Math.min(LY.time.frameCap, (now - last) / 1000) : 0;
		last = now;
		if (playing) {
			let p = scene.p + dt * rate;
			// While a line's voice is heard, its clip keeps the time: what is seen follows what is heard, so a slow frame (whose step the frame cap holds
			// back) never leaves the voice ahead of the scene to be pulled back, and a clip still on its way holds the scene until it can be heard. A clip
			// that falls behind the scene is put back in step (speak).
			const v = scene.state.voice;
			if (v && audio && heard === v.line && !audio.paused && !audio.seeking) {
				if (audio.readyState < 3) p = scene.p;
				else { const by = scene.p - v.at + audio.currentTime; if (by >= scene.p) p = by; }
			}
			// The Learning Studio's scenes take every choice from the page around them (sl-show), so none stops the time to ask.
			let ended = false;
			if (p >= scene.path.seconds) { if (TIME.loop) { p = 0; startOver(); } else { p = scene.path.seconds; setPlaying(false); ended = true; } }
			scene.at(p);
			// A scene that does not loop itself tells the page it reached its end (sl-end), once this frame is done, so a page showing it beside another
			// view of it can play on as that view does.
			if (ended) window.queueMicrotask(() => figure.dispatchEvent(new CustomEvent('sl-end')));
		}
		if (scene.following) scene.settled = scene.aim(false) && !playing; else scene.settled = true;
		scene.request();
		show();
		if (playing || scene.busy()) raf = window.requestAnimationFrame(loop); else last = 0;
	};
	const wake = () => { if (!raf) { last = 0; raf = window.requestAnimationFrame(loop); } };

	/* The card of a picked thing: its section shows, and the thing plays the action a pick plays. */
	const pickThing = (id) => {
		if (card) card.hidden = !id || !parts.has(id);
		for (const [key, el] of parts) el.hidden = key !== id;
		for (const [key, el] of scene.labels) el.setAttribute('aria-pressed', String(key === id));
		for (const [key, el] of chips) el.setAttribute('aria-pressed', String(key === id));
		scene.play(id || null);
		show();
		wake();
	};
	for (const [id, el] of scene.labels) el.addEventListener('click', () => pickThing(el.getAttribute('aria-pressed') === 'true' ? null : id));
	for (const [id, el] of chips) el.addEventListener('click', () => pickThing(el.getAttribute('aria-pressed') === 'true' ? null : id));
	for (const b of $$('[data-sl-card-close]', figure)) b.addEventListener('click', () => pickThing(null));
	for (const b of $$('[data-sl-follow]', figure)) b.addEventListener('click', () => {
		const id = b.getAttribute('data-sl-follow');
		scene.followId = scene.followId === id ? null : id;
		scene.following = true; scene.settled = false;
		showFollow(); press(); wake();
	});

	/* The camera's tools, then the time's. Each is done by a button, and the ones the keys name by the key as well. */
	const ms = () => (calm() ? 0 : LY.follow.toolMs);
	const zoom = (k) => { scene.stop(); scene.following = false; scene.zoomAt(k, 0, 0); press(); };
	const useTool = (id, b) => {
		if (id === 'expand') {
			const on = !figure.classList.contains('is-expanded');
			if (on) { layOver(figure, true); figure.classList.add('is-expanded'); } else { figure.classList.remove('is-expanded'); layOver(figure, false); }
			b.setAttribute('aria-pressed', String(on));
			return;
		}
		if (id === 'zoom-in' || id === 'zoom-out') { zoom(id === 'zoom-in' ? SP.controls.zoomTool : 1 / SP.controls.zoomTool); return; }
		if (id === 'top' || id === 'tilted') scene.chosen = id;
		scene.following = true;
		scene.retarget(ms());
		press(); wake();
	};
	for (const b of tools) b.addEventListener('click', () => useTool(b.getAttribute('data-sl-tool'), b));
	const jump = (p) => { scene.at(p); for (const s of scene.path.stops) if (s.at > p + 1e-6) answered.delete(s.choice.id); scene.following = true; press(); show(); wake(); };
	const restartBtn = $('[data-sl-time="restart"]', figure), nextBtn = $('[data-sl-time="next"]', figure), previousBtn = $('[data-sl-time="previous"]', figure), speedBtn = $('[data-sl-time="speed"]', figure);
	/* Speed: the layer's speeds in turn, the scene's time played that many times as fast; the button says which. */
	const showSpeed = () => { const word = speedBtn && $('[data-sl-word]', speedBtn); if (word) word.textContent = fill(W.speed, { speed: rate }); };
	if (speedBtn) speedBtn.addEventListener('click', () => { const list = LY.time.speeds; rate = list[(list.indexOf(rate) + 1) % list.length]; showSpeed(); });
	const togglePlay = () => { if (!playing && effectsOn) mixer.unlock(); setPlaying(!playing); };
	const nextChapter = () => { const c = scene.path.chapters.find((x) => x.start > scene.p + 1e-3); if (c) jump(c.start); };
	const previousChapter = () => { const back = scene.path.chapters.filter((x) => x.start < scene.p - LY.time.backWithin); jump(back.length ? back[back.length - 1].start : 0); };
	if (playBtn) playBtn.addEventListener('click', togglePlay);
	if (restartBtn) restartBtn.addEventListener('click', () => { startOver(); scene.following = true; press(); setPlaying(true); });
	if (nextBtn) nextBtn.addEventListener('click', nextChapter);
	if (previousBtn) previousBtn.addEventListener('click', previousChapter);
	/* Voice and Captions: each turns on and off, and the viewer's choice is kept. */
	const voiceBtn = $('[data-sl-time="voice"]', figure), captionsBtn = $('[data-sl-time="captions"]', figure);
	const showVoice = () => { if (voiceBtn) setLabel(voiceBtn, voiceOn); if (captionsBtn) setLabel(captionsBtn, captionsOn); };
	if (voiceBtn) voiceBtn.addEventListener('click', () => { voiceOn = !voiceOn; keep('voice', voiceOn); showVoice(); speak(); });
	if (captionsBtn) captionsBtn.addEventListener('click', () => { captionsOn = !captionsOn; keep('captions', captionsOn); showVoice(); show(); scene.request(); });
	const effectsBtn = $('[data-sl-time="effects"]', figure);
	if (effectsBtn) {
		setLabel(effectsBtn, effectsOn);
		effectsBtn.addEventListener('click', () => {
			effectsOn = !effectsOn;
			if (effectsOn) mixer.unlock();
			keep('effects', effectsOn);
			setLabel(effectsBtn, effectsOn);
			soundFrame();
		});
	}
	/* Arrows: the links' arrows as the scene declares them, or put away; the viewer's choice is kept. */
	const arrowsBtn = $('[data-sl-time="arrows"]', figure);
	scene.arrowsShown = chosen('arrows', LY.arrows.shown);
	const showArrows = () => { if (arrowsBtn) setLabel(arrowsBtn, scene.arrowsShown); };
	if (arrowsBtn) arrowsBtn.addEventListener('click', () => { scene.arrowsShown = !scene.arrowsShown; keep('arrows', scene.arrowsShown); showArrows(); scene.request(); });
	document.addEventListener('visibilitychange', () => { if (!figure.isConnected) return; if (document.hidden) { if (audio) audio.pause(); soundFrame(); } else wake(); });
	/* The keys. A scene the page has put out of sight (an infographic showing its Flat view) takes none: they are the view in sight's, and a figure takes
	 * the keys pressed in it, never another's. Its stage takes the focus a press on it gives, so a key follows a drag or a tap. */
	const inSight = () => figure.getClientRects().length > 0;
	host.setAttribute('tabindex', '0');
	const manual = () => { scene.stop(); scene.following = false; scene.followId = null; press(); showFollow(); };
	const toward = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
	/* An arrow selects the nearest object that way; with Shift it turns (left, right) or tilts (up, down) the camera by the policy's key steps. */
	const arrow = (key, shift) => {
		if (!shift) {
			const id = scene.nearest([...parts.keys()], toward[key]);
			if (id) { pickThing(id); const label = scene.labels.get(id); if (label && !label.hidden) label.focus({ preventScroll: true }); }
			return;
		}
		const K = SP.controls, c = scene.cam, tilt = key === 'ArrowUp' ? K.keyTilt : key === 'ArrowDown' ? -K.keyTilt : 0, turn = key === 'ArrowRight' ? -K.keyTurn : key === 'ArrowLeft' ? K.keyTurn : 0;
		manual();
		void scene.animateTo({ tilt: c.tilt + tilt, az: c.az + turn, dist: c.dist, px: c.px, py: c.py }, ms());
	};
	document.addEventListener('keydown', (e) => {
		if (!figure.isConnected || !figure.contains(e.target) || !inSight()) return;
		if (e.key === 'Escape') { if (card && !card.hidden) { e.preventDefault(); pickThing(null); } else if (figure.classList.contains('is-expanded')) { e.preventDefault(); const out = $('[data-sl-tool="expand"]', figure); if (out) out.click(); } return; }
		if (e.altKey || e.ctrlKey || e.metaKey) return;
		const k = e.key, lower = k.toLowerCase();
		let used = true;
		if (toward[k]) arrow(k, e.shiftKey);
		else if (k === '+' || k === '=') zoom(SP.controls.zoomKey);
		else if (k === '-' || k === '_') zoom(1 / SP.controls.zoomKey);
		else if (k === '0') useTool('fit');
		else if (lower === 't') useTool('top');
		else if (lower === 'v') useTool('tilted');
		else if (k === '[') previousChapter();
		else if (k === ']') nextChapter();
		else if (lower === 'p' || ((k === ' ' || lower === 'k') && free(e.target))) togglePlay();
		else used = false;
		if (used) e.preventDefault();
	});
	if (reduced.addEventListener) reduced.addEventListener('change', () => { if (figure.isConnected && calm()) setPlaying(false); });

	/* A page that shows this scene beside another view of it (an infographic's Flat and Spatial) shows it with the options its choices take, the moment it
	 * stands at, whether it plays and whether captions show (an sl-show event on the figure: detail { choose: { <choice>: <option> }, at: seconds, play,
	 * captions }), and hides it again (sl-hide), which pauses it and answers in the event's detail, when the page gives one, the moment it stood at, whether
	 * it was playing and whether captions showed, so the two views keep one trace, one time and one captions choice; a scene that does not loop itself says
	 * when it ends (sl-end, above). */
	figure.addEventListener('sl-show', (e) => {
		const d = /** @type {any} */ (e).detail || {};
		if (typeof d.captions === 'boolean') { captionsOn = d.captions; showVoice(); show(); scene.request(); }
		for (const [c, o] of Object.entries(d.choose || {})) if (TIME.choices.some((x) => x.id === c && x.options.some((y) => y.id === o))) { scene.choose(c, o); answered.add(c); given[c] = o; }
		for (const s of scene.path.stops) if (s.at <= (d.at || 0) + 1e-6) answered.add(s.choice.id);
		if (typeof d.at === 'number') jump(clamp(d.at, 0, scene.path.seconds));
		setPlaying(Boolean(d.play) && !calm());
	});
	figure.addEventListener('sl-hide', (e) => {
		const d = /** @type {any} */ (e).detail;
		if (d && typeof d === 'object') { d.at = scene.p; d.playing = playing; d.captions = captionsOn; }
		setPlaying(false);
	});

	/* Where a figure opens: at the scene's start, playing when the scene says so and motion is welcome; the page then tells it what to show (sl-show). */
	for (const s of scene.path.stops) if (s.at <= 1e-6) answered.add(s.choice.id);
	scene.at(0);
	scene.aim(true);
	press(); showFollow(); showSpeed(); showVoice(); showArrows(); show();
	setPlaying(Boolean(SC.time.autoplay) && !calm());
	figure.setAttribute('data-sl-ready', '');
}

/* ------------------------------------------------------------------ Expand: a figure laid over the page's view
 * Every figure Expands this one way, this layer's and the infographic layer's (public/js/infographic.js), as the workbench's other expanded views lay over
 * its view (public/js/workbench-estate.js): it becomes a fixed layer exactly over the page's view, #wb-view, which stands beside the workbench's rail and
 * sidebar and under its header (on a page with none, the window). A fixed layer inside an ancestor that isolates or contains it is placed from that
 * ancestor's corner and painted in its layer, so it is placed by measure: where it lands at no offset, then onto the view's rectangle, to the pixel (sl-laid,
 * at --sl-left, --sl-top, --sl-width and --sl-height). While it is laid over, its parent holds the height it took in the page (sl-holds, --sl-hold) and the
 * view does not scroll under it (sl-locked); it follows the view's size, and once the last figure is laid back the view scrolls where it was. A figure laid
 * back lays back the figures laid over inside it. */
const laid = new Map();
function layOver(el, on) {
	if (on === laid.has(el)) return;
	const view = document.getElementById('wb-view');
	if (!on) {
		for (const inner of [...laid.keys()]) if (inner !== el && el.contains(inner)) layOver(inner, false);
		const was = laid.get(el);
		laid.delete(el);
		if (was.watch) was.watch.disconnect(); else window.removeEventListener('resize', was.place);
		for (const k of ['--sl-left', '--sl-top', '--sl-width', '--sl-height']) el.style.removeProperty(k);
		el.classList.remove('sl-laid');
		if (was.host) { was.host.classList.remove('sl-holds'); was.host.style.removeProperty('--sl-hold'); }
		if (view && !laid.size) { view.classList.remove('sl-locked'); view.scrollTop = was.scroll; }
		return;
	}
	const place = () => {
		const r = view ? view.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }, st = el.style;
		st.setProperty('--sl-left', '0px'); st.setProperty('--sl-top', '0px');
		const o = el.getBoundingClientRect();
		st.setProperty('--sl-left', `${r.left - o.left}px`); st.setProperty('--sl-top', `${r.top - o.top}px`);
		st.setProperty('--sl-width', `${r.width}px`); st.setProperty('--sl-height', `${r.height}px`);
	};
	const host = el.parentElement, watch = view ? new ResizeObserver(place) : null;
	laid.set(el, { place, watch, host, scroll: view ? view.scrollTop : 0 });
	if (host) { host.style.setProperty('--sl-hold', `${el.getBoundingClientRect().height}px`); host.classList.add('sl-holds'); }
	if (view) view.classList.add('sl-locked');
	el.classList.add('sl-laid');
	place();
	if (watch) watch.observe(/** @type {Element} */ (view)); else window.addEventListener('resize', place);
}

window.SFXScene = { start, layOver };
const startAll = () => { for (const f of document.querySelectorAll('figure[data-sl-figure]')) void start(f); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startAll); else startAll();
})();
