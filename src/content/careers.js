// @ts-check
/**
 * Open roles shown on /careers. Each "Apply" button links to /contact?topic=careers&role=<slug>,
 * and the contact form shows "Applying for: <title>" when the slug matches.
 * DATA: src/content/careers.json (contract: contracts/content/careers.schema.json).
 *
 * @typedef {Object} Role
 * @property {string} slug              URL-safe, unique
 * @property {string} title
 * @property {string} team
 * @property {string} location
 * @property {string} type
 * @property {string} summary
 * @property {string[]} responsibilities
 * @property {string[]} requirements
 */
import { loadContent } from './load.js';

/** @type {Role[]} */
export const roles = loadContent('careers.json').roles;

/** @param {string | undefined} slug */
export function findRole(slug) {
  return slug ? roles.find((r) => r.slug === slug) : undefined;
}
