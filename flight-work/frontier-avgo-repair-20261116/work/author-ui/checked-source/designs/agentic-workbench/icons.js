/*
 * SideFX Workbench: icon set (design prototype).
 * One 24px line family: 1.7 stroke, round caps and joins, drawn on a 24x24 grid with a 3.5px safe margin.
 * Every glyph is currentColor, so color comes from the context. Injected once as an inline sprite so the
 * prototype and the review page use the same symbols (<svg class="i"><use href="#i-name"/></svg>).
 */
(function () {
  'use strict';

  var FOLDER = 'M3.5 7a2 2 0 0 1 2-2h3.6a2 2 0 0 1 1.5.7L11.7 7h6.8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z';
  var DOT = ' fill="currentColor" stroke="none"';

  var ICONS = {
    /* brand and network */
    'brand': '<circle cx="12" cy="12" r="9" fill="none" stroke="#8b93f0" stroke-width="1.6"/><circle cx="12" cy="12" r="3.4" fill="#8b93f0" stroke="none"/><circle cx="12" cy="3" r="1.6" fill="#e2b53e" stroke="none"/>',
    'network': '<circle cx="12" cy="12" r="2.6"/><circle cx="5" cy="6" r="1.8"/><circle cx="19" cy="6" r="1.8"/><circle cx="5" cy="18" r="1.8"/><circle cx="19" cy="18" r="1.8"/><path d="M10.03 10.31 6.37 7.17M13.97 10.31l3.66-3.14M10.03 13.69l-3.66 3.14M13.97 13.69l3.66 3.14"/>',
    'hexagons': '<path d="M12 4.75l3.03 1.75v3.5L12 11.75 8.97 10V6.5z" fill="currentColor" fill-opacity=".18"/><path d="M7.67 12.25l3.03 1.75v3.5l-3.03 1.75-3.03-1.75V14z"/><path d="M16.33 12.25l3.03 1.75v3.5l-3.03 1.75-3.03-1.75V14z"/>',
    'agent': '<rect x="5" y="8" width="14" height="11" rx="3.5"/><path d="M12 8V5.6"/><circle cx="12" cy="4.6" r="1"/><path d="M3 12.5v3M21 12.5v3"/><circle cx="9.5" cy="13.5" r="1.1"' + DOT + '/><circle cx="14.5" cy="13.5" r="1.1"' + DOT + '/>',
    'sparkle': '<path d="M12 4.5c.5 3.9 2.3 6.2 6.5 7.5-4.2 1.3-6 3.6-6.5 7.5-.5-3.9-2.3-6.2-6.5-7.5 4.2-1.3 6-3.6 6.5-7.5z"/><path d="M19 2.5v3M17.5 4h3"/>',
    'target': '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.3"' + DOT + '/>',

    /* agent glyphs */
    'compass': '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    'eye': '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    'cube': '<path d="M12 3.5 19.5 7.8v8.4L12 20.5l-7.5-4.3V7.8z"/><path d="M4.5 7.8 12 12l7.5-4.2M12 12v8.5"/>',
    'layers': '<path d="M12 3.5 4 7.5l8 4 8-4z"/><path d="m4 12 8 4 8-4"/><path d="m4 16.5 8 4 8-4"/>',

    /* navigation */
    'home': '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5.5H5.5A1.5 1.5 0 0 1 4 19z"/>',
    'compose': '<path d="M12 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V12"/><path d="M18.4 3.6a2 2 0 0 1 2.8 2.8l-7.6 7.6-3.6.8.8-3.6z"/>',
    'search': '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    'sidebar': '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9.5 4.5v15"/>',
    'menu': '<path d="M4 7h16M4 12h16M4 17h10"/>',
    'chat': '<path d="M7.5 17.5 4 20V9a3.5 3.5 0 0 1 3.5-3.5h9A3.5 3.5 0 0 1 20 9v5a3.5 3.5 0 0 1-3.5 3.5z"/><path d="M8.5 10.5h7M8.5 13.5h4"/>',
    'folder': '<path d="' + FOLDER + '"/>',
    'folder-move': '<path d="' + FOLDER + '"/><path d="M9.5 13h6m-2.3-2.3 2.3 2.3-2.3 2.3"/>',
    'folder-plus': '<path d="' + FOLDER + '"/><path d="M12 10.5v5M9.5 13h5"/>',
    'folder-x': '<path d="' + FOLDER + '"/><path d="m10.2 11.2 3.6 3.6m0-3.6-3.6 3.6"/>',
    'folders': '<path d="M2.5 9.5a2 2 0 0 1 2-2h3a2 2 0 0 1 1.4.6L10 9.2h5.5a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z"/><path d="M6.5 7.5V5A1.5 1.5 0 0 1 8 3.5h2.6a1.5 1.5 0 0 1 1.1.5l1 1.1h6.8A1.5 1.5 0 0 1 21 6.6v8.9a1.5 1.5 0 0 1-1.5 1.5h-2"/>',
    'keyboard': '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 9.5h.01M9 9.5h.01M12 9.5h.01M15 9.5h.01M18 9.5h.01M7.5 12.5h.01M10.5 12.5h.01M13.5 12.5h.01M16.5 12.5h.01M8.5 15h7"/>',
    'help': '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 0 1 4.9.7c0 1.7-2.5 2.1-2.5 3.7"/><circle cx="12" cy="16.9" r=".9"' + DOT + '/>',
    'user': '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
    'logout': '<path d="M14.5 4.5H17A2.5 2.5 0 0 1 19.5 7v10a2.5 2.5 0 0 1-2.5 2.5h-2.5"/><path d="m10 8-4 4 4 4M6 12h9.5"/>',
    'sliders': '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    'globe': '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.2-3.5-8.5S9.7 5.9 12 3.5z"/>',
    'external': '<path d="M14 4.5h5.5V10"/><path d="M19.5 4.5 11 13"/><path d="M17.5 13.5v4a2.5 2.5 0 0 1-2.5 2.5H7a2.5 2.5 0 0 1-2.5-2.5v-8A2.5 2.5 0 0 1 7 7h4"/>',

    /* chevrons and arrows */
    'chev-down': '<path d="m7 10 5 5 5-5"/>',
    'chev-right': '<path d="m10 7 5 5-5 5"/>',
    'chev-left': '<path d="m14 7-5 5 5 5"/>',
    'chev-updown': '<path d="m8 9.5 4-4 4 4M8 14.5l4 4 4-4"/>',
    'arrow-up': '<path d="M12 19V5.5m-6 6 6-6 6 6"/>',
    'arrow-right': '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    'arrow-left': '<path d="M19 12H5m6-6-6 6 6 6"/>',
    'undo': '<path d="M9 5 4.5 9.5 9 14"/><path d="M4.5 9.5h10a5 5 0 0 1 0 10H12"/>',
    'refresh': '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3l2.2 2.1"/><path d="M19.5 4.3v4.5H15"/>',
    'handoff': '<path d="M4 12h11"/><path d="m11 7 5 5-5 5"/><path d="M20 5v14"/>',
    'route': '<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8.2 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.8"/>',

    /* actions */
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'x': '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
    'check': '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    'check-circle': '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.2 2.4 2.4 4.8-4.8"/>',
    'dots': '<circle cx="6" cy="12" r="1.5"' + DOT + '/><circle cx="12" cy="12" r="1.5"' + DOT + '/><circle cx="18" cy="12" r="1.5"' + DOT + '/>',
    'grip': '<circle cx="9" cy="6.5" r="1.2"' + DOT + '/><circle cx="15" cy="6.5" r="1.2"' + DOT + '/><circle cx="9" cy="12" r="1.2"' + DOT + '/><circle cx="15" cy="12" r="1.2"' + DOT + '/><circle cx="9" cy="17.5" r="1.2"' + DOT + '/><circle cx="15" cy="17.5" r="1.2"' + DOT + '/>',
    'pencil': '<path d="M15.2 5.2a2.1 2.1 0 0 1 3 3L8.6 17.8 4.5 19l1.2-4.1z"/><path d="m13.5 7 3 3"/>',
    'pin': '<path d="M9.5 3.5h5l-.8 5.2 3.3 3.3v1.5H7V12l3.3-3.3z"/><path d="M12 13.5v7"/>',
    'share': '<path d="M12 15V4.5m-4 4 4-4 4 4"/><path d="M5 13v4.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V13"/>',
    'archive': '<rect x="3.5" y="4.5" width="17" height="4.5" rx="1.5"/><path d="M5 9v8.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V9"/><path d="M10 13h4"/>',
    'trash': '<path d="M4.5 7h15"/><path d="M9.5 7V5.5A1.5 1.5 0 0 1 11 4h2a1.5 1.5 0 0 1 1.5 1.5V7"/><path d="m6.5 7 .8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7"/><path d="M10.5 11v5M13.5 11v5"/>',
    'copy': '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
    'link': '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    'clip': '<path d="m20 11.5-7.4 7.4a4.6 4.6 0 0 1-6.5-6.5l7.8-7.8a3.1 3.1 0 0 1 4.4 4.4l-7.7 7.7a1.5 1.5 0 0 1-2.2-2.2l7-7"/>',
    'mic': '<rect x="9" y="3.5" width="6" height="10.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>',
    'play': '<path d="M8 5.5v13l10.5-6.5z"/>',
    'stop': '<rect x="7" y="7" width="10" height="10" rx="2.2"' + DOT + '/>',

    /* evidence and status */
    'receipt': '<path d="M6 3.5h12v17l-2.5-1.6-2 1.6-1.5-1.2-1.5 1.2-2-1.6L6 20.5z"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>',
    'shield': '<path d="M12 3.5 19 6v5.5c0 4.3-2.9 7.6-7 9-4.1-1.4-7-4.7-7-9V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    'lock': '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    'clock': '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    'coins': '<ellipse cx="12" cy="7" rx="6.5" ry="2.5"/><path d="M5.5 7v5c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5V7"/><path d="M5.5 12v5c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-5"/>',
    'database': '<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6"/><path d="M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/>',
    'info': '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="8" r=".9"' + DOT + '/>',
    'bolt': '<path d="M13 3.5 5.5 13.5H12l-1 7 7.5-10H12z"/>',
    'branch': '<circle cx="7" cy="6" r="2"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="8" r="2"/><path d="M7 8v8"/><path d="M17 10c0 4-4 4.6-8.4 6.7"/>',
    'file': '<path d="M14 3.5H7.5A2.5 2.5 0 0 0 5 6v12a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18V8.5z"/><path d="M14 3.5v5h5"/><path d="m10 12.5-2 2 2 2m4-4 2 2-2 2"/>'
  };

  /* Gradients shared by the OV3 emblem, the avatar mark and the network graph. Defined here, in an SVG that is
     rendered (0x0) rather than display:none, so every reference resolves in every browser. */
  var DEFS =
    '<radialGradient id="g-core" cx="50%" cy="42%" r="58%"><stop offset="0%" stop-color="#b9bfff"/><stop offset="55%" stop-color="#5e6ad2"/><stop offset="100%" stop-color="#2a2f6b"/></radialGradient>' +
    '<radialGradient id="g-halo" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#5e6ad2" stop-opacity=".42"/><stop offset="60%" stop-color="#5e6ad2" stop-opacity=".08"/><stop offset="100%" stop-color="#5e6ad2" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="g-folder" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8b93f0" stop-opacity=".30"/><stop offset="100%" stop-color="#5e6ad2" stop-opacity=".06"/></linearGradient>' +
    '<linearGradient id="g-card" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1d2027"/><stop offset="100%" stop-color="#15171c"/></linearGradient>';

  var names = Object.keys(ICONS);
  var sprite = '<svg xmlns="http://www.w3.org/2000/svg" id="wb-sprite" class="sprite" aria-hidden="true" focusable="false"><defs>' + DEFS + '</defs>' +
    names.map(function (n) { return '<symbol id="i-' + n + '" viewBox="0 0 24 24">' + ICONS[n] + '</symbol>'; }).join('') +
    '</svg>';

  function inject() {
    if (document.getElementById('wb-sprite')) return;
    var holder = document.createElement('div');
    holder.innerHTML = sprite;
    document.body.insertBefore(holder.firstChild, document.body.firstChild);
  }

  window.WB_ICON_NAMES = names;
  if (document.body) inject();
  else document.addEventListener('DOMContentLoaded', inject);
})();
