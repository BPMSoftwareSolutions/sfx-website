/* The episode's voices in the browser, written once for every page that plays the story (scene.html and every stage page): one clip per line,
 * spoken by FilmCraft in its speaker's voice and listed in voice/<episode>.json (made by scripts/film.mjs --voice; the film is assembled from
 * the same clips, so a line sounds the same in the studio and in the film). The controller tells it, every frame, which line is being said
 * and how far into it the story is; it starts that line's clip, keeps it in step, pauses it with the story and drops it when the story moves on.
 *
 *   const voice = new SFXVoice(manifest, root, settings);   // manifest: window.SFXBusinessWorld.voice (null when none is made);
 *                                                            // root: the page's way to the design folder ('' or '../'); settings: stage.voice
 *   voice.sync({ beat, k } | null, offsetSeconds, playing);  voice.enabled = true | false;  voice.ready (a clip list exists)
 * It plays through an Audio element it keeps to itself, never one in the page; it builds no markup. */
(function () {
'use strict';
function SFXVoice(manifest, root, settings) {
	this.clips = new Map((manifest ? manifest.lines : []).map((l) => [l.beat + '|' + l.k, l]));
	this.root = root; this.volume = settings.volume; this.ready = this.clips.size > 0;
	this.enabled = settings.shown && this.ready; this.audio = null; this.key = null;
}
/* The line being said now ({beat, k}, or null between lines), how many seconds into it, and whether the story is playing. */
SFXVoice.prototype.sync = function (line, offset, playing) {
	const key = line ? line.beat + '|' + line.k : null, clip = key && this.clips.get(key);
	if (key !== this.key) { this.drop(); this.key = key; }
	if (!this.enabled || !playing || !clip || offset >= clip.seconds) { if (this.audio && !this.audio.paused) this.audio.pause(); return; }
	if (!this.audio) {
		const a = new window.Audio(this.root + clip.file);
		a.volume = this.volume;
		// Starting partway into a line (a jump, a resume after a seek): begin where the story is, once the clip knows its length.
		if (offset > 0.25) a.addEventListener('loadedmetadata', () => { a.currentTime = Math.min(offset, clip.seconds); }, { once: true });
		this.audio = a;
	}
	if (this.audio.paused && !this.audio.ended) { const p = this.audio.play(); if (p && p.catch) p.catch(() => {}); }
};
SFXVoice.prototype.drop = function () { if (this.audio) { this.audio.pause(); this.audio = null; } };
SFXVoice.prototype.set = function (on) { this.enabled = on && this.ready; if (!this.enabled) this.drop(); };

/* What the viewer chose for the lines (captions on or off, voice on or off), kept in this browser. Without it the data's defaults stand. */
const KEY = 'sfx.business-world.';
SFXVoice.choice = function (name, fallback) { try { const v = window.localStorage.getItem(KEY + name); return v === null ? fallback : v === 'on'; } catch (e) { return fallback; } };
SFXVoice.keep = function (name, on) { try { window.localStorage.setItem(KEY + name, on ? 'on' : 'off'); } catch (e) { /* not kept: the choice lasts this visit */ } };
/* The subtitle's look from stage.captions: its type size and whether it sits at the top or the bottom of the frame. */
SFXVoice.dress = function (caption, captions) {
	if (!caption) return;
	caption.style.setProperty('--bw-caption-size', String(captions.size));
	caption.style.setProperty('--bw-lines', String(captions.lines));
	caption.classList.toggle('bw-caption-top', captions.position === 'top');
};
window.SFXVoice = SFXVoice;
})();
