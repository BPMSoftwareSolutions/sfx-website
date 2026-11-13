// @ts-check
/**
 * The Capability Composer's canvas in the crawls (docs/capability-composer-plan.md 7.7, CP4, CP6, CP8; screens 4, 6
 * to 8, 11 to 14, 32): the canvas track's file, called by ./workbench-compose.js driveCompose.
 * Scaffold of the foundation: the story's composition with each view parameter the query contract declares (a card
 * and a binding selected, each viewpoint and altitude, the outline, the findings and the trail). The canvas track adds
 * every state its contract allows: each binding state (checked and holding or not from a kept check, stale,
 * unavailable, not published), each declaration state, expanded cards with their circuit, the status strip's states,
 * and the states gallery (screen 32), seeding the store where a post can't reach a state.
 */
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { schemaOf } from './workbench-compose.js';

const paths = workbenchPaths(endpoints.adminWorkbench);

/** @param {import('./workbench-compose.js').ComposeDrive} c */
export async function driveCanvas(c) {
  const { b, expect, story, stored } = c;
  const d = (await stored()).find((x) => x.compositionId === story.id);
  const defs = schemaOf('workbench/compose-defs.schema.json').$defs;
  await expect(b, 'canvas: a card selected', paths.withQuery(story.path, { card: d.candidate.cards[0].id }), 200);
  if (d.candidate.bindings[0]) await expect(b, 'canvas: a binding selected', paths.withQuery(story.path, { binding: d.candidate.bindings[0].id }), 200);
  for (const viewpoint of defs.viewpoint.enum) await expect(b, `canvas: viewpoint ${viewpoint}`, paths.withQuery(story.path, { viewpoint }), 200);
  for (const altitude of defs.altitude.enum) await expect(b, `canvas: altitude ${altitude}`, paths.withQuery(story.path, { altitude }), 200);
  await expect(b, 'canvas: the outline', paths.withQuery(story.path, { outline: '1' }), 200);
  await expect(b, 'canvas: the findings', paths.withQuery(story.path, { inspect: 'findings' }), 200);
  await expect(b, 'canvas: the trail', paths.withQuery(story.path, { inspect: 'trail' }), 200);
}
