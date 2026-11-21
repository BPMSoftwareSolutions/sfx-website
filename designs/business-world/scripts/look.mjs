// Walks a stage page of the business world in Chrome (WebGL on the CPU) through its own controls, and writes a screenshot after each step.
// Throwaway images go to the folder you name, never the design. A walk, not a check: it shows the page working, and the owner's eye judges it.
//
//   node designs/business-world/scripts/look.mjs OUT_DIR <folder>/<page>.html step ...
//
// <folder>/<page>.html is a page under this design (screens/episode.html, screens-<episode>/training.html). Each step clicks what a person
// would click, waits, and writes OUT_DIR/<n>-<step>.png:
//   beat:<beatId>                 the beat's button in the beat list (the story stands at the beat's start)
//   next | previous               the Next or Previous control
//   play:<ms>                     Play, then Pause after that long
//   pick:<node|cast>:<id>         a pill over the scene (the inspector opens its card)
//   follow:<id>                   the Follow button of the open card
//   place:<placeId>               a place's label (the camera goes there)
//   choose:<decisionId>:<option>  an option of a decision (training), then Continue the story
//   walk:<forward|back|left|right>:<n>  the walk pad, n times
//   flat | spatial                the view switch
//   wait:<ms>                     nothing, for that long
// After each step it prints the beat count, the clock, the caption, the inspector's card and what it says now, and the dashboard's tally.
// Exit 1 on a script error.
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT } from './world.mjs';

const { launch } = await import(pathToFileURL(join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const [outArg, pageArg, ...steps] = process.argv.slice(2);
if (!outArg || !pageArg) { console.error('Usage: look.mjs OUT_DIR <folder>/<page>.html step ...'); process.exit(2); }
const out = resolve(outArg);
mkdirSync(out, { recursive: true });

const click = (selector) => `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return 'missing ' + ${JSON.stringify(selector)}; e.click(); return 'ok'; })()`;
const STATE = `JSON.stringify((() => {
  const $ = (s) => document.querySelector(s), text = (s) => ($(s) ? $(s).textContent.trim() : null);
  const card = Array.from(document.querySelectorAll('[data-bw-part]')).find((p) => !p.hidden);
  const tally = Array.from(document.querySelectorAll('[data-bw-ops-strip] [data-bw-ops-stage]')).map((c) => c.textContent.trim().replace(/\\s+/g, ' '));
  return { count: text('[data-bw-count]'), clock: text('[data-bw-clock]'), caption: text('[data-bw-caption]'), mode: $('figure[data-bw-figure]').getAttribute('data-bw-mode'),
    card: card ? card.getAttribute('data-bw-part') : null, now: card && card.querySelector('[data-bw-now]') ? card.querySelector('[data-bw-now]').textContent : null,
    tally: tally.length ? tally.join(' | ') : null, skipped: Array.from(document.querySelectorAll('li[data-bw-skipped]')).map((l) => l.getAttribute('data-bw-beat')) };
})())`;

const browser = await launch({ webgl: true });
let failed = false;
try {
  const tab = await browser.page({ width: 1440, height: 900 });
  await tab.goto(pathToFileURL(join(DESIGN, pageArg)).href);
  await tab.until(`document.querySelector('figure[data-bw-figure]') && document.querySelector('figure[data-bw-figure]').getAttribute('data-bw-mode') === 'spatial'`, 20000);
  await tab.sleep(1500);
  const shoot = async (n, name) => {
    const file = join(out, `${String(n).padStart(2, '0')}-${name.replace(/[^a-z0-9-]+/gi, '_')}.png`);
    await tab.screenshot(file);
    console.log(`${name.padEnd(30)} ${file}\n${' '.repeat(31)}${await tab.evaluate(STATE)}`);
  };
  await shoot(0, 'open');
  let n = 1;
  for (const step of steps) {
    const [kind, ...rest] = step.split(':');
    const arg = rest.join(':');
    let said = 'ok';
    if (kind === 'beat') said = await tab.evaluate(click(`button[data-bw-beat-go="${arg}"]`));
    else if (kind === 'next' || kind === 'previous') said = await tab.evaluate(click(`button[data-bw-ctl="${kind}"]`));
    else if (kind === 'play') { said = await tab.evaluate(click('button[data-bw-ctl="play"]')); await tab.sleep(Number(arg) || 3000); await tab.evaluate(`(() => { const b = document.querySelector('button[data-bw-ctl="play"]'); if (b.getAttribute('aria-pressed') === 'true') b.click(); })()`); }
    else if (kind === 'pick') said = await tab.evaluate(click(`[data-bw-label="${arg}"]`));
    else if (kind === 'follow') said = await tab.evaluate(click(`button[data-bw-follow="${arg}"]`));
    else if (kind === 'place') said = await tab.evaluate(click(`button[data-bw-place-go="${arg}"]`));
    else if (kind === 'choose') {
      const [decision, option] = arg.split(':');
      said = await tab.evaluate(click(`fieldset[data-bw-decision="${decision}"] input[data-bw-choose][value="${option}"]`));
      if (said === 'ok') said = await tab.evaluate(click(`fieldset[data-bw-decision="${decision}"] button[data-bw-continue], button[data-bw-continue]`));
    } else if (kind === 'walk') {
      const [way, times] = arg.split(':');
      for (let i = 0; i < (Number(times) || 1) && said === 'ok'; i++) { said = await tab.evaluate(click(`button[data-bw-stroll="${way}"]`)); await tab.sleep(320); }
    } else if (kind === 'flat' || kind === 'spatial') said = await tab.evaluate(click(`button[data-bw-mode-btn="${kind}"]`));
    else if (kind === 'wait') await tab.sleep(Number(arg) || 1000);
    else said = `unknown step ${step}`;
    if (said !== 'ok') { console.log(`${step}: ${said}`); failed = true; }
    await tab.sleep(1400);
    await shoot(n++, step);
  }
  if (tab.errors.length) { failed = true; console.log(`ERRORS: ${tab.errors.join(' | ')}`); } else console.log('no script errors');
  await tab.close();
} finally { await browser.close(); }
process.exit(failed ? 1 : 0);
