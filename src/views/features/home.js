// @ts-check
/**
 * Home page features. Markup only; copy comes from src/content/pages/home.json, demo data from
 * src/content/demo.json and stages from src/content/stages.json.
 * Contracts: contracts/content/features/{home-hero,stages-strip,agents-orbit,evidence-split,stats}.schema.json
 */
import { html, raw, cx } from '../../lib/html.js';
import { issueRow, agentLine, mockWindow, illustrativeLabel, button } from '../components.js';
import { demoTabs } from '../../content/demo.js';
import { stages } from '../../content/stages.js';
import { tokens } from '../../generated/tokens.js';
import { rich } from '../blocks/rich.js';

/** @typedef {import('../../content/demo.js').DemoItem} DemoItem */
/** @typedef {{label: string, tabsLabel: string, progressLabel: string, progressAria: string}} PreviewCopy */

/** @param {string} template @param {Record<string, string | number>} values */
const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''));

/** @param {DemoItem} item @param {PreviewCopy} copy */
function demoItem(item, copy) {
  switch (item.type) {
    case 'issue':
      return issueRow(item);
    case 'agent':
      return agentLine({ name: item.name, text: item.text });
    case 'review':
      return html`<div class="demo-row">
        <div class="demo-title"><span class="demo-id">${item.id}</span>${item.title}</div>
        <span class="${cx('status', item.tone)}">${item.status}</span>
        <div class="demo-meta">${item.gates}</div>
      </div>`;
    case 'initiative':
      return html`<div class="demo-row">
        <div class="demo-title">${item.name}</div>
        <span class="${cx('status', item.tone)}">${item.status}</span>
        <progress max="100" value="${item.progress}" aria-label="${fill(copy.progressAria, { name: item.name })}">${item.progress}%</progress>
        <div class="demo-meta"><span>${fill(copy.progressLabel, { value: item.progress })}</span><span>${item.meta}</span></div>
      </div>`;
    case 'project':
      return html`<div class="demo-row">
        <div class="demo-title">${item.name}</div>
        <span class="${cx('status', item.tone)}">${item.status}</span>
        <progress max="100" value="${item.progress}" aria-label="${fill(copy.progressAria, { name: item.name })}">${item.progress}%</progress>
        <div class="demo-meta"><span class="pill">${item.team}</span><span>${item.progress}%</span></div>
      </div>`;
    case 'agentStatus':
      return html`<div class="demo-row">
        <div class="demo-who"><span class="${cx('av', item.avatar)}"></span><span class="demo-title"><strong>${item.name}</strong></span></div>
        <span class="${cx('status', item.tone)}">${item.status}</span>
        <div class="demo-meta"><span class="pill">${item.scope}</span><span>${item.activity}</span></div>
      </div>`;
    default:
      return '';
  }
}

/**
 * Interactive product preview: sidebar tabs switch server-rendered panels. Its chrome carries the
 * same illustrative label as every mockWindow (the bar stays exposed, so the label is read as text).
 * @param {PreviewCopy} copy
 */
function productPreview(copy) {
  return html`<div class="mock hero-mock reveal d4" role="region" aria-label="${copy.label}">
  <div class="mock-bar"><i></i><i></i><i></i><span class="title" id="demo-title">${demoTabs[0].path}</span>${illustrativeLabel()}</div>
  <div class="mock-body">
    <div class="mock-side" role="tablist" aria-label="${copy.tabsLabel}" data-title-target="demo-title">
      ${demoTabs.map(
        (t, i) => html`<button type="button" class="mock-tab" role="tab" id="${`demo-tab-${t.id}`}" aria-controls="${`demo-panel-${t.id}`}" aria-selected="${i === 0 ? 'true' : 'false'}" tabindex="${i === 0 ? '0' : '-1'}" data-title="${t.path}"><span class="sq"></span>${t.label}</button>`
      )}
    </div>
    <div class="mock-main">
      ${demoTabs.map(
        (t, i) => html`<div class="mock-panel" role="tabpanel" id="${`demo-panel-${t.id}`}" aria-labelledby="${`demo-tab-${t.id}`}" tabindex="0"${i === 0 ? '' : raw(' hidden')}>
        <div class="panel-head"><span>${t.heading}</span><span>${t.count}</span></div>
        ${t.items.map((item) => demoItem(item, copy))}
      </div>`
      )}
    </div>
  </div>
</div>`;
}

/**
 * The home hero: eyebrow, headline, sub, two buttons and the interactive product preview.
 * @param {{eyebrow: string, title: import('../blocks/rich.js').Rich, sub: string, actions: {href: string, label: string, variant?: 'primary'|'ghost'}[], preview: PreviewCopy}} p
 */
export function homeHero(p) {
  return html`<header class="hero">
  <div class="wrap">
    <span class="eyebrow reveal"><span class="dot"></span>${p.eyebrow}</span>
    <h1 class="reveal d1">${rich(p.title)}</h1>
    <p class="sub reveal d2">${p.sub}</p>
    <div class="hero-cta reveal d3">
      ${p.actions.map((a, i) => html`${i ? raw('\n      ') : ''}${button(a)}`)}
    </div>
    ${productPreview(p.preview)}
  </div>
</header>`;
}

/** The four product stages as a numbered strip. @param {{label: string}} p */
export function stagesStrip(p) {
  return html`<ol class="stages" aria-label="${p.label}">
  ${stages.map(
    (s, i) => html`<li class="${`d${i + 1}`}" data-reveal><a class="stage" href="${s.href}">
      <span class="stage-n">${String(i + 1).padStart(2, '0')}</span>
      <span class="stage-name">${s.label}</span>
      <span class="stage-text">${s.summary}</span>
    </a></li>`
  )}
</ol>`;
}

/** Decorative orbit of agents around a shared core (colors from the design tokens). @param {string} label */
function orbit(label) {
  return html`<svg class="orbit-svg d2" data-reveal viewBox="0 0 400 400" role="img" aria-label="${label}">
  <defs>
    <radialGradient id="coreGrad" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${tokens.accentLight}"/>
      <stop offset="60%" stop-color="${tokens.accent}"/>
      <stop offset="100%" stop-color="${tokens.accentDark}"/>
    </radialGradient>
  </defs>
  <circle class="ring" cx="200" cy="200" r="70"/>
  <circle class="ring" cx="200" cy="200" r="120"/>
  <circle class="ring" cx="200" cy="200" r="170"/>
  <circle class="draw" cx="200" cy="200" r="145"/>
  <g class="pulse-core"><circle class="core" cx="200" cy="200" r="34"/></g>
  <g class="spin"><circle class="sat" cx="270" cy="200" r="7"/></g>
  <g class="spin rev"><circle class="sat2" cx="200" cy="80" r="6"/></g>
  <g class="spin slow"><circle class="sat3" cx="30" cy="200" r="5"/></g>
</svg>`;
}

/**
 * "Agents in the loop": copy with bullets and a link beside the orbit illustration.
 * @param {{kicker: string, title: string, text: string, bullets: string[], link: {href: string, label: string}, orbitLabel: string}} p
 */
export function agentsOrbit(p) {
  return html`<div class="orbit-wrap">
    <div class="copy" data-reveal>
      <div class="kicker">${p.kicker}</div>
      <h3>${p.title}</h3>
      <p>${p.text}</p>
      <ul>
        ${p.bullets.map((b, i) => html`${i ? raw('\n        ') : ''}<li>${b}</li>`)}
      </ul>
      <a class="text-link" href="${p.link.href}">${p.link.label}</a>
    </div>
    ${orbit(p.orbitLabel)}
  </div>`;
}

/**
 * "Evidence is observed": copy with a checklist and link beside a receipt mock.
 * @param {{kicker: string, title: string, text: string, bullets: string[], link: {href: string, label: string}, receipt: {windowTitle: string, rows: {key: string, value: string, note: string}[], foot: string[]}}} p
 */
export function evidenceSplit(p) {
  const receipt = mockWindow({
    title: p.receipt.windowTitle,
    body: html`<div class="receipt">
      ${p.receipt.rows.map(
        (r) => html`<div class="receipt-row"><span class="receipt-key">${r.key}</span><span class="receipt-ok">✓</span><span class="receipt-val">${r.value}<span class="muted">${r.note}</span></span></div>`
      )}
      <div class="receipt-foot">${p.receipt.foot.map((f) => html`<span>${f}</span>`)}</div>
    </div>`,
  });
  return html`<div class="split reverse">
    <div class="split-copy" data-reveal>
      <div class="kicker">${p.kicker}</div>
      <h3>${p.title}</h3>
      <p>${p.text}</p>
      <ul class="checklist">
        ${p.bullets.map((b, i) => html`${i ? raw('\n        ') : ''}<li>${b}</li>`)}
      </ul>
      <a class="text-link" href="${p.link.href}">${p.link.label}</a>
    </div>
    <div class="split-visual d2" data-reveal>${receipt}</div>
  </div>`;
}

/** Headline numbers. @param {{items: {value: string, label: string}[]}} p */
export function stats(p) {
  return html`<div class="stats" data-reveal>
    ${p.items.map((s, i) => html`${i ? raw('\n    ') : ''}<div class="stat"><div class="n">${s.value}</div><div class="l">${s.label}</div></div>`)}
  </div>`;
}
