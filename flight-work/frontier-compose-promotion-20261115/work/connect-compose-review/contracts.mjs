// Step 3 (connect-compose-review): version the existing contracts that carry the imported source and the promotion
// (architecture.md 7.6: a semantic change publishes a new $id version), pointing them at
// contracts/workbench/compose/promotion-defs v1. Idempotent: run once on the base versions.
import fs from 'node:fs';

const root = new URL('../../../../', import.meta.url);
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, root), 'utf8'));
const write = (f, v) => fs.writeFileSync(new URL(f, root), JSON.stringify(v, null, 2) + '\n');
const DEFS = 'https://www.sidefx.io/contracts/workbench/compose/promotion-defs/v1.json';
const bump = (s, from, to) => { if (s.$id !== from) throw new Error(`${s.$id} is not ${from}`); s.$id = to; };
/** Replace every $ref value equal to `from` (or with that prefix) anywhere in the schema. */
const reref = (node, from, to) => {
  if (Array.isArray(node)) return node.forEach((n) => reref(n, from, to));
  if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) {
    if (k === '$ref' && typeof v === 'string' && v.startsWith(from)) node[k] = to + v.slice(from.length);
    else reref(v, from, to);
  }
};

// composition v3 -> v4: the candidate may carry an imported source; a pending import and the latest promotion.
{
  const f = 'contracts/workbench/composition.schema.json', s = read(f);
  bump(s, 'https://www.sidefx.io/contracts/workbench/composition/v3.json', 'https://www.sidefx.io/contracts/workbench/composition/v4.json');
  s.properties.candidate = { $ref: `${DEFS}#/$defs/candidate`, $comment: 'v4: workbench/compose-defs candidate plus its imported source (compose/promotion-defs candidate).' };
  s.properties.import = { $ref: `${DEFS}#/$defs/importRef`, $comment: 'v4: an import proposed in the composition\'s conversation and not yet applied.' };
  s.properties.promotion = { $ref: `${DEFS}#/$defs/promotionRef`, $comment: 'v4: the latest promotion proposed from this composition.' };
  s.$comment = `${s.$comment ?? ''} v4 (flight frontier-compose-promotion-20261115): the candidate carries an imported declaration (source) when one was imported; import and promotion record the import proposed and the latest promotion proposed, each with its turn.`.trim();
  write(f, s);
}
// composition-revision v1 -> v2: a kept revision is the candidate with its source; the import is a reason for a revision.
{
  const f = 'contracts/workbench/composition-revision.schema.json', s = read(f);
  bump(s, 'https://www.sidefx.io/contracts/workbench/composition-revision/v1.json', 'https://www.sidefx.io/contracts/workbench/composition-revision/v2.json');
  s.properties.candidate = { $ref: `${DEFS}#/$defs/candidate` };
  s.properties.intent = { anyOf: [{ $ref: 'https://www.sidefx.io/contracts/workbench/compose-defs/v1.json#/$defs/meaningIntent' }, { const: 'import' }], $comment: 'v2: import, the imported declaration applied as the candidate\'s source.' };
  s.$comment = `${s.$comment ?? ''} v2: the candidate is compose/promotion-defs candidate (its imported source kept with each revision); intent import.`.trim();
  write(f, s);
}
// compose/simulate v3 -> v4: review's admission is the promotion's state.
{
  const f = 'contracts/workbench/compose/simulate.schema.json', s = read(f);
  bump(s, 'https://www.sidefx.io/contracts/workbench/compose/simulate/v3.json', 'https://www.sidefx.io/contracts/workbench/compose/simulate/v4.json');
  s.$defs.review.properties.admission = { $ref: `${DEFS}#/$defs/admission`, $comment: 'v4: proposing for admission is declared (promote-capability-composition, policy/workbench compose.promotion): the promotion\'s state for an imported candidate.' };
  s.$defs.review.properties.source = { $ref: `${DEFS}#/$defs/sourceSummary`, $comment: 'v4: the imported declaration under review, when the candidate carries one.' };
  write(f, s);
}
// compose-view v7 -> v8: the summary names the imported source and a pending import; review is simulate v4's.
{
  const f = 'contracts/workbench/compose-view.schema.json', s = read(f);
  bump(s, 'https://www.sidefx.io/contracts/workbench/compose-view/v7.json', 'https://www.sidefx.io/contracts/workbench/compose-view/v8.json');
  reref(s, 'https://www.sidefx.io/contracts/workbench/compose/simulate/v3.json', 'https://www.sidefx.io/contracts/workbench/compose/simulate/v4.json');
  s.$defs.summary.properties.source = { $ref: `${DEFS}#/$defs/sourceSummary` };
  s.$defs.summary.properties.import = { $ref: `${DEFS}#/$defs/importSummary` };
  s.$comment = `${s.$comment ?? ''} v8 (flight frontier-compose-promotion-20261115): a composition's summary names its imported source and a pending import; review is compose/simulate v4 (the promotion's state).`.trim();
  write(f, s);
}
// policy/workbench v10 -> v11: compose.promotion, the declared capabilities an import and a promotion invoke (data).
{
  const f = 'contracts/policy/workbench.schema.json', s = read(f);
  bump(s, 'https://www.sidefx.io/contracts/policy/workbench/v10.json', 'https://www.sidefx.io/contracts/policy/workbench/v11.json');
  const sel = (what) => ({
    type: 'object', additionalProperties: false, required: ['capability', 'namespace'],
    $comment: `The declared capability ${what} invokes, by identity: a selection the invocation preparation resolves against the person's catalog and its declared root input contract (src/server/workbench/invocations.js).`,
    properties: {
      capability: { type: 'string', pattern: '^[a-z0-9][a-z0-9.-]{0,199}$' },
      namespace: { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}$' },
      inputContract: { type: 'string', minLength: 1, maxLength: 200 },
    },
  });
  s.properties.compose.properties.promotion = {
    type: 'object', additionalProperties: false, required: ['import', 'promote', 'proofCases'],
    $comment: 'v11 (flight frontier-compose-promotion-20261115): import reads a declared capability\'s complete authority into a composition (an approved run); promote proposes the saved candidate\'s promotion under a target identity with these proof cases. Identities are data; no module names one.',
    properties: {
      import: sel('an import'),
      promote: sel('a promotion'),
      proofCases: { type: 'array', minItems: 1, maxItems: 4, items: { type: 'object', additionalProperties: false, required: ['caseId', 'kind'], properties: { caseId: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]{0,63}$' }, kind: { enum: ['compiled-equivalence', 'installed-equivalence'] } } } },
    },
  };
  s.properties.compose.required = [...s.properties.compose.required, 'promotion'];
  write(f, s);
  const p = read('src/policy/workbench.json');
  p.$schema = p.$schema?.replace('/v10.json', '/v11.json') ?? p.$schema;
  p.compose.promotion = {
    import: { capability: 'read-declared-capability-document', namespace: 'sidefx:capabilities' },
    promote: { capability: 'promote-capability-composition', namespace: 'sidefx:capabilities', inputContract: 'composition-promotion-request.v1' },
    proofCases: [{ caseId: 'compiled', kind: 'compiled-equivalence' }, { caseId: 'installed', kind: 'installed-equivalence' }],
  };
  write('src/policy/workbench.json', p);
}
// content/workbench-compose v3 -> v4: the import and promotion words.
{
  const words = {
    importTitle: 'Import a declared capability',
    importLede: 'Read a declared capability’s complete authority into a new composition. Reading it is a run you approve in the composition’s conversation; applying it makes the composition’s next revision.',
    importTitleLabel: 'Title',
    importCapabilityLabel: 'Capability id',
    importAction: 'Propose the import',
    importPending: 'Import of {capability}',
    importPhase: 'Declaration read: {phase}',
    importApprove: 'Review and approve the read',
    importApply: 'Apply the imported declaration',
    importWaiting: 'Apply it once the read has completed.',
    sourceTitle: 'Imported declaration',
    sourceCapability: 'Capability',
    sourceRevision: 'Revision',
    sourceDigest: 'Document digest',
    sourceCounts: '{scenarios} scenarios, {operations} operations, {ports} ports',
    sourceContracts: 'Contracts',
    sourceSteps: 'Operations in order',
    sourceRun: 'Read in run',
    sourceReview: 'Review and promote',
    promoteTitle: 'Promote to a new capability',
    promoteLede: 'The estate re-expresses this candidate’s imported declaration under the identity you choose, mapping only the identifiers the source owns, compiles it, proves it equal to the source, declares it and reads it back. Proposing prepares the exact request in your conversation; nothing runs until you approve it.',
    promoteCapability: 'Declared by {capability}',
    targetLabel: 'New capability id',
    promoteAction: 'Propose promotion',
    proofCases: 'Proof cases',
    noSource: 'This candidate carries no imported declaration, so there is nothing to promote. Import a declared capability to promote it.',
    proposedTitle: 'Promotion proposed',
    proposedText: 'To {target}, from r{revision}. Approve the exact request in the conversation.',
    proposedApprove: 'Review and approve the promotion',
    staleText: 'The candidate changed after this promotion was proposed, so its approval is refused. Propose it again for the candidate as it stands.',
    phase: 'Run: {phase}',
    resultTitle: 'Promotion result',
    status: 'Status',
    target: 'New capability',
    mapping: 'Identity mapping',
    mappingCount: '{count} identifiers mapped',
    proof: 'Proof',
    passed: 'passed',
    failed: 'failed',
    installed: 'Installed declaration',
    installedRevision: 'Revision',
    dsl: 'Projected DSL',
    dslBytes: '{bytes} bytes',
    disposition: 'Declared change',
    failureTitle: 'The promotion was refused before anything was declared',
    runLink: 'Open the run',
  };
  const f = 'contracts/content/workbench-compose.schema.json', s = read(f);
  bump(s, 'https://www.sidefx.io/contracts/content/workbench-compose/v3.json', 'https://www.sidefx.io/contracts/content/workbench-compose/v4.json');
  s.properties.promotion = { type: 'object', additionalProperties: false, required: Object.keys(words), $comment: 'v4: the import and promotion words (flight frontier-compose-promotion-20261115).', properties: Object.fromEntries(Object.keys(words).map((k) => [k, { type: 'string', minLength: 1, maxLength: 600 }])) };
  s.required = [...s.required, 'promotion'];
  write(f, s);
  const c = read('src/content/workbench-compose.json');
  c.$schema = c.$schema.replace('/v3.json', '/v4.json');
  c.promotion = words;
  write('src/content/workbench-compose.json', c);
}
console.log('contracts versioned');
