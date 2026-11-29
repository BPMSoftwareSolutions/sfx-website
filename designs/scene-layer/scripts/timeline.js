/* The scene layer's time (designs/scene-layer/scripts/timeline.js): what every thing of a scene does at a moment, and where the camera looks, as a pure
 * function of the scene's data, the layer's house settings, the time and the choices made, with no page and no engine, so the runtime plays it and a
 * check reads it alike. window.SFXTimeline in a page, globalThis.SFXTimeline in Node (import it for its side effect).
 *
 *   const T = SFXTimeline.make(scene, { turnSeconds, dwell, arrive, say, direction, pacing,   // the layer's motion, flow, line, house direction, pacing
 *     ways: { "<thing>/<way>": [[x, y, z], ...] },                                            // the ways its moves follow, in world units
 *     voice: { gap, rate, seconds: { [track index]: seconds }, open: { [track index]: [0..1, ...] } } });   // each spoken line's clip: how long, how open
 *   const P = T.path({ [choice]: option });     // the path a set of choices takes (a choice not given goes the way the scene says)
 *   P.seconds                                   // how long it plays, as played: the scene's time less the options it skips, at its pacing
 *   P.authored(q), P.played(a)                  // a moment as played as a moment of the scene's written time, and back
 *   P.at(a) -> { place, pose, over, voice, effects, dots, lit, reached, active, caption, chapter, focus, values, opacity, printing, now }
 *   P.chapters -> [{ id, title, start (played) }]  P.stops -> [{ choice, at (played) }]  T.choices (the scene's)
 *   P.clashes -> [[track, track]] spoken lines that start together; P.overruns -> [{ chapter, seconds, limit }] chapters past their limit to be heard
 *
 * The scene's time lays every option of every choice out in turn; a path skips the options it does not take, with their tracks, chapters and values.
 * The pacing then sets how fast each stretch plays: a chapter at its own pace over the scene's, and as fast as it must to fit its limit, or the cap
 * every chapter keeps (scene.pacing over the layer's); everything in it, the moves, the actions, the lines, plays at that rate. Then the voices: a
 * spoken line's stretch, to the next spoken line, plays no faster than its clip and the gap after it take, so every voice is heard whole, in step
 * with what it is about, never two at once; at(a).voice is the line being heard and how far into its clip.
 * A move puts its thing on its path at the share its time has run, facing the way the path goes, holding the end; a go takes its thing in a straight
 * line, at its speed, from where it stands when the go starts on the path, then turns it to its face; either plays its action, looping, on the way.
 * An act plays its action from its start, once (holding its last key) or looping. A flow moves a dot along each of its links in step; at the end each
 * link's end plays the arrival action, and the dot stays a moment (dwell). A line's caption shows from its start for its seconds as played, kept within
 * the pacing's least and most and at least as long as its voice, and while the line is said (its voice heard, or, unspoken, its caption shown) the thing
 * that says it plays the line's action (its own, else the layer's say), looping, over what it is doing (over: the joints that action moves take its
 * motion, the rest keep their pose's), and while its voice is heard each joint the layer's say moves (a mouth, syllable by syllable; a head, phrase by
 * phrase) stands as far from home as the voice is loud then (over.set: a share of the way to an end of its range), at home in the pauses. The latest
 * chapter started is the one in force, and each series holds its last value.
 * The camera's focus is the direction's (scene.direction over the layer's): a fixed shot holds; otherwise the first rule with something under way
 * (a line said by a thing, framed with the one it is said to; a flow, framed by its ends; a thing going somewhere; a thing acting), held a while after
 * it ends so the camera does not hop; otherwise the chapter's latest shot. A rule that comes to the front names the first thing it frames (focus.front),
 * whose facing the camera's azimuth is measured from. Of two tracks on one thing, the later started decides. Nothing here knows
 * what a thing is.
 */
(function (root) {
'use strict';
const DEG = 180 / Math.PI, EPS = 1e-9;
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lerp = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const heading = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]) * DEG;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/* The shorter way round from one heading to another, a share u of the way. */
const turnTo = (a, b, u) => { const d = ((((b - a) % 360) + 540) % 360) - 180; return a + d * Math.min(1, Math.max(0, u)); };
/* A path measured once: its points and how far along it each one stands. */
const prepare = (points) => {
	const lengths = [0];
	for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + gap(points[i - 1], points[i]));
	return { points, lengths, total: lengths[lengths.length - 1] };
};
/* Where a path is, s along it, and the way it goes there. */
const along = (path, s) => {
	const d = Math.max(0, Math.min(path.total, s)), P = path.points, L = path.lengths;
	let i = 1;
	while (i < P.length - 1 && L[i] < d) i++;
	const a = P[i - 1], b = P[i], seg = L[i] - L[i - 1], k = seg ? (d - L[i - 1]) / seg : 0;
	return { at: lerp(a, b, k), facing: heading(a, b) };
};
/* The distance along a polyline where it reaches a sensing plane. An endpoint belongs to the
 * incoming segment, so two adjacent segments cannot acknowledge the same passage twice. */
function planeCrossings(path, axis, level) {
	const crossings = [];
	for (let i = 1; i < path.points.length; i++) {
		const from = path.points[i - 1][axis], to = path.points[i][axis];
		if (!((from < level && level <= to) || (from > level && level >= to))) continue;
		const fraction = (level - from) / (to - from);
		const distance = path.lengths[i - 1] + fraction * (path.lengths[i] - path.lengths[i - 1]);
		crossings.push(distance / path.total);
	}
	return crossings;
}
const unique = (list) => Array.from(new Set(list));

function make(scene, settings) {
	const S = settings || {}, turnSeconds = S.turnSeconds || 0.45, dwell = S.dwell || 0, arrive = S.arrive || null, lineAction = (S.say && S.say.action) || null;
	// How long each spoken line's clip lasts, by the line's place among the scene's tracks, and the gap left after a voice.
	const clipSeconds = (S.voice && S.voice.seconds) || {}, voiceGap = (S.voice && S.voice.gap) || 0, voiced = (x) => clipSeconds[x.i] || 0;
	// How loud each spoken line's voice is, moment by moment (its clip's open, so many moments a second), and the joints the voice moves. A joint takes
	// the voice t seconds into the clip: between two moments, the share of the way from one to the next; one that follows the phrase, the mean of the
	// voice over its smooth seconds around the moment.
	const opens = (S.voice && S.voice.open) || {}, openRate = (S.voice && S.voice.rate) || 0, moves = (S.say && S.say.moves) || [];
	const levelAt = (x, t, smooth) => {
		const v = opens[x.i];
		if (!v || !v.length || !openRate) return null;
		const at = (f) => { const k = Math.min(v.length - 1, Math.max(0, Math.floor(f))), u = Math.min(1, Math.max(0, f - k)); return k + 1 < v.length ? v[k] + (v[k + 1] - v[k]) * u : v[k]; };
		const f = Math.max(0, t * openRate), half = (smooth || 0) * openRate / 2;
		let sum = 0, n = 0;
		for (let d = -half; d <= half + 1e-9; d += 1) { sum += at(f + d); n += 1; }
		return sum / n;
	};
	// The scene's own direction and pacing, member by member over the layer's house ones.
	const direction = Object.assign({ rules: [], glide: 0.9, hold: 0.6 }, S.direction || {}, scene.direction || {});
	const pacing = Object.assign({ pace: 1, chapters: {}, chapterMax: null, lines: null }, S.pacing || {}, scene.pacing || {});
	// The scene's own paths, and the ways of things its moves follow (a road's lane), as the caller hands them in, in world units by "<thing>/<way>".
	const paths = new Map((scene.paths || []).map((p) => [p.id, prepare(p.points)]));
	for (const [key, points] of Object.entries(S.ways || {})) paths.set('way:' + key, prepare(points));
	const routeOf = (x) => paths.get(x.path !== undefined ? x.path : 'way:' + x.along.thing + '/' + x.along.way);
	const links = new Map((scene.links || []).map((l) => [l.id, l]));
	const things = new Map(scene.things.map((t) => [t.id, t]));
	const actionSounds = new Map(), arrivalSounds = new Map(), clips = S.effects || {};
	for (const [id, binding] of (scene.effects || []).entries()) {
		const on = binding.link ? arrivalSounds : actionSounds;
		const key = binding.link || binding.object + '/' + binding.action;
		const list = on.get(key) || [];
		list.push({ id, ...binding, seconds: clips[binding.clip].seconds });
		on.set(key, list);
	}
	const indexed = scene.tracks.map((x, i) => Object.assign({ i }, x));
	const crossingTracks = indexed.filter(x => x.on);
	const tracks = indexed.filter(x => x.start !== undefined).sort((a, b) => a.start - b.start || a.i - b.i);
	// Geometry belongs to the station and the way. A move provides the clock and the identity.
	const stations = (scene.passages || []).map((p, i) => {
		const route = paths.get('way:' + p.along.thing + '/' + p.along.way);
		return { ...p, fractions: route ? planeCrossings(route, ['x', 'y', 'z'].indexOf(p.axis), S.planes[i]) : [] };
	});
	const choices = scene.choices || [];
	const options = choices.map((c) => ({ id: c.id, cuts: [...c.options].sort((a, b) => a.from - b.from) }));
	const editorialChoices = (a, selected) => Object.fromEntries(options.map(({ id, cuts }) =>
		[id, selected[id] ?? (cuts.findLast((cut) => cut.from <= a) ?? cuts[0]).id]));
	const series = (scene.series || []).map((s) => ({ id: s.id, values: s.values.slice().sort((a, b) => a[0] - b[0]) }));
	const chapters = (scene.chapters || []).slice().sort((a, b) => a.start - b.start);
	const kept = new Map();

	function path(picked) {
		const chosen = Object.fromEntries(choices.map((c) => [c.id, (picked && picked[c.id]) || c.chosen]));
		const key = JSON.stringify(chosen);
		if (kept.has(key)) return kept.get(key);
		const skips = choices.flatMap((c) => c.options.filter((o) => o.id !== chosen[c.id]).map((o) => [o.from, o.to])).sort((a, b) => a[0] - b[0]);
		const off = (a) => skips.some(([f, t]) => a >= f - EPS && a < t - EPS);
		// The path's own time: the scene's written time less the options it skips.
		const onPath = (a) => { let p = a; for (const [f, t] of skips) { if (t <= a + EPS) p -= t - f; else if (f < a) p -= a - f; } return p; };
		const offPath = (p) => { let a = p; for (const [f, t] of skips) { if (f <= a + EPS) a += t - f; else break; } return a; };
		const length = onPath(scene.time.seconds);
		const on = tracks.filter((x) => !off(x.start));
		const passages = [];
		if (stations.length) {
			const movements = on.filter((x) => x.move || x.go);
			for (const move of movements) {
				if (!move.along) continue;
				const next = movements.find((x) => x !== move && (x.start > move.start || (x.start === move.start && x.i > move.i)) && (x.move || x.go) === move.move);
				for (const [index, station] of stations.entries()) {
					if (move.along.thing !== station.along.thing || move.along.way !== station.along.way) continue;
					for (const [crossing, fraction] of station.fractions.entries()) {
						const start = move.start + move.seconds * fraction;
						if (start > scene.time.seconds || off(start) || (next && start > next.start + EPS)) continue;
						const key = 'passage/' + move.i + '/' + index + '/' + crossing;
						passages.push({ station: station.station, mover: move.move, start, key });
						for (const [r, response] of station.responses.entries()) {
							if (!response.mover || response.mover === move.move) on.push({ ...response, start, i: key + '/' + r });
						}
					}
				}
			}
			passages.sort((a, b) => a.start - b.start);
			for (const track of crossingTracks) {
				const event = passages.find(p => p.station === track.on.cross && p.mover === track.on.mover);
				if (event) on.push({ ...track, start: event.start });
			}
			on.sort((a, b) => a.start - b.start);
		}
		const zoomCues = on.filter(x => x.zoomBy !== undefined).map(x => ({ ...x, start: onPath(x.start) }));
		const chaptersOn = chapters.filter((c) => !off(c.start));
		// The pacing: each stretch of the path plays at its rate, the time before the first chapter at the scene's pace.
		let pieces = [];
		const starts = chaptersOn.map((c) => onPath(c.start));
		for (let k = -1; k < chaptersOn.length; k++) {
			const p0 = k < 0 ? 0 : starts[k], p1 = k + 1 < chaptersOn.length ? starts[k + 1] : length;
			if (p1 - p0 <= EPS) continue;
			const own = k < 0 ? {} : pacing.chapters[chaptersOn[k].id] || {}, limit = k < 0 ? null : own.limit || pacing.chapterMax;
			let rate = pacing.pace * (own.pace || 1);
			if (limit && (p1 - p0) / rate > limit) rate = (p1 - p0) / limit;
			pieces.push({ p0, p1, rate, chapter: k < 0 ? null : chaptersOn[k].id, limit });
		}
		// The voices: a spoken line's stretch, from its start to the next spoken line's (or the path's end), plays no faster than its voice is heard and
		// the gap after it; where it would play faster, everything in it plays that much slower, so a line is never cut off and stays with what it is
		// about. Two spoken lines that start together cannot both be heard (clashes).
		const spoken = on.filter((x) => x.say !== undefined && voiced(x) > 0), marks = spoken.map((x) => onPath(x.start)), clashes = [];
		if (spoken.length) {
			const cut = [];
			for (const s of pieces) {
				let a = s.p0;
				for (const m of marks) if (m > a + EPS && m < s.p1 - EPS) { cut.push(Object.assign({}, s, { p0: a, p1: m })); a = m; }
				cut.push(Object.assign({}, s, { p0: a }));
			}
			pieces = cut;
			spoken.forEach((x, j) => {
				const next = j + 1 < spoken.length, a = marks[j], b = next ? marks[j + 1] : length, need = voiced(x) + (next ? voiceGap : 0);
				if (b - a <= EPS) { if (next) clashes.push([x, spoken[j + 1]]); return; }
				const inside = pieces.filter((s) => s.p0 >= a - EPS && s.p1 <= b + EPS), takes = inside.reduce((t, s) => t + (s.p1 - s.p0) / s.rate, 0);
				if (takes < need) for (const s of inside) s.rate *= takes / need;
			});
		}
		const stretches = [];
		let q = 0;
		for (const s of pieces) { const d = (s.p1 - s.p0) / s.rate; stretches.push(Object.assign(s, { q0: q, q1: q + d })); q += d; }
		const total = q;
		// A chapter that plays past its limit so that its lines are heard whole.
		const overruns = [];
		for (const c of chaptersOn) {
			const own = stretches.filter((s) => s.chapter === c.id), seconds = own.reduce((t, s) => t + s.q1 - s.q0, 0), limit = own.length ? own[0].limit : null;
			if (limit && seconds > limit + 1e-6) overruns.push({ chapter: c.id, seconds, limit });
		}
		const toPlay = (p) => { for (const s of stretches) if (p <= s.p1 + EPS) return s.q0 + (clamp(p, s.p0, s.p1) - s.p0) / s.rate; return total; };
		const toPath = (v) => { for (const s of stretches) if (v <= s.q1 + EPS) return s.p0 + (clamp(v, s.q0, s.q1) - s.q0) * s.rate; return length; };
		const played = (a) => toPlay(onPath(a));
		const authored = (v) => offPath(toPath(v));
		const signals = new Map();
		if (arrivalSounds.size) for (const x of on) if (x.flow) {
			const at = played(x.start + x.seconds);
			const arrivals = x.flow.flatMap((id) => (arrivalSounds.get(id) || []).map((sound) => ({
				...sound, at, thing: links.get(id).to, key: x.i + '/' + sound.id
			})));
			if (arrivals.length) signals.set(x, arrivals);
		}
		// Where each thing stands as each go starts on this path, and so how long the go takes: walked through once, in order.
		const where = new Map(scene.things.map((t) => [t.id, { at: t.at, facing: t.facing || 0 }]));
		const legs = new Map();
		for (const x of on) {
			if (x.go !== undefined) {
				const from = where.get(x.go), dist = gap(from.at, x.to), travel = dist > 1e-6 ? heading(from.at, x.to) : from.facing;
				legs.set(x, { from: from.at, seconds: dist / x.speed, travel });
				where.set(x.go, { at: x.to, facing: x.face === undefined ? travel : x.face });
			} else if (x.move !== undefined) { const p = routeOf(x); where.set(x.move, along(p, p.total)); }
		}
		// Each line said: when it shows and for how long, as played, within the pacing's bounds; and the one it is said to, the last other thing that
		// spoke in its chapter.
		const chapterOf = (a) => { let c = null; for (const x of chaptersOn) if (x.start <= a + EPS) c = x; return c ? c.id : ''; };
		const lines = new Map(), heard = new Map();
		for (const x of on) {
			if (x.say === undefined) continue;
			const q0 = played(x.start), long = played(x.start + x.seconds) - q0, ch = chapterOf(x.start), before = heard.get(ch) || [], voice = voiced(x);
			const listener = x.who ? before.slice().reverse().find((w) => w !== x.who) || null : null;
			// Its caption shows its seconds as played, within the pacing's bounds, and at least as long as its voice is heard.
			lines.set(x, { q0, shows: Math.max(pacing.lines ? clamp(long, pacing.lines.min, pacing.lines.max) : long, voice), listener, voice });
			if (x.who) heard.set(ch, before.concat(x.who));
		}
		// The shots, and what each rule of the direction turns the camera to, as played: when it starts, until when it holds, and what it frames.
		const shots = on.filter((x) => x.shot !== undefined).map((x) => ({ x, q0: played(x.start), q1: x.seconds ? played(x.start + x.seconds) : Infinity, key: 'shot:' + x.i }));
		const events = direction.rules.map((r, n) => {
			const hold = r.hold === undefined ? direction.hold : r.hold, also = r.also || [], out = [];
			for (const x of on) {
				let q0, q1, frame;
				if (r.on === 'say' && x.say !== undefined && x.who) { const L = lines.get(x); q0 = L.q0; q1 = L.q0 + L.shows; frame = [x.who].concat(r.listener && L.listener ? [L.listener] : []); }
				else if (r.on === 'flow' && x.flow !== undefined) { q0 = played(x.start); q1 = played(x.start + x.seconds + dwell); frame = x.flow.flatMap((id) => [links.get(id).from, links.get(id).to]); }
				else if (r.on === 'go' && x.go !== undefined) { q0 = played(x.start); q1 = played(x.start + legs.get(x).seconds); frame = [x.go]; }
				else if (r.on === 'act' && x.act !== undefined) { q0 = played(x.start); q1 = q0; frame = [x.act]; }
				else continue;
				out.push({ q0, q1: q1 + hold, frame: unique(frame.concat(also)), key: 'rule:' + n + ':' + x.i });
			}
			// A shot holds until the next of its rule takes over when that comes sooner than the camera could glide to the whole: it never sets off
			// for home and turns straight back (a flow whose pause between steps outlasts its hold zoomed out and in at every step).
			const glide = r.glide === undefined ? direction.glide : r.glide;
			out.sort((a, b) => a.q0 - b.q0);
			for (let k = 0; k + 1 < out.length; k++) {
				const gap = out[k + 1].q0 - out[k].q1;
				if (gap > -EPS && gap < glide) out[k].q1 = out[k + 1].q0 + EPS;
			}
			return { rule: r, list: out };
		});
		const focusAt = (v) => {
			let shot = null;
			for (const s of shots) if (s.q0 <= v + EPS && v < s.q1) shot = s;
			const fromShot = shot ? { frame: shot.x.shot, view: shot.x.view, zoom: shot.x.zoom || 1, orbit: shot.x.orbit || 0, glide: shot.x.glide === undefined ? direction.glide : shot.x.glide, since: shot.q0, key: shot.key, front: null } : null;
			// A move changes magnification at an even rate (equal ratios in equal times), so a push from a wide frame to a close one neither
			// rushes off the wide end nor crawls into the close one.
			if (shot && shot.x.endZoom !== undefined) {
				const progress = Math.max(0, Math.min(1, (v - shot.q0) / (shot.q1 - shot.q0)));
				fromShot.zoom *= Math.pow(shot.x.endZoom / fromShot.zoom, progress);
			}
			if (shot && shot.x.fixed) return fromShot;
			for (const { rule, list } of events) {
				let ev = null;
				for (const e of list) if (e.q0 <= v + EPS && v < e.q1 && (!ev || e.q0 >= ev.q0)) ev = e;
				if (ev) return { frame: ev.frame, view: rule.view || (shot ? shot.x.view : null), zoom: rule.zoom || 1, orbit: rule.orbit || 0, glide: rule.glide === undefined ? direction.glide : rule.glide, since: ev.q0, key: ev.key, front: rule.front ? ev.frame[0] : null };
			}
			return fromShot;
		};
		const P = {
			chosen,
			seconds: total,
			authored,
			played,
			chapters: chaptersOn.map((c) => ({ id: c.id, title: c.title, start: played(c.start) })),
			stops: choices.map((c) => ({ choice: c, at: played(Math.min(...c.options.map((o) => o.from))) })),
			passages,
			narration: on.filter(x => x.say !== undefined),
			clashes,
			overruns,
			at(a) {
				const place = {}, pose = {}, over = {}, dots = [], lit = new Set(), reached = new Set(), active = new Set(), values = {}, opacity = {}, printing = {}, inserts = {}, effects = [], now = played(a);
				let caption = null, chapter = null, said = -Infinity, voice = null, sounded = -Infinity;
				for (const x of on) {
					if (x.start > a + EPS) break;
					// A moment a hair before a start (where a played clock's sums land) counts as the start: never a time before it, which a move that goes
					// nowhere would divide by its length of nothing.
					const run = Math.max(0, a - x.start);
					if (x.insert !== undefined) {
						if (run < x.seconds) inserts[x.insert] = { asset: x.asset, elapsed: inserts[x.insert]?.elapsed ?? run, remaining: x.seconds - run };
						else delete inserts[x.insert];
					} else if (x.print !== undefined) {
						printing[x.print + '|' + x.face] = Object.assign({ track: x.i, show: x.show, asset: x.asset }, x.words !== undefined ? { words: x.words } : {}, x.said ? { said: true } : {});
					} else if (x.fade !== undefined || x.tween !== undefined) {
						// An artwork's fade, by its face; a thing's channel (show, rise, draw), by its name: each where the latest on the path leaves it.
						const u = Math.min(1, run / x.seconds);
						const t = x.easing === 'smooth' ? u * u * (3 - 2 * u) : u;
						opacity[x.fade !== undefined ? x.fade + '|' + x.face : x.tween + '|' + x.channel] = x.from + (x.to - x.from) * t;
					} else if (x.move !== undefined) {
						const p = routeOf(x), u = Math.min(1, run / x.seconds);
						place[x.move] = along(p, u * p.total);
						if (x.action && u < 1) pose[x.move] = { action: x.action, elapsed: run, loop: true, track: x.i };
						else if (x.action && pose[x.move] && pose[x.move].action === x.action) delete pose[x.move];
					} else if (x.go !== undefined) {
						const L = legs.get(x);
						if (L.seconds > 0 && run < L.seconds) {
							place[x.go] = { at: lerp(L.from, x.to, run / L.seconds), facing: L.travel };
							if (x.action) pose[x.go] = { action: x.action, elapsed: run, loop: true, track: x.i };
						} else {
							place[x.go] = { at: x.to, facing: turnTo(L.travel, x.face === undefined ? L.travel : x.face, (run - L.seconds) / turnSeconds) };
							if (x.action && pose[x.go] && pose[x.go].action === x.action) delete pose[x.go];
						}
					} else if (x.act !== undefined) pose[x.act] = { action: x.action, elapsed: run, loop: x.repeat === 'loop', track: x.i };
					else if (x.flow !== undefined) {
						const u = Math.min(1, run / x.seconds);
						for (const id of x.flow) {
							const l = links.get(id);
							lit.add(l.from);
							if (u >= 1) { lit.add(l.to); reached.add(id); if (arrive) pose[l.to] = { action: arrive, elapsed: run - x.seconds, loop: false, track: x.i }; }
							if (run <= x.seconds + dwell) { dots.push({ link: id, u }); active.add(id); }
						}
						for (const sound of signals.get(x) || []) {
							const offset = now - sound.at;
							if (offset >= -EPS && offset < sound.seconds) effects.push({
								key: sound.key, clip: sound.clip, gain: sound.gain, thing: sound.thing, offset: Math.max(0, offset), rate: 1, loop: false
							});
						}
					} else if (x.say !== undefined) {
						// A line is said while its voice is heard, or, unspoken, while its caption shows.
						const L = lines.get(x), showing = now < L.q0 + L.shows, saying = L.voice ? now < L.q0 + L.voice : showing, action = x.action || lineAction;
						if (showing && L.q0 >= said) { caption = { by: x.by, text: x.say, who: x.who || null, line: x.i }; said = L.q0; }
						// The speaker plays the line's action over what it is doing; while the line's voice is heard, each joint the voice moves stands as far
						// from home as the voice is loud (set: a share of the way to an end of its range), so a mouth shuts in the pauses and opens with the
						// words, and a head rises with the phrase and settles.
						let set = null;
						if (saying && x.who && L.voice) for (const m of moves) {
							const level = levelAt(x, Math.max(0, now - L.q0), m.smooth);
							if (level !== null) (set = set || {})[m.joint] = m.reach * level;
						}
						if (saying && x.who && (action || set)) over[x.who] = Object.assign({ action: action || null, elapsed: run, loop: true }, set ? { set } : {});
						if (L.voice && saying && L.q0 >= sounded) { voice = { line: x.i, at: Math.max(0, now - L.q0), seconds: L.voice }; sounded = L.q0; }
					}
				}
				if (actionSounds.size) {
					const pace = (stretches.find((s) => now < s.q1) || stretches.at(-1)).rate;
					for (const [thing, p] of Object.entries(pose)) {
						const object = things.get(thing).object, sounds = actionSounds.get(object + '/' + p.action);
						if (!sounds) continue;
						const duration = S.types[object].rig.actions[p.action].seconds;
						if (!p.loop && p.elapsed >= duration) continue;
						for (const sound of sounds) {
							const cycle = sound.mode === 'hit' && p.loop ? Math.floor(p.elapsed / duration) : 0;
							const scale = sound.mode === 'cycle' ? sound.seconds / duration : 1;
							const loop = sound.mode !== 'hit';
							const elapsed = (p.elapsed - cycle * duration) * scale;
							if (!loop && elapsed >= sound.seconds) continue;
							effects.push({
								key: thing + '/' + p.track + '/' + sound.id + '/' + cycle, clip: sound.clip, gain: sound.gain, thing,
								offset: loop ? elapsed % sound.seconds : elapsed, rate: pace * scale, loop
							});
						}
					}
				}
				for (const c of chaptersOn) if (c.start <= a + EPS) chapter = c;
				for (const s of series) for (const [t, v] of s.values) { if (t > a + EPS) break; if (!off(t)) values[s.id] = v; }
				const focus = focusAt(now);
				if (focus && zoomCues.length) {
					const time = onPath(a);
					let factor = 1;
					for (const cue of zoomCues) {
						const elapsed = time - cue.start;
						if (elapsed <= -cue.lead || elapsed >= cue.hold + cue.release) continue;
						const u = Math.min(1, 1 + elapsed / cue.lead, 1 - (elapsed - cue.hold) / cue.release);
						const eased = u * u * (3 - 2 * u);
						factor = Math.max(factor, Math.pow(cue.zoomBy, eased));
					}
					focus.zoom *= factor;
				}
				return { place, pose, over, voice, effects, dots, lit, reached, active, caption, chapter, focus, values, opacity, printing, inserts, now };
			},
		};
		kept.set(key, P);
		return P;
	}
	return { seconds: scene.time.seconds, loop: scene.time.loop, choices, direction, pacing, editorialChoices, path };
}
root.SFXTimeline = { make, prepare, along, turnTo };
})(typeof window === 'undefined' ? globalThis : window);
