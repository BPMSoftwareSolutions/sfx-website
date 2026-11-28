// @ts-check
/**
 * Loads the design's data: the story, the people, the look, the channels, the glyphs, the kinds of reply and every scene the story lists.
 */
import { useGlyphs } from './dom.js';

const at = (/** @type {string} */ p) => new URL(`../data/${p}`, import.meta.url);
const json = async (/** @type {string} */ p) => { const r = await fetch(at(p)); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };

/** @returns {Promise<any>} */
export async function load() {
  const [story, people, look, channels, glyphs, kinds] = await Promise.all(['story', 'people', 'look', 'channels', 'glyphs', 'kinds'].map((n) => json(`${n}.json`)));
  const scenes = Object.fromEntries(await Promise.all(story.scenes.map(async (/** @type {string} */ id) => [id, await json(`scenes/${id}.json`)])));
  useGlyphs(glyphs.glyphs);
  return { story, people: people.people, look, channels: channels.channels, glyphs: glyphs.glyphs, kinds: kinds.kinds, scenes };
}
