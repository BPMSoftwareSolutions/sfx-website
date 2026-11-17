// Build step 2: the contracts and the data they govern, by reference. Schema meanings change here without touching any
// $id; 04-versions.mjs then gives every changed contract its next version and rewrites every reference.
//   node flight-work/frontier-composition-correction-20261116/work/build/03-contracts.mjs
import fs from 'node:fs';

const FLIGHT = 'frontier-composition-correction-20261116';
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => { fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); console.log('wrote', f); };
const note = (s, text) => { s.$comment = `${s.$comment ?? ''} ${text}`.trim(); };
const BY_REF = `(flight ${FLIGHT}; docs/composition-by-reference.md CE1 to CE3)`;

// ------------------------------------------------------------------ compose/orchestration-defs
{
  const f = 'contracts/workbench/compose/orchestration-defs.schema.json';
  const s = read(f);
  const d = s.$defs;
  const was = d.candidate.properties;
  s.title = 'Compose orchestrations: definitions';
  s.description = 'What the workbench draws of a run’s orchestration and keeps of a composition derived from one, by reference: the candidate (cards, bindings, an optional basis and where it was derived from), the run page’s Orchestration tab drawn from the run’s own kept evidence (the call tree as placed cards and links), and its derive sheet.';
  note(s, `By reference ${BY_REF}: a candidate names the capabilities it binds and the run it came from; it carries no declaration, no copied operation and no run evidence. The scenario, claim, segment, comparison and derivation definitions of the copying path are gone, and derivedFrom names the run and, when the capability is a call’s, that call.`);
  d.derivedFrom = {
    type: 'object', additionalProperties: false, required: ['runId', 'capabilityId', 'readAt', 'readBy'],
    $comment: 'Where a candidate was derived from: the run, the call of it that reached the capability (absent when the capability is the run’s own), that capability, and whose read of the run it was and when. A reference: nothing of the run is kept. Provenance, outside the digest.',
    properties: { runId: d.derivedFrom.properties.runId, call: d.derivedFrom.properties.call, capabilityId: d.derivedFrom.properties.capabilityId, readAt: d.derivedFrom.properties.readAt, readBy: d.derivedFrom.properties.readBy },
  };
  d.candidate = {
    type: 'object', additionalProperties: false, required: ['revision', 'digest', 'cards', 'bindings'],
    $comment: 'A composition candidate: its cards (pins of declared capabilities) and bindings, the admitted assembly it derives from when it has one, and the run it was derived from when it was. Closed: it has no member for a declaration’s document, a copied operation or a run’s evidence, so none can be stored. Its operations are its cards in the order they were placed.',
    properties: { revision: was.revision, digest: was.digest, basis: was.basis, derivedFrom: { $ref: '#/$defs/derivedFrom' }, cards: was.cards, bindings: was.bindings },
  };
  d.deriveSheet = {
    type: 'object', additionalProperties: false, required: ['call', 'capabilityId', 'derivable'],
    $comment: 'The derive sheet (?derive=root or a call’s cursor): what the new composition will bind as the provider of its one operation: the capability the run’s output names as its outcome’s producer or the run’s own (root), or the capability the call reached, with the operation that called it. Nothing of the run or of the capability is copied, so every call the run holds is derivable; not-found when the run holds no such call. Deriving posts workbench/input/compose-derive.',
    properties: {
      call: d.deriveSheet.properties.call, capabilityId: d.deriveSheet.properties.capabilityId, operationId: d.deriveSheet.properties.operationId, local: d.deriveSheet.properties.local,
      derivable: { type: 'boolean' }, refusal: { enum: ['not-found'] },
    },
    if: { type: 'object', required: ['derivable'], properties: { derivable: { const: true } } },
    then: { not: { required: ['refusal'] } },
    else: { required: ['refusal'] },
  };
  for (const k of ['shownBy', 'claim', 'operation', 'scenario', 'derivationRef', 'scenarioSummary', 'claimView', 'scenarioOperation', 'segment', 'scenarioView', 'operationView', 'comparison', 'operationKey']) delete d[k];
  write(f, s);
}

// ------------------------------------------------------------------ compose/promotion-defs
{
  const f = 'contracts/workbench/compose/promotion-defs.schema.json';
  const s = read(f);
  const d = s.$defs;
  s.title = 'Capability Composer: promotion definitions';
  s.description = 'What the Capability Composer keeps and draws for promoting a composition into a new declared capability by reference: the latest promotion a composition proposed, and the review’s promotion state with the operations it would declare.';
  note(s, `By reference ${BY_REF}: a promotion declares a capability whose operations bind the composition’s cards as providers. The imported source, its authority and answer, the pending import and the proof cases of the clone form are gone.`);
  for (const k of ['candidate', 'source', 'authority', 'importRef', 'answer', 'sourceSummary', 'importSummary']) delete d[k];
  d.admission = {
    type: 'object', additionalProperties: false, required: ['state'],
    $comment: 'Review before admission, the proposal and the change followed (screens 27 to 29). empty: the candidate has no card, so there is nothing to bind. ready: the target form, with the declared capability that makes the change and the operations as they would be declared (each card in the order placed, bound as provider, and what feeds its request). proposed: the latest promotion and its turn’s phase, stale when the candidate changed since (approval is then refused). finished: the run’s declared-change disposition as answered, or its failure.',
    properties: {
      state: { enum: ['empty', 'ready', 'proposed', 'finished'] },
      capability: d.admission.properties.capability,
      operations: {
        type: 'array', maxItems: 40,
        items: {
          type: 'object', additionalProperties: false, required: ['card', 'capabilityId', 'fed'],
          properties: {
            card: { $ref: 'https://www.sidefx.io/contracts/workbench/compose-defs/v1.json#/$defs/cardId' },
            capabilityId: { $ref: 'https://www.sidefx.io/contracts/workbench/compose-defs/v1.json#/$defs/capabilityId' },
            fed: { enum: ['request', 'previous', 'nothing'], $comment: 'What feeds the operation’s request: the composition’s own request (the first), the operation before it (a binding joins the two cards), or nothing (the estate sends its provider an empty request).' },
          },
        },
      },
      promotion: d.admission.properties.promotion, phase: d.admission.properties.phase, stale: d.admission.properties.stale, runId: d.admission.properties.runId,
      disposition: { type: 'string', minLength: 1, maxLength: 200, $comment: 'The declared change’s disposition as the run answered it (policy/workbench compose.promotion.resultPointer).' },
      failure: d.admission.properties.failure,
    },
  };
  write(f, s);
}

// ------------------------------------------------------------------ compose/promotion-request: the declared change as prepared
write('contracts/workbench/compose/promotion-request.schema.json', {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://www.sidefx.io/contracts/workbench/compose/promotion-request/v1.json',
  title: 'Composition promotion request',
  description: 'What the Capability Composer prepares to promote a composition by reference: one declared change for the estate’s governed writer (policy/workbench compose.promotion.promote), whose payload carries the composition’s DSL text. The text names each provider capability by id; it holds no capability’s declaration. The server writes it from the person’s saved candidate and their own reads; nothing here comes from the post. The estate’s own declared input contract judges it again when the invocation is prepared.',
  $comment: `v2 ${BY_REF}: replaces the clone request, which carried an imported capability’s whole declaration. The envelope’s members are the estate’s declared-change.v1; the payload’s other members are policy data (policy/workbench compose.promotion.change). source is bounded by the estate compiler’s own bound.`,
  type: 'object',
  additionalProperties: false,
  required: ['contractId', 'changeKind', 'payload'],
  properties: {
    contractId: { type: 'string', minLength: 1, maxLength: 200 },
    changeKind: { type: 'string', minLength: 1, maxLength: 128 },
    payload: {
      type: 'object',
      required: ['source'],
      maxProperties: 12,
      properties: { source: { type: 'string', minLength: 1, maxLength: 65536, $comment: 'The composition’s DSL text (src/lib/composition-dsl.js).' } },
    },
  },
  examples: [
    {
      contractId: 'declared-change.v1',
      changeKind: 'capability-from-dsl',
      payload: {
        contractId: 'capability-from-dsl-change.v1',
        source: 'capability sample-composed\nintent: Read the widget state.\noutcome: the outcome of read-widget-state, as it answered it.\ninquiry: Read the widget state.\ninput contract sample-composed-request.v1 {"type":"object"}\noutput contract sample-composed-result.v1 {"type":"object"}\ncli display outcome as json\nscenario sample-composed root terminal\ngiven: a request read-widget-state accepts\nwhen: read-widget-state runs, bound as the provider of one operation\nthen: the outcome is what read-widget-state answered\noperation sample-composed.c1 uses provider read-widget-state\noutcome from sample-composed.c1 $\n',
        isMcpTooling: true,
      },
    },
  ],
});
for (const f of ['contracts/workbench/compose/promotion-result.schema.json', 'contracts/workbench/compose/imported-declaration.schema.json', 'contracts/workbench/compose/run-capture.schema.json',
  'contracts/workbench/input/compose-import.schema.json', 'contracts/workbench/input/compose-import-apply.schema.json', 'contracts/workbench/input/compose-derive-apply.schema.json', 'contracts/workbench/input/compose-segment-remove.schema.json']) { fs.rmSync(f); console.log('removed', f); }

// ------------------------------------------------------------------ the stored composition and its kept revision
/** A stored example without the copied members; a run it named becomes derivedFrom. The digest is recomputed by 05. */
const byReference = (doc) => {
  const c = doc.candidate;
  const from = c.scenario?.derivedFrom ?? (c.runCapture ? { runId: c.runCapture.source.runId, capabilityId: c.runCapture.run.root.capabilityId, readAt: c.runCapture.source.readAt, readBy: c.runCapture.source.readBy } : undefined);
  const { source: _s, scenario: _sc, runCapture: _r, ...candidate } = c;
  const { import: _i, derivation: _d, ...rest } = doc;
  return { ...rest, candidate: { ...candidate, ...(from ? { derivedFrom: from } : {}) } };
};
{
  const f = 'contracts/workbench/composition.schema.json';
  const s = read(f);
  note(s, `By reference ${BY_REF}: the candidate carries no imported source, scenario or run capture, and the composition no pending import or derivation; a composition stored with them is read through the declared migration of src/store/content/documents.js.`);
  delete s.properties.import;
  delete s.properties.derivation;
  s.properties.candidate.$comment = 'The candidate: cards, bindings, an optional basis and where it was derived from (compose/orchestration-defs candidate).';
  s.properties.promotion.$comment = 'The latest promotion proposed from this composition.';
  s.examples = (s.examples ?? []).map(byReference);
  write(f, s);
}
{
  const f = 'contracts/workbench/composition-revision.schema.json';
  const s = read(f);
  note(s, `By reference ${BY_REF}: the candidate carries no imported source, scenario or run capture. The intents import and remove-segment stay in the list: they are what made revisions already kept.`);
  s.examples = (s.examples ?? []).map(byReference);
  write(f, s);
}

// ------------------------------------------------------------------ view data
{
  const f = 'contracts/workbench/compose-view.schema.json';
  const s = read(f);
  const d = s.$defs;
  note(s, `By reference ${BY_REF}: the summary names where the candidate was derived from; the imported source, the pending import and derivation, the scenario, the operation and comparison views and the captured run are gone.`);
  for (const k of ['source', 'import', 'scenario', 'derivation', 'runCapture']) delete d.summary.properties[k];
  d.summary.properties.derivedFrom = { $ref: 'https://www.sidefx.io/contracts/workbench/compose/orchestration-defs/v3.json#/$defs/derivedFrom' };
  for (const k of ['scenario', 'operation', 'compare', 'runCapture']) delete d.composer.properties[k];
  for (const k of ['scenario', 'runCapture']) delete d.review.properties[k];
  delete d.runCapture;
  write(f, s);
}
{
  const f = 'contracts/workbench/compose/simulate.schema.json';
  const s = read(f);
  note(s, `By reference ${BY_REF}: the review has no imported source; its admission is compose/promotion-defs admission.`);
  const strip = (v) => { if (Array.isArray(v)) v.forEach(strip); else if (v && typeof v === 'object') { if (v.properties?.source?.$ref?.includes('#/$defs/sourceSummary')) delete v.properties.source; Object.values(v).forEach(strip); } };
  strip(s);
  write(f, s);
}
{
  const f = 'contracts/workbench/compose/catalog.schema.json';
  const s = read(f);
  const strip = (v) => { if (Array.isArray(v)) v.forEach(strip); else if (v && typeof v === 'object') { if (v.properties?.runCapture) delete v.properties.runCapture; Object.values(v).forEach(strip); } };
  strip(s);
  note(s, `By reference ${BY_REF}: a listed composition has no captured run.`);
  write(f, s);
}
{
  const f = 'contracts/query/workbench.schema.json';
  const s = read(f);
  delete s.properties.op;
  delete s.properties.compare;
  s.properties.inspect.enum = s.properties.inspect.enum.filter((x) => x !== 'operation');
  note(s, `By reference ${BY_REF}: op, compare and inspect=operation went with the scenario they addressed.`);
  write(f, s);
}

// ------------------------------------------------------------------ inputs
{
  const f = 'contracts/workbench/input/compose-derive.schema.json';
  const s = read(f);
  s.title = 'Derive a composition from a run';
  s.description = 'A new composition derived from a run, by reference: one card for the capability the run’s output names as its outcome’s producer or the run’s own (root), or the capability one call reached (its cursor), with the run named as where it came from. The server reads the run’s events and output with the viewer’s own session and resolves the card from their own catalog and details reads; nothing of the run or of the capability is copied, no turn is proposed and nothing is admitted. Posted capability identities are never trusted.';
  s.$comment = `A selection only ${BY_REF}: the run is read with the person’s own bearer, and the capability is the run’s answer, never the post’s. v1 to v3 derived by copying (a declaration imported whole, then a whole run captured); that path is recorded as an architecture violation and is gone.`;
  write(f, s);
}
{
  const f = 'contracts/workbench/input/compose-promote.schema.json';
  const s = read(f);
  s.description = 'Promoting a saved composition into a new declared capability by reference: the candidate’s revision and digest as the form was rendered, the new capability’s id and the person’s words for what it is for. The server writes the DSL text from the saved candidate and prepares the declared change; nothing is admitted until the proposed turn is approved (W1).';
  s.required = [...s.required, 'purpose'];
  s.properties.purpose = { type: 'string', minLength: 1, maxLength: 400, $comment: 'What the new capability is for, in the person’s words: its intent line.' };
  s.$comment = `The post names the target, the person’s words and the candidate it was rendered for, nothing of the candidate itself: the request is built from the stored candidate (workbench/compose/promotion-request) ${BY_REF}. purpose, not intent: intent is the post’s own discriminator.`;
  if (s.examples) s.examples = s.examples.map((e) => ({ ...e, target: 'executive-financial-report-composed', purpose: 'Generate the executive financial report for a ticker.' }));
  write(f, s);
}
console.log('contracts step ok');
