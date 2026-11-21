// @ts-check
/**
 * A module of the Learning Studio taught to the authoring standard (content/workbench-learning-module; designs/learning-studio/AUTHORING.md),
 * checked against everything it names. Pure: the studio's server (src/server/workbench/learning-admin.js) runs it on every module at
 * startup and does not start with a problem; scripts/learning/check-module.mjs runs it on a file while it is written.
 *
 * What it checks: the module is one of its course's; every unit of the module is taught by a scenario lesson, and no other; every
 * scenario lesson takes the studio's stages (content/workbench-learning standard.sequence) once each, in order, and its execution
 * realization has mechanics; one boundaries, lessons, scenario, laboratory and proof section; every proof obligation, condition,
 * boundary, disposition and reference it names exists; the contract view draws every boundary and a flow for every scenario lesson's
 * unit; the convergence diagram forks or joins; the responsibility view maps each of its nodes onto the contract view; both views name
 * a scenario's flow as its scenario lesson and take the scenarios they share in the same order; and the module's and its laboratory's
 * addresses are no lab's or lesson's.
 */

/** The one section of a kind, or undefined. @param {any} module @param {string} kind */
export const sectionOf = (module, kind) => module.sections.find((/** @type {any} */ s) => s.kind === kind);

/** The stage by its contract identity and source pointer. @param {{value:any, pointer:string}} taught @param {string} kind */
export function teachingStage(taught, kind) {
  const index = taught.value.stages.findIndex((/** @type {any} */ stage) => stage.stage === kind);
  return { value: taught.value.stages[index], pointer: `${taught.pointer}/stages/${index}` };
}

/**
 * The published references a module cites, each once, in the order it cites them: its scenarios' execution realizations', then its
 * laboratory's realization's (content/workbench-learning-references). The reference reader lists the module among those that use it.
 * @param {any} module @returns {string[]}
 */
export const moduleReferences = (module) => [...new Set(module.sections.flatMap((/** @type {any} */ s) => [
  ...(s.kind === 'lessons' ? s.lessons.flatMap((/** @type {any} */ l) => l.stages.flatMap((/** @type {any} */ st) => st.parts.filter((/** @type {any} */ p) => p.kind === 'mechanics').flatMap((/** @type {any} */ p) => p.references))) : []),
  ...(s.kind === 'laboratory' ? s.realization.references : []),
]))];

/**
 * The scenario flows of a module's two views (its contract view and its responsibility view) that are not named as their scenario
 * lessons, "<lesson id> <lesson title>", with the name each should have: a scenario keeps one identity across its views
 * (designs/learning-studio/AUTHORING.md §5). A unit one scenario teaches is that scenario's in both views; a unit taught as two (01.4A and
 * 01.4B) has a flow for each in the contract view, the one its name begins, and the responsibility view draws the unit once, in its own
 * name. scripts/learning/name-flows.mjs renames them; moduleProblems refuses them.
 * @param {any} M the module @param {(id: string) => any} diagram each diagram's spec by id (undefined for one that is not declared)
 * @returns {{diagram: any, flow: any, name: string}[]}
 */
export function scenarioFlowNames(M, diagram) {
  const lessons = sectionOf(M, 'lessons')?.lessons ?? [];
  /** @type {Map<string, any[]>} */
  const byUnit = new Map();
  for (const l of lessons) byUnit.set(l.unit, [...(byUnit.get(l.unit) ?? []), l]);
  const name = (/** @type {any} */ l) => `${l.id} ${l.title}`;
  /** @type {{diagram: any, flow: any, name: string}[]} */
  const out = [];
  for (const [id, contract] of /** @type {[string | undefined, boolean][]} */ ([[sectionOf(M, 'boundaries')?.diagram, true], [sectionOf(M, 'views')?.realization.diagram, false]])) {
    const spec = id ? diagram(id) : undefined;
    for (const flow of spec?.flows ?? []) {
      const taught = byUnit.get(flow.unit) ?? [];
      const l = taught.length === 1 ? taught[0] : contract ? taught.find((x) => flow.label.startsWith(`${x.id} `)) : undefined;
      if (l && flow.label !== name(l)) out.push({ diagram: spec, flow, name: name(l) });
    }
  }
  return out;
}

/**
 * Every problem of one module.
 * @param {any} M the module
 * @param {{catalog: any, stages: readonly string[], references: {has: (id: string) => boolean}, labIds: {has: (id: string) => boolean}, diagram: (id: string) => any}} kit
 *   the catalog, the studio's stages in order, the published references and the worked labs by id, and each diagram's spec by id (undefined
 *   for one that is not declared)
 * @returns {string[]}
 */
export function moduleProblems(M, { catalog, stages, references, labIds, diagram }) {
  /** @type {string[]} */
  const problems = [];
  const say = (/** @type {string} */ m) => problems.push(m);
  const course = catalog.courses.find((/** @type {any} */ c) => c.id === M.course);
  const mod = course?.modules.find((/** @type {any} */ m) => m.id === M.module);
  if (!mod) return [`the catalog has no module ${M.module} in ${M.course}`];
  const units = (course.maturity === 'briefs' ? mod.briefs : mod.lessons).map((/** @type {any} */ u) => u.id);
  const sections = M.sections;
  const ids = sections.map((/** @type {any} */ s) => s.id);
  if (new Set(ids).size !== ids.length) say('two sections share an id');
  const one = (/** @type {string} */ kind) => {
    const xs = sections.filter((/** @type {any} */ s) => s.kind === kind);
    if (xs.length !== 1) say(`the module has ${xs.length} ${kind} sections; it needs one`);
    return xs[0];
  };
  const B = one('boundaries');
  const LS = one('lessons');
  one('scenario');
  const LAB = one('laboratory');
  const P = one('proof');
  if (!B || !LS || !LAB || !P) return problems;
  const proof = new Set(P.obligations.map((/** @type {any} */ o) => o.id));
  const boundaries = new Map(B.items.map((/** @type {any} */ b) => [b.id, b]));
  const conditions = new Set(LAB.conditions.map((/** @type {any} */ c) => c.id));
  const lessonIds = new Set(LS.lessons.map((/** @type {any} */ l) => l.id));
  // The scenarios: every unit of the module taught, and no other; the stages in the studio's order.
  for (const u of units) if (!LS.lessons.some((/** @type {any} */ l) => l.unit === u)) say(`unit ${u} has no scenario lesson`);
  for (const l of LS.lessons) {
    if (!units.includes(l.unit)) say(`scenario lesson ${l.id} names unit ${l.unit}, which ${M.module} does not declare`);
    if (!l.id.startsWith(l.unit)) say(`scenario lesson ${l.id} is not an id of its unit ${l.unit}`);
    if (l.stages.map((/** @type {any} */ s) => s.stage).join() !== stages.join()) say(`scenario lesson ${l.id} takes the stages ${l.stages.map((/** @type {any} */ s) => s.stage).join(', ')}; the studio's are ${stages.join(', ')}`);
    for (const s of l.stages) for (const p of s.parts) {
      if (p.kind === 'proof') for (const id of p.obligations) if (!proof.has(id)) say(`${l.id}: no proof obligation ${id}`);
      if (p.kind === 'laboratory') for (const id of p.conditions) if (!conditions.has(id)) say(`${l.id}: no condition ${id}`);
      if (p.kind === 'mechanics') {
        for (const id of p.satisfies) if (!proof.has(id)) say(`${l.id}: its mechanics satisfy ${id}, no proof obligation`);
        for (const id of p.references) if (!references.has(id)) say(`${l.id}: no reference ${id}`);
      }
    }
    if (!l.stages.find((/** @type {any} */ s) => s.stage === 'realization')?.parts.some((/** @type {any} */ p) => p.kind === 'mechanics')) say(`${l.id}: its execution realization has no mechanics`);
  }
  // The laboratory: every condition decided by a boundary, with a disposition that boundary declares, and taught somewhere.
  for (const c of LAB.conditions) {
    const b = boundaries.get(c.boundary);
    if (!b) say(`condition ${c.id}: no boundary ${c.boundary}`);
    else if (!b.dispositions.includes(c.disposition)) say(`condition ${c.id}: ${b.name} declares no disposition "${c.disposition}"`);
    for (const id of c.proof) if (!proof.has(id)) say(`condition ${c.id}: no proof obligation ${id}`);
    if (!lessonIds.has(c.taught) && !ids.includes(c.taught)) say(`condition ${c.id} is taught in ${c.taught}: no scenario lesson or section has that id`);
  }
  for (const id of LAB.realization.references) if (!references.has(id)) say(`the laboratory: no reference ${id}`);
  const used = new Set(LS.lessons.flatMap((/** @type {any} */ l) => l.stages.flatMap((/** @type {any} */ s) => s.parts.filter((/** @type {any} */ p) => p.kind === 'laboratory').flatMap((/** @type {any} */ p) => p.conditions))));
  for (const c of LAB.conditions) if (!used.has(c.id) && !ids.includes(c.taught)) say(`condition ${c.id} is in no scenario lesson's observation stage`);
  // The addresses: the module's and its laboratory's, no lab's or lesson's.
  for (const slug of [M.slug, LAB.slug]) if (labIds.has(slug) || /^[0-9]{2}-[0-9]{1,2}$/.test(slug)) say(`the address ${slug} is a lab's or a lesson's`);
  if (M.slug === LAB.slug) say('the module and its laboratory share an address');
  // The diagrams: the contract view, its nodes the boundaries and its flows the scenarios; the others it places.
  const contractView = diagram(B.diagram);
  if (!contractView) say(`the contract view ${B.diagram} is not declared`);
  else {
    const nodes = new Set(contractView.nodes.map((/** @type {any} */ n) => n.id));
    for (const id of boundaries.keys()) if (!nodes.has(id)) say(`the contract view ${B.diagram} has no node for the boundary ${id}`);
    const flowUnits = (contractView.flows ?? []).map((/** @type {any} */ f) => f.unit);
    for (const l of LS.lessons) if (!flowUnits.includes(l.unit)) say(`the contract view ${B.diagram} has no flow for ${l.unit}`);
  }
  const C = sectionOf(M, 'convergence');
  if (C) {
    const spec = diagram(C.diagram);
    if (!spec) say(`the convergence diagram ${C.diagram} is not declared`);
    else if (!(spec.flows ?? []).some((/** @type {any} */ f) => f.steps?.some((/** @type {string[]} */ s) => s.length > 1))) say(`the convergence diagram ${C.diagram} has no step that fans out or in`);
  }
  const V = sectionOf(M, 'views');
  if (V) {
    const spec = diagram(V.realization.diagram);
    if (!spec) say(`views: ${V.realization.diagram} is not declared`);
    else if (contractView) {
      const realizationNodes = new Set(spec.nodes.map((/** @type {any} */ n) => n.id));
      const contractNodes = new Set(contractView.nodes.map((/** @type {any} */ n) => n.id));
      for (const [from, to] of Object.entries(V.realization.realizes)) {
        if (!realizationNodes.has(from)) say(`views: ${V.realization.diagram} has no node ${from}`);
        if (!contractNodes.has(/** @type {string} */ (to))) say(`views: ${from} realizes ${to}, which the contract view does not draw`);
      }
      for (const n of realizationNodes) if (!(n in V.realization.realizes)) say(`views: ${V.realization.diagram}'s node ${n} realizes nothing`);
      // One identity across the views: the scenarios both draw come in the same order.
      const order = (/** @type {any} */ s) => [...new Set((s.flows ?? []).map((/** @type {any} */ f) => f.unit))];
      const shared = new Set(order(spec));
      const inContract = order(contractView).filter((u) => shared.has(u));
      if (inContract.join() !== order(spec).filter((u) => inContract.includes(u)).join()) say(`views: ${V.realization.diagram} takes the scenarios ${order(spec).join(', ')}, the contract view ${order(contractView).join(', ')}; both views take them in the same order`);
    }
  }
  for (const { diagram: spec, flow, name } of scenarioFlowNames(M, diagram)) say(`${spec.id}: flow ${flow.id} is named "${flow.label}", but its scenario lesson is "${name}" (node scripts/learning/name-flows.mjs names it)`);
  return problems;
}
