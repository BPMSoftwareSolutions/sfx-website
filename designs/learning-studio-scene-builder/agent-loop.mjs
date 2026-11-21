// @ts-check
// The Scene Builder's agent loop: a model produces JSON, the harness validates it, the model fixes what the harness found, in one
// conversation, until the JSON holds; then the work moves on. The owner, 2026-11-21: "If a model produces JSON, it should be able to
// validate that it's JSON is valid. Agent loop solves that: produce JSON, validate it, fix it, validate and move on. We have the ability to
// build the harness."
//
//   import { agent, askModel } from './agent-loop.mjs';
//   const plan = agent({ name: 'plan', request, validate, ask: askModel(capability, namespace) });
//   const value = await plan.run();            // turn after turn until validate(value) finds nothing
//   const again = await plan.run(gaps);        // the same conversation: gaps found later (a review) are the next findings
//   plan.runs                                  // every turn: its run id, what the harness found in it
//   agent({ ..., seed })                      // a conversation that starts from an answer already made (a kept plan): run(findings) mends it
//
// request: a model-ask-request.v1 whose messages are the task (system, then the person's). validate(value) -> string[]: every way the JSON
// breaks its contract and its rules, each a sentence the model can act on; [] when it holds. ask(request) -> one model turn.
//
// What the harness does each turn: it reads the answer's text (also when the estate could not read it as JSON), parses it, and, when the
// text is no single JSON object, says where it stops being one, with the text around that place; an object closed early and then continued,
// the slip a long answer makes most, is mended by the harness itself and checked like any answer. Then validate. The conversation keeps every
// answer and every finding, so the model sees what it already fixed; past the window the conversation fits in, the earlier answers are
// dropped and their findings kept. Nothing caps the turns: the loop ends when the JSON holds, and stops only when a turn changes nothing (the
// same answer back, or the same findings three turns running).
import { observe } from './estate-cli.mjs';

/** The size, in characters, of the conversation the harness keeps whole; past it, the earlier answers go and their findings stay. */
const WINDOW = 160000;

/**
 * The answer as one JSON object, or where and why it is not one.
 * @param {string} text @returns {{value: any, mended?: string} | {error: string}}
 */
export function parseAnswer(text) {
  const t = String(text ?? '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const value = JSON.parse(t);
    return value && typeof value === 'object' && !Array.isArray(value) ? { value } : { error: 'The answer is JSON but not one object: answer with one JSON object.' };
  } catch (e) {
    const message = /** @type {Error} */ (e).message;
    const at = Number(/position (\d+)/.exec(message)?.[1] ?? -1);
    // An object closed early and then continued (",\"key\": ..." after the close): drop the early close and read it again.
    if (at > 0 && /^\s*,\s*"/.test(t.slice(at))) {
      const close = t.lastIndexOf('}', at - 1);
      if (close >= 0) {
        try {
          const value = JSON.parse(t.slice(0, close) + t.slice(close + 1));
          if (value && typeof value === 'object') return { value, mended: `closed the object early at character ${close}` };
        } catch { /* not that slip: say where it breaks */ }
      }
    }
    const where = at >= 0 ? ` At character ${at}: …${t.slice(Math.max(0, at - 120), at)} ⟦here⟧ ${t.slice(at, at + 80)}…` : '';
    return { error: `The answer is not one JSON object (${message}).${where} Answer again with the whole object, well formed.` };
  }
}

/**
 * One model turn through the estate's ask-model: its run, what it answered (the text, and the value when the estate read it as JSON) and
 * what it cost. A turn that gets no answer within the wait (seconds) says timedOut, and the agent asks again as a new run (the estate keeps
 * the one that hung). A turn the estate could not run at all throws.
 * @param {string} capability @param {string} namespace @param {{wait?: number}} [options]
 */
export const askModel = (capability, namespace, options = {}) => async (/** @type {any} */ request) => {
  const r = await observe(capability, namespace, request, { wait: options.wait });
  if (r.timedOut) return { timedOut: true, run: r.run, seconds: r.seconds };
  const o = r.outcome;
  const text = o?.normalizedResponse?.text ?? o?.response?.text;
  if (r.code !== 0 || !r.run || !o || (text == null && o?.normalizedResponse?.structuredValue == null)) {
    throw new Error(`${capability} gave no answer (exit ${r.code}${r.run ? `, run ${r.run}` : ''}${o?.disposition ? `, ${o.disposition}` : ''}).\n${r.err.slice(0, 1200)}`);
  }
  return { run: r.run, disposition: o.disposition, text: text ?? JSON.stringify(o.normalizedResponse.structuredValue), seconds: r.seconds, usage: o.usage, provider: `${o.resolvedProvider}/${o.resolvedModel}` };
};

/**
 * An agent that produces one JSON value and keeps its conversation, so later findings (a review's) continue it.
 * @param {{name: string, request: any, validate: (value: any) => string[], ask: (request: any) => Promise<any>, log?: (line: string) => void, seed?: string}} o
 */
export function agent({ name, request, validate, ask, log = console.log, seed }) {
  const task = request.modelRequest.interaction.messages;
  /** @type {{answer: string, findings: string[]}[]} */
  const turns = seed ? [{ answer: seed, findings: /** @type {string[]} */ ([]) }] : [];
  /** @type {any[]} */
  const runs = [];
  /** @type {any} */
  let held = null;
  /** The conversation: the task, then each answer and what the harness found in it; the earlier answers dropped past the window. */
  const conversation = () => {
    const whole = turns.flatMap((t) => [{ role: 'assistant', content: t.answer }, ...(t.findings.length ? [{ role: 'user', content: findingsText(t.findings) }] : [])]);
    if (JSON.stringify(whole).length <= WINDOW || turns.length < 2) return [...task, ...whole];
    const last = turns[turns.length - 1];
    const before = turns.slice(0, -1).flatMap((t) => t.findings);
    return [...task, { role: 'user', content: `Earlier answers were found to break these, and were mended:\n- ${[...new Set(before)].join('\n- ')}` }, { role: 'assistant', content: last.answer }, { role: 'user', content: findingsText(last.findings) }];
  };
  /** Turn after turn until the JSON holds. @param {string[]} [more] what was found after the last answer held (a review's gaps) */
  async function run(more) {
    if (more?.length) {
      if (!turns.length) throw new Error(`${name}: nothing to continue`);
      turns[turns.length - 1].findings = more;
    }
    for (let same = 0, idle = 0, k = 1; ; k++) {
      const turn = await ask({ ...request, requestId: `${request.requestId}:${turns.length + 1}:${k}`, modelRequest: { ...request.modelRequest, interaction: { messages: conversation() } } });
      // No answer within the wait: the same turn is asked again as a new run; three in a row is no progress.
      if (turn.timedOut) {
        idle += 1;
        runs.push({ station: name, run: turn.run, unanswered: true });
        log(`${name.padEnd(8)} turn ${turns.length + 1}: run ${turn.run ?? '(none)'} gave no answer in ${turn.seconds}s; asking again`);
        if (idle >= 3) throw new Error(`${name}: three runs in a row gave no answer`);
        continue;
      }
      idle = 0;
      const read = parseAnswer(turn.text);
      const findings = 'error' in read ? [read.error] : validate(read.value);
      runs.push({ station: name, run: turn.run, ...(findings.length ? { found: findings } : {}), ...('mended' in read ? { mended: read.mended } : {}) });
      log(`${name.padEnd(8)} turn ${turns.length + 1}: run ${turn.run}, ${turn.provider}, ${turn.seconds}s${turn.usage ? `, ${turn.usage.inputTokens} in, ${turn.usage.outputTokens} out` : ''}${'mended' in read ? `; the harness ${read.mended}` : ''}; ${findings.length ? `${findings.length} found` : 'holds'}`);
      const previous = turns[turns.length - 1];
      turns.push({ answer: turn.text, findings });
      if (!findings.length) { held = read.value; return held; }
      for (const f of findings.slice(0, 12)) log(`           ${f.length > 220 ? `${f.slice(0, 220)}…` : f}`);
      if (previous && previous.answer === turn.text) throw new Error(`${name}: the model gave the same answer back; it still breaks:\n  ${findings.join('\n  ')}`);
      same = previous && JSON.stringify(previous.findings) === JSON.stringify(findings) ? same + 1 : 0;
      if (same >= 2) throw new Error(`${name}: three turns running found the same; the model is not mending:\n  ${findings.join('\n  ')}`);
      void k;
    }
  }
  return { run, runs, get value() { return held; } };
}

/** What the harness says back to the model about one answer. @param {string[]} findings */
const findingsText = (findings) => `The harness checked that answer and found:\n- ${findings.join('\n- ')}\nMend every one you can and answer again with the whole JSON object, keeping everything that already holds. When the JSON has a declined list, a finding its fields cannot hold goes there, with why.`;
