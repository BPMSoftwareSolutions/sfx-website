// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { errorHero } from '../components.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const status = ctx.status ?? 404;
  const body = errorHero({
    code: `${status} · not found`,
    title: 'This page drifted out of orbit',
    sub: 'The page you were looking for doesn’t exist or has moved. Let’s get you back to the system.',
    actions: [
      { href: '/', label: 'Back to home', variant: 'primary' },
      { href: '/product', label: 'Explore the product', variant: 'ghost' },
    ],
    links: [
      { href: '/method', label: 'Method' },
      { href: '/changelog', label: 'Changelog' },
      { href: '/contact', label: 'Contact us' },
    ],
  });
  return layout(ctx, {
    title: 'Page not found',
    description: 'The page you were looking for does not exist.',
    noindex: true,
    body: html`${body}`,
    bodyClass: 'page-error',
  });
}
