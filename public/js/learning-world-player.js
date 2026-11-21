/* The Studio's captioned story and interactive training share the business world's stage and timeline. */
(function () {
'use strict';
const doc = document, payload = doc.querySelector('[data-bw-world]');
if (!payload) return;
const W = JSON.parse(payload.getAttribute('data-bw-world'));
const PAGE = W.page, E = W.episode, S = W.stage, words = W.words, SIM = window.SFXSimulate;
const $ = (s, r = payload) => r.querySelector(s), $$ = (s, r = payload) => Array.from(r.querySelectorAll(s));
const named = (elements, identity) => new Map(elements.map((element) => [identity(element), element]));
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

const fig = $('figure[data-bw-figure]'), frame = $('[data-bw-frame]'), stageEl = $('[data-bw-stage]'), canvas = $('canvas[data-bw-canvas]');
const labels = new Map($$('[data-bw-label]').map((e) => [e.getAttribute('data-bw-label'), e]));
const playBtn = $('button[data-bw-ctl="play"]');
const cameraTools = named($$('button[data-sp-tool]'), (button) => button.getAttribute('data-sp-tool'));

/* ---------------------------------------------------------------- the story, written once (scripts/story.js) */
/* The story on a path: the story's own (W.timeline), or the one a learner's choices take in training (SFXStory.timeline). */
let T, story, beats, tb, steps, beatAt, castState, flowState, stepFrame;
function plan(timeline) {
	T = timeline;
	story = window.SFXStory.make(Object.assign({}, W, { timeline }));
	({ beats, tb, steps, beatAt, castState, flowState, stepFrame } = story);
}
plan(W.timeline);
const stateWords = { open: E.dispositions.open, met: E.dispositions.met, missed: E.dispositions.missed, refused: words.record.refused, 'not-received': words.record.notReceived };
const request = E.simulation.requests.find((r) => r.id === E.story.request);

/* The timeline owns the caption and every position the clock can reach. */
let total = T.seconds;
let t = 0, playing = false, last = 0, raf = 0, following = true, shotKey = '', mode = 'flat';
let captionsOn = S.captions.shown;
const storyT = () => Math.min(T.seconds, t);

/* ---------------------------------------------------------------- the stage, or the flat drawing when it cannot be drawn */
let stage = null;
try {
	stage = new window.SFXEpisodeStage(canvas, stageEl, W, {
		labels, onManual: () => { following = false; setFollow(null); }, onLost: () => setMode('flat'),
		onPick: (id) => pick(picked === id ? null : id),
	});
} catch (err) { stage = null; }
const sw = $('[data-bw-switch]');
function setMode(next) {
	mode = stage ? next : 'flat';
	fig.classList.toggle('sp-on', mode === 'spatial');
	fig.setAttribute('data-bw-mode', mode);
	for (const b of $$('button[data-bw-mode-btn]')) b.setAttribute('aria-pressed', b.getAttribute('data-bw-mode-btn') === mode ? 'true' : 'false');
	if (stage && mode === 'spatial') window.requestAnimationFrame(() => { stage.resize(); update(true); });
	else update(true);
}
if (stage && sw) sw.hidden = false;
for (const b of $$('button[data-bw-mode-btn]')) b.addEventListener('click', () => setMode(b.getAttribute('data-bw-mode-btn')));

/* ---------------------------------------------------------------- what each moment shows */
function shoot(frameIds, view, key, force) {
	if (!stage || mode !== 'spatial' || (key === shotKey && !force)) return;
	shotKey = key;
	if (following || force) stage.shot(frameIds, view, reduced ? 0 : S.moveMs);
}
/* The flat drawing: its dots along the drawing's own routes, and each cast member's badge where they stand. */
const dotEls = $$('circle[data-bw-dot]'), badges = new Map($$('g[data-bw-badge]').map((g) => [g.getAttribute('data-bw-badge'), g]));
const flatEdges = new Map($$('g[data-edge]').map((edge) => [edge.getAttribute('data-edge'), edge]));
const flatRoutes = named($$('path[id^="bw-route-"]'), (route) => route.id.slice('bw-route-'.length));
const litEdges = new Set();
function flatPaint(flow, cast) {
	const active = new Set(flow.dots.map((dot) => dot.edge));
	for (const id of litEdges) if (!active.has(id)) { flatEdges.get(id)?.removeAttribute('data-bw-active'); litEdges.delete(id); }
	for (const id of active) if (!litEdges.has(id)) { flatEdges.get(id)?.setAttribute('data-bw-active', ''); litEdges.add(id); }
	dotEls.forEach((c, k) => {
		const d = flow.dots[k], route = d && flatRoutes.get(d.edge);
		if (!route || !route.getTotalLength) { c.setAttribute('hidden', ''); return; }
		const p = route.getPointAtLength(route.getTotalLength() * d.u);
		c.setAttribute('cx', p.x.toFixed(1)); c.setAttribute('cy', p.y.toFixed(1)); c.removeAttribute('hidden');
	});
	for (const [id, g] of badges) { const c = cast[id]; if (c) { const p = story.toLayout(c.at); g.setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`); } }
}
/* The followed request's record as of a story time, under a condition. */
const recordCells = named($$('td[data-bw-rec]'), (cell) => cell.getAttribute('data-bw-rec'));
function record(clock, condition, option) {
	const { clockDays, baselineCondition } = E.simulation;
	const j = clock ? SIM.judge(request, condition, clock, clockDays, baselineCondition, option) : { state: 'not-received', reconciled: null };
	const word = stateWords[j.state];
	const cell = (k) => recordCells.get(k);
	const set = (k, v) => { const c = cell(k); if (c && c.textContent !== v) c.textContent = v; };
	set('received', j.state === 'not-received' ? words.record.notReceived : request.received);
	set('accepted', j.state === 'not-received' ? words.record.none : request.admitted === 'accepted' ? request.received : words.record.refused);
	set('reconciled', j.reconciled || words.record.none);
	set('deadline', request.deadline);
	set('disposition', word);
	const d = cell('disposition');
	if (d) d.setAttribute('data-bw-state', j.state);
	const asof = $('[data-bw-record-asof]');
	if (asof) asof.textContent = clock || '';
}
const current = (els, on) => { for (const e of els) { const want = on(e); if (want) e.setAttribute('aria-current', 'true'); else e.removeAttribute('aria-current'); } };
let lastClock = null;
function storyPanels(i, local) {
	const b = beats[i];
	const count = $('[data-bw-count]');
	if (count) count.textContent = fill(count.getAttribute('data-bw-count-of') || words.player.beatOf, story.placeOf(i));
	const clock = story.clockAt(i);
	const out = $('[data-bw-clock]');
	if (out) out.textContent = b.clock || '';
	const { line: said, index: at } = story.lineAt(i, local);
	const text = said && captionsOn ? story.captionOf(said) : '';
	const caption = $('[data-bw-caption]');
	if (caption && caption.textContent !== text) caption.textContent = text;
	current($$('button[data-bw-beat-go]'), (e) => e.getAttribute('data-bw-beat-go') === b.id);
	const mine = $$('li[data-bw-line]').filter((e) => e.getAttribute('data-bw-beat') === b.id);
	current($$('li[data-bw-line]'), (e) => at >= 0 && e === mine[at]);
	current($$('li[data-bw-cast]'), (e) => !!said && e.getAttribute('data-bw-cast') === said.speaker);
	for (const li of $$('li[data-bw-condition]')) {
		const on = (b.conditions || []).includes(li.getAttribute('data-bw-condition'));
		if (on) { li.setAttribute('data-bw-active', 'true'); li.setAttribute('aria-current', 'true'); } else { li.removeAttribute('data-bw-active'); li.removeAttribute('aria-current'); }
	}
	const option = story.optionAt(i);
	const recordKey = [clock, story.condition, option].join('|');
	if (recordKey !== lastClock) { lastClock = recordKey; record(clock, story.condition, option); }
	ops(i, clock);

}
function update(force) {
	const st = storyT(), i = beatAt(st), local = st - tb[i].start, flow = flowState(steps, st), cast = castState(i, local);
	const shot = beats[i].shot, frameIds = shot.frame === 'step' ? stepFrame(tb[i].steps, st) : shot.frame;
	const focus = followId ? ['cast:' + followId] : frameIds === 'all' ? flow.current.map((id) => 'node:' + id)
		: frameIds.map((id) => id.includes(':') ? id : labels.has('cast:' + id) ? 'cast:' + id : 'node:' + id);
	if (stage) stage.state({ dots: flow.dots, nodes: flow.nodes, lit: flow.lit, current: flow.current, cast, focus, picked });
	if (mode === 'flat') flatPaint(flow, cast);
	if (followId && stage) { const f = stage.followFrame(followId); shoot(f, 'close', 'follow|' + f.join(','), force); }
	else shoot(frameIds, shot.view, i + '|' + JSON.stringify(frameIds), force);
	storyPanels(i, local);
	inspectNow(flow, cast);
}

/* ---------------------------------------------------------------- playing */
function setPlay() {
	if (!playBtn) return;
	playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
	const word = playing ? playBtn.getAttribute('data-bw-on') : playBtn.getAttribute('data-bw-off');
	playBtn.setAttribute('aria-label', word); playBtn.setAttribute('title', word);
}
function tick(now) {
	raf = 0;
	if (!playing) return;
	t = Math.min(total, t + Math.min(0.1, (now - last) / 1000));
	last = now;
	if (PAGE === 'training') { const k = asked(); if (k) { t = k.at; pause(); ask(k.fieldset); return; } }
	if (t >= total) { pause(); return; }
	update(false);
	raf = window.requestAnimationFrame(tick);
}
function play() {
	if (!total || pending) return;
	if (t >= total) t = 0;
	playing = true; following = true; if (stage) stage.following = true;
	last = window.performance.now();
	setPlay(); update(true);
	if (!raf) raf = window.requestAnimationFrame(tick);
}
function pause() { playing = false; setPlay(); update(false); }
const starts = () => tb.filter((b) => !b.skipped).map((b) => b.start);
function jump(dir) {
	const list = starts(), now = list.reduce((n, s, k) => (s <= t + 1e-6 ? k : n), 0);
	const k = dir < 0 ? (t - list[now] > 1 ? now : now - 1) : now + 1;
	seek(list[Math.max(0, Math.min(list.length - 1, k))]);
	following = true; if (stage) stage.following = true;
	update(true);
}
for (const b of $$('button[data-bw-ctl]')) {
	b.addEventListener('click', () => {
		const ctl = b.getAttribute('data-bw-ctl');
		if (ctl === 'play') { if (playing) pause(); else play(); }
		else if (ctl === 'restart') { if (PAGE === 'training') clearChoices(); t = 0; following = true; if (stage) stage.following = true; update(true); play(); }
		else if (ctl === 'previous') jump(-1);
		else if (ctl === 'next') jump(1);
		else if (ctl === 'captions') { captionsOn = !captionsOn; b.setAttribute('aria-pressed', captionsOn ? 'true' : 'false'); update(false); }
	});
}
for (const b of $$('button[data-bw-beat-go]')) b.addEventListener('click', () => { const k = beats.findIndex((x) => x.id === b.getAttribute('data-bw-beat-go')); if (tb[k].skipped) return; seek(tb[k].start); following = true; if (stage) stage.following = true; update(true); });

/* ---------------------------------------------------------------- the path: the beats a choice skips are marked so in the beat list */
const clockOf = (sec) => Math.floor(sec / 60) + ':' + String(Math.round(sec % 60)).padStart(2, '0');
function markPath() {
	for (const li of $$('li[data-bw-beat]')) {
		const k = beats.findIndex((x) => x.id === li.getAttribute('data-bw-beat')), off = !!tb[k].skipped, btn = $('button[data-bw-beat-go]', li), time = $('[data-bw-beat-time]', li);
		if (off) li.setAttribute('data-bw-skipped', ''); else li.removeAttribute('data-bw-skipped');
		if (btn) btn.disabled = off;
		if (time) time.textContent = off ? words.branch.skipped : clockOf(tb[k].start);
	}
}

/* ---------------------------------------------------------------- the inspector: a part's card, what it is doing now, and following it */
const inspect = $('[data-bw-inspect]');
const parts = named($$('[data-bw-part]', inspect), (part) => part.getAttribute('data-bw-part'));
let picked = null, followId = null;
const pills = Array.from(labels).filter(([key, e]) => e.tagName === 'BUTTON' && key.indexOf('place:') !== 0);
function pick(id) {
	picked = id;
	if (!inspect) return;
	inspect.hidden = !id;
	for (const [key, part] of parts) part.hidden = key !== id;
	for (const [key, e] of pills) e.setAttribute('aria-pressed', key === id ? 'true' : 'false');
	update(false);
}
for (const [key, e] of pills) e.addEventListener('click', () => pick(picked === key ? null : key));
for (const button of $$('[data-bw-pick]')) button.addEventListener('click', () => {
	const id = button.getAttribute('data-bw-pick');
	pick(id);
	frame.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
	closeBtn.focus({ preventScroll: true });
});
const closeBtn = $('button[data-bw-inspect-close]');
if (closeBtn) closeBtn.addEventListener('click', () => pick(null));
/* The words of the action a part plays, from its type's rig (W.actionWords), else the action's id. */
const nodeKind = new Map(W.view.nodes.map((n) => [n.id, n.object]));
const castKind = new Map([...E.cast.map((c) => [c.character, W.cast.characters.find((x) => x.id === c.character).object]), ...(E.machines || []).map((m) => [m.id, m.object])]);
const actionWord = (type, action) => ((W.actionWords[type] || {})[action]) || action;
function inspectNow(flow, cast) {
	if (!picked || !inspect) return;
	const out = $('[data-bw-now]', parts.get(picked));
	if (!out) return;
	const I = words.inspect, at = picked.indexOf(':'), kind = picked.slice(0, at), id = picked.slice(at + 1);
	let say = I.idle;
	if (kind === 'node') {
		const n = flow.nodes[id];
		const c = cast[id];
		if (flow.current.indexOf(id) >= 0) say = I.flowHere; else if (flow.lit.indexOf(id) >= 0) say = I.reached;
		if (c && c.action) say = c.action === S.move.action ? I.moving : fill(I.playing, { action: actionWord(nodeKind.get(id), c.action) });
		else if (n && n.action) say += ' · ' + fill(I.playing, { action: actionWord(nodeKind.get(id), n.action) });
	} else {
		const c = cast[id];
		if (c && c.action) say = c.action === S.walk.action || c.action === S.move.action ? I.moving : fill(I.playing, { action: actionWord(castKind.get(id), c.action) });
	}
	if (out.textContent !== say) out.textContent = say;
}
function setFollow(id) {
	followId = id;
	for (const x of $$('button[data-bw-follow]')) {
		const on = x.getAttribute('data-bw-follow') === followId, w = $('[data-bw-follow-word]', x);
		x.setAttribute('aria-pressed', on ? 'true' : 'false');
		if (w) w.textContent = on ? x.getAttribute('data-bw-on') : x.getAttribute('data-bw-off');
	}
}
for (const b of $$('button[data-bw-follow]')) b.addEventListener('click', () => {
	const id = b.getAttribute('data-bw-follow');
	setFollow(followId === id ? null : id);
	following = true; if (stage) stage.following = true; shotKey = '';
	if (mode !== 'spatial') setMode('spatial'); else update(true);
});
/* A walk through the floor: the pad's buttons and the arrow keys or W, A, S, D; the person has the camera until Play. */
const STROLL = { forward: [1, 0], back: [-1, 0], left: [0, 1], right: [0, -1] };
function stroll(way) {
	if (!stage || !STROLL[way]) return;
	if (mode !== 'spatial') setMode('spatial');
	setFollow(null); following = false; shotKey = '';
	stage.stroll(STROLL[way][0], STROLL[way][1]);
}
for (const b of $$('button[data-bw-stroll]')) b.addEventListener('click', () => stroll(b.getAttribute('data-bw-stroll')));
/* A place's label takes the camera there; the person has the camera until Play. */
for (const b of $$('button[data-bw-place-go]')) b.addEventListener('click', () => {
	if (!stage) return;
	if (mode !== 'spatial') setMode('spatial');
	setFollow(null); following = false; stage.following = false; shotKey = '';
	stage.shot(['place:' + b.getAttribute('data-bw-place-go')], 'close', reduced ? 0 : S.moveMs);
});

/* ---------------------------------------------------------------- the dashboard: the population's tally and the followed requests' records */
let opsKey = '';
const stageRows = $$('[data-bw-ops-stage]');
const measureRows = $$('[data-bw-ops-measure]');
const requestRows = named($$('tr[data-bw-ops-request]'), (row) => row.getAttribute('data-bw-ops-request'));
function ops(i, clock) {
	if (!E.population) return;
	const option = story.optionAt(i);
	const tally = story.tallyAt(i), key = [i, clock, story.condition, option, T.seconds].join('|');
	if (key === opsKey) return;
	opsKey = key;
	for (const st of E.population.stages) for (const el of stageRows.filter((row) => row.getAttribute('data-bw-ops-stage') === st.id)) {
		const n = tally && tally[st.id] != null ? tally[st.id] : null, out = $('[data-bw-ops-n]', el), meter = $('[data-bw-ops-meter]', el);
		const text = n == null ? (el.closest('[data-bw-ops-strip]') ? '–' : '') : String(n);
		if (out && out.textContent !== text) out.textContent = text;
		if (meter) meter.value = n || 0;
	}
	const measured = story.measuredAt(i) || {};
	for (const m of E.population.measures || []) for (const el of measureRows.filter((row) => row.getAttribute('data-bw-ops-measure') === m.id)) {
		const out = $('[data-bw-ops-v]', el), v = measured[m.id], text = v == null ? (el.closest('[data-bw-ops-strip]') ? '–' : '') : fill(words.ops[m.unit], { n: v });
		if (out && out.textContent !== text) out.textContent = text;
	}
	const none = $('[data-bw-ops-none]');
	if (none) none.hidden = !!tally;
	const asof = $('[data-bw-ops-asof]');
	if (asof && clock) asof.textContent = clock;
	if (!clock) return;
	for (const row of SIM.evaluate(E.simulation, story.condition, clock, option).rows) {
		const tr = requestRows.get(row.id);
		if (!tr) continue;
		const cells = named($$('td[data-bw-req]', tr), (cell) => cell.getAttribute('data-bw-req'));
		const td = (k) => cells.get(k);
		td('reconciled').textContent = row.reconciled || words.record.none;
		td('disposition').textContent = stateWords[row.state]; td('disposition').setAttribute('data-bw-state', row.state);
	}
}

/* ---------------------------------------------------------------- the camera's tools, and Expand as the Learning Studio's figure does it */
let expanded = false, ro = null, held = 0;
function place() {
	const v = doc.getElementById('wb-view'), r = v ? v.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }, st = fig.style;
	st.setProperty('--sp-left', '0px'); st.setProperty('--sp-top', '0px');
	const o = fig.getBoundingClientRect();
	st.setProperty('--sp-left', r.left - o.left + 'px'); st.setProperty('--sp-top', r.top - o.top + 'px'); st.setProperty('--sp-width', r.width + 'px'); st.setProperty('--sp-height', r.height + 'px');
	fig.classList.toggle('sp-wide', r.width >= W.catalog.controls.wideAt);
	st.setProperty('--sp-vh', Math.max(480, r.height - frame.offsetTop - 26) + 'px');
}
function expand(on) {
	if (on === expanded) return;
	const v = doc.getElementById('wb-view'), hostEl = fig.parentElement, btn = $('button[data-sp-tool="expand"]');
	expanded = on;
	if (on) {
		held = v ? v.scrollTop : 0;
		hostEl.style.setProperty('--sp-hold', fig.getBoundingClientRect().height + 'px'); hostEl.classList.add('sp-holds');
		if (v) v.classList.add('sp-locked');
		fig.classList.add('sp-expanded'); place();
		if (v && window.ResizeObserver) { ro = new window.ResizeObserver(place); ro.observe(v); }
	} else {
		if (ro) ro.disconnect(); ro = null;
		for (const k of ['--sp-left', '--sp-top', '--sp-width', '--sp-height', '--sp-vh']) fig.style.removeProperty(k);
		fig.classList.remove('sp-expanded', 'sp-wide');
		hostEl.classList.remove('sp-holds'); hostEl.style.removeProperty('--sp-hold');
		if (v) { v.classList.remove('sp-locked'); v.scrollTop = held; }
	}
	if (btn) {
		btn.setAttribute('aria-pressed', on ? 'true' : 'false');
		const word = on ? btn.getAttribute('data-sp-on') : btn.getAttribute('data-sp-off');
		btn.setAttribute('aria-label', word); btn.setAttribute('title', word);
	}
	if (stage) window.requestAnimationFrame(() => stage.resize());
}
for (const b of $$('button[data-sp-tool]')) {
	b.addEventListener('click', () => {
		const tool = b.getAttribute('data-sp-tool');
		if (tool === 'expand') { expand(!expanded); return; }
		if (!stage) return;
		if (mode !== 'spatial') setMode('spatial');
		following = false;
		stage.tool(tool);
		if (tool === 'top' || tool === 'tilted') for (const v of $$('button[data-sp-tool="top"], button[data-sp-tool="tilted"]')) v.setAttribute('aria-pressed', v === b ? 'true' : 'false');
	});
}
doc.addEventListener('keydown', (e) => {
	const target = e.target;
	if (!target || !fig.contains(target) || target.closest('button, a, input, textarea, summary') || e.altKey || e.ctrlKey || e.metaKey) return;
	const k = e.key, tool = (id) => cameraTools.get(id)?.click();
	if (k === ' ' || k === 'p' || k === 'P') { if (playBtn && !playBtn.disabled) { e.preventDefault(); playBtn.click(); } }
	else if (k === 'ArrowUp' || k === 'w' || k === 'W') { e.preventDefault(); stroll('forward'); }
	else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); stroll('back'); }
	else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); stroll('left'); }
	else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); stroll('right'); }
	else if (k === '[') jump(-1);
	else if (k === ']') jump(1);
	else if (k === 't' || k === 'T') tool('top');
	else if (k === 'v' || k === 'V') tool('tilted');
	else if (k === '+' || k === '=') tool('zoom-in');
	else if (k === '-' || k === '_') tool('zoom-out');
	else if (k === '0') tool('fit');
	else if (k === 'Escape' && picked) pick(null);
	else if (k === 'Escape' && expanded) expand(false);
});

/* ---------------------------------------------------------------- Interactive training: the story stops at each decision */
let stops = [], pending = null;
/* Where the story stops on the path it is on: at the end of each beat that asks a decision. A stop already met stays met. */
function stopsOn() {
	const met = new Set(stops.filter((x) => x.met).map((x) => x.fieldset.getAttribute('data-bw-decision') + '|' + x.beat));
	stops = [];
	for (const fs of $$('fieldset[data-bw-decision]')) {
		for (const id of (fs.getAttribute('data-bw-stops-at') || '').split(' ').filter(Boolean)) {
			const k = beats.findIndex((b) => b.id === id);
			if (k >= 0 && !tb[k].skipped) stops.push({ at: tb[k].end - 0.05, fieldset: fs, beat: id, met: met.has(fs.getAttribute('data-bw-decision') + '|' + id) });
		}
	}
	stops.sort((a, b) => a.at - b.at);
}
/* The learner's choices; a choice whose decision branches the story lays it out again on that path. */
const chosen = {};
function choose(decisionId, optionId) {
	if (optionId) chosen[decisionId] = optionId; else delete chosen[decisionId];
	const d = E.decisions.find((x) => x.id === decisionId);
	if (!d || !d.options.some((o) => o.plays)) return;
	plan(window.SFXStory.timeline(E, S, chosen));
	total = T.seconds; stopsOn(); markPath(); update(false);
}
if (PAGE === 'training') {
	stopsOn();
	for (const d of $$('details[data-bw-feedback]')) d.hidden = true;
	for (const input of $$('input[data-bw-choose]')) {
		input.addEventListener('change', () => {
			const fs = input.closest('fieldset[data-bw-decision]');
			$('[data-bw-continue]', fs).disabled = pending !== fs;
			for (const o of $$('[data-bw-option]', fs)) {
				const mine = o.contains(input), fb = $('details[data-bw-feedback]', o);
				if (mine) o.setAttribute('data-bw-chosen', 'true'); else o.removeAttribute('data-bw-chosen');
				if (fb) { fb.hidden = !mine; fb.open = mine; }
			}
			choose(fs.getAttribute('data-bw-decision'), input.value);
		});
	}
	for (const b of $$('button[data-bw-continue]')) b.addEventListener('click', () => {
		const fs = b.closest('fieldset[data-bw-decision]');
		if (pending !== fs || !$('input[data-bw-choose]:checked', fs)) return;
		fs.removeAttribute('aria-current'); b.disabled = true; pending = null; play();
	});
	for (const b of $$('button[data-bw-retry]')) b.addEventListener('click', () => {
		const fs = b.closest('fieldset[data-bw-decision]');
		pause();
		clearChoices();
		const start = stops.find((stop) => stop.fieldset === fs);
		if (start) { start.met = true; t = start.at; ask(fs); update(true); }
	});
}
function clearChoices() {
	if (pending) pending.removeAttribute('aria-current');
	pending = null;
	for (const input of $$('input[data-bw-choose]')) input.checked = false;
	for (const button of $$('[data-bw-continue]')) button.disabled = true;
	for (const option of $$('[data-bw-option]')) option.removeAttribute('data-bw-chosen');
	for (const detail of $$('details[data-bw-feedback]')) { detail.hidden = true; detail.open = false; }
	for (const fieldset of $$('fieldset[data-bw-decision]')) choose(fieldset.getAttribute('data-bw-decision'), null);
	for (const stop of stops) stop.met = false;
}
function asked() {
	const stop = stops.find((item) => !item.met && t >= item.at);
	if (stop) stop.met = true;
	return stop;
}
function seek(seconds) {
	if (pending) return;
	t = seconds;
	const stop = asked();
	if (stop) { t = stop.at; pause(); ask(stop.fieldset); }
}
function ask(fs) {
	pending = fs;
	fs.setAttribute('aria-current', 'true');
	$('[data-bw-continue]', fs).disabled = !$('input[data-bw-choose]:checked', fs);
	fs.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
	$('input[data-bw-choose]', fs)?.focus({ preventScroll: true });
}

/* Spatial opens when WebGL is available. */
const caption = $('[data-bw-caption]');
caption.style.setProperty('--bw-caption-size', String(S.captions.size));
caption.style.setProperty('--bw-lines', String(S.captions.lines));
caption.classList.toggle('bw-caption-top', S.captions.position === 'top');
setMode(stage ? 'spatial' : 'flat');
setPlay();
})();
