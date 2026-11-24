/* The infographic runtime (public/js/infographic.js): plays an infographic's time over the SVG its figure drew, on the scene layer's clock
 * (window.SFXTimeline, public/js/scene-timeline.js), from the data the figure carries (its data-ig-data attribute). It builds no markup and holds no
 * word, color, size or timing of its own: what moves and when is the clock's answer for the moment; how a thing moves is its type's rig, keyed in the
 * data; the camera's pad, limits, glide and ease, the speeds and every word are the layer's. Each frame it asks the clock where the picked trace is and
 * sets, through the hooks the figure drew (contracts/ui/infographic-hooks.json): each dot on its link's route, its trail behind it; each thing's joints
 * (a slide, a turn, a growth, a light) for the action it plays (an arrival, a light, a pick); each channel a tween moves (how shown a part is, how much
 * of a link is drawn, how far a thing has risen); the words printed on a face; the caption; the step; and the camera, which frames what the direction
 * turns it to and glides there, until the person moves it. Without a script the figure stands at rest, its traces links.
 *
 * A page holds any number of figures (a lesson's Reveal flows): play(figure) plays one, keeping everything it holds in its own closure, and plays it
 * once. Every figure on the page plays at load. A Reveal flow's figure is drawn when it first opens: its placeholder (a link, [data-ig-src], which with no
 * script opens the figure's own page) is fetched then and the figure it brings put in its place. A figure never writes the page's address: where it starts
 * is the data's start (trace, step, view, play, tour, t, expand), and a layout or theme picked swaps the figure for the server's figure at its own address
 * (data-ig-href) with the state it stands at, in place; the sentences the placement keeps around its drawing (a note above it, more words in its text
 * version) move across to the new figure's slots.
 */
(function () {
'use strict';

const fmt = (n) => String(Math.round(n * 100) / 100);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const CAPTIONS = 'sfx.learning.infographic.captions';
const keptCaptions = () => { try { return localStorage.getItem(CAPTIONS); } catch { return null; } };
const keepCaptions = (on) => { try { localStorage.setItem(CAPTIONS, on ? 'on' : 'off'); } catch { /* a private window keeps nothing */ } };

/* ------------------------------------------------------------------ the server's figure, in place */
/** The first infographic figure of the page at an address, as the server draws it. @param {string} url @returns {Promise<Element>} */
function figureAt(url) {
	return window.fetch(url, { headers: { Accept: 'text/html' }, credentials: 'same-origin', cache: 'no-store' })
		.then((res) => { if (!res.ok) throw new Error('page ' + res.status); return res.text(); })
		.then((text) => {
			const found = new window.DOMParser().parseFromString(text, 'text/html').querySelector('figure[data-ig-figure]');
			if (!found) throw new Error('no figure');
			return document.importNode(found, true);
		});
}
/** A figure put on the page: played, and its Spatial view's scene started. @param {Element} figure */
function begin(figure) {
	play(figure);
	const scene = figure.querySelector('[data-sl-figure]');
	if (window.SFXScene && scene) window.SFXScene.start(scene);
}
/** The page at an address, and its first infographic figure in place of `old`, carrying across what the placement keeps around its drawing (its note,
 * its extra words); with no figure, or no answer, the link as a page with no script would follow it. @param {Element} old @param {string} url */
function swap(old, url) {
	figureAt(url)
		.then((next) => {
			if (!old.isConnected) return;
			const note = old.querySelector('[data-ig-own="note"]'), noteSlot = next.querySelector('[data-ig-slot="note"]');
			if (note && noteSlot) noteSlot.replaceWith(note);
			const extra = old.querySelector('[data-ig-own="extra"]'), extraSlot = next.querySelector('[data-ig-slot="extra"]');
			if (extra && extraSlot) extraSlot.replaceWith(extra);
			// An expanded figure is laid back as its successor takes its place, which opens expanded (start.expand) and lays itself over the view again.
			if (old.classList.contains('is-expanded')) window.SFXScene.layOver(old, false);
			old.replaceWith(next);
			begin(next);
		})
		.catch(() => { location.assign(url); });
}

/* A Reveal flow's figure is fetched when its Reveal flow first opens: the placeholder link takes the figure's place and the figure plays. A figure that
 * cannot be had leaves the link, which opens it as a page. */
const asked = new WeakSet();
/** Every placeholder a disclosure holds itself (not in a closed one inside it). @param {Element} disclosure */
function opened(disclosure) {
	for (const link of disclosure.querySelectorAll('[data-ig-src]')) {
		if (link.closest('details') !== disclosure || asked.has(link)) continue;
		asked.add(link);
		figureAt(/** @type {string} */ (link.getAttribute('data-ig-src')))
			.then((next) => { if (link.isConnected) { link.replaceWith(next); begin(next); } })
			.catch(() => { asked.delete(link); });
	}
}

/* ------------------------------------------------------------------ one figure */
/** Take over one figure and play it. A figure already taken over is left alone. @param {Element} figure */
function play(figure) {
	if (figure.hasAttribute('data-ig-ready') || !window.SFXTimeline) return;
	const D = JSON.parse(figure.getAttribute('data-ig-data'));
	const S = D.start || {};
	const svg = figure.querySelector('[data-ig-svg]');
	const frameEl = figure.querySelector('[data-ig-frame]');
	const captionEl = figure.querySelector('[data-ig-caption]');
	const stepEl = figure.querySelector('[data-ig-step]');
	const stillEl = figure.querySelector('[data-ig-still]');
	const TIME = window.SFXTimeline.make(D.scene, D.settings);
	const choice = D.scene.choices.length ? D.scene.choices[0].id : null;

	/* What the figure drew, found once by its hooks: each thing's groups (one per layer it is drawn in), the bodies its channels move and its joints; each
	 * link's group and body; each route the dots ride; each drawn link's mask; the dot pool and each trail copy. */
	const things = new Map();
	for (const g of svg.querySelectorAll('[data-ig-thing]')) {
		const id = g.getAttribute('data-ig-thing');
		if (!things.has(id)) things.set(id, { groups: [], bodies: [], joints: new Map(), faces: [], set: new Map() });
		const t = things.get(id);
		t.groups.push(g);
		const body = g.querySelector('[data-ig-body]');
		if (body) t.bodies.push(body);
		for (const j of g.querySelectorAll('[data-ig-joint]')) {
			const jid = j.getAttribute('data-ig-joint');
			if (!t.joints.has(jid)) t.joints.set(jid, []);
			t.joints.get(jid).push(j);
		}
		for (const f of g.querySelectorAll('[data-ig-face]')) t.faces.push({ el: f, face: f.getAttribute('data-ig-face'), was: f.textContent });
	}
	const links = new Map();
	for (const g of svg.querySelectorAll('[data-ig-link]')) links.set(g.getAttribute('data-ig-link'), { group: g, body: g.querySelector('[data-ig-body]'), set: new Map() });
	const routes = new Map();
	for (const p of svg.querySelectorAll('[data-ig-route]')) routes.set(p.getAttribute('data-ig-route'), { path: p, length: p.getTotalLength() });
	const draws = new Map();
	for (const p of svg.querySelectorAll('[data-ig-draw]')) draws.set(p.getAttribute('data-ig-draw'), p);
	const dots = [];
	for (const g of svg.querySelectorAll('[data-ig-dot]')) {
		const k = Number(g.getAttribute('data-ig-dot')), j = Number(g.getAttribute('data-ig-trail'));
		(dots[k] = dots[k] || [])[j] = { el: g, shows: g.getAttribute('data-ig-shows'), on: false };
	}
	const onParts = svg.querySelectorAll('[data-ig-on]');
	const backdropId = Object.keys(D.things).find((id) => D.things[id].backdrop);
	const backdrop = backdropId && things.has(backdropId) ? things.get(backdropId).groups.map((g) => g.querySelector('[data-ig-art]')).find(Boolean) : null;

	/* Whether a value an element was last given changes: each attribute is set, by name, only when it does. */
	const memo = new Map();
	const changes = (el, key, value) => { let m = memo.get(el); if (!m) memo.set(el, (m = {})); if (m[key] === value) return false; m[key] = value; return true; };

	/* -------------------------------------------------------------- the trace and its path on the clock */
	const flowOf = (id) => D.flows.find((f) => f.id === id);
	let trace = flowOf(S.trace) ? S.trace : D.trace, P = TIME.path(choice ? { [choice]: trace } : {});
	// The part that plays again: the picked trace, or, with none picked (a sheet, every trace at once), everything after the opening.
	const traceStart = () => (flowOf(trace) ? P.played(flowOf(trace).from) : P.played(D.opened || 0));
	const traceEnd = () => (flowOf(trace) ? P.played(flowOf(trace).to) : P.seconds);
	const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
	let still = reduce.matches;
	let clock = still || !D.scene.time.autoplay ? traceStart() : 0;
	let playing = !still && D.scene.time.autoplay;
	let speed = 0;
	let following = Boolean((D.scene.direction && D.scene.direction.rules && D.scene.direction.rules.length) || (D.settings.direction.rules || []).length);
	const kept = keptCaptions();
	let captions = kept === null ? D.captions : kept === 'on';
	const picked = new Map();
	/* A figure opened at a moment (start.t, seconds) stands there, paused unless it says start.play. */
	if (typeof S.t === 'number') { clock = clamp(S.t || 0, 0, P.seconds); playing = Boolean(S.play); still = false; }
	/* Autoplay traces: with more than one trace to pick between, each plays in turn, the next from its start as one ends, round again after the last, in
	 * either view; a trace picked plays and the turn goes on from it. The data's time says whether it starts on (start.tour false, as a layout or theme
	 * swap carries a viewer's off, says otherwise), and its toggle beside the chips turns it on and off. */
	let tour = Boolean(D.tour) && S.tour !== false;
	/* A figure opened at a step of its trace (start.step, from 1, as the Layout drop-down carries it across layouts) stands at that step's start, paused unless start.play. */
	if (typeof S.step === 'number' && flowOf(trace)) {
		const id = flowOf(trace).chapters[S.step - 1], c = P.chapters.find((x) => x.id === id);
		if (c) { clock = c.start + 1e-4; playing = Boolean(S.play) && !still; }
	}
	const touring = () => tour && Boolean(choice) && D.flows.length > 1;
	const nextTrace = () => { const k = D.flows.findIndex((f) => f.id === trace); return D.flows[(k + 1) % D.flows.length].id; };

	/* -------------------------------------------------------------- how a thing moves: its type's rig */
	const ease = (u) => u * u * (3 - 2 * u);
	/** The joints an action sets, elapsed seconds in: each joint eased between the keys either side that name it, held at its last once the action ends
	 * (or round again when it loops), so a key need name only the joints it moves. */
	function keysAt(action, elapsed, loop) {
		const u = loop ? ((elapsed / action.seconds) % 1 + 1) % 1 : clamp(elapsed / action.seconds, 0, 1), out = {};
		for (const j of new Set(action.keys.flatMap((k) => Object.keys(k.joints)))) {
			let a = null, b = null;
			for (const k of action.keys) { if (!(j in k.joints)) continue; if (k.at <= u) a = k; else { b = k; break; } }
			out[j] = !a ? b.joints[j] : !b ? a.joints[j] : a.joints[j] + (b.joints[j] - a.joints[j]) * ease(clamp((u - a.at) / (b.at - a.at), 0, 1));
		}
		return out;
	}
	/** A joint's transform at a value, its parent's first. */
	function transformOf(type, J, v, values, pivots) {
		const parent = J.parent ? type.joints.find((x) => x.id === J.parent) : null;
		const before = parent ? transformOf(type, parent, values[parent.id] !== undefined ? values[parent.id] : parent.home, values, pivots) + ' ' : '';
		const [px, py] = pivots[J.id] || [0, 0];
		if (J.type === 'prismatic') { const s = J.axis[0] === '-' ? -1 : 1; return before + (J.axis.slice(-1) === 'x' ? `translate(${fmt(s * v)} 0)` : `translate(0 ${fmt(s * v)})`); }
		if (J.type === 'revolute') return before + `rotate(${fmt(v)} ${fmt(px)} ${fmt(py)})`;
		if (J.type === 'scale') return before + `translate(${fmt(px)} ${fmt(py)}) scale(${fmt(v)}) translate(${fmt(-px)} ${fmt(-py)})`;
		return before;
	}
	function pose(id, values) {
		const t = things.get(id), info = D.things[id], type = info && D.types[info.type];
		if (!t || !type) return;
		for (const J of type.joints) {
			const els = t.joints.get(J.id);
			if (!els) continue;
			const v = values && values[J.id] !== undefined ? values[J.id] : J.home;
			for (const el of els) {
				if (J.type === 'light') {
					const o = fmt(v);
					if (changes(el, 'opacity', o)) el.setAttribute('opacity', o);
					// A light riding a joint that slides, turns or grows stands where that joint puts it.
					const tf = J.parent ? transformOf(type, J, v, values || {}, info.pivots) : '';
					if (tf && changes(el, 'transform', tf)) el.setAttribute('transform', tf);
				}
				else { const tf = transformOf(type, J, v, values || {}, info.pivots); if (changes(el, 'transform', tf)) el.setAttribute('transform', tf); }
			}
		}
	}

	/* -------------------------------------------------------------- the camera: a view of the canvas, framing what the direction turns it to */
	const C = D.camera, canvas = [0, 0, D.W, D.H];
	/* The drawing's own shape, which a sheet's figure takes (it scrolls with the page instead of fitting the window): set before the camera measures. */
	figure.style.setProperty('--ig-aspect', String(D.W / D.H));
	/* The camera frames in the drawing's own shape, as the page lays it out, so what it frames fills the frame: the whole canvas at home, centred. */
	let aspect = D.W / D.H;
	const measure = () => { const r = svg.getBoundingClientRect(); if (r.width > 0 && r.height > 0) aspect = r.width / r.height; };
	const homeView = () => (aspect > D.W / D.H ? [(D.W - D.H * aspect) / 2, 0, D.H * aspect, D.H] : [0, (D.H - D.W / aspect) / 2, D.W, D.W / aspect]);
	measure();
	let view = homeView(), glide = null, lastFocus = null;
	function fitted(box, zoom) {
		let [x, y, w, h] = box;
		x -= C.pad; y -= C.pad; w += 2 * C.pad; h += 2 * C.pad;
		if (w / h > aspect) { const nh = w / aspect; y -= (nh - h) / 2; h = nh; } else { const nw = h * aspect; x -= (nw - w) / 2; w = nw; }
		const full = homeView()[2], cx = x + w / 2, cy = y + h / 2, z = clamp(full / (w / (zoom || 1)), 1, C.most), nw = full / z, nh = nw / aspect;
		return bounded([cx - nw / 2, cy - nh / 2, nw, nh]);
	}
	/** A view kept on the canvas: one smaller than the canvas stays inside it; one larger is centred on it. */
	function bounded(v) {
		const [x, y, w, h] = v;
		return [w <= D.W ? clamp(x, 0, D.W - w) : (D.W - w) / 2, h <= D.H ? clamp(y, 0, D.H - h) : (D.H - h) / 2, w, h];
	}
	function framing(ids, zoom) {
		const boxes = ids.map((id) => D.things[id] && D.things[id].box).filter(Boolean);
		if (!boxes.length) return homeView();
		const x0 = Math.min(...boxes.map((b) => b[0])), y0 = Math.min(...boxes.map((b) => b[1])), x1 = Math.max(...boxes.map((b) => b[0] + b[2])), y1 = Math.max(...boxes.map((b) => b[1] + b[3]));
		return fitted([x0, y0, x1 - x0, y1 - y0], zoom);
	}
	const [e1, e2, e3, e4] = C.ease;
	/** The camera's ease: a cubic Bézier through (e1, e2) and (e3, e4), as the layer's data gives it. */
	function bezier(u) {
		let t = u;
		for (let i = 0; i < 8; i++) { const x = 3 * (1 - t) * (1 - t) * t * e1 + 3 * (1 - t) * t * t * e3 + t * t * t - u, dx = 3 * (1 - t) * (1 - t) * e1 + 6 * (1 - t) * t * (e3 - e1) + 3 * t * t * (1 - e3); if (Math.abs(x) < 1e-5 || !dx) break; t = clamp(t - x / dx, 0, 1); }
		return 3 * (1 - t) * (1 - t) * t * e2 + 3 * (1 - t) * t * t * e4 + t * t * t;
	}
	function glideTo(target, seconds, now) {
		if (!seconds) { glide = null; setView(target); return; }
		glide = { from: view.slice(), to: target, t0: now, seconds };
	}
	function setView(v) {
		view = v;
		const box = v.map(fmt).join(' ');
		if (changes(svg, 'viewBox', box)) svg.setAttribute('viewBox', box);
		if (backdrop && D.parallax) {
			const k = D.parallax, r = canvas.map((h, i) => h + (v[i] - h) * k);
			if (changes(backdrop, 'rect', r.map(fmt).join(' '))) { backdrop.setAttribute('x', fmt(r[0])); backdrop.setAttribute('y', fmt(r[1])); backdrop.setAttribute('width', fmt(r[2])); backdrop.setAttribute('height', fmt(r[3])); }
		}
	}
	function aim(focus, now) {
		const key = focus ? focus.key : null;
		if (!following || key === lastFocus) return;
		lastFocus = key;
		glideTo(focus ? framing(focus.frame, focus.zoom) : homeView(), focus ? focus.glide : C.glide, now);
	}

	/* -------------------------------------------------------------- one moment, drawn */
	const home1 = (name) => (D.channels[name] ? D.channels[name].home : 0);
	function draw(now) {
		const a = P.authored(clock), s = P.at(a);
		// Each thing: its joints for the action it plays (a pick over the clock's), its channels, where a move has it.
		for (const [id, t] of things) {
			const info = D.things[id], type = info && D.types[info.type];
			let values = null;
			const pick = picked.get(id);
			if (pick !== undefined && type && type.actions[D.flow.pick] && (now - pick) / 1000 < type.actions[D.flow.pick].seconds) values = keysAt(type.actions[D.flow.pick], (now - pick) / 1000, false);
			else {
				const p = s.pose[id];
				if (p && type && type.actions[p.action]) values = keysAt(type.actions[p.action], p.elapsed, p.loop);
			}
			if (type) pose(id, values);
			const show = id + '|show' in s.opacity ? s.opacity[id + '|show'] : home1('show'), rise = id + '|rise' in s.opacity ? s.opacity[id + '|rise'] : home1('rise');
			let dx = 0, dy = rise;
			if (s.place[id] && info) { dx = s.place[id].at[0] - (info.box[0] + info.box[2] / 2); dy += s.place[id].at[2] - (info.box[1] + info.box[3] / 2); }
			const o = fmt(show), tf = `translate(${fmt(dx)} ${fmt(dy)})`;
			for (const body of t.bodies) { if (changes(body, 'opacity', o)) body.setAttribute('opacity', o); if (changes(body, 'transform', tf)) body.setAttribute('transform', tf); }
			// A face's printed words; words a print track says are captions, so with Captions off the face stands blank.
			for (const f of t.faces) { const printed = s.printing[id + '|' + f.face]; const words = printed ? (printed.said && !captions ? '' : printed.show) : f.was; if (f.el.textContent !== words) f.el.textContent = words; }
		}
		for (const [id, l] of links) {
			const show = id + '|show' in s.opacity ? s.opacity[id + '|show'] : home1('show'), drawn = id + '|draw' in s.opacity ? s.opacity[id + '|draw'] : home1('draw');
			const o = fmt(show), off = fmt(1 - drawn);
			if (l.body && changes(l.body, 'opacity', o)) l.body.setAttribute('opacity', o);
			const mask = draws.get(id);
			if (mask && changes(mask, 'stroke-dashoffset', off)) mask.setAttribute('stroke-dashoffset', off);
		}
		// The dots: each where its link's route has it, its trail where the clock had it a moment before.
		const ago = [s];
		for (let j = 1; j <= D.dot.count; j++) ago.push(P.at(P.authored(Math.max(0, clock - j * D.dot.lag))));
		for (let k = 0; k < dots.length; k++) {
			const head = s.dots[k];
			for (let j = 0; j < dots[k].length; j++) {
				const d = dots[k][j];
				if (!d) continue;
				const at = head && !still ? (j === 0 ? head : ago[j].dots.find((x) => x.link === head.link)) : null;
				const r = at && routes.get(at.link);
				if (!r) { if (d.on) { d.el.setAttribute('opacity', '0'); changes(d.el, 'opacity', '0'); d.on = false; } continue; }
				const p = r.path.getPointAtLength(at.u * r.length), tf = `translate(${fmt(p.x)} ${fmt(p.y)})`;
				if (changes(d.el, 'transform', tf)) d.el.setAttribute('transform', tf);
				if (changes(d.el, 'opacity', d.shows)) d.el.setAttribute('opacity', d.shows);
				d.on = true;
			}
		}
		// The caption, the step, and the camera.
		const said = captions && s.caption ? s.caption.text : '';
		if (captionEl.textContent !== said) captionEl.textContent = said;
		captionEl.hidden = !said;
		const f = flowOf(trace), k = f && s.chapter ? f.chapters.indexOf(s.chapter.id) : -1;
		const step = k >= 0 ? fill(D.words.stepOf, { k: k + 1, n: f.chapters.length }) : clock < traceStart() - 1e-6 ? D.words.opening : '';
		if (stepEl.textContent !== step) stepEl.textContent = step;
		aim(s.focus, now);
		if (glide) {
			const u = clamp((now - glide.t0) / 1000 / glide.seconds, 0, 1), e = bezier(u);
			setView(glide.from.map((v, i) => v + (glide.to[i] - v) * e));
			if (u >= 1) glide = null;
		}
	}

	/* -------------------------------------------------------------- the loop */
	let raf = 0, last = 0;
	function frame(now) {
		raf = 0;
		// The figure was swapped out: the loop ends with it.
		if (!figure.isConnected) return;
		const dt = last ? Math.min(D.time.frameCap, (now - last) / 1000) : 0;
		last = now;
		if (playing) {
			clock += dt * D.time.speeds[speed];
			if (clock >= traceEnd()) {
				if (touring()) setTrace(nextTrace());
				else if (D.scene.time.loop) { clock = traceStart() + ((clock - traceEnd()) % Math.max(1e-6, traceEnd() - traceStart())); lastFocus = null; }
				else { clock = traceEnd(); setPlaying(false); }
			}
		}
		draw(now);
		if (playing || glide || picked.size) {
			for (const [id, at] of picked) { const type = D.types[(D.things[id] || {}).type]; if (!type || !type.actions[D.flow.pick] || (now - at) / 1000 > type.actions[D.flow.pick].seconds) picked.delete(id); }
			raf = requestAnimationFrame(frame);
		} else last = 0;
	}
	const request = () => { if (!raf) raf = requestAnimationFrame(frame); };

	/* -------------------------------------------------------------- the controls */
	const pressed = (b, on) => {
		if (!b) return;
		b.setAttribute('aria-pressed', on ? 'true' : 'false');
		const word = on ? b.getAttribute('data-ig-label-on') : b.getAttribute('data-ig-label-off');
		if (word) { b.setAttribute('aria-label', word); b.setAttribute('title', word); }
	};
	const tools = {};
	for (const b of figure.querySelectorAll('[data-ig-time]')) tools[b.getAttribute('data-ig-time')] = b;
	for (const b of figure.querySelectorAll('[data-ig-tool]')) tools[b.getAttribute('data-ig-tool')] = b;
	function setPlaying(on) {
		playing = on;
		pressed(tools.play, on);
		if (on) { if (clock >= traceEnd() - 1e-6) clock = traceStart(); last = 0; request(); }
	}
	/** The picked trace's parts lit, the rest dimmed, and its chip current. */
	function markTrace() {
		for (const part of onParts) part.classList.toggle('is-off', !(part.getAttribute('data-ig-on') || '').split(' ').includes(trace));
		for (const a of figure.querySelectorAll('[data-ig-trace]')) { if (a.getAttribute('data-ig-trace') === trace) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
	}
	function setTrace(id) {
		if (!flowOf(id)) return;
		trace = id;
		P = TIME.path(choice ? { [choice]: trace } : {});
		markTrace();
		clock = traceStart();
		lastFocus = null;
		if (shown === 'spatial') { tellScene(!still); return; }
		if (!still) setPlaying(true);
		request();
	}
	/* Its two views, in this one figure: Flat (this drawing) and Spatial (the scene layer's own figure of the same infographic, played by the scene layer's
	 * runtime on the same clock values). One trace, one time and one captions choice for both: showing Spatial shows the scene on the trace picked, at the
	 * moment this clock stands at, playing if this was, with captions if these show; picking a trace while it shows takes the scene there too; showing Flat
	 * hides the scene, paused, and this clock goes on from the moment the scene answers it stood at, playing if it was, captions as the scene had them. The scene is told only once its runtime is ready (it loads its artwork first),
	 * and only while Spatial still shows then; while Flat shows, the scene stands paused out of sight. */
	const spatialEl = figure.querySelector('[data-ig-spatial]');
	const sceneFigure = spatialEl ? spatialEl.querySelector('[data-sl-figure]') : null;
	const toolsEl = figure.querySelector('[data-ig-tools]');
	let shown = 'flat', resume = false;
	function whenSceneReady(fn) {
		if (!sceneFigure) return;
		if (sceneFigure.hasAttribute('data-sl-ready')) { fn(); return; }
		const watch = new MutationObserver(() => { if (sceneFigure.hasAttribute('data-sl-ready')) { watch.disconnect(); fn(); } });
		watch.observe(sceneFigure, { attributes: true });
	}
	/* The scene told what to show: the trace and the moment, whether it plays, and (only as the view switches to it: while it shows, Captions is its own)
	 * whether captions show. */
	const tellScene = (on, more = {}) => whenSceneReady(() => { if (shown === 'spatial') sceneFigure.dispatchEvent(new CustomEvent('sl-show', { detail: { choose: choice ? { [choice]: trace } : {}, at: clock, play: on, ...more } })); });
	function showView(next) {
		if (!spatialEl || next === shown) return;
		shown = next;
		const spatial = shown === 'spatial';
		frameEl.hidden = spatial;
		spatialEl.hidden = !spatial;
		if (toolsEl) toolsEl.hidden = spatial;
		for (const a of figure.querySelectorAll('[data-ig-view]')) { if (a.getAttribute('data-ig-view') === shown) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
		if (spatial) { resume = playing; setPlaying(false); tellScene(resume && !still, { captions }); }
		else {
			const back = {};
			if (sceneFigure) sceneFigure.dispatchEvent(new CustomEvent('sl-hide', { detail: back }));
			if (typeof back.at === 'number') clock = clamp(back.at, 0, P.seconds);
			if (typeof back.captions === 'boolean' && back.captions !== captions) { captions = back.captions; pressed(tools.captions, captions); keepCaptions(captions); }
			if ((typeof back.playing === 'boolean' ? back.playing : resume) && !still) setPlaying(true);
			lastFocus = null;
			request();
		}
	}
	/* The scene does not loop itself: at its end it says so, and it plays on as this view does, from the trace's start when the infographic loops. */
	if (sceneFigure) sceneFigure.addEventListener('sl-end', () => {
		if (shown !== 'spatial') return;
		if (touring()) setTrace(nextTrace());
		else if (D.scene.time.loop) { clock = traceStart(); tellScene(true); }
	});
	function stepTo(delta) {
		const f = flowOf(trace);
		if (!f || !f.chapters.length) return;
		const starts = f.chapters.map((id) => (P.chapters.find((c) => c.id === id) || { start: traceStart() }).start);
		let k = starts.length - 1;
		while (k > 0 && starts[k] > clock + 1e-6) k--;
		if (delta < 0 && clock - starts[k] > D.time.backWithin) delta = 0;
		clock = starts[clamp(k + delta, 0, starts.length - 1)] + 1e-4;
		lastFocus = null;
		request();
	}
	function zoomBy(k, cx, cy) {
		following = false;
		pressed(tools.follow, false);
		const full = homeView()[2], z = clamp((full / view[2]) * k, 1, C.most), w = full / z, h = w / aspect;
		const px = cx === undefined ? view[0] + view[2] / 2 : cx, py = cy === undefined ? view[1] + view[3] / 2 : cy;
		const fx = (px - view[0]) / view[2], fy = (py - view[1]) / view[3];
		glide = null;
		setView(bounded([px - fx * w, py - fy * h, w, h]));
		request();
	}

	const layoutPick = figure.querySelector('[data-ig-layout]'), layoutGo = figure.querySelector('[data-ig-layout-go]');
	/* Where this figure stands, for the server's drawing of it to open there: its own address (data-ig-href: the placement's own members) with its layout,
	 * trace and view, Expand and Autoplay, playing if it is; within one layout its moment (t), across layouts the step it is at (step: two layouts' times
	 * differ, a trace's steps do not) and the theme it stands in. The Spatial view answers its own moment. */
	const stepAt = (at) => { const f = flowOf(trace); if (!f) return 0; const s = P.at(P.authored(at)); return s.chapter ? f.chapters.indexOf(s.chapter.id) + 1 : 0; };
	function standing(sameTime) {
		const u = new URL(figure.getAttribute('data-ig-href'), window.location.href);
		let at = clock, on = playing;
		if (shown === 'spatial' && sceneFigure) { const back = {}; sceneFigure.dispatchEvent(new CustomEvent('sl-hide', { detail: back })); if (typeof back.at === 'number') { at = back.at; on = Boolean(back.playing); } }
		if (layoutPick) u.searchParams.set('layout', layoutPick.value);
		if (trace && choice) u.searchParams.set('trace', trace);
		if (shown === 'spatial') u.searchParams.set('view', 'spatial');
		if (sameTime) u.searchParams.set('t', String(Math.round(at * 1000) / 1000));
		else {
			const k = stepAt(at);
			if (k > 0) u.searchParams.set('step', String(k));
			// Another layout keeps the theme the figure stands in: a layout picked is no theme picked.
			const theme = figure.getAttribute('data-theme');
			if (theme) u.searchParams.set('theme', theme);
		}
		if (on) u.searchParams.set('play', '1');
		if (figure.classList.contains('is-expanded')) u.searchParams.set('expand', '1');
		if (tools.tour && !tour) u.searchParams.set('tour', 'off');
		// The figure keeps its own prefix where the page shows it, so the ids its drawing defines stay its own.
		const part = figure.getAttribute('data-ig-part');
		if (part && !u.searchParams.has('part')) u.searchParams.set('part', part);
		return u;
	}
	/* The theme switch: the figure drawn in the other theme, here where it stands. With no script the link opens the page in that theme at its start. */
	for (const a of figure.querySelectorAll('[data-ig-theme]')) a.addEventListener('click', (e) => {
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		try { const u = standing(true); u.searchParams.set('theme', a.getAttribute('data-ig-theme')); e.preventDefault(); swap(figure, u.href); } catch { /* the link as it stands */ }
	});
	for (const a of figure.querySelectorAll('[data-ig-flow-scope]')) a.addEventListener('click', (e) => {
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		const u = standing(true);
		u.searchParams.set('flows', a.getAttribute('data-ig-flow-scope'));
		e.preventDefault();
		swap(figure, u.href);
	});
	/* The Layout drop-down: this figure in the layout picked, on the same trace and step, in the same view, theme, Expand and Autoplay, playing if it is.
	 * With no script its form's button shows the layout picked at its start. */
	if (layoutGo) layoutGo.hidden = true;
	if (layoutPick) layoutPick.addEventListener('change', () => {
		try { swap(figure, standing(false).href); } catch { layoutPick.form.submit(); }
	});
	/* Expand: the figure laid over the page's view the one way every figure is (window.SFXScene.layOver, public/js/scene.js), and back. Escape lays it back
	 * wherever the focus is, once the scene in it has put away what it shows over the figure (a pick's card, its own Expand), which it does first. */
	const expand = (on) => {
		if (on) { window.SFXScene.layOver(figure, true); figure.classList.add('is-expanded'); } else { figure.classList.remove('is-expanded'); window.SFXScene.layOver(figure, false); }
		pressed(tools.expand, on);
	};
	const escape = (e) => {
		if (!figure.isConnected) { window.removeEventListener('keydown', escape); return; }
		if (e.key !== 'Escape' || e.defaultPrevented || !figure.classList.contains('is-expanded') || (sceneFigure && sceneFigure.classList.contains('is-expanded'))) return;
		e.preventDefault();
		expand(false);
		tools.expand.focus({ preventScroll: true });
	};
	window.addEventListener('keydown', escape);
	figure.addEventListener('click', (e) => {
		const chip = e.target.closest('[data-ig-trace]');
		if (chip) { e.preventDefault(); setTrace(chip.getAttribute('data-ig-trace')); return; }
		const switchTo = e.target.closest('[data-ig-view]');
		if (switchTo && spatialEl) { e.preventDefault(); showView(switchTo.getAttribute('data-ig-view')); return; }
		const b = e.target.closest('[data-ig-tool], [data-ig-time]');
		if (!b) return;
		const id = b.getAttribute('data-ig-tool') || b.getAttribute('data-ig-time');
		if (id === 'zoom-in') zoomBy(C.step);
		else if (id === 'zoom-out') zoomBy(1 / C.step);
		else if (id === 'fit') { following = false; pressed(tools.follow, false); glideTo(homeView(), C.glide, performance.now()); request(); }
		else if (id === 'expand') expand(!figure.classList.contains('is-expanded'));
		else if (id === 'play') { if (still) { still = false; stillEl.checked = false; figure.classList.remove('is-still'); } setPlaying(!playing); }
		else if (id === 'previous') stepTo(-1);
		else if (id === 'next') stepTo(1);
		else if (id === 'restart') { clock = 0; lastFocus = null; if (!still) setPlaying(true); request(); }
		else if (id === 'speed') { speed = (speed + 1) % D.time.speeds.length; const w = b.querySelector('[data-ig-word]'); if (w) w.textContent = fill(D.words.speed, { speed: D.time.speeds[speed] }); }
		else if (id === 'follow') { following = !following; pressed(b, following); lastFocus = null; request(); }
		else if (id === 'captions') { captions = !captions; pressed(b, captions); keepCaptions(captions); request(); }
		else if (id === 'tour') { tour = !tour; pressed(b, tour); }
	});
	stillEl.addEventListener('change', () => {
		still = stillEl.checked;
		figure.classList.toggle('is-still', still);
		if (still) { setPlaying(false); clock = traceStart(); } else setPlaying(true);
		request();
	});

	/* Moving the camera by hand: a drag moves it, a wheel or a pinch zooms about the pointer; a press without a drag picks a thing, which plays its pick. */
	const pointers = new Map();
	let drag = null;
	const toCanvas = (e) => { const r = svg.getBoundingClientRect(), k = Math.max(view[2] / r.width, view[3] / r.height); return [view[0] + (e.clientX - r.left - (r.width - view[2] / k) / 2) * k, view[1] + (e.clientY - r.top - (r.height - view[3] / k) / 2) * k, k]; };
	svg.addEventListener('pointerdown', (e) => { pointers.set(e.pointerId, e); drag = { x: e.clientX, y: e.clientY, view: view.slice(), moved: false, pinch: pointers.size === 2 ? null : undefined }; svg.setPointerCapture(e.pointerId); });
	svg.addEventListener('pointermove', (e) => {
		if (!drag || !pointers.has(e.pointerId)) return;
		pointers.set(e.pointerId, e);
		if (pointers.size === 2) {
			const [a, b] = [...pointers.values()], dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
			if (drag.pinch) { const [cx, cy] = toCanvas({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }); zoomBy(dist / drag.pinch, cx, cy); }
			drag.pinch = dist; drag.moved = true;
			return;
		}
		const [, , k] = toCanvas(e), dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
		if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
		drag.moved = true;
		following = false; pressed(tools.follow, false); glide = null;
		setView(bounded([drag.view[0] - dx, drag.view[1] - dy, drag.view[2], drag.view[3]]));
		request();
	});
	const release = (e) => {
		pointers.delete(e.pointerId);
		if (drag && !drag.moved && pointers.size === 0) {
			const hit = e.target.closest && e.target.closest('[data-ig-thing]'), id = hit && hit.getAttribute('data-ig-thing'), info = id && D.things[id];
			if (info && D.types[info.type] && D.types[info.type].actions[D.flow.pick] && !D.things[id].backdrop) { picked.set(id, performance.now()); request(); }
		}
		if (!pointers.size) drag = null;
	};
	svg.addEventListener('pointerup', release);
	svg.addEventListener('pointercancel', release);
	svg.addEventListener('wheel', (e) => { e.preventDefault(); const [cx, cy] = toCanvas(e); zoomBy(Math.exp(-e.deltaY * C.wheel), cx, cy); }, { passive: false });
	frameEl.addEventListener('keydown', (e) => {
		const keys = { ' ': () => tools.play && tools.play.click(), '[': () => stepTo(-1), ']': () => stepTo(1), '+': () => zoomBy(C.step), '=': () => zoomBy(C.step), '-': () => zoomBy(1 / C.step), '0': () => tools.fit && tools.fit.click() };
		if (keys[e.key]) { e.preventDefault(); keys[e.key](); }
	});
	/* What the page and the window say reaches this figure only while it is on the page: once it is swapped out, each listener returns itself. */
	const onVisible = () => {
		if (!figure.isConnected) { document.removeEventListener('visibilitychange', onVisible); return; }
		if (document.hidden) last = 0; else request();
	};
	document.addEventListener('visibilitychange', onVisible);
	/* The frame's size changed (the window, Expand, a sheet taking its shape): the camera keeps its centre and zoom in the frame's new shape. A frame
	 * out of sight (Spatial showing) has no size and keeps its view. */
	const reframe = () => {
		if (!figure.isConnected) { window.removeEventListener('resize', reframe); if (watchSize) watchSize.disconnect(); return; }
		const r = frameEl.getBoundingClientRect();
		if (!(r.width > 0 && r.height > 0)) return;
		const cx = view[0] + view[2] / 2, cy = view[1] + view[3] / 2, z = homeView()[2] / view[2];
		measure();
		const w = homeView()[2] / z, h = w / aspect;
		glide = null; setView(bounded([cx - w / 2, cy - h / 2, w, h])); lastFocus = null; request();
	};
	window.addEventListener('resize', reframe);
	const watchSize = window.ResizeObserver ? new ResizeObserver(reframe) : null;
	if (watchSize) watchSize.observe(frameEl);

	/* The start: the picked trace's parts lit, the rest dimmed; the toggles as they stand; playing unless the person asks for less motion. */
	figure.style.setProperty('--ig-dim', String(D.dim));
	figure.classList.toggle('is-still', still);
	stillEl.checked = still;
	pressed(tools.captions, captions);
	pressed(tools.tour, tour);
	pressed(tools.follow, following);
	pressed(tools.play, playing);
	setView(view);
	if (flowOf(trace) && trace !== D.trace) markTrace();
	// A figure opened expanded (start.expand, as a swap carries it) is laid over the page's view from the start.
	if (S.expand && tools.expand) expand(true);
	if (S.view === 'spatial') showView('spatial');
	else whenSceneReady(() => { if (shown === 'flat') sceneFigure.dispatchEvent(new CustomEvent('sl-hide')); });
	figure.setAttribute('data-ig-ready', '');
	request();
}

/* ------------------------------------------------------------------ every figure on the page */
window.SFXInfographic = { play, mount: (root) => root.querySelectorAll('figure[data-ig-figure]').forEach(begin) };
// A disclosure that opens brings in the figures it holds (toggle does not bubble, so it is heard in the capture phase).
document.addEventListener('toggle', (e) => { const d = e.target; if (d.matches && d.matches('details') && d.open) opened(d); }, true);
const start = () => {
	for (const figure of document.querySelectorAll('figure[data-ig-figure]')) play(figure);
	for (const d of document.querySelectorAll('details')) if (d.open) opened(d);
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
