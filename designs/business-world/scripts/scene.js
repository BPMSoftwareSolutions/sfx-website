/* One scene of the business world in 3D (designs/business-world/scene.html): the episode on its lesson's own Spatial stage, played beat by beat.
 * The story at any moment is scripts/story.js's (the same for every page that plays it); this draws it on window.SFXEpisodeStage
 * (scripts/stage.js, on the shared engine) and fills the beat line and the caption. Every word comes from the data. It builds no markup: it
 * sets text, hidden, aria-pressed and classes on what the page already holds. */
(function () {
'use strict';
const W = window.SFXBusinessWorld, E = W.episode, T = W.timeline, S = W.stage, words = W.words, story = window.SFXStory.make(W);
const doc = document, root = doc.querySelector('[data-bw-figure]'), host = doc.querySelector('[data-bw-host]'), canvas = doc.querySelector('canvas[data-bw-canvas]');
const out = {
	beat: doc.querySelector('[data-bw-beat]'), clock: doc.querySelector('[data-bw-clock]'), count: doc.querySelector('[data-bw-count]'),
	caption: doc.querySelector('[data-bw-caption]'), record: doc.querySelector('[data-bw-record]'), conditions: doc.querySelector('[data-bw-conditions]'),
};
const playBtn = doc.querySelector('[data-bw-step="play"]'), expandBtn = doc.querySelector('[data-bw-tool="expand"]');
const labels = new Map(Array.from(doc.querySelectorAll('[data-bw-label]')).map((e) => [e.getAttribute('data-bw-label'), e]));
const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const { beats, tb, steps } = story;

let t = 0, playing = false, last = 0, raf = 0, following = true, shotKey = '';
const stage = new window.SFXEpisodeStage(canvas, host, W, { labels, onManual: () => { following = false; }, onLost: () => {} });

/* The lines as they are said: the subtitle (on or off, its look from stage.captions) and the voice (the episode's clips, stage.voice), each
 * as the viewer last chose, else as the data says. */
const Voice = window.SFXVoice, voice = new Voice(W.voice, root.getAttribute('data-bw-root') || '', S.voice);
let captionsOn = Voice.choice('captions', S.captions.shown);
voice.set(Voice.choice('voice', S.voice.shown));
Voice.dress(out.caption, S.captions);
const toggles = { captions: () => captionsOn, voice: () => voice.enabled };
const pressToggles = () => { for (const b of doc.querySelectorAll('[data-bw-toggle]')) b.setAttribute('aria-pressed', toggles[b.getAttribute('data-bw-toggle')]() ? 'true' : 'false'); };

/* The shot: the beat's frame and view, framed again whenever a beat or a step begins while the camera follows. */
function shoot(i, force) {
	const b = beats[i], frame = b.shot.frame === 'step' ? story.stepFrame(tb[i].steps, t) : b.shot.frame, key = i + '|' + JSON.stringify(frame);
	if (key === shotKey && !force) return;
	shotKey = key;
	if (following || force) stage.shot(frame, b.shot.view, reduced ? 0 : S.moveMs);
}

function render(force) {
	const i = story.beatAt(t), local = t - tb[i].start, b = beats[i], flow = story.flowState(steps, t);
	stage.state({ dots: flow.dots, nodes: flow.nodes, lit: flow.lit, current: flow.current, cast: story.castState(i, local) });
	shoot(i, force);
	out.beat.textContent = b.title;
	out.clock.textContent = b.clock ? fill(words.player.speakerSays, { speaker: words.player.storyTime, text: b.clock }) : '';
	out.count.textContent = fill(words.player.beatOf, { k: i + 1, n: beats.length });
	const now = story.lineAt(i, local), said = now.line, line = said && captionsOn ? story.captionOf(said) : '';
	voice.sync(said ? { beat: b.id, k: now.index } : null, said ? local - said.at : 0, playing);
	if (out.caption.textContent !== line) out.caption.textContent = line;
	out.caption.hidden = !line;
	out.record.textContent = b.record ? fill(words.player.speakerSays, { speaker: words.record.disposition, text: E.dispositions[b.record] }) : '';
	out.record.hidden = !b.record;
	out.conditions.textContent = (b.conditions || []).map((id) => W.conditions[id].condition).join(' · ');
	out.conditions.hidden = !(b.conditions || []).length;
}

/* ---------------------------------------------------------------- playing */
function setPlay() {
	playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
	playBtn.setAttribute('aria-label', playing ? words.spatial.pause : words.spatial.play);
	playBtn.title = playing ? words.spatial.pause : words.spatial.play;
}
function tick(now) {
	raf = 0;
	if (!playing) return;
	t = Math.min(T.seconds, t + Math.min(0.1, (now - last) / 1000));
	last = now;
	if (t >= T.seconds) { playing = false; setPlay(); }
	render(false);
	if (playing) raf = window.requestAnimationFrame(tick);
}
function play() {
	if (t >= T.seconds) t = 0;
	playing = true; following = true; stage.following = true;
	last = window.performance.now();
	setPlay(); render(true);
	if (!raf) raf = window.requestAnimationFrame(tick);
}
function pause() { playing = false; setPlay(); render(false); }
function toBeat(k) {
	t = tb[Math.max(0, Math.min(tb.length - 1, k))].start;
	following = true; stage.following = true;
	render(true);
}
function expand(on) {
	root.classList.toggle('is-expanded', on);
	expandBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
	const word = on ? words.spatial.collapse : words.spatial.expand;
	expandBtn.setAttribute('aria-label', word); expandBtn.title = word;
	window.requestAnimationFrame(() => stage.resize());
}

for (const b of doc.querySelectorAll('[data-bw-step]')) {
	b.addEventListener('click', () => {
		const step = b.getAttribute('data-bw-step'), i = story.beatAt(t);
		if (step === 'play') { if (playing) pause(); else play(); }
		else if (step === 'restart') { t = 0; following = true; stage.following = true; render(true); if (!playing) play(); }
		else if (step === 'previous') toBeat(i - (t - tb[i].start > 1 ? 0 : 1));
		else if (step === 'next') toBeat(i + 1);
	});
}
for (const b of doc.querySelectorAll('[data-bw-toggle]')) {
	b.addEventListener('click', () => {
		const which = b.getAttribute('data-bw-toggle');
		if (which === 'captions') { captionsOn = !captionsOn; Voice.keep('captions', captionsOn); }
		else if (which === 'voice') { voice.set(!voice.enabled); Voice.keep('voice', voice.enabled); }
		pressToggles(); render(false);
	});
}
for (const b of doc.querySelectorAll('[data-bw-tool]')) {
	b.addEventListener('click', () => {
		const tool = b.getAttribute('data-bw-tool');
		if (tool === 'expand') { expand(!root.classList.contains('is-expanded')); return; }
		following = false;
		stage.tool(tool);
		for (const v of doc.querySelectorAll('[data-bw-tool="top"], [data-bw-tool="tilted"]')) v.setAttribute('aria-pressed', v === b ? 'true' : 'false');
	});
}
doc.addEventListener('keydown', (e) => {
	if ((e.target && e.target.closest && e.target.closest('input, select, textarea')) || e.altKey || e.ctrlKey || e.metaKey) return;
	const k = e.key, tool = (id) => doc.querySelector('[data-bw-tool="' + id + '"]').click();
	if (k === ' ' || k === 'p' || k === 'P') { e.preventDefault(); playBtn.click(); }
	else if (k === '[') toBeat(story.beatAt(t) - 1);
	else if (k === ']') toBeat(story.beatAt(t) + 1);
	else if (k === 't' || k === 'T') tool('top');
	else if (k === 'v' || k === 'V') tool('tilted');
	else if (k === '+' || k === '=') tool('zoom-in');
	else if (k === '-' || k === '_') tool('zoom-out');
	else if (k === '0') tool('fit');
	else if (k === 'Escape' && root.classList.contains('is-expanded')) expand(false);
});

pressToggles();
render(true);
setPlay();
})();
