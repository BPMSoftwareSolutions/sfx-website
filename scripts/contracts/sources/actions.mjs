// @ts-check
/**
 * Contract source for the generated enum workbench-action-ids (docs/gcp-integration-plan.md 6.8, A1): every declared
 * action the workbench policy's contract permits (contracts/policy/workbench.schema.json actions, each member const), the
 * precedent of env.mjs (the env contract's own properties). Read from the contract, not from the shipped
 * src/policy/workbench.json: the shipped file declares which actions are offered now (none yet), while an action turn a
 * person proposed under any policy this contract permits stays readable (X10), and an observation run's policy may declare one (the
 * U8 precedent). Nothing here asserts anything; it throws when the contract no longer has the member it reads.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const policy = JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts/policy/workbench.schema.json'), 'utf8'));
const actions = policy.properties?.actions?.properties;
if (!actions || typeof actions !== 'object') throw new Error('contracts/policy/workbench.schema.json has no actions.properties');

/** The action ids the policy contract permits, in file order. */
export const actionIds = Object.keys(actions);
