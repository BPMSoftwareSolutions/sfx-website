/* The stage pages' controller (designs/business-world/screens/{episode,live,playback,simulation,training,broadcast}.html), one classic script
 * for all six, switched on window.SFXBusinessWorld.page. It builds the episode's 3D stage (window.SFXEpisodeStage, scripts/stage.js, on the
 * shared engine) in the Learning Studio figure the page draws (Spatial by default, Flat on the switch), and plays the story as a pure function of
 * its time, as scripts/scene.js does: the dots on the flow's steps (a fork's dots in sync), the objects the dot reaches playing their action, the
 * cast on their marks (walking, turning, acting), the beat's shot and each step's while the camera follows, the line being said, the followed
 * request's record and the conditions in force. Then each edition: Live draws its path unresolved and runs no clock; Playback replays the retained
 * run's events; Simulation judges every request as of the clock you pick under the condition you inject; Interactive training stops at each
 * decision; the YouTube episode plays the cut with its cards and records its footage and soundtrack for FilmCraft. The markup is
 * scripts/pages/HOOKS.md's. Every word comes from the data; it builds no markup. */
(function () {
'use strict';
const W = window.SFXBusinessWorld, doc = document;
if (!W || !W.timeline || !doc.querySelector('figure[data-bw-figure]')) return;
const PAGE = W.page, E = W.episode, T = W.timeline, S = W.stage, B = W.broadcast, words = W.words, SIM = window.SFXSimulate;
const $ = (s, r) => (r || doc).querySelector(s), $$ = (s, r) => Array.from((r || doc).querySelectorAll(s));
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

const fig = $('figure[data-bw-figure]'), frame = $('[data-bw-frame]'), stageEl = $('[data-bw-stage]'), canvas = $('canvas[data-bw-canvas]');
const labels = new Map($$('[data-bw-label]').map((e) => [e.getAttribute('data-bw-label'), e]));
const playBtn = $('button[data-bw-ctl="play"]'), captionsBtn = $('button[data-bw-ctl="captions"]'), soundBtn = $('button[data-bw-ctl="sound"]');

/* ---------------------------------------------------------------- the story, written once (scripts/story.js) */
const story = window.SFXStory.make(W), { beats, tb, steps, edgeOf, beatAt, nameOf, castState, homes, flowState, stepFrame } = story;
const request = E.simulation.requests.find((r) => r.id === E.story.request);

/* ---------------------------------------------------------------- the clock each page runs on */
const lead = PAGE === 'broadcast' ? B.titleCard.seconds : 0, tail = PAGE === 'broadcast' ? B.debriefCard.seconds : 0;
// Playback replays the retained run's events: each kind of event plays its steps of the flow, one after another.
const replay = [];
if (PAGE === 'playback') {
	let at = 0;
	W.retained.events.forEach((ev, n) => {
		for (const edges of E.playback.kinds[ev.kind]) { replay.push({ event: n, edges, start: at, end: at + S.dots.stepSeconds }); at += S.dots.stepSeconds + S.dots.dwell; }
	});
}
const total = PAGE === 'playback' ? (replay.length ? replay[replay.length - 1].end + S.dots.dwell : 0) : PAGE === 'live' ? 0 : lead + T.seconds + tail;
let t = 0, playing = false, last = 0, raf = 0, following = true, shotKey = '', until = null, mode = 'flat', sound = null, heard = 0;
/* The lines as they are said: the subtitle (its look from stage.captions) and the voice (the episode's clips, stage.voice), each as the viewer
 * last chose, else as the data says; scripts/voice.js, the same as scene.html's. */
const Voice = window.SFXVoice, voice = new Voice(W.voice, fig.getAttribute('data-bw-root') || '', S.voice);
let captionsOn = Voice.choice('captions', S.captions.shown);
voice.set(Voice.choice('voice', S.voice.shown));
const storyT = () => Math.max(0, Math.min(T.seconds, t - lead));

/* ---------------------------------------------------------------- the stage, or the flat drawing when it cannot be drawn */
let stage = null;
try { stage = new window.SFXEpisodeStage(canvas, stageEl, W, { labels, onManual: () => { following = false; }, onLost: () => setMode('flat') }); } catch (err) { stage = null; }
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
function flatPaint(flow, cast) {
	dotEls.forEach((c, k) => {
		const d = flow.dots[k], route = d && doc.getElementById('bw-route-' + d.edge);
		if (!route || !route.getTotalLength) { c.setAttribute('hidden', ''); return; }
		const p = route.getPointAtLength(route.getTotalLength() * d.u);
		c.setAttribute('cx', p.x.toFixed(1)); c.setAttribute('cy', p.y.toFixed(1)); c.removeAttribute('hidden');
	});
	for (const [id, g] of badges) { const c = cast[id]; if (c) { const p = story.toLayout(c.at); g.setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`); } }
}
/* The followed request's record as of a story time, under a condition. */
function record(clock, condition) {
	const j = clock ? SIM.judge(request, condition, clock) : { state: 'not-received', reconciled: null };
	const word = { open: E.dispositions.open, met: E.dispositions.met, missed: E.dispositions.missed, refused: words.record.refused, 'not-received': words.record.notReceived }[j.state];
	const cell = (k) => $(`td[data-bw-rec="${k}"]`);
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
	if (count) count.textContent = fill(count.getAttribute('data-bw-count-of') || words.player.beatOf, { k: i + 1, n: beats.length });
	let clock = null;
	for (let k = 0; k <= i; k++) clock = beats[k].clock || clock;
	const out = $('[data-bw-clock]');
	if (out) out.textContent = b.clock || '';
	const now = story.lineAt(i, local), said = now.line, at = now.index;
	const text = said && captionsOn ? story.captionOf(said) : '';
	voice.sync(said ? { beat: b.id, k: at } : null, said ? local - said.at : 0, playing);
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
	if (PAGE !== 'simulation' && clock !== lastClock) { lastClock = clock; record(clock, E.story.condition); }
	if (PAGE === 'broadcast') {
		const card = t < lead ? 'title' : t > lead + T.seconds ? 'debrief' : b.card || null;
		for (const c of $$('[data-bw-card]')) c.hidden = c.getAttribute('data-bw-card') !== card;
	}
	if (sound && sound.running) {
		sound.setIntensity(b.sound.intensity);
		for (const c of b.sound.cues || []) { const when = lead + tb[i].start + c.at; if (heard < when && t >= when) sound.cue(c.cue); }
	}
	heard = t;
}
function update(force) {
	if (PAGE === 'playback') {
		const flow = flowState(replay, t), cast = homes(), k = replay.length ? replay.reduce((n, s, idx) => (s.start <= t + 1e-9 ? idx : n), 0) : -1;
		if (stage) stage.state({ dots: flow.dots, nodes: flow.nodes, lit: flow.lit, current: flow.current, cast });
		if (mode === 'flat') flatPaint(flow, cast);
		if (k >= 0) {
			const ev = W.retained.events[replay[k].event];
			shoot(stepFrame(replay.filter((s) => s.event === replay[k].event), t), 'tilted', 'e' + k, force);
			current($$('li[data-bw-event]'), (e) => e.getAttribute('data-bw-event') === String(replay[k].event));
			if (ev.request === request.id) record(ev.at, W.retained.condition);
		}
		return;
	}
	if (PAGE === 'live') {
		const cast = homes();
		if (stage) stage.state({ dots: [], nodes: {}, lit: [], current: [], cast });
		if (mode === 'flat') flatPaint({ dots: [] }, cast);
		shoot('all', 'wide', 'live', force);
		return;
	}
	const st = storyT(), i = beatAt(st), local = st - tb[i].start, flow = flowState(steps, st), cast = castState(i, local);
	if (stage) stage.state({ dots: flow.dots, nodes: flow.nodes, lit: flow.lit, current: flow.current, cast });
	if (mode === 'flat') flatPaint(flow, cast);
	const shot = beats[i].shot, frameIds = shot.frame === 'step' ? stepFrame(tb[i].steps, st) : shot.frame;
	shoot(t < lead ? 'all' : frameIds, t < lead ? 'wide' : shot.view, (t < lead ? 'lead' : i) + '|' + JSON.stringify(frameIds), force);
	storyPanels(i, local);
}

/* ---------------------------------------------------------------- playing */
function setPlay() {
	if (!playBtn) return;
	playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
	const word = playBtn.getAttribute(playing ? 'data-bw-on' : 'data-bw-off');
	playBtn.setAttribute('aria-label', word); playBtn.title = word;
}
let done = null;
function tick(now) {
	raf = 0;
	if (!playing) return;
	t = Math.min(until == null ? total : until, t + Math.min(0.1, (now - last) / 1000));
	last = now;
	const stopAt = until == null ? total : until;
	if (PAGE === 'training') { const k = asked(); if (k) { t = k.at; pause(); update(false); ask(k.fieldset); return; } }
	if (t >= stopAt) { playing = false; until = null; setPlay(); update(false); if (done) { const d = done; done = null; d(); } return; }
	update(false);
	raf = window.requestAnimationFrame(tick);
}
function play() {
	if (!total) return;
	if (t >= total) t = 0;
	playing = true; following = true; if (stage) stage.following = true;
	last = window.performance.now();
	setPlay(); update(true);
	if (!raf) raf = window.requestAnimationFrame(tick);
}
function pause() { playing = false; setPlay(); update(false); }
const starts = () => (PAGE === 'playback' ? Array.from(new Set(replay.map((s) => s.start))) : [0, ...tb.map((b) => lead + b.start), ...(tail ? [lead + T.seconds] : [])]);
function jump(dir) {
	const list = starts(), now = list.reduce((n, s, k) => (s <= t + 1e-6 ? k : n), 0);
	const k = dir < 0 ? (t - list[now] > 1 ? now : now - 1) : now + 1;
	t = list[Math.max(0, Math.min(list.length - 1, k))];
	following = true; if (stage) stage.following = true;
	update(true);
}
for (const b of $$('button[data-bw-ctl]')) {
	b.addEventListener('click', async () => {
		const ctl = b.getAttribute('data-bw-ctl');
		if (ctl === 'play') { if (playing) pause(); else play(); }
		else if (ctl === 'restart') { t = 0; following = true; if (stage) stage.following = true; update(true); play(); }
		else if (ctl === 'previous') jump(-1);
		else if (ctl === 'next') jump(1);
		else if (ctl === 'captions') { captionsOn = !captionsOn; Voice.keep('captions', captionsOn); b.setAttribute('aria-pressed', captionsOn ? 'true' : 'false'); update(false); }
		else if (ctl === 'voice') { voice.set(!voice.enabled); Voice.keep('voice', voice.enabled); b.setAttribute('aria-pressed', voice.enabled ? 'true' : 'false'); update(false); }
		else if (ctl === 'sound') {
			if (sound && sound.running) { sound.stop(); b.setAttribute('aria-pressed', 'false'); return; }
			sound = sound || new window.SFXSoundtrack(B.soundtrack);
			await sound.start();
			b.setAttribute('aria-pressed', 'true');
			update(false);
		}
	});
}
for (const b of $$('button[data-bw-beat-go]')) b.addEventListener('click', () => { const k = beats.findIndex((x) => x.id === b.getAttribute('data-bw-beat-go')); t = lead + tb[k].start; following = true; if (stage) stage.following = true; update(true); });
if (PAGE === 'live') for (const id of ['play', 'restart', 'previous', 'next']) { const b = $(`button[data-bw-ctl="${id}"]`); if (b) b.disabled = true; }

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
	if (btn) { btn.setAttribute('aria-pressed', on ? 'true' : 'false'); const word = btn.getAttribute(on ? 'data-sp-on' : 'data-sp-off'); btn.setAttribute('aria-label', word); btn.title = word; }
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
	if ((target && target.closest && target.closest('input, select, textarea, summary')) || e.altKey || e.ctrlKey || e.metaKey) return;
	const k = e.key, tool = (id) => { const b = $(`button[data-sp-tool="${id}"]`); if (b) b.click(); };
	if (k === ' ' || k === 'p' || k === 'P') { if (playBtn && !playBtn.disabled) { e.preventDefault(); playBtn.click(); } }
	else if (k === '[') jump(-1);
	else if (k === ']') jump(1);
	else if (k === 't' || k === 'T') tool('top');
	else if (k === 'v' || k === 'V') tool('tilted');
	else if (k === '+' || k === '=') tool('zoom-in');
	else if (k === '-' || k === '_') tool('zoom-out');
	else if (k === '0') tool('fit');
	else if (k === 'Escape' && expanded) expand(false);
});

/* ---------------------------------------------------------------- Simulation: every request as of the clock you pick, under the condition you inject */
if (PAGE === 'simulation') {
	const form = $('form[data-bw-sim-form]'), asof = $('select[data-bw-asof]');
	const evaluate = () => {
		const condition = ($$('input[data-bw-inject]').find((r) => r.checked) || { value: 'none' }).value, when = asof.value, x = SIM.evaluate(E.simulation, condition, when);
		const says = (k) => $(`[data-bw-sli="${k}"] [data-bw-sli-says]`);
		says('latency').textContent = fill(words.simulation.latencySays, x);
		says('result').textContent = fill(words.simulation.resultSays, x);
		for (const li of $$('li[data-bw-holds-id]')) li.hidden = !x.holds[li.getAttribute('data-bw-holds-id')];
		for (const row of x.rows) {
			const tr = $(`tr[data-bw-request="${row.id}"]`);
			if (!tr) continue;
			const td = (k) => $(`td[data-bw-req="${k}"]`, tr);
			td('reconciled').textContent = row.reconciled || words.record.none;
			const word = { open: E.dispositions.open, met: E.dispositions.met, missed: E.dispositions.missed, refused: words.record.refused, 'not-received': words.record.notReceived }[row.state];
			td('disposition').textContent = word; td('disposition').setAttribute('data-bw-state', row.state);
		}
		record(when, condition);
		// The stage stands at the story's beat for that time: the last one whose story time is not after it.
		let k = 0;
		beats.forEach((b, n) => { if (b.clock && SIM.minutes(b.clock) <= SIM.minutes(when)) k = n; });
		if (!playing) { t = tb[k].end - 0.01; update(true); }
	};
	form.addEventListener('submit', (e) => e.preventDefault());
	form.addEventListener('change', evaluate);
	evaluate();
}

/* ---------------------------------------------------------------- Interactive training: the story stops at each decision */
const stops = [];
if (PAGE === 'training') {
	for (const fs of $$('fieldset[data-bw-decision]')) {
		for (const id of (fs.getAttribute('data-bw-stops-at') || '').split(' ').filter(Boolean)) {
			const k = beats.findIndex((b) => b.id === id);
			if (k >= 0) stops.push({ at: tb[k].end - 0.05, fieldset: fs, met: false });
		}
	}
	stops.sort((a, b) => a.at - b.at);
	for (const d of $$('details[data-bw-feedback]')) d.hidden = true;
	for (const input of $$('input[data-bw-choose]')) {
		input.addEventListener('change', () => {
			const fs = input.closest('fieldset[data-bw-decision]');
			for (const o of $$('[data-bw-option]', fs)) {
				const mine = o.contains(input), fb = $('details[data-bw-feedback]', o);
				if (mine) o.setAttribute('data-bw-chosen', 'true'); else o.removeAttribute('data-bw-chosen');
				if (fb) { fb.hidden = !mine; fb.open = mine; }
			}
		});
	}
	for (const b of $$('button[data-bw-continue]')) b.addEventListener('click', () => { const fs = b.closest('fieldset[data-bw-decision]'); if (fs) fs.removeAttribute('aria-current'); play(); });
	for (const b of $$('button[data-bw-retry]')) b.addEventListener('click', () => {
		const fs = b.closest('fieldset[data-bw-decision]') || doc;
		for (const input of $$('input[data-bw-choose]', fs)) input.checked = false;
		for (const o of $$('[data-bw-option]', fs)) o.removeAttribute('data-bw-chosen');
		for (const d of $$('details[data-bw-feedback]', fs)) { d.hidden = true; d.open = false; }
	});
}
function asked() { for (const s of stops) if (!s.met && t >= s.at) { s.met = true; return s; } return null; }
function ask(fs) { fs.setAttribute('aria-current', 'true'); if (fs.scrollIntoView) fs.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' }); const first = $('input[data-bw-choose]', fs); if (first && first.focus) first.focus({ preventScroll: true }); }

/* ---------------------------------------------------------------- the YouTube episode: record each beat's footage and the soundtrack for FilmCraft */
if (PAGE === 'broadcast') {
	const R = window.SFXRecorder, status = $('[data-bw-record-status]'), recBtn = $('button[data-bw-record]'), stopBtn = $('button[data-bw-record-stop]'), wavBtn = $('button[data-bw-save-soundtrack]');
	const mime = R && R.supported ? R.supported(B.footage) : null;
	const unsupported = $('[data-bw-unsupported]');
	if (!mime && unsupported) unsupported.hidden = false;
	if (!mime && recBtn) recBtn.disabled = true;
	let folder = null, recording = false;
	const overlays = () => [$('[data-bw-labels]'), $('[data-bw-cards]'), $('[data-bw-caption]')].filter(Boolean);
	const run = (from, to) => new Promise((resolve) => { t = from; until = to; done = resolve; play(); });
	if (recBtn) recBtn.addEventListener('click', async () => {
		if (recording || !stage) return;
		folder = await R.chooseFolder();
		recording = true; recBtn.disabled = true; if (stopBtn) stopBtn.hidden = false;
		if (mode !== 'spatial') setMode('spatial');
		const kept = overlays().map((e) => [e, e.hidden]);
		for (const [e] of kept) e.hidden = true;
		const ext = mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
		for (let i = 0; i < tb.length && recording; i++) {
			if (status) status.textContent = fill(status.getAttribute('data-bw-recording') || words.broadcast.recording, { k: i + 1, n: tb.length });
			t = lead + tb[i].start; shotKey = ''; following = true; stage.following = true; update(true);
			await new Promise((r) => window.setTimeout(r, reduced ? 0 : S.moveMs));
			const rec = new R(canvas, B.footage, null);
			await rec.start();
			await run(lead + tb[i].start, lead + tb[i].end);
			const blob = await rec.stop();
			await R.save(folder, fill(B.footage.file, { n: i + 1, id: beats[i].id }) + '.' + ext, blob);
		}
		for (const [e, was] of kept) e.hidden = was;
		recording = false; recBtn.disabled = false; if (stopBtn) stopBtn.hidden = true;
		if (status) status.textContent = '';
	});
	if (stopBtn) stopBtn.addEventListener('click', () => { recording = false; pause(); });
	if (wavBtn) wavBtn.addEventListener('click', async () => {
		wavBtn.disabled = true;
		const blob = await window.SFXSoundtrack.renderWav(B.soundtrack, E, T, { leadSeconds: lead, tailSeconds: tail });
		if (!folder && R && R.chooseFolder) folder = await R.chooseFolder();
		await R.save(folder, B.soundtrack.wav.file, blob);
		wavBtn.disabled = false;
	});
}

/* ---------------------------------------------------------------- start: Spatial when the scene can be drawn, the story at its start */
Voice.dress($('[data-bw-caption]'), S.captions);
for (const [id, on] of [['captions', captionsOn], ['voice', voice.enabled]]) { const b = $(`button[data-bw-ctl="${id}"]`); if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
setMode(stage ? 'spatial' : 'flat');
setPlay();
})();
