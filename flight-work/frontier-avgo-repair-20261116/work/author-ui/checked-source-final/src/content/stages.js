// @ts-check
/**
 * The product stage tour: Intake → Plan → Agents → Build, bracketed by where it starts and ends.
 * Used by the product hub (stage cards), the home page (stage strip) and the stage pages
 * (previous/next navigation).
 * DATA: src/content/stages.json (contract: contracts/content/stages.schema.json).
 *
 * @typedef {Object} Stage
 * @property {string} href     route path of the stage page
 * @property {string} label
 * @property {string} icon     icon name (src/views/components.js)
 * @property {string} fig      figure caption, e.g. "Fig 1.1"
 * @property {string} summary  one line, used on the home page
 * @property {string} text     longer description, used on the product hub
 *
 * @typedef {{href: string, label: string}} TourStop
 * @typedef {{start: TourStop, stages: Stage[], end: TourStop}} StageTour
 */
import { loadContent } from './load.js';

const data = loadContent('stages.json');

/** @type {StageTour} */
export const stageTour = { start: data.start, stages: data.stages, end: data.end };

export const stages = stageTour.stages;
