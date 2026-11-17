// Build step 7d: the crawl holds a kept check's answer where it is retained (the check's run, in the fake) instead of in
// the composition: the fake gains holdOutput, the compose crawl a checkAnswer helper that states the answer the stored
// example's verdicts came from, and the edits and simulate tracks hold it before drawing findings, with one page each
// where the run's answer couldn't be read. The example's check names a synthetic check run.
//   node flight-work/frontier-composition-correction-20261116/work/build/18-check-tests.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };
const CHECK_RUN = 'cec00000-0000-4000-8000-0000000000c1';

edit('contracts/workbench/composition.schema.json', (s) => s.replace('"runId": "94573e62-be18-41c2-e323-8a39bb79d7a6"', () => `"runId": "${CHECK_RUN}"`));

edit('test/helpers/sfx-api-fake.js', (s) => once(s, `    /** Runs held for a principal (holdRun), by id. */
    held,`, `    /**
     * Hold only a finished run's output for a principal, as answered (a kept check's run, whose answer the composer reads
     * its findings from: src/server/workbench/compose-check.js); null releases it. Its other reads are not held.
     * @param {string} principalId @param {string} runId @param {Record<string, unknown> | null} output
     */
    holdOutput(principalId, runId, output) {
      if (output === null) held.delete(runId);
      else held.set(runId, /** @type {any} */ ({ principalId, runId, run: null, output: { status: 'READ', runId, output: structuredClone(output) }, retained: null, kinds: [] }));
    },
    /** Runs held for a principal (holdRun), by id. */
    held,`));

edit('test/helpers/workbench-compose.js', (s) => `${s.trimEnd()}

/**
 * The answer a kept check's verdicts came from, as its run answers it (the estate's check: each binding's holds and
 * findings, admissible, and what it said about the whole): the composer reads its findings there, never from the
 * composition (src/server/workbench/compose-check.js). The findings stand in for the estate's, by binding.
 * @param {any} check a kept check (compose-defs check) @param {{whole?: Record<string, unknown>[]}} [o]
 */
export function checkAnswer(check, o = {}) {
  return {
    candidateDigest: check.answer.candidateDigest,
    admissible: check.answer.admissible,
    bindings: check.answer.bindings.map((/** @type {any} */ b) => ({ id: b.id, holds: b.holds, findings: [{ contractId: 'candidate-binding-finding.v1', binding: b.id, code: b.holds ? 'CONTRACT_ACCEPTED' : 'CONTRACT_REFUSED', about: 'CONTRACT' }] })),
    findings: o.whole ?? [{ contractId: 'candidate-finding.v1', code: 'INPUTS_EXPOSED', subjects: ['c1 ticker-request.v1', 'c4 ticker-request.v1'] }],
  };
}
`);

edit('test/helpers/workbench-compose-edits.js', (s) => {
  s = once(s, `  await seed(checked);
  const there = paths.composition(CHECKED);`, `  await seed(checked);
  const there = paths.composition(CHECKED);
  // Its findings are read from the check's run, where they are retained (src/server/workbench/compose-check.js); first
  // that run's answer couldn't be read, then it is held.
  await expect(b, "checked: the candidate's findings, the check's run not read", paths.withQuery(there, { inspect: 'findings' }), 200);
  await expect(b, "checked: a binding's finding, the check's run not read", paths.withQuery(there, { binding: 'b1' }), 200);
  owner.fake.holdOutput(mine, checked.check.runId, checkAnswer(checked.check));`);
  return s;
});

edit('test/helpers/workbench-compose-simulate.js', (s) => {
  s = once(s, `  const findingContract = example.check.answer.bindings[0].findings[0].contractId;
  assert.ok(example.check.answer.findings.every((/** @type {any} */ f) => f.contractId !== findingContract), "the example's finding about the whole is another contract's");`, `  // The check's findings are read from its run, where they are retained (src/server/workbench/compose-check.js).
  const answered = checkAnswer(held.check);
  await expect(b, "review: checked, the check's run not read", paths.composeReview(held.compositionId), 200);
  owner.fake.holdOutput(principal, held.check.runId, answered);
  const findingContract = answered.bindings[0].findings[0].contractId;
  assert.ok(answered.findings.every((/** @type {any} */ f) => f.contractId !== findingContract), "the answer's finding about the whole is another contract's");`);
  s = once(s, `  const quiet = checked((d) => void (d.check.answer.findings = []));
  await seed(quiet);`, `  const quiet = checked(() => {});
  await seed(quiet);
  owner.fake.holdOutput(principal, quiet.check.runId, checkAnswer(quiet.check, { whole: [] }));`);
  return s;
});
