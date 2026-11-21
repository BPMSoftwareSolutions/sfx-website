// @ts-check
/**
 * What a Scene Builder composition's requests weigh. It replays the composition's calls through the conveyor from their retained
 * outputs, read by run id from the SideFX API the local proof uses, with the owner's session (reads only: nothing is admitted), and
 * prints the admission body of every request the conveyor builds, in bytes, up to the first call that was not answered. Use it when
 * an admission is lost (uncertain), to see what the request that was lost carried.
 *
 *   node scripts/proof/cli-session.mjs | node scripts/learning/measure-composition.mjs --description-file <file> [--lesson <course>/<module>/<lesson>] <call>...
 *
 *   <call>     the composition's calls in order, as the page lists them: a run id for a call that answered, timeout:<run id> for
 *              one that did not answer in time; the replay measures the call after the last one given
 *   --lesson   the lesson the composition was made for, when it is not the one the world questions declare today
 */
import fs from 'node:fs';
import { canonicalDigest } from '../../src/lib/authoring.js';
import { createLogger } from '../../src/lib/logger.js';
import { resolvePointer } from '../../src/lib/projection.js';
import { learningCatalog, learningModules } from '../../src/content/workbench.js';
import { sceneBuilderPolicy } from '../../src/policy/learning-scene-builder.js';
import { worldQuestions } from '../../src/policy/learning-scene-conveyor.js';
import { worldBinding, worldVocabulary } from '../../src/policy/learning-world-kit.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { createSfxApiClient } from '../../src/sfx-api/client.js';
import { createRuns } from '../../src/sfx-api/runs.js';
import { composeScene } from '../../src/server/workbench/learning-scene-conveyor.js';
import { landWorld } from '../../src/server/workbench/learning-world-episode.js';
import { normalizeObjective } from '../../src/server/workbench/service.js';
import { proofEnv } from '../proof/env.mjs';

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const descriptionFile = option('--description-file');
const lesson = option('--lesson');
if (!descriptionFile || !args.length || process.stdin.isTTY) {
  console.error('Usage: node scripts/proof/cli-session.mjs | node scripts/learning/measure-composition.mjs --description-file <file> [--lesson c/m/l] <call>...');
  process.exit(2);
}
let raw = '';
for await (const chunk of process.stdin) raw += chunk;
const { token } = JSON.parse(raw);
const calls = args.map((a) => a.startsWith('timeout:') ? { timeout: true, runId: a.slice('timeout:'.length) } : { timeout: false, runId: a });

const client = createSfxApiClient({ origin: String(proofEnv().SFX_API_ORIGIN), policy: sfxApiPolicy, logger: createLogger({ level: 'error' }) });
const runs = createRuns({ client, policy: workbenchPolicy });
const [course, module, lessonId] = lesson ? lesson.split('/') : [];
const binding = lesson ? { course, module, lesson: lessonId } : worldBinding;
const vocab = { ...worldVocabulary(binding, { modules: learningModules, catalog: learningCatalog }), questions: worldQuestions };
const description = normalizeObjective(fs.readFileSync(descriptionFile, 'utf8'));

let n = 0;
class Measured extends Error {}
try {
  await composeScene({ id: 'c' + '0'.repeat(12), description, worldVocabulary: vocab, landWorld: (record) => landWorld(record, vocab),
    async invoke({ station, capabilityId, namespaceId, payload }) {
      const body = { object: 'capability', operation: 'observe', subject: capabilityId, namespace: namespaceId, input: payload };
      const bytes = Buffer.byteLength(JSON.stringify(body));
      const messages = payload.modelRequest?.interaction.messages ?? [];
      const answers = messages.filter((/** @type {any} */ m) => m.role === 'assistant').length;
      const call = calls[n++];
      console.log(`${String(n).padStart(2)} ${station.padEnd(9)} ${String(bytes).padStart(7)} bytes${messages.length ? `, ${messages.length} messages, ${answers} earlier answers` : ''}${call ? (call.timeout ? ' (did not answer in time)' : '') : '  <- the call after the last one given'}`);
      if (!call) throw new Measured();
      if (call.timeout) return { state: 'timeout', runId: call.runId };
      const output = await runs.readOutput({ runId: call.runId, token });
      if (output.kind !== 'output') throw new Error(`Run ${call.runId} has no output to read (${output.kind}: ${JSON.stringify(/** @type {any} */ (output).cause ?? null)}).`);
      const requestId = resolvePointer(output.output, sceneBuilderPolicy.evidence.requestId);
      return { state: 'output', runId: call.runId, digest: canonicalDigest(output.output), output: output.output, ...(typeof requestId === 'string' ? { requestId } : {}) };
    },
  });
  console.log('The composition landed before the calls given ran out.');
} catch (err) {
  if (!(err instanceof Measured)) throw err;
}
