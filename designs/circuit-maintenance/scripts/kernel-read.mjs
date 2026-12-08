// @ts-check
/**
 * Reads what the four language kernels (csharp, node, python, java) compile, so the design's document can hold every part of it and its editors
 * can check what is typed the way the kernels do: the members of the source bundle the compiler reads, the operation kinds and their fields, the
 * transition kinds, the edge-group kinds and policies, recurrence, dispatch and budget, the 48 SEJ operators (each with its members where the pure
 * profile declares them, and whether it is pure), the profile's limits, the 44 JSON Schema keywords contract admission accepts, and the kernel
 * schemas the raw editor checks a member against, each kept here under its own name with its SHA-256. Also, as the kernels' code shows them, where
 * the four differ and what is declared but run by no kernel: each such fact names the file and the text that shows it, and the tool refuses to
 * write a fact whose evidence it cannot find. Read only; nothing in the kernels' repository changes.
 *
 *   node designs/circuit-maintenance/scripts/kernel-read.mjs [--sda <folder>]            write data/kernel.json and data/kernel/*.schema.json
 *   node designs/circuit-maintenance/scripts/kernel-read.mjs [--sda <folder>] --check    write nothing; exit 1 when what is kept differs
 *
 * --sda defaults to ../scenario-driven-architecture beside this repository.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT } from './circuit-of.mjs';

const argv = process.argv.slice(2);
const check = argv.includes('--check');
const at = argv.indexOf('--sda');
const SDA = path.resolve(at >= 0 ? argv[at + 1] : path.join(ROOT, '..', 'scenario-driven-architecture'));
const text = (/** @type {string} */ p) => fs.readFileSync(path.join(SDA, p), 'utf8');
const json = (/** @type {string} */ p) => JSON.parse(text(p));
const sha = (/** @type {string} */ s) => `sha256:${crypto.createHash('sha256').update(s).digest('hex')}`;
const commit = spawnSync('git', ['-C', SDA, 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
if (!commit) { console.error(`no kernels' repository at ${SDA}`); process.exit(2); }

const NODE = 'languages/typescript/runtimes/node';
const SCHEMAS = 'kernel/schemas';

// The source bundle's members, as the compiler reads them.
const compiler = text(`${NODE}/semantic-execution-graph/compiler.js`);
const members = JSON.parse(`[${/AUTHORITY_SOURCE_MEMBERS = Object\.freeze\(\[([^\]]*)\]/.exec(compiler)?.[1] ?? ''}]`);
// The JSON Schema keywords contract admission judges; any other fails closed.
const admission = text(`${NODE}/schema-contract-admission-provider.mjs`);
const keywords = JSON.parse(`[${/SUPPORTED_SCHEMA_KEYWORDS = new Set\(\[([^\]]*)\]/.exec(admission)?.[1] ?? ''}]`);
// SEJ: every operator the authority admits, its members where the pure profile declares them, and the profile's limits.
const sejAuthority = json(`${SCHEMAS}/semantic-transformation-authority.schema.json`);
const pure = json('kernel/semantic-authority/consumer/sej-pure-profile.v2.json');
const opNames = sejAuthority.$defs.expression.properties.op.enum;
const opMembers = Object.keys(sejAuthority.$defs.expression.properties).filter((k) => k !== 'op');
// Each operator's members, as the evaluator reads them: evaluated (an expression), mapped over (a list of expressions), entries of (a map of
// expressions), or read as written (text, a flag or a value). Read from the evaluator's own source, the case of each operator, so no shape is typed here.
const evaluatorFile = `${NODE}/semantic-transformation-evaluator.mjs`;
const evaluator = text(evaluatorFile);
const core = evaluator.slice(evaluator.indexOf('function evaluateExpressionCore'));
/** @type {Record<string, {expressions: string[], lists: string[], maps: string[], raw: string[]}>} */
const shapes = {};
{
  const cases = [...core.matchAll(/case "([a-z0-9-]+)":/g)];
  cases.forEach((m, i) => {
    let j = i, body = '';
    // A case with no body of its own shares the next one's (add, subtract, multiply, divide and modulo).
    while (!body.trim() && j < cases.length) { body = core.slice(cases[j].index + cases[j][0].length, j + 1 < cases.length ? cases[j + 1].index : core.indexOf('default:', cases[j].index)); j += 1; }
    const all = [...new Set([...body.matchAll(/expression[.]([A-Za-z]+)/g)].map((x) => x[1]))].filter((k) => k !== 'op');
    const lists = all.filter((k) => body.includes(`expression.${k}.map(`) && !body.includes(`evaluate(expression.${k})`));
    const maps = all.filter((k) => body.includes(`Object.entries(expression.${k})`));
    const expressions = all.filter((k) => body.includes(`evaluate(expression.${k}`) && !lists.includes(k) && !maps.includes(k));
    shapes[m[1]] = { expressions, lists, maps, raw: all.filter((k) => !expressions.includes(k) && !lists.includes(k) && !maps.includes(k)) };
  });
}
const collectionCap = Number(/compile\([^)]*sha256\(transformation\), ([\d_]+),/.exec(compiler)?.[1]?.replace(/_/g, '') ?? 0);
// Topology, groups, recurrence, dispatch and budget, and the operations.
const transition = json(`${SCHEMAS}/scenario-transition.v2.schema.json`);
const graph2 = json(`${SCHEMAS}/semantic-execution-graph.v2.schema.json`);
const graph1 = json(`${SCHEMAS}/semantic-execution-graph.schema.json`);
const execution = json(`${SCHEMAS}/consumer-execution-authorities.v2.schema.json`);
const op = execution.$defs.operation;

/** Where the four kernels differ, and what no kernel runs: each fact with the file and the text that shows it. */
const CS = 'languages/csharp/src/ScenarioKernel.Adapters/Graph/DeclaredProviderResolver.cs';
const JAVA = 'languages/java/src/main/java/scenario/kernel/adapters/DeclaredProviderOperation.java';
const PY = 'languages/python/src/scenario_kernel/adapters/declared_provider_operation.py';
const facts = {
  // The entry each language's resolver reads (the declared-provider-operation conformance suite), and what a program is made of.
  languages: {
    node: { entry: ['module', 'export'], factory: true },
    python: { entry: ['module', 'export'], factory: true },
    csharp: { entry: ['type', 'method', 'assembly'], factory: true },
    java: { entry: ['type'], factory: true, also: 'a .java type or a .jar, with method or export' },
  },
  program: {
    sources: ['input', 'configuration', 'credential'],
    expressions: ['path', 'literal', 'array', 'join'],
    from: ['input', 'scope'],
    instruction: ['invocation', 'arguments', 'bind', 'release', 'await', 'selector'],
    result: ['from', 'encoding'],
  },
  // Where the four resolvers part: each a test an instruction or an entry is held to, the languages that resolve it, and the file and text that show it.
  differences: [
    { id: 'bare-provider-name', word: 'A call of the export by its bare name', test: 'bare', resolves: ['node', 'python', 'java'], evidence: { file: CS, contains: 'if (segments.Length < 2)' } },
    { id: 'static-method', word: 'A static Class.method call', test: 'static', resolves: ['java'], evidence: { file: JAVA, contains: 'if (invocation.startsWith("static ")) {' } },
    { id: 'new-any-type', word: 'new of a type other than the export', test: 'new-other', resolves: ['csharp', 'java'], evidence: { file: `${NODE}/declared-provider-operation.mjs`, contains: 'DECLARED_PROVIDER_CONSTRUCTOR_MISSING' } },
    { id: 'missing-release', word: 'A release the provider lacks: csharp throws, the others skip it', test: 'release', resolves: ['node', 'python', 'java'], evidence: { file: CS, contains: 'DECLARED_PROVIDER_RELEASE_MISSING' } },
    { id: 'module-root', word: 'providerModuleRoot', test: 'module-root', resolves: ['node', 'java'], evidence: { file: `${NODE}/declared-provider-operation.mjs`, contains: 'providerModuleRoot' } },
    { id: 'python-expressions', word: 'Only path, literal, array and join in an argument', test: 'expression', resolves: [], evidence: { file: PY, contains: 'DECLARED_PROVIDER_EXPRESSION_UNSUPPORTED' } },
  ],
  // The host's provider authority: the providers it declares, and the overlay bindings that route a mechanic to one.
  host: { registryType: 'host-provider-authority.v1', members: ['declaredProviders', 'schedulerProviders', 'overlayBindings'], overlay: ['mechanicId', 'providerProfileId', 'providerProfileDigest', 'implementationRef'], evidence: { file: 'conformance/suites/provider-registry.v1.json', contains: 'host-provider-authority.v1' } },
  unread: [
    { id: 'profile-v2', word: "The sda-provider-profile.v2 profile, which the estate's pin chain carries and no kernel resolves a provider through", evidence: { file: `${NODE}/declared-provider-operation.mjs`, contains: 'providerProfileId' } },
    { id: 'depends-on', word: "An operation's dependsOnOperationIds and bodyConfiguration", evidence: { file: `${SCHEMAS}/consumer-execution-authorities.v2.schema.json`, contains: 'dependsOnOperationIds' } },
    { id: 'first-operation', word: "Only a provider's first operation runs", evidence: { file: `${NODE}/declared-provider-operation.mjs`, contains: 'operations' } },
    { id: 'join-slot', word: 'A join needs a joinSlotId, which scenario-transition.v2 does not admit', evidence: { file: `${SCHEMAS}/scenario-transition.v2.schema.json`, contains: '"additionalProperties":false' } },
  ],
  ceilings: { activeBranches: 8, inFlightEffects: 8 },
};
const missing = [...facts.differences, ...facts.unread, { id: 'host', evidence: facts.host.evidence }].filter((f) => { try { return !text(f.evidence.file).replace(/\s+/g, '').includes(f.evidence.contains.replace(/\s+/g, '')); } catch { return true; } });
if (missing.length) { for (const f of missing) console.error(`no evidence for ${f.id}: ${f.evidence.file} holds no ${f.evidence.contains}`); process.exit(1); }

// The kernel schemas the raw editor checks members against, kept under their own names.
const KEEP = ['consumer-execution-authorities.v2', 'consumer-interface-authority', 'semantic-transformation-authority', 'scenario-transition.v2', 'scenario-transition', 'semantic-execution-graph.v2', 'semantic-execution-graph', 'semantic-primitives', 'delivery-crossings.v1', 'physical-execution-policy'];
/** @type {Record<string, string>} */
const files = {};
/** @type {Record<string, string>} */
const schemas = {};
for (const n of KEEP) { const t = text(`${SCHEMAS}/${n}.schema.json`); files[`data/kernel/${n}.schema.json`] = t.endsWith('\n') ? t : `${t}\n`; schemas[n] = sha(t); }

const out = {
  $schema: '../contracts/kernel.draft.schema.json',
  read: { repository: 'scenario-driven-architecture', commit, by: 'scripts/kernel-read.mjs' },
  members,
  operations: { kinds: op.properties.kind.enum, fields: Object.keys(op.properties), required: op.required },
  transitions: { kinds: transition.properties.topologyKind.enum, progress: transition.properties.semanticProgress.enum, fields: Object.keys(transition.properties) },
  edgeGroups: { kinds: graph2.properties.edgeGroups.items.properties.kind.enum, policies: graph2.properties.edgeGroups.items.properties.policy.enum, fields: Object.keys(graph2.properties.edgeGroups.items.properties) },
  recurrence: { fields: Object.keys(graph1.properties.recurrenceAuthorities?.items?.properties ?? {}) },
  dispatch: { fields: Object.keys(graph2.properties.dispatchAuthorities?.items?.properties ?? {}) },
  budget: { fields: Object.keys(graph2.properties.executionBudget?.properties ?? {}) },
  sej: { operators: opNames.map((/** @type {string} */ n) => ({ op: n, pure: !!pure.operations[n], shape: pure.operations[n] ?? null, reads: shapes[n] ?? null })), members: opMembers, limits: pure.limits, collectionCap, evaluator: { file: evaluatorFile, digest: sha(evaluator) } },
  keywords,
  ...facts,
  schemas,
};
files['data/kernel.json'] = `${JSON.stringify(out, null, 1)}\n`;

// The design's evaluator against the kernels': every vector, the same value or the same refusal code, and every operator covered.
{
  const { evaluateExpression } = await import(pathToFileURL(path.join(SDA, evaluatorFile)).href);
  const { evaluate } = await import(pathToFileURL(path.join(DESIGN, 'js/sej.js')).href);
  const vec = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/sej-vectors.json'), 'utf8'));
  const run = (/** @type {(x: any) => any} */ f, /** @type {any} */ x) => { try { return JSON.stringify({ value: f(x) }); } catch (e) { return JSON.stringify({ refused: /** @type {any} */ (e).code ?? String(/** @type {Error} */ (e).message) }); } };
  const bad = [];
  for (const v of vec.vectors) {
    const theirs = run((x) => evaluateExpression(x, { input: vec.input }), v.expression), ours = run((x) => evaluate(x, { input: vec.input }), v.expression);
    if (theirs !== ours) bad.push(`${v.id}: the kernels answer ${theirs.slice(0, 160)}, the design ${ours.slice(0, 160)}`);
  }
  const covered = new Set(vec.vectors.map((/** @type {any} */ v) => v.expression.op));
  for (const n of opNames) if (!covered.has(n)) bad.push(`no vector exercises ${n}`);
  if (bad.length) { for (const b of bad) console.error(b); process.exit(1); }
  console.log(`js/sej.js answers all ${vec.vectors.length} vectors as the kernels' evaluator does, every one of the ${opNames.length} operators exercised`);
}

let differs = 0;
for (const [rel, t] of Object.entries(files)) {
  const p = path.join(DESIGN, rel);
  if (check) { if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== t) { differs += 1; console.error(`${rel} differs from the kernels at ${commit}`); } }
  else { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); }
}
if (check) { if (differs) process.exit(1); console.log(`data/kernel.json and ${KEEP.length} kernel schemas hold (scenario-driven-architecture ${commit})`); }
else console.log(`wrote data/kernel.json (${members.length} members, ${opNames.length} SEJ operators, ${keywords.length} keywords) and ${KEEP.length} kernel schemas, from ${commit}`);
