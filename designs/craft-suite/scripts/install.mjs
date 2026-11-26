// @ts-check
/**
 * Installs the command-line tools of the Craft apps this design pins (data/suite.json), outside the repository. For each app its release's CLI zip
 * and SHA256SUMS.txt are downloaded into <home>/<app>-cli-<version>/; the zip's SHA-256 must be the one the release lists and the one pinned here; it
 * is unpacked with ditto into cli/; the CLI's signature must verify (codesign --strict) under a Developer ID Application authority; and the CLI is run
 * once for its version, which must be the pinned one. An app already unpacked is checked again, not downloaded. Nothing is written in the repository.
 * It ends with each app's CLI, what it says it is, and the environment variable a script finds it through; it exits 1 when any app failed.
 *
 *   node designs/craft-suite/scripts/install.mjs [<app> ...]    install these apps (default every app the suite pins)
 *   node designs/craft-suite/scripts/install.mjs --env          print `export <APP>_CLI=<path>` for each installed app, for a shell to eval
 */
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { loadSuite, appOf } from './suite.mjs';

const run = promisify(execFile);
const args = process.argv.slice(2);
const env = args.includes('--env'), wanted = args.filter((a) => !a.startsWith('--'));
const suite = loadSuite();
const apps = wanted.length ? wanted : Object.keys(suite.apps);
for (const a of apps) appOf(suite, a);

if (env) {
  for (const app of apps) { const a = appOf(suite, app); if (fs.existsSync(a.cli)) console.log(`export ${a.cliEnv}='${a.cli}'`); }
  process.exit(0);
}

/** @param {string} file */
async function sha256(file) {
  const h = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) h.update(chunk);
  return h.digest('hex');
}

/** @param {string} url @param {string} to */
async function download(url, to) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok || !res.body) throw new Error(`${url}: ${res.status} ${res.statusText}`);
  const part = `${to}.part`;
  await pipeline(Readable.fromWeb(/** @type {any} */ (res.body)), fs.createWriteStream(part));
  fs.renameSync(part, to);
}

/** @param {string} app */
async function install(app) {
  const a = appOf(suite, app);
  if (!fs.existsSync(a.cli)) {
    fs.mkdirSync(a.folder, { recursive: true });
    await download(a.url(suite.release.sums), a.sums);
    const listed = fs.readFileSync(a.sums, 'utf8').split('\n').map((l) => l.trim().split(/\s+\*?/)).find(([, f]) => f === a.file)?.[0];
    if (!listed) throw new Error(`${suite.release.sums} of v${a.version} lists no ${a.file}`);
    if (listed !== a.sha256) throw new Error(`the release lists ${a.file} as ${listed}; the suite pins ${a.sha256}`);
    if (!fs.existsSync(a.zip) || (await sha256(a.zip)) !== a.sha256) await download(a.url(a.file), a.zip);
    const got = await sha256(a.zip);
    if (got !== a.sha256) { fs.rmSync(a.zip); throw new Error(`${a.file} came down as ${got}; the suite pins ${a.sha256}`); }
    const into = path.join(a.folder, 'cli');
    fs.rmSync(into, { recursive: true, force: true });
    await run('ditto', ['-x', '-k', a.zip, into]);
    if (!fs.existsSync(a.cli)) throw new Error(`${a.file} holds no ${path.relative(a.folder, a.cli)}`);
  }
  const verify = spawnSync('codesign', ['--verify', '--strict', a.cli], { encoding: 'utf8' });
  if (verify.status !== 0) throw new Error(`its signature does not verify: ${verify.stderr.trim()}`);
  const shown = spawnSync('codesign', ['-dv', '--verbose=4', a.cli], { encoding: 'utf8' });
  const authority = /^Authority=(.*)$/m.exec(shown.stderr)?.[1] ?? '';
  if (!authority.startsWith(suite.release.signer)) throw new Error(`signed by "${authority || 'no one'}"; the suite needs ${suite.release.signer}`);
  const says = execFileSync(a.cli, ['--version'], { encoding: 'utf8' }).trim().split('\n')[0];
  if (!says.includes(a.version)) throw new Error(`the CLI says "${says}"; the suite pins ${a.version}`);
  return { app, says, authority, cli: a.cli, cliEnv: a.cliEnv };
}

// A few at a time: each download is a hundred megabytes or so.
const queue = [...apps], done = /** @type {Awaited<ReturnType<typeof install>>[]} */ ([]), failed = /** @type {string[]} */ ([]);
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let app = queue.shift(); app; app = queue.shift()) {
    try { const r = await install(app); done.push(r); console.log(`${app}: ${r.says}`); }
    catch (e) { failed.push(`${app}: ${/** @type {Error} */ (e).message}`); console.error(`${app}: ${/** @type {Error} */ (e).message}`); }
  }
}));
done.sort((x, y) => apps.indexOf(x.app) - apps.indexOf(y.app));
console.log(`\n${done.length} installed, signed by ${[...new Set(done.map((d) => d.authority))].join(' / ') || 'none'}:`);
for (const d of done) console.log(`  ${d.cliEnv}=${d.cli}`);
if (failed.length) { console.error(`\n${failed.length} failed:\n  ${failed.join('\n  ')}`); process.exit(1); }
