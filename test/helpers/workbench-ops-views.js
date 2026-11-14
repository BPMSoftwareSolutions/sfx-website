// @ts-check
/**
 * The views track's crawl (docs/incident-operations-plan.md IN3, 4.5's V8 row), called by ./workbench-ops.js
 * driveOperations. The foundation's states: the Views tab for an editor who also holds operations, after a kept
 * incident exists (the incident track's drive keeps one), so its records can become preview samples. The three new
 * primitives (timeline, relations, comparison) are rendered from their contracts' examples by ./workbench-views.js,
 * which renders every primitive of the generated enum. The views track adds the record-view fixtures from the design and
 * the kept-record preview here.
 */
import { paths } from './workbench-ops.js';

/** @param {import('./workbench-ops.js').OperationsDrive} d */
export async function driveViews(d) {
  await d.expect(d.b, 'views (an editor who also holds operations)', paths.views(), 200);
}
