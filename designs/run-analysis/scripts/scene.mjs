// @ts-check
/**
 * A scene, held beat by beat in Node: every action acts through what the screen draws (js/scene.js), so a beat that names a part the screen
 * does not offer stops here with what it does offer. Used while writing a scene and by scripts/check.mjs.
 *
 *   node designs/run-analysis/scripts/scene.mjs                       every scene, each beat replayed
 *   node designs/run-analysis/scripts/scene.mjs <id> --at <k>         the parts the screen offers before beat k (0: the start)
 *   node designs/run-analysis/scripts/scene.mjs <id> --at <k> --grep <text>   only the parts whose name holds the text
 *   node designs/run-analysis/scripts/scene.mjs <id> --at <k> --text [--grep <text>]   the words the screen shows there, a line a block
 *   node designs/run-analysis/scripts/scene.mjs <id> --at <k> --text           the words the screen shows there, one line a block
 */
import { bundle } from './bundle.mjs';
import { beatsOf, act, replay, targetsIn } from '../js/scene.js';
import { view, activeOf } from '../js/app.js';

const D = bundle();
const args = process.argv.slice(2);
const flag = (/** @type {string} */ n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const id = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--at' && args[args.indexOf(a) - 1] !== '--grep');

/** Hold one scene beat by beat. @param {string} sid @returns {string[]} what went wrong */
export function holdScene(sid) {
  const scene = D.scenes[sid];
  const bad = [];
  const beats = beatsOf(scene);
  let S;
  try { S = replay(D, scene, 0); } catch (e) { return [`${sid} start: ${/** @type {Error} */ (e).message}`]; }
  for (let k = 0; k < beats.length; k += 1) {
    for (const a of beats[k].do) {
      try { S = act(S, a, D); } catch (e) { bad.push(`${sid} beat ${k + 1} (${beats[k].id}): ${/** @type {Error} */ (e).message}`); return bad; }
    }
    try { view(S, D); } catch (e) { bad.push(`${sid} beat ${k + 1} (${beats[k].id}) draws nothing: ${/** @type {Error} */ (e).message}`); return bad; }
  }
  return bad;
}

if (process.argv[1]?.endsWith('scene.mjs')) {
  if (id && flag('--at') != null) {
    const S = replay(D, D.scenes[id], Number(flag('--at')));
    const g = flag('--grep');
    const t = activeOf(S);
    console.log(`open: ${t?.kind ?? 'nothing'} ${t?.id ?? ''}   view: ${t?.view ?? ''}   sel: ${JSON.stringify(S.sel)}`);
    if (args.includes('--text')) {
      const text = view(S, D).replace(/<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, ' ').replace(/<\/(div|li|tr|h\d|p|dd|section|header|dt)>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/g, ' ');
      console.log(text.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).filter((l) => !g || l.includes(g)).join('\n'));
    } else console.log(targetsIn(view(S, D)).filter((x) => !g || x.includes(g)).join('\n'));
  } else {
    const ids = id ? [id] : Object.keys(D.scenes);
    let n = 0;
    for (const sid of ids) {
      const bad = holdScene(sid);
      const beats = beatsOf(D.scenes[sid]).length;
      console.log(bad.length ? `✗ ${sid}\n  ${bad.join('\n  ')}` : `✓ ${sid}: ${beats} beats`);
      n += bad.length;
    }
    process.exitCode = n ? 1 : 0;
  }
}
