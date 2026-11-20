/* Learning Studio spatial view (design draft 0.5, never ships): the controller. Each figure gains Spatial next to Flat: its view data
 * (script.sp-data, v4) becomes the physical objects of data/spatial-objects.json, drawn by spatial-renderer.js. This file owns what the
 * figure's own controls already did and keeps them in step: the Trace picker, the stop control, the step bar, the inspector, the chips,
 * the keyboard, expand, deep links and the SMIL clock the dot follows. It also draws screens/objects.html's sheet (data-sp-specimen).
 * Link spatial-theme.css, spatial.css, then spatial-objects.js, spatial-renderer.js, spatial.js (all deferred, in that order).
 * Deep links: ?sp-figure=SECTION&sp-mode=spatial|flat&sp-flow=N&sp-step=K&sp-select=NODE&sp-view=top|tilted&sp-expand=1&sp-still=1.
 * Script: window.SFXSpatial = { figures, mode, pick, step, play, pause, select, view, expand, state, drawList }; a change dispatches
 * 'sfx:spatial-state' on the figure. Plain ES2020. */
(() => {
'use strict';
const doc = document, NS = 'http://www.w3.org/2000/svg', KEY = 'sfx.spatial.mode';
const TURN = 0.35, TILT = 0.25, KEY_TURN = 15, KEY_TILT = 5, ZOOM_KEY = 1.25, ZOOM_TOOL = 1.3, WHEEL = 0.0016, WHEEL_PINCH = 0.006;
const mq = (q) => (window.matchMedia ? window.matchMedia(q) : { matches: false });
const reduced = mq('(prefers-reduced-motion: reduce)'), coarse = mq('(pointer: coarse)');
const figs = [];
let raf = 0, C = window.SFXSpatialObjects;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const make = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const icon = (name, cls = 'wb-i wb-i-xs') => {
	const s = doc.createElementNS(NS, 'svg'), u = doc.createElementNS(NS, 'use');
	s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + name); s.appendChild(u);
	return s;
};
const setIcon = (svg, name) => svg.firstChild.setAttribute('href', '#i-' + name);
const attrs = (e, o) => { for (const k in o) e.setAttribute(k, o[k]); return e; };
const pressed = (e, on) => e.setAttribute('aria-pressed', on ? 'true' : 'false');
const remembered = () => { try { return window.sessionStorage.getItem(KEY); } catch (e) { return null; } };
const remember = (v) => { try { window.sessionStorage.setItem(KEY, v); } catch (e) { /* private window */ } };
const ms = () => (reduced.matches ? 0 : C.camera.easeMs);

/* ---------------------------------------------------------------- the clock (the figure's SMIL) */
const flowN = (f) => { const r = f.el.querySelector('.dg-pick-input:checked'); return r ? Number(r.value) : f.data.flows[0].n; };
const stopped = (f) => { const b = f.el.querySelector('.dg-stop-input'); return !!(b && b.checked); };
const isRun = (f) => f.s.clock === 'playing' && !stopped(f) && !reduced.matches;
const clockRuns = (f) => !!f.r && isRun(f) && !(f.det && !f.det.open);
const timing = (f, n) => {
	if (f.tm[n]) return f.tm[n];
	const c = (f.tm[n] = { dur: 0, edges: {} });
	const g = f.svg.querySelector('g.dg-motion.dg-flow[data-flow="' + n + '"]') || f.svg.querySelector('g.dg-motion:not(.dg-flow)');
	const pre = '#' + f.data.prefix + '-route-';
	if (g) g.querySelectorAll('animateMotion').forEach((am) => {
		const mp = am.querySelector('mpath'), h = mp && mp.getAttribute('href');
		if (!h || h.indexOf(pre) !== 0) return;
		const id = h.slice(pre.length), kt = am.getAttribute('keyTimes').split(';').map(Number), e = c.edges[id];
		c.dur = parseFloat(am.getAttribute('dur'));
		if (!e) c.edges[id] = { s: kt[1], e: kt[2] }; else { e.s = Math.min(e.s, kt[1]); e.e = Math.min(e.e, kt[2]); }
	});
	return c;
};
const arrival = (f, k) => { const c = timing(f, flowN(f)), e = c.edges[f.flow().edges[k - 1]]; return e ? e.e * c.dur : 0; };
const clockStep = (f) => {
	const c = timing(f, flowN(f)), t = c.dur ? f.svg.getCurrentTime() % c.dur : 0;
	let k = 1;
	f.flow().edges.forEach((id, i) => { const e = c.edges[id]; if (e && e.s * c.dur <= t) k = i + 1; });
	return k;
};
const curStep = (f) => (f.s.clock === 'step' ? f.s.step : clockStep(f));
/* The dot: the edge it is on and how far along it (0..1). At a step it stands at the end of its edge. */
const dotAt = (f) => {
	const c = timing(f, flowN(f)), edges = f.flow().edges;
	if (!c.dur) return null;
	let i = 0, t;
	if (f.s.clock === 'step') { i = f.s.step - 1; t = arrival(f, f.s.step); } else {
		t = f.svg.getCurrentTime() % c.dur;
		edges.forEach((id, j) => { const e = c.edges[id]; if (e && e.s * c.dur <= t) i = j; });
	}
	const e = c.edges[edges[i]];
	return e ? { edge: edges[i], t: clamp((t - e.s * c.dur) / Math.max(0.001, (e.e - e.s) * c.dur), 0, 1) } : null;
};

/* ---------------------------------------------------------------- state */
const stateOf = (f) => {
	const s = f.s, r3 = (v) => Math.round(v * 1000) / 1000, cam = f.r ? f.r.cam : { tilt: 0, az: 0 };
	return {
		diagram: f.data.diagram, section: f.section, mode: s.mode, flow: flowN(f), step: curStep(f), steps: f.flow().edges.length, playing: isRun(f) && !!f.r,
		stopped: stopped(f), selected: s.selected, view: s.kind, tilt: r3(cam.tilt), azimuth: r3(cam.az), zoom: f.r ? r3(f.r.zoom()) : 1, expanded: s.expanded, renderer: f.r ? f.r.renderer : null,
	};
};
const emit = (f) => { f.pending = 0; if (f.data) f.el.dispatchEvent(new CustomEvent('sfx:spatial-state', { bubbles: true, detail: stateOf(f) })); };
const emitSoon = (f) => { if (f.data && !f.pending) f.pending = window.setTimeout(() => emit(f), 100); };
/* Tell the renderer what the figure's controls say now: the selection, the arriving object, the step's arc, the dot, what is off the picked flow. */
const sync = (f) => {
	if (!f.r) return;
	const edges = f.flow().edges, k = curStep(f), cur = f.edgesById[edges[k - 1]], n = flowN(f), picked = f.data.flows.length > 1;
	f.r.setState({
		selectedId: f.s.selected, currentId: cur ? cur.to : null, activeEdge: edges[k - 1] || null, reached: edges.slice(0, k - 1), tags: edges,
		dim: picked ? f.data.nodes.filter((nd) => !nd.on.includes(n)).map((nd) => nd.id) : [], dot: dotAt(f),
	});
};

const tick = () => {
	raf = 0;
	let again = false;
	for (const f of figs) {
		if (!f.visible || !clockRuns(f)) continue;
		const k = clockStep(f);
		sync(f); again = true;
		if (k !== f.lastStep) { f.lastStep = k; updateUi(f); emit(f); }
	}
	if (again) raf = window.requestAnimationFrame(tick);
};
const wake = () => { if (!raf) raf = window.requestAnimationFrame(tick); };
const reapply = (f) => {
	if (!f.r) return;
	if (f.s.clock !== 'playing') f.svg.pauseAnimations();
	sync(f); updateUi(f); wake();
};
const restoreClock = (f) => {
	f.s.clock = 'playing';
	if (stopped(f) || reduced.matches || (f.det && !f.det.open)) f.svg.pauseAnimations(); else f.svg.unpauseAnimations();
};

const stepTexts = (f) => {
	const text = f.el.querySelector('.dg-text'), label = f.flow().label;
	if (!text) return [];
	const p = [...text.querySelectorAll('p.dg-flow-name')].find((x) => x.textContent.trim() === label);
	let ol = p && p.nextElementSibling;
	if (!ol || ol.tagName !== 'OL') ol = text.querySelector('ol.dg-steps');
	return ol ? [...ol.children].map((li) => li.textContent.replace(/\s+/g, ' ').trim()) : [];
};
const goStep = (f, k) => {
	const s = f.s;
	s.clock = 'step'; s.step = clamp(k, 1, f.flow().edges.length);
	f.svg.pauseAnimations(); f.svg.setCurrentTime(Math.max(0, arrival(f, s.step) - 0.02));
	sync(f); updateUi(f); wake(); emit(f);
};
const pickFlow = (f, n) => { const r = f.el.querySelector('.dg-pick-input[value="' + n + '"]'); if (r && !r.checked) r.click(); };

/* ---------------------------------------------------------------- selection and the inspector */
const select = (f, id) => {
	f.s.selected = id = id && f.nodes[id] ? id : null;
	if (f.chips) for (const li of f.chips.children) pressed(li.firstChild, li.firstChild.dataset.id === id);
	sync(f); renderInspector(f); emit(f);
};
const renderInspector = (f) => {
	const box = f.inspector, id = f.s.selected, d = f.data;
	if (!box) return;
	box.textContent = '';
	if (!id) { box.appendChild(make('p', 'sp-empty', 'Pick an object to see what crosses it.')); return; }
	const n = f.nodes[id], dl = make('dl', 'sp-ins');
	const row = (term, text) => { const dd = make('dd', null, text); dl.append(make('dt', null, term), dd); return dd; };
	const link = (label, fn, cls = 'sp-link') => { const b = make('button', cls, label); b.type = 'button'; b.addEventListener('click', fn); return b; };
	box.appendChild(make('h4', 'sp-ins-h', n.label)); box.appendChild(dl);
	row('Type', C.types[n.object].label);
	row('Means', C.types[n.object].meaning);
	row('Inside', d.groups.find((g) => g.id === n.group).label);
	const note = d.notes.find((x) => x.node === id);
	if (note) row('Note', note.label);
	for (const [title, key, other] of [['Comes in from', 'to', 'from'], ['Goes out to', 'from', 'to']]) {
		const list = d.edges.filter((e) => e[key] === id);
		if (!list.length) continue;
		const dd = row(title);
		for (const e of list) {
			const item = dd.appendChild(make('span', 'sp-ins-edge'));
			item.appendChild(link(f.nodes[e[other]].label, () => select(f, e[other])));
			if (e.label) item.appendChild(make('span', 'sp-ins-label', e.label));
		}
	}
	const fls = n.on.map((k) => d.flows.find((fl) => fl.n === k)).filter((fl) => fl && fl.label);
	if (fls.length) {
		const dd = row('On these flows');
		for (const fl of fls) {
			const b = link(fl.label, () => pickFlow(f, fl.n), 'sp-flow');
			if (fl.n === flowN(f)) b.setAttribute('aria-current', 'true');
			dd.appendChild(b);
		}
	}
};
/* The nearest object in a direction on the screen. */
const nearest = (f, dir) => {
	const at = (id) => f.r.screen(id), cur = f.s.selected && at(f.s.selected), o = cur || { x: f.frame.clientWidth / 2, y: f.frame.clientHeight / 2 };
	let best = null, bs = 1e12;
	for (const n of f.data.nodes) {
		const p = at(n.id);
		if (!p || n.id === f.s.selected) continue;
		const dx = p.x - o.x, dy = p.y - o.y, along = dx * dir[0] + dy * dir[1];
		if (cur && along <= 2) continue;
		const score = cur ? along + 2 * Math.abs(dx * dir[1] - dy * dir[0]) : Math.hypot(dx, dy);
		if (score < bs) { bs = score; best = n.id; }
	}
	return best;
};

const updateUi = (f) => {
	if (!f.built || !f.prev) return;
	const s = f.s, steps = f.flow().edges.length, k = curStep(f), run = isRun(f), off = stopped(f) || reduced.matches;
	f.stepCount.textContent = 'Step ' + k + ' of ' + steps;
	f.stepText.textContent = stepTexts(f)[k - 1] || '';
	f.stepText.setAttribute('aria-live', run ? 'off' : 'polite');
	f.prev.disabled = k <= 1; f.next.disabled = k >= steps; f.play.disabled = off;
	f.play.lastChild.textContent = run ? 'Pause' : 'Play'; setIcon(f.play.firstChild, run ? 'pause' : 'play');
	pressed(f.tool.top, s.kind === 'top'); pressed(f.tool.tilted, s.kind === 'tilted');
	const label = s.expanded ? 'Collapse' : 'Expand';
	f.tool.expand.setAttribute('aria-label', label); f.tool.expand.title = label; setIcon(f.tool.expand.firstChild, label.toLowerCase());
};
const refresh = (f) => {
	updateUi(f); sync(f); renderInspector(f);
	for (const li of f.chips.children) pressed(li.firstChild, li.firstChild.dataset.id === f.s.selected);
};
const setSwitch = (f) => { for (const b of f.sw.children) pressed(b, b.dataset.mode === f.s.mode); };

/* ---------------------------------------------------------------- the camera */
/* A view is a camera the renderer fits to the whole scene. It stays fitted (also when the viewport changes) until a hand moves it. */
const view = (f, kind, o) => {
	if (!f.r) enter(f, { instant: true, kind });
	f.s.kind = kind === 'top' ? 'top' : 'tilted'; f.auto = () => f.r.preset(f.s.kind);
	f.r.animateTo(f.auto(), o && o.instant ? 0 : ms()).then(() => { updateUi(f); emitSoon(f); });
	updateUi(f); emit(f);
	return stateOf(f);
};
const manual = (f) => { f.auto = null; f.frame.classList.add('sp-seen'); updateUi(f); };
const refit = (f) => { f.auto = () => f.r.preset(f.s.kind); f.r.animateTo(f.auto(), ms() && 220); emitSoon(f); };
const zoomBy = (f, k) => { manual(f); f.r.zoomAt(k); emitSoon(f); };

/* Pointer and keyboard on the camera, shared by a figure and the object sheet. */
const gestures = (f, on) => {
	const fr = f.frame, r = () => f.r, ptrs = new Map();
	let g = null;
	const rel = (x, y) => { const b = fr.getBoundingClientRect(); return [x - b.left - fr.clientLeft - fr.clientWidth / 2, y - b.top - fr.clientTop - fr.clientHeight / 2]; };
	const two = () => { const [a, b] = [...ptrs.values()]; return [...rel((a.x + b.x) / 2, (a.y + b.y) / 2), Math.hypot(a.x - b.x, a.y - b.y)]; };
	on(fr, 'contextmenu', (e) => e.preventDefault());
	on(fr, 'pointerdown', (e) => {
		if (e.target.closest('.sp-tools, .sp-pill') || (e.pointerType === 'mouse' && e.button > 2)) return;
		r().stop(); f.drag = true; fr.classList.add('sp-seen');
		ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
		try { fr.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
		const c = r().cam;
		if (ptrs.size === 1) g = { kind: e.button > 0 || e.shiftKey ? 'pan' : 'turn', x: e.clientX, y: e.clientY, az: c.az, tilt: c.tilt, px: c.px, py: c.py, moved: false };
		else if (ptrs.size === 2) { const [mx, my, dist] = two(); g = { kind: 'pinch', dist, mx, my, d: c.dist, px: c.px, py: c.py, moved: true }; }
	});
	on(fr, 'pointermove', (e) => {
		if (!ptrs.has(e.pointerId) || !g) return;
		ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (g.kind === 'pinch') {
			if (ptrs.size < 2) return;
			const [cx, cy, dist] = two(), k = dist / Math.max(1, g.dist);
			r().setCamera({ dist: g.d / k, px: cx - (g.mx - g.px) * k, py: cy - (g.my - g.py) * k });
		} else {
			const dx = e.clientX - g.x, dy = e.clientY - g.y;
			if (!g.moved && Math.hypot(dx, dy) < 4) return;
			if (!g.moved) { g.moved = true; fr.classList.add('sp-grabbing'); }
			if (g.kind === 'turn') r().setCamera({ az: g.az - dx * TURN, tilt: g.tilt - dy * TILT });
			else r().setCamera({ px: g.px + dx, py: g.py + dy });
		}
		manual(f); emitSoon(f);
	});
	const up = (e) => {
		if (!ptrs.delete(e.pointerId)) return;
		if (ptrs.size) { g = null; return; }
		fr.classList.remove('sp-grabbing'); f.drag = false;
		if (g && !g.moved && g.kind !== 'pinch' && e.type === 'pointerup' && f.pick) { const [x, y] = rel(e.clientX, e.clientY); f.pick(r().pick(x + fr.clientWidth / 2, y + fr.clientHeight / 2)); }
		g = null;
	};
	on(fr, 'pointerup', up); on(fr, 'pointercancel', up);
	on(fr, 'wheel', (e) => {
		e.preventDefault(); r().stop(); manual(f);
		const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), [mx, my] = rel(e.clientX, e.clientY);
		r().zoomAt(Math.exp(-dy * (e.ctrlKey ? WHEEL_PINCH : WHEEL)), mx, my); emitSoon(f);
	}, { passive: false });
	return (e) => {
		const c = r().cam, k = e.key, lk = k.toLowerCase();
		if (e.shiftKey && /^Arrow/.test(k)) {
			manual(f);
			r().animateTo({ ...c, tilt: clamp(c.tilt + (k === 'ArrowUp' ? KEY_TILT : k === 'ArrowDown' ? -KEY_TILT : 0), 0, C.camera.limits.tiltMax), az: c.az + (k === 'ArrowRight' ? -KEY_TURN : k === 'ArrowLeft' ? KEY_TURN : 0) }, ms() && 160);
			emitSoon(f); return true;
		}
		if (k === '+' || k === '=') zoomBy(f, ZOOM_KEY);
		else if (k === '-' || k === '_') zoomBy(f, 1 / ZOOM_KEY);
		else if (k === '0') refit(f);
		else if (lk === 't' || lk === 'v') f.viewKey(lk === 't' ? 'top' : 'tilted');
		else return false;
		return true;
	};
};
/* The camera's buttons, in a toolbar over the viewport. */
const toolbar = (f, on, extra) => {
	const tools = attrs(make('div', 'sp-tools'), { role: 'toolbar', 'aria-label': 'Camera' });
	f.frame.appendChild(tools); f.added.push(tools); f.tool = {};
	for (const [id, ic, label, fn] of [
		['top', 'viewpoint', 'Top view', () => f.viewKey('top')], ['tilted', 'cube', 'Tilted view', () => f.viewKey('tilted')],
		['zoom-out', 'zoom-out', 'Zoom out', () => zoomBy(f, 1 / ZOOM_TOOL)], ['zoom-in', 'zoom-in', 'Zoom in', () => zoomBy(f, ZOOM_TOOL)], ['fit', 'fit', 'Fit', () => refit(f)], ...extra,
	]) {
		const b = attrs(make('button', 'wb-icon-btn sp-tool'), { type: 'button', 'aria-label': label, title: label });
		b.appendChild(icon(ic, 'wb-i wb-i-sm')); tools.appendChild(b); f.tool[id] = b; on(b, 'click', fn);
	}
	const hint = make('p', 'sp-hint', coarse.matches ? 'Drag to turn. Pinch to zoom.' : 'Drag to turn. Scroll to zoom. Arrow keys pick an object.');
	f.frame.appendChild(hint); f.added.push(hint);
};
/* The renderer, in the frame, with the camera fitted and the controller's handlers wired. */
const open = (f, o) => {
	f.frame.classList.add('sp-viewport'); f.frame.tabIndex = 0;
	f.frame.setAttribute('aria-label', f.label);
	f.r = new window.SFXSpatialRenderer(f.frame, {
		catalog: C, onSelect: (id) => f.pick(id), onFallback: () => { f.frame.dataset.renderer = 'canvas2d'; },
		onResize: () => { if (f.auto && !f.drag) { f.r.setCamera(f.auto()); emitSoon(f); } },
	});
	f.frame.dataset.renderer = f.r.renderer;
	f.r.setScene(o.scene);
};

/* ---------------------------------------------------------------- a figure */
const KEYS = [
	['Arrow keys', 'Select the nearest object in that direction.'], ['Enter or Space', 'Select the focused object.'], ['Escape', 'Clear the selection and collapse the figure.'],
	['Shift with arrows', 'Turn and tilt the scene.'], ['Plus and minus', 'Zoom in and out.'], ['0', 'Fit the whole scene.'], ['T and V', 'Top view and tilted view.'],
	['[ and ]', 'Previous and next step.'], ['P', 'Play or pause.'],
];
const build = (f) => {
	const d = f.data, sig = { signal: (f.ac = new AbortController()).signal }, on = (e, ev, fn, opt) => e.addEventListener(ev, fn, { signal: sig.signal, ...opt });
	f.built = true; f.added = [];
	const add = (parent, node, before) => { parent.insertBefore(node, before || null); f.added.push(node); return node; };
	f.pick = (id) => select(f, id);
	f.viewKey = (kind) => view(f, kind);
	toolbar(f, on, [['expand', 'expand', 'Expand', () => expand(f, !f.s.expanded)]]);
	const bar = f.bar = attrs(add(f.frame.parentNode, make('div', 'sp-stepbar'), f.frame.nextSibling), { role: 'group', 'aria-label': 'Steps' });
	const btn = (label, ic, fn) => {
		const b = attrs(make('button', 'wb-btn wb-btn-ghost wb-btn-sm sp-step-btn'), { type: 'button' });
		b.append(icon(ic), label); on(b, 'click', fn); bar.appendChild(b); return b;
	};
	f.prev = btn('Previous', 'step-back', () => goStep(f, curStep(f) - 1));
	f.play = btn('Play', 'play', () => (isRun(f) ? goStep(f, curStep(f)) : play(f)));
	f.next = btn('Next', 'step-fwd', () => goStep(f, curStep(f) + 1));
	f.stepCount = bar.appendChild(make('span', 'sp-step-count'));
	f.stepText = bar.appendChild(make('p', 'sp-step-text'));
	const side = add(f.frame.parentNode, make('div', 'sp-side'), bar.nextSibling);
	f.inspector = attrs(side.appendChild(make('section', 'sp-inspector')), { 'aria-label': 'Object inspector', 'aria-live': 'polite' });
	f.chips = attrs(side.appendChild(make('ul', 'sp-chips')), { 'aria-label': 'Components' });
	for (const n of d.nodes) {
		const b = attrs(make('button', 'sp-chip', n.label), { type: 'button', 'data-id': n.id, 'aria-pressed': 'false' });
		on(b, 'click', () => select(f, n.id)); f.chips.appendChild(make('li')).appendChild(b);
	}
	const keys = add(f.el.querySelector(':scope > .dg-tools') || f.el, make('details', 'sp-keys')), dl = make('dl');
	keys.append(make('summary', null, 'Keys'), dl);
	for (const [k, t] of KEYS) dl.append(make('dt', null, k), make('dd', null, t));
	const camera = gestures(f, on);
	const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
	on(f.frame, 'keydown', (e) => {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		const k = e.key, pill = e.target.closest('.sp-pill'), lk = k.toLowerCase();
		let used = true;
		f.frame.classList.add('sp-seen');
		if (camera(e)) used = true;
		else if (dirs[k]) { const id = nearest(f, dirs[k]); if (id) { select(f, id); const p = f.frame.querySelector('.sp-pill[data-id="' + id + '"]'); if (p) p.focus({ preventScroll: true }); } }
		else if ((k === 'Enter' || k === ' ') && pill) select(f, pill.dataset.id);
		else if (k === '[' || k === ']') goStep(f, curStep(f) + (k === ']' ? 1 : -1));
		else if (lk === 'p') { if (!f.play.disabled) f.play.click(); }
		else used = false;
		if (used) e.preventDefault();
	});
	on(f.el, 'keydown', (e) => {
		if (e.key !== 'Escape' || !f.r || (!f.s.selected && !f.s.expanded)) return;
		e.preventDefault(); e.stopPropagation();
		select(f, null); if (f.s.expanded) expand(f, false);
	});
	on(f.el, 'change', (e) => {
		if (!f.r) return;
		if (e.target.matches('.dg-pick-input')) { if (f.s.clock === 'step') goStep(f, 1); else { f.lastStep = 0; reapply(f); } refresh(f); }
		else if (e.target.matches('.dg-stop-input')) reapply(f);
		emit(f);
	});
	if (f.det) on(f.det, 'toggle', () => reapply(f));
};

/* Expand: a fixed layer over #wb-view's rectangle, resized with it; a placeholder holds the page's height and #wb-view stops scrolling. */
const place = (f) => {
	const v = doc.getElementById('wb-view'), r = v ? v.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }, st = f.el.style;
	st.left = r.left + 'px'; st.top = r.top + 'px'; st.width = r.width + 'px'; st.height = r.height + 'px';
	f.el.classList.toggle('sp-wide', r.width >= 1100); f.el.scrollTop = 0;
	const above = f.frame.offsetTop; // from the layer's own top: the layer is the frame's offset parent
	st.setProperty('--sp-vh', Math.max(480, r.height - above - f.bar.offsetHeight - 26) + 'px');
};
const unlayer = (f, focus) => {
	if (!f.hold) return;
	const v = doc.getElementById('wb-view');
	if (f.ro) f.ro.disconnect();
	f.ro = null; f.hold.remove(); f.hold = null;
	for (const k of ['left', 'top', 'width', 'height', '--sp-vh']) f.el.style.removeProperty(k);
	f.el.classList.remove('sp-expanded', 'sp-wide');
	if (v) { v.classList.remove('sp-locked'); if (v.scrollTop !== f.scroll) v.scrollTop = f.scroll; }
	if (!f.el.getAttribute('style')) f.el.removeAttribute('style');
	if (focus && f.tool) f.tool.expand.focus({ preventScroll: true });
};
const expand = (f, v) => {
	if (!f.r) enter(f, { instant: true });
	if (!!v === !!f.hold) return stateOf(f);
	f.s.expanded = !!v;
	if (v) {
		const wb = doc.getElementById('wb-view');
		f.scroll = wb ? wb.scrollTop : 0;
		f.hold = f.el.parentNode.insertBefore(make('div', 'sp-hold'), f.el); f.hold.style.height = f.el.getBoundingClientRect().height + 'px';
		if (wb) wb.classList.add('sp-locked');
		f.el.classList.add('sp-expanded'); place(f);
		if (wb && window.ResizeObserver) { f.ro = new window.ResizeObserver(() => place(f)); f.ro.observe(wb); }
		f.frame.focus({ preventScroll: true });
	} else unlayer(f, true);
	f.r.resize(); if (f.auto) f.r.setCamera(f.auto());
	updateUi(f); emit(f); return stateOf(f);
};
const play = (f) => {
	if (!f.r) enter(f, { instant: true });
	if (stopped(f) || reduced.matches) return stateOf(f);
	f.s.clock = 'playing'; f.lastStep = 0;
	if (f.det && !f.det.open) f.svg.pauseAnimations(); else f.svg.unpauseAnimations();
	updateUi(f); wake(); emit(f); return stateOf(f);
};
const pause = (f) => { if (!f.r) enter(f, { instant: true }); goStep(f, curStep(f)); return stateOf(f); };

/* Spatial in: the objects stand, seen from above, and the camera eases to the tilted view. Out: the figure's own drawing again. */
const enter = (f, o = {}) => {
	if (f.r) return Promise.resolve(stateOf(f));
	const s = f.s, instant = !!o.instant || reduced.matches, kind = o.kind || 'tilted';
	build(f);
	f.el.classList.add('sp-on');
	try { open(f, { scene: f.data }); } catch (e) {
		teardown(f); f.el.classList.add('sp-failed'); f.chose = true; setSwitch(f);
		return Promise.reject(e);
	}
	s.mode = 'spatial'; s.clock = 'playing'; s.kind = kind; f.lastStep = 0;
	f.auto = () => f.r.preset(s.kind);
	setSwitch(f); refresh(f); wake();
	if (instant || kind === 'top') { f.r.setCamera(f.auto()); emit(f); return Promise.resolve(stateOf(f)); }
	const top = f.r.preset('top'), target = f.auto();
	f.r.setCamera(top); emit(f);
	return f.r.animateTo(target, ms()).then(() => { emit(f); return stateOf(f); });
};
const teardown = (f) => {
	if (f.ac) f.ac.abort();
	if (f.r) { f.r.dispose(); f.r = null; }
	(f.added || []).forEach((n) => n.remove());
	f.added = []; f.built = false; f.drag = false; f.auto = null;
	unlayer(f, false);
	f.frame.removeAttribute('style'); f.frame.removeAttribute('tabindex'); f.frame.removeAttribute('aria-label'); f.frame.removeAttribute('data-renderer');
	f.frame.classList.remove('sp-viewport', 'sp-grabbing', 'sp-seen');
	f.el.classList.remove('sp-on', 'sp-expanded');
	if (!f.el.getAttribute('style')) f.el.removeAttribute('style');
	restoreClock(f);
};
const leave = (f) => {
	if (!f.r) return Promise.resolve(stateOf(f));
	Object.assign(f.s, { mode: 'flat', expanded: false }); setSwitch(f);
	teardown(f); emit(f);
	return Promise.resolve(stateOf(f));
};

const init = (el) => {
	const q = (sel) => el.querySelector(':scope > ' + sel), frame = q('.dg-frame'), cap = q('.dg-cap'), script = q('script.sp-data');
	const stage = frame && frame.querySelector(':scope > .sp-stage'), svg = stage && stage.querySelector(':scope > svg.dg');
	let data = null;
	try { data = JSON.parse(script.textContent); } catch (e) { /* not a spatial figure */ }
	if (!cap || !svg || !data) return;
	const f = {
		el, data, frame, stage, svg, section: el.getAttribute('data-section'), det: el.closest('[data-flow-reveal]'), label: 'Spatial view of ' + (cap.textContent || '').replace(/\s+/g, ' ').trim(),
		nodes: {}, edgesById: {}, tm: {}, visible: false, r: null,
		s: { mode: 'flat', clock: 'playing', step: 1, kind: 'tilted', expanded: false, selected: null },
	};
	// What view data v3 leaves to the figure: a flow's name is its Trace picker's label; a node is on a flow when that flow's edges touch it.
	const names = {};
	el.querySelectorAll('.dg-pick').forEach((l) => { const r = l.querySelector('.dg-pick-input'); if (r) names[r.value] = l.textContent.trim(); });
	data.edges.forEach((e) => { f.edgesById[e.id] = e; });
	data.flows.forEach((fl) => { fl.label = names[fl.n] || ''; fl.touch = new Set(); fl.edges.forEach((id) => { fl.touch.add(f.edgesById[id].from); fl.touch.add(f.edgesById[id].to); }); });
	data.nodes.forEach((n) => { f.nodes[n.id] = n; n.on = data.flows.filter((fl) => fl.touch.has(n.id)).map((fl) => fl.n); });
	f.flow = () => data.flows.find((x) => x.n === flowN(f)) || data.flows[0];
	f.sw = attrs(make('span', 'sp-switch'), { role: 'group', 'aria-label': 'Presentation' });
	for (const [m, ic, label] of [['flat', 'figure', 'Flat'], ['spatial', 'cube', 'Spatial']]) {
		const b = attrs(make('button', 'sp-opt'), { type: 'button', 'data-mode': m });
		b.append(icon(ic), label); pressed(b, m === 'flat');
		b.addEventListener('click', () => { f.chose = true; remember(m); if (m === 'spatial') enter(f).catch(() => {}); else leave(f); });
		f.sw.appendChild(b);
	}
	cap.appendChild(f.sw);
	figs.push(f);
};
const figureOf = (fig) => figs.find((f) => f.el === fig);
const A = (fn) => (fig, ...a) => { const f = figureOf(fig); return f ? fn(f, ...a) : null; };
const api = {
	figures: () => figs.map((f) => ({ el: f.el, diagram: f.data.diagram, section: f.section })),
	mode: (fig, m, o) => { const f = figureOf(fig); return f ? (m === 'spatial' ? enter(f, o) : leave(f)) : Promise.reject(new Error('Not a spatial figure')); },
	pick: A((f, n) => { pickFlow(f, n); return stateOf(f); }), step: A((f, k) => { if (!f.r) enter(f, { instant: true }); goStep(f, k); return stateOf(f); }), play: A(play), pause: A(pause),
	select: A((f, id) => { if (!f.r) enter(f, { instant: true }); select(f, id); return stateOf(f); }), view: A(view), expand: A(expand), state: A(stateOf),
	drawList: A((f) => (f.r ? f.r.drawList() : null)), snapshot: A((f) => (f.r ? f.r.snapshot() : null)),
};
const deepLink = () => {
	const q = new URLSearchParams(window.location.search), f = figs.find((x) => x.section === q.get('sp-figure'));
	if (!f) return;
	f.chose = true;
	for (let d = f.el.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
	if (q.get('sp-flow')) pickFlow(f, Number(q.get('sp-flow')));
	if (q.get('sp-mode') === 'spatial') {
		if (f.nodes[q.get('sp-select')]) f.s.selected = q.get('sp-select');
		enter(f, { instant: true, kind: q.get('sp-view') === 'top' ? 'top' : 'tilted' }).catch(() => {});
		f.el.scrollIntoView({ block: 'start' });
		if (q.get('sp-expand') === '1') expand(f, true);
		if (q.get('sp-step')) goStep(f, Number(q.get('sp-step'))); else if (q.get('sp-still') === '1') goStep(f, curStep(f));
	}
	if (q.get('sp-mode') !== 'spatial') f.el.scrollIntoView({ block: 'start' });
};

/* ---------------------------------------------------------------- the object sheet: each family a plate, every type of it on the plate */
/* The sheet as view data v4 (no figure, no edges): each family of the catalog is a group laid out by C.specimen, its types standing in rows. */
const specimen = () => {
	const S = C.specimen, u = C.world.unit;
	const fams = C.families.map((fam) => ({ fam, types: Object.keys(C.types).filter((id) => C.types[id].family === fam.id) })).filter((x) => x.types.length);
	const rows = (x) => Math.ceil(x.types.length / S.columns), width = (S.columns - 1) * S.gap[0] + 2 * S.margin;
	const bands = [];
	for (let i = 0; i < fams.length; i += S.across) bands.push(fams.slice(i, i + S.across));
	const bandDepth = bands.map((band) => (Math.max(...band.map(rows)) - 1) * S.gap[1] + S.margin + S.room);
	const totalW = Math.min(S.across, fams.length) * width + (Math.min(S.across, fams.length) - 1) * S.gutter[0], totalD = bandDepth.reduce((n, d) => n + d, 0) + (bands.length - 1) * S.gutter[1];
	const nodes = [], groups = [], boxOf = (x0, z0, w, d) => [Math.round((x0 - totalW / 2) * u), Math.round((z0 - totalD / 2) * u), Math.round(w * u), Math.round(d * u)];
	let z0 = 0;
	bands.forEach((band, bi) => {
		band.forEach((x, ci) => {
			const x0 = ci * (width + S.gutter[0]);
			groups.push({ id: x.fam.id, label: x.fam.label, box: boxOf(x0, z0, width, bandDepth[bi]) });
			x.types.forEach((id, i) => {
				const row = Math.floor(i / S.columns), inRow = Math.min(S.columns, x.types.length - row * S.columns), col = i % S.columns;
				const px = (x0 + width / 2 + (col - (inRow - 1) / 2) * S.gap[0] - totalW / 2) * u, pz = (z0 + S.margin + row * S.gap[1] - totalD / 2) * u;
				nodes.push({ id, label: C.types[id].label, group: x.fam.id, object: id, box: [Math.round(px), Math.round(pz), 0, 0] });
			});
		});
		z0 += bandDepth[bi] + S.gutter[1];
	});
	const box = [Math.min(...groups.map((g) => g.box[0])), Math.min(...groups.map((g) => g.box[1]))];
	box.push(Math.max(...groups.map((g) => g.box[0] + g.box[2])) - box[0], Math.max(...groups.map((g) => g.box[1] + g.box[3])) - box[1]);
	return { v: 4, diagram: 'every-object', prefix: 'sheet', viewBox: [0, 0], content: box, scale: 1, groups, nodes, notes: [], edges: [], flows: [] };
};
/* A type in the sheet's inspector: its word, its family, what it means and what it is made of. */
const typeInspector = (box, id) => {
	box.textContent = '';
	if (!id) { box.appendChild(make('p', 'sp-empty', 'Pick an object to see what it means.')); return; }
	const type = C.types[id], dl = make('dl', 'sp-ins'), row = (term, text) => dl.append(make('dt', null, term), make('dd', null, text));
	box.appendChild(make('h4', 'sp-ins-h', type.label)); box.appendChild(dl);
	row('Family', C.families.find((x) => x.id === type.family).label); row('Means', type.meaning); row('Made of', type.parts.length + (type.parts.length === 1 ? ' part' : ' parts'));
};
const initSpecimen = (frame) => {
	const f = { el: frame, frame, added: [], s: { kind: 'tilted' }, label: frame.getAttribute('aria-label') || 'Every object', tm: {} }, sig = new AbortController(), on = (e, ev, fn, opt) => e.addEventListener(ev, fn, { signal: sig.signal, ...opt });
	const scene = specimen(), sel = { id: null }, box = doc.querySelector('[data-sp-specimen-inspector]');
	frame.removeAttribute('role'); frame.removeAttribute('aria-label');
	f.pick = (id) => { sel.id = id; f.r.setState({ selectedId: id }); if (box) typeInspector(box, id); };
	f.viewKey = (kind) => { f.s.kind = kind; f.auto = () => f.r.preset(kind); f.r.animateTo(f.auto(), ms()); pressed(f.tool.top, kind === 'top'); pressed(f.tool.tilted, kind === 'tilted'); };
	open(f, { scene });
	toolbar(f, on, []);
	const camera = gestures(f, on);
	on(frame, 'keydown', (e) => { if (!e.ctrlKey && !e.metaKey && !e.altKey && camera(e)) e.preventDefault(); });
	f.auto = () => f.r.preset('tilted'); f.r.setCamera(f.auto()); pressed(f.tool.tilted, true); pressed(f.tool.top, false);
	if (box) typeInspector(box, null);
	window.SFXSpatialSheet = { drawList: () => f.r.drawList(), snapshot: () => f.r.snapshot(), view: f.viewKey, select: f.pick, scene: () => scene, selected: () => sel.id };
};

const start = () => {
	C = window.SFXSpatialObjects;
	const sheet = doc.querySelector('[data-sp-specimen]');
	if (sheet && C && window.SFXSpatialRenderer) initSpecimen(sheet);
	doc.querySelectorAll('figure.dg-figure').forEach(init);
	if (!figs.length) return;
	if (window.IntersectionObserver) {
		const io = new window.IntersectionObserver((entries) => {
			for (const e of entries) {
				const f = figs.find((x) => x.el === e.target);
				f.visible = e.isIntersecting;
				if (f.visible && !f.chose && !f.r && remembered() === 'spatial') { f.chose = true; enter(f).catch(() => {}); }
			}
			wake();
		}, { rootMargin: '120px' });
		figs.forEach((f) => io.observe(f.el));
	} else figs.forEach((f) => { f.visible = true; });
	window.SFXSpatial = api;
	deepLink();
};
if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})();
