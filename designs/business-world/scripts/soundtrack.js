// The business world's score: WebAudio only, no samples. Data: data/broadcast.json "soundtrack".
// Usage: const s = new SFXSoundtrack(broadcast.soundtrack); await s.start(); s.setIntensity(0.5); s.cue('chime');
//        s.stream() for a recorder; s.stop(); SFXSoundtrack.renderWav(soundtrack, episode, timeline, { leadSeconds, tailSeconds }).
// Live playback and the WAV share one score function, so they play the same notes. No randomness: variation comes from beat indexes.
(function () {
  'use strict';

  var AHEAD = 0.25;      // seconds scheduled in advance (live)
  var TICK_MS = 50;      // scheduler wake-up (live)
  var BAR = 4;           // beats to a bar
  var CHORD = [0, 2, 4]; // scale degrees stacked in a pad chord
  var ROOTS = [0, 3, 4, 2]; // scale degrees the pad's chords walk through, by bar
  var ATTACK = 0.04;     // seconds
  var FLOOR = 0.0001;    // exponential ramps cannot reach zero

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  // The frequency of a scale degree (it may run past the scale's length into the octave above), at an octave offset.
  function degreeHz(cfg, degree, octave) {
    var n = cfg.scale.length;
    var oct = Math.floor(degree / n);
    var semi = cfg.scale[((degree % n) + n) % n] + 12 * oct;
    return cfg.rootHz * Math.pow(2, (semi / 12) + octave);
  }

  function bpmAt(cfg, intensity) { return cfg.bpm[0] + (cfg.bpm[1] - cfg.bpm[0]) * clamp01(intensity); }

  // One decaying note into `out`.
  function note(ctx, out, wave, hz, t, dur, peak, filterHz, attack) {
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz, t);
    g.gain.setValueAtTime(FLOOR, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, FLOOR), t + attack);
    g.gain.exponentialRampToValueAtTime(FLOOR, t + dur);
    osc.connect(g);
    var tail = g;
    if (filterHz) {
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterHz, t);
      g.connect(f);
      tail = f;
    }
    tail.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  // A sustained pad note: rises, holds, falls (so a chord breathes across its bar).
  function pad(ctx, out, wave, hz, t, dur, peak) {
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz, t);
    var rise = Math.min(dur * 0.25, 0.6);
    g.gain.setValueAtTime(FLOOR, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, FLOOR), t + rise);
    g.gain.setValueAtTime(Math.max(peak, FLOOR), t + dur - rise);
    g.gain.exponentialRampToValueAtTime(FLOOR, t + dur + rise);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + dur + rise + 0.05);
  }

  // Schedule beat k at time t, with the intensity there and the beat's length in seconds.
  function beat(ctx, out, cfg, k, t, intensity, len) {
    var bar = Math.floor(k / BAR);
    var pos = k % BAR;
    cfg.layers.forEach(function (layer) {
      if (intensity < layer.from) return;
      if (layer.id === 'pad') {
        if (pos !== 0) return;
        var rootDeg = ROOTS[bar % ROOTS.length];
        CHORD.forEach(function (c) { pad(ctx, out, layer.wave, degreeHz(cfg, rootDeg + c, layer.octave), t, len * BAR, layer.gain / CHORD.length); });
      } else if (layer.id === 'pulse') {
        var deg = (k * 3 + bar) % (cfg.scale.length * 2);
        note(ctx, out, layer.wave, degreeHz(cfg, deg, layer.octave), t, len * 0.9, layer.gain, layer.filterHz, ATTACK / 2);
      } else if (layer.id === 'bass') {
        if (pos % 2 !== 0) return;
        note(ctx, out, layer.wave, degreeHz(cfg, 0, layer.octave), t, len * 1.8, layer.gain, layer.filterHz, ATTACK);
      } else if (layer.id === 'tick') {
        var off = t + len / 2;
        note(ctx, out, layer.wave, degreeHz(cfg, 0, layer.octave), off, len * 0.2, layer.gain, layer.filterHz, 0.005);
      }
    });
  }

  function cueNotes(ctx, out, cfg, name, t) {
    var c = cfg.cues[name];
    if (!c) return;
    c.notes.forEach(function (semi, i) {
      note(ctx, out, 'sine', cfg.rootHz * Math.pow(2, semi / 12 + 1), t + i * 0.03, c.seconds, c.gain / c.notes.length, 0, 0.01);
    });
  }

  function SFXSoundtrack(cfg) {
    this.cfg = cfg;
    this.running = false;
    this.ctx = null;
    this.master = null;
    this.dest = null;
    this.timer = null;
    this.ramp = { from: 0, to: 0, t0: 0 };
    this.next = 0;
    this.k = 0;
  }

  SFXSoundtrack.prototype.ensure = function () {
    if (this.ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.cfg.master;
    this.master.connect(this.ctx.destination);
    this.dest = this.ctx.createMediaStreamDestination();
    this.master.connect(this.dest);
  };

  SFXSoundtrack.prototype.intensityAt = function (t) {
    var r = this.ramp;
    var span = this.cfg.rampSeconds;
    if (span <= 0 || t >= r.t0 + span) return r.to;
    if (t <= r.t0) return r.from;
    return r.from + (r.to - r.from) * ((t - r.t0) / span);
  };

  SFXSoundtrack.prototype.setIntensity = function (x) {
    var now = this.ctx ? this.ctx.currentTime : 0;
    this.ramp = { from: this.intensityAt(now), to: clamp01(x), t0: now };
  };

  SFXSoundtrack.prototype.start = async function () {
    this.ensure();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    if (this.running) return;
    var now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.cfg.master, now);
    this.ramp = { from: this.ramp.to, to: this.ramp.to, t0: now };
    this.next = now + 0.05;
    this.k = 0;
    this.running = true;
    var self = this;
    var pump = function () {
      var horizon = self.ctx.currentTime + AHEAD;
      while (self.next < horizon) {
        var i = self.intensityAt(self.next);
        var len = 60 / bpmAt(self.cfg, i);
        beat(self.ctx, self.master, self.cfg, self.k, self.next, i, len);
        self.next += len;
        self.k += 1;
      }
    };
    pump();
    this.timer = window.setInterval(pump, TICK_MS);
  };

  SFXSoundtrack.prototype.stop = function () {
    if (this.timer !== null) { window.clearInterval(this.timer); this.timer = null; }
    this.running = false;
    if (this.ctx) {
      var now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0, now, 0.05);
    }
  };

  SFXSoundtrack.prototype.cue = function (name) {
    this.ensure();
    cueNotes(this.ctx, this.master, this.cfg, name, this.ctx.currentTime + 0.02);
  };

  SFXSoundtrack.prototype.stream = function () {
    this.ensure();
    return this.dest.stream;
  };

  function writeText(view, at, text) { for (var i = 0; i < text.length; i++) view.setUint8(at + i, text.charCodeAt(i)); }

  function encodeWav(buffer) {
    var ch = buffer.numberOfChannels;
    var frames = buffer.length;
    var bytes = frames * ch * 2;
    var out = new ArrayBuffer(44 + bytes);
    var v = new DataView(out);
    writeText(v, 0, 'RIFF');
    v.setUint32(4, 36 + bytes, true);
    writeText(v, 8, 'WAVE');
    writeText(v, 12, 'fmt ');
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, ch, true);
    v.setUint32(24, buffer.sampleRate, true);
    v.setUint32(28, buffer.sampleRate * ch * 2, true);
    v.setUint16(32, ch * 2, true);
    v.setUint16(34, 16, true);
    writeText(v, 36, 'data');
    v.setUint32(40, bytes, true);
    var data = [];
    for (var c = 0; c < ch; c++) data.push(buffer.getChannelData(c));
    var at = 44;
    for (var i = 0; i < frames; i++) {
      for (var j = 0; j < ch; j++) {
        var s = Math.max(-1, Math.min(1, data[j][i]));
        v.setInt16(at, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        at += 2;
      }
    }
    return new Blob([out], { type: 'audio/wav' });
  }

  SFXSoundtrack.renderWav = async function (cfg, episode, timeline, opts) {
    var lead = (opts && opts.leadSeconds) || 0;
    var tail = (opts && opts.tailSeconds) || 0;
    var beats = timeline.beats;
    var intensities = episode.beats.map(function (b) { return clamp01(b.sound.intensity); });
    var end = beats.length ? beats[beats.length - 1].end : 0;
    var total = lead + end + tail;
    var rate = cfg.wav.sampleRate;
    var ctx = new OfflineAudioContext(2, Math.ceil(total * rate), rate);
    var master = ctx.createGain();
    master.gain.value = cfg.master;
    master.connect(ctx.destination);

    // The intensity over time: the first beat's before the film, then each beat's from its start, ramped over rampSeconds.
    var points = beats.map(function (b, i) { return { t: lead + b.start, v: intensities[i] }; });
    function intensityAt(t) {
      var cur = points.length ? points[0].v : 0;
      for (var i = 0; i < points.length; i++) {
        if (t < points[i].t) break;
        var prev = i ? points[i - 1].v : points[0].v;
        var f = cfg.rampSeconds > 0 ? Math.min(1, (t - points[i].t) / cfg.rampSeconds) : 1;
        cur = prev + (points[i].v - prev) * f;
      }
      return cur;
    }

    var t = 0;
    var k = 0;
    while (t < total) {
      var i = intensityAt(t);
      var len = 60 / bpmAt(cfg, i);
      beat(ctx, master, cfg, k, t, i, len);
      t += len;
      k += 1;
    }
    beats.forEach(function (b, n) {
      var cues = (episode.beats[n].sound && episode.beats[n].sound.cues) || [];
      cues.forEach(function (c) { cueNotes(ctx, master, cfg, c.cue, lead + b.start + c.at); });
    });

    return encodeWav(await ctx.startRendering());
  };

  window.SFXSoundtrack = SFXSoundtrack;
})();
