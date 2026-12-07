// @ts-check
/**
 * One circuit from one capability's read, as the workbench draws it: what scripts/seed.mjs makes of the capability console's kept reads and what
 * scripts/capture.mjs makes of the estate database, by the same function, so a circuit holds the same parts whichever read it came from. Only what a
 * circuit draws is kept, each part named by its identity and digest: never a declaration copied whole (AGENTS.md rule 13).
 *
 *   import { circuitOf } from './circuit-of.mjs';   const c = circuitOf(view, source);
 *
 * `view` is a capability as the capability console's capture lays it out (designs/capability-maintenance/scripts/capture.mjs); `source.file` names
 * where the read is kept, or the tool that read it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '../..');
/** @param {string} p a path from the repository's root */
export const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

// The crafted emblems, by the subject each was crafted for.
const EMBLEMS = 'designs/infographic-layer/data/emblems';
const digests = read('designs/infographic-layer/data/emblems.json').assets;
/** @type {Record<string, {id: string, sha256: string}>} */
export const emblemOf = {};
for (const f of fs.readdirSync(path.join(ROOT, EMBLEMS)).filter((f) => f.endsWith('.json'))) {
  const d = read(`${EMBLEMS}/${f}`), id = f.slice(0, -5);
  if (d.subject?.id && digests[id]?.sha256) emblemOf[d.subject.id] = { id, sha256: digests[id].sha256 };
}

// The domain the ontology review proposes (and the names it reads as a fixture's or a simulator's) for a product capability, by its ID (data/review/checks.json domains): the estate declares none yet.
const REVIEW = read('designs/circuit-maintenance/data/review/checks.json');
const FIXTURE = new RegExp(REVIEW.fixtures);
const domains = REVIEW.domains.map((/** @type {any} */ d) => ({ id: d.id, re: new RegExp(d.matches) }));
/** @param {string} id @param {string} namespace */
export const proposedOf = (id, namespace) => (namespace === 'sidefx:capabilities' ? domains.find((/** @type {any} */ d) => d.re.test(id))?.id ?? null : null);

// The providers the review found listed through a platform mechanic (data/review/subjects/provider-*.json `through`), on every circuit that lists them:
// drawn over the slots on that mechanic, where its finding is repaired, and answering the steps on that mechanic that name no provider of their own
// (the hello-world template's one statement, which the mechanic runs through the provider it lists).
const SUBJECTS = 'designs/circuit-maintenance/data/review/subjects';
const listed = fs.readdirSync(path.join(ROOT, SUBJECTS)).filter((f) => f.startsWith('provider-')).map((f) => read(`${SUBJECTS}/${f}`)).filter((s) => s.through.length);
/** @param {string} id */
const listedIn = (id) => listed.filter((s) => s.callers.includes(id)).map((s) => ({ id: s.id, name: s.id, role: s.role, declared: true, fixture: s.fixture, via: s.through[0], emblem: emblemOf[s.id] ?? null }));

/** A binding's text as the circuit shows it: the statement, the invocation's settings or the expression, cut to what a lens holds. @param {any} op */
function bindingOf(op) {
  const c = op.config;
  const text = typeof c === 'string' ? c : JSON.stringify(c);
  return text.length > 420 ? `${text.slice(0, 419)}…` : text;
}

/** One circuit from one capability's view data. @param {any} d @param {string} file */
export function circuitOf(d, file) {
  const ops = d.authority.operations;
  const mine = listedIn(d.id);
  /** @type {{id: string, platform: string}[]} */
  const slots = [];
  for (const o of ops) if (o.port && !slots.some((s) => s.id === o.port)) slots.push({ id: o.port, platform: o.platform });
  const declared = new Set(d.then.variants.map((/** @type {any} */ v) => v.id));
  const named = [...new Set(String(d.words.outcome ?? '').match(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g) ?? [])].filter((w) => !declared.has(w));
  const columns = Object.values(d.words.columns ?? {}).every((v) => v == null) ? 'definition-only' : 'filled';
  return {
    $schema: '../../contracts/circuit.draft.schema.json',
    id: d.id,
    name: d.name,
    namespace: d.namespace,
    source: { file, read: d.read.at, model: d.read.model, definition: d.definition.digest, authority: { id: d.authority.id, version: d.authority.version, digest: d.authority.digest } },
    emblem: emblemOf[d.id] ?? null,
    words: { actor: d.words.actor || null, intent: d.words.intent || null, outcome: d.words.outcome || null, promise: d.words.experience?.promise || null, columns },
    label: d.label?.newest === false ? 'stale' : 'current',
    identity: {
      family: d.family,
      siblings: [...(d.siblings ?? [])].sort(),
      callers: [...new Set((d.dependents ?? []).map((/** @type {any} */ x) => x.capability))].sort(),
      product: d.namespace === 'sidefx:capabilities',
      domain: null,
      proposed: proposedOf(d.id, d.namespace),
      disposition: null,
    },
    experience: d.words.experience?.id ? { id: d.words.experience.id, source: 'declared' } : null,
    given: { contract: d.given.contract, fields: d.given.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, required: !!f.required })) },
    event: { id: d.scenario.event?.id ?? null, state: d.scenario.event?.state ?? null },
    providers: [...d.providers.map((/** @type {any} */ p) => ({ id: p.id, name: p.name, role: p.role ?? null, declared: p.declared !== false, fixture: FIXTURE.test(p.id), via: null, emblem: emblemOf[p.id] ?? null })), ...mine.filter((x) => !d.providers.some((/** @type {any} */ p) => p.id === x.id))],
    slots,
    operations: ops.map((/** @type {any} */ o) => ({
      name: o.name,
      kind: o.kind,
      slot: o.port,
      provider: o.provider ?? (o.kind === 'transformation' || o.calls ? null : mine.find((x) => x.via === o.platform)?.id ?? null),
      calls: o.calls ?? null,
      dispatch: !!o.dispatch,
      language: o.language,
      binding: bindingOf(o),
      digest: o.digest,
    })),
    then: { contract: d.then.contract, variants: d.then.variants.map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification })), named },
  };
}
