// @ts-check
/**
 * The Capability Composer's simulate, review and assembly pages in the crawls (docs/capability-composer-plan.md 3.6,
 * RP1, RP2, PM; screens 16 to 20, 27 to 31): the simulate track's file, called by ./workbench-compose.js driveCompose.
 * Scaffold of the foundation: the simulate page with each kind, and the review. The simulate track adds the three
 * simulations' states (the walkthrough not published, the fixture test not declared, an evidence replay of the
 * viewer's own finished turn from what it kept, with steps that light cards and steps with no card, and another
 * person's turn refused), review's states and the assembly's.
 */
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { schemaOf } from './workbench-compose.js';

const paths = workbenchPaths(endpoints.adminWorkbench);

/** @param {import('./workbench-compose.js').ComposeDrive} c */
export async function driveSimulate(c) {
  const { b, expect, story } = c;
  for (const kind of schemaOf('workbench/compose-defs.schema.json').$defs.simulationKind.enum) await expect(b, `simulate: ${kind}`, paths.withQuery(paths.composeSimulate(story.id), { kind }), 200);
  await expect(b, 'review', paths.composeReview(story.id), 200);
}
