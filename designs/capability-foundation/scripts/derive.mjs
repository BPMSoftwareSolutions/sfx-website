// node designs/capability-foundation/scripts/derive.mjs [--check]
// Materialize only proposed circuits and simulation hashes. Never writes to the estate.
import fs from 'node:fs';
import { sha256 } from '../../api-catalogue-maintenance/js/sha256.js';
const file = (k) => new URL('../data/' + k + '.json', import.meta.url),
  read = (k) => JSON.parse(fs.readFileSync(file(k))),
  hash = (v) => 'sha256:' + sha256(JSON.stringify(v));
function keep(k, v) {
  const s = JSON.stringify(v, null, 2) + '\n';
  if (process.argv.includes('--check')) {
    if (JSON.stringify(read(k)) !== JSON.stringify(v)) throw Error('Stale ' + k);
  } else fs.writeFileSync(file(k), s);
}
const L = read('lifecycle'),
  B = read('bindings'),
  P = L.foundations.flatMap((f) => f.providers),
  root = 'capability-lifecycle';
const pins = new Map(P.map((p) => [p.capability, p.digest || hash({ need: p.need, does: p.does })]));
function circuit(id, intent, fields, steps, ends) {
  const providers = [...new Set(steps.flatMap((s) => [s.provider, s.calls]).filter(Boolean))].map((id) => ({
    id,
    name: id,
    role: 'capability',
    declared: true,
    fixture: false,
    via: null,
    emblem: null,
  }));
  const operations = steps.map(({ name, provider = null, calls = null, bind }) => {
    const binding = JSON.stringify(bind);
    return {
      name,
      kind: provider ? 'invocation' : 'other',
      slot: provider ? id + '-' + name : null,
      provider,
      calls,
      dispatch: false,
      language: 'plain',
      binding,
      digest: hash(bind),
    };
  });
  const body = {
    id,
    name: id,
    namespace: 'design:catalogue',
    emblem: null,
    words: { actor: 'caller', intent, outcome: ends.join(' / '), promise: null, columns: 'filled' },
    label: 'current',
    identity: {
      family: id,
      siblings: [],
      callers: id === root ? [] : [root],
      product: false,
      domain: null,
      proposed: null,
      disposition: null,
    },
    experience: null,
    given: {
      contract: id + '-request.v1',
      fields: fields
        .split(' ')
        .map((name) => ({
          name,
          type: ['subject', 'request', 'checkpoint', 'scope'].includes(name)
            ? 'object'
            : ['receipts', 'obligations'].includes(name)
              ? 'array'
              : 'string',
          required: true,
        })),
    },
    event: { id: id + '-requested', state: null },
    providers,
    slots: operations.filter((o) => o.slot).map((o) => ({ id: o.slot, platform: 'catalogue' })),
    operations,
    then: {
      contract: id + '-result.v1',
      variants: ends.map((id) => ({ id, classification: id === 'HELD' ? 'failure' : 'success' })),
      named: [],
    },
  };
  const definition = hash(body);
  pins.set(id, definition);
  keep('circuits/' + id, {
    $schema: '../../contracts/circuit.draft.schema.json',
    source: {
      file: 'designs/capability-foundation/data/bindings.json',
      read: L.read.declarations.at,
      model: 0,
      definition,
      authority: { id: id + '.v1', version: 0, digest: hash(operations) },
    },
    ...body,
  });
}
for (const [id, [fields, name, end]] of Object.entries(B.needs)) {
  const p = P.find((x) => x.capability === id);
  circuit(
    id,
    p.does,
    fields,
    [{ name, provider: pins.has(name) ? name : null, bind: { need: p.need, accept: p.does } }],
    [...end.split(' '), 'HELD'],
  );
}
const pin = (id) => {
  if (!pins.has(id)) throw Error(id);
  return [id, pins.get(id)];
};
circuit(
  root,
  'Carry the retained request to its audience or hold at the first unmet obligation.',
  'promise audience criterion subject',
  L.stages.map((s) => {
    const provider = B.stages[s.id],
      calls = s.id === 'fulfill' ? B.resume : null;
    return {
      name: s.operation,
      provider,
      calls,
      bind: { provider: pin(provider), throughout: B.throughout.map(pin), ...(calls ? { resume: pin(calls) } : {}) },
    };
  }),
  ['FULFILLED', 'HELD'],
);
for (const u of read('uses').uses) {
  const receipts = new Map();
  for (const id of u.runs) {
    const r = read('runs/' + id);
    for (const s of r.stages) {
      if (r.follows && s.receipt && receipts.has(s.receipt.id)) {
        const prior = receipts.get(s.receipt.id);
        Object.assign(s, {
          light: 'prior',
          calls: prior.step.calls,
          observed: prior.step.observed,
          receipt: { ...prior.step.receipt, run: prior.run },
        });
        continue;
      }
      if (s.receipt) {
        const { digest, ...receipt } = s.receipt;
        s.receipt.digest = hash({
          id,
          subject: r.subject,
          stage: s.stage,
          expected: s.expected,
          observed: s.observed,
          receipt,
        });
        receipts.set(receipt.id, { step: s, run: id });
      }
    }
    const { digest, ...body } = r;
    r.digest = hash({ circuit: pins.get(root), request: u.request, ...body });
    keep('runs/' + id, r);
  }
}
