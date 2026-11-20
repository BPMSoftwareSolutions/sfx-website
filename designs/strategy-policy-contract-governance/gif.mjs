// One full loop of the poster's animation as an animated GIF, for places an SVG can't play (chat, slides, documents).
// Chrome draws the SVG paused at each moment of its own timeline, so every frame is exact; the frames share one palette
// of 255 colours, each is stored as only the rectangle that changed, and identical frames are merged. Node alone, no
// packages: the PNG reader, the palette and the GIF encoder are below. Headless Chrome with a throwaway profile, closed
// at the end.
//
//   node designs/strategy-policy-contract-governance/gif.mjs [--svg <file>] [--seconds 25] [--fps 20] [--scale 1]
//        [--out <file.gif>] [--sheet <file.png>]
//
//   --svg      the animated SVG; default strategy-to-outcome.svg beside this script
//   --seconds  how much of its timeline to record; default one whole loop, the least common multiple of its animations'
//              durations (12.5 s for the poster), which repeats seamlessly
//   --fps      frames per second; default 20
//   --scale    GIF pixels per SVG unit; default 1 (1440 by 1140)
//   --out      the GIF to write; default strategy-to-outcome.gif beside this script
//   --sheet    also write this PNG: eight moments of the written GIF as Chrome decodes it, to look at the GIF itself
//
// Prints the GIF's path, size and frame count. Exit code 0 on success, 1 on failure (message on stderr). The browser is
// the installed Chrome; set CHROME to use another executable.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';

const chromePath = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const here = dirname(fileURLToPath(import.meta.url));
const COLORS = 255, TRANSPARENT = 255, SAMPLES = 50;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function options() {
  const args = process.argv.slice(2);
  const opt = { svg: join(here, 'strategy-to-outcome.svg'), seconds: null, fps: '20', scale: '1', out: join(here, 'strategy-to-outcome.gif'), sheet: null };
  for (let i = 0; i < args.length; i += 2) {
    const k = args[i].replace(/^--/, '');
    if (!args[i].startsWith('--') || !(k in opt) || args[i + 1] === undefined) throw new Error(`Unknown or incomplete option: ${args[i]}`);
    opt[k] = args[i + 1];
  }
  const seconds = opt.seconds === null ? null : Number(opt.seconds), fps = Number(opt.fps), scale = Number(opt.scale);
  if (!((seconds === null || seconds > 0) && fps > 0 && scale > 0)) throw new Error('--seconds, --fps and --scale take positive numbers.');
  return { svg: resolve(opt.svg), out: resolve(opt.out), sheet: opt.sheet && resolve(opt.sheet), seconds, fps, scale };
}

/** One whole loop: the least common multiple of the animations' durations, to the millisecond. */
function loopSeconds(text) {
  const durations = [...text.matchAll(/\sdur\s*=\s*["']([\d.]+)(ms|s)?["']/g)].map((m) => Math.round(Number(m[1]) * (m[2] === 'ms' ? 1 : 1000)));
  if (!durations.length) throw new Error('The SVG has no animation durations; pass --seconds.');
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const seconds = durations.reduce((lcm, d) => (lcm * d) / gcd(lcm, d)) / 1000;
  if (seconds > 300) throw new Error(`The SVG's animations only line up after ${seconds} s; pass --seconds.`);
  return seconds;
}

/** The SVG's size in CSS pixels: its width and height, or its viewBox. */
function svgSize(text) {
  const root = text.match(/<svg\b[^>]*>/)?.[0] ?? '';
  const attr = (name) => Number(root.match(new RegExp(`\\s${name}\\s*=\\s*["']([\\d.]+)`))?.[1]);
  let width = attr('width'), height = attr('height');
  if (!(width > 0 && height > 0)) [, , width, height] = (root.match(/\sviewBox\s*=\s*["']([^"']*)["']/)?.[1] ?? '').trim().split(/[\s,]+/).map(Number);
  if (!(width > 0 && height > 0)) throw new Error('The SVG has neither a width and height nor a viewBox.');
  return { width, height };
}

/** Headless Chrome driven over its debugging pipe. */
function launch() {
  const profile = mkdtempSync(join(tmpdir(), 'gif-chrome-'));
  const child = spawn(chromePath, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', `--user-data-dir=${profile}`, '--remote-debugging-pipe', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const waiting = new Map(), listeners = [];
  const failAll = (error) => { for (const w of waiting.values()) w.fail(error); waiting.clear(); };
  const exited = new Promise((r) => child.on('exit', () => { failAll(new Error('Chrome exited.')); r(); }));
  child.on('error', failAll);
  let id = 0, parts = [];
  child.stdio[4].setEncoding('utf8');
  child.stdio[4].on('data', (chunk) => {
    for (let at = chunk.indexOf('\0'); at >= 0; at = chunk.indexOf('\0')) {
      parts.push(chunk.slice(0, at));
      chunk = chunk.slice(at + 1);
      const message = JSON.parse(parts.join(''));
      parts = [];
      const reply = message.id !== undefined && waiting.get(message.id);
      if (reply) {
        waiting.delete(message.id);
        if (message.error) reply.fail(new Error(message.error.message));
        else reply.ok(message.result);
      } else for (const fn of listeners) fn(message);
    }
    if (chunk) parts.push(chunk);
  });
  const send = (method, params = {}, sessionId) => new Promise((ok, fail) => {
    waiting.set(++id, { ok, fail });
    child.stdio[3].write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
  });
  return {
    /** A tab with a fixed viewport in CSS pixels, drawn at a device scale. */
    async page(width, height, deviceScaleFactor) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const call = (method, params) => send(method, params, sessionId);
      await call('Page.enable');
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
      return {
        async goto(url) {
          const loaded = new Promise((ok) => {
            const fn = (m) => { if (m.sessionId === sessionId && m.method === 'Page.loadEventFired') { listeners.splice(listeners.indexOf(fn), 1); ok(); } };
            listeners.push(fn);
          });
          await call('Page.navigate', { url });
          await loaded;
        },
        async evaluate(expression) {
          const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
          if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
          return r.result.value;
        },
        async png() {
          return Buffer.from((await call('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })).data, 'base64');
        },
      };
    },
    async close() {
      await Promise.race([send('Browser.close').catch(() => {}), exited, sleep(3000)]);
      await Promise.race([exited, sleep(3000)]);
      child.kill();
      rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
    },
  };
}

/** An 8-bit RGB or RGBA PNG, as Chrome writes them, to its RGB pixels. */
function readPng(buf) {
  let at = 8, width = 0, height = 0, type = 0;
  const idat = [];
  while (at < buf.length) {
    const len = buf.readUInt32BE(at), kind = buf.toString('latin1', at + 4, at + 8), data = buf.subarray(at + 8, at + 8 + len);
    if (kind === 'IHDR') {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4); type = data[9];
      if (data[8] !== 8 || (type !== 2 && type !== 6) || data[12] !== 0) throw new Error('Unexpected PNG format from Chrome.');
    } else if (kind === 'IDAT') idat.push(data);
    else if (kind === 'IEND') break;
    at += 12 + len;
  }
  const bpp = type === 6 ? 4 : 3, stride = width * bpp, raw = inflateSync(Buffer.concat(idat)), rgb = new Uint8Array(width * height * 3);
  let prev = new Uint8Array(stride), line = new Uint8Array(stride);
  for (let y = 0, o = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], src = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? line[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = raw[src + x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      line[x] = v;
    }
    for (let x = 0; x < stride; x += bpp) { rgb[o++] = line[x]; rgb[o++] = line[x + 1]; rgb[o++] = line[x + 2]; }
    [prev, line] = [line, prev];
  }
  return { width, height, rgb };
}

/** Weighted distance to the nearest palette colour. */
function nearest(colors, r, g, b) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < colors.length; i++) {
    const c = colors[i], dr = c[0] - r, dg = c[1] - g, db = c[2] - b, d = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

/** Colour counts over 5-bit bins; its palette is a median cut (by population times volume) refined by k-means. */
function histogram() {
  const n = new Float64Array(32768), sr = new Float64Array(32768), sg = new Float64Array(32768), sb = new Float64Array(32768);
  return {
    add(rgb) {
      for (let p = 0; p < rgb.length; p += 3) {
        const r = rgb[p], g = rgb[p + 1], b = rgb[p + 2], k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        n[k]++; sr[k] += r; sg[k] += g; sb[k] += b;
      }
    },
    palette() {
      const bins = [];
      for (let k = 0; k < 32768; k++) if (n[k]) bins.push({ n: n[k], c: [sr[k] / n[k], sg[k] / n[k], sb[k] / n[k]] });
      const box = (items) => {
        let total = 0;
        const lo = [255, 255, 255], hi = [0, 0, 0];
        for (const it of items) {
          total += it.n;
          for (let ch = 0; ch < 3; ch++) { if (it.c[ch] < lo[ch]) lo[ch] = it.c[ch]; if (it.c[ch] > hi[ch]) hi[ch] = it.c[ch]; }
        }
        const range = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
        return { items, total, range, score: items.length > 1 ? total * (range[0] + 1) * (range[1] + 1) * (range[2] + 1) : 0 };
      };
      const boxes = [box(bins)];
      while (boxes.length < COLORS) {
        let at = 0;
        for (let i = 1; i < boxes.length; i++) if (boxes[i].score > boxes[at].score) at = i;
        const { items, total, range, score } = boxes[at];
        if (!score) break;
        const ch = range.indexOf(Math.max(...range));
        items.sort((p, q) => p.c[ch] - q.c[ch]);
        let cut = 0;
        for (let sum = 0; cut < items.length - 2; cut++) if ((sum += items[cut].n) >= total / 2) break;
        boxes.splice(at, 1, box(items.slice(0, cut + 1)), box(items.slice(cut + 1)));
      }
      let colors = boxes.map(({ items, total }) => [0, 1, 2].map((ch) => items.reduce((s, it) => s + it.c[ch] * it.n, 0) / total));
      for (let round = 0; round < 4; round++) {
        const sums = colors.map(() => [0, 0, 0, 0]);
        for (const it of bins) {
          const s = sums[nearest(colors, it.c[0], it.c[1], it.c[2])];
          s[0] += it.c[0] * it.n; s[1] += it.c[1] * it.n; s[2] += it.c[2] * it.n; s[3] += it.n;
        }
        colors = colors.map((c, i) => (sums[i][3] ? [sums[i][0] / sums[i][3], sums[i][1] / sums[i][3], sums[i][2] / sums[i][3]] : c));
      }
      return colors.map((c) => c.map((v) => Math.round(v)));
    },
  };
}

/** A frame's pixels as palette indices; lut caches each 24-bit colour's index plus one. */
function indexed(rgb, colors, lut) {
  const out = new Uint8Array(rgb.length / 3);
  for (let i = 0, p = 0; i < out.length; i++, p += 3) {
    const key = (rgb[p] << 16) | (rgb[p + 1] << 8) | rgb[p + 2];
    let v = lut[key];
    if (!v) lut[key] = v = nearest(colors, rgb[p], rgb[p + 1], rgb[p + 2]) + 1;
    out[i] = v - 1;
  }
  return out;
}

/** The rectangle that holds every changed pixel, or null when nothing changed. */
function changed(prev, cur, W, H) {
  let x0 = W, x1 = -1, y0 = -1, y1 = -1;
  for (let y = 0, p = 0; y < H; y++) {
    let row = false;
    for (let x = 0; x < W; x++, p++) if (cur[p] !== prev[p]) { if (x < x0) x0 = x; if (x > x1) x1 = x; row = true; }
    if (row) { if (y0 < 0) y0 = y; y1 = y; }
  }
  return y0 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** That rectangle's pixels, transparent where the shown frame already has them. */
function crop(prev, cur, W, { x, y, w, h }) {
  const out = new Uint8Array(w * h);
  for (let r = 0, o = 0; r < h; r++) for (let c = 0, p = (y + r) * W + x; c < w; c++, p++, o++) out[o] = cur[p] === prev[p] ? TRANSPARENT : cur[p];
  return out;
}

/** GIF's variable-length LZW over 8-bit indices. */
function lzw(pixels) {
  const out = [];
  let acc = 0, bits = 0, size = 9, next = 258, table = new Map(), prefix = pixels[0];
  const put = (code) => { acc |= code << bits; bits += size; while (bits >= 8) { out.push(acc & 255); acc >>>= 8; bits -= 8; } };
  put(256);
  for (let i = 1; i < pixels.length; i++) {
    const k = pixels[i], key = (prefix << 8) | k, code = table.get(key);
    if (code !== undefined) { prefix = code; continue; }
    put(prefix);
    if (next === 4096) { put(256); table = new Map(); size = 9; next = 258; }
    else { if (next >= 1 << size) size++; table.set(key, next++); }
    prefix = k;
  }
  put(prefix);
  if (next >= 1 << size && size < 12) size++; // the decoder adds an entry on reading the last code, and may widen
  put(257);
  if (bits > 0) out.push(acc & 255);
  return Buffer.from(out);
}

/** A looping GIF89a with one global palette; every frame is drawn over the last (disposal 1). */
function writer(W, H, colors) {
  const parts = [];
  const screen = Buffer.alloc(13);
  screen.write('GIF89a', 0, 'latin1');
  screen.writeUInt16LE(W, 6);
  screen.writeUInt16LE(H, 8);
  screen[10] = 0xf7; // a global colour table of 256 entries
  const table = Buffer.alloc(768);
  colors.forEach(([r, g, b], i) => table.set([r, g, b], i * 3));
  parts.push(screen, table, Buffer.from([0x21, 0xff, 0x0b]), Buffer.from('NETSCAPE2.0', 'latin1'), Buffer.from([3, 1, 0, 0, 0]));
  return {
    frame({ x, y, w, h, pixels, delay }) {
      const head = Buffer.alloc(18);
      head.set([0x21, 0xf9, 4, 0x05]); // graphic control: disposal 1, transparent index set
      head.writeUInt16LE(delay, 4);
      head[6] = TRANSPARENT;
      head[8] = 0x2c;
      head.writeUInt16LE(x, 9); head.writeUInt16LE(y, 11); head.writeUInt16LE(w, 13); head.writeUInt16LE(h, 15);
      parts.push(head, Buffer.from([8]));
      const data = lzw(pixels);
      for (let at = 0; at < data.length; at += 255) { const block = data.subarray(at, at + 255); parts.push(Buffer.from([block.length]), block); }
      parts.push(Buffer.from([0]));
    },
    end() { parts.push(Buffer.from([0x3b])); return Buffer.concat(parts); },
  };
}

/** Eight moments of the GIF as Chrome decodes it, side by side in one PNG. */
async function sheet(chrome, gif, starts, seconds, W, H, file) {
  const picks = Array.from({ length: 8 }, (_, k) => {
    const t = ((k + 0.5) * seconds) / 8;
    let i = 0;
    while (i + 1 < starts.length && starts[i + 1] <= t + 1e-9) i++;
    return { t, i };
  });
  const tw = 640, th = Math.round((H * tw) / W), gap = 12, cap = 22, sw = gap + 4 * (tw + gap), sh = gap + 2 * (cap + th + gap);
  const draw = `(async () => {
    const data = Uint8Array.from(atob('${gif.toString('base64')}'), (ch) => ch.charCodeAt(0));
    const decoder = new ImageDecoder({ data, type: 'image/gif' });
    await decoder.tracks.ready;
    const canvas = document.createElement('canvas');
    canvas.width = ${sw}; canvas.height = ${sh};
    document.body.append(canvas);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0b141d'; ctx.fillRect(0, 0, ${sw}, ${sh});
    ctx.font = '14px monospace'; ctx.fillStyle = '#9beee0';
    const picks = ${JSON.stringify(picks)};
    for (let n = 0; n < picks.length; n++) {
      const x = ${gap} + (n % 4) * ${tw + gap}, y = ${gap} + Math.floor(n / 4) * ${cap + th + gap};
      const { image } = await decoder.decode({ frameIndex: picks[n].i });
      ctx.drawImage(image, x, y + ${cap}, ${tw}, ${th});
      image.close();
      ctx.fillText(picks[n].t.toFixed(2) + 's, frame ' + picks[n].i, x, y + 15);
    }
  })()`;
  const dir = mkdtempSync(join(tmpdir(), 'gif-sheet-')), blank = join(dir, 'sheet.html');
  try {
    writeFileSync(blank, '<!doctype html><meta charset="utf-8"><body style="margin:0">');
    const page = await chrome.page(sw, sh, 1);
    await page.goto(pathToFileURL(blank).href); // a file page: the browser's image decoder needs a secure context
    await page.evaluate(draw);
    writeFileSync(file, await page.png());
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  }
}

async function main() {
  const o = options();
  if (!existsSync(o.svg)) throw new Error(`No such SVG: ${o.svg}`);
  const text = readFileSync(o.svg, 'utf8'), { width, height } = svgSize(text);
  o.seconds ??= loopSeconds(text);
  const chrome = launch();
  try {
    const page = await chrome.page(width, height, o.scale);
    await page.goto(pathToFileURL(o.svg).href);
    await page.evaluate('document.documentElement.pauseAnimations()');
    const at = async (t) => {
      await page.evaluate(`document.documentElement.setCurrentTime(${t}); new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
      return readPng(await page.png());
    };

    const counts = histogram();
    for (let s = 0; s < SAMPLES; s++) counts.add((await at(((s + 0.5) * o.seconds) / SAMPLES)).rgb);
    const colors = counts.palette();

    const moments = Math.round(o.seconds * o.fps), lut = new Uint8Array(1 << 24), starts = [];
    let gif = null, W = 0, H = 0, prev = null, pending = null;
    for (let i = 0; i < moments; i++) {
      const frame = await at(i / o.fps);
      if (!gif) { W = frame.width; H = frame.height; gif = writer(W, H, colors); }
      const cur = indexed(frame.rgb, colors, lut);
      const delay = Math.round((100 * (i + 1)) / o.fps) - Math.round((100 * i) / o.fps);
      const box = prev ? changed(prev, cur, W, H) : { x: 0, y: 0, w: W, h: H };
      if (!box) { pending.delay += delay; continue; }
      if (pending) gif.frame(pending);
      pending = { ...box, pixels: prev ? crop(prev, cur, W, box) : cur, delay };
      starts.push(i / o.fps);
      prev = cur;
    }
    gif.frame(pending);
    const bytes = gif.end();
    writeFileSync(o.out, bytes);
    console.log(`${o.out}: ${(bytes.length / 1048576).toFixed(2)} MB, ${W} by ${H}, ${starts.length} frames for ${moments} moments (${o.seconds} s at ${o.fps} fps)`);
    if (o.sheet) {
      await sheet(chrome, bytes, starts, o.seconds, W, H, o.sheet);
      console.log(o.sheet);
    }
  } finally {
    await chrome.close();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
