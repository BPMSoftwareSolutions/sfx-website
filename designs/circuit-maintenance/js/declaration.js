// @ts-check
/**
 * A capability's declaration as the API capability catalogue's author-capability takes it (data/authoring.json): composed whole from a circuit
 * composed on the workbench (a sidefx-capability-authority.v1 document with its contract schemas, scenario, operations, port bindings, outcomes and
 * what selects each), or, for one read from the estate, its changes against the declaration it was read from, keyed on that declaration's digest.
 * Also each step's configuration as it is declared (a composing step's expression from its request's fields), the document's digest over its
 * canonical JSON, and the completeness profile author-capability checks before the estate stores anything. Pure functions of the design's data:
 * the pages and scripts/check.mjs run the same code. Nothing here names a capability.
 */
import { findingsOf, live } from './model.js';
import { sourceOf } from './source.js';

// ------------------------------------------------------------------ digests

const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/** SHA-256 of a text's UTF-8 bytes, as `sha256:<hex>`: the same in the browser and in Node, with no await. @param {string} text */
export function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const n = ((bytes.length + 9 + 63) >> 6) << 6;
  const m = new Uint8Array(n);
  m.set(bytes);
  m[bytes.length] = 0x80;
  const bits = bytes.length * 8;
  const dv = new DataView(m.buffer);
  dv.setUint32(n - 8, Math.floor(bits / 0x100000000));
  dv.setUint32(n - 4, bits >>> 0);
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const r = (/** @type {number} */ x, /** @type {number} */ k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const t1 = (hh + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K256[i] + w[i]) >>> 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  return `sha256:${[...h].map((x) => x.toString(16).padStart(8, '0')).join('')}`;
}

/** JSON with its keys in order at every level, the form a digest is taken over. @param {any} v @returns {string} */
export const canonical = (v) => (Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}` : JSON.stringify(v ?? null));

/** A copy without the workbench's own marks (a part's state and the fields it edited). @param {any} x @returns {any} */
const bare = (x) => (Array.isArray(x) ? x.filter((i) => live(i)).map(bare) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== '_state' && k !== '_edits').map(([k, v]) => [k, bare(v)])) : x);

// ------------------------------------------------------------------ parts of a declaration

/** A field's own schema: its type's JSON type, the facets it declares and its description. @param {any} f @param {any} D */
export function schemaOf(f, D) {
  const t = D.kinds.types[f.type] ?? {};
  return { ...(t.json ? { type: t.json } : {}), ...(f.schema ?? {}) };
}

/** A literal, a path into what a step is given, in the expression grammar the estate's transformation ports run. */
const lit = (/** @type {any} */ value) => ({ op: 'literal', value });
const at = (/** @type {string} */ from, /** @type {string} */ path) => ({ op: 'path', from, path });

/** The role a composing step composes for, in its circuit. @param {any} E @param {string} cap @param {any} op */
const roleFor = (E, cap, op) => (E.roles ?? []).find((/** @type {any} */ r) => r.capability === cap && live(r) && r.ops.includes(op.name)) ?? null;

/**
 * A step's configuration as it is declared: a composing step's expression (its target, and each field of the request it composes, from an input
 * field, a fixed value or its role's own words), else the step's configuration as it holds it. A step read from the estate holds its opening only.
 * @param {any} E @param {any} D @param {string} cap @param {any} op @returns {any}
 */
export function configurationOf(E, D, cap, op) {
  if (op.compose) {
    const role = roleFor(E, cap, op);
    /** @param {any} v */
    const value = (v) => ('input' in v ? at('input', v.input) : 'declared' in v ? { op: 'declared', digest: v.declared } : 'value' in v ? lit(v.value) : v.role === 'instructions' ? lit(role?.instructions ?? '') : v.role === 'id' ? lit(role?.id ?? '') : at('input', ''));
    const t = op.compose.target;
    return { expression: { op: 'object', fields: { executionTarget: lit(t), executionNamespace: lit(D.authoring.namespace), executionScenario: lit(t), inputType: lit('json'), dispatchRequest: { op: 'object', fields: Object.fromEntries(Object.entries(op.compose.fields ?? {}).map(([k, v]) => [k, value(v)])) } } } };
  }
  if (op.configuration) return op.configuration;
  try { return JSON.parse(op.binding); } catch { return { statement: op.binding }; }
}

/** The text a step's binding shows: its configuration whole, as JSON. @param {any} E @param {any} D @param {string} cap @param {any} op */
export const bindingText = (E, D, cap, op) => (op.compose || op.configuration ? JSON.stringify(configurationOf(E, D, cap, op)) : op.binding);

/** What selects an outcome, as an expression: one the author wrote, else the step's answer compared with the value. @param {any} w */
export function selectsOf(w) {
  if (w.expression) return w.expression;
  const a = at('input', `${w.step}.${w.path}`), b = lit(w.is);
  if (w.op === 'greater-than') return { op: 'greater-than', left: a, right: b };
  if (w.op === 'less-than') return { op: 'greater-than', left: b, right: a };
  if (w.op === 'not-equals') return { op: 'if', when: { op: 'equals', left: a, right: b }, then: lit(false), else: lit(true) };
  if (w.op === 'includes') return { op: 'includes', in: a, value: b };
  if (w.op === 'matches') return { op: 'matches', value: a, pattern: String(w.is) };
  return { op: 'equals', left: a, right: b };
}

/** The expression that maps the answers onto the result: its status by what selects each outcome, and each member from where it comes. @param {any} c */
export function returnOf(c) {
  const variants = (c.then?.variants ?? []).filter(live).filter((/** @type {any} */ v) => v.when);
  /** @type {any} */
  let status = lit(null);
  for (const v of [...variants].reverse()) status = { op: 'if', when: selectsOf(v.when), then: lit(v.id), else: status };
  const members = (c.then?.members ?? []).filter(live);
  return { op: 'object', fields: { contractId: lit(c.then.contract), status, ...Object.fromEntries(members.map((/** @type {any} */ m) => [m.name, at('input', m.from === 'input' ? m.path ?? m.name : `${m.from}${m.path ? `.${m.path}` : ''}`)])) } };
}

/**
 * A circuit composed on the workbench, as the whole sidefx-capability-authority.v1 document author-capability composes from it.
 * @param {any} E @param {any} D @param {string} cap
 */
export function declarationOf(E, D, cap) {
  const c = E.circuits[cap];
  const A = D.authoring;
  const fields = (c.given?.fields ?? []).filter(live);
  const variants = (c.then?.variants ?? []).filter(live);
  const members = (c.then?.members ?? []).filter(live);
  const ops = (c.operations ?? []).filter(live);
  const slots = Object.fromEntries((c.slots ?? []).filter(live).map((/** @type {any} */ s) => [s.id, s]));
  const request = { type: 'object', additionalProperties: false, required: fields.filter((/** @type {any} */ f) => f.required).map((/** @type {any} */ f) => f.name), properties: Object.fromEntries(fields.map((/** @type {any} */ f) => [f.name, schemaOf(f, D)])) };
  const result = { type: 'object', additionalProperties: false, required: ['contractId', 'status'], properties: { contractId: { const: c.then.contract }, status: { enum: variants.map((/** @type {any} */ v) => v.id) }, ...Object.fromEntries(members.map((/** @type {any} */ m) => [m.name, {}])) } };
  const ret = `${cap}-return`;
  return {
    document: A.document,
    capabilityId: cap,
    meaning: { intent: c.words?.intent ?? null, outcome: c.words?.outcome ?? null },
    cli: { input: { type: 'json', contract: c.given.contract }, display: { select: 'outcome', as: 'json' } },
    inquiries: [...(c.inquiries ?? [])],
    contracts: [{ id: c.given.contract, schema: request }, { id: c.then.contract, schema: result }],
    scenarios: [{
      scenarioId: cap, name: cap,
      inputId: `${cap}-request`, inputContract: c.given.contract,
      eventId: c.event?.id ?? null, eventAuthority: `${cap}.v1`,
      outcomeId: `${cap}-outcome`, outcomeContract: c.then.contract,
      root: true, terminal: true,
      given: c.words?.promise ?? null, when: c.words?.intent ?? null, then: c.words?.outcome ?? null,
      operations: [...ops.map((/** @type {any} */ o) => ({ operationId: `${cap}.${o.name}`, kind: 'invoke-port', portId: o.slot })), { operationId: `${cap}.return`, kind: 'invoke-port', portId: ret }],
      portBindings: [...ops.map((/** @type {any} */ o) => ({ portId: o.slot, platformCapabilityId: slots[o.slot]?.platform ?? null, configuration: configurationOf(E, D, cap, o) })), { portId: ret, platformCapabilityId: A.ports.return, configuration: { expression: returnOf(c) } }],
      variants: variants.map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification, when: v.when ?? null })),
    }],
    models: (E.roles ?? []).filter((/** @type {any} */ r) => r.capability === cap && live(r)).map((/** @type {any} */ r) => bare({ id: r.id, via: r.via, ops: r.ops, selection: r.selection, format: r.format, schema: r.schema, instructions: r.instructions })),
  };
}

/** How the estate keeps a capability's declaration today (data/declarations.json), or null for one composed here. @param {any} D @param {string} cap */
export const retainedOf = (D, cap) => D.declarations.capabilities[cap] ?? null;

/** The digest a change to a capability is authored against: its document's, else its DSL source's, else none (declared by rows). @param {any} r */
export const expectedOf = (r) => r?.document?.digest ?? r?.source?.digest ?? null;

/**
 * What Submit admits author-capability with for one capability: its whole declaration and its digest when it is new; otherwise its changes, each a
 * path of the declaration with what it was and what it becomes, against the declaration it was read from.
 * @param {any} E @param {any} D @param {string} cap @param {any[]} changes
 * @returns {any}
 */
export function requestOf(E, D, cap, changes) {
  const c = E.circuits[cap];
  const r = retainedOf(D, cap);
  const base = { contractId: D.authoring.catalogue['author-capability'].request, capabilityId: cap, isMcpTooling: c?.mcp ?? null };
  if (c?._state === 'added') {
    const declaration = declarationOf(E, D, cap), source = sourceOf(E, D, cap);
    return { ...base, expectedDigest: null, declaration, digest: sha256(canonical(declaration)), source, sourceDigest: sha256(canonical(source)) };
  }
  const mine = changes.filter((ch) => ch.cap === cap && D.kinds.kinds[ch.kind]?.surface !== 'api');
  return { ...base, expectedDigest: expectedOf(r), retained: r?.form ?? 'rows', changes: mine.map((ch) => ({ verb: ch.verb, part: ch.kind, key: ch.key ?? null, field: ch.field ?? null, before: bare(ch.before), after: bare(ch.after) })) };
}

/** The completeness profile for one capability: each check, whether it holds, and the findings against it. @param {any} E @param {any} D @param {string} cap @returns {any[]} */
export function profileOf(E, D, cap) {
  const found = findingsOf(E, cap, D);
  return D.authoring.profile.map((/** @type {any} */ p) => {
    const against = p.by === 'rules' ? found.filter((f) => f.rule.profile === p.id) : [];
    return { ...p, ok: against.length === 0, against };
  });
}

// ------------------------------------------------------------------ a provider's pin chain

/** One part of a provider a level of its chain is composed from: what it runs, how it signs in, its settings, its ports, the circuits that bind them. @param {any} E @param {any} d @param {string} name */
function providerPart(E, d, name) {
  const ports = (E.providers?.ports ?? []).filter((/** @type {any} */ p) => live(p) && p.dependency === d.id);
  if (name === 'ports') return ports.map((/** @type {any} */ p) => bare({ id: p.id, op: p.op, provider: p.provider, given: p.given, answers: p.answers, ends: p.ends, refusals: p.refusals, scenarios: (p.scenarios ?? []).map((/** @type {any} */ s) => ({ id: s.id, arguments: s.arguments })) }));
  if (name === 'circuits') return ports.map((/** @type {any} */ p) => p.circuit).filter(Boolean).sort();
  if (name === 'entries') return ports.flatMap((/** @type {any} */ p) => bare(p.entries ?? []).map((/** @type {any} */ e) => ({ port: p.id, ...e })));
  const v = d[name];
  return v === undefined ? null : bare(v);
}

/**
 * A provider's pin chain as author-provider composes it (data/authoring.json chain): each level that applies to its kind, what it is composed from,
 * what it lacks, and its digest over its inputs and the digests of the levels it pins on.
 * @param {any} E @param {any} D @param {any} d the provider
 * @returns {any[]}
 */
export function chainOf(E, D, d) {
  /** @type {Record<string, string>} */
  const dig = {};
  return D.authoring.chain.filter((/** @type {any} */ l) => !l.kinds || l.kinds.includes(d.kind)).map((/** @type {any} */ l) => {
    const inputs = Object.fromEntries(l.from.map((/** @type {string} */ n) => [n, providerPart(E, d, n)]));
    // A provider called another way (a model through ask-model, a service over HTTP) has no entry of its own to lack.
    const runs = (D.providers.kinds[d.kind]?.languages ?? []).length > 0;
    const missing = l.from.filter((/** @type {string} */ n) => n !== 'circuits' && n !== 'settings' && !(n === 'entries' && !runs) && (inputs[n] == null || (Array.isArray(inputs[n]) && !inputs[n].length)));
    const digest = sha256(canonical({ level: l.id, inputs, after: l.after.map((/** @type {string} */ a) => dig[a] ?? null) }));
    dig[l.id] = digest;
    return { ...l, digest, missing };
  });
}

/** The provider as it was before the change set (its staged changes undone), or null when the change set declares it new. @param {any} E @param {any[]} changes @param {string} id */
function providerBefore(E, changes, id) {
  const mine = changes.filter((ch) => ch.cap === id && (ch.kind === 'dependency' || ch.kind === 'port'));
  if (mine.some((ch) => ch.kind === 'dependency' && ch.verb === 'add')) return null;
  const list = (E.providers?.list ?? []).map((/** @type {any} */ x) => (x.id === id ? JSON.parse(JSON.stringify(x)) : x));
  let ports = (E.providers?.ports ?? []).map((/** @type {any} */ x) => (x.dependency === id ? JSON.parse(JSON.stringify(x)) : x));
  for (const ch of [...mine].reverse()) {
    if (ch.kind === 'port' && ch.verb === 'add') { ports = ports.filter((/** @type {any} */ p) => p.id !== ch.key); continue; }
    const item = ch.kind === 'dependency' ? list.find((/** @type {any} */ x) => x.id === id) : ports.find((/** @type {any} */ p) => p.id === ch.key);
    if (!item) continue;
    if (ch.verb === 'remove') { delete item._state; continue; }
    if (ch.verb === 'set' && ch.field) { const ks = ch.field.split('.'); let o = item; for (const k of ks.slice(0, -1)) o = o[k] ?? (o[k] = {}); o[ks[ks.length - 1]] = ch.before; }
  }
  return { E: { ...E, providers: { ...E.providers, list, ports } }, d: list.find((/** @type {any} */ x) => x.id === id) };
}

/**
 * What Submit admits author-provider with for one provider: every level of its chain in order, each with the digest it is stored against (none
 * when the provider is new) and the digest it is stored as, and which levels move. A release pinned moves its dependency and every level above it.
 * @param {any} E @param {any} D @param {string} id @param {any[]} changes
 * @returns {any}
 */
export function providerRequestOf(E, D, id, changes) {
  const d = (E.providers?.list ?? []).find((/** @type {any} */ x) => x.id === id);
  const now = d ? chainOf(E, D, d) : [];
  const before = providerBefore(E, changes, id);
  const was = before?.d ? chainOf(before.E, D, before.d) : null;
  const levels = now.map((l) => { const w = was?.find((x) => x.id === l.id) ?? null; return { id: l.id, n: l.n, word: l.word, glyph: l.glyph, about: l.about, digest: l.digest, expected: w?.digest ?? null, moved: !w || w.digest !== l.digest, missing: l.missing }; });
  return { contractId: D.authoring.catalogue['author-provider'].request, providerId: id, isNew: !was, levels };
}
