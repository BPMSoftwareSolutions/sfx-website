// @ts-check
import { randomUUID } from 'node:crypto';
import { resolvePointer } from '../../lib/projection.js';
import { sha256 } from '../../lib/authoring.js';
import { contractFindings, sceneAgent, SceneLoopError } from '../../lib/learning-scene-agent.js';
import { assemble as assemblePattern, patternData, patternPlayback, patternRoles, request as patternRequest } from './learning-scene-pattern.js';
import { estateVocabulary, landEstate as assembleEstate, typeRequest as estateTyping } from './learning-scene-estate.js';
import { fill, groundRequest, normalize, planProblems, Q, typeRequest as worldTyping } from '../../lib/learning-scene-world-plan.js';
import { conveyorPolicy as policy, estateQuestions, worldQuestions } from '../../policy/learning-scene-conveyor.js';
import { kitQuestions } from '../../policy/learning-world-kit.js';
import { sceneBuilderPolicy } from '../../policy/learning-scene-builder.js';
import { responseSchemas } from '../../generated/scene-conveyor-response-schemas.js';
import { validate as validatePattern } from '../../generated/validators/workbench-learning-scene-candidate.js';
import { validate as validateWorldBrief } from '../../generated/validators/scene-conveyor-world-brief.js';
import { validate as validateWorldPlan } from '../../generated/validators/scene-conveyor-world-plan.js';
import { validate as validateWorldReview } from '../../generated/validators/scene-conveyor-world-review.js';
import { validate as validateEstatePlan } from '../../generated/validators/scene-conveyor-estate-plan.js';
import { validate as validateTypedAnswer } from '../../generated/validators/scene-conveyor-system-one-answer.js';

/** What the loop says to the models and about their answers (policy/learning-scene-conveyor words). */
const W = policy.words;

/** @typedef {'pattern'|'estate'|'world'} Grammar */
/** @typedef {{capabilityId:string,namespaceId:string,inputContract:string}} Provider */
/** @typedef {{station:string,waitSeconds:number,payload:any} & Provider} Invocation */
/** @typedef {{state:'output',runId:string,digest:string,output:unknown,requestId?:string} | {state:'timeout'|'unavailable'|'failed'|'uncertain'|'refused'|'ended'|'invalid-request'|'limit-admissions',runId?:string,reason?:string,status?:number,code?:string}} InvocationResult
 * requestId: for an output the composition reused rather than admitted, the id of the request that output answers. */
/** @typedef {{station:string,state:string,runId?:string,digest?:string,findings?:string[]}} Receipt */
/** @typedef {{id:string,description:string,brief?:any,plan:any,answers:Record<string,any>,variants?:Record<string,any>,runs:{compose:string,type:string,ground?:string,kit?:string}}} SceneInput */
/** @typedef {{artifact?:any, findings:string[]}} Landing */
/** @typedef {{capability:string,namespace:string,wait:number}} Binding */

/** @param {Binding} binding @param {string} inputContract @returns {Provider} */
const provider = (binding, inputContract) => ({ capabilityId: binding.capability, namespaceId: binding.namespace, inputContract });

/** The qualified bindings and model recipe an approval pins. */
export function compositionRecipe() {
  const providers = [...new Map([
    provider(policy, policy.typingInput),
    provider(patternRoles, policy.typingInput),
    provider(estateQuestions.compose, policy.modelInput),
    provider(estateQuestions.type, policy.typingInput),
    provider(worldQuestions.compose, policy.modelInput),
    provider(worldQuestions.type, policy.typingInput),
  ].map((p) => [JSON.stringify(p), p])).values()];
  const digest = sha256(JSON.stringify({ policy, sceneBuilderPolicy, estateQuestions, worldQuestions, patternRoles, patternData, responseSchemas }));
  return { digest, providers, waitSeconds: policy.wait };
}

export class SceneConveyorError extends SceneLoopError {
  /** @param {SceneLoopError} error @param {Receipt[]} evidence */
  constructor(error, evidence) {
    super(error.station, error.state, error.findings, error.answer);
    this.evidence = evidence;
  }
}

/** @param {any} settings @param {string} content @param {any} schema @param {string[]} [lines] @param {number} [maximumOutputTokens] */
function modelRequest(settings, content, schema, lines = settings.system, maximumOutputTokens = settings.maximumOutputTokens) {
  return {
    requestId: `${settings.idPrefix}${randomUUID()}`,
    modelRequest: {
      interaction: { messages: [{ role: 'system', content: lines.join('\n') }, { role: 'user', content }] },
      responsePolicy: { format: settings.format, maximumOutputTokens, schema },
    },
  };
}

/** @param {any} vocab */
function peopleLine(vocab) {
  return vocab.cast.characters.map((/** @type {any} */ character) => {
    const role = vocab.cast.roles.find((/** @type {any} */ item) => item.id === character.role);
    const place = vocab.cast.places.find((/** @type {any} */ item) => item.id === character.place);
    const text = (/** @type {any} */ value) => vocab.bw.textOf(value).text;
    return fill(W.person, { name: text(character.name), id: character.id, role: text(role.label), place: text(place.name).toLowerCase() });
  }).join('; ');
}

/** @param {any} value */
function worldPlanFindings(value, /** @type {any} */ vocab) {
  try {
    normalize(value);
  } catch {
    const findings = contractFindings(validateWorldPlan, value, W.subjects.plan, W);
    if (findings.length) return findings;
    throw new Error('A contracted world plan could not be normalized.');
  }
  const findings = contractFindings(validateWorldPlan, value, W.subjects.plan, W);
  return findings.length ? findings : planProblems(value, vocab);
}

/** @param {any} output @param {string} requestId @param {string} station */
function modelText(output, requestId, station) {
  const { evidence } = sceneBuilderPolicy;
  if (resolvePointer(output, evidence.carrierPointer) !== evidence.carrier ||
      resolvePointer(output, evidence.requestId) !== requestId) throw new SceneLoopError(station, 'invalid');
  const disposition = resolvePointer(output, evidence.dispositionPointer);
  if (typeof disposition === 'string' && evidence.unavailable.includes(disposition)) {
    throw new SceneLoopError(station, 'unavailable', [disposition]);
  }
  const text = resolvePointer(output, policy.modelEvidence.normalizedText) ?? resolvePointer(output, policy.modelEvidence.rawText);
  const structured = resolvePointer(output, evidence.valuePointer);
  if (typeof text === 'string' && text.trim()) return text;
  if (disposition !== evidence.success) throw new SceneLoopError(station, 'failed', [String(disposition)]);
  if (structured !== undefined) return JSON.stringify(structured);
  return '';
}

/**
 * What only the request can settle about an answer its contract already holds (workbench/scene-conveyor/system-one-answer): that
 * the question got the kind of answer it asked for, and that a choice is one of the question's declared criteria.
 * @param {any} asked @param {any} answer
 */
function answerFinding(asked, answer) {
  if (asked.type === 'noul') return answer && 'noul' in answer ? null : W.expectedNumber;
  return answer && 'choice' in answer && Object.hasOwn(asked.criteria, answer.choice) ? null : W.expectedChoice;
}

/**
 * Run one approved composition. The caller admits only the pinned providers and commits the artifact after acceptance.
 * @param {{
 * id:string,description:string,invoke:(invocation:Invocation)=>Promise<InvocationResult>,
 * worldVocabulary?:any,landWorld?:(input:SceneInput)=>Landing|Promise<Landing>,
 * observe?:(receipt:Receipt)=>void|Promise<void>, fits?:(invocation:Invocation)=>boolean
 * }} input
 */
export async function composeScene({ id, description, invoke, worldVocabulary, landWorld, observe, fits }) {
  /** @type {Receipt[]} */
  const evidence = [];
  /** @param {Receipt} receipt */
  async function observed(receipt) {
    evidence.push(receipt);
    await observe?.(receipt);
  }
  /** @param {string} station @param {Binding} binding @param {string} contract @param {any} payload */
  async function call(station, binding, contract, payload) {
    for (let attempt = 1; ; attempt++) {
      const result = await invoke({ station, ...provider(binding, contract), payload, waitSeconds: binding.wait });
      if (result.state === 'output') {
        await observed({ station, state: result.state, runId: result.runId, digest: result.digest });
        return result;
      }
      await observed({ station, state: result.state, ...(result.runId ? { runId: result.runId } : {}) });
      if (result.state !== 'timeout' || attempt >= policy.noAnswerAttempts) {
        const { reason, status, code } = /** @type {any} */ (result);
        throw new SceneLoopError(station, result.state, [], { ...(reason ? { reason } : {}), ...(status ? { status } : {}), ...(code ? { code } : {}) });
      }
    }
  }
  /** @param {string} station @param {Binding} binding @param {any} request @param {(value:any)=>string[]} validate @param {string} [contract] */
  function agent(station, binding, request, validate, contract = policy.modelInput) {
    return sceneAgent({
      station, request, validate, policy,
      ...(fits ? { fits: (payload) => fits({ station, ...provider(binding, contract), waitSeconds: binding.wait, payload }) } : {}),
      ask: async (payload) => {
        const result = await call(station, binding, contract, payload);
        // A reused output answers the request it was admitted with, which its call recorded.
        return { runId: result.runId, text: modelText(result.output, result.requestId ?? payload.requestId, station) };
      },
      observed: ({ runId, findings }) => findings.length ? observed({ station, state: 'finding', runId, findings }) : Promise.resolve(),
    });
  }
  /** @param {string} station @param {Binding & {batch?:number}} binding @param {any} request @param {string[]} [correction] */
  async function typed(station, binding, request, correction = []) {
    const entries = Object.entries(request.questions);
    /** @type {Record<string, any>} */
    const answers = {};
    /** @type {string} */
    let firstRun;
    for (let offset = 0, batch = binding.batch ?? entries.length; offset < entries.length; offset += batch) {
      const questions = Object.fromEntries(entries.slice(offset, offset + batch));
      let feedback = correction;
      let previous = '';
      let repeats = 0;
      for (;;) {
        const state = feedback.length ? { original: request.state, findings: feedback } : request.state;
        const { output, runId } = await call(station, binding, policy.typingInput, { ...request, state, questions });
        const typed = /** @type {any} */ (output);
        if (typed?.status !== policy.systemOneAnswered) throw new SceneLoopError(station, 'failed', [String(typed?.status ?? '')]);
        // The answer is held to its contract first; what only the request can settle is checked against the questions asked.
        const shape = contractFindings(validateTypedAnswer, typed, W.subjects.answer, W);
        feedback = shape.length ? shape : Object.entries(questions).flatMap(([key, question]) => {
          const problem = answerFinding(question, typed.answers[key]);
          return problem ? [fill(W.typedFinding, { key, problem })] : [];
        });
        if (!feedback.length) {
          firstRun ??= runId;
          for (const key of Object.keys(questions)) answers[key] = typed.answers[key];
          break;
        }
        await observed({ station, state: 'finding', runId, findings: feedback });
        const signature = JSON.stringify(feedback);
        repeats = signature === previous ? repeats + 1 : 1;
        if (repeats >= policy.repeatedFindings) throw new SceneLoopError(station, 'stalled', feedback);
        previous = signature;
      }
    }
    if (!firstRun) throw new SceneLoopError(station, 'invalid', [W.noQuestions]);
    return { answers, runId: firstRun };
  }

  /** @param {Grammar} grammar @param {any} artifact */
  const landed = (grammar, artifact) => ({ grammar, artifact, evidence });

  try {
    const classifier = await typed('grammar', policy, {
      state: { description },
      questions: { grammar: { type: 'choice', instructions: policy.ask, criteria: policy.grammars } },
      model: policy.model,
    });
    const grammar = /** @type {Grammar} */ (classifier.answers.grammar.choice);

    if (grammar === 'pattern') {
      const vocab = { roles: patternRoles, patterns: [...patternData] };
      const request = patternRequest(description, vocab);
      let findings = [];
      const priorProblems = new Set();
      for (;;) {
        const pattern = await typed('pattern', patternRoles, request, findings);
        const candidate = assemblePattern({ id, description, answers: pattern.answers }, vocab);
        findings = contractFindings(validatePattern, candidate, W.subjects.pattern, W);
        if (!findings.length) findings = patternPlayback(candidate).findings;
        if (!findings.length) {
          await observed({ station: 'landing', state: 'accepted' });
          return landed(grammar, candidate);
        }
        await observed({ station: 'landing', state: 'finding', findings });
        const signature = JSON.stringify([pattern.answers.pattern.choice, ...findings]);
        if (priorProblems.has(signature)) throw new SceneLoopError('landing', 'stalled', findings);
        priorProblems.add(signature);
      }
    }

    const world = grammar === 'world';
    if (world && (!worldVocabulary || !landWorld)) throw new SceneLoopError('plan', 'unavailable', [W.noLesson]);
    const vocab = world ? { ...worldVocabulary, questions: worldQuestions } : estateVocabulary();
    const questions = world ? worldQuestions : estateQuestions;
    const compose = questions.compose;
    let brief;
    let context = description;
    const people = world ? peopleLine(vocab) : '';
    const lines = (/** @type {string[]} */ text) => world ? text.map((line) => fill(line, { people })) : text;
    if (world) {
      const request = modelRequest(compose, description, responseSchemas['world-brief'], lines(questions.brief.system), questions.brief.maximumOutputTokens);
      ({ value: brief } = await agent('brief', compose, request, (value) => contractFindings(validateWorldBrief, value, W.subjects.brief, W))());
      context = fill(W.withBrief, { context, brief: JSON.stringify(brief) });
    }

    const planSchema = world ? responseSchemas['world-plan'] : responseSchemas['estate-plan'];
    const planRequest = modelRequest(compose, context, planSchema, lines(compose.system));
    const revise = agent('plan', compose, planRequest, (value) => world ? worldPlanFindings(value, vocab) : contractFindings(validateEstatePlan, value, W.subjects.estatePlan, W));
    let plan = await revise();
    let previousFinding = '';
    let repeated = 0;
    let lastReview = null;
    let fidelityStalls = 0;
    for (;;) {
      if (world) {
        const request = modelRequest(compose, fill(W.withPlan, { context, plan: JSON.stringify(plan.value) }), responseSchemas['world-review'], lines(questions.review.system), questions.review.maximumOutputTokens);
        const review = await agent('fidelity', compose, request, (value) => contractFindings(validateWorldReview, value, W.subjects.review, W))();
        const gaps = review.value.gaps;
        if (gaps.length) {
          await observed({ station: 'fidelity', state: 'finding', runId: review.runId, findings: gaps });
          const signature = JSON.stringify([...gaps].sort());
          fidelityStalls = signature === lastReview ? fidelityStalls + 1 : 1;
          lastReview = signature;
          if (fidelityStalls >= policy.repeatedFindings) throw new SceneLoopError('fidelity', 'stalled', gaps);
          plan = await revise(gaps);
          continue;
        }
        lastReview = null;
        fidelityStalls = 0;
      }

      const request = world ? worldTyping(description, plan.value, vocab) : estateTyping(description, plan.value, vocab);
      const structure = await typed('type', questions.type, request);
      const kit = world ? kitQuestions(description, plan.value, structure.answers) : null;
      const kitAnswer = kit && Object.keys(kit.request.questions).length ? await typed('kit', questions.type, kit.request) : null;
      const ground = world ? await typed('ground', questions.type, groundRequest(description, plan.value, structure.answers[Q.exercise].choice, vocab)) : null;
      const record = {
        id, description, brief, plan: plan.value,
        answers: { ...structure.answers, ...ground?.answers },
        ...(kitAnswer ? { variants: kit.references(kitAnswer.answers) } : {}),
        runs: { compose: plan.runId, type: structure.runId, ...(ground ? { ground: ground.runId } : {}), ...(kitAnswer ? { kit: kitAnswer.runId } : {}) },
      };
      const finished = world ? await landWorld(record) : assembleEstate(record);
      if (!finished.findings.length) {
        if (!finished.artifact) throw new SceneLoopError('landing', 'invalid');
        await observed({ station: 'landing', state: 'accepted' });
        return landed(grammar, finished.artifact);
      }
      await observed({ station: 'landing', state: 'finding', findings: finished.findings });
      const currentFinding = JSON.stringify([...finished.findings].sort());
      repeated = previousFinding === currentFinding ? repeated + 1 : 1;
      previousFinding = currentFinding;
      if (repeated >= policy.repeatedFindings) throw new SceneLoopError('landing', 'stalled', finished.findings);
      plan = await revise(finished.findings);
    }
  } catch (error) {
    if (!(error instanceof SceneLoopError)) throw error;
    await observed({ station: error.station, state: error.state, ...(error.findings.length ? { findings: error.findings } : {}) });
    throw new SceneConveyorError(error, evidence);
  }
}
