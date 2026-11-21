// @ts-check
import { randomUUID } from 'node:crypto';
import { canonicalDigest } from './authoring.js';

/** @typedef {{instancePath?: string, message?: string, params?: Record<string, unknown>}} ContractError */
/** @typedef {((value: unknown) => boolean) & {errors?: ContractError[] | null}} Validator */
/** The words the loop sends back about an answer: policy/learning-scene-conveyor words, injected by the conveyor.
 * @typedef {{parse: string, notObject: string, contract: string, correction: string, window: string}} LoopWords */

/** @param {string} template @param {Record<string, string>} values */
const fill = (template, values) => template.replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? values[key] : match);

/** Read a complete JSON object, allowing fenced JSON and a mechanically repairable early close.
 * @param {string} text @param {Pick<LoopWords, 'parse'|'notObject'>} words */
export function parseModelObject(text, words) {
  const content = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const value = JSON.parse(content);
    return value && typeof value === 'object' && !Array.isArray(value)
      ? { value }
      : { findings: [words.notObject] };
  } catch (error) {
    const message = /** @type {Error} */ (error).message;
    const at = Number(/position (\d+)/.exec(message)?.[1] ?? -1);
    if (at > 0 && /^\s*,\s*"/.test(content.slice(at))) {
      const close = content.lastIndexOf('}', at - 1);
      if (close >= 0) {
        try {
          const value = JSON.parse(content.slice(0, close) + content.slice(close + 1));
          if (value && typeof value === 'object' && !Array.isArray(value)) return { value };
        } catch {
          // Another syntax error remains. Send it back to the same conversation.
        }
      }
    }
    return { findings: [fill(words.parse, { message })] };
  }
}

/** What a contract found wrong with a value, one finding for each error, in the loop's words.
 * @param {Validator} validate @param {unknown} value @param {string} subject @param {Pick<LoopWords, 'contract'|'correction'>} words */
export function contractFindings(validate, value, subject, words) {
  return validate(value) ? [] : (validate.errors ?? []).map(({ instancePath, message, params }) => {
    const correction = params?.allowedValues ?? params?.additionalProperty ?? params?.missingProperty;
    return fill(words.contract, { subject, path: instancePath || '/', message: message ?? '',
      correction: correction === undefined ? '' : fill(words.correction, { value: String(correction) }) });
  });
}

/** @param {string[]} findings */
const signature = (findings) => JSON.stringify([...findings].sort());

export class SceneLoopError extends Error {
  /**
   * @param {string} station @param {string} state @param {string[]} [findings]
   * @param {{reason?: string, status?: number, code?: string}} [answer] what the estate's admission answered, kept as answered
   */
  constructor(station, state, findings = [], answer = {}) {
    super(findings.join('\n') || station);
    this.station = station;
    this.state = state;
    this.findings = findings;
    this.answer = answer;
  }
}

/**
 * One model conversation, including feedback from the assembled result. The approved transport bounds each call.
 * @param {{station:string,request:any,policy:{repair:string,repeatedFindings:number,conversation:{maxBytes:number,earlier:string},words:LoopWords},fits?:(payload:any)=>boolean,ask:(payload:any)=>Promise<{text:string,runId:string}>, validate:(value:any)=>string[], observed:(receipt:{runId:string,findings:string[]})=>Promise<void>}} options
 */
export function sceneAgent({ station, request, ask, validate, observed, policy, fits }) {
  const { interaction, ...modelRequest } = request.modelRequest;
  const task = interaction.messages;
  /** @type {{answer:string,findings:string[]}[]} */
  const turns = [];
  /** @type {Set<string>} */
  const earlier = new Set();
  let lastAccepted = '';
  /** @param {string[]} findings */
  const repair = (findings) => ({ role: 'user', content: `${policy.repair}\n- ${findings.join('\n- ')}` });

  function next() {
    const requestId = `${request.requestId}:${randomUUID()}`;
    for (;;) {
      const messages = [
        ...task,
        ...(earlier.size ? [{ role: 'user', content: `${policy.conversation.earlier}\n- ${[...earlier].join('\n- ')}` }] : []),
        ...turns.flatMap(({ answer, findings }) => [
          { role: 'assistant', content: answer },
          ...(findings.length ? [repair(findings)] : []),
        ]),
      ];
      const payload = { ...request, requestId, modelRequest: { ...modelRequest, interaction: { ...interaction, messages } } };
      const wireBytes = Buffer.byteLength(JSON.stringify(payload));
      const inWindow = wireBytes <= policy.conversation.maxBytes || turns.length <= 1;
      if (inWindow && (!fits || fits(payload))) return payload;
      if (turns.length <= 1) throw new SceneLoopError(station, 'invalid', [policy.words.window]);
      const removed = turns.shift();
      for (const finding of removed.findings) earlier.add(finding);
    }
  }

  /** @param {string[]} [correction] */
  return async function run(correction = []) {
    if (correction.length) turns.at(-1).findings = correction;
    let previousText = '';
    let previousFindings = '';
    let repeats = 0;
    for (;;) {
      const answer = await ask(next());
      const parsed = parseModelObject(answer.text, policy.words);
      const findings = parsed.findings ?? validate(parsed.value);
      await observed({ runId: answer.runId, findings });
      turns.push({ answer: answer.text, findings });
      if (!findings.length) {
        const accepted = canonicalDigest(parsed.value);
        if (correction.length && accepted === lastAccepted) throw new SceneLoopError(station, 'stalled', correction);
        lastAccepted = accepted;
        return { value: parsed.value, runId: answer.runId };
      }
      const found = signature(findings);
      repeats = found === previousFindings ? repeats + 1 : 1;
      if (answer.text === previousText || repeats >= policy.repeatedFindings) throw new SceneLoopError(station, 'stalled', findings);
      previousText = answer.text;
      previousFindings = found;
    }
  };
}
