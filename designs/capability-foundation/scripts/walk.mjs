// node designs/capability-foundation/scripts/walk.mjs [<use> ...] [--out <folder>]
//   Plays every beat of each scene (all of them, or the use cases named) in the scene player, pressing Next at double speed, so the
//   cursor has to find and press every part each beat names as a person would. Reports a beat whose part the cursor can't find, a page
//   error, and how each scene ends; exits 1 on any. With --out it keeps a screenshot of each scene's third beat and of every beat that
//   stuck (--at <n>: the nth beat instead of the third). One browser, one local server, both stopped at the end.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../../sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs';
import { review } from './serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2),
  out = args.includes('--out') ? args[args.indexOf('--out') + 1] : null,
  at = args.includes('--at') ? +args[args.indexOf('--at') + 1] : 3,
  named = args.filter((a, i) => !a.startsWith('--') && !['--out', '--at'].includes(args[i - 1]));
if (out) fs.mkdirSync(out, { recursive: true });
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const ids = named.length ? named : read('data/uses.json').uses.map((u) => u.id);
const h = await review(0),
  b = await launch();
const press = async (p, sel) => {
  const pt = await p.evaluate(
    `(()=>{const x=document.querySelector(${JSON.stringify(sel)});if(!x)return null;const r=x.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`,
  );
  if (!pt) throw Error('no ' + sel);
  for (const k of ['mouseMoved', 'mousePressed', 'mouseReleased']) await p.mouse(k, ...pt);
};
const shot = async (p, name) => out && (await p.screenshot(path.join(out, name + '.png')));
let bad = 0;
try {
  for (const id of ids) {
    const scene = read('data/uses.json').uses.find((u) => u.id === id).plays.scene,
      n = read('data/scenes/' + scene + '.json').chapters.reduce((a, c) => a + c.beats.length, 0);
    const p = await b.page({ width: 1360, height: 900 });
    await p.goto(h.url + '&scene=' + id + '&at=0&play=0');
    if (!(await p.until('!!document.querySelector(".player")', 30000).catch(() => false))) {
      bad++;
      console.log(id, 'never opened its player', p.errors.join(' | ').slice(0, 300));
      await shot(p, id + '-no-player');
      await p.close();
      continue;
    }
    await p.sleep(800);
    await press(p, '.player [data-pl="speed"]');
    await press(p, '.player [data-pl="speed"]');
    const t0 = Date.now();
    for (let k = 0; k < n; k++) {
      const before = p.errors.length;
      await press(p, '.player [data-pl="next"]');
      const ok = await p
        .until(`document.querySelector('.player').dataset.at==='${k + 1}' && !document.querySelector('.player').dataset.busy`, 20000)
        .catch(() => false);
      if (k === at - 1) await shot(p, id + '-' + at);
      if (!ok || p.errors.length > before) {
        bad++;
        console.log('  ', id, 'beat', k + 1, ok ? '' : 'stuck', p.errors.slice(before).join(' | ').slice(0, 300));
        await shot(p, id + '-stuck-' + (k + 1));
        if (!ok) await press(p, `.player .pl-tick[data-k="${k}"]`);
      }
    }
    const end = await p.evaluate(`document.querySelector('#lc header em')?.textContent`);
    if (end !== 'FULFILLED') bad++;
    console.log(id, n, 'beats', Math.round((Date.now() - t0) / 1000) + 's', 'ends', end);
    await p.close();
  }
} finally {
  // Windows can hold the browser's crash metrics file a moment after it exits; a leftover temp folder isn't a finding.
  await b.close().catch(() => {});
  await h.close();
}
console.log(bad ? bad + ' problems' : 'every beat played');
process.exit(bad ? 1 : 0);
