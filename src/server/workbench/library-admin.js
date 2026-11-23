// @ts-check
/**
 * The logo library (Workbench › Library › Logos, /library/logos under the adminWorkbench endpoint; the approved design, designs/marks): every
 * mark the content store holds (src/server/cms/marks.js), a set at a time, searched, by category, a page at a time, with one mark's detail
 * open beside it. Its view (contracts/workbench/library-logos-view) is built when asked for from the held marks; nothing is written for it.
 * src/server/workbench/admin.js has already run the admin gate (role workbench) and the method guard (GET and HEAD: viewing reads the held
 * marks and admits nothing). Every tab, chip, page and detail is a link, so it all works without a script; public/js/workbench-library.js
 * makes the search live, and Insert a logo (public/js/logo-picker.js) reads this page with ?set=all.
 *
 *   ?set ?q ?cat ?mark ?page   contracts/query/workbench-library; an invalid value is ignored
 */
import { readQuery } from '../../lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../generated/query.js';
import { ALL_SETS } from '../../lib/marks.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/** @typedef {{ req: Req, res: Res, url: URL, viewer: Viewer, route: {kind: 'library-logos'}, base: Record<string, any> }} LibraryCtx */

/** @param {{kind: string}} route @returns {route is {kind: 'library-logos'}} */
export const isLibraryRoute = (route) => route.kind === 'library-logos';

/** A mark's file kinds, in the order its detail lists them. */
const FILE_KINDS = /** @type {const} */ (['svg', 'png', 'svgWhite', 'pngWhite']);

/**
 * The library's view, from every mark the store holds and what the address asks for.
 * @param {any[]} marks every mark, in name order (marks.current())
 * @param {{ set?: string, q?: string, cat?: string, mark?: string, page?: string }} query
 * @param {{ href: string, titles: Record<string, string>, pageSize: number, url: (mark: any, kind: string) => string | null }} opts
 *   href: the library's own address; titles: each set's title by its id (content/workbench-library sets), in the order shown
 */
export function libraryView(marks, query, { href, titles, pageSize, url }) {
  /** @type {Map<string, any[]>} */
  const bySet = new Map();
  for (const m of marks) bySet.set(m.set, [...(bySet.get(m.set) ?? []), m]);
  const order = [...Object.keys(titles).filter((id) => bySet.has(id)), ...[...bySet.keys()].filter((id) => !Object.hasOwn(titles, id)).sort()];
  const first = order[0] ?? Object.keys(titles)[0];
  const set = query.set === ALL_SETS || (query.set && bySet.has(query.set)) ? query.set : first;
  const inSet = set === ALL_SETS ? marks : bySet.get(set) ?? [];

  /** An address of the library: its query in a fixed order, what is unset left out. @param {Record<string, string | undefined>} q */
  const at = (q) => {
    const params = new URLSearchParams();
    for (const k of ['set', 'q', 'cat', 'mark', 'page']) if (q[k]) params.set(k, /** @type {string} */ (q[k]));
    const qs = params.toString();
    return qs ? `${href}?${qs}` : href;
  };

  // A category is one its set's marks name; the search reads a mark's title, what it stands for and its id.
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const m of inSet) for (const c of new Set((m.categories ?? []).map((/** @type {any} */ x) => x.category))) counts.set(c, (counts.get(c) ?? 0) + 1);
  const category = set !== ALL_SETS && query.cat && counts.has(query.cat) ? query.cat : undefined;
  const needle = query.q?.trim().toLowerCase();
  const matches = (/** @type {any} */ m) => !needle || m.title.toLowerCase().includes(needle) || m.id.includes(needle) || m.standsFor.some((/** @type {string} */ s) => s.toLowerCase().includes(needle));
  const shown = inSet.filter((m) => (!category || m.categories?.some((/** @type {any} */ c) => c.category === category)) && matches(m));

  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const number = Math.min(query.page ? Number(query.page) : 1, pages);
  const onPage = shown.slice((number - 1) * pageSize, number * pageSize);
  const kept = { set: set === first && !query.set ? undefined : set, q: query.q, cat: category };
  const page = number > 1 ? String(number) : undefined;
  const open = query.mark ? marks.find((m) => m.id === query.mark) : undefined;

  /** @param {any} m */
  const tile = (m) => ({
    id: m.id, title: m.title, reference: `mark:${m.id}`, tile: /** @type {string} */ (url(m, 'png')),
    href: at({ ...kept, page, mark: m.id }), ...(open?.id === m.id ? { open: /** @type {const} */ (true) } : {}),
  });
  /** @param {any} m */
  const detail = (m) => {
    const white = m.onDark === 'white' ? url(m, 'pngWhite') : null;
    return {
      id: m.id, title: m.title, reference: `mark:${m.id}`, tile: /** @type {string} */ (url(m, 'png')),
      ...(white ? { white } : {}),
      ...(m.categories?.[0] ? { category: m.categories[0].category } : {}),
      standsFor: m.standsFor, kind: m.source.kind,
      ...(m.source.url ? { url: m.source.url } : {}), ...(m.source.page ? { page: m.source.page } : {}),
      terms: m.source.terms,
      files: FILE_KINDS.filter((k) => m.files[k]).map((k) => ({ kind: k, href: /** @type {string} */ (url(m, k)) })),
      close: at({ ...kept, page }),
    };
  };

  return {
    href,
    sets: order.map((id) => ({ id, title: titles[id] ?? id, count: /** @type {any[]} */ (bySet.get(id)).length, href: at({ set: id }) })),
    set,
    ...(query.q ? { query: query.q } : {}),
    ...(category ? { category } : {}),
    categories: set === ALL_SETS ? [] : [...counts].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([label, count]) => ({
      label, count, href: at({ ...kept, cat: label === category ? undefined : label }),
    })),
    ...(set !== ALL_SETS && counts.size ? { all: at({ ...kept, cat: undefined }) } : {}),
    ...(query.q ? { clear: at({ ...kept, q: undefined }) } : {}),
    marks: onPage.map(tile),
    page: {
      number, size: pageSize, shown: Math.min(number * pageSize, shown.length), total: shown.length,
      ...(number < pages ? { more: at({ ...kept, page: String(number + 1) }) } : {}),
    },
    ...(open ? { selected: detail(open) } : {}),
  };
}

/**
 * @param {{
 *   marks: { current: () => Promise<any[]>, url: (mark: any, kind: any) => string | null },
 *   href: string,
 *   titles: Record<string, string>,
 *   pageSize: number,
 *   renderPage: (req: Req, res: Res, url: URL, viewer: Viewer, kind: 'library-logos', page: {title: string, description: string}, data: Record<string, any>) => unknown,
 *   page: {title: string, description: string},
 * }} deps
 *   href: the library's address (workbench paths libraryLogos); titles and page: the library's copy (src/content/workbench-library.json),
 *   handed in by the composition root: server modules never import content; pageSize: policy/cms marks.pageSize
 */
export function createLibraryAdmin({ marks, href, titles, pageSize, renderPage, page }) {
  /** @param {LibraryCtx} ctx */
  return async function libraryAdmin(ctx) {
    const query = readQuery(/** @type {any} */ (querySchemas)['workbench-library'], /** @type {any} */ (queryValidators)['workbench-library'], ctx.url.searchParams);
    const library = libraryView(await marks.current(), query, { href, titles, pageSize, url: marks.url });
    return renderPage(ctx.req, ctx.res, ctx.url, ctx.viewer, 'library-logos', page, { ...ctx.base, library });
  };
}
