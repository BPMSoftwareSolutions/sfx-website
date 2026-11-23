// @ts-check
/**
 * Product logos named by reference (src/server/cms/marks.js, contracts/cms/mark.schema.json; the approved design, designs/marks). A mark
 * published through the app is kept once, its files stored by digest apart from the editors' media, and each is served at its digest's address
 * the way media is (observed/media-response). What the contracts already say is not restated here: this holds what only running it can show.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startApp } from '../helpers/server-harness.js';
import { assertContract, contractId, contractValidator } from '../helpers/contracts.js';
import { PUBLIC_DIR } from '../helpers/real-app.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { ROOT_DIR } from '../../src/config.js';
import { artworkUrl } from '../../src/lib/marks.js';
import { learningDiagrams } from '../../src/policy/learning-diagram.js';
import { learningFigure } from '../../src/views/workbench/infographic-figure.js';

const png = fs.readFileSync(path.join(PUBLIC_DIR, 'img', 'og.png'));
const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>');
// The contract's own Kubernetes example, as the publish tool hands a mark over: without its files and who published it when.
const { files, publishedAt, publishedBy, onDark, ...mark } = /** @type {any} */ (contractValidator().getSchema(contractId('cms/mark.schema.json'))?.schema).examples[1];

test('a published mark is kept once and its files are served at their digests, as media is', async (t) => {
  const app = await startApp(t);
  const marks = app.app.marks;
  const first = await marks.publish(mark, { png, svg }, { actor: 'publisher', now: Date.now });
  assert.equal(first.written, true);
  assertContract(contractId('cms/mark.schema.json'), (await app.content.get('marks', mark.id))?.doc, 'the stored mark');

  // Published again unchanged: nothing is written, and the store still holds the first.
  const again = await marks.publish(mark, { png, svg }, { actor: 'someone else', now: Date.now });
  assert.equal(again.written, false);
  assert.deepEqual(again.doc, first.doc);

  for (const kind of /** @type {const} */ (['png', 'svg'])) {
    const url = /** @type {string} */ (marks.url(first.doc, kind));
    assert.ok(url.startsWith(`${endpoints.marks}/`), `${kind} is served under ${endpoints.marks}`);
    for (const method of ['GET', 'HEAD']) {
      const res = await app.request({ method, path: url });
      assertContract(contractId('observed/media-response.schema.json'), { method, status: res.status, headers: res.headers }, `${method} ${url}`);
    }
  }
  // Its bytes are its own, apart from media: a media id of the same digest names nothing.
  assert.equal(await app.content.getBinary(first.doc.files.png.sha256.slice(0, 24)), null);
});

test('a reference to a published mark draws its tile by the one rule: in a Learning Studio diagram\'s icon, and white on a dark ground', async (t) => {
  const app = await startApp(t);
  const marks = app.app.marks;
  const { doc } = await marks.publish({ ...mark, ...(onDark ? { onDark } : {}) }, { png, svg, ...(onDark ? { pngWhite: png } : {}) }, { actor: 'publisher', now: Date.now });
  await marks.current();
  const reference = `mark:${doc.id}`, tile = /** @type {string} */ (marks.url(doc, 'png'));
  assert.equal(artworkUrl(reference, {}, '', 'light'), tile, 'on a light ground, the tile');
  assert.equal(artworkUrl(reference, {}, '', 'dark'), onDark ? marks.url(doc, 'pngWhite') : tile, 'on a dark ground, the white tile where the mark is drawn white');
  assert.equal(artworkUrl('mark:nothing.like-it', {}, '', 'dark'), undefined, 'a mark the store does not hold resolves to nothing');

  // The first teaching diagram, its first node's icon naming the mark, drawn as the Learning Studio draws a declared diagram.
  const [id, diagram] = [...learningDiagrams.entries()][0];
  const read = (/** @type {string} */ folder) => JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'src/content', folder, `${id}.json`), 'utf8'));
  const authored = read('workbench-learning-diagrams');
  authored.nodes[0].icon = reference;
  assertContract(contractId('content/workbench-learning-diagram.schema.json'), authored, 'the diagram, its icon a mark');
  const spec = structuredClone(diagram.spec);
  spec.nodes[0].icon = reference;
  const { objects } = read('workbench-learning-scenes');
  const figure = String(learningFigure({ diagram: { id, title: diagram.title, spec, objects }, section: id, href: '/admin/workbench/p/learning-studio/learning/scene-builder' }, {}));
  assert.ok(figure.includes(`href="${tile}"`) || (onDark && figure.includes(`href="${marks.url(doc, 'pngWhite')}"`)), 'the figure draws the mark\'s tile where the icon was');
});

test('a mark file is found nowhere but at its digest with its own extension', async (t) => {
  const app = await startApp(t);
  const { doc } = await app.app.marks.publish(mark, { png, svg }, { actor: 'publisher', now: Date.now });
  const hex = doc.files.png.sha256.slice(0, 24);
  for (const wrong of [`${hex}.svg`, `${hex}.jpg`, `${'0'.repeat(24)}.png`, `${hex}`, `../${hex}.png`]) {
    const res = await app.request({ path: `${endpoints.marks}/${wrong}` });
    assert.equal(res.status, 404, `${endpoints.marks}/${wrong}`);
  }
  const res = await app.request({ method: 'POST', path: `${endpoints.marks}/${hex}.png` });
  assert.equal(res.status, 405);
});
