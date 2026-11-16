// This flight's pinned documentation materializer and artifact observations. Research is supplied by the
// Frontier executor separately; this script does not claim to perform or verify that research.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
const input = JSON.parse(process.argv[2]);
const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');
const draft = fs.readFileSync(input.draft, 'utf8');
fs.writeFileSync(input.document, draft);
const readme = fs.readFileSync(input.readme, 'utf8');
const link = `[Retirement and private wealth integration workshop strategy](${input.document})`;
if (!readme.includes(link)) {
  fs.writeFileSync(input.readme, readme.replace('## Run locally', `${link}: researched curriculum, staged simulations, cloud labs and flight-based course delivery.\n\n## Run locally`));
}
const published = fs.readFileSync(input.document, 'utf8');
const linked = fs.readFileSync(input.readme, 'utf8').includes(link);
const links = [...published.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]).filter((s) => !/^(?:https?:|mailto:|#)/.test(s));
const relative = links.map((target) => ({ target, exists: fs.existsSync(path.resolve(path.dirname(input.document), decodeURI(target.split('#')[0].replace(/^<|>$/g, '')))) }));
const diff = spawnSync('git', ['diff', '--check', '--', input.document, input.readme], { encoding: 'utf8', windowsHide: true });
const result = {
  ok: published === draft && linked && relative.every((x) => x.exists) && diff.status === 0,
  document: { path: input.document, sha256: sha(published), bytes: Buffer.byteLength(published) },
  readmeLinked: linked,
  relativeLinks: { checked: relative.length, broken: relative.filter((x) => !x.exists) },
  diffCheck: { exitCode: diff.status, output: `${diff.stdout ?? ''}${diff.stderr ?? ''}` },
  scope: 'Document materialization and local artifact observations only; external research is separate executor work.'
};
console.log(JSON.stringify(result));
process.exitCode = result.ok ? 0 : 1;
