// @ts-check
/**
 * Block renderer. A content page (src/content/pages/<key>.json) is an ordered list of typed blocks;
 * each block type renders through the shared components, and bespoke visuals are named FEATURE
 * blocks resolved through src/views/features/registry.js. Block shapes are contracts:
 * contracts/content/blocks/<type>.schema.json, combined by the generated dispatch
 * contracts/generated/page-blocks.json (one branch per file, no hand-written list).
 */
import { html, raw, cx } from '../../lib/html.js';
import { pageHero, section, sectionHead, featureGrid, split, steps, ctaBand, quote, button, errorHero } from '../components.js';
import { features } from '../features/registry.js';
import { rich, optionalRich } from './rich.js';

/**
 * @typedef {import('../layout.js').PageContext} PageContext
 * @typedef {'none' | 'lead' | 'both'} HeadSpacing
 *   Whitespace around a section body that starts with a section head: none (product pages), a
 *   leading newline (company pages) or leading and trailing (home). Formatting only — it never
 *   changes what the browser renders.
 * @typedef {{ctx: PageContext, headSpacing: HeadSpacing}} Env
 * @typedef {{type: string, [key: string]: any}} Block
 * @typedef {(block: any, env: Env) => unknown} Renderer
 */

const SEP = raw('\n  ');

/** @param {{href: string, label: string, variant?: 'primary'|'ghost'}} a */
const action = (a) => ({ href: a.href, label: a.label, ...(a.variant ? { variant: a.variant } : {}) });

/** @type {Record<string, Renderer>} */
const RENDERERS = {
  hero: (b, env) =>
    pageHero({
      kicker: b.kicker,
      title: rich(b.title),
      sub: optionalRich(b.sub),
      actions: (b.actions ?? []).map(action),
      visual: b.visual ? renderBlock(b.visual, env) : undefined,
    }),

  section: (b, env) => {
    /** @type {unknown[]} */
    const parts = [];
    if (b.head) parts.push(sectionHead({ kicker: b.head.kicker, title: rich(b.head.title), sub: optionalRich(b.head.sub), center: b.head.center }));
    for (const child of b.content ?? []) parts.push(renderBlock(child, env));
    const spaced = b.head && env.headSpacing !== 'none';
    const body = html`${spaced ? SEP : ''}${parts.flatMap((p, i) => (i ? [SEP, p] : [p]))}${b.head && env.headSpacing === 'both' ? SEP : ''}`;
    return section({ id: b.id, className: b.className, label: b.label, body });
  },

  featureGrid: (b) =>
    featureGrid(
      b.items.map((/** @type {any} */ it) => ({ icon: it.icon, fig: it.fig, title: it.title, text: rich(it.text), href: it.href })),
      b.cols ? { cols: b.cols } : {}
    ),

  split: (b, env) =>
    split({
      kicker: b.kicker,
      title: rich(b.title),
      text: optionalRich(b.text),
      bullets: b.bullets?.map(rich),
      visual: renderBlock(b.visual, env),
      reverse: b.reverse,
    }),

  steps: (b) => steps(b.items.map((/** @type {any} */ s) => ({ title: s.title, text: rich(s.text) }))),

  ctaBand: (b) => ctaBand({ title: b.title, sub: b.sub, primary: action(b.primary), secondary: action(b.secondary) }),

  quote: (b) => quote({ text: b.text, who: b.who }),

  paragraph: (b) => html`<p class="${b.className}" data-reveal>${rich(b.text)}</p>`,

  actions: (b) => html`<div class="${cx('hero-cta', b.className)}" data-reveal>
    ${b.buttons.map((/** @type {any} */ a, /** @type {number} */ i) => (i ? [raw('\n    '), button(action(a))] : button(action(a))))}
  </div>`,

  errorHero: (b, env) =>
    errorHero({
      code: b.code.replace('{status}', String(env.ctx.status ?? b.defaultStatus)),
      title: b.title,
      sub: b.sub,
      actions: b.actions.map((/** @type {any} */ a) => action({ ...a, href: a.retry ? env.ctx.path || '/' : a.href })),
      links: b.links,
    }),

  embodiment: (b) => html`<aside class="section embodiment" aria-label="${b.label}">
  <div class="wrap">
    <div class="embodiment-card" data-reveal>
      <p class="embodiment-label">${b.label}</p>
      <h2>${b.title}</h2>
      <p>${rich(b.text)}</p>
      <p><a class="text-link" href="${b.link.href}">${b.link.label}</a></p>
    </div>
  </div>
</aside>`,

  feature: (b, env) => {
    const render = features[b.name];
    if (!render) throw new Error(`unknown feature "${b.name}" (src/views/features/registry.js)`);
    return render(b, env);
  },
};

/**
 * @param {Block} block
 * @param {Env} env
 */
export function renderBlock(block, env) {
  const render = RENDERERS[block.type];
  if (!render) throw new Error(`unknown block type "${block.type}"`);
  return render(block, env);
}

/**
 * Top-level blocks of a page, separated by whitespace.
 * @param {Block[]} blocks
 * @param {Env} env
 */
export function renderBlocks(blocks, env) {
  return html`${blocks.map((b, i) => (i ? [raw('\n\n'), renderBlock(b, env)] : renderBlock(b, env)))}`;
}
