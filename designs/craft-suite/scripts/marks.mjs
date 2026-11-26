// @ts-check
/**
 * Fetches each Craft app's own icon at the release the suite pins (data/suite.json) and records it in data/marks.json (contracts/marks.draft.schema.json).
 * An icon is kept once under its SHA-256 (data/marks/<sha256>.png) only when its licence lets us: its icon folder's LICENSE.txt grants MIT and
 * Apache-2.0, or the folder has none and the repository's LICENSE-MIT and LICENSE-APACHE cover it. Otherwise it is withheld, with the reason in the
 * licence's own words (the Craft Anything raven is an ArtCraft trademark, licensed only for Craft Anything itself). The app colour and subject come
 * from the icon's README where it names them. A PNG no mark names any more is removed. --check fetches each kept icon again and compares, writing nothing.
 *
 *   node designs/craft-suite/scripts/marks.mjs [--size 128]     fetch every app's icon (64, 128 or 256 px)
 *   node designs/craft-suite/scripts/marks.mjs --check          fetch each kept icon again and compare, writing nothing
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN, loadSuite } from './suite.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const at = args.indexOf('--size'), size = at >= 0 ? Number(args[at + 1]) : 128;
const suite = loadSuite();
const file = path.join(DESIGN, 'data/marks.json'), dir = path.join(DESIGN, 'data/marks');
const kept = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { marks: {} };
const raw = (/** @type {string} */ repo, /** @type {string} */ tag, /** @type {string} */ p) => `https://raw.githubusercontent.com/${repo}/${tag}/${p}`;

/** @param {string} url */
async function get(url) {
  const res = await fetch(url);
  return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
}
/** @param {string} url */
const text = async (url) => (await get(url))?.toString('utf8') ?? null;
const both = (/** @type {string} */ t) => /Apache License,? Version 2\.0/i.test(t) && /\bMIT\b/.test(t);

const marks = /** @type {Record<string, any>} */ ({});
let differ = 0;
for (const [app, a] of Object.entries(suite.apps)) {
  const tag = `v${a.version}`, folder = 'assets/app-icon';
  const source = raw(a.repo, tag, `${folder}/hicolor/${size}x${size}/apps/ai.storyteller.${app}.png`);
  if (check) {
    const was = kept.marks?.[app];
    if (!was?.sha256) { console.log(`${app}: ${was?.withheld ? 'withheld' : 'not kept'}`); continue; }
    const png = await get(source), sha256 = png && createHash('sha256').update(png).digest('hex');
    if (sha256 !== was.sha256) differ += 1;
    console.log(`${app}: ${sha256 === was.sha256 ? 'same' : `differs (${was.sha256} → ${sha256 ?? 'gone'})`}`);
    continue;
  }
  const own = await text(raw(a.repo, tag, `${folder}/LICENSE.txt`));
  const readme = (await text(raw(a.repo, tag, `${folder}/README.md`))) ?? '';
  const rows = [...readme.matchAll(/^\|\s*([^|]+?)\s*\|\s*`(#[0-9a-fA-F]{6})`\s*\|\s*([^|]*?)\s*\|/gm)];
  const field = rows.find(([, name, , use]) => /app colou?r/i.test(`${name} ${use}`)) ?? rows.find(([, , , use]) => /full-bleed field/i.test(use));
  const colour = field?.[2].toLowerCase();
  const about = (/^\*\*Creature:\*\*\s*([^\n]+)/m.exec(readme)?.[1] ?? /^An? \*\*([^*]+)\*\*/m.exec(readme)?.[1])?.split(/\.(?:\s|$)/)[0].slice(0, 300);
  const extra = { ...(colour ? { colour } : {}), ...(about ? { about } : {}) };
  let license;
  if (own !== null) {
    if (!both(own)) {
      const why = /It is NOT covered.*?\.(?=\s|$)/.exec(own.replace(/\s+/g, ' '))?.[0] ?? 'its icon licence does not grant MIT or Apache-2.0';
      marks[app] = { source, license: `${folder}/LICENSE.txt`, withheld: why.slice(0, 300), ...extra };
      console.log(`${app}: withheld · ${why}`);
      continue;
    }
    license = 'MIT OR Apache-2.0 (its icon licence)';
  } else {
    const mit = await text(raw(a.repo, tag, 'LICENSE-MIT')), apache = await text(raw(a.repo, tag, 'LICENSE-APACHE'));
    if (!mit || !apache) { marks[app] = { source, license: 'none found', withheld: 'no icon licence, and the repository has no LICENSE-MIT and LICENSE-APACHE at this tag', ...extra }; console.log(`${app}: withheld · no licence`); continue; }
    license = "MIT OR Apache-2.0 (the repository's; the icon folder has no licence of its own)";
  }
  const png = await get(source);
  if (!png) { console.error(`${app}: no icon at ${source}`); differ += 1; continue; }
  const sha256 = createHash('sha256').update(png).digest('hex');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${sha256}.png`), png);
  marks[app] = { source, license, sha256, ...extra };
  console.log(`${app}: ${sha256.slice(0, 12)} ${png.length} bytes${colour ? ` ${colour}` : ''}${about ? ` · ${about}` : ''}`);
}
if (check) process.exit(differ ? 1 : 0);
fs.writeFileSync(file, `${JSON.stringify({ $schema: '../contracts/marks.draft.schema.json', size, marks }, null, 2)}\n`);
const named = new Set(Object.values(marks).filter((m) => m.sha256).map((m) => `${m.sha256}.png`));
for (const f of fs.readdirSync(dir)) if (!named.has(f)) fs.rmSync(path.join(dir, f));
if (differ) process.exit(1);
