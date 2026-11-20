/* The Learning Studio's Spatial view (designs/sidefx-learning-studio-spatial-v05, approved 2026-11-19): every teaching figure's
 * Flat | Spatial switch. Spatial draws the figure's view data (data-sp-view, drawn by the server with the page's catalog in
 * data-sp-catalog) as a WebGL scene of the catalog's objects: an object for each node, a tinted plate for each group, an arc for
 * each edge and the picked flow's dot; Canvas 2D draws it where WebGL is missing. The server draws every element and every word.
 * This file builds no markup: it toggles classes, sets attributes, text and CSS custom properties on what is there, and draws on
 * the canvas. The drawing's SMIL clock is public/js/workbench.js's; this reads it for the dot and restores it on leaving Spatial.
 * Deep links: ?sp-figure=SECTION&sp-mode=spatial|flat&sp-flow=N&sp-step=K&sp-select=NODE&sp-view=top|tilted&sp-expand=1&sp-still=1.
 * Every selector is a literal, so the hooks the test suite extracts are all the hooks there are:
 * contracts/ui/workbench-spatial-hooks.json declares exactly those. */
(function () {
'use strict';
const doc = document, root = doc.querySelector('[data-sp-catalog]');
if (!root) return;
// The page's catalog: data its contract and the learning crawl hold, so it is read as it is.
const C = JSON.parse(root.dataset.spCatalog);
const PI = Math.PI, RAD = PI / 180, KEY = 'sfx.spatial.mode';
// How the scene answers a drag, a key, the wheel and the screen: the policy's controls (policy/learning-spatial), in the catalog.
const CTL = C.controls, TURN = CTL.turn, TILT = CTL.tilt, KEY_TURN = CTL.keyTurn, KEY_TILT = CTL.keyTilt, ZOOM_KEY = CTL.zoomKey, ZOOM_TOOL = CTL.zoomTool, WHEEL = CTL.wheel, WHEEL_PINCH = CTL.wheelPinch;
const mq = (q) => (window.matchMedia ? window.matchMedia(q) : { matches: false });
const reduced = mq('(prefers-reduced-motion: reduce)');
const figs = [];
let raf = 0;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const d = (e, k) => e.dataset[k];
const by = (list, k) => new Map([...list].map((e) => [d(e, k), e]));
const pressed = (e, on) => e.setAttribute('aria-pressed', on ? 'true' : 'false');
const show = (e, on) => { if (e && e.hasAttribute('hidden') === on) { if (on) e.removeAttribute('hidden'); else e.setAttribute('hidden', ''); } };
const ms = () => (reduced.matches ? 0 : C.camera.easeMs);
const remembered = () => { try { return window.sessionStorage.getItem(KEY); } catch (e) { return null; } };
const remember = (v) => { try { window.sessionStorage.setItem(KEY, v); } catch (e) { /* private window */ } };

/* ---------------------------------------------------------------- vectors and matrices */
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const scale = (a, s) => a.map((v) => v * s);
const dot = (a, b) => a.reduce((v, x, i) => v + x * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => scale(a, 1 / (len3(a) || 1));
const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const rgb = (c) => 'rgb(' + c.map((v) => Math.round(clamp(v, 0, 1) * 255)).join(',') + ')';
const ident = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const xform = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
/* A part's matrix: translate, turn about x, y, z in that order, then size. */
const model = (at, sz, rot) => {
	let m = ident();
	m[12] = at[0]; m[13] = at[1]; m[14] = at[2];
	for (let axis = 0; axis < 3; axis++) {
		const a = (rot && rot[axis]) || 0;
		if (!a) continue;
		const q = ident(), c = Math.cos(a), s = Math.sin(a);
		if (axis === 0) { q[5] = c; q[6] = s; q[9] = -s; q[10] = c; }
		if (axis === 1) { q[0] = c; q[2] = -s; q[8] = s; q[10] = c; }
		if (axis === 2) { q[0] = c; q[1] = s; q[4] = -s; q[5] = c; }
		m = mul(m, q);
	}
	const q = ident(); q[0] = sz[0]; q[5] = sz[1]; q[10] = sz[2];
	return mul(m, q);
};
const perspective = (fov, aspect, near, far) => { const f = 1 / Math.tan(fov / 2), k = 1 / (near - far); return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * k, -1, 0, 0, 2 * far * near * k, 0]; };
const lookAt = (eye, target) => { const z = norm(sub(eye, target)), x = norm(cross([0, 1, 0], z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]; };
/* The Workbench's own easing, read from its --ease token (a cubic-bezier); none declared means linear. */
const easing = () => {
	const m = /cubic-bezier\(([^)]*)\)/.exec(window.getComputedStyle(doc.documentElement).getPropertyValue('--ease'));
	const [x1, y1, x2, y2] = m ? m[1].split(',').map(Number) : [];
	if (!m || [x1, y1, x2, y2].some((v) => !Number.isFinite(v))) return (t) => t;
	const bez = (a, b, s) => 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s;
	return (t) => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (bez(x1, x2, mid) < t) lo = mid; else hi = mid; } return bez(y1, y2, (lo + hi) / 2); };
};

/* The seven unit shapes. A cone takes its taper (top radius over base radius), a wedge its apex (0 the left corner, 1 the right). */
const geometry = (kind, param) => {
	const p = [], n = [];
	const tri = (a, b, c, normal) => { p.push(...a, ...b, ...c); const v = normal || norm(cross(sub(b, a), sub(c, a))); n.push(...v, ...v, ...v); };
	if (kind === 'box') {
		const faces = [[[1, 0, 0], [.5, -.5, -.5], [.5, .5, -.5], [.5, .5, .5], [.5, -.5, .5]], [[-1, 0, 0], [-.5, -.5, .5], [-.5, .5, .5], [-.5, .5, -.5], [-.5, -.5, -.5]], [[0, 1, 0], [-.5, .5, -.5], [-.5, .5, .5], [.5, .5, .5], [.5, .5, -.5]], [[0, -1, 0], [-.5, -.5, .5], [-.5, -.5, -.5], [.5, -.5, -.5], [.5, -.5, .5]], [[0, 0, 1], [.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5], [-.5, -.5, .5]], [[0, 0, -1], [-.5, -.5, -.5], [-.5, .5, -.5], [.5, .5, -.5], [.5, -.5, -.5]]];
		for (const [v, a, b, c, e] of faces) { tri(a, b, c, v); tri(a, c, e, v); }
	} else if (kind === 'sphere') {
		const f = (u, v) => [Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v)];
		for (let y = 0; y < 12; y++) for (let x = 0; x < 20; x++) { const a = f(x / 20 * 2 * PI, y / 12 * PI), b = f((x + 1) / 20 * 2 * PI, y / 12 * PI), c = f((x + 1) / 20 * 2 * PI, (y + 1) / 12 * PI), e = f(x / 20 * 2 * PI, (y + 1) / 12 * PI); p.push(...a, ...b, ...c, ...a, ...c, ...e); n.push(...a, ...b, ...c, ...a, ...c, ...e); }
	} else if (kind === 'ring') {
		const f = (u, v) => [(1 + Math.cos(v) * .07) * Math.cos(u), Math.sin(v) * .07, (1 + Math.cos(v) * .07) * Math.sin(u)];
		for (let x = 0; x < 48; x++) for (let y = 0; y < 6; y++) { const a = f(x / 48 * PI * 2, y / 6 * PI * 2), b = f((x + 1) / 48 * PI * 2, y / 6 * PI * 2), c = f((x + 1) / 48 * PI * 2, (y + 1) / 6 * PI * 2), e = f(x / 48 * PI * 2, (y + 1) / 6 * PI * 2); tri(a, b, c); tri(a, c, e); }
	} else if (kind === 'cone') {
		for (let x = 0; x < 32; x++) {
			const a = x / 32 * PI * 2, b = (x + 1) / 32 * PI * 2, pa = [Math.cos(a), -.5, Math.sin(a)], pb = [Math.cos(b), -.5, Math.sin(b)], pc = [param * Math.cos(b), .5, param * Math.sin(b)], pd = [param * Math.cos(a), .5, param * Math.sin(a)];
			const side = norm([Math.cos((a + b) / 2), 1 - param, Math.sin((a + b) / 2)]);
			tri(pa, pb, pc, side); tri(pa, pc, pd, side); tri([0, -.5, 0], pb, pa, [0, -1, 0]);
			if (param > 0) tri([0, .5, 0], pd, pc, [0, 1, 0]);
		}
	} else if (kind === 'wedge') {
		const l = [-.5, -.5], r = [.5, -.5], top = [param - .5, .5], z = .5, at = (q, zz) => [q[0], q[1], zz];
		tri(at(l, z), at(r, z), at(top, z), [0, 0, 1]); tri(at(r, -z), at(l, -z), at(top, -z), [0, 0, -1]);
		tri(at(l, z), at(l, -z), at(r, -z), [0, -1, 0]); tri(at(l, z), at(r, -z), at(r, z), [0, -1, 0]);
		const left = norm([-1, top[0] - l[0], 0]), right = norm([1, r[0] - top[0], 0]);
		tri(at(l, z), at(top, z), at(top, -z), left); tri(at(l, z), at(top, -z), at(l, -z), left);
		tri(at(r, z), at(r, -z), at(top, -z), right); tri(at(r, z), at(top, -z), at(top, z), right);
	} else {
		const seg = kind === 'hex' ? 6 : 32;
		for (let x = 0; x < seg; x++) {
			const a = x / seg * PI * 2, b = (x + 1) / seg * PI * 2, pa = [Math.cos(a), -.5, Math.sin(a)], pb = [Math.cos(b), -.5, Math.sin(b)], pc = [Math.cos(b), .5, Math.sin(b)], pd = [Math.cos(a), .5, Math.sin(a)];
			const side = norm([Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)]);
			tri(pa, pb, pc, side); tri(pa, pc, pd, side); tri([0, .5, 0], pd, pc, [0, 1, 0]); tri([0, -.5, 0], pb, pa, [0, -1, 0]);
		}
	}
	return { positions: p, normals: n };
};

/* The canvas's context: WebGL, else the 2D context the software fallback draws with. A canvas keeps the first kind it gives. */
const acquire = (canvas) => {
	try { const gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'low-power' }); if (gl) return { gl }; } catch (e) { /* no WebGL */ }
	try { const ctx = canvas.getContext('2d', { alpha: false }); if (ctx) return { ctx }; } catch (e) { /* no Canvas */ }
	return null;
};

/* ---------------------------------------------------------------- the renderer of one figure */
const VS = 'attribute vec3 aPosition;attribute vec3 aNormal;uniform mat4 uMVP;uniform mat4 uModel;varying vec3 vNormal;varying vec3 vWorld;void main(){gl_Position=uMVP*vec4(aPosition,1.0);vWorld=(uModel*vec4(aPosition,1.0)).xyz;vNormal=mat3(uModel)*aNormal;}';
const FS = 'precision mediump float;varying vec3 vNormal;varying vec3 vWorld;uniform vec3 uColor;uniform float uEmission;uniform float uAlpha;uniform vec3 uEye;uniform vec3 uLight;uniform vec3 uRim;uniform vec3 uShade;void main(){vec3 N=normalize(vNormal);float l=max(dot(N,uLight),0.0);float rim=pow(1.0-abs(dot(N,normalize(uEye-vWorld))),uShade.z);vec3 c=uColor*(uShade.x+uShade.y*l)+uColor*uEmission+uRim*rim;gl_FragColor=vec4(c,uAlpha);}';
const make = (f, onResize) => {
	const canvas = f.canvas, host = f.stage, P = C.palette, E = C.edges, K = C.camera, L = C.lighting, light = norm(L.direction);
	const tintOf = (i) => P[C.tints[i % C.tints.length]];
	const meshes = new Map(), cache = new Map(), cam = { tilt: 0, az: 0, dist: 20, px: 0, py: 0 }, ease = easing();
	const got = acquire(canvas);
	if (!got) throw new Error('No canvas');
	const soft = !got.gl, gl = got.gl, ctx = got.ctx;
	let scene = { plates: [], objs: [], arcs: [], notes: [], bounds: null }, st = { selectedId: null, currentIds: new Set(), activeEdges: new Set(), reached: new Set(), dim: new Set(), tags: new Set(), focus: new Set(), dot: null };
	let marks = '', width = 1, height = 1, dpr = 1, fitDist = 20, target = [0, 0, 0], vp = null, eye = null, frame = 0, anim = null, lost = false, faces = [], back = [], behind = true, prog, loc, dyn;
	const r = { cam, live: false, soft };

	/* graphics */
	const upload = (data) => {
		if (soft) return { positions: data.positions, normals: data.normals, count: data.positions.length / 3 };
		const p = gl.createBuffer(), n = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, p); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.positions), gl.STATIC_DRAW);
		gl.bindBuffer(gl.ARRAY_BUFFER, n); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.normals), gl.STATIC_DRAW);
		return { position: p, normal: n, count: data.positions.length / 3 };
	};
	if (!soft) {
		const compile = (kind, source) => { const s = gl.createShader(kind); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
		const v = compile(gl.VERTEX_SHADER, VS), fr = compile(gl.FRAGMENT_SHADER, FS);
		prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, fr); gl.linkProgram(prog);
		if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
		gl.useProgram(prog);
		loc = {};
		for (const name of ['uMVP', 'uModel', 'uColor', 'uEmission', 'uAlpha', 'uEye', 'uLight', 'uRim', 'uShade']) loc[name] = gl.getUniformLocation(prog, name);
		loc.aPosition = gl.getAttribLocation(prog, 'aPosition'); loc.aNormal = gl.getAttribLocation(prog, 'aNormal');
		gl.enableVertexAttribArray(loc.aPosition); gl.enableVertexAttribArray(loc.aNormal);
		gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
		gl.clearColor(P.bg[0], P.bg[1], P.bg[2], 1);
		gl.uniform3fv(loc.uLight, light); gl.uniform3fv(loc.uRim, P[L.rim.color]); gl.uniform3fv(loc.uShade, [L.ambient, L.diffuse, L.rim.power]);
		dyn = { position: gl.createBuffer(), normal: gl.createBuffer() };
	}
	for (const kind of ['box', 'cylinder', 'sphere', 'hex', 'ring']) meshes.set(kind, upload(geometry(kind, 0)));
	const pt = (m, p) => { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return w <= 0 ? null : { x: (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * width / 2 + width / 2, y: -(m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * height / 2 + height / 2, depth: w }; };
	const project = (p) => pt(vp, p);
	const softMesh = (mesh, m, color, emission, alpha) => {
		const rimColor = P[L.rim.color], p = mesh.positions, n = mesh.normals, out = behind ? back : faces;
		for (let i = 0; i < p.length; i += 9) {
			const world = [xform(m, p.slice(i, i + 3)), xform(m, p.slice(i + 3, i + 6)), xform(m, p.slice(i + 6, i + 9))];
			const normal = norm([m[0] * n[i] + m[4] * n[i + 1] + m[8] * n[i + 2], m[1] * n[i] + m[5] * n[i + 1] + m[9] * n[i + 2], m[2] * n[i] + m[6] * n[i + 1] + m[10] * n[i + 2]]);
			const center = scale(add(add(world[0], world[1]), world[2]), 1 / 3);
			if (dot(normal, sub(eye, center)) < -.001) continue;
			const screen = world.map(project);
			if (screen.some((v) => !v) || screen.every((v) => v.x < 0) || screen.every((v) => v.x > width) || screen.every((v) => v.y < 0) || screen.every((v) => v.y > height)) continue;
			const shade = L.ambient + L.diffuse * Math.max(dot(normal, light), 0) + emission, rim = Math.pow(1 - Math.abs(dot(normal, norm(sub(eye, center)))), L.rim.power);
			const c = color.map((v, j) => Math.round(clamp(v * shade + rimColor[j] * rim, 0, 1) * 255));
			out.push({ points: screen, depth: screen.reduce((v, s) => v + s.depth, 0) / 3, color: 'rgba(' + c.join(',') + ',' + alpha + ')' });
		}
	};
	/* One shape with its matrix, color (r, g, b in 0..1), glow and opacity. */
	const draw = (kind, m, color, emission, alpha) => {
		const b = meshes.get(kind), em = emission || 0, al = alpha == null ? 1 : alpha;
		if (soft) { softMesh(b, m, color, em, al); return; }
		gl.uniformMatrix4fv(loc.uModel, false, m); gl.uniformMatrix4fv(loc.uMVP, false, mul(vp, m));
		gl.uniform3fv(loc.uColor, color); gl.uniform1f(loc.uEmission, em); gl.uniform1f(loc.uAlpha, al);
		gl.bindBuffer(gl.ARRAY_BUFFER, b.position); gl.vertexAttribPointer(loc.aPosition, 3, gl.FLOAT, false, 0, 0);
		gl.bindBuffer(gl.ARRAY_BUFFER, b.normal); gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, 0, 0);
		gl.drawArrays(gl.TRIANGLES, 0, b.count);
	};
	/* Straight lines (the floor's grid, a plate's outline), two points a segment. */
	const lines = (points, color, alpha) => {
		if (soft) {
			const out = behind ? back : faces, c = color.map((v) => Math.round(clamp(v, 0, 1) * 255));
			for (let i = 0; i + 5 < points.length; i += 6) { const a = project(points.slice(i, i + 3)), b = project(points.slice(i + 3, i + 6)); if (a && b) out.push({ points: [a, b], depth: (a.depth + b.depth) / 2 - .01, color: 'rgba(' + c.join(',') + ',' + alpha + ')', line: true }); }
			return;
		}
		const nrm = new Float32Array(points.length);
		for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
		gl.bindBuffer(gl.ARRAY_BUFFER, dyn.position); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.DYNAMIC_DRAW); gl.vertexAttribPointer(loc.aPosition, 3, gl.FLOAT, false, 0, 0);
		gl.bindBuffer(gl.ARRAY_BUFFER, dyn.normal); gl.bufferData(gl.ARRAY_BUFFER, nrm, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, 0, 0);
		gl.uniformMatrix4fv(loc.uModel, false, ident()); gl.uniformMatrix4fv(loc.uMVP, false, vp);
		gl.uniform3fv(loc.uColor, color); gl.uniform1f(loc.uEmission, .22); gl.uniform1f(loc.uAlpha, alpha);
		gl.drawArrays(gl.LINES, 0, points.length / 3);
	};
	/* A line of a given width in pixels, as a thin box between two world points (a GL line is one pixel wide). */
	const tube = (a, b, px, color, alpha) => {
		const v = sub(b, a), length = len3(v);
		if (length < 1e-6) return;
		const mid = scale(add(a, b), .5), w = px * 2 * Math.tan(K.fov / 2) * len3(sub(mid, eye)) / height;
		const x = scale(v, 1 / length), z = norm(cross(x, Math.abs(x[1]) > .95 ? [1, 0, 0] : [0, 1, 0])), y = cross(z, x);
		draw('box', [x[0] * length, x[1] * length, x[2] * length, 0, y[0] * w, y[1] * w, y[2] * w, 0, z[0] * w, z[1] * w, z[2] * w, 0, mid[0], mid[1], mid[2], 1], color, .35, alpha);
	};
	const paintSoftware = () => {
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = rgb(P.bg); ctx.fillRect(0, 0, width, height);
		faces.sort((a, b) => b.depth - a.depth);
		for (const face of [...back, ...faces]) {
			ctx.beginPath(); ctx.moveTo(face.points[0].x, face.points[0].y);
			for (let i = 1; i < face.points.length; i++) ctx.lineTo(face.points[i].x, face.points[i].y);
			if (face.line) { ctx.strokeStyle = face.color; ctx.lineWidth = 1; ctx.stroke(); } else { ctx.closePath(); ctx.fillStyle = face.color; ctx.fill(); ctx.strokeStyle = face.color; ctx.lineWidth = .45; ctx.stroke(); }
		}
	};

	/* the catalog's colors and parts */
	const color = (ref, tint) => (typeof ref === 'string' ? (ref === 'tint' ? tint : P[ref]) : blend(color(ref.mix[0], tint), color(ref.mix[1], tint), ref.mix[2]));
	/* A part list with each repeat written out. A type's parts arrive packed as [mesh, at, size, color, options?], a mix as [a, b, amount]. */
	const expand = (list) => list.map((p) => (Array.isArray(p) ? { mesh: p[0], at: p[1], size: p[2], color: Array.isArray(p[3]) ? { mix: p[3] } : p[3], ...p[4] } : p))
		.flatMap((p) => Array.from({ length: p.repeat ? p.repeat.count : 1 }, (_, i) => (i ? { ...p, at: p.at.map((v, j) => v + p.repeat.step[j] * i) } : p)));
	/* The shape a part is drawn with: a cone and a wedge are made once for each taper and apex a part declares. */
	const shape = (p) => {
		const key = p.mesh === 'cone' ? 'cone:' + (p.taper || 0) : p.mesh === 'wedge' ? 'wedge:' + (p.apex == null ? .5 : p.apex) : p.mesh;
		if (!meshes.has(key)) meshes.set(key, upload(geometry(p.mesh, key.includes(':') ? Number(key.split(':')[1]) : 0)));
		return key;
	};
	/* A part list compiled for one tint, with its dimmed colors, as matrices at the object's foot. */
	const parts = (key, list, tintIndex) => {
		const id = key + '|' + tintIndex;
		if (!cache.has(id)) {
			const tint = tintOf(tintIndex), toward = P[C.dim.toward];
			cache.set(id, expand(list).map((p) => { const c = color(p.color, tint); return { mesh: shape(p), m: model(p.at, p.size, p.rotate), color: c, dim: blend(c, toward, C.dim.amount), glow: p.glow || 0 }; }));
		}
		return cache.get(id);
	};
	const paintParts = (list, foot, dim) => { for (const p of list) { const m = p.m.slice(); m[12] += foot[0]; m[13] += foot[1]; m[14] += foot[2]; draw(p.mesh, m, dim ? p.dim : p.color, p.glow); } };

	/* the scene */
	r.setScene = (view) => {
		const u = C.world.unit, [x0, y0, w, h] = view.content, cx = x0 + w / 2, cy = y0 + h / 2, wx = (v) => (v - cx) / u, wz = (v) => (v - cy) / u;
		const plates = view.groups.map((g, i) => ({ id: g.id, x1: wx(g.box[0]), x2: wx(g.box[0] + g.box[2]), z1: wz(g.box[1]), z2: wz(g.box[1] + g.box[3]), tint: i % C.tints.length, level: 0 }));
		// The back rows stand higher: a plate rises one step above the tallest plate wholly in front of it.
		for (const p of [...plates].sort((a, b) => b.z2 - a.z2)) p.level = plates.reduce((hi, o) => (o !== p && o.z1 >= p.z2 - 1e-6 ? Math.max(hi, o.level + C.plates.terraceStep) : hi), 0);
		const plateOf = new Map(plates.map((p) => [p.id, p]));
		const objs = view.nodes.map((n) => { const p = plateOf.get(n.group); return { id: n.id, kind: n.object, tint: p.tint, pos: [wx(n.box[0] + n.box[2] / 2), p.level, wz(n.box[1] + n.box[3] / 2)] }; });
		const byId = new Map(objs.map((o) => [o.id, o]));
		const arcs = view.edges.filter((e) => byId.has(e.from) && byId.has(e.to)).map((e) => ({ id: e.id, from: byId.get(e.from), to: byId.get(e.to) }));
		const notes = view.notes.filter((n) => byId.has(n.node)).map((n) => ({ obj: byId.get(n.node), el: f.noteEl.get(n.node) }));
		const xs = plates.flatMap((p) => [p.x1, p.x2]), zs = plates.flatMap((p) => [p.z1, p.z2]);
		scene = { plates, objs, byId, arcs, notes, bounds: { low: [Math.min(...xs), 0, Math.min(...zs)], high: [Math.max(...xs), Math.max(...plates.map((p) => p.level)), Math.max(...zs)] } };
		for (const p of plates) { const e = f.plateEl.get(p.id); if (e) e.style.setProperty('--sp-tint', rgb(tintOf(p.tint))); }
		for (const o of objs) {
			const c = rgb(tintOf(o.tint)), line = f.line.get(o.id), tip = f.tip.get(o.id);
			if (line) line.style.setProperty('--sp-tint', c);
			if (tip) tip.style.setProperty('--sp-tint', c);
		}
		r.setState({});
	};
	r.setState = (next) => {
		for (const k of Object.keys(next)) st[k] = ['reached', 'dim', 'tags', 'currentIds', 'activeEdges', 'focus'].includes(k) ? new Set(next[k]) : next[k];
		const key = st.selectedId + '|' + [...st.currentIds] + '|' + [...st.dim];
		if (key !== marks) {
			marks = key;
			for (const [id, b] of f.pill) {
				b.classList.toggle('is-selected', st.selectedId === id); b.classList.toggle('is-current', st.currentIds.has(id)); b.classList.toggle('is-dim', st.dim.has(id));
				pressed(b, st.selectedId === id);
			}
		}
		r.request();
	};

	/* the camera */
	const view = (tilt, az, dist, tgt) => {
		const L2 = K.limits, pitch = clamp((90 - tilt) * RAD, (90 - L2.tiltMax) * RAD, L2.pitchMax * RAD), yaw = az * RAD;
		const e = add(tgt, scale([Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], dist));
		return { eye: e, vp: mul(perspective(K.fov, width / height, .1, 1000), lookAt(e, tgt)) };
	};
	/* The camera that frames the whole scene (plates and the tops of the objects, with room above for their labels). */
	r.fit = (tilt, az) => {
		if (!scene.bounds) return { tilt, az, dist: fitDist, px: 0, py: 0 };
		const { low, high } = scene.bounds, pts = [];
		for (const p of scene.plates) for (const x of [p.x1, p.x2]) for (const z of [p.z1, p.z2]) pts.push([x, p.level, z]);
		for (const o of scene.objs) pts.push([o.pos[0], o.pos[1], o.pos[2]], [o.pos[0], o.pos[1] + C.types[o.kind].labelHeight + K.fit.headroom, o.pos[2]]);
		const tgt = [(low[0] + high[0]) / 2, high[1] / 2 + .6, (low[2] + high[2]) / 2];
		const extent = (dist) => {
			const m = view(tilt, az, dist, tgt).vp;
			let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
			for (const p of pts) { const q = pt(m, p); if (!q) return { w: Infinity, h: Infinity }; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
			return { w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
		};
		let lo = 1, hi = 600;
		for (let i = 0; i < 32; i++) { const mid = (lo + hi) / 2, e = extent(mid); if (e.w <= width * K.fit.width && e.h <= height * K.fit.height) hi = mid; else lo = mid; }
		const e = extent(hi);
		fitDist = hi; target = tgt;
		return { tilt, az, dist: hi, px: width / 2 - e.cx, py: height / 2 - e.cy };
	};
	r.preset = (name) => r.fit(K.presets[name].tilt, K.presets[name].azimuth);
	r.setCamera = (c) => {
		Object.assign(cam, c);
		cam.tilt = clamp(cam.tilt, 0, K.limits.tiltMax); cam.dist = clamp(cam.dist, fitDist / K.limits.zoomMax, fitDist / K.limits.zoomMin);
		r.request();
	};
	/* Zoom by k about a point (pixels from the viewport's center). */
	r.zoomAt = (k, mx, my) => {
		const x = mx || 0, y = my || 0, before = cam.dist;
		r.setCamera({ dist: before / k });
		const real = before / cam.dist;
		cam.px = x - (x - cam.px) * real; cam.py = y - (y - cam.py) * real;
	};
	r.stop = () => { if (anim) { window.cancelAnimationFrame(anim.raf); anim.resolve(); anim = null; } };
	/* Moves the camera to another; resolves when it has arrived. Nothing is eased when ms is 0. */
	r.animateTo = (to, time) => {
		r.stop();
		if (!time) { r.setCamera(to); return Promise.resolve(); }
		const from = { ...cam }, t0 = performance.now(), keys = ['tilt', 'az', 'dist', 'px', 'py'];
		return new Promise((resolve) => {
			anim = { resolve, raf: 0 };
			const step = (now) => {
				const k = clamp((now - t0) / time, 0, 1), e = ease(k);
				r.setCamera(Object.fromEntries(keys.map((key) => [key, from[key] + (to[key] - from[key]) * e])));
				if (k < 1 && anim) anim.raf = window.requestAnimationFrame(step); else { anim = null; resolve(); }
			};
			anim.raf = window.requestAnimationFrame(step);
		});
	};
	r.resize = () => {
		const box = host.getBoundingClientRect(), w = Math.max(1, box.width), h = Math.max(1, box.height), ratio = Math.min(window.devicePixelRatio || 1, soft ? CTL.pixelRatio.software : CTL.pixelRatio.webgl);
		const pw = Math.round(w * ratio), ph = Math.round(h * ratio), same = w === width && h === height;
		width = w; height = h; dpr = ratio;
		if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; if (gl) gl.viewport(0, 0, pw, ph); }
		r.request();
		if (!same && w > 8 && h > 8) onResize();
	};

	/* drawing */
	r.request = () => { if (!frame && r.live) frame = window.requestAnimationFrame(() => { frame = 0; render(); }); };
	const edgePoint = (a, t) => {
		const p = add(a.from.pos, [0, E.anchor, 0]), q = add(a.to.pos, [0, E.anchor, 0]), len = Math.hypot(q[0] - p[0], q[2] - p[2]);
		return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + Math.sin(t * PI) * Math.min(E.liftMax, len * E.lift), p[2] + (q[2] - p[2]) * t];
	};
	const floor = () => {
		const F = C.floor, b = scene.bounds, step = F.grid;
		const x1 = Math.floor((b.low[0] - F.pad) / step) * step, x2 = Math.ceil((b.high[0] + F.pad) / step) * step, z1 = Math.floor((b.low[2] - F.pad) / step) * step, z2 = Math.ceil((b.high[2] + F.pad) / step) * step;
		draw('box', model([(x1 + x2) / 2, F.slab.y, (z1 + z2) / 2], [x2 - x1, F.slab.thickness, z2 - z1]), P[F.slab.color]);
		const ln = [];
		for (let x = x1; x <= x2 + 1e-9; x += step) ln.push(x, F.lines.y, z1, x, F.lines.y, z2);
		for (let z = z1; z <= z2 + 1e-9; z += step) ln.push(x1, F.lines.y, z, x2, F.lines.y, z);
		lines(ln, P[F.lines.color], F.lines.opacity);
	};
	const platesPaint = () => {
		const T = C.plates;
		for (const p of scene.plates) {
			const tint = tintOf(p.tint), top = p.level - T.sink, y = p.level + T.outlineLift;
			draw('box', model([(p.x1 + p.x2) / 2, top - T.thickness / 2, (p.z1 + p.z2) / 2], [p.x2 - p.x1, T.thickness, p.z2 - p.z1]), blend(P[T.base], tint, T.tintMix));
			lines([p.x1, y, p.z1, p.x2, y, p.z1, p.x2, y, p.z1, p.x2, y, p.z2, p.x2, y, p.z2, p.x1, y, p.z2, p.x1, y, p.z2, p.x1, y, p.z1], tint, T.outlineOpacity);
		}
	};
	/* An arc the Reveal flow's code carries out (st.focus) is drawn in the focus color, at least the policy's focus width and opacity. */
	const arcsPaint = () => {
		const col = P[E.color], F = E.focus;
		for (const a of scene.arcs) {
			const k0 = E.states[st.activeEdges.has(a.id) || a.from.id === st.selectedId || a.to.id === st.selectedId ? 'active' : st.reached.has(a.id) ? 'reached' : 'dim'];
			const marked = st.focus.has(a.id), c = marked ? P[F.color] : col;
			const s = marked ? { width: Math.max(k0.width, F.width), opacity: Math.max(k0.opacity, F.opacity), arrow: Math.max(k0.arrow, F.arrow) } : k0;
			let prev = edgePoint(a, 0);
			for (let i = 1; i <= E.segments; i++) { const p = edgePoint(a, i / E.segments); tube(prev, p, s.width, c, s.opacity); prev = p; }
			const tip = edgePoint(a, E.arrow.at), before = edgePoint(a, E.arrow.before), dir = norm(sub(tip, before)), side = norm(cross(dir, [0, 1, 0])), base = sub(tip, scale(dir, E.arrow.length));
			for (const k of [1, -1]) tube(add(base, scale(side, E.arrow.half * k)), tip, s.width, c, s.arrow);
		}
	};
	const objectsPaint = () => {
		for (const o of scene.objs) {
			const dim = st.dim.has(o.id);
			paintParts(parts('base', [C.base.disc, C.base.pedestal], o.tint), o.pos, dim);
			if (o.id === st.selectedId) paintParts(parts('selected', C.selected, o.tint), o.pos, false);
			else if (st.currentIds.has(o.id)) paintParts(parts('current', C.current, o.tint), o.pos, false);
			paintParts(parts(o.kind, C.types[o.kind].parts, o.tint), o.pos, dim);
		}
	};
	/* One dot for each arc of the step, every dot at the same fraction of its own arc: a fork shows them splitting, a join meeting. */
	const dotPaint = () => {
		const dt = st.dot;
		if (!dt) return;
		for (const a of scene.arcs.filter((x) => dt.edges.includes(x.id))) {
			const D = C.dot, p = edgePoint(a, clamp(dt.t, 0, 1)), s = D.radius, c = s * D.coreScale;
			draw('sphere', model(p, [s, s, s]), P[D.color], .7);
			draw('sphere', model(p, [c, c, c]), P[D.core], 1);
		}
	};
	const render = () => {
		if (lost || !scene.bounds || !host.isConnected || !host.offsetWidth || !host.offsetHeight) return;
		const v = view(cam.tilt, cam.az, cam.dist, target);
		eye = v.eye;
		const t = ident(); t[12] = 2 * cam.px / width; t[13] = -2 * cam.py / height;
		vp = mul(t, v.vp);
		if (soft) { faces = []; back = []; behind = true; } else { gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(prog); gl.uniform3fv(loc.uEye, eye); }
		floor(); platesPaint(); behind = false;
		arcsPaint(); objectsPaint(); dotPaint();
		if (soft) paintSoftware();
		placeLabels();
	};

	/* labels over the scene: placed through custom properties the stylesheet reads (--sp-x, --sp-y, --sp-z) and declared leader geometry */
	const put = (e, p, z) => { e.style.setProperty('--sp-x', p.x.toFixed(1)); e.style.setProperty('--sp-y', p.y.toFixed(1)); if (z != null) e.style.setProperty('--sp-z', String(z)); };
	const placeLabels = () => {
		const W = width, H = height;
		f.leaders.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
		for (const p of scene.plates) {
			const e = f.plateEl.get(p.id), q = e && project([p.x1, p.level, p.z2]);
			if (!e) continue;
			show(e, !!q && q.x > -40 && q.x < W - 40 && q.y > 0 && q.y < H - 8);
			if (q) put(e, q);
		}
		const taken = [];
		const tag = (e, q, on, above) => {
			const shown = on && !!q && q.x > 0 && q.x < W && q.y > 0 && q.y < H;
			show(e, shown);
			if (!shown) return;
			const w = e.offsetWidth, h = e.offsetHeight, x = clamp(q.x, w / 2 + 4, Math.max(w / 2 + 4, W - w / 2 - 4)), top = above ? q.y : q.y - h / 2;
			put(e, { x, y: q.y });
			taken.push({ l: x - w / 2 - 3, r: x + w / 2 + 3, t: top - 3, b: top + h + 3 });
		};
		for (const n of scene.notes) if (n.el) tag(n.el, project(add(n.obj.pos, [0, 0, .62])), !st.dim.has(n.obj.id), true);
		for (const a of scene.arcs) { const e = f.edgeEl.get(a.id); if (e) tag(e, project(edgePoint(a, .5)), st.tags.has(a.id), false); }
		for (const o of [...scene.objs].sort((a, b) => (a.id === st.selectedId ? -1 : 0) - (b.id === st.selectedId ? -1 : 0))) {
			const b = f.pill.get(o.id), line = f.line.get(o.id), tip = f.tip.get(o.id), q = project(add(o.pos, [0, C.types[o.kind].labelHeight, 0])), foot = project(add(o.pos, [0, E.anchor, 0]));
			if (!b) continue;
			if (!q || !foot || q.x < 0 || q.x > W || q.y < 0 || q.y > H) { show(b, false); show(line, false); show(tip, false); continue; }
			show(b, true);
			const w = b.offsetWidth || 120, h = b.offsetHeight || 26, want = q.y - 7, side = Math.min(90, w * .65 + 12);
			let best = null;
			for (const [dx, dy] of [[0, 0], [0, -h - 7], [-side, 0], [side, 0], [-side, -h - 7], [side, -h - 7], [-side, h + 8], [side, h + 8], [0, h + 13]]) {
				const x = clamp(q.x + dx, w / 2 + 8, Math.max(w / 2 + 8, W - w / 2 - 8)), y = clamp(want + dy, h + 10, H - 18), box = { l: x - w / 2 - 3, r: x + w / 2 + 3, t: y - h - 3, b: y + 3 };
				let overlap = 0;
				for (const t of taken) overlap += Math.max(0, Math.min(box.r, t.r) - Math.max(box.l, t.l)) * Math.max(0, Math.min(box.b, t.b) - Math.max(box.t, t.t));
				const score = overlap * 4 + Math.hypot(x - q.x, y - want) + (dy > 0 ? 18 : 0);
				if (!best || score < best.score) best = { x, y, box, score };
			}
			taken.push(best.box);
			put(b, best, o.id === st.selectedId ? 100 : Math.max(3, Math.round(90 - q.depth)));
			const ex = clamp(foot.x, best.x - w / 2 + 5, best.x + w / 2 - 5), ey = clamp(foot.y, best.y - h + 3, best.y - 2), far = Math.hypot(ex - foot.x, ey - foot.y) > 11;
			show(line, far); show(tip, far);
			if (far && line && tip) { line.setAttribute('x1', foot.x.toFixed(1)); line.setAttribute('y1', foot.y.toFixed(1)); line.setAttribute('x2', ex.toFixed(1)); line.setAttribute('y2', ey.toFixed(1)); tip.setAttribute('cx', foot.x.toFixed(1)); tip.setAttribute('cy', foot.y.toFixed(1)); }
		}
	};
	/* The object under a point (pixels in the viewport), or null. */
	r.pick = (x, y) => {
		let chosen = null, best = Infinity;
		for (const o of scene.objs) {
			const p = project(add(o.pos, [0, .8, 0]));
			if (!p) continue;
			const dist = Math.hypot(x - p.x, y - p.y), radius = clamp(height / p.depth * 1.3, 22, 95);
			if (dist < radius && dist + p.depth * .3 < best) { chosen = o.id; best = dist + p.depth * .3; }
		}
		return chosen;
	};
	/* Where an object stands on the screen, in viewport pixels. */
	r.screen = (id) => { const o = scene.byId && scene.byId.get(id), p = o && vp && project(add(o.pos, [0, .8, 0])); return p ? { x: p.x, y: p.y } : null; };
	r.size = () => [width, height];
	r.zoom = () => fitDist / cam.dist;
	canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; f.lose(); });
	if (window.ResizeObserver) new window.ResizeObserver(() => { if (r.live) r.resize(); }).observe(host);
	r.resize();
	return r;
};

/* ---------------------------------------------------------------- the figure's clock (its SMIL, read-only here) */
const flowN = (f) => { const x = f.el.querySelector('.dg-pick-input:checked'); return x ? Number(x.value) : f.data.flows[0].n; };
const flow = (f) => f.data.flows.find((x) => x.n === flowN(f));
const stopped = (f) => { const b = f.el.querySelector('.dg-stop-input'); return !!(b && b.checked); };
const frozen = (f) => stopped(f) || reduced.matches || !!(f.det && !f.det.open);
const isRun = (f) => f.s.clock === 'playing' && !frozen(f);
const timing = (f, n) => {
	if (f.tm[n]) return f.tm[n];
	const c = (f.tm[n] = { dur: 0, edges: {} }), pre = '#' + f.data.prefix + '-route-';
	const all = [...f.svg.querySelectorAll('g.dg-motion')], mine = all.filter((g) => g.hasAttribute('data-flow') && Number(d(g, 'flow')) === n);
	for (const g of mine.length ? mine : all.filter((x) => !x.hasAttribute('data-flow'))) {
		for (const am of g.querySelectorAll('animateMotion')) {
			const mp = am.querySelector('mpath'), h = mp && mp.getAttribute('href');
			if (!h || h.indexOf(pre) !== 0) continue;
			const id = h.slice(pre.length), kt = am.getAttribute('keyTimes').split(';').map(Number), e = c.edges[id];
			c.dur = parseFloat(am.getAttribute('dur'));
			if (!e) c.edges[id] = { s: kt[1], e: kt[2] }; else { e.s = Math.min(e.s, kt[1]); e.e = Math.min(e.e, kt[2]); }
		}
	}
	// A step's window runs from the earliest start to the latest end of its edges' windows (equal by construction).
	c.steps = f.data.flows.find((x) => x.n === n).steps.map((ids) => ({ s: Math.min(...ids.map((id) => c.edges[id].s)), e: Math.max(...ids.map((id) => c.edges[id].e)) }));
	return c;
};
const arrival = (f, k) => { const c = timing(f, flowN(f)); return c.steps[k - 1].e * c.dur; };
const clockStep = (f) => {
	const c = timing(f, flowN(f)), t = c.dur ? f.svg.getCurrentTime() % c.dur : 0;
	let k = 1;
	c.steps.forEach((w, i) => { if (w.s * c.dur <= t) k = i + 1; });
	return k;
};
const curStep = (f) => (f.s.clock === 'step' ? f.s.step : clockStep(f));
/* The dots: the edges of the step they are on and how far along them (0..1), the same for every edge of the step. At a step they stand at the end of their edges. */
const dotAt = (f) => {
	const c = timing(f, flowN(f)), steps = flow(f).steps;
	if (!c.dur) return null;
	let i = 0, t;
	if (f.s.clock === 'step') { i = f.s.step - 1; t = arrival(f, f.s.step); } else {
		t = f.svg.getCurrentTime() % c.dur;
		c.steps.forEach((w, j) => { if (w.s * c.dur <= t) i = j; });
	}
	const w = c.steps[i];
	return { edges: steps[i], t: clamp((t - w.s * c.dur) / Math.max(0.001, (w.e - w.s) * c.dur), 0, 1) };
};
/* What the figure's controls say now, told to the renderer: the selection, the arriving objects, the step's arcs, the dots, what is off the flow. */
const sync = (f) => {
	const edges = flow(f).edges, steps = flow(f).steps, k = curStep(f), n = flowN(f);
	f.r.setState({ selectedId: f.s.selected, currentIds: steps[k - 1].map((id) => f.edge[id].to), activeEdges: steps[k - 1], reached: steps.slice(0, k - 1).flat(), tags: edges, focus: f.focus, dim: f.data.flows.length > 1 ? f.data.nodes.filter((nd) => !nd.on.includes(n)).map((nd) => nd.id) : [], dot: dotAt(f) });
};
const tick = () => {
	raf = 0;
	let again = false;
	for (const f of figs) {
		if (!f.r || !f.r.live || !isRun(f)) continue;
		const k = clockStep(f);
		sync(f); again = true;
		if (k !== f.lastStep) { f.lastStep = k; updateUi(f); }
	}
	if (again) raf = window.requestAnimationFrame(tick);
};
const wake = () => { if (!raf) raf = window.requestAnimationFrame(tick); };
/* The clock is workbench.js's while Flat; a held step keeps the drawing paused until Play. */
const restoreClock = (f) => {
	f.s.clock = 'playing';
	if (frozen(f)) f.svg.pauseAnimations(); else f.svg.unpauseAnimations();
};
const reapply = (f) => {
	if (!f.r || f.s.mode !== 'spatial') return;
	if (f.s.clock !== 'playing') f.svg.pauseAnimations();
	sync(f); updateUi(f); wake();
};
const goStep = (f, k) => {
	f.s.clock = 'step'; f.s.step = clamp(k, 1, flow(f).steps.length);
	f.svg.pauseAnimations(); f.svg.setCurrentTime(Math.max(0, arrival(f, f.s.step) - 0.02));
	sync(f); updateUi(f); wake();
};
const play = (f) => {
	if (frozen(f)) return;
	f.s.clock = 'playing'; f.lastStep = 0;
	f.svg.unpauseAnimations();
	updateUi(f); wake();
};
const pickFlow = (f, n) => { for (const x of f.el.querySelectorAll('.dg-pick-input')) if (Number(x.value) === n && !x.checked) x.click(); };

/* ---------------------------------------------------------------- selection and the inspector (server-drawn; shown, hidden and filled) */
const select = (f, id) => {
	f.s.selected = id && f.nodes[id] ? id : null;
	for (const b of f.chips) pressed(b, d(b, 'spChip') === f.s.selected);
	sync(f); inspect(f);
};
const inspect = (f) => {
	const id = f.s.selected, n = id && f.nodes[id];
	show(f.empty, !n); show(f.card, !!n);
	if (!n) return;
	const T = C.types[n.object], note = f.data.notes.find((x) => x.node === id), words = { name: n.label, type: T.label, means: T.meaning, inside: f.data.groups.find((g) => g.id === n.group).label, note: note ? note.label : '' };
	for (const e of f.fields) e.textContent = words[d(e, 'spField')];
	let into = 0, out = 0;
	for (const e of f.ins) { const on = d(e, 'spIn') === id; show(e, on); if (on) into++; }
	for (const e of f.outs) { const on = d(e, 'spOut') === id; show(e, on); if (on) out++; }
	let flows = 0;
	for (const b of f.flowBtns) { const on = n.on.includes(Number(d(b, 'spFlow'))); show(b, on); if (on) flows++; if (on && Number(d(b, 'spFlow')) === flowN(f)) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
	const rows = { note: !!note, in: into > 0, out: out > 0, flows: flows > 0 };
	for (const e of f.rows) show(e, rows[d(e, 'spRow')]);
};
/* The nearest object in a direction on the screen. */
const nearest = (f, dir) => {
	const [W, H] = f.r.size(), cur = f.s.selected && f.r.screen(f.s.selected), o = cur || { x: W / 2, y: H / 2 };
	let best = null, bs = 1e12;
	for (const n of f.data.nodes) {
		const p = f.r.screen(n.id);
		if (!p || n.id === f.s.selected) continue;
		const dx = p.x - o.x, dy = p.y - o.y, along = dx * dir[0] + dy * dir[1];
		if (cur && along <= 2) continue;
		const score = cur ? along + 2 * Math.abs(dx * dir[1] - dy * dir[0]) : Math.hypot(dx, dy);
		if (score < bs) { bs = score; best = n.id; }
	}
	return best;
};

/* The step bar, the toolbar's pressed states and Play's. Every word is the server's: the count's template, the figure's own step lines. */
const updateUi = (f) => {
	const steps = flow(f).steps.length, k = curStep(f), run = isRun(f), ol = [...f.el.querySelectorAll('ol.dg-steps')].find((x) => Number(x.getAttribute('data-flow')) === flowN(f)), li = ol.children[k - 1];
	f.count.textContent = d(f.count, 'spCount').replace('{k}', k).replace('{n}', steps);
	f.stepText.textContent = li ? li.textContent.replace(/\s+/g, ' ').trim() : '';
	f.stepText.setAttribute('aria-live', run ? 'off' : 'polite');
	f.step.get('prev').disabled = k <= 1; f.step.get('next').disabled = k >= steps; f.step.get('play').disabled = frozen(f);
	pressed(f.step.get('play'), run);
	pressed(f.tool.get('top'), f.s.kind === 'top'); pressed(f.tool.get('tilted'), f.s.kind === 'tilted'); pressed(f.tool.get('expand'), f.s.expanded);
	const label = d(f.tool.get('expand'), f.s.expanded ? 'spOn' : 'spOff');
	f.tool.get('expand').setAttribute('aria-label', label); f.tool.get('expand').setAttribute('title', label);
};
const setSwitch = (f) => { for (const b of f.opts) pressed(b, d(b, 'spMode') === f.s.mode); };

/* ---------------------------------------------------------------- the camera */
/* A view is a camera the renderer fits to the whole scene. It stays fitted (also when the viewport changes) until a hand moves it. */
const viewKind = (f, kind) => {
	f.s.kind = kind; f.auto = () => f.r.preset(kind);
	f.r.animateTo(f.auto(), ms()).then(() => updateUi(f));
	updateUi(f);
};
const manual = (f) => { f.auto = null; f.frame.classList.add('sp-seen'); };
const refit = (f) => { f.auto = () => f.r.preset(f.s.kind); f.r.animateTo(f.auto(), ms() && 220); };
const zoomBy = (f, k) => { manual(f); f.r.zoomAt(k, 0, 0); };

/* Pointer and keyboard on the camera. Returns the key handler, which answers whether it used the key. */
const gestures = (f) => {
	const fr = f.frame, ptrs = new Map(), on = (ev, fn, opt) => fr.addEventListener(ev, fn, opt);
	let g = null;
	const rel = (x, y) => { const b = fr.getBoundingClientRect(); return [x - b.left - fr.clientLeft - fr.clientWidth / 2, y - b.top - fr.clientTop - fr.clientHeight / 2]; };
	const two = () => { const [a, b] = [...ptrs.values()]; return [...rel((a.x + b.x) / 2, (a.y + b.y) / 2), Math.hypot(a.x - b.x, a.y - b.y)]; };
	on('contextmenu', (e) => { if (f.s.mode === 'spatial') e.preventDefault(); });
	on('pointerdown', (e) => {
		if (f.s.mode !== 'spatial' || e.target.closest('.sp-tools, .sp-pill') || (e.pointerType === 'mouse' && e.button > 2)) return;
		f.r.stop(); f.drag = true; fr.classList.add('sp-seen');
		ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
		try { fr.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
		const c = f.r.cam;
		if (ptrs.size === 1) g = { kind: e.button > 0 || e.shiftKey ? 'pan' : 'turn', x: e.clientX, y: e.clientY, az: c.az, tilt: c.tilt, px: c.px, py: c.py, moved: false };
		else if (ptrs.size === 2) { const [mx, my, dist] = two(); g = { kind: 'pinch', dist, mx, my, d: c.dist, px: c.px, py: c.py, moved: true }; }
	});
	on('pointermove', (e) => {
		if (!ptrs.has(e.pointerId) || !g) return;
		ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (g.kind === 'pinch') {
			if (ptrs.size < 2) return;
			const [cx, cy, dist] = two(), k = dist / Math.max(1, g.dist);
			f.r.setCamera({ dist: g.d / k, px: cx - (g.mx - g.px) * k, py: cy - (g.my - g.py) * k });
		} else {
			const dx = e.clientX - g.x, dy = e.clientY - g.y;
			if (!g.moved && Math.hypot(dx, dy) < 4) return;
			if (!g.moved) { g.moved = true; fr.classList.add('sp-grabbing'); }
			if (g.kind === 'turn') f.r.setCamera({ az: g.az - dx * TURN, tilt: g.tilt - dy * TILT }); else f.r.setCamera({ px: g.px + dx, py: g.py + dy });
		}
		manual(f);
	});
	const up = (e) => {
		if (!ptrs.delete(e.pointerId)) return;
		if (ptrs.size) { g = null; return; }
		fr.classList.remove('sp-grabbing'); f.drag = false;
		if (g && !g.moved && g.kind !== 'pinch' && e.type === 'pointerup') { const [x, y] = rel(e.clientX, e.clientY); select(f, f.r.pick(x + fr.clientWidth / 2, y + fr.clientHeight / 2)); }
		g = null;
	};
	on('pointerup', up); on('pointercancel', up);
	on('wheel', (e) => {
		if (f.s.mode !== 'spatial') return;
		e.preventDefault(); f.r.stop(); manual(f);
		const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), [mx, my] = rel(e.clientX, e.clientY);
		f.r.zoomAt(Math.exp(-dy * (e.ctrlKey ? WHEEL_PINCH : WHEEL)), mx, my);
	}, { passive: false });
	return (e) => {
		const c = f.r.cam, k = e.key, lk = k.toLowerCase();
		if (e.shiftKey && /^Arrow/.test(k)) {
			manual(f);
			f.r.animateTo({ ...c, tilt: clamp(c.tilt + (k === 'ArrowUp' ? KEY_TILT : k === 'ArrowDown' ? -KEY_TILT : 0), 0, C.camera.limits.tiltMax), az: c.az + (k === 'ArrowRight' ? -KEY_TURN : k === 'ArrowLeft' ? KEY_TURN : 0) }, ms() && 160);
		} else if (k === '+' || k === '=') zoomBy(f, ZOOM_KEY);
		else if (k === '-' || k === '_') zoomBy(f, 1 / ZOOM_KEY);
		else if (k === '0') refit(f);
		else if (lk === 't' || lk === 'v') viewKind(f, lk === 't' ? 'top' : 'tilted');
		else return false;
		return true;
	};
};

/* Expand: the figure becomes a fixed layer over #wb-view's rectangle, set through custom properties (--sp-left, --sp-top, --sp-width,
 * --sp-height, --sp-vh); its parent keeps the page's height (--sp-hold) and #wb-view stops scrolling. */
const place = (f) => {
	const v = doc.querySelector('#wb-view'), r = v ? v.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }, st = f.el.style;
	// A fixed layer is placed from its containing block's corner (the page's, which contains layout): measure it, then offset.
	st.setProperty('--sp-left', '0px'); st.setProperty('--sp-top', '0px');
	const o = f.el.getBoundingClientRect();
	st.setProperty('--sp-left', r.left - o.left + 'px'); st.setProperty('--sp-top', r.top - o.top + 'px'); st.setProperty('--sp-width', r.width + 'px'); st.setProperty('--sp-height', r.height + 'px');
	f.el.classList.toggle('sp-wide', r.width >= CTL.wideAt); f.el.scrollTop = 0;
	st.setProperty('--sp-vh', Math.max(480, r.height - f.frame.offsetTop - f.stepbar.offsetHeight - 26) + 'px');
};
const unlayer = (f, focus) => {
	if (!f.s.expanded) return;
	const v = doc.querySelector('#wb-view'), host = f.el.parentElement;
	f.s.expanded = false;
	if (f.ro) f.ro.disconnect();
	f.ro = null;
	for (const k of ['--sp-left', '--sp-top', '--sp-width', '--sp-height', '--sp-vh']) f.el.style.removeProperty(k);
	f.el.classList.remove('sp-expanded', 'sp-wide');
	host.classList.remove('sp-holds'); host.style.removeProperty('--sp-hold');
	if (v) { v.classList.remove('sp-locked'); if (v.scrollTop !== f.scroll) v.scrollTop = f.scroll; }
	if (focus) f.tool.get('expand').focus({ preventScroll: true });
};
const expand = (f, on) => {
	if (!!on === f.s.expanded) return;
	if (!on) { unlayer(f, true); } else {
		const v = doc.querySelector('#wb-view'), host = f.el.parentElement;
		f.s.expanded = true; f.scroll = v ? v.scrollTop : 0;
		host.style.setProperty('--sp-hold', f.el.getBoundingClientRect().height + 'px'); host.classList.add('sp-holds');
		if (v) v.classList.add('sp-locked');
		f.el.classList.add('sp-expanded'); place(f);
		if (v && window.ResizeObserver) { f.ro = new window.ResizeObserver(() => place(f)); f.ro.observe(v); }
		f.frame.focus({ preventScroll: true });
	}
	f.r.resize(); if (f.auto) f.r.setCamera(f.auto());
	updateUi(f);
};

/* ---------------------------------------------------------------- a figure's modes */
const fail = (f) => {
	f.el.classList.remove('sp-on'); f.el.classList.add('sp-failed');
	f.s.mode = 'flat'; f.chose = true; setSwitch(f);
};
/* Spatial in: the objects stand, seen from above, and the camera eases to the tilted view. */
const enter = (f, o) => {
	const opt = o || {};
	if (f.s.mode === 'spatial') return;
	if (!f.data) load(f);
	f.el.classList.add('sp-on');
	if (!f.r) {
		try { f.r = make(f, () => { if (f.auto && !f.drag) f.r.setCamera(f.auto()); }); f.r.setScene(f.data); } catch (e) { f.r = null; fail(f); return; }
		listen(f);
	}
	const kind = opt.kind || 'tilted';
	Object.assign(f.s, { mode: 'spatial', clock: 'playing', kind }); f.lastStep = 0;
	f.r.live = f.visible || !!opt.now; f.r.resize();
	f.auto = () => f.r.preset(kind);
	setSwitch(f); select(f, f.s.selected); updateUi(f); wake();
	if (opt.instant || reduced.matches || kind === 'top') { f.r.setCamera(f.auto()); return; }
	f.r.setCamera(f.r.preset('top'));
	f.r.animateTo(f.auto(), ms());
};
const leave = (f) => {
	if (f.s.mode !== 'spatial') return;
	unlayer(f, false);
	f.s.mode = 'flat'; f.r.live = false; f.r.stop(); f.drag = false;
	f.el.classList.remove('sp-on');
	setSwitch(f); restoreClock(f);
};

/* The figure's view data, read when it first turns Spatial, and the server-drawn elements it drives. */
/* The view data names a node's group, a note's node, an edge's ends and a flow's edges by their place in its own lists, and a flow
 * carries steps only when it forks or joins (src/policy/learning-spatial.js packView): here each is its id again, and every flow has
 * its edges and its steps, one edge a step where it declares none. */
const unpack = (v) => {
	const nodeAt = (i) => v.nodes[i].id, edgeAt = (i) => v.edges[i].id;
	return { ...v,
		nodes: v.nodes.map((n) => ({ ...n, group: v.groups[n.group].id })),
		notes: v.notes.map((n) => ({ ...n, node: nodeAt(n.node) })),
		edges: v.edges.map((e) => ({ ...e, from: nodeAt(e.from), to: nodeAt(e.to) })),
		flows: v.flows.map((fl) => { const steps = fl.steps ? fl.steps.map((s) => s.map(edgeAt)) : fl.edges.map((i) => [edgeAt(i)]); return { n: fl.n, edges: steps.flat(), steps }; }) };
};
const load = (f) => {
	f.data = unpack(JSON.parse(f.stage.dataset.spView));
	const q = f.el, s = f.stage, dt = f.data;
	f.pill = by(s.querySelectorAll('button.sp-pill[data-sp-pill]'), 'spPill'); f.line = by(s.querySelectorAll('line[data-sp-leader]'), 'spLeader'); f.tip = by(s.querySelectorAll('circle[data-sp-tip]'), 'spTip');
	f.plateEl = by(s.querySelectorAll('span.sp-plate-label[data-sp-plate]'), 'spPlate'); f.noteEl = by(s.querySelectorAll('span.sp-note[data-sp-note]'), 'spNote'); f.edgeEl = by(s.querySelectorAll('span.sp-edge-tag[data-sp-edge]'), 'spEdge');
	f.leaders = s.querySelector('svg.sp-leaders');
	f.tool = by(q.querySelectorAll('button.sp-tool[data-sp-tool]'), 'spTool'); f.step = by(q.querySelectorAll('button.sp-step-btn[data-sp-step]'), 'spStep');
	f.count = q.querySelector('span.sp-step-count[data-sp-count]'); f.stepText = q.querySelector('p.sp-step-text'); f.stepbar = q.querySelector('div.sp-stepbar');
	f.empty = q.querySelector('p.sp-empty'); f.card = q.querySelector('div.sp-card');
	f.fields = [...q.querySelectorAll('[data-sp-field]')]; f.rows = [...q.querySelectorAll('[data-sp-row]')]; f.ins = [...q.querySelectorAll('[data-sp-in]')]; f.outs = [...q.querySelectorAll('[data-sp-out]')];
	f.flowBtns = [...q.querySelectorAll('button.sp-flow[data-sp-flow]')]; f.chips = [...q.querySelectorAll('button.sp-chip[data-sp-chip]')];
	f.edge = Object.fromEntries(dt.edges.map((e) => [e.id, e]));
	f.nodes = Object.fromEntries(dt.nodes.map((n) => [n.id, n]));
	// A node is on a flow when that flow's edges touch it.
	for (const n of dt.nodes) n.on = dt.flows.filter((fl) => fl.edges.some((id) => f.edge[id] && (f.edge[id].from === n.id || f.edge[id].to === n.id))).map((fl) => fl.n);
};
/* The handlers of a figure that has turned Spatial: its camera, keys and controls. Each does nothing while the figure is Flat. */
const listen = (f) => {
	const camera = gestures(f), dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, spatial = () => f.s.mode === 'spatial';
	f.el.addEventListener('click', (e) => {
		if (!spatial()) return;
		const t = e.target;
		let x;
		if ((x = t.closest('button.sp-tool[data-sp-tool]'))) {
			const tool = d(x, 'spTool');
			if (tool === 'top' || tool === 'tilted') viewKind(f, tool); else if (tool === 'zoom-in') zoomBy(f, ZOOM_TOOL); else if (tool === 'zoom-out') zoomBy(f, 1 / ZOOM_TOOL); else if (tool === 'fit') refit(f); else expand(f, !f.s.expanded);
		} else if ((x = t.closest('button.sp-step-btn[data-sp-step]'))) {
			const k = d(x, 'spStep');
			if (k === 'play') { if (isRun(f)) goStep(f, curStep(f)); else play(f); } else goStep(f, curStep(f) + (k === 'next' ? 1 : -1));
		} else if ((x = t.closest('button.sp-pill[data-sp-pill]'))) select(f, d(x, 'spPill'));
		else if ((x = t.closest('button.sp-chip[data-sp-chip]'))) select(f, d(x, 'spChip'));
		else if ((x = t.closest('button.sp-link[data-sp-select]'))) select(f, d(x, 'spSelect'));
		else if ((x = t.closest('button.sp-flow[data-sp-flow]'))) pickFlow(f, Number(d(x, 'spFlow')));
	});
	f.frame.addEventListener('keydown', (e) => {
		if (!spatial() || e.ctrlKey || e.metaKey || e.altKey) return;
		const k = e.key;
		let used = true;
		f.frame.classList.add('sp-seen');
		if (camera(e)) used = true;
		else if (dirs[k]) { const id = nearest(f, dirs[k]); if (id) { select(f, id); f.pill.get(id).focus({ preventScroll: true }); } }
		else if (k === '[' || k === ']') goStep(f, curStep(f) + (k === ']' ? 1 : -1));
		else if (k.toLowerCase() === 'p') { if (!f.step.get('play').disabled) f.step.get('play').click(); }
		else used = false;
		if (used) e.preventDefault();
	});
	f.el.addEventListener('keydown', (e) => {
		if (e.key !== 'Escape' || !spatial() || (!f.s.selected && !f.s.expanded)) return;
		e.preventDefault(); e.stopPropagation();
		select(f, null); expand(f, false);
	});
	f.el.addEventListener('change', (e) => {
		if (!spatial()) return;
		if (e.target.matches('.dg-pick-input')) { if (f.s.clock === 'step') goStep(f, 1); else { f.lastStep = 0; reapply(f); } inspect(f); } else if (e.target.matches('.dg-stop-input')) reapply(f);
	});
	if (f.det) f.det.addEventListener('toggle', () => reapply(f));
};
/* Called when the renderer loses its WebGL context: back to the figure's own drawing. */
const loseContext = (f) => { leave(f); fail(f); };

const init = (el) => {
	const stage = el.querySelector('.sp-stage'), sw = el.querySelector('.sp-switch'), canvas = stage && stage.querySelector('canvas.sp-canvas'), svg = stage && stage.querySelector('svg.dg');
	if (!stage || !sw || !canvas || !svg) return;
	// A figure a Reveal flow draws marks the edges its code carries out (data-dg-focus on the Reveal flow).
	const marked = el.closest('[data-dg-focus]');
	const f = { el, stage, sw, canvas, svg, frame: el.querySelector('.dg-frame'), det: el.closest('[data-flow-reveal]'), section: d(el, 'section'), focus: marked ? marked.getAttribute('data-dg-focus').split(' ') : [], opts: [...sw.querySelectorAll('button.sp-opt[data-sp-mode]')], tm: {}, visible: false, r: null, data: null, s: { mode: 'flat', clock: 'playing', step: 1, kind: 'tilted', expanded: false, selected: null } };
	f.lose = () => loseContext(f);
	sw.addEventListener('click', (e) => {
		const b = e.target.closest('button.sp-opt[data-sp-mode]');
		if (!b) return;
		f.chose = true;
		if (d(b, 'spMode') === 'spatial') { remember('spatial'); enter(f, { now: true }); } else { remember('flat'); leave(f); }
	});
	figs.push(f);
	show(sw, true);
};

/* The figures: those drawn with the page, and each one a Reveal flow draws when it first opens (public/js/workbench.js announces it
 * with a dg-figure event). A canvas can be drawn when the first figure's canvas gives a context; each figure then draws on its own. */
let able = null, io = null;
const begin = () => {
	if (window.IntersectionObserver) {
		io = new window.IntersectionObserver((entries) => {
			for (const e of entries) {
				const f = figs.find((x) => x.el === e.target);
				f.visible = e.isIntersecting;
				if (f.r && f.s.mode === 'spatial') { f.r.live = f.visible; if (f.visible) { f.r.resize(); f.r.request(); } }
				if (f.visible && !f.chose && remembered() === 'spatial') { f.chose = true; enter(f, {}); }
			}
			wake();
		}, { rootMargin: `${CTL.nearScreen}px` });
	}
	if (reduced.addEventListener) reduced.addEventListener('change', () => figs.forEach(reapply));
};
const adopt = (fg) => {
	if (able === null) {
		const first = fg.querySelector('canvas.sp-canvas');
		if (!first) return;
		able = !!acquire(first);
		if (able) begin();
	}
	if (!able) return;
	const before = figs.length;
	init(fg);
	if (figs.length === before) return;
	const f = figs[figs.length - 1];
	if (io) io.observe(f.el); else f.visible = true;
};
const start = () => {
	doc.addEventListener('dg-figure', (e) => adopt(e.target));
	doc.querySelectorAll('figure.dg-figure').forEach(adopt);
	deepLink();
};
const deepLink = () => {
	const q = new URLSearchParams(window.location.search), f = figs.find((x) => x.section === q.get('sp-figure'));
	if (!f) return;
	f.chose = true;
	for (let x = f.el.closest('details'); x; x = x.parentElement && x.parentElement.closest('details')) x.open = true;
	if (q.get('sp-flow')) pickFlow(f, Number(q.get('sp-flow')));
	if (q.get('sp-mode') === 'spatial') {
		if (!f.data) load(f);
		if (f.nodes[q.get('sp-select')]) f.s.selected = q.get('sp-select');
		enter(f, { instant: true, now: true, kind: q.get('sp-view') === 'top' ? 'top' : 'tilted' });
		if (f.s.mode !== 'spatial') return;
		f.el.scrollIntoView({ block: 'start' });
		if (q.get('sp-expand') === '1') expand(f, true);
		if (q.get('sp-step')) goStep(f, Number(q.get('sp-step'))); else if (q.get('sp-still') === '1') goStep(f, curStep(f));
	} else f.el.scrollIntoView({ block: 'start' });
};
if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})();
