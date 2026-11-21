/* Estate engineering controller (design draft, never ships). The page of the Capability Composer's Spatial view: the bar, the
 * journey, the viewport with its tools, the inspector's three questions, OV3's panel, the review, the ledger, the player and
 * the outline, all drawn over the scene that estate-renderer.js draws. It holds no word and no color of its own: a word is read
 * with T and its key from the catalog's words or the page's, a value from the data is marked data-ee-value, a color comes from the
 * renderer (the palette) or the Workbench's tokens. Nothing here changes the estate: a gesture changes the working model of this
 * page, and the ledger says whether the layout or the meaning moved.
 *
 *   <script src="estate-data-<page>.js"></script> <script src="estate-renderer.js"></script> <script src="estate.js"></script>
 *   Page address: ?state=<id> (the opening state), ?still=1 (no motion, every light on), ?embed=1 (no journey), #outline.
 *   window.SFXEstateView = { ready, renderer, state() }
 * Plain ES2020; no dependency. */
(() => {
'use strict';
const X = window.SFXEstate, root = document.getElementById('wb-view'), barHost = document.querySelector('[data-ee-bar]');
if (!X || !root) return;
const q = new URLSearchParams(location.search);
const E = X.catalog, A = X.assembly, CH = X.changes, screen = X.screen, sheet = !A;
const words = { ...E.words, ...screen.words };
const T = (key) => words[key];
const F = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? vars[k] : m));
const copy = (v) => JSON.parse(JSON.stringify(v));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const calm = q.get('still') === '1' || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const ms = (n) => (calm ? 0 : n);
const NS = 'http://www.w3.org/2000/svg';

/* ---------------------------------------------------------------- small drawing helpers */
const add = (e, k) => { if (k == null || k === false) return; if (Array.isArray(k)) k.forEach((x) => add(e, x)); else e.append(k instanceof Node ? k : document.createTextNode(String(k))); };
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; add(e, kids); return e; };
const val = (text, tag, cls) => { const e = el(tag || 'span', cls ? `ee-val ${cls}` : 'ee-val', String(text)); e.setAttribute('data-ee-value', ''); return e; };
const on = (n, ev, fn, o) => n.addEventListener(ev, fn, o);
const ic = (name, size) => {
	const s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
	s.setAttribute('class', `wb-i wb-i-${size || 'sm'}`); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
	u.setAttribute('href', `#i-${name}`); s.append(u); return s;
};
const button = (cls, label, o = {}) => {
	const b = el('button', cls); b.type = 'button';
	if (o.icon) b.append(ic(o.icon));
	if (label != null) b.append(el('span', o.labelCls, label));
	if (o.title) b.title = o.title;
	if (o.aria) b.setAttribute('aria-label', o.aria);
	if (o.fk) b.dataset.fk = o.fk;
	if (o.pressed != null) b.setAttribute('aria-pressed', String(o.pressed));
	if (o.disabled) b.disabled = true;
	if (o.click) on(b, 'click', o.click);
	return b;
};
const facts = (rows) => { const d = el('dl', 'ee-facts'); for (const [k, ...v] of rows) { if (v.every((x) => x == null || x === false)) continue; d.append(el('dt', null, k), el('dd', null, v)); } return d; };
const chip = (text, cls) => el('span', `ee-chip${cls ? ` ${cls}` : ''}`, text);
const note = (...kids) => { const n = el('div', 'wb-note'); n.append(ic('info'), el('div', 'wb-note-body', kids.map((k) => (typeof k === 'string' ? el('p', null, k) : k)))); return n; };

/* ---------------------------------------------------------------- the scene */
const C = window.SFXEstateRenderer.catalog(window.SFXSpatialObjects, E, X.kinds);
let S = null, g = null;
const host = el('div', 'ee-viewport');
host.tabIndex = 0; host.setAttribute('role', 'group'); host.setAttribute('aria-label', T('viewport'));
const r = new window.SFXEstateRenderer(host, { catalog: C, label: T('canvas'), onSelect: (ref) => activate(ref), onResize: () => { if (S && S.auto && !g) r.setCamera(S.auto()); } });
host.dataset.renderer = r.renderer;

const chg = (id) => CH.changes.find((c) => c.id === id);
const layerOf = (id) => CH.layers[chg(id).layer];
const toolById = Object.fromEntries(E.tools.map((t) => [t.id, t]));
const tools = E.tools.filter((t) => screen.tools.includes(t.id));
const has = (id) => screen.tools.includes(id);
const outcomes = (A && A.outcomes) || [];
const cardById = (id) => (A ? A.cards.find((c) => c.id === id) : null);
const circuitOf = (id) => (A ? A.circuits.find((c) => c.card === id) : null);
const liveCards = () => A.cards.filter((c) => !S.removed.includes(c.id)).map((c) => ({ ...c, within: c.within && !S.removed.includes(c.within) ? c.within : null }));
const ownCards = () => liveCards().filter((c) => !c.within);
const frameLabel = (id) => { const f = (A.frames || []).find((x) => x.id === id); return f ? f.label : id; };
const paramDef = (p) => { const k = C.kinds[r._ownerKind(p.owner)]; return k ? k.parameters.items.find((i) => i.id === p.parameter) : null; };
const round = (n) => Math.round(n * 1000) / 1000;
const point = (m, unit) => { const f = unit === 'mm' ? 1000 : 1, a = E.frames.axes; return `${a.x.label} ${round(m[0] * f)}, ${a.y.label} ${round(m[1] * f)}, ${a.z.label} ${round(m[2] * f)} ${unit}`; };
const hash8 = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); };

/* The revisions a ledger has reached: the layout's and the meaning's, as the state's ledger says. */
const counters = (entries) => {
	if (sheet) return { layout: 0, meaning: 0, digest: '' };
	let layout = A.layout.revision, meaning = A.candidate.revision, digest = A.candidate.digest;
	for (const en of entries) {
		const L = layerOf(en.change);
		if (L.moves === 'layout') layout = en.to;
		if (L.moves === 'candidate') { meaning = en.to; if (en.digest) digest = en.digest; }
	}
	return { layout, meaning, digest };
};

/* ---------------------------------------------------------------- what a ref is */
function part(ref) {
	if (!ref) return null;
	if (sheet) { const id = ref.startsWith('kind:') ? ref.slice(5) : null; return id && C.kinds[id] ? { type: 'kind', ref, kindId: id, kindDef: C.kinds[id] } : null; }
	const card = liveCards().find((c) => c.id === ref);
	if (card) return { type: 'card', ref, card, kindDef: C.kinds[card.kind] };
	if (ref.includes(':')) {
		const [cid, cid2] = ref.split(':'), circ = circuitOf(cid);
		for (const s of circ ? circ.scenarios : []) { const c = s.cells.find((x) => x.id === cid2); if (c) return { type: 'cell', ref, cell: c, scenario: s, circuit: circ, card: cardById(cid), kindDef: C.kinds[c.kind] }; }
		return null;
	}
	const body = (A.bodies || []).find((b) => b.id === ref);
	if (body) return { type: 'body', ref, item: body, kindDef: C.kinds[body.kind] };
	const space = (A.annotations || []).find((a) => a.id === ref && a.kind && !a.measure);
	if (space) return { type: 'space', ref, item: space, kindDef: C.kinds[space.kind] };
	const binding = S.bindings.find((b) => b.id === ref);
	if (binding) return { type: 'binding', ref, binding };
	const link = A.links.find((l) => l.id === ref);
	if (link) return { type: 'link', ref, link };
	const param = (A.parameters || []).find((p) => p.id === ref);
	if (param) return { type: 'parameter', ref, param, kindDef: C.kinds[r._ownerKind(param.owner)] };
	return null;
}
/* A ref the scene reports, as a ref the inspector knows: a scenario's bay is its card; a family is nothing. */
const normalize = (ref) => {
	if (!ref) return null;
	if (part(ref)) return ref;
	if (A && ref.includes(':') && cardById(ref.split(':')[0]) && part(ref.split(':')[0])) return ref.split(':')[0];
	return null;
};
const targetOf = (hit) => normalize(hit.type === 'port' ? hit.card || hit.cell || hit.ref.split('.')[0] : hit.ref);
const nameText = (p) => (p.type === 'card' ? p.card.capabilityId : p.type === 'cell' ? p.cell.label : p.type === 'body' || p.type === 'space' ? p.item.label : p.type === 'kind' ? p.kindDef.label : p.type === 'parameter' ? paramDef(p.param).label : p.ref);
const isId = (p) => p.type === 'card' || p.type === 'binding' || p.type === 'link';
const nameNode = (p) => (isId(p) ? val(nameText(p)) : document.createTextNode(nameText(p)));
const capName = (cardId) => { const c = cardById(cardId); return c ? c.capabilityId : cardId; };

/* ---------------------------------------------------------------- the working model */
const snap = () => ({ removed: [...S.removed], open: [...S.open], bindings: copy(S.bindings), moved: copy(S.moved), explode: S.explode, layout: S.layout, meaning: S.meaning, digest: S.digest, prop: { ...S.prop } });
const viewBindings = () => {
	const stale = A.check === 'published' && S.meaning > A.candidate.revision;
	return S.bindings.map((b) => (stale && (b.state === 'holds' || b.state === 'does-not-hold') ? { ...b, state: 'stale' } : b));
};
const proposalShown = () => !!(A && A.proposal && S.prop.shown && !S.prop.dismissed && !(S.prop.meaning && S.prop.layout));
let anim = null;
function push() {
	if (sheet) { r.setView({ selected: S.selected }); return; }
	r.setView({ open: S.open, removed: S.removed, bindings: viewBindings(), moved: S.moved, explode: anim ? anim.v : S.explode, run: S.run, proposal: proposalShown(), frames: S.frames, labels: S.labels, selected: S.selected, entered: S.entered, lights: S.lights, draft: S.draft });
}
function animateExplode(from, to) {
	if (anim) window.cancelAnimationFrame(anim.raf);
	const dur = ms(E.explode.easeMs);
	if (!dur) { anim = null; push(); return; }
	const t0 = performance.now();
	anim = { v: from, raf: 0 };
	const step = (now) => {
		const k = clamp((now - t0) / dur, 0, 1);
		anim.v = from + (to - from) * r.ease(k);
		if (k < 1) { push(); anim.raf = window.requestAnimationFrame(step); } else { anim = null; push(); }
	};
	anim.raf = window.requestAnimationFrame(step);
}
function restore(s, fromExplode) {
	S.removed = [...s.removed]; S.open = [...s.open]; S.bindings = copy(s.bindings); S.moved = copy(s.moved); S.explode = s.explode;
	S.layout = s.layout; S.meaning = s.meaning; S.digest = s.digest; S.prop = { ...s.prop };
	if (S.selected && !part(S.selected)) S.selected = null;
	if (fromExplode !== s.explode) animateExplode(fromExplode, s.explode); else push();
	ui();
}
/* One change, made: a ledger entry says which revision it moved, and the model before and after is kept for Undo. */
function commit(changeId, what, before, fromExplode) {
	const L = layerOf(changeId), en = { change: changeId, what, from: 0, to: 0 };
	if (L.moves === 'layout') { en.from = S.layout; en.to = S.layout + 1; S.layout = en.to; }
	if (L.moves === 'candidate') { en.from = S.meaning; en.to = S.meaning + 1; S.meaning = en.to; en.digest = `${T('digestPrefix')}${hash8(`${what}${en.to}`)} ${T('sampleMark')}`; S.digest = en.digest; }
	S.entries.push(en); S.undo.push({ en, before, after: snap() }); S.redo = [];
	if (fromExplode != null && fromExplode !== S.explode) animateExplode(fromExplode, S.explode); else push();
	ui();
}
function undo() {
	const u = S.undo.pop(); if (!u) return;
	S.redo.push(u); const i = S.entries.lastIndexOf(u.en); if (i >= 0) S.entries.splice(i, 1);
	restore(u.before, S.explode);
}
function redo() {
	const u = S.redo.pop(); if (!u) return;
	S.undo.push(u); S.entries.push(u.en); restore(u.after, S.explode);
}
const nextBindingId = () => `b${Math.max(0, ...S.bindings.map((b) => +b.id.slice(1)), ...(A.proposal ? A.proposal.meaning.map((b) => +b.binding.slice(1)) : [])) + 1}`;
const newState = () => (A.check === 'not-published' ? 'not-published' : 'unchecked');

/* Cards in a row, in wire order: the ones wired from the card that takes the request first, then the rest. */
function wiring() {
	const own = ownCards(), ids = new Set(own.map((c) => c.id)), next = new Map(), hasIn = new Set();
	for (const b of S.bindings) if (ids.has(b.from.card) && ids.has(b.to.card)) { if (!next.has(b.from.card)) next.set(b.from.card, b.to.card); hasIn.add(b.to.card); }
	const start = own.find((c) => c.takes === 'request' && next.has(c.id)) || own.find((c) => next.has(c.id) && !hasIn.has(c.id)) || null;
	const chain = [], seen = new Set();
	if (own.length === 1) chain.push(own[0]);
	else for (let c = start; c && !seen.has(c.id); c = own.find((x) => x.id === next.get(c.id))) { chain.push(c); seen.add(c.id); }
	return { chain, rest: own.filter((c) => !chain.includes(c)) };
}

/* ---------------------------------------------------------------- selecting, entering, opening */
function select(ref, question) {
	S.selected = ref || null;
	if (question) S.question = question;
	push(); ui();
	if (ref && !PL.playing) playEvent([ref], 'select');
}
function enter(ref) {
	if (!S.entered) S.cameraBefore = { ...r.cam };
	S.entered = ref; S.auto = () => r.fitTo(ref); push();
	r.animateTo(r.fitTo(ref), ms(E.camera.enterMs)); ui();
}
function leave() {
	S.entered = null; S.auto = () => r.preset(S.view); push();
	r.animateTo(S.cameraBefore || r.preset(S.view), ms(E.camera.enterMs)); S.cameraBefore = null; ui();
}
function toggleOpen(ref) {
	const before = snap(), was = S.open.includes(ref);
	S.open = was ? S.open.filter((x) => x !== ref) : [...S.open, ref];
	commit('expand', F(was ? T('whatClose') : T('whatOpen'), { name: capName(ref) }), before);
}
function removeCard(ref) {
	const before = snap(), name = capName(ref);
	S.removed = [...S.removed, ref]; S.bindings = S.bindings.filter((b) => b.from.card !== ref && b.to.card !== ref);
	if (S.entered === ref) { S.entered = null; S.auto = () => r.preset(S.view); }
	S.selected = null; commit('remove', F(T('whatRemove'), { name }), before);
}
const isCard = (ref) => { const p = part(ref); return !!p && p.type === 'card'; };
function arrange() {
	const before = snap(), { chain, rest } = wiring(), order = [...chain, ...rest], gap = 2 * (E.nest.pad + E.nest.rim), snapTo = E.drag.snap;
	const at = (id) => (S.moved[id] || A.layout.positions.find((p) => p.card === id).at), z = order.reduce((s, c) => s + at(c.id)[1], 0) / Math.max(1, order.length);
	order.forEach((c, i) => { S.moved[c.id] = [Math.round(((i - (order.length - 1) / 2) * gap) / snapTo) * snapTo, Math.round(z / snapTo) * snapTo]; });
	commit('arrange', T('whatArrange'), before);
}
function applyProposal(which) {
	const before = snap();
	if (which === 'meaning') {
		for (const b of A.proposal.meaning) if (!S.bindings.some((x) => x.id === b.binding)) S.bindings.push({ id: b.binding, from: b.from, to: b.to, state: newState() });
		S.prop.meaning = true; commit('apply-meaning', T('whatApplyMeaning'), before);
	} else {
		for (const m of A.proposal.layout) S.moved[m.card] = m.at;
		S.prop.layout = true; commit('apply-layout', T('whatApplyLayout'), before);
	}
}
function dismissProposal() { S.prop.dismissed = true; push(); ui(); }

/* ---------------------------------------------------------------- tools and keys */
const manual = () => { S.auto = null; PL.follow = false; };
const refit = () => { S.auto = () => (S.entered ? r.fitTo(S.entered) : r.preset(S.view)); r.animateTo(S.auto(), ms(E.camera.enterMs)); };
function useTool(id) {
	if (id === 'select' || id === 'move' || id === 'connect' || id === 'open' || id === 'enter') {
		cancelDraft(); S.tool = id;
		if (id === 'enter' && S.selected && isCard(S.selected)) enter(S.selected); else ui();
	} else if (id === 'explode') {
		const before = snap(), from = S.explode; S.explode = from > 0.5 ? 0 : 1;
		commit('explode', S.explode ? T('whatExplode') : T('whatImplode'), before, from);
	} else if (id === 'arrange') arrange();
	else if (id === 'frames') { S.frames = !S.frames; push(); ui(); }
	else if (id === 'labels') { S.labels = !S.labels; push(); ui(); }
	else if (id === 'zoom-out') { manual(); r.zoomAt(1 / E.controls.zoomKey); }
	else if (id === 'zoom-in') { manual(); r.zoomAt(E.controls.zoomKey); }
	else if (id === 'fit') refit();
	else if (id === 'undo') undo();
	else if (id === 'redo') redo();
}
const matchKey = (t, e) => {
	const p = t.key.split(' '), k = p[p.length - 1], mod = e.ctrlKey || e.metaKey, key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
	if (p.includes('Ctrl')) return mod && p.includes('Shift') === e.shiftKey && key === k;
	return !mod && !e.altKey && (key === k || (k === '+' && e.key === '='));
};
on(document, 'keydown', (e) => {
	if (e.defaultPrevented || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
	if (e.key === 'Escape') {
		if (g && g.drag) cancelDrag(); else if (S.entered) leave(); else if (S.selected) select(null); else return;
		e.preventDefault(); return;
	}
	const inView = e.target === host || e.target === document.body || e.target === root || (e.target.closest && e.target.closest('.ee-stage'));
	if (!inView) return;
	const c = r.cam, K = E.controls;
	if (e.shiftKey && /^Arrow/.test(e.key) && e.target === host) {
		manual();
		r.animateTo({ ...c, tilt: clamp(c.tilt + (e.key === 'ArrowUp' ? K.keyTilt : e.key === 'ArrowDown' ? -K.keyTilt : 0), 0, E.camera.limits.tiltMax), az: c.az + (e.key === 'ArrowRight' ? -K.keyTurn : e.key === 'ArrowLeft' ? K.keyTurn : 0) }, ms(E.camera.enterMs / 4));
		e.preventDefault(); return;
	}
	if (e.key === 'Enter' && e.target !== host) return;
	const t = tools.find((x) => matchKey(x, e));
	if (t) { e.preventDefault(); useTool(t.id); }
});

/* ---------------------------------------------------------------- the camera and the pointer */
const ptrs = new Map();
const local = (e) => { const b = host.getBoundingClientRect(); return [e.clientX - b.left - host.clientLeft, e.clientY - b.top - host.clientTop]; };
const centered = (x, y) => [x - host.clientWidth / 2, y - host.clientHeight / 2];
const two = () => { const [a, b] = [...ptrs.values()], bx = host.getBoundingClientRect(); return [...centered((a.x + b.x) / 2 - bx.left - host.clientLeft, (a.y + b.y) / 2 - bx.top - host.clientTop), Math.hypot(a.x - b.x, a.y - b.y)]; };
const hitAt = (e, x, y) => {
	const t = e.target.closest ? e.target.closest('.ee-pill, .ee-plate-label') : null;
	if (t) return { type: t.dataset.type || 'plate', ref: t.dataset.ref };
	return r.pick(x, y);
};
const isOwn = (id) => !!id && liveCards().some((c) => c.id === id);
function cancelDraft() { if (S && S.draft) { S.draft = null; push(); } }
function cancelDrag() {
	if (!g || !g.drag) return;
	if (g.before) restore(g.before, S.explode);
	S.draft = null; push(); g = null; ptrs.clear(); host.classList.remove('is-grabbing');
}
on(host, 'contextmenu', (e) => e.preventDefault());
on(host, 'click', (e) => { if (e.detail && e.target.closest('.ee-pill, .ee-plate-label')) e.stopPropagation(); }, true);
on(host, 'pointerdown', (e) => {
	if (e.pointerType === 'mouse' && e.button > 2) return;
	r.stop(); host.focus({ preventScroll: true });
	ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
	try { host.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
	const c = r.cam;
	if (ptrs.size === 1) {
		const [x, y] = local(e), hit = hitAt(e, x, y);
		let kind = 'turn';
		if (e.button > 0 || e.shiftKey) kind = 'pan';
		else if (hit && hit.type === 'handle') kind = 'handle';
		else if (S.tool === 'move' && hit && hit.type === 'card') kind = 'card';
		else if (S.tool === 'move' && hit && (hit.type === 'body' || hit.type === 'space')) kind = 'body';
		else if (S.tool === 'connect' && hit && hit.type === 'port' && hit.role === 'outcome' && isOwn(hit.card)) kind = 'connect';
		g = { kind, hit, x: e.clientX, y: e.clientY, az: c.az, tilt: c.tilt, px: c.px, py: c.py, moved: false, drag: false, button: e.button, shift: e.shiftKey, before: kind === 'turn' || kind === 'pan' || kind === 'connect' ? null : snap() };
	} else if (ptrs.size === 2) {
		cancelDrag(); const [mx, my, dist] = two();
		g = { kind: 'pinch', dist, mx, my, d: c.dist, px: c.px, py: c.py, moved: true, drag: false };
	}
});
on(host, 'pointermove', (e) => {
	if (!ptrs.has(e.pointerId) || !g) return;
	ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
	if (g.kind === 'pinch') {
		if (ptrs.size < 2) return;
		const [cx, cy, dist] = two(), k = dist / Math.max(1, g.dist);
		manual(); r.setCamera({ dist: g.d / k, px: cx - (g.mx - g.px) * k, py: cy - (g.my - g.py) * k }); return;
	}
	const dx = e.clientX - g.x, dy = e.clientY - g.y;
	if (!g.moved && Math.hypot(dx, dy) < E.drag.start) return;
	if (!g.moved) { g.moved = true; host.classList.add('is-grabbing'); g.drag = g.kind !== 'turn' && g.kind !== 'pan'; }
	const [x, y] = local(e);
	if (g.kind === 'turn') { manual(); r.setCamera({ az: g.az - dx * E.controls.turn, tilt: g.tilt - dy * E.controls.tilt }); }
	else if (g.kind === 'pan') { manual(); r.setCamera({ px: g.px + dx, py: g.py + dy }); }
	else if (g.kind === 'card' || g.kind === 'body' || g.kind === 'handle') {
		const id = g.kind === 'handle' ? g.hit.ref : targetOf(g.hit) || g.hit.ref;
		const p = g.kind === 'card' ? r.dragCard(id, x, y) : g.kind === 'body' ? r.dragBody(id, x, y) : r.dragHandle(id, x, y);
		if (p) { S.moved[id] = p; g.id = id; push(); }
	} else if (g.kind === 'connect') {
		const sock = r.scene.socketOf.get(g.hit.ref), p = sock && r.floorAt(x, y, sock.at[1]);
		if (p) { S.draft = { from: g.hit.ref, to: [p[0], sock.at[1], p[1]] }; push(); }
	}
});
const up = (e) => {
	if (!ptrs.delete(e.pointerId)) return;
	if (ptrs.size) { g = null; return; }
	const done = g; g = null; host.classList.remove('is-grabbing');
	if (!done || done.kind === 'pinch') return;
	if (!done.moved) { if (e.type === 'pointerup' && done.button === 0 && !done.shift) clicked(done.hit); return; }
	if (done.kind === 'card' && done.id) {
		commit('move', F(T('whatMoved'), { name: capName(done.id) }), done.before);
	} else if (done.kind === 'body' && done.id) {
		commit('pose-body', F(T('whatPosed'), { name: nameText(part(done.id)) }), done.before);
	} else if (done.kind === 'handle' && done.id) {
		commit('set-parameter', F(T('whatSet'), { name: nameText(part(done.id)) }), done.before);
	} else if (done.kind === 'connect') {
		const [x, y] = local(e), to = r.pick(x, y);
		S.draft = null;
		if (to && to.type === 'port' && to.role === 'input' && isOwn(to.card) && to.card !== done.hit.card && !S.bindings.some((b) => b.from.card === done.hit.card && b.to.card === to.card)) {
			const before = snap(), id = nextBindingId();
			S.bindings.push({ id, from: { card: done.hit.card, port: done.hit.port }, to: { card: to.card, port: to.port }, state: newState() });
			S.selected = id;
			commit('connect', F(T('whatConnect'), { id, from: capName(done.hit.card), fromPort: done.hit.port, to: capName(to.card), toPort: to.port }), before);
			playEvent([done.hit.card, to.card], 'connect');
		} else push();
	}
};
on(host, 'pointerup', up); on(host, 'pointercancel', up);
on(host, 'wheel', (e) => {
	e.preventDefault(); r.stop(); manual();
	const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), [mx, my] = centered(...local(e));
	r.zoomAt(Math.exp(-dy * (e.ctrlKey ? E.controls.wheelPinch : E.controls.wheel)), mx, my);
}, { passive: false });
/* A press that did not move: choose, or do what the tool does to what is under it. */
function clicked(hit) {
	if (!hit) { if (S.selected) select(null); return; }
	activate(targetOf(hit));
}
function activate(ref) {
	ref = normalize(ref);
	if (!ref) { if (S.selected) select(null); return; }
	if (S.tool === 'open' && !sheet && isCard(ref) && circuitOf(ref)) { S.selected = ref; toggleOpen(ref); return; }
	if (S.tool === 'enter' && !sheet && isCard(ref)) { S.selected = ref; enter(ref); return; }
	select(ref);
}

/* ---------------------------------------------------------------- simulate: one dot, in the order of the flow */
const PL = { plan: null, total: 0, t: 0, playing: false, follow: false, followStep: -1, last: 0, raf: 0, litKey: '', stepEl: null, motions: [], starts: new Map(), triggers: [], setJ: new Set(), setC: new Set() };
/* Moving parts. A kind's rig, an action it declares, a motion an outcome kept and a pose a state sets are data; the renderer composes
 * them. What the player sets on the renderer is remembered, so choosing another outcome, leaving Simulate or applying another state
 * puts every part back. What a person tries in the inspector, and what a state's pose sets, is remembered the same way. */
const POSED = new Set();
const keysAt = (keys, u) => {
	const last = keys[keys.length - 1];
	if (u <= keys[0].at) return { ...keys[0].joints };
	if (u >= last.at) return { ...last.joints };
	const i = keys.findIndex((k, n) => n < keys.length - 1 && u >= k.at && u <= keys[n + 1].at), a = keys[i], b = keys[i + 1], e = r.ease((u - a.at) / Math.max(1e-6, b.at - a.at)), out = {};
	for (const id of new Set([...Object.keys(a.joints), ...Object.keys(b.joints)])) { const va = a.joints[id] ?? b.joints[id], vb = b.joints[id] ?? a.joints[id]; out[id] = va + (vb - va) * e; }
	return out;
};
const nulls = (refs) => Object.fromEntries([...refs].map((x) => [x, null]));
/* What a state holds (its pose and its act) stands again when the player or a trigger lets go of a part. */
const HELD = new Map();
function releaseParts() {
	const refs = [...PL.setJ];
	r.setJoints(nulls(refs)); r.setCarried(nulls(PL.setC)); PL.setJ.clear(); PL.setC.clear();
	for (const ref of refs) if (HELD.has(ref)) r.setJoints({ [ref]: HELD.get(ref) });
}
function clearPosed() { r.setJoints(nulls(POSED)); POSED.clear(); HELD.clear(); }
function applyPose(pose) { if (!pose) return; r.setJoints(pose); for (const [ref, vals] of Object.entries(pose)) { POSED.add(ref); HELD.set(ref, vals); } }
/* The rig a ref moves by: a drawn part's own, or the kind of an operation on a board (an operation is no drawn part of its own). */
function rigFor(ref) {
	const own = r.rigOf(ref);
	if (own) return own;
	let kind = null;
	if (sheet) { const m = /^kind:(.+):s(\d+)o(\d+)$/.exec(ref), k = m && C.kinds[m[1]], M = k && k.object.miniature; kind = M && M.sample[+m[2]] ? M.sample[+m[2]][+m[3]] : null; }
	else { const p = part(ref); kind = p && p.type === 'cell' ? p.cell.kind : null; }
	const k = kind && C.kinds[kind];
	return k && !k.object.type && k.object.rig ? k.object.rig : null;
}
const actionFor = (ref, name) => { const rig = name && rigFor(ref); return rig && rig.actions && rig.actions[name] ? rig.actions[name] : null; };
/* Triggers. An event happens to a part at a time; the part's kind says what it does (catalog.triggers: event -> action name). A part
 * composed of a board passes the event on to each of its operations in their declared order, catalog.cascade.stagger apart. */
const eventOf = (state) => (state && state !== 'arrive' && state !== 'select' && state !== 'connect' && E.triggers[state] ? state : 'arrive');
function triggersFor(refs, event, at) {
	const out = [], name = E.triggers[event];
	for (const ref of refs) {
		out.push({ ref, at, a: actionFor(ref, name) });
		r.circuitRefs(ref).forEach((op, i) => out.push({ ref: op, at: at + i * E.cascade.stagger, a: actionFor(op, name) }));
	}
	return out;
}
/* The joints every triggered ref stands at, at time t: the latest trigger at or before t decides, a finished action holds its last key,
 * a ref whose latest trigger names no action it declares is left as it is, a ref not triggered yet stands at home. */
function triggerPose(list, t) {
	const latest = new Map(), moves = new Set(list.filter((x) => x.a).map((x) => x.ref)), out = {};
	for (const tr of list) if (tr.at <= t + 1e-6 && (!latest.has(tr.ref) || tr.at >= latest.get(tr.ref).at)) latest.set(tr.ref, tr);
	for (const ref of moves) { const tr = latest.get(ref); if (!tr) out[ref] = null; else if (tr.a) out[ref] = keysAt(tr.a.keys, clamp((t - tr.at) / tr.a.seconds, 0, 1)); }
	return out;
}
/* A trigger the person causes (a part picked, a wire drawn): its parts play their action once, then stand home. */
const EV = { raf: 0, refs: new Set() };
function endEvent() {
	if (EV.raf) window.cancelAnimationFrame(EV.raf);
	EV.raf = 0;
	if (!EV.refs.size) return;
	const refs = [...EV.refs]; EV.refs.clear();
	r.setJoints(nulls(refs));
	for (const ref of refs) if (HELD.has(ref)) r.setJoints({ [ref]: HELD.get(ref) });
	if (PL.plan) moveParts(PL.t);
	syncJoints();
}
function playEvent(refs, event) {
	endEvent();
	if (calm || PL.playing || !S) return;
	const list = triggersFor(refs, event, 0), live = list.filter((x) => x.a);
	if (!live.length) return;
	const span = Math.max(...live.map((x) => x.at + x.a.seconds)), t0 = performance.now();
	const step = (now) => {
		const t = (now - t0) / 1000;
		if (t >= span) { endEvent(); return; }
		const pose = triggerPose(list, t);
		r.setJoints(pose); for (const ref of Object.keys(pose)) EV.refs.add(ref);
		syncJoints(); EV.raf = window.requestAnimationFrame(step);
	};
	EV.raf = window.requestAnimationFrame(step);
}
/* A state's act: every part, and every operation on every board, whose kind declares the action stands at its point of it. */
function applyAct(act) {
	if (!act) return;
	const pose = {};
	for (const p of r.parts()) {
		if (!p.kind) continue;
		for (const ref of [p.ref, ...r.circuitRefs(p.ref)]) { const a = actionFor(ref, act.action); if (a) pose[ref] = keysAt(a.keys, act.at); }
	}
	applyPose(pose);
}
/* Every motion, carried part and arrival action at player time t. */
function moveParts(t) {
	const put = (ref, vals) => { r.setJoints({ [ref]: vals }); PL.setJ.add(ref); };
	for (const m of PL.motions) {
		if (m.keys) put(m.part, keysAt(m.keys, clamp((t - PL.starts.get(m)) / m.seconds, 0, 1)));
		if (!m.carry) continue;
		const by = PL.motions.find((x) => x.part === m.carry.by && x.keys), s0 = PL.starts.get(by), grip = keysAt(by.keys, m.carry.from);
		const gripAt = s0 + m.carry.from * by.seconds, releaseAt = s0 + m.carry.to * by.seconds;
		r.setCarried({ [m.part]: t < gripAt ? null : t < releaseAt ? { by: m.carry.by, grip } : { by: m.carry.by, grip, release: keysAt(by.keys, m.carry.to) } });
		PL.setC.add(m.part);
	}
	const kept = new Set(PL.motions.filter((m) => m.keys).map((m) => m.part)), pose = triggerPose(PL.triggers, t), map = {};
	for (const [ref, vals] of Object.entries(pose)) { if (kept.has(ref)) continue; map[ref] = vals; PL.setJ.add(ref); }
	r.setJoints(map);
}
/* The moment a still page shows: the state's own, or the end of the flow. */
const stillAt = () => {
	const at = S.state.set.at, s = at && PL.plan.steps.find((x) => x.items.some((i) => i.ref === at.after));
	return s ? clamp(s.end + at.seconds, 0, PL.total) : PL.total;
};
const outcomeOf = () => outcomes.find((o) => o.id === S.outcome) || null;
const doneCount = (t) => PL.plan.steps.filter((s) => s.end <= t + 1e-6).length;
const stepAt = (n) => (n <= 0 ? 0 : PL.plan.steps[Math.min(n, PL.plan.steps.length) - 1].end);
function litAt(t) {
	const o = outcomeOf(), at = new Map(), steps = PL.plan.steps, lit = {};
	if (steps.length) for (const i of steps[0].items) at.set(i.from, 0);
	for (const s of steps) for (const i of s.items) if (!at.has(i.to)) at.set(i.to, s.end);
	for (const [ref, st] of Object.entries(o.lights)) if (t >= PL.total - 1e-6 || (at.has(ref) && at.get(ref) <= t + 1e-6)) lit[ref] = st;
	return lit;
}
function frame() {
	const steps = PL.plan.steps, t = PL.t;
	let i = -1; steps.forEach((s, n) => { if (s.start <= t + 1e-6) i = n; });
	if (i < 0 || (t >= PL.total - 1e-6 && !PL.playing && calm)) r.setDots([]);
	else { const s = steps[i], f = clamp((t - s.start) / Math.max(1e-6, s.end - s.start), 0, 1); r.setDots(t >= PL.total - 1e-6 ? [] : s.items.map((it) => ({ ref: it.ref, t: f }))); }
	// The camera follows the execution (AGENTS.md rule 6): it frames the parts of the step the dot is on and glides to the next, until the
	// person moves it.
	if (PL.playing && PL.follow && i >= 0 && i !== PL.followStep) {
		PL.followStep = i;
		r.animateTo(r.fitTo([...new Set(steps[i].items.flatMap((it) => [it.from, it.to]))]), ms(E.camera.followMs));
	}
	moveParts(t); syncJoints();
	const lit = litAt(t), key = JSON.stringify(lit);
	if (key !== PL.litKey) { PL.litKey = key; S.lights = lit; push(); }
	if (PL.stepEl) PL.stepEl.textContent = F(T('stepOf'), { k: Math.max(1, i + 1), n: steps.length });
}
function tick(now) {
	if (!PL.playing) return;
	PL.t += (now - PL.last) / 1000; PL.last = now;
	if (PL.t >= PL.total) {
		PL.t = PL.total; PL.playing = false; frame(); renderPlayer();
		// The flow is done: the camera glides back to the whole scene, unless the person has taken it.
		if (PL.follow && S.auto) r.animateTo(S.auto(), ms(E.camera.followMs));
		PL.follow = false;
		return;
	}
	frame(); PL.raf = window.requestAnimationFrame(tick);
}
function play() {
	if (!PL.plan || !PL.plan.steps.length) return;
	if (PL.t >= PL.total - 1e-6) PL.t = 0;
	cancelAction(); endEvent();
	if (calm) { PL.t = PL.total; frame(); renderPlayer(); return; }
	PL.follow = true; PL.followStep = -1;
	PL.playing = true; PL.last = performance.now(); PL.raf = window.requestAnimationFrame(tick); renderPlayer();
}
function pause() { PL.playing = false; window.cancelAnimationFrame(PL.raf); renderPlayer(); }
function stepTo(t) { PL.playing = false; window.cancelAnimationFrame(PL.raf); PL.t = clamp(t, 0, PL.total); frame(); renderPlayer(); }
function startOutcome(id) {
	stopPlay(); endEvent();
	const o = outcomes.find((x) => x.id === id) || outcomes[0];
	if (!o) return;
	S.outcome = o.id; S.run = true; PL.litKey = '';
	PL.motions = o.motion || [];
	PL.plan = r.plan(o.flow, PL.motions.map((m) => ({ after: m.after, seconds: m.seconds })));
	const steps = PL.plan.steps, endOf = (ref) => { const s = steps.find((x) => x.items.some((i) => i.ref === ref)); return s ? s.end : 0; };
	PL.total = steps.length ? steps[steps.length - 1].end + steps[steps.length - 1].hold : 0; PL.t = 0;
	PL.starts = new Map(PL.motions.map((m) => [m, endOf(m.after)]));
	PL.triggers = steps.flatMap((s) => s.items.flatMap((i) => triggersFor([i.to], eventOf(o.lights[i.to]), s.end)));
	push(); frame();
	if (calm) { PL.t = stillAt(); frame(); } else play();
	ui();
}
function stopPlay() {
	PL.playing = false; window.cancelAnimationFrame(PL.raf); PL.plan = null; PL.litKey = ''; PL.stepEl = null;
	releaseParts(); r.setDots([]);
	if (S) S.lights = {};
}
function setMode(m) {
	if (m === S.mode || (sheet && m !== 'compose')) return;
	if (S.mode === 'simulate') { stopPlay(); S.outcome = null; S.lights = {}; push(); }
	S.mode = m;
	if (m === 'simulate') { S.question = 'happened'; if (outcomes.length) startOutcome(outcomes[0].id); }
	ui();
}

/* ---------------------------------------------------------------- the state of the journey */
function loadState(st, first) {
	if (PL.plan) stopPlay();
	endEvent(); cancelAction(); clearPosed();
	if (anim) { window.cancelAnimationFrame(anim.raf); anim = null; }
	const set = st.set, prev = S;
	S = {
		state: st, mode: st.mode, tool: set.tool || 'select', question: set.question || 'what', selected: set.select || null,
		outline: prev ? prev.outline : location.hash === '#outline', entered: set.enter || null, run: !!set.run, frames: !!set.frames, explode: set.explode || 0,
		// The person's labels stay as they set them from step to step, unless a screen declares its own (set.labels).
		labels: 'labels' in set ? set.labels : prev ? prev.labels : E.labels.shown,
		removed: [...(set.removed || [])], open: [...(set.open || (A ? A.layout.open : []))],
		bindings: A ? copy(set.bindings ? A.bindings.filter((b) => set.bindings.includes(b.id)) : A.bindings) : [],
		moved: Object.fromEntries((set.moved || []).map((m) => [m.id, m.at])), prop: { shown: !!set.proposal, meaning: false, layout: false, dismissed: false },
		entries: copy(set.ledger || []), undo: [], redo: [], outcome: null, lights: {}, draft: null, cameraBefore: null, auto: null,
		view: set.camera || (A ? A.layout.camera : E.camera.start),
	};
	Object.assign(S, counters(S.entries));
	const frame = set.frame, view = () => { const p = E.camera.presets[S.view] || C.camera.presets[S.view]; return frame ? r.fit(p.tilt, p.azimuth, frame) : r.preset(S.view); };
	S.auto = () => (S.entered ? r.fitTo(S.entered) : view());
	if (!sheet && S.selected && !part(S.selected)) S.selected = null;
	push();
	if (!first) r.animateTo(S.auto(), ms(E.camera.enterMs));
	applyPose(set.pose); applyAct(set.act);
	if (S.mode === 'simulate' && outcomes.length) startOutcome(set.outcome || (outcomes[0] && outcomes[0].id)); else ui();
}

/* ---------------------------------------------------------------- the carrier of a change: what makes it happen today */
function carrier(c) {
	const t = c.today, p = el('p', 'ee-carrier');
	if (t.state === 'exists') p.append(el('span', null, T('carriedBy')), ' ', val(t.contract, 'code'));
	else if (t.state === 'new') p.append(chip(T('newChange'), 'is-new'), ' ', el('span', null, T('carrierNeeds')), ' ', el('span', null, t.needs));
	else p.append(chip(t.state === 'not-published' ? T('notPublished') : T('notDeclared'), 'is-absent'), ' ', el('span', null, t.note));
	return p;
}
const layerChip = (changeId) => chip(layerOf(changeId).label, `ee-layer ee-layer-${chg(changeId).layer}`);

/* ---------------------------------------------------------------- the bar */
function renderBar() {
	if (!barHost) return;
	const modes = [['compose', 'canvas', T('modeCompose')], ['simulate', 'play', T('modeSimulate')], ['review', 'checklist', T('modeReview')]];
	const nav = el('nav', 'wbm-tabs wb-cc-modes'); nav.setAttribute('aria-label', T('modes'));
	for (const [k, icon, label] of modes) {
		const a = el('a', 'wbm-tab', ic(icon), el('span', null, label)); a.href = `#${k}`; a.dataset.fk = `mode-${k}`;
		if (k === S.mode) a.setAttribute('aria-current', 'page');
		if (sheet && k !== 'compose') { a.setAttribute('aria-disabled', 'true'); a.tabIndex = -1; a.title = T('modeNeedsAssembly'); }
		on(a, 'click', (e) => { e.preventDefault(); setMode(k); });
		nav.append(a);
	}
	const status = el('div', 'wb-cc-status');
	if (sheet) status.append(el('span', 'wb-cc-sx', ic('blocks'), el('span', null, T('sheetChip'))));
	else {
		const sx = (icon, ...kids) => el('span', 'wb-cc-sx', ic(icon), ...kids);
		const m = sx('meaning', el('span', null, F(T('meaningRev'), { n: S.meaning })), val(S.digest, 'code'));
		const l = sx('layout', el('span', null, F(T('layoutRev'), { n: S.layout })));
		const st = sx(A.standing === 'read' ? 'verified' : 'flask', el('span', null, A.standing === 'read' ? T('standingRead') : T('standingSample'))); st.title = A.source.text;
		const ck = sx(A.check === 'published' ? 'check-circle' : 'bind-unchecked', el('span', null, A.check === 'published' ? T('checkPublished') : T('checkNotPublished')));
		if (A.check === 'not-published') ck.classList.add('is-warn');
		status.append(m, l, st, ck);
	}
	const sw = el('div', 'ee-switch'); sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', T('viewSwitch'));
	const flat = el('a', 'ee-opt', ic('rows'), el('span', null, T('viewFlat'))); flat.href = screen.flat.href; flat.title = screen.flat.note; flat.dataset.fk = 'view-flat';
	if (screen.flat.href.startsWith('#')) on(flat, 'click', (e) => { e.preventDefault(); toggleOutline(true); });
	const spatial = button('ee-opt', T('viewSpatial'), { icon: 'cube', pressed: !S.outline, fk: 'view-spatial', click: () => toggleOutline(false) });
	sw.append(flat, spatial);
	const ol = button('wb-btn wb-btn-ghost wb-btn-sm ee-outline-btn', T('outline'), { icon: 'outline', pressed: S.outline, title: T('outlineHint'), fk: 'outline', click: () => toggleOutline(!S.outline) });
	barHost.replaceChildren(nav, status, el('div', 'ee-bar-end', sw, ol));
}
function toggleOutline(on_) {
	S.outline = on_;
	try { window.history.replaceState(null, '', `${location.pathname}${location.search}${on_ ? '#outline' : ''}`); } catch (err) { /* a file address may refuse */ }
	ui();
	if (!on_) window.requestAnimationFrame(() => { r.resize(); if (S.auto) r.setCamera(S.auto()); });
}

/* ---------------------------------------------------------------- the journey */
const journey = el('section', 'ee-journey'); journey.setAttribute('aria-label', T('journey'));
const journeySteps = el('ol', 'ee-journey-steps'), journeyNote = el('p', 'ee-journey-note');
screen.states.forEach((st, i) => {
	const b = button('ee-step', null, { title: T('journeyGo'), fk: `step-${st.id}`, click: () => loadState(st) });
	b.append(val(i + 1, 'span', 'ee-step-n'), el('span', 'ee-step-t', st.title)); b.dataset.state = st.id;
	journeySteps.append(el('li', null, b));
});
journey.append(el('p', 'ee-journey-title', T('journey')), journeySteps, journeyNote);
function renderJourney() {
	for (const b of journeySteps.querySelectorAll('.ee-step')) { if (b.dataset.state === S.state.id) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }
	journeyNote.textContent = S.state.note;
}

/* ---------------------------------------------------------------- the toolbar and the camera views */
const toolbar = el('div', 'ee-tools'); toolbar.setAttribute('role', 'toolbar'); toolbar.setAttribute('aria-label', T('toolbar'));
const toolButtons = new Map();
{
	let group = null, box = null;
	for (const t of tools) {
		if (t.group !== group) { group = t.group; box = el('div', 'ee-tool-group'); toolbar.append(box); }
		const b = button('wb-icon-btn ee-tool', null, { icon: t.icon, title: F(T('toolTitle'), { label: t.label, key: t.key }), aria: t.label, fk: `tool-${t.id}`, click: () => useTool(t.id) });
		b.dataset.tool = t.id; box.append(b); toolButtons.set(t.id, b);
	}
}
function renderTools() {
	const toggled = { explode: S.explode > 0.5, frames: S.frames, labels: S.labels };
	for (const [id, b] of toolButtons) {
		const exclusive = id === 'select' || id === 'move' || id === 'connect' || id === 'open' || id === 'enter';
		if (exclusive) b.setAttribute('aria-pressed', String(S.tool === id)); else if (id in toggled) b.setAttribute('aria-pressed', String(toggled[id])); else b.removeAttribute('aria-pressed');
		if (id === 'undo') b.disabled = !S.undo.length;
		if (id === 'redo') b.disabled = !S.redo.length;
	}
	host.dataset.tool = S.tool;
}
const views = el('div', 'ee-views'); views.setAttribute('role', 'group'); views.setAttribute('aria-label', T('views'));
for (const [id, p] of Object.entries(E.camera.presets)) {
	views.append(button('wb-btn wb-btn-ghost wb-btn-sm ee-view-btn', p.label, { fk: `view-${id}`, click: () => { S.view = id; S.auto = () => (S.entered ? r.fitTo(S.entered) : r.preset(S.view)); r.animateTo(S.auto(), ms(E.camera.enterMs)); } }));
}

/* ---------------------------------------------------------------- the legend: only what is drawn */
const legend = el('details', 'ee-legend'), legendBody = el('div', 'ee-legend-body');
legend.append(el('summary', null, ic('info', 'xs'), el('span', null, T('legend'))), legendBody);
const swatch = (st) => {
	const s = document.createElementNS(NS, 'svg'), l = document.createElementNS(NS, 'line');
	s.setAttribute('class', 'ee-swatch'); s.setAttribute('viewBox', '0 0 40 8'); s.setAttribute('aria-hidden', 'true');
	for (const [k, v] of [['x1', 2], ['y1', 4], ['x2', 38], ['y2', 4], ['pathLength', E.world.metre], ['stroke-width', st.width], ['stroke-opacity', st.opacity]]) l.setAttribute(k, v);
	if (st.dash) l.setAttribute('stroke-dasharray', st.dash.join(' '));
	s.style.setProperty('--ee-swatch', r._css(C.palette[st.color])); s.append(l); return s;
};
const dot = (st) => { const d = el('span', 'ee-dot'); d.style.setProperty('--ee-swatch', r._css(C.palette[st.color])); return d; };
function renderLegend() {
	const groups = [];
	const wires = new Set([...r.scene.wires.map((w) => w.state), ...(r.scene.ghostWires.length ? ['proposed'] : [])]);
	const links = new Set(r.scene.links.map((l) => l.kind));
	const lights = sheet ? Object.keys(E.lights.states) : S.outcome && outcomeOf() ? [...new Set(['idle', ...Object.values(outcomeOf().lights)])] : [];
	const all = sheet;
	const wireStates = Object.entries(E.wires.states).filter(([k]) => all || wires.has(k)), linkKinds = Object.entries(E.links.kinds).filter(([k]) => all || links.has(k));
	if (wireStates.length) groups.push([T('legendWires'), wireStates.map(([, st]) => [swatch(st), st.label])]);
	if (linkKinds.length) groups.push([T('legendLinks'), linkKinds.map(([, st]) => [swatch(st), st.label])]);
	const lightStates = Object.entries(E.lights.states).filter(([k]) => lights.includes(k));
	if (lightStates.length) groups.push([T('legendLights'), lightStates.map(([, st]) => [dot(st), st.label])]);
	legendBody.replaceChildren(...(groups.length ? groups.map(([h, rows]) => el('div', 'ee-legend-group', el('p', 'ee-legend-h', h), el('ul', null, rows.map(([s, label]) => el('li', null, s, el('span', null, label)))))) : [el('p', 'ee-legend-empty', T('legendEmpty'))]));
}

/* ---------------------------------------------------------------- the player */
const player = el('section', 'ee-player');
function renderPlayer() {
	const on_ = S.mode === 'simulate' && !sheet;
	player.hidden = !on_;
	syncJoints();
	if (!on_) { PL.stepEl = null; return; }
	player.setAttribute('aria-label', T('player'));
	if (!outcomes.length) { player.replaceChildren(note(T('noOutcomes'))); return; }
	const n = PL.plan ? PL.plan.steps.length : 0;
	const c = outcomeOf(), controls = el('div', 'ee-controls');
	const stepNo = el('span', 'ee-step-count'); stepNo.setAttribute('aria-live', 'off'); PL.stepEl = stepNo;
	const k = PL.plan ? Math.max(1, PL.plan.steps.filter((s) => s.start <= PL.t + 1e-6).length) : 0;
	stepNo.textContent = F(T('stepOf'), { k, n });
	controls.append(
		button('wb-btn wb-btn-ghost wb-btn-sm ee-play', PL.playing ? T('pause') : T('play'), { icon: PL.playing ? 'pause' : 'play', fk: 'play', disabled: !n, click: () => (PL.playing ? pause() : play()) }),
		button('wb-icon-btn ee-step-btn', null, { icon: 'step-back', title: T('stepBack'), aria: T('stepBack'), fk: 'step-back', disabled: !n, click: () => { const d = doneCount(PL.t); stepTo(PL.t > stepAt(d) + 1e-6 ? stepAt(d) : stepAt(d - 1)); } }),
		button('wb-icon-btn ee-step-btn', null, { icon: 'step-fwd', title: T('stepForward'), aria: T('stepForward'), fk: 'step-fwd', disabled: !n, click: () => stepTo(stepAt(doneCount(PL.t) + 1)) }),
		button('wb-icon-btn ee-step-btn', null, { icon: 'restart', title: T('restart'), aria: T('restart'), fk: 'restart', disabled: !n, click: () => { stepTo(0); if (!calm) play(); } }),
		stepNo);
	const chips = el('div', 'ee-outcomes'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', T('outcomes'));
	for (const o of outcomes) chips.append(button('ee-outcome', o.label, { pressed: o.id === S.outcome, fk: `outcome-${o.id}`, click: () => startOutcome(o.id) }));
	const kids = [controls, chips];
	if (c) {
		kids.push(el('p', 'ee-outcome-says', el('b', null, c.label), ' ', el('span', null, c.says)));
		if (c.context && c.context.length) {
			const d = el('details', 'ee-context', el('summary', null, T('context')), facts(c.context.map((f) => [f.label, val(f.value)])));
			if (PL.contextOpen) d.open = true;
			on(d, 'toggle', () => { PL.contextOpen = d.open; });
			kids.push(d);
		}
	}
	if (screen.words.sampleExercise && A.standing === 'sample') kids.push(note(screen.words.sampleExercise));
	player.replaceChildren(...kids);
}

/* ---------------------------------------------------------------- the inspector */
const inspector = el('section', 'ee-inspector');
const questionWord = { what: T('qWhat'), change: T('qChange'), happened: T('qHappened') };
function renderInspector() {
	JS = null;
	const p = part(S.selected), tabs = el('div', 'wbm-tabs ee-qtabs'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', T('questions'));
	for (const k of ['what', 'change', 'happened']) {
		const b = button('wbm-tab', questionWord[k], { fk: `q-${k}`, click: () => { S.question = k; ui(); } });
		b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(S.question === k)); b.id = `ee-q-${k}`; b.setAttribute('aria-controls', 'ee-qpanel');
		if (S.question === k) b.setAttribute('aria-current', 'page');
		tabs.append(b);
	}
	const panel = el('div', 'ee-qpanel'); panel.id = 'ee-qpanel'; panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', `ee-q-${S.question}`);
	if (!p) panel.append(note(el('p', null, el('b', null, T('nothingSelected'))), el('p', 'wb-note-sub', T('pickPrompt'))));
	else {
		panel.append(el('div', 'ee-part-head', el('h3', 'ee-part-name', nameNode(p)), p.kindDef ? el('span', 'ee-part-kind', p.kindDef.label) : null));
		panel.append(S.question === 'what' ? whatPanel(p) : S.question === 'change' ? changePanel(p) : happenedPanel(p));
	}
	inspector.replaceChildren(el('h2', 'ee-h', ic('inspector'), el('span', null, T('inspector'))), tabs, panel);
}
/* How a rigged part moves: its joints as sliders, Home, and the actions its kind declares. Posing changes nothing kept and makes no
 * ledger entry; while the player plays it owns the joints. */
let JS = null, ACT = 0;
const jointText = (j, v) => `${round(v)} ${j.type === 'revolute' ? T('unitDeg') : T('unitUnits')}`;
const cancelAction = () => { if (ACT) window.cancelAnimationFrame(ACT); ACT = 0; };
function syncJoints() {
	if (!JS) return;
	const p = r.pose(JS.ref);
	if (!p) return;
	for (const row of JS.rows) { const v = p[row.j.id]; row.input.value = v; row.valueEl.textContent = jointText(row.j, v); row.input.disabled = PL.playing; }
	for (const b of JS.controls) b.disabled = PL.playing;
}
function playAction(ref, a) {
	cancelAction();
	const pose = (u) => { r.setJoints({ [ref]: keysAt(a.keys, u) }); POSED.add(ref); syncJoints(); };
	if (calm) { pose(1); return; }
	const t0 = performance.now(), step = (now) => { const u = clamp((now - t0) / (a.seconds * 1000), 0, 1); pose(u); ACT = u < 1 ? window.requestAnimationFrame(step) : 0; };
	ACT = window.requestAnimationFrame(step);
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
function jointsSection(ref) {
	const rig = r.rigOf(ref), board = r.circuitRefs(ref).length > 0;
	JS = null;
	if (!rig && !board) return null;
	if (!rig) return el('div', 'ee-moves', el('h4', 'ee-sub', T('howItMoves')), el('p', 'ee-says', T('triggerBoard')));
	const pose = r.pose(ref), rows = [], controls = [], grid = el('div', 'ee-joints');
	for (const j of rig.joints) {
		const rev = j.type === 'revolute', unit = rev ? T('unitDeg') : T('unitUnits');
		const input = el('input', 'ee-joint-input'); input.type = 'range'; input.min = j.min; input.max = j.max;
		input.step = E.controls.jointStep[j.type]; input.value = pose[j.id]; input.setAttribute('aria-label', j.label); input.disabled = PL.playing;
		const valueEl = val(jointText(j, pose[j.id]), 'span', 'ee-joint-val');
		on(input, 'input', () => { r.setJoints({ [ref]: { [j.id]: Number(input.value) } }); POSED.add(ref); valueEl.textContent = jointText(j, Number(input.value)); });
		rows.push({ j, input, valueEl });
		grid.append(el('div', 'ee-joint',
			el('span', 'ee-joint-name', j.label), el('span', 'ee-joint-type', rev ? T('jointRevolute') : T('jointPrismatic')),
			el('span', 'ee-joint-range', el('span', null, T('jointRange')), ' ', val(`${round(j.min)} … ${round(j.max)} ${unit}`)),
			el('span', 'ee-joint-ctl', input, valueEl)));
	}
	const home = button('wb-btn wb-btn-ghost wb-btn-sm', T('jointHome'), { fk: 'joint-home', disabled: PL.playing, click: () => { cancelAction(); r.setJoints({ [ref]: null }); POSED.delete(ref); HELD.delete(ref); syncJoints(); } });
	controls.push(home);
	const acts = Object.entries(rig.actions || {}).map(([id, a]) => { const b = button('wb-btn wb-btn-ghost wb-btn-sm', a.label, { fk: `joint-action-${id}`, disabled: PL.playing, click: () => playAction(ref, a) }); controls.push(b); return b; });
	JS = { ref, rows, controls };
	const answers = Object.entries(E.triggers).filter(([, name]) => rig.actions && rig.actions[name]).map(([event, name]) => el('li', 'ee-trigger', el('span', 'ee-trigger-when', T(`trigger${cap(event)}`)), el('span', 'ee-trigger-does', rig.actions[name].label)));
	return el('div', 'ee-moves', el('h4', 'ee-sub', T('howItMoves')), grid, answers.length ? el('ul', 'ee-triggers', answers) : null, el('div', 'ee-actions', home, acts), el('p', 'ee-says', T('jointNote')));
}
const standingWord = (k) => (k.standing === 'proposed' ? T('standingProposed') : T('standingDeclared'));
const portLine = (portId, contractId, variants, kindDef) => {
	const kp = kindDef && kindDef.ports.find((x) => x.id === portId);
	return el('li', 'ee-port', el('span', 'ee-port-name', kp ? kp.label : val(portId)), val(contractId, 'code'), (variants || []).map((v) => val(v, 'span', 'ee-variant')));
};
const gotoCard = (cardId, fk) => button('ee-link', null, { fk, click: () => select(cardId) });
function whatPanel(p) {
	const k = p.kindDef, out = [];
	if (k) out.push(el('p', 'ee-kind-says', el('b', null, k.label), ' ', k.meaning));
	const moves = jointsSection(p.ref);
	if (moves) out.push(moves);
	if (p.type === 'card') {
		const c = p.card, within = c.within ? cardById(c.within) : null;
		const inside = gotoCard(c.within, 'goto-within'); if (within) inside.append(val(within.capabilityId));
		out.push(facts([
			[T('rowRevision'), val(c.revision)], [T('rowDigest'), val(c.digest)],
			[T('rowDeclaration'), { current: T('declCurrent'), newer: T('declNewer'), gone: T('declGone'), unreadable: T('declUnreadable') }[c.declaration]],
			[T('rowInside'), within ? inside : null],
			[T('rowTakes'), c.takes ? { request: T('takesRequest'), previous: T('takesPrevious'), nothing: T('takesNothing') }[c.takes] : null],
			[T('rowCalls'), c.calls ? F(c.calls === 1 ? T('calledOnce') : T('calledTimes'), { n: c.calls }) : null],
		]), el('h4', 'ee-sub', T('rowPorts')), el('ul', 'ee-ports', c.ports.map((x) => portLine(x.id, x.contractId, x.variants, k))));
		// What it is composed of: its own circuit, as the board draws it.
		const circuit = A.circuits.find((x) => x.card === c.id);
		out.push(el('h4', 'ee-sub', T('circuitHead')));
		if (circuit) {
			out.push(el('p', 'ee-says', F(T('circuitSays'), { n: circuit.scenarios.reduce((t, sc) => t + sc.cells.length, 0) })));
			for (const sc of circuit.scenarios) out.push(el('p', 'ee-circuit-scenario', sc.label), el('ol', 'ee-ops ee-circuit', sc.cells.map((cl) => el('li', null, val(cl.label), ' ', el('span', 'ee-circuit-kind', C.kinds[cl.kind].label), cl.calls ? [' ', el('span', null, T('callsWord')), ' ', val(capName(cl.calls))] : null))));
		} else out.push(el('p', 'ee-says', T('circuitNone')));
	} else if (p.type === 'cell') {
		const cl = p.cell, calls = cl.calls ? gotoCard(cl.calls, 'goto-called') : null;
		if (calls) calls.append(val(capName(cl.calls)));
		out.push(facts([
			[T('rowPort'), val(cl.kind)], [T('rowRole'), cl.role === 'call' ? T('roleCall') : T('roleStep')], [T('rowCalls'), calls],
			[T('rowDoes'), cl.does], [T('rowPortDigest'), cl.portDigest ? val(cl.portDigest) : null], [T('rowScenario'), p.scenario.label],
			[T('rowOwner'), val(p.card.capabilityId)],
		]));
	} else if (p.type === 'body' || p.type === 'space') {
		const it = p.item, at = S.moved[it.id] || it.at;
		out.push(el('p', 'ee-standing', standingWord(k)), facts([
			[T('rowFrame'), frameLabel(it.frame)], [T('rowPose'), val(point(at, T('unitMm')))], [T('rowYaw'), it.yaw != null ? val(`${it.yaw} ${T('unitDeg')}`) : null],
		]));
	} else if (p.type === 'binding') {
		const b = p.binding, end = (e) => [val(capName(e.card)), ' ', val(e.port)];
		out.push(facts([[T('rowFrom'), end(b.from)], [T('rowTo'), end(b.to)], [T('rowState'), E.wires.states[viewBindings().find((x) => x.id === b.id).state].label]]), el('p', 'ee-says', T('onlyEstateChecks')));
	} else if (p.type === 'link') {
		const l = p.link;
		out.push(facts([[T('rowKind'), E.links.kinds[l.kind].label], [T('rowFrom'), val(l.from)], [T('rowTo'), val(l.to)], [T('rowDoes'), l.label]]));
	} else if (p.type === 'parameter') {
		const def = paramDef(p.param), v = S.moved[p.param.id] || p.param.value, owner = part(p.param.owner);
		const shown = Array.isArray(v) ? point(v, def && def.unit ? def.unit : T('unitMm')) : def && def.unit ? `${v} ${def.unit}` : String(v);
		out.push(facts([
			[T('rowOwner'), owner ? nameNode(owner) : val(p.param.owner)], [T('rowValue'), val(shown)],
			[T('rowFrame'), p.param.frame ? frameLabel(p.param.frame) : null], [T('rowLimit'), p.param.limit ? p.param.limit.text : null],
		]));
	} else if (p.type === 'kind') {
		out.push(el('p', 'ee-standing', standingWord(k)), facts([[T('rowSource'), k.source ? val(k.source) : null]]));
		out.push(el('h4', 'ee-sub', T('rowPorts')), k.ports.length ? el('ul', 'ee-ports', k.ports.map((x) => el('li', 'ee-port', el('span', 'ee-port-name', x.label)))) : el('p', 'ee-says', T('noPorts')));
		out.push(el('h4', 'ee-sub', T('rowParams')));
		if (k.parameters.state === 'declared') out.push(el('ul', 'ee-ports', k.parameters.items.map((i) => el('li', 'ee-port', el('span', 'ee-port-name', i.label), val(i.type), i.unit ? val(i.unit) : null))));
		else out.push(el('p', 'ee-says', k.parameters.state === 'none' ? T('paramsNone') : T('paramsNotRead')));
		out.push(el('h4', 'ee-sub', T('rowEdits')), editList(editsFor(p)));
	}
	return el('div', null, out);
}
const editsFor = (p) => (p.type === 'binding' ? ['disconnect'] : p.type === 'parameter' ? ['set-parameter'] : p.type === 'link' ? [] : p.kindDef ? p.kindDef.edits : []);
function editList(ids) {
	if (!ids.length) return el('p', 'ee-says', T('noEdits'));
	return el('ul', 'ee-edits', ids.map((id) => { const c = chg(id); return el('li', 'ee-edit', el('div', 'ee-edit-head', el('b', null, c.gesture), layerChip(id)), el('p', 'ee-says', c.means), carrier(c)); }));
}
function changePanel(p) {
	const out = [];
	if (p.type === 'cell' && !p.circuit.owned) out.push(note(F(T('notOwned'), { name: p.card.capabilityId })));
	out.push(editList(editsFor(p)));
	if (p.type === 'card' && !sheet) {
		const acts = [], c = p.card, kids = liveCards().some((x) => x.within === c.id);
		if (has('open') && circuitOf(c.id)) acts.push(button('wb-btn wb-btn-ghost wb-btn-sm', S.open.includes(c.id) ? T('actClose') : toolById.open.label, { icon: 'expand', fk: 'act-open', click: () => toggleOpen(c.id) }));
		if (has('enter') && (kids || circuitOf(c.id))) acts.push(button('wb-btn wb-btn-ghost wb-btn-sm', S.entered === c.id ? T('leave') : toolById.enter.label, { icon: 'nest', fk: 'act-enter', click: () => (S.entered === c.id ? leave() : enter(c.id)) }));
		if (p.kindDef.edits.includes('remove')) acts.push(button('wb-btn wb-btn-ghost wb-btn-sm', T('remove'), { icon: 'x', fk: 'act-remove', click: () => removeCard(c.id) }));
		if (acts.length) out.push(el('div', 'ee-actions', acts));
	}
	return el('div', null, out);
}
function happenedPanel(p) {
	const o = S.mode === 'simulate' ? outcomeOf() : null;
	if (!o) return note(T('noRun'));
	const light = o.lights[p.ref] || 'idle', ev = o.evidence.find((x) => x.part === p.ref), st = E.lights.states[light];
	return el('div', null,
		el('p', 'ee-light', dot(st), el('span', null, st.label)),
		ev ? [el('h4', 'ee-sub', T('evidenceHead')), facts(ev.facts.map((f) => [f.label, val(f.value)]))] : el('p', 'ee-says', T('noEvidence')));
}

/* ---------------------------------------------------------------- OV3 */
const ov3 = el('section', 'ee-ov3');
function renderOV3() {
	const out = [el('h2', 'ee-h', ic('proposal'), el('span', null, T('ov3')))];
	if (proposalShown()) {
		const P = A.proposal, mine = [];
		mine.push(chip(E.wires.states.proposed.label, 'ee-proposed'), el('p', 'ee-says', P.summary));
		mine.push(el('h4', 'ee-sub', T('proposalMeaning')), el('ul', 'ee-ops', P.meaning.map((b) => el('li', null, val(`${capName(b.from.card)}.${b.from.port}`), ' ', el('span', null, T('connectsTo')), ' ', val(`${capName(b.to.card)}.${b.to.port}`)))));
		mine.push(el('h4', 'ee-sub', T('proposalLayout')), el('ul', 'ee-ops', P.layout.map((m) => el('li', null, val(capName(m.card)), ' ', el('span', null, T('movesTo')), ' ', val(`${m.at[0]}, ${m.at[1]}`)))));
		mine.push(el('div', 'ee-actions',
			button('wb-btn wb-btn-ghost wb-btn-sm', T('applyMeaning'), { icon: 'meaning', fk: 'apply-meaning', disabled: S.prop.meaning, click: () => applyProposal('meaning') }),
			button('wb-btn wb-btn-ghost wb-btn-sm', T('applyLayout'), { icon: 'layout', fk: 'apply-layout', disabled: S.prop.layout, click: () => applyProposal('layout') }),
			button('wb-btn wb-btn-quiet wb-btn-sm', T('dismiss'), { icon: 'x', fk: 'dismiss', click: dismissProposal })));
		out.push(...mine);
	} else out.push(note(T('ov3Idle')));
	ov3.replaceChildren(...out);
}

/* ---------------------------------------------------------------- review: what promotion would declare */
const review = el('section', 'ee-review');
let declared = false;
function renderReview() {
	const on_ = S.mode === 'review' && !sheet;
	review.hidden = !on_;
	if (!on_) { declared = false; return; }
	const { chain, rest } = wiring(), out = [el('h2', 'ee-h', ic('checklist'), el('span', null, T('promoteTitle'))), el('p', 'ee-says', chg('promote').means)];
	out.push(el('h4', 'ee-sub', T('operations')));
	// Two operations a card, then the answer: the form the estate's promotions are declared in (composition lifecycle 2.7).
	const ops = chain.flatMap((c) => [el('li', null, val(F(T('opRequestName'), { card: c.id })), ' ', el('span', null, T('opRequest')), ' ', val(c.capabilityId)), el('li', null, val(c.id), ' ', el('span', null, T('usesProvider')), ' ', val(c.capabilityId))]);
	if (chain.length) ops.push(el('li', null, val(T('opAnswerName')), ' ', el('span', null, T('opAnswer'))));
	out.push(chain.length ? el('ol', 'ee-ops', ops) : note(T('noOperations')));
	if (rest.length) out.push(el('h4', 'ee-sub', T('unwired')), el('p', 'ee-says', T('unwiredSays')), el('ul', 'ee-ops ee-chips', rest.map((c) => el('li', null, val(c.id)))));
	out.push(el('h4', 'ee-sub', T('boundByReference')));
	out.push(el('ul', 'ee-bound', liveCards().map((c) => el('li', null, val(c.capabilityId), val(c.revision), val(c.digest)))));
	out.push(el('p', 'ee-says', T('layoutNotMeaning')));
	out.push(button('wb-btn wb-btn-primary wb-btn-sm', T('declare'), { icon: 'publish', fk: 'declare', click: () => { declared = true; renderReview(); } }));
	if (declared) { const n = note(T('designDeclares')); n.setAttribute('role', 'status'); out.push(n); }
	review.replaceChildren(...out);
}

/* ---------------------------------------------------------------- the ledger */
const ledger = el('section', 'ee-ledger');
function renderLedger() {
	if (sheet) { ledger.hidden = true; return; }
	const list = el('ol', 'ee-entries'), last = S.entries[S.entries.length - 1];
	for (const en of S.entries) {
		const c = chg(en.change), L = layerOf(en.change);
		const rev = L.moves === 'layout' || L.moves === 'candidate' ? el('span', 'ee-rev', F(T('revMoved'), { layer: L.label, from: en.from, to: en.to })) : null;
		list.append(el('li', 'ee-entry', layerChip(en.change), el('span', 'ee-gesture', c.gesture), el('span', 'ee-what', en.what), rev, en.digest ? [el('span', 'ee-newdigest', T('newDigest')), val(en.digest, 'code')] : null));
	}
	const out = [el('h2', 'ee-h', ic('ledger'), el('span', null, T('ledger')))];
	if (!last) out.push(note(T('ledgerEmpty')));
	else out.push(list, el('div', 'ee-ledger-foot', el('p', 'ee-says', layerOf(last.change).says), carrier(chg(last.change))));
	ledger.replaceChildren(...out); ledger.setAttribute('aria-live', 'polite');
	list.scrollTop = list.scrollHeight;
}

/* ---------------------------------------------------------------- the outline: the same parts as a list */
const outlineEl = el('div', 'ee-outline'); outlineEl.hidden = true;
function renderOutline() {
	outlineEl.hidden = !S.outline; host.hidden = S.outline; toolbar.hidden = S.outline; views.hidden = S.outline; legend.hidden = S.outline;
	if (!S.outline) return;
	const item = (ref, label, cls, ...more) => {
		const b = button(`ee-ol-btn${cls ? ` ${cls}` : ''}`, null, { fk: `ol-${ref}`, pressed: S.selected === ref, click: () => select(ref) }); b.append(label, ...more); return el('li', null, b);
	};
	const out = [el('h2', 'ee-h', ic('outline'), el('span', null, T('outlineTitle')))];
	if (sheet) {
		for (const f of X.kinds) out.push(el('section', 'ee-ol-group', el('h3', 'ee-sub', f.label), el('p', 'ee-says', f.about), el('ul', 'ee-ol', Object.entries(f.kinds).map(([id, kd]) => item(`kind:${id}`, kd.label, null, chip(kd.standing === 'proposed' ? T('proposedShort') : T('declaredShort')))))));
	} else {
		const cards = liveCards(), tree = (parent) => cards.filter((c) => (c.within || null) === parent).map((c) => {
			const circ = S.open.includes(c.id) ? circuitOf(c.id) : null, kids = tree(c.id);
			const li = item(c.id, val(c.capabilityId), null);
			if (kids.length) li.append(el('ul', 'ee-ol', kids));
			if (circ) li.append(el('ul', 'ee-ol', circ.scenarios.map((s) => el('li', null, el('span', 'ee-ol-scn', s.label), el('ul', 'ee-ol', s.cells.map((cl) => item(`${c.id}:${cl.id}`, cl.label, null)))))));
			return li;
		});
		out.push(el('section', 'ee-ol-group', el('h3', 'ee-sub', T('outlineCards')), el('ul', 'ee-ol', tree(null))));
		const group = (title, list) => { if (list.length) out.push(el('section', 'ee-ol-group', el('h3', 'ee-sub', title), el('ul', 'ee-ol', list))); };
		group(T('outlineWires'), viewBindings().map((b) => item(b.id, val(b.id), null, val(`${capName(b.from.card)} ${b.from.port}`), el('span', null, T('connectsTo')), val(`${capName(b.to.card)} ${b.to.port}`), chip(E.wires.states[b.state].label))));
		group(T('outlineBodies'), (A.bodies || []).map((b) => item(b.id, b.label, null, chip(C.kinds[b.kind].label))));
		group(T('outlineSpaces'), (A.annotations || []).filter((a) => a.kind && !a.measure).map((a) => item(a.id, a.label, null, chip(C.kinds[a.kind].label))));
		group(T('outlineParams'), (A.parameters || []).map((p) => item(p.id, paramDef(p).label, null)));
	}
	outlineEl.replaceChildren(...out);
}

/* ---------------------------------------------------------------- the page */
const frameBox = el('div', 'ee-frame', host, outlineEl, legend);
const stage = el('div', 'ee-stage', toolbar, views, frameBox);
const view = el('div', 'ee-view', stage, player);
const side = el('div', 'ee-side', review, inspector, ov3);
root.replaceChildren(journey, view, side, ledger);
if (q.get('embed') === '1') { journey.hidden = true; root.classList.add('is-embed'); }
if (sheet) { player.hidden = true; ledger.hidden = true; review.hidden = true; }

function ui() {
	const a = document.activeElement, fk = a && a.dataset ? a.dataset.fk : null;
	renderBar(); renderJourney(); renderTools(); renderPlayer(); renderReview(); renderInspector(); renderOV3(); renderLedger(); renderLegend(); renderOutline();
	stage.classList.toggle('is-outline', S.outline);
	if (fk && a !== document.activeElement) {
		const n = document.querySelector(`[data-fk="${fk}"]`);
		if (n && !n.disabled) n.focus({ preventScroll: true });
	}
}
on(window, 'hashchange', () => { if (S && (location.hash === '#outline') !== S.outline) toggleOutline(location.hash === '#outline'); });

if (sheet) r.loadSheet(); else r.load(A);
const first = screen.states.find((s) => s.id === q.get('state')) || screen.states[0];
loadState(first, true);
window.SFXEstateView = {
	ready: false, renderer: r,
	state: () => ({ page: screen.page, state: S.state.id, mode: S.mode, tool: S.tool, selected: S.selected, question: S.question, meaning: S.meaning, layout: S.layout, entries: S.entries.length, ...(S.mode === 'simulate' && PL.plan ? { t: round(PL.t), period: round(PL.plan.period) } : {}), ...r.snapshot() }),
};
window.requestAnimationFrame(() => { r.resize(); r.setCamera(S.auto()); window.SFXEstateView.ready = true; });
})();
