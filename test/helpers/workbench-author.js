// @ts-check
/**
 * The capability drafts in the observation tests (docs/capability-authoring-port-assessment.md, Contract-driven qualification): one
 * generic driver that submits every case document (test/fixtures/authoring-cases/, contract workbench/authoring-case)
 * through the real consumer path, signed in with SideFX against the fake API, and records what happened. It names no
 * case, capability, subject or profile: each case document supplies its variation and its expected classifications,
 * and the observed contracts observed/authoring-* decide acceptance from the facts recorded here and measured by
 * ./authoring-measure.js. Wired into both observation runs:
 *
 *   renderWorkbenchAuthorPages   every page state, through the real app, for G2 and the rendered-classes contract
 *                                (real-app.js)
 *   observeWorkbenchAuthor       for the contract observation tests (observe.js): the six authoring observations, every page
 *                                context, every post the drafts' forms make (workbench/input/author-*), the drafts'
 *                                query on every redirect and link (query/workbench-author), every stored draft and
 *                                kept revision, and every log line
 *
 * For each case: import it (supported grammar); when stored, its cases' validity beside the reference implementation
 * (validation fidelity); a second import, a rename and its kept revision against independent digests (deterministic
 * construction); each estate check it names, asked from the draft's own form, approved in its conversation (or left
 * proposed), its run answered by the fake as the case says, and the draft page read again (evidence completeness and
 * binding), then the edit that should make it stale; and each edit it names (revision preservation). Across all cases:
 * the consumer artifact before and after, the operations used and any identity mention (consumer independence). The
 * observation tests extend the workbench's existing assertions only: X2 (nothing here admits a run but an approval) and W6
 * (another person's draft answers 404; another person's retained profile definition is kept under their principal).
 * Case documents are workbench/authoring-case v4: a check may expect correlated or nonconforming, and its estate answer
 * may deliver the final call's request structured (estateOutput). Every stored retained profile definition
 * (workbench/authoring-profile) and the request forms post (workbench/input/author-forms) are observed too.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { readQuery } from '../../src/lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { BREAK_GLASS_PASSWORD, bootIdentity, breakGlassAuth, signIn } from './identity.js';
import { startApp } from './server-harness.js';
import { workbenchForm, workbenchForms } from './workbench-forms.js';
import { composeBrowser, composeViews, noticeIn, schemaOf } from './workbench-compose.js';
import { atPointer, boundaryContract, canonical, canonicalDigest, carriedRequest, consumerDigest, difference, finalCallAssociation, grammarSupported, mentionsOf, obligationEvidenceMatches, operationsOf, projectedRequest, receivedText, evaluationProfile, reference, requestTextOf, sha, validationCorpus, validationCorpusFacts, verificationFacts } from './authoring-measure.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const paths = workbenchPaths(endpoints.adminWorkbench);
const CASES_DIR = path.join(ROOT_DIR, 'test', 'fixtures', 'authoring-cases');
/** The observation run's clock. */
const START = Date.parse('2026-11-14T12:00:00.000Z');
/** A value no contract accepts for any declared query parameter. */
const HOSTILE = `<x y="z">\n${'x'.repeat(300)}`;

/** Every case document, in file order. @returns {any[]} */
export const authoringCases = () =>
  fs.readdirSync(CASES_DIR).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(CASES_DIR, f), 'utf8')));

/** The draft id a path names. @param {string} location */
const draftIn = (location) => /\/author\/(a[0-9a-z]{12})(?:[/?#]|$)/.exec(location)?.[1];
/** The conversation id a path names. @param {string} location */
const conversationIn = (location) => /\/c\/(c[0-9a-z]{12})(?:[/?#]|$)/.exec(location)?.[1];
/** @param {unknown[]} xs */
const unique = (xs) => [...new Set(xs)];

/** The intent and position a case's edit is made with, from the form the draft's page renders for it. */
const EDIT_FORM = Object.freeze({
  feature: 'author-feature', contracts: 'author-contracts', mechanic: 'author-mechanic', case: 'author-case', 'case-remove': 'author-case-remove',
  restore: 'author-restore', rename: 'author-rename', copy: 'author-copy',
});
/** The form fields that pick which form, not what it says. */
const PICKS = new Set(['case', 'to']);

/**
 * The run output the fake answers for a check, as the case's estate answer says: the output contract's own
 * route-shaped example, with the call the estate's record names and that capability's result. With structured
 * (workbench/authoring-case v4), the final call received its request as a structured value: the text it was sent,
 * parsed (left as text when it is not JSON); another structured input is the same request with one member more (its
 * text with one character more parses to an equal value, which would be no other input at all). `sent` is always the
 * text the final call received (a structured value's canonical-json.v1 text).
 * @param {{answer: string, target?: string, result?: Record<string, unknown>, structured?: boolean, calls?: {target?: string, request: {from?: string, text?: string}}[]}} estate @param {string} requestText
 */
function estateOutput(estate, requestText) {
  const routed = structuredClone(schemaOf('external/sfx-api/output.schema.json').examples.find((/** @type {any} */ e) => e.output.invocationResult)).output;
  const target = estate.target ?? 'estate-capability';
  const call = (/** @type {string} */ text) => ({ turn: 2, action: 'CALL', capability: target, input: { input: text }, disposition: 'terminated', status: 'COMPLETE' });
  delete routed.invocationResult;
  delete routed.capabilityId;
  if (estate.answer === 'no-call') return { output: { ...routed, turnCount: 1, turns: [{ turn: 1, action: 'ANSWER', disposition: 'RETURNED' }], calls: [] }, sent: undefined };
  // Another input: the same request with one character more, as an agent that rewrote it would send it.
  const sent = estate.answer === 'other-input' ? `${requestText} ` : requestText;
  const output = { ...routed, turnCount: 2, turns: [{ turn: 1, action: 'CONTROL' }, call(sent)], capabilityId: target };
  if (estate.calls) {
    output.turns = [{ turn: 1, action: 'CONTROL' }, ...estate.calls.map((c, i) => ({
      ...call(c.request.from === 'requested' ? requestText : /** @type {string} */ (c.request.text)),
      turn: i + 2, capability: c.target ?? target,
    }))];
    output.turnCount = output.turns.length;
  }
  if (estate.answer === 'exact' && estate.result) output.invocationResult = { executionTarget: target, disposition: 'terminated', result: structuredClone(estate.result) };
  const final = output.turns.filter((t) => t.action === 'CALL').at(-1);
  const producer = /** @type {any} */ (estate).producerContract;
  if (final && producer) final.resultContract = { id: producer.id, revision: producer.revision, digest: canonicalDigest(producer.schema) };
  if (final && /** @type {any} */ (estate).profile) final.profile = /** @type {any} */ (estate).profile;
  if (final && estate.structured && typeof final.input?.input === 'string') {
    /** @type {unknown} */
    let value;
    try {
      value = JSON.parse(final.input.input);
    } catch {
      value = undefined;
    }
    if (estate.answer === 'other-input' && value !== null && typeof value === 'object' && !Array.isArray(value)) value = { ...value, rewritten: true };
    if (value !== null && typeof value === 'object') final.input = { input: value };
  }
  const received = final?.input?.input;
  return { output, sent: typeof received === 'string' || received === undefined ? received : canonical(received) };
}

/**
 * Drive the capability drafts through every case.
 * @param {{
 *   t: import('node:test').TestContext,
 *   boot: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 *   bootOpts: Record<string, unknown>,
 *   fetchFor: (app: any) => (label: string, req: import('./server-harness.js').RequestOptions) => Promise<{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}>,
 *   lastData: (key: string) => any,
 *   observe?: (file: string, label: string, value: unknown) => void,
 *   onPost?: (intent: string, label: string, body: Record<string, string>) => void,
 *   onRedirect?: (label: string, location: string) => void,
 * }} ctx
 * @returns {Promise<{apps: any[]}>}
 */
export async function driveAuthoring({ t, boot, bootOpts, fetchFor, lastData, observe = () => {}, onPost, onRedirect }) {
  const clock = { t: START };
  /** Runs admitted by an approval the observation run posted through a rendered form: the only admissions X2 allows. */
  let approvals = 0;
  /** When each approval admitted its run, on the observation tests' clock: the person's admissions per hour are a policy bound (W7). */
  const admittedAt = /** @type {number[]} */ ([]);
  /** Let the observation tests' clock pass the policy's hour when the next approval would exceed it, as a person's would. */
  const withinAdmissionBound = () => {
    const hour = 3600 * 1000;
    while (admittedAt.filter((at) => clock.t - at < hour).length >= workbenchPolicy.limits.admissionsPerHour) clock.t = Math.min(...admittedAt.filter((at) => clock.t - at < hour)) + hour;
  };
  const consumerBefore = consumerDigest();
  const owner = await bootIdentity(t, boot, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: /** @type {any} */ (['workbench']), now: () => clock.t, boot: bootOpts });
  const requestsBefore = owner.fake.requests.length;
  const fetch = fetchFor(owner.app);
  const { cookie } = await signIn(owner.app);
  assert.ok(cookie, 'the owner signs in with SideFX');
  const b = composeBrowser(owner.app, fetch, { cookie: /** @type {string} */ (cookie) });

  /** @param {string} label @param {string} p @param {number} status */
  const expect = async (label, p, status) => {
    const res = await b.get(`author: ${label}`, p);
    assert.equal(res.status, status, `author: ${label}: status`);
    return res;
  };
  /**
   * Post the rendered form that matches, with fields set; follow a redirect. Returns the response, its location and the
   * page it lands on (or the page shown again).
   * @param {string} label @param {{text: string}} page @param {string} action @param {Record<string, string> | URLSearchParams} match
   * @param {Record<string, string>} [set] @param {{browser?: ReturnType<typeof composeBrowser>}} [opts]
   */
  const send = async (label, page, action, match, set = {}, opts = {}) => {
    const fields = match instanceof URLSearchParams ? match : workbenchForm(page.text, action, match);
    assert.ok(fields, `author: ${label}: the page renders the form ${JSON.stringify(match)} posting to ${action}`);
    for (const [k, v] of Object.entries(set)) fields.set(k, v);
    const br = opts.browser ?? b;
    const res = await br.post(`author: ${label}`, action, fields);
    // A post its contract refused for what was typed is not an observation of that contract: only accepted posts are.
    if (res.status !== 303) return { res, location: '', page: res };
    onPost?.(String(fields.get('intent')), `author: ${label}`, Object.fromEntries(fields));
    const location = String(res.headers.location);
    if (fields.get('intent') === 'approve' && noticeIn(location) === 'admitted') approvals += 1;
    onRedirect?.(`author: ${label}`, location);
    return { res, location, page: await br.get(`author: ${label} -> ${location}`, location) };
  };
  /** @param {'authoring-drafts'|'authoring-revisions'|'workbench'} collection */
  const stored = async (collection) => (await owner.app.content.list(collection)).map((/** @type {any} */ r) => r.doc);
  /** @param {string} id */
  const draftDoc = async (id) => (await stored('authoring-drafts')).find((d) => d.draftId === id);
  /** @param {string} id */
  const revisionsOf = async (id) => (await stored('authoring-revisions')).filter((r) => r.draftId === id);
  /** The draft page, and the data its view received. @param {string} label @param {string} id */
  const draftPage = async (label, id) => {
    const page = await expect(label, paths.authorDraft(id), 200);
    return { page, data: lastData('workbench-author') };
  };

  // ------------------------------------------------------------------ the drafts page, a new draft, a refused form
  let list = await expect('drafts (none yet)', paths.author(), 200);
  const made = await send('start a draft', list, paths.author(), { intent: 'author-new' }, { title: schemaOf('workbench/input/author-new.schema.json').examples[0].title });
  assert.equal(noticeIn(made.location), 'draft-created', 'a new draft is created');
  const emptyId = /** @type {string} */ (draftIn(made.location));
  // A line with a line break is refused for what was typed: the form is shown again with the field named.
  const refusedLine = await send('a feature line with a line break', made.page, paths.authorDraft(emptyId), { intent: 'author-feature' }, { featureIntent: 'two\nlines' });
  assert.equal(refusedLine.res.status, 422, 'a refused line shows the form again');
  assert.deepEqual(lastData('workbench-author').error?.fields, ['featureIntent'], 'the refused field is named');
  // A schema that is not JSON, likewise.
  const refusedJson = await send('a schema that is not JSON', made.page, paths.authorDraft(emptyId), { intent: 'author-contracts' }, { inputSchema: '{not json' });
  assert.equal(refusedJson.res.status, 422, 'a schema that is not JSON shows the form again');
  // A form shown for an earlier revision changes nothing.
  const saved = await send('the first feature', made.page, paths.authorDraft(emptyId), { intent: 'author-feature' }, { capabilityId: 'x' });
  assert.equal(noticeIn(saved.location), 'draft-saved');
  const stale = await send('a form for an earlier revision', made.page, paths.authorDraft(emptyId), { intent: 'author-feature' }, { outcome: 'y' });
  assert.equal(noticeIn(stale.location), 'stale', 'a form rendered for an earlier revision changes nothing');
  // The request forms its checks use (draft state, not meaning): choosing the grammar's own, in use from the start.
  const formsPage = await expect('the draft with its request forms', paths.authorDraft(emptyId), 200);
  const forms = await send("use the grammar's own request forms", formsPage, paths.authorDraft(emptyId), { intent: 'author-forms', source: 'grammar' });
  observe('observed/authoring-contract-fidelity.schema.json', "choosing the grammar's own request forms",
    boundaryContract(emptyId, 'interaction', { id: `${schemaOf('observed/authoring-contract-fidelity.schema.json').$id}#/$defs/grammarFormsSelection` },
      { status: forms.res.status, notice: noticeIn(forms.location) }));
  await expect('the delete confirmation', paths.withQuery(paths.authorDraft(emptyId), { confirm: 'delete' }), 200);
  await expect('a kept revision, read-only', paths.withQuery(paths.authorDraft(emptyId), { revision: '0' }), 200);
  const gone = await send('delete the empty draft', (await expect('the delete confirmation again', paths.withQuery(paths.authorDraft(emptyId), { confirm: 'delete' }), 200)), paths.authorDraft(emptyId), { intent: 'author-delete' });
  assert.equal(noticeIn(gone.location), 'draft-deleted');
  await expect('the deleted draft (404)', paths.authorDraft(emptyId), 404);

  // ------------------------------------------------------------------ every case
  /** @type {Set<string>} */
  const declarations = new Set();
  /** @type {Set<string>} */
  const subjects = new Set();
  /** @type {Set<string>} */
  const profiles = new Set();
  /** Every identity, profile, contract and subject a case introduces (searched for in the consumer artifact). @type {string[]} */
  const identities = [];

  /**
   * Observe one check as drawn now.
   * @param {any} c the case @param {string} id the draft @param {string} checkId @param {{concern: string}} k
   * @param {string | undefined} expected @param {number} approved @param {string | undefined} received the text the estate's call received
   * @param {any} delivered the output actually supplied to the fake's run
   */
  async function observeCheck(c, id, checkId, k, expected, approved, received, delivered) {
    const { data } = await draftPage(`${c.caseId}: the ${k.concern} check drawn`, id);
    const doc = await draftDoc(id);
    const view = data.checks.find((/** @type {any} */ x) => x.checkId === checkId);
    const check = doc.checks.find((/** @type {any} */ x) => x.checkId === checkId);
    assert.ok(view && check, `${c.caseId}: the ${k.concern} check is kept and drawn`);
    const kept = check.revision === doc.revision ? doc : (await revisionsOf(id)).find((r) => r.revision === check.revision);
    const form = /** @type {any} */ (k).requestForm;
    const recomputedRequest = kept ? (form ? projectedRequest({document: kept.document, candidate: kept.candidate}, form.projection) : requestTextOf(kept.document, check.concern)) : '';
    const conversation = (await stored('workbench')).find((x) => x.conversationId === check.conversationId);
    const turn = conversation?.turns.find((/** @type {any} */ x) => x.turnId === check.turnId);
    const runIds = owner.fake.admissions.filter((/** @type {any} */ a) => turn && a.idempotencyKey === turn.idempotencyKey).map((/** @type {any} */ a) => a.runId);
    const own = new Set([...owner.fake.sessions].filter(([, s]) => s.principalId === owner.principalId).map(([token]) => `Bearer ${token}`));
    const reads = owner.fake.requests.filter((/** @type {any} */ r) => r.method === 'GET' && runIds.some((/** @type {string} */ run) => r.path === `/sfx/v1/runs/${run}/output`) && own.has(String(r.headers.authorization))).length;
    const readRuns = new Set(owner.fake.requests.filter((r) => r.method === 'GET' && own.has(String(r.headers.authorization))).map((r) => /^\/sfx\/v1\/runs\/([^/]+)\/output$/.exec(r.path)?.[1]).filter(Boolean));
    observe('observed/authoring-evidence.schema.json', `${c.caseId}: the ${k.concern} check (${view.state})`, {
      caseId: c.caseId,
      concern: k.concern,
      rendered: view.state,
      ...(expected ? { expected } : {}),
      ...(check.evidence ? { stored: check.evidence.binding } : {}),
      approvals: approved,
      admissions: runIds,
      reads,
      requestDigests: unique([check.requestDigest, ...(kept ? [sha(recomputedRequest)] : []), ...(received !== undefined ? [sha(received)] : [])]),
      candidateDigests: unique([check.candidateDigest, doc.candidate.digest]),
      ...finalCallAssociation(delivered, recomputedRequest, check.evidence?.target),
    });
    if (/** @type {any} */ (k).resultContract && check.evidence) {
      observe('observed/authoring-contract-fidelity.schema.json', `${c.caseId}: retained ${k.concern} result`,
        { ...boundaryContract(c.caseId, 'result', /** @type {any} */ (k).resultContract, check.evidence.result), rendered: view.state });
    }
    observe('observed/authoring-verification.schema.json', `${c.caseId}: ${k.concern} verification (${view.state})`,
      await verificationFacts({ caseId: c.caseId, check, view, candidate: doc.candidate, delivered,
        producer: /** @type {any} */ (k).estate.producerContract, profile: /** @type {any} */ (k).estate.profile,
        runIds, reads, answers: owner.fake.answers, checks: doc.checks, readRuns }));
    {
      const p = data.profileVerification ?? {};
      const profileCheck = doc.checks.find((x) => x.evidence?.runId === p.evidence?.runId && p.evidence?.runId);
      const profileRun = owner.fake.admissions.find((x) => x.runId === p.evidence?.runId);
      const profileOutput = profileRun?.plan?.given;
      const profileCall = profileOutput?.turns?.filter((x) => x.action === 'CALL').at(-1);
      const profileReads = owner.fake.requests.filter((r) => r.method === 'GET' && r.path === `/sfx/v1/runs/${p.evidence?.runId}/output` && own.has(String(r.headers.authorization))).length;
      observe('observed/authoring-profile-scope.schema.json', `${c.caseId}: profile after ${k.concern} (${view.state})`, {
        caseId: c.caseId, state: p.state ?? 'absent',
        errors: boundaryContract(c.caseId, 'profile', { id: `${schemaOf('workbench/authoring-verification.schema.json').$id}#/$defs/profileState` }, p).errors,
        candidateMatches: p.subject?.candidateDigest === doc.candidate.digest,
        requestMatches: !!profileCheck && p.subject?.requestDigest === profileCheck.requestDigest,
        profileMatches: !!p.profile && canonical(p.subject?.profile) === canonical(p.profile) && canonical(p.profile) === canonical(profileCall?.profile),
        evidenceMatches: profileReads > 0 && !!profileRun && p.evidence?.outputDigest === canonicalDigest(profileOutput),
        obligationEvidenceMatches: obligationEvidenceMatches(p.obligations, p.subject, doc.checks, owner.fake.answers, readRuns),
      });
    }
  }

  /**
   * One edit through the draft's own form, observed with the kept revisions before and after it.
   * @param {any} c @param {string} id @param {{edit: string, fields?: Record<string, string>}} e
   * @returns {Promise<string>} the draft the edit leaves (a copy's own)
   */
  async function edit(c, id, e) {
    const before = { doc: await draftDoc(id), revisions: await revisionsOf(id) };
    const { page } = await draftPage(`${c.caseId}: before the ${e.edit} edit`, id);
    const at = paths.authorDraft(id);
    const intent = /** @type {Record<string, string>} */ (EDIT_FORM)[e.edit];
    const fields = e.fields ?? {};
    const match =
      e.edit === 'case' && fields.case === undefined
        ? workbenchForms(page.text, at, intent).find((f) => !f.has('case'))
        : workbenchForm(page.text, at, { intent, ...Object.fromEntries(Object.entries(fields).filter(([k]) => PICKS.has(k))) });
    assert.ok(match, `${c.caseId}: the page renders the ${e.edit} form`);
    const set = Object.fromEntries(Object.entries(fields).filter(([k]) => !PICKS.has(k)));
    const done = await send(`${c.caseId}: ${e.edit}`, page, at, /** @type {URLSearchParams} */ (match), set);
    assert.equal(done.res.status, 303, `${c.caseId}: the ${e.edit} edit is accepted`);
    const into = e.edit === 'copy' ? /** @type {string} */ (draftIn(done.location)) : id;
    draftsMade.add(into);
    const after = { doc: await draftDoc(into), revisions: await revisionsOf(into) };
    const earlier = new Map(before.revisions.map((r) => [r.revision, canonical(r)]));
    const later = new Map((e.edit === 'copy' ? await revisionsOf(id) : after.revisions).map((r) => [r.revision, canonical(r)]));
    const newest = after.revisions.reduce((m, r) => (r.revision > m.revision ? r : m), after.revisions[0]);
    observe('observed/authoring-revisions.schema.json', `${c.caseId}: ${e.edit} (${noticeIn(done.location)})`, {
      caseId: c.caseId,
      edit: e.edit,
      changed: canonicalDigest(before.doc.document) !== canonicalDigest(after.doc.document),
      newRevisions: e.edit === 'copy' ? after.revisions.map((r) => r.revision) : after.revisions.filter((r) => !earlier.has(r.revision)).map((r) => r.revision),
      changedEarlier: [...earlier].filter(([r, text]) => later.has(r) && later.get(r) !== text).map(([r]) => `/revisions/${r}`),
      lostEarlier: [...earlier].filter(([r]) => !later.has(r)).map(([r]) => `/revisions/${r}`),
      current: unique([after.doc.revision, newest.revision]),
      digests: unique([after.doc.candidate.digest, newest.candidate.digest]),
      checks: after.doc.checks.length,
    });
    if (e.edit === 'copy') {
      declarations.add(after.doc.document.feature.capabilityId);
      identities.push(after.doc.document.feature.capabilityId);
    }
    return into;
  }

  /** The drafts the case in hand draftsMade (the policy keeps a person's drafts bounded, so each case clears its own). @type {Set<string>} */
  const draftsMade = new Set();
  /** Delete a draft through its own confirmation form. @param {any} c @param {string} draftId */
  async function discard(c, draftId) {
    const confirm = await expect(`${c.caseId}: the delete confirmation for ${draftId}`, paths.withQuery(paths.authorDraft(draftId), { confirm: 'delete' }), 200);
    const deleted = await send(`${c.caseId}: delete ${draftId}`, confirm, paths.authorDraft(draftId), { intent: 'author-delete' });
    assert.equal(noticeIn(deleted.location), 'draft-deleted', `${c.caseId}: the draft is deleted`);
  }
  /** The validation records each case produced, for the qualification corpus's own observation. @type {Map<string, any>} */
  const validations = new Map();
  /** Measured proposal handoffs; the observation contract owns coverage and acceptance. @type {any[]} */
  const proposalFacts = [];
  /** Complete invocation measurements; acceptance belongs to the observed schema. @type {any[]} */
  const invocationFacts = [];
  const caseDocuments = authoringCases();
  for (const c of caseDocuments) {
    list = await expect(`${c.caseId}: the drafts page`, paths.author(), 200);
    const text = 'json' in c.submit ? JSON.stringify(c.submit.json, null, 2) : c.submit.text;
    const imported = await send(`${c.caseId}: import`, list, paths.author(), { intent: 'author-import' }, { title: c.subject, document: text });
    const notice = imported.res.status === 303 ? noticeIn(imported.location) : lastData('workbench-author-list')?.notice?.code;
    const disposition = notice === 'draft-imported' ? 'stored' : ['unsupported-grammar', 'outside-grammar', 'not-json'].includes(String(notice)) ? notice : 'refused';
    const id = draftIn(imported.location);
    draftsMade.clear();
    if (id) draftsMade.add(id);
    const doc = id ? await draftDoc(id) : undefined;
    observe('observed/authoring-grammar.schema.json', `${c.caseId}: import (${disposition})`, {
      caseId: c.caseId,
      expected: c.expect.import,
      disposition,
      supported: 'json' in c.submit && grammarSupported(c.submit.json),
      ...(doc ? { ...difference(c.submit.json, doc.document), digests: unique([canonicalDigest(c.submit.json), doc.candidate.digest, doc.origin?.submittedDigest]) } : {}),
    });
    if (!id || !doc) continue;
    subjects.add(c.subject);
    if (doc.document.feature.capabilityId) declarations.add(doc.document.feature.capabilityId);
    if (doc.document.profile) profiles.add(doc.document.profile.id);
    identities.push(c.subject, doc.document.feature.capabilityId, doc.document.profile?.id, doc.document.contracts.input.contractId, doc.document.contracts.output.contractId);

    // Validation fidelity: each case beside the reference implementation.
    const { data } = await draftPage(`${c.caseId}: the imported draft`, id);
    for (const requirement of c.requirements ?? []) {
      if (requirement.after === 'checks') continue;
      const value = atPointer(requirement.subject === 'stored' ? doc : data, requirement.pointer);
      observe('observed/authoring-contract-fidelity.schema.json', `${c.caseId}: ${requirement.boundary}`,
        boundaryContract(c.caseId, requirement.boundary, requirement.contract, value));
    }
    const inputs = doc.document.proof.cases.map((/** @type {any} */ k) => k.input);
    const ref = await reference(doc.document.contracts.input.schema, inputs);
    const profile = evaluationProfile();
    const recorded = [];
    doc.document.proof.cases.forEach((/** @type {any} */ k, /** @type {number} */ i) => {
      const expected = c.expect.cases?.[k.name];
      const provenance = c.expect.provenance?.cases?.[k.name];
      const expectedSchema = c.expect.schema;
      const schemaProvenance = c.expect.provenance?.schema;
      const value = {
        caseId: c.caseId,
        case: k.name,
        schema: ref.schema,
        reference: ref.verdicts[i],
        ...(expected ? { expected } : {}),
        ...(provenance ? { provenance, provenancePinned: provenance.kind !== 'suite' || provenance.commit === profile.corpus.commit } : {}),
        ...(expectedSchema ? { expectedSchema } : {}),
        ...(schemaProvenance ? { schemaProvenance } : {}),
        stored: doc.candidate.cases[i].state,
        rendered: data.candidate.cases[i].state,
        schemaStored: doc.candidate.schemas.input,
        schemaRendered: data.candidate.schemas.input,
      };
      recorded.push(value);
      observe('observed/authoring-validation.schema.json', `${c.caseId}: case "${k.name}"`, value);
    });
    validations.set(c.caseId, { imported: disposition === 'stored', recorded, expectedSchema: c.expect.schema, proofs: doc.document.proof.cases.map((/** @type {any} */ k) => k.name) });

    // Deterministic construction: a second import, a rename, the kept revision and independent digests.
    const again = await send(`${c.caseId}: import again`, await expect(`${c.caseId}: the drafts page again`, paths.author(), 200), paths.author(), { intent: 'author-import' }, { title: c.subject, document: text });
    const doc2 = await draftDoc(/** @type {string} */ (draftIn(again.location)));
    draftsMade.add(/** @type {string} */ (draftIn(again.location)));
    await edit(c, id, { edit: 'rename', fields: { title: `${c.subject} · ${c.caseId}` } });
    const renamed = await draftDoc(id);
    const kept = (await revisionsOf(id)).find((r) => r.revision === doc.revision);
    const recomputed = {
      input: doc.document.contracts.input.schema !== undefined ? canonicalDigest(doc.document.contracts.input.schema) : undefined,
      output: doc.document.contracts.output.schema !== undefined ? canonicalDigest(doc.document.contracts.output.schema) : undefined,
      source: doc.document.mechanic.source ? sha(doc.document.mechanic.source.text) : undefined,
      proof: doc.document.proof.cases.length ? canonicalDigest(doc.document.proof.cases) : undefined,
      feature: data.featureText !== undefined ? sha(data.featureText) : undefined,
    };
    observe('observed/authoring-determinism.schema.json', `${c.caseId}: constructed twice, renamed and kept`, {
      caseId: c.caseId,
      semanticDigests: unique([doc.candidate.digest, doc2.candidate.digest, renamed.candidate.digest, kept?.candidate.digest, canonicalDigest(doc.document)]),
      candidates: unique([canonicalDigest(doc.candidate), canonicalDigest(doc2.candidate), canonicalDigest(kept?.candidate)]),
      revisions: unique([doc.revision, renamed.revision]),
      artifacts: Object.fromEntries(
        Object.keys(doc.candidate.artifacts).map((name) => [name, unique([doc.candidate.artifacts[name].digest, doc2.candidate.artifacts[name]?.digest, /** @type {any} */ (recomputed)[name]].filter(Boolean))])
      ),
    });

    for (const mode of c.estateModes ?? []) {
      const admissionsBefore = owner.fake.admissions.length;
      owner.fake.setMode(mode);
      try {
        const repeated = await send(`${c.caseId}: import with estate ${mode}`, await expect(`${c.caseId}: drafts with estate ${mode}`, paths.author(), 200), paths.author(), { intent: 'author-import' }, { title: c.subject, document: text });
        const repeatedId = draftIn(repeated.location);
        if (repeatedId) draftsMade.add(repeatedId);
        const actual = repeatedId ? await draftDoc(repeatedId) : undefined;
        observe('observed/authoring-local-stability.schema.json', `${c.caseId}: estate ${mode}`, {
          caseId: c.caseId, estateMode: mode, imported: !!actual,
          documentDigests: unique([canonicalDigest(doc.document), ...(actual ? [canonicalDigest(actual.document)] : [])]),
          candidateDigests: unique([canonicalDigest(doc.candidate), ...(actual ? [canonicalDigest(actual.candidate)] : [])]),
          consumerDigests: unique([consumerBefore, consumerDigest()]), admissions: owner.fake.admissions.length - admissionsBefore,
        });
      } finally { owner.fake.setMode('normal'); }
    }

    // Evidence: each check asked from the draft's own form, approved in its conversation (or left), answered, drawn.
    for (const k of c.checks ?? []) {
      const producer = k.estate.producerContract;
      if (producer) owner.fake.setContract(k.estate.target ?? 'estate-capability', { ...producer, digest: canonicalDigest(producer.schema) });
      const { page, data: shown } = await draftPage(`${c.caseId}: before the ${k.concern} check`, id);
      const request = shown.requests.find((/** @type {any} */ r) => r.concern === k.concern);
      if (k.requestContract) {
        observe('observed/authoring-contract-fidelity.schema.json', `${c.caseId}: ${k.concern} request`,
          boundaryContract(c.caseId, 'request', k.requestContract, request ? JSON.parse(request.text) : undefined));
      }
      const offered = !!workbenchForm(page.text, paths.authorDraft(id), { intent: 'author-check', concern: k.concern });
      const transport = { caseId: c.caseId, concern: k.concern, documentBytes: Buffer.byteLength(canonical((await draftDoc(id)).document)), requestBytes: Buffer.byteLength(request?.text ?? ''), offered };
      if (k.requestForm) {
        const actual = await draftDoc(id);
        const projected = projectedRequest({document: actual.document, candidate: actual.candidate}, k.requestForm.projection);
        Object.assign(transport, { projectedBytes: Buffer.byteLength(projected), projectionMatches: request?.text === projected });
      }
      if (!offered) {
        observe('observed/authoring-transport.schema.json', `${c.caseId}: ${k.concern} not offered`, { ...transport, proposed: false, approved: false });
        continue;
      }
      const admitted = owner.fake.admissions.length;
      const asked = await send(`${c.caseId}: ask the estate to check the ${k.concern}`, page, paths.authorDraft(id), { intent: 'author-check', concern: k.concern });
      const conversationId = conversationIn(asked.location);
      observe('observed/authoring-transport.schema.json', `${c.caseId}: ${k.concern} proposal`, { ...transport, proposed: !!conversationId, approved: false });
      assert.equal(owner.fake.admissions.length, admitted, `${c.caseId}: asking for a check admits nothing (X2, W1)`);
      if (!conversationId) continue;
      const checkId = (await draftDoc(id)).checks.at(-1).checkId;
      let approved = 0;
      /** @type {string | undefined} */
      let received;
      let delivered;
      if (k.approve !== false) {
        const scripted = k.estate.answer === 'failed' ? null : estateOutput(k.estate, request.text);
        if (scripted) {
          owner.fake.planRuns({ given: scripted.output });
          received = scripted.sent;
          delivered = scripted.output;
        } else owner.fake.planRuns({ states: [null, 'running', 'failed'], output: 'not-found' });
        const at = paths.conversation(/** @type {string} */ (conversationId));
        const turn = workbenchForms(asked.page.text, at, 'approve').at(-1)?.get('turn');
        withinAdmissionBound();
        const done = await send(`${c.caseId}: approve the ${k.concern} check`, asked.page, at, { intent: 'approve', turn: String(turn) });
        assert.equal(noticeIn(done.location), 'admitted', `${c.caseId}: the ${k.concern} check is admitted by its approval`);
        admittedAt.push(clock.t);
        approved = 1;
        if (Object.hasOwn(k.estate, 'currentContract')) {
          const current = k.estate.currentContract;
          owner.fake.setContract(k.estate.target ?? 'estate-capability', current && { ...current, digest: canonicalDigest(current.schema) });
        }
        for (let i = 1; i <= 6; i++) {
          clock.t += (workbenchPolicy.stateCacheSeconds + 1) * 1000;
          const state = await expect(`${c.caseId}: the ${k.concern} check's state poll ${i}`, paths.state(/** @type {string} */ (conversationId)), 200);
          if (JSON.parse(state.text).turns.every((/** @type {any} */ x) => x.terminal)) break;
        }
        owner.fake.planRuns();
      }
      await observeCheck(c, id, checkId, k, k.expect, approved, received, delivered);
      if (approved && k.transport) {
        const admission = owner.fake.admissions.at(-1);
        const wire = owner.fake.requests.filter((r) => r.method === 'POST' && r.path === '/sfx/v1/runs').at(-1);
        const carried = carriedRequest(admission.body.input);
        const answer = owner.fake.answers.filter((a) => a.status === 200 && a.path === `/sfx/v1/runs/${admission.runId}/output`).at(-1);
        const call = answer?.body?.output?.turns?.filter((x) => x.action === 'CALL').at(-1);
        const forwarded = receivedText(call) ?? carriedRequest(call?.input);
        const conversation = (await stored('workbench')).find((x) => x.conversationId === conversationId);
        const attachment = conversation?.turns.find((x) => x.idempotencyKey === admission.idempotencyKey)?.attachment;
        observe('observed/authoring-transport.schema.json', `${c.caseId}: complete admission and final forwarding`, {
          ...transport, proposed: true, approved: true,
          admittedBytes: Buffer.byteLength(wire?.raw ?? ''),
          wireWithinBudget: Buffer.byteLength(wire?.raw ?? '') <= k.transport.maxBytes,
          approvalMatches: attachment?.text === request.text && attachment?.digest === sha(request.text),
          payloadPresent: carried !== undefined, forwardedPresent: forwarded !== undefined,
          payloadDigests: unique([sha(request.text), ...(carried === undefined ? [] : [sha(carried)])]),
          forwardedDigests: unique([sha(request.text), ...(forwarded === undefined ? [] : [sha(forwarded)])]),
        });
      }
      if (k.then) {
        await edit(c, id, { edit: k.then.edit, fields: k.then.fields });
        await observeCheck(c, id, checkId, k, k.then.expect, approved, received, delivered);
      }
    }

    for (const spec of c.invocations ?? []) {
      const catalogBefore = owner.fake.catalog();
      const target = spec.fields.target.split('|')[1];
      const consumer = consumerDigest();
      const admissionsBefore = owner.fake.admissions.length;
      owner.fake.setCatalog(spec.catalog);
      owner.fake.setDeclaredReads(target, spec.reads);
      clock.t += (workbenchPolicy.declarationCacheSeconds + 1) * 1000;
      const { page, data } = await draftPage(`${c.caseId}: declared invocation`, id);
      const request = data.requests.find((r) => r.concern === spec.fields.concern);
      const prepared = await send(`${c.caseId}: prepare invocation`, page, paths.authorDraft(id), { intent: 'author-invoke' }, spec.fields);
      const conversationId = conversationIn(prepared.location);
      const preparationAdmissions = owner.fake.admissions.length - admissionsBefore;
      const conversation = (await stored('workbench')).find((x) => x.conversationId === conversationId);
      const turn = conversation?.turns.at(-1);
      const invocation = turn?.invocation;
      let approval = 'not-offered';
      let duplicateUnchanged = true;
      let reread = true;
      let resultPreservedUnverified = true;
      if (conversationId && turn) {
        if (spec.changedReads) owner.fake.setDeclaredReads(target, spec.changedReads);
        const at = paths.conversation(conversationId);
        const form = workbenchForm(prepared.page.text, at, { intent: 'approve', turn: turn.turnId });
        const readsBefore = owner.fake.requests.length;
        withinAdmissionBound();
        owner.fake.planRuns({ given: spec.output });
        const done = await send(`${c.caseId}: approve invocation`, prepared.page, at, form);
        approval = noticeIn(done.location) ?? 'no-notice';
        reread = owner.fake.requests.slice(readsBefore).some((r) => r.method === 'GET' && r.path === `/sfx/v1/circuits/${target}/details`);
        const count = owner.fake.admissions.length;
        await send(`${c.caseId}: duplicate invocation approval`, prepared.page, at, form);
        duplicateUnchanged = owner.fake.admissions.length === count;
        if (approval === 'admitted') {
          admittedAt.push(clock.t);
          for (let i = 0; i < 6; i++) {
            clock.t += (workbenchPolicy.stateCacheSeconds + 1) * 1000;
            const state = await expect(`${c.caseId}: invocation poll ${i}`, paths.state(conversationId), 200);
            if (JSON.parse(state.text).turns.every((x) => x.terminal)) break;
          }
          await draftPage(`${c.caseId}: direct result`, id);
          const check = (await draftDoc(id)).checks.find((x) => x.turnId === turn.turnId);
          resultPreservedUnverified = canonical(check?.evidence?.result) === canonical(spec.output) && check?.evidence?.binding === 'no-call' && !check?.evidence?.verification;
        }
        owner.fake.planRuns();
      }
      const admissions = owner.fake.admissions.slice(admissionsBefore);
      const actual = admissions[0]?.body;
      const wire = owner.fake.requests.filter((r) => r.method === 'POST' && r.path === '/sfx/v1/runs').at(-1);
      const value = spec.fields.encoding === 'text' ? request?.text : JSON.parse(request?.text ?? 'null');
      const payload = invocation?.body.input;
      const declared = spec.reads.details.sets.contracts.find((x) => x.contract_id === invocation?.declaration.contractId);
      const schema = declared && spec.reads.scenarios[`contract:${declared.contract_version_pk}`]?.detail.body;
      const wireVerdict = actual ? await reference(schema, [JSON.parse(wire.raw).input]) : null;
      invocationFacts.push({
        caseId: c.caseId, target,
        documentBytes: Buffer.byteLength(canonical((await draftDoc(id)).document)),
        requestBytes: Buffer.byteLength(request?.text ?? ''),
        wireBytes: actual ? Buffer.byteLength(wire.raw) : 0,
        expanded: Buffer.byteLength(request?.text ?? '') > Buffer.byteLength(canonical((await draftDoc(id)).document)),
        preparation: unique([spec.expect.prepared ? 'prepared' : spec.expect.notice, conversationId ? 'prepared' : noticeIn(prepared.location) ?? 'no-notice']),
        approval: unique([spec.expect.approval ?? 'not-offered', approval]), admissions: unique([spec.expect.admissions, admissions.length]), preparationAdmissions,
        approvalMatches: !actual || (canonical(actual) === canonical(invocation?.body) && invocation.bodyDigest === canonicalDigest(actual) && Buffer.byteLength(wire.raw) <= workbenchPolicy.authoring.delivery.admissionMaxBytes),
        payloadMatches: !invocation || canonical(atPointer(payload, spec.fields.pointer)) === canonical(value),
        wireInputConforms: !actual || wireVerdict?.verdicts[0] === 'valid',
        pinsMatch: !invocation || (invocation.declaration.schemaText === JSON.stringify(schema) && invocation.declaration.contractDigest === sha(JSON.stringify(schema)) && invocation.declaration.contractRevision === String(declared.contract_version_pk) && invocation.declaration.capabilityRevision === String(spec.reads.details.capabilityVersionPk)),
        reread, duplicateUnchanged, resultPreservedUnverified, consumerUnchanged: consumer === consumerDigest(),
      });
      owner.fake.setCatalog(catalogBefore);
      owner.fake.setDeclaredReads(target, null);
      clock.t += (workbenchPolicy.declarationCacheSeconds + 1) * 1000;
    }

    if (c.proposal) {
      const spec = c.proposal;
      const before = await draftDoc(id);
      const check = before.checks.at(-1);
      const conv = (await stored('workbench')).find((x) => x.conversationId === check?.conversationId);
      const turn = conv?.turns.find((x) => x.turnId === check?.turnId);
      const at = paths.authorDraft(id);
      const admissionsBefore = owner.fake.admissions.length;
      const historyBefore = await revisionsOf(id);
      const page = (await draftPage(`${c.caseId}: review source`, id)).page;
      const reviewed = await send(`${c.caseId}: stage proposal`, page, at,
        { intent: 'author-proposal', conversationId: check.conversationId, turnId: check.turnId }, { pointer: spec.pointer, encoding: spec.encoding ?? 'object' });
      const staged = await draftDoc(id);
      const stageData = lastData('workbench-author');
      const source = owner.fake.answers.filter((a) => a.path === `/sfx/v1/runs/${turn.runId}/output` && a.status === 200).at(-1);
      let deliveredDocument = atPointer(source?.body?.output, spec.pointer);
      if (spec.encoding === 'json') {
        try { deliveredDocument = JSON.parse(deliveredDocument); } catch { deliveredDocument = undefined; }
      }
      const applyForm = workbenchForm(reviewed.page.text, at, { intent: 'author-apply' });
      if (spec.edit) await edit(c, id, spec.edit);
      const preApply = await draftDoc(id);
      let applied;
      if (spec.apply && applyForm) applied = await send(`${c.caseId}: apply reviewed proposal`, reviewed.page, at, applyForm);
      const after = await draftDoc(id);
      const historyAfter = await revisionsOf(id);
      const actualApply = applied ? noticeIn(applied.location) : undefined;
      const changed = canonical(after.document) !== canonical(preApply.document);
      const revision = historyAfter.find((r) => r.revision === after.revision);
      let duplicateUnchanged = true;
      if (spec.duplicate && applyForm) {
        await send(`${c.caseId}: duplicate proposal application`, reviewed.page, at, applyForm);
        duplicateUnchanged = canonical(await draftDoc(id)) === canonical(after) && canonical(await revisionsOf(id)) === canonical(historyAfter);
      }
      proposalFacts.push({
        caseId: c.caseId, encoding: spec.encoding ?? 'object', review: unique([spec.review, noticeIn(reviewed.location)]),
        ...(spec.apply ? { apply: unique([spec.apply, actualApply ?? 'not-offered']) } : {}),
        stagingUnchanged: canonical(before.document) === canonical(staged.document) && before.revision === staged.revision,
        admissions: owner.fake.admissions.length - admissionsBefore,
        historyUnchanged: historyBefore.every((r) => historyAfter.some((a) => a.revision === r.revision && canonical(a) === canonical(r))),
        receivedMatches: !staged.proposal || (canonical(staged.proposal.document) === canonical(deliveredDocument) && canonical(stageData.proposal?.record.document) === canonical(deliveredDocument)),
        applied: changed,
        currentMatches: changed ? canonical(after.document) === canonical(deliveredDocument) && after.candidate.digest === canonicalDigest(deliveredDocument) && after.revision === preApply.revision + 1 : canonical(after.document) === canonical(preApply.document),
        provenanceMatches: !changed || (revision?.by === 'proposal' && canonical(revision.proposal) === canonical(staged.proposal) && staged.proposal.source.runId === turn.runId && staged.proposal.source.outputDigest === sha(JSON.stringify(source.body))),
        duplicateUnchanged,
      });
    }

    for (const requirement of (c.requirements ?? []).filter((r) => r.after === 'checks')) {
      const actual = requirement.subject === 'stored' ? await draftDoc(id) : (await draftPage(`${c.caseId}: after checks`, id)).data;
      observe('observed/authoring-contract-fidelity.schema.json', `${c.caseId}: ${requirement.boundary} after checks`,
        boundaryContract(c.caseId, requirement.boundary, requirement.contract, atPointer(actual, requirement.pointer)));
    }

    // Revision preservation: each edit the case names.
    for (const e of c.edits ?? []) await edit(c, id, e);
    // Local stability under every estate mode: the same edits, made with the estate in each mode, leave the same documents,
    // candidates and kept revisions as with the estate normal; no run is admitted and the consumer artifact is unchanged.
    if (c.estateModes?.length && c.edits?.length) {
      /** Import the case's document afresh and make its edits with the estate in a mode. @param {string} mode */
      const replay = async (mode) => {
        const admissionsBefore = owner.fake.admissions.length;
        owner.fake.setMode(mode);
        try {
          const fresh = await send(`${c.caseId}: import for edits with estate ${mode}`, await expect(`${c.caseId}: drafts for edits with estate ${mode}`, paths.author(), 200), paths.author(), { intent: 'author-import' }, { title: c.subject, document: text });
          const first = /** @type {string} */ (draftIn(fresh.location));
          draftsMade.add(first);
          const drafts = [first];
          for (const e of c.edits ?? []) {
            const into = await edit(c, first, e);
            if (!drafts.includes(into)) drafts.push(into);
          }
          const kept = [];
          for (const d of drafts) kept.push({ doc: await draftDoc(d), revisions: (await revisionsOf(d)).sort((a, b) => a.revision - b.revision) });
          return {
            documents: canonicalDigest(kept.map((k) => ({ title: k.doc.title, document: k.doc.document }))),
            candidates: canonicalDigest(kept.map((k) => ({ candidate: k.doc.candidate, revisions: k.revisions.map((r) => ({ revision: r.revision, by: r.by, from: r.from, document: r.document, candidate: r.candidate })) }))),
            admissions: owner.fake.admissions.length - admissionsBefore,
          };
        } finally { owner.fake.setMode('normal'); }
      };
      const baseline = await replay('normal');
      for (const mode of c.estateModes) {
        const actual = await replay(mode);
        observe('observed/authoring-local-stability.schema.json', `${c.caseId}: edits with estate ${mode}`, {
          caseId: c.caseId, estateMode: mode, imported: true,
          documentDigests: unique([baseline.documents, actual.documents]),
          candidateDigests: unique([baseline.candidates, actual.candidates]),
          consumerDigests: unique([consumerBefore, consumerDigest()]), admissions: baseline.admissions + actual.admissions,
        });
      }
    }
    for (const d of draftsMade) await discard(c, d);
  }

  // The qualification corpus: every required case found, imported, evaluated with its expectation and its provenance.
  observe('observed/authoring-proposals.schema.json', 'reviewed proposal handoffs', { cases: proposalFacts });
  observe('observed/authoring-invocations.schema.json', 'authorized declared invocations', { cases: invocationFacts });
  for (const { label, value } of validationCorpusFacts(validationCorpus(), caseDocuments, validations)) {
    observe('observed/authoring-validation-corpus.schema.json', label, value);
  }

  // ------------------------------------------------------------------ W6, and a viewer without a SideFX session
  const other = structuredClone(schemaOf('workbench/authoring-draft.schema.json').examples[0]);
  await owner.app.content.put('authoring-drafts', other.id, other);
  // Another person's retained profile definition: kept under their principal, never this person's (W6).
  const otherProfile = structuredClone(schemaOf('workbench/authoring-profile.schema.json').examples[0]);
  await owner.app.content.put('authoring-profiles', otherProfile.id, otherProfile);
  await expect("another person's draft (404)", paths.authorDraft(other.draftId), 404);
  await expect('an unknown draft (404)', paths.authorDraft('a000000000000'), 404);
  const glass = composeBrowser(owner.app, fetch, { auth: breakGlassAuth(owner.app) });
  const glassList = await glass.get('author: break-glass: drafts (needs a SideFX session)', paths.author());
  assert.equal(glassList.status, 200);
  const glassNew = await send('break-glass: start a draft', glassList, paths.author(), { intent: 'author-new' }, { title: schemaOf('workbench/input/author-new.schema.json').examples[0].title }, { browser: glass });
  assert.equal(noticeIn(glassNew.location), 'needs-identity', 'a viewer without a SideFX session keeps no draft');

  // ------------------------------------------------------------------ consumer independence, X2
  const used = operationsOf(owner.fake.requests.slice(requestsBefore));
  observe('observed/authoring-independence.schema.json', 'every case, through one consumer artifact', {
    declarations: [...declarations],
    subjects: [...subjects],
    profiles: [...profiles],
    consumerDigests: unique([consumerBefore, consumerDigest()]),
    operations: used.operations,
    unknown: used.unknown,
    mentions: mentionsOf(identities.filter((x) => typeof x === 'string')),
  });
  assert.equal(owner.fake.admissions.length, approvals, 'nothing on the capability drafts admits a run but an approval, one run each (X2, W1, W2)');
  return { apps: [owner.app] };
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: import('./server-harness.js').RequestOptions) => Promise<any>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderWorkbenchAuthorPages({ t, grab, bootReal }) {
  /** @type {Map<string, any>} */
  const last = new Map();
  const views = composeViews((key, ctx) => last.set(key, ctx.data));
  await driveAuthoring({ t, boot: bootReal, bootOpts: { loadView: views.loadView }, lastData: (key) => last.get(key), fetchFor: (app) => (label, req) => grab(app, `workbench author: ${label}`, req) });
}

/**
 * @param {{t: import('node:test').TestContext, add: (file: string, label: string, value: unknown) => void}} ctx
 */
export async function observeWorkbenchAuthor({ t, add }) {
  const { observeAuthoringFlights } = await import('./authoring-flight.js');
  observeAuthoringFlights(add);
  // The flight foundation every flight composes from (docs/architecture.md, Flights: foundation invariant, mission variability).
  const { observeFlightFoundation } = await import('./flight-foundation.js');
  observeFlightFoundation(add);
  /** @type {{key: string, ctx: any}[]} */
  const seen = [];
  /** @type {Map<string, any>} */
  const last = new Map();
  const views = composeViews((key, ctx) => {
    seen.push({ key, ctx });
    last.set(key, ctx.data);
  });
  /** Every distinct stored document of each collection during the observation run. @type {Record<string, Map<string, any>>} */
  const kept = { 'authoring-drafts': new Map(), 'authoring-revisions': new Map(), 'authoring-profiles': new Map() };
  /** @param {string} label @param {string} location */
  const query = (label, location) => {
    const url = new URL(location, 'http://redirect.invalid');
    if (!/\/author(?:\/|$)/.test(url.pathname)) return;
    add('query/workbench-author.schema.json', label, readQuery(/** @type {any} */ (querySchemas)['workbench-author'], /** @type {any} */ (queryValidators)['workbench-author'], url.searchParams));
  };
  const { apps } = await driveAuthoring({
    t,
    boot: startApp,
    bootOpts: { loadView: views.loadView, publicDir: PUBLIC_DIR, captureLogs: true },
    lastData: (key) => last.get(key),
    observe: add,
    fetchFor: (app) => {
      const snapshot = async () => {
        for (const collection of /** @type {const} */ (['authoring-drafts', 'authoring-revisions', 'authoring-profiles'])) for (const { doc } of await app.content.list(collection)) kept[collection].set(JSON.stringify(doc), doc);
      };
      return async (label, req) => {
        await snapshot();
        const res = await app.request(req);
        for (const m of res.text.matchAll(/\shref="([^"#]*)"/g)) {
          const href = m[1].replace(/&amp;/g, '&');
          if (href.startsWith(endpoints.adminWorkbench) && href.includes('?')) query(`workbench author: ${label}: link ${href}`, href);
        }
        await snapshot();
        return res;
      };
    },
    onPost: (intent, label, body) => {
      if (intent.startsWith('author-')) add(`workbench/input/${intent}.schema.json`, `${label}: the post`, body);
    },
    onRedirect: (label, location) => query(`${location} (redirect after ${label})`, location),
  });
  add('query/workbench-author.schema.json', 'the drafts query with a hostile value for every parameter', readQuery(/** @type {any} */ (querySchemas)['workbench-author'], /** @type {any} */ (queryValidators)['workbench-author'], new URLSearchParams(Object.keys(/** @type {any} */ (querySchemas)['workbench-author'].properties).map((p) => [p, HOSTILE]))));
  [...kept['authoring-drafts'].values()].forEach((doc, i) => add('workbench/authoring-draft.schema.json', `workbench author: stored draft ${i + 1} (${doc.draftId} r${doc.revision})`, doc));
  [...kept['authoring-revisions'].values()].forEach((doc, i) => add('workbench/authoring-revision.schema.json', `workbench author: kept revision ${i + 1} (${doc.id})`, doc));
  [...kept['authoring-profiles'].values()].forEach((doc, i) => add('workbench/authoring-profile.schema.json', `workbench author: retained profile definition ${i + 1} (${doc.id})`, doc));
  for (const app of apps) app.logs().forEach((/** @type {any} */ record, /** @type {number} */ n) => add('observed/log-record.schema.json', `workbench author log line ${n + 1} ("${record.msg}")`, record));
  const keys = new Set(seen.map((s) => s.key));
  for (const key of ['workbench-author-list', 'workbench-author']) assert.ok(keys.has(key), `the observation run rendered ${key}`);
  for (const { key, ctx } of seen) if (key.startsWith('workbench-author')) add('page-context.schema.json', `workbench author: ctx for view "${key}" at ${ctx.path}`, ctx);
}
