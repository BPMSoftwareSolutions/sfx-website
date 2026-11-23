// @ts-check
/**
 * A product's published mark made ready for PhotoCraft to place (file.placeEmbedded): out of a zip download, a PNG held in a vector document at its
 * own size, and a vector sized so its longer side is the mark's, colored, and cut to its symbol. Used by scripts/marks.mjs (marks retained in a
 * set) and scripts/landscape.mjs (a landscape's logos, by reference).
 */
import { inflateRawSync } from 'node:zlib';

/**
 * One file out of a zip (an owner's icon download): its central directory read for the entry, stored or deflated.
 * @param {Buffer} zip @param {string} entry @param {string} where
 */
export function unzipped(zip, entry, where) {
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error(`${where}: not a zip`);
  let at = zip.readUInt32LE(end + 16);
  for (let n = zip.readUInt16LE(end + 10); n > 0; n -= 1) {
    const method = zip.readUInt16LE(at + 10), size = zip.readUInt32LE(at + 20), nameLength = zip.readUInt16LE(at + 28);
    const rest = zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32), local = zip.readUInt32LE(at + 42);
    const name = zip.subarray(at + 46, at + 46 + nameLength).toString('utf8');
    if (name === entry) {
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28), data = zip.subarray(start, start + size);
      if (method === 0) return data;
      if (method === 8) return inflateRawSync(data);
      throw new Error(`${where}: ${entry} is compressed by method ${method}`);
    }
    at += 46 + nameLength + rest;
  }
  throw new Error(`${where}: the zip holds no ${entry}`);
}

/**
 * A mark published only as a PNG, as a vector document that holds it: the image at its own pixel size, so it is placed and sized as every other.
 * @param {Buffer} png @param {string} where
 */
export function wrapped(png, where) {
  if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error(`${where}: not a PNG`);
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><image width="${w}" height="${h}" href="data:image/png;base64,${png.toString('base64')}"/></svg>`;
}

/**
 * The vector as it is retained: its root sized to the mark (the longer side; the other kept in proportion by its viewBox), any width, height and
 * style on the root dropped. A single-color mark given its brand color (fill) is drawn in it throughout: on its root, in place of every color it
 * names, and of currentColor. Where the vector is a lockup, its viewBox is set to the part that is the mark (box), so the wordmark is left out.
 * Its root's attributes may be quoted either way. One that gives no size at all is drawn at the size a browser gives it, 300 by 150.
 * @param {string} svg @param {number} mark the longer side, in pixels @param {string | undefined} fill @param {string} where @param {string} [box]
 */
export function prepared(svg, mark, fill, where, box) {
  // A DOCTYPE (as an illustrator's export writes, entities declared in it) is dropped and its entities expanded where the document uses them, so
  // the file is a plain SVG: its root first after any comments, as a browser and the app's own sniffer (src/lib/image.js) know one.
  const doctype = /<!DOCTYPE[^[>]*(?:\[([\s\S]*?)\])?\s*>/i.exec(svg);
  if (doctype) {
    const entities = new Map([...(doctype[1] ?? '').matchAll(/<!ENTITY\s+([A-Za-z_][\w.-]*)\s+(["'])([\s\S]*?)\2\s*>/g)].map((m) => [m[1], m[3]]));
    svg = svg.slice(0, doctype.index) + svg.slice(doctype.index + doctype[0].length);
    if (entities.size) svg = svg.replace(/&([A-Za-z_][\w.-]*);/g, (all, name) => entities.get(name) ?? all);
  }
  const root = /<svg\b[^>]*>/.exec(svg);
  if (!root) throw new Error(`${where}: not an SVG document`);
  const tag = box ? root[0].replace(/\sviewBox=(["'])[^"']*\1/, '').replace('<svg', `<svg viewBox="${box}"`) : root[0];
  const number = (/** @type {string} */ name) => { const m = new RegExp(`\\s${name}=["']([\\d.]+)(px|pt)?["']`).exec(tag); return m ? Number(m[1]) : undefined; };
  const vb = /\sviewBox=["']([^"']+)["']/.exec(tag)?.[1].trim().split(/[\s,]+/).map(Number);
  const sized = vb && vb.length === 4 ? [vb[2], vb[3]] : [number('width'), number('height')];
  if ((sized[0] && !sized[1]) || (!sized[0] && sized[1])) throw new Error(`${where}: it gives a width or a height, not both, and no viewBox`);
  const [w, h] = sized[0] && sized[1] ? sized : [300, 150];
  const k = mark / Math.max(w, h), W = Math.round(w * k), H = Math.round(h * k);
  let next = tag.replace(/\s(width|height|style)=(["'])[^"']*\2/g, '');
  if (!vb) next = next.replace(/>$/, ` viewBox="0 0 ${w} ${h}">`);
  if (!/\sxmlns=["']/.test(next)) next = next.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  next = next.replace('<svg', `<svg width="${W}" height="${H}"`);
  if (fill && !/\sfill=["']/.test(next)) next = next.replace(/>$/, ` fill="${fill}">`);
  let out = svg.slice(0, root.index) + next + svg.slice(root.index + root[0].length);
  if (fill) out = out.replace(/((?:fill|stroke|stop-color)(?:="|:\s*))(#[0-9A-Fa-f]{3,8}|white|black|rgb\([^)]*\))/g, `$1${fill}`);
  return out.replace(/currentColor/g, fill ?? '#000000');
}

/**
 * Whether a prepared vector draws in one dark color only: every color it names (fills, strokes, gradient stops, white and black included) darker
 * than a fifth of white, and no image in it. Such a mark is drawn white on a dark ground; any other stands on a light plate there.
 * @param {string} svg
 */
export function darkOnly(svg) {
  const colors = [...svg.matchAll(/(?:fill|stroke|stop-color)(?:=["']|:\s*)(#[0-9a-fA-F]{3,6}\b|white|black)/gi)].map((m) => m[1].toLowerCase());
  const lum = (/** @type {string} */ h) => {
    if (h === 'white') return 1;
    if (h === 'black') return 0;
    const x = h.length === 4 ? h.slice(1).split('').map((c) => c + c).join('') : h.slice(1);
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  return colors.length > 0 && colors.every((c) => lum(c) < 0.2) && !/<image\b/.test(svg);
}
