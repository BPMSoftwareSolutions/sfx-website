/* Learning Studio spatial renderer (design draft 0.5, never ships). Draws one figure's view data (v4) as the physical objects of the
 * catalog: an object for each node (the entity type its view data names, declared in data/objects/<family>.json), a tinted plate for
 * each group, an arc for each edge, a dot on the picked flow's current arc. Adapted from the delivered package's WebGL engine
 * (handoff/spatial-renderer.js): its mesh builders, lighting, depth, camera math and Canvas software fallback. Everything it draws
 * comes from the catalog; it holds no geometry (beyond the seven unit shapes: box, cylinder, hex, ring, sphere, cone, wedge), no color
 * and no size. A part's repeat is expanded here; a cone's taper and a wedge's apex are read from the part. Labels are HTML over the
 * canvas, styled by spatial.css.
 *
 *   <script src="spatial-objects.js"></script> (window.SFXSpatialObjects), then this file, then spatial.js (the controller).
 *   const r = new SFXSpatialRenderer(hostElement, { catalog?, onSelect(id), onFallback(err), onResize() });
 *   r.setScene(view)                     // view data v4: content, groups, nodes (object, box), notes, edges
 *   r.setState({ selectedId, currentId, activeEdge, reached: [edgeIds], dim: [nodeIds], tags: [edgeIds], dot: { edge, t } | null })
 *   const cam = r.fit(tilt, azimuth)     // the camera that frames the whole scene: { tilt, az, dist, px, py }
 *   r.setCamera(cam) | r.animateTo(cam, ms) (resolves when done) | r.zoomAt(k, x, y) | r.pan(dx, dy)
 *   r.pick(x, y) | r.screen(id) | r.drawList() | r.snapshot() | r.resize() | r.dispose()
 * Plain ES2020; no dependency. */
(() => {
'use strict';
const PI = Math.PI, RAD = PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const scale = (a, s) => a.map((v) => v * s);
const dot = (a, b) => a.reduce((v, x, i) => v + x * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => scale(a, 1 / (len3(a) || 1));
const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c) => `rgb(${c.map((v) => Math.round(clamp(v, 0, 1) * 255)).join(',')})`;
const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const transform = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
/* A part's matrix: translate, then turn about x, y, z in that order, then size. */
const model = (position, sz, rot) => {
	let m = I();
	m[12] = position[0]; m[13] = position[1]; m[14] = position[2];
	for (let axis = 0; axis < 3; axis++) {
		const a = rot && rot[axis] || 0;
		if (!a) continue;
		const q = I(), c = Math.cos(a), s = Math.sin(a);
		if (axis === 0) { q[5] = c; q[6] = s; q[9] = -s; q[10] = c; }
		if (axis === 1) { q[0] = c; q[2] = -s; q[8] = s; q[10] = c; }
		if (axis === 2) { q[0] = c; q[1] = s; q[4] = -s; q[5] = c; }
		m = mul(m, q);
	}
	const q = I(); q[0] = sz[0]; q[5] = sz[1]; q[10] = sz[2];
	return mul(m, q);
};
const perspective = (fov, aspect, near, far) => { const f = 1 / Math.tan(fov / 2), d = 1 / (near - far); return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * d, -1, 0, 0, 2 * far * near * d, 0]; };
const lookAt = (eye, target) => { const z = norm(sub(eye, target)), x = norm(cross([0, 1, 0], z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]; };
/* The Workbench's own easing, read from its --ease token (a cubic-bezier); none declared means linear. */
const easing = () => {
	const raw = window.getComputedStyle(document.documentElement).getPropertyValue('--ease'), m = /cubic-bezier\(([^)]*)\)/.exec(raw);
	const [x1, y1, x2, y2] = m ? m[1].split(',').map(Number) : [];
	if (!m || [x1, y1, x2, y2].some((v) => !Number.isFinite(v))) return (t) => t;
	const bez = (a, b, s) => 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s;
	return (t) => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (bez(x1, x2, mid) < t) lo = mid; else hi = mid; } return bez(y1, y2, (lo + hi) / 2); };
};

/* The seven unit shapes. A cone takes its taper (top radius over base radius), a wedge its apex (0 the left corner, 1 the right). */
const geometry = (kind, param = 0) => {
	const p = [], n = [];
	const tri = (a, b, c, normal) => { p.push(...a, ...b, ...c); const v = normal || norm(cross(sub(b, a), sub(c, a))); n.push(...v, ...v, ...v); };
	if (kind === 'box') {
		const faces = [[[1, 0, 0], [.5, -.5, -.5], [.5, .5, -.5], [.5, .5, .5], [.5, -.5, .5]], [[-1, 0, 0], [-.5, -.5, .5], [-.5, .5, .5], [-.5, .5, -.5], [-.5, -.5, -.5]], [[0, 1, 0], [-.5, .5, -.5], [-.5, .5, .5], [.5, .5, .5], [.5, .5, -.5]], [[0, -1, 0], [-.5, -.5, .5], [-.5, -.5, -.5], [.5, -.5, -.5], [.5, -.5, .5]], [[0, 0, 1], [.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5], [-.5, -.5, .5]], [[0, 0, -1], [-.5, -.5, -.5], [-.5, .5, -.5], [.5, .5, -.5], [.5, -.5, -.5]]];
		for (const [v, a, b, c, d] of faces) { tri(a, b, c, v); tri(a, c, d, v); }
	} else if (kind === 'sphere') {
		const f = (u, v) => [Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v)];
		for (let y = 0; y < 12; y++) for (let x = 0; x < 20; x++) { const a = f(x / 20 * 2 * PI, y / 12 * PI), b = f((x + 1) / 20 * 2 * PI, y / 12 * PI), c = f((x + 1) / 20 * 2 * PI, (y + 1) / 12 * PI), d = f(x / 20 * 2 * PI, (y + 1) / 12 * PI); p.push(...a, ...b, ...c, ...a, ...c, ...d); n.push(...a, ...b, ...c, ...a, ...c, ...d); }
	} else if (kind === 'ring') {
		const f = (u, v) => [(1 + Math.cos(v) * .07) * Math.cos(u), Math.sin(v) * .07, (1 + Math.cos(v) * .07) * Math.sin(u)];
		for (let x = 0; x < 48; x++) for (let y = 0; y < 6; y++) { const a = f(x / 48 * PI * 2, y / 6 * PI * 2), b = f((x + 1) / 48 * PI * 2, y / 6 * PI * 2), c = f((x + 1) / 48 * PI * 2, (y + 1) / 6 * PI * 2), d = f(x / 48 * PI * 2, (y + 1) / 6 * PI * 2); tri(a, b, c); tri(a, c, d); }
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

class SFXSpatialRenderer {
	constructor(host, options = {}) {
		this.host = host; this.options = options; this.C = options.catalog || window.SFXSpatialObjects;
		this.scene = { plates: [], objs: [], arcs: [], notes: [], bounds: null };
		this.state = { selectedId: null, currentId: null, activeEdge: null, reached: new Set(), dim: new Set(), tags: new Set(), dot: null };
		this.cam = { tilt: 0, az: 0, dist: 20, px: 0, py: 0 }; this.fitDist = 20; this.target = [0, 0, 0];
		this.meshes = new Map(); this.cache = new Map(); this.labels = new Map(); this._listeners = [];
		this.ease = easing(); this.width = 1; this.height = 1; this.dpr = 1;
		this.canvas = document.createElement('canvas'); this.canvas.className = 'sp-canvas';
		this.canvas.setAttribute('role', 'img'); this.canvas.setAttribute('aria-label', 'The diagram as physical objects. Drag to turn, scroll to zoom. The buttons over it name each object.');
		this.overlay = document.createElement('div'); this.overlay.className = 'sp-labels';
		host.prepend(this.canvas); host.append(this.overlay);
		try {
			this.gl = this.canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
			if (!this.gl) throw new Error('WebGL is unavailable in this browser.');
			this._initGL(); this.renderer = 'webgl';
		} catch (webglError) {
			try { this._initSoftware(); this.renderer = 'canvas2d'; if (options.onFallback) options.onFallback(webglError); }
			catch (e) { this.renderer = 'none'; this.dispose(); throw e; }
		}
		this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
		if (window.ResizeObserver) { this.observer = new window.ResizeObserver(() => this.resize()); this.observer.observe(host); }
		this.resize();
	}

	/* ---------------------------------------------------------------- graphics */
	_initGL() {
		const g = this.gl, C = this.C;
		const vs = 'attribute vec3 aPosition;attribute vec3 aNormal;uniform mat4 uMVP;uniform mat4 uModel;varying vec3 vNormal;varying vec3 vWorld;void main(){gl_Position=uMVP*vec4(aPosition,1.0);vWorld=(uModel*vec4(aPosition,1.0)).xyz;vNormal=mat3(uModel)*aNormal;}';
		const fs = 'precision mediump float;varying vec3 vNormal;varying vec3 vWorld;uniform vec3 uColor;uniform float uEmission;uniform float uAlpha;uniform vec3 uEye;uniform vec3 uLight;uniform vec3 uRim;uniform vec3 uShade;void main(){vec3 N=normalize(vNormal);float l=max(dot(N,uLight),0.0);float rim=pow(1.0-abs(dot(N,normalize(uEye-vWorld))),uShade.z);vec3 c=uColor*(uShade.x+uShade.y*l)+uColor*uEmission+uRim*rim;gl_FragColor=vec4(c,uAlpha);}';
		const compile = (kind, source) => { const s = g.createShader(kind); g.shaderSource(s, source); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; };
		const v = compile(g.VERTEX_SHADER, vs), f = compile(g.FRAGMENT_SHADER, fs);
		this.program = g.createProgram(); g.attachShader(this.program, v); g.attachShader(this.program, f); g.linkProgram(this.program); g.deleteShader(v); g.deleteShader(f);
		if (!g.getProgramParameter(this.program, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(this.program));
		g.useProgram(this.program);
		this.loc = {};
		for (const name of ['uMVP', 'uModel', 'uColor', 'uEmission', 'uAlpha', 'uEye', 'uLight', 'uRim', 'uShade']) this.loc[name] = g.getUniformLocation(this.program, name);
		this.loc.aPosition = g.getAttribLocation(this.program, 'aPosition'); this.loc.aNormal = g.getAttribLocation(this.program, 'aNormal');
		g.enableVertexAttribArray(this.loc.aPosition); g.enableVertexAttribArray(this.loc.aNormal);
		g.enable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA);
		const bg = C.palette.bg; g.clearColor(bg[0], bg[1], bg[2], 1);
		g.uniform3fv(this.loc.uLight, norm(C.lighting.direction)); g.uniform3fv(this.loc.uRim, C.palette[C.lighting.rim.color]); g.uniform3fv(this.loc.uShade, [C.lighting.ambient, C.lighting.diffuse, C.lighting.rim.power]);
		for (const kind of ['box', 'cylinder', 'sphere', 'hex', 'ring']) this.meshes.set(kind, this._upload(geometry(kind)));
		this.dynamic = { position: g.createBuffer(), normal: g.createBuffer() };
	}
	_initSoftware() {
		this.software = true; this.gl = null;
		let context = this.canvas.getContext('2d', { alpha: false });
		if (!context) { const fresh = this.canvas.cloneNode(false); this.canvas.replaceWith(fresh); this.canvas = fresh; context = fresh.getContext('2d', { alpha: false }); }
		if (!context) throw new Error('Neither WebGL nor Canvas is available.');
		this.ctx = context;
		for (const kind of ['box', 'cylinder', 'sphere', 'hex', 'ring']) this.meshes.set(kind, this._upload(geometry(kind)));
	}
	_upload(data) {
		if (this.software) return { positions: data.positions, normals: data.normals, count: data.positions.length / 3 };
		const g = this.gl, p = g.createBuffer(), n = g.createBuffer();
		g.bindBuffer(g.ARRAY_BUFFER, p); g.bufferData(g.ARRAY_BUFFER, new Float32Array(data.positions), g.STATIC_DRAW);
		g.bindBuffer(g.ARRAY_BUFFER, n); g.bufferData(g.ARRAY_BUFFER, new Float32Array(data.normals), g.STATIC_DRAW);
		return { position: p, normal: n, count: data.positions.length / 3 };
	}
	/* One shape with its matrix, color (r, g, b in 0..1), glow and opacity. */
	_draw(mesh, m, color, emission = 0, alpha = 1) {
		const b = this.meshes.get(mesh);
		if (this.software) { this._softwareMesh(b, m, color, emission, alpha); return; }
		const g = this.gl;
		g.uniformMatrix4fv(this.loc.uModel, false, m); g.uniformMatrix4fv(this.loc.uMVP, false, mul(this.vp, m));
		g.uniform3fv(this.loc.uColor, color); g.uniform1f(this.loc.uEmission, emission); g.uniform1f(this.loc.uAlpha, alpha);
		g.bindBuffer(g.ARRAY_BUFFER, b.position); g.vertexAttribPointer(this.loc.aPosition, 3, g.FLOAT, false, 0, 0);
		g.bindBuffer(g.ARRAY_BUFFER, b.normal); g.vertexAttribPointer(this.loc.aNormal, 3, g.FLOAT, false, 0, 0);
		g.drawArrays(g.TRIANGLES, 0, b.count);
	}
	_softwareMesh(mesh, m, color, emission, alpha) {
		const C = this.C, L = C.lighting, light = norm(L.direction), rimColor = C.palette[L.rim.color], p = mesh.positions, n = mesh.normals, out = this._back ? this._softwareBack : this._softwareFaces;
		for (let i = 0; i < p.length; i += 9) {
			const world = [transform(m, p.slice(i, i + 3)), transform(m, p.slice(i + 3, i + 6)), transform(m, p.slice(i + 6, i + 9))];
			const normal = norm([m[0] * n[i] + m[4] * n[i + 1] + m[8] * n[i + 2], m[1] * n[i] + m[5] * n[i + 1] + m[9] * n[i + 2], m[2] * n[i] + m[6] * n[i + 1] + m[10] * n[i + 2]]);
			const center = scale(add(add(world[0], world[1]), world[2]), 1 / 3);
			if (dot(normal, sub(this.eye, center)) < -.001) continue;
			const screen = world.map((v) => this._project(v));
			if (screen.some((v) => !v)) continue;
			if (screen.every((v) => v.x < 0) || screen.every((v) => v.x > this.width) || screen.every((v) => v.y < 0) || screen.every((v) => v.y > this.height)) continue;
			const shade = L.ambient + L.diffuse * Math.max(dot(normal, light), 0) + emission, rim = Math.pow(1 - Math.abs(dot(normal, norm(sub(this.eye, center)))), L.rim.power);
			const c = color.map((v, j) => Math.round(clamp(v * shade + rimColor[j] * rim, 0, 1) * 255));
			out.push({ points: screen, depth: screen.reduce((v, s) => v + s.depth, 0) / 3, color: `rgba(${c[0]},${c[1]},${c[2]},${alpha})` });
		}
	}
	/* Straight lines (the floor's grid, a plate's outline), two points a segment. */
	_lines(points, color, alpha) {
		if (this.software) {
			const out = this._back ? this._softwareBack : this._softwareFaces, c = color.map((v) => Math.round(clamp(v, 0, 1) * 255));
			for (let i = 0; i + 5 < points.length; i += 6) { const a = this._project(points.slice(i, i + 3)), b = this._project(points.slice(i + 3, i + 6)); if (a && b) out.push({ points: [a, b], depth: (a.depth + b.depth) / 2 - .01, color: `rgba(${c[0]},${c[1]},${c[2]},${alpha})`, line: true }); }
			return;
		}
		const g = this.gl, b = this.dynamic, nrm = new Float32Array(points.length);
		for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
		g.bindBuffer(g.ARRAY_BUFFER, b.position); g.bufferData(g.ARRAY_BUFFER, new Float32Array(points), g.DYNAMIC_DRAW); g.vertexAttribPointer(this.loc.aPosition, 3, g.FLOAT, false, 0, 0);
		g.bindBuffer(g.ARRAY_BUFFER, b.normal); g.bufferData(g.ARRAY_BUFFER, nrm, g.DYNAMIC_DRAW); g.vertexAttribPointer(this.loc.aNormal, 3, g.FLOAT, false, 0, 0);
		g.uniformMatrix4fv(this.loc.uModel, false, I()); g.uniformMatrix4fv(this.loc.uMVP, false, this.vp);
		g.uniform3fv(this.loc.uColor, color); g.uniform1f(this.loc.uEmission, .22); g.uniform1f(this.loc.uAlpha, alpha);
		g.drawArrays(g.LINES, 0, points.length / 3);
	}
	/* A line of a given width in pixels, as a thin box between two world points (a GL line is one pixel wide). */
	_tube(a, b, px, color, alpha) {
		const d = sub(b, a), length = len3(d);
		if (length < 1e-6) return;
		const mid = scale(add(a, b), .5), w = px * 2 * Math.tan(this.C.camera.fov / 2) * len3(sub(mid, this.eye)) / this.height;
		const x = scale(d, 1 / length), z = norm(cross(x, Math.abs(x[1]) > .95 ? [1, 0, 0] : [0, 1, 0])), y = cross(z, x);
		this._draw('box', [x[0] * length, x[1] * length, x[2] * length, 0, y[0] * w, y[1] * w, y[2] * w, 0, z[0] * w, z[1] * w, z[2] * w, 0, mid[0], mid[1], mid[2], 1], color, .35, alpha);
	}
	_paintSoftware() {
		const c = this.ctx, bg = this.C.palette.bg;
		c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.fillStyle = css(bg); c.fillRect(0, 0, this.width, this.height);
		this._softwareFaces.sort((a, b) => b.depth - a.depth);
		for (const face of [...this._softwareBack, ...this._softwareFaces]) {
			c.beginPath(); c.moveTo(face.points[0].x, face.points[0].y);
			for (let i = 1; i < face.points.length; i++) c.lineTo(face.points[i].x, face.points[i].y);
			if (face.line) { c.strokeStyle = face.color; c.lineWidth = 1; c.stroke(); } else { c.closePath(); c.fillStyle = face.color; c.fill(); c.strokeStyle = face.color; c.lineWidth = .45; c.stroke(); }
		}
	}

	/* ---------------------------------------------------------------- the catalog's colors and parts */
	_color(ref, tint) {
		const P = this.C.palette;
		if (typeof ref === 'string') return ref === 'tint' ? tint : P[ref];
		return blend(this._color(ref.mix[0], tint), this._color(ref.mix[1], tint), ref.mix[2]);
	}
	/* A part list with each repeat written out: the part, then count - 1 copies, each one step further on. A type's parts arrive packed
	 * as [mesh, at, size, color, options?], a mix as its [a, b, amount] (render.mjs packs them; data/objects declares them in full). */
	_expand(list) {
		const unpack = (p) => (Array.isArray(p) ? { mesh: p[0], at: p[1], size: p[2], color: Array.isArray(p[3]) ? { mix: p[3] } : p[3], ...p[4] } : p);
		return list.map(unpack).flatMap((p) => Array.from({ length: p.repeat ? p.repeat.count : 1 }, (_, i) => (i ? { ...p, at: p.at.map((v, j) => v + p.repeat.step[j] * i) } : p)));
	}
	/* The shape a part is drawn with: a cone and a wedge are made once for each taper and apex a part declares. */
	_shape(p) {
		const key = p.mesh === 'cone' ? `cone:${p.taper || 0}` : p.mesh === 'wedge' ? `wedge:${p.apex == null ? .5 : p.apex}` : p.mesh;
		if (!this.meshes.has(key)) this.meshes.set(key, this._upload(geometry(p.mesh, key.includes(':') ? Number(key.split(':')[1]) : 0)));
		return key;
	}
	/* A list of parts compiled for one tint, with its dimmed colors: matrices at the object's foot, ready to be moved. */
	_parts(key, list, tintIndex) {
		const id = `${key}|${tintIndex}`;
		let hit = this.cache.get(id);
		if (hit) return hit;
		const C = this.C, tint = C.palette[C.tints[tintIndex]], toward = C.palette[C.dim.toward];
		hit = this._expand(list).map((p) => { const color = this._color(p.color, tint); return { mesh: this._shape(p), m: model(p.at, p.size, p.rotate), color, dim: blend(color, toward, C.dim.amount), glow: p.glow || 0 }; });
		this.cache.set(id, hit);
		return hit;
	}
	_paintParts(parts, foot, dim) {
		for (const p of parts) { const m = p.m.slice(); m[12] += foot[0]; m[13] += foot[1]; m[14] += foot[2]; this._draw(p.mesh, m, dim ? p.dim : p.color, p.glow); }
	}

	/* ---------------------------------------------------------------- the scene */
	setScene(view) {
		const C = this.C, u = C.world.unit, [x0, y0, w, h] = view.content, cx = x0 + w / 2, cy = y0 + h / 2;
		const wx = (v) => (v - cx) / u, wz = (v) => (v - cy) / u;
		const plates = view.groups.map((g, i) => ({ id: g.id, label: g.label, x1: wx(g.box[0]), x2: wx(g.box[0] + g.box[2]), z1: wz(g.box[1]), z2: wz(g.box[1] + g.box[3]), tint: i % C.tints.length, level: 0 }));
		// The back rows stand higher: a plate rises one step above the tallest plate wholly in front of it.
		for (const p of [...plates].sort((a, b) => b.z2 - a.z2)) p.level = plates.reduce((hi, o) => (o !== p && o.z1 >= p.z2 - 1e-6 ? Math.max(hi, o.level + C.plates.terraceStep) : hi), 0);
		const plateOf = new Map(plates.map((p) => [p.id, p]));
		const objs = view.nodes.map((n) => {
			const p = plateOf.get(n.group), kind = n.object;
			return { id: n.id, label: n.label, kind, tint: p.tint, pos: [wx(n.box[0] + n.box[2] / 2), p.level, wz(n.box[1] + n.box[3] / 2)], group: p };
		});
		const byId = new Map(objs.map((o) => [o.id, o]));
		const arcs = view.edges.filter((e) => byId.has(e.from) && byId.has(e.to)).map((e) => ({ id: e.id, from: byId.get(e.from), to: byId.get(e.to), label: e.label || '' }));
		const notes = view.notes.filter((n) => byId.has(n.node)).map((n) => ({ obj: byId.get(n.node), label: n.label }));
		const xs = plates.flatMap((p) => [p.x1, p.x2]), zs = plates.flatMap((p) => [p.z1, p.z2]);
		this.scene = { plates, objs, byId, arcs, notes, bounds: { low: [Math.min(...xs), 0, Math.min(...zs)], high: [Math.max(...xs), Math.max(...plates.map((p) => p.level)), Math.max(...zs)] } };
		this._labels();
		this.dirty = true; this.request();
	}
	_labels() {
		const doc = document, C = this.C, S = this.scene, el = (tag, cls, text) => { const e = doc.createElement(tag); e.className = cls; if (text != null) e.textContent = text; return e; };
		this.overlay.replaceChildren(); this.labels.clear(); this.pills = []; this.tags = []; this.plateLabels = [];
		const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
		svg.setAttribute('class', 'sp-leaders'); svg.setAttribute('aria-hidden', 'true'); this.overlay.append(svg); this.leaderSVG = svg;
		for (const p of S.plates) {
			const e = el('div', 'sp-plate-label', p.label); e.style.setProperty('--sp-tint', css(C.palette[C.tints[p.tint]]));
			this.overlay.append(e); this.plateLabels.push({ plate: p, el: e });
		}
		for (const o of S.objs) {
			const b = el('button', 'sp-pill'), name = el('span', 'sp-pill-name', o.label), kind = el('small', 'sp-pill-kind', C.types[o.kind].label);
			b.type = 'button'; b.dataset.id = o.id; b.title = o.label; b.setAttribute('aria-pressed', 'false'); b.append(name, kind);
			b.addEventListener('click', () => this.options.onSelect && this.options.onSelect(o.id));
			const line = doc.createElementNS(svg.namespaceURI, 'line'), tip = doc.createElementNS(svg.namespaceURI, 'circle');
			line.setAttribute('stroke', css(C.palette[C.tints[o.tint]])); tip.setAttribute('fill', css(C.palette[C.tints[o.tint]]));
			svg.append(line, tip); this.overlay.append(b);
			this.labels.set(o.id, { o, b, line, tip });
			this.pills.push(o);
		}
		for (const n of S.notes) { const e = el('div', 'sp-tag sp-note', n.label); this.overlay.append(e); this.tags.push({ kind: 'note', obj: n.obj, el: e }); }
		for (const a of S.arcs) if (a.label) { const e = el('div', 'sp-tag sp-edge-tag', a.label); this.overlay.append(e); this.tags.push({ kind: 'edge', arc: a, el: e }); }
		this._pillState();
	}
	setState(next) {
		const s = this.state;
		for (const k of Object.keys(next)) s[k] = ['reached', 'dim', 'tags'].includes(k) ? new Set(next[k]) : next[k];
		this._pillState(); this.dirty = true; this.request();
	}
	_pillState() {
		for (const { o, b } of this.labels.values()) {
			b.classList.toggle('is-selected', this.state.selectedId === o.id); b.classList.toggle('is-current', this.state.currentId === o.id); b.classList.toggle('is-dim', this.state.dim.has(o.id));
			b.setAttribute('aria-pressed', String(this.state.selectedId === o.id));
		}
	}
	drawList() { return this.scene.objs.map((o) => ({ id: o.id, kind: o.kind, parts: this._expand(this.C.types[o.kind].parts).length })); }

	/* ---------------------------------------------------------------- the camera */
	_view(tilt, az, dist, target) {
		const K = this.C.camera, L = K.limits, pitch = clamp((90 - tilt) * RAD, (90 - L.tiltMax) * RAD, L.pitchMax * RAD), yaw = az * RAD;
		const f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], eye = add(target, scale(f, dist));
		return { eye, vp: mul(perspective(K.fov, this.width / this.height, .1, 1000), lookAt(eye, target)) };
	}
	_pan(vp, px, py) { const t = I(); t[12] = 2 * px / this.width; t[13] = -2 * py / this.height; return mul(t, vp); }
	_pt(vp, p) { const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15]; return w <= 0 ? null : { x: (vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w * this.width / 2 + this.width / 2, y: -(vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w * this.height / 2 + this.height / 2, depth: w }; }
	_project(p) { return this._pt(this.vp, p); }
	/* The camera that frames the whole scene (plates and the tops of the objects, with room above for their labels). */
	fit(tilt, az) {
		const S = this.scene, K = this.C.camera;
		if (!S.bounds) return { tilt, az, dist: this.fitDist, px: 0, py: 0 };
		const { low, high } = S.bounds, pts = [];
		for (const p of S.plates) for (const x of [p.x1, p.x2]) for (const z of [p.z1, p.z2]) pts.push([x, p.level, z]);
		for (const o of S.objs) pts.push([o.pos[0], o.pos[1], o.pos[2]], [o.pos[0], o.pos[1] + this.C.types[o.kind].labelHeight + K.fit.headroom, o.pos[2]]);
		const target = [(low[0] + high[0]) / 2, high[1] / 2 + .6, (low[2] + high[2]) / 2];
		const extent = (dist) => {
			const { vp } = this._view(tilt, az, dist, target);
			let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
			for (const p of pts) { const q = this._pt(vp, p); if (!q) return { w: Infinity, h: Infinity }; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
			return { w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
		};
		let lo = 1, hi = 600;
		for (let i = 0; i < 32; i++) { const mid = (lo + hi) / 2, e = extent(mid); if (e.w <= this.width * K.fit.width && e.h <= this.height * K.fit.height) hi = mid; else lo = mid; }
		const e = extent(hi);
		this.fitDist = hi; this.target = target;
		return { tilt, az, dist: hi, px: this.width / 2 - e.cx, py: this.height / 2 - e.cy };
	}
	preset(name) { const p = this.C.camera.presets[name]; return this.fit(p.tilt, p.azimuth); }
	setCamera(c) {
		const L = this.C.camera.limits, cam = Object.assign(this.cam, c);
		cam.tilt = clamp(cam.tilt, 0, L.tiltMax); cam.dist = clamp(cam.dist, this.fitDist / L.zoomMax, this.fitDist / L.zoomMin);
		this.dirty = true; this.request();
	}
	zoom() { return this.fitDist / this.cam.dist; }
	/* Zoom by k about a point (pixels from the viewport's center). */
	zoomAt(k, mx = 0, my = 0) {
		const before = this.cam.dist; this.setCamera({ dist: before / k });
		const real = before / this.cam.dist;
		this.cam.px = mx - (mx - this.cam.px) * real; this.cam.py = my - (my - this.cam.py) * real;
	}
	pan(dx, dy) { this.setCamera({ px: this.cam.px + dx, py: this.cam.py + dy }); }
	/* Moves the camera to another; resolves when it has arrived. Nothing is eased when ms is 0. */
	animateTo(cam, ms) {
		this.stop();
		if (!ms) { this.setCamera(cam); return Promise.resolve(); }
		const from = { ...this.cam }, t0 = performance.now(), keys = ['tilt', 'az', 'dist', 'px', 'py'];
		return new Promise((resolve) => {
			this._anim = { resolve };
			const step = (now) => {
				const k = clamp((now - t0) / ms, 0, 1), e = this.ease(k);
				this.setCamera(Object.fromEntries(keys.map((key) => [key, from[key] + (cam[key] - from[key]) * e])));
				if (k < 1 && this._anim) this._anim.raf = window.requestAnimationFrame(step); else { this._anim = null; resolve(); }
			};
			this._anim.raf = window.requestAnimationFrame(step);
		});
	}
	stop() { if (this._anim) { window.cancelAnimationFrame(this._anim.raf); this._anim.resolve(); this._anim = null; } }
	resize() {
		if (this.disposed) return;
		const box = this.host.getBoundingClientRect(), width = Math.max(1, box.width), height = Math.max(1, box.height), dpr = Math.min(window.devicePixelRatio || 1, this.software ? 1.5 : 2);
		const pw = Math.round(width * dpr), ph = Math.round(height * dpr), same = width === this.width && height === this.height;
		this.width = width; this.height = height; this.dpr = dpr;
		if (this.canvas.width !== pw || this.canvas.height !== ph) { this.canvas.width = pw; this.canvas.height = ph; if (this.gl) this.gl.viewport(0, 0, pw, ph); }
		this.dirty = true; this.request();
		if (!same && width > 8 && height > 8 && this.options.onResize) this.options.onResize();
	}

	/* ---------------------------------------------------------------- drawing */
	request() { if (!this._raf && !this.disposed) this._raf = window.requestAnimationFrame(() => { this._raf = 0; this.render(); }); }
	_edgePoint(a, t) {
		const E = this.C.edges, p = add(a.from.pos, [0, E.anchor, 0]), q = add(a.to.pos, [0, E.anchor, 0]), d = Math.hypot(q[0] - p[0], q[2] - p[2]);
		return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + Math.sin(t * PI) * Math.min(E.liftMax, d * E.lift), p[2] + (q[2] - p[2]) * t];
	}
	_floor() {
		const C = this.C, F = C.floor, b = this.scene.bounds, step = F.grid;
		const x1 = Math.floor((b.low[0] - F.pad) / step) * step, x2 = Math.ceil((b.high[0] + F.pad) / step) * step, z1 = Math.floor((b.low[2] - F.pad) / step) * step, z2 = Math.ceil((b.high[2] + F.pad) / step) * step;
		this._draw('box', model([(x1 + x2) / 2, F.slab.y, (z1 + z2) / 2], [x2 - x1, F.slab.thickness, z2 - z1]), C.palette[F.slab.color]);
		const lines = [];
		for (let x = x1; x <= x2 + 1e-9; x += step) lines.push(x, F.lines.y, z1, x, F.lines.y, z2);
		for (let z = z1; z <= z2 + 1e-9; z += step) lines.push(x1, F.lines.y, z, x2, F.lines.y, z);
		this._lines(lines, C.palette[F.lines.color], F.lines.opacity);
	}
	_plates() {
		const C = this.C, P = C.plates;
		for (const p of this.scene.plates) {
			const tint = C.palette[C.tints[p.tint]], top = p.level - P.sink, y = p.level + P.outlineLift;
			this._draw('box', model([(p.x1 + p.x2) / 2, top - P.thickness / 2, (p.z1 + p.z2) / 2], [p.x2 - p.x1, P.thickness, p.z2 - p.z1]), blend(C.palette[P.base], tint, P.tintMix));
			this._lines([p.x1, y, p.z1, p.x2, y, p.z1, p.x2, y, p.z1, p.x2, y, p.z2, p.x2, y, p.z2, p.x1, y, p.z2, p.x1, y, p.z2, p.x1, y, p.z1], tint, P.outlineOpacity);
		}
	}
	_arcs() {
		const C = this.C, E = C.edges, S = this.state, color = C.palette[E.color];
		for (const a of this.scene.arcs) {
			const st = E.states[a.id === S.activeEdge || a.from.id === S.selectedId || a.to.id === S.selectedId ? 'active' : S.reached.has(a.id) ? 'reached' : 'dim'];
			let prev = this._edgePoint(a, 0);
			for (let i = 1; i <= E.segments; i++) { const p = this._edgePoint(a, i / E.segments); this._tube(prev, p, st.width, color, st.opacity); prev = p; }
			const tip = this._edgePoint(a, E.arrow.at), back = this._edgePoint(a, E.arrow.before), d = norm(sub(tip, back)), side = norm(cross(d, [0, 1, 0])), base = sub(tip, scale(d, E.arrow.length));
			for (const s of [1, -1]) this._tube(add(base, scale(side, E.arrow.half * s)), tip, st.width, color, st.arrow);
		}
	}
	_objects() {
		const C = this.C, S = this.state;
		for (const o of this.scene.objs) {
			const dim = S.dim.has(o.id), foot = o.pos, selected = o.id === S.selectedId;
			this._paintParts(this._parts('base', [C.base.disc, C.base.pedestal], o.tint), foot, dim);
			if (selected) this._paintParts(this._parts('selected', C.selected, o.tint), foot, false);
			else if (o.id === S.currentId) this._paintParts(this._parts('current', C.current, o.tint), foot, false);
			this._paintParts(this._parts(o.kind, C.types[o.kind].parts, o.tint), foot, dim);
		}
	}
	_dot() {
		const d = this.state.dot, a = d && this.scene.arcs.find((x) => x.id === d.edge);
		if (!a) return;
		const C = this.C, D = C.dot, p = this._edgePoint(a, clamp(d.t, 0, 1));
		this._draw('sphere', model(p, [D.radius, D.radius, D.radius]), C.palette[D.color], .7);
		this._draw('sphere', model(p, [D.radius * D.coreScale, D.radius * D.coreScale, D.radius * D.coreScale]), C.palette[D.core], 1);
	}
	render() {
		if (this.disposed || this.lost || !this.scene.bounds || !this.host.isConnected || !this.host.offsetWidth || !this.host.offsetHeight) return;
		this.dirty = false;
		const { tilt, az, dist, px, py } = this.cam, view = this._view(tilt, az, dist, this.target);
		this.eye = view.eye; this.vp = this._pan(view.vp, px, py);
		if (this.software) { this._softwareFaces = []; this._softwareBack = []; this._back = true; } else { const g = this.gl; g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.useProgram(this.program); g.uniform3fv(this.loc.uEye, this.eye); }
		this._floor(); this._plates(); this._back = false;
		this._arcs(); this._objects(); this._dot();
		if (this.software) this._paintSoftware();
		this._place();
	}

	/* ---------------------------------------------------------------- labels over the scene */
	_place() {
		const C = this.C, S = this.state, W = this.width, H = this.height, show = (e, on) => { e.style.display = on ? '' : 'none'; };
		this.leaderSVG.setAttribute('viewBox', `0 0 ${W} ${H}`);
		for (const { plate, el } of this.plateLabels) {
			const p = this._project([plate.x1, plate.level, plate.z2]);
			show(el, !!p && p.x > -40 && p.x < W - 40 && p.y > 0 && p.y < H - 8);
			if (p) { el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; }
		}
		const taken = [];
		for (const t of this.tags) {
			let p = null, on = true;
			if (t.kind === 'note') { on = !S.dim.has(t.obj.id); p = this._project(add(t.obj.pos, [0, 0, .62])); }
			else { on = S.tags.has(t.arc.id); p = this._project(this._edgePoint(t.arc, .5)); }
			const shown = on && !!p && p.x > 0 && p.x < W && p.y > 0 && p.y < H;
			show(t.el, shown);
			if (!shown) continue;
			const w = t.el.offsetWidth, h = t.el.offsetHeight, x = clamp(p.x, w / 2 + 4, Math.max(w / 2 + 4, W - w / 2 - 4)), top = t.kind === 'note' ? p.y : p.y - h / 2;
			t.el.style.left = x + 'px'; t.el.style.top = p.y + 'px';
			taken.push({ l: x - w / 2 - 3, r: x + w / 2 + 3, t: top - 3, b: top + h + 3 });
		}
		const ordered = this.pills.slice().sort((a, b) => (a.id === S.selectedId ? -1 : 0) - (b.id === S.selectedId ? -1 : 0));
		for (const o of ordered) {
			const { b, line, tip } = this.labels.get(o.id), p = this._project(add(o.pos, [0, C.types[o.kind].labelHeight, 0])), foot = this._project(add(o.pos, [0, C.edges.anchor, 0]));
			if (!p || !foot || p.x < 0 || p.x > W || p.y < 0 || p.y > H) { show(b, false); show(line, false); show(tip, false); continue; }
			show(b, true);
			const w = b.offsetWidth || 120, h = b.offsetHeight || 26, want = p.y - 7, side = Math.min(90, w * .65 + 12);
			let best = null;
			for (const [dx, dy] of [[0, 0], [0, -h - 7], [-side, 0], [side, 0], [-side, -h - 7], [side, -h - 7], [-side, h + 8], [side, h + 8], [0, h + 13]]) {
				const x = clamp(p.x + dx, w / 2 + 8, Math.max(w / 2 + 8, W - w / 2 - 8)), y = clamp(want + dy, h + 10, H - 18), box = { l: x - w / 2 - 3, r: x + w / 2 + 3, t: y - h - 3, b: y + 3 };
				let overlap = 0;
				for (const r of taken) overlap += Math.max(0, Math.min(box.r, r.r) - Math.max(box.l, r.l)) * Math.max(0, Math.min(box.b, r.b) - Math.max(box.t, r.t));
				const score = overlap * 4 + Math.hypot(x - p.x, y - want) + (dy > 0 ? 18 : 0);
				if (!best || score < best.score) best = { x, y, box, score };
			}
			taken.push(best.box);
			b.style.left = best.x + 'px'; b.style.top = best.y + 'px'; b.style.zIndex = String(o.id === S.selectedId ? 100 : Math.max(3, Math.round(90 - p.depth)));
			const ex = clamp(foot.x, best.x - w / 2 + 5, best.x + w / 2 - 5), ey = clamp(foot.y, best.y - h + 3, best.y - 2), far = Math.hypot(ex - foot.x, ey - foot.y) > 11;
			show(line, far); show(tip, far);
			if (far) { line.setAttribute('x1', foot.x); line.setAttribute('y1', foot.y); line.setAttribute('x2', ex); line.setAttribute('y2', ey); tip.setAttribute('cx', foot.x); tip.setAttribute('cy', foot.y); }
		}
	}
	/* The object under a point (pixels in the viewport), or null. */
	pick(x, y) {
		let chosen = null, best = Infinity;
		for (const o of this.scene.objs) {
			const p = this._project(add(o.pos, [0, .8, 0]));
			if (!p) continue;
			const d = Math.hypot(x - p.x, y - p.y), radius = clamp(this.height / p.depth * 1.3, 22, 95);
			if (d < radius && d + p.depth * .3 < best) { chosen = o.id; best = d + p.depth * .3; }
		}
		return chosen;
	}
	/* Where an object stands on the screen, in viewport pixels. */
	screen(id) { const o = this.scene.byId && this.scene.byId.get(id), p = o && this.vp && this._project(add(o.pos, [0, .8, 0])); return p ? { x: p.x, y: p.y } : null; }
	snapshot() { return { renderer: this.renderer, objects: this.scene.objs.length, plates: this.scene.plates.length, arcs: this.scene.arcs.length, camera: { ...this.cam }, zoom: this.zoom(), selected: this.state.selectedId }; }
	dispose() {
		this.disposed = true; this.stop(); window.cancelAnimationFrame(this._raf);
		if (this.observer) this.observer.disconnect();
		if (this.gl) { for (const m of this.meshes.values()) { this.gl.deleteBuffer(m.position); this.gl.deleteBuffer(m.normal); } if (this.dynamic) { this.gl.deleteBuffer(this.dynamic.position); this.gl.deleteBuffer(this.dynamic.normal); } if (this.program) this.gl.deleteProgram(this.program); const lose = this.gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); }
		this.canvas.remove(); this.overlay.remove();
	}
}
window.SFXSpatialRenderer = SFXSpatialRenderer;
})();
