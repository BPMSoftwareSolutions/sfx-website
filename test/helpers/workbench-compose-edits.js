// @ts-check
/**
 * The Capability Composer's edits in the observation tests (docs/capability-composer-plan.md 7.5, CP4, CP7, CD18; screens 5, 9,
 * 10, 14, 15 and the trail): the edits track's file, called by ./workbench-compose.js driveCompose. Every post is made
 * from a form the outline or the inspector rendered (submit), and every state their contract allows is drawn:
 *
 *   the outline    move, arrange, expand and collapse (a layout edit leaves the digest: CC2), bind from a product's
 *                  list of every input, the same binding again, undo, redo; as the main view (?outline=1)
 *   the inspector  nothing selected, a card, a binding (unchecked: no check is published), the findings, the trail;
 *                  remove a binding and a card, a form rendered for an earlier revision (conflict), restore a revision;
 *                  the removal's notice undone from the toast (6.8); a card a declared service offers, and its link
 *   drift          the catalog declares a newer revision of one card and no longer lists another (the fake's catalog
 *                  changed, read again once the cached read expires); take the newer revision, undo it; the catalog
 *                  unreadable; a re-pin form posted once the catalog declares the pinned revision again (unchanged)
 *   a kept check   the composition contract's own example with its check, under the owner's principal: every binding
 *                  checked and holding, the findings as kept, a re-pin that removes a binding its new declaration no
 *                  longer declares, the findings stale, a binding the check did not judge, undo and redo with nothing
 *                  kept to return to
 *   fixtures       what no post reaches today: a check's absences as binding facts, a newer revision that could not be
 *                  read, a check that names nothing about the whole, scenarios declared with their given, when and then
 *
 * The story keeps its three cards and its first binding, pinned as it found them, and the catalog is the foundation's
 * again when this returns.
 */
import assert from 'node:assert/strict';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchServices } from '../../src/content/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { revised } from '../../src/lib/composition.js';
import { checkAnswer, composeCatalog, linksIn, noticeIn, schemaOf } from './workbench-compose.js';

const paths = workbenchPaths(endpoints.adminWorkbench);
/** The composition the contract's example with a kept check is seeded as (compose-defs compositionId). */
const CHECKED = 'mcheckedstory';

/** @param {import('./workbench-compose.js').ComposeDrive} c */
export async function driveEdits(c) {
  const { b, expect, submit, story, stored, seed, owner, clock, views } = c;
  const at = story.path;
  /** @param {string} p @param {Record<string, string>} q */
  const sel = (p, q) => paths.withQuery(p, q);
  /** @param {string} id */
  const docOf = async (id) => (await stored()).find((x) => x.compositionId === id);
  const doc = () => docOf(story.id);
  /** The person's catalog answers this from now on: the cached read expires, and the next page reads it again. @param {unknown} rows */
  const catalog = (rows) => {
    owner.fake.setCatalog(rows);
    clock.t += (workbenchPolicy.declarationCacheSeconds + 1) * 1000;
  };
  /** @param {{location: string}} r @param {string} notice @param {string} what */
  const noticed = (r, notice, what) => assert.equal(noticeIn(r.location), notice, what);
  /** @param {{card: string, role: string, contractId: string}} e */
  const end = (e) => `${e.card}|${e.role}|${e.contractId}`;
  /** Another digest of the same form: what the catalog declares as a newer revision. @param {string} d */
  const newer = (d) => `${d.slice(0, 7)}${d[7] === 'f' ? '0' : 'f'}${d.slice(8)}`;

  // ------------------------------------------------- screen 15, the outline: the layout's edits (CC2)
  let page = await expect(b, 'edits: the story composition (nothing selected)', at, 200);
  let d = await doc();
  const [c1, c2, c3] = d.candidate.cards;
  const digest = d.candidate.digest;
  let r = await submit(b, 'outline: move a card', page, at, { intent: 'compose-move', card: c1.id }, { set: { x: '2', y: '3' } });
  noticed(r, 'card-moved', 'the outline moves a card');
  assert.equal((await doc()).candidate.digest, digest, 'a move changes the layout, never the candidate (CC2)');
  r = await submit(b, 'outline: arrange', r.page, at, { intent: 'compose-arrange' });
  noticed(r, 'cards-arranged', 'the outline arranges the cards');
  r = await submit(b, 'outline: expand a card', r.page, at, { intent: 'compose-expand', card: c2.id, expanded: 'true' });
  noticed(r, 'card-expanded', 'the outline expands a card');
  r = await submit(b, 'inspector: collapse it', r.page, at, { intent: 'compose-expand', card: c2.id, expanded: 'false' });
  noticed(r, 'card-collapsed', 'the inspector collapses it');
  assert.equal((await doc()).candidate.digest, digest, 'arranging and expanding change the layout, never the candidate (CC2)');
  await expect(b, 'outline: the main view', sel(at, { outline: '1' }), 200);
  await expect(b, 'outline: the contracts viewpoint', sel(at, { outline: '1', viewpoint: 'contracts' }), 200);

  // ------------------------------------------------- screen 9: a binding; remove it, undo, redo; bind again
  d = await doc();
  const first = d.candidate.bindings[0];
  page = await expect(b, 'inspector: a binding (unchecked: no check is published)', sel(at, { binding: first.id }), 200);
  r = await submit(b, 'inspector: remove the binding', page, at, { intent: 'compose-unbind', binding: first.id });
  noticed(r, 'unbound', 'the inspector removes a binding');
  r = await submit(b, 'outline: undo', r.page, at, { intent: 'compose-undo' });
  noticed(r, 'undone', 'undo brings the binding back, as the next revision (CD18)');
  r = await submit(b, 'outline: redo', r.page, at, { intent: 'compose-redo' });
  noticed(r, 'redone', 'redo removes it again, as the next revision');
  r = await submit(b, 'outline: bind a product to an input', r.page, at, { intent: 'compose-bind', from: end(first.from) }, { set: { to: end(first.to) } });
  noticed(r, 'bound', 'the outline binds a product to an input');
  r = await submit(b, 'outline: the same binding again', r.page, at, { intent: 'compose-bind', from: end(first.from) }, { set: { to: end(first.to) } });
  noticed(r, 'already-bound', 'the same two ends are bound once');

  // ------------------------------------------------- the trail (CD18): restore the revision the first binding was drawn at
  page = await expect(b, 'inspector: the trail', sel(at, { inspect: 'trail' }), 200);
  const kept = (await owner.app.content.list('composition-revisions')).map((/** @type {any} */ x) => x.doc).filter((/** @type {any} */ x) => x.compositionId === story.id);
  const drawn = kept.filter((/** @type {any} */ x) => x.candidate.digest === digest).sort((/** @type {any} */ x, /** @type {any} */ y) => x.candidate.revision - y.candidate.revision)[0];
  r = await submit(b, 'trail: restore the revision with the first binding', page, at, { intent: 'compose-restore', revision: String(drawn.candidate.revision) });
  noticed(r, 'revision-restored', 'the trail restores a kept revision, as the next revision');
  assert.equal((await doc()).candidate.digest, digest, 'the restored candidate means what the kept revision meant');

  // ------------------------------------------------- screen 5: a card; remove it, a form rendered before (conflict), undo
  page = await expect(b, 'inspector: a card', sel(at, { card: c3.id }), 200);
  r = await submit(b, 'inspector: remove the card', page, at, { intent: 'compose-remove', card: c3.id });
  noticed(r, 'card-removed', 'the inspector removes a card');
  noticed(await submit(b, 'inspector: remove it again, from the page rendered before (stale)', page, at, { intent: 'compose-remove', card: c3.id }), 'conflict', 'a form rendered for an earlier revision changes nothing');
  // "Delete removes with Undo" (6.8): the removal's notice offers Undo in the toast, posted from there.
  const toast = /<div class="wb-toasts">[\s\S]*?<\/div><\/div>/.exec(r.page.text)?.[0] ?? '';
  r = await submit(b, "toast: undo the removal (the notice's Undo)", { ...r.page, text: toast }, at, { intent: 'compose-undo' });
  noticed(r, 'undone', 'undo brings the card back');
  await expect(b, 'inspector: the candidate\'s findings (no check is published)', sel(at, { inspect: 'findings' }), 200);

  // ------------------------------------------------- screen 14: the estate moved (CP7, X6)
  const rows = composeCatalog();
  const analyze = schemaOf('workbench/composition.schema.json').examples[1].candidate.cards.find((/** @type {any} */ x) => x.id === 'c3').capability.capabilityId;
  const renew = [c1.capability.capabilityId, analyze];
  catalog(rows.filter((/** @type {any} */ row) => row.capabilityId !== c2.capability.capabilityId).map((/** @type {any} */ row) => (renew.includes(row.capabilityId) ? { ...row, definitionDigest: newer(row.definitionDigest) } : row)));
  await expect(b, 'drift: a newer revision, one no longer declared, one current', at, 200);
  await expect(b, 'drift: the inspector on a card no longer declared', sel(at, { card: c2.id }), 200);
  page = await expect(b, 'drift: the inspector on a card with a newer revision', sel(at, { card: c1.id }), 200);
  r = await submit(b, 'inspector: take the newer revision', page, at, { intent: 'compose-repin', card: c1.id });
  noticed(r, 'card-repinned', 'the card takes the newer revision, keeping its bindings');
  r = await submit(b, 'outline: undo the re-pin', r.page, at, { intent: 'compose-undo' });
  noticed(r, 'undone', 'undo pins the earlier revision again');
  const repin = r.page;

  // ------------------------------------------------- screens 7 to 10 on a composition with a kept check
  const example = schemaOf('workbench/composition.schema.json').examples[1];
  const mine = owner.principalId.toLowerCase();
  const checked = JSON.parse(JSON.stringify(example).replaceAll(example.principalId, mine));
  Object.assign(checked, { compositionId: CHECKED, id: `p${mine.replace(/-/g, '')}.${CHECKED}`, history: { undo: example.history.undo, redo: [example.candidate.revision - 5] } });
  // No conversation yet: the example's names one this observation tests never made.
  delete checked.conversationId;
  await seed(checked);
  const there = paths.composition(CHECKED);
  // Its findings are read from the check's run, where they are retained (src/server/workbench/compose-check.js); first
  // that run's answer couldn't be read, then it is held.
  await expect(b, "checked: the candidate's findings, the check's run not read", paths.withQuery(there, { inspect: 'findings' }), 200);
  await expect(b, "checked: a binding's finding, the check's run not read", paths.withQuery(there, { binding: 'b1' }), 200);
  owner.fake.holdOutput(mine, checked.check.runId, checkAnswer(checked.check));
  page = await expect(b, 'checked: the composition, every binding checked and holding', there, 200);
  r = await submit(b, 'checked: undo, with no revision kept to return to', page, there, { intent: 'compose-undo' });
  noticed(r, 'nothing-to-undo', 'an undo whose revisions are no longer kept changes nothing');
  r = await submit(b, 'checked: redo, with no revision kept to return to', r.page, there, { intent: 'compose-redo' });
  noticed(r, 'nothing-to-redo', 'a redo whose revisions are no longer kept changes nothing');
  await expect(b, 'checked: the candidate\'s findings, as it stands', sel(there, { inspect: 'findings' }), 200);
  await expect(b, 'checked: a binding that holds', sel(there, { binding: 'b1' }), 200);
  await expect(b, 'checked: a card no longer declared', sel(there, { card: 'c1' }), 200);
  page = await expect(b, 'checked: a newer revision that no longer declares a bound input', sel(there, { card: 'c3' }), 200);
  r = await submit(b, 'checked: take the newer revision', page, there, { intent: 'compose-repin', card: 'c3' });
  noticed(r, 'card-repinned-unbound', 'a binding its new declaration no longer declares is removed, and the notice says so');
  await expect(b, 'checked: the findings, stale', sel(there, { inspect: 'findings' }), 200);
  page = await expect(b, 'checked: a binding whose finding is stale', sel(there, { binding: 'b1' }), 200);
  const taken = (await docOf(CHECKED)).candidate.cards.find((/** @type {any} */ x) => x.id === 'c3');
  const product = taken.contracts.find((/** @type {any} */ k) => workbenchPolicy.compose.roles.products.includes(k.role));
  const input = (await docOf(CHECKED)).candidate.cards.find((/** @type {any} */ x) => x.id === 'c2').contracts.find((/** @type {any} */ k) => workbenchPolicy.compose.roles.inputs.includes(k.role));
  r = await submit(b, 'checked: bind after the check', page, there, { intent: 'compose-bind', from: `c3|${product.role}|${product.contractId}` }, { set: { to: `c2|${input.role}|${input.contractId}` } });
  noticed(r, 'bound', 'a binding drawn after the check');
  const after = (await docOf(CHECKED)).candidate.bindings.at(-1).id;
  await expect(b, 'checked: a binding the check did not judge', sel(there, { binding: after }), 200);
  await expect(b, 'checked: the trail, older revisions no longer kept', sel(there, { inspect: 'trail' }), 200);

  // ------------------------------------------------- unreadable; then a re-pin the catalog no longer offers
  catalog({ unreadable: 'not a catalog' });
  await expect(b, 'drift: the catalog unreadable', at, 200);
  await expect(b, 'drift: the inspector on an unreadable card', sel(at, { card: c1.id }), 200);
  catalog(rows);
  noticed(await submit(b, 'outline: take a newer revision the catalog no longer declares', repin, at, { intent: 'compose-repin', card: c1.id }), 'unchanged', 'a card already pinned at the revision declared now is unchanged');

  // ------------------------------------------------- from a card, to the declared service that offers it (6.8)
  // The owner's composition holding one card for the capability a declared service starts (content/workbench-services),
  // which the catalog declares as the card pins it.
  const offered = workbenchServices[0];
  d = await doc();
  const kept0 = structuredClone(d.candidate.cards[0]);
  const offeredCard = { ...kept0, capability: { ...kept0.capability, capabilityId: offered.capabilityId, namespaceId: offered.namespaceId } };
  const SERVED = 'mservicecard1';
  const served = {
    id: `${d.id.split('.')[0]}.${SERVED}`,
    compositionId: SERVED,
    principalId: d.principalId,
    title: d.title,
    createdAt: d.createdAt,
    updatedAt: d.createdAt,
    counters: { card: 1, binding: 0 },
    history: { undo: [], redo: [] },
    candidate: revised({ cards: [offeredCard], bindings: [] }, 0),
    layout: { revision: 0, positions: [{ card: offeredCard.id, x: 0, y: 0 }], expanded: [] },
  };
  await seed(served);
  catalog([...rows, { capabilityId: offered.capabilityId, namespaceId: offered.namespaceId, definitionDigest: offeredCard.capability.definitionDigest, name: offeredCard.capability.name, circuitAvailable: true }]);
  page = await expect(b, 'inspector: a card a declared service offers', sel(paths.composition(SERVED), { card: offeredCard.id }), 200);
  const service = paths.withQuery(paths.home(), { service: offered.id });
  assert.ok(linksIn(page.text).includes(service), 'the card links to the declared service that offers it');
  await expect(b, 'from a card: its declared service, chosen on the home', service, 200);
  catalog(rows);
  await owner.app.content.remove('compositions', served.id);

  // ------------------------------------------------- fixtures: what no post reaches today, through the real view
  d = await doc();
  const card = d.candidate.cards[0];
  const binding = d.candidate.bindings[0];
  const ends = { from: { card: binding.from.card, role: binding.from.role, contractId: binding.from.contractId }, to: { card: binding.to.card, role: binding.to.role, contractId: binding.to.contractId } };
  const later = newer(card.capability.definitionDigest);
  views.set({ label: 'a newer revision that could not be read', key: 'workbench-compose', data: { inspector: { state: 'ok', kind: 'card', card: { id: card.id, expanded: false, capability: card.capability, readByYou: true, declaration: { state: 'newer', digest: later }, declared: { state: 'unavailable' }, take: { state: 'unavailable', digest: later }, ports: { inputs: [], products: [], others: [] } } } } });
  await expect(b, 'fixture: a newer revision that could not be read', at, 200);
  const check = { state: 'ok', readAt: new Date(clock.t).toISOString(), readBy: mine, readByYou: true, answerDigest: newer(d.candidate.digest), candidateRevision: d.candidate.revision, candidateDigest: d.candidate.digest, current: true, admissible: false, judged: 0, held: 0 };
  views.set({ label: 'a check that judged no binding and named nothing about the whole', key: 'workbench-compose', data: { inspector: { state: 'ok', kind: 'findings', findings: { check, bindings: [{ id: binding.id, ...ends, fact: { state: 'unavailable' } }, { id: 'b0', ...ends, fact: { state: 'not-published' } }], departed: [], whole: { state: 'none' } } } } });
  await expect(b, 'fixture: binding facts for a check unavailable and not published', at, 200);
  // Screen 5's scenarios as a declaration names them (EV2): the root first, with its given, when and then; another
  // known by its id alone; one more counted that names no id.
  const root = card.capability.capabilityId;
  const scenarioList = [
    { id: root, name: card.capability.name ?? root, root: true, given: 'a ticker', when: 'its statements are read and parsed', then: 'each statement as read, with its periods' },
    { id: `${root}-none`, root: false, when: 'no statement can be read' },
  ];
  views.set({ label: 'a card whose scenarios are declared with their given, when and then', key: 'workbench-compose', data: { inspector: { state: 'ok', kind: 'card', card: { id: card.id, expanded: false, capability: card.capability, readByYou: true, declaration: { state: 'current' }, declared: { state: 'ok', readAt: new Date(clock.t).toISOString(), scenarios: scenarioList.length + 1, scenarioList, variants: [] }, ports: { inputs: [], products: [], others: [] } } } } });
  await expect(b, 'fixture: a card whose scenarios are declared with their given, when and then', at, 200);
  views.set(null);

  d = await doc();
  assert.equal(d.candidate.cards.length, 3, 'the story keeps its three cards for the other tracks');
  assert.equal(d.candidate.digest, digest, 'the story means what it meant: its cards as pinned and its first binding');
}
