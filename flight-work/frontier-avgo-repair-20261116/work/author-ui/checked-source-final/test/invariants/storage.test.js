// @ts-check
/**
 * Ring 0 guards for durable lead storage (docs/testing.md, G8–G10): failures here lose or corrupt leads
 * silently. Leads come from the lead-form contracts, legacy records from the declared migrations, limits
 * from the storage policy. Every store is exercised the same way: memory, file, and Azure Table (fake service).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMemoryStore } from '../../src/store/memory.js';
import { createFileStore } from '../../src/store/file.js';
import { createTableStore } from '../../src/store/table.js';
import { bearerAuth, cachedTokenProvider, sharedKeyAuth } from '../../src/store/azure-auth.js';
import { newLeadId } from '../../src/store/keys.js';
import { LeadContractError, newReadReport } from '../../src/store/records.js';
import { loadData } from '../../src/lib/data.js';
import { storagePolicy } from '../../src/policy/storage.js';
import { formIds, storedLead } from '../helpers/leads.js';
import { DEV_KEY, fakeTableServer } from '../helpers/table-fake.js';

const { migrations } = /** @type {{migrations: {id: string, type: string, rename: Record<string, string>}[]}} */ (loadData('store/migrations/lead.json'));

/** @param {import('node:test').TestContext} t */
function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-guard-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** @param {import('node:test').TestContext} t */
async function tableStore(t) {
  const fake = await fakeTableServer(t);
  const store = createTableStore({ endpoint: fake.endpoint, tableName: 'leads', auth: sharedKeyAuth({ account: 'devstoreaccount1', key: DEV_KEY }), retryDelaysMs: [] });
  await store.init();
  return { store, fake };
}

/** One stored record per declared migration, in its pre-migration shape. */
const legacyRecords = () =>
  migrations.map((m) => {
    const record = /** @type {Record<string, unknown>} */ ({ ...storedLead(m.type, { include: Object.values(m.rename) }), id: newLeadId() });
    for (const [from, to] of Object.entries(m.rename)) {
      record[from] = record[to];
      delete record[to];
    }
    return record;
  });

test('G8: every store refuses a lead that violates the lead contract, writes nothing, and reports no lead content', async (t) => {
  const file = createFileStore({ dir: tempDir(t) });
  const table = await tableStore(t);
  const stores = { memory: createMemoryStore(), file, table: table.store };
  for (const formId of formIds) {
    const valid = storedLead(formId);
    const content = Object.values(valid).filter((v) => typeof v === 'string' && v.length >= 8 && v !== valid.createdAt && v !== valid.source && v !== valid.userAgent);
    const violations = [
      { ...valid, undeclaredField: 'x' },
      { ...valid, type: 'no-such-form' },
      { ...valid, createdAt: 'not-a-timestamp' },
    ];
    for (const [name, store] of Object.entries(stores)) {
      for (const value of violations) {
        await assert.rejects(
          store.save(value),
          (err) => err instanceof LeadContractError && err.problems.length > 0 && content.every((c) => !err.message.includes(String(c))),
          `${name} store refuses ${JSON.stringify(Object.keys(value))}`
        );
      }
    }
  }
  for (const [name, store] of Object.entries(stores)) assert.deepEqual(await store.list(), [], `${name} store wrote nothing`);
  assert.deepEqual(table.fake.insertedEntities(), [], 'no entity reached Azure');
});

test('G9: legacy records are migrated on read without being rewritten; violating and corrupt records are excluded and counted', async (t) => {
  const file = createFileStore({ dir: tempDir(t) });
  await file.init();
  const legacy = legacyRecords();
  const [someForm] = formIds;
  const violating = { ...storedLead(someForm), id: newLeadId(), undeclaredField: 'x' };
  fs.appendFileSync(file.file, `${[...legacy.map((r) => JSON.stringify(r)), JSON.stringify(violating), '{truncated'].join('\n')}\n`);
  const before = fs.readFileSync(file.file, 'utf8');
  const fileReport = newReadReport();
  const fromFile = await file.list({ report: fileReport });
  assert.equal(fromFile.length, legacy.length, 'every legacy record is readable');
  assert.deepEqual({ unreadable: fileReport.unreadable, migrated: fileReport.migrated }, { unreadable: 2, migrated: legacy.length });
  assert.deepEqual(new Set(fileReport.unreadableIds), new Set([violating.id, '(no id)']), 'excluded records are counted by id (no content)');
  assert.equal(fs.readFileSync(file.file, 'utf8'), before, 'reading never rewrites stored records');

  const { store, fake } = await tableStore(t);
  for (const record of legacy) {
    const { id, type, ...fields } = record;
    fake.tables.get('leads')?.push({ PartitionKey: String(type), RowKey: String(id), ...fields });
  }
  const tableReport = newReadReport();
  assert.equal((await store.list({ report: tableReport })).length, legacy.length);
  assert.equal(tableReport.migrated, legacy.length);
});

test('G10: the Table store keeps working when its token expires: refreshed before expiry, and once after a 401', async (t) => {
  // Before expiry: a cached token is replaced once it is inside the policy's refresh margin.
  let now = 1_000_000;
  let issued = 0;
  const lifetimeMs = 2 * storagePolicy.tokens.refreshMarginSeconds * 1000;
  const provider = cachedTokenProvider(async () => ({ token: `t${++issued}`, expiresOnMs: now + lifetimeMs }), { now: () => now });
  assert.equal(await provider.getToken(), 't1');
  now += lifetimeMs - storagePolicy.tokens.refreshMarginSeconds * 1000 - 1;
  assert.equal(await provider.getToken(), 't1', 'still outside the refresh margin');
  now += 2;
  assert.equal(await provider.getToken(), 't2', 'refreshed inside the refresh margin');

  // After a 401: the store fetches a new token once and the write succeeds.
  let minted = 0;
  const fake = await fakeTableServer(t, { requireAuth: (req) => req.headers.authorization !== 'Bearer stale-1' });
  const store = createTableStore({
    endpoint: fake.endpoint,
    tableName: 'leads',
    auth: bearerAuth(cachedTokenProvider(async () => ({ token: `stale-${++minted}`, expiresOnMs: Date.now() + 3_600_000 }))),
    retryDelaysMs: [],
  });
  await store.init();
  const [formId] = formIds;
  await store.save(storedLead(formId));
  assert.equal((await store.list()).length, 1, 'the lead was written after the token refresh');
  assert.equal(minted, 2, 'exactly one refresh');
});
