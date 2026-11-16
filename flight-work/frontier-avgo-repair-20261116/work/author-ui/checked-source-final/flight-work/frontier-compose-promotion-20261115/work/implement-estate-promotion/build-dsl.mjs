// Step 2: the capability DSL of promote-capability-composition, with its input and output contracts inlined from the
// consumer's registered contracts (contracts/workbench/compose/promotion-request|result.schema.json) without their
// metadata, so the estate declaration and the consumer contract are one schema. Writes promote-capability-composition.dsl.
import fs from 'node:fs';

const root = new URL('../../../../', import.meta.url);
const inline = (file) => {
  const { $schema: _s, $id: _i, title: _t, description: _d, $comment: _c, examples: _e, ...schema } = JSON.parse(fs.readFileSync(new URL(file, root), 'utf8'));
  return JSON.stringify(schema);
};
const id = 'promote-capability-composition';
const step = (name) => [
  `bind ${id}-${name}-port`,
  'platform: sda-embodiment-plan-port.v1',
  'provider: sda-declared-read-graph-provider.v1',
  `statement: EXEC analysis.compose_promotion_step @input=@input,@estate_model_pk=@estate_model_pk,@step=N'${name}';`,
  'result: value',
];
const lines = [
  `capability ${id}`,
  'intent: Promote one saved composition candidate that carries the complete authority of an imported capability into a new admitted capability under a selected target identity - re-express the authority as capability DSL with only its source-owned identifiers mapped to the target, compile it with compile-capability-dsl and prove it equal to the identity-mapped source, declare it through apply-declared-change (capability-from-dsl) and read the installed declaration back with read-declared-capability-document',
  'outcome: composition-promotion-result.v1 PROMOTED with the candidate, source, target, identity mapping, projected DSL, proof cases and the installed declaration; NOT_ADMITTED when the declared change does not commit; NOT_EQUIVALENT when the installed declaration differs; a stale source pin, an existing target, an inexpressible source or a failed compiled-equivalence proof is a named refusal before anything is declared',
  'inquiry: Promote this saved composition into a new capability.',
  'inquiry: Clone this imported capability under a new identity through Compose.',
  'inquiry: Turn the composition draft into an admitted, reusable capability.',
  `input contract composition-promotion-request.v1 ${inline('contracts/workbench/compose/promotion-request.schema.json')}`,
  `output contract composition-promotion-result.v1 ${inline('contracts/workbench/compose/promotion-result.schema.json')}`,
  'cli display outcome as json',
  `scenario ${id} root terminal`,
  'given: a saved composition candidate carrying the complete imported authority of a declared capability, its source pins, a target identity not yet declared and the proof cases',
  'when: the authority is re-expressed as DSL under the target identity, compiled and proven equal to the identity-mapped source, declared through the capability-from-dsl change and read back',
  'then: the new capability is declared and discoverable with its mapping, DSL, proof results and declaration receipt, or the request is refused before anything is declared',
  `operation ${id}.prepare kind invoke-port port ${id}-prepare-port`,
  `operation ${id}.compile kind invoke-port port ${id}-dispatch-port`,
  `operation ${id}.admit kind invoke-port port ${id}-admit-port`,
  `operation ${id}.apply kind invoke-port port ${id}-dispatch-port`,
  `operation ${id}.discover kind invoke-port port ${id}-discover-port`,
  `operation ${id}.readback kind invoke-port port ${id}-dispatch-port`,
  `operation ${id}.return kind invoke-port port ${id}-return-port`,
  ...step('prepare'),
  `platform bind ${id}-dispatch-port`,
  'platform: generic-capability-invocation.v1',
  'config: {"authoritySource":"DATABASE","capabilityIdPath":"executionTarget","requestPath":"dispatchRequest","namespacePath":"executionNamespace","scenarioPath":"executionScenario","resultPath":"result","lineageMode":"retain-nested-execution","providerId":"ScenarioKernel.NodePlatform"}',
  ...step('admit'),
  ...step('discover'),
  ...step('return'),
];
const dsl = lines.join('\n');
if (/[^\x00-\x7F]/.test(dsl)) throw new Error('the DSL is not ASCII');
fs.writeFileSync(new URL(`./${id}.dsl`, import.meta.url), dsl);
console.log(`${id}.dsl: ${Buffer.byteLength(dsl)} bytes, ${lines.length} lines`);
