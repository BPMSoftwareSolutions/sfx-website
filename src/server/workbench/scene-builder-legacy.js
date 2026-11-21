// @ts-check
/**
 * Historical Scene Builder URLs can pin a draft by its turn in the person's conversation.
 * Read an existing run by identity and digest. A pending description goes through composition review.
 */
import { loadData } from '../../lib/data.js';
import { acceptLearningScene } from '../../policy/learning-scene-candidate.js';
import { packView } from '../../policy/learning-spatial.js';
import { isSceneInvocation, readSceneEvidence } from '../../policy/learning-scene-builder.js';
import { normalizeObjective } from './service.js';
import { stateOf } from './view.js';

/** @typedef {Extract<import('../../lib/workbench-paths.js').WorkbenchRoute, {kind: 'learning-scene-builder'}>} SceneRoute */
/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/** @typedef {ReturnType<typeof import('./service.js').createWorkbenchService>} WorkbenchService */
/** @typedef {'empty'|'empty-description'|'ready'|'running'|'landed'|'invalid'|'unavailable'|'not-declared'|'failed'|'uncertain'|'busy'|'expired'|'sign-in'} State */

/** @type {any} */
const copy = loadData('content/workbench-learning-scene-builder.json');

/** @param {any} turn */
const active = (turn) => turn?.phase === 'admitting' || turn?.phase === 'running';

/**
 * @param {{
 *   paths: ReturnType<typeof import('../../lib/workbench-paths.js').workbenchPaths>,
 *   service: WorkbenchService,
 *   invocations: import('./invocations.js').Invocations,
 *   runs: import('../../sfx-api/runs.js').Runs | null,
 *   pollSeconds: number,
 *   redirect: (res: Res, href: string) => unknown,
 *   notFound: (req: Req, res: Res, url: URL) => unknown,
 *   renderPage: (req: Req, res: Res, url: URL, viewer: Viewer, page: {title: string, description: string}, data: Record<string, any>, status?: number) => unknown,
 * }} deps
 */
export function createLegacySceneBuilder({ paths, service, runs, pollSeconds, redirect, notFound, renderPage }) {
  /**
   * @param {any} turn @param {string | null} token
   * @returns {Promise<{state: 'landed', scene: Record<string, unknown>} | {state: 'unavailable'|'invalid'}>}
   */
  async function readScene(turn, token) {
    if (!runs || !token || !turn.runId || !turn.result?.digest) return { state: 'unavailable' };
    const output = await runs.readOutput({ runId: turn.runId, token });
    if (output.kind !== 'output' || output.digest !== turn.result.digest) return { state: 'unavailable' };
    const evidence = readSceneEvidence(output.output, turn.invocation);
    if (evidence.state !== 'accepted') return { state: evidence.state };
    const accepted = acceptLearningScene(evidence.value);
    if (!accepted) return { state: 'invalid' };
    return { state: 'landed', scene: {
      candidate: accepted.candidate,
      view: packView(accepted.projection),
      runId: turn.runId,
      digest: output.digest,
      ...(evidence.provider ? { provider: evidence.provider } : {}),
      ...(evidence.model ? { model: evidence.model } : {}),
    } };
  }

  /**
   * @param {{
   *   req: Req, res: Res, url: URL, viewer: Viewer, route: SceneRoute,
   *   project: {id: string, name: string, color: string}, base: Record<string, any>,
   *   principal: string | null, token: string | null,
   *   post?: {intent: string, input: any, expired?: boolean}
   * }} ctx
   */
  return async function sceneBuilder({ req, res, url, viewer, route, project, base, principal, token, post }) {
    const address = (/** @type {string | undefined} */ scene = route.scene) => paths.learningSceneBuilder(project.id, route.conversation, scene);
    const missing = () => notFound(req, res, url);
    let doc = principal && route.conversation ? await service.get(principal, route.conversation) : null;
    if (route.conversation && !isSceneInvocation(doc?.turns[0]?.invocation)) return missing();
    /** @param {any} record */
    const scenesOf = (record) => (record?.turns ?? []).filter((/** @type {any} */ turn) => isSceneInvocation(turn.invocation));
    let turns = scenesOf(doc);
    let latest = turns.at(-1);
    if (!post && principal && route.conversation && active(latest)) {
      const refreshed = await service.refresh(principal, route.conversation, token, null, { follow: false });
      if (!refreshed) return missing();
      doc = refreshed.doc;
      turns = scenesOf(doc);
      latest = turns.at(-1);
    }
    const previous = route.scene ? turns.find((/** @type {any} */ turn) => turn.turnId === route.scene && turn.phase === 'completed') : null;
    if (route.scene && !previous) return missing();

    /** @param {State} [override] @param {string} [description] @param {number} [status] */
    async function show(override, description = latest?.objective ?? '', status) {
      /** @type {State} */
      let state = 'empty';
      let scene;
      let selected;
      if (latest?.phase === 'completed') {
        const result = await readScene(latest, token);
        state = result.state;
        if (result.state === 'landed') {
          scene = result.scene;
          selected = latest.turnId;
        }
      } else if (active(latest)) state = 'running';
      else if (latest?.phase === 'uncertain') state = 'uncertain';
      else if (latest?.phase === 'failed' || latest?.phase === 'refused') state = 'failed';
      if (!scene && previous && previous !== latest) {
        const result = await readScene(previous, token);
        if (result.state === 'landed') {
          scene = result.scene;
          selected = previous.turnId;
        }
      }
      state = override ?? state;
      return renderPage(req, res, url, viewer, copy.page, { ...base, project, builder: {
        state, description, href: address(selected),
        ...(latest?.phase === 'ready' ? { detail: copy.changed } : {}),
        ...(latest?.runId ? { runId: latest.runId } : {}),
        ...(state === 'running' ? { poll: stateOf(doc, new Map(), pollSeconds) } : {}),
        ...(scene ? { scene } : {}),
      } }, status);
    }

    if (!principal || !token) return show('sign-in');
    if (!runs) return show('unavailable');
    if (!post) return show();
    // Shown again as typed: the form sends each line break as CRLF (contracts/workbench/input/learning-scene).
    if (post.expired) return show('expired', post.intent === 'approve' ? undefined : normalizeObjective(post.input.description), 422);

    if (post.intent === 'approve') {
      if (!route.conversation || latest?.turnId !== post.input.turn) return missing();
      return latest.phase === 'ready' ? show(undefined, undefined, 409) : redirect(res, address());
    }

    return missing();
  };
}
