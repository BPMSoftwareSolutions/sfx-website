// @ts-check
/**
 * One circuit from one sfx-api-host-capability.v1 document, as the workbench draws a circuit (the circuit maintenance design's circuit
 * contract), and the capabilities a document calls. The one conversion both readers use: scripts/read.mjs (the documents sfx-api's
 * repository keeps) and scripts/active-read.mjs (the documents the active catalogue's store keeps). Pure.
 *
 *   import { circuitOf, orderOf, targetsIn } from './circuit-of.mjs';
 *   circuitOf(doc, digest, words, { self, at })   // self: the reader's path, at: when it read
 */
import crypto from 'node:crypto';

/** @param {string} t */
const sha = (t) => `sha256:${crypto.createHash('sha256').update(t, 'utf8').digest('hex')}`;

/** Every capability a binding's configuration names: an execution target written as a literal, and a reader or writer a selection port names. @param {any} v @param {string[]} out */
export function targetsIn(v, out = []) {
  if (Array.isArray(v)) v.forEach((x) => targetsIn(x, out));
  else if (v && typeof v === 'object') {
    if (v.fields?.executionTarget?.op === 'literal' && typeof v.fields.executionTarget.value === 'string') out.push(v.fields.executionTarget.value);
    for (const [k, x] of Object.entries(v)) if (/CapabilityId$/.test(k) && typeof x === 'string' && k !== 'platformCapabilityId' && k !== 'contractValidatorCapabilityId' && k !== 'bodyCapabilityId') out.push(x);
    Object.values(v).forEach((x) => targetsIn(x, out));
  }
  return out;
}
/** @param {any} schema */
const typeOf = (schema) => (schema?.enum ? 'enum' : schema?.const !== undefined ? 'const' : Array.isArray(schema?.type) ? String(schema.type[0]) : schema?.type ? String(schema.type) : 'any');
/** @param {any} c */
const bindingOf = (c) => { const t = JSON.stringify(c ?? {}); return t.length > 420 ? `${t.slice(0, 419)}…` : t; };

/** The scenarios in the order a run takes them: the root, then each transition's target. @param {any} g */
export function orderOf(g) {
  const out = [];
  let at = g.scenarios.find((/** @type {any} */ s) => s.scenarioId === g.rootScenarioId);
  const seen = new Set();
  while (at && !seen.has(at.scenarioId)) {
    out.push(at); seen.add(at.scenarioId);
    const t = (g.transitions ?? []).find((/** @type {any} */ x) => x.from.scenarioId === at.scenarioId && !seen.has(x.to.scenarioId));
    at = t ? g.scenarios.find((/** @type {any} */ s) => s.scenarioId === t.to.scenarioId) : null;
  }
  for (const s of g.scenarios) if (!seen.has(s.scenarioId)) out.push(s);
  return out;
}

/**
 * One circuit from one sfx-api-host-capability.v1 document, as the workbench draws a circuit.
 * @param {any} doc @param {string} digest @param {{ intent: string | null, promise: string | null }} words @param {{ self: string, at: string }} by
 */
export function circuitOf(doc, digest, words, by) {
  const g = doc.graphSource, id = doc.capabilityId;
  const ports = new Map((g.interfaceAuthority?.portBindings ?? []).map((/** @type {any} */ b) => [b.portId, b]));
  const contracts = g.contractAuthorities?.contracts ?? {};
  const order = orderOf(g);
  /** @type {any[]} */ const ops = [];
  /** @type {any[]} */ const slots = [];
  /** @type {Map<string, any>} */ const providers = new Map();
  /** @type {string[]} */ const queue = [];
  let last = null;
  const names = new Set();
  for (const sc of order) {
    const auth = g.executionAuthorities.find((/** @type {any} */ a) => a.owningScenarioId === sc.scenarioId);
    for (const o of auth?.operations ?? []) {
      const b = o.portId ? ports.get(o.portId) : null;
      const platform = b?.platformCapabilityId ?? (o.kind === 'for-each' ? 'generic-capability-invocation.v1' : null);
      const config = b?.configuration ?? (o.kind === 'for-each' ? o : null);
      let name = o.operationId.startsWith(`${id}.`) ? o.operationId.slice(id.length + 1) : o.operationId.startsWith(id) ? o.operationId.slice(id.length).replace(/^[-.]/, '') : o.operationId;
      if (names.has(name)) name = o.operationId;
      names.add(name);
      let kind = 'other', provider = null, calls = null;
      if (platform === 'sda-authority-transformation-port.v1') { kind = 'transformation'; queue.push(...targetsIn(config)); }
      else if (platform === 'generic-capability-invocation.v1') {
        kind = 'invocation';
        provider = config?.providerId ?? platform;
        calls = queue.shift() ?? last;
        last = calls;
      } else { provider = platform; queue.push(...targetsIn(config)); }
      if (o.portId && platform && !slots.some((s) => s.id === o.portId)) slots.push({ id: o.portId, platform });
      if (provider && !providers.has(provider)) providers.set(provider, { id: provider, name: provider, role: 'platform', declared: true, fixture: false, via: null, emblem: null });
      if (calls && !providers.has(calls)) providers.set(calls, { id: calls, name: calls, role: 'capability', declared: true, fixture: false, via: null, emblem: null });
      ops.push({ name, kind, slot: o.portId ?? null, provider, calls, dispatch: kind === 'invocation', language: 'plain', binding: bindingOf(config), digest: config ? sha(JSON.stringify(config)) : null });
    }
  }
  const root = order[0], end = order.slice().reverse().find((s) => s.outcome?.terminal) ?? order[order.length - 1];
  const input = contracts[root.input.contract.contractId]?.schema ?? {};
  const required = new Set(input.required ?? []);
  return {
    $schema: '../../contracts/circuit.draft.schema.json',
    id,
    name: id.split('-').map((/** @type {string} */ w, /** @type {number} */ i) => (i ? w : w[0].toUpperCase() + w.slice(1))).join(' '),
    namespace: doc.namespaceId,
    source: { file: by.self, read: by.at, model: 0, definition: sha(JSON.stringify(g)), authority: { id: g.executionAuthorities[0]?.id ?? null, version: 0, digest } },
    emblem: null,
    words: { actor: 'caller', intent: words.intent, outcome: null, promise: words.promise, columns: 'filled' },
    label: 'current',
    identity: { family: id, siblings: [], callers: [], product: false, domain: null, proposed: null, disposition: null },
    experience: null,
    given: { contract: root.input.contract.contractId, fields: Object.entries(input.properties ?? {}).map(([name, s]) => ({ name, type: typeOf(s), required: required.has(name) })) },
    event: { id: root.event?.eventId ?? null, state: null },
    providers: [...providers.values()],
    slots,
    operations: ops,
    then: { contract: end.outcome.contract.contractId, variants: (g.scenarioOutcomes.find((/** @type {any} */ x) => x.scenarioId === end.scenarioId)?.variants ?? []).map((/** @type {any} */ v) => ({ id: v.variantId, classification: v.classification })), named: [] },
  };
}
