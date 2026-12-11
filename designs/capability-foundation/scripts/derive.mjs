// node designs/capability-foundation/scripts/derive.mjs [--check]
// Materialize only proposed circuits and simulation hashes. Never writes to the estate.
import { answerOf } from './answer.mjs';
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
  P = [...L.foundations.flatMap((f) => f.providers), ...L.nested],
  root = 'capability-lifecycle';
const pins = new Map(P.map((p) => [p.capability, p.digest || hash({ need: p.need, does: p.does })]));
function circuit(id, intent, fields, steps, ends, sample = {}) {
  const providers = [...new Set(steps.flatMap((s) => [s.provider, s.calls]).filter(Boolean))].map((id) => ({
    id,
    name: id,
    role: 'capability',
    declared: P.find((p) => p.capability === id)?.standing === 'served',
    fixture: false,
    via: null,
    emblem: null,
  }));
  const operations = steps.map(({ name, provider = null, calls = null, bind, configuration }) => {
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
      ...(configuration ? { configuration } : {}),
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
      fields: fields.split(' ').map((name) => ({
        name,
        type: ['subject', 'request', 'checkpoint', 'scope'].includes(name)
          ? 'object'
          : ['receipts', 'obligations'].includes(name)
            ? 'array'
            : typeof sample[name] === 'number'
              ? 'integer'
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
      variants: ends.map((v) => ({
        id: v,
        classification: v === 'HELD' ? 'failure' : 'success',
        // The lifecycle's own outcomes are selected by its expressions over the obligations fulfill checks (lifecycle.json selects).
        ...(id === root ? { when: { step: 'fulfill', path: 'obligations', expression: L.selects[v] } } : {}),
      })),
      named: [],
    },
  };
  const definition = hash(body);
  pins.set(id, definition);
  keep('circuits/' + id, {
    $schema: '../../contracts/circuit.draft.schema.json',
    source: {
      file:
        id === root
          ? 'designs/capability-foundation/data/lifecycle.json'
          : 'designs/capability-foundation/data/bindings.json',
      read: L.read.declarations.at,
      model: 0,
      definition,
      authority: { id: id + '.v1', version: 0, digest: hash(operations) },
    },
    ...body,
  });
}
const pin = (id) => {
  if (!pins.has(id)) throw Error(id);
  return [id, pins.get(id)];
};
const commands = new Map();
for (const { consumer, id } of B.commands) {
  const source = JSON.parse(fs.readFileSync(new URL('../../../' + consumer, import.meta.url)));
  const cmd = source.makes.find((x) => x.id === id),
    p = P.find((x) => x.capability === id);
  commands.set(id, cmd);
  if (!cmd.meets.includes(p.need.split('#')[1])) throw Error(id);
  circuit(
    id,
    cmd.about,
    Object.keys(cmd.fixtures[0].input).join(' '),
    [{ name: 'invoke', provider: cmd.target, bind: { need: p.need, target: pin(cmd.target), consumer, command: id } }],
    [...new Set(cmd.fixtures.map((x) => x.outcome)), 'HELD'],
    cmd.fixtures[0].input,
  );
}
for (const { capability: id, fields, operation: name, outcomes, target } of [...B.proposals].sort(
  (a, b) => Number(!!a.target) - Number(!!b.target),
)) {
  const p = P.find((x) => x.capability === id);
  circuit(
    id,
    p.does,
    fields.join(' '),
    [{ name, provider: target, bind: { need: p.need, accept: p.does, ...(target ? { target: pin(target) } : {}) } }],
    [...outcomes, 'HELD'],
  );
}
circuit(
  root,
  'Carry the retained request to its audience or hold at the first unmet obligation.',
  'promise audience criterion subject',
  L.stages.map((s) => ({
    name: s.operation,
    provider: s.provider,
    calls: s.continuation,
    bind: {
      provider: pin(s.provider),
      guards: L.guards.map(pin),
      ...(s.continuation ? { resume: pin(s.continuation) } : {}),
    },
    // What the stage hands its provider, as SEJ, kept whole in the operation's configuration.
    configuration: { request: s.request },
  })),
  ['FULFILLED', 'HELD'],
);
for (const u of read('uses').uses.filter(
  (u) => !process.env.LIFECYCLE_USES || process.env.LIFECYCLE_USES.split(',').includes(u.id),
)) {
  const checkpoints = new Map(),
    previousByRun = new Map();
  for (const id of u.runs) {
    const r = read('runs/' + id);
    if (r.answer) r.answer.digest = answerOf(r.answer, u.request).digest;
    let previous = null;
    if (r.follows) {
      const parent = previousByRun.get(r.follows.run);
      r.follows.digest = parent.digest;
      previous = parent.previous;
    }
    for (const w of r.work) {
      if (w.resolution) {
        const x = w.resolution,
          cmd = commands.get(x.command);
        if (!cmd.callers.includes(x.caller)) throw Error('Caller cannot resolve ' + x.command);
        Object.assign(x, {
          target: cmd.target,
          input: read('circuits/' + x.command).given.contract,
          digest: pins.get(x.command),
        });
      }
      if (w.checkpoint) {
        const { digest, ...basis } = w.checkpoint;
        w.checkpoint.digest = hash({ run: id, subject: r.subject, ...basis });
        checkpoints.set(id + '/' + basis.id, w.checkpoint.digest);
      }
      if (w.resume) {
        w.resume.digest = checkpoints.get(w.resume.run + '/' + w.resume.checkpoint);
        if (!w.resume.digest) throw Error('Unknown checkpoint');
      }
    }
    for (const s of r.stages)
      if (s.receipt) {
        s.receipt.previous = previous;
        const { digest, ...receipt } = s.receipt;
        s.receipt.digest = hash({
          id: receipt.run || id,
          subject: r.subject,
          stage: s.stage,
          expected: s.expected,
          observed: s.observed,
          receipt,
          answer:
            r.answer && s.invoked.some((k) => [r.answer.observer, r.answer.reader].includes(k))
              ? r.answer.digest
              : undefined,
          work: r.work.filter((w) => s.invoked.includes(w.key)),
        });
        previous = s.receipt.digest;
      }
    const { digest, ...body } = r;
    r.digest = hash({ circuit: pins.get(root), request: u.request, ...body });
    previousByRun.set(id, { digest: r.digest, previous });
    keep('runs/' + id, r);
  }
}
