// @ts-check
/**
 * The owner's SideFX session for a walk that needs their identity (docs/sdlc.md: "it uses the session your `sfx login` keeps on
 * this machine, handed to the walk on stdin and never shown, written or ended"). It opens the installed CLI's user session through
 * scripts/records/cli-session.mjs, the established custody path, and writes {"token", "sessionId", "principalId", "expiresAt"} to
 * its standard output for a pipe only: it refuses to write to a terminal.
 *
 *   node scripts/proof/cli-session.mjs | node --experimental-websocket scripts/learning/walk-scene-builder.mjs [options]
 *
 * The token comes from the CLI; the session's identity and expiry come from the CLI's own record of the selected session
 * (%LOCALAPPDATA%\sfx\user-sessions on Windows, ~/.local/share/sfx/user-sessions on macOS and Linux, or SFX_SESSION_HOME as the CLI
 * reads it: the record for the selected endpoint whose expiry is furthest ahead). Nothing is printed, logged or written, and the
 * session is never ended.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openCliSession } from '../records/cli-session.mjs';

/** @param {string} message */
const stop = (message) => { console.error(message); process.exit(1); };
if (process.stdout.isTTY) stop('Pipe this into a walk: it never writes a session to a terminal.');

const opened = await openCliSession();
if ('why' in opened) stop(opened.why);
const { token, endpoint } = /** @type {{token: string, endpoint: string}} */ (opened);

const dir = process.env.SFX_SESSION_HOME || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share'), 'sfx', 'user-sessions');
const read = (/** @type {string} */ file) => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
const selected = fs.existsSync(path.join(dir, 'selected.json')) ? read('selected.json') : null;
const now = Date.now();
const record = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'selected.json').map(read)
  .filter((r) => r && r.endpoint === (selected?.endpoint ?? endpoint) && Date.parse(r.expiresAt) > now && r.sessionId && r.principalId)
  .sort((a, b) => Date.parse(b.expiresAt) - Date.parse(a.expiresAt))[0];
if (!record) stop('The SideFX CLI holds no live session record for its selected endpoint: run `sfx-api login` again.');

process.stdout.write(JSON.stringify({ token, sessionId: record.sessionId, principalId: record.principalId, expiresAt: record.expiresAt }));
