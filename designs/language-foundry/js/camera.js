// @ts-check
/**
 * The camera over a run's circuit, with circuit maintenance's framing (its js/camera.js): the whole circuit fitted to its canvas, fitted
 * again whenever the canvas changes size (a panel resized, the window, Expand), so no part of it is ever cut off or a scroll away. Until the
 * person moves it: the wheel zooms about the pointer, a drag moves it, Zoom in and Zoom out step it; then it is theirs, and Fit gives the
 * whole circuit back. Expand lays the run over the page area, to the pixel, and back. Its numbers are look.json's camera. Browser only.
 *
 *   const cam = camera(app, D.look.camera)
 *   cam.frame()          after every draw, and whenever the canvas may have changed size
 *   cam.command(k)       zoom-out | zoom-in | fit | expand
 *   cam.dragged()        whether the last press was a drag, so it isn't taken as a click on a part
 */
import { frameOf, setBox, wholeOf } from '../../circuit-maintenance/js/camera.js';

/** @typedef {{ x: number, y: number, w: number, h: number }} Box */

/** @param {HTMLElement} app @param {any} C look.json camera */
export function camera(app, C) {
  /** @type {{ drawing: string, follow: boolean, box: Box | null }} */
  const cam = { drawing: '', follow: true, box: null };
  const canvasOf = () => /** @type {HTMLElement | null} */ (app.querySelector('.lf-canvas'));
  const svgOf = () => /** @type {SVGSVGElement | null} */ (app.querySelector('.lf-canvas > svg'));
  const sized = new ResizeObserver(() => frame());
  let drag = /** @type {{ x: number, y: number, box: Box, moved: boolean } | null} */ (null), wasDrag = false;

  /** The same view at the canvas's shape: its centre and scale kept. @param {Box} b @param {number} cw @param {number} ch */
  const shaped = (b, cw, ch) => { const s = cw / b.w, h = ch / s; return { x: b.x, y: b.y + b.h / 2 - h / 2, w: b.w, h }; };

  /** Lay the run over the page area while expanded. */
  function layOver() {
    const run = /** @type {HTMLElement | null} */ (app.querySelector('.lf-run')), page = app.querySelector('.lf-page');
    const on = document.body.classList.contains('lf-expanded') && !!run && !!page;
    if (!on) { if (!run) document.body.classList.remove('lf-expanded'); return; }
    const r = /** @type {Element} */ (page).getBoundingClientRect();
    Object.assign(/** @type {HTMLElement} */ (run).style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  }

  function frame() {
    layOver();
    const svg = svgOf(), cv = canvasOf();
    for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.toggle('on', cam.follow);
    for (const b of app.querySelectorAll('[data-t="cam:expand"]')) b.classList.toggle('on', document.body.classList.contains('lf-expanded'));
    if (!svg || !cv) { cam.drawing = ''; return; }
    sized.observe(cv);
    const cw = cv.clientWidth, ch = cv.clientHeight;
    if (!cw || !ch) return;
    const whole = wholeOf(svg), drawing = cv.dataset.drawing ?? '';
    if (drawing !== cam.drawing) { cam.drawing = drawing; cam.box = null; }
    // Following, the whole circuit, as large as the canvas lets it be; else the person's view, at the canvas's shape.
    cam.box = cam.follow || !cam.box ? frameOf(whole, whole, cw, ch, Math.min(cw / whole.w, ch / whole.h)) : shaped(cam.box, cw, ch);
    setBox(svg, cam.box);
  }

  /** The person takes the camera. */
  const takeOver = () => { cam.follow = false; for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.remove('on'); };

  /** Zoom by a factor about a point of the drawing. @param {number} f @param {number} [px] @param {number} [py] */
  function zoom(f, px, py) {
    const svg = svgOf();
    if (!svg) return;
    const b = cam.box ?? wholeOf(svg), x = px ?? b.x + b.w / 2, y = py ?? b.y + b.h / 2;
    takeOver();
    cam.box = { x: x - (x - b.x) * f, y: y - (y - b.y) * f, w: b.w * f, h: b.h * f };
    setBox(svg, cam.box);
  }

  /** @param {string} k */
  function command(k) {
    if (k === 'fit') { cam.follow = true; frame(); return; }
    if (k === 'expand') {
      const on = document.body.classList.toggle('lf-expanded');
      if (!on) { const run = /** @type {HTMLElement | null} */ (app.querySelector('.lf-run')); if (run) run.removeAttribute('style'); }
      frame();
      return;
    }
    zoom(k === 'zoom-in' ? 1 / C.step : C.step);
  }

  // The wheel zooms about the pointer; a drag moves the view, and isn't taken as a click.
  app.addEventListener('wheel', (ev) => {
    const cv = canvasOf(), svg = svgOf();
    if (!cv || !svg || !cv.contains(/** @type {Node} */ (ev.target))) return;
    ev.preventDefault();
    const r = cv.getBoundingClientRect(), b = cam.box ?? wholeOf(svg);
    zoom(Math.exp(ev.deltaY * C.wheel), b.x + ((ev.clientX - r.left) / r.width) * b.w, b.y + ((ev.clientY - r.top) / r.height) * b.h);
  }, { passive: false });
  app.addEventListener('pointerdown', (ev) => {
    const cv = canvasOf(), svg = svgOf();
    wasDrag = false;
    if (!cv || !svg || !cv.contains(/** @type {Node} */ (ev.target)) || ev.button !== 0) return;
    drag = { x: ev.clientX, y: ev.clientY, box: cam.box ?? wholeOf(svg), moved: false };
  });
  window.addEventListener('pointermove', (ev) => {
    const cv = canvasOf(), svg = svgOf();
    if (!drag || !cv || !svg) return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < C.drag) return;
    if (!drag.moved) { drag.moved = true; takeOver(); }
    const k = drag.box.w / cv.clientWidth;
    cam.box = { ...drag.box, x: drag.box.x - dx * k, y: drag.box.y - dy * k };
    setBox(svg, cam.box);
  });
  window.addEventListener('pointerup', () => { wasDrag = !!drag?.moved; drag = null; });

  return { frame, command, dragged: () => wasDrag };
}
