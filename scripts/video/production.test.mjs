// node --test scripts/video/production.test.mjs. Exercise the actual scene clock across editorial cuts.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadLayer, timeOf } from '../../designs/scene-layer/scripts/layer.mjs';
import { availableTiming } from './narration.mjs';
import { readProduction, resolveEdition, filmTime, chaptersFor } from './plan.mjs';
import { descriptionOf } from './youtube.mjs';

const layer = loadLayer();
const production = readProduction('architectural-sovereignty');
const source = layer.scenes[production.scene];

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
