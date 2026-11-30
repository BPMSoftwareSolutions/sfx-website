#!/usr/bin/env node
// @ts-check
/**
 * A run's retained events, read from the estate's API into a capture file that step-timings.mjs reads
 * (designs/gcp-cluster/README.md). A read: it admits nothing. It needs your signed-in session, handed over on standard
 * input by the repository's own custody path (scripts/proof/cli-session.mjs) and never shown or written:
 *
 *   node scripts/proof/cli-session.mjs | node designs/gcp-cluster/scripts/run-events.mjs <runId> <out.json>
 *
 * The endpoint is the installed CLI's (`sfx-api whoami --json`); the read is the one the CLI makes itself,
 * `GET /v1/runs/<runId>/events?after=<cursor>&limit=500`, page after page. The capture is {runId, readAt, events}.
 * Write it to a throwaway folder, never into the repository: a run's events are read where they are retained.
 *
 * The API host keeps a run's events in its own memory, so an older run, or any run after the host restarts, answers
 * with an error and this says which.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [runId, out] = process.argv.slice(2);
const stop = (/** @type {string} */ m) => {
  console.error(m);
  process.exit(1);
};
if (!runId || !out) stop('usage: node scripts/proof/cli-session.mjs | node designs/gcp-cluster/scripts/run-events.mjs <runId> <out.json>');
if (process.stdin.isTTY) stop('Pipe the session in: node scripts/proof/cli-session.mjs | node designs/gcp-cluster/scripts/run-events.mjs <runId> <out.json>');

let handed = '';
for await (const chunk of process.stdin) handed += chunk;
/** @type {{token?: string}} */
let session = {};
try {
  session = JSON.parse(handed);
} catch {
  stop('no session on standard input: scripts/proof/cli-session.mjs says why on its own line above');
}
if (!session.token) stop('the session handed over carries no token');
const endpoint = JSON.parse(execFileSync('sfx-api', ['whoami', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })).endpoint;
if (!endpoint) stop('the installed CLI names no endpoint: run `sfx-api login`');

/** @type {any[]} */
const events = [];
let cursor = 0;
for (;;) {
  const answer = await fetch(`${endpoint}/v1/runs/${encodeURIComponent(runId)}/events?after=${cursor}&limit=500`, { headers: { authorization: `Bearer ${session.token}`, accept: 'application/json' } });
  const text = await answer.text();
  if (!answer.ok) stop(`the events read answered HTTP ${answer.status} after ${events.length} events: ${text.slice(0, 200).replace(/\s+/g, ' ')}`);
  /** @type {any} */
  let page;
  try {
    page = JSON.parse(text);
  } catch {
    stop(`the events read answered something that is not JSON after ${events.length} events`);
  }
  const got = Array.isArray(page.events) ? page.events : [];
  if (!got.length) break;
  events.push(...got);
  const last = got[got.length - 1].cursor;
  const next = Number.isSafeInteger(page.nextCursor) ? page.nextCursor : last;
  if (!Number.isSafeInteger(next) || next <= cursor) break;
  cursor = next;
  if (page.hasMore === false) break;
}

fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ runId, readAt: new Date().toISOString(), events }));
const cursors = events.map((e) => e.cursor).filter(Number.isSafeInteger);
console.log(`${runId}: ${events.length} events${cursors.length ? `, cursors ${Math.min(...cursors)} to ${Math.max(...cursors)}` : ''}, written to ${out}`);
