// @ts-check
/**
 * The scene player: plays a scene's beats on the conversation itself, as circuit maintenance's and run analysis's players do. A cursor moves
 * to each part and presses it (the part's own command, the one a person's click sends), types into the composer a character at a time,
 * presses keys (shown as keycaps, sent as data/keys.json binds them), and lets simulated time pass where a beat says so, at the pace the look
 * gives, with the clock it moves shown; the connection drops and comes back where a beat says. Each beat's words are its caption. Step back
 * and forward (each state is the scene replayed to there, js/scene.js replay), restart, change the speed, turn captions off, play with every
 * detail left closed, or take your turn: the player cues each part and waits for your own click. Its words and timing are data (surface.json
 * player, look.json player). While a scene plays, nothing moves the clock but the scene, so every state is the scene's own.
 *
 *   ?scene=<id>&at=<beat, 0 the start>&play=0 (paused)&guided=1 (your turn)&closed=1 (details closed)
 *   keys: Space play or pause, ← →, R restart, C captions, D details closed, Esc leave
 */
import { beatsOf, replay, leftOut, stripAt } from './scene.js';
import { step, keyCmd } from './app.js';
import { esc, icon, fill } from './inspect.js';
import { morph } from '../../circuit-maintenance/js/morph.js';
import { resizable } from '../../circuit-maintenance/js/splitter.js';

class Cancel extends Error {}

/** @param {any} ca the conversation (js/prototype.js) @param {URLSearchParams} q */
export function mount(ca, q) {
  const D = ca.D, W = D.surface.player, G = W.glyphs, P = D.look.player;
  const scene = D.scenes[q.get('scene') ?? ''];
  if (!scene) return;
  const beats = beatsOf(scene);
  let cur = Math.min(beats.length, Math.max(0, Number(q.get('at') ?? 0))) - 1; // the beat last played; -1 at the start
  let playing = false, guided = q.get('guided') === '1', tok = 0, busy = -1;
  let speedIx = 0;
  let captions = localStorage.getItem('ca-captions') !== 'off';
  let closed = q.get('closed') === '1';
  ca.hooks.scene = true;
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
  const clock = document.createElement('div');
  clock.className = 'pl-clock';
  clock.hidden = true;
  document.body.appendChild(clock);
  // What the beat did to the expressions, under its work while it plays (js/scene.js stripAt).
  const strip = document.createElement('aside');
  strip.className = 'pl-strip';
  strip.hidden = true;
  document.body.appendChild(strip);
  let stripK = NaN;

  const speed = () => P.speeds[speedIx] * P.speed;
  ca.hooks.speed = speed();
  const live = (/** @type {number} */ t) => { if (t !== tok) throw new Cancel(); };
  const sleep = (/** @type {number} */ ms, /** @type {number} */ t) => new Promise((done, fail) => setTimeout(() => (t === tok ? done(undefined) : fail(new Cancel())), ms));

  // ---------------------------------------------------------------- the bar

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
      const ticks = c.beats.map((/** @type {any} */ x) => { const k = i++; const cls = k === (busy >= 0 ? busy : cur) ? 'now' : k <= cur ? 'done' : ''; return `<button type="button" class="pl-tick ${cls}" data-pl="jump" data-k="${k}" aria-label="${esc(fill(W.step, { n: k + 1, of: beats.length }))}: ${esc(x.say)}" title="${esc(`${k + 1}. ${x.say}`)}"></button>`; }).join('');
      return `<div class="pl-ch${ch === c ? ' here' : ''}" style="--n:${c.beats.length}"><div class="pl-ticks">${ticks}</div><span class="pl-ch-t">${esc(`${ci + 1}. ${c.title}`)}</span></div>`;
    }).join('');
    const pb = (/** @type {string} */ id, /** @type {string} */ glyph, /** @type {string} */ label, cls = '', inner = '') => `<button type="button" class="pl-b ${cls}" data-pl="${id}" aria-label="${esc(label)}" title="${esc(label)}">${icon(glyph, 'wb-i-sm')}${inner}</button>`;
    morph(bar, `<div class="pl-scrub">${scrub}</div>`
      + `<div class="pl-say"><div class="pl-badge"><b>${esc(ch ? ch.title : scene.title)}</b><small>${esc(shown ? fill(W.step, { n: (busy >= 0 ? busy : cur) + 1, of: beats.length }) : W.scenes)}</small></div><p class="${captions ? '' : 'is-off'}${ended ? ' pl-end' : ''}" aria-live="polite">${esc(ended && !playing ? `${say} ${W.ended}` : say)}</p></div>`
      + `<div class="pl-bar"><span class="pl-title">${icon(G.scene, 'wb-i-sm')} ${esc(scene.title)}</span>`
      + pb('restart', G.restart, W.restart) + pb('prev', G.prev, W.prev)
      + pb('play', playing ? G.pause : G.play, playing ? W.pause : W.play, 'big')
      + pb('next', G.next, W.next)
      + pb('speed', G.speed, W.speed, '', `<span>${P.speeds[speedIx]}×</span>`)
      + pb('captions', G.captions, W.captions, captions ? 'on' : '', `<span>${esc(captions ? W.captionsOn : W.captionsOff)}</span>`)
      + pb('closed', G.closed, W.closedTitle, closed ? 'on' : '', `<span>${esc(W.closed)}</span>`)
      + pb('guided', G.guided, W.guided, guided ? 'on' : '', `<span>${esc(W.guided)}</span>`)
      + pb('close', G.close, W.close)
      + '</div>');
    // The bar and the expressions beside it are resized like every panel (look.json panels), again after each redraw.
    resizable(document.body, D.look.panels.player, { key: 'ca-panels', words: D.surface.split });
  }

  // ---------------------------------------------------------------- the cursor

  /** @param {Element} el */
  const spot = (el) => { const r = el.getBoundingClientRect(); const input = el.matches('input, textarea'); return { x: input ? r.left + Math.min(28, r.width / 2) : r.left + Math.min(r.width / 2, 60), y: input ? r.top + Math.min(18, r.height / 2) : r.top + r.height / 2 }; };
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
    let el = ca.el(target);
    if (!el) { await sleep(150, t); el = ca.el(target); }
    if (!el) throw new Error(`nothing at ${target}`);
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    await sleep(60, t);
    return /** @type {HTMLElement} */ (ca.el(target));
  }

  /** Wait for the person's own click on the cued part. @param {HTMLElement} el @param {string} target @param {number} t */
  function yourTurn(el, target, t) {
    return new Promise((done, fail) => {
      el.classList.add('is-cue');
      const r = el.getBoundingClientRect();
      hint.textContent = W.yourTurn;
      hint.style.left = `${r.left + Math.min(r.width / 2, 60)}px`;
      hint.style.top = `${r.top}px`;
      hint.hidden = false;
      ghost.style.opacity = '0';
      ca.hooks.guard = (/** @type {Element} */ x) => x.closest('[data-t]')?.getAttribute('data-t') === target;
      ca.hooks.onDispatch = (/** @type {string} */ at) => { if (at === target) finish(); };
      const watch = setInterval(() => { if (t !== tok) { finish(); fail(new Cancel()); } }, 150);
      function finish() { clearInterval(watch); ca.hooks.guard = null; ca.hooks.onDispatch = null; hint.hidden = true; ghost.style.opacity = ''; ca.el(target)?.classList.remove('is-cue'); done(undefined); }
    });
  }

  /** A key pressed, shown as its keycap. @param {string} k @param {number} t */
  async function press(k, t) {
    const c = keyCmd(ca.S, D, k);
    if (!c) throw new Error(`${k} does nothing here`);
    keycap.innerHTML = `${k.split('+').map((x) => `<kbd>${esc(x)}</kbd>`).join('<span>+</span>')}<em>${esc(c.word)}</em>`;
    keycap.hidden = false;
    await sleep(P.key / speed(), t);
    ca.dispatch(c.cmd, `key:${c.id}`);
    await sleep(P.gap / speed(), t);
    keycap.hidden = true;
  }

  /** Simulated time passing at the look's pace, shown as it moves; it ends exactly where one step of that time ends. @param {number} sec @param {number} t */
  async function pass(sec, t) {
    const S0 = ca.S, ms = (sec / P.clock) * 1000 / speed(), n = Math.max(1, Math.round(ms / P.frame));
    clock.hidden = false;
    try {
      for (let i = 1; i <= n; i += 1) {
        await sleep(ms / n, t);
        clock.innerHTML = `${icon(G.clock, 'wb-i-xs')}<span>${esc(fill(W.clock, { s: (sec * i / n).toFixed(1) }))}</span>`;
        if (i < n) ca.dispatch({ wait: sec / n }, 'clock');
      }
      ca.setState(step(S0, { wait: sec }, D));
    } finally { clock.hidden = true; }
  }

  /** Play one beat on the conversation. @param {number} k @param {number} t */
  async function playBeat(k, t) {
    const b = beats[k];
    // A beat the agent plays (`"by": "repair"`) moves the agent's own cursor; the person's beats leave it off.
    ghost.classList.toggle('is-agent', b.by === 'repair');
    busy = k; draw();
    const t0 = performance.now();
    try {
      for (const a of b.do) {
        live(t);
        if (closed && leftOut(a, b)) continue;
        if (a.wait != null) { await sleep(a.wait / speed(), t); continue; }
        if (a.clock != null) { await pass(a.clock, t); continue; }
        if (a.net) { ca.dispatch({ net: a.net }, 'net'); await sleep(P.gap / speed(), t); continue; }
        if (a.key) { await press(a.key, t); continue; }
        const target = a.click ?? a.type ?? a.hover;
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
            el.classList.remove('is-press');
            ca.dispatch(JSON.parse(el.dataset.cmd ?? '{}'), target);
          }
          live(t);
        } else if (a.type) {
          await moveTo(el, t);
          ripple();
          const name = /** @type {string} */ (el.dataset.form);
          let value = a.append ? String(ca.S.threads.find((/** @type {any} */ x) => x.id === ca.S.at).draft) : '';
          ca.type(name, value);
          for (const chr of a.text) {
            live(t);
            value += chr;
            ca.type(name, value);
            const f = /** @type {HTMLTextAreaElement | null} */ (ca.el(target));
            if (f) { f.focus({ preventScroll: true }); f.setSelectionRange(value.length, value.length); }
            await sleep(1000 / (P.cps * speed()), t);
          }
        }
        await sleep(P.gap / speed(), t);
      }
    } finally { keycap.hidden = true; }
    const words = String(b.say).split(/\s+/).length;
    const rest = Math.max(P.hold, words * P.perWord) - (performance.now() - t0) * speed();
    if (playing) await sleep(Math.max(P.gap, rest) / speed(), t);
    busy = -1;
  }

  // ---------------------------------------------------------------- moving through the scene

  /** Stop whatever is playing, and show the state after beat k (-1: the start). @param {number} k */
  function jump(k) {
    tok += 1; busy = -1; playing = false;
    ca.hooks.guard = null; ca.hooks.onDispatch = null; hint.hidden = true; keycap.hidden = true; clock.hidden = true;
    cur = Math.max(-1, Math.min(beats.length - 1, k));
    ca.setState(replay(D, scene, cur + 1, { closed }));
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
    else if (id === 'speed') { speedIx = (speedIx + 1) % P.speeds.length; ca.hooks.speed = speed(); draw(); }
    else if (id === 'captions') { captions = !captions; localStorage.setItem('ca-captions', captions ? 'on' : 'off'); draw(); }
    else if (id === 'closed') { closed = !closed; jump(busy >= 0 ? busy - 1 : cur); }
    else if (id === 'guided') { guided = !guided; if (busy >= 0) jump(busy); else draw(); }
    else if (id === 'close') leave();
  }

  function leave() {
    tok += 1;
    ca.hooks.guard = null; ca.hooks.onDispatch = null; ca.hooks.speed = 1; ca.hooks.scene = false;
    bar.remove(); ghost.remove(); hint.remove(); keycap.remove(); clock.remove();
    document.body.classList.remove('has-player');
    removeEventListener('keydown', keys, true);
    const u = new URL(location.href);
    for (const p of ['scene', 'at', 'play', 'guided', 'closed']) u.searchParams.delete(p);
    history.replaceState(null, '', u);
    ca.render();
  }

  bar.addEventListener('click', (ev) => {
    const b = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-pl]'));
    if (b) command(/** @type {string} */ (b.dataset.pl), Number(b.dataset.k));
  });
  /** @param {KeyboardEvent} ev */
  function keys(ev) {
    const tgt = /** @type {HTMLElement} */ (ev.target);
    if (tgt.matches?.('input, textarea, select, .split-handle')) return; // a panel's handle keeps its own keys
    if (ev.key === 'Escape' && (ca.S.menu || ca.S.away)) return;
    const map = /** @type {Record<string, string>} */ ({ ' ': 'play', ArrowRight: 'next', ArrowLeft: 'prev', r: 'restart', R: 'restart', c: 'captions', C: 'captions', d: 'closed', D: 'closed', Escape: 'close' });
    if (map[ev.key] && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); ev.stopPropagation(); command(map[ev.key]); }
  }
  addEventListener('keydown', keys, true);

  jump(cur);
  if (q.get('play') !== '0') setTimeout(() => { if (!playing && busy < 0) play(); }, 700);
}
