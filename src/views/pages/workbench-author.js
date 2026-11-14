// @ts-check
/**
 * One capability draft (/admin/workbench/author/{draftId}; docs/capability-authoring-port-assessment.md): its feature,
 * contracts, mechanic and proof, each a form that saves a new revision at the revision it was shown for; the candidate
 * as constructed (digest, artifacts in their declared domains, declared schemas' and cases' states, every diagnostic);
 * the estate checks: the exact request each concern would send and a form that proposes it as an OV3 turn (approved in
 * its conversation), and the checks asked for, each drawn as its evidence is (bound, stale, unbound, incomplete...)
 * with the estate's own result through the shared outcome card; the kept revisions, viewable read-only and restorable;
 * the whole document as JSON; and rename, copy under a new identity and delete. Nothing here claims readiness,
 * admission or equivalence. ctx.data: contracts/workbench/author-view.schema.json#/$defs/draft.
 */
import { html, cx } from '../../lib/html.js';
import { post } from '../workbench/forms.js';
import { icon } from '../workbench/icons.js';
import { fill, fillHtml } from '../workbench/copy.js';
import { shortDigest, time } from '../workbench/format.js';
import { crumb, pageTitle } from '../workbench/shell.js';
import { outcomeCard } from '../workbench/outcome/index.js';
import { au, authorPage, diagnosticsList, field, paths, refused, stateChip, valueOf } from '../workbench/author.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const D = au.draft;
  const S = D.sections;
  const draft = d.draft;
  const readOnly = !!d.viewing;
  const at = paths.authorDraft(draft.id);
  const nav = ['feature', 'contracts', 'mechanic', 'proof', 'candidate', 'checks', 'revisions', 'document', 'settings'];
  const origin = draft.origin
    ? draft.origin.kind === 'import'
      ? html`<p class="wb-au-origin">${icon('braces', 'wb-i-xs')}${fill(D.originImport, { digest: shortDigest(draft.origin.submittedDigest) })}</p>`
      : html`<p class="wb-au-origin">${icon('copy', 'wb-i-xs')}${fill(D.originCopy, { revision: draft.origin.revision, capability: draft.origin.capabilityId ?? '—' })} <a href="${paths.authorDraft(draft.origin.draftId)}">${au.list.origin.copy}</a></p>`
    : '';
  const viewing = d.viewing
    ? html`<div class="wb-note wb-note-warn" role="status">${icon('history', 'wb-i-sm')}<div class="wb-note-body"><p><b>${fill(D.revisions.viewing, { revision: d.viewing.revision })}</b></p><div class="wb-row"><a class="wb-btn wb-btn-sm" href="${at}">${D.revisions.backToCurrent}</a>${restoreForm(d, d.viewing.revision)}</div></div></div>`
    : '';
  return authorPage(ctx, {
    title: `${draft.title} · ${au.pages.author.title}`,
    top: html`${crumb(paths.author(), 'pencil', au.list.heading)}${pageTitle('meaning', draft.title)}`,
    body: html`<div class="wb-page wb-au-page">
      <div class="wb-page-head"><div>
        <p class="wb-kicker"><a href="${paths.author()}">${icon('pencil', 'wb-i-xs')}${D.back}</a></p>
        <h1>${draft.title}</h1>
        <p class="wb-au-meta"><span>${fill(D.revision, { revision: draft.revision })}</span><span>${fillHtml(D.updated, { at: time(draft.updatedAt) })}</span><span title="${draft.digest}">${D.digest} <code>${shortDigest(draft.digest)}</code></span>${stateChip(draft.complete, d.candidate.diagnostics.length)}</p>
        <p class="wb-lede">${D.notAuthority}</p>
        ${origin}
      </div></div>
      ${viewing}
      <nav class="wb-au-nav" aria-label="${au.pages.author.title}">${nav.map((k) => html`<a href="#wb-au-${k}">${S[k]}</a>`)}</nav>
      ${featureSection(d, readOnly)}
      ${contractsSection(d, readOnly)}
      ${mechanicSection(d, readOnly)}
      ${proofSection(d, readOnly)}
      ${candidateSection(d)}
      ${checksSection(d, readOnly)}
      ${revisionsSection(d)}
      <section class="wb-au-sec" id="wb-au-document" aria-labelledby="wb-au-document-h"><h2 id="wb-au-document-h">${S.document}</h2><p class="wb-muted">${D.document.lede}</p><pre class="wb-au-pre">${d.documentText}</pre></section>
      ${settingsSection(d, readOnly)}
    </div>`,
  });
}

/** A section's form: the post at the revision the page shows, with Save. @param {any} d @param {string} intent @param {unknown} body @param {Record<string, string>} [fields] */
function saveForm(d, intent, body, fields = {}) {
  return post({
    cls: 'wb-au-form',
    action: paths.authorDraft(d.draft.id),
    intent,
    token: d.token,
    fields: { revision: String(d.draft.revision), ...fields },
    body: html`${body}<div class="wb-row"><button class="wb-btn wb-btn-primary" type="submit">${icon('check', 'wb-i-sm')}${au.draft.save}</button><small class="wb-muted">${au.draft.saveHint}</small></div>`,
  });
}

/** @param {string} id @param {string} title @param {unknown} body */
const section = (id, title, body) => html`<section class="wb-au-sec" id="wb-au-${id}" aria-labelledby="wb-au-${id}-h"><h2 id="wb-au-${id}-h">${title}</h2>${body}</section>`;

/** A read-only definition list of a part's values. @param {[string, unknown][]} rows */
const readList = (rows) => html`<dl class="wb-au-dl">${rows.map(([k, v]) => html`<dt>${k}</dt><dd>${v === undefined || v === '' ? html`<span class="wb-muted">—</span>` : v}</dd>`)}</dl>`;

/** @param {any} d @param {boolean} readOnly */
function featureSection(d, readOnly) {
  const F = au.draft.feature;
  const f = d.document.feature;
  const s = f.scenario;
  const v = (/** @type {string} */ name, /** @type {string | undefined} */ stored) => valueOf(d, 'feature', name, stored ?? '');
  const bad = (/** @type {string} */ name) => refused(d, 'feature', name);
  const max = d.limits.lineMaxChars;
  const text = d.featureText ? html`<details class="wb-au-details"><summary>${F.text}</summary><pre class="wb-au-pre">${d.featureText}</pre></details>` : '';
  if (readOnly) return section('feature', au.draft.sections.feature, html`${readList([[F.capabilityId, f.capabilityId], [F.intent, f.intent], [F.outcome, f.outcome], [F.inquiries, f.inquiries.join(' · ')], [F.given, s.given], [F.when, s.when], [F.then, s.then]])}${text}`);
  return section('feature', au.draft.sections.feature, html`${saveForm(d, 'author-feature', html`
    ${field({ id: 'wb-au-f-cap', name: 'capabilityId', label: F.capabilityId, value: v('capabilityId', f.capabilityId), invalid: bad('capabilityId'), max: 200, mono: true })}
    ${field({ id: 'wb-au-f-intent', name: 'featureIntent', label: F.intent, value: v('featureIntent', f.intent), invalid: bad('featureIntent'), max })}
    ${field({ id: 'wb-au-f-outcome', name: 'outcome', label: F.outcome, value: v('outcome', f.outcome), invalid: bad('outcome'), max })}
    ${field({ id: 'wb-au-f-inq', name: 'inquiries', label: F.inquiries, hint: F.inquiriesHint, value: v('inquiries', f.inquiries.join('\n')), invalid: bad('inquiries'), area: true, rows: 3 })}
    <div class="wb-au-grid3">
      ${field({ id: 'wb-au-f-given', name: 'given', label: F.given, value: v('given', s.given), invalid: bad('given'), max })}
      ${field({ id: 'wb-au-f-when', name: 'when', label: F.when, value: v('when', s.when), invalid: bad('when'), max })}
      ${field({ id: 'wb-au-f-then', name: 'then', label: F.then, value: v('then', s.then), invalid: bad('then'), max })}
    </div>`)}${text}`);
}

/** @param {unknown} schema */
const schemaText = (schema) => (schema === undefined ? '' : JSON.stringify(schema, null, 2));

/** @param {any} d @param {boolean} readOnly */
function contractsSection(d, readOnly) {
  const C = au.draft.contracts;
  const c = d.document.contracts;
  const v = (/** @type {string} */ name, /** @type {string} */ stored) => valueOf(d, 'contracts', name, stored);
  const bad = (/** @type {string} */ name) => refused(d, 'contracts', name);
  const variants = c.variants.map((/** @type {any} */ x) => `${x.variantId} ${x.classification}`).join('\n');
  const disc = d.candidate.discriminator ? html`<p class="wb-muted">${fill(C.discriminator, { name: d.candidate.discriminator })}</p>` : '';
  if (readOnly) {
    return section('contracts', au.draft.sections.contracts, html`${readList([[C.inputId, c.input.contractId], [C.outputId, c.output.contractId], [C.variants, variants]])}
      <div class="wb-au-grid2"><pre class="wb-au-pre">${schemaText(c.input.schema)}</pre><pre class="wb-au-pre">${schemaText(c.output.schema)}</pre></div>${disc}`);
  }
  const max = d.limits.schemaMaxChars;
  return section('contracts', au.draft.sections.contracts, html`${saveForm(d, 'author-contracts', html`
    <div class="wb-au-grid2">
      <div>${field({ id: 'wb-au-c-in-id', name: 'inputContractId', label: C.inputId, value: v('inputContractId', c.input.contractId ?? ''), invalid: bad('inputContractId'), max: 200, mono: true })}
        ${field({ id: 'wb-au-c-in-schema', name: 'inputSchema', label: C.inputSchema, value: v('inputSchema', schemaText(c.input.schema)), invalid: bad('inputSchema'), area: true, rows: 10, mono: true, max, json: true })}</div>
      <div>${field({ id: 'wb-au-c-out-id', name: 'outputContractId', label: C.outputId, value: v('outputContractId', c.output.contractId ?? ''), invalid: bad('outputContractId'), max: 200, mono: true })}
        ${field({ id: 'wb-au-c-out-schema', name: 'outputSchema', label: C.outputSchema, value: v('outputSchema', schemaText(c.output.schema)), invalid: bad('outputSchema'), area: true, rows: 10, mono: true, max, json: true })}</div>
    </div>
    ${field({ id: 'wb-au-c-variants', name: 'variants', label: C.variants, hint: C.variantsHint, value: v('variants', variants), invalid: bad('variants'), area: true, rows: 3, mono: true })}`)}${disc}`);
}

/** @param {any} d @param {boolean} readOnly */
function mechanicSection(d, readOnly) {
  const M = au.draft.mechanic;
  const m = d.document.mechanic;
  const v = (/** @type {string} */ name, /** @type {string} */ stored) => valueOf(d, 'mechanic', name, stored);
  const bad = (/** @type {string} */ name) => refused(d, 'mechanic', name);
  const refs = m.references.map((/** @type {any} */ r) => `${r.role} ${r.ref}`).join('\n');
  if (readOnly) {
    return section('mechanic', au.draft.sections.mechanic, html`${readList([[M.profile, d.document.profile?.id], [M.language, m.language], [M.provider, m.provider], [M.mediaType, m.source?.mediaType], [M.references, refs]])}${m.source ? html`<pre class="wb-au-pre">${m.source.text}</pre>` : ''}`);
  }
  return section('mechanic', au.draft.sections.mechanic, saveForm(d, 'author-mechanic', html`
    ${field({ id: 'wb-au-m-profile', name: 'profile', label: M.profile, hint: M.profileHint, value: v('profile', d.document.profile?.id ?? ''), invalid: bad('profile'), max: 200, mono: true })}
    <div class="wb-au-grid3">
      ${field({ id: 'wb-au-m-lang', name: 'language', label: M.language, value: v('language', m.language ?? ''), invalid: bad('language'), max: 200, mono: true })}
      ${field({ id: 'wb-au-m-provider', name: 'provider', label: M.provider, value: v('provider', m.provider ?? ''), invalid: bad('provider'), max: 200, mono: true })}
      ${field({ id: 'wb-au-m-media', name: 'mediaType', label: M.mediaType, value: v('mediaType', m.source?.mediaType ?? ''), invalid: bad('mediaType'), max: 120, mono: true })}
    </div>
    ${field({ id: 'wb-au-m-source', name: 'source', label: M.source, hint: M.sourceHint, value: v('source', m.source?.text ?? ''), invalid: bad('source'), area: true, rows: 8, mono: true, max: d.limits.sourceMaxChars })}
    ${field({ id: 'wb-au-m-refs', name: 'references', label: M.references, hint: M.referencesHint, value: v('references', refs), invalid: bad('references'), area: true, rows: 3, mono: true })}`));
}

/** @param {any} d @param {boolean} readOnly */
function proofSection(d, readOnly) {
  const P = au.draft.proof;
  const cases = d.document.proof.cases;
  const states = d.candidate.cases;
  /** @param {any} k @param {number} i */
  const one = (k, i) => {
    const state = states[i];
    const chip = state ? html`<span class="${cx('wb-au-chip', `is-${state.state}`)}">${au.draft.candidate.caseState[state.state]}${state.errors ? html` · ${(state.errors === 1 ? au.draft.candidate.errorsOne : fill(au.draft.candidate.errors, { count: state.errors }))}` : ''}</span>` : '';
    const head = html`<h3 class="wb-au-case-h">${fill(P.case, { number: i + 1 })} <span>${k.name}</span> ${chip}</h3>`;
    if (readOnly) return html`<li class="wb-au-case">${head}<pre class="wb-au-pre">${JSON.stringify(k, null, 2)}</pre></li>`;
    return html`<li class="wb-au-case">${head}${caseForm(d, k, i)}${post({
      cls: 'wb-inline-form',
      action: paths.authorDraft(d.draft.id),
      intent: 'author-case-remove',
      token: d.token,
      fields: { revision: String(d.draft.revision), case: String(i) },
      body: html`<button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('trash', 'wb-i-xs')}${P.remove}</button>`,
    })}</li>`;
  };
  return section('proof', au.draft.sections.proof, html`${cases.length ? html`<ol class="wb-au-cases">${cases.map(one)}</ol>` : html`<p class="wb-muted">${P.empty}</p>`}
    ${readOnly || cases.length >= d.limits.casesMax ? '' : html`<details class="wb-au-details"${d.error?.form === 'case' && d.error.case === undefined ? html` open` : ''}><summary>${icon('plus', 'wb-i-xs')}${P.add}</summary>${caseForm(d, undefined, undefined)}</details>`}`);
}

/** A case's form: replacing case i, or adding one. @param {any} d @param {any} k @param {number | undefined} i */
function caseForm(d, k, i) {
  const P = au.draft.proof;
  const id = `wb-au-case-${i ?? 'new'}`;
  const v = (/** @type {string} */ name, /** @type {string} */ stored) => valueOf(d, 'case', name, stored, i);
  const bad = (/** @type {string} */ name) => refused(d, 'case', name, i);
  return post({
    cls: 'wb-au-form',
    action: paths.authorDraft(d.draft.id),
    intent: 'author-case',
    token: d.token,
    fields: { revision: String(d.draft.revision), ...(i !== undefined ? { case: String(i) } : {}) },
    body: html`${field({ id: `${id}-name`, name: 'name', label: P.name, value: v('name', k?.name ?? ''), invalid: bad('name'), max: 200, required: true })}
      ${field({ id: `${id}-input`, name: 'input', label: P.input, value: v('input', k ? JSON.stringify(k.input, null, 2) : '{}'), invalid: bad('input'), area: true, rows: 5, mono: true, required: true, json: true })}
      <div class="wb-au-grid2">
        ${field({ id: `${id}-path`, name: 'expectPath', label: P.expectPath, hint: P.expectHint, value: v('expectPath', k?.expect?.path ?? ''), invalid: bad('expectPath'), max: 400, mono: true })}
        ${field({ id: `${id}-equals`, name: 'expectEquals', label: P.expectEquals, value: v('expectEquals', k?.expect ? JSON.stringify(k.expect.equals) : ''), invalid: bad('expectEquals'), mono: true, json: true })}
      </div>
      <div class="wb-row"><button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">${icon('check', 'wb-i-xs')}${P.saveCase}</button></div>`,
  });
}

/** @param {any} d */
function candidateSection(d) {
  const C = au.draft.candidate;
  const c = d.candidate;
  const artifacts = Object.entries(c.artifacts);
  return section('candidate', au.draft.sections.candidate, html`
    <h3>${C.artifacts}</h3>
    ${artifacts.length
      ? html`<ul class="wb-au-arts">${artifacts.map(([k, a]) => html`<li><span>${C.artifact[k] ?? k}</span><code title="${/** @type {any} */ (a).digest}">${shortDigest(/** @type {any} */ (a).digest)}</code><small class="wb-muted">${fill(C.domain, { domain: /** @type {any} */ (a).domain })}${/** @type {any} */ (a).bytes !== undefined ? html` · ${fill(C.bytes, { bytes: /** @type {any} */ (a).bytes })}` : ''}</small></li>`)}</ul>`
      : html`<p class="wb-muted">—</p>`}
    <h3>${C.schemas}</h3>
    <ul class="wb-au-arts">${['input', 'output'].map((w) => html`<li><span>${C.schema[w]}</span><span class="${cx('wb-au-chip', `is-${c.schemas[w]}`)}">${C.schemaState[c.schemas[w]]}</span></li>`)}</ul>
    ${c.cases.length ? html`<h3>${C.cases}</h3><ul class="wb-au-arts">${c.cases.map((/** @type {any} */ k) => html`<li><span>${k.name}</span><span class="${cx('wb-au-chip', `is-${k.state}`)}">${C.caseState[k.state]}</span>${k.errors ? html`<small class="wb-muted">${(k.errors === 1 ? C.errorsOne : fill(C.errors, { count: k.errors }))}</small>` : ''}</li>`)}</ul>` : ''}
    <h3>${C.diagnostics}</h3>
    ${diagnosticsList(c.diagnostics)}`);
}

/** @param {any} d @param {boolean} readOnly */
function checksSection(d, readOnly) {
  const K = au.draft.checks;
  const requests = d.requests.map((/** @type {any} */ r) => {
    const concern = K.concern[r.concern];
    const act = readOnly
      ? html`<small class="wb-muted">${K.readOnly}</small>`
      : !d.run.canRun
        ? html`<small class="wb-muted">${K.noRun}</small>`
        : !r.fits
          ? html`<small class="wb-au-err">${icon('alert', 'wb-i-xs')}${fill(K.tooLarge, { max: d.limits.objectiveMaxChars })}</small>`
          : post({
              cls: 'wb-inline-form',
              action: paths.authorDraft(d.draft.id),
              intent: 'author-check',
              token: d.token,
              fields: { revision: String(d.draft.revision), concern: r.concern },
              body: html`<button class="wb-btn wb-btn-sm" type="submit">${icon('check-ask', 'wb-i-xs')}${fill(K.ask, { concern })}</button>`,
            });
    return html`<li class="wb-au-request"><details class="wb-au-details"><summary>${au.draft.sections[r.concern]} · ${K.request} <small class="wb-muted">${fill(K.chars, { count: r.chars })}</small></summary><pre class="wb-au-pre">${r.text}</pre><p class="wb-muted">${K.requestDigest} <code>${r.digest}</code></p></details>${act}</li>`;
  });
  const checks = d.checks.map((/** @type {any} */ k, /** @type {number} */ i) => {
    const e = k.evidence;
    const E = K.evidence;
    const facts = e
      ? html`<dl class="wb-au-dl">
          <dt>${E.run}</dt><dd><code>${e.runId}</code></dd>
          <dt>${E.readAt}</dt><dd>${time(e.readAt)}</dd>
          ${e.target ? html`<dt>${E.target}</dt><dd><code>${e.target}</code></dd>` : ''}
          <dt>${E.output}</dt><dd><code title="${e.outputDigest}">${shortDigest(e.outputDigest)}</code></dd>
          ${e.callDigest ? html`<dt>${E.call}</dt><dd><code title="${e.callDigest}">${shortDigest(e.callDigest)}</code></dd>` : ''}
          ${e.resultDigest ? html`<dt>${E.result}</dt><dd><code title="${e.resultDigest}">${shortDigest(e.resultDigest)}</code></dd>` : ''}
        </dl>${e.resultOmitted ? html`<p class="wb-muted">${E.omitted}</p>` : ''}`
      : '';
    return html`<li class="${cx('wb-au-check', `is-${k.state}`)}">
      <p class="wb-au-check-h"><b>${au.draft.sections[k.concern]}</b><span class="${cx('wb-au-chip', `is-${k.state}`)}">${fill(K.state[k.state], { revision: k.revision })}</span><small class="wb-muted">${fillHtml(K.asked, { at: time(k.requestedAt), revision: k.revision })}</small><a href="${paths.conversation(k.conversationId)}">${K.open}</a></p>
      ${facts}
      ${k.outcome ? outcomeCard(k.outcome, { id: `wb-au-out-${i}` }) : ''}
    </li>`;
  });
  return section('checks', au.draft.sections.checks, html`<p class="wb-muted">${K.lede}</p>
    <ul class="wb-au-requests">${requests}</ul>
    ${checks.length ? html`<ul class="wb-au-checks">${checks}</ul>` : html`<p class="wb-muted">${K.empty}</p>`}`);
}

/** A restore post for a kept revision, at the revision the page shows. @param {any} d @param {number} to */
function restoreForm(d, to) {
  return post({
    cls: 'wb-inline-form',
    action: paths.authorDraft(d.draft.id),
    intent: 'author-restore',
    token: d.token,
    fields: { revision: String(d.draft.revision), to: String(to) },
    body: html`<button class="wb-btn wb-btn-sm" type="submit">${icon('undo', 'wb-i-xs')}${au.draft.revisions.restore}</button>`,
  });
}

/** @param {any} d */
function revisionsSection(d) {
  const R = au.draft.revisions;
  return section('revisions', au.draft.sections.revisions, html`<div class="wb-au-table-wrap"><table class="wb-au-table">
    <thead><tr><th scope="col">${R.columns.revision}</th><th scope="col">${R.columns.at}</th><th scope="col">${R.columns.by}</th><th scope="col">${R.columns.digest}</th><th scope="col">${R.columns.state}</th><th scope="col"><span class="visually-hidden">${R.view}</span></th></tr></thead>
    <tbody>${d.revisions.map((/** @type {any} */ r) => html`<tr${r.current ? html` aria-current="true"` : ''}>
      <th scope="row">${r.revision}${r.current ? html` <span class="wb-au-tag">${R.current}</span>` : ''}</th>
      <td>${time(r.at)}</td>
      <td>${fill(R.by[r.by] ?? r.by, { from: r.from ?? '' })}</td>
      <td><code title="${r.digest}">${shortDigest(r.digest)}</code></td>
      <td>${r.complete ? au.list.complete : '—'}</td>
      <td>${r.current ? '' : html`<span class="wb-row"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.withQuery(paths.authorDraft(d.draft.id), { revision: String(r.revision) })}">${R.view}</a>${restoreForm(d, r.revision)}</span>`}</td>
    </tr>`)}</tbody>
  </table></div>`);
}

/** @param {any} d @param {boolean} readOnly */
function settingsSection(d, readOnly) {
  const T = au.draft.settings;
  const at = paths.authorDraft(d.draft.id);
  if (readOnly) return '';
  const rename = post({
    cls: 'wb-au-form',
    action: at,
    intent: 'author-rename',
    token: d.token,
    body: html`${field({ id: 'wb-au-rename', name: 'title', label: T.title, value: valueOf(d, 'rename', 'title', d.draft.title), invalid: refused(d, 'rename', 'title'), max: d.limits.titleMaxChars, required: true })}<div class="wb-row"><button class="wb-btn wb-btn-sm" type="submit">${icon('pencil', 'wb-i-xs')}${T.rename}</button></div>`,
  });
  const copy = post({
    cls: 'wb-au-form',
    action: at,
    intent: 'author-copy',
    token: d.token,
    fields: { revision: String(d.draft.revision) },
    body: html`<p class="wb-muted">${T.copyHint}</p>
      ${field({ id: 'wb-au-copy-cap', name: 'capabilityId', label: T.copyCapability, value: valueOf(d, 'copy', 'capabilityId', ''), invalid: refused(d, 'copy', 'capabilityId'), max: 200, mono: true, required: true })}
      ${field({ id: 'wb-au-copy-title', name: 'title', label: T.copyTitle, value: valueOf(d, 'copy', 'title', ''), invalid: refused(d, 'copy', 'title'), max: d.limits.titleMaxChars, required: true })}
      <div class="wb-row"><button class="wb-btn wb-btn-sm" type="submit">${icon('copy', 'wb-i-xs')}${T.copy}</button></div>`,
  });
  const remove = d.confirmDelete
    ? html`<div class="wb-note wb-note-danger" role="alertdialog" aria-labelledby="wb-au-del-h">${icon('trash', 'wb-i-sm')}<div class="wb-note-body"><p id="wb-au-del-h"><b>${T.deleteConfirm}</b></p><div class="wb-row">${post({
        cls: 'wb-inline-form',
        action: at,
        intent: 'author-delete',
        token: d.token,
        fields: { confirm: 'delete' },
        body: html`<button class="wb-btn wb-btn-danger wb-btn-sm" type="submit">${icon('trash', 'wb-i-xs')}${T.deleteYes}</button>`,
      })}<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${at}">${T.deleteNo}</a></div></div></div>`
    : html`<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.withQuery(at, { confirm: 'delete' })}#wb-au-settings">${icon('trash', 'wb-i-xs')}${T.delete}</a>`;
  return section('settings', au.draft.sections.settings, html`<div class="wb-au-grid2"><div>${rename}</div><div><h3>${T.copyHeading}</h3>${copy}</div></div>${remove}`);
}

