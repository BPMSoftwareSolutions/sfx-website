// Authoring in the estate database without the estate (src/server/workbench/estate-database.js over src/lib/tds.js):
// the TDS messages the client builds and reads, the literal every value travels in, and what each answer of the
// estate's own compiler and writer means for a declaration. No network: the batch runner is a stand-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TdsError, batchPayload, login7Payload, packets, parsePrelogin, parseTokens, preloginPayload } from '../../src/lib/tds.js';
import { createEstateDatabase, sqlLiteral, statement } from '../../src/server/workbench/estate-database.js';
import { estateDatabasePolicy } from '../../src/policy/estate-database.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';

const SOURCE_DIGEST = `sha256:${'1'.repeat(64)}`;
const DOCUMENT_DIGEST = `sha256:${'2'.repeat(64)}`;

// ---- TDS messages -------------------------------------------------------------------------------------------------

test('a message splits into packets of the negotiated size, only the last marked end-of-message', () => {
  const seq = { id: 0 };
  const out = packets(0x01, Buffer.alloc(10000, 7), 4096, seq);
  const sizes = [];
  for (let at = 0; at < out.length; ) {
    const length = out.readUInt16BE(at + 2);
    sizes.push([length, out[at + 1]]);
    at += length;
  }
  assert.deepEqual(sizes, [[4096, 0], [4096, 0], [10000 - 2 * 4088 + 8, 1]]);
  const empty = packets(0x12, Buffer.alloc(0), 4096, seq);
  assert.deepEqual([empty.length, empty[1]], [8, 1]);
});

test('PRELOGIN asks for encryption, and for federated authentication only when a token signs in', () => {
  assert.deepEqual(parsePrelogin(preloginPayload({ fedAuth: true })), { encryption: 1, fedAuthRequired: true });
  assert.deepEqual(parsePrelogin(preloginPayload({ fedAuth: false })), { encryption: 1, fedAuthRequired: false });
});

test('LOGIN7 with a token carries the FEDAUTH feature, echoing the server, and no password', () => {
  const token = 'eyJ0b2tlbiI6dHJ1ZX0';
  const b = login7Payload({ host: 'example.database.windows.net', database: 'sidefx', appName: 'sfx-website', auth: { kind: 'token', token }, fedAuthEcho: true });
  assert.equal(b.readUInt32LE(0), b.length);
  assert.equal(b.readUInt32LE(4), 0x74000004);
  assert.equal(b[27] & 0x10, 0x10, 'fExtension');
  assert.equal(b.readUInt16LE(46), 0, 'no password characters');
  const pointer = b.readUInt16LE(56);
  assert.equal(b.readUInt16LE(58), 4);
  const feature = b.readUInt32LE(pointer);
  assert.equal(b[feature], 0x02, 'FEDAUTH');
  assert.equal(b[feature + 5], 0x03, 'security-token library, echo on');
  const length = b.readUInt32LE(feature + 6);
  assert.equal(b.subarray(feature + 10, feature + 10 + length).toString('utf16le'), token);
  assert.equal(b[b.length - 1], 0xff);
  const database = b.subarray(b.readUInt16LE(68), b.readUInt16LE(68) + b.readUInt16LE(70) * 2).toString('utf16le');
  assert.equal(database, 'sidefx');
});

test('LOGIN7 with a SQL login carries the user and the obfuscated password, and no extension', () => {
  const b = login7Payload({ host: 'h', database: 'd', appName: 'a', auth: { kind: 'login', user: 'u1', password: "p'w" }, fedAuthEcho: false });
  assert.equal(b[27] & 0x10, 0);
  const at = b.readUInt16LE(44);
  const chars = b.readUInt16LE(46);
  const unscrambled = Buffer.from(b.subarray(at, at + chars * 2).map((x) => {
    const y = x ^ 0xa5;
    return ((y & 0x0f) << 4) | (y >> 4);
  }));
  assert.equal(unscrambled.toString('utf16le'), "p'w");
  assert.equal(b.subarray(b.readUInt16LE(40), b.readUInt16LE(40) + 4).toString('utf16le'), 'u1');
});

test('SQL_BATCH carries the auto-commit transaction header, then the text', () => {
  const b = batchPayload("SELECT N'é'");
  assert.equal(b.readUInt32LE(0), 22);
  assert.equal(b.readUInt16LE(8), 2);
  assert.equal(b.subarray(22).toString('utf16le'), "SELECT N'é'");
});

/** Token builders for a reply. */
const u8 = (n) => Buffer.from([n]);
const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
const i32 = (n) => { const b = Buffer.alloc(4); b.writeInt32LE(n); return b; };
const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
const bVarchar = (s) => Buffer.concat([u8(s.length), Buffer.from(s, 'utf16le')]);
const usVarchar = (s) => Buffer.concat([u16(s.length), Buffer.from(s, 'utf16le')]);
const message = (token, number, text) => {
  const body = Buffer.concat([i32(number), u8(1), u8(16), usVarchar(text), bVarchar('srv'), bVarchar('model.apply_declared_change'), i32(3)]);
  return Buffer.concat([u8(token), u16(body.length), body]);
};

test('a reply reads into result sets, messages and errors: MAX text, integers and a NULL in a compressed row', () => {
  const json = '{"status":"COMPILED"}';
  const text = Buffer.from(json, 'utf16le');
  const reply = Buffer.concat([
    u8(0x81), u16(2),
    u32(0), u16(0), u8(0xe7), u16(0xffff), Buffer.alloc(5), bVarchar('value'),
    u32(0), u16(0), u8(0x26), u8(4), bVarchar('n'),
    u8(0xd1), u64(text.length), u32(text.length), text, u32(0), u8(4), i32(42),
    u8(0xd2), u8(0b01), u8(4), i32(7),
    u8(0xfd), u16(0x10), u16(0xc1), u64(2),
    message(0xab, 5701, 'Changed database context.'),
    message(0xaa, 51000, 'DSL_VALUE_INVALID'),
    u8(0xfd), u16(0x02), u16(0), u64(0),
  ]);
  const read = parseTokens(reply);
  assert.deepEqual(read.resultSets, [{ columns: ['value', 'n'], rows: [[json, 42], [null, 7]] }]);
  assert.deepEqual(read.messages.map((m) => m.number), [5701]);
  assert.deepEqual(read.errors.map((e) => [e.number, e.message, e.procedure, e.line]), [[51000, 'DSL_VALUE_INVALID', 'model.apply_declared_change', 3]]);
});

test('a login reply yields its acknowledgement, the negotiated packet size and an Azure SQL route', () => {
  const packetSize = Buffer.concat([u8(4), bVarchar('8000'), bVarchar('4096')]);
  const routeValue = Buffer.concat([u8(0), u16(11003), usVarchar('worker.example.database.windows.net')]);
  const route = Buffer.concat([u8(20), u16(routeValue.length), routeValue, u16(0)]);
  const ack = Buffer.concat([u8(0x74), u32(0x74000004), bVarchar('Microsoft SQL Server'), u32(0x10000000)]);
  const reply = Buffer.concat([
    u8(0xe3), u16(packetSize.length), packetSize,
    u8(0xad), u16(ack.length), ack,
    u8(0xae), u8(0x02), u32(0), u8(0xff),
    u8(0xe3), u16(route.length), route,
    u8(0xfd), u16(0), u16(0), u64(0),
  ]);
  const read = parseTokens(reply);
  assert.equal(read.loginAck, true);
  assert.equal(read.packetSize, 8000);
  assert.deepEqual(read.routing, { host: 'worker.example.database.windows.net', port: 11003 });
});

test('single-byte text is read in its code page: UTF-8 and Windows-1252 collations; any other is refused by name, never misread', () => {
  const column = (collation) => Buffer.concat([u8(0x81), u16(1), u32(0), u16(0), u8(0xa7), u16(100), collation, bVarchar('v')]);
  const row = (bytes) => Buffer.concat([u8(0xd1), u16(bytes.length), bytes]);
  const latin1General = Buffer.from([0x09, 0x04, 0xd0, 0x00, 0x00]); // LCID 0x0409, sort id 0: code page 1252
  const utf8 = Buffer.from([0x09, 0x04, 0xd0, 0x04, 0x00]); // the UTF-8 flag (bit 26)
  const cyrillic = Buffer.from([0x19, 0x04, 0xd0, 0x00, 0x00]); // LCID 0x0419: code page 1251
  assert.equal(parseTokens(Buffer.concat([column(latin1General), row(Buffer.from([0x63, 0x61, 0x66, 0xe9]))])).resultSets[0].rows[0][0], 'café');
  assert.equal(parseTokens(Buffer.concat([column(utf8), row(Buffer.from('café', 'utf8'))])).resultSets[0].rows[0][0], 'café');
  assert.equal(parseTokens(Buffer.concat([column(cyrillic), row(Buffer.from('plain', 'latin1'))])).resultSets[0].rows[0][0], 'plain');
  assert.throws(() => parseTokens(Buffer.concat([column(cyrillic), row(Buffer.from([0xe9]))])), (e) => e instanceof TdsError && e.code === 'TYPE_UNSUPPORTED');
});

test('a column type the client does not read is refused by name', () => {
  const reply = Buffer.concat([u8(0x81), u16(1), u32(0), u16(0), u8(0xf1)]);
  assert.throws(() => parseTokens(reply), (e) => e instanceof TdsError && e.code === 'TYPE_UNSUPPORTED');
});

// ---- Values travel as literals ------------------------------------------------------------------------------------

test('every value travels as one Unicode literal: a quote is doubled, nothing is spliced', () => {
  assert.equal(sqlLiteral("it's"), "N'it''s'");
  const hostile = "x'); DROP TABLE model.capability; --";
  const filled = statement('SELECT {a}, {b};', { a: hostile });
  assert.equal(filled, `SELECT N'x''); DROP TABLE model.capability; --', {b};`);
  assert.equal(filled.slice(9, -7).replace(/''/g, '').includes("'"), false);
});

// ---- What the estate's answers mean -------------------------------------------------------------------------------

/** One answer with one value, as the estate's compiler and the read-back give them. */
const one = (value) => ({ resultSets: [{ columns: ['value'], rows: [[value]] }], messages: [], errors: [] });
const COMPILED = one(JSON.stringify({ status: 'COMPILED', sourceDigest: SOURCE_DIGEST, documentDigest: DOCUMENT_DIGEST, document: { capabilityId: 'sample-composed' }, diagnostics: [] }));
const RECEIPT = { resultSets: [{ columns: ['value'], rows: [[JSON.stringify({ contractId: 'declared-change-receipt.v1', disposition: 'COMMITTED' })]] }], messages: [], errors: [] };
const declaredAt = (version, change = { changeId: 'c-9', disposition: 'COMMITTED', sourceDigest: SOURCE_DIGEST, documentDigest: DOCUMENT_DIGEST }) =>
  one(JSON.stringify({ capability: { capabilityId: 'sample-composed', isMcpTooling: true, capabilityVersionPk: version }, change }));

/** The literal a statement carries, as the server would read it. */
const literalIn = (sql) => {
  const m = /N'((?:[^']|'')*)'/.exec(sql);
  return m ? m[1].replace(/''/g, "'") : null;
};

/**
 * A database stand-in: each statement is recognized by the procedure or table it names and answered in turn.
 * @param {{compile?: any[], declare?: any[], readBack?: any[], contracts?: any[]}} answers
 */
function standIn(answers) {
  const calls = [];
  const queues = { compile: [...(answers.compile ?? [])], declare: [...(answers.declare ?? [])], readBack: [...(answers.readBack ?? [])] };
  const kindOf = (sql) => (sql.includes('compile_capability_dsl') ? 'compile' : sql.includes('apply_declared_change') ? 'declare' : sql.includes('CAPABILITY_DOCUMENT') ? 'contracts' : 'readBack');
  queues.contracts = [...(answers.contracts ?? [])];
  return {
    calls,
    async executeBatch(o) {
      const kind = kindOf(o.sql);
      calls.push({ kind, sql: o.sql, auth: o.auth });
      const next = queues[kind].shift();
      if (next instanceof Error) throw next;
      if (!next) throw new Error(`no answer queued for ${kind}`);
      return next;
    },
  };
}

const silent = { info() {}, warn() {} };
const make = (db, connection = { server: 'example.database.windows.net', database: 'sidefx', user: null, password: null }) =>
  createEstateDatabase({
    connection,
    identity: { endpoint: null, header: null },
    clientId: null,
    policy: estateDatabasePolicy,
    change: workbenchPolicy.compose.promotion.change,
    logger: silent,
    executeBatch: db.executeBatch,
    tokenSource: async () => ({ token: 'entra-token', expiresOnMs: Date.now() + 3600_000 }),
  });

test('without a server the estate database is not configured, and nothing is attempted', async () => {
  const db = standIn({});
  const estate = make(db, { server: null, database: null, user: null, password: null });
  assert.equal(estate.configured, false);
  assert.equal(estate.target, null);
  assert.deepEqual(await estate.compile('capability x'), { disposition: 'not-configured' });
  assert.deepEqual(await estate.declare({ source: 'capability x', isMcpTooling: true }), { disposition: 'not-configured' });
  assert.equal(db.calls.length, 0);
});

test('compile sends the source in a literal, signs in with Entra, and reads the compiled digests', async () => {
  const db = standIn({ compile: [COMPILED] });
  const estate = make(db);
  const source = "capability sample-composed\nintent: it's the widget state.\n";
  const result = await estate.compile(source);
  assert.deepEqual(result, { disposition: 'compiled', capabilityId: 'sample-composed', sourceDigest: SOURCE_DIGEST, documentDigest: DOCUMENT_DIGEST, diagnostics: [] });
  assert.deepEqual(JSON.parse(/** @type {string} */ (literalIn(db.calls[0].sql))), { source });
  assert.deepEqual(db.calls[0].auth, { kind: 'token', token: 'entra-token' });
  assert.deepEqual(estate.target, { server: 'example.database.windows.net', database: 'sidefx', signIn: 'entra' });
});

test("the compiler's diagnostics refuse the source; a server error refuses it by number", async () => {
  const diagnostics = [{ code: 'DSL_VALUE_INVALID', message: 'does not lead to this operation', line: 14 }];
  const db = standIn({ compile: [one(JSON.stringify({ status: 'NOT_COMPILED', diagnostics })), { resultSets: [], messages: [], errors: [{ number: 229, state: 5, class: 14, message: 'The EXECUTE permission was denied', procedure: '', line: 1 }] }] });
  const estate = make(db);
  assert.deepEqual(await estate.compile('capability x'), { disposition: 'refused', status: 'NOT_COMPILED', diagnostics });
  assert.deepEqual(await estate.compile('capability x'), { disposition: 'refused', code: '229', message: 'The EXECUTE permission was denied', diagnostics: [] });
});

test('a database that cannot be reached is unavailable, and nothing was written', async () => {
  const db = standIn({ compile: [new TdsError('No connection', { phase: 'connect', code: 'CONNECT_FAILED' })] });
  const result = await make(db).declare({ source: 'capability x', isMcpTooling: true });
  assert.equal(result.disposition, 'unavailable');
  assert.equal(/** @type {any} */ (result).reason, 'CONNECT_FAILED');
  assert.deepEqual(db.calls.map((c) => c.kind), ['compile']);
});

test('declare: the estate writer gets the declared change, and the read-back makes it declared', async () => {
  const db = standIn({ compile: [COMPILED], readBack: [one('{}'), declaredAt(5)], declare: [RECEIPT] });
  const source = 'capability sample-composed\n';
  const result = await make(db).declare({ source, isMcpTooling: false });
  assert.deepEqual(result, { disposition: 'declared', capabilityId: 'sample-composed', capabilityVersion: 5, isMcpTooling: true, sourceDigest: SOURCE_DIGEST, documentDigest: DOCUMENT_DIGEST, changeId: 'c-9', receipt: 'COMMITTED' });
  assert.deepEqual(db.calls.map((c) => c.kind), ['compile', 'readBack', 'declare', 'readBack']);
  const sent = JSON.parse(/** @type {string} */ (literalIn(db.calls[2].sql)));
  const change = workbenchPolicy.compose.promotion.change;
  assert.deepEqual(sent, { contractId: change.contractId, changeKind: change.changeKind, payload: { ...change.payload, source, isMcpTooling: false } });
  assert.equal(literalIn(db.calls[1].sql), 'sample-composed');
});

test("the writer's error or a receipt that did not commit refuses the declaration, named", async () => {
  const refusedByError = standIn({ compile: [COMPILED], readBack: [one('{}')], declare: [{ resultSets: [], messages: [], errors: [{ number: 51000, state: 1, class: 16, message: 'CAPABILITY_FROM_DSL_REFUSED', procedure: 'model.apply_declared_change', line: 40 }] }] });
  assert.deepEqual(await make(refusedByError).declare({ source: 'capability x', isMcpTooling: true }), { disposition: 'refused', capabilityId: 'sample-composed', code: '51000', message: 'CAPABILITY_FROM_DSL_REFUSED', diagnostics: [] });
  const refusedByReceipt = standIn({ compile: [COMPILED], readBack: [one('{}')], declare: [{ resultSets: [{ columns: ['receipt'], rows: [[JSON.stringify({ contractId: 'declared-change-receipt.v1', disposition: 'REFUSED' })]] }], messages: [], errors: [] }] });
  const result = await make(refusedByReceipt).declare({ source: 'capability x', isMcpTooling: true });
  assert.equal(result.disposition, 'refused');
  assert.equal(/** @type {any} */ (result).code, 'REFUSED');
});

test('an answer lost after sending is settled by the read-back: declared when it shows the change, else uncertain', async () => {
  const lost = () => new TdsError('No answer', { phase: 'request', code: 'TIMEOUT' });
  const earlier = { changeId: 'c-8', disposition: 'COMMITTED', sourceDigest: `sha256:${'5'.repeat(64)}`, documentDigest: `sha256:${'6'.repeat(64)}` };
  const landed = standIn({ compile: [COMPILED], readBack: [declaredAt(4, earlier), declaredAt(5)], declare: [lost()] });
  const settled = await make(landed).declare({ source: 'capability x', isMcpTooling: true });
  assert.equal(settled.disposition, 'declared');
  assert.equal(/** @type {any} */ (settled).receipt, null);
  const unseen = standIn({ compile: [COMPILED], readBack: [declaredAt(4), declaredAt(4)], declare: [lost()] });
  assert.deepEqual(await make(unseen).declare({ source: 'capability x', isMcpTooling: true }), { disposition: 'uncertain', capabilityId: 'sample-composed', reason: 'answer-lost' });
});

test('a read-back whose latest change is the one already there before sending is uncertain, never declared', async () => {
  const db = standIn({ compile: [COMPILED], readBack: [declaredAt(4), declaredAt(5)], declare: [RECEIPT] });
  assert.deepEqual(await make(db).declare({ source: 'capability x', isMcpTooling: true }), { disposition: 'uncertain', capabilityId: 'sample-composed', reason: 'read-back-differs' });
});

test('a token that cannot be had is a sign-in failure; a read the server refuses is that server error, nothing written', async () => {
  const noToken = createEstateDatabase({
    connection: { server: 'example.database.windows.net', database: 'sidefx', user: null, password: null }, identity: { endpoint: null, header: null }, clientId: null,
    policy: estateDatabasePolicy, change: workbenchPolicy.compose.promotion.change, logger: silent, executeBatch: standIn({}).executeBatch,
    tokenSource: async () => { throw new Error('az: not signed in'); },
  });
  const unsigned = await noToken.compile('capability x');
  assert.equal(unsigned.disposition, 'unavailable');
  assert.equal(/** @type {any} */ (unsigned).reason, 'SIGN_IN');
  const refusedRead = standIn({ compile: [COMPILED], readBack: [{ resultSets: [], messages: [], errors: [{ number: 229, state: 5, class: 14, message: 'The SELECT permission was denied', procedure: '', line: 1 }] }] });
  const before = await make(refusedRead).declare({ source: 'capability x', isMcpTooling: true });
  assert.deepEqual([before.disposition, /** @type {any} */ (before).reason], ['unavailable', 'SERVER_229']);
  assert.deepEqual(refusedRead.calls.map((c) => c.kind), ['compile', 'readBack']);
});

test('status reads the capability and its latest ledger change, or says it is not there', async () => {
  const db = standIn({ readBack: [declaredAt(5), one('{}')] });
  const estate = make(db);
  assert.deepEqual(await estate.status('sample-composed'), {
    disposition: 'found', capabilityId: 'sample-composed', capabilityVersion: 5, isMcpTooling: true,
    change: { changeId: 'c-9', disposition: 'COMMITTED', committed: true, changedAt: null, sourceDigest: SOURCE_DIGEST, documentDigest: DOCUMENT_DIGEST },
  });
  assert.deepEqual(await estate.status('sample-composed'), { disposition: 'not-found', capabilityId: 'sample-composed' });
  assert.equal(literalIn(db.calls[0].sql), 'sample-composed');
});

test("contracts reads every provider's root contracts and provider declaration in one statement, each id once", async () => {
  const schema = { type: 'object' };
  const provider = `sha256:${'5'.repeat(64)}`;
  const rows = [
    { capabilityId: 'read-widget-state', documentDigest: DOCUMENT_DIGEST, roots: 1, rootScenarioId: 'read-widget-state', input: { contractId: 'widget-request.v1', schema }, output: { contractId: 'widget.v1', schema }, providerDigest: provider },
    { capabilityId: 'two-roots', documentDigest: SOURCE_DIGEST, roots: 2, input: { contractId: 'a.v1', schema }, output: { contractId: 'b.v1', schema } },
    { capabilityId: 'missing', roots: 0, input: {}, output: {} },
  ];
  const db = standIn({ contracts: [one(JSON.stringify(rows))] });
  const result = await make(db).contracts(['read-widget-state', 'two-roots', 'missing', 'read-widget-state']);
  assert.equal(db.calls.length, 1);
  assert.deepEqual(JSON.parse(/** @type {string} */ (literalIn(db.calls[0].sql))), ['read-widget-state', 'two-roots', 'missing']);
  assert.equal(result.disposition, 'read');
  const read = /** @type {any} */ (result).capabilities;
  assert.deepEqual(read.get('read-widget-state'), { disposition: 'read', documentDigest: DOCUMENT_DIGEST, rootScenarioId: 'read-widget-state', input: { contractId: 'widget-request.v1', schema }, output: { contractId: 'widget.v1', schema }, providerDigest: provider });
  assert.deepEqual([read.get('two-roots'), read.get('missing')], [{ disposition: 'not-declared', providerDigest: null }, { disposition: 'not-declared', providerDigest: null }]);
});

test("a read-back that shows another change than this source's is uncertain, never declared", async () => {
  const other = { changeId: 'c-10', disposition: 'COMMITTED', sourceDigest: `sha256:${'3'.repeat(64)}`, documentDigest: `sha256:${'4'.repeat(64)}` };
  const db = standIn({ compile: [COMPILED], readBack: [one('{}'), declaredAt(5, other)], declare: [RECEIPT] });
  assert.deepEqual(await make(db).declare({ source: 'capability x', isMcpTooling: true }), { disposition: 'uncertain', capabilityId: 'sample-composed', reason: 'read-back-differs' });
});

test('a login that is refused before the change is sent leaves it unavailable', async () => {
  const db = standIn({ compile: [COMPILED], readBack: [one('{}')], declare: [new TdsError('Login failed', { phase: 'login', code: 'LOGIN_FAILED' })] });
  const result = await make(db).declare({ source: 'capability x', isMcpTooling: true });
  assert.equal(result.disposition, 'unavailable');
  assert.equal(/** @type {any} */ (result).reason, 'LOGIN_FAILED');
});

test('a SQL login signs in with its name and password instead of a token', async () => {
  const db = standIn({ compile: [COMPILED] });
  const estate = make(db, { server: 'example.database.windows.net', database: 'sidefx', user: 'author', password: 's3cret' });
  await estate.compile('capability x');
  assert.deepEqual(db.calls[0].auth, { kind: 'login', user: 'author', password: 's3cret' });
  assert.equal(estate.target?.signIn, 'login');
});
