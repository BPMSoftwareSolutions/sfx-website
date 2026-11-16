// @ts-check
/**
 * Changelog entries, newest first. Rendered at /changelog and published as an Atom feed at /changelog.xml.
 * DATA: src/content/changelog.json (contract: contracts/content/changelog.schema.json).
 *
 * @typedef {Object} ChangelogEntry
 * @property {string} slug      unique, URL-safe; used as the #anchor on /changelog
 * @property {string} date      ISO date, YYYY-MM-DD
 * @property {string} title
 * @property {string} summary   one or two sentences, plain text
 * @property {string[]} [items] bullet points, plain text
 * @property {string[]} [tags]
 */
import { loadContent } from './load.js';

/** @type {ChangelogEntry[]} */
export const entries = loadContent('changelog.json').entries;
