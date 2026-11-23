// @ts-check
/**
 * The logo library held to its data (docs/testing.md rule 8; the approved design, designs/marks): each example of its view's contract is one
 * state the page branches on (a set with a logo's detail open, a search that matches nothing, nothing published, the search across every set
 * with a next page). The page is drawn from each; the data passes its contract and the page's context passes page-context; every word drawn
 * is one the library's copy or the example declares; the words each state must draw are read back from the drawing; and the markup provides
 * what the client scripts it loads declare. The view the server builds (src/server/workbench/library-admin.js) is built from the mark
 * contract's own examples and held to the same contract. Every expectation is read from the contracts' examples and the copy; nothing is typed
 * here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import render from '../../src/views/pages/workbench-library-logos.js';
import { libraryCopy as C } from '../../src/content/workbench.js';
import { fill } from '../../src/views/workbench/copy.js';
import { cmsPolicy } from '../../src/policy/cms.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { ALL_SETS } from '../../src/lib/marks.js';
import { libraryView } from '../../src/server/workbench/library-admin.js';
import { assertContract, contractId, contractValidator } from '../helpers/contracts.js';
import { HOOK_FILES, assertClientHooks, declaredHooks, renderedHookTargets, renderedHooks, selectorParts } from '../helpers/markup.js';

const view = contractId('workbench/library-logos-view.schema.json');
const pageContext = contractId('page-context.schema.json');
const schemaOf = (/** @type {string} */ file) => /** @type {any} */ (contractValidator().getSchema(contractId(file))).schema;
const examples = /** @type {any[]} */ (schemaOf('workbench/library-logos-view.schema.json').examples);
const href = workbenchPaths(endpoints.adminWorkbench).libraryLogos();

/** @param {unknown} value @returns {string[]} every string and number inside it, as text, numbers also as people read them */
const leaves = (value) => (value !== null && typeof value === 'object' ? Object.values(value).flatMap(leaves)
  : typeof value === 'number' ? [String(value), value.toLocaleString('en-US')] : typeof value === 'string' ? [value] : []);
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
/** The library's own region of a drawn page: from its heading to the dialogs that close the shell. @param {string} markup */
const ownRegion = (markup) => /<h1\b[\s\S]*?(?=<dialog\b)/.exec(markup)?.[0] ?? '';

/** The page's context, as the server hands it to the view. @param {any} data */
const contextOf = (data) => ({
  path: href, asset: (/** @type {string} */ asset) => asset, origin: 'http://127.0.0.1', data,
  page: { path: href, key: 'workbench-library-logos', title: C.page.title, description: C.page.description, sitemap: false, noindex: true },
});
/** @param {any} data */
const draw = (data) => String(render(/** @type {any} */ (contextOf(data))));

/** The hooks files of the scripts a drawn page loads. @param {string} markup */
const hooksLoadedBy = (markup) => {
  const loaded = new Set([...markup.matchAll(/<script\b[^>]*\ssrc="([^"?#]+)/g)].map((match) => match[1]));
  return HOOK_FILES.filter((file) => loaded.has(`/${declaredHooks(file).script.replace(/^public\//, '')}`));
};

/** What a state must draw, in the order it is drawn. @param {any} L */
function expectedInOrder(L) {
  const D = C.detail;
  const sets = L.sets.map((/** @type {any} */ s) => s.title);
  if (!L.sets.length) return [C.title, C.about, C.none, C.noneHint];
  const chips = L.categories.length ? [C.all, ...L.categories.map((/** @type {any} */ c) => c.label)] : [];
  const results = L.marks.length
    ? [fill(C.count, { shown: L.page.shown.toLocaleString('en-US'), total: L.page.total.toLocaleString('en-US') }), ...L.marks.map((/** @type {any} */ m) => m.title), ...(L.page.more ? [C.more] : [])]
    : [L.query ? fill(C.empty, { query: L.query }) : C.emptyCategory, C.emptyHint, ...(L.clear ? [C.clear] : [])];
  const m = L.selected;
  const detail = m ? [m.title, ...(m.category ? [m.category] : []), D.onDark, m.white ? D.onDarkWhite : D.onDarkPlate, D.reference, m.reference, D.copy,
    D.standsFor, m.standsFor.join(', '), D.source, D.kinds[m.kind], D.terms, m.terms, D.files, ...m.files.map((/** @type {any} */ f) => D.fileKinds[f.kind])] : [];
  return [C.title, C.about, ...sets, ...(L.set === ALL_SETS ? [C.allSets] : []), ...chips, ...results, ...detail];
}

test('the page has an example of each state it branches on', () => {
  const states = examples.map((e) => [Boolean(e.library.sets.length), Boolean(e.library.marks.length), Boolean(e.library.selected), Boolean(e.library.page.more), e.library.set === ALL_SETS].join());
  assert.equal(new Set(states).size, examples.length, 'each example is its own state');
  for (const [i, part] of /** @type {const} */ ([[0, 'selected'], [1, 'query'], [3, 'page']])) assert.ok(examples.some((e) => e.library[part]), `an example draws ${part} (${i})`);
});

for (const [i, example] of examples.entries()) {
  const L = example.library;
  const label = `example ${i + 1}`;

  test(`${label}: the data passes its contract, the page's context passes page-context, and the page draws its state's words in order`, () => {
    assertContract(view, example, label);
    assertContract(pageContext, contextOf(example), `${label}: the page's context`);
    const text = textOf(ownRegion(draw(example)));
    let at = 0;
    for (const part of expectedInOrder(L)) {
      const found = text.indexOf(part, at);
      assert.ok(found >= 0, `${label}: the page shows "${part}" after what comes before it`);
      at = found;
    }
  });

  test(`${label}: every word the page draws is one its copy or data declares`, () => {
    const region = textOf(ownRegion(draw(example)));
    assert.ok(region, `${label}: the page has its own region`);
    const declared = new Set([...leaves(C), ...leaves(example)].flatMap(words));
    const strangers = [...new Set(words(region))].filter((word) => !declared.has(word));
    assert.deepEqual(strangers, [], `${label}: words drawn that no copy or example declares`);
  });

  test(`${label}: every script hook the page draws is one a script it loads declares`, () => {
    const markup = draw(example);
    const declared = new Set(hooksLoadedBy(markup).flatMap((file) => {
      const { selectors, readAttrs, setAttrs } = declaredHooks(file);
      return [...[...selectors].flatMap((selector) => selectorParts(selector).attrs), ...readAttrs, ...setAttrs];
    }));
    const drawn = [...renderedHooks(ownRegion(markup)).attrs].filter((attribute) => attribute.startsWith('data-'));
    assert.deepEqual(drawn.filter((attribute) => !declared.has(attribute)), [], `${label}: the page draws a script hook no script it loads declares`);
  });
}

test('across its states, the page provides all its own script queries', () => {
  const markup = renderedHookTargets(examples.map(draw).join('\n'));
  const own = hooksLoadedBy(draw(examples[0])).filter((file) => declaredHooks(file).script === 'public/js/workbench-library.js');
  assert.equal(own.length, 1, 'the page loads the library script');
  assertClientHooks(own[0], markup);
});

test('the view the server builds from the mark contract\'s own examples passes the view contract, at each state it is asked for', () => {
  const marks = /** @type {any[]} */ (schemaOf('cms/mark.schema.json').examples);
  const titles = C.sets;
  const url = (/** @type {any} */ m, /** @type {string} */ kind) => (m.files[kind] ? `${endpoints.marks}/${m.files[kind].sha256.slice(0, 24)}${kind.startsWith('svg') ? '.svg' : '.png'}` : null);
  const base = { token: examples[0].token, nav: examples[0].nav, network: examples[0].network };
  const first = marks[0], cat = first.categories[0].category;
  for (const query of [{}, { set: marks[1].set }, { cat }, { q: 'zzzz' }, { mark: first.id }, { set: ALL_SETS, q: first.title.slice(0, 3) }, { page: '9' }, { set: 'nothing-like-it' }]) {
    const library = libraryView(marks, query, { href, titles, pageSize: cmsPolicy.marks.pageSize, url });
    assertContract(view, { ...base, library }, `the view of ${JSON.stringify(query)}`);
    const text = textOf(ownRegion(draw({ ...base, library })));
    for (const part of expectedInOrder(library)) assert.ok(text.includes(part), `${JSON.stringify(query)}: the page shows "${part}"`);
  }
  assert.deepEqual(libraryView([], {}, { href, titles, pageSize: cmsPolicy.marks.pageSize, url }).sets, [], 'nothing published: no sets');
});
