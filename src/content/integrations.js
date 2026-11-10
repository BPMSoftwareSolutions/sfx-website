// @ts-check
/**
 * Integrations shown on /integrations, grouped by category.
 * Tools named here are examples of where SideFX connects; keep descriptions factual and modest
 * (no partnership or certification claims). Edit freely — the page renders whatever is listed.
 *
 * @typedef {Object} Integration
 * @property {string} name
 * @property {string} text   one line, plain text
 *
 * @typedef {Object} IntegrationCategory
 * @property {string} id     URL fragment (#id)
 * @property {string} title
 * @property {string} icon   icon name from src/views/components.js
 * @property {string} blurb
 * @property {Integration[]} items
 */

/** @type {IntegrationCategory[]} */
export const categories = [
  {
    id: 'source-control',
    title: 'Source control & CI',
    icon: 'branch',
    blurb: 'Link branches, changes and checks to the issues and intents they implement.',
    items: [
      { name: 'GitHub', text: 'Link branches and pull requests to issues; bring check results into receipts.' },
      { name: 'GitLab', text: 'Connect merge requests and pipelines so status moves with the work.' },
      { name: 'Azure DevOps', text: 'Track repos and pipeline runs alongside the issues they belong to.' },
      { name: 'Bitbucket', text: 'Link pull requests and build status to issues and review gates.' },
    ],
  },
  {
    id: 'chat-email',
    title: 'Chat & email',
    icon: 'message',
    blurb: 'Capture asks where people already work, and post updates back to the same thread.',
    items: [
      { name: 'Slack', text: 'Turn messages into asks and get status updates in the original thread.' },
      { name: 'Microsoft Teams', text: 'Ask from any channel and follow progress without leaving Teams.' },
      { name: 'Email', text: 'Forward requests to a team address; replies stay attached to the request.' },
    ],
  },
  {
    id: 'agents-models',
    title: 'Agents & models',
    icon: 'agent',
    blurb: 'Run SideFX agents, bring your own, or both — all under the same scopes, receipts and gates.',
    items: [
      { name: 'Agent API', text: 'Assign work, report progress and attach evidence from any agent runtime.' },
      { name: 'Webhooks', text: 'Receive routed outcomes and issue events as they happen.' },
      { name: 'MCP server', text: 'Give MCP-capable agents scoped access to issues, specs and receipts.' },
      { name: 'Model providers', text: 'Choose the models your agents run on, per workspace or per scope.' },
    ],
  },
  {
    id: 'support-observability',
    title: 'Support & observability',
    icon: 'eye',
    blurb: 'Bring customer reports and production signals into intake with their context intact.',
    items: [
      { name: 'Zendesk', text: 'Escalate tickets into intake and notify the customer when the fix ships.' },
      { name: 'Intercom', text: 'Send conversations to triage with the transcript attached.' },
      { name: 'Sentry', text: 'Turn recurring errors into findings that agents can triage.' },
      { name: 'Azure Monitor', text: 'Route alerts into intake with the query and timeline linked.' },
    ],
  },
  {
    id: 'identity-admin',
    title: 'Identity & admin',
    icon: 'lock',
    blurb: 'Manage who — and which agents — can access what, with the controls security teams expect.',
    items: [
      { name: 'SAML SSO', text: 'Sign in through your identity provider.' },
      { name: 'SCIM provisioning', text: 'Create, update and remove members automatically.' },
      { name: 'Audit log export', text: 'Stream workspace and agent activity to your own storage.' },
    ],
  },
];
