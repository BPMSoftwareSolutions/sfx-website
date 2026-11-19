// Records Inter's advance widths (per character, per weight and style, at 1000 px) from headless Chrome into
// data/diagram-font-metrics.json, so the infographic renderer can lay text out in Node exactly as a browser draws it.
// Run once, or again when the theme's font changes:
//
//   node designs/sidefx-learning-studio-enterprise-v04/scripts/diagram-metrics.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { design } from './validate-data.mjs';

const theme = JSON.parse(readFileSync(join(design, 'data/diagram-theme.json'), 'utf8'));
const chrome = process.argv.includes('--chrome') ? process.argv[process.argv.indexOf('--chrome') + 1] : 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const chars = [...new Set([...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)), ...'·’‘“”—–…•→←↓↑×é'])];
const faces = [['400', 'normal'], ['500', 'normal'], ['600', 'normal'], ['700', 'normal'], ['400', 'italic'], ['500', 'italic']];
const family = theme.font.family.split(',')[0].replaceAll("'", '').trim();

const dir = mkdtempSync(join(tmpdir(), 'lx-metrics-'));
const page = join(dir, 'metrics.html');
writeFileSync(page, `<!doctype html><meta charset=utf-8><link rel=stylesheet href="${theme.font.stylesheet}">
<pre id=out></pre><script>
document.fonts.load('400 20px ${family}').then(() => Promise.all(${JSON.stringify(faces)}.map(([w, s]) => document.fonts.load(s + ' ' + w + ' 20px ${family}')))).then(() => {
  const c = document.createElement('canvas').getContext('2d');
  const out = {};
  for (const [w, s] of ${JSON.stringify(faces)}) {
    c.font = s + ' ' + w + ' 1000px "${family}"';
    out[w + (s === 'italic' ? 'i' : '')] = Object.fromEntries(${JSON.stringify(chars)}.map((ch) => [ch, Math.round(c.measureText(ch).width)]));
    const m = c.measureText('H');
    out[w + (s === 'italic' ? 'i' : '') + ':cap'] = Math.round(m.actualBoundingBoxAscent);
  }
  document.getElementById('out').textContent = JSON.stringify(out);
});
</script>`);
const dom = execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${join(dir, 'profile')}`, '--virtual-time-budget=10000', '--dump-dom', pathToFileURL(page).href], { encoding: 'utf8', maxBuffer: 1 << 26 });
rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
const raw = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/)?.[1];
if (!raw) throw new Error('Chrome recorded no metrics (is the font stylesheet reachable?)');
const measured = JSON.parse(raw.replaceAll('&quot;', '"').replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>'));
const metrics = { $comment: `Advance widths of ${family} at 1000 px, recorded from Chrome by scripts/diagram-metrics.mjs. Keys: weight, i for italic.`, family, unitsPerEm: 1000, faces: {}, capHeight: {} };
for (const [key, value] of Object.entries(measured)) {
  if (key.endsWith(':cap')) metrics.capHeight[key.slice(0, -4)] = value; else metrics.faces[key] = value;
}
writeFileSync(join(design, 'data/diagram-font-metrics.json'), JSON.stringify(metrics) + '\n');
console.log(`${Object.keys(metrics.faces).length} faces × ${chars.length} characters → data/diagram-font-metrics.json`);
