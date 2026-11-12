// @ts-check
/**
 * The workbench views' words and how values go into them. Every string comes from src/content/workbench.json
 * (contracts/content/workbench.schema.json): `ui` for the views' own strings, `notices` for a post's outcome,
 * `pages` for titles. Placeholders are {name}; fill() and fillHtml() put values in with a function
 * replacement, so a value is always text (or trusted markup the views built), never a replacement pattern.
 */
import { html } from '../../lib/html.js';
import { workbenchCopy } from '../../content/workbench.js';

/** The views' own strings (contracts/content/workbench.schema.json `ui`). @type {any} */
export const ui = workbenchCopy.ui;
/** One message per notice code. @type {Record<string, string>} */
export const notices = workbenchCopy.notices;
/** Titles and descriptions per view. @type {Record<string, {title: string, description: string}>} */
export const pageCopy = workbenchCopy.pages;

const PLACEHOLDER = /\{([a-zA-Z]+)\}/g;

/**
 * A copy string with its placeholders filled, as text.
 * @param {string} template
 * @param {Record<string, string | number>} [values]
 */
export function fill(template, values = {}) {
  return template.replace(PLACEHOLDER, (whole, key) => (Object.hasOwn(values, key) ? String(values[key]) : whole));
}

/**
 * A copy string with its placeholders filled by markup (a <time>, a <code>): the copy is escaped, the values
 * are kept as the views built them.
 * @param {string} template
 * @param {Record<string, unknown>} values
 */
export function fillHtml(template, values) {
  return html`${template.split(/(\{[a-zA-Z]+\})/).map((part) => {
    const key = /^\{([a-zA-Z]+)\}$/.exec(part)?.[1];
    return key && Object.hasOwn(values, key) ? values[key] : part;
  })}`;
}

/** "1 conversation" or "4 conversations". @param {number} count */
export const conversationCount = (count) => (count === 1 ? ui.side.countOne : fill(ui.side.countMany, { count }));

/** A count in the copy's words, its one form or its many: "1 service", "3 services". @param {number} n @param {string} one @param {string} many */
export const counted = (n, one, many) => (n === 1 ? one : fill(many, { count: n }));
