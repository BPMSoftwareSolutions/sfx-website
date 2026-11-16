// Working file of this flight: the contract edits of the whole-run producer fix, applied once to the authored schemas.
//   node flight-work/frontier-derive-producer-20261116/work/edit/contracts.mjs
import fs from 'node:fs';

const FLIGHT = 'frontier-derive-producer-20261116';
const write = (f, v) => fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`);
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
/** obj with key: value placed after the member `after`. */
const insert = (obj, after, key, value) => Object.fromEntries(Object.entries(obj).flatMap(([k, v]) => (k === after ? [[k, v], [key, value]] : [[k, v]])));
const after = (list, item, added) => [...list.slice(0, list.indexOf(item) + 1), added, ...list.slice(list.indexOf(item) + 1)];

// ---- the case contract: a whole-run case states the output its run answered and the declaration its composition reads
{
  const f = 'contracts/workbench/composition-promotion-case.schema.json';
  const s = read(f);
  if (!s.$id.endsWith('/v4.json')) throw new Error(`${f}: not at v4`);
  s.$id = s.$id.replace('/v4.json', '/v5.json');
  const form = s.oneOf[2];
  form.$comment = "Entire-run derivation preserves raw admission, invocation, graph and edge-flow testimony independently. v5: the case states the output its run answered (run.output, when it answered one) and the declaration the whole-run composition must read (expect.declaration): the capability the output names as what produced the outcome, with the root's call that reached it, or the root's own capability when the output names none the root called. Its promotion source is that declaration, pinned inline or in the clone case promotion.sourceCase names; the authority is fixture data, not a declaration reconstructed from captured execution evidence.";
  form.properties.run.properties.output = { type: 'object', required: ['contractId'], $comment: "The output the run answered (readRunOutput), reduced to the members a consumer reads; the fake API answers it for the case's run. Absent: the run answered none." };
  form.properties.expect.required = ['capabilityId', 'declaration', 'provenance'];
  form.properties.expect.properties.declaration = {
    type: 'object',
    additionalProperties: false,
    required: ['capabilityId'],
    $comment: "What the whole-run composition must read and promote, stated independently of the implementation: the capability, and the cursor of the root's call the scenario is derived from when the declaration is a called capability's (absent when it is the root's own).",
    properties: { capabilityId: form.properties.expect.properties.capabilityId, call: { $ref: 'https://www.sidefx.io/contracts/workbench/compose/orchestration-defs/v3.json#/$defs/cursor' } },
  };
  const p = form.properties.promotion;
  p.required = ['target'];
  p.properties.sourceCase = { type: 'string', pattern: '^[a-z0-9]+(-[a-z0-9]+)*$', $comment: 'The clone case of this directory whose pinned source is the declaration the composition reads, in place of an inline source.' };
  p.oneOf = [{ required: ['source'] }, { required: ['sourceCase'] }];
  s.$comment += ` v5 (flight ${FLIGHT}): a whole-run case carries its run's output and the declaration expected of its composition; its promotion source may be a clone case's.`;
  write(f, s);
}

// ---- the observation: the declaration is the outcome producer's
{
  const f = 'contracts/observed/compose-orchestration.schema.json';
  const s = read(f);
  if (!s.$id.endsWith('/v3.json')) throw new Error(`${f}: not at v3`);
  s.$id = s.$id.replace('/v3.json', '/v4.json');
  const root = s.oneOf[1];
  root.properties = insert(root.properties, 'refusalsNamed', 'producerFromOutput', { const: true, $comment: "The call a whole-run derivation takes its declaration from (src/lib/composition-run-capture.js producerCall) is the root's last call that reached the capability the case's output names at policy/workbench retained.producerPointer, computed here from the events alone; none for an output that names no capability the root called, a capability only a nested call reached, or no output." });
  root.required = after(root.required, 'refusalsNamed', 'producerFromOutput');
  const sc = root.properties.screens;
  sc.properties = insert(sc.properties, 'derivedWithoutAdmission', 'declarationFromProducer', { const: true, $comment: "The whole run's derive sheet names, and its post proposes the read of, the declaration the case expects (the outcome producer's, with the derivation kept pending from the root's call that reached it; the root's own otherwise), never the root's when the output names a capability the root called; a read that ended is proposed again from the composition itself, for the same declaration, without another composition or capture." });
  sc.required = after(sc.required, 'derivedWithoutAdmission', 'declarationFromProducer');
  s.$comment += ` v4 (flight ${FLIGHT}): a whole-run composition's declaration is the run's outcome producer's, not its root's (producerFromOutput, screens.declarationFromProducer): the shared crawl follows the derivation from the producer's call through its approved read, its application with the scenario and the capture kept, and the promotion of that declaration.`;
  write(f, s);
}

for (const g of ['contracts/manifest.json', 'contracts/boundaries.json']) {
  let t = fs.readFileSync(g, 'utf8');
  const n1 = t.split('composition-promotion-case/v4.json').length - 1;
  const n2 = t.split('observed/compose-orchestration/v3.json').length - 1;
  t = t.replaceAll('composition-promotion-case/v4.json', 'composition-promotion-case/v5.json').replaceAll('observed/compose-orchestration/v3.json', 'observed/compose-orchestration/v4.json');
  fs.writeFileSync(g, t);
  console.log(g, 'case refs', n1, 'observed refs', n2);
}

// ---- annotations the code no longer matched (annotation-only: no new version, scripts/contracts/compat.mjs)
{
  const f = 'contracts/workbench/compose/run-capture.schema.json';
  let t = fs.readFileSync(f, 'utf8');
  const a = ' This evidence form cannot be promoted as a clone of the root source declaration.';
  if (!t.includes(a)) throw new Error(`${f}: comment`);
  t = t.replace(a, " The captured run is evidence beside the candidate's declaration: a whole-run composition reads and promotes the declaration of what produced the run's outcome (src/lib/composition-run-capture.js producerCall), never its root's router.");
  fs.writeFileSync(f, t);
}
{
  const f = 'contracts/workbench/input/compose-derive.schema.json';
  const s = read(f);
  s.description = "A composition derived from a run. The root selector keeps the complete captured run as the candidate's evidence and proposes the declaration read of what produced the run's outcome (the root's own call that reached the capability the run's output names; the root's capability when it names none), its derivation kept pending beside the read; posted to a whole-run composition that carries no declaration yet, it proposes that read for it again. A numeric selector derives from that one call. The server reads the retained events and output with the viewer's own session; posted capability identities or graphs are never trusted. Nothing is read from the estate or run until the person approves the proposed turn (W1); applying it is compose-derive-apply (or compose-import-apply for a declaration read alone).";
  write(f, s);
}
{
  // Back to its text before the root-declaration import was added to it.
  const f = 'contracts/workbench/input/compose-import.schema.json';
  const s = read(f);
  s.title = 'Import a declared capability into a new composition';
  s.description = "A new composition whose candidate will carry a declared capability's complete authority: the server prepares the declared read the policy names (policy/workbench compose.promotion.import) for this capability with the person's own session and proposes it as a turn in the composition's conversation. Nothing is read or run until the person approves that turn (W1); applying its answer is compose-import-apply.";
  write(f, s);
}
console.log('contracts ok');
