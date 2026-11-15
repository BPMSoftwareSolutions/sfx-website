// Flight frontier-compose-draft-20261115, step grant-store-access: the executor's data role on the live consumer content
// store, assigned through the installed Azure CLI (an existing assignment is answered as it stands).
//   node grant-store-access.mjs '{"assignee":"…","role":"…","scope":"…"}'   (the foundation's Frontier invocation)
// Prints one JSON document: {assignment: <id>, role: <role definition name>, scope: <scope>}.
import { execFileSync } from 'node:child_process';

const input = JSON.parse(process.argv[2]);
const assigned = JSON.parse(execFileSync('az', ['role', 'assignment', 'create', '--assignee', input.assignee, '--role', input.role, '--scope', input.scope, '-o', 'json'], { encoding: 'utf8', shell: process.platform === 'win32' }));
console.log(JSON.stringify({ assignment: assigned.id, role: input.role, scope: assigned.scope }));
