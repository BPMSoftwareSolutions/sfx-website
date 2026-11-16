// Flight frontier-compose-orchestration-f1-20261115, discovery between revisions 1 and 2 (2026-11-16): revision 1's
// tests check stopped with one failure the check's output tail did not reach. This is that check's own invocation
// (land.mjs 'tests': the registered files, the CI's heap, spawned from Node), keeping the full stdout and stderr.
// As run from the session scratchpad, the count below lost a backslash (`\d` in a template literal is `d`) and printed
// nulls; the saved output's own summary was read instead. Fixed here.
//   node tests-like-land.mjs <output prefix>     writes <prefix>.stdout and <prefix>.stderr; prints one JSON summary
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const out = process.argv[2];
process.chdir('C:/lab/repos/sfx-website');
const files = fs.readdirSync('test', { withFileTypes: true }).filter((d) => d.isDirectory())
  .flatMap((d) => fs.readdirSync(path.join('test', d.name)).filter((f) => f.endsWith('.test.js')).map((f) => path.join('test', d.name, f)).sort());
const started = Date.now();
const r = spawnSync(process.execPath, ['--test', ...files], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, env: { ...process.env, NODE_OPTIONS: '--max-old-space-size=4096' } });
fs.writeFileSync(`${out}.stdout`, r.stdout ?? '');
fs.writeFileSync(`${out}.stderr`, r.stderr ?? '');
const count = (k) => Number(new RegExp(`^# ${k} (\\d+)`, 'm').exec(r.stdout)?.[1] ?? NaN);
console.log(JSON.stringify({ status: r.status, seconds: Math.round((Date.now() - started) / 1000), tests: count('tests'), pass: count('pass'), fail: count('fail') }));
