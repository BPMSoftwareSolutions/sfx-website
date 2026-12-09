// @ts-check
/**
 * System endpoint paths (health, feeds, admin, aliases), loaded through the contract-validating data
 * loader: an invalid file stops the server at startup (contracts/policy/endpoints.schema.json).
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {{health: string, ready: string, robots: string, sitemap: string, feed: string, admin: string, adminCsv: string, adminContent: string, adminWorkbench: string, adminSignIn: string, adminSignOut: string, adminBreakGlass: string, articlesFeed: string, media: string, marks: string, designs: string, stylesheet: string, aliases: Record<string, string>}} Endpoints
 */

/** @type {Endpoints} */
export const endpoints = Object.freeze((({ $schema, ...e }) => ({ ...e, aliases: Object.freeze({ ...e.aliases }) }))(loadData('policy/endpoints.json')));
