// @ts-check
/**
 * The Spatial view's markup holds everything public/js/workbench-estate.js looks up, derived from the view data the page carries
 * (contracts/ui/workbench-estate-hooks.json names the selectors; the script throws on a part the server did not draw). For a scene's
 * view data it names what the page must draw, one of each, and asserts the page draws exactly that: a pill for every card and every
 * operation of a read circuit, a leader and a tip for each of those parts, a plate label for each card that holds others, a tag for each
 * port, a tag for each link the run named, the player whenever a circuit is read (its text steps one to each of the run's flow steps), the
 * tools the policy names (the camera's views among them). Every part of the player is drawn by the one condition the server draws it
 * by. Used by the compose observation tests on every Spatial page it draws, and before a push, without an observation run, by test/contracts/workbench-estate.test.js
 * on the view contract's example in each state the player is drawn by.
 */
import assert from 'node:assert/strict';
import { estateSettings } from '../../src/policy/workbench-estate.js';

/** The values of one data attribute, in page order. @param {string} html @param {string} attr */
const valuesOf = (html, attr) => [...html.matchAll(new RegExp(`\\sdata-ee-${attr}="([^"]*)"`, 'g'))].map((m) => m[1]);

/**
 * @param {string} html the page @param {any} view the scene's view data (ctx.data.spatial) @param {string} label
 */
export function assertSceneMarkup(html, view, label) {
  /** @param {string} what @param {string[]} got @param {string[]} want */
  const same = (what, got, want) => assert.deepEqual([...got].sort(), [...want].sort(), `${label}: the page draws exactly the ${what} the scene names`);
  const parts = view.cards.flatMap((/** @type {any} */ c) => [c.id, ...(c.circuit.scenarios ?? []).flatMap((/** @type {any} */ s) => s.operations.map((/** @type {any} */ o) => `${c.id}:${o.id}`))]);
  same('pills', valuesOf(html, 'part'), parts);
  same('leaders', valuesOf(html, 'leader'), parts);
  same('tips', valuesOf(html, 'tip'), parts);
  same('plate labels', valuesOf(html, 'plate'), [...new Set(view.cards.map((/** @type {any} */ c) => c.within).filter(Boolean))]);
  same('port tags', valuesOf(html, 'port'), view.cards.flatMap((/** @type {any} */ c) => c.ports.map((/** @type {any} */ p) => `${c.id}.${p.id}`)));
  same('link tags', valuesOf(html, 'link'), view.links.filter((/** @type {any} */ l) => l.label).map((/** @type {any} */ l) => l.id));
  same('tools', valuesOf(html, 'tool'), estateSettings.tools.map((/** @type {any} */ t) => t.id));
  const played = view.cards.some((/** @type {any} */ c) => c.circuit.state === 'read');
  same('player buttons', valuesOf(html, 'step'), played ? ['play', 'restart'] : []);
  assert.equal(valuesOf(html, 'count').length, played ? 1 : 0, `${label}: the step count is drawn with the player`);
  const steps = /<ol class="ee-steps">([\s\S]*?)<\/ol>/.exec(html)?.[1];
  assert.equal(steps === undefined ? 0 : (steps.match(/<li>/g) ?? []).length, played && view.flow ? view.flow.steps.length : 0, `${label}: one text step to each step of the flow, drawn with the player`);
  assert.equal((html.match(/class="ee-status"/g) ?? []).length, played ? 1 : 0, `${label}: the status line is drawn with the player`);
}
