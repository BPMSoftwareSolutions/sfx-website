// Flight frontier-derive-producer-20261116, planning: its mission (flight-mission.v2), the flight's own data: the
// whole-run composition corrected to derive and promote what produced the run's outcome (the owner, 2026-11-16: "I agree
// with the forward fix"), landed with the landing checks of F1b (flight-work/frontier-compose-orchestration-f1b-20261116).
// Every step is one landing check of work/land/land.mjs at its pinned digest (the CI's own checks, then the push, the CI
// run and the deployed build); the CI and deploy checks take the pushed commit from the push step (bind). The flight
// foundation composes it (scripts/flight/compose.mjs); this script only writes the mission.
//   node mission.mjs <pinned change commit> <base commit (origin/main when pinned)>
import crypto from 'node:crypto';
import fs from 'node:fs';

const [commit, base] = process.argv.slice(2);
if (!/^[0-9a-f]{40}$/.test(commit ?? '') || !/^[0-9a-f]{40}$/.test(base ?? '')) { console.error('usage: node mission.mjs <commit> <base>'); process.exit(64); }
const repo = new URL('../../../../', import.meta.url);
const FLIGHT = 'frontier-derive-producer-20261116';
const FLIGHT_DIR = `flight-work/${FLIGHT}/`;
const SCRIPT = `flight-work/${FLIGHT}/work/land/land.mjs`;
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const snapshot = (id, schema) => { const schemaText = JSON.stringify(schema); return { id, revision: '1', digest: `sha256:${sha(schemaText)}`, schemaText }; };

const SHA = { type: 'string', pattern: '^[0-9a-f]{40}$' };
// Other flights' working folders in this checkout, left untracked by their own sessions (the two derive flights' were
// taken out of the repository in cd678fd; the promotion flight's was never committed): no check reads these paths (tests,
// helpers, tsconfig's include, the contract scripts), and the push sends the commit the head check held, so they are
// neither tested nor published. They are not changed, committed or moved here.
const OTHERS = ['flight-work/frontier-derive-inspect-20261116/', 'flight-work/frontier-derive-root-20261116/', 'flight-work/frontier-promote-inquiry-20261116/'];
const input = snapshot('land-check-input.v1', {
  $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', additionalProperties: false, required: ['check'],
  properties: {
    check: { enum: ['head', 'generate', 'typecheck', 'compat', 'tests', 'push', 'ci', 'deploy'] }, commit: SHA, base: SHA, contains: SHA, ref: SHA,
    flightDir: { type: 'string', pattern: '^flight-work/[a-z0-9-]+/$' },
    others: { type: 'array', maxItems: 20, uniqueItems: true, items: { type: 'string', minLength: 1, maxLength: 200, pattern: '^[A-Za-z0-9._/-]+$' } },
  },
});
const output = snapshot('land-check-output.v1', {
  $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', required: ['check', 'ok'],
  properties: { check: { type: 'string', minLength: 1 }, ok: { type: 'boolean' } },
});
const action = { script: SCRIPT, scriptDigest: `sha256:${sha(fs.readFileSync(new URL(SCRIPT, repo)))}`, cwd: 'C:/lab/repos/sfx-website', input, output };
const step = (stepId, purpose, dependsOn, check, establishes, bind) => ({
  stepId, purpose, dependsOn, executor: 'frontier', action, input: check, ...(bind ? { bind } : {}),
  acceptance: { path: '$.ok', equals: true }, establishes: [establishes],
});
const fromPush = [{ fromStep: 'push', path: '$.remote', target: 'commit', valueType: 'string' }];
const fromHead = [{ fromStep: 'head', path: '$.head', target: 'ref', valueType: 'string' }];

const mission = {
  contractId: 'flight-mission.v2',
  class: 'general',
  principalId: '565de6d4-ebcd-408b-9359-04d21dc62183',
  agentId: FLIGHT,
  promiseId: 'derive-producer-20261116',
  workClass: 'owner-authorized-build-and-invoke',
  objective: 'Land the whole-run composition fix with its screens: a whole-run derivation keeps the run and reads, derives and promotes the declaration of what produced the run\'s outcome (the root\'s call that reached the capability the run\'s output names), never its root\'s router; the composer and the review say what stands before the promotion and offer it; held to the CI checks and deployed.',
  obligations: [
    { obligationId: 'change-pinned', statement: `The pinned change ${commit} is what lands; every commit after it is this flight's own working files, and nothing uncommitted is foreign but other flights' working folders at the named paths.` },
    { obligationId: 'generated-current', statement: 'Every generated file matches its contracts.' },
    { obligationId: 'types-hold', statement: 'The project type-checks.' },
    { obligationId: 'contracts-versioned', statement: 'Every changed contract carries its new version against the base.' },
    { obligationId: 'tests-pass', statement: 'Every test passes, the observed suites through rendered pages included.' },
    { obligationId: 'pushed', statement: 'main on the origin is the commit the head check held, which contains the pinned change.' },
    { obligationId: 'ci-green', statement: 'The CI/CD run of the landed commit concludes success.' },
    { obligationId: 'deployed', statement: 'Production names the landed commit\'s build.' },
  ],
  steps: [
    step('head', 'Hold the working tree to the pinned change.', [], { check: 'head', commit, flightDir: FLIGHT_DIR, others: OTHERS }, 'change-pinned'),
    step('generate', 'Generated files match the contracts.', ['head'], { check: 'generate' }, 'generated-current'),
    step('typecheck', 'The project type-checks.', ['generate'], { check: 'typecheck' }, 'types-hold'),
    step('compat', 'Every changed contract is versioned against the base.', ['typecheck'], { check: 'compat', base }, 'contracts-versioned'),
    step('tests', 'Every test passes.', ['compat'], { check: 'tests' }, 'tests-pass'),
    step('push', 'Push the commit the head check held to main.', ['head', 'tests'], { check: 'push', contains: commit }, 'pushed', fromHead),
    step('ci', 'Watch the pushed commit\'s CI/CD run to its end.', ['push'], { check: 'ci' }, 'ci-green', fromPush),
    step('deploy', 'Production names the pushed build.', ['push', 'ci'], { check: 'deploy' }, 'deployed', fromPush),
  ],
  outputs: [
    { name: 'landed-commit', fromStep: 'push', path: '$.remote', consumers: ['the owner, deriving and promoting a whole run on production'] },
  ],
  constraints: [
    'No estate change and no estate call but the flight\'s own recording.',
    'Push only through this plan\'s approval; every page it lands is listed in the landing.',
    'Other flights\' working folders in this checkout (the named paths) are left as they are: no check reads them, and they are not changed, committed or pushed.',
  ],
};
fs.writeFileSync(new URL('mission.json', import.meta.url), `${JSON.stringify(mission, null, 2)}\n`);
console.log(JSON.stringify({ mission: `${FLIGHT_DIR}work/plan/mission.json`, scriptDigest: action.scriptDigest, commit, base }));
