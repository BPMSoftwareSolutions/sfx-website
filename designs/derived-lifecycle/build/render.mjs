// Option C, the whole lifecycle (designs/derived-lifecycle): the app's own pages for the journey's stages on the OV3
// network (stages 2, 3, 6 and 7 of index.html), rendered by the real page modules (src/views/pages) with view data built
// as the server builds it: the Orchestration drawing is src/lib/orchestration-view.js over each run's real events, read
// with the website's own reads and the installed SideFX CLI's signed-in session (the bearer is never printed, logged or
// written). What this design adds to those pages (the derive sheet's wiring and title, the Compare tab) is put into the
// rendered page and marked data-design="new"; links that walk the journey point to the next screen. A design never ships.
//   node designs/derived-lifecycle/build/render.mjs            writes designs/derived-lifecycle/screens/*.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const OUT = path.resolve(HERE, '..', 'screens');
const load = (/** @type {string} */ p) => import(pathToFileURL(path.join(ROOT, p)).href);

const { defaultViewLoader } = await load('src/app.js');
const { workbenchPaths } = await load('src/lib/workbench-paths.js');
const { endpoints } = await load('src/policy/endpoints.js');
const { workbenchPolicy } = await load('src/policy/workbench.js');
const { sfxApiPolicy } = await load('src/policy/sfx-api.js');
const { workbenchCopy, workbenchProjects } = await load('src/content/workbench.js');
const { runCalls } = await load('src/lib/run-calls.js');
const { orchestrationView } = await load('src/lib/orchestration-view.js');
const { createSfxApiClient } = await load('src/sfx-api/client.js');
const { createRunEvidence } = await load('src/sfx-api/events.js');
const { openCliSession } = await load('scripts/records/cli-session.mjs');

const paths = workbenchPaths(endpoints.adminWorkbench);
const ORIGIN = 'https://www.sidefx.io';
const contract = (/** @type {string} */ f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts', f), 'utf8'));
const VIEW = contract('workbench/view.schema.json').$defs;
const NETWORK_TABS = contract('workbench/operations-defs.schema.json').$defs.networkTab.enum;
const GROUP_KEYS = VIEW.nav.properties.groups.items.properties.key.enum;

/* ------------------------------------------------------------------ the runs, read */
const SOURCE = '321bffd5-2dc3-7ed3-c468-1eaba69bf3b1';
const V14 = '4c7a4a4b-f666-0d7c-db86-60ce14fca3b7';
const V11 = '5042002d-18ae-8fc8-f31f-68337e791c38';
const OBJECTIVE = 'Generate the executive financial report for AVGO.';
const session = await openCliSession();
if ('why' in session) throw new Error(session.why);
const quiet = () => {};
const logger = { info: quiet, warn: quiet, error: quiet, debug: quiet };
const client = createSfxApiClient({ origin: session.endpoint, policy: sfxApiPolicy, logger, now: Date.now });
const evidence = createRunEvidence({ client, maxDecodedBytes: sfxApiPolicy.operations.readRunEvents.maxDecodedBytes, logger });
/** @param {string} runId */
async function eventsOf(runId) {
  const read = await evidence.readEvents({ runId, token: session.token });
  if (read.kind !== 'events') throw new Error(`events of ${runId}: ${read.kind}`);
  return /** @type {any[]} */ (read.events);
}
const events = { [SOURCE]: await eventsOf(SOURCE), [V14]: await eventsOf(V14) };
const admittedAt = (/** @type {string} */ id) => events[id]?.find((e) => e.kind === 'run.admitted')?.at ?? events[id]?.[0]?.at;

/* ------------------------------------------------------------------ the page context, as the server hands it */
let seq = 0;
const cid = () => `c${(++seq).toString(36).padStart(12, '0')}`;
const tid = () => `t${(++seq).toString(36).padStart(10, '0')}`;
const conv = (/** @type {string} */ title, /** @type {string} */ at, o = {}) => ({ id: cid(), title, projectId: null, pinned: false, archived: false, updatedAt: at, ...o });
const nav = {
  pinned: [],
  projects: workbenchProjects.map((/** @type {any} */ p) => ({ id: p.id, name: p.name, color: p.color, count: 0, conversations: [] })),
  groups: [{ key: GROUP_KEYS[0], conversations: [conv('Run generate-executive-financial-report-v16', '2026-11-17T23:40:00.000Z', { latest: 'completed' }), conv(OBJECTIVE, admittedAt(SOURCE), { latest: 'completed' })] }],
  archivedCount: 0,
};
const viewer = { kind: 'identity', name: 'Sidney Jones', roles: ['workbench'], signOut: { action: endpoints.adminSignOut, token: 'design' } };
const network = { state: VIEW.networkState.properties.state.enum[0], capability: workbenchPolicy.ov3.capability, namespace: workbenchPolicy.ov3.namespace };
const base = { token: 'design', nav, network, tabs: { active: 'runs', items: NETWORK_TABS } };
const fulfilled = { code: 'FULFILLED', label: 'Fulfilled', tone: 'positive' };
const facets = (/** @type {string} */ capabilityId) => ({
  run: { state: 'ok', run: { capabilityId, state: 'completed', exitCode: 0 } },
  outcome: { state: 'ok', contractId: 'objective-pursuit.v1', status: fulfilled },
  evidence: { state: 'ok', captureStatus: 'complete', traceComplete: true },
});
const reads = [{ read: 'readRun', state: 'kept' }, { read: 'readRetainedRun', state: 'kept' }, { read: 'readRunEvents', state: 'kept' }, { read: 'readRunOutput', state: 'ok' }];
/** The Orchestration tab's data, as src/server/workbench/runs.js orchestrationOf builds it. @param {string} runId @param {Record<string, string>} [view] */
function orchestrationOf(runId, view = {}) {
  const run = runCalls(events[runId]);
  const { callKinds, tree } = workbenchPolicy.compose;
  const drawn = orchestrationView(run, { runId, ...(view.derive ? { derive: /** @type {const} */ ('root') } : {}), kinds: callKinds, metrics: tree, callsMax: tree.callsMax });
  return { state: 'ok', ...drawn, work: 'root' };
}
const runPage = (/** @type {string} */ runId, /** @type {string} */ capabilityId, /** @type {any} */ origin, /** @type {string} */ tab, view = {}) => ({
  ...base,
  run: { runId, tab, state: 'as-read', kept: true, readAt: '2026-11-17T23:45:00.000Z', reads, origin, facets: facets(capabilityId), ...(tab === 'orchestration' ? { orchestration: orchestrationOf(runId, view) } : {}) },
});
const sourceOrigin = { kind: 'conversation', conversationId: cid(), turnId: tid(), title: OBJECTIVE };
const v14Origin = { kind: 'conversation', conversationId: cid(), turnId: tid(), title: 'Run generate-executive-financial-report-v16' };
const row = (/** @type {string} */ runId, /** @type {string} */ capabilityId, /** @type {any} */ o) => ({ runId, at: admittedAt(runId) ?? o.at, capabilityId, run: { state: 'completed', exitCode: 0 }, kept: true, ...o });
const runsList = (/** @type {any[]} */ rows) => ({ ...base, runs: { state: 'ok', filter: 'all', counts: { all: 28, 'not-fulfilled': 11, failed: 0, 'not-kept': 20, running: 0 }, more: 0, runs: rows } });
const sourceRow = row(SOURCE, 'request-capability-from-objective-v3', { what: OBJECTIVE, origin: sourceOrigin, outcome: fulfilled });
const v11Row = row(V11, 'generate-executive-financial-report-v11', { at: '2026-11-17T15:46:00.000Z', origin: { kind: 'inspected' } });
const v14Row = row(V14, 'generate-executive-financial-report-v14', { what: OBJECTIVE, origin: v14Origin, outcome: fulfilled });

/* ------------------------------------------------------------------ render, then walk the journey between screens */
const loadView = defaultViewLoader();
const rel = (/** @type {string} */ p) => `../../../public${p}`;
/** @param {string} key @param {string} at @param {any} data */
async function render(key, at, data) {
  const copy = workbenchCopy.pages[key.replace(/^workbench-/, '')];
  const page = { path: at, key, title: copy.title, description: copy.description, sitemap: false, noindex: true };
  const mod = await loadView(key);
  return String(mod.default(/** @type {any} */ ({ path: at, asset: rel, origin: ORIGIN, page, data, viewer }))).split(ORIGIN).join('');
}
const amp = (/** @type {string} */ s) => s.replace(/&/g, '&amp;');
/** Point the journey's links at its screens. @param {string} html @param {Record<string, string>} links */
const walk = (html, links) => Object.entries(links).reduce((h, [from, to]) => h.split(`href="${amp(from)}"`).join(`href="${to}"`), html);
const ICON = (/** @type {string} */ n) => `<svg class="wb-i wb-i-sm" aria-hidden="true" focusable="false"><use href="#i-${n}"></use></svg>`;
/** The derive sheet as this design draws it: how the composition will be wired, and the run's objective as its title. */
function wired(html, takes, inside, title) {
  const block = `<div class="wb-oc-from" data-design="new"><p class="wb-oc-sheet-k">How it is wired</p><div class="wb-oc-choice">${ICON('check-circle')}<div><b>c1 takes the composition’s input</b><code>${takes}</code><small>As this run’s request was. The ${inside} capabilities it called are placed inside c1, by reference: c1 calls them, as in the run. Nothing is left for you to do.</small></div></div></div>`;
  let out = html.replace('<label class="wb-field wb-oc-title">', `${block}<label class="wb-field wb-oc-title">`);
  // The sheet's note, as option C words it (content/workbench-operations runs.orchestration.derive.note).
  out = out.replace(/(<p class="wb-oc-hint">[\s\S]*?<span>)Deriving makes a composition with these cards[^<]*(<\/span>)/, '$1<span data-design="new">Deriving makes the composition, wired as this run was, and names this run. It runs nothing and needs no approval. Review and promote it as it is, or change it first.</span>$2');
  out = out.replace(/(<ol class="wb-oc-cards">)([\s\S]*?)(<\/ol>)/, (m, a, items, z) => {
    let first = true;
    const tagged = items.replace(/<li><code>([^<]*)<\/code><\/li>/g, (li, id) => {
      const said = first ? `<li class="wb-dl-c1" data-design="new"><code>${id}</code> <small>takes your input</small></li>` : `<li data-design="new"><code>${id}</code> <small>inside c1</small></li>`;
      first = false;
      return said;
    });
    return a + tagged + z;
  });
  out = out.replace(/(<input name="title" value=")[^"]*(")/, `$1${title}$2`);
  out = out.replace(/<button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">([\s\S]*?)<\/button>/, '<a class="wb-btn wb-btn-primary wb-btn-sm" href="../workbench.html#compose" data-design="journey">$1</a>');
  return out;
}
/** The Compare tab, beside Orchestration (this design's): both answers, fact by fact, read by reference. */
function compared(html, runId) {
  const C = JSON.parse(fs.readFileSync(path.join(HERE, 'compare.json'), 'utf8'));
  const same = C.facts.filter((/** @type {any} */ f) => f.same).length;
  const val = (/** @type {unknown} */ v) => (v === null ? '<span class="wb-rn-fine">not in its answer</span>' : `<code>${String(v)}</code>`);
  const rows = C.facts.map((/** @type {any} */ f) => `<tr${f.same ? '' : ' class="wb-dl-differs"'}><td><code>${f.fact}</code></td><td>${val(f.source)}</td><td>${val(f.run)}</td><td>${f.same ? 'Same' : '<b>Differs</b>'}</td></tr>`).join('');
  const body = `<section class="wb-rn-sec" aria-label="Compared with run ${C.source}" data-design="new"><div class="wb-rn-h"><h2>${ICON('difference')}<span>Compared with run ${C.source}</span></h2><p>The run its composition was derived from, read by reference: both answers, fact by fact. Nothing of either is kept.</p></div>
    <div class="wb-counts"><div><b>${same} of ${C.facts.length}</b><span>facts the same</span></div><div><b>${C.facts.find((/** @type {any} */ f) => f.fact === 'turnCount').run}</b><span>turns, not 1</span></div><div><b>4</b><span>outcome-receipt facts not in its answer</span></div></div>
    <div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">Fact</th><th scope="col">Run ${C.source}</th><th scope="col">This run</th><th scope="col">Same</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="wb-rn-fine">Drawn with v14’s real run: v16 runs in the same three operations. Which facts are compared is policy.</p></section>`;
  const tab = `<a class="wbm-tab" role="tab" href="compare.html" aria-selected="true" aria-current="page" tabindex="0" data-design="new"><span>Compare</span></a>`;
  let out = html.replace(/aria-selected="true" aria-current="page" tabindex="0"/, 'aria-selected="false" tabindex="-1"');
  out = out.replace(/(<div class="wbm-tabs"[^>]*>[\s\S]*?)(<\/div>)/, `$1${tab}$2`);
  // The tab panel ends where runBody closes it: its div, then the run's section (src/views/workbench/runs.js runBody).
  const at = out.indexOf('<div class="wb-rn-body"');
  const end = at < 0 ? -1 : out.indexOf('</div>\n  </section>', at);
  if (at < 0 || end < 0) throw new Error('the run page has no tab panel where runBody draws it');
  return `${out.slice(0, at)}<div class="wb-rn-body" role="tabpanel" aria-label="Compare">${body}</div>\n  </section>${out.slice(end + '</div>\n  </section>'.length)}`;
}
const STYLE = `<style data-design="new">.wb-dl-differs td{background:rgba(226,181,62,.07)}.wb-oc-cards small{color:var(--muted-2,#8a8f9c);font-size:11px}.wb-dl-c1 small{color:#4ec9a0}</style></head>`;
const finish = (/** @type {string} */ html) => html.replace('</head>', STYLE);

const runAt = (/** @type {string} */ id, tab = '') => (tab ? paths.withQuery(paths.networkRun(id), { tab }) : paths.networkRun(id));
const journey = {
  [paths.networkRuns()]: 'runs.html',
  [runAt(SOURCE)]: 'run.html',
  [runAt(SOURCE, 'orchestration')]: 'orchestration.html',
  [paths.withQuery(paths.networkRun(SOURCE), { tab: 'orchestration', derive: 'root' })]: 'derive.html',
  [runAt(V14)]: 'compare.html',
  [runAt(V14, 'orchestration')]: 'second.html',
  [paths.withQuery(paths.networkRun(V14), { tab: 'orchestration', derive: 'root' })]: 'second-derive.html',
};
fs.mkdirSync(OUT, { recursive: true });
const write = (/** @type {string} */ name, /** @type {string} */ html) => { fs.writeFileSync(path.join(OUT, name), finish(walk(html, journey))); console.log('wrote', name); };
const insideOf = (/** @type {string} */ id) => new Set(runCalls(events[id]).calls.map((/** @type {any} */ c) => c.capabilityId)).size;

write('runs.html', await render('workbench-network-runs', paths.networkRuns(), runsList([sourceRow, v11Row])));
write('run.html', await render('workbench-network-run', runAt(SOURCE), runPage(SOURCE, 'request-capability-from-objective-v3', sourceOrigin, 'summary')));
write('orchestration.html', await render('workbench-network-run', runAt(SOURCE, 'orchestration'), runPage(SOURCE, 'request-capability-from-objective-v3', sourceOrigin, 'orchestration')));
write('derive.html', wired(await render('workbench-network-run', runAt(SOURCE, 'orchestration'), runPage(SOURCE, 'request-capability-from-objective-v3', sourceOrigin, 'orchestration', { derive: 'root' })), 'request-capability-from-objective-v3', insideOf(SOURCE), OBJECTIVE));
write('runs-new.html', await render('workbench-network-runs', paths.networkRuns(), runsList([v14Row, sourceRow, v11Row])));
write('compare.html', compared(await render('workbench-network-run', runAt(V14), runPage(V14, 'generate-executive-financial-report-v14', v14Origin, 'summary')), V14));
write('second.html', await render('workbench-network-run', runAt(V14, 'orchestration'), runPage(V14, 'generate-executive-financial-report-v14', v14Origin, 'orchestration')));
write('second-derive.html', wired(await render('workbench-network-run', runAt(V14, 'orchestration'), runPage(V14, 'generate-executive-financial-report-v14', v14Origin, 'orchestration', { derive: 'root' })), 'generate-executive-financial-report-v14', insideOf(V14), OBJECTIVE));

/* ------------------------------------------------------------------ Run it: the proposed run, approved in its conversation */
// What Run it proposes (this design's compose-run): one declared invocation turn of the declared capability, the source
// run's objective as its input, approved on the app's own card. v16 is not declared yet: its revisions and digests are
// samples, labelled on the review page.
const sha = (/** @type {string} */ s) => `sha256:${Buffer.from(s).toString('hex').padEnd(64, '0').slice(0, 64)}`;
const schemaText = JSON.stringify({ type: 'object', required: ['objective', 'principalId'], properties: { objective: { type: 'string' }, principalId: { type: 'string' }, conversationId: { type: 'string' }, contractId: { type: 'string' }, payload: { type: 'object' } } }, null, 2);
const proposed = {
  turnId: tid(), objective: OBJECTIVE, phase: 'ready', createdAt: '2026-11-17T23:40:00.000Z',
  invocation: {
    body: { object: 'capability', operation: 'observe', subject: 'generate-executive-financial-report-v16', namespace: 'sidefx:capabilities', input: { objective: OBJECTIVE, principalId: '565de6d4-ebcd-408b-9359-04d21dc62183' } },
    bodyDigest: sha('v16 body sample'), preparedAt: '2026-11-17T23:40:00.000Z',
    declaration: { capabilityRevision: '5274001', contractRevision: '9100', contractDigest: sha('contract sample'), schemaText, catalogDigest: sha('catalog sample'), detailsDigest: sha('details sample'), scenarioDigest: sha('scenario sample'), contractId: 'objective-pursuit-request.v1' },
  },
};
const conversation = { id: cid(), title: 'Run generate-executive-financial-report-v16', projectId: null, pinned: false, archived: false, createdAt: '2026-11-17T23:40:00.000Z', updatedAt: '2026-11-17T23:40:00.000Z', turns: [{ ...proposed, latest: true }] };
const chat = { token: 'design', nav, network, run: { canRun: true }, composer: { maxChars: workbenchPolicy.limits.objectiveMaxChars }, conversation, pollSeconds: workbenchPolicy.pollSeconds, polling: false, confirmDelete: false };
let approve = await render('workbench-conversation', paths.conversation(conversation.id), chat);
// Approving admits the run; the journey continues where the new run is listed.
// Only the button that says Approve: the match never crosses a button's end, so no other button is taken with it.
const approveButton = /<button([^>]*)type="submit"([^>]*)>((?:(?!<\/button>)[\s\S])*?Approve(?:(?!<\/button>)[\s\S])*?)<\/button>/;
if (!approveButton.test(approve)) throw new Error('the approval card has no Approve button');
approve = approve.replace(approveButton, '<a$1href="runs-new.html"$2 data-design="journey">$3</a>');
write('approve.html', approve);
