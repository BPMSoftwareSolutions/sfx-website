// node designs/capability-foundation/scripts/look-lifecycle.mjs [--record] [--out directory]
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
      const click = async (sel) => {
        const pt = await ev(
          '(()=>{const x=document.querySelector(' +
            JSON.stringify(sel) +
            ');if(!x)return null;x.scrollIntoView({block:"center",inline:"center"});const r=x.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()',
        );
        assert(pt, sel + ' ' + (await ev('document.body.innerText.slice(-420)')));
        for (const k of ['mouseMoved', 'mousePressed', 'mouseReleased']) await p.mouse(k, ...pt);
      };
      const hit = (t) => click('[data-lc="' + t + '"]');
      const shot = async (id) => {
        if (out) await p.screenshot(path.join(out, id + '-' + width + '-' + theme + '.png'));
      };
      await p.goto(h.url + '&theme=' + theme);
      assert(await p.until('!!document.querySelector("#lc footer")',30000),p.errors.join(' '));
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
      await hit('restart');
      await shot('canvas');
      await hit('toggle');
      await wait('!!document.querySelector("#lc .drawing>.bp>circle")');
      await hit('toggle');
      await hit('restart');
      const pin = async (n) => {
        const beat = beats[n - 1].id;
        const facts = await ev(
          `(()=>{const all=q=>[...document.querySelectorAll('#lc '+q)],guides=all('.guide'),lit=Object.fromEntries(all('[data-row=circuit] .guide:not(.off)').map(x=>[x.dataset.lc.split(':')[1],x.classList[1]]));return {rows:Object.fromEntries(all('[data-row]').map(x=>[x.dataset.row,x.querySelectorAll('.guide').length])),lit,states:all('[data-row=states] .done,#lc [data-row=states] .prior').map(x=>x.dataset.lc.split(':')[1]),estate:all('.branch').length,tiles:all('aside .guide').length,popups:guides.every(x=>x.title)?'every':'missing',prose:guides.filter(x=>!x.querySelector('svg use')).length,fits:document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#lc').scrollWidth<=innerWidth,view:document.querySelector('#lc').dataset.view}})()`,
        );
        assert(facts.fits);
        assert.equal(facts.popups, 'every');
        assert.equal(facts.prose, 0);
        await hit('estate');
        facts.estate = await ev('document.querySelectorAll("#lc .branch").length');
        assert(facts.estate > 1);
        await hit('estate');
        screens.push({ id: beat + '-' + width + '-' + theme, scene: d.scene.id, beat, width, theme, facts });
        await shot(beat);
        return facts;
      };
      for (let i = 1; i <= 3; i++) await hit('next');
      const held = await pin(3);
      assert.deepEqual(held.states, d.runs[d.scene.start.run].end.states);
      await hit('state:verified');
      await hit('receipt:r-activate');
      await wait('document.querySelector("dialog").innerText.includes("activation-receipt")');
      await hit('dismiss');
      await hit('next');
      await hit('act:wrong');
      await wait(
        'document.querySelector("dialog").innerText.includes(' + JSON.stringify(d.uses.uses[0].decision.reason) + ')',
      );
      await hit('act:right');
      await hit('act:resume');
      await hit('next');
      await wait('document.querySelector("#lc iframe")?.contentDocument?.body?.innerText.includes("database lock")');
      await hit('next');
      await wait(
        'document.querySelector("#lc iframe")?.contentDocument?.body?.innerText.includes("Run Analysis · Application lease")',
      );
      await wait(
        '(()=>{const f=document.querySelector("#lc iframe"),r=f.contentDocument.querySelector("cite")?.getBoundingClientRect();return r&&r.top>0&&r.bottom<f.clientHeight&&f.contentDocument.querySelector(".player").style.display==="none"})()',
      );
      await shot('citation');
      await hit('next');
      const end = await pin(beats.length);
      assert.deepEqual(end.states, d.runs[d.uses.uses[0].runs.at(-1)].end.states);
      await hit('receipt:r-read');
      await hit('receipt:r-verify');
      await wait('document.querySelector("dialog").innerText.includes(' + JSON.stringify(d.scene.start.run) + ')');
      assert.deepEqual(p.errors, []);
      console.log(width, theme, held.states, '→', end.states);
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
      'The lease held and completed in both themes and at both widths. The first design keeps its own screens until retirement.',
    screens,
  };
  if (args.includes('--record'))
    fs.writeFileSync(
      new URL('../data/lifecycle-screens.json', import.meta.url),
      JSON.stringify(result, null, 2) + '\n',
    );
  else assert.deepEqual(result, read('data/lifecycle-screens.json'));
} finally {
  await b.close();
  await h.close();
}

