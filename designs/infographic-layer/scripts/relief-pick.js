/* A relief is picked on the drawing the scene engine just painted. Its board, paper and center
 * can all have the same projected center. Intersect the pointer with each drawn face and use
 * the nearest painted pixel, with the same crop and joint transform used by the painter. */
(() => {
'use strict';
const Engine = window.SFXSpatialEngine;
const { scene, types } = JSON.parse(document.querySelector('script[data-sl-data]').textContent);
const { hover, hot } = JSON.parse(document.querySelector('script[data-ig-data]').textContent);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const owners = new Map();
for (const thing of scene.things) {
	const type = types[thing.object];
	for (const part of [...type.parts, ...type.rig.joints.flatMap((joint) => joint.parts)]) {
		if (part.drawing) owners.set(part.drawing, thing.id);
	}
}

// Solve for the point on the unit face whose perspective projection is (x, y) in clip space.
function onFace(m, x, y) {
	const a = m[0] - x * m[3], b = m[4] - x * m[7], c = x * m[15] - m[12];
	const d = m[1] - y * m[3], e = m[5] - y * m[7], f = y * m[15] - m[13];
	const det = a * e - b * d;
	if (!det) return null;
	const u = (c * e - b * f) / det, v = (a * f - c * d) / det;
	const depth = m[3] * u + m[7] * v + m[15];
	return depth > 0 && Math.abs(u) <= 0.5 && Math.abs(v) <= 0.5 ? { u: u + 0.5, v: 0.5 - v, depth } : null;
}

// The same halo that Flat applies to a group, in drawing units. Enlarge the crop so light
// can spill over its edge without scaling the original ink or changing its hit target.
function withHalo(piece, halo) {
	const { image, box, crop } = piece;
	const scaleX = image.width / ((crop[2] - crop[0]) * box[2]);
	const scaleY = image.height / ((crop[3] - crop[1]) * box[3]);
	const blur = halo.blur * Math.min(scaleX, scaleY), pad = Math.ceil(3 * blur);
	const canvas = document.createElement('canvas');
	canvas.width = image.width + 2 * pad;
	canvas.height = image.height + 2 * pad;
	const ctx = canvas.getContext('2d');
	ctx.filter = `drop-shadow(0 0 ${blur}px color-mix(in srgb,${hot || hover.color} ${100 * halo.opacity}%,transparent))`;
	ctx.drawImage(image, pad, pad);
	const dx = pad / (box[2] * scaleX), dy = pad / (box[3] * scaleY);
	return { box, image: canvas, crop: [crop[0] - dx, crop[1] - dy, crop[2] + dx, crop[3] + dy] };
}

// Keep the SVG renderer’s curves, caps, paint and units. Only the offset of each dashed
// path changes, by its own period, just as it does in the Flat hover animation.
function dashedDrawing(piece) {
	if (!piece.svg?.includes('stroke-dasharray=')) return null;
	const svg = new DOMParser().parseFromString(piece.svg, 'image/svg+xml').documentElement;
	const paths = [...svg.querySelectorAll('[data-ig-link] [data-ig-body] path[stroke-dasharray]')].map(path => {
		const dash = path.getAttribute('stroke-dasharray').trim().split(/[\s,]+/).map(Number);
		return { path, period: dash.reduce((sum, length) => sum + length, 0) };
	}).filter(x => x.period > 0);
	return paths.length ? { svg, paths } : null;
}

async function dashFrame(drawing, phase, box) {
	for (const { path, period } of drawing.paths) path.setAttribute('stroke-dashoffset', String(-period * phase));
	const bytes = new XMLSerializer().serializeToString(drawing.svg);
	const url = URL.createObjectURL(new Blob([bytes], { type: 'image/svg+xml' }));
	const image = new Image();
	try {
		image.src = url;
		await image.decode();
		return withHalo({ image, box, crop: [0, 0, 1, 1] }, hover.link);
	} finally { URL.revokeObjectURL(url); }
}

window.SFXSpatialEngine = class extends Engine {
	hoverMesh(key, piece) {
		this.hoverPieces ??= new Map();
		let entry = this.hoverPieces.get(key);
		if (!entry) {
			const link = piece.svg?.includes('<g data-ig-link="');
			const drawing = link && dashedDrawing(piece);
			const first = key + '/hover/0';
			this.pieces.set(first, withHalo(piece, link ? hover.link : hover.thing));
			entry = { drawing, first, last: first, loading: false };
			this.hoverPieces.set(key, entry);
		}
		if (!entry.drawing || reducedMotion.matches) return this.mesh('drawing', entry.first);
		const count = Math.ceil(Math.max(...entry.drawing.paths.map(p => p.period)));
		const phase = ((performance.now() - this.hoverStart) / (1000 * hover.marchSeconds)) % 1;
		const frame = Math.floor(phase * count), name = key + '/hover/' + frame;
		if (this.pieces.has(name)) entry.last = name;
		else if (!entry.loading) {
			entry.loading = true;
			dashFrame(entry.drawing, frame / count, piece.box).then(drawn => {
				this.pieces.set(name, drawn);
				entry.last = name;
			}).catch(err => { entry.drawing = null; console.error(err); }).finally(() => { entry.loading = false; });
		}
		this.request();
		return this.mesh('drawing', entry.last);
	}
	// The plate look already paints its cast shadows. Skip the shadow samples on that artwork.
	frameLight(program) {
		super.frameLight(program);
		if (program === this.relief && this.solidLight.drawing.shadow === 0) this.gl.uniform1f(program.uShadowOn, 0);
	}
	render() {
		if (this.lastHot !== this.hot) { this.lastHot = this.hot; this.hoverStart = performance.now(); }
		this.pickFaces = [];
		super.render();
	}
	draw(kind, matrix, color, emission, alpha, dim, hot, more) {
		const key = this.meshes.get(kind)?.drawing, piece = key && this.pieces.get(key);
		const owner = piece && owners.get(key.split('\u0001')[0]);
		const visible = piece && more?.drawn !== 0 && (alpha === undefined || alpha > 0);
		if (visible) {
			// Printed words can change a texture's key. The original drawing still owns the face.
			const face = this.pieceMatrix(matrix, piece.crop, 0.5);
			this.pickFaces.push({ owner, piece, clip: Engine.math.mul(this.vp, face) });
		}
		const painted = piece && this.pbr && this.solidLight.drawing.shadow === 0;
		const fade = hot ? 1 : dim;
		const count = painted ? this.reliefs.length : 0;
		const mesh = hot && visible ? this.hoverMesh(key, piece) : kind;
		super.draw(mesh, matrix, color, emission, alpha, piece ? (painted ? 1 : fade) : dim, piece ? 0 : hot, more);
		// On opaque paper a dimmed plate retains its surface. Fade its ink toward the paper
		// so the dark rim and shadow underneath cannot bleed through the white dish.
		if (painted && this.reliefs.length > count) this.reliefs[count].fade = fade ?? 1;
	}
	pick(items, x, y) {
		if (!this.pickFaces?.length) return super.pick(items, x, y);
		const clipX = 2 * x / this.width - 1, clipY = 1 - 2 * y / this.height;
		const hits = [];
		for (const face of this.pickFaces) {
			const hit = onFace(face.clip, clipX, clipY);
			if (hit) hits.push({ ...hit, face });
		}
		hits.sort((a, b) => a.depth - b.depth);
		for (const { u, v, face } of hits) {
			const image = face.piece.image;
			const px = Math.min(image.width - 1, Math.floor(u * image.width));
			const py = Math.min(image.height - 1, Math.floor(v * image.height));
			if (image.getContext('2d').getImageData(px, py, 1, 1).data[3]) return face.owner;
		}
		return null;
	}
};
})();
