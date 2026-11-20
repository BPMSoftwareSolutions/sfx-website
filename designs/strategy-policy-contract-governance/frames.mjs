// An SVG with SMIL animation drawn paused at chosen moments of its own timeline, side by side in one PNG, so the motion
// of the poster's travelling dots can be checked as stills. Headless Chrome with a throwaway profile; nothing is started
// that outlives the run and nothing is written but the PNG.
//
//   node designs/strategy-policy-contract-governance/frames.mjs [--svg <file>] [--times 0,0.6,1.2] [--crop x,y,w,h] [--scale 1] [--columns n] [--out <file.png>]
//
//   --svg      the SVG; default strategy-to-outcome.svg beside this script
//   --times    seconds on the SVG's own timeline, comma-separated; default 0,0.6,1.2,1.8,2.4,3.0
//   --crop     the region of the SVG's coordinates each frame shows; default its whole viewBox
//   --scale    screen pixels per SVG unit; default 1
//   --columns  frames per row; default all frames in one row
//   --out      the PNG to write; default frames.png in os.tmpdir()
//
// Prints the PNG's absolute path. Exit code 0 on success, 1 on failure (message on stderr). The browser is the installed
// Chrome; set CHROME to use another executable.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const chromePath = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const here = dirname(fileURLToPath(import.meta.url));
const PAD = 12, GAP = 12, CAPTION = 22;

function numbers(text, count, what) {
  const v = text.split(',').map((s) => Number(s.trim()));
  if (v.some((n) => !Number.isFinite(n)) || (count && v.length !== count)) throw new Error(`Bad ${what}: ${text}`);
  return v;
}

function main() {
  const args = process.argv.slice(2);
  const opt = { svg: join(here, 'strategy-to-outcome.svg'), times: '0,0.6,1.2,1.8,2.4,3.0', crop: null, scale: '1', columns: null, out: join(tmpdir(), 'frames.png') };
  for (let i = 0; i < args.length; i += 2) {
    const k = args[i]?.replace(/^--/, '');
    if (!args[i].startsWith('--') || !(k in opt) || args[i + 1] === undefined) throw new Error(`Unknown or incomplete option: ${args[i]}`);
    opt[k] = args[i + 1];
  }
  const svgFile = resolve(opt.svg);
  if (!existsSync(svgFile)) throw new Error(`No such SVG: ${svgFile}`);
  const out = resolve(opt.out);
  const times = numbers(opt.times, 0, '--times');
  const scale = Number(opt.scale);
  if (!(scale > 0)) throw new Error(`Bad --scale: ${opt.scale}`);
  const columns = opt.columns === null ? times.length : Math.max(1, Math.floor(Number(opt.columns)));
  if (!Number.isFinite(columns)) throw new Error(`Bad --columns: ${opt.columns}`);

  const text = readFileSync(svgFile, 'utf8').replace(/^\uFEFF/, '').replace(/^\s*<\?xml[\s\S]*?\?>\s*/, '');
  const root = text.match(/<svg\b[^>]*>/);
  if (!root) throw new Error('No <svg> start tag found.');
  const vb = root[0].match(/\sviewBox\s*=\s*["']([^"']*)["']/);
  if (!vb) throw new Error('The root <svg> has no viewBox.');
  const [cx, cy, cw, ch] = opt.crop ? numbers(opt.crop, 4, '--crop') : numbers(vb[1].trim().split(/[\s,]+/).join(','), 4, 'viewBox');
  const fw = Math.round(cw * scale), fh = Math.round(ch * scale);

  let tag = root[0].replace(/\s(?:viewBox|width|height)\s*=\s*(?:"[^"]*"|'[^']*')/g, '');
  tag = tag.replace(/^<svg\b/, `<svg viewBox="${cx} ${cy} ${cw} ${ch}" width="${fw}" height="${fh}"`);
  const frame = text.replace(root[0], () => tag);

  const figures = times.map((t) => `<figure data-t="${t}"><figcaption>${t}s</figcaption>${frame}</figure>`).join('\n');
  const page = `<!doctype html><meta charset="utf-8">
<style>
html,body{margin:0;background:#0b141d}
body{padding:${PAD}px;display:grid;grid-template-columns:repeat(${columns},${fw}px);gap:${GAP}px;align-items:start;width:max-content}
figure{margin:0}
figcaption{height:${CAPTION}px;line-height:${CAPTION}px;font:14px monospace;color:#9beee0}
figure svg{display:block}
</style>
${figures}
<script>
window.addEventListener('load', () => {
  for (const figure of document.querySelectorAll('figure')) {
    const s = figure.querySelector('svg');
    s.pauseAnimations();
    s.setCurrentTime(Number(figure.dataset.t));
  }
});
</script>
`;

  const rows = Math.ceil(times.length / columns);
  const used = Math.min(columns, times.length);
  const width = PAD * 2 + used * fw + (used - 1) * GAP;
  const height = PAD * 2 + rows * (CAPTION + fh) + (rows - 1) * GAP;

  const dir = mkdtempSync(join(tmpdir(), 'frames-page-'));
  const profile = mkdtempSync(join(tmpdir(), 'frames-chrome-'));
  try {
    const file = join(dir, 'page.html');
    writeFileSync(file, page);
    rmSync(out, { force: true });
    execFileSync(chromePath, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
      '--disable-extensions', `--user-data-dir=${profile}`, '--virtual-time-budget=2000', `--window-size=${width},${height}`,
      `--screenshot=${out}`, pathToFileURL(file).href],
    { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'], timeout: 120000 });
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
    rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  }
  if (!existsSync(out)) throw new Error('Chrome wrote no screenshot.');
  console.log(out);
}

try {
  main();
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
}
