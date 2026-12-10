// Extend the catalogue's own view bar on the review server. Keep its app mounted.
import '../../api-catalogue-maintenance/js/prototype.js';
import { layoutCircuit } from '../../circuit-maintenance/js/layout.js';
import { drawCircuit, esc as e } from '../../circuit-maintenance/js/draw.js';
import { icon } from '../../circuit-maintenance/js/lens.js';
import { editOf, paintOf, codeOf } from '../../coding-agent/js/syntax.js';
import { sha256 } from '../../api-catalogue-maintenance/js/sha256.js';
import { initial, main, seek, select, visible, viewOf, beatsOf } from './view.js';
const d = await fetch(new URL('../lifecycle.json', import.meta.url)).then((r) => r.json()),
  W = d.surface,
  L = d.lifecycle,
  K = d.kinds,
  A = W.verbs,
  F = W.lens,
  P = W.player,
  B = beatsOf(d),
  u = d.uses.uses[0],
  root = main(d),
  s = initial(d),
  q = new URLSearchParams(location.search);
const $ = (x) => document.querySelector(x),
  host = document.createElement('section'),
  dialog = document.createElement('dialog');
host.id = 'lc';
dialog.id = 'lc-dialog';
document.body.append(host, dialog);
let active = q.get('view') === 'lifecycle',
  v,
  timer,
  zoom = 1,
  follow = true,
  expanded = false,
  editor,
  validation,
  notice = '',
  animation = 0;
s.captions = localStorage.getItem('lc-captions') !== 'off';
seek(d, s, Number(q.get('step')) || 0);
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
const providers = L.foundations.flatMap((f) => f.providers);
const layout = (id) => layoutCircuit(d.circuits[id], [], d.engine.look.layout, { edit: false });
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
        for (const p of x.calls) lights.set('provider:' + p, 'lt-via');
      }
    }
    if (steps.length === d.runs[s.run].stages.length && !s.resuming) {
      const outcome = d.runs[s.run].end.outcome,
        cls = outcome === 'HELD' ? 'lt-out-fail' : 'lt-out-ok';
      lights.set('then', cls);
      lights.set('variant:' + outcome, cls);
      lights.set('event', outcome === 'HELD' ? 'lt-fail' : 'lt-ok');
    }
  }
  const svg = drawCircuit(layouts.get(id), {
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
      '<span class="crumb here lc-crumb">' + icon('stages') + e(W.top.trail.at(-1)) + '</span>',
    );
  if (!$('#lc-tab'))
    anchor.insertAdjacentHTML(
      'afterend',
      '<button id="lc-tab" class="seg-b">' + icon('stages') + '<span>' + e(W.top.trail.at(-1)) + '</span></button>',
    );
  $('#lc-tab').classList.toggle('on', active);
  document.body.classList.toggle('lc-active', active);
  host.hidden = !active;
  if (active && innerWidth <= 700 && $('#lc-tab').getBoundingClientRect().right > innerWidth)
    $('.viewbar').scrollLeft = $('#lc-tab').offsetLeft - innerWidth / 2;
  if (active) host.style.top = $('.viewbar').getBoundingClientRect().bottom + 'px';
}
new MutationObserver(sync).observe($('#app'), { childList: true, subtree: true });
window.addEventListener('resize', sync);
sync();
function address() {
  const url = new URL(location.href);
  if (active) {
    url.searchParams.set('view', 'lifecycle');
    url.searchParams.set('step', s.at);
    url.searchParams.set('openPart', s.open);
  } else {
    for (const k of ['view', 'step', 'openPart']) url.searchParams.delete(k);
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
    .map((x) =>
      btn(
        x.target,
        x.glyph,
        title(x.popup),
        'guide ' + x.light + (s.open === x.target ? ' selected' : ''),
        '<span>' + e(x.word) + '</span>' + (x.count ? '<small>' + x.count + '</small>' : ''),
      ),
    )
    .join('');
  let more = '';
  if (r.id === 'foundations') {
    const lanes = laneOf()
      ? [laneOf()]
      : L.foundations.filter((f) => r.chips.find((x) => x.id === f.id).light !== 'off');
    more =
      '<div class="shelf">' +
      lanes
        .flatMap((f) =>
          f.providers.map((p) =>
            btn(
              'capability:' + p.capability,
              mark(p).glyph,
              p.capability + ' · ' + mark(p).word + ' · ' + p.does,
              'provider tone-' + mark(p).tone + (s.open === 'capability:' + p.capability ? ' selected' : ''),
              '<b>' +
                e(p.capability) +
                '</b>' +
                (p.circuit
                  ? blueprint(p.capability, true)
                  : '<div class="need">' + icon(f.glyph) + e(mark(p).word) + '</div>') +
                '<small>' +
                e(f.word) +
                ' · ' +
                e(mark(p).word) +
                '</small>',
            ),
          ),
        )
        .join('') +
      '</div>';
  }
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
      .map((t) =>
        btn(
          t.target,
          t.glyph,
          title(t.popup),
          'guide tone-' + t.tone,
          '<span>' + e(t.word) + '<small>' + e(t.value) + '</small></span>',
        ),
      )
      .join('') +
    '</div></aside>'
  );
}
function estate() {
  return (
    '<div class="tree">' +
    v.estate.chips
      .map(
        (x) =>
          '<div>' +
          (x.parent ? '<small>' + e(v.estate.chips.find((y) => y.key === x.parent).capability) + ' →</small>' : '') +
          btn(
            'capability:' + x.capability,
            null,
            x.capability,
            'branch ' + x.light,
            blueprint(x.capability, true) + '<b>' + e(x.capability) + '</b>',
          ) +
          '</div>',
      )
      .join('') +
    '</div>'
  );
}
function player() {
  const p = v.player;
  return (
    '<footer>' +
    (p.captions
      ? '<div class="caption"><b>' + e(p.chapters.find((c) => c.id === p.chapter).title) + '</b> ' + e(p.say) + '</div>'
      : '') +
    '<div class="controls">' +
    tool('restart', 'restart', P.restart) +
    tool('prev', 'step-back', P.back) +
    tool('toggle', s.playing ? 'pause' : 'play', s.playing ? P.pause : P.play) +
    tool('next', 'step-fwd', P.forward) +
    '<input aria-label="' +
    P.step +
    '" type="range" min="0" max="' +
    p.of +
    '" value="' +
    s.at +
    '"><small>' +
    s.at +
    ' / ' +
    p.of +
    '</small><select aria-label="' +
    P.speed +
    '">' +
    d.look.player.speeds
      .map((n) => '<option ' + (s.speed === n ? 'selected' : '') + ' value="' + n + '">' + n + '×</option>')
      .join('') +
    '</select>' +
    tool('captions', s.captions ? 'eye' : 'eye-off', s.captions ? P.captionsOff : P.captionsOn) +
    btn('your', 'pointer', P.yourTurn, s.yourTurn ? 'selected' : '') +
    '</div></footer>'
  );
}
function render(move = false) {
  clearTimeout(timer);
  animation++;
  v = viewOf(d, s);
  if (!active) return;
  const scroll = $('#lc .scroll')?.scrollTop || 0,
    left = $('#lc .drawing')?.scrollLeft || 0,
    shelf = $('#lc .shelf')?.scrollLeft || 0;
  const [c, states, ...rows] = v.canvas.rows;
  const status = s.finished
    ? d.runs[s.run].end.outcome
    : s.resuming
      ? W.empty.pending
      : s.limit === d.runs[s.run].stages.length
        ? d.runs[s.run].end.outcome
        : W.top.simulation;
  const frame = s.frame
    ? '<div class="frame">' +
      btn('closeFrame', 'x', A.close) +
      '<iframe title="' +
      e(A.open) +
      '" src="' +
      e(d.frames[s.frame] + '&theme=' + document.documentElement.dataset.theme) +
      '"></iframe></div>'
    : '';
  host.innerHTML =
    '<div class="bar">' +
    icon('stages') +
    '<strong>' +
    e(W.rows.circuit.word) +
    '</strong><small>' +
    e(W.top.simulation) +
    ' · ' +
    e(F.generation) +
    ' ' +
    u.subject.revision +
    '</small>' +
    tool('find', 'search', W.top.find) +
    tool('address', 'link', W.top.address) +
    tool('keys', 'keyboard', A.keys) +
    tool('save', 'download', A.save) +
    tool('theme', 'eye', W.top.theme) +
    '</div><div class="scroll"><header><b>' +
    e(s.cap) +
    '</b><em>' +
    e(status) +
    '</em>' +
    btn('home', 'stages', A.back) +
    btn('estate', 'network', A.estate, s.estate ? 'selected' : '') +
    tool('trial:' + s.cap, 'flask', A.trial) +
    tool('minus', 'zoom-out', A.zoomOut) +
    tool('plus', 'zoom-in', A.zoomIn) +
    tool('fit', 'fit', A.fit) +
    tool('expand', 'expand', A.expand) +
    '</header><div class="drawing ' +
    (expanded ? 'expanded' : '') +
    '">' +
    (s.estate ? estate() : blueprint(s.cap)) +
    '</div>' +
    (s.cap === root ? row(c) : '') +
    row(states) +
    lens() +
    rows.map(row).join('') +
    '</div>' +
    frame +
    player();
  const svg = $('#lc .drawing>.bp');
  if (svg) {
    const tracking = follow && v.circuit.at && s.cap === root;
    svg.style.width = tracking
      ? Math.max(svg.parentElement.clientWidth, layouts.get(s.cap).w * 0.74) + 'px'
      : zoom * 100 + '%';
  }
  $('#lc .scroll').scrollTop = move ? 0 : scroll;
  $('#lc .drawing').scrollLeft = left;
  $('#lc .shelf').scrollLeft = shelf;
  if (follow && svg) {
    const here = svg.querySelector('[data-t="operation:' + v.circuit.at + '"]');
    if (here) {
      const box = here.getBoundingClientRect(),
        area = svg.parentElement,
        r = area.getBoundingClientRect();
      area.scrollLeft += box.left - r.left + (box.width - r.width) / 2;
      area.scrollTop += box.top - r.top + (box.height - r.height) / 2;
    }
  }
  history.replaceState(null, '', address());
  showModal();
  sync();
  host.dataset.view = 'sha256:' + sha256(JSON.stringify(v));
  host.style.setProperty('--footer', host.querySelector('footer').offsetHeight + 'px');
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
  if (move && s.playing && B[s.at - 1]?.do.some((a) => /^(stage|state):|^act:resume$/.test(a.click))) travel();
  const selected = host.querySelector('[data-row=circuit] [data-lc="stage:' + v.circuit.at + '"]');
  if (selected && follow)
    selected.parentElement.scrollLeft = selected.offsetLeft - selected.parentElement.clientWidth / 2;
  if (move && laneOf()) host.querySelector('aside').scrollIntoView({ block: 'start' });
  if (s.playing) {
    if (s.at >= B.length || (s.yourTurn && s.modal === 'decision')) {
      s.playing = false;
      $(' #lc footer').outerHTML = player();
    } else timer = setTimeout(() => go(s.at + 1, true), d.look.player.beat / s.speed);
  }
}
function travel() {
  const svg = $('#lc .drawing>.bp'),
    last = visible(d, s).at(-1);
  if (!svg || !last || s.cap !== root || s.frame || s.modal) return;
  let edges = v.circuit.route.filter(
    (x) =>
      x.from === 'operation:' + last.stage ||
      x.to === 'operation:' + last.stage ||
      [x.from, x.to].some((t) => last.calls.some((p) => t === 'provider:' + p)),
  );
  if (s.finished) edges = edges.slice(-4);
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
    const progress = ((now - start) * s.speed) / d.look.run.call,
      i = Math.floor(progress),
      edge = edges[i];
    if (!edge) {
      dot.remove();
      if (original) op.setAttribute('class', original);
      return;
    }
    const wire = (a, b) => svg.querySelector('[data-from="' + a + '"][data-to="' + b + '"]'),
      forward = wire(edge.from, edge.to),
      path = forward || wire(edge.to, edge.from);
    if (!path) throw Error('Missing wire ' + edge.from + ' ' + edge.to);
    op?.classList.toggle('lt-busy', i > 0);
    path.classList.add('w-lit');
    const t = progress - i,
      pt = path.getPointAtLength(path.getTotalLength() * (forward ? t : 1 - t));
    if (follow) {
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
function go(at, play = false) {
  s.playing = play;
  seek(d, s, at);
  render(true);
}
function modal(title, body) {
  dialog.innerHTML = '<header><strong>' + e(title) + '</strong>' + tool('dismiss', 'x', A.close) + '</header>' + body;
  if (!dialog.open) dialog.showModal();
}
function showModal() {
  const m = s.modal,
    z = v.dialog;
  if (!m) {
    dialog.close();
    return;
  }
  if (z?.is === 'decision') {
    modal(
      z.question,
      btn('act:wrong', 'revision', z.wrong) +
        btn('act:right', 'resume', z.right) +
        (z.reason
          ? '<p>' +
            e(s.choice === 'right' ? W.toasts.right : W.toasts.refused) +
            ' ' +
            e(z.reason) +
            '</p>' +
            (s.choice === 'right' ? btn('act:resume', 'resume', A.resume, 'primary') : '')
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
          ['observed', d.runs[z.run].stages.find((x) => x.stage === z.stage).observed],
          ['digest', z.digest],
        ].map(([k, value]) => ({ word: F[k], value, glyph: 'receipt' })),
      ) + (z.previous ? btn('receipt:' + z.previous, 'history', F.previous + ' · ' + z.previous) : e(W.empty.previous)),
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
        P.step +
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
        btn('store', 'check', A.store, 'primary') +
        btn('reset', 'undo', A.reset),
    );
    return;
  }
  if (m === 'part') {
    modal(s.part.title, codeOf(d, s.part.value));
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
  if (kind === 'provider' && providers.some((p) => p.capability === id)) return act('capability:' + id);
  const value =
    op ||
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
  if (t === 'toggle' || t === 'play') {
    if (t === 'play' || s.at === B.length) return go(1, true);
    s.playing = !s.playing;
    if (s.playing && !s.at) return go(1, true);
    return render();
  }
  if (t === 'restart') {
    follow = true;
    zoom = 1;
    s.estate = false;
  }
  if (t === 'next' || t === 'prev' || t === 'restart') return go(t === 'restart' ? 0 : s.at + (t === 'next' ? 1 : -1));
  if (t === 'act:resume') return go(B.findIndex((b) => b.do.some((a) => a.click === t)) + 1);
  s.playing = false;
  if (t === 'captions') {
    s.captions = !s.captions;
    localStorage.setItem('lc-captions', s.captions ? 'on' : 'off');
  } else if (t === 'your') {
    s.yourTurn = !s.yourTurn;
    if (s.yourTurn && !s.at) return go(1);
  } else if (t === 'theme') {
    const r = document.documentElement;
    r.dataset.theme = r.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('cm-theme', r.dataset.theme);
  } else if (t === 'estate') s.estate = !s.estate;
  else if (t === 'home') {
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
      ended = s.finished || (!s.resuming && s.limit === r.stages.length);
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
      states: steps.flatMap((x) => (x.receipt ? [x.receipt.proves] : [])),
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
  } else if (['keys', 'find'].includes(t) || /^(receipt|detail):/.test(t)) s.modal = t;
  else {
    if (s.yourTurn && B[s.at]?.do.some((a) => a.click === t)) return go(s.at + 1);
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
  render(/^(stage|state|foundation|component|capability|use):/.test(t));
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
      return;
    }
    if (!active) return;
    if (host.contains(el) || dialog.contains(el)) {
      ev.stopImmediatePropagation();
      if (el.dataset.lc) act(el.dataset.lc);
      else if (el.dataset.t) part(el.dataset.t);
      return;
    }
    if (el.closest('#app') && !el.matches('[data-t="top:theme"]')) {
      active = false;
      s.playing = false;
      clearTimeout(timer);
      sync();
      history.replaceState(null, '', address());
    }
  },
  true,
);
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
host.addEventListener('input', (ev) => {
  if (ev.target.type === 'range') go(+ev.target.value);
  if (ev.target.matches('select')) {
    s.speed = +ev.target.value;
    render();
  }
});
window.addEventListener(
  'keydown',
  (ev) => {
    if (!active) return;
    ev.stopImmediatePropagation();
    if (ev.target.matches('input,textarea,select')) return;
    if (ev.key === 'Escape' && s.frame) act('closeFrame');
    if (dialog.open) return;
    const t =
      ev.ctrlKey && ev.key.toLowerCase() === 'k'
        ? 'find'
        : { ' ': 'toggle', ArrowRight: 'next', ArrowLeft: 'prev', Home: 'restart' }[ev.key];
    if (t && !(ev.key === ' ' && ev.target.closest('button'))) {
      ev.preventDefault();
      act(t);
    }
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
