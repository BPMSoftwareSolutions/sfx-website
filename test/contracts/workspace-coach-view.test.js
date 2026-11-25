// @ts-check
/**
 * The workspace coach's panel held to its data (docs/testing.md rule 8): each example of the `coach` member of
 * workbench/workspace-view is one state the panel branches on (sign in, ready, a turn running, answered with a proposal,
 * refused, explained, stopped, the hourly limit). The panel is drawn from each example; the data passes its contract, every
 * word drawn is one the policy's panel and role words or the example declares, the words each turn must show are read back
 * from the drawing in the order they are drawn, every control posts through a shell the page draws and the fields a post
 * carries pass the input contract of its intent, every popup a guide names is drawn, and every class drawn is styled. The page
 * is drawn once with the coach to hold that the coach stands in the right panel and its shells after the page's own form.
 * Every expectation is read from the contract's examples, the policy and the input contracts; nothing is typed here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CONTRACTS_DIR } from '../../scripts/contracts/lib.mjs';
import { learningWorkspacePlacements, workspaceCoachPolicy, workspaceCoaches } from '../../src/policy/workspace.js';
import { coachView, word, SHELLS } from '../../src/views/workbench/workspace-coach.js';
import { ui } from '../../src/views/workbench/copy.js';
import render from '../../src/views/pages/workbench-learning-workspace.js';
import { assertContract, contractId, contractValidator, exampleOf } from '../helpers/contracts.js';
import { renderedClasses } from '../helpers/markup.js';

const view = contractId('workbench/workspace-view.schema.json');
const examples = /** @type {any[]} */ (/** @type {any} */ (contractValidator().getSchema(view)).schema.$defs.coach.examples);
const styled = new Set(JSON.parse(fs.readFileSync(path.join(CONTRACTS_DIR, 'generated/css-classes.json'), 'utf8')).enum);
const input = {
  ask: contractId('workbench/input/coach-ask.schema.json'),
  pick: contractId('workbench/input/coach-ask.schema.json'),
  run: contractId('workbench/input/coach-run.schema.json'),
  fresh: contractId('workbench/input/coach-new.schema.json'),
};
/** A form key is a signed string of the identity contract's own bound; the panel only carries it. */
const token = 'k'.repeat(/** @type {any} */ (contractValidator().getSchema('https://www.sidefx.io/contracts/identity/defs/v1.json#/$defs/formToken')).schema.maxLength / 4);

/** @param {unknown} value @returns {string[]} every string and number inside it, as text */
const leaves = (value) => (value !== null && typeof value === 'object' ? Object.values(value).flatMap(leaves) : value === undefined || typeof value === 'boolean' ? [] : [String(value)]);
/** @param {string} text */
const words = (text) => text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** @param {string} markup the rendered panel, as the text a person reads */
const textOf = (markup) => markup
  .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|#39);/gi, (_, name) => {
    const named = /** @type {Record<string, string>} */ ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[name.toLowerCase()];
    return named ?? String.fromCodePoint(name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1)));
  })
  .replace(/\s+/g, ' ')
  .trim();
/** @param {any} example */
const draw = (example) => coachView(example, { token });
/** @param {any} example */
const stateOf = (example) => `${example.state}${example.turns.length ? `: ${example.turns.map((/** @type {any} */ t) => t.state).join(', ')}` : ''}`;

test('the contract has an example of every state the panel branches on, and of every turn state', () => {
  const states = /** @type {any} */ (contractValidator().getSchema(view)).schema.$defs.coach.properties;
  for (const state of states.state.enum) assert.ok(examples.some((example) => example.state === state), `an example is in the ${state} state`);
  // A turn whose explain station is running has no example of its own: it is derived from an explained one, below.
  for (const state of states.turns.items.properties.state.enum.filter((/** @type {string} */ s) => s !== 'explaining')) {
    assert.ok(examples.some((example) => example.turns.some((/** @type {any} */ turn) => turn.state === state)), `an example holds a ${state} turn`);
  }
});

for (const example of examples) {
  const name = stateOf(example);

  test(`${name}: the data passes its contract and the panel draws its words in order`, () => {
    assertContract(`${view}#/$defs/coach`, example, `the ${name} example`);
    const text = textOf(String(draw(example).panel));
    let at = text.indexOf(word('panel.label'));
    assert.ok(at >= 0, `${name}: the panel is headed`);
    const go = (/** @type {string} */ part, /** @type {string} */ what) => {
      const found = text.indexOf(part, at);
      assert.ok(found >= 0, `${name}: the panel shows ${what} "${part}" after what precedes it`);
      at = found;
    };
    const g = example.goal;
    go(word('goal.now', { label: g.label, now: g.now.toLocaleString('en-US', { maximumFractionDigits: 6 }), max: g.max.toLocaleString('en-US', { maximumFractionDigits: 6 }) }), 'the goal');
    go(word('holds.chip'), 'what the goal holds');
    if (example.state === 'sign-in') {
      go(word('state.signIn'), 'the sign-in word');
      go(word('state.signInAction'), 'the sign-in action');
    }
    if (example.state === 'limit') go(word('state.limit', { n: example.limit.count, time: example.limit.next }), 'the limit');
    if (example.state === 'running') {
      go(word('state.running', { n: example.turns.find((/** @type {any} */ t) => t.state === 'running' || t.state === 'explaining')?.n ?? example.turns.length, seconds: workspaceCoachPolicy.model.wait }), 'the running word');
      go(ui.progress.check, 'the manual status check');
    }
    if (example.state !== 'sign-in') {
      for (const starter of example.starters) go(starter.label, 'the starter');
      go(word('ask.button'), 'the ask button');
    }
    const shown = example.turns.slice(-workspaceCoachPolicy.limits.turnsShown);
    for (const turn of shown) {
      go(turn.question, `turn ${turn.n}'s question`);
      const sentBack = (/** @type {string} */ station) => { for (const run of turn.runs.filter((/** @type {any} */ r) => r.station === station)) for (const finding of run.findings) go(word('runs.sentBack', { finding }), `a finding the ${station} station sent back`); };
      sentBack('answer');
      if (turn.answer) {
        go(word('answer.title'), 'the answer');
        go(turn.answer.notice.text, 'what the coach noticed');
        for (const ref of turn.answer.notice.refs) go(ref.label, 'a name the coach cited');
        go(turn.answer.try, 'what to try');
        go(turn.answer.watch, 'what to watch');
      }
      if (turn.proposal) {
        go(word('proposal.title'), 'the proposal');
        go(turn.proposal.hypothesis, 'the hypothesis');
        for (const change of turn.proposal.changes) go(word('change.row', { label: change.label, from: String(change.from), to: String(change.to) }), 'a change');
        for (const success of turn.proposal.success) go(success.words, 'a success criterion');
        if (turn.run) go(word('action.run'), 'the run action');
      }
      if (turn.state === 'refused') for (const finding of turn.result.findings) go(finding, 'a refusal finding');
      if (turn.result?.accepted) {
        go(word('result.title'), 'the result');
        for (const moved of turn.result.moved) go(moved.label, 'a value that moved');
      }
      sentBack('explain');
      if (turn.explanation) {
        go(word('explanation.title'), 'the explanation');
        go(turn.explanation.lesson, 'the lesson');
        for (const moved of turn.explanation.moved) go(moved.why, 'why a value moved');
        go(turn.explanation.next.question, 'the next question');
      }
      if (turn.stop) {
        go(word('stop.at', { station: word(`station.${turn.stop.station}`), why: word(`stop.${turn.stop.state}`) }), 'where the turn stopped');
        for (const finding of turn.stop.findings) go(finding, 'a finding at the stop');
      }
    }
    if (shown.length < example.turns.length) assert.ok(!text.includes(example.turns[0].question) || shown.includes(example.turns[0]), `${name}: a turn past the limit is not drawn`);
  });

  test(`${name}: every word the panel draws is one the policy or the data declares`, () => {
    const text = textOf(String(draw(example).panel));
    const declared = new Set([...leaves(workspaceCoachPolicy.panel), ...leaves(workspaceCoachPolicy.roles), ui.progress.check, ...leaves(example)].flatMap(words));
    const strangers = [...new Set(words(text))].filter((w) => !/^\p{N}+$/u.test(w) && !declared.has(w));
    assert.deepEqual(strangers, [], `${name}: words drawn that no panel word, role word or example declares`);
  });

  test(`${name}: every control posts through a shell the page draws, and its fields pass the contract of its intent`, () => {
    const { panel, shells } = draw(example);
    const markup = String(panel);
    assert.doesNotMatch(markup, /<form\b/, `${name}: the panel holds no form, for the page's own form holds it`);
    const shellIds = [...String(shells).matchAll(/<form\b[^>]*\sid="([^"]+)"[^>]*\smethod="post"/g)].map((m) => m[1]);
    assert.deepEqual(shellIds.length > 0, example.state !== 'sign-in', `${name}: shells are drawn when the person can post, and only then`);
    const controls = [...markup.matchAll(/<(input|textarea|select|button)\b([^>]*)>/g)].map((m) => ({ tag: m[1], attrs: m[2] }));
    for (const control of controls) {
      const owner = /\sform="([^"]+)"/.exec(control.attrs)?.[1];
      assert.ok(owner, `${name}: a ${control.tag} names its shell`);
      assert.ok(shellIds.includes(/** @type {string} */ (owner)), `${name}: ${owner} is a shell the page draws`);
    }
    for (const [purpose, shell] of Object.entries(SHELLS)) {
      const mine = controls.filter((c) => new RegExp(`\\sform="${shell}"`).test(c.attrs));
      if (!mine.length) continue;
      /** @type {Record<string, string>} */
      const fields = {};
      for (const c of mine.filter((x) => x.tag === 'input')) fields[/** @type {string} */ (/\sname="([^"]+)"/.exec(c.attrs)?.[1])] = /** @type {string} */ (/\svalue="([^"]*)"/.exec(c.attrs)?.[1]).replace(/&amp;/g, '&');
      // What the person adds: a question typed, or the one a button carries; the turn a run button carries.
      const submitters = mine.filter((x) => x.tag === 'button');
      assert.ok(submitters.length, `${name}: ${shell} has a button that posts it`);
      for (const submitter of submitters) {
        const post = { ...fields };
        const named = /\sname="([^"]+)"/.exec(submitter.attrs)?.[1];
        const value = /\svalue="([^"]*)"/.exec(submitter.attrs)?.[1];
        if (named) post[named] = /** @type {string} */ (value).replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
        if (purpose === 'ask' && !post.question) post.question = example.starters[0].ask;
        assertContract(/** @type {string} */ (/** @type {any} */ (input)[purpose]), post, `${name}: the fields ${shell} posts`);
      }
    }
  });

  test(`${name}: every guide's popup is drawn, and every class drawn is styled`, () => {
    const markup = String(draw(example).panel);
    for (const m of markup.matchAll(/aria-describedby="([^"]+)"/g)) assert.match(markup, new RegExp(`<span class="ws-coach-pop" role="tooltip" id="${m[1]}">`), `${name}: the popup ${m[1]} is drawn`);
    assert.deepEqual([...renderedClasses(markup)].filter((c) => !styled.has(c)), [], `${name}: classes drawn that no stylesheet styles`);
    assert.equal(new Set([...markup.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])).size, [...markup.matchAll(/\sid="([^"]+)"/g)].length, `${name}: ids are unique`);
  });
}

test('a turn whose explain station is running draws its result and the explain runs, and the explanation not yet', () => {
  // No example holds this state: it is the explained example as it stood before its explanation landed.
  const source = examples.find((e) => e.turns.length === 1 && e.turns[0].state === 'explained');
  assert.ok(source, 'an example holds one explained turn');
  const { explanation, links, ...before } = source.turns[0];
  const example = { ...source, state: 'running', turns: [{ ...before, state: 'explaining', runs: before.runs.map((/** @type {any} */ r) => (r.station === 'explain' ? { ...r, state: 'running', findings: [] } : r)) }], form: source.form };
  assertContract(`${view}#/$defs/coach`, example, 'the derived explaining example');
  const markup = String(draw(example).panel);
  assert.match(markup, /data-turn-state="explaining"/, 'the turn says its state');
  assert.match(markup, new RegExp(`id="coach-result-${before.n}"`), 'the result is drawn');
  assert.doesNotMatch(markup, /id="coach-explanation-/, 'the explanation is not');
  assert.equal(markup.match(/data-run-state="running"/g)?.length, before.runs.filter((/** @type {any} */ r) => r.station === 'explain').length, 'each explain run is drawn running');
  assert.ok(explanation && links, 'what was taken away was there');
});

test('the turns of a person who is running or limited cannot post, and a turn that can run offers it as its own button', () => {
  for (const example of examples.filter((e) => e.state === 'running' || e.state === 'limit')) {
    const markup = String(draw(example).panel);
    for (const m of markup.matchAll(/<(button|textarea|select)\b([^>]*)>/g)) assert.match(m[2], /\sdisabled/, `${stateOf(example)}: a ${m[1]} is disabled`);
  }
  const answered = examples.find((e) => e.turns.some((/** @type {any} */ t) => t.run));
  assert.ok(answered, 'an example offers a run');
  const turn = answered.turns.find((/** @type {any} */ t) => t.run);
  const markup = String(draw(answered).panel);
  assert.match(markup, new RegExp(`form="${SHELLS.run}" formaction="${turn.run.action}" name="turn" value="${turn.run.turn}"`), 'the run button carries its turn and its address');
});

test('the page draws the coach at the top of its right panel and its shells after its own form', () => {
  const [route, placement] = [...learningWorkspacePlacements].find(([, p]) => Object.hasOwn(workspaceCoaches, p.placement.workspace)) ?? [];
  assert.ok(route, 'a workspace placement has a coach');
  const coach = examples.find((e) => e.state === 'ready' && e.turns.some((/** @type {any} */ t) => t.run));
  const model = workspaceCoachPolicy.model;
  const data = {
    project: exampleOf('https://www.sidefx.io/contracts/workbench/learning-view/v12.json#/$defs/project'),
    workspace: route,
    inputs: {},
    nav: exampleOf('https://www.sidefx.io/contracts/workbench/view/v19.json#/$defs/nav'),
    network: { state: 'unknown', capability: model.capabilityId, namespace: model.namespaceId },
    token, coach,
  };
  assertContract(view, data, 'the page data');
  const page = String(render(/** @type {any} */ ({ path: '/', asset: (/** @type {string} */ a) => a, origin: 'http://127.0.0.1', data })));
  const right = /<div class="ws-panel-body" data-ws-panel-body="right">([\s\S]*?)<\/div>\s*<\/details>/.exec(page)?.[1] ?? '';
  assert.ok(right.trimStart().startsWith('<section class="ws-coach" id="coach"'), 'the coach is the first thing in the right panel');
  assert.ok(page.indexOf(`id="${SHELLS.ask}"`) > page.indexOf('data-ws-split'), 'the shells come after the opening of the page form');
  const split = page.slice(page.indexOf('<form class="ws-split"'), page.indexOf('</form>', page.indexOf('<form class="ws-split"')));
  assert.doesNotMatch(split.slice(split.indexOf('data-ws-split') + 1), /<form\b/, 'no form inside the page form');
  assert.equal(page.match(new RegExp(`id="${SHELLS.run}"`, 'g'))?.length, 1, 'each shell is drawn once');
  assert.ok(placement, 'the placement is the coached workspace');
});
