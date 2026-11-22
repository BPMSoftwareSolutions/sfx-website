// @ts-check
/**
 * Finding a workbench form in rendered markup the way a browser user would, by what it does: its action and
 * the fields it posts (docs/workbench-plan.md; the form conventions are in src/views/workbench/forms.js, and
 * every designed view follows them). Shared by the workbench's observation runs, so the views and the engine agree on forms
 * without naming any markup structure.
 */
import { formFields } from './cms-admin.js';

/**
 * The fields of the first form posting to `action` whose fields include every `match` entry, or null.
 * @param {string} html @param {string} action @param {Record<string, string>} match e.g. {intent: 'approve', turn: 't0a1b2c3d4e'}
 * @returns {URLSearchParams | null}
 */
export function workbenchForm(html, action, match) {
  for (const m of html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)) {
    const fields = formFields(m[0], action);
    if (fields && Object.entries(match).every(([k, v]) => fields.get(k) === v)) return fields;
  }
  return null;
}

/**
 * Every form posting to `action` with the given intent, as field sets (one per move target, for example).
 * @param {string} html @param {string} action @param {string} intent
 * @returns {URLSearchParams[]}
 */
export function workbenchForms(html, action, intent) {
  /** @type {URLSearchParams[]} */
  const out = [];
  for (const m of html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)) {
    const fields = formFields(m[0], action);
    if (fields && fields.get('intent') === intent) out.push(fields);
  }
  return out;
}
