// @ts-check
/**
 * SQL Studio's agent pane, beside the editor: what the person asked (in words, or a statement the database refused), then each round of the
 * agent loop as it arrives. A round shows what the model thought, the tools it asked the harness for and what they answered, its draft against
 * what it changes, and the harness's checks with what each found. A round turned back says it went back. The loop's end is the one thing the
 * person does: use the statements that held, or read why the loop stopped. The loop is worked out by js/sqlagent.js and revealed by the clock.
 *
 *   import { agentPane } from './sqlagent.js';   agentPane(S, D, t)   // markup, for a SQL tab whose agent is open
 */
import { esc, icon, btn, field, word, pill, idOf } from '../ui.js';
import { revealOf, diffOf } from '../sqlagent.js';
import { PER_S } from '../time.js';
import GL from '../../data/glyphs.json' with { type: 'json' };

const TONES = /** @type {Record<string, string>} */ ({ working: 'blue', checking: 'blue', holds: 'green', back: 'red', held: 'green', failed: 'red', skipped: 'plain' });

/** @param {any} S @param {any} D @param {any} t */
export function agentPane(S, D, t) {
  const W = D.surface.sqlAgent, A = D.sqlagent, G = t.agent ?? {};
  const head = `<header class="sa-h">${icon(GL.ask)}<b>${esc(W.title)}</b>${pill(word(D, 'sqlAgent.model', { model: A.model.model, capability: A.model.capability }), 'magenta', word(D, 'sqlAgent.modelTitle', { provider: A.model.provider }))}<span class="grow"></span>
    ${G.kind ? btn('agent:new', { agentNew: true }, icon(GL.add), 'tb icon-only sm', { title: W.newConv }) : ''}${btn('agent:close', { agentPane: false }, icon(GL.close), 'tb icon-only sm', { title: W.close })}</header>`;
  const body = G.kind ? conversation(S, D, t, G) : ask(S, D, t);
  return `<aside class="sq-agent" aria-label="${esc(W.title)}">${head}<div class="sa-body">${body}</div><p class="sa-sim">${icon(GL.simulated)}<span>${esc(W.simulated)}</span></p></aside>`;
}

/** The request, before anything is asked: the person's words, and the conversations the design carries. @param {any} S @param {any} D @param {any} t */
function ask(S, D, t) {
  const W = D.surface.sqlAgent;
  return `<div class="sa-ask"><p>${esc(W.about)}</p>
    ${field(S, `agent:${t.id}`, { area: 5, hint: W.hint })}
    <div class="sa-acts">${btn('agent:ask', { agentAsk: true }, `${icon(GL.compose)}<span>${esc(W.compose)}</span>`, 'tb primary sm')}</div>
    ${carried(D)}
    <p class="muted sa-how">${icon(GL.repairHow)}<span>${esc(W.repairHow)}</span></p></div>`;
}

/** The compose conversations the design carries, each a request to pick. @param {any} D */
const carried = (D) => `<h5>${esc(D.surface.sqlAgent.carried)}</h5><div class="sa-chips">${D.sqlagent.conversations.filter((/** @type {any} */ c) => c.kind === 'compose').map((/** @type {any} */ c) => btn(`agent:pick:${c.id}`, { agentPick: c.id }, `${icon(GL.chat)}<span>${esc(c.request)}</span>`, 'sa-chip')).join('')}</div>`;

/** @param {any} S @param {any} D @param {any} t @param {any} G */
function conversation(S, D, t, G) {
  const W = D.surface.sqlAgent;
  const out = [];
  out.push(`<div class="sa-you">${icon(GL.kind)}<div>${G.kind === 'repair' ? `<b>${esc(W.repairAsk)}</b><pre class="mono m-err">${esc(G.error?.header ?? '')}\n${esc(G.error?.text ?? '')}</pre>` : `<p>${esc(G.request)}</p>`}</div></div>`);
  if (!G.loop) {
    out.push(`<p class="note tone-amber">${icon(GL.alert)}<span>${esc(G.kind === 'repair' ? W.unknownRepair : W.unknown)}</span></p>`);
    if (G.kind === 'compose') out.push(carried(D));
    return out.join('');
  }
  const s = (S.now - G.at) / PER_S;
  const rounds = revealOf(G.loop, s).filter((/** @type {any} */ r) => r.phase !== 'waiting');
  rounds.forEach((/** @type {any} */ r, /** @type {number} */ k) => out.push(roundOf(D, G, r, k ? rounds[k - 1] : null, k < G.loop.rounds.length - 1)));
  const last = rounds[rounds.length - 1];
  if (last && last.phase === 'checked' && last.i === G.loop.rounds.length - 1) {
    if (G.loop.held) {
      const answered = last.answers.map((/** @type {any} */ a, /** @type {number} */ i) => word(D, 'sqlAgent.answeredOne', { n: i + 1, rows: (a?.rows.length ?? 0).toLocaleString('en-US') })).join(' · ');
      out.push(`<div class="sa-end ok" data-t="agent:holds">${icon(GL.verified)}<div><b>${esc(word(D, G.loop.rounds.length === 1 ? 'sqlAgent.holds1' : 'sqlAgent.holdsN', { n: G.loop.rounds.length }))}</b><p>${esc(word(D, 'sqlAgent.answered', { answered }))}</p></div>
        ${G.used ? pill(W.used, 'green') : btn('agent:use', { agentUse: true }, `${icon(G.kind === 'repair' ? GL.check : GL.pencil)}<span>${esc(G.kind === 'repair' ? W.apply : W.use)}</span>`, 'tb primary sm', { title: G.kind === 'repair' ? W.applyTitle : W.useTitle })}</div>`);
    } else out.push(`<div class="sa-end bad" data-t="agent:declined">${icon(GL.declined)}<b>${esc(W.declined[G.loop.why])}</b></div>`);
  }
  return out.join('');
}

/** One round. @param {any} D @param {any} G @param {any} r @param {any} prev @param {boolean} more */
function roundOf(D, G, r, prev, more) {
  const W = D.surface.sqlAgent;
  const state = r.phase === 'working' ? 'working' : r.phase === 'checking' ? 'checking' : r.held ? 'holds' : 'back';
  const T = r.turn;
  const out = [`<article class="sa-round st-${state}" data-t="agent:round:${r.i + 1}">
    <header>${icon(GL.loop)}<b>${esc(word(D, 'sqlAgent.roundN', { n: r.i + 1 }))}</b>${idOf(D, T.run)}<span class="muted">${esc(word(D, 'sqlAgent.cost', { s: T.seconds.toFixed(1), in: T.tokens.in.toLocaleString('en-US'), out: T.tokens.out.toLocaleString('en-US') }))}</span><span class="grow"></span>${pill(W.states[state], TONES[state])}</header>`];
  if (r.i > 0) out.push(`<p class="sa-given">${icon(GL.given)}<span>${esc(W.given)}</span></p>`);
  out.push(`<p class="sa-thought">${icon(GL.thought)}<span>${esc(T.thought)}</span></p>`);
  if (r.toolsShown) out.push(`<ul class="sa-tools">${r.tools.slice(0, r.toolsShown).map((/** @type {any} */ x) => toolOf(D, x)).join('')}</ul>`);
  if (r.phase === 'working') { out.push('</article>'); return out.join(''); }
  // The draft, against what it changes: the refused statement for a repair, the round before for a composition.
  const text = T.reply.statements.map((/** @type {any} */ x) => x.sql).join('\n\n');
  const base = G.kind === 'repair' ? G.given : prev ? prev.turn.reply.statements.map((/** @type {any} */ x) => x.sql).join('\n\n') : text;
  out.push(`<div class="sa-draft"><h6>${icon(GL.draft)}${esc(W.draft)}</h6><pre class="sa-sql mono">${diffOf(base, text).map((l) => `<span class="dl ${l.mark}">${esc(l.text) || ' '}</span>`).join('')}</pre><p class="sa-note">${esc(T.reply.note)}</p></div>`);
  if (r.phase === 'checking') { out.push(`<p class="sa-checking muted">${icon(GL.checkingNow)}<span>${esc(W.checkingNow)}</span></p></article>`); return out.join(''); }
  out.push(`<ul class="sa-checks">${r.checks.map((/** @type {any} */ c) => `<li class="ck ck-${c.state}" data-t="agent:check:${r.i + 1}:${c.id}" title="${esc(W.checks[c.id].about)}">${icon(c.glyph)}<span>${esc(W.checks[c.id].word)}</span>${pill(W.checkStates[c.state], TONES[c.state])}${c.found.length ? `<ul class="found">${c.found.map((/** @type {any} */ f) => `<li>${foundOf(D, f)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>`);
  const found = r.checks.reduce((/** @type {number} */ k, /** @type {any} */ c) => k + c.found.length, 0);
  if (!r.held && more) out.push(`<p class="sa-back">${icon(GL.undo)}<span>${esc(word(D, found === 1 ? 'sqlAgent.sentBack1' : 'sqlAgent.sentBackN', { n: found }))}</span></p>`);
  out.push('</article>');
  return out.join('');
}

/** A finding, in the harness's words; the server's own message as the server gives it. @param {any} D @param {any} f */
function foundOf(D, f) {
  const v = Object.fromEntries(Object.entries(f.values).map(([k, x]) => [k, Array.isArray(x) ? x.map((y) => y || D.surface.sqlAgent.noName).join(', ') : x]));
  if (f.key === 'server') return `<span>${esc(word(D, 'sqlAgent.found.server', { n: v.n }))}</span><pre class="mono m-err">${esc(v.msg)}</pre>`;
  return `<span>${esc(word(D, `sqlAgent.found.${f.key}`, v))}</span>`;
}

/** A tool the model asked for, as the harness answered it. @param {any} D @param {any} x */
function toolOf(D, x) {
  const W = D.surface.sqlAgent.tools;
  if (x.kind === 'columns') {
    const about = `${x.columns.map((/** @type {any} */ c) => `${c.name} ${c.type}`).join('\n')}${x.keys.length ? `\n\n${x.keys.map((/** @type {any} */ k) => `${k.columns.join(', ')} → ${k.references} (${k.refColumns.join(', ')})`).join('\n')}` : ''}`;
    return `<li class="tool" title="${esc(about)}">${icon(GL.catalog)}<span>${esc(word(D, 'sqlAgent.tools.columns', { table: x.of }))}</span><em>${esc(word(D, 'sqlAgent.tools.columnsN', { n: x.columns.length, k: x.keys.length }))}</em></li>`;
  }
  const res = x.error || x.refused ? `<pre class="mono m-err">${esc(x.error ?? x.refused)}</pre>` : `<table class="grid mini"><thead><tr>${x.columns.map((/** @type {string} */ c) => `<th>${esc(c || D.surface.sqlAgent.noName)}</th>`).join('')}</tr></thead><tbody>${x.rows.slice(0, 5).map((/** @type {any[]} */ row) => `<tr>${row.map((v) => `<td><code>${esc(v)}</code></td>`).join('')}</tr>`).join('')}</tbody></table><em>${esc(word(D, x.count === 1 ? 'sqlAgent.tools.rows1' : 'sqlAgent.tools.rows', { n: x.count }))}</em>`;
  return `<li class="tool probe">${icon(GL.probe)}<span>${esc(W.probe)}</span><code class="wrap">${esc(x.sql)}</code>${res}</li>`;
}
