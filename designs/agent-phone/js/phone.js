// @ts-check
/**
 * A phone playing one scene (data/scenes/<id>.json) in its channel's own look (data/channels.json): Messages, WhatsApp or a call. The scene's beats
 * play in order: messages, replies drawn as UI (js/blocks.js), updates to a reply already sent, votes, lines of a call, and the person's own turns,
 * where the phone waits for a tap on the reply's own control. Text only draws each reply as the plain text it carries for channels that can't draw
 * it. through(id) draws the scene up to a beat at once (the review page); play() plays it (the prototype).
 */
import { h, glyph, sleep } from './dom.js';
import { fill, factsOf, blocksOf } from './facts.js';
import { onTheme, paint } from './theme.js';
import { KINDS } from './blocks.js';

const mmss = (/** @type {string} */ t) => { const [m, s] = t.split(':').map(Number); return m * 60 + s; };
const two = (/** @type {number} */ n) => String(n).padStart(2, '0');
const stamp = (/** @type {number} */ sec) => `${two(Math.floor(sec / 60))}:${two(sec % 60)}`;

export class Phone {
  /**
   * @param {any} D the design's data (js/data.js)
   * @param {any} scene
   * @param {{ textOnly?: boolean, onStatus?: (s: {state: string, hint?: string}) => void }} [opts]
   */
  constructor(D, scene, opts = {}) {
    this.D = D;
    this.scene = scene;
    this.ch = D.channels[scene.channel];
    this.T = D.look.timing;
    this.textOnly = !!opts.textOnly && this.ch.text;
    this.onStatus = opts.onStatus ?? (() => {});
    this.facts = factsOf(scene, D.people);
    this.defs = blocksOf(scene);
    /** @type {Map<string, string>} who sent each reply */
    this.owner = new Map(scene.beats.filter((/** @type {any} */ b) => b.kind === 'ui').map((/** @type {any} */ b) => [b.block.id, b.from]));
    this.el = h('div', { class: ['ap-device', `ap-ch-${this.ch.chrome}`] });
    this.screen = h('div', { class: 'ap-screen' });
    this.el.append(this.screen);
    this.unwatch = onTheme((t) => paint(this.el, 'ch', this.ch.palette[t]));
    this.run = 0;
    this.reset();
  }

  /** Back to the first beat, nothing drawn. */
  reset() {
    this.run += 1;
    this.i = 0;
    /** @type {Map<string, any>} */
    this.views = new Map();
    /** @type {{from: string, row: HTMLElement} | null} */
    this.last = null;
    /** @type {any} */
    this.waiting = null;
    this.playing = false;
    this.paused = false;
    this.ended = false;
    this.instant = false;
    this.done = false;
    this.screen.replaceChildren();
    this.screen.classList.remove('is-ended');
    this.chrome();
  }

  destroy() { this.run += 1; this.unwatch(); clearInterval(this.ticker); this.el.remove(); }

  // ----------------------------------------------------------------- chrome

  chrome() {
    const D = this.D, th = this.scene.thread, dev = D.look.device;
    this.screen.append(
      h('div', { class: 'ap-status', 'aria-hidden': 'true' },
        h('span', { class: 'ap-clock', text: th.clock ?? dev.clock }),
        h('span', { class: 'ap-island' }),
        h('span', { class: 'ap-net' }, glyph(dev.glyphs.signal, 'ap-signal'), h('span', { text: dev.network }), glyph(dev.glyphs.battery, 'ap-battery'))));
    if (this.ch.chrome === 'messages') this.messages();
    else if (this.ch.chrome === 'whatsapp') this.whatsapp();
    else this.call();
    this.screen.append(h('div', { class: 'ap-homebar', 'aria-hidden': 'true' }));
  }

  /** An avatar: Ace's orb, or a person's or a business's monogram. @param {string} id @param {string} [cls] */
  avatar(id, cls) {
    const p = this.D.people[id];
    if (p.kind === 'agent') return h('span', { class: ['ap-orb', cls], title: p.name }, h('span', { class: 'ap-orb-core' }));
    return h('span', { class: ['ap-mono', cls], vars: { '--av': p.color }, title: p.name }, p.initials);
  }

  messages() {
    const th = this.scene.thread, G = this.ch.glyphs, W = this.ch.words;
    const faces = th.avatars.map((/** @type {string} */ id, /** @type {number} */ n) => this.avatar(id, n === 0 ? 'ap-face-main' : `ap-face-side ap-face-${n}`));
    this.screen.append(h('div', { class: 'ap-im-head', 'aria-hidden': 'true' },
      h('span', { class: 'ap-glass ap-im-back' }, glyph(G.back), th.badge ? h('span', { class: 'ap-badge', text: th.badge }) : null),
      h('span', { class: 'ap-im-who' }, h('span', { class: ['ap-faces', `ap-faces-${faces.length}`] }, faces), h('span', { class: 'ap-glass ap-im-title' }, h('span', { text: th.title }), glyph(G.title))),
      h('span', { class: 'ap-glass ap-im-video' }, glyph(G.video))));
    this.body = h('div', { class: 'ap-body' });
    this.thread = h('div', { class: 'ap-thread', role: 'log', 'aria-live': 'polite', 'aria-label': th.title });
    this.body.append(this.thread);
    this.screen.append(this.body, h('div', { class: 'ap-im-compose', 'aria-hidden': 'true' },
      h('span', { class: 'ap-glass ap-im-add' }, glyph(G.add)),
      h('span', { class: 'ap-im-field' }, h('span', { text: W.composer }), glyph(G.mic))));
  }

  whatsapp() {
    const th = this.scene.thread, G = this.ch.glyphs, W = this.ch.words;
    this.sub = h('span', { class: 'ap-wa-sub', text: th.subtitle ?? '' });
    this.screen.append(h('div', { class: 'ap-wa-head', 'aria-hidden': 'true' },
      glyph(G.back, 'ap-wa-back'), this.avatar(th.avatars[0], 'ap-wa-av'),
      h('span', { class: 'ap-wa-titles' }, h('span', { class: 'ap-wa-title', text: th.title }), this.sub),
      glyph(G.call, 'ap-wa-icon'), glyph(G.more, 'ap-wa-icon')));
    this.body = h('div', { class: 'ap-body' });
    this.thread = h('div', { class: 'ap-thread', role: 'log', 'aria-live': 'polite', 'aria-label': th.title });
    this.body.append(this.thread);
    this.screen.append(this.body, h('div', { class: 'ap-wa-compose', 'aria-hidden': 'true' },
      h('span', { class: 'ap-wa-field', text: W.composer }), h('span', { class: 'ap-wa-send' }, glyph(G.send))));
  }

  call() {
    const th = this.scene.thread, W = this.ch.words, G = this.ch.glyphs;
    this.callStatus = h('div', { class: 'ap-call-status' });
    this.screen.append(h('div', { class: 'ap-call-head' },
      this.avatar(th.self, 'ap-call-orb'),
      h('div', { class: 'ap-call-name', text: th.title }),
      this.callStatus,
      h('div', { class: 'ap-live' }, h('span', { class: 'ap-live-dot' }), W.live)));
    this.stage = h('div', { class: 'ap-call-stage' });
    this.body = this.stage;
    this.lines = h('div', { class: 'ap-tx-lines', role: 'log', 'aria-live': 'polite', 'aria-label': W.live });
    this.wave = h('div', { class: 'ap-wave', 'aria-hidden': 'true' }, this.ch.wave.map((/** @type {number} */ n, /** @type {number} */ i) => h('i', { vars: { '--bar': n, '--i': i } })));
    this.screen.append(this.stage, h('div', { class: 'ap-call-tx' }, this.lines, this.wave));
    this.screen.append(h('div', { class: 'ap-call-controls' }, this.ch.controls.map((/** @type {string} */ c) =>
      h('button', { type: 'button', class: ['ap-ctl', `is-${c}`], 'data-control': c, 'aria-label': W[c], onclick: () => this.control(c) },
        h('span', { class: 'ap-ctl-face' }, glyph(G[c])), h('span', { class: 'ap-ctl-label', text: W[c] })))));
    this.seconds = mmss(this.scene.beats.find((/** @type {any} */ b) => b.kind === 'line')?.at ?? '00:00');
    this.clock();
  }

  clock() {
    if (!this.callStatus) return;
    const W = this.ch.words, who = this.D.people[this.scene.thread.self].short;
    this.callStatus.textContent = this.ended ? `${W.ended} · ${stamp(this.seconds)}` : `${fill(W.calling, { name: who })} · ${stamp(this.seconds)}`;
  }

  /** A call's own control. @param {string} c */
  control(c) {
    const btn = /** @type {HTMLElement} */ (this.screen.querySelector(`[data-control="${c}"]`));
    if (c !== 'end') { btn?.classList.toggle('is-on'); btn?.setAttribute('aria-pressed', String(btn.classList.contains('is-on'))); return; }
    if (this.waiting?.control === c) { const w = this.waiting; this.waiting = null; w.done(); }
  }

  // ----------------------------------------------------------------- rows

  /** @param {string} from */
  isSelf(from) { return from === this.scene.thread.self; }

  /** @param {string} t */
  text(t) { return fill(t, {}, this.facts); }

  /** @param {string} from @param {HTMLElement} content @param {{ui?: boolean, note?: string}} [o] */
  row(from, content, o = {}) {
    const self = this.isSelf(from), group = this.scene.thread.avatars.length > 1, cont = this.last?.from === from;
    const row = h('div', { class: ['ap-row', self ? 'is-out' : 'is-in', cont && 'is-cont', o.ui && 'is-ui'], 'data-from': from });
    if (this.ch.chrome === 'messages') {
      if (!self && group && !cont) row.append(h('div', { class: 'ap-name', text: this.D.people[from].short }));
      const line = h('div', { class: 'ap-line' });
      if (!self && group) line.append(h('span', { class: 'ap-av-slot' }, this.avatar(from, 'ap-av')));
      line.append(content);
      row.append(line);
      if (o.note) row.append(h('div', { class: 'ap-note', text: o.note }));
    } else row.append(content);
    if (cont) this.last?.row.classList.add('is-cont-next');
    this.thread.append(row);
    this.last = { from, row };
    if (!this.instant) row.classList.add('is-new');
    this.scrollDown();
    return row;
  }

  /** WhatsApp's time and ticks. @param {any} beat */
  meta(beat) {
    if (this.ch.chrome !== 'whatsapp' || !beat.time) return null;
    return h('span', { class: 'ap-meta' }, beat.time, this.isSelf(beat.from) && beat.ticks ? glyph(this.ch.glyphs.ticks, `ap-ticks is-${beat.ticks}`) : null);
  }

  /** @param {any} beat @param {string} text */
  bubble(beat, text) {
    return h('div', { class: 'ap-bubble' }, h('span', { class: 'ap-text', text }), this.meta(beat));
  }

  /** A reply's view, made once and kept, so later beats can change it. @param {any} def */
  view(def) {
    let v = this.views.get(def.id);
    if (v) return v;
    const body = h('div', { class: 'ap-k-body' }), foot = h('div', { class: 'ap-k-foot' });
    v = KINDS[def.kind](this.ctx(def, body, foot));
    v.body = body; v.foot = foot;
    const draw = v.draw.bind(v);
    v.draw = () => { draw(); this.cue(); };
    this.views.set(def.id, v);
    v.draw();
    return v;
  }

  /** What a reply's view is given. @param {any} def @param {HTMLElement} body @param {HTMLElement} foot */
  ctx(def, body, foot) {
    const D = this.D, kind = D.kinds[def.kind], phone = this;
    return {
      D, def, body, foot, kind, scene: this.scene, facts: this.facts, T: this.T,
      st: /** @type {Record<string, any>} */ ({}),
      /** A word of this kind. @param {string} key @param {Record<string, any>} [vars] */
      kw: (key, vars) => fill(kind.words[key], vars, this.facts),
      /** A state of this kind. @param {string} id */
      ks: (id) => kind.states[id],
      /** A mark of this kind. @param {string} id */
      km: (id) => kind.marks[id],
      /** A text of the scene's own, with its facts. @param {string} t @param {Record<string, any>} [vars] */
      text: (t, vars) => fill(t, vars, this.facts),
      name: (/** @type {string} */ id) => D.people[id].short,
      avatar: (/** @type {string} */ id, /** @type {string} */ cls) => this.avatar(id, cls),
      def_: (/** @type {string} */ id) => this.defs.get(id),
      view_: (/** @type {string} */ id) => this.views.get(id),
      instant: () => this.instant,
      ended: () => this.ended,
      alive: () => { const r = this.run; return () => r === this.run; },
      act: (/** @type {string} */ action, /** @type {string} */ arg) => this.act(def.id, action, arg),
      overlay: (/** @type {(close: () => void) => HTMLElement} */ make) => this.overlay(make),
      scrollDown: () => this.scrollDown(),
      get waiting() { return phone.waiting; },
    };
  }

  /** @param {any} beat */
  reply(beat) {
    const def = beat.block;
    if (this.textOnly) return this.row(beat.from, this.bubble(beat, this.text(def.fallback)));
    const v = this.view(def);
    const card = h('div', { class: ['ap-card', `ap-k-${def.kind}`], 'data-block': def.id }, v.body);
    if (this.ch.frame === 'bubble') {
      v.foot.classList.add('ap-wa-actions');
      const wrap = h('div', { class: 'ap-wa-ui' }, h('div', { class: 'ap-bubble is-ui' }, card, this.meta(beat)), v.foot);
      return this.row(beat.from, wrap, { ui: true });
    }
    card.append(v.foot);
    if (this.ch.chrome === 'call') return this.toStage(card);
    return this.row(beat.from, card, { ui: true });
  }

  /** @param {HTMLElement} el */
  toStage(el) {
    if (!this.instant) el.classList.add('is-new');
    this.stage.append(el);
    this.scrollDown();
    return el;
  }

  /** @param {boolean} [now] */
  scrollDown(now) {
    const body = this.body;
    if (!body) return;
    const go = () => body.scrollTo({ top: body.scrollHeight, behavior: now || this.instant ? 'auto' : 'smooth' });
    requestAnimationFrame(() => requestAnimationFrame(go));
  }

  /** Draw the person's own answer in a text-only thread: their reply, and Ace's text answer. @param {any} b */
  async textTurn(b, live) {
    const you = this.D.people.you ? 'you' : this.scene.thread.self;
    if (live) await sleep(this.T.self);
    if (b.reply) this.row(you, this.bubble({ from: you }, b.reply));
    if (b.answer) {
      if (live) await this.typing(b.block ? this.owner.get(b.block) ?? 'ace' : 'ace', b.answer.length);
      this.row(this.owner.get(b.block) ?? 'ace', this.bubble({ from: this.owner.get(b.block) }, this.text(b.answer)));
    }
  }

  // ----------------------------------------------------------------- beats

  /** @param {any} b */
  apply(b) {
    switch (b.kind) {
      case 'stamp': this.thread.append(h('div', { class: 'ap-stamp' }, h('b', { text: b.day }), ` ${b.time}`)); this.last = null; break;
      case 'notice': this.thread.append(h('div', { class: 'ap-notice', text: b.text })); this.last = null; break;
      case 'message':
        if (this.ch.chrome === 'call') this.toStage(h('div', { class: 'ap-card ap-said' }, h('div', { class: 'ap-said-who' }, this.avatar(b.from, 'ap-said-av'), this.D.people[b.from].short), h('p', { text: this.text(b.text) })));
        else this.row(b.from, this.bubble(b, this.text(b.text)), { note: b.note });
        break;
      case 'ui': this.reply(b); break;
      case 'update':
        if (this.textOnly) { const from = this.owner.get(b.block) ?? 'ace'; this.row(from, this.bubble({ from, time: b.time, ticks: 'read' }, this.text(b.fallback))); }
        else this.views.get(b.block)?.set(b.state);
        break;
      case 'vote':
        if (this.textOnly) { const o = this.defs.get(b.block).options.findIndex((/** @type {any} */ x) => x.id === b.option); this.row(b.by, this.bubble({ from: b.by }, String(o + 1))); }
        else this.views.get(b.block)?.vote(b.by, b.option);
        break;
      case 'line': {
        const who = this.scene.thread.speakers[b.speaker];
        const el = h('div', { class: ['ap-tx-line', `is-${b.speaker === this.scene.thread.self ? 'self' : 'other'}`] }, h('span', { class: 'ap-tx-who', text: who }), h('span', { class: 'ap-tx-text', text: b.text }));
        if (!this.instant) el.classList.add('is-new');
        this.lines.append(el);
        this.seconds = mmss(b.at);
        this.clock();
        if (b.settles) for (const v of this.views.values()) v.settle?.(b.settles);
        break;
      }
      case 'hangup':
        this.ended = true;
        this.seconds = mmss(b.at);
        this.screen.classList.add('is-ended');
        this.clock();
        for (const v of this.views.values()) v.end?.();
        break;
      default: break;
    }
  }

  /** The person's turn, drawn at once (the review page): the reply's control as if tapped. @param {any} b */
  settleTurn(b) {
    if (b.control) return;
    if (this.textOnly) { this.textTurn(b, false); return; }
    this.views.get(b.block)?.act(b.action, b.option);
  }

  /** Draw every beat up to and including the one named, at once. @param {string} [id] */
  through(id) {
    const beats = this.scene.beats;
    this.upTo(id ? beats.findIndex((/** @type {any} */ b) => b.id === id) : beats.length - 1);
  }

  /** Draw every beat up to and including the one at an index, at once. @param {number} stop */
  upTo(stop) {
    const beats = this.scene.beats;
    this.instant = true;
    for (let i = this.i; i <= stop; i += 1) {
      const b = beats[i];
      if (b.kind === 'await') this.settleTurn(b); else this.apply(b);
    }
    this.i = stop + 1;
    this.instant = false;
    this.scrollDown(true);
    this.status();
  }

  // ----------------------------------------------------------------- playing

  status() {
    const st = this.waiting ? { state: 'waiting', hint: this.waiting.hint } : this.i >= this.scene.beats.length ? { state: 'ended' } : this.playing && !this.paused ? { state: 'playing' } : { state: 'paused' };
    this.onStatus(st);
  }

  pause() { this.paused = true; this.status(); }
  resume() { if (!this.playing) { this.play(); return; } this.paused = false; this.resumed?.(); this.status(); }

  /** @param {() => boolean} alive */
  async hold(alive) {
    while (this.paused && alive()) await new Promise((done) => { this.resumed = () => done(undefined); });
  }

  /** Someone typing, for as long as their words take. @param {string} from @param {number} chars */
  async typing(from, chars, ui = false) {
    const t = this.T.typing, ms = ui ? this.T.block : Math.min(t.most, t.base + t.perChar * chars);
    const run = this.run, alive = () => run === this.run;
    if (this.ch.chrome === 'whatsapp') {
      const was = this.sub.textContent;
      this.sub.textContent = fill(this.ch.words.typing, { name: this.D.people[from].short });
      await sleep(ms, alive);
      if (alive()) this.sub.textContent = was;
      return;
    }
    const dots = h('div', { class: 'ap-bubble ap-typing', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
    const last = this.last;
    const row = this.row(from, dots);
    await sleep(ms, alive);
    row.remove();
    if (alive()) { this.last = last; last?.row.classList.remove('is-cont-next'); }
  }

  /** What comes before a beat: someone typing, someone speaking, a pause. @param {any} b @param {() => boolean} alive */
  async lead(b, alive) {
    const T = this.T;
    if (this.i === 0) await sleep(T.start, alive);
    if (b.kind === 'message' || b.kind === 'ui') {
      if (this.ch.chrome === 'call') return sleep(b.kind === 'ui' && this.i === 0 ? 0 : T.self, alive);
      if (this.isSelf(b.from)) return sleep(T.self, alive);
      return this.typing(b.from, (b.text ?? '').length, b.kind === 'ui');
    }
    if (b.kind === 'line') {
      const ms = T.line.base + T.line.perChar * b.text.length, from = this.seconds ?? 0, to = mmss(b.at);
      this.wave.classList.add('is-speaking');
      const steps = Math.max(1, to - from), every = ms / steps;
      for (let s = 1; s < steps && alive(); s += 1) { await sleep(every, alive); this.seconds = from + s; this.clock(); }
      await sleep(every, alive);
      this.wave.classList.remove('is-speaking');
      return undefined;
    }
    if (b.kind === 'update') return sleep(T.update, alive);
    if (b.kind === 'vote') return this.textOnly ? this.typing(b.by, 1) : sleep(T.vote, alive);
    return sleep(T.self / 2, alive);
  }

  /** The person's turn: cue the control and wait for the tap; Play taps it after a while. @param {any} b @param {() => boolean} alive */
  async turn(b, alive) {
    if (this.textOnly && !b.control) { await this.textTurn(b, true); return; }
    await new Promise((done) => {
      this.waiting = { ...b, done };
      this.cue();
      this.status();
      const auto = async () => {
        await sleep(this.T.autoTap, alive);
        if (!alive() || this.waiting?.done !== done) return;
        if (this.paused) { await this.hold(alive); auto(); return; }
        this.press(b);
      };
      auto();
    });
    this.uncue();
  }

  /** Tap a turn's control as a person would: it presses, then acts. @param {any} b */
  async press(b) {
    const el = this.cueTarget(this.waiting ?? b);
    el?.classList.add('is-pressed');
    await sleep(this.T.pressed);
    el?.classList.remove('is-pressed');
    if (b.control) this.control(b.control); else this.act(b.block, b.action, b.option);
  }

  /** @param {any} w */
  cueTarget(w) {
    if (!w) return null;
    if (w.control) return /** @type {HTMLElement | null} */ (this.screen.querySelector(`[data-control="${w.control}"]`));
    const card = this.screen.querySelector(`[data-block="${w.block}"]`);
    const root = card?.closest('.ap-row') ?? card ?? this.screen;
    return /** @type {HTMLElement | null} */ (root.querySelector(`[data-action="${w.action}"]${w.option ? `[data-option="${w.option}"]` : ''}`));
  }
  cue() { this.uncue(); this.cueTarget(this.waiting)?.classList.add('is-cue'); }
  uncue() { for (const el of this.screen.querySelectorAll('.is-cue')) el.classList.remove('is-cue'); }

  /** A tap on a reply's control. @param {string} block @param {string} action @param {string} [arg] */
  async act(block, action, arg) {
    const v = this.views.get(block);
    if (!v) return;
    const w = this.waiting;
    const ours = w && w.block === block && w.action === action;
    if (ours) { this.waiting = null; this.uncue(); }
    await v.act(action, arg);
    if (ours) w.done();
  }

  /** Play from where the phone is. */
  async play() {
    if (this.playing) { this.resume(); return; }
    this.playing = true;
    this.paused = false;
    const run = this.run, alive = () => run === this.run;
    this.status();
    const beats = this.scene.beats;
    while (this.i < beats.length && alive()) {
      await this.hold(alive);
      const b = beats[this.i];
      if (b.kind === 'await') await this.turn(b, alive);
      else {
        await this.lead(b, alive);
        await this.hold(alive);
        if (!alive()) return;
        this.apply(b);
      }
      if (!alive()) return;
      this.i += 1;
      this.status();
    }
    if (alive()) { this.playing = false; this.status(); }
  }

  /** A sheet over the screen, closed by its own Done, the dim behind it, or Escape. @param {(close: () => void) => HTMLElement} make */
  overlay(make) {
    const dim = h('div', { class: 'ap-dim' });
    let open = true;
    const close = () => {
      if (!open) return;
      open = false;
      dim.classList.remove('is-open'); sheet.classList.remove('is-open');
      setTimeout(() => { dim.remove(); sheet.remove(); }, 260);
    };
    const sheet = h('div', { class: 'ap-modal', role: 'dialog', 'aria-modal': 'true', onkeydown: (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } } }, make(close));
    dim.addEventListener('click', close);
    this.screen.append(dim, sheet);
    requestAnimationFrame(() => requestAnimationFrame(() => { dim.classList.add('is-open'); sheet.classList.add('is-open'); /** @type {HTMLElement | null} */ (sheet.querySelector('button'))?.focus(); }));
    return close;
  }

  /** Fit the phone to a box, by zoom so it lays out (and is hit) at its drawn size. @param {number} w @param {number} hgt @param {number} [most] */
  fit(w, hgt, most = 1) {
    const dev = this.D.look.device, b = dev.bezel * 2;
    const z = Math.max(0.3, Math.min(most, w / (dev.screen[0] + b), hgt / (dev.screen[1] + b)));
    this.el.style.setProperty('zoom', String(Math.round(z * 1000) / 1000));
    return z;
  }
}
