// @ts-check
/**
 * The infographic layer's renderer (the app's, which designs/infographic-layer draws with too). It draws an infographic, laid out (scripts/layer.mjs expand), as one SVG at rest:
 * every thing as its 2D type's parts, every link as its type's parts along its route, and the pool of dots its flows ride, each part in its layer,
 * painted only from the look (a $token or an @paint it declares), filtered only by the declared effects. It names no infographic, no type and no
 * look: what a card is, what an arrow is and how the studio draws them are data (data/types, data/looks, data/effects.json). Text is laid out with
 * the look's recorded advance widths (the app's own textWidth), so Node places it where a browser draws it. The SVG carries no style element and no
 * style attribute (the app's CSP is style-src 'self'); its font is the look's, as the root's font-family. The runtime (scripts/play.js) plays the
 * infographic's time over this same SVG through the hooks it draws (data/hooks.json).
 *
 *   drawSvg(X, { prefix, scale })   the SVG of an expanded infographic X (layer.mjs expand)
 *   tokenAt(tokens, path, vars)     a look token's value, its {vars} filled
 *   dimOf(value, scope)             a number: a number, or an expression over w, h and $tokens
 *   roundedPath(points, r), routeLength(points, r), lineOf(route, back)   a route's drawing, its length and the line short of its tip
 */
import { textWidth } from '../learning-diagram.js';
import { isMarkReference } from '../marks.js';

const num = (/** @type {number} */ n) => String(Math.round(n * 100) / 100);
const esc = (/** @type {unknown} */ s) => String(s).replace(/[&<>"']/g, (c) => /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ------------------------------------------------------------------ tokens and dims */

/**
 * A look token's value: a path of keys into the tokens, each {var} in it filled from vars. Throws, naming the path, when there is none: the layer's
 * checks resolve every token an infographic draws with before it is drawn.
 * @param {any} tokens @param {string} path @param {Record<string, string>} [vars]
 */
export function tokenAt(tokens, path, vars = {}) {
  let o = tokens;
  for (const raw of path.split('.')) {
    const key = raw.replace(/\{([a-z][a-z0-9-]*)\}/g, (_, v) => {
      if (vars[v] === undefined) throw new Error(`${path}: the thing has no ${v}`);
      return vars[v];
    });
    o = o == null ? undefined : o[key];
    if (o === undefined) throw new Error(`${path}: the look has no such token`);
  }
  return o;
}

/**
 * A number from a dim: a number, or an expression of numbers, w and h (the box's width and height), $token paths (numbers of the look), + - * /
 * and brackets.
 * @param {number | string} v @param {{ w: number, h: number, tokens: any, vars: Record<string, string> }} scope
 */
export function dimOf(v, scope) {
  if (typeof v === 'number') return v;
  const src = v;
  let i = 0;
  const space = () => { while (src[i] === ' ') i++; };
  /** @returns {number} */
  const factor = () => {
    space();
    if (src[i] === '-') { i++; return -factor(); }
    if (src[i] === '(') { i++; const x = sum(); space(); if (src[i] !== ')') throw new Error(`${src}: a bracket is not closed`); i++; return x; }
    const m = /^(\d+(?:\.\d+)?|\.\d+|\$[A-Za-z][A-Za-z0-9_.{}-]*[A-Za-z0-9_}]|\$[A-Za-z]|[wh](?![A-Za-z0-9_]))/.exec(src.slice(i));
    if (!m) throw new Error(`${src}: cannot read it at ${i}`);
    i += m[0].length;
    if (m[0] === 'w') return scope.w;
    if (m[0] === 'h') return scope.h;
    if (m[0][0] === '$') {
      const t = tokenAt(scope.tokens, m[0].slice(1), scope.vars);
      if (typeof t !== 'number') throw new Error(`${m[0]}: the look's value is not a number`);
      return t;
    }
    return Number(m[0]);
  };
  const product = () => { let x = factor(); for (;;) { space(); if (src[i] === '*') { i++; x *= factor(); } else if (src[i] === '/') { i++; x /= factor(); } else return x; } };
  const sum = () => { let x = product(); for (;;) { space(); if (src[i] === '+') { i++; x += product(); } else if (src[i] === '-') { i++; x -= product(); } else return x; } };
  const out = sum();
  space();
  if (i < src.length) throw new Error(`${src}: cannot read it at ${i}`);
  if (!Number.isFinite(out)) throw new Error(`${src}: it is not a number`);
  return out;
}

/* ------------------------------------------------------------------ routes */

/** A polyline as a path with rounded corners (arcs of radius r, or less where segments are short): the app's, so a route draws as it does there. */
export function roundedPath(/** @type {number[][]} */ points, /** @type {number} */ r) {
  let d = `M${num(points[0][0])} ${num(points[0][1])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i - 1], [x, y] = points[i], [nx, ny] = points[i + 1];
    const inLen = Math.hypot(x - px, y - py), outLen = Math.hypot(nx - x, ny - y), k = Math.min(r, inLen / 2, outLen / 2);
    const ax = x - ((x - px) / inLen) * k, ay = y - ((y - py) / inLen) * k, bx = x + ((nx - x) / outLen) * k, by = y + ((ny - y) / outLen) * k;
    const sweep = (x - px) * (ny - y) - (y - py) * (nx - x) > 0 ? 1 : 0;
    d += ` L${num(ax)} ${num(ay)} A${num(k)} ${num(k)} 0 0 ${sweep} ${num(bx)} ${num(by)}`;
  }
  const last = points[points.length - 1];
  return d + ` L${num(last[0])} ${num(last[1])}`;
}

/** A rounded polyline's length: straight runs less what each corner cuts, plus its arcs (the app's). */
export function routeLength(/** @type {number[][]} */ points, /** @type {number} */ r) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  for (let i = 1; i < points.length - 1; i++) {
    const inLen = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    const outLen = Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
    const k = Math.min(r, inLen / 2, outLen / 2);
    length += -2 * k + (Math.PI * k) / 2;
  }
  return length;
}

/** The way a route arrives at its tip, as a unit vector. @param {number[][]} route */
export const dirOf = (route) => {
  const q1 = route[route.length - 2], q0 = route[route.length - 1], d = Math.hypot(q0[0] - q1[0], q0[1] - q1[1]);
  return [(q0[0] - q1[0]) / d, (q0[1] - q1[1]) / d];
};

/** A route's line, ending back short of its tip so the head covers it. @param {number[][]} route @param {number} back */
export const lineOf = (route, back) => {
  const tip = route[route.length - 1], [dx, dy] = dirOf(route);
  return [...route.slice(0, -1), [tip[0] - dx * back, tip[1] - dy * back]];
};

/* ------------------------------------------------------------------ drawing */

/**
 * @typedef {{ x: number, y: number, w: number, h: number }} Box
 * @typedef {{ id: string, object: string, box: number[], boxes?: Record<string, number[]>, points?: Record<string, number[]>, label?: string,
 *   lines?: string[], glyph?: string, faces?: Record<string, any>, artwork?: Record<string, { asset: string, opacity?: number, fit?: string }>,
 *   vars?: Record<string, string>, nudge?: number[], on?: string[] }} Thing
 * @typedef {{ id: string, from: string, to: string, object: string, means?: string, route: number[][], on?: string[], drawn?: boolean }} Link
 */

const box = (/** @type {number[]} */ b) => ({ x: b[0], y: b[1], w: b[2], h: b[3] });

/**
 * The words a thing has on a face: its faces' own, else (on its label face) its lines or its label; a series' face shows nothing at rest.
 * @param {Thing} t @param {string} face @returns {string[] | null}
 */
export function wordsOn(t, face) {
  const own = t.faces?.[face];
  if (own !== undefined) return typeof own === 'string' ? [own] : Array.isArray(own) ? own : null;
  if (face === 'label') return t.lines ?? (t.label ? [t.label] : null);
  return null;
}

/**
 * The SVG of an infographic, expanded (layer.mjs expand): X carries its things, links, flows, look (tokens, paints, metrics, font, dim), types,
 * effects, glyph settings, layers, artwork URLs, the picked trace and the dot pool's size.
 * @param {any} X @param {{ prefix: string, scale?: number }} options
 */
export function drawSvg(X, options) {
  const P = options.prefix, look = X.look, T = look.tokens, M = look.metrics;
  const glyphs = tokenAt(T, X.glyphs.catalog), iconStroke = tokenAt(T, X.glyphs.stroke), cut = tokenAt(T, X.glyphs.cut);
  /** @type {string[]} */
  const defs = [];
  /** @type {Map<string, string>} */
  const made = new Map();
  /** One def, once: the same content under the same id however often it is used. @param {string} kind @param {string} key @param {(id: string) => string} body */
  const once = (kind, key, body) => {
    const k = `${kind}|${key}`;
    if (!made.has(k)) { const id = `${P}-${kind}${made.size}`; made.set(k, id); defs.push(body(id)); }
    return /** @type {string} */ (made.get(k));
  };

  /** A paint's value: none, a color token, or the url of a gradient or pattern the look declares, made for these vars. @param {string} v @param {any} vars */
  const paint = (v, vars) => {
    if (v === 'none') return 'none';
    if (v[0] === '$') return String(tokenAt(T, v.slice(1), vars));
    const def = look.paints[v.slice(1)];
    if (!def) throw new Error(`${v}: the look declares no such paint`);
    if (def.pattern) {
      const url = X.artwork[def.pattern.asset], [w, h] = def.pattern.tile;
      return `url(#${once('pt', JSON.stringify(def), (id) => `<pattern id="${id}" width="${num(w)}" height="${num(h)}" patternUnits="userSpaceOnUse"><image href="${esc(url)}" width="${num(w)}" height="${num(h)}" preserveAspectRatio="none"/></pattern>`)})`;
    }
    /** @type {[number, string, number | null][]} */
    const stops = typeof def.stops === 'string'
      ? /** @type {string[]} */ (tokenAt(T, def.stops.slice(1), vars)).map((c, i, all) => [i / (all.length - 1), c, null])
      : def.stops.map((/** @type {any[]} */ s) => [s[0], String(tokenAt(T, s[1].slice(1), vars)), s[2] ?? null]);
    const stopSvg = stops.map(([o, c, a]) => `<stop offset="${num(o)}" stop-color="${c}"${a === null ? '' : ` stop-opacity="${num(a)}"`}/>`).join('');
    if (def.linear) {
      const [x1, y1] = def.linear.from ?? [0, 0], [x2, y2] = def.linear.to ?? [0, 1];
      return `url(#${once('lg', JSON.stringify([x1, y1, x2, y2, stops]), (id) => `<linearGradient id="${id}" x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}">${stopSvg}</linearGradient>`)})`;
    }
    const R = def.radial;
    const at = R.at ? ` cx="${num(R.at[0])}" cy="${num(R.at[1])}"` : '', r = R.r !== undefined ? ` r="${num(R.r)}"` : '', tf = R.transform ? ` gradientTransform="${esc(R.transform)}"` : '';
    return `url(#${once('rg', JSON.stringify([R, stops]), (id) => `<radialGradient id="${id}"${at}${r}${tf}>${stopSvg}</radialGradient>`)})`;
  };

  /** A declared effect, as a filter: its steps the SVG filter primitives, every number and color the look's. @param {string} name @param {any} vars */
  const filter = (name, vars) => {
    const E = X.effects[name];
    if (!E) throw new Error(`${name}: no such effect`);
    const d = (/** @type {number | string} */ v) => num(dimOf(v, { w: 0, h: 0, tokens: T, vars }));
    const io = (/** @type {any} */ s) => `${s.in ? ` in="${s.in}"` : ''}${s.in2 ? ` in2="${s.in2}"` : ''}${s.result ? ` result="${s.result}"` : ''}`;
    const steps = E.steps.map((/** @type {any} */ s) => {
      if (s.blur !== undefined) return `<feGaussianBlur stdDeviation="${d(s.blur)}"${io(s)}/>`;
      if (s.offset) return `<feOffset dx="${d(s.offset[0])}" dy="${d(s.offset[1])}"${io(s)}/>`;
      if (s.dilate !== undefined) return `<feMorphology operator="dilate" radius="${d(s.dilate)}"${io(s)}/>`;
      if (s.erode !== undefined) return `<feMorphology operator="erode" radius="${d(s.erode)}"${io(s)}/>`;
      if (s.flood) return `<feFlood flood-color="${tokenAt(T, s.flood.slice(1), vars)}"${s.floodOpacity !== undefined ? ` flood-opacity="${d(s.floodOpacity)}"` : ''}${io(s)}/>`;
      if (s.composite) return `<feComposite operator="${s.composite}"${s.k ? ` k1="${s.k[0]}" k2="${s.k[1]}" k3="${s.k[2]}" k4="${s.k[3]}"` : ''}${io(s)}/>`;
      if (s.merge) return `<feMerge${io(s)}>${s.merge.map((/** @type {string} */ m) => `<feMergeNode in="${m}"/>`).join('')}</feMerge>`;
      if (s.matrix) return `<feColorMatrix type="${s.matrix}"${s.values !== undefined ? ` values="${Array.isArray(s.values) ? s.values.join(' ') : d(s.values)}"` : ''}${io(s)}/>`;
      if (s.noise) return `<feTurbulence type="${s.noise.kind ?? 'fractalNoise'}" baseFrequency="${d(s.noise.frequency)}" numOctaves="${s.noise.octaves}" seed="${s.noise.seed}"${io(s)}/>`;
      if (s.displace !== undefined) return `<feDisplacementMap scale="${d(s.displace)}" xChannelSelector="R" yChannelSelector="G"${io(s)}/>`;
      return `<feBlend mode="${s.blend}"${io(s)}/>`;
    }).join('');
    const pct = (/** @type {number | string} */ v) => (typeof v === 'number' ? `${num(v * 100)}%` : v);
    const region = E.region ? ` x="${pct(E.region[0])}" y="${pct(E.region[1])}" width="${pct(E.region[2])}" height="${pct(E.region[3])}"` : '';
    const units = E.units === 'userSpaceOnUse' ? ' filterUnits="userSpaceOnUse"' : '';
    return `url(#${once('fx', `${name}|${steps}|${region}`, (id) => `<filter id="${id}"${region}${units}>${steps}</filter>`)})`;
  };

  /** A glyph of the look's catalog at a size in its color: each shape stroked unless its paint fills it (the app's glyph drawing). */
  const glyph = (/** @type {string} */ name, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ size, /** @type {string} */ color, /** @type {string} */ solid, /** @type {number} */ stroke) => {
    // A product's logo in a glyph's place: its tile, as the kit resolved it for the look's ground (src/lib/marks.js), in the glyph's square.
    if (isMarkReference(name)) {
      const url = X.artwork[name];
      return url ? `<image href="${esc(url)}" x="${num(x)}" y="${num(y)}" width="${num(size)}" height="${num(size)}" preserveAspectRatio="xMidYMid meet"/>` : '';
    }
    const G = glyphs[name];
    if (!G) throw new Error(`${name}: the look has no such glyph`);
    /** @type {Record<string, string>} */
    const paints = { fill: `fill="${color}" stroke="none"`, dot: `fill="${color}" stroke="none"`, solid: `fill="${solid || color}" stroke="none"`, cut: `stroke="${cut.color}" stroke-width="${cut.width}"` };
    const body = G.shapes.map((/** @type {any} */ s) => {
      const shape = s.path !== undefined ? `<path d="${s.path}"` : s.circle ? `<circle cx="${s.circle[0]}" cy="${s.circle[1]}" r="${s.circle[2]}"` : s.ellipse ? `<ellipse cx="${s.ellipse[0]}" cy="${s.ellipse[1]}" rx="${s.ellipse[2]}" ry="${s.ellipse[3]}"` : `<rect x="${s.rect[0]}" y="${s.rect[1]}" width="${s.rect[2]}" height="${s.rect[3]}" rx="${s.rect[4]}"`;
      return `${shape}${s.paint ? ` ${paints[s.paint]}` : ''}/>`;
    }).join('');
    return `<g transform="translate(${num(x)} ${num(y)}) scale(${num(size / 24)})" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
  };
  const inkOf = (/** @type {string} */ name, /** @type {number} */ size) => {
    if (isMarkReference(name)) return { left: 0, width: size };
    const [l, r] = glyphs[name].ink;
    return { left: (l * size) / 24, width: ((r - l) * size) / 24 };
  };
  const capOf = (/** @type {number} */ size, /** @type {number} */ weight) => (M.capHeight[String(weight)] * size) / 1000;

  /** The paint attributes a part declares. @param {any} p @param {any} vars @param {(v: any) => number} d */
  const paintAttrs = (p, vars, d, marks = /** @type {string[]} */ ([])) => {
    let a = '';
    if (p.fill !== undefined) a += ` fill="${paint(p.fill, vars)}"`;
    if (p.stroke !== undefined) a += ` stroke="${paint(p.stroke, vars)}"`;
    if (p.width !== undefined) a += ` stroke-width="${num(d(p.width))}"`;
    if (p.dash !== undefined) {
      const dash = Array.isArray(p.dash) ? p.dash : tokenAt(T, p.dash, vars);
      if (dash.length) a += ` stroke-dasharray="${dash.join(' ')}"`;
    }
    if (p.cap) a += ` stroke-linecap="${p.cap}"`;
    if (p.join) a += ` stroke-linejoin="${p.join}"`;
    if (p.opacity !== undefined) a += ` opacity="${num(d(p.opacity))}"`;
    if (p.fillOpacity !== undefined) a += ` fill-opacity="${num(d(p.fillOpacity))}"`;
    if (p.strokeOpacity !== undefined) a += ` stroke-opacity="${num(d(p.strokeOpacity))}"`;
    if (p.filter) a += ` filter="${filter(p.filter, vars)}"`;
    // A part of a mark shows only where the page marks the link or thing (a Reveal flow's marked edge); hidden otherwise.
    if (p.mark) a += ` class="ig-${p.mark}"${marks.includes(p.mark) ? '' : ' visibility="hidden"'}`;
    return a;
  };

  /** One part of a thing, drawn in its box. @param {any} p @param {Thing} t @param {any} type */
  const partSvg = (p, t, type) => {
    const vars = { ...(type.defaults ?? {}), ...(t.vars ?? {}) };
    const B = box(p.in ? /** @type {number[]} */ (t.boxes?.[p.in]) : t.box);
    const d = (/** @type {any} */ v) => dimOf(v, { w: B.w, h: B.h, tokens: T, vars });
    const at = (/** @type {any} */ v) => (typeof v === 'string' ? /** @type {number[]} */ (t.points?.[v.slice(1)]) : [B.x + d(v[0]), B.y + d(v[1])]);
    const attrs = paintAttrs(p, vars, d);
    if (p.rect) {
      const [l, tp, r, b] = p.rect.grow ? p.rect.grow.map(d) : [0, 0, 0, 0];
      return `<rect x="${num(B.x - l)}" y="${num(B.y - tp)}" width="${num(B.w + l + r)}" height="${num(B.h + tp + b)}"${p.rect.r !== undefined ? ` rx="${num(d(p.rect.r))}"` : ''}${attrs}/>`;
    }
    if (p.circle) { const [x, y] = at(p.circle.at); return `<circle cx="${num(x)}" cy="${num(y)}" r="${num(d(p.circle.r))}"${attrs}/>`; }
    if (p.ellipse) { const [x, y] = at(p.ellipse.at); return `<ellipse cx="${num(x)}" cy="${num(y)}" rx="${num(d(p.ellipse.r[0]))}" ry="${num(d(p.ellipse.r[1]))}"${attrs}/>`; }
    if (p.line) { const [x1, y1] = at(p.line.from), [x2, y2] = at(p.line.to); return `<line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}"${attrs}/>`; }
    if (p.path) {
      const [x, y, w, h] = p.path.box.map(d);
      return `<path d="${p.path.d}" transform="translate(${num(B.x + x)} ${num(B.y + y)}) scale(${num(w / p.path.units)} ${num(h / p.path.units)})"${attrs}/>`;
    }
    if (p.grid) {
      const G = p.grid, x0 = d(G.x0), dx = d(G.dx), y0 = d(G.y0), dy = d(G.dy);
      let path = '';
      for (let x = x0; x < B.w; x += dx) path += `M${num(B.x + x)} ${num(B.y)}V${num(B.y + B.h)}`;
      for (let y = y0; y < B.h; y += dy) path += `M${num(B.x)} ${num(B.y + y)}H${num(B.x + B.w)}`;
      return `<path d="${path}"${attrs}/>`;
    }
    if (p.image) {
      const art = t.artwork?.[p.image.face];
      if (!art) return '';
      const [l, tp, r, b] = p.image.grow ? p.image.grow.map(d) : [0, 0, 0, 0];
      const fit = art.fit ?? p.image.fit ?? 'cover', aspect = fit === 'cover' ? 'xMidYMid slice' : fit === 'contain' ? 'xMidYMid meet' : 'none';
      // The binding's opacity and the part's own (a look's share of it, as a light theme mutes a night photograph) drawn as one.
      const shown = art.opacity !== undefined || p.opacity !== undefined, share = (art.opacity ?? 1) * (p.opacity !== undefined ? d(p.opacity) : 1);
      const rest = p.opacity !== undefined ? attrs.replace(/ opacity="[^"]*"/, '') : attrs;
      return `<image href="${esc(X.artwork[art.asset])}" x="${num(B.x - l)}" y="${num(B.y - tp)}" width="${num(B.w + l + r)}" height="${num(B.h + tp + b)}" preserveAspectRatio="${aspect}"${shown ? ` opacity="${num(share)}"` : ''}${rest} data-ig-art="${esc(p.image.face)}"/>`;
    }
    if (p.glyph) {
      const name = p.glyph.name ?? (p.glyph.face ? t.glyph : undefined);
      if (!name) return '';
      const [x, y] = at(p.glyph.at), size = d(p.glyph.size);
      return glyph(name, x, y, size, paint(p.glyph.color, vars), p.glyph.solid ? paint(p.glyph.solid, vars) : '', p.glyph.stroke !== undefined ? d(p.glyph.stroke) : iconStroke);
    }
    if (p.text) {
      const W = p.text, words = wordsOn(t, W.face);
      if (!words) return '';
      const [x, y] = at(W.at), size = d(W.size), weight = d(W.weight), color = paint(W.color, vars);
      const face = `font-size="${num(size)}" font-weight="${num(weight)}"${W.italic ? ' font-style="italic"' : ''} fill="${color}"`;
      if (W.separator) {
        // Words spaced out one after another, the separator between each, every run placed (the studio's subtitle).
        const track = W.tracking !== undefined ? d(W.tracking) : 0, gap = W.gap !== undefined ? d(W.gap) : 0;
        let cx = x;
        const runs = [];
        words.forEach((item, i) => {
          const word = W.upper ? item.toUpperCase() : item;
          runs.push(`<tspan x="${num(cx)}" data-ig-face="${esc(W.face)}">${esc(word)}</tspan>`);
          cx += textWidth(M, word, size, weight, false, track) + track;
          if (i < words.length - 1) {
            cx += gap;
            runs.push(`<tspan x="${num(cx)}">${esc(W.separator)}</tspan>`);
            cx += textWidth(M, W.separator, size, weight) + gap;
          }
        });
        return `<text y="${num(y)}" ${face}${track ? ` letter-spacing="${num(track)}"` : ''}>${runs.join('')}</text>`;
      }
      if (W.lineHeight !== undefined) {
        const lh = d(W.lineHeight), first = y - ((words.length - 1) * lh) / 2;
        return words.map((line, i) => `<text x="${num(x)}" y="${num(first + i * lh)}"${W.anchor && W.anchor !== 'start' ? ` text-anchor="${W.anchor}"` : ''} ${face} data-ig-face="${esc(W.face)}">${esc(W.upper ? line.toUpperCase() : line)}</text>`).join('');
      }
      const shown = words.join(' ');
      return `<text x="${num(x)}" y="${num(y)}"${W.anchor && W.anchor !== 'start' ? ` text-anchor="${W.anchor}"` : ''} ${face} data-ig-face="${esc(W.face)}">${esc(W.upper ? shown.toUpperCase() : shown)}</text>`;
    }
    if (p.row) {
      // The glyph and the words as one block: centred in the box, or from its left at pad; the words' first baseline set so the lines sit around
      // the box's middle (the studio's card, pill and note content).
      const R = p.row, G = R.glyph, Wd = R.words;
      const name = G ? G.name ?? t.glyph : undefined, lines = wordsOn(t, Wd.face) ?? [];
      const gsize = name ? d(G.size) : 0, ink = name ? inkOf(name, gsize) : { left: 0, width: 0 }, gap = name ? d(R.gap) : 0;
      const size = d(Wd.size), weight = d(Wd.weight), detail = R.detail ? wordsOn(t, R.detail.face) : null;
      const textW = Math.max(0, ...lines.map((l) => textWidth(M, l, size, weight)));
      const detailW = detail ? textWidth(M, ` ${detail.join(' ')}`, d(R.detail.size), d(R.detail.weight)) : 0;
      const content = ink.width + gap + textW + detailW, [ndx, ndy] = t.nudge ?? [0, 0];
      const left = R.align === 'center' ? B.x + B.w / 2 - content / 2 + ndx : B.x + d(R.pad ?? 0) + ndx;
      const middle = B.y + B.h / 2 + ndy;
      let out = name ? glyph(name, left - ink.left, middle - gsize / 2, gsize, paint(G.color, vars), G.solid ? paint(G.solid, vars) : '', G.stroke !== undefined ? d(G.stroke) : iconStroke) : '';
      const lh = Wd.lineHeight !== undefined ? d(Wd.lineHeight) : 0, lift = Wd.lift !== undefined && lines.length > 1 ? d(Wd.lift) : 0;
      const first = middle - ((lines.length - 1) * lh) / 2 + capOf(size, weight) / 2 - lift, tx = left + ink.width + gap, color = paint(Wd.color, vars);
      if (detail) {
        const D = R.detail;
        out += `<text x="${num(tx)}" y="${num(first)}" fill="${color}" data-ig-face="${esc(Wd.face)}"><tspan font-size="${num(size)}" font-weight="${num(weight)}">${esc(lines.join(' '))}</tspan><tspan font-size="${num(d(D.size))}" font-weight="${num(d(D.weight))}" fill="${paint(D.color, vars)}"> ${esc(detail.join(' '))}</tspan></text>`;
      } else {
        out += lines.map((line, i) => `<text x="${num(tx)}" y="${num(first + i * lh)}" font-size="${num(size)}" font-weight="${num(weight)}" fill="${color}" data-ig-face="${esc(Wd.face)}">${esc(line)}</text>`).join('');
      }
      return out;
    }
    throw new Error(`${type.id} ${p.id ?? ''}: a part of a link type in a mark`);
  };

  /** One part of a link along its route. @param {any} p @param {Link} l @param {any} type */
  const linkPartSvg = (p, l, type) => {
    const vars = { ...(type.defaults ?? {}), ...(l.means ? { means: l.means } : {}) };
    const d = (/** @type {any} */ v) => dimOf(v, { w: 0, h: 0, tokens: T, vars });
    const attrs = paintAttrs(p, vars, d, /** @type {any} */ (l).marks);
    if (p.route) return `<path d="${roundedPath(lineOf(l.route, d(p.route.back)), d(p.route.r))}"${attrs}/>`;
    if (p.head) {
      const [tx, ty] = l.route[l.route.length - 1], [dx, dy] = dirOf(l.route), hl = d(p.head.length), hw = d(p.head.width), notch = d(p.head.notch);
      const bx = tx - dx * hl, by = ty - dy * hl, nx = -dy, ny = dx;
      return `<path d="M${num(tx)} ${num(ty)}L${num(bx + (nx * hw) / 2)} ${num(by + (ny * hw) / 2)}L${num(tx - dx * (hl - notch))} ${num(ty - dy * (hl - notch))}L${num(bx - (nx * hw) / 2)} ${num(by - (ny * hw) / 2)}Z"${attrs}/>`;
    }
    throw new Error(`${type.id} ${p.id ?? ''}: a link type's parts are routes and heads`);
  };

  /**
   * A joint at home, as the runtime stands it (scripts/play.js): a slide along its axis, a turn or a growth about its pivot, its parent's first; a
   * light's opacity. @param {any} type @param {any} J @param {Thing | null} t
   */
  const homeOf = (type, J, t) => {
    const joints = type.rig.joints, B = t ? box(t.box) : { x: 0, y: 0, w: 0, h: 0 }, vars = { ...(type.defaults ?? {}), ...(t?.vars ?? {}) };
    const chain = (/** @type {any} */ j) => {
      const parent = j.parent ? joints.find((/** @type {any} */ x) => x.id === j.parent) : null, before = parent ? chain(parent) : '';
      const v = j.home, [px, py] = j.at ? j.at.map((/** @type {any} */ a, /** @type {number} */ i) => (i ? B.y : B.x) + dimOf(a, { w: B.w, h: B.h, tokens: T, vars })) : [0, 0];
      const own = j.type === 'prismatic' ? (v ? (j.axis.slice(-1) === 'x' ? `translate(${num((j.axis[0] === '-' ? -1 : 1) * v)} 0)` : `translate(0 ${num((j.axis[0] === '-' ? -1 : 1) * v)})`) : '')
        : j.type === 'revolute' ? (v ? `rotate(${num(v)} ${num(px)} ${num(py)})` : '')
        : j.type === 'scale' ? (v !== 1 ? `translate(${num(px)} ${num(py)}) scale(${num(v)}) translate(${num(-px)} ${num(-py)})` : '') : '';
      return [before, own].filter(Boolean).join(' ');
    };
    const tf = chain(J);
    return `${tf ? ` transform="${tf}"` : ''}${J.type === 'light' ? ` opacity="${num(J.home)}"` : ''}`;
  };
  /** A thing's or a link's parts in one layer, each run of parts on one joint wrapped in that joint's group, at home. */
  const partsIn = (/** @type {any[]} */ parts, /** @type {any} */ type, /** @type {(p: any) => string} */ one, /** @type {Thing | null} */ t = null) => {
    let out = '', open = '';
    const joints = new Map((type.rig?.joints ?? []).map((/** @type {any} */ j) => [j.id, j]));
    for (const p of parts) {
      const j = p.joint ?? '';
      if (j !== open) {
        if (open) out += '</g>';
        if (j) out += `<g data-ig-joint="${j}"${homeOf(type, joints.get(j), t)}>`;
        open = j;
      }
      out += one(p);
    }
    return out + (open ? '</g>' : '');
  };

  const offOn = (/** @type {string[] | undefined} */ on) => (on ? ` data-ig-on="${on.join(' ')}" class="ig-part${on.includes(X.trace) ? '' : ' is-off'}"` : '');
  const layers = X.layers.map((/** @type {string} */ layer) => {
    let out = '';
    for (const t of X.things) {
      const type = X.types[t.object], parts = type.parts.filter((/** @type {any} */ p) => (p.layer ?? type.layer) === layer && drawn(p, t, look));
      if (!parts.length) continue;
      out += `<g data-ig-thing="${esc(t.id)}"${offOn(t.on)}><g data-ig-body="">${partsIn(parts, type, (p) => partSvg(p, t, type), t)}</g></g>`;
    }
    for (const l of X.links) {
      const type = X.types[l.object], parts = type.parts.filter((/** @type {any} */ p) => (p.layer ?? type.layer) === layer);
      if (!parts.length) continue;
      const mask = l.drawn ? ` mask="url(#${P}-draw-${l.id})"` : '';
      out += `<g data-ig-link="${esc(l.id)}"${offOn(l.on)}><g data-ig-body=""${mask}>${partsIn(parts, type, (p) => linkPartSvg(p, l, type))}</g></g>`;
    }
    if (layer === X.types[X.dot].layer) out += dots();
    return out ? `<g data-ig-layer="${layer}">${out}</g>` : '';
  }).join('');

  /** The dot pool: as many dots as the widest step moves at once, each with its trail, hidden until the runtime places them. */
  function dots() {
    const type = X.types[X.dot], vars = {}, d = (/** @type {any} */ v) => dimOf(v, { w: 0, h: 0, tokens: T, vars });
    const head = type.parts.map((/** @type {any} */ p) => `<circle cx="0" cy="0" r="${num(d(p.circle.r))}"${paintAttrs(p, vars, d)}/>`).join('');
    const Tr = type.trail, count = Math.round(d(Tr.count)), r = d(Tr.r), shrink = d(Tr.shrink), op = d(Tr.opacity), fade = d(Tr.fade), fill = paint(Tr.fill, vars);
    let out = '';
    for (let k = 0; k < X.pool; k++) {
      for (let j = count; j >= 1; j--) out += `<g data-ig-dot="${k}" data-ig-trail="${j}" opacity="0" data-ig-shows="${num(op - j * fade)}"><circle cx="0" cy="0" r="${num(r * (1 - j * shrink))}" fill="${fill}"/></g>`;
      out += `<g data-ig-dot="${k}" data-ig-trail="0" opacity="0" data-ig-shows="1">${head}</g>`;
    }
    return `<g class="ig-motion" aria-hidden="true">${out}</g>`;
  }

  // Each link's motion route, run to its tip, for the dots; each drawn link's mask, the route revealed from its start.
  const routes = X.links.map((/** @type {Link} */ l) => `<path id="${P}-route-${l.id}" data-ig-route="${esc(l.id)}" d="${roundedPath(l.route, X.radius(l))}"/>`).join('');
  const masks = X.links.filter((/** @type {Link} */ l) => l.drawn).map((/** @type {Link} */ l) => `<mask id="${P}-draw-${l.id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${X.W}" height="${X.H}"><path d="${roundedPath(l.route, X.radius(l))}" fill="none" stroke="#fff" stroke-width="${X.drawWidth}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="0" data-ig-draw="${esc(l.id)}"/></mask>`).join('');
  const scale = options.scale ?? 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${X.W} ${X.H}" width="${num(X.W * scale)}" height="${num(X.H * scale)}" role="img" aria-labelledby="${P}-title ${P}-desc" class="ig" data-ig-svg="" font-family="${esc(tokenAt(T, look.font))}">`
    + `<title id="${P}-title">${esc(X.title)}</title><desc id="${P}-desc">${esc(X.description)}</desc>`
    + `<defs>${defs.join('')}${routes}${masks}</defs>${layers}</svg>`;
}

/**
 * Whether a part is drawn: one that says when is drawn only when the thing has something on that face, or, as @<paint>, when its look declares that
 * paint. @param {any} p @param {Thing} t @param {any} look
 */
export function drawn(p, t, look) {
  if (!p.when) return true;
  return p.when.startsWith('@') ? Object.hasOwn(look.paints, p.when.slice(1)) : hasFace(t, p.when);
}

/** Whether a thing has something on a face: words, a glyph or bound artwork. @param {Thing} t @param {string} face */
export function hasFace(t, face) {
  return Boolean(t.artwork?.[face] || (t.faces?.[face] !== undefined) || (face === 'label' && (t.label || t.lines)) || (face === 'glyph' && t.glyph));
}
