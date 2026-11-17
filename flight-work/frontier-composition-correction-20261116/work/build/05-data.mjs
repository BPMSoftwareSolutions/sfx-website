// Build step 2c: the rest of the contracts and the data they govern: the derive sheet and the promotion state, the
// composer's selection, the notices, the policy, the copy, and the declared read migration of stored compositions.
//   node flight-work/frontier-composition-correction-20261116/work/build/05-data.mjs
import fs from 'node:fs';

const FLIGHT = 'frontier-composition-correction-20261116';
const BY_REF = `(flight ${FLIGHT}; docs/composition-by-reference.md CE1 to CE3)`;
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => { fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); console.log('wrote', f); };
const note = (s, text) => { s.$comment = `${s.$comment ?? ''} ${text}`.trim(); };
const TEXT = { $ref: '#/$defs/text' };
/** A closed object of text members. @param {string[]} keys @param {Record<string, unknown>} [more] */
const texts = (keys, more = {}) => ({ type: 'object', additionalProperties: false, required: [...keys, ...Object.keys(more)], properties: { ...Object.fromEntries(keys.map((k) => [k, TEXT])), ...more } });

// ------------------------------------------------------------------ the derive sheet, the operations, the promotion state
{
  const f = 'contracts/workbench/compose/orchestration-defs.schema.json';
  const s = read(f);
  const was = s.$defs.deriveSheet.properties;
  s.$defs.deriveSheet = {
    type: 'object', additionalProperties: false, required: ['call', 'capabilityId'],
    $comment: 'The derive sheet (?derive=root or a call’s cursor): what the new composition will bind as the provider of its one operation: the capability the run’s output names as its outcome’s producer, else the run’s own (root), or the capability the call reached, with the operation that called it. Nothing of the run or of the capability is copied, so every call the run holds can be derived from; no sheet when the run holds no such call. Deriving posts workbench/input/compose-derive.',
    properties: { call: was.call, capabilityId: was.capabilityId, operationId: was.operationId, local: was.local },
  };
  write(f, s);
}
{
  const f = 'contracts/workbench/compose/promotion-defs.schema.json';
  const s = read(f);
  const d = s.$defs;
  d.operations = { ...d.admission.properties.operations, $comment: 'A composition’s operations as they would be declared: each card in the order placed, bound as provider, and what feeds its request (src/lib/composition-dsl.js operationsOf). Derived from the candidate; no read.' };
  d.admission.properties.operations = { $ref: '#/$defs/operations' };
  d.admission.properties.source = { type: 'string', minLength: 1, maxLength: 65536, $comment: 'Once proposed: the DSL text exactly as the proposed request carries it (the turn’s prepared invocation, read with the turn). It names each provider by id; its only schema text is the composition’s own interface.' };
  write(f, s);
}
{
  const f = 'contracts/workbench/compose-view.schema.json';
  const s = read(f);
  const sel = s.$defs.composer.properties.selection;
  sel.$comment = 'What the inspector shows: a card, a binding, or (inspect) the candidate’s findings, its trail or a proposal’s meaning part (with turn); nothing selected when empty.';
  sel.properties.inspect.enum = sel.properties.inspect.enum.filter((x) => x !== 'operation');
  delete sel.properties.op;
  delete sel.dependentRequired.op;
  s.$defs.composer.properties.operations = { $ref: 'https://www.sidefx.io/contracts/workbench/compose/promotion-defs/v3.json#/$defs/operations', $comment: 'The candidate’s operations in order, as a promotion would declare them (drawn above the canvas; no read).' };
  write(f, s);
}

// ------------------------------------------------------------------ notices: the two the segment needed are gone
const GONE_NOTICES = ['card-called', 'segment-removed'];
{
  const strip = (v) => {
    if (Array.isArray(v)) v.forEach(strip);
    else if (v && typeof v === 'object') {
      for (const k of ['required', 'enum']) if (Array.isArray(v[k]) && GONE_NOTICES.some((n) => v[k].includes(n))) v[k] = v[k].filter((x) => !GONE_NOTICES.includes(x));
      if (v.properties) for (const n of GONE_NOTICES) delete v.properties[n];
      Object.values(v).forEach(strip);
    }
  };
  for (const f of ['contracts/content/workbench.schema.json', 'contracts/query/workbench.schema.json']) { const s = read(f); strip(s); write(f, s); }
  const f = 'src/content/workbench.json';
  const c = read(f);
  for (const n of GONE_NOTICES) delete c.notices[n];
  c.notices['composition-derived'] = 'Derived: the composition binds that capability as the provider of one operation. Nothing of the run was copied.';
  c.notices['not-derivable'] = 'Nothing was derived: this run holds no such call.';
  write(f, c);
}

// ------------------------------------------------------------------ policy: promotion by reference
const FORMS = {
  capability: 'capability {target}',
  intent: 'intent: {intent}',
  outcome: 'outcome: the outcome of {last}, as it answered it.',
  inquiries: ['inquiry: {intent}', 'inquiry: What does {target} answer?'],
  inputContract: 'input contract {target}-request.v1 {schema}',
  outputContract: 'output contract {target}-result.v1 {schema}',
  display: 'cli display outcome as json',
  scenario: 'scenario {target} root terminal',
  given: 'given: a request {first} accepts',
  when: 'when: {providers} run in order, each bound as the provider of one operation',
  then: 'then: the outcome is what {last} answered',
  operation: 'operation {target}.{card} uses provider {capability}',
  input: 'input {member} from {from} $.{member}',
  outcomeFrom: 'outcome from {target}.{card} $',
};
{
  const f = 'contracts/policy/workbench.schema.json';
  const s = read(f);
  const c = s.properties.compose;
  const form = { type: 'string', minLength: 1, maxLength: 300, pattern: '^[^\\r\\n]+$' };
  const line = Object.keys(FORMS).filter((k) => k !== 'inquiries');
  c.properties.promotion = {
    type: 'object', additionalProperties: false, required: ['promote', 'change', 'sourceMaxChars', 'resultPointer', 'forms'],
    $comment: `v14 ${BY_REF}: promotion by reference. promote: the declared capability that makes a declared change (the estate’s governed writer), by identity. change: the declared-change envelope and the payload’s members beside the DSL text. sourceMaxChars: the estate compiler’s own bound on that text. resultPointer: where the run’s answer states the change’s disposition. forms: the DSL’s line forms, which src/lib/composition-dsl.js fills. Identities and grammar are data; no module names one. v11 to v13 named an import read and a clone promotion with proof cases: recorded as an architecture violation, gone.`,
    properties: {
      promote: c.properties.promotion.properties.promote,
      change: {
        type: 'object', additionalProperties: false, required: ['contractId', 'changeKind', 'payload'],
        $comment: 'The declared change a promotion asks for: the envelope’s contract and change kind, and every member of the payload except source, which the server writes from the saved candidate. The estate’s declared input contract judges the whole request when the invocation is prepared.',
        properties: {
          contractId: { type: 'string', minLength: 1, maxLength: 200 },
          changeKind: { type: 'string', minLength: 1, maxLength: 128 },
          payload: { type: 'object', minProperties: 1, maxProperties: 11, propertyNames: { pattern: '^[A-Za-z][A-Za-z0-9]{0,63}$' }, not: { required: ['source'] } },
        },
      },
      sourceMaxChars: { type: 'integer', minimum: 1, maximum: 65536 },
      resultPointer: { type: 'string', pattern: '^(/[^/~]+)+$', maxLength: 200 },
      forms: {
        type: 'object', additionalProperties: false, required: Object.keys(FORMS),
        $comment: 'One line form each, with {placeholders}: target (the new capability’s id), intent (the person’s words, on one line), first and last (the first and last provider’s capability ids), providers (every provider, in order), schema (a contract’s schema as JSON), card and capability (an operation’s card and its provider), member and from (an input member and the scenario or operation it is read from).',
        properties: { ...Object.fromEntries(line.map((k) => [k, form])), inquiries: { type: 'array', minItems: 1, maxItems: 4, items: form } },
      },
    },
  };
  delete c.properties.derive;
  c.required = c.required.filter((k) => k !== 'derive');
  write(f, s);
  const pf = 'src/policy/workbench.json';
  const p = read(pf);
  const was = p.compose.promotion.promote;
  p.compose.promotion = {
    promote: { capability: 'apply-declared-change', namespace: was.namespace, inputContract: 'declared-change.v1' },
    change: {
      contractId: 'declared-change.v1',
      changeKind: 'capability-from-dsl',
      payload: {
        contractId: 'capability-from-dsl-change.v1',
        isMcpTooling: true,
        verificationCapabilityId: 'read-harness-authoring-state',
        preflight: { input: { changeKind: 'capability-from-dsl', includeDefinitions: true }, expected: { disposition: 'terminated' } },
        route: { resolvedDisposition: 'terminated' },
      },
    },
    sourceMaxChars: 65536,
    resultPointer: '/disposition',
    forms: FORMS,
  };
  delete p.compose.derive;
  write(pf, p);
}

// ------------------------------------------------------------------ copy: the composer
{
  const PROMOTION = {
    promoteTitle: 'Promote to a new capability',
    promoteLede: 'The new capability is one scenario whose operations bind this composition’s capabilities as their providers, in the order you placed them. Nothing is copied: each operation names its capability by id, and the estate calls that capability as it is declared. Proposing prepares the exact request in your conversation; nothing runs until you approve it.',
    promoteCapability: 'Declared by {capability}',
    targetLabel: 'New capability id',
    purposeLabel: 'What it is for',
    promoteAction: 'Propose promotion',
    operationsTitle: 'Operations, in order',
    operation: '{card} uses provider {capability}',
    empty: 'This composition has no card, so there is nothing to bind. Place a capability, then promote.',
    review: 'Review and promote',
    proposedTitle: 'Promotion proposed',
    proposedText: 'To {target}, from r{revision}. Approve the exact request in the conversation.',
    proposedApprove: 'Review and approve the promotion',
    staleText: 'The candidate changed after this promotion was proposed, so its approval is refused. Propose it again for the candidate as it stands.',
    phase: 'Run: {phase}',
    sourceTitle: 'The DSL text the request carries',
    sourceChars: '{chars} characters',
    resultTitle: 'Promotion result',
    target: 'New capability',
    disposition: 'Declared change',
    failureTitle: 'The promotion was refused before anything was declared',
    failed: 'failed',
    runLink: 'Open the run',
  };
  const FED = { request: 'Takes the composition’s request', previous: 'Takes what the operation before it answered', nothing: 'Takes no request' };
  const DERIVED = {
    from: 'Derived from run {run}',
    binds: 'Binds {capability}, by reference',
    read: 'Read {time} by {who}',
    you: 'you',
    openRun: 'Its orchestration',
  };
  const f = 'contracts/content/workbench-compose.schema.json';
  const s = read(f);
  note(s, `By reference ${BY_REF}: promotion names the operations and the DSL text; derived says where a composition came from. The import, source, proof, scenario and captured-run words went with what they named.`);
  s.properties.promotion = texts(Object.keys(PROMOTION), { fed: texts(Object.keys(FED)) });
  s.properties.derived = texts(Object.keys(DERIVED));
  delete s.properties.scenario;
  delete s.properties.runCapture;
  s.required = [...s.required.filter((k) => k !== 'scenario' && k !== 'runCapture'), 'derived'];
  write(f, s);
  const cf = 'src/content/workbench-compose.json';
  const c = read(cf);
  c.promotion = { ...PROMOTION, fed: FED };
  delete c.scenario;
  delete c.runCapture;
  c.derived = DERIVED;
  write(cf, c);
}

// ------------------------------------------------------------------ copy: the run page's derive sheet
{
  const DERIVE = {
    action: 'Derive a composition',
    title: 'Derive a composition',
    from: 'Start from',
    fromCall: 'What {operation} called',
    fromRoot: 'What produced this run’s outcome',
    fromNote: 'The composition binds this capability as the provider of its first operation. Nothing of the run or of the capability is copied.',
    another: 'Another capability in this run: open its card and derive from it.',
    titleLabel: 'Title',
    note: 'Deriving makes a composition with one card. It runs nothing and needs no approval.',
    submit: 'Derive',
    cancel: 'Cancel',
  };
  const f = 'contracts/content/workbench-operations.schema.json';
  const s = read(f);
  note(s, `By reference ${BY_REF}: the derive sheet says what the composition will bind; the counts of copied operations and the captured run’s words are gone.`);
  s.properties.runs.properties.orchestration.properties.derive = texts(Object.keys(DERIVE));
  write(f, s);
  const cf = 'src/content/workbench-operations.json';
  const c = read(cf);
  c.runs.orchestration.derive = DERIVE;
  write(cf, c);
}

// ------------------------------------------------------------------ the declared read migration of stored compositions
{
  const POINTER = { type: 'string', pattern: '^(/[A-Za-z][A-Za-z0-9]{0,39}){1,6}$' };
  write('contracts/migrations/content.schema.json', {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://www.sidefx.io/contracts/migrations/content/v1.json',
    title: 'Content document migrations',
    description: 'src/store/migrations/content.json: declared upgrades for content documents stored under earlier contract versions. Every store applies them on read, in order, then validates the result against the collection’s contract (src/store/content/documents.js); documents still invalid are excluded and counted.',
    $comment: `v1 ${BY_REF}: the first is composition-by-reference, which reads compositions stored with a copied declaration, scenario or run without them.`,
    type: 'object',
    additionalProperties: false,
    required: ['$schema', 'migrations'],
    properties: {
      $schema: { const: '../../../contracts/editor/migrations/content.schema.json' },
      migrations: { type: 'array', 'x-uniqueBy': 'id', maxItems: 40, items: { $ref: '#/$defs/migration' } },
    },
    $defs: {
      pointer: { ...POINTER, $comment: 'A JSON pointer to a member of the stored document, by object members only.' },
      migration: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'collections', 'reason', 'when'],
        properties: {
          id: { type: 'string', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$', maxLength: 80 },
          collections: { type: 'array', minItems: 1, maxItems: 8, uniqueItems: true, items: { type: 'string', pattern: '^[a-z][a-z-]{0,39}$' }, $comment: 'The content collections it reads.' },
          reason: { type: 'string', minLength: 1, maxLength: 400 },
          when: { type: 'array', minItems: 1, maxItems: 12, uniqueItems: true, items: { $ref: '#/$defs/pointer' }, $comment: 'Applies to a document that holds any of these members, and to no other.' },
          gather: {
            type: 'array', maxItems: 8,
            $comment: 'In order: a member made from members the document holds, when it does not hold the target and holds every one of them (the first that applies wins a target).',
            items: {
              type: 'object', additionalProperties: false, required: ['to', 'from'],
              properties: { to: { $ref: '#/$defs/pointer' }, from: { type: 'object', minProperties: 1, maxProperties: 12, propertyNames: { pattern: '^[A-Za-z][A-Za-z0-9]{0,39}$' }, additionalProperties: { $ref: '#/$defs/pointer' } } },
            },
          },
          drop: { type: 'array', minItems: 1, maxItems: 12, uniqueItems: true, items: { $ref: '#/$defs/pointer' }, $comment: 'Members removed from the document, after gather.' },
          redigest: { type: 'array', maxItems: 2, uniqueItems: true, items: { $ref: '#/$defs/pointer' }, $comment: 'Composition candidates whose digest is made again from their meaning as it now stands (src/lib/composition.js candidateDigest).' },
        },
      },
    },
  });
  const FROM = '/candidate/derivedFrom';
  write('src/store/migrations/content.json', {
    $schema: '../../../contracts/editor/migrations/content.schema.json',
    migrations: [
      {
        id: 'composition-by-reference',
        collections: ['compositions', 'composition-revisions'],
        reason: 'Before 2026-11-16 a composition could carry a copied declaration (source), its copied operations (scenario), a whole run (runCapture), and a pending import, derivation or clone promotion: an architecture violation (docs/composition-by-reference.md). It is read by reference: its cards and bindings stay, the run it named becomes derivedFrom, and its digest is its meaning’s as it now stands.',
        when: ['/candidate/source', '/candidate/scenario', '/candidate/runCapture', '/import', '/derivation'],
        gather: [
          { to: FROM, from: { runId: '/candidate/scenario/derivedFrom/runId', call: '/candidate/scenario/derivedFrom/call', capabilityId: '/candidate/scenario/derivedFrom/capabilityId', readAt: '/candidate/scenario/derivedFrom/readAt', readBy: '/candidate/scenario/derivedFrom/readBy' } },
          { to: FROM, from: { runId: '/candidate/runCapture/source/runId', capabilityId: '/candidate/runCapture/run/root/capabilityId', readAt: '/candidate/runCapture/source/readAt', readBy: '/candidate/runCapture/source/readBy' } },
        ],
        drop: ['/candidate/source', '/candidate/scenario', '/candidate/runCapture', '/import', '/derivation', '/promotion'],
        redigest: ['/candidate'],
      },
    ],
  });
  const mf = 'contracts/manifest.json';
  const m = read(mf);
  const leadData = m.sources.findIndex((e) => e.schema === 'https://www.sidefx.io/contracts/migrations/lead/v1.json');
  if (leadData < 0) throw new Error('the lead migrations data entry');
  m.sources.splice(leadData + 1, 0, { schema: 'https://www.sidefx.io/contracts/migrations/content/v1.json', file: 'src/store/migrations/content.json', description: 'Declared upgrades for content documents stored under earlier contract versions; applied on read by every content store' });
  const section = Object.entries(m).find(([, v]) => Array.isArray(v) && v.some((e) => e.out === 'src/generated/validators/lead-migrations.js'));
  if (!section) throw new Error('the lead migrations validator entry');
  const at = section[1].findIndex((e) => e.out === 'src/generated/validators/lead-migrations.js');
  section[1].splice(at + 1, 0, { schema: 'https://www.sidefx.io/contracts/migrations/content/v1.json', out: 'src/generated/validators/content-migrations.js', description: 'The declared content document migrations are validated when the content stores load them (src/store/content/documents.js)' });
  write(mf, m);
  const bf = 'contracts/boundaries.json';
  const b = read(bf);
  const reading = b.boundaries.find((x) => x.id === 'content-storage-read');
  if (!reading) throw new Error('the content-storage-read boundary');
  reading.carries = `${reading.carries}, migrated forward from older document versions`;
  reading.contracts.unshift({ schema: 'https://www.sidefx.io/contracts/migrations/content/v1.json', enforcedBy: ['runtime-validator', 'runtime-data'] });
  write(bf, b);
  console.log('manifest: data entry', JSON.stringify(m.sources[leadData + 1]), 'validator section', section[0]);
}
console.log('data step ok');
