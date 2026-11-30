#!/usr/bin/env node
// @ts-check
/**
 * Where the time goes in every retained executive financial report run (designs/gcp-cluster/README.md).
 * Reads only, and keeps nothing: each run's output through the installed SideFX CLI (`sfx-api run <id> --json`, your
 * signed-in session; it admits nothing), and its run account from the site's store (`az storage blob download`, your
 * `az login`). The runs are designs/gcp-cluster/data/report-runs.json, by id.
 *
 *   node designs/gcp-cluster/scripts/report-timings.mjs          the table
 *   node designs/gcp-cluster/scripts/report-timings.mjs --json   the same, as JSON
 *
 * For each run: the whole run (admission to end); each report execution inside it (the run account's spans); whether any
 * two executions overlapped (ran concurrently); and, where the run's output carries the report's own result, its phases:
 * before the analyst model, the analyst model, between the models, the reviewer model, after the reviewer to generated,
 * and generated to delivered, with each model call's tokens and how the reviewer's answer ended (`stop`, or `length`
 * when it reached its output cap and the report was published unreviewed).
 *
 * A run submitted straight to the capability answers with the report itself and keeps no run account; a run OV3 picked
 * carries the report inside its own output. Both are read.
 *
 * Under the table: every pair of reports, from different runs, whose start-to-delivery intervals overlapped; the two
 * reports that came closest; how many reviewer answers reached the cap; and what each report says of itself (its
 * analysis, VALIDATED or REFUSED, and its deterministic validation's errors and warnings).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RUNS = JSON.parse(fs.readFileSync(path.join(HERE, '../data/report-runs.json'), 'utf8'));
const STORE = { account: 'sfxweb878efc24', container: 'content' };
const REPORT = 'executive-financial-report.v1';
const asJson = process.argv.includes('--json');

/** An instant as epoch ms; the estate writes some without a zone, which are UTC. @param {string} s */
const ms = (s) => Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : `${s}Z`);
const sec = (/** @type {number} */ a, /** @type {number} */ b) => Math.round((b - a) / 10) / 100;

/** @param {string} runId */
function output(runId) {
  return JSON.parse(execFileSync('sfx-api', ['run', runId, '--json', '--timeout', '60'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }));
}

/** The run account the workbench kept, or null when it kept none. @param {string} principalId @param {string} runId */
function account(principalId, runId) {
  const name = `run-accounts/p${principalId.replace(/-/g, '')}.${runId}.json`;
  // The CLI writes only to a seekable file: a temporary one, read and removed at once.
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'report-timings-')), 'account.json');
  try {
    execFileSync('az', ['storage', 'blob', 'download', '--account-name', STORE.account, '--container-name', STORE.container, '--name', name, '--auth-mode', 'login', '--file', file, '--only-show-errors', '--no-progress', '-o', 'none'], { stdio: 'ignore' });
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  } finally {
    fs.rmSync(path.dirname(file), { recursive: true, force: true });
  }
}

/** Any two execution spans that overlap in time. @param {{kind: string, name: string, from: string, to: string}[]} spans */
function overlaps(spans) {
  const ex = spans.filter((s) => s.kind === 'execution').map((s) => ({ name: s.name, a: ms(s.from), b: ms(s.to) })).sort((x, y) => x.a - y.a);
  const found = [];
  for (let i = 0; i < ex.length; i++) for (let j = i + 1; j < ex.length && ex[j].a < ex[i].b; j++) found.push(`${ex[i].name} ∥ ${ex[j].name}`);
  return { executions: ex.length, overlapping: found };
}

/** The report's own phases, from its result's instants and model receipts. @param {any} r */
function phases(r) {
  const an = r.modelTestimony?.analyst?.receipt;
  const rv = r.modelTestimony?.reviewer?.receipt;
  if (!an || !rv) return null;
  const t = { start: ms(r.startedAt), anA: ms(an.startedAt), anB: ms(an.completedAt), rvA: ms(rv.startedAt), rvB: ms(rv.completedAt), gen: ms(r.generatedAt), del: r.delivery?.deliveredAt ? ms(r.delivery.deliveredAt) : NaN };
  return {
    ticker: r.ticker,
    total: sec(t.start, Number.isNaN(t.del) ? t.gen : t.del),
    beforeAnalyst: sec(t.start, t.anA),
    analyst: sec(t.anA, t.anB),
    betweenModels: sec(t.anB, t.rvA),
    reviewer: sec(t.rvA, t.rvB),
    toGenerated: sec(t.rvB, t.gen),
    toDelivered: Number.isNaN(t.del) ? null : sec(t.gen, t.del),
    analystTokens: an.usage,
    reviewerTokens: rv.usage,
    // `stop`, or `length` when the answer reached its output cap; reviewed is false when the answer could not be used.
    reviewerFinish: r.modelTestimony.reviewer.finishReason ?? null,
    reviewed: r.modelTestimony.reviewer.disposition === 'MODEL_RESPONSE_OBTAINED',
    // What the report says of itself: its analysis (VALIDATED or REFUSED) and its deterministic validation.
    analysis: r.analysisStatus ?? null,
    validation: r.validation ? { status: r.validation.status, errors: r.validation.errors, warnings: r.validation.warnings } : null,
    model: an.model,
    startedAt: new Date(t.start).toISOString(),
    generatedAt: new Date(t.gen).toISOString(),
    deliveredAt: Number.isNaN(t.del) ? null : new Date(t.del).toISOString(),
  };
}

/**
 * Across runs: the pairs of reports whose start-to-delivery intervals overlapped, and the two that came closest.
 * @param {{runId: string, report: ReturnType<typeof phases>}[]} all
 */
function across(all) {
  const r = all
    .filter((x) => x.report)
    .map((x) => ({ id: x.runId.slice(0, 8), a: ms(/** @type {any} */ (x.report).startedAt), b: ms(/** @type {any} */ (x.report).deliveredAt ?? /** @type {any} */ (x.report).generatedAt) }))
    .sort((x, y) => x.a - y.a);
  /** @type {{first: string, second: string, seconds: number}[]} */
  const overlapping = [];
  /** @type {{first: string, second: string, seconds: number} | null} */
  let closest = null;
  for (let i = 0; i < r.length; i++)
    for (let j = i + 1; j < r.length; j++) {
      if (r[j].a < r[i].b) overlapping.push({ first: r[i].id, second: r[j].id, seconds: sec(r[j].a, Math.min(r[i].b, r[j].b)) });
      else if (!closest || sec(r[i].b, r[j].a) < closest.seconds) closest = { first: r[i].id, second: r[j].id, seconds: sec(r[i].b, r[j].a) };
    }
  return { overlapping, closest };
}

const rows = [];
for (const { runId, found } of RUNS.runs) {
  const out = output(runId);
  const direct = out.contractId === REPORT;
  const acct = out.principalId ? account(out.principalId, runId) : null;
  const run = acct?.run;
  const reports = (acct?.spans ?? []).filter((/** @type {any} */ s) => s.kind === 'execution' && s.name === RUNS.capabilityId).map((/** @type {any} */ s) => sec(ms(s.from), ms(s.to)));
  const result = direct ? out : out.invocationResult?.result;
  rows.push({
    runId,
    found,
    objective: out.objective ?? (direct ? `${out.ticker}, submitted to the capability` : null),
    turns: out.turnCount ?? null,
    whole: run ? sec(ms(run.admittedAt), ms(run.endedAt)) : null,
    admittedAt: run?.admittedAt ?? result?.startedAt ?? null,
    reportExecutions: reports,
    concurrency: acct ? overlaps(acct.spans) : null,
    report: result?.contractId === REPORT ? phases(result) : null,
  });
}

const reports = rows.filter((r) => r.report);
const capped = reports.filter((r) => r.report?.reviewerFinish === 'length');
const between = across(/** @type {any} */ (rows));

if (asJson) {
  process.stdout.write(JSON.stringify({ rows, acrossRuns: between, reviewerAtCap: { reports: reports.length, atCap: capped.map((r) => r.runId.slice(0, 8)) } }, null, 1) + '\n');
} else {
  const f = (/** @type {unknown} */ v) => (v === null || v === undefined ? '—' : String(v));
  console.log('run       admitted              turns  whole s  report runs s   overlaps  | before  analyst  between  reviewer  after  deliver  total  (reviewer tokens out, how it ended)');
  for (const r of rows) {
    const p = r.report;
    console.log(
      [
        r.runId.slice(0, 8),
        f(r.admittedAt).slice(0, 19).padEnd(20),
        f(r.turns).padStart(5),
        f(r.whole).padStart(8),
        (r.reportExecutions.join(', ') || '—').padEnd(15),
        (r.concurrency ? `${r.concurrency.overlapping.length}/${r.concurrency.executions}` : '—').padStart(8),
        ' |',
        ...(p ? [p.beforeAnalyst, p.analyst, p.betweenModels, p.reviewer, p.toGenerated, f(p.toDelivered), p.total].map((v, i) => f(v).padStart([6, 8, 8, 9, 6, 8, 6][i])) : ['  (the output carries no report result)']),
        p ? `  (${p.reviewerTokens?.outputTokens}, ${p.reviewerFinish}${p.reviewed ? '' : ': published unreviewed'})` : '',
      ].join(' '),
    );
  }
  console.log('');
  console.log(
    between.overlapping.length
      ? `reports that overlapped another run's report: ${between.overlapping.map((o) => `${o.first} and ${o.second} for ${o.seconds} s`).join('; ')}`
      : `reports that overlapped another run's report: none of ${reports.length}`,
  );
  if (between.closest) console.log(`the two closest: ${between.closest.second} started ${between.closest.seconds} s after ${between.closest.first} was delivered`);
  console.log(`reviewer answers that reached the output cap: ${capped.length} of ${reports.length}${capped.length ? ` (${capped.map((r) => r.runId.slice(0, 8)).join(', ')})` : ''}`);
  console.log('');
  console.log('what each report delivered: analysis, validation (errors, warnings), review');
  for (const r of reports) {
    const p = /** @type {any} */ (r.report);
    console.log(`${r.runId.slice(0, 8)}  ${f(p.analysis).padEnd(10)} ${f(p.validation?.status).padEnd(9)} ${f(p.validation?.errors).padStart(3)}, ${f(p.validation?.warnings).padStart(2)}   ${p.reviewed ? 'reviewed' : 'published unreviewed'}`);
  }
}
