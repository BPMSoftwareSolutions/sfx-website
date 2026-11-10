// @ts-check
/**
 * Copy of the public CMS pages and the share targets (src/content/articles.json, contract
 * contracts/content/articles.schema.json). The articles themselves live in the content store.
 */
import { loadContent } from './load.js';

/**
 * @typedef {{id: string, label: string, url: string}} ShareTarget
 * @typedef {{
 *   listing: Record<string, string>,
 *   article: Record<string, string> & {kinds: {article: string, post: string}},
 *   videos: Record<string, string>,
 *   feed: {title: string, subtitle: string, linkTitle: string},
 *   share: ShareTarget[],
 *   months: string[],
 * }} ArticlesCopy
 */

/** @type {ArticlesCopy} */
export const articlesCopy = (({ $schema, ...copy }) => copy)(loadContent('articles.json'));
