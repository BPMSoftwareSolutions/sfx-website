// @ts-check
/**
 * The outcome views' copy and stylesheet (docs/outcome-views-plan.md 4.7). The Views tab sits in the OV3 network's
 * one tab bar (./network-tabs.js), beside Overview, Providers and Service levels.
 */
import { loadContent } from '../../content/load.js';

export const viewsCopy = loadContent('workbench-views.json');
export const viewsStylesheet = '/css/workbench-views.css';
