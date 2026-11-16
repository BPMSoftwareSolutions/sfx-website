// Estate flight revision 4, step 2 (declare-estate-composer, C#): the release entry point declared through the C# kernel
// in the estate's proven shape for running Node from C# (DEPENDENCY brotli-codec and tree-sitter-*: FileName node,
// -e <script>, stdin written then closed, stdout read to the end, result json-text, "the Node.js runtime (node) on the
// host PATH"). The DEPENDENCY sfx-flight-foundation is revised so its compose operation carries a csharp program beside
// the declared node program (as sfx-runtime-probe carries one per runtime); a C# mechanic, PROVIDER, runner entry and
// overlay are declared in the shape of opentofu-cli; compose-flight-plan is declared again with its compose port bound to
// them. The csharp program writes the release modules (gzipped JSON of the committed blobs, base64) and the request to
// node's stdin; the bootstrap checks every module's SHA-256 against the release, materializes them in a fresh temporary
// directory, imports composeRequest and prints its answer.
//   node build-csharp.mjs requests     print the requests and their digests (nothing is called)
//   node build-csharp.mjs apply        apply them in order: one attempt each; the first unmet acceptance stops
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { schemas } from '../../../../src/generated/flight.js';
import { canonicalDigest } from '../../../../src/lib/authoring.js';
import { evaluationProfile } from '../../../../src/policy/authoring-evaluation.js';
import { workbenchPolicy } from '../../../../src/policy/workbench.js';

const repo = new URL('../../../../', import.meta.url);
const COMMIT = '5111a03552b28bd4e7b1468c56ed5b12c8c89bb9';
const DEP = { objectKind: 'DEPENDENCY', namespace: 'sidefx:dependencies', id: 'sfx-flight-foundation' };
const NODE_MECHANIC = 'compose-flight-plan-port.v1';
const MECHANIC = 'compose-flight-plan-csharp-port.v1';
const PROVIDER = 'sfx-flight-foundation-compose-csharp';
const CAPABILITY = 'compose-flight-plan';
const RUNNER = { namespace_id: 'sidefx:capability:run-declared-graph', port_id: 'run-declared-graph-execute' };

// The estate's canonical definition text (the GCP builder's u0022 rule).
const BS = String.fromCharCode(92);
const u4 = (c) => `${BS}u${c.toString(16).toUpperCase().padStart(4, '0')}`;
const str = (s) => {
  let o = '"';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i], c = s.charCodeAt(i);
    if (ch === '"') o += u4(c); else if (ch === BS) o += BS + BS; else if (ch === '\n') o += `${BS}n`; else if (ch === '\r') o += `${BS}r`;
    else if (ch === '\t') o += `${BS}t`; else if (ch === '\b') o += `${BS}b`; else if (ch === '\f') o += `${BS}f`;
    else if (c < 0x20 || c > 0x7e || "+'<>&`".includes(ch)) o += u4(c); else o += ch;
  }
  return `${o}"`;
};
const canon = (v) => (v === null ? 'null' : Array.isArray(v) ? `[${v.map(canon).join(',')}]` : typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `${str(k)}:${canon(x)}`).join(',')}}` : typeof v === 'string' ? str(v) : JSON.stringify(v));
const sha = (s) => crypto.createHash('sha256').update(Buffer.from(s, 'utf8')).digest('hex');
const definitionDigest = (kind, namespace, id, semantics) => sha(`{"address":{"id":"${id}","kind":"${kind}","namespace":"${namespace}"},"format":"sidefx-semantic-definition.v1","semantics":${canon(semantics)}}`);

// The release and its context.
const release = JSON.parse(execFileSync(process.execPath, ['scripts/flight/release.mjs', COMMIT], { cwd: repo, encoding: 'utf8' }));
const releaseDigest = canonicalDigest(release);
const context = { maxBytes: workbenchPolicy.authoring.delivery.admissionMaxBytes, evaluationMs: workbenchPolicy.authoring.evaluationMs, profile: evaluationProfile };
if (canonicalDigest(context.profile) !== release.context.evaluationProfile.digest || context.maxBytes !== release.context.maxBytes || context.evaluationMs !== release.context.evaluationMs) throw new Error('the composition context differs from the release document');

// The modules, from the committed blobs, each held to its release digest.
const files = {};
for (const m of release.modules) {
  const bytes = execFileSync('git', ['show', `${COMMIT}:${m.path}`], { cwd: repo, maxBuffer: 64 * 1024 * 1024 });
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== m.sha256) throw new Error(`module digest: ${m.path}`);
  const content = bytes.toString('utf8');
  if (Buffer.from(content, 'utf8').compare(bytes) !== 0) throw new Error(`module is not UTF-8: ${m.path}`);
  files[m.path] = { sha256: m.sha256, content };
}
const payload = zlib.gzipSync(Buffer.from(JSON.stringify(files), 'utf8'), { level: 9, mtime: 0 }).toString('base64');
const bootstrap = [
  'var c=[];process.stdin.on("data",function(x){c.push(x)});process.stdin.on("end",function(){',
  'var t=Buffer.concat(c).toString("utf8"),i=t.indexOf("\\n"),fs=require("fs"),path=require("path"),crypto=require("crypto"),url=require("url");',
  'var files=JSON.parse(require("zlib").gunzipSync(Buffer.from(t.slice(0,i),"base64")).toString("utf8"));',
  'fs.mkdirSync("/tmp/sfx-dependencies",{recursive:true});var root=fs.mkdtempSync("/tmp/sfx-dependencies/sfx-flight-foundation-");',
  'for(var p in files){var b=Buffer.from(files[p].content,"utf8");if(crypto.createHash("sha256").update(b).digest("hex")!==files[p].sha256)throw new Error("module digest "+p);var f=path.join(root,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b)}',
  'fs.writeFileSync(path.join(root,"package.json"),"{\\"type\\":\\"module\\"}");',
  `var context=${JSON.stringify(context)};`,
  `import(url.pathToFileURL(path.join(root,${JSON.stringify(release.entry.module)})).href).then(function(m){process.stdout.write(JSON.stringify(m.${release.entry.export}(JSON.parse(t.slice(i+1)),context)));fs.rmSync(root,{recursive:true,force:true})});`,
  '});',
].join('');
const L = (value) => ({ op: 'literal', value });
const P = (p) => ({ op: 'path', from: 'scope', path: p });
const csharpProgram = [
  { bind: 'start', invocation: 'new System.Diagnostics.ProcessStartInfo, System.Diagnostics.Process' },
  { invocation: 'start.FileName.$write', arguments: [L('node')] },
  { invocation: 'start.ArgumentList.Add', arguments: [L('-e')] },
  { invocation: 'start.ArgumentList.Add', arguments: [L(bootstrap)] },
  { invocation: 'start.RedirectStandardInput.$write', arguments: [L(true)] },
  { invocation: 'start.RedirectStandardOutput.$write', arguments: [L(true)] },
  { invocation: 'start.UseShellExecute.$write', arguments: [L(false)] },
  { bind: 'process', invocation: 'new System.Diagnostics.Process, System.Diagnostics.Process', release: { invocation: 'process.Dispose' } },
  { invocation: 'process.StartInfo.$write', arguments: [P('start')] },
  { invocation: 'process.Start' },
  { bind: 'requestText', invocation: 'request.ToJsonString', arguments: [L(null)] },
  { invocation: 'process.StandardInput.Write', arguments: [L(payload)] },
  { invocation: 'process.StandardInput.Write', arguments: [L('\n')] },
  { invocation: 'process.StandardInput.Write', arguments: [P('requestText')] },
  { invocation: 'process.StandardInput.Close' },
  { bind: 'value', invocation: 'process.StandardOutput.ReadToEnd' },
  { invocation: 'process.WaitForExit' },
];

// The DEPENDENCY: the revision 3 declaration with the csharp runtime and program added.
const parameters = [{ name: 'request', source: 'input', path: '' }];
const nodeProgram = [{ bind: 'value', invocation: 'composeRequest', arguments: [P('request'), L(context)] }];
const dependency = {
  dependencyId: DEP.id,
  meaning: `The flight foundation release of the consumer (sidefx-flight-foundation v${release.foundation.version}, commit ${COMMIT}): its entry point composeRequest answers one composition request with the release context, the same function the consumer DR tool calls. On node it is the declared program over the composeRequest export; on csharp the program runs the Node.js runtime on the host PATH (as brotli-codec and tree-sitter do) with the release modules and the request on standard input, and the modules are checked against their release digests before they are loaded. No capability-specific execution code.`,
  objectGraphClosure: 'object-graph.v1',
  runtimes: {
    node: { package: DEP.id, version: `${release.foundation.version}.0.0`, export: release.entry.export },
    csharp: { package: 'System.Diagnostics.Process', type: 'System.Diagnostics.Process', hostDependency: 'the Node.js runtime (node) on the host PATH, which runs the release entry point' },
  },
  release: { registry: 'sidefx-consumer-release', listing: 'sfx-website/flight-foundation', surface: `sfx-website/flight-foundation/${release.foundation.version}.0.0`, commit: COMMIT, releaseDocument: releaseDigest, foundation: release.foundation, entry: release.entry.module, entryDigest: `sha256:${release.modules.find((m) => m.path === release.entry.module).sha256}`, export: release.entry.export, modules: release.modules, payloadDigest: `sha256:${sha(payload)}` },
  operations: [{ operationId: 'compose', meaning: 'Compose one mission with the foundation: composeRequest(request, context) with the release context; the answer is flight/composition v1 (composed, refused or unavailable).', documentation: 'docs/architecture.md, Flights: foundation invariant, mission variability', parameters, result: { from: 'value', encoding: 'json-text' }, programs: { node: nodeProgram, csharp: csharpProgram } }],
};
const depDigest = definitionDigest('DEPENDENCY', DEP.namespace, DEP.id, dependency);
const impl = `sidefx:dependencies/${DEP.id}`;
const mechanic = { projectionTarget: 'csharp', status: 'DECLARED', implementationRef: impl, authority: { mode: 'capability', name: MECHANIC, userStory: { actor: 'a capability author', intent: 'compose a flight mission with the released flight foundation on the C# kernel', outcome: `the DEPENDENCY ${DEP.id} runs the release entry point under the host Node.js runtime and answers the composition: a plan with its exact estate inputs, a refusal with its code, or unavailable` } } };
const lang = { operationId: 'compose', parameters, result: { from: 'value', encoding: 'json-text' }, program: csharpProgram };
const core = { profileType: 'sda-provider-profile.v2', profileId: PROVIDER, providerId: PROVIDER, mechanicIds: [MECHANIC], implementationRef: impl, sourceAuthorityDigest: `sha256:${depDigest}`, effectClassification: 'pure', determinism: 'testimony-governed', conformanceRefs: [`sidefx:capabilities/${CAPABILITY}`], physicalPrimitiveProfiles: [] };
const profileDigest = `sha256:${sha(canon(core))}`;
const catalog = {
  providerId: PROVIDER, name: 'Flight foundation composer on the C# kernel (declared dependency provider)', declarationProfile: 'sda-platform-capability-catalog.v1', effectClassification: 'pure',
  profile: { profileType: core.profileType, profileId: core.profileId, profileDigest, providerId: core.providerId, mechanicIds: core.mechanicIds, implementationRef: impl, sourceAuthorityDigest: core.sourceAuthorityDigest, effectClassification: core.effectClassification, determinism: core.determinism, conformanceRefs: core.conformanceRefs, physicalPrimitiveProfiles: [] },
  dependency: { objectKind: DEP.objectKind, namespace: DEP.namespace, id: DEP.id, definitionDigest: `sha256:${depDigest}`, operationId: 'compose' },
  providerProfiles: [{ providerProfileId: PROVIDER, language: 'csharp', providerModule: 'System.Diagnostics.Process', providerAssembly: 'System.Diagnostics.Process', providerExport: '.ctor', factory: true, effectClassification: 'pure', operations: [lang] }],
  capabilities: [{ capabilityId: MECHANIC, kind: 'graph-profile', projectionTarget: 'csharp', status: 'DECLARED', implementationRef: `${impl}#operations/compose/programs/csharp`, conformanceRef: `sidefx:capabilities/${CAPABILITY}` }],
};
const providerDigest = definitionDigest('PROVIDER', 'sidefx:providers', PROVIDER, catalog);
const entry = { providerProfileId: PROVIDER, language: 'csharp', type: 'System.Diagnostics.Process', method: '.ctor', assembly: 'System.Diagnostics.Process', factory: true, effectClassification: 'pure', operations: [lang], sourceProviderDefinitionDigest: `sha256:${providerDigest}` };
const overlay = { mechanicId: MECHANIC, providerProfileId: PROVIDER, providerProfileDigest: profileDigest, implementationRef: impl };

// The capability: the revision 3 DSL with the compose port bound to the C# mechanic and PROVIDER.
const byId = Object.fromEntries(Object.values(/** @type {Record<string, any>} */ (schemas)).map((s) => [s.$id, s]));
const META = new Set(['$schema', '$id', 'title', 'description', '$comment', 'examples']);
const key = (id) => id.replace('https://www.sidefx.io/contracts/', '').replace(/\/v(\d+)\.json$/, '-v$1').replace(/\//g, '-');
const bundled = new Map();
const rewrite = (node, base) => {
  if (Array.isArray(node)) return node.map((x) => rewrite(x, base));
  if (node === null || typeof node !== 'object') return node;
  const out = {};
  for (const [k, v] of Object.entries(node)) {
    if (META.has(k)) continue;
    if (k === '$ref' && typeof v === 'string') {
      const [doc, frag = ''] = v.split('#');
      if (!doc) out.$ref = base ? `#/$defs/${base}${frag}` : `#${frag}`;
      else { include(doc); out.$ref = `#/$defs/${key(doc)}${frag}`; }
    } else out[k] = rewrite(v, base);
  }
  return out;
};
const include = (id) => { if (bundled.has(id)) return; bundled.set(id, null); bundled.set(id, rewrite(byId[id], key(id))); };
const answer = rewrite(byId['https://www.sidefx.io/contracts/flight/composition/v1.json'], '');
const outcomeSchema = { type: 'object', additionalProperties: false, required: ['contractId', 'status', 'answer'], properties: { contractId: { const: 'flight-composition-outcome.v1' }, status: { enum: ['COMPOSED', 'REFUSED', 'UNAVAILABLE'] }, answer }, $defs: Object.fromEntries([...bundled].map(([id, s]) => [key(id), s])) };
const requestSchema = rewrite(byId['https://www.sidefx.io/contracts/flight/composition-request/v1.json'], '');
const returnExpression = { op: 'object', fields: {
  contractId: { op: 'literal', value: 'flight-composition-outcome.v1' },
  status: { op: 'if', when: { op: 'equals', left: { op: 'path', from: 'input', path: 'disposition' }, right: { op: 'literal', value: 'composed' } }, then: { op: 'literal', value: 'COMPOSED' },
    else: { op: 'if', when: { op: 'equals', left: { op: 'path', from: 'input', path: 'disposition' }, right: { op: 'literal', value: 'refused' } }, then: { op: 'literal', value: 'REFUSED' }, else: { op: 'literal', value: 'UNAVAILABLE' } } },
  answer: { op: 'path', from: 'input', path: '' },
} };
const dsl = [
  `capability ${CAPABILITY}`,
  `intent: Compose a deterministic flight plan from a mission with the released flight foundation sidefx-flight-foundation v${release.foundation.version} - the release's own entry point composeRequest of the DEPENDENCY ${DEP.id} (release ${releaseDigest}), run on the C# kernel through ${MECHANIC} by the Node.js runtime on the host PATH, with the release's fixed composition context`,
  'outcome: flight-composition-outcome.v1 COMPOSED with the plan and its exact estate inputs, REFUSED with the first refusal code in the foundation check order, or UNAVAILABLE when a schema judge could not finish and no claim is made about the mission',
  'inquiry: Compose this flight mission into a plan.',
  'inquiry: What plan does the flight foundation compose for this mission?',
  `input contract flight-composition-request.v1 ${JSON.stringify(requestSchema)}`,
  `output contract flight-composition-outcome.v1 ${JSON.stringify(outcomeSchema)}`,
  'cli display outcome as json',
  `scenario ${CAPABILITY} root terminal`,
  `given: a mission as given, and the DEPENDENCY ${DEP.id} at its release`,
  'when: the release entry point composes the mission with the foundation and the release context',
  'then: the outcome is COMPOSED with the plan and its exact estate inputs, REFUSED with one diagnostic, or UNAVAILABLE with no claim about the mission',
  `operation ${CAPABILITY}.compose kind invoke-port port ${CAPABILITY}-compose`,
  `operation ${CAPABILITY}.return kind invoke-port port ${CAPABILITY}-return`,
  `platform bind ${CAPABILITY}-compose`,
  `platform: ${MECHANIC}`,
  `config: ${JSON.stringify({ providerId: PROVIDER, dependency: { objectKind: DEP.objectKind, namespace: DEP.namespace, id: DEP.id } })}`,
  `platform bind ${CAPABILITY}-return`,
  'platform: sda-authority-transformation-port.v1',
  `config: ${JSON.stringify({ expression: returnExpression })}`,
  '',
].join('\n');
const variants = [{ variantId: 'COMPOSED', classification: 'success', terminal: true }, { variantId: 'REFUSED', classification: 'success', terminal: true }, { variantId: 'UNAVAILABLE', classification: 'failure', terminal: true }];
const verify = (kind) => ({ verificationCapabilityId: 'read-harness-authoring-state', preflight: { input: { changeKind: kind, includeDefinitions: true }, expected: { disposition: 'terminated' } }, route: { resolvedDisposition: 'terminated' } });

export const requests = [
  { step: 'declare-dependency', capability: 'model-declare-semantic-object', input: { object_kind: 'DEPENDENCY', namespace_id: DEP.namespace, declared_id: DEP.id, semantics_json: dependency }, accept: (o) => o?.status === 'COMMITTED' },
  { step: 'declare-mechanic', capability: 'model-declare-platform-capability', input: { capability_id: MECHANIC, semantics_json: mechanic }, accept: (o) => o?.status === 'COMMITTED' },
  { step: 'declare-provider', capability: 'model-declare-provider-identity', input: { provider_id: PROVIDER, catalog_json: catalog }, accept: (o) => o?.status === 'COMMITTED' },
  { step: 'bind-provider', capability: 'model-declare-port-provider-binding', input: { ...RUNNER, provider_entry_json: entry, overlay_binding_json: overlay }, accept: (o) => o?.status === 'COMMITTED' },
  { step: 'compile', capability: 'compile-capability-dsl', input: { source: dsl }, accept: (o) => o?.status === 'COMPILED' && !(o?.diagnostics ?? []).length },
  { step: 'declare-capability', capability: 'apply-declared-change', input: { contractId: 'declared-change.v1', changeKind: 'capability-from-dsl', payload: { contractId: 'capability-from-dsl-change.v1', source: dsl, isMcpTooling: false, ...verify('capability-from-dsl') } }, accept: (o) => o?.disposition === 'COMMITTED' },
  { step: 'variants', capability: 'model-reconcile-scenario-variants', input: { capability_id: CAPABILITY, scenario: CAPABILITY, variants: JSON.stringify(variants) }, accept: (o) => o?.status === 'COMMITTED' },
  { step: 'read-back', capability: 'read-declared-capability-document', input: { capabilityId: CAPABILITY, namespaceId: 'sidefx:capabilities' }, accept: (o) => o?.documentInstalled === true && JSON.stringify(o?.document).includes(MECHANIC) },
];
export const digests = { release: releaseDigest, payload: `sha256:${sha(payload)}`, payloadChars: payload.length, bootstrapChars: bootstrap.length, dependency: depDigest, dependencyChars: canon(dependency).length, provider: providerDigest, profile: profileDigest, dsl: `sha256:${sha(dsl)}` };
export { bootstrap, payload };

const mode = process.argv[2];
if (mode === 'requests') {
  console.log(JSON.stringify({ digests, requests: requests.map((r) => ({ step: r.step, capability: r.capability, inputDigest: canonicalDigest(r.input), inputChars: JSON.stringify(r.input).length })) }, null, 1));
} else if (mode === 'apply') {
  const { observe } = await import('../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs');
  for (const r of requests) {
    const x = await observe(r.capability, r.input, { timeout: 300 });
    const met = x.exitCode === 0 && r.accept(x.output);
    console.log(JSON.stringify({ step: r.step, runId: x.runId, exitCode: x.exitCode, met, inputDigest: canonicalDigest(r.input), output: x.output ?? null, error: x.error || undefined }).slice(0, 1500));
    if (!met) process.exit(1);
  }
}
void NODE_MECHANIC;
