// @ts-check
/**
 * The scene player, circuit maintenance's (designs/circuit-maintenance/js/player.js), as API catalogue maintenance, the coding agent, Run
 * Analysis and the capability foundation each play theirs: plays a use case's beats on the shell itself, the way a person works it. The
 * cursor moves to each part a beat names and presses it: a place on the rail, a section, the status bar, the dock's parts, and the parts of
 * a held page, inside its frame, through that page's own commands (in:<target>), waiting while the page draws. It works as a person would:
 * it closes what covers a part before pressing behind it, and opens the place a part is on when it isn't shown yet. The agent's beats move
 * a cursor of its own. Each beat's words are its caption, held as long as the line takes to say. Step back and forward (each state is the
 * scene replayed to there, js/view.js seek), restart, change the speed, turn captions off, or take your turn: the player cues each part and
 * waits for your own click. A drag is played as a hand drags: the cursor picks up what the shell holds for it (lc.held), carries it to each
 * part the drag lets go on, pressed there (lc.drops), or along to the point where a sash lets go (lc.point). A key is pressed where the
 * cursor rests, its chord shown beside it, and the shell answers it with a press (lc.keyOf). Its words and timing are data (surface.json
 * player, look.json player). Where the shell gives lc.serves, the
 * caption has beside it what it speaks for: the scenario of the design's experience contract the beat demonstrates, shown on inspection and
 * never read out (docs/scenario-driven-architecture.md).
 *
 *   ?scene=<use case>&at=<beat, 0 the start>&play=0 (paused)&guided=1 (your turn)
 *   keys: Space play or pause, ← →, R restart, C captions, Esc leave
 */
import { fill } from '../../circuit-maintenance/js/model.js';
import { icon } from '../../circuit-maintenance/js/lens.js';
import { morph } from '../../circuit-maintenance/js/morph.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** @param {string} s */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
class Cancel extends Error {}

/** The caption's visible text is exactly the .feature clauses, including the line breaks.
 * @param {{caption: string, providers: {id:string,from:number,to:number}[]}} beat */
export function captionHtml(beat) {
  const { caption, providers } = beat;
  let html = '', i = 0;
  for (const { id, from, to } of providers) {
    html += esc(caption.slice(i, from)) + `<strong data-provider="${esc(id)}">${esc(caption.slice(from, to))}</strong>`;
    i = to;
  }
  return (html + esc(caption.slice(i))).replace(/^(Given|When|Then|And) /gm, '<b>$1</b> ');
}

/**
 * @param {any} lc the shell (js/mount.js): words, look, scene, beats, el, frameOf, reveal, cover, via, covered, begin,
 *   dispatch, setState, left, hooks
 * @param {{ at: number, play: boolean, guided: boolean }} start
 */
export function mount(lc, start) {
  const W = lc.words, P = lc.look, scene = lc.scene, beats = lc.beats;
  let cur = Math.min(beats.length, Math.max(0, start.at)) - 1; // the beat last played; -1 at the start
  let playing = false, guided = start.guided, tok = 0, busy = -1;
  let speedIx = 0;
  let captions = localStorage.getItem('cm-captions') !== 'off';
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
  // A guide beside the caption (lc.serves) opens above the player, lifted out of it: the player is a frame that clips what it holds.
  const lift = document.createElement('div');
  lift.className = 'pl-lift';
  lift.setAttribute('role', 'tooltip');
  lift.hidden = true;
  document.body.appendChild(lift);
  /** The popup of the guide under t, or of the guide focused, shown above the player; nothing when there is none. @param {EventTarget | null} t */
  const liftOf = (t) => {
    const pop = t instanceof Element ? t.closest('.pl-say .chip')?.querySelector('.pop') : null;
    lift.hidden = !pop;
    if (pop) lift.innerHTML = pop.innerHTML;
  };
  bar.addEventListener('pointerover', (e) => liftOf(e.target));
  bar.addEventListener('pointerleave', () => liftOf(document.activeElement));
  bar.addEventListener('focusin', (e) => liftOf(e.target));
  bar.addEventListener('focusout', () => { lift.hidden = true; });

  const speed = () => P.speeds[speedIx] * P.speed;
  lc.hooks.speed = speed();
  const live = (/** @type {number} */ t) => { if (t !== tok) throw new Cancel(); };
  const sleep = (/** @type {number} */ ms, /** @type {number} */ t) => new Promise((done, fail) => setTimeout(() => (t === tok ? done(undefined) : fail(new Cancel())), ms));
  const chapterOf = (/** @type {any} */ b) => scene.chapters.find((/** @type {any} */ c) => c.id === b.chapter);

  // ---------------------------------------------------------------- the bar

  function draw() {
    const b = cur >= 0 ? beats[cur] : null;
    const shown = busy >= 0 ? beats[busy] : b ?? (beats[0]?.caption ? beats[0] : null);
    const ch = shown ? chapterOf(shown) : null;
    const ended = cur === beats.length - 1 && busy < 0;
    const say = shown ? shown.say : scene.about;
    const canonical = !!shown?.caption;
    const words = canonical ? captionHtml(shown) : esc(ended && !playing ? `${say} ${W.ended}` : say);
    const step = shown ? fill(W.step, { n: Math.max(1, (busy >= 0 ? busy : cur) + 1), of: beats.length }) : W.scenes;
    const legend = canonical && captions ? `<span class="pl-providers">${esc(W.providers)}</span>` : '';
    const serves = shown && lc.serves ? lc.serves(shown) : '';
    let i = 0;
    const scrub = scene.chapters.map((/** @type {any} */ c, /** @type {number} */ ci) => {
      const ticks = c.beats.map((/** @type {any} */ x) => { const k = i++; const cls = k === (busy >= 0 ? busy : cur) ? 'now' : k <= cur ? 'done' : ''; return `<button type="button" class="pl-tick ${cls}" data-pl="jump" data-k="${k}" aria-label="${esc(fill(W.step, { n: k + 1, of: beats.length }))}: ${esc(x.caption ?? x.say)}" title="${esc(`${k + 1}. ${x.caption ?? x.say}`)}"></button>`; }).join('');
      return `<div class="pl-ch${ch === c ? ' here' : ''}" style="--n:${c.beats.length}"><div class="pl-ticks">${ticks}</div><span class="pl-ch-t">${esc(`${ci + 1}. ${c.title}`)}</span></div>`;
    }).join('');
    // Where the scene stands, on the bar itself: the beats done, and whether a beat is playing.
    bar.dataset.at = String(cur + 1);
    bar.dataset.busy = busy >= 0 ? 'yes' : '';
    const btn = (/** @type {string} */ id, /** @type {string} */ glyph, /** @type {string} */ label, cls = '', inner = '') => `<button type="button" class="pl-b ${cls}" data-pl="${id}" aria-label="${esc(label)}" title="${esc(label)}">${icon(glyph)}${inner}</button>`;
    // The bar's splitter handle (look.json panels) is set aside while the bar is drawn in place, so morph never makes it a part of the bar.
    const grip = bar.querySelector(':scope > .split-handle');
    grip?.remove();
    morph(bar, `<div class="pl-scrub">${scrub}</div>`
      + `<div class="pl-say"><div class="pl-badge"><b>${esc(ch ? ch.title : scene.title)}</b><small>${esc(step)}</small>${legend}</div>`
      + `<p class="${captions ? '' : 'is-off'}${ended ? ' pl-end' : ''}${canonical ? ' pl-gherkin' : ''}" aria-live="polite"${canonical ? ` data-scenario="${esc(shown.serves.scenario)}"` : ''}>${words}</p>${serves}</div>`
      + `<div class="pl-bar"><span class="pl-title">${icon(GL.walkthrough)} ${esc(scene.title)}</span>`
      + btn('restart', GL.restart, W.restart) + btn('prev', GL.prev, W.prev)
      + btn('play', playing ? GL.pause : GL.play, playing ? W.pause : W.play, 'big')
      + btn('next', GL.next, W.next)
      + btn('speed', GL.speed, W.speed, '', `<span>${P.speeds[speedIx]}×</span>`)
      + btn('captions', GL.captions, W.captions, captions ? 'on' : '')
      + btn('guided', GL.guided, W.guided, guided ? 'on' : '', `<span>${esc(W.guided)}</span>`)
      + btn('close', GL.close, W.close)
      + '</div>');
    if (grip) bar.append(grip);
    if (!lift.hidden) liftOf(bar.querySelector('.pl-say .chip:is(:hover, :focus)'));
  }

  // ---------------------------------------------------------------- the cursor

  /** @param {Element} el */
  // A part of a held page is where its frame stands plus where it stands in the frame.
  const spot = (el) => { const r = el.getBoundingClientRect(); const f = el.ownerDocument !== document ? lc.frameOf()?.getBoundingClientRect() : null; return { x: r.left + r.width / 2 + (f?.left ?? 0), y: r.top + r.height / 2 + (f?.top ?? 0) }; };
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
  /** The cursor carried to a point of the page. @param {{ x: number, y: number }} p @param {number} t */
  async function moveToPoint(p, t) {
    const d = Math.hypot(p.x - gx, p.y - gy), ms = Math.min(P.most, Math.max(P.least, d * 0.9)) / speed();
    ghost.style.transitionDuration = `${ms}ms`;
    ghost.style.transform = `translate(${p.x - 4}px, ${p.y - 2}px)`;
    gx = p.x; gy = p.y;
    await sleep(ms, t);
  }
  const keycap = document.createElement('kbd');
  keycap.className = 'pl-keycap';
  keycap.hidden = true;
  document.body.appendChild(keycap);
  const ripple = () => { const r = document.createElement('div'); r.className = 'ripple'; r.style.left = `${gx}px`; r.style.top = `${gy}px`; document.body.appendChild(r); setTimeout(() => r.remove(), 700); };

  /** The part a beat acts on, brought into view. @param {string} target @param {number} t */
  async function find(target, t) {
    // A held page may still be drawing: wait for the part, as long as the look allows.
    let el = lc.el(target);
    for (let waited = 0; !el && waited < P.frameLoad; waited += 150) { await sleep(150, t); el = lc.el(target); }
    if (!el) throw new Error(`nothing at ${target}`);
    await lc.reveal(el);
    live(t);
    return /** @type {HTMLElement} */ (lc.el(target));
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
      lc.hooks.guard = (/** @type {string} */ at) => at === target;
      lc.hooks.onDispatch = (/** @type {string} */ at) => { if (at === target) finish(); };
      const watch = setInterval(() => { if (t !== tok) { finish(); fail(new Cancel()); } }, 150);
      function finish() { clearInterval(watch); lc.hooks.guard = null; lc.hooks.onDispatch = null; hint.hidden = true; ghost.style.opacity = ''; lc.el(target)?.classList.remove('is-cue'); done(undefined); }
    });
  }

  /** Press a part: the cursor goes to it and presses it, or in your turn the part is cued for your click. @param {string} target @param {number} t */
  async function press(target, t) {
    const el = await find(target, t);
    if (guided) await yourTurn(el, target, t);
    else {
      await moveTo(el, t);
      ripple();
      el.classList.add('is-press');
      await sleep(P.click / speed(), t);
      await lc.dispatch(target);
    }
    live(t);
    await sleep(P.gap / speed(), t);
  }

  /**
   * Bring a part into sight as a person would: close what covers the view, press the part it opens from when it is not shown yet,
   * and change the view when it is on the other one. @param {string} target @param {number} t
   */
  async function reach(target, t) {
    const cover = lc.cover(target);
    if (cover) await press(cover, t);
    if (lc.el(target)) return;
    const via = lc.via(target);
    if (via) {
      await reach(via, t);
      await press(via, t);
      if (lc.el(target)) return;
    }
  }

  /**
   * A drag, as a hand makes it: picked up where the shell holds it, carried to each part it lets go on and pressed there, or along to the
   * point a sash lets go at. In your turn the held part is cued, and the drag is yours: its last press ends it (a sash at the share your
   * hand chooses). @param {any} a @param {number} t
   */
  async function drag(a, t) {
    const from = /** @type {HTMLElement | null} */ (lc.held?.(a.drag) ?? null), presses = /** @type {string[]} */ (lc.drops(a)), last = /** @type {string} */ (presses.at(-1));
    if (!from) throw new Error(`nothing to pick up at ${a.drag}`);
    await lc.reveal(from);
    if (guided) {
      const lets = presses.length === 1 ? last.slice(0, last.lastIndexOf(':') + 1) : null;
      await new Promise((done, fail) => {
        from.classList.add('is-cue');
        const r = from.getBoundingClientRect();
        hint.textContent = W.yourTurn; hint.style.left = `${r.left + r.width / 2}px`; hint.style.top = `${r.top}px`; hint.hidden = false; ghost.style.opacity = '0';
        lc.hooks.guard = (/** @type {string} */ at) => presses.includes(at) || (!!lets && at.startsWith(lets));
        lc.hooks.onDispatch = (/** @type {string} */ at) => { if (at === last || (lets && at.startsWith(lets))) finish(); };
        const watch = setInterval(() => { if (t !== tok) { finish(); fail(new Cancel()); } }, 150);
        function finish() { clearInterval(watch); lc.hooks.guard = null; lc.hooks.onDispatch = null; hint.hidden = true; ghost.style.opacity = ''; from.classList.remove('is-cue'); done(undefined); }
      });
      live(t);
      await sleep(P.gap / speed(), t);
      return;
    }
    await moveTo(from, t);
    ripple();
    ghost.classList.add('is-holding');
    try {
      if (presses.length === 1) { await moveToPoint(lc.point(a), t); await lc.dispatch(last); }
      else {
        await lc.dispatch(presses[0]);
        for (const p of presses.slice(1)) { live(t); const el = await find(p, t); await moveTo(el, t); el.classList.add('is-hover'); await sleep(P.click / speed(), t); await lc.dispatch(p); }
      }
    } finally { ghost.classList.remove('is-holding'); }
    live(t);
    await sleep(P.gap / speed(), t);
  }
  /** A key pressed where the cursor rests (on the part it names, when it names one), its chord shown beside the cursor. @param {any} a @param {number} t */
  async function key(a, t) {
    if (a.on) { await reach(a.on, t); await moveTo(await find(a.on, t), t); }
    const target = lc.keyOf(a.key);
    if (!target) throw new Error(`the key ${a.key} presses nothing here`);
    keycap.textContent = String(a.key).replaceAll('+', ' ');
    keycap.style.left = `${gx + 18}px`; keycap.style.top = `${gy + 14}px`; keycap.hidden = false;
    try {
      if (guided) {
        await new Promise((done, fail) => {
          lc.hooks.guard = (/** @type {string} */ at) => at === target;
          lc.hooks.onDispatch = (/** @type {string} */ at) => { if (at === target) finish(); };
          const watch = setInterval(() => { if (t !== tok) { finish(); fail(new Cancel()); } }, 150);
          function finish() { clearInterval(watch); lc.hooks.guard = null; lc.hooks.onDispatch = null; done(undefined); }
        });
      } else { await sleep(P.click / speed(), t); await lc.dispatch(target); }
    } finally { keycap.hidden = true; }
    live(t);
    await sleep(P.gap / speed(), t);
  }

  /** Play one beat on the shell. @param {number} k @param {number} t */
  async function playBeat(k, t) {
    const b = beats[k];
    busy = k; draw();
    const t0 = performance.now();
    lc.begin(k);
    await sleep(P.gap / speed(), t);
    // The agent's beat moves a cursor of its own, so a viewer can tell whose hand it is.
    ghost.classList.toggle('is-agent', b.by === 'agent');
    for (const a of b.do) {
      live(t);
      if (a.type) {
        // A field is typed into as a person types: the cursor goes to it and the words land a few letters at a time.
        await reach(a.type, t);
        const el = /** @type {HTMLInputElement} */ (await find(a.type, t));
        await moveTo(el, t);
        ripple();
        // Typed after an anchor the field holds (after), or onto its end (append), the caret put there first; else the field takes the text.
        const was = el.value, cut = a.after != null ? was.indexOf(a.after) + String(a.after).length : a.append ? was.length : 0;
        const head = a.after != null || a.append ? was.slice(0, cut) : '', tail = a.after != null ? was.slice(cut) : '';
        const n = Math.max(1, Math.ceil(a.text.length / 4));
        for (let i = 1; i <= n; i++) { const typed = a.text.slice(0, Math.ceil((a.text.length * i) / n)); el.value = head + typed + tail; try { el.setSelectionRange(head.length + typed.length, head.length + typed.length); } catch { /* a field with no caret to place (a number) */ } el.dispatchEvent(new Event('input', { bubbles: true })); await sleep(P.click / 4 / speed(), t); }
        // The page takes what the field holds once it is typed: the text, or what it was with the text put in.
        await lc.type(a.type, head + a.text + tail);
        await sleep(P.gap / speed(), t);
        continue;
      }
      // A hover goes to the part and rests there while its popup speaks; the agent's turn is a pause with nothing pressed.
      if (a.turn) { await sleep(P.hold / speed(), t); continue; }
      if (a.wait) { await sleep(a.wait / speed(), t); continue; }
      if (a.hover) { await reach(a.hover, t); const el = await find(a.hover, t); await moveTo(el, t); el.classList.add('is-hover'); await sleep(P.hover / speed(), t); el.classList.remove('is-hover'); continue; }
      if (a.drag) { await drag(a, t); continue; }
      if (a.key) { await key(a, t); continue; }
      if (!a.click) continue;
      await reach(a.click, t);
      await press(a.click, t);
    }
    const words = String(b.say).split(/\s+/).length;
    const rest = Math.max(P.hold, words * P.perWord) - (performance.now() - t0) * speed();
    if (playing) await sleep(Math.max(P.gap, rest) / speed(), t);
    busy = -1;
  }

  // ---------------------------------------------------------------- moving through the scene

  /** Stop whatever is playing, and show the state after beat k (-1: the start). @param {number} k */
  function jump(k) {
    tok += 1; busy = -1; playing = false;
    lc.hooks.guard = null; lc.hooks.onDispatch = null; hint.hidden = true;
    cur = Math.max(-1, Math.min(beats.length - 1, k));
    lc.setState(cur + 1);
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
    else if (id === 'speed') { speedIx = (speedIx + 1) % P.speeds.length; lc.hooks.speed = speed(); draw(); }
    else if (id === 'captions') { captions = !captions; localStorage.setItem('cm-captions', captions ? 'on' : 'off'); draw(); }
    else if (id === 'guided') { guided = !guided; if (busy >= 0) jump(busy); else draw(); }
    else if (id === 'close') leave();
  }

  function leave() {
    tok += 1;
    lc.hooks.guard = null; lc.hooks.onDispatch = null; lc.hooks.speed = 1;
    bar.remove(); ghost.remove(); hint.remove(); keycap.remove();
    document.body.classList.remove('has-player');
    lc.left();
  }

  bar.addEventListener('click', (ev) => {
    const b = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-pl]'));
    if (b) command(/** @type {string} */ (b.dataset.pl), Number(b.dataset.k));
  });
  /** The player's keys, handed on by the view while it is shown. @param {KeyboardEvent} ev @returns {boolean} whether the key was the player's */
  function key(ev) {
    const map = /** @type {Record<string, string>} */ ({ ' ': 'play', ArrowRight: 'next', ArrowLeft: 'prev', r: 'restart', R: 'restart', c: 'captions', C: 'captions' });
    if (!map[ev.key] || ev.ctrlKey || ev.metaKey || ev.altKey) return false;
    ev.preventDefault();
    command(map[ev.key]);
    return true;
  }

  jump(cur);
  if (start.play) setTimeout(() => { if (!playing && busy < 0) play(); }, 700);
  return {
    key,
    leave,
    /** Where the scene stands: the beats done, and the guided flag the address keeps. */
    get at() { return busy >= 0 ? busy : cur + 1; },
    get guided() { return guided; },
    /** The person moved the scene on from the view itself (Resume in the decision): stand after beat k. @param {number} k */
    jump,
  };
}
