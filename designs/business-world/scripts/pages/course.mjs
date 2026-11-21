// The course page: the real course page of the Learning Studio (src/views/workbench/learning.js coursePage, called in-process with the data
// the server hands it), with this episode's entry added inside its brief. Node only.
//
//   import { coursePageHtml } from './course.mjs';
//   const out = coursePageHtml();        // the finished markup, but for the scripts and styles shared.mjs finish() adds
//
// The page is the app's own: its modules, its briefs, its figures of the real R01 diagram. What is added is one block inside
// article#brief-<brief> (the episode's title and logline, a link to the home page and one to each edition), found by the brief's own id.
import { B, E, WORDS, context, course, html } from './shared.mjs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../world.mjs';

const { coursePage } = await import(pathToFileURL(join(ROOT, 'src/views/workbench/learning.js')).href);

/** The entry the course page gets inside the brief: what the episode is, where it starts and the six editions. */
function entry() {
  const home = B.editions.home;
  return html`<div class="bw-course-episode" data-bw-course-episode><p class="bw-course-k">${WORDS.course.episode}</p><h4 class="bw-course-title">${B.episode.title}</h4><p class="bw-course-logline">${B.episode.logline}</p>
    <p class="bw-course-links"><a class="wb-btn wb-btn-primary" href="${home.page}" data-bw-open>${WORDS.course.open}</a>${B.editions.editions.map((e) => html`<a class="bw-edition" href="${e.page}" data-bw-edition="${e.id}" data-bw-truth="${e.truth}">${e.name}</a>`)}</p></div>`;
}

/** The real course page of the episode's course, with the episode's entry inside article#brief-<brief>. */
export function coursePageHtml() {
  const ctx = context('course', course.title, course.lede);
  ctx.data.course = course.id;
  ctx.data.figures = course.modules.filter((m) => m.diagram).map((m) => ({ module: m.id, diagram: m.diagram }));
  const out = String(coursePage(ctx));
  const at = out.indexOf(`id="brief-${E.teaches.brief}"`);
  if (at < 0) throw new Error(`the course page has no brief ${E.teaches.brief}`);
  const end = out.indexOf('</article>', at);
  if (end < 0) throw new Error(`the brief ${E.teaches.brief} is not an article`);
  return `${out.slice(0, end)}${entry()}${out.slice(end)}`;
}
