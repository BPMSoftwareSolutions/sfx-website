#!/usr/bin/env node
// @ts-check
/**
 * Plan one revision of the environment profile (infra/gcp-integration/revision-*) through the estate capability
 * plan-gcp-infrastructure, as the owner, with the installed SideFX CLI (`sfx login` first). Nothing is applied: the
 * outcome's saved-plan digest is what the owner approves, and `build.mjs apply <outFile> <out dir> --run <run id>`
 * prepares the apply flight for exactly that saved plan.
 *
 *   node scripts/gcp-integration/capabilities/plan-revision.mjs <revisionDir> <outFile> [--workspace <name>]
 *
 * The request: the revision's .tf files, sorted by name, line ends made LF, joined by "\n" (the configuration the
 * records cite by its SHA-256); the infrastructure key's vault reference and the workspace, both from
 * infra/gcp-integration/environment.json (the workspace unless --workspace names another: the estate keeps each
 * workspace's provider lock file, infra/gcp-integration/README.md). The configuration must state the environment that
 * file states, its gcs backend's bucket and prefix and the defaults of its project and region variables, or nothing is
 * sent.
 *
 * Contracts (../contracts.mjs): infra/gcp-integration/environment.json against gcp-integration/environment, the output
 * bound from scripts/gcp-integration/limits.json (gcp-integration/limits), and the request
 * against the estate's own gcp-infrastructure-plan-request.v1 (contracts/external/sfx-estate/) before it is sent: a
 * configuration with a line that sets credentials or access_token is refused here, because the estate's admission does
 * not refuse it (docs/gcp-integration/records/2026-11-12-opentofu-guard-finding.md). The answer is used, and written to
 * outFile, only when it satisfies infrastructure-plan.v1.
 *
 * Prints the run id, the status, the saved-plan digest and each resource's actions. Exit code: 0 PLANNED, 2 PLAN_FAILED
 * (the outcome is written, for its diagnostics), 1 when nothing usable came back or nothing was sent (usage, a refused
 * request, the CLI, an answer that violates its contract).
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contractId, violations } from '../contracts.mjs';
import { environmentDifferences, readEnvironment, readLimits } from '../config.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const PLAN_REQUEST = 'sfx-estate/gcp-infrastructure-plan-request';
const PLAN_OUTCOME = 'sfx-estate/infrastructure-plan';
const RUN = /Run ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/;

/** @param {string} m @returns {never} */
const usage = (m) => {
  console.error(`${m}\nusage: node scripts/gcp-integration/capabilities/plan-revision.mjs <revisionDir> <outFile> [--workspace <name>]`);
  process.exit(1);
};
const args = process.argv.slice(2);
/** @type {string[]} */
const positional = [];
const environment = readEnvironment('nothing is sent');
const limits = readLimits('nothing is sent');
let workspace = environment.workspace;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--workspace') workspace = args[++i] ?? usage('--workspace needs a name');
  else if (args[i].startsWith('--')) usage(`unknown option ${args[i]}`);
  else positional.push(args[i]);
}
if (positional.length !== 2) usage('name the revision directory and the file the outcome goes to');
const [revisionDir, outFile] = positional.map((p) => path.resolve(p));

// ------------------------------------------------------------------ the request, checked before it is sent
if (!fs.existsSync(revisionDir) || !fs.statSync(revisionDir).isDirectory()) usage(`${revisionDir} is not a directory`);
const files = fs.readdirSync(revisionDir).filter((f) => f.endsWith('.tf')).sort();
if (!files.length) usage(`${revisionDir} holds no .tf file`);
const configuration = files.map((f) => fs.readFileSync(path.join(revisionDir, f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
const request = { workspace, configuration, credentialReference: environment.credentialReference };
/** A path as the repository names it, when it is in the repository. @param {string} p */
const shown = (p) => {
  const r = path.relative(ROOT, p);
  return r && !r.startsWith('..') && !path.isAbsolute(r) ? r.split(path.sep).join('/') : p;
};
console.log(`configuration: ${shown(revisionDir)}/{${files.join(',')}}, ${configuration.length} characters, SHA-256 ${crypto.createHash('sha256').update(configuration, 'utf8').digest('hex')}`);
console.log(`workspace ${workspace}, credential reference ${request.credentialReference}`);

// The configuration states the environment environment.json states, or nothing is sent: the backend its state lives in,
// and the project and region every resource is made in.
{
  const differs = environmentDifferences(configuration, environment);
  if (differs.length) {
    console.error(`The configuration does not state the environment infra/gcp-integration/environment.json states, so nothing is sent:\n  ${differs.join('\n  ')}`);
    process.exit(1);
  }
}
const refused = violations(PLAN_REQUEST, request);
if (refused.length) {
  const guard = refused.some((v) => v.startsWith('/configuration must NOT be valid'));
  console.error(`The plan request violates ${contractId(PLAN_REQUEST)}, so nothing is sent:\n  ${refused.join('\n  ')}${guard ? "\n  (a line of the configuration sets credentials or access_token: the estate's admission would not refuse it, so this repository does)" : ''}`);
  process.exit(1);
}

// ------------------------------------------------------------------ the run, as the owner, through the installed CLI
/** Run a command line through the shell (Windows .cmd launchers), stdin optional. @param {string} line @param {string} [input] */
const sh = (line, input) =>
  os.platform() === 'win32'
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${line}"`], { input, encoding: 'utf8', windowsVerbatimArguments: true, maxBuffer: limits.processOutputBytes })
    : spawnSync('sh', ['-c', line], { input, encoding: 'utf8', maxBuffer: limits.processOutputBytes });
console.log('planning (nothing is applied) ...');
const r = sh('sfx-api capability observe plan-gcp-infrastructure --input=- --input-type json --json', JSON.stringify(request));
const runId = RUN.exec(r.stderr ?? '')?.[1] ?? null;
let outcome = null;
try {
  outcome = JSON.parse(r.stdout ?? '');
} catch {
  outcome = null;
}
if (outcome === null) {
  console.error(`run ${runId ?? '(none named)'}: no outcome came back (exit ${r.status}):\n${`${r.stderr ?? ''}`.trim().split('\n').slice(-5).join('\n')}`);
  process.exit(1);
}
const broken = violations(PLAN_OUTCOME, outcome);
if (broken.length) {
  console.error(`run ${runId ?? '(none named)'}: the answer violates ${contractId(PLAN_OUTCOME)}, so it is not used or written:\n  ${broken.join('\n  ')}`);
  process.exit(1);
}

// ------------------------------------------------------------------ the outcome, for build.mjs apply
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, r.stdout.endsWith('\n') ? r.stdout : `${r.stdout}\n`);
/** @type {any} */
const plan = outcome;
const changes = (plan.plan?.resource_changes ?? []).map((/** @type {any} */ c) => `${c.change?.actions?.join('+') ?? '?'} ${c.address}`);
const counts = changes.reduce((/** @type {Record<string, number>} */ m, /** @type {string} */ c) => {
  const a = c.split(' ')[0];
  m[a] = (m[a] ?? 0) + 1;
  return m;
}, {});
console.log(`run ${runId ?? '(none named)'}: ${plan.status}, workspace ${plan.workspace}, saved plan ${plan.planDigest}`);
for (const c of changes) console.log(`  ${c}`);
console.log(`  ${JSON.stringify(counts)}`);
console.log(`outcome: ${shown(outFile)}`);
if (plan.status === 'PLANNED') console.log(`next, after the owner approves this digest: node scripts/gcp-integration/capabilities/build.mjs apply "${outFile}" <out dir>${runId ? ` --run ${runId}` : ''} --tag <tag>`);
process.exit(plan.status === 'PLANNED' ? 0 : 2);
