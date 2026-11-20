/* The shared 3D layer (public/js/spatial-engine.js): WebGL, else the Canvas 2D software painter, a camera and the plumbing around them.
 * It knows no figure, no page and no word: a page's script (the Learning Studio's Spatial view, public/js/workbench-spatial.js, and
 * any later one) subclasses SFXSpatialEngine, draws its own scene in paint() and labels it in afterPaint(). It builds no markup and
 * reads no selector; the settings it draws with come from its caller (settings: { palette, lighting, camera, controls }, the shapes
 * policy/learning-spatial holds), and its easing is the Workbench's --ease token.
 * new SFXSpatialEngine(canvas, host, settings, { onResize, onLost }) builds one over a canvas sized by its host element; then:
 *   paint()                override: the scene's drawing; draw, lines and tube here (set this.behind = false once the floor is down)
 *   afterPaint()           override: runs after each pass, for labels placed over the canvas
 *   mesh(kind, param)      the key of one of the seven unit shapes (box, cylinder, sphere, hex, ring, cone with its taper, wedge with its apex)
 *   draw(key, m, color, emission, alpha)  one shape with its matrix, color (r, g, b in 0..1), glow and opacity
 *   lines(points, color, alpha)           straight segments, two points each; tube(a, b, px, color, alpha) a line px pixels wide
 *   image(key, source, m, alpha)          an image (a canvas or an offscreen canvas) on the unit square facing +z, placed by m: a sticker; uploaded once a key
 *   project(p)             a world point as { x, y, depth } in viewport pixels, or null behind the eye; size() is [width, height]
 *   pick(items, x, y)      the id of the item [{ id, at }] nearest a point in viewport pixels, or null
 *   frame(points, target)  the points a camera must show and the point it looks at; fit(tilt, az) is the camera that frames them
 *   preset(name)           the fitted camera of a declared view; setCamera(c), zoomAt(k, x, y) and animateTo(c, ms) move cam {tilt, az, dist, px, py}
 *   zoom()                 how far in the camera is, 1 at the fit; stop() ends a camera move
 *   resize()               follows the host's size and devicePixelRatio; request() schedules one render while this.live
 *   soft                   true while the software fallback draws; lost is true after a WebGL context loss (onLost is told)
 * SFXSpatialEngine.math holds the vector and matrix helpers, .geometry the shapes and .acquire the canvas's context. */
(function () {
'use strict';
const PI = Math.PI, RAD = PI / 180;

/* ---------------------------------------------------------------- vectors and matrices */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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
	const m = /cubic-bezier\(([^)]*)\)/.exec(window.getComputedStyle(document.documentElement).getPropertyValue('--ease'));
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

const VS = 'attribute vec3 aPosition;attribute vec3 aNormal;uniform mat4 uMVP;uniform mat4 uModel;varying vec3 vNormal;varying vec3 vWorld;void main(){gl_Position=uMVP*vec4(aPosition,1.0);vWorld=(uModel*vec4(aPosition,1.0)).xyz;vNormal=mat3(uModel)*aNormal;}';
const FS = 'precision mediump float;varying vec3 vNormal;varying vec3 vWorld;uniform vec3 uColor;uniform float uEmission;uniform float uAlpha;uniform vec3 uEye;uniform vec3 uLight;uniform vec3 uRim;uniform vec3 uShade;void main(){vec3 N=normalize(vNormal);float l=max(dot(N,uLight),0.0);float rim=pow(1.0-abs(dot(N,normalize(uEye-vWorld))),uShade.z);vec3 c=uColor*(uShade.x+uShade.y*l)+uColor*uEmission+uRim*rim;gl_FragColor=vec4(c,uAlpha);}';
/* An image on a square: a sticker's words, drawn as they are (no light falls on a printed label), its empty pixels left out of the depth. */
const VS_IMAGE = 'attribute vec3 aPosition;attribute vec2 aUV;uniform mat4 uMVP;varying vec2 vUV;void main(){gl_Position=uMVP*vec4(aPosition,1.0);vUV=aUV;}';
const FS_IMAGE = 'precision mediump float;varying vec2 vUV;uniform sampler2D uImage;uniform float uAlpha;void main(){vec4 c=texture2D(uImage,vUV);if(c.a<0.01)discard;gl_FragColor=vec4(c.rgb,c.a*uAlpha);}';
/* The unit square in x and y, facing +z, and where each corner reads the image: the image's top at the square's top. */
const SQUARE = { positions: [-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, -.5, 0, .5, .5, 0, -.5, .5, 0], uv: [0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0] };

class SFXSpatialEngine {
	/* A canvas drawn over, a host element that sizes it, the settings and the callers' hooks. Throws when the canvas gives no context. */
	constructor(canvas, host, settings, hooks) {
		const P = settings.palette, L = settings.lighting, got = acquire(canvas);
		if (!got) throw new Error('No canvas');
		if (hooks && hooks.onResize) this.onResize = hooks.onResize;
		if (hooks && hooks.onLost) this.onLost = hooks.onLost;
		this.canvas = canvas; this.host = host; this.palette = P; this.lighting = L; this.camera = settings.camera; this.controls = settings.controls;
		this.light = norm(L.direction);
		this.meshes = new Map(); this.cam = { tilt: 0, az: 0, dist: 20, px: 0, py: 0 }; this.ease = easing();
		this.soft = !got.gl; this.gl = got.gl; this.ctx = got.ctx;
		this.live = false; this.lost = false; this.ready = false; this.behind = true;
		this.width = 1; this.height = 1; this.dpr = 1; this.fitDist = 20; this.target = [0, 0, 0]; this.vp = null; this.eye = null;
		this.framing = null; this.frameId = 0; this.anim = null; this.faces = []; this.back = [];
		const gl = this.gl;
		if (!this.soft) {
			const compile = (kind, source) => { const s = gl.createShader(kind); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
			const v = compile(gl.VERTEX_SHADER, VS), fr = compile(gl.FRAGMENT_SHADER, FS), prog = gl.createProgram();
			gl.attachShader(prog, v); gl.attachShader(prog, fr); gl.linkProgram(prog);
			if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
			gl.useProgram(prog);
			const loc = {};
			for (const name of ['uMVP', 'uModel', 'uColor', 'uEmission', 'uAlpha', 'uEye', 'uLight', 'uRim', 'uShade']) loc[name] = gl.getUniformLocation(prog, name);
			loc.aPosition = gl.getAttribLocation(prog, 'aPosition'); loc.aNormal = gl.getAttribLocation(prog, 'aNormal');
			gl.enableVertexAttribArray(loc.aPosition); gl.enableVertexAttribArray(loc.aNormal);
			gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
			gl.clearColor(P.bg[0], P.bg[1], P.bg[2], 1);
			gl.uniform3fv(loc.uLight, this.light); gl.uniform3fv(loc.uRim, P[L.rim.color]); gl.uniform3fv(loc.uShade, [L.ambient, L.diffuse, L.rim.power]);
			this.prog = prog; this.loc = loc;
			this.dyn = { position: gl.createBuffer(), normal: gl.createBuffer() };
		}
		for (const kind of ['box', 'cylinder', 'sphere', 'hex', 'ring']) this.meshes.set(kind, this.upload(geometry(kind, 0)));
		canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost(); });
		if (window.ResizeObserver) new window.ResizeObserver(() => { if (this.live) this.resize(); }).observe(host);
	}

	/* For a subclass to override. */
	paint() { /* the scene's own drawing */ }
	afterPaint() { /* labels over the canvas */ }
	onResize() { /* the caller's answer to a changed size */ }
	onLost() { /* the caller's answer to a lost WebGL context */ }

	/* graphics */
	upload(data) {
		const gl = this.gl;
		if (this.soft) return { positions: data.positions, normals: data.normals, count: data.positions.length / 3 };
		const p = gl.createBuffer(), n = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, p); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.positions), gl.STATIC_DRAW);
		gl.bindBuffer(gl.ARRAY_BUFFER, n); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.normals), gl.STATIC_DRAW);
		return { position: p, normal: n, count: data.positions.length / 3 };
	}
	/* The key of a shape: the plain five are made with the engine, a cone for each taper and a wedge for each apex when first asked for. */
	mesh(kind, param) {
		const key = kind === 'cone' || kind === 'wedge' ? kind + ':' + param : kind;
		if (!this.meshes.has(key)) this.meshes.set(key, this.upload(geometry(kind, param || 0)));
		return key;
	}
	projectWith(m, p) { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return w <= 0 ? null : { x: (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * this.width / 2 + this.width / 2, y: -(m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * this.height / 2 + this.height / 2, depth: w }; }
	project(p) { return this.projectWith(this.vp, p); }
	softMesh(mesh, m, color, emission, alpha) {
		const L = this.lighting, rimColor = this.palette[L.rim.color], p = mesh.positions, n = mesh.normals, out = this.behind ? this.back : this.faces, eye = this.eye, light = this.light, width = this.width, height = this.height;
		for (let i = 0; i < p.length; i += 9) {
			const world = [xform(m, p.slice(i, i + 3)), xform(m, p.slice(i + 3, i + 6)), xform(m, p.slice(i + 6, i + 9))];
			const normal = norm([m[0] * n[i] + m[4] * n[i + 1] + m[8] * n[i + 2], m[1] * n[i] + m[5] * n[i + 1] + m[9] * n[i + 2], m[2] * n[i] + m[6] * n[i + 1] + m[10] * n[i + 2]]);
			const center = scale(add(add(world[0], world[1]), world[2]), 1 / 3);
			if (dot(normal, sub(eye, center)) < -.001) continue;
			const screen = world.map((q) => this.project(q));
			if (screen.some((v) => !v) || screen.every((v) => v.x < 0) || screen.every((v) => v.x > width) || screen.every((v) => v.y < 0) || screen.every((v) => v.y > height)) continue;
			const shade = L.ambient + L.diffuse * Math.max(dot(normal, light), 0) + emission, rim = Math.pow(1 - Math.abs(dot(normal, norm(sub(eye, center)))), L.rim.power);
			const c = color.map((v, j) => Math.round(clamp(v * shade + rimColor[j] * rim, 0, 1) * 255));
			out.push({ points: screen, depth: screen.reduce((v, s) => v + s.depth, 0) / 3, color: 'rgba(' + c.join(',') + ',' + alpha + ')' });
		}
	}
	/* One shape (a key from mesh) with its matrix, color (r, g, b in 0..1), glow and opacity. */
	draw(kind, m, color, emission, alpha) {
		const b = this.meshes.get(kind), em = emission || 0, al = alpha == null ? 1 : alpha, gl = this.gl, loc = this.loc;
		if (this.soft) { this.softMesh(b, m, color, em, al); return; }
		gl.uniformMatrix4fv(loc.uModel, false, m); gl.uniformMatrix4fv(loc.uMVP, false, mul(this.vp, m));
		gl.uniform3fv(loc.uColor, color); gl.uniform1f(loc.uEmission, em); gl.uniform1f(loc.uAlpha, al);
		gl.bindBuffer(gl.ARRAY_BUFFER, b.position); gl.vertexAttribPointer(loc.aPosition, 3, gl.FLOAT, false, 0, 0);
		gl.bindBuffer(gl.ARRAY_BUFFER, b.normal); gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, 0, 0);
		gl.drawArrays(gl.TRIANGLES, 0, b.count);
	}
	/* The image program, made when the first image is drawn (a scene that draws none never compiles it). */
	imageProgram() {
		const gl = this.gl;
		const compile = (kind, source) => { const s = gl.createShader(kind); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
		const prog = gl.createProgram();
		gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS_IMAGE)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS_IMAGE)); gl.linkProgram(prog);
		if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
		const loc = { uMVP: gl.getUniformLocation(prog, 'uMVP'), uImage: gl.getUniformLocation(prog, 'uImage'), uAlpha: gl.getUniformLocation(prog, 'uAlpha'), aPosition: gl.getAttribLocation(prog, 'aPosition'), aUV: gl.getAttribLocation(prog, 'aUV') };
		const position = gl.createBuffer(), uv = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, position); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(SQUARE.positions), gl.STATIC_DRAW);
		gl.bindBuffer(gl.ARRAY_BUFFER, uv); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(SQUARE.uv), gl.STATIC_DRAW);
		this.images = { prog, loc, position, uv, textures: new Map() };
		return this.images;
	}
	/* An image (a canvas, an offscreen canvas or a bitmap) on the unit square facing +z, placed by its matrix: a sticker on a part. Each image is
	 * uploaded once, under its key. */
	image(key, source, m, alpha) {
		const al = alpha == null ? 1 : alpha;
		if (this.soft) { this.softImage(source, m, al); return; }
		const gl = this.gl, im = this.images || this.imageProgram();
		let tex = im.textures.get(key);
		gl.useProgram(im.prog);
		gl.activeTexture(gl.TEXTURE0);
		if (!tex) {
			tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
			im.textures.set(key, tex);
		} else gl.bindTexture(gl.TEXTURE_2D, tex);
		gl.uniform1i(im.loc.uImage, 0); gl.uniformMatrix4fv(im.loc.uMVP, false, mul(this.vp, m)); gl.uniform1f(im.loc.uAlpha, al);
		gl.enableVertexAttribArray(im.loc.aPosition); gl.enableVertexAttribArray(im.loc.aUV);
		gl.bindBuffer(gl.ARRAY_BUFFER, im.position); gl.vertexAttribPointer(im.loc.aPosition, 3, gl.FLOAT, false, 0, 0);
		gl.bindBuffer(gl.ARRAY_BUFFER, im.uv); gl.vertexAttribPointer(im.loc.aUV, 2, gl.FLOAT, false, 0, 0);
		gl.drawArrays(gl.TRIANGLES, 0, 6);
		gl.useProgram(this.prog);
	}
	/* The software painter's image: the square's corners on the screen, drawn as the image stretched over them, when it faces the eye. */
	softImage(source, m, alpha) {
		const corners = [[-.5, .5, 0], [.5, .5, 0], [-.5, -.5, 0]].map((c) => xform(m, c)), facing = cross(sub(corners[2], corners[0]), sub(corners[1], corners[0]));
		if (dot(facing, sub(this.eye, corners[0])) <= 0) return;
		const screen = corners.map((c) => this.project(c));
		if (screen.some((v) => !v)) return;
		(this.behind ? this.back : this.faces).push({ image: source, points: screen, depth: screen.reduce((v, s) => v + s.depth, 0) / 3, alpha });
	}
	/* Straight lines (the floor's grid, a plate's outline), two points a segment. */
	lines(points, color, alpha) {
		if (this.soft) {
			const out = this.behind ? this.back : this.faces, c = color.map((v) => Math.round(clamp(v, 0, 1) * 255));
			for (let i = 0; i + 5 < points.length; i += 6) { const a = this.project(points.slice(i, i + 3)), b = this.project(points.slice(i + 3, i + 6)); if (a && b) out.push({ points: [a, b], depth: (a.depth + b.depth) / 2 - .01, color: 'rgba(' + c.join(',') + ',' + alpha + ')', line: true }); }
			return;
		}
		const gl = this.gl, loc = this.loc, dyn = this.dyn, nrm = new Float32Array(points.length);
		for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
		gl.bindBuffer(gl.ARRAY_BUFFER, dyn.position); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.DYNAMIC_DRAW); gl.vertexAttribPointer(loc.aPosition, 3, gl.FLOAT, false, 0, 0);
		gl.bindBuffer(gl.ARRAY_BUFFER, dyn.normal); gl.bufferData(gl.ARRAY_BUFFER, nrm, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, 0, 0);
		gl.uniformMatrix4fv(loc.uModel, false, ident()); gl.uniformMatrix4fv(loc.uMVP, false, this.vp);
		gl.uniform3fv(loc.uColor, color); gl.uniform1f(loc.uEmission, .22); gl.uniform1f(loc.uAlpha, alpha);
		gl.drawArrays(gl.LINES, 0, points.length / 3);
	}
	/* A line of a given width in pixels, as a thin box between two world points (a GL line is one pixel wide). */
	tube(a, b, px, color, alpha) {
		const v = sub(b, a), length = len3(v);
		if (length < 1e-6) return;
		const mid = scale(add(a, b), .5), w = px * 2 * Math.tan(this.camera.fov / 2) * len3(sub(mid, this.eye)) / this.height;
		const x = scale(v, 1 / length), z = norm(cross(x, Math.abs(x[1]) > .95 ? [1, 0, 0] : [0, 1, 0])), y = cross(z, x);
		this.draw('box', [x[0] * length, x[1] * length, x[2] * length, 0, y[0] * w, y[1] * w, y[2] * w, 0, z[0] * w, z[1] * w, z[2] * w, 0, mid[0], mid[1], mid[2], 1], color, .35, alpha);
	}
	paintSoftware() {
		const ctx = this.ctx, faces = this.faces;
		ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); ctx.fillStyle = rgb(this.palette.bg); ctx.fillRect(0, 0, this.width, this.height);
		faces.sort((a, b) => b.depth - a.depth);
		for (const face of [...this.back, ...faces]) {
			if (face.image) {
				// The image's corners (0, 0), (width, 0) and (0, height) onto the square's top left, top right and bottom left.
				const [a, b, c] = face.points, w = face.image.width, h = face.image.height, r = this.dpr;
				ctx.save(); ctx.globalAlpha = face.alpha;
				ctx.setTransform(r * (b.x - a.x) / w, r * (b.y - a.y) / w, r * (c.x - a.x) / h, r * (c.y - a.y) / h, r * a.x, r * a.y);
				ctx.drawImage(face.image, 0, 0); ctx.restore();
				continue;
			}
			ctx.beginPath(); ctx.moveTo(face.points[0].x, face.points[0].y);
			for (let i = 1; i < face.points.length; i++) ctx.lineTo(face.points[i].x, face.points[i].y);
			if (face.line) { ctx.strokeStyle = face.color; ctx.lineWidth = 1; ctx.stroke(); } else { ctx.closePath(); ctx.fillStyle = face.color; ctx.fill(); ctx.strokeStyle = face.color; ctx.lineWidth = .45; ctx.stroke(); }
		}
	}

	/* the camera */
	view(tilt, az, dist, tgt) {
		const K = this.camera, L2 = K.limits, pitch = clamp((90 - tilt) * RAD, (90 - L2.tiltMax) * RAD, L2.pitchMax * RAD), yaw = az * RAD;
		const e = add(tgt, scale([Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], dist));
		return { eye: e, vp: mul(perspective(K.fov, this.width / this.height, .1, 1000), lookAt(e, tgt)) };
	}
	/* The points a camera has to show and the point it looks at. */
	frame(points, target) { this.framing = { points, target }; }
	/* The camera that frames those points. */
	fit(tilt, az) {
		if (!this.framing) return { tilt, az, dist: this.fitDist, px: 0, py: 0 };
		const K = this.camera, width = this.width, height = this.height, { points: pts, target: tgt } = this.framing;
		const extent = (dist) => {
			const m = this.view(tilt, az, dist, tgt).vp;
			let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
			for (const p of pts) { const q = this.projectWith(m, p); if (!q) return { w: Infinity, h: Infinity }; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
			return { w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
		};
		let lo = 1, hi = 600;
		for (let i = 0; i < 32; i++) { const mid = (lo + hi) / 2, e = extent(mid); if (e.w <= width * K.fit.width && e.h <= height * K.fit.height) hi = mid; else lo = mid; }
		const e = extent(hi);
		this.fitDist = hi; this.target = tgt;
		return { tilt, az, dist: hi, px: width / 2 - e.cx, py: height / 2 - e.cy };
	}
	preset(name) { const K = this.camera; return this.fit(K.presets[name].tilt, K.presets[name].azimuth); }
	setCamera(c) {
		const K = this.camera, cam = this.cam;
		Object.assign(cam, c);
		cam.tilt = clamp(cam.tilt, 0, K.limits.tiltMax); cam.dist = clamp(cam.dist, this.fitDist / K.limits.zoomMax, this.fitDist / K.limits.zoomMin);
		this.request();
	}
	/* Zoom by k about a point (pixels from the viewport's center). */
	zoomAt(k, mx, my) {
		const cam = this.cam, x = mx || 0, y = my || 0, before = cam.dist;
		this.setCamera({ dist: before / k });
		const real = before / cam.dist;
		cam.px = x - (x - cam.px) * real; cam.py = y - (y - cam.py) * real;
	}
	stop() { const anim = this.anim; if (anim) { window.cancelAnimationFrame(anim.raf); anim.resolve(); this.anim = null; } }
	/* Moves the camera to another; resolves when it has arrived. Nothing is eased when ms is 0. */
	animateTo(to, time) {
		this.stop();
		if (!time) { this.setCamera(to); return Promise.resolve(); }
		const from = { ...this.cam }, t0 = performance.now(), keys = ['tilt', 'az', 'dist', 'px', 'py'];
		return new Promise((resolve) => {
			const anim = this.anim = { resolve, raf: 0 };
			const step = (now) => {
				const k = clamp((now - t0) / time, 0, 1), e = this.ease(k);
				this.setCamera(Object.fromEntries(keys.map((key) => [key, from[key] + (to[key] - from[key]) * e])));
				if (k < 1 && this.anim) anim.raf = window.requestAnimationFrame(step); else { this.anim = null; resolve(); }
			};
			anim.raf = window.requestAnimationFrame(step);
		});
	}
	resize() {
		const canvas = this.canvas, box = this.host.getBoundingClientRect(), w = Math.max(1, box.width), h = Math.max(1, box.height), ratio = Math.min(window.devicePixelRatio || 1, this.soft ? this.controls.pixelRatio.software : this.controls.pixelRatio.webgl);
		const pw = Math.round(w * ratio), ph = Math.round(h * ratio), same = w === this.width && h === this.height;
		this.width = w; this.height = h; this.dpr = ratio;
		if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; if (this.gl) this.gl.viewport(0, 0, pw, ph); }
		this.request();
		if (!same && w > 8 && h > 8) this.onResize();
	}

	/* drawing */
	request() { if (!this.frameId && this.live) this.frameId = window.requestAnimationFrame(() => { this.frameId = 0; this.render(); }); }
	render() {
		const host = this.host, gl = this.gl;
		if (this.lost || !this.ready || !host.isConnected || !host.offsetWidth || !host.offsetHeight) return;
		const cam = this.cam, v = this.view(cam.tilt, cam.az, cam.dist, this.target);
		this.eye = v.eye;
		const t = ident(); t[12] = 2 * cam.px / this.width; t[13] = -2 * cam.py / this.height;
		this.vp = mul(t, v.vp);
		if (this.soft) { this.faces = []; this.back = []; this.behind = true; } else { gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(this.prog); gl.uniform3fv(this.loc.uEye, this.eye); }
		this.paint();
		if (this.soft) this.paintSoftware();
		this.afterPaint();
	}
	/* The item ([{ id, at }], at a world point) under a point (pixels in the viewport), or null. */
	pick(items, x, y) {
		let chosen = null, best = Infinity;
		for (const o of items) {
			const p = this.project(o.at);
			if (!p) continue;
			const dist = Math.hypot(x - p.x, y - p.y), radius = clamp(this.height / p.depth * 1.3, 22, 95);
			if (dist < radius && dist + p.depth * .3 < best) { chosen = o.id; best = dist + p.depth * .3; }
		}
		return chosen;
	}
	size() { return [this.width, this.height]; }
	zoom() { return this.fitDist / this.cam.dist; }
}
SFXSpatialEngine.math = { clamp, add, sub, scale, dot, cross, len3, norm, blend, rgb, ident, mul, xform, model, perspective, lookAt };
SFXSpatialEngine.geometry = geometry;
SFXSpatialEngine.acquire = acquire;
window.SFXSpatialEngine = SFXSpatialEngine;
})();
