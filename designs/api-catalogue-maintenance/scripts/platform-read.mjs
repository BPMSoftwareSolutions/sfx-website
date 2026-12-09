// @ts-check
/**
 * Reads the platform sfx-api runs on, as sfx-api keeps it, into the view data the Google Cloud view draws: data/platform.json. Read only, from
 * sfx-api's own files, and nothing is called:
 *   - deploy/gke/README.md: the project, region, cluster, namespace and origin, and the revision the cluster serves;
 *   - deploy/gke/staging.yaml: the one Deployment (its replicas, rollout, image and each container's requests and limits), the volume under
 *     /home, the backend's timeout and the certificate's domains;
 *   - sfx-api.config.json and deploy/gke/profile.py: every kernel role and how many of it the Pod runs (profile.py raises the request kernels on GKE);
 *   - docs/scale/evidence: staging's traffic by class and its availability, the databases' tiers, sizes and advisors, the replay's cost of a
 *     request, a request's testimony and the catalogue store's publications;
 *   - docs/sla/slo-catalogue.json: the origin the objectives govern today.
 *
 *   node designs/api-catalogue-maintenance/scripts/platform-read.mjs [--api <sfx-api folder>]           write data/platform.json
 *   node designs/api-catalogue-maintenance/scripts/platform-read.mjs [--api <sfx-api folder>] --check   write nothing; exit 1 when it differs from what sfx-api gives now
 *
 * The sfx-api folder defaults to the repository beside this one (../sfx-api). A field that moved is an error that names it, never a guess.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DESIGN, ROOT } from './bundle.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const API = path.resolve(args.includes('--api') ? args[args.indexOf('--api') + 1] : path.join(ROOT, '..', 'sfx-api'));
const OUT = path.join(DESIGN, 'data/platform.json');

/** @param {string} p */
const text = (p) => fs.readFileSync(path.join(API, p), 'utf8').replace(/\r\n/g, '\n');
/** @param {string} p */
const json = (p) => JSON.parse(text(p));
/** @param {boolean} ok @param {string} why */
const must = (ok, why) => { if (!ok) throw new Error(`platform-read: ${why} (sfx-api ${API})`); };
/** The first group a pattern finds, or an error naming what was looked for. @param {string} s @param {RegExp} re @param {string} what */
const find = (s, re, what) => { const m = re.exec(s); must(!!m, `no ${what}`); return /** @type {RegExpExecArray} */ (m)[1]; };

const commit = execFileSync('git', ['-C', API, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();

// ------------------------------------------------------------------ the cluster, from its record
const readme = text('deploy/gke/README.md');
const cluster = {
  project: find(readme, /project `([^`]+)`/, 'project in deploy/gke/README.md'),
  region: find(readme, /region\s+`([^`]+)`/, 'region in deploy/gke/README.md'),
  cluster: find(readme, /cluster `([^`]+)`/, 'cluster in deploy/gke/README.md'),
  namespace: find(readme, /namespace `([^`]+)`/, 'namespace in deploy/gke/README.md'),
  origin: find(readme, /base URL is\s+`([^`]+)`/, 'base URL in deploy/gke/README.md'),
  revision: Number(find(readme, /Deployment revision (\d+)/, 'the revision the cluster serves')),
  mode: find(readme, /runs on GKE (Autopilot)/, 'the cluster mode'),
};

// ------------------------------------------------------------------ the workload, from its manifest
const yaml = text('deploy/gke/staging.yaml');
const docs = yaml.split(/^---$/m);
/** The manifest document of a kind. @param {string} kind */
const doc = (kind) => { const d = docs.find((x) => new RegExp(`^kind: ${kind}$`, 'm').test(x)); must(!!d, `no ${kind} in deploy/gke/staging.yaml`); return /** @type {string} */ (d); };
const dep = doc('Deployment'), pvc = doc('PersistentVolumeClaim'), be = doc('BackendConfig'), cert = doc('ManagedCertificate'), ing = doc('Ingress');
const api = find(dep, /- name: api\n([\s\S]*?)\n\s{8}- name: /, 'the api container');
const health = find(dep, /- name: health\n([\s\S]*?)\n\s{6}volumes:/, 'the health container');
/** A container's requests. @param {string} c @param {string} what */
const req = (c, what) => { const m = /requests: \{cpu: "?([\d.]+m?)"?, memory: ([\dA-Za-z]+)\}/.exec(c); must(!!m, `no requests on ${what}`); return { cpu: /** @type {RegExpExecArray} */ (m)[1], memory: /** @type {RegExpExecArray} */ (m)[2] }; };
const workload = {
  deployment: find(dep, /metadata: \{name: ([\w-]+),/, 'the Deployment name'),
  replicas: Number(find(dep, /replicas: (\d+)/, 'replicas')),
  strategy: find(dep, /strategy: \{type: (\w+)\}/, 'the rollout strategy'),
  image: find(api, /image: [^@]+@(sha256:[0-9a-f]{64})/, 'the api image'),
  api: { ...req(api, 'the api container'), limit: /limits:/.test(api) ? find(api, /limits: \{[^}]*memory: ([\dA-Za-z]+)/, 'the api memory limit') : null },
  health: req(health, 'the health container'),
  volume: {
    claim: find(pvc, /metadata: \{name: ([\w-]+),/, 'the volume claim'),
    class: find(pvc, /storageClassName: ([\w-]+)/, 'the storage class'),
    access: find(pvc, /accessModes: \[(\w+)\]/, 'the access mode'),
    size: find(pvc, /storage: (\d+Gi)/, 'the volume size'),
    mount: find(dep, /mountPath: (\/\w+)/, 'the mount path'),
  },
  ingress: {
    kind: find(ing, /kubernetes\.io\/ingress\.class: (\w+)/, 'the ingress class'),
    timeoutSec: Number(find(be, /timeoutSec: (\d+)/, 'the backend timeout')),
    domains: find(cert, /domains: \[([^\]]+)\]/, 'the certificate domains').split(',').map((s) => s.trim()),
  },
};

// ------------------------------------------------------------------ the kernels, from the host's configuration and its GKE profile
const config = json('sfx-api.config.json');
const profile = text('deploy/gke/profile.py');
const requestOnGke = Number(find(profile, /config\["kernel"\]\["instances"\]\["csharp"\] = (\d+)/, 'the request kernels profile.py sets'));
const ROLES = ['kernel', 'workers', 'bridges', 'governed', 'publisher', 'drawings', 'bookkeeping', 'facts'];
const roles = ROLES.map((role) => {
  const r = config[role];
  must(!!r?.instances, `no role ${role} in sfx-api.config.json`);
  const instances = role === 'kernel' ? { ...r.instances, csharp: requestOnGke } : r.instances;
  return { role, instances, answerTimeoutMs: r.answerTimeoutMs };
});

// ------------------------------------------------------------------ the evidence
const E = 'docs/scale/evidence';
const evidence = Object.fromEntries(fs.readdirSync(path.join(API, E)).filter((f) => f.endsWith('.json')).map((f) => [f.replace(/-\d{4}-\d{2}-\d{2}.*$/, ''), `${E}/${f}`]));
for (const k of ['staging-traffic', 'azure-sql', 'ingress-replay', 'request-answer-testimony', 'catalogue-publication-shapes']) must(!!evidence[k], `no ${k} evidence in ${E}`);
const T = json(evidence['staging-traffic']);
const traffic = {
  file: evidence['staging-traffic'],
  window: { first: T.window.first, last: T.window.last, hours: T.window.hours, entries: T.window.entries },
  classes: Object.fromEntries(Object.entries(T.classes).map(([id, c]) => [id, {
    count: /** @type {any} */ (c).count, share: /** @type {any} */ (c).share,
    p50: /** @type {any} */ (c).latencySeconds.p50, p95: /** @type {any} */ (c).latencySeconds.p95, p99: /** @type {any} */ (c).latencySeconds.p99,
    alone: /** @type {any} */ (c).aloneVsOverlapped?.alone ? { p50: /** @type {any} */ (c).aloneVsOverlapped.alone.p50, p99: /** @type {any} */ (c).aloneVsOverlapped.alone.p99 } : null,
    overlapped: /** @type {any} */ (c).aloneVsOverlapped?.overlapped?.p50 != null ? { p50: /** @type {any} */ (c).aloneVsOverlapped.overlapped.p50, p99: /** @type {any} */ (c).aloneVsOverlapped.overlapped.p99 } : null,
  }])),
  availability: { good: T.availability.good, bad: T.availability.bad, ratio: T.availability.ratio, perDay: Object.fromEntries(Object.entries(T.availability.perDay).map(([d, v]) => [d, /** @type {any} */ (v).ratio])) },
  busiest: { hour: T.busiestHours[0][0], requests: T.busiestHours[0][1] },
  bytes: { sent: T.routesWindow.responseBytes, received: T.routesWindow.requestBytes },
};
const Q = json(evidence['azure-sql']);
/** @param {any} d */
const dbOf = (d) => ({ sku: d.sku.name, tier: d.sku.tier, capacity: d.sku.capacity, serverless: d.serverless.minCapacity != null, autoPause: d.serverless.autoPauseDelayMinutes, usedBytes: d.usedBytes, maxBytes: d.maxSizeBytes, advisor: (d.recommendations ?? []).filter((/** @type {any} */ r) => r.state === 'Active').map((/** @type {any} */ r) => `${r.table} (${r.indexColumns})`) });
must(!!Q.databases.sidefx && !!Q.databases['sfx-identity'], 'the databases sidefx and sfx-identity in the azure-sql evidence');
const databases = { file: evidence['azure-sql'], server: Q.server, estate: dbOf(Q.databases.sidefx), identity: dbOf(Q.databases['sfx-identity']), saturated: find(Q.metricsSummary.join('\n'), /DTU max >= 99: (\d+ of \d+)/, 'the estate\'s saturated hours') };
const R = json(evidence['ingress-replay']);
const replay = { file: evidence['ingress-replay'], seconds: R.trivialRequest.secondsP50, cpuSeconds: R.trivialRequest.kernelCpuSecondsP50, n: R.trivialRequest.n, probe: { bytes: R.staging.loadBalancerLog.requestSize, seconds: R.staging.loadBalancerLog.latencySeconds, status: R.staging.loadBalancerLog.status } };
const A = json(evidence['request-answer-testimony']);
const testimony = { file: evidence['request-answer-testimony'], cells: A.cellTestimony.entries, answerBytes: A.answerBytes };
const P = json(evidence['catalogue-publication-shapes']);
const last = P.generations.at(-1);
const publication = { file: evidence['catalogue-publication-shapes'], objects: P.store.objects, bytes: P.store.bytes, generation: last.generation, whole: last.wholeBody, delta: last.deltaBody };

const slo = json('docs/sla/slo-catalogue.json');
const out = {
  $schema: '../contracts/platform.draft.schema.json',
  about: 'The platform sfx-api runs on, as sfx-api keeps it: read by scripts/platform-read.mjs, read only, from its deploy/gke record and manifest, its host configuration and the evidence of docs/scale. Not edited by hand.',
  source: { repository: 'sfx-api', commit, governed: slo.governedEnvironment.apiOrigin },
  cluster, workload, roles, traffic, databases, replay, testimony, publication,
};
const body = `${JSON.stringify(out, null, 2)}\n`;
if (check) {
  const was = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : '';
  // The commit moves with every change to sfx-api; what it reads is what has to hold.
  const strip = (/** @type {string} */ s) => s.replace(/"commit": "[0-9a-f]+"/, '"commit": ""');
  if (strip(was) !== strip(body)) { console.log('data/platform.json differs from what sfx-api gives now: run scripts/platform-read.mjs'); process.exit(1); }
  console.log('data/platform.json is what sfx-api gives now');
} else {
  fs.writeFileSync(OUT, body);
  console.log(`wrote data/platform.json from sfx-api ${commit.slice(0, 7)}: ${cluster.cluster}, revision ${cluster.revision}, ${roles.reduce((a, r) => a + Object.values(r.instances).reduce((x, y) => x + Number(y), 0), 0)} kernels`);
}
