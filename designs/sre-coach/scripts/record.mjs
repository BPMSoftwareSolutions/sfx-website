// @ts-check
/**
 * One live turn of a coach session (designs/sre-coach), and the loop that makes it. The answer station asks the model under the wire schema, reads its
 * JSON, holds it to the contract and the state (rules.mjs), and sends what was found back into the same conversation as a new run until the answer holds;
 * when it holds and carries a proposal, the evaluator runs it at the turn's scenario, and the explain station does the same for the explanation. The
 * turn is appended to data/sessions/<id>.json: the question, the answer and the explanation the harness held, the result, and every run by id and
 * digest (the model's raw output stays in the estate, by run id).
 *
 *   node designs/sre-coach/scripts/record.mjs <session-id> --ask "<words>" [--baseline "<query>"] [--goal health:90] [--metric <name>] [--keep]
 *        [--title "<words>"] [--offline <answer.json> <explanation.json> [--write]]
 *
 *   A new session needs --baseline (a query such as stores=1500&batches=3&peak=35&reads=84&range=h6&choose-retries=no-retry). A later turn runs at the
 *   last kept experiment's query, else the baseline. --keep makes this turn's experiment the working scenario. A live turn is written to the session;
 *   --offline runs the same loop against files (each a reply, or a list of replies sent in turn, the last repeating) with no estate, and writes nothing
 *   unless --write. An offline session says so (provenance offline).
 *
 *   node designs/sre-coach/scripts/record.mjs <session-id> --reexplain <turn>
 *       the turn's explain station run again, live: its result evaluated afresh from its scenario and proposal (with what the evaluator now records, such
 *       as what each change did alone), its earlier explain runs kept on the record as superseded, the explanation replaced when the new one holds.
 *
 *   import { runTurn, reexplainTurn } from './record.mjs';
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESIGN, coach, say, evaluate, recordsOf } from './evaluate.mjs';
import { contextOf } from './context.mjs';
import { answerFindings, explanationFindings, wireSchema, contracts, contractFindings, verdictOf } from './rules.mjs';
import { askModel, estateHost } from './estate.mjs';

/** The canonical JSON of a value: members in order of their names. @param {any} v @returns {string} */
export const canonical = (v) => (Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}` : JSON.stringify(v));
/** @param {string} s */
export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

/** What a model wrote, read as one JSON object (a fence around it is taken off). @param {string} text @returns {{ value?: any, findings: string[] }} */
export function readObject(text) {
  const t = text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1').trim();
  try {
    const v = JSON.parse(t);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return { findings: [say('notObject')] };
    return { value: v, findings: [] };
  } catch (e) { return { findings: [say('notJson', { why: /** @type {Error} */ (e).message })] }; }
}

/** @typedef {import('./estate.mjs').Asked} Asked */
/** @typedef {(o: { request: any, wait: number, station: string }) => Promise<Asked>} Ask */

/** A reply the offline files give, in the shape of a run's answer. @param {string} text @param {number} n @returns {Asked} */
const offlineRun = (text, n) => ({ run: `offline-${n}`, text, provider: 'offline', model: 'offline', usage: { inputTokens: 0, outputTokens: 0 }, seconds: 0, disposition: 'MODEL_RESPONSE_OBTAINED', state: 'output' });

/**
 * An ask that answers from files, one per station: a file holding a list gives its replies in turn (the last repeating), any other file is the one reply.
 * @param {Record<string, string>} files station -> path @returns {Ask}
 */
export function offlineAsk(files) {
  /** @type {Record<string, { replies: string[], used: number }>} */
  const by = {};
  let n = 0;
  return async ({ station }) => {
    const f = files[station];
    if (!by[station]) {
      const doc = JSON.parse(fs.readFileSync(f, 'utf8'));
      by[station] = { replies: (Array.isArray(doc) ? doc : [doc]).map((r) => (typeof r === 'string' ? r : JSON.stringify(r))), used: 0 };
    }
    const b = by[station];
    const text = b.replies[Math.min(b.used, b.replies.length - 1)];
    b.used += 1; n += 1;
    return offlineRun(text, n);
  };
}

/**
 * One station: the model asked, its answer read and held, and what was found sent back as a new run, until it holds or the loop stops.
 * @param {{ name: string, user: string, schema: any, hold: (value: any) => string[], ask: Ask, print?: (line: string) => void }} o
 * @returns {Promise<{ value?: any, calls: any[], stopped?: { station: string, why: string, findings?: string[] } }>}
 */
export async function runStation({ name, user, schema, hold, ask, print = () => {} }) {
  const c = coach(), m = c.model, st = c.stations[name];
  /** @type {{ role: string, content: string }[]} */
  const messages = [{ role: 'system', content: st.system.join('\n') }, { role: 'user', content: user }];
  /** @type {any[]} */
  const calls = [];
  /** @type {Map<string, number>} */
  const seen = new Map();
  let none = 0, last = '';
  for (;;) {
    if (Buffer.byteLength(JSON.stringify(messages)) > m.windowBytes) return { calls, stopped: { station: name, why: 'window' } };
    const request = { requestId: `${m.idPrefix}:${crypto.randomUUID()}`, modelRequest: { interaction: { messages }, responsePolicy: { format: 'json', maximumOutputTokens: st.maximumOutputTokens, schema } } };
    // The ask is told which station it answers beside the request, never inside it (the offline files are one per station).
    const got = await ask({ request, station: name, wait: m.wait }).catch((/** @type {Error} */ e) => ({ ...offlineRun('', 0), state: /** @type {const} */ ('failed'), run: '', provider: '', model: '', disposition: e.message }));
    const { requestId: _id, ...sent } = request;
    /** @type {string[]} */
    let findings = [];
    /** @type {any} */
    let value;
    if (got.state === 'output') {
      const read = readObject(got.text);
      value = read.value;
      findings = value ? hold(value) : read.findings;
    } else findings = [say('noAnswer', { state: got.state })];
    const call = {
      station: name, run: got.run || 'none', provider: got.provider || 'none', model: got.model || 'none', seconds: got.seconds, tokens: { in: got.usage.inputTokens, out: got.usage.outputTokens },
      requestDigest: sha(canonical(sent)), outputDigest: sha(got.state === 'output' ? canonical(value ?? got.text) : ''), findings,
    };
    calls.push(call);
    print(say('runRow', { station: name, run: call.run, model: call.model, seconds: call.seconds, tin: call.tokens.in, tout: call.tokens.out, findings: findings.length ? say('findingsCount', { count: findings.length }) : say('findingsHold') }));
    for (const f of findings) print(`  - ${f}`);
    if (got.state === 'output' && !findings.length) return { value, calls };
    if (got.state === 'unavailable') return { calls, stopped: { station: name, why: 'unavailable', findings } };
    if (got.state !== 'output') { none += 1; if (none >= m.noAnswerAttempts) return { calls, stopped: { station: name, why: 'no-answer', findings } }; continue; }
    const key = findings.join('\n');
    seen.set(key, (seen.get(key) ?? 0) + 1);
    if ((seen.get(key) ?? 0) >= m.repeatedFindings || got.text === last) return { calls, stopped: { station: name, why: 'stalled', findings } };
    last = got.text;
    messages.push({ role: 'assistant', content: got.text }, { role: 'user', content: `${st.mend}\n${findings.map((f) => `- ${f}`).join('\n')}` });
  }
}

/** The earlier turns the model is told of. @param {any} session @returns {any[]} */
export function historyOf(session) {
  return session.turns.filter((/** @type {any} */ t) => t.result?.accepted).map((/** @type {any} */ t) => ({
    changes: t.result.changes.map((/** @type {any} */ x) => ({ lever: x.lever, from: x.from, to: x.to })),
    goalBefore: t.result.goal.before, goalAfter: t.result.goal.after, verdict: t.explanation?.verdict ?? verdictOf(t.result).verdict,
  }));
}

/** The query a turn runs at: the last kept experiment's, else the baseline. @param {any} session */
export const scenarioOf = (session) => [...session.turns].reverse().find((/** @type {any} */ t) => t.keep && t.result?.accepted)?.result.experiment ?? session.baseline;

/**
 * One turn of a session: the answer station, the evaluator, the explain station. Returns the turn, not yet appended.
 * @param {{ session: any, ask: string, metric?: string, keep?: boolean, goal?: { name: string, target?: number }, askModel: Ask, print?: (line: string) => void }} o
 */
export async function runTurn({ session, ask: question, metric, keep = false, goal, askModel: ask, print = () => {} }) {
  const scenario = scenarioOf(session);
  const g = goal ?? session.goal;
  const state = contextOf({ scenario, goal: g, history: historyOf(session), question, metric });
  const answered = await runStation({ name: 'answer', user: JSON.stringify(state), schema: wireSchema('answer'), hold: (a) => answerFindings(a, state), ask, print });
  /** @type {any} */
  const turn = { n: session.turns.length + 1, ask: question, scenario, ...(metric ? { metric } : {}), keep: false, calls: answered.calls };
  if (answered.stopped) { turn.stopped = answered.stopped; return turn; }
  turn.answer = answered.value;
  const proposal = answered.value.proposal;
  if (!proposal) return turn;
  const result = evaluate({ scenario, proposal, goal: g });
  turn.result = result;
  if (!result.accepted) return turn;
  turn.keep = keep;
  const after = recordsOf(result.experiment).facts;
  const formulas = Object.fromEntries(result.values.map((/** @type {any} */ v) => [v.name, after[v.name]?.formula]).filter(([, f]) => f));
  const explained = await runStation({ name: 'explain', user: JSON.stringify({ proposal, result, formulas }), schema: wireSchema('explanation'), hold: (x) => explanationFindings(x, result), ask, print });
  turn.calls.push(...explained.calls);
  if (explained.stopped) turn.stopped = explained.stopped; else turn.explanation = explained.value;
  return turn;
}

/**
 * A turn explained again: its result evaluated afresh from its own scenario and proposal (so it carries what the evaluator now records, such as what
 * each change did alone), and the explain station run again. The earlier explain calls stay on the turn's record, marked superseded (they are runs in
 * the person's run table); the explanation is replaced only when the new one holds.
 * @param {{ session: any, n: number, askModel: Ask, print?: (line: string) => void }} o
 */
export async function reexplainTurn({ session, n, askModel: ask, print = () => {} }) {
  const turn = session.turns[n - 1];
  const proposal = turn?.answer?.proposal;
  if (!proposal) throw new Error(say('noProposal', { n }));
  const result = evaluate({ scenario: turn.scenario, proposal, goal: session.goal });
  const after = recordsOf(result.experiment).facts;
  const formulas = Object.fromEntries(result.values.map((/** @type {any} */ v) => [v.name, after[v.name]?.formula]).filter(([, f]) => f));
  const explained = await runStation({ name: 'explain', user: JSON.stringify({ proposal, result, formulas }), schema: wireSchema('explanation'), hold: (x) => explanationFindings(x, result), ask, print });
  for (const call of turn.calls) if (call.station === 'explain') call.superseded = true;
  turn.calls.push(...explained.calls);
  turn.result = result;
  if (explained.stopped) turn.stopped = explained.stopped; else { delete turn.stopped; turn.explanation = explained.value; }
  return turn;
}

/** The word for each way a station stops. */
const STOPPED = /** @type {Record<string, string>} */ ({ stalled: 'stoppedStalled', unavailable: 'stoppedUnavailable', 'no-answer': 'stoppedNoAnswer', window: 'stoppedWindow' });

/** What the turn came to, in the coach's words. @param {any} t @returns {string[]} */
export function readOut(t) {
  /** @type {string[]} */
  const out = [];
  if (t.stopped) out.push(say('stoppedAt', { station: t.stopped.station, why: say(STOPPED[t.stopped.why]) }), ...(t.stopped.findings ?? []).map((/** @type {string} */ f) => `- ${f}`));
  if (t.answer) out.push(say('notice', { text: t.answer.notice.text }), say('try', { text: t.answer.try.text }), say('watch', { text: t.answer.watch.text }));
  if (t.answer?.proposal) out.push(say('proposed', { hypothesis: t.answer.proposal.hypothesis }));
  if (t.result?.accepted) out.push(say('evaluated', { goal: t.result.goal.name, before: t.result.goal.before, after: t.result.goal.after, target: t.result.goal.target }));
  if (t.explanation) out.push(say('explained', { verdict: t.explanation.verdict, lesson: t.explanation.lesson }), say('nextQuestion', { question: t.explanation.next.question }));
  return out;
}

// The command line.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (/** @type {string} */ n, /** @type {number} */ count = 1) => { const i = args.indexOf(n); return i < 0 ? undefined : args.slice(i + 1, i + 1 + count); };
  const taking = new Set(['--ask', '--baseline', '--goal', '--metric', '--title', '--offline', '--reexplain']);
  const id = args.find((a, i) => !a.startsWith('--') && !(taking.has(args[i - 1] ?? '') || (args[i - 2] === '--offline')));
  const question = flag('--ask')?.[0];
  const again = flag('--reexplain')?.[0];
  if (id && again) {
    // --reexplain <n>: the turn's explain station run again, live, its result evaluated afresh; the session is written only when it holds its contract.
    const file = path.join(DESIGN, 'data/sessions', `${id}.json`);
    const session = JSON.parse(fs.readFileSync(file, 'utf8'));
    const turn = await reexplainTurn({ session, n: Number(again), askModel: /** @type {Ask} */ (askModel), print: (l) => console.log(l) });
    console.log(readOut(turn).join('\n'));
    const { validators } = contracts();
    const bad = validators.session(session) ? [] : contractFindings(validators.session.errors, say('theSession'));
    if (bad.length) { console.error(bad.map((f) => `- ${f}`).join('\n')); process.exit(1); }
    fs.writeFileSync(file, `${JSON.stringify(session, null, 2)}\n`);
    console.log(say('written', { file: path.relative(process.cwd(), file) }));
    process.exit(turn.stopped ? 1 : 0);
  }
  if (!id || !question) { console.error(say('recordUsage')); process.exit(2); }
  const offline = flag('--offline', 2);
  const write = !offline || args.includes('--write');
  const file = path.join(DESIGN, 'data/sessions', `${id}.json`);
  const c = coach();
  /** @type {any} */
  let session;
  if (fs.existsSync(file)) session = JSON.parse(fs.readFileSync(file, 'utf8'));
  else {
    const baseline = flag('--baseline')?.[0];
    if (baseline === undefined) { console.error(say('needsBaseline', { id })); process.exit(2); }
    const [gName, gTarget] = (flag('--goal')?.[0] ?? Object.keys(c.goals)[0]).split(':');
    session = { $schema: '../../contracts/session.draft.schema.json', id, title: flag('--title')?.[0] ?? id, provenance: offline ? 'offline' : 'live', estate: offline ? 'offline' : await estateHost(), baseline, goal: { name: gName, target: gTarget ? Number(gTarget) : c.goals[gName].target }, turns: [] };
  }
  const goalFlag = flag('--goal')?.[0];
  const goal = goalFlag ? { name: goalFlag.split(':')[0], target: goalFlag.split(':')[1] ? Number(goalFlag.split(':')[1]) : undefined } : undefined;
  const ask = offline ? offlineAsk({ answer: offline[0], explain: offline[1] }) : askModel;
  const turn = await runTurn({ session, ask: question, metric: flag('--metric')?.[0], keep: args.includes('--keep'), goal, askModel: /** @type {Ask} */ (ask), print: (l) => console.log(l) });
  console.log(readOut(turn).join('\n'));
  session.turns.push(turn);
  const { validators } = contracts();
  const bad = validators.session(session) ? [] : contractFindings(validators.session.errors, say('theSession'));
  if (bad.length) { console.error(bad.map((f) => `- ${f}`).join('\n')); process.exit(1); }
  if (write) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, `${JSON.stringify(session, null, 2)}\n`); console.log(say('written', { file: path.relative(process.cwd(), file) })); }
  else console.log(say('notWritten'));
  process.exit(turn.stopped ? 1 : 0);
}
