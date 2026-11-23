// @ts-check
/**
 * The Scene Builder page held to its data (docs/testing.md rule 8): each example of the view's contract is one state the page
 * branches on that needs no landed scene (the landed world and pattern scenes have their own checks). The page is drawn from
 * each example; the data passes its contract, every word drawn is one the data declares (the page's copy, the example, the
 * policy's limits), the words each state and each call must draw are read back from the drawing, and the markup provides what the
 * client scripts it loads declare. Every expectation is read from the contract's examples, the copy and the policy; nothing is
 * typed here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadData } from '../../src/lib/data.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { fill } from '../../src/views/workbench/copy.js';
import { libraryCopy } from '../../src/content/workbench.js';
import render from '../../src/views/pages/workbench-learning-scene-builder.js';
import { assertContract, contractId, contractValidator } from '../helpers/contracts.js';
import { HOOK_FILES, assertClientHooks, declaredHooks, renderedHookTargets, renderedHooks, selectorParts } from '../helpers/markup.js';

const view = contractId('workbench/learning-scene-builder-view.schema.json');
const copy = loadData('content/workbench-learning-scene-builder.json');
const examples = /** @type {any[]} */ (/** @type {any} */ (contractValidator().getSchema(view)).schema.examples);

/** @param {unknown} value @returns {string[]} every string and number inside it, as text */
const leaves = (value) => (value !== null && typeof value === 'object' ? Object.values(value).flatMap(leaves) : value === undefined || typeof value === 'boolean' ? [] : [String(value)]);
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

/** @param {string} markup the builder's own region of a drawn page: from its heading to the dialogs that close the shell */
const ownRegion = (markup) => /<h1\b[\s\S]*?(?=<dialog\b)/.exec(markup)?.[0] ?? '';

/** @param {any} example the page, drawn from the example's data */
const draw = (example) => String(render(/** @type {any} */ ({ path: example.builder.href, asset: (/** @type {string} */ asset) => asset, origin: 'http://127.0.0.1', data: example })));

/** @param {string} markup the hooks files of the scripts a drawn page loads */
const hooksLoadedBy = (markup) => {
  const loaded = new Set([...markup.matchAll(/<script\b[^>]*\ssrc="([^"?#]+)/g)].map((match) => match[1]));
  return HOOK_FILES.filter((file) => loaded.has(`/${declaredHooks(file).script.replace(/^public\//, '')}`));
};
/** The scripts every example loads: the shell's own. */
const shell = new Set(examples.map((example) => hooksLoadedBy(draw(example))).reduce((all, files) => all.filter((file) => files.includes(file))));

/**
 * The words the builder's own region of a drawn page must show, in the order they are drawn.
 * @param {any} example
 */
function expectedInOrder(example) {
  const { builder } = example;
  const status = copy.states[builder.state];
  const max = workbenchPolicy.limits.objectiveMaxChars;
  return [
    fill(status.message, { max }),
    ...(builder.detail ? [builder.detail] : []),
    ...(builder.findings ?? []),
    ...(builder.providers ? [builder.providers.join(', ')] : []),
    ...(builder.reuses ? [fill(copy.reuses, { n: builder.reuses })] : []),
  ];
}

test('the page has an example of each state it branches on without a landed scene', () => {
  assert.equal(new Set(examples.map((example) => example.builder.state)).size, examples.length, 'each example is its own state');
  for (const example of examples) assert.ok(copy.states[example.builder.state], `the copy words the state of the ${example.builder.state} example`);
});

for (const example of examples) {
  const { builder } = example;

  test(`${builder.state}: the data passes its contract and the page draws its state's words from the copy and the data`, () => {
    assertContract(view, example, `the ${builder.state} example`);
    const text = textOf(draw(example));
    const status = copy.states[builder.state];

    // The status is its title then its message, filled from the policy's limit.
    const title = text.indexOf(status.title);
    assert.ok(title >= 0, `${builder.state}: the page shows the state's title`);
    const message = text.indexOf(fill(status.message, { max: workbenchPolicy.limits.objectiveMaxChars }), title);
    assert.ok(message >= 0, `${builder.state}: the page shows the state's message after its title`);

    // Everything the data adds to the state follows it, in the order it is drawn.
    let at = message;
    for (const part of expectedInOrder(example)) {
      const found = text.indexOf(part, at);
      assert.ok(found >= 0, `${builder.state}: the page shows "${part}" after the state's message`);
      at = found;
    }
    for (const item of builder.history ?? []) {
      assert.ok(text.includes(item.title), `${builder.state}: the page lists "${item.title}"`);
      assert.ok(text.includes(copy.states[item.state].title), `${builder.state}: the page words the state of "${item.title}" from the copy`);
    }

    // Each call is its station, capability and state, then its reason, refusal, reuse and findings, in the order it is drawn.
    let callAt = text.indexOf(copy.calls);
    assert.equal(callAt >= 0, Boolean(builder.calls?.length), `${builder.state}: the page heads its calls when it has some, and only then`);
    for (const call of builder.calls ?? []) {
      /** @type {string[]} */
      const drawn = [
        copy.stations[call.station], call.capabilityId, copy.callStates[call.state],
        ...(call.reason ? [copy.reasons[call.reason]] : []),
        ...(call.refusal ? [`${call.refusal.status} ${call.refusal.code}`] : []),
        ...(call.reusedFrom ? [copy.reused] : []),
        ...(call.findings ?? []),
        ...(call.runId ? [call.runId] : []),
      ];
      for (const part of drawn) {
        assert.ok(part, `${builder.state}: the copy words call ${call.id}`);
        const found = text.indexOf(part, callAt);
        assert.ok(found >= 0, `${builder.state}: call ${call.id} shows "${part}"`);
        callAt = found;
      }
    }
  });

  test(`${builder.state}: every word the page draws is one its copy, data or policy declares`, () => {
    const region = textOf(ownRegion(draw(example)));
    assert.ok(region, `${builder.state}: the page has its own region`);
    // Insert a logo, over the description, draws the library's own words (content/workbench-library picker).
    const declared = new Set([...leaves(copy), ...leaves(example), ...leaves(workbenchPolicy.limits), ...leaves(libraryCopy.picker)].flatMap(words));
    const strangers = [...new Set(words(region))].filter((word) => !declared.has(word));
    assert.deepEqual(strangers, [], `${builder.state}: words drawn that no copy, example or limit declares`);
  });

  test(`${builder.state}: the form carries the policy's limit and the markup provides what its scripts declare`, () => {
    const markup = draw(example);
    assert.match(markup, new RegExp(`<textarea[^>]* maxlength="${workbenchPolicy.limits.objectiveMaxChars}"`), `${builder.state}: the description is held to the policy's limit`);
    const targets = renderedHookTargets(markup);
    // A script only this page loads is held to the whole of its declaration. The shell's scripts serve every page, so no one page
    // provides all they query (the observation run holds those); what this page draws for them is what they declare.
    for (const file of hooksLoadedBy(markup).filter((hooks) => !shell.has(hooks))) assertClientHooks(file, targets);
    const declared = new Set(hooksLoadedBy(markup).flatMap((file) => {
      const { selectors, readAttrs, setAttrs } = declaredHooks(file);
      return [...[...selectors].flatMap((selector) => selectorParts(selector).attrs), ...readAttrs, ...setAttrs];
    }));
    const drawn = [...renderedHooks(ownRegion(markup)).attrs].filter((attribute) => attribute.startsWith('data-'));
    assert.deepEqual(drawn.filter((attribute) => !declared.has(attribute)), [], `${builder.state}: the page draws a script hook no script it loads declares`);
  });
}
