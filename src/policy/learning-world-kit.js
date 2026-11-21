// @ts-check
import { worldPolicy } from './learning-world.js';
import { loadData } from '../lib/data.js';
import { canonicalDigest } from '../lib/authoring.js';
import { sectionOf } from '../lib/learning-modules.js';
import { resolvePointer } from '../lib/projection.js';
import { fill, NEW, Q } from '../lib/learning-scene-world-plan.js';
import { rigProblems } from '../lib/spatial-rig.js';
import { spatialObjects, spatialPolicy } from './learning-spatial.js';
import { diagramKit } from './learning-diagram.js';
import { worldQuestions } from './learning-scene-conveyor.js';

const catalogFile = 'src/content/workbench-learning-catalog.json';
const studioFile = 'src/content/workbench-learning.json';
const studioCopy = loadData('content/workbench-learning.json');
const kit = loadData('content/learning-world-kit.json');
export const stage = Object.freeze(loadData('policy/learning-world-stage.json'));
export const cast = Object.freeze(loadData('content/learning-world-cast.json'));
export const film = Object.freeze(loadData('content/learning-world-film.json'));
export const words = Object.freeze(loadData('content/learning-world-words.json'));
export const editions = Object.freeze(loadData('content/learning-world-editions.json'));
export const broadcast = Object.freeze(loadData('content/learning-world-broadcast.json'));

/** @param {Record<string, any>} recipes @param {string[]} wanted */
function assemble(recipes, wanted) {
  return Object.freeze(Object.fromEntries(Object.entries(recipes).map(([id, recipe]) => {
    const { shell, assembly, motion, tool, ...words } = recipe;
    const parts = kit.parts[shell];
    const actions = kit.motion[motion];
    if (!parts || !actions) throw new Error(`Asset kit recipe ${id} names missing shapes or motion`);
    const joints = assembly.map((/** @type {{joint:string, parts:string}} */ link) => {
      const joint = kit.joints[link.joint], geometry = kit.parts[link.parts];
      if (!joint || !geometry) throw new Error(`Asset kit recipe ${id} names a missing joint or its parts`);
      return { ...joint, parts: geometry };
    });
    const rig = { joints, actions, ...(tool ? { tool } : {}) };
    const problems = rigProblems(id, parts, rig, { wanted });
    if (problems.length) throw new Error(problems.join('\n'));
    return [id, Object.freeze({ ...words, parts, rig })];
  })));
}
export const figures = assemble(kit.people, ['run', 'point', 'react', stage.walk.action]);
export const machines = assemble(kit.machines, [spatialPolicy.triggers.arrive]);
/** One authored part selection. A retained scene stores these references, never expanded geometry.
 * @typedef {{base:string,clothing?:string,color?:string,prop?:string,fitting?:string,motion?:string}} KitVariantReference
 */
const componentKit = kit.components;
/** @param {string} base */
const groupOf = (base) => Object.hasOwn(figures, base) ? 'people' : Object.hasOwn(machines, base) ? 'machines' : null;

/**
 * Assemble a compatible selection using the same object and rig structure as the base asset. Ids
 * include only the selected references, so a stored scene can reconstruct an asset for playback.
 * @param {string} base @param {Partial<KitVariantReference>} choices
 */
export function kitVariant(base, choices) {
  const group = groupOf(base);
  if (!group) throw new Error(`Asset kit has no base recipe ${base}`);
  const source = group === 'people' ? figures[base] : machines[base];
  const rule = componentKit.groups[group];
  for (const slot of Object.keys(choices)) {
    if (slot !== 'base' && !rule.slots.includes(slot)) throw new Error(`Asset kit ${base} has no ${slot} slot`);
  }
  /** @type {KitVariantReference} */
  const reference = { base };
  for (const slot of rule.slots) {
    const selection = choices[slot];
    if (!selection || selection === 'original') continue;
    if (!Object.hasOwn(componentKit.parts[slot], selection)) throw new Error(`Asset kit ${base} has no ${slot} component ${selection}`);
    if (slot === 'fitting' && !Object.hasOwn(componentKit.mounts, base)) throw new Error(`Asset kit ${base} has no compatible fitting mount`);
    reference[slot] = selection;
  }
  if (Object.keys(reference).length === 1) return { id: base, type: source, ref: null };

  const component = (/** @type {keyof KitVariantReference} */ slot) => componentKit.parts[slot][reference[slot]];
  const { paint } = rule;
  const finish = component('color');
  const color = (/** @type {any[]} */ parts) => finish
    ? parts.map((part, i) => paint.parts.includes(i) ? { ...part, color: finish.color } : part)
    : parts;
  const replacement = { ...component('clothing')?.replace, ...component('prop')?.replace };
  const joints = source.rig.joints.map((/** @type {any} */ joint) => {
    const pieces = replacement[joint.id] ? kit.parts[replacement[joint.id]] : joint.parts;
    if (!pieces) throw new Error(`Asset kit ${base} names missing fitted geometry for ${joint.id}`);
    return { ...joint, parts: paint.joint === joint.id ? color(pieces) : pieces };
  });
  const homes = new Map(joints.map((/** @type {any} */ joint) => [joint.id, joint.home]));
  for (const id of Object.keys(replacement)) if (!homes.has(id)) throw new Error(`Asset kit ${base} cannot attach a component to ${id}`);
  const fitting = component('fitting');
  const mounted = fitting ? kit.parts[fitting.parts].map((/** @type {any} */ part) => ({
    ...part, at: part.at.map((/** @type {number} */ value, /** @type {number} */ i) => value + componentKit.mounts[base][i]),
  })) : [];
  const shell = paint.joint ? source.parts : color(source.parts);
  const parts = mounted.length ? [...shell, ...mounted] : shell;
  const motion = component('motion');
  const actions = motion ? Object.fromEntries(Object.entries(source.rig.actions).map(([action, raw]) => {
    const track = /** @type {any} */ (raw);
    const keys = track.keys.map((/** @type {any} */ key) => ({
      at: key.at,
      joints: Object.fromEntries(Object.entries(key.joints).map(([id, raw]) => {
        const value = /** @type {number} */ (raw);
        const home = /** @type {number} */ (homes.get(id));
        return [id, home + (value - home) * motion.amplitude];
      })),
    }));
    return [action, { ...track, seconds: track.seconds * motion.seconds, keys }];
  })) : source.rig.actions;
  const rig = { ...source.rig, joints, actions };
  const wanted = group === 'people' ? ['run', 'point', 'react', stage.walk.action] : [spatialPolicy.triggers.arrive];
  const id = `kit-${canonicalDigest(reference).slice(7, 31)}`;
  const problems = rigProblems(id, parts, rig, { wanted });
  if (problems.length) throw new Error(problems.join('\n'));
  const labelHeight = Math.max(source.labelHeight, ...mounted.map((/** @type {any} */ part) => part.at[1] + part.size[1]));
  return { id, type: { ...source, parts, rig, labelHeight }, ref: reference };
}

/**
 * System One selects independently among components the base can mount. The state describes just
 * the scene assets that need selections. Existing named cast already pins their own appearance.
 * @param {string} description @param {any} plan @param {Record<string,any>} answers
 */
export function kitQuestions(description, plan, answers) {
  const newPeople = plan.people.filter((/** @type {any} */ person) => answers[Q.who(person.id)]?.choice === NEW)
    .map((/** @type {any} */ person) => ({ id: person.id, name: person.name, description: fill(worldQuestions.type.ask.asset, person), base: answers[Q.figure(person.id)].choice }));
  const equipment = [
    ...plan.machines.map((/** @type {any} */ machine) => ({ id: machine.id, name: machine.name, description: machine.does, base: answers[Q.machine(machine.id)].choice })),
    ...plan.parts.map((/** @type {any} */ part) => ({ id: part.id, name: part.label, description: part.does, base: answers[Q.part(part.id)].choice }))
      .filter((/** @type {any} */ part) => Object.hasOwn(machines, part.base) && !Object.hasOwn(studio, part.base)),
  ];
  const assets = [...newPeople, ...equipment];
  /** @type {Record<string, any>} */
  const questions = {};
  const offered = assets.map((asset) => {
    const group = groupOf(asset.base);
    if (!group) throw new Error(`Asset kit has no compatible base for ${asset.name}`);
    const slots = componentKit.groups[group].slots.filter((/** @type {string} */ slot) => slot !== 'fitting' || Object.hasOwn(componentKit.mounts, asset.base));
    for (const slot of slots) {
      questions[`kit:${asset.id}:${slot}`] = { type: 'choice', instructions: fill(componentKit.questions[slot], asset), criteria: {
        original: componentKit.original.meaning,
        ...Object.fromEntries(Object.entries(componentKit.parts[slot]).map(([id, component]) => [id, /** @type {any} */ (component).meaning])),
      } };
    }
    return { id: asset.id, base: asset.base, slots };
  });
  return {
    request: { state: { description, assets }, questions, model: worldQuestions.type.model },
    references(/** @type {Record<string,any>} */ result) {
      return Object.fromEntries(offered.map(({ id, base, slots }) => [id, {
        base, ...Object.fromEntries(slots.map((/** @type {string} */ slot) => [slot, result[`kit:${id}:${slot}`].choice]).filter((/** @type {string[]} */ [, choice]) => choice !== 'original')),
      }]));
    },
  };
}

export const studio = spatialObjects.types;
const worldRevision = canonicalDigest({ kit, studio, studioCopy, stage, cast, film, words, editions, broadcast, worldPolicy, spatialPolicy, diagramKit, worldQuestions });

for (const person of cast.characters) {
  if (!Object.hasOwn(figures, person.object)) throw new Error(`No asset kit recipe for cast member ${person.id}`);
}

/** @typedef {{course: string, module: string, lesson: string}} LessonBinding */

/** The lesson every business-world episode is composed to teach: declared in the world questions (policy/learning-scene-world-questions
 * assemble), never chosen per request. A retained episode keeps the binding it was composed with (its episode's teaches).
 * @type {Readonly<LessonBinding>} */
export const worldBinding = Object.freeze({ course: worldQuestions.assemble.course, module: worldQuestions.assemble.module, lesson: worldQuestions.assemble.lesson });

/** @param {any} module @param {string} kind */
function section(module, kind) {
  const value = sectionOf(module, kind);
  return { value, pointer: `/sections/${module.sections.indexOf(value)}` };
}

/** Read by section kind and lesson ID. The catalog/module data are injected by the Studio. @param {LessonBinding} binding @param {{modules: readonly any[], catalog: any}} data */
export function worldVocabulary(binding, { modules, catalog }) {
  const lesson = modules.find((item) => item.course === binding.course && item.module === binding.module);
  if (!lesson) return null;
  const lessons = section(lesson, 'lessons');
  const index = lessons.value.lessons.findIndex((/** @type {any} */ item) => item.id === binding.lesson);
  const ci = catalog.courses.findIndex((/** @type {any} */ item) => item.id === binding.course);
  const mi = catalog.courses[ci]?.modules.findIndex((/** @type {any} */ item) => item.id === binding.module) ?? -1;
  if (index < 0 || ci < 0 || mi < 0) return null;
  const value = lessons.value.lessons[index];
  const taught = { index, value, pointer: `${lessons.pointer}/lessons/${index}` };
  const teaching = {
    lessons, boundaries: section(lesson, 'boundaries'), laboratory: section(lesson, 'laboratory'), proof: section(lesson, 'proof'),
  };
  const catalogModule = catalog.courses[ci].modules[mi];
  const unitKind = catalog.courses[ci].maturity === 'briefs' ? 'briefs' : 'lessons';
  const unitIndex = catalogModule[unitKind].findIndex((/** @type {any} */ item) => item.id === value.unit);
  const unitAt = `/courses/${ci}/modules/${mi}/${unitKind}/${unitIndex}`;
  const catalogQuestion = unitKind === 'briefs' && unitIndex >= 0 ? { from: catalogFile, pointer: `${unitAt}/learnerQuestion` }
    : { from: lesson.source.file, pointer: '/gate' };
  const lessonFile = lesson.source.file;
  const lessonDigest = `sha256:${lesson.source.digest}`;
  const documents = new Map([[lessonFile, lesson], [catalogFile, catalog], [studioFile, studioCopy]]);
  const revision = canonicalDigest({ worldRevision, lessonDigest, catalogQuestion, question: textOf(catalogQuestion, documents).text });
  return {
    binding, taught, teaching, lesson, lessonFile, lessonDigest, catalog, catalogQuestion, documents, revision,
    observationRules: worldPolicy.observations,
    cast, film, figures, world: machines, studio, stage, bw: { textOf },
    episodeLimits: worldPolicy.episodeLimits,
  };
}

/** @param {any} v */
export function isText(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const keys = Object.keys(v).sort().join(',');
  return keys === 'authored' || keys === 'from,pointer' || keys === 'from,quote' || keys === 'composed,run';
}

/** @param {any} t @param {Map<string, any>} [documents] */
export function textOf(t, documents) {
  if ('authored' in t) return { text: t.authored };
  if ('composed' in t) return { text: t.composed, run: t.run };
  if ('quote' in t) return { text: t.quote, from: t.from };
  const value = resolvePointer(documents?.get(t.from), t.pointer);
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${t.from}#${t.pointer} does not identify lesson text`);
  return { text: value, from: t.from, pointer: t.pointer };
}

/** @param {any} v @param {Map<string, any>} documents @returns {any} */
export function resolveWorldText(v, documents) {
  if (isText(v)) return textOf(v, documents).text;
  if (Array.isArray(v)) return v.map((item) => resolveWorldText(item, documents));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([key, value]) => [key, resolveWorldText(value, documents)]));
  return v;
}

