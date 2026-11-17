// Build step 7c: the inspector and the review read a kept check's findings from its run (./compose-check.js), never
// from the composition; the views draw "couldn't be read" when that read fails.
//   node flight-work/frontier-composition-correction-20261116/work/build/17-check-server.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };

edit('src/server/workbench/compose-edits.js', (s) => {
  s = once(s, `import { createComposeRecords } from './compose-records.js';`, `import { createComposeRecords } from './compose-records.js';
import { checkFindings } from './compose-check.js';`);
  s = once(s, `   * What the last kept check said about one binding (screens 7 to 9): not published while no check is kept (today,
   * U31); none when the check did not judge it (it was drawn after); else its records through their views.
   * @param {any} doc @param {string} bindingId @param {string} principal
   */
  async function findingOf(doc, bindingId, principal) {
    const check = doc.check;
    if (!check) return { state: 'not-published' };
    const kept = check.answer.bindings.find((/** @type {any} */ b) => b.id === bindingId);
    if (!kept) return { state: 'none' };
    return { state: 'ok', check: provenanceOf(check, doc.candidate, principal), records: await modelsOf(kept.findings ?? [], principal) };
  }`, `   * What the last kept check said about one binding (screens 7 to 9): not published while no check is kept (today,
   * U31); none when the check did not judge it (it was drawn after); else its records, read from the check's run
   * (./compose-check.js: never kept), through their views; unavailable when that read could not be made.
   * @param {ComposeCtx} ctx @param {any} doc @param {string} bindingId @param {string} principal
   */
  async function findingOf(ctx, doc, bindingId, principal) {
    const check = doc.check;
    if (!check) return { state: 'not-published' };
    const kept = check.answer.bindings.find((/** @type {any} */ b) => b.id === bindingId);
    if (!kept) return { state: 'none' };
    const read = await checkFindings(deps.readOutput, check, ctx.token);
    if (read.state !== 'ok') return { state: 'unavailable' };
    return { state: 'ok', check: provenanceOf(check, doc.candidate, principal), records: await modelsOf(read.byBinding.get(bindingId) ?? [], principal) };
  }`);
  s = once(s, `      finding: await findingOf(doc, bindingId, principal),`, `      finding: await findingOf(ctx, doc, bindingId, principal),`);
  s = once(s, `    const judged = new Map((check?.answer.bindings ?? []).map((/** @type {any} */ b) => [b.id, b]));
    const bindings = [];
    for (const b of doc.candidate.bindings) {
      const kept = judged.get(b.id);
      bindings.push({ id: b.id, from: endView(cards, b.from), to: endView(cards, b.to), fact: facts.get(b.id) ?? { state: 'unchecked' }, ...(kept ? { records: await modelsOf(kept.findings ?? [], principal) } : {}) });
    }
    if (!check) return { check: { state: 'not-published' }, bindings, whole: { state: 'not-published' } };
    const answered = check.answer.bindings;
    const whole = check.answer.findings ?? [];`, `    const judged = new Map((check?.answer.bindings ?? []).map((/** @type {any} */ b) => [b.id, b]));
    // The findings themselves: read from the check's run, once for the panel (./compose-check.js), never kept.
    const read = check ? await checkFindings(deps.readOutput, check, ctx.token) : { state: /** @type {const} */ ('unavailable') };
    const bindings = [];
    for (const b of doc.candidate.bindings) {
      const kept = judged.get(b.id);
      const records = kept && read.state === 'ok' ? read.byBinding.get(b.id) ?? [] : undefined;
      bindings.push({ id: b.id, from: endView(cards, b.from), to: endView(cards, b.to), fact: facts.get(b.id) ?? { state: 'unchecked' }, ...(records ? { records: await modelsOf(records, principal) } : {}) });
    }
    if (!check) return { check: { state: 'not-published' }, bindings, whole: { state: 'not-published' } };
    const answered = check.answer.bindings;
    if (read.state !== 'ok') {
      return {
        check: { state: 'ok', ...provenanceOf(check, doc.candidate, principal), admissible: check.answer.admissible === true, judged: answered.length, held: answered.filter((/** @type {any} */ b) => b.holds === true).length },
        bindings,
        departed: answered.filter((/** @type {any} */ x) => !doc.candidate.bindings.some((/** @type {any} */ b) => b.id === x.id)).map((/** @type {any} */ x) => x.id),
        whole: { state: 'unavailable' },
      };
    }
    const whole = read.whole;`);
  return s;
});

edit('src/server/workbench/compose-simulate.js', (s) => {
  s = once(s, `import { createComposeRecords } from './compose-records.js';`, `import { createComposeRecords } from './compose-records.js';
import { checkFindings } from './compose-check.js';`);
  s = once(s, `  async function reviewOf(principal, doc, drift) {`, `  async function reviewOf(principal, doc, drift, token) {`);
  s = once(s, `    /** @type {Map<string, any>} */
    const judged = new Map((check?.answer.bindings ?? []).map((/** @type {any} */ b) => [b.id, b]));`, `    // The check's findings, read from its run once for the page (./compose-check.js), never kept.
    const read = check ? await checkFindings(deps.readOutput, check, token) : { state: /** @type {const} */ ('unavailable') };
    /** @type {Map<string, any>} */
    const judged = new Map((check?.answer.bindings ?? []).map((/** @type {any} */ b) => [b.id, b]));`);
  s = once(s, `      const k = judged.get(b.id);
      const records = (fact.state === 'checked' || fact.state === 'stale') && k?.findings ? { findings: await modelsOf(k.findings, principal) } : {};
      bindings.push({ id: b.id, from: end(b.from), to: end(b.to), ...fact, ...records });`, `      const k = judged.get(b.id);
      const judgedIt = (fact.state === 'checked' || fact.state === 'stale') && !!k;
      const records = judgedIt && read.state === 'ok' ? { findings: await modelsOf(read.byBinding.get(b.id) ?? [], principal) } : judgedIt ? { unread: /** @type {const} */ (true) } : {};
      bindings.push({ id: b.id, from: end(b.from), to: end(b.to), ...fact, ...records });`);
  s = once(s, `            ...(current ? { admissible: check.answer.admissible, findings: await modelsOf(check.answer.findings ?? [], principal) } : {}),`, `            ...(current ? { admissible: check.answer.admissible, ...(read.state === 'ok' ? { findings: await modelsOf(read.whole, principal) } : { unread: /** @type {const} */ (true) }) } : {}),`);
  s = once(s, `      const review = { ...(await reviewOf(/** @type {string} */ (ctx.principal), doc, await driftOf(ctx, doc))),`, `      const review = { ...(await reviewOf(/** @type {string} */ (ctx.principal), doc, await driftOf(ctx, doc), ctx.token)),`);
  return s;
});

// ------------------------------------------------------------------ the views: findings that couldn't be read
edit('src/views/workbench/compose/inspector.js', (s) => {
  s = once(s, `    const ab = f.state === 'none' ? { icon: 'bind-unchecked', title: B.noneTitle, text: B.noneText } : { icon: 'gap', title: B.notJudged, text: B.notPublishedText };`, `    const ab = f.state === 'none' ? { icon: 'bind-unchecked', title: B.noneTitle, text: B.noneText }
      : f.state === 'unavailable' ? { icon: 'gap', title: cc.frame.facts.binding.unavailable, text: cc.canvas.status.unavailable, tone: 'warn' }
        : { icon: 'gap', title: B.notJudged, text: B.notPublishedText };`);
  s = once(s, `        : w.state === 'none'
          ? absence({ icon: 'finding', title: F.wholeNone })
          : html\`<p class="wb-cf-graph is-none">\${icon('gap', 'wb-i-xs')}<span>\${F.notAnswered}</span></p>\`}`, `        : w.state === 'none'
          ? absence({ icon: 'finding', title: F.wholeNone })
          : w.state === 'unavailable'
            ? absence({ icon: 'gap', title: cc.frame.facts.binding.unavailable, text: cc.canvas.status.unavailable, tone: 'warn' })
            : html\`<p class="wb-cf-graph is-none">\${icon('gap', 'wb-i-xs')}<span>\${F.notAnswered}</span></p>\`}`);
  return s;
});
edit('src/views/workbench/compose/simulate.js', (s) => {
  s = once(s, `      const findings = b.findings ?? [];
      body = html\`<p class="wb-pm-say">\${fillHtml(N.judged, { revision: String(ck.revision), whose: whose(ck), time: time(ck.readAt) })}</p>\${findings.length ? records(findings, \`wb-pm-\${b.id}\`) : html\`<p class="wb-pm-say">\${N.noFindings}</p>\`}\`;`, `      const findings = b.findings ?? [];
      const said = b.unread ? absence({ icon: 'gap', title: cc.frame.facts.binding.unavailable, text: cc.canvas.status.unavailable, tone: 'warn' }) : findings.length ? records(findings, \`wb-pm-\${b.id}\`) : html\`<p class="wb-pm-say">\${N.noFindings}</p>\`;
      body = html\`<p class="wb-pm-say">\${fillHtml(N.judged, { revision: String(ck.revision), whose: whose(ck), time: time(ck.readAt) })}</p>\${said}\`;`);
  s = once(s, `      : ck.findings.length
        ? records(ck.findings, 'wb-pm-whole')`, `      : ck.unread
        ? absence({ icon: 'gap', title: cc.frame.facts.binding.unavailable, text: cc.canvas.status.unavailable, tone: 'warn' })
        : ck.findings.length
        ? records(ck.findings, 'wb-pm-whole')`);
  return s;
});
