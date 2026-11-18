// @ts-check
/**
 * The local proof (docs/sdlc.md): the app from this working tree, on this machine, signed in as you against the real
 * estate, before anything is pushed. `node scripts/proof/local.mjs`, then sign in at the address it prints. Ctrl+C stops it.
 *
 *   Real   the SideFX API and the estate database .env.proof names (production's; contracts/env-proof.schema.json).
 *          You sign in with your SideFX identity; the estate database signs you in with your Azure CLI sign-in.
 *   Local  this app's own documents, in .env.proof's DATA_DIR. Azure storage is switched off, so nothing a local build
 *          writes can reach the documents production reads; an estate database SQL login is switched off too, so
 *          authoring signs in as you. An empty setting is an unset one (src/config.js), and .env never fills a set one.
 *   Keys   the session and form keys are made here for each proof, in memory, never written or shown. The app runs
 *          under node --watch with them, so a saved change in src/ or public/ restarts it and you stay signed in.
 *
 * Which setting wins: what is switched off here, then .env.proof, then your shell (PORT, default 3000; LOG_LEVEL, default
 * info; ADMIN_PASSWORD for break-glass), then .env. Starting reads nothing from the estate and admits nothing; the az
 * check is local.
 */
import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDotEnv } from '../../src/lib/dotenv.js';
import { endpoints } from '../../src/policy/endpoints.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const proof = parseDotEnv(fs.readFileSync(path.join(ROOT, '.env.proof'), 'utf8'));
/** Never part of a proof: Azure storage (production's documents), a SQL login, an old session key. */
const OFF = [
  'AZURE_STORAGE_BLOB_ENDPOINT',
  'AZURE_STORAGE_TABLE_ENDPOINT',
  'AZURE_STORAGE_CONNECTION_STRING',
  'ESTATE_DATABASE_USER',
  'ESTATE_DATABASE_PASSWORD',
  'SESSION_KEY_PREVIOUS',
];
const port = process.env.PORT?.trim() || '3000';
/** @type {NodeJS.ProcessEnv} */
const env = {
  ...process.env,
  ...proof,
  ...Object.fromEntries(OFF.map((name) => [name, ''])),
  PORT: port,
  LOG_LEVEL: process.env.LOG_LEVEL?.trim() || 'info',
  SESSION_KEY: crypto.randomBytes(32).toString('base64'),
  FORM_SECRET: crypto.randomBytes(32).toString('hex'),
};
const address = `http://localhost:${port}`;

/** Whether the Azure CLI holds a sign-in: declaring in the estate database needs it. Local; reads nothing remote. */
const azSignedIn = await new Promise((resolve) => {
  execFile('az', ['account', 'show', '--output', 'none'], { shell: process.platform === 'win32', windowsHide: true, timeout: 30_000 }, (err) => resolve(!err));
});

const app = spawn(process.execPath, ['--watch-path=src', '--watch-path=public', 'server.js'], { cwd: ROOT, env, stdio: 'inherit' });
let stopping = false;
app.on('exit', (code, signal) => process.exit(stopping ? 0 : (code ?? (signal ? 1 : 0))));
const stop = () => {
  stopping = true;
  // On Windows the watcher's own child would outlive it, so the whole tree is stopped.
  if (process.platform === 'win32') execFile('taskkill', ['/pid', String(app.pid), '/T', '/F'], { windowsHide: true }, () => {});
  else app.kill('SIGTERM');
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

/** @returns {Promise<boolean>} */
const answers = async () => {
  try {
    return (await fetch(`${address}${endpoints.health}`)).ok;
  } catch {
    return false;
  }
};
let up = false;
for (let i = 0; i < 60 && app.exitCode === null && !(up = await answers()); i++) await new Promise((r) => setTimeout(r, 500));

const lines = up
  ? [
      `The local proof is running. Sign in with your SideFX identity: ${address}${endpoints.adminSignIn}`,
      `  Real: the SideFX API at ${proof.SFX_API_ORIGIN} and the estate database ${proof.ESTATE_DATABASE_NAME} on ${proof.ESTATE_DATABASE_SERVER}, as you.`,
      `  Local: this app's own documents, in ${proof.DATA_DIR}. A run you open by its id is listed from then on.`,
      `  A saved change restarts the app and keeps you signed in. Ctrl+C stops it.`,
      ...(azSignedIn ? [] : [`  The Azure CLI is not signed in: declaring in the estate database will say it is unavailable until you run az login.`]),
    ]
  : [`The app did not answer at ${address}: its log is above. Ctrl+C stops it.`];
process.stdout.write(`\n${lines.join('\n')}\n\n`);
