// Flight frontier-compose-draft-20261115, step grant-store-access: the executor's data role on the live consumer content
// store, assigned through the installed Azure CLI (an existing assignment is answered as it stands).
//   node grant-store-access.mjs '{"assignee":"…","role":"…","scope":"…"}'   (the foundation's Frontier invocation)
// Prints one JSON document: {assignment: <id>, role: <role definition name>, scope: <scope>}.
import { execFileSync } from 'node:child_process';

// On Windows az is az.cmd, run through cmd.exe, which receives the arguments joined by spaces and unquoted: each value is
// quoted there, so a role name with spaces stays one argument (revision 2 split "Storage Blob Data Contributor").
const win = process.platform === 'win32';
const value = (/** @type {string} */ v) => (win ? `"${v}"` : v);
const input = JSON.parse(process.argv[2]);
const assigned = JSON.parse(execFileSync('az', ['role', 'assignment', 'create', '--assignee', value(input.assignee), '--role', value(input.role), '--scope', value(input.scope), '-o', 'json'], { encoding: 'utf8', shell: win }));
console.log(JSON.stringify({ assignment: assigned.id, role: input.role, scope: assigned.scope }));
