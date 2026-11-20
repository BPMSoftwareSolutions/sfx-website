// The poster's spatial version: each stage's components as the 3D objects of the Learning Studio spatial view, with the flat
// poster's animated flow. Everything it draws comes from declared data:
//   spatial/poster.json         the poster's settings and words, under spatial/poster.schema.json, whose defaults fill
//                               whatever the file leaves out;
//   spatial/01.json to 06.json  each stage's scene, view data under the spatial design's view contract;
//   spatial/governance.json     the types the spatial vocabulary lacks, under its object-types contract.
// It trusts that data: spatial.test.mjs proves the data conforms to its contracts and that the drawing conforms to the data,
// so this tool checks nothing itself. The spatial design's renderer and catalog (designs/sidefx-learning-studio-spatial-v05)
// are used as they are, by path: Chrome runs the renderer's Canvas drawing for each stage and this tool writes what it paints
// as SVG. Node and the repository's Ajv; headless Chrome with a throwaway profile, closed at the end.
//
//   node designs/strategy-policy-contract-governance/spatial.mjs [--config <poster.json>]
//   node --test designs/strategy-policy-contract-governance/spatial.test.mjs
//
//   --config  the poster's settings; default spatial/poster.json beside this script
//
// Prints what it wrote. Set CHROME to use another browser.
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv2020Import from 'ajv/dist/2020.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const chromePath = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const Ajv = Ajv2020Import.default ?? Ajv2020Import;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const load = (file) => JSON.parse(readFileSync(file, 'utf8'));
export const url = (p) => pathToFileURL(p).href;
export const DEFAULT_CONFIG = join(here, 'spatial', 'poster.json');

/** poster.json with its contract's defaults filled in and its paths made absolute. */
export function settings(file) {
  const dir = dirname(file), cfg = load(file);
  new Ajv({ strict: false, useDefaults: true }).compile(load(resolve(dir, cfg.$schema)))(cfg);
  const at = (p) => resolve(dir, p);
  cfg.paths = { dir, reference: at(cfg.reference), types: at(cfg.types), svg: at(cfg.output.svg), png: at(cfg.output.png), observed: at(cfg.output.observed), font: at(cfg.fonts.labels), views: cfg.stages.map((s) => at(s.view)) };
  return cfg;
}

/** The stages' scenes and the types the vocabulary lacks. */
export function data(cfg) {
  const views = cfg.paths.views.map((file) => { const { $schema, ...view } = load(file); return view; });
  return { family: load(cfg.paths.types).types, views, unit: load(join(cfg.paths.reference, 'data', 'spatial-objects.json')).world.unit };
}

/** Headless Chrome driven over its debugging pipe. */
export function launch() {
  const profile = mkdtempSync(join(tmpdir(), 'spatial-chrome-'));
  const child = spawn(chromePath, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--allow-file-access-from-files', `--user-data-dir=${profile}`, '--remote-debugging-pipe', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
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
    async page(width, height, deviceScaleFactor) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const call = (method, params) => send(method, params, sessionId);
      await call('Page.enable');
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
      return {
        call,
        async goto(address) {
          const loaded = new Promise((ok) => {
            const fn = (m) => { if (m.sessionId === sessionId && m.method === 'Page.loadEventFired') { listeners.splice(listeners.indexOf(fn), 1); ok(); } };
            listeners.push(fn);
          });
          await call('Page.navigate', { url: address });
          await loaded;
        },
        async evaluate(expression) {
          const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
          if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
          return r.result.value;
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

/** Runs in the page: draws each stage with the spatial renderer's Canvas path and returns what it painted, and what each lit
 * object, each active arc and the dot along each arc add to it. */
function capture(input) {
  const C = window.SFXSpatialObjects;
  Object.assign(C.types, input.types);
  const L = input.labels, style = document.documentElement.style;
  for (const [name, px] of [['--sp-pill-size', L.pill], ['--sp-kind-size', L.kind], ['--sp-plate-size', L.plate], ['--sp-plate-tick-height', L.plateTick], ['--sp-tag-size', L.tag]]) style.setProperty(name, `${px}px`);
  const rec = { list: null };
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function getContext(type, options) {
    if (String(type).includes('webgl')) return null;
    const ctx = real.call(this, type, options);
    let path = [], filled = null;
    const on = {
      beginPath() { path = []; filled = null; },
      moveTo(x, y) { path.push([x, y]); },
      lineTo(x, y) { path.push([x, y]); },
      fill() { if (rec.list) { filled = { poly: path.slice(), color: ctx.fillStyle }; rec.list.push(filled); } },
      stroke() { if (!rec.list) return; if (filled) { filled = null; return; } rec.list.push({ line: path.slice(), color: ctx.strokeStyle, width: ctx.lineWidth }); },
    };
    return new Proxy(ctx, {
      get(target, key) { const value = Reflect.get(target, key); if (typeof value !== 'function') return value; const hook = on[key]; return hook ? (...args) => { hook(...args); return value.apply(target, args); } : value.bind(target); },
      set(target, key, value) { return Reflect.set(target, key, value); },
    });
  };
  const key = (f) => (f.poly ? 'p' : 'l') + f.color + (f.poly || f.line).map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ');
  const diff = (base, variant) => {
    const index = new Map(), used = new Map(), extra = [];
    base.forEach((f, i) => { const k = key(f); if (!index.has(k)) index.set(k, []); index.get(k).push(i); });
    let last = -1;
    for (const f of variant) {
      const k = key(f), list = index.get(k), u = used.get(k) || 0;
      if (list && u < list.length) { used.set(k, u + 1); last = list[u]; } else extra.push({ after: last, face: f });
    }
    return extra;
  };
  const labels = (host) => {
    const hb = host.getBoundingClientRect(), root = getComputedStyle(document.documentElement);
    const rect = (el) => { const b = el.getBoundingClientRect(); return [b.left - hb.left, b.top - hb.top, b.width, b.height]; };
    const shown = (el) => el.style.display !== 'none';
    return {
      accent: root.getPropertyValue('--accent').trim(),
      pills: [...host.querySelectorAll('.sp-pill')].filter(shown).map((b) => {
        const cs = getComputedStyle(b), name = b.querySelector('.sp-pill-name'), ns = getComputedStyle(name);
        return { id: b.dataset.id, z: Number(b.style.zIndex), box: rect(b), background: cs.backgroundColor, border: cs.borderTopColor, borderWidth: parseFloat(cs.borderTopWidth), radius: parseFloat(cs.borderTopLeftRadius), text: name.textContent, textBox: rect(name), size: parseFloat(ns.fontSize), weight: ns.fontWeight, color: ns.color };
      }),
      leaders: [...host.querySelectorAll('.sp-leaders line')].filter(shown).map((l) => ({ x1: +l.getAttribute('x1'), y1: +l.getAttribute('y1'), x2: +l.getAttribute('x2'), y2: +l.getAttribute('y2'), color: l.getAttribute('stroke'), width: parseFloat(getComputedStyle(l).strokeWidth), opacity: parseFloat(getComputedStyle(l).opacity) })),
      tips: [...host.querySelectorAll('.sp-leaders circle')].filter(shown).map((c) => ({ cx: +c.getAttribute('cx'), cy: +c.getAttribute('cy'), r: parseFloat(getComputedStyle(c).r), color: c.getAttribute('fill'), opacity: parseFloat(getComputedStyle(c).opacity) })),
      plates: [...host.querySelectorAll('.sp-plate-label')].filter(shown).map((el) => { const cs = getComputedStyle(el); return { box: rect(el), text: el.textContent, color: cs.color, tick: parseFloat(cs.borderLeftWidth), background: cs.backgroundColor, size: parseFloat(cs.fontSize), weight: cs.fontWeight, padding: parseFloat(cs.paddingLeft) }; }),
    };
  };
  const out = [];
  for (const stage of input.stages) {
    const host = document.createElement('div');
    host.style.cssText = `position:relative;width:${input.width}px;height:${input.height}px;overflow:hidden`;
    document.body.append(host);
    const r = new window.SFXSpatialRenderer(host, { catalog: { ...C, tints: stage.tints }, onFallback() {} });
    r.setScene(stage.view);
    r.resize();
    const preset = C.camera.presets[input.camera.preset];
    r.setCamera(r.fit(input.camera.tilt ?? preset.tilt, input.camera.azimuth ?? preset.azimuth));
    const edges = stage.view.edges.map((e) => e.id);
    const base = { selectedId: null, currentId: null, activeEdge: null, reached: edges, dim: [], tags: [], dot: null };
    const paint = (change) => { r.setState({ ...base, ...change }); rec.list = []; r.render(); const list = rec.list; rec.list = null; return list; };
    const faces = paint({});
    const result = { faces, labels: labels(host), rings: {}, active: {}, dots: {}, bg: C.palette.bg };
    for (const n of stage.view.nodes) result.rings[n.id] = diff(faces, paint({ currentId: n.id }));
    for (const id of edges) result.active[id] = diff(faces, paint({ activeEdge: id }));
    for (const id of edges) {
      result.dots[id] = [];
      for (let i = 0; i <= input.samples; i++) {
        const extra = diff(faces, paint({ dot: { edge: id, t: i / input.samples } })).map((x) => x.face);
        const pts = extra.flatMap((f) => f.poly || f.line), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
        result.dots[id].push({ x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, faces: i === input.samples / 2 ? extra : undefined });
      }
    }
    out.push(result);
    r.dispose();
    host.remove();
  }
  return out;
}

// ---------------------------------------------------------------- the SVG
const fmt = (v) => String(Math.round(v * 10) / 10);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** A color as the canvas, the page or the palette gives it, as hex and opacity: '#rrggbb', 'rgb(…)' or 'rgba(…)', a
 * color-mix() as the page computes it ('color(srgb r g b / a)', channels in 0..1), or a palette's [r, g, b] in 0..1. */
function color(c) {
  const hex = (channels, a) => ({ hex: `#${channels.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`, a });
  if (Array.isArray(c)) return hex(c.map((v) => v * 255), 1);
  if (c.startsWith('#')) return { hex: c.toLowerCase(), a: 1 };
  if (c.startsWith('color(srgb ')) {
    const [channels, a = '1'] = c.slice(11, -1).split('/');
    return hex(channels.trim().split(/\s+/).map((v) => Number(v) * 255), Number(a));
  }
  const [r, g, b, a = 1] = /rgba?\(([^)]+)\)/.exec(c)[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  return hex([r, g, b], a);
}
const opacity = (name, a) => (a < 1 ? ` ${name}="${Math.round(a * 1000) / 1000}"` : '');
const d = (f, dx = 0, dy = 0) => `M${(f.poly || f.line).map((p) => `${fmt(p[0] + dx)} ${fmt(p[1] + dy)}`).join('L')}${f.poly ? 'Z' : ''}`;

/** Painted faces as SVG paths, a run of same-colored faces in one path. */
function paths(faces, dx = 0, dy = 0) {
  const out = [];
  let run = null;
  const flush = () => {
    if (!run) return;
    const c = color(run.color);
    out.push(run.poly
      ? `<path d="${run.d.join('')}" fill="${c.hex}" stroke="${c.hex}"${opacity('fill-opacity', c.a)}${opacity('stroke-opacity', c.a)}/>`
      : `<path d="${run.d.join('')}" fill="none" stroke="${c.hex}" stroke-width="${run.width}"${opacity('stroke-opacity', c.a)}/>`);
    run = null;
  };
  for (const f of faces) {
    const same = run && run.color === f.color && !!run.poly === !!f.poly && (f.poly || run.width === f.width);
    if (!same) { flush(); run = { color: f.color, poly: !!f.poly, width: f.width, d: [] }; }
    run.d.push(d(f, dx, dy));
  }
  flush();
  return out.join('');
}

/** keyTimes for a pass of T seconds: increasing, from 0 to 1, a pulse cut where the pass ends. */
function keys(times, T) {
  const out = [];
  for (const t of times) out.push(Math.min(1, Math.max(out.length ? out[out.length - 1] + 0.00002 : 0, t / T)));
  out[0] = 0;
  out[out.length - 1] = 1;
  return out.map((v) => Math.round(v * 100000) / 100000).join(';');
}
const animate = (T, values, times) => `<animate attributeName="opacity" dur="${T}s" repeatCount="indefinite" values="${values}" keyTimes="${keys(times, T)}"/>`;

/** Where each stage stands: its block, its frame and its middle, by the arrangement poster.json picks. */
export function layout(cfg) {
  const n = cfg.stages.length, f = cfg.frame, c = cfg.canvas, stacked = cfg.arrangement === 'stacked';
  const block = stacked ? f.above + f.height + f.below : f.height;
  const top = (i) => c.top + i * (block + c.gap), frameTop = (i) => top(i) + (stacked ? f.above : 0);
  return { n, stacked, block, top, frameTop, centre: (i) => frameTop(i) + f.height / 2, height: c.top + n * block + (n - 1) * c.gap + c.bottom };
}

/** When the dot crosses each edge: one stage after another, the edges leaving one object at once. */
function timeline(views, unit, flow) {
  let t = 0;
  const stages = views.map((view) => {
    const [x0, y0, w, h] = view.content, at = (n) => [((n.box[0] + n.box[2] / 2) - (x0 + w / 2)) / unit, ((n.box[1] + n.box[3] / 2) - (y0 + h / 2)) / unit];
    const node = new Map(view.nodes.map((n) => [n.id, at(n)]));
    const level = new Map(), into = (id) => view.edges.filter((e) => e.to === id);
    const depth = (id) => (level.has(id) ? level.get(id) : (level.set(id, into(id).length ? Math.max(...into(id).map((e) => depth(e.from) + 1)) : 0), level.get(id)));
    const steps = [];
    for (const e of view.edges) (steps[depth(e.from)] ??= []).push(e);
    const start = t, edges = {}, arrive = {};
    for (const source of view.nodes.filter((n) => !into(n.id).length)) arrive[source.id] = start;
    steps.forEach((step, k) => {
      if (k) t += flow.dwell;
      const length = (e) => Math.hypot(node.get(e.to)[0] - node.get(e.from)[0], node.get(e.to)[1] - node.get(e.from)[1]);
      const dur = Math.max(...step.map((e) => length(e) / flow.speed));
      for (const e of step) {
        const clear = flow.clearance / length(e);
        edges[e.id] = { start: t, dur, show: [t + dur * clear, t + dur * (1 - clear)] };
        arrive[e.to] = t + dur * (1 - clear);
      }
      t += dur;
    });
    const end = t;
    t += flow.handoff;
    return { start, end, edges, arrive };
  });
  return { stages, T: Math.round((t - flow.handoff + flow.rest) * 100) / 100 };
}

function compose(cfg, views, captured, plan, font) {
  const T = plan.T, F = cfg.frame, X = cfg.text, B = cfg.badge, K = cfg.colors, S = cfg.strokes, Pu = cfg.pulse, Fl = cfg.flow, Hd = cfg.heading;
  const G = layout(cfg), W = cfg.canvas.width;
  const pulse = (at) => (at < Pu.rise / 2 ? animate(T, `0;${Pu.peak};0;0`, [0, at + Pu.rise, at + Pu.fall, T]) : animate(T, `0;0;${Pu.peak};0;0`, [0, at - Pu.rise / 2, at + Pu.rise, Math.min(T, at + Pu.fall), T]));
  const defs = [], frames = [];
  views.forEach((view, s) => {
    const cap = captured[s], when = plan.stages[s], x = F.x, y = G.frameTop(s), n = s + 1;
    // The faces, with each lit ring and active arc woven in where the renderer paints it.
    const slots = new Map();
    const weave = (attrs, extra, anim) => { for (const { after, face } of extra) { if (!slots.has(after)) slots.set(after, []); slots.get(after).push({ attrs, face, anim }); } };
    for (const node of view.nodes) weave(`data-node="${node.id}" data-stage="${n}"`, cap.rings[node.id], pulse(when.arrive[node.id]));
    for (const e of view.edges) {
      const { start, dur } = when.edges[e.id];
      weave(`data-arc="${e.id}" data-stage="${n}"`, cap.active[e.id], animate(T, '0;0;1;1;0;0', [0, start - Fl.arcRise / 2, start + Fl.arcRise, start + dur, start + dur + Fl.arcFall, T]));
    }
    const body = [];
    const extras = (list) => {
      let run = null;
      const flush = () => { if (run) body.push(`<g class="flow-light" ${run.attrs} opacity="0">${paths(run.faces)}${run.anim}</g>`); run = null; };
      for (const item of list) { if (!run || run.attrs !== item.attrs) { flush(); run = { attrs: item.attrs, anim: item.anim, faces: [] }; } run.faces.push(item.face); }
      flush();
    };
    extras(slots.get(-1) ?? []);
    let plain = [];
    cap.faces.forEach((f, i) => {
      plain.push(f);
      if (slots.has(i)) { body.push(paths(plain)); plain = []; extras(slots.get(i)); }
    });
    body.push(paths(plain));
    // The dot: the renderer's own sphere, carried along each arc as it projects.
    const sprite = cap.dots[view.edges[0].id][Fl.samples / 2];
    defs.push(`<g id="dot-${n}">${paths(sprite.faces, -sprite.x, -sprite.y)}</g>`);
    const dots = view.edges.map((e) => {
      const pts = cap.dots[e.id], { start, dur, show } = when.edges[e.id];
      const lengths = [0];
      for (let i = 1; i < pts.length; i++) lengths.push(lengths[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      const total = lengths[lengths.length - 1];
      const route = `M${pts.map((p) => `${fmt(p.x)} ${fmt(p.y)}`).join('L')}`;
      const times = [0, ...pts.map((_, i) => start + (dur * i) / Fl.samples), T];
      const points = [0, ...lengths.map((l) => Math.round((l / total) * 10000) / 10000), 1].join(';');
      return `<use href="#dot-${n}" class="flow-dot" data-edge="${e.id}" data-stage="${n}" opacity="0"><animateMotion dur="${T}s" repeatCount="indefinite" calcMode="linear" path="${route}" keyPoints="${points}" keyTimes="${keys(times, T)}"/>`
        + `${animate(T, '0;0;1;1;0;0', [0, show[0] - Fl.fade, show[0], show[1], show[1] + Fl.fade, T])}</use>`;
    }).join('');
    // The labels: drawn as the renderer laid them out over its canvas.
    const L = cap.labels, label = [];
    for (const l of L.leaders) label.push(`<line x1="${fmt(l.x1)}" y1="${fmt(l.y1)}" x2="${fmt(l.x2)}" y2="${fmt(l.y2)}" stroke="${color(l.color).hex}" stroke-width="${l.width}" opacity="${l.opacity}"/>`);
    for (const c of L.tips) label.push(`<circle cx="${fmt(c.cx)}" cy="${fmt(c.cy)}" r="${c.r}" fill="${color(c.color).hex}" opacity="${c.opacity}"/>`);
    for (const p of L.plates) {
      const bg = color(p.background), c = color(p.color);
      label.push(`<rect x="${fmt(p.box[0])}" y="${fmt(p.box[1])}" width="${fmt(p.box[2])}" height="${fmt(p.box[3])}" fill="${bg.hex}"${opacity('fill-opacity', bg.a)}/>`
        + `<rect x="${fmt(p.box[0])}" y="${fmt(p.box[1])}" width="${p.tick}" height="${fmt(p.box[3])}" fill="${c.hex}"/>`
        + `<text x="${fmt(p.box[0] + p.tick + p.padding)}" y="${fmt(p.box[1] + p.box[3] / 2)}" class="sp-label" font-size="${p.size}" font-weight="${p.weight}" fill="${c.hex}">${esc(p.text)}</text>`);
    }
    for (const p of [...L.pills].sort((a, b) => a.z - b.z)) {
      const [px, py, pw, ph] = p.box, bw = p.borderWidth, bg = color(p.background), bd = color(p.border), fg = color(p.color), ac = color(L.accent);
      const outline = `x="${fmt(px + bw / 2)}" y="${fmt(py + bw / 2)}" width="${fmt(pw - bw)}" height="${fmt(ph - bw)}" rx="${p.radius - bw / 2}"`;
      label.push(`<rect ${outline} fill="${bg.hex}"${opacity('fill-opacity', bg.a)} stroke="${bd.hex}"${opacity('stroke-opacity', bd.a)} stroke-width="${bw}"/>`
        + `<rect ${outline} fill="none" stroke="${ac.hex}" stroke-width="${bw}" class="flow-light" data-pill="${p.id}" opacity="0">${pulse(when.arrive[p.id])}</rect>`
        + `<text x="${fmt(p.textBox[0])}" y="${fmt(p.textBox[1] + p.textBox[3] / 2)}" class="sp-label" font-size="${p.size}" font-weight="${p.weight}" fill="${fg.hex}">${esc(p.text)}</text>`);
    }
    frames.push(`<g transform="translate(${x} ${y})" clip-path="url(#frame)" aria-hidden="true"><rect data-frame="${n}" width="${F.width}" height="${F.height}" fill="${color(cap.bg).hex}"/>`
      + `<g stroke-width="${F.seam}">${body.join('')}</g>${dots}${label.join('')}</g>`
      + `<rect x="${x + 0.5}" y="${y + 0.5}" width="${F.width - 1}" height="${F.height - 1}" rx="${F.radius}" fill="none" stroke="${K.frame}" stroke-opacity="${K.frameOpacity}"/>`);
  });

  // The stages' words and badges, each badge lit while the dot is in its stage.
  const badges = [], lights = [], text = [], boxes = [];
  cfg.stages.forEach((stage, s) => {
    const cy = G.centre(s), tone = cfg.tones[stage.tone], n = String(s + 1).padStart(2, '0'), { start, end } = plan.stages[s], last = s === cfg.stages.length - 1;
    const numberY = cy + B.numberSize * 0.35;
    badges.push(`<circle data-badge="${s + 1}" cx="${B.x}" cy="${cy}" r="${B.radius}" fill="${tone.badge}" stroke="${tone.badgeStroke}" stroke-width="${S.badge}"/>`
      + `<text x="${B.x}" y="${numberY}" class="number" fill="${tone.number}">${n}</text>`);
    const on = s === 0 ? animate(T, '1;1;0;0;1', [0, end, end + Fl.handoff, T - Fl.handoff, T])
      : last ? animate(T, '0;0;1;1;0', [0, start - Fl.handoff, start, T - Fl.handoff, T])
        : animate(T, '0;0;1;1;0;0', [0, start - Fl.handoff, start, end, end + Fl.handoff, T]);
    lights.push(`<g class="flow-light" data-badge-light="${s + 1}" opacity="0"><circle cx="${B.x}" cy="${cy}" r="${B.radius * 1.6}" fill="url(#halo-${stage.tone})"/>`
      + `<circle cx="${B.x}" cy="${cy}" r="${B.radius}" fill="${tone.lit}" stroke="${tone.litStroke}" stroke-width="${S.badge}"/>`
      + `<text x="${B.x}" y="${numberY}" class="number" fill="${tone.litNumber}">${n}</text>${on}</g>`);
    const titleFill = tone.title ?? X.titleColor;
    if (G.stacked) {
      const mid = F.x + F.width / 2, frameTop = G.frameTop(s);
      text.push(`<text data-title="${s + 1}" x="${mid}" y="${frameTop - Math.round(X.titleSize * 0.4)}" class="stage-title" text-anchor="middle" fill="${titleFill}">${esc(stage.title)}</text>`
        + `<text data-line="${s + 1}" x="${mid}" y="${frameTop + F.height + Math.round(X.lineSize * 1.42)}" class="stage-description" text-anchor="middle">${esc(stage.line)}</text>`);
    } else {
      text.push(`<text data-title="${s + 1}" x="${X.x}" y="${cy - Math.round(X.titleSize * 0.17)}" class="stage-title" fill="${titleFill}">${esc(stage.title)}</text>`
        + `<text data-line="${s + 1}" x="${X.x}" y="${cy + Math.round(X.lineSize * 1.29)}" class="stage-description">${esc(stage.line)}</text>`);
    }
    if (stage.boxed) {
      const p = cfg.box.pad, left = G.stacked ? F.x - p : X.x - p, top = G.stacked ? G.top(s) - p : G.frameTop(s) - p;
      const height = (G.stacked ? G.block : F.height) + 2 * p;
      boxes.push(`<rect x="${left}" y="${top}" width="${F.x + F.width + p - left}" height="${height}" rx="${cfg.box.radius}" fill="url(#outcome-wash)" stroke="${K.boxStroke}" stroke-opacity="${cfg.box.strokeOpacity}"/>`);
    }
  });
  const chevron = B.radius * 0.2;
  const chevrons = cfg.stages.slice(1).map((_, s) => { const y = (G.centre(s) + G.centre(s + 1)) / 2; return `M${B.x - chevron} ${y - chevron * 0.6}l${chevron} ${chevron} ${chevron}-${chevron}`; }).join('');
  const halos = Object.entries(cfg.tones).map(([name, t]) => `<radialGradient id="halo-${name}"><stop offset=".6" stop-color="${t.halo}" stop-opacity=".5"/><stop offset="1" stop-color="${t.halo}" stop-opacity="0"/></radialGradient>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${G.height}" viewBox="0 0 ${W} ${G.height}" role="img" aria-labelledby="poster-title poster-description">
  <title id="poster-title">${esc(cfg.title)}</title>
  <desc id="poster-description">${esc(cfg.description)}</desc>
  <defs>
    <linearGradient id="paper" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="${K.paper[0]}"/><stop offset=".48" stop-color="${K.paper[1]}"/><stop offset="1" stop-color="${K.paper[2]}"/></linearGradient>
    <radialGradient id="wash" cx=".81" cy=".32" r=".66"><stop stop-color="${K.wash}" stop-opacity=".22"/><stop offset="1" stop-color="${K.wash}" stop-opacity="0"/></radialGradient>
    <linearGradient id="outcome-wash"><stop stop-color="${K.box}" stop-opacity=".075"/><stop offset="1" stop-color="${K.box}" stop-opacity=".018"/></linearGradient>
    <linearGradient id="rule" x1="${Hd.x}" y1="0" x2="${F.x + F.width}" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="${Hd.accentColor}" stop-opacity=".38"/><stop offset=".66" stop-color="${K.rule}" stop-opacity=".24"/><stop offset="1" stop-color="${K.rule}" stop-opacity=".14"/></linearGradient>
    ${halos}
    <clipPath id="frame"><rect width="${F.width}" height="${F.height}" rx="${F.radius}"/></clipPath>
    ${defs.join('\n    ')}
    <style>
      @font-face { font-family: "Inter"; font-weight: 400 700; src: url(data:font/woff2;base64,${font}) format("woff2"); }
      text { font-family: ${cfg.fonts.text}; text-rendering: geometricPrecision; }
      .heading { font-family: ${cfg.fonts.heading}; font-size: ${Hd.size}px; font-weight: 700; letter-spacing: ${-Hd.size * 0.037}px; fill: ${Hd.color}; }
      .stage-title { font-size: ${X.titleSize}px; font-weight: 700; letter-spacing: ${-X.titleSize * 0.016}px; }
      .stage-description { font-size: ${X.lineSize}px; fill: ${X.lineColor}; }
      .number { font-family: ${cfg.fonts.number}; font-size: ${B.numberSize}px; font-weight: 700; text-anchor: middle; }
      .sp-label { font-family: "Inter", ${cfg.fonts.text}; dominant-baseline: central; }
      @media (prefers-reduced-motion: reduce) { .flow-dot, .flow-light { display: none; } }
    </style>
  </defs>
  <rect width="${W}" height="${G.height}" fill="url(#paper)"/>
  <rect width="${W}" height="${G.height}" fill="url(#wash)"/>
  <text x="${Hd.x}" y="${Hd.y}" class="heading">${esc(Hd.text)}<tspan fill="${Hd.accentColor}">${esc(Hd.accent)}</tspan></text>
  <path d="M${Hd.x + 1} ${Hd.rule}H${F.x + F.width}" stroke="url(#rule)" stroke-width="${S.rule}"/>
  <path d="M${Hd.x + 1} ${Hd.rule}H${Hd.x + 1 + Hd.accentRule}" stroke="${Hd.accentColor}" stroke-width="${S.accentRule}"/>
  ${boxes.join('\n  ')}
  <g aria-hidden="true">
    <path d="M${B.x} ${G.centre(0)}V${G.centre(cfg.stages.length - 1)}" stroke="${K.spine}" stroke-width="${S.spine}"/>
    <path d="${chevrons}" fill="none" stroke="${K.chevron}" stroke-width="${S.chevron}" stroke-linecap="round" stroke-linejoin="round"/>
    ${badges.join('\n    ')}
    ${lights.join('\n    ')}
  </g>
  ${text.join('\n  ')}
  ${frames.join('\n  ')}
</svg>
`;
}

async function main() {
  const args = process.argv.slice(2), at = args.indexOf('--config');
  const cfg = settings(resolve(at >= 0 ? args[at + 1] : DEFAULT_CONFIG)), { family, views, unit } = data(cfg), G = layout(cfg);
  const chrome = launch();
  const dir = mkdtempSync(join(tmpdir(), 'spatial-page-'));
  try {
    // The page: the app's tokens, the spatial design's label styles, its catalog and its renderer, all by path.
    const ref = cfg.paths.reference, page = join(dir, 'page.html');
    writeFileSync(page, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${url(join(root, 'public/css/site.css'))}">`
      + `<link rel="stylesheet" href="${url(join(ref, 'screens/spatial-theme.css'))}"><link rel="stylesheet" href="${url(join(ref, 'scripts/spatial.css'))}">`
      + `<style>body{margin:0}</style><script src="${url(join(ref, 'screens/spatial-objects.js'))}"></script><script src="${url(join(ref, 'scripts/spatial-renderer.js'))}"></script>`);
    const tab = await chrome.page(cfg.frame.width, cfg.frame.height * 2, 1);
    await tab.goto(url(page));
    await tab.evaluate(`Promise.all(${JSON.stringify(Object.values(cfg.labels).map((px) => `600 ${px}px Inter`))}.map((f) => document.fonts.load(f))).then(() => true)`);
    const tints = ['violet', 'blue', 'teal', 'gold'];
    const input = {
      types: family, width: cfg.frame.width, height: cfg.frame.height, samples: cfg.flow.samples, camera: cfg.camera, labels: cfg.labels,
      stages: views.map((view, s) => { const tint = cfg.tones[cfg.stages[s].tone].tint; return { view, tints: [tint, ...tints.filter((t) => t !== tint)] }; }),
    };
    const captured = await tab.evaluate(`(${capture.toString()})(${JSON.stringify(input)})`);
    const plan = timeline(views, unit, cfg.flow);
    const svg = compose(cfg, views, captured, plan, readFileSync(cfg.paths.font).toString('base64'));
    writeFileSync(cfg.paths.svg, svg);
    const still = await chrome.page(cfg.canvas.width, G.height, cfg.output.scale);
    await still.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await still.goto(url(cfg.paths.svg));
    await still.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    writeFileSync(cfg.paths.png, Buffer.from((await still.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    console.log(`${cfg.paths.svg}: ${(svg.length / 1048576).toFixed(2)} MB, ${cfg.canvas.width} by ${G.height}, ${cfg.arrangement}, one pass ${plan.T} s`);
    console.log(`${cfg.paths.png}: ${cfg.canvas.width * cfg.output.scale} by ${G.height * cfg.output.scale}, motion off`);
  } finally {
    await chrome.close();
    rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  }
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
