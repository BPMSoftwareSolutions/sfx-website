// @ts-check
/**
 * Read-only extraction from what users get: class names and hook targets in rendered markup, and the hooks
 * public/js/site.js relies on. Used by the observation suite (contracts/observed/rendered-classes and the
 * ui-hooks boundary); no class, selector or page is named here.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadManifest } from '../../scripts/contracts/lib.mjs';
import { PUBLIC_DIR } from './real-app.js';

/** @param {string} publicPath e.g. "/js/site.js" */
export function readPublic(publicPath) {
  return fs.readFileSync(path.join(PUBLIC_DIR, publicPath.replace(/^\//, '')), 'utf8');
}

/** Class tokens in a rendered page's class attributes (HTML and inline SVG). @param {string} html */
export function renderedClasses(html) {
  const out = new Set();
  for (const m of html.matchAll(/\sclass="([^"]*)"/g)) for (const c of m[1].split(/\s+/)) if (c) out.add(c);
  return out;
}

/** Ids, attribute names (including valueless ones like `data-reveal`) and tag names in rendered markup. @param {string} html */
export function renderedHooks(html) {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const attrs = new Set();
  const tags = new Set();
  for (const m of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<([a-zA-Z][\w:-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g)) {
    tags.add(m[1].toLowerCase());
    const attrText = m[2].replace(/"[^"]*"|'[^']*'/g, '');
    for (const a of attrText.matchAll(/([^\s=/<>]+)/g)) attrs.add(a[1].toLowerCase());
  }
  return { ids, attrs, tags };
}

/**
 * What the client script relies on: classes it toggles or checks, selectors it queries, attributes it reads
 * or sets, custom properties it sets.
 * @param {string} js
 */
export function scriptHooks(js) {
  const src = js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const toggled = new Set();
  for (const m of src.matchAll(/classList\.(add|remove|toggle|replace)\(([^)]*)\)/g)) {
    const args = m[1] === 'toggle' ? m[2].split(',', 1)[0] : m[2];
    for (const s of args.matchAll(/['"]([\w-]+)['"]/g)) toggled.add(s[1]);
  }
  // A literal selector can contain the other quote character, and the world aliases $ and $$ use the same syntax.
  const selectors = new Set([
    ...[...src.matchAll(/(?:querySelector(?:All)?|closest|matches|(?<![\w$])\$\$?)\(\s*(['"])((?:(?!\1).)+)\1(?=\s*[,\)])/g)].map((m) => m[2]),
    ...[...src.matchAll(/getElementById\(\s*(['"])([\w-]+)\1(?=\s*\))/g)].map((m) => `#${m[2]}`),
  ]);
  const containsChecks = new Set([...src.matchAll(/classList\.contains\(\s*['"]([\w-]+)['"]/g)].map((m) => m[1]));
  const setVars = new Set([...src.matchAll(/setProperty\(\s*['"](--[\w-]+)['"]/g)].map((m) => m[1]));
  const setAttrs = new Set([
    ...[...src.matchAll(/(?:setAttribute|toggleAttribute)\(\s*['"]([\w:-]+)['"]/g)].map((m) => m[1].toLowerCase()),
    ...[...src.matchAll(/\.dataset\.([a-zA-Z]+)\s*=/g)].map((m) => `data-${m[1].replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`),
  ]);
  const readAttrs = new Set([...src.matchAll(/(?:getAttribute|hasAttribute)\(\s*['"]([\w:-]+)['"]/g)].map((m) => m[1].toLowerCase()));
  return { toggled, selectors, containsChecks, setVars, setAttrs, readAttrs };
}

/** Every client script's hooks file, as declared in the contract manifest. */
export const HOOK_FILES = Object.freeze(loadManifest().sources
  .filter((/** @type {{schema: string}} */ source) => /\/ui\/hooks\/v\d+\.json$/.test(source.schema))
  .map((/** @type {{file: string}} */ source) => path.basename(source.file)));

/** The DECLARED client-hook contract data of one script (contracts/ui/<file>), as sets. @param {string} [file] */
export function declaredHooks(file = 'hooks.json') {
  const data = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, '..', 'contracts', 'ui', file), 'utf8'));
  return {
    script: /** @type {string} */ (data.script),
    selectors: new Set(data.selectors.map((/** @type {{selector: string}} */ s) => s.selector)),
    toggled: new Set(data.toggledClasses.map((/** @type {{class: string}} */ t) => t.class)),
    containsChecks: new Set(data.checkedClasses.map((/** @type {{class: string}} */ t) => t.class)),
    readAttrs: new Set(data.readAttributes.map((/** @type {{attribute: string}} */ a) => a.attribute)),
    setAttrs: new Set(data.setAttributes.map((/** @type {{attribute: string}} */ a) => a.attribute)),
    setVars: new Set(data.customProperties.map((/** @type {{name: string}} */ p) => p.name)),
  };
}

/** Simple parts of a CSS selector list: classes, ids, attribute names, tag names. @param {string} selector */
export function selectorParts(selector) {
  const classes = [...selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
  const ids = [...selector.matchAll(/#([\w-]+)/g)].map((m) => m[1]);
  const attrs = [...selector.matchAll(/\[\s*([\w:-]+)/g)].map((m) => m[1].toLowerCase());
  const tags = [...selector.replace(/\[[^\]]*\]|\([^)]*\)|[.#][\w-]+|:[\w-]+/g, ' ').matchAll(/(?:^|[\s>+~,])([a-z][\w-]*)/gi)].map((m) => m[1].toLowerCase());
  return { classes, ids, attrs, tags };
}

/** Use the same observation for an isolated view and for the rendered pages. @param {string} html */
export const renderedHookTargets = (html) => ({ classes: renderedClasses(html), ...renderedHooks(html) });

/** @param {string} file @param {ReturnType<typeof renderedHookTargets>} [markup] */
export function assertClientHooks(file, markup) {
  const declared = declaredHooks(file);
  const used = scriptHooks(readPublic(`/${declared.script.replace(/^public\//, '')}`));
  for (const key of /** @type {const} */ (['selectors', 'toggled', 'containsChecks', 'readAttrs', 'setAttrs', 'setVars'])) {
    assert.deepEqual([...used[key]].sort(), [...declared[key]].sort(), `${declared.script} uses exactly the ${key} contracts/ui/${file} declares`);
  }
  if (markup) {
    const dangling = [...declared.selectors].filter((selector) => {
      const p = selectorParts(selector);
      return !(
        p.classes.every((c) => markup.classes.has(c) || declared.toggled.has(c)) &&
        p.ids.every((id) => markup.ids.has(id)) &&
        p.attrs.every((a) => markup.attrs.has(a) || declared.setAttrs.has(a)) &&
        p.tags.every((tag) => markup.tags.has(tag))
      );
    });
    assert.deepEqual(dangling, [], `${declared.script} queries markup the rendered pages provide`);
  }
  return declared;
}
