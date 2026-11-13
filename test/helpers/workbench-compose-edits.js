// @ts-check
/**
 * The Capability Composer's edits in the crawls (docs/capability-composer-plan.md 7.5, CP4, CP7; screens 4 to 6, 9,
 * 14, 15): the edits track's file, called by ./workbench-compose.js driveCompose.
 * Scaffold of the foundation: each edit posted in its contract's shape with the page's token (move, arrange, expand
 * and collapse, unbind and bind again, place and remove a fourth card; repin, undo, redo and restore answer unchanged
 * until the track builds them). The edits track replaces these posts with the outline's and the inspector's rendered
 * forms, and adds drift (a newer revision, no longer declared, unreadable), the inspector and the trail.
 */
import assert from 'node:assert/strict';
import { noticeIn, composeCatalog } from './workbench-compose.js';

/** @param {import('./workbench-compose.js').ComposeDrive} c */
export async function driveEdits(c) {
  const { b, expect, postBody, story, stored } = c;
  const doc = async () => (await stored()).find((d) => d.compositionId === story.id);
  let page = await expect(b, 'edits: the story composition', story.path, 200);
  let d = await doc();
  const [c1, c2] = d.candidate.cards;
  const moved = await postBody(b, 'move a card', page, story.path, { intent: 'compose-move', card: c1.id, x: '2', y: '3' });
  assert.equal(noticeIn(moved.location), 'card-moved');
  assert.equal((await doc()).candidate.digest, d.candidate.digest, 'a move changes the layout, never the candidate (CC2)');
  page = moved.page;
  page = (await postBody(b, 'arrange', page, story.path, { intent: 'compose-arrange' })).page;
  page = (await postBody(b, 'expand a card', page, story.path, { intent: 'compose-expand', card: c2.id, expanded: 'true' })).page;
  page = (await postBody(b, 'collapse it', page, story.path, { intent: 'compose-expand', card: c2.id, expanded: 'false' })).page;
  d = await doc();
  const binding = d.candidate.bindings[0];
  page = (await postBody(b, 'unbind', page, story.path, { intent: 'compose-unbind', at: String(d.candidate.revision), binding: binding.id })).page;
  d = await doc();
  const end = (/** @type {any} */ e) => `${e.card}|${e.role}|${e.contractId}`;
  page = (await postBody(b, 'bind again', page, story.path, { intent: 'compose-bind', at: String(d.candidate.revision), from: end(binding.from), to: end(binding.to) })).page;
  const row = composeCatalog().filter((/** @type {any} */ r) => typeof r.definitionDigest === 'string')[3];
  d = await doc();
  page = (await postBody(b, 'place a fourth card', page, story.path, { intent: 'compose-place', at: String(d.candidate.revision), capability: row.capabilityId, namespace: row.namespaceId, x: '40', y: '20' })).page;
  d = await doc();
  const fourth = d.candidate.cards[d.candidate.cards.length - 1];
  page = (await postBody(b, 'remove it', page, story.path, { intent: 'compose-remove', at: String(d.candidate.revision), card: fourth.id })).page;
  d = await doc();
  /** @type {[string, Record<string, string>][]} */
  const scaffolds = [['compose-repin', { card: c1.id }], ['compose-undo', {}], ['compose-redo', {}], ['compose-restore', { revision: '1' }]];
  for (const [intent, extra] of scaffolds) page = (await postBody(b, `${intent.slice(8)} (scaffold)`, page, story.path, { intent, at: String(d.candidate.revision), ...extra })).page;
  assert.equal((await doc()).candidate.cards.length, 3, 'the story keeps its three cards for the other tracks');
}
