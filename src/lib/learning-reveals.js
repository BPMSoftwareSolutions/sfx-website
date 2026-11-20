// @ts-check
/**
 * Where the Learning Studio's Reveal flows stand (designs/sidefx-learning-studio-enterprise-v04/DIAGRAMS.md §6). Every Reveal code
 * has a Reveal flow beside it, drawn from a pairing its data declares (content/workbench-learning-catalog and -lab, $defs/revealFlow):
 * the flow of the page's diagram that the revealed code takes, and the edges of it that code carries out, which the figure marks. The
 * owner, 2026-11-20: “duplicate reveal flow doesn't exist on any page … If the code changed in reveal code then that change should be
 * represented in reveal flow”, and “When comparing, the user should be able to see both diagrams at the same time.”
 *
 * This module is pure: it lists every Reveal code of the lesson, of the investigations of its file and of each worked lab, by the page
 * that draws it, with its pairing; and checks those pairings against the diagrams. The diagram loader (src/policy/learning-diagram.js)
 * runs the check at startup; scripts/learning/check-reveals.mjs runs it on files while they are written.
 */

/** @typedef {{flow: string, focus: string[]}} Pairing */
/** @typedef {{page: string, at: string, diagram: string, code: string[], pairing: Pairing | undefined}} Site */

/**
 * Every Reveal code of the interactive lesson, by its tab, and of each investigation of its file, by the investigation: each opens the
 * lesson's reveals diagram, the system its code acts on.
 * @param {any} lesson the interactive course's lesson @param {readonly any[]} analyses the investigations of its file
 * @returns {Site[]}
 */
export function lessonSites(lesson, analyses) {
  /** @type {Site[]} */
  const out = [];
  /** @param {string} page @param {string} at @param {string[] | undefined} code @param {Pairing | undefined} pairing */
  const add = (page, at, code, pairing) => { if (code?.length) out.push({ page, at, diagram: lesson.reveals, code, pairing }); };
  const page = (/** @type {string} */ tab) => `lesson ${lesson.id} ${tab}`;
  const P = lesson.predict;
  add(page('predict'), 'predict', P.code, P.flow);
  P.answers.forEach((/** @type {any} */ a, /** @type {number} */ i) => add(page('predict'), `predict.answers[${i}]`, a.code, a.flow));
  const C = lesson.compare;
  C.steps.forEach((/** @type {any} */ s, /** @type {number} */ i) => {
    add(page('compare'), `compare.steps[${i}].written`, s.code?.written, s.flows?.written);
    add(page('compare'), `compare.steps[${i}].hypothetical`, s.code?.hypothetical, s.flows?.hypothetical);
  });
  add(page('compare'), 'compare.profiles', C.profiles.code, C.profiles.flow);
  C.schedules.forEach((/** @type {any} */ s, /** @type {number} */ i) => add(page('compare'), `compare.schedules[${i}]`, s.code, s.flow));
  add(page('explain'), 'explain', lesson.explain.code, lesson.explain.flow);
  const K = lesson.check;
  add(page('check'), 'check', K.code, K.flow);
  K.answers.forEach((/** @type {any} */ a, /** @type {number} */ i) => add(page('check'), `check.answers[${i}]`, a.code, a.flow));
  add(page('check'), 'check.limits', K.limits.code, K.limits.flow);
  add(page('check'), 'check.plan', K.plan.code, K.plan.flow);
  for (const A of analyses) {
    for (const k of ['flow', 'findings', 'solid', 'proof', 'alternatives']) {
      (A[k] ?? []).forEach((/** @type {any} */ x, /** @type {number} */ i) => add(`the investigation of ${A.file}`, `${k}[${i}]`, x.code, x.reveal));
    }
  }
  return out;
}

/**
 * Every Reveal code of a worked lab, by its tab: each opens the lab's own diagram.
 * @param {any} lab @returns {Site[]}
 */
export function labSites(lab) {
  /** @type {Site[]} */
  const out = [];
  /** @param {string} tab @param {string} at @param {string[] | undefined} code @param {Pairing | undefined} pairing */
  const add = (tab, at, code, pairing) => { if (code?.length) out.push({ page: `lab ${lab.id} ${tab}`, at, diagram: lab.diagram, code, pairing }); };
  add('predict', 'predict', lab.predict.code, lab.predict.flow);
  lab.predict.answers.forEach((/** @type {any} */ a, /** @type {number} */ i) => add('predict', `predict.answers[${i}]`, a.code, a.flow));
  lab.compare.rows.forEach((/** @type {any} */ r, /** @type {number} */ i) => [0, 1].forEach((k) => add('compare', `compare.rows[${i}] lane ${k + 1}`, r.code?.[k], r.flows?.[k] ?? undefined)));
  (lab.compare.drills?.items ?? []).forEach((/** @type {any} */ d, /** @type {number} */ i) => add('compare', `compare.drills[${i}]`, d.code, d.flow));
  add('explain', 'explain', lab.explain.code, lab.explain.flow);
  add('check', 'check', lab.check.code, lab.check.flow);
  return out;
}

/** The key two Reveal flows share when they show the same thing: the flow and the marked edges. @param {Pairing} p */
export const pairingKey = (p) => `${p.flow}|${[...p.focus].sort().join(' ')}`;

/**
 * What is wrong with a set of sites: a Reveal code without a pairing, a pairing whose diagram has no such flow, a marked edge the flow
 * does not take, and two Reveal flows of one page that are the same (the same flow with the same edges marked).
 * @param {readonly Site[]} sites
 * @param {(diagram: string) => ReadonlyMap<string, ReadonlySet<string>> | undefined} flowsOf each flow of a diagram, by id, with its edges
 * @returns {string[]}
 */
export function checkPairings(sites, flowsOf) {
  /** @type {string[]} */
  const problems = [];
  /** @type {Map<string, Map<string, string>>} */
  const seen = new Map();
  for (const s of sites) {
    const where = `${s.page}, ${s.at}`;
    if (!s.pairing) { problems.push(`${where}: its Reveal code has no Reveal flow (a flow and the edges its code marks)`); continue; }
    const flows = flowsOf(s.diagram);
    if (!flows) { problems.push(`${where}: its diagram ${s.diagram} is not declared`); continue; }
    const edges = flows.get(s.pairing.flow);
    if (!edges) { problems.push(`${where}: ${s.diagram} has no flow ${s.pairing.flow} (it has ${[...flows.keys()].join(', ') || 'none'})`); continue; }
    for (const e of s.pairing.focus) if (!edges.has(e)) problems.push(`${where}: it marks ${e}, which flow ${s.pairing.flow} does not take`);
    const page = seen.get(s.page) ?? new Map();
    seen.set(s.page, page);
    const key = pairingKey(s.pairing);
    const twin = page.get(key);
    if (twin) problems.push(`${where}: the same Reveal flow as ${twin} (flow ${s.pairing.flow}, marking ${s.pairing.focus.join(' ')}); no page shows one twice`);
    else page.set(key, s.at);
  }
  return problems;
}
