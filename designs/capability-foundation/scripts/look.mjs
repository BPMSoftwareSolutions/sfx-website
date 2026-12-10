import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { launch } from '../../sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs';
import { bundle, start } from './serve.mjs';
const D = bundle(),
  pins = JSON.parse(fs.readFileSync(new URL('../data/screens.json', import.meta.url)));
const out = process.argv[2];
if (out) fs.mkdirSync(out, { recursive: true });
const h = await start(),
  browser = await launch();
try {
  for (const [width, theme] of [
    [1360, 'dark'],
    [390, 'light'],
    [390, 'dark'],
    [1360, 'light'],
  ]) {
    const p = await browser.page({ width, height: 900 });
    const read = (s) => p.evaluate(s);
    const click = async (selector) => {
      const point = await read(
        '(()=>{const el=[...document.querySelectorAll(' +
          JSON.stringify(selector) +
          ')].find(e=>e.getClientRects().length);if(!el)return null;el.scrollIntoView({block:"center",inline:"center"});const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()',
      );
      assert(point, selector);
      for (const k of ['mouseMoved', 'mousePressed', 'mouseReleased']) await p.mouse(k, ...point);
    };
    const hit = (k) => click('[data-t="' + k + '"]');
    const load = async (url, sel) => {
      await p.goto(h.url + url);
      assert(
        await p.until('!!document.querySelector(' + JSON.stringify(sel) + ')', 5000),
        url + ' ' + p.errors.join(' '),
      );
    };
    const fits = async () =>
      assert(
        await read('document.documentElement.scrollWidth<=innerWidth'),
        'overflow ' + width + ' ' + (await read('location.href')),
      );
    const shot = async (name) => {
      if (out) await p.screenshot(path.join(out, name + '-' + width + '-' + theme + '.png'));
    };
    await load('index.html?theme=' + theme, '.sample');
    await fits();
    await shot('review');
    assert.equal(await read('document.querySelectorAll(".shot").length'), D.screens.length);
    await hit('filter:Recover');
    assert.equal(await read('document.querySelectorAll(".tile:not([hidden])").length'), 3);
    await hit('need:7');
    await hit('close');
    for (const s of D.scenes) {
      await load('prototype.html?scene=' + s.id + '&at=0&play=0&theme=' + theme, '.record');
      for (const v of pins[s.id]) {
        const actual = await read(
          `({heading:document.querySelector('.record h2').textContent,at:+new URL(location.href).searchParams.get('at'),claims:[...document.querySelectorAll('.columns>.inspector .proved')].map(x=>x.dataset.t.slice(6)),warning:!!document.querySelector('.attention'),done:!document.querySelector('[data-t="act"]'),selected:Number(document.querySelectorAll('.columns>.inspector dd')[1].textContent.slice(1)),revision:Number(document.querySelector('.columns>.inspector dd').textContent.slice(1)),receipt:document.querySelector('.record [data-t^=receipt]')?.textContent.replace('Inspect ','')??null,action:document.querySelector('.next button').textContent})`,
        );
        for (const k of ['heading', 'at', 'claims', 'warning', 'done', 'action', 'selected', 'revision', 'receipt'])
          assert.deepEqual(actual[k], v[k], s.id + ' ' + v.at + ' ' + k + ' ' + JSON.stringify(actual));
        await fits();
        if (v.at === s.focus && out) {
          await read('scrollTo(0,0)');
          await shot(s.id);
        }
        if (v.done) break;
        await hit('act');
        if (await read('!!document.querySelector("dialog[open]")')) {
          if (s.steps[v.at].decision) {
            await hit('wrong');
            assert.equal(await read('document.querySelector("#reason").textContent'), s.steps[v.at].decision.reason);
            assert.equal(await read('+new URL(location.href).searchParams.get("at")'), v.at);
          }
          await hit('confirm');
        }
      }
      await hit('prev');
      await hit('next');
      if (width < 960) await hit('claims');
      await hit('proof:Fulfilled');
      await hit('close');
      await hit('tab:coverage');
      await hit('stage:Verify');
      await hit('close');
      await hit('tab:declaration');
      await hit('vectors');
      await hit('close');
    }
    await hit('edit');
    const field = async (value) =>
      read(
        '(()=>{const i=document.querySelector("[data-field=\\"steps.1.input\\"]");i.value=' +
          JSON.stringify(value) +
          ';i.dispatchEvent(new Event("input",{bubbles:true}))})()',
      );
    await field('Wrong');
    await hit('check');
    assert(await read('document.querySelector("[data-t=store]").disabled'));
    await field(D.scenes.at(-1).declaration.steps[1].input);
    await hit('check');
    await hit('store');
    await hit('close');
    await hit('restart');
    await hit('play');
    await hit('play');
    assert.deepEqual(p.errors, []);
    console.log(width, theme, 'passed');
    await p.close();
  }
} finally {
  await browser.close();
  h.close();
}
