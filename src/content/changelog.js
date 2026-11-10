// @ts-check
/**
 * Changelog entries, newest first. Rendered at /changelog and published as an Atom feed at /changelog.xml.
 *
 * @typedef {Object} ChangelogEntry
 * @property {string} slug      unique, URL-safe; used as the #anchor on /changelog
 * @property {string} date      ISO date, YYYY-MM-DD
 * @property {string} title
 * @property {string} summary   one or two sentences, plain text
 * @property {string[]} [items] bullet points, plain text
 * @property {string[]} [tags]
 */

/** @type {ChangelogEntry[]} */
export const entries = [
  {
    slug: 'artifact-digests-on-write',
    date: '2026-11-03',
    title: 'Artifact digests are retained on every write',
    summary:
      'Every artifact an agent or teammate writes now carries a content digest, so evidence can be verified long after the work ships.',
    items: [
      'SHA-256 digests are recorded the moment an artifact is written — specs, patches, test reports and exports alike.',
      'Digests appear on the issue receipt next to the gate that consumed them.',
      'Re-verifying a receipt flags any artifact that changed after review.',
      'Tracked as SFX-8819.',
    ],
    tags: ['Evidence'],
  },
  {
    slug: 'faster-capability-launch',
    date: '2026-10-20',
    title: 'Faster capability launch',
    summary:
      'Capabilities now resolve their declared documents ahead of time, so agents start work on a delegated issue almost as soon as it is assigned.',
    items: [
      'Declared documents are resolved and cached when a capability is published, not when it is first used.',
      'Launch progress is visible on the issue while an agent is starting up.',
      'A capability that cannot resolve its documents now fails fast with a clear reason instead of timing out.',
      'Tracked as SFX-8852.',
    ],
    tags: ['Performance', 'Agents'],
  },
  {
    slug: 'agent-outcomes-stream-to-router',
    date: '2026-10-06',
    title: 'Agent outcomes stream to the router',
    summary:
      'Outcomes from running agents are streamed to the router as they happen, so the right person or agent picks up the next step without waiting for a batch.',
    items: [
      'Partial outcomes — a drafted spec, a failing check, a question for a human — are routed the moment they are produced.',
      'Watcher profiles receive streamed outcomes in order, with the originating receipt attached.',
      'The issue timeline shows each routed outcome and who received it.',
      'Tracked as SFX-8841.',
    ],
    tags: ['Agents', 'Routing'],
  },
  {
    slug: 'watcher-profile-scopes',
    date: '2026-09-22',
    title: 'Declared scopes for watcher profiles',
    summary:
      'Watcher profiles now declare exactly which projects, labels and outcome types they receive, so routing is explicit and reviewable.',
    items: [
      'Scopes are written down on the profile and versioned like any other declared document.',
      'A routing preview shows which profiles an outcome would reach before you save a change.',
      'Outcomes that match no scope land in a visible “unrouted” queue instead of disappearing.',
      'Tracked as SFX-8830.',
    ],
    tags: ['Core', 'Routing'],
  },
  {
    slug: 'triage-by-next-action',
    date: '2026-09-01',
    title: 'Agent triage groups requests by next action',
    summary:
      'The intake agent now groups new requests by the action they need next — decide, clarify, build or close — instead of by where they came from.',
    items: [
      'Duplicates are folded together with links back to every original request.',
      'Each group shows the agent’s reasoning and the requests it is based on.',
      'Accepting a group turns it into a single issue with the requesters subscribed.',
    ],
    tags: ['Intake', 'Agents'],
  },
  {
    slug: 'agent-drafted-specs',
    date: '2026-08-11',
    title: 'Specs drafted from grouped requests',
    summary:
      'Agents can draft a spec directly from a group of related requests, citing each source so reviewers can check every claim.',
    items: [
      'Drafts follow your team’s spec template and declared intent format.',
      'Every requirement links back to the request or document it came from.',
      'Specs stay in draft until a person approves them.',
    ],
    tags: ['Plan', 'Agents'],
  },
  {
    slug: 'review-gates',
    date: '2026-07-14',
    title: 'Review gates for agent work',
    summary:
      'Projects can require review gates before agent-authored changes merge, with the evidence for each gate attached to the request.',
    items: [
      'Gates are declared per project: required reviewers, required checks and required evidence.',
      'Agents cannot mark an issue done while a gate is open.',
      'Approvals are recorded on the issue receipt.',
    ],
    tags: ['Build', 'Agents'],
  },
  {
    slug: 'issue-receipts',
    date: '2026-06-16',
    title: 'Receipts on every issue',
    summary:
      'Every issue now has a receipt that records its intent, contract, evidence and review in one place — whether a person or an agent did the work.',
    items: [
      'Receipts are generated automatically as work moves through the system.',
      'Missing evidence is shown as a gap, never assumed.',
      'Receipts can be exported for audits and post-incident reviews.',
    ],
    tags: ['Evidence'],
  },
];
