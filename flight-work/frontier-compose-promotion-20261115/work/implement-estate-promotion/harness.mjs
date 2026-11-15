// Step 2 local verification: run the promotion step procedure's body (before it is installed) through
// sql-database-reader on sfx-estate-database, with the reader's @input bound to a request or carrier.
//   node harness.mjs prepare <caseFile> <target>        -> prints the dispatch carrier (the projected DSL)
//   node harness.mjs admit <caseFile> <target>          -> prepare, compile-capability-dsl, then the admit body
// The request is built as the consumer builds it (candidate.source = the pinned source of the case).
import fs from 'node:fs';
import { observe, failureOf } from '../pin-inputs-and-reuse/estate.mjs';

const sql = fs.readFileSync(new URL('./compose_promotion_step.sql', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const body = sql.slice(sql.indexOf('\nBEGIN\n') + '\nBEGIN\n'.length, sql.lastIndexOf('\nEND;'));

export function requestOf(c, target, overrides = {}) {
  const { dsl: _dsl, ...source } = c.source;
  return {
    contractId: 'composition-promotion-request.v1', principalId: '565de6d4-ebcd-408b-9359-04d21dc62183', compositionId: 'harness',
    candidate: { revision: 1, digest: 'sha256:' + '0'.repeat(64), source, cards: [], bindings: [] },
    target: { capabilityId: target, namespaceId: 'sidefx:capabilities' },
    proof: { cases: [{ caseId: 'compiled', kind: 'compiled-equivalence' }, { caseId: 'installed', kind: 'installed-equivalence' }] },
    ...overrides,
  };
}

export async function prepare(request) {
  const statement = `DECLARE @step nvarchar(20)=N'prepare',@estate_model_pk bigint=NULL;\n${body}`;
  return observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement, input: request });
}

/** The admit body over a carrier holding the compile output, with the session texts prepare would have kept. */
export async function admit(request, carrier, dsl) {
  const pre = `DECLARE @step nvarchar(20)=N'prepare',@estate_model_pk bigint=NULL;\n` +
    // run prepare's body for its session texts, discarding its result set into a table
    `DECLARE @sink TABLE(value nvarchar(max));\n`;
  void pre;
  const statement = [
    `DECLARE @h nvarchar(max)=@input,@ks nvarchar(max),@kd nvarchar(max),@kl nvarchar(max);`,
    `SET @ks=JSON_QUERY(@h,'$.state'); SET @kd=JSON_QUERY(@h,'$.doc'); SET @kl=JSON_VALUE(@h,'$.dslText');`,
    `SET @kl=(SELECT [value] FROM OPENJSON(@h) WHERE [key]=N'dslText');`,
    `EXEC analysis.put_session_text @key=N'ccp_state',@value=@ks; EXEC analysis.put_session_text @key=N'ccp_doc',@value=@kd; EXEC analysis.put_session_text @key=N'ccp_dsl',@value=@kl;`,
    `SET @input=JSON_QUERY(@h,'$.carrier');`,
    `DECLARE @step nvarchar(20)=N'admit',@estate_model_pk bigint=NULL;`,
    body,
  ].join('\n');
  return observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement, input: { state: carrier.state, doc: request.candidate.source.document, dslText: dsl, carrier: carrier.carrier } });
}

if (process.argv[2]) {
  const [mode, caseFile, target] = process.argv.slice(2);
  const c = JSON.parse(fs.readFileSync(caseFile, 'utf8'));
  const request = requestOf(c, target);
  const p = await prepare(request);
  console.error(`prepare run=${p.runId} exit=${p.exitCode} ${p.error}`);
  if (p.exitCode !== 0) { console.error((await failureOf(p.runId)).join(String.fromCharCode(10))); process.exit(1); }
  const dsl = p.output.value.dispatchRequest.source;
  fs.writeFileSync(new URL(`./projected-${target}.dsl`, import.meta.url), dsl);
  console.log(`projected DSL: ${Buffer.byteLength(dsl)} bytes, ${dsl.split('\n').length} lines`);
  if (mode === 'admit') {
    const comp = await observe('compile-capability-dsl', { source: dsl });
    const { document: _d, ...summary } = comp.output ?? {};
    console.error(`compile run=${comp.runId} exit=${comp.exitCode} ${JSON.stringify(summary)}`);
    // the state prepare keeps: rebuilt here from the request exactly as prepare builds it is not possible offline,
    // so prepare's own state is read back from a second prepare that returns it (see stateOf below)
    const st = await stateOf(request);
    const a = await admit(request, { state: st, carrier: { result: comp.output } }, dsl);
    console.log(`admit run=${a.runId} exit=${a.exitCode} ${a.error}`);
    if (a.exitCode !== 0) console.log((await failureOf(a.runId)).join(String.fromCharCode(10)));
    if (a.exitCode === 0) console.log(JSON.stringify(a.output.value).slice(0, 600));
  }
}

/** prepare's state, by running prepare's body and then returning the kept ccp_state instead of the carrier. */
export async function stateOf(request) {
  const statement = `DECLARE @step nvarchar(20)=N'prepare',@estate_model_pk bigint=NULL;\nDECLARE @sinkx TABLE(value nvarchar(max));\n` +
    body.replace(/\n  SELECT \(SELECT N'compile-capability-dsl' AS executionTarget[\s\S]*?RETURN;\n END/, `\n  SELECT analysis.fv_session_text(N'ccp_state') AS [value];\n  RETURN;\n END`);
  const r = await observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement, input: request });
  if (r.exitCode !== 0) throw new Error(`stateOf failed: ${r.error}`);
  return r.output.value;
}
