// @ts-check
/**
 * The AI films design's review pages, built when they are asked for from the design's data and nothing else: the series (data/series.json), the
 * film language (data/language.json), the stills and what was made of them (data/stills.json, data/made.json), the page's own words
 * (data/page.json) and the nine treatments (data/films). Every word drawn is one of those files'. A still that is not made yet is drawn as that,
 * with the command that makes it. Tension curves are drawn from the beats' tension and seconds; a beat's strategies link to the language.
 *
 *   import { loadModel, indexPage, filmPage } from './pages.mjs';
 *   indexPage(loadModel())            the series, the film language, the grades and how the films are made
 *   filmPage(loadModel(), '05-history')   one film: its world, acts, tension and every beat
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { escapeHtml as esc } from '../../../src/lib/html.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BASE = '/designs/ai-evolution-films/';
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));

/** Everything the pages draw. */
export function loadModel() {
  const series = json('data/series.json'), language = json('data/language.json'), page = json('data/page.json'), stills = json('data/stills.json');
  const made = fs.existsSync(path.join(DESIGN, 'data/made.json')) ? json('data/made.json') : { stills: {} };
  const films = series.order.filter((/** @type {any} */ o) => fs.existsSync(path.join(DESIGN, `data/films/${o.film}.json`)))
    .map((/** @type {any} */ o) => json(`data/films/${o.film}.json`));
  const strategies = new Map(language.sections.flatMap((/** @type {any} */ s) => s.strategies.map((/** @type {any} */ t) => [t.id, { ...t, section: s.id }])));
  /** @type {Map<string, {film: any, beat: any}[]>} */
  const uses = new Map();
  for (const film of films) for (const a of film.acts) for (const b of a.beats) for (const s of b.strategies) uses.set(s, [...(uses.get(s) ?? []), { film, beat: b }]);
  const grades = new Map(series.grades.map((/** @type {any} */ g) => [g.id, g]));
  const stillById = new Map(stills.stills.map((/** @type {any} */ s) => [s.id, s]));
  return { series, language, page, stills, made, films, strategies, uses, grades, stillById };
}

const L = (/** @type {any} */ m, /** @type {string} */ k) => m.page.labels[k];
const mmss = (/** @type {number} */ s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const shortTitle = (/** @type {any} */ m, /** @type {any} */ f) => f.title.replace(new RegExp(`^${m.series.title}:\\s*`), '');
const beatsOf = (/** @type {any} */ f) => {
  let at = 0;
  return f.acts.flatMap((/** @type {any} */ a) => a.beats.map((/** @type {any} */ b) => { const x = { ...b, act: a.id, start: at, end: at + b.seconds }; at += b.seconds; return x; }));
};

/** A still as it is drawn: its kept JPEG, or what makes it. @param {any} m @param {string} id @param {string} [cls] */
function still(m, id, cls = '') {
  const s = m.stillById.get(id), k = m.made.stills[id];
  const cap = `<figcaption>${esc(s?.caption ?? id)}</figcaption>`;
  if (!k) return `<figure class="still pending ${cls}"><div class="frame" style="aspect-ratio:${s?.render?.width ?? 16}/${s?.render?.height ?? 9}"><span>Not rendered yet<code>node designs/ai-evolution-films/scripts/stills.mjs ${esc(id)}</code></span></div>${cap}</figure>`;
  return `<figure class="still ${cls}"><img src="${BASE}stills/${k.sha256}.jpg" width="${k.width}" height="${k.height}" alt="${esc(s?.caption ?? id)}" loading="lazy">${cap}</figure>`;
}

/** A film's tension curve: the area under each beat's tension, its acts, its climax, its short, the grade of each beat and where it is silent. */
function curve(/** @type {any} */ m, /** @type {any} */ f, big = false) {
  const W = big ? 1200 : 320, H = big ? 230 : 64, top = big ? 44 : 4, bottom = big ? 54 : 14, h = H - top - bottom;
  const beats = beatsOf(f), T = f.runtime, X = (/** @type {number} */ t) => (t / T) * W, Y = (/** @type {number} */ v) => top + (1 - v) * h;
  const pts = beats.map((/** @type {any} */ b) => [X(b.start + b.seconds / 2), Y(b.tension)]);
  pts.unshift([0, Y(beats[0].tension)]); pts.push([W, Y(beats[beats.length - 1].tension)]);
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${Math.min(top + h, Math.max(top, c1[1])).toFixed(1)} ${c2[0].toFixed(1)},${Math.min(top + h, Math.max(top, c2[1])).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  const area = `${d} L${W},${top + h} L0,${top + h} Z`;
  const grade = beats.map((/** @type {any} */ b) => `<rect x="${X(b.start).toFixed(1)}" y="${top + h + (big ? 6 : 3)}" width="${Math.max(0.5, X(b.seconds)).toFixed(1)}" height="${big ? 8 : 4}" fill="${m.grades.get(b.shot.grade)?.swatch[1] ?? '#888'}"><title>${esc(b.title)} · ${esc(m.grades.get(b.shot.grade)?.era ?? b.shot.grade)}</title></rect>`).join('');
  const voice = big ? beats.filter((/** @type {any} */ b) => b.narration.length).map((/** @type {any} */ b) => `<rect class="said" x="${X(b.start).toFixed(1)}" y="${top + h + 18}" width="${Math.max(0.5, X(b.seconds) - 1).toFixed(1)}" height="4"/>`).join('') : '';
  let acts = '';
  if (big) {
    // act names on two alternating rows, so short acts side by side do not run into each other
    let at = 0;
    f.acts.forEach((/** @type {any} */ a, /** @type {number} */ k) => {
      const len = a.beats.reduce((/** @type {number} */ n, /** @type {any} */ b) => n + b.seconds, 0), row = k % 2 ? top - 4 : top - 18;
      acts += `<line class="act" x1="${X(at)}" x2="${X(at)}" y1="${row + 2}" y2="${top + h}"/><text class="act-name" x="${X(at) + 4}" y="${row}">${esc(a.title)}</text>`;
      at += len;
    });
  }
  const c = beats.find((/** @type {any} */ b) => b.id === f.climax);
  const climax = c ? `<circle class="climax" cx="${X(c.start + c.seconds / 2)}" cy="${Y(c.tension)}" r="${big ? 6 : 3}"/>${big ? `<text class="climax-name" x="${X(c.start + c.seconds / 2) + 10}" y="${Y(c.tension) + 4}">${esc(L(m, 'climax'))}</text>` : ''}` : '';
  const s0 = beats.find((/** @type {any} */ b) => b.id === f.short.from), s1 = beats.find((/** @type {any} */ b) => b.id === f.short.to);
  const short = big && s0 && s1 ? `<path class="short" d="M${X(s0.start)},${H - 14} v6 H${X(s1.end)} v-6"/><text class="short-name" x="${X((s0.start + s1.end) / 2)}" y="${H - 1}" text-anchor="middle">${esc(L(m, 'short'))} · ${Math.round(s1.end - s0.start)} ${esc(L(m, 'seconds'))}</text>` : '';
  return `<svg class="curve${big ? ' big' : ''}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(L(m, 'tension'))}"><path class="area" d="${area}"/><path class="line" d="${d}"/>${acts}${grade}${voice}${climax}${short}</svg>`;
}

/** A shot as words, from the page's shot vocabulary. @param {any} m @param {any} s */
function shotWords(m, s) {
  const v = m.page.shot, parts = [`${v.size[s.size]}, ${v.angle[s.angle]}`];
  let move = v.move[s.move];
  if (s.endZoom != null) move += ` ${s.zoom}→${s.endZoom}`;
  if (s.orbit) move += ` ${s.orbit}°/s`;
  parts.push(move, v.lens[s.lens], v.focus[s.focus], v.light[s.light]);
  if (s.matte && v.matte[s.matte]) parts.push(v.matte[s.matte]);
  const g = m.grades.get(s.grade);
  return `<span class="shot-words">${parts.map((p) => `<span>${esc(p)}</span>`).join('')}<span class="grade-chip"><i style="background:${g?.swatch[1]}"></i>${esc(g?.era ?? s.grade)}</span><span class="transition">${esc(v.transition[s.transition])}</span></span>`;
}

function shell(/** @type {any} */ m, /** @type {string} */ title, /** @type {string} */ body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><link rel="stylesheet" href="${BASE}styles/films.css"></head><body>${body}</body></html>`;
}

/** The series page. @param {any} m */
export function indexPage(m) {
  const S = m.series, total = S.order.reduce((/** @type {number} */ n, /** @type {any} */ o) => n + o.runtime, 0);
  const beats = m.films.reduce((/** @type {number} */ n, /** @type {any} */ f) => n + beatsOf(f).length, 0);
  const nav = `<nav class="top"><a class="brand" href="${BASE}">${esc(S.title)}</a>${m.page.nav.map((/** @type {any} */ n) => `<a href="#${esc(n.id)}">${esc(n.label)}</a>`).join('')}</nav>`;
  const hero = `<header class="hero">${still(m, 'scope', 'hero-still')}<div class="hero-text"><p class="kicker">${esc(m.page.kicker)}</p><h1>${esc(S.title)}</h1><p class="sub">${esc(S.subtitle)}</p><p class="promise">${esc(S.promise)}</p><p class="stats"><b>${m.films.length}</b> films · <b>${Math.round(total / 60)}</b> ${esc(L(m, 'minutes'))} · <b>${beats}</b> ${esc(L(m, 'beats'))}</p></div></header>`;
  const today = m.stills.comparisons.map((/** @type {any} */ c) => `<section id="today" class="band"><h2>${esc(m.page.today.title)}</h2><p class="lead">${esc(m.page.today.lead)}</p><div class="pair">${c.stills.map((/** @type {string} */ id) => still(m, id)).join('')}</div></section>`).join('');
  const films = `<section id="films" class="band"><h2>${esc(L(m, 'films'))}</h2><p class="lead">${esc(L(m, 'filmsLead'))}</p><ol class="film-grid">${m.films.map((/** @type {any} */ f, /** @type {number} */ i) => {
    const o = S.order.find((/** @type {any} */ x) => x.film === f.id);
    return `<li><a class="film-card" href="${BASE}films/${esc(f.id)}"><span class="num">${String(i + 1).padStart(2, '0')}</span><h3>${esc(shortTitle(m, f))}</h3><p class="meta">${mmss(f.runtime)} · ${esc(f.world.name)}</p><p class="logline">${esc(f.logline)}</p>${curve(m, f)}<p class="why">${esc(o?.why ?? '')}</p></a></li>`;
  }).join('')}</ol></section>`;
  const language = `<section id="language" class="band"><h2>${esc(L(m, 'language'))}</h2><p class="lead">${esc(L(m, 'languageLead'))}</p><nav class="sections">${m.language.sections.map((/** @type {any} */ s) => `<a href="#${esc(s.id)}">${esc(s.title)}</a>`).join('')}</nav>${m.language.sections.map((/** @type {any} */ s) => `<section class="lang-section" id="${esc(s.id)}"><h3>${esc(s.title)}</h3><p class="lead">${esc(s.lead)}</p>${s.strategies.map((/** @type {any} */ t) => strategy(m, t)).join('')}</section>`).join('')}</section>`;
  const grades = `<section id="grades" class="band"><h2>${esc(L(m, 'grades'))}</h2><p class="lead">${esc(L(m, 'gradesLead'))}</p><ul class="grades">${S.grades.map((/** @type {any} */ g) => {
    const n = m.films.reduce((/** @type {number} */ k, /** @type {any} */ f) => k + beatsOf(f).filter((/** @type {any} */ b) => b.shot.grade === g.id).length, 0);
    return `<li><span class="swatch">${g.swatch.map((/** @type {string} */ c) => `<i style="background:${c}"></i>`).join('')}</span><b>${esc(g.era)}</b><span class="years">${esc(g.years)}</span><span>${esc(g.mood)}</span><span class="count">${n} ${esc(L(m, 'beats'))}</span></li>`;
  }).join('')}</ul></section>`;
  const P = m.page.production;
  const build = [...m.strategies.values()].filter((t) => t.status === 'build');
  const production = `<section id="production" class="band"><h2>${esc(P.title)}</h2><p class="lead">${esc(P.lead)}</p><ol class="steps">${P.steps.map((/** @type {any} */ s) => `<li><b>${esc(s.title)}</b><span>${esc(s.text)}</span></li>`).join('')}</ol><h3>${esc(P.gap.title)}</h3><p>${esc(P.gap.lead)}</p><p class="chips">${build.map((t) => `<a class="chip build" href="#${esc(t.id)}">${esc(t.name)}</a>`).join('')}</p><div class="decision"><h3>${esc(P.decision.title)}</h3><p>${esc(P.decision.text)}</p></div><h3>${esc(P.cost.title)}</h3><ul>${P.cost.items.map((/** @type {string} */ c) => `<li>${esc(c)}</li>`).join('')}</ul><p class="credit">${esc(S.source.title)}, ${esc(S.source.publisher)}, revision ${S.source.revision}, ${esc(S.source.license)}.</p></section>`;
  return shell(m, m.page.title, `${nav}${hero}<main>${today}${films}${language}${grades}${production}</main>`);
}

/** One strategy: what it does, when, how it is declared, its stills, and the beats that use it. @param {any} m @param {any} t */
function strategy(m, t) {
  const uses = m.uses.get(t.id) ?? [], films = [...new Set(uses.map((/** @type {any} */ u) => u.film))];
  const seq = t.stills.length > 1 && t.stills.every((/** @type {string} */ id, /** @type {number} */ i) => id.endsWith(`-${i + 1}`));
  const stills = t.stills.length ? `<div class="stills${seq ? ' seq' : ''}${t.stills.length === 1 ? ' one' : ''}">${t.stills.map((/** @type {string} */ id) => still(m, id)).join('')}</div>` : '';
  const used = uses.length
    ? `<p class="used">${esc(L(m, 'usedIn'))} ${uses.length} ${esc(L(m, 'beats'))}: ${films.map((/** @type {any} */ f) => `<a href="${BASE}films/${esc(f.id)}#beats">${esc(shortTitle(m, f))} (${uses.filter((/** @type {any} */ u) => u.film === f).length})</a>`).join(' · ')}</p>`
    : `<p class="used none">${esc(L(m, 'notUsed'))}</p>`;
  return `<article class="strategy" id="${esc(t.id)}"><header><h4>${esc(t.name)}</h4><span class="status ${t.status}" title="${esc(m.page.labels.status[t.status])}">${esc(m.page.labels.statusShort[t.status])}</span></header><p class="does">${esc(t.does)}</p><dl><dt>Use</dt><dd>${esc(t.use)}</dd><dt>Declare</dt><dd>${esc(t.declare)}</dd></dl>${stills}${used}</article>`;
}

/** One film. @param {any} m @param {string} id */
export function filmPage(m, id) {
  const f = m.films.find((/** @type {any} */ x) => x.id === id);
  if (!f) return null;
  const i = m.films.indexOf(f), beats = beatsOf(f), s0 = beats.find((b) => b.id === f.short.from), s1 = beats.find((b) => b.id === f.short.to);
  const said = beats.reduce((n, b) => n + b.narration.reduce((/** @type {number} */ k, /** @type {any} */ l) => k + l.say.split(/\s+/).length, 0), 0);
  const voices = new Map(f.voices.map((/** @type {any} */ v) => [v.id, v]));
  const prev = m.films[i - 1], next = m.films[i + 1];
  const nav = `<nav class="top"><a class="brand" href="${BASE}">${esc(m.series.title)}</a><a href="${BASE}#films">${esc(L(m, 'back'))}</a>${prev ? `<a href="${BASE}films/${esc(prev.id)}">← ${esc(shortTitle(m, prev))}</a>` : ''}${next ? `<a href="${BASE}films/${esc(next.id)}">${esc(shortTitle(m, next))} →</a>` : ''}</nav>`;
  const head = `<header class="film-head"><p class="kicker">${String(i + 1).padStart(2, '0')} · ${esc(m.series.title)}</p><h1>${esc(shortTitle(m, f))}</h1><p class="meta">${mmss(f.runtime)} · ${beats.length} ${esc(L(m, 'beats'))} · ${f.acts.length} ${esc(L(m, 'acts')).toLowerCase()} · ${(said / f.runtime).toFixed(1)} ${esc(L(m, 'pace'))}</p><p class="logline">${esc(f.logline)}</p><div class="qm"><div><h3>${esc(L(m, 'hook'))}</h3><p>${esc(f.hook)}</p></div><div><h3>${esc(L(m, 'meaning'))}</h3><p>${esc(f.meaning)}</p></div></div></header>`;
  const tension = `<section class="band"><h2>${esc(L(m, 'tension'))}</h2>${curve(m, f, true)}</section>`;
  let at = 0;
  const acts = `<section class="band"><h2>${esc(L(m, 'acts'))}</h2><ol class="acts">${f.acts.map((/** @type {any} */ a) => {
    const len = a.beats.reduce((/** @type {number} */ n, /** @type {any} */ b) => n + b.seconds, 0), from = at; at += len;
    return `<li style="flex-grow:${len}"><a href="#${esc(a.id)}"><span class="t">${mmss(from)}</span><b>${esc(a.title)}</b><span>${esc(a.purpose)}</span></a></li>`;
  }).join('')}</ol></section>`;
  const W = f.world;
  const world = `<section class="band world"><h2>${esc(L(m, 'world'))}: ${esc(W.name)}</h2><div class="cols"><div><h3>${esc(L(m, 'setting'))}</h3><p>${esc(W.setting)}</p><h3>${esc(L(m, 'look'))}</h3><p>${esc(W.look)}</p></div><div>${W.reuses.length ? `<h3>${esc(L(m, 'reuses'))}</h3><ul>${W.reuses.map((/** @type {any} */ r) => `<li>${esc(r.what)} <code>${esc(r.where)}</code></li>`).join('')}</ul>` : ''}<h3>${esc(L(m, 'builds'))}</h3><ul class="builds">${W.builds.map((/** @type {any} */ b) => `<li><code>${esc(b.type)}</code> ${esc(b.does)}</li>`).join('')}</ul><h3>${esc(L(m, 'voices'))}</h3><ul>${f.voices.map((/** @type {any} */ v) => `<li><b>${esc(v.id)}</b> ${esc(v.role)} <code>${esc(v.natural)}</code></li>`).join('')}</ul></div></div></section>`;
  const sheet = `<section class="band" id="beats"><h2>${esc(L(m, 'beatSheet'))}</h2>${f.acts.map((/** @type {any} */ a) => `<section class="act-block" id="${esc(a.id)}"><h3>${esc(a.title)}</h3><p class="lead">${esc(a.purpose)}</p>${a.beats.map((/** @type {any} */ b0) => {
    const b = beats.find((x) => x.id === b0.id), inShort = s0 && s1 && b.start >= s0.start && b.end <= s1.end;
    const lines = b.narration.length ? b.narration.map((/** @type {any} */ l) => `<p class="line ${l.voice !== 'narrator' ? 'quoted' : ''}">${l.voice !== 'narrator' ? `<span class="who">${esc(voices.get(l.voice)?.role ?? l.voice)}</span>` : ''}${l.voice !== 'narrator' ? '“' : ''}${esc(l.say)}${l.voice !== 'narrator' ? '”' : ''}${l.evidence ? `<span class="ev" tabindex="0">${esc(L(m, 'evidence'))}<span class="tip">${esc(l.evidence)}</span></span>` : ''}</p>`).join('') : `<p class="line silent">${esc(L(m, 'silence'))}</p>`;
    return `<article class="beat${b.id === f.climax ? ' is-climax' : ''}${inShort ? ' in-short' : ''}" id="beat-${esc(b.id)}"><div class="when"><span class="t">${mmss(b.start)}</span><span class="d">${b.seconds} ${esc(L(m, 'seconds'))}</span><span class="tension" style="--t:${b.tension}" title="${esc(L(m, 'tension'))} ${b.tension}"><i></i></span>${b.id === f.climax ? `<span class="tag climax">${esc(L(m, 'climax'))}</span>` : ''}${inShort ? `<span class="tag short">${esc(L(m, 'short'))}</span>` : ''}</div><div class="body"><h4>${esc(b.title)}</h4>${shotWords(m, b.shot)}<div class="pm"><p><b>${esc(L(m, 'picture'))}</b> ${esc(b.picture)}</p><p><b>${esc(L(m, 'motion'))}</b> ${esc(b.motion)}</p></div><div class="said">${lines}</div><p class="sound"><b>${esc(L(m, 'sound'))}</b> ${esc(b.sound)}</p><p class="chips">${b.strategies.map((/** @type {string} */ s) => { const t = m.strategies.get(s); return `<a class="chip ${t?.status ?? ''}" href="${BASE}#${esc(s)}">${esc(t?.name ?? s)}</a>`; }).join('')}</p></div></article>`;
  }).join('')}</section>`).join('')}</section>`;
  const facts = f.facts?.length ? `<section class="band"><h2>${esc(L(m, 'facts'))}</h2><ul class="facts">${f.facts.map((/** @type {any} */ x) => `<li><b>${esc(x.claim)}</b><span>${esc(x.note)}</span></li>`).join('')}</ul></section>` : '';
  const foot = `<section class="band"><h2>${esc(L(m, 'short'))}</h2><p>${esc(f.short.note)}</p><h2>${esc(L(m, 'credit'))}</h2><p class="credit">${esc(f.credit)}</p><p><a href="${BASE}#films">${esc(L(m, 'back'))}</a></p></section>`;
  return shell(m, `${shortTitle(m, f)} · ${m.series.title}`, `${nav}<main class="film">${head}${tension}${acts}${world}${sheet}${facts}${foot}</main>`);
}
