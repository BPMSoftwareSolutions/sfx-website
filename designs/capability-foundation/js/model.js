import { sha256 } from '../../api-catalogue-maintenance/js/sha256.js';

const canonical = (x) =>
  Array.isArray(x)
    ? x.map(canonical)
    : x && typeof x === 'object'
      ? Object.fromEntries(
          Object.keys(x)
            .sort()
            .map((k) => [k, canonical(x[k])]),
        )
      : x;
export const digest = (x) => 'sha256:' + sha256(JSON.stringify(canonical(x)));
export const short = (x) => x.slice(7, 19);
export function declaration(s, revision) {
  return s.bases?.[revision] ?? s.declaration;
}
export function problems(d) {
  const issues = [];
  if (d.parent >= d.revision) issues.push('The parent must precede the candidate.');
  let type = d.input;
  for (const part of d.steps) {
    if (part.input !== type) issues.push(part.member + ' requires ' + part.input + ' but receives ' + type + '.');
    type = part.output;
  }
  if (type !== d.output) issues.push('The final member returns ' + type + '. The scenario requires ' + d.output + '.');
  const edges = [
    'request → 1.input',
    ...d.steps.slice(1).map((_, i) => i + 1 + '.output → ' + (i + 2) + '.input'),
    d.steps.length + '.output → outcome',
  ];
  if (JSON.stringify(d.edges) !== JSON.stringify(edges))
    issues.push('Connect every input and outcome in declaration order.');
  if (new Set(d.vectors.map((v) => v.given)).size !== d.vectors.length) issues.push('Resolve repeated example inputs.');
  if (new Set(d.profiles).size !== d.profiles.length) issues.push('Select each language once.');
  return issues;
}
export function compare(s) {
  return s.declaration.profiles.flatMap((language) =>
    s.declaration.vectors.map((vector) => {
      const matches = s.observations.filter((o) => o.language === language && o.given === vector.given);
      const observation = matches.length === 1 ? matches[0] : null;
      return { ...vector, language, observation, passed: observation?.actual === vector.expect };
    }),
  );
}
export function receipt(s, b, n, rev) {
  const doc = declaration(s, rev);
  return {
    ...b,
    n,
    revision: rev,
    digest: digest(doc),
    ref: s.request + ' · ' + (n ? 'R' + String(n).padStart(2, '0') : 'prior ' + b.stage),
    flight: 'F' + s.request.slice(1),
    actor: s.audience,
  };
}
// A receipt only proves its own claim at its own basis. A new candidate starts
// with no inherited checks. Prior receipts remain available in the history.
export function replay(D, s, at) {
  const history = [],
    proof = {},
    basis = s.steps[0].revision ?? s.declaration.revision;
  let revision = basis,
    selected = s.selection,
    authorized = false,
    observed = false,
    ran = false;
  if (s.prior)
    for (const p of D.proofs.slice(0, selected === basis ? 4 : 3)) {
      const d = declaration(s, basis);
      const prior = {
        Declare: {
          Scenario: d.scenario,
          Members: d.steps.map((m) => m.member).join(' → '),
          'Store readback': 'Matches the canonical document',
        },
        Validate: {
          Profile: 'Foundation v1',
          Bindings: 'All member edges resolve',
          Construction: 'Repeated digest agrees',
          Languages: d.profiles.join(' · '),
        },
        Publish: { Candidate: digest(d), Parent: 'r' + d.parent, Publication: 'Immutable document retained' },
        Activate: {
          Selected: digest(d),
          Qualification: 'All required fixtures matched',
          Readback: 'Pointer confirmed',
        },
      };
      const b = receipt(
        s,
        {
          stage: p.stage,
          title: p.id + ' in the retained history',
          detail: D.stages.find((x) => x.id === p.stage).need,
          state: 'ok',
          facts: {
            Source: 'Prior ' + p.scope.toLowerCase() + ' receipt',
            Capability: d.id,
            Revision: 'r' + basis,
            ...prior[p.stage],
          },
        },
        0,
        basis,
      );
      history.push(b);
      proof[p.id] = b;
    }
  for (const [index, step] of s.steps.slice(0, at).entries()) {
    const rev = step.revision ?? s.declaration.revision;
    if (rev !== revision) {
      for (const k of Object.keys(proof)) delete proof[k];
      authorized = observed = ran = false;
      revision = rev;
    }
    const b = receipt(s, step, index + 1, revision),
      d = declaration(s, revision);
    if (b.observedParent) selected = b.observedParent;
    if (b.establish) {
      const allowed = {
        Declare: !problems(d).length,
        Validate: proof.Declared,
        Authorize: proof.Complete,
        Publish: authorized,
        Activate: proof.Published && (s.restoreFrom ? selected === s.restoreFrom : authorized && selected === d.parent),
        Resolve: proof.Active && selected === revision,
        Execute: proof.Available,
        Observe: ran,
        Verify: observed && compare(s).every((x) => x.passed),
        Fulfill:
          proof.Verified &&
          b.facts['Opened by'] === s.audience &&
          b.facts['Original request'] === s.request &&
          b.facts.Outstanding === '0',
      };
      if (!allowed[b.establish] || b.state !== 'ok' || b.stage !== b.establish)
        throw Error('Invalid transition ' + s.id + ' / ' + b.id);
      if (b.establish === 'Authorize') authorized = true;
      if (b.establish === 'Activate') selected = revision;
      if (b.establish === 'Execute') ran = true;
      if (b.establish === 'Observe') observed = true;
      const p = D.proofs.find((x) => x.stage === b.establish);
      if (p) proof[p.id] = b;
    }
    history.push(b);
  }
  const doc = declaration(s, revision),
    last = at ? history.at(-1) : null,
    next = s.steps[at];
  return { at, history, proof, revision, selected, doc, last, next, digest: digest(doc), done: !!proof.Fulfilled };
}
export function screenAt(D, s, at) {
  const v = replay(D, s, at);
  return {
    scene: s.id,
    at,
    heading: v.last?.title ?? s.title,
    action: v.next?.action ?? 'Review receipts',
    selected: v.selected,
    revision: v.revision,
    claims: Object.keys(v.proof),
    receipt: v.last?.ref ?? null,
    warning: v.last?.state === 'warn',
    done: v.done,
  };
}
