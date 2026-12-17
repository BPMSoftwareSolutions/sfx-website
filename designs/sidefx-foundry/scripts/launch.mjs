// @ts-check
/**
 * Every launch of the original a workspace's project records, run for real: the kept artifact (the held build's file, read by its
 * digest) loaded in its consumer page in Chromium, a fresh page for every launch, the operation called with the launch's arguments, and
 * what the page observes recorded as the pilot recorded it: what the call returned, each attribute the element changed in order (the
 * page's MutationObserver), and the element's attributes after. Prints each launch measured; with --check, exits 1 when any differs from
 * what the project keeps, so a recorded launch is always what the artifact does.
 *
 *   node designs/sidefx-foundry/scripts/launch.mjs [--check]
 *
 *   CHROME    the Chrome executable (default: the pipe driver's own search)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { DESIGN } from './bundle.mjs';

const ROOT = path.resolve(DESIGN, '../..');
const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const check = process.argv.includes('--check');
const dir = path.join(DESIGN, 'data/projects');

let differs = 0;
const browser = await launch();
try {
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const P = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), C = P.consumer;
    if (!C) continue;
    for (const L of P.launches ?? []) {
      const build = P.runs.find((/** @type {any} */ r) => r.id === L.build), file = build.emitted.find((/** @type {any} */ e) => e.path === C.entry);
      const bytes = fs.readFileSync(path.join(DESIGN, file.kept));
      if (`sha256:${crypto.createHash('sha256').update(bytes).digest('hex')}` !== file.digest) throw new Error(`${file.kept} is not the file the build emitted`);
      const op = C.operations.find((/** @type {any} */ o) => o.id === L.op);
      const page = await browser.page({ width: 800, height: 500 });
      try {
        await page.goto('about:blank');
        // The consumer page as its data stands it, then the artifact as a module, then the call: what a fresh frame does.
        const svg = `<svg viewBox="${C.page.viewBox}">${[...C.page.marks, C.page.element].map((/** @type {any} */ m) => `<${m.tag} ${m.attributes.map((/** @type {string[]} */ [k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')}</svg>`;
        const args = op.inputs.map((/** @type {any} */ i) => L.args[i.name]);
        const observed = await page.evaluate(`(async () => {
          document.body.innerHTML = ${JSON.stringify(svg)};
          const lib = await import(URL.createObjectURL(new Blob([${JSON.stringify(bytes.toString('utf8'))}], { type: 'text/javascript' })));
          const el = document.querySelector(${JSON.stringify(C.page.element.attributes.find((/** @type {string[]} */ a) => a[0] === 'id') ? `#${C.page.element.attributes.find((/** @type {string[]} */ a) => a[0] === 'id')[1]}` : '')});
          const changes = [], seen = new MutationObserver((rs) => changes.push(...rs.map((r) => r.attributeName)));
          seen.observe(el, { attributes: true });
          const result = lib[${JSON.stringify(op.export)}](...${JSON.stringify(args)});
          changes.push(...seen.takeRecords().map((r) => r.attributeName)); seen.disconnect();
          return { result, changes, attributes: [...el.attributes].map((a) => [a.name, a.value]), logs: [] };
        })()`);
        const same = JSON.stringify(observed) === JSON.stringify(L.observed);
        if (!same) differs += 1;
        console.log(`${L.id}: ${JSON.stringify(observed)}${check ? (same ? '  holds' : `  DIFFERS from ${JSON.stringify(L.observed)}`) : ''}`);
        if (page.errors.length) throw new Error(`${L.id}: ${page.errors.join(' | ')}`);
      } finally { await page.close(); }
    }
  }
} finally { await browser.close(); }
if (check && differs) process.exit(1);
