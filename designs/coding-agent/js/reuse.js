// @ts-check
/**
 * What a line about a codebase whose members become capabilities opens onto (a repository of data/repos with replace, read by
 * js/reading.js): the graph of files the code the engineer starts from imports, and every member of them weighed by what it does
 * (data/transform.json effects and verdicts); the members a capability stands in for, replaced by calls of their capabilities
 * (js/replace.js); and the codebase's own tests, run on its code as it is and as replaced (scripts/code-run.mjs). Icons are the guides:
 * each verdict, effect and module is drawn by its glyph, and says what it stands for in a popup on hover or focus. Each answers its first
 * question and offers its relations, as js/inspect.js draws them. Nothing here names a language, a file or a capability. Pure.
 *
 *   REUSE_KINDS            the kinds this module answers for
 *   reuseFacts(o, ctx)     what a line about it says (its words are filled from these)
 *   reuseNode(o, ctx)      the first answer and its relations
 */
import { esc, icon, fill } from './inspect.js';
import { codeOf, sourceOf, languageOf } from './syntax.js';
import { repoOf } from './repo.js';
import { pinsOf } from './group.js';
import { replacedOf } from './replace.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** The kinds this module answers for. */
export const REUSE_KINDS = new Set(['graph', 'members', 'replace', 'tests', 'proposal']);

/** @param {string} id @param {string} word @param {() => any} node */
const rel = (id, word, node) => ({ id, word, node });
const p = (/** @type {string} */ s, cls = '') => `<p class="ca-p${cls ? ` ${cls}` : ''}">${esc(s)}</p>`;
/** @param {[string, string | { html: string }][]} rows */
const kv = (rows) => `<dl class="ca-kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${typeof v === 'string' ? esc(v) : v.html}</dd>`).join('')}</dl>`;
/** @param {string[]} items */
const ul = (items, cls = '') => `<ul class="ca-ul${cls ? ` ${cls}` : ''}">${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
/**
 * A guide: an icon, and the popup that says what it stands for, on hover or keyboard focus.
 * @param {string} glyph @param {string} title @param {string} says @param {string} [inner] drawn beside the icon @param {string} [cls]
 */
const guide = (glyph, title, says, inner = '', cls = '') => `<span class="ca-guide${inner ? ' ca-guide-wide' : ''}${cls ? ` ${cls}` : ''}" tabindex="0">${icon(glyph, 'wb-i-sm')}${inner}<span class="ca-guide-pop" role="tooltip"><b>${esc(title)}</b>${esc(says)}</span></span>`;

/** A file's path inside the repository. @param {any} R @param {string} f */
const inside = (R, f) => f.slice(R.root.length + 1);
/** The unit a file is, as the reader names it: its path inside the repository without its extension. @param {any} R @param {string} f */
const unitOf = (R, f) => inside(R, f).replace(/\.[^./]+$/, '');
/** A member's module and its name. @param {string} key */
const moduleOf = (key) => key.slice(0, key.lastIndexOf('.'));
/** @param {string} key */
const nameOf = (key) => key.slice(key.lastIndexOf('.') + 1);
/** A member as a person reads it: its file's name and its own. @param {string} key */
const short = (key) => `${moduleOf(key).split('/').pop()}.${nameOf(key)}`;
/** @param {any} R @param {any} o */
const revisionOf = (R, o) => (typeof o.revision === 'number' ? o.revision : R.revisions.at(-1).n);

/**
 * The graph of files the start imports: each module at its distance from the start, in the reader's order.
 * @param {any} R @param {any} r the reading
 */
function graphOf(R, r) {
  const start = unitOf(R, `${R.root}/${R.start}`);
  /** @type {Map<string, number>} */
  const depth = new Map([[start, 0]]);
  for (const queue = [start]; queue.length;) {
    const u = /** @type {string} */ (queue.shift());
    for (const v of r.imports[u] ?? []) if (!depth.has(v)) { depth.set(v, /** @type {number} */ (depth.get(u)) + 1); queue.push(v); }
  }
  const fileOf = new Map(Object.keys(R.files).map((f) => [unitOf(R, f), f]));
  const importedBy = (/** @type {string} */ u) => Object.keys(r.imports).filter((x) => depth.has(x) && r.imports[x].includes(u));
  const columns = [...new Set(depth.values())].sort((a, b) => a - b).map((d) => [...depth].filter(([, x]) => x === d).map(([u]) => ({ unit: u, file: fileOf.get(u) ?? '', imports: r.imports[u] ?? [], importedBy: importedBy(u), members: r.members.filter((/** @type {any} */ m) => moduleOf(m.member) === u) })));
  return { start, depth, columns, modules: depth.size };
}

/** The verdicts, in transform.json's order, each with the members it holds. @param {any} D @param {any} r */
const verdictsOf = (D, r) => Object.entries(D.transform.verdicts).map(([id, v]) => ({ id, ...(/** @type {any} */ (v)), members: r.members.filter((/** @type {any} */ m) => m.verdict === id) }));

/** The capability each program makes, by the member it stands in for. @param {any} D @param {any} R */
const programByMember = (D, R) => new Map(R.programs.map((/** @type {string} */ id) => { const e = D.programs[id].entry; return [`${e.class}.${e.member}`, id]; }));

/** Each capability's pin at the repository's last revision: its revision and its circuit's digest. @param {any} D @param {any} R */
export function pinsAt(D, R) {
  const pins = pinsOf(R, R.revisions.at(-1).n);
  return Object.fromEntries(R.programs.map((/** @type {string} */ id) => [id, { revision: pins[id], digest: D.programs[id].built.revisions[pins[id]].digest }]));
}

/** The code with its capabilities standing in, at the last revision (js/replace.js). @param {any} D @param {any} R */
const replacementOf = (D, R) => replacedOf(R, R.readings[R.revisions.at(-1).n], R.files, D.profiles, D.programs, pinsAt(D, R));

/** @param {any} o @param {any} ctx @returns {Record<string, any>} */
export function reuseFacts(o, ctx) {
  const R = repoOf(o, ctx);
  if (!R) return {};
  const D = ctx.D, r = R.readings[revisionOf(R, o)];
  switch (o.kind) {
    case 'graph': {
      const g = graphOf(R, r);
      return { start: R.start.split('/').pop(), direct: g.columns[1]?.length ?? 0, modules: g.modules, files: r.files, members: r.members.length };
    }
    case 'members': {
      const counts = Object.fromEntries(verdictsOf(D, r).map((v) => [v.id, v.members.length]));
      return { members: r.members.length, ...counts };
    }
    case 'replace': {
      const x = replacementOf(D, R);
      return { n: x.changes.length, files: new Set(x.changes.map((c) => c.file)).size, dropped: x.dropped.length, pins: R.replace.pins.split('/').pop(), runner: R.replace.runner.split('/').pop() };
    }
    case 'tests': {
      const t = R.tests;
      if (!t) return {};
      const W = D.surface.reuse.tests, ok = (/** @type {any[]} */ xs) => xs.filter((x) => x.ok).length;
      return { n: t.code.length, code: fill(W.of, { ok: ok(t.code), n: t.code.length }), replaced: fill(W.of, { ok: ok(t.replaced), n: t.replaced.length }), file: t.tests.map((/** @type {string} */ f) => f.split('/').pop()).join(', '), runtime: t.runtime };
    }
    case 'proposal': {
      const x = replacementOf(D, R), changed = [...new Set(x.changes.map((c) => c.file))], added = Object.keys(x.added);
      const ok = (/** @type {any[]} */ xs) => xs.filter((y) => y.ok).length;
      return { repository: R.from.repository, path: R.from.path, commit: R.from.commit, title: R.replace.proposal.title, files: changed.length + added.length, changed: changed.map((f) => inside(R, f).split('/').pop()).join(', '), added: added.map((f) => inside(R, f).split('/').pop()).join(', '), replaced: R.tests ? fill(D.surface.reuse.tests.of, { ok: ok(R.tests.replaced), n: R.tests.replaced.length }) : '' };
    }
    default: return {};
  }
}

/** A list of members by name, each where it is, a capability's marked. @param {any} R @param {any[]} ms */
const namesOf = (R, ms) => `<p class="ca-names">${ms.map((m) => `<code title="${esc(`${inside(R, m.file)}:${m.line}`)}">${esc(short(m.member))}</code>`).join(' ')}</p>`;

/** A member's effects, each its guide: what it is, the rule that found it, and the member it was carried from. @param {any} D @param {any} m */
function effectGuides(D, m) {
  const W = D.surface.reuse.members;
  return m.effects.map((/** @type {any} */ e) => { const E = D.transform.effects[e.effect]; return guide(E.glyph, E.word, `${E.says} ${fill(e.via ? W.via : W.byRule, { rule: e.rule, via: e.via ? short(e.via) : '' })}`); }).join('');
}

/**
 * A line about a codebase whose members become capabilities: the first answer, and its relations.
 * @param {any} o @param {any} ctx @returns {{ body: string, more: { id: string, word: string, node: () => any }[] } | null}
 */
export function reuseNode(o, ctx) {
  const R = repoOf(o, ctx);
  if (!R) return null;
  const D = ctx.D, T = D.transform, W = D.surface.reuse, n = revisionOf(R, o), r = R.readings[n], f = reuseFacts(o, ctx);
  /** A file in colour, or a span of its lines. @param {string} path @param {string} text @param {number[]} [span] */
  const file = (path, text, span) => sourceOf(D, path, text, span ? { span } : {});
  const made = programByMember(D, R);
  switch (o.kind) {
    case 'graph': {
      const g = graphOf(R, r), V = verdictsOf(D, r);
      const tick = (/** @type {any} */ m) => `<i class="ca-tick v-${esc(m.verdict)}"></i>`;
      const legend = V.map((v) => `<span class="ca-legend-i"><i class="ca-tick v-${esc(v.id)}"></i>${esc(v.word)}</span>`).join('');
      const tile = (/** @type {any} */ x) => {
        const best = V.find((v) => x.members.some((/** @type {any} */ m) => m.verdict === v.id)) ?? V.at(-1);
        const counts = V.filter((v) => x.members.some((/** @type {any} */ m) => m.verdict === v.id)).map((v) => fill(W.graph.count, { n: x.members.filter((/** @type {any} */ m) => m.verdict === v.id).length, word: v.word.toLowerCase() })).join(' · ');
        const says = [counts || W.graph.noMembers, x.imports.length ? fill(W.graph.imports, { list: x.imports.map((/** @type {string} */ u) => u.split('/').pop()).join(', ') }) : W.graph.importsNone, x.importedBy.length ? fill(W.graph.importedBy, { list: x.importedBy.map((/** @type {string} */ u) => u.split('/').pop()).join(', ') }) : ''].filter(Boolean).join(' ');
        // The tile is a link to what its module does: the relation below, opened where the line is.
        const go = ctx.key && x.file ? ` data-t="mod:${esc(`${ctx.key}/m-${unitOf(R, x.file).split('/').pop()}`)}" data-cmd="${esc(JSON.stringify({ open: `${ctx.key}/m-${unitOf(R, x.file).split('/').pop()}` }))}" role="button"` : '';
        return `<div class="ca-mod v-${esc(best?.id ?? '')}" tabindex="0"${go}>${icon(best?.glyph ?? GL.file, 'wb-i-sm')}<b>${esc(inside(R, x.file).split('/').pop())}</b><span class="ca-ticks" aria-hidden="true">${x.members.map(tick).join('')}</span><span class="ca-guide-pop" role="tooltip"><b>${esc(fill(W.graph.tile, { file: inside(R, x.file), n: x.members.length }))}</b>${esc(says)}</span></div>`;
      };
      const head = (/** @type {number} */ d) => (d === 0 ? W.graph.start : d === 1 ? W.graph.direct : fill(W.graph.deeper, { n: d }));
      const others = Object.keys(R.files).filter((x) => !g.depth.has(unitOf(R, x)) && !r.tests.includes(x));
      return {
        body: `${p(fill(W.graph.lede, f))}<p class="ca-legend">${legend}</p><div class="ca-graph" role="group" aria-label="${esc(fill(W.graph.aria, f))}">${g.columns.map((col, d) => `<section class="ca-graph-col"><h4>${esc(head(d))}</h4>${col.map(tile).join('')}</section>`).join('')}</div>`,
        more: [
          ...g.columns.flat().filter((x) => x.file).map((x) => rel(`m-${unitOf(R, x.file).split('/').pop()}`, fill(W.graph.open, { file: inside(R, x.file).split('/').pop() }), () => ({
            body: `${x.members.length ? `<table class="ca-table"><thead><tr><th>${esc(W.members.member)}</th><th>${esc(W.members.verdict)}</th><th>${esc(W.members.does)}</th></tr></thead><tbody>${x.members.map((/** @type {any} */ m) => { const v = T.verdicts[m.verdict]; return `<tr><td><code>${esc(nameOf(m.member))}</code> <span class="ca-quiet">${m.line}</span></td><td>${guide(v.glyph, v.word, v.says)}</td><td><span class="ca-guides ca-guides-row">${effectGuides(D, m) || `<span class="ca-quiet">${esc(W.members.none)}</span>`}</span></td></tr>`; }).join('')}</tbody></table>` : p(W.graph.noMembers)}`,
            more: [rel('source', fill(W.graph.source, { file: inside(R, x.file).split('/').pop() }), () => ({ body: file(x.file, R.files[x.file]), more: [] }))],
          }))),
          ...(others.length ? [rel('rest', fill(W.graph.rest, { n: others.length }), () => ({ body: `${p(W.graph.restSays)}${ul(others.map((x) => `<code>${esc(inside(R, x))}</code>`))}`, more: [] }))] : []),
          ...(r.tests.length ? [rel('tests', fill(W.graph.tests, { n: r.tests.length }), () => ({ body: `${p(W.graph.testsSay)}${r.tests.map((/** @type {string} */ x) => file(x, R.files[x])).join('')}`, more: [] }))] : []),
        ],
      };
    }
    case 'members': {
      const V = verdictsOf(D, r);
      const tiles = V.map((v) => `<div class="ca-verdict v-${esc(v.id)}" tabindex="0">${icon(v.glyph, 'wb-i')}<b>${v.members.length}</b><span>${esc(v.word)}</span><span class="ca-guide-pop" role="tooltip"><b>${esc(v.word)}</b>${esc(v.says)}</span></div>`).join('');
      const counted = Object.entries(T.effects).map(([id, E]) => ({ id, E: /** @type {any} */ (E), n: r.members.filter((/** @type {any} */ m) => m.effects.some((/** @type {any} */ e) => e.effect === id)).length })).filter((x) => x.n);
      const effects = counted.map((x) => guide(x.E.glyph, fill(W.members.effect, { word: x.E.word, n: x.n }), `${x.E.says} ${x.E.stays === 'sej' ? fill(W.members.sejSays, { operators: x.E.operators.join(', ') }) : W.members.staysCode}${x.E.carries ? ` ${W.members.carries}` : ''}`, `<small>${x.n}</small>`)).join('');
      const caps = V.find((v) => v.id === 'capability')?.members ?? [];
      const rows = caps.map((/** @type {any} */ m) => `<tr><td>${icon(T.verdicts.capability.glyph, 'wb-i-xs')} <code>${esc(short(m.member))}</code></td><td><span class="ca-quiet">${esc(`${inside(R, m.file)}:${m.line}`)}</span></td><td>${m.calledBy.map((/** @type {string} */ u) => `<code>${esc(u.split('/').pop())}</code>`).join(', ')}</td><td>${m.params.map((/** @type {string} */ x) => `<code>${esc(x)}</code>`).join(', ')}</td><td>${made.has(m.member) ? `<b>${esc(D.programs[made.get(m.member)].built.cap)}</b>` : ''}</td></tr>`).join('');
      const byEffect = (/** @type {any[]} */ ms, /** @type {string} */ stays) => Object.entries(T.effects).filter(([, E]) => /** @type {any} */ (E).stays === stays).map(([id, E]) => ({ id, E: /** @type {any} */ (E), ms: ms.filter((m) => m.effects.find((/** @type {any} */ e) => T.effects[e.effect].stays === stays)?.effect === id) })).filter((x) => x.ms.length);
      const grouped = (/** @type {any[]} */ groups) => groups.map((x) => `<div class="ca-eff-group"><p class="ca-eff-h">${guide(x.E.glyph, x.E.word, x.E.says)}<b>${esc(fill(W.members.effect, { word: x.E.word, n: x.ms.length }))}</b>${x.E.stays === 'sej' ? ` <span class="ca-quiet">${esc(fill(W.members.sejSays, { operators: x.E.operators.join(', ') }))}</span>` : ''}</p>${namesOf(R, x.ms)}</div>`).join('');
      const own = (/** @type {string[]} */ ids) => r.members.filter((/** @type {any} */ m) => m.effects.some((/** @type {any} */ e) => ids.includes(e.effect) && !e.via));
      const V2 = Object.fromEntries(V.map((v) => [v.id, v]));
      // What SEJ says with the declared operators: every function that works out text, times, orderings, folds or fractions, whatever it becomes.
      const sej = r.members.filter((/** @type {any} */ m) => m.effects.some((/** @type {any} */ e) => T.effects[e.effect].stays === 'sej'));
      return {
        body: `<div class="ca-verdicts">${tiles}</div>${p(W.members.effects)}<span class="ca-guides ca-guides-row">${effects}</span>${p(fill(W.members.capabilities, { n: caps.length }))}<table class="ca-table"><thead><tr><th>${esc(W.members.member)}</th><th>${esc(W.members.where)}</th><th>${esc(W.members.calledByH)}</th><th>${esc(W.members.takes)}</th><th>${esc(W.members.becomes)}</th></tr></thead><tbody>${rows}</tbody></table>`,
        more: [
          ...caps.map((/** @type {any} */ m) => rel(`cap-${nameOf(m.member).toLowerCase()}`, fill(W.members.open, { member: short(m.member) }), () => ({
            body: `${file(m.file, R.files[m.file], [m.line, m.end])}${p(fill(W.members.called, { by: m.calledBy.map((/** @type {string} */ u) => u.split('/').pop()).join(', ') }))}${p(W.members.pure)}`,
            more: [],
          }))),
          rel('clock', W.members.clock, () => ({ body: `${p(T.effects.clock.says)}${p(T.effects.timer.says)}${namesOf(R, own(['clock', 'timer']))}`, more: [] })),
          rel('sej', fill(W.members.sej, { n: sej.length }), () => ({ body: `${p(fill(W.members.sejBody, { need: T.operators.needs.join(', ') }))}${grouped(byEffect(sej, 'sej'))}`, more: [] })),
          rel('could', fill(W.members.could, { n: V2.could.members.length }), () => ({ body: `${p(T.verdicts.could.says)}${namesOf(R, V2.could.members)}`, more: [] })),
          rel('code', fill(W.members.code, { n: V2.code.members.length }), () => ({ body: `${p(T.verdicts.code.says)}${grouped(byEffect(V2.code.members, 'code'))}`, more: [] })),
          rel('extract', W.members.extract, () => ({ body: `<ol class="ca-ul">${T.extract.map((/** @type {string} */ x) => `<li>${esc(x)}</li>`).join('')}</ol>`, more: [] })),
        ],
      };
    }
    case 'replace': {
      const x = replacementOf(D, R), pins = pinsAt(D, R), F = Object.values(D.profiles).find((/** @type {any} */ y) => y.replace && y.applies.extensions.some((/** @type {string} */ e) => R.start.endsWith(e)));
      const capOf = (/** @type {string} */ pid) => D.programs[pid].built.cap;
      const changes = x.changes.map((c) => `<div class="ca-change"><p class="ca-change-h">${icon(GL.file, 'wb-i-xs')} <code>${esc(inside(R, c.file))}</code> <span class="ca-quiet">${esc(fill(W.replace.at, { line: c.line }))}</span> · <code>${esc(nameOf(c.member))}</code> ${icon(GL.arrowRight, 'wb-i-xs')} ${icon(T.verdicts.capability.glyph, 'wb-i-xs')} <b>${esc(capOf(c.program))}</b> <span class="ca-quiet">r${pins[c.program].revision}</span></p><div class="ca-ba"><div><b>${esc(W.replace.was)}</b>${file(c.file, R.files[c.file], [c.line, c.line + c.before.split('\n').length - 1])}</div><div><b>${esc(W.replace.now)}</b>${codeOf(D, c.after, languageOf(D, c.file) ?? 'json')}</div></div></div>`).join('');
      const pinsFile = `${R.root}/${R.replace.pins}`, runner = `${R.root}/${R.replace.runner}`;
      return {
        body: `${kv([[W.replace.changed, fill(W.replace.changedValue, f)], [W.replace.pinned, { html: Object.entries(pins).map(([pid, v]) => `${icon(T.verdicts.capability.glyph, 'wb-i-xs')} <b>${esc(capOf(pid))}</b> r${v.revision}`).join(' · ') }], [W.replace.runs, fill(W.replace.runsValue, f)]])}${changes}`,
        more: [
          ...[...new Set(x.changes.map((c) => c.file))].map((y) => rel(`f-${unitOf(R, y).split('/').pop()}`, fill(W.replace.file, { file: inside(R, y).split('/').pop() }), () => ({ body: `${p(W.replace.fileSays)}${file(y, x.files[y])}`, more: [] }))),
          rel('pins', fill(W.replace.file, { file: f.pins }), () => ({ body: `${p(W.replace.pinsSay)}${codeOf(D, JSON.parse(x.added[pinsFile]))}`, more: [] })),
          rel('runner', fill(W.replace.file, { file: f.runner }), () => ({ body: `${p(W.replace.runnerSays)}${codeOf(D, x.added[runner], languageOf(D, runner) ?? 'json')}`, more: [] })),
          ...(x.dropped.length ? [rel('dropped', fill(W.replace.dropped, { n: x.dropped.length }), () => ({ body: `${p(W.replace.droppedSays)}${x.dropped.map((d) => file(d.file, R.files[d.file], [R.files[d.file].split('\n').indexOf(d.text) + 1, R.files[d.file].split('\n').indexOf(d.text) + 1])).join('')}`, more: [] }))] : []),
          ...(F ? [rel('how', W.replace.how, () => ({ body: `${p(/** @type {any} */ (F).replace.says)}${codeOf(D, /** @type {any} */ (F).replace.call, languageOf(D, R.start) ?? 'json')}`, more: [] }))] : []),
        ],
      };
    }
    case 'tests': {
      const t = R.tests;
      if (!t) return null;
      const pins = pinsAt(D, R);
      const mark = (/** @type {any} */ x) => (x ? `${icon(x.ok ? GL.passed : GL.close, 'wb-i-xs')} ${esc(x.ok ? W.tests.passed : W.tests.failed)}` : '—');
      const rows = t.code.map((/** @type {any} */ c) => `<tr class="${c.ok && t.replaced.find((/** @type {any} */ y) => y.name === c.name)?.ok ? '' : 'is-bad'}"><td>${esc(c.name)}</td><td>${mark(c)}</td><td>${mark(t.replaced.find((/** @type {any} */ y) => y.name === c.name))}</td></tr>`).join('');
      return {
        body: `${p(fill(W.tests.lede, f))}${t.current ? '' : p(W.tests.stale, 'ca-warn')}<table class="ca-table"><thead><tr><th>${esc(W.tests.test)}</th><th>${esc(W.tests.onCode)}</th><th>${esc(W.tests.onReplaced)}</th></tr></thead><tbody>${rows}</tbody></table>`,
        more: [
          ...t.tests.map((/** @type {string} */ y) => rel(`t-${y.split('/').pop()?.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`, fill(W.tests.open, { file: y.split('/').pop() }), () => ({ body: file(`${R.root}/${y}`, R.files[`${R.root}/${y}`]), more: [] }))),
          rel('pins', W.tests.pins, () => ({ body: `${p(W.tests.pinsSay)}<table class="ca-table"><thead><tr><th>${esc(W.tests.capability)}</th><th>${esc(W.tests.revision)}</th><th>${esc(W.tests.digest)}</th></tr></thead><tbody>${Object.entries(pins).map(([pid, v]) => `<tr class="${t.pins[pid]?.digest === v.digest ? '' : 'is-bad'}"><td>${icon(T.verdicts.capability.glyph, 'wb-i-xs')} <b>${esc(D.programs[pid].built.cap)}</b></td><td>r${v.revision}</td><td><code>${esc(v.digest.slice(0, 19))}</code></td></tr>`).join('')}</tbody></table>`, more: [] })),
        ],
      };
    }
    case 'proposal': {
      // The change written into the repository the files came from: the change, the pins, the module that runs them and the tests, each drawn from what made it.
      const x = replacementOf(D, R), pins = pinsAt(D, R), P = W.proposal;
      const members = x.changes.map((c) => `${icon(T.verdicts.capability.glyph, 'wb-i-xs')} ${esc(fill(P.member, { member: nameOf(c.member), file: inside(R, c.file).split('/').pop(), cap: D.programs[c.program].built.cap, revision: pins[c.program].revision }))}`);
      return {
        body: `<p class="ca-p"><b>${esc(f.title)}</b></p>${kv([[P.repository, fill(P.repositoryValue, f)], [P.against, f.commit], [P.files, fill(P.filesValue, f)], [P.tests, fill(P.testsValue, f)]])}${p(P.body)}${ul(members)}`,
        more: [
          rel('change', P.change, () => reuseNode({ ...o, kind: 'replace' }, ctx) ?? { body: '', more: [] }),
          ...(R.tests ? [rel('tests', P.tests_, () => reuseNode({ ...o, kind: 'tests' }, ctx) ?? { body: '', more: [] })] : []),
        ],
      };
    }
    default:
      return null;
  }
}
