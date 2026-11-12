#!/usr/bin/env node
// @ts-check
/**
 * Owner bootstrap, step 2 (docs/gcp-integration/first-plan-2026-11-11.md, "Owner bootstrap", and Phase 1 unit 1): after
 * the cluster exists, the namespace, the assessor's ServiceAccount with a read role in that namespace, the first subject
 * workload (pinned by digest) and the assessor's token Secret. The token itself is moved to the vault by
 * store-assessor-token.mjs; this runbook never reads it.
 *
 *   node scripts/gcp-integration/bootstrap/owner-bootstrap-step-2.mjs            inspect only (the default)
 *   node scripts/gcp-integration/bootstrap/owner-bootstrap-step-2.mjs --execute  inspect, apply what is missing or differs,
 *                                                                               verify, record
 *
 * It runs as the signed-in gcloud owner against the cluster's DNS-based endpoint with a Google access token that stays in
 * memory (never printed, logged or written). Inspection comes first: an object that already meets
 * step-2.manifest.json is reused, not applied again. Objects are applied server-side under one field manager, so a second
 * run changes nothing. Verification: the subject's Deployment is available and its pods (selected by the Deployment's own
 * selector) run the pinned digest; the token Secret exists with the token controller's mark (its value is not read: the
 * Secret is read as metadata only); and every entry of the config's access lists is checked with a SubjectAccessReview
 * for the assessor (allowed: reads in its namespace and the pods' proxy path; refused: secrets, writes, exec and any
 * other namespace). How long it waits for each is scripts/gcp-integration/limits.json's.
 *
 * Records: docs/gcp-integration/records/<date>-owner-bootstrap-step-2[-inspection]-<time>Z.{json,md}. Each evidence value
 * is the SHA-256 of the object's canonical JSON as read back (name, namespace, uid and the fields the manifest sets).
 * Exit code: 0 when every step held, 2 when one failed or did not meet the manifest, 1 on a usage or sign-in problem.
 *
 * Contracts (../contracts.mjs), before any call: step-2.config.json against gcp-integration/bootstrap-step-2-config and
 * step-2.manifest.json against gcp-integration/bootstrap-step-2-manifest (every kind strict: a read-only Role, no token
 * mounted, an image pinned by digest, a token Secret that can carry no data), then the two files against each other; the
 * configuration must name the project and region infra/gcp-integration/environment.json names. Every answer is validated
 * by its contract before any member of it is read: the cluster (gcloud-cluster), the owner's access token
 * (gcloud-access-token), each object read back (k8s-object, k8s-metadata-list for the token Secret), a refusal
 * (k8s-status), the Deployment's status (k8s-deployment), its pods (k8s-pod-list) and each access review
 * (k8s-access-review). An answer that violates its contract is never partly used: its step records `failed` with the
 * contract's verdict (an access review's actual result is `unreadable`). The record is validated against
 * gcp-integration/bootstrap-step-2-record before it, or its Markdown, is written.
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contractId, readContracted, verdict, violations } from '../contracts.mjs';
import { readEnvironment, readLimits, refuseOtherEnvironment } from '../config.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const NOTHING = 'nothing is inspected or applied';
const config = readContracted(path.join(HERE, 'step-2.config.json'), 'bootstrap-step-2-config', 'scripts/gcp-integration/bootstrap/step-2.config.json', NOTHING);
const manifest = readContracted(path.join(HERE, 'step-2.manifest.json'), 'bootstrap-step-2-manifest', 'scripts/gcp-integration/bootstrap/step-2.manifest.json', NOTHING);
refuseOtherEnvironment({ project: config.project, region: config.region }, readEnvironment(NOTHING), 'scripts/gcp-integration/bootstrap/step-2.config.json', NOTHING);
const limits = readLimits(NOTHING);
// What no schema can state, since it relates the two files: the manifest's objects are the ones the configuration names.
{
  const [ns, sa, role, binding, secret, deployment] = manifest.objects;
  const container = deployment.spec.template.spec.containers[0];
  const differs = [
    ...(ns.metadata.name !== config.namespace ? [`the Namespace is ${ns.metadata.name}, not ${config.namespace}`] : []),
    ...manifest.objects.slice(1).filter((/** @type {any} */ o) => o.metadata.namespace !== config.namespace).map((/** @type {any} */ o) => `${o.kind} ${o.metadata.name} is in ${o.metadata.namespace}, not ${config.namespace}`),
    ...(sa.metadata.name !== config.assessor.serviceAccount ? [`the ServiceAccount is ${sa.metadata.name}, not ${config.assessor.serviceAccount}`] : []),
    ...(binding.roleRef.name !== role.metadata.name ? [`the RoleBinding binds ${binding.roleRef.name}, not the Role ${role.metadata.name}`] : []),
    ...(binding.subjects[0].name !== config.assessor.serviceAccount || binding.subjects[0].namespace !== config.namespace ? ['the RoleBinding names another subject than the assessor'] : []),
    ...(secret.metadata.name !== config.assessor.tokenSecret ? [`the token Secret is ${secret.metadata.name}, not ${config.assessor.tokenSecret}`] : []),
    ...(secret.metadata.annotations['kubernetes.io/service-account.name'] !== config.assessor.serviceAccount ? ['the token Secret is for another ServiceAccount than the assessor'] : []),
    ...(deployment.metadata.name !== config.subject.deployment ? [`the Deployment is ${deployment.metadata.name}, not ${config.subject.deployment}`] : []),
    ...(!container.image.endsWith(`@${config.subject.digest}`) ? ['the subject image is not pinned to the configured digest'] : []),
    ...(Object.entries(deployment.spec.selector.matchLabels).some(([k, v]) => deployment.spec.template.metadata.labels[k] !== v) ? ["the Deployment's selector does not match its pods' labels"] : []),
  ];
  if (differs.length) {
    console.error(`step-2.manifest.json and step-2.config.json disagree; ${NOTHING}:\n  ${differs.join('\n  ')}`);
    process.exit(1);
  }
}
const EXECUTE = process.argv.includes('--execute');
const GCLOUD = process.env.GCLOUD || path.join(process.env.LOCALAPPDATA ?? '', 'Google', 'Cloud SDK', 'google-cloud-sdk', 'bin', 'gcloud.cmd');
const startedAt = new Date().toISOString();
const NS = config.namespace;
const CLUSTER = `projects/${config.project}/locations/${config.region}/clusters/${config.cluster}`;

/** @param {string[]} args */
function gcloud(args) {
  const quoted = args.map((a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)).join(' ');
  const r = os.platform() === 'win32'
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `""${GCLOUD}" ${quoted}"`], { encoding: 'utf8', windowsVerbatimArguments: true, maxBuffer: limits.processOutputBytes })
    : spawnSync(GCLOUD, args, { encoding: 'utf8', maxBuffer: limits.processOutputBytes });
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}
/** @param {string} text @returns {any} */
const parsed = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
/** @param {number} ms */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** SHA-256 of a value's canonical JSON (sorted keys). @param {unknown} v */
const digestOf = (v) => `sha256:${crypto.createHash('sha256').update(canonical(v)).digest('hex')}`;
/** @param {unknown} v @returns {string} */
function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(/** @type {any} */ (v)[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

/** Does the live value hold every field the wanted value sets? Arrays match element by element. @param {any} want @param {any} have @returns {boolean} */
function meets(want, have) {
  if (Array.isArray(want)) return Array.isArray(have) && have.length === want.length && want.every((w, i) => meets(w, have[i]));
  if (want && typeof want === 'object') return Boolean(have) && typeof have === 'object' && Object.keys(want).every((k) => meets(want[k], have[k]));
  return want === have;
}

/** The fields of a live object the manifest governs, with its identity: what an evidence digest covers. @param {any} want @param {any} live */
function projection(want, live) {
  /** @param {any} w @param {any} h @returns {any} */
  const pick = (w, h) => {
    if (Array.isArray(w)) return Array.isArray(h) ? h.map((x, i) => (i < w.length ? pick(w[i], x) : x)) : h;
    if (w && typeof w === 'object' && h && typeof h === 'object') return Object.fromEntries(Object.keys(w).map((k) => [k, pick(w[k], h[k])]));
    return h;
  };
  const { metadata, ...rest } = want;
  return { kind: want.kind, name: live?.metadata?.name, namespace: live?.metadata?.namespace ?? null, uid: live?.metadata?.uid, metadata: pick({ labels: metadata.labels, annotations: metadata.annotations }, live?.metadata), ...pick(Object.fromEntries(Object.entries(rest).filter(([k]) => k !== 'apiVersion' && k !== 'kind')), live) };
}

/** @param {any} o */
function pathOf(o) {
  const ns = o.metadata.namespace;
  const base = o.apiVersion === 'v1' ? '/api/v1' : `/apis/${o.apiVersion}`;
  const plural = { Namespace: 'namespaces', ServiceAccount: 'serviceaccounts', Role: 'roles', RoleBinding: 'rolebindings', Secret: 'secrets', Deployment: 'deployments' }[/** @type {string} */ (o.kind)];
  if (!plural) throw new Error(`no path for kind ${o.kind}`);
  return ns ? `${base}/namespaces/${ns}/${plural}/${o.metadata.name}` : `${base}/${plural}/${o.metadata.name}`;
}

/** @type {{step: string, result: string, resource: string, evidence?: string, detail?: string}[]} */
const ops = [];
/** @type {Record<string, any>} */
const checks = {};
/** @param {{step: string, result: string, resource: string, evidence?: string, detail?: string}} op */
function record(op) {
  ops.push(op);
  console.log(`${op.result.padEnd(14)} ${op.step}: ${op.resource}${op.detail ? ` (${op.detail})` : ''}`);
}

const want = (/** @type {string} */ kind) => manifest.objects.find((/** @type {any} */ o) => o.kind === kind);
const secret = want('Secret');
const deployment = want('Deployment');
const pinned = config.subject.digest;
const container = deployment.spec.template.spec.containers[0];
/** The subject's image as the record names it: its repository's last path segment, from the manifest. */
const imageName = String(container.image).split('@')[0].split('/').pop();
const reviewedUser = `system:serviceaccount:${NS}:${config.assessor.serviceAccount}`;

// ------------------------------------------------------------------ the cluster and the owner's access
const described = gcloud(['container', 'clusters', 'describe', config.cluster, `--location=${config.region}`, `--project=${config.project}`, '--format=json']);
const cluster = described.status === 0 ? parsed(described.stdout) : null;
if (cluster === null) {
  console.error(`the cluster ${config.cluster} could not be read (is gcloud signed in as the owner?): ${described.stderr.trim().slice(-300)}`);
  process.exit(1);
}
const clusterBroken = verdict('gcloud-cluster', cluster);
/** The DNS-based endpoint, from a cluster answer that holds its contract; null when it does not. @type {string | null} */
let endpoint = null;
let accessToken = '';
if (clusterBroken) {
  record({ step: 'cluster', result: 'failed', resource: CLUSTER, detail: clusterBroken });
} else {
  endpoint = cluster.controlPlaneEndpointsConfig.dnsEndpointConfig.endpoint;
  record({ step: 'cluster', result: cluster.status === 'RUNNING' ? 'reused' : 'blocked', resource: `${CLUSTER} (${cluster.status}, GKE ${cluster.currentMasterVersion ?? 'version not given'}, DNS endpoint ${endpoint})`, evidence: digestOf({ name: cluster.name, location: cluster.location, status: cluster.status, endpoints: cluster.controlPlaneEndpointsConfig }), detail: `Kubernetes tokens on the DNS endpoint: ${cluster.controlPlaneEndpointsConfig.dnsEndpointConfig.enableK8sTokensViaDns === true ? 'allowed' : 'not allowed'}` });
  const tokenRun = gcloud(['auth', 'print-access-token']);
  accessToken = tokenRun.stdout.trim();
  if (tokenRun.status !== 0 || !accessToken) {
    console.error('no Google access token: sign in with `gcloud auth login` as the owner.');
    process.exit(1);
  }
  const tokenBroken = verdict('gcloud-access-token', accessToken);
  if (tokenBroken) {
    console.error(`the access token gcloud printed is not one (${tokenBroken.replace('the answer violates ', 'it violates ')}); ${NOTHING}.`);
    process.exit(1);
  }
}

/** One Kubernetes API call through the DNS-based endpoint. @param {string} method @param {string} p @param {{body?: unknown, type?: string, accept?: string}} [o] */
async function k8s(method, p, o = {}) {
  const res = await fetch(`https://${endpoint}${p}`, {
    method,
    headers: { authorization: `Bearer ${accessToken}`, accept: o.accept ?? 'application/json', ...(o.body !== undefined ? { 'content-type': o.type ?? 'application/json' } : {}) },
    body: o.body !== undefined ? JSON.stringify(o.body) : undefined,
    redirect: 'error',
  });
  return { status: res.status, json: parsed(await res.text()) };
}
/** What a refusal says, when its body is a Status that holds its contract (k8s-status): for a step's detail. @param {{json: any}} r @param {'reason'|'message'} member */
const said = (r, member) => (r.json && !verdict('k8s-status', r.json) && typeof r.json[member] === 'string' ? ` ${r.json[member]}` : '');

/**
 * Read an object as the manifest compares it, its answer validated first: a Secret as metadata only, filtered by its
 * type (k8s-metadata-list), any other kind as itself (k8s-object). `broken` is the contract's verdict when the answer
 * violates it, and then nothing of it is used.
 * @param {any} o
 * @returns {Promise<{status: number, json: any, broken: string}>}
 */
async function read(o) {
  if (o.kind === 'Secret') {
    const list = await k8s('GET', `/api/v1/namespaces/${o.metadata.namespace}/secrets?fieldSelector=${encodeURIComponent(`metadata.name=${o.metadata.name},type=${o.type}`)}`, { accept: 'application/json;as=PartialObjectMetadataList;g=meta.k8s.io;v=v1' });
    if (list.status !== 200) return { ...list, broken: '' };
    const broken = verdict('k8s-metadata-list', list.json);
    if (broken) return { status: 200, json: null, broken };
    // No match answers `items: null` (k8s-metadata-list v2): none.
    const item = list.json.items?.[0];
    return { status: item ? 200 : 404, json: item ? { metadata: item.metadata, type: o.type } : null, broken: '' };
  }
  const r = await k8s('GET', pathOf(o));
  return { ...r, broken: r.status === 200 ? verdict('k8s-object', r.json) : '' };
}

if (endpoint) {
  // ------------------------------------------------------------------ the objects: inspect, then apply what is missing or differs
  for (const o of manifest.objects) {
    const name = `${o.kind} ${o.metadata.namespace ? `${o.metadata.namespace}/` : ''}${o.metadata.name}`;
    const before = await read(o);
    if (before.broken) {
      record({ step: o.kind, result: 'failed', resource: name, detail: before.broken });
      continue;
    }
    if (before.status !== 200 && before.status !== 404) {
      record({ step: o.kind, result: 'failed', resource: name, detail: `read answered ${before.status}${said(before, 'reason')}` });
      continue;
    }
    const present = before.status === 200;
    const ok = present && meets(o.kind === 'Secret' ? { metadata: { annotations: o.metadata.annotations, labels: o.metadata.labels } } : o, before.json);
    if (ok) {
      record({ step: o.kind, result: 'reused', resource: name, evidence: digestOf(projection(o, before.json)) });
      continue;
    }
    if (!EXECUTE) {
      record({ step: o.kind, result: present ? 'would-update' : 'would-create', resource: name });
      continue;
    }
    const applied = await k8s('PATCH', `${pathOf(o)}?fieldManager=${encodeURIComponent(config.fieldManager)}&force=true`, { body: o, type: 'application/apply-patch+yaml' });
    if (applied.status !== 200 && applied.status !== 201) {
      record({ step: o.kind, result: 'failed', resource: name, detail: `apply answered ${applied.status}${said(applied, 'message')}` });
      continue;
    }
    const after = await read(o);
    if (after.broken) {
      record({ step: o.kind, result: 'failed', resource: name, detail: after.broken });
      continue;
    }
    const held = after.status === 200 && meets(o.kind === 'Secret' ? { metadata: { annotations: o.metadata.annotations, labels: o.metadata.labels } } : o, after.json);
    record({ step: o.kind, result: held ? (present ? 'updated' : 'created') : 'failed', resource: name, evidence: after.json ? digestOf(projection(o, after.json)) : undefined, detail: held ? undefined : 'read back does not meet the manifest' });
  }
}

// ------------------------------------------------------------------ verification
// The token Secret: the token controller marks it with the ServiceAccount's uid when it fills the token.
{
  let filled = false;
  for (let i = 0; endpoint && i < (EXECUTE ? limits.tokenSecretFill.attempts : 1) && !filled; i++) {
    const s = await read(secret);
    if (s.broken) {
      record({ step: 'Secret', result: 'failed', resource: `Secret ${NS}/${secret.metadata.name} (the token check)`, detail: s.broken });
      break;
    }
    filled = Boolean(s.json?.metadata?.annotations?.['kubernetes.io/service-account.uid']);
    if (!filled && EXECUTE) await sleep(limits.tokenSecretFill.intervalSeconds * 1000);
  }
  checks.tokenSecret = { secret: `${NS}/${secret.metadata.name}`, filledByTokenController: filled, valueRead: false };
  console.log(`token Secret ${NS}/${secret.metadata.name}: ${filled ? 'filled by the token controller' : 'not filled yet'} (its value is not read here)`);
}

// The subject workload: available, every pod (by the Deployment's own selector) on the pinned digest.
{
  /** The Deployment's status, its answer validated first (k8s-deployment). */
  const readDeployment = async () => {
    const r = await k8s('GET', pathOf(deployment));
    return { ...r, broken: r.status === 200 ? verdict('k8s-deployment', r.json) : '' };
  };
  /** @param {{status: number, json: any, broken: string}} r */
  const available = (r) => r.status === 200 && !r.broken && (r.json.status?.availableReplicas ?? 0) >= 1 && (r.json.status?.observedGeneration ?? 0) >= (r.json.metadata?.generation ?? 1);
  /** @type {{key: string, ready: boolean, imageID: string | null}[]} */
  let running = [];
  let availableReplicas = 0;
  if (endpoint) {
    const deadline = Date.now() + (EXECUTE ? limits.subjectAvailable.timeoutSeconds * 1000 : 0);
    let d = await readDeployment();
    while (EXECUTE && Date.now() < deadline && !d.broken && !available(d)) {
      await sleep(limits.subjectAvailable.intervalSeconds * 1000);
      d = await readDeployment();
    }
    if (d.broken) record({ step: 'Deployment', result: 'failed', resource: `Deployment ${NS}/${deployment.metadata.name} (the subject check)`, detail: d.broken });
    else if (d.status === 200) availableReplicas = d.json.status?.availableReplicas ?? 0;
    const selector = Object.entries(deployment.spec.selector.matchLabels).map(([k, v]) => `${k}=${v}`).join(',');
    const pods = await k8s('GET', `/api/v1/namespaces/${NS}/pods?labelSelector=${encodeURIComponent(selector)}`);
    const podsBroken = pods.status === 200 ? verdict('k8s-pod-list', pods.json) : '';
    if (podsBroken) record({ step: 'Deployment', result: 'failed', resource: `Deployment ${NS}/${deployment.metadata.name}, its pods (the subject check)`, detail: podsBroken });
    const items = pods.status === 200 && !podsBroken ? pods.json.items : [];
    running = items.map((/** @type {any} */ p, /** @type {number} */ i) => ({ key: String(i), ready: (p.status?.conditions ?? []).some((/** @type {any} */ c) => c.type === 'Ready' && c.status === 'True'), imageID: p.status?.containerStatuses?.[0]?.imageID ?? null }));
  }
  checks.subject = {
    deployment: `${NS}/${config.subject.deployment}`,
    image: `${container.image}`,
    tag: config.subject.tag,
    availableReplicas,
    pods: running.length,
    readyPods: running.filter((p) => p.ready).length,
    podsOnPinnedDigest: running.filter((p) => typeof p.imageID === 'string' && p.imageID.endsWith(pinned)).length,
  };
  console.log(`subject ${NS}/${config.subject.deployment}: ${checks.subject.availableReplicas} available, ${checks.subject.readyPods}/${checks.subject.pods} pods ready, ${checks.subject.podsOnPinnedDigest} on ${pinned.slice(0, 19)}…`);
}

// The assessor's access: every expectation checked with a SubjectAccessReview, as the owner. The groups are the ones
// Kubernetes gives every ServiceAccount of the namespace (a protocol fact, not a choice).
{
  /** @param {any} a @param {boolean} expected */
  const review = async (a, expected) => {
    const namespace = a.namespace ?? NS;
    const resource = `${a.group ? `${a.group}/` : ''}${a.resource}${a.subresource ? `/${a.subresource}` : ''}`;
    const r = await k8s('POST', '/apis/authorization.k8s.io/v1/subjectaccessreviews', {
      body: { apiVersion: 'authorization.k8s.io/v1', kind: 'SubjectAccessReview', spec: { user: reviewedUser, groups: ['system:serviceaccounts', `system:serviceaccounts:${NS}`, 'system:authenticated'], resourceAttributes: { namespace, verb: a.verb, group: a.group, resource: a.resource, ...(a.subresource ? { subresource: a.subresource } : {}) } } },
    });
    const answered = r.status === 201 || r.status === 200;
    const broken = answered ? verdict('k8s-access-review', r.json) : '';
    if (broken) record({ step: 'access review', result: 'failed', resource: `${a.verb} ${resource} in ${namespace || '(all)'}`, detail: broken });
    return { verb: a.verb, resource, namespace: namespace || '(all)', expected: expected ? 'allowed' : 'refused', actual: !answered ? `error ${r.status}` : broken ? 'unreadable' : r.json.status.allowed === true ? 'allowed' : 'refused' };
  };
  const results = [];
  if (endpoint) {
    for (const a of config.access.allowed) results.push(await review(a, true));
    for (const a of config.access.refused) results.push(await review(a, false));
  }
  checks.access = { subject: reviewedUser, held: results.filter((x) => x.expected === x.actual).length, of: results.length, reviews: results };
  console.log(`assessor access: ${checks.access.held} of ${checks.access.of} expectations hold`);
  for (const x of results.filter((y) => y.expected !== y.actual)) console.log(`  differs: ${x.verb} ${x.resource} in ${x.namespace}: expected ${x.expected}, ${x.actual}`);
}

// ------------------------------------------------------------------ the record
const bad = ops.filter((o) => o.result === 'failed' || o.result === 'blocked');
const verified = checks.tokenSecret.filledByTokenController && checks.subject.availableReplicas >= 1 && checks.subject.podsOnPinnedDigest === checks.subject.pods && checks.subject.pods >= 1 && checks.access.held === checks.access.of && checks.access.of >= 1;
const outcome = bad.length || (EXECUTE && !verified) ? 'INCOMPLETE' : EXECUTE ? 'COMPLETED' : 'INSPECTED';
const endedAt = new Date().toISOString();
const day = startedAt.slice(0, 10);
const dir = path.join(ROOT, 'docs', 'gcp-integration', 'records');
const base = path.join(dir, `${day}-owner-bootstrap-step-2${EXECUTE ? '' : '-inspection'}-${startedAt.slice(11, 19).replace(/:/g, '')}Z`);
const version = (() => {
  const v = gcloud(['version', '--format=json']);
  const json = v.status === 0 ? parsed(v.stdout) : null;
  return json !== null && !verdict('gcloud-version', json) ? json['Google Cloud SDK'] ?? null : null;
})();
const doc = {
  record: 'owner-bootstrap-step-2',
  mode: EXECUTE ? 'execute' : 'inspect',
  project: config.project,
  region: config.region,
  cluster: config.cluster,
  namespace: NS,
  startedAt,
  endedAt,
  gcloud: version,
  outcome,
  operations: ops,
  checks,
};
const broken = violations('bootstrap-step-2-record', doc);
if (broken.length) {
  console.error(`\nThe record violates ${contractId('bootstrap-step-2-record')}, so neither it nor its Markdown is written (the steps above are as printed):\n  ${broken.join('\n  ')}`);
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(`${base}.json`, `${JSON.stringify(doc, null, 2)}\n`);
const md = [
  `# Owner bootstrap, step 2: ${outcome.toLowerCase()} (${day})`,
  '',
  `Cluster \`${config.cluster}\` (project \`${config.project}\`, \`${config.region}\`), namespace \`${NS}\`. Mode: ${doc.mode}. ${startedAt} to ${endedAt}, gcloud ${doc.gcloud ?? 'unknown'}. Run as the signed-in owner through the DNS-based endpoint with Google IAM credentials. Each evidence value is the SHA-256 of the object as read back (canonical JSON of its identity and the fields the manifest sets).`,
  '',
  '| Step | Result | Resource | Evidence | Detail |',
  '| --- | --- | --- | --- | --- |',
  ...ops.map((o) => `| ${o.step} | ${o.result} | ${o.resource.replace(/\|/g, '\\|')} | ${o.evidence ? `\`${o.evidence}\`` : ''} | ${(o.detail ?? '').replace(/\|/g, '\\|')} |`),
  '',
  `**Token Secret** \`${checks.tokenSecret.secret}\`: ${checks.tokenSecret.filledByTokenController ? 'filled by the token controller' : 'not filled'}. Its value was not read by this runbook.`,
  '',
  `**Subject** \`${checks.subject.deployment}\` (${imageName} ${checks.subject.tag}, \`${pinned}\`): ${checks.subject.availableReplicas} available; ${checks.subject.readyPods} of ${checks.subject.pods} pods ready; ${checks.subject.podsOnPinnedDigest} on the pinned digest.`,
  '',
  `**Assessor access** (\`${checks.access.subject}\`, SubjectAccessReview): ${checks.access.held} of ${checks.access.of} expectations hold.`,
  '',
  '| Verb | Resource | Namespace | Expected | Actual |',
  '| --- | --- | --- | --- | --- |',
  ...checks.access.reviews.map((/** @type {any} */ x) => `| ${x.verb} | ${x.resource} | ${x.namespace} | ${x.expected} | ${x.actual} |`),
  '',
].join('\n');
fs.writeFileSync(`${base}.md`, md);
console.log(`\n${outcome}: ${path.relative(ROOT, base)}.{json,md}`);
process.exit(bad.length || (EXECUTE && !verified) ? 2 : 0);
