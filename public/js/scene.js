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
const middleOf = (pts) => {
	const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
	for (const p of pts) for (let i = 0; i < 3; i++) { if (p[i] < lo[i]) lo[i] = p[i]; if (p[i] > hi[i]) hi[i] = p[i]; }
	return [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2);
};
/* Whether a point of the floor (x, z) is inside four corners in order, seen from above. */
const inside = (q, x, z) => { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = Math.sign((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0])); if (c && s && c !== s) return false; if (c) s = c; } return true; };

/* ---------------------------------------------------------------- printing on a face: an image on a square (the engine's, on promotion) */
const VS_IMAGE = 'attribute vec3 aPosition;attribute vec2 aUV;uniform mat4 uMVP;varying vec2 vUV;void main(){gl_Position=uMVP*vec4(aPosition,1.0);vUV=aUV;}';
const FS_IMAGE = 'precision mediump float;varying vec2 vUV;uniform sampler2D uImage;uniform vec2 uTiles;uniform float uRepeat;uniform float uOpacity;void main(){vec2 uv=uRepeat>0.0?fract(vUV*uTiles):vUV;vec4 c=texture2D(uImage,uv);if(c.a==0.0)discard;gl_FragColor=vec4(c.rgb,c.a*uOpacity);}';
/* The instanced painter of a run's members and tokens: the engine's light, a member's place added after its type's part, a part painted tint taking the
 * member's tone. */
const VS_RUN = 'attribute vec3 aPosition;attribute vec3 aNormal;attribute vec3 aOffset;attribute vec3 aTone;uniform mat4 uVP;uniform mat4 uPart;uniform vec3 uColor;uniform float uTinted;varying vec3 vNormal;varying vec3 vWorld;varying vec3 vColor;void main(){vec4 p=uPart*vec4(aPosition,1.0);vec3 w=p.xyz+aOffset;vWorld=w;vNormal=mat3(uPart)*aNormal;vColor=mix(uColor,aTone,uTinted);gl_Position=uVP*vec4(w,1.0);}';
const FS_RUN = 'precision mediump float;varying vec3 vNormal;varying vec3 vWorld;varying vec3 vColor;uniform float uEmission;uniform vec3 uEye;uniform vec3 uLight;uniform vec3 uRim;uniform vec3 uShade;void main(){vec3 N=normalize(vNormal);float l=max(dot(N,uLight),0.0);float rim=pow(1.0-abs(dot(N,normalize(uEye-vWorld))),uShade.z);vec3 c=vColor*(uShade.x+uShade.y*l)+vColor*uEmission+uRim*rim;gl_FragColor=vec4(c,1.0);}';
/* A moment of a run as the time of day it stands at, to the second. */
const dayClock = (t) => { const s = ((t % 86400) + 86400) % 86400; return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), Math.floor(s % 60)].map((v) => String(v).padStart(2, '0')).join(':'); };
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
	/* A scene that plays a run of a model (scene.model): the figure carries the model resolved at its situation (its data's model), and the page loads
	 * the simulation engine (public/js/simulation-model.js, window.SFXModel), which runs it here: the same run every other view of the situation reads.
	 * The scene's time is the run's window at the world's pace: a second of play is pace seconds of the run. */
	if (SC.model && (!D.model || !window.SFXModel)) { figure.setAttribute('data-sl-failed', ''); throw new Error(`scene ${SC.id} plays a model, and the page carries no model or no simulation engine`); }
	const RUNNING = SC.model ? (() => { const R = D.model, M = window.SFXModel, [from, to] = R.time.window; return { R, M, run: M.run(R), from, to, pace: SC.model.pace, words: SC.model.words }; })() : null;
	const TIME = window.SFXTimeline.make(SC, { turnSeconds: LY.motion.turnSeconds, dwell: LY.flow.dwell, arrive: LY.flow.arrive, say: LY.say, direction: LY.direction, pacing: LY.pacing, ways: D.ways, types: TY, effects: FX.clips,
		voice: { gap: VO.gap, rate: VO.rate, seconds: Object.fromEntries(Object.entries(VO.clips).map(([i, c]) => [i, c.seconds])), open: Object.fromEntries(Object.entries(VO.clips).map(([i, c]) => [i, c.open])) } });
	const VIEWS = Object.assign({}, SP.camera.presets, Object.fromEntries((SC.views || []).map((v) => [v.id, { tilt: v.tilt, azimuth: v.azimuth }])));
	const reduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
	const calm = () => reduced.matches;
	const colorOf = (ref, tint) => (typeof ref === 'string' ? (ref === 'tint' ? tint : P[ref]) : blend(colorOf(ref.mix[0], tint), colorOf(ref.mix[1], tint), ref.mix[2]));
	/* What a face shows, drawn once: the ground, then the lines, the block standing where the print says and centered on the face's height, a line too
	 * wide drawn smaller. Sizes are the layer's print settings; the type is the page's. */
	const printed = (print, face, tint, font) => {
		const R = LY.print, density = face.density ?? R.pixelsPerUnit, w = face.size[0] * density, h = face.size[1] * density, k = Math.min(1, R.maxPixels / Math.max(w, h));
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
			if (RUNNING) this.layRun();
			const opening = this.pointsOf(SC.camera.frame, this.state);
			// A run's members and piles are in the opening shot, so Fit frames the whole declared world.
			if (RUNNING) for (const q of this.runExtent()) opening.push(q);
			this.frame(opening, middleOf(opening));
			this.ready = true; this.live = true;
			this.resize();
			this.setCamera(this.fitView(this.opens));
			gestures(this, host, () => { this.stop(); this.following = false; this.followId = null; hooks.onManual(); }, (x, y) => this.pickAt(x, y));
		}
		onResize() { this.measureRoom(); if (this.following) this.aim(true); }
		/* The room the panels over the canvas leave the camera: the layer's room at the top, the bottom and the sides, and, while a run's card is open
		 * beside what it frames (a member or an item found or followed), the room to the card's right. (The Learning Studio's scenes, an infographic's
		 * Spatial view, carry no readout.) */
		measureRoom() {
			const C = LY.layout.clear, beside = this.selected && this.selected[0] === '@' && this.hooks.beside ? this.hooks.beside() : 0;
			const x0 = beside > 0 && beside < this.width / 2 ? beside + C.side : C.side;
			this.room = { x0, x1: Math.max(x0 + 1, this.width - C.side), y0: C.top, y1: Math.max(C.top + 1, this.height - C.bottom) };
		}
		/* The camera of a view framing the opening things. */
		fitView(view) { const K = VIEWS[view]; return this.fit(K.tilt, K.azimuth); }
		/* The scene at a moment of play, on the path the choices made take. */
		at(p) { this.p = clamp(p, 0, this.path.seconds); this.state = this.path.at(this.path.authored(this.p)); this.runNow = null; this.settled = false; this.request(); }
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
			if (RUNNING) this.paintRun();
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
		 * the one followed, up to the budget; each over its thing at its type's label height, hidden off the canvas. Labels never cross: in turn, the one
		 * picked, the one followed, then the frame's in its order, a label whose box would cross one already placed stays hidden, so the names over the
		 * scene stay legible however far the camera stands. */
		afterPaint() {
			const cache = new Map(), B = LY.labels.budget, focus = this.state.focus, frame = focus ? focus.frame : SC.camera.frame;
			let shown = null;
			if (this.labels.size > B) {
				shown = new Set([this.selected, this.followId].filter(Boolean));
				for (const id of frame) { if (shown.size >= B) break; if (this.labels.has(id)) shown.add(id); }
			}
			// Each label's size, measured once it can be (a figure out of sight measures nothing), shown for the measure and put back as it was.
			if (!this.labelSizes || this.labelsUnmeasured) {
				this.labelSizes = new Map(); this.labelsUnmeasured = false;
				for (const [id, el] of this.labels) {
					const was = el.hidden; el.hidden = false;
					const w = el.offsetWidth, h = el.offsetHeight;
					el.hidden = was;
					if (!w || !h) this.labelsUnmeasured = true;
					this.labelSizes.set(id, [w, h]);
				}
			}
			const rank = (id) => (id === this.selected ? 0 : id === this.followId ? 1 : frame.includes(id) ? 2 + frame.indexOf(id) : 2 + frame.length);
			const placed = [];
			for (const id of [...this.labels.keys()].sort((a, b) => rank(a) - rank(b))) {
				const el = this.labels.get(id), t = this.things.get(id);
				const p = shown && !shown.has(id) ? null : this.project(xform(this.worldOf(id, this.state, cache), [0, TY[t.object].labelHeight, 0]));
				let off = !p || p.x < 0 || p.y < 0 || p.x > this.width || p.y > this.height;
				if (!off) {
					const [w, h] = this.labelSizes.get(id), r = [p.x - w / 2, p.y - h, p.x + w / 2, p.y];
					if (placed.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) off = true; else placed.push(r);
				}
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
			// A run's member or token followed is framed where it stands now; the opening frame holds everything the run stands.
			const followed = this.followId && this.followId[0] === '@' ? this.runPoints(this.followId) : null;
			const pts = followed && followed.length ? followed : this.pointsOf(followed ? SC.camera.frame : ids, this.state);
			if (RUNNING && (!this.followId || (followed && !followed.length)) && !f) for (const q of this.runExtent()) pts.push(q);
			const c = this.fitOn(pts, K.tilt, az + 360 * Math.round((this.cam.az - az) / 360));
			if (f && f.zoom !== 1) c.dist /= f.zoom;
			this.inRoom(c);
			return { c, key: (this.followId ? 'follow:' + this.followId : f ? f.key : 'opening') + '|' + (this.chosen || ''), glide: f ? f.glide : LY.direction.glide };
		}
		/* A camera framed clear of the panels over the canvas: the frame shrinks into the room they leave, and its middle moves to that room's middle. */
		inRoom(c) {
			const A = this.room || { x0: 0, x1: this.width, y0: 0, y1: this.height }, s = Math.min(1, (A.x1 - A.x0) / this.width, (A.y1 - A.y0) / this.height);
			if (s < 1) { c.dist /= s; c.px = (A.x0 + A.x1) / 2 - this.width / 2 + s * c.px; c.py = (A.y0 + A.y1) / 2 - this.height / 2 + s * c.py; }
			return c;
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
		pickAt(x, y) { this.hooks.onPick(this.pick(this.candidates(), x, y)); }
		/* Everything that can be picked, one at a time: every thing (never the ground) at the middle of its box, then every occurrence of the run, however
		 * many there are, never gathered into one list (234,872 waiting receipts are as many candidates). */
		* candidates() {
			const cache = new Map();
			for (const t of SC.things) if (!t.ground) { const b = this.boxes.get(t.object); yield { id: t.id, at: xform(this.worldOf(t.id, this.state, cache), middleOf([b.lo, b.hi])) }; }
			if (RUNNING) yield* this.runCandidates();
		}
		/* The nearest candidate from the one picked, or from the middle of the canvas, in a direction on the screen (a unit vector): those a quarter turn
		 * either way of it, the nearest first, else the nearest of those ahead of it; every candidate looked at once, none gathered. */
		nearest(dir) {
			if (!this.vp) return null;
			let from = null;
			if (this.selected) for (const c of this.candidates()) if (c.id === this.selected) { from = this.project(c.at); break; }
			const o = from || { x: this.width / 2, y: this.height / 2 };
			let best = null, ahead = null;
			for (const c of this.candidates()) {
				if (c.id === this.selected) continue;
				const p = this.project(c.at);
				if (!p) continue;
				const dx = p.x - o.x, dy = p.y - o.y, along = dx * dir[0] + dy * dir[1], aside = Math.abs(dx * dir[1] - dy * dir[0]), away = Math.hypot(dx, dy);
				if (from && along <= 0) continue;
				if (!from || along >= aside) { if (!best || away < best.away) best = { id: c.id, away }; } else if (!ahead || away < ahead.away) ahead = { id: c.id, away };
			}
			return (best || ahead || {}).id || null;
		}
		/* A thing picked plays the action every type declares for a pick. */
		play(id) { this.selected = id; this.picked = id ? { id, action: LY.pick.action, t0: performance.now() } : null; this.request(); }
		busy() { return !!this.picked || (this.following && !this.settled); }

		/* ---------------------------------------------------------------- a run of a model, stood in the scene (scene.model) */
		/* The moment of the run a moment of play stands at. */
		runTime() { return RUNNING.from + this.p * RUNNING.pace; }
		/* What stands where at this moment of the run, read once a moment: every pile with its items and every token of them, what every member holds, the
		 * status reads asked about now and every attempt standing now. */
		runState() {
			if (!this.runNow) {
				const t = this.runTime(), A = RUNNING.M.at(RUNNING.run, t, { items: true });
				this.runNow = { t, A, tokens: this.tokensOf(A), held: this.heldOf(t), reads: this.readsAt(t), attempts: this.attemptsAt(t) };
			}
			return this.runNow;
		}
		/* Where every member of every population stands, laid out once and the same however many there are: in rows of its columns, in blocks of a group's
		 * size (the blocks in rows of the group's columns) when it has a group, every unit a stage ever stands at the member of the population it stands per
		 * (a region's own); a member's place depends only on its number, so a population that grows adds members and moves none. Where every pile stands
		 * (at its point, or at each member of the population it stands per); and, for each flow, every item's first entry into its stage, in time order. */
		layRun() {
			const { R, run } = RUNNING, pops = new Map();
			this.pops = pops;
			// The m-th member's place: from base, rows of cols (dx, dz apart), in blocks of a group's size when there is a group, the blocks filling
			// square shells (the s-th shell adds a column, then a row, of blocks), so the whole stays square as it grows and no block ever moves; away from
			// base to its right (start) or left (end), or the first block centred on it, along x, and on from it along z.
			const place = (m, base, G, cols, dx, dz, align) => {
				const g = G ? Math.floor(m / G.size) : 0, j = G ? m % G.size : m, gap = G ? G.gap : [0, 0];
				const s = Math.floor(Math.sqrt(g)), k = g - s * s, gx = k <= s ? s : 2 * s - k, gz = k <= s ? k : s;
				const bw = (G ? Math.min(G.size, cols) : cols) * dx, bd = G ? Math.ceil(G.size / cols) * dz : 0;
				const across = gx * (bw + gap[0]) + ((j % cols) + 0.5) * dx;
				const x = align === 'end' ? base[0] - across : align === 'start' ? base[0] + across : base[0] - bw / 2 + across;
				return [x, base[1], base[2] + gz * (bd + gap[1]) + (Math.floor(j / cols) + 0.5) * dz];
			};
			for (const p of SC.populations || []) {
				const [dx, dz] = p.spacing, slots = [], holder = p.per ? pops.get(p.per) : null, G = p.group;
				if (p.count.population) {
					const n = R.populations[p.count.population].count;
					for (let m = 0; m < n; m++) slots.push({ m, k: 0, at: place(m, p.at, G, p.columns, dx, dz, p.align) });
				} else {
					const g = run.stages.findIndex((x) => x.id === p.count.units), byK = new Map();
					for (const u of run.units) if (u.g === g) { if (!byK.has(u.k)) byK.set(u.k, []); byK.get(u.k).push(u); }
					for (const [k, list] of byK) {
						const base = holder && holder.slots[k] ? add(holder.slots[k].at, p.at) : p.at;
						list.sort((a, b) => a.n - b.n).forEach((u) => slots.push({ m: u.n, k, at: place(u.n, base, null, p.columns, dx, dz, p.align), unit: u }));
					}
				}
				const H = p.holds, hs = (p.scale || 1) * (H ? H.scale || 1 : 1);
				pops.set(p.id, { p, slots, parts: this.runParts(p.object, p.scale, p.facing, p.marker), box: this.runBox(p.object, p.scale),
					...(H ? { held: { q: H, parts: this.runParts(H.object, hs), box: this.runBox(H.object, hs), ...(H.open ? { openParts: this.runParts(H.object, H.open.scale), openBox: this.runBox(H.object, H.open.scale) } : {}) } } : {}) });
			}
			this.piles = (SC.piles || []).map((q) => {
				const holder = q.per ? pops.get(q.per) : null;
				return { q, bases: holder ? holder.slots.map((s) => ({ k: s.m, at: add(s.at, q.at) })) : [{ k: -1, at: q.at }], parts: this.runParts(q.object, q.scale), box: this.runBox(q.object, q.scale) };
			});
			this.runFlows = (SC.flows || []).map((f) => {
				const g = run.stageIndex.get(f.stage);
				if (g === undefined) return null;
				const seen = new Uint8Array(run.N), times = [], items = [];
				for (let j = 0; j < run.log.t.length; j++) { const i = run.log.i[j]; if (run.log.g[j] === g && !seen[i]) { seen[i] = 1; times.push(run.log.t[j]); items.push(i); } }
				return { f, times, items };
			}).filter(Boolean);
			// Each member's items, in the order they came, for its card; the first record each item carries, read when it is asked for; the population items come from.
			this.byMember = new Map();
			for (let i = 0; i < run.N; i++) { const m = run.items.member[i]; if (!this.byMember.has(m)) this.byMember.set(m, []); this.byMember.get(m).push(i); }
			this.recFrom = new Float64Array(run.N).fill(NaN);
			this.source = [...pops.values()].find((x) => x.p.count.population === R.arrivals.from) || null;
			this.opened = -1;
			const thingAt = (id) => xform(this.worldOf(id, this.state, new Map()), [0, 0, 0]);
			// Status reads: each asked from its item's member, answered at a thing, piled there for a window.
			const Q = SC.polls;
			this.polls = Q && R.arrivals.polls.count > 0 && pops.get(Q.from.population) ? { q: Q, by: pops.get(Q.from.population), to: thingAt(Q.to.thing), base: add(thingAt(Q.to.thing), Q.pile.at),
				parts: this.runParts(Q.pile.object, Q.pile.scale), box: this.runBox(Q.pile.object, Q.pile.scale), tone: Q.tone ? this.runTone(Q.tone) : P[SP.dot.color] } : null;
			// Attempts: leaving from a thing, standing in the lane of the member they went to, the expired ones in a thing's tray.
			const T = SC.attempts, call = T ? run.stages.find((x) => x.id === T.stage) : null;
			this.atts = T && call && pops.get(T.lane.per) ? { q: T, from: thingAt(T.from.thing), lane: pops.get(T.lane.per), tray: add(thingAt(T.expired.thing), T.expired.at), deadline: call.deadline,
				parts: this.runParts(T.lane.object, T.lane.scale), box: this.runBox(T.lane.object, T.lane.scale), tones: { first: this.runTone(T.tones.first), retry: this.runTone(T.tones.retry), expired: this.runTone(T.tones.expired) } } : null;
			// A dot: the scene's own, drawn by the instanced painter.
			const r = SP.dot.radius;
			this.dotParts = [{ mesh: this.mesh('sphere', 0), m: model([0, 0, 0], [r, r, r]), color: null, glow: LY.dots.glow }];
		}
		/* A type's parts, every joint's at home, at a population's size and turn, each with its color (none for a part painted tint, which takes a member's
		 * tone), and the marker every member wears in its tone. */
		runParts(objectId, size, facing, marker) {
			const type = TY[objectId], s = size || 1, Pm = model([0, 0, 0], [s, s, s], [0, (facing || 0) * RAD, 0]);
			const one = (q, jm) => ({ mesh: this.mesh(q.mesh, meshParameter(q)), m: mul(Pm, jm ? mul(jm, model(q.at, q.size, q.rotate)) : model(q.at, q.size, q.rotate)), color: q.color === 'tint' ? null : colorOf(q.color, P[SP.tints[0]]), glow: q.glow || 0 });
			const parts = expand(type.parts).map((q) => one(q));
			for (const j of type.rig.joints) { const jm = this.chainOf(type.rig, null, j.id); for (const q of expand(j.parts)) parts.push(one(q, jm)); }
			if (marker) parts.push({ mesh: this.mesh(marker.mesh, 0), m: mul(Pm, model(marker.at, marker.size)), color: null, glow: marker.glow || 0 });
			return parts;
		}
		/* A type's box at a population's size, from where a member stands. */
		runBox(objectId, size) { const b = this.boxes.get(objectId), s = size || 1; return { lo: scale(b.lo, s), hi: scale(b.hi, s) }; }
		/* The corners of an occurrence's box where it stands now, and of the ground round it the world's around frames it in, so it is seen among its
		 * neighbors; none when it stands nowhere now (a record not yet recorded, a read long answered). */
		runPoints(id) {
			const at = this.runAt(id);
			if (!at || !at.at) return [];
			const m = add(at.at, middleOf([at.box.lo, at.box.hi])), r = SC.model.around;
			return [...cornersOf(at.box).map((c) => add(at.at, c)), add(m, [-r, 0, -r]), add(m, [r, 0, r])];
		}
		/* Where an occurrence stands now, with its box, or null. */
		runAt(id) {
			const S = this.runState(), [kind, a, b] = id.split(':');
			if (kind === '@pop') { const pop = this.pops.get(a), s = pop && pop.slots[Number(b)]; return s && (!s.unit || this.runUnitState(s.unit, S.t) !== 'gone') ? { at: s.at, box: pop.box } : null; }
			if (kind === '@item') { const k = S.tokens.find((x) => x.i === Number(a)); return k ? { at: k.at, box: k.box } : null; }
			if (kind === '@rec') { const w = this.recordAt(Number(a), Number(b), S.t); return w.at ? { at: w.at, box: w.box } : null; }
			if (kind === '@read') { const w = this.readWhere(Number(a), Number(b)); return w ? { at: w.at, box: w.box } : null; }
			if (kind === '@att') { const w = this.attemptWhere(Number(a)); return w ? { at: w.at, box: w.box } : null; }
			return null;
		}
		/* The corners of everything the run stands, for the opening shot and Fit: every member, and every pile's place. */
		runExtent() {
			const pts = [];
			for (const pop of this.pops.values()) for (const s of pop.slots) pts.push(add(s.at, pop.box.lo), add(s.at, pop.box.hi));
			for (const pile of this.piles) for (const b of pile.bases) pts.push(b.at);
			if (this.polls) pts.push(this.polls.base);
			if (this.atts) pts.push(this.atts.tray);
			return pts;
		}
		/* A palette name's color, else the first tint. */
		runTone(name) { return P[name] || P[SP.tints[0]]; }
		/* A unit's state at a moment, as its log says (gone before it was made). */
		runUnitState(u, t) { let s = 'gone'; for (const [w, x] of u.log) { if (w <= t) s = x; else break; } return s; }
		/* The n-th token of a grid at a base: rows of columns and rows a layer, layer on layer, centred on the base. */
		gridAt(base, n, columns, rows, spacing, s) {
			const layer = columns * rows, w = n % layer, k = s || 1;
			return [base[0] + ((w % columns) - (columns - 1) / 2) * spacing[0] * k, base[1] + Math.floor(n / layer) * spacing[1] * k, base[2] + (Math.floor(w / columns) - (rows - 1) / 2) * spacing[2] * k];
		}
		/* Every token of every pile at a moment: each item there, by its index, where it stands (rows of the pile's columns and rows a layer, layer on
		 * layer, the items of each state in turn in the order they came) and in its state's tone. */
		tokensOf(A) {
			const { R } = RUNNING, out = [];
			for (const pile of this.piles) {
				const q = pile.q;
				for (const b of pile.bases) {
					let n = 0;
					for (const state of q.states) {
						const tone = this.runTone(R.states[state].tone);
						for (const x of A.piles) {
							if (x.state !== state || (q.stage && x.stage !== q.stage) || (b.k >= 0 && x.instance !== b.k)) continue;
							for (const i of x.items) {
								out.push({ i, pile, base: b, state, tone, box: pile.box, at: this.gridAt(b.at, n, q.columns, q.rows, q.spacing) });
								n++;
							}
						}
					}
				}
			}
			return out;
		}
		/* What each member of a population that holds records has recorded and no item has carried yet, at a moment: for each such population, each
		 * member's count, the index of the first of them among its records, and since when (a store's transactions since its last batch). */
		heldOf(t) {
			const { M, run } = RUNNING, out = [];
			for (const pop of this.pops.values()) {
				if (!pop.held || !pop.p.count.population) continue;
				const n = pop.slots.length, counts = new Int32Array(n), from = new Float64Array(n), since = new Float64Array(n);
				let total = 0;
				pop.slots.forEach((s, x) => { const h = M.pending(run, s.m, t); counts[x] = h.count; from[x] = h.from; since[x] = h.since; total += h.count; });
				out.push({ pop, counts, from, since, total });
			}
			return out;
		}
		/* Where the c-th held token of a member stands: on the member, in its own units (rows of the hold's columns and rows a layer, layer on layer). */
		heldAt(pop, slot, c) {
			const H = pop.held.q, s = pop.p.scale || 1, layer = H.columns * H.rows, w = c % layer, [sx, sy, sz] = H.spacing;
			return add(pop.slots[slot].at, scale([H.at[0] + ((w % H.columns) - (H.columns - 1) / 2) * sx, H.at[1] + Math.floor(c / layer) * sy, H.at[2] + (Math.floor(w / H.columns) - (H.rows - 1) / 2) * sz], s));
		}
		/* The records an item carries: its member, the index of the first among the member's (from the run's start) and how many. */
		recordsOf(i) {
			const { M, run } = RUNNING, m = run.items.member[i];
			if (Number.isNaN(this.recFrom[i])) this.recFrom[i] = M.pending(run, m, run.items.arrive[i] - 1e-6).from;
			return { m, from: this.recFrom[i], count: run.items.carried[i] };
		}
		/* Where the n-th record an item carries stands: among its records laid out over its token when its card shows them, else in its token. */
		carriedAt(i, n) {
			const k = this.runState().tokens.find((x) => x.i === i);
			if (!k) return {};
			const O = this.source && this.source.held && this.source.held.q.open;
			if (this.opened === i && O) return { at: this.gridAt(add(k.at, O.at), n, O.columns, O.rows, O.spacing), box: this.source.held.openBox };
			return { at: k.at, box: k.box };
		}
		/* Where one of a member's records is at a moment, by its own identity: not yet recorded; waiting at its member, among what it holds; or carried by
		 * the item that took it. */
		recordAt(m, g, t) {
			const { M, run } = RUNNING, rec = M.recordOf(run, m, g);
			if (rec.at > t) return { rec, where: 'notYet' };
			const h = this.source ? this.runState().held.find((y) => y.pop === this.source) : null;
			if (h && g >= h.from[m] && g < h.from[m] + h.counts[m]) return { rec, where: 'held', at: this.heldAt(this.source, m, g - h.from[m]), box: this.source.held.box };
			for (let x = run.memberFrom[m]; x < run.memberFrom[m + 1]; x++) {
				const i = run.memberOrder[x];
				if (run.items.arrive[i] > t) break;
				const c = this.recordsOf(i);
				if (g >= c.from && g < c.from + c.count) return { rec, where: 'carried', item: i, ...this.carriedAt(i, g - c.from) };
			}
			return { rec, where: 'held' };
		}
		/* The status reads asked about now: each read's item, its place among them and when it was asked (evenly over its item's reading time, as the model
		 * says: SFXModel.item's polls), those on their way (asked within the seconds of play ahead) and those answered in the window behind, oldest first. */
		readsAt(t) {
			if (!this.polls) return { going: [], piled: [] };
			const { R, run } = RUNNING, Q = R.arrivals.polls, every = Q.over / Q.count, span = this.polls.q.seconds * RUNNING.pace, window = this.polls.q.pile.window, A = run.items.arrive;
			const going = [], piled = [];
			let lo = 0, hi = run.N;
			const from = t - window - Q.over;
			while (lo < hi) { const mid = (lo + hi) >> 1; if (A[mid] < from) lo = mid + 1; else hi = mid; }
			for (let i = lo; i < run.N && A[i] <= t + span; i++) {
				const first = A[i] + every / 2, r0 = Math.max(0, Math.ceil((t - window - first) / every)), r1 = Math.min(Q.count - 1, Math.floor((t + span - first) / every));
				for (let r = r0; r <= r1; r++) { const tau = first + r * every; if (tau > t) going.push({ i, r, tau }); else if (tau > t - window) piled.push({ i, r, tau }); }
			}
			piled.sort((x, y) => x.tau - y.tau);
			return { going, piled };
		}
		/* When a read was asked. */
		readTime(i, r) { const Q = RUNNING.R.arrivals.polls, every = Q.over / Q.count; return RUNNING.run.items.arrive[i] + every / 2 + r * every; }
		/* Where a read stands now: a dot on its way from its item's member, a token among the answered at the thing, or nowhere. */
		readWhere(i, r) {
			if (!this.polls) return null;
			const { going, piled } = this.runState().reads, P = this.polls, n = piled.findIndex((o) => o.i === i && o.r === r);
			if (n >= 0) return { at: this.gridAt(P.base, n, P.q.pile.columns, P.q.pile.rows, P.q.pile.spacing), box: P.box };
			const o = going.find((x) => x.i === i && x.r === r);
			return o ? { at: this.readDot(o), box: { lo: [-0.1, -0.1, -0.1], hi: [0.1, 0.1, 0.1] } } : null;
		}
		/* A read's dot on its way: from its item's member to the thing, a share of the way by how soon it is asked. */
		readDot(o) {
			const P = this.polls, span = P.q.seconds * RUNNING.pace, s = P.by.slots[RUNNING.run.items.member[o.i]], a = s ? s.at : P.to, u = 1 - (o.tau - this.runState().t) / span;
			return this.arc(a, P.to, u);
		}
		/* A point a share of the way along an arc from one point to another, lifted by its length. */
		arc(a, z, u) {
			const lift = Math.sin(u * Math.PI) * Math.min(SP.edges.liftMax, Math.hypot(z[0] - a[0], z[2] - a[2]) * SP.edges.lift), r = SP.dot.radius;
			return [a[0] + (z[0] - a[0]) * u, a[1] + (z[1] - a[1]) * u + lift + r, a[2] + (z[2] - a[2]) * u];
		}
		/* The attempts standing now: those awaiting their reply, each in its member's lane in the order they started; those that passed their deadline in the
		 * window behind, in the tray, oldest first; and the dots of those starting within the seconds of play ahead and of the replies just given. */
		attemptsAt(t) {
			if (!this.atts) return { lane: new Map(), expired: [], going: [], back: [] };
			const X = RUNNING.run.attempts, span = this.atts.q.seconds * RUNNING.pace, window = this.atts.q.expired.window, lane = new Map(), expired = [], going = [], back = [];
			for (let a = 0; a < X.item.length; a++) {
				const s = X.start[a], e = X.end[a], out = X.out[a];
				if (s > t + span) break;
				if (s > t) { going.push(a); continue; }
				if (!(out !== 0 && e <= t)) { const k = X.k[a]; if (!lane.has(k)) lane.set(k, []); lane.get(k).push(a); continue; }
				if (out === 2 && e > t - window) expired.push(a);
				if (out === 1 && e > t - span) back.push(a);
			}
			expired.sort((x, y) => X.end[x] - X.end[y]);
			return { lane, expired, going, back };
		}
		/* Where an attempt stands now: in its member's lane while it awaits the reply, in the tray once past its deadline (for the window), or a dot on its way
		 * there or back. */
		attemptWhere(a) {
			if (!this.atts) return null;
			const A = this.atts, S = this.runState(), X = RUNNING.run.attempts, k = X.k[a], L = A.q.lane, E = A.q.expired, span = A.q.seconds * RUNNING.pace;
			const list = S.attempts.lane.get(k) || [], n = list.indexOf(a), holder = A.lane.slots[k];
			if (n >= 0 && holder) return { at: this.gridAt(add(holder.at, L.at), n, L.columns, L.rows, L.spacing), box: A.box };
			const x = S.attempts.expired.indexOf(a);
			if (x >= 0) return { at: this.gridAt(A.tray, x, E.columns, E.rows, E.spacing), box: A.box };
			const dot = { lo: [-0.1, -0.1, -0.1], hi: [0.1, 0.1, 0.1] };
			if (S.attempts.going.includes(a) && holder) return { at: this.arc(A.from, holder.at, 1 - (X.start[a] - S.t) / span), box: dot };
			if (S.attempts.back.includes(a) && holder) return { at: this.arc(holder.at, A.from, (S.t - X.end[a]) / span), box: dot };
			return null;
		}
		/* Every member drawn in the tone of what it is now, every token, every record held and laid out, every read and attempt, every dot; the occurrence
		 * picked lit in the focus color and ringed at its foot. */
		paintRun() {
			const { R, run } = RUNNING, S = this.runState(), { t, A, tokens } = S, src = R.arrivals.from, lit = this.selected && this.selected[0] === '@' ? this.selected : null;
			const parts = lit ? lit.split(':') : [], focus = this.runLit();
			// A record picked once an item has taken it: its item is lit with it, so the person sees where the sale went.
			const litRec = parts[0] === '@rec' ? this.recordAt(Number(parts[1]), Number(parts[2]), t) : null;
			const litItem = parts[0] === '@item' ? Number(parts[1]) : litRec && litRec.where === 'carried' && this.opened !== litRec.item ? litRec.item : -1;
			for (const pop of this.pops.values()) {
				const p = pop.p, list = [];
				pop.slots.forEach((s, x) => {
					let tone;
					if (p.count.units) { const st = this.runUnitState(s.unit, t); if (st === 'gone') return; tone = this.runTone((p.tones || {})[st]); }
					else if (p.count.population === src) { const ms = A.members[src]; tone = ms[s.m] >= 0 ? this.runTone(R.states[run.stateIds[ms[s.m]]].tone) : this.runTone(); }
					else tone = this.runTone();
					list.push(s.at, lit === '@pop:' + p.id + ':' + x ? focus : tone);
				});
				this.runDraw(pop.parts, list);
			}
			const byPile = new Map();
			for (const k of tokens) { if (!byPile.has(k.pile)) byPile.set(k.pile, []); byPile.get(k.pile).push(k.at, k.i === litItem ? focus : k.tone); }
			for (const [pile, list] of byPile) this.runDraw(pile.parts, list);
			// What every member holds, a token each, shaded as a checkerboard in three dimensions (every token unlike each neighbour beside, behind and above
			// it), so thousands read as separate records and never as one block; written into one buffer however many.
			for (const h of S.held) {
				const pop = h.pop, H = pop.held.q, ms = A.members[src], s0 = pop.p.scale || 1, layer = H.columns * H.rows, [sx, sy, sz] = H.spacing, shade = 1 - (H.shade || 0);
				if (!pop.held.buf || pop.held.buf.length < h.total * 6) pop.held.buf = new Float32Array(Math.max(h.total * 6, 1024));
				const buf = pop.held.buf, mine = litRec && litRec.where === 'held' && pop === this.source ? Number(parts[1]) : -1;
				let j = 0;
				pop.slots.forEach((s, x) => {
					const tone = H.tone ? this.runTone(H.tone) : ms && ms[s.m] >= 0 ? this.runTone(R.states[run.stateIds[ms[s.m]]].tone) : this.runTone(), mark = mine === s.m ? Number(parts[2]) - h.from[x] : -1;
					for (let c = 0; c < h.counts[x]; c++, j += 6) {
						const w = c % layer, L = Math.floor(c / layer), k = c === mark ? focus : tone, d = ((w % H.columns) + Math.floor(w / H.columns) + L) % 2 ? shade : 1;
						buf[j] = s.at[0] + (H.at[0] + ((w % H.columns) - (H.columns - 1) / 2) * sx) * s0;
						buf[j + 1] = s.at[1] + (H.at[1] + L * sy) * s0;
						buf[j + 2] = s.at[2] + (H.at[2] + (Math.floor(w / H.columns) - (H.rows - 1) / 2) * sz) * s0;
						buf[j + 3] = k[0] * d; buf[j + 4] = k[1] * d; buf[j + 5] = k[2] * d;
					}
				});
				this.runDrawData(pop.held.parts, buf, h.total);
			}
			// The records the opened item carries, laid out over its token, each the record it was at its member, shaded as the member's are.
			if (this.opened >= 0 && this.source && this.source.held && this.source.held.openParts) {
				const c = this.recordsOf(this.opened), k = tokens.find((x) => x.i === this.opened), O = this.source.held.q.open, list = [], per = O.columns * O.rows;
				const dim = k ? scale(k.tone, 1 - (this.source.held.q.shade || 0)) : null;
				if (k) for (let n = 0; n < c.count; n++) { const w = n % per, odd = ((w % O.columns) + Math.floor(w / O.columns) + Math.floor(n / per)) % 2; list.push(this.gridAt(add(k.at, O.at), n, O.columns, O.rows, O.spacing), litRec && litRec.where === 'carried' && Number(parts[2]) === c.from + n ? focus : odd ? dim : k.tone); }
				this.runDraw(this.source.held.openParts, list);
			}
			// Every status read: a dot on its way, then a token at the thing that answered it.
			if (this.polls) {
				const P = this.polls, Q = P.q.pile, pips = [], dots = [];
				S.reads.piled.forEach((o, n) => pips.push(this.gridAt(P.base, n, Q.columns, Q.rows, Q.spacing), lit === '@read:' + o.i + ':' + o.r ? focus : P.tone));
				for (const o of S.reads.going) dots.push(this.readDot(o), lit === '@read:' + o.i + ':' + o.r ? focus : P.tone);
				this.runDraw(P.parts, pips);
				this.runDraw(this.dotParts, dots);
			}
			// Every attempt: a dot to its member, a token in that member's lane while it awaits the reply (a first attempt or a retry), a dot back with the reply,
			// and a token in the tray once past its deadline.
			if (this.atts) {
				const T = this.atts, X = run.attempts, L = T.q.lane, E = T.q.expired, span = T.q.seconds * RUNNING.pace, chips = [], dots = [];
				const toneOf = (a) => (lit === '@att:' + a ? focus : X.no[a] > 1 ? T.tones.retry : T.tones.first);
				for (const [k, list] of S.attempts.lane) { const holder = T.lane.slots[k]; if (holder) list.forEach((a, n) => chips.push(this.gridAt(add(holder.at, L.at), n, L.columns, L.rows, L.spacing), toneOf(a))); }
				S.attempts.expired.forEach((a, n) => chips.push(this.gridAt(T.tray, n, E.columns, E.rows, E.spacing), lit === '@att:' + a ? focus : T.tones.expired));
				for (const a of S.attempts.going) { const holder = T.lane.slots[X.k[a]]; if (holder) dots.push(this.arc(T.from, holder.at, 1 - (X.start[a] - t) / span), toneOf(a)); }
				for (const a of S.attempts.back) { const holder = T.lane.slots[X.k[a]]; if (holder) dots.push(this.arc(holder.at, T.from, (t - X.end[a]) / span), toneOf(a)); }
				this.runDraw(T.parts, chips);
				this.runDraw(this.dotParts, dots);
			}
			// A dot for every item entering a flow's stage.
			const flowDots = [];
			for (const fl of this.runFlows) {
				const span = fl.f.seconds * RUNNING.pace, tone = fl.f.tone ? this.runTone(fl.f.tone) : P[SP.dot.color];
				let lo = 0, hi = fl.times.length;
				while (lo < hi) { const mid = (lo + hi) >> 1; if (fl.times[mid] < t) lo = mid + 1; else hi = mid; }
				for (let j = lo; j < fl.times.length && fl.times[j] < t + span; j++) {
					const i = fl.items[j], a = this.runEnd(fl.f.from, i), z = this.runEnd(fl.f.to, i);
					if (a && z) flowDots.push(this.arc(a, z, 1 - (fl.times[j] - t) / span), i === litItem ? focus : tone);
				}
			}
			this.runDraw(this.dotParts, flowDots);
			// The occurrence picked, ringed at its foot in the focus color as well, so it is found at once among hundreds of its kind.
			const picked = lit ? this.runAt(lit) : null;
			if (picked && picked.at) {
				const { at, box } = picked, ring = Math.max(0.12, 0.6 * Math.hypot(box.hi[0] - box.lo[0], box.hi[2] - box.lo[2]));
				this.draw('ring', model([at[0] + (box.lo[0] + box.hi[0]) / 2, at[1] + Math.max(0.02, box.lo[1]), at[2] + (box.lo[2] + box.hi[2]) / 2], [ring, ring, ring]), focus, LY.dots.glow);
			}
		}
		/* A picked member's or token's tone: the focus color, as a marked edge is drawn, so it stands out among the others of its kind. */
		runLit() { return P[SP.edges.focus.color]; }
		/* Where a flow's dot starts or ends for an item: a thing's foot, or the item's own member of a population. */
		runEnd(where, i) {
			if (where.thing) return this.things.has(where.thing) ? xform(this.worldOf(where.thing, this.state, new Map()), [0, 0, 0]) : null;
			const pop = this.pops.get(where.population);
			if (!pop || !pop.p.count.population) return null;
			const { R, run } = RUNNING, src = run.items.member[i], m = pop.p.count.population === R.arrivals.from ? src : run.memberOf(pop.p.count.population, src);
			return pop.slots[m] ? pop.slots[m].at : null;
		}
		/* The instanced painter: one draw a part for every member at once, each member its own place and tone (WebGL's instanced arrays); without them,
		 * a draw a part a member on the engine's own painter. Either way every member is drawn, each its own. */
		runProgram() {
			if (this.runGL !== undefined) return this.runGL;
			const gl = this.gl, ext = !this.soft && gl ? gl.getExtension('ANGLE_instanced_arrays') : null;
			if (!ext) { this.runGL = null; return null; }
			const compile = (kind, source) => { const s = gl.createShader(kind); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
			const prog = gl.createProgram();
			gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS_RUN)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS_RUN));
			['aPosition', 'aNormal', 'aOffset', 'aTone'].forEach((name, i) => gl.bindAttribLocation(prog, i, name));
			gl.linkProgram(prog);
			if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
			const loc = {};
			for (const n of ['uVP', 'uPart', 'uColor', 'uTinted', 'uEmission', 'uEye', 'uLight', 'uRim', 'uShade']) loc[n] = gl.getUniformLocation(prog, n);
			this.runGL = { prog, ext, loc, buffer: gl.createBuffer() };
			return this.runGL;
		}
		/* Members (a place and a tone each, in a flat list) drawn as one type. */
		runDraw(parts, list) {
			const n = list.length / 2;
			if (!n) return;
			const data = new Float32Array(n * 6);
			for (let i = 0, j = 0; i < list.length; i += 2, j += 6) { data.set(list[i], j); data.set(list[i + 1], j + 3); }
			this.runDrawData(parts, data, n);
		}
		/* n members (a place and a tone each, six numbers a member in a buffer) drawn as one type: one instanced draw a part, else member by member. */
		runDrawData(parts, buffer, n) {
			if (!n) return;
			const G = this.runProgram();
			if (!G) { for (let j = 0; j < n * 6; j += 6) { const T = model([buffer[j], buffer[j + 1], buffer[j + 2]], [1, 1, 1], [0, 0, 0]), tone = [buffer[j + 3], buffer[j + 4], buffer[j + 5]]; for (const q of parts) this.draw(q.mesh, mul(T, q.m), q.color || tone, q.glow); } return; }
			const gl = this.gl, ext = G.ext, data = buffer.length === n * 6 ? buffer : buffer.subarray(0, n * 6), L0 = this.lighting;
			gl.useProgram(G.prog);
			gl.uniformMatrix4fv(G.loc.uVP, false, this.vp); gl.uniform3fv(G.loc.uEye, this.eye); gl.uniform3fv(G.loc.uLight, this.light);
			gl.uniform3fv(G.loc.uRim, P[L0.rim.color]); gl.uniform3fv(G.loc.uShade, [L0.ambient, L0.diffuse, L0.rim.power]);
			gl.bindBuffer(gl.ARRAY_BUFFER, G.buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
			gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 24, 0); ext.vertexAttribDivisorANGLE(2, 1);
			gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 24, 12); ext.vertexAttribDivisorANGLE(3, 1);
			gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
			for (const q of parts) {
				const b = this.meshes.get(q.mesh);
				gl.uniformMatrix4fv(G.loc.uPart, false, q.m); gl.uniform3fv(G.loc.uColor, q.color || [1, 1, 1]); gl.uniform1f(G.loc.uTinted, q.color ? 0 : 1); gl.uniform1f(G.loc.uEmission, q.glow);
				gl.bindBuffer(gl.ARRAY_BUFFER, b.position); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
				gl.bindBuffer(gl.ARRAY_BUFFER, b.normal); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
				ext.drawArraysInstancedANGLE(gl.TRIANGLES, 0, b.count, n);
			}
			ext.vertexAttribDivisorANGLE(2, 0); ext.vertexAttribDivisorANGLE(3, 0); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
			gl.useProgram(this.prog); gl.enableVertexAttribArray(this.loc.aPosition); gl.enableVertexAttribArray(this.loc.aNormal);
		}
		/* Every occurrence that can be picked now, one at a time and never gathered into one list, however many (a store's every waiting receipt): each by
		 * its own identity at the middle of its box. */
		* runCandidates() {
			const S = this.runState(), { t } = S, mid = (box) => middleOf([box.lo, box.hi]);
			for (const pop of this.pops.values()) {
				const c = mid(pop.box);
				for (let x = 0; x < pop.slots.length; x++) { const s = pop.slots[x]; if (!s.unit || this.runUnitState(s.unit, t) !== 'gone') yield { id: '@pop:' + pop.p.id + ':' + x, at: add(s.at, c) }; }
			}
			for (const k of S.tokens) yield { id: '@item:' + k.i, at: add(k.at, mid(k.box)) };
			for (const h of S.held) {
				const c = mid(h.pop.held.box);
				for (let x = 0; x < h.pop.slots.length; x++) for (let n = 0; n < h.counts[x]; n++) yield { id: '@rec:' + h.pop.slots[x].m + ':' + (h.from[x] + n), at: add(this.heldAt(h.pop, x, n), c) };
			}
			const opened = this.opened >= 0 && this.source && this.source.held && this.source.held.openBox ? S.tokens.find((x) => x.i === this.opened) : null;
			if (opened) {
				const r = this.recordsOf(this.opened), c = mid(this.source.held.openBox), O = this.source.held.q.open, base = add(opened.at, O.at);
				for (let n = 0; n < r.count; n++) yield { id: '@rec:' + r.m + ':' + (r.from + n), at: add(this.gridAt(base, n, O.columns, O.rows, O.spacing), c) };
			}
			if (this.polls) {
				const P = this.polls, Q = P.q.pile, c = mid(P.box);
				for (let n = 0; n < S.reads.piled.length; n++) { const o = S.reads.piled[n]; yield { id: '@read:' + o.i + ':' + o.r, at: add(this.gridAt(P.base, n, Q.columns, Q.rows, Q.spacing), c) }; }
				for (const o of S.reads.going) yield { id: '@read:' + o.i + ':' + o.r, at: this.readDot(o) };
			}
			if (this.atts) {
				for (const list of S.attempts.lane.values()) for (const a of list) { const w = this.attemptWhere(a); if (w) yield { id: '@att:' + a, at: add(w.at, mid(w.box)) }; }
				for (const group of [S.attempts.expired, S.attempts.going, S.attempts.back]) for (const a of group) { const w = this.attemptWhere(a); if (w) yield { id: '@att:' + a, at: add(w.at, mid(w.box)) }; }
			}
		}
		}

	/* ---------------------------------------------------------------- the page */
	const host = $('[data-sl-host]', figure), canvas = $('canvas[data-sl-canvas]', figure);
	const clock = $('[data-sl-clock]', figure), chapterEl = $('[data-sl-chapter]', figure), captionEl = $('[data-sl-caption]', figure), card = $('[data-sl-card]', figure);
	const tools = $$('[data-sl-tool]', figure), playBtn = $('[data-sl-time="play"]', figure);
	const parts = new Map($$('[data-sl-part]', figure).map((e) => [e.getAttribute('data-sl-part'), e]));
	const chips = new Map($$('button.sl-chip[data-sl-chip]', figure).map((e) => [e.getAttribute('data-sl-chip'), e]));
	// A run's card (an occurrence's), its Follow and its Show its receipts, and the find that picks one by its identity.
	const modelCard = $('[data-sl-model-card]', figure), followRun = $('[data-sl-follow-run]', figure), openRun = $('[data-sl-open-run]', figure);
	// The find is no form of its own (a figure may stand inside a page's form): its field has no name, Enter and its button find.
	const findInput = $('[data-sl-find-input]', figure), findGo = $('[data-sl-find-go]', figure), findSaid = $('[data-sl-find-said]', figure);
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
		// beside: where the open card ends over the canvas, so what a run's card frames stands clear of it.
		scene = new Scene(canvas, host, artwork, { onLost: () => { playing = false; soundFrame(); }, onManual: () => { keep('follow', false); press(); showFollow(); }, onPick: (id) => pickThing(id),
			beside: () => (card && !card.hidden ? card.getBoundingClientRect().right - host.getBoundingClientRect().left : 0) });
		// The person who moved the camera keeps it: their choice, kept in this browser, holds from the start of every showing until they ask the camera
		// back with a camera tool (Top, Tilted, Fit, Follow). Nothing else asks it back: not a jump in time, not the page telling the scene its moment,
		// not a redraw.
		scene.following = chosen('follow', true);
	} catch (err) { figure.setAttribute('data-sl-failed', ''); throw err; }

	const press = () => { for (const b of tools) if (b.hasAttribute('aria-pressed') && b.getAttribute('data-sl-tool') !== 'expand') b.setAttribute('aria-pressed', String(scene.following && (scene.chosen || scene.opens) === b.getAttribute('data-sl-tool'))); };
	const setLabel = (b, on) => { const label = on ? b.getAttribute('data-sl-on') : b.getAttribute('data-sl-off'); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', label); b.setAttribute('title', label); const word = $('[data-sl-word]', b); if (word) word.textContent = label; };
	const showFollow = () => {
		for (const b of $$('[data-sl-follow]', figure)) setLabel(b, scene.followId === b.getAttribute('data-sl-follow'));
		if (followRun) setLabel(followRun, !!scene.followId && scene.followId === scene.selected);
	};
	const round = (v) => { const k = Math.pow(10, LY.time.decimals); return Math.round(v * k) / k; };
	/* Everything over the canvas that the moment says: the clock, the chapter, the caption and the card's Now. */
	const show = () => {
		const st = scene.state;
		// A run's clock says the simulated time of day, said as simulated; playing faster changes only how fast it moves.
		if (clock) clock.textContent = RUNNING ? fill(RUNNING.words.clock, { time: dayClock(scene.runTime()) }) : fill(W.clock, { now: scene.p.toFixed(LY.time.decimals), total: round(scene.path.seconds) });
		if (RUNNING && scene.selected && scene.selected[0] === '@') runCard(scene.selected);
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

	/* The card of a run's occurrence picked: what it is and what the run says of it now, in the world's words, by its own identity, so it stays the same
	 * occurrence whatever happens to it. A store: what it holds and since when, every batch it sent today with its state; a unit: its state and the requests
	 * it holds; a member of another population: what stands at it; a batch: its store and members, what it carries (its first and last receipt), its state
	 * and where it stands, when it was sent, every attempt and what happened to it; a receipt: when it was recorded, its store, and whether it waits or which
	 * batch carries it and that batch's state; a status read: when it was asked, its store, its batch and the batch's state then; an attempt: its batch,
	 * where it went, when it started, its deadline and its outcome. */
	const runCard = (id) => {
		if (!modelCard) return;
		const { R, M, run, words: Wm } = RUNNING, S = scene.runState(), { t, A } = S, [kind, a, b] = id.split(':'), rows = [], src = R.arrivals.from;
		const since = (x) => fill(Wm.since, { time: dayClock(x) }), label = (s) => R.states[s] ? R.states[s].label : s, stateNow = (i, at) => { const x = M.stateOf(run, i, at); return x ? `${label(x.state)} ${since(x.since)}` : Wm.none; };
		const storeOf = (i) => M.nameOf(run, src, run.items.member[i]);
		// A count as the page's language groups it (4,388 receipts, not 4388).
		const n = (x) => Number(x).toLocaleString(document.documentElement.lang || undefined);
		let what = '', title = '';
		if (kind === '@pop') {
			const pop = scene.pops.get(a), x = Number(b), s = pop.slots[x], p = pop.p;
			what = p.label;
			if (s.unit) {
				const stage = run.stages[s.unit.g], u = A.units.find((y) => y.stage === stage.id && y.instance === s.k && y.n === s.m), state = scene.runUnitState(s.unit, t);
				title = fill(Wm.unit, { at: stage.per ? M.nameOf(run, stage.per, s.k) : '', n: s.m + 1 });
				rows.push([Wm.unitState, Wm.unitStates[state] || state], [Wm.busy, fill(Wm.count, { n: n(u ? u.busy : 0) })]);
			} else {
				title = M.nameOf(run, p.count.population, s.m);
				if (p.count.population === src) {
					const h = pop.held ? S.held.find((y) => y.pop === pop) : null;
					if (h && R.arrivals.carries) rows.push([R.arrivals.carries.label, fill(Wm.held, { n: n(h.counts[x]), time: dayClock(h.since[x]) })]);
					const today = (scene.byMember.get(s.m) || []).filter((i) => run.items.day[i] === R.time.days - 1 && run.items.arrive[i] <= t);
					rows.push([Wm.today, today.length ? fill(Wm.count, { n: n(today.length) }) : Wm.none]);
					for (const i of today) rows.push([M.idOf(run, i), stateNow(i, t)]);
				} else {
					for (const other of scene.pops.values()) if (other.p.per === p.id) rows.push([other.p.label, fill(Wm.count, { n: n(other.slots.filter((o) => o.k === s.m && (!o.unit || scene.runUnitState(o.unit, t) !== 'gone')).length) })]);
					for (const pile of scene.piles) if (pile.q.per === p.id) rows.push([pile.q.label, fill(Wm.count, { n: n(S.tokens.filter((k) => k.pile === pile && k.base.k === s.m).length) })]);
					if (scene.atts && scene.atts.lane === pop) rows.push([scene.atts.q.label, fill(Wm.count, { n: n((S.attempts.lane.get(s.m) || []).length) })]);
				}
			}
			rows.push([Wm.placement, Wm.illustrative]);
		} else if (kind === '@rec') {
			const m = Number(a), g = Number(b), w = scene.recordAt(m, g, t);
			what = Wm.transaction; title = w.rec.name;
			rows.push([Wm.recorded, w.where === 'notYet' ? fill(Wm.notYet, { time: dayClock(w.rec.at) }) : dayClock(w.rec.at)], [Wm.from, M.nameOf(run, src, m)]);
			if (w.where === 'held') rows.push([Wm.now, Wm.waits]);
			if (w.where === 'carried' && w.item !== undefined) rows.push([Wm.carriedBy, `${M.idOf(run, w.item)} · ${Wm.arrived} ${dayClock(run.items.arrive[w.item])}`], [Wm.then, stateNow(w.item, t)]);
		} else if (kind === '@read') {
			const i = Number(a), r = Number(b), tau = scene.readTime(i, r);
			what = Wm.read; title = fill(SC.polls.name, { item: M.idOf(run, i), n: r + 1 });
			rows.push([Wm.asked, dayClock(tau)], [Wm.from, storeOf(i)], [Wm.of, M.idOf(run, i)], [Wm.then, stateNow(i, tau)]);
		} else if (kind === '@att') {
			const at = Number(a), X = run.attempts, i = X.item[at], end = X.end[at], out = X.out[at];
			what = Wm.anAttempt; title = fill(SC.attempts.name, { item: M.idOf(run, i), n: X.no[at] });
			rows.push([Wm.of, M.idOf(run, i)], [Wm.from, storeOf(i)], [Wm.to, M.nameOf(run, scene.atts.lane.p.count.population, X.k[at])],
				[Wm.started, dayClock(X.start[at])], [Wm.deadline, dayClock(X.start[at] + scene.atts.deadline)],
				[Wm.now, out !== 0 && end <= t ? `${Wm.outcomes[out === 1 ? 'replied' : 'expired']} · ${dayClock(end)}` : Wm.outcomes.open]);
		} else {
			const i = Number(a), x = M.item(run, i), now = M.stateOf(run, i, t), here = S.tokens.find((k) => k.i === i);
			what = Wm.batch; title = x.id;
			rows.push([R.populations[src].label, x.member.name]);
			for (const [pid, m] of Object.entries(x.members)) rows.push([R.populations[pid].label, m.name]);
			if (R.arrivals.carries) {
				const c = scene.recordsOf(i), first = c.count ? M.recordOf(run, c.m, c.from).name : Wm.none, last = c.count ? M.recordOf(run, c.m, c.from + c.count - 1).name : Wm.none;
				rows.push([Wm.carries, fill(Wm.receipts, { first, last, n: n(c.count) })]);
			}
			rows.push([Wm.now, now ? `${label(now.state)} ${since(now.since)}` : Wm.none]);
			if (here) { const with_ = S.tokens.filter((k) => k.pile === here.pile && k.base === here.base).length; rows.push([Wm.here, `${here.pile.q.label} · ${fill(Wm.count, { n: n(with_) })}`]); }
			rows.push([Wm.arrived, dayClock(x.arrive)]);
			for (const att of x.attempts) if (att.start <= t) rows.push([fill(Wm.attempt, { n: att.no }), `${att.end <= t ? Wm.outcomes[att.outcome] : Wm.outcomes.open} · ${dayClock(att.start)}`]);
			rows.push([Wm.history, '']);
			for (const h of x.history) if (h.at <= t) rows.push([dayClock(h.at), label(h.state)]);
		}
		$('[data-sl-mc-kind]', modelCard).textContent = what;
		$('[data-sl-mc-title]', modelCard).textContent = title;
		const tpl = $('template[data-sl-mc-row]', modelCard);
		const list = document.createDocumentFragment();
	for (const [k, v] of rows) { const f = tpl.content.cloneNode(true); $('dt', f).textContent = k; $('dd', f).textContent = v; list.appendChild(f); }
	$('[data-sl-mc-rows]', modelCard).replaceChildren(list);
		// Show its receipts: on a batch's card (and a receipt's, once a batch carries it), the receipts it carries laid out over it, each the same receipt.
		if (openRun) {
			const w = kind === '@rec' ? scene.recordAt(Number(a), Number(b), t) : null, item = kind === '@item' ? Number(a) : w && w.where === 'carried' && w.item !== undefined ? w.item : -1;
			openRun.hidden = item < 0 || !R.arrivals.carries || !run.items.carried[item];
			openRun.setAttribute('data-sl-item', String(item));
			setLabel(openRun, item >= 0 && scene.opened === item);
		}
	};
	/* The card of a picked thing: its section shows, and the thing plays the action a pick plays; a run's member or token shows the run's card. */
	const pickThing = (id) => {
		const ran = !!id && id[0] === '@';
		if (card) card.hidden = !id || (!ran && !parts.has(id));
		for (const [key, el] of parts) el.hidden = ran || key !== id;
		if (modelCard) modelCard.hidden = !ran;
		for (const [key, el] of scene.labels) el.setAttribute('aria-pressed', String(key === id));
		for (const [key, el] of chips) el.setAttribute('aria-pressed', String(key === id));
		scene.play(ran ? null : id || null);
		if (ran) { scene.selected = id; runCard(id); }
		scene.measureRoom();
		showFollow();
		show();
		wake();
	};
	for (const [id, el] of scene.labels) el.addEventListener('click', () => pickThing(el.getAttribute('aria-pressed') === 'true' ? null : id));
	for (const [id, el] of chips) el.addEventListener('click', () => pickThing(el.getAttribute('aria-pressed') === 'true' ? null : id));
	for (const b of $$('[data-sl-card-close]', figure)) b.addEventListener('click', () => pickThing(null));
	for (const b of $$('[data-sl-follow]', figure)) b.addEventListener('click', () => {
		const id = b.getAttribute('data-sl-follow');
		scene.followId = scene.followId === id ? null : id;
		scene.following = true; scene.settled = false; keep('follow', true);
		showFollow(); press(); wake();
	});
	// Follow on a run's card follows the occurrence picked where it stands as the run moves it (a receipt into its batch, the batch through the piles);
	// asked again, it lets go.
	if (followRun) followRun.addEventListener('click', () => {
		const id = scene.selected;
		if (!id || id[0] !== '@') return;
		scene.followId = scene.followId === id ? null : id;
		scene.following = true; scene.settled = false; keep('follow', true);
		showFollow(); press(); wake();
	});
	// Show its receipts: the batch's receipts laid out over its token, or put back.
	if (openRun) openRun.addEventListener('click', () => {
		const item = Number(openRun.getAttribute('data-sl-item'));
		if (item < 0) return;
		scene.opened = scene.opened === item ? -1 : item;
		scene.request(); runCard(scene.selected); wake();
	});
	/* Find: a member by its name (S-066, P2), an item by its identity (S-066·2, also S-066 2 or S-066-2), a receipt (S-066·T437), a status read (S-066·2·R17)
	 * or an attempt (S-066·2·A2), picked and framed where it stands now; the camera goes there once, at the person's asking, and stays theirs. */
	const findRun = (text) => {
		const { R, M, run, words: Wm } = RUNNING, want = text.trim(), same = (x, y) => x.toUpperCase() === y.toUpperCase(), src = R.arrivals.from;
		if (!want) return;
		const memberOf = (name) => { for (const pop of scene.pops.values()) { if (!pop.p.count.population) continue; const x = pop.slots.findIndex((s) => same(M.nameOf(run, pop.p.count.population, s.m), name)); if (x >= 0) return { pop, x }; } return null; };
		const itemOf = (name) => {
			let i = M.find(run, name);
			for (let j = 0; i < 0 && j < run.N; j++) if (same(M.idOf(run, j), name)) i = j;
			const split = /^(.*?)[\s.\-\u00b7,:]+(\d+)$/.exec(name);
			if (i < 0 && split) { const m = memberOf(split[1]); if (m && m.pop.p.count.population === src) i = (scene.byMember.get(m.pop.slots[m.x].m) || []).find((j) => run.items.day[j] === R.time.days - 1 && run.items.k[j] === Number(split[2])) ?? -1; }
			return i;
		};
		const suffix = (letter) => new RegExp(`^(.*?)[\\s.\\-\\u00b7,:]*${letter}(\\d+)$`, 'i').exec(want);
		let id = null;
		const member = memberOf(want);
		if (member) id = '@pop:' + member.pop.p.id + ':' + member.x;
		if (!id) { const i = itemOf(want); if (i >= 0) id = '@item:' + i; }
		const rec = !id && suffix('T'), read = !id && suffix('R'), att = !id && suffix('A');
		if (!id && rec && R.arrivals.carries) { const m = memberOf(rec[1]); if (m && m.pop.p.count.population === src) { const n = Number(rec[2]); if (n >= 1 && n <= R.arrivals.carries.each) id = '@rec:' + m.pop.slots[m.x].m + ':' + ((R.time.days - 1) * R.arrivals.carries.each + n - 1); } }
		if (!id && read && SC.polls) { const i = itemOf(read[1]), r = Number(read[2]) - 1; if (i >= 0 && r >= 0 && r < R.arrivals.polls.count) id = '@read:' + i + ':' + r; }
		if (!id && att && SC.attempts) { const i = itemOf(att[1]), n = Number(att[2]); if (i >= 0) for (let x = run.attemptsFrom[i]; x < run.attemptsFrom[i + 1]; x++) { const a = run.attemptsOrder[x]; if (run.attempts.no[a] === n) { id = '@att:' + a; break; } } }
		if (findSaid) findSaid.textContent = id ? '' : fill(Wm.notFound, { id: want });
		if (!id) return;
		pickThing(id);
		const pts = scene.runPoints(id);
		if (pts.length) { const K = VIEWS[scene.chosen || scene.opens]; scene.stop(); scene.following = false; scene.followId = null; press(); showFollow(); void scene.animateTo(scene.inRoom(scene.fitOn(pts, K.tilt, scene.cam.az)), ms()); }
	};
	if (findInput && RUNNING) {
		findInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); findRun(findInput.value); } });
		if (findGo) findGo.addEventListener('click', () => findRun(findInput.value));
	}

	/* The camera's tools, then the time's. Each is done by a button, and the ones the keys name by the key as well. */
	const ms = () => (calm() ? 0 : LY.follow.toolMs);
	const zoom = (k) => { scene.stop(); scene.following = false; keep('follow', false); scene.zoomAt(k, 0, 0); press(); };
	const useTool = (id, b) => {
		if (id === 'expand') {
			const on = !figure.classList.contains('is-expanded');
			if (on) { layOver(figure, true); figure.classList.add('is-expanded'); } else { figure.classList.remove('is-expanded'); layOver(figure, false); }
			b.setAttribute('aria-pressed', String(on));
			return;
		}
		if (id === 'zoom-in' || id === 'zoom-out') { zoom(id === 'zoom-in' ? SP.controls.zoomTool : 1 / SP.controls.zoomTool); return; }
		if (id === 'top' || id === 'tilted') scene.chosen = id;
		scene.following = true; keep('follow', true);
		scene.retarget(ms());
		press(); wake();
	};
	for (const b of tools) b.addEventListener('click', () => useTool(b.getAttribute('data-sl-tool'), b));
	const jump = (p) => { scene.at(p); for (const s of scene.path.stops) if (s.at > p + 1e-6) answered.delete(s.choice.id); press(); show(); wake(); };
	const restartBtn = $('[data-sl-time="restart"]', figure), nextBtn = $('[data-sl-time="next"]', figure), previousBtn = $('[data-sl-time="previous"]', figure), speedBtn = $('[data-sl-time="speed"]', figure);
	/* Speed: the layer's speeds in turn, the scene's time played that many times as fast; the button says which. */
	const showSpeed = () => { const word = speedBtn && $('[data-sl-word]', speedBtn); if (word) word.textContent = fill(W.speed, { speed: rate }); };
	if (speedBtn) speedBtn.addEventListener('click', () => { const list = LY.time.speeds; rate = list[(list.indexOf(rate) + 1) % list.length]; showSpeed(); });
	const togglePlay = () => { if (!playing && effectsOn) mixer.unlock(); setPlaying(!playing); };
	const nextChapter = () => { const c = scene.path.chapters.find((x) => x.start > scene.p + 1e-3); if (c) jump(c.start); };
	const previousChapter = () => { const back = scene.path.chapters.filter((x) => x.start < scene.p - LY.time.backWithin); jump(back.length ? back[back.length - 1].start : 0); };
	if (playBtn) playBtn.addEventListener('click', togglePlay);
	if (restartBtn) restartBtn.addEventListener('click', () => { startOver(); press(); setPlaying(true); });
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
	const manual = () => { scene.stop(); scene.following = false; scene.followId = null; keep('follow', false); press(); showFollow(); };
	const toward = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
	/* An arrow selects the nearest object that way; with Shift it turns (left, right) or tilts (up, down) the camera by the policy's key steps. */
	const arrow = (key, shift) => {
		if (!shift) {
			const id = scene.nearest(toward[key]);
			if (id) { pickThing(id); const label = id[0] === '@' ? null : scene.labels.get(id); if (label && !label.hidden) label.focus({ preventScroll: true }); }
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
		// What is typed into a field (the find) is the field's, never a key of the scene.
		if (e.target && e.target.closest && e.target.closest('input, textarea, select')) return;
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
		// A scene that plays a run keeps the run's own moment: the page's trace time is the Flat view's, another clock.
		if (!RUNNING) {
			for (const [c, o] of Object.entries(d.choose || {})) if (TIME.choices.some((x) => x.id === c && x.options.some((y) => y.id === o))) { scene.choose(c, o); answered.add(c); given[c] = o; }
			for (const s of scene.path.stops) if (s.at <= (d.at || 0) + 1e-6) answered.add(s.choice.id);
			if (typeof d.at === 'number') jump(clamp(d.at, 0, scene.path.seconds));
		}
		setPlaying(Boolean(d.play) && !calm());
	});
	figure.addEventListener('sl-hide', (e) => {
		const d = /** @type {any} */ (e).detail;
		if (d && typeof d === 'object') { if (!RUNNING) d.at = scene.p; d.playing = playing; d.captions = captionsOn; }
		setPlaying(false);
	});

	/* Where a figure opens: at the scene's start, playing when the scene says so and motion is welcome; the page then tells it what to show (sl-show). */
	for (const s of scene.path.stops) if (s.at <= 1e-6) answered.add(s.choice.id);
	// A scene that plays a run opens at the hour of the run's last day its world names (held to the window).
	scene.at(RUNNING ? clamp((RUNNING.R.time.last + SC.model.opens * 3600 - RUNNING.from) / RUNNING.pace, 0, scene.path.seconds) : 0);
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
