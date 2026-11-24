// @ts-check
/**
 * The painted sketches the change-at-scale poster's sectors stand on, written as PhotoCraft recipes (data/recipes/<id>.json, the layer's artwork set):
 * an engineer's sketchbook crossed with editorial painting, on warm paper. Each scene is composed here from the layer's painting motifs, each with one
 * job: paint-paper the sheet, paint-gouache the people, rooms and furniture (opaque, dry-brushed), paint-graphite every contour, hatch and construction
 * line (drawn twice a hair apart), and paint-pastel the one cobalt stroke the eye follows: the work that must keep running. Shapes of one color share
 * one gouache call, and all of a scene's contours share a graphite call or two, so each recipe stays within the recipe contract's commands. No text is
 * painted: words are always the renderer's. scripts/art.mjs then makes each one and retains it by digest.
 *
 *   node designs/infographic-layer/scripts/sketches.mjs                write every scene's recipe into data/recipes
 *   node designs/infographic-layer/scripts/sketches.mjs <dir>          write them into <dir> instead, as drafts (art.mjs <dir>/<id>.json --preview <out>)
 */
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN } from './layer.mjs';

/** @typedef {[number, number]} Pt */
/** @param {...any} subpaths */
const P = (...subpaths) => ({ subpaths });
/** @param {Pt[]} pts @param {boolean} [closed] */
const poly = (pts, closed = true) => ({ closed, knots: pts });
/** An ellipse as four smooth bezier knots. @param {number} cx @param {number} cy @param {number} rx @param {number} ry */
const oval = (cx, cy, rx, ry) => {
  const k = 0.552, r = (/** @type {number} */ v) => Math.round(v * 10) / 10;
  return { closed: true, knots: [
    { anchor: [cx, cy - ry], in: [r(cx - rx * k), cy - ry], out: [r(cx + rx * k), cy - ry] },
    { anchor: [cx + rx, cy], in: [cx + rx, r(cy - ry * k)], out: [cx + rx, r(cy + ry * k)] },
    { anchor: [cx, cy + ry], in: [r(cx + rx * k), cy + ry], out: [r(cx - rx * k), cy + ry] },
    { anchor: [cx - rx, cy], in: [cx - rx, r(cy + ry * k)], out: [cx - rx, r(cy - ry * k)] }] };
};
/** A smooth open stroke through points, each knot's handles a third of the way to its neighbours. @param {Pt[]} pts */
const curve = (pts) => ({ closed: false, knots: pts.map((p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = (b[0] - a[0]) / 6, dy = (b[1] - a[1]) / 6;
  return { anchor: p, in: [Math.round(p[0] - dx), Math.round(p[1] - dy)], out: [Math.round(p[0] + dx), Math.round(p[1] + dy)] };
}) });
/** Parallel hatching strokes across a band. @param {number} x0 @param {number} x1 @param {number} step @param {number} yTop @param {number} yBottom @param {number} lean */
const hatch = (x0, x1, step, yTop, yBottom, lean) => { const out = []; for (let x = x0; x < x1; x += step) out.push(poly([[x, yBottom], [x + lean, yTop]], false)); return out; };

const paper = (/** @type {number} */ seed) => ({ motif: 'paint-paper', with: { seed } });
const gouache = (/** @type {any} */ path, /** @type {string} */ color, /** @type {number} */ seed, extra = {}) => ({ motif: 'paint-gouache', with: { path, color, seed, ...extra } });
const graphite = (/** @type {any} */ path, /** @type {number} */ seed, extra = {}) => ({ motif: 'paint-graphite', with: { path, seed, ...extra } });
const pastel = (/** @type {any} */ path, /** @type {string} */ color, /** @type {number} */ seed, extra = {}) => ({ motif: 'paint-pastel', with: { path, color, seed, ...extra } });

const W = 1380, H = 480, GROUND = '#F3EBDD', COBALT = '#2D5BD7', SKIN = '#5C4C46';

/** The scenes: id, what it shows, and its strokes in the order they are laid. @type {{ id: string, description: string, ops: any[] }[]} */
const scenes = [
  {
    id: 'sketch-airport-desk',
    description: 'An airport service desk painted on warm paper: a traveler takes the right document from an agent, the next waits, a departure board glows; a cobalt pastel stroke carries the work on.',
    ops: [
      paper(11),
      gouache(P(poly([[18, 26], [1362, 16], [1372, 286], [10, 302]])), '#BCC8D4', 21, { opacity: 0.42, rough: 36 }),
      gouache(P(poly([[70, 50], [560, 46], [556, 246], [74, 250]])), '#D7E3EE', 22, { opacity: 0.85, streak: 90 }),
      gouache(P(poly([[190, 152], [440, 140], [474, 147], [440, 158], [195, 164]]), poly([[300, 152], [352, 151], [300, 196], [272, 196]]), poly([[196, 154], [178, 118], [200, 118], [222, 151]])), '#7F93AD', 23, { rough: 22 }),
      gouache(P(poly([[860, 50], [1300, 46], [1304, 194], [858, 198]])), '#1F2B45', 25),
      gouache(P(...[76, 106, 136, 166].flatMap((y) => [[884, 962], [984, 1164], [1188, 1274]].map(([a, b]) => poly([[a, y], [b, y], [b, y + 12], [a, y + 12]])))), '#F0A43A', 26, { rough: 16, drag: 5 }),
      gouache(P(oval(1250, 220, 26, 31), oval(730, 192, 32, 38), oval(315, 200, 30, 36)), SKIN, 27, { rough: 8 }),
      gouache(P(poly([[1210, 262], [1290, 262], [1306, 292], [1296, 424], [1210, 424], [1196, 292]])), '#5B6B86', 28, { streak: 90 }),
      gouache(P(poly([[650, 238], [810, 238], [830, 274], [836, 312], [624, 312], [630, 274]])), '#2F5E6E', 30, { streak: 90 }),
      gouache(P(poly([[400, 282], [1150, 282], [1170, 310], [380, 310]])), '#E2B479', 31),
      gouache(P(poly([[380, 310], [1170, 310], [1170, 420], [380, 420]])), '#C8894A', 32),
      gouache(P(poly([[360, 420], [1190, 420], [1230, 446], [330, 446]]), poly([[216, 444], [410, 444], [430, 460], [200, 460]])), '#8C6A4E', 33, { opacity: 0.32, rough: 28 }),
      gouache(P(poly([[190, 372], [245, 372], [245, 444], [190, 444]])), '#8A6A48', 34),
      gouache(P(poly([[260, 244], [370, 244], [392, 284], [380, 432], [268, 432], [250, 284]]), poly([[370, 258], [436, 272], [432, 288], [366, 278]])), '#3E6B4F', 37, { streak: 80 }),
      gouache(P(poly([[420, 252], [488, 246], [492, 282], [424, 288]])), '#FBF7EE', 40, { rough: 8, opacity: 1, drag: 3 }),
      graphite(P(poly([[70, 50], [560, 50], [560, 250], [70, 250]]), poly([[233, 50], [233, 250]], false), poly([[396, 50], [396, 250]], false),
        poly([[380, 310], [400, 282], [1150, 282], [1170, 310], [1170, 420], [380, 420]]), poly([[380, 310], [1170, 310]], false), poly([[640, 310], [640, 420]], false), poly([[900, 310], [900, 420]], false),
        poly([[205, 372], [205, 356], [230, 356], [230, 372]], false), oval(315, 200, 30, 36), poly([[260, 244], [370, 244], [392, 284], [380, 432], [268, 432], [250, 284]]),
        oval(730, 192, 32, 38), poly([[624, 312], [630, 274], [650, 238], [810, 238], [830, 274], [836, 312]], false),
        poly([[420, 252], [488, 246], [492, 282], [424, 288]]), poly([[430, 262], [478, 258]], false), poly([[432, 272], [470, 269]], false)), 41, { width: 2.2 }),
      graphite(P(poly([[292, 432], [290, 466]], false), poly([[350, 432], [352, 466]], false)), 38, { width: 4 }),
      graphite(P(...hatch(396, 1160, 34, 314, 416, 16), ...hatch(1198, 1300, 16, 384, 422, 10), poly([[740, 236], [120, 476]], false), poly([[740, 236], [1360, 470]], false)), 45, { width: 1.3, opacity: 0.4 }),
      pastel(P({ closed: false, knots: [{ anchor: [458, 270], out: [420, 300] }, { anchor: [402, 440], in: [392, 370], out: [420, 470] }, { anchor: [960, 458], in: [760, 470], out: [1100, 450] }, { anchor: [1392, 436], in: [1300, 440] }] }), COBALT, 43, { width: 20 })
    ]
  },
  {
    id: 'sketch-workplace',
    description: 'A workplace painted on warm paper: an employee at a desk reads the message they need while a colleague brings the next task; a cobalt pastel stroke runs from the screen and on.',
    ops: [
      paper(12),
      gouache(P(poly([[14, 20], [1366, 12], [1370, 296], [8, 306]])), '#C6D2CB', 51, { opacity: 0.4, rough: 36 }),
      gouache(P(poly([[60, 40], [420, 36], [424, 290], [64, 294]])), '#F4E3B8', 52, { opacity: 0.8, streak: 90 }),
      gouache(P(poly([[1120, 60], [1330, 60], [1330, 290], [1120, 290]])), '#8C6A4E', 53, { opacity: 0.85 }),
      gouache(P(...[[1134, 74, 60], [1200, 74, 50], [1258, 74, 58], [1134, 156, 44], [1186, 156, 70], [1264, 156, 52], [1134, 230, 66], [1208, 230, 48], [1264, 230, 54]].map(([x, y, w]) => poly([[x, y], [x + w - 6, y], [x + w - 6, y + 56], [x, y + 56]]))), '#B5523B', 54, { opacity: 0.75, rough: 8, streak: 90 }),
      gouache(P(oval(160, 300, 44, 30), oval(196, 262, 34, 46), oval(128, 268, 30, 40), oval(170, 230, 26, 34)), '#5E8A5A', 55, { rough: 28 }),
      gouache(P(poly([[132, 318], [208, 318], [198, 404], [142, 404]])), '#C8894A', 56),
      gouache(P(oval(640, 186, 30, 36), oval(1000, 168, 28, 34)), SKIN, 57, { rough: 8 }),
      gouache(P(poly([[588, 232], [692, 232], [714, 276], [720, 318], [566, 318], [572, 276]])), '#34566E', 58, { streak: 90 }),
      gouache(P(poly([[958, 208], [1042, 208], [1058, 244], [1052, 424], [966, 424], [944, 244]])), '#6A7F5A', 59, { streak: 90 }),
      gouache(P(poly([[260, 300], [1100, 300], [1120, 324], [240, 324]])), '#D9A766', 60),
      gouache(P(poly([[728, 214], [868, 208], [872, 296], [732, 300]])), '#2B3444', 61, { rough: 16 }),
      gouache(P(poly([[748, 228], [850, 224], [852, 280], [750, 284]])), '#F4F1E6', 62, { rough: 8, drag: 3, opacity: 1 }),
      gouache(P(poly([[236, 324], [1124, 324], [1160, 350], [200, 350]]), poly([[930, 424], [1080, 424], [1100, 442], [910, 442]])), '#8C6A4E', 63, { opacity: 0.3, rough: 28 }),
      graphite(P(poly([[260, 300], [1100, 300], [1120, 324], [240, 324]]), poly([[280, 324], [282, 452]], false), poly([[1080, 324], [1078, 452]], false),
        poly([[728, 214], [868, 208], [872, 296], [732, 300]]), poly([[700, 300], [900, 300]], false),
        poly([[748, 228], [850, 224], [852, 280], [750, 284]]), poly([[748, 228], [800, 258], [850, 224]], false),
        oval(640, 186, 30, 36), poly([[566, 318], [572, 276], [588, 232], [692, 232], [714, 276], [720, 318]], false),
        oval(1000, 168, 28, 34), poly([[958, 208], [1042, 208], [1058, 244], [1052, 424], [966, 424], [944, 244]]),
        poly([[1040, 250], [1092, 236], [1100, 286], [1048, 300]]), poly([[60, 40], [420, 36], [424, 290], [64, 294]]), poly([[240, 36], [242, 292]], false),
        poly([[132, 318], [208, 318], [198, 404], [142, 404]]), poly([[640, 0], [640, 92]], false), poly([[600, 92], [680, 92], [664, 120], [616, 120]])), 64, { width: 2.2 }),
      graphite(P(poly([[980, 424], [978, 462]], false), poly([[1034, 424], [1036, 462]], false)), 65, { width: 4 }),
      graphite(P(...hatch(262, 1100, 40, 328, 348, 14), ...hatch(70, 410, 34, 60, 280, 30)), 66, { width: 1.2, opacity: 0.35 }),
      pastel(P(curve([[800, 258], [760, 340], [700, 420], [900, 456], [1180, 446], [1392, 430]])), COBALT, 67, { width: 20 })
    ]
  },
  {
    id: 'sketch-operations-room',
    description: 'An operations room painted on warm paper: an operator completes an authorized task at the console while one screen in the wall shows a degraded subsystem; a cobalt pastel stroke carries the task on.',
    ops: [
      paper(13),
      gouache(P(poly([[16, 14], [1364, 10], [1372, 330], [10, 336]])), '#B9BFCB', 71, { opacity: 0.45, rough: 36 }),
      gouache(P(...[[300, 30], [575, 30], [850, 30], [300, 150], [575, 150]].map(([x, y]) => poly([[x, y], [x + 250, y], [x + 250, y + 100], [x, y + 100]]))), '#1F2B45', 72, { rough: 8 }),
      gouache(P(poly([[850, 150], [1100, 150], [1100, 250], [850, 250]])), '#6E4A1C', 73, { rough: 8 }),
      pastel(P(curve([[318, 100], [370, 70], [420, 88], [470, 56], [530, 72]]), curve([[593, 90], [640, 60], [690, 84], [740, 50], [806, 66]]), curve([[868, 96], [920, 80], [970, 64], [1020, 76], [1082, 52]]),
        curve([[318, 214], [380, 196], [430, 208], [480, 180], [530, 196]]), curve([[593, 220], [650, 190], [700, 206], [750, 186], [806, 192]])), '#6FD0C9', 74, { width: 5, opacity: 0.85 }),
      pastel(P(curve([[868, 220], [900, 176], [930, 226], [962, 170], [996, 230], [1030, 178], [1082, 214]])), '#F08A24', 75, { width: 8 }),
      gouache(P(oval(690, 266, 32, 36), oval(1240, 188, 28, 34)), SKIN, 76, { rough: 8 }),
      gouache(P(poly([[628, 302], [752, 302], [774, 344], [606, 344]])), '#2F5E6E', 77, { streak: 90 }),
      gouache(P(poly([[1196, 228], [1284, 228], [1302, 262], [1294, 430], [1200, 430], [1184, 262]])), '#5B6B86', 78, { streak: 90 }),
      gouache(P({ closed: true, knots: [[180, 330], { anchor: [690, 352], in: [420, 352], out: [960, 352] }, [1200, 330], [1210, 360], { anchor: [690, 388], in: [960, 388], out: [420, 388] }, [170, 360]] }), '#7A8494', 79),
      gouache(P({ closed: true, knots: [[170, 360], { anchor: [690, 388], in: [420, 388], out: [960, 388] }, [1210, 360], [1214, 444], { anchor: [690, 466], in: [960, 466], out: [420, 466] }, [166, 444]] }), '#4A5563', 80),
      gouache(P(poly([[560, 344], [640, 340], [642, 372], [562, 376]]), poly([[740, 340], [820, 344], [818, 376], [738, 372]])), '#9FD3D9', 81, { rough: 12, drag: 3 }),
      graphite(P(...[[300, 30], [575, 30], [850, 30], [300, 150], [575, 150], [850, 150]].map(([x, y]) => poly([[x, y], [x + 250, y], [x + 250, y + 100], [x, y + 100]])),
        oval(690, 266, 32, 36), poly([[606, 344], [628, 302], [752, 302], [774, 344]], false),
        oval(1240, 188, 28, 34), poly([[1196, 228], [1284, 228], [1302, 262], [1294, 430], [1200, 430], [1184, 262]]),
        { closed: false, knots: [[180, 330], { anchor: [690, 352], in: [420, 352], out: [960, 352] }, [1200, 330]] },
        { closed: false, knots: [[170, 360], { anchor: [690, 388], in: [420, 388], out: [960, 388] }, [1210, 360]] },
        poly([[560, 344], [640, 340], [642, 372], [562, 376]]), poly([[740, 340], [820, 344], [818, 376], [738, 372]])), 82, { width: 2.2 }),
      graphite(P(poly([[1220, 430], [1218, 466]], false), poly([[1278, 430], [1280, 466]], false)), 83, { width: 4 }),
      graphite(P(...hatch(190, 1200, 36, 396, 440, 14), poly([[690, 250], [40, 476]], false), poly([[690, 250], [1360, 476]], false)), 84, { width: 1.2, opacity: 0.35 }),
      pastel(P(curve([[690, 372], [640, 420], [760, 458], [1060, 452], [1392, 432]])), COBALT, 85, { width: 20 })
    ]
  },
  {
    id: 'sketch-store-closing',
    description: 'A store at closing painted on warm paper: a clerk at the counter sends the day\'s settlement batch from the terminal while the last customer leaves by the lit door; a cobalt pastel stroke carries the batch on.',
    ops: [
      paper(14),
      gouache(P(poly([[16, 16], [1364, 10], [1372, 326], [10, 334]])), '#D8CDBC', 91, { opacity: 0.42, rough: 36 }),
      gouache(P(poly([[56, 40], [300, 36], [304, 292], [60, 296]])), '#F3D9A4', 92, { opacity: 0.85, streak: 90 }),
      gouache(P(poly([[96, 60], [262, 58], [264, 180], [98, 182]])), '#F8ECCB', 93, { opacity: 0.8, rough: 10 }),
      gouache(P(poly([[980, 54], [1340, 50], [1342, 80], [982, 84]]), poly([[980, 164], [1340, 160], [1342, 190], [982, 194]]), poly([[980, 274], [1340, 270], [1342, 300], [982, 304]])), '#8C6A4E', 94, { opacity: 0.85 }),
      gouache(P(...[[996, 20, 44], [1050, 24, 36], [1096, 18, 48], [1154, 26, 40], [1204, 20, 52], [1266, 24, 44]].map(([x, y, w]) => poly([[x, y], [x + w, y], [x + w, 54], [x, 54]]))), '#B5523B', 95, { opacity: 0.75, rough: 8, streak: 90 }),
      gouache(P(...[[996, 124, 52], [1058, 118, 40], [1108, 126, 46], [1164, 120, 56], [1230, 124, 42], [1282, 118, 50]].map(([x, y, w]) => poly([[x, y], [x + w, y], [x + w, 164], [x, 164]]))), '#3E7B5A', 96, { opacity: 0.75, rough: 8, streak: 90 }),
      gouache(P(...[[996, 232, 46], [1052, 226, 54], [1116, 234, 40], [1166, 228, 50], [1226, 232, 44], [1280, 226, 52]].map(([x, y, w]) => poly([[x, y], [x + w, y], [x + w, 274], [x, 274]]))), '#2F5E9E', 97, { opacity: 0.72, rough: 8, streak: 90 }),
      gouache(P(oval(640, 186, 30, 36), oval(180, 196, 28, 34)), SKIN, 98, { rough: 8 }),
      gouache(P(poly([[588, 230], [692, 230], [714, 272], [720, 300], [566, 300], [572, 272]])), '#3E6B4F', 99, { streak: 90 }),
      gouache(P(poly([[140, 234], [222, 234], [238, 268], [232, 436], [146, 436], [128, 268]])), '#5B6B86', 100, { streak: 90 }),
      gouache(P(poly([[226, 300], [286, 292], [290, 350], [230, 356]])), '#C8894A', 101, { rough: 8 }),
      gouache(P(poly([[380, 282], [1060, 282], [1080, 310], [360, 310]])), '#E2B479', 102),
      gouache(P(poly([[360, 310], [1080, 310], [1080, 420], [360, 420]])), '#C8894A', 103),
      gouache(P(poly([[560, 212], [680, 208], [684, 284], [564, 288]])), '#2B3444', 104, { rough: 16 }),
      gouache(P(poly([[576, 224], [666, 220], [668, 268], [578, 272]])), '#F4F1E6', 105, { rough: 8, drag: 3, opacity: 1 }),
      gouache(P(poly([[760, 256], [860, 252], [862, 286], [762, 290]]), poly([[772, 246], [848, 243], [850, 256], [774, 259]]), poly([[784, 236], [836, 234], [838, 246], [786, 248]])), '#FBF7EE', 106, { rough: 8, opacity: 1, drag: 3 }),
      gouache(P(poly([[900, 262], [940, 260], [942, 286], [902, 288]])), '#1F2B45', 107, { rough: 8 }),
      gouache(P(poly([[340, 420], [1100, 420], [1140, 446], [300, 446]]), poly([[110, 440], [262, 440], [280, 458], [96, 458]])), '#8C6A4E', 108, { opacity: 0.32, rough: 28 }),
      graphite(P(poly([[56, 40], [300, 36], [304, 292], [60, 296]]), poly([[180, 36], [182, 294]], false), poly([[96, 60], [262, 58], [264, 180], [98, 182]]),
        poly([[360, 310], [380, 282], [1060, 282], [1080, 310], [1080, 420], [360, 420]]), poly([[360, 310], [1080, 310]], false), poly([[600, 310], [600, 420]], false), poly([[840, 310], [840, 420]], false),
        poly([[560, 212], [680, 208], [684, 284], [564, 288]]), poly([[576, 224], [666, 220], [668, 268], [578, 272]]), poly([[588, 240], [654, 238]], false), poly([[590, 252], [640, 250]], false),
        oval(640, 186, 30, 36), poly([[566, 300], [572, 272], [588, 230], [692, 230], [714, 272], [720, 300]], false),
        oval(180, 196, 28, 34), poly([[140, 234], [222, 234], [238, 268], [232, 436], [146, 436], [128, 268]]), poly([[226, 300], [286, 292], [290, 350], [230, 356]]),
        poly([[760, 256], [860, 252], [862, 286], [762, 290]]), poly([[772, 246], [848, 243]], false), poly([[784, 236], [836, 234]], false), poly([[900, 262], [940, 260], [942, 286], [902, 288]]),
        poly([[980, 54], [1340, 50], [1342, 80], [982, 84]]), poly([[980, 164], [1340, 160], [1342, 190], [982, 194]]), poly([[980, 274], [1340, 270], [1342, 300], [982, 304]])), 109, { width: 2.2 }),
      graphite(P(poly([[166, 436], [164, 468]], false), poly([[212, 436], [214, 468]], false)), 110, { width: 4 }),
      graphite(P(...hatch(376, 1070, 36, 314, 416, 16), ...hatch(70, 290, 30, 60, 280, 26), poly([[620, 246], [40, 476]], false), poly([[620, 246], [1360, 476]], false)), 111, { width: 1.3, opacity: 0.4 }),
      pastel(P(curve([[650, 262], [700, 334], [820, 404], [1100, 452], [1392, 430]])), COBALT, 112, { width: 20 })
    ]
  }
];

/**
 * The tiles a situation's controls stand beside (designs/workspace-layer: each input of the retail settlement workspace has one): the same sketchbook,
 * square, one object each, the cobalt stroke saying what the control moves. Painted at 320 × 320 and shown at 64, so each is one shape the eye reads.
 * @type {{ id: string, description: string, ops: any[] }[]}
 */
const T = 320;
const tiles = [
  {
    id: 'sketch-tile-stores',
    description: 'Three shop fronts on warm paper, awnings in three colors, a cobalt stroke along the street: the stores that settle at closing.',
    ops: [
      paper(21),
      gouache(P(poly([[24, 128], [110, 128], [110, 262], [24, 262]]), poly([[118, 128], [204, 128], [204, 262], [118, 262]]), poly([[212, 128], [298, 128], [298, 262], [212, 262]])), '#D7C6A8', 121, { streak: 90 }),
      gouache(P(poly([[18, 104], [116, 104], [110, 134], [24, 134]])), '#B5523B', 122, { rough: 10 }),
      gouache(P(poly([[112, 104], [210, 104], [204, 134], [118, 134]])), '#3E7B5A', 123, { rough: 10 }),
      gouache(P(poly([[206, 104], [304, 104], [298, 134], [212, 134]])), '#2F5E9E', 124, { rough: 10 }),
      gouache(P(poly([[36, 150], [96, 150], [96, 200], [36, 200]]), poly([[130, 150], [190, 150], [190, 200], [130, 200]]), poly([[224, 150], [284, 150], [284, 200], [224, 200]])), '#F8ECCB', 125, { opacity: 0.9, rough: 8 }),
      gouache(P(poly([[54, 214], [78, 214], [78, 262], [54, 262]]), poly([[148, 214], [172, 214], [172, 262], [148, 262]]), poly([[242, 214], [266, 214], [266, 262], [242, 262]])), '#8C6A4E', 126),
      graphite(P(poly([[24, 128], [110, 128], [110, 262], [24, 262]]), poly([[118, 128], [204, 128], [204, 262], [118, 262]]), poly([[212, 128], [298, 128], [298, 262], [212, 262]]),
        poly([[18, 104], [116, 104], [110, 134], [24, 134]]), poly([[112, 104], [210, 104], [204, 134], [118, 134]]), poly([[206, 104], [304, 104], [298, 134], [212, 134]]),
        poly([[36, 150], [96, 150], [96, 200], [36, 200]]), poly([[130, 150], [190, 150], [190, 200], [130, 200]]), poly([[224, 150], [284, 150], [284, 200], [224, 200]]),
        poly([[54, 214], [78, 214], [78, 262], [54, 262]]), poly([[148, 214], [172, 214], [172, 262], [148, 262]]), poly([[242, 214], [266, 214], [266, 262], [242, 262]])), 127, { width: 2 }),
      pastel(P(curve([[10, 286], [100, 280], [200, 290], [312, 284]])), COBALT, 128, { width: 14 })
    ]
  },
  {
    id: 'sketch-tile-batch',
    description: 'A stack of settlement sheets on warm paper, their lines in graphite, a cobalt tick across the top one: the batches a store sends.',
    ops: [
      paper(22),
      gouache(P(poly([[70, 90], [250, 84], [258, 274], [78, 280]])), '#E8DEC8', 131, { opacity: 0.8, rough: 10 }),
      gouache(P(poly([[56, 72], [236, 66], [244, 256], [64, 262]])), '#F2EADA', 132, { opacity: 0.9, rough: 10 }),
      gouache(P(poly([[42, 54], [222, 48], [230, 238], [50, 244]])), '#FBF7EE', 133, { opacity: 1, rough: 8, drag: 3 }),
      graphite(P(poly([[42, 54], [222, 48], [230, 238], [50, 244]]), poly([[56, 72], [236, 66], [244, 256], [64, 262]], false), poly([[70, 90], [250, 84], [258, 274], [78, 280]], false),
        poly([[66, 92], [196, 88]], false), poly([[68, 118], [204, 114]], false), poly([[70, 144], [184, 140]], false), poly([[72, 170], [200, 166]], false), poly([[74, 196], [170, 192]], false)), 134, { width: 2 }),
      pastel(P(curve([[90, 206], [128, 232], [220, 150]])), COBALT, 135, { width: 16 })
    ]
  },
  {
    id: 'sketch-tile-peak',
    description: 'A clock face on warm paper, the busiest hour a cobalt wedge at its rim: the share of batches that arrive at once.',
    ops: [
      paper(23),
      gouache(P(oval(160, 160, 116, 116)), '#F8ECCB', 141, { opacity: 0.95, rough: 8 }),
      gouache(P(poly([[160, 160], [164, 160], [164, 72], [160, 72]]), poly([[160, 158], [222, 128], [224, 134], [162, 164]])), '#2B3444', 142, { rough: 6 }),
      graphite(P(oval(160, 160, 116, 116), oval(160, 160, 6, 6), poly([[160, 48], [160, 62]], false), poly([[160, 258], [160, 272]], false), poly([[48, 160], [62, 160]], false), poly([[258, 160], [272, 160]], false)), 143, { width: 2.2 }),
      pastel(P({ closed: false, knots: [{ anchor: [160, 44], out: [220, 44] }, { anchor: [262, 102], in: [250, 70] }, { anchor: [276, 160], in: [276, 130] }] }), COBALT, 144, { width: 16 })
    ]
  },
  {
    id: 'sketch-tile-reads',
    description: 'A screen on a stand on warm paper, a status line in cobalt across it and the dots of its readers: the status reads each batch gets.',
    ops: [
      paper(24),
      gouache(P(poly([[40, 56], [280, 50], [284, 214], [44, 220]])), '#2B3444', 151, { rough: 12 }),
      gouache(P(poly([[56, 70], [264, 64], [268, 200], [60, 206]])), '#F4F1E6', 152, { rough: 6, drag: 3, opacity: 1 }),
      gouache(P(poly([[146, 220], [174, 220], [184, 262], [136, 262]]), poly([[100, 262], [220, 262], [226, 276], [94, 276]])), '#5B6B86', 153),
      gouache(P(oval(96, 108, 12, 12), oval(138, 108, 12, 12), oval(180, 108, 12, 12)), '#3E7B5A', 154, { rough: 6 }),
      graphite(P(poly([[40, 56], [280, 50], [284, 214], [44, 220]]), poly([[56, 70], [264, 64], [268, 200], [60, 206]]), poly([[146, 220], [174, 220], [184, 262], [136, 262]], false), poly([[94, 276], [226, 276]], false),
        poly([[80, 146], [240, 142]], false), poly([[80, 170], [200, 167]], false)), 155, { width: 2 }),
      pastel(P(curve([[70, 186], [140, 176], [210, 184], [262, 178]])), COBALT, 156, { width: 14 })
    ]
  },
  {
    id: 'sketch-tile-timeout',
    description: 'An hourglass on warm paper, sand running in cobalt: how long a partner\'s reply is waited for.',
    ops: [
      paper(25),
      gouache(P(poly([[92, 54], [228, 54], [166, 158], [154, 158]]), poly([[154, 162], [166, 162], [228, 266], [92, 266]])), '#F8ECCB', 161, { opacity: 0.95, rough: 8 }),
      gouache(P(poly([[112, 60], [208, 60], [160, 128]])), '#E2B479', 162, { rough: 10 }),
      gouache(P(poly([[106, 266], [214, 266], [160, 236]])), '#E2B479', 163, { rough: 10 }),
      gouache(P(poly([[80, 40], [240, 40], [240, 56], [80, 56]]), poly([[80, 264], [240, 264], [240, 280], [80, 280]])), '#8C6A4E', 164),
      graphite(P(poly([[92, 54], [228, 54], [166, 158], [154, 158]]), poly([[154, 162], [166, 162], [228, 266], [92, 266]]), poly([[80, 40], [240, 40], [240, 56], [80, 56]]), poly([[80, 264], [240, 264], [240, 280], [80, 280]])), 165, { width: 2.2 }),
      pastel(P(poly([[160, 150], [160, 236]], false)), COBALT, 166, { width: 10 })
    ]
  },
  {
    id: 'sketch-tile-size',
    description: 'A parcel on warm paper with a cobalt measure under it: how large a batch is.',
    ops: [
      paper(26),
      gouache(P(poly([[70, 120], [210, 120], [210, 240], [70, 240]])), '#C8894A', 171, { streak: 90 }),
      gouache(P(poly([[70, 120], [210, 120], [250, 84], [110, 84]])), '#E2B479', 172),
      gouache(P(poly([[210, 120], [250, 84], [250, 204], [210, 240]])), '#8C6A4E', 173, { streak: 90 }),
      gouache(P(poly([[132, 84], [150, 84], [150, 240], [132, 240]])), '#F8ECCB', 174, { opacity: 0.7, rough: 6 }),
      graphite(P(poly([[70, 120], [210, 120], [210, 240], [70, 240]]), poly([[70, 120], [110, 84], [250, 84], [210, 120]], false), poly([[210, 240], [250, 204], [250, 84]], false), poly([[132, 84], [132, 240]], false), poly([[150, 84], [150, 240]], false)), 175, { width: 2.2 }),
      pastel(P(poly([[64, 272], [256, 272]], false), poly([[64, 258], [64, 286]], false), poly([[256, 258], [256, 286]], false)), COBALT, 176, { width: 10 })
    ]
  },
  {
    id: 'sketch-tile-retention',
    description: 'Archive boxes on a shelf on warm paper, the years marked, a cobalt stroke along the shelf: how long the evidence is kept.',
    ops: [
      paper(27),
      gouache(P(poly([[30, 250], [290, 250], [290, 266], [30, 266]])), '#8C6A4E', 181),
      gouache(P(poly([[40, 170], [118, 170], [118, 250], [40, 250]]), poly([[200, 170], [278, 170], [278, 250], [200, 250]])), '#C8894A', 182, { streak: 90 }),
      gouache(P(poly([[122, 170], [196, 170], [196, 250], [122, 250]]), poly([[80, 90], [160, 90], [160, 170], [80, 170]])), '#D7C6A8', 183, { streak: 90 }),
      gouache(P(poly([[52, 190], [106, 190], [106, 206], [52, 206]]), poly([[134, 190], [184, 190], [184, 206], [134, 206]]), poly([[212, 190], [266, 190], [266, 206], [212, 206]]), poly([[92, 110], [148, 110], [148, 126], [92, 126]])), '#FBF7EE', 184, { opacity: 1, rough: 6 }),
      graphite(P(poly([[40, 170], [118, 170], [118, 250], [40, 250]]), poly([[122, 170], [196, 170], [196, 250], [122, 250]]), poly([[200, 170], [278, 170], [278, 250], [200, 250]]), poly([[80, 90], [160, 90], [160, 170], [80, 170]]), poly([[30, 250], [290, 250], [290, 266], [30, 266]])), 185, { width: 2 }),
      pastel(P(curve([[20, 280], [120, 276], [220, 282], [300, 278]])), COBALT, 186, { width: 12 })
    ]
  },
  {
    id: 'sketch-tile-regions',
    description: 'A globe on warm paper, its meridians in graphite, a cobalt arc across it: the regions the system spans.',
    ops: [
      paper(28),
      gouache(P(oval(160, 160, 118, 118)), '#D7E3EE', 191, { opacity: 0.95, rough: 10 }),
      gouache(P(oval(120, 128, 34, 26), oval(196, 182, 40, 28), oval(156, 226, 26, 18)), '#9DB89C', 192, { rough: 14 }),
      graphite(P(oval(160, 160, 118, 118), oval(160, 160, 60, 118), oval(160, 160, 118, 44), poly([[42, 160], [278, 160]], false), poly([[160, 42], [160, 278]], false)), 193, { width: 2 }),
      pastel(P({ closed: false, knots: [{ anchor: [56, 118], out: [120, 60] }, { anchor: [160, 70], in: [130, 60], out: [200, 80] }, { anchor: [270, 130], in: [240, 90] }] }), COBALT, 194, { width: 14 })
    ]
  },
  {
    id: 'sketch-tile-partners',
    description: 'A store and a bank on warm paper, a cobalt stroke running between them: the settlement partners a batch goes to.',
    ops: [
      paper(29),
      gouache(P(poly([[30, 150], [126, 150], [126, 262], [30, 262]])), '#D7C6A8', 201, { streak: 90 }),
      gouache(P(poly([[24, 128], [132, 128], [126, 156], [30, 156]])), '#B5523B', 202, { rough: 10 }),
      gouache(P(poly([[180, 112], [296, 112], [296, 262], [180, 262]])), '#E8DEC8', 203, { streak: 90 }),
      gouache(P(poly([[172, 112], [304, 112], [238, 70]])), '#8C6A4E', 204, { rough: 8 }),
      gouache(P(poly([[194, 130], [206, 130], [206, 262], [194, 262]]), poly([[232, 130], [244, 130], [244, 262], [232, 262]]), poly([[270, 130], [282, 130], [282, 262], [270, 262]])), '#FBF7EE', 205, { opacity: 1, rough: 6 }),
      gouache(P(poly([[66, 212], [90, 212], [90, 262], [66, 262]])), '#8C6A4E', 206),
      graphite(P(poly([[30, 150], [126, 150], [126, 262], [30, 262]]), poly([[24, 128], [132, 128], [126, 156], [30, 156]]), poly([[66, 212], [90, 212], [90, 262], [66, 262]]), poly([[180, 112], [296, 112], [296, 262], [180, 262]]), poly([[172, 112], [238, 70], [304, 112]], false),
        poly([[194, 130], [206, 130], [206, 262], [194, 262]]), poly([[232, 130], [244, 130], [244, 262], [232, 262]]), poly([[270, 130], [282, 130], [282, 262], [270, 262]])), 207, { width: 2 }),
      pastel(P(curve([[126, 200], [152, 186], [180, 200]])), COBALT, 208, { width: 14 })
    ]
  },
  {
    id: 'sketch-tile-interface',
    description: 'A batch file and a partner\'s machine on warm paper, a cobalt stroke out and back: how the partner takes a batch and returns its confirmation.',
    ops: [
      paper(30),
      gouache(P(poly([[36, 80], [128, 80], [150, 102], [150, 240], [36, 240]])), '#FBF7EE', 211, { opacity: 1, rough: 6, drag: 3 }),
      gouache(P(poly([[128, 80], [150, 102], [128, 102]])), '#E8DEC8', 212, { rough: 6 }),
      gouache(P(poly([[196, 70], [288, 70], [288, 250], [196, 250]])), '#5B6B86', 213, { streak: 90 }),
      gouache(P(poly([[208, 84], [276, 84], [276, 112], [208, 112]]), poly([[208, 124], [276, 124], [276, 152], [208, 152]]), poly([[208, 164], [276, 164], [276, 192], [208, 192]])), '#2B3444', 214, { rough: 6 }),
      gouache(P(oval(264, 98, 5, 5), oval(264, 138, 5, 5), oval(264, 178, 5, 5)), '#6FD0C9', 215, { rough: 4 }),
      graphite(P(poly([[36, 80], [128, 80], [150, 102], [150, 240], [36, 240]]), poly([[128, 80], [128, 102], [150, 102]], false), poly([[54, 130], [132, 130]], false), poly([[54, 156], [120, 156]], false), poly([[54, 182], [128, 182]], false),
        poly([[196, 70], [288, 70], [288, 250], [196, 250]]), poly([[208, 84], [276, 84], [276, 112], [208, 112]]), poly([[208, 124], [276, 124], [276, 152], [208, 152]]), poly([[208, 164], [276, 164], [276, 192], [208, 192]])), 216, { width: 2 }),
      pastel(P(curve([[152, 150], [174, 136], [196, 150]]), curve([[196, 200], [174, 214], [152, 200]])), COBALT, 217, { width: 12 })
    ]
  }
];

const out = process.argv[2] ? path.resolve(process.argv[2]) : path.join(DESIGN, 'data/recipes');
fs.mkdirSync(out, { recursive: true });
for (const [list, width, height] of /** @type {[typeof scenes, number, number][]} */ ([[scenes, W, H], [tiles, T, T]])) {
  for (const s of list) {
    const recipe = { $schema: '../../contracts/recipe.draft.schema.json', id: s.id, description: s.description, document: { width, height, background: GROUND }, ops: s.ops };
    fs.writeFileSync(path.join(out, `${s.id}.json`), `${JSON.stringify(recipe, null, 1)}\n`);
    console.log(`${path.join(out, `${s.id}.json`)}: ${s.ops.length} strokes`);
  }
}
