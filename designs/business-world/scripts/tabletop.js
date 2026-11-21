/* The tabletop kit's exports: window.SFXTabletop.
 *
 *   SFXTabletop.stl(type, { mmPerUnit, name })                     -> ASCII STL text of a catalog type at its home pose, millimetres, z up
 *   SFXTabletop.standee(canvas, type, catalog, { pxPerUnit, outline }) draws the type's front view on a base tab; the caller sizes the canvas
 *   SFXTabletop.save(fileName, textOrBlob, mime)                   downloads through an <a download>
 *
 * A type is a catalog type: parts packed as [mesh, at, size, color, options?] (a mix as [a, b, amount]) and a packed rig whose joints carry
 * parts of their own. The triangles are the engine's own shapes (SFXSpatialEngine.geometry) transformed by the engine's own part matrix
 * (SFXSpatialEngine.math.model), exactly as public/js/workbench-spatial.js draws them; a rig stands at its joints' home, where no joint moves
 * its parts. The scene is y up; an STL is z up, so (x, y, z) becomes (x, -z, y). Classic script, no markup built here. */
(function () {
	'use strict';
	const GL = window.SFXSpatialEngine, { model, xform, sub, cross, norm, blend } = GL.math;

	/* The parts of a type, repeats written out, each as { mesh, at, size, rotate, color, taper, apex }. */
	const expand = (list) => list.map((p) => (Array.isArray(p) ? { mesh: p[0], at: p[1], size: p[2], color: Array.isArray(p[3]) ? { mix: p[3] } : p[3], ...p[4] } : p))
		.flatMap((p) => Array.from({ length: p.repeat ? p.repeat.count : 1 }, (_, i) => (i ? { ...p, at: p.at.map((v, j) => v + p.repeat.step[j] * i) } : p)));
	const partsOf = (type) => [...type.parts, ...((type.rig && type.rig.joints) || []).flatMap((j) => j.parts)];
	const param = (p) => (p.mesh === 'cone' ? (p.taper || 0) : p.mesh === 'wedge' ? (p.apex == null ? 0.5 : p.apex) : 0);

	/* Every triangle of a type in scene space, with the part's colour reference: [[a, b, c], part]. Geometry is made once for each shape. */
	function triangles(type) {
		const shapes = new Map(), out = [];
		for (const p of expand(partsOf(type))) {
			const key = p.mesh + '|' + param(p);
			if (!shapes.has(key)) shapes.set(key, GL.geometry(p.mesh, param(p)).positions);
			const pos = shapes.get(key), m = model(p.at, p.size, p.rotate);
			for (let i = 0; i < pos.length; i += 9) out.push([[0, 3, 6].map((o) => xform(m, [pos[i + o], pos[i + o + 1], pos[i + o + 2]])), p]);
		}
		return out;
	}

	function stl(type, opts) {
		const k = opts.mmPerUnit, name = opts.name;
		const up = (v) => [v[0] * k, -v[2] * k, v[1] * k];
		const lines = ['solid ' + name];
		for (const [tri] of triangles(type)) {
			const [a, b, c] = tri.map(up), n = norm(cross(sub(b, a), sub(c, a)));
			lines.push('facet normal ' + n.join(' '), 'outer loop', ...[a, b, c].map((v) => 'vertex ' + v.join(' ')), 'endloop', 'endfacet');
		}
		lines.push('endsolid ' + name);
		return lines.join('\n') + '\n';
	}

	function standee(canvas, type, catalog, opts) {
		const px = opts.pxPerUnit, P = catalog.palette, tint = P[catalog.tints[0]];
		const color = (ref) => (typeof ref === 'string' ? (ref === 'tint' ? tint : P[ref]) : blend(color(ref.mix[0]), color(ref.mix[1]), ref.mix[2]));
		const css = (c, f) => 'rgb(' + c.map((v) => Math.round(Math.max(0, Math.min(1, v * f)) * 255)).join(',') + ')';
		const tris = triangles(type);
		const xs = tris.flatMap(([t]) => t.map((v) => v[0])), ys = tris.flatMap(([t]) => t.map((v) => v[1]));
		const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
		const tab = px * 0.25, margin = px * 0.1;
		const ctx = canvas.getContext('2d');
		const cx = canvas.width / 2, mx = (x0 + x1) / 2, footY = canvas.height - tab - margin;
		const at = (v) => [cx + (v[0] - mx) * px, footY - (v[1] - Math.min(y0, 0)) * px];
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		ctx.lineJoin = 'round';
		const edge = opts.outline;
		// The base tab below the feet: wider than the figure, in the tint, outlined.
		const half = Math.max((x1 - x0) / 2, 0.4) * px + margin;
		ctx.fillStyle = css(tint, 0.7);
		ctx.beginPath(); ctx.rect(cx - half, footY, half * 2, tab); ctx.fill();
		if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1, px * 0.02); ctx.stroke(); }
		// Far to near: the viewer stands at +z, so the smaller z is painted first.
		const depth = (t) => (t[0][2] + t[1][2] + t[2][2]) / 3;
		const lit = norm([0.3, 0.6, 1]);
		for (const [tri, p] of tris.slice().sort((a, b) => depth(a[0]) - depth(b[0]))) {
			const n = norm(cross(sub(tri[1], tri[0]), sub(tri[2], tri[0])));
			if (n[2] < 0) continue;
			const shade = 0.65 + 0.35 * Math.max(0, n[0] * lit[0] + n[1] * lit[1] + n[2] * lit[2]);
			const [a, b, c] = tri.map(at);
			ctx.fillStyle = css(color(p.color), shade);
			ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); ctx.fill();
			if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = Math.max(0.5, px * 0.008); ctx.stroke(); }
		}
	}

	function save(fileName, data, mime) {
		const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
		const url = URL.createObjectURL(blob), a = document.createElement('a');
		a.href = url; a.download = fileName;
		document.body.appendChild(a); a.click(); a.remove();
		window.setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	window.SFXTabletop = { stl, standee, save };
})();
