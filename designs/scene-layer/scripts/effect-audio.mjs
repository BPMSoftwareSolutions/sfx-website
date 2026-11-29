// Render the active scene cues to a mono float PCM stem on an edition's exact picture clock.
// Each block starts at a frame, passage, edit or voice boundary. Buffered clips retain their phase across blocks and cuts.
import fs from 'node:fs';
import { effectsOf, soundBytes, timeOf } from './layer.mjs';

export function writeEffectStem(file, { layer, scene, edition, profile, cuePlan, cueAudio }, mix, rate) {
  const base = timeOf(layer, scene);
  const clock = cuePlan ? cueAudio.clock(base) : base;
  const clips = new Map();
  for (const [id, clip] of Object.entries(cuePlan?.clips ?? effectsOf(layer, scene))) {
    const wav = cuePlan ? cueAudio.bytes(id, clip) : soundBytes(clip);
    if (!wav) throw new Error('Invalid effect recording: ' + id);
    const samples = new Float32Array((wav.length - 44) / 2);
    for (let i = 0; i < samples.length; i++) samples[i] = wav.readInt16LE(44 + i * 2) / 32768;
    clips.set(id, { samples, hz: wav.readUInt32LE(24) });
  }
  const policy = layer.layer.effects;
  let level = policy.volume;
  const smoothing = 1 - Math.exp(-1 / (rate * policy.fade));
  const cuts = clock.choices.flatMap(c => c.options.flatMap(o => [o.from, o.to]));
  // A viewport insert changes only the picture; it introduces no sample boundary in the sound.
  const edges = scene.tracks.filter(t => t.start !== undefined && !t.insert).flatMap(t => [t.start, t.start + (t.seconds ?? 0)]);
  const selected = edition.choices ?? {};
  const fd = fs.openSync(file, 'wx');
  try {
    for (const span of mix.spans) {
      const stretch = (span.end - span.start) / (span.to - span.from);
      const film = a => span.start + (a - span.from) * stretch;
      const authored = t => span.from + (t - span.start) / stretch;
      const cutsHere = cuts.filter(a => span.from < a && a < span.to);
      const sections = [...new Set([span.from, ...cutsHere, span.to])].sort((a, b) => a - b);
      for (let section = 1; section < sections.length; section++) {
        const from = sections[section - 1], to = sections[section];
        const choices = clock.editorialChoices(from, selected);
        const path = clock.path(choices);
        const firings = cuePlan ? cueAudio.firings(base.path(choices)).flatMap(f => f.aEnd === undefined ? [f.a] : [f.a, f.aEnd]) : [];
        const begin = film(from), end = film(to);
        const times = [begin, end];
        for (const a of [...edges, ...firings, ...path.passages.map(p => p.start)]) if (from < a && a < to) times.push(film(a));
        for (const cue of mix.cues) {
          const stop = cue.at + cue.seconds;
          if (cue.at > begin && cue.at < end) times.push(cue.at);
          if (stop > begin && stop < end) times.push(stop);
        }
        for (let frame = Math.floor(begin * profile.fps) + 1; frame / profile.fps < end; frame++) times.push(frame / profile.fps);
        times.sort((a, b) => a - b);
        for (let i = 1; i < times.length; i++) {
          const t = times[i - 1], until = times[i];
          const first = Math.round(t * rate), count = Math.round(until * rate) - first;
          if (!count) continue;
          const a = authored(t);
          const live = path.at(a).effects;
          // A link plays on the scene's played clock; rig cycles also honor the playback rate returned by that clock.
          const playedRate = (path.played(authored(until)) - path.played(a)) / (until - t);
          const out = new Float32Array(count);
          for (const cue of live) {
            const { samples, hz } = clips.get(cue.clip);
            const step = hz * cue.rate * playedRate / rate;
            let pos = cue.offset * hz;
            for (let k = 0; k < count; k++, pos += step) {
              if (cue.loop) pos %= samples.length;
              else if (pos >= samples.length) break;
              const lo = Math.floor(pos), hi = lo + 1 < samples.length ? samples[lo + 1] : cue.loop ? samples[0] : 0;
              out[k] += cue.gain * (samples[lo] + (pos - lo) * (hi - samples[lo]));
            }
          }
          const talking = mix.cues.some(c => c.at <= t && t < c.at + c.seconds);
          const target = policy.volume * (talking ? policy.underVoice : 1);
          for (let k = 0; k < count; k++) {
            level += (target - level) * smoothing;
            out[k] *= level;
          }
          fs.writeFileSync(fd, Buffer.from(out.buffer, out.byteOffset, out.byteLength));
        }
      }
    }
  } finally {
    fs.closeSync(fd);
  }
}
