/* The scene layer's time (designs/scene-layer/scripts/timeline.js): what every thing of a scene does at a moment, as a pure function of the scene's
 * data, the time and the choices made, with no page and no engine, so the runtime plays it and a check reads it alike. window.SFXTimeline in a page,
 * globalThis.SFXTimeline in Node (import it for its side effect).
 *
 *   const T = SFXTimeline.make(scene, { turnSeconds, dwell, arrive });   // the layer's motion and flow settings
 *   const P = T.path({ [choice]: option });     // the path a set of choices takes (a choice not given goes the way the scene says)
 *   P.seconds                                   // how long it plays: the scene's time less the options it skips
 *   P.authored(p), P.played(a)                  // a moment of play as a moment of the scene's time, and back
 *   P.at(a) -> { place, pose, dots, lit, reached, active, caption, chapter, shot, values }
 *   P.chapters -> [{ id, title, start (play) }]  P.stops -> [{ choice, at (play) }]  T.choices (the scene's)
 *
 * The scene's time lays every option of every choice out in turn; a path skips the options it does not take, with their tracks, chapters and values.
 * A move puts its thing on its path at the share its time has run, facing the way the path goes, holding the end; a go takes its thing in a straight
 * line, at its speed, from where it stands when the go starts on the path, then turns it to its face; either plays its action, looping, on the way.
 * An act plays its action from its start, once (holding its last key) or looping. A flow moves a dot along each of its links in step; at the end each
 * link's end plays the arrival action, and the dot stays a moment (dwell). A say shows its caption for its seconds; the latest chapter and shot
 * started are the ones in force, and each series holds its last value. Of two tracks on one thing, the later started decides. Nothing here knows what
 * a thing is.
 */
(function (root) {
'use strict';
const DEG = 180 / Math.PI, EPS = 1e-9;
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lerp = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const heading = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]) * DEG;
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

function make(scene, settings) {
	const S = settings || {}, turnSeconds = S.turnSeconds || 0.45, dwell = S.dwell || 0, arrive = S.arrive || null;
	const paths = new Map((scene.paths || []).map((p) => [p.id, prepare(p.points)]));
	const links = new Map((scene.links || []).map((l) => [l.id, l]));
	const tracks = scene.tracks.map((x, i) => Object.assign({ i }, x)).sort((a, b) => a.start - b.start || a.i - b.i);
	const choices = scene.choices || [];
	const series = (scene.series || []).map((s) => ({ id: s.id, values: s.values.slice().sort((a, b) => a[0] - b[0]) }));
	const chapters = (scene.chapters || []).slice().sort((a, b) => a.start - b.start);
	const kept = new Map();

	function path(picked) {
		const chosen = Object.fromEntries(choices.map((c) => [c.id, (picked && picked[c.id]) || c.chosen]));
		const key = JSON.stringify(chosen);
		if (kept.has(key)) return kept.get(key);
		const skips = choices.flatMap((c) => c.options.filter((o) => o.id !== chosen[c.id]).map((o) => [o.from, o.to])).sort((a, b) => a[0] - b[0]);
		const off = (a) => skips.some(([f, t]) => a >= f - EPS && a < t - EPS);
		const authored = (p) => { let a = p; for (const [f, t] of skips) { if (f <= a + EPS) a += t - f; else break; } return a; };
		const played = (a) => { let p = a; for (const [f, t] of skips) { if (t <= a + EPS) p -= t - f; else if (f < a) p -= a - f; } return p; };
		const on = tracks.filter((x) => !off(x.start));
		// Where each thing stands as each go starts on this path, and so how long the go takes: walked through once, in order.
		const where = new Map(scene.things.map((t) => [t.id, { at: t.at, facing: t.facing || 0 }]));
		const legs = new Map();
		for (const x of on) {
			if (x.go !== undefined) {
				const from = where.get(x.go), dist = gap(from.at, x.to), travel = dist > 1e-6 ? heading(from.at, x.to) : from.facing;
				legs.set(x, { from: from.at, seconds: dist / x.speed, travel });
				where.set(x.go, { at: x.to, facing: x.face === undefined ? travel : x.face });
			} else if (x.move !== undefined) { const p = paths.get(x.path); where.set(x.move, along(p, p.total)); }
		}
		const P = {
			chosen,
			seconds: played(scene.time.seconds),
			authored,
			played,
			chapters: chapters.filter((c) => !off(c.start)).map((c) => ({ id: c.id, title: c.title, start: played(c.start) })),
			stops: choices.map((c) => ({ choice: c, at: played(Math.min(...c.options.map((o) => o.from))) })),
			at(a) {
				const place = {}, pose = {}, dots = [], lit = new Set(), reached = new Set(), active = new Set(), values = {};
				let caption = null, shot = null, chapter = null;
				for (const x of on) {
					if (x.start > a + EPS) break;
					// A moment a hair before a start (where a played clock's sums land) counts as the start: never a time before it, which a move that goes
					// nowhere would divide by its length of nothing.
					const run = Math.max(0, a - x.start);
					if (x.move !== undefined) {
						const p = paths.get(x.path), u = Math.min(1, run / x.seconds);
						place[x.move] = along(p, u * p.total);
						if (x.action && u < 1) pose[x.move] = { action: x.action, elapsed: run, loop: true };
						else if (x.action && pose[x.move] && pose[x.move].action === x.action) delete pose[x.move];
					} else if (x.go !== undefined) {
						const L = legs.get(x);
						if (L.seconds > 0 && run < L.seconds) {
							place[x.go] = { at: lerp(L.from, x.to, run / L.seconds), facing: L.travel };
							if (x.action) pose[x.go] = { action: x.action, elapsed: run, loop: true };
						} else {
							place[x.go] = { at: x.to, facing: turnTo(L.travel, x.face === undefined ? L.travel : x.face, (run - L.seconds) / turnSeconds) };
							if (x.action && pose[x.go] && pose[x.go].action === x.action) delete pose[x.go];
						}
					} else if (x.act !== undefined) pose[x.act] = { action: x.action, elapsed: run, loop: x.repeat === 'loop' };
					else if (x.flow !== undefined) {
						const u = Math.min(1, run / x.seconds);
						for (const id of x.flow) {
							const l = links.get(id);
							lit.add(l.from);
							if (u >= 1) { lit.add(l.to); reached.add(id); if (arrive) pose[l.to] = { action: arrive, elapsed: run - x.seconds, loop: false }; }
							if (run <= x.seconds + dwell) { dots.push({ link: id, u }); active.add(id); }
						}
					} else if (x.say !== undefined) { if (run < x.seconds) caption = { by: x.by, text: x.say, who: x.who || null }; }
					else if (x.shot !== undefined) shot = { frame: x.shot, view: x.view };
				}
				for (const c of chapters) if (c.start <= a + EPS && !off(c.start)) chapter = c;
				for (const s of series) for (const [t, v] of s.values) { if (t > a + EPS) break; if (!off(t)) values[s.id] = v; }
				return { place, pose, dots, lit, reached, active, caption, chapter, shot, values };
			},
		};
		kept.set(key, P);
		return P;
	}
	return { seconds: scene.time.seconds, loop: scene.time.loop, choices, path };
}
root.SFXTimeline = { make, prepare, along, turnTo };
})(typeof window === 'undefined' ? globalThis : window);
