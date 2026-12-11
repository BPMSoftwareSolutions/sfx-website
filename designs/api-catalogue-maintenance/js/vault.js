// @ts-check
/**
 * Security, a place of its own (data/security.json): the vault, where a person keeps the secrets the platform uses, and the classes of the
 * data a capability takes. A secret's value is typed once into a masked field and sealed: from then on it is nowhere here, not in the state,
 * the SEJ, a spec, a fixture, a strip, a run, the telemetry or anything an agent or a model reads; only its reference, the digest of its
 * sealed entry, its version, its ETag and its dates. A person grants it by reference to the providers and capabilities that may use it,
 * rotates it (the same reference, a new value), revokes it (what names it raises findings) and reads who used it and when; the host puts the
 * value in place at the exchange that needs it. The repair agent may propose which reference a step uses, shown as SEJ, but entering,
 * rotating or revoking a value is a person's turn, and a read of a value is refused by the vault. A field's class (x-classification in its
 * schema: public, internal, pii, phi) is declared in the spec, the SEJ and the contract, and the repair agent redacts a classified read a
 * model step makes, for a person to approve. Every word is surface.json `security`; the design stores nothing and calls nothing.
 *
 *   drawVault, vaultLensOf, vaultStep, secretsOf, vaultFindingsOf, piiWorldOf, modelSeesOf
 */
import { esc, cut } from '../../circuit-maintenance/js/draw.js';
import { btn, icon } from '../../circuit-maintenance/js/lens.js';
import { fill } from './sql.js';
import { applySejEdits, circuitDocOfSej } from '../../circuit-maintenance/js/from-sej.js';
import { featureFindingsOf, specOfPart, telemetryOf } from '../../circuit-maintenance/js/feature.js';
import { repairOf, proveRepair } from '../../circuit-maintenance/js/repair.js';
import { codeOf } from '../../coding-agent/js/syntax.js';
import { declare } from '../../circuit-maintenance/js/sej.js';
import { tile } from './lens.js';
import { headOf } from './areas.js';
import { rowTile } from './art.js';
import { clockOf, runIdOf } from './engineering.js';
import { sha256 } from './sha256.js';
import { declOf, runOf } from './declare.js';
import { findingsHtmlOf, fixtureView, revealHtmlOf, specHtmlOf, specLinkOf } from './declare-draw.js';

/** What this session did in the vault, never a value. @param {any} S */
const V = (S) => ({ secrets: {}, turn: 0, edits: [], refused: false, classified: false, drafted: false, approved: false, ...S.V });

/**
 * redact, the operator a classified free text is sent to a model through: each class it names (an email address, a phone number, a person's
 * name) masked where it stands, so the rest of the text still reads. Declared here with circuit maintenance's evaluator, as the coding agent
 * declares its own; the kernels meet it as the need security.json `classified.needs` records. A value that isn't text is refused.
 */
const MASKS = /** @type {Record<string, (t: string) => string>} */ ({
  email: (t) => t.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]'),
  phone: (t) => t.replace(/\+?\d[\d ().-]{6,}\d/g, '[phone]'),
  name: (t) => t.replace(/\b(I'm|I’m|I am|my name is|This is|Thanks,|Regards,)\s+[A-Z][a-z]+(\s[A-Z][a-z]+)?/g, '$1 [name]'),
});
declare({ redact: (/** @type {any} */ x, /** @type {any} */ ev) => { const v = ev(x.value); if (typeof v !== 'string') { const e = /** @type {any} */ (new Error('OPERAND_NOT_TEXT')); e.code = 'OPERAND_NOT_TEXT'; throw e; } return (x.classes ?? []).reduce((t, c) => (MASKS[c] ? MASKS[c](t) : t), v); } });
/** Whether an area is the vault. @param {any} D @param {string | null} id */
export const isVault = (D, id) => !!id && D.kinds.areas[id]?.kind === 'vault';
/** @param {string | null | undefined} t */
const when = (t) => (t ? String(t).replace('T', ' ').slice(0, 16) : '—');

/** Every secret the vault holds: by its reference, with the digest of its sealed entry, its ETag and its scope; never its value. @param {any} S @param {any} D */
export function secretsOf(S, D) {
  const kept = D.security.secrets, now = V(S).secrets, named = Object.fromEntries(D.engineering.credentials.map((/** @type {any} */ c) => [c.reference, c.named]));
  return [...new Set([...Object.keys(kept), ...Object.keys(now)])].map((ref) => {
    const k = { ...kept[ref], ...now[ref] };
    return { ...k, reference: ref, named: named[ref] ?? [], etag: `W/"${k.version}"`, sealed: `sha256:${sha256(`${ref}#${k.version}#${k.rotated ?? k.stored}`)}`, state: k.revoked ? 'revoked' : 'sealed' };
  });
}
/** @param {any} S @param {any} D @param {string} ref */
const secretOf = (S, D, ref) => secretsOf(S, D).find((x) => x.reference === ref) ?? null;

/** The agent's binding, when proposed: the step's credential is the reference, never the caller's choice. @param {any} D */
export const bindEditOf = (D) => { const A = D.security.agent; return { source: A.capability, change: `/steps/${A.step}/expression/fields/${A.field}`, to: { op: 'literal', value: A.reference } }; };
/** A capability's source as it stands: the agent's binding applied once the person let it land. @param {any} S @param {any} D @param {string} id */
const usedSourceOf = (S, D, id) => { const src = declOf(D, id)?.source, mine = V(S).edits.filter((/** @type {any} */ e) => e.source === id); return src && mine.length ? applySejEdits({ [id]: src }, mine)[id] : src; };

/** The references a capability names (in its SEJ and its fixtures), and whether its caller picks one. @param {any} src @param {any} D */
function namesOf(src, D) {
  const re = new RegExp(D.security.reference.pattern), out = new Set();
  /** @param {any} x */
  const walk = (x) => { if (typeof x === 'string' && x.startsWith('vault:') && re.test(x)) out.add(x); else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
  const picked = (src.given ?? []).filter((/** @type {any} */ g) => String(g.schema?.pattern ?? '').startsWith('^vault:')).map((/** @type {any} */ g) => g.name);
  const read = picked.filter((n) => JSON.stringify(src.steps).includes(`{"op":"path","path":"${n}"}`));
  // What runs names it: a step's own literal, or, for a reference its caller picks, each fixture's choice.
  walk(src.steps); for (const e of src.examples ?? []) for (const n of read) walk(e.given?.[n]);
  return { refs: [...out], read };
}

/**
 * Where a credential stands wrong: a capability names a reference the vault doesn't hold, one that is revoked, or one it isn't granted;
 * a step sends a reference its caller picks; a record names a revoked one. @param {any} S @param {any} D @returns {{ rule: string, cap: string, ref: string }[]}
 */
export function vaultFindingsOf(S, D) {
  const held = new Map(secretsOf(S, D).map((x) => [x.reference, x])), out = [];
  for (const d of Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.declarations ?? [])) {
    const src = usedSourceOf(S, D, d.id), n = namesOf(src, D);
    for (const ref of n.refs) { const x = held.get(ref); out.push(...(!x ? [{ rule: 'not-held', cap: d.id, ref }] : x.state === 'revoked' ? [{ rule: 'revoked', cap: d.id, ref }] : !x.scope.includes(d.id) ? [{ rule: 'out-of-scope', cap: d.id, ref }] : [])); }
    for (const f of n.read) out.push({ rule: 'from-input', cap: d.id, ref: f });
  }
  return out;
}
/**
 * The repair of each capability a revoked secret, or its caller's pick, leaves without a credential: the step that sends one bound to the
 * replacement a person sealed and granted it, as an SEJ change, with its proof (its findings gone, none raised, every fixture ending where
 * it did). The agent drafts them; the person approves them as one pattern. @param {any} S @param {any} D
 */
export function rebindsOf(S, D) {
  const fs = vaultFindingsOf(S, D), out = [], held = secretsOf(S, D);
  for (const cap of [...new Set(fs.filter((f) => f.rule === 'revoked').map((f) => f.cap))]) {
    const src = usedSourceOf(S, D, cap), by = held.filter((x) => x.state === 'sealed' && x.scope.includes(cap) && !fs.some((f) => f.ref === x.reference)).at(-1);
    if (!by) continue;
    const n = namesOf(src, D), edits = [];
    for (const st of src.steps ?? []) for (const [k, v] of Object.entries(st.expression?.fields ?? {})) if ((/** @type {any} */ (v).op === 'path' && n.read.includes(/** @type {any} */ (v).path)) || (/** @type {any} */ (v).op === 'literal' && n.refs.includes(/** @type {any} */ (v).value))) edits.push({ source: cap, change: `/steps/${st.name}/expression/fields/${k}`, to: { op: 'literal', value: by.reference } });
    const after = { ...S, V: { ...V(S), edits: [...V(S).edits, ...edits] } }, next = usedSourceOf(after, D, cap);
    const ends = (/** @type {any} */ x) => (x.examples ?? []).map((/** @type {any} */ e) => runOf(D, x, e).outcome).join();
    out.push({ cap, ref: by.reference, edits, before: src, after: next, holds: !vaultFindingsOf(after, D).some((f) => f.cap === cap) && ends(src) === ends(next) });
  }
  return out;
}

/** Findings drawn, each a link to what it is on. @param {any} D @param {any[]} fs */
const findingsList = (D, fs) => (fs.length ? `<ul class="cn-proves" data-t="vault-findings">${fs.map((f) => `<li class="no" data-rule="${esc(f.rule)}">${icon('alert', 'tone-warn')}<span>${esc(fill(D.surface.security.rules[f.rule], f))}</span></li>`).join('')}</ul>` : '');

/** The world of the classified capability: its source, classified once a person declares the classes, redacted once the redaction is approved. @param {any} S @param {any} D */
export function piiWorldOf(S, D) {
  const C = D.security.classified, src = D.security.classifiedSource, w0 = { [src.id]: src };
  const classify = Object.entries(C.classes).map(([f, cls]) => ({ source: src.id, change: `/given/${f}/schema`, to: { ...src.given.find((/** @type {any} */ g) => g.name === f).schema, 'x-classification': cls, ...(C.redact[f] ?? {}) } }));
  const w1 = V(S).classified ? applySejEdits(w0, classify) : w0;
  // The agent's draft: each classified read a model step makes, redacted as its schema says (masked or digested), one finding after another.
  const open = (/** @type {any} */ w) => featureFindingsOf(w[src.id].feature, w[src.id]).find((x) => x.rule === 'classified-to-model');
  const f = open(w1), edits = [];
  for (let w = w1, g = f, k = 0; g && k < src.given.length; g = open(w), k += 1) { const r = repairOf(g, w[src.id], { recipes: D.engine.repairs.recipes, world: w }); if (!r.edits.length) break; edits.push(...r.edits); w = applySejEdits(w, r.edits); }
  const repair = f ? { edits } : null;
  const w2 = V(S).approved && repair ? applySejEdits(w1, repair.edits) : w1;
  return { id: src.id, classify, repair, finding: f ?? null, before: w1, world: w2, src: w2[src.id] };
}

/** What a model is handed for a capability, with each secret by its reference and each classified input as its digest. @param {any} S @param {any} D */
export function modelSeesOf(S, D) {
  const A = D.security.agent, src = usedSourceOf(S, D, A.capability), part = specOfPart(src.feature, `operation:${A.step}`);
  const run = runOf(D, src, src.examples[0]), call = run.steps.find((/** @type {any} */ x) => x.name === A.step)?.calls?.[0];
  return { prompt: A.prompt, context: { finding: vaultFindingsOf(S, D).filter((x) => x.cap === A.capability), spec: part?.lines ?? [], sej: src.steps.find((/** @type {any} */ x) => x.name === A.step)?.expression ?? null, run: { fixture: run.label, request: call?.request ?? null, outcome: run.outcome }, telemetry: telemetryOf(src.feature, src).signals.map((x) => x.name) } };
}

// ------------------------------------------------------------------ the canvas

/** The vault as a canvas: each secret a chip, the classified data beneath, the findings on top. @param {any} S @param {any} D */
export function drawVault(S, D) {
  const W = D.surface.security, fs = vaultFindingsOf(S, D);
  const chip = (/** @type {string} */ t, /** @type {string} */ g, /** @type {string} */ name, /** @type {string} */ sub, /** @type {string} */ cls) => btn(t, { sel: t }, `${icon(g)}<b class="mono">${esc(name)}</b><small>${esc(sub)}</small>`, `chip vt-chip ${cls}${S.sel === t ? ' on' : ''}`);
  const secrets = secretsOf(S, D).map((x) => chip(`cred:${x.reference}`, x.state === 'revoked' ? 'archive' : fs.some((f) => f.ref === x.reference) ? 'alert' : 'lock', x.reference, fill(W.chip, { version: x.version, n: x.scope.length, state: W.state[x.state] }), x.state));
  const cls = chip(`cls:${D.security.classifiedSource.id}`, 'shield', D.security.classifiedSource.id, fill(W.classChip, { n: Object.keys(D.security.classified.classes).length }), '');
  return `<div class="vt-canvas" data-t="vault"><h3>${icon('lock')}${esc(W.title)}</h3><p class="ed-note">${esc(W.sub)}</p>${findingsList(D, fs)}<div class="vt-row"><span class="vt-l">${icon('key')}${esc(W.secrets)}</span><div class="vt-chips">${secrets.join('')}</div></div><div class="vt-row"><span class="vt-l">${icon('shield')}${esc(W.classes)}</span><div class="vt-chips">${cls}</div></div></div>`;
}

// ------------------------------------------------------------------ the lens

/** An action of the vault. @param {any} D @param {string} id @param {any} c @param {{ primary?: boolean, off?: boolean }} [o] */
const act = (D, id, c, o = {}) => { const A = D.surface.security.actions[id]; return btn(`act:${id}`, c, `${icon(A.glyph)}<span>${esc(A.word)}</span>`, `act${o.primary ? ' primary' : ''}`, !!o.off); };
/** A masked field a value is typed into once: never shown, never kept after it is sealed. @param {any} S @param {any} W */
const masked = (S, W) => `<label class="fld"><span>${esc(W.value)}</span><input type="password" data-t="input:secret" data-form="secret" value="${esc(S.form?.secret ?? '')}" class="mono" placeholder="${esc(W.valueHint)}" autocomplete="new-password" spellcheck="false"></label>`;

/** The vault's lens: a secret, a capability using one, the classified data, or the vault itself; with the agent's dock when it works here. @param {any} S @param {any} D */
export function vaultLensOf(S, D) {
  const W = D.surface.security, sel = String(S.sel ?? ''), [kind, ...rest] = sel.split(':'), key = rest.join(':'), tiles = [], acts = [];
  let head = '', extra = '';
  const ed = S.editor?.vault ? vaultEditorOf(S, D) : '';
  if (kind === 'cred') {
    const x = secretOf(S, D, key);
    head = headOf({ glyph: x.state === 'revoked' ? 'archive' : 'lock', title: x.reference, sub: fill(W.secretSub, { provider: x.provider }), tone: x.state === 'revoked' ? 'red' : 'amber' });
    tiles.push(tile('v-value', { word: W.tiles.value, glyph: 'eye-off', value: W.never, sub: W.neverSub, tone: 'ok' }));
    tiles.push(tile('v-sealed', { word: W.tiles.sealed, glyph: 'digest', value: x.sealed.slice(7, 19), sub: fill(W.tiles.etag, { etag: x.etag }), pop: `${x.sealed}\n${x.etag}` }));
    tiles.push(tile('v-version', { word: W.tiles.version, glyph: 'history', value: fill(W.tiles.versionN, x), sub: fill(W.tiles.dates, { stored: when(x.stored), rotated: when(x.rotated) }), pop: `${when(x.stored)} · ${x.by}` }));
    tiles.push(tile('v-state', { word: W.tiles.state, glyph: x.state === 'revoked' ? 'archive' : 'lock', value: W.state[x.state], sub: x.revoked ? when(x.revoked) : undefined, tone: x.state === 'revoked' ? 'danger' : 'ok' }));
    if (x.scope.length) tiles.push(rowTile('v-scope', { word: W.tiles.scope, glyph: 'connect', items: x.scope.map((/** @type {string} */ id) => ({ id, pic: icon(D.security.providers.includes(id) ? 'plug' : 'cube'), word: id, pop: W.scopeOf, go: { sel: `use:${id}` } })) }));
    else tiles.push(tile('v-scope', { word: W.tiles.scope, glyph: 'connect', value: W.noScope, tone: 'warn' }));
    tiles.push(tile('v-uses', { word: W.tiles.uses, glyph: 'run', value: fill(W.tiles.usesN, { n: x.uses.length }), sub: x.uses.length ? when(x.uses.at(-1).at) : undefined, pop: x.uses.map((/** @type {any} */ u) => `${when(u.at)} · ${u.by} · ${u.step} · ${u.run} · ${u.outcome}`).join('\n') || W.noUses }));
    extra = `${findingsList(D, vaultFindingsOf(S, D).filter((f) => f.ref === key))}<div class="fld" data-t="vault-uses"><span>${esc(W.usesTitle)}</span><table class="lk-table"><thead><tr>${W.usesHead.map((/** @type {string} */ h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${x.uses.map((/** @type {any} */ u) => `<tr><td>${esc(when(u.at))}</td><td>${esc(u.by)}</td><td>${esc(u.step)}</td><td class="mono">${esc(u.run)}</td><td>${esc(u.outcome)}</td></tr>`).join('') || `<tr><td colspan="5">${esc(W.noUses)}</td></tr>`}</tbody></table></div>`;
    const rs = rebindsOf(S, D);
    if (rs.length && (x.state === 'revoked' || rs.some((y) => y.ref === key))) {
      extra += `<div class="fld vt-draft" data-t="vault-repairs"><span>${icon('wand')}${esc(fill(W.repairs, { n: rs.length }))}</span>${rs.map((y) => `<div class="vt-repair" data-repair="${esc(y.cap)}"><b>${esc(fill(W.repair, y))}</b><div class="ac-pair">${y.edits.map((e) => `<figure>${codeOf(D, y.before.steps.find((/** @type {any} */ s) => e.change.includes(`/steps/${s.name}/`)).expression.fields[e.change.split('/').at(-1)])}<figcaption>${esc(D.surface.editors.sej.before)}</figcaption></figure><figure>${codeOf(D, e.to)}<figcaption>${esc(D.surface.editors.sej.after)}</figcaption></figure>`).join('')}</div><p class="ed-note">${icon(y.holds ? 'check-circle' : 'alert')}${esc(y.holds ? W.proof.rebind : W.proof.no)}</p></div>`).join('')}</div>`;
      acts.push(act(D, 'approve-all', { vaultApproveAll: true }, { primary: true, off: !rs.every((y) => y.holds) }));
    }
    if (x.state !== 'revoked') acts.push(act(D, 'rotate', { vaultEdit: 'rotate', key }, { primary: true }), act(D, 'grant', { vaultEdit: 'grant', key }), act(D, 'revoke', { vaultEdit: 'revoke', key }));
  } else if (kind === 'use') {
    // A capability using a credential: its spec, its SEJ, its fixture and its run's exchange hold the reference; the host puts the value in place.
    const src = usedSourceOf(S, D, key), A = D.security.agent, ref = A.reference, x = secretOf(S, D, ref), E = D.security.exchange;
    head = headOf({ glyph: 'cube', title: key, sub: W.useSub, tone: 'blue' });
    if (src) {
      const run = runOf(D, src, src.examples[0]), call = run.steps.find((/** @type {any} */ s) => s.name === A.step)?.calls?.[0];
      extra = `${specLinkOf(S, D, src.feature)}${revealHtmlOf(D, circuitDocOfSej(src), `operation:${A.step}`, src.feature, key)}${fixtureView(D, run)}`
        + `<div class="fld vt-exchange" data-t="vault-exchange"><span>${icon('connect')}${esc(W.exchange.title)}</span><ol class="eg-steps"><li><b>${esc(fill(W.exchange.sent, { cap: key, step: A.step }))}</b>${codeOf(D, call?.request ?? null)}</li><li><b>${esc(fill(W.exchange.host, { ref, version: x?.version ?? '—', header: E.header, scheme: E.scheme }))}</b><code class="mono">${esc(`${E.header}: ${E.scheme} ${E.mask}`)}</code></li><li><b>${esc(fill(W.exchange.answered, { status: call?.answer?.status ?? '—' }))}</b></li></ol><p class="ed-note">${icon('eye-off')}${esc(W.exchange.never)}</p></div>`;
      acts.push(act(D, 'run', { vaultRun: key }, { primary: true, off: !x || x.state === 'revoked' }));
    }
  } else if (kind === 'cls') {
    const P = piiWorldOf(S, D), src = P.src, C = D.security.classified, doc = circuitDocOfSej(src), model = src.steps.find((/** @type {any} */ s) => s.provider === 'ask-model');
    head = headOf({ glyph: 'shield', title: P.id, sub: W.classSub, tone: P.finding && !V(S).approved ? 'red' : 'blue' });
    for (const g of src.given) tiles.push(tile(`c-${g.name}`, { word: g.name, glyph: W.class[g.schema?.['x-classification'] ?? 'none'].glyph, value: W.class[g.schema?.['x-classification'] ?? 'none'].word, tone: ['pii', 'phi'].includes(g.schema?.['x-classification']) ? 'warn' : 'plain', pop: JSON.stringify(g.schema) }));
    for (const n of C.needs) tiles.push(tile(`c-need:${n.id}`, { word: W.needWord, glyph: 'info', value: n.id, sub: n.what, pop: n.what }));
    const contract = { type: 'object', required: src.given.map((/** @type {any} */ g) => g.name), properties: Object.fromEntries(src.given.map((/** @type {any} */ g) => [g.name, g.schema])) };
    extra = `${specHtmlOf(D, src.feature)}<div class="fld" data-t="pii-contract"><span>${esc(fill(W.contract, { contract: src.feature.input.contract }))}</span>${codeOf(D, contract)}</div>${revealHtmlOf(D, doc, `operation:${model.name}`, src.feature, P.id)}${findingsHtmlOf(D, { id: P.id }, src)}`;
    if (V(S).drafted && P.repair && !V(S).approved) {
      const proof = proveRepair(P.before, P.id, P.repair.edits, { specs: D.features }), was = P.before[P.id].steps.find((/** @type {any} */ s) => s.name === model.name).expression;
      extra += `<div class="fld vt-draft" data-t="pii-draft"><span>${icon('wand')}${esc(fill(W.draft, P.finding?.vars ?? {}))}</span><div class="ac-pair"><figure>${codeOf(D, was)}<figcaption>${esc(D.surface.editors.sej.before)}</figcaption></figure><figure>${codeOf(D, P.repair.edits.at(-1).to)}<figcaption>${esc(D.surface.editors.sej.after)}</figcaption></figure></div><p class="ed-note">${icon(proof.holds ? 'check-circle' : 'alert')}${esc(fill(proof.holds ? W.proof.holds : W.proof.no, { n: proof.cleared.length, fixtures: Object.keys(proof.fixtures.after).length }))}</p></div>`;
    }
    // What the model receives: the request each synthetic fixture composes, a classified input only as its digest; until then, only the finding.
    const call = runOf(D, src, src.examples[0]).steps.find((/** @type {any} */ s) => s.name === model.name)?.calls?.[0];
    extra += P.finding && !V(S).approved ? `<p class="ed-note" data-t="pii-withheld">${icon('eye-off')}${esc(fill(W.withheld, P.finding.vars))}</p>` : `<div class="fld" data-t="pii-model"><span>${icon('chat')}${esc(fill(W.receives, { step: model.name, fixture: src.examples[0].label }))}</span>${codeOf(D, call?.request ?? null)}</div>`;
    // Once mended, its fixtures (synthetic, and saying so) run through their kernel, the model step's request redacted in each.
    if (!P.finding || V(S).approved) extra += `<div class="fld" data-t="pii-fixtures"><span>${esc(C.synthetic)}</span>${src.examples.map((/** @type {any} */ e) => fixtureView(D, runOf(D, src, e))).join('')}</div>`;
    extra += `<div class="fld" data-t="pii-telemetry"><span>${esc(W.telemetry)}</span><ul class="cn-proves">${telemetryOf(src.feature, src).signals.map((s) => `<li>${icon('measure')}<code>${esc(s.name)}</code></li>`).join('')}</ul></div><p class="ed-note">${icon('info')}${esc(C.synthetic)}</p>`;
    if (!V(S).classified) acts.push(act(D, 'classify', { vaultClassify: true }, { primary: true }));
    else if (P.finding && !V(S).drafted) acts.push(act(D, 'redact', { vaultDraft: true }, { primary: true }));
    else if (P.finding && !V(S).approved) acts.push(act(D, 'approve', { vaultApprove: true }, { primary: true }));
  } else {
    head = headOf({ glyph: 'lock', title: W.title, sub: W.sub, tone: 'amber' });
    tiles.push(tile('v-canonical', { word: W.canonical, glyph: 'contract', value: `${D.security.canonical.repo} · ${D.security.canonical.file}`, pop: D.security.canonical.holds.join('\n') }));
    extra = `${findingsList(D, vaultFindingsOf(S, D))}<div class="fld"><span>${esc(W.own)}</span>${D.security.capabilities.map((/** @type {string} */ id) => specLinkOf(S, D, D.features[id])).join('')}</div>`;
    acts.push(act(D, 'add', { vaultEdit: 'add' }, { primary: true }), act(D, 'agent', { vaultTurn: 1 }));
  }
  return `<section class="lens eg-lens" aria-label="${esc(D.surface.lens.aria)}">${head}${dockOf(S, D)}<div class="tiles">${tiles.join('')}</div>${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}${ed}${extra}</section>`;
}

/** The vault's editors: a secret added, a value rotated, a grant, a revocation. @param {any} S @param {any} D */
function vaultEditorOf(S, D) {
  const W = D.surface.security, E = W.editors[S.editor.vault], key = S.editor.key, f = S.form ?? {}, x = key ? secretOf(S, D, key) : null;
  const foot = (/** @type {string} */ t, /** @type {any} */ c, /** @type {boolean} */ off) => `<div class="ed-foot">${btn('cancel', { cancel: true }, `<span>${esc(D.surface.editors.cancel)}</span>`, 'act ghost')}${btn(t, c, `${icon(E.glyph)}<span>${esc(E.ok)}</span>`, 'act primary', off)}</div>`;
  const body = [`<h3>${icon(E.glyph)}${esc(fill(E.title, { ref: key ?? '', version: x?.version ?? 0 }))}</h3><p class="ed-note">${icon('eye-off')}${esc(fill(E.note, { ref: key ?? '', etag: x?.etag ?? '' }))}</p>`];
  const ref = String(f.vref ?? '').trim(), okRef = new RegExp(D.security.reference.pattern).test(ref) && !secretOf(S, D, ref);
  if (S.editor.vault === 'add') body.push(`<label class="fld"><span>${esc(E.reference)}</span><input data-t="input:vref" data-form="vref" value="${esc(f.vref ?? '')}" class="mono" spellcheck="false"></label>`, masked(S, E), foot('seal', { vaultSeal: true }, !okRef || !String(f.secret ?? '').length));
  if (S.editor.vault === 'rotate') body.push(masked(S, E), foot('store', { vaultStore: key }, !String(f.secret ?? '').length));
  if (S.editor.vault === 'grant') body.push(`<div class="fld"><span>${esc(E.scope)}</span><div class="opts">${[...D.security.providers, ...Object.values(D.consumers).flatMap((/** @type {any} */ c) => (c.declarations ?? []).map((/** @type {any} */ d) => d.id))].map((id) => btn(`opt:scope:${id}`, { opt: { name: `scope:${id}`, value: f[`scope:${id}`] === 'yes' ? 'no' : 'yes' } }, `${icon(D.security.providers.includes(id) ? 'plug' : 'cube')}<span>${esc(id)}</span>`, `opt${f[`scope:${id}`] === 'yes' ? ' on' : ''}`)).join('')}</div></div>`, foot('grant', { vaultGrant: key }, !Object.entries(f).some(([k, v]) => k.startsWith('scope:') && v === 'yes')));
  if (S.editor.vault === 'revoke') body.push(findingsList(D, vaultFindingsOf({ ...S, V: { ...V(S), secrets: { ...V(S).secrets, [key]: { ...V(S).secrets[key], revoked: 'now' } } } }, D).filter((y) => y.ref === key)), foot('revoke', { vaultRevoke: key }, false));
  return `<div class="editor" data-editor="vault-${esc(S.editor.vault)}">${body.join('')}</div>`;
}

/** The repair agent's dock: its turns so far, a person's turn marked and the cursor stopped there, what a model can see, and the vault's refusal. @param {any} S @param {any} D */
function dockOf(S, D) {
  const A = D.security.agent, W = D.surface.security.agent, k = V(S).turn;
  if (!k) return '';
  const turns = A.turns.slice(0, k).map((/** @type {any} */ t, /** @type {number} */ i) => {
    const said = fill(W.turns[t.kind], { cap: A.capability, step: A.step, ref: A.reference, code: D.security.refusal.code, by: D.security.refusal.by });
    const more = t.kind === 'propose' ? codeOf(D, bindEditOf(D).to) : t.kind === 'read-value' ? `<p class="sev-need" data-t="vault-refused">${icon('lock')}<b>${esc(D.security.refusal.code)}</b> ${esc(W.refusedWhy)}</p>` : '';
    return `<li class="vt-turn by-${t.by}${i === k - 1 ? ' now' : ''}" data-turn="${esc(t.id)}">${icon(t.by === 'person' ? 'user' : 'wand')}<b>${esc(t.by === 'person' ? W.person : W.agent)}</b><span>${esc(said)}</span>${more}</li>`;
  });
  const cur = A.turns[k - 1], x = secretOf(S, D, A.reference);
  const waits = cur?.by === 'person' && !(cur.kind === 'enter' ? !!x : cur.kind === 'grant' ? !!x?.scope.includes(A.capability) : (x?.version ?? 0) > (V(S).from ?? 0));
  const next = k < A.turns.length ? btn('agent:next', { vaultTurn: k + 1 }, `${icon(waits ? 'user' : 'play')}<span>${esc(waits ? W.waits : W.next)}</span>`, 'act primary', waits) : '';
  const seen = modelSeesOf(S, D);
  return `<aside class="vt-dock" data-t="agent-dock"><h4>${icon('wand')}${esc(fill(W.title, { cap: A.capability }))}</h4><ol>${turns.join('')}</ol>${next}<div class="fld" data-t="model-sees"><span>${icon('eye')}${esc(W.sees)}</span><pre class="ac-gherkin">${esc(seen.prompt)}</pre>${codeOf(D, seen.context)}</div></aside>`;
}

// ------------------------------------------------------------------ the one step

/** The vault's commands; null for any other. The value typed is in the form only until it is sealed. @param {any} S @param {any} c @param {any} D */
export function vaultStep(S, c, D) {
  const v = V(S), at = clockOf(D, S.n), Tw = D.surface.security.toasts;
  const put = (/** @type {string} */ ref, /** @type {any} */ x) => ({ ...v, secrets: { ...v.secrets, [ref]: { ...(D.security.secrets[ref] ?? {}), ...v.secrets[ref], ...x } } });
  if (c.vaultEdit) return { ...S, editor: { vault: c.vaultEdit, key: c.key ?? null }, form: {} };
  if (c.vaultSeal) { const ref = String(S.form.vref).trim(); return { ...S, V: put(ref, { provider: D.security.providers[0], version: 1, stored: at, by: 'person', scope: [], uses: [] }), editor: null, form: {}, sel: `cred:${ref}`, toast: fill(Tw.sealed, { ref }) }; }
  if (c.vaultStore) { const x = secretOf(S, D, c.vaultStore); return { ...S, V: put(c.vaultStore, { version: x.version + 1, rotated: at }), editor: null, form: {}, toast: fill(Tw.rotated, { ref: c.vaultStore, version: x.version + 1 }) }; }
  if (c.vaultGrant) { const x = secretOf(S, D, c.vaultGrant), scope = [...new Set([...x.scope, ...Object.entries(S.form).filter(([k, y]) => k.startsWith('scope:') && y === 'yes').map(([k]) => k.slice(6))])]; return { ...S, V: put(c.vaultGrant, { scope }), editor: null, form: {}, toast: fill(Tw.granted, { ref: c.vaultGrant, n: scope.length }) }; }
  if (c.vaultRevoke) return { ...S, V: put(c.vaultRevoke, { revoked: at }), editor: null, form: {}, toast: fill(Tw.revoked, { ref: c.vaultRevoke }) };
  if (c.vaultRun) { const A = D.security.agent, x = secretOf(S, D, A.reference), run = runIdOf(`${c.vaultRun}|${x.version}|${S.n}`).slice(0, 8), src = usedSourceOf(S, D, c.vaultRun); return { ...S, V: put(A.reference, { uses: [...x.uses, { by: c.vaultRun, step: A.step, run, at, outcome: runOf(D, src, src.examples[0]).outcome }] }), toast: fill(Tw.ran, { cap: c.vaultRun, run }) }; }
  if (c.vaultTurn) {
    const A = D.security.agent, t = A.turns[c.vaultTurn - 1];
    return { ...S, view: 'area', area: D.kinds.areas.order.find((/** @type {string} */ a) => isVault(D, a)), sel: t.by !== 'person' ? `use:${A.capability}` : secretOf(S, D, A.reference) ? `cred:${A.reference}` : null, editor: null, form: {}, V: { ...v, turn: c.vaultTurn, from: t.by === 'person' ? secretOf(S, D, A.reference)?.version ?? 0 : v.from, edits: t.kind === 'propose' ? [...v.edits, bindEditOf(D)] : v.edits, refused: v.refused || t.kind === 'read-value' } };
  }
  if (c.vaultApproveAll) return { ...S, V: { ...v, edits: [...v.edits, ...rebindsOf(S, D).flatMap((y) => y.edits)] }, toast: Tw.rebound };
  if (c.vaultClassify) return { ...S, V: { ...v, classified: true } };
  if (c.vaultDraft) return { ...S, V: { ...v, drafted: true } };
  if (c.vaultApprove) return { ...S, V: { ...v, approved: true }, toast: Tw.approved };
  return null;
}
