// @ts-check
/**
 * The local proof's settings (docs/sdlc.md), shared by scripts/proof/local.mjs and the walks that start this app the same way
 * (scripts/learning/walk-scene-builder.mjs), so no walk can differ from the proof in what it switches off.
 *
 *   Real   the SideFX API and the estate database .env.proof names (production's; contracts/env-proof.schema.json).
 *   Local  this app's own documents, in .env.proof's DATA_DIR, or in a walk's own folder. Azure storage is switched off, so
 *          nothing a local build writes can reach the documents production reads; an estate database SQL login is switched
 *          off too, so authoring signs in as the person at this machine. An empty setting is an unset one (src/config.js).
 *   Keys   the session and form keys are made for each start, in memory, and never written or shown.
 *
 * Which setting wins: what is switched off here, then .env.proof (a walk's data folder over its DATA_DIR), then the shell (PORT,
 * default 3000, or a walk's own port; LOG_LEVEL, default info; ADMIN_PASSWORD for break-glass), then .env.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDotEnv } from '../../src/lib/dotenv.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
/** .env.proof, as written. */
export const proof = parseDotEnv(fs.readFileSync(path.join(ROOT, '.env.proof'), 'utf8'));
/** Never part of a proof: Azure storage (production's documents), a SQL login, an old session key. */
const OFF = [
  'AZURE_STORAGE_BLOB_ENDPOINT',
  'AZURE_STORAGE_TABLE_ENDPOINT',
  'AZURE_STORAGE_CONNECTION_STRING',
  'ESTATE_DATABASE_USER',
  'ESTATE_DATABASE_PASSWORD',
  'SESSION_KEY_PREVIOUS',
];

/**
 * The environment this app starts with for a proof, with fresh session and form keys.
 * @param {{port?: string, dataDir?: string}} [walk] a walk's own port and data folder
 * @returns {NodeJS.ProcessEnv}
 */
export function proofEnv({ port, dataDir } = {}) {
  return {
    ...process.env,
    ...proof,
    ...Object.fromEntries(OFF.map((name) => [name, ''])),
    ...(dataDir ? { DATA_DIR: dataDir } : {}),
    PORT: port ?? (process.env.PORT?.trim() || '3000'),
    LOG_LEVEL: process.env.LOG_LEVEL?.trim() || 'info',
    SESSION_KEY: crypto.randomBytes(32).toString('base64'),
    FORM_SECRET: crypto.randomBytes(32).toString('hex'),
  };
}
