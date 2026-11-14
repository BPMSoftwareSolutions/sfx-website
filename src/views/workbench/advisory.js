// @ts-check
/**
 * The person's advisory on their own turn (docs/incident-operations-plan.md 6.3 screens 14 to 16; RD8, RI10, RS4, RV3):
 * the person track's view. A STUB at the foundation: statement by statement, each with the fact it rests on (this run, a
 * kept digest, the service's state), read now or as kept at the run's end. Nothing of the incident's inside and no other
 * person's request. Not published (U21): no advisory is shown and nothing is composed in its place (7.4), so a turn
 * without one draws nothing.
 *
 * Interface: advisoryBlock(a); a: workbench/operations/person#/$defs/advisory (the view turn's advisory).
 */
import { html } from '../../lib/html.js';
import { icon } from './icons.js';
import { time, shortDigest } from './format.js';
import { absence, opsCopy } from './operations-frame.js';

/** One statement's fact (RI10). @param {any} ref */
const fact = (ref) => {
  const C = opsCopy.person.refs;
  return html`<span class="wb-rc wb-ref" data-kind="${ref.kind}"><span class="wb-ref-k">${C[ref.kind]}</span>${ref.kind === 'digest' ? html`<code title="${ref.digest}">${shortDigest(ref.digest)}</code>` : ref.kind === 'state' ? html`<code>${ref.state}</code>` : ''}</span>`;
};

/** @param {any} a */
export function advisoryBlock(a) {
  if (!a) return '';
  const C = opsCopy.person;
  if (!a.advisory) return a.state === 'unavailable' || a.state === 'not-published' ? absence(a.state) : '';
  return html`<section class="wb-card" aria-label="${C.head}">
    <div class="wb-card-h"><h3>${icon('advisory', 'wb-i-sm')}${C.head}</h3><span class="wb-muted">${a.state === 'as-read' ? C.kept : C.readNow} · ${time(a.readAt)}</span></div>
    <div class="wb-card-b"><ul class="wb-stack">${a.advisory.statements.map((/** @type {any} */ s) => html`<li><p>${s.text}</p><span class="wb-refs">${s.evidence.map(fact)}</span></li>`)}</ul></div>
  </section>`;
}
