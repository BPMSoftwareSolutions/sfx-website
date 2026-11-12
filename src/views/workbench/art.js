// @ts-check
/**
 * The workbench's drawings, ported from the design and reduced to what is true:
 *   emblem()           the OV3 mark on the new-objective page (decorative, animated in CSS)
 *   miniEmblem(busy)   OV3's avatar beside each answer; it spins faster while a run is in flight
 *   networkGraph(...)  the OV3 entry at the center and the catalog's namespaces around it, each sized by how
 *                      many capabilities it declares (real data; no invented agents, latencies or health)
 *   projectsArt(p)     a folder holding conversation cards, labeled with a real project and its count
 *   groupsArt(...)     an abstract capability group (the feature is coming soon, so no capability is named)
 * Color comes from classes (wb-tint-0..3), never inline style (CSP).
 */
import { html } from '../../lib/html.js';
import { tokens } from '../../generated/tokens.js';

export function emblem() {
  return html`<svg class="wb-emblem" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <circle cx="60" cy="60" r="59" fill="url(#g-halo)"/>
    <circle class="wb-e-ring" cx="60" cy="60" r="24"/><circle class="wb-e-ring" cx="60" cy="60" r="38"/><circle class="wb-e-ring wb-e-dash" cx="60" cy="60" r="52"/>
    <circle class="wb-e-draw" cx="60" cy="60" r="45" transform="rotate(-90 60 60)"/>
    <g class="wb-e-core"><circle cx="60" cy="60" r="14" fill="url(#g-core)"/><circle cx="55.5" cy="54.5" r="4.2" fill="#fff" opacity=".22"/></g>
    <g class="wb-e-spin wb-e-s1"><circle cx="84" cy="60" r="8" fill="${tokens.accent2}" opacity=".16"/><circle cx="84" cy="60" r="4.2" fill="${tokens.accent2}"/></g>
    <g class="wb-e-spin wb-e-s2"><circle cx="60" cy="22" r="7" fill="${tokens.green}" opacity=".14"/><circle cx="60" cy="22" r="3.6" fill="${tokens.green}"/></g>
    <g class="wb-e-spin wb-e-s3"><circle cx="8" cy="60" r="6.5" fill="${tokens.gold}" opacity=".14"/><circle cx="8" cy="60" r="3.2" fill="${tokens.gold}"/></g>
    <g class="wb-e-spin wb-e-s4"><circle cx="60" cy="98" r="7" fill="${tokens.orchid}" opacity=".14"/><circle cx="60" cy="98" r="3.6" fill="${tokens.orchid}"/></g>
  </svg>`;
}

/** @param {boolean} busy */
export function miniEmblem(busy) {
  return html`<svg class="wb-mini-e${busy ? ' wb-busy-e' : ''}" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><circle class="wb-m-ring" cx="16" cy="16" r="11"/><g class="wb-m-core"><circle cx="16" cy="16" r="5.6" fill="url(#g-core)"/></g><g class="wb-m-spin"><circle cx="27" cy="16" r="2.3" fill="${tokens.accent2}"/><circle cx="5" cy="16" r="1.9" fill="${tokens.gold}"/></g></svg>`;
}

/** @param {string} s @param {number} n */
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
/** @param {number} v */
const f1 = (v) => Number(v.toFixed(1));

/**
 * @param {{
 *   label: string,
 *   core: string,
 *   ok: boolean,
 *   namespaces: {id: string, count: number}[],
 *   more: (count: number) => string,
 *   countLabel: (count: number) => string,
 * }} g
 */
export function networkGraph(g) {
  const C = 220;
  const shown = [...g.namespaces].sort((a, b) => b.count - a.count || a.id.localeCompare(b.id)).slice(0, g.namespaces.length > 7 ? 6 : 7);
  const rest = g.namespaces.length - shown.length;
  const max = Math.max(1, ...shown.map((n) => n.count));
  const nodes = [
    ...shown.map((n, i) => ({ id: n.id, sub: g.countLabel(n.count), r: 18 + 14 * Math.sqrt(n.count / max), tint: `wb-tint-${i % 4}`, more: false })),
    ...(rest > 0 ? [{ id: g.more(rest), sub: '', r: 18, tint: 'wb-tint-more', more: true }] : []),
  ];
  const ring = 150;
  const placed = nodes.map((n, i) => {
    const a = (-90 + (i * 360) / Math.max(1, nodes.length)) * (Math.PI / 180);
    return { ...n, x: f1(C + ring * Math.cos(a)), y: f1(C + ring * Math.sin(a)) };
  });
  const rc = 46;
  return html`<svg class="wb-net-graph${g.ok ? '' : ' wb-net-graph-off'}" viewBox="0 0 440 440" role="img" aria-label="${g.label}">
    <circle cx="${C}" cy="${C}" r="214" fill="url(#g-halo)" opacity=".55"/>
    <circle class="wb-ng-ring" cx="${C}" cy="${C}" r="${ring}"/><circle class="wb-ng-ring wb-ng-dash" cx="${C}" cy="${C}" r="196"/><circle class="wb-ng-ring" cx="${C}" cy="${C}" r="76"/>
    ${placed.map((n) => {
      const dx = n.x - C;
      const dy = n.y - C;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const d = `M${f1(C + ux * (rc + 4))} ${f1(C + uy * (rc + 4))}L${f1(n.x - ux * (n.r + 4))} ${f1(n.y - uy * (n.r + 4))}`;
      return html`<g class="wb-ng-link-g ${n.tint}"><path class="wb-ng-link" d="${d}"/><path class="wb-ng-flow" d="${d}"/></g>`;
    })}
    <g class="wb-ng-core"><circle cx="${C}" cy="${C}" r="${rc}" fill="url(#g-core)"/><circle cx="206" cy="204" r="14" fill="#fff" opacity=".16"/><text class="wb-ng-core-text" x="${C}" y="225" text-anchor="middle">${g.core}</text></g>
    ${placed.map((n) => {
      const below = n.y >= C;
      const ly = below ? n.y + n.r + 18 : n.y - n.r - 22;
      return html`<g class="wb-ng-node ${n.tint}">
        ${n.more ? '' : html`<circle class="wb-ng-halo" cx="${n.x}" cy="${n.y}" r="${f1(n.r + 4)}"/>`}
        <circle class="wb-ng-base" cx="${n.x}" cy="${n.y}" r="${f1(n.r)}"/>
        <circle class="wb-ng-dot" cx="${n.x}" cy="${n.y}" r="${f1(n.r)}"/>
        <text class="wb-ng-label" x="${n.x}" y="${f1(ly)}">${clip(n.id, 24)}</text>
        ${n.sub ? html`<text class="wb-ng-sub" x="${n.x}" y="${f1(ly + 15)}">${n.sub}</text>` : ''}
      </g>`;
    })}
  </svg>`;
}

/** @param {{name: string, sub: string, badge: string}} p */
export function projectsArt(p) {
  return html`<svg class="wb-illus" viewBox="0 0 360 220" aria-hidden="true" focusable="false">
    <path class="wb-il-folder-back" d="M70 52a10 10 0 0 1 10-10h50a10 10 0 0 1 7.6 3.5l7.4 8.5H280a10 10 0 0 1 10 10v116a10 10 0 0 1-10 10H80a10 10 0 0 1-10-10z"/>
    <g class="wb-il-card"><rect x="96" y="40" width="168" height="38" rx="10"/><circle cx="116" cy="59" r="5.5"/><path d="M130 54h80M130 64h52"/></g>
    <g class="wb-il-card wb-il-c2"><rect x="96" y="70" width="168" height="38" rx="10"/><circle cx="116" cy="89" r="5.5"/><path d="M130 84h96M130 94h40"/></g>
    <g class="wb-il-card wb-il-c3"><rect x="96" y="100" width="168" height="38" rx="10"/><circle cx="116" cy="119" r="5.5"/><path d="M130 114h70M130 124h58"/></g>
    <path class="wb-il-folder-front" d="M60 106a10 10 0 0 1 10-10h220a10 10 0 0 1 10 10v74a14 14 0 0 1-14 14H74a14 14 0 0 1-14-14z"/>
    <text class="wb-il-text" x="82" y="152">${clip(p.name, 26)}</text>
    <text class="wb-il-sub" x="82" y="172">${p.sub}</text>
    <g class="wb-il-badge"><rect x="238" y="140" width="40" height="22" rx="11"/><text x="258" y="155">${p.badge}</text></g>
  </svg>`;
}

/** @param {{title: string, sub: string}} g */
export function groupsArt(g) {
  const ys = [44, 92, 140, 188];
  const slots = [98, 124, 150, 176];
  const widths = [96, 78, 104, 64];
  const hex = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ r) => {
    const dx = f1(r * 0.866);
    const dy = r / 2;
    return `M${cx} ${cy - r}L${f1(cx + dx)} ${cy - dy}V${cy + dy}L${cx} ${cy + r}L${f1(cx - dx)} ${cy + dy}V${cy - dy}Z`;
  };
  return html`<svg class="wb-illus" viewBox="0 0 420 240" aria-hidden="true" focusable="false">
    ${ys.map((y, i) => html`<path class="wb-il-wire wb-tint-${i}" d="M150 ${y}C205 ${y} 205 ${slots[i] + 9} 258 ${slots[i] + 9}"/>`)}
    ${ys.map((y, i) => html`<g class="wb-il-chip wb-tint-${i}"><rect x="12" y="${y - 16}" width="138" height="32" rx="9"/><path class="wb-il-hx" d="${hex(32, y, 8)}"/><path class="wb-il-line" d="M48 ${y}h${[78, 62, 86, 54][i]}"/></g>`)}
    <g class="wb-il-group"><rect class="wb-il-box" x="258" y="42" width="150" height="166" rx="14"/><text class="wb-il-ttl" x="272" y="68">${clip(g.title, 18)}</text><text class="wb-il-gsub" x="272" y="85">${g.sub}</text>
      ${slots.map((y, i) => html`<rect class="wb-il-slot" x="270" y="${y}" width="124" height="18" rx="5"/><rect class="wb-il-fill wb-tint-${i}" x="270" y="${y}" width="${widths[i]}" height="18" rx="5"/>`)}
    </g>
  </svg>`;
}
