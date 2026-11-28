// @ts-check
/**
 * Building the page: elements, glyphs and SVG. Styles are set through the CSSOM only (custom properties and sizes), never as markup, so the pages
 * hold to a style-src 'self' policy. A glyph is the data's (data/glyphs.json); an unknown name throws.
 */
const SVG = 'http://www.w3.org/2000/svg';

/**
 * An element. Props: class (string or list), text, vars (custom properties), size (CSS sizes by property), on<event>, and any attribute.
 * @param {string} tag @param {Record<string, any> | null} [props] @param {...any} kids @returns {HTMLElement}
 */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = Array.isArray(v) ? v.filter(Boolean).join(' ') : v;
    else if (k === 'text') el.textContent = String(v);
    else if (k === 'vars') for (const [n, x] of Object.entries(v)) el.style.setProperty(n, String(x));
    else if (k === 'size') for (const [n, x] of Object.entries(v)) el.style.setProperty(n, String(x));
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, kids);
  return el;
}

/** @param {Element} el @param {any[]} kids */
function append(el, kids) {
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false && kid !== '') el.append(kid instanceof Node ? kid : String(kid));
}

/** An SVG element. @param {string} tag @param {Record<string, any>} [attrs] @param {...any} kids @returns {SVGElement} */
export function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) el.setAttribute(k, String(v));
  append(el, kids);
  return el;
}

/** @type {Record<string, string>} */
let GLYPHS = {};
/** @param {Record<string, string>} g */
export function useGlyphs(g) { GLYPHS = g; }

/** A glyph from the data, drawn in currentColor. @param {string} name @param {string} [cls] */
export function glyph(name, cls) {
  const markup = GLYPHS[name];
  if (markup == null) throw new Error(`no glyph ${name}`);
  const el = s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false', class: `ap-g${cls ? ` ${cls}` : ''}` });
  el.innerHTML = markup;
  return el;
}

/** Wait, unless the run it belongs to has been stopped. @param {number} ms @param {() => boolean} [alive] */
export const sleep = (ms, alive) => new Promise((done) => setTimeout(() => done(alive ? alive() : true), ms));

/** Replace an element's children with these (lists flattened, empty ones left out). @param {Element} el @param {...any} kids */
export function put(el, ...kids) { el.replaceChildren(); append(el, kids); }
