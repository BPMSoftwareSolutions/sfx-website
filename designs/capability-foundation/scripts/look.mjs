// node designs/capability-foundation/scripts/look.mjs [--record] [--out directory]
//   one walk of the lease with real pointer input at 1360 and 390 pixels in both themes, through the scene player's own bar
//   (circuit maintenance's player, js/player.js): its ticks, play and restart
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { launch } from '../../sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs';
import { review } from './serve.mjs';
import { data, read } from './lifecycle.mjs';
import { beatsOf, main } from '../js/view.js';
const args = process.argv.slice(2),
  out = args.includes('--out') ? args[args.indexOf('--out') + 1] : null;
if (out) fs.mkdirSync(out, { recursive: true });
const d = data(),
  beats = beatsOf(d),
  screens = [],
  h = process.env.LIFECYCLE_URL ? { url: process.env.LIFECYCLE_URL, close: () => {} } : await review(),
  b = await launch();
try {
  for (const [width, theme] of [
    [1360, 'dark'],
    [390, 'light'],
    [390, 'dark'],
    [1360, 'light'],
  ]) {
    const p = await b.page({ width, height: 900 }),
      ev = p.evaluate;
    try {
      const wait = async (x) => assert(await p.until(x, 6500), x + ' ' + p.errors.join(' '));
      // A selector, or a list tried in order: what an open dialog shows comes before the view behind it, as a person sees it.
      const click = async (sel) => {
        const pt = await ev(
          '(()=>{const x=' +
            JSON.stringify([sel].flat()) +
            '.map(s=>document.querySelector(s)).find(Boolean);if(!x)return null;x.scrollIntoView({block:"center",inline:"center"});const r=x.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()',
        );
        assert(pt, sel + ' ' + (await ev('document.body.innerText.slice(-420)')));
        for (const k of ['mouseMoved', 'mousePressed', 'mouseReleased']) await p.mouse(k, ...pt);
      };
      const hit = (t) => click(['dialog[open] [data-lc="' + t + '"]', '[data-lc="' + t + '"]']);
      const bar = (t) => click('.player [data-pl="' + t + '"]');
      const shot = async (id) => {
        if (out) await p.screenshot(path.join(out, id + '-' + width + '-' + theme + '.png'));
      };
      await p.goto(h.url + '&theme=' + theme);
      assert(await p.until('!!document.querySelector(".player")', 30000), p.errors.join(' '));
      await click('[data-t="view:consumer"]');
      await wait('!!document.querySelector(".v-consumer")');
      await click('#lc-tab');
      await hit('foundation:verify');
      await hit('capability:run-host-catalog-fixture');
      await wait(
        'document.querySelector("#lc .drawing .bp").getAttribute("aria-label").includes("run-host-catalog-fixture")',
      );
      await hit('home');
      await hit('trial:' + main(d));
      await hit('store');
      await wait('document.querySelector("#lc-dialog [role=status]").textContent.includes("sha256:")');
      await hit('dismiss');
      await bar('restart');
      // The canvas drawn with its splitter handle lit under the pointer, as a person finds it.
      const grip = await ev('(()=>{const r=document.querySelector("#lc .drawing>.split-handle").getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()');
      await p.mouse('mouseMoved', ...grip);
      await shot('canvas');
      await bar('play');
      await wait('!!document.querySelector("#lc .drawing>.bp>circle")');
      await wait('!!document.querySelector(".ghost[style*=translate]")');
      await bar('play');
      await bar('restart');
      const at = (id) => beats.findIndex((x) => x.id === id) + 1;
      const advance = async (id) => {
        const n = at(id);
        assert(n);
        await click('.player .pl-tick[data-k="' + (n - 1) + '"]');
        await wait('new URL(location.href).searchParams.get("at")==="' + n + '"');
      };
      const tree = async () => {
        const links = await ev(
          `(()=>{const t=document.querySelector('#lc .tree');return [...t.querySelectorAll('[data-key]')].map(x=>({key:x.dataset.key,parent:x.dataset.parent,arrow:!!t.querySelector('path[data-parent="'+x.dataset.parent+'"][data-child="'+x.dataset.key+'"][marker-end]'),blueprint:!!x.querySelector('.bp')}))})()`,
        );
        assert(links.every((x) => x.blueprint && (!x.parent || x.arrow)));
        return links.length;
      };
      const pin = async (beat) => {
        const facts = await ev(
          `(()=>{const all=q=>[...document.querySelectorAll('#lc '+q)],guides=all('.guide'),ops=all('.folded .k-operation'),lit=Object.fromEntries(ops.filter(x=>x.dataset.light!=='off').map(x=>[x.dataset.t.split(':')[1],x.dataset.light]));return {rows:Object.fromEntries(all('[data-row]').map(x=>[x.dataset.row,x.dataset.row==='circuit'?ops.length:x.querySelectorAll('.guide').length])),lit,states:all('[data-row=states] .done,#lc [data-row=states] .prior').map(x=>x.dataset.lc.split(':')[1]),estate:0,tiles:all('aside .guide').length,popups:guides.every(x=>x.title)?'every':'missing',prose:guides.filter(x=>!x.querySelector('svg use')).length,fits:document.documentElement.scrollWidth<=innerWidth&&all('.scroll,.folded,.lane,.providers,.boundary,.observation').every(x=>x.scrollWidth<=x.clientWidth+1),view:document.querySelector('#lc').dataset.view}})()`,
        );
        // The panels drawn here with their handles (look.json panels: none frozen).
        facts.panels = await ev('(' + JSON.stringify(d.look.panels) + ').filter(x=>document.querySelector(x.selector)?.querySelector(":scope>.split-handle[data-panel=\x27"+x.id+"\x27]")).map(x=>x.id)');
        assert(facts.fits);
        assert.equal(facts.popups, 'every');
        assert.equal(facts.prose, 0);
        assert.equal(facts.rows.circuit, d.lifecycle.stages.length);
        assert(await ev('document.querySelector("#lc .boundary .reached").getBoundingClientRect().right<=innerWidth'));
        await shot(beat);
        await hit('estate');
        facts.estate = await tree();
        await shot(beat + '-calls');
        await hit('estate');
        screens.push({ id: beat + '-' + width + '-' + theme, scene: d.scene.id, beat, width, theme, facts });
        return facts;
      };
      await advance('checkpoint');
      await tree();
      await hit('checkpoint');
      await wait('document.querySelector("dialog").innerText.includes("before-answer")');
      await hit('dismiss');
      await advance('unfulfilled');
      const held = await pin('unfulfilled');
      assert.deepEqual(held.states, d.runs[d.scene.start.run].end.states);
      await hit('state:verified');
      for (const id of ['activate', 'publish', 'validate', 'declare']) await hit('receipt:r-' + id);
      await wait('document.querySelector("dialog").innerText.includes("generation-preparation")');
      await hit('dismiss');
      await advance('choose');
      await hit('act:wrong');
      await wait(
        'document.querySelector("dialog").innerText.includes(' + JSON.stringify(d.uses.uses[0].decision.reason) + ')',
      );
      await hit('act:right');
      await hit('act:resume');
      await wait('!!document.querySelector("[data-lc=\\"state:available\\"].done")');
      await advance('turn');
      await tree();
      await hit('checkpoint');
      await wait('document.querySelector("dialog").innerText.includes("before-answer")');
      await hit('dismiss');
      await advance('produce');
      assert.equal(
        await tree(),
        d.runs[beats[at('produce') - 1].through.run].executions.findIndex(
          (x) => x.key === beats[at('produce') - 1].through.execution,
        ) + 1,
      );
      await shot('produce');
      await advance('observe');
      await tree();
      await hit('detail:answer');
      await wait('document.querySelector("dialog").innerText.includes("Run Analysis · Application lease")');
      await hit('dismiss');
      await wait('!!document.querySelector("[data-lc=\\"state:fulfilled\\"].off")');
      await advance('answered');
      await wait('document.querySelector("#lc iframe")?.contentDocument?.body?.innerText.includes("database lock")');
      await advance('source');
      await wait(
        '(()=>{const f=document.querySelector("#lc iframe"),r=f?.contentDocument?.querySelector("cite")?.getBoundingClientRect();return r&&r.top>0&&r.bottom<f.clientHeight&&f.contentDocument.querySelector(".player").style.display==="none"})()',
      );
      await shot('citation');
      await advance('read');
      const end = await pin('read');
      assert.deepEqual(end.states, d.runs[d.uses.uses[0].runs.at(-1)].end.states);
      await hit('receipt:r-read');
      for (const id of ['observe', 'resolve', 'verify']) await hit('receipt:r-' + id);
      await wait('document.querySelector("dialog").innerText.includes(' + JSON.stringify(d.scene.start.run) + ')');
      assert.deepEqual(p.errors, []);
      console.log(width, theme, held.states, '→', end.states, end.estate + ' calls');
    } catch (err) {
      if (out) await p.screenshot(path.join(out, 'failure.png'));
      console.error(p.errors, await ev('document.body.innerText.slice(-400)'));
      throw err;
    } finally {
      await p.close();
    }
  }
  const result = {
    $schema: '../contracts/screens.draft.schema.json',
    about:
      'The lease held and completed in both themes and at both widths, moved through the scene player\'s own ticks.',
    screens,
  };
  if (args.includes('--record'))
    fs.writeFileSync(
      new URL('../data/screens.json', import.meta.url),
      JSON.stringify(result, null, 2) + '\n',
    );
  else assert.deepEqual(result, read('data/screens.json'));
} finally {
  await b.close();
  await h.close();
}
