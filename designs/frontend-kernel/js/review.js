// @ts-check
/**
 * The review page: what the frontend kernel holds to, the project IDE's scenes, its loop and host providers, how a file's mechanics are detected by rule, the console's files placed in use cases in the order
 * they move (the first two open their scenes), the files sfx-platform has converted as each loads (a scene opens two), parity as the browser kept it for each converted file, and what the backend must add.
 * Drawn from bundle.json; every word is data/surface.json's or the data's own.
 */
import { icon } from '../../circuit-maintenance/js/lens.js';
import { fill } from '../../circuit-maintenance/js/model.js';
import { esc, detectHtml } from './view.js';
import { commandRuns } from './catalogue.js';

const root = document.documentElement;
root.dataset.theme = new URLSearchParams(location.search).get('theme') ?? localStorage.getItem('fk-theme') ?? 'dark';
/** @type {any} */
const D = await fetch('bundle.json').then((r) => r.json());
/** @type {HTMLElement} */ (document.getElementById('sprite')).innerHTML = await fetch('/designs/circuit-maintenance/icons.svg').then((r) => r.text());
const R = D.surface.review, K = D.kernel, I = D.inventory;
const mb = (/** @type {number} */ n) => `${(n / D.look.files.kb / D.look.files.kb).toFixed(2)} MB`;
/** A tile with its popup, as the shell draws one. @param {string} tone @param {string} g @param {string} l @param {string} v @param {string} s @param {string} pop */
const tile = (tone, g, l, v, s, pop) => `<li class="tile tone-${tone}" tabindex="0">${icon(g)}<span class="tile-l">${esc(l)}</span><span class="tile-v">${esc(v)}</span><span class="tile-s">${esc(s)}</span><span class="pop" role="tooltip"><b>${esc(v)}</b><span>${esc(pop)}</span></span></li>`;

const loop = K.loop.map((/** @type {any} */ x, /** @type {number} */ i) => tile('blue', x.glyph, String(i + 1), x.word, '', x.says)).join('');
const hosts = K.hosts.map((/** @type {any} */ h) => tile('green', h.glyph, h.id, h.word, h.effect, `${h.says}${h.api ? `\n${D.surface.kernel.api}: ${h.api}` : ''}`)).join('');
const folders = I.folders.map((/** @type {any} */ f) => tile('plain', f.glyph, f.word, String(f.total.files), fill(D.surface.files.folder, { files: f.total.files, bytes: mb(f.total.bytes) }), f.path || I.root)).join('');
const uses = D.uses.map((/** @type {any} */ u, /** @type {number} */ i) => `<tr><td>${icon(u.glyph)} <b>${i + 1}. ${esc(u.title)}</b></td><td>${esc(u.teaches)}</td><td>${esc(u.hosts.join(', ') || '—')}</td><td class="num">${u.files.length}</td>`
  + `<td>${u.scene ? `<a href="prototype.html?scene=${esc(u.scene)}">${icon('play')} ${esc(R.play)}</a>` : `<span class="fk-quiet">${esc(R.next)}</span>`}</td></tr>`).join('');
const parity = Object.values(D.modules).map((/** @type {any} */ m) => `<h3>${icon('file')} ${esc(m.file)} <small class="fk-quiet">${esc(m.parity?.ran?.slice(0, 16).replace('T', ' ') ?? '')}${m.stale ? ' · stale' : ''}</small></h3><table class="lk-table"><tbody>${(m.parity?.revisions ?? []).map((/** @type {any} */ r) => `<tr><td>${icon(r.holds ? 'check-circle' : 'difference')} ${esc(fill(D.surface.parity.revision, { n: r.n }))}</td><td>${esc(fill(D.surface.parity.after, { beat: r.beat }))}</td>${r.examples.map((/** @type {any} */ e) => `<td>${esc(e.label)}: ${esc(fill(D.surface.parity.steps, { same: e.steps.filter((/** @type {any} */ s) => s.same).length, steps: e.steps.length }))}</td>`).join('')}</tr>`).join('')}</tbody></table>`).join('');
// The converted files sfx-platform holds, each as it loads: its kind, its sources, its revision, every check, and its fixtures (run here or by reference).
const loadScene = Object.values(D.scenes).find((/** @type {any} */ x) => x.loads);
const loaded = Object.values(D.sejFiles).map((/** @type {any} */ d) => { const K = D.surface.sejFile.kinds[d.kind], L = D.surface.sejFile.load; return `<tr><td>${icon('braces')} <b>${esc(d.path)}</b></td><td>${icon(K.glyph)} ${esc(K.label)}</td><td class="num">${d.order.length}</td><td class="num">${d.revision.n}</td>`
  + `<td><span class="fk-marks">${d.loads.map((/** @type {any} */ c) => `<span class="fk-st tone-${c.holds ? 'ok' : 'amber'}" title="${esc(L.checks[c.id].label)}${c.holds ? '' : ` · ${fill(L.findingsN, { n: d.findings.length, sources: new Set(d.findings.map((/** @type {any} */ x) => x.source)).size })}`}">${icon(c.holds ? L.checks[c.id].glyph : 'finding')}</span>`).join('')}</span></td><td class="num">${d.counts.fixtures}</td></tr>`; }).join('');
// How the catalogue meets read-by-rule: its scenes, those that follow once the owner confirms them, the commands and the parser's declarations.
const C = D.catalogue, runs = commandRuns(D);
const reviewScenes = Object.values(D.scenes).filter((/** @type {any} */ x) => x.reviews).map((/** @type {any} */ x) => `<tr><td>${icon('route')} <b>${esc(x.title)}</b></td><td>${esc(x.about)}</td><td><a href="prototype.html?scene=${esc(x.id)}">${icon('play')} ${esc(R.play)}</a></td></tr>`).join('')
  + R.catalogueNext.map((/** @type {any} */ x) => `<tr><td>${icon('route')} <b>${esc(x.title)}</b></td><td>${esc(x.says)}</td><td><span class="fk-quiet">${esc(R.next)}</span></td></tr>`).join('');
// Inspecting a conversion: its scenes, each on the converted file it inspects, and those that follow once the owner confirms them.
const inspectScenes = Object.values(D.scenes).filter((/** @type {any} */ x) => x.inspects).map((/** @type {any} */ x) => `<tr><td>${icon('inspect')} <b>${esc(x.title)}</b> <small class="fk-quiet">${esc(D.inspections[x.inspects].listing)}</small></td><td>${esc(x.about)}</td><td><a href="prototype.html?scene=${esc(x.id)}">${icon('play')} ${esc(R.play)}</a></td></tr>`).join('')
  + R.inspectNext.map((/** @type {any} */ x) => `<tr><td>${icon('inspect')} <b>${esc(x.title)}</b></td><td>${esc(x.says)}</td><td><span class="fk-quiet">${esc(R.next)}</span></td></tr>`).join('');
// The project IDE: each scene on its project, and the fixtures that hold it.
const ideScenes = Object.values(D.scenes).filter((/** @type {any} */ x) => x.project).sort((/** @type {any} */ a, /** @type {any} */ b) => D.projects[a.project].revision - D.projects[b.project].revision).map((/** @type {any} */ x) => { const p = D.projects[x.project]; return `<tr><td>${icon(p.glyph)} <b>${esc(x.title)}</b> <small class="fk-quiet">${esc(p.name)}</small></td><td>${esc(x.about)}</td><td><span class="fk-marks">${p.fixtures.map((/** @type {any} */ f) => `<span class="fk-st tone-ok" title="${esc(f.expect.outcome)}">${icon('fixture')}${esc(f.label)}</span>`).join('')}</span></td><td><a href="prototype.html?scene=${esc(x.id)}">${icon('play')} ${esc(R.play)}</a></td></tr>`; }).join('');
const commands = C.order.map((/** @type {string} */ id) => { const src = C.commands[id], mine = runs.filter((/** @type {any} */ r) => r.source === id); return `<tr><td>${icon('braces')} <b>${esc(id)}</b> <small class="fk-quiet">r${esc(src.revision)}</small></td><td>${esc(src.steps.map((/** @type {any} */ s) => s.name).join(' · '))}</td><td>${esc(src.outcomes.map((/** @type {any} */ o) => o.id).join(' · '))}</td><td>${icon(mine.every((/** @type {any} */ r) => r.run.holds) ? 'check-circle' : 'difference')} ${mine.filter((/** @type {any} */ r) => r.run.holds).length} / ${mine.length}</td></tr>`; }).join('');
const decls = C.declarations.map((/** @type {any} */ d) => `<tr><td>${icon(d.glyph)} <b>${esc(d.word)}</b></td><td>${esc(d.definition.kind)}</td><td><code>${esc(d.digest.slice(0, 19))}…</code></td><td>${esc(d.says)}</td></tr>`).join('');
const needs = D.needs.map((/** @type {any} */ n) => `<div class="rv-need"><b>${icon('proposal')} ${esc(n.title)}</b> <small class="fk-quiet">${esc(n.where)}${n.ref ? ` · ${esc(n.ref)}` : ''}</small><p>${esc(n.what)}</p></div>`).join('');

/** @type {HTMLElement} */ (document.getElementById('review')).innerHTML = `<h1>${icon(K.kernel.glyph)} ${esc(R.title)}</h1><p class="lede">${esc(R.lede)}</p>`
  + `<div class="rv-rules">${R.rules.map((/** @type {any} */ r) => `<div class="rv-rule">${icon(r.glyph)}<b>${esc(r.title)}</b><p>${esc(r.text)}</p></div>`).join('')}</div>`
  + `<h2>${icon('cube')} ${esc(R.ideHead)}</h2><p class="sub">${esc(R.ideAbout)}</p><table class="lk-table rv-uses"><thead><tr>${R.ideCols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${ideScenes}</tbody></table>`
  + `<h2>${icon('inspect')} ${esc(R.inspectHead)}</h2><p class="sub">${esc(R.inspectAbout)}</p><table class="lk-table rv-uses"><thead><tr>${R.catalogueCols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${inspectScenes}</tbody></table>`
  + `<h2>${icon('loop')} ${esc(R.loopHead)}</h2><p class="sub">${esc(R.loopAbout)}</p><ol class="tiles fk-loop">${loop}</ol>`
  + `<h2>${icon('plug')} ${esc(R.hostsHead)}</h2><p class="sub">${esc(D.surface.kernel.hostsAbout)}</p><ol class="tiles fk-hosts">${hosts}</ol>`
  + `<div class="rv-detect">${detectHtml(D)}</div>`
  + `<h2>${icon('folders')} ${esc(R.inventoryHead)}</h2><p class="sub">${esc(fill(R.inventoryAbout, { files: I.total.files, bytes: mb(I.total.bytes) }))}</p><ol class="tiles fk-folders">${folders}</ol>`
  + `<h2>${icon('route')} ${esc(R.usesHead)}</h2><table class="lk-table rv-uses"><thead><tr>${R.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${uses}</tbody></table>`
  + `<h2>${icon('braces')} ${esc(R.loadedHead)}</h2><p class="sub">${esc(fill(R.loadedAbout, { commit: D.sejTaken.commit.slice(0, 7) }))}${loadScene ? ` <a class="rv-play" href="prototype.html?scene=${esc(loadScene.id)}">${icon('play')} ${esc(R.loadedPlay)}</a>` : ''}</p><table class="lk-table rv-loaded"><thead><tr>${R.loadedCols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${loaded}</tbody></table>`
  + `<h2>${icon('catalog')} ${esc(R.catalogueHead)}</h2><p class="sub">${esc(R.catalogueAbout)}</p><table class="lk-table rv-uses"><thead><tr>${R.catalogueCols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${reviewScenes}</tbody></table>`
  + `<h3>${icon('braces')} ${esc(R.commandsHead)}</h3><table class="lk-table"><thead><tr>${R.commandsCols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${commands}</tbody></table>`
  + `<h3>${icon('plug')} ${esc(R.declarationsHead)}</h3><table class="lk-table"><thead><tr>${R.declarationsCols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${decls}</tbody></table>`
  + `<h2>${icon('comparison')} ${esc(R.parityHead)}</h2><p class="sub">${esc(R.parityAbout)}</p>${parity}`
  + `<h2>${icon('proposal')} ${esc(R.needsHead)}</h2><div class="rv-needs">${needs}</div>`;
