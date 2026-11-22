// @ts-check
/**
 * The views track's observation tests (docs/incident-operations-plan.md IN3, 4.5's V8 row, 6.8), called by ./workbench-ops.js
 * driveOperations. The three new primitives (timeline, relations, comparison) are rendered from their contracts' model
 * examples by ./workbench-views.js, which renders every primitive of the generated enum; here:
 *
 *   records   every record sample the external contracts' examples hold (contracts/external/**: the reads' records and,
 *             once the estate's record contracts are in, theirs) is drawn through its view, one fixture per record
 *             contract (test/fixtures/record-views, from the design's views in designs/incident-operations/js/records.js).
 *             A sample that does not match its view fails here naming the pointer, what was expected and what was
 *             found (V6: a mismatch is named, never hidden); one record made not to match is drawn as the named mismatch.
 *   publish   an editor with workbench and views saves and publishes every fixture through the Views editor's forms,
 *             previewing it against their own retained turns (each record sample, kept as a turn's reply): publication
 *             refuses a view that leaves a member of a sample unaccounted for or a code without a label (V5), so every
 *             fixture accounts for every record sample. Their conversations then draw each record through its view.
 *   V8        the owner, who also holds operations, previews a kept incident's records (the incident track's drive keeps
 *             one) and publishes their views from those samples alone; the incident's pages then draw through them.
 *             The editor without operations gets none of them: a kept record named as a sample is not found (RI11).
 *   X2        none of it admits a run.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { INCIDENT_SECTIONS } from '../../src/lib/workbench-paths.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { operationsCopy } from '../../src/content/workbench.js';
import { resolveOutcome } from '../../src/lib/outcome-view.js';
import { contractId, contractValidator, exampleOf } from './contracts.js';
import { noticeIn } from './workbench-compose.js';
import { capturesOf, paths, schemaOf } from './workbench-ops.js';

/** The record-view fixtures, one per record contract (manifest source: workbench/outcome-view). */
const FIXTURES = path.join(ROOT_DIR, 'test', 'fixtures', 'record-views');
/** @type {Record<string, any>[]} */
export const RECORD_VIEWS = fs.readdirSync(FIXTURES).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(FIXTURES, f), 'utf8')));
const VIEW_OF = new Map(RECORD_VIEWS.map((v) => [v.contractId, v]));

/** The external contracts, whose examples are the records as the estate answers them (plan 8: examples are part of the contract). */
const EXTERNAL = path.join(ROOT_DIR, 'contracts', 'external');

/**
 * Every record sample a view fixture draws: each distinct object naming one of their contracts, anywhere in the examples
 * of the contracts under contracts/external.
 * @returns {Map<string, Record<string, any>[]>}
 */
export function recordSamples() {
  /** @type {Map<string, Map<string, Record<string, any>>>} */
  const found = new Map();
  /** @param {unknown} node */
  const walk = (node) => {
    if (Array.isArray(node)) return void node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    const id = /** @type {any} */ (node).contractId;
    if (typeof id === 'string' && VIEW_OF.has(id)) {
      if (!found.has(id)) found.set(id, new Map());
      found.get(id)?.set(JSON.stringify(node), /** @type {Record<string, any>} */ (node));
    }
    Object.values(node).forEach(walk);
  };
  /** @param {string} rel a directory under contracts/ */
  const visit = (rel) => {
    for (const entry of fs.readdirSync(path.join(ROOT_DIR, 'contracts', rel), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.isDirectory()) visit(`${rel}/${entry.name}`);
      else if (entry.name.endsWith('.schema.json')) walk(/** @type {any} */ (contractValidator().getSchema(contractId(`${rel}/${entry.name}`)))?.schema.examples ?? []);
    }
  };
  visit(path.basename(EXTERNAL));
  return new Map([...found].map(([id, m]) => [id, [...m.values()]]));
}

/** A base-36 id of a given width from a number (the observation tests' own conversation and turn ids). @param {string} prefix @param {number} n @param {number} width */
const idOf = (prefix, n, width) => `${prefix}${n.toString(36).padStart(width, '0')}`;

/** @param {import('./workbench-ops.js').OperationsDrive} d */
export async function driveViews(d) {
  const { b, owner, clock, expect, submit, stored } = d;
  const samples = recordSamples();
  const bounds = workbenchPolicy.outcomes;
  const saveIntent = exampleOf(contractId('workbench/input/view-save.schema.json')).intent;
  const publishIntent = exampleOf(contractId('workbench/input/view-publish.schema.json')).intent;

  // ------------------------------------------------- every record sample through its view (V6: a mismatch is named)
  for (const [id, list] of samples) {
    for (const [i, value] of list.entries()) {
      const model = resolveOutcome({ kind: 'outcome', contractId: id, value, data: JSON.stringify(value) }, { bounds, views: (c) => VIEW_OF.get(c) });
      if (model.kind === 'mismatch') assert.fail(`${id} sample ${i + 1} does not match its view: expected ${model.mismatch.expected} at ${model.mismatch.pointer}, found ${model.mismatch.actual}`);
      assert.equal(model.kind, 'view', `${id} sample ${i + 1} is drawn through its view`);
    }
  }

  /**
   * Save, preview and publish one fixture through the editor's forms, previewing against `sample`.
   * @param {import('./workbench-ops.js').OperationsDrive['b']} br @param {string} who @param {Record<string, any>} declaration @param {string} sample
   */
  const publish = async (br, who, declaration, sample) => {
    const id = declaration.contractId;
    const action = paths.withQuery(paths.view(id), { sample });
    const fresh = await expect(br, `${who}: the ${id} view editor`, action, 200);
    const text = JSON.stringify(declaration);
    await submit(br, `${who}: preview the ${id} view`, fresh, action, { intent: saveIntent }, { status: 200, set: { declaration: text, mode: 'preview' } });
    const saved = await submit(br, `${who}: save the ${id} view`, fresh, action, { intent: saveIntent }, { set: { declaration: text } });
    assert.equal(noticeIn(saved.location), 'view-saved', `${who}: the ${id} view saves`);
    const published = await submit(br, `${who}: publish the ${id} view`, saved.page, action, { intent: publishIntent });
    assert.equal(noticeIn(published.location), 'view-published', `${who}: the ${id} view publishes: every member of every sample accounted for, every code labeled (V5)`);
    return published.page;
  };

  // ------------------------------------------------- an editor with workbench and views, without operations
  const editor = await d.bootViewer(['workbench', 'views']);
  const eb = editor.browser;
  const principal = editor.principalId.toLowerCase();
  const conversation = structuredClone(schemaOf('workbench/conversation.schema.json').examples[0]);
  const turn = conversation.turns[0];
  const at = new Date(clock.t - 3_600_000).toISOString();
  /** The editor's own conversation holding a contract's record samples, one turn's reply each. @type {Map<string, {conversationId: string, turns: string[]}>} */
  const held = new Map();
  let n = 0;
  for (const [id, list] of samples) {
    const conversationId = idOf('c', ++n, 12);
    const turns = list.map((value, i) => ({ ...turn, turnId: idOf('t', n * 100 + i, 10), createdAt: at, result: { ...turn.result, output: { ...turn.result.output, reply: JSON.stringify(value) } } }));
    await editor.app.content.put('workbench', `p${principal.replace(/-/g, '')}.${conversationId}`, { ...conversation, id: `p${principal.replace(/-/g, '')}.${conversationId}`, principalId: principal, conversationId, title: VIEW_OF.get(id)?.name, createdAt: at, updatedAt: at, turns });
    held.set(id, { conversationId, turns: turns.map((x) => x.turnId) });
  }
  // A kept incident capture in the editor's store too (the capture contract's example), so a kept record named as their
  // sample is refused for their role (RI11).
  const capture = capturesOf('incident')[0];
  await editor.app.content.put('captures', capture.id, capture);
  await expect(eb, 'editor without operations: Views (their own record samples)', paths.views(), 200);
  await expect(eb, 'editor without operations: a kept incident\'s record as a sample (404, RI11)', paths.withQuery(paths.view(capture.outcome.record.contractId), { sample: `${capture.subject}.${capture.sequence}.r0` }), 404);
  for (const view of RECORD_VIEWS) {
    const own = held.get(view.contractId);
    if (!own) {
      d.t.diagnostic(`no record sample of ${view.contractId} in the external contracts' examples yet: its view is checked when one is`);
      continue;
    }
    await publish(eb, 'editor', view, own.turns[0]);
  }
  await expect(eb, 'editor: Views (every record view published)', paths.views(), 200);
  for (const [id, { conversationId }] of held) {
    const page = await expect(eb, `editor: the ${id} records, drawn through their view`, paths.conversation(conversationId), 200);
    assert.ok(!page.text.includes('wb-out-card-mismatch'), `every ${id} sample draws through its view`);
  }
  // One record made not to match: the card names the pointer, what was expected and what was found (V6).
  const incident = samples.get('incident.v1')?.[0];
  if (incident) {
    const { title, ...untitled } = incident;
    void title;
    const conversationId = idOf('c', ++n, 12);
    await editor.app.content.put('workbench', `p${principal.replace(/-/g, '')}.${conversationId}`, { ...conversation, id: `p${principal.replace(/-/g, '')}.${conversationId}`, principalId: principal, conversationId, createdAt: at, updatedAt: at, turns: [{ ...turn, createdAt: at, result: { ...turn.result, output: { ...turn.result.output, reply: JSON.stringify(untitled) } } }] });
    const page = await expect(eb, 'editor: an incident record without its title (the mismatch, named)', paths.conversation(conversationId), 200);
    assert.ok(page.text.includes('wb-out-card-mismatch') && page.text.includes('<code>/title</code>'), 'a record that does not match its view is drawn generically, with the pointer named (V6)');
  }

  // ------------------------------------------------- V8: the owner, who also holds operations, previews kept records
  const kept = (await stored('captures')).filter((x) => x.surface === 'incident').sort((x, y) => String(x.readAt).localeCompare(String(y.readAt)));
  assert.ok(kept.length, 'an incident capture was kept by the incident track\'s drive (RD7)');
  const latest = kept[kept.length - 1];
  const key = `${latest.subject}.${latest.sequence}`;
  const refs = [{ ref: `${key}.r0`, record: latest.outcome.record }, ...latest.outcome.records.map((/** @type {any} */ x, /** @type {number} */ i) => ({ ref: `${key}.r${i + 1}`, record: x.record }))];
  const index = await expect(b, 'owner: Views (a kept incident\'s record contracts listed)', paths.views(), 200);
  assert.ok(index.text.includes(latest.outcome.record.contractId), 'the Views tab lists the contracts a kept incident\'s records name (V8)');
  /** @type {Set<string>} */
  const done = new Set();
  for (const { ref, record } of refs) {
    const view = VIEW_OF.get(record.contractId);
    if (!view || done.has(view.contractId)) continue;
    done.add(view.contractId);
    const page = await publish(b, 'owner (kept record)', view, ref);
    assert.ok(page.text.includes(operationsCopy.views.keptRecordNote), 'the preview says it is drawn from a kept incident\'s record (V8)');
    const control = /<label for="wv-sample">([^<]*)<\/label>/.exec(page.text)?.[1];
    assert.ok(control === operationsCopy.views.keptRecord || control === operationsCopy.views.sampleEither, 'the sample control names a kept incident\'s record as one, never as the editor\'s run');
  }
  for (const { ref, record } of refs) await expect(b, `owner: the ${record.contractId} view previewed against kept record ${ref}`, paths.withQuery(paths.view(record.contractId), { sample: ref }), 200);
  // The incident's pages draw its records through the views just published (IN3).
  for (const tab of INCIDENT_SECTIONS) await expect(b, `owner: the kept incident's ${tab}, its records through their views`, paths.withQuery(paths.networkIncident(latest.subject), { tab }), 200);
  clock.t += 1_000;
  assert.equal(editor.fake.admissions.length, 0, 'previewing, saving and publishing views admits nothing (X2)');
}
