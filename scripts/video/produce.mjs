// From the repo root: npm run video -- <check|render> <production-id|file.json> [--edition id] [--out dir] [--work dir] [--retake from,to]
// npm run video -- scout <production> --edition <id> --at <authored-second> [--at <second> ...] writes camera stills.
// npm run video -- thumbnail <production> --edition <id> writes the edition's thumbnail alone, for review.
// npm run video -- youtube-sign-in, once; then npm run video -- publish <delivery-dir> [--dry-run] [--privacy private|unlisted|public].
// npm run video -- doctor [--spoken] checks the installed native tools. Times are seconds on the authored scene clock.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { launch } from '../../designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs';
import { start } from '../../designs/scene-layer/scripts/serve.mjs';
import { start as startCueServer } from '../../designs/scene-cues/scripts/serve.mjs';
import { ROOT, loadLayer } from '../../designs/scene-layer/scripts/layer.mjs';
import { readProduction, resolveEdition, checked, here, json, settings } from './plan.mjs';
import { toolchain, fileHash, digest, run, requireEncoders } from './tools.mjs';
import { recorder } from './capture.mjs';
import { prepareNarration, mixSceneEffects } from './narration.mjs';
import { packageMovie, verifyMovie, contactSheet } from './media.mjs';
import { signIn, publicationOf, publish } from './youtube.mjs';

const local = path.join(ROOT, 'data', 'video');
const mkdir = (dir) => fs.mkdirSync(dir, { recursive: true });
const progress = (message) => process.stderr.write(message + '\n');
const mediaCode = ['produce.mjs', 'media.mjs', 'capture.mjs', 'plan.mjs', 'narration.mjs', 'tools.mjs'];

async function validatedDelivery(dir, key) {
  const receipt = checked('receipt', json(path.join(dir, 'receipt.json')), dir);
  if (receipt.inputDigest !== key) throw new Error('Receipt does not match the render inputs.');
  const mediaName = receipt.edition + '.' + receipt.profile.container;
  if (![mediaName, 'shots.jpg'].every((name) => receipt.files.some((f) => f.name === name)))
    throw new Error('The receipt must identify the movie and its shot sheet.');
  for (const f of receipt.files)
    if ((await fileHash(path.join(dir, f.name))) !== f.sha256) throw new Error('Delivery digest differs for ' + f.name);
  return receipt;
}

async function openCapture({ scene, edition, profile, card, layer, cuePlan }, chain) {
  let server, browser;
  try {
    server = cuePlan ? await startCueServer(0, { L: layer, plan: cuePlan }) : await start(0, scene);
    browser = await launch({
      webgl: true,
      executable: chain.chrome,
      args:
        process.platform === 'darwin'
          ? ['--use-angle=metal', '--disable-renderer-backgrounding']
          : ['--disable-renderer-backgrounding']
    });
    const page = await browser.page({ ...profile, reducedMotion: true });
    await page.goto(server.url + 'scenes/' + encodeURIComponent(scene.id) + '?t=0');
    if (!(await page.until("Boolean(document.querySelector('[data-sl-ready]'))", 120000)))
      throw new Error('Scene did not become ready. ' + page.errors.join('\n'));
    const config = { ...profile, selections: edition.choices ?? {}, card };
    const source = await page.evaluate('(' + recorder.toString() + ')(' + JSON.stringify(config) + ')');
    return {
      page,
      source,
      close: async () => {
        try {
          await browser.close();
        } finally {
          await server.close();
        }
      }
    };
  } catch (error) {
    try {
      if (browser) await browser.close();
    } finally {
      if (server) await server.close();
    }
    throw error;
  }
}

// The edition's thumbnail: its still at full resolution with the thumbnail card, scaled to the policy's size and kept as a JPEG.
async function thumbnailOf(capture, plan, file, scratch) {
  const { width, height, quality } = settings.thumbnail;
  const png = path.join(scratch, 'thumbnail.png');
  fs.writeFileSync(png, Buffer.from(await capture.page.evaluate('window.captureStill(' + plan.thumbnail.at + ',' + JSON.stringify(plan.thumbnail.card) + ')'), 'base64'));
  if (capture.page.errors.length) throw new Error(capture.page.errors.join('\n'));
  run('ffmpeg', ['-v', 'error', '-i', png, '-vf', 'scale=' + width + ':' + height + ':flags=lanczos', '-q:v', String(quality), '-y', file]);
  return file;
}

// npm run video -- thumbnail <production> --edition <id>: the thumbnail alone, for review before a render.
async function thumbnail(plan, out = path.join(local, 'scouts')) {
  if (!plan.thumbnail) throw new Error('Edition ' + plan.edition.id + ' declares no thumbnail.');
  const dest = path.join(path.resolve(out), plan.production, plan.edition.id);
  mkdir(dest);
  const dir = fs.mkdtempSync(path.join(dest, 'thumbnail-'));
  const capture = await openCapture(plan, toolchain(false));
  try {
    return await thumbnailOf(capture, plan, path.join(dir, 'thumbnail.jpg'), dir);
  } finally {
    await capture.close();
  }
}

async function scout(plan, times, out = path.join(local, 'scouts')) {
  if (!times.length || times.some((t) => !plan.ranges.some((r) => t >= r.from && t < r.to)))
    throw new Error('Supply --at times inside the selected footage.');
  const dest = path.join(path.resolve(out), plan.production, plan.edition.id);
  mkdir(dest);
  const dir = fs.mkdtempSync(path.join(dest, 'scout-'));
  const capture = await openCapture(plan, toolchain(false));
  try {
    // Each still stands at its own second, which the title card's clock reads as the film's (before any voice hold stretches the film).
    for (const at of times) {
      const frame = Math.round(at * plan.profile.fps),
        start = frame / plan.profile.fps;
      const spans = [{ from: at, to: at + 1, start, end: start + 1 }];
      const bytes = await capture.page.evaluate(
        'window.captureSceneSegment(' + frame + ',' + (frame + 1) + ',' + JSON.stringify(spans) + ')'
      );
      if (capture.page.errors.length) throw new Error(capture.page.errors.join('\n'));
      run('ffmpeg', ['-v', 'error', '-f', 'h264', '-i', 'pipe:0', '-frames:v', '1', '-y', path.join(dir, at + 's.png')], {
        input: Buffer.from(bytes, 'base64')
      });
    }
    return dir;
  } finally {
    await capture.close();
  }
}

export async function produce(
  plan,
  { out = path.join(local, 'output'), work = path.join(local, 'cache'), retake, speechDir } = {}
) {
  const { scene, edition, profile, ranges, layer, card } = plan;
  const spoken = edition.narration.mode === 'spoken';
  const chain = toolchain(spoken);
  requireEncoders(profile, spoken || Boolean(plan.cuePlan || scene.effects?.length));
  mkdir(work);
  const scratch = fs.mkdtempSync(path.join(work, 'worker-'));
  const clips = speechDir ?? path.join(work, 'speech', digest(chain.versions.filmcraft ?? 'silent'));
  const deliveryRoot = path.join(path.resolve(out), plan.production, edition.id);
  mkdir(deliveryRoot);
  let capture, stage;
  try {
    const narration = prepareNarration(scene, clips, { ...edition, ranges, layer, work: scratch });
    const mix = mixSceneEffects(plan, narration, scratch);
    const frames = Math.ceil(mix.seconds * profile.fps);
    capture = await openCapture(plan, chain);
    const { page, source } = capture;
    const { width, height, fps, videoBitrate, captureCodec } = profile;
    const pictureInputs = createHash('sha256')
      .update(source)
      .update(JSON.stringify(plan.cuePlan ?? null))
      .update(recorder.toString())
      .update(openCapture.toString())
      .update(
        JSON.stringify([
          width,
          height,
          fps,
          videoBitrate,
          captureCodec,
          edition.choices ?? {},
          mix.spans,
          chain.versions.chrome,
          process.platform,
          card
        ])
      );
    // The served scene includes resolved catalogs, GLB/artwork content digests and tracks. Hash the actual player and styles as well.
    const resources = await page.evaluate(
      "Array.from(new Set([...Array.from(document.scripts,s=>s.src),...Array.from(document.querySelectorAll('link[rel=stylesheet]'),s=>s.href),...performance.getEntriesByType('resource').filter(r=>/\\.(woff2?|ttf)(\\?|$)/.test(r.name)).map(r=>r.name)].filter(Boolean))).sort()"
    );
    for (const url of resources) {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Could not fingerprint ' + url);
      pictureInputs.update(new URL(url).pathname).update(Buffer.from(await response.arrayBuffer()));
    }
    const pictureKey = pictureInputs.digest('hex');
    const inputs = createHash('sha256')
      .update(pictureKey)
      // How a delivery is published (the edition's youtube block, the policy's youtube settings) changes none of its files, so it is not part of it.
      .update(JSON.stringify([plan.production, { ...edition, youtube: null }, profile, { ...settings, youtube: null }, chain.versions]));
    for (const file of mediaCode) inputs.update(fs.readFileSync(path.join(here, file)));
    if (mix.audio) inputs.update(await fileHash(mix.audio));
    inputs.update(mix.subtitles);
    const key = inputs.digest('hex');
    const target = path.join(deliveryRoot, key);
    if (fs.existsSync(target) && !retake) {
      await validatedDelivery(target, key);
      progress('Verified existing delivery ' + edition.id);
      return target;
    }
    const cache = path.join(work, 'frames', pictureKey);
    mkdir(cache);
    const elementary = path.join(scratch, 'picture.h264'),
      fd = fs.openSync(elementary, 'wx');
    let captured = 0,
      reused = 0;
    try {
      for (let first = 0; first < frames; first += profile.fps * settings.segmentSeconds) {
        const end = Math.min(first + profile.fps * settings.segmentSeconds, frames);
        const spans = mix.spans.filter((s) => s.end > first / profile.fps && s.start <= (end - 1) / profile.fps);
        const file = path.join(cache, first + '-' + end + '.chunk');
        const at = (time) => {
          const s = spans.find((s) => time < s.end) ?? spans.at(-1);
          return s.from + (s.to - s.from) * Math.min(1, (time - s.start) / (s.end - s.start));
        };
        const refresh =
          retake && at(first / profile.fps) < retake.to && at((end - 1) / profile.fps) + 1 / profile.fps >= retake.from;
        let picture;
        if (!refresh && fs.existsSync(file)) {
          const chunk = fs.readFileSync(file);
          const bytes = chunk.subarray(64);
          if (bytes.length && digest(bytes) === chunk.toString('ascii', 0, 64)) picture = bytes;
        }
        if (!picture) {
          const bytes = await page.evaluate(
            'window.captureSceneSegment(' + first + ',' + end + ',' + JSON.stringify(spans) + ')'
          );
          if (page.errors.length) throw new Error(page.errors.join('\n'));
          const tmp = file + '.' + randomUUID();
          picture = Buffer.from(bytes, 'base64');
          fs.writeFileSync(tmp, Buffer.concat([Buffer.from(digest(picture)), picture]));
          fs.renameSync(tmp, file);
          captured += end - first;
        } else reused += end - first;
        fs.writeFileSync(fd, picture);
        if (end === frames || end % (profile.fps * 10) === 0) progress(edition.id + ' ' + end + '/' + frames + ' frames');
      }
    } finally {
      fs.closeSync(fd);
    }
    const still = plan.thumbnail ? await thumbnailOf(capture, plan, path.join(scratch, 'thumbnail.jpg'), scratch) : null;
    await capture.close();
    capture = null;
    stage = fs.mkdtempSync(path.join(deliveryRoot, '.delivery-'));
    if (still) fs.copyFileSync(still, path.join(stage, 'thumbnail.jpg'));
    const movie = path.join(stage, edition.id + '.' + profile.container);
    const chapters = packageMovie({ out: movie, elementary, mix, scene, profile, layer, work: scratch });
    verifyMovie(movie, profile, frames, mix.audio, chapters.length);
    if (mix.subtitles) fs.writeFileSync(path.join(stage, edition.id + '.srt'), mix.subtitles);
    contactSheet(movie, path.join(stage, 'shots.jpg'), scene, mix, profile, scratch);
    const files = [];
    for (const name of fs.readdirSync(stage).sort()) files.push({ name, sha256: await fileHash(path.join(stage, name)) });
    const receipt = checked(
      'receipt',
      {
        version: 1,
        production: plan.production,
        edition: edition.id,
        scene: scene.id,
        profile,
        inputDigest: key,
        frames,
        seconds: frames / profile.fps,
        audio: Boolean(mix.audio),
        chapters,
        tools: chain.versions,
        files
      },
      'delivery'
    );
    fs.writeFileSync(path.join(stage, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
    // Publish a complete directory in one rename. Identical inputs racing on two workers may keep either verified result.
    // An explicit retake of a published input gets its own version so readers never observe a partial replacement.
    const destination = retake && fs.existsSync(target) ? path.join(deliveryRoot, key + '-retake-' + randomUUID()) : target;
    try {
      fs.renameSync(stage, destination);
      stage = null;
    } catch (e) {
      if (!['ENOTEMPTY', 'EEXIST'].includes(e.code)) throw e;
      await validatedDelivery(destination, key);
    }
    progress('Verified ' + edition.id + ' (' + captured + ' frames captured, ' + reused + ' reused)');
    return destination;
  } finally {
    if (capture) await capture.close();
    if (stage) fs.rmSync(stage, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      at: { type: 'string', multiple: true },
      edition: { type: 'string', multiple: true },
      out: { type: 'string' },
      work: { type: 'string' },
      retake: { type: 'string' },
      spoken: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      privacy: { type: 'string' }
    }
  });
  const [command, input] = positionals;
  if (command === 'doctor') {
    console.log(JSON.stringify(toolchain(values.spoken).versions, null, 2));
    return;
  }
  if (command === 'verify' && positionals.length === 2) {
    const dir = path.resolve(input);
    const receipt = await validatedDelivery(dir, json(path.join(dir, 'receipt.json')).inputDigest);
    const movie = path.join(dir, receipt.edition + '.' + receipt.profile.container);
    verifyMovie(movie, receipt.profile, receipt.frames, receipt.audio, receipt.chapters.length);
    console.log(dir);
    return;
  }
  if (command === 'youtube-sign-in' && positionals.length === 1) {
    console.log('Signed in; the session is kept at ' + (await signIn()));
    return;
  }
  // A verified delivery to YouTube: what it sends is built and checked first; --dry-run prints it and sends nothing.
  if (command === 'publish' && positionals.length === 2) {
    const dir = path.resolve(input);
    const receipt = await validatedDelivery(dir, json(path.join(dir, 'receipt.json')).inputDigest);
    if (values.privacy !== undefined && !['private', 'unlisted', 'public'].includes(values.privacy))
      throw new Error('Use --privacy private, unlisted or public.');
    const production = readProduction(receipt.production),
      edition = production.editions.find((e) => e.id === receipt.edition);
    if (!edition) throw new Error('The production no longer has edition ' + receipt.edition + '.');
    const scene = loadLayer().scenes[production.scene];
    const plan = publicationOf({ dir, receipt, edition, scene, privacy: values.privacy });
    if (values['dry-run']) {
      const size = (file) => (file ? path.basename(file) + ' (' + (fs.statSync(file).size / 1e6).toFixed(1) + ' MB)' : 'none');
      console.log(
        JSON.stringify(
          {
            movie: size(plan.movie),
            thumbnail: size(plan.thumbnail),
            captions: size(plan.captions),
            privacy: plan.asked,
            record: path.relative(ROOT, plan.record),
            published: fs.existsSync(plan.record) ? checked('publication', json(plan.record), plan.record).url : false,
            resource: plan.resource
          },
          null,
          2
        )
      );
      return;
    }
    console.log((await publish(plan, { production: receipt.production, edition: receipt.edition })).url);
    return;
  }
  if (!['render', 'check', 'scout', 'thumbnail'].includes(command) || !input || positionals.length !== 2)
    throw new Error(
      'Usage: produce.mjs check|render|scout|thumbnail <production-id|file.json> [--edition id] [--out dir] [--work dir] [--retake from,to], or verify|publish <delivery-dir> [--dry-run] [--privacy p], youtube-sign-in, or doctor [--spoken]'
    );
  const production = readProduction(input),
    layer = loadLayer();
  for (const id of values.edition ?? [])
    if (!production.editions.some((e) => e.id === id)) throw new Error('Unknown edition ' + id);
  const edits = production.editions.filter((e) => !values.edition || values.edition.includes(e.id));
  const plans = edits.map((e) => resolveEdition(production, e, layer));
  let retake;
  if (values.retake !== undefined) {
    const times = values.retake.split(',');
    if (times.length !== 2 || times.some((t) => !t.trim() || !Number.isFinite(Number(t))))
      throw new Error('Use --retake from,to in authored seconds.');
    const [from, to] = times.map(Number);
    if (from < 0 || to <= from || plans.some((p) => !p.ranges.some((r) => from < r.to && to > r.from)))
      throw new Error('Retake must intersect each selected edition.');
    retake = { from, to };
  }
  if (command === 'thumbnail') {
    for (const p of plans) console.log(await thumbnail(p, values.out));
    return;
  }
  if (command === 'scout') {
    const times = (values.at ?? []).map((t) => (t.trim() ? Number(t) : NaN));
    for (const p of plans) console.log(await scout(p, times, values.out));
    return;
  }
  if (command === 'check') {
    for (const p of plans)
      console.log(
        p.edition.id +
          ' ' +
          p.profile.width +
          'x' +
          p.profile.height +
          ' ' +
          p.profile.fps +
          'fps ' +
          p.profile.container +
          ' ' +
          p.edition.narration.mode +
          ' ' +
          p.ranges.map((r) => r.from + '–' + r.to).join(', ') +
          's'
      );
    return;
  }
  for (const plan of plans) console.log(await produce(plan, { out: values.out, work: values.work, retake }));
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
