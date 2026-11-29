// @ts-check
/**
 * The cue sheet's script (designs/scene-cues/scripts/sheet.js): what the page does beyond its plain links, and nothing it needs to work without it.
 * Every firing, chapter and cue on the sheet is a link; with this script a firing or a chapter plays the figure from just before it (sl-show on the figure,
 * the scene layer's host event), a cue opens its inspector without leaving the page, the playhead and the firings heard or shown now follow the cue layer's
 * latest moment (SFXCues.latest, scripts/cues.js) each frame, the arrow keys move between firings, and the sheet's data copies.
 * Loaded after the scene layer's runtime (scripts/scene.js), on the pages scripts/pages.mjs builds.
 */
(function () {
'use strict';
const sheet = /** @type {HTMLElement | null} */ (document.querySelector('[data-sc-sheet]'));
const figure = /** @type {HTMLElement | null} */ (document.querySelector('[data-sl-figure]'));
if (!sheet || !figure) return;
const lead = Number(sheet.dataset.lead) || 0, seconds = Number(sheet.dataset.seconds) || 1;
const scroller = /** @type {HTMLElement | null} */ (sheet.querySelector('[data-sc-time]'));
const playhead = /** @type {HTMLElement | null} */ (sheet.querySelector('[data-sc-playhead]'));
const liveBox = /** @type {HTMLElement | null} */ (sheet.querySelector('[data-sc-live]'));
const liveNone = liveBox ? /** @type {HTMLElement | null} */ (liveBox.querySelector('[data-sc-live-none]')) : null;
/** @param {string} s */
const each = (s) => /** @type {HTMLElement[]} */ ([...document.querySelectorAll(s)]);

/* Every firing control, by its key, and every cue of the stack, by its key: found once. */
/** @type {Map<string, HTMLElement[]>} */
const fires = new Map();
for (const el of each('[data-sc-fire]')) { const k = el.dataset.scFire ?? ''; if (!fires.has(k)) fires.set(k, []); /** @type {HTMLElement[]} */ (fires.get(k)).push(el); }
/** @type {Map<string, HTMLElement>} */
const spans = new Map(each('[data-sc-span]').map((el) => [el.dataset.scSpan ?? '', el]));
/** @type {Map<string, HTMLElement>} */
const cues = new Map(each('[data-sc-cue]').map((el) => [el.dataset.scCue ?? '', el]));

/** Plays the figure from a moment, as the scene layer's host event says. @param {number} at */
const seek = (at) => figure.dispatchEvent(new CustomEvent('sl-show', { detail: { at: Math.max(0, at), play: true } }));

/** @param {string} href @param {Record<string, string>} set the address, kept on the page as the person moves about it */
const keep = (href, set) => {
  try {
    const u = new URL(href, location.href);
    for (const [k, v] of Object.entries(set)) { if (v) u.searchParams.set(k, v); else u.searchParams.delete(k); }
    history.replaceState(null, '', `${u.pathname}${u.search}`);
  } catch { /* the address stays as it is */ }
};

/** @param {string | undefined} key which firing is marked selected */
const mark = (key) => { for (const el of each('.sc-fire.is-selected')) el.classList.remove('is-selected'); if (key) for (const el of fires.get(key) ?? []) el.classList.add('is-selected'); };

/* The inspector of a cue, swapped in from the page that builds it, so the figure keeps playing. */
const slot = /** @type {HTMLElement | null} */ (sheet.querySelector('[data-sc-inspector-slot]'));
/** @param {string} key @param {string} fire @param {number} t */
async function inspect(key, fire, t) {
  if (!slot || !slot.dataset.href) return false;
  const u = new URL(slot.dataset.href, location.href);
  if (slot.dataset.edit) u.searchParams.set('edit', slot.dataset.edit);
  if (slot.dataset.choose) u.searchParams.set('choose', slot.dataset.choose);
  u.searchParams.set('cue', key);
  if (fire) u.searchParams.set('fire', fire);
  if (t) u.searchParams.set('t', String(t));
  try {
    const r = await fetch(u);
    const html = await r.text();
    slot.innerHTML = html;
    for (const [k, el] of cues) { if (k === key) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current'); }
    for (const el of each('.sc-lane')) el.classList.toggle('is-selected', el.dataset.scLane === key);
    keep(location.href, { cue: key, fire });
    return true;
  } catch { return false; }
}

sheet.addEventListener('click', (e) => {
  const target = /** @type {Element | null} */ (e.target);
  if (!target || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const fire = /** @type {HTMLElement | null} */ (target.closest('[data-sc-fire]'));
  if (fire) {
    e.preventDefault();
    const at = Number(fire.dataset.at) || 0;
    seek(at - lead);
    mark(fire.dataset.scFire);
    keep(fire.href ?? location.href, { t: String(Math.max(0, Math.round((at - lead) * 100) / 100)), fire: fire.dataset.scFire ?? '' });
    if (fire.dataset.cue) inspect(fire.dataset.cue, fire.dataset.scFire ?? '', Math.max(0, at - lead));
    return;
  }
  const chap = /** @type {HTMLElement | null} */ (target.closest('[data-sc-seek]'));
  if (chap) { e.preventDefault(); seek(Number(chap.dataset.scSeek) || 0); return; }
  const row = /** @type {HTMLElement | null} */ (target.closest('[data-sc-fire-row]'));
  if (row) {
    e.preventDefault();
    const key = row.dataset.scFireRow ?? '', el = (fires.get(key) ?? [])[0];
    if (el) { seek((Number(el.dataset.at) || 0) - lead); mark(key); el.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    return;
  }
  const pick = /** @type {HTMLElement | null} */ (target.closest('[data-sc-pick]'));
  if (pick && slot) {
    e.preventDefault();
    inspect(pick.dataset.scPick ?? '', '', 0).then((ok) => { if (!ok) location.href = /** @type {HTMLAnchorElement} */ (pick).href; });
    const box = document.getElementById('sc-inspector');
    if (box && box.getBoundingClientRect().top > innerHeight) box.scrollIntoView({ block: 'start' });
  }
});

/* The arrow keys on a firing: left and right to the one before and after it in its lane, up and down to the nearest in time in the lane above or below. */
sheet.addEventListener('keydown', (e) => {
  const el = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('.sc-fire'));
  if (!el || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const lane = /** @type {HTMLElement} */ (el.closest('.sc-lane')), at = Number(el.dataset.at) || 0;
  const near = (/** @type {HTMLElement | null} */ l) => {
    if (!l) return null;
    const list = /** @type {HTMLElement[]} */ ([...l.querySelectorAll('.sc-fire')]);
    return list.sort((a, b) => Math.abs((Number(a.dataset.at) || 0) - at) - Math.abs((Number(b.dataset.at) || 0) - at))[0] ?? null;
  };
  let next = null;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const list = /** @type {HTMLElement[]} */ ([...lane.querySelectorAll('.sc-fire')]), i = list.indexOf(el);
    next = list[i + (e.key === 'ArrowRight' ? 1 : -1)] ?? null;
  } else {
    let l = /** @type {HTMLElement | null} */ (lane);
    do { l = /** @type {HTMLElement | null} */ (e.key === 'ArrowDown' ? l.nextElementSibling : l.previousElementSibling); } while (l && !l.querySelector('.sc-fire') && l.classList.contains('sc-lane'));
    next = l && l.classList.contains('sc-lane') ? near(l) : null;
  }
  if (next) { e.preventDefault(); next.focus(); }
});

/* The playhead and the firings heard or shown now follow the cue layer's latest moment, each frame, changing only what changed. */
/** @type {Set<string>} */
let live = new Set(), held = new Set();
let lastNow = -1, userScrolled = 0;
if (scroller) scroller.addEventListener('wheel', () => { userScrolled = performance.now(); }, { passive: true });
if (scroller) scroller.addEventListener('pointerdown', () => { userScrolled = performance.now(); }, { passive: true });
/** @param {Set<string>} was @param {Set<string>} now @param {string} cls */
function diff(was, now, cls) {
  for (const k of was) if (!now.has(k)) { for (const el of fires.get(k) ?? []) el.classList.remove(cls); const s = spans.get(k); if (s && cls === 'is-live') s.classList.remove('is-live'); }
  for (const k of now) if (!was.has(k)) { for (const el of fires.get(k) ?? []) el.classList.add(cls); const s = spans.get(k); if (s && cls === 'is-live') s.classList.add('is-live'); }
}
function frame() {
  const C = /** @type {any} */ (window).SFXCues, L = C && C.latest;
  if (L && L.now !== lastNow) {
    lastNow = L.now;
    if (playhead) {
      playhead.style.setProperty('--at', String(Math.max(0, Math.min(1, L.now / seconds))));
      if (scroller && performance.now() - userScrolled > 2500) {
        const track = /** @type {HTMLElement | null} */ (scroller.querySelector('[data-sc-track]')), label = track ? parseFloat(getComputedStyle(track).getPropertyValue('--label')) || 0 : 0;
        const x = playhead.offsetLeft;
        if (x < scroller.scrollLeft + label + 8 || x > scroller.scrollLeft + scroller.clientWidth - 40) scroller.scrollLeft = Math.max(0, x - label - scroller.clientWidth * 0.3);
      }
    }
    const nowLive = new Set(/** @type {string[]} */ (L.live || [])), nowHeld = new Set(/** @type {string[]} */ (L.held || []));
    diff(live, nowLive, 'is-live');
    diff(held, nowHeld, 'is-held');
    live = nowLive; held = nowHeld;
    const lit = new Set();
    for (const k of nowLive) for (const el of fires.get(k) ?? []) if (el.dataset.cue) lit.add(el.dataset.cue);
    for (const [k, el] of cues) el.classList.toggle('is-live', lit.has(k));
    if (liveBox && liveNone) {
      for (const el of [...liveBox.querySelectorAll('[data-sc-live-item]')]) el.remove();
      liveNone.hidden = nowLive.size > 0;
      for (const k of nowLive) { const el = (fires.get(k) ?? [])[0]; if (!el) continue; const a = document.createElement('a'); a.className = 'sc-chip'; a.setAttribute('data-sc-live-item', ''); a.href = el.getAttribute('href') ?? '#'; a.textContent = el.getAttribute('aria-label') ?? k; liveBox.append(a); }
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* The sheet as data, copied: its button is on the page, hidden until there is a script to work it; its words are the page's. */
const pre = /** @type {HTMLElement | null} */ (sheet.querySelector('[data-sc-sheet-json]'));
const copy = /** @type {HTMLElement | null} */ (sheet.querySelector('[data-sc-copy]'));
if (pre && copy && navigator.clipboard) {
  const word = /** @type {HTMLElement} */ (copy.querySelector('[data-sl-word]')), was = word.textContent ?? '';
  copy.hidden = false;
  copy.addEventListener('click', () => { navigator.clipboard.writeText(pre.textContent ?? '').then(() => { word.textContent = copy.dataset.copied ?? was; setTimeout(() => { word.textContent = was; }, 1500); }); });
}
})();
