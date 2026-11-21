/* The tabletop and cast pages' controller (classic script). Usage: loaded by screens/tabletop.html and screens/cast.html after
 * world-data-<page>.js; it switches on SFXBusinessWorld.page. Tabletop: draws each standee at its print size, wires Download STL and
 * Print. Cast: runs a turntable in each character's card, wires its action buttons, and keeps only the visible turntables alive. */
(function () {
	'use strict';
	const W = window.SFXBusinessWorld;
	if (!W) return;
	const all = (sel) => Array.from(document.querySelectorAll(sel));

	function tabletop() {
		const T = W.tabletop, P = T.print, types = W.catalog.types;
		const dpr = window.devicePixelRatio || 1;
		const drawStandees = () => {
			for (const c of all('canvas[data-bw-standee]')) {
				const box = c.getBoundingClientRect();
				if (!box.width) continue;
				c.width = Math.round(box.width * dpr);
				c.height = Math.round(box.height * dpr);
				const pxPerMm = c.width / P.standeeMm[0];
				window.SFXTabletop.standee(c, types[c.dataset.bwType], W.catalog, { pxPerUnit: pxPerMm * P.mmPerUnit, outline: true });
			}
		};
		drawStandees();
		window.addEventListener('beforeprint', drawStandees);
		window.addEventListener('resize', drawStandees);
		for (const b of all('button[data-bw-stl]')) {
			b.addEventListener('click', () => {
				const id = b.dataset.bwStl;
				const text = window.SFXTabletop.stl(types[b.dataset.bwType], { mmPerUnit: P.mmPerUnit, name: id });
				window.SFXTabletop.save(id + '.stl', text, 'model/stl');
			});
		}
		for (const b of all('button[data-bw-print]')) b.addEventListener('click', () => window.print());
	}

	function cast() {
		const solos = new Map();
		const start = (canvas) => {
			// The canvas is its own host: the turntable draws at the canvas's own size, not the card's.
			solos.set(canvas, window.SFXEpisodeStage.solo(canvas, canvas, W.catalog, canvas.dataset.bwSolo, { onManual: () => {} }));
		};
		const end = (canvas) => {
			const s = solos.get(canvas);
			if (s) { s.stop(); solos.delete(canvas); }
		};
		const seen = new IntersectionObserver((entries) => {
			for (const e of entries) {
				if (e.isIntersecting) { if (!solos.has(e.target)) start(e.target); } else end(e.target);
			}
		});
		for (const c of all('canvas[data-bw-solo]')) seen.observe(c);
		for (const b of all('[data-bw-actions] button[data-bw-action]')) {
			b.addEventListener('click', () => {
				const card = b.closest('[data-bw-char]');
				const canvas = card && card.querySelector('canvas[data-bw-solo]');
				const s = canvas && solos.get(canvas);
				if (s) s.play(b.dataset.bwAction);
			});
		}
	}

	if (W.page === 'tabletop') tabletop();
	else if (W.page === 'cast') cast();
})();
