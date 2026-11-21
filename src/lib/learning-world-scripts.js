// @ts-check
/**
 * The story and simulation the learner's player runs (public/js/learning-world-story.js, public/js/learning-world-simulate.js),
 * loaded once for the server, so landing an episode and drawing its records use the very functions the page does. Each script
 * attaches itself to globalThis; this module is the one place that reads them there.
 */
import '../../public/js/learning-world-story.js';
import '../../public/js/learning-world-simulate.js';

/** @type {any} */
export const SFXStory = Reflect.get(globalThis, 'SFXStory');
/** @type {any} */
export const SFXSimulate = Reflect.get(globalThis, 'SFXSimulate');
