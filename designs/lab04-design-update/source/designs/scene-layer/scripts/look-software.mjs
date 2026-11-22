/** Render canvas frames when Chrome cannot launch in the executor. Uses the same page payload and scene scripts as look.mjs.
 * The DOM adapter supplies the canvas and layout inputs. It does not render the surrounding page or play audio.
 *
 *   node designs/scene-layer/scripts/look-software.mjs <scene-id> <out-dir> [played-seconds ...]
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { artworkBytes, loadLayer, problems, ROOT } from './layer.mjs';
import { pageOf } from './pages.mjs';

const require = createRequire(import.meta.url);
const scripts = ['public/js/spatial-engine.js', 'designs/scene-layer/scripts/timeline.js', 'designs/scene-layer/scripts/scene.js'];
const siteCss = fs.readFileSync(path.join(ROOT, 'public/css/site.css'), 'utf8');
const token = (name) => new RegExp(`${name}:\\s*([^;]+)`).exec(siteCss)?.[1]?.trim() ?? '';
const canvasFont = (fonts) => {
  const stack = token('--font');
  const candidates = stack.split(',').map((name) => name.trim().replace(/^["']|["']$/g, ''));
  const installed = candidates.find((name) => fonts.has(name));
  if (installed) return JSON.stringify(installed);
  // Canvas's native fallback for an unknown family is serif. Resolve the CSS stack through the system font aliases first.
  const matched = spawnSync('fc-match', ['-f', '%{family}', '--', candidates.join(',')], { encoding: 'utf8' }).stdout;
  const family = matched?.split(',').map((name) => name.trim()).find((name) => fonts.has(name));
  return family ? JSON.stringify(family) : stack;
};

const element = () => {
  const attributes = new Map(), style = new Map();
  return {
    hidden: false,
    style: { setProperty: (name, value) => style.set(name, value), getPropertyValue: (name) => style.get(name) },
    setAttribute: (name, value) => attributes.set(name, value),
    getAttribute: (name) => attributes.get(name) ?? null,
    hasAttribute: (name) => attributes.has(name),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
  };
};

export async function lookSoftware(layer, id, moment = 0, { width = 1360, height = 760 } = {}) {
  const { createCanvas, GlobalFonts, Image } = require('@napi-rs/canvas');
  const fontFamily = canvasFont(GlobalFonts);
  const html = pageOf(layer, id);
  const text = /<script type="application\/json" data-sl-data>(.*?)<\/script>/s.exec(html)[1];
  const { scene, layer: settings } = JSON.parse(text);
  const box = { left: 0, right: width, top: 0, bottom: height, width, height };
  const canvas = Object.assign(createCanvas(1, 1), element(), { getBoundingClientRect: () => box });
  const figure = element(), chapter = element(), caption = element(), clock = element();
  const labels = scene.things.filter((t) => t.label).map((t) => {
    const label = element();
    label.setAttribute('data-sl-label', t.id);
    label.textContent = t.label;
    return label;
  });
  const rows = (scene.readout?.series ?? []).map((id) => {
    const row = element(), value = element();
    row.setAttribute('data-sl-series', id);
    row.querySelector = (selector) => selector === '[data-sl-value]' ? value : null;
    return { id, row, value };
  });
  const host = Object.assign(element(), {
    getBoundingClientRect: () => box,
    offsetWidth: width,
    offsetHeight: height,
    isConnected: true,
    querySelector: (selector) => selector === '[data-sl-readout]' && rows.length ? {
      hidden: false, getBoundingClientRect: () => ({ left: width - settings.layout.readout - 10 }),
    } : null,
    querySelectorAll: (selector) => selector === '[data-sl-label]' ? labels : [],
  });
  const elements = new Map(Object.entries({
    'script[data-sl-data]': { textContent: text }, 'canvas[data-sl-canvas]': canvas,
    '[data-sl-figure]': figure, '[data-sl-host]': host, '[data-sl-chapter]': chapter,
    '[data-sl-caption]': caption, '[data-sl-clock]': clock,
  }));
  const document = Object.assign(element(), {
    body: element(),
    querySelector: (selector) => elements.get(selector) ?? null,
    querySelectorAll: (selector) => selector === '[data-sl-series]' ? rows.map((r) => r.row) : [],
    createElement: (tag) => tag === 'canvas' ? createCanvas(1, 1) : element(),
  });
  class RetainedImage extends Image {
    set src(url) {
      const digest = /\/([a-f0-9]{64})\.png$/.exec(url)?.[1];
      const bytes = digest && artworkBytes(digest);
      if (!bytes) throw new Error(`No retained image at ${url}`);
      this.decoded = new Promise((resolve, reject) => {
        this.onload = resolve;
        this.onerror = reject;
        super.src = bytes;
      });
    }
    decode() { return this.decoded; }
  }
  const pending = new Map();
  let frame = 0;
  const browser = {
    document, Image: RetainedImage, URLSearchParams, console, performance, devicePixelRatio: 1,
    getComputedStyle: () => ({ fontFamily, getPropertyValue: token }),
    matchMedia: () => ({ matches: true }),
    location: { search: `?t=${moment}` },
    localStorage: { getItem: (key) => key === 'sfx.scene-layer.voice' ? 'off' : null },
    requestAnimationFrame: (draw) => (pending.set(++frame, draw), frame),
    cancelAnimationFrame: (id) => pending.delete(id),
  };
  browser.window = browser;
  for (const name of scripts) await runInNewContext(fs.readFileSync(path.join(ROOT, name), 'utf8'), browser, { filename: name });
  for (let i = 0; i < 3 && pending.size; i++) {
    const ready = [...pending.values()];
    pending.clear();
    for (const draw of ready) draw(performance.now());
  }
  if (!figure.hasAttribute('data-sl-ready') || figure.hasAttribute('data-sl-failed')) throw new Error('The scene did not initialize');
  return {
    png: canvas.toBuffer('image/png'),
    state: {
      clock: clock.textContent,
      chapter: chapter.hidden ? null : chapter.textContent,
      caption: caption.hidden ? null : caption.textContent,
      labels: labels.filter((label) => !label.hidden).map((label) => label.textContent),
      readout: Object.fromEntries(rows.map((r) => [r.id, r.value.textContent])),
    },
  };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [id, output, ...moments] = process.argv.slice(2);
  if (!id || !output || moments.some((moment) => !Number.isFinite(Number(moment)))) {
    console.error('Usage: look-software.mjs <scene-id> <out-dir> [played-seconds ...]');
    process.exit(2);
  }
  const layer = loadLayer(), findings = problems(layer, id);
  if (findings.length) { console.error(findings.join('\n')); process.exit(1); }
  fs.mkdirSync(output, { recursive: true });
  for (const moment of moments.length ? moments.map(Number) : [0]) {
    const file = path.join(output, `${id}-t${moment}.png`);
    const { png, state } = await lookSoftware(layer, id, moment);
    fs.writeFileSync(file, png);
    console.log(`${file}\n  ${JSON.stringify(state)}`);
  }
}
