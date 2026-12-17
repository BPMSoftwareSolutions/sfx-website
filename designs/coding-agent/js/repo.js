// @ts-check
/**
 * What a line about a repository opens onto (data/repos, read by js/reading.js): the repository and its files, where the code is entered and
 * what two entries share, how much of it the profiles read by rule and what was left to the model, the group its circuits make, a rule the
 * reader learned, and every circuit run beside the code on every example. Each answers its first question and offers its relations, as
 * js/inspect.js draws them; a line about one circuit of the group names its program and opens through js/program.js. Pure.
 *
 *   REPO_KINDS                 the kinds this module answers for
 *   repoFacts(o, ctx)          what a line about the repository says (its words are filled from these)
 *   repoNode(o, ctx)           the first answer and its relations
 */
import { esc, icon, fill } from './inspect.js';
import { codeOf, sourceOf } from './syntax.js';
import { programNode, liveAt, codeView, sejSheet } from './program.js';
import { groupSvg, pinsOf, bindingsOf, triggerWords } from './group.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** The kinds this module answers for. */
export const REPO_KINDS = new Set(['repo', 'entries', 'coverage', 'group', 'rule', 'checks']);

/** @param {string} id @param {string} word @param {() => any} node */
const rel = (id, word, node) => ({ id, word, node });
const p = (/** @type {string} */ s, cls = '') => `<p class="ca-p${cls ? ` ${cls}` : ''}">${esc(s)}</p>`;
/** @param {[string, string | { html: string }][]} rows */
const kv = (rows) => `<dl class="ca-kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${typeof v === 'string' ? esc(v) : v.html}</dd>`).join('')}</dl>`;
/** @param {string[]} items */
const ul = (items, cls = '') => `<ul class="ca-ul${cls ? ` ${cls}` : ''}">${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
/** A path inside the repository, as a person reads it. @param {any} R @param {string} f */
const inside = (R, f) => f.slice(R.root.length + 1);
/** The short name of a member: its type and its name. @param {string} k */
const short = (k) => k.split('.').slice(-2).join('.');

/** The repository a line is about: the one it names, else the one its conversation is about. @param {any} o @param {any} ctx */
export function repoOf(o, ctx) {
  const id = o.repo ?? (ctx.turn ? ctx.D.conversations[String(ctx.turn.reply).split('#')[0]]?.repo : null);
  return id ? ctx.D.repos?.[id] ?? null : null;
}
/** @param {any} R @param {any} o */
const revisionOf = (R, o) => (typeof o.revision === 'number' ? o.revision : R.revisions.at(-1).n);
/** A rule by its profile and id (java/half-even). @param {any} D @param {string} ref */
const ruleOf = (D, ref) => { const [pid, rid] = String(ref).split('/'); const P = D.profiles[pid]; return P ? { P, r: P.rules.find((/** @type {any} */ x) => x.id === rid) } : null; };

/** Every example of every circuit of the group at a revision, beside the code. @param {any} D @param {any} R @param {number} n */
function checksOf(D, R, n) {
  const pins = pinsOf(R, n);
  return R.programs.map((/** @type {string} */ id) => {
    const P = D.programs[id], runs = P.built.revisions[pins[id]].runs;
    const rows = P.examples.map((/** @type {any} */ x) => ({ x, same: runs[x.id].parity.same }));
    return { id, P, n: pins[id], rows, same: rows.filter((r) => r.same).length, tests: rows.filter((r) => r.x.test) };
  });
}

/** @param {any} o @param {any} ctx @returns {Record<string, any>} */
export function repoFacts(o, ctx) {
  const R = repoOf(o, ctx);
  if (!R) return {};
  const D = ctx.D, W = D.surface.repo, n = revisionOf(R, o), r = R.readings[n];
  switch (o.kind) {
    case 'repo':
      return { name: R.zip.split('/').pop(), files: r.files, stack: R.stack.map((/** @type {any} */ x) => x.word).join(', '), kb: Math.round(R.bytes / 102.4) / 10, programs: R.programs.length };
    case 'entries': {
      const routes = r.entries.map((/** @type {any} */ e) => (e.trigger === 'route' ? `${e.verb} ${e.path}` : W.entries[e.trigger] ?? D.transform.triggers[e.trigger].word));
      return { entries: r.entries.length, shared: r.shared.length, routes: routes.join(', '), member: r.shared.map((/** @type {any} */ s) => short(s.member)).join(', ') };
    }
    case 'coverage':
      return { revision: n, total: r.total, byRule: r.byRule, byModel: r.byModel, percent: r.percent, profiles: r.profiles.map((/** @type {any} */ x) => `${x.word} r${x.revision}`).join(' · '), result: r.byModel ? fill(W.coverage.some, { n: r.byModel }) : W.coverage.none };
    case 'group': {
      const binds = bindingsOf(D, R);
      return { revision: n, n: R.programs.length, shared: new Set(binds.map((b) => b.to)).size, binds: binds.length, pins: binds.map((b) => `${b.to} r${pinsOf(R, n)[b.to]}`).filter((x, i, a) => a.indexOf(x) === i).join(', ') };
    }
    case 'rule': {
      const x = ruleOf(D, o.rule);
      return x ? { id: x.r.id, profile: x.P.word, revision: x.r.since ?? 1, kind: x.r.kind, mode: x.r.mode ?? '', says: x.r.says, program: x.r.learned?.program ?? '', example: x.r.learned?.example ?? '' } : {};
    }
    case 'checks': {
      const c = checksOf(D, R, n), all = c.reduce((a, x) => a + x.rows.length, 0), same = c.reduce((a, x) => a + x.same, 0), differs = all - same;
      const inPrograms = c.filter((x) => x.same < x.rows.length).length;
      return { revision: n, n: all, same, differs, circuits: c.length, tests: c.reduce((a, x) => a + x.tests.length, 0), result: differs === 1 ? W.checks.differsOne : differs ? fill(W.checks.differ, { n: differs, of: inPrograms }) : W.checks.allSame, runtime: D.programs[R.programs[0]].observed?.runtime ?? '' };
    }
    default: return {};
  }
}

/** The examples' table across the group: each circuit, how many of its examples are the same as the code, its own tests marked. @param {any} ctx @param {any} R @param {number} n */
function checksTable(ctx, R, n) {
  const W = ctx.D.surface.repo.checks;
  return `<table class="ca-table"><thead><tr><th>${esc(W.circuit)}</th><th>${esc(W.revision)}</th><th>${esc(W.examples)}</th><th>${esc(W.tests)}</th><th></th></tr></thead><tbody>${checksOf(ctx.D, R, n).map((x) => {
    const ok = x.same === x.rows.length;
    const tests = x.tests.map((t) => `${icon(t.same ? GL.check : GL.close)} <code>${esc(String(t.x.test).split('#')[1])}</code>`).join('<br>');
    return `<tr class="${ok ? '' : 'is-bad'}"><td><b>${esc(x.P.built.cap)}</b></td><td>r${x.n}</td><td>${esc(fill(W.same, { same: x.same, of: x.rows.length }))}</td><td>${tests || '—'}</td><td>${icon(ok ? GL.check : GL.close)}</td></tr>`;
  }).join('')}</tbody></table>`;
}

/**
 * A line about a repository: the first answer, and its relations.
 * @param {any} o @param {any} ctx @returns {{ body: string, more: { id: string, word: string, node: () => any }[] } | null}
 */
export function repoNode(o, ctx) {
  const R = repoOf(o, ctx);
  if (!R) return null;
  const D = ctx.D, W = D.surface.repo, n = revisionOf(R, o), r = R.readings[n], f = repoFacts(o, ctx);
  const file = (/** @type {string} */ path, /** @type {number[]} */ span) => sourceOf(D, path, R.files[path], span ? { span } : {});
  switch (o.kind) {
    case 'repo': {
      const tree = Object.keys(R.files).map((x) => `<code>${esc(inside(R, x))}</code> <span class="ca-quiet">${esc(fill(W.repo.lines, { n: R.files[x].split('\n').length - (R.files[x].endsWith('\n') ? 1 : 0) }))}</span>`);
      return {
        body: `${kv([[W.repo.zip, fill(W.repo.zipValue, f)], [W.repo.build, R.build], [W.repo.stack, f.stack], [W.repo.profiles, r.profiles.map((/** @type {any} */ x) => fill(W.repo.profile, x)).join(' · ')]])}${ul(tree, 'ca-tree')}`,
        more: [
          rel('build', fill(W.repo.open, { file: R.build }), () => ({ body: file(`${R.root}/${R.build}`), more: [] })),
          ...Object.keys(R.files).filter((x) => /\.(ya?ml|sql|properties)$/.test(x) && !x.includes('/test/')).map((x) => rel(`f-${x.split('/').pop()?.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`, fill(W.repo.open, { file: inside(R, x) }), () => ({ body: file(x), more: [] }))),
          rel('stack', W.repo.stackWhy, () => ({ body: ul(R.stack.map((/** @type {any} */ x) => `<b>${esc(x.word)}</b> <span class="ca-quiet">${esc(fill(W.repo.holds, { build: R.build }))}</span> <code>${esc(x.holds)}</code>`)), more: [] })),
        ],
      };
    }
    case 'entries': {
      const rows = [
        ...r.entries.map((/** @type {any} */ e) => ({ glyph: D.transform.triggers[e.trigger].glyph, word: D.transform.triggers[e.trigger].word, where: e.trigger === 'route' ? `${e.verb} ${e.path}` : e.cron ?? '', member: short(e.member), file: e.file, line: e.line, by: e.rule })),
        ...r.shared.map((/** @type {any} */ s) => ({ glyph: D.transform.triggers.shared.glyph, word: D.transform.triggers.shared.word, where: fill(W.entries.reached, { n: s.reachedBy.length }), member: short(s.member), file: s.file, line: s.line, by: W.entries.graph })),
      ];
      return {
        body: `${p(fill(W.entries.lede, f))}<table class="ca-table"><thead><tr><th>${esc(W.entries.how)}</th><th>${esc(W.entries.where)}</th><th>${esc(W.entries.member)}</th><th>${esc(W.entries.by)}</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${icon(x.glyph)} ${esc(x.word)}</td><td><code>${esc(x.where)}</code></td><td><code>${esc(x.member)}</code> <span class="ca-quiet">${esc(`${inside(R, x.file).split('/').pop()}:${x.line}`)}</span></td><td><code>${esc(x.by)}</code></td></tr>`).join('')}</tbody></table>`,
        more: [
          ...rows.map((x, i) => rel(`e${i + 1}`, fill(W.entries.at, { member: x.member }), () => ({ body: file(x.file, [Math.max(1, x.line - 1), Math.min(R.files[x.file].split('\n').length - 1, x.line + 4)]), more: [] }))),
          rel('calls', W.entries.calls, () => ({ body: ul(Object.entries(r.calls).map(([k, v]) => `<code>${esc(short(k))}</code> → ${/** @type {string[]} */ (v).map((y) => `<code>${esc(short(y))}</code>`).join(', ')}`)), more: [] })),
          rel('shared', W.entries.sharedWhy, () => ({ body: `${p(D.transform.kinds.shared.says)}${ul(r.shared.map((/** @type {any} */ s) => `<code>${esc(short(s.member))}</code> ${esc(fill(W.entries.callers, { by: s.callers.map(short).join(', ') }))}`))}`, more: [] })),
        ],
      };
    }
    case 'coverage': {
      const byProgram = R.programs.map((/** @type {string} */ id) => { const cs = r.constructs.filter((/** @type {any} */ c) => c.program === id); return { id, n: cs.length, model: cs.filter((/** @type {any} */ c) => c.by === 'model').length }; });
      const left = r.constructs.filter((/** @type {any} */ c) => c.by === 'model');
      const used = Object.entries(r.constructs.filter((/** @type {any} */ c) => c.rule).reduce((/** @type {Record<string, number>} */ a, /** @type {any} */ c) => ({ ...a, [c.rule]: (a[c.rule] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
      return {
        body: `<div class="ca-meter" role="img" aria-label="${esc(fill(W.coverage.aria, f))}"><span style="width:${r.percent}%"></span></div>${kv([[W.coverage.profiles, f.profiles], [W.coverage.read, fill(W.coverage.readValue, f)]])}<table class="ca-table"><thead><tr><th>${esc(W.coverage.circuit)}</th><th>${esc(W.coverage.constructs)}</th><th>${esc(W.coverage.byRule)}</th><th>${esc(W.coverage.byModel)}</th></tr></thead><tbody>${byProgram.map((x) => `<tr class="${x.model ? 'is-bad' : ''}"><td><b>${esc(x.id)}</b></td><td>${x.n}</td><td>${x.n - x.model}</td><td>${x.model}</td></tr>`).join('')}</tbody></table>`,
        more: [
          ...left.map((/** @type {any} */ c) => rel(`m-${c.program}-${c.id}`, fill(W.coverage.left, { id: c.id, program: c.program }), () => {
            const P = D.programs[c.program], con = P.constructs.find((/** @type {any} */ x) => x.id === c.id), pn = pinsOf(R, n)[c.program];
            const sej = P.revisions.filter((/** @type {any} */ x) => x.n <= pn && x.sej[con.becomes.step]).at(-1)?.sej[con.becomes.step];
            const node = con.becomes.ptr ? con.becomes.ptr.split('/').slice(1).reduce((/** @type {any} */ a, /** @type {string} */ k) => a?.[k], sej) : null;
            return { body: `${codeView(D, P, c.lines, c.file)}${p(fill(W.coverage.noRule, { kind: c.kind }))}${p(W.coverage.modelRead)}${codeOf(D, node ?? null)}`, more: [] };
          })),
          rel('rules', fill(W.coverage.rules, { n: used.length }), () => ({ body: ul(used.map(([k, v]) => `<code>${esc(k)}</code> <span class="ca-quiet">${esc(fill(W.coverage.times, { n: v }))}</span>`)), more: [] })),
          rel('ratchet', W.coverage.ratchet, () => ({ body: ul(D.transform.ratchet.map(esc)), more: [] })),
        ],
      };
    }
    case 'group': {
      const pins = pinsOf(R, n), binds = bindingsOf(D, R);
      const live = o.live && o.program ? (() => { const P = D.programs[o.program], ex = o.example ?? P.run, at = liveAt(ctx, P, pins[o.program], ex); return { program: o.program, example: ex, lights: at.lights, current: at.current, ended: at.ended }; })() : null;
      return {
        body: `<div class="ca-bp ca-group-wrap">${groupSvg(ctx, R, n, { live, key: ctx.key ?? null })}</div>`,
        more: [
          ...R.programs.map((/** @type {string} */ id) => rel(`c-${id}`, fill(W.group.circuit, { id, trigger: triggerWords(W.group, D.programs[id], [...new Set(binds.filter((b) => b.to === id).map((b) => b.from))]), n: pins[id] }), () => programNode({ kind: 'built', program: id, revision: pins[id] }, ctx) ?? { body: '', more: [] })),
          rel('sej', fill(W.group.sej, { n: R.programs.length }), () => ({ body: R.programs.map((/** @type {string} */ id) => sejSheet(ctx, D.programs[id], pins[id])).join(''), more: [] })),
          rel('bindings', W.group.bindings, () => ({ body: `${p(D.transform.kinds.shared.says)}<table class="ca-table"><thead><tr><th>${esc(W.group.from)}</th><th>${esc(W.group.step)}</th><th>${esc(W.group.to)}</th></tr></thead><tbody>${binds.map((b) => `<tr><td><b>${esc(b.from)}</b> r${pins[b.from]}</td><td><code>${esc(b.by)}</code></td><td><b>${esc(b.to)}</b> r${pins[b.to]}</td></tr>`).join('')}</tbody></table>`, more: [] })),
        ],
      };
    }
    case 'rule': {
      const x = ruleOf(D, o.rule);
      if (!x) return null;
      const shape = x.r.mode ? D.transform.rounding[x.r.mode] : null;
      const reads = r.constructs.filter((/** @type {any} */ c) => c.rule === `${x.P.id}/${x.r.id}`);
      const taught = x.r.learned ? D.programs[x.r.learned.program] : null;
      return {
        body: `${p(x.r.says)}${kv([[W.rule.profile, fill(W.rule.profileValue, { word: x.P.word, n: x.r.since ?? 1 })], [W.rule.kind, x.r.kind], ...(shape ? /** @type {[string, string][]} */ ([[W.rule.mode, `${shape.word} · ${shape.says}`]]) : []), ...(x.r.learned ? /** @type {[string, string][]} */ ([[W.rule.learned, fill(W.rule.learnedValue, x.r.learned)]]) : [])])}${codeOf(D, x.r)}`,
        more: [
          ...(shape ? [rel('shape', fill(W.rule.shape, { word: shape.word }), () => ({ body: `${p(W.rule.holes)}${codeOf(D, shape.sej)}`, more: [] }))] : []),
          rel('reads', fill(W.rule.reads, { n: reads.length }), () => ({ body: reads.map((/** @type {any} */ c) => codeView(D, D.programs[c.program], c.lines, c.file)).join('') || p(W.rule.none), more: [] })),
          ...(taught ? [rel('taught', fill(W.rule.taught, { program: x.r.learned.program, example: taught.examples.find((/** @type {any} */ e) => e.id === x.r.learned.example)?.label ?? x.r.learned.example }), () => programNode({ kind: 'parity', program: x.r.learned.program, revision: x.r.learned.revision - 1, example: x.r.learned.example }, ctx) ?? { body: '', more: [] })] : []),
        ],
      };
    }
    case 'checks': {
      const pins = pinsOf(R, n);
      return {
        body: `${p(fill(W.checks.against, f))}${checksTable(ctx, R, n)}`,
        more: R.programs.map((/** @type {string} */ id) => rel(`p-${id}`, fill(W.checks.open, { id, n: pins[id] }), () => programNode({ kind: 'parity', program: id, revision: pins[id] }, ctx) ?? { body: '', more: [] })),
      };
    }
    default:
      return null;
  }
}
