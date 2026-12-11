// The Capability Composer design's core (designs/capability-composer; docs/capability-composer-plan.md 6.1).
// One page, 32 screens. core.js holds what every screen shares: the router, the live workbench chrome, the one canvas
// renderer, the outline, the resolver that draws a record through its view, the frame's three facts and the live
// workbench components. Screens register with CC.screen(key, {render}); sample records live in js/data.js (CC_DATA).
//
// THE API (window.CC). Every function returns an HTML or SVG string unless it says otherwise. No inline style anywhere:
// SVG positions are geometry attributes; everything else is a class (the live CSP forbids style attributes).
//
//  Screens and routing
//    CC.screen(key, def)          register a screen. def: {render(ctx) -> html, after?(root, ctx), variants?: [[flag, title]]}
//                                 ctx: {key, variant, flags:Set, still, embed, meta} (variant = first hash flag that isn't
//                                 still/embed: "#catalog+none" -> "none")
//    CC.SCREENS                   the 32 screens of 6.3: {n, key, title, group, step, real, shows, file}
//    CC.href(key, ...flags)       "#key" keeping +still/+embed, for story links between screens
//    CC.every(ms, fn)             a timer for motion; cleared on the next route; never runs under +still or reduced motion
//    CC.motion()                  false under +still or prefers-reduced-motion
//
//  The page (6.7)
//    CC.page(o)                   a composition's page. o: {composition (required, from CC_DATA.composition), mode:'compose'|
//                                 'simulate'|'review', canvas: CC.canvas options | html, catalog: false|true|catalogPanel opts|html,
//                                 inspector: false|html|{title, kicker, icon, body, foot}, ov3: false|html|ov3Panel opts,
//                                 sheet: which panel is the phone's sheet, banner: html (CC.simBanner), toolbar: opts|false,
//                                 outline: CC.outline opts | 'open' (shown on desktop too) | false, status: opts, stage: html
//                                 (extra stage content), statusHtml (replaces the strip), toast: {text, tone, undo}, overlay,
//                                 viewer, network, title, crumbs: [[href, icon, label]], top (replaces the top bar's left),
//                                 readonly (an assembly: no catalog, no edits), assembly (CC_DATA.assemblies.A1: its facts in
//                                 the strip's place, and no modes), modes: {href: {compose, simulate, review}} (overrides),
//                                 doc: html (a document in the canvas's place, at every width: no toolbar, no outline; records
//                                 in it compacted), docLabel, sheet: false (no phone sheet)}
//                                 mode 'simulate' is read-only too: no edits on the canvas, its toolbar or its outline.
//                                 On phones the canvas gives way to the outline (which shows what a simulation lights) and the
//                                 open panel is a bottom sheet; the outline is read-only while a simulation is shown.
//    CC.shell(o)                  any other workbench page: {where, top, body, dock, panel, sideClosed, toast, overlay, viewer, network}
//    CC.statusStrip(comp, o)      the frame's facts about a composition: draft or derived, candidate, layout, last check, and
//                                 o.moved (cards moved since the check, layout only); o.checkState; o.checkNow: false
//    CC.assemblyStrip(asm)        an admitted assembly's facts in the strip's place (CC.page uses it when o.assembly is given)
//    CC.modes(active, o)          Compose / Simulate / Review, as links (the network's tab bar). o: {composition (Compose links to
//                                 CC.composeHref(it): a compose-group screen at its revision), href: {compose, simulate, review}}
//    CC.toolbar(o)                zoom, fit, arrange, viewpoint, altitude, undo, redo, outline. o: {zoom, viewpoint, altitude,
//                                 undo, redo, outline, readonly, ask}
//    CC.catalogPanel(o)           o: {read: CC_DATA.catalog.mon (default), query, section, onCanvas: {capabilityId: cardId},
//                                 highlight: capabilityId, add: href (each row's Add), idle: true (no query yet), closeHref}
//    CC.inspector(o)              the inspector's frame: {title, kicker (html), icon, body, foot, closeHref, close: false,
//                                 scroll: a selector its body scrolls to}
//    CC.ov3Panel(o)               the composition's conversation: {turns: html, ask: {value, disabled, note, tooLarge: {over,
//                                 chars, max}}, busy, closeHref, scroll: 'top' | a selector its thread scrolls to (default: the
//                                 latest turn in view)}
//
//  The canvas (6.1, 7.7): THE one renderer. Pure SVG, no foreignObject: a card's rows have fixed heights, so the server
//  knows where every mark sits and a connector attaches to it; a long word is cut at a character budget with its whole text
//  in a <title> (and in full in the inspector and the outline). A card is a group at its position (transform), a connector
//  a cubic between two marks whose midpoint carries the binding's fact. Layers: grid, ghosts of moves, connectors, cards,
//  overlays. Words: the declarations' (name, id, contracts, variants) and the copy's; never a screen's.
//    CC.canvas(subject, o)        subject: a composition (or {candidate, layout} or an assembly via CC.assemblySubject). o:
//      check, checkState          a check record to judge by (default subject.check); 'not-published' | 'unavailable'
//      catalog                    the catalog read declarations are compared with (default: the story's read at the
//                                 composition's updatedAt, CC.catalogAt: Monday's, Tuesday's or Thursday's)
//      declarations               {cardId: 'current'|'newer'|'gone'|'unreadable'} overrides
//      selected, focused          a card or binding id
//      expanded                   card ids (default layout.expanded)
//      resolving                  card ids drawn as being read: a skeleton, nothing of the declaration (no marks, contracts,
//                                 variants) until the read answers
//      dragged                    {card, x, y} grid units: the card lifted there, its old place ghosted
//      drawing                    {from: {card, role, contractId}, to: {x, y} px, hint: false}: the connector being drawn;
//                                 every input of every other card a target, none pre-judged; the hint sits above-left of the
//                                 pointer (hint: false over a mark)
//      proposal                   {record, parts: ['layout','meaning'], applied: {layout, meaning}}: ghosted changes; a binding
//                                 to or from a proposed capability that isn't declared is drawn unresolved, to that card's edge
//      walkthrough                {projection, step, playing}
//      fixture                    {run, at: n|'end'}: followed card by card; verdicts through the result's view
//      replay                     {run, step: n|'end'}
//      lit, dim, badges           generic highlights: ids; {cardId: {text, icon, tone}}
//      viewpoint                  'capabilities' (default) | 'contracts' | 'providers' | 'workflow' | 'orchestration'
//      labels                     binding labels on connectors (default true; false draws a mark only)
//      facts                      false: bindings drawn without the frame's fact (an admitted assembly: not claims)
//      tight                      the viewBox hugs the cards (thumbnails); default: from the origin, at least 44 x 24 cells
//      readonly, href             readonly: no selection links; href: {card(id), binding(id)} -> "#..." (defaults: the inspectors)
//      zoom                       'fit' (default: never larger than 1x) or a number
//      overlays                   names registered with CC.overlay, drawn last
//    CC.overlay(name, fn)         fn(geo, o) -> SVG; geo: {cards: {id: {x,y,w,h,ins,outs,head}}, wires: {id: {mx,my,d}}, grid,
//                                 bounds}; head: {name, id, revision: {base, mid}, rule}: the card's head lines, card-relative
//    CC.geometry(subject, o)      the same geometry, for a screen that needs a card's box
//    CC.arrange(candidate)        positions by rank (layout only; for an assembly, which has no layout)
//    CC.registry                  Map of the canvases drawn on this route: id -> {subject, o} (the prototype's drag uses it)
//
//  Records, facts and absences
//    CC.view(record, o)           a record through its view (CC_DATA.views by contractId), View and Data tabs. o: {id, tab:'data',
//                                 above: html, edit: false, view (another declaration)}
//    CC.codeLabel(contractId, map, code)  {label, tone} from that record's view (never from core or a screen)
//    CC.finding(check, bindingId, o)      the frame's fact strip, the finding through its view and the remedies with Apply;
//                                 o: {composition, candidateDigest, tab, remedies: false, applyHref}. Not current: .wb-fd.is-stale,
//                                 its record muted under the frame's Stale
//    CC.outline(comp, o)          the canvas as a list with its forms: {check, checkState, catalog, declarations, readonly, facts,
//                                 selected (a card or a binding), lit, badges, href, resolving, proposal, viewpoint, id}
//    CC.inference(o)              OV3's frame: {kind: 'explanation'|'proposal', turn, body, title}
//    CC.factBinding(st, o)        a binding's fact: 'unchecked'|'holds'|'fails'|'stale'|'unavailable'|'not-published' or {state, holds}
//    CC.factDecl(state)           a declaration's fact: 'current'|'newer'|'gone'|'unreadable'
//    CC.factSim(kind)             a simulation's kind: 'projected'|'fixtures'|'replayed'
//    CC.bindingStates(comp, o)    {bindingId: {state, holds, was, finding}} as the frame derives them
//    CC.declStates(comp, o)       {cardId: state}
//    CC.absence(o)                an absence the page states: {icon, title, text, tone: 'quiet'|'warn'|'danger', action}
//    CC.simBanner(kind, o)        'projected'|'fixtures'|'replayed', each with its own control: o: {step, of, playing, run,
//                                 runTitle, basis (appended to the evidence basis), note (replaces the sentence), control (html),
//                                 hrefs: {restart, back, play, pause, forward, approve, choose} (links, so it works without a
//                                 script), disabled: true (drawn, aria-disabled, no links: when it isn't published or declared)}
//    CC.fixtureVerdicts(run, at)  {cardId: {state: done|running|waiting, label, tone}}, labels through the result's view
//    CC.simOutline(comp, o)       {lit, badges, sim}: what a simulation lights, for the outline
//
//  The live workbench's components (src/views/workbench/*.js markup)
//    CC.approval(o)               {kind:'objective'|'action', objective, action: {name, capabilityId, payload}, about, refused,
//                                 blocked, waiting}
//    CC.runCard(o)                {phase, title, runId, elapsed, steps, kept, observation, badges, foot, icon}
//    CC.turnUser(text, at, o), CC.turnNet(at, inner, o), CC.turn(inner, phase)
//    CC.resultTile(o), CC.note(tone, icon, html), CC.toast(o), CC.menu(o), CC.mi(icon, label, o), CC.sheet(title, body)
//    CC.dataPanel(record)         a record's exact JSON, pretty-printed
//
//  Story helpers
//    CC.composeObjective(comp, instruction, subject)  {text, chars, max, over}: the objective OV3 would get, the candidate
//                                 whole; subject {binding: 'b5'} | {card: 'c2'} | text names what the ask is about
//    CC.composeHref(comp)         the Compose mode's link for a composition (a compose-group screen at its revision)
//    CC.diff(a, b)                {cards: {added, removed, repinned}, bindings: {added, removed}}: by identity, no verdict
//    CC.replayMatch(run, comp)    {matched: [{step, card}], unmatched: [step]}
//    CC.cap(id, digest)           a declared capability (CC_DATA.declarations), CC.name(id) its declared name or its id
//    CC.catalogAt(iso)            the story's catalog read at a moment; CC.portsOf(card) {ins, outs, others} by policy roles
//    CC.markdown(text)            the small Markdown subset records use (escaped first)
//    CC.assemblySubject(asm)      an assembly as a canvas subject (circuits as cards, arranged)
//
//  Helpers: CC.esc, CC.ic(name, cls), CC.addIcons({name: svgBody}), CC.short(digest, n), CC.time(iso), CC.utc(iso),
//    CC.dur(seconds), CC.fill(str, vars), CC.copy (CC_DATA.copy), CC.uid(prefix), CC.json(value)
(() => {
  'use strict';
  const DATA = window.CC_DATA;
  const ART = window.CC_ART;
  const C = DATA.copy;
  const CC = {};
  const SPLITTER = import(new URL('../../circuit-maintenance/js/splitter.js', document.currentScript.src).href);
  window.CC = CC;

  /* ================================================================ helpers */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fill = (str, vars = {}) => String(str).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  const KNOWN = new Set();
  const ic = (n, cls) => {
    if (!KNOWN.has(n)) console.error(`CC.ic: no icon named "${n}" in the sprite (add it with CC.addIcons)`);
    return `<svg class="wb-i${cls ? ` ${cls}` : ''}" aria-hidden="true" focusable="false"><use href="#i-${n}"></use></svg>`;
  };
  const short = (d, n = 12) => {
    const s = String(d ?? '');
    if (s.startsWith('sha256:')) return `${s.slice(0, 7 + n)}…`;
    return s.length > n + 2 ? `${s.slice(0, n)}…` : s;
  };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const p2 = (n) => String(n).padStart(2, '0');
  /** "Nov 9, 09:14 UTC", as the live workbench writes UTC (src/views/workbench/format.js). */
  const utc = (iso) => { const d = new Date(iso); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())} UTC`; };
  const time = (iso) => `<time datetime="${esc(iso)}" data-wb-time>${esc(utc(iso))}</time>`;
  const day = (iso) => { const d = new Date(iso); return `${DAYS[d.getUTCDay()]}, ${MON[d.getUTCMonth()]} ${d.getUTCDate()}`; };
  const dur = (seconds) => {
    const s = Math.max(0, Math.round(seconds)); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const r = s % 60;
    if (h) return `${h}h ${p2(m)}m`; if (m) return `${m}m ${p2(r)}s`; return `${r}s`;
  };
  const between = (a, b) => (a && b ? (Date.parse(b) - Date.parse(a)) / 1000 : null);
  const keys = (...ks) => `<span class="wb-keys">${ks.map((k) => `<kbd>${esc(k)}</kbd>`).join('')}</span>`;
  let UID = 0;
  const uid = (p = 'cc') => `${p}${++UID}`;
  const json = (v) => esc(JSON.stringify(v, null, 2));
  const copyBtn = (value, what) => `<button class="wb-copy" type="button" data-copy="${esc(value)}" aria-label="Copy ${esc(what)}" title="Copy ${esc(what)}">${ic('copy', 'wb-i-xs wb-copy-i')}${ic('check', 'wb-i-xs wb-copied-i')}</button>`;
  const cut = (s, n) => { const a = Array.from(String(s ?? '')); return a.length > n ? `${a.slice(0, Math.max(1, n - 1)).join('')}…` : a.join(''); };
  const plural = (n, one, many) => (n === 1 ? one : fill(many, { count: n }));
  const ME = DATA.me;
  const whoRead = (principal, name) => (principal === ME.principalId ? C.status.yourRead : fill(C.status.readBy, { name: name || short(principal, 8) }));
  Object.assign(CC, { esc, fill, ic, short, utc, time, day, dur, keys, uid, json, copy: C, copyBtn, cut });

  /* =================================================================== icons */
  const EXTRA = {};
  ART.liveIcons.concat(ART.reusedIcons, ART.newIcons).forEach((n) => KNOWN.add(n));
  /** Add icons ({name: '<path .../>'}, 24px grid, currentColor); folded into art.js when the design closes. */
  CC.addIcons = (map) => {
    Object.assign(EXTRA, map);
    Object.keys(map).forEach((n) => KNOWN.add(n));
    const sprite = document.querySelector('svg.wb-sprite');
    if (sprite) sprite.insertAdjacentHTML('beforeend', Object.entries(map).map(([n, b]) => `<symbol id="i-${n}" viewBox="0 0 24 24">${b}</symbol>`).join(''));
  };

  /* ================================================================= screens */
  const S = (n, key, title, group, step, real, shows, file) => ({ n, key, title, group, step, real, shows, file });
  CC.GROUPS = ['Find and start', 'Compose', 'Simulate', 'Collaborate', 'Preserve and promote', 'States'];
  CC.SCREENS = [
    S(1, 'compositions', 'Compositions', 'Find and start', 'Preserve', 'Today; U30 for assemblies', 'The person’s compositions, each with its title, when it was last edited, its size and its last check as read. The admitted assemblies as the estate declares them. New composition. Both empty states', 'start'),
    S(2, 'empty', 'A new composition', 'Find and start', 'Discover', 'Today', 'An empty canvas with the catalog open, and the two ways to begin: place a capability, or ask OV3', 'start'),
    S(3, 'catalog', 'The catalog panel', 'Find and start', 'Discover', 'Today; U29 for names on every row', 'Search across the estate; sections as the estate answers them; each row with its declared name, id, namespace, revision, scenario count and whether its circuit is available; Add to the canvas. None found, unavailable, and a SideFX sign-in needed', 'start'),
    S(4, 'place', 'A capability placed', 'Compose', 'Compose', 'Today', 'The card resolving, then resolved. Its anatomy: declared name and id, the exact revision, inputs on one side and products on the other, the contract each carries, outcome variants, scenario count', 'compose'),
    S(5, 'inspect-capability', 'The inspector, on a card', 'Compose', 'Compose', 'Today', 'Intent, promise and user story as declared; contracts by role; scenarios; outcome variants with their declared meanings; whose read, when and the digest; Take the newer revision; Remove', 'compose'),
    S(6, 'connect', 'Drawing a connector', 'Compose', 'Compose', 'Today', 'From a product to an input. While dragging, every input is a target and none is pre-judged. Dropped: a candidate binding, unchecked. The same act from a menu, with no pointer', 'compose'),
    S(7, 'binding-holds', 'A binding that holds', 'Compose', 'Validate', 'U31', 'The fact the frame draws; the finding through its view; whose read, when and the digest', 'compose'),
    S(8, 'binding-fails', 'A binding that does not hold', 'Compose', 'Validate', 'U31', 'The estate’s reason, about a contract or about authority. The remedies it names: an existing capability, a missing contract relationship. Each is a suggestion to apply. Nothing is converted', 'compose'),
    S(9, 'inspect-binding', 'The inspector, on a binding', 'Compose', 'Validate', 'Today; U31', 'Both ends, each with its declared contract, side by side and unjudged. The finding and its Data tab. Ask OV3 why. Remove', 'compose'),
    S(10, 'findings', 'The candidate’s findings', 'Compose', 'Validate', 'U31', 'Everything the last check said: per binding, and about the whole. Admissible or not, as answered. When, and whose read. Stale. Check now', 'compose-more'),
    S(11, 'expand', 'A card expanded', 'Compose', 'Compose', 'Today', 'Its canonical circuit in place: Input → Event → Outcome. Deeper items as the circuit’s navigation answers them, by their own kinds', 'compose-more'),
    S(12, 'altitudes', 'The altitude control', 'Compose', 'Compose', 'Today; U30', 'Domain (not published), assembly (here), capability circuit, detailed circuits. Where you are, and the way back', 'compose-more'),
    S(13, 'viewpoints', 'One candidate, several viewpoints', 'Compose', 'Compose', 'Today; U37', 'Capabilities and Contracts drawn; Providers, Workflow and Orchestration as not published. The candidate’s digest is the same in each', 'compose-more'),
    S(14, 'drift', 'The estate moved', 'Compose', 'Preserve', 'Today', 'A card with a newer revision; one no longer declared; one whose declaration could not be read. The findings they make stale', 'compose-more'),
    S(15, 'outline', 'The outline form', 'Compose', 'Compose', 'Today', 'The same composition as a list: each card, its ports, its bindings, with the forms that place, bind and remove. For phones, for no script, for a screen reader', 'compose-more'),
    S(16, 'simulate', 'Three simulations', 'Simulate', 'Simulate', 'Today', 'The three side by side: what each is, its evidence basis, what it invokes, whether it needs an approval, what it waits on', 'simulate'),
    S(17, 'walkthrough', 'A walkthrough, at a step', 'Simulate', 'Simulate', 'U32', 'The step’s cards lit; what runs side by side; where it converges. “Projected from declarations. Nothing ran.” Step, play, pause, restart; the list of steps', 'simulate'),
    S(18, 'fixture-approve', 'Approve a fixture test', 'Simulate', 'Simulate', 'U33, A1', 'The approval card: exactly what will run, on which fixtures, at which candidate digest, as whom. The refused state', 'simulate'),
    S(19, 'fixture-run', 'A fixture test, followed and finished', 'Simulate', 'Simulate', 'U33, A1', 'The run followed over the canvas, card by card as its events name them. One card failed. The run card, and the result through its view', 'simulate'),
    S(20, 'replay', 'Evidence replay', 'Simulate', 'Simulate', 'Today; U36 for the graph', 'Choose one of your finished runs. Its kept steps over the cards whose capability each names. Steps with no card, listed. “No graph was kept for this run”', 'simulate'),
    S(21, 'ask', 'Asking OV3', 'Collaborate', 'Collaborate', 'Today', 'The panel: the instruction, the composed objective on its approval card with the candidate inside it, the run followed. A candidate too large to send', 'collaborate'),
    S(22, 'proposal', 'A proposal on the canvas', 'Collaborate', 'Collaborate', 'U34', 'Proposed changes ghosted. Two groups, layout and meaning, each with its own Apply. The author named. A proposal made for an earlier revision', 'collaborate'),
    S(23, 'proposal-meaning', 'Inspect the meaning changes', 'Collaborate', 'Collaborate', 'U34', 'Each operation; each capability it names resolved against the catalog, and one that is not declared; the contracts involved. Apply, or dismiss', 'collaborate'),
    S(24, 'applied', 'After applying', 'Collaborate', 'Collaborate', 'U34', 'The candidate at its next revision; the trail entry that names the proposal; findings stale, then checked; Undo', 'collaborate'),
    S(25, 'why', '“Why can’t these two connect?”', 'Collaborate', 'Collaborate', 'Today for the answer; U31 for the finding', 'OV3’s explanation, marked as one, beside the estate’s finding', 'collaborate'),
    S(26, 'not-a-proposal', 'An answer that is not a proposal', 'Collaborate', 'Collaborate', 'Today', 'An answer shown as an answer, with nothing to apply; one that names the proposal contract and violates it, named as such', 'collaborate'),
    S(27, 'review', 'Review before admission', 'Preserve and promote', 'Preserve', 'U31, U35', 'The candidate at its digest: each capability at its exact revision, each binding with its current finding, what is unchecked or stale and why that blocks. The graph identity as answered. The layout is not part of it', 'promote'),
    S(28, 'promote-approve', 'Approve the proposal for admission', 'Preserve and promote', 'Preserve', 'U35, A1', 'The approval card: the candidate digest, the check’s digest, as whom. The refused state', 'promote'),
    S(29, 'promotion', 'The change, followed', 'Preserve and promote', 'Preserve', 'U35, A4', 'The plan recorded, reviewed, cleared, flown and closed, each as answered. An uncertain step', 'promote'),
    S(30, 'assembly', 'An admitted assembly', 'Preserve and promote', 'Preserve', 'U30', 'A read-only canvas; its revision, digest and graph identity; the compositions derived from it; Change it', 'promote'),
    S(31, 'difference', 'What differs', 'Preserve and promote', 'Preserve', 'U30', 'A composition against the assembly revision it derives from: cards and bindings added, removed, re-pinned. A list by identity, with no verdict', 'promote'),
    S(32, 'states', 'Every state, named', 'States', '—', '—', 'Each state of 3.4 and each absence of 6.4, on a card, a binding, a panel and a banner', 'states'),
  ];
  const DEFS = {};
  CC.screen = (key, def) => {
    if (!CC.SCREENS.some((s) => s.key === key)) console.error(`CC.screen: "${key}" is not one of the 32 screens of 6.3`);
    DEFS[key] = typeof def === 'function' ? { render: def } : def;
  };
  CC.defs = DEFS;

  /* ================================================================== router */
  let ROUTE = { key: '', flags: new Set(), still: false, embed: false, variant: null };
  const TIMERS = [];
  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  CC.motion = () => !ROUTE.still && !reduced();
  CC.every = (ms, fn) => { if (!CC.motion()) return; TIMERS.push(setInterval(fn, ms)); };
  CC.href = (key, ...flags) => `#${[key, ...flags, ...(ROUTE.still ? ['still'] : []), ...(ROUTE.embed ? ['embed'] : [])].join('+')}`;
  function parse() {
    const parts = decodeURIComponent(location.hash.replace(/^#/, '')).split('+').filter(Boolean);
    const key = parts[0] || '';
    const flags = new Set(parts.slice(1));
    const variant = parts.slice(1).find((p) => p !== 'still' && p !== 'embed') || null;
    return { key, flags, still: flags.has('still'), embed: flags.has('embed'), variant };
  }
  function gxPanel(key) {
    const i = CC.SCREENS.findIndex((s) => s.key === key);
    const prev = i > 0 ? CC.SCREENS[i - 1] : null;
    const next = i >= 0 && i < CC.SCREENS.length - 1 ? CC.SCREENS[i + 1] : i < 0 ? CC.SCREENS[0] : null;
    const cur = i >= 0 ? CC.SCREENS[i] : null;
    const list = CC.GROUPS.map((g) => `<p>${esc(g)}</p>${CC.SCREENS.filter((s) => s.group === g).map((s) => `<a href="#${s.key}"${s.key === key ? ' aria-current="true"' : ''}${DEFS[s.key] ? '' : ' class="gx-undrawn"'}><span>${s.n}</span>${esc(s.title)}${DEFS[s.key] ? '' : '<em>not drawn yet</em>'}</a>${(DEFS[s.key]?.variants || []).map(([f, t]) => `<a class="gx-variant" href="#${s.key}+${f}"${ROUTE.key === s.key && ROUTE.variant === f ? ' aria-current="true"' : ''}><span></span>${esc(t)}</a>`).join('')}`).join('')}`).join('');
    return `<nav class="gx-proto" aria-label="Prototype screens">
      ${prev ? `<a class="gx-step" href="#${prev.key}" aria-label="Previous screen: ${esc(prev.title)}" title="${esc(prev.title)}">${ic('chev-right', 'wb-i-sm gx-back')}</a>` : '<span class="gx-step is-off" aria-hidden="true"></span>'}
      <details class="gx-menu"><summary>${ic('flask', 'wb-i-xs')}<span>${cur ? `${cur.n} · ${esc(cur.title)}` : 'Screens'}</span></summary><div class="gx-proto-list"><a href="#">${ic('list', 'wb-i-xs')}All screens</a>${list}</div></details>
      ${next ? `<a class="gx-step" href="#${next.key}" aria-label="Next screen: ${esc(next.title)}" title="${esc(next.title)}">${ic('chev-right', 'wb-i-sm')}</a>` : '<span class="gx-step is-off" aria-hidden="true"></span>'}
    </nav>`;
  }
  function gxIndex() {
    const drawn = CC.SCREENS.filter((s) => DEFS[s.key]).length;
    return `<div class="gx-index"><header class="gx-ix-head"><p class="gx-ix-kick">${ic('canvas', 'wb-i-xs')}Design prototype · sample data</p><h1>Capability Composer</h1>
      <p>Every screen of docs/capability-composer-plan.md 6.3, as a hash route. Add <code>+still</code> to stop motion and <code>+embed</code> to hide these controls. ${drawn} of ${CC.SCREENS.length} drawn.</p></header>
      ${CC.GROUPS.map((g) => `<section class="gx-ix-group"><h2>${esc(g)}</h2><ol>${CC.SCREENS.filter((s) => s.group === g).map((s) => `<li><a href="#${s.key}"${DEFS[s.key] ? '' : ' class="gx-undrawn"'}><span class="gx-ix-n">${s.n}</span><span class="gx-ix-t"><b>${esc(s.title)}</b><small>${esc(s.step)} · real with ${esc(s.real)}</small></span>${DEFS[s.key] ? '' : '<em>not drawn yet</em>'}</a>${(DEFS[s.key]?.variants || []).map(([f, t]) => `<a class="gx-variant" href="#${s.key}+${f}"><span class="gx-ix-n"></span><span class="gx-ix-t"><small>${esc(t)}</small></span></a>`).join('')}</li>`).join('')}</ol></section>`).join('')}</div>`;
  }
  function gxUndrawn(meta) {
    return `<div class="gx-index gx-undrawn-page"><header class="gx-ix-head"><p class="gx-ix-kick">${ic('canvas', 'wb-i-xs')}Screen ${meta.n} · ${esc(meta.group)}</p><h1>${esc(meta.title)}</h1>
      <p class="gx-ix-state">${ic('gap', 'wb-i-sm')}Not drawn yet</p><p>${esc(meta.shows)}.</p><p class="gx-ix-meta">Step: ${esc(meta.step)} · Real with: ${esc(meta.real)} · Drawn in <code>js/screens/${esc(meta.file)}.js</code></p></header></div>`;
  }
  function render() {
    TIMERS.splice(0).forEach(clearInterval);
    REG.clear();
    ROUTE = parse();
    const meta = CC.SCREENS.find((s) => s.key === ROUTE.key);
    const def = meta ? DEFS[meta.key] : null;
    document.body.classList.toggle('gx-still', ROUTE.still);
    document.body.classList.toggle('gx-embed', ROUTE.embed);
    let html;
    try {
      html = !meta ? gxIndex() : !def ? gxUndrawn(meta) : def.render({ key: meta.key, variant: ROUTE.variant, flags: ROUTE.flags, still: ROUTE.still, embed: ROUTE.embed, meta });
    } catch (e) {
      console.error(e);
      html = `<div class="gx-index"><header class="gx-ix-head"><h1>${esc(meta ? meta.title : 'Error')}</h1><p class="gx-ix-state">${ic('alert', 'wb-i-sm')}This screen threw: ${esc(e.message)}</p></header></div>`;
    }
    const main = document.getElementById('main');
    main.innerHTML = html + (ROUTE.embed ? '' : gxPanel(meta ? meta.key : ''));
    document.title = `${meta ? `${meta.n} ${meta.title}` : 'Screens'} · Capability Composer prototype`;
    main.querySelectorAll('[data-cc-scroll="end"]').forEach((el) => { el.scrollTop = el.scrollHeight; });
    // a scroll box brought to one of its parts: measured against the box itself, not its offset parent (the panel head)
    main.querySelectorAll('[data-cc-scroll-to]').forEach((el) => {
      const target = el.querySelector(el.getAttribute('data-cc-scroll-to'));
      if (target) el.scrollTop = Math.max(0, el.scrollTop + target.getBoundingClientRect().top - el.getBoundingClientRect().top - 16);
    });
    if (def && def.after) { try { def.after(main, { key: meta.key, variant: ROUTE.variant, flags: ROUTE.flags }); } catch (e) { console.error(e); } }
    const P = window.CC_DATA.panels;
    SPLITTER.then(({ resizable }) => resizable(main, P.list, P));
  }

  /* ============================================================ the resolver */
  // A port of src/lib/outcome-view.js and src/views/workbench/outcome/* (live since 1730fda): a view declaration and a
  // record give a display model (pointers, formats, value maps with tones, conditions, "Also in this record"), drawn
  // with the live outcome card's markup and classes. A mismatch is named and the record drawn generically.
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const ptr = (base, k) => `${base}/${String(k).replace(/~/g, '~0').replace(/\//g, '~1')}`;
  const at = (doc, pointer) => {
    if (pointer === '') return doc;
    let cur = doc;
    for (const raw of pointer.slice(1).split('/')) {
      const k = raw.replace(/~1/g, '/').replace(/~0/g, '~');
      if (Array.isArray(cur)) { if (!/^(0|[1-9]\d*)$/.test(k) || Number(k) >= cur.length) return undefined; cur = cur[Number(k)]; }
      else if (isObj(cur) && Object.hasOwn(cur, k)) cur = cur[k];
      else return undefined;
    }
    return cur;
  };
  const TONE = { positive: 'wb-out-positive', neutral: 'wb-out-neutral', caution: 'wb-out-caution', negative: 'wb-out-negative' };
  const toneClass = (t) => TONE[t] || TONE.neutral;
  const typeName = (v) => (v === undefined ? 'missing' : v === null ? 'null' : Array.isArray(v) ? 'an array' : typeof v === 'string' ? 'a string' : typeof v === 'number' ? 'a number' : typeof v === 'boolean' ? 'a boolean' : 'an object');
  const EXPECTED = { text: 'a string', code: 'a code', number: 'a number', integer: 'an integer', decimal: 'a number', 'date-time': 'a date and time', digest: 'a SHA-256 digest', id: 'an id', principal: 'a principal id', boolean: 'a boolean', bytes: 'a byte count' };
  const humanize = (k) => { const l = String(k).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim(); return l ? l[0].toUpperCase() + l.slice(1).toLowerCase() : k; };
  function formatValue(v, as, b = {}) {
    const text = typeof v === 'string' ? v : undefined;
    const num = typeof v === 'number' && Number.isFinite(v) ? v : undefined;
    switch (as) {
      case 'text': return text === undefined ? undefined : { text };
      case 'id': return text ? { text, kind: 'id' } : undefined;
      case 'digest': return text && /^sha256:[0-9a-f]{64}$/i.test(text) ? { text: short(text), kind: 'digest', detail: text } : undefined;
      case 'principal': return text ? (text === ME.principalId ? { text: 'You', detail: text } : { text, kind: 'id' }) : undefined;
      case 'boolean': return typeof v === 'boolean' ? { text: v ? 'Yes' : 'No' } : undefined;
      case 'number': return num === undefined ? undefined : { text: num.toLocaleString('en-US') };
      case 'integer': return Number.isInteger(num) ? { text: num.toLocaleString('en-US') } : undefined;
      case 'decimal': return num === undefined ? undefined : { text: num.toFixed(b.places ?? 2) };
      case 'bytes': return Number.isSafeInteger(num) && num >= 0 ? { text: `${num.toLocaleString('en-US')} bytes` } : undefined;
      case 'date-time': { const ms = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(ms) ? { text: utc(v), kind: 'date-time', detail: v } : undefined; }
      default: return undefined;
    }
  }
  function displayValue(d) {
    if (!d) return '';
    switch (d.kind) {
      case 'code': return `<span class="wb-out-chip ${toneClass(d.tone)}"${d.detail ? ` title="${esc(d.detail)}"` : ''}><i aria-hidden="true"></i>${esc(d.text)}</span>`;
      case 'id': case 'digest': return `<code${d.detail ? ` title="${esc(d.detail)}"` : ''}>${esc(d.text)}</code>`;
      case 'date-time': return `<time datetime="${esc(d.detail)}">${esc(d.text)}</time>`;
      case 'absent': return `<span class="wb-muted">${esc(d.text)}</span>`;
      default: return esc(d.text);
    }
  }
  /** A small Markdown subset: paragraphs, "- " lists, **strong** and `code`; everything escaped first. */
  function markdown(text) {
    const inline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    return `<div class="wb-out-md">${String(text).split(/\n{2,}/).map((blk) => {
      const lines = blk.split('\n');
      if (lines.every((l) => /^\s*[-*] /.test(l))) return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*[-*] /, ''))}</li>`).join('')}</ul>`;
      return `<p>${lines.map(inline).join('<br>')}</p>`;
    }).join('')}</div>`;
  }
  function genericNodes(v, depth = 0) {
    if (depth > 4) return [{ kind: 'deeper' }];
    if (!isObj(v) && !Array.isArray(v)) return [scalarNode(v)];
    if (isObj(v)) return Object.entries(v).filter(([k]) => !(depth === 0 && k === 'contractId')).map(([k, x]) => ({ ...node(x, depth + 1), label: humanize(k) }));
    return [node(v, depth)];
  }
  function scalarNode(v) {
    if (v === null) return { kind: 'value', value: { text: 'empty' } };
    if (typeof v === 'boolean') return { kind: 'value', value: { text: v ? 'Yes' : 'No' } };
    if (typeof v !== 'string') return { kind: 'value', value: { text: String(v) } };
    if (/^sha256:[0-9a-f]{64}$/i.test(v)) return { kind: 'value', value: { text: short(v), kind: 'digest', detail: v } };
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) return { kind: 'value', value: { text: v, kind: 'id' } };
    if (/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/.test(v)) return { kind: 'value', value: { text: v, kind: 'code', tone: 'neutral' } };
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return { kind: 'value', value: { text: utc(v), kind: 'date-time', detail: v } };
    if (v.length > 120 || /\n/.test(v)) return { kind: 'markdown', text: v };
    return { kind: 'value', value: { text: v } };
  }
  function node(v, depth) {
    if (depth > 4) return { kind: 'deeper' };
    if (!isObj(v) && !Array.isArray(v)) return scalarNode(v);
    if (isObj(v)) return { kind: 'group', items: Object.entries(v).map(([k, x]) => ({ ...node(x, depth + 1), label: humanize(k) })) };
    if (v.length && v.every((x) => typeof x === 'string')) return { kind: 'chips', items: v };
    if (v.length && v.every(isObj)) {
      const ks = [...new Set(v.flatMap((r) => Object.keys(r)))].slice(0, 6);
      return { kind: 'table', columns: ks.map(humanize), rows: v.map((r) => ks.map((k) => node(Object.hasOwn(r, k) ? r[k] : null, depth + 1))) };
    }
    if (!v.length) return { kind: 'value', value: { text: 'None', kind: 'absent' } };
    return { kind: 'group', items: v.map((x, i) => ({ ...node(x, depth + 1), label: String(i + 1) })) };
  }
  function genericHtml(items) {
    if (!items.length) return '<p class="wb-out-more">Empty</p>';
    const val = (n) => {
      switch (n.kind) {
        case 'value': return displayValue(n.value);
        case 'group': return genericHtml(n.items);
        case 'chips': return `<ul class="wb-out-chips">${n.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
        case 'markdown': return markdown(n.text);
        case 'table': return `<div class="wb-out-table"><table><thead><tr>${n.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${n.rows.map((r) => `<tr>${r.map((c) => `<td>${val(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
        default: return '<span class="wb-out-more">More detail in the Data tab</span>';
      }
    };
    return `<div class="wb-out-generic">${items.map((n) => {
      if (n.label === undefined) return `<div class="wb-out-generic-group">${val(n)}</div>`;
      if (n.kind === 'group' || n.kind === 'table') return `<section class="wb-out-generic-group"><h4>${esc(n.label)}</h4>${val(n)}</section>`;
      return `<dl class="wb-out-generic-row"><dt>${esc(n.label)}</dt><dd>${val(n)}</dd></dl>`;
    }).join('')}</div>`;
  }
  /** Resolve a record through a view: {kind:'view', status, blocks, also} | {kind:'mismatch', mismatch} (V1–V7). */
  function resolveView(view, doc) {
    const exact = new Set(['/contractId']);
    const trees = new Set((view.omitted || []).map((o) => o.pointer));
    const failures = [];
    const read = (b, data = doc, base = '', as = b.as) => {
      const p = base + b.pointer;
      const raw = at(data, b.pointer);
      const bad = () => { if (b.optional) return { text: b.absence || 'Not given', kind: 'absent' }; failures.push({ pointer: p, expected: EXPECTED[as] || as, actual: typeName(raw) }); return { text: '', kind: 'absent' }; };
      if (raw === undefined) return bad();
      let v;
      if (as === 'code') {
        if (typeof raw !== 'string' || !raw) return bad();
        const entry = view.maps && view.maps[b.map] && view.maps[b.map][raw];
        v = { text: entry ? entry.label : raw, kind: 'code', tone: (entry && entry.tone) || 'neutral', ...(entry ? { detail: raw } : {}) };
      } else {
        v = formatValue(raw, as, b);
        if (!v) return bad();
      }
      exact.add(p);
      return v;
    };
    const holdsWhen = (w) => { const v = at(doc, w.pointer); if (v !== undefined) exact.add(w.pointer); if ('exists' in w) return (v !== undefined) === w.exists; return 'equals' in w ? v === w.equals : w.in.includes(v); };
    const labeled = (items) => items.map(({ label, value }) => ({ label, value: read(value) }));
    const blockOf = (b) => {
      const d = { primitive: b.primitive, ...(b.label !== undefined ? { label: b.label } : {}) };
      switch (b.primitive) {
        case 'headline': return { ...d, ...(b.kicker ? { kicker: b.kicker } : {}), title: read(b.title), ...(b.subtitle ? { subtitle: read(b.subtitle) } : {}), ...(b.status ? { status: read(b.status) } : {}) };
        case 'figure': { const cap = (b.caption || []).find((c) => holdsWhen(c.when)); return { ...d, value: read(b.value), ...(b.time ? { time: read(b.time) } : {}), ...(cap ? { caption: cap.text } : {}) }; }
        case 'status': case 'evidence': return { ...d, items: labeled(b.items) };
        case 'facts': return { ...d, rows: labeled(b.rows) };
        case 'score': return { ...d, value: read(b.value), ...(b.grade ? { grade: read(b.grade) } : {}) };
        case 'table': {
          const p = b.rows.pointer; const rows = at(doc, p);
          if (!Array.isArray(rows)) return { ...d, columns: b.columns.map((c) => c.label), rows: [], absence: b.rows.optional ? { text: b.rows.absence || 'None', kind: 'absent' } : (failures.push({ pointer: p, expected: 'an array of objects', actual: typeName(rows) }), { text: '', kind: 'absent' }) };
          exact.add(p);
          if (!rows.length) return { ...d, columns: b.columns.map((c) => c.label), rows: [], absence: { text: b.rows.absence || 'None', kind: 'absent' } };
          return { ...d, columns: b.columns.map((c) => c.label), rows: rows.map((r, i) => { const rp = ptr(p, i); exact.add(rp); return b.columns.map((c) => read(c.value, r, rp)); }) };
        }
        case 'list': {
          const p = b.items.pointer; const items = at(doc, p);
          if (!Array.isArray(items)) return { ...d, style: b.style, items: [], absence: b.items.optional ? { text: b.items.absence || 'None', kind: 'absent' } : (failures.push({ pointer: p, expected: 'an array of strings', actual: typeName(items) }), { text: '', kind: 'absent' }) };
          trees.add(p);
          return { ...d, style: b.style, items };
        }
        case 'callout': return holdsWhen(b.when) ? { ...d, tone: b.tone, text: b.text } : null;
        case 'markdown': return { ...d, value: read(b.value) };
        case 'section': return { ...d, blocks: b.blocks.map(blockOf).filter(Boolean) };
        case 'nested': { const v = at(doc, b.pointer); trees.add(b.pointer); return { ...d, value: v }; }
        default: return null;
      }
    };
    const status = view.outcomeStatus ? read(view.outcomeStatus, doc, '', 'code') : undefined;
    const blocks = view.blocks.map(blockOf).filter(Boolean);
    if (failures.length) return { kind: 'mismatch', mismatch: failures[0] };
    const missing = (v, p) => {
      if (trees.has(p)) return [];
      if (isObj(v) || Array.isArray(v)) {
        const kids = Object.entries(v).map(([k, x]) => missing(x, ptr(p, k)));
        const flat = kids.flat();
        if (p && !exact.has(p) && flat.length === Object.keys(v).length && kids.every((k, i) => k.length === 1 && k[0] === ptr(p, Object.keys(v)[i]))) return [p];
        return flat;
      }
      return exact.has(p) ? [] : [p];
    };
    const also = missing(doc, '').filter(Boolean);
    return { kind: 'view', status, blocks, also };
  }
  function blocksHtml(blocks) {
    const title = (l) => (l ? `<h4 class="wb-out-label">${esc(l)}</h4>` : '');
    const facts = (rows) => `<dl class="wb-out-facts">${rows.map((r) => `<div><dt>${esc(r.label)}</dt><dd>${displayValue(r.value)}</dd></div>`).join('')}</dl>`;
    return blocks.map((b) => {
      switch (b.primitive) {
        case 'headline': return `<header class="wb-out-headline"><div>${b.kicker ? `<span class="wb-out-label">${esc(b.kicker)}</span>` : ''}<h3>${displayValue(b.title)}</h3>${b.subtitle ? `<p>${displayValue(b.subtitle)}</p>` : ''}</div>${b.status ? displayValue(b.status) : ''}</header>`;
        case 'figure': return `<figure class="wb-out-figure"><figcaption class="wb-out-label">${esc(b.label)}</figcaption><strong>${displayValue(b.value)}</strong>${b.caption ? `<p>${esc(b.caption)}</p>` : ''}${b.time ? `<p class="wb-out-figure-time">${ic('clock', 'wb-i-xs')}${displayValue(b.time)}</p>` : ''}</figure>`;
        case 'status': return `<dl class="wb-out-status">${b.items.map((r) => `<div><dt class="wb-out-label">${esc(r.label)}</dt><dd>${displayValue(r.value)}</dd></div>`).join('')}</dl>`;
        case 'facts': return `<div>${title(b.label)}${facts(b.rows)}</div>`;
        case 'evidence': return `<div>${title(b.label)}<dl class="wb-out-evidence">${b.items.map((r) => `<div><dt>${esc(r.label)}</dt><dd>${displayValue(r.value)}</dd></div>`).join('')}</dl></div>`;
        case 'score': return `<div class="wb-out-score"><div><div class="wb-out-label">${esc(b.label)}</div><strong>${displayValue(b.value)}</strong></div>${b.grade ? `<div class="wb-out-grade">${displayValue(b.grade)}</div>` : ''}</div>`;
        case 'table': return b.absence ? `<div>${title(b.label)}${displayValue(b.absence)}</div>` : `<div class="wb-out-table"><table>${b.label ? `<caption>${esc(b.label)}</caption>` : ''}<thead><tr>${b.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${displayValue(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
        case 'list': return `<div>${title(b.label)}${b.absence ? displayValue(b.absence) : b.style === 'chips' ? `<ul class="wb-out-chips">${b.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<ul class="wb-out-bullets">${b.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`}</div>`;
        case 'callout': return `<div class="wb-out-callout ${toneClass(b.tone)}">${ic(b.tone === 'negative' || b.tone === 'caution' ? 'alert' : 'info', 'wb-i-sm')}<p>${esc(b.text)}</p></div>`;
        case 'markdown': return `<div>${title(b.label)}${b.value.kind === 'absent' ? displayValue(b.value) : markdown(b.value.text)}</div>`;
        case 'section': return `<section class="wb-out-section">${title(b.label)}${blocksHtml(b.blocks)}</section>`;
        case 'nested': return `<div>${title(b.label)}${isObj(b.value) ? `<section class="wb-out-nested">${genericHtml(genericNodes(b.value))}</section>` : ''}</div>`;
        default: return '';
      }
    }).join('');
  }
  /** A record through its view, with View and Data tabs (the live outcome card). */
  CC.view = (record, o = {}) => {
    const id = o.id || uid('rec');
    const view = o.view || DATA.views[record.contractId];
    const model = view ? resolveView(view, record) : { kind: 'generic' };
    const viewName = view ? `${view.name} r${view.revision}` : '';
    let body; let status = ''; let foot;
    if (model.kind === 'view') {
      status = model.status ? `<span class="wb-out-card-status"><span>Status</span>${displayValue(model.status)}</span>` : '';
      const also = model.also.length ? `<section class="wb-out-also"><h4 class="wb-out-label">Also in this record</h4>${genericHtml(model.also.map((p) => ({ ...node(at(record, p), 1), label: p })))}</section>` : '';
      body = blocksHtml(model.blocks) + also;
      foot = `Shown with <b>${esc(viewName)}</b>`;
    } else if (model.kind === 'mismatch') {
      body = `<div class="wb-out-mismatch">${ic('alert', 'wb-i-sm')}<div><strong>Doesn’t match its view (${esc(viewName)})</strong><p>Expected ${esc(model.mismatch.expected)} at <code>${esc(model.mismatch.pointer)}</code>. Received ${esc(model.mismatch.actual)}.</p></div></div>${genericHtml(genericNodes(record))}`;
      foot = `Generic view · <b>${esc(viewName)}</b>`;
    } else {
      body = genericHtml(genericNodes(record));
      foot = 'Generic view';
    }
    const data = o.tab === 'data';
    return `${o.above || ''}<section class="wb-out-card${model.kind === 'mismatch' ? ' wb-out-card-mismatch' : ''}${o.cls ? ` ${o.cls}` : ''}" aria-label="${esc(o.label || 'Record')}" data-cc-part="record">
      <header class="wb-out-header"><span class="wb-out-contract">${ic('file', 'wb-i-xs')}<span>${esc(record.contractId || 'No contract named')}</span></span>${status}
        <div class="wb-out-tabs" role="group" aria-label="${esc(o.label || 'Record')}">
          <label><input class="visually-hidden wb-out-tab-input" type="radio" name="${id}-tab" value="view" aria-controls="${id}-view"${data ? '' : ' checked'}><span class="wb-out-tab">View</span></label>
          <label><input class="visually-hidden wb-out-tab-input" type="radio" name="${id}-tab" value="data" aria-controls="${id}-data"${data ? ' checked' : ''}><span class="wb-out-tab">${ic('database', 'wb-i-xs')}Data</span></label>
        </div></header>
      <div class="wb-out-panel wb-out-view-panel" id="${id}-view">${body}</div>
      <div class="wb-out-panel wb-out-data-panel" id="${id}-data">${CC.dataPanel(record, true)}</div>
      <footer class="wb-out-footer"><span>${ic('layers', 'wb-i-xs')}<span>${foot}</span></span>${view && o.edit !== false ? `<a href="#">${ic('pencil', 'wb-i-xs')}Edit view</a>` : ''}</footer>
    </section>`;
  };
  CC.dataPanel = (record, copy = true) => {
    const text = JSON.stringify(record, null, 2);
    return `<div class="wb-out-data-head"><span>Record data, pretty-printed</span>${copy ? copyBtn(text, 'data') : ''}</div><pre class="wb-out-json" tabindex="0" aria-label="Record data, pretty-printed"><code>${esc(text)}</code></pre>`;
  };
  /** A code's label and tone, from the view of the contract that carries it (never from core or a screen). */
  CC.codeLabel = (contractId, map, code) => {
    const v = DATA.views[contractId];
    const e = v && v.maps && v.maps[map] && v.maps[map][code];
    return e ? { label: e.label, tone: e.tone || 'neutral', mapped: true } : { label: code, tone: 'neutral', mapped: false };
  };
  CC.markdown = markdown;
  CC.resolveView = resolveView;

  /* ===================================================== the frame's facts */
  const BIND = { unchecked: 'bind-unchecked', holds: 'check-circle', fails: 'bind-fails', stale: 'stale', unavailable: 'signal-off', 'not-published': 'gap' };
  const BIND_MARK = { unchecked: 'question', holds: 'check', fails: 'x', stale: 'stale', unavailable: 'signal-off', 'not-published': 'gap' };
  const DECL = { current: 'decl-current', newer: 'decl-newer', gone: 'decl-gone', unreadable: 'decl-unreadable' };
  const SIM = { projected: 'walkthrough', fixtures: 'fixture', replayed: 'replay' };
  /** A binding's view state as a fact key: holds and fails are "checked" with the estate's own boolean. */
  const factKey = (st) => (typeof st === 'string' ? st : st.state === 'checked' ? (st.holds ? 'holds' : 'fails') : st.state);
  CC.factBinding = (st, o = {}) => {
    const k = factKey(st);
    const was = typeof st === 'object' && st.was ? ` <small>${esc(fill(C.binding.was, { state: (st.was.holds ? C.binding.holds : C.binding.fails).toLowerCase(), revision: st.was.revision }))}</small>` : '';
    return `<span class="wb-fact wb-fact-b st-${k}${o.cls ? ` ${o.cls}` : ''}" data-cc-part="frame" title="${esc(C.binding.text[k] || '')}">${ic(BIND[k], 'wb-i-xs')}${esc(C.binding[k])}${was}</span>`;
  };
  CC.factDecl = (state, o = {}) => `<span class="wb-fact wb-fact-d dc-${state}${o.cls ? ` ${o.cls}` : ''}" data-cc-part="frame" title="${esc(C.declaration.text[state])}">${ic(DECL[state], 'wb-i-xs')}${esc(C.declaration[state])}</span>`;
  CC.factSim = (kind, o = {}) => `<span class="wb-fact wb-fact-s sk-${kind}${o.cls ? ` ${o.cls}` : ''}" data-cc-part="frame">${ic(SIM[kind], 'wb-i-xs')}${esc(C.sim[kind])}</span>`;

  /** The frame's derivation of each binding's state (CC4, CC5, CC13): from the kept check and the candidate's digest. */
  CC.bindingStates = (comp, o = {}) => {
    const cand = comp.candidate;
    const check = o.check === undefined ? comp.check : o.check ? (typeof o.check === 'string' ? DATA.checks[o.check] : o.check) : null;
    const out = {};
    for (const b of cand.bindings) {
      const kept = check && check.answer.bindings.find((x) => x.id === b.id);
      if (check && kept && check.candidateDigest === cand.digest) out[b.id] = { state: 'checked', holds: kept.holds, finding: kept.findings && kept.findings[0], check };
      else if (check && kept) out[b.id] = { state: 'stale', was: { holds: kept.holds, revision: check.candidateRevision }, finding: kept.findings && kept.findings[0], check };
      else if (o.checkState === 'not-published') out[b.id] = { state: 'not-published' };
      else if (o.checkState === 'unavailable') out[b.id] = { state: 'unavailable' };
      else out[b.id] = { state: 'unchecked' };
    }
    return out;
  };
  /** Each card's declaration (X6): the digest pinned on the card against the catalog read now. */
  CC.declStates = (comp, o = {}) => {
    const read = o.catalog || CC.catalogAt(comp.updatedAt);
    const out = {};
    for (const c of comp.candidate.cards) {
      const cap = c.capability;
      if (o.declarations && o.declarations[c.id]) out[c.id] = o.declarations[c.id];
      else if (!read || read.state !== 'ok' || (read.unreadable || []).includes(cap.capabilityId)) out[c.id] = 'unreadable';
      else {
        const row = read.rows.find((r) => r.capabilityId === cap.capabilityId && r.namespaceId === cap.namespaceId);
        out[c.id] = !row ? 'gone' : row.definitionDigest === cap.definitionDigest ? 'current' : 'newer';
      }
    }
    return out;
  };
  /** The story's catalog read at a moment: Monday's, Tuesday's (normalize's newer revision) or Thursday's. */
  CC.catalogAt = (iso) => [DATA.catalog.thu, DATA.catalog.tue, DATA.catalog.mon].find((r) => iso && r.readAt <= iso) || DATA.catalog.mon;

  /* ================================================================ geometry */
  // Pure, from the layout and the bindings' ends: where each card sits and where each mark is (7.1: the canvas's
  // geometry). The renderer and a screen's overlay read the same numbers.
  const GEO = { W: 240, WX: 312, HEAD: 70, ROW: 24, GL: 16, GAP: 6, FOOT: 26, PAD: 12 };
  const ROLES = DATA.policy.compose.roles;
  const grid = () => DATA.policy.compose.grid;
  const portsOf = (card) => {
    const seen = new Set();
    const ins = []; const outs = []; const others = [];
    for (const k of card.contracts || []) {
      const key = `${k.role}:${k.contractId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (ROLES.inputs.includes(k.role)) ins.push(k); else if (ROLES.products.includes(k.role)) outs.push(k); else others.push(k);
    }
    return { ins, outs, others };
  };
  /** Where a card's head lines sit, in the card's own coordinates: each line's baseline and middle, and the rule under them. */
  const HEAD_ROWS = { name: { base: 27, mid: 22 }, id: { base: 44, mid: 40 }, revision: { base: 61, mid: 57 }, rule: GEO.HEAD };
  /** Words cut into lines of at most n characters, at spaces (an SVG text has no wrapping of its own). */
  function wrapLines(text, n) {
    const lines = []; let line = '';
    for (const word of String(text).split(/\s+/).filter(Boolean)) {
      if (line && (`${line} ${word}`).length > n) { lines.push(line); line = word; } else line = line ? `${line} ${word}` : word;
    }
    if (line) lines.push(line);
    return lines;
  }
  /**
   * An expanded card's capability circuit (3.5), planned once so its size and its drawing agree: Input, Event and Outcome
   * always, from the card's ports and the details read (published); under Event, the deeper items the circuit's
   * navigation answers, by their own kinds, or the absence when that read isn't available.
   */
  function circuitPlan(card, W) {
    const circ = DATA.circuits[card.capability.capabilityId];
    const decl = DATA.declared(card.capability.capabilityId, card.capability.definitionDigest);
    const ins = portsOf(card).ins.map((k) => k.contractId);
    const scen = decl ? decl.scenarios.map((s) => s.id) : [];
    const vars = decl ? decl.variants.map((v) => v.code) : (card.capability.variants || []);
    const avail = !!(circ && circ.available);
    const nav = avail ? circ.navigation || [] : [];
    const kinds = [...new Set(nav.map((n) => n.kind))];
    const none = avail ? [] : wrapLines(C.card.circuitNone, Math.floor((W - 62) / 6.1));
    const h = 34 + (20 + ins.length * 18) + 14 + (20 + scen.length * 18) + (avail ? kinds.length * 16 + nav.length * 18 : none.length * 15 + 6) + 14 + (20 + vars.length * 18) + 10;
    return { ins, scen, vars, avail, nav, kinds, none, h };
  }
  /**
   * One card's size and its marks, in the card's own coordinates. A card being read (resolving) has no marks yet: its
   * rows are a skeleton, since nothing of its declaration may be drawn before the read answers.
   */
  function cardGeo(card, expanded, resolving) {
    if (resolving) {
      const y = GEO.HEAD + GEO.GAP + GEO.GL + 2 * GEO.ROW + GEO.GAP;
      return { w: GEO.W, h: y + GEO.FOOT, ins: [], outs: [], others: [], footY: y, circuit: null, skeleton: true, head: HEAD_ROWS };
    }
    const { ins, outs, others } = portsOf(card);
    const w = expanded ? GEO.WX : GEO.W;
    let y = GEO.HEAD + GEO.GAP;
    const inY = []; const outY = [];
    if (ins.length) { y += GEO.GL; ins.forEach(() => { inY.push(y + GEO.ROW / 2); y += GEO.ROW; }); }
    if (ins.length && outs.length) y += GEO.GAP;
    if (outs.length) { y += GEO.GL; outs.forEach(() => { outY.push(y + GEO.ROW / 2); y += GEO.ROW; }); }
    y += GEO.GAP;
    const footY = y; y += GEO.FOOT;
    let circuit = null;
    if (expanded) {
      const plan = circuitPlan(card, w);
      circuit = { y, h: plan.h, available: plan.avail, plan };
      y += plan.h;
    }
    return { w, h: y, ins: ins.map((k, i) => ({ ...k, y: inY[i] })), outs: outs.map((k, i) => ({ ...k, y: outY[i] })), others, footY, circuit, head: HEAD_ROWS };
  }
  /** Positions by rank from the bindings, for a subject with no layout (an assembly): layout only, nothing else. */
  CC.arrange = (cand) => {
    const rank = {};
    const ids = cand.cards.map((c) => c.id);
    ids.forEach((id) => { rank[id] = 0; });
    for (let i = 0; i < ids.length; i++) for (const b of cand.bindings) if (rank[b.to.card] < rank[b.from.card] + 1) rank[b.to.card] = rank[b.from.card] + 1;
    const cols = {};
    const pos = [];
    for (const c of cand.cards) {
      const r = rank[c.id];
      const y = cols[r] ?? 1;
      pos.push({ card: c.id, x: 1 + r * 16, y });
      cols[r] = y + Math.ceil(cardGeo(c, false).h / grid()) + 2;
    }
    return pos;
  };
  /** Every card's box and marks, and every connector's path, for a subject (CC.overlay functions receive this). */
  CC.geometry = (subject, o = {}) => {
    const G = grid();
    const cand = subject.candidate;
    const lay = subject.layout || { positions: CC.arrange(cand), expanded: [] };
    const expanded = new Set(o.expanded || lay.expanded || []);
    const resolving = new Set(o.resolving || []);
    const cards = {};
    for (const c of cand.cards) {
      const p = lay.positions.find((q) => q.card === c.id) || { x: 1, y: 1 };
      const drag = o.dragged && o.dragged.card === c.id ? o.dragged : null;
      const g = cardGeo(c, expanded.has(c.id), resolving.has(c.id));
      cards[c.id] = { ...g, x: (drag ? drag.x : p.x) * G, y: (drag ? drag.y : p.y) * G, gx: p.x, gy: p.y, card: c };
    }
    const wires = {};
    for (const b of cand.bindings) {
      const a = cards[b.from.card]; const z = cards[b.to.card];
      if (!a || !z) continue;
      const pa = a.outs.find((k) => k.role === b.from.role && k.contractId === b.from.contractId);
      const pz = z.ins.find((k) => k.role === b.to.role && k.contractId === b.to.contractId);
      if (!pa || !pz) continue;
      wires[b.id] = route(a.x + a.w, a.y + pa.y, z.x, z.y + pz.y);
    }
    let maxX = o.tight ? 0 : 44 * G; let maxY = o.tight ? 0 : 24 * G;
    let minX = Infinity; let minY = Infinity;
    for (const c of Object.values(cards)) { maxX = Math.max(maxX, c.x + c.w + G); maxY = Math.max(maxY, c.y + c.h + G); minX = Math.min(minX, c.x - G); minY = Math.min(minY, c.y - G); }
    const tight = o.tight && Number.isFinite(minX) ? { x: Math.max(0, minX), y: Math.max(0, minY) } : { x: 0, y: 0 };
    return { cards, wires, grid: G, bounds: { x: tight.x, y: tight.y, w: Math.max(maxX, 2 * G), h: Math.max(maxY, 2 * G) }, positions: lay.positions };
  };
  /** A connector from a product mark to an input mark: a cubic whose midpoint carries the binding's mark. */
  function route(x1, y1, x2, y2) {
    const dx = x2 > x1 + 40 ? Math.max(48, (x2 - x1) * 0.5) : 120;
    const c1x = x1 + dx; const c2x = x2 - dx;
    const d = `M${r1(x1)} ${r1(y1)}C${r1(c1x)} ${r1(y1)} ${r1(c2x)} ${r1(y2)} ${r1(x2 - 7)} ${r1(y2)}`;
    const mx = (x1 + 3 * c1x + 3 * c2x + x2) / 8; const my = (y1 + 3 * y1 + 3 * y2 + y2) / 8;
    return { d, mx: r1(mx), my: r1(my), x1, y1, x2, y2 };
  }
  const r1 = (n) => Math.round(n * 10) / 10;

  /* ================================================================ overlays */
  const OVERLAYS = {};
  CC.overlay = (name, fn) => { OVERLAYS[name] = fn; };

  /* ================================================================== canvas */
  const REG = new Map();
  const capName = (cap) => cap.name || cap.capabilityId;
  CC.name = (capabilityId) => { const d = DATA.declared(capabilityId); return (d && d.name) || capabilityId; };
  CC.cap = (capabilityId, digest) => DATA.declared(capabilityId, digest);
  const svgText = (cls, x, y, text, max, anchor) => `<text class="${cls}" x="${x}" y="${y}"${anchor ? ` text-anchor="${anchor}"` : ''}>${esc(cut(text, max))}${Array.from(String(text)).length > max ? `<title>${esc(text)}</title>` : ''}</text>`;
  const svgIco = (name, x, y, s, cls = 'wb-cv-ico') => { if (!KNOWN.has(name)) console.error(`CC.canvas: no icon named "${name}"`); return `<use class="${cls}" href="#i-${name}" x="${x}" y="${y}" width="${s}" height="${s}"></use>`; };
  /** A pill: an icon and a short label at (x, y): its middle there, or its left edge ('start') or right edge ('end'). */
  function pill(cls, x, y, icon, label, anchor = 'middle') {
    const w = Math.round(label.length * 6.1 + (icon ? 30 : 18));
    const cx = anchor === 'start' ? x + w / 2 : anchor === 'end' ? x - w / 2 : x;
    return `<g class="wb-cv-pill ${cls}" transform="translate(${r1(cx)} ${r1(y)})"><rect x="${-w / 2}" y="-10" width="${w}" height="20" rx="10"></rect>${icon ? svgIco(icon, -w / 2 + 7, -6, 12) : ''}<text x="${icon ? -w / 2 + 23 : 0}" y="4"${icon ? '' : ' text-anchor="middle"'}>${esc(label)}</text></g>`;
  }
  /** A tab on a card's top edge (a declaration state, OV3's proposal, a step), drawn above the card so no mark moves. */
  function tab(cls, icon, label, w0 = 0) {
    const w = Math.round(label.length * 6.2 + 34);
    return `<g class="wb-cv-tab ${cls}" transform="translate(${w0} -21)"><path d="M0 21V6a6 6 0 0 1 6-6h${w - 12}a6 6 0 0 1 6 6v15"></path>${svgIco(icon, 9, 4, 13)}<text x="27" y="14.5">${esc(label)}</text></g>`;
  }
  function cardSvg(g, o, st) {
    const c = g.card;
    const cap = c.capability;
    const W = g.w;
    const decl = st.decl[c.id] || 'current';
    const cls = ['wb-cv-card', `dc-${decl}`];
    if (o.selected === c.id) cls.push('is-selected');
    if (o.focused === c.id) cls.push('is-focused');
    if (o.dragged && o.dragged.card === c.id) cls.push('is-dragged');
    if (g.circuit) cls.push('is-expanded');
    if (st.lit.has(c.id)) cls.push('is-lit');
    if (st.dim.has(c.id)) cls.push('is-dim');
    if (st.extra[c.id]) cls.push(...st.extra[c.id]);
    const resolving = (o.resolving || []).includes(c.id);
    if (resolving) cls.push('is-resolving');
    const label = `${capName(cap)}, ${cap.capabilityId}, ${C.declaration[decl]}`;
    const name = resolving ? C.card.resolving : capName(cap);
    const scen = cap.scenarioCount === 1 ? C.card.scenario : fill(C.card.scenarios, { count: cap.scenarioCount });
    const variants = cap.variants || [];
    let vtext = ''; let used = 0;
    const vmax = Math.floor((W - 24) / 5.8);
    for (let i = 0; i < variants.length; i++) {
      const next = (vtext ? ' · ' : '') + variants[i];
      if ((vtext + next).length + (i < variants.length - 1 ? 4 : 0) > vmax) break;
      vtext += next; used++;
    }
    if (used < variants.length) vtext += ` +${variants.length - used}`;
    // a card being read: a skeleton, nothing of its declaration (contracts, marks, variants) until the read answers
    const skeleton = `<rect class="wb-cv-box" width="${W}" height="${g.h}" rx="12"></rect>
      <rect class="wb-cv-skel" x="12" y="14" width="${W * 0.62}" height="10" rx="5"></rect><rect class="wb-cv-skel" x="12" y="32" width="${W * 0.78}" height="8" rx="4"></rect><text class="wb-cv-meta" x="12" y="61">${esc(C.card.resolving)}</text>
      <line class="wb-cv-rule" x1="0" y1="${GEO.HEAD}" x2="${W}" y2="${GEO.HEAD}"></line>
      <rect class="wb-cv-skel" x="14" y="${GEO.HEAD + GEO.GAP + 4}" width="44" height="6" rx="3"></rect>
      <rect class="wb-cv-skel" x="14" y="${GEO.HEAD + GEO.GAP + GEO.GL + 8}" width="${W * 0.56}" height="8" rx="4"></rect>
      <rect class="wb-cv-skel" x="${W - 14 - W * 0.5}" y="${GEO.HEAD + GEO.GAP + GEO.GL + GEO.ROW + 8}" width="${W * 0.5}" height="8" rx="4"></rect>
      <line class="wb-cv-rule" x1="0" y1="${g.footY}" x2="${W}" y2="${g.footY}"></line>
      <rect class="wb-cv-skel" x="12" y="${g.footY + 10}" width="${W * 0.5}" height="6" rx="3"></rect>`;
    const inner = resolving ? skeleton : `<rect class="wb-cv-box" width="${W}" height="${g.h}" rx="12"></rect>
      ${`${svgText('wb-cv-name', 12, 27, name, Math.floor((W - 24) / 7.2))}
      ${svgText('wb-cv-id', 12, 44, cap.capabilityId, Math.floor((W - 24) / 6.3))}
      ${svgIco('revision', 11, 51, 12, 'wb-cv-ico wb-cv-dim')}<text class="wb-cv-meta" x="27" y="61"><tspan class="wb-cv-mono">${esc(short(cap.definitionDigest, 8).replace('sha256:', ''))}</tspan> · ${esc(scen)}</text>
      ${decl === 'current' ? `<g class="wb-cv-cur" transform="translate(${W - 12} 0)">${svgIco('decl-current', -64, 51, 12)}<text x="0" y="61" text-anchor="end">${esc(C.declaration.current)}</text></g>` : ''}`}
      <line class="wb-cv-rule" x1="0" y1="${GEO.HEAD}" x2="${W}" y2="${GEO.HEAD}"></line>
      ${g.ins.length ? `<text class="wb-cv-glabel" x="14" y="${GEO.HEAD + GEO.GAP + 12}">${esc(C.card.inputs)}</text>` : ''}
      ${g.ins.map((k) => `<g class="wb-cv-port is-in${st.bound.has(`${c.id}|${k.role}|${k.contractId}`) ? ' is-bound' : ''}${st.target && c.id !== st.fromCard ? ' is-target' : ''}" data-wb-port="${esc(`${c.id}:${k.role}:${k.contractId}`)}">${svgText('wb-cv-contract', 14, k.y + 4, k.contractId, Math.floor((W - 28) / 6.3))}<circle class="wb-cv-mark" cx="0" cy="${k.y}" r="5.5"></circle>${st.bound.has(`${c.id}|${k.role}|${k.contractId}`) ? `<circle class="wb-cv-dot" cx="0" cy="${k.y}" r="2.2"></circle>` : ''}</g>`).join('')}
      ${g.outs.length ? `<text class="wb-cv-glabel" x="${W - 14}" y="${g.outs[0].y - GEO.ROW / 2 - 4}" text-anchor="end">${esc(C.card.products)}</text>` : ''}
      ${g.outs.map((k) => `<g class="wb-cv-port is-out${st.from && st.from === `${c.id}|${k.role}|${k.contractId}` ? ' is-from' : ''}" data-wb-port="${esc(`${c.id}:${k.role}:${k.contractId}`)}">${svgText('wb-cv-contract', W - 14, k.y + 4, k.contractId, Math.floor((W - 28) / 6.3), 'end')}<circle class="wb-cv-mark" cx="${W}" cy="${k.y}" r="5.5"></circle></g>`).join('')}
      <line class="wb-cv-rule" x1="0" y1="${g.footY}" x2="${W}" y2="${g.footY}"></line>
      <text class="wb-cv-variants" x="12" y="${g.footY + 17}">${esc(vtext)}</text>
      ${g.others.length ? `<text class="wb-cv-more" x="${W - 12}" y="${g.footY + 17}" text-anchor="end">${esc(fill(C.card.moreContracts, { count: g.others.length }))}</text>` : ''}
      ${g.circuit ? circuitSvg(c, g) : ''}`;
    const href = !o.readonly && !resolving ? (o.href && o.href.card ? o.href.card(c.id) : CC.href('inspect-capability')) : null;
    const body = href ? `<a class="wb-cv-hit-card" href="${esc(href)}" aria-label="${esc(label)}">${inner}</a>` : `<g aria-label="${esc(label)}" role="group">${inner}</g>`;
    const tabSvg = decl !== 'current' ? tab(`dc-${decl}`, DECL[decl], C.declaration[decl]) : '';
    return `<g class="${cls.join(' ')}" transform="translate(${g.x} ${g.y})" data-wb-card="${esc(c.id)}" data-cc-part="declaration">${tabSvg}${body}</g>`;
  }
  /**
   * The capability circuit drawn in place (3.5): Input → Event → Outcome from the ports and the details read, then under
   * Event the deeper items by their own kinds, or the absence where they would go. Drawn from the same plan as its size.
   */
  function circuitSvg(c, g) {
    const y0 = g.circuit.y; const W = g.w; const p = g.circuit.plan;
    let out = `<line class="wb-cv-rule" x1="0" y1="${y0}" x2="${W}" y2="${y0}"></line>${svgIco('stages', 12, y0 + 10, 13, 'wb-cv-ico wb-cv-dim')}<text class="wb-cv-glabel" x="30" y="${y0 + 21}">${esc(C.card.circuit)}</text>`;
    let y = y0 + 34;
    const sec = (label, items, cls) => {
      let s = `<text class="wb-cv-glabel" x="16" y="${y + 12}">${esc(label)}</text>`; y += 20;
      for (const it of items) { s += `<circle class="wb-cv-cdot ${cls}" cx="22" cy="${y + 5}" r="2.5"></circle>${svgText(`wb-cv-citem ${cls}`, 32, y + 9, it, Math.floor((W - 48) / 6))}`; y += 18; }
      return s;
    };
    const arrow = () => { const s = `<path class="wb-cv-carrow" d="M22 ${y + 1}v8m-3-3 3 3 3-3"></path>`; y += 14; return s; };
    out += `<rect class="wb-cv-circuit" x="8" y="${y0 + 30}" width="${W - 16}" height="${g.circuit.h - 36}" rx="9"></rect>`;
    out += sec(C.card.circuitIn, p.ins, 'is-in');
    out += arrow();
    out += sec(C.card.circuitEvent, p.scen, 'is-event');
    if (p.avail) {
      // deeper items as the circuit's navigation answers them, under their own kinds (the estate's words, shown as answered)
      for (const k of p.kinds) {
        out += `<text class="wb-cv-ckind" x="32" y="${y + 9}">${esc(k)}</text>`; y += 16;
        for (const n of p.nav.filter((x) => x.kind === k)) { out += `<circle class="wb-cv-cdot is-deep" cx="38" cy="${y + 5}" r="2"></circle>${svgText('wb-cv-citem is-deep', 46, y + 9, n.label, Math.floor((W - 62) / 6.3))}`; y += 18; }
      }
    } else {
      // the deeper circuits aren't readable: said where they would go, whole, over as many lines as it takes
      out += `<g data-cc-part="absence">${p.none.map((line, i) => `<text class="wb-cv-absent" x="32" y="${y + 11 + i * 15}">${esc(line)}</text>`).join('')}</g>`;
      y += p.none.length * 15 + 6;
    }
    out += arrow();
    out += sec(C.card.circuitOut, p.vars, 'is-out');
    return out;
  }
  function wireSvg(b, w, o, st) {
    const bs = st.bindings[b.id] || { state: 'unchecked' };
    const k = factKey(bs);
    const cls = ['wb-cv-bind', `st-${k}`];
    if (o.selected === b.id) cls.push('is-selected');
    if (st.struck.has(b.id)) cls.push('is-struck');
    if (st.litWires.has(b.id)) cls.push('is-lit');
    if (st.flow.has(b.id)) cls.push('is-flow');
    if (st.quiet) cls.push('is-quiet');
    const arrow = `M${r1(w.x2 - 12)} ${r1(w.y2 - 4.5)}L${r1(w.x2 - 6)} ${r1(w.y2)}L${r1(w.x2 - 12)} ${r1(w.y2 + 4.5)}`;
    const mark = st.quiet ? '' : o.labels === false || o.viewpoint === 'contracts'
      ? `<g class="wb-cv-mid" transform="translate(${w.mx} ${w.my})"><circle r="9"></circle>${svgIco(BIND_MARK[k], -6, -6, 12)}</g>`
      : pill('wb-cv-fact', w.mx, w.my, BIND_MARK[k], C.binding[k]);
    const struck = st.struck.has(b.id) ? pill('wb-cv-proposed', w.mx, w.my + 24, 'proposal', C.binding.proposedRemove) : '';
    const href = !o.readonly ? (o.href && o.href.binding ? o.href.binding(b.id) : CC.href('inspect-binding')) : null;
    const label = `${C.binding[k]}: ${b.from.contractId} to ${b.to.contractId}`;
    const inner = `<path class="wb-cv-hit" d="${w.d}"></path><path class="wb-cv-line" d="${w.d}"></path><path class="wb-cv-arrow" d="${arrow}"></path>${mark}${struck}`;
    return `<g class="${cls.join(' ')}" data-wb-binding="${esc(b.id)}" data-cc-part="frame">${href ? `<a href="${esc(href)}" aria-label="${esc(label)}">${inner}</a>` : `<g aria-label="${esc(label)}" role="group">${inner}</g>`}</g>`;
  }
  /** The ghost of a proposed card (OV3's proposal): dashed, translucent, its author named on its tab. */
  function ghostCard(card, x, y, label) {
    const g = cardGeo(card, false);
    const cap = card.capability;
    const declared = DATA.declared(cap.capabilityId);
    return `<g class="wb-cv-card is-proposed" transform="translate(${x} ${y})" data-wb-ghost="${esc(card.id)}">${tab('is-proposed', 'proposal', label)}
      <rect class="wb-cv-box" width="${g.w}" height="${g.h}" rx="12"></rect>
      ${svgText('wb-cv-name', 12, 27, declared ? capName(cap) : cap.capabilityId, 30)}${svgText('wb-cv-id', 12, 44, cap.capabilityId, 36)}
      <text class="wb-cv-meta" x="12" y="61">${esc(declared ? `${short(cap.definitionDigest, 8).replace('sha256:', '')} · ${cap.scenarioCount === 1 ? C.card.scenario : fill(C.card.scenarios, { count: cap.scenarioCount })}` : C.card.notDeclared)}</text>
      <line class="wb-cv-rule" x1="0" y1="${GEO.HEAD}" x2="${g.w}" y2="${GEO.HEAD}"></line>
      ${g.ins.length ? `<text class="wb-cv-glabel" x="14" y="${GEO.HEAD + GEO.GAP + 12}">${esc(C.card.inputs)}</text>` : ''}
      ${g.ins.map((k) => `${svgText('wb-cv-contract', 14, k.y + 4, k.contractId, 35)}<circle class="wb-cv-mark" cx="0" cy="${k.y}" r="5.5"></circle>`).join('')}
      ${g.outs.length ? `<text class="wb-cv-glabel" x="${g.w - 14}" y="${g.outs[0].y - 16}" text-anchor="end">${esc(C.card.products)}</text>` : ''}
      ${g.outs.map((k) => `${svgText('wb-cv-contract', g.w - 14, k.y + 4, k.contractId, 35, 'end')}<circle class="wb-cv-mark" cx="${g.w}" cy="${k.y}" r="5.5"></circle>`).join('')}
    </g>`;
  }
  /** A card a proposal would place, from the catalog's declaration (it is not on the candidate yet). */
  function proposedCard(op) {
    const d = DATA.declared(op.capabilityId);
    if (!d) return { id: op.card, kind: 'capability', capability: { capabilityId: op.capabilityId, namespaceId: op.namespaceId, definitionDigest: '', scenarioCount: 0, variants: [] }, contracts: [] };
    return { id: op.card, kind: 'capability', capability: { capabilityId: d.capabilityId, namespaceId: d.namespaceId, definitionDigest: d.definitionDigest, name: d.name, scenarioCount: d.scenarios.length, variants: d.variants.map((v) => v.code) }, contracts: d.contracts };
  }
  /**
   * THE canvas: a composition (or any {candidate, layout}) as SVG. Positions are geometry attributes; words are the
   * declarations' and the copy's; the three facts are the frame's. It draws nothing a server could not (7.7).
   */
  CC.canvas = (subject, o = {}) => {
    const id = o.id || uid('cv');
    const cand = subject.candidate;
    const vp = o.viewpoint || 'capabilities';
    const sim = o.walkthrough ? 'projected' : o.fixture ? 'fixtures' : o.replay ? 'replayed' : null;
    // proposal: cards it would place, where; moves it would make
    const prop = o.proposal ? { rec: o.proposal.record || o.proposal, parts: o.proposal.parts || ['layout', 'meaning'], applied: o.proposal.applied || {} } : null;
    const placed = []; const moves = []; const addBinds = []; const struck = new Set();
    if (prop) {
      const moveOf = (cardId) => prop.rec.layout.find((m) => m.op === 'move' && m.card === cardId);
      if (prop.parts.includes('meaning') && !prop.applied.meaning) {
        for (const op of prop.rec.meaning) {
          if (op.op === 'place') { const m = moveOf(op.card); placed.push({ card: proposedCard(op), x: m ? m.x : 1, y: m ? m.y : 1 }); }
          if (op.op === 'bind') addBinds.push(op);
          if (op.op === 'unbind') struck.add(op.binding);
        }
      }
      if (prop.parts.includes('layout') && !prop.applied.layout) for (const m of prop.rec.layout) if (cand.cards.some((c) => c.id === m.card)) moves.push(m);
    }
    const geo = CC.geometry(subject, o);
    const G = geo.grid;
    for (const p of placed) geo.cards[`ghost:${p.card.id}`] = { ...cardGeo(p.card, false), x: p.x * G, y: p.y * G, card: p.card, ghost: true };
    let { w: BW, h: BH } = geo.bounds; const BX = geo.bounds.x; const BY = geo.bounds.y;
    for (const c of Object.values(geo.cards)) { BW = Math.max(BW, c.x + c.w + G); BH = Math.max(BH, c.y + c.h + G); }
    for (const m of moves) { const c = geo.cards[m.card]; BW = Math.max(BW, m.x * G + c.w + G); BH = Math.max(BH, m.y * G + c.h + G); }
    // states
    const st = {
      bindings: CC.bindingStates(subject, { check: o.check, checkState: o.checkState }),
      decl: CC.declStates(subject, { catalog: o.catalog, declarations: o.declarations }),
      lit: new Set(o.lit || []), dim: new Set(o.dim || []), extra: {}, struck, flow: new Set(), litWires: new Set(),
      bound: new Set(cand.bindings.map((b) => `${b.to.card}|${b.to.role}|${b.to.contractId}`)),
      // drawing: every input is a target, none pre-judged; the card's own inputs are not offered (as the outline's list)
      target: !!o.drawing, fromCard: o.drawing ? o.drawing.from.card : null, from: o.drawing ? `${o.drawing.from.card}|${o.drawing.from.role}|${o.drawing.from.contractId}` : null,
      quiet: !!sim || o.facts === false,
    };
    const addCls = (cid, c) => { (st.extra[cid] = st.extra[cid] || []).push(c); };
    let over = '';
    // the walkthrough: the estate's projection, played (CC8: no tone, no outcome, no time)
    if (o.walkthrough) {
      const pj = o.walkthrough.projection; const at = o.walkthrough.step || 1;
      for (const s of pj.steps) {
        for (const cid of s.cards) { if (s.order === at) addCls(cid, 'wt-now'); else if (s.order < at) addCls(cid, 'wt-done'); else addCls(cid, 'wt-next'); }
        const boxes = s.cards.map((cid) => geo.cards[cid]).filter(Boolean);
        if (!boxes.length) continue;
        for (const b of boxes) over += `<g class="wb-cv-step${s.order === at ? ' is-now' : s.order < at ? ' is-done' : ''}" transform="translate(${b.x + b.w} ${b.y})"><circle r="12"></circle><text y="4" text-anchor="middle">${s.order}</text></g>`;
        if (s.order === at) {
          const x0 = Math.min(...boxes.map((b) => b.x)) - 10; const y0 = Math.min(...boxes.map((b) => b.y)) - 10;
          const x1 = Math.max(...boxes.map((b) => b.x + b.w)) + 10; const y1 = Math.max(...boxes.map((b) => b.y + b.h)) + 10;
          const kind = CC.codeLabel(pj.contractId, 'kinds', s.kind).label;
          over += `<rect class="wb-cv-span" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" rx="16"></rect>${pill('wb-cv-steptag', x0 + 12, y1 + 2, s.cards.length > 1 ? 'parallel' : s.converges ? 'converge' : 'walkthrough', `${fill(C.sim.step, { n: s.order, count: pj.steps.length })} · ${kind}`, 'start')}`;
          for (const b of cand.bindings) if (s.cards.includes(b.to.card) && pj.steps.some((p) => p.order === at - 1 && p.cards.includes(b.from.card))) { st.litWires.add(b.id); if (o.walkthrough.playing) st.flow.add(b.id); }
        }
      }
    }
    // a fixture test, followed card by card; each verdict through the fixture result's view (its table's verdict map)
    if (o.fixture) {
      for (const [cid, v] of Object.entries(CC.fixtureVerdicts(o.fixture.run, o.fixture.at))) {
        const b = geo.cards[cid]; if (!b) continue;
        if (v.state === 'done') { addCls(cid, `fx-${v.tone}`); over += pill(`wb-cv-verdict tone-${v.tone}`, b.x + b.w - 40, b.y, 'fixture', v.label); }
        else if (v.state === 'running') { addCls(cid, 'fx-running'); over += pill('wb-cv-verdict is-running', b.x + b.w - 40, b.y, 'fixture', v.label); }
        else { addCls(cid, 'fx-waiting'); over += pill('wb-cv-verdict is-waiting', b.x + b.w - 50, b.y, 'fixture', v.label); }
      }
    }
    // an evidence replay: kept steps over the cards whose capability each names
    if (o.replay) {
      const m = CC.replayMatch(o.replay.run, subject);
      const upTo = o.replay.step === undefined || o.replay.step === 'end' ? Infinity : o.replay.step;
      const hit = new Set();
      for (const { step, card } of m.matched) {
        if (step.order > upTo) continue;
        hit.add(card); addCls(card, step.order === upTo ? 'rp-now' : 'rp-kept');
        const b = geo.cards[card];
        over += pill('wb-cv-kept', b.x + b.w - 44, b.y, 'replay', fill(C.sim.kept, { n: step.order }));
      }
      for (const c of cand.cards) if (!hit.has(c.id)) addCls(c.id, 'rp-none');
    }
    for (const [cid, bd] of Object.entries(o.badges || {})) { const b = geo.cards[cid]; if (b) over += pill(`wb-cv-badge tone-${bd.tone || 'neutral'}`, b.x + b.w - 44, b.y, bd.icon || null, bd.text); }
    // proposal moves (its layout part): an outline where the card would go, under the cards, named on its edge
    let ghosts = '';
    for (const m of moves) {
      const c = geo.cards[m.card]; const nx = m.x * G; const ny = m.y * G;
      if (nx === c.x && ny === c.y) continue;
      ghosts += `<g class="wb-cv-moveto" data-wb-move="${esc(m.card)}"><title>${esc(`${C.card.moved}: ${capName(c.card.capability)}`)}</title><rect x="${nx}" y="${ny}" width="${c.w}" height="${c.h}" rx="12"></rect>${pill('wb-cv-proposed', nx + c.w - 62, ny + (ny > c.y ? c.h : 0), 'move', C.card.moved)}</g>`;
    }
    // proposal binds, to cards on the canvas or to a card it would place. An end on a proposed card whose capability isn't
    // declared has no mark to meet: the connector meets that card's edge, unresolved, and says so.
    let ghostWires = '';
    for (const op of addBinds) {
      const a = geo.cards[op.from.card] || geo.cards[`ghost:${op.from.card}`]; const z = geo.cards[op.to.card] || geo.cards[`ghost:${op.to.card}`];
      if (!a || !z) continue;
      const pa = a.outs.find((k) => k.contractId === op.from.contractId); const pz = z.ins.find((k) => k.contractId === op.to.contractId);
      const loose = (!pa && a.ghost) || (!pz && z.ghost);
      if ((!pa && !a.ghost) || (!pz && !z.ghost)) continue;
      const w = route(a.x + a.w, a.y + (pa ? pa.y : a.h / 2), z.x, z.y + (pz ? pz.y : z.h / 2));
      ghostWires += `<g class="wb-cv-bind is-proposed${loose ? ' is-unresolved' : ''}" data-wb-ghost="${esc(op.binding)}"><path class="wb-cv-line" d="${w.d}"></path><path class="wb-cv-arrow" d="M${r1(w.x2 - 12)} ${r1(w.y2 - 4.5)}L${r1(w.x2 - 6)} ${r1(w.y2)}L${r1(w.x2 - 12)} ${r1(w.y2 + 4.5)}"></path>${pill('wb-cv-proposed', w.mx, w.my, loose ? 'gap' : 'proposal', loose ? C.binding.proposedUnresolved : C.binding.proposed)}</g>`;
    }
    // the connector being drawn: every input a target, none pre-judged (CC4)
    let drawing = '';
    if (o.drawing) {
      const a = geo.cards[o.drawing.from.card]; const pa = a && a.outs.find((k) => k.contractId === o.drawing.from.contractId);
      if (pa) {
        const x1 = a.x + a.w; const y1 = a.y + pa.y; const { x: x2, y: y2 } = o.drawing.to;
        // the hint sits above and left of the pointer, so it never covers the input it is about to meet; none over a mark
        drawing = `<g class="wb-cv-drawing"><path d="M${x1} ${y1}C${x1 + 60} ${y1} ${x2 - 60} ${y2} ${x2} ${y2}"></path><circle cx="${x2}" cy="${y2}" r="5"></circle>${o.drawing.hint === false ? '' : pill('wb-cv-hint', x2 - 12, y2 - 24, 'connect', C.binding.drawing, 'end')}</g>`;
      }
    }
    // the dragged card's old place, ghosted
    let origin = '';
    if (o.dragged) { const c = geo.cards[o.dragged.card]; if (c) origin = `<rect class="wb-cv-origin" x="${c.gx * G}" y="${c.gy * G}" width="${c.w}" height="${c.h}" rx="12"></rect>`; }
    // the simulation's kind, on the frame it draws (fact 3)
    const kindText = `${C.sim[sim] || ''}${sim === 'projected' ? ' · nothing ran' : ''}`;
    const kindTag = sim ? pill(`wb-cv-kind sk-${sim}`, BW - 14, BY + 22, SIM[sim], kindText, 'end') : '';
    const empty = !cand.cards.length && !placed.length ? `<rect class="wb-cv-drop" x="${G}" y="${G}" width="${BW - G * 2}" height="${BH - G * 2}" rx="18"></rect>${svgIco('place', G + 22, G + 20, 22, 'wb-cv-ico wb-cv-dropi')}<text class="wb-cv-droptext" x="${G + 52}" y="${G + 36}">${esc(C.canvas.empty)}</text>` : '';
    const notPub = ['providers', 'workflow', 'orchestration'].includes(vp);
    const custom = (o.overlays || []).map((n) => (OVERLAYS[n] ? OVERLAYS[n](geo, o) : (console.error(`CC.canvas: no overlay "${n}"`), ''))).join('');
    const title = fill(C.canvas.label, { title: subject.title || (subject.name ? `${subject.name} r${subject.revision}` : ''), cards: cand.cards.length, bindings: cand.bindings.length });
    const zoom = typeof o.zoom === 'number' ? o.zoom : 1;
    const svg = `<svg class="wb-cv vp-${vp}${typeof o.zoom === 'number' ? ' is-zoomed' : ''}${sim ? ` sim-${sim}` : ''}${o.readonly ? ' is-readonly' : ''}" viewBox="${BX} ${BY} ${BW - BX} ${BH - BY}" width="${Math.round((BW - BX) * zoom)}" height="${Math.round((BH - BY) * zoom)}" role="group" aria-labelledby="${id}-t" aria-describedby="${id}-d${o.outlineId ? ` ${o.outlineId}-h` : ''}" data-cc-canvas="${id}" data-wb-grid="${G}">
      <title id="${id}-t">${esc(title)}</title><desc id="${id}-d">${esc(C.canvas.toOutline)}</desc>
      <defs><pattern id="${id}-grid" width="${G}" height="${G}" patternUnits="userSpaceOnUse"><circle class="wb-cv-gdot" cx="${G / 2}" cy="${G / 2}" r="1"></circle></pattern></defs>
      <rect class="wb-cv-bg" x="${BX}" y="${BY}" width="${BW - BX}" height="${BH - BY}" fill="url(#${id}-grid)"></rect>
      ${empty}${origin}${ghosts}
      <g class="wb-cv-wires">${notPub ? '' : cand.bindings.map((b) => (geo.wires[b.id] ? wireSvg(b, geo.wires[b.id], o, st) : '')).join('')}${ghostWires}</g>
      <g class="wb-cv-cards${notPub ? ' is-muted' : ''}">${Object.values(geo.cards).filter((c) => !c.ghost).map((g) => cardSvg(g, o, st)).join('')}${placed.map((p) => ghostCard(p.card, p.x * G, p.y * G, C.card.proposed)).join('')}</g>
      <g class="wb-cv-over">${over}${drawing}${custom}${kindTag}</g>
      ${notPub ? `<g class="wb-cv-np" data-cc-part="absence"><rect x="${BW / 2 - 300}" y="${BH / 2 - 34}" width="600" height="68" rx="14"></rect>${svgIco('gap', BW / 2 - 284, BH / 2 - 10, 20)}<text x="${BW / 2 - 256}" y="${BH / 2 + 5}">${esc(fill(C.canvas.viewpointNone, { viewpoint: C.viewpoints[vp].toLowerCase() }))}</text></g>` : ''}
    </svg>`;
    REG.set(id, { subject, o });
    return svg;
  };
  CC.registry = REG;

  /* ================================================================= outline */
  /**
   * The canvas as a list, with the forms that place, bind and remove (6.8: phones, no script, screen readers). It draws
   * what the canvas draws, in the canvas's words: the facts, a selected card or binding, a card being read, what a
   * simulation lights (lit, badges), a proposal's ghosted changes, and a viewpoint not published.
   * o: {check, checkState, catalog, declarations, readonly, facts, selected, lit, badges, href, resolving: [cardId],
   *     proposal: {record, parts, applied} (as CC.canvas), viewpoint, id}
   */
  CC.outline = (comp, o = {}) => {
    const cand = comp.candidate;
    const id = o.id || `ol-${uid('o')}`;
    const vp = o.viewpoint || 'capabilities';
    const notPub = ['providers', 'workflow', 'orchestration'].includes(vp);
    const bst = CC.bindingStates(comp, { check: o.check, checkState: o.checkState });
    const dst = CC.declStates(comp, { catalog: o.catalog, declarations: o.declarations });
    const resolving = new Set(o.resolving || []);
    const lit = new Set(o.lit || []);
    // a proposal, read the way the canvas reads it: cards it would place, bindings it would add or remove, cards it would move
    const prop = o.proposal ? { rec: o.proposal.record || o.proposal, parts: o.proposal.parts || ['layout', 'meaning'], applied: o.proposal.applied || {} } : null;
    const placed = []; const addBinds = []; const struck = new Set(); const moves = {};
    if (prop) {
      const moveOf = (cardId) => prop.rec.layout.find((m) => m.op === 'move' && m.card === cardId);
      if (prop.parts.includes('meaning') && !prop.applied.meaning) {
        for (const op of prop.rec.meaning) {
          if (op.op === 'place') placed.push({ card: proposedCard(op), at: moveOf(op.card) });
          if (op.op === 'bind') addBinds.push(op);
          if (op.op === 'unbind') struck.add(op.binding);
        }
      }
      if (prop.parts.includes('layout') && !prop.applied.layout) for (const m of prop.rec.layout) if (cand.cards.some((c) => c.id === m.card)) moves[m.card] = m;
    }
    const everyCard = cand.cards.concat(placed.map((p) => p.card));
    const cardOf = (cid) => everyCard.find((c) => c.id === cid);
    const allInputs = cand.cards.filter((c) => !resolving.has(c.id)).flatMap((c) => portsOf(c).ins.map((k) => ({ card: c, k })));
    const form = (intent, body, cls = '') => `<form class="wb-form wb-ol-form ${cls}" method="post" action="#" data-intent="${intent}"><input type="hidden" name="intent" value="${intent}">${body}</form>`;
    const proposed = (icon, text, sub) => `<span class="wb-fact wb-fact-p">${ic(icon, 'wb-i-xs')}${esc(text)}${sub ? ` <small>${esc(sub)}</small>` : ''}</span>`;
    const bindRow = (b, dir) => {
      const other = cardOf(dir === 'out' ? b.to.card : b.from.card);
      const end = dir === 'out' ? b.to : b.from;
      const sel = o.selected === b.id;
      return `<li class="wb-ol-bind${sel ? ' is-selected' : ''}${struck.has(b.id) ? ' is-struck' : ''}"${sel ? ' aria-current="true"' : ''}>${o.facts === false ? '' : CC.factBinding(bst[b.id] || 'unchecked')}${struck.has(b.id) ? proposed('proposal', C.binding.proposedRemove) : ''}<span class="wb-ol-to">${esc(dir === 'out' ? C.outline.to : C.outline.from)} <b>${esc(other ? capName(other.capability) : end.card)}</b> <code>${esc(end.contractId)}</code></span><code class="wb-ol-bid">${esc(b.id)}</code>${o.readonly || dir !== 'out' ? '' : form('unbind', `<input type="hidden" name="binding" value="${esc(b.id)}"><button class="wb-icon-btn wb-sm" type="submit" aria-label="${esc(C.outline.unbind)} ${esc(b.id)}" title="${esc(C.outline.unbind)}">${ic('unbind', 'wb-i-xs')}</button>`, 'wb-inline-form')}</li>`;
    };
    const ghostBindRow = (op, dir) => {
      const other = cardOf(dir === 'out' ? op.to.card : op.from.card);
      const end = dir === 'out' ? op.to : op.from;
      return `<li class="wb-ol-bind is-proposed">${proposed('proposal', C.binding.proposed)}<span class="wb-ol-to">${esc(dir === 'out' ? C.outline.to : C.outline.from)} <b>${esc(other ? capName(other.capability) : end.card)}</b> <code>${esc(end.contractId)}</code></span><code class="wb-ol-bid">${esc(op.binding)}</code></li>`;
    };
    const ports = (c, ghost) => {
      const { ins, outs, others } = portsOf(c);
      const inn = ghost ? [] : cand.bindings.filter((b) => b.to.card === c.id);
      const out = ghost ? [] : cand.bindings.filter((b) => b.from.card === c.id);
      const offer = (k) => (o.readonly || ghost ? '' : form('bind', `<label class="visually-hidden" for="${id}-${c.id}-${esc(k.contractId)}">${esc(C.outline.offer)}</label><select class="wb-ol-select" id="${id}-${c.id}-${esc(k.contractId)}" name="to"><option value="">${esc(C.outline.choose)}</option>${allInputs.filter((x) => x.card.id !== c.id).map((x) => `<option value="${esc(`${x.card.id}:${x.k.role}:${x.k.contractId}`)}">${esc(capName(x.card.capability))} · ${esc(x.k.contractId)}</option>`).join('')}</select><button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${ic('connect', 'wb-i-xs')}${esc(C.outline.bind)}</button>`, 'wb-ol-offer'));
      const group = (list, icon, label, dir) => (list.length ? `<div class="wb-ol-group"><p class="wb-ol-gl">${ic(icon, 'wb-i-xs')}${esc(label)}</p><ul>${list.map((k) => {
        const bs = (dir === 'in' ? inn : out).filter((b) => (dir === 'in' ? b.to : b.from).contractId === k.contractId && (dir === 'in' ? b.to : b.from).role === k.role);
        const gs = addBinds.filter((op) => (dir === 'in' ? op.to : op.from).card === c.id && (dir === 'in' ? op.to : op.from).contractId === k.contractId);
        const rows = bs.map((b) => bindRow(b, dir)).concat(gs.map((op) => ghostBindRow(op, dir)));
        return `<li class="wb-ol-port"><code class="wb-ol-contract">${esc(k.contractId)}</code>${rows.length ? `<ul class="wb-ol-binds">${rows.join('')}</ul>` : `<span class="wb-ol-none">${esc(C.outline.none)}</span>`}${dir === 'out' ? offer(k) : ''}</li>`;
      }).join('')}</ul></div>` : '');
      return `<div class="wb-ol-ports">${group(ins, 'input-mark', C.outline.inputs, 'in')}${group(outs, 'product-mark', C.outline.products, 'out')}
        ${others.length ? `<p class="wb-ol-others">${esc(fill(C.card.moreContracts, { count: others.length }))}: ${others.map((k) => `<code>${esc(k.contractId)}</code> <small>${esc(k.role)}</small>`).join(', ')}</p>` : ''}</div>`;
    };
    const cards = cand.cards.map((c) => {
      const cap = c.capability;
      if (resolving.has(c.id)) {
        // being read: nothing of its declaration yet, as on the canvas
        return `<li class="wb-ol-card is-resolving" id="${id}-${esc(c.id)}" data-wb-card="${esc(c.id)}"><div class="wb-ol-head"><span class="wb-ol-ico">${ic('card', 'wb-i-sm')}</span><div class="wb-ol-name"><b>${esc(C.card.resolving)}</b><code>${esc(cap.capabilityId)}</code><span class="wb-ol-meta"><code class="wb-ol-bid">${esc(c.id)}</code></span></div></div></li>`;
      }
      const pos = (comp.layout.positions || []).find((p) => p.card === c.id);
      const mv = moves[c.id];
      const sel = o.selected === c.id;
      return `<li class="wb-ol-card dc-${dst[c.id]}${lit.has(c.id) ? ' is-lit' : ''}${sel ? ' is-selected' : ''}" id="${id}-${esc(c.id)}" data-wb-card="${esc(c.id)}"${sel ? ' aria-current="true"' : ''}>
        <div class="wb-ol-head">
          <span class="wb-ol-ico">${ic('card', 'wb-i-sm')}</span>
          <div class="wb-ol-name"><b>${esc(capName(cap))}</b><code>${esc(cap.capabilityId)}</code><span class="wb-ol-meta">${ic('revision', 'wb-i-xs')}<code title="${esc(cap.definitionDigest)}">${esc(short(cap.definitionDigest))}</code><span>${esc(cap.scenarioCount === 1 ? C.card.scenario : fill(C.card.scenarios, { count: cap.scenarioCount }))}</span><code class="wb-ol-bid">${esc(c.id)}</code></span></div>
          ${CC.factDecl(dst[c.id])}
          ${mv ? proposed('move', C.card.moved, fill(C.outline.at, { x: mv.x, y: mv.y })) : ''}
          ${o.badges && o.badges[c.id] ? `<span class="wb-fact wb-ol-badge tone-${o.badges[c.id].tone || 'neutral'}">${o.badges[c.id].icon ? ic(o.badges[c.id].icon, 'wb-i-xs') : ''}${esc(o.badges[c.id].text)}</span>` : ''}
          ${o.readonly ? '' : CC.menu({ cls: 'wb-ol-menu', place: 'below-end', summaryCls: 'wb-icon-btn wb-sm', summary: ic('dots', 'wb-i-sm'), label: `${C.outline.title}: ${capName(cap)}`,
            body: `<a class="wb-mi" href="${esc(o.href && o.href.card ? o.href.card(c.id) : CC.href('inspect-capability'))}">${ic('inspector', 'wb-i-sm')}<span class="wb-mi-text">${esc(C.outline.inspect)}</span></a>
              ${form('move', `<p class="wb-mlabel">${esc(C.outline.position)}</p><span class="wb-ol-pos"><label>${esc(C.outline.column)} <input class="wb-minput" type="number" name="x" value="${pos ? pos.x : 1}" min="0"></label><label>${esc(C.outline.row)} <input class="wb-minput" type="number" name="y" value="${pos ? pos.y : 1}" min="0"></label><button class="wb-icon-btn wb-sm" type="submit" aria-label="${esc(C.outline.move)}" title="${esc(C.outline.move)}">${ic('move', 'wb-i-sm')}</button></span>`)}
              ${form('expand', `<button class="wb-mi" type="submit">${ic('expand', 'wb-i-sm')}<span class="wb-mi-text">${esc(C.outline.expand)}</span></button>`)}
              ${dst[c.id] === 'newer' ? form('repin', `<button class="wb-mi" type="submit">${ic('decl-newer', 'wb-i-sm')}<span class="wb-mi-text">${esc(C.declaration.take)}</span></button>`) : ''}
              <div class="wb-msep" role="separator"></div>
              ${form('remove', `<button class="wb-mi wb-mi-danger" type="submit">${ic('trash', 'wb-i-sm')}<span class="wb-mi-text">${esc(C.outline.remove)}</span></button>`)}` })}
        </div>
        ${ports(c, false)}
      </li>`;
    }).join('') + placed.map(({ card: c, at }) => {
      const cap = c.capability;
      const declared = !!DATA.declared(cap.capabilityId);
      return `<li class="wb-ol-card is-proposed" id="${id}-${esc(c.id)}" data-wb-ghost="${esc(c.id)}">
        <div class="wb-ol-head"><span class="wb-ol-ico">${ic('proposal', 'wb-i-sm')}</span>
          <div class="wb-ol-name"><b>${esc(declared ? capName(cap) : cap.capabilityId)}</b><code>${esc(cap.capabilityId)}</code><span class="wb-ol-meta">${declared ? `${ic('revision', 'wb-i-xs')}<code title="${esc(cap.definitionDigest)}">${esc(short(cap.definitionDigest))}</code>` : `<span>${esc(C.card.notDeclared)}</span>`}<code class="wb-ol-bid">${esc(c.id)}</code></span></div>
          ${proposed('proposal', C.card.proposed, at ? fill(C.outline.at, { x: at.x, y: at.y }) : '')}
        </div>
        ${ports(c, true)}
      </li>`;
    }).join('');
    const rows = (o.catalog && o.catalog.state === 'ok' ? o.catalog : DATA.catalog.mon).rows;
    const place = o.readonly ? '' : form('place', `<label class="wb-ol-pl" for="${id}-place">${ic('place', 'wb-i-sm')}<span>${esc(C.outline.place)}<small>${esc(C.outline.placeNote)}</small></span></label><span class="wb-ol-placerow"><select class="wb-ol-select" id="${id}-place" name="capabilityId">${rows.map((r) => `<option value="${esc(r.capabilityId)}">${esc(r.name || r.capabilityId)} · ${esc(r.capabilityId)}</option>`).join('')}</select><button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${ic('plus', 'wb-i-xs')}${esc(C.outline.placeAct)}</button></span>`, 'wb-ol-place');
    const n = cand.cards.length; const nb = cand.bindings.length;
    return `<section class="wb-ol vp-${vp}" id="${id}" aria-labelledby="${id}-h" data-cc-part="frame">
      <header class="wb-ol-top"><h2 id="${id}-h">${ic('outline', 'wb-i-sm')}${esc(C.outline.title)}</h2><span class="wb-ol-counts">${esc(n === 1 ? C.outline.cardsOne : fill(C.outline.cards, { count: n }))} · ${esc(nb === 1 ? C.outline.bindingsOne : fill(C.outline.bindings, { count: nb }))}</span><span class="wb-ol-rev">r${cand.revision} <code title="${esc(cand.digest)}">${esc(short(cand.digest))}</code></span></header>
      ${notPub ? CC.absence({ icon: 'gap', title: fill(C.canvas.viewpointNone, { viewpoint: C.viewpoints[vp].toLowerCase() }), tone: 'warn' }) : ''}
      ${everyCard.length ? `<ol class="wb-ol-cards">${cards}</ol>` : `<p class="wb-ol-empty" data-cc-part="absence">${ic('canvas', 'wb-i-sm')}${esc(C.outline.empty)}</p>`}
      ${place}
    </section>`;
  };

  /* ================================================================ chrome */
  const NAV = {
    conversations: [
      { title: 'Executive financial position', id: 'cc' },
      { title: 'What’s NVDA market price today?' },
      { title: 'Generate a financial performance report for MSFT' },
      { title: 'Plan the reporting flights backfill' },
    ],
    projects: [['GCP integration', 'indigo', 0], ['OV3 Foundry Integration', 'indigo', 2], ['Reporting Flights', 'gold', 0], ['SideFX Website', 'orchid', 0]],
  };
  const railLink = (href, icon, label, current, extra = '') => `<a class="wb-rail-btn" href="${href}" aria-label="${esc(label)}" data-tip="${esc(label)}"${current ? ' aria-current="page"' : ''}>${ic(icon)}${extra}</a>`;
  function accountPop(v) {
    return `<div class="wb-pop-head"><span class="wb-avatar" aria-hidden="true">${esc(initials(v.name))}</span><div><b>${esc(v.name)}</b><span>${v.kind === 'identity' ? 'SideFX session' : 'Admin password'}</span></div></div>
      <button class="wb-mi wb-mi-soon" type="button" aria-disabled="true">${ic('sliders', 'wb-i-sm')}<span class="wb-mi-text">Settings</span><span class="wb-mi-end"><span class="wb-badge-soon">Soon</span></span></button>
      <button class="wb-mi" type="button">${ic('keyboard', 'wb-i-sm')}<span class="wb-mi-text">Keyboard shortcuts</span><span class="wb-mi-end">${keys('Ctrl', '/')}</span></button>
      <a class="wb-mi" href="#">${ic('globe', 'wb-i-sm')}<span class="wb-mi-text">SideFX website</span></a>
      <div class="wb-msep" role="separator"></div><button class="wb-mi" type="button">${ic('logout', 'wb-i-sm')}<span class="wb-mi-text">Sign out</span></button>`;
  }
  const initials = (name) => { const w = String(name).trim().split(/\s+/); return ((w.length > 1 ? [w[0], w[w.length - 1]] : w).map((x) => x[0]).join('') || '?').toUpperCase(); };
  function rail(o) {
    const v = o.viewer || ME;
    return `<nav class="wb-rail" aria-label="Workbench">
      <a class="wb-rail-brand" href="#" aria-label="Workbench: new objective" data-tip="Workbench">${ic('brand')}</a>
      <button class="wb-rail-btn" type="button" aria-controls="wb-side" aria-expanded="${o.sideClosed ? 'false' : 'true'}" aria-label="${o.sideClosed ? 'Open sidebar' : 'Close sidebar'}" data-tip="${o.sideClosed ? 'Open sidebar' : 'Close sidebar'}" data-gx-side>${ic('sidebar')}</button>
      <span class="wb-rail-div" aria-hidden="true"></span>
      ${railLink('#', 'home', 'Workbench', false)}
      ${railLink('#', 'folders', 'Projects · coming soon', false, '<span class="wb-rail-soon" aria-hidden="true"></span>')}
      ${railLink(CC.href('compositions'), 'canvas', C.railTip, true)}
      ${railLink('#', 'hexagons', 'Capability groups · coming soon', false, '<span class="wb-rail-soon" aria-hidden="true"></span>')}
      ${railLink('#', 'network', 'OV3 network', false, `<span class="wb-rail-dot wb-state-${o.network || 'ok'}" aria-hidden="true"></span>`)}
      ${railLink('#', 'archive', 'Archived', false)}
      <span class="wb-rail-sep"></span>
      <button class="wb-rail-btn" type="button" aria-label="Keyboard shortcuts" data-tip="Keyboard shortcuts">${ic('keyboard')}</button>
      <details class="wb-menu wb-account-menu wb-rail-account" data-wb-place="right-end"><summary class="wb-rail-btn" aria-label="Account: ${esc(v.name)}"><span class="wb-avatar" aria-hidden="true">${esc(initials(v.name))}</span></summary><div class="wb-pop">${accountPop(v)}</div></details>
    </nav>`;
  }
  function sidebar(o) {
    const v = o.viewer || ME;
    const conv = (c) => `<div class="wb-conv${c.id && c.id === o.current ? ' wb-current' : ''}"><a class="wb-conv-link" href="#"><span class="wb-conv-title">${esc(c.title)}</span></a><details class="wb-menu wb-conv-menu" data-wb-place="below-end"><summary class="wb-more" aria-label="Options for ${esc(c.title)}">${ic('dots', 'wb-i-sm')}</summary><div class="wb-pop"><button class="wb-mi" type="button">${ic('pencil', 'wb-i-sm')}<span class="wb-mi-text">Rename</span></button><button class="wb-mi" type="button">${ic('pin', 'wb-i-sm')}<span class="wb-mi-text">Pin</span></button><button class="wb-mi" type="button">${ic('archive', 'wb-i-sm')}<span class="wb-mi-text">Archive</span></button></div></details></div>`;
    const sec = (label, body, extra = '') => `<details class="wb-sec" open><summary class="wb-sec-head"><span class="wb-sec-toggle">${esc(label)}${ic('chev-down', 'wb-i-xs')}</span></summary>${extra}<div class="wb-sec-body">${body}</div></details>`;
    const projects = NAV.projects.map(([n, c, k]) => `<div class="wb-proj wb-pc-${c}"><details class="wb-proj-fold"><summary class="wb-proj-toggle" aria-label="Show the conversations in ${esc(n)}">${ic('folder', 'wb-i-sm wb-fold')}${ic('chev-right', 'wb-i-sm wb-chev')}</summary><div class="wb-proj-list"><p class="wb-proj-empty">Drag a conversation here</p></div></details><a class="wb-proj-link" href="#"><span>${esc(n)}</span></a><span class="wb-proj-count"><span aria-hidden="true">${k}</span></span></div>`).join('');
    return `<aside class="wb-side" id="wb-side" aria-label="Sidebar"><div class="wb-side-inner">
      <div class="wb-side-head"><a class="wb-side-brand" href="#">${ic('brand')}<span>Workbench</span></a><span class="wb-side-tag">OV3</span><span class="wb-grow"></span><button class="wb-icon-btn wb-sm wb-only-phone" type="button" aria-label="Close navigation" data-gx-drawer-close>${ic('x', 'wb-i-sm')}</button></div>
      <div class="wb-side-actions"><a class="wb-side-row wb-new" href="#">${ic('compose', 'wb-i-sm')}<span>New objective</span><span class="wb-end">${keys('Ctrl', 'Shift', 'O')}</span></a><button class="wb-side-row" type="button">${ic('search', 'wb-i-sm')}<span>Search</span><span class="wb-end">${keys('Ctrl', 'K')}</span></button></div>
      <nav class="wb-side-dest" aria-label="Workbench destinations"><a class="wb-side-row" href="#">${ic('folders', 'wb-i-sm')}<span>Projects</span><span class="wb-badge-soon wb-end-badge">Soon</span></a><a class="wb-side-row" href="${CC.href('compositions')}" aria-current="page">${ic('canvas', 'wb-i-sm')}<span>${esc(C.rail)}</span></a><a class="wb-side-row" href="#">${ic('network', 'wb-i-sm')}<span>OV3 network</span></a><a class="wb-side-row" href="#">${ic('archive', 'wb-i-sm')}<span>Archived</span></a></nav>
      <nav class="wb-side-scroll" aria-label="Conversations and projects">
        ${sec('Projects', projects, `<a class="wb-sec-add" href="#" aria-label="New project · coming soon" title="New project · coming soon">${ic('plus', 'wb-i-sm')}</a>`)}
        ${sec('Conversations', `<p class="wb-sec-group">Today</p>${NAV.conversations.slice(0, 2).map(conv).join('')}<p class="wb-sec-group">Previous 7 days</p>${NAV.conversations.slice(2).map(conv).join('')}`)}
      </nav>
      <div class="wb-side-foot"><details class="wb-menu wb-account-menu" data-wb-place="above-start"><summary class="wb-account"><span class="wb-avatar" aria-hidden="true">${esc(initials(v.name))}</span><span class="wb-who"><span class="wb-who-name">${esc(v.name)}</span><span class="wb-who-sub">${v.kind === 'identity' ? 'SideFX session' : 'Admin password'}</span></span>${ic('chev-updown', 'wb-i-sm')}</summary><div class="wb-pop">${accountPop(v)}</div></details></div>
    </div></aside>`;
  }
  const NET = { ok: 'Reachable', unavailable: 'Unreachable', unknown: 'Not checked', disabled: 'Off', running: 'Running' };
  const netPill = (state = 'ok') => `<a class="wb-net-pill wb-state-${state}" href="#" title="The SideFX API at the workbench’s last call. Open the OV3 network."><span class="wb-pulse${state === 'running' ? ' wb-busy' : ''}" aria-hidden="true"></span><b>OV3</b><span class="wb-sep" aria-hidden="true"></span><span class="wb-pill-lbl">${NET[state] || state}</span></a>`;
  const crumb = (href, icon, label, cls) => `<a class="wb-crumb${cls ? ` ${cls}` : ''}" href="${href}">${ic(icon, 'wb-i-sm')}<span>${esc(label)}</span></a><span class="wb-crumb-sep" aria-hidden="true">/</span>`;
  const pageTitle = (icon, label) => `<span class="wb-page-title">${ic(icon, 'wb-i-sm')}<span>${esc(label)}</span></span>`;
  CC.crumb = crumb;
  CC.pageTitle = pageTitle;
  /** The top bar's title for a composition, with its menu: rename, duplicate, delete (CD18). */
  CC.compTitle = (title) => `<h1 class="wb-tb-title"><span class="wb-t">${esc(title)}</span></h1>${CC.menu({ cls: 'wb-title-menu', place: 'below-start', summaryCls: 'wb-icon-btn wb-sm wb-title-more', summary: ic('chev-down', 'wb-i-xs'), label: C.menu.label,
    body: `<form class="wb-form wb-mform wb-rename" method="post" action="#" data-intent="rename"><label class="wb-mlabel" for="wb-cc-title">${esc(C.menu.rename)}</label><span class="wb-rename-row"><input class="wb-minput" id="wb-cc-title" name="title" value="${esc(title)}" maxlength="80" autocomplete="off"><button class="wb-icon-btn wb-sm" type="submit" aria-label="${esc(C.menu.save)}" title="${esc(C.menu.save)}">${ic('check', 'wb-i-sm')}</button></span></form>
      <div class="wb-msep" role="separator"></div>
      <form class="wb-form wb-mform" method="post" action="#" data-intent="duplicate"><button class="wb-mi" type="submit">${ic('copy', 'wb-i-sm')}<span class="wb-mi-text">${esc(C.menu.duplicate)}</span></button></form>
      <div class="wb-msep" role="separator"></div>
      <a class="wb-mi wb-mi-danger" href="#">${ic('trash', 'wb-i-sm')}<span class="wb-mi-text">${esc(C.menu.delete)}</span></a>` })}`;

  /** Any workbench page in the live shell (src/views/workbench/shell.js). */
  CC.shell = (o) => `<a class="wb-skip" href="#wb-view">Skip to content</a>
<div class="wb-app${o.sideClosed ? ' wb-side-closed' : ''}" id="wb-app">
  ${rail(o)}${sidebar(o)}
  <button class="wb-scrim" type="button" tabindex="-1" aria-hidden="true" data-gx-drawer-close></button>
  <div class="wb-main${o.panel ? ' wb-reading' : ''}${o.mainCls ? ` ${o.mainCls}` : ''}" data-wb-route="${esc(o.route || 'compose')}">
    <div class="wb-ambient" aria-hidden="true"><div class="wb-orb"></div></div>
    <header class="wb-top" data-cc-part="frame"><div class="wb-tb-left"><button class="wb-icon-btn wb-only-phone" type="button" aria-controls="wb-side" aria-expanded="false" aria-label="Open navigation" data-gx-drawer>${ic('menu')}</button>${o.top || ''}</div><div class="wb-tb-right">${netPill(o.network)}${o.topEnd || ''}</div></header>
    ${o.bar || ''}
    ${o.raw ? o.body : `<div class="wb-view" id="wb-view" tabindex="-1">${o.body || ''}</div>`}
    ${o.dock ? `<div class="wb-dock">${o.dock}</div>` : ''}
    ${o.panel || ''}${o.after || ''}
  </div>
</div>
${o.toast ? CC.toast(o.toast) : ''}${o.overlay || ''}`;

  /** The frame's facts about the composition (6.7): basis, candidate, layout, the last check, cards moved under it. */
  CC.statusStrip = (comp, o = {}) => {
    const cand = comp.candidate;
    const check = o.check === undefined ? comp.check : o.check ? (typeof o.check === 'string' ? DATA.checks[o.check] : o.check) : null;
    const s = C.status;
    const basis = cand.basis
      ? `<a class="wb-cc-sx" href="${CC.href('assembly')}">${ic('derive', 'wb-i-xs')}<span>${esc(fill(s.derived, { name: cand.basis.name, revision: cand.basis.revision }))}</span></a>`
      : `<span class="wb-cc-sx">${ic('pencil', 'wb-i-xs')}<span>${esc(s.draft)}</span></span>`;
    const candTxt = `<span class="wb-cc-sx" title="${esc(cand.digest)}">${ic('meaning', 'wb-i-xs')}<span>${esc(fill(s.candidate, { revision: cand.revision }))}</span><code>${esc(short(cand.digest))}</code>${copyBtn(cand.digest, 'candidate digest')}</span>`;
    const layTxt = `<span class="wb-cc-sx wb-cc-sx-quiet">${ic('layout', 'wb-i-xs')}<span>${esc(fill(s.layout, { revision: comp.layout.revision }))}</span></span>`;
    let chk;
    if (o.checkState === 'not-published' && !check) chk = `<span class="wb-cc-sx" data-cc-part="absence">${ic('gap', 'wb-i-xs')}<span>${esc(s.notPublished)}</span></span>`;
    else if (o.checkState === 'unavailable') chk = `<span class="wb-cc-sx is-warn">${ic('signal-off', 'wb-i-xs')}<span>${esc(s.unavailable)}${check ? ` · ${esc(fill(s.lastRead, { time: utc(check.readAt) }))}` : ''}</span></span>`;
    else if (!check) chk = `<span class="wb-cc-sx">${ic('bind-unchecked', 'wb-i-xs')}<span>${esc(s.unchecked)}</span></span>`;
    else {
      const current = check.candidateDigest === cand.digest;
      chk = `<span class="wb-cc-sx${current ? '' : ' is-stale'}" title="${esc(`answer ${check.answerDigest}`)}">${ic(current ? 'check-ask' : 'stale', 'wb-i-xs')}<span>${fill(esc(s.checked), { time: time(check.readAt) })} · ${esc(whoRead(check.readBy, check.readByName))} · ${esc(current ? fill(s.current, { revision: check.candidateRevision }) : fill(s.stale, { revision: check.candidateRevision, now: cand.revision }))}</span></span>`;
      if (current && o.admissible !== false) chk += `<span class="wb-cc-sx wb-cc-sx-quiet">${esc(check.answer.admissible ? s.admissible : s.notAdmissible)}</span>`;
    }
    const moved = o.moved ? `<span class="wb-cc-sx wb-cc-sx-quiet">${ic('move', 'wb-i-xs')}<span>${esc(o.moved === 1 ? s.movedOne : fill(s.moved, { count: o.moved }))}</span></span>` : '';
    const now = o.checkNow === false || o.readonly ? '' : `<form class="wb-form wb-cc-checknow" method="post" action="#" data-intent="check"><button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit" title="${esc(s.checkNote)}">${ic('refresh', 'wb-i-sm')}${esc(s.checkNow)}</button></form>`;
    return `<div class="wb-cc-status" role="group" aria-label="${esc(s.label)}" data-cc-part="frame">${basis}${candTxt}${layTxt}${chk}${moved}${now}</div>`;
  };
  /** An admitted assembly's facts (CC11), in the status strip's place: read-only, its revision, digest and graph identity. */
  CC.assemblyStrip = (asm) => `<div class="wb-cc-status" role="group" aria-label="${esc(asm.name)}" data-cc-part="declaration"><span class="wb-cc-sx">${ic('assembly', 'wb-i-xs')}<span>Admitted assembly · read-only</span></span><span class="wb-cc-sx" title="${esc(asm.digest)}">${ic('revision', 'wb-i-xs')}<span>Revision ${asm.revision}</span><code>${esc(short(asm.digest))}</code>${copyBtn(asm.digest, 'assembly digest')}</span><span class="wb-cc-sx" title="${esc(asm.graphIdentity)}">${ic('binding', 'wb-i-xs')}<span>Graph identity</span><code>${esc(short(asm.graphIdentity))}</code></span><span class="wb-cc-sx wb-cc-sx-quiet">${ic('clock', 'wb-i-xs')}<span>Read ${time(asm.readAt)} · ${esc(whoRead(asm.readBy, asm.readByName))}</span></span></div>`;
  /** The prototype's Compose screen for each of C1's revisions (the screens of 4–15 that draw it). */
  const COMPOSE_AT = { 0: ['empty'], 1: ['place'], 3: ['inspect-capability'], 4: ['binding-holds'], 5: ['binding-fails'], 6: ['binding-fails', 'applied'], 7: ['inspect-binding'], 8: ['viewpoints', 'capabilities'], 9: ['drift', 'checked'] };
  const keyOf = (comp) => (comp && comp.id ? Object.keys(DATA.compositions).find((k) => DATA.compositions[k].id === comp.id) : undefined);
  /**
   * The Compose mode's link for a composition (the build's /compose/{id}): in the prototype, a compose-group screen drawn
   * at the composition's own revision. C1's story revisions have their screens; any other revision of a sample
   * composition opens the inspector at that moment (#inspect-capability+C1+r2); otherwise the new composition.
   */
  CC.composeHref = (comp) => {
    const key = keyOf(comp);
    if (!key) return CC.href('empty');
    const rev = comp.candidate.revision;
    if (key === 'C1' && COMPOSE_AT[rev]) return CC.href(...COMPOSE_AT[rev]);
    if (key === 'C2') return CC.href('binding-fails', 'authority');
    return DATA.compositions[key].revisions.some((r) => r.revision === rev) ? CC.href('inspect-capability', key, `r${rev}`) : CC.href('empty');
  };
  /** Compose, Simulate, Review: links (6.7). o: {composition (for Compose's link), href: {compose, simulate, review} overrides}. */
  CC.modes = (active = 'compose', o = {}) => {
    const dflt = { compose: o.composition ? CC.composeHref(o.composition) : CC.href('empty'), simulate: CC.href('simulate'), review: CC.href('review') };
    return `<nav class="wbm-tabs wb-cc-modes" aria-label="${esc(C.surface)}" data-cc-part="frame">${[['compose', 'canvas'], ['simulate', 'play'], ['review', 'checklist']].map(([k, icon]) => `<a class="wbm-tab" href="${(o.href && o.href[k]) || dflt[k]}"${k === active ? ' aria-current="page"' : ''}>${ic(icon, 'wb-i-sm')}<span>${esc(C.modes[k])}</span></a>`).join('')}</nav>`;
  };
  CC.toolbar = (o = {}) => {
    const T = C.tools;
    const btn = (icon, label, extra = '') => `<button class="wb-cc-tool" type="button" aria-label="${esc(label)}" title="${esc(label)}"${extra}>${ic(icon, 'wb-i-sm')}</button>`;
    const vp = o.viewpoint || 'capabilities';
    const alt = o.altitude || 'assembly';
    const vpMenu = CC.menu({ cls: 'wb-cc-tmenu', place: 'below-start', summaryCls: 'wb-cc-tool wb-cc-tool-wide', summary: `${ic('viewpoint', 'wb-i-sm')}<span>${esc(C.viewpoints[vp])}</span>${ic('chev-down', 'wb-i-xs')}`, label: T.viewpoint,
      body: `<p class="wb-mlabel">${esc(T.viewpoint)}</p>${Object.keys(C.viewpoints).map((k) => { const np = !['capabilities', 'contracts'].includes(k); return `<a class="wb-mi${k === vp ? ' wb-mi-current' : ''}" href="${CC.href('viewpoints', k)}">${ic(k === vp ? 'check' : 'viewpoint', 'wb-i-sm')}<span class="wb-mi-text">${esc(C.viewpoints[k])}</span>${np ? `<span class="wb-mi-end"><span class="wb-badge-soon">${esc(T.notPublished)}</span></span>` : ''}</a>`; }).join('')}` });
    const altMenu = CC.menu({ cls: 'wb-cc-tmenu', place: 'below-start', summaryCls: 'wb-cc-tool wb-cc-tool-wide', summary: `${ic('altitude', 'wb-i-sm')}<span>${esc(C.altitudes[alt])}</span>${ic('chev-down', 'wb-i-xs')}`, label: T.altitude,
      body: `<p class="wb-mlabel">${esc(T.altitude)}</p>${[['domain', 'domain', true], ['assembly', 'canvas', false], ['circuit', 'stages', false], ['detailed', 'nest', false]].map(([k, icon, np]) => `<a class="wb-mi${k === alt ? ' wb-mi-current' : ''}" href="${CC.href('altitudes')}">${ic(icon, 'wb-i-sm')}<span class="wb-mi-text">${esc(C.altitudes[k])}</span><span class="wb-mi-end">${np ? `<span class="wb-badge-soon">${esc(T.notPublished)}</span>` : k === alt ? `<span class="wb-cc-here">${esc(T.here)}</span>` : ''}</span></a>`).join('')}` });
    const fit = typeof o.zoom !== 'number';
    return `<div class="wb-cc-tools" role="toolbar" aria-label="${esc(T.label)}" data-cc-part="frame">
      <span class="wb-cc-tgroup">${btn('zoom-out', T.zoomOut)}${fit ? '' : `<span class="wb-cc-zoom" title="${esc(T.zoomNote)}">${Math.round(o.zoom * 100)}%</span>`}${btn('zoom-in', T.zoomIn)}<button class="wb-cc-tool${fit ? ' is-on' : ''}" type="button" aria-pressed="${fit ? 'true' : 'false'}" aria-label="${esc(T.fit)}" title="${esc(T.fit)}">${ic('fit', 'wb-i-sm')}</button></span>
      ${o.readonly ? '' : `<span class="wb-cc-tgroup">${btn('arrange', T.arrange)}</span>`}
      <span class="wb-cc-tgroup">${vpMenu}${altMenu}</span>
      ${o.readonly ? '' : `<span class="wb-cc-tgroup">${btn('undo', T.undo, o.undo === false ? ' aria-disabled="true"' : '')}${btn('redo', T.redo, o.redo ? '' : ' aria-disabled="true"')}</span>`}
      <span class="wb-cc-tgroup"><a class="wb-cc-tool wb-cc-tool-wide${o.outline ? ' is-on' : ''}" href="${CC.href('outline')}" aria-pressed="${o.outline ? 'true' : 'false'}">${ic('outline', 'wb-i-sm')}<span>${esc(T.outline)}</span></a></span>
    </div>`;
  };
  /** The catalog panel (6.7): search, sections as the estate answers them, rows with Add; its absences. */
  CC.catalogPanel = (o = {}) => {
    const K = C.catalog;
    const read = o.read || DATA.catalog.mon;
    const shown = read.state === 'unavailable' ? DATA.catalog[read.last] : read;
    const query = o.query !== undefined ? o.query : (shown && shown.query) || '';
    const onCanvas = o.onCanvas || {};
    const head = `<div class="wb-cc-ph"><span class="wb-cc-ph-ico">${ic('catalog', 'wb-i-sm')}</span><div class="wb-cc-ph-t"><h2>${esc(K.title)}</h2><span>${read.state === 'sign-in' ? esc(K.signin) : o.idle ? esc(fill(K.total, { total: shown.total.toLocaleString('en-US') })) : esc(fill(K.count, { count: shown.rows.length, total: shown.total.toLocaleString('en-US') }))}</span></div>${o.close === false ? '' : `<a class="wb-icon-btn wb-sm" href="${esc(o.closeHref || '#')}" aria-label="${esc(K.close)}" title="${esc(K.close)}">${ic('x', 'wb-i-sm')}</a>`}</div>`;
    const search = `<form class="wb-cc-search" role="search" method="get" action="#"><label class="visually-hidden" for="wb-cc-q">${esc(K.search)}</label><span class="wb-field">${ic('search', 'wb-i-xs')}<input id="wb-cc-q" name="q" value="${esc(query)}" placeholder="${esc(K.placeholder)}" maxlength="${DATA.policy.compose.bounds.searchChars}" autocomplete="off"${read.state === 'sign-in' ? ' disabled' : ''}></span></form>`;
    if (read.state === 'sign-in') return `<aside class="wb-cc-panel wb-cc-cat${o.sheet ? ' is-sheet' : ''}" aria-label="${esc(K.title)}" data-cc-panel="catalog">${head}<div class="wb-cc-pb">${search}${CC.absence({ icon: 'key', title: K.signin, text: K.signinText, tone: 'warn', action: `<a class="wb-btn wb-btn-primary wb-btn-sm" href="#">${ic('key', 'wb-i-sm')}${esc(K.signinAct)}</a>` })}</div></aside>`;
    const secs = shown.sections.map((s) => `<a class="wb-cc-sec${o.section === s.namespaceId ? ' is-on' : ''}" href="#"><code>${esc(s.namespaceId)}</code><small>${o.idle ? s.count : shown.rows.filter((r) => r.namespaceId === s.namespaceId).length}</small></a>`).join('');
    const rowHtml = (r) => `<li class="wb-cat-row${onCanvas[r.capabilityId] ? ' is-placed' : ''}${o.highlight === r.capabilityId ? ' is-hi' : ''}" data-wb-row="${esc(r.capabilityId)}" data-cc-part="declaration">
        <span class="wb-cat-grip" aria-hidden="true">${ic('grip', 'wb-i-xs')}</span>
        <div class="wb-cat-head"><b class="wb-cat-name${r.name ? '' : ' is-id'}">${esc(r.name || r.capabilityId)}</b>${r.name ? '' : `<span class="wb-cat-noname">${esc(K.noName)}</span>`}</div>
        <form class="wb-form wb-cat-add" method="post" action="#" data-intent="place"><input type="hidden" name="capabilityId" value="${esc(r.capabilityId)}"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${esc(o.add || CC.href('place'))}" aria-label="${esc(fill(K.addTo, { name: r.name || r.capabilityId }))}">${ic('plus', 'wb-i-xs')}${esc(K.add)}</a></form>
        <div class="wb-cat-body">${r.name ? `<code class="wb-cat-id">${esc(r.capabilityId)}</code>` : ''}
          <p class="wb-cat-promise">${esc(r.promise)}</p>
          <div class="wb-cat-facts"><span><code>${esc(r.namespaceId)}</code></span><span title="${esc(r.definitionDigest)}">${ic('revision', 'wb-i-xs')}<code>${esc(short(r.definitionDigest, 8).replace('sha256:', ''))}</code></span><span>${esc(r.scenarioCount === 1 ? C.card.scenario : fill(C.card.scenarios, { count: r.scenarioCount }))}</span><span class="${r.circuitAvailable ? '' : 'wb-cat-off'}">${ic('stages', 'wb-i-xs')}${esc(r.circuitAvailable ? K.circuit : K.circuitNo)}</span></div>
          ${onCanvas[r.capabilityId] ? `<p class="wb-cat-on">${ic('card', 'wb-i-xs')}${esc(fill(C.remedy.onCanvas, { card: onCanvas[r.capabilityId] }))}</p>` : ''}
        </div>
      </li>`;
    const rows = o.idle
      ? `<div class="wb-cc-idle">${ic('search', 'wb-i-lg')}<b>${esc(fill(K.idle, { total: shown.total.toLocaleString('en-US') }))}</b><span>${esc(K.idleText)}</span></div>`
      : shown.rows.length ? `<ul class="wb-cat-list">${shown.rows.map(rowHtml).join('')}</ul>` : CC.absence({ icon: 'search', title: fill(K.none, { query }), text: K.noneText, tone: 'quiet' });
    const unav = read.state === 'unavailable' ? CC.absence({ icon: 'signal-off', title: K.unavailable, text: `${K.unavailableText} ${fill(K.read, { time: utc(shown.readAt) })}.`, tone: 'warn' }) : '';
    return `<aside class="wb-cc-panel wb-cc-cat${o.sheet ? ' is-sheet' : ''}${read.state === 'unavailable' ? ' is-last-read' : ''}" aria-label="${esc(K.title)}" data-cc-panel="catalog">${head}
      <div class="wb-cc-pb">${search}<div class="wb-cc-secs" aria-label="${esc(K.sections)}"><a class="wb-cc-sec${o.section ? '' : ' is-on'}" href="#">${esc(K.all)}<small>${o.idle ? shown.total : shown.rows.length}</small></a>${secs}</div>
        ${unav}<p class="wb-cc-read">${ic('clock', 'wb-i-xs')}${fill(esc(K.read), { time: time(shown.readAt) })}</p>${rows}
        ${shown.rows.length && !o.idle ? `<p class="wb-cc-hint">${ic('grip', 'wb-i-xs')}${esc(K.drag)}</p>` : ''}</div>
    </aside>`;
  };
  CC.inspector = (o = {}) => `<aside class="wb-cc-panel wb-cc-insp${o.sheet ? ' is-sheet' : ''}" aria-labelledby="wb-insp-h" data-cc-panel="inspector">
      <div class="wb-cc-ph"><span class="wb-cc-ph-ico">${ic(o.icon || 'inspector', 'wb-i-sm')}</span><div class="wb-cc-ph-t"><h2 id="wb-insp-h">${esc(o.title || C.inspector.title)}</h2>${o.kicker ? `<span>${o.kicker}</span>` : ''}</div>${o.close === false ? '' : `<a class="wb-icon-btn wb-sm" href="${esc(o.closeHref || '#')}" aria-label="${esc(C.inspector.close)}" title="${esc(C.inspector.close)}">${ic('x', 'wb-i-sm')}</a>`}</div>
      <div class="wb-cc-pb"${o.scroll ? ` data-cc-scroll-to="${esc(o.scroll)}"` : ''}>${o.body || ''}</div>${o.foot ? `<div class="wb-cc-pf">${o.foot}</div>` : ''}
    </aside>`;
  CC.ov3Panel = (o = {}) => {
    const O = C.ov3;
    const a = o.ask || {};
    const ask = `<form class="wb-cc-ask${a.tooLarge ? ' is-over' : ''}" method="post" action="#" data-intent="ask">
        <label class="wb-cc-ask-l" for="wb-cc-ask-in">${ART.mini}<span>${esc(O.ask)}</span></label>
        <textarea class="wb-cc-ask-in" id="wb-cc-ask-in" name="instruction" rows="2" maxlength="${DATA.policy.ov3.objectiveMaxChars}" placeholder="${esc(O.placeholder)}"${a.disabled ? ' disabled' : ''}>${esc(a.value || '')}</textarea>
        ${a.tooLarge ? `<p class="wb-cc-ask-over" role="alert">${ic('alert', 'wb-i-xs')}<span>${esc(fill(O.tooLarge, a.tooLarge))}</span></p>` : ''}
        <div class="wb-cc-ask-bar"><span class="wb-cc-ask-note">${ic('shield', 'wb-i-xs')}${esc(a.note || O.note)}</span><button class="wb-send" type="submit" aria-label="${esc(O.send)}" title="${esc(O.send)}"${a.disabled || a.tooLarge ? ' disabled' : ''}>${ic('arrow-up', 'wb-i-sm')}</button></div>
      </form>`;
    return `<aside class="wb-cc-panel wb-cc-ov3${o.sheet ? ' is-sheet' : ''}" aria-labelledby="wb-ov3-h" data-cc-panel="ov3">
      <div class="wb-cc-ph"><span class="wb-cc-ph-ico wb-cc-ov3-ico">${o.busy ? ART.miniBusy : ART.mini}</span><div class="wb-cc-ph-t"><h2 id="wb-ov3-h">${esc(O.title)}</h2><span>${esc(O.sub)}</span></div><a class="wb-icon-btn wb-sm" href="#" aria-label="${esc(O.full)}" title="${esc(O.full)}">${ic('external', 'wb-i-sm')}</a>${o.close === false ? '' : `<a class="wb-icon-btn wb-sm" href="${esc(o.closeHref || '#')}" aria-label="${esc(O.close)}" title="${esc(O.close)}">${ic('x', 'wb-i-sm')}</a>`}</div>
      <div class="wb-cc-pb wb-cc-thread"${o.scroll === 'top' ? ' data-cc-scroll="top"' : o.scroll && o.scroll !== 'end' ? ` data-cc-scroll-to="${esc(o.scroll)}"` : ' data-cc-scroll="end"'}>${o.turns || ''}</div>
      <div class="wb-cc-pf">${ask}</div>
    </aside>`;
  };
  const folded = (kind, icon, label, href) => `<a class="wb-cc-fold wb-cc-fold-${kind}" href="${esc(href || '#')}" aria-label="${esc(label)}" title="${esc(label)}">${ic(icon, 'wb-i-sm')}<span>${esc(label)}</span></a>`;
  /** A composition's page (6.7): top bar, status strip and modes, catalog, canvas, inspector and the OV3 panel. */
  CC.page = (o) => {
    const comp = o.composition;
    if (!comp) throw new Error('CC.page needs a composition');
    const mode = o.mode || 'compose';
    // read-only: an assembly (o.readonly), or a Simulate page (nothing is edited while playing): no edits on the canvas,
    // its toolbar or its outline. An assembly also has no catalog, no title menu, no ask and no check.
    const ro = !!(o.readonly || mode === 'simulate');
    const canvasOpts = typeof o.canvas === 'string' || o.doc ? null : { ...(o.canvas || {}) };
    if (canvasOpts && ro) canvasOpts.readonly = true;
    const noSession = !!(o.viewer && o.viewer.kind !== 'identity');
    const cat = o.catalog === true ? CC.catalogPanel({}) : o.catalog && typeof o.catalog === 'object' ? CC.catalogPanel(o.catalog) : o.catalog || '';
    const insp = !o.inspector ? '' : typeof o.inspector === 'string' ? CC.inspector({ body: o.inspector }) : CC.inspector(o.inspector);
    const ov3 = !o.ov3 ? '' : typeof o.ov3 === 'string' ? CC.ov3Panel({ turns: o.ov3 }) : CC.ov3Panel(o.ov3);
    // the phone's sheet: the panel named, or the first open of OV3, the inspector and the catalog; sheet: false for none
    const sheet = o.sheet === false ? null : o.sheet || (ov3 ? 'ov3' : insp ? 'inspector' : cat ? 'catalog' : null);
    const mark = (html, kind) => (html && sheet === kind ? html.replace(/class="wb-cc-panel /, 'class="wb-cc-panel is-sheet ') : html);
    const simO = canvasOpts ? CC.simOutline(comp, canvasOpts) : { lit: [], badges: {}, sim: false };
    const co = canvasOpts || {};
    const outlineOpts = o.doc || o.outline === false ? null : o.outline === 'open' || o.outline === undefined || o.outline === true
      ? { check: co.check, checkState: co.checkState, catalog: co.catalog, declarations: co.declarations, readonly: ro || simO.sim, selected: co.selected, lit: simO.lit.concat(co.lit || []), badges: { ...simO.badges, ...(co.badges || {}) }, href: co.href, facts: simO.sim || co.facts === false ? false : undefined, resolving: co.resolving, proposal: co.proposal, viewpoint: co.viewpoint }
      : o.outline;
    const outlineOpen = o.outline === 'open' && !o.doc;
    const askBtn = o.readonly || ov3 ? '' : noSession ? `<span class="wb-btn wb-btn-ghost wb-btn-sm wb-cc-askbtn" aria-disabled="true" title="${esc(C.catalog.signin)}">${ART.mini}<span>${esc(C.tools.ask)}</span></span>` : `<a class="wb-btn wb-btn-ghost wb-btn-sm wb-cc-askbtn" href="${CC.href('ask')}">${ART.mini}<span>${esc(C.tools.ask)}</span></a>`;
    // a document in the canvas's place (o.doc): shown at every width, with no toolbar and no outline
    const stage = o.doc
      ? `<section class="wb-cc-stage is-doc" aria-label="${esc(o.docLabel || C.canvas.docLabel)}" data-cc-part="frame">${o.banner || ''}<div class="wb-cc-doc">${o.doc}${o.stage || ''}</div></section>`
      : `<section class="wb-cc-stage${outlineOpen ? ' is-outline' : ''}" aria-label="Canvas" data-cc-part="frame">
        ${o.toolbar === false ? '' : `<div class="wb-cc-stagebar">${CC.toolbar({ ...(o.toolbar || {}), readonly: ro, outline: outlineOpen })}${askBtn}</div>`}
        ${o.banner || ''}
        <div class="wb-cc-canvas">${canvasOpts ? CC.canvas(comp, { outlineId: outlineOpts ? 'wb-ol' : undefined, ...canvasOpts }) : o.canvas}${o.stage || ''}</div>
        ${outlineOpts ? `<div class="wb-cc-olwrap">${CC.outline(comp, { id: 'wb-ol', ...outlineOpts })}</div>` : ''}
      </section>`;
    const body = `<div class="wb-cc" id="wb-view" tabindex="-1">
      ${cat ? mark(cat, 'catalog') : ro || o.catalog === null ? '' : folded('cat', 'catalog', C.catalog.open, CC.href('catalog'))}
      ${stage}
      ${insp ? mark(insp, 'inspector') : ''}${ov3 ? mark(ov3, 'ov3') : ''}
    </div>
    <nav class="wb-cc-sheetbar" aria-label="Panels">${ro ? '' : `<a href="${CC.href('catalog')}"${sheet === 'catalog' ? ' aria-current="true"' : ''}>${ic('catalog', 'wb-i-sm')}<span>${esc(C.catalog.title)}</span></a>`}<a href="${CC.href('inspect-capability')}"${sheet === 'inspector' ? ' aria-current="true"' : ''}>${ic('inspector', 'wb-i-sm')}<span>${esc(C.inspector.title)}</span></a>${o.readonly || noSession ? '' : `<a href="${CC.href('ask')}"${sheet === 'ov3' ? ' aria-current="true"' : ''}>${ic('ask', 'wb-i-sm')}<span>${esc(C.ov3.ask)}</span></a>`}</nav>`;
    const top = o.top || `${(o.crumbs || [[CC.href('compositions'), 'canvas', C.rail]]).map(([h, i, l]) => crumb(h, i, l)).join('')}${o.readonly ? `<h1 class="wb-tb-title"><span class="wb-t">${esc(o.title || comp.title)}</span></h1>` : CC.compTitle(o.title || comp.title)}`;
    // the strip's check: the canvas's when the canvas is drawn here; the composition's own otherwise (undefined, not null)
    const bar = `<div class="wb-cc-bar">${o.assembly ? '' : CC.modes(mode, { ...(o.modes || {}), composition: comp })}${o.statusHtml || (o.assembly ? CC.assemblyStrip(o.assembly) : '') || CC.statusStrip(comp, { check: canvasOpts ? canvasOpts.check : undefined, checkState: canvasOpts ? canvasOpts.checkState : undefined, readonly: o.readonly, ...(noSession ? { checkNow: false } : {}), ...(o.status || {}) })}</div>`;
    return CC.shell({ ...o, sideClosed: true, top, bar, body, raw: true, mainCls: `wb-cc-main mode-${mode}${o.doc ? ' has-doc' : ''}${sheet ? ` has-sheet sheet-${sheet}` : ''}`, route: 'compose' });
  };

  /* ===================================================== absence, inference */
  /** An absence the page states (6.4): never a blank, never a healthy default. */
  CC.absence = (o) => `<div class="wb-note wb-note-${o.tone === 'warn' ? 'warn' : o.tone === 'danger' ? 'danger' : 'quiet'} wb-cc-absence" data-cc-part="absence">${ic(o.icon || 'gap', 'wb-i-sm')}<div class="wb-note-body"><p><b>${esc(o.title)}</b></p>${o.text ? `<p class="wb-note-sub">${esc(o.text)}</p>` : ''}${o.action ? `<div class="wb-row wb-cc-absence-act">${o.action}</div>` : ''}</div></div>`;
  /** The estate's finding about a binding: the frame's fact, then the record through its view, then its remedies. */
  CC.finding = (check, bindingId, o = {}) => {
    const k = typeof check === 'string' ? DATA.checks[check] : check;
    const kept = k.answer.bindings.find((b) => b.id === bindingId);
    if (!kept) return CC.absence({ title: C.binding.unchecked, text: C.binding.text.unchecked });
    const rec = kept.findings[0];
    const cand = o.candidateDigest || (o.composition && o.composition.candidate.digest);
    const current = cand ? cand === k.candidateDigest : true;
    const fact = CC.factBinding(current ? { state: 'checked', holds: kept.holds } : { state: 'stale', was: { holds: kept.holds, revision: k.candidateRevision } });
    const strip = `<div class="wb-fd-fact" data-cc-part="frame"><div class="wb-fd-l1">${fact}<span class="wb-fd-by">${ic('finding', 'wb-i-xs')}<b>${esc(C.finding.by)}</b></span></div>
      <div class="wb-fd-l2"><span>${esc(fill(C.finding.forRev, { revision: k.candidateRevision }))}</span><span>${fill(esc(C.finding.read), { time: time(k.readAt), who: esc(whoRead(k.readBy, k.readByName)) })}</span><span class="wb-fd-ans" title="${esc(k.answerDigest)}">${esc(fill(C.finding.answer, { digest: '' }))}<code>${esc(short(k.answerDigest))}</code>${copyBtn(k.answerDigest, 'answer digest')}</span></div></div>`;
    const remedies = rec.remedies && o.remedies !== false ? `<section class="wb-fd-rem" data-cc-part="frame"><h4 class="wb-out-label">${ic('remedy', 'wb-i-xs')}${esc(C.remedy.title)}</h4>${rec.remedies.length ? `<ul>${rec.remedies.map((r) => {
      const kind = CC.codeLabel(rec.contractId, 'remedies', r.kind);
      const onc = o.composition && r.capabilityId ? o.composition.candidate.cards.find((c) => c.capability.capabilityId === r.capabilityId) : null;
      return `<li class="wb-fd-r"><span class="wb-out-chip ${toneClass(kind.tone)}" title="${esc(r.kind)}"><i aria-hidden="true"></i>${esc(kind.label)}</span>
        <div class="wb-fd-rt">${r.capabilityId ? `<b>${esc(CC.name(r.capabilityId))}</b> <code>${esc(r.capabilityId)}</code><small>takes <code>${esc(r.takes)}</code> · produces <code>${esc(r.produces)}</code></small>${onc ? `<small class="wb-fd-on">${ic('card', 'wb-i-xs')}${esc(fill(C.remedy.onCanvas, { card: onc.id }))}</small>` : ''}` : `<code>${esc(r.from)}</code> → <code>${esc(r.to)}</code><small>${r.declared ? 'declared' : 'not declared by the estate'}</small>`}</div>
        ${r.capabilityId ? `<form class="wb-form wb-inline-form" method="post" action="#" data-intent="apply"><input type="hidden" name="remedy" value="${esc(r.id)}"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${esc(o.applyHref || '#')}">${ic('remedy', 'wb-i-xs')}${esc(C.remedy.apply)}</a></form>` : ''}</li>`;
    }).join('')}</ul><p class="wb-fd-note">${esc(C.remedy.note)}</p>` : `<p class="wb-muted">${esc(C.remedy.none)}</p>`}</section>` : '';
    return `<div class="wb-fd${current ? '' : ' is-stale'}" data-cc-part="record">${strip}${CC.view(rec, { id: o.id, tab: o.tab, label: C.finding.by })}${remedies}</div>`;
  };
  /** OV3's frame (CC9): inference, named as OV3's, never in the finding's frame, tone or mark. */
  CC.inference = (o) => `<section class="wb-inf wb-inf-${esc(o.kind || 'explanation')}" aria-label="${esc(o.kind === 'proposal' ? C.inference.proposal : C.inference.explanation)}" data-cc-part="record">
      <header class="wb-inf-h"><span class="wb-inf-ava" aria-hidden="true">${ART.mini}</span><div><b>${ic(o.kind === 'proposal' ? 'proposal' : 'explanation', 'wb-i-xs')}${esc(o.kind === 'proposal' ? C.inference.proposal : C.inference.explanation)}</b><span>${esc(C.inference.by)}${o.at ? ` · ${utc(o.at)}` : ''}</span></div>${o.turn ? `<a class="wb-inf-turn" href="${esc(o.turnHref || '#')}">${ic('chat', 'wb-i-xs')}Its turn</a>` : ''}</header>
      ${o.note === false ? '' : `<p class="wb-inf-note">${esc(o.note || C.inference.notFinding)}</p>`}
      <div class="wb-inf-b">${o.body || ''}</div>
    </section>`;

  /* ============================================================ simulations */
  /** The banner on every frame a simulation draws: its kind, its evidence basis and its own control (CC7). */
  CC.simBanner = (kind, o = {}) => {
    const S2 = C.sim;
    // each control a link (6.8: the walkthrough's steps work without a script): o.hrefs {restart, back, play, pause, forward};
    // o.disabled: drawn, unavailable (aria-disabled, no href), as when the projection is not published
    const H = o.hrefs || {};
    const ctl = (icon, label, href, extra = '') => (o.disabled
      ? `<span class="wb-cc-tool" aria-disabled="true" aria-label="${esc(label)}" title="${esc(label)}">${ic(icon, 'wb-i-sm')}</span>`
      : `<a class="wb-cc-tool" href="${esc(href || '#')}" aria-label="${esc(label)}" title="${esc(label)}"${extra}>${ic(icon, 'wb-i-sm')}</a>`);
    let control = ''; let title = ''; let text = ''; let icon = '';
    if (kind === 'projected') {
      title = S2.walkthrough; text = S2.projectedText; icon = 'walkthrough';
      control = `<span class="wb-sim-ctl"${o.disabled ? ' aria-disabled="true"' : ''}>${ctl('restart', S2.restart, H.restart)}${ctl('step-back', S2.back, H.back)}${ctl(o.playing ? 'pause' : 'play', o.playing ? S2.pause : S2.play, o.playing ? H.pause : H.play, ' data-gx-play')}${ctl('step-fwd', S2.forward, H.forward)}${o.step ? `<span class="wb-sim-step">${esc(fill(S2.step, { n: o.step, count: o.of || o.step }))}</span>` : ''}</span>`;
    } else if (kind === 'fixtures') {
      title = S2.fixtureTest; text = S2.fixturesText; icon = 'fixture';
      control = o.control !== undefined ? o.control : o.run ? `<span class="wb-sim-run">${ic('receipt', 'wb-i-xs')}Run <code>${esc(short(o.run, 8))}</code></span>` : o.disabled ? `<span class="wb-btn wb-btn-ghost wb-btn-sm" aria-disabled="true">${ic('fixture', 'wb-i-sm')}${esc(S2.approve)}</span>` : `<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${esc(H.approve || CC.href('fixture-approve'))}">${ic('fixture', 'wb-i-sm')}${esc(S2.approve)}</a>`;
    } else {
      title = S2.replay; text = S2.replayedText; icon = 'replay';
      control = o.control !== undefined ? o.control : `${o.runTitle ? `<span class="wb-sim-run">${ic('history', 'wb-i-xs')}${esc(o.runTitle)}</span>` : ''}${o.disabled ? `<span class="wb-btn wb-btn-ghost wb-btn-sm" aria-disabled="true">${ic('replay', 'wb-i-sm')}${esc(S2.choose)}</span>` : `<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${esc(H.choose || '#')}">${ic('replay', 'wb-i-sm')}${esc(S2.choose)}</a>`}`;
    }
    return `<div class="wb-sim wb-sim-${kind}" role="status" data-cc-part="frame"><span class="wb-sim-ico">${ic(icon, 'wb-i-sm')}</span><div class="wb-sim-t"><b>${esc(title)}</b>${CC.factSim(kind)}<span>${esc(o.note || text)}</span><small>${esc(S2.basis[kind])}${o.basis ? ` · ${esc(o.basis)}` : ''}</small></div>${control}</div>`;
  };

  /* ========================================================= live components */
  CC.menu = (m) => `<details class="wb-menu${m.cls ? ` ${m.cls}` : ''}" data-wb-place="${m.place || 'below-start'}"><summary class="${m.summaryCls}"${m.label ? ` aria-label="${esc(m.label)}"` : ''}>${m.summary}</summary><div class="wb-pop${m.popCls ? ` ${m.popCls}` : ''}">${m.body}</div></details>`;
  CC.mi = (icon, label, o = {}) => {
    const inner = `${ic(icon, 'wb-i-sm')}<span class="wb-mi-text">${esc(label)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span>${o.end ? `<span class="wb-mi-end">${o.end}</span>` : o.soon ? '<span class="wb-mi-end"><span class="wb-badge-soon">Soon</span></span>' : ''}`;
    const cls = `wb-mi${o.danger ? ' wb-mi-danger' : ''}${o.soon ? ' wb-mi-soon' : ''}${o.current ? ' wb-mi-current' : ''}`;
    return o.href ? `<a class="${cls}" href="${esc(o.href)}">${inner}</a>` : `<button class="${cls}" type="button"${o.soon ? ' aria-disabled="true"' : ''}>${inner}</button>`;
  };
  const PILL = { ready: ['wb-pill-ready', 'clock', 'Needs approval'], admitting: ['wb-pill-running', null, 'Starting'], running: ['wb-pill-running', null, 'Running'], completed: ['wb-pill-done', 'check', 'Completed'], failed: ['wb-pill-failed', 'x', 'Failed'], refused: ['wb-pill-failed', 'x', 'Refused'], uncertain: ['wb-pill-warn', 'alert', 'Unconfirmed'], cancelled: ['wb-pill-quiet', 'stop', 'Cancelled'], superseded: ['wb-pill-quiet', 'refresh', 'Replaced'] };
  CC.phasePill = (phase, label) => { const [cls, icon, word] = PILL[phase] || ['wb-pill-quiet', null, phase]; const busy = phase === 'admitting' || phase === 'running'; return `<span class="wb-pill ${cls}">${busy ? '<span class="wb-pulse wb-busy" aria-hidden="true"></span>' : icon ? ic(icon, 'wb-i-xs') : ''}${esc(label || word)}</span>`; };
  CC.turnUser = (text, at, o = {}) => `<div class="wb-msg-user"><div class="wb-bubble">${esc(text)}</div><div class="wb-meta-chips">${o.chip || ''}<span class="wb-mchip">${ic('clock', 'wb-i-xs')}${time(at)}</span></div></div>`;
  CC.turnNet = (at, inner, o = {}) => `<div class="wb-msg-net"><div class="wb-net-ava" aria-hidden="true">${o.busy ? ART.miniBusy : ART.mini}</div><div class="wb-net-body"><div class="wb-msg-head"><b>${esc(o.head || 'OV3 network')}</b><span>${time(at)}</span></div>${inner}</div></div>`;
  CC.turn = (inner, phase = 'completed', id) => `<article class="wb-turn" data-wb-phase="${esc(phase)}"${id ? ` id="${esc(id)}"` : ''}>${inner}</article>`;
  /**
   * The approval card (src/views/workbench/turns.js, actions.js): an objective ("Proposed workplan") or a declared
   * action ("Approve this action"): exactly what runs, as whom. o.refused {status, code} draws the refused state.
   */
  CC.approval = (o = {}) => {
    const id = o.id || uid('ap');
    const viewer = o.viewer || ME;
    const action = o.kind === 'action';
    const sess = `<div class="wb-plan-block"><p class="wb-plan-h">Runs as</p><p class="wb-plan-row">${ic('lock', 'wb-i-sm')}<span>${esc(viewer.kind === 'identity' ? viewer.name : 'You, with your SideFX session')}</span></p><p class="wb-plan-row wb-muted">SideFX session</p></div>`;
    const blocks = action
      ? `<div class="wb-plan-block wb-span2"><p class="wb-plan-h">What runs</p>${o.action.name ? `<div class="wb-svc-mark"><b>${esc(o.action.name)}</b></div>` : ''}<p class="wb-plan-row">${ic('hexagons', 'wb-i-sm')}<code>${esc(o.action.capabilityId)}</code></p></div>
        <div class="wb-plan-block wb-span2"><p class="wb-plan-h">Exactly this input</p>${o.action.payload.length ? `<dl class="wb-payload">${o.action.payload.map((p) => `<div><dt><code>${esc(p.name)}</code></dt><dd><code>${esc(p.value)}</code></dd></div>`).join('')}</dl>` : '<p class="wb-plan-row wb-muted">It takes no input.</p>'}</div>
        ${o.about ? `<div class="wb-plan-block"><p class="wb-plan-h">About</p><p class="wb-plan-row">${ic('link', 'wb-i-sm')}<a href="${esc(o.about.href || '#')}">${esc(o.about.label)}</a></p></div>` : ''}${sess}`
      : `<div class="wb-plan-block wb-span2"><p class="wb-plan-h">Objective</p><p class="wb-plan-objective">${esc(o.objective)}</p></div>
        <div class="wb-plan-block"><p class="wb-plan-h">Objective entry</p><p class="wb-plan-row">${ic('network', 'wb-i-sm')}<code>${esc(DATA.policy.ov3.capability)}</code></p><p class="wb-plan-row wb-muted">${esc(DATA.policy.ov3.namespace)}</p></div>${sess}`;
    const acts = o.refused
      ? `<div class="wb-note wb-note-danger wb-cc-refused">${ic('x', 'wb-i-sm')}<div class="wb-note-body"><p>The estate refused this approval. Nothing ran.</p><p class="wb-note-sub"><code>status ${esc(o.refused.status)}</code> <code>code ${esc(o.refused.code)}</code></p></div></div>`
      : o.waiting ? `<p class="wb-approve-waiting">${ic('clock', 'wb-i-xs')}Waiting for approval</p>`
      : `<div class="wb-approve-actions">${o.blocked ? `<p class="wb-approve-blocked">${ic('lock', 'wb-i-xs')}<span>${esc(o.blocked)}</span></p>` : `<form class="wb-form wb-inline-form" method="post" action="#" data-intent="${action ? 'action' : 'approve'}"><a class="wb-btn wb-btn-accent" href="${esc(o.approveHref || '#')}">${ic('play', 'wb-i-sm')}Approve and run</a></form>`}
          ${action ? '' : `<a class="wb-btn wb-btn-ghost" href="#">${ic('pencil', 'wb-i-sm')}Edit</a>`}<form class="wb-form wb-inline-form" method="post" action="#" data-intent="cancel"><button class="wb-btn wb-btn-quiet" type="submit">Cancel</button></form>
          <span class="wb-approve-note">${ic('shield', 'wb-i-xs')}${action ? 'One run, as you' : 'Nothing runs until you approve'}</span></div>`;
    return `<section class="wb-approve${action ? ' wb-approve-cont' : ''}" aria-labelledby="${id}" data-cc-part="frame">
      <div class="wb-approve-head"><span class="wb-ah-ico">${ic(action ? 'bolt' : 'route', 'wb-i-sm')}</span><div class="wb-ah-txt"><b id="${id}">${action ? 'Approve this action' : 'Proposed workplan'}</b><span>Nothing runs until you approve it</span></div>${CC.phasePill(o.refused ? 'refused' : 'ready')}</div>
      <div class="wb-plan-grid">${blocks}</div>${acts}
    </section>`;
  };
  const STEP = { pending: ['is-next', null], running: ['is-now', null], done: ['is-done', 'check'], failed: ['is-fail', 'x'], unknown: ['is-unknown', null] };
  const STEP_WORDS = { pending: 'Not started', running: 'Running', done: 'Done', failed: 'Failed', unknown: 'Unknown: the run’s events stopped saying' };
  CC.routeList = (steps) => `<ol class="wb-route" aria-label="The run, step by step">${steps.map((s, i) => {
    const [cls, node] = STEP[s.state] || STEP.unknown;
    const took = between(s.startedAt, s.endedAt);
    return `<li class="wb-rs ${cls}"><span class="wb-rs-node" aria-hidden="true">${node ? ic(node, 'wb-i-xs') : s.state === 'unknown' ? '?' : i + 1}</span><div class="wb-rs-main"><span class="wb-rs-t">${esc(s.label)}</span>${s.capability && s.capability !== s.label ? `<span class="wb-rs-cap">${esc(s.capability)}</span>` : ''}${s.message ? `<span class="wb-rs-sub">${esc(s.message)}</span>` : ''}${s.state === 'failed' || s.state === 'unknown' ? `<span class="wb-rs-state">${esc(STEP_WORDS[s.state])}</span>` : `<span class="visually-hidden">${esc(STEP_WORDS[s.state] || s.state)}</span>`}</div><span class="wb-rs-time">${took !== null ? (took < 10 ? `${took.toFixed(1)}s` : dur(took)) : s.startedAt ? esc(utc(s.startedAt)) : ''}</span></li>`;
  }).join('')}</ol>`;
  CC.keptList = (kept, title = 'Kept') => `<div class="wb-kept"><span class="wb-eyebrow">${esc(title)}</span>${kept.map((k) => `<div class="wb-kept-row">${ic('check-circle', 'wb-i-xs')}<span>${esc(k.label)}</span><code title="${esc(k.digest)}">${esc(short(k.digest))}</code><span class="wb-muted">${time(k.at)}</span></div>`).join('')}</div>`;
  /** The running card or the finished run card (src/views/workbench/turns.js runLive and runResult). */
  CC.runCard = (o = {}) => {
    const live = o.phase === 'running' || o.phase === 'admitting';
    const failed = o.phase === 'failed';
    const head = `<div class="wb-run-head"><span class="wb-run-ico">${ic(o.icon || 'network', 'wb-i-sm')}</span><div class="wb-run-ttl"><b>${esc(o.title || (live ? 'OV3 is pursuing the objective' : failed ? 'Run failed' : 'Run completed'))}</b><span class="wb-run-id">${esc(o.runId || '')}</span></div>${CC.phasePill(o.phase || 'completed')}${o.elapsed ? `<span class="wb-run-elapsed" title="${live ? 'Elapsed' : 'Duration'}">${esc(o.elapsed)}</span>` : ''}</div>`;
    const obs = live && o.observation !== false ? `<div class="wb-live"><span class="wb-pulse wb-busy" aria-hidden="true"></span><b>Following the run’s events</b>${o.lastEvent ? `<span>Last event ${time(o.lastEvent)}</span>` : ''}<span>Each step shows its state as the run’s events say it.</span></div>` : '';
    const steps = o.steps && o.steps.length ? (live ? CC.routeList(o.steps) : `<details class="wb-run-more"${o.open ? ' open' : ''}><summary class="wb-run-sum"><span>Steps</span><span class="wb-count">${o.steps.length}</span>${ic('chev-down', 'wb-i-xs wb-run-chev')}</summary>${CC.routeList(o.steps)}</details>`) : '';
    const kept = o.kept && o.kept.length ? CC.keptList(o.kept, live ? 'Kept so far' : 'Kept') : '';
    const badges = o.badges ? `<div class="wb-badges">${o.badges.map(([l, v]) => `<span class="wb-badge"><small>${esc(l)}</small><code>${esc(v)}</code></span>`).join('')}</div>` : '';
    const facts = live ? `<div class="wb-run-facts"><span class="wb-fact">Run state <code>${esc(o.runState || 'running')}</code></span>${o.approvedAt ? `<span class="wb-fact">${ic('check-circle', 'wb-i-xs')}Approved ${time(o.approvedAt)}</span>` : ''}</div>` : '';
    const foot = live ? `<div class="wb-run-foot">${o.runId ? `<span class="wb-rc">${ic('receipt', 'wb-i-xs')}Run <code>${esc(o.runId)}</code>${copyBtn(o.runId, 'Run')}</span>` : ''}<form class="wb-form wb-run-check" method="get" action="#"><button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${ic('refresh', 'wb-i-sm')}Check now</button><span class="wb-muted">A read: it runs nothing</span></form></div>` : o.foot ? `<div class="wb-run-foot">${o.foot.map(([l, v]) => `<span>${esc(l)} <b>${esc(v)}</b></span>`).join('')}</div>` : '';
    return `<section class="wb-run ${live ? 'wb-run-live' : failed ? 'wb-run-failed' : 'wb-run-done'}" aria-label="Run details" data-cc-part="frame">${head}${live ? '<div class="wb-run-track" aria-hidden="true"><i></i></div>' : ''}${obs}${facts}${badges}${steps}${kept}${o.extra || ''}${foot}</section>`;
  };
  CC.receipts = (items) => `<div class="wb-receipts" aria-label="Receipts">${items.map(([icon, label, value, full]) => `<span class="wb-rc"${full ? ` title="${esc(full)}"` : ''}>${ic(icon, 'wb-i-xs')}${esc(label)}${value ? ` <code>${esc(value)}</code>` : ''}${full ? copyBtn(full, label) : ''}</span>`).join('')}</div>`;
  CC.resultTile = (o = {}) => `<div class="wb-result${o.state === 'partial' ? ' is-partial' : o.state === 'off' ? ' is-off' : ''}" role="group"><span class="wb-result-ico" aria-hidden="true">${ic(o.icon || 'page')}</span><div><p class="wb-result-t">${esc(o.title || 'The review')}</p><div class="wb-result-m">${(o.facts || []).map(([icon, t]) => `<span>${icon ? ic(icon, 'wb-i-xs') : ''}${esc(t)}</span>`).join('')}</div>${o.actions ? `<div class="wb-result-a">${o.actions}</div>` : ''}</div></div>`;
  CC.note = (tone, icon, body) => `<div class="wb-note wb-note-${tone}">${ic(icon, 'wb-i-sm')}<div class="wb-note-body">${body}</div></div>`;
  /** A toast, with Undo for a change that can be undone (src/views/workbench/shell.js). */
  CC.toast = (t) => `<div class="wb-toasts"><div class="wb-toast wb-tone-${t.tone || 'ok'}" role="${t.tone === 'ok' || !t.tone ? 'status' : 'alert'}">${ic(t.tone === 'warn' ? 'info' : t.tone === 'error' ? 'alert' : 'check-circle', 'wb-i-sm wb-toast-i')}<span class="wb-toast-tx">${esc(t.text)}</span>${t.undo ? `<form class="wb-form wb-toast-undo" method="post" action="#" data-intent="undo" data-undo><button class="wb-toast-act" type="submit">${ic('undo', 'wb-i-xs')}Undo</button></form>` : ''}<a class="wb-toast-x" href="#" aria-label="Dismiss" title="Dismiss">${ic('x', 'wb-i-xs')}</a></div></div>`;
  /** A sheet (phones): a titled panel from the bottom. */
  CC.sheet = (title, body, o = {}) => `<section class="wb-cc-sheet${o.cls ? ` ${o.cls}` : ''}" aria-label="${esc(title)}"><div class="wb-cc-sheet-grab" aria-hidden="true"></div><header class="wb-cc-sheet-h"><b>${esc(title)}</b><a class="wb-icon-btn wb-sm" href="${esc(o.closeHref || '#')}" aria-label="Close">${ic('x', 'wb-i-sm')}</a></header><div class="wb-cc-sheet-b">${body}</div></section>`;

  /* ============================================================= story helpers */
  /** What an ask is about, in the candidate's own identifiers (data, never a screen's words). */
  function subjectText(cand, subject) {
    if (!subject) return C.ask.whole;
    if (typeof subject === 'string') return subject;
    if (subject.binding) {
      const b = cand.bindings.find((x) => x.id === subject.binding);
      return b ? fill(C.ask.binding, { id: b.id, from: `${b.from.card} ${b.from.contractId}`, to: `${b.to.card} ${b.to.contractId}` }) : fill(C.ask.binding, { id: subject.binding, from: '?', to: '?' });
    }
    if (subject.card) {
      const c = cand.cards.find((x) => x.id === subject.card);
      return fill(C.ask.card, { id: subject.card, capability: c ? c.capability.capabilityId : '?' });
    }
    return C.ask.whole;
  }
  const canon = (cand) => ({ revision: cand.revision, digest: cand.digest, cards: cand.cards.map((c) => ({ id: c.id, capabilityId: c.capability.capabilityId, namespaceId: c.capability.namespaceId, definitionDigest: c.capability.definitionDigest, contracts: c.contracts })), bindings: cand.bindings });
  /**
   * The objective an ask composes (CD9): the frame's template, the candidate whole, what the ask is about and the
   * instruction; and whether it fits. subject: {binding: 'b5'} | {card: 'c2'} | a string; none: the whole candidate.
   */
  CC.composeObjective = (comp, instruction, subject) => {
    const cand = comp.candidate;
    const text = fill(C.ask.template, { contract: DATA.policy.compose.proposal, title: comp.title, revision: cand.revision, digest: cand.digest, candidate: JSON.stringify(canon(cand)), subject: subjectText(cand, subject), instruction });
    const max = DATA.policy.ov3.objectiveMaxChars;
    return { text, chars: text.length, max, over: Math.max(0, text.length - max) };
  };
  /** The structural difference of two candidates, by identity: no verdict (CC11). */
  CC.diff = (a, b) => {
    const byId = (cs) => Object.fromEntries(cs.map((c) => [c.id, c]));
    const A = byId(a.cards); const B = byId(b.cards);
    const endKey = (x) => `${x.from.card}:${x.from.contractId}>${x.to.card}:${x.to.contractId}`;
    const AB = new Map(a.bindings.map((x) => [endKey(x), x])); const BB = new Map(b.bindings.map((x) => [endKey(x), x]));
    return {
      cards: {
        added: b.cards.filter((c) => !A[c.id]),
        removed: a.cards.filter((c) => !B[c.id]),
        repinned: b.cards.filter((c) => A[c.id] && A[c.id].capability.definitionDigest !== c.capability.definitionDigest).map((c) => ({ card: c, from: A[c.id].capability.definitionDigest, to: c.capability.definitionDigest })),
      },
      bindings: { added: [...BB.entries()].filter(([k]) => !AB.has(k)).map(([, v]) => v), removed: [...AB.entries()].filter(([k]) => !BB.has(k)).map(([, v]) => v) },
    };
  };
  /**
   * A fixture run followed card by card (screen 19): each card's state as the run's events name it, and for a finished
   * card its verdict, labeled and toned through the fixture result's view (the map its table uses for /verdict).
   * @returns {{[cardId]: {state: 'done'|'running'|'waiting', label, tone}}}
   */
  CC.fixtureVerdicts = (run, at) => {
    const n = at === undefined || at === 'end' ? run.steps.length : at;
    const view = DATA.views[run.result.contractId];
    const tbl = view && view.blocks.find((b) => b.primitive === 'table' && b.columns.some((c) => c.value.pointer === '/verdict'));
    const vmap = tbl ? tbl.columns.find((c) => c.value.pointer === '/verdict').value.map : null;
    const out = {};
    run.steps.forEach((s, i) => {
      if (i < n) {
        const r = run.result.results.find((x) => x.card === s.card);
        const lab = r ? CC.codeLabel(run.result.contractId, vmap, r.verdict) : { label: s.state, tone: 'neutral' };
        out[s.card] = { state: 'done', label: lab.label, tone: lab.tone };
      } else out[s.card] = i === n ? { state: 'running', label: C.sim.running, tone: 'neutral' } : { state: 'waiting', label: C.sim.waiting, tone: 'neutral' };
    });
    return out;
  };
  /** What a simulation lights, for the outline (phones draw the outline in the canvas's place). */
  CC.simOutline = (comp, o = {}) => {
    const lit = []; const badges = {};
    if (o.walkthrough) {
      const at = o.walkthrough.step || 1;
      for (const s of o.walkthrough.projection.steps) for (const cid of s.cards) { badges[cid] = { text: fill(C.sim.step, { n: s.order, count: o.walkthrough.projection.steps.length }), icon: 'walkthrough' }; if (s.order === at) lit.push(cid); }
    }
    if (o.fixture) for (const [cid, v] of Object.entries(CC.fixtureVerdicts(o.fixture.run, o.fixture.at))) badges[cid] = { text: v.label, tone: v.state === 'done' ? v.tone : 'neutral', icon: 'fixture' };
    if (o.replay) {
      const upTo = o.replay.step === undefined || o.replay.step === 'end' ? Infinity : o.replay.step;
      for (const { step, card } of CC.replayMatch(o.replay.run, comp).matched) if (step.order <= upTo) { lit.push(card); badges[card] = { text: fill(C.sim.kept, { n: step.order }), icon: 'replay' }; }
    }
    return { lit, badges, sim: !!(o.walkthrough || o.fixture || o.replay) };
  };
  /** Which kept steps name a capability on the canvas (screen 20), and which have no card here. */
  CC.replayMatch = (run, comp) => {
    const matched = []; const unmatched = [];
    for (const step of run.kept) {
      const cards = comp.candidate.cards.filter((c) => c.capability.capabilityId === step.capabilityId && c.capability.namespaceId === step.namespaceId);
      if (cards.length) cards.forEach((c) => matched.push({ step, card: c.id })); else unmatched.push(step);
    }
    return { matched, unmatched };
  };
  /** An admitted assembly as a canvas subject: its circuits as cards, arranged by rank (it has no layout of its own). */
  CC.assemblySubject = (asm) => {
    const src = DATA.compositions.C1;
    const cards = asm.circuits.map((id) => DATA.clone(id === 'c2' ? src.cards['c2@r9'] : src.cards[id]));
    const bindings = asm.bindings.map((id) => DATA.clone(src.bindings[id]));
    const candidate = { revision: asm.revision, digest: asm.digest, cards, bindings };
    return { name: asm.name, revision: asm.revision, title: `${asm.name} r${asm.revision}`, candidate, layout: { revision: 0, positions: CC.arrange(candidate), expanded: [] } };
  };
  CC.portsOf = portsOf;
  CC.capName = capName;
  CC.whoRead = whoRead;

  /* ==================================================================== boot */
  CC.boot = () => {
    const extra = Object.entries(EXTRA).map(([n, b]) => `<symbol id="i-${n}" viewBox="0 0 24 24">${b}</symbol>`).join('');
    document.body.insertAdjacentHTML('afterbegin', ART.sprite.replace(/<\/svg>\s*$/, `${extra}</svg>`));
    window.addEventListener('hashchange', render);
    document.addEventListener('click', (e) => {
      const t = e.target;
      const copy = t.closest('[data-copy]');
      if (copy) { e.preventDefault(); const done = () => { copy.classList.add('is-copied'); setTimeout(() => copy.classList.remove('is-copied'), 1400); }; try { navigator.clipboard.writeText(copy.dataset.copy).then(done, done); } catch (_) { done(); } return; }
      if (DRAG.moved) { e.preventDefault(); DRAG.moved = false; return; }
      if (t.closest('[data-gx-side]')) { document.getElementById('wb-app')?.classList.toggle('wb-side-closed'); return; }
      if (t.closest('[data-gx-drawer]')) { document.getElementById('wb-app')?.classList.add('wb-drawer-open'); return; }
      if (t.closest('[data-gx-drawer-close]')) { document.getElementById('wb-app')?.classList.remove('wb-drawer-open'); return; }
      const a = t.closest('a[href="#"]');
      if (a) { e.preventDefault(); return; }
      // the skip link targets an element, not a screen: focus it without routing
      const skip = t.closest('a[href^="#wb-"]');
      if (skip) { e.preventDefault(); document.getElementById(skip.getAttribute('href').slice(1))?.focus(); }
    });
    document.addEventListener('submit', (e) => e.preventDefault());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.getElementById('wb-app')?.classList.remove('wb-drawer-open'); });
    // The prototype's drag: a card follows the pointer, snapped to the grid, drawn by the same renderer (the build's
    // script submits the card's move form; "the script builds no markup", 7.7).
    document.addEventListener('pointerdown', (e) => {
      const card = e.target.closest('.wb-cv-card[data-wb-card]');
      const svg = card && card.closest('svg[data-cc-canvas]');
      if (!svg || svg.classList.contains('is-readonly') || e.button !== 0) return;
      const reg = REG.get(svg.getAttribute('data-cc-canvas'));
      if (!reg || reg.o.walkthrough || reg.o.fixture || reg.o.replay || reg.o.proposal) return;
      const pos = reg.subject.layout.positions.find((p) => p.card === card.getAttribute('data-wb-card'));
      if (!pos) return;
      const m = svg.getScreenCTM();
      Object.assign(DRAG, { id: svg.getAttribute('data-cc-canvas'), card: pos.card, x0: e.clientX, y0: e.clientY, gx: pos.x, gy: pos.y, scale: m ? m.a : 1, live: false, moved: false });
    });
    document.addEventListener('pointermove', (e) => {
      if (!DRAG.id) return;
      const dx = e.clientX - DRAG.x0; const dy = e.clientY - DRAG.y0;
      if (!DRAG.live && Math.hypot(dx, dy) < 5) return;
      DRAG.live = true;
      const reg = REG.get(DRAG.id); const G = grid();
      const x = Math.max(0, Math.round(DRAG.gx + dx / DRAG.scale / G)); const y = Math.max(0, Math.round(DRAG.gy + dy / DRAG.scale / G));
      if (DRAG.at && DRAG.at[0] === x && DRAG.at[1] === y) return;
      DRAG.at = [x, y];
      swap(DRAG.id, { ...reg.o, id: DRAG.id, dragged: { card: DRAG.card, x, y } });
    });
    document.addEventListener('pointerup', () => {
      if (!DRAG.id) return;
      if (DRAG.live && DRAG.at) {
        const reg = REG.get(DRAG.id);
        const p = reg.subject.layout.positions.find((q) => q.card === DRAG.card);
        p.x = DRAG.at[0]; p.y = DRAG.at[1];
        reg.subject.layout.revision += 1;
        swap(DRAG.id, { ...reg.o, id: DRAG.id, dragged: undefined });
        DRAG.moved = true;
      }
      Object.assign(DRAG, { id: null, at: null, live: false });
    });
    render();
  };
  const DRAG = { id: null };
  function swap(id, o) {
    const old = document.querySelector(`svg[data-cc-canvas="${id}"]`);
    const reg = REG.get(id);
    if (!old || !reg) return;
    old.outerHTML = CC.canvas(reg.subject, o);
    REG.set(id, { subject: reg.subject, o: { ...o, dragged: undefined } });
  }
})();
