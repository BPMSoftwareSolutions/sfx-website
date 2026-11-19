// Measures a reference image so a design can be fitted to it: the tool that turned the infographic reference
// (diagrams/reference/) into data/diagram-theme.json. Every command reads the image in headless Chrome's canvas and
// prints JSON, or writes a PNG for looking at.
//
//   node scripts/reference-measure.mjs <image.png> points x,y [x,y ...]          colors at points
//   node scripts/reference-measure.mjs <image.png> peaks row=<y>|col=<x> ...     thin bright lines (card borders, rules)
//        [--k 4] [--t 20]                                                         distance to compare and brightness rise
//   node scripts/reference-measure.mjs <image.png> boxes <regions.json>          bright extent of each named region
//   node scripts/reference-measure.mjs <image.png> profile x0,y0,x1,y1 --axis x  averaged brightness peaks (a faint grid)
//   node scripts/reference-measure.mjs <image.png> spans x0,y0,x1,y1 [--min 105] [--gap 9]
//                                                                                 runs of ink along a band (words, dots)
//   node scripts/reference-measure.mjs <image.png> crop x,y,w,h --scale 4 --out <file.png>
//   node scripts/reference-measure.mjs fonts --text "<sample>" --width <px> --families "Inter:600,Manrope:600" --out <file.png>
//        [--crop x,y,w,h --image <image.png>]                                     candidates set to the sample's width, under the reference
//   node scripts/reference-measure.mjs calibrate <items.json> [--family Inter]    the size of each text that reproduces its measured ink width
//
// A regions file is {"regions": [[name, x0, y0, x1, y1, minimumBrightness], ...]} (see diagrams/reference/*.regions.json).
// An items file is {"items": [[name, text, inkWidth, weight, "normal"|"italic"], ...]}.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readOut, screenshot, tempPage } from './chrome.mjs';

const args = process.argv.slice(2);
const flag = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const nums = (s) => s.split(',').map(Number);
const dataUri = (file) => 'data:image/png;base64,' + readFileSync(resolve(file)).toString('base64');

/** A page that draws the image on a canvas and runs one measurement over its pixels. */
function measure(image, body) {
  const page = tempPage(`<!doctype html><meta charset=utf-8><pre id=out></pre><script>
const img = new Image();
img.onload = () => {
  const W = img.naturalWidth, H = img.naturalHeight;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, W, H).data;
  const px = (x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const lum = (p) => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
  const hex = (p) => '#' + p.map((v) => v.toString(16).padStart(2, '0')).join('');
  const out = (() => { ${body} })();
  document.getElementById('out').textContent = JSON.stringify(out);
};
img.src = ${JSON.stringify(dataUri(image))};
</script>`);
  try { return JSON.parse(readOut(page.url)); } finally { page.dispose(); }
}

const [first, command, ...rest] = args;
let result;
if (first === 'fonts') {
  // Candidate faces, each sized so the sample spans the measured width, stacked under the reference's own lettering.
  const families = flag('--families', 'Inter:600').split(',').map((f) => f.split(':'));
  const text = flag('--text');
  const width = Number(flag('--width'));
  const crop = flag('--crop') ? nums(flag('--crop')) : null;
  const image = flag('--image');
  const css = families.map(([f]) => 'family=' + f.replaceAll(' ', '+') + ':wght@400;500;600;700').join('&');
  const page = tempPage(`<!doctype html><meta charset=utf-8><link rel=stylesheet href="https://fonts.googleapis.com/css2?${css}&display=block">
<style>body{margin:0;background:#0d121c;color:#f4f6f9;padding:10px;font:12px system-ui}.row{display:flex;align-items:center;gap:14px;min-height:62px;border-bottom:1px solid #223}.n{width:170px;color:#9ab}.ref{position:relative;overflow:hidden}.ref img{position:absolute}</style>
${crop && image ? `<div class=row><span class=n>reference</span><div class=ref style="width:${crop[2]}px;height:${crop[3]}px"><img src="${dataUri(image)}" style="left:${-crop[0]}px;top:${-crop[1]}px"></div></div>` : ''}
${families.map(([f, w]) => `<div class=row><span class=n>${f} ${w}</span><span class=s style="font-family:'${f}';font-weight:${w};font-size:40px;white-space:nowrap">${text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</span></div>`).join('')}
<script>Promise.all(${JSON.stringify(families)}.map(([f, w]) => document.fonts.load(w + ' 40px "' + f + '"'))).then(() => { for (const s of document.querySelectorAll('.s')) { const k = ${width} / s.getBoundingClientRect().width; s.style.fontSize = 40 * k + 'px'; s.insertAdjacentHTML('afterend', '<span class=n>' + (40 * k).toFixed(1) + 'px</span>'); } });</script>`);
  try { result = screenshot(page.url, resolve(flag('--out', 'fonts.png')), { width: Math.max(1100, width + 400), height: 80 + 64 * (families.length + 1), budget: 9000 }); } finally { page.dispose(); }
} else if (first === 'calibrate') {
  // Each text's size that reproduces its measured ink width, and the cap height at that size, for the given family.
  const items = JSON.parse(readFileSync(resolve(command), 'utf8')).items;
  const family = flag('--family', 'Inter');
  const page = tempPage(`<!doctype html><meta charset=utf-8><link rel=stylesheet href="https://fonts.googleapis.com/css2?family=${family.replaceAll(' ', '+')}:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&display=block"><pre id=out></pre><script>
const items = ${JSON.stringify(items)};
Promise.all(['normal 400','normal 500','normal 600','normal 700','italic 400','italic 500'].map((f) => document.fonts.load(f + ' 20px "${family}"'))).then(() => {
  const c = document.createElement('canvas').getContext('2d');
  const ink = (t, s, w, st) => { c.font = st + ' ' + w + ' ' + s + 'px "${family}"'; const m = c.measureText(t); return m.actualBoundingBoxLeft + m.actualBoundingBoxRight; };
  const cap = (s, w) => { c.font = 'normal ' + w + ' ' + s + 'px "${family}"'; return c.measureText('H').actualBoundingBoxAscent; };
  document.getElementById('out').textContent = JSON.stringify(items.map(([name, text, width, weight, style]) => { const size = 100 * width / ink(text, 100, weight, style ?? 'normal'); return { name, size: +size.toFixed(2), cap: +cap(size, weight).toFixed(1) }; }));
});
</script>`);
  try { result = JSON.parse(readOut(page.url)); } finally { page.dispose(); }
} else if (command === 'points') {
  const points = rest.map(nums);
  result = measure(first, `return ${JSON.stringify(points)}.map(([x, y]) => ({ x, y, color: hex(px(x, y)) }));`);
} else if (command === 'peaks') {
  const lines = rest.filter((r) => /^(row|col)=\d+$/.test(r)).map((r) => r.split('='));
  const k = Number(flag('--k', 4));
  const t = Number(flag('--t', 20));
  result = measure(first, `
    const peaks = (get, len) => { const hits = []; for (let i = ${k}; i < len - ${k}; i++) { const a = lum(get(i)), b = (lum(get(i - ${k})) + lum(get(i + ${k}))) / 2; if (a - b > ${t}) hits.push(i); }
      const runs = []; for (const i of hits) { const last = runs[runs.length - 1]; if (last && i - last[1] <= 1) last[1] = i; else runs.push([i, i]); }
      return runs.map(([a, b]) => ({ from: a, to: b, color: hex(get(Math.round((a + b) / 2))) })); };
    return ${JSON.stringify(lines)}.map(([axis, v]) => ({ [axis]: +v, peaks: axis === 'row' ? peaks((x) => px(x, +v), W) : peaks((y) => px(+v, y), H) }));`);
} else if (command === 'boxes') {
  const regions = JSON.parse(readFileSync(resolve(rest[0]), 'utf8')).regions;
  result = measure(first, `return ${JSON.stringify(regions)}.map(([name, x0, y0, x1, y1, min]) => { let a = 1e9, b = 1e9, c2 = -1, e = -1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (lum(px(x, y)) >= min) { a = Math.min(a, x); c2 = Math.max(c2, x); b = Math.min(b, y); e = Math.max(e, y); }
    return { name, box: c2 < 0 ? null : [a, b, c2, e] }; });`);
} else if (command === 'profile') {
  const [x0, y0, x1, y1] = nums(rest[0]);
  const axis = flag('--axis', 'x');
  result = measure(first, `const vals = [];
    if (${JSON.stringify(axis)} === 'x') for (let x = ${x0}; x <= ${x1}; x++) { let s = 0; for (let y = ${y0}; y <= ${y1}; y++) s += lum(px(x, y)); vals.push(s / (${y1} - ${y0} + 1)); }
    else for (let y = ${y0}; y <= ${y1}; y++) { let s = 0; for (let x = ${x0}; x <= ${x1}; x++) s += lum(px(x, y)); vals.push(s / (${x1} - ${x0} + 1)); }
    const start = ${axis === 'x' ? x0 : y0}; const peaks = [];
    for (let i = 2; i < vals.length - 2; i++) { const base = (vals[i - 2] + vals[i + 2]) / 2; if (vals[i] - base > 0.6 && vals[i] >= vals[i - 1] && vals[i] >= vals[i + 1]) peaks.push({ at: start + i, rise: +(vals[i] - base).toFixed(1) }); }
    const gaps = peaks.slice(1).map((p, i) => p.at - peaks[i].at);
    return { axis: ${JSON.stringify(axis)}, mean: +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1), peaks, gaps };`);
} else if (command === 'spans') {
  const [x0, y0, x1, y1] = nums(rest[0]);
  const min = Number(flag('--min', 105));
  const gap = Number(flag('--gap', 9));
  result = measure(first, `const on = []; for (let x = ${x0}; x <= ${x1}; x++) { let any = false; for (let y = ${y0}; y <= ${y1}; y++) if (lum(px(x, y)) >= ${min}) { any = true; break; } on.push(any); }
    const runs = []; let start = -1, last = -1e9;
    for (let i = 0; i < on.length; i++) if (on[i]) { if (start < 0) start = i; else if (i - last > ${gap}) { runs.push([${x0} + start, ${x0} + last]); start = i; } last = i; }
    if (start >= 0) runs.push([${x0} + start, ${x0} + last]);
    return runs;`);
} else if (command === 'crop') {
  const [x, y, w, h] = nums(rest[0]);
  const scale = Number(flag('--scale', 4));
  const page = tempPage(`<!doctype html><meta charset=utf-8><style>html,body{margin:0;background:#000;overflow:hidden}div{position:relative;overflow:hidden;width:${w * scale}px;height:${h * scale}px}img{position:absolute;left:0;top:0;transform-origin:0 0;image-rendering:pixelated;transform:scale(${scale}) translate(${-x}px,${-y}px)}</style><div><img src="${dataUri(first)}"></div>`);
  try { result = screenshot(page.url, resolve(flag('--out', 'crop.png')), { width: Math.round(w * scale), height: Math.round(h * scale), budget: 4000 }); } finally { page.dispose(); }
} else {
  console.error('Usage: see the comment at the top of scripts/reference-measure.mjs');
  process.exit(2);
}
console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 1));
