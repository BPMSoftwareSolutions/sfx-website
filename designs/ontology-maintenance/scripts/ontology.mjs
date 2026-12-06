// @ts-check
/**
 * Lays the ontology maintenance design's documents out, with no code per screen and no words of its own: every check is data
 * (data/checks/checks.json), every word a screen says is the surface's (data/surface/surface.json), and the documents carry ids, values and states only.
 *
 *   node designs/ontology-maintenance/scripts/ontology.mjs --read <dir> [--environment <label>]
 *     lays out what a kept read holds (scripts/capture.mjs, or the review of 2026-12-05's own read): the review with every check's findings,
 *     the status vocabulary and the classification (data/review); the drawn declarations with their five levels, the providers and the version
 *     families (data/subjects); the graphs the explorer and the relationships draw, laid out (data/graphs); then the trends, as below.
 *   node designs/ontology-maintenance/scripts/ontology.mjs [--check]
 *     lays the trend charts out from the review and the earlier reviews (data/checks/history.json) into data/graphs, and the identity map the
 *     pages light their current part by (data/surface/select.json); with --check, writes nothing and says which differs from what is kept (no
 *     estate, no kept read: the design's check runs it).
 *
 * A kept read is the catalogue (circuits.json), the declarations read in full (details/<id>.json), the log of every read (sample-log.json) and,
 * where it was read, the estate topology (topology.json). Nothing of a declaration is copied whole: a document holds what a screen draws of it,
 * named by its identity and definition digest.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const write = (/** @type {string} */ rel, /** @type {unknown} */ doc) => {
  const file = path.join(DESIGN, 'data', rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(doc, null, 1)}\n`);
};
/** A template's `{name}` filled from a record; a name the record lacks stays as it is. @param {string} t @param {Record<string, any>} r */
const fill = (t, r) => t.replace(/\{([a-zA-Z_]+)\}/g, (m, k) => (r[k] === undefined || r[k] === null ? m : String(r[k])));
const tally = (/** @type {string[]} */ xs) => { /** @type {Map<string, number>} */ const m = new Map(); for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1); return m; };
const empty = (/** @type {unknown} */ v) => v === undefined || v === null || (typeof v === 'string' && !v.trim());
const short = (/** @type {string|undefined} */ d) => (d ? `${d.replace(/^sha256:/, '').slice(0, 12)}` : null);
const SEVERITY = ['danger', 'warn', 'info'];
const LEVELS = ['identity', 'affordance', 'scenario', 'execution', 'physical'];
/** What a page's address names a thing by: its ID, in lower case, with no dot or underscore (sda-embodiment-plan-port.v1 is sda-embodiment-plan-port-v1). */
export const keyOf = (/** @type {string} */ id) => id.toLowerCase().replace(/[._]/g, '-');

// ---------------------------------------------------------------------------------------------------------------------------- the read

/** @param {string} dir */
function readKept(dir) {
  const catalogue = /** @type {any[]} */ (json(path.join(dir, 'circuits.json')));
  /** @type {Record<string, any>} */
  const details = {};
  for (const f of fs.readdirSync(path.join(dir, 'details')).filter((n) => n.endsWith('.json')).sort()) details[path.basename(f, '.json')] = json(path.join(dir, 'details', f));
  const rawLog = fs.existsSync(path.join(dir, 'sample-log.json')) ? json(path.join(dir, 'sample-log.json')) : [];
  /** @type {{id: string, status: number|string, code?: string}[]} */
  const log = (Array.isArray(rawLog) ? rawLog : rawLog.reads ?? []).filter((/** @type {any} */ l) => l.id).map((/** @type {any} */ l) => ({ id: l.id, status: l.status ?? 'unread', code: l.code ?? (/"code":"([A-Z_]+)"/.exec(l.error ?? '')?.[1]) }));
  const topology = fs.existsSync(path.join(dir, 'topology.json')) ? json(path.join(dir, 'topology.json')) : null;
  const readAt = Object.values(details).map((d) => d.readAt).filter(Boolean).sort()[0] ?? null;
  return { catalogue, details, log, topology, readAt, host: Array.isArray(rawLog) ? null : rawLog.host ?? null };
}

/** A declaration read's rows of a set: the rows it holds (a summary row counts, an EMPTY row does not). @param {any} d @param {string} k */
const rows = (d, k) => { const v = d?.sets?.[k]; const r = Array.isArray(v) ? v : v?.rows ?? []; return /** @type {any[]} */ (r).filter((x) => x.row_state !== 'EMPTY'); };
const story = (/** @type {any} */ e) => { try { return JSON.parse(e?.userStory || '{}'); } catch { return {}; } };

/** Every record the checks run over, by what they run over. @param {ReturnType<typeof readKept>} K @param {any} C */
function recordsOf(K, C) {
  const domains = C.domains.map((/** @type {any} */ d) => ({ ...d, re: new RegExp(d.matches) }));
  const domainOf = (/** @type {string} */ id) => domains.find((/** @type {any} */ d) => d.re.test(id))?.id ?? null;
  const fixture = new RegExp(C.fixtures);
  const entries = K.catalogue.map((e) => {
    const s = story(e);
    return {
      key: e.capabilityId, id: e.capabilityId, owner: e.capabilityId, namespace: e.namespaceId, product: e.namespaceId === 'sidefx:capabilities',
      name: e.name ?? null, mode: e.mode ?? null, promise: e.promise ?? null, intent: s.intent ?? null, actor: s.actor ?? null, outcome: s.outcome ?? null,
      words: [s.intent, s.outcome, e.promise].filter(Boolean).join('\n'), circuitAvailable: e.circuitAvailable, scenarios: e.scenarioCount ?? 0,
      root: e.declaredRootScenarioId ?? null, digest: e.definitionDigest ?? null, domain: domainOf(e.capabilityId),
    };
  });
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const read = Object.values(K.details).filter((d) => d.status === 'READ');
  const declarations = read.map((d) => {
    const sum = rows(d, 'capability_summary')[0] ?? {}, vs = rows(d, 'capability_intent').filter((r) => r.field === 'variant');
    return { key: d.capabilityId, id: d.capabilityId, owner: d.capabilityId, classified: vs.length > 0 && vs.every((v) => v.classification), ownFeature: sum.feature_id === d.capabilityId, generations: sum.definition_generations ?? null };
  });
  /** @type {Record<string, any[]>} */
  const sets = {};
  const setOf = (/** @type {string} */ k) => (sets[k] ??= read.flatMap((d) => rows(d, k).filter((r) => r.row_state === 'ROW' || r.row_kind || r.row_state === undefined).map((r) => ({ ...r, owner: d.capabilityId }))));
  for (const r of setOf('provider_conformance')) r.key = r.subject;
  for (const r of setOf('providers')) { r.key = r.provider_id; r.fixture = fixture.test(r.provider_id); }
  sets.variants = read.flatMap((d) => rows(d, 'capability_intent').filter((r) => r.field === 'variant').map((r) => ({ key: r.value, value: r.value, classification: r.classification, lowercase: r.value !== r.value.toUpperCase(), owner: d.capabilityId })));
  // Mechanics: the platform capabilities the sampled operations run on, with their use and what the catalogue declares of them.
  const ops = read.flatMap((d) => rows(d, 'execution_operations').filter((o) => o.row_state === 'ROW').map((o) => ({ ...o, owner: d.capabilityId })));
  const provs = setOf('providers');
  /** @type {Map<string, any>} */
  const mech = new Map();
  for (const o of ops) if (o.platform_capability_id) {
    const m = mech.get(o.platform_capability_id) ?? { ops: 0, callers: new Set() };
    m.ops += 1; m.callers.add(o.owner); mech.set(o.platform_capability_id, m);
  }
  const mechanics = [...mech].map(([id, m]) => {
    const e = byId[id] ?? {}, l = K.log.find((x) => x.id === id), through = new Set(provs.filter((p) => String(p.platform_capabilities ?? '').split(',').includes(id)).map((p) => p.provider_id));
    const missing = [['name', e.name], ['mode', e.mode], ['story', e.intent], ['scenario', e.scenarios]].filter(([, v]) => empty(v) || v === 0).map(([k]) => k);
    return { key: id, id, owner: id, owners: [...m.callers], operations: m.ops, callers: m.callers.size, providers: through.size, fixtures: [...through].filter((p) => fixture.test(p)).length, declared: missing.length === 0, missing, readStatus: l?.status ?? null, readCode: l?.code ?? null };
  });
  // The status vocabulary: the capital words of every outcome, but the stop words.
  const stop = new Set(C.vocabulary.stop), token = new RegExp(C.vocabulary.token, 'g');
  const termUses = tally(entries.flatMap((e) => [...new Set([...(e.outcome ?? '').matchAll(token)].map((m) => m[1]).filter((t) => !stop.has(t)))]));
  const terms = [...termUses].map(([t, uses]) => ({ key: t, term: t, uses }));
  const T = K.topology;
  const topology = T ? [{ key: 'topology', capabilities: T.summary?.capabilities ?? T.capabilities?.length ?? 0, total: T.summary?.capabilityTotal ?? entries.length, relationships: T.summary?.relationships ?? 0, truncated: Boolean(T.truncated) }] : [];
  return { entries, byId, declarations, sets, mechanics, terms, topology, ops, provs, read, fixture, domains };
}

/** Whether a record holds a check's condition. @param {any} p @param {any} r @returns {boolean} */
function holds(p, r) {
  if (p.all) return p.all.every((/** @type {any} */ q) => holds(q, r));
  if (p.any) return p.any.some((/** @type {any} */ q) => holds(q, r));
  if (p.not) return !holds(p.not, r);
  const v = r[p.field];
  if ('is' in p) return v === p.is;
  if ('empty' in p) return empty(v) === p.empty;
  if ('matches' in p) return typeof v === 'string' && new RegExp(p.matches, 'i').test(v);
  if ('differs' in p) return !empty(v) && v !== r[p.differs];
  throw new Error(`a check's condition names no test: ${JSON.stringify(p)}`);
}

/** Every check run over its records: what it finds, its subject (a drawn one first), its line, evidence and repair. @param {any} C @param {any} R @param {Record<string, string[]>} drawn */
function findingsOf(C, R, drawn) {
  return C.rules.map((/** @type {any} */ rule) => {
    const over = rule.over.startsWith('rows:') ? R.sets[rule.over.slice(5)] ?? [] : R[rule.over];
    if (!over) throw new Error(`check ${rule.id} runs over ${rule.over}, which the read has no records of`);
    const base = rule.of ? over.filter((/** @type {any} */ r) => holds(rule.of, r)) : over;
    const hits = base.filter((/** @type {any} */ r) => holds(rule.where, r));
    /** @type {Map<string, any>} */
    const byKey = new Map();
    for (const h of hits) { const k = byKey.get(h.key) ?? { ...h, id: h.key, hits: 0, ownerSet: new Set() }; k.hits += 1; for (const o of [].concat(h.owners ?? h.owner)) k.ownerSet.add(o); byKey.set(h.key, k); }
    const keys = [...byKey.values()].map((k) => ({ ...k, owners: k.ownerSet.size, callers: k.callers ?? k.ownerSet.size, ownerSet: undefined }));
    const inDrawn = (/** @type {string} */ id) => (rule.repair.in ? (drawn[rule.repair.in] ?? []).includes(id) : false);
    keys.sort((a, b) => Number(inDrawn(b.id)) - Number(inDrawn(a.id)) || Number(Boolean(b.fixture)) - Number(Boolean(a.fixture)) || (b[rule.subject] ?? b.hits) - (a[rule.subject] ?? a.hits) || a.id.localeCompare(b.id));
    const subject = keys[0] ?? null;
    const owners = new Set(hits.flatMap((/** @type {any} */ h) => [].concat(h.owners ?? h.owner)));
    const facts = { ...(subject ?? {}), n: hits.length, of: base.length, keys: keys.length, owners: owners.size, sampled: R.declarations.length, fixtures: keys.filter((k) => k.fixture).length };
    const query = subject && rule.repair.query && (!rule.repair.in || inDrawn(subject.id)) ? fill(rule.repair.query, { ...subject, id: keyOf(subject.id), value: subject.value && keyOf(subject.value) }) : '';
    return {
      id: rule.id, level: rule.level, severity: rule.severity, scope: rule.scope, found: hits.length > 0,
      n: hits.length, of: base.length, line: fill(rule.line, facts),
      subject: subject ? subject.id : null,
      alert: rule.alert && subject && !empty(subject[rule.alert.when]) ? fill(rule.alert.words, facts) : null,
      evidence: (rule.evidence ?? []).map((/** @type {any} */ e) => ({ label: e.label, value: fill(e.value, facts) })),
      missing: rule.missing && subject ? subject[rule.missing] ?? [] : [],
      members: keys.slice(0, C.drawn.members).map((k) => k.id), more: Math.max(0, keys.length - C.drawn.members),
      repair: { href: `${rule.repair.workspace}${query ? `?${query}` : ''}`, label: rule.repair.label, glyph: rule.repair.glyph }, opens: Boolean(query),
      hits: [...owners],
    };
  }).sort((/** @type {any} */ a, /** @type {any} */ b) => Number(b.found) - Number(a.found) || SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity) || b.n - a.n);
}

// ---------------------------------------------------------------------------------------------------------------------------- documents

/** A drawn declaration: its catalogue entry, its five levels with each level's state from the checks, and what the screens draw of its parts. */
function declarationOf(/** @type {string} */ id, /** @type {any} */ K, /** @type {any} */ R, /** @type {any} */ C, /** @type {any[]} */ findings) {
  const e = R.byId[id] ?? {}, d = K.details[id], mech = R.mechanics.find((/** @type {any} */ m) => m.id === id), log = K.log.find((/** @type {any} */ l) => l.id === id);
  const sum = d ? rows(d, 'capability_summary')[0] ?? {} : {};
  const lvl = (/** @type {number} */ n) => (d ? rows(d, 'capability_semantic_levels').find((l) => l.level === n)?.content ?? null : null);
  const root = d ? rows(d, 'scenarios').find((s) => s.is_root) ?? rows(d, 'scenarios')[0] : null;
  const variants = d ? rows(d, 'capability_intent').filter((r) => r.field === 'variant').map((r) => ({ value: r.value, classification: r.classification ?? null })) : [];
  const ops = d ? rows(d, 'execution_operations').filter((o) => o.row_state === 'ROW') : [];
  const providers = d ? rows(d, 'providers').filter((p) => p.row_state === 'ROW') : [];
  const contracts = d ? rows(d, 'contracts').filter((c) => c.row_state === 'ROW') : [];
  const fx = R.fixture;
  const through = mech ? [...new Set(R.provs.filter((/** @type {any} */ p) => String(p.platform_capabilities ?? '').split(',').includes(id)).map((/** @type {any} */ p) => p.provider_id))] : [];
  const fact = (/** @type {string} */ fid, /** @type {unknown} */ v) => ({ id: fid, value: empty(v) ? null : String(v), state: empty(v) ? 'missing' : 'ok' });
  const facts = {
    identity: [fact('namespace', e.namespace), fact('name', e.name), fact('mode', e.mode), fact('feature', sum.feature_id ?? (d ? null : undefined) ?? null), fact('digest', short(e.digest)), fact('generations', sum.definition_generations)],
    affordance: [fact('actor', e.actor), fact('intent', e.intent), fact('outcome', e.outcome), fact('promise', e.promise), fact('classified', d ? `${variants.filter((v) => v.classification).length} / ${variants.length}` : null)],
    scenario: [fact('scenario', root?.scenario_name ?? null), fact('given', root?.given), fact('when', root?.when), fact('then', root?.then)],
    execution: mech
      ? [fact('operations', mech.operations), fact('callers', mech.callers), fact('read', log ? `HTTP ${log.status}${log.code ? ` · ${log.code}` : ''}` : null)]
      : [fact('operations', ops.length), fact('ports', sum.ports), fact('mechanics', [...new Set(ops.map((o) => o.platform_capability_id).filter(Boolean))].join(', ')), fact('authority', rows(d, 'scenario_events')[0]?.execution_authority_id)],
    physical: mech
      ? [fact('providers', through.length), fact('fixtures', through.filter((p) => fx.test(p)).length)]
      : [fact('providers', providers.length), fact('roleless', providers.filter((p) => !p.provider_role).length), fact('fixtures', providers.filter((p) => fx.test(p.provider_id)).length)],
  };
  if (mech) for (const f of facts.execution) if (f.id === 'read' && log && log.status !== 200) f.state = 'danger';
  const hitBy = findings.filter((f) => f.hits.includes(id) || f.subject === id || (f.id === 'mechanic-undeclared' && ops.some((o) => o.platform_capability_id === f.subject)));
  // A check that finds this declaration marks the values it faults: for a check over its words, only the values that hold its pattern.
  for (const f of hitBy) {
    const rule = C.rules.find((/** @type {any} */ r) => r.id === f.id), all = Object.values(facts).flat();
    for (const fid of rule.facts ?? []) for (const x of all.filter((y) => y.id === fid && y.state !== 'missing')) {
      if (rule.where.field === 'words' && rule.where.matches && !new RegExp(rule.where.matches, 'i').test(x.value ?? '')) continue;
      if (f.severity !== 'info') x.state = f.severity;
    }
  }
  const sampled = Boolean(d) || Boolean(mech);
  const levels = LEVELS.map((L, i) => {
    const ruled = C.rules.filter((/** @type {any} */ r) => r.level === L && r.scope !== 'topology' && (r.scope === 'catalogue' || sampled));
    // A notice holds for the whole estate (circuitAvailable is false everywhere), so it never colours one declaration's level.
    const hit = hitBy.filter((f) => f.level === L && f.severity !== 'info').sort((a, b) => SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity));
    const missing = facts[/** @type {keyof typeof facts} */ (L)].filter((f) => f.state === 'missing' && !['feature', 'generations', 'classified', 'mechanics', 'authority', 'scenario'].includes(f.id));
    const absent = missing.length >= 2 || (L === 'scenario' && !root);
    const state = absent ? 'missing' : hit[0] ? hit[0].severity : ruled.length ? 'ok' : 'unchecked';
    return { id: L, key: `${keyOf(id)}-${L}`, n: i + 1, content: lvl(i + 1), state, rule: absent ? null : hit[0]?.id ?? null, rules: hitBy.filter((f) => f.level === L).map((f) => f.id), facts: facts[/** @type {keyof typeof facts} */ (L)] };
  });
  // What the declaration's own read says, beside the draft: its scenario, the details read, who calls it and what it runs.
  const evidence = [
    { id: 'scenario', value: root?.scenario_name ?? null, state: root ? 'ok' : 'missing' },
    { id: 'reader', value: d ? 'HTTP 200' : `HTTP ${log?.status ?? '—'}`, state: d ? 'ok' : 'danger' },
    ...(mech ? [{ id: 'callers', value: String(mech.callers), state: 'plain' }, { id: 'operations', value: String(mech.operations), state: 'plain' }]
      : [{ id: 'conformance', value: sum.conformance_status ?? null, state: sum.violations_refuse ? 'danger' : sum.violations_warn ? 'warn' : 'ok' }, { id: 'operations', value: String(ops.length), state: 'plain' }, { id: 'providers', value: String(providers.length), state: 'plain' }]),
  ];
  const objects = d ? {
    scenario: rows(d, 'scenarios').map((s) => s.scenario_id),
    input: rows(d, 'scenario_inputs').map((s) => s.input_id),
    event: rows(d, 'scenario_events').map((s) => s.event_id),
    outcome: rows(d, 'scenario_outputs').map((s) => s.outcome_id),
    contract: [...new Set(contracts.map((c) => c.contract_id))],
    authority: [...new Set(rows(d, 'scenario_events').map((s) => s.execution_authority_id).filter(Boolean))],
    port: [...new Set(rows(d, 'ports').map((p) => p.port_id))],
    provider: providers.map((p) => p.provider_id),
  } : {};
  const unresolved = new Set(d ? rows(d, 'provider_conformance').filter((r) => r.row_kind === 'VIOLATION').map((r) => r.subject) : []);
  return {
    id, key: keyOf(id), namespace: e.namespace ?? null, kind: mech ? 'mechanic' : 'capability', digest: e.digest ?? null, evidence,
    read: { status: d ? 200 : log?.status ?? 'unread', code: d ? null : log?.code ?? null, version: d?.capabilityVersionPk ?? null, model: d?.estateModelPk ?? null, at: d?.readAt ?? null },
    scenario: root ? { id: root.scenario_id, name: root.scenario_name, given: root.given, when: root.when, then: root.then, variants } : null,
    conformance: d ? { status: sum.conformance_status ?? null, refuse: sum.violations_refuse ?? 0, warn: sum.violations_warn ?? 0, violations: rows(d, 'provider_conformance').filter((r) => r.row_kind === 'VIOLATION').map((r) => ({ code: r.code, subject: r.subject, severity: r.severity, rule: r.dim_key })) } : null,
    levels,
    operations: ops.map((o) => ({ n: o.ordinal, id: o.operation_id, kind: o.operation_kind, port: o.port_id ?? null, mechanic: o.platform_capability_id ?? null, overlay: o.provider_overlay_id ?? null })),
    providers: (mech ? through.map((p) => ({ provider_id: p, reference_kinds: 'PLATFORM', provider_role: null })) : providers).map((/** @type {any} */ p) => ({ id: p.provider_id, kind: String(p.reference_kinds ?? '').toLowerCase() || null, role: p.provider_role ?? null, fixture: fx.test(p.provider_id) })),
    contracts: contracts.map((c) => ({ role: c.contract_role, id: c.contract_id, state: c.reference_state === 'RESOLVED' && c.schema_reference_state === 'RESOLVED' ? 'ok' : 'danger' })),
    // The semantic objects it declares, by kind, with how many and which; a kind holding an object the estate refuses is marked.
    objects: Object.entries(objects).map(([kind, ids]) => ({ kind, n: ids.length, ids, state: ids.some((i) => unresolved.has(i)) ? 'danger' : 'ok' })),
    usage: mech ? { operations: mech.operations, callers: mech.callers, capabilities: mech.owners.slice().sort().slice(0, C.drawn.members), more: Math.max(0, mech.owners.length - C.drawn.members) } : null,
  };
}

/** The status vocabulary: every word with its uses, the near-synonym sets, and the statuses a check finds slipping, each with its scenario. */
function vocabularyOf(/** @type {any} */ K, /** @type {any} */ R, /** @type {any} */ C, /** @type {any[]} */ findings) {
  const classes = (/** @type {string} */ t) => { const vs = R.sets.variants.filter((/** @type {any} */ v) => v.value === t); return { success: vs.filter((/** @type {any} */ v) => v.classification === 'success').length, failure: vs.filter((/** @type {any} */ v) => v.classification === 'failure').length, sampled: vs.length }; };
  const uses = Object.fromEntries(R.terms.map((/** @type {any} */ t) => [t.term, t.uses]));
  const slip = findings.find((f) => f.id === 'status-slip');
  const slips = R.sets.variants.filter((/** @type {any} */ v) => holds(C.rules.find((/** @type {any} */ r) => r.id === 'status-slip').where, v));
  const reviewOf = (/** @type {any} */ v) => {
    const d = K.details[v.owner], root = rows(d, 'scenarios').find((s) => s.is_root) ?? rows(d, 'scenarios')[0];
    return { term: v.value, key: keyOf(v.value), capability: v.owner, classification: v.classification, uses: uses[v.value] ?? uses[v.value.toUpperCase()] ?? 0, scenario: root ? { name: root.scenario_name, given: root.given, when: root.when, then: root.then } : null, variants: rows(d, 'capability_intent').filter((r) => r.field === 'variant').map((r) => ({ value: r.value, classification: r.classification ?? null })) };
  };
  const reviews = Object.fromEntries(slips.map((/** @type {any} */ v) => [keyOf(v.value), reviewOf(v)]));
  const entry = (/** @type {string} */ t) => ({ term: t, key: keyOf(t), uses: uses[t] ?? 0, ...classes(t), review: reviews[keyOf(t)] ? 'check' : classes(t).sampled ? 'inspect' : 'compare' });
  const sets = C.vocabulary.sets.map((/** @type {any} */ s) => ({ id: s.id, label: s.label, terms: s.terms.map(entry) }));
  sets.push({ id: C.vocabulary.exceptions.id, label: C.vocabulary.exceptions.label, terms: slips.map((/** @type {any} */ v) => entry(v.value)) });
  const keys = sets.flatMap((s) => s.terms.map((/** @type {any} */ t) => t.key));
  if (new Set(keys).size !== keys.length) throw new Error(`two status words share a key: ${keys.join(', ')}`);
  return { distinct: R.terms.length, single: R.terms.filter((/** @type {any} */ t) => t.uses === 1).length, capabilities: R.entries.length, rule: slip?.id ?? null, sets, terms: Object.fromEntries(sets.flatMap((s) => s.terms.map((/** @type {any} */ t) => [t.key, { ...t, set: s.id }]))), reviews };
}

/** A version family: the base and every -vN, what each says, and what differs between them. */
function familyOf(/** @type {string} */ base, /** @type {any} */ K, /** @type {any} */ R, /** @type {any} */ C) {
  const tmpl = new RegExp(C.rules.find((/** @type {any} */ r) => r.id === 'template-text').where.matches);
  const members = R.entries.filter((/** @type {any} */ e) => e.id === base || (e.id.startsWith(`${base}-v`) && /^\d+$/.test(e.id.slice(base.length + 2))))
    .map((/** @type {any} */ e) => ({ v: e.id === base ? 0 : Number(e.id.slice(base.length + 2)), id: e.id, name: e.name, intent: e.intent, promise: e.promise, outcome: e.outcome, digest: short(e.digest), generations: K.details[e.id] ? rows(K.details[e.id], 'capability_summary')[0]?.definition_generations ?? null : null }))
    .sort((/** @type {any} */ a, /** @type {any} */ b) => a.v - b.v);
  // The ID without a suffix is the family's first version where no -v1 stands beside it.
  if (members[0]?.v === 0 && !members.some((/** @type {any} */ m) => m.v === 1)) members[0].v = 1;
  const top = Math.max(...members.map((/** @type {any} */ m) => m.v));
  const gaps = Array.from({ length: top }, (_, i) => i + 1).filter((v) => !members.some((/** @type {any} */ m) => m.v === v));
  for (const m of members) {
    m.flags = [
      ...(m.name && m.name !== m.id ? [{ id: 'name-mismatch', with: m.name }] : []),
      ...members.filter((/** @type {any} */ o) => o !== m && o.intent && o.intent === m.intent).slice(0, 1).map((/** @type {any} */ o) => ({ id: 'same-intent', with: o.id })),
      ...(tmpl.test(`${m.intent ?? ''} ${m.promise ?? ''}`) ? [{ id: 'template', with: null }] : []),
      ...(/run [0-9a-f]{8}/.test(m.intent ?? '') ? [{ id: 'run-tied', with: /run ([0-9a-f]{8})/.exec(m.intent)?.[1] ?? null }] : []),
      ...(R.byId[m.intent ?? ''] ? [{ id: 'intent-is-id', with: m.intent }] : []),
    ];
    m.state = m.flags.length ? 'warn' : 'ok';
  }
  const calls = R.ops.filter((/** @type {any} */ o) => members.some((/** @type {any} */ m) => m.id === o.target_scenario_id || m.id === o.provider_overlay_id));
  const pair = members.filter((/** @type {any} */ m) => m.flags.some((/** @type {any} */ f) => f.id === 'same-intent' || f.id === 'name-mismatch')).map((/** @type {any} */ m) => m.v);
  // What the comparison draws of a version, field by field: the value, its state and the flag that marks it, where one does.
  const flagOf = (/** @type {any} */ m, /** @type {string[]} */ ids) => m.flags.find((/** @type {any} */ f) => ids.includes(f.id))?.id ?? null;
  const cell = (/** @type {string | null} */ value, /** @type {string | null} */ flag) => ({ value, state: flag ? 'warn' : value ? 'ok' : 'missing', flag });
  const cellsOf = (/** @type {any} */ m) => {
    const n = calls.filter((/** @type {any} */ o) => o.target_scenario_id === m.id || o.provider_overlay_id === m.id).length;
    return {
      name: cell(m.name ?? null, flagOf(m, ['name-mismatch'])), intent: cell(m.intent ?? null, flagOf(m, ['template', 'same-intent', 'run-tied', 'intent-is-id'])),
      promise: cell(m.promise ?? null, flagOf(m, ['template'])), digest: cell(m.digest ?? null, null),
      // No sampled operation calling a version does not say nothing calls it: the sample is a sample.
      callers: n ? { value: String(n), state: 'ok', flag: null } : { value: null, state: 'unverified', flag: null },
    };
  };
  const gapCells = Object.fromEntries(['name', 'intent', 'promise', 'digest', 'callers'].map((f) => [f, { value: null, state: 'gap', flag: null }]));
  // Every version up to the newest, a gap drawn as one: the lineage the page draws, each a box a person picks for the comparison.
  const lineage = Array.from({ length: top }, (_, i) => { const m = members.find((/** @type {any} */ x) => x.v === i + 1); return m ? { v: m.v, key: `v${m.v}`, id: m.id, state: m.state, cells: cellsOf(m) } : { v: i + 1, key: `v${i + 1}`, id: null, state: 'gap', cells: gapCells }; });
  return { id: base, lineage, byV: Object.fromEntries(lineage.map((m) => [m.key, m])), gaps: gaps.map((v) => `v${v}`), calls: calls.length, known: calls.length > 0, compare: (pair.length >= 2 ? pair.slice(0, 2) : members.slice(-2).map((/** @type {any} */ m) => m.v)).map((v) => `v${v}`) };
}

/** The proposed taxonomy: every product capability in the domain its ID places it in, in groups by first word, in pages. */
function classificationOf(/** @type {any} */ R, /** @type {any} */ C, /** @type {any} */ S) {
  const prod = R.entries.filter((/** @type {any} */ e) => e.product);
  const page = (/** @type {string[]} */ ids) => Array.from({ length: Math.ceil(ids.length / C.drawn.page) }, (_, i) => ids.slice(i * C.drawn.page, (i + 1) * C.drawn.page));
  const domain = (/** @type {string|null} */ id, /** @type {string} */ label) => {
    const ids = prod.filter((/** @type {any} */ e) => e.domain === id).map((/** @type {any} */ e) => e.id).sort();
    const groups = [...tally(ids.map((i) => i.split('-')[0]))].filter(([, n]) => n >= C.drawn.subgroup).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([g, n]) => ({ id: g, size: n }));
    // Each page by its number as the address carries it, with the pages before and after it, so a page links to its neighbours.
    const pages = page(ids);
    return { id: id ?? 'unassigned', label, size: ids.length, groups, count: pages.length, pages: Object.fromEntries(pages.map((ids, i) => [String(i + 1), { n: i + 1, ids, prev: i ? i : null, next: i + 1 < pages.length ? i + 2 : null }])) };
  };
  return {
    product: prod.length, unplaced: prod.filter((/** @type {any} */ e) => !e.domain).length, words: new Set(prod.map((/** @type {any} */ e) => e.id.split('-')[0])).size,
    domains: [...C.domains.map((/** @type {any} */ d) => domain(d.id, d.label)).filter((/** @type {any} */ d) => d.size), domain(null, S.words.unassigned)],
    digests: Object.fromEntries(prod.map((/** @type {any} */ e) => [e.id, short(e.digest)])),
    actors: [...tally(R.entries.map((/** @type {any} */ e) => e.actor).filter(Boolean))].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([a, n]) => ({ id: a, uses: n })),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------- graphs

/** Where a node of a graph opens: the explorer, a declaration or a provider the design draws, else nowhere. @type {(id: string) => string | null} */
let linkOf = () => null;

/** Node and edge geometry for a graph of columns, in the drawing's own units; each node with where it opens, each edge's label with its box. @param {{ id: string, title: string, cols: any[][], edges: any[] }} g */
function layOut(g) {
  const W = 300, H = 86, GX = 120, GY = 34, PAD = 30, LW = 96, LH = 22;
  const height = Math.max(...g.cols.map((c) => c.length)) * (H + GY) - GY + PAD * 2;
  /** @type {Record<string, any>} */
  const at = {};
  const nodes = g.cols.flatMap((col, ci) => col.map((n, ri) => {
    const x = PAD + ci * (W + GX), y = PAD + (height - PAD * 2 - (col.length * (H + GY) - GY)) / 2 + ri * (H + GY);
    return (at[n.id] = { ...n, to: n.kind === 'more' ? null : linkOf(n.id), x, y, w: W, h: H });
  }));
  // An edge's label is drawn once for every target and kind, so edges that meet at one node do not stack their words.
  const named = new Set();
  const edges = g.edges.filter((e) => at[e.from] && at[e.to]).map((e) => ({ ...e, named: !named.has(`${e.to} ${e.label}`) && Boolean(named.add(`${e.to} ${e.label}`)) })).map((e) => {
    const a = at[e.from], b = at[e.to];
    if (a.x === b.x) { // the same column: a dashed hint down the side
      const x = a.x + W, y1 = a.y + H / 2, y2 = b.y + H / 2;
      return { ...e, d: `M ${x} ${y1} C ${x + 60} ${y1} ${x + 60} ${y2} ${x} ${y2}`, lx: x + 46, ly: (y1 + y2) / 2, bx: x + 46 - LW / 2, by: (y1 + y2) / 2 - LH / 2 };
    }
    const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2, mx = (x1 + x2) / 2;
    return { ...e, d: `M ${x1} ${y1} C ${mx} ${y1} ${mx} ${y2} ${x2 - 8} ${y2}`, lx: mx, ly: (y1 + y2) / 2, bx: mx - LW / 2, by: (y1 + y2) / 2 - LH / 2 };
  });
  // A hint between two nodes of one column curves out past the column, its label beside it: the drawing makes room for it.
  const hinted = edges.some((e) => at[e.from].x === at[e.to].x);
  const width = PAD * 2 + g.cols.length * W + (g.cols.length - 1) * GX + (hinted ? 60 + LW / 2 : 0);
  // The view box as the drawing's own words, so no number of it is written for a reader (1,200).
  return { id: g.id, title: g.title, width, height, box: `0 0 ${width} ${height}`, nodes, edges };
}

/**
 * The explorer's graph of a declaration, at one hop or two, following its incoming links or not: what it references, at two hops which other
 * sampled declarations reference the same, and following incoming links, the sampled capabilities that call it.
 */
function explorerOf(/** @type {string} */ id, /** @type {number} */ hops, /** @type {boolean} */ incoming, /** @type {any} */ K, /** @type {any} */ R, /** @type {any} */ C, /** @type {Set<string>} */ unresolved) {
  const few = (/** @type {string[]} */ ids, /** @type {string} */ kind, /** @type {any} */ look, /** @type {string} */ tag) => [...ids.slice(0, C.drawn.fanout).map((x) => ({ id: x, kind, ...look(x) })), ...(ids.length > C.drawn.fanout ? [{ id: `more:${tag}`, kind: 'more', tone: 'muted', tag: null, more: ids.length - C.drawn.fanout }] : [])];
  const listsOf = (/** @type {any} */ p) => String(p.platform_capabilities ?? '').split(',').filter(Boolean);
  const mech = K.details[id] ? null : R.mechanics.find((/** @type {any} */ m) => m.id === id);
  if (mech) {
    // A mechanic the details reader refuses: what names it is all there is to read, the providers that list it and the capabilities that run on it;
    // at two hops, the other mechanics those providers list or those callers run on.
    const callers = incoming ? few(mech.owners.slice().sort(), 'capability', () => ({ tone: 'capability', tag: 'caller' }), 'callers') : [];
    const through = [...new Set(R.provs.filter((/** @type {any} */ p) => listsOf(p).includes(id)).map((/** @type {any} */ p) => p.provider_id))].sort();
    const listed = few(through, 'provider', (/** @type {string} */ p) => ({ tone: R.fixture.test(p) ? 'warn' : 'provider', tag: R.fixture.test(p) ? 'roleless' : null }), 'providers');
    const centre = [{ id, kind: 'mechanic', tone: 'danger', tag: 'refused', focus: true }];
    const edges = [...callers.map((c) => ({ from: c.id, to: id, label: 'runs-on', tone: 'plain' })), ...listed.map((p) => ({ from: id, to: p.id, label: 'provides', tone: 'plain' }))];
    if (hops > 1) {
      // The other mechanics the same providers list and, following incoming links, the other mechanics its callers run on.
      const shown = listed.filter((p) => p.kind === 'provider').map((p) => p.id), calling = callers.filter((c) => c.kind === 'capability').map((c) => c.id);
      const lists = (/** @type {string} */ p, /** @type {string} */ m) => R.provs.some((/** @type {any} */ x) => x.provider_id === p && listsOf(x).includes(m));
      const runs = (/** @type {string} */ c, /** @type {string} */ m) => R.ops.some((/** @type {any} */ o) => o.owner === c && o.platform_capability_id === m);
      const others = [...new Set([...R.provs.filter((/** @type {any} */ p) => shown.includes(p.provider_id)).flatMap(listsOf), ...R.ops.filter((/** @type {any} */ o) => calling.includes(o.owner)).map((/** @type {any} */ o) => o.platform_capability_id).filter(Boolean)])].filter((m) => m !== id).sort().slice(0, C.drawn.fanout);
      for (const m of others) {
        centre.push({ id: m, kind: 'mechanic', tone: 'mechanic', tag: null });
        for (const pv of shown) if (lists(pv, m)) edges.push({ from: m, to: pv, label: 'provides', tone: 'plain' });
        for (const c of calling) if (runs(c, m)) edges.push({ from: c, to: m, label: 'runs-on', tone: 'plain' });
      }
    }
    return { ...layOut({ id: `explorer-${id}-${hops}-${incoming}`, title: id, cols: callers.length ? [callers, centre, listed] : [centre, listed], edges }), callers: mech.owners.length };
  }
  const d = K.details[id], ops = rows(d, 'execution_operations').filter((o) => o.row_state === 'ROW'), providers = rows(d, 'providers').filter((p) => p.row_state === 'ROW');
  const mechs = [...new Set(ops.map((o) => o.platform_capability_id).filter(Boolean))];
  const node = (/** @type {string} */ nid, /** @type {string} */ kind, /** @type {any} */ more = {}) => ({ id: nid, kind, tone: unresolved.has(nid) && kind === 'provider' ? 'danger' : kind === 'mechanic' ? 'mechanic' : kind === 'capability' ? 'capability' : 'provider', tag: unresolved.has(nid) && kind === 'provider' ? 'unresolved' : null, ...more });
  const overlays = providers.filter((p) => p.reference_kinds === 'OVERLAY').map((p) => p.provider_id);
  const platform = providers.filter((p) => p.reference_kinds !== 'OVERLAY');
  const right = [...overlays.map((p) => node(p, 'provider')), ...mechs.map((m) => node(m, 'mechanic'))];
  const edges = [...overlays.map((p) => ({ from: id, to: p, label: 'references', tone: unresolved.has(p) ? 'danger' : 'plain' })), ...mechs.map((m) => ({ from: id, to: m, label: 'runs-on', tone: 'plain' }))];
  // A provider whose ID is a mechanic's without its version: the similar name, drawn and unlinked.
  for (const p of overlays) { const m = R.mechanics.find((/** @type {any} */ x) => x.id.replace(/\.v\d+$/, '') === p); if (m && !mechs.includes(m.id)) { right.push(node(m.id, 'mechanic', { tag: 'similar' })); edges.push({ from: p, to: m.id, label: 'similar', tone: 'hint', dashed: true }); } else if (m) edges.push({ from: p, to: m.id, label: 'similar', tone: 'hint', dashed: true }); }
  const left = [node(id, 'capability', { focus: true })];
  // Following incoming links: the sampled capabilities that invoke it, or bind it as a provider.
  const calledBy = [...new Set(R.ops.filter((/** @type {any} */ o) => o.target_scenario_id === id || o.provider_overlay_id === id).map((/** @type {any} */ o) => o.owner))].sort();
  const callers = incoming ? few(calledBy, 'capability', () => ({ tone: 'capability', tag: 'caller' }), 'callers') : [];
  for (const c of callers) edges.push({ from: c.id, to: id, label: 'invokes', tone: 'plain' });
  if (hops > 1) {
    // At two hops: the other sampled capabilities that reference the same provider or run on the same mechanic, a few for each.
    /** @type {[string, string, string][]} */
    const peers = [];
    const share = (/** @type {string} */ target, /** @type {(d: any) => boolean} */ uses, /** @type {string} */ label) => { for (const other of R.read) if (other.capabilityId !== id && uses(other) && peers.filter((x) => x[1] === target).length < C.drawn.fanout) peers.push([other.capabilityId, target, label]); };
    for (const p of overlays) share(p, (o) => rows(o, 'providers').some((/** @type {any} */ x) => x.provider_id === p), 'references');
    for (const m of mechs) share(m, (o) => rows(o, 'execution_operations').some((/** @type {any} */ x) => x.platform_capability_id === m), 'runs-on');
    for (const [peer, t, label] of peers) { if (!left.some((n) => n.id === peer)) left.push(node(peer, 'capability')); edges.push({ from: peer, to: t, label, tone: unresolved.has(t) ? 'danger' : 'plain' }); }
  }
  // Providers a mechanic lists: a few, then how many more, so a mechanic that lists sixteen does not run off the page.
  /** @type {any[]} */
  const third = [];
  for (const m of mechs) {
    const listed = platform.filter((p) => String(p.platform_capabilities ?? '').split(',').includes(m));
    for (const p of listed.slice(0, C.drawn.fanout)) { if (!third.some((n) => n.id === p.provider_id)) third.push(node(p.provider_id, 'provider', { tone: R.fixture.test(p.provider_id) ? 'warn' : 'provider', tag: R.fixture.test(p.provider_id) ? 'roleless' : null })); edges.push({ from: m, to: p.provider_id, label: 'provides', tone: 'plain' }); }
    if (listed.length > C.drawn.fanout) { const more = `more:${m}`; third.push({ id: more, kind: 'more', tone: 'muted', tag: null, more: listed.length - C.drawn.fanout }); edges.push({ from: m, to: more, label: 'provides', tone: 'plain' }); }
  }
  const cols = [...(callers.length ? [callers] : []), left, right, ...(third.length ? [third] : [])];
  return { ...layOut({ id: `explorer-${id}-${hops}-${incoming}`, title: id, cols, edges }), callers: calledBy.length };
}

// ---------------------------------------------------------------------------------------------------------------------------- the trend

/** A trend chart, laid out: every review's value at its date, the measured ones solid and the illustrative ones hollow on a dashed line. */
export function chartOf(/** @type {any} */ measure, /** @type {any[]} */ points, /** @type {number} */ span) {
  const P = points.slice(-span), W = 760, H = 250, L = 52, R = 24, T = 18, B = 34, pw = W - L - R, ph = H - T - B;
  const top = Math.max(...P.map((p) => p.value), 1), step = [1, 2, 5, 10, 20, 25, 50, 100].find((s) => (top * 1.1) / s <= 7) ?? 100, max = Math.ceil((top * 1.1) / step) * step;
  const x = (/** @type {number} */ i) => L + (P.length === 1 ? pw / 2 : (pw * i) / (P.length - 1)), y = (/** @type {number} */ v) => T + ph - (ph * v) / max;
  const pts = P.map((p, i) => ({ x: Number(x(i).toFixed(1)), y: Number(y(p.value).toFixed(1)), value: p.value, label: p.label, basis: p.basis }));
  const segments = pts.slice(1).map((p, i) => ({ d: `M ${pts[i].x} ${pts[i].y} L ${p.x} ${p.y}`, basis: pts[i].basis === 'measured' && p.basis === 'measured' ? 'measured' : 'illustrative' }));
  const last = pts[pts.length - 1];
  return {
    id: `${measure.id}-last-${span}`, measure: measure.id, title: measure.label, span, width: W, height: H, box: `0 0 ${W} ${H}`,
    plot: { left: L, right: W - R, top: T, bottom: T + ph },
    yTicks: Array.from({ length: max / step + 1 }, (_, i) => ({ x: L - 10, y: Number(y(i * step).toFixed(1)), ty: Number(y(i * step).toFixed(1)) + 4, label: String(i * step) })),
    xTicks: pts.map((p) => ({ x: p.x, y: T + ph + 22, label: p.label })),
    points: pts, segments,
    callout: { x: last.x, y: last.y - 22, bx: last.x - 24, by: last.y - 40, bw: 48, bh: 26, value: String(last.value), basis: last.basis },
    illustrative: pts.some((p) => p.basis === 'illustrative'),
  };
}

/** Every trend chart from the kept review and the earlier reviews. */
export function chartsOf() {
  const review = json(path.join(DESIGN, 'data/review/review.json')), history = json(path.join(DESIGN, 'data/checks/history.json'));
  const out = [];
  for (const m of history.measures) {
    const now = review.findings.find((/** @type {any} */ f) => f.id === m.id);
    const points = [...history.reviews.filter((/** @type {any} */ r) => r.values[m.id] !== undefined).map((/** @type {any} */ r) => ({ value: r.values[m.id], label: r.label, basis: r.basis })), { value: now.n, label: review.read.day, basis: 'measured' }];
    for (const span of history.spans) out.push(chartOf(m, points, span));
  }
  return out;
}

/**
 * The identity map a page lights its current part by (select/<a>/<b> is "true" where a is b): every section, scope, classification, purpose,
 * check, domain and version a page lists, so a block marks the one picked (aria-current) with no code and no test of its own.
 */
export function selectOf() {
  const S = json(path.join(DESIGN, 'data/surface/surface.json')), C = json(path.join(DESIGN, 'data/checks/checks.json'));
  const families = fs.readdirSync(path.join(DESIGN, 'data/subjects')).filter((n) => n.startsWith('family-')).sort().map((n) => json(path.join(DESIGN, 'data/subjects', n)));
  // Every option of every choice a screen declares, so whatever a page is opened on, the part it names is lit.
  const options = fs.readdirSync(path.join(DESIGN, 'data/workspaces')).filter((n) => n.endsWith('.json')).flatMap((n) => Object.values(json(path.join(DESIGN, 'data/workspaces', n)).inputs ?? {}).flatMap((/** @type {any} */ i) => (i.options ?? []).map((/** @type {any} */ o) => o.id)));
  const ids = [...new Set([
    ...Object.keys(S.nav), ...Object.keys(S.levels), ...Object.keys(S.scopes), ...Object.keys(S.classifications), ...Object.keys(S.purposes), ...Object.keys(S.on),
    ...Object.keys(S.dispositions),
    ...C.rules.map((/** @type {any} */ r) => r.id), ...C.domains.map((/** @type {any} */ d) => d.id), 'unassigned',
    ...families.flatMap((g) => g.lineage.map((/** @type {any} */ m) => m.key)), ...options,
  ])].sort();
  return Object.fromEntries(ids.map((id) => [id, { [id]: 'true' }]));
}

// ---------------------------------------------------------------------------------------------------------------------------- run

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--read');
  if (at >= 0) {
    const C = json(path.join(DESIGN, 'data/checks/checks.json')), K = readKept(path.resolve(args[at + 1]));
    const env = args.includes('--environment') ? args[args.indexOf('--environment') + 1] : K.host ?? null;
    const R = recordsOf(K, C);
    // The vocabulary's reviews are drawn terms: a status check's subject is one of them, so the findings are run again once they are known.
    const drawn = { ...C.drawn, terms: [] };
    let findings = findingsOf(C, R, drawn);
    const vocabulary = vocabularyOf(K, R, C, findings);
    drawn.terms = Object.values(vocabulary.reviews).map((/** @type {any} */ r) => r.term);
    findings = findingsOf(C, R, drawn);
    const contracts = R.read.flatMap((/** @type {any} */ d) => rows(d, 'contracts').filter((c) => c.row_state === 'ROW'));
    const date = K.readAt ? new Date(K.readAt) : new Date();
    const review = {
      read: {
        at: K.readAt, label: date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }), day: date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }), environment: env,
        catalogue: { route: 'GET /sfx/v1/circuits', entries: R.entries.length },
        sample: { tried: K.log.length, read: R.read.length, failed: K.log.filter((l) => l.status !== 200).map((l) => ({ id: l.id, status: l.status, code: l.code ?? null })) },
        topology: R.topology[0] ?? null,
      },
      figures: {
        entries: R.entries.length, product: R.entries.filter((/** @type {any} */ e) => e.product).length, platform: R.entries.filter((/** @type {any} */ e) => !e.product).length,
        sampled: R.read.length, contracts: contracts.length, resolved: contracts.filter((c) => c.reference_state === 'RESOLVED' && c.schema_reference_state === 'RESOLVED').length,
        operations: R.ops.length, references: R.sets.providers.length, mechanics: R.mechanics.length,
        calls: { fixed: R.ops.filter((/** @type {any} */ o) => o.operation_kind === 'invoke-scenario').length, runtime: R.read.flatMap((/** @type {any} */ d) => rows(d, 'request_named_dispatch').filter((r) => r.row_state === 'ROW')).length, asProvider: R.ops.filter((/** @type {any} */ o) => o.provider_overlay_id && R.byId[o.provider_overlay_id]).length },
        actors: new Set(R.entries.map((/** @type {any} */ e) => e.actor).filter(Boolean)).size, words: new Set(R.entries.filter((/** @type {any} */ e) => e.product).map((/** @type {any} */ e) => e.id.split('-')[0])).size,
      },
      levels: Object.fromEntries(LEVELS.map((L) => [L, findings.filter((/** @type {any} */ f) => f.level === L && f.found).length])),
      findings: findings.map((/** @type {any} */ f) => ({ ...f, hits: undefined })),
      // The repair queue under each pick of its filters (a scope, a severity, or all of either): the checks that found something, by ID.
      queues: Object.fromEntries(['all', 'catalogue', 'sample', 'topology'].flatMap((scope) => ['all', ...SEVERITY].map((sev) => [`${scope}-${sev}`, Object.fromEntries(findings.filter((/** @type {any} */ f) => f.found && (scope === 'all' || f.scope === scope) && (sev === 'all' || f.severity === sev)).map((/** @type {any} */ f) => [f.id, true]))]))),
    };
    // The picks of the filters that leave the queue empty, so the page says so.
    write('review/review.json', { ...review, blank: Object.fromEntries(Object.entries(review.queues).filter(([, q]) => !Object.keys(q).length).map(([k]) => [k, true])) });
    const unresolved = new Set(R.sets.provider_conformance.filter((/** @type {any} */ r) => r.code === 'TOPOLOGY_PROVIDER_NOT_DECLARED').map((/** @type {any} */ r) => r.subject));
    linkOf = (id) => (C.drawn.explorer.includes(id) ? `explorer?obj=${keyOf(id)}` : C.drawn.declarations.includes(id) ? `declarations?decl=${keyOf(id)}` : C.drawn.providers.includes(id) ? `providers?prov=${keyOf(id)}` : C.drawn.relationships.includes(id) ? `relationships?rel=${keyOf(id)}` : null);
    for (const id of C.drawn.declarations) write(`subjects/declaration-${keyOf(id)}.json`, declarationOf(id, K, R, C, findings));
    write('review/vocabulary.json', vocabulary);
    // Every family answers for every version a page can name (the newest of any): one past its own newest is no version of it.
    const families = C.drawn.families.map((/** @type {string} */ id) => familyOf(id, K, R, C)), newest = Math.max(...families.map((f) => f.lineage.length));
    const none = Object.fromEntries(['name', 'intent', 'promise', 'digest', 'callers'].map((f) => [f, { value: null, state: 'none', flag: null }]));
    for (const f of families) {
      for (let v = f.lineage.length + 1; v <= newest; v += 1) f.byV[`v${v}`] = { v, key: `v${v}`, id: null, state: 'none', cells: none };
      write(`subjects/family-${keyOf(f.id)}.json`, f);
    }
    write('review/classification.json', classificationOf(R, C, json(path.join(DESIGN, 'data/surface/surface.json'))));
    // The providers: who names each, what refuses it, and the mechanic of a similar name.
    for (const id of C.drawn.providers) {
      const refusals = R.sets.provider_conformance.filter((/** @type {any} */ r) => r.subject === id && r.row_kind === 'VIOLATION');
      const listing = R.sets.providers.filter((/** @type {any} */ p) => p.provider_id === id);
      const similar = R.mechanics.filter((/** @type {any} */ m) => m.id.replace(/\.v\d+$/, '') === id).map((/** @type {any} */ m) => m.id);
      const through = [...new Set(listing.flatMap((/** @type {any} */ p) => String(p.platform_capabilities ?? '').split(',').filter(Boolean)))];
      const callers = [...new Set((refusals.length ? refusals : listing).map((/** @type {any} */ r) => r.owner))].sort();
      const problem = unresolved.has(id) ? 'identity' : 'role';
      const shown = callers.slice(0, C.drawn.fanout), more = callers.length - shown.length;
      const left = [...shown.map((c) => ({ id: c, kind: 'capability', tone: 'capability', tag: 'caller' })), ...(more > 0 ? [{ id: 'more:callers', kind: 'more', tone: 'muted', tag: null, more }] : [])];
      const cols = problem === 'identity'
        ? [left, [{ id, kind: 'provider', tone: 'danger', tag: 'missing' }, ...similar.map((m) => ({ id: m, kind: 'mechanic', tone: 'mechanic', tag: 'similar' }))]]
        : [left, through.map((m) => ({ id: m, kind: 'mechanic', tone: 'mechanic', tag: null })), [{ id, kind: 'provider', tone: 'warn', tag: 'roleless' }]];
      const edges = problem === 'identity'
        ? [...left.map((c) => ({ from: c.id, to: id, label: 'references', tone: 'danger' })), ...similar.map((m) => ({ from: id, to: m, label: 'similar', tone: 'hint', dashed: true }))]
        : [...left.flatMap((c) => through.map((m) => ({ from: c.id, to: m, label: 'runs-on', tone: 'plain' }))), ...through.map((m) => ({ from: m, to: id, label: 'provides', tone: 'warn' }))];
      write(`subjects/provider-${keyOf(id)}.json`, {
        id, key: keyOf(id), problem, state: problem === 'identity' ? 'danger' : 'warn', expected: 'provider',
        refusals: refusals.map((/** @type {any} */ r) => ({ capability: r.owner, code: r.code, rule: r.dim_key, severity: r.severity })),
        callers, more: Math.max(0, callers.length - shown.length), similar, through, role: listing[0]?.provider_role ?? null,
        // The declared providers that list its similar mechanic: what it could be bound to.
        candidates: [...new Set(R.provs.filter((/** @type {any} */ x) => String(x.platform_capabilities ?? '').split(',').some((m) => similar.includes(m))).map((/** @type {any} */ x) => x.provider_id))].filter((x) => x !== id).sort(),
        listed: listing.length, fixture: R.fixture.test(id),
      });
      write(`graphs/provider-${keyOf(id)}.json`, layOut({ id: `provider-${id}`, title: id, cols, edges }));
    }
    for (const id of C.drawn.explorer) for (const hops of [1, 2]) for (const incoming of [false, true]) write(`graphs/explorer-${keyOf(id)}-hops-${hops}-${incoming}.json`, explorerOf(id, hops, incoming, K, R, C, unresolved));
    // What depends on a capability, read only from inside the sampled declarations.
    for (const id of C.drawn.relationships) {
      const calls = R.ops.filter((/** @type {any} */ o) => o.target_scenario_id === id || o.provider_overlay_id === id);
      const callers = [...new Set(calls.map((/** @type {any} */ o) => o.owner))].sort(), shown = callers.slice(0, C.drawn.fanout * 2), more = callers.length - shown.length;
      const left = [...shown.map((c) => ({ id: c, kind: 'capability', tone: 'capability', tag: null })), ...(more > 0 ? [{ id: 'more:callers', kind: 'more', tone: 'muted', tag: null, more }] : [])];
      const asProvider = calls.some((/** @type {any} */ o) => o.provider_overlay_id === id);
      write(`graphs/relationships-${keyOf(id)}.json`, { ...layOut({ id: `relationships-${id}`, title: id, cols: [left, [{ id, kind: 'capability', tone: asProvider ? 'warn' : 'capability', focus: true, tag: asProvider ? 'as-provider' : null }]], edges: left.map((c) => { const o = calls.find((/** @type {any} */ x) => x.owner === c.id); return { from: c.id, to: id, label: !o || o.provider_overlay_id === id ? 'as-provider' : 'invokes', tone: !o || o.provider_overlay_id === id ? 'warn' : 'plain' }; }) }), calls: calls.length, callers: callers.length });
    }
    console.log(`Laid out from ${args[at + 1]}: ${review.findings.filter((/** @type {any} */ f) => f.found).length} of ${review.findings.length} checks found something.`);
    for (const f of review.findings) console.log(`  ${f.severity.padEnd(6)} ${f.id.padEnd(26)} ${f.line}${f.subject ? `  (${f.subject})` : ''}`);
  }
  // The trend charts, from the review and the earlier reviews, and the identity map the pages light their current part by.
  /** @type {[string, unknown][]} */
  const laid = [...chartsOf().map((c) => /** @type {[string, unknown]} */ ([`graphs/chart-${c.id}.json`, c])), ['surface/select.json', selectOf()]];
  const check = args.includes('--check');
  let differs = 0;
  for (const [rel, doc] of laid) {
    const file = path.join(DESIGN, 'data', rel), text = `${JSON.stringify(doc, null, 1)}\n`;
    if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { differs += 1; console.log(`data/${rel} is not as the review, the history and the surface lay it out`); } } else write(rel, doc);
  }
  if (check) process.exit(differs ? 1 : 0);
}
