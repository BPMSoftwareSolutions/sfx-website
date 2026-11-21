// @ts-check
import { validate } from '../generated/validators/workbench-learning-world-player.js';

/** The browser receives the stage and story data it plays. Server-only diagram and lesson data stay out.
 * @param {any} view @param {'episode'|'training'} page
 */
export function learningWorldPlayer(view, page) {
  const { episode, timeline, view: spatial, flow, stage, words, cast, catalog, actionWords, noise, footprints } = view;
  const playback = { page, episode, timeline, view: spatial, flow, stage, words, cast, catalog, actionWords, noise, footprints };
  if (!validate(playback)) throw new Error(`Learning Studio playback contract: ${validate.errors?.map(({ instancePath, message }) => `${instancePath} ${message}`).join(', ')}`);
  return playback;
}
