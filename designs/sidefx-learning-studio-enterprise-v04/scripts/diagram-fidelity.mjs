// Holds the infographic renderer to its reference image. Renders data/diagrams/<id>.json with the reference's
// overrides (diagrams/reference/<id>.overrides.json), still, at the reference's size, and writes three comparisons
// into preview/diagrams/: side by side, a 50% overlay, and the difference (a pixel that matches is black).
//
//   node designs/sidefx-learning-studio-enterprise-v04/scripts/diagram-fidelity.mjs [id]
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { designDir, loadKit, renderDiagram } from './diagram.mjs';

const id = process.argv[2] ?? 'request-authorization-architecture';
const kit = loadKit();
const spec = JSON.parse(readFileSync(join(designDir, 'data/diagrams', id + '.json'), 'utf8'));
const overrides = JSON.parse(readFileSync(join(designDir, 'diagrams/reference', id + '.overrides.json'), 'utf8'));
for (const [edgeId, change] of Object.entries(overrides.edges ?? {})) Object.assign(spec.edges.find((e) => e.id === edgeId), change);
const [W, H] = spec.size;
const reference = pathToFileURL(join(designDir, 'diagrams/reference', id + '.png')).href;
const svg = renderDiagram(spec, kit, { static: true, idPrefix: 'fx' });
const out = join(designDir, 'preview/diagrams');
mkdirSync(out, { recursive: true });

const dir = mkdtempSync(join(tmpdir(), 'lx-fid-'));
const shoot = (name, body, width, height) => {
  const page = join(dir, name + '.html');
  writeFileSync(page, `<!doctype html><meta charset=utf-8><link rel=stylesheet href="${kit.theme.font.stylesheet}"><style>html,body{margin:0;background:#000}svg,img{display:block}.stack{position:relative;width:${W}px;height:${H}px}.stack>*{position:absolute;left:0;top:0}.half{opacity:.5}.diff{mix-blend-mode:difference}.pair{display:flex;flex-direction:column;gap:6px}</style>${body}`);
  execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', `--user-data-dir=${join(dir, 'p-' + name)}`, '--virtual-time-budget=7000', `--window-size=${width},${height}`, `--screenshot=${join(out, `fidelity-${name}.png`)}`, pathToFileURL(page).href], { stdio: 'ignore' });
  console.log(join(out, `fidelity-${name}.png`));
};
shoot('render', svg, W, H);
shoot('overlay', `<div class="stack"><img src="${reference}" width="${W}" height="${H}">${svg.replace('<svg ', '<svg class="half" ')}</div>`, W, H);
shoot('difference', `<div class="stack"><img src="${reference}" width="${W}" height="${H}">${svg.replace('<svg ', '<svg class="diff" ')}</div>`, W, H);
shoot('pair', `<div class="pair"><img src="${reference}" width="${W}" height="${H}">${svg}</div>`, W, H * 2 + 6);

// Measure: the bright extent of each element in both images (text, icons, pills), and how far apart they land.
const regions = JSON.parse(readFileSync(join(designDir, 'diagrams/reference', id + '.regions.json'), 'utf8')).regions;
const b64 = (file) => 'data:image/png;base64,' + readFileSync(file).toString('base64');
const page = join(dir, 'measure.html');
writeFileSync(page, `<!doctype html><meta charset=utf-8><pre id=out></pre><script>
const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = ${W}; c.height = ${H}; const x = c.getContext('2d'); x.drawImage(i, 0, 0); ok(x.getImageData(0, 0, ${W}, ${H}).data); }; i.src = src; });
const lum = (d, x, y) => { const i = (y * ${W} + x) * 4; return 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; };
const box = (d, [, x0, y0, x1, y1, min]) => { let a = 1e9, b = 1e9, c = -1, e = -1; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (lum(d, x, y) >= min) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); e = Math.max(e, y); } return c < 0 ? null : [a, b, c, e]; };
Promise.all([load(${JSON.stringify(b64(join(designDir, 'diagrams/reference', id + '.png')))}), load(${JSON.stringify(b64(join(out, 'fidelity-render.png')))})]).then(([r, g]) => {
  const rows = ${JSON.stringify(regions)}.map((reg) => { const p = box(r, reg), q = box(g, reg); return { name: reg[0], reference: p, render: q, offset: p && q ? Math.max(...p.map((v, i) => Math.abs(q[i] - v))) : null, deltas: p && q ? p.map((v, i) => q[i] - v) : null }; });
  document.getElementById('out').textContent = JSON.stringify(rows);
});
</script>`);
const dom = execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${join(dir, 'p-measure')}`, '--virtual-time-budget=6000', '--dump-dom', pathToFileURL(page).href], { encoding: 'utf8', maxBuffer: 1 << 26 });
const rows = JSON.parse(dom.match(/<pre id="out">([\s\S]*?)<\/pre>/)[1].replaceAll('&quot;', '"'));
const all = rows.flatMap((x) => (x.deltas ?? []).map(Math.abs));
const fidelity = {
  $comment: 'Measured by scripts/diagram-fidelity.mjs: each region\u2019s bright extent (x0, y0, x1, y1) in the reference and in the render, and how far each edge moved, in px at the reference\u2019s size.',
  diagram: id, regions: rows.length, mean: Math.round((all.reduce((a, b) => a + b, 0) / all.length) * 100) / 100, worst: Math.max(...all), rows,
};
writeFileSync(join(out, 'fidelity.json'), JSON.stringify(fidelity, null, 2) + '\n');
console.log(`fidelity: ${rows.length} regions, mean ${fidelity.mean} px, worst ${fidelity.worst} px`);
rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
