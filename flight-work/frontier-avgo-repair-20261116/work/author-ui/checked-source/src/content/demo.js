// @ts-check
/**
 * Demo data for the interactive product preview on the home page.
 * Illustrative only — these are sample rows, not customer data.
 * DATA: src/content/demo.json (contract: contracts/content/demo.schema.json).
 *
 * @typedef {{type: 'issue', state: 'done'|'prog'|'todo'|'review', id: string, title: string, tag: string}} IssueItem
 * @typedef {{type: 'agent', name: string, text: string}} AgentNote
 * @typedef {{type: 'review', id: string, title: string, gates: string, status: string, tone: 'ok'|'warn'|'active'}} ReviewItem
 * @typedef {{type: 'initiative', name: string, progress: number, meta: string, status: string, tone: 'ok'|'warn'|'risk'|'active'}} InitiativeItem
 * @typedef {{type: 'project', name: string, team: string, progress: number, status: string, tone: 'ok'|'warn'|'risk'|'active'}} ProjectItem
 * @typedef {{type: 'agentStatus', name: string, scope: string, activity: string, status: string, tone: 'ok'|'warn'|'active'|'idle', avatar?: 'gold'|'green'|'muted'}} AgentStatusItem
 * @typedef {IssueItem|AgentNote|ReviewItem|InitiativeItem|ProjectItem|AgentStatusItem} DemoItem
 *
 * @typedef {Object} DemoTab
 * @property {string} id
 * @property {string} label
 * @property {string} path      shown in the window title bar when the tab is active
 * @property {string} heading   small caption above the rows
 * @property {string} count
 * @property {DemoItem[]} items
 */
import { loadContent } from './load.js';

/** @type {DemoTab[]} */
export const demoTabs = loadContent('demo.json').tabs;
