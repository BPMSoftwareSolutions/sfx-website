// @ts-check
/**
 * The product stage tour: Intake → Plan → Agents → Build, bracketed by where it starts and ends.
 * Used by the product hub (stage cards), the home page (stage strip) and the stage pages
 * (previous/next navigation). Shape: contracts/content/stages.schema.json.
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

/** @type {StageTour} */
export const stageTour = {
  start: { href: '/product', label: 'Product overview' },
  stages: [
    {
      href: '/intake',
      label: 'Intake',
      icon: 'inbox',
      fig: 'Fig 1.1',
      summary: 'Capture every request and route it to the right owner.',
      text: 'Every request lands in one triage inbox. Agents de-duplicate and group by next action; watcher profiles route the rest to an owner.',
    },
    {
      href: '/plan',
      label: 'Plan',
      icon: 'target',
      fig: 'Fig 1.2',
      summary: 'Turn declared intent into initiatives, projects and specs.',
      text: 'Declare the intent, let an agent draft the spec, then approve it. Initiatives, projects and cycles all trace back to a document.',
    },
    {
      href: '/agents',
      label: 'Agents',
      icon: 'agent',
      fig: 'Fig 1.3',
      summary: 'Delegate whole issues to scoped agent teammates.',
      text: 'Delegate whole issues to scoped agents or pair with them on the hard ones. Every action they take leaves a receipt.',
    },
    {
      href: '/build',
      label: 'Build',
      icon: 'branch',
      fig: 'Fig 1.4',
      summary: 'Ship changes with review gates and evidence on every write.',
      text: 'Branches, pull requests and checks stay linked to intent. Review gates decide what ships; digests prove what shipped.',
    },
  ],
  end: { href: '/method', label: 'The SideFX Method' },
};

export const stages = stageTour.stages;
