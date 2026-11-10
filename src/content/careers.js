// @ts-check
/**
 * Open roles shown on /careers. Each "Apply" button links to /contact?topic=careers&role=<slug>,
 * and the contact form shows "Applying for: <title>" when the slug matches.
 *
 * @typedef {Object} Role
 * @property {string} slug              URL-safe, unique
 * @property {string} title
 * @property {string} team
 * @property {string} location
 * @property {string} type
 * @property {string} summary
 * @property {string[]} responsibilities
 * @property {string[]} requirements
 */

/** @type {Role[]} */
export const roles = [
  {
    slug: 'founding-product-engineer',
    title: 'Founding Product Engineer',
    team: 'Product Engineering',
    location: 'Remote',
    type: 'Full-time',
    summary:
      'Own whole surfaces of SideFX end to end — from the intent document to the shipped, evidenced change.',
    responsibilities: [
      'Design, build and ship product features across the web app and the API.',
      'Turn customer intent into declared specs, contracts and review gates.',
      'Work alongside agents daily: delegate, review and improve how they work in SideFX.',
      'Raise the bar on craft, performance and reliability for everything you touch.',
    ],
    requirements: [
      'Substantial experience shipping product as a full-stack engineer.',
      'Strong TypeScript and web fundamentals; comfortable across UI, APIs and data.',
      'Clear written communication — you think in documents before you think in code.',
      'Taste: you notice the details that make software feel calm and fast.',
    ],
  },
  {
    slug: 'agent-runtime-engineer',
    title: 'Agent Runtime Engineer',
    team: 'Platform',
    location: 'Remote',
    type: 'Full-time',
    summary:
      'Build the runtime that lets agents work as scoped teammates — with contracts, receipts and evidence on every action.',
    responsibilities: [
      'Build the execution layer that runs agent work against declared capabilities.',
      'Design how scopes, watcher profiles and routing behave under real-world load.',
      'Make evidence first-class: receipts, artifact digests and verifiable outcomes.',
      'Own reliability, observability and security for agent execution.',
    ],
    requirements: [
      'Deep experience building distributed systems or developer infrastructure.',
      'Hands-on experience running LLM-based agents or tool-using systems in production.',
      'A security mindset: least privilege, auditability and safe defaults.',
      'Comfort turning ambiguous problems into clear, written designs.',
    ],
  },
  {
    slug: 'product-designer',
    title: 'Product Designer',
    team: 'Design',
    location: 'Remote',
    type: 'Full-time',
    summary:
      'Shape how people and agents share one system — and make complex, governed work feel simple.',
    responsibilities: [
      'Lead design for core workflows: intake, planning, delegation and review.',
      'Design how agent activity, evidence and receipts show up without adding noise.',
      'Prototype in high fidelity and work directly with engineers through launch.',
      'Contribute to and maintain the SideFX design system.',
    ],
    requirements: [
      'A portfolio of shipped product work for complex, professional tools.',
      'Strong interaction and visual design craft, with an eye for typography and motion.',
      'Ability to reason about systems — states, permissions and edge cases.',
      'Curiosity about how agents change the way teams build software.',
    ],
  },
];

/** @param {string | undefined} slug */
export function findRole(slug) {
  return slug ? roles.find((r) => r.slug === slug) : undefined;
}
