// @ts-check
/**
 * The canvas (docs/capability-composer-plan.md 7.7, CC16; screens 2, 4, 6 to 8, 11 to 14; designs/capability-composer
 * core.js CC.canvas, cardSvg, circuitSvg, wireSvg, CC.toolbar, CC.statusStrip; screens/compose-more.js altitudeBar,
 * viewpointBar): the one renderer that takes the canvas's data (contracts/workbench/compose/canvas) and returns SVG
 * through the escaping templates. A card is a group at its position, a connector a path between two marks; positions
 * are geometry attributes (src/lib/canvas-layout.js), never style. Every word about a capability or a contract is the
 * data's, escaped; the frame's words are content/workbench-compose canvas.
 *
 * The frame draws three facts itself, each told apart by a line pattern, a mark and a word, never by colour alone
 * (6.5): a binding's (checked and holds, does not hold, stale as what it was, unchecked, unavailable, not published), a
 * card's declaration (current, a newer revision, no longer declared, unreadable) and a simulation's kind. Their words
 * are the frame's, worded once (content/workbench-compose frame.facts), and so are the chips every other screen draws
 * them with (bindingChip, declarationChip, simulationChip), so the three look the same on every screen (3.4, 6.5).
 *
 * The SVG names itself and points to the outline, the canvas's accessible form (6.8): aria-details names the outline
 * drawn beside it (the composer page always draws it; the simulate pages draw it read only).
 *
 * Every action is a link or a form post (CC16): a card or a binding is selected by its link (?card=, ?binding=), so the
 * inspector works without a script; Arrange, Undo and Redo are forms. What the script moves is rendered here, hidden,
 * so the script builds no markup (7.7): the connector being drawn (data-wb-drawing), the ghost of a card being dragged
 * (data-wb-drag) and a card whose declaration is being read (data-wb-resolving). Its hooks: data-wb-card on each card,
 * data-wb-port="card|role|contractId" on each input and product, data-wb-binding on each connector with its two ends
 * (data-wb-from, data-wb-to: the ports' own values, so the keyboard follows the bindings card to card), data-wb-canvas
 * and data-wb-grid on the SVG, data-wb-zoom on the zoom tools.
 */
import { html, cx } from '../../../lib/html.js';
import { CARD, CIRCUIT, cardBox, circuitHeight, connector, extentOf, skeletonBox } from '../../../lib/canvas-layout.js';
import { icon, iconNames } from '../icons.js';
import { menu } from '../menus.js';
import { post } from '../forms.js';
import { fill, fillHtml } from '../copy.js';
import { shortDigest, time, utcText } from '../format.js';
import { copyButton } from '../outcome.js';
import { atField, cc, paths } from './frame.js';

/** @typedef {import('../../../lib/canvas-layout.js').CardBox} CardBox */
/**
 * @typedef {{overlay?: {kind: 'walkthrough'|'fixtures'|'replay', lit?: string[]}, readonly?: boolean, labelledBy?: string, id?: string, details?: string | null}} CanvasOpts
 *   overlay: a simulation drawn over the canvas (the simulate pages): its kind on the canvas (frame fact 3), the cards
 *   it lights, and every connector neutral, with no binding fact. readonly: no edit affordance (no links, no hidden
 *   elements for the script, no call to begin). id: the prefix of the SVG's own ids, when a page draws two canvases.
 *   details: the id of the outline drawn beside the canvas (aria-details, 6.8): by default the outline form's own
 *   (OUTLINE_ID), which the composer page always draws; null when no outline is drawn.
 */

/** The outline's id (src/views/workbench/compose/outline.js): the canvas points to it (6.8). */
export const OUTLINE_ID = 'wb-ol';

/** The canvas's words (content/workbench-compose canvas). */
const K = /** @type {any} */ (cc).canvas;
/** The words of the three facts the frame draws itself, worded once (content/workbench-compose frame.facts). */
const F = /** @type {any} */ (cc).frame.facts;
/** The viewpoints drawn from today's reads (CD17), and the altitude no read gives (3.5); the contract pins both. */
const DRAWN = ['capabilities', 'contracts'];
const UNREAD_ALTITUDE = 'domain';
/** Each altitude's icon (designs/capability-composer screens/compose-more.js ALT). */
const ALTITUDE_ICON = /** @type {Record<string, string>} */ ({ domain: 'domain', assembly: 'canvas', capability: 'stages', detail: 'nest' });
/** Each binding fact's mark, and each declaration state's (core.js BIND_MARK, DECL). */
const MARK = /** @type {Record<string, string>} */ ({ unchecked: 'question', holds: 'check', fails: 'x', stale: 'stale', unavailable: 'signal-off', 'not-published': 'gap' });
const DECLARED = /** @type {Record<string, string>} */ ({ current: 'decl-current', newer: 'decl-newer', gone: 'decl-gone', unreadable: 'decl-unreadable' });
/** A simulation's kind as the canvas names it (frame fact 3): its class, its icon. */
const KIND = /** @type {Record<string, [string, string]>} */ ({ walkthrough: ['sk-projected', 'walkthrough'], fixtures: ['sk-fixtures', 'fixture'], replay: ['sk-replayed', 'replay'] });
/** Each binding fact's icon on a chip (core.js CC.factBinding), where the canvas draws its mark (MARK). */
const CHIP = /** @type {Record<string, string>} */ ({ unchecked: 'bind-unchecked', holds: 'check-circle', fails: 'bind-fails', stale: 'stale', unavailable: 'signal-off', 'not-published': 'gap' });
/** Where the two ways to begin lead: the catalog's search and the OV3 panel's instruction box (the design's ids). */
const BEGIN = { place: '#wb-cc-q', ask: '#wb-cc-ask-in' };

const KNOWN = new Set(iconNames);
/** A number to one decimal, as an attribute writes it. @param {number} n */
const r1 = (n) => Math.round(n * 10) / 10;

/**
 * An icon from the page's sprite, inside the SVG. An unknown name throws, as icon() does.
 * @param {string} name @param {number} x @param {number} y @param {number} size @param {string} [cls]
 */
function svgIcon(name, x, y, size, cls = 'wb-cv-ico') {
  if (!KNOWN.has(name)) throw new Error(`Unknown workbench icon "${name}"`);
  return html`<use class="${cls}" href="#i-${name}" x="${x}" y="${y}" width="${size}" height="${size}"></use>`;
}

/**
 * Text cut to at most `max` characters, the whole of it in its title when cut (an SVG text has no wrapping).
 * @param {string} cls @param {number} x @param {number} y @param {string} text @param {number} max @param {'end'} [anchor]
 */
function svgText(cls, x, y, text, max, anchor) {
  const chars = Array.from(text);
  const cut = chars.length > max;
  return html`<text class="${cls}" x="${x}" y="${y}"${anchor ? html` text-anchor="${anchor}"` : ''}>${cut ? `${chars.slice(0, Math.max(1, max - 1)).join('')}…` : text}${cut ? html`<title>${text}</title>` : ''}</text>`;
}

/** Words cut into lines of at most n characters, at spaces. @param {string} text @param {number} n */
function wrapLines(text, n) {
  /** @type {string[]} */
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && `${line} ${word}`.length > n) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * A pill: an icon and a short label with its middle at (x, y), or its left ('start') or right ('end') edge there.
 * @param {string} cls @param {number} x @param {number} y @param {string} ic @param {string} label @param {'middle'|'start'|'end'} [anchor] @param {string} [says]
 */
function pill(cls, x, y, ic, label, anchor = 'middle', says) {
  const w = Math.round(Array.from(label).length * 6.1 + 30);
  const mid = anchor === 'start' ? x + w / 2 : anchor === 'end' ? x - w / 2 : x;
  return html`<g class="${cx('wb-cv-pill', cls)}" transform="translate(${r1(mid)} ${r1(y)})">${says ? html`<title>${says}</title>` : ''}<rect x="${-w / 2}" y="-10" width="${w}" height="20" rx="10"></rect>${svgIcon(ic, -w / 2 + 7, -6, 12)}<text x="${-w / 2 + 23}" y="4">${label}</text></g>`;
}

/**
 * A card's tab (its declaration's state), on its top edge, above the card so no mark moves.
 * @param {string} state @param {string} says
 */
function tab(state, says) {
  const label = F.declaration[state];
  const w = Math.round(Array.from(label).length * 6.2 + 34);
  return html`<g class="${cx('wb-cv-tab', `dc-${state}`)}" transform="translate(0 -21)"><title>${says}</title><path d="M0 21V6a6 6 0 0 1 6-6h${w - 12}a6 6 0 0 1 6 6v15"></path>${svgIcon(DECLARED[state], 9, 4, 13)}<text x="27" y="14.5">${label}</text></g>`;
}

/** A binding's fact key: checked splits by the answer's own holds. @param {{state: string, holds?: boolean}} b */
const factOf = (b) => (b.state === 'checked' ? (b.holds ? 'holds' : 'fails') : b.state);
/** A fact key's word and what it says, in the copy's keys. @param {string} k */
const factKey = (k) => (k === 'not-published' ? 'notPublished' : k);
/** A binding's word as the canvas draws it: a stale finding says what it was, and for which revision. @param {any} b */
function factWord(b) {
  const k = factOf(b);
  if (k === 'stale') return fill(b.was.holds ? F.binding.staleHeld : F.binding.staleFailed, { revision: b.was.revision });
  return F.binding[factKey(k)];
}

// ------------------------------------------------------------ the three facts as chips (every screen but the canvas)

/**
 * The frame's first fact as a chip (3.4; core.js CC.factBinding): checked with the estate's own holds, or why not; a
 * stale finding says what it was, never as current. The same on every screen (6.5).
 * @param {{state: string, holds?: boolean, was?: {holds: boolean, revision: number}}} f
 */
export function bindingChip(f) {
  const k = factOf(f);
  const B = F.binding;
  const was = k === 'stale' && f.was ? html` <small>${fill(B.was, { state: f.was.holds ? B.wasHolds : B.wasFails, revision: f.was.revision })}</small>` : '';
  return html`<span class="${cx('wb-fact', 'wb-fact-b', `st-${k}`)}" title="${B.text[factKey(k)]}">${icon(CHIP[k] ?? 'bind-unchecked', 'wb-i-xs')}${B[factKey(k)]}${was}</span>`;
}

/** The frame's second fact as a chip (3.4; core.js CC.factDecl): a card's declaration. @param {string} state */
export const declarationChip = (state) =>
  html`<span class="${cx('wb-fact', 'wb-fact-d', `dc-${state}`)}" title="${F.declaration.text[state]}">${icon(DECLARED[state] ?? 'decl-unreadable', 'wb-i-xs')}${F.declaration[state]}</span>`;

/** The frame's third fact as a chip (3.4; core.js CC.factSim): what a simulation is, on every frame it draws. @param {string} kind */
export const simulationChip = (kind) => html`<span class="${cx('wb-fact', 'wb-fact-s', KIND[kind][0])}">${icon(KIND[kind][1], 'wb-i-xs')}${F.simulation[kind]}</span>`;

/** A card's name as drawn: its declared name, else its id (X1). @param {any} c */
const nameOf = (c) => c.capability.name ?? c.capability.capabilityId;

/**
 * An expanded card's circuit, planned once so its size and its drawing agree (core.js circuitPlan): Input and Outcome
 * from the card itself; its Event, the scenarios its details read names (the root first, each by its declared name or
 * its id), else the scenario count the card kept; then under Event the circuit's items by kind, or the words in their
 * place, and the notes beside them (read for another revision; the declaration answered incomplete).
 * @param {any} c @param {number} width
 */
function circuitPlan(c, width) {
  const chars = Math.floor((width - 62) / 6.1);
  const circuit = c.circuit;
  const event = c.event;
  const kept = c.capability.scenarioCount === undefined ? [] : [c.capability.scenarioCount === 1 ? K.card.scenario : fill(K.card.scenarios, { count: c.capability.scenarioCount })];
  /** @type {string[]} */
  const events =
    event?.state === 'ok'
      ? [
          ...event.scenarios.map((/** @type {{id: string, name?: string, root?: true}} */ s) => (s.root ? fill(K.card.root, { scenario: s.name ?? s.id }) : (s.name ?? s.id))),
          ...(event.more ? [fill(K.card.eventMore, { count: event.more })] : []),
        ]
      : kept;
  const ok = circuit.state === 'ok';
  /** @type {{kind: string, items: string[]}[]} */
  const kinds = ok ? circuit.kinds : [];
  const lines = !ok
    ? wrapLines(K.card.circuitNone, chars)
    : [...(circuit.pinned === false ? wrapLines(K.card.circuitOther, chars) : []), ...(circuit.incomplete ? wrapLines(K.card.circuitIncomplete, chars) : [])];
  const more = ok && circuit.more ? fill(K.card.circuitMore, { count: circuit.more }) : null;
  const counts = {
    inputs: c.inputs.length,
    events: events.length,
    kinds: kinds.length,
    items: kinds.reduce((n, k) => n + k.items.length, 0) + (more ? 1 : 0),
    lines: lines.length,
    outcomes: c.capability.variants?.length ?? 0,
  };
  return { events, kinds, lines, more, h: circuitHeight(counts) };
}

/**
 * Each card's box at its place and each connector's path, in pixels, from the data and the geometry.
 * @param {any} canvas
 */
function geometry(canvas) {
  const bounds = { pixels: canvas.grid.pixels, card: canvas.grid.card };
  const wide = (canvas.grid.card.columns + CARD.wider) * bounds.pixels;
  /** @type {Map<string, CardBox & {x: number, y: number, card: any, plan: ReturnType<typeof circuitPlan> | null}>} */
  const boxes = new Map();
  for (const c of canvas.cards) {
    const plan = c.circuit ? circuitPlan(c, wide) : null;
    const box = cardBox({ inputs: c.inputs.length, products: c.products.length, circuit: plan?.h ?? null }, bounds);
    boxes.set(c.id, { ...box, x: c.x * bounds.pixels, y: c.y * bounds.pixels, card: c, plan });
  }
  /** @type {Map<string, ReturnType<typeof connector>>} */
  const wires = new Map();
  for (const b of canvas.bindings) {
    const a = boxes.get(b.from.card);
    const z = boxes.get(b.to.card);
    const i = a ? a.card.products.findIndex((/** @type {any} */ k) => k.role === b.from.role && k.contractId === b.from.contractId) : -1;
    const j = z ? z.card.inputs.findIndex((/** @type {any} */ k) => k.role === b.to.role && k.contractId === b.to.contractId) : -1;
    if (a && z && i >= 0 && j >= 0) wires.set(b.id, connector(a.x + a.w, a.y + a.products[i], z.x, z.y + z.inputs[j]));
  }
  return { bounds, boxes, wires, extent: extentOf([...boxes.values()], bounds.pixels) };
}

/**
 * An expanded card's capability circuit, in place (3.5, screen 11; core.js circuitSvg).
 * @param {any} c @param {CardBox & {plan: any}} g
 */
function circuitSvg(c, g) {
  const p = g.plan;
  const y0 = /** @type {number} */ (g.circuitY);
  const W = g.w;
  let y = y0 + CIRCUIT.top;
  /** @type {unknown[]} */
  const out = [];
  /** @param {string} label @param {string[]} items @param {string} [cls] */
  const section = (label, items, cls) => {
    out.push(html`<text class="wb-cv-glabel" x="16" y="${y + 12}">${label}</text>`);
    y += CIRCUIT.section;
    for (const item of items) {
      out.push(html`<circle class="${cx('wb-cv-cdot', cls)}" cx="22" cy="${y + 5}" r="2.5"></circle>${svgText(cx('wb-cv-citem', cls), 32, y + 9, item, Math.floor((W - 48) / 6))}`);
      y += CIRCUIT.item;
    }
  };
  const arrow = () => {
    out.push(html`<path class="wb-cv-carrow" d="M22 ${y + 1}v8m-3-3 3 3 3-3"></path>`);
    y += CIRCUIT.arrow;
  };
  section(K.card.circuitIn, c.inputs.map((/** @type {any} */ k) => k.contractId), 'is-in');
  arrow();
  section(K.card.circuitEvent, p.events);
  // Deeper, as the circuit's navigation answers: each item under its own kind, as answered (CC14).
  for (const k of p.kinds) {
    out.push(html`<text class="wb-cv-ckind" x="32" y="${y + 9}">${k.kind}</text>`);
    y += CIRCUIT.kind;
    for (const item of k.items) {
      out.push(html`<circle class="wb-cv-cdot is-deep" cx="38" cy="${y + 5}" r="2"></circle>${svgText('wb-cv-citem is-deep', 46, y + 9, item, Math.floor((W - 62) / 6.3))}`);
      y += CIRCUIT.item;
    }
  }
  if (p.more) {
    out.push(html`<text class="wb-cv-citem is-deep" x="46" y="${y + 9}">${p.more}</text>`);
    y += CIRCUIT.item;
  }
  // Where the circuit's items would go: why they aren't drawn, whole, over as many lines as it takes (CC13); or, beside
  // them, that they were read for another revision, or that the estate answered the declaration incomplete.
  if (p.lines.length) {
    out.push(p.lines.map((/** @type {string} */ line, /** @type {number} */ i) => html`<text class="wb-cv-absent" x="32" y="${y + 11 + i * CIRCUIT.line}">${line}</text>`));
    y += p.lines.length * CIRCUIT.line + CIRCUIT.pad;
  }
  arrow();
  section(K.card.circuitOut, c.capability.variants ?? [], 'is-out');
  const read = c.circuit.state === 'ok' ? html`<title>${fill(K.card.circuitRead, { time: utcText(c.circuit.readAt) })}</title>` : '';
  return html`<line class="wb-cv-rule" x1="0" y1="${y0}" x2="${W}" y2="${y0}"></line>${svgIcon('stages', 12, y0 + 10, 13, 'wb-cv-ico wb-cv-dim')}<text class="wb-cv-glabel" x="30" y="${y0 + 21}">${K.card.circuit}</text><rect class="wb-cv-circuit" x="8" y="${y0 + 30}" width="${W - 16}" height="${p.h - 36}" rx="9">${read}</rect>${out}`;
}

/**
 * The variants line: as many as fit, then how many more (core.js cardSvg).
 * @param {string[]} variants @param {number} width
 */
function variantsLine(variants, width) {
  const max = Math.floor((width - 24) / 5.8);
  let text = '';
  let used = 0;
  for (let i = 0; i < variants.length; i++) {
    const next = (text ? ' · ' : '') + variants[i];
    if ((text + next).length + (i < variants.length - 1 ? 4 : 0) > max) break;
    text += next;
    used += 1;
  }
  return used < variants.length ? `${text} +${variants.length - used}` : text;
}

/**
 * One card (screen 4): its name (declared, else its id), id, exact revision and scenario count; its inputs on the left
 * and its products on the right, each with its contract; its variants and how many other contracts it declares; its
 * declaration's state; expanded, its circuit.
 * @param {any} c @param {CardBox & {x: number, y: number, plan: any}} g
 * @param {{readonly: boolean, selected: boolean, dim: boolean, lit: boolean, href: string}} o
 */
function cardSvg(c, g, o) {
  const cap = c.capability;
  const W = g.w;
  const decl = c.declaration.state;
  const name = nameOf(c);
  const scenarios = cap.scenarioCount === undefined ? '' : cap.scenarioCount === 1 ? K.card.scenario : fill(K.card.scenarios, { count: cap.scenarioCount });
  const says = F.declaration.text[decl];
  const portMax = Math.floor((W - 28) / 6.3);
  const inner = html`<rect class="wb-cv-box" width="${W}" height="${g.h}" rx="${CARD.radius}"></rect>
    ${svgText('wb-cv-name', 12, 27, name, Math.floor((W - 24) / 7.2))}
    ${svgText('wb-cv-id', 12, 44, cap.capabilityId, Math.floor((W - 24) / 6.3))}
    ${svgIcon('revision', 11, 51, 12, 'wb-cv-ico wb-cv-dim')}<text class="wb-cv-meta" x="27" y="61"><title>${fill(K.card.pins, { digest: cap.definitionDigest })}${cap.revision ? ` (${cap.revision})` : ''}</title><tspan class="wb-cv-mono">${cap.definitionDigest.slice(7, 15)}…</tspan>${scenarios ? ` · ${scenarios}` : ''}</text>
    ${decl === 'current' ? html`<g class="wb-cv-cur" transform="translate(${W - 12} 0)"><title>${says}</title>${svgIcon(DECLARED.current, -64, 51, 12)}<text x="0" y="61" text-anchor="end">${F.declaration.current}</text></g>` : ''}
    <line class="wb-cv-rule" x1="0" y1="${CARD.head}" x2="${W}" y2="${CARD.head}"></line>
    ${c.inputs.length ? html`<text class="wb-cv-glabel" x="14" y="${CARD.head + CARD.gap + 12}">${K.card.inputs}</text>` : ''}
    ${c.inputs.map(
      (/** @type {any} */ k, /** @type {number} */ i) =>
        html`<g class="wb-cv-port is-in" data-wb-port="${c.id}|${k.role}|${k.contractId}">${svgText('wb-cv-contract', 14, g.inputs[i] + 4, k.contractId, portMax)}<circle class="wb-cv-mark" cx="0" cy="${g.inputs[i]}" r="5.5"></circle>${k.bound ? html`<circle class="wb-cv-dot" cx="0" cy="${g.inputs[i]}" r="2.2"></circle>` : ''}</g>`
    )}
    ${c.products.length ? html`<text class="wb-cv-glabel" x="${W - 14}" y="${g.products[0] - CARD.row / 2 - 4}" text-anchor="end">${K.card.products}</text>` : ''}
    ${c.products.map(
      (/** @type {any} */ k, /** @type {number} */ i) =>
        html`<g class="wb-cv-port is-out" data-wb-port="${c.id}|${k.role}|${k.contractId}">${svgText('wb-cv-contract', W - 14, g.products[i] + 4, k.contractId, portMax, 'end')}<circle class="wb-cv-mark" cx="${W}" cy="${g.products[i]}" r="5.5"></circle></g>`
    )}
    <line class="wb-cv-rule" x1="0" y1="${g.footY}" x2="${W}" y2="${g.footY}"></line>
    <text class="wb-cv-variants" x="12" y="${g.footY + 17}">${variantsLine(cap.variants ?? [], W)}</text>
    ${c.others ? html`<text class="wb-cv-more" x="${W - 12}" y="${g.footY + 17}" text-anchor="end">${fill(K.card.moreContracts, { count: c.others })}</text>` : ''}
    ${c.circuit ? circuitSvg(c, g) : ''}`;
  const label = fill(K.card.label, { name, id: cap.capabilityId, state: F.declaration[decl] });
  const body = o.readonly
    ? html`<g role="group" aria-label="${label}">${inner}</g>`
    : html`<a class="wb-cv-hit-card" href="${o.href}" aria-label="${label}"${o.selected ? html` aria-current="true"` : ''}>${inner}</a>`;
  return html`<g class="${cx('wb-cv-card', `dc-${decl}`, o.selected && 'is-selected', o.dim && 'is-dim', o.lit && 'is-lit')}" transform="translate(${g.x} ${g.y})" data-wb-card="${c.id}">${decl === 'current' ? '' : tab(decl, says)}${body}</g>`;
}

/**
 * One connector (screens 6 to 8): the claim its binding makes, with the frame's fact at its middle (a pill, or in the
 * Contracts viewpoint a mark) and, during a simulation, neutral with no fact at all.
 * @param {any} b @param {ReturnType<typeof connector>} w
 * @param {{readonly: boolean, quiet: boolean, selected: boolean, contracts: boolean, href: string}} o
 */
function bindingSvg(b, w, o) {
  const k = factOf(b);
  const word = factWord(b);
  const says = F.binding.text[factKey(k)];
  const mark = o.quiet
    ? ''
    : o.contracts
      ? html`<g class="wb-cv-mid" transform="translate(${w.mx} ${w.my})"><title>${word}: ${says}</title><circle r="9"></circle>${svgIcon(MARK[k], -6, -6, 12)}</g>`
      : pill('wb-cv-fact', w.mx, w.my, MARK[k], word, 'middle', says);
  const label = o.quiet ? fill(K.binding.between, { from: b.from.contractId, to: b.to.contractId }) : fill(K.binding.label, { state: word, from: b.from.contractId, to: b.to.contractId });
  const inner = html`<path class="wb-cv-hit" d="${w.d}"></path><path class="wb-cv-line" d="${w.d}"></path><path class="wb-cv-arrow" d="${w.arrow}"></path>${mark}`;
  const body = o.readonly
    ? html`<g role="group" aria-label="${label}">${inner}</g>`
    : html`<a href="${o.href}" aria-label="${label}"${o.selected ? html` aria-current="true"` : ''}>${inner}</a>`;
  return html`<g class="${cx('wb-cv-bind', !o.quiet && `st-${k}`, o.selected && 'is-selected', o.quiet && 'is-quiet')}" data-wb-binding="${b.id}" data-wb-from="${b.from.card}|${b.from.role}|${b.from.contractId}" data-wb-to="${b.to.card}|${b.to.role}|${b.to.contractId}">${body}</g>`;
}

/**
 * A card whose declaration is being read: a skeleton, since nothing of a declaration may be drawn before the read
 * answers (screen 4). Rendered hidden for the script, which shows it where a catalog row was dropped while the place
 * form posts.
 * @param {{pixels: number, card: {columns: number, rows: number}}} bounds
 */
function resolvingSvg(bounds) {
  const g = skeletonBox(bounds);
  const W = g.w;
  const top = CARD.head + CARD.gap;
  return html`<g class="wb-cv-card is-resolving" transform="translate(0 0)" data-wb-resolving hidden><rect class="wb-cv-box" width="${W}" height="${g.h}" rx="${CARD.radius}"></rect><rect class="wb-cv-skel" x="12" y="14" width="${r1(W * 0.62)}" height="10" rx="5"></rect><rect class="wb-cv-skel" x="12" y="32" width="${r1(W * 0.78)}" height="8" rx="4"></rect><text class="wb-cv-meta" x="12" y="61">${K.card.resolving}</text><line class="wb-cv-rule" x1="0" y1="${CARD.head}" x2="${W}" y2="${CARD.head}"></line><rect class="wb-cv-skel" x="14" y="${top + 4}" width="44" height="6" rx="3"></rect><rect class="wb-cv-skel" x="14" y="${top + CARD.label + 8}" width="${r1(W * 0.56)}" height="8" rx="4"></rect><rect class="wb-cv-skel" x="${r1(W - 14 - W * 0.5)}" y="${top + CARD.label + CARD.row + 8}" width="${r1(W * 0.5)}" height="8" rx="4"></rect><line class="wb-cv-rule" x1="0" y1="${g.footY}" x2="${W}" y2="${g.footY}"></line><rect class="wb-cv-skel" x="12" y="${g.footY + 10}" width="${r1(W * 0.5)}" height="6" rx="3"></rect></g>`;
}

/**
 * A page's composition path with the canvas's view state kept: the selection, the viewpoint and the altitude, each
 * left out at its default.
 * @param {any} canvas @param {{card?: string, binding?: string, viewpoint?: string, altitude?: string, outline?: string}} change
 */
function hrefOf(canvas, change) {
  const viewpoint = change.viewpoint ?? canvas.viewpoint.key;
  const altitude = change.altitude ?? canvas.altitude.key;
  const select = 'card' in change || 'binding' in change ? { card: change.card, binding: change.binding } : { card: canvas.selection.card, binding: canvas.selection.binding };
  return paths.withQuery(paths.composition(canvas.compositionId), {
    ...select,
    viewpoint: viewpoint === 'capabilities' ? undefined : viewpoint,
    altitude: altitude === 'assembly' ? undefined : altitude,
    outline: change.outline,
  });
}

/**
 * The canvas's SVG (screens 2, 4, 6 to 8, 11 to 14). opts.overlay: a simulation drawn over it, for the simulate pages.
 * @param {any} canvas ctx.data.canvas @param {CanvasOpts} [opts]
 */
export function canvasSvg(canvas, opts = {}) {
  const id = opts.id ?? 'wb-cv';
  const readonly = !!opts.readonly;
  const overlay = opts.overlay;
  const { bounds, boxes, wires, extent } = geometry(canvas);
  const G = bounds.pixels;
  const { x: X, y: Y, w: W, h: H } = extent;
  const vp = canvas.viewpoint.key;
  const drawn = canvas.viewpoint.state === 'ok';
  const lit = new Set(overlay?.lit ?? []);
  const inCard = canvas.altitude.card;
  const sel = canvas.selection;

  const cards = canvas.cards.map((/** @type {any} */ c) =>
    cardSvg(c, /** @type {any} */ (boxes.get(c.id)), {
      readonly,
      selected: sel.card === c.id,
      dim: !!inCard && inCard !== c.id,
      lit: lit.has(c.id),
      href: hrefOf(canvas, { card: c.id }),
    })
  );
  const connectors = drawn
    ? canvas.bindings.map((/** @type {any} */ b) => {
        const w = wires.get(b.id);
        return w ? bindingSvg(b, w, { readonly, quiet: !!overlay, selected: sel.binding === b.id, contracts: vp === 'contracts', href: hrefOf(canvas, { binding: b.id }) }) : '';
      })
    : '';

  // The empty canvas (screen 2): where a capability is dropped, and on the page, the two ways to begin.
  const empty = canvas.cards.length
    ? ''
    : html`<rect class="wb-cv-drop" x="${G}" y="${G}" width="${W - G * 2}" height="${H - G * 2}" rx="18"></rect>${svgIcon('place', G + 22, G + 20, 22, 'wb-cv-ico wb-cv-dropi')}<text class="wb-cv-droptext" x="${G + 52}" y="${G + 36}">${K.drop}</text>`;
  // What no read publishes is said where it would be drawn (CD17, 3.5): never a level of the canvas's own.
  /** @param {string} text @param {string} ic @param {string} [cls] @param {number} [below] */
  const plate = (text, ic, cls, below = 0) => {
    const mid = X + W / 2;
    const cy = Y + Math.min(H / 2, 300) + below;
    return html`<g class="${cx('wb-cv-np', cls)}"><rect x="${mid - 300}" y="${cy - 34}" width="600" height="68" rx="14"></rect>${svgIcon(ic, mid - 284, cy - 10, 20)}<text x="${mid - 256}" y="${cy + 5}">${text}</text></g>`;
  };
  const plates = [
    drawn ? '' : plate(fill(K.viewpointBar.none, { viewpoint: K.viewpoints[vp].toLowerCase() }), 'gap'),
    canvas.altitude.state === 'ok' ? '' : plate(K.altitudeBar.domainPlate, ALTITUDE_ICON[UNREAD_ALTITUDE], 'wb-alt-plate', drawn ? 0 : 84),
  ];
  // A simulation's kind, on the frame it draws over (fact 3).
  const kind = overlay ? KIND[overlay.kind] : null;
  const kindTag = overlay && kind ? pill(cx('wb-cv-kind', kind[0]), X + W - 14, Y + 22, kind[1], F.simulation[overlay.kind], 'end') : '';
  // What the script moves, rendered here and hidden (7.7): the connector being drawn, a dragged card's ghost.
  const drawing = readonly
    ? ''
    : html`<g class="wb-cv-drawing" data-wb-drawing hidden><path d="M0 0"></path><circle cx="0" cy="0" r="5"></circle><g transform="translate(0 0)" data-wb-drawing-hint>${pill('wb-cv-hint', -12, -24, 'connect', K.binding.drawing, 'end')}</g></g>`;
  const ghost = readonly ? '' : html`<rect class="wb-cv-origin" x="0" y="0" width="${bounds.card.columns * G}" height="${bounds.card.rows * G}" rx="${CARD.radius}" data-wb-drag hidden></rect>`;

  const title = fill(K.label, { title: canvas.title, cards: canvas.cards.length, bindings: canvas.bindings.length });
  // The SVG names itself (its title) and points to the outline, its accessible form, when one is drawn beside it (6.8).
  const details = opts.details === undefined ? OUTLINE_ID : opts.details;
  const svg = html`<svg class="${cx('wb-cv', vp === 'contracts' && 'vp-contracts', readonly && 'is-readonly')}" viewBox="${X} ${Y} ${W} ${H}" width="${W}" height="${H}" role="group" aria-labelledby="${opts.labelledBy ?? `${id}-t`}" aria-describedby="${id}-d"${details ? html` aria-details="${details}"` : ''} data-wb-canvas="${canvas.compositionId}" data-wb-grid="${G}"><title id="${id}-t">${title}</title><desc id="${id}-d">${K.describe}</desc><defs><pattern id="${id}-grid" width="${G}" height="${G}" patternUnits="userSpaceOnUse"><circle class="wb-cv-gdot" cx="${G / 2}" cy="${G / 2}" r="1"></circle></pattern></defs><rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="url(#${id}-grid)"></rect>${empty}${ghost}<g class="wb-cv-wires">${connectors}</g><g class="${cx('wb-cv-cards', !drawn && 'is-muted')}">${cards}${readonly ? '' : resolvingSvg(bounds)}</g>${plates}${kindTag}${drawing}</svg>`;
  if (canvas.cards.length || readonly) return svg;
  return html`${svg}<div class="wb-cc-begin"><h2>${K.emptyTitle}</h2><p>${K.emptyText}</p><div class="wb-row"><a class="wb-btn wb-btn-primary wb-btn-sm" href="${BEGIN.place}">${icon('place', 'wb-i-sm')}${K.place}</a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${BEGIN.ask}">${icon('ask', 'wb-i-sm')}${K.ask}</a></div></div>`;
}

/**
 * The altitude bar (screen 12; compose-more.js altitudeBar): the four altitudes from out to in, where you are, what is
 * not published and what each is read from, and the way back to the circuit assembly.
 * @param {any} canvas
 */
function altitudeBar(canvas) {
  const A = K.altitudeBar;
  const here = canvas.altitude.key;
  const card = canvas.cards.find((/** @type {any} */ c) => c.id === canvas.altitude.card);
  const steps = Object.keys(K.altitudes).map((k) => {
    const on = k === here;
    const np = k === UNREAD_ALTITUDE ? html`<span class="wb-badge-soon">${K.tools.notPublished}</span>` : '';
    const state = on ? html`<span class="wb-alt-state"><span class="wb-cc-here">${K.tools.here}</span>${np}</span>` : np || html`<span class="wb-alt-from">${A.from[k]}</span>`;
    const sub = on && k === 'capability' && card ? fill(A.inCard, { card: nameOf(card) }) : A.sub[k];
    return html`<li class="${cx('wb-alt-step', on && 'is-here', k === UNREAD_ALTITUDE && 'is-np', here === 'capability' && k === 'detail' && 'is-inner')}"><a href="${hrefOf(canvas, { altitude: k })}"${on ? html` aria-current="location"` : ''}>${icon(ALTITUDE_ICON[k], 'wb-i-sm')}<span class="wb-alt-st"><b>${K.altitudes[k]}</b><small>${sub}</small></span>${state}</a></li>`;
  });
  const note =
    here === UNREAD_ALTITUDE
      ? html`<p class="wb-alt-np">${icon('gap', 'wb-i-xs')}<span>${A.domainNone}</span></p>`
      : card
        ? html`<p class="wb-alt-dim">${icon('stages', 'wb-i-xs')}<span>${A.dimmed}</span></p>`
        : '';
  return html`<nav class="${cx('wb-alt', here === UNREAD_ALTITUDE && 'is-np')}" aria-label="${K.tools.altitude}"><div class="wb-alt-head"><span class="wb-alt-ico">${icon('altitude', 'wb-i-sm')}</span><div class="wb-alt-t"><b>${K.tools.altitude}</b><span>${A.note}</span></div><a class="wb-btn wb-btn-ghost wb-btn-sm wb-alt-back" href="${hrefOf(canvas, { altitude: 'assembly' })}">${icon('canvas', 'wb-i-sm')}${A.back}</a></div><ol class="wb-alt-steps">${steps}</ol>${note}</nav>`;
}

/**
 * The viewpoint bar (screen 13; compose-more.js viewpointBar): what this viewpoint draws, the five, which are not
 * published, and the candidate's revision and digest, the same in each.
 * @param {any} canvas @param {any} composition ctx.data.composition
 */
function viewpointBar(canvas, composition) {
  const V = K.viewpointBar;
  const vp = canvas.viewpoint.key;
  const np = canvas.viewpoint.state !== 'ok';
  const digest = composition.candidate.digest;
  const tabs = Object.keys(K.viewpoints).map(
    (k) =>
      html`<a class="${cx('wb-vpb-tab', !DRAWN.includes(k) && 'is-np')}" href="${hrefOf(canvas, { viewpoint: k })}"${k === vp ? html` aria-current="page"` : ''}>${icon(k === vp ? 'check' : 'viewpoint', 'wb-i-xs')}<span>${K.viewpoints[k]}</span>${DRAWN.includes(k) ? '' : html`<span class="wb-badge-soon">${K.tools.notPublished}</span>`}</a>`
  );
  return html`<section class="${cx('wb-vpb', np && 'is-np')}" aria-label="${K.tools.viewpoint}"><div class="wb-vpb-head"><span class="wb-vpb-ico">${icon('viewpoint', 'wb-i-sm')}</span><div class="wb-vpb-t"><b>${fill(V.title, { viewpoint: K.viewpoints[vp] })}</b><span>${V.what[vp]}</span></div><p class="wb-vpb-same" title="${digest}">${icon('meaning', 'wb-i-xs')}<span>${fill(K.status.candidate, { revision: composition.candidate.revision })}</span><code>${shortDigest(digest)}</code><small>${V.same}</small></p></div><nav class="wb-vpb-tabs" aria-label="${K.tools.viewpoint}">${tabs}</nav>${np ? html`<p class="wb-vpb-np">${icon('gap', 'wb-i-xs')}<span>${fill(V.none, { viewpoint: K.viewpoints[vp].toLowerCase() })}</span></p>` : html`<p class="wb-vpb-note">${icon('shield', 'wb-i-xs')}<span>${V.note}</span></p>`}</section>`;
}

/**
 * Zoom out, zoom in and fit: the script's (zoom is only size, 6.6), on any canvas the page draws; without it they do
 * nothing, and the canvas is drawn fitted.
 */
function zoomGroup() {
  const T = K.tools;
  /** @param {string} ic @param {string} label @param {string} dir */
  const tool = (ic, label, dir) => html`<button class="wb-cc-tool" type="button" aria-label="${label}" title="${label}" data-wb-zoom="${dir}">${icon(ic, 'wb-i-sm')}</button>`;
  return html`<span class="wb-cc-tgroup">${tool('zoom-out', T.zoomOut, 'out')}${tool('zoom-in', T.zoomIn, 'in')}<button class="wb-cc-tool is-on" type="button" aria-pressed="true" aria-label="${T.fit}" title="${T.zoomNote}" data-wb-zoom="fit">${icon('fit', 'wb-i-sm')}</button></span>`;
}

/**
 * The canvas's toolbar on a page that edits nothing (the simulate pages: nothing is edited while simulating, 6.7):
 * zoom and fit only. A phone hides it with the canvas, which gives way to the outline there.
 */
export function viewToolbar() {
  return html`<div class="wb-cc-stagebar"><div class="wb-cc-tools" role="toolbar" aria-label="${K.tools.label}">${zoomGroup()}</div></div>`;
}

/**
 * The canvas's toolbar (6.7, 6.9): zoom and fit (the script's; without it they do nothing), Arrange, the viewpoint and
 * altitude menus (links), Undo and Redo (forms, at the candidate revision they were rendered at), and the outline form
 * (a link). Below it, the viewpoint's and the altitude's bars when either is not the default.
 * @param {any} d ctx.data (token, composition, canvas, outline)
 */
export function canvasToolbar(d) {
  const T = K.tools;
  const canvas = d.canvas;
  const comp = d.composition;
  const action = paths.composition(comp.id);
  const vp = canvas.viewpoint.key;
  const alt = canvas.altitude.key;
  /** @param {string} ic @param {string} label @param {unknown} [extra] */
  const tool = (ic, label, extra = '') => html`<button class="wb-cc-tool" type="button" aria-label="${label}" title="${label}"${extra}>${icon(ic, 'wb-i-sm')}</button>`;
  const off = html` aria-disabled="true"`;
  /** @param {string} intent @param {string} ic @param {string} label @param {unknown} [fields] */
  const form = (intent, ic, label, fields = '') =>
    post({ cls: 'wb-inline-form', action, intent, token: d.token, body: html`${fields}<button class="wb-cc-tool" type="submit" aria-label="${label}" title="${label}">${icon(ic, 'wb-i-sm')}</button>` });

  const viewpoints = menu({
    cls: 'wb-cc-tmenu',
    place: 'below-start',
    summaryCls: 'wb-cc-tool wb-cc-tool-wide',
    summary: html`${icon('viewpoint', 'wb-i-sm')}<span>${K.viewpoints[vp]}</span>${icon('chev-down', 'wb-i-xs')}`,
    label: `${T.viewpoint}: ${K.viewpoints[vp]}`,
    body: html`<p class="wb-mlabel">${T.viewpoint}</p>${Object.keys(K.viewpoints).map(
      (k) =>
        html`<a class="${cx('wb-mi', k === vp && 'wb-mi-current')}" href="${hrefOf(canvas, { viewpoint: k })}"${k === vp ? html` aria-current="true"` : ''}>${icon(k === vp ? 'check' : 'viewpoint', 'wb-i-sm')}<span class="wb-mi-text">${K.viewpoints[k]}</span>${DRAWN.includes(k) ? '' : html`<span class="wb-mi-end"><span class="wb-badge-soon">${T.notPublished}</span></span>`}</a>`
    )}`,
  });
  const altitudes = menu({
    cls: 'wb-cc-tmenu',
    place: 'below-start',
    summaryCls: 'wb-cc-tool wb-cc-tool-wide',
    summary: html`${icon('altitude', 'wb-i-sm')}<span>${K.altitudes[alt]}</span>${icon('chev-down', 'wb-i-xs')}`,
    label: `${T.altitude}: ${K.altitudes[alt]}`,
    body: html`<p class="wb-mlabel">${T.altitude}</p>${Object.keys(K.altitudes).map(
      (k) =>
        html`<a class="${cx('wb-mi', k === alt && 'wb-mi-current')}" href="${hrefOf(canvas, { altitude: k })}"${k === alt ? html` aria-current="true"` : ''}>${icon(ALTITUDE_ICON[k], 'wb-i-sm')}<span class="wb-mi-text">${K.altitudes[k]}</span><span class="wb-mi-end">${k === UNREAD_ALTITUDE ? html`<span class="wb-badge-soon">${T.notPublished}</span>` : k === alt ? html`<span class="wb-cc-here">${T.here}</span>` : ''}</span></a>`
    )}`,
  });
  const outlineHref = hrefOf(canvas, { outline: d.outline ? undefined : '1' });
  return html`<div class="wb-cc-stagebar"><div class="wb-cc-tools" role="toolbar" aria-label="${T.label}">
      ${zoomGroup()}
      <span class="wb-cc-tgroup">${comp.candidate.cards ? form('compose-arrange', 'arrange', T.arrange) : tool('arrange', T.arrange, off)}</span>
      <span class="wb-cc-tgroup">${viewpoints}${altitudes}</span>
      <span class="wb-cc-tgroup">${comp.canUndo ? form('compose-undo', 'undo', T.undo, atField(comp)) : tool('undo', T.undo, off)}${comp.canRedo ? form('compose-redo', 'redo', T.redo, atField(comp)) : tool('redo', T.redo, off)}</span>
      <span class="wb-cc-tgroup"><a class="${cx('wb-cc-tool', 'wb-cc-tool-wide', d.outline && 'is-on')}" href="${outlineHref}"${d.outline ? html` aria-current="true"` : ''}>${icon('outline', 'wb-i-sm')}<span>${T.outline}</span></a></span>
    </div></div>${vp === 'capabilities' ? '' : viewpointBar(canvas, comp)}${alt === 'assembly' ? '' : altitudeBar(canvas)}`;
}

/**
 * The status strip (6.7): draft or derived, the candidate's revision and digest, the layout's revision, the last check
 * as kept (when, whose read, for which revision, current or stale) or why there is none, under a current check how many
 * cards have moved since it was read (layout only), and Check now, drawn as not available while no check is published
 * (U31). opts.readonly: no Check now (the simulate pages).
 * @param {any} d ctx.data (status) @param {{readonly?: boolean}} [opts]
 */
export function statusStrip(d, opts = {}) {
  const s = d.status;
  const S = K.status;
  const basis = s.basis
    ? html`<a class="wb-cc-sx" href="${paths.composeAssembly(s.basis.assemblyId)}">${icon('derive', 'wb-i-xs')}<span>${fill(S.derived, { name: s.basis.name ?? s.basis.assemblyId, revision: s.basis.revision })}</span></a>`
    : html`<span class="wb-cc-sx">${icon('pencil', 'wb-i-xs')}<span>${S.draft}</span></span>`;
  const digest = s.candidate.digest;
  const candidate = html`<span class="wb-cc-sx" title="${digest}">${icon('meaning', 'wb-i-xs')}<span>${fill(S.candidate, { revision: s.candidate.revision })}</span><code>${shortDigest(digest)}</code>${copyButton(digest, S.digest)}</span>`;
  const layout = html`<span class="wb-cc-sx wb-cc-sx-quiet">${icon('layout', 'wb-i-xs')}<span>${fill(S.layout, { revision: s.layout.revision })}</span></span>`;
  const c = s.check;
  let check;
  if (c.state === 'ok') {
    const who = c.byYou ? S.yourRead : c.readByName ? fill(S.readBy, { name: c.readByName }) : S.otherRead;
    const which = c.current ? fill(S.current, { revision: c.candidateRevision }) : fill(S.stale, { revision: c.candidateRevision, now: s.candidate.revision });
    // Under a current check: how many cards sit elsewhere than when it was read (6.7). A move is layout only (CC2).
    const moved = c.moved ? html`<span class="wb-cc-sx wb-cc-sx-quiet">${icon('move', 'wb-i-xs')}<span>${c.moved === 1 ? S.movedOne : fill(S.moved, { count: c.moved })}</span></span>` : '';
    check = html`<span class="${cx('wb-cc-sx', !c.current && 'is-stale')}">${icon(c.current ? 'check-ask' : 'stale', 'wb-i-xs')}<span>${fillHtml(S.checked, { time: time(c.readAt) })} · ${who} · ${which}</span></span>${c.current ? html`<span class="wb-cc-sx wb-cc-sx-quiet">${c.admissible ? S.admissible : S.notAdmissible}</span>` : ''}${moved}`;
  } else if (c.state === 'unavailable') check = html`<span class="wb-cc-sx is-warn">${icon('signal-off', 'wb-i-xs')}<span>${S.unavailable}</span></span>`;
  else if (c.state === 'none') check = html`<span class="wb-cc-sx">${icon('bind-unchecked', 'wb-i-xs')}<span>${S.unchecked}</span></span>`;
  else check = html`<span class="wb-cc-sx">${icon('gap', 'wb-i-xs')}<span>${S.notPublished}</span></span>`;
  const now = opts.readonly
    ? ''
    : html`<span class="wb-cc-checknow"><button class="wb-btn wb-btn-ghost wb-btn-sm" type="button" aria-disabled="true" title="${S.checkNote}">${icon('refresh', 'wb-i-sm')}${S.checkNow}</button></span>`;
  return html`<div class="wb-cc-status" role="group" aria-label="${cc.frame.regions.status}">${basis}${candidate}${layout}${check}${now}</div>`;
}
