// Build step 3: the declared read migration in the content store (src/store/content/documents.js), and the policy's
// promotion ref kept (a clone proposal's turn is then refused at approval: the migrated digest differs).
//   node flight-work/frontier-composition-correction-20261116/work/build/09-store.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 100)}`); return s.replace(a, () => b); };

edit('src/store/migrations/content.json', (s) => {
  const m = JSON.parse(s);
  const c = m.migrations[0];
  c.drop = c.drop.filter((p) => p !== '/promotion');
  c.reason = 'Before 2026-11-16 a composition could carry a copied declaration (source), its copied operations (scenario), a whole run (runCapture), and a pending import or derivation: an architecture violation (docs/composition-by-reference.md). It is read by reference: its cards and bindings stay, the run it named becomes derivedFrom, and its digest is its meaning’s as it now stands, so a promotion proposed before cannot be approved.';
  return `${JSON.stringify(m, null, 2)}\n`;
});

edit('src/store/content/documents.js', (s) => {
  s = once(s, ` *   readDocument(collection, id, raw, report)
 *                                         AFTER reading: the same contract decides. A violating document is
 *                                         excluded (null) and counted in \`report\` (ids only, never content).`, ` *   readDocument(collection, id, raw, report)
 *                                         AFTER reading: the declared migrations (src/store/migrations/content.json,
 *                                         its own contract contracts/migrations/content.schema.json) upgrade a
 *                                         document stored under an earlier contract version, then the same contract
 *                                         decides. A violating document is excluded (null) and counted in \`report\`
 *                                         (ids only, never content).`);
  s = once(s, `import { describeErrors } from '../../lib/validate.js';\n`, `import { validate as validateMigrations } from '../../generated/validators/content-migrations.js';
import { describeErrors } from '../../lib/validate.js';
import { candidateDigest } from '../../lib/composition.js';
import fs from 'node:fs';
`);
  s = once(s, `/**
 * A stored document as read back: parsed, then judged by its contract.`, `/**
 * @typedef {{id: string, collections: string[], reason: string, when: string[], gather?: {to: string, from: Record<string, string>}[], drop?: string[], redigest?: string[]}} ContentMigration
 */

/** The declared content migrations, contract-checked once, in application order. @returns {ContentMigration[]} */
function loadMigrations() {
  const data = JSON.parse(fs.readFileSync(new URL('../migrations/content.json', import.meta.url), 'utf8'));
  if (!validateMigrations(data)) throw new Error(\`src/store/migrations/content.json violates contracts/migrations/content.schema.json:\n  \${describeErrors(validateMigrations.errors).join('\n  ')}\`);
  return data.migrations;
}
const MIGRATIONS = Object.freeze(loadMigrations());

/** The members a pointer walks (object members only, as the migrations contract allows). @param {string} pointer */
const stepsOf = (pointer) => pointer.split('/').slice(1);
/** The value at a pointer, or undefined. @param {any} doc @param {string} pointer */
const valueAt = (doc, pointer) => stepsOf(pointer).reduce((v, k) => (v !== null && typeof v === 'object' && !Array.isArray(v) && Object.hasOwn(v, k) ? v[k] : undefined), doc);
/** The object that holds a pointer's last member, made along the way when \`make\`. @param {any} doc @param {string} pointer @param {boolean} make */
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
 * A stored document as read back: parsed, migrated (migrateDocument), then judged by its contract.`);
  s = once(s, `  const { validate } = COLLECTIONS[collection];
  if (doc !== undefined && validate(doc) && doc.id === id) return doc;`, `  if (doc !== undefined) doc = migrateDocument(collection, doc).doc;
  const { validate } = COLLECTIONS[collection];
  if (doc !== undefined && validate(doc) && doc.id === id) return doc;`);
  return s;
});
