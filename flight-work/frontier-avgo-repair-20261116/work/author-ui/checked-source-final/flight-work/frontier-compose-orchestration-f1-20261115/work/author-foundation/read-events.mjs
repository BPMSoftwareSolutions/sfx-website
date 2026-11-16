// Flight frontier-compose-orchestration-f1-20261115, authoring the foundation: one read-only call through the installed
// sfx-api client (the promotion flight's estate.mjs eventsOf: `run <runId> --events`, a read, nothing admitted). Writes the
// run's retained events (sfx-api-run-evidence.v1 envelope) beside this script as the working input the fixture is
// abridged from.   node read-events.mjs <runId>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { eventsOf } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const runId = process.argv[2];
if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(runId ?? '')) throw new Error('a run id');
const answer = await eventsOf(runId);
if (!answer) { console.error('no answer'); process.exit(1); }
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), `events-${runId.slice(0, 8)}.json`);
fs.writeFileSync(out, JSON.stringify(answer));
console.log(JSON.stringify({ out, keys: Object.keys(answer), events: Array.isArray(answer.events) ? answer.events.length : null }));
