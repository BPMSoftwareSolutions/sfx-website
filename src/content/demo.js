// @ts-check
/**
 * Demo data for the interactive product preview on the home page.
 * Illustrative only — these are sample rows, not customer data.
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

/** @type {DemoTab[]} */
export const demoTabs = [
  {
    id: 'inbox',
    label: 'Inbox',
    path: 'sidefx / product / cycle-144',
    heading: 'Inbox',
    count: '4 updates',
    items: [
      { type: 'issue', state: 'done', id: 'SFX-8852', title: 'Faster capability launch', tag: 'Performance' },
      { type: 'issue', state: 'prog', id: 'SFX-8841', title: 'Stream agent outcomes to the router', tag: 'Agents' },
      { type: 'issue', state: 'todo', id: 'SFX-8830', title: 'Declare watcher profile scopes', tag: 'Core' },
      { type: 'issue', state: 'done', id: 'SFX-8819', title: 'Retain artifact digests on write', tag: 'Evidence' },
      {
        type: 'agent',
        name: 'SideFX Agent',
        text: 'triaged 12 new requests, grouped by next action, and drafted the PRD for offline mode.',
      },
    ],
  },
  {
    id: 'my-issues',
    label: 'My issues',
    path: 'sidefx / product / my-issues',
    heading: 'Assigned to you',
    count: '4 open',
    items: [
      { type: 'issue', state: 'prog', id: 'SFX-8864', title: 'Draft intake contract for partner requests', tag: 'Intake' },
      { type: 'issue', state: 'review', id: 'SFX-8858', title: 'Gate release on evidence coverage', tag: 'Evidence' },
      { type: 'issue', state: 'todo', id: 'SFX-8847', title: 'Resolve capability documents for billing exports', tag: 'Core' },
      { type: 'issue', state: 'todo', id: 'SFX-8839', title: 'Map watcher profiles to the on-call rotation', tag: 'Routing' },
      {
        type: 'agent',
        name: 'Spec Agent',
        text: 'drafted acceptance gates for SFX-8864 and linked each one to the declared intent.',
      },
    ],
  },
  {
    id: 'reviews',
    label: 'Reviews',
    path: 'sidefx / product / reviews',
    heading: 'Waiting on review',
    count: '3 requests',
    items: [
      { type: 'review', id: 'SFX-8841', title: 'Stream agent outcomes to the router', gates: '3/3 gates · evidence attached', status: 'Ready', tone: 'ok' },
      { type: 'review', id: 'SFX-8836', title: 'Offline mode PRD', gates: '2/3 gates · 1 evidence gap', status: 'Changes requested', tone: 'warn' },
      { type: 'review', id: 'SFX-8829', title: 'Paginate the receipt index', gates: '4/4 gates · 2 reviewers', status: 'In review', tone: 'active' },
      {
        type: 'agent',
        name: 'Review Agent',
        text: 'compared the receipts against each contract — SFX-8836 is missing observed evidence for its offline sync gate.',
      },
    ],
  },
  {
    id: 'initiatives',
    label: 'Initiatives',
    path: 'sidefx / initiatives',
    heading: 'Active initiatives',
    count: 'This quarter',
    items: [
      { type: 'initiative', name: 'Agent-native workflows', progress: 72, meta: '4 projects · 31 issues', status: 'On track', tone: 'ok' },
      { type: 'initiative', name: 'Evidence everywhere', progress: 48, meta: '3 projects · 22 issues', status: 'At risk', tone: 'warn' },
      { type: 'initiative', name: 'Offline mode', progress: 15, meta: '2 projects · 9 issues', status: 'Planning', tone: 'active' },
    ],
  },
  {
    id: 'projects',
    label: 'Projects',
    path: 'sidefx / projects',
    heading: 'Projects in cycle 144',
    count: '4 active',
    items: [
      { type: 'project', name: 'Capability registry', team: 'Core', progress: 81, status: 'On track', tone: 'ok' },
      { type: 'project', name: 'Watcher profiles v2', team: 'Routing', progress: 64, status: 'On track', tone: 'ok' },
      { type: 'project', name: 'Receipt vault sync', team: 'Evidence', progress: 37, status: 'At risk', tone: 'warn' },
      { type: 'project', name: 'Intake contracts', team: 'Product', progress: 22, status: 'Started', tone: 'active' },
    ],
  },
  {
    id: 'agents',
    label: 'Agents',
    path: 'sidefx / agents',
    heading: 'Agents on this team',
    count: '4 agents',
    items: [
      { type: 'agentStatus', name: 'SideFX Agent', scope: 'Intake', activity: 'Grouping 4 new requests by next action', status: 'Working', tone: 'active' },
      { type: 'agentStatus', name: 'Spec Agent', scope: 'Plan', activity: 'Drafting the offline mode PRD from 7 requests', status: 'Working', tone: 'active', avatar: 'gold' },
      { type: 'agentStatus', name: 'Build Agent', scope: 'Build', activity: 'Waiting on the review gate for SFX-8841', status: 'Needs review', tone: 'warn', avatar: 'green' },
      { type: 'agentStatus', name: 'Evidence Agent', scope: 'Evidence', activity: 'Verified 38 artifact digests today', status: 'Idle', tone: 'idle', avatar: 'muted' },
    ],
  },
];
