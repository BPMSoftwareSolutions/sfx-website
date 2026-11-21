// @ts-check
// Usage: node designs/learning-studio-scene-builder/ask.mjs <example-id> [description]
//
// Asks System One, through the estate's ask-system-one capability, the typed questions scene.mjs composes for a description: which pattern it
// is, and for each role which of the description's phrases names it and which kind of object it is. It goes through the installed sfx-api
// command with the session `sfx login` keeps: no password is asked for and the session is never shown. It records the answers in
// data/answers/<example-id>.json: the description, the run's id, the digests of the request and of the outcome as it came back, and each
// answer's choice with its five most likely options (the full answers stay retained with the run). One estate run per call. Without a
// description it asks the recorded one again, as after a change to the roles or the patterns, which build.mjs refuses until it is asked again.
// Then run build.mjs. The description is read as typed, its line breaks as one each.
import fs from 'node:fs';
import { observe } from './estate-cli.mjs';
import { assemble, digestOf, request, vocabulary } from './scene.mjs';

const here = (/** @type {string} */ name) => new URL(name, import.meta.url);
const [id, given] = process.argv.slice(2);
if (!id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
  console.error('Usage: node designs/learning-studio-scene-builder/ask.mjs <example-id> [description]');
  process.exit(2);
}
const file = here(`data/answers/${id}.json`);
const description = (given ?? (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).description : '')).replace(/\r\n?/g, '\n').trim();
if (!description) {
  console.error(`No description: give one, or record ${id} first.`);
  process.exit(2);
}
const vocab = vocabulary();
const input = request(description, vocab);
const { capability, namespace } = vocab.roles;

const { code, run, outcome, err, seconds } = await observe(capability, namespace, input);
if (code !== 0 || !run || outcome?.status !== 'ANSWERED') {
  console.error(`System One did not answer (exit ${code}${run ? `, run ${run}` : ''}${outcome?.status ? `, ${outcome.status}` : ''}).`);
  console.error((outcome?.detail ? JSON.stringify(outcome.detail) : err).slice(0, 1500));
  process.exit(1);
}

/** @param {any} answer */
const kept = ({ type, choice, confidence, probabilities }) => ({
  type, choice, ...(confidence !== undefined ? { confidence } : {}),
  probabilities: Object.fromEntries(Object.entries(/** @type {Record<string, number>} */ (probabilities ?? { [choice]: 1 })).sort((a, b) => b[1] - a[1]).slice(0, 5)),
});
const record = {
  $schema: '../../contracts/answers.schema.json',
  id,
  description,
  requestDigest: digestOf(input),
  run,
  outcomeDigest: digestOf(outcome),
  status: outcome.status,
  model: outcome.model,
  usage: outcome.usage,
  answers: Object.fromEntries(Object.entries(outcome.answers).map(([question, answer]) => [question, kept(answer)])),
};
fs.mkdirSync(here('data/answers/'), { recursive: true });
fs.writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);

const { why } = assemble(record, vocab);
console.log(`${id}: run ${run}, ${outcome.model}, ${seconds}s, ${outcome.usage?.input_tokens ?? '?'} tokens in, ${outcome.usage?.output_tokens ?? '?'} out`);
console.log(`  pattern ${why.pattern} (${(why.probability ?? 0).toFixed(2)})`);
for (const [role, w] of Object.entries(why.roles)) {
  console.log(`  ${role.padEnd(9)} ${JSON.stringify(w.words).padEnd(26)} ${w.from === 'description' ? `from the description (${(w.probability ?? 0).toFixed(2)})` : w.refit ? 'the default (its phrase did not fit)' : 'the default (not named)'}; ${w.kind}${w.kindProbability !== undefined ? ` (${w.kindProbability.toFixed(2)})` : ''}`);
}
console.log(`Recorded ${file.pathname.replace(/^\/([A-Za-z]:)/, '$1')}`);
