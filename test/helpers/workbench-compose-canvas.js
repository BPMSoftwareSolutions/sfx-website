// @ts-check
/**
 * The Capability Composer's canvas in the observation tests (docs/capability-composer-plan.md 7.7, CP4, CP6, CP8; screens 2, 4, 6
 * to 8, 11 to 14, 32): the canvas track's file, called by ./workbench-compose.js driveCompose.
 *
 * The story's composition with each view parameter the query contract declares (a card and a binding selected, each
 * viewpoint and altitude, one card's capability circuit in place, the outline, the findings and the trail), and the
 * toolbar's own forms as rendered (Arrange, which leaves the candidate's digest: CC2). Then every state the canvas
 * contract allows (screen 32, the states, reached through the real app): compositions seeded from the composition
 * contract's examples (a kept check that holds, read by the viewer, with the layout it was read at and a card moved
 * since, then one more moved through the outline's own form; one where a binding does not hold, read by someone named;
 * a check made for an earlier revision, so stale, with a binding no check judged; the empty composition; cards expanded
 * with their circuits and their Events read), Undo and Redo as rendered, and fixtures through the real view for what no
 * read gives in this branch (each declaration state of the drift, each binding fact, each circuit and Event absence, a
 * circuit the estate answered incomplete, a derived composition, a check not kept or unreadable). Each fixture is the
 * contract's own example, adapted.
 */
import assert from 'node:assert/strict';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { bind, refused, unbind } from '../../src/lib/composition.js';
import { noticeIn, schemaOf } from './workbench-compose.js';
import { workbenchForm } from './workbench-forms.js';

const paths = workbenchPaths(endpoints.adminWorkbench);
const compose = workbenchPolicy.compose;

/** A seeded composition's id: m and twelve characters. @param {string} tag */
const seededId = (tag) => `mcv${tag}`.padEnd(13, '0').slice(0, 13);

/** @param {import('./workbench-compose.js').ComposeDrive} c */
export async function driveCanvas(c) {
  const { b, expect, submit, story, stored, seed, views, owner } = c;
  const doc = async (/** @type {string} */ id) => (await stored()).find((x) => x.compositionId === id);
  const defs = schemaOf('workbench/compose-defs.schema.json').$defs;
  const examples = schemaOf('workbench/composition.schema.json').examples;
  const principal = owner.principalId.toLowerCase();

  // ------------------------------------------------- the story: selection, viewpoints, altitudes (screens 12, 13)
  let d = await doc(story.id);
  const [first, second] = d.candidate.cards;
  await expect(b, 'canvas: a card selected', paths.withQuery(story.path, { card: first.id }), 200);
  if (d.candidate.bindings[0]) await expect(b, 'canvas: a binding selected', paths.withQuery(story.path, { binding: d.candidate.bindings[0].id }), 200);
  for (const viewpoint of defs.viewpoint.enum) await expect(b, `canvas: viewpoint ${viewpoint}`, paths.withQuery(story.path, { viewpoint }), 200);
  for (const altitude of defs.altitude.enum) await expect(b, `canvas: altitude ${altitude}`, paths.withQuery(story.path, { altitude }), 200);
  // One altitude in on a card whose circuit its catalog row offers (read with the owner's bearer), and the same card
  // in the Contracts viewpoint, a binding selected, the outline open.
  await expect(b, 'canvas: a capability circuit, in place', paths.withQuery(story.path, { altitude: 'capability', card: second.id }), 200);
  await expect(b, 'canvas: detailed circuits, contracts viewpoint', paths.withQuery(story.path, { altitude: 'detail', card: second.id, viewpoint: 'contracts' }), 200);
  await expect(b, 'canvas: providers viewpoint at the circuit domain', paths.withQuery(story.path, { viewpoint: 'providers', altitude: 'domain' }), 200);
  await expect(b, 'canvas: the outline', paths.withQuery(story.path, { outline: '1' }), 200);
  await expect(b, 'canvas: the findings', paths.withQuery(story.path, { inspect: 'findings' }), 200);
  await expect(b, 'canvas: the trail', paths.withQuery(story.path, { inspect: 'trail' }), 200);

  // ------------------------------------------------- the toolbar's forms: Arrange is layout, never meaning (CC2)
  const page = await expect(b, 'canvas: the story, for its toolbar', story.path, 200);
  const arranged = await submit(b, 'canvas: arrange', page, story.path, { intent: 'compose-arrange' });
  assert.equal(noticeIn(arranged.location), 'cards-arranged', 'Arrange lays the cards out');
  const after = await doc(story.id);
  assert.equal(after.candidate.digest, d.candidate.digest, 'arranging changes the layout, never the candidate (CC2)');
  assert.equal(after.layout.revision, d.layout.revision + 1, 'arranging is a layout revision');
  assert.equal(after.candidate.cards.length, 3, 'the story keeps its three cards');

  // ------------------------------------------------- seeded: the states only a kept check reaches (screens 7, 8)
  const owned = (/** @type {any} */ example, /** @type {string} */ tag) => {
    const x = structuredClone(example);
    x.compositionId = seededId(tag);
    x.principalId = principal;
    x.id = `p${principal.replace(/-/g, '')}.${x.compositionId}`;
    delete x.conversationId;
    return x;
  };
  // Holds: the kept check is for the candidate as it stands, read by the viewer, admissible as answered; the example
  // keeps the layout it was read at, and one card has moved since (6.7: layout only).
  const holds = owned(examples[1], 'holds');
  holds.check.readBy = principal;
  delete holds.check.readByName;
  assert.ok(holds.checkedLayout, "the composition contract's checked example keeps the layout its check was read at");
  // Does not hold: one binding answered false, not admissible, read by a person the check names.
  const fails = owned(examples[1], 'fails');
  fails.check.answer.bindings[fails.check.answer.bindings.length - 1].holds = false;
  fails.check.answer.admissible = false;
  // Stale: the candidate changed after the check (one binding unbound, another drawn), each revision made by the
  // composition module so its digest stays true; read by a person the check does not name.
  const stale = owned(examples[1], 'stale');
  delete stale.check.readByName;
  const gone = stale.candidate.bindings[stale.candidate.bindings.length - 1];
  const unbound = unbind(stale.candidate, gone.id);
  assert.ok(!refused(unbound), 'the stale fixture unbinds a binding');
  const redrawn = bind(/** @type {any} */ (unbound), { id: `b${stale.counters.binding + 1}`, from: gone.from, to: gone.to }, compose.roles, { cardsMax: compose.cardsMax, bindingsMax: compose.bindingsMax });
  assert.ok(!refused(redrawn), 'the stale fixture draws a binding no check judged');
  stale.candidate = redrawn;
  stale.counters.binding += 1;
  // Expanded: cards drawn with their capability circuits, read with the viewer's bearer (screen 11).
  const expanded = owned(examples[0], 'expand');
  expanded.layout.expanded = expanded.candidate.cards.slice(0, 2).map((/** @type {any} */ x) => x.id);
  // The empty composition (screen 2).
  const empty = owned(examples[2], 'empty');
  for (const x of [holds, fails, stale, expanded, empty]) await seed(x);

  for (const [label, x] of /** @type {[string, any][]} */ ([['holds', holds], ['does not hold', fails], ['stale', stale]])) {
    const at = paths.composition(x.compositionId);
    await expect(b, `canvas: a kept check, ${label}`, at, 200);
    await expect(b, `canvas: a kept check, ${label}, a binding selected`, paths.withQuery(at, { binding: x.candidate.bindings[0].id }), 200);
    await expect(b, `canvas: a kept check, ${label}, contracts viewpoint`, paths.withQuery(at, { viewpoint: 'contracts' }), 200);
  }
  // Another card moved under the kept check, through the outline's own move form: layout only (CC2), so the check
  // still stands for the candidate, and the strip counts both cards moved since it was read (6.7).
  const holdsAt = paths.composition(holds.compositionId);
  const there = await expect(b, 'canvas: a kept check, one card moved since it was read', holdsAt, 200);
  const mover = holds.layout.positions.find((/** @type {any} */ p) => !holds.checkedLayout.positions.some((/** @type {any} */ q) => q.card === p.card && (q.x !== p.x || q.y !== p.y)));
  const nudged = await submit(b, 'canvas: move a card under the kept check', there, holdsAt, { intent: 'compose-move', card: mover.card }, { set: { x: String(mover.x + 1), y: String(mover.y) } });
  assert.equal(noticeIn(nudged.location), 'card-moved', 'the card moves');
  assert.equal((await doc(holds.compositionId)).candidate.digest, holds.candidate.digest, 'a move leaves the candidate, so the kept check still stands for it (CC2)');
  const deeper = paths.composition(expanded.compositionId);
  await expect(b, 'canvas: cards expanded, their circuits read', deeper, 200);
  await expect(b, 'canvas: cards expanded, read again from the cache', paths.withQuery(deeper, { altitude: 'detail', card: expanded.candidate.cards[2].id }), 200);
  const blank = await expect(b, 'canvas: the empty composition', paths.composition(empty.compositionId), 200);
  assert.equal(workbenchForm(blank.text, paths.composition(empty.compositionId), { intent: 'compose-arrange' }), null, 'an empty canvas has nothing to arrange');
  assert.equal(workbenchForm(blank.text, paths.composition(empty.compositionId), { intent: 'compose-undo' }), null, 'a composition with no history has nothing to undo');

  // ------------------------------------------------- Undo and Redo as rendered, on the story's own kept history (the
  // edits track answers them): whatever Undo takes back, Redo returns, so the story's meaning ends as it was.
  const before = await doc(story.id);
  const undone = await submit(b, 'canvas: undo', await expect(b, 'canvas: the story, with its history', story.path, 200), story.path, { intent: 'compose-undo', at: String(before.candidate.revision) });
  if (workbenchForm(undone.page.text, story.path, { intent: 'compose-redo' })) await submit(b, 'canvas: redo', undone.page, story.path, { intent: 'compose-redo' });
  assert.equal((await doc(story.id)).candidate.digest, before.candidate.digest, 'Undo then Redo leaves the story meaning what it meant');

  // ------------------------------------------------- fixtures: the states no read gives here, through the real view
  const canvasDefs = schemaOf('workbench/compose/canvas.schema.json').$defs;
  const base = structuredClone(canvasDefs.canvas.examples[0]);
  const [k1, k2] = base.cards;
  /** A card as the second example has it, at a place, with a declaration and, expanded, its circuit and its Event. */
  const card = (/** @type {string} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {any} */ declaration, /** @type {any} */ circuit, /** @type {any} */ event) => ({
    ...structuredClone(k2),
    id,
    x,
    y,
    declaration,
    ...(circuit ? { circuit, event } : {}),
  });
  const read = k1.circuit;
  const named = k1.event;
  // Each circuit and Event state (3.5): read (more items than shown, more scenarios than named), unavailable, no
  // session, sign-in off, and a circuit read for another revision that the estate answered incomplete, whose Event
  // named no scenario.
  const cards = [
    { ...k1, circuit: { ...read, more: compose.circuitItemsShown }, event: { ...named, more: 2 } },
    card('c2', 17, 4, { state: 'newer', digest: k2.declaration.digest }, { state: 'unavailable' }, { state: 'unavailable' }),
    card('c3', 33, 1, { state: 'gone' }, { state: 'needs-identity' }, { state: 'needs-identity' }),
    card('c4', 33, 26, { state: 'unreadable' }, { state: 'disabled' }, { state: 'disabled' }),
    card('c5', 17, 26, { state: 'current' }, { ...read, pinned: false, incomplete: true }, { state: 'none' }),
  ];
  // A connector's ends are a card's first product and another's first input: the frame never compares them (CC4).
  const end = (/** @type {any} */ x, /** @type {'products'|'inputs'} */ side) => ({ card: x.id, role: x[side][0].role, contractId: x[side][0].contractId });
  const wire = (/** @type {number} */ n, /** @type {any} */ from, /** @type {any} */ to, /** @type {any} */ fact) => ({ id: `b${n}`, from: end(from, 'products'), to: end(to, 'inputs'), ...fact });
  const bindings = [
    wire(1, cards[0], cards[1], { state: 'checked', holds: true }),
    wire(2, cards[0], cards[2], { state: 'checked', holds: false }),
    wire(3, cards[0], cards[3], { state: 'stale', was: { holds: true, revision: 6 } }),
    wire(4, cards[1], cards[2], { state: 'stale', was: { holds: false, revision: 6 } }),
    wire(5, cards[1], cards[3], { state: 'unchecked' }),
    wire(6, cards[2], cards[3], { state: 'unavailable' }),
    wire(7, cards[1], cards[4], { state: 'not-published' }),
  ];
  const every = { ...base, compositionId: story.id, cards, bindings, selection: { card: 'c2' } };
  const status = structuredClone(canvasDefs.status.examples[0]);
  const derived = { assemblyId: 'assembly-1', revision: 3 };
  /** @type {[string, Record<string, unknown>][]} */
  const fixtures = [
    ['every declaration, binding fact and circuit state; not checked yet; derived', { canvas: every, status: { ...status, basis: derived, check: { state: 'none' } } }],
    ['the same in the Contracts viewpoint, one card in; the check unreadable', { canvas: { ...every, viewpoint: { key: 'contracts', state: 'ok' }, altitude: { key: 'capability', state: 'ok', card: 'c3' }, selection: { binding: 'b2' } }, status: { ...status, check: { state: 'unavailable' } } }],
    ['detailed circuits, a card at the origin, a check kept by the viewer and current', { canvas: { ...every, cards: cards.map((x) => (x.id === 'c1' ? { ...x, x: 0, y: 0 } : x)), altitude: { key: 'detail', state: 'ok', card: 'c1' } }, status }],
  ];
  for (const [label, data] of fixtures) {
    views.set({ label: `canvas: ${label}`, key: 'workbench-compose', data });
    await expect(b, `canvas fixture: ${label}`, story.path, 200);
  }
  views.set(null);
  assert.equal((await doc(story.id)).candidate.cards.length, 3, 'the story keeps its three cards for the tracks after this one');
}
