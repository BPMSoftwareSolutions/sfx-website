// node --test scripts/video/production.test.mjs. Exercise the actual scene clock across editorial cuts.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadLayer, soundBytes, timeOf } from '../../designs/scene-layer/scripts/layer.mjs';
import { availableTiming, mixSceneEffects } from './narration.mjs';
import { readProduction, resolveEdition, filmTime, chaptersFor, here, settings } from './plan.mjs';
import { narrationFindings } from './speech.mjs';
import { descriptionOf } from './youtube.mjs';

const layer = loadLayer();
const production = readProduction('architectural-sovereignty');
const source = layer.scenes[production.scene];

test('the passing case selects the camera image and starts the devices when it reaches the sensor', () => {
  const scene = structuredClone(layer.scenes['delayed-bag-world']);
  const sensor = scene.passages.find(p => p.responses.some(r => r.print === 'detection'));
  const axis = ['x', 'y', 'z'].indexOf(sensor.axis);
  const eye = scene.things.find(t => t.id === sensor.station);
  const move = scene.tracks.find(t => t.move === 'hero' && t.along.way === sensor.along.way);
  function inspect() {
    const route = timeOf(layer, scene).path();
    const events = route.passages.filter(e => e.station === eye.id);
    assert.ok(new Set(events.map(e => e.mover)).size > 1);
    for (const event of events) {
      const before = route.at(event.start - 0.001), at = route.at(event.start);
      assert.ok(Math.abs(at.place[event.mover].at[axis] - eye.at[axis]) < 1e-7);
      assert.notEqual(before.pose.camera?.track, at.pose.camera.track);
      assert.equal(at.pose.camera.elapsed, 0);
      assert.ok(at.effects.some(c => c.thing === 'camera' && c.offset === 0));
      assert.ok(at.effects.some(c => c.thing === eye.id && c.offset === 0));
      const response = sensor.responses.find(r => r.print === 'detection' && r.mover === event.mover);
      assert.equal(at.printing['detection|panel'].asset, response.asset);
    }
    return events.find(e => e.mover === 'hero').start;
  }
  const initial = inspect();
  move.seconds *= 0.8;
  const faster = inspect();
  assert.ok(Math.abs((faster - move.start) / (initial - move.start) - 0.8) < 1e-7);
  eye.at[axis] += 0.1;
  assert.ok(inspect() > faster);
});

test('an exported effect starts at the crossing on a stretched film clock and survives a narration-free edit', (t) => {
  const scene = structuredClone(layer.scenes['delayed-bag-world']);
  const sensor = scene.things.find(s => s.id === 'scan-arch');
  scene.effects = scene.effects.filter(e => e.object === sensor.object);
  const route = timeOf(layer, scene).path();
  const event = route.passages.find(e => e.station === sensor.id && e.mover === 'hero');
  const span = { from: event.start - 0.2, to: event.start + 0.4, start: 0, end: 1.2 };
  const mix = { spans: [span], seconds: span.end, audio: null, cues: [] };
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-effect-'));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  const program = mixSceneEffects({ layer, scene, edition: {}, profile: { fps: 30 } }, mix, work);
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', program.audio, '-ar', '16000', '-ac', '1', '-f', 'f32le', '-']);
  const signal = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
  const onset = signal.findIndex(sample => Math.abs(sample) > 0.001) / 16000;
  const effect = scene.effects[0], wav = soundBytes(layer.sound[effect.clip]);
  const gain = layer.layer.effects.volume * effect.gain;
  const recording = new Int16Array(wav.buffer, wav.byteOffset + 44, (wav.length - 44) / 2);
  const attack = recording.findIndex(sample => Math.abs(sample * gain / 32768) > 0.001) / wav.readUInt32LE(24);
  const expected = filmTime([span], event.start + attack);
  assert.ok(Math.abs(onset - expected) < 0.001, 'reader onset ' + onset + ', expected ' + expected);
  assert.ok(Math.abs(signal.length / 16000 - span.end) < 0.001);
});

test('an interrupted or excluded trip cannot trigger the reader', () => {
  const scene = structuredClone(layer.scenes['delayed-bag-world']);
  const scanner = scene.passages.find(p => p.station === 'scan-arch');
  const move = scene.tracks.find(x => x.move === 'hero' && x.along.way === scanner.along.way);
  const crossing = p => p.passages.find(e => e.station === scanner.station && e.mover === move.move);
  const when = crossing(timeOf(layer, scene).path()).start;
  scene.choices = [{
    id: 'take', chosen: 'reader',
    options: [{ id: 'reader', from: move.start, to: when + 0.5 }, { id: 'bypass', from: when + 1, to: when + 2 }]
  }];
  const clock = timeOf(layer, scene);
  assert.ok(crossing(clock.path()));
  assert.equal(crossing(clock.path({ take: 'bypass' })), undefined);
  scene.tracks.push({ go: move.move, to: [0, 0, 0], speed: 1, start: when - 0.2 });
  const interrupted = timeOf(layer, scene).path();
  assert.equal(crossing(interrupted), undefined);
  assert.ok(interrupted.at(when).effects.every(c => c.thing !== scanner.station));
});

test('the narration, first monitor and cue sheet follow the same case when its belt timing changes', () => {
  // The scene's own narration, which follows the case: the film's edition speaks its own lines over the same scene.
  const film = readProduction('delayed-bag');
  const plan = resolveEdition(film, { ...film.editions[0], narration: { mode: 'spoken' } }, layer);
  const { scene, cuePlan } = plan;
  const line = scene.tracks.find(t => t.say && t.on?.cross === 'infeed-reader');
  const move = scene.tracks.find(t => t.move === line.on.mover && t.along?.way === 'leg-1');
  const receipt = cuePlan.cues.find(c => c.on.station === line.on.cross && c.play.some(r => r.kind === 'sound'));

  function inspect() {
    const clock = timeOf(plan.layer, scene);
    const path = clock.path();
    const hit = path.passages.find(p => p.mover === line.on.mover && p.station === line.on.cross);
    const speech = path.narration.filter(t => t.say === line.say);
    assert.deepEqual(speech.map(t => t.start), [hit.start]);
    assert.equal(path.at(hit.start - 0.01).pose.route.action, 'standby');
    assert.equal(path.at(hit.start + 0.01).pose.route.action, 'run');
    const fired = globalThis.SFXCues.firings(path, scene, plan.layer.catalog, cuePlan);
    assert.ok(fired.some(f => f.cue === receipt.key && f.a === hit.start));
    return hit.start;
  }
  const first = inspect();
  move.start += 2;
  assert.equal(inspect(), first + 2);
  scene.tracks.push({ go: move.move, to: [0, 0, 0], speed: 1, start: first });
  const path = timeOf(plan.layer, scene).path();
  assert.ok(path.passages.some(p => p.station === line.on.cross && p.mover !== line.on.mover));
  assert.ok(path.narration.every(t => t.say !== line.say));
});

test('excluded branch footage contributes no film time, chapter duration or speech', () => {
  const selected = source.choices[0];
  const alternate = selected.options.find(option => option.id !== selected.chosen);
  const full = production.editions[0];
  const edition = { ...full, choices: { [selected.id]: selected.chosen } };
  const plan = resolveEdition(production, edition, layer);
  const edit = availableTiming(plan.scene, '', { ...edition, ranges: plan.ranges, narration: { mode: 'silent' } });
  assert.equal(edit.seconds, source.time.seconds - (alternate.to - alternate.from));
  assert.equal(filmTime(edit.spans, alternate.from), filmTime(edit.spans, alternate.to));
  assert.equal(chaptersFor(plan.scene, edit).reduce((ms, c) => ms + c.end - c.start, 0), Math.round(edit.seconds * 1000));
  const line = source.tracks.find(t => t.say && t.start >= alternate.from && t.start < alternate.to);
  assert.ok(line);
  // The narration planner is pointed at the removed branch only. It must finish without opening a voice cache.
  const audio = availableTiming(plan.scene, '', { ranges: plan.ranges, narration: { mode: 'spoken', lines: [line] } });
  assert.deepEqual(audio.cues, []);
});

test('zoom moves play on the same scene clock and edition overrides leave the source reusable', () => {
  const before = JSON.stringify(source);
  for (const edit of production.editions.filter(e => e.shots?.some(s => s.endZoom))) {
    const plan = resolveEdition(production, edit, layer);
    const clock = timeOf(layer, plan.scene);
    for (const shot of edit.shots.filter(s => s.endZoom)) {
      // Play the shot on the branch it was authored in.
      const picked = Object.fromEntries((plan.scene.choices ?? []).flatMap(c =>
        c.options.filter(o => o.from <= shot.start && shot.start < o.to).map(o => [c.id, o.id])));
      const player = clock.path(picked);
      for (const fraction of [0, 0.25, 0.75]) {
        const at = shot.start + shot.seconds * fraction;
        // An even rate of magnification: equal ratios in equal times.
        const expected = shot.zoom * (shot.endZoom / shot.zoom) ** fraction;
        assert.ok(Math.abs(player.at(at).focus.zoom - expected) < 1e-6, edit.id + ' shot at ' + shot.start);
      }
    }
  }
  assert.equal(JSON.stringify(source), before);
});

test('a YouTube description carries the edition, the scene source and the delivery chapters as timestamps', () => {
  const youtube = production.editions.find(e => e.youtube).youtube;
  const limits = { descriptionBytes: 5000, chapters: 3, chapterSeconds: 10 };
  const chapters = [{ title: 'One', start: 0, end: 18964 }, { title: 'Two', start: 18964, end: 66445 }, { title: 'Three', start: 66445, end: 3725000 }, { title: 'Four', start: 3725000, end: 3740000 }];
  const text = descriptionOf(youtube, source, chapters, limits);
  assert.ok(text.startsWith(youtube.description[0]));
  assert.ok(text.includes(source.source.description));
  assert.ok(text.endsWith('0:00 One\n0:18 Two\n1:06 Three\n1:02:05 Four'));
  // YouTube makes no chapters of a list it would refuse, so none is written.
  assert.ok(!descriptionOf(youtube, source, chapters.slice(0, 2), limits).includes('0:00'));
  assert.ok(!descriptionOf(youtube, source, [{ ...chapters[0], end: 9000 }, ...chapters.slice(1)], limits).includes('0:00'));
});

test('every spoken edition says only lines that read as speech, and a line written as a caption is found', () => {
  for (const file of fs.readdirSync(path.join(here, 'productions')).filter((f) => f.endsWith('.json'))) {
    const p = readProduction(file.slice(0, -5));
    for (const e of p.editions) assert.deepEqual(narrationFindings(e, layer.scenes[p.scene], settings.speech.rules), [], p.id + ' ' + e.id);
  }
  const caption = { narration: { mode: 'spoken', lines: [{ start: 9, say: 'Search. Find a route to the gate.' }] } };
  assert.ok(narrationFindings(caption, source, settings.speech.rules).some((f) => f.includes('"Search."')));
});
