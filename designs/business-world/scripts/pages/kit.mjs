// The tabletop page and the cast page. Node only.
//
//   import { tabletopPage, castPage } from './kit.mjs';
//
// The tabletop: a board for each place, a piece list (a standee canvas and a Download STL button for each piece that is one), the tokens, a
// card for every beat, condition, decision and record, and the rounds. The cast: a card for each character with a canvas for its turntable,
// the places and the episodes planned. Every word is from the world (shared.mjs B); scripts/kit.js draws the canvases and the downloads.
import { B, E, W, WORDS, beatOf, characterOf, crumbs, editionBar, editionOf, fill, html, nodeLabel, pageHead, placeOf, requestLabel, roleLabel, truthStrip, typeLabel, view } from './shared.mjs';

/* ------------------------------------------------------------------ tabletop */

const mm = (pair) => fill(WORDS.tabletop.mm, { w: pair[0], h: pair[1] });

/** A board for a place: a cell for each node the place holds, and a slot for each character who works there. */
function board(placeId) {
  const place = placeOf(placeId);
  const nodes = B.episode.scene.places.find((p) => p.place === placeId)?.nodes ?? [];
  const people = B.cast.characters.filter((c) => c.place === placeId && B.episode.cast.some((x) => x.character === c.id));
  return html`<section class="bw-board" data-bw-board="${placeId}"><h3>${place.name}</h3><p class="wb-muted">${place.about}</p><div class="bw-scroll"><div class="bw-cells tt-board" data-bw-cells>${nodes.map((id) => {
    const type = view.nodes.find((n) => n.id === id).object;
    return html`<div class="bw-cell tt-board-cell" data-bw-cell="${id}" data-bw-type="${type}"><b>${nodeLabel.get(id)}</b><small>${typeLabel(type)}</small></div>`;
  })}${people.map((c) => html`<div class="bw-cell bw-cell-cast tt-board-cell" data-bw-cell-cast="${c.id}"><b>${c.name}</b><small>${roleLabel(c.role)}</small></div>`)}</div></div></section>`;
}

/** A piece: what it is, a standee canvas when it is one and a Download STL button when it is a 3D piece. */
function piece(p) {
  const T = B.tabletop;
  const ch = p.of === 'cast' ? characterOf(p.id) : null;
  const type = p.of === 'cast' ? ch.object : view.nodes.find((n) => n.id === p.id).object;
  const name = ch ? ch.name : nodeLabel.get(p.id);
  const standee = p.as.includes('standee');
  const model = p.as.includes('model');
  return html`<li class="bw-piece" data-bw-piece="${p.id}" data-bw-of="${p.of}" data-bw-type="${type}">
    ${standee ? html`<div class="tt-standee"><canvas class="bw-standee" data-bw-standee="${p.id}" data-bw-type="${type}" role="img" aria-label="${name} · ${WORDS.tabletop.standees}"></canvas></div>` : ''}
    <div class="bw-piece-body"><b>${name}</b><small class="wb-muted">${ch ? roleLabel(ch.role) : typeLabel(type)}</small>
      ${standee ? html`<small class="bw-piece-size" data-bw-piece-size="standee">${WORDS.tabletop.standees}: ${mm(T.print.standeeMm)}</small>` : ''}
      ${model ? html`<button type="button" class="wb-btn wb-btn-ghost wb-btn-sm" data-bw-stl="${p.id}" data-bw-type="${type}">${WORDS.tabletop.downloadStl}</button>` : ''}
    </div></li>`;
}

/** A card for every beat, condition, decision and record. */
function cards() {
  const K = WORDS.tabletop;
  const R = WORDS.record;
  const beats = B.episode.beats.map((b, i) => html`<article class="bw-tcard tt-card tt-card-beat" data-bw-tcard="beat:${b.id}"><small class="bw-card-k">${K.beatCard} ${String(i + 1)}</small><h4>${b.title}</h4><p class="wb-muted">${WORDS.teaches[b.teaches]}${b.clock ? ` · ${b.clock}` : ''}</p></article>`);
  const conditions = B.episode.conditions.shown.map((id) => html`<article class="bw-tcard tt-card tt-card-condition" data-bw-tcard="condition:${id}"><small class="bw-card-k">${K.conditionCard}</small><h4>${B.conditions[id].condition}</h4><p>${B.conditions[id].observable}</p></article>`);
  const decisions = B.episode.decisions.map((d) => html`<article class="bw-tcard tt-card tt-card-decision" data-bw-tcard="decision:${d.id}"><small class="bw-card-k">${K.decisionCard}</small><h4>${d.asks}</h4>
    <ul class="bw-card-options">${d.options.map((o) => html`<li data-bw-option="${o.id}" data-bw-holds="${o.holds ? 'true' : 'false'}">${o.says}</li>`)}</ul>
    <div class="bw-tcard-back" data-bw-tcard-back>${d.options.map((o) => html`<p><b>${o.holds ? WORDS.training.holds : WORDS.training.doesNotHold}.</b> ${o.because}</p>`)}</div></article>`);
  const records = B.episode.simulation.requests.map((r) => html`<article class="bw-tcard tt-card tt-card-record" data-bw-tcard="record:${r.id}"><small class="bw-card-k">${K.recordCard}</small><h4>${requestLabel(r.id)}</h4>
    <dl class="bw-blanks">${[R.received, R.accepted, R.reconciled, R.deadline, R.disposition].map((k) => html`<dt>${k}</dt><dd class="bw-blank"></dd>`)}</dl></article>`);
  const groups = { beats, conditions, decisions, records };
  return html`${B.tabletop.cards.map((id) => html`<div class="bw-scroll"><div class="bw-card-group tt-sheet" data-bw-cards="${id}">${groups[id]}</div></div>`)}`;
}

/** The tabletop page's body. */
function tabletopBody() {
  const T = B.tabletop;
  const K = WORDS.tabletop;
  return html`${pageHead(editionOf('tabletop').name, B.episode.title, B.episode.logline)}
    ${editionBar('tabletop')}
    ${truthStrip('tabletop')}
    <section class="bw-kit" aria-labelledby="bw-kit-h" data-bw-kit><h2 class="bw-h" id="bw-kit-h">${K.kit}</h2>
      <p class="bw-print-line"><span>${T.print.paper}</span> · <span>${K.cards}: ${mm(T.print.cardMm)}</span> · <span>${K.standees}: ${mm(T.print.standeeMm)}</span></p>
      <p class="wb-muted" data-bw-print-note>${T.note}</p>
      <p class="bw-actions"><button type="button" class="wb-btn wb-btn-primary" data-bw-print>${K.print}</button></p></section>
    <section class="bw-boards" aria-labelledby="bw-boards-h"><h2 class="bw-h" id="bw-boards-h">${K.boards}</h2><div class="bw-board-row" data-bw-boards>${T.boards.map(board)}</div></section>
    <section class="bw-pieces" aria-labelledby="bw-pieces-h"><h2 class="bw-h" id="bw-pieces-h">${K.pieces}</h2><ul class="bw-piece-list" data-bw-pieces>${T.pieces.map(piece)}</ul></section>
    <section class="bw-tokens" aria-labelledby="bw-tokens-h"><h2 class="bw-h" id="bw-tokens-h">${K.tokens}</h2><ul class="bw-token-list" data-bw-tokens>${T.tokens.map((t) => html`<li class="bw-token" data-bw-token="${t.id}" data-bw-count="${String(t.count)}"><span class="tt-token">${t.label}</span><span class="bw-token-n">${fill(K.count, { n: t.count })}</span><span class="wb-muted">${t.about}</span></li>`)}</ul></section>
    <section class="bw-cards-panel" aria-labelledby="bw-cards-h"><h2 class="bw-h" id="bw-cards-h">${K.cards}</h2>${cards()}</section>
    <section class="bw-rounds-panel" aria-labelledby="bw-rounds-h"><h2 class="bw-h" id="bw-rounds-h">${K.rounds}</h2><ol class="bw-rounds" data-bw-rounds>${T.rounds.map((r) => html`<li class="tt-round" data-bw-round="${r.beat}"><b>${beatOf(r.beat).title}</b> ${r.table}</li>`)}</ol></section>`;
}

/* ------------------------------------------------------------------ cast */

/** The actions a character's buttons play: every action its object declares, worded by the object's own label; the episode's own when no object exists yet. */
function actionsOf(c) {
  const rig = W.objects?.types?.[c.object]?.rig;
  if (rig) return Object.entries(rig.actions).map(([id, a]) => [id, a.label]);
  const wanted = new Set([B.stage.walk.action, B.stage.arrive, ...B.episode.beats.flatMap((b) => (b.actions ?? []).filter((a) => a.who === c.id).map((a) => a.action))]);
  return [...wanted].map((id) => [id, id]);
}

/** A card for a character: a turntable canvas, its name, role, place, what it does and the episodes it is in. */
function character(c) {
  const C = WORDS.cast;
  const eps = c.episodes.length ? c.episodes.map((id) => (id === E.id ? html`<a href="${editionOf('episode').page}">${B.episode.title}</a>` : id)) : null;
  return html`<article class="bw-char" data-bw-char="${c.id}" data-bw-type="${c.object}">
    <canvas class="bw-solo" data-bw-solo="${c.object}" data-bw-char-canvas="${c.id}" role="img" aria-label="${c.name} · ${typeLabel(c.object) || roleLabel(c.role)}"></canvas>
    <div class="bw-char-body"><h3>${c.name}</h3>
      <dl class="bw-pairs"><dt>${C.role}</dt><dd>${roleLabel(c.role)}</dd><dt>${C.places}</dt><dd>${placeOf(c.place).name}</dd></dl>
      <p class="bw-char-about">${c.about}</p>
      <p class="bw-char-eps" data-bw-episodes><b>${C.appearsIn}</b> ${eps ? eps.map((x, i) => html`${i ? ', ' : ''}${x}`) : html`<span class="wb-muted" data-bw-no-episode>${C.noEpisode}</span>`}</p>
      <p class="bw-char-actions" data-bw-actions>${actionsOf(c).map(([id, label]) => html`<button type="button" class="wb-btn wb-btn-ghost wb-btn-sm" data-bw-action="${id}" data-bw-char="${c.id}">${label}</button>`)}</p></div></article>`;
}

/** The cast page's body. */
function castBody() {
  const C = WORDS.cast;
  return html`${pageHead(C.title, B.episode.title, B.cast.world.about)}
    ${editionBar('cast')}
    <section class="bw-chars" aria-labelledby="bw-chars-h"><h2 class="bw-h" id="bw-chars-h">${C.title}</h2><div class="bw-char-row" data-bw-characters>${B.cast.characters.map(character)}</div></section>
    <section class="bw-places" aria-labelledby="bw-places-h"><h2 class="bw-h" id="bw-places-h">${C.places}</h2><ul class="bw-place-list" data-bw-places>${B.cast.places.map((p) => html`<li data-bw-place="${p.id}"><b>${p.name}</b><span class="wb-muted">${p.about}</span></li>`)}</ul></section>
    <section class="bw-planned" aria-labelledby="bw-planned-h"><h2 class="bw-h" id="bw-planned-h">${C.planned}</h2><ul class="bw-planned-list" data-bw-planned>${B.cast.planned.map((p) => html`<li data-bw-planned-episode="${p.id}"><b>${p.title}</b> <span class="wb-muted">${p.cast.map((id) => characterOf(id).name).join(', ')}</span><p><b>${C.needs}</b> ${p.needs}</p></li>`)}</ul></section>`;
}

/** The kit pages: the tabletop and the cast, each with the shell's crumbs and title. @param {'tabletop'|'cast'} page */
export function kitPage(page) {
  if (page === 'tabletop') {
    const e = editionOf('tabletop');
    return { title: `${B.episode.title} · ${e.name}`, description: B.episode.logline, top: crumbs(e.name), body: tabletopBody() };
  }
  return { title: `${B.episode.title} · ${WORDS.cast.title}`, description: B.cast.world.about, top: crumbs(WORDS.cast.title), body: castBody() };
}
