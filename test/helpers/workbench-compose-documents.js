// @ts-check
/**
 * The Capability Composer's compositions page and catalog panel in the observation tests (docs/capability-composer-plan.md CP2,
 * CP3; screens 1 to 3): the catalog track's file, called by ./workbench-compose.js driveCompose.
 *
 * Screen 1 to 2: New composition, with a title, lands on the empty composition, its catalog panel open and idle.
 * Screen 3: a search that finds capabilities, a card placed through a row's rendered Add form (the search kept), a form
 * rendered for an earlier revision, a section with and without a search, none found, a section the catalog does not
 * answer, a row with no declared name and no definition digest (X8; its Add answers not-pinnable), the catalog
 * unavailable just now, more matches than the panel shows, and the story's cards on the canvas. A SideFX sign-in needed
 * and sign-in off are fixtures: a viewer who reaches a composition always has a session to read the catalog with.
 * Screen 1: several compositions with every last check the list draws (none published; kept for the candidate as it
 * stands, holding and not; stale), seeded from the composition contract's own example; the limit one person keeps; a
 * rename from a row's menu; the story duplicated and the copy deleted from its confirmation.
 *
 * The catalog is the observation tests' own (composeCatalog: the contracts' examples), and every capability is taken from it. The
 * observation run leaves the story with its three cards and the catalog as it found it, past the person's cached reads.
 */
import assert from 'node:assert/strict';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { composeCatalog, compositionIn, noticeIn, schemaOf } from './workbench-compose.js';

const paths = workbenchPaths(endpoints.adminWorkbench);
/** Past the interval a person's catalog and declaration reads are reused for, so the next view reads again. */
const PAST_CACHE_MS = (workbenchPolicy.declarationCacheSeconds + 1) * 1000;

/** @param {import('./workbench-compose.js').ComposeDrive} c */
export async function driveDocuments(c) {
  const { b, expect, submit, story, owner, clock, seed, stored, views } = c;
  const catalog = composeCatalog();
  const examples = schemaOf('workbench/composition.schema.json').examples;
  const pinnable = catalog.filter((/** @type {any} */ r) => typeof r.definitionDigest === 'string');
  const bare = catalog.find((/** @type {any} */ r) => typeof r.definitionDigest !== 'string' && typeof r.name !== 'string');
  assert.ok(bare, 'the catalog lists a row with no declared name and no definition digest (X8)');
  /** The words of a capability id. @param {any} r */
  const words = (r) => String(r.capabilityId).split('-');
  // A capability to place, and a search word its id shares with another capability's.
  const target = pinnable[pinnable.length - 1];
  const term = words(target).find((w) => pinnable.filter((/** @type {any} */ r) => words(r).includes(w)).length >= 2);
  assert.ok(term, 'two capabilities of the catalog share a word of their ids');
  const other = pinnable.find((/** @type {any} */ r) => r !== target && words(r).includes(term));

  // ------------------------------------------------ screen 1 to 2: a new composition, its catalog open and idle
  const list = await expect(b, 'compositions (the story)', paths.compose(), 200);
  const made = await submit(b, 'new composition with a title', list, paths.compose(), { intent: 'compose-new' }, { set: { title: examples[0].title } });
  assert.equal(noticeIn(made.location), 'composition-created', 'New composition starts one, with the title given');
  const freshId = compositionIn(made.location);
  const fresh = paths.composition(freshId);

  // ------------------------------------------------ screen 3: search, sections, rows, Add
  const hit = await expect(b, 'catalog: a search that finds capabilities', paths.withQuery(fresh, { q: term }), 200);
  const placed = await submit(b, "place a capability with its row's Add", hit, fresh, { intent: 'compose-place', capability: target.capabilityId });
  assert.equal(noticeIn(placed.location), 'card-placed', 'Add places the capability, and the search is kept');
  const late = await submit(b, 'Add from the panel as rendered before that card (conflict)', hit, fresh, { intent: 'compose-place', capability: other.capabilityId });
  assert.equal(noticeIn(late.location), 'conflict', 'a form rendered for an earlier revision changes nothing');
  await expect(b, 'catalog: a section', paths.withQuery(fresh, { section: target.namespaceId }), 200);
  await expect(b, 'catalog: a search within a section', paths.withQuery(fresh, { q: term, section: target.namespaceId }), 200);
  await expect(b, 'catalog: none found', paths.withQuery(fresh, { q: 'zzzz' }), 200);
  await expect(b, 'catalog: a section the catalog does not answer', paths.withQuery(fresh, { section: 'no-such:section' }), 200);
  const nameless = await expect(b, 'catalog: a row with no declared name (X8)', paths.withQuery(fresh, { q: bare.capabilityId }), 200);
  await submit(b, 'Add a row the catalog names no revision for (not pinnable)', nameless, fresh, { intent: 'compose-place', capability: bare.capabilityId }, { status: 422 });

  // The story's cards on the canvas, one of them selected.
  const storyDoc = (await stored()).find((d) => d.compositionId === story.id);
  const card = storyDoc.candidate.cards[0];
  await expect(b, 'catalog: the cards on the canvas, one selected', paths.withQuery(story.path, { q: words({ capabilityId: card.capability.capabilityId })[0], card: card.id }), 200);

  // Unavailable: the person's read fails just now, once the cached one has lapsed; nothing earlier is kept.
  clock.t += PAST_CACHE_MS;
  owner.fake.setCatalog(null);
  await expect(b, 'catalog: unavailable', paths.withQuery(fresh, { q: term }), 200);
  // More capabilities match than the panel shows: the first rows, with how many matched.
  owner.fake.setCatalog([...catalog, ...Array.from({ length: workbenchPolicy.compose.catalogRowsShown }, (_, i) => ({ ...target, capabilityId: `${target.capabilityId}-${i + 1}` }))]);
  await expect(b, 'catalog: more matches than the panel shows', paths.withQuery(fresh, { q: term }), 200);
  // The observation run's catalog again, past every read cached meanwhile.
  clock.t += PAST_CACHE_MS;
  owner.fake.setCatalog(catalog);

  // A SideFX sign-in needed, and sign-in off: fixtures (a viewer who reaches a composition has a session).
  views.set({ label: 'catalog: a SideFX sign-in needed', key: 'workbench-compose', data: { catalog: { state: 'needs-identity', q: term } } });
  await expect(b, 'catalog: a SideFX sign-in needed (fixture)', story.path, 200);
  views.set({ label: 'catalog: SideFX sign-in off', key: 'workbench-compose', data: { catalog: { state: 'disabled' } } });
  await expect(b, 'catalog: SideFX sign-in off (fixture)', story.path, 200);
  views.set(null);

  // ------------------------------------------------ screen 1: several compositions, every last check, the limit
  const principalId = owner.principalId.toLowerCase();
  const at = new Date(clock.t).toISOString();
  let n = 0;
  /** A composition of the owner's from a contract example, with a fresh id. @param {any} from @param {(doc: any) => void} [change] */
  const seeded = async (from, change) => {
    n += 1;
    const compositionId = `mcat${String(n).padStart(9, '0')}`;
    const doc = { ...structuredClone(from), id: `p${principalId.replace(/-/g, '')}.${compositionId}`, compositionId, principalId, createdAt: at, updatedAt: at };
    delete doc.conversationId;
    change?.(doc);
    await seed(doc);
    return doc;
  };
  const checked = examples.find((/** @type {any} */ e) => e.check);
  const empty = examples.find((/** @type {any} */ e) => e.candidate.cards.length === 0);
  const seeds = [
    await seeded(checked, (doc) => void (doc.check.readBy = principalId)),
    await seeded(checked, (doc) => {
      doc.check.answer.bindings[0].holds = false;
      doc.check.answer.admissible = false;
    }),
    await seeded(checked, (doc) => {
      doc.check.candidateDigest = empty.candidate.digest;
      doc.check.answer.candidateDigest = empty.candidate.digest;
      doc.check.candidateRevision = doc.candidate.revision - 1;
    }),
  ];
  const several = await expect(b, 'compositions (several: none published, checked, not holding, stale)', paths.compose(), 200);
  const renamed = await submit(b, "rename from a row's menu", several, fresh, { intent: 'compose-rename' }, { set: { title: empty.title } });
  assert.equal(noticeIn(renamed.location), 'composition-renamed', "a row's menu renames");
  const kept = (await stored()).filter((d) => d.principalId === principalId).length;
  for (let i = kept; i < workbenchPolicy.compose.compositionsPerPrincipal; i++) seeds.push(await seeded(empty));
  const full = await expect(b, 'compositions at the limit', paths.compose(), 200);
  const refused = await submit(b, 'new composition at the limit', full, paths.compose(), { intent: 'compose-new' });
  assert.equal(noticeIn(refused.location), 'limit-compositions', 'one person keeps at most the policy limit');
  for (const doc of seeds) await owner.app.content.remove('compositions', doc.id);

  // ------------------------------------------------ rename, duplicate, delete
  const page = await expect(b, 'the story composition', story.path, 200);
  const copy = await submit(b, 'duplicate', page, story.path, { intent: 'compose-duplicate' });
  assert.equal(noticeIn(copy.location), 'composition-duplicated', 'Duplicate makes a copy');
  const copyPath = paths.composition(compositionIn(copy.location));
  const confirm = await expect(b, 'the copy: delete confirmation', paths.withQuery(copyPath, { confirm: 'delete' }), 200);
  const gone = await submit(b, 'delete the copy', confirm, copyPath, { intent: 'compose-delete' });
  assert.equal(noticeIn(gone.location), 'composition-deleted', 'Delete removes the copy');
  const freshConfirm = await expect(b, 'the new composition: delete confirmation', paths.withQuery(fresh, { confirm: 'delete' }), 200);
  const freshGone = await submit(b, 'delete the new composition', freshConfirm, fresh, { intent: 'compose-delete' });
  assert.equal(noticeIn(freshGone.location), 'composition-deleted', 'Delete removes the new composition');
  await expect(b, 'compositions (the story)', paths.compose(), 200);
}
