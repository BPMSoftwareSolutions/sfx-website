// @ts-check
/**
 * Authoring a capability in the estate database, without the estate (the owner, 2026-11-17: “we need full ability to
 * author a capability in the estate database without dependency on the estate itself”; docs/authoring-flight-
 * foundation.md). The website signs in to the estate's own database (src/lib/tds.js) and runs the estate's own
 * authoring procedures there: its DSL compiler and its governed writer, which installs a capability-from-dsl change.
 * No estate capability, OV3 or sfx-api is in the path. The statements are policy data (policy/estate-database); the
 * change envelope is policy/workbench compose.promotion.change; every answer is checked by its contract
 * (external/sfx-estate-database) before a member of it is read.
 *
 *   compile    the DSL compiled in the estate database: compiled, with the declared capability's id and the source and
 *              document digests, or refused with the compiler's diagnostics. Writes nothing.
 *   declare    compile; read the capability back; apply the change through the writer; read it back again. Declared
 *              only when the second read shows a new version and a ledger change other than the one read before,
 *              committed with this source's or this document's digest. The writer's refusal is refused, named. An
 *              answer lost after the change was sent is uncertain, unless the read-back settles it.
 *   status     the capability and its latest ledger change as the estate database holds them now. Writes nothing.
 *   contracts  declared capabilities' root input and outcome contracts, from each one's compiled document, and the
 *              digest of each one's provider declaration, all in one read: what a composition's authoring request is
 *              assembled from. Writes nothing.
 *
 * Dispositions: compiled | declared | refused | uncertain | unavailable (nothing was written: no connection, no
 * sign-in, a server error on a read, or an unreadable answer) | not-configured (ESTATE_DATABASE_SERVER unset). Log
 * lines name the actor, capability ids, dispositions and codes only: never a statement, a source or a credential.
 */
import { executeBatch as tdsExecuteBatch, TdsError } from '../../lib/tds.js';
import { resolvePointer } from '../../lib/projection.js';
import { azureCliTokenSource, cachedTokenProvider, managedIdentityTokenSource } from '../../store/azure-auth.js';
import { validate as validateCompile } from '../../generated/validators/estate-database-compile.js';
import { validate as validateReceipt } from '../../generated/validators/estate-database-receipt.js';
import { validate as validateReadBack } from '../../generated/validators/estate-database-read-back.js';
import { validate as validateContracts } from '../../generated/validators/estate-database-contracts.js';
import { validate as validateChange } from '../../generated/validators/workbench-compose-promotion-request.js';

/**
 * @typedef {{code: string, message: string, line?: number}} Diagnostic
 * @typedef {{disposition: 'not-configured'}
 *   | {disposition: 'unavailable', reason: string, message: string}} Unreached
 * @typedef {Unreached
 *   | {disposition: 'compiled', capabilityId: string, sourceDigest: string, documentDigest: string, diagnostics: Diagnostic[]}
 *   | {disposition: 'refused', status?: string, code?: string, message?: string, diagnostics: Diagnostic[]}} CompileResult
 * @typedef {Unreached
 *   | {disposition: 'refused', capabilityId?: string, status?: string, code?: string, message?: string, diagnostics: Diagnostic[]}
 *   | {disposition: 'uncertain', capabilityId: string, reason: 'answer-lost' | 'read-back-failed' | 'read-back-differs'}
 *   | {disposition: 'declared', capabilityId: string, capabilityVersion: number, isMcpTooling: boolean, sourceDigest: string,
 *      documentDigest: string, changeId: string, receipt: string | null}} DeclareResult
 * @typedef {Unreached
 *   | {disposition: 'not-found', capabilityId: string}
 *   | {disposition: 'found', capabilityId: string, capabilityVersion: number, isMcpTooling: boolean | null,
 *      change: {changeId: string | null, disposition: string, committed: boolean, changedAt: string | null, sourceDigest: string | null, documentDigest: string | null} | null}} StatusResult
 * @typedef {{contractId: string, schema: Record<string, unknown>}} DeclaredContract
 * @typedef {Unreached
 *   | {disposition: 'read', capabilities: Map<string, {disposition: 'read', documentDigest: string, rootScenarioId: string, input: DeclaredContract, output: DeclaredContract, providerDigest: string | null} | {disposition: 'not-declared', providerDigest: string | null}>}} ContractsResult
 * @typedef {{
 *   configured: boolean,
 *   target: {server: string, database: string, signIn: 'entra' | 'login'} | null,
 *   compile: (source: string, actor?: string) => Promise<CompileResult>,
 *   declare: (input: {source: string, isMcpTooling: boolean}, actor?: string) => Promise<DeclareResult>,
 *   status: (capabilityId: string) => Promise<StatusResult>,
 *   contracts: (capabilityIds: readonly string[]) => Promise<ContractsResult>,
 * }} EstateDatabase
 * @typedef {{capability?: {capabilityId: string, isMcpTooling?: boolean, capabilityVersionPk: number},
 *   change?: {changeId?: string, disposition: string, changedAt?: string, sourceDigest?: string, documentDigest?: string}}} ReadBack
 */

/** A T-SQL Unicode string literal: a quote doubled is the one escape T-SQL has. @param {string} s */
export const sqlLiteral = (s) => `N'${s.replace(/'/g, "''")}'`;

/** A policy statement with each {name} placeholder filled by a literal, never spliced in as text. @param {string} template @param {Record<string, string>} values */
export const statement = (template, values) => template.replace(/\{(\w+)\}/g, (m, k) => (Object.hasOwn(values, k) ? sqlLiteral(values[k]) : m));

/** The token source failed: nothing reached the database. */
class SignInError extends Error {}

/** @param {unknown} v */
const parsed = (v) => {
  if (typeof v !== 'string') return undefined;
  try {
    return JSON.parse(v);
  } catch {
    return undefined;
  }
};

/** The one value of a one-row, one-column answer. @param {import('../../lib/tds.js').BatchAnswer} a */
const onlyValue = (a) => (a.resultSets.length >= 1 && a.resultSets[0].rows.length === 1 ? a.resultSets[0].rows[0][0] : undefined);

/** The compiler's diagnostics, bounded: a code, a message and a line where it gives them. @param {unknown} list @returns {Diagnostic[]} */
const diagnosticsOf = (list) =>
  (Array.isArray(list) ? list : []).slice(0, 50).map((d) => {
    const o = d !== null && typeof d === 'object' ? /** @type {Record<string, unknown>} */ (d) : {};
    const text = typeof o.message === 'string' ? o.message : JSON.stringify(d);
    return { code: String(o.code ?? o.diagnosticCode ?? '').slice(0, 100), message: String(text).slice(0, 1000), ...(Number.isInteger(o.line) ? { line: /** @type {number} */ (o.line) } : {}) };
  });

/** A server error as a refusal's code and message. @param {import('../../lib/tds.js').ServerMessage} e */
const named = (e) => ({ code: String(e.number), message: e.message.slice(0, 2000) });

/**
 * @param {{
 *   connection: {server: string | null, database: string | null, user: string | null, password: string | null},
 *   identity: {endpoint: string | null, header: string | null},
 *   clientId: string | null,
 *   policy: import('../../policy/estate-database.js').EstateDatabasePolicy,
 *   change: {contractId: string, changeKind: string, payload: Record<string, unknown>},
 *   logger: {info: (msg: string, fields?: Record<string, unknown>) => void, warn: (msg: string, fields?: Record<string, unknown>) => void},
 *   executeBatch?: typeof tdsExecuteBatch,
 *   tokenSource?: import('../../store/azure-auth.js').TokenSource,
 * }} deps
 * @returns {EstateDatabase}
 */
export function createEstateDatabase(deps) {
  const { connection, identity, policy, change, logger } = deps;
  const execute = deps.executeBatch ?? tdsExecuteBatch;
  const server = connection.server;
  const database = connection.database;
  const login = connection.user ? { kind: /** @type {const} */ ('login'), user: connection.user, password: connection.password ?? '' } : null;
  const tokens = login
    ? null
    : cachedTokenProvider(
        deps.tokenSource ??
          (identity.endpoint && identity.header
            ? managedIdentityTokenSource({ endpoint: identity.endpoint, header: identity.header, clientId: deps.clientId, resource: policy.resource })
            : azureCliTokenSource({ resource: policy.resource })),
      );
  const configured = Boolean(server && database);

  /** @param {string} sql */
  async function run(sql) {
    /** @type {import('../../lib/tds.js').TdsAuth} */
    let auth;
    if (login) auth = login;
    else {
      try {
        auth = { kind: 'token', token: await /** @type {NonNullable<typeof tokens>} */ (tokens).getToken() };
      } catch (err) {
        throw new SignInError(String(/** @type {Error} */ (err)?.message ?? err));
      }
    }
    return execute({
      host: /** @type {string} */ (server), port: policy.port, database: /** @type {string} */ (database), auth, sql, appName: policy.appName,
      connectTimeoutMs: policy.connectTimeoutSeconds * 1000, requestTimeoutMs: policy.requestTimeoutSeconds * 1000, maxAnswerBytes: policy.maxAnswerBytes,
    });
  }

  /** Nothing was written: the reason and what the server or the sign-in said. @param {unknown} err @param {string} step @param {string} [actor] @returns {Unreached} */
  function unreached(err, step, actor) {
    const reason = err instanceof TdsError ? err.code : err instanceof SignInError ? 'SIGN_IN' : 'FAILED';
    if (reason === 'LOGIN_FAILED') tokens?.invalidate();
    logger.warn('estate database unavailable', { step, reason, ...(actor ? { actor } : {}) });
    return { disposition: 'unavailable', reason, message: String(/** @type {Error} */ (err)?.message ?? err).slice(0, 500) };
  }

  /** @param {string} step @param {string} [actor] @returns {Unreached} */
  const unreadable = (step, actor) => {
    logger.warn('estate database answer unreadable', { step, ...(actor ? { actor } : {}) });
    return { disposition: 'unavailable', reason: 'ANSWER_INVALID', message: `The estate database's ${step} answer did not match its contract.` };
  };

  /** A read the server refused: nothing was written. @param {import('../../lib/tds.js').ServerMessage} e @param {string} step @param {string} [actor] @returns {Unreached} */
  const serverRefusedRead = (e, step, actor) => {
    logger.warn('estate database read refused', { step, code: String(e.number), ...(actor ? { actor } : {}) });
    return { disposition: 'unavailable', reason: `SERVER_${e.number}`, message: e.message.slice(0, 500) };
  };

  /** @param {string} capabilityId @param {string} step @param {string} [actor] @returns {Promise<{kind: 'read', read: ReadBack} | {kind: 'failed', result: Unreached}>} */
  async function readBack(capabilityId, step, actor) {
    let answer;
    try {
      answer = await run(statement(policy.statements.readBack, { capabilityId }));
    } catch (err) {
      return { kind: 'failed', result: unreached(err, step, actor) };
    }
    if (answer.errors.length) return { kind: 'failed', result: serverRefusedRead(answer.errors[0], step, actor) };
    const read = parsed(onlyValue(answer));
    if (!validateReadBack(read)) return { kind: 'failed', result: unreadable(step, actor) };
    return { kind: 'read', read: /** @type {ReadBack} */ (read) };
  }

  /** The writer's receipt among its result sets, when it answered one. @param {import('../../lib/tds.js').BatchAnswer} answer */
  function receiptOf(answer) {
    for (const set of answer.resultSets) {
      for (const row of set.rows) {
        for (const cell of row) {
          if (typeof cell !== 'string' || !cell.trimStart().startsWith('{')) continue;
          const r = parsed(cell);
          if (r && r.contractId === policy.receipt.contractId && validateReceipt(r)) return /** @type {Record<string, unknown>} */ (r);
        }
      }
    }
    return null;
  }

  /** @param {string} source @param {string} [actor] @returns {Promise<CompileResult>} */
  async function compile(source, actor) {
    if (!configured) return { disposition: 'not-configured' };
    let answer;
    try {
      answer = await run(statement(policy.statements.compile, { input: JSON.stringify({ source }) }));
    } catch (err) {
      return unreached(err, 'compile', actor);
    }
    if (answer.errors.length) return { disposition: 'refused', ...named(answer.errors[0]), diagnostics: [] };
    const compiled = parsed(onlyValue(answer));
    if (!validateCompile(compiled)) return unreadable('compile', actor);
    if (compiled.status !== policy.compiled) return { disposition: 'refused', status: compiled.status, diagnostics: diagnosticsOf(compiled.diagnostics) };
    if (!compiled.document || !compiled.sourceDigest || !compiled.documentDigest) return unreadable('compile', actor);
    return { disposition: 'compiled', capabilityId: compiled.document.capabilityId, sourceDigest: compiled.sourceDigest, documentDigest: compiled.documentDigest, diagnostics: diagnosticsOf(compiled.diagnostics) };
  }

  return {
    configured,
    target: configured ? { server: /** @type {string} */ (server), database: /** @type {string} */ (database), signIn: login ? 'login' : 'entra' } : null,
    compile,

    async declare({ source, isMcpTooling }, actor) {
      const compiled = await compile(source, actor);
      if (compiled.disposition !== 'compiled') return compiled;
      const capabilityId = compiled.capabilityId;
      const before = await readBack(capabilityId, 'read-before', actor);
      if (before.kind === 'failed') return before.result;
      const request = { contractId: change.contractId, changeKind: change.changeKind, payload: { ...change.payload, source, isMcpTooling } };
      // The envelope the estate's writer receives meets its contract before anything is sent.
      if (!validateChange(request)) return { disposition: 'refused', capabilityId, code: 'REQUEST_INVALID', message: 'The declared change does not meet its contract (workbench/compose/promotion-request); nothing was sent.', diagnostics: [] };
      // Attributed before the writer runs, so even a lost answer names who sent the change.
      logger.info('estate database declaration sent', { capabilityId, sourceDigest: compiled.sourceDigest, ...(actor ? { actor } : {}) });
      /** @type {import('../../lib/tds.js').BatchAnswer | null} */
      let answer = null;
      try {
        answer = await run(statement(policy.statements.declare, { input: JSON.stringify(request) }));
      } catch (err) {
        // Not sent (sign-in, connect, login): nothing was written. Sent and unanswered: the read-back decides.
        if (!(err instanceof TdsError) || err.phase !== 'request') return unreached(err, 'declare', actor);
      }
      if (answer?.errors.length) {
        logger.info('estate database declaration refused', { capabilityId, code: String(answer.errors[0].number), ...(actor ? { actor } : {}) });
        return { disposition: 'refused', capabilityId, ...named(answer.errors[0]), diagnostics: [] };
      }
      const receipt = answer ? receiptOf(answer) : null;
      const said = receipt ? resolvePointer(receipt, policy.receipt.dispositionPointer) : undefined;
      if (typeof said === 'string' && said !== policy.committed) {
        logger.info('estate database declaration refused', { capabilityId, code: said.slice(0, 64), ...(actor ? { actor } : {}) });
        return { disposition: 'refused', capabilityId, code: said.slice(0, 200), message: `The estate's writer answered ${said.slice(0, 200)}.`, diagnostics: [] };
      }
      const after = await readBack(capabilityId, 'read-after', actor);
      if (after.kind === 'failed') {
        logger.info('estate database declaration uncertain', { capabilityId, reason: 'read-back-failed', ...(actor ? { actor } : {}) });
        return { disposition: 'uncertain', capabilityId, reason: answer ? 'read-back-failed' : 'answer-lost' };
      }
      const was = before.read;
      const now = after.read;
      const version = now.capability?.capabilityVersionPk;
      const newVersion = typeof version === 'number' && (was.capability === undefined || version > was.capability.capabilityVersionPk);
      // A change of this declaration: not the one already there before it was sent.
      const newChange = typeof now.change?.changeId === 'string' && now.change.changeId !== was.change?.changeId;
      const ours = now.change?.sourceDigest === compiled.sourceDigest || now.change?.documentDigest === compiled.documentDigest;
      if (!newVersion || !newChange || !ours || now.change?.disposition !== policy.committed) {
        const reason = answer ? 'read-back-differs' : 'answer-lost';
        logger.info('estate database declaration uncertain', { capabilityId, reason, ...(actor ? { actor } : {}) });
        return { disposition: 'uncertain', capabilityId, reason };
      }
      logger.info('estate database capability declared', { capabilityId, capabilityVersion: version, disposition: 'declared', ...(actor ? { actor } : {}) });
      return {
        disposition: 'declared', capabilityId, capabilityVersion: /** @type {number} */ (version),
        isMcpTooling: now.capability?.isMcpTooling ?? isMcpTooling, sourceDigest: compiled.sourceDigest, documentDigest: compiled.documentDigest,
        changeId: /** @type {string} */ (now.change?.changeId), receipt: typeof said === 'string' ? said : null,
      };
    },

    async status(capabilityId) {
      if (!configured) return { disposition: 'not-configured' };
      const read = await readBack(capabilityId, 'status');
      if (read.kind === 'failed') return read.result;
      const { capability, change: latest } = read.read;
      if (!capability) return { disposition: 'not-found', capabilityId };
      return {
        disposition: 'found', capabilityId, capabilityVersion: capability.capabilityVersionPk, isMcpTooling: capability.isMcpTooling ?? null,
        change: latest
          ? {
              changeId: latest.changeId ?? null, disposition: latest.disposition, committed: latest.disposition === policy.committed,
              changedAt: latest.changedAt ?? null, sourceDigest: latest.sourceDigest ?? null, documentDigest: latest.documentDigest ?? null,
            }
          : null,
      };
    },

    async contracts(capabilityIds) {
      if (!configured) return { disposition: 'not-configured' };
      const ids = [...new Set(capabilityIds)];
      let answer;
      try {
        answer = await run(statement(policy.statements.contracts, { capabilityIds: JSON.stringify(ids) }));
      } catch (err) {
        return unreached(err, 'contracts');
      }
      if (answer.errors.length) return serverRefusedRead(answer.errors[0], 'contracts');
      const value = onlyValue(answer);
      const rows = value === null || value === undefined ? [] : parsed(value);
      if (!validateContracts(rows)) return unreadable('contracts');
      /** @type {Map<string, any>} */
      const capabilities = new Map(ids.map((id) => [id, { disposition: 'not-declared', providerDigest: null }]));
      for (const r of /** @type {any[]} */ (rows)) {
        const providerDigest = r.providerDigest ?? null;
        // Exactly one root scenario, named, both its contracts found in the document: anything else is not a declared provider.
        if (r.roots !== 1 || !r.documentDigest || !r.rootScenarioId || !r.input?.contractId || !r.input?.schema || !r.output?.contractId || !r.output?.schema) {
          capabilities.set(r.capabilityId, { disposition: 'not-declared', providerDigest });
          continue;
        }
        capabilities.set(r.capabilityId, { disposition: 'read', documentDigest: r.documentDigest, rootScenarioId: r.rootScenarioId, input: { contractId: r.input.contractId, schema: r.input.schema }, output: { contractId: r.output.contractId, schema: r.output.schema }, providerDigest });
      }
      return { disposition: 'read', capabilities };
    },
  };
}
