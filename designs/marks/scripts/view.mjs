// @ts-check
/**
 * The logo library design's example data, by reference: the AI ecosystem's marks as the infographic layer keeps them (its marks file, its
 * catalog's tiles, its retained vectors) and the CNCF landscape as the layer names it (its repository at a commit, read by the prototype where
 * it lives), with the page's words. It writes designs/marks/data/library.js (the prototype opens from disk, so its data is a script, not a fetch)
 * and holds one view the prototype draws from it to contracts/library-view.draft.schema.json.
 *
 *   node designs/marks/scripts/view.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), IG = path.resolve(HERE, '..', 'infographic-layer');
const json = (/** @type {string} */ f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const words = json(path.join(HERE, 'data/words.json'));
const M = json(path.join(IG, 'data/marks/modern-ai-ecosystem.json')), catalog = json(path.join(IG, 'data/ecosystem.json')).assets;
const cncf = json(path.join(IG, 'data/landscapes/cncf.json'));

/**
 * Whether a vector draws in one dark color only (every color it names darker than a fifth of white, and no image in it), so on a dark ground it
 * is drawn white. @param {string} svg
 */
const darkOnly = (svg) => {
  const colors = [...svg.matchAll(/(?:fill|stroke|stop-color)(?:="|:\s*)(#[0-9a-fA-F]{3,6}\b|white|black)/gi)].map((m) => m[1].toLowerCase());
  const lum = (/** @type {string} */ h) => {
    if (h === 'white') return 1;
    if (h === 'black') return 0;
    const x = h.length === 4 ? h.slice(1).split('').map((c) => c + c).join('') : h.slice(1);
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  return colors.length > 0 && colors.every((c) => lum(c) < 0.2) && !/<image\b/.test(svg);
};

// The AI ecosystem: each mark with its tile and vector where the infographic layer retains them (the app serves them at /marks/<digest24>).
const marks = M.marks.map((/** @type {any} */ m) => {
  const asset = catalog[`mark-${m.id}`], recipe = json(path.join(IG, 'data/ecosystem', `mark-${m.id}.json`));
  if (!asset) throw new Error(`mark-${m.id}: not made yet (scripts/art.mjs)`);
  const vector = recipe.original ? fs.readFileSync(path.join(IG, 'data/originals', recipe.original), 'utf8') : null;
  return {
    id: `ai-ecosystem.${m.id}`, title: m.title, standsFor: m.tiles, categories: m.groups,
    tile: `../infographic-layer/data/artwork/${asset.sha256}.png`,
    ...(recipe.original ? { vector: `../infographic-layer/data/originals/${recipe.original}` } : {}),
    ...(vector && darkOnly(vector) ? { onDark: 'white' } : {}),
    reference: `mark:ai-ecosystem.${m.id}`,
    kind: m.crop ? 'crop' : m.from.url.endsWith('.png') ? 'raster' : 'vector',
    ...(m.from ? { url: m.from.url } : {}),
    ...(m.from?.page ? { page: m.from.page } : {}),
    terms: m.from?.terms ?? 'Cropped from the example; the mark is its owner\'s trademark.',
  };
});
const groups = [...new Set(M.marks.flatMap((/** @type {any} */ m) => m.groups))];
const library = {
  words,
  sets: [
    { id: 'ai-ecosystem', title: 'The Modern AI Ecosystem', count: marks.length, terms: 'Each mark from its owner\'s published vector where there is one, pinned; each is its owner\'s trademark, shown to name the product.' },
    { id: 'cncf', title: cncf.title, count: 1985, page: cncf.from.page, terms: cncf.from.terms },
  ],
  groups,
  marks,
  cncf: { repo: cncf.from.repo, commit: cncf.from.commit, list: cncf.from.list, logos: cncf.from.logos, page: cncf.from.page, terms: cncf.from.terms },
};
fs.mkdirSync(path.join(HERE, 'data'), { recursive: true });
fs.writeFileSync(path.join(HERE, 'data/library.js'), `// Written by designs/marks/scripts/view.mjs from the infographic layer's data; run it again, never edit this.\nwindow.LIBRARY = ${JSON.stringify(library)};\n`);

// One view as the prototype draws it: the AI ecosystem's first page, OpenAI's detail open.
const view = {
  words, sets: library.sets, set: 'ai-ecosystem', query: '', category: null,
  categories: groups.map((g) => ({ label: g, count: marks.filter((/** @type {any} */ m) => m.categories.includes(g)).length })),
  marks: marks.slice(0, 120).map(({ categories, ...m }) => ({ ...m, category: categories[0] })),
  page: { size: 120, index: 0, total: marks.length },
  selected: (({ categories, ...m }) => ({ ...m, category: categories[0] }))(marks.find((/** @type {any} */ m) => m.id === 'ai-ecosystem.openai')),
};
const ajv = new Ajv2020({ allErrors: true, strict: false });
const validate = ajv.compile(json(path.join(HERE, 'contracts/library-view.draft.schema.json')));
if (!validate(view)) { console.error(validate.errors); process.exit(1); }
const white = marks.filter((/** @type {any} */ m) => m.onDark).map((/** @type {any} */ m) => m.title);
console.log(`data/library.js: ${marks.length} AI ecosystem marks in ${groups.length} groups (${white.length} drawn white on dark: ${white.join(', ')}), the CNCF landscape by reference at ${cncf.from.commit.slice(0, 7)}; the view holds its contract`);
