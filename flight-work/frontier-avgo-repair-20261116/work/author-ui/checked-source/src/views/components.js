// @ts-check
/**
 * Barrel: the public component surface pages import from. The implementations live in
 *   primitives.js                 stable building blocks (hero, sections, grids, buttons, CTA band, brand mark)
 *   icons.js                      the icon registry (source of the generated icon-names enum)
 *   features/product-mock.js      product-illustration pieces (mock window, illustrative label, issue row, agent line)
 *   features/error-hero.js        404/500 hero
 *   features/toptal-badge.js      footer badge (rendered through layout.js footer features)
 *
 * Names and signatures exported here are a contract used by every page: extend freely, but don't
 * change existing parameters.
 */
export { brandMark, button, section, pageHero, sectionHead, featureGrid, steps, checklist, split, quote, ctaBand } from './primitives.js';
export { icon, iconNames } from './icons.js';
export { mockWindow, illustrativeLabel, issueRow, agentLine } from './features/product-mock.js';
export { errorHero } from './features/error-hero.js';
export { toptalBadge } from './features/toptal-badge.js';
