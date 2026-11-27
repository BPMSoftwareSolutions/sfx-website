/* A relief is picked on the drawing the scene engine just painted. Its board, paper and center
 * can all have the same projected center. Intersect the pointer with each drawn face and use
 * the nearest painted pixel, with the same crop and joint transform used by the painter. */
(() => {
'use strict';
const Engine = window.SFXSpatialEngine;
const { scene, types } = JSON.parse(document.querySelector('script[data-sl-data]').textContent);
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

window.SFXSpatialEngine = class extends Engine {
	// The plate look already paints its cast shadows. Skip the shadow samples on that artwork.
	frameLight(program) {
		super.frameLight(program);
		if (program === this.relief && this.solidLight.drawing.shadow === 0) this.gl.uniform1f(program.uShadowOn, 0);
	}
	render() {
		this.pickFaces = [];
		super.render();
	}
	draw(kind, matrix, color, emission, alpha, dim, hot, more) {
		const key = this.meshes.get(kind)?.drawing, piece = key && this.pieces.get(key);
		if (piece && more?.drawn !== 0 && (alpha === undefined || alpha > 0)) {
			// Printed words can change a texture's key. The original drawing still owns the face.
			const owner = owners.get(key.split('\u0001')[0]);
			const face = this.pieceMatrix(matrix, piece.crop, 0.5);
			this.pickFaces.push({ owner, piece, clip: Engine.math.mul(this.vp, face) });
		}
		const painted = piece && this.pbr && this.solidLight.drawing.shadow === 0;
		const fade = hot ? 1 : dim;
		const count = painted ? this.reliefs.length : 0;
		super.draw(kind, matrix, color, emission, alpha, piece ? (painted ? 1 : fade) : dim, hot, more);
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
