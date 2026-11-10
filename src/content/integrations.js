// @ts-check
/**
 * Integrations shown on /integrations, grouped by category.
 * Every integration listed here is planned; none is available yet, so describe each in planned
 * wording (no availability, partnership or certification claims). Edit freely — the page renders
 * whatever is listed.
 * DATA: src/content/integrations.json (contract: contracts/content/integrations.schema.json).
 *
 * @typedef {Object} Integration
 * @property {string} name
 * @property {string} text   one line, plain text
 *
 * @typedef {Object} IntegrationCategory
 * @property {string} id     URL fragment (#id)
 * @property {string} title
 * @property {string} icon   icon name from src/views/components.js
 * @property {string} blurb
 * @property {Integration[]} items
 */
import { loadContent } from './load.js';

/** @type {IntegrationCategory[]} */
export const categories = loadContent('integrations.json').categories;
