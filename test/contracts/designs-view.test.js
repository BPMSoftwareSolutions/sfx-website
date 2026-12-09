// @ts-check
/**
 * Workbench › Designs held to its data (docs/testing.md rule 8): each example of the list's contract (contracts/workbench/designs-view) and of
 * one design's (contracts/workbench/design-view) is one state its page branches on. Each page is drawn from each example; the data passes
 * its contract and the page's context passes page-context; every word drawn is one the page's copy or the example declares; and the words
 * each state must draw are read back from the drawing in order. The views the server builds (src/server/workbench/designs-admin.js) are built
 * from the same examples and held to the same contracts: one design's view is built back to its example exactly. Every expectation is read
 * from the contracts' examples, the copy and the policy; nothing is typed here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import renderList from '../../src/views/pages/workbench-designs.js';
import renderOne from '../../src/views/pages/workbench-design.js';
import { designsCopy as C } from '../../src/content/workbench.js';
import { fill } from '../../src/views/workbench/copy.js';
import { designsPolicy } from '../../src/policy/designs.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { designsView, designView } from '../../src/server/workbench/designs-admin.js';
import { assertContract, contractId, contractValidator } from '../helpers/contracts.js';
import { assertCspSafe } from '../helpers/csp.js';
import { renderedHookTargets } from '../helpers/markup.js';

const listView = contractId('workbench/designs-view.schema.json');
const oneView = contractId('workbench/design-view.schema.json');
const pageContext = contractId('page-context.schema.json');
const classesSeen = contractId('observed/rendered-classes.schema.json');
const examplesOf = (/** @type {string} */ id) => /** @type {any[]} */ (/** @type {any} */ (contractValidator().getSchema(id)).schema.examples);
const lists = examplesOf(listView);
const ones = examplesOf(oneView);
const paths = workbenchPaths(endpoints.adminWorkbench);
const D = C.design;

/** @param {unknown} value @returns {string[]} every string and number inside it, as text */
const leaves = (value) => (value !== null && typeof value === 'object' ? Object.values(value).flatMap(leaves)
  : typeof value === 'number' ? [String(value)] : typeof value === 'string' ? [value] : []);
/** @param {string} text */
const words = (text) => text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** @param {string} markup the rendered page, as the text a person reads */
const textOf = (markup) => markup
  .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, name) => {
    const named = /** @type {Record<string, string>} */ ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[name.toLowerCase()];
    return named ?? String.fromCodePoint(name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1)));
  })
  .replace(/\s+/g, ' ')
  .trim();
/** A page's own region of its drawing: from its heading to the dialogs that close the shell. @param {string} markup */
const ownRegion = (markup) => /<h1\b[\s\S]*?(?=<dialog\b)/.exec(markup)?.[0] ?? '';

/** The page's context, as the server hands it to the view. @param {'workbench-designs' | 'workbench-design'} key @param {any} data */
const contextOf = (key, data) => {
  const path = key === 'workbench-designs' ? paths.designs() : paths.design(data.design.name);
  return { path, asset: (/** @type {string} */ asset) => asset, origin: 'http://127.0.0.1', data,
    page: { path, key, title: key === 'workbench-designs' ? C.page.title : data.design.title, description: C.page.description, sitemap: false, noindex: true } };
};
/** @param {any} data */
const drawList = (data) => String(renderList(/** @type {any} */ (contextOf('workbench-designs', data))));
/** @param {any} data */
const drawOne = (data) => String(renderOne(/** @type {any} */ (contextOf('workbench-design', data))));

/** What the list must draw, in the order it is drawn. @param {any} L */
function listInOrder(L) {
  if (!L.available) return [C.title, C.about, C.none, C.noneHint];
  if (!L.items.length) return [C.title, C.about, fill(C.empty, { query: L.query ?? '' }), C.emptyHint, ...(L.clear ? [C.clear] : [])];
  return [C.title, C.about, fill(C.count, { shown: L.items.length, total: L.total }), ...L.items.flatMap((/** @type {any} */ d) => [
    C.kinds[d.kind].word, C.kinds[d.kind].tip, C.states[d.state], d.title, d.name, ...(d.about ? [d.about] : []), fill(C.pages, { n: d.pages }),
  ])];
}

/** What one design must draw, in the order it is drawn. @param {any} d */
function oneInOrder(d) {
  const tabs = d.pages.length > 1 ? d.pages.map((/** @type {any} */ p) => p.label) : [];
  const state = {
    serving: () => [fill(D.address, { address: d.address }), D.open],
    starting: () => [D.starting, fill(D.startingHint, { seconds: d.refresh }), D.check],
    failed: () => [D.failed, ...(d.seconds ? [fill(D.timedOut, { seconds: d.seconds })] : d.code !== null ? [fill(D.exited, { code: d.code })] : []),
      D.printed, ...(d.output.length ? d.output : [D.silent]), D.again],
    empty: () => [D.nothing, D.nothingHint],
  }[/** @type {'serving' | 'starting' | 'failed' | 'empty'} */ (d.state)]();
  return [d.title, ...tabs, ...state];
}

// The observation run draws the list but never opens a design (that starts its server), so the CSP guard (G2) sees every state of both
// pages here, with the frame and link a design page's response class grants.
test('every state of both pages is CSP-safe (G2), a design\'s frame and its own tab as its response class grants them', () => {
  for (const [i, example] of lists.entries()) assertCspSafe(drawList(example), contextOf('workbench-designs', example).origin, `list example ${i + 1}`);
  for (const [i, example] of ones.entries()) assertCspSafe(drawOne(example), contextOf('workbench-design', example).origin, `design example ${i + 1}`);
});

// Every class each state draws is one a stylesheet defines, held as the observation run holds every page it draws.
test('every class either page draws, in every state, is one a stylesheet defines (observed/rendered-classes)', () => {
  for (const [i, example] of lists.entries()) assertContract(classesSeen, { source: 'page', classes: [...renderedHookTargets(drawList(example)).classes] }, `list example ${i + 1}`);
  for (const [i, example] of ones.entries()) assertContract(classesSeen, { source: 'page', classes: [...renderedHookTargets(drawOne(example)).classes] }, `design example ${i + 1}`);
});

/** @param {string} label @param {string} text @param {string[]} parts */
function inOrder(label, text, parts) {
  let at = 0;
  for (const part of parts) {
    const found = text.indexOf(part, at);
    assert.ok(found >= 0, `${label}: the page shows "${part}" after what comes before it`);
    at = found;
  }
}

test('each page has an example of each state it branches on', () => {
  const listStates = lists.map((e) => [e.designs.available, Boolean(e.designs.items.length), Boolean(e.designs.query)].join());
  assert.equal(new Set(listStates).size, lists.length, 'each list example is its own state');
  const states = new Set(ones.map((e) => e.design.state));
  for (const state of /** @type {any} */ (contractValidator().getSchema(oneView)).schema.properties.design.properties.state.enum) assert.ok(states.has(state), `an example draws the ${state} state`);
  assert.ok(ones.some((e) => e.design.state === 'failed' && e.design.seconds) && ones.some((e) => e.design.state === 'failed' && !e.design.seconds), 'a server that timed out and one that ended');
});

for (const [i, example] of lists.entries()) {
  const label = `list example ${i + 1}`;
  test(`${label}: the data passes its contract, its context passes page-context, and the page draws its state's words in order`, () => {
    assertContract(listView, example, label);
    assertContract(pageContext, contextOf('workbench-designs', example), `${label}: the page's context`);
    inOrder(label, textOf(ownRegion(drawList(example))), listInOrder(example.designs));
  });
  test(`${label}: every word the page draws is one its copy or data declares`, () => {
    const region = textOf(ownRegion(drawList(example)));
    assert.ok(region, `${label}: the page has its own region`);
    const declared = new Set([...leaves(C), ...leaves(example), String(example.designs.items.length)].flatMap(words));
    assert.deepEqual([...new Set(words(region))].filter((word) => !declared.has(word)), [], `${label}: words drawn that no copy or example declares`);
  });
}

for (const [i, example] of ones.entries()) {
  const label = `design example ${i + 1} (${example.design.state})`;
  test(`${label}: the data passes its contract, its context passes page-context, and the page draws its state's words in order`, () => {
    assertContract(oneView, example, label);
    assertContract(pageContext, contextOf('workbench-design', example), `${label}: the page's context`);
    inOrder(label, textOf(ownRegion(drawOne(example))), oneInOrder(example.design));
  });
  test(`${label}: every word the page draws is one its copy or data declares`, () => {
    const region = textOf(ownRegion(drawOne(example)));
    assert.ok(region, `${label}: the page has its own region`);
    const declared = new Set([...leaves(C), ...leaves(example)].flatMap(words));
    assert.deepEqual([...new Set(words(region))].filter((word) => !declared.has(word)), [], `${label}: words drawn that no copy or example declares`);
  });
  test(`${label}: a served design is framed from its address, and opens in its own tab`, () => {
    const markup = ownRegion(drawOne(example));
    const frame = /<iframe\b[^>]*\ssrc="([^"]+)"/.exec(markup)?.[1];
    if (example.design.state !== 'serving') return assert.equal(frame, undefined, `${label}: nothing is framed`);
    assert.equal(frame, example.design.frame, `${label}: the frame shows the page where it is served`);
    assert.ok(frame.startsWith(`${example.design.address}/`), `${label}: the frame is under the address shown`);
    assert.match(markup, new RegExp(`<a\\b[^>]*href="${example.design.frame.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*target="_blank"`), `${label}: Open in its own tab`);
  });
}

/** One design as the host finds it, read back from a design view's example. @param {any} d */
const foundOf = (d) => ({ name: d.name, title: d.title, ...(d.about ? { about: d.about } : {}), kind: d.kind, pages: d.pages.map((/** @type {any} */ p) => (p.label === D.own ? '' : p.label)) });
/** How the host says its server stands, read back from the same. @param {any} d */
const servedOf = (d) => ({
  serving: { state: 'serving', origin: d.address },
  starting: { state: 'starting' },
  failed: { state: 'failed', output: d.output, code: d.code, ...(d.seconds ? { seconds: d.seconds } : {}) },
  empty: null,
})[/** @type {'serving' | 'starting' | 'failed' | 'empty'} */ (d.state)];

test('one design\'s view, built by the server from what each example shows, is that example exactly', () => {
  for (const example of ones) {
    const d = example.design;
    const current = d.pages.find((/** @type {any} */ p) => p.current);
    const asked = current && current.label !== D.own ? current.label : undefined;
    const built = designView(/** @type {any} */ (foundOf(d)), /** @type {any} */ (servedOf(d)), asked,
      { list: paths.designs(), href: paths.design(d.name), own: D.own, refreshSeconds: designsPolicy.start.refreshSeconds, folder: designsPolicy.folder });
    assert.deepEqual(built, d, `the ${d.state} example`);
    assertContract(oneView, { ...example, design: built }, `the built ${d.state} view`);
  }
});

test('the list\'s view, built by the server from each example\'s designs, passes its contract and draws them, searched or not', () => {
  for (const example of lists) {
    const L = example.designs;
    const designs = L.items.map((/** @type {any} */ d) => ({ name: d.name, title: d.title, ...(d.about ? { about: d.about } : {}), kind: d.kind, pages: Array.from({ length: d.pages }, (_, k) => String(k)) }));
    const stateOf = new Map(L.items.map((/** @type {any} */ d) => [d.name, d.state]));
    const opts = { href: paths.designs(), hrefOf: paths.design, available: L.available };
    for (const query of [{}, ...(L.query ? [{ q: L.query }] : []), ...(designs[0] ? [{ q: designs[0].name.toUpperCase() }] : [])]) {
      const built = designsView(designs, (d) => ({ state: stateOf.get(d.name) }), query, opts);
      assertContract(listView, { ...example, designs: built }, `the view of ${JSON.stringify(query)}`);
      assert.ok(built.items.every((d) => L.items.some((/** @type {any} */ e) => e.name === d.name)), `${JSON.stringify(query)}: only the designs found`);
      inOrder(JSON.stringify(query), textOf(ownRegion(drawList({ ...example, designs: built }))), listInOrder(built));
    }
    if (!L.query) assert.deepEqual(designsView(designs, (d) => ({ state: stateOf.get(d.name) }), {}, opts), L, 'unsearched, it is the example exactly');
  }
});
