import { bundle } from './serve.mjs';
import { screenAt, replay } from '../js/model.js';
const D = bundle(),
  args = process.argv.slice(2),
  id = args[0];
if (id && !D.scenes.some((s) => s.id === id)) throw Error('Unknown scene ' + id);
for (const s of D.scenes.filter((s) => !id || s.id === id)) {
  const at = args.includes('--at') ? Number(args[args.indexOf('--at') + 1]) : s.steps.length;
  if (!Number.isInteger(at) || at < 0 || at > s.steps.length) throw Error('Step outside scene');
  const v = screenAt(D, s, at);
  if (id) console.log(v, replay(D, s, at).last?.facts ?? s.promise);
  else console.log(s.id, at, v.done ? 'fulfilled' : 'unfinished');
}
