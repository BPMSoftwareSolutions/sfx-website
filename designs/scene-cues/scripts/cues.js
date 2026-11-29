/* The cue layer (designs/scene-cues/scripts/cues.js): what a scene's cues fire, and what each moment of it sounds and shows. Like the scene layer's time
 * (designs/scene-layer/scripts/timeline.js) it is a plain script of pure functions, with no page and no engine in them, so the cue sheet, the check, a
 * film and the figure's own runtime read the same firings. window.SFXCues in a page, globalThis.SFXCues in Node (import it for its side effect).
 *
 *   SFXCues.firings(P, scene, types, plan) -> Firing[]       every firing on the path P (T.path(choices) of the scene's time), sorted by at, then key
 *   SFXCues.sounding(P, firings, plan, a, ctx) -> { effects, poses, hidden, live, held }
 *                                                            a moment of the path, authored seconds; ctx = { scene, state, types, listener: [x,y,z] | null,
 *                                                            worldOf(id, state) -> [x,y,z] | null, pace }
 *   SFXCues.wrap(T, scene, settings, plan) -> T              the scene's time with every path's states carrying the cues (the page)
 *   SFXCues.latest                                           { now, a, chosen, live: [firing keys], held: [firing keys] } | null, the moment last drawn
 *   SFXCues.hash(text) -> uint32                             FNV-1a, for seeded variation and the choice from a set of sounds
 *   SFXCues.footOf(scene, id, state) -> [x,y,z]              where a thing's foot stands in the world at a state (its track's place, its rise, what it stands on)
 *
 * The plan (made by scripts/compile.mjs from the cue sheet, the types' cues and the director's changes) is data this reads and never changes:
 *   { scene, cues: [ { key, source, label, meaning, muted, wait, on, play } ], clips: { id: { seconds, file } }, effects: { id: { seconds } },
 *     fxThings: [ids], idle, mix: { rolloff, limit, vary } }
 * A cue's `on` is a trigger with its references resolved (kind: mark | while | cross | arrive | line | chapter | option | series | after | at) and its
 * `play` the responses, sound ({ kind: 'sound', clips, gain, from, loop, fit, vary }) or visual effect ({ kind: 'vfx', effect, on, at: { thing: effect thing } }).
 *
 * A firing: { key, cue, kind, cueAt, at, a, end?, aEnd?, zero?, period?, cycle?, thing, parent, muted }. cueAt is where the trigger is in the path's played
 * time, at is cueAt + the cue's wait (when it plays), a is that moment as written time. A span (while) has end and aEnd; an action's firing has the
 * written moment its pose's elapsed was 0 (zero) and the action's seconds (period); a cycle of a looping action its number. Keys read like
 * <cue>|<thing>|<occurrence> (t<track>c<cycle> a cycle of an action played by a track, v<track> a line's action over what its speaker does, p<passage>,
 * f<track> a flow's arrival, l<n> a line, ch, o, s<i> a value of a series, @), and a chain's is <parent key>><cue>.
 *
 * The time is read, never worked out again here: an action's occurrences come from the path's own states, sampled along the played time and then
 * bisected to a thousandth of a second where each starts and stops; a station's crossings, the chapters and the options taken are the path's own. A firing
 * and what sounds at a moment are pure functions of the path and the moment, so seeking, looping and a film agree.
 */
(function (root) {
'use strict';
const EPS = 1e-9;
/* How the path's states are read for the actions' moments: the longest step between two samples as the path plays, and how close the bisection finds where
 * an action starts and stops, both in played seconds; and how near a written moment is to an action's start or end for the two to count as one. Every
 * moment something can start playing an action (a track's start and end, a station crossed, a flow's arrival) is sampled on its own, so the steps in
 * between only have to catch where an action stops; each stop is then bisected to the resolution. */
const SAMPLE = 0.25, RESOLUTION = 0.001, NEAR = 0.002, SNAP = 0.01;
const RAD = Math.PI / 180;

/** FNV-1a over the text's code units. */
const hash = (text) => {
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
	return h >>> 0;
};
const unit = (text) => hash(text) / 0x100000000 * 2 - 1;
const mod = (v, m) => ((v % m) + m) % m;
const byAt = (x, y) => x.at - y.at || (x.key < y.key ? -1 : x.key > y.key ? 1 : 0);
const sizeOf = (s) => (Array.isArray(s) ? s : [s || 1, s || 1, s || 1]);

/* ----------------------------------------------------------------------------------------------------- where a thing stands */
/* A point in a thing's own units (from the middle of its foot) as a point of the world: sized, turned about y by its facing, moved to where it stands
 * (its track's place, else its own), lowered by its rise, and so on up through what it stands on: the scene layer's runtime puts a thing together the
 * same way (scripts/scene.js worldOf), and scripts/layer.mjs toWorld does so for a thing at rest. */
function pointOf(things, id, state, p) {
	const t = things.get(id);
	if (!t) return null;
	const placed = state && state.place && state.place[id], at = placed ? placed.at : t.at, facing = ((placed ? placed.facing : t.facing || 0) * RAD);
	const s = sizeOf(t.scale), x = p[0] * s[0], y = p[1] * s[1], z = p[2] * s[2];
	const rise = (state && state.opacity && state.opacity[id + '|rise']) || 0;
	const q = [at[0] + x * Math.cos(facing) + z * Math.sin(facing), at[1] + y - rise, at[2] - x * Math.sin(facing) + z * Math.cos(facing)];
	return t.on ? pointOf(things, t.on, state, q) : q;
}
const thingsOfScene = new WeakMap();
const thingMap = (scene) => {
	let m = thingsOfScene.get(scene);
	if (!m) { m = new Map(scene.things.map((t) => [t.id, t])); thingsOfScene.set(scene, m); }
	return m;
};
/** Where a thing's foot stands in the world at a state of the scene (null for a thing the scene does not have). */
const footOf = (scene, id, state) => pointOf(thingMap(scene), id, state, [0, 0, 0]);

/* ----------------------------------------------------------------------------------------------------- the path's own facts */
/* Which written moments the path does not take (the spans of the options not chosen), as the scene's time lays a path out. */
function offOf(P, scene) {
	const skips = (scene.choices || []).flatMap((c) => c.options.filter((o) => o.id !== P.chosen[c.id]).map((o) => [o.from, o.to]));
	return (a) => skips.some(([f, t]) => a >= f - EPS && a < t - EPS);
}
/* How many written seconds pass for each played second at a moment of the written time. */
function paceAt(P, scene, a) {
	const lo = Math.max(0, a - 0.01), hi = Math.min(scene.time.seconds, a + 0.01), span = P.played(hi) - P.played(lo);
	return span > EPS ? (hi - lo) / span : 1;
}

/* ----------------------------------------------------------------------------------------------------- an action's occurrences */
/* The runs of the wanted actions on a path: one for each time something plays an action (its track, or the line that has it play over what it is doing),
 * from where it starts to where something else takes it over, found by sampling the path's states along its played time and bisecting each edge.
 * wanted: Map<thing, Set<action>>. Each: { thing, action, token, zero, loop, startA, endA } (written seconds; zero where the pose's elapsed was 0). */
function occurrences(P, scene, wanted) {
	if (!wanted.size) return [];
	const off = offOf(P, scene), total = P.seconds;
	const says = scene.tracks.map((x, i) => ({ x, i })).filter(({ x }) => x.say !== undefined);
	const grid = [];
	const steps = Math.max(1, Math.ceil(total / SAMPLE));
	for (let i = 0; i <= steps; i++) grid.push(total * i / steps);
	for (const x of scene.tracks) {
		if (off(x.start)) continue;
		grid.push(P.played(x.start));
		if (x.seconds) grid.push(P.played(x.start + x.seconds));
	}
	for (const p of P.passages) grid.push(P.played(p.start));
	grid.sort((u, v) => u - v);
	const qs = grid.filter((q, i) => q >= 0 && q <= total + EPS && (i === 0 || q - grid[i - 1] > EPS));
	/* The runs the wanted things are in at a state: id -> record, for those wanted things (all of them, or the one given). */
	const idsAt = (s, a, only) => {
		const found = new Map();
		for (const [thing, actions] of only ? [[only, wanted.get(only)]] : wanted) {
			const p = s.pose[thing];
			if (p && actions.has(p.action)) found.set(`p|${thing}|${p.action}|${p.track}`, { thing, action: p.action, token: 't' + String(p.track).replace(/^passage\//, 'p').replaceAll('/', '.'), zero: a - p.elapsed, loop: !!p.loop });
			const o = s.over[thing];
			if (o && o.action && actions.has(o.action)) {
				const zero = a - o.elapsed, say = says.find(({ x }) => Math.abs(x.start - zero) < 1e-6);
				found.set(`o|${thing}|${o.action}|${say ? say.i : zero.toFixed(6)}`, { thing, action: o.action, token: 'v' + (say ? say.i : zero.toFixed(3)), zero: say ? say.x.start : zero, loop: true });
			}
		}
		return found;
	};
	const at = (q) => { const a = P.authored(q); return { s: P.at(a), a }; };
	const open = new Map(), runs = [];
	let before = null;
	const close = (id, after) => { const r = open.get(id); open.delete(id); runs.push(Object.assign(r, { after })); };
	for (const q of qs) {
		const { s, a } = at(q), now = idsAt(s, a);
		for (const id of [...open.keys()]) if (!now.has(id)) close(id, q);
		for (const [id, rec] of now) if (!open.has(id)) open.set(id, Object.assign({ id, before, first: q }, rec));
		for (const id of open.keys()) open.get(id).last = q;
		before = q;
	}
	for (const id of [...open.keys()]) close(id, null);
	const seen = new Map(), out = [];
	for (const r of runs) {
		const active = (q) => { const { s, a } = at(q); return idsAt(s, a, r.thing).has(r.id); };
		let qStart = r.first, qEnd = r.after === null ? total : r.last;
		if (r.before !== null) { let lo = r.before, hi = r.first; while (hi - lo > RESOLUTION) { const mid = (lo + hi) / 2; if (active(mid)) hi = mid; else lo = mid; } qStart = hi; }
		if (r.after !== null) { let lo = r.last, hi = r.after; while (hi - lo > RESOLUTION) { const mid = (lo + hi) / 2; if (active(mid)) lo = mid; else hi = mid; } qEnd = lo; }
		let startA = P.authored(qStart);
		const endA = P.authored(qEnd);
		if (Math.abs(startA - r.zero) < SNAP) startA = r.zero;
		const n = (seen.get(r.id) || 0) + 1;
		seen.set(r.id, n);
		out.push({ thing: r.thing, action: r.action, token: n > 1 ? r.token + 'r' + n : r.token, zero: r.zero, loop: r.loop, startA, endA });
	}
	return out;
}

/* ----------------------------------------------------------------------------------------------------- firings */
const CACHE = new WeakMap();

/* A path's firings: every cue's, each as often as the scene does what the cue is on, in time order. A cue chained after another comes after its parent. */
function firings(P, scene, types, plan) {
	const hit = CACHE.get(P);
	if (hit && hit.plan === plan && hit.scene === scene) return hit.list;
	const things = thingMap(scene), off = offOf(P, scene), cues = plan.cues, byKey = new Map(cues.map((c) => [c.key, c]));
	const order = [], visited = new Set();
	const visit = (c) => {
		if (visited.has(c.key)) return;
		visited.add(c.key);
		if (c.on.kind === 'after' && byKey.has(c.on.parent)) visit(byKey.get(c.on.parent));
		order.push(c);
	};
	cues.forEach(visit);
	const wanted = new Map();
	for (const c of cues) if (c.on.kind === 'mark' || c.on.kind === 'while') for (const thing of c.on.things) {
		if (!wanted.has(thing)) wanted.set(thing, new Set());
		wanted.get(thing).add(c.on.action);
	}
	const runsOf = new Map();
	for (const r of occurrences(P, scene, wanted)) {
		const k = r.thing + '|' + r.action;
		if (!runsOf.has(k)) runsOf.set(k, []);
		runsOf.get(k).push(r);
	}
	const made = new Map(), all = [];
	const fire = (cue, kind, cueAt, thing, occurrence, extra) => {
		const at = cueAt + (cue.wait || 0);
		const f = Object.assign({ key: `${cue.key}|${thing || '-'}|${occurrence}`, cue: cue.key, kind, cueAt, at, a: P.authored(at) }, extra, { thing: thing || null, parent: null, muted: !!cue.muted });
		made.get(cue.key).push(f);
		all.push(f);
		return f;
	};
	const say = scene.tracks.map((x, i) => ({ x, i })).filter(({ x }) => x.say !== undefined).sort((u, v) => u.x.start - v.x.start || u.i - v.i);
	for (const cue of order) {
		made.set(cue.key, []);
		const t = cue.on;
		if (t.kind === 'mark' || t.kind === 'while') {
			for (const thing of t.things) {
				const object = things.get(thing).object, d = types[object].rig.actions[t.action].seconds;
				for (const r of runsOf.get(thing + '|' + t.action) || []) {
					if (t.kind === 'while') {
						const stopA = r.loop ? r.endA : Math.min(r.endA, r.zero + d);
						if (stopA - r.startA <= 1e-6) continue;
						const wait = cue.wait || 0, end = P.played(stopA) + wait;
						fire(cue, 'while', P.played(r.startA), thing, r.token, { end, aEnd: P.authored(end), zero: r.zero, period: d });
						continue;
					}
					// Every cycle of a looping action that falls in the run, the one play of a once action.
					const first = r.loop ? Math.max(0, Math.floor((r.startA - r.zero) / d) - 1) : 0, last = r.loop ? Infinity : 0;
					for (let c = first; c <= last; c++) {
						const m = r.zero + (c + t.share) * d;
						if (m > r.endA + NEAR) break;
						if (m < r.startA - NEAR || off(m) || Math.abs(P.authored(P.played(m)) - m) > 1e-4) continue;
						fire(cue, 'mark', P.played(m), thing, r.token + 'c' + c, Object.assign({ zero: r.zero, period: d }, r.loop ? { cycle: c } : {}));
					}
				}
			}
		} else if (t.kind === 'cross') {
			for (const p of P.passages) if (p.station === t.station && (!t.mover || p.mover === t.mover)) fire(cue, 'cross', P.played(p.start), t.station, 'p' + p.key.replace(/^passage\//, '').replaceAll('/', '.'), {});
		} else if (t.kind === 'arrive') {
			scene.tracks.forEach((x, i) => { if (x.flow && x.flow.includes(t.link) && !off(x.start)) fire(cue, 'arrive', P.played(x.start + x.seconds), t.to, 'f' + i, {}); });
		} else if (t.kind === 'line') {
			const hitLine = say[t.line - 1];
			if (hitLine && !off(hitLine.x.start)) fire(cue, 'line', P.played(hitLine.x.start), hitLine.x.who || null, 'l' + t.line, {});
		} else if (t.kind === 'chapter') {
			const c = P.chapters.find((x) => x.id === t.chapter);
			if (c) fire(cue, 'chapter', c.start, null, 'ch', {});
		} else if (t.kind === 'option') {
			const o = (scene.choices || []).find((x) => x.id === t.choice)?.options.find((x) => x.id === t.option);
			if (o && P.chosen[t.choice] === t.option) fire(cue, 'option', P.played(o.from), null, 'o', {});
		} else if (t.kind === 'series') {
			const values = ((scene.series || []).find((x) => x.id === t.series)?.values || []).map((v, i) => [v[0], v[1], i]).sort((u, v) => u[0] - v[0] || u[2] - v[2]);
			let prev;
			for (const [when, v, i] of values) {
				if (off(when)) continue;
				const meets = t.reaches !== undefined ? v >= t.reaches && prev < t.reaches : v <= t.falls && prev > t.falls;
				if (prev !== undefined && meets) fire(cue, 'series', P.played(when), null, 's' + i, {});
				prev = v;
			}
		} else if (t.kind === 'at') {
			if (!off(t.at) && t.at <= scene.time.seconds) fire(cue, 'at', P.played(t.at), null, '@', {});
		} else if (t.kind === 'after') {
			for (const parent of made.get(t.parent) || []) {
				const f = fire(cue, 'after', parent.at, parent.thing, '', {});
				f.key = `${parent.key}>${cue.key}`;
				f.parent = parent.key;
			}
		}
	}
	all.sort(byAt);
	CACHE.set(P, { plan, scene, list: all });
	return all;
}

/* ----------------------------------------------------------------------------------------------------- what sounds and shows at a moment */
const indexOf = new WeakMap();
const cuesOf = (plan) => {
	let m = indexOf.get(plan);
	if (!m) { m = new Map(plan.cues.map((c) => [c.key, c])); indexOf.set(plan, m); }
	return m;
};

/* A sound's share of its gain for how far it is from the listener: all of it within near, near over the distance beyond, the floor from far on. */
const shareOf = (rolloff, distance) => (distance <= rolloff.near ? 1 : distance >= rolloff.far ? rolloff.floor : Math.max(rolloff.floor, rolloff.near / distance));

/**
 * What a moment of a path sounds and shows. Sounds are the scene layer's own mixer entries ({ key, clip, gain, thing, offset, rate, loop }): a one-shot
 * plays from its firing, a looped sound across a span, a fitted one stretched to the cycles of the action. Of one clip the loudest few are heard, the others
 * held. An effect plays the latest firing that put it in play, from its start, and every other effect is hidden.
 * @returns {{ effects: object[], poses: Record<string, { action: string, elapsed: number, loop: boolean, track: string }>, hidden: string[], live: string[], held: string[] }}
 */
function sounding(P, list, plan, a, ctx) {
	const cues = cuesOf(plan), mix = plan.mix, now = P.played(a), pace = ctx.pace === undefined ? paceAt(P, ctx.scene, a) : ctx.pace;
	const heard = [], poses = {}, played = new Map(), live = new Set(), held = new Set();
	const place = (thing) => { const w = ctx.listener && ctx.worldOf ? ctx.worldOf(thing, ctx.state) : null; return w ? Math.hypot(w[0] - ctx.listener[0], w[1] - ctx.listener[1], w[2] - ctx.listener[2]) : null; };
	for (const f of list) {
		if (f.at > now + EPS) break;
		if (f.muted) continue;
		const cue = cues.get(f.cue);
		if (!cue) continue;
		cue.play.forEach((r, i) => {
			const key = `${f.key}#${i}`;
			if (r.kind === 'vfx') {
				const id = r.on ? r.at[r.on] : f.thing && r.at[f.thing], elapsed = a - f.a, seconds = plan.effects[r.effect].seconds;
				if (!id || elapsed < 0 || elapsed >= seconds) return;
				const before = played.get(id);
				if (!before || f.a >= before.f.a) played.set(id, { f, elapsed });
				return;
			}
			const thing = r.from || f.thing;
			if (!thing) return;
			const clip = r.clips.length > 1 ? r.clips[hash(key + '#set') % r.clips.length] : r.clips[0], seconds = plan.clips[clip].seconds;
			let offset, rate, loop = false, gain = r.gain, quantum = null;
			if (r.loop || r.fit) {
				if (f.end === undefined || now >= f.end || now < f.at - EPS) return;
				loop = true;
				if (r.fit) {
					if (!(f.period > 0) || f.zero === undefined) return;
					const scale = seconds / f.period;
					offset = mod(a - f.zero, f.period) * scale; rate = pace * scale;
				} else { offset = mod(a - f.a, seconds); rate = pace; }
			} else {
				const vary = r.vary !== false;
				rate = vary ? 1 + mix.vary.rate * unit(key + '#rate') : 1;
				offset = (now - f.at) * rate;
				if (offset < 0 || offset >= seconds) return;
				if (vary) gain = Math.min(1, r.gain * (1 + mix.vary.gain * unit(key + '#gain')));
			}
			const distance = place(thing);
			let share = distance === null ? 1 : shareOf(mix.rolloff, distance);
			if (loop && distance !== null) { quantum = Math.round(share / mix.rolloff.step); share = Math.min(1, quantum * mix.rolloff.step); }
			heard.push({ f, clip, entry: { key: quantum === null ? key : `${key}~${quantum}`, clip, gain: gain * share, thing, offset, rate, loop } });
		});
	}
	// Of one clip, the loudest few are heard; the rest are held (their firings stay on the sheet).
	const byClip = new Map();
	for (const h of heard) { if (!byClip.has(h.clip)) byClip.set(h.clip, []); byClip.get(h.clip).push(h); }
	const kept = new Set();
	for (const group of byClip.values()) {
		group.slice().sort((u, v) => v.entry.gain - u.entry.gain || (u.entry.key < v.entry.key ? -1 : 1)).forEach((h, k) => { if (k < mix.limit.perClip) kept.add(h); else held.add(h.f.key); });
	}
	const effects = [];
	for (const h of heard) if (kept.has(h)) { effects.push(h.entry); live.add(h.f.key); }
	for (const [id, { f, elapsed }] of played) { poses[id] = { action: 'run', elapsed, loop: false, track: f.key }; live.add(f.key); }
	return { effects, poses, hidden: plan.fxThings.filter((id) => !poses[id]), live: [...live], held: [...held] };
}

/* ----------------------------------------------------------------------------------------------------- the page */
let engine = null;
/** The scene layer's time with the cues in it: each path's at(a) answers the scene's state with its sounds the cues' and its effects posed. */
function wrap(T, scene, settings, plan) {
	const types = (settings && settings.types) || {}, wrapped = new WeakMap();
	/* Where the listener is: the camera's eye once the engine has drawn, else the middle of what the camera frames. */
	const listenerOf = (state) => {
		if (engine && engine.vp && engine.eye && engine.eye.length === 3) return [engine.eye[0], engine.eye[1], engine.eye[2]];
		const frame = (state.focus && state.focus.frame) || [], at = frame.map((id) => footOf(scene, id, state)).filter(Boolean);
		return at.length ? [0, 1, 2].map((i) => at.reduce((s, p) => s + p[i], 0) / at.length) : null;
	};
	const pathOf = (P) => {
		const Q = Object.assign({}, P);
		Q.at = (a) => {
			const state = P.at(a), list = firings(P, scene, types, plan);
			const r = sounding(P, list, plan, a, { scene, state, types, listener: listenerOf(state), worldOf: (id, s) => footOf(scene, id, s), pace: paceAt(P, scene, a) });
			state.effects = r.effects;
			for (const [id, pose] of Object.entries(r.poses)) state.pose[id] = pose;
			for (const id of r.hidden) { state.opacity[id + '|show'] = 0; state.opacity[id + '|rise'] = plan.idle; }
			api.latest = { now: state.now, a, chosen: P.chosen, live: r.live, held: r.held };
			return state;
		};
		return Q;
	};
	return Object.assign({}, T, { path(picked) { const P = T.path(picked); if (!wrapped.has(P)) wrapped.set(P, pathOf(P)); return wrapped.get(P); } });
}

/* In a page: the scene's time is made by the cue layer when the page carries a plan, and the engine is taken hold of once (the camera's eye is its). */
function capture() {
	const GL = typeof window !== 'undefined' && window.SFXSpatialEngine;
	if (!GL || !GL.prototype || typeof GL.prototype.project !== 'function' || GL.prototype.project.cues) return;
	const project = GL.prototype.project;
	GL.prototype.project = Object.assign(function (p) { engine = this; return project.call(this, p); }, { cues: true });
}
function install() {
	if (typeof window === 'undefined' || typeof document === 'undefined' || !window.SFXTimeline) return;
	capture();
	const base = window.SFXTimeline.make;
	if (base.cues) return;
	const make = Object.assign(function (scene, settings) {
		capture();
		const T = base(scene, settings), el = document.querySelector('script[data-sc-plan]');
		if (!el) return T;
		try { return wrap(T, scene, settings, JSON.parse(el.textContent)); } catch (e) { console.error(e); return T; }
	}, { cues: true });
	window.SFXTimeline.make = make;
}

const api = { firings, sounding, wrap, hash, footOf, latest: null };
root.SFXCues = api;
install();
})(typeof window === 'undefined' ? globalThis : window);
