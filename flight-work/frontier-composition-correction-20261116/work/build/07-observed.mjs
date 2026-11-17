// Build step 6b: the case contract and the two observations, restated by reference.
//   node flight-work/frontier-composition-correction-20261116/work/build/07-observed.mjs
import fs from 'node:fs';

const FLIGHT = 'frontier-composition-correction-20261116';
const BY_REF = `(flight ${FLIGHT}; docs/composition-by-reference.md CE1 to CE3)`;
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => { fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); console.log('wrote', f); };
const ODEFS = 'https://www.sidefx.io/contracts/workbench/compose/orchestration-defs/v3.json';
const PDEFS = 'https://www.sidefx.io/contracts/workbench/compose/promotion-defs/v3.json';
const CDEFS = 'https://www.sidefx.io/contracts/workbench/compose-defs/v1.json';
const DEFS = 'https://www.sidefx.io/contracts/workbench/defs/v2.json';
const fact = (comment) => ({ const: true, $comment: comment });
const facts = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fact(v)]));
const ID = { type: 'string', pattern: '^[a-z0-9]+(-[a-z0-9]+)*$' };

// ------------------------------------------------------------------ the case
{
  const f = 'contracts/workbench/composition-promotion-case.schema.json';
  const was = read(f);
  const run = structuredClone(was.oneOf[2].properties.run);
  run.required = ['runId', 'objective', 'readAt', 'abridged'];
  run.properties.abridged = {
    type: 'object', additionalProperties: false, required: ['kinds', 'members', 'events'],
    $comment: 'What of the run the case keeps: the kinds of event, and the payload members kept of each (CE2: a case keeps only the members its check reads).',
    properties: {
      kinds: was.oneOf[1].properties.run.properties.abridged.properties.kinds,
      members: { type: 'string', minLength: 1, maxLength: 2000 },
      events: { type: 'integer', minimum: 1, $comment: 'How many events the run kept in all.' },
      graphsLeftOut: { ...was.oneOf[1].properties.run.properties.abridged.properties.graphsLeftOut, items: { $ref: `${ODEFS}#/$defs/cursor` } },
    },
  };
  const contract = { type: 'object', additionalProperties: false, required: ['contractId', 'schema'], properties: { contractId: { type: 'string', minLength: 1, maxLength: 200 }, schema: { type: 'object', maxProperties: 12 } } };
  write(f, {
    $schema: was.$schema,
    $id: was.$id,
    title: 'Composition case',
    description: 'One run a composition is derived from and promoted by reference through the Capability Composer (test/fixtures/composition-promotion-cases): the run’s events, reduced to the members deriving and the Orchestration tab read; the output member that names what produced the run’s outcome, when the run answered one; the call derived from (root, or a call’s cursor) and the capability the composition must bind; and the declared contracts the fake estate answers for each capability the crawl binds, with the new capability’s id and purpose. Measured by observed/compose-orchestration and observed/composition-promotion.',
    $comment: `v5 ${BY_REF}: one form. The clone cases (a declaration’s whole document each) and the whole-run case (3.2 MB of a run’s events, graphs and edge testimony) went with the copying path; a case keeps only the members its check reads (CE2), and the shipped bound is architecture/composition-economy’s.`,
    type: 'object',
    additionalProperties: false,
    required: ['caseId', 'role', 'run', 'events', 'derive', 'expect', 'providers', 'target', 'purpose'],
    properties: {
      caseId: ID,
      role: { enum: ['primary', 'unrelated'] },
      run,
      events: { type: 'array', minItems: 1, maxItems: 400, items: { $ref: 'https://www.sidefx.io/contracts/external/sfx-api/event/v2.json' } },
      output: { type: 'object', maxProperties: 4, $comment: 'The run’s output, reduced to the member deriving reads (policy/workbench retained.producerPointer). Absent: the run answered none that names a producer.' },
      derive: { type: 'object', additionalProperties: false, required: ['call'], properties: { call: { $ref: `${ODEFS}#/$defs/executionKey` } } },
      expect: {
        type: 'object', additionalProperties: false, required: ['capabilityId', 'provenance'],
        $comment: 'The capability the derived composition binds, stated with its provenance, independently of the implementation.',
        properties: { capabilityId: { $ref: `${CDEFS}#/$defs/capabilityId` }, provenance: { type: 'string', minLength: 1, maxLength: 2000 } },
      },
      providers: {
        type: 'array', minItems: 2, maxItems: 4,
        $comment: 'The capabilities the crawl binds, the derived one first, each with the input and outcome contracts the fake estate answers for it (its schema only), and where they come from.',
        items: {
          type: 'object', additionalProperties: false, required: ['capabilityId', 'input', 'outcome', 'provenance'],
          properties: { capabilityId: { $ref: `${CDEFS}#/$defs/capabilityId` }, input: contract, outcome: contract, provenance: { type: 'string', minLength: 1, maxLength: 1000 } },
        },
      },
      target: { $ref: `${CDEFS}#/$defs/capabilityId` },
      purpose: { type: 'string', minLength: 1, maxLength: 400 },
    },
  });
}

// ------------------------------------------------------------------ observed/compose-orchestration
{
  const f = 'contracts/observed/compose-orchestration.schema.json';
  const was = read(f);
  write(f, {
    $schema: was.$schema,
    $id: was.$id,
    title: 'Independent compose orchestration observations',
    description: 'What the shared crawl measures for every composition case of test/fixtures/composition-promotion-cases (test/helpers/compose-orchestration.js): the run’s calls and each executed capability’s operations read from its own evidence for the Orchestration tab (src/lib/run-calls.js, orchestration-view.js), and the composition derived from it by reference (src/lib/composition.js, composition-dsl.js): one card for the capability that produced the run’s outcome or the call reached, the run named and nothing of it kept, the DSL that binds its cards as providers, and a composition stored in the earlier copying shape read through the declared migration. Each is computed again independently from the case’s events, output and statement. And what a person sees (screens): each case driven through the rendered pages and forms of the compose crawl. Every fact is required true: a fact the implementation does not meet is red. views holds what the builders made, so each is held to its view contract.',
    $comment: `v4 ${BY_REF}: the scenario, claim, segment, comparison and whole-run capture facts went with the copying path they measured.`,
    type: 'object',
    additionalProperties: false,
    required: ['caseId', 'rootFromAdmission', 'callsInCursorOrder', 'parentsFromEvidence', 'operationsFromInvokingCells', 'graphOrderIndependent', 'rolesFromInvocations', 'producerNamed', 'oneCard', 'noEvidenceCopied', 'provenanceOutsideDigest', 'editsCarryReference', 'operationsInPlacementOrder', 'dslByReference', 'sourceIndependentOfRun', 'storedReadByReference', 'layoutContained', 'layoutDisjoint', 'linksAnchored', 'kindsFromPolicy', 'views', 'screens'],
    properties: {
      caseId: ID,
      ...facts({
        rootFromAdmission: 'The run’s own capability is the one its admission names.',
        callsInCursorOrder: 'Every nested invocation is one call, in cursor order.',
        parentsFromEvidence: 'Each call’s parent is the call whose execution its parentRootExecutionId names (none: the run’s own).',
        operationsFromInvokingCells: 'Each call’s operation is its invoking cell’s id without the cell prefix.',
        graphOrderIndependent: 'Every kept graph’s operations, in the order an independent walk of its selection and sequence edges gives.',
        rolesFromInvocations: 'An operation is a call exactly when one of its execution’s invocations names its cell.',
        producerNamed: 'The capability deriving binds is the case’s: for the whole run, the one the run’s output names at policy/workbench retained.producerPointer when the run’s own capability called it (the last such call), else the run’s own; for a call, the capability that call reached.',
        oneCard: 'The derived candidate holds one card, for that capability, and no binding; derivedFrom names the run, the call that reached it (absent when it is the run’s own) and the capability.',
        noEvidenceCopied: 'The derived candidate holds only its revision, digest, derivedFrom, cards and bindings, and no execution id, cell id, graph digest or event id of the run appears in it.',
        provenanceOutsideDigest: 'Naming another run or reader leaves the digest unchanged; another card changes it.',
        editsCarryReference: 'Placing, binding, unbinding, removing, repinning, restoring and a proposal’s meaning applied each carry derivedFrom unchanged.',
        operationsInPlacementOrder: 'With the case’s providers placed in order, the operations are its cards in that order: the first fed by the composition’s request, the second by the first when a binding joins them and by nothing when none does.',
        dslByReference: 'The DSL names each operation’s provider by its id in one uses provider line, in order; maps each top-level member of the first provider’s input from the scenario and, when bound, each of the second’s from the operation before it; answers the last operation’s outcome; and holds no schema but the first provider’s input and the last provider’s outcome.',
        sourceIndependentOfRun: 'The DSL text is the same whether the run’s events are whole or reduced to its admission and exit, and is within policy/workbench compose.promotion.sourceMaxChars: its size never follows the run’s.',
        storedReadByReference: 'A composition and a kept revision stored in the earlier copying shape (a copied declaration, scenario and run capture, a pending import and derivation) are read through the declared migration: valid, cards and bindings kept, the run named as derivedFrom, the digest made again.',
        layoutContained: 'Every placed box lies inside its extent.',
        layoutDisjoint: 'No two placed boxes overlap.',
        linksAnchored: 'Every link starts on its row’s card and ends on its target’s, and the row calls the target.',
        kindsFromPolicy: 'Every kind drawn is the policy’s word, icon and tone for its port, or the port itself when no kind maps it.',
      }),
      views: {
        type: 'object', additionalProperties: false, required: ['orchestrations', 'candidate', 'operations'],
        properties: {
          orchestrations: { type: 'array', minItems: 1, items: { $ref: `${ODEFS}#/$defs/orchestration` } },
          candidate: { $ref: `${ODEFS}#/$defs/candidate` },
          operations: { $ref: `${PDEFS}#/$defs/operations` },
        },
      },
      screens: {
        type: 'object', additionalProperties: false, required: ['orchestrationDrawn', 'sheetByReference', 'derivedWithoutRun', 'operationsDrawn'],
        $comment: 'What a person sees and does, measured by the compose crawl (test/helpers/workbench-compose-promotion.js) on each page’s drawn context and words.',
        properties: facts({
          orchestrationDrawn: 'Through the turn’s link to its run’s Orchestration tab and every card opened by its rendered link: every call the run made is drawn, from the operation that made it, leading to the card of the capability it reached.',
          sheetByReference: 'The derive sheet (the run bar’s Derive for the whole run, a card’s for a call) names the capability the composition will bind, the case’s, and offers nothing copied.',
          derivedWithoutRun: 'Deriving makes a composition with that one card and the run named, admits no run and proposes no turn.',
          operationsDrawn: 'The composer and the review draw the operations in order with each provider and what feeds it; a second card placed and bound through the rendered forms is fed by the first.',
        }),
      },
    },
  });
}

// ------------------------------------------------------------------ observed/composition-promotion
{
  const f = 'contracts/observed/composition-promotion.schema.json';
  const was = read(f);
  write(f, {
    $schema: was.$schema,
    $id: was.$id,
    title: 'Independent composition promotion observations',
    description: 'What the shared crawl measures when a composition derived from each case is promoted by reference (test/helpers/workbench-compose-promotion.js): the review’s promotion form; the proposed turn’s request, a declared change whose DSL text binds the composition’s capabilities as providers and carries nothing of their declarations or of the run; its conformance to the declared input; a change of meaning refusing the earlier preparation at approval; one admission per approval; and the change’s disposition drawn. Every fact is required true: a fact the implementation does not meet is red.',
    $comment: `v2 ${BY_REF}: the import, the lossless source, the identity mapping and the clone’s equivalence went with the clone path they measured.`,
    type: 'object',
    additionalProperties: false,
    required: ['caseId', 'layoutPreserves', 'requestByReference', 'requestConforms', 'sourceDrawn', 'semanticEditInvalidates', 'reproposed', 'promotionAdmitted', 'duplicateSingle', 'resultDrawn'],
    properties: {
      caseId: ID,
      ...facts({
        layoutPreserves: 'Moving a card changes neither the candidate’s digest nor the operations drawn.',
        requestByReference: 'The proposed turn invokes the policy’s declared writer with its declared change: the policy’s envelope and payload members, and a DSL text naming each card’s capability once as a provider, in order, holding no execution id or event id of the run and no provider schema but the interface’s two.',
        requestConforms: 'The request conforms to the declared input contract the estate answers for the writer.',
        sourceDrawn: 'The review draws the DSL text the proposed request carries, exactly.',
        semanticEditInvalidates: 'A change of meaning after the proposal refuses the earlier preparation at approval.',
        reproposed: 'Proposing again makes a new turn for the candidate as it stands.',
        promotionAdmitted: 'Approving the current proposal admits it.',
        duplicateSingle: 'The same approval posted twice admits one run.',
        resultDrawn: 'The review draws the change’s disposition as the run answered it, with the new capability.',
      }),
    },
  });
}
console.log('observed step ok');
