// @ts-check
/** The Scene Builder approves one consumer composition. Viewing a draft reads its saved state. The worker
 * belongs to the approval POST and runs independently of the browser. */
import { readQuery } from '../../lib/validate.js';
import { isSceneInvocation } from '../../policy/learning-scene-builder.js';
import { schemas, validators } from '../../generated/query.js';
import { loadData } from '../../lib/data.js';
import { FIGURE_STATE } from '../../policy/infographic.js';
import { patternPlayback } from './learning-scene-pattern.js';
import { worldBinding, worldVocabulary } from '../../policy/learning-world-kit.js';
import * as episodes from './learning-world-episode.js';
import { composeScene, compositionRecipe } from './learning-scene-conveyor.js';
import { createSceneCompositions } from './scene-compositions.js';
import { createLegacySceneBuilder } from './scene-builder-legacy.js';
import { lengthOf, normalizeObjective } from './service.js';

const copy = loadData('content/workbench-learning-scene-builder.json');

/** @param {Parameters<typeof createLegacySceneBuilder>[0] & {
 * store:import('../../store/content/documents.js').ContentStore, artifacts:ReturnType<typeof import('./scene-artifacts.js').createSceneArtifacts>,
 * now:()=>number, logger:any, modules:readonly any[], catalog:any,
 * limits:{objectiveMaxChars:number, admissionsPerHour:number, conversationsPerPrincipal:number},
 * admissionsInLastHour:(principalId:string)=>Promise<number>}} deps
 *   limits: policy/workbench's (W7), shared with the turn path; admissionsInLastHour: the person's admissions in the rolling hour, turns and compositions together. */
export function createSceneBuilder(deps) {
  const { paths, runs, artifacts, modules, catalog, notFound, renderPage, redirect } = deps;
  const legacy = createLegacySceneBuilder(deps);
  const compositions = createSceneCompositions({ ...deps, copy, recipe: compositionRecipe,
    // A business-world episode teaches the lesson the world questions declare (worldBinding).
    vocabulary: () => worldVocabulary(worldBinding, { modules, catalog }),
    compose: (/** @type {any} */ input) => composeScene({ ...input, landWorld: (record) => episodes.landWorld(record, input.worldVocabulary) }),
  });

  /** @param {any} retained @param {Record<string,string>} query */
  function draw(retained, query) {
    if (retained.grammar === 'world') {
      const world = episodes.projectWorld(retained.artifact, { modules, catalog });
      return world ? { world } : null;
    }
    if (retained.grammar === 'estate') return { estate: retained.artifact.assembly, estateScreen: retained.artifact.screen, display: {
      story: query.story ?? '', card: query.card ?? '',
      flat: query.mode === 'flat', labels: query.labels !== 'off',
    } };
    const playback = patternPlayback(retained.artifact);
    return playback.findings.length ? null : { pattern: { candidate: playback.candidate } };
  }
  /** @param {Parameters<ReturnType<typeof createLegacySceneBuilder>>[0]} ctx */
  async function sceneBuilder(ctx) {
    const { req, res, url, viewer, route, project, base, principal, token, post } = ctx;
    const entry = paths.learningSceneBuilder(project.id);
    const urlFor = (/** @type {string} */ id) => paths.learningSceneBuilder(project.id, id);
    const missing = () => notFound(req, res, url);
    const row = principal && route.conversation ? await compositions.read(principal, route.conversation) : null;
    const doc = row?.doc;
    const href = doc ? urlFor(doc.compositionId) : entry;
    /** @param {string} state @param {any} [data] @param {number} [status] */
    const show = (state, data = {}, status) => renderPage(req, res, url, viewer, copy.page, { ...base, project, builder: {
      state, href, description: doc?.description ?? '', ...data,
    } }, status);
    if (!principal || !token) return show('sign-in');
    if (post?.expired) return show('expired', { description: normalizeObjective(post.input.description ?? doc?.description ?? '') }, 422);
    const query = readQuery(schemas['scene-builder'], validators['scene-builder'], url.searchParams);
    // The landed scene's figure stands at the state the address carries (contracts/query/scene-builder).
    const figure = Object.fromEntries(FIGURE_STATE.filter((k) => typeof query[k] === 'string').map((k) => [k, query[k]]));
    // Old bookmarks keep their scene. Only the composition route can approve new work.
    if (route.conversation && !doc) {
      if (post?.intent !== 'learning-scene') return legacy({ ...ctx, figure });
      const prior = await deps.service.get(principal, route.conversation);
      if (!isSceneInvocation(prior?.turns[0]?.invocation)) return missing();
    }
    if (route.scene && doc && route.scene !== doc.turn) return missing();
    if (post && !runs) return show('unavailable');
    if (post?.intent === 'approve') {
      if (!row || post.input.turn !== doc.turn) return missing();
      const state = await compositions.approve(row, principal, token);
      if (state === 'changed') return show('invalid', { detail: copy.changed }, 409);
      if (state === 'busy') return show('busy', {}, 409);
      if (state === 'not-declared' || state === 'unavailable' || state === 'limit-admissions') return show(state, {}, 422);
      return redirect(res, href);
    }
    if (post?.intent === 'learning-scene') {
      const description = normalizeObjective(post.input.description);
      if (!description) return show('empty-description', { description }, 422);
      // The Studio objective's bound, counted as the composer counts it (W7).
      if (lengthOf(description) > deps.limits.objectiveMaxChars) return show('too-long', { description }, 422);
      if (doc?.state === 'running') return show('busy', { description }, 409);
      const result = await compositions.propose(principal, token, description, route.conversation);
      return result.doc ? redirect(res, urlFor(result.doc.compositionId)) : show(result.state, { description }, 422);
    }
    if (!doc) {
      const history = (await compositions.list(principal)).map(d => ({ href: urlFor(d.compositionId), title: d.description, state: d.state }));
      return show(runs ? 'empty' : 'unavailable', { history });
    }
    const calls = await compositions.calls(doc);
    const data = { calls, providers: doc.providers.map((/** @type {any} */ p) => p.capabilityId),
      ...(doc.parent ? { priorHref: urlFor(doc.parent) } : {}), ...(doc.detail ? { detail: doc.detail } : {}),
      ...(doc.findings ? { findings: doc.findings } : {}) };
    if (doc.state === 'running') {
      res.setHeader('Refresh', String(deps.pollSeconds));
      return show('running', { ...data, refreshSeconds: deps.pollSeconds });
    }
    if (doc.state === 'ready') return show('ready', { ...data, turn: doc.turn, ...(doc.reuses ? { reuses: doc.reuses.calls } : {}) });
    if (doc.state !== 'landed') return show(doc.state, data);
    const retained = await artifacts.read(principal, doc.reference);
    if (!retained) return show('unavailable', data);
    const preview = draw(retained, query);
    if (!preview) return show('invalid', data);
    return show('landed', { ...data, ...preview, training: query.training === '1', figure });
  }
  // A person's session ended: their compositions' workers stop holding their bearer (X11).
  return Object.assign(sceneBuilder, { sessionEnded: compositions.sessionEnded });
}
