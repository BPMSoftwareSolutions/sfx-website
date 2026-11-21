// Renders an episode's footage for the film: the 3D stage alone (no labels, no subtitle, no controls; the film adds its captions and cards),
// frame by frame, in the installed Chrome (headless, WebGL on the CPU, through the Learning Studio's own pipe helper), and the soundtrack the
// pages play. Each beat becomes <folder>/beat-<n>-<id>/<frame>.jpg at data/broadcast.json footage.fps and frame size; the soundtrack becomes
// <folder>/<soundtrack.wav.file>, with the title card's seconds before the story and the end card's after it. Then film.mjs makes the film:
//
//   node designs/business-world/scripts/footage.mjs [--out <folder>] [--beats 1,3] [--quality 0.9]
//   node designs/business-world/scripts/film.mjs --footage <folder>
//
// --out defaults to designs/business-world/<film.workdir>-footage (kept out of git with the film). --beats renders some beats only. The
// frames are scene.html?render's own (scripts/scene.js SFXRender): the same story, the same shots and the same camera moves as playing.
// A renderer, not a check: it proves nothing about the pages; it makes the pictures the film is cut from.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, loadWorld } from './world.mjs';
import { launch } from '../../sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs';

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const W = loadWorld();
const B = W.broadcast;
const out = resolve(opt('--out') ?? join(DESIGN, W.footage));
const only = opt('--beats') ? new Set(opt('--beats').split(',').map(Number)) : null;
const quality = Number(opt('--quality') ?? 0.9);
const fps = B.footage.fps;

const browser = await launch({ webgl: true });
try {
  const page = await browser.page({ width: B.frame.width, height: B.frame.height });
  await page.goto(`${pathToFileURL(join(DESIGN, W.episode === W.episodes[0] ? 'scene.html' : `scene-${W.episode.id}.html`)).href}?render`);
  const beats = await page.until('window.SFXRender && window.SFXRender.beats', 60000);
  if (!beats) throw new Error(`scene.html?render never became ready: ${page.errors.join(' | ') || 'no error reported'}`);
  mkdirSync(out, { recursive: true });
  const started = Date.now();
  let frames = 0;
  for (const [i, b] of beats.entries()) {
    if (only && !only.has(i + 1)) continue;
    const dir = join(out, B.footage.file.replace('{n}', String(i + 1)).replace('{id}', b.id));
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const count = Math.round((b.end - b.start) * fps);
    for (let f = 0; f < count; f++) {
      const data = await page.evaluate(`SFXRender.frame(${b.start + f / fps}, ${quality})`);
      writeFileSync(join(dir, `${String(f).padStart(6, '0')}.jpg`), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
    }
    frames += count;
    console.log(`  beat ${i + 1} ${b.id}: ${count} frames (${((Date.now() - started) / 1000).toFixed(0)} s so far)`);
  }
  // The soundtrack: the pages' own score (scripts/soundtrack.js), rendered whole with the title card before it and the end card after it.
  await page.evaluate(readFileSync(join(DESIGN, 'scripts/soundtrack.js'), 'utf8'));
  const wav = await page.evaluate(`(async () => {
    const W = window.SFXBusinessWorld;
    const blob = await window.SFXSoundtrack.renderWav(W.broadcast.soundtrack, W.episode, W.timeline, { leadSeconds: ${B.titleCard.seconds}, tailSeconds: ${B.debriefCard.seconds} });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let text = '';
    for (let k = 0; k < bytes.length; k += 32768) text += String.fromCharCode.apply(null, bytes.subarray(k, k + 32768));
    return btoa(text);
  })()`);
  writeFileSync(join(out, B.soundtrack.wav.file), Buffer.from(wav, 'base64'));
  if (page.errors.length) console.log(`  the page reported: ${page.errors.slice(0, 3).join(' | ')}`);
  console.log(`footage: ${frames} frames and ${B.soundtrack.wav.file} in ${out} (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  await page.close();
} finally {
  await browser.close();
}
