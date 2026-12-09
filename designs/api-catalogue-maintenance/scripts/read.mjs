// @ts-check
/**
 * Reads the API's capability catalogue from sfx-api and lays it out as the view data the API catalogue maintenance screens draw: data/catalogue.json
 * (the serving host, its catalogue store, the governed lane, the platform capabilities the image installs, every generation the record names
 * with its publish, activation and rollback runs, each command of the active catalogue with its route, callers, contracts, fixtures and the
 * document it is published as, the image's own bootstrap capabilities that no catalogue may name, and the evolution proof), and one circuit per
 * command and per catalogue operator in data/circuits/<id>.json, under the circuit maintenance design's own circuit contract, so its engine
 * draws them as it draws every circuit.
 *
 * Read only, from sfx-api's own files: its documents (catalog/, authorities/host-bundle/), its routes (the bundle's frontdoor, each command's
 * operation.json), its staging (tools/stage-host-catalog.py's split: the content operations and the estate scopes leave the bundle for the
 * catalogue), its host settings (read-api-host-configuration), its provider authorities, and its record of staging (deploy/gke/README.md and
 * docs/gke-staging-2026-12-06). Nothing is called and nothing is written to sfx-api. A command is named by its ID and the digest of its document;
 * a document is never copied (AGENTS.md rule 13), and a circuit keeps only what it draws.
 *
 *   node designs/api-catalogue-maintenance/scripts/read.mjs [--api <sfx-api folder>]           write data/catalogue.json and data/circuits/
 *   node designs/api-catalogue-maintenance/scripts/read.mjs [--api <sfx-api folder>] --check   write nothing; exit 1 when they differ from what sfx-api gives now
 *
 * The sfx-api folder defaults to the repository beside this one (../sfx-api).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DESIGN, ROOT } from './bundle.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const API = path.resolve(args.includes('--api') ? args[args.indexOf('--api') + 1] : path.join(ROOT, '..', 'sfx-api'));
const OUT = path.join(DESIGN, 'data');
const SELF = 'designs/api-catalogue-maintenance/scripts/read.mjs';

/** @param {string} p */
const text = (p) => fs.readFileSync(path.join(API, p), 'utf8').replace(/\r\n/g, '\n');
/** @param {string} p */
const json = (p) => JSON.parse(text(p));
/** @param {string} t */
const sha = (t) => `sha256:${crypto.createHash('sha256').update(t, 'utf8').digest('hex')}`;
/** @param {string[]} a */
const git = (a) => execFileSync('git', ['-C', API, ...a], { encoding: 'utf8' }).trim();
/** @param {boolean} ok @param {string} why */
const must = (ok, why) => { if (!ok) throw new Error(`api-read: ${why} (sfx-api ${API})`); };

const commit = git(['rev-parse', 'HEAD']);
const at = new Date(git(['log', '-1', '--format=%cI'])).toISOString();

// ------------------------------------------------------------------ the image: bundle, routes, settings, providers

const BUNDLE = 'authorities/host-bundle';
const manifest = json(`${BUNDLE}/manifest.json`);
/** @type {Record<string, any>} */
const bundled = Object.fromEntries(manifest.capabilities.map((/** @type {any} */ e) => [e.capabilityId, { file: `${BUNDLE}/${e.document}` }]));
const front = json(`${BUNDLE}/capabilities/serve-api-request.json`).graphSource;
const carry = front.semanticTransformations.find((/** @type {any} */ t) => t.id === 'serve-carry-interface');
const routes = carry.expression.fields.result.fields.value.fields.interface.value.operations;
// tools/stage-host-catalog.py: the content operations and the estate scopes are published to the catalogue; the rest of the bundle stays in the image.
const content = json('sej/content-api.v1.json').operations.map((/** @type {any} */ o) => o.operationId);
const staged = [...content, 'read-api-estate-scopes'];
for (const id of staged) must(!!bundled[id], `the bundle holds no ${id}`);

const settings = (() => {
  const d = json(`${BUNDLE}/capabilities/read-api-host-configuration.json`);
  /** @type {any} */ let found = null;
  /** @param {any} v */
  const walk = (v) => { if (found || !v || typeof v !== 'object') return; if (v.hostCatalog && v.governedChanges) { found = v; return; } for (const x of Object.values(v)) walk(x); };
  walk(d);
  must(!!found, 'read-api-host-configuration declares no hostCatalog and governedChanges');
  return found;
})();

// The platform capabilities the image installs: every port its provider authorities answer, and every one its own bundle binds.
const installed = new Set();
for (const f of fs.readdirSync(path.join(API, 'providers')).filter((x) => /^host-provider-authority.*\.json$/.test(x))) {
  /** @param {any} v */
  const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { for (const k of ['platformCapabilityId', 'mechanicId']) if (typeof v[k] === 'string') installed.add(v[k]); Object.values(v).forEach(walk); } };
  walk(json(`providers/${f}`));
}
for (const e of Object.values(bundled)) for (const b of json(e.file).graphSource.interfaceAuthority?.portBindings ?? []) installed.add(b.platformCapabilityId);

// ------------------------------------------------------------------ the catalogue's documents

/** @type {Record<string, { file: string, operation: any, fixtures: any[], domain: string }>} */
const docs = {};
for (const id of staged) docs[id] = { file: bundled[id].file, operation: routes.find((/** @type {any} */ r) => r.resolves?.capabilityId === id) ?? null, fixtures: [], domain: id === 'read-api-estate-scopes' ? 'estate' : 'content' };
for (const domain of fs.readdirSync(path.join(API, 'catalog')).filter((d) => d !== 'preview')) {
  for (const id of fs.readdirSync(path.join(API, 'catalog', domain))) {
    const dir = `catalog/${domain}/${id}`;
    if (!fs.existsSync(path.join(API, dir, 'capability.json'))) continue;
    docs[id] = { file: `${dir}/capability.json`, operation: fs.existsSync(path.join(API, dir, 'operation.json')) ? json(`${dir}/operation.json`) : null, fixtures: fs.existsSync(path.join(API, dir, 'fixtures.json')) ? json(`${dir}/fixtures.json`) : [], domain };
  }
}
// The preview the evolution proof published, revised, rolled back and retired: release 1 and release 2, kept for the generations that held them.
const preview = ['release-1', 'release-2'].map((r) => ({ release: r, file: `catalog/preview/${r}/capability.json`, fixtures: json(`catalog/preview/${r}/fixtures.json`) }));

// ------------------------------------------------------------------ one circuit from one document

/** Every capability a binding's configuration names: an execution target written as a literal, and a reader or writer a selection port names. @param {any} v @param {string[]} out */
function targetsIn(v, out = []) {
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
function orderOf(g) {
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

/** One circuit from one sfx-api-host-capability.v1 document, as the workbench draws a circuit. @param {any} doc @param {string} file @param {string} digest @param {{ intent: string | null, promise: string | null }} words */
function circuitOf(doc, file, digest, words) {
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
    name: id.split('-').map((w, i) => (i ? w : w[0].toUpperCase() + w.slice(1))).join(' '),
    namespace: doc.namespaceId,
    source: { file: SELF, read: at, model: 0, definition: sha(JSON.stringify(g)), authority: { id: g.executionAuthorities[0]?.id ?? null, version: 0, digest } },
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

// ------------------------------------------------------------------ the record: every generation and what it changed

const readme = text('deploy/gke/README.md');
const flat = readme.replace(/\s+/g, ' ');
const RUN = '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';
const DIGEST = '(sha256:[0-9a-f]{64})';
/** IDs written in backticks, as the record names commands. @param {string} s */
const named = (s) => [...s.matchAll(/`([a-z][a-z0-9-]*)`/g)].map((m) => m[1]);

/** @type {any[]} */
const events = [];   // in the order they happened: publish, activate, rollback
// Generation 6: the initial publication of the content operations and the estate scopes, over the catalogue the 2026-12-05 proof left active.
{
  const m = new RegExp(`published catalog \`${DIGEST}\`, generation (\\d+), through read \`${RUN}\`, publish \`${RUN}\` and activation \`${RUN}\``).exec(flat);
  const before = new RegExp(`The final catalog digest was \`${DIGEST}\` at pointer object generation \`(\\d+)\``).exec(flat);
  must(!!m && !!before, 'the record names no initial publication');
  if (!m || !before) throw new Error();
  events.push({ verb: 'publish', generation: Number(m[2]), digest: m[1], run: m[4], read: m[3], follows: before[1], change: 'initial', added: staged, retired: [], revision: 5 });
  events.push({ verb: 'activate', digest: m[1], run: m[5] });
}
// The evolution proofs: a table of steps for each deployment revision, published, revised, rolled back and retired on one Pod.
{
  const tables = [];
  const lines = readme.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    if (!/^\| Step \| Operator run \| Catalog \| Invocation \|/.test(lines[i])) continue;
    const head = lines.slice(Math.max(0, i - 40), i).join(' ').replace(/\s+/g, ' ');
    const revision = Number([...head.matchAll(/\b[Oo]n revision (\d+)/g)].pop()?.[1] ?? 0);
    const rows = [];
    for (let j = i + 2; j < lines.length && lines[j].startsWith('|'); j += 1) rows.push(lines[j].split('|').slice(1, -1).map((c) => c.trim()));
    tables.push({ revision, rows });
  }
  must(tables.length >= 3, 'the record holds fewer than three evolution proofs');
  // In the order they were published: each proof's first generation is after the last one's.
  const first = (/** @type {any} */ t) => Math.min(...t.rows.map((/** @type {string[]} */ r) => Number(/generation (\d+)/.exec(r[2] ?? '')?.[1] ?? Infinity)));
  for (const t of tables.filter((x) => x.rows.some((r) => /^publish/.test(r[0]))).sort((a, b) => first(a) - first(b))) {
    let release = null;
    for (const [step, run, cat] of t.rows) {
      const r = new RegExp(RUN).exec(run)?.[1] ?? null, d = new RegExp(DIGEST).exec(cat)?.[1] ?? null, gen = Number(/generation (\d+)/.exec(cat)?.[1] ?? 0);
      if (/^publish release (\d)/.test(step)) { release = Number(/(\d)/.exec(step)?.[1]); events.push({ verb: 'publish', generation: gen, digest: d, run: r, change: `release-${release}`, added: release === 1 ? ['preview-ontology-concept-rename'] : [], revised: release === 2 ? ['preview-ontology-concept-rename'] : [], retired: [], revision: t.revision }); }
      else if (/^publish without it/.test(step)) events.push({ verb: 'publish', generation: gen, digest: d, run: r, change: 'retire', added: [], retired: ['preview-ontology-concept-rename'], revision: t.revision });
      else if (/^activate/.test(step)) events.push({ verb: 'activate', digest: null, run: r, pointer: /pointer `(\d+)`/.exec(cat)?.[1] ?? null });
      else if (/^roll back to release (\d)/.test(step)) events.push({ verb: 'rollback', to: `release-${/(\d)/.exec(step)?.[1]}`, run: r, pointer: /pointer `(\d+)`/.exec(cat)?.[1] ?? null, revision: t.revision });
    }
  }
}
// Generations 13 and 14: the maintenance screens' first backends.
{
  const re = new RegExp(`Generation (\\d+) \\(\`${DIGEST}\`, publish \`${RUN}\`, activation \`${RUN}\`(?:, pointer \`(\\d+)\`)?\\)`, 'g');
  const found = [...flat.matchAll(re)];
  must(found.length >= 2, 'the record names neither generation 13 nor 14');
  const three = /The maintenance screens' three backends were then published/.test(flat);
  for (const m of found) {
    const after = flat.slice(/** @type {number} */ (m.index) + m[0].length, /** @type {number} */ (m.index) + m[0].length + 240);
    const gen = Number(m[1]);
    const first = m === found[0] && three;
    events.push({ verb: 'publish', generation: gen, digest: m[2], run: m[3], change: first ? 'three' : null, note: first ? "the maintenance screens' three backends" : /^ ?(sends `[^`]+`)/.exec(after)?.[1]?.replace(/`/g, '') ?? null, added: [], retired: [], revision: 9 });
    events.push({ verb: 'activate', digest: m[2], run: m[4], pointer: m[5] ?? null });
  }
}
// Generations 15 to 19: the table of the screens' other backends.
{
  const lines = readme.split('\n');
  const i = lines.findIndex((l) => /^\| Generation \| Catalog \| Publish \| Activation \| What changed \|/.test(l));
  must(i >= 0, 'the record holds no table of generations');
  for (let j = i + 2; j < lines.length && lines[j].startsWith('|'); j += 1) {
    const [gen, cat, pub, act, what] = lines[j].split('|').slice(1, -1).map((c) => c.trim());
    const d = new RegExp(DIGEST).exec(cat)?.[1] ?? null;
    events.push({ verb: 'publish', generation: Number(gen), digest: d, run: new RegExp(RUN).exec(pub)?.[1] ?? null, note: what.replace(/`/g, ''), named: named(what), added: [], retired: [], revision: 9 });
    events.push({ verb: 'activate', digest: d, run: new RegExp(RUN).exec(act)?.[1] ?? null, pointer: /pointer `(\d+)`/.exec(act)?.[1] ?? null });
  }
}
// Generation 20, twice: the preview whose writers committed, withdrawn by a rollback to 19, and the catalogue that submits a change set.
const runs = json('docs/gke-staging-2026-12-06/submit-ontology-change-set-runs.json');
{
  const c = runs.catalog;
  must(!!c?.generation20Withdrawn && !!c.active, 'the record names no generation 20');
  events.push({ verb: 'publish', generation: 20, digest: c.generation20Withdrawn, run: null, note: 'preview-ontology-change-set', added: ['preview-ontology-change-set'], retired: [], revision: 12, withdrawn: true });
  events.push({ verb: 'activate', digest: c.generation20Withdrawn, run: null });
  events.push({ verb: 'rollback', to: 19, run: c.rollbackRun, revision: 12 });
  events.push({ verb: 'publish', generation: 20, digest: c.active, run: null, note: 'submit-ontology-change-set', added: ['submit-ontology-change-set'], retired: [], revision: 12 });
  events.push({ verb: 'activate', digest: c.active, run: c.activationRun });
}

// Play the events: each publication follows the catalogue active when it was published, holds that one's commands with its own changes, and the
// pointer moves at each activation and rollback.
const ontology = Object.keys(docs).filter((id) => docs[id].domain === 'ontology');
/** @type {any[]} */
const generations = [];
{
  let active = /** @type {any} */ (null);
  let pending = /** @type {any} */ (null);
  for (const e of events) {
    if (e.verb === 'publish') {
      const before = active ? active.commands : [];
      // A command the record names for the first time is added; one it names again is revised. Generation 13 added the ontology backends no later
      // generation adds; the record names them by their routes.
      let added = e.added ?? [], revised = e.revised ?? [];
      if (e.named) { added = e.named.filter((/** @type {string} */ id) => docs[id] && !before.includes(id)); revised = e.named.filter((/** @type {string} */ id) => docs[id] && before.includes(id)); }
      if (e.change === 'three') { const later = events.filter((x) => x.verb === 'publish' && x.generation > e.generation).flatMap((x) => [...(x.added ?? []), ...(x.named ?? [])]); added = ontology.filter((id) => !later.includes(id)); }
      if (e.note?.startsWith('sends ')) revised = ['read-ontology-declaration'].filter((id) => before.includes(id));
      const commands = [...before.filter((/** @type {string} */ id) => !(e.retired ?? []).includes(id)), ...added];
      const g = { id: `${e.generation}@${e.digest.slice(7, 15)}`, generation: e.generation, digest: e.digest, follows: active?.digest ?? e.follows ?? null, publish: e.run, read: e.read ?? null, activate: null, pointer: null, rolledBack: null, revision: e.revision ?? null, added, revised, retired: e.retired ?? [], commands, change: e.change ?? null, note: e.note ?? null, withdrawn: !!e.withdrawn };
      if (e.change === 'release-1' || e.change === 'release-2') g.note = `preview-ontology-concept-rename · ${e.change.replace('-', ' ')}`;
      if (e.change === 'retire') g.note = 'preview-ontology-concept-rename retired';
      generations.push(g);
      pending = g;
    } else if (e.verb === 'activate') {
      const g = e.digest ? generations.find((x) => x.digest === e.digest) : pending;
      must(!!g, `an activation of no published catalogue (${e.run})`);
      g.activate = g.activate ?? e.run; g.pointer = g.pointer ?? e.pointer ?? null;
      active = g;
    } else if (e.verb === 'rollback') {
      const to = typeof e.to === 'number' ? generations.filter((x) => x.generation === e.to && !x.withdrawn).pop() : [...generations].reverse().find((x) => x.change === e.to);
      must(!!to, `a rollback to no catalogue (${e.run})`);
      if (active) active.rolledBack = { run: e.run, to: to.id };
      active = to;
    }
  }
  const last = /** @type {any} */ (active);
  must(last?.digest === runs.catalog.active, 'the record\'s active catalogue is not the last one activated');
  // The record's own count of generation 19: its capabilities and routes.
  const nineteen = /Generation 19 is the active catalog: (\d+) capabilities and (\d+) routes/.exec(flat);
  const g19 = generations.filter((x) => x.generation === 19).pop();
  must(!!nineteen && g19?.commands.length === Number(nineteen?.[1]), `generation 19 holds ${g19?.commands.length} commands, the record says ${nineteen?.[1]}`);
  for (const g of generations) g.state = g === last ? 'active' : g.withdrawn ? 'withdrawn' : g.rolledBack ? 'rolled-back' : 'past';
}
const active = /** @type {any} */ (generations.find((g) => g.state === 'active'));

// ------------------------------------------------------------------ the commands, the bootstrap and the circuits

const governed = settings.governedChanges.capabilities;
/** @type {Record<string, string>} */
const circuits = {};
const commands = active.commands.map((/** @type {string} */ id) => {
  const d = docs[id];
  must(!!d, `the active catalogue holds ${id}, which sfx-api keeps no document for`);
  const raw = text(d.file), doc = JSON.parse(raw), g = doc.graphSource, digest = sha(raw);
  const op = d.operation;
  const responsibility = (doc.closure ?? []).find((/** @type {any} */ r) => r.owning_capability_id === id)?.responsibility ?? null;
  const c = circuitOf(doc, d.file, digest, { intent: responsibility, promise: op?.meaning ?? null });
  circuits[id] = `${JSON.stringify(c, null, 1)}\n`;
  const order = orderOf(g), end = order.slice().reverse().find((s) => s.outcome?.terminal) ?? order[order.length - 1];
  const since = generations.find((x) => x.added.includes(id))?.generation ?? null;
  return {
    id, domain: d.domain,
    route: op ? { method: op.method, path: op.path } : null,
    callers: op?.callers ?? [],
    meaning: op?.meaning ?? responsibility,
    telemetry: op?.telemetry ?? null,
    timeout: op?.resolves?.timeoutMilliseconds ?? null,
    input: order[0].input.contract.contractId,
    output: op?.resolves?.outputContractId ?? end.outcome.contract.contractId,
    document: { file: d.file, digest, bytes: Buffer.byteLength(raw, 'utf8') },
    fixtures: d.fixtures.map((/** @type {any} */ f) => ({ input: f.input ?? null, expected: f.expected ?? null })),
    since,
    revised: generations.filter((x) => x.revised.includes(id)).map((x) => x.generation),
    calls: [...new Set(c.operations.map((o) => o.calls).filter(Boolean))],
    cli: (g.interfaceAuthority?.interfaces ?? []).some((/** @type {any} */ i) => i.kind === 'cli'),
    governed: governed.includes(id),
  };
});
// The catalogue's own operators: bootstrap capabilities, kept in the image, each a circuit of its own.
const OPERATORS = { publish: 'publish-host-capabilities', verify: 'verify-capability-evolution', fixture: 'run-host-catalog-fixture' };
for (const id of Object.values(OPERATORS)) {
  const file = bundled[id].file, raw = text(file), doc = JSON.parse(raw);
  const op = routes.find((/** @type {any} */ r) => r.resolves?.capabilityId === id) ?? null;
  circuits[id] = `${JSON.stringify(circuitOf(doc, file, sha(raw), { intent: (doc.closure ?? []).find((/** @type {any} */ r) => r.owning_capability_id === id)?.responsibility ?? null, promise: op?.meaning ?? null }), null, 1)}\n`;
}
const bootstrap = Object.keys(bundled).filter((id) => !staged.includes(id)).sort().map((id) => {
  const raw = text(bundled[id].file), doc = JSON.parse(raw);
  const own = routes.filter((/** @type {any} */ r) => r.resolves?.capabilityId === id);
  return { id, routes: own.map((/** @type {any} */ r) => ({ method: r.method, path: r.path })), callers: [...new Set(own.flatMap((/** @type {any} */ r) => r.callers ?? []))], meaning: own[0]?.meaning ?? (doc.closure ?? []).find((/** @type {any} */ r) => r.owning_capability_id === id)?.responsibility ?? null, digest: sha(raw) };
});
// Routes: the frontdoor's own stay in the image; those of a published command move to the catalogue.
const imageRoutes = routes.filter((/** @type {any} */ r) => !staged.includes(r.resolves?.capabilityId)).length;

// The evolution proof the verifier held on revision 9 (deploy/gke/README.md, "Release checks").
const proof = (() => {
  const m = new RegExp(`The verifier, run \`${RUN}\`, cited these four steps and completed in (\\d+) s\\. Its receipt \`([a-z0-9.-]+)\` answers disposition \`([A-Z_]+)\`, with ((?:\`[A-Z_]+\`,? (?:and )?)+)each \`([A-Z_]+)\``).exec(flat);
  must(!!m, 'the record names no evolution receipt');
  if (!m) throw new Error();
  const pod = /Every step ran on Pod `([a-z0-9-]+)`, with no restart between the first step and the verifier\. Release 1 was published over/.exec(flat)?.[1] ?? null;
  return { run: m[1], seconds: Number(m[2]), contract: m[3], disposition: m[4], properties: Object.fromEntries([...m[5].matchAll(/`([A-Z_]+)`/g)].map((x) => [x[1], m[6]])), pod, revision: 9 };
})();

// The refusals the publisher answers (features/publish-host-capabilities.feature): each code and when.
const feature = text('features/publish-host-capabilities.feature');
const refusals = [...feature.matchAll(/^\s*\| ([a-z][^|]+?)\s+\| ([A-Z_]+)\s+\|$/gm)].map((m) => ({ code: m[2], when: m[1] }));
// The refusals the feature names in its steps rather than its tables: when is what the step says refuses, or its scenario's When.
{
  const lines = feature.split('\n');
  for (const [i, line] of lines.entries()) {
    const code = /\b(HOST_[A-Z_]+|CAPABILITY_[A-Z_]+)\b/.exec(line)?.[1];
    if (!code || refusals.some((r) => r.code === code) || !/refuses/.test(line)) continue;
    const said = /^\s*(?:And|Then)\s+(.+?)\s+refuses (?:it )?with /.exec(line)?.[1] ?? /^\s*#.*?refuses (.+?) with /.exec(line)?.[1] ?? null;
    const when = said && said !== 'the publisher' ? said : /^\s*When (?:the operator asks for |a session asks )?(.+)$/.exec([...lines.slice(0, i)].reverse().find((l) => /^\s*When /.test(l)) ?? '')?.[1] ?? null;
    if (when) refusals.push({ code, when: when.replace(/`/g, '') });
  }
}

// The incident the record keeps: the preview whose nested writers committed (features/governed-estate-change.feature).
const incident = {
  generation: runs.catalog.generation20Withdrawn, rollback: runs.catalog.rollbackRun,
  finding: 'nested-declared-change-commits',
  provider: runs.submitted?.input?.changeSet?.subject?.id ?? null,
  field: runs.submitted?.input?.changeSet?.changes?.[0]?.field ?? null,
  value: runs.submitted?.input?.changeSet?.changes?.[0]?.current ?? null,
  submitted: runs.submitted?.runId ?? null,
};

const host = (() => {
  const rev = /Deployment revision (\d+)(?: \(Kubernetes revision \d+\))? uses image `(sha256:[0-9a-f]{64})`, built from `([0-9a-f]+)`/.exec(flat);
  const files = /Its deployed host files digest is `(sha256:[0-9a-f]{64})` and its bootstrap pin is `(sha256-base64:[A-Za-z0-9+/=]+)`/.exec(flat);
  const attempt = /Attempt `([0-9a-f-]{36})` is `ACCEPTED`, with T1 through T9 `PASSED`/.exec(flat);
  const origin = /Its base URL is `(https:\/\/[^`]+)`/.exec(flat);
  const cluster = /cluster `([a-z0-9-]+)`, namespace `([a-z0-9-]+)`/.exec(flat);
  must(!!rev && !!files && !!origin, 'the record names no serving host');
  return { origin: origin?.[1], cluster: cluster?.[1] ?? null, namespace: cluster?.[2] ?? null, revision: Number(rev?.[1]), image: rev?.[2], built: rev?.[3], files: files?.[1], pin: files?.[2], acceptance: attempt?.[1] ?? null, kernels: ['csharp', 'node', 'python', 'java'] };
})();

const catalogue = {
  $schema: '../contracts/catalogue.draft.schema.json',
  about: 'The API\'s capability catalogue as sfx-api keeps it, read by scripts/read.mjs: the serving host and its catalogue store, the governed lane, the platform capabilities the image installs, every generation its record names with the runs that published, activated and rolled it back, each command of the active catalogue with its route, callers, contracts, fixtures and the document it is published as, the bootstrap the image keeps, and the evolution proof. Every count and word is sfx-api\'s; a document is named by its file and digest.',
  source: { file: SELF, repo: 'sfx-api', commit, at, record: 'deploy/gke/README.md' },
  host: { ...host, store: { bucket: settings.hostCatalog.bucket, pointer: settings.hostCatalog.pointer, refreshSeconds: settings.hostCatalog.refreshSeconds, staleSeconds: settings.hostCatalog.staleSeconds, documents: 'documents/sha256/<hex>.json', publisher: settings.hostCatalog.publisherCredentialReference }, routes: { image: imageRoutes, catalogue: commands.filter((/** @type {any} */ c) => c.route).length } },
  circuits: OPERATORS,
  governed: { capabilities: governed, languages: settings.governedChanges.languages },
  installed: [...installed].sort(),
  refusals,
  generations,
  commands,
  preview: preview.map((p) => ({ release: p.release, file: p.file, digest: sha(text(p.file)), fixtures: p.fixtures.length })),
  bootstrap,
  proof,
  incident,
};

// ------------------------------------------------------------------ write, or check

/** @type {Record<string, string>} */
const out = { 'catalogue.json': `${JSON.stringify(catalogue, null, 1)}\n` };
for (const [id, t] of Object.entries(circuits)) out[`circuits/${id}.json`] = t;
const kept = fs.existsSync(path.join(OUT, 'circuits')) ? fs.readdirSync(path.join(OUT, 'circuits')).map((f) => `circuits/${f}`) : [];
let differs = 0;
for (const [rel, body] of Object.entries(out)) {
  const file = path.join(OUT, rel), was = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (check) { if (was !== body) { differs += 1; console.log(`differs: data/${rel}`); } continue; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (was !== body) fs.writeFileSync(file, body);
}
for (const rel of kept.filter((r) => !out[r])) { if (check) { differs += 1; console.log(`not in sfx-api now: data/${rel}`); } else fs.rmSync(path.join(OUT, rel)); }
if (check) { console.log(differs ? `${differs} documents differ from sfx-api ${commit.slice(0, 7)}` : `data/ is what sfx-api ${commit.slice(0, 7)} gives`); process.exit(differs ? 1 : 0); }
const size = Object.values(out).reduce((a, t) => a + Buffer.byteLength(t), 0);
console.log(`data/ from sfx-api ${commit.slice(0, 7)}: ${commands.length} commands (${commands.filter((/** @type {any} */ c) => c.route).length} routed, ${commands.filter((/** @type {any} */ c) => c.fixtures.length).length} with fixtures, ${commands.filter((/** @type {any} */ c) => c.governed).length} governed), ${generations.length} catalogues published (active ${active.id}), ${bootstrap.length} bootstrap capabilities, ${installed.size} installed platform capabilities, ${Object.keys(circuits).length} circuits, ${(size / 1024).toFixed(0)} KB`);
