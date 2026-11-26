/* The simulation engine (public/js/simulation-model.js), the one the application and the simulation layer's design both run: a situation's operation as
 * state and events. A model declared as data (contracts/content/simulation-model.schema.json) says what exists (populations), what arrives and when (whole items over a day's curve), where each item goes
 * (stages: servers, a call to a dependency with a deadline, a delay, a tick), what each place is called (states) and what is measured; this engine plays
 * it as a seeded discrete-event simulation and names no model. It is a pure function of the resolved model: a page and a check that run the same model
 * get the same items, the same states, the same events and the same numbers, so every view of the run explains the same state and events.
 * window.SFXModel in a page, globalThis.SFXModel in Node (import it for its effect).
 *
 *   const R = SFXModel.resolve(model, given, evaluate)  // the model at a situation: its params (given over defaults), every formula a number by the
 *                                                       // host's evaluator (the workspace layer's math), the stages whose when holds; R.found says what failed
 *   const run = SFXModel.run(R)                         // every item from its arrival to the end of the run, every attempt, every unit's state and load
 *   SFXModel.at(run, t)         -> { t, piles, states, members, units }   what stands where at a moment (seconds from the run's start)
 *   SFXModel.item(run, i)       -> one item: its identity, members, history, attempts, answer, status reads     SFXModel.find(run, id) -> its index
 *   SFXModel.measure(run, m, grid) -> { series, rows? }  a declared measure over a grid { from, step, n } of the run's time
 *   SFXModel.evidence(run, from, to) -> where work waited most, the item waiting longest there, and where the time went
 *   SFXModel.compare(a, b, t)   -> two runs of one schedule at a moment: the piles of each, and the items whose state differs
 *   SFXModel.clock(run, t)      -> { day, hh, mm, ss } of the run's time; SFXModel.nameOf(run, population, n) a member's name
 *   SFXModel.pending(run, m, t) -> { count, from, since }  what member m has recorded that no item carries yet (its transactions since its last batch)
 *   SFXModel.recordOf(run, m, g) -> { day, n, at, name }  one of member m's records, by its index from the run's start
 *
 * An item may carry what its member records (arrivals.carries: transactions, recorded one by one over the member's open hours), and a stage's work may
 * grow with it (a stage's work: its drawn time is for an item carrying the reference, a fixed share the same for any), so the load a member records
 * becomes the time its items take and the units sized for them.
 *
 * Numbers that must come out the same everywhere are drawn with integer arithmetic (an FNV-1a hash of words seeds a mulberry32 generator) and every
 * distribution is a table read by straight lines, so no step depends on a JavaScript engine's own exp or log. Each random draw is named by the item, the
 * stage and what it is for (common random numbers): the same item takes the same time at the same stage in every run of the same schedule, so an
 * experiment changes only what its declared change changes.
 */
(function (root) {
'use strict';

const HOUR = 3600, DAY = 86400;

/* ---------------------------------------------------------------- numbers drawn the same everywhere */
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const generator = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/* One draw named by what it is for: the same name draws the same number in every run. */
const drawOf = (seed) => (key) => generator(hash(seed + '|' + key))();
/* A value of a distribution at a draw u in [0, 1): a fixed value, a uniform span, or a table of quantiles read by straight lines; times scales it. */
const sample = (d, u) => {
	let v;
	if (d.fixed !== undefined) v = d.fixed;
	else if (d.uniform) v = d.uniform[0] + (d.uniform[1] - d.uniform[0]) * u;
	else {
		const q = d.quantiles;
		v = q[q.length - 1][1];
		for (let i = 1; i < q.length; i++) if (u <= q[i][0]) { const a = q[i - 1], b = q[i]; v = a[1] + (b[1] - a[1]) * (b[0] > a[0] ? (u - a[0]) / (b[0] - a[0]) : 0); break; }
	}
	return d.times === undefined ? v : v * d.times;
};
/* Whole numbers that add up: n shared by weights, each its floor, the rest one each to the largest remainders (the earlier on a tie). */
const apportion = (n, shares) => {
	const exact = shares.map((s) => s * n), out = exact.map(Math.floor);
	let left = n - out.reduce((a, b) => a + b, 0);
	const order = exact.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
	for (let k = 0; left > 0; k = (k + 1) % order.length, left--) out[order[k][1]]++;
	return out;
};
/* A day's curve: the busiest hour holds its share; every other hour a weight that falls away from it (a bell with straight-line arithmetic: the base
 * over the night, rising as 1 / (1 + (distance / spread)^2) toward the busiest hour), sharing the rest. */
const hourShares = (c) => {
	const w = [];
	for (let h = 0; h < 24; h++) { const dh = Math.min(Math.abs(h - c.peak), 24 - Math.abs(h - c.peak)), x = dh / c.spread; w.push(h === c.peak ? 0 : c.base + (1 - c.base) / (1 + x * x)); }
	const rest = w.reduce((a, b) => a + b, 0);
	return w.map((x, h) => (h === c.peak ? c.share : rest > 0 ? ((1 - c.share) * x) / rest : 0));
};

/* Growable typed columns: an event log that holds millions of entries without a JavaScript object for each. */
function column(Kind, size) {
	let a = new Kind(size || 1024), n = 0;
	return {
		push(v) { if (n === a.length) { const b = new Kind(a.length * 2); b.set(a); a = b; } a[n++] = v; return n - 1; },
		get length() { return n; }, get array() { return a; },
		trim() { return a.subarray(0, n); },
	};
}

/* A binary heap of events in time order (and in the order they were made, at one time). */
function events() {
	let cap = 4096, size = 0, seq = 0, free = [];
	let T = new Float64Array(cap), K = new Uint8Array(cap), A = new Int32Array(cap), B = new Int32Array(cap), S = new Float64Array(cap), slots = 0;
	let heap = new Int32Array(cap);
	const less = (x, y) => T[x] < T[y] || (T[x] === T[y] && S[x] < S[y]);
	const grow = () => {
		cap *= 2;
		const t = new Float64Array(cap); t.set(T); T = t; const k = new Uint8Array(cap); k.set(K); K = k; const a = new Int32Array(cap); a.set(A); A = a;
		const b = new Int32Array(cap); b.set(B); B = b; const s = new Float64Array(cap); s.set(S); S = s; const h = new Int32Array(cap); h.set(heap); heap = h;
	};
	return {
		push(time, kind, a, b) {
			let slot = free.length ? free.pop() : slots++;
			if (slot >= cap || size >= cap) grow();
			T[slot] = time; K[slot] = kind; A[slot] = a; B[slot] = b === undefined ? 0 : b; S[slot] = seq++;
			let i = size++; heap[i] = slot;
			while (i > 0) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; const x = heap[i]; heap[i] = heap[p]; heap[p] = x; i = p; }
		},
		get size() { return size; },
		pop() {
			const top = heap[0]; size--;
			if (size > 0) {
				heap[0] = heap[size];
				let i = 0;
				for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < size && less(heap[l], heap[m])) m = l; if (r < size && less(heap[r], heap[m])) m = r; if (m === i) break; const x = heap[i]; heap[i] = heap[m]; heap[m] = x; i = m; }
			}
			free.push(top);
			return { t: T[top], kind: K[top], a: A[top], b: B[top] };
		},
	};
}

/* ---------------------------------------------------------------- the model at a situation */
const truthy = (v) => (typeof v === 'number' ? v !== 0 && !Number.isNaN(v) : typeof v === 'string' ? v !== '' : Boolean(v));
/**
 * The model at a situation: each param given (a number, a string or a switch) over its default; each value a formula over the params and the values
 * before it; every number of the time, the populations, the arrivals, the stages and the scenario a number or a formula, evaluated by the host's
 * evaluator (evaluate(formula, lookup) -> value, the workspace layer's math); the stages whose when holds, in order, and the scenario the model names
 * in force. What cannot be read is said in found, and its number stands at 0.
 */
function resolve(decl, given, evaluate) {
	const found = [], params = {}, values = {};
	for (const [name, p] of Object.entries(decl.params || {})) {
		const g = given ? given[name] : undefined;
		params[name] = g === undefined || g === null ? p.default : typeof p.default === 'number' ? Number(g) : typeof p.default === 'boolean' ? truthy(g) && g !== 'false' && g !== 'off' : String(g);
		if (typeof p.default === 'number' && !Number.isFinite(params[name])) { found.push('param ' + name + ': ' + JSON.stringify(g) + ' is not a number'); params[name] = p.default; }
	}
	for (const name of Object.keys(given || {})) if (!(name in params)) found.push('param ' + name + ': the model has no such param');
	const lookup = (n) => (n in values ? values[n] : n in params ? params[n] : undefined);
	const val = (f, what) => { if (typeof f !== 'string') return f; try { return evaluate(f, lookup); } catch (e) { found.push(what + ': ' + e.message); return undefined; } };
	const num = (f, what, fallback) => { const v = val(f, what); if (typeof v !== 'number' || !Number.isFinite(v)) { if (v !== undefined) found.push(what + ': ' + f + ' comes to ' + JSON.stringify(v) + ', not a number'); return fallback === undefined ? 0 : fallback; } return v; };
	const flag = (f, what) => truthy(val(f, what));
	for (const [name, v] of Object.entries(decl.values || {})) { values[name] = val(v.is, 'value ' + name); if (values[name] === undefined) values[name] = 0; }
	const dist = (d, what) => {
		if (!d) return { fixed: 0 };
		const times = d.times === undefined ? undefined : num(d.times, what + ' times', 1);
		if (d.fixed !== undefined) return { fixed: Math.max(0, num(d.fixed, what)), times };
		if (d.uniform) return { uniform: [Math.max(0, num(d.uniform[0], what)), Math.max(0, num(d.uniform[1], what))], times };
		const q = d.quantiles.map((x) => [x[0], Math.max(0, num(x[1], what))]);
		for (let i = 1; i < q.length; i++) if (q[i][1] < q[i - 1][1]) { found.push(what + ': its quantile at ' + q[i][0] + ' is under the one before it'); q[i][1] = q[i - 1][1]; }
		return { quantiles: q, times };
	};
	const T = decl.time, days = Math.max(1, Math.round(num(T.days, 'time days', 1))), end = num(T.end, 'time end', 24), window = Math.max(0, num(T.window, 'time window', 24));
	const time = { days, end: (days - 1) * DAY + end * HOUR, window: [Math.max(0, (days - 1) * DAY + end * HOUR - window * HOUR), (days - 1) * DAY + end * HOUR], last: (days - 1) * DAY };
	const populations = {};
	for (const [id, p] of Object.entries(decl.populations)) {
		populations[id] = {
			id, label: p.label, count: Math.max(1, Math.round(num(p.count, 'population ' + id + ' count', 1))), name: p.name, by: p.by || 'blocks',
			group: p.group ? { size: Math.max(1, Math.round(num(p.group.size, 'population ' + id + ' group size', 1))), name: p.group.name, label: p.group.label } : null,
		};
	}
	const A = decl.arrivals;
	const arrivals = {
		label: A.label, from: A.from, each: Math.max(0, Math.round(num(A.each, 'arrivals each', 0))), name: A.name, earlier: A.earlier,
		curve: { peak: Math.round(num(A.curve.peak, 'arrivals peak', 18)) % 24, share: Math.min(1, Math.max(0, num(A.curve.share, 'arrivals share', 25) / 100)), base: num(A.curve.base, 'arrivals base', 0.05), spread: Math.max(0.1, num(A.curve.spread, 'arrivals spread', 3)) },
		polls: A.polls ? { count: Math.max(0, Math.round(num(A.polls.count, 'arrivals polls', 0))), over: Math.max(1, num(A.polls.over, 'arrivals polls over', 1)) } : { count: 0, over: 1 },
		requests: A.requests === undefined ? 1 : Math.max(0, num(A.requests, 'arrivals requests', 1)),
		// What each item carries: what its member records over its open hours (transactions), since its previous item.
		carries: A.carries ? { id: A.carries.id, label: A.carries.label, each: Math.max(0, Math.round(num(A.carries.each, 'arrivals carries each', 0))), opens: num(A.carries.opens, 'arrivals carries opens', 0) * HOUR, closes: num(A.carries.closes, 'arrivals carries closes', 24) * HOUR, name: A.carries.name } : null,
	};
	if (arrivals.carries && !(arrivals.carries.closes > arrivals.carries.opens)) found.push('arrivals carries: it closes no later than it opens');
	const stages = [];
	for (const s of decl.stages) {
		if (s.when !== undefined && !flag(s.when, 'stage ' + s.id + ' when')) continue;
		const w = 'stage ' + s.id, r = { id: s.id, label: s.label, kind: s.kind, per: s.per || null, about: s.about };
		if (s.kind === 'servers') {
			r.callee = !!s.callee;
			if (s.units) {
				const U = s.units;
				r.units = { label: U.label, name: U.name, floor: Math.max(0, Math.round(num(U.floor, w + ' units floor', 1))), slots: Math.max(1, Math.round(num(U.slots, w + ' units slots', 1))),
					rate: Math.max(1e-9, num(U.rate, w + ' units rate', 1)), target: Math.max(1, num(U.target, w + ' units target', 100)), factor: Math.max(0, num(U.factor === undefined ? 1 : U.factor, w + ' units factor', 1)), start: Math.max(0, num(U.start === undefined ? 0 : U.start, w + ' units start', 0)) };
			} else r.servers = Math.max(1, Math.round(num(s.servers, w + ' servers', 1)));
			r.service = dist(s.service, w + ' service');
			if (s.again) r.again = dist(s.again, w + ' again');
			// Work that grows with what an item carries: the drawn time is for an item carrying reference, fixed of it the same for any.
			if (s.work) r.work = { carried: s.work.carried, reference: Math.max(1e-9, num(s.work.reference, w + ' work reference', 1)), fixed: Math.min(1, Math.max(0, num(s.work.fixed, w + ' work fixed', 1))) };
			r.holds = s.holds && (s.holds.when === undefined || flag(s.holds.when, w + ' holds when')) ? s.holds.until : null;
			r.waiting = s.waiting; r.serving = s.serving || s.waiting;
			r.answers = s.answers === undefined ? false : flag(s.answers, w + ' answers');
		} else if (s.kind === 'call') {
			r.to = s.to; r.deadline = Math.max(0, num(s.deadline, w + ' deadline', 0)); r.retries = Math.max(0, Math.round(num(s.retries === undefined ? 0 : s.retries, w + ' retries', 0)));
			r.backoff = Math.max(0, num(s.backoff === undefined ? 0 : s.backoff, w + ' backoff', 0)); r.growth = Math.max(1, num(s.growth === undefined ? 2 : s.growth, w + ' growth', 2));
			r.awaiting = s.awaiting; r.expired = s.expired; r.answers = s.answers === undefined ? false : flag(s.answers, w + ' answers');
		} else if (s.kind === 'delay') { r.delay = dist(s.delay, w + ' delay'); r.state = s.state; }
		else if (s.kind === 'tick') { r.every = Math.max(1, num(s.every, w + ' every', 60)); r.offset = num(s.offset === undefined ? 0 : s.offset, w + ' offset', 0); r.state = s.state; }
		stages.push(r);
	}
	let scenario = null;
	const asked = decl.scenario === undefined ? null : val(decl.scenario, 'scenario');
	if (asked && asked !== 'none') {
		const sc = (decl.scenarios || {})[asked];
		if (!sc) found.push('scenario: ' + asked + ' is no scenario of the model');
		else scenario = { id: asked, label: sc.label, about: sc.about, stages: sc.stages, members: sc.members === undefined ? null : sc.members.map((m) => Math.round(num(m, 'scenario ' + asked + ' member'))), from: num(sc.from, 'scenario ' + asked + ' from') * HOUR, to: num(sc.to, 'scenario ' + asked + ' to') * HOUR, days: sc.days || 'last', service: dist(sc.service, 'scenario ' + asked + ' service') };
	}
	// A measure's numbers may follow the situation too (a deadline in hours).
	const measures = {};
	for (const [name, m] of Object.entries(decl.measures || {})) { measures[name] = Object.assign({}, m); for (const k of ['deadline', 'per', 'reads']) if (typeof m[k] === 'string') measures[name][k] = num(m[k], 'measure ' + name + ' ' + k); }
	const R = { id: decl.id, title: decl.title, seed: String(decl.seed), params, values, time, populations, states: decl.states, done: decl.done, arrivals, stages, scenario, measures, found };
	found.push(...problemsOf(R));
	return R;
}

/* What a resolved model names that is not there: a population, a state, a stage a hold or a call names. */
function problemsOf(R) {
	const out = [], pops = R.populations, states = R.states, pipe = R.stages.filter((s) => !s.callee), ids = new Set(R.stages.map((s) => s.id));
	const state = (s, what) => { if (s !== undefined && !states[s]) out.push(what + ': ' + s + ' is no state of the model'); };
	if (!pops[R.arrivals.from]) out.push('arrivals: from ' + R.arrivals.from + ' is no population');
	state(R.done, 'done');
	for (const s of R.stages) {
		if (s.per && !pops[s.per]) out.push('stage ' + s.id + ': per ' + s.per + ' is no population');
		state(s.waiting, 'stage ' + s.id + ' waiting'); state(s.serving, 'stage ' + s.id + ' serving'); state(s.awaiting, 'stage ' + s.id + ' awaiting'); state(s.expired, 'stage ' + s.id + ' expired'); state(s.state, 'stage ' + s.id + ' state');
		if (s.callee && s.units) out.push('stage ' + s.id + ': a stage that takes calls has servers, not units');
		if (s.work && (!R.arrivals.carries || R.arrivals.carries.id !== s.work.carried)) out.push('stage ' + s.id + ': its work grows with ' + s.work.carried + ', which the items do not carry');
		if (s.kind === 'call') {
			const to = R.stages.find((x) => x.id === s.to);
			if (!to || !to.callee) out.push('stage ' + s.id + ': it calls ' + s.to + ', which is no stage that takes calls');
			const at = pipe.indexOf(s);
			if (at === pipe.length - 1) out.push('stage ' + s.id + ': a call is followed by the stage its outcome goes on to');
		}
		if (s.holds) {
			const at = pipe.indexOf(s), until = pipe.findIndex((x) => x.id === s.holds);
			if (!ids.has(s.holds) || until <= at || pipe[until].kind !== 'call') out.push('stage ' + s.id + ': it holds its server until ' + s.holds + ', which is no call after it');
		}
	}
	if (!pipe.length) out.push('the model has no stage an item goes through');
	if (R.scenario && !R.scenario.stages.some((s) => ids.has(s))) out.push('scenario ' + R.scenario.id + ': none of its stages (' + R.scenario.stages.join(', ') + ') is in this run, so it changes nothing');
	return out;
}

/* How many a member had recorded by a moment, from the run's start: each day its each, one by one over its open hours from its own phase. */
const recordedBy = (C, phase, x) => {
	if (!C || C.each <= 0 || x <= 0) return 0;
	const step = (C.closes - C.opens) / C.each, day = Math.floor(x / DAY), into = x - day * DAY - C.opens;
	const today = into < phase * step ? 0 : Math.min(C.each, Math.floor((into - phase * step) / step) + 1);
	return day * C.each + today;
};

/* ---------------------------------------------------------------- the run */
/**
 * Every item of the model from its arrival to the end of the run. The schedule comes first: each day, whole items for every member of the population
 * they come from, the hours given their shares of the day's curve in whole numbers that add up to the day's total, each hour's items spread over it by
 * stratified draws, then the day's slots dealt to its members by a seeded shuffle that depends only on the day and the number of items, so a change to
 * the curve moves items in time and keeps who sent them. Then the events, in time order.
 */
function run(R) {
	const seed = R.seed, draw = drawOf(seed), pops = R.populations, src = pops[R.arrivals.from], each = R.arrivals.each;
	const stateIds = Object.keys(R.states), stateIndex = new Map(stateIds.map((s, i) => [s, i]));
	const pipe = R.stages.filter((s) => !s.callee), calleeOf = new Map(R.stages.filter((s) => s.callee).map((s) => [s.id, s]));
	const allStages = [...pipe, ...R.stages.filter((s) => s.callee)], stageIndex = new Map(allStages.map((s, i) => [s.id, i]));
	const memberOf = (pop, m) => { const p = pops[pop]; return p.by === 'modulo' ? m % p.count : Math.floor((m * p.count) / src.count); };

	// The schedule.
	const shares = hourShares(R.arrivals.curve);
	const arrive = column(Float64Array), member = column(Int32Array), kth = column(Int16Array), dayOf = column(Int16Array), slotOf = column(Int32Array);
	const scheduled = [];
	for (let d = 0; d < R.time.days; d++) {
		const N = src.count * each, perHour = apportion(N, shares), times = new Float64Array(N);
		let j = 0;
		for (let h = 0; h < 24; h++) { const n = perHour[h], rnd = generator(hash(seed + '|slot|' + d + '|' + h)); for (let i = 0; i < n; i++) times[j++] = d * DAY + h * HOUR + ((i + rnd()) * HOUR) / n; }
		// The day's items dealt to members: a shuffle of (member, k) pairs named by the day and how many there are.
		const pairs = new Int32Array(N), rnd = generator(hash(seed + '|deal|' + d + '|' + N));
		for (let i = 0; i < N; i++) pairs[i] = i;
		for (let i = N - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)), x = pairs[i]; pairs[i] = pairs[k]; pairs[k] = x; }
		const counts = new Int16Array(src.count);
		scheduled.push({ day: d, total: N, perHour, arrived: 0 });
		for (let i = 0; i < N; i++) {
			if (times[i] >= R.time.end) break;
			const m = Math.floor(pairs[i] / Math.max(1, each));
			arrive.push(times[i]); member.push(m); kth.push(++counts[m]); dayOf.push(d); slotOf.push(i);
			scheduled[d].arrived++;
		}
	}
	const N = arrive.length, AT = arrive.trim(), SRC = member.trim();

	// What each item carries: what its member recorded since its previous item (from the run's start for its first), one by one over the member's
	// open hours from a moment of its own (a phase named by the member), so a member's records and the items that carry them are the same in every run.
	const C = R.arrivals.carries, phase = new Float64Array(src.count), carried = new Int32Array(N);
	if (C) {
		for (let m = 0; m < src.count; m++) phase[m] = generator(hash(seed + '|carries|' + m))();
		const last = new Float64Array(src.count);
		for (let i = 0; i < N; i++) { const m = SRC[i]; carried[i] = recordedBy(C, phase[m], AT[i]) - recordedBy(C, phase[m], last[m]); last[m] = AT[i]; }
	}
	const workOf = (s, i) => (s.work ? s.work.fixed + ((1 - s.work.fixed) * carried[i]) / s.work.reference : 1);

	// The stages' instances (one per member of the population a stage is per), their servers or units, and each unit's hours.
	const inst = allStages.map((s) => {
		const count = s.per ? pops[s.per].count : 1;
		return Array.from({ length: count }, (_, k) => ({ k, busy: 0, queue: [], head: 0, units: null }));
	});
	const unitList = [];
	allStages.forEach((s, g) => {
		if (!s.units) return;
		const U = s.units, hours = R.time.days * 24;
		// The load an instance takes each hour, as its arrivals say (each item as many requests as the model says), and the units it is sized for.
		const load = inst[g].map(() => new Float64Array(hours));
		// An item whose work here grows with what it carries brings that much more of a request.
		for (let i = 0; i < N; i++) { const k = s.per ? memberOf(s.per, SRC[i]) : 0, h = Math.floor(AT[i] / HOUR); if (h < hours) load[k][h] += R.arrivals.requests + workOf(s, i) - 1; }
		inst[g].forEach((I, k) => {
			I.plan = Array.from(load[k], (n) => Math.max(U.floor, Math.ceil((n / HOUR) * U.factor / (U.rate * U.target / 100) - 1e-9)));
			I.units = [];
			for (let n = 0; n < I.plan[0]; n++) addUnit(g, k, 0, true);
		});
	});
	function addUnit(g, k, t, ready) {
		const I = inst[g][k], u = { g, k, n: I.units.length, busy: 0, state: ready ? 'ready' : 'starting', log: [[t, ready ? 'ready' : 'starting']], key: unitList.length };
		I.units.push(u); unitList.push(u);
		return u;
	}
	const unitState = (u, t, state) => { if (u.state === state) return; u.state = state; u.log.push([t, state]); };

	// Per item: where its work is, what is shown of it, what it holds, what it knows, and when it was answered.
	const route = new Int16Array(N).fill(-1), shownStage = new Int16Array(N).fill(-1), shownState = new Int16Array(N).fill(-1), shownInst = new Int16Array(N);
	const holdG = new Int16Array(N).fill(-1), holdK = new Int16Array(N), holdU = new Int32Array(N).fill(-1), servedU = new Int32Array(N).fill(-1);
	const knows = new Uint8Array(N), passed = new Uint8Array(N), open = new Int32Array(N).fill(-1), callP = new Int16Array(N).fill(-1);
	const calleeStart = new Float64Array(N).fill(NaN), calleeDone = new Float64Array(N).fill(NaN), answerAt = new Float64Array(N).fill(NaN), answerOk = new Uint8Array(N);
	const logT = column(Float64Array, N * 6), logI = column(Int32Array, N * 6), logG = column(Int16Array, N * 6), logS = column(Int16Array, N * 6), logK = column(Int16Array, N * 6);
	const atItem = column(Int32Array), atNo = column(Int16Array), atStart = column(Float64Array), atEnd = column(Float64Array), atOut = column(Uint8Array), atK = column(Int16Array);
	const rqItem = column(Int32Array), rqAttempt = column(Int32Array), rqEnq = column(Float64Array), rqReply = column(Float64Array), rqFirst = column(Uint8Array);
	const busyT = column(Float64Array), busyU = column(Int32Array), busyN = column(Int16Array);
	const E = events();
	const EV = { arrive: 1, served: 2, free: 3, reply: 4, deadline: 5, retry: 6, next: 7, hour: 8, ready: 9 };

	const show = (i, t, g, state, k) => {
		const s = stateIndex.get(state);
		if (s === undefined || (shownStage[i] === g && shownState[i] === s && shownInst[i] === k)) return;
		shownStage[i] = g; shownState[i] = s; shownInst[i] = k;
		logT.push(t); logI.push(i); logG.push(g); logS.push(s); logK.push(k);
	};
	const instOf = (s, i) => (s.per ? memberOf(s.per, SRC[i]) : 0);
	const answer = (i, ok, t) => { if (Number.isNaN(answerAt[i])) { answerAt[i] = t; answerOk[i] = ok ? 1 : 0; } };
	const busyLog = (u, t) => { busyT.push(t); busyU.push(u.key); busyN.push(u.busy); };

	// A stage's servers: a free unit with the fewest taken (the first on a tie) among the ready ones, or a free server.
	const take = (g, k, t) => {
		const I = inst[g][k], s = allStages[g];
		if (s.units) {
			let best = null;
			for (const u of I.units) if (u.state === 'ready' || u.state === 'busy') { if (u.busy < s.units.slots && (!best || u.busy < best.busy)) best = u; }
			if (!best) return null;
			best.busy++; unitState(best, t, 'busy'); busyLog(best, t);
			return best;
		}
		if (I.busy >= s.servers) return null;
		I.busy++;
		return true;
	};
	const release = (g, k, unitKey, t) => {
		const s = allStages[g], I = inst[g][k];
		if (s.units) {
			const u = unitList[unitKey];
			u.busy--; busyLog(u, t);
			if (u.busy === 0) unitState(u, t, u.state === 'draining' || u.drain ? 'gone' : 'ready');
		} else I.busy--;
		pump(g, k, t);
	};
	// Whoever waits at a stage's instance starts as its servers free, first come first served.
	const pump = (g, k, t) => {
		const I = inst[g][k], s = allStages[g];
		while (I.head < I.queue.length) {
			const got = take(g, k, t);
			if (!got) break;
			const who = I.queue[I.head++];
			if (s.callee) startCallee(g, k, who, got, t); else startServers(g, k, who, got, t);
		}
		if (I.head > 4096 && I.head * 2 > I.queue.length) { I.queue = I.queue.slice(I.head); I.head = 0; }
	};
	// The scenario in force changes how long a stage's work takes, for the members it names, over its hours of the last day (or of every day): its time
	// replaces the stage's whole (a reply held at 40 seconds stays 40 seconds, whatever the item carries); else the stage's own time, grown with what the
	// item carries.
	const timeOf = (s, k, t, i) => {
		const sc = R.scenario, day = Math.floor(t / DAY), clock = t - day * DAY;
		const under = sc && sc.stages.includes(s.id) && (!sc.members || sc.members.includes(k)) && clock >= sc.from && clock < sc.to && (sc.days === 'every' || t >= R.time.last);
		return under ? sample(sc.service, draw(i + '|' + s.id + '|service')) : sample(s.service, draw(i + '|' + s.id + '|service')) * workOf(s, i);
	};
	const startServers = (g, k, i, got, t) => {
		const s = allStages[g];
		servedU[i] = got === true ? -1 : got.key;
		show(i, t, g, s.serving, k);
		E.push(t + timeOf(s, k, t, i), EV.served, i, g);
	};
	// A request taken at the dependency: the first of the item's requests it takes is the work itself (its time drawn for the item, as the scenario in
	// force says); a later one finds the work done or under way and is answered once it is done.
	const startCallee = (g, k, rq, got, t) => {
		const s = allStages[g], i = rqItem.array[rq];
		let free, reply;
		if (Number.isNaN(calleeStart[i])) {
			calleeStart[i] = t;
			const took = timeOf(s, k, t, i);
			free = reply = calleeDone[i] = t + took;
			rqFirst.array[rq] = 1;
		} else {
			free = t + sample(s.again || s.service, draw(i + '|' + s.id + '|again|' + atNo.array[rqAttempt.array[rq]]));
			reply = Math.max(free, calleeDone[i]);
		}
		E.push(free, EV.free, g, k);
		E.push(reply, EV.reply, rq, 0);
	};

	// An item at a stage of the way: waiting for servers, calling, delayed or waiting for a tick.
	const enter = (i, p, t) => {
		route[i] = p;
		if (p >= pipe.length) { passed[i] = 1; show(i, t, pipe.length - 1, R.done, shownInst[i]); return; }
		const s = pipe[p], g = stageIndex.get(s.id), k = instOf(s, i);
		if (s.kind === 'servers') { show(i, t, g, s.waiting, k); inst[g][k].queue.push(i); pump(g, k, t); return; }
		if (s.kind === 'call') { attempt(i, p, 1, t); return; }
		// What follows a call shows what its caller knows until it is passed: the reply, else the attempt under way, else that it expired.
		const after = p > 0 && pipe[p - 1].kind === 'call';
		if (!after || knows[i]) show(i, t, g, s.state, k);
		if (s.kind === 'delay') E.push(t + sample(s.delay, draw(i + '|' + s.id + '|delay')), EV.next, i, p);
		else E.push(Math.floor((t - s.offset) / s.every + 1) * s.every + s.offset, EV.next, i, p);
	};
	const attempt = (i, p, no, t) => {
		const s = pipe[p], g = stageIndex.get(s.id), callee = calleeOf.get(s.to), cg = stageIndex.get(s.to), ck = instOf(callee, i);
		const a = atItem.push(i); atNo.push(no); atStart.push(t); atEnd.push(NaN); atOut.push(0); atK.push(ck);
		open[i] = a; callP[i] = p;
		if (!knows[i] && !(route[i] > p + 1 || passed[i])) show(i, t, g, s.awaiting, ck);
		const rq = rqItem.push(i); rqAttempt.push(a); rqEnq.push(t); rqReply.push(NaN); rqFirst.push(0);
		inst[cg][ck].queue.push(rq);
		pump(cg, ck, t);
		E.push(t + s.deadline, EV.deadline, a, p);
	};
	const resolved = (i, t) => { if (holdG[i] >= 0) { release(holdG[i], holdK[i], holdU[i], t); holdG[i] = -1; } };

	for (let i = 0; i < N; i++) E.push(AT[i], EV.arrive, i, 0);
	allStages.forEach((s, g) => { if (s.units) inst[g].forEach((I, k) => { for (let h = 1; h < I.plan.length; h++) E.push(h * HOUR, EV.hour, g, k); }); });

	// Everything before the run's end (now); what is due at it or after has not happened yet.
	while (E.size) {
		const e = E.pop(), t = e.t;
		if (t >= R.time.end) break;
		switch (e.kind) {
			case EV.arrive: enter(e.a, 0, t); break;
			case EV.served: {
				const i = e.a, g = e.b, s = allStages[g], p = route[i], k = instOf(s, i);
				if (s.holds) { holdG[i] = g; holdK[i] = k; holdU[i] = servedU[i]; } else release(g, k, servedU[i], t);
				if (s.answers) answer(i, true, t);
				enter(i, p + 1, t);
				break;
			}
			case EV.free: { const g = e.a, k = e.b; inst[g][k].busy--; pump(g, k, t); break; }
			case EV.reply: {
				const rq = e.a, i = rqItem.array[rq], a = rqAttempt.array[rq], c = callP[i], s = pipe[c];
				rqReply.array[rq] = t;
				// The work done: what follows the call begins now, whatever its caller knows.
				if (rqFirst.array[rq] && route[i] === c) enter(i, c + 1, t);
				if (atOut.array[a] === 0) {
					atOut.array[a] = 1; atEnd.array[a] = t; open[i] = -1; knows[i] = 1;
					const now = route[i], q = pipe[now];
					if (now === c + 1 && !passed[i]) show(i, t, stageIndex.get(q.id), q.state, instOf(q, i));
					if (s.answers) answer(i, true, t);
					resolved(i, t);
				}
				break;
			}
			case EV.deadline: {
				const a = e.a, p = e.b, i = atItem.array[a], s = pipe[p];
				if (atOut.array[a] !== 0) break;
				atOut.array[a] = 2; atEnd.array[a] = t; open[i] = -1;
				if (!knows[i] && route[i] <= p + 1) show(i, t, stageIndex.get(s.id), s.expired, atK.array[a]);
				const no = atNo.array[a];
				if (no <= s.retries) E.push(t + s.backoff * Math.pow(s.growth, no - 1), EV.retry, i, no + 1);
				else { if (s.answers) answer(i, false, t); resolved(i, t); }
				break;
			}
			case EV.retry: {
				// The caller tries again: it does not know what the dependency did, only that it heard nothing in time.
				const i = e.a;
				if (!knows[i]) attempt(i, callP[i], e.b, t); else resolved(i, t);
				break;
			}
			case EV.next: {
				const i = e.a, p = e.b;
				if (route[i] !== p) break;
				enter(i, p + 1, t);
				break;
			}
			case EV.hour: {
				const g = e.a, k = e.b, I = inst[g][k], s = allStages[g], want = I.plan[Math.floor(t / HOUR)];
				const live = I.units.filter((u) => u.state !== 'gone' && !u.drain);
				if (want > live.length) {
					let more = want - live.length;
					for (const u of I.units) { if (!more) break; if (u.drain && u.state !== 'gone') { u.drain = false; unitState(u, t, u.busy ? 'busy' : 'ready'); more--; } }
					for (; more > 0; more--) { const u = addUnit(g, k, t, s.units.start === 0); if (s.units.start > 0) E.push(t + s.units.start, EV.ready, g, u.key); }
					pump(g, k, t);
				} else if (want < live.length) {
					for (const u of live.slice(want)) { u.drain = true; unitState(u, t, u.busy ? 'draining' : 'gone'); }
				}
				break;
			}
			case EV.ready: { const u = unitList[e.b]; if (u.state === 'starting') { unitState(u, t, 'ready'); pump(u.g, u.k, t); } break; }
			default: break;
		}
	}

	// Each item's entries, in time order, found by its index.
	const L = { t: logT.trim(), i: logI.trim(), g: logG.trim(), s: logS.trim(), k: logK.trim() };
	const counts = new Int32Array(N + 1);
	for (let j = 0; j < L.i.length; j++) counts[L.i[j] + 1]++;
	for (let i = 0; i < N; i++) counts[i + 1] += counts[i];
	const order = new Int32Array(L.i.length), fill = counts.slice(0, N);
	for (let j = 0; j < L.i.length; j++) order[fill[L.i[j]]++] = j;
	const A = { item: atItem.trim(), no: atNo.trim(), start: atStart.trim(), end: atEnd.trim(), out: atOut.trim(), k: atK.trim() };
	const acount = new Int32Array(N + 1);
	for (let j = 0; j < A.item.length; j++) acount[A.item[j] + 1]++;
	for (let i = 0; i < N; i++) acount[i + 1] += acount[i];
	const aorder = new Int32Array(A.item.length), afill = acount.slice(0, N);
	for (let j = 0; j < A.item.length; j++) aorder[afill[A.item[j]]++] = j;
	// Each unit's changes of load, in time order, found by its index.
	const B = { t: busyT.trim(), u: busyU.trim(), n: busyN.trim() }, U = unitList.length, bcount = new Int32Array(U + 1);
	for (let j = 0; j < B.u.length; j++) bcount[B.u[j] + 1]++;
	for (let u = 0; u < U; u++) bcount[u + 1] += bcount[u];
	const border = new Int32Array(B.u.length), bfill = bcount.slice(0, U);
	for (let j = 0; j < B.u.length; j++) border[bfill[B.u[j]]++] = j;
	// Each member's items in the order they came, found by the member.
	const mcount = new Int32Array(src.count + 1);
	for (let i = 0; i < N; i++) mcount[SRC[i] + 1]++;
	for (let m = 0; m < src.count; m++) mcount[m + 1] += mcount[m];
	const morder = new Int32Array(N), mfill = mcount.slice(0, src.count);
	for (let i = 0; i < N; i++) morder[mfill[SRC[i]]++] = i;
	return {
		R, N, stages: allStages, pipe, stateIds, stateIndex, stageIndex, scheduled,
		items: { arrive: AT, member: SRC, k: kth.trim(), day: dayOf.trim(), slot: slotOf.trim(), answerAt, answerOk, calleeDone, carried },
		memberFrom: mcount, memberOrder: morder, phase,
		log: L, logFrom: counts, logOrder: order,
		attempts: A, attemptsFrom: acount, attemptsOrder: aorder,
		requests: { item: rqItem.trim(), attempt: rqAttempt.trim(), enq: rqEnq.trim(), reply: rqReply.trim(), first: rqFirst.trim() },
		units: unitList.map((u) => ({ g: u.g, k: u.k, n: u.n, key: u.key, log: u.log })), busy: B, busyFrom: bcount, busyOrder: border,
		instances: inst.map((list) => list.length), memberOf,
	};
}

/* ---------------------------------------------------------------- what the run says */
/* The entry an item stands at a moment: the last of its entries at or before it (-1 before it arrived). */
const entryAt = (run, i, t) => {
	let lo = run.logFrom[i], hi = run.logFrom[i + 1] - 1, found = -1;
	while (lo <= hi) { const mid = (lo + hi) >> 1, j = run.logOrder[mid]; if (run.log.t[j] <= t) { found = j; lo = mid + 1; } else hi = mid - 1; }
	return found;
};
/* Items arrived by a moment: their count (arrivals are in time order). */
const arrivedBy = (run, t) => { let lo = 0, hi = run.N; while (lo < hi) { const mid = (lo + hi) >> 1; if (run.items.arrive[mid] <= t) lo = mid + 1; else hi = mid; } return lo; };

/**
 * What stands where at a moment: every pile (a stage's instance, by state, with how many items and the one there longest, and with options.items, every
 * item there by index, in the order they came), the count in each state, the state of each member's latest item (by member index, -1 before its first),
 * and every unit's state and how many of its slots are taken.
 */
function at(run, t, options) {
	const items = !!(options && options.items), n = arrivedBy(run, t), piles = new Map(), states = {}, src = run.R.arrivals.from, members = new Int16Array(run.R.populations[src].count).fill(-1), latest = new Float64Array(members.length).fill(-1);
	for (const s of run.stateIds) states[s] = 0;
	for (let i = 0; i < n; i++) {
		const j = entryAt(run, i, t);
		if (j < 0) continue;
		const g = run.log.g[j], s = run.log.s[j], k = run.log.k[j], key = g + '|' + k + '|' + s;
		let p = piles.get(key);
		if (!p) { p = { stage: run.stages[g].id, instance: k, state: run.stateIds[s], count: 0, longest: -1, since: Infinity }; if (items) p.items = []; piles.set(key, p); }
		p.count++;
		if (items) p.items.push(i);
		if (run.log.t[j] < p.since) { p.since = run.log.t[j]; p.longest = i; }
		states[run.stateIds[s]]++;
		const m = run.items.member[i];
		if (run.items.arrive[i] >= latest[m]) { latest[m] = run.items.arrive[i]; members[m] = s; }
	}
	const units = run.units.map((u) => ({ stage: run.stages[u.g].id, instance: u.k, n: u.n, state: unitStateAt(u, t), busy: busyAt(run, u, t) })).filter((u) => u.state !== 'gone');
	return { t, arrived: n, piles: [...piles.values()], states, members: { [src]: members }, units };
}
/* A unit's state at a moment (gone before it was made), and how many of its slots were taken then. */
const unitStateAt = (u, t) => { let state = 'gone'; for (const [when, s] of u.log) { if (when <= t) state = s; else break; } return state; };
const busyAt = (run, u, t) => {
	const B = run.busy;
	let lo = run.busyFrom[u.key], hi = run.busyFrom[u.key + 1] - 1, v = 0;
	while (lo <= hi) { const mid = (lo + hi) >> 1, j = run.busyOrder[mid]; if (B.t[j] <= t) { v = B.n[j]; lo = mid + 1; } else hi = mid - 1; }
	return v;
};

/* A member's name: its population's template, {n} its number from 1 and {n:000} that number at least that many digits wide. */
const nameOf = (run, pop, m) => String(run.R.populations[pop].name).replace(/\{n(?::(0+))?\}/g, (_, pad) => String(m + 1).padStart(pad ? pad.length : 0, '0'));
const groupOf = (run, pop, m) => { const p = run.R.populations[pop]; return p.group ? Math.floor(m / p.group.size) : 0; };
const groupName = (run, pop, gi) => String(run.R.populations[pop].group.name).replace(/\{n(?::(0+))?\}/g, (_, pad) => String(gi + 1).padStart(pad ? pad.length : 0, '0'));
/* An item's identity: the arrivals' name of its member and its place in that member's day, and how many days before the last it came on that day. */
const idOf = (run, i) => {
	const A = run.R.arrivals, days = run.R.time.days - 1 - run.items.day[i], who = nameOf(run, A.from, run.items.member[i]);
	const t = days > 0 && A.earlier ? A.earlier : A.name;
	return String(t).replace('{member}', who).replace('{k}', String(run.items.k[i])).replace('{ago}', String(days));
};
const find = (run, id) => { if (!run.ids) { run.ids = new Map(); for (let i = 0; i < run.N; i++) run.ids.set(idOf(run, i), i); } const i = run.ids.get(id); return i === undefined ? -1 : i; };
const clock = (run, t) => { const day = Math.floor(t / DAY), s = t - day * DAY; return { day: day - (run.R.time.days - 1), hh: Math.floor(s / HOUR), mm: Math.floor((s % HOUR) / 60), ss: Math.floor(s % 60) }; };

/* One item whole: who sent it and where its work went, its states in time order, every attempt, its answer and its status reads. */
function item(run, i) {
	const I = run.items, R = run.R, pops = {};
	for (const [id] of Object.entries(R.populations)) if (id !== R.arrivals.from) pops[id] = { index: run.memberOf(id, I.member[i]), name: nameOf(run, id, run.memberOf(id, I.member[i])) };
	const history = [];
	for (let x = run.logFrom[i]; x < run.logFrom[i + 1]; x++) { const j = run.logOrder[x]; history.push({ at: run.log.t[j], stage: run.stages[run.log.g[j]].id, instance: run.log.k[j], state: run.stateIds[run.log.s[j]] }); }
	const attempts = [];
	for (let x = run.attemptsFrom[i]; x < run.attemptsFrom[i + 1]; x++) { const a = run.attemptsOrder[x]; attempts.push({ no: run.attempts.no[a], start: run.attempts.start[a], end: run.attempts.end[a], outcome: ['open', 'replied', 'expired'][run.attempts.out[a]], instance: run.attempts.k[a] }); }
	const P = R.arrivals.polls, src = R.arrivals.from, m = I.member[i];
	return {
		index: i, id: idOf(run, i), member: { population: src, index: m, name: nameOf(run, src, m), group: R.populations[src].group ? { index: groupOf(run, src, m), name: groupName(run, src, groupOf(run, src, m)) } : null },
		members: pops, day: I.day[i] - (R.time.days - 1), k: I.k[i], arrive: I.arrive[i], history, attempts, carried: I.carried[i],
		answer: Number.isNaN(I.answerAt[i]) ? null : { at: I.answerAt[i], ok: !!I.answerOk[i] }, workDone: Number.isNaN(I.calleeDone[i]) ? null : I.calleeDone[i],
		polls: { count: P.count, over: P.over, first: I.arrive[i] + P.over / (2 * Math.max(1, P.count)), every: P.over / Math.max(1, P.count) },
	};
}
/* What a member has recorded and no item has carried yet, at a moment: how many, from which of its records (its index from the run's start), and
 * since when (its latest item's arrival, else the run's start). */
const pending = (run, m, t) => {
	const C = run.R.arrivals.carries;
	if (!C) return { count: 0, from: 0, since: 0 };
	let lo = run.memberFrom[m], hi = run.memberFrom[m + 1] - 1, since = 0;
	while (lo <= hi) { const mid = (lo + hi) >> 1, i = run.memberOrder[mid]; if (run.items.arrive[i] <= t) { since = run.items.arrive[i]; lo = mid + 1; } else hi = mid - 1; }
	const from = recordedBy(C, run.phase[m], since);
	return { count: Math.max(0, recordedBy(C, run.phase[m], t) - from), from, since };
};
/* One of a member's records, by its index from the run's start: its day, its place in that day, when it was recorded and its name. */
const recordOf = (run, m, g) => {
	const C = run.R.arrivals.carries, day = Math.floor(g / C.each), j = g - day * C.each, step = (C.closes - C.opens) / C.each;
	return { day: day - (run.R.time.days - 1), n: j + 1, at: day * DAY + C.opens + (j + run.phase[m]) * step, name: String(C.name).replace('{member}', nameOf(run, run.R.arrivals.from, m)).replace('{n}', String(j + 1)) };
};
/* The state an item stands in at a moment, where, and since when (null before it arrived). */
const stateOf = (run, i, t) => { const j = entryAt(run, i, t); return j < 0 ? null : { state: run.stateIds[run.log.s[j]], stage: run.stages[run.log.g[j]].id, instance: run.log.k[j], since: run.log.t[j] }; };

/* ---------------------------------------------------------------- measures over the run's time */
/**
 * A declared measure over a grid of the run's time ({ from, step, n }: n points, each a step of seconds ending at from + step * (k + 1)), as a series,
 * and its rows when it is per instance. Rates are per `per` seconds; shares are percentages; counts are as they stand at each point's end.
 */
function measure(run, m, grid) {
	const { from, step, n } = grid, R = run.R, I = run.items, bin = (t) => Math.floor((t - from) / step), perStep = m.per ? m.per / step : 1;
	const zero = () => new Float64Array(n);
	const out = zero();
	const stageG = m.stage === undefined ? -1 : run.stageIndex.get(m.stage);
	if (m.stage !== undefined && stageG === undefined) return { series: Array.from(out), found: 'the run has no stage ' + m.stage };
	const stateSet = m.states ? new Set(m.states.map((s) => run.stateIndex.get(s))) : null;
	if (m.of === 'arrivals') {
		for (let i = 0; i < run.N; i++) { const b = bin(I.arrive[i]); if (b >= 0 && b < n) out[b]++; }
		return { series: Array.from(out, (v) => v * perStep) };
	}
	if (m.of === 'polls') {
		// Each item's status reads, spread evenly over the time it reads after it arrives.
		const P = R.arrivals.polls, rate = P.count / P.over;
		for (let i = 0; i < run.N; i++) {
			const a = I.arrive[i], z = a + P.over;
			for (let b = Math.max(0, bin(a)); b < n && from + b * step < z; b++) { const lo = Math.max(a, from + b * step), hi = Math.min(z, from + (b + 1) * step); if (hi > lo) out[b] += (hi - lo) * rate; }
		}
		return { series: Array.from(out, (v) => v * perStep) };
	}
	if (m.of === 'answers') {
		const all = zero();
		for (let i = 0; i < run.N; i++) { const t = I.answerAt[i]; if (Number.isNaN(t)) continue; const b = bin(t); if (b < 0 || b >= n) continue; all[b]++; if (m.ok === undefined || (m.ok ? I.answerOk[i] : !I.answerOk[i])) out[b]++; }
		return { series: Array.from(out, (v, b) => (m.share ? (all[b] ? (100 * v) / all[b] : 0) : v * perStep)) };
	}
	if (m.of === 'attempts') {
		const A = run.attempts, all = zero(), want = m.outcome === undefined ? -1 : ['open', 'replied', 'expired'].indexOf(m.outcome), rows = m.rows ? Array.from({ length: run.instances[run.stageIndex.get(run.pipe.find((x) => x.id === m.stage)?.to)] || 1 }, zero) : null;
		for (let a = 0; a < A.item.length; a++) {
			const t = want < 0 ? A.start[a] : A.end[a];
			if (Number.isNaN(t)) continue;
			const b = bin(t);
			if (b < 0 || b >= n) continue;
			all[b]++;
			if (want < 0 || A.out[a] === want) { out[b]++; if (rows) rows[A.k[a]][b]++; }
		}
		const f = (v, b) => (m.share ? (all[b] ? (100 * v) / all[b] : 0) : v * perStep);
		return { series: Array.from(out, f), rows: rows ? rows.map((r) => Array.from(r, f)) : undefined };
	}
	if (m.of === 'reply') {
		// How long the dependency took to answer each request, from its arrival there to its reply, by the reply's moment: the quantile q of each point.
		const Q = run.requests, k = run.stageIndex.get(m.stage), rowsN = run.instances[k] || 1, cells = Array.from({ length: rowsN }, () => Array.from({ length: n }, () => [])), allCells = Array.from({ length: n }, () => []);
		const callee = run.stages[k];
		for (let r = 0; r < Q.item.length; r++) {
			if (Number.isNaN(Q.reply[r])) continue;
			const b = bin(Q.reply[r]);
			if (b < 0 || b >= n) continue;
			const took = (Q.reply[r] - Q.enq[r]) * (m.unit === 'ms' ? 1000 : 1), row = callee.per ? run.memberOf(callee.per, run.items.member[Q.item[r]]) : 0;
			cells[row][b].push(took); allCells[b].push(took);
		}
		const q = m.q === undefined ? 0.5 : m.q, pick = (xs, prev) => { if (!xs.length) return prev; xs.sort((a, b) => a - b); return xs[Math.min(xs.length - 1, Math.floor(xs.length * q))]; };
		const fold = (list) => { let prev = 0; return list.map((xs) => (prev = pick(xs, prev))); };
		return { series: fold(allCells), rows: m.rows ? cells.map(fold) : undefined };
	}
	if (m.of === 'in') {
		// How many items stand in the states at each point's end, swept once through the log in time order.
		const L = run.log, last = new Int32Array(run.N).fill(-1), rowsN = stageG >= 0 ? run.instances[stageG] : 1, rows = m.rows ? Array.from({ length: rowsN }, zero) : null, lastK = new Int32Array(run.N);
		let count = 0, j = 0;
		const rowCount = new Float64Array(rowsN);
		const counted = (g, s) => stateSet.has(s) && (stageG < 0 || g === stageG);
		for (let b = 0; b < n; b++) {
			const end = from + (b + 1) * step;
			for (; j < L.t.length && L.t[j] <= end; j++) {
				const i = L.i[j], was = last[i];
				if (was >= 0 && counted(L.g[was], L.s[was])) { count--; rowCount[lastK[i]]--; }
				last[i] = j; lastK[i] = L.k[j];
				if (counted(L.g[j], L.s[j])) { count++; rowCount[L.k[j]]++; }
			}
			out[b] = count;
			if (rows) for (let r = 0; r < rowsN; r++) rows[r][b] = rowCount[r];
		}
		return { series: Array.from(out), rows: rows ? rows.map((r) => Array.from(r)) : undefined };
	}
	if (m.of === 'oldest' || m.of === 'past') {
		// When each item first reached the state it waits for (or one past it in the model's order of states).
		const until = run.stateIndex.get(m.until), reached = reachedAt(run, until);
		if (m.of === 'oldest') {
			// The oldest item not yet there is the first in arrival order not yet there; reaching it is for good, so that first never moves back.
			let p = 0;
			for (let b = 0; b < n; b++) {
				const end = from + (b + 1) * step;
				while (p < run.N && I.arrive[p] <= end && reached[p] <= end) p++;
				out[b] = p < run.N && I.arrive[p] <= end ? (end - I.arrive[p]) / (m.per || 1) : 0;
			}
			return { series: Array.from(out) };
		}
		const due = zero(), late = zero(), deadline = m.deadline;
		for (let i = 0; i < run.N; i++) { const t = I.arrive[i] + deadline, b = bin(t); if (b < 0 || b >= n || t > R.time.end) continue; due[b]++; if (reached[i] > t) late[b]++; }
		return { series: Array.from(late, (v, b) => (due[b] ? (100 * v) / due[b] : 0)) };
	}
	if (m.of === 'stay') {
		// How long items took from first standing in one state to first standing in another, by the moment they reached it: the mean of each point.
		const a = run.stateIndex.get(m.from), z = run.stateIndex.get(m.to), sum = zero(), cnt = zero();
		for (let i = 0; i < run.N; i++) {
			let ta = NaN, tz = NaN;
			for (let x = run.logFrom[i]; x < run.logFrom[i + 1]; x++) { const j = run.logOrder[x]; if (run.log.s[j] === a && Number.isNaN(ta)) ta = run.log.t[j]; if (run.log.s[j] === z && Number.isNaN(tz)) tz = run.log.t[j]; }
			if (Number.isNaN(ta) || Number.isNaN(tz)) continue;
			const b = bin(tz);
			if (b >= 0 && b < n) { sum[b] += (tz - ta) / (m.per || 1); cnt[b]++; }
		}
		let prev = 0;
		return { series: Array.from(sum, (v, b) => (prev = cnt[b] ? v / cnt[b] : prev)) };
	}
	if (m.of === 'load') {
		// The share of the units' rate the requests take at each point: every item a request when it arrives and its status reads as they come, over
		// the units standing (not starting) at the point's end, each serving its rate.
		const g = stageG, units = run.units.filter((u) => u.g === g), rate = run.stages[g].units.rate, reads = measure(run, { of: 'polls' }, grid).series;
		for (let i = 0; i < run.N; i++) { const b = bin(I.arrive[i]); if (b >= 0 && b < n) out[b]++; }
		return { series: Array.from(out, (v, b) => { const end = from + (b + 1) * step; let live = 0; for (const u of units) { const s = unitStateAt(u, end); if (s !== 'gone' && s !== 'starting') live++; } return live ? Math.min(100, (100 * (v + reads[b])) / (step * live * rate)) : 0; }) };
	}
	if (m.of === 'units' || m.of === 'busy') {
		const g = stageG, rowsN = run.instances[g], rows = Array.from({ length: rowsN }, zero), units = run.units.filter((u) => u.g === g);
		if (m.of === 'units') {
			for (let b = 0; b < n; b++) { const end = from + (b + 1) * step; for (const u of units) { let s = 'gone'; for (const [w, st] of u.log) { if (w <= end) s = st; else break; } if (s !== 'gone') { out[b]++; rows[u.k][b]++; } } }
			return { series: Array.from(out), rows: m.rows ? rows.map((r) => Array.from(r)) : undefined };
		}
		// The share of the slots taken over each point, time-weighted: slots taken by items, and the status reads' own share of the work when the
		// measure says how long a read keeps a slot.
		const S = run.stages[g].units.slots, taken = zero(), offered = zero(), B = run.busy, keys = new Set(units.map((u) => u.key));
		const level = new Map(), since = new Map();
		const add = (key, t0, t1, v) => { for (let b = Math.max(0, bin(t0)); b < n && from + b * step < t1; b++) { const lo = Math.max(t0, from + b * step), hi = Math.min(t1, from + (b + 1) * step); if (hi > lo) taken[b] += (hi - lo) * v; } };
		for (let j = 0; j < B.t.length; j++) { const key = B.u[j]; if (!keys.has(key)) continue; if (level.has(key)) add(key, since.get(key), B.t[j], level.get(key)); level.set(key, B.n[j]); since.set(key, B.t[j]); }
		for (const [key, v] of level) add(key, since.get(key), from + n * step, v);
		for (let b = 0; b < n; b++) { const end = from + (b + 1) * step; let live = 0; for (const u of units) { let s = 'gone'; for (const [w, st] of u.log) { if (w <= end) s = st; else break; } if (s !== 'gone' && s !== 'starting') live++; } offered[b] = live * S * step; }
		if (m.reads) { const reads = measure(run, { of: 'polls' }, grid).series; for (let b = 0; b < n; b++) taken[b] += reads[b] * m.reads; }
		return { series: Array.from(taken, (v, b) => (offered[b] ? Math.min(100, (100 * v) / offered[b]) : 0)) };
	}
	return { series: Array.from(out), found: 'no measure of ' + m.of };
}
/* When each item first reached a state, or one past it in the model's order of states (Infinity if never). */
function reachedAt(run, s) {
	const out = new Float64Array(run.N).fill(Infinity);
	for (let i = 0; i < run.N; i++) for (let x = run.logFrom[i]; x < run.logFrom[i + 1]; x++) { const j = run.logOrder[x]; if (run.log.s[j] >= s) { out[i] = run.log.t[j]; break; } }
	return out;
}

/* ---------------------------------------------------------------- evidence and comparison */
/**
 * Where the run's work waited, from one moment to another, sampled each step: the pile (a stage's instance in a state that is not the end) that held
 * the most at once, when, and the item there longest then; and where the time went: for each stage's instance, the item-seconds items spent there in a
 * state that is not the end, most first.
 */
function evidence(run, from, to, step) {
	const dt = step || Math.max(60, (to - from) / 360), done = run.stateIndex.get(run.R.done), top = { count: 0 }, open = { count: 0 };
	// A state whose outcome is not known yet: one the model says is waiting, active or uncertain (not known, not done).
	const unknown = new Set(Object.entries(run.R.states).filter(([, s]) => ['waiting', 'active', 'uncertain'].includes(s.kind)).map(([id]) => id));
	for (let t = from + dt; t <= to + 1e-9; t += dt) {
		const A = at(run, t);
		for (const p of A.piles) {
			if (run.stateIndex.get(p.state) === done) continue;
			const rec = { stage: p.stage, instance: p.instance, state: p.state, count: p.count, at: t, item: p.longest, since: p.since };
			if (p.count > top.count) Object.assign(top, rec);
			if (unknown.has(p.state) && p.count > open.count) Object.assign(open, rec);
		}
	}
	const named = (x) => (x.count ? Object.assign({}, x, { id: idOf(run, x.item) }) : null);
	const spent = new Map(), L = run.log;
	for (let i = 0; i < run.N; i++) {
		for (let x = run.logFrom[i]; x < run.logFrom[i + 1]; x++) {
			const j = run.logOrder[x], nextJ = x + 1 < run.logFrom[i + 1] ? run.logOrder[x + 1] : -1;
			if (L.s[j] === done) continue;
			const a = Math.max(from, L.t[j]), z = Math.min(to, nextJ < 0 ? to : L.t[nextJ]);
			if (z <= a) continue;
			const key = run.stages[L.g[j]].id + '|' + L.k[j];
			spent.set(key, (spent.get(key) || 0) + (z - a));
		}
	}
	const where = [...spent].map(([key, s]) => { const [stage, k] = key.split('|'); return { stage, instance: Number(k), seconds: s }; }).sort((a, b) => b.seconds - a.seconds);
	return { waiting: named(top), unresolved: named(open), where };
}
/**
 * Two runs of one schedule at a moment: each one's count in every state, and every item whose state differs between them, by its identity. Both runs
 * deal each day's items to the same members in the same order when the number of items is the same, so the same index is the same item (who sent it,
 * and which of its day); where an experiment moved items in time, an item may have arrived in one run and not yet in the other.
 */
function compare(a, b, t) {
	const A = at(a, t), B = at(b, t), differs = [], n = Math.min(a.N, b.N);
	let same = 0, other = 0;
	for (let i = 0; i < n; i++) {
		if (a.items.member[i] !== b.items.member[i] || a.items.k[i] !== b.items.k[i] || a.items.day[i] !== b.items.day[i]) { other++; continue; }
		same++;
		const x = stateOf(a, i, t), y = stateOf(b, i, t);
		if ((x ? x.state : null) !== (y ? y.state : null)) differs.push({ index: i, id: idOf(a, i), before: x ? x.state : null, after: y ? y.state : null });
	}
	return { t, before: A.states, after: B.states, differs, same, other, onlyBefore: Math.max(0, a.N - n), onlyAfter: Math.max(0, b.N - n) };
}

root.SFXModel = { resolve, run, at, item, stateOf, find, idOf, nameOf, groupOf, groupName, clock, measure, evidence, compare, pending, recordOf, hourShares, apportion, sample, hash, HOUR, DAY };
})(typeof window === 'undefined' ? globalThis : window);
