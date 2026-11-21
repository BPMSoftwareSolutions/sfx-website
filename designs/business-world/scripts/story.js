/* The episode's story as a pure function of its time, written once for every page that plays it (scene.html and every stage page; their
 * controllers scripts/scene.js and scripts/episode.js only draw what it says). From window.SFXBusinessWorld: the beat at a moment; the dots on
 * a list of timed flow steps (one per edge of a step under way, so a fork's dots move in sync), the nodes they have reached and the action each
 * plays from the moment the dot arrived; where each cast member stands (walking from mark to mark from the beat's walkAt, facing the way they go,
 * then turning to the mark's facing) and the action they play; the frame of a step; and the line being said. No DOM, no clock of its own.
 *
 *   const story = window.SFXStory.make(window.SFXBusinessWorld);
 *   story.beatAt(t)  story.castState(i, local)  story.homes()  story.flowState(story.steps, t)  story.stepFrame(steps, t)  story.lineAt(i, local)
 *   story.markAt(markId)  story.toLayout([x, z]) (the flat drawing's own units)  story.nameOf(speakerId)  story.captionOf(line) */
(function () {
'use strict';
const RAD = 180 / Math.PI;
/* The shorter way round from one heading to another. */
const turnTo = (a, b, u) => { const d = ((((b - a) % 360) + 540) % 360) - 180; return a + d * Math.min(1, Math.max(0, u)); };

function make(W) {
	const E = W.episode, T = W.timeline, S = W.stage;
	const beats = E.beats, tb = T.beats, edgeOf = new Map(W.view.edges.map((e) => [e.id, e])), steps = tb.flatMap((b) => b.steps);
	const chars = new Map(W.cast.characters.map((c) => [c.id, c]));
	const nameOf = (id) => (chars.has(id) ? chars.get(id).name : S.speakers[id].label);
	const beatAt = (time) => { let i = 0; tb.forEach((b, k) => { if (b.start <= time + 1e-9) i = k; }); return i; };

	// Where a node stands on the floor, as the stage places it: its box's centre, from the middle of the view's content, in world units.
	const U = W.catalog.world.unit, VC = W.view.content, cx = VC[0] + VC[2] / 2, cy = VC[1] + VC[3] / 2;
	const nodeXZ = new Map(W.view.nodes.map((n) => [n.id, [(n.box[0] + n.box[2] / 2 - cx) / U, (n.box[1] + n.box[3] / 2 - cy) / U]]));
	const marks = new Map(E.scene.marks.map((m) => [m.id, m]));
	const markAt = (id) => { const m = marks.get(id), p = nodeXZ.get(m.node); return { at: [p[0] + m.offset[0], p[1] + m.offset[1]], facing: m.facing }; };
	const toLayout = (at) => [at[0] * U + cx, at[1] * U + cy];

	// The mark each cast member stands on as each beat begins.
	const castIds = E.cast.map((c) => c.character), marksAt = [];
	let standing = Object.fromEntries(E.cast.map((c) => [c.character, c.home]));
	for (const b of beats) { marksAt.push(Object.assign({}, standing)); standing = Object.assign({}, standing, b.blocking || {}); }

	function castState(i, local) {
		const b = beats[i], state = {};
		for (const id of castIds) {
			const from = marksAt[i][id], to = (b.blocking && b.blocking[id]) || from, A = markAt(from), B = markAt(to);
			const dx = B.at[0] - A.at[0], dz = B.at[1] - A.at[1], dist = Math.hypot(dx, dz), walkAt = b.walkAt || 0, walking = dist / S.walk.speed;
			const travel = dist > 1e-6 ? Math.atan2(dx, dz) * RAD : A.facing;
			let at = A.at, facing = A.facing, action = null, elapsed = 0;
			if (to !== from && local >= walkAt) {
				if (local < walkAt + walking) { const u = (local - walkAt) / walking; at = [A.at[0] + dx * u, A.at[1] + dz * u]; facing = travel; action = S.walk.action; elapsed = local - walkAt; }
				else { at = B.at; facing = turnTo(travel, B.facing, (local - walkAt - walking) / Math.max(1e-6, S.walk.turnSeconds)); }
			}
			if (!action) for (const a of b.actions || []) if (a.who === id && a.at <= local) { action = a.action; elapsed = local - a.at; }
			state[id] = { at, facing, action, elapsed };
		}
		return state;
	}
	const homes = () => Object.fromEntries(castIds.map((id) => { const m = markAt(E.cast.find((c) => c.character === id).home); return [id, { at: m.at, facing: m.facing, action: null, elapsed: 0 }]; }));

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
	return { beats, tb, steps, edgeOf, nameOf, beatAt, markAt, toLayout, castState, homes, flowState, stepFrame, lineAt, captionOf };
}

window.SFXStory = { make };
})();
