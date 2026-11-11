// @ts-check
/**
 * Estate reading kinds (contracts/policy/estate-readings.schema.json), loaded through the contract-validating
 * data loader: an invalid file stops the server at startup with every violation listed. Each kind names a
 * SideFX API read and the projection that turns its answer into one value (docs/sfx-api-integration-plan.md,
 * section 4.6). `readingKinds` is the source of the generated enum contracts/generated/reading-kinds.json,
 * which the capture post and page content that cites a reading are checked against.
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {'readCircuits'} EstateOperationName
 * @typedef {import('../lib/projection.js').Projection} Projection
 * @typedef {{title: string, operation: EstateOperationName, projection: Projection}} ReadingKind
 * @typedef {{readings: Record<string, ReadingKind>}} EstateReadingsPolicy
 */

/** @type {EstateReadingsPolicy} */
export const estateReadingsPolicy = Object.freeze((({ $schema, ...p }) => p)(loadData('policy/estate-readings.json')));

/** Every declared kind, in file order. */
export const readingKinds = Object.freeze(Object.keys(estateReadingsPolicy.readings));
