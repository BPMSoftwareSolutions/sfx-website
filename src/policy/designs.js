// @ts-check
/**
 * The designs policy (contracts/policy/designs.schema.json): how the repository's designs are published (scripts/designs/publish.mjs, which
 * serves each on the publishing machine through scripts/designs/host.mjs) and served live by the app (src/server/workbench/designs-store.js),
 * loaded through the contract-validating data loader.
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
 *   start: {waitMs: number, probeMs: number, giveUpMs: number, outputLines: number},
 *   publish: {skip: string[], read: string[], concurrency: {requests: number, uploads: number}, uploadSeconds: number},
 *   list: {seconds: number},
 * }} DesignsPolicy
 */

/** @type {DesignsPolicy} */
export const designsPolicy = Object.freeze((({ $schema, ...p }) => p)(loadData('policy/designs.json')));
