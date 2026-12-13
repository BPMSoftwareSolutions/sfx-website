// @ts-check
/**
 * What a candidate is held to, pure, the same in the browser and in Node: the placeholders a text carries, the facts its words state by an
 * editorial rule, and whether a rule holds for a passage. The projector's own checks (excerpt, facts, placeholders, fields) are project.py's,
 * run by the Python kernel; scripts/check.mjs runs it on every revision. These are the rules' (data/rules.json), as apply-editorial-rules holds them.
 *
 *   slots(text)                         the placeholders, sorted: {done}, {files}
 *   sameSlots(a, b)                     whether two texts carry the same placeholders as many times
 *   applies(rule, unit, role)           whether a rule holds candidates of this unit and role
 *   heldBy(rule, passage, text)         { holds, found }: found are the facts the words state that the passage doesn't have
 */

/** @param {string} text */
export const slots = (text) => (String(text).match(/\{[A-Za-z_][A-Za-z_0-9]*\}/g) ?? []).sort();

/** @param {string} a @param {string} b */
export const sameSlots = (a, b) => slots(a).join() === slots(b).join();

/** @param {any} rule @param {string} unit @param {string} role */
export const applies = (rule, unit, role) => rule.applies.units.includes(unit) && rule.applies.roles.includes(role);

/** The facts a text states by a rule's words. @param {any} rule @param {string} text */
export const statedBy = (rule, text) => rule.implies.filter((/** @type {any} */ x) => x.words.some((/** @type {string} */ w) => String(text).toLowerCase().includes(w))).map((/** @type {any} */ x) => x.fact);

/** @param {any} rule @param {{ facts: string[] }} passage @param {string} text */
export function heldBy(rule, passage, text) {
  const found = statedBy(rule, text).filter((f) => !passage.facts.includes(f));
  return { holds: found.length === 0, found };
}
