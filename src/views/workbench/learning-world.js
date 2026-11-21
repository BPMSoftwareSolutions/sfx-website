// @ts-check
import { html, raw } from '../../lib/html.js';
import { renderDiagram } from '../../lib/learning-diagram.js';
import { learningWorldPlayer } from '../../lib/learning-world-player.js';
import { jsonAttribute } from '../../policy/learning-spatial.js';
import { icon } from './icons.js';
import { fill, fillHtml } from './copy.js';
import { SFXSimulate as S } from '../../lib/learning-world-scripts.js';


const ICONS = {
  tools: [['top', 'viewpoint'], ['tilted', 'cube'], ['zoom-out', 'zoom-out'], ['zoom-in', 'zoom-in'], ['fit', 'fit']],
  expand: 'expand', collapse: 'collapse', flat: 'figure', spatial: 'cube',
  play: 'play', pause: 'pause', restart: 'restart', previous: 'step-back', next: 'step-fwd', captions: 'statement', 
  close: 'x', follow: 'target', walk: { forward: 'arrow-up', back: 'arrow-up', left: 'undo', right: 'redo' },
};

/**
 * The Studio's shared story and training player, adapted from the approved business-world screens.
 * @param {any} B @param {{training?: boolean, href: string, lessonHref: string}} options
 */
export function worldEdition(B, { training: interactive = false, href, lessonHref }) {
  const { view, flow, catalog, diagram: spec, words: WORDS } = B;
  const kit = B.diagramKit;
  const PREFIX = 'bw';
  const flowIndex = flow.n - 1;
  const nodeLabel = new Map(view.nodes.map((/** @type {any} */ n) => [n.id, n.label]));
  const typeLabel = (/** @type {string} */ id) => catalog.types[id].label;
  const characterOf = (/** @type {string} */ id) => B.cast.characters.find((/** @type {any} */ c) => c.id === id);
  const roleLabel = (/** @type {string} */ id) => B.cast.roles.find((/** @type {any} */ r) => r.id === id).label;
  const placeOf = (/** @type {string} */ id) => B.cast.places.find((/** @type {any} */ p) => p.id === id);
  const beatOf = (/** @type {string} */ id) => B.episode.beats.find((/** @type {any} */ b) => b.id === id);
  const requestLabel = (/** @type {string} */ id) => B.episode.simulation.requests.find((/** @type {any} */ r) => r.id === id).label;
  const speakerName = (/** @type {string} */ id) => characterOf(id)?.name ?? B.stage.speakers[id].label;
  const stateWord = (/** @type {string} */ state) => state === 'refused' ? WORDS.record.refused : state === 'not-received' ? WORDS.record.notReceived : B.episode.dispositions[state];
  const clockOf = (/** @type {number} */ seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  const elementWords = (/** @type {string} */ key) => [WORDS.elements[key], WORDS.elements[`${key}Asks`]];
  const tool = (name, glyph, label, toggle) => html`<button type="button" class="wb-icon-btn sp-tool" data-sp-tool="${name}" aria-label="${label}" title="${label}"${toggle ? raw(' aria-pressed="false"') : ''}>${icon(glyph, 'wb-i-sm')}</button>`;
  /**
   * An episode control, following the standard camera tools.
   * @param {string} id @param {string} glyph @param {string} label
   * @param {{pressed?: boolean, glyphOn?: string, labelOn?: string}} [toggle]
   */
  const control = (id, glyph, label, { pressed, glyphOn, labelOn } = {}) => html`<button type="button" class="wb-icon-btn sp-tool bw-ctl" data-bw-ctl="${id}" aria-label="${label}" title="${label}"${pressed === undefined ? '' : html` aria-pressed="${pressed ? 'true' : 'false'}" data-bw-off="${label}" data-bw-on="${labelOn ?? label}"`}>${glyphOn ? html`${icon(glyph, 'wb-i-sm sp-when-off')}${icon(glyphOn, 'wb-i-sm sp-when-on')}` : icon(glyph, 'wb-i-sm')}</button>`;

  /** The walk pad: four buttons that walk the floor as the arrow keys and W, A, S, D do, so a walk needs no keyboard. */
  function walkPad() {
    const K = WORDS.walk;
    const b = (id) => html`<button type="button" class="wb-icon-btn sp-tool bw-walk-btn" data-bw-stroll="${id}" aria-label="${K[id]}" title="${K[id]}">${icon(ICONS.walk[id], 'wb-i-sm')}</button>`;
    return html`<div class="bw-walk" role="group" aria-label="${K.pad}" data-bw-walk>${b('left')}${b('forward')}${b('right')}${b('back')}<span class="bw-walk-hint">${K.hint}</span></div>`;
  }

  /** The camera's toolbar and the episode's controls after it, and the hint under them. */
  function toolbar() {
    const SP = WORDS.spatial;
    const P = WORDS.player;
    return html`<div class="sp-tools" role="toolbar" aria-label="${SP.camera}" data-bw-toolbar>${tool('top', ICONS.tools[0][1], SP.top, true)}${tool('tilted', ICONS.tools[1][1], SP.tilted, true)}${tool('zoom-out', ICONS.tools[2][1], SP.zoomOut)}${tool('zoom-in', ICONS.tools[3][1], SP.zoomIn)}${tool('fit', ICONS.tools[4][1], SP.fit)}<button type="button" class="wb-icon-btn sp-tool" data-sp-tool="expand" aria-label="${SP.expand}" title="${SP.expand}" aria-pressed="false" data-sp-on="${SP.collapse}" data-sp-off="${SP.expand}">${icon(ICONS.expand, 'wb-i-sm sp-when-off')}${icon(ICONS.collapse, 'wb-i-sm sp-when-on')}</button><span class="bw-tool-sep" aria-hidden="true"></span><span class="bw-controls" role="group" aria-label="${P.controls}" data-bw-controls>${control('play', ICONS.play, SP.play, { pressed: false, glyphOn: ICONS.pause, labelOn: SP.pause })}${control('restart', ICONS.restart, P.restart)}${control('previous', ICONS.previous, SP.previous)}${control('next', ICONS.next, SP.next)}${control('captions', ICONS.captions, P.captions, { pressed: B.stage.captions.shown })}<span class="sp-step-count bw-count" data-bw-count data-bw-count-of="${P.beatOf}">${fill(P.beatOf, { k: 1, n: B.timeline.beats.filter((b) => !b.skipped).length })}</span></span></div><p class="sp-hint"><span class="sp-hint-fine">${SP.hint}</span><span class="sp-hint-coarse">${SP.hintTouch}</span></p>`;
  }

  /** The words over the scene: a plate label for each place, a pill for each node, a pill for each cast member and each machine. The stage places them by data-bw-label. */
  function labels() {
    const cast = B.episode.cast.map((c) => {
      const ch = characterOf(c.character);
      return html`<button type="button" class="sp-pill bw-cast-pill" hidden data-bw-label="cast:${c.character}" aria-pressed="false" title="${ch.name}"><span class="sp-pill-name">${ch.name}</span><small class="sp-pill-kind">${roleLabel(ch.role)}</small></button>`;
    }).concat((B.episode.machines ?? []).map((m) => html`<button type="button" class="sp-pill bw-machine-pill" hidden data-bw-label="cast:${m.id}" aria-pressed="false" title="${m.name}"><span class="sp-pill-name">${m.name}</span><small class="sp-pill-kind">${typeLabel(m.object)}</small></button>`));
    return html`<div class="bw-shot-labels" data-bw-labels>${view.nodes.map((n) => html`<button type="button" class="sp-pill" hidden data-bw-label="node:${n.id}" aria-pressed="false" title="${n.label}"><span class="sp-pill-name">${n.label}</span></button>`)}${cast}</div>`;
  }

  /**
   * The proposed diagram as the flat view draws it (src/lib/learning-diagram.js renderDiagram, its own ids under the prefix), with hidden
   * circles for the dots a step moves (a fork has two or more) and a badge for each cast member, in the drawing's own units, for the controller to move.
   */
  function flatDrawing(drawn) {
    const m = kit.theme.motion.dot;
    const dots = Array.from({ length: Math.max(0, ...B.flow.steps.map((step) => step.length)) }, (_, i) => `<circle class="bw-dot" data-bw-dot="${i}" r="${m.radius}" hidden></circle>`).join('');
    const badges = B.episode.cast.map((c) => {
      const name = characterOf(c.character).name;
      return `<g class="bw-badge" data-bw-badge="${c.character}"><circle r="${m.halo}"></circle><text text-anchor="middle" dominant-baseline="central">${html`${[...name][0]}`}</text></g>`;
    }).join('');
    const end = drawn.lastIndexOf('</svg>');
    return `${drawn.slice(0, end)}<g class="bw-overlay" data-bw-overlay>${dots}${badges}</g>${drawn.slice(end)}`;
  }


  /**
   * The figure every stage page draws: a Learning Studio Spatial figure with the episode in it. Flat is the proposed diagram's drawing with
   * the episode's flow picked; Spatial is the canvas, its labels and the standard toolbar followed by the episode's controls. It starts Flat and
   * unscripted: the controller adds the sp-on class (Spatial) and shows the switch. layers: more markup inside the frame (the broadcast's cards and captions).
   */
  function figure() {
    const SP = WORDS.spatial;
    const flowLabel = spec.flows[flowIndex].label;
    return html`<figure class="${'dg-figure bw-figure'}" data-bw-figure data-bw-mode="flat" data-diagram="${spec.id}" data-flow="${String(flow.n)}">
      <figcaption class="dg-cap"><span class="dg-tag">${spec.title}</span><b>${flowLabel}</b><span class="dg-meta">${B.episode.title}</span><span class="sp-switch" role="group" aria-label="${SP.presentation}" data-bw-switch hidden><button type="button" class="sp-opt" data-sp-mode="flat" data-bw-mode-btn="flat" aria-pressed="true">${icon(ICONS.flat)}${SP.flat}</button><button type="button" class="sp-opt" data-sp-mode="spatial" data-bw-mode-btn="spatial" aria-pressed="false">${icon(ICONS.spatial)}${SP.spatial}</button></span></figcaption>
      <fieldset class="dg-picks bw-picks" hidden><legend>${spec.title}</legend><label class="dg-pick"><input type="radio" class="dg-pick-input" name="${PREFIX}-flow" value="${String(flow.n)}" checked><span>${flowLabel}</span></label></fieldset>
      ${labels()}
      <div class="dg-frame bw-frame" tabindex="0" role="region" aria-label="${spec.title}" data-bw-frame><div class="sp-stage" data-bw-stage>${raw(flatDrawing(renderDiagram(spec, kit, { idPrefix: PREFIX, scale: kit.theme.page.scale })))}<canvas class="sp-canvas" data-bw-canvas role="img" aria-label="${SP.scene}"></canvas></div>${inspector()}${opsStrip()}${toolbar()}${walkPad()}<p class="bw-caption" data-bw-caption aria-live="polite"></p></div>
      <div class="bw-bar"><span class="bw-clock"><span class="bw-clock-k">${WORDS.player.storyTime}</span> <output data-bw-clock></output></span></div>
    </figure>`;
  }

  /** The people on stage: each with the role they play and, for a customer, the node they stand in for. */
  function onStage() {
    return html`<section class="bw-onstage" aria-label="${WORDS.player.cast}"><h2 class="bw-h">${WORDS.player.cast}</h2><ul class="bw-cast-list" data-bw-cast-list>${B.episode.cast.map((c) => {
      const ch = characterOf(c.character);
      return html`<li data-bw-cast="${c.character}"><b>${ch.name}</b> <span class="wb-muted">${roleLabel(ch.role)}${c.plays ? html`, ${fill(WORDS.player.plays, { node: nodeLabel.get(c.plays) })}` : ''}</span><span class="bw-cast-about">${ch.about}</span></li>`;
    })}</ul></section>`;
  }

  function inspectParts() {
    const pick = (/** @type {string} */ kind, /** @type {string} */ id, /** @type {string} */ name) =>
      html`<li><button class="wb-btn wb-btn-ghost wb-btn-sm" type="button" data-bw-pick="${kind}:${id}">${name}</button></li>`;
    return html`<details class="wb-ls-panel"><summary>${WORDS.inspect.title}</summary><p>${WORDS.inspect.pick}</p>
      <ul class="bw-part-list">
        ${view.nodes.map((/** @type {any} */ item) => pick('node', item.id, item.label))}
        ${B.episode.cast.map((/** @type {any} */ item) => pick('cast', item.character, characterOf(item.character).name))}
        ${(B.episode.machines ?? []).map((/** @type {any} */ item) => pick('cast', item.id, item.name))}
        ${B.episode.scene.places.map((/** @type {any} */ item) => html`<li><button class="wb-btn wb-btn-ghost wb-btn-sm" type="button" data-bw-place-go="${item.place}">${fill(WORDS.inspect.goTo, { place: placeOf(item.place).name })}</button></li>`)}
      </ul></details>`;
  }

  /** The beats: each with its number, title, the stage of the lesson it teaches and where it starts. A button jumps to it. */
  function beatList() {
    return html`<section class="bw-beats-panel" aria-label="${WORDS.player.beats}"><h2 class="bw-h">${WORDS.player.beats}</h2><ol class="bw-beats" data-bw-beats>${B.episode.beats.map((b, i) => {
      const t = B.timeline.beats[i];
      const branch = branchOf(b.id);
      return html`<li data-bw-beat="${b.id}"${branch ? html` data-bw-branch="${branch.decision.id}:${branch.option.id}"` : ''}${t.skipped ? raw(' data-bw-skipped') : ''}><button type="button" class="bw-beat-btn" data-bw-beat-go="${b.id}"${t.skipped ? raw(' disabled') : ''}><span class="bw-beat-n">${String(i + 1)}</span><span class="bw-beat-body"><b class="bw-beat-title">${b.title}</b><small class="bw-beat-teaches">${WORDS.player.teaches}: ${WORDS.teaches[b.teaches]}</small>${branch ? html`<small class="bw-beat-branch">${fill(WORDS.branch.plays, { option: branch.option.says })}</small>` : ''}</span><span class="bw-beat-time" data-bw-beat-time>${t.skipped ? WORDS.branch.skipped : clockOf(t.start)}</span></button></li>`;
    })}</ol></section>`;
  }

  /** The decision and option whose beats a beat is, when it is one of a branch's. */
  function branchOf(beatId) {
    for (const decision of B.episode.decisions) for (const option of decision.options) if ((option.plays ?? []).includes(beatId)) return { decision, option };
    return null;
  }

  /* ------------------------------------------------------------------ the inspector */

  /** The scene place a node stands in, or the diagram group it belongs to. */
  const nodePlace = (id) => {
    const p = B.episode.scene.places.find((x) => x.nodes.includes(id));
    return p ? placeOf(p.place).name : view.groups.find((g) => g.id === view.nodes.find((n) => n.id === id).group)?.label ?? '';
  };
  const meansOf = new Map(spec.edges.map((e) => [e.id, e.means]));
  /** One port of a node: the part on the other end, what the edge carries and what it means. */
  const port = (e, other) => html`<li data-bw-port="${e.id}">${e.label ? fill(WORDS.inspect.edge, { other: nodeLabel.get(other), label: e.label }) : nodeLabel.get(other)}${meansOf.get(e.id) ? html` <small class="wb-muted">${WORDS.inspect[meansOf.get(e.id)]}</small>` : ''}</li>`;
  const ports = (list, end) => (list.length ? html`<ul class="bw-ports">${list.map((e) => port(e, e[end]))}</ul>` : html`<span class="wb-muted">${WORDS.inspect.nothing}</span>`);

  /**
   * A card for every part the scene draws, each hidden until its pill is picked: what it is, what it is responsible for, where it is, what
   * flows in and out of it (a node's ports, by what each edge means), and what it is doing now (filled as the story plays). A person or a
   * machine that travels can be followed.
   */
  function inspector() {
    const I = WORDS.inspect;
    const row = (k, v) => html`<dt>${k}</dt><dd>${v}</dd>`;
    const now = row(I.now, html`<output data-bw-now>${I.idle}</output>`);
    const follow = (id) => html`<p class="bw-part-actions"><button type="button" class="wb-btn wb-btn-ghost wb-btn-sm" data-bw-follow="${id}" aria-pressed="false" data-bw-on="${I.following}" data-bw-off="${I.follow}">${icon(ICONS.follow, 'wb-i-sm')}<span data-bw-follow-word>${I.follow}</span></button></p>`;
    const does = B.episode.scene.does ?? {};
    const nodes = view.nodes.map((n) => html`<section class="bw-part" data-bw-part="node:${n.id}" hidden><p class="bw-part-kind">${typeLabel(n.object)}</p><h3 class="bw-part-name">${n.label}</h3><dl class="bw-pairs">${does[n.id] ? row(I.does, does[n.id]) : ''}${row(I.place, nodePlace(n.id))}${row(I.takesIn, ports(view.edges.filter((e) => e.to === n.id), 'from'))}${row(I.sendsOut, ports(view.edges.filter((e) => e.from === n.id), 'to'))}${now}</dl></section>`);
    const people = B.episode.cast.map((c) => {
      const ch = characterOf(c.character);
      return html`<section class="bw-part" data-bw-part="cast:${c.character}" hidden><p class="bw-part-kind">${roleLabel(ch.role)}</p><h3 class="bw-part-name">${ch.name}</h3><dl class="bw-pairs">${row(I.does, ch.about)}${row(I.place, placeOf(ch.place).name)}${now}</dl>${follow(c.character)}</section>`;
    });
    const machines = (B.episode.machines ?? []).map((m) => html`<section class="bw-part" data-bw-part="cast:${m.id}" hidden><p class="bw-part-kind">${typeLabel(m.object)}</p><h3 class="bw-part-name">${m.name}</h3><dl class="bw-pairs">${m.does ? row(I.does, m.does) : ''}${now}</dl>${follow(m.id)}</section>`);
    return html`<aside class="bw-inspect" data-bw-inspect hidden aria-label="${I.title}"><button type="button" class="wb-icon-btn bw-inspect-close" data-bw-inspect-close aria-label="${I.close}" title="${I.close}">${icon(ICONS.close, 'wb-i-sm')}</button>${nodes}${people}${machines}</aside>`;
  }

  /* ------------------------------------------------------------------ the operations dashboard */

  /** The population's tally as of a beat on the story's path: the last tally of the beats played up to it. */
  const tallyAt = (i) => {
    let out = null;
    for (let k = 0; k <= i; k++) if (!B.timeline.beats[k].skipped && B.episode.beats[k].tally) out = B.episode.beats[k].tally;
    return out;
  };
  /** A stage's count as the dashboard draws it: a meter of the population and the number. */
  const stageRow = (st, n) => html`<li class="bw-ops-stage" data-bw-ops-stage="${st.id}" data-bw-kind="${st.kind}"><span class="bw-ops-label">${st.label}</span><meter class="bw-ops-meter" min="0" max="${String(B.episode.population.size)}" value="${String(n ?? 0)}" data-bw-ops-meter></meter><output class="bw-ops-n" data-bw-ops-n>${n == null ? '' : String(n)}</output></li>`;

  /** A measure's value in its unit's words, or empty before any beat gives one. */
  const measureWords = (m, v) => (v == null ? '' : fill(WORDS.ops[m.unit], { n: v }));
  /** The population's measures as of a beat on the story's path: each one's last value of the beats played up to it. */
  const measuredAt = (i) => {
    const out = {};
    for (let k = 0; k <= i; k++) if (!B.timeline.beats[k].skipped && B.episode.beats[k].measured) Object.assign(out, B.episode.beats[k].measured);
    return out;
  };

  /** The compact tally in the frame, so the numbers stay with the scene when it is expanded. */
  function opsStrip() {
    const P = B.episode.population;
    if (!P) return '';
    const t = tallyAt(0) ?? {};
    const m = measuredAt(0);
    return html`<div class="bw-ops-strip" data-bw-ops-strip aria-hidden="true">${P.stages.map((st) => html`<span class="bw-ops-chip" data-bw-ops-stage="${st.id}" data-bw-kind="${st.kind}"><b data-bw-ops-n>${t[st.id] == null ? '–' : String(t[st.id])}</b> ${st.label}</span>`)}${(P.measures ?? []).map((ms) => html`<span class="bw-ops-chip" data-bw-ops-measure="${ms.id}" data-bw-unit="${ms.unit}"><b data-bw-ops-v>${measureWords(ms, m[ms.id]) || '–'}</b> ${ms.label}</span>`)}</div>`;
  }

  /**
   * The operations dashboard: the population's tally at each stage as of the beat playing, the governing rule it is held to, and the evidence
   * for each request the story follows, judged from its own record as of the story time. Drawn when the episode declares a population.
   */
  function opsPanel() {
    const P = B.episode.population;
    if (!P) return '';
    const O = WORDS.ops;
    const R = WORDS.record;
    const t = tallyAt(0);
    const clock = B.episode.beats.find((b) => b.clock)?.clock ?? B.episode.simulation.clock[0];
    const rows = S.evaluate(B.episode.simulation, B.episode.story.condition, clock).rows;
    return html`<section class="bw-ops" aria-labelledby="bw-ops-h" data-bw-ops><h2 class="bw-h" id="bw-ops-h">${O.title} · ${P.label}</h2>
      <p class="wb-muted">${O.asOf} <output data-bw-ops-asof>${clock}</output></p>
      <ol class="bw-ops-stages" data-bw-ops-stages>${P.stages.map((st) => stageRow(st, t?.[st.id]))}</ol>
      ${(P.measures ?? []).length ? html`<dl class="bw-ops-measures" data-bw-ops-measures>${P.measures.map((ms) => html`<dt>${ms.label}</dt><dd data-bw-ops-measure="${ms.id}" data-bw-unit="${ms.unit}"><output data-bw-ops-v>${measureWords(ms, measuredAt(0)[ms.id])}</output></dd>`)}</dl>` : ''}
      <p class="bw-ops-none" data-bw-ops-none${t ? raw(' hidden') : ''}>${O.notYet}</p>
      <p class="bw-ops-rule"><b>${O.rule}</b> ${B.episode.elements.obligation.says}</p>
      <h3>${O.evidence}</h3><p class="wb-muted">${O.followedSay}</p>
      <table class="bw-table bw-ops-evidence" data-bw-ops-evidence><thead><tr><th scope="col">${R.request}</th><th scope="col">${R.received}</th><th scope="col">${R.accepted}</th><th scope="col">${R.reconciled}</th><th scope="col">${R.deadline}</th><th scope="col">${R.disposition}</th></tr></thead><tbody>${rows.map((r) => html`<tr data-bw-ops-request="${r.id}"><th scope="row">${requestLabel(r.id)}</th><td data-bw-req="received">${r.received}</td><td data-bw-req="accepted">${r.admitted === 'refused' ? R.refused : r.received}</td><td data-bw-req="reconciled">${r.reconciled ?? R.none}</td><td data-bw-req="deadline">${r.deadline}</td><td data-bw-req="disposition" data-bw-state="${r.state}">${stateWord(r.state)}</td></tr>`)}</tbody></table>
    </section>`;
  }

  /** Every line of the story in order, as text, so the page reads without scripts. */
  function transcript() {
    const lines = B.episode.beats.flatMap((b) => b.lines.map((l) => ({ beat: b.id, ...l })));
    return html`<section class="bw-transcript-panel" aria-label="${WORDS.player.transcript}"><h2 class="bw-h">${WORDS.player.transcript}</h2><ol class="bw-transcript" data-bw-transcript>${lines.map((l) => html`<li data-bw-line data-bw-beat="${l.beat}" data-bw-speaker="${l.speaker}">${fillHtml(WORDS.player.speakerSays, { speaker: html`<b class="bw-who">${speakerName(l.speaker)}</b>`, text: l.text })}</li>`)}</ol></section>`;
  }

  /** The six parts of the story, each with what it says and the lesson's own words it rests on. */
  function elementsPanel() {
    const keys = ['person', 'objective', 'obligation', 'complication', 'decision', 'evidence'];
    return html`<section class="bw-elements" aria-labelledby="bw-elements-h" data-bw-elements><h2 class="bw-h" id="bw-elements-h">${WORDS.elements.heading}</h2><ol class="bw-element-list">${keys.map((k) => {
      const [word, asks] = elementWords(k);
      const el = B.episode.elements[k];
      return html`<li class="bw-element" data-bw-element="${k}"><h3>${word}</h3><p class="bw-asks">${asks}</p><p class="bw-says">${el.says}</p><div class="bw-from"><b>${WORDS.elements.fromLesson}</b>${el.from.map((t) => html`<blockquote class="bw-quote">${t}</blockquote>`)}</div></li>`;
    })}</ol></section>`;
  }

  /** The record of the followed request, as the lesson's SLI sees it as of a story time. */
  function recordPanel(asOf) {
    const r = B.episode.simulation.requests.find((x) => x.id === B.episode.story.request);
    const out = S.evaluate(B.episode.simulation, B.episode.story.condition, asOf).rows.find((x) => x.id === r.id);
    const R = WORDS.record;
    const none = R.none;
    const accepted = r.admitted === 'refused' ? R.refused : r.received;
    const reconciled = out.reconciled ?? none;
    return html`<section class="bw-record-panel" aria-labelledby="bw-record-h" data-bw-record-panel><h2 class="bw-h" id="bw-record-h">${R.title}</h2><p class="wb-muted">${WORDS.simulation.asOf} <output data-bw-record-asof>${asOf}</output></p><table class="bw-table" data-bw-record><tbody>
      <tr><th scope="row">${R.request}</th><td data-bw-rec="request">${r.label}</td></tr>
      <tr><th scope="row">${R.received}</th><td data-bw-rec="received">${r.received}</td></tr>
      <tr><th scope="row">${R.accepted}</th><td data-bw-rec="accepted">${accepted}</td></tr>
      <tr><th scope="row">${R.reconciled}</th><td data-bw-rec="reconciled">${reconciled}</td></tr>
      <tr><th scope="row">${R.deadline}</th><td data-bw-rec="deadline">${r.deadline}</td></tr>
      <tr><th scope="row">${R.disposition}</th><td data-bw-rec="disposition" data-bw-state="${out.state}">${stateWord(out.state)}</td></tr>
    </tbody></table></section>`;
  }

  /** The lesson's declared conditions the episode names, each with the beats it is in force. */
  function conditionsPanel() {
    return html`<section class="bw-conditions" aria-labelledby="bw-conditions-h" data-bw-conditions><h2 class="bw-h" id="bw-conditions-h">${WORDS.player.conditionInForce}</h2><ul class="bw-condition-list">${B.episode.conditions.shown.map((id) => {
      const c = B.conditions[id];
      const inBeats = B.episode.beats.filter((b) => (b.conditions ?? []).includes(id));
      return html`<li class="bw-condition" data-bw-condition="${id}" data-bw-in-beats="${inBeats.map((b) => b.id).join(' ')}"><b>${c.condition}</b><span>${c.observable}</span><small class="wb-muted">${WORDS.player.conditionInForce}: ${inBeats.map((b) => b.title).join(', ')}</small></li>`;
    })}</ul></section>`;
  }

  function boundaryEvidence() {
    const { teaching, source } = B;
    return html`<details class="wb-ls-panel"><summary>${WORDS.studio.boundaryEvidence}</summary>
      <p><strong>${WORDS.studio.lessonRevision}</strong> <code>${source.digest}</code></p>
      ${teaching.boundaries.map((/** @type {any} */ boundary) => html`<section><h3>${boundary.name}</h3><dl class="bw-pairs">
        <dt>${WORDS.studio.owner}</dt><dd>${boundary.owner}</dd>
        <dt>${WORDS.studio.input}</dt><dd>${boundary.input}</dd>
        <dt>${WORDS.studio.requiredEvidence}</dt><dd>${boundary.evidence}</dd>
        <dt>${WORDS.studio.policy}</dt><dd>${boundary.policy}</dd></dl>
        ${teaching.conditions.filter((/** @type {any} */ condition) => condition.boundary === boundary.id).map((/** @type {any} */ condition) =>
          html`<dl class="bw-pairs"><dt>${WORDS.studio.expected}</dt><dd>${condition.expected}</dd><dt>${WORDS.studio.observation}</dt><dd>${condition.observable}</dd></dl>`)}
      </section>`)}
    </details>`;
  }

  function training() {
    const T = WORDS.training;
    const beatsOf = (id) => B.episode.beats.filter((b) => (b.decisions ?? []).includes(id));
    return html`<section class="bw-training" aria-labelledby="bw-training-h" data-bw-training><h2 class="bw-h" id="bw-training-h">${T.role}</h2>
      ${B.episode.decisions.map((d) => html`<fieldset class="bw-decision bw-fieldset" data-bw-decision="${d.id}" data-bw-stops-at="${beatsOf(d.id).map((b) => b.id).join(' ')}">
        <legend>${d.asks}</legend>
        <p class="bw-exercise"><b>${T.exercise}</b> ${d.exercise}${d.prompt !== d.asks ? html`<span class="bw-prompt"> ${d.prompt}</span>` : ''}</p>
        ${d.options.map((o) => html`<div class="bw-option" data-bw-option="${o.id}" data-bw-holds="${o.holds ? 'true' : 'false'}">
          <label class="bw-choice"><input type="radio" name="${d.id}" value="${o.id}" data-bw-choose><span>${o.says}</span></label>
          <details class="bw-feedback" data-bw-feedback><summary>${T.because}</summary><p class="bw-verdict" data-bw-verdict="${o.holds ? 'holds' : 'does-not-hold'}">${o.holds ? T.holds : T.doesNotHold}</p><dl class="bw-pairs"><dt>${T.because}</dt><dd>${o.because}</dd><dt>${T.shows}</dt><dd>${o.shows}</dd>${o.plays ? html`<dt>${WORDS.branch.then}</dt><dd data-bw-then>${o.plays.map((id) => beatOf(id).title).join(' · ')}</dd>` : ''}</dl></details>
        </div>`)}
        <p class="bw-actions"><button type="button" class="wb-btn wb-btn-primary" data-bw-continue disabled>${T.continue}</button><button type="button" class="wb-btn wb-btn-ghost" data-bw-retry>${T.tryAgain}</button></p>
      </fieldset>`)}
    </section>`;
  }


  const mode = interactive ? 'training' : 'episode';
  // The diagram is rendered as SVG above. The browser receives only what playback needs.
  const playback = learningWorldPlayer(B, mode);
  const trainingUrl = href + (href.includes('?') ? '&' : '?') + 'training=1';
  return html`<div class="bw-page"${raw(` data-bw-world='${jsonAttribute(playback)}'`)}>
    <header class="wb-ls-builder-heading"><h1>${B.episode.title}</h1>
      <p><strong>${WORDS.studio.invariant}</strong> ${B.episode.elements.obligation.says}</p>
      <p>${B.episode.logline}</p><p class="wb-muted">${WORDS.studio.simulated} ${WORDS.studio.captions}</p></header>
    <nav class="bw-editions" aria-label="${WORDS.editions.nav}">
      <a class="bw-edition" href="${href}" aria-current="${interactive ? 'false' : 'page'}">${WORDS.studio.story}</a>
      <a class="bw-edition" href="${trainingUrl}" aria-current="${interactive ? 'page' : 'false'}">${WORDS.studio.training}</a>
      <a class="bw-edition" href="${lessonHref}">${WORDS.studio.backToLesson}</a>
    </nav>
    ${figure()}
    ${interactive ? training() : ''}
    ${inspectParts()}
    ${opsPanel()}
    <div class="bw-grid">${beatList()}${onStage()}</div>
    <div class="bw-grid">${recordPanel(B.episode.simulation.clock[0])}${conditionsPanel()}</div>
    ${boundaryEvidence()}
    ${elementsPanel()}
    ${transcript()}
  </div>`;
}
