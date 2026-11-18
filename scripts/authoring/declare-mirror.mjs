// @ts-check
/**
 * The consumer's authoring, declared as a capability in the estate by itself (src/lib/authoring-mirror.js; the owner,
 * 2026-11-18: “mirroring the consumer's deterministic estate-authoring as a declared capability in the estate. Use
 * estate-authoring to declare itself in the database.”). Signs in to the estate database that .env.proof names as your
 * Azure CLI sign-in (`az login`), as the local proof does; no secret is read, printed or written.
 *
 *   node scripts/authoring/declare-mirror.mjs trial     the estate's path, nothing kept: the mirror's own statement runs in
 *                                                      the estate database with the mirror's request as its input, inside
 *                                                      a transaction rolled back at the end; prints its answer
 *   node scripts/authoring/declare-mirror.mjs declare   the consumer's path: the consumer's own authoring declares the
 *                                                      mirror (src/server/workbench/estate-authoring.js); prints its answer
 *
 * Both answers are contracts/workbench/estate-authoring-result. Run trial before declare, and again after it: once the
 * mirror is declared, the estate's path finds every text the consumer wrote and answers the same keys.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseDotEnv } from '../../src/lib/dotenv.js';
import { executeBatch } from '../../src/lib/tds.js';
import { azureCliTokenSource } from '../../src/store/azure-auth.js';
import { estateAuthoringPolicy as policy } from '../../src/policy/estate-authoring.js';
import { createEstateAuthoring, AUTHORING_OWNER_NAMESPACE } from '../../src/server/workbench/estate-authoring.js';
import { mirrorRequest } from '../../src/lib/authoring-mirror.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const mode = process.argv[2];
if (mode !== 'trial' && mode !== 'declare') throw new Error('usage: node scripts/authoring/declare-mirror.mjs trial|declare');
const proof = parseDotEnv(fs.readFileSync(path.join(ROOT, '.env.proof'), 'utf8'));
const server = proof.ESTATE_DATABASE_SERVER;
const database = proof.ESTATE_DATABASE_NAME;
const schema = (/** @type {string} */ file) => JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts', file), 'utf8'));
const request = mirrorRequest(policy, {
  ownerNamespace: AUTHORING_OWNER_NAMESPACE,
  requestSchema: schema('workbench/estate-authoring-request.schema.json'),
  resultSchema: schema('workbench/estate-authoring-result.schema.json'),
});
const statement = /** @type {string} */ (request.flow[0].port.configuration.statement);
console.log(`${request.capabilityId}: statement ${statement.length} chars, sha256:${crypto.createHash('sha256').update(statement, 'utf8').digest('hex').slice(0, 16)}…; request ${JSON.stringify(request).length} chars`);
const quiet = { info: () => {}, warn: (/** @type {string} */ m, /** @type {any} */ f) => console.log('warn', m, JSON.stringify(f ?? {})) };

if (mode === 'declare') {
  const authoring = createEstateAuthoring({ connection: { server, database, user: null, password: null }, identity: { endpoint: null, header: null }, clientId: null, policy, logger: quiet });
  console.log(JSON.stringify(await authoring.author(/** @type {any} */ (request), 'declare-mirror'), null, 2));
} else {
  const { token } = await azureCliTokenSource({ resource: policy.resource })();
  const input = JSON.stringify(request).replaceAll("'", "''");
  const sql = `DECLARE @input nvarchar(max) = N'${input}';\nBEGIN TRANSACTION;\n${statement}\nIF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;`;
  const answer = await executeBatch({
    host: server, port: policy.port, database, auth: { kind: 'token', token }, sql,
    appName: policy.appName, connectTimeoutMs: policy.connectTimeoutSeconds * 1000, requestTimeoutMs: policy.requestTimeoutSeconds * 1000, maxAnswerBytes: policy.maxAnswerBytes,
  });
  for (const e of answer.errors) console.log('ERROR', e.number, e.message);
  const value = answer.resultSets.at(-1)?.rows[0]?.[0];
  console.log(typeof value === 'string' ? JSON.stringify(JSON.parse(value), null, 2) : `no answer (${answer.resultSets.length} result sets)`);
}
