// Build step 10d: each composition case states what its derivation must place (docs/composition-lifecycle.md 2.3),
// computed here by an independent walk of its events (not by src/lib/run-calls.js): every capability the scope called,
// each once, in the order first called; and the declared contracts of the first two cards, which the crawl binds.
//   node flight-work/frontier-composition-correction-20261116/work/build/25-derive-cases.mjs
import fs from 'node:fs';

const DIR = 'test/fixtures/composition-promotion-cases';
const INVOKED = 'nested-capability-invocation.v1';
const text = { type: 'string', minLength: 1, maxLength: 200 };
const object = (members) => ({ type: 'object', additionalProperties: false, required: Object.keys(members), properties: members });
const fixture = (id, input, outcomeMembers = { status: text }) => ({
  capabilityId: id,
  input: { contractId: `${id}-request.v1`, schema: object(input) },
  outcome: { contractId: `${id}.v1`, schema: { type: 'object', required: Object.keys(outcomeMembers), properties: outcomeMembers } },
  provenance: 'Fixture contracts standing in for the declared ones: the capability is one this run called; its schemas here are not read from the estate.',
});

/** Every capability the scope called, each once, in first-call order. @param {any[]} events @param {'root'|number} key */
function placed(events, key) {
  const calls = events.filter((e) => e.kind === INVOKED).sort((a, b) => a.cursor - b.cursor);
  let scope = calls;
  if (key !== 'root') {
    const start = calls.find((e) => e.cursor === key);
    const inside = new Set([start.payload.rootExecutionId]);
    scope = calls.filter((e) => {
      if (e === start) return true;
      if (inside.has(e.payload.parentRootExecutionId)) { inside.add(e.payload.rootExecutionId); return true; }
      return false;
    });
  }
  return [...new Set(scope.map((e) => e.payload.capabilityId))];
}

const statements = {
  'derive-root-34193871.json': (c, caps) => ({
    capabilities: caps,
    provenance: `Run ${c.run.runId}, events answer ${c.run.eventsDigest} (2,561 events), read 2026-11-16: OV3's router, request-capability-from-objective-v3, made 54 calls to ${caps.length} capabilities. Deriving from the whole run places one card for each, in the order each was first called; the router that ran them is named as where the composition came from, not placed. Graphs and edge testimony are not read by deriving and are not kept.`,
    providers: [fixture('ask-system-one', { question: text }, { answer: text }), fixture('http-exchange', { answer: text })],
  }),
  'derive-call-msft-report-94573e62.json': (c, caps) => ({
    capabilities: caps,
    provenance: `Run ${c.run.runId}: the call at cursor ${c.derive.call} is OV3's act reaching generate-executive-financial-report (docs/compose-orchestration-plan.md section 1 item 3). Its scope is that call and every call inside it: ${caps.length} capabilities, the report first. Two graphs are kept, reduced: the run's own and the derived call's, so the Orchestration tab's steps are drawn and measured for both; every other graph is listed as left out.`,
    providers: [c.providers.find((p) => p.capabilityId === 'generate-executive-financial-report'), fixture('analyze-financial-position', { ticker: { type: 'string', minLength: 1, maxLength: 24 } })],
  }),
  'derive-root-repeated-branches.json': (c, caps) => ({
    capabilities: caps,
    provenance: `Synthetic event corpus: sample-orchestrator calls one capability twice and another once, and each repeated worker calls a probe. Deriving from the whole run places ${caps.length} cards, each capability once, in the order first called.`,
    providers: [fixture('sample-worker', { subject: text }), fixture('sample-probe', { status: text })],
  }),
};

for (const [file, state] of Object.entries(statements)) {
  const f = `${DIR}/${file}`;
  const c = JSON.parse(fs.readFileSync(f, 'utf8'));
  const caps = placed(c.events, c.derive.call);
  const s = state(c, caps);
  if (!s.providers.every(Boolean) || s.providers[0].capabilityId !== caps[0] || s.providers[1].capabilityId !== caps[1]) throw new Error(`${file}: providers are not the first two cards (${caps.slice(0, 2)})`);
  c.expect = { capabilityId: c.expect.capabilityId === 'generate-executive-financial-report' && c.derive.call === 'root' ? 'request-capability-from-objective-v3' : c.expect.capabilityId, capabilities: caps, provenance: s.provenance };
  c.providers = s.providers;
  delete c.output;
  const out = `${JSON.stringify(c, null, 2)}\n`;
  fs.writeFileSync(f, out);
  console.log(file, c.expect.capabilityId, caps.length, 'cards;', Buffer.byteLength(out), 'bytes');
}
