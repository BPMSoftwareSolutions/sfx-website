// @ts-check
/**
 * The authoring agent's harness (data/agent.json, AGENTS.md rule 20): what it searches the catalogue for, what it offers the agent, and what it
 * finds wrong with what the agent writes, in data/agent.json's words. Pure: scripts/agent.mjs runs it live and the design replays its sessions with
 * it, so what a person is shown is what the loop told the model.
 *
 *   import { searchOf, candidatesOf, choiceFindingsOf, specFindingsOf } from './agent.js';
 *   const found = searchOf(D, A, words);                 // the catalogue ranked by the estate's relevance rule
 *   const offered = candidatesOf(D, A, [found], n);      // what the agent is offered: each candidate's intent, input fields and outcomes
 *   const findings = specFindingsOf(spec, D, A);         // what the harness tells the agent about a specification, [] when it holds
 *   const { S: laid, findings } = layoutOf(S, D, A, spec); // the specification laid out as the blueprint, with the engine's own edits
 */
import { wordsOf, matchOf } from './mcp.js';
import { apply, stage, itemOf, findingsOf, blankOf } from './model.js';
import { sourceOf, kernelFindingsOf } from './source.js';
import { stepEditsOf } from './app.js';
import { deriveOf } from './experience.js';

/** @param {string} s @param {Record<string, unknown>} v */
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
/** @param {string} a @param {string} b */
const bin = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const live = (/** @type {any} */ i) => !!i && i._state !== 'removed';

/**
 * The catalogue ranked for some words by the estate's own relevance rule (data/mcp/catalogue.json ranking, ported in js/mcp.js): each capability
 * matched on its declared keywords and the words of its id, ranked by how many of the words it holds, then by id.
 * @param {any} D @param {any} A @param {string} text
 * @returns {{ words: string[], ranked: { id: string, namespace: string, intent: string, hit: string[] }[] }}
 */
export function searchOf(D, A, text) {
  const R = D.mcp.ranking, words = wordsOf(text, R);
  const keywords = new Map((D.mcp.tooling ?? []).map((/** @type {any} */ t) => [t.id, t.keywords ?? []]));
  const ranked = (D['catalogue-index']?.capabilities ?? []).map((/** @type {any[]} */ [id, namespace, intent]) => {
    const own = matchOf({ id, keywords: keywords.get(id) ?? [] }, R);
    return { id, namespace, intent, hit: words.filter((w) => own.has(w)) };
  }).filter((/** @type {any} */ x) => x.hit.length).sort((/** @type {any} */ a, /** @type {any} */ b) => b.hit.length - a.hit.length || bin(a.id, b.id));
  return { words, ranked };
}

/** The words the catalogue's ids begin with, the most used first (data/agent.json search.verbs of them): what a phrase the search can match starts with. @param {any} D @param {any} A */
export function verbsOf(D, A) {
  /** @type {Map<string, number>} */
  const n = new Map();
  for (const [id] of D['catalogue-index']?.capabilities ?? []) { const w = String(id).split(D.mcp.ranking.idSplit)[0]; n.set(w, (n.get(w) ?? 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1] || bin(a[0], b[0])).slice(0, A.search.verbs).map(([w]) => w);
}

/**
 * A model's answer with closers it wrote past the end of a whole JSON value taken off: an object written whole, then a } or ] too many, has one
 * mend only, so the harness makes it and the model's rounds go to what needs judgment (AGENTS.md rule 20). The consumer's reader
 * (src/lib/learning-scene-agent.js parseModelObject) mends an object closed one brace early; the build adds this mend beside it. Any other text
 * is answered as it is.
 * @param {string} text @returns {string}
 */
export function closersMended(text) {
  const t = text.trim();
  try { JSON.parse(t); return t; } catch (e) {
    const at = Number(/position (\d+)/.exec(/** @type {Error} */ (e).message)?.[1] ?? -1);
    if (at > 0 && /^[\s\]}]+$/.test(t.slice(at))) { try { JSON.parse(t.slice(0, at)); return t.slice(0, at); } catch { /* not whole before it either */ } }
    return t;
  }
}

/**
 * What the design holds of a capability's contract: its input fields and its outcomes, from its circuit; null where it holds no circuit.
 * @param {any} D @param {string} id
 * @returns {{ input: { name: string, type: string, required: boolean }[], outcomes: { id: string, classification: string }[] } | null}
 */
export function contractOf(D, id) {
  const c = D.circuits?.[id];
  if (!c) return null;
  return {
    input: (c.given?.fields ?? []).filter(live).map((/** @type {any} */ f) => ({ name: f.name, type: f.type, required: !!f.required })),
    outcomes: (c.then?.variants ?? []).filter(live).map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification })),
  };
}

/**
 * What the agent is offered: the first capabilities each search found (n of each), then the step kinds' own providers, each once, with its intent
 * and, where the design holds it, its contract.
 * @param {any} D @param {any} A @param {{ ranked: { id: string, intent: string }[] }[]} found @param {number} n
 */
export function candidatesOf(D, A, found, n) {
  const intentOf = (/** @type {string} */ id) => (D['catalogue-index']?.capabilities ?? []).find((/** @type {any[]} */ r) => r[0] === id)?.[2] ?? D.circuits?.[id]?.words?.intent ?? '';
  const ids = [...new Set([...found.flatMap((f) => f.ranked.slice(0, n).map((x) => x.id)), ...A.search.always])];
  return ids.map((id) => { const k = contractOf(D, id); return { id, does: intentOf(id), ...(k ? k : {}) }; });
}

/** The domains a capability can be placed in, as the review proposes them (data/review checks.domains): each id with its label. @param {any} D @returns {{ id: string, label: string }[]} */
export const domainsOf = (D) => (D.review?.checks?.domains ?? []).map((/** @type {any} */ d) => ({ id: d.id, label: d.label }));

/** Whether the catalogue declares a capability, or the design holds its circuit. @param {any} D @param {string} id */
export const declared = (D, id) => !!D.circuits?.[id] || (D['catalogue-index']?.capabilities ?? []).some((/** @type {any[]} */ r) => r[0] === id);

/** What the harness finds in a choice: a capability that is no candidate. @param {any} v @param {any[]} offered @param {any} A @returns {string[]} */
export function choiceFindingsOf(v, offered, A) {
  return v.capability === 'none' || offered.some((c) => c.id === v.capability) ? [] : [fill(A.words.notCandidate, { id: v.capability })];
}

/** Which members each step kind gives, and which it needs (the specification contract's step, kind by kind). */
const MEMBERS = { provider: ['read', 'invocation', 'model', 'system-one'], passes: ['invocation'], role: ['model', 'system-one'], instructions: ['model', 'system-one'], answers: ['model'], statement: ['read'], uses: ['transform', 'model', 'system-one'] };
const NEEDS = { read: ['provider', 'statement'], invocation: ['provider', 'passes'], model: ['provider', 'role', 'instructions', 'answers'], 'system-one': ['provider', 'role', 'instructions'], transform: ['uses'] };

/**
 * Everything the harness finds wrong with a specification that holds its contract, in data/agent.json's words: what it binds is declared or named
 * new, every step gives what its kind needs and fills what it calls, every outcome is selected by a step's answer the step can give, every failure a
 * called capability can answer is handled, and the experience speaks of what is there. [] when it holds.
 * @param {any} spec @param {any} D @param {any} A @returns {string[]}
 */
export function specFindingsOf(spec, D, A) {
  const W = A.words, K = D.kinds;
  /** @type {string[]} */
  const out = [];
  const say = (/** @type {string} */ k, /** @type {Record<string, unknown>} */ v) => out.push(fill(W[k], v));
  const twice = (/** @type {string} */ what, /** @type {string[]} */ names) => { const seen = new Set(); for (const n of names) { if (seen.has(n)) say('twice', { what, name: n }); seen.add(n); } };
  const sources = K.steps.find((/** @type {any} */ s) => s.id === 'read')?.sources ?? [];
  /** @type {Record<string, string>} */
  const via = Object.fromEntries(K.steps.filter((/** @type {any} */ s) => s.via).map((/** @type {any} */ s) => [s.id, s.via]));

  if (declared(D, spec.capability.id)) say('idTaken', { id: spec.capability.id });
  const domains = domainsOf(D);
  if (!domains.some((d) => d.id === spec.capability.domain)) say('domainUnknown', { domain: spec.capability.domain, domains: domains.map((d) => d.id).join(', ') });
  /** @type {Map<string, any>} */
  const listed = new Map();
  for (const p of spec.providers) {
    if (listed.has(p.id)) say('providerTwice', { id: p.id });
    listed.set(p.id, p);
    const known = declared(D, p.id) || sources.includes(p.id);
    if (p.use === 'existing' && !known) say('existingUnknown', { id: p.id });
    if (p.use === 'new' && known) say('newDeclared', { id: p.id });
  }

  const scenarios = spec.scenarios;
  if (scenarios[0] && scenarios[0].id !== spec.capability.id) say('firstScenario', { scenario: scenarios[0].id, id: spec.capability.id });
  twice('Scenario', scenarios.map((/** @type {any} */ s) => s.id));
  const scenarioIds = new Set(scenarios.map((/** @type {any} */ s) => s.id));
  const bound = new Set(), entered = new Set(), stepNames = new Set(), outcomeIds = new Set(), carried = new Set();
  for (const sc of scenarios) {
    const fields = sc.given.fields.map((/** @type {any} */ f) => f.name);
    twice('Field', fields);
    for (const f of sc.given.fields) {
      if (f.type === 'enum' && !f.values?.length) say('enumNoValues', { name: f.name });
      if (f.type !== 'enum' && f.values) say('valuesNotEnum', { name: f.name });
    }
    /** @type {string[]} */
    const before = [];
    for (const st of sc.event.steps) {
      if (stepNames.has(st.name)) say('twice', { what: 'Step', name: st.name });
      stepNames.add(st.name);
      if (fields.includes(st.name)) say('stepIsField', { name: st.name });
      for (const [m, kinds] of Object.entries(MEMBERS)) if (st[m] !== undefined && !kinds.includes(st.kind)) say('stepExtra', { step: st.name, kind: st.kind, member: m, kinds: kinds.join(' or ') });
      for (const m of /** @type {any} */ (NEEDS)[st.kind] ?? []) if (st[m] === undefined) say('stepNeeds', { step: st.name, kind: st.kind, member: m });
      if (st.provider && st.kind !== 'transform') {
        bound.add(st.provider);
        if (!listed.has(st.provider)) say('providerUnlisted', { step: st.name, provider: st.provider });
        if (via[st.kind] && st.provider !== via[st.kind]) say('stepProvider', { step: st.name, kind: st.kind, want: via[st.kind] });
        if (st.kind === 'read' && !sources.includes(st.provider)) say('stepSource', { step: st.name, provider: st.provider, sources: sources.join(', ') });
      }
      if (st.kind === 'invocation' && st.provider) {
        const k = contractOf(D, st.provider);
        for (const p of st.passes ?? []) {
          if (k && !k.input.some((f) => f.name === p.to)) say('passTo', { step: st.name, to: p.to, capability: st.provider, fields: k.input.map((f) => f.name).join(', ') });
          if (!fields.includes(p.from) && !before.includes(p.from)) say('passFrom', { step: st.name, to: p.to, from: p.from });
        }
        if (k) for (const f of k.input.filter((x) => x.required)) if (!(st.passes ?? []).some((/** @type {any} */ p) => p.to === f.name)) say('passMissing', { step: st.name, to: f.name, capability: st.provider });
      }
      for (const u of st.uses ?? []) if (!fields.includes(u) && !before.includes(u)) say('usesUnknown', { step: st.name, name: u });
      before.push(st.name);
    }
    let success = false;
    for (const o of sc.then.outcomes) {
      if (outcomeIds.has(o.id)) say('twice', { what: 'Outcome', name: o.id });
      outcomeIds.add(o.id);
      if (o.classification === 'success') success = true;
      const st = sc.event.steps.find((/** @type {any} */ s) => s.name === o.step);
      if (!st) say('outcomeStep', { id: o.id, step: o.step, scenario: sc.id });
      else if (st.kind === 'invocation' && !o.path && o.test === 'equals') {
        const k = contractOf(D, st.provider);
        if (k?.outcomes.length && !k.outcomes.some((v) => v.id === o.is)) say('outcomeIs', { id: o.id, step: o.step, is: o.is, capability: st.provider, variants: k.outcomes.map((v) => v.id).join(', ') });
      }
      if (o.continues) { if (scenarioIds.has(o.continues)) entered.add(o.continues); else say('continuesUnknown', { id: o.id, scenario: o.continues }); }
    }
    if (!success) say('noSuccess', { scenario: sc.id });
    for (const st of sc.event.steps.filter((/** @type {any} */ s) => s.kind === 'invocation')) {
      const k = contractOf(D, st.provider);
      const mine = sc.then.outcomes.filter((/** @type {any} */ o) => o.step === st.name);
      for (const v of (k?.outcomes ?? []).filter((x) => x.classification === 'failure')) {
        if (!mine.some((/** @type {any} */ o) => o.path || o.test !== 'equals' || o.is === v.id)) say('unhandled', { step: st.name, variant: v.id, classification: v.classification, scenario: sc.id });
      }
    }
    for (const c of sc.then.carries) {
      if (!fields.includes(c.from) && !sc.event.steps.some((/** @type {any} */ s) => s.name === c.from)) say('carryFrom', { name: c.name, from: c.from });
      carried.add(c.name);
    }
  }
  for (const sc of scenarios.slice(1)) if (!entered.has(sc.id)) say('unentered', { scenario: sc.id });
  for (const id of listed.keys()) if (!bound.has(id)) say('providerUnused', { id });

  const xp = spec.experience, rootFields = (scenarios[0]?.given.fields ?? []).map((/** @type {any} */ f) => f.name);
  const holes = (/** @type {string} */ where, /** @type {string} */ text) => { for (const m of String(text).matchAll(/\{(\w+)\}/g)) if (!rootFields.includes(m[1])) say('placeholder', { where, field: m[1] }); };
  holes('experience.doing', xp.doing);
  for (const b of xp.steps) {
    if (!stepNames.has(b.step)) say('xpStep', { step: b.step });
    for (const k of ['doing', 'done', 'failed']) if (b[k]) holes(`experience at ${b.step}`, b[k]);
  }
  for (const id of outcomeIds) if (!xp.outcomes.some((/** @type {any} */ o) => o.outcome === id)) say('xpOutcome', { id });
  for (const o of xp.outcomes) {
    if (!outcomeIds.has(o.outcome)) say('xpUnknownOutcome', { id: o.outcome });
    holes(`experience at ${o.outcome}`, o.say);
    for (const sh of o.shows) if (!carried.has(String(sh.from).split('.')[0])) say('xpFrom', { outcome: o.outcome, from: sh.from });
  }
  return out;
}

// ------------------------------------------------------------------ the layout

/** A value written as text, as the engine types what selects an outcome: true, false, a number, else the text. @param {string} v */
const typed = (v) => (v === 'true' ? true : v === 'false' ? false : v !== '' && Number.isFinite(Number(v)) ? Number(v) : v);

/** A field's schema, as the field editor makes one (js/app.js schemaFrom): its description, an enum's values, a string's pattern, its default. @param {any} f */
const fieldSchemaOf = (f) => ({ ...(f.values ? { enum: f.values } : {}), ...(f.pattern ? { pattern: f.pattern } : {}), ...(f.default !== undefined ? { default: typed(f.default) } : {}), description: f.description });

/** A model role's answer, as a JSON Schema: an object holding each member the step lists, each of its type. @param {any[]} answers @param {any} D */
const answerSchemaOf = (answers, D) => ({ type: 'object', additionalProperties: false, required: answers.map((a) => a.name), properties: Object.fromEntries(answers.map((a) => [a.name, { type: D.kinds.types[a.type]?.json ?? 'string', ...(a.values ? { enum: a.values } : {}), description: a.description }])) });

/** The operation a specification's step stands as: a model or System One step by its role, any other by its name. @param {any} sc @param {string} step */
const opNameOf = (sc, step) => { const st = sc.event.steps.find((/** @type {any} */ s) => s.name === step); return st?.role ?? step; };

/**
 * One scenario laid out as a lane, into the circuit `into` (which exists), with the engine's own edits: the given's fields, each step from its kind's
 * template (js/app.js stepEditsOf) with its request composed from what it passes and its model role told what to do and what to answer, each outcome
 * selected by its step's answer, and what the result carries. Answers the model answers' contracts it named.
 * @param {(edits: any[]) => void} edit @param {() => any} now the state as it stands @param {any} D @param {string} into @param {any} sc
 * @param {(where: string, f: () => void) => void} part
 */
function laneOf(edit, now, D, into, sc, part) {
  const fields = sc.given.fields.map((/** @type {any} */ f) => f.name);
  for (const f of sc.given.fields) part(`field ${f.name}`, () => edit([{ verb: 'add', cap: into, kind: 'field', value: { name: f.name, type: f.type, required: f.required, schema: fieldSchemaOf(f) } }]));
  /** @type {Record<string, any>} */
  const contracts = {};
  for (const st of sc.event.steps) {
    part(`step ${st.name}`, () => {
      const kind = D.kinds.steps.find((/** @type {any} */ k) => k.id === st.kind);
      const model = (D.models.providers ?? []).find((/** @type {any} */ m) => m.via === kind?.via)?.id ?? '';
      const form = { step: st.kind, name: st.name, target: st.kind === 'invocation' ? st.provider : null, role: st.role ?? '', model, source: st.kind === 'read' ? st.provider : '', statement: st.statement ?? '' };
      edit(stepEditsOf(now(), D, into, form, null).edits);
      if (st.kind === 'invocation') {
        const composer = (now().E.circuits[into].operations ?? []).find((/** @type {any} */ o) => o.for === st.name);
        if (composer) edit([{ verb: 'set', cap: into, kind: 'operation', key: composer.name, field: 'compose', value: { target: st.provider, fields: Object.fromEntries((st.passes ?? []).map((/** @type {any} */ p) => [p.to, { input: p.from }])) } }]);
      }
      if (st.role) {
        const id = `${into}.${st.role}-answer.v1`;
        if (st.answers) contracts[id] = answerSchemaOf(st.answers, D);
        edit([{ verb: 'set', cap: into, kind: 'model', key: st.role, field: 'instructions', value: st.instructions ?? '' }, ...(st.answers ? [{ verb: 'set', cap: into, kind: 'model', key: st.role, field: 'schema', value: id }] : [])]);
      }
    });
  }
  for (const o of sc.then.outcomes) {
    part(`outcome ${o.id}`, () => {
      const op = itemOf(now().E, into, 'operation', opNameOf(sc, o.step), D);
      if (!op) throw new Error(`no step ${o.step}`);
      const path = o.path || fill((D.authoring.answers.byTarget?.[op.calls ?? ''] ?? D.authoring.answers.default), { step: op.name });
      edit([{ verb: 'add', cap: into, kind: 'variant', value: { id: o.id, classification: o.classification, when: { step: op.name, path, is: typed(o.is), ...(o.test !== 'equals' ? { op: o.test } : {}) } } }]);
    });
  }
  part('what the result carries', () => edit([{ verb: 'set', cap: into, kind: 'then', field: 'members', value: sc.then.carries.map((/** @type {any} */ c) => (fields.includes(c.from) ? { name: c.name, from: 'input', path: [c.from, c.path].filter(Boolean).join('.') } : { name: c.name, from: opNameOf(sc, c.from), ...(c.path ? { path: c.path } : {}) })) }]));
  return contracts;
}

/**
 * The specification laid out as the blueprint, with the engine's own edits (js/model.js apply), the edits a person's commits make. The capability
 * is created with its words, its domain, its questions and whether models are offered it; the first scenario is laid out as its lane (laneOf). A
 * later scenario is laid out the same way on a scratch copy of the estate, and what the kernels compile of it (js/source.js sourceOf: its scenario,
 * its outcomes, its operations with their mechanics, its ports and its contracts) is written into the capability's source, its model roles kept
 * on the capability, with a selection transition from each outcome that continues into it. The experience is derived and given the
 * specification's words, a later scenario's steps and outcomes included. What cannot be laid out is a finding, where it stopped. Returns the
 * state with the capability open, its changes staged.
 * @param {any} S @param {any} D @param {any} A @param {any} spec
 * @returns {{ S: any, findings: string[] }}
 */
export function layoutOf(S, D, A, spec) {
  const cap = spec.capability.id, [root, ...later] = spec.scenarios;
  let T = { ...S, cap, view: 'circuit', trail: [cap], sel: null, editor: null, panel: null, form: {} };
  /** @type {string[]} */
  const findings = [];
  const edit = (/** @type {any[]} */ edits) => { let E = T.E, changes = T.changes; for (const e of edits) { const r = apply(E, e, D); E = r.estate; changes = stage(changes, r.changes); } T = { ...T, E, changes }; };
  const part = (/** @type {string} */ where, /** @type {() => void} */ f) => { try { f(); } catch (e) { findings.push(fill(A.words.layout, { where, why: /** @type {Error} */ (e).message })); } };

  part('the capability', () => edit([{ verb: 'create', cap }]));
  if (findings.length) return { S: T, findings };
  part('its words', () => edit([...['promise', 'intent', 'outcome'].map((k) => ({ verb: 'set', cap, kind: 'capability', field: `words.${k}`, value: spec.capability[k] })),
    { verb: 'set', cap, kind: 'capability', field: 'inquiries', value: spec.capability.inquiries }, { verb: 'set', cap, kind: 'capability', field: 'mcp', value: spec.capability.offered },
    { verb: 'set', cap, kind: 'capability', field: 'identity.domain', value: spec.capability.domain }]));
  const contracts = laneOf(edit, () => T, D, cap, root, part);

  // Each later scenario: laid out on a scratch copy, then what the kernels compile of it written into the capability's source.
  /** @type {any} */
  const into = { scenarios: [], scenarioOutcomes: [], executionAuthorities: [], portBindings: [], transitions: [], edgeGroups: [], contracts: {} };
  /** @type {any[]} */
  const laterOps = [];
  for (const sc of later) {
    part(`scenario ${sc.id}`, () => {
      let X = { ...T, E: { ...T.E, circuits: { ...T.E.circuits, [sc.id]: blankOf(sc.id, D) } }, changes: [] };
      const scratch = (/** @type {any[]} */ edits) => { let E = X.E; for (const e of edits) E = apply(E, e, D).estate; X = { ...X, E }; };
      const named = laneOf(scratch, () => X, D, sc.id, sc, part);
      const src = sourceOf(X.E, D, sc.id);
      const c = X.E.circuits[sc.id];
      into.scenarios.push(src.scenarios[0]);
      into.scenarioOutcomes.push(src.scenarioOutcomes[0]);
      into.executionAuthorities.push(src.executionAuthorities[0]);
      into.portBindings.push(...src.interfaceAuthority.portBindings);
      Object.assign(into.contracts, Object.fromEntries(Object.entries(src.contracts).filter(([k]) => k !== c.event?.contract)), named);
      laterOps.push(...(c.operations ?? []).filter(live));
      // Its model roles are the capability's: the run reads each role's selection, instructions and schema there.
      const roles = X.E.roles.filter((/** @type {any} */ r) => r.capability === sc.id && live(r)).map((/** @type {any} */ r) => ({ ...r, capability: cap }));
      if (roles.length) T = { ...T, E: { ...T.E, roles: [...T.E.roles, ...roles] } };
    });
  }
  // Each outcome that continues is a selection out of its scenario; a scenario's selections are one edge group, the first that matches taken.
  for (const sc of spec.scenarios) {
    const from = sc === root ? cap : sc.id, group = `${from}-continues`;
    const edges = sc.then.outcomes.filter((/** @type {any} */ x) => x.continues).map((/** @type {any} */ o) => {
      const t = { transitionId: `${o.continues}-after-${o.id.toLowerCase().replace(/_/g, '-')}`, topologyKind: 'selection', edgeGroupId: group, from: { scenarioId: from, outcomeId: `${from}-outcome`, contractId: sc === root ? T.E.circuits[cap].then.contract : `${sc.id}-result.v1` }, to: { scenarioId: o.continues, inputId: `${o.continues}-request`, contractId: `${o.continues}-request.v1` }, selectsVariant: o.id, semanticProgress: 'preserving' };
      into.transitions.push(t);
      return `edge:${t.transitionId}`;
    });
    if (edges.length) into.edgeGroups.push({ groupId: group, kind: 'selection', edgeIds: edges, policy: 'first-match', exhaustive: false });
  }
  const members = Object.entries({ ...into, contracts: { ...contracts, ...into.contracts } }).filter(([, v]) => (Array.isArray(v) ? v.length : Object.keys(v).length));
  if (members.length) part('its source', () => edit(members.map(([k, v]) => ({ verb: 'set', cap, kind: 'capability', field: `bundle.${k}`, value: v }))));

  part('the experience', () => {
    const x = deriveOf(T.E, D, cap), X = spec.experience, V = D.vocab;
    const ev = x.events.find((/** @type {any} */ e) => e.on === T.E.circuits[cap].event?.id);
    if (ev) ev.say = { ...ev.say, doing: X.doing };
    // A later scenario's steps and outcomes are the capability's too: each gets its beat and its end.
    for (const op of laterOps.filter((o) => !o.for)) {
      x.events.push({ on: op.name, beat: V.derive.call, say: { doing: op.name, done: op.name }, presents: 'beat', stage: op.name });
      x.component.stages = [...(x.component.stages ?? []), { id: op.name, label: op.name, glyph: V.derive.glyph }];
    }
    for (const sc of later) for (const o of sc.then.outcomes) x.outcomes.splice(x.outcomes.length - 1, 0, { variant: o.id, tone: V.tones[o.classification], say: o.id, glyph: V.derive.ends[V.tones[o.classification]], offers: D.experience.derive.offers[V.tones[o.classification]] });
    const scOf = (/** @type {string} */ step) => spec.scenarios.find((/** @type {any} */ sc) => sc.event.steps.some((/** @type {any} */ s) => s.name === step)) ?? root;
    for (const b of X.steps) {
      const e = x.events.find((/** @type {any} */ y) => y.on === opNameOf(scOf(b.step), b.step));
      if (!e) throw new Error(`no beat for ${b.step}`);
      e.say = { doing: b.doing, done: b.done, ...(b.failed ? { failed: b.failed } : {}) };
    }
    for (const o of X.outcomes) {
      const e = x.outcomes.find((/** @type {any} */ y) => y.variant === o.outcome);
      if (!e) throw new Error(`no outcome ${o.outcome}`);
      e.say = o.say;
      if (o.shows.length) e.show = o.shows.map((/** @type {any} */ s) => ({ label: s.label, value: `/${String(s.from).split('.').join('/')}`, as: s.as, glyph: V.shows.find((/** @type {any} */ v) => v.id === s.as)?.glyph ?? 'pilcrow', ...(s.unit ? { unit: s.unit } : {}) }));
    }
    edit([{ verb: 'set', cap, kind: 'experience', value: { ...x, source: 'authored' } }]);
  });
  return { S: T, findings };
}

/**
 * What the design's own checks find on the laid-out blueprint (data/checks.json), each as the harness tells it; where the kernels refuse part of
 * its source, each refusal with where it is and why (js/source.js kernelFindingsOf).
 * @param {any} S @param {any} D @param {any} A @param {string} cap @returns {string[]}
 */
export function blueprintFindingsOf(S, D, A, cap) {
  return findingsOf(S.E, cap, D).flatMap((/** @type {any} */ f) => (f.rule.id === 'kernel-refuses'
    ? kernelFindingsOf(S.E, D, cap).map((/** @type {any} */ k) => fill(A.words.kernel, { member: k.member, at: k.at, message: k.message }))
    : [fill(A.words.blueprint, { finding: `${f.rule.title}${f.key ? ` (${f.key})` : ''}: ${f.rule.about}` })]));
}

/**
 * Everything the specify station holds an answer to once it holds its contract: the harness's rules, then the blueprint laid out (what cannot be
 * laid out, and what the design's own checks find on it).
 * @param {any} spec @param {any} S the state it is laid out from @param {any} D @param {any} A @returns {string[]}
 */
export function specifyFindingsOf(spec, S, D, A) {
  const ruled = specFindingsOf(spec, D, A);
  if (ruled.length) return ruled;
  const L = layoutOf(S, D, A, spec);
  return [...L.findings, ...blueprintFindingsOf(L.S, D, A, spec.capability.id)];
}
