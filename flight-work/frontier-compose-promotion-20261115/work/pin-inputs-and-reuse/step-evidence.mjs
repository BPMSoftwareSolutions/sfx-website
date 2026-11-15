// A step's local-work account for flight frontier-compose-promotion-20261115: the step's events and output (a JSON
// file written for the step) retained through local-evidence.mjs, with every run of this principal admitted in the
// step's window attached to the recording (the attach runs themselves excepted).
//   node step-evidence.mjs <account.json>   account = {stepId, title, since, until?, events: [...], output: {...}}
import fs from 'node:fs';
import { observe } from './estate.mjs';
import { FLIGHT, retainLocalWork } from './local-evidence.mjs';

const account = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const listed = await observe('list-principal-runs', { principalId: FLIGHT.principalId, limit: 500 });
const until = account.until ?? new Date().toISOString();
const runs = listed.output.runs
  .filter((r) => r.admittedAt >= account.since && r.admittedAt <= until && r.capabilityId !== 'attach-run-to-recording' && r.sessionId === FLIGHT.sessionId)
  // Runs another client made in the same session during the window are named in the account and not attached.
  .filter((r) => !(account.notThisExecutor ?? []).includes(r.runId))
  .map((r) => r.runId);
const r = await retainLocalWork({ ...(account.flight ? { flight: account.flight } : {}), stepId: account.stepId, title: account.title, events: account.events, output: { ...account.output, attachedRunCount: runs.length, window: { since: account.since, until } }, attachRuns: [...runs, listed.runId], startedAt: account.since, endedAt: until });
console.log(JSON.stringify({ ...r, windowRuns: runs.length }));
