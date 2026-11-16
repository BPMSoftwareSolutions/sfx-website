// @ts-check
/**
 * The one generic comparison of a promotion (flight frontier-compose-promotion-20261115, plan section 3), measured
 * independently of the estate that performs it: the identity mapping over the identifiers a capability authority owns
 * (its capability id, scenario, operation and port ids, and the ids the DSL derives from them: inputId, eventId,
 * eventAuthority, outcomeId and the scenario name), its inverse applied to a promoted authority, JSON compared with object
 * keys canonicalized and array order kept, and the shared dependencies (contracts, port configurations, platforms)
 * measured unchanged. Nothing here names a capability: the source and target identities are the case's data.
 */

/** JSON with object keys in code-point order, arrays as given. @param {unknown} v @returns {string} */
export const canonical = (v) => (Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : v !== null && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(/** @type {any} */ (v)[k])}`).join(',')}}` : JSON.stringify(v));

/** The DSL naming rule: a scenario's name is its id with - as spaces, the first letter capitalized. @param {string} id */
const nameOf = (id) => id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, ' ');

/**
 * One id mapped: the source identity itself, or an id continuing it with '.' or '-', takes the target in its place;
 * any other source-owned id is prefixed with '<target>.'.
 * @param {string} source @param {string} target @returns {(id: string) => string}
 */
export const mapId = (source, target) => (id) => (id === source ? target : id.startsWith(`${source}.`) || id.startsWith(`${source}-`) ? target + id.slice(source.length) : `${target}.${id}`);

/**
 * The identity mapping of an authority under a target identity: {kind, source, target} for the capability, each scenario,
 * operation and port, as the estate's promotion reports it (composition-promotion-result.v1 mapping).
 * @param {any} doc @param {string} target
 */
export function identityMapping(doc, target) {
  const m = mapId(doc.capabilityId, target);
  /** @type {Map<string, {kind: string, source: string, target: string}>} */
  const out = new Map([[`capability|${doc.capabilityId}`, { kind: 'capability', source: doc.capabilityId, target }]]);
  const put = (/** @type {string} */ kind, /** @type {string | undefined} */ id) => { if (typeof id === 'string') out.set(`${kind}|${id}`, { kind, source: id, target: m(id) }); };
  for (const sc of doc.scenarios ?? []) {
    put('scenario', sc.scenarioId);
    for (const op of sc.operations ?? []) { put('operation', op.operationId); put('port', op.portId); }
    for (const b of sc.portBindings ?? []) put('port', b.portId);
  }
  return [...out.values()];
}

/**
 * An authority with its source-owned identifiers mapped by `m` (the members the DSL owns, nothing else: configurations,
 * contracts, statements, platforms and free text keep their values).
 * @param {any} doc @param {(id: string) => string} m
 */
export function mapAuthority(doc, m) {
  const d = structuredClone(doc);
  d.capabilityId = m(d.capabilityId);
  for (const sc of d.scenarios ?? []) {
    for (const k of ['scenarioId', 'inputId', 'eventId', 'eventAuthority', 'outcomeId']) if (typeof sc[k] === 'string') sc[k] = m(sc[k]);
    if (typeof sc.name === 'string' && typeof sc.scenarioId === 'string') sc.name = nameOf(sc.scenarioId);
    for (const op of sc.operations ?? []) for (const k of ['operationId', 'portId', 'scenarioId']) if (typeof op[k] === 'string') op[k] = m(op[k]);
    for (const b of sc.portBindings ?? []) if (typeof b.portId === 'string') b.portId = m(b.portId);
  }
  for (const r of d.routing ?? []) for (const k of ['fromScenario', 'toScenario']) if (typeof r[k] === 'string') r[k] = m(r[k]);
  return d;
}

/**
 * The inverse of the identity mapping applied to a promoted authority: each mapped id back to its source id (exact, from
 * the mapping itself, so no id is guessed), derived ids by the same rule.
 * @param {any} promoted @param {{kind: string, source: string, target: string}[]} mapping @param {string} source @param {string} target
 */
export function inverseAuthority(promoted, mapping, source, target) {
  const back = new Map(mapping.map((e) => [e.target, e.source]));
  /** @param {string} id */
  const inv = (id) => back.get(id) ?? (id === target ? source : id.startsWith(`${target}.`) || id.startsWith(`${target}-`) ? source + id.slice(target.length) : id);
  return mapAuthority(promoted, inv);
}

/** Shared dependencies an authority declares: contracts, each port's platform and configuration, in order. @param {any} doc */
export const sharedOf = (doc) => ({
  contracts: doc.contracts ?? [],
  bindings: (doc.scenarios ?? []).flatMap((/** @type {any} */ sc) => (sc.portBindings ?? []).map((/** @type {any} */ b) => ({ platform: b.platformCapabilityId, configuration: b.configuration }))),
  operations: (doc.scenarios ?? []).flatMap((/** @type {any} */ sc) => (sc.operations ?? []).map((/** @type {any} */ op) => op.kind)),
});

/**
 * The comparison of a promoted (installed or compiled) authority with its source: equal after the inverse mapping, and
 * the shared dependencies measured unchanged.
 * @param {any} source @param {any} promoted @param {string} target @param {{kind: string, source: string, target: string}[]} [mapping]
 */
export function compareAuthorities(source, promoted, target, mapping = identityMapping(source, target)) {
  const restored = inverseAuthority(promoted, mapping, source.capabilityId, target);
  const equal = canonical(restored) === canonical(source);
  const shared = canonical(sharedOf(promoted)) === canonical(sharedOf(source));
  /** @type {string[]} */
  const differences = [];
  if (!equal) {
    const a = flatten(restored), b = flatten(source);
    for (const [p, v] of a) if (b.get(p) !== v) differences.push(p);
    for (const p of b.keys()) if (!a.has(p)) differences.push(p);
  }
  return { equal, sharedUnchanged: shared, identityOwned: promoted.capabilityId === target, mapped: mapping.length, differences: differences.slice(0, 20) };
}

/** Path -> canonical leaf value. @param {unknown} v @param {string} [p] @param {Map<string, string>} [out] */
function flatten(v, p = '', out = new Map()) {
  if (Array.isArray(v)) v.forEach((x, i) => flatten(x, `${p}/${i}`, out));
  else if (v !== null && typeof v === 'object') for (const k of Object.keys(v)) flatten(/** @type {any} */ (v)[k], `${p}/${k}`, out);
  else out.set(p, JSON.stringify(v));
  return out;
}
