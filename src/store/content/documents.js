// @ts-check
/**
 * CMS documents crossing the storage boundary (Ring 0). Every ContentStore goes through this module, the
 * way every LeadStore goes through ../records.js:
 *
 *   assertDocument(collection, id, doc)   BEFORE writing: the collection's contract (contracts/cms/*.schema.json,
 *                                         generated validator). A violation is a server bug: ContentContractError,
 *                                         never a silent write.
 *   readDocument(collection, id, raw, report)
 *                                         AFTER reading: the declared migrations (src/store/migrations/content.json,
 *                                         its own contract contracts/migrations/content.schema.json) upgrade a
 *                                         document stored under an earlier contract version, then the same contract
 *                                         decides. A violating document is excluded (null) and counted in `report`
 *                                         (ids only, never content).
 *
 * The set of collections and the contract of each is this registry; stores never name a contract themselves.
 */
import { validate as validateSceneComposition } from '../../generated/validators/workbench-scene-composition.js';
import { validate as validateSceneModelCall } from '../../generated/validators/workbench-scene-model-call.js';
import { validate as validateCoachSession } from '../../generated/validators/workbench-workspace-coach-session.js';
import { validate as validateCoachCall } from '../../generated/validators/workbench-workspace-coach-call.js';
import { validate as validateArticle } from '../../generated/validators/cms-article.js';
import { validate as validateAuthor } from '../../generated/validators/cms-author.js';
import { validate as validateCategory } from '../../generated/validators/cms-category.js';
import { validate as validateMedia } from '../../generated/validators/cms-media.js';
import { validate as validateMark } from '../../generated/validators/cms-mark.js';
import { validate as validateDesign } from '../../generated/validators/cms-design.js';
import { validate as validateRevision } from '../../generated/validators/cms-revision.js';
import { validate as validateSettings } from '../../generated/validators/cms-settings.js';
import { validate as validateVideo } from '../../generated/validators/cms-video.js';
import { validate as validateReading } from '../../generated/validators/cms-estate-reading.js';
import { validate as validateConversation } from '../../generated/validators/workbench-conversation.js';
import { validate as validateViewRecord } from '../../generated/validators/workbench-view-record.js';
import { validate as validateViewRevision } from '../../generated/validators/workbench-view-revision.js';
import { validate as validateInspection } from '../../generated/validators/workbench-inspection.js';
import { validate as validateComposition } from '../../generated/validators/workbench-composition.js';
import { validate as validateCompositionRevision } from '../../generated/validators/workbench-composition-revision.js';
import { validate as validateQueryCapture } from '../../generated/validators/workbench-query-capture.js';
import { validate as validateRunAccount } from '../../generated/validators/workbench-run-account.js';
import { validate as validateEvaluation } from '../../generated/validators/workbench-evaluation.js';
import { validate as validateAuthoringDraft } from '../../generated/validators/workbench-authoring-draft.js';
import { validate as validateAuthoringRevision } from '../../generated/validators/workbench-authoring-revision.js';
import { validate as validateAuthoringProfile } from '../../generated/validators/workbench-authoring-profile.js';
import { validate as validateRetainedOutcome } from '../../generated/validators/workbench-retained-outcome.js';
import { validate as validateSceneArtifact } from '../../generated/validators/workbench-learning-scene-artifact.js';
import { validate as validateMigrations } from '../../generated/validators/content-migrations.js';
import { describeErrors } from '../../lib/validate.js';
import { candidateDigest } from '../../lib/composition.js';
import fs from 'node:fs';

/** @typedef {'scene-compositions'|'scene-model-calls'|'workspace-coach-sessions'|'workspace-coach-calls'|'articles'|'revisions'|'authors'|'categories'|'videos'|'media'|'marks'|'designs'|'settings'|'readings'|'workbench'|'views'|'view-revisions'|'inspections'|'compositions'|'composition-revisions'|'captures'|'run-accounts'|'evaluations'|'authoring-drafts'|'authoring-revisions'|'authoring-profiles'|'retained-outcomes'|'learning-scene-artifacts'} Collection */
/** @typedef {import('../../lib/validate.js').Validator} Validator */

/** @type {Readonly<Record<Collection, {contract: string, validate: Validator}>>} */
export const COLLECTIONS = Object.freeze({
  'scene-compositions': { contract: 'https://www.sidefx.io/contracts/workbench/scene-composition/v2.json', validate: validateSceneComposition },
  'scene-model-calls': { contract: 'https://www.sidefx.io/contracts/workbench/scene-model-call/v1.json', validate: validateSceneModelCall },
  // One person's conversations with a workspace's coach, keyed by principal (W6), and the estate calls behind each turn, kept by
  // run identity and digest, never the model's output (composition by reference, CE3).
  'workspace-coach-sessions': { contract: 'https://www.sidefx.io/contracts/workbench/workspace-coach-session/v1.json', validate: validateCoachSession },
  'workspace-coach-calls': { contract: 'https://www.sidefx.io/contracts/workbench/workspace-coach-call/v1.json', validate: validateCoachCall },
  articles: { contract: 'https://www.sidefx.io/contracts/cms/article/v2.json', validate: /** @type {Validator} */ (validateArticle) },
  revisions: { contract: 'https://www.sidefx.io/contracts/cms/revision/v2.json', validate: /** @type {Validator} */ (validateRevision) },
  authors: { contract: 'https://www.sidefx.io/contracts/cms/author/v2.json', validate: /** @type {Validator} */ (validateAuthor) },
  categories: { contract: 'https://www.sidefx.io/contracts/cms/category/v2.json', validate: /** @type {Validator} */ (validateCategory) },
  videos: { contract: 'https://www.sidefx.io/contracts/cms/video/v2.json', validate: /** @type {Validator} */ (validateVideo) },
  media: { contract: 'https://www.sidefx.io/contracts/cms/media/v2.json', validate: /** @type {Validator} */ (validateMedia) },
  // Product logos named by reference as mark:<id> (designs/marks); their files are binaries mark-<digest 24>, apart from media's.
  marks: { contract: 'https://www.sidefx.io/contracts/cms/mark/v1.json', validate: /** @type {Validator} */ (validateMark) },
  designs: { contract: 'https://www.sidefx.io/contracts/cms/design/v1.json', validate: /** @type {Validator} */ (validateDesign) },
  settings: { contract: 'https://www.sidefx.io/contracts/cms/settings/v2.json', validate: /** @type {Validator} */ (validateSettings) },
  readings: { contract: 'https://www.sidefx.io/contracts/cms/estate-reading/v1.json', validate: /** @type {Validator} */ (validateReading) },
  // One person's workbench conversations (docs/workbench-plan.md section 7), keyed by principal (W6).
  workbench: { contract: 'https://www.sidefx.io/contracts/workbench/conversation/v7.json', validate: /** @type {Validator} */ (validateConversation) },
  views: { contract: 'https://www.sidefx.io/contracts/workbench/view-record/v2.json', validate: /** @type {Validator} */ (validateViewRecord) },
  'view-revisions': { contract: 'https://www.sidefx.io/contracts/workbench/view-revision/v2.json', validate: /** @type {Validator} */ (validateViewRevision) },
  // Provider inspections read from the registry, each with who read it and when (docs/gcp-integration-plan.md GD10).
  inspections: { contract: 'https://www.sidefx.io/contracts/workbench/inspection/v1.json', validate: /** @type {Validator} */ (validateInspection) },
  // One person's compositions and their kept candidate revisions (docs/capability-composer-plan.md 7.3), keyed by
  // principal (CC12). A revision is written once, create-only.
  compositions: { contract: 'https://www.sidefx.io/contracts/workbench/composition/v12.json', validate: /** @type {Validator} */ (validateComposition) },
  'composition-revisions': { contract: 'https://www.sidefx.io/contracts/workbench/composition-revision/v9.json', validate: /** @type {Validator} */ (validateCompositionRevision) },
  // What approved runs of declared estate query capabilities answered (service conditions, incidents, one incident,
  // rehearsals, one rehearsal), each with whose run it was, create-only under <surface>[.<subject>].<sequence>
  // (docs/incident-operations-plan.md 3.5, 7.3, RD7, RI7), and each person's kept run accounts, create-only under
  // p<principal>.<runId> (7.8, RN2).
  captures: { contract: 'https://www.sidefx.io/contracts/workbench/query-capture/v1.json', validate: /** @type {Validator} */ (validateQueryCapture) },
  'run-accounts': { contract: 'https://www.sidefx.io/contracts/workbench/run-account/v1.json', validate: /** @type {Validator} */ (validateRunAccount) },
  // Kept service-level evaluations, each what an approved run of the evaluate act answered, create-only under
  // <service>.<sequence> (docs/gcp-integration-plan.md GD10, M2; docs/incident-operations-plan.md 7.3). The health track's.
  evaluations: { contract: 'https://www.sidefx.io/contracts/workbench/evaluation/v1.json', validate: /** @type {Validator} */ (validateEvaluation) },
  // One person's capability drafts and their kept revisions (docs/capability-authoring-port-assessment.md), keyed by
  // principal (W6). A revision is written once, create-only.
  'authoring-drafts': { contract: 'https://www.sidefx.io/contracts/workbench/authoring-draft/v4.json', validate: /** @type {Validator} */ (validateAuthoringDraft) },
  'authoring-revisions': { contract: 'https://www.sidefx.io/contracts/workbench/authoring-revision/v3.json', validate: /** @type {Validator} */ (validateAuthoringRevision) },
  // One person's retained profile definitions (docs/authoring-conformance-plan.md 6.5), keyed by principal (W6), each
  // written once, create-only, and reusable by all their drafts.
  'authoring-profiles': { contract: 'https://www.sidefx.io/contracts/workbench/authoring-profile/v2.json', validate: /** @type {Validator} */ (validateAuthoringProfile) },
  // The final capabilities' structured outcomes a person's finished turns keep whole (Consumer Stability C09; the audit's
  // F03), one per run, create-only under p<principal>.<runId> (W6), each referenced by its turn's result by digest.
  'retained-outcomes': { contract: 'https://www.sidefx.io/contracts/workbench/retained-outcome/v1.json', validate: /** @type {Validator} */ (validateRetainedOutcome) },
  // A landed Scene Builder scene, kept once under its content digest; its composition names it by identity and digest.
  'learning-scene-artifacts': { contract: 'https://www.sidefx.io/contracts/workbench/learning-scene-artifact/v2.json', validate: /** @type {Validator} */ (validateSceneArtifact) },
});

/** @type {readonly Collection[]} */
export const COLLECTION_NAMES = Object.freeze(/** @type {Collection[]} */ (Object.keys(COLLECTIONS)));

/**
 * Storage key of a document or binary: what every id contract allows (slugs, generated ids, YouTube ids,
 * media hashes, revision ids), and nothing that could step outside a directory or a blob prefix.
 */
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

/** A document that violates its collection's contract was about to be written. */
export class ContentContractError extends Error {
  /** @param {Collection} collection @param {string[]} problems value-free descriptions */
  constructor(collection, problems) {
    super(`${collection} document violates ${COLLECTIONS[collection]?.contract ?? 'its contract'}: ${problems.join('; ')}`);
    this.name = 'ContentContractError';
    this.collection = collection;
    this.problems = problems;
  }
}

/** A conditional write lost a race: the document changed (or appeared) since it was read. */
export class ContentConflictError extends Error {
  /** @param {Collection} collection @param {string} id */
  constructor(collection, id) {
    super(`${collection}/${id} changed since it was read`);
    this.name = 'ContentConflictError';
    this.collection = collection;
    this.id = id;
  }
}

/**
 * @param {string} collection
 * @returns {asserts collection is Collection}
 */
export function assertCollection(collection) {
  if (!Object.hasOwn(COLLECTIONS, collection)) throw new Error(`unknown content collection "${collection}"`);
}

/** @param {string} id */
export function assertSafeId(id) {
  if (typeof id !== 'string' || !SAFE_ID.test(id) || id.includes('..')) throw new Error('invalid content document id');
}

/**
 * @param {Collection} collection @param {string} id @param {unknown} doc
 * @throws {ContentContractError}
 */
export function assertDocument(collection, id, doc) {
  assertCollection(collection);
  assertSafeId(id);
  const { validate } = COLLECTIONS[collection];
  if (!validate(doc)) throw new ContentContractError(collection, describeErrors(validate.errors));
  if (/** @type {{id?: unknown}} */ (doc).id !== id) throw new ContentContractError(collection, ['/id does not match the storage key']);
}

/** @typedef {{unreadable: number, unreadableIds: string[]}} ContentReadReport */

/** @returns {ContentReadReport} */
export function newContentReadReport() {
  return { unreadable: 0, unreadableIds: [] };
}

/**
 * @typedef {{id: string, collections: string[], reason: string, when: string[], gather?: {to: string, from: Record<string, string>}[], drop?: string[], redigest?: string[]}} ContentMigration
 */

/** The declared content migrations, contract-checked once, in application order. @returns {ContentMigration[]} */
function loadMigrations() {
  const data = JSON.parse(fs.readFileSync(new URL('../migrations/content.json', import.meta.url), 'utf8'));
  if (!validateMigrations(data)) throw new Error(`src/store/migrations/content.json violates contracts/migrations/content.schema.json: ${describeErrors(validateMigrations.errors).join('; ')}`);
  return data.migrations;
}
const MIGRATIONS = Object.freeze(loadMigrations());

/** The members a pointer walks (object members only, as the migrations contract allows). @param {string} pointer */
const stepsOf = (pointer) => pointer.split('/').slice(1);
/** The value at a pointer, or undefined. @param {any} doc @param {string} pointer */
const valueAt = (doc, pointer) => stepsOf(pointer).reduce((v, k) => (v !== null && typeof v === 'object' && !Array.isArray(v) && Object.hasOwn(v, k) ? v[k] : undefined), doc);
/** The object that holds a pointer's last member, made along the way when `make`. @param {any} doc @param {string} pointer @param {boolean} make */
const holderOf = (doc, pointer, make) => {
  let v = doc;
  for (const k of stepsOf(pointer).slice(0, -1)) {
    if (v[k] === undefined && make) v[k] = {};
    v = v[k];
    if (v === null || typeof v !== 'object' || Array.isArray(v)) return undefined;
  }
  return v;
};

/**
 * Apply the declared migrations for a collection to a parsed document (a copy when any applies).
 * @param {Collection} collection @param {any} doc
 * @returns {{doc: any, applied: string[]}}
 */
export function migrateDocument(collection, doc) {
  /** @type {string[]} */
  const applied = [];
  let out = doc;
  for (const m of MIGRATIONS) {
    if (!m.collections.includes(collection) || out === null || typeof out !== 'object' || !m.when.some((p) => valueAt(out, p) !== undefined)) continue;
    out = structuredClone(out);
    for (const g of m.gather ?? []) {
      if (valueAt(out, g.to) !== undefined) continue;
      const made = Object.fromEntries(Object.entries(g.from).map(([k, p]) => [k, valueAt(out, p)]));
      if (Object.values(made).some((v) => v === undefined)) continue;
      const holder = holderOf(out, g.to, true);
      if (holder) holder[stepsOf(g.to).at(-1) ?? ''] = made;
    }
    for (const p of m.drop ?? []) {
      const holder = holderOf(out, p, false);
      if (holder) delete holder[stepsOf(p).at(-1) ?? ''];
    }
    for (const p of m.redigest ?? []) {
      const candidate = valueAt(out, p);
      if (candidate && Array.isArray(candidate.cards) && Array.isArray(candidate.bindings)) candidate.digest = candidateDigest(candidate);
    }
    applied.push(m.id);
  }
  return { doc: out, applied };
}

/**
 * A stored document as read back: parsed, migrated (migrateDocument), then judged by its contract. Violators (and unparseable bytes)
 * are excluded and counted.
 * @param {Collection} collection @param {string} id @param {string} raw stored JSON text
 * @param {ContentReadReport} [report]
 * @returns {any | null}
 */
export function readDocument(collection, id, raw, report) {
  let doc;
  try {
    doc = JSON.parse(raw);
  } catch {
    doc = undefined;
  }
  if (doc !== undefined) doc = migrateDocument(collection, doc).doc;
  const { validate } = COLLECTIONS[collection];
  if (doc !== undefined && validate(doc) && doc.id === id) return doc;
  if (report) {
    report.unreadable += 1;
    report.unreadableIds.push(`${collection}/${id}`);
  }
  return null;
}

/**
 * @typedef {{doc: any, etag: string}} StoredDocument
 *
 * The CMS storage boundary. Real stores (memory, file, Azure Blob) validate every document against its
 * collection's contract before writing and after reading (this module).
 * @typedef {Object} ContentStore
 * @property {'memory'|'file'|'azure-blob'} kind
 * @property {string} describe                                      where content lives (logged at startup)
 * @property {() => Promise<void>} init                              prepare storage (create container / directory)
 * @property {(collection: Collection, id: string) => Promise<StoredDocument | null>} get
 *           null when absent, or when the stored document violates its contract
 * @property {(collection: Collection, opts?: {prefix?: string, report?: ContentReadReport}) => Promise<StoredDocument[]>} list
 *           every contract-valid document of the collection (whose id starts with `prefix`), in id order;
 *           violators are excluded and counted in `report`
 * @property {(collection: Collection, id: string, doc: object, opts?: {ifMatch?: string | null}) => Promise<{etag: string}>} put
 *           validates first (ContentContractError). ifMatch: an etag the stored document must still have, or
 *           null for "must not exist yet"; otherwise ContentConflictError. Omitted: unconditional.
 * @property {(collection: Collection, id: string) => Promise<void>} remove
 * @property {(id: string) => Promise<{bytes: Buffer, etag: string} | null>} getBinary   media bytes by media id
 * @property {(id: string, bytes: Buffer, contentType: string) => Promise<void>} putBinary
 * @property {(id: string) => Promise<void>} removeBinary                               absent is not an error
 * @property {() => Promise<void>} check                             throws when storage is unusable
 */
