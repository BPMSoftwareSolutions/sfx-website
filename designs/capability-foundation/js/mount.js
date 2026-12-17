// Extend the catalogue's own view bar on the review server. Keep its app mounted.
import '../../api-catalogue-maintenance/js/prototype.js';
import { layoutCircuit, kernelOfProvider } from '../../circuit-maintenance/js/layout.js';
import { drawCircuit, esc as e } from '../../circuit-maintenance/js/draw.js';
import { icon } from '../../circuit-maintenance/js/lens.js';
import { editOf, paintOf, codeOf } from '../../coding-agent/js/syntax.js';
import { stripHtmlOf, fixtureHtmlOf, linkedRevealHtmlOf } from '../../circuit-maintenance/js/sej-strip.js';
import { specOfPart } from '../../circuit-maintenance/js/feature.js';
import { circuitDocOfSej } from '../../circuit-maintenance/js/from-sej.js';
import { sha256 } from '../../api-catalogue-maintenance/js/sha256.js';
import { fold, connect } from './fold.js';
import { endedRun, initial, main, seek, select, visible, viewOf, beatsOf, useScene, numbered, openWord, dockOf, typeIn } from './view.js';
import { dockHtmlOf, estateHtmlOf } from '../../circuit-maintenance/js/dock.js';
import { mount as mountPlayer } from './player.js';
import { resizable } from '../../circuit-maintenance/js/splitter.js';
import GL from '../data/glyphs.json' with { type: 'json' };
const d = await fetch(new URL('../lifecycle.json', import.meta.url)).then((r) => r.json()),
  W = d.surface,
  L = d.lifecycle,
  K = d.kinds,
  A = W.verbs,
  F = W.lens,
  P = W.player,
  root = main(d),
  q = new URLSearchParams(location.search);
// The use case playing: its scene's beats and its request. ?scene names it; the first use case opens otherwise.
let B, u;
const s = initial(d);
function useCase(id) {
  useScene(d, s, id);
  B = beatsOf(d);
  u = d.uses.uses.find((x) => x.id === id);
}
useCase(d.scenes[q.get('scene')] ? q.get('scene') : d.uses.uses[0].id);
const $ = (x) => document.querySelector(x),
  host = document.createElement('section'),
  dialog = document.createElement('dialog');
host.id = 'lc';
dialog.id = 'lc-dialog';
document.body.append(host, dialog);
let active = q.get('view') === 'lifecycle',
  v,
  zoom = 1,
  follow = true,
  expanded = false,
  full = false,
  editor,
  validation,
  notice = '',
  animation = 0;
seek(d, s, Number(q.get('at')) || 0);
s.estate = B[s.at - 1]?.display === 'estate';
// The scene player: circuit maintenance's, as the sibling designs play theirs (js/player.js). It is handed the parts it presses, the
// state each beat leaves (the scene replayed to there, js/view.js seek), and hooks for Your turn and the run's pace.
const hooks = { speed: 1, guard: null, onDispatch: null };
let player = null;
/** The element a beat's click names, as a person would find it on the screen: an open dialog first, then the view. */
function targetEl(t) {
  const sel = '[data-lc="' + CSS.escape(t) + '"]' + (t.startsWith('input:') ? ',[data-t="' + CSS.escape(t) + '"]' : '') + (t.startsWith('stage:') ? ',.drawing [data-t="operation:' + CSS.escape(t.slice(6)) + '"]' : '');
  const shown = (root) => [...root.querySelectorAll(sel)].find((x) => x.getClientRects().length);
  return (dialog.open && shown(dialog)) || shown(host);
}
/** The target a person's click names, in the beats' terms. */
const targetOf = (el) => el.dataset.lc ?? (el.dataset.t?.startsWith('operation:') ? 'stage:' + el.dataset.t.slice(10) : el.dataset.t);
/** A beat's click, done as the replay does it, with the run's dot along the wires where a stage or a state is pressed. */
function dispatch(t) {
  if (t === 'estate') s.estate = !s.estate;
  else if (t === 'closeFrame') s.frame = null;
  else select(d, s, t);
  render(/^(stage|state|foundation|component|capability|execution|use):/.test(t));
  if (/^(stage|state):|^act:resume$/.test(t)) travel();
}
function startPlayer(at, play) {
  player?.leave();
  player = mountPlayer(
    {
      words: P,
      look: d.look.player,
      scene: d.scene,
      beats: B,
      hooks,
      switcher: 'estate',
      el: targetEl,
      reveal: async (el) => {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        await new Promise((done) => requestAnimationFrame(done));
      },
      display: () => (s.estate ? 'estate' : 'circuit'),
      show: (display) => {
        s.estate = display === 'estate';
        render();
      },
      // What covers the view before a press: a sibling's screen opened framed, closed by its own button, unless the press opens one.
      cover: (t) => (s.frame && !t.startsWith('frame:') ? 'closeFrame' : null),
      // The part a press opens from when it is not on the screen yet: the decision from the stage the request is held at, and a
      // sibling's screen from the execution or the stage that ran it.
      via: (t) => {
        if (t === 'act:decision') return 'stage:' + d.uses.uses.find((u) => u.id === d.scene.use).decision.stage;
        if (t.startsWith('sej:')) return 'execution:' + t.slice(4);
        if (t.startsWith('opsej:')) return L.stages.some((x) => x.id === t.slice(6)) ? 'stage:' + t.slice(6) : null;
        if (t.startsWith('spec:')) return 'stage:specify';
        if (t.startsWith('fixtures:')) return 'stage:' + d.runs[s.run].stages.find((x) => x.invoked.includes(t.slice(9)))?.stage;
        if (!t.startsWith('frame:')) return null;
        const run = d.runs[s.run], source = t.slice(6),
          work = run.work.find((x) => x.source === source),
          written = run.work.find((x) => x.sej?.some((y) => y.source === source)),
          step = run.stages.find((x) => x.beat === source);
        return work ? 'execution:' + work.key : written ? 'sej:' + written.key : step ? 'stage:' + step.stage : null;
      },
      covered: () => !!s.frame || dialog.open,
      begin: (k) => {
        s.run = B[k].through.run;
        s.through = B[k].through.execution;
        s.at = k + 1;
        render();
      },
      dispatch,
      // A field the agent or the person types into: its words kept in the state, as the replay keeps them.
      type: (t, text) => {
        typeIn(d, s, t, text);
        render();
      },
      setState: go,
      left: () => {
        player = null;
        history.replaceState(null, '', address());
      },
    },
    { at, play, guided: q.get('guided') === '1' },
  );
  panels();
}
// Every panel the person can resize, hide and bring back (look.json panels, circuit maintenance's shared splitter), after every redraw.
function panels() {
  resizable(document.body, d.look.panels, { key: 'capability-foundation-panels', words: W.panels });
}
const btn = (t, g, label, cls = '', inner = '') =>
  '<button type="button" class="' +
  cls +
  '" data-lc="' +
  e(t) +
  '" title="' +
  e(label) +
  '" aria-label="' +
  e(label) +
  '">' +
  (g ? icon(g) : '') +
  (inner || '<span>' + e(label) + '</span>') +
  '</button>';
const tool = (t, g, label) => btn(t, g, label, 'tool', ' ');
const facts = (xs) =>
  xs
    .map(
      (x) =>
        '<div class="fact">' + icon(x.glyph) + '<div><small>' + e(x.word) + '</small>' + e(x.value) + '</div></div>',
    )
    .join('');
const title = (p) => p.title + '\n' + p.facts.map((x) => x.word + ' · ' + x.value).join('\n');
const mark = (p) => K.standings[p.standing];
const providers = [...L.foundations.flatMap((f) => f.providers), ...L.nested];
// Every circuit stands the runtime kernel that runs each provider over it (circuit maintenance's kernelOfProvider).
const layout = (id) => layoutCircuit(d.circuits[id], [], d.engine.look.layout, { edit: false, kernels: d.engine.kernels });
const layouts = new Map(),
  mini = new Map();
function blueprint(id, small = false) {
  if (small && mini.has(id)) return mini.get(id);
  if (!layouts.has(id)) layouts.set(id, layout(id));
  const lights = new Map(),
    steps = visible(d, s),
    last = steps.at(-1);
  if (!small && id === root && last) {
    lights.set('given', 'lt-in');
    for (const f of d.circuits[id].given.fields) lights.set('field:' + f.name, 'lt-in-field');
    lights.set('event', 'lt-busy');
    for (const x of steps) {
      const op = d.circuits[id].operations.find((o) => o.name === x.stage);
      lights.set('operation:' + x.stage, { held: 'lt-fail', busy: 'lt-current', prior: 'lt-via' }[x.light] || 'lt-ok');
      if (x.light !== 'prior') {
        lights.set('slot:' + op.slot, 'lt-via');
        for (const p of x.calls) {
          lights.set('provider:' + p, 'lt-via');
          // The call goes on into the kernel that runs the provider, busy while the step is, then lit with what it did.
          const k = kernelOfProvider(d.engine.kernels, p)?.kernel;
          if (k) lights.set('kernel:' + k, { held: 'lt-fail', busy: 'lt-busy' }[x.light] || 'lt-ok');
        }
      }
    }
    if (endedRun(d, s)) {
      const outcome = d.runs[s.run].end.outcome,
        cls = outcome === 'HELD' ? 'lt-out-fail' : 'lt-out-ok';
      lights.set('then', cls);
      lights.set('variant:' + outcome, cls);
      lights.set('event', outcome === 'HELD' ? 'lt-fail' : 'lt-ok');
    }
  }
  const focus = s.open.startsWith('stage:') ? s.open.slice(6) : v.circuit.at;
  const chosen = steps.find((x) => x.stage === focus)?.calls[0];
  const placement =
    !small && id === root && !full
      ? fold(layouts.get(id), d.circuits[id], focus, chosen, Math.max(320, host.clientWidth - 56), d.look.fold)
      : layouts.get(id);
  const svg = drawCircuit(placement, {
    D: d.engine,
    c: d.circuits[id],
    cap: id,
    mini: small,
    lights,
    models: [],
    observed: small
      ? undefined
      : id === root
        ? last?.observed || W.empty.ready
        : providers.find((p) => p.capability === id)?.does?.slice(0, 85),
  });
  if (small) mini.set(id, svg);
  return svg;
}
function sync() {
  const anchor = $('[data-t="view:consumer"]');
  if (!anchor) {
    host.hidden = true;
    return;
  }
  const crumbs = $('#app .crumbs');
  if (crumbs && !crumbs.querySelector('.lc-crumb'))
    crumbs.insertAdjacentHTML(
      'beforeend',
      '<span class="crumb here lc-crumb">' + icon(GL.trail) + e(W.top.trail.at(-1)) + '</span>',
    );
  if (!$('#lc-tab'))
    anchor.insertAdjacentHTML(
      'afterend',
      '<button id="lc-tab" class="seg-b">' + icon(GL.trail) + '<span>' + e(W.top.trail.at(-1)) + '</span></button>',
    );
  $('#lc-tab').classList.toggle('on', active);
  document.body.classList.toggle('lc-active', active);
  host.hidden = !active;
  if (active && innerWidth <= 700 && $('#lc-tab').getBoundingClientRect().right > innerWidth)
    $('.viewbar').scrollLeft = $('#lc-tab').offsetLeft - innerWidth / 2;
  if (active) host.style.top = $('.viewbar').getBoundingClientRect().bottom + 'px';
}
new MutationObserver(sync).observe($('#app'), { childList: true, subtree: true });
window.addEventListener('resize', () => {
  sync();
  if (active && v) render();
});
sync();
function address() {
  const url = new URL(location.href);
  if (active) {
    url.searchParams.set('view', 'lifecycle');
    url.searchParams.set('scene', u.id);
    url.searchParams.set('at', player ? player.at : s.at);
    url.searchParams.set('play', '0');
    if (player?.guided) url.searchParams.set('guided', '1');
    else url.searchParams.delete('guided');
    url.searchParams.set('openPart', s.open);
  } else {
    for (const k of ['view', 'scene', 'at', 'play', 'guided', 'openPart']) url.searchParams.delete(k);
  }
  return url;
}
function laneOf() {
  return L.foundations.find(
    (f) => s.open === 'foundation:' + f.id || f.providers.some((p) => s.open === 'capability:' + p.capability),
  );
}
function row(r) {
  const cards = r.chips
    .map((x) => {
      const badge =
        r.id === 'states' && x.light === 'prior'
          ? '<small>' + icon(K.lights.prior.glyph) + e(K.lights.prior.word) + '</small>'
          : '';
      const inner =
        r.id === 'components'
          ? ' '
          : '<span>' + e(x.word) + '</span>' + badge + (x.count ? '<small>' + x.count + '</small>' : '');
      return btn(
        x.target,
        x.glyph,
        title(x.popup),
        'guide ' + x.light + (s.open === x.target ? ' selected' : ''),
        inner,
      );
    })
    .join('');
  const more =
    r.id === 'foundations'
      ? r.chips
          .filter((x) => x.light !== 'off')
          .map((x) => {
            const f = L.foundations.find((y) => y.id === x.id);
            const chips = f.providers
              .map((p) =>
                btn(
                  'capability:' + p.capability,
                  mark(p).glyph,
                  p.capability + ' · ' + mark(p).word + ' · ' + p.does,
                  'provider tone-' + mark(p).tone + (s.open === 'capability:' + p.capability ? ' selected' : ''),
                  '<b>' +
                    e(p.capability) +
                    '</b>' +
                    (p.circuit ? blueprint(p.capability, true) : '<div class="need">' + icon(f.glyph) + '</div>') +
                    '<small>' +
                    e(mark(p).word) +
                    '</small>',
                ),
              )
              .join('');
            const context = f.context
              .map((item, i) =>
                btn(
                  'context:' + f.id + ':' + i,
                  item.glyph,
                  item.word + ' · ' + (item.ref || item.detail),
                  'context',
                  '<span>' + e(item.word) + '<small>' + e(item.ref || F.host) + '</small></span>',
                ),
              )
              .join('');
            return (
              '<section class="lane" data-lane="' +
              f.id +
              '"><h4>' +
              icon(f.glyph) +
              e(f.brief) +
              '</h4><div class="providers">' +
              chips +
              '</div>' +
              (context ? '<div class="related">' + context + '</div>' : '') +
              '</section>'
            );
          })
          .join('')
      : '';
  return (
    '<section data-row="' +
    r.id +
    '"><h3 title="' +
    e(W.rows[r.id].sub) +
    '">' +
    icon(r.glyph) +
    e(r.word) +
    '</h3><div class="guides">' +
    cards +
    '</div>' +
    more +
    '</section>'
  );
}
function lens() {
  const x = v.lens;
  return (
    '<aside><header>' +
    icon(x.glyph) +
    '<strong>' +
    e(x.word) +
    '</strong>' +
    x.actions.map((a) => btn(a.target, a.glyph, a.word, a.primary ? 'primary' : '')).join('') +
    '</header><p>' +
    e(x.about) +
    '</p><div class="tiles">' +
    x.tiles
      .map((t) => btn(t.target, t.glyph, title(t.popup), 'guide tone-' + t.tone, '<span>' + e(t.word) + '</span>'))
      .join('') +
    '</div></aside>'
  );
}
// The step's transformation of the expressions, under the step's own line at every step that builds or updates a circuit, drawn by the
// shared strip (circuit maintenance's js/sej-strip.js) with its words; every expression the step names opens from it.
// The repair agent's dock (circuit maintenance's js/dock.js), drawn beside the view when it's open from the top bar: one capability's
// repairs, or the estate's pattern cards. Each of its buttons is a target the beats name, as every press on this view is.
function dock() {
  const x = dockOf(d, s);
  if (!x) return '';
  const RW = d.engine.surface.agent.repair,
    h = {
      D: d.engine,
      W: RW,
      paint: (l, y) => paintOf(d, l, y),
      icon,
      btn: (t, _cmd, inner, cls = '') => '<button type="button" class="' + e(cls) + '" data-lc="' + e(t) + '">' + inner + '</button>',
      form: s.repair.form,
      rules: d.engine.repairRules,
      entries: d.engine.entries,
      chips: 6,
    };
  if (!x.estate) return dockHtmlOf(x.view, h);
  return '<aside class="ag-dock rp-dock" aria-label="' + e(RW.estate) + '"><header>' + icon(GL.panel) + '<div><b>' + e(RW.panel) + '</b><small>' + e(RW.ask) + '</small></div>' + h.btn('rp-close', null, icon(GL.close), 'tb icon-only') + '</header>' + estateHtmlOf(x.view, h) + '</aside>';
}
const stripOf = (view) => stripHtmlOf(view, { D: d.engine, W: d.engine.surface.panels.strip, paint: (l, t) => paintOf(d, l, t) });
// A part's piece of its capability's feature spec, revealed beside its SEJ and linked to it (circuit maintenance's linkedRevealHtmlOf).
const linked = (cap, part, html) =>
  linkedRevealHtmlOf(d.specs[cap] ? specOfPart(d.specs[cap], part) : null, html, { D: d.engine, W: d.engine.surface.panels.feature, paint: (l, x) => paintOf(d, l, x), icon });
function strip() {
  const z = v.strip;
  return z ? '<section class="lc-strip">' + stripOf(z.view) + btn('sej:' + z.work, GL.sej, F.stripAll) + '</section>' : '';
}
function workDetail(x, current) {
  const w = x.work,
    r = d.runs[s.run];
  const cp =
    w?.checkpoint ||
    (w?.resume && d.runs[w.resume.run].work.find((y) => y.checkpoint?.digest === w.resume.digest)?.checkpoint);
  if (cp)
    return (
      '<small class="turn">' +
      icon(GL.pin) +
      e(cp.conversation + ' · ' + F.turn + ' ' + cp.turn + ' · ' + cp.id + ' · ' + cp.operation) +
      '</small>'
    );
  if (w?.resolution)
    return (
      '<small class="turn">' +
      icon(GL.key) +
      e(w.resolution.actor + ' · ' + w.resolution.command + ' → ' + w.resolution.target) +
      '</small>'
    );
  if (!current || !r.answer || ![r.answer.producer, r.answer.observer].includes(x.key)) return '';
  return (
    '<span class="answer">' +
    d.answers[r.id].paragraphs
      .map(
        (p) =>
          '<span>' +
          e(p.text) +
          '</span>' +
          p.citations.map((c) => '<small>' + icon(GL.link) + e(c.word) + '</small>').join(''),
      )
      .join('') +
    '</span>'
  );
}
function estate() {
  const chips = v.estate.chips,
    ordered = [];
  function visit(parent) {
    for (const x of chips.filter((x) => x.parent === parent)) {
      ordered.push(x);
      visit(x.key);
    }
  }
  visit(null);
  return (
    '<div class="tree"><svg class="links" aria-hidden="true"><defs><marker id="lc-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0L7 3.5L0 7Z"/></marker></defs></svg>' +
    ordered
      .map((x) => {
        const p = providers.find((y) => y.capability === x.capability),
          current = x.key === s.through;
        const label = x.work?.word || x.capability,
          detail = x.work?.observed || u.request.promise;
        return (
          '<div data-key="' +
          e(x.key) +
          '" data-parent="' +
          e(x.parent || '') +
          '" style="--depth:' +
          x.depth +
          '">' +
          btn(
            'execution:' + x.key,
            null,
            label + ' · ' + detail,
            'branch ' + x.light + (current ? ' selected' : ''),
            blueprint(x.capability, true) +
              '<span><small>' +
              e(x.capability) +
              ' · ' +
              e(p ? mark(p).word : K.standings.add.word) +
              '</small><b>' +
              e(label) +
              '</b><span>' +
              e(detail) +
              '</span>' +
              workDetail(x, current) +
              '</span>',
          ) +
          '</div>'
        );
      })
      .join('') +
    '</div>'
  );
}
function boundary() {
  const steps = visible(d, s),
    last = steps.at(-1),
    outcome = endedRun(d, s) ? d.runs[s.run].end.outcome : null;
  const cp = v.estate.chips.find((x) => x.work?.checkpoint || x.work?.resume)?.work;
  const point = cp?.checkpoint || cp?.resume;
  const result = d.circuits[root].then.variants
    .map((x) =>
      btn(
        'part:variant:' + x.id,
        x.classification === 'failure' ? GL.alert : GL.checkCircle,
        x.id,
        x.id === outcome ? 'reached ' + (x.classification === 'failure' ? 'held' : 'done') : 'off',
      ),
    )
    .join('');
  return (
    '<div class="boundary">' +
    btn('part:given', GL.given, F.retained) +
    btn('part:event', GL.event, d.circuits[root].event.id) +
    '<div>' +
    result +
    '</div></div><div class="observation">' +
    icon(GL.eye) +
    '<span>' +
    e(last?.observed || W.empty.ready) +
    '</span>' +
    (point ? btn('checkpoint', GL.checkpoint, point.id || point.checkpoint) : '') +
    '</div>' +
    strip()
  );
}
function render(move = false) {
  animation++;
  v = viewOf(d, s);
  if (!active) return;
  const scroll = $('#lc .scroll')?.scrollTop || 0,
    left = $('#lc .drawing')?.scrollLeft || 0;
  const [c, states, ...rows] = v.canvas.rows;
  const status = endedRun(d, s) ? d.runs[s.run].end.outcome : W.top.simulation;
  const frame = s.frame
    ? '<div class="frame">' +
      btn('closeFrame', GL.close, A.close) +
      '<iframe title="' +
      e(openWord(W, s.frame)) +
      '" src="' +
      e(d.frames[s.frame] + '&theme=' + document.documentElement.dataset.theme) +
      '"></iframe></div>'
    : '';
  host.innerHTML =
    '<div class="bar">' +
    icon(GL.stages) +
    '<strong>' +
    e(W.rows.circuit.word) +
    '</strong><small>' +
    e(W.top.simulation) +
    ' · ' +
    e(numbered(W, u.subject)) +
    '</small>' +
    tool('find', GL.find, W.top.find) +
    tool('address', GL.address, W.top.address) +
    tool('keys', GL.keys, A.keys) +
    tool('save', GL.save, A.save) +
    tool('theme', GL.theme, W.top.theme) +
    btn('top:agent', GL.agent, d.engine.surface.agent.repair.open, s.repair?.open ? 'selected' : '') +
    '</div><div class="scroll"><header><b>' +
    e(s.cap) +
    '</b><em>' +
    e(status) +
    '</em>' +
    btn('home', GL.home, A.back) +
    btn('estate', GL.estate, A.estate, s.estate ? 'selected' : '') +
    tool('trial:' + s.cap, GL.trial, A.trial) +
    tool('minus', GL.minus, A.zoomOut) +
    tool('plus', GL.plus, A.zoomIn) +
    tool('fit', GL.fit, A.fit) +
    tool('expand', GL.expand, A.expand) +
    (s.cap === root && !s.estate ? btn('full', GL.full, full ? A.overview : A.full) : '') +
    '</header>' +
    (s.cap === root ? boundary() : '') +
    '<div class="drawing ' +
    (expanded ? 'expanded ' : '') +
    (s.estate ? 'invocations' : s.cap === root && !full ? 'folded' : '') +
    '" ' +
    (s.cap === root && !s.estate ? 'data-row="circuit"' : '') +
    '>' +
    (s.estate ? estate() : blueprint(s.cap)) +
    '</div>' +
    row(states) +
    lens() +
    rows.map(row).join('') +
    '</div>' +
    dock() +
    frame;
  const svg = $('#lc .drawing>.bp');
  if (svg) svg.style.width = zoom * 100 + '%';
  const tree = host.querySelector('.tree');
  if (tree) connect(tree);
  $('#lc .scroll').scrollTop = move ? 0 : scroll;
  $('#lc .drawing').scrollLeft = left;
  if (follow && tree && (move || !v.dialog)) {
    const current = tree.querySelector('.selected');
    if (current) current.scrollIntoView({ block: 'nearest' });
  }
  for (const op of host.querySelectorAll('.folded .k-operation')) {
    const id = op.dataset.t.split(':')[1];
    op.dataset.light = c.chips.find((x) => x.id === id).light;
  }
  history.replaceState(null, '', address());
  showModal();
  panels();
  sync();
  host.dataset.view = 'sha256:' + sha256(JSON.stringify(v));
  const frameNode = host.querySelector('iframe');
  if (frameNode)
    frameNode.addEventListener('load', () => {
      const doc = frameNode.contentDocument;
      const focus = () => {
        const bar = doc.querySelector('.player');
        if (!bar) return;
        bar.style.display = 'none';
        doc.body.classList.remove('has-player');
        const quote = doc.querySelector('blockquote cite');
        if (quote) quote.scrollIntoView({ block: 'center' });
        observer.disconnect();
      };
      const observer = new MutationObserver(focus);
      observer.observe(doc.documentElement, { subtree: true, childList: true });
      focus();
    });
  if (move && (laneOf() || s.open.startsWith('execution:') || s.open.startsWith('component:')))
    host.querySelector('aside').scrollIntoView({ block: 'start' });
}
function travel() {
  const svg = $('#lc .drawing>.bp'),
    last = visible(d, s).at(-1);
  if (!svg || !last || s.cap !== root || s.frame || s.modal) return;
  const wire = (a, b) => svg.querySelector('[data-from="' + a + '"][data-to="' + b + '"]');
  // The stage's own wires and its providers' that the drawing draws: a provider two stages share is wired from one slot.
  let edges = v.circuit.route.filter(
    (x) =>
      (x.from === 'operation:' + last.stage ||
        x.to === 'operation:' + last.stage ||
        [x.from, x.to].some((t) => last.calls.some((p) => t === 'provider:' + p))) &&
      (wire(x.from, x.to) || wire(x.to, x.from)),
  );
  if (!full && s.open.startsWith('stage:') && s.open.slice(6) !== last.stage) return;
  if (!edges.length) return;
  const op = svg.querySelector('[data-t="operation:' + last.stage + '"]'),
    original = op?.getAttribute('class');
  op?.classList.add('lt-current');
  const token = animation,
    dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('r', '10');
  dot.setAttribute('fill', 'var(--gold)');
  dot.style.filter = 'drop-shadow(0 0 6px var(--gold))';
  svg.append(dot);
  let start;
  function tick(now) {
    if (token !== animation) return;
    start ??= now;
    const progress = ((now - start) * hooks.speed) / d.look.run.call,
      i = Math.floor(progress),
      edge = edges[i];
    if (!edge) {
      dot.remove();
      if (original) op.setAttribute('class', original);
      return;
    }
    const forward = wire(edge.from, edge.to),
      path = forward || wire(edge.to, edge.from);
    op?.classList.toggle('lt-busy', i > 0);
    path.classList.add('w-lit');
    const t = progress - i,
      pt = path.getPointAtLength(path.getTotalLength() * (forward ? t : 1 - t));
    if (follow && full) {
      const area = svg.parentElement,
        scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
      area.scrollLeft = pt.x * scale - area.clientWidth / 2;
      area.scrollTop = pt.y * scale - area.clientHeight / 2;
    }
    dot.setAttribute('cx', pt.x);
    dot.setAttribute('cy', pt.y);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
function go(at) {
  seek(d, s, at);
  s.estate = B[s.at - 1]?.display === 'estate';
  render(true);
}
function modal(title, body) {
  dialog.innerHTML = '<header><strong>' + e(title) + '</strong>' + tool('dismiss', GL.close, A.close) + '</header>' + body;
  // Beside the scene player a dialog opens without making the rest inert, so the player's bar stays in reach.
  if (!dialog.open) player ? dialog.show() : dialog.showModal();
}
function showModal() {
  const m = s.modal,
    z = v.dialog;
  if (!m) {
    dialog.close();
    return;
  }
  if (z?.is === 'sej') {
    modal(F.sej + ' · ' + z.word, z.sources.map((x) => btn('frame:' + x, GL.frame, openWord(W, x))).join('') + linked(z.reveal.cap, z.reveal.part, stripOf(z.view)));
    return;
  }
  // The spec authoring begins from: its Gherkin in colour beside its outline, then the SEJ scaffolded from it and the circuit that SEJ draws.
  if (z?.is === 'spec') {
    const doc = circuitDocOfSej(z.scaffold, { derives: d.engine.sej.derives });
    modal(
      F.spec + ' · ' + z.cap,
      '<div class="lc-spec"><ol class="lc-outline" aria-label="' + e(F.outline) + '">' + z.outline.map((x) => '<li style="margin-left:' + x.depth + 'em">' + e(x.title) + '</li>').join('') + '</ol>' +
        codeOf(d, z.gherkin, 'gherkin') + '</div><h3>' + e(F.scaffold) + '</h3>' +
        drawCircuit(layoutCircuit(doc, [], d.engine.look.layout, { edit: false, kernels: d.engine.kernels }), { D: d.engine, c: doc, cap: z.cap, mini: false, lights: new Map(), models: [] }) +
        codeOf(d, z.scaffold),
    );
    return;
  }
  if (z?.is === 'fixtures') {
    const W2 = d.engine.surface.panels.fixture;
    modal(F.fixtures + ' · ' + z.word, '<p>' + e(W2.about) + '</p><p class="fx-synthetic">' + icon(d.engine.sej.fixture.glyphs.fixture) + e(F.fixturesSynthetic) + '</p>' + z.runs.map((x) => fixtureHtmlOf(x.run, { D: d.engine, W: W2, paint: (l, y) => paintOf(d, l, y), icon, kernels: d.engine.kernels.kernels })).join(''));
    return;
  }
  if (z?.is === 'decision') {
    modal(
      z.question,
      btn('act:wrong', GL.wrong, z.wrong) +
        btn('act:right', GL.right, z.right) +
        (z.reason
          ? '<p>' +
            e(s.choice === 'right' ? W.toasts.right : W.toasts.refused) +
            ' ' +
            e(z.reason) +
            '</p>' +
            (s.choice === 'right' ? btn('act:resume', GL.resume, A.resume, 'primary') : '')
          : ''),
    );
    return;
  }
  if (z?.is === 'receipt') {
    modal(
      z.receipt,
      facts(
        [
          ['run', z.run],
          ['stage', z.stage],
          ['basis', z.basis.source],
          ['observed', visible(d, s).find((x) => x.receipt?.id === z.id).observed],
          ...Object.entries(
            d.runs[z.run]?.work.find(
              (w) => w.resolution && d.runs[z.run].stages.find((x) => x.receipt?.id === z.id)?.invoked.includes(w.key),
            )?.resolution || {},
          ),
          ['digest', z.digest],
        ].map(([k, value]) => ({ word: F[k], value, glyph: GL.receipt })),
      ) + (z.previous ? btn('receipt:' + z.previous, GL.history, F.previous + ' · ' + z.previous) : e(W.empty.previous)),
    );
    return;
  }
  if (m.startsWith('detail:')) {
    const t = v.lens.tiles.find((x) => x.target === m);
    modal(t.word, facts(t.popup.facts));
    return;
  }
  if (m === 'find') {
    modal(W.top.find, '<input id="lc-query" autofocus><div id="matches"></div>');
    search('');
    $('#lc-query').focus();
    return;
  }
  if (m === 'keys') {
    modal(
      A.keys,
      '<p>Space · ' +
        P.play +
        ' / ' +
        P.pause +
        '</p>← → · ' +
        P.prev +
        ' / ' +
        P.next +
        '<p>R · ' +
        P.restart +
        '</p>C · ' +
        P.captions +
        '<p>Ctrl K · ' +
        W.top.find +
        '</p>Esc · ' +
        A.close,
    );
    return;
  }
  if (m === 'trial') {
    modal(
      A.trial + ' · ' + editor.id,
      editOf(d, 'json', editor.text, 'aria-label="' + e(A.trial) + '"') +
        '<p role="status">' +
        e(notice) +
        '</p>' +
        btn('store', GL.store, A.store, 'primary') +
        btn('reset', GL.reset, A.reset),
    );
    return;
  }
  if (m === 'part') {
    modal(s.part.title, /^(operation|variant|provider|field):|^event$/.test(s.part.title) ? linked(s.cap, s.part.title, codeOf(d, s.part.value)) : codeOf(d, s.part.value));
    return;
  }
  if (m === 'notice') modal(W.top.simulation, '<p>' + e(notice) + '</p>');
}
function search(query) {
  $('#matches').innerHTML = [
    ...v.canvas.rows.flatMap((r) => r.chips),
    ...providers.map((p) => ({ target: 'capability:' + p.capability, word: p.capability, glyph: mark(p).glyph })),
  ]
    .filter((x) => x.word.toLowerCase().includes(query.toLowerCase()))
    .map((x) => btn(x.target, x.glyph, x.word))
    .join('');
}
function part(t) {
  const [kind, id] = t.split(':'),
    c = d.circuits[s.cap],
    op = c.operations.find((o) => o.name === id || o.slot === id);
  if (s.cap === root && op) return act('stage:' + op.name);
  if (s.cap === root && kind === 'variant' && L.selects[id]) return act('opsej:' + id);
  if (kind === 'provider' && providers.some((p) => p.capability === id)) return act('capability:' + id);
  // A binding is kept as JSON text; it's shown parsed, so its expressions read in colour and never as an escaped string.
  const parsed = (x) => {
    try {
      return { ...x, binding: JSON.parse(x.binding) };
    } catch {
      return x;
    }
  };
  const value =
    (op && parsed(op)) ||
    c.providers.find((p) => p.id === id) ||
    c.given.fields.find((x) => x.name === id) ||
    c.then.variants.find((x) => x.id === id) ||
    c[kind] ||
    c;
  s.part = { title: t, value };
  s.modal = 'part';
  render();
}
async function act(t) {
  // Your turn: the part the player cued does what the replay does, and the scene goes on.
  if (hooks.onDispatch) {
    dispatch(t);
    return hooks.onDispatch(t);
  }
  if (t === 'play') return startPlayer(0, true);
  if (t === 'act:resume') {
    const k = B.findIndex((b) => b.do.some((a) => a.click === t));
    return player ? player.jump(k) : go(k + 1);
  }
  if (t === 'theme') {
    const r = document.documentElement;
    r.dataset.theme = r.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('cm-theme', r.dataset.theme);
  } else if (t === 'estate') s.estate = !s.estate;
  else if (t === 'full') {
    full = !full;
    zoom = 1;
  } else if (t.startsWith('part:')) return part(t.slice(5));
  else if (t === 'checkpoint') {
    const w = v.estate.chips.find((x) => x.work?.checkpoint || x.work?.resume)?.work;
    const cp =
      w?.checkpoint || d.runs[w.resume.run].work.find((y) => y.checkpoint?.digest === w.resume.digest).checkpoint;
    s.part = { title: F.checkpoint, value: cp };
    s.modal = 'part';
  } else if (t.startsWith('context:')) {
    const [, id, i] = t.split(':'),
      x = L.foundations.find((f) => f.id === id).context[i];
    s.part = { title: x.word, value: x };
    s.modal = 'part';
  } else if (t === 'home') {
    s.cap = root;
    s.estate = false;
    s.open = 'use:' + u.id;
  } else if (t === 'plus' || t === 'minus') {
    zoom = Math.max(
      1,
      (host.querySelector('.drawing>.bp')?.getBoundingClientRect().width / host.querySelector('.drawing').clientWidth ||
        zoom) * (t === 'plus' ? 1.4 : 1 / 1.4),
    );
    follow = false;
  } else if (t === 'fit') {
    zoom = 1;
    follow = false;
  } else if (t === 'expand') expanded = !expanded;
  else if (t === 'closeFrame') s.frame = null;
  else if (t === 'dismiss') s.modal = null;
  else if (t === 'address') {
    notice = address().href;
    try {
      await navigator.clipboard.writeText(notice);
      notice = W.toasts.copied;
    } catch {}
    s.modal = 'notice';
  } else if (t === 'save') {
    const steps = visible(d, s),
      r = d.runs[s.run],
      ended = endedRun(d, s);
    const out = {
      simulation: true,
      request: u.request,
      subject: u.subject,
      run: r.id,
      scenarioDigest: r.digest,
      circuit: d.circuits[root].source.definition,
      follows: r.follows,
      steps,
      executions: v.estate.chips,
      states: steps.flatMap((x) => (x.receipt?.proves ? [x.receipt.proves] : [])),
      obligations: ended ? r.end.obligations : [],
      outcome: ended ? r.end.outcome : null,
    };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    a.download = r.id + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } else if (t.startsWith('trial:') || t === 'reset') {
    const id = t === 'reset' ? editor.id : t.slice(6),
      saved = t !== 'reset' && sessionStorage.getItem('lc:' + id);
    editor = { id, text: saved || JSON.stringify(d.circuits[id], null, 2) };
    notice = saved ? W.empty.draft : W.empty.original;
    s.modal = 'trial';
  } else if (t === 'store') {
    try {
      validation ??= (await import('./validate-circuit.js')).default;
      const doc = JSON.parse(editor.text);
      if (!validation(doc)) throw Error(validation.errors.map((x) => x.instancePath + ' ' + x.message).join('\n'));
      for (const op of doc.operations) {
        if (op.slot && !doc.slots.some((x) => x.id === op.slot)) throw Error(op.slot);
        for (const id of [op.calls, op.provider]) if (id && !doc.providers.some((x) => x.id === id)) throw Error(id);
      }
      const digest = 'sha256:' + sha256(JSON.stringify(doc));
      sessionStorage.setItem('lc:' + editor.id, JSON.stringify(doc, null, 2));
      notice = W.toasts.stored + ' ' + digest;
    } catch (err) {
      notice = W.toasts.invalid + ' ' + err.message;
    }
    dialog.querySelector('[role=status]').textContent = notice;
    return;
  } else if (['keys', 'find'].includes(t) || /^(receipt|detail|sej|opsej|spec|fixtures):/.test(t)) s.modal = t;
  else {
    if (t.startsWith('use:') && t.slice(4) !== u.id && d.scenes[t.slice(4)]) {
      full = false;
      follow = true;
      zoom = 1;
      useCase(t.slice(4));
      s.estate = false;
      return startPlayer(0, false);
    }
    select(d, s, t);
    if (t.startsWith('state:')) {
      const proof = visible(d, s).find((x) => x.receipt?.proves === t.slice(6));
      if (proof) s.modal = 'receipt:' + proof.receipt.id;
    }
    if (t.startsWith('capability:')) {
      s.estate = false;
      if (!d.circuits[t.slice(11)]) s.cap = root;
    }
  }
  render(/^(stage|state|foundation|component|capability|execution|use):/.test(t));
}
document.addEventListener(
  'click',
  (ev) => {
    const el = ev.target.closest('button,[data-t]');
    if (!el) return;
    if (el.id === 'lc-tab') {
      active = true;
      sync();
      render();
      if (!player) startPlayer(s.at, false);
      return;
    }
    if (!active) return;
    if (host.contains(el) || dialog.contains(el)) {
      ev.stopImmediatePropagation();
      // Your turn: only the part the player cued answers.
      if (hooks.guard && !hooks.guard(targetOf(el))) return;
      if (el.dataset.lc) act(el.dataset.lc);
      else if (el.dataset.t && !el.matches('[data-form]')) part(el.dataset.t);
      return;
    }
    if (el.closest('#app') && !el.matches('[data-t="top:theme"]')) {
      active = false;
      player?.leave();
      sync();
      history.replaceState(null, '', address());
    }
  },
  true,
);
// The words a person writes for a repair, kept as they type.
host.addEventListener('input', (ev) => {
  if (ev.target.matches('[data-form]')) typeIn(d, s, 'input:' + ev.target.dataset.form, ev.target.value);
});
dialog.addEventListener('cancel', () => {
  s.modal = null;
});
dialog.addEventListener('input', (ev) => {
  if (ev.target.id === 'lc-query') search(ev.target.value);
  else if (ev.target.matches('textarea')) {
    editor.text = ev.target.value;
    dialog.querySelector('.ca-edit-paint code').innerHTML = paintOf(d, 'json', editor.text).replace(
      /^<code[^>]*>|<\/code>$/g,
      '',
    );
    dialog.querySelector('[role=status]').textContent = W.empty.draft;
  }
});
window.addEventListener(
  'keydown',
  (ev) => {
    if (!active) return;
    ev.stopImmediatePropagation();
    if (ev.target.matches('input,textarea,select')) return;
    if (ev.key === 'Escape' && s.frame) act('closeFrame');
    if (ev.key === 'Escape' && dialog.open && !dialog.matches(':modal')) act('dismiss');
    if (dialog.open && dialog.matches(':modal')) return;
    if (ev.ctrlKey && ev.key.toLowerCase() === 'k') {
      ev.preventDefault();
      return act('find');
    }
    if (player && !(ev.key === ' ' && ev.target.closest('button')) && player.key(ev)) return;
    if (ev.key === 'Enter' && ev.target.closest('.drawing [data-t]')) part(ev.target.closest('[data-t]').dataset.t);
  },
  true,
);
const tip = document.createElement('div');
tip.id = 'lc-tip';
tip.hidden = true;
document.body.append(tip);
for (const event of ['pointerover', 'focusin'])
  host.addEventListener(event, (ev) => {
    const el = ev.target.closest('.guide,.provider,.branch');
    if (!el) return;
    tip.textContent = el.title;
    tip.hidden = false;
    const r = el.getBoundingClientRect();
    tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 8, r.left)) + 'px';
    tip.style.top =
      (r.bottom + tip.offsetHeight < innerHeight ? r.bottom + 6 : Math.max(5, r.top - tip.offsetHeight - 6)) + 'px';
  });
for (const event of ['pointerout', 'focusout', 'click', 'scroll'])
  host.addEventListener(
    event,
    () => {
      tip.hidden = true;
    },
    true,
  );
host.addEventListener(
  'wheel',
  (ev) => {
    if (ev.target.closest('.drawing')) follow = false;
  },
  { passive: true },
);
// The scene opens in the player where the address says: playing when it names a scene, unless play=0 holds it.
if (active) startPlayer(s.at, q.has('scene') && q.get('play') !== '0');
if (
  q.get('openPart') &&
  [
    ...viewOf(d, s).canvas.rows.flatMap((r) => r.chips.map((x) => x.target)),
    ...providers.map((p) => 'capability:' + p.capability),
  ].includes(q.get('openPart')) &&
  !s.frame &&
  !s.modal
)
  select(d, s, q.get('openPart'));
render();
