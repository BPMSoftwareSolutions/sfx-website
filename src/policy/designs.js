// @ts-check
/**
 * The designs policy (contracts/policy/designs.schema.json): how Workbench › Designs serves the repository's designs on the machine running
 * the app (src/server/workbench/design-host.js), loaded through the contract-validating data loader.
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {{
 *   folder: string, host: string,
 *   server: {entry: string, portFlag: string, watch: {folder: string, extensions: string[]}},
 *   readme: string,
 *   pages: {extensions: string[], first: string, depth: number, most: number},
 *   about: {chars: number},
 *   files: {roots: string[], index: string, types: Record<string, string>, other: string},
 *   start: {waitMs: number, probeMs: number, giveUpMs: number, refreshSeconds: number, outputLines: number},
 * }} DesignsPolicy
 */

/** @type {DesignsPolicy} */
export const designsPolicy = Object.freeze((({ $schema, ...p }) => p)(loadData('policy/designs.json')));
