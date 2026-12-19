// @ts-check
/**
 * Takes what the formal verification design reads from the estate's own repository, once, as text: the declaration of
 * `governed-formal-verification` (the capability document its install statement carries) and the evidence retained of its delivery on
 * 2026-09-28. Each is kept in data/taken/ with where it was read (repository, commit, file) and the file's digest, so the design reads the
 * estate's record and never a copy typed by hand. Run again only to take a newer commit.
 *
 *   node designs/formal-verification/scripts/take.mjs <sfx-embody checkout>
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repo = process.argv[2];
if (!repo) { console.error('usage: node designs/formal-verification/scripts/take.mjs <sfx-embody checkout>'); process.exit(2); }
const take = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/take.json'), 'utf8'));
const commit = execFileSync('git', ['-C', repo, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
const sha = (/** @type {Buffer} */ b) => `sha256:${crypto.createHash('sha256').update(b).digest('hex')}`;
const out = path.join(DESIGN, 'data/taken');
fs.mkdirSync(out, { recursive: true });

for (const t of take.files) {
  const bytes = fs.readFileSync(path.join(repo, t.file));
  const text = bytes.toString('utf8');
  let body;
  if (t.kind === 'declaration') {
    // The document the install statement declares: the N'…' literal after its marker, its quotes undoubled.
    const at = text.indexOf(t.marker);
    if (at < 0) throw new Error(`${t.file}: no ${t.marker}`);
    let i = at + t.marker.length, end = i;
    for (;;) { end = text.indexOf("'", end); if (text[end + 1] === "'") { end += 2; continue; } break; }
    body = { document: JSON.parse(text.slice(i, end).replace(/''/g, "'")) };
  } else body = { evidence: JSON.parse(text) };
  const doc = { $schema: '../../contracts/taken.draft.schema.json', id: t.id, from: { repository: take.repository, commit, file: t.file, digest: sha(bytes) }, taken: take.taken, ...body };
  fs.writeFileSync(path.join(out, `${t.id}.json`), `${JSON.stringify(doc, null, 1)}\n`);
  console.log(`${t.id}: ${t.file} at ${commit} (${bytes.length} bytes)`);
}
