// Build step 7a: the kept check by reference, and the promotion request's payload closed, so architecture/composition-
// economy's permitted measurement holds with no exemption. The kept check keeps the verdicts the frame reads (admissible,
// each binding's holds, the digest judged) and names the check's run; its findings are read from that run's answer when
// a page draws them, never kept (CE2). No stored composition holds a check today (U31: none is published).
//   node flight-work/frontier-composition-correction-20261116/work/build/14-check.mjs
import fs from 'node:fs';

const FLIGHT = 'frontier-composition-correction-20261116';
const BY_REF = `(flight ${FLIGHT}; docs/composition-by-reference.md CE2, CE3)`;
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => { fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); console.log('wrote', f); };
const RUN_ID = 'https://www.sidefx.io/contracts/workbench/defs/v2.json#/$defs/runId';

// ------------------------------------------------------------------ compose-defs: the check by reference
{
  const f = 'contracts/workbench/compose-defs.schema.json';
  const s = read(f);
  const k = s.$defs.check;
  const a = k.properties.answer;
  k.required = [...k.required, 'runId'];
  k.$comment = `The last check kept about the candidate (CC5): whose read, when, the run that answered it, the answer's digest, the candidate digest it judged, and the verdicts the frame reads (admissible, each binding's holds). The answer's findings are read from that run when a page draws them, never kept ${BY_REF}. Written only once a check is published (U31, VL1); a check for another digest is drawn as stale.`;
  k.properties = { ...k.properties, runId: { $ref: RUN_ID, $comment: 'The check’s run: its answer, findings included, is read there when drawn.' } };
  k.properties.answer = {
    type: 'object', additionalProperties: false, required: ['candidateDigest', 'admissible', 'bindings'],
    $comment: 'The verdicts kept of the answer: the digest it judged, admissible, and each binding’s holds. Nothing else of the answer is kept.',
    properties: {
      candidateDigest: a.properties.candidateDigest,
      admissible: a.properties.admissible,
      bindings: { ...a.properties.bindings, items: { type: 'object', additionalProperties: false, required: ['id', 'holds'], properties: { id: a.properties.bindings.items.properties.id, holds: a.properties.bindings.items.properties.holds } } },
    },
  };
  write(f, s);
}
const RUN = '94573e62-be18-41c2-e323-8a39bb79d7a6';
const byRefCheck = (check) => {
  if (!check) return check;
  const { findings: _f, ...answer } = check.answer;
  return { ...check, runId: check.runId ?? RUN, answer: { ...answer, bindings: answer.bindings.map((/** @type {any} */ b) => ({ id: b.id, holds: b.holds })) } };
};
for (const f of ['contracts/workbench/composition.schema.json']) {
  const s = read(f);
  s.examples = s.examples.map((e) => (e.check ? { ...e, check: byRefCheck(e.check) } : e));
  write(f, s);
}

// ------------------------------------------------------------------ the inspector and the review: findings not read
{
  const f = 'contracts/workbench/compose/edits.schema.json';
  const s = read(f);
  const finding = s.$defs.binding.properties.finding;
  finding.properties.state.enum = [...finding.properties.state.enum, 'unavailable'];
  finding.$comment += ' unavailable: the kept check’s run, where its findings are read, couldn’t be read just now (nothing of it is kept).';
  const whole = s.$defs.findings.properties.whole;
  whole.properties.state.enum = [...whole.properties.state.enum, 'unavailable'];
  whole.$comment += ' unavailable: the kept check’s run couldn’t be read just now.';
  write(f, s);
}
{
  const f = 'contracts/workbench/compose/simulate.schema.json';
  const s = read(f);
  s.$defs.reviewCheck.properties.unread = { const: true, $comment: 'The kept check’s run, where its findings are read, couldn’t be read just now: no findings are drawn, and none are kept.' };
  s.$defs.reviewBinding.properties.unread = { const: true, $comment: 'The kept check judged it, and its findings couldn’t be read from the check’s run just now.' };
  write(f, s);
}

// ------------------------------------------------------------------ the promotion request's payload, closed
{
  const f = 'contracts/workbench/compose/promotion-request.schema.json';
  const s = read(f);
  const text = { type: 'string', minLength: 1, maxLength: 200 };
  s.properties.payload = {
    type: 'object', additionalProperties: false, required: ['contractId', 'source'],
    $comment: 'The capability-from-dsl change: the DSL text, and the members policy/workbench compose.promotion.change.payload names (the payload’s contract, whether the new capability is MCP tooling, and how the estate verifies the change), each closed and bounded.',
    properties: {
      contractId: text,
      source: s.properties.payload.properties.source,
      isMcpTooling: { type: 'boolean' },
      verificationCapabilityId: text,
      preflight: {
        type: 'object', additionalProperties: false, required: ['input', 'expected'],
        properties: {
          input: { type: 'object', additionalProperties: false, required: ['changeKind'], properties: { changeKind: text, includeDefinitions: { type: 'boolean' } } },
          expected: { type: 'object', additionalProperties: false, required: ['disposition'], properties: { disposition: text } },
        },
      },
      route: { type: 'object', additionalProperties: false, required: ['resolvedDisposition'], properties: { resolvedDisposition: text } },
    },
  };
  for (const e of s.examples ?? []) Object.assign(e.payload, { verificationCapabilityId: 'read-harness-authoring-state', preflight: { input: { changeKind: 'capability-from-dsl', includeDefinitions: true }, expected: { disposition: 'terminated' } }, route: { resolvedDisposition: 'terminated' } });
  write(f, s);
}

// ------------------------------------------------------------------ copy: the content contract is unchanged; nothing here
console.log('check step ok');
