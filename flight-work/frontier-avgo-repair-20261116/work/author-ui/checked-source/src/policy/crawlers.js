// @ts-check
/**
 * Crawler policy (robots.txt rules), loaded through the contract-validating data loader: an invalid
 * policy stops the server at startup with every violation listed (contracts/policy/crawlers.schema.json).
 */
import { loadData } from '../lib/data.js';

/** @typedef {{rules: {userAgent: string, allow: string[], disallow: string[]}[]}} CrawlerPolicy */

/** @type {CrawlerPolicy} */
export const crawlerPolicy = Object.freeze((({ $schema, ...policy }) => policy)(loadData('policy/crawlers.json')));
