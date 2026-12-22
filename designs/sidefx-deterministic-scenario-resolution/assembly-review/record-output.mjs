// Reproduce the drawing fixture's user-facing output with the pinned page kernel in Chromium.
// The design reads only the recorded data. It has no runtime dependency on the platform checkout.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { launch } from '../../sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs';

const base = path.resolve(process.argv[2]);
const read = name => fs.readFileSync(path.join(base, name), 'utf8').replaceAll('\r\n', '\n');
const digest = value => 'sha256:' + createHash('sha256').update(value).digest('hex');
const recorded = JSON.parse(fs.readFileSync(new URL('./observations.json', import.meta.url)));
const { modules, digest: revision } = JSON.parse(fs.readFileSync(new URL('../data/taken/tiny-svg-editor.revision-1.sej.json', import.meta.url)));
assert.equal(revision, recorded.inventory.digest);
for (const [role, file] of Object.entries({ controller: 'kernel/js/controller.js', page: 'kernel/js/project-page.js', drawings: 'agent/js/drawings.js' })) {
  assert.equal(digest(read(file)), recorded.runtime[role], file);
}
const { saveDrawing, readDrawing } = await import(pathToFileURL(path.join(base, 'agent/js/drawings.js')));
const kernel = JSON.parse(read('kernel/data/kernel.json'));
const server = http.createServer((req, res) => {
  const file = req.url.slice(1);
  if (!file) {
    res.setHeader('content-type', 'text/html');
    return res.end('<!doctype html><meta charset="utf-8"><style>body{font:16px Arial;margin:0}svg{display:block;width:760px}</style><body></body>');
  }
  if (/^(kernel|sej|agent)\/js\/[a-z0-9-]+\.js$/.test(file) && fs.existsSync(path.join(base,file))) {
    res.setHeader('content-type', 'text/javascript');
    return res.end(read(file));
  }
  res.writeHead(404).end();
});
const frames = [];
const browser = await launch();
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  for (const trace of recorded.traces) {
    const page = await browser.page({ width: 960, height: 560 });
    try {
      await page.goto('http://127.0.0.1:' + server.address().port + '/');
      await page.evaluate(`(async () => {
        const {openPage} = await import('/kernel/js/project-page.js');
        const {projectRequest} = await import('/kernel/js/page-policy.js');
        const id = ${JSON.stringify(kernel.kernel.id)};
        const profiles = {embody:{kernel:id,profile:id+'/embody',entry:'kernel/js/controller.js#embody',digest:${JSON.stringify(recorded.runtime.controller)}}};
        const contracts = {embody:{request:projectRequest,answer:${JSON.stringify(kernel.hosts.find(h => h.id==='embody').answer)}}};
        window.calls = [];
        window.ask = await openPage({entry:'src/main.js', modules:${JSON.stringify(modules)}, profiles, contracts}, window, (source,run) =>
          calls.push({source,outcome:run.outcome,providers:run.steps.filter(s=>s.calls?.length).map(s=>s.name)}));
        window.frame = () => {
          const board = document.querySelector('svg');
          const items = [...board.querySelectorAll('[data-name]')];
          return {svg:new XMLSerializer().serializeToString(board), controls:[...document.querySelectorAll('button')].map(b=>b.textContent),
            selection:items.find(el=>el.getAttribute('stroke')==='#173c68').dataset.name,
            items:items.map(el=>el.dataset.name), dragging:!!board.querySelector('[cursor="grabbing"]')};
        };
      })()`);
      const [root, capture] = trace.visits;
      // Capture the real project surface during each fixture's setup, before invoking the integrated circuit.
      const motion = [];
      const snap = async () => motion.push(await page.evaluate('frame()'));
      // The mismatch recording starts after a cancelled drag put the rectangle last in its layer.
      if (trace.test === 'busy' || trace.test === 'mismatch') {
        const [x,y] = await page.evaluate(`(()=>{const r=document.querySelector('[data-name="Rectangle 1"]').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
        await page.mouse('mouseMoved',x,y);
        await snap();
        await page.mouse('mousePressed',x,y);
        await snap();
        if (trace.test === 'busy') {
          for (let n=1; n<=16; n++) {
            await page.mouse('mouseMoved',x+100*n/16,y+120*n/16,true);
            await snap();
          }
        }
        else {
          for (const n of [1,2,3,4,5,6,5,4,3,2,1]) {
            await page.mouse('mouseMoved',x + 10*n,y + 10*n,true);
            await snap();
          }
          await page.mouse('mouseMoved',x,y,true);
          await page.mouse('mouseReleased',x,y);
        }
      }
      const {rows, calls, ui} = await page.evaluate("(()=>{calls.length=0;const rows=ask('save');return {rows,calls,ui:frame()}})()");
      assert.deepEqual(calls, trace.capture);
      const input = { name:'Demo', drawing: digest(ui.svg) };
      const result = {kind:'ui', revision, run:trace.test, root:root.id, circuit:root.chip, outcome:root.result, input, ui};
      assert.equal(ui.dragging, rows === false);
      if (rows === false) {
        assert.equal(capture.result,'drag-active');
        assert.equal(trace.visits.length,2);
        assert.equal(root.result,'refused');
      } else {
        assert.equal(rows.length, capture.rows);
        result.payload = JSON.stringify({version:1,rows})+'\n';
        let bytes, file, i = 2;
        const readFile = async name => {
          const visit = trace.visits[i++];
          const value = bytes && trace.test === 'mismatch' ? 'different' : bytes;
          assert.equal(visit.result,value === undefined ? 'absent' : 'read');
          if (value) {
            assert.equal(file,name);
            assert.equal(digest(value),visit.digest);
            result.file = { path:name, visit:visit.id, text:value, digest:visit.digest };
          }
          return value;
        };
        const write = async edit => {
          file=edit.file;
          bytes=edit.write[0]+'\n';
          assert.equal(digest(bytes),trace.visits[i++].digest);
          return {status:'KEPT'};
        };
        try {
          const kept = await saveDrawing({name:input.name,rows,current:()=>true,read:readFile,write});
          assert.equal(root.result,'saved');
          const restored = readDrawing(kept);
          assert.deepEqual(restored, rows);
          const opened = await page.evaluate(`(()=>{if(!ask('open',${JSON.stringify(restored)}))throw Error('Open failed');return {ui:frame(),rows:ask('save')}})()`);
          assert.deepEqual(opened.rows, rows);
          assert.equal(opened.ui.selection, ui.selection);
          result.reopened = opened.ui;
        } catch (error) {
          if (error.message !== 'unverified') throw error;
          assert.equal(root.result, 'unverified');
        }
        assert.equal(i,trace.visits.length);
      }
      assert.deepEqual(page.errors.filter(s=>!s.includes('favicon')),[]);
      // Only the project fixture interprets item order and pointer state. The display contract accepts any rendered interface.
      const pack = ({svg, controls, selection, items, dragging}) => ({
        image:'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), description:items.join(', '),
        ...(dragging ? {annotation:'Drag active · ' + selection} : {}), facts:{ selection, items, dragging, controls }
      });
      if (motion.length) result.motion = motion.map(pack);
      for (const key of ['ui', 'reopened']) {
        if (!result[key]) continue;
        result[key] = pack(result[key]);
      }
      result.inputDigest = digest(JSON.stringify(result.input));
      result.trace = digest(JSON.stringify(trace));
      frames.push(result);
    } finally { await page.close(); }
  }
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
console.log(JSON.stringify(frames,null,1));
