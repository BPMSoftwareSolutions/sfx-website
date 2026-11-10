// @ts-check
/**
 * Read-only analysis of the view <-> stylesheet <-> client-script contract, shared by
 * test/invariants/styles.test.js. Works on rendered HTML (what users get), not on view source.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PUBLIC_DIR } from './real-app.js';

/** @param {string} css */
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/**
 * Class names a stylesheet defines rules for (any selector mentioning `.name`).
 * Declaration values never contain `.letter…` tokens in this codebase, so a token scan is exact enough.
 * @param {string} css
 */
export function cssClasses(css) {
  return new Set([...stripComments(css).matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]));
}

/** Custom properties a stylesheet declares (`--x:`) and uses (`var(--x` with or without fallback). @param {string} css */
export function cssVars(css) {
  const src = stripComments(css);
  return {
    declared: new Set([...src.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1])),
    used: [...src.matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g)].map((m) => ({ name: m[1], hasFallback: Boolean(m[2]) })),
  };
}

/** @param {string} publicPath e.g. "/css/site.css" */
export function readPublic(publicPath) {
  return fs.readFileSync(path.join(PUBLIC_DIR, publicPath.replace(/^\//, '')), 'utf8');
}

/** Every stylesheet under public/css: public path -> source. */
export function allStylesheets() {
  const dir = path.join(PUBLIC_DIR, 'css');
  return new Map(fs.readdirSync(dir).filter((f) => f.endsWith('.css')).map((f) => [`/css/${f}`, fs.readFileSync(path.join(dir, f), 'utf8')]));
}

/** Stylesheets a rendered page links (public paths, fingerprint stripped). @param {string} html */
export function linkedStylesheets(html) {
  return [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"?]+)[^"]*"/g)].map((m) => m[1]);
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
 * What the client script relies on: classes it toggles, selectors it queries, custom properties it sets.
 * @param {string} js
 */
export function scriptContract(js) {
  const src = js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const toggled = new Set();
  for (const m of src.matchAll(/classList\.(?:add|remove|toggle|replace)\(([^)]*)\)/g)) {
    for (const s of m[1].matchAll(/['"]([\w-]+)['"]/g)) toggled.add(s[1]);
  }
  // A selector string may contain the other quote character, e.g. '[role="tab"]'.
  const selectors = [...src.matchAll(/(?:querySelector(?:All)?|closest|matches)\(\s*(['"])((?:(?!\1).)+)\1/g)].map((m) => m[2]);
  const containsChecks = new Set([...src.matchAll(/classList\.contains\(\s*['"]([\w-]+)['"]/g)].map((m) => m[1]));
  const setVars = new Set([...src.matchAll(/setProperty\(\s*['"](--[\w-]+)['"]/g)].map((m) => m[1]));
  /** Attributes the script adds at runtime (selectors on them need not match server markup). */
  const setAttrs = new Set([
    ...[...src.matchAll(/setAttribute\(\s*['"]([\w:-]+)['"]/g)].map((m) => m[1].toLowerCase()),
    ...[...src.matchAll(/\.dataset\.([a-zA-Z]+)\s*=/g)].map((m) => `data-${m[1].replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`),
  ]);
  /** Attributes the script reads (from server markup, or from attributes it set itself). */
  const readAttrs = new Set([...src.matchAll(/(?:getAttribute|hasAttribute)\(\s*['"]([\w:-]+)['"]/g)].map((m) => m[1].toLowerCase()));
  return { toggled, selectors, containsChecks, setVars, setAttrs, readAttrs };
}

/**
 * The DECLARED client-hook contract (contracts/ui/hooks.json, validated by contracts/ui/hooks.schema.json),
 * as sets. Tests use this data; a separate check proves public/js/site.js uses exactly these hooks.
 */
export function declaredHooks() {
  const data = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, '..', 'contracts', 'ui', 'hooks.json'), 'utf8'));
  return {
    script: /** @type {string} */ (data.script),
    selectors: /** @type {string[]} */ (data.selectors.map((/** @type {{selector: string}} */ s) => s.selector)),
    toggled: new Set(data.toggledClasses.map((/** @type {{class: string}} */ t) => t.class)),
    containsChecks: new Set(data.checkedClasses.map((/** @type {{class: string}} */ t) => t.class)),
    readAttrs: new Set(data.readAttributes.map((/** @type {{attribute: string}} */ a) => a.attribute)),
    setAttrs: new Set(data.setAttributes.map((/** @type {{attribute: string}} */ a) => a.attribute)),
    setVars: new Set(data.customProperties.map((/** @type {{name: string}} */ p) => p.name)),
  };
}

/**
 * Simple parts of a CSS selector list: classes, ids, attribute names, tag names.
 * @param {string} selector
 */
export function selectorParts(selector) {
  const classes = [...selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
  const ids = [...selector.matchAll(/#([\w-]+)/g)].map((m) => m[1]);
  const attrs = [...selector.matchAll(/\[\s*([\w:-]+)/g)].map((m) => m[1].toLowerCase());
  const tags = [...selector.replace(/\[[^\]]*\]|\([^)]*\)|[.#][\w-]+|:[\w-]+/g, ' ').matchAll(/(?:^|[\s>+~,])([a-z][\w-]*)/gi)].map((m) => m[1].toLowerCase());
  return { classes, ids, attrs, tags };
}
