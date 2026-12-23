// @ts-check
/**
 * Deterministic scenario resolution in the browser: it reads bundle.json and the app's icon sprite, draws each state with js/view.js in place (circuit
 * maintenance's morph), resizes every panel with the shared splitter, fits each drawing with its camera, and with ?scene=<id> hands the page
 * to the shared scene player (language foundry's js/player.js, circuit maintenance's player with its hooks given): a beat begins (the agent
 * takes its turn), then its actions are played by the cursor as a person would. Every window is the engineer's to arrange (circuit
 * maintenance's js/windows.js): a sash dragged (or moved by the arrow keys with its focus), a tab dragged onto a dock guide or away from
 * them to float, a floating window moved by its title and sized by its corner (a double click docks it again), Shift Alt Enter and the
 * saved layouts' keys; the arrangements and the layouts kept stay in the browser, and a page opened paused (play=0) on a scene that doesn't
 * arrange windows itself opens in them.
 *
 *   prototype.html?scene=<id>[&at=<beat>][&play=0][&guided=1][&theme=light|dark]
 */
import { morph } from '../../circuit-maintenance/js/morph.js';
import { resizable } from '../../circuit-maintenance/js/splitter.js';
import { mount as mountPlayer } from '../../language-foundry/js/player.js';
import { camera } from './camera.js';
import { keyPress } from '../../circuit-maintenance/js/windows.js';
import { apply, advanceIntegrated, startIntegrated, begin, beatsOf, seek, servesHtml, shellHtml, targets, typeIn, viaOf, pressesOf, modeOf, activeOf } from './view.js';

const q = new URLSearchParams(location.search);
const root = document.documentElement;
root.dataset.theme = q.get('theme') ?? localStorage.getItem('sr-theme') ?? 'dark';
/** @type {any} */
const D = await fetch('bundle.json').then((r) => r.json());
// A previously started design host may still serve its original bundle projection.
D.output ??= await fetch('data/run-output.json').then(r => r.json());
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('/designs/circuit-maintenance/icons.svg').then((r) => r.text());
const app = /** @type {HTMLElement} */ (document.getElementById('app'));
const sceneId = D.scenes[q.get('scene') ?? ''] ? /** @type {string} */ (q.get('scene')) : Object.keys(D.scenes)[0];
const scene = D.scenes[sceneId];
const beats = beatsOf(scene);
// The engineer's own arrangements and kept layouts, in the browser. A scene that arranges windows itself plays its own.
const KEPT = 'sr-layout', arranges = beats.some((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.drag || a.key || String(a.click ?? '').startsWith('lay:')));
const kept = () => { try { const v = JSON.parse(localStorage.getItem(KEPT) ?? 'null'); return v && typeof v === 'object' && v.modes && Array.isArray(v.saved) ? v : null; } catch { return null; } };
/** A state in the engineer's own layout, where the page is theirs. @param {any} s */
const mine = (s) => { const k = !arranges && q.get('play') === '0' ? kept() : null; return k ? { ...s, lay: { ...s.lay, modes: k.modes, saved: k.saved } } : s; };
let S = mine(seek(D, sceneId, Number(q.get('at') ?? 0) || 0));
document.title = `${scene.title} · ${D.surface.title}`;
const cam = camera(app, D.look.camera);
new ResizeObserver(() => { cam.frame(); syncEditors(); }).observe(app);

const hooks = { speed: 1, guard: /** @type {any} */ (null), onDispatch: /** @type {any} */ (null) };
// The textarea owns selection and scroll. Its painted text and gutter follow it.
const positions = new WeakMap();
/** @param {HTMLTextAreaElement} input */
function alignCode(input) {
  const pane = /** @type {HTMLElement} */ (input.closest('.ed-code'));
  const paint = /** @type {HTMLElement} */ (pane.querySelector('.ed-paint'));
  const numbers = /** @type {HTMLElement} */ (pane.querySelector('.ed-gutter'));
  paint.style.width = input.clientWidth+'px';
  paint.style.height = input.clientHeight+'px';
  paint.scrollTop = numbers.scrollTop = input.scrollTop;
  paint.scrollLeft = input.scrollLeft;
  const menu = /** @type {HTMLElement | null} */ (pane.querySelector('.ed-complete'));
  if (menu) {
    const line = pane.querySelector('.ed-line.ed-here');
    const top = line ? line.getBoundingClientRect().bottom - input.getBoundingClientRect().top : 0;
    menu.style.top = Math.max(0,Math.min(top+menu.offsetHeight>input.clientHeight && top>menu.offsetHeight+24 ? top-menu.offsetHeight-24 : top, input.clientHeight - menu.offsetHeight))+'px';
    menu.querySelector('.picked')?.scrollIntoView({block:'nearest'});
  }
}
/** @param {HTMLTextAreaElement} input */
function statusLine(input) {
  const label = app.querySelector('[data-editor-line]');
  const first = Number(input.closest('.ed-code')?.querySelector('.ed-gutter span')?.textContent ?? 1);
  if (label) label.textContent = D.surface.workspace.words.line+' '+(first + input.value.slice(0,input.selectionStart).split('\n').length-1);
}
let activeFile = '';
let updateEditor = 0;
function syncEditors() {
  for (const el of app.querySelectorAll('.ed-code textarea')) {
    const input = /** @type {HTMLTextAreaElement} */ (el);
    const pane = /** @type {HTMLElement} */ (el.closest('.ed-code'));
    const key = [pane.dataset.path,pane.dataset.position,pane.dataset.line,pane.clientHeight].join('|');
    if (positions.get(el)!==key) {
      const n = Number(pane.dataset.line), height = parseFloat(getComputedStyle(el).lineHeight);
      if (document.activeElement!==el || S.ide.frames.length || S.ide.suggestions.length || input.readOnly) {
        const context = Math.min(3, Math.floor(input.clientHeight/height/3));
        input.scrollTop = n<0 ? 0 : Math.max(0,(n-context)*height+parseFloat(getComputedStyle(el).paddingTop));
        input.scrollLeft = 0;
        const highlighted = pane.querySelector('.ed-here.ed-line');
        if (highlighted && highlighted.scrollWidth>input.clientWidth && pane.querySelector('.ed-complete')) {
          input.scrollLeft = highlighted.scrollWidth - input.clientWidth + 4;
        }
      }
      pane.closest('.ed-main')?.querySelector('.ed-flow .on')?.scrollIntoView({block:'nearest',inline:'nearest'});
      positions.set(el,key);
    }
    alignCode(input);
  }
  // A read-only code block (Build's project editor) brings its paused line into view whenever the file or the line changes, else the lines being written, else the first open one.
  for (const pane of app.querySelectorAll('.ed-code:not(:has(textarea))')) {
    const pc = /** @type {HTMLElement | null} */ (pane.querySelector('.ed-line.ed-pc') ?? pane.querySelector('.ed-line.ed-here') ?? pane.querySelector('.ed-line.ed-open')), at = pc ? [...(pc.parentElement?.children ?? [])].indexOf(pc) : -1;
    const key = [/** @type {HTMLElement} */ (pane).dataset.path, at, pane.clientHeight].join('|');
    if (positions.get(pane) === key) continue;
    positions.set(pane, key);
    pane.scrollTop = pc ? Math.max(0, pc.offsetTop - pane.clientHeight / 3) : 0;
  }
  // Build's feature, typed into its pane: the line being typed, or the line the Gherkin compiler refuses, is brought into view as it changes.
  for (const pane of app.querySelectorAll('.sr-bfeature[data-line]')) {
    const line = Number(/** @type {HTMLElement} */ (pane).dataset.line) || 0, ta = /** @type {HTMLElement | null} */ (pane.querySelector('textarea'));
    const key = [/** @type {HTMLElement} */ (pane).dataset.path, line, pane.clientHeight].join('|');
    if (!line || !ta || positions.get(pane) === key) continue;
    positions.set(pane, key);
    const css = getComputedStyle(ta), lh = parseFloat(css.lineHeight) || 20;
    const top = ta.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop + (parseFloat(css.paddingTop) || 0) + (line - 1) * lh;
    if (top < pane.scrollTop || top > pane.scrollTop + pane.clientHeight - 2 * lh) pane.scrollTop = Math.max(0, top - pane.clientHeight / 3);
  }
  const path = [app.querySelector('.ed-tree')?.clientHeight,app.querySelector('.ed-tree .ed-file.on')?.getAttribute('title'),app.querySelector('.ed-tab.active button')?.getAttribute('title')].join('|');
  if (path!==activeFile) {
    for (const selector of ['.ed-tab.active','.ed-file.on','.ed-file.on + .ed-links']) {
      app.querySelector(selector)?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    activeFile=path;
  }
  const line = app.querySelector('.ed-pane .ed-gutter .ed-here');
  const label = app.querySelector('[data-editor-line]');
  if (line && label) label.textContent = D.surface.workspace.words.line+' '+line.textContent;
  if (document.activeElement instanceof HTMLTextAreaElement && document.activeElement.closest('.ed-code')) statusLine(document.activeElement);
}
app.addEventListener('scroll',ev=>{
  if(ev.target instanceof HTMLTextAreaElement && ev.target.closest('.ed-code')) alignCode(ev.target);
},true);
document.addEventListener('selectionchange',()=>{
  if (document.activeElement instanceof HTMLTextAreaElement && document.activeElement.closest('.ed-code')) statusLine(document.activeElement);
});
app.addEventListener('change',ev=>{
  if (ev.target instanceof HTMLSelectElement && ev.target.hasAttribute('data-editor-fixture')) dispatch('ide:fixture:'+ev.target.value);
});
let shownStep = '';
function render() {
  cancelAnimationFrame(updateEditor);
  app.querySelectorAll('.split-handle').forEach((h) => h.remove());
  // Keep the active textarea, caret and undo history when the first grid column disappears.
  if (S.ide.hidden) app.querySelector('#project-explorer')?.remove();
  morph(app, shellHtml(D, S));
  resizable(document.body, D.look.panels, { key: 'sr-panels', words: D.surface.panels });
  cam.frame();
  // Keep the active step and its evidence above earlier conversation.
  const step = [app.querySelector('.step-show')?.getAttribute('data-scenario'), S.review?.scenario.id, S.review?.component].join('|');
  if (step !== shownStep) {
    app.querySelector('.sr-dock')?.scrollTo(0, 0);
    app.querySelector('.sr-talk details')?.removeAttribute('open');
    app.querySelectorAll('.sr-src').forEach((el, i) => el.toggleAttribute('open', i === 0));
    app.querySelectorAll('.sr-source-code').forEach(el => el.scrollTo(0, 0));
    shownStep = step;
  }
  syncEditors();
  requestAnimationFrame(() => { cam.frame(); syncEditors(); });
}
/** @param {string} t @param {Element | null} [from] */
async function dispatch(t, from = null) {
  if (t === 'theme') { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('sr-theme', root.dataset.theme); render(); return; }
  if (t.startsWith('cam:')) { cam.command(t.slice(4), from); return; }
  if (t === 'integrate') {
    S = startIntegrated(D, S, true);
    hooks.onDispatch?.(t);
    let active = S.playback;
    render();
    while (S.playback && (S.playback === active || S.playback.events === active.events)) {
      if (S.playback.paused) { await new Promise(done => setTimeout(done, 70)); continue; }
      active = S.playback;
      await new Promise(done => setTimeout(done, active.event.ms / hooks.speed));
      if (S.playback !== active) continue;
      const previous = active.event;
      S = advanceIntegrated(D, S);
      active = S.playback;
      // During a continuous input gesture only the project pixels change.
      const image = /** @type {HTMLImageElement | null} */ (app.querySelector('.sr-application img'));
      if (image && previous.count === 0 && active?.event.count === 0) {
        image.src = active.event.frame.image;
        image.alt = active.event.frame.description;
      } else render();
    }
    return;
  }
  S = apply(D, S, t);
  render();
  if (t.startsWith('lay:') && !arranges) localStorage.setItem(KEPT, JSON.stringify({ modes: S.lay.modes, saved: S.lay.saved }));
  hooks.onDispatch?.(t);
}
/** The code field of the file being worked on: the active window's, else the only one. */
const activeCode = () => /** @type {HTMLTextAreaElement | null} */ (app.querySelector(`.wl-body[data-window="file:${CSS.escape(S.ide.file ?? '')}"] .ed-code textarea`) ?? app.querySelector('.ed-code textarea'));
app.addEventListener('click', async (ev) => {
  const copy = /** @type {HTMLElement | null} */ (/** @type {Element} */ (ev.target).closest('[data-copy-source]'));
  if (copy) {
    const link = copy.closest('.sr-src')?.querySelector('a');
    if (!link) return;
    const label = /** @type {HTMLElement} */ (copy.querySelector('span'));
    try {
      await navigator.clipboard.writeText(link.href);
      label.textContent = D.review.words.copied;
      setTimeout(() => { label.textContent = D.review.words.copy; }, 1600);
    } catch {
      const field = document.createElement('input');
      field.readOnly = true;
      field.value = link.href;
      field.setAttribute('aria-label', D.review.words.manual);
      copy.replaceWith(field);
      field.select();
    }
    return;
  }
  const code = /** @type {HTMLTextAreaElement | null} */ (/** @type {Element} */ (ev.target).closest('.ed-code textarea'));
  if (code && S.ide.frames.length) { dispatch('ide:caret:' + code.value.slice(0, code.selectionStart).split('\n').length - 1 + ''); return; }
  if (dragged) { dragged = false; return; }
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-t]'));
  if (!el || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
  const t = /** @type {string} */ (el.dataset.t ?? el.getAttribute('data-t'));
  if (t.startsWith('cam:')) { cam.command(t.slice(4), el); return; }
  if (cam.dragged()) return;
  if (hooks.guard && !hooks.guard(t)) return;
  if (t === 'ide:suggest' && !S.issue) {
    const editor=activeCode();
    if (editor && !S.ide.suggestions.length && editor.selectionStart>0) {
      dispatch('ide:suggest:'+editor.selectionStart);
      return;
    }
  }
  if (t === 'theme' || targets(D, S).has(t)) dispatch(t, el);
});
app.addEventListener('input', (ev) => {
  const el = /** @type {HTMLInputElement} */ (ev.target);
  if (el instanceof HTMLTextAreaElement && !el.readOnly && el.closest('.ed-code')) {
    // A paste can send many input events within a single frame. Update
    // the working copy immediately and paint the final text once.
    S = typeIn(S,'input:sej',el.value,D);
    cancelAnimationFrame(updateEditor);
    updateEditor = requestAnimationFrame(() => {
      const pos=el.selectionStart, y=el.scrollTop, x=el.scrollLeft;
      render();
      const current = activeCode();
      if (current && current!==el) {
        current.focus({preventScroll:true});
        current.setSelectionRange(pos,pos);
        current.scrollTop=y;
        current.scrollLeft=x;
        alignCode(current);
      }
    });
    return;
  }
  if (el.dataset.form) {
    S = typeIn(S, `input:${el.dataset.form}`, el.value, D);
    // A condition is painted in colour, and checked, as it is typed.
    if (el.dataset.form.startsWith('trial-') || el.dataset.form.startsWith('build-') || el.dataset.form === 'condition') render();
  }
});
// A condition's colours scroll with the field it is typed into.
document.addEventListener('scroll', (ev) => {
  const el = ev.target;
  if (el instanceof HTMLInputElement && el.dataset.form === 'condition' && el.previousElementSibling) el.previousElementSibling.scrollLeft = el.scrollLeft;
}, true);
document.addEventListener('keydown', (ev) => {
  const tag = /** @type {HTMLElement} */ (ev.target).tagName;
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase()==='b' && !ev.altKey && !ev.shiftKey) {
    ev.preventDefault();
    dispatch('explorer');
    return;
  }
  if (tag === 'SELECT') return;
  // The workspace's keys, as Visual Studio has them: maximize or restore the window worked in, a saved layout's key, Escape out of a move.
  const lay = keyPress(D.windows, S.lay, modeOf(D, S), chordOf(ev), { active: activeOf(D, S) });
  if (lay && (tag !== 'INPUT' || lay === 'lay:cancel') && (!hooks.guard || hooks.guard(lay))) { ev.preventDefault(); dispatch(lay); return; }
  if (/** @type {HTMLElement} */ (ev.target).dataset?.form === 'lay-name' && ev.key === 'Enter') { ev.preventDefault(); dispatch('lay:save'); return; }
  if (/** @type {HTMLElement} */ (ev.target).dataset?.form === 'condition' && (ev.key === 'Enter' || ev.key === 'Escape')) {
    ev.preventDefault();
    dispatch(ev.key === 'Enter' ? 'ide:keep' : 'ide:cancel');
    return;
  }
  if (S.ide.enabled && tag !== 'INPUT' && (tag !== 'TEXTAREA' || /** @type {Element} */ (ev.target).closest('.ed-code'))) {
    const input = activeCode();
    const ctrl = ev.ctrlKey || ev.metaKey;
    const suggest = S.ide.suggestions.length;
    const shortcut = ctrl && (ev.code==='Space' || ev.key===' ') && input && !input.readOnly ? 'suggest:'+input.selectionStart :
      ctrl && ev.key.toLowerCase()==='s' ? 'save' : ev.key==='F5' ? (ev.shiftKey?'stop':S.ide.frames.length?'resume':'debug') :
      ev.key==='F9' && input ? 'point:@'+(input.value.slice(0,input.selectionStart).split('\n').length-1) :
      ev.key==='F10' ? (ctrl?'to-cursor':'over') : ev.key==='F11' ? (ev.shiftKey?'out':'into') :
      suggest && ev.key==='Escape' ? 'dismiss' : suggest && ev.key==='ArrowDown' ? 'next' :
      suggest && ev.key==='ArrowUp' ? 'previous' : suggest && ['Enter','Tab'].includes(ev.key) ? 'accept:'+S.ide.pick : '';
    // Run to cursor takes the caret's step as the cursor first, as an IDE does.
    if (shortcut === 'to-cursor' && input && S.ide.frames.length) { ev.preventDefault(); dispatch('ide:caret:'+(input.value.slice(0,input.selectionStart).split('\n').length-1)); dispatch('ide:to-cursor'); return; }
    if (shortcut && (shortcut.startsWith('suggest:') || shortcut.startsWith('point:@') || ['dismiss','next','previous'].includes(shortcut) ||
        app.querySelector('[data-t="ide:'+shortcut+'"]'))) {
      ev.preventDefault();
      dispatch('ide:'+shortcut);
      return;
    }
  }
  if (ev.key === 'Escape' && document.body.classList.contains('sr-expanded')) { cam.command('expand', app.querySelector('.sr-over .sr-canvas')); return; }
  // A part of a drawing with the keyboard's focus is pressed with Enter or Space, as a button is.
  const on = /** @type {HTMLElement} */ (ev.target).closest?.('svg [data-t], .tile[data-t], .chip[data-t], .sr-card-i[data-t]');
  if (on && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); const t = /** @type {string} */ (on.getAttribute('data-t')); if (targets(D, S).has(t)) dispatch(t, on); return; }
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (player?.key(ev)) return;
  if (ev.key === 'Escape') player?.leave();
});

// ------------------------------------------------------------------ the windows, arranged by hand

/** A key as the windows document writes it (Shift+Alt+Enter, Ctrl+Alt+1): its modifiers and the key, a digit or a letter by its place on the board. @param {KeyboardEvent} ev */
function chordOf(ev) {
  const k = ev.code.startsWith('Digit') ? ev.code.slice(5) : ev.code.startsWith('Key') ? ev.code.slice(3) : ev.key;
  return [ev.ctrlKey && 'Ctrl', ev.altKey && 'Alt', ev.shiftKey && 'Shift', ev.metaKey && 'Meta', k].filter(Boolean).join('+');
}
let dragged = false;
/** A press the engineer's hand makes on the workspace, as a click would. @param {string} t */
const hand = (t) => { if (!hooks.guard || hooks.guard(t)) dispatch(t); };
/** The two parts a sash stands between, and the room they share along its split. @param {HTMLElement} sash */
function sides(sash) {
  const a = /** @type {HTMLElement} */ (sash.previousElementSibling), b = /** @type {HTMLElement} */ (sash.nextElementSibling), across = sash.getAttribute('aria-orientation') === 'vertical';
  const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
  return { a, b, across, start: across ? ra.left : ra.top, room: across ? ra.width + rb.width : ra.height + rb.height, grow: (parseFloat(a.style.flexGrow) || 0) + (parseFloat(b.style.flexGrow) || 0) };
}
const r3 = (/** @type {number} */ x) => Math.round(x * 1000) / 1000;
app.addEventListener('pointerdown', (ev) => {
  const target = /** @type {HTMLElement} */ (ev.target);
  if (ev.button !== 0) return;
  // A file worked on in a window of its own: pressing into its editor makes it the file being worked on first.
  const body = /** @type {HTMLElement | null} */ (target.closest('.wl-body[data-window^="file:"]'));
  if (body && target.closest('.ed-code, .sr-bfeature') && body.dataset.window !== `file:${S.ide.file}`) hand(`ide:open:${/** @type {string} */ (body.dataset.window).slice(5)}`);
  // A sash: the two parts beside it share their room as it is dragged, and keep it when it is let go.
  const sash = /** @type {HTMLElement | null} */ (target.closest('.wl-sash'));
  if (sash && !target.closest('.wl-flip')) {
    ev.preventDefault();
    const x = sides(sash);
    let f = -1;
    sash.classList.add('is-dragging'); document.body.classList.add('is-arranging');
    const move = (/** @type {PointerEvent} */ e) => {
      f = Math.min(0.95, Math.max(0.05, ((x.across ? e.clientX : e.clientY) - x.start) / x.room));
      x.a.style.flexGrow = String(x.grow * f); x.b.style.flexGrow = String(x.grow * (1 - f));
      cam.frame();
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); sash.classList.remove('is-dragging'); document.body.classList.remove('is-arranging'); if (f >= 0) hand(`lay:share:${sash.dataset.sash}:${r3(f)}`); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
    return;
  }
  // A tab: dragged, it is picked up and the dock guides show; let go on a guide it docks there, on the rest of the workspace it floats.
  const tab = /** @type {HTMLElement | null} */ (target.closest('.wl-tab[data-window]'));
  if (tab && !target.closest('.wl-float')) {
    const x0 = ev.clientX, y0 = ev.clientY, id = /** @type {string} */ (tab.dataset.window);
    let held = false;
    const move = (/** @type {PointerEvent} */ e) => { if (!held && Math.hypot(e.clientX - x0, e.clientY - y0) > 6) { held = true; document.body.classList.add('is-arranging'); hand(`lay:grip:${id}`); } };
    const up = (/** @type {PointerEvent} */ e) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      if (!held) return;
      dragged = true; setTimeout(() => { dragged = false; }, 0);
      document.body.classList.remove('is-arranging');
      const on = /** @type {HTMLElement | null} */ (document.elementFromPoint(e.clientX, e.clientY)?.closest('.wl-guide, .wl-cover') ?? null);
      hand(on?.dataset.t ?? 'lay:cancel');
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
    return;
  }
  // A floating window: moved by its title, sized by its corner, each kept as fractions of the workspace when let go.
  const grab = /** @type {HTMLElement | null} */ (target.closest('.wl-grab, .wl-corner'));
  if (grab && !target.closest('button')) {
    const win = /** @type {HTMLElement} */ (grab.closest('.wl-float')), wl = /** @type {HTMLElement} */ (grab.closest('.wl')).getBoundingClientRect(), r = win.getBoundingClientRect();
    const sizing = grab.classList.contains('wl-corner'), x0 = ev.clientX, y0 = ev.clientY, id = /** @type {string} */ (win.dataset.float);
    let box = { x: (r.left - wl.left) / wl.width, y: (r.top - wl.top) / wl.height, w: r.width / wl.width, h: r.height / wl.height }, moved = false;
    ev.preventDefault(); document.body.classList.add('is-arranging');
    const move = (/** @type {PointerEvent} */ e) => {
      const dx = (e.clientX - x0) / wl.width, dy = (e.clientY - y0) / wl.height;
      box = sizing ? { ...box, w: r.width / wl.width + dx, h: r.height / wl.height + dy } : { ...box, x: (r.left - wl.left) / wl.width + dx, y: (r.top - wl.top) / wl.height + dy };
      moved = true;
      Object.assign(win.style, { left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` });
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); document.body.classList.remove('is-arranging'); if (moved) hand(`lay:place:${id}:${r3(box.x)}:${r3(box.y)}:${r3(box.w)}:${r3(box.h)}`); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }
});
app.addEventListener('dblclick', (ev) => {
  const grab = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('.wl-grab'));
  if (grab && !(/** @type {HTMLElement} */ (ev.target).closest('button'))) hand(`lay:dock:${grab.dataset.place}`);
});
// A sash with the keyboard's focus moves by the arrow keys along its split.
app.addEventListener('keydown', (ev) => {
  const sash = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest?.('.wl-sash'));
  if (!sash || ev.target !== sash) return;
  const across = sash.getAttribute('aria-orientation') === 'vertical', step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[ev.key];
  if (!step || (across ? ev.key.startsWith('ArrowU') || ev.key.startsWith('ArrowD') : ev.key.startsWith('ArrowL') || ev.key.startsWith('ArrowR'))) return;
  ev.preventDefault(); ev.stopPropagation();
  const f = Math.min(0.95, Math.max(0.05, Number(sash.getAttribute('aria-valuenow')) / 100 + step * 0.02));
  hand(`lay:share:${sash.dataset.sash}:${r3(f)}`);
  requestAnimationFrame(() => /** @type {HTMLElement | null} */ (app.querySelector(`[data-sash="${CSS.escape(/** @type {string} */ (sash.dataset.sash))}"]`))?.focus());
});

// ------------------------------------------------------------------ the scene player

const P = D.look.player;
/** The part a beat names, as a person would find it. @param {string} t */
const el = (t) => [...app.querySelectorAll(`[data-t="${CSS.escape(t)}"]`)].find((x) => x.getClientRects().length) ?? null;
let player = /** @type {any} */ (null);
/** The part a drag picks up: a tab, a sash or a floating window's title. @param {string} d */
const heldOf = (d) => { const [kind, ...rest] = d.split(':'), id = CSS.escape(rest.join(':'));
  const at = { window: `.wl-tab[data-window="${id}"]`, sash: `.wl-sash[data-sash="${id}"]`, float: `.wl-grab[data-place="${id}"]` }[kind] ?? '';
  return at ? [...app.querySelectorAll(at)].find((x) => x.getClientRects().length) ?? null : null; };
const address = () => { const u = new URL(location.href); u.searchParams.set('scene', sceneId); u.searchParams.set('at', String(player?.at ?? S.at)); u.searchParams.set('play', '0'); return u.toString(); };
render();
player = mountPlayer({
  words: D.surface.player, look: P, scene, beats, hooks, el,
  serves: (/** @type {any} */ b) => servesHtml(D, b),
  frameOf: () => null,
  reveal: async (/** @type {Element} */ x) => { x.scrollIntoView({ block: 'nearest', inline: 'nearest' }); await new Promise((ok) => requestAnimationFrame(ok)); },
  cover: () => null,
  via: (/** @type {string} */ t) => viaOf(D, S, t),
  covered: () => false,
  begin: (/** @type {number} */ k) => { S = begin(D, S, k); render(); },
  dispatch: (/** @type {string} */ t) => dispatch(t, el(t)),
  type: (/** @type {string} */ t, /** @type {string} */ text) => { S = typeIn(S, t, text, D); render(); },
  setState: (/** @type {number} */ k) => { S = mine(seek(D, sceneId, k)); render(); history.replaceState(null, '', address()); },
  // A drag: the tab, sash or floating window's title it picks up, the presses it makes, and where a sash or a floating window lets go.
  // A key: the press the workspace answers it with.
  held: heldOf,
  drops: (/** @type {any} */ a) => pressesOf(D, S, a),
  point: (/** @type {any} */ a) => {
    if (a.drag.startsWith('float:')) {
      // The title carried with the window to its new box: the same spot on the title, over the box the drag names.
      const grab = /** @type {HTMLElement} */ (heldOf(a.drag)), win = /** @type {HTMLElement} */ (grab.closest('.wl-float')), wl = /** @type {HTMLElement} */ (grab.closest('.wl')).getBoundingClientRect();
      const g = grab.getBoundingClientRect(), r = win.getBoundingClientRect(), [bx, by] = String(a.to).split(':').map(Number);
      return { x: wl.left + bx * wl.width + (g.left + g.width / 2 - r.left), y: wl.top + by * wl.height + (g.top + g.height / 2 - r.top) };
    }
    const sash = /** @type {HTMLElement} */ (app.querySelector(`.wl-sash[data-sash="${CSS.escape(a.drag.slice(5))}"]`)), x = sides(sash), r = sash.getBoundingClientRect(), at = x.start + Number(a.to) * x.room;
    return x.across ? { x: at, y: r.top + r.height / 2 } : { x: r.left + r.width / 2, y: at }; },
  keyOf: (/** @type {string} */ k) => keyPress(D.windows, S.lay, modeOf(D, S), k, { active: activeOf(D, S) }),
  left: () => { player = null; history.replaceState(null, '', address()); },
}, { at: S.at, play: q.get('play') !== '0', guided: q.get('guided') === '1' });
