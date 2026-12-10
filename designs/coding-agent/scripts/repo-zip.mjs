// @ts-check
/**
 * The zip a person attaches for a repository (data/repos: its root and its zip), made from the repository's files as they are, the same bytes
 * every time: its files in path order, each deflated, dated 1 January 2026. It is made, never kept: the repository ignores zips, and the
 * bundle measures the zip as this makes it. Write one to attach it from your own computer. Node only; nothing but the zip is written.
 *
 *   node designs/coding-agent/scripts/repo-zip.mjs                    write every repository's zip where data/repos names it (git ignores it)
 *   import { zipOf } from './repo-zip.mjs';   zipOf(root)              the zip's bytes for a folder of the design, as a Buffer
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** CRC-32 as zip keeps it (Node 20 has no zlib.crc32). */
const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
/** @param {Buffer} b */
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** Every file under a folder of the design, by its path inside the folder, in order. @param {string} root */
function filesOf(root) {
  /** @type {string[]} */
  const out = [];
  const walk = (/** @type {string} */ rel) => {
    for (const e of fs.readdirSync(path.join(DESIGN, root, rel), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(r); else out.push(r);
    }
  };
  walk('');
  return out;
}

/** The zip of a folder of the design: its files under the folder's own name, as a person zips a repository. @param {string} root */
export function zipOf(root) {
  const top = path.basename(root), DATE = ((2026 - 1980) << 9) | (1 << 5) | 1, TIME = 0;
  /** @type {Buffer[]} */
  const parts = [], central = [];
  let offset = 0;
  for (const rel of filesOf(root)) {
    const name = Buffer.from(`${top}/${rel}`, 'utf8');
    const data = fs.readFileSync(path.join(DESIGN, root, rel)), packed = zlib.deflateRawSync(data, { level: 9 }), crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(8, 8);
    local.writeUInt16LE(TIME, 10); local.writeUInt16LE(DATE, 12); local.writeUInt32LE(crc, 14); local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22); local.writeUInt16LE(name.length, 26); local.writeUInt16LE(0, 28);
    parts.push(local, name, packed);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(20, 4); entry.writeUInt16LE(20, 6); entry.writeUInt16LE(0x0800, 8); entry.writeUInt16LE(8, 10);
    entry.writeUInt16LE(TIME, 12); entry.writeUInt16LE(DATE, 14); entry.writeUInt32LE(crc, 16); entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt32LE(data.length, 24); entry.writeUInt16LE(name.length, 28); entry.writeUInt32LE(offset, 42);
    central.push(entry, name);
    offset += local.length + name.length + packed.length;
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22), n = central.length / 2;
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(n, 8); end.writeUInt16LE(n, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dir, end]);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const dir = path.join(DESIGN, 'data/repos');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const R = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), bytes = zipOf(R.root);
    fs.writeFileSync(path.join(DESIGN, R.zip), bytes);
    console.log(`✓ ${R.zip}: ${filesOf(R.root).length} files, ${bytes.length} bytes`);
  }
}
