// Build step 5: the views by reference. The composer draws its operations and the run it was derived from; the review
// draws the operations, the promotion form (the new id and its purpose), the DSL text the proposed request carries and
// the change's disposition; the list loses the import form; the run page's derive sheet names what will be bound.
// scenario.js and pending.js go with the copying path they drew.
//   node flight-work/frontier-composition-correction-20261116/work/build/13-views.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };
const cut = (s, a, b) => { const i = s.indexOf(a); const j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error(`cut not found: ${a.slice(0, 80)}`); return s.slice(0, i) + s.slice(j); };

// ------------------------------------------------------------------ the composer page
edit('src/views/pages/workbench-compose.js', (s) => {
  s = once(s, ` * A derived composition (docs/compose-orchestration-plan.md 7.4) draws its scenario above the canvas (its operations in
 * order, each call claimed; ./compose/scenario.js), lists it at the top of the outline, and inspects an operation in the
 * inspector (?inspect=operation&op=), the OV3 panel beside it as always.`, ` * Above the canvas, the operations a promotion would declare (./compose/operations.js): the cards in the order they were
 * placed, each bound as a provider, by reference (docs/composition-by-reference.md); the status strip names the run a
 * derived composition came from.`);
  s = once(s, `import { operationInspector, runCapturePanel, scenarioPanel } from '../workbench/compose/scenario.js';
import { readBand, readStep } from '../workbench/compose/pending.js';
`, `import { operationsPanel } from '../workbench/compose/operations.js';
`);
  s = cut(s, `/**
 * The composition's import (./compose-promotion.js), above the canvas:`, `/** @param {import('../layout.js').PageContext} ctx */`);
  s = once(s, `  // While a declaration read is pending, the empty canvas says what comes next in place of its two ways to begin.
  const step = readStep(d);
`, '');
  s = once(s, `          \${deleteConfirm(d)}\${sessionNote(d.run)}\${importBand(d)}
          \${runCapturePanel(d)}
          <div class="wb-cc-canvas">\${scenarioPanel(d)}\${d.runCapture && !d.canvas.cards.length && !d.proposal?.shown ? '' : canvasSvg(d.canvas, { proposal: d.proposal, ...(step ? { begin: { text: step.text, actions: step.actions } } : {}) })}</div>
          \${d.runCapture && !d.canvas.cards.length ? '' : outlineForm(d)}`, `          \${deleteConfirm(d)}\${sessionNote(d.run)}\${operationsPanel(d)}
          <div class="wb-cc-canvas">\${canvasSvg(d.canvas, { proposal: d.proposal })}</div>
          \${outlineForm(d)}`);
  s = once(s, `(d.selection.inspect === 'proposal' ? proposalInspector : d.selection.inspect === 'operation' ? operationInspector : inspectorPanel)`, `(d.selection.inspect === 'proposal' ? proposalInspector : inspectorPanel)`);
  return s;
});

// ------------------------------------------------------------------ the canvas: the status strip's derived chip
edit('src/views/workbench/compose/canvas.js', (s) => {
  s = once(s, `import { scenarioChips } from './scenario.js';`, `import { derivedChip } from './operations.js';`);
  s = once(s, ` *   what the empty canvas says and offers in place of its two ways to begin (a pending declaration read's step, which
 *   the page draws: ./pending.js).`, ` *   what the empty canvas says and offers in place of its two ways to begin.`);
  s = once(s, `  // A declaration read pending (an import's or a derivation's: ./pending.js): its step in place of the two ways.
`, '');
  s = once(s, ` * (U31). opts.readonly: no Check now (the simulate pages). A derived composition says the run it was derived from (a link
 * back to that run's Orchestration tab) and its claims, in the draft's place.`, ` * (U31). opts.readonly: no Check now (the simulate pages). A derived composition says the run it was derived from (a link
 * back to that run's Orchestration tab), in the draft's place.`);
  s = once(s, `  // A composition derived from a run (docs/compose-orchestration-plan.md 7.4): the run it came from, a link back to its
  // Orchestration tab, and its claims counted, in the draft's place.
  const capture = d.composition?.runCapture;
  const derived = capture
    ? html\`<a class="wb-cc-sx" href="\${paths.withQuery(paths.networkRun(capture.runId), { tab: 'orchestration' })}" title="\${capture.runId}">\${icon('route', 'wb-i-xs')}<span>\${cc.runCapture.title} · \${fill(cc.runCapture.counts, capture)}</span></a>\`
    : scenarioChips(d);`, `  // A composition derived from a run: the run it names, a link back to its Orchestration tab, in the draft's place.
  const derived = derivedChip(d);`);
  return s;
});

// ------------------------------------------------------------------ the OV3 panel: what an ask carries
edit('src/views/workbench/compose/ov3.js', (s) => {
  s = once(s, ` * this panel keeps it (./pending.js).`, ` * this panel keeps it.`);
  s = once(s, `  const capture = d.composition.runCapture;
  const authored = \`\${counted(cand.cards, S.cardsOne, S.cards)} · \${counted(cand.bindings, S.bindingsOne, S.bindings)}\`;
  const contains = capture ? \`\${fill(cc.runCapture.counts, capture)}\${cand.cards || cand.bindings ? \` · \${authored}\` : ''}\` : authored;`, `  const contains = \`\${counted(cand.cards, S.cardsOne, S.cards)} · \${counted(cand.bindings, S.bindingsOne, S.bindings)}\`;`);
  s = once(s, `text: capture ? cc.runCapture.objectiveBound : cc.ask.notSentText,`, `text: cc.ask.notSentText,`);
  return s;
});

// ------------------------------------------------------------------ the outline and the inspector: every card can be removed
edit('src/views/workbench/compose/outline.js', (s) => {
  s = once(s, ` * A derived composition's operations (docs/compose-orchestration-plan.md 7.4) are listed above its cards, each a link to
 * inspect it (./scenario.js scenarioOutline); a card a claim names offers no Remove (its segment goes as one). While an
 * import's or a derivation's declaration read is pending and no card is placed, the outline says what comes next
 * (./pending.js readStep), as the empty canvas does.
 *
`, '');
  s = once(s, `import { claimedBy, scenarioOutline } from './scenario.js';
import { readStep } from './pending.js';
`, '');
  s = once(s, `    \${claimedBy(d, c.id).length
      ? '' /* a card a claim names stays while its segment does (card-called): the inspector says why */
      : html\`<div class="wb-msep" role="separator"></div>\${composeForm(d, 'compose-remove', { card: c.id }, html\`<button class="wb-mi wb-mi-danger" type="submit">\${icon('trash', 'wb-i-sm')}<span class="wb-mi-text">\${O.remove}</span></button>\`, { cls: 'wb-mform' })}\`}\`;`, `    <div class="wb-msep" role="separator"></div>\${composeForm(d, 'compose-remove', { card: c.id }, html\`<button class="wb-mi wb-mi-danger" type="submit">\${icon('trash', 'wb-i-sm')}<span class="wb-mi-text">\${O.remove}</span></button>\`, { cls: 'wb-mform' })}\`;`);
  s = once(s, `  // No cards while a declaration read is pending (./pending.js): what comes next, as the empty canvas says it (the band
  // above offers its action), in place of the call to place one.
  const cards = o.state === 'ok' ? html\`<ol class="wb-ol-cards">\${o.cards.map((/** @type {any} */ c) => cardItem(d, o, c, v))}</ol>\` : html\`<p class="wb-ol-empty">\${icon('canvas', 'wb-i-sm')}\${readStep(d)?.text ?? O.empty}</p>\`;`, `  const cards = o.state === 'ok' ? html\`<ol class="wb-ol-cards">\${o.cards.map((/** @type {any} */ c) => cardItem(d, o, c, v))}</ol>\` : html\`<p class="wb-ol-empty">\${icon('canvas', 'wb-i-sm')}\${O.empty}</p>\`;`);
  s = once(s, `      \${scenarioOutline(d)}
`, '');
  return s;
});
edit('src/views/workbench/compose/inspector.js', (s) => {
  s = once(s, ` *                Remove, or, for a card a claim of the scenario names, why it stays and the calls that claim it`, ` *                Remove`);
  s = once(s, `  // A card a claim of the scenario names stays while its segment does (card-called; docs/compose-orchestration-plan.md 4):
  // in Remove's place, why, and the calls that claim it.
  const claims = (d.scenario?.operations ?? []).filter((/** @type {any} */ o) => o.claim?.card === c.id);
  const foot = claims.length
    ? html\`<div class="wb-ci-foot wb-sc-kept"><p>\${icon('lock', 'wb-i-xs')} \${notices['card-called']}</p><p>\${claims.map((/** @type {any} */ o, /** @type {number} */ n) => html\`\${n ? ', ' : ''}<a href="\${here(d, { inspect: 'operation', op: o.id })}"><code>\${o.local}</code></a>\`)}</p></div>\`
    : html\`<div class="wb-ci-foot">`, `  const foot = html\`<div class="wb-ci-foot">`);
  return s;
});

// ------------------------------------------------------------------ the review: promotion by reference
edit('src/views/workbench/compose/simulate.js', (s) => {
  s = once(s, `import { runCapturePanel, scenarioReview } from './scenario.js';`, `import { operationsList } from './operations.js';`);
  s = once(s, `  const authored = \`\${counted(cand.cards, N.capabilitiesOne, N.capabilities)} · \${counted(cand.bindings, N.bindingsOne, N.bindings)}\`;
  const capture = d.composition.runCapture;
  const contains = capture ? \`\${fill(cc.runCapture.counts, capture)}\${cand.cards || cand.bindings ? \` · \${authored}\` : ''}\` : authored;`, `  const contains = \`\${counted(cand.cards, N.capabilitiesOne, N.capabilities)} · \${counted(cand.bindings, N.bindingsOne, N.bindings)}\`;`);
  s = once(s, `  if (d.review.admission.state === 'no-source') items.push(html\`<li><span class="wb-fact wb-pm-nd">\${icon('gap', 'wb-i-xs')}\${cc.promotion.sourceTitle}</span><div><p>\${cc.promotion.noSource}</p></div></li>\`);`, `  if (d.review.admission.state === 'empty') items.push(html\`<li><span class="wb-fact wb-pm-nd">\${icon('gap', 'wb-i-xs')}\${cc.promotion.operationsTitle}</span><div><p>\${cc.promotion.empty}</p></div></li>\`);`);
  s = cut(s, `/** The imported declaration under review: identity, revision, digest and its operations in order. @param {any} d */`, `/** The latest promotion: its target and turn,`);
  const p0 = s.indexOf(`/** The latest promotion: its target and turn,`);
  const p1 = s.indexOf(`/**
 * Review before admission (screens 27 to 29), in the canvas's place:`);
  if (p0 < 0 || p1 < 0) throw new Error('admission block');
  s = `${s.slice(0, p0)}/**
 * The latest promotion: its target and turn, the DSL text its request carries exactly (the operations by reference),
 * and once its run finished, the change's disposition as answered or the run's failure.
 * @param {any} a compose/promotion-defs admission
 */
function promotionState(a) {
  const P = cc.promotion;
  const p = a.promotion;
  if (!p) return '';
  const result = a.disposition
    ? html\`<div class="wb-pm-card"><h4 class="wb-pm-h3">\${P.resultTitle}</h4><dl class="wb-pm-kv wb-pm-kv-sm">
      <div><dt>\${P.target}</dt><dd><code>\${p.target.capabilityId}</code></dd></div>
      <div><dt>\${P.disposition}</dt><dd><b>\${a.disposition}</b></dd></div>
      \${a.runId ? html\`<div><dt>\${P.runLink}</dt><dd><a href="\${paths.networkRun(a.runId)}"><code>\${a.runId}</code></a></dd></div>\` : ''}
    </dl></div>\`
    : a.failure
      ? absence({ icon: 'gap', title: P.failureTitle, text: [a.failure.code, a.failure.message].filter(Boolean).join(': ') || P.failed, tone: 'warn' })
      : '';
  const source = a.source
    ? html\`<details class="wb-pm-bd" open><summary>\${P.sourceTitle} <span>\${fill(P.sourceChars, { chars: a.source.length })}</span></summary><pre class="wb-pm-dsl"><code>\${a.source}</code></pre></details>\`
    : '';
  return html\`<div class="wb-pm-card"><h4 class="wb-pm-h3">\${P.proposedTitle}</h4>
    <p>\${fill(P.proposedText, { target: p.target.capabilityId, revision: p.revision })}</p>
    <p class="wb-muted">\${fill(P.phase, { phase: a.phase ?? 'gone' })}</p>
    \${a.stale ? absence({ icon: 'stale', title: P.proposedTitle, text: P.staleText, tone: 'warn' }) : ''}
    <a class="wb-btn wb-btn-ghost wb-btn-sm" href="\${paths.conversation(p.conversationId)}">\${icon('chat', 'wb-i-sm')}\${P.proposedApprove}</a>
    \${source}
    \${result}
  </div>\`;
}

/**
 * Proposing for admission (28) and the change followed (29): the composition promoted into a new declared capability
 * whose operations bind its cards as providers, in order (the capability policy/workbench compose.promotion declares
 * makes the change). Proposing prepares the exact request in the person's conversation; only its approval there admits
 * it (CC10, CD10).
 * @param {any} d
 */
function admission(d) {
  const A = C.review.act;
  const P = cc.promotion;
  const cand = d.composition.candidate;
  const a = d.review.admission;
  const form = a.state === 'empty'
    ? absence({ icon: 'gap', title: P.operationsTitle, text: P.empty })
    : html\`<p>\${P.promoteLede}</p>
    <p class="wb-muted">\${fill(P.promoteCapability, { capability: a.capability })}</p>
    <p class="wb-pm-sub">\${P.operationsTitle}</p>\${operationsList(a.operations ?? [])}
    \${post({ cls: 'wb-stack', action: paths.composition(d.composition.id), intent: 'compose-promote', token: d.token, fields: { at: String(cand.revision), digest: cand.digest }, body: html\`<label class="wb-field"><span>\${P.targetLabel}</span><input name="target" required maxlength="200" pattern="[a-z0-9][a-z0-9.\\\\-]{0,199}" autocomplete="off" spellcheck="false"></label><label class="wb-field"><span>\${P.purposeLabel}</span><textarea name="purpose" required maxlength="400" rows="3"></textarea></label><button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">\${icon('admission', 'wb-i-sm')}\${P.promoteAction}</button>\` })}\`;
  return html\`<section class="wb-pm-act">
    <div class="wb-pm-act-h"><span class="wb-pm-act-ico" aria-hidden="true">\${icon('admission', 'wb-i-sm')}</span><div><h3 id="pm-act-h">\${P.promoteTitle}</h3><span>\${A.sub}</span></div></div>
    <dl class="wb-pm-kv wb-pm-kv-sm">
      <div><dt>\${A.candidate}</dt><dd>r\${String(cand.revision)} \${digestCode(cand.digest, C.review.candidate.digest)}</dd></div>
    </dl>
    \${form}
    \${promotionState(a)}
  </section>\`;
}

${s.slice(p1)}`;
  s = once(s, `          \${candidateCard(d)}
          \${sourceSection(d)}
          \${runCapturePanel(d, true)}
          \${scenarioReview(d)}
          \${blocks(d)}`, `          \${candidateCard(d)}
          \${blocks(d)}`);
  return s;
});

// ------------------------------------------------------------------ the compositions list: no import form
edit('src/views/pages/workbench-compose-list.js', (s) => {
  s = cut(s, `  // Import a declared capability (./compose-promotion.js): a new composition whose candidate carries the capability's`, `  const yours =`);
  s = once(s, `      \${list.state === 'needs-identity' ? '' : importForm}
`, '');
  s = once(s, `  const captured = c.runCapture;
  const contains = captured ? html\`<span>\${icon('route', 'wb-i-xs')}\${fill(cc.runCapture.counts, captured)}</span>\${c.cards || c.bindings ? html\`<span>\${icon('card', 'wb-i-xs')}\${size}</span>\` : ''}\` : html\`<span>\${icon('card', 'wb-i-xs')}\${size}</span>\`;
  const basis = captured
    ? html\`<span>\${icon('derive', 'wb-i-xs')}\${cc.runCapture.title}</span>\`
    : c.basis`, `  const contains = html\`<span>\${icon('card', 'wb-i-xs')}\${size}</span>\`;
  const basis = c.basis`);
  return s;
});

// ------------------------------------------------------------------ the run page's derive sheet
edit('src/views/workbench/orchestration.js', (s) => {
  s = once(s, ` *                            itself when no kind maps it: shared with the composer's scenario (./compose/scenario.js)`, ` *                            itself when no kind maps it`);
  s = once(s, `  return paths.withQuery(o.capturePath ?? paths.networkRun(o.runId), {
    tab: o.capturePath ? undefined : 'orchestration',`, `  return paths.withQuery(paths.networkRun(o.runId), {
    tab: 'orchestration',`);
  s = once(s, `  if (c.graph && !o.capturePath) acts.push(act(hrefOf(o, { derive: c.key === 'root' ? 'root' : Number(c.key) }), 'derive', D.submit, \`\${D.submit}: \${c.capabilityId}\`));`, `  // Any card can be derived from, by reference: the root's derives from the whole run (what produced its outcome).
  acts.push(c.key === 'root' ? act(hrefOf(o, { derive: 'root' }), 'derive', D.submit, D.action) : act(hrefOf(o, { derive: Number(c.key) }), 'derive', D.submit, \`\${D.submit}: \${c.capabilityId}\`));`);
  const a = s.indexOf(`/* ============================================================== the derive sheet */`);
  const b = s.indexOf(`/**`, s.indexOf('function sheet(o, d)'));
  if (a < 0 || b < 0) throw new Error('sheet');
  const end = s.indexOf('\n}\n', s.indexOf('function sheet(o, d)'));
  s = `${s.slice(0, a)}/* ============================================================== the derive sheet */
/**
 * The derive sheet (?derive=root or a call's cursor): what the composition will bind as the provider of its first
 * operation (for the whole run, what produced the run's outcome) and the operation that called it, a title, and the post
 * (workbench/input/compose-derive). Nothing of the run or of the capability is copied; deriving runs nothing and needs no
 * approval. Cancel is a link back.
 * @param {any} o @param {any} d
 */
function sheet(o, d) {
  const s = o.derive;
  const root = s.call === 'root';
  const close = hrefOf(o, {});
  const named = s.local ?? s.operationId;
  const from = html\`<div class="wb-oc-from"><p class="wb-oc-sheet-k">\${D.from}</p>
      <div class="wb-oc-choice">\${icon('card', 'wb-i-sm')}<div><b>\${root ? D.fromRoot : fill(D.fromCall, { operation: named ?? String(s.call) })}</b><code>\${s.capabilityId}</code><small>\${D.fromNote}</small></div></div>
      <p class="wb-oc-hint">\${icon('info', 'wb-i-xs')}<span>\${D.another}</span></p></div>\`;
  const head = html\`<div class="wb-oc-sheet-h">\${icon('derive', 'wb-i-sm')}<h3 id="wb-oc-sheet-t">\${D.title}</h3><a class="wb-icon-btn wb-sm" href="\${close}" aria-label="\${D.cancel}" title="\${D.cancel}">\${icon('x', 'wb-i-sm')}</a></div>\`;
  const body = html\`\${head}<div class="wb-oc-sheet-b">\${from}
      <label class="wb-field wb-oc-title"><span>\${D.titleLabel}</span><input name="title" value="\${s.capabilityId}" required maxlength="200" autocomplete="off" spellcheck="false" autofocus></label>
      <p class="wb-oc-hint">\${icon('shield', 'wb-i-xs')}<span>\${D.note}</span></p>
    </div>
    <div class="wb-oc-sheet-f"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="\${close}">\${D.cancel}</a><button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">\${icon('derive', 'wb-i-sm')}\${D.submit}</button></div>\`;
${s.slice(s.indexOf('\n', s.indexOf('// The sheet is the dialog') > 0 ? s.indexOf('<div class="wb-oc-sheet-f">', s.indexOf('function sheet(o, d)')) : -1) + 1, end)}
}
${s.slice(end + 3)}`;
  s = once(s, `  const work = !o.capturePath && o.work !== undefined ?`, `  const work = o.work !== undefined ?`);
  s = cut(s, `/** The same hierarchy from a saved candidate, with local navigation and no derive action.`, `\u0000`.length ? '' : '');
  return s;
});
