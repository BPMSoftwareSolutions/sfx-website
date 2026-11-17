// Build step 12: the promotion form is the new capability's id only, as it was. The owner, 2026-11-16: “What UX did you
// change for promotion? Why is it prompting me "What is it for?"?” The field was the agent's addition; the declared
// capability's intent is the composition's own title, which the person already named.
//   node flight-work/frontier-composition-correction-20261116/work/build/32-no-purpose.mjs
import fs from 'node:fs';

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => { fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); console.log('wrote', f); };
const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };

// ------------------------------------------------------------------ the post: the new capability's id, nothing else
{
  const f = 'contracts/workbench/input/compose-promote.schema.json';
  const s = read(f);
  s.required = s.required.filter((k) => k !== 'purpose');
  delete s.properties.purpose;
  s.description = 'Promoting a saved composition into a new declared capability by reference: the candidate’s revision and digest as the form was rendered, and the new capability’s id. The server writes the DSL text from the saved candidate, the composition’s title as the new capability’s intent; nothing is admitted until the proposed turn is approved (W1).';
  s.$comment = 'The post names the target and the candidate it was rendered for, nothing of the candidate itself: the request is built from the stored candidate (workbench/compose/promotion-request) (flight frontier-composition-correction-20261116; docs/composition-lifecycle.md 2.7).';
  s.examples = (s.examples ?? []).map(({ purpose: _p, ...e }) => e);
  write(f, s);
}
edit('src/server/workbench/compose-promotion.js', (s) => {
  s = once(s, `   * @param {any} cand @param {{target: string, purpose: string}} named @param {string} token`, `   * @param {any} cand @param {{target: string, intent: string}} named the new capability's id, and its intent (the
   *   composition's own title) @param {string} token`);
  s = once(s, `intent: named.purpose,`, `intent: named.intent,`);
  s = once(s, `      const written = await sourceOf(cand, { target: input.target, purpose: input.purpose }, token);`, `      // The new capability's intent is the composition's own title: the person named it; nothing more is asked.
      const written = await sourceOf(cand, { target: input.target, intent: doc.title }, token);`);
  return s;
});
edit('src/views/workbench/compose/simulate.js', (s) => once(s, `<label class="wb-field"><span>\${P.purposeLabel}</span><textarea name="purpose" required maxlength="400" rows="3"></textarea></label>`, ''));
{
  const f = 'contracts/content/workbench-compose.schema.json';
  const s = read(f);
  s.properties.promotion.required = s.properties.promotion.required.filter((k) => k !== 'purposeLabel');
  delete s.properties.promotion.properties.purposeLabel;
  const cf = 'src/content/workbench-compose.json';
  const c = read(cf);
  delete c.promotion.purposeLabel;
  s.examples = [c];
  write(f, s);
  write(cf, c);
}

// ------------------------------------------------------------------ the cases and the crawl: no purpose
{
  const f = 'contracts/workbench/composition-promotion-case.schema.json';
  const s = read(f);
  s.required = s.required.filter((k) => k !== 'purpose');
  delete s.properties.purpose;
  s.description = s.description.replace(', with the new capability’s id and purpose', ', with the new capability’s id');
  write(f, s);
  for (const n of fs.readdirSync('test/fixtures/composition-promotion-cases').filter((x) => x.endsWith('.json'))) {
    const cf = `test/fixtures/composition-promotion-cases/${n}`;
    const c = read(cf);
    delete c.purpose;
    write(cf, c);
  }
}
edit('test/helpers/workbench-compose-promotion.js', (s) => {
  s = once(s, ` * the new capability's id and purpose;`, ` * the new capability's id;`);
  s = once(s, `{ set: { target: c.target, purpose: c.purpose } });
    assert.equal(noticeIn(proposed.location), 'act-proposed', L('the promotion is proposed'));`, `{ set: { target: c.target } });
    assert.equal(noticeIn(proposed.location), 'act-proposed', L('the promotion is proposed'));`);
  s = once(s, `const again = await submit(b, L('propose promotion again'), review, at, { intent: 'compose-promote' }, { set: { target: c.target, purpose: c.purpose } });`, `const again = await submit(b, L('propose promotion again'), review, at, { intent: 'compose-promote' }, { set: { target: c.target } });`);
  s = once(s, `      && !review.text.includes('name="purpose"');`, `      && !review.text.includes('name="target"');`);
  s = once(s, `digest: spread.candidate.digest, target: c.target, purpose: c.purpose });`, `digest: spread.candidate.digest, target: c.target });`);
  // The promotion form asks only for the new capability's id; the declared intent is the composition's title.
  s = once(s, `    const sourceDrawn = drawn()?.review?.admission?.source === text && text.length > 0 && review.text.includes(\`uses provider \${c1.capability.capabilityId}\`);`, `    const sourceDrawn = drawn()?.review?.admission?.source === text && text.length > 0 && review.text.includes(\`uses provider \${c1.capability.capabilityId}\`)
      && text.split('\\n').includes(\`intent: \${doc.title}\`);`);
  return s;
});
edit('test/helpers/compose-orchestration.js', (s) => {
  s = s.replaceAll('intent: c.purpose,', 'intent: c.run.objective.slice(0, policy.titleMaxChars),');
  return s;
});

// ------------------------------------------------------------------ the documents
edit('docs/composition-lifecycle.md', (s) => once(s, '- **The text.** Written on the server from the saved candidate', '- **What the person gives.** The new capability\'s id, nothing else. Its intent is the composition\'s own title, which the person already named.\n- **The text.** Written on the server from the saved candidate'));
edit('docs/workbench.md', (s) => {
  const a = s.indexOf('(`compose-promote`');
  if (a < 0) throw new Error('compose-promote words');
  const b = s.indexOf(')', a + 1);
  return `${s.slice(0, a)}(\`compose-promote\`: the new capability's id; its intent is the composition's title${s.slice(b)}`;
});
edit('flight-work/frontier-composition-correction-20261116/work/BUILD.md', (s) => once(s, '## What remains', `## The promotion form

The owner, after the deploy of \`8d508bf\`: “What UX did you change for promotion? Why is it prompting me "What is it for?"?” The required “What it is for” field was the agent's addition (it fed the declared capability's \`intent:\` line), unrequested, and drawn broken. Removed (script 32): the form asks for the new capability's id only, and the intent is the composition's own title. The other changes to the promotion panel follow from promotion by reference: the operations it would declare (or the bindings it cannot), the exact text a proposed request carries, and the change's disposition, in place of the clone's mapping and proof cases.

## What remains`));
