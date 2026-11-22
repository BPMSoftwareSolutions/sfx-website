// @ts-check
/**
 * Asking OV3 about a composition in the observation tests (docs/capability-composer-plan.md CB1, CB3, CD8, CD9; screens 21, 25,
 * 26): the ask track's file, called by ./workbench-compose.js driveCompose. Every post is made through a form the pages
 * render: the panel's, and the inspector's "why".
 *
 * States: the panel before any ask; an instruction refused blank, past the policy's bound and past its contract's (what
 * was typed kept), and from a form of an earlier candidate revision; an ask proposed in the composition's own
 * conversation (nothing admitted, W1) and that conversation's page, which links back; the ask cancelled and restored
 * from the panel, and approved there (each 303 to the composition, 4.5, 6.8), another ask while its run is in flight
 * (busy), the run followed by the conversation's state as the panel's page polls it, and its answer, an answer and not a
 * proposal (U34), with its evidence replay over the composition (6.8); "why" about a binding from the inspector,
 * refused and asked again from the panel with the binding kept, approved, and answered as OV3's explanation (CC9); a
 * candidate too large to send (CD9: nothing proposed); a viewer without a SideFX session (404); and, from the panel
 * contract's own examples, the panel when nothing can be asked and an ask refused at the person's limit.
 */
import assert from 'node:assert/strict';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { revised } from '../../src/lib/composition.js';
import { workbenchForm, workbenchForms } from './workbench-forms.js';
import { compositionIn, linksIn, noticeIn, schemaOf } from './workbench-compose.js';

const paths = workbenchPaths(endpoints.adminWorkbench);
/** The ask box's form. */
const ASK = { intent: 'compose-ask' };

/**
 * Poll the composition's conversation as the panel's page does until every turn has settled; then the composer again.
 * @param {import('./workbench-compose.js').ComposeDrive} c @param {string} label @param {string} conversationId
 */
async function follow(c, label, conversationId) {
  for (let i = 1; i <= 6; i++) {
    c.clock.t += (workbenchPolicy.stateCacheSeconds + 1) * 1000;
    const state = await c.expect(c.b, `ask: ${label}: state poll ${i}`, paths.state(conversationId), 200);
    if (JSON.parse(state.text).turns.every((/** @type {any} */ t) => t.terminal)) break;
  }
  return c.expect(c.b, `ask: ${label}: the panel, answered`, c.story.path, 200);
}

/**
 * The owner's composition whose candidate is too large to send (CD9): as many cards as a composition may hold, each a
 * placement of one the story pins, on the grid, unbound.
 * @param {any} doc the story composition, as stored
 */
function tooLarge(doc) {
  const { cardsMax, grid, card } = workbenchPolicy.compose;
  const perRow = Math.floor(grid.columns / (card.columns + 2));
  const cards = Array.from({ length: cardsMax }, (_, i) => ({ ...structuredClone(doc.candidate.cards[i % doc.candidate.cards.length]), id: `c${i + 1}` }));
  const compositionId = 'mtoolarge0001';
  return {
    id: `${doc.id.split('.')[0]}.${compositionId}`,
    compositionId,
    principalId: doc.principalId,
    title: `${doc.title} (all ${cardsMax})`.slice(0, workbenchPolicy.compose.titleMaxChars),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    counters: { card: cardsMax, binding: 0 },
    history: { undo: [], redo: [] },
    candidate: revised({ cards, bindings: [] }, 0),
    layout: { revision: 0, positions: cards.map((x, i) => ({ card: x.id, x: (i % perRow) * (card.columns + 2), y: Math.floor(i / perRow) * (card.rows + 2) })), expanded: [] },
  };
}

/** @param {import('./workbench-compose.js').ComposeDrive} c */
export async function driveAsk(c) {
  const { b, expect, submit, story, stored, owner, views, glass, seed, onPost } = c;
  const instruction = schemaOf('workbench/input/compose-ask.schema.json').examples[0].instruction;
  const contractMax = schemaOf('workbench/defs.schema.json').$defs.objective.maxLength;
  const storyDoc = async () => (await stored()).find((d) => d.compositionId === story.id);
  const admitted = owner.fake.admissions.length;

  // ------------------------------------------------------------------- the panel before any ask (screen 21)
  let page = await expect(b, 'ask: the OV3 panel, no conversation yet', story.path, 200);
  let doc = await storyDoc();
  // Refused, with what was typed kept: blank (its contract refuses it), past the policy's bound, past its contract's.
  await submit(b, 'ask OV3 (blank)', page, story.path, ASK, { set: { instruction: ' \n\t ' }, status: 422, observe: false });
  const long = 'x'.repeat(workbenchPolicy.compose.instructionMaxChars + 1);
  const refusedLong = await submit(b, 'ask OV3 (longer than the policy allows)', page, story.path, ASK, { set: { instruction: long }, status: 422 });
  assert.equal(workbenchForm(refusedLong.page.text, story.path, ASK)?.get('instruction'), long, 'a refused instruction is shown again as typed');
  await submit(b, 'ask OV3 (longer than its contract allows)', page, story.path, ASK, { set: { instruction: 'x'.repeat(contractMax + 1) }, status: 422, observe: false });
  // A form rendered for an earlier candidate revision changes nothing (plan 7.5).
  await submit(b, 'ask OV3 (a form from an earlier revision)', page, story.path, ASK, { set: { instruction, at: String(doc.candidate.revision - 1) }, status: 409 });
  assert.ok(!(await storyDoc()).conversationId, 'a refused ask starts nothing');

  // ------------------------------------------------------------------- an ask: a turn waiting for approval (CD8)
  const asked = await submit(b, 'ask OV3', page, story.path, ASK, { set: { instruction } });
  assert.equal(noticeIn(asked.location), 'asked');
  const conversationId = /** @type {string} */ ((await storyDoc()).conversationId);
  assert.ok(conversationId, "the first ask starts the composition's own conversation (CD8)");
  assert.equal(owner.fake.admissions.length, admitted, 'an ask proposes a turn and admits nothing (W1, X2)');
  const at = paths.conversation(conversationId);
  await expect(b, "ask: the composition's conversation (back to its composition)", at, 200);

  // ------------------------------------------------------------------- cancelled and restored from the panel (6.8)
  // Each returns to the composition, as approval does (4.5): the panel's posts answer there.
  const turn = String(workbenchForms(asked.page.text, at, 'cancel').at(-1)?.get('turn'));
  const cancelled = await submit(b, 'cancel the ask (from the panel)', asked.page, at, { intent: 'cancel', turn });
  assert.equal(noticeIn(cancelled.location), 'cancelled');
  assert.equal(compositionIn(cancelled.location), story.id, 'a cancel from the panel returns to the composition');
  const restored = await submit(b, 'restore the ask (from the panel)', cancelled.page, at, { intent: 'restore', turn });
  assert.equal(noticeIn(restored.location), 'restored');
  assert.equal(compositionIn(restored.location), story.id, 'a restore from the panel returns to the composition');

  // ------------------------------------------------------------------- approved from the panel, followed (screens 21, 26)
  owner.fake.planRuns();
  const approved = await submit(b, 'approve the ask (from the panel)', restored.page, at, { intent: 'approve', turn: String(workbenchForms(restored.page.text, at, 'approve').at(-1)?.get('turn')) });
  assert.equal(noticeIn(approved.location), 'admitted');
  assert.equal(compositionIn(approved.location), story.id, 'the approval returns to the composition (4.5)');
  assert.equal(owner.fake.admissions.length, admitted + 1, 'one approval admits one run (W2)');
  assert.match(approved.page.text, /data-wb-poll=/, "the panel keeps a run in flight current with the conversation page's poll hook");
  await submit(b, 'ask OV3 while its run is in flight (busy)', approved.page, story.path, ASK, { set: { instruction }, status: 409 });
  page = await follow(c, 'the ask', conversationId);
  // From a finished turn that kept evidence: Replay over this composition (6.8), in the panel and on the conversation.
  const replay = linksIn(page.text).find((href) => href.startsWith(`${paths.composeSimulate(story.id)}?kind=replay`));
  assert.ok(replay, 'the finished turn links to its evidence replay over the composition');
  await expect(b, 'ask: the finished turn replayed over the composition', replay, 200);
  assert.ok(linksIn((await expect(b, "ask: the composition's conversation, the turn finished", at, 200)).text).includes(replay), 'the conversation links to the same replay');

  // ------------------------------------------------------------------- "why", about a binding (screen 25)
  doc = await storyDoc();
  const binding = doc.candidate.bindings[0]?.id;
  assert.ok(binding, 'the story composition holds a binding to ask about');
  // The inspector's "Ask OV3 why" (the edits track's form) with a longer instruction than the policy allows, refused:
  // the panel keeps the binding, and asks again.
  const inspecting = await expect(b, 'ask: the inspector on a binding (Ask OV3 why)', paths.withQuery(story.path, { binding }), 200);
  // The OV3 panel stays beside the inspector (6.7): its ask box is on the page whatever is selected.
  assert.match(inspecting.text, /id="wb-cc-insp"/, 'the inspector opens on the binding');
  assert.match(inspecting.text, /id="wb-cc-ov3"/, 'the OV3 panel stays in view while a binding is selected (6.7)');
  assert.match(inspecting.text, /id="wb-cc-ask-in"/, "the OV3 panel's ask box is there while a binding is selected");
  const why =await submit(b, 'ask OV3 why (about a binding, too long)', inspecting, story.path, { ...ASK, binding }, { set: { instruction: long }, status: 422 });
  const whyAsked = await submit(b, 'ask OV3 why (from the panel, the binding kept)', why.page, story.path, { ...ASK, binding }, { set: { instruction } });
  assert.equal(noticeIn(whyAsked.location), 'asked');
  const whyApproved = await submit(b, 'approve the why (from the panel)', whyAsked.page, at, { intent: 'approve', turn: String(workbenchForms(whyAsked.page.text, at, 'approve').at(-1)?.get('turn')) });
  assert.equal(compositionIn(whyApproved.location), story.id, 'the approval returns to the composition (4.5)');
  await follow(c, 'the why', conversationId);
  await expect(b, "ask: the composition's conversation, answered", at, 200);

  // ------------------------------------------------------------------- a candidate too large to send (CD9)
  const big = tooLarge(doc);
  await seed(big);
  const bigPath = paths.composition(big.compositionId);
  const bigPage = await expect(b, 'ask: a candidate too large to send', bigPath, 200);
  await submit(b, 'ask OV3 (a candidate too large to send)', bigPage, bigPath, ASK, { set: { instruction }, status: 422 });
  assert.ok(!(await stored()).find((d) => d.compositionId === big.compositionId)?.conversationId, 'a candidate past the bound is not sent: nothing is proposed (CD9)');

  // ------------------------------------------------------------------- who can't ask
  // A viewer without a SideFX session keeps no composition: its ask about the owner's answers 404 (CC12).
  const glassList = await expect(glass, 'break-glass: compositions (its form token)', paths.compose(), 200);
  const body = { _token: String(workbenchForm(glassList.text, paths.compose(), { intent: 'compose-new' })?.get('_token')), intent: 'compose-ask', at: String(doc.candidate.revision), instruction };
  onPost?.('compose-ask', "break-glass: ask OV3 about the owner's composition", body);
  const refused = await glass.post("break-glass: ask OV3 about the owner's composition", story.path, new URLSearchParams(body));
  assert.equal(refused.status, 404, 'a viewer without a SideFX session asks nothing (CC12)');
  // States no post here reaches, as the panel contract's own examples drawn through the real view: nothing can be asked
  // (no SideFX session; sign-in off: the composer itself needs a principal), and an ask refused at the person's limit.
  for (const ov3 of schemaOf('workbench/compose/ask.schema.json').$defs.panel.examples) {
    const state = ov3.ask?.error ?? ov3.state;
    views.set({ label: `the OV3 panel (${state})`, key: 'workbench-compose', data: { ov3 } });
    await expect(b, `ask: the OV3 panel (${state})`, story.path, 200);
  }
  views.set(null);

  // X2: the two approvals above admitted the only runs of this drive (the driver counts every approval at its end).
  assert.equal(owner.fake.admissions.length, admitted + 2, 'only the two approvals admitted runs (W1, X2)');
}
