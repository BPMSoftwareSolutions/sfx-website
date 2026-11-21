// The stage pages: the story (episode.html) and the five editions that play it on the same stage (live, playback, simulation, training,
// broadcast). Each page is the figure, what the edition adds, and the lists every edition shares. Node only.
//
//   import { stagePage } from './stage.mjs';
//   const { title, top, body } = stagePage('simulation');
//
// Every word comes from the world (shared.mjs B): data/words.json, the episode, the editions, the cast. Every control a script uses has a
// data-bw-* attribute, listed in HOOKS.md. Each page reads without scripts: the beats, the transcript, the six parts, the record and the
// conditions are text; a decision's feedback is a <details>.
import { B, S, WORDS, beatList, beatOf, conditionsPanel, crumbs, decidedClock, editionBar, editionOf, elementsPanel, figure, fill, html, icon, learningCopy, nodeLabel, onStage, opsPanel, pageHead, raw, recordPanel, requestLabel, stateWord, transcript, truthStrip, view } from './shared.mjs';

export const STAGE_PAGES = ['episode', 'live', 'playback', 'simulation', 'training', 'broadcast'];

/* ------------------------------------------------------------------ simulation */

/** The injectable conditions and the clock as form controls, both SLIs' panels, the requests table and the baseline note. */
function simulation() {
  const W2 = WORDS.simulation;
  const sim = B.episode.simulation;
  const condition = B.episode.story.condition;
  const asOf = decidedClock();
  const out = S.evaluate(sim, condition, asOf);
  const choice = (value, label, checked) => html`<label class="bw-choice"><input type="radio" name="condition" value="${value}" data-bw-inject${checked ? raw(' checked') : ''}><span>${label}</span></label>`;
  return html`<section class="bw-sim" aria-labelledby="bw-sim-h" data-bw-sim><h2 class="bw-h" id="bw-sim-h">${W2.inject}</h2>
    <form class="bw-sim-form" data-bw-sim-form method="get">
      <fieldset class="bw-fieldset"><legend>${W2.inject}</legend>${choice('none', W2.none, false)}${sim.inject.map((id) => choice(id, B.conditions[id].condition, id === condition))}</fieldset>
      <label class="bw-asof"><span class="bw-asof-k">${W2.asOf}</span><select name="asof" data-bw-asof>${sim.clock.map((c) => html`<option value="${c}"${c === asOf ? raw(' selected') : ''}>${c}</option>`)}</select></label>
    </form>
    <div class="bw-slis">
      <section class="bw-sli" data-bw-sli="latency"><h3>${W2.latency}</h3><p data-bw-sli-says>${fill(W2.latencySays, { acknowledged: out.acknowledged, eligible: out.eligible })}</p></section>
      <section class="bw-sli" data-bw-sli="result"><h3>${W2.result}</h3><p data-bw-sli-says>${fill(W2.resultSays, { met: out.met, missed: out.missed, open: out.open, eligible: out.eligible })}</p></section>
    </div>
    <div class="bw-holds" data-bw-holds><h3>${W2.holds}</h3><ul data-bw-holds-list>${sim.observe.concat(sim.inject).filter((id) => out.holds[id]).map((id) => html`<li data-bw-holds-id="${id}">${B.conditions[id].observable}</li>`)}</ul></div>
    <table class="bw-table bw-requests" data-bw-requests><thead><tr><th scope="col">${WORDS.record.request}</th><th scope="col">${WORDS.record.received}</th><th scope="col">${WORDS.record.deadline}</th><th scope="col">${WORDS.record.reconciled}</th><th scope="col">${WORDS.record.disposition}</th></tr></thead><tbody>${out.rows.map((r) => html`<tr data-bw-request="${r.id}"${r.id === B.episode.story.request ? raw(' data-bw-followed') : ''}><th scope="row">${requestLabel(r.id)}</th><td data-bw-req="received">${r.received}</td><td data-bw-req="deadline">${r.deadline}</td><td data-bw-req="reconciled">${r.reconciled ?? WORDS.record.none}</td><td data-bw-req="disposition" data-bw-state="${r.state}">${stateWord(r.state)}</td></tr>`)}</tbody></table>
    <p class="bw-baseline" data-bw-baseline><b>${W2.baseline}</b> ${sim.baseline}</p>
  </section>`;
}

/* ------------------------------------------------------------------ training */

/** Each decision as a fieldset of its options; each option's verdict, reason and evidence inside a <details>, so it reads without scripts. */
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
    </fieldset>`)}
    <p class="bw-actions"><button type="button" class="wb-btn wb-btn-primary" data-bw-continue>${T.continue}</button><button type="button" class="wb-btn wb-btn-ghost" data-bw-retry>${T.tryAgain}</button></p>
  </section>`;
}

/* ------------------------------------------------------------------ playback */

/** The retained run's events as an ordered list, in the order they were kept, and the line that says no real run is retained. */
function playback() {
  const P = WORDS.playback;
  const r = B.retained;
  return html`<section class="bw-playback" aria-labelledby="bw-playback-h" data-bw-playback><h2 class="bw-h" id="bw-playback-h">${P.run}</h2>
    <p class="bw-noreal" data-bw-noreal>${P.noReal}</p>
    ${r ? html`<p class="bw-injected"><b>${P.condition}</b> ${B.conditions[r.condition].condition}</p>
    <h3>${P.events}</h3>
    <ol class="bw-events" data-bw-events>${r.events.map((e, i) => html`<li class="bw-event" data-bw-event="${String(i)}" data-bw-at="${e.at}" data-bw-request="${e.request}" data-bw-kind="${e.kind}"${e.request === B.episode.story.request ? raw(' data-bw-followed') : ''}><time class="bw-event-at">${e.at}</time> <b>${P[e.kind]}</b> ${requestLabel(e.request)}${e.state ? html` <span class="bw-event-state" data-bw-state="${e.state}">${stateWord(e.state)}</span>` : ''}</li>`)}</ol>` : ''}
  </section>`;
}

/* ------------------------------------------------------------------ live */

/** The scenario's path, every step unresolved and not observed, and what binding it to a run needs. */
function live() {
  const V = WORDS.live;
  const edgeOf = new Map(view.edges.map((e) => [e.id, e]));
  const step = (id) => {
    const e = edgeOf.get(id);
    const words = fill(learningCopy.diagram.step, { from: nodeLabel.get(e.from), to: nodeLabel.get(e.to) });
    return { id, words, label: e.label };
  };
  return html`<section class="bw-live" aria-labelledby="bw-live-h" data-bw-live><h2 class="bw-h" id="bw-live-h">${V.path}</h2>
    <ol class="bw-live-steps" data-bw-live-steps>${B.flow.steps.map((edges, i) => html`<li class="bw-live-step" data-bw-live-step="${String(i)}" data-bw-edges="${edges.join(' ')}">
      <span class="bw-live-what">${edges.map((id, k) => { const s = step(id); return html`${k ? html`<span class="bw-live-and"> + </span>` : ''}<span data-bw-edge="${id}">${s.words}${s.label ? html` <small class="wb-muted">${s.label}</small>` : ''}</span>`; })}</span>
      <span class="bw-live-state"><b class="bw-live-unresolved" data-bw-live-state="unresolved">${V.unresolved}</b><span class="wb-muted" data-bw-live-observed="not-observed">${V.notObserved}</span></span></li>`)}</ol>
    <div class="bw-binding" data-bw-binding><h3>${V.binding}</h3><p>${V.bindingSays}</p></div>
  </section>`;
}

/* ------------------------------------------------------------------ broadcast */

/** The cards over the frame: the title card, the SLI card Theo writes, and the debrief. The controller shows one at a time. */
function cards() {
  const C = B.episode.cards;
  const t = B.episode;
  const next = C.debrief.next;
  return `<div class="bw-cards" data-bw-cards>${html`
    <div class="bw-sc bw-sc-title" data-bw-card="title" hidden><h2>${t.title}</h2><p>${t.logline}</p><p class="bw-sc-small">${t.label}</p></div>
    <div class="bw-sc bw-sc-sli" data-bw-card="sli" hidden><h2>${C.sli.title}</h2><div class="bw-fraction"><p class="bw-top">${C.sli.top}</p><p class="bw-bottom">${C.sli.bottom}</p></div><p class="bw-sc-small">${C.sli.policy}</p></div>
    <div class="bw-sc bw-sc-debrief" data-bw-card="debrief" hidden><h2>${C.debrief.title}</h2><p>${C.debrief.demonstrate}</p><ul class="bw-proof">${C.debrief.proof.map((p) => html`<li><b>${p.name}</b> ${p.text}</li>`)}</ul><p class="bw-sc-next"><b>${WORDS.broadcast.next}</b> ${next.lesson} ${next.title}. ${next.says}</p></div>`}</div>`;
}

/** Record the footage, save the soundtrack, and the film FilmCraft assembles from them. */
function broadcast() {
  const K = WORDS.broadcast;
  return html`<section class="bw-broadcast" aria-labelledby="bw-broadcast-h" data-bw-broadcast><h2 class="bw-h" id="bw-broadcast-h">${editionOf('broadcast').name}</h2>
    <p class="bw-actions"><button type="button" class="wb-btn wb-btn-primary" data-bw-record>${icon('play', 'wb-i-sm')}${K.record}</button><button type="button" class="wb-btn wb-btn-ghost" data-bw-record-stop hidden>${icon('stop', 'wb-i-sm')}${K.stop}</button><button type="button" class="wb-btn wb-btn-ghost" data-bw-save-soundtrack>${icon('download', 'wb-i-sm')}${K.saveSoundtrack}</button></p>
    <p class="bw-record-status" data-bw-record-status data-bw-recording="${K.recording}" aria-live="polite"></p>
    <p class="wb-muted" data-bw-folder-note>${K.folder}</p>
    <p class="wb-note wb-note-warn bw-unsupported" data-bw-unsupported hidden>${icon('alert', 'wb-i-sm')}<span>${K.unsupported}</span></p>
    <div class="bw-film" data-bw-film data-bw-made="${B.film.made ? 'true' : 'false'}"><h3>${K.film}</h3><p>${K.filmSays}</p><pre class="bw-command"><code data-bw-film-command>${B.film.command}</code></pre>
      ${B.film.made ? html`<p class="bw-actions"><a class="wb-btn wb-btn-primary" data-bw-download href="../film/${B.film.file}" download>${icon('download', 'wb-i-sm')}${K.download}</a>${B.film.srt ? html`<a class="wb-btn wb-btn-ghost" data-bw-captions-file href="../film/${B.film.srt}" download>${K.captionsFile}</a>` : ''}</p>` : html`<p class="bw-not-made" data-bw-not-made>${K.notMade}</p>`}
    </div></section>`;
}

/* ------------------------------------------------------------------ the page */

const EDITION = { simulation, training, playback, live, broadcast };

/**
 * One stage page: the shell's crumbs and title, and the body. The figure comes first, what the edition adds follows it, then the lists every
 * edition shares (the beats, the record, the conditions, the six parts, the transcript).
 * @param {string} page episode, live, playback, simulation, training or broadcast
 */
export function stagePage(page) {
  const e = editionOf(page);
  const kicker = e.name;
  const asOf = decidedClock();
  const main = page === 'broadcast' ? figure({ wide: true, layers: cards() }) : figure();
  const extra = EDITION[page] ? EDITION[page]() : '';
  const body = html`${pageHead(kicker, B.episode.title, B.episode.logline)}
    ${editionBar(page)}
    ${truthStrip(page)}
    ${main}
    ${opsPanel()}
    ${extra}
    <div class="bw-grid">${beatList()}${onStage()}</div>
    <div class="bw-grid">${recordPanel(asOf)}${conditionsPanel()}</div>
    ${elementsPanel()}
    ${transcript()}`;
  return { title: `${B.episode.title} · ${e.name}`, description: B.episode.logline, top: crumbs(e.name), body };
}
