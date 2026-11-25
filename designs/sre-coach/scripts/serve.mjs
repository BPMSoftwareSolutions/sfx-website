// @ts-check
/**
 * Serves the SRE coach design on this machine only (127.0.0.1), for a person to open its prototype and its review page. Prototype only: nothing here ships.
 * One process, two ports. Port P serves the design's pages and static files (index.html, prototype.html, coach.js, coach.css, review.js, review.css), its
 * data and contracts (read-only JSON), and four pure, deterministic answers computed by evaluate.mjs per request: /designs/sre-coach/api/sessions (every
 * recorded session's header), /api/facts?<scenario query> (the goal, its parts, every value, signal and lever of the dashboard at that scenario),
 * /api/validate?scenario=<query>&lever=<name>&to=<value> (what the evaluator finds in a change, as the harness would send it back) and /api/config (where
 * the dashboard is). Port P+1 is the workspace layer's own server for the SRE dashboard, which builds every dashboard page when asked, reading its data on
 * each request; the prototype shows it in a frame. Unknown paths are 404; only GET is answered. Ctrl+C stops both.
 *
 *   node designs/sre-coach/scripts/serve.mjs [--port 4185]        then open the address it prints
 *
 *   import { start } from './serve.mjs';   start({ port }) -> { url, dashboard, close }: port 0 takes any free port for both (a look's, closed when it ends)
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, coach, say, recordsOf, leverList, permittedOf, validateChanges, round, STATS, liveSignals } from './evaluate.mjs';

const { start: startDashboard } = await import(pathToFileURL(path.join(ROOT, 'designs/workspace-layer/scripts/serve.mjs')).href);

const BASE = '/designs/sre-coach/';
const TYPES = /** @type {Record<string, string>} */ ({ '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' });
/** The design's own pages and files a person's browser may read, at the design's root. */
const PAGES = ['index.html', 'prototype.html', 'coach.js', 'coach.css', 'review.js', 'review.css'];

/** @param {http.ServerResponse} res @param {number} status @param {string} type @param {string | Buffer} body */
function send(res, status, type, body) {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(body);
}
/** @param {http.ServerResponse} res @param {unknown} value */
const json = (res, value) => send(res, 200, TYPES['.json'], JSON.stringify(value));

/** The values the dashboard's KPI tiles read, by name: every stat tile of the workspace that reads a derived value, in the order the page draws them. @returns {string[]} */
function kpisOf() {
  const c = coach();
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'designs', c.design, 'data/workspaces', `${c.workspace}.json`), 'utf8'));
  /** @type {string[]} */
  const names = [];
  /** @param {any} node */
  const walk = (node) => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!node || typeof node !== 'object') return;
    const m = node.block === 'stat' && typeof node.value === 'string' ? /^@derived\/([a-z][a-z0-9-]*)$/.exec(node.value) : null;
    if (m && !names.includes(m[1])) names.push(m[1]);
    Object.values(node).forEach(walk);
  };
  walk(doc.blocks);
  return names;
}

/** @type {Map<string, any>} */
const answers = new Map();

/**
 * What the dashboard says at a scenario, for the panel: the goal and its parts, every name a proposal or an answer may use with its label, value and unit,
 * every lever with its role and what it may take, and the values a learner may ask the coach to explain. Pure: the same query gives the same JSON.
 * @param {string} query
 */
export function factsOf(query) {
  const hit = answers.get(query);
  if (hit) return hit;
  const c = coach(), rec = recordsOf(query), levers = leverList(rec);
  const goalName = Object.keys(c.goals)[0], g = c.goals[goalName];
  /** @param {any} f */
  const shown = (f) => ({ name: f.name, label: f.label, value: round(f.value, f.digits ?? 0), digits: f.digits ?? 0, unit: f.unit ?? null });
  const facts = /** @type {Record<string, any>} */ (rec.facts);
  /** @type {Record<string, any>} */
  const names = {};
  for (const l of levers) {
    const picked = l.pick ?? l.value;
    names[l.name] = { kind: 'lever', label: l.label, value: picked, unit: l.unit ?? null, role: l.role };
  }
  for (const f of Object.values(facts)) if (!names[f.name]) names[f.name] = { kind: 'fact', ...shown(f), about: f.about ?? null };
  /** @type {Record<string, any>} */
  const signals = {};
  for (const [name, s] of liveSignals(rec)) {
    const stats = Object.fromEntries(STATS.map((k) => [k, round(s[k], s.digits ?? 0)]));
    signals[name] = { name, label: s.label, unit: s.unit ?? null, digits: s.digits ?? 0, ...stats };
    if (!names[name]) names[name] = { kind: 'signal', label: s.label, unit: s.unit ?? null, stats };
    for (const k of STATS) if (!names[`${name}-${k}`]) names[`${name}-${k}`] = { kind: 'stat', signal: name, stat: k, label: s.label, value: stats[k], unit: s.unit ?? null };
  }
  const part = (/** @type {string} */ n) => ({ ...shown(facts[n]), formula: facts[n].formula ?? null });
  const kpis = kpisOf().filter((n) => facts[n]);
  const out = {
    scenario: new URLSearchParams(/** @type {any} */ (rec.query)).toString(),
    goal: { name: goalName, ...part(g.value), max: g.max, target: g.target, holds: g.holds, parts: g.parts.map(part) },
    availability: shown(facts['submission-success']),
    requestAvailability: shown(facts.availability),
    objective: shown(facts['objective-value']),
    pods: shown(facts.pods),
    decisions: Object.values(/** @type {Record<string, any>} */ (rec.decisions)).filter((d) => d.configurable).map((d) => ({ name: d.name, label: d.label, pick: d.pick })),
    levers: levers.map((l) => ({ ...l, permitted: permittedOf(l) })),
    names,
    signals,
    metrics: [...g.parts.map((/** @type {string} */ n) => ({ ...shown(facts[n]), group: 'part' })), ...kpis.filter((n) => !g.parts.includes(n)).map((n) => ({ ...shown(facts[n]), group: 'kpi' }))],
    findings: rec.findings,
  };
  answers.set(query, out);
  return out;
}

/** Every recorded session's header: what the picker and the review page list. */
function sessionsOf() {
  const dir = path.join(DESIGN, 'data/sessions');
  return fs.readdirSync(dir).filter((n) => n.endsWith('.json')).map((n) => {
    const s = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8'));
    return { id: s.id, title: s.title, provenance: s.provenance, estate: s.estate, baseline: s.baseline, goal: s.goal, turns: s.turns.length };
  }).sort((a, b) => b.turns - a.turns || a.id.localeCompare(b.id));
}

/**
 * What the evaluator finds in changes to a scenario's levers, as the harness would send them back (its own validation, in the coach's words).
 * @param {URLSearchParams} q
 */
function validateOf(q) {
  const scenario = q.get('scenario') ?? '';
  const rec = recordsOf(scenario), levers = leverList(rec), g = coach().goals[Object.keys(coach().goals)[0]];
  const to = q.getAll('to');
  const changes = q.getAll('lever').map((lever, i) => {
    const l = levers.find((x) => x.name === lever);
    const asNumber = l && typeof (l.pick ?? l.value) === 'number' && !l.options && !l.candidates;
    return { lever, to: asNumber ? Number(to[i]) : to[i] };
  });
  const findings = validateChanges(changes, levers, g.holds);
  return { scenario, changes, accepted: !findings.length, findings };
}

/** @param {string} dashboard where the dashboard's own server answers @returns {(req: http.IncomingMessage, res: http.ServerResponse) => void} */
function handler(dashboard) {
  return (req, res) => {
    try {
      if (req.method !== 'GET') { send(res, 405, 'text/plain; charset=utf-8', say('serveMethod')); return; }
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const p = decodeURIComponent(url.pathname);
      if (p === '/' || p === BASE.slice(0, -1)) { res.writeHead(302, { location: BASE }); res.end(); return; }
      if (p === `${BASE}api/sessions`) { json(res, sessionsOf()); return; }
      if (p === `${BASE}api/facts`) { json(res, factsOf(url.search.slice(1))); return; }
      if (p === `${BASE}api/validate`) { json(res, validateOf(url.searchParams)); return; }
      if (p === `${BASE}api/config`) { json(res, { dashboard: `${dashboard}workspaces/${coach().workspace}` }); return; }
      if (p.startsWith(BASE)) {
        const rest = p.slice(BASE.length) || 'index.html';
        const readable = PAGES.includes(rest) || (/^(data|contracts)\/[A-Za-z0-9/_.-]+\.json$/.test(rest) && !rest.includes('..'));
        const file = path.join(DESIGN, rest);
        if (readable && file.startsWith(DESIGN + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) { send(res, 200, TYPES[path.extname(file)] ?? 'application/octet-stream', fs.readFileSync(file)); return; }
      }
      send(res, 404, 'text/plain; charset=utf-8', say('serveNotFound', { path: p }));
    } catch (e) {
      console.error(e);
      if (!res.headersSent) send(res, 500, 'text/plain; charset=utf-8', String(/** @type {Error} */ (e).stack ?? e));
    }
  };
}

/**
 * Both servers: the design's, and the dashboard's beside it (the next port; any free one when the design's own is 0).
 * @param {{ port?: number }} [o] @returns {Promise<{ url: string, dashboard: string, close: () => Promise<void> }>}
 */
export async function start({ port = 4185 } = {}) {
  const dash = await startDashboard(port ? port + 1 : 0, path.join(ROOT, 'designs', coach().design));
  const server = http.createServer(handler(dash.url));
  await new Promise((resolve, reject) => { server.on('error', reject); server.listen(port, '127.0.0.1', () => resolve(undefined)); });
  const bound = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  return {
    url: `http://127.0.0.1:${bound}${BASE}`,
    dashboard: dash.url,
    close: async () => { await dash.close(); await new Promise((done) => { server.closeAllConnections(); server.close(() => done(undefined)); }); },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === decodeURIComponent(new URL(import.meta.url).pathname)) {
  const args = process.argv.slice(2), at = args.indexOf('--port');
  const s = await start({ port: at >= 0 ? Number(args[at + 1]) : 4185 });
  console.log(say('serveReview', { url: s.url }));
  console.log(say('servePrototype', { url: `${s.url}prototype.html` }));
  console.log(say('serveDashboard', { url: s.dashboard }));
  console.log(say('serveStop'));
}
