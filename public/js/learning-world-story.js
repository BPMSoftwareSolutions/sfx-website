/* The episode's story as a pure function of its time, written once for every page that plays it (scene.html and every stage page; their
 * controllers scripts/scene.js and scripts/episode.js only draw what it says). From window.SFXBusinessWorld: the beat at a moment; the dots on
 * a list of timed flow steps (one per edge of a step under way, so a fork's dots move in sync), the nodes they have reached and the action each
 * plays from the moment the dot arrived; where each cast member and each machine stands (walking or driving from mark to mark from the beat's walkAt,
 * facing the way they go, then turning to the mark's facing; a character at the stage's walk, a machine at its move) and the action they play; the frame of a step; and the line being said. No DOM, no clock of its own.
 *
 * A decision can branch the story: an option's beats (decisions[].options[].plays) play only when it is chosen. timeline() lays the beats out on
 * the path a set of choices takes, and an unchosen option's beats are skipped: they take no time, move no one and are never the beat playing.
 * Node reads the same function (scripts/world.mjs), so the pages and the checks lay the story out once.
 *
 *   const story = window.SFXStory.make(window.SFXBusinessWorld);       // on window.SFXBusinessWorld.timeline, the story's own path
 *   const T = window.SFXStory.timeline(episode, stage, { [decisionId]: optionId });   // the path a learner's choices take
 *   window.SFXStory.make({ ...world, timeline: T })
 *   story.beatAt(t)  story.castState(i, local)  story.homes()  story.flowState(story.steps, t)  story.stepFrame(steps, t)  story.lineAt(i, local)
 *   story.markAt(markId)  story.toLayout([x, z]) (the flat drawing's own units)  story.nameOf(speakerId)  story.captionOf(line) */
(function (root) {
'use strict';
const RAD = 180 / Math.PI;

/* Each beat's start and end and each of its flow steps', in seconds from the episode's start, on the path the choices take; a decision not
 * given goes the way the story takes it (its chosen). A skipped beat starts and ends where the path is, has no steps and says skipped. */
function timeline(E, S, choices) {
	const pick = {};
	for (const d of E.decisions) if (d.chosen) pick[d.id] = d.chosen;
	Object.assign(pick, choices || {});
	const off = new Set();
	for (const d of E.decisions) for (const o of d.options) if (o.plays && o.id !== pick[d.id]) for (const id of o.plays) off.add(id);
	let t = 0;
	const beats = E.beats.map((b, n) => {
		const start = t, skipped = off.has(b.id);
		if (skipped) return { id: b.id, n: n + 1, start, end: start, steps: [], skipped: true };
		t += b.seconds;
		const steps = (b.steps ? b.steps.edges : []).map((edges, k) => {
			const s = b.steps.at + k * (S.dots.stepSeconds + S.dots.dwell);
			return { edges, start: start + s, end: start + s + S.dots.stepSeconds };
		});
		return { id: b.id, n: n + 1, start, end: t, steps };
	});
	return { beats, seconds: t, choices: pick };
}
/* The shorter way round from one heading to another. */
const turnTo = (a, b, u) => { const d = ((((b - a) % 360) + 540) % 360) - 180; return a + d * Math.min(1, Math.max(0, u)); };

function make(W) {
	const E = W.episode, T = W.timeline, S = W.stage;
	const beats = E.beats, tb = T.beats, edgeOf = new Map(W.view.edges.map((e) => [e.id, e])), steps = tb.flatMap((b) => b.steps);
	const chars = new Map(W.cast.characters.map((c) => [c.id, c]));
	const nameOf = (id) => (chars.has(id) ? chars.get(id).name : S.speakers[id].label);
	const beatAt = (time) => { let i = 0; tb.forEach((b, k) => { if (!b.skipped && b.start <= time + 1e-9) i = k; }); return i; };
	/* The beats on the path, in order, and where beat i stands among them (k of n). */
	const played = tb.filter((b) => !b.skipped).map((b) => b.n - 1);
	const placeOf = (i) => ({ k: played.indexOf(i) + 1, n: played.length });

	// Where a node stands on the floor, as the stage places it: its box's centre, from the middle of the view's content, in world units.
	const U = W.catalog.world.unit, VC = W.view.content, cx = VC[0] + VC[2] / 2, cy = VC[1] + VC[3] / 2;
	const nodeXZ = new Map(W.view.nodes.map((n) => [n.id, [(n.box[0] + n.box[2] / 2 - cx) / U, (n.box[1] + n.box[3] / 2 - cy) / U]]));
	const marks = new Map(E.scene.marks.map((m) => [m.id, m]));
	const markAt = (id) => { const m = marks.get(id), p = nodeXZ.get(m.node); return { at: [p[0] + m.offset[0], p[1] + m.offset[1]], facing: m.facing }; };
	const toLayout = (at) => [at[0] * U + cx, at[1] * U + cy];

	// The mark each cast member and each machine stands on as each beat begins, and how each travels: a character walks, a machine moves.
	// A part of the scene the beats move or give an action to (a robot that receives its tasks, drives to the shelves and breaks down) is an
	// actor too: it starts on the mark on its own cell (no offset) and travels at the machines' gait.
	const nodeIds = new Set(W.view.nodes.map((n) => n.id));
	const parts = Array.from(new Set(beats.flatMap((b) => [...Object.keys(b.blocking || {}), ...(b.actions || []).map((a) => a.who)]).filter((id) => nodeIds.has(id))));
	const ownMark = (id) => (E.scene.marks.find((m) => m.node === id && !m.offset[0] && !m.offset[1]) || {}).id;
	const machines = E.machines || [], castIds = [...E.cast.map((c) => c.character), ...machines.map((m) => m.id), ...parts], marksAt = [];
	const gait = new Map([...E.cast.map((c) => [c.character, S.walk]), ...machines.map((m) => [m.id, S.move]), ...parts.map((id) => [id, S.move])]);
	const homeOf = new Map([...E.cast.map((c) => [c.character, c.home]), ...machines.map((m) => [m.id, m.home]), ...parts.map((id) => [id, ownMark(id)])]);
	let standing = Object.fromEntries(castIds.map((id) => [id, homeOf.get(id)]));
	beats.forEach((b, k) => { marksAt.push(Object.assign({}, standing)); if (!tb[k].skipped) standing = Object.assign({}, standing, b.blocking || {}); });

	function castState(i, local) {
		const b = beats[i], state = {};
		for (const id of castIds) {
			let A = markAt(marksAt[i][id]);
			const G = gait.get(id);
			const journey = b.journeys?.[id] ?? (b.blocking?.[id] ? [{ mark: b.blocking[id], at: b.walkAt || 0 }] : []);
			let at = A.at, facing = A.facing, action = null, elapsed = 0;
			for (const leg of journey) {
				if (local < leg.at) break;
				const B = markAt(leg.mark), dx = B.at[0] - A.at[0], dz = B.at[1] - A.at[1];
				const dist = Math.hypot(dx, dz), walking = dist / G.speed, progress = local - leg.at;
				const travel = dist > 1e-6 ? Math.atan2(dx, dz) * RAD : A.facing;
				if (progress < walking) {
					const u = progress / walking;
					at = [A.at[0] + dx * u, A.at[1] + dz * u];
					facing = travel; action = G.action; elapsed = progress;
					break;
				}
				at = B.at;
				facing = turnTo(travel, B.facing, (progress - walking) / Math.max(1e-6, G.turnSeconds));
				A = B;
			}
			if (!action) for (const a of b.actions || []) if (a.who === id && a.at <= local) { action = a.action; elapsed = local - a.at; }
			state[id] = { at, facing, action, elapsed };
		}
		return state;
	}
	const homes = () => Object.fromEntries(castIds.map((id) => { const m = markAt(homeOf.get(id)); return [id, { at: m.at, facing: m.facing, action: null, elapsed: 0 }]; }));

	function flowState(list, time) {
		const dots = [], nodes = {}, lit = new Set(), current = new Set();
		for (const s of list) {
			if (time < s.start) continue;
			const u = Math.min(1, (time - s.start) / (s.end - s.start));
			for (const id of s.edges) {
				const e = edgeOf.get(id);
				lit.add(e.from);
				if (u >= 1) { lit.add(e.to); nodes[e.to] = { action: S.arrive, elapsed: time - s.end }; }
				if (time <= s.end + S.dots.dwell) { dots.push({ edge: id, u }); current.add(e.from); current.add(e.to); }
			}
		}
		return { dots, nodes, lit: Array.from(lit), current: Array.from(current) };
	}
	/* The nodes of the step under way in a list of timed steps (its first before any has begun), or the whole scene when there is none. */
	function stepFrame(list, time) {
		let s = list[0];
		for (const x of list) if (x.start <= time + 1e-9) s = x;
		return s ? Array.from(new Set(s.edges.flatMap((id) => [edgeOf.get(id).from, edgeOf.get(id).to]))) : 'all';
	}
	/* The line being said in beat i: from its time until the next line, or the end of the beat; index is its place in the beat. */
	function lineAt(i, local) {
		let line = null, index = -1;
		beats[i].lines.forEach((l, k) => { if (l.at <= local) { line = l; index = k; } });
		return { line, index };
	}
	/* What the subtitle says for a line: who says it and the words, or the words alone, as stage.captions.speaker says. */
	const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
	const captionOf = (line) => (S.captions.speaker ? fill(W.words.player.speakerSays, { speaker: nameOf(line.speaker), text: line.text }) : line.text);
	/* The choices this path was laid out on, and the condition in force on it: the last chosen option's, else the story's. */
	const choices = T.choices || {};
	let condition = E.story.condition;
	for (const d of E.decisions) { const o = d.options.find((x) => x.id === choices[d.id]); if (o && o.condition) condition = o.condition; }
	let currentOption = null;
	const optionsAt = beats.map((beat, i) => {
		const before = currentOption;
		const decision = tb[i].skipped ? null : beat.decisions?.at(-1);
		if (decision) currentOption = choices[decision];
		return before;
	});
	const optionAt = (i) => optionsAt[i];
	/* The population's tally as beat i plays: the last tally of the beats played up to it, or null before the first. */
	const tallyAt = (i) => { let out = null; for (let k = 0; k <= i; k++) if (!tb[k].skipped && beats[k].tally) out = beats[k].tally; return out; };
	/* The population's measures as beat i plays: each one's last value of the beats played up to it, or null before any. */
	const measuredAt = (i) => { const out = {}; let any = false; for (let k = 0; k <= i; k++) if (!tb[k].skipped && beats[k].measured) { Object.assign(out, beats[k].measured); any = true; } return any ? out : null; };
	/* The story time as beat i plays: the last clock of the beats played up to it. */
	const clockAt = (i) => { let out = null; for (let k = 0; k <= i; k++) if (!tb[k].skipped && beats[k].clock) out = beats[k].clock; return out; };
	return { beats, tb, steps, edgeOf, nameOf, beatAt, placeOf, played, markAt, toLayout, castState, homes, flowState, stepFrame, lineAt, captionOf, choices, condition, optionAt, tallyAt, measuredAt, clockAt };
}

root.SFXStory = { make, timeline };
})(typeof window !== 'undefined' ? window : globalThis);
