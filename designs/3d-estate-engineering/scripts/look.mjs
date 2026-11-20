// Looks at the 3D estate engineering pages in Chrome (WebGL on the CPU), and computes that every word a page draws is declared.
// Throwaway images go to the folder you name, never the design.
//
//   node designs/3d-estate-engineering/scripts/look.mjs OUT_DIR <page>[:<state>][:phone] ... | words:<page>[:<state>] ...
//
// <page> is a page's id (compose-estate for screens/compose-estate.html). Opens the page at ?state=<state>&still=1, 1440x900
// (390x844 with :phone), waits up to 15 s for window.SFXEstateView.ready, sleeps 1200 ms, writes OUT_DIR/<page>[-<state>][-phone].png
// and prints the path, the view's state() and "no script errors" (exit 1 on a script error).
// words:<page>[:<state>] reads every text node inside #wb-view (not script/style, not an element with data-ee-value or inside
// one) and checks each is a word the page's data declares: catalog.words and screen.words values ({placeholders} are wildcards)
// plus every string in window.SFXEstate under a key named label, title, meaning, says, note, summary, gesture, means, about,
// text, needs, does or what. Prints each undeclared text; exit 1 if any.
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SPATIAL, design, root } from './approval.mjs';

const { launch } = await import(pathToFileURL(join(root, SPATIAL, 'scripts/chrome-pipe.mjs')).href);
const out = resolve(process.argv[2] ?? '.');
mkdirSync(out, { recursive: true });
const steps = process.argv.slice(3);
if (!steps.length) { console.error('Name the steps: <page>[:<state>][:phone] or words:<page>[:<state>].'); process.exit(2); }
let failed = false;
const say = (name, text) => console.log(`${name.padEnd(28)} ${text}`);
const url = (page, state) => `${pathToFileURL(join(design, 'screens', `${page}.html`)).href}?${state ? `state=${encodeURIComponent(state)}&` : ''}still=1`;

const WORD_KEYS = ['label', 'title', 'meaning', 'says', 'note', 'summary', 'gesture', 'means', 'about', 'text', 'needs', 'does', 'what'];
const browser = await launch({ webgl: true });
try {
  for (const step of steps) {
    const parts = step.split(':');
    const words = parts[0] === 'words';
    if (words) parts.shift();
    const phone = parts.at(-1) === 'phone';
    if (phone) parts.pop();
    const [page, state] = parts;
    const tab = await browser.page(phone ? { width: 390, height: 844 } : { width: 1440, height: 900 });
    await tab.goto(url(page, state));
    await tab.until('window.SFXEstateView && window.SFXEstateView.ready', 15000);
    await tab.sleep(1200);
    if (words) {
      const result = JSON.parse(await tab.evaluate(`(() => {
        const texts = [], root = document.getElementById('wb-view');
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const el = n.parentElement;
          if (!el || el.closest('script,style,[data-ee-value]')) continue;
          const t = n.textContent.trim();
          if (t) texts.push(t);
        }
        const keys = ${JSON.stringify(WORD_KEYS)}, found = [];
        const walk = (v, key) => {
          if (typeof v === 'string') { if (keys.includes(key)) found.push(v); }
          else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
          else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
        };
        const E = window.SFXEstate;
        walk(E, '');
        const declared = [...Object.values(E.catalog.words || {}), ...Object.values((E.screen && E.screen.words) || {})].filter((x) => typeof x === 'string');
        return JSON.stringify({ texts, found, declared });
      })()`));
      const esc = (s) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
      const patterns = result.declared.map((w) => new RegExp(`^${esc(w).replace(/\{[^}]*\}/g, '.*')}$`));
      const plain = new Set(result.found.map((s) => s.trim()));
      const undeclared = [...new Set(result.texts)].filter((t) => !plain.has(t) && !patterns.some((re) => re.test(t)));
      for (const t of undeclared) say(`words:${page}`, `undeclared: ${JSON.stringify(t)}`);
      if (undeclared.length || tab.errors.length) failed = true;
      say(`words:${page}${state ? `:${state}` : ''}`, `${new Set(result.texts).size} texts, ${undeclared.length} undeclared${tab.errors.length ? `, ERRORS: ${tab.errors.join(' | ')}` : ''}`);
    } else {
      const name = `${page}${state ? `-${state}` : ''}${phone ? '-phone' : ''}`;
      const file = join(out, `${name}.png`);
      await tab.screenshot(file);
      const snap = await tab.evaluate('JSON.stringify(window.SFXEstateView.state())');
      if (tab.errors.length) failed = true;
      say(name, `${file} ${snap} ${tab.errors.length ? `ERRORS: ${tab.errors.join(' | ')}` : 'no script errors'}`);
    }
    await tab.close();
  }
} finally { await browser.close(); }
process.exit(failed ? 1 : 0);
