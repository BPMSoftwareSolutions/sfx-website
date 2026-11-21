// The review page (index.html): what this design is, the pages to try, and everything the owner is asked to confirm, every number computed
// from the design's own data, the diagrams and the pages' own sizes. Node only.
//
//   import { reviewPage } from './review.mjs';
//   const out = reviewPage({ cost });     // cost: what render.mjs measured (preview/cost.json's pages)
//
// Its prose is this page's own; every name, count, quote, path and size is read. Styled by inline CSS from the tokens of designs/tokens.json.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { DESIGN, ROOT, readRoot, textOf, textsIn } from '../world.mjs';
import { B, E, GENERATED, W, WORDS, characterOf, html, learningCopy, nodeLabel, placeOf, raw, roleLabel, typeLabel, view } from './shared.mjs';

const brief = readFileSync(join(DESIGN, 'design-discussion.md'), 'utf8');
const bytes = (n) => (n >= 10240 ? `${(n / 1024).toFixed(0)} KB` : n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} B`);
const code = (x) => html`<code>${x}</code>`;

/** The owner's words from the brief: a paragraph found by how it starts, without its markdown. */
const quote = (start) => {
  const line = brief.split('\n').find((l) => l.startsWith(start));
  if (!line) throw new Error(`design-discussion.md has no paragraph starting "${start}"`);
  return line.replaceAll('**', '');
};

/** The CSS custom properties of designs/tokens.json, so the page speaks the same tokens as the app. */
const tokenCss = () => W.tokens.tokens.map((t) => {
  const rgb = t.rgb && /^#[0-9a-f]{6}$/i.test(t.value) ? ` --${t.name}-rgb: ${[1, 3, 5].map((i) => parseInt(t.value.slice(i, i + 2), 16)).join(', ')};` : '';
  return `--${t.name}: ${t.value};${rgb}`;
}).join(' ');

const STYLE = `
:root { ${tokenCss()} color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 400 16px/1.6 var(--font); }
.wrap { max-width: 1120px; margin: 0 auto; padding: 0 16px 64px; }
header.hero { padding: 48px 0 20px; }
.eyebrow { margin: 0 0 10px; font: 500 13px/1.4 var(--mono); color: var(--accent-2); }
h1 { margin: 0 0 14px; font-size: 38px; line-height: 1.15; font-weight: 600; text-wrap: balance; }
h2 { margin: 52px 0 12px; font-size: 25px; line-height: 1.25; font-weight: 600; scroll-margin-top: 16px; }
h3 { margin: 26px 0 8px; font-size: 17px; font-weight: 600; }
p { margin: 0 0 14px; max-width: 78ch; }
.lede { font-size: 18px; color: var(--muted); }
a { color: var(--accent-2); }
code { font: 400 13px/1.4 var(--mono); background: var(--panel-2); padding: 1px 5px; border-radius: 5px; overflow-wrap: anywhere; }
pre { margin: 10px 0 14px; padding: 12px 14px; background: var(--bg-2); border: 1px solid var(--line); border-radius: 10px; overflow-x: auto; font: 400 13px/1.5 var(--mono); }
pre code { background: none; padding: 0; }
blockquote { margin: 0 0 14px; padding: 4px 0 4px 16px; border-left: 3px solid var(--accent); color: var(--text); max-width: 78ch; }
nav.toc { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 22px 0 0; padding: 14px 0 0; border-top: 1px solid var(--line); font-size: 14.5px; }
nav.toc a { text-decoration: none; }
.card { background: var(--panel); border: 1px solid var(--line); border-radius: var(--radius); padding: 16px 18px; }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
.cards li { margin: 0; }
.cards .card { height: 100%; }
a.card.link { display: block; text-decoration: none; color: inherit; }
a.card.link:hover { border-color: var(--accent); }
.cards .card b { display: block; margin-bottom: 4px; }
.cards .card span { color: var(--muted); font-size: 14.5px; }
.scroll { overflow-x: auto; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
table { width: 100%; border-collapse: collapse; font-size: 14px; }
th, td { text-align: left; vertical-align: top; padding: 8px 12px; border-top: 1px solid var(--line); }
thead th { border-top: 0; font-weight: 600; color: var(--muted); font-size: 13px; }
td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.chip { display: inline-block; padding: 0 8px; border-radius: 999px; border: 1px solid currentColor; font: 500 12px/1.7 var(--font); white-space: nowrap; }
.chip.ok { color: var(--green); } .chip.warn { color: var(--gold); } .chip.bad { color: var(--danger); } .chip.info { color: var(--accent-2); }
details { margin: 0 0 10px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
details > summary { padding: 10px 14px; cursor: pointer; font-weight: 500; }
details > .inside { padding: 0 14px 12px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.src { display: block; color: var(--muted); font-size: 12.5px; }
.muted { color: var(--muted); }
a:focus-visible, summary:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
footer { margin: 56px 0 0; padding-top: 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 14px; }
@media (max-width: 760px) { h1 { font-size: 29px; } .grid2 { grid-template-columns: 1fr; } }
`;

/** A table from headers and rows. */
const table = (heads, rows, { numeric = [] } = {}) => html`<div class="scroll"><table><thead><tr>${heads.map((h, i) => html`<th scope="col"${numeric.includes(i) ? raw(' class="num"') : ''}>${h}</th>`)}</tr></thead><tbody>${rows.map((r) => html`<tr>${r.map((c, i) => html`<td${numeric.includes(i) ? raw(' class="num"') : ''}>${c}</td>`)}</tr>`)}</tbody></table></div>`;

/* ------------------------------------------------------------------ sections */

function tryPages() {
  const home = B.editions.home;
  const rows = [
    { page: home.page, name: home.name, line: home.experience, truth: home.truth },
    ...B.editions.editions.map((e) => ({ page: e.page, name: e.name, line: e.experience, truth: e.truth })),
    { page: 'cast.html', name: WORDS.cast.title, line: B.cast.world.about },
    { page: 'course.html', name: `${learningCopy.course.brief} ${B.episode.teaches.brief}`, line: B.episode.teaches.question },
  ];
  // Every other episode of the world plays in the same editions, its pages in a folder of its own (render.mjs).
  const others = W.episodes.filter((e) => e !== W.episode);
  const pages = [home.page, ...B.editions.editions.map((e) => e.page)];
  const names = [home.name, ...B.editions.editions.map((e) => e.name)];
  return html`<ul class="cards">${rows.map((r) => html`<li><a class="card link" href="screens/${r.page}"><b>${r.name}</b><span>${r.line}</span>${r.truth ? html`<span class="src">${B.editions.truths[r.truth].label}</span>` : ''}</a></li>`)}</ul>
    ${others.map((e) => html`<h3>${textOf(e.title).text}</h3><p>${textOf(e.logline).text}</p><ul class="cards">${pages.map((p, i) => html`<li><a class="card link" href="screens-${e.id}/${p}"><b>${names[i]}</b></a></li>`)}<li><a class="card link" href="screens-${e.id}/cast.html"><b>${WORDS.cast.title}</b></a></li></ul>`)}`;
}

function elements() {
  const keys = ['person', 'objective', 'obligation', 'complication', 'decision', 'evidence'];
  const rows = keys.map((k) => {
    const el = W.episode.elements[k];
    const says = textOf(el.says);
    return [html`<b>${B.words.elements[k]}</b><span class="src">${B.words.elements[`${k}Asks`]}</span>`,
      html`${says.text}<span class="src">${says.kind === 'authored' ? 'authored' : `${says.from}${says.pointer ?? ''}`}</span>`,
      el.from.map((t) => { const x = textOf(t); return html`<span class="src">${x.from}${x.pointer}</span>`; })];
  });
  return table(['Part', 'What it says in this story', 'Rests on (the lesson)'], rows);
}

function cast() {
  const rows = B.cast.characters.map((c) => [html`<b>${c.name}</b>`, roleLabel(c.role), placeOf(c.place).name, typeLabel(c.object) || html`<span class="muted">${c.object}</span>`, c.episodes.length ? c.episodes.join(', ') : WORDS.cast.noEpisode]);
  return html`${table([WORDS.cast.title, WORDS.cast.role, WORDS.cast.places, 'Object', WORDS.cast.appearsIn], rows)}
    <p class="muted">${W.objects ? `${Object.keys(W.objects.types).length} character objects are declared in data/objects/cast.json, packed into the page catalog beside the scene's own types.` : 'data/objects/cast.json does not exist yet, so no character has an object and the stage draws none.'}</p>`;
}

function editions() {
  const all = [{ id: 'home', ...B.editions.home }, ...B.editions.editions];
  return table(['Edition', 'Page', WORDS.editions.truth, 'What the label says', WORDS.editions.state], all.map((e) => {
    const t = B.editions.truths[e.truth];
    return [html`<b>${e.name}</b><span class="src">${e.experience}</span>`, html`<a href="screens/${e.page}">${e.page}</a>`, html`<span class="chip info">${t.label}</span>`, t.says, e.state ? e.state : ''];
  }));
}

/** A WAV's seconds, read from its header. */
function wavSeconds(path) {
  const b = readFileSync(path);
  let at = 12;
  let byteRate = 0;
  while (at + 8 <= b.length) {
    const id = b.toString('ascii', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (id === 'fmt ') byteRate = b.readUInt32LE(at + 16);
    if (id === 'data') return (Math.min(size, b.length - at - 8)) / byteRate;
    at += 8 + size + (size % 2);
  }
  return null;
}

/** What `film.mjs --speech` reports, from the narration it already synthesized: whether each beat's lines are said before the beat ends. */
function speech() {
  const gap = W.film.dialogue.gapSeconds;
  const rows = E.beats.map((b, i) => {
    let free = 0;
    let missing = false;
    for (const [k, l] of b.lines.entries()) {
      const file = join(DESIGN, W.film.workdir, `speech-${i + 1}-${k + 1}.wav`);
      const s = existsSync(file) ? wavSeconds(file) : null;
      if (s === null) { missing = true; continue; }
      free = Math.max(l.at, free) + s + gap;
    }
    const needs = Math.ceil(free);
    return missing ? [b.id, String(b.seconds), html`<span class="chip warn">not measured</span>`, ''] : [b.id, String(b.seconds), needs > b.seconds ? html`<span class="chip bad">needs ${needs} s</span>` : html`<span class="chip ok">fits</span>`, needs];
  });
  return table(['Beat', 'Seconds', 'Speech', 'Needs (s)'], rows, { numeric: [1, 3] });
}

function film() {
  const F = W.film;
  const made = B.film.made;
  return html`<p><a href="${F.filmcraft.release}" rel="noopener noreferrer">FilmCraft ${F.filmcraft.version}</a> · ${F.filmcraft.license}. ${B.film.made ? `The film ${F.export.file} is made.` : `The film ${F.export.file} is not made yet.`} <span class="chip ${made ? 'ok' : 'warn'}">${made ? 'made' : 'not made'}</span></p>
    <p>${F.export.preset}, ${F.sequence.width} × ${F.sequence.height} at ${F.sequence.fps} fps, captions burned in and kept as ${F.export.captionSidecar.toUpperCase()}. Run it from the repository, after recording the footage from the YouTube edition:</p>
    <pre><code>${B.film.command}</code></pre>
    <h3>The speech timing check</h3>
    <p>${code('node designs/business-world/scripts/film.mjs --speech')} says every line in its speaker's voice and reports whether each beat's lines are said before it ends. This is that report, read from the narration already synthesized in ${code(`${F.workdir}/`)}.</p>
    ${speech()}`;
}

/** An id-keyed difference between two lists. */
function diffById(a = [], b = [], key = 'id') {
  const A = new Map(a.map((x) => [x[key], x]));
  const Bm = new Map(b.map((x) => [x[key], x]));
  const changed = [...Bm.keys()].filter((id) => A.has(id) && JSON.stringify(A.get(id)) !== JSON.stringify(Bm.get(id))).map((id) => {
    const fields = [...new Set([...Object.keys(A.get(id)), ...Object.keys(Bm.get(id))])].filter((f) => JSON.stringify(A.get(id)[f]) !== JSON.stringify(Bm.get(id)[f]));
    return { id, fields, before: A.get(id), after: Bm.get(id) };
  });
  return { added: [...Bm.keys()].filter((id) => !A.has(id)), removed: [...A.keys()].filter((id) => !Bm.has(id)), changed };
}

function diagramChanges() {
  const was = readRoot(`src/content/workbench-learning-diagrams/${E.scene.diagram}.json`);
  const now = W.diagram;
  const lists = [['groups', 'id'], ['nodes', 'id'], ['edges', 'id'], ['flows', 'id'], ['notes', 'node']];
  const short = (v) => { const s = JSON.stringify(v) ?? '(none)'; return s.length > 110 ? `${s.slice(0, 107)}...` : s; };
  const rows = lists.map(([name, key]) => {
    const d = diffById(was[name], now[name], key);
    const none = !d.added.length && !d.removed.length && !d.changed.length;
    return [name, d.added.join(', ') || '', d.removed.join(', ') || '', none ? html`<span class="muted">unchanged</span>` : d.changed.map((c) => html`<div>${code(c.id)} ${c.fields.map((f) => html`<span class="src">${f}: ${short(was[name].find((x) => x[key] === c.id)[f])} → ${short(now[name].find((x) => x[key] === c.id)[f])}</span>`)}</div>`)];
  });
  const flow = now.flows.find((f) => f.id === [].concat(E.scene.flow)[0]);
  const steps = flow.steps ?? flow.edges.map((e) => [e]);
  const edge = (id) => view.edges.find((e) => e.id === id);
  const forks = steps.filter((s) => s.length > 1);
  const wasFlow = was.flows.find((f) => f.id === [].concat(E.scene.flow)[0]);
  const wasSteps = wasFlow.steps ?? wasFlow.edges.map((e) => [e]);
  return html`<p>The scene this episode needs differs from the course's own R01 diagram in what the table lists. The proposed diagram is ${code(`designs/business-world/data/diagrams/${E.scene.diagram}.json`)}; the course's is ${code(`src/content/workbench-learning-diagrams/${E.scene.diagram}.json`)}, which this design leaves as it is.</p>
    ${table(['List', 'Added', 'Removed', 'Changed'], rows)}
    <h3>The flow ${code([].concat(E.scene.flow).join(' then '))}, step by step</h3>
    <div class="grid2"><div class="card"><b>In the course now</b><ol>${wasSteps.map((s) => html`<li>${s.join(' + ')}</li>`)}</ol></div><div class="card"><b>Proposed</b><ol>${steps.map((s) => html`<li>${s.join(' + ')}</li>`)}</ol></div></div>
    <p>${forks.length ? `${forks.length === 1 ? 'The step that forks' : 'The steps that fork'}: ${forks.map((s) => s.map((id) => `${nodeLabel.get(edge(id).from)} to ${nodeLabel.get(edge(id).to)} (${id})`).join(' and ')).join('; ')}. The dot splits there into dots that move in sync and rejoin as one.` : 'No step of the flow forks.'}</p>`;
}

function contracts() {
  const dir = join(DESIGN, 'contracts');
  const rows = readdirSync(dir).filter((f) => f.endsWith('.draft.schema.json')).sort().map((f) => {
    const s = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    const examples = (s.examples ?? []).length;
    return [code(f), s.title ?? '', s.description ?? '', examples ? String(examples) : ''];
  });
  return html`<p>${rows.length} draft contracts, each registered nowhere until the owner approves the design. Every data file passes its own, and ${code('check.mjs')} holds them.</p>${table(['Contract', 'Title', 'What it pins', 'Examples'], rows, { numeric: [3] })}`;
}

function facts() {
  const rows = W.facts.facts.map((f) => [code(f.id), f.scope, f.screens.map((s, i) => (s === 'all' ? s : html`${i ? ', ' : ''}<a href="screens/${s}">${s}</a>`)), f.observable, f.check]);
  const approved = W.facts.facts.filter((f) => f.scope === 'approved').length;
  return html`<p>${W.facts.facts.length} facts: ${approved} the owner confirms by using the pages, ${W.facts.facts.length - approved} that ${code('check.mjs')} computes on every render.</p>${table(['Fact', 'Scope', 'Pages', 'What is observable', 'Checked by'], rows)}`;
}

function authored() {
  const files = [
    ['data/cast.json', W.cast], ['data/stage.json', W.stage], ['data/editions.json', W.editions], ['data/broadcast.json', W.broadcast], ['data/film.json', W.film],
    [`data/tabletop/${W.episode.id}.json`, W.tabletop], ['data/words.json', W.words], ...W.episodes.map((e) => [`data/episodes/${e.id}.json`, e]),
  ].map(([file, data]) => [file, textsIn(data).filter((t) => 'authored' in t)]);
  const total = files.reduce((n, [, t]) => n + t.length, 0);
  return html`<p>${total} texts are this design's own copy, not the lesson's words and not the owner's. Each is listed with where it sits. Say which to change.</p>${files.filter(([, t]) => t.length).map(([file, t]) => html`<details><summary>${code(file)} · ${t.length}</summary><div class="inside">${table(['Where', 'Text'], t.map((x) => [code(x.path), x.authored]))}</div></details>`)}`;
}

function questions() {
  const natural = Object.entries(W.film.voices).map(([id, v]) => `${B.stage.speakers[id]?.label ?? characterOf(id)?.name ?? id}: ${v.natural}`);
  const planned = B.cast.planned[0];
  return html`<ol>
    <li><b>The world's name.</b> ${B.cast.world.about} It has no name of its own yet; this design is filed as ${code('business-world')}.</li>
    <li><b>The characters' names and voices.</b> ${B.cast.characters.map((c) => c.name).join(', ')} are working names, except ${B.cast.characters.filter((c) => W.cast.characters.find((x) => x.id === c.id).name.quote).map((c) => c.name).join(', ') || 'none'}, which is the brief's own. Natural voices chosen so far: ${natural.join('; ')}.</li>
    <li><b>Maya's lesson.</b> ${planned ? html`${planned.title}: ${planned.needs}` : ''}</li>
    <li><b>The fork in the course.</b> The acknowledgment fork is drawn in this design's proposed ${E.scene.diagram} only. Should the course's R01 diagrams take it too, so the lesson's own figure shows what the episode shows?</li>
    <li><b>Natural voices.</b> FilmCraft speaks with built-in voices unless its natural ones are installed; installing them is a one-time download (${code('film.mjs --download-voices')}, about 335 MB). Download them, or keep the built-in voices?</li>
  </ol>`;
}

function costTable(cost) {
  const rows = Object.entries(cost.pages).map(([page, x]) => {
    const loads = Object.entries(x.loads).filter(([, v]) => !v.missing);
    const missing = Object.entries(x.loads).filter(([, v]) => v.missing).map(([k]) => k);
    return [html`<a href="screens/${page}">${page}</a>${missing.length ? html`<span class="src">not written yet: ${missing.join(', ')}</span>` : ''}`, bytes(x.page.raw), bytes(x.page.gzip), bytes(x.data.raw), bytes(x.data.gzip), String(loads.length), bytes(x.total.raw), bytes(x.total.gzip)];
  });
  return html`${table(['Page', 'Markup', 'gzip', 'World data', 'gzip', 'Loads', 'In all', 'gzip'], rows, { numeric: [1, 2, 3, 4, 5, 6, 7] })}<p class="muted">Bytes of each page, its world-data script, and everything it loads that exists now (the app's own stylesheets and scripts, this design's). Written to ${code('preview/cost.json')}.</p>`;
}

/**
 * The review page.
 * @param {{cost: any}} o
 */
export function reviewPage({ cost }) {
  const intro = quote('This is how we need to proceed');
  const world = quote('That connects the whole idea');
  const pages = B.timeline;
  const toc = [['what', 'What this is'], ['try', 'Try the pages'], ['elements', 'The six parts'], ['cast', 'The cast'], ['editions', 'The editions'], ['film', 'The film'], ['diagram', "R01's diagram"], ['contracts', 'Contracts'], ['facts', 'Screen facts'], ['copy', 'Copy to confirm'], ['questions', 'Questions'], ['cost', 'Cost'], ['check', 'Check it']];
  return String(html`<!DOCTYPE html>
<!-- ${raw(GENERATED)} -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Business world · design review</title>
<style>${raw(STYLE)}</style>
</head>
<body>
<div class="wrap">
<header class="hero">
  <p class="eyebrow">Design · draft · ${E.id} · not admitted</p>
  <h1>Business world: ${B.episode.title}</h1>
  <p class="lede">${B.episode.logline}</p>
  <nav class="toc" aria-label="Sections">${toc.map(([id, label]) => html`<a href="#${id}">${label}</a>`)}</nav>
</header>
<main>
<section id="what"><h2>What this is</h2>
  <blockquote>${intro}</blockquote><blockquote>${world}</blockquote>
  <p>The first episode is lesson ${B.episode.teaches.lesson} of ${B.episode.teaches.course}, ${code(B.episode.teaches.title)}. ${pages.beats.length} beats over ${pages.seconds} seconds play the lesson's own Spatial scene (${view.nodes.length} nodes, ${view.edges.length} edges), with ${B.episode.cast.length} characters in it, in six editions that share one stage.</p></section>
<section id="try"><h2>Try the pages</h2>${tryPages()}</section>
<section id="elements"><h2>${B.words.elements.heading}</h2>${elements()}</section>
<section id="cast"><h2>The cast</h2>${cast()}</section>
<section id="editions"><h2>The editions and what each is</h2>${editions()}</section>
<section id="film"><h2>The film</h2>${film()}</section>
<section id="diagram"><h2>What changes in R01's diagram</h2>${diagramChanges()}</section>
<section id="contracts"><h2>The contracts drafted</h2>${contracts()}</section>
<section id="facts"><h2>The screen facts</h2>${facts()}</section>
<section id="copy"><h2>All authored copy to confirm</h2>${authored()}</section>
<section id="questions"><h2>Questions only you can settle</h2>${questions()}</section>
<section id="cost"><h2>Cost</h2>${costTable(cost)}</section>
<section id="check"><h2>Check it</h2>
  <p>Nothing here needs a server. Render the pages, then check the data, from the repository root with Node alone:</p>
  <pre><code>node designs/business-world/scripts/render.mjs
node designs/business-world/scripts/check.mjs
node designs/business-world/scripts/check.mjs --only words-resolve,ids-resolve</code></pre>
  <p>The pages open directly from this checkout: ${code('designs/business-world/screens/episode.html')}. They draw the app's own shell with a fake identity and fixture data; none shows a run, a measurement or a deployment.</p></section>
</main>
<footer>${B.episode.label}</footer>
</div>
</body>
</html>
`);
}
