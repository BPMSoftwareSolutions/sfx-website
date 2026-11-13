// @ts-check
/**
 * Asking OV3 about a composition in the crawls (docs/capability-composer-plan.md CB1, CB3, CD8, CD9; screens 21, 25,
 * 26): the ask track's file, called by ./workbench-compose.js driveCompose.
 * Scaffold of the foundation: an instruction posted from its contract's example with the page's token (answered
 * unchanged until the track builds it). The ask track adds the OV3 panel's states: an instruction composed and
 * proposed in the composition's own conversation (nothing admitted until its approval), the approval returning to the
 * composition, an answer shown as an answer, one that names a contract and violates it, a candidate too large to send,
 * a blank or too long instruction kept as typed, "why" about a binding, and a viewer who can't ask.
 */
import { schemaOf } from './workbench-compose.js';

/** @param {import('./workbench-compose.js').ComposeDrive} c */
export async function driveAsk(c) {
  const { b, expect, postBody, story, stored } = c;
  const page = await expect(b, 'ask: the story composition', story.path, 200);
  const d = (await stored()).find((x) => x.compositionId === story.id);
  const example = schemaOf('workbench/input/compose-ask.schema.json').examples[0];
  await postBody(b, 'ask OV3 (scaffold)', page, story.path, { intent: 'compose-ask', at: String(d.candidate.revision), instruction: example.instruction });
}
