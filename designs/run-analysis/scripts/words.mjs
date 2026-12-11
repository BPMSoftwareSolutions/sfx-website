// @ts-check
/**
 * Every word the pages read, and the ones data/surface.json lacks. Renders a sweep of states (every document kind, every view of each, every
 * selection the inspector draws, the palette, the toasts, the narrow layout) with the words behind a recorder, and lists each path read that
 * the file doesn't hold. scripts/check.mjs holds the same, on every scene's every beat.
 *
 *   node designs/run-analysis/scripts/words.mjs           the missing paths, one per line
 *   node designs/run-analysis/scripts/words.mjs --all     every path read
 */
import { bundle } from './bundle.mjs';

/** The sweep: each a label and the commands that reach it from the start. */
export const SWEEP = [
  ['explorer', []],
  ['agent', [{ repair: { open: true } }]],
  ['agent:estate', [{ repair: { estate: true } }]],
  ...['requests', 'attempts', 'calls', 'events', 'sessions', 'claims'].map((g) => [`grain:${g}`, [{ grain: g }]]),
  ['explorer:group', [{ group: 'capability' }, { focus: 'f2a7c915-3e8b-4d06-b1c4-7a9e2d5f0c63' }]],
  ['explorer:time', [{ time: { rolling: 'day' } }, { where: { add: { field: 'state', op: 'is', value: ['failed'] } } }, { freeze: true }]],
  ['explorer:pick', [{ pick: { side: 'from' } }, { pickDay: '2026-12-01' }, { form: { 'to-h:t1': '9' } }]],
  ['explorer:pick-months', [{ pick: { side: 'to' } }, { pickView: 'months' }]],
  ['explorer:pick-empty', [{ form: { 'from:t1': '2026-12-02 00:00:00', 'to:t1': '2026-12-01 00:00:00' } }, { pick: { side: 'from' } }]],
  ['explorer:pick-repeated', [{ zone: 'local' }, { form: { 'from:t1': '2026-11-01 01:30:00' } }, { pick: { side: 'from' } }]],
  ['explorer:suggest', [{ form: { 'search:t1': 'ask' } }, { sugMove: 2 }]],
  ['explorer:suggest-none', [{ form: { 'search:t1': 'zzz' } }]],
  ['explorer:suggest-more', [{ form: { 'search:t1': 'e' } }]],
  ['explorer:suggest-chip', [{ form: { 'search:t1': 'read' } }, { sugPick: { op: 'starts', value: 'read' } }]],
  ['explorer:export', [{ export: true }]],
  ['explorer:copy', [{ copy: 'x' }]],
  ['explorer:catalog', [{ refreshCatalog: true }]],
  ['palette', [{ palette: true }]],
  ['menu', [{ menu: 'new', menuKeep: true }]],
  ['narrow', [{ narrow: true }, { pane: 'inspector' }]],
  ...['circuit', 'waterfall', 'calls', 'events', 'documents', 'raw'].map((v) => [`run:${v}`, [{ open: { kind: 'run', run: 'f2a7c915-3e8b-4d06-b1c4-7a9e2d5f0c63', view: v } }]]),
  ...['circuit', 'documents', 'raw'].map((v) => [`run104:${v}`, [{ open: { kind: 'run', run: 'd58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14', view: v } }]]),
  ['run:milestone', [{ open: { kind: 'run', run: 'd58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14' } }, { select: { kind: 'milestone', run: 'd58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14', id: 'requested' } }]],
  ['run:live', [{ open: { kind: 'run', run: 'f2a7c915-3e8b-4d06-b1c4-7a9e2d5f0c63' } }, { follow: { connected: false, lostAt: 0, lostCursor: 3 } }, { follow: { freeze: true } }]],
  ['run:cursor', [{ open: { kind: 'run', run: 'f2a7c915-3e8b-4d06-b1c4-7a9e2d5f0c63' } }, { cursor: 5 }, { lens: 'text' }]],
  ['sql:blank', [{ open: { kind: 'sql' } }]],
  ['sql:exec', [{ open: { kind: 'sql', text: 'SELECT TOP (5) run_id, capability_id FROM evidence.run;\nSELECT COUNT(*) FROM evidence.run_trace_chunk;' } }, { exec: 'auto' }]],
  ['sql:messages', [{ open: { kind: 'sql', text: 'PRINT \'x\'; SELECT 1/0;' } }, { exec: 'auto' }, { resultsView: 'messages' }]],
  ['sql:plan', [{ open: { kind: 'sql', text: 'SELECT r.run_id FROM evidence.run AS r JOIN evidence.run_completion AS c ON c.run_id = r.run_id;' } }, { exec: 'auto', plan: 'estimated' }]],
  ['sql:sessions', [{ open: { kind: 'sql' } }, { resultsView: 'sessions' }]],
  ['sql:locks', [{ open: { kind: 'sql', text: 'BEGIN TRAN; UPDATE evidence.run SET writer_id = writer_id WHERE 1 = 0;' } }, { exec: 'auto' }, { resultsView: 'locks' }]],
  ['sql:history', [{ open: { kind: 'sql', text: 'SELECT 1;' } }, { exec: 'auto' }, { resultsView: 'history' }]],
  ['sql:agent', [{ open: { kind: 'sql' } }, { agentPane: true }]],
  ['sql:agent-unknown', [{ open: { kind: 'sql' } }, { agentPane: true }, { form: { 'agent:t2': 'Which runs failed yesterday?' } }, { agentAsk: true }]],
  ['sql:agent-working', [{ open: { kind: 'sql' } }, { agentPane: true }, { agentPick: 'compose-statements-readers' }, { agentAsk: true }, { wait: 3 }]],
  ['sql:agent-checking', [{ open: { kind: 'sql' } }, { agentPane: true }, { agentPick: 'compose-statements-readers' }, { agentAsk: true }, { wait: 6.5 }]],
  ['sql:agent-compose', [{ open: { kind: 'sql' } }, { agentPane: true }, { agentPick: 'compose-statements-readers' }, { agentAsk: true }, { wait: 30 }, { agentUse: true }]],
  ['sql:agent-repair', [{ open: { kind: 'sql', text: 'SELECT TOP (100) [audit_id], [principal_id], [run_id], [read_at]\nFROM [evidence].[access_audit]\nJOIN identity.principal AS p ON p.principal_id = access_audit.principal_id\nJOIN evidence.run AS r ON r.run_id = access_audit.run_id;' } }, { exec: 'auto' }, { resultsView: 'messages' }, { agentRepair: true }, { wait: 30 }]],
  ['sql:agent-repair-unknown', [{ open: { kind: 'sql', text: 'SELECT nope FROM evidence.run;' } }, { exec: 'auto' }, { resultsView: 'messages' }, { agentRepair: true }]],
  ['sql:diagram', [{ open: { kind: 'sql', text: 'SELECT r.run_id FROM evidence.run AS r LEFT JOIN evidence.run_completion AS c ON c.run_id = r.run_id;' } }, { set: { editor: 'diagram' } }]],
  ['sql:cell', [{ open: { kind: 'sql', text: 'SELECT TOP (3) run_id, capability_id FROM evidence.run;' } }, { exec: 'auto' }, { select: { kind: 'cell', tab: 't2', run: 0, set: 0, row: 0, col: 0 } }]],
  ['sql:spid', [{ open: { kind: 'sql' } }, { select: { kind: 'session', spid: 52 } }]],
  ['claim:blank', [{ open: { kind: 'claim' } }]],
  ['claim:picked', [{ open: { kind: 'claim' } }, { set: { claim: 'c0a1e5d2-7b3f-4e68-9a14-2c5d8f0b6e73' } }]],
  ['claim:blocking', [{ open: { kind: 'claim' } }, { set: { claim: 'c0a1e5d2-7b3f-4e68-9a14-2c5d8f0b6e73', view: 'blocking' } }]],
  ['claim:across', [{ open: { kind: 'claim' } }, { set: { view: 'across' } }]],
  ['compare', [{ open: { kind: 'compare', runs: ['c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93', 'd58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14'] } }]],
  ['analyze', [{ open: { kind: 'analyze' } }, { set: { brush: [0, 3] } }]],
  ['newrun:blank', [{ open: { kind: 'newrun' } }]],
  ['newrun:fork', [{ open: { kind: 'newrun', source: 'c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93' } }, { submit: true }, { control: { cmd: 'pause' } }]],
  ['newrun:lose', [{ open: { kind: 'newrun', source: 'c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93' } }, { lose: true }, { submit: true }, { recover: true }]],
  ['newrun:replay', [{ open: { kind: 'newrun', source: 'c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93' } }, { mode: 'replay' }, { replay: true }]],
  ['newrun:experiment', [{ open: { kind: 'newrun', source: 'c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93' } }, { experiment: { preview: true } }]],
  ['newrun:find', [{ open: { kind: 'newrun' } }, { form: { 'nr:find:t2': 'dividend' } }]],
  ['session', [{ open: { kind: 'session', session: 'assess-dividend-safety' } }, { set: { round: 2 }, select: { kind: 'round', index: 2 } }]],
  ['object:table', [{ open: { kind: 'object', object: 'evidence.run' }, select: { kind: 'object', object: 'evidence.run' } }]],
  ['object:keys', [{ open: { kind: 'object', object: 'evidence.run' } }, { set: { view: 'keys' } }]],
  ['object:proc', [{ open: { kind: 'object', object: 'conversation.manage' } }, { set: { view: 'definition' } }]],
  ['object:proposed', [{ open: { kind: 'object', object: 'evidence.find_request' } }, { set: { view: 'definition' } }]],
  ['run:part', [{ open: { kind: 'run', run: 'd58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14' } }, { sel: 'operation:scrape-balance-sheet' }, { lens: 'text' }, { lens: 'bytes' }, { lens: 'diff' }]],
  ['run:part-tree', [{ open: { kind: 'run', run: 'a3f10c62-5d1e-4b8a-9c37-1e0d4f6a2b81' } }, { sel: 'operation:prepare' }]],
  ...['session', 'run', 'exec', 'call'].map((z) => [`run:wf:${z}`, [{ open: { kind: 'run', run: 'f2a7c915-3e8b-4d06-b1c4-7a9e2d5f0c63', view: 'waterfall' } }, { zoom: z }]]),
  ['run:gaps', [{ open: { kind: 'run', run: 'a3f10c62-5d1e-4b8a-9c37-1e0d4f6a2b81', view: 'events' } }, { cursor: 'next-unknown' }, { overlay: true }]],
  ['run:chunk', [{ open: { kind: 'run', run: 'a3f10c62-5d1e-4b8a-9c37-1e0d4f6a2b81', view: 'documents' } }, { select: { kind: 'chunk', run: 'a3f10c62-5d1e-4b8a-9c37-1e0d4f6a2b81', first: 1 } }]],
  ['run:event', [{ open: { kind: 'run', run: 'a3f10c62-5d1e-4b8a-9c37-1e0d4f6a2b81', view: 'events' } }, { select: { kind: 'event', run: 'a3f10c62-5d1e-4b8a-9c37-1e0d4f6a2b81', cursor: 2 } }]],
  ['run:event-unread', [{ open: { kind: 'run', run: 'a3f10c62-5d1e-4b8a-9c37-1e0d4f6a2b81', view: 'events' } }, { select: { kind: 'event', run: 'a3f10c62-5d1e-4b8a-9c37-1e0d4f6a2b81', cursor: 7 } }]],
  ['run:reconnect', [{ open: { kind: 'run', run: 'f2a7c915-3e8b-4d06-b1c4-7a9e2d5f0c63' } }, { follow: { connected: false, lostAt: 0, lostCursor: 3 } }, { wait: 20 }, { follow: { connected: true, resumedFrom: 3, dupes: 0, lostAt: null } }]],
  ['run:play', [{ open: { kind: 'run', run: 'd58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14' } }, { cursor: 'start' }, { play: true }, { cursor: 'first-refusal' }]],
  ['explorer:focus-row', [{ focus: 'd58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14' }]],
  ['explorer:typed', [{ form: { 'from:t1': '2026-11-01 01:30', 'to:t1': '2026-11-08 02:30' } }, { time: { typed: true } }, { time: { hours: [9, 17] } }, { time: { weekdays: [1, 2, 3, 4, 5] } }]],
  ['explorer:search', [{ search: 'd58e2b30 a3f10c62' }, { check: 'd58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14' }, { check: 'a3f10c62-5d1e-4b8a-9c37-1e0d4f6a2b81' }, { sort: { field: 'capability' } }, { more: true }]],
  ['explorer:mine', [{ scope: 'mine' }, { charts: false }, { saveCohort: true }]],
  ['claim:prop', [{ open: { kind: 'claim' } }, { set: { claim: 'c0a1e5d2-7b3f-4e68-9a14-2c5d8f0b6e73' } }, { set: { prop: 0, line: 'lease' } }, { finding: { prop: 0 } }, { entry: 'correction' }]],
  ['claim:r101', [{ open: { kind: 'claim' } }, { form: { 'claim:t2': 'Run a3f10c62 was blocked by a lock and timed out.' } }, { record: true }, { set: { prop: 0, line: 'sql' } }]],
  ['claim:chain', [{ open: { kind: 'claim' } }, { set: { claim: 'c0a1e5d2-7b3f-4e68-9a14-2c5d8f0b6e73', view: 'blocking', chain: { kind: 'lease', run: 'd58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14' } } }]],
  ['claim:across-by', [{ open: { kind: 'claim' } }, { set: { view: 'across', by: 'harness' } }]],
  ['compare:diff', [{ open: { kind: 'compare', runs: ['c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93', 'd58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14', 'a3f10c62-5d1e-4b8a-9c37-1e0d4f6a2b81'] } }, { set: { diff: 'read-yahoo-financial-statements#prepare@1', align: 'identity' } }]],
  ['compare:diff-closed', [{ open: { kind: 'compare', runs: ['c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93', 'd58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14'] } }, { layout: { right: 'toggle' } }, { set: { diff: 'read-yahoo-financial-statements#prepare@1' } }]],
  ['analyze:revision', [{ open: { kind: 'analyze', q: { grain: 'runs', scope: 'all', search: '', time: null, where: [{ field: 'capability', op: 'like', value: 'generate-executive-financial-report-v%' }], sort: [], page: { size: 50, pages: 1 }, membership: 'live', frozenAt: null, group: null } } }, { set: { brush: [20, 39], dim: 'version' } }]],
  ['newrun:bind', [{ open: { kind: 'newrun', source: 'c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93', within: { runs: ['c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93'], baseline: 'c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93' } } }, { bind: { op: 'prepare', model: 'gpt-5-mini' } }, { submit: true }, { wait: 30 }]],
  ['package:open', [{ open: { kind: 'run', run: 'f2a7c915-3e8b-4d06-b1c4-7a9e2d5f0c63' } }, { open: { kind: 'sql', text: 'SELECT TOP (3) run_id FROM evidence.run ORDER BY admitted_at DESC;' } }, { exec: 'auto' }, { saveInvestigation: true }, { package: true }, { wait: 600 }, { reopen: { package: 1 } }, { verify: true }, { reproduce: true }, { rerun: 0 }, { set: { row: 0 } }]],
  ['package:closed', [{ package: true }, { reopen: { package: 1 } }, { layout: { right: 'toggle' } }, { set: { row: 0 } }]],
  ['analyze:hour', [{ open: { kind: 'analyze' } }, { set: { bucket: 'hour', metric: 'failed', dim: 'model', table: true } }]],
  ['newrun:refused', [{ open: { kind: 'newrun', cap: 'read-yahoo-financial-statements' } }, { submit: true }]],
  ['newrun:cancel', [{ open: { kind: 'newrun', source: 'c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93' } }, { submit: true }, { control: { cmd: 'cancel' } }, { control: { cmd: 'checkpoint', cursor: 4 } }]],
  ['newrun:dedupe', [{ open: { kind: 'newrun', source: 'c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93' } }, { lose: true }, { submit: true }, { submit: true }]],
  ['newrun:exp-run', [{ open: { kind: 'newrun', source: 'c41d8a27-93be-4f10-b5c6-2d7e8f0a1b93' } }, { form: { 'nr:cases:t2': 'MCD, KO', 'nr:vary:t2': 'deepseek-flash, gpt-5-mini' } }, { experiment: { preview: true } }, { experiment: { run: true } }]],
  ['newrun:guided', [{ open: { kind: 'newrun', cap: 'read-yahoo-financial-statements' } }, { form: { 'nrf:t2:ticker': 'KO' } }, { mode: 'pinned' }, { set: { importing: true, binding: true } }]],
  ['sql:block', [{ open: { kind: 'sql', text: 'BEGIN TRAN; UPDATE evidence.run SET writer_id = N\'x\' WHERE run_id = \'d58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14\';' } }, { exec: 'auto' }, { open: { kind: 'sql', text: 'UPDATE evidence.run SET writer_id = N\'y\' WHERE run_id = \'d58e2b30-6c71-4a2f-9d84-3b0c5e7f9a14\';' } }, { exec: 'auto' }, { resultsView: 'sessions' }]],
  ['sql:join-kind', [{ open: { kind: 'sql', text: 'SELECT r.run_id FROM evidence.run AS r LEFT JOIN evidence.run_completion AS c ON c.run_id = r.run_id;' } }, { set: { editor: 'diagram' } }, { joinKind: { i: 0, kind: 'inner' } }, { addJoin: { table: 'evidence.run_trace_chunk', alias: 'k', on: 'k.run_id = r.run_id', kind: 'left' } }]],
  ['sql:select', [{ open: { kind: 'sql', text: 'SELECT 1;\nSELECT 2;' } }, { selectText: 'SELECT 2;' }, { exec: 'selection' }, { pin: { set: 0 } }]],
  ['sql:snippet', [{ open: { kind: 'sql' } }, { snippet: 'temp' }, { exec: 'auto' }, { snippet: 'begin' }, { format: true }]],
  ['tree:search', [{ form: { 'tree:q': 'lease' } }, { treeToggle: 'sessions' }]],
  ['object:indexes', [{ open: { kind: 'object', object: 'evidence.run' } }, { set: { view: 'indexes' } }]],
  ['object:dependents', [{ open: { kind: 'object', object: 'identity.principal' } }, { set: { view: 'dependents' } }]],
  ['object:fn', [{ open: { kind: 'object', object: 'conversation.manage' } }, { set: { view: 'references' } }]],
  ['session:none', [{ open: { kind: 'session', session: 'assess-dividend-safety' } }, { set: { station: 0, round: 0 } }]],
  ['zone', [{ zone: 'local' }, { showUtc: true }, { max: 'main' }]],
  ['reopen', [{ saveInvestigation: true }, { reopen: { version: 1 } }]],
  ['detach', [{ detach: 't1' }]],
  ['save', [{ saveInvestigation: true }]],
  ['package', [{ package: true }]],
];

/** The words behind a recorder: every path read is kept, a missing one answers as a word that names itself. @param {any} words @param {Set<string>} read @param {Set<string>} missing */
export function recorder(words, read, missing) {
  /** @param {string} path */
  const gone = (path) => {
    missing.add(path);
    const f = () => gone(`${path}()`);
    return new Proxy(f, { get: (_, k) => (k === Symbol.toPrimitive || k === 'toString' || k === 'valueOf' ? () => `‹${path}›` : k === Symbol.iterator ? [][Symbol.iterator].bind([]) : typeof k === 'symbol' ? undefined : gone(`${path}.${String(k)}`)), apply: () => gone(`${path}()`) });
  };
  /** @param {any} o @param {string} path */
  const wrap = (o, path) => new Proxy(o, {
    get(t, k) {
      if (typeof k === 'symbol' || k === 'toJSON') return t[k];
      const p = path ? `${path}.${k}` : k;
      if (Array.isArray(t) && (k === 'length' || typeof t[k] === 'function')) return t[k];
      if (!(k in t)) return typeof Object.prototype[/** @type {keyof Object} */ (k)] === 'function' ? t[k] : gone(p);
      const v = t[k];
      if (v && typeof v === 'object') return wrap(v, p);
      if (typeof v !== 'function') read.add(p);
      return v;
    },
  });
  return wrap(words, '');
}

/** Run the sweep: the paths read and the ones missing, and any state that threw. @param {any} D */
export async function sweep(D) {
  const read = new Set(), missing = new Set();
  const words = D.surface ?? {};
  D.surface = recorder(words, read, missing);
  // word() reads through D.surface too; a missing path there answers ‹path›, which it reports itself.
  const { initial, step, view } = await import('../js/app.js');
  const errors = [];
  for (const [label, cmds] of SWEEP) {
    try {
      let S = initial(D);
      for (const c of /** @type {any[]} */ (cmds)) S = step(S, c, D);
      const html = view(S, D);
      for (const m of html.matchAll(/‹([^›]+)›/g)) missing.add(m[1]);
    } catch (e) { errors.push(`${label}: ${/** @type {any} */ (e).stack?.split('\n').slice(0, 3).join(' | ')}`); }
  }
  D.surface = words;
  return { read: [...read].sort(), missing: [...missing].filter((p) => !/\(\)|\.(map|join|filter|find|slice|replace|split|length|includes)$/.test(p) && !/^words.(null|undefined|[A-Z_]+)$/.test(p)).sort(), errors };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('words.mjs')) {
  const D = bundle();
  const r = await sweep(D);
  for (const e of r.errors) console.error(`ERROR ${e}`);
  for (const p of process.argv.includes('--all') ? r.read : r.missing) console.log(p);
}
