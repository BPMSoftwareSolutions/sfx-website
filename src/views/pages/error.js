// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { errorHero } from '../components.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const status = ctx.status ?? 500;
  const body = errorHero({
    code: `${status} · unexpected error`,
    title: 'Something went wrong on our side',
    sub: 'We hit an unexpected error while loading this page. It’s been logged — please try again in a moment.',
    actions: [
      { href: ctx.path || '/', label: 'Try again', variant: 'primary' },
      { href: '/', label: 'Back to home', variant: 'ghost' },
    ],
    links: [
      { href: '/product', label: 'Product' },
      { href: '/changelog', label: 'Changelog' },
      { href: '/contact', label: 'Contact us' },
    ],
  });
  return layout(ctx, {
    title: 'Something went wrong',
    description: 'An unexpected error occurred.',
    noindex: true,
    body: html`${body}`,
    bodyClass: 'page-error',
  });
}
