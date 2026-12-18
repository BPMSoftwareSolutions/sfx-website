// @ts-check
/**
 * The commands a person has staged to publish, read from the change form the tool that wrote them left (a JSON file of `commands` and
 * `twins`, each a command as its ports, its output contract and its meaning; a twin is a command's fixture copy, its calls answered by
 * declared reads of the data it was recorded with). Writes data/staged.json: every staged document whole, named by the digest of its
 * compact JSON and its size, its route, the fixtures it carries and its outline (the circuit drawn from its ports, as js/canvas.js draws
 * a chip), and for each command that has a twin, a fixture of its own carried beside its document: its twin's recorded answers moved onto
 * it, so it is proven by a real kernel run with only its data mocked and needs no second document. Read only; no run
 * is admitted.
 *
 *   node designs/api-catalogue-maintenance/scripts/staged-read.mjs <forms.json> [--check]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { targetsIn } from './circuit-of.mjs';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(DESIGN, 'data/staged.json');
const SELF = 'designs/api-catalogue-maintenance/scripts/staged-read.mjs';
const args = process.argv.slice(2);
const check = args.includes('--check');
const file = args.find((a) => !a.startsWith('--'));
if (!file) { console.error('staged-read: name the change form to read'); process.exit(2); }

/** @param {string} t */
const sha = (t) => `sha256:${crypto.createHash('sha256').update(t, 'utf8').digest('hex')}`;
const compact = (/** @type {any} */ v) => JSON.stringify(v);
const forms = JSON.parse(fs.readFileSync(file, 'utf8'));
const READ = new Date().toISOString().slice(0, 10);
const TRANSFORM = 'sda-authority-transformation-port.v1', INVOKE = 'generic-capability-invocation.v1';

/** What a declared read answers: the JSON its statement selects as its value. @param {any} port */
const answerOf = (port) => {
  const m = /^SELECT N'([\s\S]*)' AS value;$/.exec(port.configuration?.statement ?? '');
  return m ? JSON.parse(m[1].replace(/''/g, "'")) : null;
};

/** A fixture's outcome and what it proves, from what it expects (an answer with no status is the command's output). @param {any} x */
const proofOf = (x, /** @type {string} */ output) => (typeof x?.status === 'number' ? { outcome: `HTTP ${x.status}`, proves: x.status < 400 ? 'success' : 'refusal' } : { outcome: x?.status ?? x?.contractId ?? output, proves: 'success' });

/** The circuit a staged command draws as, from its ports in order, the way scripts/circuit-of.mjs draws a stored document. @param {any} f @param {any} input @param {any} expected @param {string} digest */
function outlineOf(f, input, expected, digest) {
  /** @type {any[]} */ const ops = [];
  /** @type {any[]} */ const slots = [];
  /** @type {Map<string, any>} */ const providers = new Map();
  /** @type {string[]} */ const queue = [];
  let last = null;
  for (const p of f.ports) {
    let kind = 'other', provider = null, calls = null;
    if (p.platform === TRANSFORM) { kind = 'transformation'; queue.push(...targetsIn(p.configuration)); }
    else if (p.platform === INVOKE) { kind = 'invocation'; provider = p.configuration?.providerId ?? p.platform; calls = queue.shift() ?? last; last = calls; }
    else { provider = p.platform; queue.push(...targetsIn(p.configuration)); }
    const slot = `${f.id}-${p.name}`;
    slots.push({ id: slot, platform: p.platform });
    if (provider && !providers.has(provider)) providers.set(provider, { id: provider, name: provider, role: 'platform', declared: true, fixture: false, via: null, emblem: null });
    if (calls && !providers.has(calls)) providers.set(calls, { id: calls, name: calls, role: 'capability', declared: true, fixture: false, via: null, emblem: null });
    ops.push({ name: p.name, kind, slot, provider, calls, dispatch: kind === 'invocation', language: 'plain', binding: '', digest: sha(compact(p.configuration ?? null)) });
  }
  const { outcome, proves } = proofOf(expected, f.output);
  return {
    $schema: '../../contracts/circuit.draft.schema.json',
    id: f.id,
    name: f.id.split('-').map((/** @type {string} */ w, /** @type {number} */ i) => (i ? w : w[0].toUpperCase() + w.slice(1))).join(' '),
    namespace: 'sidefx:capabilities',
    source: { file: SELF, read: `${READ}T00:00:00Z`, model: 0, definition: digest, authority: { id: `${f.id}.v1`, version: 0, digest } },
    emblem: null,
    words: { actor: 'caller', intent: f.meaning, outcome: null, promise: f.routeMeaning ?? f.meaning, columns: 'filled' },
    label: 'current',
    identity: { family: f.id, siblings: [], callers: [], product: false, domain: null, proposed: null, disposition: null },
    experience: null,
    given: { contract: `${f.id}-request.v1`, fields: Object.entries(input ?? {}).map(([name, v]) => ({ name, type: typeof v, required: true })) },
    event: { id: `${f.id}-requested`, state: null },
    providers: [...providers.values()],
    slots,
    operations: ops,
    then: { contract: f.output, variants: outcome ? [{ id: outcome.replace(/[^A-Za-z0-9]+/g, '_'), classification: proves }] : [], named: [] },
  };
}

/** A fixture, whole, with what the catalogue indexes it by. @param {any} x @param {string} output */
const fixtureOf = (x, output) => ({ body: x, digest: sha(compact(x)), bytes: Buffer.byteLength(compact(x), 'utf8'), ...proofOf(x.expected, output) });

/** One staged document, whole, apart from its fixtures (the catalogue keeps a command's fixtures beside its document, as its manifest does). @param {any} f @param {string | null} of @param {any} input @param {any} expected */
function stagedOf(f, of, input, expected) {
  const { fixtures = [], ...doc } = f;
  const text = compact(doc), digest = sha(text);
  return {
    id: f.id,
    of,
    document: doc,
    digest,
    bytes: Buffer.byteLength(text, 'utf8'),
    route: f.method && f.path ? { method: f.method, path: f.path } : null,
    fixtures: fixtures.map((/** @type {any} */ x) => fixtureOf(x, f.output)),
    outline: outlineOf(f, input, expected, digest),
  };
}

const twinOf = (/** @type {string} */ id) => forms.twins.find((/** @type {any} */ t) => t.id === `${id}-fixture`);
const drafts = [
  ...forms.commands.map((/** @type {any} */ c) => stagedOf(c, null, c.fixtureInput, twinOf(c.id)?.fixtures?.[0]?.expected)),
  ...forms.twins.map((/** @type {any} */ t) => stagedOf(t, t.id.replace(/-fixture$/, ''), t.fixtures?.[0]?.input, t.fixtures?.[0]?.expected)),
];
// A command's own fixture, carried beside its document instead of a twin: the twin's recorded answers (each port the twin answers by a
// declared read where the command calls out) mocked at the command's own ports, so a real kernel runs the command with only its data mocked.
const carried = forms.commands.filter((/** @type {any} */ c) => twinOf(c.id)).map((/** @type {any} */ c) => {
  const t = twinOf(c.id), x = t.fixtures[0];
  const answers = Object.fromEntries(t.ports.filter((/** @type {any} */ p) => compact(p) !== compact(c.ports.find((/** @type {any} */ q) => q.name === p.name))).map((/** @type {any} */ p) => [p.name, answerOf(p)]).filter(([, v]) => v != null));
  return { id: c.id, twin: t.id, fixtures: [fixtureOf({ input: c.fixtureInput ?? x.input, answers, expected: x.expected }, c.output)] };
});

const out = {
  $schema: '../contracts/staged.draft.schema.json',
  about: 'The capabilities staged to publish, as the change form that wrote them holds them (scripts/staged-read.mjs): each document whole, named by the digest of its compact JSON and its size, apart from its fixtures, with its route and its outline; and for each capability that has a twin, a fixture of its own carried beside its document, its twin\'s recorded answers moved onto it. Nothing here is published: a publication sends what a person picks of it.',
  source: { file: SELF, form: path.basename(file), read: READ },
  drafts,
  carried,
};
const text = `${JSON.stringify(out, null, 1)}\n`;
const was = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : '';
const same = (/** @type {string} */ t) => t.replace(/"read": "[^"]*"/g, '');
if (check) { if (same(was) !== same(text)) { console.error('staged-read: data/staged.json is not what the form reads as now'); process.exit(1); } console.log('staged-read: data/staged.json is what the form reads as'); }
else { fs.writeFileSync(OUT, text); console.log(`data/staged.json: ${drafts.length} drafts (${drafts.reduce((a, d) => a + d.bytes + d.fixtures.reduce((b, x) => b + x.bytes, 0), 0)} bytes), ${carried.length} with a fixture of their own`); }
