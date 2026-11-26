// @ts-check
/**
 * The workspace layer's renderer (designs/workspace-layer): a workspace's blocks drawn as HTML from its data and the block types it names, every word
 * read where it lives. One grammar of parts (contracts/block.draft.schema.json) draws every type, and one resolver binds every value: a reference
 * (@source/path), a template ({@source/path} among words), words with a treatment, the app's template filled, one record or one run of blocks for each
 * member of a list. The situation a person sets (the workspace's inputs, carried by the page's address), the math that follows from it and the
 * decisions it makes (scripts/math.mjs), the signals the situation would show (scripts/signals.mjs) and what is derived from those, stand in the same
 * scope as what the workspace reads, so a block, a chart, a figure's words and a figure's marks are bound to them alike. A workspace may take its
 * situation from another (situation: { file }): that one's reads, inputs, math, decisions and signals first, its own laid over them. The renderer
 * holds no word, class or markup of any workspace: what a block draws is its type's data, what it says is the workspace's sources. It records every
 * word it draws, every figure it places and every finding, so the check (scripts/check.mjs) reads the words back from the page and holds each figure to
 * the infographic layer's checks.
 *
 * Every value says what it rests on (data/layer.json basis: its kinds with their glyphs, and the basis each kind of value has unless it says): a
 * calculated result, a modeling assumption or an engineering judgment, as `basis`, `basis-word`, `basis-glyph` and `basis-about` on every control,
 * fact, signal and decision, and a view lists the bases of what it draws in @bases (grouped, in the order of the policy's kinds). A decision is held
 * to its assessment (the decision's `assessment`, for the pick): its requirement, envelope, operability, cost and reason, the assumptions it rests on
 * (each holds, fails or has no formula to check) and the thresholds that would reopen it (each reached or not), once the signals are generated and
 * before the derived values, so a derived value may count them ({compute-unsupported}). `chosen` is true only where the person's pick is not the
 * suggestion. Without the policy's basis nothing here has one, and nothing is lost.
 *
 *   import { renderWorkspace, problems, inputsOf, effective } from './render.mjs';
 *   renderWorkspace(L, id, { theme, inputs, figures })  -> { top, html, panels, form, title, words, findings, figures, blocks, values, query, impact, data }:
 *                                                          the top bar's blocks, the page's, the side panels', whether the page is a form, its title,
 *                                                          every word drawn, every finding, every figure placed (kind, reference, layout, overrides,
 *                                                          size), how many blocks were drawn, the inputs' values as set, the address members they
 *                                                          came from, and the impact of each input at every level (scripts/impact.mjs)
 *   problems(L, id, { figures, inputs })                -> string[]: every way the workspace breaks its contract, names a block type, slot, glyph,
 *                                                          language, diagram, infographic or mark that is not there, draws a reference with nothing
 *                                                          behind it, or writes a formula or decision that cannot be read, in every theme
 *   effective(L, ws)                                    -> { ws, found }: the workspace with the situation it names laid under it
 */
import path from 'node:path';
import { escapeHtml as esc } from '../html.js';
import { readsOf, fill } from './bindings.js';
import { evaluate, truthy } from './math.js';
import { signalsOf, statOf } from './signals.js';
import { chart } from './charts.js';
import { impactOf } from './impact.js';
import { runModel, measureOf } from '../simulation.js';

/** Words with a treatment: their `spans` draw as code. */
class Rich { /** @param {string} text @param {string} spans */ constructor(text, spans) { this.text = text; this.spans = spans; } }
/** What a content slot holds: words and blocks, in order, each block with the scope it was written in. */
class Content { /** @param {any[]} items */ constructor(items) { this.items = items; } }
/** A block where it stands: its instance and the scope its values resolve in. */
class BlockRef { /** @param {any} inst @param {Scope} scope */ constructor(inst, scope) { this.inst = inst; this.scope = scope; } }
/** What a list slot holds: one record per item. */
class Records { /** @param {any[]} records */ constructor(records) { this.records = records; } }

/** Names a value may refer to: a workspace's reads, vars, inputs, math and decisions, a type's slots, a repeated member and its place. A declared name may hold nothing. */
class Scope {
  /** @param {Map<string, any>} names @param {Scope | null} parent @param {boolean} declared */
  constructor(names, parent, declared) { this.names = names; this.parent = parent; this.declared = declared; }
  /** @param {string} name @returns {{ value: any, declared: boolean } | null} */
  find(name) {
    if (this.names.has(name)) return { value: this.names.get(name), declared: this.declared };
    return this.parent ? this.parent.find(name) : null;
  }
  /** @param {Record<string, any>} vars */
  child(vars) { return new Scope(new Map(Object.entries(vars)), this, true); }
}

/** @typedef {{ file: string, params: Record<string, number | string | boolean>, words: Record<string, string> }} Simulation */
/** @typedef {{ id: string, kind: 'diagram' | 'infographic' | 'sheet', ref: string, layout?: string, trace?: string, flows?: string, view?: 'flat' | 'spatial', play: boolean, things?: any[], without?: string[], simulation?: Simulation, title: string, size: number[] | null }} PlacedFigure */
/** @typedef {{ L: import('./bindings.js').Layer, id: string, theme: string, F: any, query: Record<string, string>, words: Set<string>, findings: string[], figures: PlacedFigure[], blocks: number, titles: Map<string, string>, reachedBy: Map<any, { tokens: string[], drivers: any[] }>, basesOf: (inst: any) => any[] | undefined, simulation?: Simulation | null, say: (s: unknown) => void, finding: (f: string) => void }} Ctx */

/** A record built by the layer, every field declared (an absent one is nothing without a finding). @param {Record<string, any>} fields */
const record = (fields) => { const r = { ...fields }; Object.defineProperty(r, '__fields', { value: new Set(Object.keys(fields)), enumerable: false }); return r; };
/**
 * What a value rests on, as the layer's policy and words say it: its own basis, else the one its kind of value has unless it says (the policy's
 * defaults), with the basis's word, glyph and meaning. Every field is declared; with no policy, or no basis, they are nothing.
 * @param {import('./bindings.js').Layer | undefined} L @param {string} kind @param {string | undefined} declared
 */
function basisFields(L, kind, declared) {
  const P = L?.layer?.basis, W = L?.words?.basis, basis = P ? declared ?? P.defaults?.[kind] : undefined;
  return basis === undefined ? { basis: undefined, 'basis-word': undefined, 'basis-glyph': undefined, 'basis-about': undefined } : { basis, 'basis-word': W?.[basis]?.word, 'basis-glyph': P.kinds?.[basis], 'basis-about': W?.[basis]?.about };
}
/** A number as the page writes it: thousands apart, so many decimals. @param {number} n @param {number} digits */
const format = (n, digits) => n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
/** Whether a value holds: not nothing, not false, not empty. @param {any} v */
const has = (v) => !(v === undefined || v === null || v === false || v === '' || (Array.isArray(v) && !v.length) || (v instanceof Content && !v.items.length) || (v instanceof Records && !v.records.length));
/** A string that is a reference: @ and a name, then nothing or a path. @param {string} s */
const isRef = (s) => /^@[a-z][a-z0-9-]*(?:\/|$)/.test(s);
/** A list's members with their keys: an array by position, an object by member, records by position. @param {any} list @returns {[string, any][]} */
const entriesOf = (list) => (list instanceof Records ? list.records.map((r, i) => [String(i), r]) : Array.isArray(list) ? list.map((v, i) => [String(i), v]) : list && typeof list === 'object' ? Object.entries(list) : []);
/** Whether an object is words with a treatment, not a document with a member named text. @param {any} o */
const isTreatment = (o) => o && typeof o === 'object' && !Array.isArray(o) && 'text' in o && Object.keys(o).every((k) => ['text', 'spans', 'replace', 'except', 'digits'].includes(k));

/**
 * What a reference names: the name in scope, then each segment of its path. A declared name that holds nothing, or a record's declared field that is
 * absent, is nothing without a finding; a name nothing is called, or a path into data that has nothing there, is a finding.
 * @param {string} ref @param {Scope} scope @param {Ctx} ctx @returns {{ value: any, absent: boolean }}
 */
function resolveRef(ref, scope, ctx) {
  const m = /^@([a-z][a-z0-9-]*)(?:\/(.*))?$/s.exec(ref);
  if (!m) { ctx.finding(`${ref}: not a reference`); return { value: undefined, absent: false }; }
  const hit = scope.find(m[1]);
  if (!hit) { ctx.finding(`${ref}: nothing is named ${m[1]} here`); return { value: undefined, absent: false }; }
  let v = hit.value, absentOk = hit.declared;
  const segs = m[2] === undefined ? [] : m[2].split('/');
  for (const s of segs) {
    // A segment ending in ? names a member the data may lack (a candidate without a mark): nothing there is nothing, without a finding.
    const optional = s.endsWith('?'), seg = optional ? s.slice(0, -1) : s;
    if (v === undefined || v === null) { if (!absentOk) ctx.finding(`${ref}: nothing at ${seg}`); return { value: undefined, absent: absentOk }; }
    if (typeof v !== 'object') { ctx.finding(`${ref}: ${seg} is asked of a ${typeof v}`); return { value: undefined, absent: false }; }
    const next = Array.isArray(v) ? v[Number(seg)] : v[seg];
    if (next === undefined) {
      const declared = optional || (v.__fields instanceof Set && v.__fields.has(seg));
      if (!declared) ctx.finding(`${ref}: nothing at ${seg}`);
      return { value: undefined, absent: declared };
    }
    absentOk = false;
    v = next;
  }
  return { value: v, absent: v === undefined && absentOk };
}

/** A value's words: a number as the page writes it (thousands apart, at most two decimals), rich words as their text. @param {any} v */
const wordsOf = (v) => (v instanceof Rich ? v.text : typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : String(v));

/**
 * A template's references filled, innermost first ({@briefs/{@b}/item/title}): whether one had nothing behind it (missing: a finding was made) or was
 * a declared slot or field with nothing in it (absent: no finding; the words go on without it, and a class token is dropped).
 * @param {string} s @param {Scope} scope @param {Ctx} ctx
 */
function fillTemplates(s, scope, ctx) {
  let out = s, missing = false, absent = false, guard = 0;
  while (guard++ < 12 && /\{@[^{}]*\}/.test(out)) {
    out = out.replace(/\{@([^{}]*)\}/g, (_, inner) => {
      const r = resolveRef(`@${inner}`, scope, ctx);
      if (r.value === undefined || r.value === null) { if (r.absent) absent = true; else missing = true; return ''; }
      return wordsOf(r.value);
    });
  }
  return { text: out, missing, absent };
}

/**
 * A value as the contract has it, resolved in a scope: a literal, a reference, a template, words with a treatment, the app's template filled, one
 * record or one run of blocks per member, content, or records written out. kind: the slot's or field's kind, which decides what an array is.
 * @param {any} value @param {Scope} scope @param {Ctx} ctx @param {{ kind?: string, fields?: Record<string, string> }} [kind]
 * @returns {any}
 */
function resolve(value, scope, ctx, kind = {}) {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value && typeof value === 'object' && !Array.isArray(value) && 'data' in value && Object.keys(value).length === 1) return resolveData(value.data, scope, ctx);
  if (kind.kind === 'data') return resolveData(value, scope, ctx);
  if (typeof value === 'string') {
    const { text, missing } = fillTemplates(value, scope, ctx);
    if (missing) return undefined;
    return isRef(text) ? resolveRef(text, scope, ctx).value : text;
  }
  if (Array.isArray(value)) {
    if (kind.kind === 'list') return new Records(value.map((rec) => recordOf(rec, scope, ctx, kind.fields)));
    return new Content(value.map((x) => (x && typeof x === 'object' && 'block' in x ? new BlockRef(x, scope) : resolve(x, scope, ctx))));
  }
  if (isTreatment(value)) {
    let v = resolve(value.text, scope, ctx);
    if (v instanceof Content || v instanceof Records) { ctx.finding(`text: ${JSON.stringify(value.text)} is blocks or records, not words`); return undefined; }
    if (v === undefined) return undefined;
    if (value.digits !== undefined && typeof v === 'number') v = format(v, value.digits);
    v = wordsOf(v);
    if (value.except?.some((/** @type {unknown} */ x) => String(x) === v)) return undefined;
    for (const [from, to] of Object.entries(/** @type {Record<string, string>} */ (value.replace ?? {}))) v = v.replace(from, to);
    return value.spans ? new Rich(v, value.spans) : v;
  }
  if ('fill' in value) {
    const t = resolve(value.fill, scope, ctx);
    if (typeof t !== 'string') { if (t !== undefined) ctx.finding(`fill: ${JSON.stringify(value.fill)} is no template`); return undefined; }
    /** @type {Record<string, string | undefined>} */
    const withs = {};
    for (const [k, w] of Object.entries(/** @type {Record<string, any>} */ (value.with))) {
      const x = resolve(w, scope, ctx);
      withs[k] = x === undefined ? undefined : wordsOf(x);
    }
    return t.replace(/\{([a-z][a-zA-Z0-9-]*)\}/g, (m, k) => { if (withs[k] === undefined) { ctx.finding(`fill ${JSON.stringify(t)}: nothing for {${k}}`); return ''; } return /** @type {string} */ (withs[k]); });
  }
  if ('each' in value) {
    const list = resolve(value.each, scope, ctx);
    if (list === undefined) return undefined;
    const members = entriesOf(list), as = value.as ?? 'item';
    const scopes = members.map(([key, v], i) => scope.child({ [as]: v, key, index: i, n: i + 1, first: i === 0, last: i === members.length - 1 }));
    if (value.fields) return new Records(scopes.map((s) => recordOf(value.fields, s, ctx, kind.fields)));
    return new Content(scopes.flatMap((s) => /** @type {any[]} */ (value.blocks).map((b) => new BlockRef(b, s))));
  }
  if ('block' in value) { ctx.finding(`a block (${value.block}) stands where a value was asked for`); return undefined; }
  ctx.finding(`a value of an unknown form: ${JSON.stringify(value).slice(0, 80)}`);
  return undefined;
}

/** A document resolved whole: every string in it a value, its shape kept (a figure's overrides). @param {any} value @param {Scope} scope @param {Ctx} ctx @returns {any} */
function resolveData(value, scope, ctx) {
  if (value === undefined || value === null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') { const v = resolve(value, scope, ctx); return v instanceof Rich ? v.text : v; }
  if (Array.isArray(value)) return value.map((x) => resolveData(x, scope, ctx)).filter((x) => x !== undefined);
  if (isTreatment(value)) { const v = resolve(value, scope, ctx); return v instanceof Rich ? v.text : v; }
  /** @type {Record<string, any>} */
  const out = {};
  for (const [k, v] of Object.entries(value)) { const r = resolveData(v, scope, ctx); if (r !== undefined) out[k] = r; }
  // A member that loses everything it held (an artwork whose asset the pick has not) is nothing, so the document is not left with an empty shell.
  return Object.keys(out).length === 0 && Object.keys(value).length > 0 ? undefined : out;
}

/** One record: each field resolved in its scope, by the field's kind; what it declares, so an absent field is nothing without a finding. @param {Record<string, any>} fields @param {Scope} scope @param {Ctx} ctx @param {Record<string, string>} [kinds] */
function recordOf(fields, scope, ctx, kinds) {
  /** @type {Record<string, any>} */
  const rec = {};
  for (const [k, v] of Object.entries(fields)) {
    const r = resolve(v, scope, ctx, { kind: kinds?.[k] });
    if (r !== undefined) rec[k] = r;
  }
  Object.defineProperty(rec, '__fields', { value: new Set([...Object.keys(kinds ?? {}), ...Object.keys(fields)]), enumerable: false });
  return rec;
}

/** A slot's value, of its kind. @param {any} value @param {any} def @param {Scope} scope @param {Ctx} ctx @param {string} where */
function resolveSlot(value, def, scope, ctx, where) {
  const v = resolve(value, scope, ctx, def);
  if (def.kind === 'flag') return has(v);
  if (v === undefined) return undefined;
  if (def.kind === 'data') return v;
  if (def.kind === 'content') {
    if (v instanceof Records) { ctx.finding(`${where}: content, not records`); return undefined; }
    return v instanceof Content ? v : new Content([v]);
  }
  if (def.kind === 'list') {
    if (v instanceof Records) return v;
    if (Array.isArray(v) && v.every((x) => x && typeof x === 'object')) return new Records(v);
    ctx.finding(`${where}: records (each with fields, written out, or read), not ${v instanceof Content ? 'content' : 'words'}`);
    return undefined;
  }
  if (v instanceof Content || v instanceof Records) { ctx.finding(`${where}: ${def.kind === 'text' ? 'words' : 'a value'}, not ${v instanceof Content ? 'content' : 'records'}`); return undefined; }
  return v;
}

/** Words drawn: escaped, their code spans as code, every word recorded. @param {any} v @param {Scope} scope @param {Ctx} ctx */
function drawText(v, scope, ctx) {
  if (v === undefined || v === null) return '';
  if (v instanceof Content) return drawContent(v, scope, ctx);
  if (v instanceof Records) { ctx.finding('records stand where words were asked for'); return ''; }
  if (v instanceof Rich) {
    ctx.say(v.text);
    return v.spans === 'code' ? v.text.split('`').map((p, i) => (i % 2 ? `<code>${esc(p)}</code>` : esc(p))).join('') : esc(v.text);
  }
  const s = wordsOf(v);
  ctx.say(s);
  return esc(s);
}

/** Content drawn where its slot stands: its words, and each of its blocks in the scope it was written in. @param {any} v @param {Scope} scope @param {Ctx} ctx */
function drawContent(v, scope, ctx) {
  if (v === undefined || v === null) return '';
  if (v instanceof Content) return v.items.map((it) => (it instanceof BlockRef ? drawBlock(it, ctx) : drawText(it, scope, ctx))).join('');
  return drawText(v, scope, ctx);
}

/** A block drawn: its type's parts in a scope of its slots, each slot's value resolved where the block stands. @param {BlockRef} ref @param {Ctx} ctx */
function drawBlock(ref, ctx) {
  const inst = ref.inst, type = ctx.L.blocks[inst.block];
  if (!type) { ctx.finding(`block ${inst.block}: no block type is named that`); return ''; }
  if (inst.when !== undefined && !has(resolve(inst.when, ref.scope, ctx))) return '';
  if (inst.unless !== undefined && has(resolve(inst.unless, ref.scope, ctx))) return '';
  /** @type {Map<string, any>} */
  const slots = new Map();
  for (const [name, def] of Object.entries(/** @type {Record<string, any>} */ (type.slots))) {
    if (inst[name] === undefined) {
      if (def.required) ctx.finding(`block ${inst.block}: its slot ${name} is required`);
      slots.set(name, undefined);
      continue;
    }
    slots.set(name, resolveSlot(inst[name], def, ref.scope, ctx, `block ${inst.block}, slot ${name}`));
  }
  for (const name of Object.keys(inst)) if (name !== 'block' && name !== 'when' && name !== 'unless' && !type.slots[name]) ctx.finding(`block ${inst.block}: no slot is named ${name}`);
  // The layer's own names in every block's scope: the controls that reach a view (@reached-by: an input's name, choose-<decision>, as the impact
  // found them, so a type carries them as data-ws-impact and the runtime lights what a change reaches), its drivers (@drivers: the same with
  // their labels and kinds, the most direct first, for a tooltip) and its bases (@bases: what the values it draws rest on, grouped). Absent where
  // the block is no view or nothing reaches it.
  const reached = ctx.reachedBy.get(inst);
  slots.set('reached-by', reached?.tokens.join(' '));
  slots.set('drivers', reached?.drivers);
  slots.set('bases', ctx.basesOf(inst));
  ctx.blocks += 1;
  return drawParts(type.parts, new Scope(slots, null, true), ctx);
}

/** @param {any[]} parts @param {Scope} scope @param {Ctx} ctx */
const drawParts = (parts, scope, ctx) => parts.map((p) => drawPart(p, scope, ctx)).join('');

/** One part of a type, in its grammar: guarded, repeated, then an element, a group, a slot's content, an icon, code, a figure, a mark or words. @param {any} part @param {Scope} scope @param {Ctx} ctx */
function drawPart(part, scope, ctx) {
  if (part.when !== undefined && !has(resolve(part.when, scope, ctx))) return '';
  if (part.unless !== undefined && has(resolve(part.unless, scope, ctx))) return '';
  if (part.each !== undefined) {
    const list = resolve(part.each, scope, ctx);
    if (list === undefined) return '';
    const members = entriesOf(list), { each, as, when, unless, ...rest } = part;
    return members.map(([key, v], i) => drawPart(rest, scope.child({ [as ?? 'item']: v, key, index: i, n: i + 1, first: i === 0, last: i === members.length - 1 }), ctx)).join('');
  }
  if ('tag' in part) return drawElement(part, scope, ctx);
  if ('children' in part) return drawParts(part.children, scope, ctx);
  if ('slot' in part) return drawContent(resolve(part.slot, scope, ctx), scope, ctx);
  if ('icon' in part) return drawIcon(part, scope, ctx);
  if ('code' in part) return drawCode(part.code, scope, ctx);
  if ('figure' in part) return drawFigure(part.figure, scope, ctx);
  if ('mark' in part) return drawMark(part, scope, ctx);
  if ('chart' in part) return drawChart(part.chart, scope, ctx);
  return drawText(resolve(part.text, scope, ctx), scope, ctx);
}

/**
 * A chart of the block grammar (scripts/charts.mjs): its kind and every field resolved where the block stands (a value, a signal's series, a document
 * of lines or bands), drawn as inline SVG (a stat's number and change as words over its sparkline) whose every color is a class; every word it says
 * (its value, its change, its ticks, its legend, its label for a reader who cannot see it) is recorded.
 * @param {any} spec @param {Scope} scope @param {Ctx} ctx
 */
function drawChart(spec, scope, ctx) {
  const data = resolveData(spec, scope, ctx);
  const drawn = chart(data, { words: ctx.L.words.chart, policy: ctx.L.layer.charts });
  if (!drawn) { ctx.finding(`chart: no kind is named ${String(data.kind)}`); return ''; }
  for (const w of drawn.words) ctx.say(w);
  return drawn.html;
}

/** The class tokens a part draws: each a literal, a template or a reference; a token with nothing behind a reference is dropped. @param {any} cls @param {Scope} scope @param {Ctx} ctx */
function classOf(cls, scope, ctx) {
  const tokens = Array.isArray(cls) ? cls : typeof cls === 'string' ? cls.split(/\s+/).filter(Boolean) : [];
  /** @type {string[]} */
  const out = [];
  for (const token of tokens) {
    if (isRef(token)) { const v = resolveRef(token, scope, ctx).value; if (v !== undefined && v !== null && v !== '') out.push(String(v)); continue; }
    const { text, missing, absent } = fillTemplates(token, scope, ctx);
    if (!missing && !absent && text) out.push(text);
  }
  return out.join(' ');
}

const VOID = new Set(['input', 'br', 'hr']);
/** An element: its class, its attributes in their order (nothing or false leaves one out, true writes it bare), then its words, children or slot. @param {any} part @param {Scope} scope @param {Ctx} ctx */
function drawElement(part, scope, ctx) {
  /** @type {string[]} */
  const attrs = [];
  const cls = classOf(part.class, scope, ctx);
  if (cls) attrs.push(` class="${esc(cls)}"`);
  for (const [name, v] of Object.entries(/** @type {Record<string, any>} */ (part.attrs ?? {}))) {
    const r = resolve(v, scope, ctx);
    if (r === undefined || r === null || r === false) continue;
    if (r === true) { attrs.push(` ${name}`); continue; }
    if (r instanceof Content || r instanceof Records) { ctx.finding(`attribute ${name}: words, not ${r instanceof Content ? 'content' : 'records'}`); continue; }
    const s = r instanceof Rich ? r.text : typeof r === 'number' ? String(r) : String(r);
    if (name === 'title' || name.startsWith('aria-')) ctx.say(s);
    attrs.push(` ${name}="${esc(s)}"`);
  }
  if (VOID.has(part.tag)) return `<${part.tag}${attrs.join('')}>`;
  const inner = part.text !== undefined ? drawText(resolve(part.text, scope, ctx), scope, ctx)
    : part.children ? drawParts(part.children, scope, ctx)
      : part.slot !== undefined ? drawContent(resolve(part.slot, scope, ctx), scope, ctx) : '';
  return `<${part.tag}${attrs.join('')}>${inner}</${part.tag}>`;
}

/** One of the app's glyphs, by name, in its size class. @param {any} part @param {Scope} scope @param {Ctx} ctx */
function drawIcon(part, scope, ctx) {
  const name = resolve(part.icon, scope, ctx);
  if (name === undefined) return '';
  if (typeof name !== 'string' || !ctx.L.iconNames?.includes(name)) { ctx.finding(`icon ${String(name)}: no glyph is named that`); return ''; }
  const size = part.size ? ctx.L.layer.icons.sizes[part.size] : '';
  return String(ctx.L.icon?.(name, size || undefined) ?? '');
}

/** A product's mark or a painted tile: the retained PNG of an artwork asset the infographic layer's catalogs hold. @param {any} part @param {Scope} scope @param {Ctx} ctx */
function drawMark(part, scope, ctx) {
  const asset = resolve(part.mark, scope, ctx);
  if (asset === undefined) return '';
  const src = ctx.F ? ctx.F.markOf(String(asset)) : null;
  if (!src) { ctx.finding(`mark ${String(asset)}: no artwork catalog the infographic layer reads has it`); return ''; }
  return `<img class="${part.size === 'tile' ? 'ws-tile' : 'ws-mark'}" src="${esc(src)}" alt="" loading="lazy">`;
}

/**
 * Lines of source as the Learning Studio's reader draws them (src/views/workbench/learning.js editor): numbered from the first, each token in its role's
 * class, the indentation drawn with guides at the language's tab stops, a break opportunity after the punctuation a line may wrap at. The classes are the
 * layer's (data/layer.json code); the grammar is the language's (policy/learning-source).
 * @param {any} code @param {Scope} scope @param {Ctx} ctx
 */
function drawCode(code, scope, ctx) {
  const text = resolve(code.text, scope, ctx), languageId = resolve(code.language, scope, ctx), label = resolve(code.label, scope, ctx), first = Number(resolve(code.first, scope, ctx) ?? 1);
  if (text === undefined || languageId === undefined) return '';
  const source = text instanceof Rich ? text.text : String(text);
  /** @type {any} */
  let language;
  try { language = ctx.L.languageById?.(String(languageId)); } catch { language = undefined; }
  if (!language) { ctx.finding(`code: no source language is named ${String(languageId)}`); return ''; }
  const C = ctx.L.layer.code;
  const className = (/** @type {string} */ t, /** @type {Record<string, unknown>} */ v) => t.replace(/\{(role|n)\}/g, (m, k) => String(v[k]));
  /** @type {{ role: string, text: string }[][]} */
  const lines = language.classify(source);
  const drawn = lines.map((tokens, i) => {
    const n = first + i, line = tokens.map((t) => t.text).join(''), indent = /^[ \t]*/.exec(line)?.[0] ?? '';
    const width = Math.min(C.maxIndent, indent.length - (indent.length % 2));
    ctx.say(String(n));
    ctx.say(line);
    let offset = 0;
    const spans = tokens.map(({ role, text: t }) => {
      const start = offset;
      offset += t.length;
      if (offset <= indent.length) return '';
      const value = t.slice(Math.max(0, indent.length - start));
      if (!role) return esc(value);
      return `<span class="${className(C.role, { role })}">${esc(value)}</span>${role === 'punctuation' && value.length === 1 && C.breakAfter.includes(value) ? '<wbr>' : ''}`;
    }).join('');
    return `<span class="${C.line}"><span class="${C.number}" aria-hidden="true">${n}</span><span class="${C.text} ${className(C.indentWidth, { n: width })} ${className(C.tab, { n: language.tabWidth })}">${indent ? `<span class="${C.indent}">${indent}</span>` : ''}${spans}</span></span>`;
  }).join('');
  const aria = label === undefined ? '' : ` aria-label="${esc(wordsOf(label))}"`;
  if (label !== undefined) ctx.say(wordsOf(label));
  return `<pre tabindex="0"${aria} data-wb-ls-language="${esc(language.id)}"><code>${drawn}</code></pre>`;
}

/** A diagram's own title, read where it lives. @param {Ctx} ctx @param {string} id */
function diagramTitle(ctx, id) {
  if (!ctx.titles.has(id)) ctx.titles.set(id, ctx.L.read(`${ctx.L.layer.diagrams}/${id}.json`).title);
  return /** @type {string} */ (ctx.titles.get(id));
}

/**
 * A figure of the infographic layer, by reference: that layer's own page of a Reveal flow in a layout, of an infographic or of a sheet, embedded in a
 * frame of the figure's own shape (a spacer in the canvas's proportions, the bar's share added), in this page's theme, on the trace and the flows
 * asked for, playing when asked. With overrides, the figure is the workspace's own, derived from the infographic by reference (scripts/figures.mjs),
 * and its address carries the page's inputs so it is drawn from the same situation. Nothing of the figure is copied here.
 * @param {any} fig @param {Scope} scope @param {Ctx} ctx
 */
function drawFigure(fig, scope, ctx) {
  const at = (/** @type {string} */ k) => resolve(fig[k], scope, ctx);
  const diagram = at('diagram'), infographic = at('infographic'), sheet = at('sheet');
  /** @type {'diagram' | 'infographic' | 'sheet' | null} */
  const kind = diagram !== undefined ? 'diagram' : infographic !== undefined ? 'infographic' : sheet !== undefined ? 'sheet' : null;
  if (!kind) { ctx.finding('figure: names no diagram, infographic or sheet'); return ''; }
  const ref = kind === 'diagram' ? diagram : kind === 'infographic' ? infographic : sheet;
  if (typeof ref !== 'string') { ctx.finding(`figure: ${JSON.stringify(ref)} is no ${kind}'s id`); return ''; }
  const layout = kind === 'diagram' ? String(at('layout') ?? ctx.L.layer.figures.default) : undefined;
  const trace = at('trace'), flows = at('flows'), view = at('view'), play = has(at('play')), given = at('title'), named = at('id');
  const things = fig.things === undefined ? undefined : resolveData(fig.things, scope, ctx);
  if (things !== undefined && !(Array.isArray(things) && things.every((t) => t && typeof t === 'object' && typeof t.id === 'string'))) { ctx.finding('figure: its things are not a list of things, each with an id'); return ''; }
  const without = resolveData(fig.without, scope, ctx);
  if (without !== undefined && (kind !== 'infographic' || !Array.isArray(without) || !without.every((id) => typeof id === 'string'))) { ctx.finding('figure: without must name things or links of an infographic'); return ''; }
  const G = ctx.F?.G;
  if (kind === 'diagram' && !ctx.L.diagrams.has(ref)) { ctx.finding(`figure: no diagram is named ${ref} in ${ctx.L.layer.diagrams}`); return ''; }
  const info = kind === 'infographic' && ctx.F ? ctx.F.infographicOf(ref) : null;
  if (kind === 'infographic' && ctx.F && !info) { ctx.finding(`figure: the infographic layer has no infographic ${ref}, and no Reveal flow is laid out under that name (<diagram>--<layout>)`); return ''; }
  if (kind === 'sheet' && G && !G.sheets[ref]) { ctx.finding(`figure: the infographic layer has no sheet ${ref}`); return ''; }
  if (things !== undefined && kind !== 'infographic') { ctx.finding(`figure ${ref}: only an infographic's things can be overridden`); return ''; }
  if (flows !== undefined && flows !== 'all' && flows !== 'one') { ctx.finding(`figure ${ref}: flows is all or one, not ${JSON.stringify(flows)}`); return ''; }
  if (view !== undefined && view !== 'flat' && view !== 'spatial') { ctx.finding(`figure ${ref}: unknown view ${JSON.stringify(view)}`); return ''; }
  const id = typeof named === 'string' ? named : `figure-${ctx.figures.length + 1}`;
  if (ctx.figures.some((f) => f.id === id)) ctx.finding(`figure ${id}: two figures of the page are named ${id}`);
  const flowOf = kind === 'infographic' ? /^(.+)--[a-z0-9-]+$/.exec(ref) : null;
  const title = given !== undefined ? wordsOf(given) : kind === 'diagram' ? diagramTitle(ctx, ref) : kind === 'sheet' ? String(G?.sheets[ref]?.title ?? ref) : String(info?.doc.title ?? (flowOf && ctx.L.diagrams.has(flowOf[1]) ? diagramTitle(ctx, flowOf[1]) : ref));
  ctx.say(title);
  const size = ctx.F ? ctx.F.sizeOf({ kind, ref, layout }) : null;
  const params = new URLSearchParams();
  if (kind === 'diagram') params.set('layout', /** @type {string} */ (layout));
  if (trace !== undefined) params.set('trace', String(trace));
  if (view) params.set('view', view);
  if (flows !== undefined) params.set('flows', String(flows));
  if (play) { params.set('t', '0'); params.set('play', ''); }
  params.set('theme', ctx.theme);
  const Fg = ctx.L.layer.figures;
  let src;
  if (kind === 'diagram') src = `${Fg.flows}${encodeURIComponent(ref)}?${params}&embed`;
  else if (things?.length || without?.length) { for (const [k, v] of Object.entries(ctx.query)) params.set(k, v); src = `${Fg.derived}${encodeURIComponent(ctx.id)}/${encodeURIComponent(id)}?${params}&embed`; }
  else src = `${kind === 'sheet' ? Fg.sheets : Fg.infographics}${encodeURIComponent(ref)}?${params}&embed`;
  // A figure carries the workspace's run, so a world the figure stands (an infographic's) plays the situation's own run.
  const placed = { id, kind, ref, ...(layout ? { layout } : {}), ...(trace !== undefined ? { trace: String(trace) } : {}), ...(flows !== undefined ? { flows: String(flows) } : {}), ...(view ? { view } : {}), play, ...(things && things.length ? { things } : {}), ...(without?.length ? { without } : {}), ...(ctx.simulation ? { simulation: ctx.simulation } : {}), title, size };
  ctx.figures.push(placed);
  if (ctx.F?.render) return String(ctx.F.render(placed, { theme: ctx.theme, query: ctx.query }));
  const [W, H] = size ?? [16, 9], h = Math.round(H + W * Fg.bar);
  return `<div class="ws-figure-frame"><svg class="ws-figure-space" viewBox="0 0 ${W} ${h}" aria-hidden="true" focusable="false"></svg><iframe class="ws-figure-embed" src="${esc(src)}" title="${esc(title)}" loading="lazy"></iframe></div>`;
}

/**
 * The situation as set: each input's value from the page's address (a number clamped to its range and rounded to its step, a choice among its options,
 * a switch on or off), else its default; the controls, one record per input with its value, which the controls block draws (@controls); and the same records by the
 * input's name (@control/<name>), for a block that draws one control of its own.
 * Each record says its basis when the caller can (basisFor: the basis a kind of value rests on, given what it declares).
 * @param {Record<string, any>} decl @param {Record<string, string>} given @param {(kind: string, declared: string | undefined) => Record<string, any>} [basisFor]
 */
export function inputsOf(decl, given, basisFor = (kind, declared) => basisFields(undefined, kind, declared)) {
  /** @type {Record<string, number | string | boolean>} */
  const values = {};
  /** @type {any[]} */
  const controls = [];
  /** @type {Record<string, any>} */
  const control = {};
  for (const [name, d] of Object.entries(decl)) {
    /** @type {number | string | boolean} */
    let v;
    if (d.kind === 'switch') {
      // The address carries on or off (a hidden off under the checkbox's on, so unchecked is said too); absent: the default.
      v = given[name] === undefined || given[name] === '' ? Boolean(d.default) : given[name] === 'on';
    } else if (d.kind === 'number') {
      const n = Number(given[name]);
      let x = given[name] !== undefined && given[name] !== '' && Number.isFinite(n) ? n : Number(d.default);
      // Held to its max when the situation has one; a count with only a reach (stores, regions, partners, units) has no most.
      x = Math.max(d.min, x);
      if (d.max !== undefined) x = Math.min(d.max, x);
      if (d.step) { const decimals = (String(d.step).split('.')[1] ?? '').length; x = Number((Math.round(x / d.step) * d.step).toFixed(decimals)); }
      v = x;
    } else {
      v = d.options.some((/** @type {any} */ o) => o.id === given[name]) ? given[name] : d.default;
    }
    values[name] = v;
    control[name] = record({
      // A number with a max is set by its range; one with a reach by a number field (any value from min up), the range reaching that far beside it.
      name, label: d.label, kind: d.kind, number: d.kind === 'number', bounded: d.kind === 'number' && d.max !== undefined, open: d.kind === 'number' && d.max === undefined,
      choice: d.kind === 'choice', switch: d.kind === 'switch', value: v, min: d.min, max: d.max ?? d.reach, step: d.step ?? 1, unit: d.unit, about: d.about, glyph: d.glyph, picture: d.picture,
      on: d.on, off: d.off, state: d.kind === 'switch' ? (v ? d.on : d.off) : undefined, ...basisFor('input', d.basis),
      options: d.kind === 'choice' ? d.options.map((/** @type {any} */ o) => record({ id: o.id, label: o.label, selected: o.id === v })) : undefined,
    });
    controls.push(control[name]);
  }
  return { values, controls, control };
}

/**
 * The math, the decisions, the signals and what is derived, from the situation, in that order: each formula evaluated over the inputs and what came
 * before it (scripts/math.mjs); each decision the first of its options whose condition holds (the suggestion), its words with the numbers that decided
 * it, and, where the person picked another of its candidates (choose-<decision> on the page's address), that pick in use beside the suggestion; each
 * signal generated from its level and shape (scripts/signals.mjs), its statistics named in a formula as {<signal>-now}, -min, -max, -mean, -p95, -sum,
 * -change and -change-share; and each derived value a formula over all of it. Every number the math and the derived values come to stands in @facts
 * too, a record with its label, unit, digits and the words it is written with.
 * @param {any} ws @param {Record<string, number | string | boolean>} values @param {Ctx} ctx @param {Record<string, string>} given
 */
function derive(ws, values, ctx, given) {
  /** @type {Record<string, number>} */
  const math = {};
  /** @type {Record<string, string>} */
  const picks = {};
  /** @type {Record<string, any>} */
  const decisions = {};
  /** @type {Record<string, any>} */
  let signals = {};
  /** @type {Record<string, number>} */
  const derived = {};
  /** A decision's own value, named {<decision>-<member>} (a sampling step the telemetry decision carries). @param {string} name */
  const extra = (name) => { for (const d of Object.keys(decisions)) if (name.startsWith(`${d}-`)) { const v = decisions[d][name.slice(d.length + 1)]; if (['number', 'string', 'boolean'].includes(typeof v)) return v; } return undefined; };
  const at = (/** @type {string} */ name) => (name in values ? values[name] : name in math ? math[name] : name in picks ? picks[name] : name in derived ? derived[name] : statOf(signals, name) ?? extra(name));
  const candidateOf = candidateFinder(ws, ctx.L);
  /** A result: its formula over what is ready. @param {string} name @param {any} m */
  const evalMath = (name, m) => {
    try {
      const v = evaluate(m.is, at);
      if (typeof v !== 'number' || !Number.isFinite(v)) { ctx.finding(`math ${name}: ${m.is} comes to ${JSON.stringify(v)}, not a number`); math[name] = 0; } else math[name] = v;
    } catch (e) { ctx.finding(`math ${name}: ${/** @type {Error} */ (e).message}`); math[name] = 0; }
  };
  /** A decision's words, with the numbers that decided it: {name} says an input's or a result's value as the page writes it. @param {string} t */
  const fillNames = (t) => t.replace(/\{([a-z][a-z0-9-]*)\}/g, (m, n) => {
    if (n in values) { const d = ws.inputs[n], v = values[n]; return typeof v === 'number' ? format(v, (String(d.step ?? 1).split('.')[1] ?? '').length) : typeof v === 'boolean' ? (v ? d.on : d.off) : String(d.options.find((/** @type {any} */ o) => o.id === v)?.label ?? v); }
    if (n in math) return format(math[n], ws.math[n].digits ?? 0);
    if (n in picks) return picks[n];
    if (n in derived) return format(derived[n], ws.derived[n].digits ?? 0);
    const stat = statOf(signals, n);
    if (stat !== undefined) return format(stat, signals[n.replace(/-(now|min|max|mean|p95|sum|change|change-share)$/, '')]?.digits ?? 1);
    const x = extra(n);
    if (x !== undefined) return String(x);
    ctx.finding(`{${n}}: nothing is named ${n} among the inputs, the math, the decisions, the derived values and the signals`);
    return m;
  });
  /** A decision: the first of its options whose condition holds, the pick, the person's choice, its words and the pick's values. @param {string} name @param {any} d */
  const evalDecision = (name, d) => {
    /** @type {any} */
    let chosen = null;
    for (const o of d.options) {
      if (o.when === undefined) { chosen = o; break; }
      try { if (truthy(evaluate(o.when, at))) { chosen = o; break; } } catch (e) { ctx.finding(`decision ${name}: ${/** @type {Error} */ (e).message}`); }
    }
    if (!chosen) { ctx.finding(`decision ${name}: no option holds, and none is the last word (an option without when)`); return; }
    const { when, pick: suggested, ...rest } = chosen;
    /** @type {string[]} */
    const candidates = d.candidates ?? [...new Set(d.options.map((/** @type {any} */ o) => o.pick))];
    const asked = given[`choose-${name}`], override = asked !== undefined && asked !== '' && candidates.includes(asked) ? asked : undefined;
    const pick = override ?? suggested;
    // Chosen is the person's pick over the suggestion: asking for the suggestion is no choice over it.
    picks[name] = pick;
    if (override) ctx.query[`choose-${name}`] = override;
    /** @type {Record<string, any>} */
    const words = {};
    for (const [k, v] of Object.entries(rest)) words[k] = typeof v === 'string' ? fillNames(v) : v;
    // The picked candidate's own values (the catalog's) stand in formulas as {<decision>-<name>}, over the option's, so a candidate the person chose
    // changes the math and the signals as the suggested one would.
    const own = candidateOf(pick)?.values ?? {};
    // The assessment's fields stand declared and empty until the signals are generated (assess, below), so a formula that names a decision's count
    // ({compute-unsupported}) reads nothing wrong while the math is evaluated.
    decisions[name] = record({
      name, label: d.label, about: d.about, pick, suggested, chosen: override !== undefined && override !== suggested, configurable: candidates.length > 1,
      candidates: candidates.map((id) => record({ id, selected: id === override })), ...words, ...own, ...assessedAs(d, undefined), ...basisFields(ctx.L, 'decision', d.basis),
    });
  };
  /**
   * The decision's assessment of its pick, every field declared: the six questions, the reason it is selected, the assumptions it rests on (each holds,
   * fails, or is unverified when no formula can check it) and the thresholds that would reopen it (each reached or not), with how many do not hold.
   * @param {any} d @param {any} a the assessment of the pick, if there is one
   */
  const assessedAs = (d, a) => {
    const states = ctx.L.words.assessment ?? {};
    const item = (/** @type {string} */ state, /** @type {string} */ words) => record({ words: fillNames(words), state, 'state-word': states[state] });
    const holds = (/** @type {string} */ f) => { try { return truthy(evaluate(f, at)); } catch (e) { ctx.finding(`decision ${d.label}: assessment: ${/** @type {Error} */ (e).message}`); return undefined; } };
    const assumes = (a?.assumes ?? []).map((/** @type {any} */ x) => { const ok = x.holds === undefined ? undefined : holds(x.holds); return item(ok === undefined ? 'unverified' : ok ? 'holds' : 'fails', x.words); });
    const reconsider = (a?.reconsider ?? []).map((/** @type {any} */ x) => { const hit = holds(x.when); return item(hit ? 'reached' : 'not-reached', x.words); });
    const not = [...assumes.filter((/** @type {any} */ x) => x.state === 'fails'), ...reconsider.filter((/** @type {any} */ x) => x.state === 'reached')];
    const say = (/** @type {string | undefined} */ t) => (t === undefined ? undefined : fillNames(t));
    return {
      requirement: say(a?.requirement), envelope: say(a?.envelope), operability: say(a?.operability), cost: say(a?.cost), 'selected-because': say(a?.because),
      assumes, reconsider, unsupported: not.length, 'unsupported-list': not, unverified: assumes.filter((/** @type {any} */ x) => x.state === 'unverified').length,
    };
  };
  /** Each decision held to its assessment of the pick, now that the signals are generated and before the derived values are. */
  const assess = () => {
    for (const [name, d] of Object.entries(/** @type {Record<string, any>} */ (ws.decisions ?? {}))) {
      const rec = decisions[name];
      if (!rec) continue;
      for (const key of Object.keys(d.assessment ?? {})) if (!rec.candidates.some((/** @type {any} */ c) => c.id === key)) ctx.finding(`decision ${name}: its assessment names ${key}, which is no candidate of it`);
      decisions[name] = record({ ...rec, ...assessedAs(d, d.assessment?.[rec.pick]) });
    }
  };
  // The math and the decisions, each evaluated once everything its formulas name is ready, whatever order they are written in: a result may read a
  // decision's value ({scaling-factor}) and a decision may read a result ({requests}). What names each other round and round is a finding, and is
  // evaluated as written.
  const mathNames = Object.keys(ws.math ?? {}), decisionNames = Object.keys(ws.decisions ?? {});
  const needs = (/** @type {string} */ f) => [...String(f).matchAll(/\{([a-z][a-z0-9-]*)\}/g)].map((m) => m[1]).map((n) => (mathNames.includes(n) ? `math:${n}` : decisionNames.includes(n) ? `decision:${n}` : decisionNames.find((d) => n.startsWith(`${d}-`)) ? `decision:${decisionNames.find((d) => n.startsWith(`${d}-`))}` : null)).filter((x) => x !== null);
  const pending = [
    ...mathNames.map((name) => ({ key: `math:${name}`, name, deps: needs(ws.math[name].is), run: () => evalMath(name, ws.math[name]) })),
    ...decisionNames.map((name) => ({ key: `decision:${name}`, name, deps: ws.decisions[name].options.flatMap((/** @type {any} */ o) => (o.when === undefined ? [] : needs(o.when))), run: () => evalDecision(name, ws.decisions[name]) })),
  ];
  const done = new Set();
  while (pending.length) {
    const i = pending.findIndex((p) => p.deps.every((k) => k === p.key || done.has(k)));
    const next = i >= 0 ? pending.splice(i, 1)[0] : pending.shift();
    if (i < 0 && next) ctx.finding(`${next.key.replace(':', ' ')}: it and what it names name each other round and round; evaluated as written`);
    if (next) { next.run(); done.add(next.key); }
  }
  // The model of the situation's operation the workspace runs, set by the situation: each param a formula over the inputs, the math and the decisions,
  // each word a formula that comes to words. Every view of the situation that plays the model plays this run (the figures of an infographic's world).
  const simulation = ws.simulation ? simulationOf(ws.simulation, at, ctx, ws.signals ?? {}) : null;
  // The signals that run supplies (the simulation's signals, a measure of the model each) are the run's, so the dashboard's tiles, its derived
  // values, its assessments, its remedies, its report and its coach read the run the world plays, never a formula's estimate of it.
  const supply = simulation && ws.simulation.signals ? supplierOf(ws.simulation.signals, simulation, ctx) : undefined;
  // A signal emitted by a decision exists only while that decision's pick emits it, as the catalogs of choices the workspace reads declare
  // (each candidate's signals); the catalog's words stand under the signal's own. One no candidate emits could never exist: a finding.
  /** @type {Record<string, any>} */
  const decl = {};
  for (const [name, s] of Object.entries(/** @type {Record<string, any>} */ (ws.signals ?? {}))) {
    const by = s['emitted-by'];
    if (!by) { decl[name] = s; continue; }
    const d = ws.decisions?.[by];
    if (!d) { ctx.finding(`signal ${name}: emitted by ${by}, which is no decision of the workspace`); decl[name] = { absent: true }; continue; }
    const all = /** @type {string[]} */ (d.candidates ?? [...new Set(d.options.map((/** @type {any} */ o) => o.pick))]);
    if (!all.some((id) => candidateOf(id)?.signals?.[name])) { ctx.finding(`signal ${name}: no candidate of ${by} (${all.join(', ')}) emits it`); decl[name] = { absent: true }; continue; }
    const emitted = candidateOf(picks[by])?.signals?.[name];
    decl[name] = emitted ? { ...emitted, ...s } : { absent: true };
  }
  signals = signalsOf(decl, at, (f) => ctx.finding(f), ctx.L.layer.signals, supply);
  // A signal says what it rests on too; its fields are declared, so a block may ask for them of any signal.
  for (const [name, s] of Object.entries(signals)) {
    if (!s) continue;
    Object.assign(s, basisFields(ctx.L, 'signal', decl[name]?.basis));
    Object.defineProperty(s, '__fields', { value: new Set(Object.keys(s)), enumerable: false });
  }
  assess();
  for (const [name, m] of Object.entries(/** @type {Record<string, any>} */ (ws.derived ?? {}))) {
    try {
      const v = evaluate(m.is, at);
      if (typeof v !== 'number' || !Number.isFinite(v)) { ctx.finding(`derived ${name}: ${m.is} comes to ${JSON.stringify(v)}, not a number`); derived[name] = 0; } else derived[name] = v;
    } catch (e) { ctx.finding(`derived ${name}: ${/** @type {Error} */ (e).message}`); derived[name] = 0; }
  }
  // The remedies: each step whose condition holds, its words with the numbers that decided it; a step without a condition is the last word,
  // said only when no other holds.
  const all = /** @type {any[]} */ (ws.remedies ?? []), held = [];
  for (const r of all.filter((x) => x.when !== undefined)) { try { if (truthy(evaluate(r.when, at))) held.push(r); } catch (e) { ctx.finding(`remedy "${String(r.step).slice(0, 40)}": ${/** @type {Error} */ (e).message}`); } }
  const remedies = (held.length ? held : all.filter((x) => x.when === undefined)).map((r, i) => record({ n: i + 1, step: fillNames(r.step), because: r.because === undefined ? undefined : fillNames(r.because), glyph: r.glyph }));
  /** @type {Record<string, any>} */
  const facts = {};
  for (const [name, m] of Object.entries(/** @type {Record<string, any>} */ (ws.math ?? {}))) facts[name] = record({ name, value: math[name], label: m.label, unit: m.unit, digits: m.digits ?? 0, about: m.about, glyph: m.glyph, formula: m.is, words: format(math[name], m.digits ?? 0), ...basisFields(ctx.L, 'math', m.basis) });
  for (const [name, m] of Object.entries(/** @type {Record<string, any>} */ (ws.derived ?? {}))) facts[name] = record({ name, value: derived[name], label: m.label, unit: m.unit, digits: m.digits ?? 0, about: m.about, glyph: m.glyph, formula: m.is, words: format(derived[name], m.digits ?? 0), ...basisFields(ctx.L, 'derived', m.basis) });
  return { math, decisions, signals, derived, facts, decl, remedies, simulation };
}

/**
 * The run a workspace's situation sets (its simulation: the model's file and a formula for each param it sets): the model read where it lives, and
 * each param and word evaluated over what is ready. A param the model does not declare, or a formula that fails, is a finding and is left out, so the
 * model's own default stands for it; so is a signal the run supplies that the workspace does not declare, or by a measure the model does not have.
 * @param {{ file: string, params: Record<string, string>, words?: Record<string, string>, signals?: Record<string, { measure: string }> }} sim
 * @param {(name: string) => any} at @param {Ctx} ctx @param {Record<string, any>} declaredSignals the workspace's signals
 * @returns {{ file: string, params: Record<string, number | string | boolean>, words: Record<string, string> }}
 */
function simulationOf(sim, at, ctx, declaredSignals) {
  /** @type {any} */
  let declared = null;
  try { declared = ctx.L.read(sim.file); } catch (e) { ctx.finding(`simulation: ${sim.file} cannot be read: ${/** @type {Error} */ (e).message}`); }
  /** @type {Record<string, number | string | boolean>} */
  const params = {};
  /** @type {Record<string, string>} */
  const words = {};
  for (const [name, f] of Object.entries(sim.params)) {
    if (declared && !Object.hasOwn(declared.params ?? {}, name)) { ctx.finding(`simulation param ${name}: ${sim.file} declares no param ${name}`); continue; }
    try { params[name] = evaluate(f, at); } catch (e) { ctx.finding(`simulation param ${name}: ${/** @type {Error} */ (e).message}`); }
  }
  for (const [name, f] of Object.entries(sim.words ?? {})) { try { words[name] = String(evaluate(f, at)); } catch (e) { ctx.finding(`simulation words ${name}: ${/** @type {Error} */ (e).message}`); } }
  for (const [name, s] of Object.entries(sim.signals ?? {})) {
    if (!Object.hasOwn(declaredSignals, name)) ctx.finding(`simulation signal ${name}: the workspace declares no signal ${name}`);
    if (declared && !Object.hasOwn(declared.measures ?? {}, s.measure)) ctx.finding(`simulation signal ${name}: ${sim.file} measures no ${s.measure}`);
  }
  return { file: sim.file, params, words };
}

/**
 * What the run of a situation supplies for the signals its simulation names: the model run at the situation's params (the same run the world
 * plays; runModel keeps the last, so the renders of one situation run it once), and for a signal its measure on the signal's own grid, which ends at
 * the signal's end hour on the run's last day. A signal whose end is not the run's is a finding; a measure the run cannot take at this situation (a
 * stage it does not stand) supplies nothing, and the signal stays the situation's formula.
 * @param {Record<string, { measure: string }>} map @param {{ file: string, params: Record<string, any> }} simulation @param {Ctx} ctx
 * @returns {((name: string, grid: { span: number, step: number, end: number, n: number }) => any) | undefined}
 */
function supplierOf(map, simulation, ctx) {
  const got = runModel(simulation.file, simulation.params);
  if (!got.run) { for (const f of got.R.found) ctx.finding(`simulation: ${f}`); return undefined; }
  const { R, run } = got, day = Math.floor(R.time.end / 86400) * 86400;
  return (name, g) => {
    const id = map[name]?.measure, m = id ? R.measures[id] : undefined;
    if (!m) return undefined;
    if (day + g.end * 3600 !== R.time.end) ctx.finding(`simulation signal ${name}: it ends at ${g.end}:00 and the run at ${(R.time.end - day) / 3600}:00`);
    const step = g.step * 60, end = day + g.end * 3600, x = measureOf(run, m, { from: end - g.n * step, step, n: g.n });
    return x ? { ...x, measure: id, label: m.label } : undefined;
  };
}

/** The candidates of the catalogs of choices a workspace reads, by id. @param {any} ws @param {import('./bindings.js').Layer} L */
function candidateFinder(ws, L) {
  const dirs = /** @type {string[]} */ ([].concat(L.layer.choices ?? []));
  const catalogs = Object.values(/** @type {Record<string, any>} */ (ws.reads ?? {})).filter((r) => dirs.some((dir) => r.file?.startsWith(`${dir}/`))).map((r) => L.choices[path.basename(r.file, '.json')]).filter(Boolean);
  return (/** @type {string} */ id) => catalogs.map((c) => c.candidates[id]).find(Boolean);
}

/**
 * The workspace as it stands with the situation it names (situation: { file }, another workspace, read where it lives): that one's reads, vars, inputs,
 * math, decisions, signals and derived values first, this one's laid over them by name. A dashboard so reads the same situation as the page it watches
 * and declares only what is its own; nothing is copied, and the file is read each time the page is built.
 * @param {import('./bindings.js').Layer} L @param {any} ws @param {string[]} [seen] @returns {{ ws: any, found: string[] }}
 */
export function effective(L, ws, seen = []) {
  if (!ws?.situation) return { ws, found: [] };
  const file = ws.situation.file;
  if (seen.includes(file)) return { ws, found: [`situation: ${file} names itself, through ${seen.join(', ')}`] };
  /** @type {any} */
  let base;
  try { base = L.read(file); } catch (e) { return { ws, found: [`situation: ${file} cannot be read: ${/** @type {Error} */ (e).message}`] }; }
  const problems = L.checkWorkspace(base, file);
  if (problems.length) return { ws, found: problems };
  const inner = effective(L, base, [...seen, file]);
  const over = (/** @type {string} */ k) => { const o = { ...(inner.ws[k] ?? {}), ...(ws[k] ?? {}) }; return Object.keys(o).length ? o : undefined; };
  const merged = { ...ws };
  for (const k of ['reads', 'vars', 'inputs', 'math', 'decisions', 'signals', 'derived']) { const o = over(k); if (o) merged[k] = o; else delete merged[k]; }
  return { ws: merged, found: inner.found };
}

/**
 * What the values a view draws rest on (@bases): for each basis the policy lists, in its order, the values the view refers to itself that rest on it,
 * each with its own label and its own words. Nothing for a block that is no view, or draws nothing that has a basis.
 * @param {import('./bindings.js').Layer} L @param {any} ws @param {{ decl: Record<string, any>, signals: Record<string, any>, decisions: Record<string, any> }} drawn @param {Map<any, string[]>} drawnBy
 */
function basesOf(L, ws, drawn, drawnBy) {
  const P = L.layer.basis, W = L.words.basis;
  return (/** @type {any} */ inst) => {
    const nodes = drawnBy.get(inst);
    if (!P?.kinds || !nodes?.length) return undefined;
    /** @type {Map<string, any[]>} */
    const groups = new Map(Object.keys(P.kinds).map((k) => [k, []]));
    for (const node of nodes) {
      const [kind, name] = node.split(':');
      /** @type {{ label?: string, about?: any, basis?: string } | undefined} */
      let thing;
      if (kind === 'input' && ws.inputs?.[name]) thing = { label: ws.inputs[name].label, about: ws.inputs[name].about, basis: basisFields(L, 'input', ws.inputs[name].basis).basis };
      else if ((kind === 'math' || kind === 'derived') && ws[kind]?.[name]) thing = { label: ws[kind][name].label, about: ws[kind][name].about, basis: basisFields(L, kind, ws[kind][name].basis).basis };
      else if (kind === 'signal' && drawn.signals[name]) thing = { label: drawn.signals[name].label, about: drawn.decl[name]?.about, basis: drawn.signals[name].basis };
      else if (kind === 'decision' && drawn.decisions[name]) thing = { label: drawn.decisions[name].label, about: drawn.decisions[name].about, basis: drawn.decisions[name].basis };
      if (thing?.basis !== undefined && groups.has(thing.basis)) /** @type {any[]} */ (groups.get(thing.basis)).push(record({ label: thing.label ?? name, about: thing.about }));
    }
    const out = [...groups].filter(([, items]) => items.length).map(([basis, items]) => record({ basis, word: W?.[basis]?.word, glyph: P.kinds[basis], about: W?.[basis]?.about, items }));
    return out.length ? out : undefined;
  };
}

/**
 * A workspace drawn: its blocks, in order, in a scope of what it reads, its vars, @app (the workbench's address), the situation as set (@inputs, with
 * @controls for the controls block and @control/<name> for one control), the math (@math), the decisions (@decisions), the signals (@signals), the
 * derived values (@derived) and the facts (@facts: each number of the math and the derived values with its label, unit and words).
 * @param {import('./bindings.js').Layer} L @param {string} id @param {{ theme?: string, inputs?: Record<string, string>, figures?: any, recordsOnly?: boolean, workspaceHref?: string }} [options]
 */
export function renderWorkspace(L, id, options = {}) {
  const theme = options.theme ?? L.layer.themes.default;
  /** @type {Ctx} */
  const ctx = {
    L, id, theme, F: options.figures ?? null, query: {}, words: new Set(), findings: [], figures: [], blocks: 0, titles: new Map(), reachedBy: new Map(), basesOf: () => undefined,
    say(s) { if (s !== undefined && s !== null && String(s) !== '') this.words.add(String(s)); },
    finding(f) { if (!this.findings.includes(f)) this.findings.push(f); },
  };
  const { ws, found: inherited } = effective(L, L.workspaces[id]);
  for (const f of inherited) ctx.finding(f);
  const { sources, found } = readsOf(L, ws);
  for (const f of found) ctx.finding(f);
  const names = new Map(Object.entries(sources));
  for (const [k, v] of Object.entries(/** @type {Record<string, any>} */ (ws.vars ?? {}))) {
    if (names.has(k)) ctx.finding(`vars ${k}: a read is already named ${k}`);
    names.set(k, v);
  }
  for (const k of ['app', 'inputs', 'controls', 'control', 'math', 'decisions', 'signals', 'derived', 'facts', 'impact', 'remedies', 'query', 'workspace']) if (names.has(k)) ctx.finding(`${k} is the layer's own name; a read or var may not take it`);
  names.set('app', L.layer.app);
  const { values, controls, control } = inputsOf(ws.inputs ?? {}, options.inputs ?? {}, (kind, declared) => basisFields(L, kind, declared));
  for (const [k, v] of Object.entries(values)) if (options.inputs?.[k] !== undefined) ctx.query[k] = typeof v === 'boolean' ? (v ? 'on' : 'off') : String(v);
  const { math, decisions, signals, derived, facts, decl, remedies, simulation } = derive(ws, values, ctx, options.inputs ?? {});
  ctx.simulation = simulation;
  names.set('inputs', record(values));
  names.set('controls', controls.filter((c) => ws.inputs[c.name].placement !== 'inline'));
  names.set('control', record(control));
  names.set('math', record(math));
  names.set('decisions', decisions);
  names.set('signals', record(signals));
  names.set('derived', record(derived));
  names.set('facts', record(facts));
  // The remedies whose conditions hold (@remedies), the workspace's id (@workspace) and the situation as the address carries it (@query: ?stores=…
  // or nothing), so a block links to the page's own report at this situation.
  names.set('remedies', remedies);
  names.set('workspace', options.workspaceHref ?? id);
  names.set('query', Object.keys(ctx.query).length ? `?${new URLSearchParams(ctx.query)}` : '');
  const scope = new Scope(names, null, false);
  // The impact of the situation (@impact): what each input reaches at every level, from the declarations, in this situation (scripts/impact.mjs).
  // A view is a block whose type carries the impact (data-ws-impact among its parts): a tile, a poster.
  const viewTypes = new Set(Object.values(L.blocks).filter((/** @type {any} */ b) => JSON.stringify(b.parts).includes('"data-ws-impact"')).map((/** @type {any} */ b) => b.id));
  const candidateOf = candidateFinder(ws, L);
  const { impact, reachedBy, drawnBy } = impactOf(ws, decl, signals, {
    viaWord: (via) => L.words.via?.[via],
    titleOf: (inst) => { const t = resolve(inst.title ?? inst.id, scope, ctx); return t === undefined ? String(L.blocks[inst.block]?.label ?? inst.block) : wordsOf(t); },
    drawn: (inst) => (inst.when === undefined || has(resolve(inst.when, scope, ctx))) && (inst.unless === undefined || !has(resolve(inst.unless, scope, ctx))),
    isView: (inst) => viewTypes.has(inst.block),
    // A view stands at its own id; a control or a decision where a block type says it stands them (anchors: control-{name}, choice-{name}).
    anchorOf: (kind, key) => {
      if (kind === 'view') { const a = key.id === undefined ? undefined : resolve(key.id, scope, ctx); return a === undefined ? undefined : wordsOf(a); }
      const pattern = Object.values(L.blocks).map((/** @type {any} */ b) => b.anchors?.[kind]).find(Boolean);
      return pattern ? pattern.replace('{name}', key) : undefined;
    },
    // The icon of a thing, as its declaration carries it: an input's painted tile or glyph, a result's or derived value's glyph, the product mark or
    // glyph of a decision's pick, a signal's glyph (the catalog's under its own), a view's glyph.
    iconOf: (kind, key) => {
      if (kind === 'input') return { glyph: ws.inputs?.[key]?.glyph, picture: ws.inputs?.[key]?.picture };
      if (kind === 'math') return { glyph: ws.math?.[key]?.glyph };
      if (kind === 'derived') return { glyph: ws.derived?.[key]?.glyph };
      if (kind === 'decision') { const c = candidateOf(decisions[key]?.pick); return { mark: c?.mark, glyph: c?.glyph }; }
      if (kind === 'signal') return { glyph: decl[key]?.glyph };
      const g = key?.glyph === undefined ? undefined : resolve(key.glyph, scope, ctx);
      return { glyph: g === undefined ? undefined : wordsOf(g) };
    },
    // What a thing indicates now, in words, for an icon's popup: a control's value and purpose; a result's or derived value's value, assumption and
    // formula; a decision's pick with its kind, role and reason, and whether the person chose it; a signal's now, p95, mean and peak, what emits it,
    // its assumption and its level's formula; a view's note.
    detailsOf: (kind, key) => {
      const said = (/** @type {any} */ v) => (v === undefined || v === null ? undefined : wordsOf(v));
      if (kind === 'input') {
        const d = ws.inputs[key], v = values[key];
        return { 'basis-word': basisFields(L, 'input', d.basis)['basis-word'], value: typeof v === 'number' ? format(v, (String(d.step ?? 1).split('.')[1] ?? '').length) : typeof v === 'boolean' ? (v ? d.on : d.off) : String(d.options?.find((/** @type {any} */ o) => o.id === v)?.label ?? v), unit: typeof v === 'number' ? d.unit : undefined, about: d.about };
      }
      if (kind === 'math' || kind === 'derived') { const d = (kind === 'math' ? ws.math : ws.derived)[key]; return { value: facts[key]?.words, unit: d.unit, about: d.about, formula: d.is, 'basis-word': facts[key]?.['basis-word'] }; }
      if (kind === 'decision') {
        const d = decisions[key], c = candidateOf(d?.pick), kinds = Object.assign({}, ...Object.values(L.choices).map((/** @type {any} */ x) => x.kinds));
        return { pick: c?.title, 'kind-word': c ? kinds[c.kind] : undefined, role: c?.role, because: d?.because, 'selected-because': d?.['selected-because'], 'basis-word': d?.['basis-word'], chosen: d?.chosen || undefined, suggested: d?.chosen ? candidateOf(d.suggested)?.title : undefined };
      }
      if (kind === 'signal') {
        const s = signals[key], d = decl[key];
        if (!s) return {};
        // A combined signal's formula is its `is`, each alias written as the signal it stands for ({submissions} + {reads}).
        // A signal the run supplies is the run's measure, and says so; else its formula.
        const formula = s.measure ? fill(L.words.report.measured, { measure: s['measure-label'] }) : d.from ? String(d.is).replace(/\{([a-z][a-z0-9]*)\}/g, (/** @type {string} */ m, /** @type {string} */ a) => (d.from[a] ? `{${d.from[a]}}` : m)) : said(d.level);
        return { 'basis-word': s['basis-word'], value: format(s.now, s.digits), unit: s.unit, about: d.about, formula, p95: format(s.p95, s.digits), mean: format(s.mean, s.digits), max: format(s.max, s.digits), emitted: d['emitted-by'] ? ws.decisions?.[d['emitted-by']]?.label : undefined };
      }
      return { about: key?.note === undefined ? undefined : said(resolve(key.note, scope, ctx)) };
    },
  });
  ctx.reachedBy = reachedBy;
  ctx.basesOf = basesOf(L, ws, { decl, signals, decisions }, drawnBy);
  names.set('impact', impact);
  const t = ws.title === undefined ? id : resolve(ws.title, scope, ctx);
  const title = t === undefined ? id : wordsOf(t);
  ctx.say(title);
  const top = options.recordsOnly ? '' : drawContent(new Content((ws.top ?? []).map((/** @type {any} */ b) => new BlockRef(b, scope))), scope, ctx);
  const html = options.recordsOnly ? '' : drawContent(new Content(ws.blocks.map((/** @type {any} */ b) => new BlockRef(b, scope))), scope, ctx);
  // The side panels: each its title, how it opens, and its blocks drawn in the same scope.
  /** @type {Record<string, { title: string, open: boolean, html: string }>} */
  const panels = {};
  for (const [side, p] of Object.entries(/** @type {Record<string, any>} */ (options.recordsOnly ? {} : ws.panels ?? {}))) {
    const pt = resolve(p.title, scope, ctx), panelTitle = pt === undefined ? side : wordsOf(pt);
    ctx.say(panelTitle);
    ctx.say(fill(L.words.resize, { panel: panelTitle }));
    panels[side] = { title: panelTitle, open: p.open ?? true, html: drawContent(new Content(p.blocks.map((/** @type {any} */ b) => new BlockRef(b, scope))), scope, ctx) };
  }
  // The page is a form when there is anything to set: an input, or a decision with more than one candidate.
  const form = Object.keys(ws.inputs ?? {}).length > 0 || Object.values(decisions).some((d) => d.configurable);
  return {
    top, html, panels, form, title, words: ctx.words, findings: ctx.findings, figures: ctx.figures, blocks: ctx.blocks, values, query: ctx.query, impact, simulation,
    // The data behind the page, for the report (scripts/report.mjs): the same records the blocks drew.
    data: { controls, decisions, facts, signals, derived, decl, remedies, impact, mathNames: Object.keys(ws.math ?? {}), derivedNames: Object.keys(ws.derived ?? {}) },
  };
}

/**
 * Every way a workspace breaks its contract or draws what is not there, in every theme, at the situation given (default: its inputs' defaults): the
 * checks an agent loop would hold a model's workspace to.
 * @param {import('./bindings.js').Layer} L @param {string} id @param {{ figures?: any, inputs?: Record<string, string> }} [options]
 */
export function problems(L, id, options = {}) {
  const ws = L.workspaces[id];
  if (!ws) return [`no workspace is named ${id}`];
  const problems = L.checkWorkspace(ws, `${L.layer.workspaces}/${id}.json`);
  if (problems.length) return problems;
  /** @type {string[]} */
  const found = [...effective(L, ws).found];
  if (found.length) return found.map((f) => `${L.layer.workspaces}/${id}.json: ${f}`);
  if (ws.theme && !L.layer.themes.list.some((/** @type {any} */ t) => t.id === ws.theme)) found.push(`${id}: no theme is named ${ws.theme}`);
  for (const t of L.layer.themes.list) for (const f of renderWorkspace(L, id, { theme: t.id, inputs: options.inputs, figures: options.figures }).findings) if (!found.includes(f)) found.push(f);
  return found.map((f) => `${L.layer.workspaces}/${id}.json: ${f}`);
}
