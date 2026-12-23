// @ts-check
/**
 * The scene player: plays a scene's beats on the workbench itself. A cursor moves to each part, presses it (the part's own command, the one a
 * person's click sends), types into fields a character at a time, hovers to open what a part says; each beat's words are its caption. Step back
 * and forward (each state is the scene replayed to there, js/scene.js replay), restart, change the speed, turn captions off, or take your turn:
 * the player cues each part and waits for your own click. Its words and timing are data (surface.json player, look.json player).
 *
 *   ?scene=<id>&at=<beat, 0 the start>&play=0 (paused)&guided=1 (your turn)    keys: Space play or pause, ← →, R restart, C captions, Esc leave
 */
import { beatsOf, replay } from './scene.js';
import { fill } from './model.js';
import { icon } from './lens.js';
import { morph } from './morph.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** @param {string} s */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
class Cancel extends Error {}

/** @param {any} cm the workbench (js/prototype.js) @param {URLSearchParams} q */
export function mount(cm, q) {
  const D = cm.D, W = D.surface.player, P = D.look.player;
  const scene = D.scenes[q.get('scene') ?? ''];
  if (!scene) return;
  const beats = beatsOf(scene);
  let cur = Math.min(beats.length, Math.max(0, Number(q.get('at') ?? 0))) - 1; // the beat last played; -1 at the start
  let playing = false, guided = q.get('guided') === '1', tok = 0, busy = -1;
  let speedIx = 0;
  let captions = localStorage.getItem('cm-captions') !== 'off';
  // A narrated recording (scripts/record.mjs --voice) holds each step at least as long as its spoken line: milliseconds, one for each step.
  const holds = (q.get('hold') ?? '').split(',').map(Number);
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

  const speed = () => P.speeds[speedIx] * P.speed;
  cm.hooks.speed = speed();
  const live = (/** @type {number} */ t) => { if (t !== tok) throw new Cancel(); };
  const sleep = (/** @type {number} */ ms, /** @type {number} */ t) => new Promise((done, fail) => setTimeout(() => (t === tok ? done(undefined) : fail(new Cancel())), ms));

  // ---------------------------------------------------------------- the bar

  function draw() {
    const b = cur >= 0 ? beats[cur] : null;
    const shown = busy >= 0 ? beats[busy] : b;
    const ch = shown ? scene.chapters[shown.chapter] : null;
    const ended = cur === beats.length - 1 && busy < 0;
    const say = shown ? shown.say : scene.about;
    let i = 0;
    const scrub = scene.chapters.map((/** @type {any} */ c, /** @type {number} */ ci) => {
      const ticks = c.beats.map((/** @type {any} */ x) => { const k = i++; const cls = k === (busy >= 0 ? busy : cur) ? 'now' : k <= cur ? 'done' : ''; return `<button type="button" class="pl-tick ${cls}" data-pl="jump" data-k="${k}" aria-label="${esc(fill(W.step, { n: k + 1, of: beats.length }))}: ${esc(x.say)}" title="${esc(`${k + 1}. ${x.say}`)}"></button>`; }).join('');
      return `<div class="pl-ch${ch === c ? ' here' : ''}" style="--n:${c.beats.length}"><div class="pl-ticks">${ticks}</div><span class="pl-ch-t">${esc(`${ci + 1}. ${c.title}`)}</span></div>`;
    }).join('');
    const btn = (/** @type {string} */ id, /** @type {string} */ glyph, /** @type {string} */ label, cls = '', inner = '') => `<button type="button" class="pl-b ${cls}" data-pl="${id}" aria-label="${esc(label)}" title="${esc(label)}">${icon(glyph)}${inner}</button>`;
    morph(bar, `<div class="pl-scrub">${scrub}</div>`
      + `<div class="pl-say"><div class="pl-badge"><b>${esc(ch ? ch.title : scene.title)}</b><small>${esc(shown ? fill(W.step, { n: (busy >= 0 ? busy : cur) + 1, of: beats.length }) : W.scenes)}</small></div><p class="${captions ? '' : 'is-off'}${ended ? ' pl-end' : ''}" aria-live="polite">${esc(ended && !playing ? `${say} ${W.ended}` : say)}</p></div>`
      + `<div class="pl-bar"><span class="pl-title">${icon(GL.walkthrough)} ${esc(scene.title)}</span>`
      + btn('restart', GL.restart, W.restart) + btn('prev', GL.prev, W.prev)
      + btn('play', playing ? GL.pause : GL.play, playing ? W.pause : W.play, 'big')
      + btn('next', GL.next, W.next)
      + btn('speed', GL.speed, W.speed, '', `<span>${P.speeds[speedIx]}×</span>`)
      + btn('captions', GL.captions, W.captions, captions ? 'on' : '')
      + btn('guided', GL.guided, W.guided, guided ? 'on' : '', `<span>${esc(W.guided)}</span>`)
      + btn('close', GL.close, W.close)
      + '</div>');
  }

  // ---------------------------------------------------------------- the cursor

  /** @param {Element} el */
  const spot = (el) => { const r = el.getBoundingClientRect(); const input = el.matches('input, textarea'); return { x: input ? r.left + Math.min(28, r.width / 2) : r.left + r.width / 2, y: input ? r.top + Math.min(18, r.height / 2) : r.top + r.height / 2 }; };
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
    let el = cm.el(target);
    if (!el) { await sleep(120, t); el = cm.el(target); }
    if (!el) throw new Error(`nothing at ${target}`);
    await cm.reveal(target);
    live(t);
    return /** @type {HTMLElement} */ (cm.el(target));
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
      cm.hooks.guard = (/** @type {Element} */ x) => x.closest('[data-t]')?.getAttribute('data-t') === target;
      cm.hooks.onDispatch = (/** @type {string} */ at) => { if (at === target) finish(); };
      const watch = setInterval(() => { if (t !== tok) { finish(); fail(new Cancel()); } }, 150);
      function finish() { clearInterval(watch); cm.hooks.guard = null; cm.hooks.onDispatch = null; hint.hidden = true; ghost.style.opacity = ''; cm.el(target)?.classList.remove('is-cue'); done(undefined); }
    });
  }

  /** Play one beat on the workbench. @param {number} k @param {number} t */
  async function playBeat(k, t) {
    const b = beats[k];
    busy = k; draw();
    // The repair agent works the screens with a cursor of its own.
    ghost.classList.toggle('is-agent', b.by === 'repair');
    const t0 = performance.now();
    for (const a of b.do) {
      live(t);
      if (a.wait) { await sleep(a.wait / speed(), t); continue; }
      if (a.turn) { await cm.dispatch({ agent: { turn: true } }, 'agent:turn'); continue; }
      const target = a.click ?? a.type ?? a.hover ?? a.on;
      const el = await find(target, t);
      if (a.hover) {
        await moveTo(el, t);
        el.classList.add('is-hover');
        if (el.closest('.canvas')) cm.pop(target);
        try { await sleep(P.hover / speed(), t); } finally { el.classList.remove('is-hover'); cm.unpop(); }
      } else if (a.click) {
        if (guided) { await yourTurn(el, target, t); }
        else {
          await moveTo(el, t);
          ripple();
          el.classList.add('is-press');
          await sleep(P.click / speed(), t);
          await cm.dispatch(JSON.parse(el.dataset.cmd ?? '{}'), target);
        }
        live(t);
      } else if (a.key) {
        // A key pressed where the focus is: the cursor goes to it, the key shows as it is pressed, and the screen does what that key does there.
        await moveTo(el, t);
        /** @type {HTMLElement} */ (el).focus({ preventScroll: true });
        const cap = document.createElement('kbd');
        cap.className = 'pl-key'; cap.textContent = a.key.replace(/\+/g, ' + ').replace('Arrow', '');
        const r = el.getBoundingClientRect(); cap.style.left = `${r.left}px`; cap.style.top = `${Math.max(4, r.top - 30)}px`;
        document.body.append(cap);
        try { await sleep(P.click / speed(), t); const press = cm.keyOf?.(a.key, target); if (press) await cm.dispatch({}, press); } finally { cap.remove(); }
        live(t);
      } else if (a.type) {
        await moveTo(el, t);
        ripple();
        const name = /** @type {string} */ (el.dataset.form);
        // Typed at the end of the field, after what it holds (append), or in after a piece of it (after), the rest kept after the caret.
        const was = a.append || a.after != null ? String(cm.S.form[name] ?? '') : '';
        const cut = a.after != null ? was.indexOf(a.after) + a.after.length : was.length, head = was.slice(0, cut), tail = was.slice(cut);
        let typed = '';
        cm.type(name, was);
        // A paste lands at once.
        for (const chr of a.paste ? [a.text] : a.text) {
          live(t);
          typed += chr;
          cm.type(name, head + typed + tail);
          const f = cm.el(target);
          if (f) { f.focus({ preventScroll: true }); /** @type {HTMLInputElement} */ (f).setSelectionRange(head.length + typed.length, head.length + typed.length); }
          await sleep(1000 / (P.cps * speed()), t);
        }
      }
      await sleep(P.gap / speed(), t);
    }
    const words = String(b.say).split(/\s+/).length;
    const rest = Math.max(P.hold, words * P.perWord, holds[k] || 0) - (performance.now() - t0) * speed();
    if (playing) await sleep(Math.max(P.gap, rest) / speed(), t);
    busy = -1;
  }

  // ---------------------------------------------------------------- moving through the scene

  /** Stop whatever is playing, and show the state after beat k (-1: the start). @param {number} k */
  function jump(k) {
    tok += 1; busy = -1; playing = false;
    cm.hooks.guard = null; cm.hooks.onDispatch = null; hint.hidden = true;
    cur = Math.max(-1, Math.min(beats.length - 1, k));
    cm.follow();
    cm.setState(replay(D, scene, cur + 1));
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
    else if (id === 'speed') { speedIx = (speedIx + 1) % P.speeds.length; cm.hooks.speed = speed(); draw(); }
    else if (id === 'captions') { captions = !captions; localStorage.setItem('cm-captions', captions ? 'on' : 'off'); draw(); }
    else if (id === 'guided') { guided = !guided; if (busy >= 0) jump(busy); else draw(); }
    else if (id === 'close') leave();
  }

  function leave() {
    tok += 1;
    cm.hooks.guard = null; cm.hooks.onDispatch = null; cm.hooks.speed = 1;
    bar.remove(); ghost.remove(); hint.remove();
    document.body.classList.remove('has-player');
    removeEventListener('keydown', keys, true);
    const u = new URL(location.href);
    for (const p of ['scene', 'at', 'play', 'guided']) u.searchParams.delete(p);
    history.replaceState(null, '', u);
    cm.render({ glide: false });
  }

  bar.addEventListener('click', (ev) => {
    const b = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-pl]'));
    if (b) command(/** @type {string} */ (b.dataset.pl), Number(b.dataset.k));
  });
  /** @param {KeyboardEvent} ev */
  function keys(ev) {
    const tgt = /** @type {HTMLElement} */ (ev.target);
    if (tgt.matches?.('input, textarea')) return;
    const map = /** @type {Record<string, string>} */ ({ ' ': 'play', ArrowRight: 'next', ArrowLeft: 'prev', r: 'restart', R: 'restart', c: 'captions', C: 'captions' });
    if (map[ev.key] && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); ev.stopPropagation(); command(map[ev.key]); }
  }
  addEventListener('keydown', keys, true);

  jump(cur);
  cm.render({ glide: false });
  if (q.get('play') !== '0') setTimeout(() => { if (!playing && busy < 0) play(); }, 700);
}
