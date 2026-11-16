// Flight frontier-compose-orchestration-f1-20261115, authoring the foundation, part 1: the rule changes of event v2,
// composition v5, composition-revision v3, runs v2 and policy/workbench v12, as structured edits (every contract here
// round-trips through JSON.stringify(_, null, 2), so nothing else of a file moves). Run once from the repository root.
import fs from 'node:fs';

const B = 'https://www.sidefx.io/contracts/';
const OD = `${B}workbench/compose/orchestration-defs/v1.json#/$defs/`;
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`);
const events = JSON.parse(fs.readFileSync(new URL('events-94573e62.json', import.meta.url), 'utf8')).events;
const real = (cursor) => structuredClone(events.find((e) => e.cursor === cursor));

// ---------------------------------------------------------------- external/sfx-api/event v2
{
  const f = 'contracts/external/sfx-api/event.schema.json';
  const s = read(f);
  const branch = (kind) => s.allOf.find((b) => b.if?.properties?.kind?.const === kind);
  // run.admitted: the capability's subject and namespace, read for the run's own capability (src/lib/run-calls.js).
  branch('run.admitted').then.properties.payload.properties.capability = {
    type: 'object',
    properties: {
      subject: { type: 'string', minLength: 1, maxLength: 200 },
      namespace: { type: 'string', minLength: 1, maxLength: 200 },
    },
    $comment: "v2: the admitted capability (subject) and its namespace, read as the run's own capability (src/lib/run-calls.js); its other members are tolerated.",
  };
  const nested = branch('nested-capability-invocation.v1').then.properties.payload.properties;
  nested.scenarioId = { type: 'string', minLength: 1, maxLength: 200, $comment: "v2: the scenario the call entered: its graph's operations are ordered from it (src/lib/run-calls.js)." };
  nested.invokingCellId = {
    type: 'string',
    minLength: 1,
    maxLength: 400,
    $comment: "v2: the cell that made the call (cell:<altitude>:<operation id>): the operation a call is drawn from (slice 1, decision 1). Not patterned: its form is the kernel's, and the reader strips the prefix only when present.",
  };
  const graphBranch = {
    $comment: "v2: an executed capability's graph (docs/compose-orchestration-plan.md 2): its cells (each operation is a cell whose parent is a scenario cell; its port is its authority) and its edges (sequence and selection give the order), matched to the call that reached it by rootExecutionId. Typed only in what src/lib/run-calls.js reads; every other member of a cell, an edge or the payload is tolerated.",
    if: { type: 'object', required: ['kind'], properties: { kind: { const: 'execution-graph-captured.v1' } } },
    then: {
      type: 'object',
      properties: {
        payload: {
          type: 'object',
          required: ['rootExecutionId', 'cells', 'edges'],
          properties: {
            rootExecutionId: { type: 'string', minLength: 1, maxLength: 4000 },
            canonicalGraphDigest: { type: 'string', maxLength: 200 },
            cells: {
              type: 'array',
              maxItems: 20000,
              items: {
                type: 'object',
                required: ['cellId'],
                properties: {
                  cellId: { type: 'string', minLength: 1, maxLength: 400 },
                  kind: { type: 'string', maxLength: 64 },
                  authorityId: { type: 'string', maxLength: 400 },
                  parentCellId: { anyOf: [{ type: 'null' }, { type: 'string', maxLength: 400 }] },
                },
              },
            },
            edges: {
              type: 'array',
              maxItems: 20000,
              items: {
                type: 'object',
                properties: {
                  kind: { type: 'string', maxLength: 64 },
                  from: { type: 'object', properties: { cellId: { type: 'string', maxLength: 400 } } },
                  to: { type: 'object', properties: { cellId: { type: 'string', maxLength: 400 } } },
                },
              },
            },
          },
        },
      },
    },
  };
  const at = s.allOf.findIndex((b) => b.if?.properties?.kind?.const === 'execution-outcome-returned.v1');
  s.allOf.splice(at, 0, graphBranch);
  // Real examples of run 94573e62 (OV3, "Generate a financial performance report for MSFT", 2026-11-12), appended so
  // every kind's first example (the fake API's script) is unchanged: its admission, the act's call, a whole graph
  // (deliver-estate-artifact's: two operations, a sequence and a return), and the act's return.
  s.examples.push(real(1), real(150), real(1612), real(1639));
  write(f, s);
}

// ---------------------------------------------------------------- workbench/composition v5
{
  const f = 'contracts/workbench/composition.schema.json';
  const s = read(f);
  s.properties.candidate = { $ref: `${OD}candidate`, $comment: "v5: workbench/compose/promotion-defs candidate plus its scenario (compose/orchestration-defs candidate): a derived composition's operations in order, its calls claimed." };
  s.properties.derivation = { $ref: `${OD}derivationRef`, $comment: 'v5: a derivation proposed and not yet applied (OD11): the run and call it derives from; its import read is the pending import beside it.' };
  s.dependentRequired = { ...s.dependentRequired, derivation: ['import'] };
  const derived = JSON.parse(fs.readFileSync(new URL('derived-composition.json', import.meta.url), 'utf8'));
  s.examples.push(derived);
  write(f, s);
}

// ---------------------------------------------------------------- workbench/composition-revision v3
{
  const f = 'contracts/workbench/composition-revision.schema.json';
  const s = read(f);
  s.properties.candidate = { $ref: `${OD}candidate` };
  s.properties.intent.anyOf.push({ const: 'remove-segment' });
  s.properties.intent.$comment = `${s.properties.intent.$comment} v3: remove-segment, the scenario's segment removed (src/lib/composition.js removeSegment); a derivation applied is derive.`;
  const derived = JSON.parse(fs.readFileSync(new URL('derived-composition.json', import.meta.url), 'utf8'));
  s.examples.push({ id: `${derived.id}.${derived.candidate.revision}`, compositionId: derived.compositionId, principalId: derived.principalId, at: derived.updatedAt, by: 'edit', intent: 'derive', ref: { conversationId: derived.conversationId, turn: 'tq7k2m9x4c1' }, candidate: derived.candidate });
  write(f, s);
}

// ---------------------------------------------------------------- workbench/operations/runs v2
{
  const f = 'contracts/workbench/operations/runs.schema.json';
  const s = read(f);
  s.$defs.tab = {
    anyOf: [{ $ref: `${B}workbench/operations-defs/v1.json#/$defs/runTab` }, { const: 'orchestration' }],
    $comment: "v2: a run page's tabs: operations-defs runTab (7.8) and orchestration (docs/compose-orchestration-plan.md 7.4), declared here once for the query, the page and the copy.",
  };
  s.$defs.run.properties.tab = { $ref: '#/$defs/tab' };
  s.$defs.run.properties.orchestration = { $ref: `${OD}orchestration`, $comment: "v2: with tab orchestration, the run's calls as a tree from its retained events (compose/orchestration-defs orchestration)." };
  s.$defs.run.allOf = [
    ...(s.$defs.run.allOf ?? []),
    {
      $comment: 'v2: only the Orchestration tab carries the orchestration.',
      if: { type: 'object', required: ['orchestration'] },
      then: { type: 'object', required: ['tab'], properties: { tab: { const: 'orchestration' } } },
    },
  ];
  write(f, s);
}

// ---------------------------------------------------------------- policy/workbench v12
{
  const f = 'contracts/policy/workbench.schema.json';
  const s = read(f);
  const c = s.properties.compose;
  c.required.push('callKinds', 'tree');
  const word = { type: 'string', minLength: 1, maxLength: 80, pattern: '^[^\\u0000-\\u001f\\u007f]*\\S[^\\u0000-\\u001f\\u007f]*$' };
  const icon = { $ref: `${B}generated/workbench-icon-names.json`, $comment: "An icon of the workbench's sprite (src/views/workbench/icons.js), by name." };
  const tone = { $ref: `${B}workbench/outcome-defs/v2.json#/$defs/tone` };
  const platform = { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$' };
  const kind = { type: 'string', pattern: '^[A-Z][A-Z0-9_]{0,39}$' };
  c.properties.callKinds = {
    type: 'object',
    additionalProperties: false,
    required: ['platforms', 'kinds', 'unmapped'],
    $comment: "v12 (docs/compose-orchestration-plan.md OD4, OD6; flight frontier-compose-orchestration-f1-20261115): the estate's kinds of call, as data (not a second graph vocabulary: the kinds and their words are the estate's, and a new one is a data edit). platforms: the calling cell's port platform (its authorityId without operation:) to the kind; kinds: each kind's word, icon and tone (workbench/outcome-defs v2 tone; the design's orchid is neutral, told apart by its icon); unmapped: how a platform no entry maps is drawn, with the platform itself as its word (truthful). No module names a kind or a platform.",
    properties: {
      platforms: { type: 'object', maxProperties: 100, propertyNames: platform, additionalProperties: kind },
      kinds: {
        type: 'object',
        maxProperties: 40,
        propertyNames: kind,
        additionalProperties: { type: 'object', additionalProperties: false, required: ['word', 'icon', 'tone'], properties: { word, icon, tone } },
      },
      unmapped: { type: 'object', additionalProperties: false, required: ['icon', 'tone'], properties: { icon, tone } },
    },
  };
  const px = (min, max) => ({ type: 'integer', minimum: min, maximum: max });
  c.properties.tree = {
    type: 'object',
    additionalProperties: false,
    required: ['width', 'gap', 'head', 'row', 'foot', 'vgap', 'callsMax', 'operationsMax'],
    $comment: "v12: the orchestration's and the scenario's tree (src/lib/orchestration-view.js tidyLayout), in CSS pixels: a card's width, the gap between columns, a card's head, one row, its foot and the gap between stacked cards; callsMax, the calls the Orchestration tab draws (compose/orchestration-defs orchestration cards: at most its 501 less the run's own); operationsMax, a scenario's operations (at most its 400).",
    properties: { width: px(120, 600), gap: px(16, 300), head: px(20, 120), row: px(16, 80), foot: px(12, 80), vgap: px(4, 120), callsMax: px(1, 500), operationsMax: px(1, 400) },
  };
  write(f, s);
}
console.log('part 1 done');
