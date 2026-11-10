// @ts-check
/**
 * Bespoke sections of the company pages (about, careers, customers). Markup only; all copy comes
 * from the page content. Contracts: contracts/content/features/<name>.schema.json
 */
import { html, raw } from '../../lib/html.js';
import { checklist, icon, mockWindow } from '../components.js';
import { roles } from '../../content/careers.js';
import { rich } from '../blocks/rich.js';

/** A checklist on a note card (split visual). @param {{items: string[]}} p */
export function noteChecklist(p) {
  return html`<div class="c-note-card">${checklist(p.items)}</div>`;
}

/**
 * Open roles from src/content/careers.json as expandable details. With no open roles, the section
 * shows its `empty` copy and action instead of a list (never an empty list or a count of zero).
 * @param {{kicker: string, titleOne: string, titleMany: string, sub: string, doTitle: string, bringTitle: string, apply: string, empty: {title: string, text: string, action: {href: string, label: string, variant?: 'primary'|'ghost'}}}} p
 */
export function rolesList(p) {
  if (!roles.length) {
    const a = p.empty.action;
    return html`<section id="open-roles" class="section" aria-labelledby="open-roles-title">
  <div class="wrap">
    <div class="sec-head" data-reveal>
      <div class="kicker">${p.kicker}</div>
      <h2 id="open-roles-title">${p.empty.title}</h2>
      <p>${p.empty.text}</p>
      <p><a class="btn ${a.variant ?? 'primary'}" href="${a.href}">${a.label}</a></p>
    </div>
  </div>
</section>`;
  }
  const title = roles.length === 1 ? p.titleOne : p.titleMany.replace('{count}', String(roles.length));
  return html`<section id="open-roles" class="section" aria-labelledby="open-roles-title">
  <div class="wrap">
    <div class="sec-head" data-reveal>
      <div class="kicker">${p.kicker}</div>
      <h2 id="open-roles-title">${title}</h2>
      <p>${p.sub}</p>
    </div>
    <div class="c-roles">
      ${roles.map(
        (r) => html`<details class="c-role" id="role-${r.slug}" data-reveal>
        <summary>
          <span class="c-role-title">${r.title}</span>
          <span class="c-role-meta">${r.team} · ${r.location} · ${r.type}</span>
          <span class="c-role-chevron" aria-hidden="true">${icon('arrow')}</span>
        </summary>
        <div class="c-role-body">
          <p class="c-role-summary">${r.summary}</p>
          <div class="c-role-cols">
            <div><h3>${p.doTitle}</h3>${checklist(r.responsibilities)}</div>
            <div><h3>${p.bringTitle}</h3>${checklist(r.requirements)}</div>
          </div>
          <a class="btn primary" href="/contact?topic=careers&amp;role=${r.slug}">${p.apply}</a>
        </div>
      </details>`
      )}
    </div>
  </div>
</section>`;
}

/**
 * Use-case cards: icon + team, title, text and a checklist.
 * @param {{items: {icon: string, team: string, title: string, text: string, points: string[]}[]}} p
 */
export function usecases(p) {
  return html`<div class="c-usecases">
    ${p.items.map(
      (u, i) => html`<article class="c-usecase d${(i % 4) + 1}" data-reveal>
      <div class="c-usecase-head">${icon(u.icon)}<span class="c-usecase-team">${u.team}</span></div>
      <h3>${u.title}</h3>
      <p>${u.text}</p>
      ${checklist(u.points)}
    </article>`
    )}
  </div>`;
}

/**
 * Before / after comparison columns.
 * @param {{before: {title: string, items: string[]}, after: {title: string, items: string[]}}} p
 */
export function compare(p) {
  return html`<div class="c-compare">
    <div class="c-compare-col" data-reveal>
      <h3>${p.before.title}</h3>
      <ul class="c-compare-list c-minus">${p.before.items.map((b) => html`<li>${b}</li>`)}</ul>
    </div>
    <div class="c-compare-col c-compare-after d2" data-reveal>
      <h3>${p.after.title}</h3>
      ${checklist(p.after.items)}
    </div>
  </div>`;
}

/**
 * Split with copy, a text link, and a numbered "working agreements" note card.
 * @param {{kicker: string, title: string, text: string, link: {href: string, label: string}, noteKicker: string, agreements: string[]}} p
 */
export function agreementsSplit(p) {
  return html`<div class="split">
    <div class="split-copy" data-reveal>
      <div class="kicker">${p.kicker}</div>
      <h3>${p.title}</h3>
      <p>${p.text}</p>
      <p><a class="c-text-link" href="${p.link.href}">${p.link.label}</a></p>
    </div>
    <div class="split-visual d2" data-reveal>
      <div class="c-note-card">
        <div class="c-note-head"><span class="kicker">${p.noteKicker}</span></div>
        <ol class="c-note-list">
          ${p.agreements.map((a, i) => html`${i ? html`
          ` : ''}<li><span>${String(i + 1).padStart(2, '0')}</span>${a}</li>`)}
        </ol>
      </div>
    </div>
  </div>`;
}

/**
 * The method's stage pipeline (numbered cards with an icon).
 * @param {{items: {name: string, icon: string, text: string}[]}} p
 */
export function methodPipeline(p) {
  return html`<ol class="c-pipeline">
    ${p.items.map(
      (s, i) => html`<li class="c-stage d${(i % 4) + 1}" data-reveal>
      <span class="c-stage-icon">${icon(s.icon)}</span>
      <span class="c-stage-n">${String(i + 1).padStart(2, '0')}</span>
      <h3>${s.name}</h3>
      <p>${s.text}</p>
    </li>`
    )}
  </ol>`;
}

/**
 * Numbered principles, each with how it shows up in SideFX.
 * @param {{inSideFXLabel: string, items: {title: string, text: string, inSideFX: string}[]}} p
 */
export function principles(p) {
  return html`<ol class="c-principles">
    ${p.items.map(
      (pr, i) => html`<li class="c-principle" id="principle-${i + 1}" data-reveal>
      <span class="c-principle-n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
      <div>
        <h3>${pr.title}</h3>
        <p>${pr.text}</p>
        <p class="c-in-sidefx"><span>${p.inSideFXLabel}</span>${pr.inSideFX}</p>
      </div>
    </li>`
    )}
  </ol>`;
}

/**
 * Split: copy with a checklist beside a receipt mock.
 * @param {{kicker: string, title: string, text: string, bullets: string[], windowTitle: string, rows: {key: string, status?: string, value: string}[]}} p
 */
export function receiptSplit(p) {
  const receipt = html`<div class="c-receipt">
  ${p.rows.map(
    (r, i) => html`${i ? raw('\n  ') : ''}<div class="c-receipt-row"><span class="k">${r.key}</span>${r.status ? html`<span class="ok">${r.status}</span>` : ''}<span class="v">${r.value}</span></div>`
  )}
</div>`;
  return html`<div class="split">
    <div class="split-copy" data-reveal>
      <div class="kicker">${p.kicker}</div>
      <h3>${p.title}</h3>
      <p>${p.text}</p>
      <ul class="checklist">
        ${p.bullets.map((b, i) => html`${i ? raw('\n        ') : ''}<li>${b}</li>`)}
      </ul>
    </div>
    <div class="split-visual d2" data-reveal>${mockWindow({ title: p.windowTitle, body: receipt })}</div>
  </div>`;
}

/**
 * Banner with a heading, a line of text and a button.
 * @param {{title: string, text: import('../blocks/rich.js').Rich, action: {href: string, label: string}}} p
 */
export function banner(p) {
  return html`<div class="c-banner" data-reveal>
    <div>
      <h2>${p.title}</h2>
      <p>${rich(p.text)}</p>
    </div>
    <a class="btn ghost" href="${p.action.href}">${p.action.label}</a>
  </div>`;
}
