// @ts-check
/**
 * A repository's circuits as one group, drawn as the platform's live estate view draws a run across the estate (circuit maintenance's
 * js/estate.js): each circuit a chip holding its own scenario circuit blueprint (circuit maintenance's own drawing, at the chip's scale), with
 * an arrow from a pin over each step that invokes another circuit of the group to the left edge of the chip it invokes. The circuits the code
 * enters stand in a column, in the order the reader found their entries; the ones they share stand to their right, so every arrow runs in the
 * clear gutter between. Each chip says how the code is entered (a route, a schedule, shared), and whether its circuit returns what the code
 * returns. Played live, the circuit running lights as its run goes and a shared circuit lights once the step that invokes it is out. Sizes are
 * circuit maintenance's look.json `estate`. Pure.
 *
 *   groupSvg(ctx, repo, n, o)   the group at the repository's revision n; o.live: { program, example, lights, current, ended } for a run
 */
import { layoutCircuit } from '../../circuit-maintenance/js/layout.js';
import { drawCircuit, esc, cut, glyph } from '../../circuit-maintenance/js/draw.js';
import { lightsOf } from '../../circuit-maintenance/js/lights.js';
import { fill } from './inspect.js';
import { kernelAt } from './program.js';

/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));

/** The revision of each program a repository's revision pins. @param {any} R @param {number} n */
export const pinsOf = (R, n) => (R.revisions.find((/** @type {any} */ r) => r.n === n) ?? R.revisions.at(-1)).programs;

/** The way a program is entered, in words. @param {any} W the group's words @param {any} P @param {string[]} callers */
export function triggerWords(W, P, callers) {
  const e = P.entry;
  if (e.trigger === 'route') return `${e.verb} ${e.path}`;
  if (e.trigger === 'schedule') return fill(W.schedule, { cron: e.cron, zone: e.zone ?? '' });
  if (e.trigger === 'shared') return fill(callers.length === 1 ? W.sharedOne : W.sharedBy, { n: callers.length });
  if (e.trigger === 'reused') return fill(W.reused, { member: `${e.class.split('/').pop()}.${e.member}` });
  return e.name ?? '';
}

/** The capabilities an expression runs by reference where it runs (the capability operator, js/operators.js). @param {any} x @returns {string[]} */
const reachedIn = (x) => (!x || typeof x !== 'object' ? [] : Array.isArray(x) ? x.flatMap(reachedIn) : [...(x.op === 'capability' ? [x.id] : []), ...Object.values(x).flatMap(reachedIn)]);

/**
 * The calls between a group's circuits: each step of a circuit bound to another circuit of the repository, and each step whose expression
 * runs another by reference, at its last revision.
 * @param {any} D @param {any} R @returns {{ from: string, by: string, to: string }[]}
 */
export const bindingsOf = (D, R) => R.programs.flatMap((/** @type {string} */ id) => [
  ...D.programs[id].calls.filter((/** @type {any} */ c) => c.binds === 'group').map((/** @type {any} */ c) => ({ from: id, by: c.step, to: c.capability })),
  ...Object.entries(D.programs[id].revisions.at(-1).sej).flatMap(([by, x]) => [...new Set(reachedIn(x))].map((to) => ({ from: id, by, to }))),
]);

/**
 * The group, drawn.
 * @param {any} ctx { D } @param {any} R the repository, as the bundle holds it @param {number} n the repository's revision
 * @param {{ live?: { program: string, example: string, lights: Map<string, string>, current: string | null, ended: boolean } | null, key?: string | null }} [o]
 *   key: the line the group is drawn under, whose relation for each circuit (c-<program>) a click on its chip opens
 */
export function groupSvg(ctx, R, n, o = {}) {
  const D = ctx.D, CM = D.cm, L = CM.look.estate, W = D.surface.repo.group;
  const pins = pinsOf(R, n), binds = bindingsOf(D, R);
  const shared = new Set(binds.map((b) => b.to));
  const callersOf = (/** @type {string} */ id) => [...new Set(binds.filter((b) => b.to === id).map((b) => b.from))];
  const chip = (/** @type {string} */ id) => {
    const P = D.programs[id], pn = pins[id], Rv = P.built.revisions[pn];
    // Every circuit stands the runtime kernel that runs each provider over it: its profile's, else the program's run kernel.
    const lay = layoutCircuit(Rv.circuit, Rv.roles, CM.look.layout, { edit: false, kernels: CM.kernels, kernel: kernelAt(ctx, P, pn) });
    const bodyW = Math.min(L.chip.most, Math.max(L.chip.least, (lay.w / lay.h) * L.chip.body));
    const runs = Object.values(Rv.runs), same = runs.filter((/** @type {any} */ r) => r.parity.same).length;
    return { id, P, pn, Rv, lay, w: bodyW + L.chip.inset * 2, h: L.chip.head + L.chip.body + L.chip.foot, same, of: runs.length, x: 0, y: 0 };
  };
  // The circuits the code enters, in a column, in the reader's order; the shared ones to their right.
  const reading = R.readings[n];
  const order = (/** @type {string} */ id) => { const e = D.programs[id].entry; const i = reading.entries.findIndex((/** @type {any} */ x) => x.member === `${e.class}.${e.member}`); return i < 0 ? 99 : i; };
  const left = R.programs.filter((/** @type {string} */ id) => !shared.has(id)).sort((/** @type {string} */ a, /** @type {string} */ b) => order(a) - order(b)).map(chip);
  const right = R.programs.filter((/** @type {string} */ id) => shared.has(id)).map(chip);
  const top = L.pad + L.title + L.lane + L.lanes * L.laneStep;
  let y = top;
  for (const c of left) { c.x = L.pad; c.y = y; y += c.h + L.gutter; }
  const leftW = Math.max(...left.map((c) => c.w)), leftH = y - L.gutter - top;
  const rx = L.pad + leftW + L.gutter * 2 + L.lanes * L.laneStep;
  const rightH = right.reduce((a, c) => a + c.h, 0) + Math.max(0, right.length - 1) * L.gutter;
  y = top + Math.max(0, (leftH - rightH) / 2);
  for (const c of right) { c.x = rx; c.y = y; y += c.h + L.gutter; }
  const all = [...left, ...right], at = new Map(all.map((c) => [c.id, c]));
  const Wd = Math.max(...all.map((c) => c.x + c.w)) + L.pad, Hd = Math.max(...all.map((c) => c.y + c.h)) + L.pad;

  // A live run: the circuit running, and each circuit it invokes once the invoking step is out.
  const live = o.live ?? null;
  const run = live ? D.programs[live.program].built.revisions[pins[live.program]].runs[live.example] : null;
  /** @param {string} step */
  const reached = (step) => !!live && !!run && run.steps.some((/** @type {any} */ s) => s.op === step) && (live.ended || [...live.lights].some(([t, cls]) => t === `operation:${step}` && cls !== 'lt-wait'));

  const out = [`<svg class="estate ca-group" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(fill(W.aria, { repo: R.title, n }))}">`];
  out.push(`<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(fill(right.length ? W.title : W.titleNone, { repo: R.title, n: all.length, shared: right.length }))}</text>`);
  out.push(`<text class="est-s" x="${L.pad}" y="${L.pad + 36}">${esc(fill(live ? W.subLive : right.length ? W.sub : W.subNone, { revision: n, percent: reading.percent, rule: reading.byRule, total: reading.total, example: live ? D.programs[live.program].examples.find((/** @type {any} */ x) => x.id === live.example)?.label ?? '' : '' }))}</text>`);
  binds.forEach((b, lane) => {
    const p = at.get(b.from), q = at.get(b.to);
    if (!p || !q) return;
    const op = p.lay.parts.find((/** @type {any} */ z) => z.t === `operation:${b.by}`);
    const sx = p.x + L.chip.inset + (op ? ((op.x + op.w / 2) / p.lay.w) * (p.w - L.chip.inset * 2) : p.w / 2);
    const gy = p.y - L.lane - (lane % L.lanes) * L.laneStep;
    const gx = q.x - L.lane - (lane % L.lanes) * L.laneStep;
    const ty = q.y + L.chip.head + L.chip.body * (0.3 + 0.1 * (lane % 3));
    const end = live ? (live.program === b.from && reached(b.by) ? run.nested?.[b.by]?.outcome?.classification ?? 'success' : 'idle') : 'success';
    out.push(`<path class="inv end-${end}" d="M${sx},${p.y} V${gy} H${gx} V${ty} H${q.x - 2}" marker-end="url(#ca-group-arrow)"/><circle class="pin end-${end}" cx="${sx}" cy="${p.y}" r="3.5"/>`);
  });
  out.push(`<defs><marker id="ca-group-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="arrow-head"/></marker></defs>`);
  all.forEach((c, i) => {
    const callers = callersOf(c.id);
    // What the chip is lit by: the live run where it runs, the run nested in it where a step invokes it, else nothing.
    let lights = new Map(), end = c.same === c.of ? 'success' : 'failure', said = '';
    if (live && live.program === c.id) {
      lights = live.lights;
      end = live.ended ? run.outcome?.classification ?? 'success' : 'running';
      said = live.ended ? fill(W.ended, { id: run.outcome?.id ?? '' }) : live.current ? fill(W.at, { step: live.current }) : W.starting;
    } else if (live) {
      const b = binds.find((x) => x.from === live.program && x.to === c.id && reached(x.by));
      const nested = b ? run.nested?.[b.by] : null;
      if (nested) {
        const E = { circuits: { [c.P.built.cap]: c.Rv.circuit }, roles: c.Rv.roles };
        lights = lightsOf(E, CM, c.P.built.cap, { steps: nested.steps.map((/** @type {any} */ s) => ({ op: s.op, result: s.result })), outcome: nested.outcome ?? { id: null, classification: 'unmatched' } }, null, { kernel: kernelAt(ctx, c.P, c.pn) });
        end = nested.outcome?.classification ?? 'success';
        said = fill(W.nested, { id: nested.outcome?.id ?? '', by: b?.by ?? '' });
      } else { end = 'idle'; said = W.idle; }
    }
    const trigger = D.transform.triggers[c.P.entry.trigger];
    const go = o.key ? ` data-t="chip:${esc(`${o.key}/c-${c.id}`)}" data-cmd="${cmd({ open: `${o.key}/c-${c.id}` })}" tabindex="0" role="button"` : '';
    out.push(`<g class="chip end-${end}" style="--i:${i}"${go} aria-label="${esc(fill(W.chipAria, { id: c.P.built.cap, trigger: trigger.word }))}">`);
    out.push(`<rect class="chip-box" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="12"/>`);
    out.push(glyph(trigger.glyph, c.x + 12, c.y + 9, 18, 'chip-g'));
    out.push(`<text class="chip-name" x="${c.x + 40}" y="${c.y + 23}">${esc(cut(c.P.built.cap, c.w - 260, 14))}</text>`);
    out.push(`<text class="chip-go" x="${c.x + c.w - 12}" y="${c.y + 22}" text-anchor="end">${esc(triggerWords(W, c.P, callers))}</text>`);
    out.push(`<svg x="${c.x + L.chip.inset}" y="${c.y + L.chip.head}" width="${c.w - L.chip.inset * 2}" height="${L.chip.body}" viewBox="0 0 ${c.lay.w} ${c.lay.h}" preserveAspectRatio="xMidYMid meet">${drawCircuit(c.lay, { D: CM, c: c.Rv.circuit, cap: c.P.built.cap, mini: true, lights }).replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>$/, '</g>')}</svg>`);
    const first = live ? said : fill(c.same === c.of ? W.same : W.differs, { n: c.pn, same: c.same, of: c.of });
    // A member reused from the code is called by the modules the reader found calling it.
    const calledBy = c.P.entry.trigger === 'reused' ? reading.members?.find((/** @type {any} */ m) => m.member === `${c.P.entry.class}.${c.P.entry.member}`)?.calledBy ?? [] : [];
    const second = callers.length ? fill(W.boundBy, { by: callers.join(', ') }) : calledBy.length ? fill(W.calledBy, { by: calledBy.map((/** @type {string} */ u) => u.split('/').pop()).join(', ') }) : binds.filter((b) => b.from === c.id).map((b) => fill(W.binds, { to: b.to, n: pins[b.to] })).join(' · ') || W.alone;
    out.push(`<text class="chip-end" x="${c.x + 14}" y="${c.y + L.chip.head + L.chip.body + 18}">${esc(first)}</text>`);
    out.push(`<text class="chip-n" x="${c.x + 14}" y="${c.y + L.chip.head + L.chip.body + 33}">${esc(second)}</text>`);
    out.push('</g>');
  });
  out.push('</svg>');
  return out.join('');
}
