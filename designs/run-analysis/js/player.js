// @ts-check
/**
 * The scene player: plays a scene's beats on the workspace itself, as circuit maintenance's player does. A cursor moves to each part and
 * presses it (the part's own command, the one a person's click sends), chooses from a list, types into fields a character at a time, presses
 * keys (shown as keycaps, sent as data/commands.json binds them) and lets simulated time pass where a beat says so; each beat's words are its
 * caption. Step back and forward (each state is the scene replayed to there, js/scene.js replay), restart, change the speed, turn captions
 * off, or take your turn: the player cues each part and waits for your own click. Its words and timing are data (surface.json player,
 * look.json player). While a scene plays, nothing moves the clock but the scene, so every state is the scene's own.
 *
 *   ?scene=<id>&at=<beat, 0 the start>&play=0 (paused)&guided=1 (your turn)    keys: Space play or pause, ← →, R restart, C captions, Esc leave
 */
import { beatsOf, replay, keyCmd, stripAt } from './scene.js';
import { selectCmd } from './app.js';
import { esc, icon, word } from './ui.js';
import { morph } from '../../circuit-maintenance/js/morph.js';

class Cancel extends Error {}

/** @param {any} ra the workspace (js/prototype.js) @param {URLSearchParams} q */
export function mount(ra, q) {
  const D = ra.D, W = D.surface.player, P = D.look.player;
  const scene = D.scenes[q.get('scene') ?? ''];
  if (!scene) return;
  const beats = beatsOf(scene);
  let cur = Math.min(beats.length, Math.max(0, Number(q.get('at') ?? 0))) - 1; // the beat last played; -1 at the start
  let playing = false, guided = q.get('guided') === '1', tok = 0, busy = -1;
  let speedIx = 0;
  let captions = localStorage.getItem('ra-captions') !== 'off';
  const holds = (q.get('hold') ?? '').split(',').map(Number);
  ra.hooks.scene = true;
  document.body.classList.add('has-player');
  document.body.style.setProperty('--player-h', `${P.height}px`);

  const bar = document.createElement('section');
  bar.className = 'player';
  bar.setAttribute('aria-label', W.aria);
  document.body.appendChild(bar);
  const ghost = document.createElement('div');
  ghost.className = 'ghost';
  ghost.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 2.5 L5 19.5 L9.4 15.4 L12.3 21.6 L15.1 20.3 L12.2 14.2 L18.2 14.2 Z"/></svg>';
  document.body.appendChild(ghost);
  let gx = innerWidth / 2, gy = innerHeight / 2;
  const hint = document.createElement('div');
  hint.className = 'pl-hint';
  hint.hidden = true;
  document.body.appendChild(hint);
  const keycap = document.createElement('div');
  keycap.className = 'pl-key';
  keycap.hidden = true;
  document.body.appendChild(keycap);

  const speed = () => P.speeds[speedIx] * P.speed;
  ra.hooks.speed = speed();
  const live = (/** @type {number} */ t) => { if (t !== tok) throw new Cancel(); };
  const sleep = (/** @type {number} */ ms, /** @type {number} */ t) => new Promise((done, fail) => setTimeout(() => (t === tok ? done(undefined) : fail(new Cancel())), ms));

  // ---------------------------------------------------------------- the bar

  // What the beat did to the SEJ, under its work while it plays (js/scene.js stripAt).
  const strip = document.createElement('aside');
  strip.className = 'pl-strip';
  strip.hidden = true;
  document.body.appendChild(strip);
  let stripK = NaN;

  function draw() {
    const b = cur >= 0 ? beats[cur] : null;
    const shown = busy >= 0 ? beats[busy] : b;
    const ch = shown ? scene.chapters[shown.chapter] : null;
    const ended = cur === beats.length - 1 && busy < 0;
    const k = busy >= 0 ? busy : cur;
    if (k !== stripK) { stripK = k; const said = stripAt(D, scene, k); strip.hidden = !said; morph(strip, said); }
    const say = shown ? shown.say : scene.about;
    let i = 0;
    const scrub = scene.chapters.map((/** @type {any} */ c, /** @type {number} */ ci) => {
      const ticks = c.beats.map((/** @type {any} */ x) => { const k = i++; const cls = k === (busy >= 0 ? busy : cur) ? 'now' : k <= cur ? 'done' : ''; return `<button type="button" class="pl-tick ${cls}" data-pl="jump" data-k="${k}" aria-label="${esc(word(D, 'player.step', { n: k + 1, of: beats.length }))}: ${esc(x.say)}" title="${esc(`${k + 1}. ${x.say}`)}"></button>`; }).join('');
      return `<div class="pl-ch${ch === c ? ' here' : ''}" style="--n:${c.beats.length}"><div class="pl-ticks">${ticks}</div><span class="pl-ch-t">${esc(`${ci + 1}. ${c.title}`)}</span></div>`;
    }).join('');
    const pb = (/** @type {string} */ id, /** @type {string} */ glyph, /** @type {string} */ label, cls = '', inner = '') => `<button type="button" class="pl-b ${cls}" data-pl="${id}" aria-label="${esc(label)}" title="${esc(label)}">${icon(glyph)}${inner}</button>`;
    morph(bar, `<div class="pl-scrub">${scrub}</div>`
      + `<div class="pl-say"><div class="pl-badge"><b>${esc(ch ? ch.title : scene.title)}</b><small>${esc(shown ? word(D, 'player.step', { n: (busy >= 0 ? busy : cur) + 1, of: beats.length }) : W.scenes)}</small></div><p class="${captions ? '' : 'is-off'}${ended ? ' pl-end' : ''}" aria-live="polite">${esc(ended && !playing ? `${say} ${W.ended}` : say)}</p></div>`
      + `<div class="pl-bar"><span class="pl-title">${icon(W.glyphs.scene)} ${esc(scene.title)}</span>`
      + pb('restart', W.glyphs.restart, W.restart) + pb('prev', W.glyphs.prev, W.prev)
      + pb('play', playing ? W.glyphs.pause : W.glyphs.play, playing ? W.pause : W.play, 'big')
      + pb('next', W.glyphs.next, W.next)
      + pb('speed', W.glyphs.speed, W.speed, '', `<span>${P.speeds[speedIx]}×</span>`)
      + pb('captions', W.glyphs.captions, W.captions, captions ? 'on' : '', `<span>${esc(captions ? W.captionsOn : W.captionsOff)}</span>`)
      + pb('guided', W.glyphs.guided, W.guided, guided ? 'on' : '', `<span>${esc(W.guided)}</span>`)
      + pb('close', W.glyphs.close, W.close)
      + '</div>');
  }

  // ---------------------------------------------------------------- the cursor

  /** @param {Element} el */
  const spot = (el) => { const r = el.getBoundingClientRect(); const input = el.matches('input, textarea, select'); return { x: input ? r.left + Math.min(28, r.width / 2) : r.left + r.width / 2, y: input ? r.top + Math.min(18, r.height / 2) : r.top + r.height / 2 }; };
  /** @param {Element} el @param {number} t */
  async function moveTo(el, t) {
    const { x, y } = spot(el);
    const d = Math.hypot(x - gx, y - gy);
    const ms = Math.min(P.most, Math.max(P.least, d * 0.9)) / speed();
    ghost.style.transitionDuration = `${ms}ms`;
    ghost.style.transform = `translate(${x - 4}px, ${y - 2}px)`;
    gx = x; gy = y;
    await sleep(ms, t);
  }
  const ripple = () => { const r = document.createElement('div'); r.className = 'ripple'; r.style.left = `${gx}px`; r.style.top = `${gy}px`; document.body.appendChild(r); setTimeout(() => r.remove(), 700); };

  /** The part a beat acts on, brought into view. @param {string} target @param {number} t */
  async function find(target, t) {
    let el = ra.el(target);
    if (!el) { await sleep(120, t); el = ra.el(target); }
    if (!el) throw new Error(`nothing at ${target}`);
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    await sleep(60, t);
    return /** @type {HTMLElement} */ (ra.el(target));
  }

  /** Wait for the person's own click on the cued part. @param {HTMLElement} el @param {string} target @param {number} t */
  function yourTurn(el, target, t) {
    return new Promise((done, fail) => {
      el.classList.add('is-cue');
      const r = el.getBoundingClientRect();
      hint.textContent = W.yourTurn;
      hint.style.left = `${r.left + r.width / 2}px`;
      hint.style.top = `${r.top}px`;
      hint.hidden = false;
      ghost.style.opacity = '0';
      ra.hooks.guard = (/** @type {Element} */ x) => x.closest('[data-t]')?.getAttribute('data-t') === target;
      ra.hooks.onDispatch = (/** @type {string} */ at) => { if (at === target) finish(); };
      const watch = setInterval(() => { if (t !== tok) { finish(); fail(new Cancel()); } }, 150);
      function finish() { clearInterval(watch); ra.hooks.guard = null; ra.hooks.onDispatch = null; hint.hidden = true; ghost.style.opacity = ''; ra.el(target)?.classList.remove('is-cue'); done(undefined); }
    });
  }

  /** A key pressed, shown as its keycap. @param {string} k @param {number} t */
  async function press(k, t) {
    const c = keyCmd(ra.S, D, k);
    if (!c) throw new Error(`${k} does nothing here`);
    keycap.innerHTML = `${k.split('+').map((x) => `<kbd>${esc(x)}</kbd>`).join('<span>+</span>')}<em>${esc(c.word ?? '')}</em>`;
    keycap.hidden = false;
    await sleep(P.key / speed(), t);
    ra.dispatch(c.cmd, `key:${c.id}`);
    await sleep(P.gap / speed(), t);
    keycap.hidden = true;
  }

  /** Play one beat on the workspace. @param {number} k @param {number} t */
  async function playBeat(k, t) {
    const b = beats[k];
    busy = k; draw();
    // The repair agent's beats move its own cursor (circuit maintenance's README, Adding the dock to a design).
    ghost.classList.toggle('is-agent', b.by === 'repair');
    const t0 = performance.now();
    try {
      for (const a of b.do) {
        live(t);
        if (a.wait != null) { await sleep(a.wait / speed(), t); continue; }
        if (a.clock != null) { ra.dispatch({ wait: a.clock }, 'clock'); await sleep(P.gap / speed(), t); continue; }
        if (a.key) { await press(a.key, t); continue; }
        const target = a.click ?? a.type ?? a.hover ?? a.choose ?? a.select;
        const el = await find(target, t);
        if (a.hover) {
          await moveTo(el, t);
          el.classList.add('is-hover');
          try { await sleep(P.hover / speed(), t); } finally { el.classList.remove('is-hover'); }
        } else if (a.click) {
          if (guided) { await yourTurn(el, target, t); }
          else {
            await moveTo(el, t);
            ripple();
            el.classList.add('is-press');
            await sleep(P.click / speed(), t);
            ra.dispatch(JSON.parse(el.dataset.cmd ?? '{}'), target);
          }
          live(t);
        } else if (a.choose) {
          await moveTo(el, t);
          ripple();
          await sleep(P.click / speed(), t);
          /** @type {HTMLSelectElement} */ (el).value = String(a.value);
          ra.dispatch(selectCmd(/** @type {string} */ (el.dataset.cmdSelect), String(a.value)), target);
        } else if (a.select) {
          await moveTo(el, t);
          const f = /** @type {HTMLTextAreaElement} */ (el);
          const i = f.value.indexOf(a.text);
          f.focus({ preventScroll: true });
          if (i >= 0) f.setSelectionRange(i, i + a.text.length);
          await sleep(P.click / speed(), t);
          ra.dispatch({ selectText: a.text }, target);
          const g = /** @type {HTMLTextAreaElement | null} */ (ra.el(target));
          if (g && i >= 0) { g.focus({ preventScroll: true }); g.setSelectionRange(i, i + a.text.length); }
        } else if (a.type && a.paste) {
          await moveTo(el, t);
          ripple();
          const name = /** @type {string} */ (el.dataset.form);
          ra.type(name, a.append ? `${String(ra.S.form[name] ?? '')}${a.text}` : a.text);
          await sleep(P.click / speed(), t);
        } else if (a.type) {
          await moveTo(el, t);
          ripple();
          const name = /** @type {string} */ (el.dataset.form);
          let value = a.append ? String(ra.S.form[name] ?? '') : '';
          ra.type(name, value);
          for (const chr of a.text) {
            live(t);
            value += chr;
            ra.type(name, value);
            const f = /** @type {HTMLInputElement | null} */ (ra.el(target));
            if (f) { f.focus({ preventScroll: true }); f.setSelectionRange(value.length, value.length); }
            await sleep(1000 / (P.cps * speed()), t);
          }
          /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.();
        }
        await sleep(P.gap / speed(), t);
      }
    } finally { keycap.hidden = true; }
    const words = String(b.say).split(/\s+/).length;
    const rest = Math.max(P.hold, words * P.perWord, holds[k] || 0) - (performance.now() - t0) * speed();
    if (playing) await sleep(Math.max(P.gap, rest) / speed(), t);
    busy = -1;
  }

  // ---------------------------------------------------------------- moving through the scene

  /** Stop whatever is playing, and show the state after beat k (-1: the start). @param {number} k */
  function jump(k) {
    tok += 1; busy = -1; playing = false;
    ra.hooks.guard = null; ra.hooks.onDispatch = null; hint.hidden = true; keycap.hidden = true;
    cur = Math.max(-1, Math.min(beats.length - 1, k));
    ra.setState(replay(D, scene, cur + 1));
    draw();
  }

  async function play() {
    if (cur >= beats.length - 1) jump(-1);
    tok += 1; const t = tok;
    playing = true; draw();
    try {
      while (cur < beats.length - 1) { await playBeat(cur + 1, t); cur += 1; draw(); }
      playing = false; draw();
    } catch (e) {
      if (!(e instanceof Cancel)) { console.error(e); playing = false; busy = -1; draw(); }
    }
  }

  /** Play just the next beat, then wait. */
  async function next() {
    if (busy >= 0) { jump(busy); return; }
    if (cur >= beats.length - 1) return;
    tok += 1; const t = tok;
    playing = false;
    try { await playBeat(cur + 1, t); cur += 1; busy = -1; draw(); } catch (e) { if (!(e instanceof Cancel)) { console.error(e); busy = -1; draw(); } }
  }

  /** @param {string} id @param {number} [k] */
  function command(id, k) {
    if (id === 'play') { if (playing) jump(busy >= 0 ? busy : cur); else play(); }
    else if (id === 'next') next();
    else if (id === 'prev') jump(busy >= 0 ? busy - 1 : cur - 1);
    else if (id === 'restart') { const was = playing; jump(-1); if (was) play(); }
    else if (id === 'jump') jump(k ?? cur);
    else if (id === 'speed') { speedIx = (speedIx + 1) % P.speeds.length; ra.hooks.speed = speed(); draw(); }
    else if (id === 'captions') { captions = !captions; localStorage.setItem('ra-captions', captions ? 'on' : 'off'); draw(); }
    else if (id === 'guided') { guided = !guided; if (busy >= 0) jump(busy); else draw(); }
    else if (id === 'close') leave();
  }

  function leave() {
    tok += 1;
    ra.hooks.guard = null; ra.hooks.onDispatch = null; ra.hooks.speed = 1; ra.hooks.scene = false;
    bar.remove(); ghost.remove(); hint.remove(); keycap.remove();
    document.body.classList.remove('has-player');
    removeEventListener('keydown', keys, true);
    const u = new URL(location.href);
    for (const p of ['scene', 'at', 'play', 'guided']) u.searchParams.delete(p);
    history.replaceState(null, '', u);
    ra.render();
  }

  bar.addEventListener('click', (ev) => {
    const b = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-pl]'));
    if (b) command(/** @type {string} */ (b.dataset.pl), Number(b.dataset.k));
  });
  /** @param {KeyboardEvent} ev */
  function keys(ev) {
    const tgt = /** @type {HTMLElement} */ (ev.target);
    if (tgt.matches?.('input, textarea, select')) return;
    if (ev.key === 'Escape' && (ra.S.palette || ra.S.menu)) return;
    const map = /** @type {Record<string, string>} */ ({ ' ': 'play', ArrowRight: 'next', ArrowLeft: 'prev', r: 'restart', R: 'restart', c: 'captions', C: 'captions', Escape: 'close' });
    if (map[ev.key] && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); ev.stopPropagation(); command(map[ev.key]); }
  }
  addEventListener('keydown', keys, true);

  jump(cur);
  if (q.get('play') !== '0') setTimeout(() => { if (!playing && busy < 0) play(); }, 700);
}
