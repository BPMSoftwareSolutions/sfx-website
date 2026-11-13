// @ts-check
/**
 * The Capability Composer's compositions page and catalog panel in the crawls (docs/capability-composer-plan.md CP2,
 * CP3; screens 1 to 3): the catalog track's file, called by ./workbench-compose.js driveCompose.
 * Scaffold of the foundation: duplicate the story's composition from its title menu, and delete the copy from its
 * confirmation. The catalog track adds the list's states, the catalog panel's (search, sections, rows, Add, none found,
 * unavailable, sign-in needed) and places cards through the panel's Add forms.
 */
import assert from 'node:assert/strict';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { compositionIn, noticeIn } from './workbench-compose.js';

const paths = workbenchPaths(endpoints.adminWorkbench);

/** @param {import('./workbench-compose.js').ComposeDrive} c */
export async function driveDocuments(c) {
  const { b, expect, submit, story } = c;
  const page = await expect(b, 'the story composition', story.path, 200);
  const copy = await submit(b, 'duplicate', page, story.path, { intent: 'compose-duplicate' });
  assert.equal(noticeIn(copy.location), 'composition-duplicated', 'Duplicate makes a copy');
  const copyPath = paths.composition(compositionIn(copy.location));
  const confirm = await expect(b, 'the copy: delete confirmation', paths.withQuery(copyPath, { confirm: 'delete' }), 200);
  const gone = await submit(b, 'delete the copy', confirm, copyPath, { intent: 'compose-delete' });
  assert.equal(noticeIn(gone.location), 'composition-deleted', 'Delete removes the copy');
  await expect(b, 'compositions (the story)', paths.compose(), 200);
}
